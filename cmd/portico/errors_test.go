package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net"
	"net/url"
	"os"
	"strings"
	"testing"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cf"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/service"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// shown is an error as the person sees it.
func shown(err error) string {
	var out bytes.Buffer
	ui.Plain(&out).Problem(explain(err))
	return out.String()
}

type timeout struct{}

func (timeout) Error() string   { return "i/o timeout" }
func (timeout) Timeout() bool   { return true }
func (timeout) Temporary() bool { return true }

// Every error a person can run into says what went wrong, then exactly what to do.
func TestEveryKnownErrorSaysWhatToDo(t *testing.T) {
	const dashboard = "https://portico.example.com"
	cases := []struct {
		name string
		err  error
		want string
	}{
		{"not paired", agent.ErrNotPaired, `Error: This computer is not paired with a dashboard yet.
  In your dashboard choose "Add a machine", then run:
    portico join <dashboard address>
`},
		{"not recognised", at(dashboard, fmt.Errorf("checking in: %w", agent.ErrNotRecognised)), `Error: The dashboard does not recognise this machine. It was most likely removed there.
  To add it again, delete its old key and pair it once more:
    portico agent forget
    portico join https://portico.example.com
`},
		{"not approved", at(dashboard, agent.ErrNotApproved), `Error: This machine has not been approved yet.
  Open https://portico.example.com, check the fingerprint shown there matches ` + "`portico status`" + `, and approve it. Then run:
    portico up
`},
		{"tunnel replaced", agent.ErrTunnelReplaced, `Error: The dashboard has a different tunnel on record for this machine than the one it is running.
  Another copy of this machine's key may be running on another computer. Stop that one, then take the tunnel back with:
    portico up
`},
		{"forgotten", at(dashboard, agent.ErrForgotten), `Error: This machine's key was deleted from this computer while it was connected.
  To connect it again, pair it once more:
    portico join https://portico.example.com
`},
		{"no API access", agent.ErrNoAPIAccess, `Error: The dashboard cannot create tunnels yet, because setup could not give it access to Cloudflare.
  On the computer that set Portico up, run this and switch on "Account API Tokens Write" under "Sensitive scopes" on Cloudflare's permission page:
    portico init
`},
		{"clock", fmt.Errorf("%w: it is off by about 7m0s. Set it and try again", agent.ErrClock), `Error: This computer's clock is off by about 7m0s, so the dashboard refused it.
  Switch on automatic date and time in this computer's settings, then try again.
`},
		{"clock, amount unknown", agent.ErrClock, `Error: This computer's clock is wrong, so the dashboard refused it.
  Switch on automatic date and time in this computer's settings, then try again.
`},
		{"login wall", at(dashboard, agent.ErrLoginWall), `Error: That address asked for a login instead of answering.
  Check that https://portico.example.com is your Portico dashboard's address. If it is, the dashboard needs updating: run this on the computer that set Portico up:
    portico init
`},
		{"bad code", agent.ErrBadCode, `Error: That pairing code was not accepted.
  A code works once and for ten minutes. In the dashboard choose "Add a machine" for a new one, then run this again.
`},
		{"busy", agent.ErrBusy, `Error: The dashboard is still setting up this machine's tunnel.
  Wait a minute, then run this again.
`},
		{"old dashboard", agent.ErrOldDashboard, `Error: The dashboard is older than this portico and does not know about services yet.
  Update it by running this on the computer that set Portico up:
    portico init
`},
		{"zero trust", fmt.Errorf("checking the account: %w", setup.ErrZeroTrustNotReady), `Error: Cloudflare Zero Trust is not switched on for this account yet. Portico uses it for the login in front of your dashboard.
  Open https://one.dash.cloudflare.com/ once, choose a team name and the Free plan, then run:
    portico init
`},
		{"wrong checksum", fmt.Errorf("%w: got 12ab, want 34cd", cloudflared.ErrChecksum), `Error: The cloudflared that was downloaded is not the file Portico expects, so it was thrown away.
  A broken download is the usual cause: try once more. If it happens again, do not run that file. Install cloudflared yourself from
  ` + cloudflared.DownloadsURL + `
  and tell us at https://github.com/blackkspydo/portico/issues
  Details: ` + cloudflared.ErrChecksum.Error() + `: got 12ab, want 34cd
`},
		{"cut short", cloudflared.ErrIncomplete, `Error: The cloudflared download was cut short.
  Check this computer's internet connection and run this again.
  Details: ` + cloudflared.ErrIncomplete.Error() + `
`},
		{"no download", cloudflared.ErrUnsupported, `Error: There is no cloudflared download for this kind of computer.
  Install cloudflared yourself from
  ` + cloudflared.DownloadsURL + `
  then run this again. If it is not on your PATH, say where it is with --cloudflared.
`},
		{"took too long", fmt.Errorf("asking the dashboard: %w", context.DeadlineExceeded), `Error: That took too long and was given up on.
  Check this computer's internet connection and try again. ` + "`portico doctor`" + ` can tell you more.
`},
		{"login port in use", errors.New("listening on 127.0.0.1:8976 for the login callback: address already in use"), `Error: Portico could not listen for the answer from Cloudflare's login page.
  Another portico may still be waiting for a login. Close it, or wait a minute, and run this again.
  Details: listening on 127.0.0.1:8976 for the login callback: address already in use
`},
		{"login refused", errors.New("Cloudflare login was not completed: access_denied"), `Error: The Cloudflare login was cancelled or refused.
  Run this again and choose "Authorize" on Cloudflare's permission page.
  Details: Cloudflare login was not completed: access_denied
`},
		{"permission missing", &cf.APIError{Method: "POST", Path: "/accounts/abc/tokens", Status: 403}, `Error: Cloudflare refused that: the login does not have permission for it.
  Run ` + "`portico init`" + ` again and accept every permission on Cloudflare's page, including "Account API Tokens Write" under "Sensitive scopes".
  If you set PORTICO_CF_API_TOKEN, that token is missing a permission.
  Details: cloudflare POST /accounts/abc/tokens: HTTP 403: no error detail returned
`},
		{"slow down", fmt.Errorf("uploading: %w", &cf.APIError{Method: "PUT", Path: "/x", Status: 429}), `Error: Cloudflare asked Portico to slow down.
  Wait a few minutes, then run this again. Nothing is lost: it carries on from where it stopped.
  Details: uploading: cloudflare PUT /x: HTTP 429: no error detail returned
`},
		{"Cloudflare is down", &cf.APIError{Method: "GET", Path: "/zones", Status: 502}, `Error: Cloudflare had a problem of its own.
  Wait a few minutes, then run this again. https://www.cloudflarestatus.com/ shows whether Cloudflare is having trouble.
  Details: cloudflare GET /zones: HTTP 502: no error detail returned
`},
		{"no such address", at("https://portico.exmaple.com", &url.Error{Op: "Post", URL: "https://portico.exmaple.com/agent/pair", Err: &net.DNSError{Err: "no such host", Name: "portico.exmaple.com", IsNotFound: true}}), `Error: There is no such address as portico.exmaple.com.
  Check the spelling. If the address is right and new, give it a few minutes to appear, and check this computer is online.
`},
		{"no answer", at(dashboard, &url.Error{Op: "Post", URL: dashboard + "/agent/hello", Err: timeout{}}), `Error: No answer came from https://portico.example.com in time.
  Check this computer's internet connection and try again. ` + "`portico doctor`" + ` can tell you more.
  Details: Post "https://portico.example.com/agent/hello": i/o timeout
`},
		{"offline", &url.Error{Op: "Get", URL: "https://api.cloudflare.com/client/v4/zones", Err: errors.New("connect: network is unreachable")}, `Error: Could not reach your dashboard.
  Check this computer's internet connection and try again. ` + "`portico doctor`" + ` can tell you more.
  Details: Get "https://api.cloudflare.com/client/v4/zones": connect: network is unreachable
`},
		{"file not ours", fmt.Errorf("reading the identity: %w", &os.PathError{Op: "open", Path: "/home/pi/.config/portico/agent.json", Err: os.ErrPermission}), `Error: Portico was not allowed to read or write one of its files.
  Check that the file belongs to you. ` + "`portico doctor`" + ` shows where Portico keeps its files.
  Details: reading the identity: open /home/pi/.config/portico/agent.json: permission denied
`},
		{"service needs a hand", &service.ManualError{Reason: "This computer has no systemd, so Portico cannot keep itself running here.", Steps: []string{"Start it yourself when the computer starts, with:"}, Commands: []string{"/usr/local/bin/portico up --service"}}, `Error: This computer has no systemd, so Portico cannot keep itself running here.
  Start it yourself when the computer starts, with:
    /usr/local/bin/portico up --service
`},
		{"anything else", errors.New("the database answered with something unexpected"), `Error: The database answered with something unexpected.
  If that does not tell you what to do, run ` + "`portico doctor`" + ` to check this computer.
`},
	}
	for _, c := range cases {
		if got := shown(c.err); got != c.want {
			t.Errorf("%s:\n--- got ---\n%s--- want ---\n%s", c.name, got, c.want)
		}
	}
}

