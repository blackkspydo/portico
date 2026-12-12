package cloudflared

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"
)

func digest(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func tgz(t *testing.T, files map[string][]byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	zipped := gzip.NewWriter(&buf)
	archive := tar.NewWriter(zipped)
	for name, data := range files {
		if err := archive.WriteHeader(&tar.Header{Name: name, Mode: 0o755, Size: int64(len(data)), Typeflag: tar.TypeReg}); err != nil {
			t.Fatal(err)
		}
		if _, err := archive.Write(data); err != nil {
			t.Fatal(err)
		}
	}
	if err := archive.Close(); err != nil {
		t.Fatal(err)
	}
	if err := zipped.Close(); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

// release serves files the way GitHub does: under /<version>/<name>.
func release(t *testing.T, files map[string][]byte) *httptest.Server {
	t.Helper()
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name, ok := strings.CutPrefix(r.URL.Path, "/1.2.3/")
		data, found := files[name]
		if !ok || !found {
			http.NotFound(w, r)
			return
		}
		w.Write(data)
	}))
	t.Cleanup(server.Close)
	return server
}

func installer(server *httptest.Server, dir, goos string, asset Asset) *Installer {
	return &Installer{
		Dir: dir, GOOS: goos, GOARCH: "amd64",
		BaseURL: server.URL, Release: "1.2.3", HTTP: server.Client(),
		Assets: map[string]Asset{goos + "/amd64": asset},
	}
}

// leftovers lists what is in dir, so a test can check a failure left nothing behind.
func leftovers(t *testing.T, dir string) []string {
	t.Helper()
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	return names
}

