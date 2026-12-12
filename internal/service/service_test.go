package service

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

// fake stands in for the real system: it records every command and answers from a script.
type fake struct {
	calls []string
	// answer returns what a command prints and whether it fails. Nil means it succeeds
	// and prints nothing.
	answer func(command string) (string, error)
}

func (f *fake) run(_ context.Context, name string, args ...string) (string, error) {
	command := strings.Join(append([]string{name}, args...), " ")
	f.calls = append(f.calls, command)
	if f.answer == nil {
		return "", nil
	}
	return f.answer(command)
}

func (f *fake) ran(prefix string) bool {
	for _, call := range f.calls {
		if strings.HasPrefix(call, prefix) {
			return true
		}
	}
	return false
}

var failed = errors.New("exit status 1")

func TestLaunchdPlistText(t *testing.T) {
	got := LaunchdPlist(Config{
		Binary: "/Users/sam/.local/bin/portico",
		Args:   []string{"up", "--service", "--identity", "/Users/sam/Tom & Jerry/id.json"},
		LogDir: "/Users/sam/Library/Application Support/portico/agent",
	})
	want := `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- Written by "portico up --background". Remove it with "portico down". -->
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>sh.portico.agent</string>
	<key>ProgramArguments</key>
	<array>
		<string>/Users/sam/.local/bin/portico</string>
		<string>up</string>
		<string>--service</string>
		<string>--identity</string>
		<string>/Users/sam/Tom &amp; Jerry/id.json</string>
	</array>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<dict>
		<key>SuccessfulExit</key>
		<false/>
	</dict>
	<key>ThrottleInterval</key>
	<integer>30</integer>
	<key>EnvironmentVariables</key>
	<dict>
		<key>PATH</key>
		<string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
	</dict>
	<key>StandardOutPath</key>
	<string>/Users/sam/Library/Application Support/portico/agent/service.log</string>
	<key>StandardErrorPath</key>
	<string>/Users/sam/Library/Application Support/portico/agent/service.log</string>
</dict>
</plist>
`
	if got != want {
		t.Fatalf("plist differs.\n--- got ---\n%s\n--- want ---\n%s", got, want)
	}
}

func TestSystemdUnitText(t *testing.T) {
	cfg := Config{Binary: "/home/pi/.local/bin/portico", Args: []string{"up", "--service"}}
	user := `# Written by "portico up --background". Remove it with "portico down".
[Unit]
Description=Portico agent (keeps this machine connected to your dashboard)
Documentation=https://github.com/blackkspydo/portico

[Service]
Type=simple
ExecStart=/home/pi/.local/bin/portico up --service
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
`
	if got := SystemdUnit(cfg, false, "/home/pi"); got != user {
		t.Fatalf("user unit differs.\n--- got ---\n%s\n--- want ---\n%s", got, user)
	}

	cfg = Config{Binary: "/usr/local/bin/portico", Args: []string{"up", "--service", "--identity", "/srv/my files/100%/id.json"}}
	system := `# Written by "portico up --background". Remove it with "portico down".
[Unit]
Description=Portico agent (keeps this machine connected to your dashboard)
Documentation=https://github.com/blackkspydo/portico
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/local/bin/portico up --service --identity "/srv/my files/100%%/id.json"
Restart=on-failure
RestartSec=10
Environment=HOME=/root

[Install]
WantedBy=multi-user.target
`
	if got := SystemdUnit(cfg, true, "/root"); got != system {
		t.Fatalf("system unit differs.\n--- got ---\n%s\n--- want ---\n%s", got, system)
	}
}

func TestQuoting(t *testing.T) {
	for in, want := range map[string]string{
		"/usr/bin/portico":  "/usr/bin/portico",
		"/my files/portico": `"/my files/portico"`,
		`say "hi"`:          `"say \"hi\""`,
		`back\slash here`:   `"back\\slash here"`,
		"cost$5":            "cost$$5",
		"":                  `""`,
	} {
		if got := systemdQuote(in); got != want {
			t.Errorf("systemdQuote(%q) = %s, want %s", in, got, want)
		}
	}
	for in, want := range map[string]string{
		`C:\Tools\portico.exe`:         `C:\Tools\portico.exe`,
		`C:\Program Files\portico.exe`: `"C:\Program Files\portico.exe"`,
	} {
		if got := windowsQuote(in); got != want {
			t.Errorf("windowsQuote(%q) = %s, want %s", in, got, want)
		}
	}
	line := CommandLine(Config{Binary: "/opt/my tools/portico", Args: []string{"up", "--service", "--identity", "/tmp/it's.json"}})
	if want := `"/opt/my tools/portico" up --service --identity "/tmp/it's.json"`; line != want {
		t.Errorf("CommandLine = %s, want %s", line, want)
	}
}

