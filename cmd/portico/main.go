package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"strings"
	"syscall"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/selfupdate"
	"github.com/blackkspydo/portico/internal/service"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// Set at release time with -ldflags.
var (
	version = "dev"
	// Portico's public OAuth client, which anyone can log in to Cloudflare through. A
	// client ID is an identifier, not a secret.
	oauthClientID = "03c7132188fe319761e984a70d06c428"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	// The first Ctrl-C asks politely. Once it has been heard, give the signal back to
	// the system so a second one ends the program at once.
	go func() {
		<-ctx.Done()
		stop()
	}()
	os.Exit(newApp(os.Stdin, os.Stdout, os.Stderr).main(ctx, os.Args[1:]))
}

// app is one run of the program: where it prints, whom it asks, and everything it uses
// that reaches outside itself. Tests replace those.
type app struct {
	out  *ui.Printer
	errs *ui.Printer
	ask  *ui.Prompter

	// openBrowser shows an address in the person's browser.
	openBrowser func(url string) error
	// runAgent connects this machine and keeps it connected.
	runAgent func(ctx context.Context, o agent.RunOptions) error
	// newService is the background service for this computer.
	newService func(cfg service.Config) (service.Manager, error)
	// executable is this program's own path, which the background service runs.
	executable func() (string, error)
	// cloudflaredDir is Portico's own directory for a downloaded cloudflared.
	cloudflaredDir func() (string, error)
	// findCloudflared looks for cloudflared on the PATH and in dir.
	findCloudflared func(dir string) string
	// cloudflaredVersion runs cloudflared and reports its version.
	cloudflaredVersion func(ctx context.Context, binary string) (string, error)
	// downloadCloudflared fetches the pinned cloudflared into dir.
	downloadCloudflared func(ctx context.Context, dir string, progress func(done, total int64)) (string, error)
	// canDownloadCloudflared says whether there is a pinned cloudflared for this computer.
	canDownloadCloudflared bool
	// http makes the plain requests that check addresses. It never follows redirects.
	http *http.Client
	// clockURL is where the time is read from when no dashboard is known.
	clockURL string
	// dial opens a network connection, to see whether one can be opened.
	dial func(ctx context.Context, network, address string) (net.Conn, error)
	// runPortico runs another copy of this program in this terminal, such as the one
	// an update just installed.
	runPortico func(ctx context.Context, path string, args ...string) error
	// updater finds and downloads releases of portico itself.
	updater func() *selfupdate.Updater
	// connect logs in to Cloudflare.
	connect func(ctx context.Context) (*session, error)
	now     func() time.Time
	sleep   func(ctx context.Context, d time.Duration) error
	// startWait is how long `up --background` watches the log for the agent to connect.
	startWait time.Duration
}

// newApp wires an app to the real world. Output is styled only for streams that are
// terminals, and questions are asked only when both ends are.
func newApp(in io.Reader, out, errOut io.Writer) *app {
	printer := func(w io.Writer) (*ui.Printer, bool) {
		if file, ok := w.(*os.File); ok {
			return ui.ForFile(file), ui.IsTerminal(file)
		}
		return ui.Plain(w), false
	}
	a := &app{}
	var outIsTerminal bool
	a.out, outIsTerminal = printer(out)
	a.errs, _ = printer(errOut)
	inFile, ok := in.(*os.File)
	a.ask = ui.NewPrompter(a.out, in, ok && ui.IsTerminal(inFile) && outIsTerminal)

	a.openBrowser = openBrowser
	a.runAgent = agent.Run
	a.newService = func(cfg service.Config) (service.Manager, error) {
		sys, err := service.ThisSystem()
		if err != nil {
			return nil, err
		}
		return service.New(sys, cfg)
	}
	a.executable = func() (string, error) {
		path, err := os.Executable()
		if err != nil {
			return "", fmt.Errorf("finding where portico is installed: %w", err)
		}
		return path, nil
	}
	a.cloudflaredDir = cloudflared.DefaultDir
	a.findCloudflared = cloudflared.Find
	a.cloudflaredVersion = cloudflared.VersionOf
	a.downloadCloudflared = func(ctx context.Context, dir string, progress func(done, total int64)) (string, error) {
		return (&cloudflared.Installer{Dir: dir, Progress: progress}).Install(ctx)
	}
	_, a.canDownloadCloudflared = cloudflared.Pinned(runtime.GOOS, runtime.GOARCH)
	a.http = &http.Client{
		Timeout:       15 * time.Second,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	}
	a.clockURL = clockReference
	a.runPortico = func(ctx context.Context, path string, args ...string) error {
		cmd := exec.CommandContext(ctx, path, args...)
		cmd.Stdin, cmd.Stdout, cmd.Stderr = in, out, errOut
		return cmd.Run()
	}
	a.updater = func() *selfupdate.Updater {
		return &selfupdate.Updater{GOOS: runtime.GOOS, GOARCH: runtime.GOARCH}
	}
	a.dial = (&net.Dialer{Timeout: 8 * time.Second}).DialContext
	a.connect = a.connectCloudflare
	a.now = time.Now
	a.sleep = func(ctx context.Context, d time.Duration) error {
		timer := time.NewTimer(d)
		defer timer.Stop()
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-timer.C:
			return nil
		}
	}
	a.startWait = 25 * time.Second
	return a
}

