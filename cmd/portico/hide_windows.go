package main

import "golang.org/x/sys/windows"

// hideConsole hides the console window Windows opens for a program started by a
// scheduled task, so the background agent does not sit on the desktop as an empty black
// window. Programs it starts, such as cloudflared, share the same hidden window.
func hideConsole() {
	console := windows.NewLazySystemDLL("kernel32.dll").NewProc("GetConsoleWindow")
	show := windows.NewLazySystemDLL("user32.dll").NewProc("ShowWindow")
	if console.Find() != nil || show.Find() != nil {
		return
	}
	if window, _, _ := console.Call(); window != 0 {
		const hide = 0 // SW_HIDE
		show.Call(window, hide)
	}
}
