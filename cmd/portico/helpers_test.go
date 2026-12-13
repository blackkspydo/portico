package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/selfupdate"
	"github.com/blackkspydo/portico/internal/service"
	"github.com/blackkspydo/portico/internal/ui"
)

// lockedBuffer is a buffer that a step's own goroutine and the test can both use.
type lockedBuffer struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (b *lockedBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *lockedBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

// isolate points the config directory at a temporary one, so no test reads or changes
// the real user's Portico files.
func isolate(t *testing.T) string {
	t.Helper()
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(home, ".config"))
	t.Setenv("AppData", filepath.Join(home, "AppData"))
	t.Setenv("PORTICO_CF_API_TOKEN", "")
	return home
}

// harness is an app whose every way out to the real world is a fake.
type harness struct {
	*app
	t      *testing.T
	out    *lockedBuffer
	errs   *lockedBuffer
	home   string
	clock  time.Time
	opened []string
	// ran lists the other copies of portico that were run, and ranErr is how they end.
	ran     []string
	ranErr  error
	service *fakeService
	// cloudflared is where the pretend cloudflared is. Empty means it is not installed.
	cloudflared string
	downloads   int
	// agentRuns counts calls of the pretend agent, and agent is what it does.
	agentRuns int
	agent     func(ctx context.Context, o agent.RunOptions) error
}

var testNow = time.Date(2026, 12, 13, 14, 2, 11, 0, time.Local)

// newHarness makes an app that reads input as if typed. interactive says whether the
// app should believe a person is at a terminal.
func newHarness(t *testing.T, input string, interactive bool) *harness {
	t.Helper()
	h := &harness{t: t, out: &lockedBuffer{}, errs: &lockedBuffer{}, clock: testNow, service: &fakeService{}}
	h.home = isolate(t)
	h.cloudflared = "/opt/tools/cloudflared"
	a := newApp(strings.NewReader(input), h.out, h.errs)
	a.ask = ui.NewPrompter(a.out, strings.NewReader(input), interactive)
	a.openBrowser = func(url string) error {
		h.opened = append(h.opened, url)
		return nil
	}
	a.newService = func(cfg service.Config) (service.Manager, error) {
		h.service.cfg = cfg
		return h.service, nil
	}
	a.executable = func() (string, error) { return "/usr/local/bin/portico", nil }
	a.cloudflaredDir = func() (string, error) { return filepath.Join(h.home, "portico-bin"), nil }
	a.findCloudflared = func(string) string { return h.cloudflared }
	a.cloudflaredVersion = func(context.Context, string) (string, error) { return "2026.12.0", nil }
	a.canDownloadCloudflared = true
	a.downloadCloudflared = func(_ context.Context, dir string, progress func(done, total int64)) (string, error) {
		h.downloads++
		progress(50, 100)
		progress(100, 100)
		h.cloudflared = filepath.Join(dir, "cloudflared")
		return h.cloudflared, nil
	}
	// Stands in for cloudflare.com as the place to read the time from.
	clock := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Date", h.clock.UTC().Format(http.TimeFormat))
	}))
	t.Cleanup(clock.Close)
	a.clockURL = clock.URL
	a.dial = func(context.Context, string, string) (net.Conn, error) {
		client, server := net.Pipe()
		server.Close()
		return client, nil
	}
	a.runPortico = func(_ context.Context, path string, args ...string) error {
		h.ran = append(h.ran, path+" "+strings.Join(args, " "))
		return h.ranErr
	}
	a.updater = func() *selfupdate.Updater {
		t.Fatal("this test must not look for updates")
		return nil
	}
	a.connect = func(context.Context) (*session, error) {
		return nil, errors.New("this test must not log in to Cloudflare")
	}
	a.now = func() time.Time { return h.clock }
	// Waiting takes no time, but the clock still moves, so deadlines are reached.
	a.sleep = func(ctx context.Context, d time.Duration) error {
		h.clock = h.clock.Add(d)
		return ctx.Err()
	}
	a.runAgent = func(ctx context.Context, o agent.RunOptions) error {
		h.agentRuns++
		if h.agent == nil {
			return errors.New("this test did not expect the agent to run")
		}
		return h.agent(ctx, o)
	}
	a.startWait = 3 * time.Second
	h.app = a
	return h
}

// run runs one command line and returns the exit status.
func (h *harness) run(args ...string) int {
	h.t.Helper()
	return h.app.main(context.Background(), args)
}

func (h *harness) identityPath() string {
	path, err := agent.DefaultIdentityPath()
	if err != nil {
		h.t.Fatal(err)
	}
	return path
}

// pairWith saves an identity that is already paired with dashboard.
func (h *harness) pairWith(dashboard *fakeDashboard, name string) *agent.Identity {
	h.t.Helper()
	id, err := agent.NewIdentity(dashboard.URL, name)
	if err != nil {
		h.t.Fatal(err)
	}
	id.MachineID = "00000000000000aa"
	if err := agent.SaveIdentity(h.identityPath(), id); err != nil {
		h.t.Fatal(err)
	}
	return id
}

func same(t *testing.T, got, want string) {
	t.Helper()
	if got != want {
		t.Fatalf("output differs.\n--- got ---\n%s\n--- want ---\n%s", got, want)
	}
}

