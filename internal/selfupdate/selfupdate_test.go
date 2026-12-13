package selfupdate

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func tarball(t *testing.T, name string, body []byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	zipped := gzip.NewWriter(&buf)
	files := tar.NewWriter(zipped)
	for _, f := range []struct {
		name string
		body []byte
	}{{"LICENSE", []byte("MIT")}, {name, body}} {
		if err := files.WriteHeader(&tar.Header{Name: f.name, Mode: 0o755, Size: int64(len(f.body)), Typeflag: tar.TypeReg}); err != nil {
			t.Fatal(err)
		}
		files.Write(f.body)
	}
	files.Close()
	zipped.Close()
	return buf.Bytes()
}

func zipFile(t *testing.T, name string, body []byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	files := zip.NewWriter(&buf)
	w, err := files.Create(name)
	if err != nil {
		t.Fatal(err)
	}
	w.Write(body)
	files.Close()
	return buf.Bytes()
}

// release serves one release the way GitHub does: "latest" redirects to its tag, and
// its files are under releases/download/<tag>/.
func release(t *testing.T, tag string, files map[string][]byte, sums string) *httptest.Server {
	t.Helper()
	if sums == "" {
		for name, body := range files {
			sum := sha256.Sum256(body)
			sums += hex.EncodeToString(sum[:]) + "  " + name + "\n"
		}
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/releases/latest", func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, "/releases/tag/"+tag, http.StatusFound)
	})
	mux.HandleFunc("/releases/download/"+tag+"/", func(w http.ResponseWriter, r *http.Request) {
		name := filepath.Base(r.URL.Path)
		if name == "checksums.txt" {
			fmt.Fprint(w, sums)
			return
		}
		body, ok := files[name]
		if !ok {
			http.NotFound(w, r)
			return
		}
		w.Write(body)
	})
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	return server
}

func TestLatestAndDownload(t *testing.T) {
	program := []byte("#!/bin/sh\necho new portico\n")
	server := release(t, "v0.2.0", map[string][]byte{
		"portico_linux_arm64.tar.gz":  tarball(t, "portico", program),
		"portico_windows_amd64.zip":   zipFile(t, "portico.exe", []byte("windows program")),
		"portico_darwin_amd64.tar.gz": tarball(t, "something-else", program),
	}, "")
	ctx := context.Background()

	u := &Updater{Base: server.URL, GOOS: "linux", GOARCH: "arm64"}
	tag, err := u.Latest(ctx)
	if err != nil || tag != "v0.2.0" {
		t.Fatalf("Latest = %q, %v", tag, err)
	}

	dir := t.TempDir()
	target := filepath.Join(dir, "portico")
	if err := os.WriteFile(target, []byte("old"), 0o755); err != nil {
		t.Fatal(err)
	}
	var seen int64
	u.Progress = func(done, total int64) { seen = done }
	fresh, err := u.Download(ctx, tag, dir)
	if err != nil {
		t.Fatal(err)
	}
	if seen == 0 {
		t.Error("progress was never reported")
	}
	if got, _ := os.ReadFile(target); string(got) != "old" {
		t.Fatalf("the program was changed before Replace: %q", got)
	}
	if err := Replace(target, fresh, "linux"); err != nil {
		t.Fatal(err)
	}
	got, _ := os.ReadFile(target)
	info, _ := os.Stat(target)
	if !bytes.Equal(got, program) || info.Mode().Perm() != 0o755 {
		t.Fatalf("after Replace: %q, mode %v", got, info.Mode())
	}
	if left, _ := filepath.Glob(filepath.Join(dir, ".portico-*")); len(left) != 0 {
		t.Fatalf("temporary files were left behind: %v", left)
	}

	// Windows gets a zip, and keeps the old program beside the new one.
	win := &Updater{Base: server.URL, GOOS: "windows", GOARCH: "amd64"}
	winDir := t.TempDir()
	winTarget := filepath.Join(winDir, "portico.exe")
	os.WriteFile(winTarget, []byte("old"), 0o755)
	fresh, err = win.Download(ctx, tag, winDir)
	if err != nil {
		t.Fatal(err)
	}
	if err := Replace(winTarget, fresh, "windows"); err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(winTarget); string(got) != "windows program" {
		t.Fatalf("windows program = %q", got)
	}
	if got, _ := os.ReadFile(winTarget + ".old"); string(got) != "old" {
		t.Fatalf("the old windows program was not kept: %q", got)
	}

	// An archive without the program in it installs nothing.
	mac := &Updater{Base: server.URL, GOOS: "darwin", GOARCH: "amd64"}
	if _, err := mac.Download(ctx, tag, t.TempDir()); err == nil {
		t.Fatal("an archive with no portico in it was accepted")
	}
	// Nor does a kind of computer that has no release, or a release that does not exist.
	if _, err := (&Updater{Base: server.URL, GOOS: "plan9", GOARCH: "amd64"}).Download(ctx, tag, t.TempDir()); !errors.Is(err, ErrNoBuild) {
		t.Fatalf("plan9: %v", err)
	}
	if _, err := u.Download(ctx, "v9.9.9", t.TempDir()); !errors.Is(err, ErrNoRelease) {
		t.Fatalf("a missing release: %v", err)
	}
	if _, err := u.Download(ctx, "../../evil", t.TempDir()); err == nil {
		t.Fatal("a tag that is not a version was accepted")
	}
}

