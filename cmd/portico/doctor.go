package main

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// Where Cloudflare's tunnels connect to. cloudflared needs a way out to this address on
// this port, and some networks block it.
const tunnelEdge = "region1.v2.argotunnel.com:7844"

// A dashboard refuses a machine whose clock is further out than this.
const clockLimit = 5 * time.Minute

// Where to read the time from when no dashboard is known yet.
const clockReference = "https://www.cloudflare.com/"

// verdict is how one of doctor's checks turned out.
type verdict int

const (
	passed verdict = iota
	failed
	warned
	skipped
)

// finding is the result of one check: what was found and, if it is wrong, how to fix it.
type finding struct {
	verdict verdict
	text    string
	fix     string
	run     []string
}

func pass(format string, args ...any) finding {
	return finding{verdict: passed, text: fmt.Sprintf(format, args...)}
}

func skip(format string, args ...any) finding {
	return finding{verdict: skipped, text: fmt.Sprintf(format, args...)}
}

func fail(text, fix string, run ...string) finding {
	return finding{verdict: failed, text: text, fix: fix, run: run}
}

func warn(text, fix string, run ...string) finding {
	return finding{verdict: warned, text: text, fix: fix, run: run}
}

// doctor holds what the checks find out along the way, since later checks build on
// earlier ones.
type doctor struct {
	a            *app
	statePath    string
	identityPath string
	state        *setup.State
	id           *agent.Identity
	dashboard    string
	// reached is set once the dashboard has answered at all.
	reached bool
	// serverTime and askedAt are the dashboard's clock and this computer's at the same moment.
	serverTime, askedAt time.Time
}

func (a *app) cmdDoctor(ctx context.Context, args []string) error {
	me := findCommand(commands, "doctor")
	fs := newFlags(me)
	common := addCommon(fs)
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	statePath, err := common.resolveState()
	if err != nil {
		return err
	}
	identity, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	d := &doctor{a: a, statePath: statePath, identityPath: identity}
	checks := []struct {
		doing string
		run   func(context.Context) finding
	}{
		{"Checking Portico's files", d.files},
		{"Checking this machine's identity", d.identity},
		{"Checking the dashboard", d.loginPage},
		{"Checking that machines can reach the dashboard", d.agentPath},
		{"Checking this computer's clock", d.clock},
		{"Checking whether the dashboard has approved this machine", d.approval},
		{"Checking cloudflared", d.cloudflared},
		{"Checking the way out to Cloudflare's tunnel network", d.edge},
		{"Checking the background connection", d.background},
	}
	p := a.out
	p.Title("Checking this computer")
	p.Blank()
	problems, warnings := 0, 0
	for _, check := range checks {
		step := p.Step("%s", check.doing)
		found := check.run(ctx)
		if ctx.Err() != nil {
			step.Stop()
			return ui.ErrCancelled
		}
		switch found.verdict {
		case passed:
			step.Done("%s", found.text)
		case skipped:
			step.Skip("%s", found.text)
		case warned:
			warnings++
			step.Warn("%s", found.text)
		case failed:
			problems++
			step.Fail("%s", found.text)
		}
		if found.fix != "" {
			for _, line := range strings.Split(found.fix, "\n") {
				p.Detail("%s", line)
			}
		}
		p.Run(found.run...)
	}
	p.Blank()
	switch {
	case problems == 1:
		p.Line("One problem found. Fix it as described above, then run %s again.", ui.Cmd("portico doctor"))
		return errShown
	case problems > 1:
		p.Line("%d problems found. Start with the first, then run %s again.", problems, ui.Cmd("portico doctor"))
		return errShown
	case warnings > 0:
		p.Line("Nothing is broken, but see the notes marked ! above.")
	default:
		p.Line("Everything checks out.")
	}
	return nil
}

