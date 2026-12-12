package main

import (
	"context"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// notSetUp is the answer for commands that need a dashboard on a computer that has none.
func notSetUp() *ui.Problem {
	return &ui.Problem{
		What: "This computer does not know of a dashboard yet.",
		Fix:  "Set one up, or add this computer to one that exists:",
		Run:  []string{"portico init", "portico join <dashboard address>"},
	}
}

// dashboardURL is the dashboard this computer set up or, failing that, belongs to.
func dashboardURL(statePath, identityPath string) string {
	if state, err := setup.LoadState(statePath); err == nil && state != nil && state.Hostname != "" {
		return "https://" + state.Hostname
	}
	if id, err := agent.LoadIdentity(identityPath); err == nil && id != nil {
		return id.URL
	}
	return ""
}

func (a *app) cmdOpen(ctx context.Context, args []string) error {
	me := findCommand(commands, "open")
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
	url := dashboardURL(statePath, identity)
	if url == "" {
		return notSetUp()
	}
	a.openDashboard(url)
	return nil
}

// openDashboard shows the dashboard in the browser, and always prints its address: on a
// computer with no screen, the address is the useful part.
func (a *app) openDashboard(url string) bool {
	if err := a.openBrowser(url); err != nil {
		a.out.Warn("No browser could be opened from here. Open this address on a device that has one:")
		a.out.Detail("%s", url)
		return false
	}
	a.out.Success("Opened %s in your browser", url)
	return true
}
