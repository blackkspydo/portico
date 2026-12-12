//go:build !windows

package main

// hideConsole has nothing to do here: only Windows gives a background program a window.
func hideConsole() {}
