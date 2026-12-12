// Package ui is how every portico command talks to the person running it: one style for
// results, notes, warnings and errors, steps that show they are still alive, and prompts
// that never hang.
//
// A Printer is either fancy (a real terminal: colour, a spinner, lines redrawn in place)
// or plain (anything else: one finished line at a time, no control characters at all).
package ui

import (
	"fmt"
	"io"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

// Options says how a Printer may draw.
type Options struct {
	// Fancy allows colour and lines that are redrawn in place. Only for terminals.
	Fancy bool
	// Unicode allows symbols outside ASCII, such as the check mark.
	Unicode bool
	// Width reports the terminal's width in columns. Nil means 80.
	Width func() int
}

// Printer writes to one stream. Its methods are safe to call from several goroutines.
type Printer struct {
	mu      sync.Mutex
	w       io.Writer
	fancy   bool
	unicode bool
	width   func() int
	sym     symbols
	active  *Step

	// Tests replace these.
	now       func() time.Time
	frameRate time.Duration
	heartbeat time.Duration
}

type symbols struct {
	ok, fail, warn, note, ellipsis string
	spinner                        []string
	boxTL, boxTR, boxBL, boxBR     string
	boxH, boxV                     string
}

var (
	unicodeSymbols = symbols{
		ok: "✓", fail: "✗", warn: "!", note: "•", ellipsis: "…",
		spinner: []string{"⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"},
		boxTL:   "┌", boxTR: "┐", boxBL: "└", boxBR: "┘", boxH: "─", boxV: "│",
	}
	asciiSymbols = symbols{
		ok: "[ok]", fail: "[failed]", warn: "!", note: "-", ellipsis: "...",
		spinner: []string{"|", "/", "-", "\\"},
		boxTL:   "+", boxTR: "+", boxBL: "+", boxBR: "+", boxH: "-", boxV: "|",
	}
)

// NewPrinter returns a Printer that draws as o allows.
func NewPrinter(w io.Writer, o Options) *Printer {
	p := &Printer{
		w:         w,
		fancy:     o.Fancy,
		unicode:   o.Unicode,
		width:     o.Width,
		sym:       asciiSymbols,
		now:       time.Now,
		frameRate: 90 * time.Millisecond,
		heartbeat: 30 * time.Second,
	}
	if o.Unicode {
		p.sym = unicodeSymbols
	}
	if p.width == nil {
		p.width = func() int { return 80 }
	}
	return p
}

// Plain returns a Printer for output that is not a terminal: no colour, nothing redrawn.
func Plain(w io.Writer) *Printer {
	return NewPrinter(w, Options{Unicode: true})
}

// Fancy reports whether this Printer draws colour and spinners.
func (p *Printer) Fancy() bool { return p.fancy }

// Writer is the stream underneath, for output that is not Portico's own words, such as a
// log file being shown.
func (p *Printer) Writer() io.Writer { return lineWriter{p} }

type lineWriter struct{ p *Printer }

func (l lineWriter) Write(b []byte) (int, error) {
	l.p.mu.Lock()
	defer l.p.mu.Unlock()
	l.p.clearActive()
	n, err := l.p.w.Write(b)
	l.p.drawActive()
	return n, err
}

// --- Inline markup -------------------------------------------------------------------

// Text passed to a Printer may mark a command or a strong phrase. A fancy Printer colours
// them; a plain one puts commands in backticks and leaves strong text as it is.
const (
	markCmd    = "\x11"
	markStrong = "\x12"
	markDim    = "\x13"
	markEnd    = "\x14"
)

// Cmd marks text as something to type, such as a command.
func Cmd(text string) string { return markCmd + text + markEnd }

// Strong marks text that must stand out.
func Strong(text string) string { return markStrong + text + markEnd }

// Dim marks text that matters less than what is around it.
func Dim(text string) string { return markDim + text + markEnd }

const (
	ansiReset  = "\x1b[0m"
	ansiBold   = "\x1b[1m"
	ansiDim    = "\x1b[2m"
	ansiRed    = "\x1b[31m"
	ansiGreen  = "\x1b[32m"
	ansiYellow = "\x1b[33m"
	ansiCyan   = "\x1b[36m"
)

// render turns markup into what this Printer can show.
func (p *Printer) render(s string) string {
	if !strings.ContainsAny(s, markCmd+markStrong+markDim+markEnd) {
		return s
	}
	var b strings.Builder
	var open []string
	for _, r := range s {
		switch string(r) {
		case markCmd:
			open = append(open, markCmd)
			if p.fancy {
				b.WriteString(ansiCyan)
			} else {
				b.WriteByte('`')
			}
		case markStrong:
			open = append(open, markStrong)
			if p.fancy {
				b.WriteString(ansiBold)
			}
		case markDim:
			open = append(open, markDim)
			if p.fancy {
				b.WriteString(ansiDim)
			}
		case markEnd:
			if len(open) == 0 {
				continue
			}
			last := open[len(open)-1]
			open = open[:len(open)-1]
			if p.fancy {
				b.WriteString(ansiReset)
			} else if last == markCmd {
				b.WriteByte('`')
			}
		default:
			b.WriteRune(r)
		}
	}
	return b.String()
}

// Unmarked removes markup, leaving commands in backticks. It is the plain reading of a
// marked string, for places that are not a Printer, such as an error's text.
func Unmarked(s string) string {
	return (&Printer{}).render(s)
}

// bare removes markup altogether, for measuring.
func bare(s string) string {
	return strings.NewReplacer(markCmd, "", markStrong, "", markDim, "", markEnd, "").Replace(s)
}

func visibleLen(s string) int { return utf8.RuneCountInString(bare(s)) }

func (p *Printer) paint(code, s string) string {
	if !p.fancy || s == "" {
		return s
	}
	return code + s + ansiReset
}

// --- Lines ---------------------------------------------------------------------------

// emit writes whole lines, stepping around a spinner if one is being drawn.
func (p *Printer) emit(text string) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.clearActive()
	io.WriteString(p.w, text)
	p.drawActive()
}