func TestTaskCreateArgs(t *testing.T) {
	got := TaskCreateArgs(Config{Binary: `C:\Program Files\Portico\portico.exe`, Args: []string{"up", "--service"}})
	want := []string{"/Create", "/TN", "Portico Agent", "/TR", `"C:\Program Files\Portico\portico.exe" up --service`, "/SC", "ONLOGON", "/RL", "LIMITED", "/F"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %q\nwant %q", got, want)
	}
}

func TestNewPicksByOperatingSystem(t *testing.T) {
	cfg := Config{Binary: "/usr/local/bin/portico", Args: []string{"up", "--service"}}
	for goos, kind := range map[string]string{"darwin": "launchd agent", "linux": "systemd user service", "windows": "scheduled task"} {
		manager, err := New(System{GOOS: goos, UID: 501, Home: "/home/x"}, cfg)
		if err != nil || manager.Kind() != kind {
			t.Errorf("%s: got %v, %v", goos, manager, err)
		}
	}
	if manager, _ := New(System{GOOS: "linux", UID: 0, Home: "/root"}, cfg); manager.Kind() != "systemd system service" {
		t.Errorf("root on Linux got %q", manager.Kind())
	}
	var manual *ManualError
	if _, err := New(System{GOOS: "plan9"}, cfg); !errors.As(err, &manual) || len(manual.Commands) != 1 {
		t.Errorf("unknown system: got %v", err)
	}
	if _, err := New(System{GOOS: "linux"}, Config{Binary: "portico"}); err == nil {
		t.Error("a relative path was accepted")
	}
	if _, err := New(System{GOOS: "windows"}, Config{Binary: `C:\Tools\portico.exe`}); err != nil {
		t.Errorf("a Windows path was refused: %v", err)
	}
}

