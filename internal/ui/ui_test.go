package ui

import (
	"bytes"
	"context"
	"errors"
	"io"
	"strings"
	"sync"
	"testing"
	"time"
)

// safeBuffer is a buffer the spinner's goroutine and the test can both use.
type safeBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *safeBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *safeBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

func want(t *testing.T, got, want string) {
	t.Helper()
	if got != want {
		t.Fatalf("output differs.\n--- got ---\n%s\n--- want ---\n%s", got, want)
	}
}

func TestPlainLines(t *testing.T) {
	var out bytes.Buffer
	p := Plain(&out)
	p.Title("Portico on this computer")
	p.Line("Run %s to begin.", Cmd("portico init"))
	p.Success("Created the %s", Strong("database"))
	p.Note("Nothing to serve yet")
	p.Warn("The clock is 3 minutes off")
	p.Failure("Could not reach the dashboard")
	p.Detail("It belongs to the line above. %s", Dim("Less important."))
	p.Run("portico doctor", "portico up")
	p.Run()
	p.Commands(Suggestion{"portico open", "Open the dashboard"})
	p.Blank()
	want(t, out.String(), `Portico on this computer
Run `+"`portico init`"+` to begin.
✓ Created the database
• Nothing to serve yet
! The clock is 3 minutes off
✗ Could not reach the dashboard
  It belongs to the line above. Less important.
    portico doctor
    portico up
  portico open   Open the dashboard

`)
}

func TestASCIIFallback(t *testing.T) {
	var out bytes.Buffer
	p := NewPrinter(&out, Options{})
	p.Success("Created the database")
	p.Note("Nothing to serve yet")
	p.Failure("Could not reach the dashboard")
	p.Step("Uploading the dashboard").Done("")
	p.Box("Check", "abcd-1234")
	want(t, out.String(), `[ok] Created the database
- Nothing to serve yet
[failed] Could not reach the dashboard
[ok] Uploading the dashboard
+- Check ---+
| abcd-1234 |
+-----------+
`)
	for _, r := range out.String() {
		if r > 126 {
			t.Fatalf("ASCII output contains %q", r)
		}
	}
}

func TestRowsNextAndBox(t *testing.T) {
	var out bytes.Buffer
	p := Plain(&out)
	p.Rows(
		Row{"Dashboard", "https://portico.example.com"},
		Row{"This machine", `"pi", approved`},
		Row{"cloudflared", "2026.12.0"},
	)
	p.Next(
		Suggestion{"portico up --background", "Keep this computer connected"},
		Suggestion{"portico open", "Open the dashboard"},
		Suggestion{"portico status", ""},
	)
	p.Next()
	p.Blank()
	p.Box("Check this fingerprint", "", "  "+Strong("a1b2-c3d4-e5f6-a7b8"), "", "Approve this machine in the dashboard only if it shows the same fingerprint. If it shows another one, reject it.")
	want(t, out.String(), `  Dashboard     https://portico.example.com
  This machine  "pi", approved
  cloudflared   2026.12.0

Next steps
  portico up --background   Keep this computer connected
  portico open              Open the dashboard
  portico status

┌─ Check this fingerprint ────────────────────────────────────────┐
│                                                                 │
│   a1b2-c3d4-e5f6-a7b8                                           │
│                                                                 │
│ Approve this machine in the dashboard only if it shows the same │
│ fingerprint. If it shows another one, reject it.                │
└─────────────────────────────────────────────────────────────────┘
`)
}

func TestBoxFitsANarrowTerminal(t *testing.T) {
	var out bytes.Buffer
	p := NewPrinter(&out, Options{Unicode: true, Width: func() int { return 40 }})
	p.Box("", "Switch on Account API Tokens Write under Sensitive scopes.")
	for _, line := range strings.Split(strings.TrimSpace(out.String()), "\n") {
		if n := visibleLen(line); n > 40 {
			t.Fatalf("line is %d wide on a 40 column terminal: %s", n, line)
		}
	}
}

