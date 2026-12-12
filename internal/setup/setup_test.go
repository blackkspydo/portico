package setup

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/blackkspydo/portico/internal/cf"
)

// fakeCloudflare is an in-memory stand-in for the endpoints setup calls. It records
// every change in order, which is what the ordering tests assert on.
type fakeCloudflare struct {
	mu sync.Mutex

	noZeroTrust bool
	failAttach  bool
	failUpload  bool
	dnsRecords  []string // hostnames with a record
	apps        map[string]map[string]any
	policies    map[string]map[string]any
	databases   map[string]string // id -> name
	workers     map[string]map[string]any
	domains     map[string]string // id -> hostname
	changes     []string
	nextID      int
}

func newFake() *fakeCloudflare {
	return &fakeCloudflare{
		apps: map[string]map[string]any{}, policies: map[string]map[string]any{},
		databases: map[string]string{}, workers: map[string]map[string]any{}, domains: map[string]string{},
	}
}

func (f *fakeCloudflare) id(prefix string) string {
	f.nextID++
	return fmt.Sprintf("%s-%d", prefix, f.nextID)
}

func (f *fakeCloudflare) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	f.mu.Lock()
	defer f.mu.Unlock()

	ok := func(result any) {
		_ = json.NewEncoder(w).Encode(map[string]any{"success": true, "errors": []any{}, "result": result})
	}
	fail := func(status int, message string) {
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(map[string]any{"success": false, "errors": []map[string]any{{"code": 1000, "message": message}}})
	}
	body := map[string]any{}
	if strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		_ = json.NewDecoder(r.Body).Decode(&body)
	}
	if r.Header.Get("Authorization") != "Bearer test-token" {
		fail(http.StatusUnauthorized, "bad token")
		return
	}
	path := strings.TrimPrefix(r.URL.Path, "/accounts/acct-1")
	route := r.Method + " " + path
	last := path[strings.LastIndex(path, "/")+1:]

	switch {
	case route == "GET /access/organizations":
		if f.noZeroTrust {
			fail(http.StatusNotFound, "access.api.error.not_found")
			return
		}
		ok(map[string]string{"auth_domain": "team.cloudflareaccess.com"})
	case route == "GET /zones/zone-1/dns_records":
		var out []map[string]string
		for _, name := range f.dnsRecords {
			if name == r.URL.Query().Get("name") {
				out = append(out, map[string]string{"id": "rec", "name": name})
			}
		}
		ok(out)

	case route == "GET /access/apps":
		out := []map[string]any{}
		for _, app := range f.apps {
			out = append(out, app)
		}
		ok(out)
	case route == "POST /access/apps":
		body["id"], body["aud"] = f.id("app"), "aud-123"
		f.apps[body["id"].(string)] = body
		f.changes = append(f.changes, "create app")
		ok(body)
	case strings.HasPrefix(path, "/access/apps/"):
		app, found := f.apps[last]
		switch {
		case !found:
			fail(http.StatusNotFound, "no app")
		case r.Method == http.MethodGet:
			ok(app)
		case r.Method == http.MethodPut:
			body["id"], body["aud"] = last, app["aud"]
			f.apps[last] = body
			f.changes = append(f.changes, "update app")
			ok(body)
		case r.Method == http.MethodDelete:
			delete(f.apps, last)
			f.changes = append(f.changes, "delete app")
			ok(nil)
		}
	case route == "POST /access/policies":
		body["id"] = f.id("policy")
		f.policies[body["id"].(string)] = body
		f.changes = append(f.changes, "create policy")
		ok(body)
	case strings.HasPrefix(path, "/access/policies/"):
		if _, found := f.policies[last]; !found {
			fail(http.StatusNotFound, "no policy")
			return
		}
		if r.Method == http.MethodDelete {
			delete(f.policies, last)
			f.changes = append(f.changes, "delete policy")
		} else {
			f.policies[last] = body
			f.changes = append(f.changes, "update policy")
		}
		ok(nil)

	case route == "GET /d1/database":
		out := []map[string]string{}
		for id, name := range f.databases {
			out = append(out, map[string]string{"uuid": id, "name": name})
		}
		ok(out)
	case route == "POST /d1/database":
		id := f.id("db")
		f.databases[id] = body["name"].(string)
		f.changes = append(f.changes, "create database")
		ok(map[string]string{"uuid": id, "name": body["name"].(string)})
	case strings.HasSuffix(path, "/query"):
		ok([]map[string]bool{{"success": true}})
	case strings.HasPrefix(path, "/d1/database/"):
		if _, found := f.databases[last]; !found {
			fail(http.StatusNotFound, "no database")
			return
		}
		if r.Method == http.MethodDelete {
			delete(f.databases, last)
			f.changes = append(f.changes, "delete database")
		}
		ok(map[string]string{"uuid": last})

	case route == "GET /workers/scripts":
		out := []map[string]string{}
		for name := range f.workers {
			out = append(out, map[string]string{"id": name})
		}
		ok(out)
	case strings.HasSuffix(path, "/settings"):
		name := strings.TrimSuffix(strings.TrimPrefix(path, "/workers/scripts/"), "/settings")
		ok(map[string]any{"bindings": f.workers[name]["bindings"]})
	case strings.HasSuffix(path, "/subdomain"):
		f.changes = append(f.changes, "disable workers.dev")
		ok(nil)
	case strings.HasPrefix(path, "/workers/scripts/") && r.Method == http.MethodPut:
		if f.failUpload {
			fail(http.StatusBadGateway, "upload failed")
			return
		}
		_, params, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
		reader := multipart.NewReader(r.Body, params["boundary"])
		meta := map[string]any{}
		for {
			part, err := reader.NextPart()
			if err != nil {
				break
			}
			data, _ := io.ReadAll(part)
			if part.FormName() == "metadata" {
				_ = json.Unmarshal(data, &meta)
			} else {
				meta["module_type"] = part.Header.Get("Content-Type")
				meta["module_bytes"] = len(data)
			}
		}
		f.workers[last] = meta
		f.changes = append(f.changes, "upload worker")
		ok(nil)
	case strings.HasPrefix(path, "/workers/scripts/") && r.Method == http.MethodDelete:
		if _, found := f.workers[last]; !found {
			fail(http.StatusNotFound, "no worker")
			return
		}
		delete(f.workers, last)
		f.changes = append(f.changes, "delete worker")
		ok(nil)

	case route == "GET /workers/domains":
		out := []map[string]string{}
		for id, hostname := range f.domains {
			if hostname == r.URL.Query().Get("hostname") {
				out = append(out, map[string]string{"id": id, "hostname": hostname, "service": "other"})
			}
		}
		ok(out)
	case route == "PUT /workers/domains":
		if f.failAttach {
			fail(http.StatusConflict, "hostname already has externally managed DNS records")
			return
		}
		id := f.id("domain")
		f.domains[id] = body["hostname"].(string)
		f.changes = append(f.changes, "attach domain")
		ok(map[string]string{"id": id, "hostname": body["hostname"].(string)})
	case strings.HasPrefix(path, "/workers/domains/") && r.Method == http.MethodDelete:
		if _, found := f.domains[last]; !found {
			fail(http.StatusNotFound, "no domain")
			return
		}
		delete(f.domains, last)
		f.changes = append(f.changes, "detach domain")
		ok(nil)
	default:
		fail(http.StatusNotImplemented, "fake has no route "+route)
	}
}

