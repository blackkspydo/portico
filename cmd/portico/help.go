package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"sort"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/blackkspydo/portico/internal/ui"
)

// command is one thing portico can be asked to do, with what help says about it.
type command struct {
	name string
	// path is the whole command as typed, such as "portico agent pair".
	path string
	// args names what follows the command besides options, such as "<dashboard address>".
	args string
	// summary is one line, shown in the list of commands.
	summary string
	// detail is the fuller explanation shown by `portico help <command>`.
	detail string
	// example is one realistic way to use it, and exampleNote what that does.
	example     string
	exampleNote string
	group       string
	run         func(a *app, ctx context.Context, args []string) error
	sub         []*command
}

const tagline = "Portico gives the web services on your own machines private addresses you can open from anywhere."

// The groups, in the order help lists them.
const (
	groupStart    = "Get started"
	groupDaily    = "Day to day"
	groupOther    = "Other"
	groupAdvanced = "Advanced"
)

var (
	commands      []*command
	agentCommands []*command
)

// Filled in here rather than where they are declared: the help command reads the table
// that lists it.
func init() {
	agentCommands = []*command{
		{
			name: "pair", summary: "Same as join, with the address given as --url",
			detail:  "Adds this machine to your dashboard. It asks for the pairing code the dashboard shows under \"Add a machine\", then waits for you to approve the machine there.",
			example: "portico agent pair --url https://portico.example.com",
			run:     (*app).cmdAgentPair,
		},
		{
			name: "run", summary: "Same as up, always in this window",
			detail:  "Connects this machine and keeps it connected until you press Ctrl-C.",
			example: "portico agent run",
			run:     (*app).cmdAgentRun,
		},
		{
			name: "status", summary: "Ask the dashboard whether this machine is approved",
			detail:  "Shows the dashboard this machine belongs to, its name and fingerprint, and whether it has been approved.",
			example: "portico agent status",
			run:     (*app).cmdAgentStatus,
		},
		{
			name: "forget", summary: "Delete this machine's key from this computer",
			detail:  "Deletes this machine's key and tunnel files from this computer, so it can be paired afresh. The machine stays on the dashboard's list until you remove it there.",
			example: "portico agent forget",
			run:     (*app).cmdAgentForget,
		},
	}
	commands = []*command{
		{
			name: "init", group: groupStart,
			summary: "Set up Portico in your Cloudflare account, or update it",
			detail: "Logs in to Cloudflare in your browser, lets you pick a domain, and puts a private dashboard at portico.<your domain>. " +
				"It shows what it will create and asks before changing anything. Run it again after updating portico to update the dashboard; when the dashboard is already up to date it says so, without logging in.\n\n" +
				"On a computer without a browser, set PORTICO_CF_API_TOKEN to a Cloudflare API token and pass --email.",
			example: "portico init", exampleNote: "Asks which domain to use, then sets everything up.",
			run: (*app).cmdInit,
		},
		{
			name: "join", args: "<dashboard address>", group: groupStart,
			summary: "Add this computer to a dashboard that already exists",
			detail: "Pairs this computer with your dashboard so the services on it can be reached. " +
				"In the dashboard choose \"Add a machine\" to get a pairing code; this command asks for it, shows a fingerprint to compare, and waits for you to approve the machine.",
			example: "portico join https://portico.example.com",
			run:     (*app).cmdJoin,
		},
		{
			name: "up", group: groupDaily,
			summary: "Connect this computer, in this window or in the background",
			detail: "Connects this computer to Cloudflare so the services you switched on in the dashboard can be reached. " +
				"On its own it runs in this window until you press Ctrl-C. With --background it keeps running after you close the window and starts again when the computer does.",
			example: "portico up --background", exampleNote: "Keeps this computer connected from now on.",
			run: (*app).cmdUp,
		},
		{
			name: "down", group: groupDaily,
			summary: "Stop connecting this computer in the background",
			detail:  "Stops the background connection that `portico up --background` started and removes it, so it does not start again. Your dashboard and this machine's pairing are left alone.",
			example: "portico down",
			run:     (*app).cmdDown,
		},
		{
			name: "status", group: groupDaily,
			summary: "Show how this computer is set up and whether it is connected",
			detail:  "One screen: the dashboard this computer set up or belongs to, whether it is an approved machine, whether it is connected in the background, and anything that needs fixing.",
			example: "portico status",
			run:     (*app).cmdStatus,
		},
		{
			name: "open", group: groupDaily,
			summary: "Open your dashboard in the browser",
			detail:  "Opens your dashboard in the default browser and prints its address. The dashboard is where you turn services on, add machines and add devices.",
			example: "portico open",
			run:     (*app).cmdOpen,
		},
		{
			name: "logs", group: groupDaily,
			summary: "Show what the background connection has been doing",
			detail:  "Shows the last lines of the agent's log and of cloudflared's own log. With -f it keeps showing new lines until you press Ctrl-C.",
			example: "portico logs -f", exampleNote: "Watches both logs as they grow.",
			run: (*app).cmdLogs,
		},
		{
			name: "doctor", group: groupDaily,
			summary: "Check this computer for problems and say how to fix them",
			detail:  "Runs through what Portico needs: its files, the clock, the dashboard, cloudflared, a way out to Cloudflare's network, and the background service. Each check passes or fails, and each failure comes with a fix.",
			example: "portico doctor",
			run:     (*app).cmdDoctor,
		},
		{
			name: "update", group: groupDaily,
			summary: "Replace this portico with the newest version",
			detail: "Downloads the newest release for this computer from Portico's GitHub releases, checks it against the release's checksum, and puts it where this portico is installed. " +
				"On the computer that set Portico up, it then updates your dashboard too, if it is older: it says what will change and asks first, as `portico init` does. " +
				"A background connection keeps running the old version until you start it again with `portico up --background`.\n\n" +
				"With --check it only says whether a newer version exists.",
			example: "portico update", exampleNote: "Installs the newest version, if this is not it.",
			run: (*app).cmdUpdate,
		},
		{
			name: "uninstall", group: groupOther,
			summary: "Remove Portico from your Cloudflare account",
			detail:  "Removes what `portico init` created in your Cloudflare account. The database, with your list of machines, is kept unless you pass --purge-data.",
			example: "portico uninstall --purge-data", exampleNote: "Removes everything, including the database.",
			run: (*app).cmdUninstall,
		},
		{
			name: "version", group: groupOther,
			summary: "Print the version",
			detail:  "Prints the version of this portico program.",
			example: "portico version",
			run:     (*app).cmdVersion,
		},
		{
			name: "help", args: "[command]", group: groupOther,
			summary: "Explain a command",
			detail:  "With no command, lists every command. With one, explains it, lists its options and gives an example.",
			example: "portico help join",
			run:     (*app).cmdHelp,
		},
		{
			name: "agent", args: "<pair|run|status|forget>", group: groupAdvanced,
			summary: "The names the machine commands had before",
			detail:  "These are the earlier names for the machine commands. They still work and always will; `portico join` and `portico up` are the ones to reach for.",
			example: "portico agent status",
			run:     (*app).cmdAgent,
			sub:     agentCommands,
		},
	}
	for _, c := range commands {
		c.path = "portico " + c.name
		for _, sub := range c.sub {
			sub.path = c.path + " " + sub.name
			sub.group = groupAdvanced
		}
	}
}

