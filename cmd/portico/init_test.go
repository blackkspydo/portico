package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/cf"
	"github.com/blackkspydo/portico/internal/setup"
)

func (h *harness) statePath() string {
	h.t.Helper()
	path, err := setup.DefaultStatePath("portico")
	if err != nil {
		h.t.Fatal(err)
	}
	return path
}

// fakeCloudflare answers the two questions setup asks before it changes anything: which
// domains there are, and who is logged in. Anything else fails the test, because these
// tests stop before setup changes anything.
func (h *harness) fakeCloudflare(zones ...cf.Zone) {
	h.t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var result any
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/zones":
			result = zones
		case r.Method == http.MethodGet && r.URL.Path == "/user":
			result = cf.User{ID: "u1", Email: "you@example.com"}
		default:
			h.t.Errorf("setup called Cloudflare when it should not have: %s %s", r.Method, r.URL.Path)
			w.WriteHeader(http.StatusTeapot)
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"success": true, "result": result})
	}))
	h.t.Cleanup(server.Close)
	h.connect = func(context.Context) (*session, error) {
		client := cf.New("test-token")
		client.BaseURL = server.URL
		return &session{client: client, close: func() {}}, nil
	}
}

func zone(name, status string) cf.Zone {
	return cf.Zone{ID: "zone-" + name, Name: name, Status: status, Account: cf.Account{ID: "acc1", Name: "Home"}}
}

func TestInitWithNobodyToAskNeedsYes(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("init"); code != 2 {
		t.Fatalf("exit %d, want 2", code)
	}
	same(t, h.errs.String(), `Error: Setup asks before it changes anything in your Cloudflare account, and there is no terminal here to ask on.
  To go ahead without being asked, add --yes (and --domain if the account has more than one):
    portico init --yes
`)
	if h.out.String() != "" {
		t.Fatalf("printed %q", h.out.String())
	}
}

