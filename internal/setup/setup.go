// Package setup deploys Portico's control plane into a Cloudflare account and removes it.
package setup

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"

	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/cf"
)

// Scopes are the Cloudflare permissions setup asks for at login.
var Scopes = []string{
	"user-details.read",
	"account-settings.read",
	"zone.read",
	"dns.read",
	"workers-scripts.write",
	"workers-routes.write",
	"d1.write",
	"access.write",
	"access-acct.read",
	// To create the narrow token the dashboard Worker keeps for itself. Cloudflare only
	// lets a login hand out permissions it holds, so the token's own four are asked for too.
	"account-api-tokens.write",
	"argotunnel.write",
	"dns.write",
	"ssl-and-certificates.write",
	"zone-waf.write",
}

type Options struct {
	// Name is used for the Worker and database, and keeps two installs apart.
	Name       string
	Zone       cf.Zone
	Hostname   string
	OwnerEmail string
	Version    string
	StatePath  string
}

// Probe fetches a URL without credentials and without following redirects.
type Probe func(ctx context.Context, target string) (status int, location string, err error)

type Installer struct {
	CF  *cf.Client
	Out io.Writer
	// Probe defaults to NewProbe for the install's zone. Tests replace it.
	Probe Probe
	// Wait pauses between gate checks. Tests replace it.
	Wait func(ctx context.Context, d time.Duration) error
	// GateTimeout bounds how long setup waits to see the login page in front of the dashboard.
	GateTimeout time.Duration
}

func NewInstaller(client *cf.Client, out io.Writer) *Installer {
	return &Installer{CF: client, Out: out, Wait: sleep, GateTimeout: 3 * time.Minute}
}

// ErrNotConfirmed means setup finished but the login page was not seen in time. Init
// returns it together with the state.
var ErrNotConfirmed = errors.New("the login page could not be confirmed yet")

const installIDBinding = "PORTICO_INSTALL_ID"

// ErrZeroTrustNotReady means the account has not completed Cloudflare's Zero Trust
// onboarding, which only the account owner can do in the dashboard.
var ErrZeroTrustNotReady = errors.New("Cloudflare Zero Trust is not set up on this account")

func (in *Installer) say(format string, args ...any) {
	fmt.Fprintf(in.Out, format+"\n", args...)
}

var dnsLabel = regexp.MustCompile(`^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$`)

func validHostname(hostname, zone string) bool {
	// One label under the zone, so Cloudflare's free certificate for *.zone covers it.
	label, ok := strings.CutSuffix(hostname, "."+zone)
	return ok && dnsLabel.MatchString(label)
}

