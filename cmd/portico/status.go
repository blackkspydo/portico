package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// report is everything `portico status` knows. Its JSON form is what --json prints, so
// the field names are a promise to scripts.
type report struct {
	Version string `json:"version"`
	// Dashboard is set when this computer is the one Portico was set up from.
	Dashboard *dashboardInfo `json:"dashboard"`
	// Machine is set when this computer is paired with a dashboard.
	Machine     *machineInfo    `json:"machine"`
	Background  backgroundInfo  `json:"background"`
	Cloudflared cloudflaredInfo `json:"cloudflared"`
	// Problems are the things that need doing, most pressing first.
	Problems []issue `json:"problems"`
}

type dashboardInfo struct {
	URL        string `json:"url"`
	Domain     string `json:"domain"`
	OwnerEmail string `json:"owner_email"`
}

type machineInfo struct {
	Name        string `json:"name"`
	Dashboard   string `json:"dashboard"`
	Fingerprint string `json:"fingerprint"`
	// State is "approved", "waiting", "removed" (the dashboard no longer lists it) or
	// "unknown" (the dashboard could not be asked).
	State string `json:"state"`
}

type backgroundInfo struct {
	Installed bool       `json:"installed"`
	Running   bool       `json:"running"`
	Since     *time.Time `json:"since"`
	Kind      string     `json:"kind,omitempty"`
	Detail    string     `json:"detail,omitempty"`
}

type cloudflaredInfo struct {
	Found   bool   `json:"found"`
	Path    string `json:"path,omitempty"`
	Version string `json:"version,omitempty"`
}

// issue is one thing wrong, and the one-line way to put it right.
type issue struct {
	Problem string `json:"problem"`
	Fix     string `json:"fix"`
	// Command is what to type to fix it, when it comes down to one command.
	Command string `json:"command,omitempty"`
}

// gather looks at this computer and asks the dashboard about it.
func (a *app) gather(ctx context.Context, statePath, identityPath string) *report {
	r := &report{Version: version, Problems: []issue{}}
	trouble := func(problem, fix, command string) {
		r.Problems = append(r.Problems, issue{Problem: ui.Unmarked(problem), Fix: ui.Unmarked(fix), Command: command})
	}

	state, err := setup.LoadState(statePath)
	switch {
	case err != nil:
		trouble("The file that records this computer's setup cannot be read: "+err.Error(), "Put "+statePath+" back as it was, or remove it if Portico was uninstalled.", "")
	case state != nil && state.Hostname != "":
		r.Dashboard = &dashboardInfo{URL: "https://" + state.Hostname, Domain: state.ZoneName, OwnerEmail: state.OwnerEmail}
		if state.DashboardHash != "" && state.DashboardHash != bundle.Hash() {
			from := "an earlier version"
			if state.DashboardVersion != "" {
				from = "Portico " + state.DashboardVersion
			}
			trouble(fmt.Sprintf("Your dashboard is from %s, and this portico is %s.", from, version),
				"Run "+ui.Cmd("portico init")+" to update the dashboard. Your machines, services and devices are kept.", "portico init")
		}
	}

	id, err := agent.LoadIdentity(identityPath)
	switch {
	case err != nil:
		trouble("This machine's identity file cannot be used: "+err.Error(), "Delete "+identityPath+" and pair this computer again.", "portico join <dashboard address>")
	case id != nil && id.MachineID != "":
		machine := &machineInfo{Name: id.Name, Dashboard: id.URL, State: "unknown"}
		machine.Fingerprint, _ = id.Fingerprint()
		r.Machine = machine
		helloCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
		status, err := agent.NewClient(id).Hello(helloCtx)
		cancel()
		switch {
		case err == nil && status.Approved():
			machine.State = "approved"
			if agent.ValidName(status.Name) {
				machine.Name = status.Name
			}
		case err == nil:
			machine.State = "waiting"
			trouble("This machine is waiting for approval.",
				fmt.Sprintf("Open %s and approve it, if it shows the fingerprint %s.", id.URL, machine.Fingerprint), "portico open")
		case errors.Is(err, agent.ErrNotRecognised):
			machine.State = "removed"
			trouble("The dashboard no longer lists this machine.",
				"Delete its key with "+ui.Cmd("portico agent forget")+", then pair it again with "+ui.Cmd("portico join "+id.URL)+".", "portico agent forget")
		default:
			explained := explain(at(id.URL, err))
			trouble("The dashboard could not be asked about this machine. "+explained.What, "Run "+ui.Cmd("portico doctor")+" to find out why.", "portico doctor")
		}
	}

	if status, ok := a.backgroundStatus(ctx); ok {
		r.Background = backgroundInfo{Installed: status.Installed, Running: status.Running, Kind: status.Kind, Detail: status.Detail}
		if status.Running && !status.Since.IsZero() {
			since := status.Since
			r.Background.Since = &since
		}
		if status.Installed && !status.Running {
			problem := "The background connection is set up but not running"
			if status.Detail != "" {
				problem += ": " + status.Detail
			}
			trouble(problem+".", "Run "+ui.Cmd("portico logs")+" to see why, then "+ui.Cmd("portico up --background")+" to start it again.", "portico logs")
		}
	}

	if dir, err := a.cloudflaredDir(); err == nil {
		if binary := a.findCloudflared(dir); binary != "" {
			r.Cloudflared = cloudflaredInfo{Found: true, Path: binary}
			if found, err := a.cloudflaredVersion(ctx, binary); err == nil {
				r.Cloudflared.Version = found
			} else {
				trouble("cloudflared is at "+binary+" but could not be run.", "Remove that file, then run "+ui.Cmd("portico up")+" and accept the download.", "portico up")
			}
		} else if r.Machine != nil {
			trouble("cloudflared, the program that carries the connection, is not installed.", "Run "+ui.Cmd("portico up")+" and accept the download.", "portico up")
		}
	}
	return r
}

