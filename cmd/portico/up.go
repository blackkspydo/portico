package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/service"
	"github.com/blackkspydo/portico/internal/ui"
)

const defaultCheckEvery = 15 * time.Second

func (a *app) cmdUp(ctx context.Context, args []string) error {
	return a.up(ctx, findCommand(commands, "up"), args, true)
}

func (a *app) cmdAgentRun(ctx context.Context, args []string) error {
	return a.up(ctx, findCommand(agentCommands, "run"), args, false)
}

// up is `portico up` and, without the background options, `portico agent run`.
func (a *app) up(ctx context.Context, me *command, args []string, friendly bool) error {
	fs := newFlags(me)
	identityPath := identityFlag(fs)
	binary := fs.String("cloudflared", "", "`path` of the cloudflared program (default: found on your PATH or in Portico's own directory)")
	checkEvery := fs.Duration("check-every", defaultCheckEvery, "how much `time` to leave between asking the dashboard what this machine should serve (default: 15s)")
	download := fs.Bool("download-cloudflared", false, "download cloudflared without asking, if it is missing")
	onlyPorts := fs.String("only-ports", "", "the only local `ports` this computer will ever serve, whatever the dashboard asks: for example 3000,8096 (default: any, except ones such as SSH and Docker's)")
	noDiscovery := fs.Bool("no-discovery", false, "do not tell the dashboard which web apps are running on this computer")
	background, asService := new(bool), new(bool)
	if friendly {
		background = fs.Bool("background", false, "keep running after this window closes, and start again when the computer does")
		asService = fs.Bool("service", false, hiddenOption+" run as the background service: no prompts, and a log file instead of the screen")
	}
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	if *checkEvery < 5*time.Second {
		return usageProblem(me.path, "The option --check-every must be at least 5s.")
	}
	ports, err := parsePorts(*onlyPorts)
	if err != nil {
		return usageProblem(me.path, "The option --only-ports takes port numbers from 1 to 65535 separated by commas, such as 3000,8096.")
	}
	opts := backgroundOptions{
		identity: path, explicitIdentity: *identityPath != "",
		cloudflared: *binary, download: *download, checkEvery: *checkEvery,
		onlyPorts: ports, noDiscovery: *noDiscovery,
	}
	switch {
	case *asService:
		return a.serve(ctx, opts)
	case *background:
		if err := a.startBackground(ctx, opts); err != nil {
			return err
		}
		a.out.Next(
			ui.Suggestion{Command: "portico status", Why: "Check that it is connected"},
			ui.Suggestion{Command: "portico logs -f", Why: "Watch what it is doing"},
			ui.Suggestion{Command: "portico down", Why: "Stop it"},
		)
		return nil
	}
	return a.foreground(ctx, opts)
}

// paired loads this machine's identity and insists that it has been paired.
func paired(path string) (*agent.Identity, error) {
	id, err := agent.LoadIdentity(path)
	if err != nil {
		return nil, identityProblem(path, err)
	}
	if id == nil || id.MachineID == "" {
		return nil, agent.ErrNotPaired
	}
	return id, nil
}

// identityProblem explains an identity file that is there but cannot be used.
func identityProblem(path string, err error) error {
	return &ui.Problem{
		What:   "This machine's identity file cannot be used.",
		Fix:    "If the file was changed by hand, put it back. To start afresh, delete " + path + " and pair this computer again with " + ui.Cmd("portico join <dashboard address>") + ".",
		Detail: err.Error(),
		Cause:  err,
	}
}

// --- cloudflared ---------------------------------------------------------------------