// Init deploys or updates the control plane. It is safe to run again: every created
// resource is recorded before the next step, and recorded resources are updated in place.
func (in *Installer) Init(ctx context.Context, opts Options) (*State, error) {
	opts.Hostname = strings.ToLower(strings.TrimSpace(opts.Hostname))
	opts.OwnerEmail = strings.ToLower(strings.TrimSpace(opts.OwnerEmail))
	if !validHostname(opts.Hostname, opts.Zone.Name) {
		return nil, fmt.Errorf("hostname %q must be a single name directly under %s, such as portico.%s", opts.Hostname, opts.Zone.Name, opts.Zone.Name)
	}
	if !strings.Contains(opts.OwnerEmail, "@") {
		return nil, fmt.Errorf("owner email %q is not an email address", opts.OwnerEmail)
	}
	accountID := opts.Zone.Account.ID

	state, err := LoadState(opts.StatePath)
	if err != nil {
		return nil, err
	}
	if state == nil {
		id, err := newInstallID()
		if err != nil {
			return nil, err
		}
		state = &State{Version: stateVersion, InstallID: id, Name: opts.Name}
	}
	switch {
	case state.Name != opts.Name:
		// The name is the Worker's and database's identity in Cloudflare. Accepting another
		// one here would point this install's records at someone else's resources.
		return nil, fmt.Errorf("the state file %s belongs to the install named %q, not %q", opts.StatePath, state.Name, opts.Name)
	case state.AccountID != "" && state.AccountID != accountID:
		return nil, fmt.Errorf("this install lives in another Cloudflare account (%s); run `portico uninstall --purge-data` there first", state.AccountName)
	case state.Hostname != "" && (state.ZoneID != opts.Zone.ID || state.Hostname != opts.Hostname):
		return nil, fmt.Errorf("this computer already has Portico set up at %s; run `portico uninstall` before setting it up somewhere else", state.Hostname)
	case state.Hostname == "" && state.ZoneID != "" && state.ZoneID != opts.Zone.ID:
		// The database kept by an earlier uninstall lists addresses and certificates in
		// that domain. Under another domain they could never be found and removed.
		return nil, fmt.Errorf("the data kept from the last install belongs to %s; set Portico up under that domain again, or run `portico uninstall --purge-data` to start fresh", state.ZoneName)
	}
	// Until this run finishes, which dashboard is published is not known.
	state.DashboardHash, state.DashboardVersion = "", ""
	save := func() error { return SaveState(opts.StatePath, state) }
	// record saves a just-created resource. If that fails the resource exists with no
	// record of it, so the error has to name it for the user to remove by hand.
	record := func(what, id string) error {
		if id == "" {
			// Recording that something is gone, not that something was made.
			if err := save(); err != nil {
				return fmt.Errorf("could not update %s: %w", opts.StatePath, err)
			}
			return nil
		}
		if err := save(); err != nil {
			return fmt.Errorf("created %s (%s) in Cloudflare but could not record it in %s: %w. Remove it in the Cloudflare dashboard before trying again", what, id, opts.StatePath, err)
		}
		return nil
	}

	// --- Checks that change nothing ---
	in.say("Checking your Cloudflare account…")
	org, err := in.CF.AccessOrganization(ctx, accountID)
	switch {
	case cf.IsStatus(err, http.StatusForbidden):
		// Cloudflare answers the same way for a login without this permission and, on some
		// accounts, for Zero Trust that was never switched on. Say both; do not guess.
		return nil, fmt.Errorf("Cloudflare refused to show this account's Zero Trust settings (%v). Either this login lacks permission to read them, or Zero Trust was never set up: open https://one.dash.cloudflare.com/ once and choose a team name and the Free plan", err)
	case cf.IsStatus(err, http.StatusNotFound), err == nil && org.AuthDomain == "":
		return nil, fmt.Errorf("%w: open https://one.dash.cloudflare.com/ once, choose a team name and the Free plan, then run this again", ErrZeroTrustNotReady)
	case err != nil:
		return nil, err
	}
	if err := in.preflight(ctx, accountID, opts, state); err != nil {
		return nil, err
	}

	state.AccountID, state.AccountName = accountID, opts.Zone.Account.Name
	state.ZoneID, state.ZoneName = opts.Zone.ID, opts.Zone.Name
	state.Hostname, state.OwnerEmail, state.TeamDomain = opts.Hostname, opts.OwnerEmail, org.AuthDomain
	// Prove the state file is writable before creating anything that needs recording.
	if err := save(); err != nil {
		return nil, fmt.Errorf("cannot write the state file: %w", err)
	}

	// --- Database ---
	if state.D1DatabaseID == "" {
		in.say("Creating the database…")
		db, err := in.CF.CreateD1Database(ctx, accountID, opts.Name)
		if err != nil {
			return nil, err
		}
		state.D1DatabaseID = db.UUID
		if err := record("the database", db.UUID); err != nil {
			return nil, err
		}
	} else if _, err := in.CF.GetD1Database(ctx, accountID, state.D1DatabaseID); err != nil {
		return nil, fmt.Errorf("the database recorded for this install can no longer be read: %w", err)
	}
	if err := in.CF.QueryD1(ctx, accountID, state.D1DatabaseID, bundle.Schema); err != nil {
		return nil, fmt.Errorf("preparing the database: %w", err)
	}

	// --- Login gate, before anything is reachable at the hostname ---
	in.say("Protecting %s with a login for %s…", opts.Hostname, opts.OwnerEmail)
	policy := cf.EmailPolicy("Portico owner ("+opts.Name+")", opts.OwnerEmail)
	if state.AccessPolicyID == "" {
		created, err := in.CF.CreateAccessPolicy(ctx, accountID, policy)
		if err != nil {
			return nil, err
		}
		state.AccessPolicyID = created.ID
		if err := record("the login policy", created.ID); err != nil {
			return nil, err
		}
	} else if err := in.CF.UpdateAccessPolicy(ctx, accountID, state.AccessPolicyID, policy); err != nil {
		return nil, err
	}

	app := cf.AccessApp{
		Name:               "Portico dashboard (" + opts.Name + ")",
		Domain:             opts.Hostname,
		SelfHostedDomains:  []string{opts.Hostname},
		Type:               "self_hosted",
		SessionDuration:    "24h",
		AppLauncherVisible: true,
		HTTPOnlyCookie:     true,
		Policies:           []cf.AccessPolicyRef{{ID: state.AccessPolicyID, Precedence: 1}},
	}
	if state.AccessAppID == "" {
		created, err := in.CF.CreateAccessApp(ctx, accountID, app)
		if err != nil {
			return nil, err
		}
		state.AccessAppID, state.AccessAudience = created.ID, created.Audience
		if err := record("the login rule", created.ID); err != nil {
			return nil, err
		}
	} else if _, err := in.CF.UpdateAccessApp(ctx, accountID, state.AccessAppID, app); err != nil {
		return nil, err
	}
	// Read the gate back instead of trusting the write: the Worker must not go live
	// behind a login that is missing its policy or covers a different hostname.
	stored, err := in.CF.GetAccessApp(ctx, accountID, state.AccessAppID)
	if err != nil {
		return nil, err
	}
	if stored.Domain != opts.Hostname || !coversOnly(stored, opts.Hostname) || stored.Audience == "" || len(stored.Policies) != 1 || stored.Policies[0].ID != state.AccessPolicyID {
		return nil, errors.New("the login protection Cloudflare stored does not match what was requested; nothing was published")
	}
	state.AccessAudience = stored.Audience
	if err := save(); err != nil {
		return nil, err
	}
	if err := in.ensureAgentPath(ctx, opts, state, record); err != nil {
		return nil, err
	}
	if err := in.ensureRateLimit(ctx, opts, state, record); err != nil {
		return nil, err
	}

	// --- Worker ---
	in.say("Uploading the dashboard…")
	err = in.CF.UploadWorker(ctx, accountID, cf.WorkerUpload{
		Name:              opts.Name,
		ModuleName:        bundle.WorkerModuleName,
		Module:            bundle.Worker,
		CompatibilityDate: bundle.CompatibilityDate,
		Bindings: []cf.WorkerBinding{
			cf.D1Binding("DB", state.D1DatabaseID),
			cf.TextBinding("ACCESS_TEAM_DOMAIN", org.AuthDomain),
			cf.TextBinding("ACCESS_AUD", state.AccessAudience),
			cf.TextBinding("OWNER_EMAIL", opts.OwnerEmail),
			cf.TextBinding("PORTICO_HOSTNAME", opts.Hostname),
			cf.TextBinding("PORTICO_VERSION", opts.Version),
			// For the tunnels the dashboard creates with its own token.
			cf.TextBinding("CF_ACCOUNT_ID", accountID),
			// For the addresses and certificates of services, which live in this domain.
			cf.TextBinding("CF_ZONE_ID", opts.Zone.ID),
			cf.TextBinding("PORTICO_DOMAIN", opts.Zone.Name),
			// Marks the Worker as this install's, so an interrupted run can recognise it.
			cf.TextBinding(installIDBinding, state.InstallID),
		},
	})
	if err != nil {
		return nil, err
	}
	// Recorded only once the upload succeeded: uninstall deletes whatever is named here.
	state.WorkerName = opts.Name
	if err := record("the Worker", opts.Name); err != nil {
		return nil, err
	}
	if err := in.CF.DisableWorkersDev(ctx, accountID, opts.Name); err != nil {
		// The Worker refuses every hostname but its own, so this is a second lock, not the only one.
		in.say("  Note: could not switch off the workers.dev address (%v). The dashboard still only answers on %s.", err, opts.Hostname)
	}
	// The Worker's own clock: links that were public for a set time turn private again,
	// and removals Cloudflare could not finish are retried, even when nobody is looking.
	if err := in.CF.SetWorkerSchedules(ctx, accountID, opts.Name, []string{"*/5 * * * *"}); err != nil {
		in.say("  Note: could not give the dashboard a timer (%v). Links shared for a set time will turn private only when you next open the dashboard.", err)
	}
	if err := in.ensureWorkerToken(ctx, state, record); err != nil {
		return nil, err
	}

	// --- Hostname, last ---
	if state.WorkerDomainID == "" {
		in.say("Connecting %s…", opts.Hostname)
		domain, err := in.CF.AttachWorkerDomain(ctx, accountID, cf.WorkerDomain{Hostname: opts.Hostname, Service: opts.Name, ZoneID: opts.Zone.ID})
		if err != nil {
			return nil, err
		}
		state.WorkerDomainID = domain.ID
		if err := record("the address "+opts.Hostname, domain.ID); err != nil {
			return nil, err
		}
	}

	// Everything is published. Remembered so that running setup again can tell there
	// is nothing to do.
	state.DashboardHash, state.DashboardVersion = bundle.Hash(), opts.Version
	if err := save(); err != nil {
		return nil, fmt.Errorf("could not update %s: %w", opts.StatePath, err)
	}

	in.say("Waiting for the login page to appear…")
	if err := in.waitForGate(ctx, opts.Zone.Name, opts.Hostname, org.AuthDomain); err != nil {
		if errors.Is(err, ErrNotConfirmed) {
			// Everything is deployed; only the check ran out of time.
			return state, err
		}
		return nil, err
	}
	return state, nil
}

