package main

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
)

func TestJoinNeedsAnAddress(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("join"); code != 2 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: Which dashboard should this computer join? Its address is missing.
  The dashboard shows the exact command under "Add a machine". It looks like this:
    portico join https://portico.example.com
`)

	h = newHarness(t, "", false)
	if code := h.run("join", "http://portico.example.com/login"); code != 2 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: "http://portico.example.com/login" is not a dashboard's address.
  The dashboard shows the exact command under "Add a machine". It looks like this:
    portico join https://portico.example.com
  Details: give only the dashboard's address, such as https://portico.example.com
`)
	if _, err := os.Stat(h.identityPath()); !os.IsNotExist(err) {
		t.Fatal("a key was made for an address that is not one")
	}
}

func TestJoinChecksTheAddressBeforeAskingForACode(t *testing.T) {
	// Nothing answers at this address.
	h := newHarness(t, "ABCDE-FGHJK\n", true)
	if code := h.run("join", "http://127.0.0.1:1"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), "✗ Looking for your dashboard at http://127.0.0.1:1\n")
	contains(t, h.errs.String(), "Error: Could not reach http://127.0.0.1:1.\n  Check this computer's internet connection and try again. `portico doctor` can tell you more.\n")
	if strings.Contains(h.out.String(), "Pairing code") {
		t.Fatal("a code was asked for though the dashboard cannot be reached")
	}

	// Something answers, but with a login page: the dashboard needs updating.
	dashboard := newDashboard(t)
	dashboard.loginEverywhere = true
	h = newHarness(t, "ABCDE-FGHJK\n", true)
	if code := h.run("join", dashboard.URL); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: That address asked for a login instead of answering.
  Check that `+dashboard.URL+` is your Portico dashboard's address. If it is, the dashboard needs updating: run this on the computer that set Portico up:
    portico init
`)
	if _, err := os.Stat(h.identityPath()); !os.IsNotExist(err) {
		t.Fatal("a key was saved for a dashboard that never answered")
	}
}

func TestJoinFromCodeToApprovalToBackground(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.approveOnHello = 2
	// The code, then yes to staying connected.
	h := newHarness(t, "ABCDE-FGHJK\ny\n", true)
	h.service.onInstall = func() {
		log, err := openAgentLog(agentLogPath(h.identityPath()), h.now)
		if err != nil {
			t.Error(err)
			return
		}
		log.Printf(`Connected as "pi". Leave this running.`)
		log.Close()
	}
	if code := h.run("join", dashboard.URL, "--name", "pi"); code != 0 {
		t.Fatalf("exit %d: %s\n%s", code, h.errs.String(), h.out.String())
	}
	id, err := agent.LoadIdentity(h.identityPath())
	if err != nil || id == nil || id.MachineID != "00000000000000aa" {
		t.Fatalf("identity: %+v, %v", id, err)
	}
	fingerprint, _ := id.Fingerprint()
	// The box is as wide as the address in it, which changes from run to run, so it is
	// checked by what it says. Everything around it is checked to the letter.
	out := h.out.String()
	boxStart, boxEnd := strings.Index(out, "┌"), strings.Index(out, "┘\n")+len("┘\n")
	if boxStart < 0 || boxEnd < boxStart {
		t.Fatalf("no fingerprint box:\n%s", out)
	}
	same(t, out[:boxStart], `✓ Found your dashboard at `+dashboard.URL+`

This computer will join as "pi". To get a pairing code, open the dashboard
and choose "Add a machine". The code works once, for ten minutes.

Pairing code from the dashboard: ✓ The dashboard accepted the code

`)
	box := out[boxStart:boxEnd]
	contains(t, box, "┌─ Check this fingerprint ─", "│     "+fingerprint+" ", "│ Open "+dashboard.URL+" and approve \"pi\". Approve it only if the", "dashboard shows this same fingerprint.")
	same(t, out[boxEnd:], `
  Waiting for you to approve it in the dashboard (Ctrl-C stops waiting; the request stays open)…
✓ Approved. This machine is now part of your Portico

Keep this machine connected in the background? [Y/n]   Starting the background connection…
✓ This computer is connected, and stays connected in the background (pretend service)

Next steps
  portico status   Check on this machine

Then turn a service on for this machine in the dashboard: `+dashboard.URL+`
`)
	if h.service.installs != 1 {
		t.Fatalf("the background service was installed %d times", h.service.installs)
	}
	want := []string{"up", "--service", "--cloudflared", "/opt/tools/cloudflared"}
	if got := h.service.cfg; got.Binary != "/usr/local/bin/portico" || strings.Join(got.Args, " ") != strings.Join(want, " ") {
		t.Fatalf("service runs %s %q", got.Binary, got.Args)
	}
}

func TestJoinWithACodeThatIsRefused(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "WRONG-CODEX\n", true)
	if code := h.run("join", dashboard.URL); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ Sending the code to the dashboard\n")
	same(t, h.errs.String(), `Error: That pairing code was not accepted.
  A code works once and for ten minutes. In the dashboard choose "Add a machine" for a new one, then run this again.