// files checks that Portico's own files can be read and that nobody else can read them:
// they hold this machine's key.
func (d *doctor) files(context.Context) finding {
	tunnel := agent.TunnelFilesFor(d.identityPath)
	paths := []string{
		filepath.Dir(d.statePath), d.statePath,
		filepath.Dir(d.identityPath), d.identityPath,
		tunnel.Dir, tunnel.Credentials,
	}
	seen := map[string]bool{}
	found := 0
	for _, path := range paths {
		if seen[path] {
			continue
		}
		seen[path] = true
		info, err := os.Stat(path)
		if errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil {
			return fail("Portico cannot look at "+path+".", "Make sure it belongs to you. ("+err.Error()+")")
		}
		found++
		if info.IsDir() {
			if _, err := os.ReadDir(path); err != nil {
				return fail("Portico cannot read the directory "+path+".", "Make sure it belongs to you:", "chmod 700 "+shellArg(path))
			}
		} else if file, err := os.Open(path); err != nil {
			return fail("Portico cannot read "+path+".", "Make sure it belongs to you:", "chmod 600 "+shellArg(path))
		} else {
			file.Close()
		}
		// Windows keeps a person's files private by where they are, not by these bits.
		if runtime.GOOS != "windows" && info.Mode().Perm()&0o077 != 0 {
			mode := "600"
			if info.IsDir() {
				mode = "700"
			}
			return fail(fmt.Sprintf("Other people on this computer can read %s (its mode is %04o).", path, info.Mode().Perm()),
				"It holds, or leads to, this machine's key. Make it yours alone:", "chmod "+mode+" "+shellArg(path))
		}
	}
	if found == 0 {
		return skip("Portico has saved nothing on this computer yet (it would be in %s)", filepath.Dir(d.statePath))
	}
	return pass("Portico's files are readable and private (%s)", filepath.Dir(d.statePath))
}

func shellArg(path string) string {
	if strings.ContainsAny(path, " \t'\"\\$") {
		return "'" + strings.ReplaceAll(path, "'", `'\''`) + "'"
	}
	return path
}

// identity checks the machine's key and works out which dashboard the later checks are
// about.
func (d *doctor) identity(context.Context) finding {
	if state, err := setup.LoadState(d.statePath); err == nil && state != nil && state.Hostname != "" {
		d.state = state
		d.dashboard = "https://" + state.Hostname
	}
	id, err := agent.LoadIdentity(d.identityPath)
	switch {
	case err != nil:
		return fail("This machine's identity file cannot be used: "+sentence(err.Error()),
			"Delete "+d.identityPath+" and pair this computer again:", "portico join <dashboard address>")
	case id == nil:
		if d.dashboard != "" {
			return skip("This computer set up the dashboard but is not one of its machines")
		}
		return skip("This computer is not paired with a dashboard")
	}
	if d.dashboard == "" {
		d.dashboard = id.URL
	}
	if id.MachineID == "" {
		return warn(fmt.Sprintf("This computer has a key for %s, but pairing was never finished.", id.URL),
			"Finish it with a pairing code from the dashboard:", "portico join "+id.URL)
	}
	d.id = id
	return pass("This machine's identity is valid (%q, paired with %s)", id.Name, id.URL)
}

// loginPage checks that the dashboard answers and that it asks strangers to log in.
func (d *doctor) loginPage(ctx context.Context) finding {
	if d.dashboard == "" {
		return skip("No dashboard is known on this computer, so there is none to check")
	}
	asked := d.a.now()
	status, location, date, err := d.a.probe(ctx, d.dashboard+"/")
	if err != nil {
		explained := explain(at(d.dashboard, err))
		return fail(ui.Unmarked(explained.What), ui.Unmarked(explained.Fix))
	}
	d.reached = true
	d.serverTime, d.askedAt = date, asked
	switch {
	case status >= 300 && status < 400:
		if host := locationHost(location); d.state != nil && d.state.TeamDomain != "" && host != d.state.TeamDomain {
			return warn(fmt.Sprintf("%s sends visitors to %s, not to your Cloudflare login (%s).", d.dashboard, host, d.state.TeamDomain),
				"If you did not change this yourself, set the dashboard up again:", "portico init")
		}
		return pass("%s is reachable and asks visitors to log in", d.dashboard)
	case status >= 200 && status < 300:
		return fail(d.dashboard+" answered without asking for a login.",
			"That should never happen. Put the login back now, and please report it at "+issuesURL+":", "portico init")
	}
	return fail(fmt.Sprintf("%s answered HTTP %d instead of asking for a login.", d.dashboard, status),
		"If the dashboard was set up in the last few minutes, wait and try again. Otherwise set it up again on the computer it was set up from:", "portico init")
}

func locationHost(location string) string {
	parsed, err := url.Parse(location)
	if err != nil {
		return ""
	}
	return parsed.Hostname()
}

// agentPath checks the one path that must not ask for a login: machines cannot log in.
func (d *doctor) agentPath(ctx context.Context) finding {
	if d.dashboard == "" {
		return skip("No dashboard is known on this computer, so there is no machine path to check")
	}
	if !d.reached {
		return skip("Not checked, because the dashboard could not be reached")
	}
	err := d.a.checkAgentPath(ctx, d.dashboard)
	switch {
	case err == nil:
		return pass("Machines can reach the dashboard without a login (%s/hello)", d.dashboard+setup.AgentPath)
	case errors.Is(err, agent.ErrLoginWall):
		return fail("The dashboard asks machines to log in, which they cannot do.",
			"The dashboard's settings are out of date. On the computer that set Portico up, run:", "portico init")
	}
	explained := explain(err)
	return fail(ui.Unmarked(explained.What), ui.Unmarked(explained.Fix), explained.Run...)
}

