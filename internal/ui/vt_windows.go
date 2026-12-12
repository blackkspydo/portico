package ui

import (
	"os"

	"golang.org/x/sys/windows"
)

// enableVT switches a Windows console to understanding the escape codes that colour and
// redraw lines. Consoles older than Windows 10 cannot, and get plain output instead.
func enableVT(file *os.File) bool {
	handle := windows.Handle(file.Fd())
	var mode uint32
	if err := windows.GetConsoleMode(handle, &mode); err != nil {
		return false
	}
	if mode&windows.ENABLE_VIRTUAL_TERMINAL_PROCESSING != 0 {
		return true
	}
	return windows.SetConsoleMode(handle, mode|windows.ENABLE_VIRTUAL_TERMINAL_PROCESSING) == nil
}