// ensureCloudflared finds cloudflared, or offers to download it. With download set, or
// with the person's yes, it fetches the pinned release into Portico's own directory.
func (a *app) ensureCloudflared(ctx context.Context, explicit string, download bool) (string, error) {
	if explicit != "" {
		if _, err := os.Stat(explicit); err != nil {
			return "", &ui.Problem{
				What: fmt.Sprintf("There is no cloudflared at %s.", explicit),
				Fix:  "Check the path given with --cloudflared, or leave the option out and Portico will look for it.",
			}
		}
		return explicit, nil
	}
	dir, err := a.cloudflaredDir()
	if err != nil {
		return "", err
	}
	if found := a.findCloudflared(dir); found != "" {
		return found, nil
	}
	install := "Install it yourself from\n" + cloudflared.DownloadsURL + "\nthen run this again."
	if !a.canDownloadCloudflared {
		return "", &ui.Problem{
			What: "cloudflared, the Cloudflare program that carries the connection, is not installed, and Portico has no download for this kind of computer.",
			Fix:  install + " If it is not on your PATH, say where it is with --cloudflared.",
		}
	}
	if !download {
		a.out.Line("cloudflared, the Cloudflare program that carries the connection, is not installed on this computer.")
		ok, err := a.ask.Confirm(ctx, fmt.Sprintf("Download cloudflared %s from Cloudflare's GitHub releases now?", cloudflared.Version), true)
		switch {
		case errors.Is(err, ui.ErrNotInteractive):
			return "", &ui.Problem{
				What: "cloudflared, the Cloudflare program that carries the connection, is not installed, and there is no terminal here to ask whether to download it.",
				Fix:  "To let Portico download it, run this again with --download-cloudflared. Or " + strings.ToLower(install[:1]) + install[1:],
			}
		case err != nil:
			return "", err
		case !ok:
			return "", &ui.Problem{What: "Portico cannot connect this computer without cloudflared.", Fix: install}
		}
	}

	step := a.out.Wait("Downloading cloudflared %s", cloudflared.Version)
	var mu sync.Mutex
	shown := -1
	binary, err := a.downloadCloudflared(ctx, dir, func(done, total int64) {
		if total <= 0 {
			return
		}
		percent := int(done * 100 / total)
		mu.Lock()
		defer mu.Unlock()
		// Only on a terminal, and only when the number changes.
		if a.out.Fancy() && percent != shown {
			shown = percent
			step.Update("Downloading cloudflared %s (%d%%)", cloudflared.Version, percent)
		}
	})
	if err != nil {
		step.Fail("Downloading cloudflared %s", cloudflared.Version)
		return "", err
	}
	step.Done("Downloaded cloudflared %s and checked it against its known checksum", cloudflared.Version)
	a.out.Detail("It is at %s", binary)
	return binary, nil
}

// --- In this window ------------------------------------------------------------------

func (a *app) foreground(ctx context.Context, opts backgroundOptions) error {
	id, err := paired(opts.identity)
	if err != nil {
		return err
	}
	// Two agents for one machine would keep rewriting each other's tunnel settings.
	if status, ok := a.backgroundStatus(ctx); ok && status.Running {
		a.out.Success("This computer is already connected in the background")
		a.out.Next(
			ui.Suggestion{Command: "portico status", Why: "See how it is doing"},
			ui.Suggestion{Command: "portico down", Why: "Stop it, if you would rather run it in this window"},
		)
		return nil
	}
	binary, err := a.ensureCloudflared(ctx, opts.cloudflared, opts.download)
	if err != nil {
		return err
	}
	view := newUpView(a.out, id.URL, a.now)
	err = a.runAgent(ctx, agent.RunOptions{
		IdentityPath: opts.identity,
		Cloudflared:  binary,
		SyncEvery:    opts.checkEvery,
		Version:      version,
		OnlyPorts:    opts.onlyPorts,
		NoDiscovery:  opts.noDiscovery,
		Log:          view.log,
	})
	view.close(err)
	if err != nil {
		return at(id.URL, err)
	}
	if view.connected {
		a.out.Blank()
		a.out.Line("Stopped. This computer is no longer connected.")
	}
	return nil
}

// upView is what `portico up` shows while it runs: whether the machine is connected, and
// each address as it starts or stops being served.
type upView struct {
	p         *ui.Printer
	dashboard string
	now       func() time.Time

	mu        sync.Mutex
	step      *ui.Step
	connected bool
	// early holds what the agent said before it was connected, to show underneath.
	early []string
}

var (
	connectedLine = regexp.MustCompile(`^Connected as "(.*)"\. Leave this running\.$`)
	servingLine   = regexp.MustCompile(`^Serving (https://\S+) from (localhost:\d+)\.$`)
	stoppedLine   = regexp.MustCompile(`^No longer serving (https://\S+)\.$`)
)

func newUpView(p *ui.Printer, dashboard string, now func() time.Time) *upView {
	return &upView{p: p, dashboard: dashboard, now: now, step: p.Wait("Connecting this computer to %s", dashboard)}
}