func TestDownloadRefusesAWrongChecksum(t *testing.T) {
	name := "portico_linux_amd64.tar.gz"
	server := release(t, "v0.2.0", map[string][]byte{name: tarball(t, "portico", []byte("tampered"))},
		"0000000000000000000000000000000000000000000000000000000000000000  "+name+"\n")
	dir := t.TempDir()
	u := &Updater{Base: server.URL, GOOS: "linux", GOARCH: "amd64"}
	if _, err := u.Download(context.Background(), "v0.2.0", dir); !errors.Is(err, ErrChecksum) {
		t.Fatalf("err = %v, want a checksum failure", err)
	}
	if left, _ := os.ReadDir(dir); len(left) != 0 {
		t.Fatalf("files were left behind after a failed check: %v", left)
	}

	// A checksums file that does not mention the archive is refused too.
	server = release(t, "v0.2.0", map[string][]byte{name: tarball(t, "portico", []byte("x"))}, "deadbeef  other.tar.gz\n")
	u.Base = server.URL
	if _, err := u.Download(context.Background(), "v0.2.0", dir); !errors.Is(err, ErrNoRelease) {
		t.Fatalf("err = %v, want a missing checksum", err)
	}
}

func TestLatestNeedsARedirectToATag(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write([]byte("no releases")) }))
	defer server.Close()
	if _, err := (&Updater{Base: server.URL}).Latest(context.Background()); !errors.Is(err, ErrNoRelease) {
		t.Fatalf("err = %v", err)
	}
}

func TestCompare(t *testing.T) {
	for _, c := range []struct {
		a, b  string
		order int
		ok    bool
	}{
		{"0.1.0", "v0.1.1", -1, true},
		{"v0.2.0", "0.1.9", 1, true},
		{"0.10.0", "0.9.0", 1, true},
		{"1.0.0", "v1.0.0", 0, true},
		{"1.2.0-rc.1", "1.2.0", -1, true},
		{"1.2.0", "1.2.0-rc.1", 1, true},
		{"0.1.2-dev", "0.1.1", 1, true},
		{"dev", "0.1.0", 0, false},
		{"1.2", "1.2.0", 0, false},
	} {
		order, ok := Compare(c.a, c.b)
		if order != c.order || ok != c.ok {
			t.Errorf("Compare(%q, %q) = %d, %v; want %d, %v", c.a, c.b, order, ok, c.order, c.ok)
		}
	}
}

func TestArchiveName(t *testing.T) {
	for _, c := range []struct{ goos, goarch, want string }{
		{"linux", "amd64", "portico_linux_amd64.tar.gz"},
		{"linux", "arm", "portico_linux_armv7.tar.gz"},
		{"darwin", "arm64", "portico_darwin_arm64.tar.gz"},
		{"windows", "arm64", "portico_windows_arm64.zip"},
		{"darwin", "arm", ""},
		{"linux", "riscv64", ""},
	} {
		got, err := archiveName(c.goos, c.goarch)
		if got != c.want || (c.want == "") != (err != nil) {
			t.Errorf("archiveName(%s, %s) = %q, %v", c.goos, c.goarch, got, err)
		}
	}
}