func TestWrap(t *testing.T) {
	got := Wrap("  one two three four five", 12)
	if strings.Join(got, "|") != "  one two|  three four|  five" {
		t.Fatalf("got %q", got)
	}
	if got := Wrap("short", 12); len(got) != 1 || got[0] != "short" {
		t.Fatalf("got %q", got)
	}
}

func TestProblem(t *testing.T) {
	var out bytes.Buffer
	p := Plain(&out)
	problem := &Problem{
		What:   "This computer is not paired with a dashboard yet.",
		Fix:    "In your dashboard choose \"Add a machine\", then run:",
		Run:    []string{"portico join https://portico.example.com"},
		Detail: "identity file not found",
	}
	p.Problem(problem)
	p.Problem(&Problem{What: "The pairing code was not accepted."})
	want(t, out.String(), `Error: This computer is not paired with a dashboard yet.
  In your dashboard choose "Add a machine", then run:
    portico join https://portico.example.com
  Details: identity file not found
Error: The pairing code was not accepted.
`)
	wrapped := &Problem{What: "Run " + Cmd("portico init") + " first.", Cause: io.ErrUnexpectedEOF}
	if wrapped.Error() != "Run `portico init` first." {
		t.Fatalf("Error() = %q", wrapped.Error())
	}
	if !errors.Is(wrapped, io.ErrUnexpectedEOF) {
		t.Fatal("a Problem hides the error it was made from")
	}
}

func TestPlainSteps(t *testing.T) {
	out := &safeBuffer{}
	p := Plain(out)
	p.Step("Creating the database").Done("Created the database")
	p.Step("Uploading the dashboard").Done("")
	p.Step("Connecting %s", "portico.example.com").Fail("")
	p.Step("Looking for cloudflared").Skip("cloudflared is already installed")
	p.Step("Checking the clock").Warn("The clock is 3 minutes off")
	silent := p.Step("Thinking")
	silent.Stop()
	silent.Done("this must not appear: the step was already over")
	want(t, out.String(), `✓ Created the database
✓ Uploading the dashboard
✗ Connecting portico.example.com
• cloudflared is already installed
! The clock is 3 minutes off
`)
}

func TestPlainWaitSaysItIsStillAlive(t *testing.T) {
	out := &safeBuffer{}
	p := Plain(out)
	clock := time.Date(2026, 12, 13, 12, 0, 0, 0, time.UTC)
	var mu sync.Mutex
	p.now = func() time.Time { mu.Lock(); defer mu.Unlock(); return clock }
	p.heartbeat = 5 * time.Millisecond

	step := p.Wait("Waiting for approval at %s", "https://portico.example.com")
	mu.Lock()
	clock = clock.Add(90 * time.Second)
	mu.Unlock()
	deadline := time.Now().Add(5 * time.Second)
	for !strings.Contains(out.String(), "Still waiting") && time.Now().Before(deadline) {
		time.Sleep(time.Millisecond)
	}
	step.Done("Approved")
	settled := out.String()
	time.Sleep(20 * time.Millisecond)
	if out.String() != settled {
		t.Fatal("the step kept printing after it ended")
	}

	lines := strings.Split(strings.TrimRight(settled, "\n"), "\n")
	if lines[0] != "  Waiting for approval at https://portico.example.com…" {
		t.Fatalf("first line: %q", lines[0])
	}
	if lines[1] != "  Still waiting (1m 30s)…" {
		t.Fatalf("second line: %q", lines[1])
	}
	if last := lines[len(lines)-1]; last != "✓ Approved" {
		t.Fatalf("last line: %q", last)
	}
}

