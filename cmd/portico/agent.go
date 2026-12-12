package main

import (
	"context"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/ui"
)

// cmdAgent is the earlier home of the machine commands. `portico join` and `portico up`
// are the friendlier names; these stay because people and scripts already use them.
func (a *app) cmdAgent(ctx context.Context, args []string) error {
	me := findCommand(commands, "agent")
	if len(args) == 0 {
		a.showHelp(me, newFlags(me))
		return nil
	}
	switch args[0] {
	case "help", "--help", "-h", "-help":
		if len(args) > 1 {
			return a.cmdHelp(ctx, []string{"agent", args[1]})
		}
		a.showHelp(me, newFlags(me))
		return nil
	}
	sub := findCommand(agentCommands, args[0])
	if sub == nil {
		return unknownCommand(me.path, agentCommands, args[0])
	}
	return sub.run(a, ctx, args[1:])
}

func (a *app) cmdAgentStatus(ctx context.Context, args []string) error {
	me := findCommand(agentCommands, "status")
	fs := newFlags(me)
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	id, err := agent.LoadIdentity(path)
	if err != nil {
		return identityProblem(path, err)
	}
	p := a.out
	if id == nil || id.MachineID == "" {
		p.Note("This machine is not paired with a dashboard.")
		p.Next(ui.Suggestion{Command: "portico join <dashboard address>", Why: "Pair it"})
		return nil
	}
	fingerprint, err := id.Fingerprint()
	if err != nil {
		return identityProblem(path, err)
	}
	asking := p.Step("Asking %s about this machine", id.URL)
	status, err := agent.NewClient(id).Hello(ctx)
	if err != nil {
		asking.Fail("")
		return at(id.URL, err)
	}
	asking.Stop()
	state := "Waiting for approval in the dashboard"
	if status.Approved() {
		state = "Approved"
	}
	p.Rows(
		ui.Row{Label: "Dashboard", Value: id.URL},
		ui.Row{Label: "Name", Value: status.Name},
		ui.Row{Label: "Fingerprint", Value: fingerprint},
		ui.Row{Label: "Status", Value: state},
	)
	return nil
}

func (a *app) cmdAgentForget(ctx context.Context, args []string) error {
	me := findCommand(agentCommands, "forget")
	fs := newFlags(me)
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	id, err := agent.LoadIdentity(path)
	if err != nil {
		// Never delete a file that cannot be recognised as a machine's identity.
		return &ui.Problem{
			What:   "The file at " + path + " is not a machine's key that Portico recognises, so nothing was deleted.",
			Fix:    "If it is no longer needed, remove it by hand.",
			Detail: err.Error(),
			Cause:  err,
		}
	}
	p := a.out
	if id == nil {
		p.Note("This machine has no key to delete.")
		return nil
	}
	if err := agent.RemoveIdentity(path); err != nil {
		return err
	}
	// The tunnel's secret belongs to the identity that is now gone.
	if err := agent.RemoveTunnelFiles(agent.TunnelFilesFor(path)); err != nil {
		return err
	}
	p.Success("Deleted this machine's key from this computer")
	// Only the default identity has a background service of its own to take down.
	if *identityPath == "" {
		a.stopBackgroundQuietly(ctx)
	}
	if id.MachineID != "" {
		p.Detail("It is still on the dashboard's list. Remove it there too: %s", id.URL)
		p.Next(ui.Suggestion{Command: "portico join " + id.URL, Why: "Pair this computer again"})
	}
	return nil
}
