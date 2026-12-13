package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/selfupdate"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

const releasesURL = selfupdate.DefaultBase + "/releases"

// cmdUpdate replaces this program with a newer release.
func (a *app) cmdUpdate(ctx context.Context, args []string) error {
	me := findCommand(commands, "update")
	fs := newFlags(me)
	checkOnly := fs.Bool("check", false, "only say whether a newer version exists; change nothing")
	wanted := fs.String("version", "", "install this `version` instead of the newest, such as 0.1.1")
	yes := fs.Bool("yes", false, "do not ask before replacing a portico that was built from source")
	noDashboard := fs.Bool("no-dashboard", false, "leave the dashboard as it is, even if it is older than the command")
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	p := a.out
	updater := a.updater()

	tag := ""
	if *wanted != "" {
		if _, ok := selfupdate.Compare(*wanted, *wanted); !ok {
			return usageProblem(me.path, "%q is not a version. Versions look like 0.1.1.", *wanted)
		}
		tag = "v" + strings.TrimPrefix(*wanted, "v")
	} else {
		looking := p.Step("Looking for the newest version")
		latest, err := updater.Latest(ctx)
		looking.Stop()
		if err != nil {
			if ctx.Err() != nil {
				return ctx.Err()
			}
			return &ui.Problem{
				What:  "Portico could not find out which version is the newest.",
				Fix:   "Check that this computer can reach github.com, then run this again. The releases are listed at\n" + releasesURL,
				Cause: err,
			}
		}
		tag = latest
	}
	target := strings.TrimPrefix(tag, "v")

	order, comparable := selfupdate.Compare(version, target)
	switch {
	case comparable && order == 0:
		if *wanted != "" {
			p.Success("This is already Portico %s", version)
		} else {
			p.Success("Portico %s is the newest version", version)
		}
		return a.dashboardAfterUpdate(ctx, "", *checkOnly || *noDashboard)
	case comparable && order > 0 && *wanted == "":
		p.Success("Portico %s is newer than the newest release, %s", version, target)
		return a.dashboardAfterUpdate(ctx, "", *checkOnly || *noDashboard)
	}
	if *checkOnly {
		if comparable {
			p.Line("Portico %s is available. This computer has %s.", target, version)
		} else {
			p.Line("The newest release is Portico %s. This portico was built from source, so it has no version to compare.", target)
		}
		p.Next(ui.Suggestion{Command: "portico update", Why: "Install " + target})
		return nil
	}
	if !comparable && !*yes {
		p.Line("This portico was built from source rather than installed from a release.")
		ok, err := a.ask.Confirm(ctx, fmt.Sprintf("Replace it with the release %s?", target), false)
		switch {
		case errors.Is(err, ui.ErrNotInteractive):
			return &ui.Problem{
				What: "This portico was built from source, and there is no terminal here to ask whether to replace it with a release.",
				Fix:  "To replace it, run this again with --yes.",
				Run:  []string{"portico update --yes"},
			}
		case err != nil:
			return err
		case !ok:
			p.Line("Nothing was changed.")
			return nil
		}
	}

	exe, err := a.executable()
	if err != nil {
		return err
	}
	// Replace the real file, so a link to portico keeps pointing at it.
	path, err := selfupdate.Target(exe)
	if err != nil {
		return fmt.Errorf("finding where portico is installed: %w", err)
	}
	dir := filepath.Dir(path)

	step := p.Wait("Downloading Portico %s", target)
	var mu sync.Mutex
	shown := -1
	updater.Progress = func(done, total int64) {
		if total <= 0 {
			return
		}
		percent := int(done * 100 / total)
		mu.Lock()
		defer mu.Unlock()
		if p.Fancy() && percent != shown {
			shown = percent
			step.Update("Downloading Portico %s (%d%%)", target, percent)
		}
	}
	fresh, err := updater.Download(ctx, tag, dir)
	if err != nil {
		step.Fail("Downloading Portico %s", target)
		return updateProblem(err, dir, target)
	}
	if err := selfupdate.Replace(path, fresh, updater.GOOS); err != nil {
		os.Remove(fresh)
		step.Fail("Putting Portico %s in place", target)
		return updateProblem(err, dir, target)
	}
	step.Done("Downloaded Portico %s and checked it against the release's checksum", target)
	if comparable {
		p.Success("Portico is now %s (it was %s)", target, version)
	} else {
		p.Success("Portico is now %s", target)
	}
	p.Detail("Installed at %s", path)

	// The program is new, but a background connection may still be running the old one.
	// It is not restarted here: the options it was started with are not known.
	if status, ok := a.backgroundStatus(ctx); ok && status.Installed {
		why := "Restart the background connection, which still runs the old version"
		if !status.Running {
			why = "Start the background connection, on the new version"
		}
		p.Next(ui.Suggestion{Command: "portico up --background", Why: why})
	} else if identity, err := resolveIdentity(""); err == nil {
		if id, err := agent.LoadIdentity(identity); err == nil && id != nil && id.MachineID != "" {
			p.Note("If %s is running in another window, stop it with Ctrl-C and start it again to use the new version.", ui.Cmd("portico up"))
		}
	}
	return a.dashboardAfterUpdate(ctx, path, *noDashboard)
}

