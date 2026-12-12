// Package service keeps `portico up` running in the background: it starts when the
// computer does and is started again if it stops.
//
// Each operating system has its own way: a launchd agent on macOS, a systemd unit on
// Linux, a scheduled task on Windows. What gets written to disk is made by functions that
// only build text, and every command that touches the real system goes through a Runner,
// so tests never start or stop anything.
package service

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/user"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// Config is what to run.
type Config struct {
	// Binary is the absolute path of the portico program.
	Binary string
	// Args are its arguments, starting with "up", "--service".
	Args []string
	// LogDir is where anything the program prints before it has opened its own log ends
	// up, in a file called service.log. Only launchd uses it.
	LogDir string
}

// System is the computer the service is installed on. Tests fill it in by hand.
type System struct {
	// GOOS picks the kind of service: "darwin", "linux" or "windows".
	GOOS string
	// UID, User and Home describe who is asking. UID 0 is root.
	UID  int
	User string
	Home string
	// ConfigHome is where a user's systemd units live under. Empty means Home/.config.
	ConfigHome string
	// SystemUnitDir is where root's systemd units go. Empty means /etc/systemd/system.
	SystemUnitDir string
	// Run runs a command. Empty means really running it.
	Run Runner
	// Sleep waits. Tests replace it.
	Sleep func(time.Duration)
}

// Runner runs a command and returns what it printed, both streams together.
type Runner func(ctx context.Context, name string, args ...string) (output string, err error)

// Exec is the Runner that really runs commands.
func Exec(ctx context.Context, name string, args ...string) (string, error) {
	out, err := exec.CommandContext(ctx, name, args...).CombinedOutput()
	return strings.TrimSpace(string(out)), err
}

// ThisSystem describes the computer this program is running on.
func ThisSystem() (System, error) {
	sys := System{GOOS: runtime.GOOS, UID: os.Getuid(), ConfigHome: os.Getenv("XDG_CONFIG_HOME")}
	home, err := os.UserHomeDir()
	if err != nil {
		return sys, fmt.Errorf("finding your home directory: %w", err)
	}
	sys.Home = home
	if current, err := user.Current(); err == nil {
		sys.User = current.Username
	}
	if sys.User == "" {
		sys.User = os.Getenv("USER")
	}
	return sys, nil
}

// Status is what is known about the background service.
type Status struct {
	// Kind says what sort of service this is, in words a person would recognise.
	Kind string
	// Path is the file that defines it, if it has one.
	Path string
	// Installed means it is set up to start by itself.
	Installed bool
	// Running means it is going right now.
	Running bool
	// Since is when it last started. Zero when unknown.
	Since time.Time
	// PID is its process, when running and known.
	PID int
	// Detail says more when it is installed but not running, if anything is known.
	Detail string
}

// Advice is something for the person to do, which Portico could not or should not do
// for them.
type Advice struct {
	// Text says what and why.
	Text string
	// Command is what to type, if it comes down to a command.
	Command string
}

// Result is what Install did beyond the obvious.
type Result struct {
	// Notes are things that were done and are worth mentioning.
	Notes []string
	// Advice is what is left for the person.
	Advice []Advice
}

// Manager installs, removes and reports on the background service.
type Manager interface {
	// Kind says what sort of service this is, such as "launchd agent".
	Kind() string
	// Install sets the service up to run now and whenever the computer starts or the
	// person logs in. Installing over an earlier install replaces it.
	Install(ctx context.Context) (Result, error)
	// Uninstall stops the service and removes it. ErrNotInstalled when there is none.
	Uninstall(ctx context.Context) error
	// Status reports whether it is installed and running.
	Status(ctx context.Context) (Status, error)
}

// ErrNotInstalled means there is no background service to stop or remove.
var ErrNotInstalled = errors.New("the background service is not installed")

// ManualError means Portico could not set the service up itself. Steps say how the
// person can, or what to change so that Portico can.
type ManualError struct {
	// Reason is what stood in the way, as a sentence.
	Reason string
	// Steps are what the person can do about it.
	Steps []string
	// Commands are things to type that go with the steps.
	Commands []string
	// Output is what the failing command printed.
	Output string
}

func (e *ManualError) Error() string { return e.Reason }

// New returns the Manager for a computer.
func New(sys System, cfg Config) (Manager, error) {
	if sys.Run == nil {
		sys.Run = Exec
	}
	if sys.Sleep == nil {
		sys.Sleep = time.Sleep
	}
	if !filepath.IsAbs(cfg.Binary) && !isWindowsAbs(cfg.Binary) {
		return nil, fmt.Errorf("the background service needs the full path of portico, not %q", cfg.Binary)
	}
	switch sys.GOOS {
	case "darwin":
		return &launchd{sys: sys, cfg: cfg}, nil
	case "linux":
		return &systemd{sys: sys, cfg: cfg}, nil
	case "windows":
		return &scheduledTask{sys: sys, cfg: cfg}, nil
	}
	return nil, &ManualError{
		Reason: fmt.Sprintf("Portico does not know how to run in the background on %s.", sys.GOOS),
		Steps:  []string{"Start this command from whatever starts programs on this computer:"},
		Commands: []string{
			CommandLine(cfg),
		},
	}
}

// isWindowsAbs recognises C:\… on any operating system, so tests for Windows run anywhere.
func isWindowsAbs(path string) bool {
	return len(path) >= 3 && path[1] == ':' && (path[2] == '\\' || path[2] == '/')
}

// CommandLine is the service's command as a person would type it in a shell.
func CommandLine(cfg Config) string {
	parts := []string{shellQuote(cfg.Binary)}
	for _, arg := range cfg.Args {
		parts = append(parts, shellQuote(arg))
	}
	return strings.Join(parts, " ")
}

func shellQuote(s string) string {
	if s != "" && !strings.ContainsAny(s, " \t\"'\\$`&|;<>()*?[]{}!#~") {
		return s
	}
	if !strings.ContainsAny(s, "\"\\$`!") {
		return `"` + s + `"`
	}
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

func notFound(err error) bool {
	return errors.Is(err, exec.ErrNotFound) || errors.Is(err, os.ErrNotExist)
}

// writeFile replaces path in one step, so a reader never sees half a file.
func writeFile(path string, data string, mode os.FileMode) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".portico-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.WriteString(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Chmod(mode); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}

func exists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}
