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

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/bundle"
	"github.com/blackkspydo/portico/internal/cf"
)

// fakeCloudflare is an in-memory stand-in for the endpoints setup calls. It records
// every change in order, which is what the ordering tests assert on.
type fakeCloudflare struct {
	mu sync.Mutex

	noZeroTrust bool
	failAttach  bool
	failUpload  bool
	denyTokens  bool
	tokens      map[string][]any // id -> policies
	secrets     map[string]string
	machines    map[string]map[string]any // public key -> row
	rules       []map[string]any          // nil until the zone has a rate limiting rule list
	denyRules   bool
	tunnels     map[string]string // id -> name
	denyTunnels bool
	tokenSeq    int
	dnsRecords  []string // hostnames with a record
	apps        map[string]map[string]any
	policies    map[string]map[string]any
	databases   map[string]string // id -> name
	workers     map[string]map[string]any
	domains     map[string]string // id -> hostname
	changes     []string
	nextID      int

	// What the dashboard's database lists, and what exists for it in the domain.
	services  []map[string]any
	devices   []map[string]any
	certHosts []string
	revoked   []string
}

func newFake() *fakeCloudflare {
	return &fakeCloudflare{
		apps: map[string]map[string]any{}, policies: map[string]map[string]any{},
		databases: map[string]string{}, workers: map[string]map[string]any{}, domains: map[string]string{},
		tokens: map[string][]any{}, secrets: map[string]string{}, machines: map[string]map[string]any{}, tunnels: map[string]string{},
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
	case strings.HasPrefix(path, "/cfd_tunnel"):
		switch {
		case f.denyTunnels:
			fail(http.StatusForbidden, "not allowed")
		case r.Method == http.MethodGet:
			out := []map[string]string{}
			for id, name := range f.tunnels {
				if strings.HasPrefix(name, r.URL.Query().Get("include_prefix")) {
					out = append(out, map[string]string{"id": id, "name": name})
				}
			}
			ok(out)
		case strings.HasSuffix(path, "/connections"):
			ok(nil)
		default:
			delete(f.tunnels, last)
			f.changes = append(f.changes, "delete tunnel")
			ok(nil)
		}
	case route == "GET /access/organizations":
		if f.noZeroTrust {
			fail(http.StatusNotFound, "access.api.error.not_found")
			return
		}
		ok(map[string]string{"auth_domain": "team.cloudflareaccess.com"})
	case strings.HasPrefix(path, "/zones/zone-1/rulesets"):
		if f.denyRules {
			fail(http.StatusForbidden, "not allowed")
			return
		}
		listing := func() map[string]any { return map[string]any{"id": "rs-1", "rules": f.rules} }
		switch {
		case strings.HasSuffix(path, "/entrypoint") && r.Method == http.MethodGet:
			if f.rules == nil {
				fail(http.StatusNotFound, "no ruleset")
				return
			}
			ok(listing())
		case strings.HasSuffix(path, "/entrypoint") && r.Method == http.MethodPut:
			f.rules = []map[string]any{}
			for _, raw := range body["rules"].([]any) {
				rule := raw.(map[string]any)
				rule["id"] = f.id("rule")
				f.rules = append(f.rules, rule)
			}
			f.changes = append(f.changes, "create ruleset")
			ok(listing())
		case path == "/zones/zone-1/rulesets/rs-1/rules" && r.Method == http.MethodPost:
			body["id"] = f.id("rule")
			f.rules = append(f.rules, body)
			f.changes = append(f.changes, "add rule")
			ok(listing())
		default:
			kept := []map[string]any{}
			found := false
			for _, rule := range f.rules {
				switch {
				case rule["id"] != last:
					kept = append(kept, rule)
				case r.Method == http.MethodPatch:
					found = true
					body["id"] = last
					kept = append(kept, body)
					f.changes = append(f.changes, "update rule")
				default:
					found = true
					f.changes = append(f.changes, "delete rule")
				}
			}
			if !found {
				fail(http.StatusNotFound, "no rule")
				return
			}
			f.rules = kept
			ok(listing())
		}
	case route == "GET /zones/zone-1/dns_records":
		var out []map[string]string
		for _, name := range f.dnsRecords {
			if name == r.URL.Query().Get("name") {
				out = append(out, map[string]string{"id": "rec-" + name, "name": name})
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
		// Just enough of the machines table for AddThisMachine.
		sql, _ := body["sql"].(string)
		params, _ := body["params"].([]any)
		rows := []map[string]any{}
		switch {
		case strings.HasPrefix(sql, "INSERT INTO machines"):
			key := params[2].(string)
			if _, listed := f.machines[key]; !listed {
				f.machines[key] = map[string]any{"id": params[0], "name": params[1]}
			}
			f.machines[key]["status"] = "active"
			rows = append(rows, f.machines[key])
		case strings.HasPrefix(sql, "SELECT hostname, dns_record_id FROM services"):
			rows = append(rows, f.services...)
		case strings.HasPrefix(sql, "SELECT cert_id FROM devices"):
			rows = append(rows, f.devices...)
		case strings.HasPrefix(sql, "SELECT id FROM machines"):
			if row, listed := f.machines[params[0].(string)]; listed {
				rows = append(rows, row)
			}
		}
		ok([]map[string]any{{"success": true, "results": rows}})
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
	case route == "GET /tokens/permission_groups":
		if f.denyTokens {
			fail(http.StatusForbidden, "not allowed")
			return
		}
		ok([]map[string]any{
			{"id": "g-tunnel", "name": "Cloudflare Tunnel Write", "scopes": []string{"com.cloudflare.api.account"}},
			{"id": "g-dns", "name": "DNS Write", "scopes": []string{"com.cloudflare.api.account.zone"}},
			{"id": "g-ssl", "name": "SSL and Certificates Write", "scopes": []string{"com.cloudflare.api.account.zone"}},
			{"id": "g-ssl-acct", "name": "SSL and Certificates Write", "scopes": []string{"com.cloudflare.api.account"}},
			{"id": "g-waf", "name": "Zone WAF Write", "scopes": []string{"com.cloudflare.api.account.zone"}},
			{"id": "g-access", "name": "Access: Apps and Policies Write", "scopes": []string{"com.cloudflare.api.account"}},
		})
	case route == "POST /tokens":
		f.tokenSeq++
		id := fmt.Sprintf("token-%d", f.tokenSeq)
		f.tokens[id] = body["policies"].([]any)
		f.changes = append(f.changes, "create token")
		ok(map[string]string{"id": id, "status": "active", "value": "secret-value-" + id})
	case strings.HasPrefix(path, "/tokens/"):
		if _, found := f.tokens[last]; !found {
			fail(http.StatusNotFound, "no token")
			return
		}
		if r.Method == http.MethodDelete {
			delete(f.tokens, last)
			f.changes = append(f.changes, "delete token")
		}
		ok(map[string]string{"id": last, "status": "active"})
	case strings.HasSuffix(path, "/secrets"):
		f.secrets[body["name"].(string)] = body["text"].(string)
		f.changes = append(f.changes, "set secret")
		ok(nil)
	case strings.HasSuffix(path, "/settings"):
		name := strings.TrimSuffix(strings.TrimPrefix(path, "/workers/scripts/"), "/settings")
		bindings, _ := f.workers[name]["bindings"].([]any)
		for secret := range f.secrets {
			bindings = append(bindings[:len(bindings):len(bindings)], map[string]any{"type": "secret_text", "name": secret})
		}
		ok(map[string]any{"bindings": bindings})
	case strings.HasSuffix(path, "/subdomain"):
		f.changes = append(f.changes, "disable workers.dev")
		ok(nil)
	case strings.HasSuffix(path, "/schedules"):
		f.changes = append(f.changes, "set timer")
		ok(nil)
	case strings.HasPrefix(path, "/zones/zone-1/dns_records/") && r.Method == http.MethodDelete:
		kept := []string{}
		for _, name := range f.dnsRecords {
			if "rec-"+name != last {
				kept = append(kept, name)
			}
		}
		f.dnsRecords = kept
		f.changes = append(f.changes, "delete record "+strings.TrimPrefix(last, "rec-"))
		ok(nil)
	case path == "/zones/zone-1/certificate_authorities/hostname_associations":
		if r.Method == http.MethodPut {
			f.certHosts = []string{}
			for _, hostname := range body["hostnames"].([]any) {
				f.certHosts = append(f.certHosts, hostname.(string))
			}
			f.changes = append(f.changes, "set certificate hostnames")
		}
		ok(map[string]any{"hostnames": f.certHosts})
	case strings.HasPrefix(path, "/zones/zone-1/client_certificates/"):
		if last == "cert-gone" {
			// What Cloudflare says about a certificate that was revoked before.
			fail(http.StatusBadRequest, "Certificate is already deleted.")
			return
		}
		f.revoked = append(f.revoked, last)
		f.changes = append(f.changes, "revoke certificate")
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
	installer.Probe = func(_ context.Context, target string) (int, string, error) {
		if strings.Contains(target, "/agent/") {
			return http.StatusMethodNotAllowed, "", nil
		}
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
	want := "create database, create policy, create app, create policy, create app, create app, create ruleset, upload worker, disable workers.dev, set timer, create token, set secret, attach domain"
	if h.changes() != want {
		t.Fatalf("order of changes:\n got %s\nwant %s", h.changes(), want)
	}
	// Which dashboard was published is remembered, so setup can later tell that there
	// is nothing to update.
	if saved, _ := LoadState(h.opts.StatePath); saved == nil || saved.DashboardHash != bundle.Hash() || saved.DashboardVersion != h.opts.Version {
		t.Fatalf("the published dashboard was not recorded: %+v", saved)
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
	if want := "update policy, update app, update policy, update app, update app, update rule, upload worker, disable workers.dev, set timer"; h.changes() != want {
		t.Fatalf("second run changes:\n got %s\nwant %s", h.changes(), want)
	}
	if len(h.fake.apps) != 3 || len(h.fake.policies) != 2 || len(h.fake.databases) != 1 || len(h.fake.domains) != 1 {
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
	if want := "delete worker, delete rule, delete app, delete app, delete policy, delete app, delete policy, delete token"; h.changes() != want {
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
	if want := "detach domain, delete worker, delete rule, delete app, delete app, delete policy, delete app, delete policy, delete token, delete database"; h.changes() != want {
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

func TestTheDashboardTokenIsNarrowAndItsValueNeverTouchesDisk(t *testing.T) {
	h := newHarness(t)
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	policies, _ := json.Marshal(h.fake.tokens[state.APITokenID])
	for _, want := range []string{"g-tunnel", "g-dns", `"g-ssl"`, "g-waf", "com.cloudflare.api.account.acct-1", "com.cloudflare.api.account.zone.zone-1"} {
		if !strings.Contains(string(policies), want) {
			t.Errorf("token policies lack %s: %s", want, policies)
		}
	}
	// It must not be able to edit login rules, nor reach beyond this account and zone.
	for _, forbidden := range []string{"g-access", "g-ssl-acct", `.*"`} {
		if strings.Contains(string(policies), forbidden) {
			t.Errorf("token policies include %s: %s", forbidden, policies)
		}
	}
	value := h.fake.secrets["CF_API_TOKEN"]
	if value == "" {
		t.Fatal("the Worker was not given the token")
	}
	onDisk, _ := os.ReadFile(h.opts.StatePath)
	if strings.Contains(string(onDisk), value) {
		t.Fatal("the token value was written to the state file")
	}

	// A second run keeps the same token.
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(h.changes(), "token") || strings.Contains(h.changes(), "secret") {
		t.Fatalf("second run touched the token: %s", h.changes())
	}

	// One deleted by hand is replaced.
	delete(h.fake.tokens, state.APITokenID)
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if len(h.fake.tokens) != 1 {
		t.Fatalf("expected exactly one replacement token, have %d", len(h.fake.tokens))
	}

	// A run that stopped after creating the token but before the Worker received it:
	// the token is on record and active, yet the Worker holds nothing.
	delete(h.fake.secrets, "CF_API_TOKEN")
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(h.changes(), "delete token, create token, set secret") {
		t.Fatalf("an undelivered token was not replaced: %s", h.changes())
	}
	if len(h.fake.tokens) != 1 || !strings.HasPrefix(h.fake.secrets["CF_API_TOKEN"], "secret-value-") {
		t.Fatalf("want one token held by the Worker, have %d tokens and secret %q", len(h.fake.tokens), h.fake.secrets["CF_API_TOKEN"])
	}
}

func TestInitStillSucceedsWhenTheLoginMayNotCreateTokens(t *testing.T) {
	h := newHarness(t)
	h.fake.denyTokens = true
	var out strings.Builder
	h.installer.Out = &out
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	if state.APITokenID != "" || state.WorkerDomainID == "" {
		t.Fatalf("unexpected state: %+v", state)
	}
	if !strings.Contains(out.String(), "cannot manage machines yet") {
		t.Fatalf("the user was not told:\n%s", out.String())
	}
}

func TestOnlyTheAgentPathIsExemptFromTheLogin(t *testing.T) {
	h := newHarness(t)
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	if len(h.fake.apps) != 3 || len(h.fake.policies) != 2 {
		t.Fatalf("want exactly three login rules and two policies, got %d and %d", len(h.fake.apps), len(h.fake.policies))
	}
	// New devices get the same kind of exemption, on their own path only.
	if join := h.fake.apps[state.JoinAppID]; join["domain"] != "home.example.com/join" || !strings.Contains(fmt.Sprint(join["policies"]), state.AgentPolicyID) {
		t.Errorf("new-device exemption is wrong: %v", join)
	}
	exempt, policy := h.fake.apps[state.AgentAppID], h.fake.policies[state.AgentPolicyID]
	if exempt["domain"] != "home.example.com/agent" || policy["decision"] != "bypass" {
		t.Errorf("exemption is wrong: app=%v policy=%v", exempt, policy)
	}
	if refs := fmt.Sprint(exempt["policies"]); !strings.Contains(refs, state.AgentPolicyID) || strings.Contains(refs, state.AccessPolicyID) {
		t.Errorf("exemption uses the wrong policy: %s", refs)
	}
	// The rule in front of the dashboard itself must still be the owner-only one.
	gate := h.fake.apps[state.AccessAppID]
	if gate["domain"] != "home.example.com" || strings.Contains(fmt.Sprint(gate["policies"]), state.AgentPolicyID) ||
		h.fake.policies[state.AccessPolicyID]["decision"] != "allow" {
		t.Errorf("the dashboard's own login rule was weakened: %v", gate)
	}

	if err := h.installer.Uninstall(context.Background(), h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if len(h.fake.apps) != 0 || len(h.fake.policies) != 0 {
		t.Errorf("uninstall left login rules behind: %v %v", h.fake.apps, h.fake.policies)
	}
}

func TestInitRefusesAStrangersLoginRuleUnderTheSameAddress(t *testing.T) {
	h := newHarness(t)
	h.fake.apps["theirs"] = map[string]any{"id": "theirs", "domain": "home.example.com/agent"}
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil || !strings.Contains(err.Error(), "home.example.com/agent") {
		t.Fatalf("want a refusal naming the other rule, got %v", err)
	}
	if h.changes() != "" {
		t.Errorf("changes were made before refusing: %s", h.changes())
	}
}

func TestAMachineRuleFromAnInterruptedRunIsAdoptedNotDuplicated(t *testing.T) {
	h := newHarness(t)
	state, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	// As if the run had stopped right after Cloudflare created the rule.
	stranded := state.AgentAppID
	state.AgentAppID = ""
	if err := SaveState(h.opts.StatePath, state); err != nil {
		t.Fatal(err)
	}
	again, err := h.installer.Init(context.Background(), h.opts)
	if err != nil {
		t.Fatal(err)
	}
	if again.AgentAppID != stranded || len(h.fake.apps) != 3 {
		t.Fatalf("want the stranded rule %s adopted, got %s with %d rules", stranded, again.AgentAppID, len(h.fake.apps))
	}
}

func TestALaterRunStillRefusesAStrangersRuleUnderTheAddress(t *testing.T) {
	h := newHarness(t)
	if _, err := h.installer.Init(context.Background(), h.opts); err != nil {
		t.Fatal(err)
	}
	h.fake.apps["theirs"] = map[string]any{"id": "theirs", "name": "someone else", "domain": "home.example.com/api"}
	h.fake.changes = nil
	if _, err := h.installer.Init(context.Background(), h.opts); err == nil || !strings.Contains(err.Error(), "home.example.com/api") {
		t.Fatalf("want a refusal naming the other rule, got %v", err)
	}
	if h.changes() != "" {
		t.Errorf("changes were made before refusing: %s", h.changes())
	}
}

func TestOlderStateIsReadAndOtherFilesAreNot(t *testing.T) {
	path := filepath.Join(t.TempDir(), "state.json")
	if err := os.WriteFile(path, []byte(`{"version":1,"install_id":"abc","name":"portico"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if state, err := LoadState(path); err != nil || state.Version != stateVersion {
		t.Fatalf("version 1 state: %+v, %v", state, err)
	}
	// A machine identity file is also version 1 JSON; it must not pass for install state.
	if err := os.WriteFile(path, []byte(`{"version":1,"url":"https://x","name":"pi","private_key":"k"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := LoadState(path); err == nil {
		t.Fatal("a file that is not install state was accepted")
	}
}

func TestTheComputerRunningSetupIsAddedOnceAndApproved(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	state, err := h.installer.Init(ctx, h.opts)
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(t.TempDir(), "agent", "identity.json")
	if err := h.installer.AddThisMachine(ctx, state, path, "laptop"); err != nil {
		t.Fatal(err)
	}
	id, err := agent.LoadIdentity(path)
	if err != nil || id == nil || id.URL != "https://home.example.com" || id.MachineID == "" {
		t.Fatalf("identity: %+v, %v", id, err)
	}
	key, _ := id.PublicKey()
	row := h.fake.machines[key]
	if row == nil || row["id"] != id.MachineID || row["status"] != "active" || row["name"] != "laptop" {
		t.Fatalf("machine list entry: %v", row)
	}

	// Running setup again keeps the same key and the same entry.
	if err := h.installer.AddThisMachine(ctx, state, path, "renamed"); err != nil {
		t.Fatal(err)
	}
	again, _ := agent.LoadIdentity(path)
	if *again != *id || len(h.fake.machines) != 1 {
		t.Fatalf("second run changed the machine: %+v, %d entries", again, len(h.fake.machines))
	}

	// A pairing that was never approved is approved, under the ID the dashboard gave it.
	pending := filepath.Join(t.TempDir(), "identity.json")
	half, _ := agent.NewIdentity("https://home.example.com", "pi")
	_ = agent.SaveIdentity(pending, half)
	halfKey, _ := half.PublicKey()
	h.fake.machines[halfKey] = map[string]any{"id": "00000000000000aa", "name": "pi", "status": "pending"}
	if err := h.installer.AddThisMachine(ctx, state, pending, "pi"); err != nil {
		t.Fatal(err)
	}
	if got, _ := agent.LoadIdentity(pending); got.MachineID != "00000000000000aa" || h.fake.machines[halfKey]["status"] != "active" {
		t.Fatalf("pending pairing: %+v %v", got, h.fake.machines[halfKey])
	}

	// A key that belongs to some other dashboard is left alone.
	other := filepath.Join(t.TempDir(), "identity.json")
	foreign, _ := agent.NewIdentity("https://portico.elsewhere.com", "pi")
	_ = agent.SaveIdentity(other, foreign)
	if err := h.installer.AddThisMachine(ctx, state, other, "pi"); err == nil {
		t.Fatal("a machine of another dashboard was taken over")
	}
	if kept, _ := agent.LoadIdentity(other); *kept != *foreign || len(h.fake.machines) != 2 {
		t.Fatal("the other dashboard's identity was changed")
	}

	// The same install moving to a new address keeps its machine.
	moved := *state
	moved.Hostname = "portico.example.com"
	if err := h.installer.AddThisMachine(ctx, &moved, path, "laptop"); err != nil {
		t.Fatal(err)
	}
	if got, _ := agent.LoadIdentity(path); got.URL != "https://portico.example.com" || got.MachineID != id.MachineID {
		t.Fatalf("after moving: %+v", got)
	}
}

func TestTheRateLimitSharesTheZoneWithOtherRulesAndIsOptional(t *testing.T) {
	ctx := context.Background()

	// A zone that already has a rule of its own: ours is added beside it, never over it.
	h := newHarness(t)
	h.fake.rules = []map[string]any{{"id": "theirs", "description": "the owner's own rule"}}
	state, err := h.installer.Init(ctx, h.opts)
	if err != nil {
		t.Fatal(err)
	}
	if len(h.fake.rules) != 2 || h.fake.rules[0]["id"] != "theirs" || !strings.Contains(h.changes(), "add rule") {
		t.Fatalf("rules after init: %v (%s)", h.fake.rules, h.changes())
	}
	ours := h.fake.rules[1]
	if ours["id"] != state.RateLimitRuleID || ours["action"] != "block" ||
		ours["expression"] != `(http.host eq "home.example.com" and (starts_with(http.request.uri.path, "/agent") or starts_with(http.request.uri.path, "/join")))` {
		t.Fatalf("our rule: %v", ours)
	}
	// A run that made the rule but never recorded it finds it again by its marker.
	state.RateLimitRuleID, state.RateLimitRulesetID = "", ""
	_ = SaveState(h.opts.StatePath, state)
	if state, err = h.installer.Init(ctx, h.opts); err != nil || len(h.fake.rules) != 2 || state.RateLimitRuleID != ours["id"] {
		t.Fatalf("after an unrecorded rule: %v, %d rules, recorded %q", err, len(h.fake.rules), state.RateLimitRuleID)
	}
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if len(h.fake.rules) != 1 || h.fake.rules[0]["id"] != "theirs" {
		t.Fatalf("uninstall should remove only our rule: %v", h.fake.rules)
	}

	// A login that may not edit rules still gets a working install.
	h = newHarness(t)
	h.fake.denyRules = true
	if state, err = h.installer.Init(ctx, h.opts); err != nil || state.RateLimitRuleID != "" {
		t.Fatalf("init without rule permission: %v, recorded %q", err, state.RateLimitRuleID)
	}
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
}

func TestPurgingRemovesThisInstallsTunnelsAndNoOthers(t *testing.T) {
	ctx := context.Background()
	h := newHarness(t)
	state, err := h.installer.Init(ctx, h.opts)
	if err != nil {
		t.Fatal(err)
	}
	mine := "portico-" + state.InstallID + "-"
	h.fake.tunnels = map[string]string{
		"t1": mine + "0123456789abcdef",
		"t2": mine + "fedcba9876543210",
		"t3": mine + "0123456789abcdef-staging",  // starts the same, is not a machine's tunnel
		"t4": "portico-portico-0123456789abcdef", // named after the install's name, not its ID
		"t5": "someone-elses-tunnel",
	}
	// Without permission to remove tunnels, a purge refuses before removing anything.
	h.fake.denyTunnels = true
	h.fake.changes = nil
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err == nil || h.changes() != "" {
		t.Fatalf("purge without tunnel permission: %v, changes %q", err, h.changes())
	}
	h.fake.denyTunnels = false
	// Keeping the data keeps the tunnels: the machine list still refers to them.
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, false); err != nil || len(h.fake.tunnels) != 5 {
		t.Fatalf("uninstall keeping data: %v, %d tunnels", err, len(h.fake.tunnels))
	}
	if _, err := h.installer.Init(ctx, h.opts); err != nil {
		t.Fatal(err)
	}
	h.fake.changes = nil
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	// The dashboard goes before the tunnels, so it cannot make a new one meanwhile,
	// and the tunnels go before the database.
	order := h.changes()
	worker, tunnel, database := strings.Index(order, "delete worker"), strings.Index(order, "delete tunnel"), strings.Index(order, "delete database")
	if worker < 0 || !(worker < tunnel && tunnel < database) {
		t.Fatalf("order of removal: %s", order)
	}
	if len(h.fake.tunnels) != 3 || h.fake.tunnels["t1"] != "" || h.fake.tunnels["t2"] != "" || len(h.fake.databases) != 0 {
		t.Fatalf("after purge: tunnels %v, %d databases", h.fake.tunnels, len(h.fake.databases))
	}
}

func TestUninstallLeavesARuleThatIsNoLongerOurs(t *testing.T) {
	ctx := context.Background()
	h := newHarness(t)
	if _, err := h.installer.Init(ctx, h.opts); err != nil {
		t.Fatal(err)
	}
	// Someone reused the rule's slot for a rule of their own.
	h.fake.rules[0]["ref"] = "their_rule"
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if len(h.fake.rules) != 1 {
		t.Fatalf("a rule that is not ours was deleted: %v", h.fake.rules)
	}
}

func TestPurgingRemovesServicesAndCertificatesButNothingElseInTheDomain(t *testing.T) {
	ctx := context.Background()
	h := newHarness(t)
	state, err := h.installer.Init(ctx, h.opts)
	if err != nil {
		t.Fatal(err)
	}
	worker := h.fake.workers["portico"]
	if bindings := fmt.Sprint(worker["bindings"]); !strings.Contains(bindings, "CF_ZONE_ID") || !strings.Contains(bindings, "PORTICO_DOMAIN") {
		t.Fatalf("the dashboard was not told its domain: %s", bindings)
	}
	h.fake.dnsRecords = []string{"grafana.example.com", "files.example.com", "blog.example.com", "moved.example.com"}
	h.fake.services = []map[string]any{
		{"hostname": "grafana.example.com", "dns_record_id": "rec-grafana.example.com"},
		{"hostname": "files.example.com", "dns_record_id": "rec-files.example.com"},
		// Never got an address.
		{"hostname": "pending.example.com", "dns_record_id": nil},
		// The owner replaced this record with one of their own since.
		{"hostname": "moved.example.com", "dns_record_id": "rec-old"},
	}
	h.fake.devices = []map[string]any{{"cert_id": "cert-1"}, {"cert_id": "cert-gone"}, {"cert_id": "cert-2"}}
	h.fake.certHosts = []string{"api.example.com", "grafana.example.com"}
	h.fake.rules = append(h.fake.rules,
		map[string]any{"id": "private", "ref": "portico_" + state.InstallID + "_private", "expression": "x", "action": "block"},
		map[string]any{"id": "theirs", "ref": "theirs", "expression": "y", "action": "block"})

	// Keeping the data keeps the services working: nothing of theirs is touched.
	h.fake.changes = nil
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, false); err != nil {
		t.Fatal(err)
	}
	if len(h.fake.dnsRecords) != 4 || len(h.fake.revoked) != 0 || strings.Contains(h.changes(), "certificate") {
		t.Fatalf("uninstall keeping data touched services: %s", h.changes())
	}
	// The kept data belongs to this domain; it cannot be carried to another.
	elsewhere := h.opts
	elsewhere.Zone.ID = "another-zone"
	if _, err := h.installer.Init(ctx, elsewhere); err == nil || !strings.Contains(err.Error(), "belongs to") {
		t.Fatalf("setting up under another domain with kept data: %v", err)
	}
	// Purging straight after an uninstall that kept the data still finds everything.
	if err := h.installer.Uninstall(ctx, h.opts.StatePath, true); err != nil {
		t.Fatal(err)
	}
	if got := strings.Join(h.fake.dnsRecords, " "); got != "blog.example.com moved.example.com" {
		t.Errorf("records left: %s", got)
	}
	if got := strings.Join(h.fake.certHosts, " "); got != "api.example.com" {
		t.Errorf("certificate hostnames left: %s", got)
	}
	if got := strings.Join(h.fake.revoked, " "); got != "cert-1 cert-2" {
		t.Errorf("revoked: %s", got)
	}
	if len(h.fake.rules) != 1 || h.fake.rules[0]["id"] != "theirs" {
		t.Errorf("rules left: %v", h.fake.rules)
	}
	if len(h.fake.databases) != 0 {
		t.Errorf("the database should be gone: %v", h.fake.databases)
	}
}