// AgentPath and JoinPath are the only parts of the dashboard's address that skip the
// login. Machines cannot log in through a browser, so the Worker checks a signature on
// each request under AgentPath. A new device cannot log in either: under JoinPath the
// Worker asks for a single-use code from the owner, and the owner approves the device.
const (
	AgentPath = "/agent"
	JoinPath  = "/join"
)

// openPath is one login exemption.
type openPath struct {
	path  string
	name  string
	what  string
	appID *string
}

func openPaths(name string, state *State) []openPath {
	return []openPath{
		{AgentPath, "Portico machines (" + name + ")", "the machine rule", &state.AgentAppID},
		{JoinPath, "Portico new devices (" + name + ")", "the new-device rule", &state.JoinAppID},
	}
}

// ensureAgentPath exempts AgentPath and JoinPath from the login. Each exemption is a
// separate, narrower login rule; Cloudflare applies the most specific rule that matches.
func (in *Installer) ensureAgentPath(ctx context.Context, opts Options, state *State, record func(what, id string) error) error {
	accountID := state.AccountID
	policy := cf.BypassPolicy("Portico machines (" + opts.Name + ")")
	if state.AgentPolicyID == "" {
		created, err := in.CF.CreateAccessPolicy(ctx, accountID, policy)
		if err != nil {
			return err
		}
		state.AgentPolicyID = created.ID
		if err := record("the machine policy", created.ID); err != nil {
			return err
		}
	} else if err := in.CF.UpdateAccessPolicy(ctx, accountID, state.AgentPolicyID, policy); err != nil {
		return err
	}
	for _, open := range openPaths(opts.Name, state) {
		if err := in.ensureOpenPath(ctx, opts, state, record, open); err != nil {
			return err
		}
	}
	return nil
}

