package main

import (
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/setup"
)

// setUp records that this computer set up a dashboard at hostname.
func (h *harness) setUp(hostname string) {
	h.t.Helper()
	path, err := setup.DefaultStatePath("portico")
	if err != nil {
		h.t.Fatal(err)
	}
	state := &setup.State{
		Version: 2, InstallID: "0123456789abcdef", Name: "portico",
		AccountID: "acc", ZoneID: "zone", ZoneName: "example.com", TeamDomain: "home.cloudflareaccess.com",
		Hostname: hostname, OwnerEmail: "you@example.com",
	}
	if err := setup.SaveState(path, state); err != nil {
		h.t.Fatal(err)
	}
}

func TestWelcomeOnAFreshComputer(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run(); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico
Open the web services on your own machines, such as Grafana, Jellyfin or a
Raspberry Pi's admin page, from anywhere, at private addresses only your
devices can reach. It runs in your own Cloudflare account: no router ports, no VPN.

Run `+"`portico init`"+` to set up, or `+"`portico join <dashboard address>`"+` to add this computer
to an existing dashboard.

`+"`portico help`"+` lists every command.
`)
}

func TestWelcomeOnceSetUpShowsStatusAndWhatToDoNext(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	h := newHarness(t, "", false)
	h.setUp("portico.example.com")
	h.pairWith(dashboard, "pi")
	if code := h.run(); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico on this computer

  Dashboard     https://portico.example.com
                Set up from this computer. Only you@example.com can open it.
  This machine  "pi", approved
  Background    Not connecting in the background
  cloudflared   2026.12.0 at /opt/tools/cloudflared

• Nothing is wrong, but this computer is only connected while `+"`portico up`"+` is running.

Next steps
  portico up --background   Keep this computer connected, so its services can be reached
  portico help              See every command
`)
}

func TestStatusWhenEverythingIsRight(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.service.installed, h.service.running = true, true
	h.service.since = testNow.Add(-3 * time.Hour)
	if code := h.run("status"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico on this computer

  Dashboard     `+dashboard.URL+`
                Set up from another computer.
  This machine  "pi", approved
  Background    Connected since 11:02 today (pretend service)
  cloudflared   2026.12.0 at /opt/tools/cloudflared

✓ Everything looks right
`)
}

func TestStatusSaysWhatNeedsAttention(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "pending"
	h := newHarness(t, "", false)
	id := h.pairWith(dashboard, "pi")
	fingerprint, _ := id.Fingerprint()
	h.cloudflared = ""
	h.service.installed, h.service.detail = true, "it last stopped with exit code 1"
	if code := h.run("status"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico on this computer

  Dashboard     `+dashboard.URL+`
                Set up from another computer.
  This machine  "pi", waiting for approval
                Fingerprint `+fingerprint+`
  Background    Set up, but not running
  cloudflared   Not installed

Needs attention
! This machine is waiting for approval.
  Open `+dashboard.URL+` and approve it, if it shows the fingerprint `+fingerprint+`.
! The background connection is set up but not running: it last stopped with exit code 1.
  Run `+"`portico logs`"+` to see why, then `+"`portico up --background`"+` to start it again.
! cloudflared, the program that carries the connection, is not installed.
  Run `+"`portico up`"+` and accept the download.
`)
}

func TestStatusWhenTheDashboardForgotThisMachineOrCannotBeAsked(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.run("status")
	contains(t, h.out.String(),
		`This machine  "pi", no longer on the dashboard's list`,
		"! The dashboard no longer lists this machine.\n  Delete its key with `portico agent forget`, then pair it again with `portico join "+dashboard.URL+"`.")

	// A dashboard that does not answer at all.
	h = newHarness(t, "", false)
	id, _ := agent.NewIdentity("http://127.0.0.1:1", "pi")
	id.MachineID = "00000000000000aa"
	if err := agent.SaveIdentity(h.identityPath(), id); err != nil {
		t.Fatal(err)
	}
	if code := h.run("status"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(),
		`This machine  "pi", could not ask the dashboard just now`,
		"! The dashboard could not be asked about this machine. Could not reach http://127.0.0.1:1.\n  Run `portico doctor` to find out why.")
}