// Blank prints an empty line.
func (p *Printer) Blank() { p.emit("\n") }

// Line prints ordinary text.
func (p *Printer) Line(format string, args ...any) {
	p.emit(p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Title prints a heading.
func (p *Printer) Title(format string, args ...any) {
	p.emit(p.paint(ansiBold, p.render(fmt.Sprintf(format, args...))) + "\n")
}

// Success reports something that worked.
func (p *Printer) Success(format string, args ...any) {
	p.emit(p.paint(ansiGreen, p.sym.ok) + " " + p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Failure reports something that did not work. Say what to do about it with Fix, or
// return a Problem instead.
func (p *Printer) Failure(format string, args ...any) {
	p.emit(p.paint(ansiRed, p.sym.fail) + " " + p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Warn reports something the person should know about but that stopped nothing.
func (p *Printer) Warn(format string, args ...any) {
	p.emit(p.paint(ansiYellow, p.sym.warn) + " " + p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Note reports something worth knowing that needs no action.
func (p *Printer) Note(format string, args ...any) {
	p.emit(p.paint(ansiDim, p.sym.note) + " " + p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Detail prints a line that belongs to the one above it.
func (p *Printer) Detail(format string, args ...any) {
	p.emit("  " + p.render(fmt.Sprintf(format, args...)) + "\n")
}

// Run prints commands to copy, set in from the line that introduces them.
func (p *Printer) Run(commands ...string) {
	var b strings.Builder
	for _, command := range commands {
		b.WriteString("    " + p.paint(ansiCyan, command) + "\n")
	}
	if b.Len() > 0 {
		p.emit(b.String())
	}
}

// Row is one line of a table of facts: what it is about, and what is true of it. Either
// may be empty.
type Row struct{ Label, Value string }

// Rows prints facts with their values lined up.
func (p *Printer) Rows(rows ...Row) {
	widest := 0
	for _, row := range rows {
		if n := visibleLen(row.Label); n > widest {
			widest = n
		}
	}
	var b strings.Builder
	for _, row := range rows {
		// A row with no label carries on from the one above it.
		line := "  " + p.paint(ansiBold, p.render(row.Label))
		if row.Value != "" {
			line += strings.Repeat(" ", widest-visibleLen(row.Label)) + "  " + p.render(row.Value)
		}
		b.WriteString(line + "\n")
	}
	p.emit(b.String())
}

// Suggestion is a command worth running next, and why.
type Suggestion struct{ Command, Why string }

// Next prints what to do now, as commands that can be copied.
func (p *Printer) Next(suggestions ...Suggestion) {
	if len(suggestions) == 0 {
		return
	}
	p.emit("\n" + p.paint(ansiBold, "Next steps") + "\n" + p.commands(suggestions))
}

// Commands prints commands that can be copied, each with what it is for.
func (p *Printer) Commands(suggestions ...Suggestion) {
	if len(suggestions) > 0 {
		p.emit(p.commands(suggestions))
	}
}

func (p *Printer) commands(suggestions []Suggestion) string {
	widest := 0
	for _, s := range suggestions {
		if n := utf8.RuneCountInString(s.Command); n > widest {
			widest = n
		}
	}
	var b strings.Builder
	for _, s := range suggestions {
		pad := strings.Repeat(" ", widest-utf8.RuneCountInString(s.Command))
		line := "  " + p.paint(ansiCyan, s.Command)
		if s.Why != "" {
			line += pad + "   " + p.render(s.Why)
		}
		b.WriteString(line + "\n")
	}
	return b.String()
}

// Box prints lines inside a frame, for the few things that must not be missed.
func (p *Printer) Box(title string, lines ...string) {
	limit := p.width() - 4
	if limit > 72 {
		limit = 72
	}
	if limit < 24 {
		limit = 24
	}
	var body []string
	for _, line := range lines {
		body = append(body, Wrap(line, limit)...)
	}
	inner := visibleLen(title) + 2
	for _, line := range body {
		if n := visibleLen(line); n > inner {
			inner = n
		}
	}
	frame := func(s string) string { return p.paint(ansiYellow, s) }
	var b strings.Builder
	top := p.sym.boxTL + p.sym.boxH
	if title != "" {
		top += " " + title + " "
	}
	fill := inner + 2 - (utf8.RuneCountInString(top) - 1)
	if fill < 0 {
		fill = 0
	}
	if title != "" {
		b.WriteString(frame(p.sym.boxTL+p.sym.boxH) + " " + p.paint(ansiBold, title) + " " + frame(strings.Repeat(p.sym.boxH, fill)+p.sym.boxTR) + "\n")
	} else {
		b.WriteString(frame(top+strings.Repeat(p.sym.boxH, fill)+p.sym.boxTR) + "\n")
	}
	for _, line := range body {
		pad := strings.Repeat(" ", inner-visibleLen(line))
		b.WriteString(frame(p.sym.boxV) + " " + p.render(line) + pad + " " + frame(p.sym.boxV) + "\n")
	}
	b.WriteString(frame(p.sym.boxBL+strings.Repeat(p.sym.boxH, inner+2)+p.sym.boxBR) + "\n")
	p.emit(b.String())
}

// Wrap breaks text into lines of at most width visible characters, at spaces. Leading
// spaces are kept on the first line and repeated on the lines after it.
func Wrap(text string, width int) []string {
	if visibleLen(text) <= width {
		return []string{text}
	}
	indent := text[:len(text)-len(strings.TrimLeft(text, " "))]
	var lines []string
	current := indent
	for _, word := range strings.Fields(text) {
		switch {
		case current == indent:
			current += word
		case visibleLen(current)+1+visibleLen(word) > width:
			lines = append(lines, current)
			current = indent + word
		default:
			current += " " + word
		}
	}
	return append(lines, current)
}

// --- Problems ------------------------------------------------------------------------

// Problem is an error written for the person at the keyboard: what went wrong in plain
// words, then exactly what to do about it.
type Problem struct {
	// What went wrong, as a sentence.
	What string
	// Fix says what to do next. It may use Cmd.
	Fix string
	// Run lists commands to copy, shown under Fix.
	Run []string
	// Detail is the technical message, shown last and less prominently.
	Detail string
	// Cause is the error this was made from, if any.
	Cause error
	// Code is the exit status the program should end with. Zero means 1.
	Code int
}

func (p *Problem) Error() string { return Unmarked(p.What) }
func (p *Problem) Unwrap() error { return p.Cause }

// Problem prints an error and what to do about it.
func (p *Printer) Problem(problem *Problem) {
	var b strings.Builder
	b.WriteString(p.paint(ansiRed, "Error:") + " " + p.render(problem.What) + "\n")
	if problem.Fix != "" {
		for _, line := range strings.Split(problem.Fix, "\n") {
			b.WriteString("  " + p.render(line) + "\n")
		}
	}
	for _, command := range problem.Run {
		b.WriteString("    " + p.paint(ansiCyan, command) + "\n")
	}
	if problem.Detail != "" {
		b.WriteString("  " + p.paint(ansiDim, "Details: "+problem.Detail) + "\n")
	}
	p.emit(b.String())
}