func (in *Installer) ensureOpenPath(ctx context.Context, opts Options, state *State, record func(what, id string) error, open openPath) error {
	accountID := state.AccountID
	app := cf.AccessApp{
		Name:              open.name,
		Domain:            opts.Hostname + open.path,
		SelfHostedDomains: []string{opts.Hostname + open.path},
		Type:              "self_hosted",
		Policies:          []cf.AccessPolicyRef{{ID: state.AgentPolicyID, Precedence: 1}},
	}
	created := false
	if *open.appID == "" {
		// A run that stopped between creating this rule and recording it leaves it behind
		// with nothing pointing at it. The address is this install's (its login rule is
		// recorded by now), so a rule on this path under this install's name is that one.
		apps, err := in.CF.AccessApps(ctx, accountID)
		if err != nil {
			return err
		}
		for _, existing := range apps {
			if strings.EqualFold(existing.Domain, app.Domain) && existing.Name == app.Name {
				*open.appID = existing.ID
				if err := record(open.what, existing.ID); err != nil {
					return err
				}
				break
			}
		}
	}
	if *open.appID == "" {
		made, err := in.CF.CreateAccessApp(ctx, accountID, app)
		if err != nil {
			return err
		}
		*open.appID, created = made.ID, true
		if err := record(open.what, made.ID); err != nil {
			return err
		}
	} else if _, err := in.CF.UpdateAccessApp(ctx, accountID, *open.appID, app); err != nil {
		return err
	}
	// The exemption must cover its path and nothing wider, under the machine policy only.
	stored, err := in.CF.GetAccessApp(ctx, accountID, *open.appID)
	if err != nil {
		return err
	}
	var problem error
	switch {
	case stored.Domain != app.Domain || !coversOnly(stored, app.Domain):
		problem = fmt.Errorf("the login exemption Cloudflare stored covers %q %q instead of only %s; nothing was published", stored.Domain, stored.SelfHostedDomains, app.Domain)
	case len(stored.Policies) != 1 || stored.Policies[0].ID != state.AgentPolicyID:
		problem = errors.New("the login exemption Cloudflare stored does not use the machine policy alone; nothing was published")
	}
	if problem != nil {
		if created {
			// Do not leave a wrong exemption standing.
			if delErr := in.CF.DeleteAccessApp(ctx, accountID, *open.appID); delErr != nil && !cf.IsStatus(delErr, http.StatusNotFound) {
				return fmt.Errorf("%w. Removing it failed too (%v): delete the login rule %q in the Cloudflare dashboard", problem, delErr, app.Name)
			}
			*open.appID = ""
			if err := record("nothing", ""); err != nil {
				return err
			}
		}
		return problem
	}
	return nil
}