func TestStatusReportsFilesItCannotUse(t *testing.T) {
	h := newHarness(t, "", false)
	if err := os.MkdirAll(strings.TrimSuffix(h.identityPath(), "identity.json"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(h.identityPath(), []byte("not json"), 0o600); err != nil {
		t.Fatal(err)
	}
	if code := h.run("status"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "Needs attention\n! This machine's identity file cannot be used:", "and pair this computer again.")
}

func TestStatusAsJSON(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "pending"
	h := newHarness(t, "", false)
	h.setUp("portico.example.com")
	id := h.pairWith(dashboard, "pi")
	h.service.installed, h.service.running, h.service.since = true, true, testNow.Add(-time.Hour)
	if code := h.run("status", "--json"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	var got report
	if err := json.Unmarshal([]byte(h.out.String()), &got); err != nil {
		t.Fatalf("not JSON: %v\n%s", err, h.out.String())
	}
	fingerprint, _ := id.Fingerprint()
	if got.Version != version || got.Dashboard == nil || got.Dashboard.URL != "https://portico.example.com" || got.Dashboard.OwnerEmail != "you@example.com" {
		t.Errorf("dashboard: %+v", got.Dashboard)
	}
	if got.Machine == nil || got.Machine.Name != "pi" || got.Machine.State != "waiting" || got.Machine.Fingerprint != fingerprint || got.Machine.Dashboard != dashboard.URL {
		t.Errorf("machine: %+v", got.Machine)
	}
	if !got.Background.Installed || !got.Background.Running || got.Background.Since == nil || !got.Background.Since.Equal(testNow.Add(-time.Hour)) {
		t.Errorf("background: %+v", got.Background)
	}
	if !got.Cloudflared.Found || got.Cloudflared.Version != "2026.12.0" {
		t.Errorf("cloudflared: %+v", got.Cloudflared)
	}
	if len(got.Problems) != 1 || got.Problems[0].Command != "portico open" || strings.Contains(got.Problems[0].Fix, "\x11") {
		t.Errorf("problems: %+v", got.Problems)
	}
	// Scripts rely on these names, and on a list that is never null.
	for _, key := range []string{`"version"`, `"dashboard"`, `"machine"`, `"background"`, `"cloudflared"`, `"problems"`, `"owner_email"`, `"state"`} {
		if !strings.Contains(h.out.String(), key) {
			t.Errorf("JSON is missing %s", key)
		}
	}
	empty := newHarness(t, "", false)
	empty.run("status", "--json")
	contains(t, empty.out.String(), `"dashboard": null`, `"machine": null`, `"problems": []`)
}

func TestWhen(t *testing.T) {
	now := time.Date(2026, 12, 13, 14, 0, 0, 0, time.Local)
	for moment, want := range map[time.Time]string{
		time.Date(2026, 12, 13, 9, 5, 0, 0, time.Local): "09:05 today",
		time.Date(2026, 12, 1, 9, 5, 0, 0, time.Local):  "1 December, 09:05",
		time.Date(2025, 12, 1, 9, 5, 0, 0, time.Local):  "1 December 2025, 09:05",
	} {
		if got := when(moment, now); got != want {
			t.Errorf("when(%v) = %q, want %q", moment, got, want)
		}
	}
}

func TestOpen(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("open"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: This computer does not know of a dashboard yet.
  Set one up, or add this computer to one that exists:
    portico init
    portico join <dashboard address>
`)

	h = newHarness(t, "", false)
	h.setUp("portico.example.com")
	if code := h.run("open"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), "✓ Opened https://portico.example.com in your browser\n")
	if len(h.opened) != 1 || h.opened[0] != "https://portico.example.com" {
		t.Fatalf("opened %v", h.opened)
	}

	// A paired machine opens the dashboard it belongs to. With no browser, as over SSH,
	// the address is what matters.
	dashboard := newDashboard(t)
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.openBrowser = func(string) error { return errors.New("no display") }
	if code := h.run("open"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), "! No browser could be opened from here. Open this address on a device that has one:\n  "+dashboard.URL+"\n")
}

func TestAgentStatusAndForget(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	h := newHarness(t, "", false)
	if code := h.run("agent", "status"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), "• This machine is not paired with a dashboard.\n\nNext steps\n  portico join <dashboard address>   Pair it\n")

	h = newHarness(t, "", false)
	id := h.pairWith(dashboard, "pi")
	fingerprint, _ := id.Fingerprint()
	if code := h.run("agent", "status"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), "  Dashboard    "+dashboard.URL+"\n  Name         pi\n  Fingerprint  "+fingerprint+"\n  Status       Approved\n")

	// Forgetting deletes the key and takes the background connection down with it.
	h.out.buf.Reset()
	h.service.installed, h.service.running = true, true
	if code := h.run("agent", "forget"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `✓ Deleted this machine's key from this computer
✓ Stopped the background connection on this computer
  It is still on the dashboard's list. Remove it there too: `+dashboard.URL+`

Next steps
  portico join `+dashboard.URL+`   Pair this computer again
`)
	if _, err := os.Stat(h.identityPath()); !os.IsNotExist(err) || h.service.uninstalls != 1 {
		t.Fatalf("key still there (%v) or service still installed (%d removals)", err, h.service.uninstalls)
	}
	h.out.buf.Reset()
	h.run("agent", "forget")
	same(t, h.out.String(), "• This machine has no key to delete.\n")
}

func TestStatusOnAFreshComputerSaysHowToBegin(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("status"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico on this computer

  Dashboard     Not set up from this computer
  This machine  Not paired with a dashboard
  Background    Not connecting in the background
  cloudflared   2026.12.0 at /opt/tools/cloudflared

Portico is not set up on this computer yet.

Next steps
  portico init                       Set up your dashboard
  portico join <dashboard address>   Add this computer to a dashboard you already have
`)
}
