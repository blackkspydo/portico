package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/service"
)

func TestUpOnAComputerThatIsNotPaired(t *testing.T) {
	for _, args := range [][]string{{"up"}, {"up", "--background"}, {"agent", "run"}} {
		h := newHarness(t, "", false)
		if code := h.run(args...); code != 1 {
			t.Fatalf("%v: exit %d", args, code)
		}
		same(t, h.errs.String(), `Error: This computer is not paired with a dashboard yet.
  In your dashboard choose "Add a machine", then run:
    portico join <dashboard address>
`)
		if h.agentRuns != 0 || h.service.installs != 0 || h.out.String() != "" {
			t.Fatalf("%v: something was started or printed: %q", args, h.out.String())
		}
	}
}

func TestUpShowsWhatIsBeingServed(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	var got agent.RunOptions
	h.agent = func(ctx context.Context, o agent.RunOptions) error {
		got = o
		// The order the real agent reports in: what it serves, then that it is connected.
		o.Log("Serving https://grafana.example.com from localhost:3000.")
		o.Log(`Connected as "pi". Leave this running.`)
		h.clock = h.clock.Add(5 * time.Minute)
		o.Log("Serving https://jellyfin.example.com from localhost:8096.")
		o.Log("No longer serving https://grafana.example.com.")
		h.clock = h.clock.Add(time.Hour)
		o.Log("The tunnel stopped (exit status 1).")
		o.Log("Starting it again in 2s.")
		return nil
	}
	if code := h.run("up"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `  Connecting this computer to `+dashboard.URL+`…
✓ Connected as "pi"
  Leave this window open. Press Ctrl-C to stop.
  To stay connected without a window, stop this and run `+"`portico up --background`"+`.

✓ 14:02:11  Serving https://grafana.example.com from localhost:3000
✓ 14:07:11  Serving https://jellyfin.example.com from localhost:8096
• 14:07:11  No longer serving https://grafana.example.com
! 15:07:11  The tunnel stopped (exit status 1).
• 15:07:11  Starting it again in 2s.

Stopped. This computer is no longer connected.
`)
	if got.IdentityPath != h.identityPath() || got.Cloudflared != "/opt/tools/cloudflared" || got.SyncEvery != 15*time.Second || got.Version != version || got.TunnelLog != nil {
		t.Fatalf("the agent was started with %+v", got)
	}
}

func TestUpWithNothingToServeYet(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.agent = func(ctx context.Context, o agent.RunOptions) error {
		o.Log("Nothing to serve yet. Turn a service on in the dashboard.")
		o.Log(`Connected as "pi". Leave this running.`)
		return nil
	}
	h.run("up", "--check-every", "1m")
	contains(t, h.out.String(), "• 14:02:11  Nothing to serve yet. Turn a service on in the dashboard: "+dashboard.URL+"\n")
}

func TestUpExplainsWhyItCouldNotConnect(t *testing.T) {
	dashboard := newDashboard(t)
	cases := []struct {
		err  error
		want string
	}{
		{agent.ErrNotApproved, "Error: This machine has not been approved yet.\n  Open " + dashboard.URL + ", check the fingerprint shown there matches `portico status`, and approve it. Then run:\n    portico up\n"},
		{agent.ErrNotRecognised, "Error: The dashboard does not recognise this machine. It was most likely removed there.\n  To add it again, delete its old key and pair it once more:\n    portico agent forget\n    portico join " + dashboard.URL + "\n"},
		{fmt.Errorf("%w: it is off by about 7m0s. Set the correct time and try again", agent.ErrClock), "Error: This computer's clock is off by about 7m0s, so the dashboard refused it.\n  Switch on automatic date and time in this computer's settings, then try again.\n"},
	}
	for _, c := range cases {
		h := newHarness(t, "", false)
		h.pairWith(dashboard, "pi")
		h.agent = func(ctx context.Context, o agent.RunOptions) error {
			o.Log("Could not ask the dashboard what to serve (timeout). Carrying on with what was served before.")
			return c.err
		}
		if code := h.run("up"); code != 1 {
			t.Fatalf("%v: exit %d", c.err, code)
		}
		same(t, h.out.String(), "  Connecting this computer to "+dashboard.URL+"…\n✗ Could not connect this computer to "+dashboard.URL+"\n• Could not ask the dashboard what to serve (timeout). Carrying on with what was served before.\n")
		same(t, h.errs.String(), c.want)
	}
}

func TestUpDoesNotStartASecondAgent(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.service.installed, h.service.running = true, true
	if code := h.run("up"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), `✓ This computer is already connected in the background

Next steps
  portico status   See how it is doing
  portico down     Stop it, if you would rather run it in this window
`)
	if h.agentRuns != 0 {
		t.Fatal("a second agent was started")
	}
}