type harness struct {
	fake      *fakeCloudflare
	installer *Installer
	opts      Options
}

func newHarness(t *testing.T) *harness {
	t.Helper()
	fake := newFake()
	server := httptest.NewServer(fake)
	t.Cleanup(server.Close)
	client := cf.New("test-token")
	client.BaseURL = server.URL
	installer := NewInstaller(client, io.Discard)
	installer.Wait = func(context.Context, time.Duration) error { return nil }
	installer.GateTimeout = time.Second
	installer.Probe = func(context.Context, string) (int, string, error) {
		return http.StatusFound, "https://team.cloudflareaccess.com/cdn-cgi/access/login/home.example.com", nil
	}
	return &harness{fake: fake, installer: installer, opts: Options{
		Name:       "portico",
		Zone:       cf.Zone{ID: "zone-1", Name: "example.com", Account: cf.Account{ID: "acct-1"}},
		Hostname:   "home.example.com",
		OwnerEmail: "Owner@Example.com",
		Version:    "test",
		StatePath:  filepath.Join(t.TempDir(), "state.json"),
	}}
}

func (h *harness) changes() string { return strings.Join(h.fake.changes, ", ") }

func TestInitPutsTheLoginGateUpBeforeTheAddress(t *testing.T) {
	h := newHarness(t)
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	want := "create database, create policy, create app, upload worker, disable workers.dev, attach domain"
	if h.changes() != want {
		t.Fatalf("order of changes:\n got %s\nwant %s", h.changes(), want)
	}

	worker := h.fake.workers["portico"]
	bindings := map[string]string{}
	for _, raw := range worker["bindings"].([]any) {
		binding := raw.(map[string]any)
		value, _ := binding["text"].(string)
		if binding["type"] == "d1" {
			value = binding["id"].(string)
		}
		bindings[binding["name"].(string)] = value
	}
	for name, want := range map[string]string{
		"DB": state.D1DatabaseID, "ACCESS_TEAM_DOMAIN": "team.cloudflareaccess.com", "ACCESS_AUD": "aud-123",
		"OWNER_EMAIL": "owner@example.com", "PORTICO_HOSTNAME": "home.example.com",
	} {
		if bindings[name] != want {
			t.Errorf("binding %s = %q, want %q", name, bindings[name], want)
		}
	}
	if worker["module_type"] != "application/javascript+module" || worker["module_bytes"].(int) == 0 {
		t.Errorf("worker module was not uploaded as an ES module: %v", worker)
	}
	if keep, _ := json.Marshal(worker["keep_bindings"]); !strings.Contains(string(keep), "secret_text") {
		t.Errorf("re-uploads would drop secrets: keep_bindings = %s", keep)
	}

	app := h.fake.apps[state.AccessAppID]
	policy := h.fake.policies[state.AccessPolicyID]
	if app["domain"] != "home.example.com" || !strings.Contains(fmt.Sprint(policy["include"]), "owner@example.com") {
		t.Errorf("login gate is wrong: app=%v policy=%v", app, policy)
	}

	saved, err := LoadState(h.opts.StatePath)
	if err != nil || saved == nil || *saved != *state {
		t.Fatalf("state on disk does not match: %+v, %v", saved, err)
	}
}

