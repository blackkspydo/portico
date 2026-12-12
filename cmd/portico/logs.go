package main

import (
	"context"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/ui"
)

// --- Writing the agent's log ---------------------------------------------------------

const (
	stampLayout = "2006-01-02 15:04:05"
	maxAgentLog = 2 << 20
)

// agentLog is the file the background agent writes what it does to: one line per event,
// each starting with the time. When it grows past maxAgentLog the old file is kept once,
// with ".1" after its name.
type agentLog struct {
	mu   sync.Mutex
	path string
	file *os.File
	size int64
	now  func() time.Time
}

func openAgentLog(path string, now func() time.Time) (*agentLog, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, err
	}
	log := &agentLog{path: path, now: now}
	if err := log.open(); err != nil {
		return nil, err
	}
	return log, nil
}

func (l *agentLog) open() error {
	file, err := os.OpenFile(l.path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600)
	if err != nil {
		return err
	}
	info, err := file.Stat()
	if err != nil {
		file.Close()
		return err
	}
	l.file, l.size = file, info.Size()
	return nil
}

func (l *agentLog) Printf(format string, args ...any) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.file == nil {
		return
	}
	if l.size > maxAgentLog {
		l.file.Close()
		l.file = nil
		os.Rename(l.path, l.path+".1")
		if l.open() != nil {
			return
		}
	}
	text := strings.Join(strings.Fields(fmt.Sprintf(format, args...)), " ")
	n, _ := fmt.Fprintf(l.file, "%s  %s\n", l.now().Format(stampLayout), text)
	l.size += int64(n)
}

func (l *agentLog) Close() {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.file != nil {
		l.file.Close()
		l.file = nil
	}
}

// cutStamp splits a line of the agent's log into its time and its text.
func cutStamp(line string) (stamp, text string, ok bool) {
	line = strings.TrimRight(line, "\r")
	if len(line) < len(stampLayout)+2 || line[len(stampLayout):len(stampLayout)+2] != "  " {
		return "", "", false
	}
	if _, err := time.Parse(stampLayout, line[:len(stampLayout)]); err != nil {
		return "", "", false
	}
	return line[:len(stampLayout)], line[len(stampLayout)+2:], true
}

// --- Reading the logs ----------------------------------------------------------------

// logSource is one log file `portico logs` shows.
type logSource struct {
	// label is a short name, put before each line when following.
	label string
	title string
	path  string
	// empty is what to say when there is nothing in it yet.
	empty string
}

func logSources(identityPath string) []logSource {
	return []logSource{
		{
			label: "agent", title: "What Portico's agent has been doing", path: agentLogPath(identityPath),
			empty: "Nothing yet. The agent writes here when it runs in the background: " + ui.Cmd("portico up --background"),
		},
		{
			label: "cloudflared", title: "What cloudflared has been doing", path: filepath.Join(agent.TunnelFilesFor(identityPath).Dir, "cloudflared.log"),
			empty: "Nothing yet. cloudflared writes here once this computer has connected.",
		},
	}
}

func (a *app) cmdLogs(ctx context.Context, args []string) error {
	me := findCommand(commands, "logs")
	fs := newFlags(me)
	follow := fs.Bool("f", false, "keep showing new lines as they are written, until you press Ctrl-C")
	fs.BoolVar(follow, "follow", false, "the same as -f")
	lines := fs.Int("n", 20, "how many of the last `lines` of each log to show (default: 20)")
	identityPath := identityFlag(fs)
	if _, err := a.parse(me, fs, args, 0); err != nil {
		return helpOK(err)
	}
	if *lines < 0 {
		return usageProblem(me.path, "The option -n cannot be less than 0.")
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	p := a.out
	sources := logSources(path)
	offsets := make([]int64, len(sources))
	for i, source := range sources {
		if i > 0 {
			p.Blank()
		}
		p.Title("%s", source.title)
		p.Line("%s", ui.Dim(source.path))
		tail, size, err := tailFile(source.path, *lines)
		offsets[i] = size
		switch {
		case os.IsNotExist(err) || err == nil && size == 0:
			p.Detail("%s", source.empty)
		case err != nil:
			p.Warn("This log could not be read: %v", err)
		default:
			for _, line := range tail {
				p.Detail("%s", clean(line))
			}
		}
	}
	if !*follow {
		return nil
	}
	p.Blank()
	p.Line("Showing new lines as they are written. Press Ctrl-C to stop.")
	return a.followLogs(ctx, sources, offsets)
}

// tailFile returns the last n lines of a file and its size. Only the end of a large file
// is read.
func tailFile(path string, n int) ([]string, int64, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, 0, err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return nil, 0, err
	}
	const window = 256 << 10
	start := int64(0)
	if info.Size() > window {
		start = info.Size() - window
	}
	raw := make([]byte, info.Size()-start)
	if _, err := file.ReadAt(raw, start); err != nil && err != io.EOF {
		return nil, 0, err
	}
	all := strings.Split(strings.TrimRight(string(raw), "\n"), "\n")
	if start > 0 && len(all) > 1 {
		all = all[1:] // the first line is most likely cut in half
	}
	if len(all) == 1 && all[0] == "" {
		all = nil
	}
	if len(all) > n {
		all = all[len(all)-n:]
	}
	return all, info.Size(), nil
}

// followLogs prints what is added to the files until ctx ends. A file that shrinks has
// been started afresh, and is read from its beginning again.
func (a *app) followLogs(ctx context.Context, sources []logSource, offsets []int64) error {
	widest := 0
	for _, source := range sources {
		if len(source.label) > widest {
			widest = len(source.label)
		}
	}
	partial := make([]string, len(sources))
	for {
		for i, source := range sources {
			info, err := os.Stat(source.path)
			if err != nil {
				offsets[i] = 0
				continue
			}
			if info.Size() < offsets[i] {
				offsets[i], partial[i] = 0, ""
			}
			if info.Size() == offsets[i] {
				continue
			}
			file, err := os.Open(source.path)
			if err != nil {
				continue
			}
			raw := make([]byte, info.Size()-offsets[i])
			n, _ := file.ReadAt(raw, offsets[i])
			file.Close()
			offsets[i] += int64(n)
			text := partial[i] + string(raw[:n])
			complete := strings.Split(text, "\n")
			partial[i] = complete[len(complete)-1]
			for _, line := range complete[:len(complete)-1] {
				a.out.Line("%s  %s", ui.Dim(fmt.Sprintf("%-*s |", widest, source.label)), clean(line))
			}
		}
		if a.sleep(ctx, 400*time.Millisecond) != nil {
			return nil
		}
	}
}

// clean makes a line from a log safe to show: whatever wrote it does not get to move the
// cursor or recolour the terminal.
func clean(line string) string {
	return strings.Map(func(r rune) rune {
		if r == '\t' {
			return ' '
		}
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, line)
}