// suggestion is the single most useful thing to do next.
func (r *report) suggestion() ui.Suggestion {
	for _, problem := range r.Problems {
		if problem.Command != "" {
			return ui.Suggestion{Command: problem.Command, Why: "Start with the first thing that needs attention"}
		}
	}
	switch {
	case r.Dashboard == nil && r.Machine == nil:
		return ui.Suggestion{Command: "portico init", Why: "Set up your dashboard"}
	case r.Machine != nil && r.Machine.State == "approved" && !r.Background.Running:
		return ui.Suggestion{Command: "portico up --background", Why: "Keep this computer connected, so its services can be reached"}
	}
	return ui.Suggestion{Command: "portico open", Why: "Open the dashboard to turn services on and add devices"}
}

// showStatus prints a report as one screen.
func (a *app) showStatus(r *report) {
	p := a.out
	p.Title("Portico on this computer")
	p.Blank()
	var rows []ui.Row

	switch {
	case r.Dashboard != nil:
		rows = append(rows,
			ui.Row{Label: "Dashboard", Value: r.Dashboard.URL},
			ui.Row{Value: ui.Dim("Set up from this computer. Only " + r.Dashboard.OwnerEmail + " can open it.")})
	case r.Machine != nil:
		rows = append(rows,
			ui.Row{Label: "Dashboard", Value: r.Machine.Dashboard},
			ui.Row{Value: ui.Dim("Set up from another computer.")})
	default:
		rows = append(rows, ui.Row{Label: "Dashboard", Value: "Not set up from this computer"})
	}

	if m := r.Machine; m != nil {
		states := map[string]string{
			"approved": "approved",
			"waiting":  "waiting for approval",
			"removed":  "no longer on the dashboard's list",
			"unknown":  "could not ask the dashboard just now",
		}
		rows = append(rows, ui.Row{Label: "This machine", Value: fmt.Sprintf("%q, %s", m.Name, states[m.State])})
		if m.State == "waiting" {
			rows = append(rows, ui.Row{Value: ui.Dim("Fingerprint " + m.Fingerprint)})
		}
	} else {
		rows = append(rows, ui.Row{Label: "This machine", Value: "Not paired with a dashboard"})
	}

	b := r.Background
	switch {
	case b.Running && b.Since != nil:
		rows = append(rows, ui.Row{Label: "Background", Value: fmt.Sprintf("Connected since %s (%s)", when(*b.Since, a.now()), b.Kind)})
	case b.Running:
		rows = append(rows, ui.Row{Label: "Background", Value: fmt.Sprintf("Connected (%s)", b.Kind)})
	case b.Installed:
		rows = append(rows, ui.Row{Label: "Background", Value: "Set up, but not running"})
	default:
		rows = append(rows, ui.Row{Label: "Background", Value: "Not connecting in the background"})
	}

	switch c := r.Cloudflared; {
	case c.Found && c.Version != "":
		rows = append(rows, ui.Row{Label: "cloudflared", Value: c.Version + " at " + c.Path})
	case c.Found:
		rows = append(rows, ui.Row{Label: "cloudflared", Value: "At " + c.Path + ", but it could not be run"})
	default:
		rows = append(rows, ui.Row{Label: "cloudflared", Value: "Not installed"})
	}
	p.Rows(rows...)

	p.Blank()
	switch {
	case len(r.Problems) > 0:
		p.Title("Needs attention")
		for _, problem := range r.Problems {
			p.Warn("%s", problem.Problem)
			p.Detail("%s", problem.Fix)
		}
	case r.Dashboard == nil && r.Machine == nil:
		p.Line("Portico is not set up on this computer yet.")
	case r.Machine != nil && r.Machine.State == "approved" && !b.Running:
		p.Note("Nothing is wrong, but this computer is only connected while %s is running.", ui.Cmd("portico up"))
	default:
		p.Success("Everything looks right")
	}
}