func TestInitAgainUpdatesInPlace(t *testing.T) {
	h := newHarness(t)
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if want := "update policy, update app, upload worker, disable workers.dev"; h.changes() != want {
		t.Fatalf("second run changes:\n got %s\nwant %s", h.changes(), want)
	}
	if len(h.fake.apps) != 1 || len(h.fake.policies) != 1 || len(h.fake.databases) != 1 || len(h.fake.domains) != 1 {
		t.Fatalf("second run duplicated something: %+v", h.fake)
	}

	moved := h.opts
	moved.Hostname = "other.example.com"
	if _, err := h.installer.Init(context.Background(), moved); err == nil || !strings.Contains(err.Error(), "uninstall") {
		t.Fatalf("moving an install without uninstalling should be refused, got %v", err)
	}
}

func TestInitRefusesToTouchWhatItDidNotCreate(t *testing.T) {
	cases := map[string]func(f *fakeCloudflare){
		"DNS record":     func(f *fakeCloudflare) { f.dnsRecords = []string{"home.example.com"} },
		"Worker address": func(f *fakeCloudflare) { f.domains["d"] = "home.example.com" },
		"login rule":     func(f *fakeCloudflare) { f.apps["a"] = map[string]any{"id": "a", "domain": "home.example.com"} },
		"Worker named":   func(f *fakeCloudflare) { f.workers["portico"] = map[string]any{} },
		"database named": func(f *fakeCloudflare) { f.databases["x"] = "portico" },
	}
	for want, arrange := range cases {
		h := newHarness(t)
		arrange(h.fake)
		_, err := h.installer.Init(context.Background(), h.opts)
		if err == nil || !strings.Contains(err.Error(), want) {
			t.Errorf("%s: got %v", want, err)
		}
		if len(h.fake.changes) != 0 {
			t.Errorf("%s: changed the account before refusing: %s", want, h.changes())
		}
	}
}

