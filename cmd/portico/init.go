package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/cf"
	"github.com/blackkspydo/portico/internal/oauth"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// session is a way to call Cloudflare plus how to give the permission back afterwards.
type session struct {
	client *cf.Client
	close  func()
}

// The one thing on Cloudflare's permission page that people miss, because Cloudflare
// leaves it switched off.
const sensitiveScope = "Account API Tokens Write"

// loginNotice tells the person what to do on Cloudflare's permission page. It is in a
// box because setup looks as if it worked without the switch, and then machines cannot
// connect.
func (a *app) loginNotice(url string) {
	p := a.out
	p.Blank()
	p.Line("Your browser is opening Cloudflare's permission page.")
	p.Blank()
	p.Box("Before you choose Authorize: one switch to turn on",
		"",
		"Scroll to \"Sensitive scopes\" and switch on:",
		"",
		"    "+ui.Strong(sensitiveScope),
		"",
		"Cloudflare leaves it off. Portico uses it to create, and later remove, the one limited token your dashboard keeps. Without it the dashboard cannot connect any machine.",
		"",
	)
	p.Blank()
	p.Line("If the browser does not open, visit:")
	p.Line("  %s", url)
	p.Blank()
}

// connectCloudflare uses PORTICO_CF_API_TOKEN when set, and the browser login otherwise.
func (a *app) connectCloudflare(ctx context.Context) (*session, error) {
	if token := strings.TrimSpace(os.Getenv("PORTICO_CF_API_TOKEN")); token != "" {
		a.out.Note("Using the Cloudflare API token in PORTICO_CF_API_TOKEN instead of the browser login.")
		return &session{client: cf.New(token), close: func() {}}, nil
	}
	clientID := oauthClientID
	if override := strings.TrimSpace(os.Getenv("PORTICO_OAUTH_CLIENT_ID")); override != "" {
		clientID = override
	}
	if clientID == "" {
		return nil, &ui.Problem{
			What: "This build of portico has no Cloudflare login built in.",
			Fix:  "Set PORTICO_CF_API_TOKEN to a Cloudflare API token, or PORTICO_OAUTH_CLIENT_ID to your own OAuth client, and run this again.",
		}
	}
	var waiting *ui.Step
	cfg := oauth.Config{
		ClientID:    clientID,
		Scopes:      setup.Scopes,
		OpenBrowser: a.openBrowser,
		Notify: func(url string) {
			a.loginNotice(url)
			waiting = a.out.Wait("Waiting for you to finish in the browser (Ctrl-C to cancel)")
		},
	}
	loginCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	token, err := oauth.Login(loginCtx, cfg)
	if err != nil {
		if waiting != nil {
			waiting.Fail("The Cloudflare login was not finished")
		}
		if ctx.Err() != nil {
			return nil, ui.ErrCancelled
		}
		return nil, err
	}
	if waiting != nil {
		waiting.Done("Logged in to Cloudflare")
	}
	return &session{
		client: cf.New(token.AccessToken),
		close: func() {
			// Runs after the work, even when it failed or was interrupted, so it gets its own deadline.
			revokeCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			if err := oauth.Revoke(revokeCtx, cfg, token); err != nil {
				a.out.Note("Could not hand the Cloudflare permission back (%v). It expires on its own.", err)
			}
		},
	}, nil
}

