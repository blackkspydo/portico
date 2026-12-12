package service

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// SystemdUnitName is the name systemd knows the service by.
const SystemdUnitName = "portico-agent.service"

// SystemdUnit is the unit file that tells systemd to keep the agent running. A system
// unit runs from boot as root. A user unit runs for one person and has that person's
// home directory already.
func SystemdUnit(cfg Config, system bool, home string) string {
	var b strings.Builder
	b.WriteString("# Written by \"portico up --background\". Remove it with \"portico down\".\n")
	b.WriteString("[Unit]\n")
	b.WriteString("Description=Portico agent (keeps this machine connected to your dashboard)\n")
	b.WriteString("Documentation=https://github.com/blackkspydo/portico\n")
	if system {
		b.WriteString("After=network-online.target\nWants=network-online.target\n")
	}
	b.WriteString("\n[Service]\nType=simple\n")
	parts := []string{systemdQuote(cfg.Binary)}
	for _, arg := range cfg.Args {
		parts = append(parts, systemdQuote(arg))
	}
	b.WriteString("ExecStart=" + strings.Join(parts, " ") + "\n")
	// Started again whenever it stops with an error. A clean exit means the agent decided
	// there is nothing for it to do, and starting it again would only repeat that.
	b.WriteString("Restart=on-failure\nRestartSec=10\n")
	if system && home != "" {
		// systemd gives a system service no home directory, and the agent keeps its
		// files under one.
		b.WriteString("Environment=" + systemdQuote("HOME="+home) + "\n")
	}
	b.WriteString("\n[Install]\n")
	if system {
		b.WriteString("WantedBy=multi-user.target\n")
	} else {
		b.WriteString("WantedBy=default.target\n")
	}
	return b.String()
}