func findCommand(list []*command, name string) *command {
	for _, c := range list {
		if c.name == name {
			return c
		}
	}
	return nil
}

// unknownCommand explains a command that does not exist, and guesses the one meant.
func unknownCommand(parent string, list []*command, name string) error {
	problem := &ui.Problem{What: fmt.Sprintf("There is no command called %q.", parent+" "+name), Code: 2}
	if strings.HasPrefix(name, "-") {
		problem.What = fmt.Sprintf("%s does not know the option %s.", parent, name)
	}
	var names []string
	for _, c := range list {
		names = append(names, c.name)
	}
	if guess := closest(name, names); guess != "" {
		problem.Fix = "Did you mean this?"
		problem.Run = []string{parent + " " + guess}
	} else {
		problem.Fix = "Run " + ui.Cmd(strings.TrimSpace(parent+" help")) + " to see every command."
	}
	return problem
}

// closest returns the candidate a typo most likely stood for, or nothing when none is
// near enough to be worth suggesting.
func closest(typed string, candidates []string) string {
	typed = strings.ToLower(strings.TrimLeft(typed, "-"))
	if typed == "" {
		return ""
	}
	best, bestDistance := "", 3
	if utf8.RuneCountInString(typed) <= 3 {
		bestDistance = 2
	}
	sort.Strings(candidates)
	for _, candidate := range candidates {
		if strings.HasPrefix(candidate, typed) && len(typed) >= 2 {
			return candidate
		}
		if d := editDistance(typed, candidate); d < bestDistance {
			best, bestDistance = candidate, d
		}
	}
	return best
}

