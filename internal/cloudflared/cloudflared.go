// Package cloudflared finds Cloudflare's tunnel program on this computer, and downloads
// one pinned, checksum-verified release of it when it is missing.
package cloudflared

import (
	"archive/tar"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"time"
)

// DownloadsURL is where a person can get cloudflared themselves.
const DownloadsURL = "https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/"

const releaseBase = "https://github.com/cloudflare/cloudflared/releases/download"

var (
	// ErrChecksum means a downloaded file was not the one Portico expects. Nothing was
	// installed. There is deliberately no way to carry on regardless.
	ErrChecksum = errors.New("the downloaded file does not match its expected checksum")
	// ErrIncomplete means the download ended before the whole file had arrived.
	ErrIncomplete = errors.New("the download was cut short")
	// ErrUnsupported means there is no pinned cloudflared for this kind of computer.
	ErrUnsupported = errors.New("there is no cloudflared download for this kind of computer")
)

// BinaryName is what the program's file is called on an operating system.
func BinaryName(goos string) string {
	if goos == "windows" {
		return "cloudflared.exe"
	}
	return "cloudflared"
}

// DefaultDir is Portico's own directory for programs it downloaded.
func DefaultDir() (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("finding the config directory: %w", err)
	}
	return filepath.Join(dir, "portico", "bin"), nil
}

// Find looks for cloudflared on the PATH and then in dir, Portico's own directory. A copy
// the person installed themselves wins, so they stay in charge of its version. It returns
// an empty string when there is none.
func Find(dir string) string {
	if found, err := exec.LookPath("cloudflared"); err == nil {
		if abs, err := filepath.Abs(found); err == nil {
			return abs
		}
		return found
	}
	if dir == "" {
		return ""
	}
	own := filepath.Join(dir, BinaryName(runtime.GOOS))
	if info, err := os.Stat(own); err == nil && info.Mode().IsRegular() {
		return own
	}
	return ""
}

var versionText = regexp.MustCompile(`version (\S+)`)

// VersionOf runs the program and reports the version it says it is. An error means the
// program could not be run, which is worth telling the person about.
func VersionOf(ctx context.Context, binary string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, binary, "--version").Output()
	if err != nil {
		return "", err
	}
	if match := versionText.FindSubmatch(out); match != nil {
		return string(match[1]), nil
	}
	return strings.TrimSpace(string(out)), nil
}

// Installer downloads the pinned cloudflared and puts it in Dir.
type Installer struct {
	// Dir is where the program ends up. It is created if need be.
	Dir string
	// Progress, when set, is told how much of the download has arrived.
	Progress func(done, total int64)

	// The rest have defaults. Tests replace them.

	// GOOS and GOARCH pick the file. They default to this computer's.
	GOOS, GOARCH string
	// BaseURL is the release download address, without the version. It must be https.
	BaseURL string
	// Release is the version to fetch and Assets what its files must hash to.
	Release string
	Assets  map[string]Asset
	HTTP    *http.Client
}

func (in *Installer) defaults() Installer {
	out := *in
	if out.GOOS == "" {
		out.GOOS = runtime.GOOS
	}
	if out.GOARCH == "" {
		out.GOARCH = runtime.GOARCH
	}
	if out.BaseURL == "" {
		out.BaseURL = releaseBase
	}
	if out.Release == "" {
		out.Release = Version
	}
	if out.Assets == nil {
		out.Assets = pinned
	}
	if out.HTTP == nil {
		out.HTTP = &http.Client{}
	}
	return out
}

// Install downloads the pinned release for this computer, checks it, and only then makes
// it executable. It returns the program's path. If anything is wrong, nothing is left in
// Dir but what was there before.
func (in *Installer) Install(ctx context.Context) (string, error) {
	cfg := in.defaults()
	asset, ok := cfg.Assets[cfg.GOOS+"/"+cfg.GOARCH]
	if !ok {
		return "", fmt.Errorf("%w (%s, %s)", ErrUnsupported, cfg.GOOS, cfg.GOARCH)
	}
	source := strings.TrimSuffix(cfg.BaseURL, "/") + "/" + cfg.Release + "/" + asset.Name
	if !strings.HasPrefix(source, "https://") {
		return "", fmt.Errorf("refusing to download cloudflared from %s: only https is allowed", source)
	}
	if err := os.MkdirAll(cfg.Dir, 0o700); err != nil {
		return "", err
	}

	// Downloaded next to its destination, so the final step is a rename within one
	// directory. Created readable by this user only and not executable.
	download, err := os.CreateTemp(cfg.Dir, ".download-*")
	if err != nil {
		return "", err
	}
	defer os.Remove(download.Name())
	defer download.Close()

	if err := cfg.fetch(ctx, source, asset, download); err != nil {
		return "", err
	}

	ready := download
	if asset.BinarySHA256 != "" {
		// An archive. Its own checksum has passed, so it is safe to open.
		unpacked, err := os.CreateTemp(cfg.Dir, ".unpack-*")
		if err != nil {
			return "", err
		}
		defer os.Remove(unpacked.Name())
		defer unpacked.Close()
		if err := unpack(download, unpacked, asset); err != nil {
			return "", err
		}
		ready = unpacked
	}

	if err := ready.Sync(); err != nil {
		return "", err
	}
	// Only a file that passed every check is ever made executable.
	if err := ready.Chmod(0o755); err != nil {
		return "", err
	}
	if err := ready.Close(); err != nil {
		return "", err
	}
	target := filepath.Join(cfg.Dir, BinaryName(cfg.GOOS))
	if err := os.Rename(ready.Name(), target); err != nil {
		return "", err
	}
	return target, nil
}