// coversOnly reports whether a stored login rule covers want and no other address.
func coversOnly(app cf.AccessApp, want string) bool {
	for _, domain := range app.SelfHostedDomains {
		if domain != want {
			return false
		}
	}
	return true
}

// preflight refuses to touch anything that exists but was not created by this install.
func (in *Installer) preflight(ctx context.Context, accountID string, opts Options, state *State) error {
	foreign := func(what string) error {
		return fmt.Errorf("%s already exists in this Cloudflare account and was not created by this install. Remove it, or choose a different --name or --hostname", what)
	}
	if state.WorkerDomainID == "" {
		records, err := in.CF.DNSRecordsByName(ctx, opts.Zone.ID, opts.Hostname)
		if err != nil {
			return err
		}
		if len(records) > 0 {
			return foreign("a DNS record for " + opts.Hostname)
		}
		domains, err := in.CF.WorkerDomains(ctx, accountID, opts.Hostname)
		if err != nil {
			return err
		}
		if len(domains) > 0 {
			return foreign("a Worker address for " + opts.Hostname)
		}
	}
	// Checked on every run, not only the first: a rule added later under this address
	// could exempt part of the dashboard from its login.
	apps, err := in.CF.AccessApps(ctx, accountID)
	if err != nil {
		return err
	}
	// This install's own exemptions, by address. One from a run that stopped before
	// recording it is recognised by its name and picked up by ensureAgentPath.
	own := map[string]string{}
	for _, open := range openPaths(opts.Name, state) {
		own[opts.Hostname+open.path] = open.name
	}
	for _, app := range apps {
		if app.ID == state.AccessAppID || app.ID == state.AgentAppID || app.ID == state.JoinAppID {
			continue
		}
		// A rule can cover more addresses than its main one.
		for _, covered := range append([]string{app.Domain}, app.SelfHostedDomains...) {
			domain := strings.ToLower(strings.TrimSuffix(covered, "/"))
			switch {
			case domain == opts.Hostname:
				return foreign("a login rule for " + opts.Hostname)
			case state.AccessAppID != "" && own[domain] != "" && app.Name == own[domain]:
			case strings.HasPrefix(domain, opts.Hostname+"/"):
				return foreign("a login rule for " + covered)
			}
		}
	}
	if state.WorkerName == "" {
		exists, err := in.CF.WorkerExists(ctx, accountID, opts.Name)
		if err != nil {
			return err
		}
		if exists {
			// An earlier run may have uploaded it and stopped before recording that.
			marker, err := in.CF.WorkerTextBinding(ctx, accountID, opts.Name, installIDBinding)
			if err != nil {
				return err
			}
			if marker != state.InstallID {
				return foreign(fmt.Sprintf("a Worker named %q", opts.Name))
			}
		}
	}
	if state.D1DatabaseID == "" {
		dbs, err := in.CF.D1Databases(ctx, accountID, opts.Name)
		if err != nil {
			return err
		}
		for _, db := range dbs {
			if db.Name == opts.Name {
				return foreign(fmt.Sprintf("a database named %q", opts.Name))
			}
		}
	}
	return nil
}