// An error that is already written for a person is shown as it is, and keeps its cause.
func TestWrittenProblemsPassThrough(t *testing.T) {
	cause := errors.New("underneath")
	problem := &ui.Problem{What: "Something specific.", Fix: "Do this.", Cause: cause, Code: 2}
	got := explain(fmt.Errorf("wrapped: %w", problem))
	if got != problem {
		t.Fatalf("got %+v", got)
	}
	if !errors.Is(explain(agent.ErrNotPaired), agent.ErrNotPaired) {
		t.Fatal("an explained error forgot what it was")
	}
}

// No explanation shouts, and every one says what to do.
func TestExplanationsReadCalmly(t *testing.T) {
	for _, err := range []error{
		agent.ErrNotPaired, agent.ErrNotRecognised, agent.ErrNotApproved, agent.ErrTunnelReplaced, agent.ErrForgotten,
		agent.ErrNoAPIAccess, agent.ErrClock, agent.ErrLoginWall, agent.ErrBadCode, agent.ErrBusy, agent.ErrOldDashboard,
		setup.ErrZeroTrustNotReady, cloudflared.ErrChecksum, cloudflared.ErrIncomplete, cloudflared.ErrUnsupported,
		context.DeadlineExceeded, errors.New("anything"),
	} {
		problem := explain(err)
		if problem.Fix == "" {
			t.Errorf("%v: no advice", err)
		}
		if text := shown(err); strings.Contains(text, "!") {
			t.Errorf("%v: has an exclamation mark:\n%s", err, text)
		}
		if first := []rune(problem.What)[0]; first < 'A' || first > 'Z' {
			t.Errorf("%v: %q does not start with a capital", err, problem.What)
		}
	}
}