// systemdQuote writes one word of a command line the way systemd reads it.
func systemdQuote(s string) string {
	// systemd expands % and $ itself; doubled, they stand for themselves.
	s = strings.ReplaceAll(s, "%", "%%")
	s = strings.ReplaceAll(s, "$", "$$")
	if s != "" && !strings.ContainsAny(s, " \t\"'\\;") {
		return s
	}
	s = strings.ReplaceAll(s, `\`, `\\`)
	s = strings.ReplaceAll(s, `"`, `\"`)
	return `"` + s + `"`
}

type systemd struct {
	sys System
	cfg Config
}

func (s *systemd) system() bool { return s.sys.UID == 0 }

func (s *systemd) Kind() string {
	if s.system() {
		return "systemd system service"
	}
	return "systemd user service"
}

func (s *systemd) path() string {
	if s.system() {
		dir := s.sys.SystemUnitDir
		if dir == "" {
			dir = "/etc/systemd/system"
		}
		return filepath.Join(dir, SystemdUnitName)
	}
	config := s.sys.ConfigHome
	if config == "" {
		config = filepath.Join(s.sys.Home, ".config")
	}
	return filepath.Join(config, "systemd", "user", SystemdUnitName)
}

// systemctl runs systemctl against the right manager: the system's for root, the
// person's own otherwise.
func (s *systemd) systemctl(ctx context.Context, args ...string) (string, error) {
	if !s.system() {
		args = append([]string{"--user"}, args...)
	}
	return s.sys.Run(ctx, "systemctl", args...)
}

func (s *systemd) noSystemd() error {
	return &ManualError{
		Reason:   "This computer does not use systemd, so Portico cannot set up a background service here.",
		Steps:    []string{"Start this command from whatever starts programs on this computer (an init script, or a line in /etc/rc.local):"},
		Commands: []string{CommandLine(s.cfg)},
	}
}

func (s *systemd) Install(ctx context.Context) (Result, error) {
	var result Result
	replacing := exists(s.path())
	if _, err := s.systemctl(ctx, "--version"); notFound(err) {
		return result, s.noSystemd()
	}
	if err := writeFile(s.path(), SystemdUnit(s.cfg, s.system(), s.sys.Home), 0o644); err != nil {
		return result, err
	}
	if out, err := s.systemctl(ctx, "daemon-reload"); err != nil {
		if s.system() {
			return result, fmt.Errorf("systemd would not read the new service (%s)", firstLine(out, err))
		}
		return result, &ManualError{
			Reason: "systemd's services for your user cannot be reached from this session.",
			Steps: []string{
				fmt.Sprintf("This is usual after `su` or `sudo -u`. Log in as %s directly, for example over SSH, and run this again.", s.sys.User),
				"Or keep this machine connected by leaving this running in a terminal:",
			},
			Commands: []string{"portico up"},
			Output:   out,
		}
	}
	if out, err := s.systemctl(ctx, "enable", "--now", SystemdUnitName); err != nil {
		return result, fmt.Errorf("systemd would not start the service (%s). Run `portico logs` to see why", firstLine(out, err))
	}
	if replacing {
		// "enable --now" leaves a running service alone, and this one may have new options.
		if out, err := s.systemctl(ctx, "restart", SystemdUnitName); err != nil {
			return result, fmt.Errorf("systemd would not restart the service (%s). Run `portico logs` to see why", firstLine(out, err))
		}
	}
	if !s.system() {
		s.linger(ctx, &result)
	}
	return result, nil
}

// linger makes a user's services outlive their login, or says how to. Without it systemd
// stops the agent when the person logs out and starts it only when they log in again,
// which is the wrong way round for a machine that is meant to be reachable.
func (s *systemd) linger(ctx context.Context, result *Result) {
	if s.sys.User == "" {
		return
	}
	out, err := s.sys.Run(ctx, "loginctl", "show-user", s.sys.User, "--property=Linger")
	if err == nil && strings.Contains(out, "Linger=yes") {
		return
	}
	if _, err := s.sys.Run(ctx, "loginctl", "enable-linger", s.sys.User); err == nil {
		result.Notes = append(result.Notes, "It will keep running after you log out, and start when this computer starts.")
		return
	}
	result.Advice = append(result.Advice, Advice{
		Text:    "Right now it stops when you log out. To keep it running, and start it when this computer starts, run:",
		Command: "sudo loginctl enable-linger " + s.sys.User,
	})
}

func (s *systemd) Uninstall(ctx context.Context) error {
	if !exists(s.path()) {
		return ErrNotInstalled
	}
	// The file goes even if stopping fails: a unit that cannot be stopped is usually one
	// systemd never loaded, and leaving the file would bring it back at the next login.
	s.systemctl(ctx, "disable", "--now", SystemdUnitName)
	if err := os.Remove(s.path()); err != nil && !os.IsNotExist(err) {
		return err
	}
	s.systemctl(ctx, "daemon-reload")
	return nil
}

func (s *systemd) Status(ctx context.Context) (Status, error) {
	status := Status{Kind: s.Kind(), Path: s.path(), Installed: exists(s.path())}
	if !status.Installed {
		return status, nil
	}
	out, err := s.systemctl(ctx, "show", SystemdUnitName,
		"--property=ActiveState,SubState,MainPID,ActiveEnterTimestamp,ExecMainStatus")
	if err != nil {
		status.Detail = "systemd could not be asked about it"
		return status, nil
	}
	fields := map[string]string{}
	for _, line := range strings.Split(out, "\n") {
		if key, value, ok := strings.Cut(strings.TrimSpace(line), "="); ok {
			fields[key] = value
		}
	}
	status.Running = fields["ActiveState"] == "active"
	switch {
	case status.Running:
		status.PID, _ = strconv.Atoi(fields["MainPID"])
		// systemctl prints local time followed by the zone's short name, which may be
		// a name ("GMT") or an offset ("+0545"). The zone is this computer's either way.
		if parts := strings.Fields(fields["ActiveEnterTimestamp"]); len(parts) >= 3 {
			if started, err := time.ParseInLocation("Mon 2006-01-02 15:04:05", strings.Join(parts[:3], " "), time.Local); err == nil {
				status.Since = started
			}
		}
	case fields["ActiveState"] == "failed":
		status.Detail = "it stopped after an error"
		if code := fields["ExecMainStatus"]; code != "" && code != "0" {
			status.Detail += " (exit code " + code + ")"
		}
	case fields["ActiveState"] == "activating":
		status.Detail = "systemd is starting it again"
	default:
		status.Detail = "it is set up but not running"
	}
	return status, nil
}

func firstLine(out string, err error) string {
	if line, _, _ := strings.Cut(strings.TrimSpace(out), "\n"); line != "" {
		return line
	}
	return err.Error()
}