// log receives the agent's own one-line reports.
func (v *upView) log(line string) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if match := connectedLine.FindStringSubmatch(line); match != nil && !v.connected {
		v.connected = true
		v.step.Done("Connected as %q", match[1])
		v.step = nil
		v.p.Detail("Leave this window open. Press Ctrl-C to stop.")
		v.p.Detail("To stay connected without a window, stop this and run %s.", ui.Cmd("portico up --background"))
		v.p.Blank()
		for _, held := range v.early {
			v.event(held)
		}
		v.early = nil
		return
	}
	if !v.connected {
		v.early = append(v.early, line)
		return
	}
	v.event(line)
}

// event shows one thing that happened, with the time it happened at.
func (v *upView) event(line string) {
	stamp := ui.Dim(v.now().Format("15:04:05"))
	switch {
	case servingLine.MatchString(line):
		match := servingLine.FindStringSubmatch(line)
		v.p.Success("%s  Serving %s from %s", stamp, ui.Strong(match[1]), match[2])
	case stoppedLine.MatchString(line):
		v.p.Note("%s  No longer serving %s", stamp, stoppedLine.FindStringSubmatch(line)[1])
	case strings.HasPrefix(line, "Nothing to serve yet."):
		v.p.Note("%s  Nothing to serve yet. Turn a service on in the dashboard: %s", stamp, v.dashboard)
	case strings.HasPrefix(line, "The tunnel stopped"), strings.HasPrefix(line, "Could not "):
		v.p.Warn("%s  %s", stamp, line)
	default:
		v.p.Note("%s  %s", stamp, strings.TrimPrefix(line, "Note: "))
	}
}

// close ends the view when the agent has returned.
func (v *upView) close(err error) {
	v.mu.Lock()
	defer v.mu.Unlock()
	if v.step != nil {
		if err != nil {
			v.step.Fail("Could not connect this computer to %s", v.dashboard)
		} else {
			v.step.Stop()
		}
		v.step = nil
	}
	// Whatever the agent managed to say before it gave up is worth seeing.
	for _, held := range v.early {
		v.p.Note("%s", held)
	}
	v.early = nil
}

// --- In the background ---------------------------------------------------------------

// backgroundOptions is what the background service is started with.
type backgroundOptions struct {
	identity string
	// explicitIdentity means the person chose the identity file, so the service has to
	// be told about it too.
	explicitIdentity bool
	cloudflared      string
	download         bool
	checkEvery       time.Duration
	onlyPorts        []int
	noDiscovery      bool
}

// serviceManager is the background service, set to run this same program.
func (a *app) serviceManager(opts backgroundOptions, binary string) (service.Manager, error) {
	exe, err := a.executable()
	if err != nil {
		return nil, err
	}
	args := []string{"up", "--service"}
	if opts.explicitIdentity {
		absolute, err := filepath.Abs(opts.identity)
		if err != nil {
			return nil, err
		}
		args = append(args, "--identity", absolute)
	}
	// A cloudflared in Portico's own directory is found again by the service. One from
	// the PATH may not be: a service's PATH is shorter than a terminal's.
	if own, _ := a.cloudflaredDir(); binary != "" && filepath.Dir(binary) != own {
		args = append(args, "--cloudflared", binary)
	}
	if opts.checkEvery != 0 && opts.checkEvery != defaultCheckEvery {
		args = append(args, "--check-every", opts.checkEvery.String())
	}
	// The background connection keeps the limits it was started with.
	if len(opts.onlyPorts) > 0 {
		list := make([]string, len(opts.onlyPorts))
		for i, port := range opts.onlyPorts {
			list[i] = strconv.Itoa(port)
		}
		args = append(args, "--only-ports", strings.Join(list, ","))
	}
	if opts.noDiscovery {
		args = append(args, "--no-discovery")
	}
	return a.newService(service.Config{Binary: exe, Args: args, LogDir: filepath.Dir(agentLogPath(opts.identity))})
}

// backgroundStatus reports on the background service. The second result is false when
// that could not be found out, which is never worth failing a command over.
func (a *app) backgroundStatus(ctx context.Context) (service.Status, bool) {
	manager, err := a.serviceManager(backgroundOptions{}, "")
	if err != nil {
		return service.Status{}, false
	}
	checkCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	status, err := manager.Status(checkCtx)
	return status, err == nil
}