`)
	// The key is kept, so the next attempt uses the same one.
	first, _ := agent.LoadIdentity(h.identityPath())
	if first == nil || first.MachineID != "" {
		t.Fatalf("identity after a refused code: %+v", first)
	}
	again := newHarnessIn(t, first, "ABCDE-FGHJK\n")
	if code := again.run("join", dashboard.URL, "--wait", "0"); code != 0 {
		t.Fatalf("second attempt: exit %d: %s", code, again.errs.String())
	}
	second, _ := agent.LoadIdentity(again.identityPath())
	if second.PrivateKey != first.PrivateKey || second.MachineID == "" {
		t.Fatal("the second attempt did not carry on with the first one's key")
	}
	contains(t, again.out.String(), "Next steps\n  portico status            See whether it has been approved\n  portico up --background   Once approved, keep this machine connected\n")
}

// newHarnessIn makes a harness whose config directory already holds an identity.
func newHarnessIn(t *testing.T, id *agent.Identity, input string) *harness {
	t.Helper()
	h := newHarness(t, input, true)
	if err := agent.SaveIdentity(h.identityPath(), id); err != nil {
		t.Fatal(err)
	}
	return h
}

func TestJoinWithNoCode(t *testing.T) {
	dashboard := newDashboard(t)
	for _, input := range []string{"", "\n", "   \n"} {
		h := newHarness(t, input, true)
		if code := h.run("join", dashboard.URL); code != 1 {
			t.Fatalf("input %q: exit %d", input, code)
		}
		same(t, h.errs.String(), "Error: No pairing code was entered.\n  Open "+dashboard.URL+", choose \"Add a machine\", and run this again with the code it shows.\n")
		if dashboard.status != "" {
			t.Fatal("something was sent to the dashboard without a code")
		}
	}
}

func TestJoinTakesAPipedCodeAndNeverPrompts(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.approveOnHello = 1
	// Not a terminal: the code comes down a pipe, and nothing may be asked.
	h := newHarness(t, "ABCDE-FGHJK\n", false)
	if code := h.run("join", dashboard.URL, "--name", "pi"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	out := h.out.String()
	contains(t, out, "✓ The dashboard accepted the code", "✓ Approved. This machine is now part of your Portico",
		"Next steps\n  portico up --background   Keep this machine connected, so its services can be reached\n  portico status            Check on this machine\n")
	if strings.Contains(out, "[Y/n]") || h.service.installs != 0 {
		t.Fatalf("something was offered with nobody to answer:\n%s", out)
	}

	// With --background it is done without asking.
	dashboard = newDashboard(t)
	dashboard.approveOnHello = 1
	h = newHarness(t, "ABCDE-FGHJK\n", false)
	if code := h.run("join", dashboard.URL, "--background"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	if h.service.installs != 1 {
		t.Fatal("--background did not start the background connection")
	}
}

func TestJoinWhenTheRequestIsRejectedOrNeverAnswered(t *testing.T) {
	// Rejected: the dashboard stops recognising the machine.
	dashboard := newDashboard(t)
	h := newHarness(t, "ABCDE-FGHJK\n", true)
	rejected := false
	real := h.sleep
	h.sleep = func(ctx context.Context, d time.Duration) error {
		if !rejected {
			rejected = true
			dashboard.set(func() { dashboard.status = "" })
		}
		return real(ctx, d)
	}
	if code := h.run("join", dashboard.URL); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ This machine was not approved\n")
	same(t, h.errs.String(), `Error: The dashboard no longer lists this machine, so the request was most likely rejected there.
  To ask again, delete this machine's key and pair it once more:
    portico agent forget
    portico join `+dashboard.URL+`
`)

	// Never answered: after the wait it says how to carry on, and that is not a failure.
	dashboard = newDashboard(t)
	h = newHarness(t, "ABCDE-FGHJK\n", true)
	if code := h.run("join", dashboard.URL, "--wait", "30s"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "• Not approved yet. The request stays open\n\nNext steps\n  portico status            See whether it has been approved\n")
	if dashboard.hellos < 5 {
		t.Fatalf("gave up after asking %d times in 30s", dashboard.hellos)
	}
}

func TestJoinAgainPicksUpWhereItLeftOff(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "pending"
	dashboard.approveOnHello = 3
	h := newHarness(t, "n\n", true)
	id := h.pairWith(dashboard, "pi")
	fingerprint, _ := id.Fingerprint()
	if code := h.run("join", dashboard.URL); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	out := h.out.String()
	contains(t, out, "✓ This computer has already asked to join "+dashboard.URL+" as \"pi\"\n", fingerprint,
		"✓ Approved. This machine is now part of your Portico\n",
		"Keep this machine connected in the background? [Y/n] \nNext steps\n  portico up --background")
	if strings.Contains(out, "Pairing code") {
		t.Fatalf("a second code was asked for:\n%s", out)
	}

	// Paired with a different dashboard: refuse, and say how to start over.
	other := newDashboard(t)
	h = newHarness(t, "ABCDE-FGHJK\n", true)
	h.pairWith(dashboard, "pi")
	if code := h.run("join", other.URL); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: This computer is already paired with `+dashboard.URL+` as "pi".
  Run `+"`portico status`"+` to check on it. To pair it afresh, delete its key first:
    portico agent forget
`)
}

func TestAgentPairStillWorksTheOldWay(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.approveOnHello = 1
	h := newHarness(t, "ABCDE-FGHJK\n", false)
	if code := h.run("agent", "pair", "--url", dashboard.URL, "--name", "pi"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	out := h.out.String()
	contains(t, out, "Pairing code from the dashboard: \n✓ The dashboard accepted the code\n", "Check this fingerprint", "✓ Approved. This machine is now part of your Portico")
	if strings.Contains(out, "Looking for your dashboard") {
		t.Fatalf("agent pair checked the address first, which it never did:\n%s", out)
	}
	h = newHarness(t, "", false)
	if code := h.run("agent", "pair"); code != 2 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.errs.String(), "    portico agent pair --url https://portico.example.com\n")
}