func TestPlainOutputHasNoControlCharacters(t *testing.T) {
	out := &safeBuffer{}
	p := Plain(out)
	p.Title("Title")
	step := p.Wait("Waiting")
	p.Line("A line printed while waiting, with %s", Cmd("a command"))
	step.Done("")
	p.Problem(&Problem{What: "What", Fix: "Fix", Run: []string{"run"}})
	p.Next(Suggestion{"portico up", "why"})
	p.Box("Title", "body")
	for _, r := range out.String() {
		if r < 32 && r != '\n' {
			t.Fatalf("plain output contains control character %q:\n%q", r, out.String())
		}
	}
}

func TestFancyStepsDrawInPlace(t *testing.T) {
	out := &safeBuffer{}
	p := NewPrinter(out, Options{Fancy: true, Unicode: true})
	p.frameRate = time.Hour
	step := p.Step("Creating the database")
	p.Note("Seen while it spins")
	step.Done("Created the database")
	p.Line("Run %s", Cmd("portico up"))

	got := out.String()
	spinner := "\x1b[36m⠋\x1b[0m Creating the database"
	wipe := "\r\x1b[2K"
	want(t, got, spinner+
		wipe+"\x1b[2m•\x1b[0m Seen while it spins\n"+spinner+
		wipe+"\x1b[32m✓\x1b[0m Created the database\n"+
		"Run \x1b[36mportico up\x1b[0m\n")
}

func TestFancyStepShowsElapsedTimeAndFitsTheTerminal(t *testing.T) {
	out := &safeBuffer{}
	p := NewPrinter(out, Options{Fancy: true, Unicode: true, Width: func() int { return 30 }})
	p.frameRate = time.Hour
	clock := time.Date(2026, 12, 13, 12, 0, 0, 0, time.UTC)
	p.now = func() time.Time { return clock }
	step := p.Wait("Waiting for you to finish in the browser")
	clock = clock.Add(75 * time.Second)
	step.Update("Waiting for you to finish in the browser")
	step.Stop()
	got := out.String()
	if !strings.Contains(got, "(1m 15s)") {
		t.Fatalf("no elapsed time shown: %q", got)
	}
	redraw := got[strings.LastIndex(got[:len(got)-len("\r\x1b[2K")], "\r\x1b[2K")+len("\r\x1b[2K") : len(got)-len("\r\x1b[2K")]
	visible := strings.NewReplacer("\x1b[36m", "", "\x1b[2m", "", "\x1b[0m", "").Replace(redraw)
	if n := len([]rune(visible)); n >= 30 {
		t.Fatalf("spinner line is %d wide on a 30 column terminal: %q", n, visible)
	}
	if !strings.HasSuffix(got, "\r\x1b[2K") {
		t.Fatalf("Stop left the spinner on screen: %q", got)
	}
}

func TestAbortEndsARunningStep(t *testing.T) {
	out := &safeBuffer{}
	p := Plain(out)
	p.Step("Uploading the dashboard")
	p.Abort()
	p.Abort()
	want(t, out.String(), "✗ Uploading the dashboard\n")
}

func TestAStartedStepEndsTheOneBefore(t *testing.T) {
	out := &safeBuffer{}
	p := Plain(out)
	first := p.Step("First")
	second := p.Step("Second")
	first.Done("this must not appear")
	second.Done("")
	want(t, out.String(), "✓ Second\n")
}

func TestElapsed(t *testing.T) {
	for d, text := range map[time.Duration]string{
		4 * time.Second:    "4s",
		59 * time.Second:   "59s",
		65 * time.Second:   "1m 05s",
		3700 * time.Second: "1h 01m",
	} {
		if got := elapsed(d); got != text {
			t.Errorf("elapsed(%v) = %q, want %q", d, got, text)
		}
	}
}

