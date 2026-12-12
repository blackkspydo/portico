package ui

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"strconv"
	"strings"
	"sync"
)

var (
	// ErrCancelled means the person pressed Ctrl-C, or closed the input, at a prompt.
	ErrCancelled = errors.New("cancelled")
	// ErrNotInteractive means there is nobody to ask: the input is not a terminal. The
	// caller should name the flag that answers the question instead.
	ErrNotInteractive = errors.New("there is no terminal to ask on")
)

// Prompter asks questions on a Printer and reads the answers from one input.
type Prompter struct {
	p           *Printer
	interactive bool

	mu      sync.Mutex
	reader  *bufio.Reader
	answers chan answer
	reading bool
}

type answer struct {
	line string
	err  error
}

// NewPrompter asks on p and reads from in. interactive says whether a person is there to
// answer, which is to say whether in is a terminal.
func NewPrompter(p *Printer, in io.Reader, interactive bool) *Prompter {
	return &Prompter{p: p, interactive: interactive, reader: bufio.NewReader(in), answers: make(chan answer, 1)}
}

// Interactive reports whether questions can be asked at all.
func (q *Prompter) Interactive() bool { return q.interactive }

// readLine reads one line, and gives up when ctx ends so Ctrl-C works at a prompt. A read
// that was given up on is not lost: the next call picks up its line.
func (q *Prompter) readLine(ctx context.Context) (string, error) {
	q.mu.Lock()
	if !q.reading {
		q.reading = true
		go func() {
			line, err := q.reader.ReadString('\n')
			q.answers <- answer{line, err}
		}()
	}
	q.mu.Unlock()
	select {
	case <-ctx.Done():
		return "", ErrCancelled
	case got := <-q.answers:
		q.mu.Lock()
		q.reading = false
		q.mu.Unlock()
		line := strings.TrimSpace(got.line)
		if got.err != nil && line == "" {
			if errors.Is(got.err, io.EOF) {
				return "", io.EOF
			}
			return "", got.err
		}
		return line, nil
	}
}

// ask prints a prompt and reads the answer. The cursor is left on a fresh line whatever
// happens, so the next thing printed never lands after the prompt.
func (q *Prompter) ask(ctx context.Context, prompt string) (string, error) {
	q.p.emit(q.p.render(prompt))
	line, err := q.readLine(ctx)
	if err != nil || !q.interactive {
		// A terminal echoes the Enter key. Nothing echoes Ctrl-C, Ctrl-D or piped input.
		q.p.emit("\n")
	}
	return line, err
}

// Confirm asks a yes or no question. Pressing Enter gives the default.
func (q *Prompter) Confirm(ctx context.Context, question string, def bool) (bool, error) {
	if !q.interactive {
		return false, ErrNotInteractive
	}
	hint := "[y/N]"
	if def {
		hint = "[Y/n]"
	}
	for {
		line, err := q.ask(ctx, question+" "+hint+" ")
		if err != nil {
			return false, ErrCancelled
		}
		switch strings.ToLower(line) {
		case "":
			return def, nil
		case "y", "yes":
			return true, nil
		case "n", "no":
			return false, nil
		}
		q.p.Line("Please answer y or n.")
	}
}

// Select asks the person to pick one of options, shown as a numbered list. def is the
// index picked by pressing Enter. It returns the index chosen.
func (q *Prompter) Select(ctx context.Context, question string, options []string, def int) (int, error) {
	if len(options) == 0 {
		return 0, errors.New("nothing to choose from")
	}
	if !q.interactive {
		return 0, ErrNotInteractive
	}
	if def < 0 || def >= len(options) {
		def = 0
	}
	var list strings.Builder
	list.WriteString(question + "\n")
	for i, option := range options {
		list.WriteString(fmt.Sprintf("  %*d. %s\n", len(strconv.Itoa(len(options))), i+1, option))
	}
	q.p.emit(q.p.render(list.String()))
	for {
		line, err := q.ask(ctx, fmt.Sprintf("Type a number, then Enter [%d]: ", def+1))
		if err != nil {
			return 0, ErrCancelled
		}
		if line == "" {
			return def, nil
		}
		if n, err := strconv.Atoi(line); err == nil && n >= 1 && n <= len(options) {
			return n - 1, nil
		}
		// Typing the thing itself is as good as typing its number.
		for i, option := range options {
			if strings.EqualFold(option, line) {
				return i, nil
			}
		}
		q.p.Line("That is not on the list. Type a number from 1 to %d.", len(options))
	}
}

// Ask reads one line of text. Unlike the other prompts it also works when the input is
// not a terminal, so the answer can be piped in. Input that ends without an answer gives
// an empty string.
func (q *Prompter) Ask(ctx context.Context, label string) (string, error) {
	line, err := q.ask(ctx, label+": ")
	switch {
	case errors.Is(err, io.EOF):
		return "", nil
	case err != nil:
		return "", err
	}
	return line, nil
}