func contains(t *testing.T, got string, wants ...string) {
	t.Helper()
	for _, want := range wants {
		if !strings.Contains(got, want) {
			t.Fatalf("output is missing %q.\n--- got ---\n%s", want, got)
		}
	}
}

// --- A pretend background service ----------------------------------------------------

type fakeService struct {
	cfg        service.Config
	installed  bool
	running    bool
	since      time.Time
	detail     string
	installs   int
	uninstalls int
	installErr error
	result     service.Result
	// onInstall runs when the service is installed, in place of the service starting.
	onInstall func()
}

func (f *fakeService) Kind() string { return "pretend service" }

func (f *fakeService) Install(context.Context) (service.Result, error) {
	if f.installErr != nil {
		return service.Result{}, f.installErr
	}
	f.installs++
	f.installed, f.running = true, true
	if f.onInstall != nil {
		f.onInstall()
	}
	return f.result, nil
}

func (f *fakeService) Uninstall(context.Context) error {
	if !f.installed {
		return service.ErrNotInstalled
	}
	f.uninstalls++
	f.installed, f.running = false, false
	return nil
}

func (f *fakeService) Status(context.Context) (service.Status, error) {
	return service.Status{Kind: f.Kind(), Installed: f.installed, Running: f.running, Since: f.since, Detail: f.detail}, nil
}

// --- A pretend dashboard -------------------------------------------------------------

// fakeDashboard answers the way the dashboard Worker does, as far as the command line
// can tell: a login in front of everything but the machine path.
type fakeDashboard struct {
	URL string

	mu sync.Mutex
	// code is the pairing code that will be accepted.
	code string
	// status is what the dashboard says of the machine: "" (unknown), "pending" or "active".
	status string
	// approveOnHello makes the machine approved once it has checked in this many times.
	approveOnHello int
	hellos         int
	// loginEverywhere puts the login in front of the machine path too.
	loginEverywhere bool
	// open serves the dashboard with no login at all.
	open bool
	// date, when set, is the time the dashboard says it is.
	date time.Time
}

func newDashboard(t *testing.T) *fakeDashboard {
	t.Helper()
	d := &fakeDashboard{code: "ABCDE-FGHJK"}
	server := httptest.NewServer(http.HandlerFunc(d.serve))
	t.Cleanup(server.Close)
	d.URL = server.URL
	return d
}

func (d *fakeDashboard) set(change func()) {
	d.mu.Lock()
	defer d.mu.Unlock()
	change()
}

func (d *fakeDashboard) serve(w http.ResponseWriter, r *http.Request) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if !d.date.IsZero() {
		w.Header().Set("Date", d.date.UTC().Format(http.TimeFormat))
	}
	reply := func(status int, body any) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		json.NewEncoder(w).Encode(body)
	}
	login := func() {
		w.Header().Set("Location", "https://home.cloudflareaccess.com/cdn-cgi/access/login")
		w.WriteHeader(http.StatusFound)
	}
	machinePath := strings.HasPrefix(r.URL.Path, "/agent/")
	switch {
	case !machinePath && d.open:
		io.WriteString(w, "<html>dashboard</html>")
	case !machinePath || d.loginEverywhere:
		login()
	case r.Method != http.MethodPost:
		reply(http.StatusMethodNotAllowed, map[string]string{"error": "method-not-allowed"})
	case r.URL.Path == "/agent/pair":
		var body struct{ Code, Name string }
		json.NewDecoder(r.Body).Decode(&body)
		if body.Code != d.code {
			reply(http.StatusForbidden, map[string]string{"error": "bad-code"})
			return
		}
		key, _ := base64.RawURLEncoding.DecodeString(r.Header.Get("X-Portico-Public-Key"))
		sum := sha256.Sum256(key)
		text := hex.EncodeToString(sum[:8])
		if d.status == "" {
			d.status = "pending"
		}
		reply(http.StatusOK, map[string]string{
			"machineId": "00000000000000aa", "name": body.Name, "status": d.status,
			"fingerprint": text[0:4] + "-" + text[4:8] + "-" + text[8:12] + "-" + text[12:16],
		})
	case r.URL.Path == "/agent/hello":
		if d.status == "" {
			reply(http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		d.hellos++
		if d.approveOnHello > 0 && d.hellos >= d.approveOnHello {
			d.status = "active"
		}
		reply(http.StatusOK, map[string]string{"name": "pi", "status": d.status})
	default:
		reply(http.StatusNotFound, map[string]string{"error": "not-found"})
	}
}

// --- The earlier entry points, as the first tests call them --------------------------

func legacyApp(in io.Reader, out io.Writer) *app {
	a := newApp(in, out, out)
	// These tests never get as far as the background service. If one ever does, it must
	// not reach the real one.
	a.newService = func(service.Config) (service.Manager, error) { return &fakeService{}, nil }
	return a
}

func runAgentPair(ctx context.Context, args []string, in io.Reader, out io.Writer) error {
	return legacyApp(in, out).cmdAgentPair(ctx, args)
}

func runAgentRun(ctx context.Context, args []string, out io.Writer) error {
	return legacyApp(strings.NewReader(""), out).cmdAgentRun(ctx, args)
}

func runAgentForget(args []string, out io.Writer) error {
	return legacyApp(strings.NewReader(""), out).cmdAgentForget(context.Background(), args)
}