func TestInstallVerifiesThenMakesExecutable(t *testing.T) {
	program := []byte("#!/bin/sh\necho cloudflared version 1.2.3\n")
	server := release(t, map[string][]byte{"cloudflared-linux-amd64": program})
	dir := filepath.Join(t.TempDir(), "bin")
	var reported int64
	in := installer(server, dir, "linux", Asset{Name: "cloudflared-linux-amd64", Size: int64(len(program)), SHA256: digest(program)})
	in.Progress = func(done, total int64) { reported = done }

	path, err := in.Install(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if path != filepath.Join(dir, "cloudflared") {
		t.Fatalf("installed at %s", path)
	}
	got, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(got, program) {
		t.Fatalf("installed file differs: %v", err)
	}
	if info, _ := os.Stat(path); runtime.GOOS != "windows" && info.Mode().Perm() != 0o755 {
		t.Fatalf("mode is %v, want 0755", info.Mode().Perm())
	}
	if reported != int64(len(program)) {
		t.Fatalf("progress stopped at %d of %d", reported, len(program))
	}
	if names := leftovers(t, dir); len(names) != 1 {
		t.Fatalf("temporary files were left behind: %v", names)
	}
}

func TestInstallUnpacksMacArchive(t *testing.T) {
	program := []byte("mach-o pretend program")
	archive := tgz(t, map[string][]byte{"cloudflared": program})
	server := release(t, map[string][]byte{"cloudflared-darwin-amd64.tgz": archive})
	dir := t.TempDir()
	asset := Asset{
		Name: "cloudflared-darwin-amd64.tgz", Size: int64(len(archive)), SHA256: digest(archive),
		BinarySize: int64(len(program)), BinarySHA256: digest(program),
	}
	path, err := installer(server, dir, "darwin", asset).Install(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if got, _ := os.ReadFile(path); !bytes.Equal(got, program) {
		t.Fatal("the unpacked program differs from the one in the archive")
	}
	if names := leftovers(t, dir); len(names) != 1 || names[0] != "cloudflared" {
		t.Fatalf("expected only the program, found %v", names)
	}

	// An archive that passes its own checksum but holds a different program is refused.
	asset.BinarySHA256 = digest([]byte("mach-o another program"))
	dir = t.TempDir()
	if _, err := installer(server, dir, "darwin", asset).Install(context.Background()); !errors.Is(err, ErrChecksum) {
		t.Fatalf("got %v, want a checksum failure", err)
	}
	if names := leftovers(t, dir); len(names) != 0 {
		t.Fatalf("a refused program was left behind: %v", names)
	}

	// So is an archive with no program in it.
	empty := tgz(t, map[string][]byte{"README": []byte("nothing here")})
	server = release(t, map[string][]byte{"cloudflared-darwin-amd64.tgz": empty})
	asset.Size, asset.SHA256 = int64(len(empty)), digest(empty)
	if _, err := installer(server, t.TempDir(), "darwin", asset).Install(context.Background()); err == nil || !strings.Contains(err.Error(), "no cloudflared program inside") {
		t.Fatalf("got %v", err)
	}
}

func TestInstallRefusesWrongChecksumAndKeepsWhatWasThere(t *testing.T) {
	expected := []byte("the real program, as pinned")
	tampered := []byte("the fake program, as served")
	if len(expected) != len(tampered) {
		t.Fatal("the two programs must be the same length for this test")
	}
	server := release(t, map[string][]byte{"cloudflared-linux-amd64": tampered})
	dir := t.TempDir()
	earlier := filepath.Join(dir, "cloudflared")
	if err := os.WriteFile(earlier, []byte("an earlier good copy"), 0o755); err != nil {
		t.Fatal(err)
	}
	asset := Asset{Name: "cloudflared-linux-amd64", Size: int64(len(expected)), SHA256: digest(expected)}
	_, err := installer(server, dir, "linux", asset).Install(context.Background())
	if !errors.Is(err, ErrChecksum) {
		t.Fatalf("got %v, want a checksum failure", err)
	}
	if !strings.Contains(err.Error(), digest(tampered)) || !strings.Contains(err.Error(), "Nothing was installed") {
		t.Fatalf("the error should show the hash that arrived: %v", err)
	}
	if got, _ := os.ReadFile(earlier); string(got) != "an earlier good copy" {
		t.Fatal("a failed download replaced the copy that was already there")
	}
	if names := leftovers(t, dir); len(names) != 1 {
		t.Fatalf("the refused download was left behind: %v", names)
	}

	// A file that is longer than expected is refused too, even if it starts the same.
	server = release(t, map[string][]byte{"cloudflared-linux-amd64": append(append([]byte{}, expected...), "extra"...)})
	if _, err := installer(server, t.TempDir(), "linux", asset).Install(context.Background()); !errors.Is(err, ErrChecksum) {
		t.Fatalf("a longer file: got %v, want a checksum failure", err)
	}
}

func TestInstallRefusesDownloadThatWasCutShort(t *testing.T) {
	program := bytes.Repeat([]byte("cloudflared "), 4096)
	asset := Asset{Name: "cloudflared-linux-amd64", Size: int64(len(program)), SHA256: digest(program)}

	// The connection drops halfway through a file whose full length was announced.
	dropped := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Length", "49152")
		w.Write(program[:len(program)/2])
		if flusher, ok := w.(http.Flusher); ok {
			flusher.Flush()
		}
		conn, _, err := w.(http.Hijacker).Hijack()
		if err == nil {
			conn.Close()
		}
	}))
	defer dropped.Close()
	dir := t.TempDir()
	if _, err := installer(dropped, dir, "linux", asset).Install(context.Background()); !errors.Is(err, ErrIncomplete) {
		t.Fatalf("dropped connection: got %v, want an incomplete download", err)
	}
	if names := leftovers(t, dir); len(names) != 0 {
		t.Fatalf("half a download was left behind: %v", names)
	}

	// The server sends a complete answer that is simply too short.
	short := release(t, map[string][]byte{"cloudflared-linux-amd64": program[:100]})
	dir = t.TempDir()
	if _, err := installer(short, dir, "linux", asset).Install(context.Background()); !errors.Is(err, ErrIncomplete) {
		t.Fatalf("short file: got %v, want an incomplete download", err)
	}
	if names := leftovers(t, dir); len(names) != 0 {
		t.Fatalf("a short download was left behind: %v", names)
	}
}

func TestInstallOnlyOverHTTPS(t *testing.T) {
	program := []byte("program")
	asset := Asset{Name: "cloudflared-linux-amd64", Size: int64(len(program)), SHA256: digest(program)}
	plain := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write(program) }))
	defer plain.Close()

	in := installer(plain, t.TempDir(), "linux", asset)
	if _, err := in.Install(context.Background()); err == nil || !strings.Contains(err.Error(), "only https") {
		t.Fatalf("plain http: got %v", err)
	}

	// A secure address that sends the download somewhere insecure is refused as well.
	redirecting := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, plain.URL+"/file", http.StatusFound)
	}))
	defer redirecting.Close()
	dir := t.TempDir()
	if _, err := installer(redirecting, dir, "linux", asset).Install(context.Background()); err == nil || !strings.Contains(err.Error(), "not https") {
		t.Fatalf("redirect to http: got %v", err)
	}
	if names := leftovers(t, dir); len(names) != 0 {
		t.Fatalf("files were left behind: %v", names)
	}
}