func TestEnvironmentDecidesStyle(t *testing.T) {
	env := func(pairs ...string) func(string) string {
		return func(name string) string {
			for i := 0; i < len(pairs); i += 2 {
				if pairs[i] == name {
					return pairs[i+1]
				}
			}
			return ""
		}
	}
	fancy := []struct {
		name string
		env  func(string) string
		goos string
		want bool
	}{
		{"an ordinary terminal", env("TERM", "xterm-256color"), "linux", true},
		{"NO_COLOR set", env("TERM", "xterm-256color", "NO_COLOR", "1"), "linux", false},
		{"TERM=dumb", env("TERM", "dumb"), "darwin", false},
		{"no TERM outside Windows", env(), "linux", false},
		{"a Windows console", env(), "windows", true},
		{"a Windows console with NO_COLOR", env("NO_COLOR", "1"), "windows", false},
	}
	for _, c := range fancy {
		if got := wantsFancy(c.env, c.goos); got != c.want {
			t.Errorf("fancy, %s: got %v", c.name, got)
		}
	}
	unicode := []struct {
		name string
		env  func(string) string
		goos string
		want bool
	}{
		{"UTF-8 locale", env("LANG", "en_GB.UTF-8", "TERM", "xterm"), "linux", true},
		{"C locale", env("LANG", "C", "TERM", "xterm"), "linux", false},
		{"LC_ALL wins over LANG", env("LC_ALL", "C", "LANG", "en_GB.UTF-8"), "linux", false},
		{"the Linux text console", env("LANG", "en_GB.UTF-8", "TERM", "linux"), "linux", false},
		{"no locale on Linux", env("TERM", "xterm"), "linux", false},
		{"no locale on macOS", env(), "darwin", true},
		{"old Windows console", env(), "windows", false},
		{"Windows Terminal", env("WT_SESSION", "abc"), "windows", true},
	}
	for _, c := range unicode {
		if got := wantsUnicode(c.env, c.goos); got != c.want {
			t.Errorf("unicode, %s: got %v", c.name, got)
		}
	}
}

// --- Prompts -------------------------------------------------------------------------

func prompter(input string) (*Prompter, *safeBuffer) {
	out := &safeBuffer{}
	return NewPrompter(Plain(out), strings.NewReader(input), true), out
}

func TestConfirm(t *testing.T) {
	ctx := context.Background()
	for input, expect := range map[string]bool{"\n": true, "y\n": true, "YES\n": true, "n\n": false, " No \n": false} {
		q, _ := prompter(input)
		if got, err := q.Confirm(ctx, "Continue?", true); err != nil || got != expect {
			t.Errorf("input %q: got %v, %v", input, got, err)
		}
	}
	q, out := prompter("\n")
	if got, _ := q.Confirm(ctx, "Delete the database too?", false); got {
		t.Error("Enter chose yes where the default is no")
	}
	want(t, out.String(), "Delete the database too? [y/N] ")

	q, out = prompter("maybe\ny\n")
	if got, err := q.Confirm(ctx, "Continue?", true); err != nil || !got {
		t.Fatalf("got %v, %v", got, err)
	}
	want(t, out.String(), "Continue? [Y/n] Please answer y or n.\nContinue? [Y/n] ")
}

func TestSelect(t *testing.T) {
	ctx := context.Background()
	domains := []string{"example.com", "example.org", "example.net"}

	q, out := prompter("\n")
	if got, err := q.Select(ctx, "Which domain should Portico use?", domains, 0); err != nil || got != 0 {
		t.Fatalf("got %d, %v", got, err)
	}
	want(t, out.String(), `Which domain should Portico use?
  1. example.com
  2. example.org
  3. example.net
Type a number, then Enter [1]: `)

	q, _ = prompter("3\n")
	if got, _ := q.Select(ctx, "Which?", domains, 0); got != 2 {
		t.Fatalf("typing 3 chose %d", got)
	}
	q, _ = prompter("Example.ORG\n")
	if got, _ := q.Select(ctx, "Which?", domains, 0); got != 1 {
		t.Fatalf("typing the name chose %d", got)
	}
	q, out = prompter("7\nnone\n2\n")
	if got, err := q.Select(ctx, "Which?", domains, 0); err != nil || got != 1 {
		t.Fatalf("got %d, %v", got, err)
	}
	if strings.Count(out.String(), "That is not on the list. Type a number from 1 to 3.") != 2 {
		t.Fatalf("bad answers were not explained:\n%s", out.String())
	}
	if _, err := q.Select(ctx, "Which?", nil, 0); err == nil {
		t.Fatal("an empty list was offered")
	}
}

