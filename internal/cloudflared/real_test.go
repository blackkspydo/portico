package cloudflared

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"
)

// TestPinnedDownloadsAreReal downloads the pinned cloudflared for every platform from
// GitHub and checks each against the compiled-in table, into a temporary directory.
// It moves a few hundred megabytes, so it only runs when asked:
//
//	PORTICO_TEST_REAL_DOWNLOADS=1 go test ./internal/cloudflared -run Real -v -timeout 20m
//
// Run it after changing pin.go. Setting it to one platform, such as "linux/arm64",
// checks only that one.
func TestPinnedDownloadsAreReal(t *testing.T) {
	which := os.Getenv("PORTICO_TEST_REAL_DOWNLOADS")
	if which == "" {
		t.Skip("set PORTICO_TEST_REAL_DOWNLOADS=1 to download the pinned cloudflared from GitHub")
	}
	for platform := range pinned {
		if which != "1" && which != platform {
			continue
		}
		goos, goarch, _ := strings.Cut(platform, "/")
		t.Run(platform, func(t *testing.T) {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Minute)
			defer cancel()
			installer := &Installer{Dir: t.TempDir(), GOOS: goos, GOARCH: goarch}
			path, err := installer.Install(ctx)
			if err != nil {
				t.Fatal(err)
			}
			info, err := os.Stat(path)
			if err != nil {
				t.Fatal(err)
			}
			if info.Size() < 10<<20 {
				t.Fatalf("%s is only %d bytes", path, info.Size())
			}
			if goos != "windows" && info.Mode().Perm()&0o100 == 0 {
				t.Fatalf("%s is not executable: %v", path, info.Mode())
			}
		})
	}
}