func TestMissingCloudflaredIsOfferedNeverAssumed(t *testing.T) {
	dashboard := newDashboard(t)
	connect := func(ctx context.Context, o agent.RunOptions) error {
		o.Log(`Connected as "pi". Leave this running.`)
		return nil
	}

	// Nobody to ask and no permission given: say which option gives it.
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.cloudflared, h.agent = "", connect
	if code := h.run("up"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.errs.String(), `Error: cloudflared, the Cloudflare program that carries the connection, is not installed, and there is no terminal here to ask whether to download it.
  To let Portico download it, run this again with --download-cloudflared. Or install it yourself from
  `+cloudflared.DownloadsURL+`
  then run this again.
`)
	if h.downloads != 0 || h.agentRuns != 0 {
		t.Fatal("cloudflared was downloaded, or the agent started, without being allowed to")
	}

	// Permission given on the command line.
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.cloudflared, h.agent = "", connect
	if code := h.run("up", "--download-cloudflared"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	own := filepath.Join(h.home, "portico-bin", "cloudflared")
	contains(t, h.out.String(), "  Downloading cloudflared "+cloudflared.Version+"…\n✓ Downloaded cloudflared "+cloudflared.Version+" and checked it against its known checksum\n  It is at "+own+"\n")
	if h.downloads != 1 || h.agentRuns != 1 {
		t.Fatalf("downloads %d, agent runs %d", h.downloads, h.agentRuns)
	}

	// Asked, and the answer is yes (Enter).
	h = newHarness(t, "\n", true)
	h.pairWith(dashboard, "pi")
	h.cloudflared, h.agent = "", connect
	if code := h.run("up"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "cloudflared, the Cloudflare program that carries the connection, is not installed on this computer.\nDownload cloudflared "+cloudflared.Version+" from Cloudflare's GitHub releases now? [Y/n] ")
	if h.downloads != 1 {
		t.Fatal("yes did not download it")
	}

	// Asked, and the answer is no.
	h = newHarness(t, "n\n", true)
	h.pairWith(dashboard, "pi")
	h.cloudflared, h.agent = "", connect
	if code := h.run("up"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.errs.String(), "Error: Portico cannot connect this computer without cloudflared.\n  Install it yourself from\n")
	if h.downloads != 0 || h.agentRuns != 0 {
		t.Fatal("no was not taken for an answer")
	}

	// A path given by hand that leads nowhere.
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	if code := h.run("up", "--cloudflared", "/no/such/cloudflared"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.errs.String(), "Error: There is no cloudflared at /no/such/cloudflared.\n")
}

func TestADownloadThatFailsItsChecksumIsAHardStop(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.cloudflared = ""
	h.downloadCloudflared = func(context.Context, string, func(int64, int64)) (string, error) {
		return "", fmt.Errorf("%w: cloudflared-linux-arm64 should have SHA-256 aaaa but has bbbb. Nothing was installed", cloudflared.ErrChecksum)
	}
	if code := h.run("up", "--download-cloudflared"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ Downloading cloudflared "+cloudflared.Version+"\n")
	same(t, h.errs.String(), `Error: The cloudflared that was downloaded is not the file Portico expects, so it was thrown away.
  A broken download is the usual cause: try once more. If it happens again, do not run that file. Install cloudflared yourself from
  `+cloudflared.DownloadsURL+`
  and tell us at https://github.com/blackkspydo/portico/issues
  Details: the downloaded file does not match its expected checksum: cloudflared-linux-arm64 should have SHA-256 aaaa but has bbbb. Nothing was installed
`)
	if h.agentRuns != 0 {
		t.Fatal("the agent was started with a cloudflared that failed its checksum")
	}
}

// serviceLogs makes the pretend service write what a real one would to the agent's log.
func (h *harness) serviceLogs(lines ...string) {
	h.service.onInstall = func() {
		log, err := openAgentLog(agentLogPath(h.identityPath()), h.now)
		if err != nil {
			h.t.Error(err)
			return
		}
		defer log.Close()
		for _, line := range lines {
			log.Printf("%s", line)
		}
	}
}

func TestUpInTheBackground(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.serviceLogs("portico dev starting in the background.", `Connected as "pi". Leave this running.`)
	h.service.result = service.Result{
		Notes:  []string{"It starts each time you log on."},
		Advice: []service.Advice{{Text: "Right now it stops when you log out. To keep it running, run:", Command: "sudo loginctl enable-linger pi"}},
	}
	if code := h.run("up", "--background"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `  Starting the background connection…
✓ This computer is connected, and stays connected in the background (pretend service)
  It starts each time you log on.
! Right now it stops when you log out. To keep it running, run:
    sudo loginctl enable-linger pi

Next steps
  portico status    Check that it is connected
  portico logs -f   Watch what it is doing
  portico down      Stop it
`)
	cfg := h.service.cfg
	if cfg.Binary != "/usr/local/bin/portico" || strings.Join(cfg.Args, " ") != "up --service --cloudflared /opt/tools/cloudflared" {
		t.Fatalf("service runs %s %q", cfg.Binary, cfg.Args)
	}
	if cfg.LogDir != filepath.Dir(h.identityPath()) {
		t.Fatalf("service logs to %s", cfg.LogDir)
	}
	if h.agentRuns != 0 {
		t.Fatal("the agent was also run in this window")
	}
}

func TestUpInTheBackgroundPassesOnWhatItWasGiven(t *testing.T) {
	dashboard := newDashboard(t)
	dashboard.status = "active"
	h := newHarness(t, "", false)
	id := h.pairWith(dashboard, "pi")
	elsewhere := filepath.Join(h.home, "work.json")
	if err := agent.SaveIdentity(elsewhere, id); err != nil {
		t.Fatal(err)
	}
	// A cloudflared in Portico's own directory needs no mention: the service finds it.
	h.cloudflared = filepath.Join(h.home, "portico-bin", "cloudflared")
	if code := h.run("up", "--background", "--identity", elsewhere, "--check-every", "1m"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	if got := strings.Join(h.service.cfg.Args, " "); got != "up --service --identity "+elsewhere+" --check-every 1m0s" {
		t.Fatalf("service arguments: %s", got)
	}
	// It was set up, but said nothing in its log within the wait: not a failure, a pointer.
	contains(t, h.out.String(), "! The background connection is set up but has not connected yet (pretend service)\n  Run `portico logs` to see what it is doing.\n")
}

func TestUpInTheBackgroundChecksFirstAndReportsFailures(t *testing.T) {
	// Not approved yet: nothing is installed.
	dashboard := newDashboard(t)
	dashboard.status = "pending"
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	if code := h.run("up", "--background"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.errs.String(), "Error: This machine has not been approved yet.\n  Open "+dashboard.URL)
	if h.service.installs != 0 {
		t.Fatal("a service was installed for a machine that is not approved")
	}

	// The system refuses, and says how to do it by hand.
	dashboard.set(func() { dashboard.status = "active" })
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.service.installErr = &service.ManualError{
		Reason:   "Windows would not create the scheduled task that starts Portico when you log on.",
		Steps:    []string{"Open a terminal with \"Run as administrator\" and run this command again.", "Or create a shortcut in your Startup folder to:"},
		Commands: []string{`C:\Tools\portico.exe up --service`},
		Output:   "ERROR: Access is denied.",
	}
	if code := h.run("up", "--background"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.out.String(), "✗ Could not start the background connection\n")
	same(t, h.errs.String(), `Error: Windows would not create the scheduled task that starts Portico when you log on.
  Open a terminal with "Run as administrator" and run this command again.
  Or create a shortcut in your Startup folder to:
    C:\Tools\portico.exe up --service
  Details: ERROR: Access is denied.
`)

	// It starts and at once gives up: show why, from its own log.
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.serviceLogs("portico dev starting in the background.", "Stopping: This machine has not been approved yet. Open the dashboard and approve it.")
	if code := h.run("up", "--background"); code != 1 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), "  Starting the background connection…\n✗ The background connection started, then stopped\n  This machine has not been approved yet. Open the dashboard and approve it.\n")
	if h.errs.String() != "" {
		t.Fatalf("the failure was reported twice: %s", h.errs.String())
	}
}

func TestDown(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("down"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	same(t, h.out.String(), "  Stopping the background connection…\n• This computer is not connected in the background, so there is nothing to stop\n  If `portico up` is running in a window, press Ctrl-C there.\n")

	h = newHarness(t, "", false)
	h.service.installed, h.service.running = true, true
	if code := h.run("down"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `  Stopping the background connection…
✓ Stopped. This computer no longer connects in the background

Next steps
  portico up --background   Connect it again
`)
	if h.service.installed || h.service.uninstalls != 1 {
		t.Fatal("the service is still installed")
	}
}

// --- As the background service -------------------------------------------------------

func readLog(t *testing.T, h *harness) string {
	t.Helper()
	raw, err := os.ReadFile(agentLogPath(h.identityPath()))
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

func TestServiceModeLogsToAFileAndKeepsTrying(t *testing.T) {
	dashboard := newDashboard(t)
	h := newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.agent = func(ctx context.Context, o agent.RunOptions) error {
		switch h.agentRuns {
		case 1:
			return errors.New("could not reach the dashboard: connection refused")
		case 2:
			return fmt.Errorf("%w: it is off by about 7m0s. Set the correct time and try again", agent.ErrClock)
		}
		o.Log("Serving https://grafana.example.com from localhost:3000.")
		o.Log(`Connected as "pi". Leave this running.`)
		return agent.ErrNotRecognised
	}
	if code := h.run("up", "--service"); code != 0 {
		t.Fatalf("exit %d: the service managers would start it again for ever", code)
	}
	if h.out.String() != "" || h.errs.String() != "" {
		t.Fatalf("service mode wrote to the screen: %q %q", h.out.String(), h.errs.String())
	}
	same(t, readLog(t, h), `2026-12-13 14:02:11  portico dev starting in the background.
2026-12-13 14:02:11  Not connected: Could not reach the dashboard: connection refused. If that does not tell you what to do, run `+"`portico doctor`"+` to check this computer. Trying again in 5s.
2026-12-13 14:02:16  Not connected: This computer's clock is off by about 7m0s, so the dashboard refused it. Switch on automatic date and time in this computer's settings, then try again. Trying again in 10s.
2026-12-13 14:02:26  Serving https://grafana.example.com from localhost:3000.
2026-12-13 14:02:26  Connected as "pi". Leave this running.
2026-12-13 14:02:26  Stopping: The dashboard does not recognise this machine. It was most likely removed there. To add it again, delete its old key and pair it once more: portico agent forget ; portico join `+dashboard.URL+`
`)
	if h.agentRuns != 3 {
		t.Fatalf("the agent ran %d times", h.agentRuns)
	}
	if info, _ := os.Stat(agentLogPath(h.identityPath())); info.Mode().Perm() != 0o600 {
		t.Fatalf("the log's mode is %v", info.Mode().Perm())
	}
}

func TestServiceModeStopsQuietlyWhenThereIsNothingToDo(t *testing.T) {
	// Not paired: stop, and do not ask to be started again.
	h := newHarness(t, "", false)
	if code := h.run("up", "--service"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	contains(t, readLog(t, h), "Stopping: This computer is not paired with a dashboard yet.")
	if h.agentRuns != 0 {
		t.Fatal("the agent ran without a pairing")
	}

	// Told to stop: a clean end.
	dashboard := newDashboard(t)
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.agent = func(context.Context, agent.RunOptions) error { return nil }
	if code := h.run("up", "--service"); code != 0 {
		t.Fatalf("exit %d", code)
	}
	contains(t, readLog(t, h), "  Stopped.\n")

	// No cloudflared and nobody to ask: say what to do, and keep trying in case it appears.
	h = newHarness(t, "", false)
	h.pairWith(dashboard, "pi")
	h.cloudflared = ""
	tries := 0
	real := h.sleep
	ctx, cancel := context.WithCancel(context.Background())
	h.sleep = func(c context.Context, d time.Duration) error {
		if tries++; tries == 2 {
			cancel()
		}
		return real(c, d)
	}
	if code := h.app.main(ctx, []string{"up", "--service"}); code != 0 {
		t.Fatalf("exit %d", code)
	}
	contains(t, readLog(t, h), "Not connected: cloudflared is not installed. Run `portico up --background` again in a terminal and it will offer to download it. Trying again in 5s.", "Trying again in 10s.", "  Stopped.\n")
	if h.downloads != 0 {
		t.Fatal("the service downloaded cloudflared without being asked")
	}
}

func TestAgentLogStartsAfreshWhenItGrowsTooLarge(t *testing.T) {
	path := filepath.Join(t.TempDir(), "logs", "identity.agent.log")
	log, err := openAgentLog(path, func() time.Time { return testNow })
	if err != nil {
		t.Fatal(err)
	}
	log.Printf("A line\nbroken   over two")
	log.size = maxAgentLog + 1
	log.Printf("The first line of the new file")
	log.Close()
	log.Printf("Written after closing, and so nowhere")

	fresh, _ := os.ReadFile(path)
	same(t, string(fresh), "2026-12-13 14:02:11  The first line of the new file\n")
	old, _ := os.ReadFile(path + ".1")
	same(t, string(old), "2026-12-13 14:02:11  A line broken over two\n")

	if stamp, text, ok := cutStamp("2026-12-13 14:02:11  Connected as \"pi\"."); !ok || stamp != "2026-12-13 14:02:11" || text != `Connected as "pi".` {
		t.Fatalf("cutStamp: %q %q %v", stamp, text, ok)
	}
	for _, line := range []string{"", "no stamp here", "2026-12-13 14:02:11 one space", "2026-13-45 99:99:99  not a time"} {
		if _, _, ok := cutStamp(line); ok {
			t.Errorf("cutStamp accepted %q", line)
		}
	}
}