func TestPromptsEndCleanlyWhenInputEnds(t *testing.T) {
	ctx := context.Background()
	q, out := prompter("")
	if _, err := q.Confirm(ctx, "Continue?", true); !errors.Is(err, ErrCancelled) {
		t.Fatalf("confirm: got %v", err)
	}
	// The next thing printed must start on its own line.
	want(t, out.String(), "Continue? [Y/n] \n")

	q, _ = prompter("")
	if _, err := q.Select(ctx, "Which?", []string{"a", "b"}, 0); !errors.Is(err, ErrCancelled) {
		t.Fatalf("select: got %v", err)
	}
	q, _ = prompter("")
	if line, err := q.Ask(ctx, "Pairing code"); err != nil || line != "" {
		t.Fatalf("ask: got %q, %v", line, err)
	}
	// A last line without a newline still counts as an answer.
	q, _ = prompter("ABCDE-FGHJK")
	if line, err := q.Ask(ctx, "Pairing code"); err != nil || line != "ABCDE-FGHJK" {
		t.Fatalf("ask: got %q, %v", line, err)
	}
}

func TestPromptsStopOnCtrlC(t *testing.T) {
	reader, writer := io.Pipe()
	defer writer.Close()
	out := &safeBuffer{}
	q := NewPrompter(Plain(out), reader, true)
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan error, 1)
	go func() {
		_, err := q.Confirm(ctx, "Continue?", true)
		done <- err
	}()
	cancel()
	select {
	case err := <-done:
		if !errors.Is(err, ErrCancelled) {
			t.Fatalf("got %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("the prompt did not stop when cancelled")
	}
	want(t, out.String(), "Continue? [Y/n] \n")

	// The line typed after the cancelled prompt goes to the next one, not into the void.
	go writer.Write([]byte("late answer\n"))
	if line, err := q.Ask(context.Background(), "Name"); err != nil || line != "late answer" {
		t.Fatalf("got %q, %v", line, err)
	}
}

func TestPromptsNeverHangWithoutATerminal(t *testing.T) {
	// The reader would block for ever if anything tried to read it.
	reader, writer := io.Pipe()
	defer writer.Close()
	out := &safeBuffer{}
	q := NewPrompter(Plain(out), reader, false)
	if q.Interactive() {
		t.Fatal("reported as interactive")
	}
	if _, err := q.Confirm(context.Background(), "Continue?", true); !errors.Is(err, ErrNotInteractive) {
		t.Fatalf("confirm: got %v", err)
	}
	if _, err := q.Select(context.Background(), "Which?", []string{"a", "b"}, 0); !errors.Is(err, ErrNotInteractive) {
		t.Fatalf("select: got %v", err)
	}
	if out.String() != "" {
		t.Fatalf("a question was printed with nobody to answer it: %q", out.String())
	}
}

func TestAskAcceptsPipedInput(t *testing.T) {
	out := &safeBuffer{}
	q := NewPrompter(Plain(out), strings.NewReader("ABCDE-FGHJK\nsecond\n"), false)
	if line, err := q.Ask(context.Background(), "Pairing code"); err != nil || line != "ABCDE-FGHJK" {
		t.Fatalf("got %q, %v", line, err)
	}
	// Nothing echoes piped input, so the prompt's line is ended for it.
	want(t, out.String(), "Pairing code: \n")
	if line, _ := q.Ask(context.Background(), "Next"); line != "second" {
		t.Fatalf("the second line was lost: %q", line)
	}
}