func TestInitStopsEarlyWithoutZeroTrustOrWithABadHostname(t *testing.T) {
	h := newHarness(t)
	h.fake.noZeroTrust = true
	if _, err := h.installer.Init(context.Background(), h.opts); !errors.Is(err, ErrZeroTrustNotReady) {
		t.Fatalf("got %v", err)
	}
	h.fake.noZeroTrust = false
	for _, hostname := range []string{"example.com", "a.b.example.com", "home.other.com", "*.example.com", "", "-home.example.com", "home-.example.com", "ho?me.example.com", "ho#me.example.com", "ho me.example.com"} {
		opts := h.opts
		opts.Hostname = hostname
		if _, err := h.installer.Init(context.Background(), opts); err == nil {
			t.Errorf("hostname %q should be refused", hostname)
		}
	}
	if len(h.fake.changes) != 0 {
		t.Fatalf("changed the account: %s", h.changes())
	}
}

func TestAFailedInitCanBeUninstalledAndKeepsTheDatabaseByDefault(t *testing.T) {
	h := newHarness(t)
	h.fake.failAttach = true
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil {
		t.Fatal("expected the address step to fail")
	}
	h.fake.changes = nil

	if err := h.installer.Uninstall(context.Background(), h.opts.StatePath, false); err != nil {
		t.Fatal(err)
	}
	if want := "delete worker, delete app, delete policy"; h.changes() != want {
		t.Fatalf("uninstall changes:\n got %s\nwant %s", h.changes(), want)
	}
	state, err := LoadState(h.opts.StatePath)
	if err != nil || state == nil || state.D1DatabaseID == "" || state.WorkerName != "" {
		t.Fatalf("state after uninstall should keep only the database: %+v, %v", state, err)
	}

	// A later init reuses the kept database.
	h.fake.failAttach = false
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(h.changes(), "create database") {
		t.Fatalf("init made a second database: %s", h.changes())
	}

	h.fake.changes = nil
	if err := h.installer.Uninstall(context.Background(), h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if want := "detach domain, delete worker, delete app, delete policy, delete database"; h.changes() != want {
		t.Fatalf("purge changes:\n got %s\nwant %s", h.changes(), want)
	}
	if state, _ := LoadState(h.opts.StatePath); state != nil {
		t.Fatalf("state file should be gone, got %+v", state)
	}
}

func TestInitFailsIfTheAddressAnswersWithoutALogin(t *testing.T) {
	h := newHarness(t)
	h.installer.Probe = func(context.Context, string) (int, string, error) { return http.StatusOK, "", nil }
	_, err := h.installer.Init(context.Background(), h.opts)
	if err == nil || !strings.Contains(err.Error(), "without asking for a login") || errors.Is(err, ErrNotConfirmed) {
		t.Fatalf("an open address must be a hard failure, got %v", err)
	}
	// What was created stays recorded so uninstall can take it down.
	if state, _ := LoadState(h.opts.StatePath); state == nil || state.WorkerDomainID == "" {
		t.Fatalf("state lost after failure: %+v", state)
	}
}

func TestInitReportsAnUnconfirmedGateSeparatelyFromSuccess(t *testing.T) {
	h := newHarness(t)
	h.installer.GateTimeout = 0
	h.installer.Probe = func(context.Context, string) (int, string, error) {
		return 0, "", errors.New("no such host")
	}
	state, err := h.installer.Init(context.Background(), h.opts)
	if !errors.Is(err, ErrNotConfirmed) || state == nil {
		t.Fatalf("got state=%v err=%v", state, err)
	}

	cancelled, cancel := context.WithCancel(context.Background())
	h.installer.GateTimeout = time.Minute
	h.installer.Wait = func(ctx context.Context, _ time.Duration) error { cancel(); return ctx.Err() }
	if _, err := h.installer.Init(cancelled, h.opts); !errors.Is(err, context.Canceled) {
		t.Fatalf("an interrupted run must not report success, got %v", err)
	}
}

func TestAStateFileCannotBeReusedUnderAnotherName(t *testing.T) {
	h := newHarness(t)
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	// Someone else's Worker, which a renamed run must neither overwrite nor later delete.
	h.fake.workers["billing"] = map[string]any{"bindings": []any{}}
	h.fake.changes = nil
	renamed := h.opts
	renamed.Name = "billing"
	if _, err := h.installer.Init(context.Background(), renamed); err == nil || !strings.Contains(err.Error(), "belongs to the install named") {
		t.Fatalf("got %v", err)
	}
	if len(h.fake.changes) != 0 {
		t.Fatalf("changed the account: %s", h.changes())
	}
}

func TestAFailedUploadDoesNotClaimTheWorker(t *testing.T) {
	h := newHarness(t)
	h.fake.failUpload = true
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil {
		t.Fatal("expected the upload to fail")
	}
	// Before the retry, someone else creates a Worker with the same name.
	h.fake.failUpload = false
	h.fake.workers["portico"] = map[string]any{"bindings": []any{
		map[string]any{"type": "plain_text", "name": "PORTICO_INSTALL_ID", "text": "another-install"},
	}}
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil || !strings.Contains(err.Error(), "Worker named") {
		t.Fatalf("retry should refuse the foreign Worker, got %v", err)
	}
	if err := h.installer.Uninstall(context.Background(), h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(h.changes(), "upload worker") || strings.Contains(h.changes(), "delete worker") {
		t.Fatalf("touched a Worker this install never created: %s", h.changes())
	}
}

func TestAnUploadThatWasNotRecordedIsRecognisedOnRetry(t *testing.T) {
	h := newHarness(t)
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	// Simulate a crash after the upload and before it was recorded.
	state.WorkerName, state.WorkerDomainID = "", ""
	h.fake.domains = map[string]string{}
	if err := SaveState(h.opts.StatePath, state); err != nil {
		t.Fatal(err)
	}
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatalf("retry should recognise its own Worker by its install id: %v", err)
	}
}

func TestInitRefusesBeforeCreatingAnythingWhenStateCannotBeWritten(t *testing.T) {
	h := newHarness(t)
	h.opts.StatePath = filepath.Join(t.TempDir(), "state.json", "under-a-file")
	if err := os.WriteFile(filepath.Dir(h.opts.StatePath), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil {
		t.Fatal("expected an error")
	}
	if len(h.fake.changes) != 0 {
		t.Fatalf("created resources with nowhere to record them: %s", h.changes())
	}
}

func TestAfterUninstallKeepingDataAnotherHostnameCanBeChosen(t *testing.T) {
	h := newHarness(t)
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if err := h.installer.Uninstall(context.Background(), h.opts.StatePath, false); err != nil {
		t.Fatal(err)
	}
	moved := h.opts
	moved.Hostname = "portal.example.com"
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), moved); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(h.changes(), "create database") {
		t.Fatalf("the kept database was not reused: %s", h.changes())
	}
}
