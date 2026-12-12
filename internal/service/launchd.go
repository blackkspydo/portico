package service

import (
	"context"
	"encoding/xml"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// LaunchdLabel is the name macOS knows the service by.
const LaunchdLabel = "sh.portico.agent"

// servicePath is the PATH given to the service. launchd's own is too short to find
// programs the agent looks for, such as docker when it lists containers.
const servicePath = "/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"

// LaunchdPlist is the file that tells macOS to keep the agent running for one user.
func LaunchdPlist(cfg Config) string {
	var b strings.Builder
	text := func(s string) string {
		var escaped strings.Builder
		xml.EscapeText(&escaped, []byte(s))
		return escaped.String()
	}
	b.WriteString(`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- Written by "portico up --background". Remove it with "portico down". -->
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>` + LaunchdLabel + `</string>
	<key>ProgramArguments</key>
	<array>
`)
	for _, arg := range append([]string{cfg.Binary}, cfg.Args...) {
		b.WriteString("\t\t<string>" + text(arg) + "</string>\n")
	}
	// Started again whenever it stops with an error. A clean exit means the agent decided
	// there is nothing for it to do, such as the machine having been removed from the
	// dashboard, and starting it again would only repeat that.
	b.WriteString(`	</array>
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
		<string>` + servicePath + `</string>
	</dict>
`)
	if cfg.LogDir != "" {
		log := text(filepath.Join(cfg.LogDir, "service.log"))
		b.WriteString("\t<key>StandardOutPath</key>\n\t<string>" + log + "</string>\n")
		b.WriteString("\t<key>StandardErrorPath</key>\n\t<string>" + log + "</string>\n")
	}
	b.WriteString("</dict>\n</plist>\n")
	return b.String()
}

type launchd struct {
	sys System
	cfg Config
}

func (l *launchd) Kind() string { return "launchd agent" }

func (l *launchd) path() string {
	return filepath.Join(l.sys.Home, "Library", "LaunchAgents", LaunchdLabel+".plist")
}

func (l *launchd) domain() string { return "gui/" + strconv.Itoa(l.sys.UID) }
func (l *launchd) target() string { return l.domain() + "/" + LaunchdLabel }

func (l *launchd) loaded(ctx context.Context) bool {
	_, err := l.sys.Run(ctx, "launchctl", "print", l.target())
	return err == nil
}

// unload stops the service and waits for macOS to let go of it, which takes as long as
// the agent takes to close its tunnel.
func (l *launchd) unload(ctx context.Context) {
	if !l.loaded(ctx) {
		return
	}
	l.sys.Run(ctx, "launchctl", "bootout", l.target())
	for attempt := 0; attempt < 30 && l.loaded(ctx) && ctx.Err() == nil; attempt++ {
		l.sys.Sleep(500 * time.Millisecond)
	}
}

func (l *launchd) Install(ctx context.Context) (Result, error) {
	if l.sys.UID == 0 {
		return Result{}, &ManualError{
			Reason: "On macOS the background service belongs to your own user, so it cannot be set up as root.",
			Steps:  []string{"Run the same command again without sudo."},
		}
	}
	if l.cfg.LogDir != "" {
		if err := os.MkdirAll(l.cfg.LogDir, 0o700); err != nil {
			return Result{}, err
		}
	}
	l.unload(ctx)
	if err := writeFile(l.path(), LaunchdPlist(l.cfg), 0o644); err != nil {
		return Result{}, err
	}
	// A service that was once switched off by hand stays off until switched on again.
	l.sys.Run(ctx, "launchctl", "enable", l.target())
	var out string
	var err error
	for attempt := 0; attempt < 5; attempt++ {
		if out, err = l.sys.Run(ctx, "launchctl", "bootstrap", l.domain(), l.path()); err == nil || notFound(err) || ctx.Err() != nil {
			break
		}
		// macOS answers "Input/output error" for a moment after a service was unloaded.
		l.sys.Sleep(time.Second)
	}
	if err != nil {
		return Result{}, &ManualError{
			Reason: "macOS would not start the background service.",
			Steps: []string{
				"This can happen when you are connected over SSH and nobody is logged in at the Mac's own screen. Log in there once, then run this again.",
				"Until then you can keep this computer connected by leaving this running in a terminal:",
			},
			Commands: []string{"portico up"},
			Output:   out,
		}
	}
	return Result{}, nil
}

func (l *launchd) Uninstall(ctx context.Context) error {
	wasLoaded, hadFile := l.loaded(ctx), exists(l.path())
	if !wasLoaded && !hadFile {
		return ErrNotInstalled
	}
	l.unload(ctx)
	if err := os.Remove(l.path()); err != nil && !os.IsNotExist(err) {
		return err
	}
	if l.loaded(ctx) {
		return fmt.Errorf("macOS still lists the background service. Run `launchctl bootout %s` to stop it", l.target())
	}
	return nil
}

var (
	launchdState = regexp.MustCompile(`(?m)^\s*state = (\S+)`)
	launchdPID   = regexp.MustCompile(`(?m)^\s*pid = (\d+)`)
	launchdExit  = regexp.MustCompile(`(?m)^\s*last exit code = (.+)$`)
)

func (l *launchd) Status(ctx context.Context) (Status, error) {
	status := Status{Kind: l.Kind(), Path: l.path(), Installed: exists(l.path())}
	out, err := l.sys.Run(ctx, "launchctl", "print", l.target())
	if err != nil {
		if status.Installed {
			status.Detail = "it is set up but macOS has not loaded it"
		}
		return status, nil
	}
	status.Installed = true
	if match := launchdState.FindStringSubmatch(out); match != nil {
		status.Running = match[1] == "running"
	}
	if match := launchdPID.FindStringSubmatch(out); match != nil && status.Running {
		status.PID, _ = strconv.Atoi(match[1])
		status.Since = processStart(ctx, l.sys.Run, status.PID)
	}
	if !status.Running {
		if match := launchdExit.FindStringSubmatch(out); match != nil && !strings.HasPrefix(match[1], "(never") {
			status.Detail = "it last stopped with exit code " + strings.TrimSpace(match[1])
		}
	}
	return status, nil
}

// processStart asks ps when a process started. Zero when that cannot be found out.
func processStart(ctx context.Context, run Runner, pid int) time.Time {
	out, err := run(ctx, "ps", "-o", "lstart=", "-p", strconv.Itoa(pid))
	if err != nil {
		return time.Time{}
	}
	started, err := time.ParseInLocation("Mon Jan 2 15:04:05 2006", strings.Join(strings.Fields(out), " "), time.Local)
	if err != nil {
		return time.Time{}
	}
	return started
}