func TestInstallReportsMissingFileAndUnknownComputers(t *testing.T) {
	server := release(t, nil)
	asset := Asset{Name: "cloudflared-linux-amd64", Size: 1, SHA256: digest([]byte("x"))}
	if _, err := installer(server, t.TempDir(), "linux", asset).Install(context.Background()); err == nil || !strings.Contains(err.Error(), "HTTP 404") {
		t.Fatalf("got %v", err)
	}
	in := installer(server, t.TempDir(), "linux", asset)
	in.GOOS = "plan9"
	if _, err := in.Install(context.Background()); !errors.Is(err, ErrUnsupported) {
		t.Fatalf("got %v, want unsupported", err)
	}
}

func TestPinnedReleaseIsWellFormed(t *testing.T) {
	hash := regexp.MustCompile(`^[0-9a-f]{64}$`)
	for _, platform := range []string{"darwin/arm64", "darwin/amd64", "linux/amd64", "linux/arm64", "linux/arm", "windows/amd64"} {
		asset, ok := pinned[platform]
		if !ok {
			t.Errorf("%s: no pinned file", platform)
			continue
		}
		goos, goarch, _ := strings.Cut(platform, "/")
		if got, ok := Pinned(goos, goarch); !ok || got != asset {
			t.Errorf("%s: Pinned disagrees with the table", platform)
		}
		if !strings.HasPrefix(asset.Name, "cloudflared-"+goos+"-"+goarch) {
			t.Errorf("%s: file %q is for another kind of computer", platform, asset.Name)
		}
		if !hash.MatchString(asset.SHA256) || asset.Size <= 0 {
			t.Errorf("%s: bad hash or size", platform)
		}
		archive := strings.HasSuffix(asset.Name, ".tgz")
		if archive != (asset.BinarySHA256 != "") || archive != (asset.BinarySize > 0) {
			t.Errorf("%s: an archive, and only an archive, needs the hash and size of the program inside", platform)
		}
		if archive && !hash.MatchString(asset.BinarySHA256) {
			t.Errorf("%s: bad hash for the program inside", platform)
		}
	}
	if !regexp.MustCompile(`^\d{4}\.\d{1,2}\.\d+$`).MatchString(Version) {
		t.Errorf("Version %q is not a cloudflared release", Version)
	}
	if _, ok := Pinned("plan9", "amd64"); ok {
		t.Error("Pinned made up a file for a computer it knows nothing about")
	}
}

func TestFindPrefersThePathThenPorticosOwnDirectory(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("uses a shell script as the pretend program")
	}
	script := []byte("#!/bin/sh\necho \"cloudflared version 2026.1.2 (built 2026-01-02-03:04 UTC)\"\n")
	onPath, own, empty := t.TempDir(), t.TempDir(), t.TempDir()

	t.Setenv("PATH", empty)
	if got := Find(own); got != "" {
		t.Fatalf("found %q where there is nothing", got)
	}
	if got := Find(""); got != "" {
		t.Fatalf("found %q with no directory to look in", got)
	}
	if err := os.WriteFile(filepath.Join(own, "cloudflared"), script, 0o755); err != nil {
		t.Fatal(err)
	}
	if got := Find(own); got != filepath.Join(own, "cloudflared") {
		t.Fatalf("got %q, want Portico's own copy", got)
	}
	if err := os.WriteFile(filepath.Join(onPath, "cloudflared"), script, 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", onPath)
	if got := Find(own); got != filepath.Join(onPath, "cloudflared") {
		t.Fatalf("got %q, want the copy on the PATH", got)
	}

	version, err := VersionOf(context.Background(), filepath.Join(onPath, "cloudflared"))
	if err != nil || version != "2026.1.2" {
		t.Fatalf("got %q, %v", version, err)
	}
	if _, err := VersionOf(context.Background(), filepath.Join(empty, "cloudflared")); err == nil {
		t.Fatal("a missing program reported a version")
	}
}