// errShown means the command already told the person what went wrong.
var errShown = errors.New("already reported")

// main runs one command and returns the program's exit status: 0 for success, 1 for a
// failure, 2 for a command line that made no sense, 130 when the person cancelled.
func (a *app) main(ctx context.Context, args []string) int {
	err := a.run(ctx, args)
	// Never leave a spinner turning above an error.
	a.out.Abort()
	switch {
	case err == nil:
		return 0
	case errors.Is(err, errShown):
		return 1
	case errors.Is(err, ui.ErrCancelled), ctx.Err() != nil && errors.Is(err, context.Canceled):
		a.errs.Line("Cancelled.")
		return 130
	}
	problem := explain(err)
	a.errs.Problem(problem)
	if problem.Code != 0 {
		return problem.Code
	}
	return 1
}

func (a *app) run(ctx context.Context, args []string) error {
	if len(args) == 0 {
		return a.welcome(ctx)
	}
	name, rest := args[0], args[1:]
	switch name {
	case "--version", "-v", "-version":
		name = "version"
	case "--help", "-h", "-help":
		name = "help"
	}
	command := findCommand(commands, name)
	if command == nil {
		return unknownCommand("portico", commands, name)
	}
	return command.run(a, ctx, rest)
}

// --- Paths ---------------------------------------------------------------------------

type commonFlags struct {
	name      string
	statePath string
}

func addCommon(fs *flag.FlagSet) *commonFlags {
	c := &commonFlags{}
	fs.StringVar(&c.name, "name", "portico", "`name` of this install's Worker and database, to keep two installs apart")
	fs.StringVar(&c.statePath, "state", "", "`path` of the file that records this install (default: in your config directory)")
	return c
}

func (c *commonFlags) resolveState() (string, error) {
	if !validName(c.name) {
		return "", usageProblem("", "The name %q will not do. Use lowercase letters, digits and dashes.", c.name)
	}
	if c.statePath != "" {
		return c.statePath, nil
	}
	return setup.DefaultStatePath(c.name)
}

func validName(name string) bool {
	if name == "" || len(name) > 40 || name[0] == '-' || name[len(name)-1] == '-' {
		return false
	}
	for _, r := range name {
		if !(r >= 'a' && r <= 'z' || r >= '0' && r <= '9' || r == '-') {
			return false
		}
	}
	return true
}

func identityFlag(fs *flag.FlagSet) *string {
	return fs.String("identity", "", "`path` of this machine's identity file (default: in your config directory)")
}

func resolveIdentity(path string) (string, error) {
	if path != "" {
		return path, nil
	}
	return agent.DefaultIdentityPath()
}

// agentLogPath is where the background agent writes what it does, next to the identity
// it runs as.
func agentLogPath(identityPath string) string {
	return strings.TrimSuffix(identityPath, ".json") + ".agent.log"
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	// Reap it, so no zombie is left behind in a program that keeps running.
	go cmd.Wait()
	return nil
}