// dashboardAfterUpdate brings the dashboard up to date with the command, on the
// computer that set Portico up. The dashboard's code is inside the command, so a new
// command usually means a new dashboard to publish.
//
// fresh is the program that was just installed, or empty when this one is already the
// newest. Publishing is left to `portico init`, which knows whether there is anything
// to do, says what it will change, and asks first.
func (a *app) dashboardAfterUpdate(ctx context.Context, fresh string, skip bool) error {
	statePath, err := (&commonFlags{name: "portico"}).resolveState()
	if err != nil {
		return nil
	}
	state, err := setup.LoadState(statePath)
	if err != nil || state == nil || state.Hostname == "" {
		return nil
	}
	p := a.out
	// This program can tell for itself. A freshly installed one has to be asked.
	if fresh == "" && state.DashboardHash == bundle.Hash() {
		return nil
	}
	later := ui.Suggestion{Command: "portico init", Why: "Update the dashboard at " + state.Hostname + " to match"}
	switch {
	case skip:
		if fresh != "" || state.DashboardHash != bundle.Hash() {
			p.Next(later)
		}
		return nil
	case !a.ask.Interactive():
		// Publishing needs a login in the browser and an answer to a question.
		p.Blank()
		p.Note("The dashboard was not updated, because there is no terminal here to ask on.")
		p.Next(later)
		return nil
	}
	p.Blank()
	if fresh == "" {
		p.Line("Your dashboard is older than this portico.")
		return a.cmdInit(ctx, nil)
	}
	p.Line("Checking whether your dashboard needs updating too.")
	if err := a.runPortico(ctx, fresh, "init"); err != nil {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		// The command itself is updated, and init has said what went wrong.
		p.Blank()
		p.Warn("The dashboard was not updated.")
		p.Next(later)
		return errShown
	}
	return nil
}

// updateProblem says what went wrong with an update in terms of what to do about it.
func updateProblem(err error, dir, target string) error {
	byHand := "Or download it yourself from\n" + releasesURL
	switch {
	case errors.Is(err, context.Canceled), errors.Is(err, context.DeadlineExceeded):
		return err
	case errors.Is(err, os.ErrPermission):
		problem := &ui.Problem{
			What:  fmt.Sprintf("Portico is installed in %s, which you are not allowed to change. Nothing was changed.", dir),
			Fix:   "Run the update as an administrator.",
			Cause: err,
		}
		if runtime.GOOS == "windows" {
			problem.Fix = "Open a terminal as an administrator and run this again."
		} else {
			problem.Run = []string{"sudo portico update"}
		}
		return problem
	case errors.Is(err, selfupdate.ErrChecksum):
		return &ui.Problem{
			What:  "The download did not match the checksum published with the release, so it was thrown away. Nothing was changed.",
			Fix:   "Run this again. If it keeps happening, something between this computer and GitHub is altering the download.",
			Cause: err,
		}
	case errors.Is(err, selfupdate.ErrNoBuild):
		return &ui.Problem{
			What:  "Portico's releases have no download for this kind of computer.",
			Fix:   "Build it from source instead: https://portico.blackkspydo.com/docs/getting-started",
			Cause: err,
		}
	case errors.Is(err, selfupdate.ErrNoRelease):
		return &ui.Problem{
			What:  fmt.Sprintf("There is no Portico %s to download for this computer.", target),
			Fix:   "The versions that exist are listed at\n" + releasesURL,
			Cause: err,
		}
	}
	return &ui.Problem{
		What:  "Portico " + target + " could not be downloaded. Nothing was changed.",
		Fix:   "Check that this computer can reach github.com, then run this again. " + byHand,
		Cause: err,
	}
}