func TestLaunchdInstallStatusUninstall(t *testing.T) {
	home := t.TempDir()
	loaded := false
	system := &fake{}
	system.answer = func(command string) (string, error) {
		switch {
		case strings.HasPrefix(command, "launchctl print "):
			if !loaded {
				return `Could not find service "sh.portico.agent" in domain for user gui: 501`, failed
			}
			return "gui/501/sh.portico.agent = {\n\tactive count = 1\n\tstate = running\n\n\tprogram = /x/portico\n\tpid = 4242\n\tlast exit code = (never exited)\n\tevent triggers = {\n\t\tstate = active\n\t}\n}", nil
		case strings.HasPrefix(command, "launchctl bootstrap "):
			loaded = true
		case strings.HasPrefix(command, "launchctl bootout "):
			loaded = false
		case strings.HasPrefix(command, "ps "):
			return "Sun Dec 13 01:32:10 2026", nil
		}
		return "", nil
	}
	logs := filepath.Join(home, "logs")
	manager, err := New(System{GOOS: "darwin", UID: 501, User: "sam", Home: home, Run: system.run, Sleep: func(time.Duration) {}},
		Config{Binary: "/usr/local/bin/portico", Args: []string{"up", "--service"}, LogDir: logs})
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()

	if status, _ := manager.Status(ctx); status.Installed || status.Running {
		t.Fatalf("reported as installed before anything was done: %+v", status)
	}
	if err := manager.Uninstall(ctx); !errors.Is(err, ErrNotInstalled) {
		t.Fatalf("uninstalling nothing: got %v", err)
	}

	if _, err := manager.Install(ctx); err != nil {
		t.Fatal(err)
	}
	plist := filepath.Join(home, "Library", "LaunchAgents", "sh.portico.agent.plist")
	written, err := os.ReadFile(plist)
	if err != nil || !strings.Contains(string(written), "<string>/usr/local/bin/portico</string>") {
		t.Fatalf("plist not written: %v", err)
	}
	if !system.ran("launchctl bootstrap gui/501 " + plist) {
		t.Fatalf("the service was never loaded. Commands: %q", system.calls)
	}
	if system.ran("launchctl bootout") {
		t.Fatalf("something was stopped though nothing was running. Commands: %q", system.calls)
	}
	if _, err := os.Stat(logs); err != nil {
		t.Fatal("the log directory was not created")
	}

	status, err := manager.Status(ctx)
	if err != nil || !status.Installed || !status.Running || status.PID != 4242 || status.Path != plist {
		t.Fatalf("got %+v, %v", status, err)
	}
	if want := time.Date(2026, 12, 13, 1, 32, 10, 0, time.Local); !status.Since.Equal(want) {
		t.Fatalf("since %v, want %v", status.Since, want)
	}

	// Installing again replaces the running one: stop, then start.
	system.calls = nil
	if _, err := manager.Install(ctx); err != nil {
		t.Fatal(err)
	}
	if !system.ran("launchctl bootout gui/501/sh.portico.agent") || !system.ran("launchctl bootstrap") {
		t.Fatalf("reinstall did not restart. Commands: %q", system.calls)
	}

	if err := manager.Uninstall(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(plist); !os.IsNotExist(err) {
		t.Fatal("the plist is still there")
	}
	if loaded {
		t.Fatal("the service is still loaded")
	}
}

func TestLaunchdReportsWhyItStoppedAndRefusesRoot(t *testing.T) {
	home := t.TempDir()
	system := &fake{answer: func(command string) (string, error) {
		if strings.HasPrefix(command, "launchctl print ") {
			return "gui/501/sh.portico.agent = {\n\tstate = not running\n\tlast exit code = 1\n}", nil
		}
		if strings.HasPrefix(command, "launchctl bootstrap ") {
			return "Bootstrap failed: 5: Input/output error", failed
		}
		return "", nil
	}}
	cfg := Config{Binary: "/usr/local/bin/portico", Args: []string{"up", "--service"}}
	manager, _ := New(System{GOOS: "darwin", UID: 501, Home: home, Run: system.run, Sleep: func(time.Duration) {}}, cfg)
	status, _ := manager.Status(context.Background())
	if !status.Installed || status.Running || status.Detail != "it last stopped with exit code 1" {
		t.Fatalf("got %+v", status)
	}

	// A Mac that will not load the service gets told what to do instead.
	var manual *ManualError
	if _, err := manager.Install(context.Background()); !errors.As(err, &manual) || manual.Output == "" || len(manual.Commands) == 0 {
		t.Fatalf("got %v", err)
	}

	root, _ := New(System{GOOS: "darwin", UID: 0, Home: home, Run: system.run}, cfg)
	system.calls = nil
	if _, err := root.Install(context.Background()); !errors.As(err, &manual) || !strings.Contains(manual.Steps[0], "without sudo") {
		t.Fatalf("root: got %v", err)
	}
	if len(system.calls) != 0 {
		t.Fatalf("commands were run as root: %q", system.calls)
	}
}

func TestSystemdUserInstallHandlesLinger(t *testing.T) {
	home := t.TempDir()
	cfg := Config{Binary: "/home/pi/.local/bin/portico", Args: []string{"up", "--service"}}
	unit := filepath.Join(home, ".config", "systemd", "user", "portico-agent.service")

	// Lingering is off and may be switched on without asking.
	system := &fake{answer: func(command string) (string, error) {
		if strings.HasPrefix(command, "loginctl show-user") {
			return "Linger=no", nil
		}
		return "", nil
	}}
	manager, _ := New(System{GOOS: "linux", UID: 1000, User: "pi", Home: home, Run: system.run}, cfg)
	result, err := manager.Install(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	want := []string{
		"systemctl --user --version",
		"systemctl --user daemon-reload",
		"systemctl --user enable --now portico-agent.service",
		"loginctl show-user pi --property=Linger",
		"loginctl enable-linger pi",
	}
	if !reflect.DeepEqual(system.calls, want) {
		t.Fatalf("commands:\n got %q\nwant %q", system.calls, want)
	}
	if text, _ := os.ReadFile(unit); string(text) != SystemdUnit(cfg, false, home) {
		t.Fatal("the unit on disk is not the generated one")
	}
	if len(result.Notes) != 1 || len(result.Advice) != 0 {
		t.Fatalf("got %+v", result)
	}

	// Lingering is off and switching it on needs an administrator: say how, and do not
	// reach for sudo. Installing a second time also restarts the service.
	system = &fake{answer: func(command string) (string, error) {
		switch {
		case strings.HasPrefix(command, "loginctl show-user"):
			return "Linger=no", nil
		case strings.HasPrefix(command, "loginctl enable-linger"):
			return "Could not enable linger: Interactive authentication required.", failed
		}
		return "", nil
	}}
	manager, _ = New(System{GOOS: "linux", UID: 1000, User: "pi", Home: home, Run: system.run}, cfg)
	result, err = manager.Install(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Advice) != 1 || result.Advice[0].Command != "sudo loginctl enable-linger pi" {
		t.Fatalf("got %+v", result)
	}
	if !system.ran("systemctl --user restart portico-agent.service") {
		t.Fatalf("a replaced service was not restarted: %q", system.calls)
	}
	for _, call := range system.calls {
		if strings.HasPrefix(call, "sudo") {
			t.Fatalf("sudo was run: %q", call)
		}
	}

	// Lingering is already on: nothing to do, nothing to say.
	system = &fake{answer: func(command string) (string, error) {
		if strings.HasPrefix(command, "loginctl show-user") {
			return "Linger=yes", nil
		}
		return "", nil
	}}
	manager, _ = New(System{GOOS: "linux", UID: 1000, User: "pi", Home: home, Run: system.run}, cfg)
	if result, _ = manager.Install(context.Background()); len(result.Notes)+len(result.Advice) != 0 || system.ran("loginctl enable-linger") {
		t.Fatalf("got %+v after %q", result, system.calls)
	}

	if err := manager.Uninstall(context.Background()); err != nil {
		t.Fatal(err)
	}
	if !system.ran("systemctl --user disable --now portico-agent.service") {
		t.Fatalf("the service was not stopped: %q", system.calls)
	}
	if _, err := os.Stat(unit); !os.IsNotExist(err) {
		t.Fatal("the unit is still there")
	}
	if err := manager.Uninstall(context.Background()); !errors.Is(err, ErrNotInstalled) {
		t.Fatalf("second uninstall: got %v", err)
	}
}

func TestSystemdAsRootUsesASystemUnit(t *testing.T) {
	units := t.TempDir()
	system := &fake{}
	cfg := Config{Binary: "/usr/local/bin/portico", Args: []string{"up", "--service"}}
	manager, _ := New(System{GOOS: "linux", UID: 0, User: "root", Home: "/root", SystemUnitDir: units, Run: system.run}, cfg)
	if _, err := manager.Install(context.Background()); err != nil {
		t.Fatal(err)
	}
	want := []string{"systemctl --version", "systemctl daemon-reload", "systemctl enable --now portico-agent.service"}
	if !reflect.DeepEqual(system.calls, want) {
		t.Fatalf("commands:\n got %q\nwant %q", system.calls, want)
	}
	text, err := os.ReadFile(filepath.Join(units, "portico-agent.service"))
	if err != nil || !strings.Contains(string(text), "WantedBy=multi-user.target") || !strings.Contains(string(text), "Environment=HOME=/root") {
		t.Fatalf("system unit: %v\n%s", err, text)
	}
}

func TestSystemdStatus(t *testing.T) {
	home := t.TempDir()
	cfg := Config{Binary: "/home/pi/portico", Args: []string{"up", "--service"}}
	answer := ""
	system := &fake{answer: func(command string) (string, error) {
		if strings.Contains(command, " show portico-agent.service") {
			return answer, nil
		}
		return "", nil
	}}
	manager, _ := New(System{GOOS: "linux", UID: 1000, User: "pi", Home: home, Run: system.run}, cfg)
	ctx := context.Background()

	if status, _ := manager.Status(ctx); status.Installed || len(system.calls) != 0 {
		t.Fatalf("nothing installed, yet: %+v after %q", status, system.calls)
	}
	if _, err := manager.Install(ctx); err != nil {
		t.Fatal(err)
	}

	zone, _ := time.Now().Zone()
	answer = "MainPID=812\nActiveState=active\nSubState=running\nExecMainStatus=0\nActiveEnterTimestamp=Sun 2026-12-13 01:32:10 " + zone
	status, _ := manager.Status(ctx)
	if !status.Installed || !status.Running || status.PID != 812 {
		t.Fatalf("got %+v", status)
	}
	if want := time.Date(2026, 12, 13, 1, 32, 10, 0, time.Local); !status.Since.Equal(want) {
		t.Fatalf("since %v, want %v", status.Since, want)
	}

	answer = "MainPID=0\nActiveState=failed\nSubState=failed\nExecMainStatus=1\nActiveEnterTimestamp="
	if status, _ = manager.Status(ctx); status.Running || status.Detail != "it stopped after an error (exit code 1)" {
		t.Fatalf("got %+v", status)
	}
	answer = "ActiveState=inactive\nSubState=dead"
	if status, _ = manager.Status(ctx); status.Running || status.Detail != "it is set up but not running" {
		t.Fatalf("got %+v", status)
	}
}

func TestSystemdProblemsBecomeInstructions(t *testing.T) {
	cfg := Config{Binary: "/home/pi/portico", Args: []string{"up", "--service"}}
	var manual *ManualError

	// No systemd at all, as on Alpine or in most containers.
	home := t.TempDir()
	missing := &fake{answer: func(string) (string, error) { return "", &exec.Error{Name: "systemctl", Err: exec.ErrNotFound} }}
	manager, _ := New(System{GOOS: "linux", UID: 1000, User: "pi", Home: home, Run: missing.run}, cfg)
	if _, err := manager.Install(context.Background()); !errors.As(err, &manual) || manual.Commands[0] != "/home/pi/portico up --service" {
		t.Fatalf("no systemd: got %v", err)
	}
	if _, err := os.Stat(filepath.Join(home, ".config")); !os.IsNotExist(err) {
		t.Fatal("a unit was written on a computer without systemd")
	}

	// systemd is there but this session cannot reach the user's manager.
	noBus := &fake{answer: func(command string) (string, error) {
		if strings.HasSuffix(command, "daemon-reload") {
			return "Failed to connect to bus: No medium found", failed
		}
		return "", nil
	}}
	manager, _ = New(System{GOOS: "linux", UID: 1000, User: "pi", Home: t.TempDir(), Run: noBus.run}, cfg)
	if _, err := manager.Install(context.Background()); !errors.As(err, &manual) || !strings.Contains(manual.Steps[0], "Log in as pi") {
		t.Fatalf("no bus: got %v", err)
	}
}

func TestScheduledTask(t *testing.T) {
	cfg := Config{Binary: `C:\Users\Sam\portico.exe`, Args: []string{"up", "--service"}}
	present := false
	system := &fake{}
	system.answer = func(command string) (string, error) {
		switch {
		case strings.HasPrefix(command, "schtasks /Create"):
			present = true
		case strings.HasPrefix(command, "schtasks /Delete"):
			present = false
		case strings.HasPrefix(command, "schtasks /Query"):
			if !present {
				return "ERROR: The system cannot find the file specified.", failed
			}
			return "Folder: \\\r\nHostName:      PC\r\nTaskName:      \\Portico Agent\r\nStatus:        Running\r\nLast Run Time: 12/13/2026 1:32:10 AM\r\n", nil
		}
		return "", nil
	}
	manager, _ := New(System{GOOS: "windows", Run: system.run}, cfg)
	ctx := context.Background()

	if status, _ := manager.Status(ctx); status.Installed {
		t.Fatalf("got %+v", status)
	}
	if err := manager.Uninstall(ctx); !errors.Is(err, ErrNotInstalled) {
		t.Fatalf("got %v", err)
	}
	if _, err := manager.Install(ctx); err != nil {
		t.Fatal(err)
	}
	if !system.ran(`schtasks /Create /TN Portico Agent /TR C:\Users\Sam\portico.exe up --service /SC ONLOGON /RL LIMITED /F`) || !system.ran("schtasks /Run /TN Portico Agent") {
		t.Fatalf("commands: %q", system.calls)
	}
	status, _ := manager.Status(ctx)
	if !status.Installed || !status.Running || !status.Since.Equal(time.Date(2026, 12, 13, 1, 32, 10, 0, time.Local)) {
		t.Fatalf("got %+v", status)
	}
	if err := manager.Uninstall(ctx); err != nil || present {
		t.Fatalf("uninstall: %v, still present: %v", err, present)
	}

	// Windows refuses, as it does for people who are not administrators: explain the
	// way round it.
	refusing := &fake{answer: func(command string) (string, error) {
		if strings.HasPrefix(command, "schtasks /Create") {
			return "ERROR: Access is denied.", failed
		}
		return "", nil
	}}
	manager, _ = New(System{GOOS: "windows", Run: refusing.run}, cfg)
	var manual *ManualError
	if _, err := manager.Install(ctx); !errors.As(err, &manual) || manual.Commands[0] != `C:\Users\Sam\portico.exe up --service` || !strings.Contains(manual.Steps[1], "shell:startup") {
		t.Fatalf("got %v", err)
	}
}
