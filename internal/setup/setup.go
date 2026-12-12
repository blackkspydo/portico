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

// Scopes are the Cloudflare permissions setup asks for at login. They cover this step
// only; later steps that manage tunnels will ask for more when they exist.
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
	}
	save := func() error { return SaveState(opts.StatePath, state) }
	// record saves a just-created resource. If that fails the resource exists with no
	// record of it, so the error has to name it for the user to remove by hand.
	record := func(what, id string) error {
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
	if stored.Domain != opts.Hostname || stored.Audience == "" || len(stored.Policies) != 1 || stored.Policies[0].ID != state.AccessPolicyID {
		return nil, errors.New("the login protection Cloudflare stored does not match what was requested; nothing was published")
	}
	state.AccessAudience = stored.Audience
	if err := save(); err != nil {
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
	if state.AccessAppID == "" {
		apps, err := in.CF.AccessApps(ctx, accountID)
		if err != nil {
			return err
		}
		for _, app := range apps {
			if strings.EqualFold(strings.TrimSuffix(app.Domain, "/"), opts.Hostname) {
				return foreign("a login rule for " + opts.Hostname)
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
		{"login rule", &state.AccessAppID, func(id string) error { return in.CF.DeleteAccessApp(ctx, state.AccountID, id) }},
		{"login policy", &state.AccessPolicyID, func(id string) error { return in.CF.DeleteAccessPolicy(ctx, state.AccountID, id) }},
	}
	if purgeData {
		steps = append(steps, struct {
			label  string
			id     *string
			remove func(id string) error
		}{"database", &state.D1DatabaseID, func(id string) error { return in.CF.DeleteD1Database(ctx, state.AccountID, id) }})
	}
	for _, step := range steps {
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
	state.AccessAudience = ""
	// Only the database is left, so the next init may choose any address in this account.
	state.Hostname, state.ZoneID, state.ZoneName, state.TeamDomain = "", "", "", ""
	if state.D1DatabaseID != "" {
		in.say("Kept the database. Run again with --purge-data to delete it.")
		return save()
	}
	return removeFile(statePath)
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
