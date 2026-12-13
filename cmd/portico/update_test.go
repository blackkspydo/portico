package main

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/selfupdate"
	"github.com/blackkspydo/portico/internal/setup"
)

// updateFixture is a harness whose portico is a file in a temporary directory, and whose
// releases come from a pretend GitHub that has published `latest`.
type updateFixture struct {
	*harness
	path     string
	requests int
	// sums, when set, replaces the release's real checksums.
	sums string
}

const newProgram = "the new portico"

func newUpdateFixture(t *testing.T, current, latest, input string, interactive bool) *updateFixture {
	t.Helper()
	f := &updateFixture{harness: newHarness(t, input, interactive)}
	old := version
	version = current
	t.Cleanup(func() { version = old })

	f.path = filepath.Join(t.TempDir(), "portico")
	if err := os.WriteFile(f.path, []byte("the old portico"), 0o755); err != nil {
		t.Fatal(err)
	}
	f.executable = func() (string, error) { return f.path, nil }

	var archive bytes.Buffer
	zipped := gzip.NewWriter(&archive)
	files := tar.NewWriter(zipped)
	files.WriteHeader(&tar.Header{Name: "portico", Mode: 0o755, Size: int64(len(newProgram)), Typeflag: tar.TypeReg})
	files.Write([]byte(newProgram))
	files.Close()
	zipped.Close()
	sum := sha256.Sum256(archive.Bytes())

	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.requests++
		switch {
		case r.URL.Path == "/releases/latest":
			http.Redirect(w, r, "/releases/tag/"+latest, http.StatusFound)
		case strings.HasSuffix(r.URL.Path, "/checksums.txt") && strings.Contains(r.URL.Path, "/"+latest+"/"):
			if f.sums != "" {
				fmt.Fprint(w, f.sums)
				return
			}
			fmt.Fprintf(w, "%s  portico_linux_amd64.tar.gz\n", hex.EncodeToString(sum[:]))
		case strings.HasSuffix(r.URL.Path, "/"+latest+"/portico_linux_amd64.tar.gz"):
			w.Write(archive.Bytes())
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(server.Close)
	f.updater = func() *selfupdate.Updater {
		return &selfupdate.Updater{Base: server.URL, GOOS: "linux", GOARCH: "amd64"}
	}
	return f
}

func (f *updateFixture) installed() string {
	f.t.Helper()
	raw, err := os.ReadFile(f.path)
	if err != nil {
		f.t.Fatal(err)
	}
	return string(raw)
}

func TestUpdateInstallsTheNewestVersion(t *testing.T) {
	f := newUpdateFixture(t, "0.1.1", "v0.2.0", "", false)
	// This computer set a dashboard up and keeps a background connection, so both need
	// bringing up to date afterwards.
	statePath, err := (&commonFlags{name: "portico"}).resolveState()
	if err != nil {
		t.Fatal(err)
	}
	if err := setup.SaveState(statePath, &setup.State{Version: 2, InstallID: "0123456789abcdef", Name: "portico", Hostname: "portico.example.com"}); err != nil {
		t.Fatal(err)
	}
	f.service.installed, f.service.running = true, true

	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	if got := f.installed(); got != newProgram {
		t.Fatalf("the installed program is %q", got)
	}
	contains(t, f.out.String(),
		"Downloaded Portico 0.2.0 and checked it against the release's checksum",
		"Portico is now 0.2.0 (it was 0.1.1)",
		"portico init", "portico.example.com",
		"portico up --background", "still runs the old version")
	if f.service.installs != 0 {
		t.Fatal("the update restarted the background connection itself, which could drop the options it was started with")
	}
}

func TestUpdateWhenAlreadyNewest(t *testing.T) {
	f := newUpdateFixture(t, "0.2.0", "v0.2.0", "", false)
	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Portico 0.2.0 is the newest version")
	if f.installed() != "the old portico" || f.requests != 1 {
		t.Fatalf("something was downloaded or changed (%d requests)", f.requests)
	}
}

func TestUpdateCheckChangesNothing(t *testing.T) {
	f := newUpdateFixture(t, "0.1.1", "v0.2.0", "", false)
	if code := f.run("update", "--check"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Portico 0.2.0 is available. This computer has 0.1.1.", "portico update")
	if f.installed() != "the old portico" || f.requests != 1 {
		t.Fatalf("--check downloaded or changed something (%d requests)", f.requests)
	}
}

func TestUpdateAsksBeforeReplacingASourceBuild(t *testing.T) {
	// With nobody to ask, it changes nothing and says how to go ahead.
	f := newUpdateFixture(t, "dev", "v0.2.0", "", false)
	if code := f.run("update"); code == 0 {
		t.Fatalf("a source build was replaced without asking\n%s", f.out)
	}
	contains(t, f.errs.String(), "built from source", "--yes")
	if f.installed() != "the old portico" {
		t.Fatal("the program was changed")
	}

	// Declining changes nothing.
	f = newUpdateFixture(t, "dev", "v0.2.0", "n\n", true)
	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Nothing was changed.")
	if f.installed() != "the old portico" {
		t.Fatal("the program was changed after the answer no")
	}

	// --yes goes ahead.
	f = newUpdateFixture(t, "dev", "v0.2.0", "", false)
	if code := f.run("update", "--yes"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Portico is now 0.2.0")
	if f.installed() != newProgram {
		t.Fatal("the program was not replaced")
	}
}

func TestUpdateRefusesADownloadThatFailsItsChecksum(t *testing.T) {
	f := newUpdateFixture(t, "0.1.1", "v0.2.0", "", false)
	f.sums = strings.Repeat("0", 64) + "  portico_linux_amd64.tar.gz\n"
	if code := f.run("update"); code == 0 {
		t.Fatalf("a download with the wrong checksum was installed\n%s", f.out)
	}
	contains(t, f.errs.String(), "did not match the checksum", "Nothing was changed")
	if f.installed() != "the old portico" {
		t.Fatal("the program was changed")
	}
	if left, _ := filepath.Glob(filepath.Join(filepath.Dir(f.path), ".portico-*")); len(left) != 0 {
		t.Fatalf("temporary files were left behind: %v", left)
	}
}

func TestUpdateToANamedVersion(t *testing.T) {
	// Going back to an older version is allowed when it is asked for by name.
	f := newUpdateFixture(t, "0.3.0", "v0.2.0", "", false)
	if code := f.run("update", "--version", "0.2.0"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Portico is now 0.2.0 (it was 0.3.0)")

	// One that does not exist changes nothing.
	f = newUpdateFixture(t, "0.1.1", "v0.2.0", "", false)
	if code := f.run("update", "--version", "9.9.9"); code == 0 {
		t.Fatal("a version that does not exist was accepted")
	}
	contains(t, f.errs.String(), "There is no Portico 9.9.9")
	if code := f.run("update", "--version", "latest"); code != 2 {
		t.Fatalf("exit %d for a version that is not one", code)
	}
}

func TestUpdateWhereItMayNotWrite(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root may write anywhere")
	}
	f := newUpdateFixture(t, "0.1.1", "v0.2.0", "", false)
	dir := filepath.Dir(f.path)
	if err := os.Chmod(dir, 0o555); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.Chmod(dir, 0o755) })
	if code := f.run("update"); code == 0 {
		t.Fatalf("exit 0\n%s", f.out)
	}
	contains(t, f.errs.String(), "not allowed to change", "sudo portico update")
}

// dashboardFrom records, on this computer, a dashboard published from the given bundle.
func (f *updateFixture) dashboardFrom(hash, from string) {
	f.t.Helper()
	f.setUp("portico.example.com")
	state, err := setup.LoadState(f.statePath())
	if err != nil || state == nil {
		f.t.Fatalf("no state: %v", err)
	}
	state.DashboardHash, state.DashboardVersion = hash, from
	if err := setup.SaveState(f.statePath(), state); err != nil {
		f.t.Fatal(err)
	}
}

func TestUpdateAlsoUpdatesTheDashboard(t *testing.T) {
	// After installing a new portico, the new one is asked to look at the dashboard:
	// only it knows which dashboard it carries.
	f := newUpdateFixture(t, "0.1.1", "v0.2.0", "", true)
	f.dashboardFrom("0123456789abcdef", "0.1.1")
	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	if len(f.ran) != 1 || !strings.HasSuffix(f.ran[0], string(filepath.Separator)+"portico init") {
		t.Fatalf("ran %q, want the new portico's init", f.ran)
	}
	if f.installed() != newProgram {
		t.Fatal("init was run before the new program was in place")
	}

	// A computer that did not set Portico up has no dashboard to update.
	f = newUpdateFixture(t, "0.1.1", "v0.2.0", "", true)
	if code := f.run("update"); code != 0 || len(f.ran) != 0 {
		t.Fatalf("exit %d, ran %q", code, f.ran)
	}

	// --no-dashboard leaves it, and says how to do it later.
	f = newUpdateFixture(t, "0.1.1", "v0.2.0", "", true)
	f.dashboardFrom("0123456789abcdef", "0.1.1")
	if code := f.run("update", "--no-dashboard"); code != 0 || len(f.ran) != 0 {
		t.Fatalf("exit %d, ran %q", code, f.ran)
	}
	contains(t, f.out.String(), "portico init")

	// If updating the dashboard fails, the command is still updated, and it says so.
	f = newUpdateFixture(t, "0.1.1", "v0.2.0", "", true)
	f.dashboardFrom("0123456789abcdef", "0.1.1")
	f.ranErr = errors.New("exit status 1")
	if code := f.run("update"); code == 0 {
		t.Fatal("a failed dashboard update was reported as success")
	}
	contains(t, f.out.String(), "Portico is now 0.2.0", "The dashboard was not updated.")
}

func TestUpdateWithTheNewestCommandStillChecksTheDashboard(t *testing.T) {
	// The command is the newest, but the dashboard was published by an older one.
	f := newUpdateFixture(t, "0.2.0", "v0.2.0", "n\n", true)
	f.dashboardFrom("0123456789abcdef", "0.1.1")
	f.fakeCloudflare(zone("example.com", "active"))
	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "Portico 0.2.0 is the newest version", "Your dashboard is older than this portico.",
		"The dashboard there is from Portico 0.1.1. This replaces it with the one from 0.2.0.", "Go ahead?", "Nothing was changed.")

	// With both current there is nothing to say and no login.
	f = newUpdateFixture(t, "0.2.0", "v0.2.0", "", true)
	f.dashboardFrom(bundle.Hash(), "0.2.0")
	if code := f.run("update"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	if strings.Contains(f.out.String(), "dashboard") {
		t.Fatalf("the dashboard was mentioned though it is current:\n%s", f.out)
	}

	// --check never changes anything, but does say the dashboard is behind.
	f = newUpdateFixture(t, "0.2.0", "v0.2.0", "", true)
	f.dashboardFrom("0123456789abcdef", "0.1.1")
	if code := f.run("update", "--check"); code != 0 {
		t.Fatalf("exit %d\n%s%s", code, f.out, f.errs)
	}
	contains(t, f.out.String(), "portico init")
}