func TestInitAsksWhichDomainAndBeforeChangingAnything(t *testing.T) {
	// The second domain, then "no" to going ahead.
	h := newHarness(t, "2\nn\n", true)
	h.fakeCloudflare(zone("example.com", "active"), zone("parked.net", "pending"), zone("home.example.org", "active"))
	if code := h.run("init", "--machine-name", "attic-pi"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Setting up Portico
This puts a private dashboard in your own Cloudflare account. It takes about two minutes.
Which domain should Portico use? The dashboard will be at portico.<domain>.
  1. example.com
  2. home.example.org
Type a number, then Enter [1]: 
This will create the following in your Cloudflare account (Home):

• A dashboard at https://portico.home.example.org
  It is a Worker called "portico" with a small database of the same name.
• A login in front of it that only you@example.com can pass
• A limited API token for the dashboard itself
  It can manage tunnels in the account, and addresses and certificates on home.example.org. Nothing else.
• This computer on your list of machines, as "attic-pi"

Nothing that is already in your account is changed. `+"`portico uninstall`"+` removes all of it again.

Go ahead? [Y/n] Nothing was changed.
`)
	if state, _ := setup.LoadState(h.statePath()); state != nil {
		t.Fatalf("something was saved: %+v", state)
	}
}

func TestInitWithOneDomainAndItsOptions(t *testing.T) {
	h := newHarness(t, "n\n", true)
	h.fakeCloudflare(zone("example.com", "active"))
	if code := h.run("init", "--hostname", "home.example.com", "--email", "me@example.com", "--no-machine", "--name", "gate"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	out := h.out.String()
	contains(t, out,
		"✓ Using your domain example.com\n",
		"• A dashboard at https://home.example.com\n  It is a Worker called \"gate\" with a small database of the same name.\n",
		"• A login in front of it that only me@example.com can pass\n",
	)
	if strings.Contains(out, "list of machines") || strings.Contains(out, "Which domain") {
		t.Fatalf("asked or offered something it should not have:\n%s", out)
	}
}

func TestInitDomainProblems(t *testing.T) {
	h := newHarness(t, "", true)
	h.fakeCloudflare(zone("example.com", "active"), zone("example.org", "active"))
	if code := h.run("init", "--domain", "exmaple.com"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: "exmaple.com" is not an active domain in this Cloudflare account.
  The active domains are: example.com, example.org. Pick one of those:
    portico init --domain example.com
`)

	// Several domains, --yes, and nobody to ask which.
	h = newHarness(t, "", false)
	h.fakeCloudflare(zone("example.com", "active"), zone("example.org", "active"))
	if code := h.run("init", "--yes"); code != 2 {
		t.Fatalf("exit %d, want 2", code)
	}
	same(t, h.errs.String(), `Error: This Cloudflare account has several domains, and there is no terminal here to ask which one to use.
  Say which with --domain. The active domains are: example.com, example.org.
    portico init --domain example.com
`)

	h = newHarness(t, "", true)
	h.fakeCloudflare(zone("parked.net", "pending"))
	if code := h.run("init"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: There is no active domain in this Cloudflare account. Portico needs one for the dashboard's address.
  Add a domain at https://dash.cloudflare.com/ and wait until Cloudflare shows it as Active. Then run:
    portico init
`)
}

func TestInitCancelledAtTheQuestion(t *testing.T) {
	// The input ends, as it does when Ctrl-D is pressed, instead of an answer.
	h := newHarness(t, "", true)
	h.fakeCloudflare(zone("example.com", "active"))
	if code := h.run("init"); code != 130 {
		t.Fatalf("exit %d, want 130", code)
	}
	same(t, h.errs.String(), "Cancelled.\n")
}

func TestInitWhenCloudflareRefuses(t *testing.T) {
	h := newHarness(t, "", true)
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusForbidden)
		json.NewEncoder(w).Encode(map[string]any{"success": false, "errors": []map[string]any{{"code": 9109, "message": "Unauthorized to access requested resource"}}})
	}))
	t.Cleanup(server.Close)
	h.connect = func(context.Context) (*session, error) {
		client := cf.New("test-token")
		client.BaseURL = server.URL
		return &session{client: client, close: func() {}}, nil
	}
	if code := h.run("init"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ Looking up your domains\n")
	same(t, h.errs.String(), `Error: Cloudflare refused that: the login does not have permission for it.
  Run `+"`portico init`"+` again and accept every permission on Cloudflare's page, including "Account API Tokens Write" under "Sensitive scopes".
  If you set PORTICO_CF_API_TOKEN, that token is missing a permission.
  Details: cloudflare GET /zones?page=1&per_page=50: HTTP 403: Unauthorized to access requested resource (code 9109)
`)
}

func TestInitAgainKeepsWhoMayLogIn(t *testing.T) {
	h := newHarness(t, "n\n", true)
	h.setUp("portico.example.com")
	h.fakeCloudflare(zone("example.com", "active"), zone("example.org", "active"))
	if code := h.run("init", "--machine-name", "attic-pi"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	state, _ := setup.LoadState(h.statePath())
	same(t, h.out.String(), `Updating Portico at https://portico.example.com
This replaces the dashboard there with the one from Portico dev.
Publishing it needs your Cloudflare login. Your machines, services and devices are kept.
✓ Using your domain example.com

This will update your dashboard at https://portico.example.com in your Cloudflare account (Home).
Who can open it stays the same: only `+state.OwnerEmail+`.
This computer stays on your list of machines as "attic-pi".

Go ahead? [Y/n] Nothing was changed.
`)
}

func TestInitAgainWithNothingToUpdateDoesNotLogIn(t *testing.T) {
	record := func(h *harness, hash, from string) {
		t.Helper()
		state, err := setup.LoadState(h.statePath())
		if err != nil || state == nil {
			t.Fatalf("no state: %v", err)
		}
		state.DashboardHash, state.DashboardVersion = hash, from
		if err := setup.SaveState(h.statePath(), state); err != nil {
			t.Fatal(err)
		}
	}
	// The harness fails any login. With the dashboard current there is none, and it
	// does not even need a terminal to ask on.
	h := newHarness(t, "", false)
	h.setUp("portico.example.com")
	record(h, bundle.Hash(), "dev")
	if code := h.run("init"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "Your dashboard at https://portico.example.com is already up to date", "portico init --force")

	// --force goes on to the login, and says why.
	h = newHarness(t, "n\n", true)
	h.setUp("portico.example.com")
	record(h, bundle.Hash(), "dev")
	h.fakeCloudflare(zone("example.com", "active"))
	if code := h.run("init", "--force"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "It will be published again as asked.", "Go ahead?")

	// A dashboard from another version is updated, and the versions are named first.
	h = newHarness(t, "n\n", true)
	h.setUp("portico.example.com")
	record(h, "0123456789abcdef", "0.1.1")
	h.fakeCloudflare(zone("example.com", "active"))
	if code := h.run("init"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "The dashboard there is from Portico 0.1.1. This replaces it with the one from dev.", "Go ahead?")

	// And status says so too.
	h.out.buf.Reset()
	h.run("status")
	contains(t, h.out.String(), "Your dashboard is from Portico 0.1.1, and this portico is dev.", "portico init")
}

// The one switch people miss is impossible to miss.
func TestLoginNotice(t *testing.T) {
	h := newHarness(t, "", true)
	h.loginNotice("https://dash.cloudflare.com/oauth2/auth?client_id=abc")
	same(t, h.out.String(), `
Your browser is opening Cloudflare's permission page.

┌─ Before you choose Authorize: one switch to turn on ───────────────────┐
│                                                                        │
│ Scroll to "Sensitive scopes" and switch on:                            │
│                                                                        │
│     Account API Tokens Write                                           │
│                                                                        │
│ Cloudflare leaves it off. Portico uses it to create, and later remove, │
│ the one limited token your dashboard keeps. Without it the dashboard   │
│ cannot connect any machine.                                            │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘

If the browser does not open, visit:
  https://dash.cloudflare.com/oauth2/auth?client_id=abc

`)
}

func TestInitDone(t *testing.T) {
	h := newHarness(t, "", false)
	state := &setup.State{Hostname: "portico.example.com", OwnerEmail: "you@example.com"}
	h.initDone(state, false)
	same(t, h.out.String(), `
Portico is ready.

  Dashboard        https://portico.example.com
  Who can open it  Only you@example.com, after logging in
`)
	h.out.buf.Reset()
	h.initDone(state, true)
	same(t, h.out.String(), `
Portico is set up, and should start working in a few minutes.

  Dashboard        https://portico.example.com
  Who can open it  Only you@example.com, after logging in

In a few minutes, open the dashboard and check that it asks you to log in.
If it still does not, run `+"`portico init`"+` again.
`)
}

// Setup reports by writing sentences. Each becomes a step with an ending.
func TestSetupProgressBecomesSteps(t *testing.T) {
	h := newHarness(t, "", false)
	steps := newProgress(h.app.out)
	for _, chunk := range []string{
		"Checking your Cloudflare account…\n",
		"Creating the data", "base…\nProtecting portico.example.com with a login for you@example.com…\n",
		"Uploading the dashboard…\n",
		"  Note: could not give the dashboard a timer (HTTP 500). Links shared for a set time will turn private only when you next open the dashboard.\n",
		"Giving the dashboard its own limited Cloudflare access…\n",
		"  Note: could not limit how fast strangers may call portico.example.com/agent/ (HTTP 403).\n",
		"  Portico works without it. Free plans allow one rate limiting rule per domain; if yours is in use, that is why.\n",
		"Connecting portico.example.com…\n",
		"Waiting for the login page to appear…\n",
		"  Login page is live.\n",
		"This computer is on your machine list as \"pi\".\n",
		"Removing tunnel portico-pi…\n",
	} {
		steps.Write([]byte(chunk))
	}
	steps.Close(errors.New("Cloudflare said no"))
	same(t, h.out.String(), `✓ Checked your Cloudflare account
✓ Created the database
✓ Protected portico.example.com with a login for you@example.com
! Could not give the dashboard a timer (HTTP 500). Links shared for a set time will turn private only when you next open the dashboard.
✓ Uploaded the dashboard
! Could not limit how fast strangers may call portico.example.com/agent/ (HTTP 403).
  Portico works without it. Free plans allow one rate limiting rule per domain; if yours is in use, that is why.
✓ Gave the dashboard its own limited Cloudflare access
✓ Connected portico.example.com
  Waiting for the login page to appear…
✓ Login page is live
✓ This computer is on your machine list as "pi"
✗ Removing tunnel portico-pi
`)
}

func TestPastTense(t *testing.T) {
	for doing, done := range map[string]string{
		"Creating the database":       "Created the database",
		"Giving the dashboard access": "Gave the dashboard access",
		"Removing address a.b":        "Removed address a.b",
		"Waiting for the login page":  "Waiting for the login page",
	} {
		if got := pastTense(doing); got != done {
			t.Errorf("%q became %q, want %q", doing, got, done)
		}
	}
}

func TestUninstallWhenNothingIsSetUp(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("uninstall"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: Portico was not set up from this computer, so there is nothing here to remove.
  Run this on the computer where `+"`portico init`"+` was run. To only disconnect this computer, use `+"`portico down`"+`.
`)
}

func TestUninstallAsksFirst(t *testing.T) {
	h := newHarness(t, "\n", true)
	h.setUp("portico.example.com")
	if code := h.run("uninstall", "--purge-data"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	// Enter alone means no when the database would be deleted.
	same(t, h.out.String(), `This removes your dashboard at https://portico.example.com from your Cloudflare account.
It also deletes the database, with your list of machines, services and devices, and every machine's tunnel. That cannot be undone.
Go ahead? [y/N] Nothing was changed.
`)
	if state, _ := setup.LoadState(h.statePath()); state == nil || state.Hostname == "" {
		t.Fatal("the setup record was changed")
	}

	h = newHarness(t, "no\n", true)
	h.setUp("portico.example.com")
	h.run("uninstall")
	same(t, h.out.String(), `This removes your dashboard at https://portico.example.com from your Cloudflare account.
The database is kept, so `+"`portico init`"+` brings everything back as it was. Add --purge-data to delete it too.
Go ahead? [Y/n] Nothing was changed.
`)
}