func (a *app) cmdInit(ctx context.Context, args []string) error {
	me := findCommand(commands, "init")
	fs := newFlags(me)
	common := addCommon(fs)
	domain := fs.String("domain", "", "the Cloudflare `domain` to use, such as example.com (default: you are asked)")
	hostname := fs.String("hostname", "", "the dashboard's `address` (default: portico.<domain>)")
	email := fs.String("email", "", "the only `email` allowed to open the dashboard (default: your Cloudflare login)")
	yes := fs.Bool("yes", false, "do not ask before making changes, and do not offer anything afterwards")
	fs.Bool("force", false, "publish the dashboard again even when it is already up to date")
	noMachine := fs.Bool("no-machine", false, "do not add this computer to the list of machines")
	machineName := fs.String("machine-name", "", "the `name` for this computer in the list of machines (default: its hostname)")
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	statePath, err := common.resolveState()
	if err != nil {
		return err
	}
	// Running init again updates an install. Anything not given on the command line keeps
	// its current value, so a bare `portico init` can never change who may log in.
	existing, err := setup.LoadState(statePath)
	if err != nil {
		return err
	}
	updating := existing != nil && existing.Hostname != ""
	p := a.out
	// Asking for something different is a reason to go on even when the dashboard is
	// the newest.
	asked := false
	fs.Visit(func(f *flag.Flag) {
		switch f.Name {
		case "domain", "hostname", "email", "machine-name", "force":
			asked = true
		}
	})
	if updating && !asked && existing.DashboardHash == bundle.Hash() {
		p.Success("Your dashboard at https://%s is already up to date", existing.Hostname)
		p.Detail("Nothing was changed, so there was no need to log in to Cloudflare.")
		p.Detail("To publish it again anyway, run %s.", ui.Cmd("portico init --force"))
		p.Next(ui.Suggestion{Command: "portico open", Why: "Open the dashboard"})
		return nil
	}
	if !*yes && !a.ask.Interactive() {
		return &ui.Problem{
			What: "Setup asks before it changes anything in your Cloudflare account, and there is no terminal here to ask on.",
			Fix:  "To go ahead without being asked, add --yes (and --domain if the account has more than one):",
			Run:  []string{"portico init --yes"},
			Code: 2,
		}
	}

	if existing != nil {
		if *domain == "" {
			*domain = existing.ZoneName
		}
		if *hostname == "" {
			*hostname = existing.Hostname
		}
		if *email == "" {
			*email = existing.OwnerEmail
		}
	}

	if updating {
		p.Title("Updating Portico at https://%s", existing.Hostname)
		switch {
		case existing.DashboardHash == bundle.Hash():
			p.Line("The dashboard is already the one in this portico (%s). It will be published again as asked.", version)
		case existing.DashboardVersion != "":
			p.Line("The dashboard there is from Portico %s. This replaces it with the one from %s.", existing.DashboardVersion, version)
		default:
			p.Line("This replaces the dashboard there with the one from Portico %s.", version)
		}
		p.Line("Publishing it needs your Cloudflare login. Your machines, services and devices are kept.")
	} else {
		p.Title("Setting up Portico")
		p.Line("This puts a private dashboard in your own Cloudflare account. It takes about two minutes.")
	}
	sess, err := a.connect(ctx)
	if err != nil {
		return err
	}
	defer sess.close()

	looking := p.Step("Looking up your domains")
	zones, err := sess.client.Zones(ctx)
	if err != nil {
		looking.Fail("")
		return err
	}
	looking.Stop()
	zone, err := a.chooseZone(ctx, zones, *domain)
	if err != nil {
		return err
	}
	if *email == "" {
		user, err := sess.client.CurrentUser(ctx)
		if err != nil || user.Email == "" {
			return &ui.Problem{
				What: "Portico could not read the email address of your Cloudflare login, which it uses to decide who may open the dashboard.",
				Fix:  "Say which email may open the dashboard:",
				Run:  []string{"portico init --email you@example.com"},
			}
		}
		*email = user.Email
	}
	if *hostname == "" {
		*hostname = "portico." + zone.Name
	}
	name := *machineName
	if name == "" {
		host, _ := os.Hostname()
		name = agent.CleanName(host)
	}

	p.Blank()
	a.initSummary(initPlan{
		updating: updating, account: zone.Account.Name, hostname: *hostname, domain: zone.Name,
		email: *email, worker: common.name, machine: name, addMachine: !*noMachine,
	})
	if !*yes {
		p.Blank()
		ok, err := a.ask.Confirm(ctx, "Go ahead?", true)
		if err != nil {
			return err
		}
		if !ok {
			p.Line("Nothing was changed.")
			return nil
		}
	}
	p.Blank()

	steps := newProgress(p)
	installer := setup.NewInstaller(sess.client, steps)
	state, err := installer.Init(ctx, setup.Options{
		Name:       common.name,
		Zone:       zone,
		Hostname:   *hostname,
		OwnerEmail: *email,
		Version:    version,
		StatePath:  statePath,
	})
	unconfirmed := errors.Is(err, setup.ErrNotConfirmed)
	if unconfirmed {
		steps.Close(nil)
		p.Warn("The login page has not appeared yet. A new address can take a few minutes to start working.")
	} else {
		steps.Close(err)
	}
	if err != nil && !unconfirmed {
		return err
	}

	machineAdded := false
	identity := ""
	if !*noMachine {
		// Never fatal: the dashboard is up either way, and `portico join` still works.
		identity, err = resolveIdentity(*identityPath)
		if err == nil {
			err = installer.AddThisMachine(ctx, state, identity, name)
		}
		steps.Close(nil)
		if err != nil {
			p.Warn("This computer was not added to your list of machines: %s", sentence(err.Error()))
			p.Detail("You can add it later. In the dashboard choose \"Add a machine\", then run %s.", ui.Cmd("portico join https://"+state.Hostname))
		} else {
			machineAdded = true
		}
	}

	a.initDone(state, unconfirmed)
	if ctx.Err() != nil {
		return nil
	}

	dashboard := "https://" + state.Hostname
	var next []ui.Suggestion
	keep := ui.Suggestion{Command: "portico up --background", Why: "Keep this computer connected, so its services can be reached"}
	open := ui.Suggestion{Command: "portico open", Why: "Open the dashboard and turn on a service"}
	offer := a.ask.Interactive() && !*yes
	if machineAdded {
		connected := false
		if offer {
			p.Blank()
			connected = a.offerBackground(ctx, "Keep this computer connected in the background?", backgroundOptions{identity: identity, explicitIdentity: *identityPath != ""})
		}
		if !connected {
			next = append(next, keep)
		}
	}
	opened := false
	if offer && ctx.Err() == nil {
		p.Blank()
		if yes, err := a.ask.Confirm(ctx, "Open the dashboard now?", true); err == nil && yes {
			opened = a.openDashboard(dashboard)
		}
	}
	if !opened {
		next = append(next, open)
	}
	next = append(next, ui.Suggestion{Command: "portico status", Why: "See how this computer is set up"})
	p.Next(next...)
	return nil
}

