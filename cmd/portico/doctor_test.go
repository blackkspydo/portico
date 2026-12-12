package main

import (
	"context"
	"errors"
	"net"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
)

func TestDoctorWhenAllIsWell(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	dashboard.date = testNow
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.service.installed, h.service.running, h.service.since = true, true, testNow.Add(-26*time.Hour)
	if code := h.run("doctor"); code != 0 {
		t.Fatalf("exit %d: %s\n%s", code, h.errs.String(), h.out.String())
	}
	files := filepath.Dir(filepath.Dir(h.identityPath()))
	same(t, h.out.String(), `Checking this computer

✓ Portico's files are readable and private (`+files+`)
✓ This machine's identity is valid ("pi", paired with `+dashboard.URL+`)
✓ `+dashboard.URL+` is reachable and asks visitors to log in
✓ Machines can reach the dashboard without a login (`+dashboard.URL+`/agent/hello)
✓ This computer's clock is right (within 2s of Cloudflare's)
✓ The dashboard knows this machine and has approved it
✓ cloudflared 2026.12.0 runs (/opt/tools/cloudflared)
✓ Cloudflare's tunnel network can be reached (region1.v2.argotunnel.com:7844)
✓ This computer is connected in the background, since 12 December, 12:02 (pretend service)

Everything checks out.
`)
}

func TestDoctorOnAFreshComputer(t *testing.T) {
	h := newHarness(t, "", false)
	h.cloudflared = ""
	if code := h.run("doctor"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	files := filepath.Dir(filepath.Dir(h.identityPath()))
	same(t, h.out.String(), `Checking this computer

• Portico has saved nothing on this computer yet (it would be in `+files+`)
• This computer is not paired with a dashboard
• No dashboard is known on this computer, so there is none to check
• No dashboard is known on this computer, so there is no machine path to check
✓ This computer's clock is right (within 2s of Cloudflare's)
• This computer is not a paired machine, so there is nothing to approve
• cloudflared is not installed yet. Portico offers to download it when this computer first connects
✓ Cloudflare's tunnel network can be reached (region1.v2.argotunnel.com:7844)
• Nothing runs in the background, and nothing needs to: this computer is not a paired machine

Everything checks out.
`)
}

func TestDoctorFindsProblemsAndSaysHowToFixThem(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "pending"
	dashboard.loginEverywhere = true
	dashboard.date = testNow.Add(-7 * time.Minute)
	h := newHarness(t, "", false)
	id := h.pairWith(dashboard, "pi")
	fingerprint, _ := id.Fingerprint()
	h.cloudflared = ""
	h.dial = func(context.Context, string, string) (net.Conn, error) {
		return nil, errors.New("connection timed out")
	}
	h.service.installed, h.service.detail = true, "it last stopped with exit code 1"
	if code := h.run("doctor"); code != 1 {
		t.Fatalf("exit %d, want 1", code)
	}
	if h.errs.String() != "" {
		t.Fatalf("doctor reports in its own list, not as an error: %s", h.errs.String())
	}
	out := h.out.String()
	contains(t, out,
		"✗ The dashboard asks machines to log in, which they cannot do.\n  The dashboard's settings are out of date. On the computer that set Portico up, run:\n    portico init\n",
		"✗ This computer's clock is off by about 7m0s. The dashboard refuses machines that are more than 5 minutes out.\n  Switch on automatic date and time in this computer's settings.\n",
		"✗ cloudflared, the program that carries the connection, is not installed.\n  Run this and accept the download, or install it yourself from",
		"✗ This network does not let connections out to Cloudflare's tunnel network (region1.v2.argotunnel.com:7844).\n  Allow outgoing connections to port 7844, TCP and UDP, on your router or firewall.",
		"✗ The background connection is set up but not running: it last stopped with exit code 1.\n  See why, then start it again:\n    portico logs\n    portico up --background\n",
		"\n6 problems found. Start with the first, then run `portico doctor` again.\n",
	)
	// With the login in the way the dashboard cannot be asked about approval. Once that
	// is fixed, the next thing in the way is that nobody approved the machine.
	contains(t, out, "✗ That address asked for a login instead of answering.")
	dashboard.set(func() { dashboard.loginEverywhere = false; dashboard.date = testNow.Add(90 * time.Second) })
	h.out.buf.Reset()
	h.run("doctor")
	contains(t, h.out.String(),
		"✗ This machine is waiting for approval.\n  Open "+dashboard.URL+" and approve it, if it shows the fingerprint "+fingerprint+".\n    portico open\n",
		"! This computer's clock is off by about 1m30s. More than 5 minutes and the dashboard will refuse it.\n")
}

func TestDoctorOnADashboardWithoutItsLogin(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	dashboard.open = true
	dashboard.date = testNow
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	if code := h.run("doctor"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ "+dashboard.URL+" answered without asking for a login.\n  That should never happen. Put the login back now, and please report it at https://github.com/blackkspydo/portico/issues:\n    portico init\n",
		"One problem found. Fix it as described above, then run `portico doctor` again.\n")
}

func TestDoctorWhenTheDashboardCannotBeReached(t *testing.T) {
	h := newHarness(t, "", false)
	id, _ := agent.NewIdentity("http://127.0.0.1:1", "pi")
	id.MachineID = "00000000000000aa"
	if err := agent.SaveIdentity(h.identityPath(), id); err != nil {
		t.Fatal(err)
	}
	if code := h.run("doctor"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(),
		"✗ Could not reach http://127.0.0.1:1.\n  Check this computer's internet connection and try again.",
		"• Not checked, because the dashboard could not be reached\n",
		// The clock is still checked, against somewhere else.
		"✓ This computer's clock is right",
		"• This computer is not set to connect in the background\n  To keep it connected after this window closes and after a restart:\n    portico up --background\n",
	)
}

func TestDoctorNoticesFilesOthersCanRead(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Windows keeps files private another way")
	}
	dashboard := newDashboard(t)
	dashboard.status = "active"
	dashboard.date = testNow
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	if err := os.Chmod(h.identityPath(), 0o644); err != nil {
		t.Fatal(err)
	}
	if code := h.run("doctor"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ Other people on this computer can read "+h.identityPath()+" (its mode is 0644).\n  It holds, or leads to, this machine's key. Make it yours alone:\n    chmod 600 ")

	// And an identity file that is not one.
	if err := os.WriteFile(h.identityPath(), []byte("{}"), 0o600); err != nil {
		t.Fatal(err)
	}
	h.out.buf.Reset()
	h.run("doctor")
	out := h.out.String()
	contains(t, out, "✗ This machine's identity file cannot be used:", "and pair this computer again:\n    portico join <dashboard address>\n")
	if strings.Contains(out, "has approved it") {
		t.Fatalf("a machine with no usable identity was reported as approved:\n%s", out)
	}
}

func TestDoctorSetUpComputerThatIsNotAMachine(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.date = testNow
	h := newHarness(t, "", false)
	h.setUp(strings.TrimPrefix(dashboard.URL, "http://"))
	// The saved address is https, which the pretend dashboard is not. What matters here
	// is that the dashboard the checks are about comes from the setup record.
	h.run("doctor")
	contains(t, h.out.String(), "• This computer set up the dashboard but is not one of its machines\n", "https://"+strings.TrimPrefix(dashboard.URL, "http://"))
}