// editDistance counts the single-letter insertions, deletions, swaps and replacements
// that turn a into b.
func editDistance(a, b string) int {
	x, y := []rune(a), []rune(b)
	previous2 := make([]int, len(y)+1)
	previous := make([]int, len(y)+1)
	current := make([]int, len(y)+1)
	for j := range previous {
		previous[j] = j
	}
	for i := 1; i <= len(x); i++ {
		current[0] = i
		for j := 1; j <= len(y); j++ {
			cost := 1
			if x[i-1] == y[j-1] {
				cost = 0
			}
			current[j] = min(previous[j]+1, current[j-1]+1, previous[j-1]+cost)
			if i > 1 && j > 1 && x[i-1] == y[j-2] && x[i-2] == y[j-1] {
				current[j] = min(current[j], previous2[j-2]+1)
			}
		}
		previous2, previous, current = previous, current, previous2
	}
	return previous[len(y)]
}

// --- Options -------------------------------------------------------------------------

// errHelpShown means the person asked for help and got it. It is a success.
var errHelpShown = errors.New("help shown")

// newFlags starts a command's options. The flag package's own messages are switched off:
// parse words them for people instead.
func newFlags(c *command) *flag.FlagSet {
	fs := flag.NewFlagSet(c.path, flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	fs.Usage = func() {}
	return fs
}

// parse reads a command's options and returns what else was on the command line. Options
// may come before or after those other words. More words than the command takes is an
// error, so a mistyped option is never silently ignored.
func (a *app) parse(c *command, fs *flag.FlagSet, args []string, positional int) ([]string, error) {
	var words []string
	for {
		if err := fs.Parse(args); err != nil {
			if errors.Is(err, flag.ErrHelp) {
				a.showHelp(c, fs)
				return nil, errHelpShown
			}
			return nil, flagProblem(c, err)
		}
		if fs.NArg() == 0 {
			break
		}
		words = append(words, fs.Arg(0))
		args = fs.Args()[1:]
	}
	if len(words) > positional {
		extra := words[positional]
		if positional == 0 {
			return nil, usageProblem(c.path, "%s does not take %q. Options are written with two dashes, such as --name.", ui.Cmd(c.path), extra)
		}
		return nil, usageProblem(c.path, "%s was given one thing too many: %q.", ui.Cmd(c.path), extra)
	}
	return words, nil
}

// flagProblem rewords the flag package's errors.
func flagProblem(c *command, err error) error {
	text := err.Error()
	switch {
	case strings.HasPrefix(text, "flag provided but not defined: "):
		name := strings.TrimLeft(strings.TrimPrefix(text, "flag provided but not defined: "), "-")
		return usageProblem(c.path, "%s has no option called --%s.", ui.Cmd(c.path), name)
	case strings.HasPrefix(text, "flag needs an argument: "):
		name := strings.TrimLeft(strings.TrimPrefix(text, "flag needs an argument: "), "-")
		return usageProblem(c.path, "The option --%s needs a value after it.", name)
	case strings.HasPrefix(text, "invalid value "), strings.HasPrefix(text, "invalid boolean value "):
		// invalid value "x" for flag -wait: parse error
		if value, rest, ok := strings.Cut(strings.TrimPrefix(strings.TrimPrefix(text, "invalid boolean value "), "invalid value "), " for flag -"); ok {
			name, _, _ := strings.Cut(rest, ":")
			return usageProblem(c.path, "The option --%s cannot be %s.", strings.TrimLeft(name, "-"), value)
		}
	}
	return usageProblem(c.path, "%s", sentence(text))
}

// usageProblem is an error in how a command was typed.
func usageProblem(path, format string, args ...any) *ui.Problem {
	problem := &ui.Problem{What: fmt.Sprintf(format, args...), Code: 2}
	if path != "" {
		problem.Fix = "Run " + ui.Cmd(path+" -h") + " to see how it is used."
	}
	return problem
}

// sentence makes an error's text read as a sentence: a capital first, a full stop last.
func sentence(text string) string {
	text = strings.TrimSpace(text)
	if text == "" {
		return text
	}
	first, size := utf8.DecodeRuneInString(text)
	if unicode.IsLower(first) {
		text = string(unicode.ToUpper(first)) + text[size:]
	}
	if !strings.ContainsRune(".!?:", rune(text[len(text)-1])) {
		text += "."
	}
	return text
}

// --- Help ----------------------------------------------------------------------------

func (a *app) cmdHelp(ctx context.Context, args []string) error {
	me := findCommand(commands, "help")
	words, err := a.parse(me, newFlags(me), args, 2)
	if err != nil {
		return helpOK(err)
	}
	if len(words) == 0 {
		a.showOverview()
		return nil
	}
	target := findCommand(commands, words[0])
	if target == nil {
		return unknownCommand("portico", commands, words[0])
	}
	if len(words) == 2 {
		sub := findCommand(target.sub, words[1])
		if sub == nil {
			return unknownCommand(target.path, target.sub, words[1])
		}
		target = sub
	}
	// Each command knows its own options, so it is asked to describe itself.
	err = target.run(a, ctx, []string{"-h"})
	if errors.Is(err, errHelpShown) {
		return nil
	}
	return err
}

func (a *app) cmdVersion(ctx context.Context, args []string) error {
	me := findCommand(commands, "version")
	if _, err := a.parse(me, newFlags(me), args, 0); err != nil {
		return helpOK(err)
	}
	// Only the version, so scripts can read it.
	a.out.Line("%s", version)
	return nil
}

// helpOK turns "help was shown" into success.
func helpOK(err error) error {
	if errors.Is(err, errHelpShown) {
		return nil
	}
	return err
}

// showOverview lists every command.
func (a *app) showOverview() {
	p := a.out
	p.Line("%s", tagline)
	p.Blank()
	p.Line("%s portico <command> [options]", ui.Strong("Usage:"))
	notes := map[string]string{
		groupAdvanced: " (earlier names for join and up; they still work)",
	}
	for _, group := range []string{groupStart, groupDaily, groupOther, groupAdvanced} {
		p.Blank()
		p.Line("%s%s", ui.Strong(group), notes[group])
		var rows []ui.Row
		for _, c := range commands {
			if c.group != group {
				continue
			}
			if len(c.sub) == 0 {
				rows = append(rows, ui.Row{Label: c.name, Value: c.summary})
			}
			for _, sub := range c.sub {
				rows = append(rows, ui.Row{Label: c.name + " " + sub.name, Value: sub.summary})
			}
		}
		p.Rows(rows...)
	}
	p.Blank()
	p.Line("Run %s for a command's options and an example.", ui.Cmd("portico help <command>"))
}

// showHelp explains one command.
func (a *app) showHelp(c *command, fs *flag.FlagSet) {
	p := a.out
	p.Line("%s.", c.summary)
	p.Blank()
	usage := c.path
	if c.args != "" {
		usage += " " + c.args
	}
	type option struct{ form, about string }
	var options []option
	fs.VisitAll(func(f *flag.Flag) {
		if strings.HasPrefix(f.Usage, hiddenOption) {
			return
		}
		placeholder, about := flag.UnquoteUsage(f)
		form := "--" + f.Name
		if len(f.Name) == 1 {
			form = "-" + f.Name
		}
		if placeholder != "" {
			form += " <" + placeholder + ">"
		}
		options = append(options, option{form, about})
	})
	if len(options) > 0 {
		usage += " [options]"
	}
	p.Line("%s %s", ui.Strong("Usage:"), usage)
	if c.detail != "" {
		for _, paragraph := range strings.Split(c.detail, "\n\n") {
			p.Blank()
			for _, line := range ui.Wrap(paragraph, 88) {
				p.Line("%s", line)
			}
		}
	}
	if c.example != "" {
		p.Blank()
		p.Line("%s", ui.Strong("Example"))
		p.Commands(ui.Suggestion{Command: c.example, Why: c.exampleNote})
	}
	if len(c.sub) > 0 {
		p.Blank()
		p.Line("%s", ui.Strong("Commands"))
		var rows []ui.Row
		for _, sub := range c.sub {
			rows = append(rows, ui.Row{Label: sub.path, Value: sub.summary})
		}
		p.Rows(rows...)
	}
	if len(options) > 0 {
		p.Blank()
		p.Line("%s", ui.Strong("Options"))
		var rows []ui.Row
		for _, o := range options {
			rows = append(rows, ui.Row{Label: o.form, Value: sentenceStart(o.about)})
		}
		p.Rows(rows...)
	}
}

// hiddenOption starts the description of an option that help does not list, because
// only Portico itself uses it.
const hiddenOption = "internal:"

func sentenceStart(text string) string {
	first, size := utf8.DecodeRuneInString(text)
	if unicode.IsLower(first) {
		return string(unicode.ToUpper(first)) + text[size:]
	}
	return text
}