// initPlan is what setup is about to do, for showing before it does it.
type initPlan struct {
	updating          bool
	account, hostname string
	domain, email     string
	worker, machine   string
	addMachine        bool
}

// initSummary says what will be created in the person's Cloudflare account, and where.
func (a *app) initSummary(plan initPlan) {
	p := a.out
	account := "your Cloudflare account"
	if plan.account != "" {
		account = fmt.Sprintf("your Cloudflare account (%s)", plan.account)
	}
	if plan.updating {
		p.Line("This will update your dashboard at %s in %s.", ui.Strong("https://"+plan.hostname), account)
		p.Line("Who can open it stays the same: only %s.", plan.email)
		if plan.addMachine {
			p.Line("This computer stays on your list of machines as %q.", plan.machine)
		}
		return
	}
	p.Line("This will create the following in %s:", account)
	p.Blank()
	p.Note("A dashboard at %s", ui.Strong("https://"+plan.hostname))
	p.Detail("It is a Worker called %q with a small database of the same name.", plan.worker)
	p.Note("A login in front of it that only %s can pass", ui.Strong(plan.email))
	p.Note("A limited API token for the dashboard itself")
	p.Detail("It can manage tunnels in the account, and addresses and certificates on %s. Nothing else.", plan.domain)
	if plan.addMachine {
		p.Note("This computer on your list of machines, as %q", plan.machine)
	}
	p.Blank()
	p.Line("Nothing that is already in your account is changed. %s removes all of it again.", ui.Cmd("portico uninstall"))
}

// initDone says where the dashboard is and who can open it.
func (a *app) initDone(state *setup.State, unconfirmed bool) {
	p := a.out
	p.Blank()
	if unconfirmed {
		p.Title("Portico is set up, and should start working in a few minutes.")
	} else {
		p.Title("Portico is ready.")
	}
	p.Blank()
	p.Rows(
		ui.Row{Label: "Dashboard", Value: "https://" + state.Hostname},
		ui.Row{Label: "Who can open it", Value: "Only " + state.OwnerEmail + ", after logging in"},
	)
	if unconfirmed {
		p.Blank()
		p.Line("In a few minutes, open the dashboard and check that it asks you to log in.")
		p.Line("If it still does not, run %s again.", ui.Cmd("portico init"))
	}
}