// startBackground installs the background service, starts it, and watches its log until
// it says it has connected.
func (a *app) startBackground(ctx context.Context, opts backgroundOptions) error {
	p := a.out
	id, err := paired(opts.identity)
	if err != nil {
		return err
	}
	// A machine that is not approved would start and stop at once. Say so now instead.
	helloCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	status, helloErr := agent.NewClient(id).Hello(helloCtx)
	cancel()
	switch {
	case errors.Is(helloErr, agent.ErrNotRecognised):
		return at(id.URL, helloErr)
	case helloErr == nil && !status.Approved():
		return at(id.URL, agent.ErrNotApproved)
	}
	binary, err := a.ensureCloudflared(ctx, opts.cloudflared, opts.download)
	if err != nil {
		return err
	}
	manager, err := a.serviceManager(opts, binary)
	if err != nil {
		return err
	}
	logPath := agentLogPath(opts.identity)
	var before int64
	if info, err := os.Stat(logPath); err == nil {
		before = info.Size()
	}
	step := p.Wait("Starting the background connection")
	result, err := manager.Install(ctx)
	if err != nil {
		step.Fail("Could not start the background connection")
		return err
	}
	outcome, line := a.watchStart(ctx, logPath, before)
	switch outcome {
	case startConnected:
		step.Done("This computer is connected, and stays connected in the background (%s)", manager.Kind())
	case startStopped:
		step.Fail("The background connection started, then stopped")
		p.Detail("%s", line)
		return errShown
	default:
		step.Warn("The background connection is set up but has not connected yet (%s)", manager.Kind())
		p.Detail("Run %s to see what it is doing.", ui.Cmd("portico logs"))
	}
	for _, note := range result.Notes {
		p.Detail("%s", note)
	}
	for _, advice := range result.Advice {
		p.Warn("%s", advice.Text)
		if advice.Command != "" {
			p.Run(advice.Command)
		}
	}
	return nil
}

const (
	startPending = iota
	startConnected
	startStopped
)

// The words the background agent's log uses for the two ways a start can end.
const (
	logConnected = "Connected as "
	logStopping  = "Stopping: "
)

// watchStart reads what the background agent adds to its log, until it reports that it
// connected or that it gave up, or until startWait has passed.
func (a *app) watchStart(ctx context.Context, logPath string, from int64) (outcome int, line string) {
	deadline := a.now().Add(a.startWait)
	for {
		if raw, err := os.ReadFile(logPath); err == nil {
			if int64(len(raw)) < from {
				from = 0 // the log was started afresh
			}
			for _, entry := range strings.Split(string(raw[from:]), "\n") {
				if _, text, ok := cutStamp(entry); ok {
					switch {
					case strings.HasPrefix(text, logConnected):
						return startConnected, text
					case strings.HasPrefix(text, logStopping):
						return startStopped, strings.TrimPrefix(text, logStopping)
					}
				}
			}
		}
		if !a.now().Before(deadline) || a.sleep(ctx, 300*time.Millisecond) != nil {
			return startPending, ""
		}
	}
}

// offerBackground asks whether to keep this machine connected in the background and does
// so on a yes. It reports whether the machine ended up connected. Declining, or it not
// working, is never an error for the command that offered.
func (a *app) offerBackground(ctx context.Context, question string, opts backgroundOptions) bool {
	if status, ok := a.backgroundStatus(ctx); ok && status.Running {
		a.out.Success("This computer is already connected in the background")
		return true
	}
	yes, err := a.ask.Confirm(ctx, question, true)
	if err != nil || !yes {
		return false
	}
	if err := a.startBackground(ctx, opts); err != nil {
		if !errors.Is(err, errShown) && !errors.Is(err, ui.ErrCancelled) {
			a.out.Abort()
			a.errs.Problem(explain(err))
		}
		return false
	}
	return true
}

// stopBackgroundQuietly removes the background service if there is one, and mentions it
// only if there was.
func (a *app) stopBackgroundQuietly(ctx context.Context) {
	manager, err := a.serviceManager(backgroundOptions{}, "")
	if err != nil {
		return
	}
	if manager.Uninstall(ctx) == nil {
		a.out.Success("Stopped the background connection on this computer")
	}
}

