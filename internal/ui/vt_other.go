//go:build !windows

package ui

import "os"

// enableVT has nothing to do here: terminals outside Windows understand escape codes.
func enableVT(*os.File) bool { return true }