// chooseZone picks the domain to use: the one named, the only one there is, or the one
// the person picks from a list.
func (a *app) chooseZone(ctx context.Context, zones []cf.Zone, domain string) (cf.Zone, error) {
	var active []cf.Zone
	var names []string
	for _, zone := range zones {
		if zone.Status == "active" {
			active = append(active, zone)
			names = append(names, zone.Name)
		}
	}
	if len(active) == 0 {
		return cf.Zone{}, &ui.Problem{
			What: "There is no active domain in this Cloudflare account. Portico needs one for the dashboard's address.",
			Fix:  "Add a domain at https://dash.cloudflare.com/ and wait until Cloudflare shows it as Active. Then run:",
			Run:  []string{"portico init"},
		}
	}
	if domain != "" {
		for _, zone := range active {
			if strings.EqualFold(zone.Name, domain) {
				a.out.Success("Using your domain %s", zone.Name)
				return zone, nil
			}
		}
		return cf.Zone{}, &ui.Problem{
			What: fmt.Sprintf("%q is not an active domain in this Cloudflare account.", domain),
			Fix:  "The active domains are: " + strings.Join(names, ", ") + ". Pick one of those:",
			Run:  []string{"portico init --domain " + names[0]},
		}
	}
	if len(active) == 1 {
		a.out.Success("Using your domain %s", active[0].Name)
		return active[0], nil
	}
	choice, err := a.ask.Select(ctx, "Which domain should Portico use? The dashboard will be at portico.<domain>.", names, 0)
	if errors.Is(err, ui.ErrNotInteractive) {
		return cf.Zone{}, &ui.Problem{
			What: "This Cloudflare account has several domains, and there is no terminal here to ask which one to use.",
			Fix:  "Say which with --domain. The active domains are: " + strings.Join(names, ", ") + ".",
			Run:  []string{"portico init --domain " + names[0]},
			Code: 2,
		}
	}
	if err != nil {
		return cf.Zone{}, err
	}
	return active[choice], nil
}

func (a *app) cmdUninstall(ctx context.Context, args []string) error {
	me := findCommand(commands, "uninstall")
	fs := newFlags(me)
	common := addCommon(fs)
	purge := fs.Bool("purge-data", false, "also delete the database, with your list of machines, services and devices")
	yes := fs.Bool("yes", false, "do not ask first")
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	statePath, err := common.resolveState()
	if err != nil {
		return err
	}
	before, err := setup.LoadState(statePath)
	if err != nil {
		return err
	}
	p := a.out
	if before == nil {
		return &ui.Problem{
			What: "Portico was not set up from this computer, so there is nothing here to remove.",
			Fix:  "Run this on the computer where " + ui.Cmd("portico init") + " was run. To only disconnect this computer, use " + ui.Cmd("portico down") + ".",
		}
	}
	// Asked only when there is someone to ask. Scripts that ran this before still can.
	if a.ask.Interactive() && !*yes {
		if before.Hostname != "" {
			p.Line("This removes your dashboard at %s from your Cloudflare account.", ui.Strong("https://"+before.Hostname))
		} else {
			p.Line("The dashboard was removed earlier. Its database is still in your Cloudflare account.")
		}
		if *purge {
			p.Line("It also deletes the database, with your list of machines, services and devices, and every machine's tunnel. That cannot be undone.")
		} else {
			p.Line("The database is kept, so %s brings everything back as it was. Add --purge-data to delete it too.", ui.Cmd("portico init"))
		}
		ok, err := a.ask.Confirm(ctx, "Go ahead?", !*purge)
		if err != nil {
			return err
		}
		if !ok {
			p.Line("Nothing was changed.")
			return nil
		}
		p.Blank()
	}
	sess, err := a.connect(ctx)
	if err != nil {
		return err
	}
	defer sess.close()
	steps := newProgress(p)
	err = setup.NewInstaller(sess.client, steps).Uninstall(ctx, statePath, *purge)
	steps.Close(err)
	if err != nil {
		return err
	}
	if *purge {
		// The machine list went with the database, so this computer's key means nothing now.
		if path, err := resolveIdentity(*identityPath); err == nil {
			if before.Hostname != "" {
				setup.ForgetThisMachine(path, before.Hostname)
				if id, _ := agent.LoadIdentity(path); id == nil {
					a.stopBackgroundQuietly(ctx)
				}
			} else if id, _ := agent.LoadIdentity(path); id != nil {
				// The dashboard was removed in an earlier run, so its address is no
				// longer on record to compare this computer's key against.
				p.Note("This computer still has a machine key for %s. If that was this install, run %s.", id.URL, ui.Cmd("portico agent forget"))
			}
		}
		p.Success("Portico is gone from your Cloudflare account")
		return nil
	}
	p.Success("The dashboard is gone from your Cloudflare account")
	p.Next(
		ui.Suggestion{Command: "portico init", Why: "Set it up again, with the same machines and services"},
		ui.Suggestion{Command: "portico uninstall --purge-data", Why: "Delete the database too"},
	)
	return nil
}