// when writes a moment the way a person would: the time alone for today, with the date
// otherwise.
func when(t, now time.Time) string {
	t = t.Local()
	now = now.Local()
	switch {
	case t.Year() == now.Year() && t.YearDay() == now.YearDay():
		return t.Format("15:04") + " today"
	case t.Year() == now.Year():
		return t.Format("2 January, 15:04")
	}
	return t.Format("2 January 2006, 15:04")
}

func (a *app) cmdStatus(ctx context.Context, args []string) error {
	me := findCommand(commands, "status")
	fs := newFlags(me)
	common := addCommon(fs)
	identityPath := identityFlag(fs)
	asJSON := fs.Bool("json", false, "print the same facts as JSON, for scripts")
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
	if *asJSON {
		raw, err := json.MarshalIndent(a.gather(ctx, statePath, identity), "", "  ")
		if err != nil {
			return err
		}
		a.out.Writer().Write(append(raw, '\n'))
		return nil
	}
	looking := a.out.Step("Looking at this computer")
	r := a.gather(ctx, statePath, identity)
	looking.Stop()
	a.showStatus(r)
	if r.Dashboard == nil && r.Machine == nil && len(r.Problems) == 0 {
		a.out.Next(
			ui.Suggestion{Command: "portico init", Why: "Set up your dashboard"},
			ui.Suggestion{Command: "portico join <dashboard address>", Why: "Add this computer to a dashboard you already have"},
		)
	}
	return nil
}

// welcome is `portico` with nothing after it. On a computer Portico has not been used on
// it says what Portico is and how to begin. Anywhere else it shows the status and the
// most useful thing to do next.
func (a *app) welcome(ctx context.Context) error {
	statePath, err := (&commonFlags{name: "portico"}).resolveState()
	if err != nil {
		return err
	}
	identity, err := resolveIdentity("")
	if err != nil {
		return err
	}
	state, stateErr := setup.LoadState(statePath)
	id, idErr := agent.LoadIdentity(identity)
	p := a.out
	if stateErr == nil && idErr == nil && (state == nil || state.Hostname == "") && (id == nil || id.MachineID == "") {
		p.Title("Portico")
		p.Line("Open the web services on your own machines, such as Grafana, Jellyfin or a")
		p.Line("Raspberry Pi's admin page, from anywhere, at private addresses only your")
		p.Line("devices can reach. It runs in your own Cloudflare account: no router ports, no VPN.")
		p.Blank()
		p.Line("Run %s to set up, or %s to add this computer", ui.Cmd("portico init"), ui.Cmd("portico join <dashboard address>"))
		p.Line("to an existing dashboard.")
		p.Blank()
		p.Line("%s lists every command.", ui.Cmd("portico help"))
		return nil
	}
	looking := p.Step("Looking at this computer")
	r := a.gather(ctx, statePath, identity)
	looking.Stop()
	a.showStatus(r)
	p.Next(r.suggestion(), ui.Suggestion{Command: "portico help", Why: "See every command"})
	return nil
}
