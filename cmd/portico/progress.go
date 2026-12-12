package main

import (
	"bytes"
	"strings"
	"sync"

	"github.com/blackkspydo/portico/internal/ui"
)

// progress turns the lines setup writes as it works into steps.
//
// Setup reports by writing sentences to an io.Writer: "Creating the database…" when it
// starts something, an indented "Note: …" when something optional did not work, and a
// plain sentence for anything else. This reads those and shows each started thing as a
// step that ends with a check mark when the next one starts, or with a cross if setup
// fails while it is going.
type progress struct {
	p *ui.Printer

	mu        sync.Mutex
	buf       bytes.Buffer
	step      *ui.Step
	doneText  string
	afterNote bool
}

func newProgress(p *ui.Printer) *progress { return &progress{p: p} }

func (g *progress) Write(b []byte) (int, error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.buf.Write(b)
	for {
		line, err := g.buf.ReadString('\n')
		if err != nil {
			// Not a whole line yet. Keep it for the next write.
			g.buf.Reset()
			g.buf.WriteString(line)
			break
		}
		g.line(strings.TrimRight(line, "\r\n"))
	}
	return len(b), nil
}

func (g *progress) line(line string) {
	indented := strings.HasPrefix(line, " ")
	text := strings.TrimSpace(line)
	if text == "" {
		return
	}
	started, isStep := strings.CutSuffix(text, "…")
	if !isStep {
		started, isStep = strings.CutSuffix(text, "...")
	}
	switch {
	case isStep:
		g.finish(true)
		g.doneText = pastTense(started)
		if strings.HasPrefix(started, "Waiting") {
			g.step = g.p.Wait("%s", started)
		} else {
			g.step = g.p.Step("%s", started)
		}
	case strings.HasPrefix(text, "Not done: "):
		// The step that is going did not happen. It ends as this warning, not as a tick.
		said := sentenceStart(strings.TrimPrefix(text, "Not done: "))
		if g.step != nil {
			g.step.Warn("%s", said)
			g.step = nil
		} else {
			g.p.Warn("%s", said)
		}
		g.afterNote = true
		return
	case strings.HasPrefix(text, "Note: "):
		g.p.Warn("%s", sentenceStart(strings.TrimPrefix(text, "Note: ")))
		g.afterNote = true
		return
	case indented && g.afterNote:
		// More about the note above.
		g.p.Detail("%s", text)
		return
	case indented && g.step != nil:
		// How the step that is going turned out, in setup's own words.
		g.step.Done("%s", strings.TrimSuffix(text, "."))
		g.step = nil
	default:
		g.finish(true)
		g.p.Success("%s", strings.TrimSuffix(text, "."))
	}
	g.afterNote = false
}

// finish ends the step that is going, as done or as failed.
func (g *progress) finish(ok bool) {
	if g.step == nil {
		return
	}
	if ok {
		g.step.Done("%s", g.doneText)
	} else {
		g.step.Fail("")
	}
	g.step = nil
}

// Close ends the last step. Pass the error setup returned, if any.
func (g *progress) Close(err error) {
	g.mu.Lock()
	defer g.mu.Unlock()
	if rest := g.buf.String(); rest != "" {
		g.buf.Reset()
		g.line(rest)
	}
	g.finish(err == nil)
}

// pastTense rewords "Creating the database" as "Created the database", for the few verbs
// setup starts its steps with. Anything else is left as it was.
func pastTense(started string) string {
	verbs := []struct{ doing, done string }{
		{"Checking ", "Checked "},
		{"Creating ", "Created "},
		{"Protecting ", "Protected "},
		{"Uploading ", "Uploaded "},
		{"Connecting ", "Connected "},
		{"Giving ", "Gave "},
		{"Removing ", "Removed "},
		{"Revoking ", "Revoked "},
		{"Preparing ", "Prepared "},
		{"Updating ", "Updated "},
		{"Deleting ", "Deleted "},
	}
	for _, verb := range verbs {
		if rest, ok := strings.CutPrefix(started, verb.doing); ok {
			return verb.done + rest
		}
	}
	return started
}
