package service

import (
	"context"
	"regexp"
	"strings"
	"time"
)

// TaskName is the name Windows knows the service by, in Task Scheduler.
const TaskName = "Portico Agent"

// TaskCommand is the command line a scheduled task runs, quoted the way Windows reads it.
func TaskCommand(cfg Config) string {
	parts := []string{windowsQuote(cfg.Binary)}
	for _, arg := range cfg.Args {
		parts = append(parts, windowsQuote(arg))
	}
	return strings.Join(parts, " ")
}

func windowsQuote(s string) string {
	if s != "" && !strings.ContainsAny(s, " \t\"") {
		return s
	}
	return `"` + strings.ReplaceAll(s, `"`, `\"`) + `"`
}

// TaskCreateArgs are the arguments for schtasks that create a task which starts the agent
// whenever this person logs on, with their own rights and no more.
func TaskCreateArgs(cfg Config) []string {
	return []string{"/Create", "/TN", TaskName, "/TR", TaskCommand(cfg), "/SC", "ONLOGON", "/RL", "LIMITED", "/F"}
}

type scheduledTask struct {
	sys System
	cfg Config
}

func (t *scheduledTask) Kind() string { return "scheduled task" }

func (t *scheduledTask) Install(ctx context.Context) (Result, error) {
	// A running copy keeps running through a "/Create /F", with its old options.
	t.sys.Run(ctx, "schtasks", "/End", "/TN", TaskName)
	if out, err := t.sys.Run(ctx, "schtasks", TaskCreateArgs(t.cfg)...); err != nil {
		return Result{}, &ManualError{
			Reason: "Windows would not create the scheduled task that starts Portico when you log on.",
			Steps: []string{
				"Creating a task that runs at logon can need an administrator. Open a terminal with \"Run as administrator\" and run this command again.",
				"Or do it by hand: press Windows+R, type shell:startup, press Enter, and create a shortcut in that folder to:",
			},
			Commands: []string{TaskCommand(t.cfg)},
			Output:   out,
		}
	}
	if out, err := t.sys.Run(ctx, "schtasks", "/Run", "/TN", TaskName); err != nil {
		return Result{}, &ManualError{
			Reason:   "The scheduled task was created, but Windows would not start it now.",
			Steps:    []string{"It will start the next time you log on. To connect this computer until then, leave this running in a terminal:"},
			Commands: []string{"portico up"},
			Output:   out,
		}
	}
	return Result{Notes: []string{"It starts each time you log on to Windows."}}, nil
}

func (t *scheduledTask) Uninstall(ctx context.Context) error {
	if _, err := t.sys.Run(ctx, "schtasks", "/Query", "/TN", TaskName); err != nil {
		return ErrNotInstalled
	}
	t.sys.Run(ctx, "schtasks", "/End", "/TN", TaskName)
	if out, err := t.sys.Run(ctx, "schtasks", "/Delete", "/TN", TaskName, "/F"); err != nil {
		return &ManualError{
			Reason:   "Windows would not remove the scheduled task.",
			Steps:    []string{"Open Task Scheduler, find \"" + TaskName + "\" and delete it. Or run this in a terminal opened with \"Run as administrator\":"},
			Commands: []string{`schtasks /Delete /TN "` + TaskName + `" /F`},
			Output:   out,
		}
	}
	return nil
}

var (
	taskStatus  = regexp.MustCompile(`(?mi)^Status:\s*(.+?)\s*$`)
	taskLastRun = regexp.MustCompile(`(?mi)^Last Run Time:\s*(.+?)\s*$`)
)

func (t *scheduledTask) Status(ctx context.Context) (Status, error) {
	status := Status{Kind: t.Kind()}
	out, err := t.sys.Run(ctx, "schtasks", "/Query", "/TN", TaskName, "/FO", "LIST", "/V")
	if err != nil {
		return status, nil
	}
	status.Installed = true
	// These labels are in English only on an English Windows. On others the task is
	// still reported as installed, just without saying whether it is running.
	match := taskStatus.FindStringSubmatch(out)
	if match == nil {
		status.Detail = "Windows did not say whether it is running"
		return status, nil
	}
	status.Running = strings.EqualFold(match[1], "Running")
	if status.Running {
		if run := taskLastRun.FindStringSubmatch(out); run != nil {
			for _, layout := range []string{"1/2/2006 3:04:05 PM", "2/1/2006 15:04:05", "2006-01-02 15:04:05"} {
				if started, err := time.ParseInLocation(layout, run[1], time.Local); err == nil {
					status.Since = started
					break
				}
			}
		}
	} else {
		status.Detail = "it is set up and starts when you next log on"
	}
	return status, nil
}