// waitForGate polls the public address without credentials until Cloudflare answers with
// a redirect to the account's login page.
func (in *Installer) waitForGate(ctx context.Context, zone, hostname, teamDomain string) error {
	probe := in.Probe
	if probe == nil {
		probe = NewProbe(zone)
	}
	deadline := time.Now().Add(in.GateTimeout)
	var last string
	for {
		status, location, err := probe(ctx, "https://"+hostname+"/")
		switch {
		case err != nil:
			last = err.Error()
		case status == http.StatusFound && locationHost(location) == teamDomain:
			in.say("  Login page is live.")
			in.checkAgentPath(ctx, probe, hostname)
			return nil
		case status >= 200 && status < 300:
			// The Worker rejects requests without a valid login token, so this should be
			// impossible. Say so loudly if it ever happens.
			return fmt.Errorf("%s answered without asking for a login (HTTP %d). Run `portico uninstall` now and report this", hostname, status)
		default:
			last = fmt.Sprintf("HTTP %d", status)
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("%w (last answer: %s)", ErrNotConfirmed, last)
		}
		if err := in.Wait(ctx, 5*time.Second); err != nil {
			return err
		}
	}
}

// checkAgentPath looks for the Worker's own answer on the agent path. A redirect there
// means the login exemption is not in effect yet. That is safe, so it is only reported.
func (in *Installer) checkAgentPath(ctx context.Context, probe Probe, hostname string) {
	for attempt := 0; ; attempt++ {
		// A GET is not something the endpoint accepts, so the Worker itself answers 405.
		status, _, err := probe(ctx, "https://"+hostname+AgentPath+"/hello")
		if err == nil && status == http.StatusMethodNotAllowed {
			return
		}
		if attempt == 5 || in.Wait(ctx, 5*time.Second) != nil {
			in.say("  Note: machines cannot reach %s%s/ yet. If `portico join` is asked for a login a few minutes from now, run `portico init` again.", hostname, AgentPath)
			return
		}
	}
}

func locationHost(location string) string {
	parsed, err := url.Parse(location)
	if err != nil {
		return ""
	}
	return parsed.Hostname()
}