func (a *app) cmdDown(ctx context.Context, args []string) error {
	me := findCommand(commands, "down")
	if _, err := a.parse(me, newFlags(me), args, 0); err != nil {
		return helpOK(err)
	}
	manager, err := a.serviceManager(backgroundOptions{}, "")
	if err != nil {
		return err
	}
	step := a.out.Wait("Stopping the background connection")
	err = manager.Uninstall(ctx)
	switch {
	case errors.Is(err, service.ErrNotInstalled):
		step.Skip("This computer is not connected in the background, so there is nothing to stop")
		a.out.Detail("If %s is running in a window, press Ctrl-C there.", ui.Cmd("portico up"))
		return nil
	case err != nil:
		step.Fail("Could not stop the background connection")
		return err
	}
	step.Done("Stopped. This computer no longer connects in the background")
	a.out.Next(ui.Suggestion{Command: "portico up --background", Why: "Connect it again"})
	return nil
}

// --- As the background service -------------------------------------------------------

// serve is `portico up --service`: what the background service runs. It never prompts,
// writes plain lines to a log file, and keeps trying through anything that might pass.
//
// It returns nil, and so exits with status 0, when there is nothing more for it to do
// until a person steps in: the service managers are told to start it again only after a
// failure.
func (a *app) serve(ctx context.Context, opts backgroundOptions) error {
	hideConsole()
	log, err := openAgentLog(agentLogPath(opts.identity), a.now)
	if err != nil {
		return err
	}
	defer log.Close()
	log.Printf("portico %s starting in the background.", version)

	wait := 5 * time.Second
	for {
		err := a.serveOnce(ctx, opts, log)
		switch {
		case ctx.Err() != nil, err == nil:
			log.Printf("Stopped.")
			return nil
		case stopsForGood(err):
			log.Printf("%s%s", logStopping, oneLine(explain(err)))
			return nil
		}
		log.Printf("Not connected: %s Trying again in %s.", oneLine(explain(err)), wait)
		if a.sleep(ctx, wait) != nil {
			log.Printf("Stopped.")
			return nil
		}
		if wait *= 2; wait > 5*time.Minute {
			wait = 5 * time.Minute
		}
	}
}

func (a *app) serveOnce(ctx context.Context, opts backgroundOptions, log *agentLog) error {
	id, err := paired(opts.identity)
	if err != nil {
		return err
	}
	binary := opts.cloudflared
	if binary == "" {
		dir, err := a.cloudflaredDir()
		if err != nil {
			return err
		}
		if binary = a.findCloudflared(dir); binary == "" {
			return &ui.Problem{
				What: "cloudflared is not installed.",
				Fix:  "Run " + ui.Cmd("portico up --background") + " again in a terminal and it will offer to download it.",
			}
		}
	}
	return at(id.URL, a.runAgent(ctx, agent.RunOptions{
		IdentityPath: opts.identity,
		Cloudflared:  binary,
		SyncEvery:    opts.checkEvery,
		Version:      version,
		OnlyPorts:    opts.onlyPorts,
		NoDiscovery:  opts.noDiscovery,
		Log:          func(line string) { log.Printf("%s", line) },
	}))
}

// stopsForGood reports whether an error will stay until a person does something, so that
// trying again would only repeat it.
func stopsForGood(err error) bool {
	return agent.Final(err) || errors.Is(err, agent.ErrNotPaired) || errors.Is(err, agent.ErrForgotten)
}

// oneLine writes a problem and its fix as a single line, for a log.
func oneLine(problem *ui.Problem) string {
	parts := []string{ui.Unmarked(problem.What)}
	if problem.Fix != "" {
		parts = append(parts, strings.Join(strings.Fields(ui.Unmarked(problem.Fix)), " "))
	}
	if len(problem.Run) > 0 {
		parts = append(parts, strings.Join(problem.Run, " ; "))
	}
	if problem.Detail != "" {
		parts = append(parts, "("+problem.Detail+")")
	}
	return strings.Join(parts, " ")
}

// parsePorts reads a comma-separated list of port numbers.
func parsePorts(list string) ([]int, error) {
	var ports []int
	for _, field := range strings.Split(list, ",") {
		field = strings.TrimSpace(field)
		if field == "" {
			continue
		}
		port, err := strconv.Atoi(field)
		if err != nil || port < 1 || port > 65535 {
			return nil, fmt.Errorf("%q is not a port", field)
		}
		ports = append(ports, port)
	}
	return ports, nil
}
