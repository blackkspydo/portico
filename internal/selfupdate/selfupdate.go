// Package selfupdate replaces the running portico program with a newer release.
//
// It does what scripts/install.sh does: it downloads the archive for this computer from
// the project's GitHub releases, checks it against the release's checksums.txt, and only
// then puts the program in place. If you change how releases are named in
// .goreleaser.yaml, change archiveName to match.
package selfupdate

import (
	"archive/tar"
	"archive/zip"
	"bufio"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// DefaultBase is where releases are published.
const DefaultBase = "https://github.com/blackkspydo/portico"

// Limits on what is read from the network, so a wrong server cannot fill the disk.
const (
	maxChecksums = 1 << 20
	maxArchive   = 200 << 20
	maxBinary    = 400 << 20
)

var (
	// ErrChecksum means a download did not match the release's checksums.txt.
	ErrChecksum = errors.New("the download does not match the release's checksum")
	// ErrNoBuild means releases have no program for this kind of computer.
	ErrNoBuild = errors.New("there is no portico download for this kind of computer")
	// ErrNoRelease means the release, or its file for this computer, does not exist.
	ErrNoRelease = errors.New("that release could not be found")
)

// Updater finds and installs releases.
type Updater struct {
	// HTTP makes the requests. Nil means a client with sensible time limits.
	HTTP *http.Client
	// Base is the project's address on GitHub. Empty means DefaultBase.
	Base string
	// GOOS and GOARCH name this computer, as the Go runtime does.
	GOOS, GOARCH string
	// Progress, when set, is called as the download arrives. total is 0 when unknown.
	Progress func(done, total int64)
}

func (u *Updater) base() string {
	if u.Base != "" {
		return strings.TrimRight(u.Base, "/")
	}
	return DefaultBase
}

func (u *Updater) client(follow bool) *http.Client {
	client := http.Client{Timeout: 5 * time.Minute}
	if u.HTTP != nil {
		client = *u.HTTP
	}
	client.CheckRedirect = func(next *http.Request, via []*http.Request) error {
		if !follow {
			return http.ErrUseLastResponse
		}
		// GitHub sends downloads on to its file servers. Follow, but never from https
		// to anything else.
		if via[0].URL.Scheme == "https" && next.URL.Scheme != "https" {
			return fmt.Errorf("the download was redirected to %s, which is not https", next.URL.Redacted())
		}
		if len(via) >= 10 {
			return errors.New("too many redirects")
		}
		return nil
	}
	return &client
}

// Latest returns the tag of the newest release, such as "v0.2.0". It reads where
// GitHub's "latest release" address leads, which needs no API and has no hourly limit.
func (u *Updater) Latest(ctx context.Context) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u.base()+"/releases/latest", nil)
	if err != nil {
		return "", err
	}
	res, err := u.client(false).Do(req)
	if err != nil {
		return "", fmt.Errorf("asking GitHub for the newest release: %w", err)
	}
	defer res.Body.Close()
	location := res.Header.Get("Location")
	_, tag, found := strings.Cut(location, "/releases/tag/")
	if res.StatusCode < 300 || res.StatusCode > 399 || !found || !validTag(tag) {
		return "", fmt.Errorf("%w: GitHub did not say which release is the newest (HTTP %d)", ErrNoRelease, res.StatusCode)
	}
	return tag, nil
}

// validTag accepts what a version tag looks like, and nothing that could change the
// address a download is fetched from.
func validTag(tag string) bool {
	if tag == "" || len(tag) > 64 {
		return false
	}
	for _, r := range tag {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '.', r == '-', r == '_', r == '+':
		default:
			return false
		}
	}
	return true
}

// archiveName is the release file for a kind of computer.
func archiveName(goos, goarch string) (string, error) {
	arch := map[string]string{"amd64": "amd64", "arm64": "arm64", "arm": "armv7"}[goarch]
	switch {
	case arch == "":
	case goos == "windows" && goarch != "arm":
		return "portico_windows_" + arch + ".zip", nil
	case goos == "darwin" && goarch != "arm":
		return "portico_darwin_" + arch + ".tar.gz", nil
	case goos == "linux":
		return "portico_linux_" + arch + ".tar.gz", nil
	}
	return "", fmt.Errorf("%w (%s %s)", ErrNoBuild, goos, goarch)
}