// Uninstall removes what State lists, public address first. The database is kept unless
// purgeData is set, so a later init finds the same data.
func (in *Installer) Uninstall(ctx context.Context, statePath string, purgeData bool) error {
	state, err := LoadState(statePath)
	if err != nil {
		return err
	}
	if state == nil {
		return errors.New("nothing to remove: Portico is not set up on this computer")
	}
	save := func() error { return SaveState(statePath, state) }
	gone := func(err error) bool { return err == nil || cf.IsStatus(err, http.StatusNotFound) }

	steps := []struct {
		label  string
		id     *string
		remove func(id string) error
	}{
		{"address " + state.Hostname, &state.WorkerDomainID, func(id string) error { return in.CF.DetachWorkerDomain(ctx, state.AccountID, id) }},
		{"dashboard Worker", &state.WorkerName, func(id string) error { return in.CF.DeleteWorker(ctx, state.AccountID, id) }},
		{"rate limiting rule", &state.RateLimitRuleID, func(id string) error {
			return in.removeRateLimit(ctx, state)
		}},
		{"machine rule", &state.AgentAppID, func(id string) error { return in.CF.DeleteAccessApp(ctx, state.AccountID, id) }},
		{"new-device rule", &state.JoinAppID, func(id string) error { return in.CF.DeleteAccessApp(ctx, state.AccountID, id) }},
		{"machine policy", &state.AgentPolicyID, func(id string) error { return in.CF.DeleteAccessPolicy(ctx, state.AccountID, id) }},
		{"login rule", &state.AccessAppID, func(id string) error { return in.CF.DeleteAccessApp(ctx, state.AccountID, id) }},
		{"login policy", &state.AccessPolicyID, func(id string) error { return in.CF.DeleteAccessPolicy(ctx, state.AccountID, id) }},
		{"dashboard's Cloudflare token", &state.APITokenID, func(id string) error { return in.CF.DeleteAccountToken(ctx, state.AccountID, id) }},
	}
	purge := purgeData && state.D1DatabaseID != ""
	if purge {
		// Checked before anything is removed, so a login without tunnel permission
		// finds out while the install is still whole.
		if _, err := in.machineTunnels(ctx, state); err != nil {
			return err
		}
	}
	run := func(from, to int) error {
		for _, step := range steps[from:to] {
			if *step.id == "" {
				continue
			}
			in.say("Removing %s…", step.label)
			if err := step.remove(*step.id); !gone(err) {
				return fmt.Errorf("removing %s: %w", step.label, err)
			}
			*step.id = ""
			if err := save(); err != nil {
				return err
			}
		}
		return nil
	}
	// The dashboard goes first. While it runs it can make new addresses and put the
	// private rule back, so nothing of its is cleaned up until it is gone.
	const dashboardSteps = 2
	if err := run(0, dashboardSteps); err != nil {
		return err
	}
	if purge {
		// Services next, while the database that lists them still exists: their
		// addresses, the rule that kept them private, and the device certificates.
		if state.ZoneID == "" {
			return errors.New("this install no longer knows its domain, so its service addresses and device certificates cannot be found. Nothing more was deleted; run `portico init` under the same domain, then uninstall again")
		}
		if err := in.removeServices(ctx, state); err != nil {
			return err
		}
	}
	if err := run(dashboardSteps, len(steps)); err != nil {
		return err
	}
	if purgeData && state.D1DatabaseID != "" {
		// Only now, with the dashboard gone, can no new tunnel appear. They go before
		// the database: once that is deleted nothing else would ever remove them.
		if err := in.removeTunnels(ctx, state); err != nil {
			return err
		}
		in.say("Removing database…")
		if err := in.CF.DeleteD1Database(ctx, state.AccountID, state.D1DatabaseID); !gone(err) {
			return fmt.Errorf("removing database: %w", err)
		}
		state.D1DatabaseID = ""
		if err := save(); err != nil {
			return err
		}
	}
	state.AccessAudience, state.RateLimitRulesetID = "", ""
	state.Hostname, state.TeamDomain = "", ""
	if state.D1DatabaseID != "" {
		// The domain stays on record: the kept database lists addresses and device
		// certificates in it, and a later --purge-data needs to know where they are.
		in.say("Kept the database, the machines' tunnels and the addresses of services. Private services stay private, and timed public ones still close on time. Run again with --purge-data to remove all of it.")
		return save()
	}
	state.ZoneID, state.ZoneName = "", ""
	return removeFile(statePath)
}

// machineTunnel matches the names the dashboard gives its tunnels: this install's random
// ID, then a machine ID. Nothing else in the account is named after that ID, so a match
// is this install's tunnel.
func machineTunnel(installID string) *regexp.Regexp {
	return regexp.MustCompile("^portico-" + regexp.QuoteMeta(installID) + "-[0-9a-f]{16}$")
}

