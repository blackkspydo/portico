package ui

import (
	"fmt"
	"io"
	"time"
	"unicode/utf8"
)

// Step is one piece of work in progress. On a terminal it is a spinner that turns into a
// check mark or a cross. Elsewhere it is a single line, printed when the work ends.
type Step struct {
	p     *Printer
	text  string
	slow  bool
	start time.Time
	frame int
	over  bool
	stop  chan struct{}
}

// Step starts a piece of work that should be quick.
func (p *Printer) Step(format string, args ...any) *Step {
	return p.begin(false, fmt.Sprintf(format, args...))
}

// Wait starts a piece of work that may take a long time, such as waiting for a person.
// It shows how long it has been going, and when output is plain it says that it started
// and, now and then, that it is still waiting.
func (p *Printer) Wait(format string, args ...any) *Step {
	return p.begin(true, fmt.Sprintf(format, args...))
}

func (p *Printer) begin(slow bool, text string) *Step {
	s := &Step{p: p, text: text, slow: slow, start: p.now(), stop: make(chan struct{})}
	p.mu.Lock()
	if p.active != nil {
		// Two steps at once would fight over one line. The older one simply ends.
		p.clearActive()
		p.active.finish()
	}
	p.active = s
	interval := p.frameRate
	if p.fancy {
		p.drawActive()
	} else {
		interval = p.heartbeat
		if slow {
			io.WriteString(p.w, "  "+p.render(text)+p.sym.ellipsis+"\n")
		}
	}
	p.mu.Unlock()
	if p.fancy || slow {
		go s.animate(interval)
	}
	return s
}

func (s *Step) animate(interval time.Duration) {
	ticker := time.NewTicker(interval)
	defer ticker.Stop()
	for {
		select {
		case <-s.stop:
			return
		case <-ticker.C:
			s.p.mu.Lock()
			if s.over {
				s.p.mu.Unlock()
				return
			}
			if s.p.fancy {
				s.frame++
				s.p.clearActive()
				s.p.drawActive()
			} else {
				io.WriteString(s.p.w, "  Still waiting ("+elapsed(s.p.now().Sub(s.start))+")"+s.p.sym.ellipsis+"\n")
			}
			s.p.mu.Unlock()
		}
	}
}

// finish marks the step as over. The Printer's lock must be held.
func (s *Step) finish() {
	if s.over {
		return
	}
	s.over = true
	close(s.stop)
	if s.p.active == s {
		s.p.active = nil
	}
}

// end replaces the spinner with a final line. An empty format keeps the step's own text.
func (s *Step) end(colour, symbol, format string, args []any) {
	s.p.mu.Lock()
	defer s.p.mu.Unlock()
	if s.over {
		return
	}
	text := s.text
	if format != "" {
		text = fmt.Sprintf(format, args...)
	}
	s.p.clearActive()
	s.finish()
	io.WriteString(s.p.w, s.p.paint(colour, symbol)+" "+s.p.render(text)+"\n")
}

// Update changes what the step says while it is still going.
func (s *Step) Update(format string, args ...any) {
	s.p.mu.Lock()
	defer s.p.mu.Unlock()
	if s.over {
		return
	}
	s.text = fmt.Sprintf(format, args...)
	s.p.clearActive()
	s.p.drawActive()
}

// Done ends the step as a success. With no arguments it keeps the step's own text.
func (s *Step) Done(format string, args ...any) {
	s.end(ansiGreen, s.p.sym.ok, format, args)
}

// Fail ends the step as a failure. With no arguments it keeps the step's own text.
func (s *Step) Fail(format string, args ...any) {
	s.end(ansiRed, s.p.sym.fail, format, args)
}

// Skip ends the step as neither: it did not apply, or it was not needed.
func (s *Step) Skip(format string, args ...any) {
	s.end(ansiDim, s.p.sym.note, format, args)
}

// Warn ends the step as finished, but with something the person should look at.
func (s *Step) Warn(format string, args ...any) {
	s.end(ansiYellow, s.p.sym.warn, format, args)
}

// Stop ends the step and leaves no line behind.
func (s *Step) Stop() {
	s.p.mu.Lock()
	defer s.p.mu.Unlock()
	if s.over {
		return
	}
	s.p.clearActive()
	s.finish()
}

// Abort ends whatever step is still going as a failure. Commands call it before printing
// an error, so a spinner is never left spinning above it.
func (p *Printer) Abort() {
	p.mu.Lock()
	s := p.active
	p.mu.Unlock()
	if s != nil {
		s.Fail("")
	}
}

// clearActive wipes the spinner's line so something else can be written in its place.
// The lock must be held.
func (p *Printer) clearActive() {
	if p.active != nil && p.fancy {
		io.WriteString(p.w, "\r\x1b[2K")
	}
}

// drawActive draws the spinner's line. The lock must be held.
func (p *Printer) drawActive() {
	s := p.active
	if s == nil || !p.fancy {
		return
	}
	frame := p.sym.spinner[s.frame%len(p.sym.spinner)]
	suffix := ""
	if waited := p.now().Sub(s.start); s.slow && waited >= 3*time.Second {
		suffix = " (" + elapsed(waited) + ")"
	}
	// A line longer than the terminal would wrap, and then it could not be wiped.
	room := p.width() - utf8.RuneCountInString(frame) - 2 - utf8.RuneCountInString(suffix)
	text := bare(s.text)
	if room > 8 && utf8.RuneCountInString(text) > room {
		text = string([]rune(text)[:room-1]) + p.sym.ellipsis
	} else {
		text = p.render(s.text)
	}
	io.WriteString(p.w, p.paint(ansiCyan, frame)+" "+text+p.paint(ansiDim, suffix))
}

// elapsed writes a duration the way a person would say it.
func elapsed(d time.Duration) string {
	seconds := int(d.Round(time.Second) / time.Second)
	switch {
	case seconds < 60:
		return fmt.Sprintf("%ds", seconds)
	case seconds < 3600:
		return fmt.Sprintf("%dm %02ds", seconds/60, seconds%60)
	default:
		return fmt.Sprintf("%dh %02dm", seconds/3600, seconds%3600/60)
	}
}