// clock compares this computer's clock with the time Cloudflare gave when it answered.
func (d *doctor) clock(ctx context.Context) finding {
	server, asked := d.serverTime, d.askedAt
	if server.IsZero() {
		asked = d.a.now()
		_, _, date, err := d.a.probe(ctx, d.a.clockURL)
		if err != nil || date.IsZero() {
			return fail("This computer's clock could not be checked, because Cloudflare could not be reached.",
				"Check this computer's internet connection.")
		}
		server = date
	}
	// The answer's time has whole seconds only, and the request took a moment.
	off := asked.Sub(server).Abs().Round(time.Second)
	switch {
	case off > clockLimit:
		return fail(fmt.Sprintf("This computer's clock is off by about %s. The dashboard refuses machines that are more than 5 minutes out.", off),
			"Switch on automatic date and time in this computer's settings.")
	case off > time.Minute:
		return warn(fmt.Sprintf("This computer's clock is off by about %s. More than 5 minutes and the dashboard will refuse it.", off),
			"Switch on automatic date and time in this computer's settings.")
	}
	return pass("This computer's clock is right (within %s of Cloudflare's)", max(off, 2*time.Second))
}

// approval asks the dashboard what it thinks of this machine.
func (d *doctor) approval(ctx context.Context) finding {
	switch {
	case d.id == nil:
		return skip("This computer is not a paired machine, so there is nothing to approve")
	case !d.reached:
		return skip("Not checked, because the dashboard could not be reached")
	}
	status, err := agent.NewClient(d.id).Hello(ctx)
	switch {
	case err == nil && status.Approved():
		return pass("The dashboard knows this machine and has approved it")
	case err == nil:
		fingerprint, _ := d.id.Fingerprint()
		return fail("This machine is waiting for approval.",
			fmt.Sprintf("Open %s and approve it, if it shows the fingerprint %s.", d.id.URL, fingerprint), "portico open")
	}
	explained := explain(at(d.id.URL, err))
	return fail(ui.Unmarked(explained.What), ui.Unmarked(explained.Fix), explained.Run...)
}

func (d *doctor) cloudflared(ctx context.Context) finding {
	dir, err := d.a.cloudflaredDir()
	if err != nil {
		return fail("Portico's own directory could not be found.", sentence(err.Error()))
	}
	binary := d.a.findCloudflared(dir)
	if binary == "" {
		if d.id == nil {
			return skip("cloudflared is not installed yet. Portico offers to download it when this computer first connects")
		}
		return fail("cloudflared, the program that carries the connection, is not installed.",
			"Run this and accept the download, or install it yourself from "+cloudflared.DownloadsURL+":", "portico up")
	}
	found, err := d.a.cloudflaredVersion(ctx, binary)
	if err != nil {
		return fail("cloudflared is at "+binary+" but could not be run ("+err.Error()+").",
			"Remove that file, then run this and accept the download:", "portico up")
	}
	return pass("cloudflared %s runs (%s)", found, binary)
}

// edge checks that this network lets connections out to where tunnels connect.
func (d *doctor) edge(ctx context.Context) finding {
	conn, err := d.a.dial(ctx, "tcp", tunnelEdge)
	if err != nil {
		return fail("This network does not let connections out to Cloudflare's tunnel network ("+tunnelEdge+").",
			"Allow outgoing connections to port 7844, TCP and UDP, on your router or firewall. Guest, school and office networks often block it; try another network to be sure.")
	}
	conn.Close()
	return pass("Cloudflare's tunnel network can be reached (%s)", tunnelEdge)
}

func (d *doctor) background(ctx context.Context) finding {
	status, ok := d.a.backgroundStatus(ctx)
	switch {
	case !ok:
		return skip("The background connection could not be checked on this kind of computer")
	case status.Running && !status.Since.IsZero():
		return pass("This computer is connected in the background, since %s (%s)", when(status.Since, d.a.now()), status.Kind)
	case status.Running:
		return pass("This computer is connected in the background (%s)", status.Kind)
	case status.Installed:
		text := "The background connection is set up but not running"
		if status.Detail != "" {
			text += ": " + status.Detail
		}
		return fail(text+".", "See why, then start it again:", "portico logs", "portico up --background")
	case d.id == nil:
		return skip("Nothing runs in the background, and nothing needs to: this computer is not a paired machine")
	}
	return finding{verdict: skipped, text: "This computer is not set to connect in the background",
		fix: "To keep it connected after this window closes and after a restart:", run: []string{"portico up --background"}}
}