func (in *Installer) machineTunnels(ctx context.Context, state *State) ([]cf.Tunnel, error) {
	if len(state.InstallID) < 16 {
		return nil, errors.New("this install has no usable ID, so its tunnels cannot be told apart from others. Nothing was deleted")
	}
	tunnels, err := in.CF.Tunnels(ctx, state.AccountID, "portico-"+state.InstallID+"-")
	if cf.IsStatus(err, http.StatusForbidden) {
		return nil, fmt.Errorf("this login may not list the account's tunnels (%v), so the machines' tunnels cannot be removed. Nothing was deleted; log in with tunnel permission, or run without --purge-data", err)
	}
	if err != nil {
		return nil, err
	}
	ours := machineTunnel(state.InstallID)
	var out []cf.Tunnel
	for _, tunnel := range tunnels {
		if ours.MatchString(tunnel.Name) {
			out = append(out, tunnel)
		}
	}
	return out, nil
}

func (in *Installer) removeTunnels(ctx context.Context, state *State) error {
	tunnels, err := in.machineTunnels(ctx, state)
	if err != nil {
		return err
	}
	for _, tunnel := range tunnels {
		in.say("Removing tunnel %s…", tunnel.Name)
		if err := in.CF.DeleteTunnel(ctx, state.AccountID, tunnel.ID); err != nil && !cf.IsStatus(err, http.StatusNotFound) {
			return fmt.Errorf("removing tunnel %s: %w", tunnel.Name, err)
		}
	}
	return nil
}

// NewProbe returns the real Probe for hostnames in zone.
//
// It never asks the operating system to resolve the hostname. The first check runs before
// the new DNS record has spread, and a system resolver that hears "no such name" remembers
// that answer for minutes, which would break the address in the user's browser. Asking the
// zone's own name servers directly leaves no such trace and sees the record first.
func NewProbe(zone string) Probe {
	resolver := &net.Resolver{
		PreferGo: true,
		Dial: func(ctx context.Context, _, _ string) (net.Conn, error) {
			// Always TCP: a UDP "connection" succeeds without sending anything, so an
			// unreachable server would never be noticed and the next one never tried.
			dialer := net.Dialer{Timeout: 3 * time.Second}
			var lastErr error
			for _, server := range nameServers(ctx, zone) {
				conn, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(server, "53"))
				if err == nil {
					return conn, nil
				}
				lastErr = err
			}
			if lastErr == nil {
				lastErr = errors.New("no name server reachable")
			}
			return nil, lastErr
		},
	}
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := resolver.LookupHost(ctx, host)
			if err != nil {
				return nil, err
			}
			dialer := net.Dialer{Timeout: 10 * time.Second}
			var lastErr error
			for _, ip := range ips {
				conn, err := dialer.DialContext(ctx, network, net.JoinHostPort(ip, port))
				if err == nil {
					return conn, nil
				}
				lastErr = err
			}
			return nil, lastErr
		},
		TLSHandshakeTimeout: 10 * time.Second,
		DisableKeepAlives:   true,
	}
	client := &http.Client{
		Transport:     transport,
		Timeout:       20 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	return func(ctx context.Context, target string) (int, string, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
		if err != nil {
			return 0, "", err
		}
		res, err := client.Do(req)
		if err != nil {
			return 0, "", err
		}
		defer res.Body.Close()
		return res.StatusCode, res.Header.Get("Location"), nil
	}
}

// nameServers lists where to ask about zone: its own name servers first, then a public
// resolver for networks that only allow DNS to well-known addresses.
func nameServers(ctx context.Context, zone string) []string {
	var servers []string
	if records, err := net.DefaultResolver.LookupNS(ctx, zone); err == nil {
		for _, record := range records {
			servers = append(servers, strings.TrimSuffix(record.Host, "."))
		}
	}
	return append(servers, "1.1.1.1")
}

func sleep(ctx context.Context, d time.Duration) error {
	timer := time.NewTimer(d)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}