// Download fetches a release's program for this computer into dir, checks it, and
// returns the path of the new program, ready to run but not yet in place. The caller
// passes it to Replace, or removes it.
func (u *Updater) Download(ctx context.Context, tag, dir string) (string, error) {
	if !validTag(tag) {
		return "", fmt.Errorf("%q is not a version", tag)
	}
	name, err := archiveName(u.GOOS, u.GOARCH)
	if err != nil {
		return "", err
	}
	from := u.base() + "/releases/download/" + tag + "/"

	var sums bytes.Buffer
	if _, err := u.get(ctx, from+"checksums.txt", &sums, maxChecksums, nil); err != nil {
		return "", err
	}
	want := checksumFor(sums.Bytes(), name)
	if want == "" {
		return "", fmt.Errorf("%w: the release's checksums do not list %s", ErrNoRelease, name)
	}

	// Everything is written next to where the program lives, so putting it in place is
	// a rename within one directory.
	archive, err := os.CreateTemp(dir, ".portico-download-*")
	if err != nil {
		return "", err
	}
	defer os.Remove(archive.Name())
	defer archive.Close()
	got, err := u.get(ctx, from+name, archive, maxArchive, u.Progress)
	if err != nil {
		return "", err
	}
	if got != want {
		return "", fmt.Errorf("%w: %s should have SHA-256 %s but has %s. Nothing was changed", ErrChecksum, name, want, got)
	}

	// The archive passed its check, so it is safe to open.
	fresh, err := os.CreateTemp(dir, ".portico-new-*")
	if err != nil {
		return "", err
	}
	keep := false
	defer func() {
		fresh.Close()
		if !keep {
			os.Remove(fresh.Name())
		}
	}()
	if strings.HasSuffix(name, ".zip") {
		err = unzip(archive, fresh, "portico.exe")
	} else {
		err = untar(archive, fresh, "portico")
	}
	if err != nil {
		return "", err
	}
	if err := fresh.Sync(); err != nil {
		return "", err
	}
	if err := fresh.Chmod(0o755); err != nil {
		return "", err
	}
	if err := fresh.Close(); err != nil {
		return "", err
	}
	keep = true
	return fresh.Name(), nil
}

// get downloads an address into w and returns the SHA-256 of what arrived.
func (u *Updater) get(ctx context.Context, address string, w io.Writer, limit int64, progress func(done, total int64)) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return "", err
	}
	res, err := u.client(true).Do(req)
	if err != nil {
		return "", fmt.Errorf("downloading %s: %w", address, err)
	}
	defer res.Body.Close()
	switch {
	case res.StatusCode == http.StatusNotFound:
		return "", fmt.Errorf("%w: %s", ErrNoRelease, address)
	case res.StatusCode != http.StatusOK:
		return "", fmt.Errorf("downloading %s: the server answered HTTP %d", address, res.StatusCode)
	}
	hash := sha256.New()
	out := io.MultiWriter(w, hash)
	if progress != nil {
		out = io.MultiWriter(out, &counter{report: progress, total: max(res.ContentLength, 0)})
	}
	written, err := io.Copy(out, io.LimitReader(res.Body, limit+1))
	switch {
	case ctx.Err() != nil:
		return "", ctx.Err()
	case err != nil:
		return "", fmt.Errorf("downloading %s: %w", address, err)
	case written > limit:
		return "", fmt.Errorf("downloading %s: it is larger than any release should be", address)
	}
	return hex.EncodeToString(hash.Sum(nil)), nil
}

type counter struct {
	report      func(done, total int64)
	done, total int64
}

func (c *counter) Write(b []byte) (int, error) {
	c.done += int64(len(b))
	c.report(c.done, c.total)
	return len(b), nil
}

// checksumFor finds a file's SHA-256 in a checksums.txt, whose lines are a hash, spaces,
// and a name that sha256sum may have marked with a star.
func checksumFor(sums []byte, name string) string {
	lines := bufio.NewScanner(bytes.NewReader(sums))
	for lines.Scan() {
		fields := strings.Fields(lines.Text())
		if len(fields) == 2 && strings.TrimPrefix(fields[1], "*") == name && len(fields[0]) == 64 {
			return strings.ToLower(fields[0])
		}
	}
	return ""
}

