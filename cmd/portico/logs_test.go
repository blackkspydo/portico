package main

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
)

func writeFile(t *testing.T, path, text string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(text), 0o600); err != nil {
		t.Fatal(err)
	}
}

func (h *harness) logPaths() (agentLog, cloudflaredLog string) {
	sources := logSources(h.identityPath())
	return sources[0].path, sources[1].path
}

func TestLogsBeforeAnythingHasRun(t *testing.T) {
	h := newHarness(t, "", false)
	if code := h.run("logs"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	agentPath, cloudflaredPath := h.logPaths()
	same(t, h.out.String(), `What Portico's agent has been doing
`+agentPath+`
  Nothing yet. The agent writes here when it runs in the background: `+"`portico up --background`"+`

What cloudflared has been doing
`+cloudflaredPath+`
  Nothing yet. cloudflared writes here once this computer has connected.
`)
	if agentPath != agentLogPath(h.identityPath()) || filepath.Dir(cloudflaredPath) != agent.TunnelFilesFor(h.identityPath()).Dir {
		t.Fatalf("logs are read from %s and %s, which is not where they are written", agentPath, cloudflaredPath)
	}
}

func TestLogsShowsTheLastLines(t *testing.T) {
	h := newHarness(t, "", false)
	agentPath, cloudflaredPath := h.logPaths()
	var lines strings.Builder
	for i := 1; i <= 30; i++ {
		fmt.Fprintf(&lines, "2026-12-13 14:%02d:00  Line %d\n", i, i)
	}
	writeFile(t, agentPath, lines.String())
	// cloudflared decides what goes in its own log. It does not get to move the cursor.
	writeFile(t, cloudflaredPath, "2026-12-13T08:17:11Z INF Registered tunnel connection\tconnIndex=0\n\x1b[2J\x1b[31mred\x07\n")
	if code := h.run("logs", "-n", "3"); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	same(t, h.out.String(), `What Portico's agent has been doing
`+agentPath+`
  2026-12-13 14:28:00  Line 28
  2026-12-13 14:29:00  Line 29
  2026-12-13 14:30:00  Line 30

What cloudflared has been doing
`+cloudflaredPath+`
  2026-12-13T08:17:11Z INF Registered tunnel connection connIndex=0
  [2J[31mred
`)

	// Twenty lines by default.
	h.out.buf.Reset()
	h.run("logs")
	if out := h.out.String(); strings.Contains(out, "  Line 10\n") || !strings.Contains(out, "  Line 11\n") {
		t.Fatalf("expected the last twenty lines:\n%s", out)
	}

	h.out.buf.Reset()
	if code := h.run("logs", "-n", "-1"); code != 2 {
		t.Fatalf("exit %d, want 2", code)
	}
	contains(t, h.errs.String(), "Error: The option -n cannot be less than 0.\n")
}

func TestLogsOfAnotherIdentity(t *testing.T) {
	h := newHarness(t, "", false)
	identity := filepath.Join(h.home, "elsewhere", "second.json")
	writeFile(t, filepath.Join(h.home, "elsewhere", "second.agent.log"), "2026-12-13 09:00:00  Connected as \"second\"\n")
	if code := h.run("logs", "--identity", identity); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	contains(t, h.out.String(), "  2026-12-13 09:00:00  Connected as \"second\"\n")
}

func TestLogsFollow(t *testing.T) {
	h := newHarness(t, "", false)
	agentPath, cloudflaredPath := h.logPaths()
	writeFile(t, agentPath, "2026-12-13 14:00:00  Started\n")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	// Each time the command waits for more, something more is written.
	round := 0
	h.sleep = func(ctx context.Context, _ time.Duration) error {
		round++
		switch round {
		case 1:
			appendTo(t, agentPath, "2026-12-13 14:00:05  Connected as \"pi\"\n2026-12-13 14:00:06  Half a")
		case 2:
			appendTo(t, agentPath, " line\n")
			writeFile(t, cloudflaredPath, "INF Registered tunnel connection\n")
		case 3:
			// The log was started afresh.
			writeFile(t, agentPath, "2026-12-13 15:00:00  New file\n")
		case 4:
			cancel()
		}
		return ctx.Err()
	}
	if code := h.app.main(ctx, []string{"logs", "-f", "-n", "5"}); code != 0 {
		t.Fatalf("exit %d: %s", code, h.errs.String())
	}
	_, after, found := strings.Cut(h.out.String(), "\nShowing new lines as they are written. Press Ctrl-C to stop.\n")
	if !found {
		t.Fatalf("no notice that new lines are being shown:\n%s", h.out.String())
	}
	same(t, after, `agent       |  2026-12-13 14:00:05  Connected as "pi"
agent       |  2026-12-13 14:00:06  Half a line
cloudflared |  INF Registered tunnel connection
agent       |  2026-12-13 15:00:00  New file
`)
}

func appendTo(t *testing.T, path, text string) {
	t.Helper()
	file, err := os.OpenFile(path, os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	if _, err := file.WriteString(text); err != nil {
		t.Fatal(err)
	}
}

func TestTailOfALargeFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "big.log")
	var text strings.Builder
	for i := 0; text.Len() < 600<<10; i++ {
		fmt.Fprintf(&text, "line %d %s\n", i, strings.Repeat("x", 90))
	}
	writeFile(t, path, text.String())
	all := strings.Split(strings.TrimRight(text.String(), "\n"), "\n")
	lines, size, err := tailFile(path, 4)
	if err != nil || size != int64(text.Len()) {
		t.Fatalf("size %d, err %v", size, err)
	}
	if strings.Join(lines, "\n") != strings.Join(all[len(all)-4:], "\n") {
		t.Fatalf("got %q", lines)
	}
	// Asking for more than the part that is read gives whole lines only.
	lines, _, _ = tailFile(path, 1<<20)
	if len(lines) == 0 || !strings.HasPrefix(lines[0], "line ") || !strings.HasSuffix(lines[0], strings.Repeat("x", 90)) {
		t.Fatalf("first line is cut: %q", lines[0])
	}
	if _, _, err := tailFile(filepath.Join(t.TempDir(), "none.log"), 5); !os.IsNotExist(err) {
		t.Fatalf("err %v", err)
	}
}

func TestCutStamp(t *testing.T) {
	stamp, text, ok := cutStamp("2026-12-13 14:02:11  Connected as \"pi\"\r")
	if !ok || stamp != "2026-12-13 14:02:11" || text != `Connected as "pi"` {
		t.Fatalf("%q %q %v", stamp, text, ok)
	}
	for _, line := range []string{"", "Connected", "2026-12-13 14:02:11 one space", "not-a-date-at-all!!  text"} {
		if _, _, ok := cutStamp(line); ok {
			t.Errorf("%q was read as a stamped line", line)
		}
	}
}