// fetch downloads source into file and checks its length and hash against asset.
func (cfg *Installer) fetch(ctx context.Context, source string, asset Asset, file *os.File) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, source, nil)
	if err != nil {
		return err
	}
	client := *cfg.HTTP
	// GitHub redirects downloads to its file servers. Follow, but never off https.
	client.CheckRedirect = func(next *http.Request, via []*http.Request) error {
		if next.URL.Scheme != "https" {
			return fmt.Errorf("the download was redirected to %s, which is not https", next.URL.Redacted())
		}
		if len(via) >= 10 {
			return errors.New("too many redirects")
		}
		return nil
	}
	res, err := client.Do(req)
	if err != nil {
		return fmt.Errorf("downloading %s: %w", source, err)
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("downloading %s: the server answered HTTP %d", source, res.StatusCode)
	}

	hash := sha256.New()
	// One byte more than expected is enough to know the file is too long, without
	// letting a wrong server fill the disk.
	body := io.LimitReader(res.Body, asset.Size+1)
	written, err := io.Copy(io.MultiWriter(file, hash, progress{cfg.Progress, asset.Size, new(int64)}), body)
	switch {
	case ctx.Err() != nil:
		return ctx.Err()
	case written < asset.Size:
		return fmt.Errorf("%w: %d of %d bytes arrived. Check the connection and try again", ErrIncomplete, written, asset.Size)
	case err != nil:
		return fmt.Errorf("downloading %s: %w", source, err)
	}
	if got := hex.EncodeToString(hash.Sum(nil)); written != asset.Size || got != asset.SHA256 {
		return fmt.Errorf("%w: %s should have SHA-256 %s but has %s. Nothing was installed", ErrChecksum, asset.Name, asset.SHA256, got)
	}
	return nil
}

type progress struct {
	report func(done, total int64)
	total  int64
	done   *int64
}

func (p progress) Write(b []byte) (int, error) {
	*p.done += int64(len(b))
	if p.report != nil {
		p.report(*p.done, p.total)
	}
	return len(b), nil
}

// unpack copies the cloudflared program out of a .tgz into out and checks its hash.
func unpack(archive, out *os.File, asset Asset) error {
	if _, err := archive.Seek(0, io.SeekStart); err != nil {
		return err
	}
	compressed, err := gzip.NewReader(archive)
	if err != nil {
		return fmt.Errorf("unpacking %s: %w", asset.Name, err)
	}
	defer compressed.Close()
	entries := tar.NewReader(compressed)
	for {
		header, err := entries.Next()
		if errors.Is(err, io.EOF) {
			return fmt.Errorf("unpacking %s: there is no cloudflared program inside", asset.Name)
		}
		if err != nil {
			return fmt.Errorf("unpacking %s: %w", asset.Name, err)
		}
		// Only ever the one file, written to a path Portico chose. Names inside the
		// archive are never used as paths.
		if header.Typeflag != tar.TypeReg || path.Base(header.Name) != "cloudflared" {
			continue
		}
		hash := sha256.New()
		written, err := io.Copy(io.MultiWriter(out, hash), io.LimitReader(entries, asset.BinarySize+1))
		if err != nil {
			return fmt.Errorf("unpacking %s: %w", asset.Name, err)
		}
		if got := hex.EncodeToString(hash.Sum(nil)); written != asset.BinarySize || got != asset.BinarySHA256 {
			return fmt.Errorf("%w: the program inside %s should have SHA-256 %s but has %s. Nothing was installed", ErrChecksum, asset.Name, asset.BinarySHA256, got)
		}
		return nil
	}
}
