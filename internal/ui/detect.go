package ui

import (
	"os"
	"runtime"
	"strings"

	"golang.org/x/term"
)

// ForFile returns the right Printer for a stream of this process, usually os.Stdout or
// os.Stderr. It is fancy only when the stream is a terminal that understands colour and
// the person has not asked for plain output with NO_COLOR or TERM=dumb.
func ForFile(file *os.File) *Printer {
	fd := int(file.Fd())
	fancy := term.IsTerminal(fd) && wantsFancy(os.Getenv, runtime.GOOS) && enableVT(file)
	return NewPrinter(file, Options{
		Fancy:   fancy,
		Unicode: wantsUnicode(os.Getenv, runtime.GOOS),
		Width: func() int {
			if width, _, err := term.GetSize(fd); err == nil && width > 0 {
				return width
			}
			return 80
		},
	})
}

// IsTerminal reports whether a person can type into file.
func IsTerminal(file *os.File) bool {
	return term.IsTerminal(int(file.Fd()))
}

// wantsFancy reads the environment's opinion on colour. See https://no-color.org.
func wantsFancy(getenv func(string) string, goos string) bool {
	if getenv("NO_COLOR") != "" {
		return false
	}
	switch getenv("TERM") {
	case "dumb":
		return false
	case "":
		// Windows consoles do not set TERM. Anywhere else, no TERM means no promises.
		return goos == "windows"
	}
	return true
}

// wantsUnicode guesses whether symbols such as the check mark will show properly.
func wantsUnicode(getenv func(string) string, goos string) bool {
	if goos == "windows" {
		// The old console's fonts lack these symbols. Windows Terminal has them.
		return getenv("WT_SESSION") != ""
	}
	// The Linux text console, such as a Raspberry Pi with a screen plugged in, has a
	// small font without them.
	if term := getenv("TERM"); term == "linux" || term == "dumb" {
		return false
	}
	for _, name := range []string{"LC_ALL", "LC_CTYPE", "LANG"} {
		if value := getenv(name); value != "" {
			value = strings.ToLower(value)
			return strings.Contains(value, "utf-8") || strings.Contains(value, "utf8")
		}
	}
	// No locale set at all. macOS is UTF-8 throughout; elsewhere this means plain C.
	return goos == "darwin"
}
