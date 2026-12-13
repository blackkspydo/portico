package main

import (
	"strings"
	"testing"
)

func TestHelpListsEveryCommand(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("help"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Portico gives the web services on your own machines private addresses you can open from anywhere.

Usage: portico <command> [options]

Get started
  init  Set up Portico in your Cloudflare account, or update it
  join  Add this computer to a dashboard that already exists

Day to day
  up      Connect this computer, in this window or in the background
  down    Stop connecting this computer in the background
  status  Show how this computer is set up and whether it is connected
  open    Open your dashboard in the browser
  logs    Show what the background connection has been doing
  doctor  Check this computer for problems and say how to fix them
  update  Replace this portico with the newest version

Other
  uninstall  Remove Portico from your Cloudflare account
  version    Print the version
  help       Explain a command

Advanced (earlier names for join and up; they still work)
  agent pair    Same as join, with the address given as --url
  agent run     Same as up, always in this window
  agent status  Ask the dashboard whether this machine is approved
  agent forget  Delete this machine's key from this computer

Run `+"`portico help <command>`"+` for a command's options and an example.
`)
	for _, alias := range []string{"--help", "-h"} {
		again := newHarness(t, "", false)
		if again.run(alias); again.out.String() != h.out.String() {
			t.Errorf("portico %s shows something other than portico help", alias)
		}
	}
}

func TestHelpForOneCommand(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("help", "join"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `Add this computer to a dashboard that already exists.

Usage: portico join <dashboard address> [options]

Pairs this computer with your dashboard so the services on it can be reached. In the
dashboard choose "Add a machine" to get a pairing code; this command asks for it, shows
a fingerprint to compare, and waits for you to approve the machine.

Example
  portico join https://portico.example.com

Options
  --background            Once approved, keep this machine connected in the background without asking
  --download-cloudflared  Download cloudflared without asking, if it is missing
  --identity <path>       Path of this machine's identity file (default: in your config directory)
  --name <name>           The name for this machine in the dashboard (default: its hostname)
  --url <address>         Your dashboard's address, such as https://portico.example.com
  --wait <time>           How much time to wait for you to approve the machine, such as 10m; 0 to not wait
`)
}

// Every command explains itself the same way whichever way it is asked, describes
// itself in one line, and gives an example that starts with its own name.
func TestEveryCommandHasHelp(t *testing.T) {
	all := append([]*command{}, commands...)
	for _, c := range commands {
		all = append(all, c.sub...)
	}
	for _, c := range all {
		if c.summary == "" || c.detail == "" || c.example == "" || c.run == nil {
			t.Errorf("%s: a summary, an explanation, an example and something to run are all needed", c.path)
		}
		if strings.HasSuffix(c.summary, ".") || strings.Contains(c.summary, "\n") {
			t.Errorf("%s: the summary is one line with no full stop: %q", c.path, c.summary)
		}
		if !strings.HasPrefix(c.example, c.path) {
			t.Errorf("%s: the example %q is for another command", c.path, c.example)
		}
		words := strings.Fields(strings.TrimPrefix(c.path, "portico "))

		viaHelp := newHarness(t, "", false)
		if code := viaHelp.run(append([]string{"help"}, words...)...); code != 0 {
			t.Errorf("portico help %s: exit %d: %s", strings.Join(words, " "), code, viaHelp.errs.String())
		}
		if c.name == "agent" {
			// `portico agent -h` is the same as `portico agent`, tested on its own.
			continue
		}
		viaFlag := newHarness(t, "", false)
		if code := viaFlag.run(append(words, "-h")...); code != 0 {
			t.Errorf("%s -h: exit %d: %s", c.path, code, viaFlag.errs.String())
		}
		if viaHelp.out.String() != viaFlag.out.String() {
			t.Errorf("%s: `help` and -h disagree", c.path)
		}
		text := viaFlag.out.String()
		if !strings.HasPrefix(text, c.summary+".\n\nUsage: "+c.path) || !strings.Contains(text, "\nExample\n  "+c.example) {
			t.Errorf("%s: help is missing its summary, usage or example:\n%s", c.path, text)
		}
		if strings.Contains(text, "--service") || strings.Contains(text, hiddenOption) {
			t.Errorf("%s: help lists an option that is for Portico's own use:\n%s", c.path, text)
		}
		if viaFlag.agentRuns != 0 || len(viaFlag.opened) != 0 || viaFlag.service.installs != 0 {
			t.Errorf("%s -h did something besides explaining", c.path)
		}
	}
}

func TestAgentWithNoCommandListsThem(t *testing.T) {
	for _, args := range [][]string{{"agent"}, {"agent", "help"}, {"agent", "-h"}} {
		h := newHarness(t, "", false)
		if code := h.run(args...); code != 0 {
			t.Fatalf("%v: exit %d", args, code)
		}
		same(t, h.out.String(), `The names the machine commands had before.

Usage: portico agent <pair|run|status|forget>

These are the earlier names for the machine commands. They still work and always will;
`+"`portico join` and `portico up`"+` are the ones to reach for.

Example
  portico agent status

Commands
  portico agent pair    Same as join, with the address given as --url
  portico agent run     Same as up, always in this window
  portico agent status  Ask the dashboard whether this machine is approved
  portico agent forget  Delete this machine's key from this computer
`)
	}
}

func TestTyposGetASuggestion(t *testing.T) {
	cases := []struct {
		args []string
		want string
	}{
		{[]string{"staus"}, "Error: There is no command called \"portico staus\".\n  Did you mean this?\n    portico status\n"},
		{[]string{"jion", "portico.example.com"}, "Error: There is no command called \"portico jion\".\n  Did you mean this?\n    portico join\n"},
		{[]string{"stat"}, "Error: There is no command called \"portico stat\".\n  Did you mean this?\n    portico status\n"},
		{[]string{"unistall"}, "Error: There is no command called \"portico unistall\".\n  Did you mean this?\n    portico uninstall\n"},
		{[]string{"agent", "pare"}, "Error: There is no command called \"portico agent pare\".\n  Did you mean this?\n    portico agent pair\n"},
		{[]string{"help", "dcotor"}, "Error: There is no command called \"portico dcotor\".\n  Did you mean this?\n    portico doctor\n"},
		{[]string{"frobnicate"}, "Error: There is no command called \"portico frobnicate\".\n  Run `portico help` to see every command.\n"},
		{[]string{"--frobnicate"}, "Error: portico does not know the option --frobnicate.\n  Run `portico help` to see every command.\n"},
	}
	for _, c := range cases {
		h := newHarness(t, "", false)
		if code := h.run(c.args...); code != 2 {
			t.Errorf("%v: exit %d, want 2", c.args, code)
		}
		if h.out.String() != "" {
			t.Errorf("%v: wrote to standard output: %q", c.args, h.out.String())
		}
		same(t, h.errs.String(), c.want)
	}
}

func TestClosest(t *testing.T) {
	names := []string{"init", "join", "up", "down", "status", "open", "logs", "doctor", "uninstall", "version", "help", "agent"}
	for typed, want := range map[string]string{
		"statsu": "status", "doctro": "doctor", "lgos": "logs", "log": "logs", "ver": "version",
		"dwon": "down", "opne": "open", "u": "up", "xyz": "", "": "", "installation": "",
	} {
		if got := closest(typed, append([]string{}, names...)); got != want {
			t.Errorf("closest(%q) = %q, want %q", typed, got, want)
		}
	}
}

func TestMistypedOptionsAreExplained(t *testing.T) {
	cases := []struct {
		args []string
		want string
	}{
		{[]string{"up", "--frobnicate"}, "Error: `portico up` has no option called --frobnicate.\n  Run `portico up -h` to see how it is used.\n"},
		{[]string{"up", "--check-every"}, "Error: The option --check-every needs a value after it.\n  Run `portico up -h` to see how it is used.\n"},
		{[]string{"up", "--check-every", "soon"}, "Error: The option --check-every cannot be \"soon\".\n  Run `portico up -h` to see how it is used.\n"},
		{[]string{"up", "--check-every", "1s"}, "Error: The option --check-every must be at least 5s.\n  Run `portico up -h` to see how it is used.\n"},
		{[]string{"up", "now"}, "Error: `portico up` does not take \"now\". Options are written with two dashes, such as --name.\n  Run `portico up -h` to see how it is used.\n"},
		{[]string{"join", "a.example.com", "b.example.com"}, "Error: `portico join` was given one thing too many: \"b.example.com\".\n  Run `portico join -h` to see how it is used.\n"},
		{[]string{"status", "--name", "Not Valid"}, "Error: The name \"Not Valid\" will not do. Use lowercase letters, digits and dashes.\n"},
		{[]string{"logs", "-n", "-3"}, "Error: The option -n cannot be less than 0.\n  Run `portico logs -h` to see how it is used.\n"},
	}
	for _, c := range cases {
		h := newHarness(t, "", false)
		if code := h.run(c.args...); code != 2 {
			t.Errorf("%v: exit %d, want 2", c.args, code)
		}
		same(t, h.errs.String(), c.want)
		if h.agentRuns != 0 {
			t.Errorf("%v: the agent was started", c.args)
		}
	}
}

func TestOptionsMayFollowTheAddress(t *testing.T) {
	h := newHarness(t, "", false)
	// The name is refused, which shows the option after the address was read.
	if code := h.run("join", "portico.example.com", "--name", "-bad-"); code != 2 {
		t.Fatalf("exit %d", code)
	}
	contains(t, h.errs.String(), `The name "-bad-" will not do.`)
}

func TestVersion(t *testing.T) {
	for _, arg := range []string{"version", "--version", "-v"} {
		h := newHarness(t, "", false)
		if code := h.run(arg); code != 0 || h.out.String() != version+"\n" {
			t.Errorf("portico %s: exit %d, printed %q", arg, code, h.out.String())
		}
	}
}