// untar copies the file called name out of a .tar.gz.
func untar(archive *os.File, out io.Writer, name string) error {
	if _, err := archive.Seek(0, io.SeekStart); err != nil {
		return err
	}
	unzipped, err := gzip.NewReader(archive)
	if err != nil {
		return fmt.Errorf("opening the download: %w", err)
	}
	files := tar.NewReader(unzipped)
	for {
		header, err := files.Next()
		if errors.Is(err, io.EOF) {
			return fmt.Errorf("the download has no %s in it", name)
		}
		if err != nil {
			return fmt.Errorf("reading the download: %w", err)
		}
		if header.Typeflag != tar.TypeReg || path.Base(header.Name) != name {
			continue
		}
		return copyLimited(out, files)
	}
}

// unzip copies the file called name out of a .zip.
func unzip(archive *os.File, out io.Writer, name string) error {
	info, err := archive.Stat()
	if err != nil {
		return err
	}
	files, err := zip.NewReader(archive, info.Size())
	if err != nil {
		return fmt.Errorf("opening the download: %w", err)
	}
	for _, file := range files.File {
		if file.FileInfo().IsDir() || path.Base(file.Name) != name {
			continue
		}
		in, err := file.Open()
		if err != nil {
			return err
		}
		defer in.Close()
		return copyLimited(out, in)
	}
	return fmt.Errorf("the download has no %s in it", name)
}

func copyLimited(out io.Writer, in io.Reader) error {
	written, err := io.Copy(out, io.LimitReader(in, maxBinary+1))
	if err != nil {
		return fmt.Errorf("unpacking the download: %w", err)
	}
	if written > maxBinary {
		return errors.New("the program in the download is larger than any release should be")
	}
	return nil
}

// Replace puts fresh where target is. Both must be in the same directory. A program
// that is running keeps running its old copy; the next start uses the new one.
func Replace(target, fresh, goos string) error {
	if goos != "windows" {
		return os.Rename(fresh, target)
	}
	// Windows will not write over a program that is running, but it will let it be
	// renamed. The old copy is left beside the new one, and removed by the next update.
	old := target + ".old"
	os.Remove(old)
	if err := os.Rename(target, old); err != nil {
		return err
	}
	if err := os.Rename(fresh, target); err != nil {
		os.Rename(old, target)
		return err
	}
	return nil
}

// Target is the file to replace for a running program at path: the real file, when the
// path is a link to it.
func Target(path string) (string, error) {
	real, err := filepath.EvalSymlinks(path)
	if err != nil {
		return "", err
	}
	return real, nil
}

// Compare says how two versions are ordered: -1 when a is older than b, 0 when they are
// the same, 1 when a is newer. ok is false when either is not a version, such as "dev".
// A pre-release such as 1.2.0-rc.1 is older than 1.2.0.
func Compare(a, b string) (order int, ok bool) {
	x, xPre, okX := parse(a)
	y, yPre, okY := parse(b)
	if !okX || !okY {
		return 0, false
	}
	for i := range x {
		if x[i] != y[i] {
			if x[i] < y[i] {
				return -1, true
			}
			return 1, true
		}
	}
	switch {
	case xPre == yPre:
		return 0, true
	case xPre == "":
		return 1, true
	case yPre == "":
		return -1, true
	case xPre < yPre:
		return -1, true
	}
	return 1, true
}

func parse(version string) (numbers [3]int, pre string, ok bool) {
	version = strings.TrimPrefix(strings.TrimSpace(version), "v")
	version, _, _ = strings.Cut(version, "+")
	version, pre, _ = strings.Cut(version, "-")
	parts := strings.Split(version, ".")
	if len(parts) != 3 {
		return numbers, "", false
	}
	for i, part := range parts {
		n, err := strconv.Atoi(part)
		if err != nil || n < 0 {
			return numbers, "", false
		}
		numbers[i] = n
	}
	return numbers, pre, true
}
