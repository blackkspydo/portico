package agent

import (
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type vector struct {
	Seed      string `json:"seed"`
	PublicKey string `json:"publicKey"`
	Purpose   string `json:"purpose"`
	Method    string `json:"method"`
	Host      string `json:"host"`
	Path      string `json:"path"`
	Subject   string `json:"subject"`
	Timestamp string `json:"timestamp"`
	Nonce     string `json:"nonce"`
	Body      string `json:"body"`
	Signature string `json:"signature"`
	Print     string `json:"fingerprint"`
}

const vectorPath = "testdata/signing-vector.json"

// The Worker's tests verify this same file, so the two sides cannot drift apart.
// Run with PORTICO_WRITE_VECTOR=1 to regenerate it after a deliberate format change.
func TestSigningMatchesTheSharedVector(t *testing.T) {
	if os.Getenv("PORTICO_WRITE_VECTOR") != "" {
		seed := sha256.Sum256([]byte("portico test vector"))
		id := &Identity{PrivateKey: base64.RawURLEncoding.EncodeToString(seed[:])}
		key, _ := id.key()
		public, _ := id.PublicKey()
		fp, _ := id.Fingerprint()
		v := vector{
			Seed: id.PrivateKey, PublicKey: public, Purpose: purposeAgent, Method: "POST", Host: "portico.example.com",
			Path: "/agent/hello", Subject: "0123456789abcdef", Timestamp: "1800000000", Nonce: "AAAAAAAAAAAAAAAAAAAAAA",
			Body: `{"hello":"wörld"}`, Print: fp,
		}
		v.Signature = sign(key, v.Purpose, v.Host, v.Path, v.Subject, v.Timestamp, v.Nonce, []byte(v.Body))
		raw, _ := json.MarshalIndent(v, "", "  ")
		if err := os.WriteFile(vectorPath, append(raw, '\n'), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	raw, err := os.ReadFile(vectorPath)
	if err != nil {
		t.Fatal(err)
	}
	var v vector
	if err := json.Unmarshal(raw, &v); err != nil {
		t.Fatal(err)
	}
	id := &Identity{PrivateKey: v.Seed}
	key, err := id.key()
	if err != nil {
		t.Fatal(err)
	}
	if got := sign(key, v.Purpose, v.Host, v.Path, v.Subject, v.Timestamp, v.Nonce, []byte(v.Body)); got != v.Signature {
		t.Errorf("signature = %s, want %s", got, v.Signature)
	}
	if public, _ := id.PublicKey(); public != v.PublicKey {
		t.Errorf("public key = %s, want %s", public, v.PublicKey)
	}
	if fp, _ := id.Fingerprint(); fp != v.Print {
		t.Errorf("fingerprint = %s, want %s", fp, v.Print)
	}
}

// dashboard is a stand-in that checks signatures the way the Worker does.
type dashboard struct {
	t        *testing.T
	host     string
	code     string
	machines map[string]ed25519.PublicKey
	approved bool
	seen     map[string]bool
	redirect bool
}

func (d *dashboard) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if d.redirect {
		http.Redirect(w, r, "https://team.cloudflareaccess.com/login", http.StatusFound)
		return
	}
	body, _ := io.ReadAll(r.Body)
	reply := func(status int, value any) {
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(value)
	}
	verify := func(purpose, subject string, key ed25519.PublicKey) bool {
		hash := sha256.Sum256(body)
		input := strings.Join([]string{purpose, r.Method, d.host, r.URL.Path, subject, r.Header.Get("X-Portico-Timestamp"),
			r.Header.Get("X-Portico-Nonce"), hex.EncodeToString(hash[:])}, "\n")
		signature, err := base64.RawURLEncoding.DecodeString(r.Header.Get("X-Portico-Signature"))
		nonce := r.Header.Get("X-Portico-Nonce")
		if err != nil || d.seen[nonce] || !ed25519.Verify(key, []byte(input), signature) {
			return false
		}
		d.seen[nonce] = true
		return true
	}
	switch r.URL.Path {
	case "/agent/pair":
		publicText := r.Header.Get("X-Portico-Public-Key")
		public, _ := base64.RawURLEncoding.DecodeString(publicText)
		if len(public) != ed25519.PublicKeySize || !verify(purposePair, publicText, public) {
			reply(http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		if d.machines["00000000000000aa"].Equal(ed25519.PublicKey(public)) {
			reply(http.StatusOK, map[string]string{"machineId": "00000000000000aa", "fingerprint": print(public)})
			return
		}
		var fields struct{ Code, Name string }
		_ = json.Unmarshal(body, &fields)
		if fields.Code != d.code {
			reply(http.StatusForbidden, map[string]string{"error": "bad-code"})
			return
		}
		d.code = ""
		d.machines["00000000000000aa"] = public
		reply(http.StatusCreated, map[string]string{"machineId": "00000000000000aa", "fingerprint": print(public)})
	case "/agent/hello":
		id := r.Header.Get("X-Portico-Machine")
		key, known := d.machines[id]
		if !known || !verify(purposeAgent, id, key) {
			reply(http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		status := "pending"
		if d.approved {
			status = "active"
		}
		reply(http.StatusOK, map[string]string{"name": "pi", "status": status})
	default:
		reply(http.StatusNotFound, map[string]string{"error": "not-found"})
	}
}

func print(public []byte) string {
	sum := sha256.Sum256(public)
	text := hex.EncodeToString(sum[:8])
	return text[0:4] + "-" + text[4:8] + "-" + text[8:12] + "-" + text[12:16]
}

func newDashboard(t *testing.T) (*dashboard, *Client) {
	t.Helper()
	d := &dashboard{t: t, code: "ABCDE-FGHJK", machines: map[string]ed25519.PublicKey{}, seen: map[string]bool{}}
	server := httptest.NewServer(d)
	t.Cleanup(server.Close)
	parsed, _ := url.Parse(server.URL)
	d.host = parsed.Hostname()
	target, err := NormalizeURL(server.URL)
	if err != nil {
		t.Fatal(err)
	}
	id, err := NewIdentity(target, "pi")
	if err != nil {
		t.Fatal(err)
	}
	return d, NewClient(id)
}

func TestPairThenHello(t *testing.T) {
	d, client := newDashboard(t)
	ctx := context.Background()

	if _, err := client.Hello(ctx); err == nil {
		t.Fatal("hello before pairing should fail")
	}
	if _, err := client.Pair(ctx, "WRONG-WRONG"); !errors.Is(err, ErrBadCode) {
		t.Fatalf("wrong code: got %v", err)
	}
	if client.Identity.MachineID != "" {
		t.Fatal("a refused pairing must not set a machine ID")
	}
	if _, err := client.Pair(ctx, "ABCDE-FGHJK"); err != nil {
		t.Fatal(err)
	}
	if client.Identity.MachineID != "00000000000000aa" {
		t.Fatalf("machine ID = %q", client.Identity.MachineID)
	}
	// The answer to the first request was lost: asking again needs no fresh code.
	client.Identity.MachineID = ""
	if _, err := client.Pair(ctx, "ANY-THING"); err != nil || client.Identity.MachineID != "00000000000000aa" {
		t.Fatalf("repeat pairing: %q, %v", client.Identity.MachineID, err)
	}
	status, err := client.Hello(ctx)
	if err != nil || status.Approved() {
		t.Fatalf("before approval: %+v, %v", status, err)
	}
	d.approved = true
	if status, err = client.Hello(ctx); err != nil || !status.Approved() {
		t.Fatalf("after approval: %+v, %v", status, err)
	}
	delete(d.machines, client.Identity.MachineID)
	if _, err := client.Hello(ctx); !errors.Is(err, ErrNotRecognised) {
		t.Fatalf("after removal: got %v", err)
	}
}

func TestALoginPageIsReportedAndNeverFollowed(t *testing.T) {
	d, client := newDashboard(t)
	d.redirect = true
	if _, err := client.Pair(context.Background(), "ABCDE-FGHJK"); !errors.Is(err, ErrLoginWall) {
		t.Fatalf("got %v", err)
	}
}

func TestAWrongClockIsExplained(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnauthorized)
		_, _ = w.Write([]byte(`{"error":"clock","now":1800000000}`))
	}))
	defer server.Close()
	id, _ := NewIdentity(server.URL, "pi")
	id.MachineID = "00000000000000aa"
	client := NewClient(id)
	client.Now = func() time.Time { return time.Unix(1800000000+3600, 0) }
	if _, err := client.Hello(context.Background()); err == nil || !strings.Contains(err.Error(), "off by about 1h0m0s") {
		t.Fatalf("got %v", err)
	}
}

func TestIdentityIsPrivateAndSurvivesARoundTrip(t *testing.T) {
	path := filepath.Join(t.TempDir(), "sub", "agent.json")
	if id, err := LoadIdentity(path); id != nil || err != nil {
		t.Fatalf("missing file: %v, %v", id, err)
	}
	id, _ := NewIdentity("https://portico.example.com", "pi")
	if err := SaveIdentity(path, id); err != nil {
		t.Fatal(err)
	}
	info, _ := os.Stat(path)
	if info.Mode().Perm() != 0o600 {
		t.Errorf("identity file mode = %v, want 0600", info.Mode().Perm())
	}
	loaded, err := LoadIdentity(path)
	if err != nil || *loaded != *id {
		t.Fatalf("round trip: %+v, %v", loaded, err)
	}
	if err := os.WriteFile(path, []byte(`{"version":1,"private_key":"short"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := LoadIdentity(path); err == nil {
		t.Error("a damaged key should not load")
	}
}

func TestAddressesAndNames(t *testing.T) {
	for raw, want := range map[string]string{
		"portico.example.com":          "https://portico.example.com",
		"https://Portico.Example.com/": "https://portico.example.com",
		"http://127.0.0.1:8080":        "http://127.0.0.1:8080",
	} {
		if got, err := NormalizeURL(raw); err != nil || got != want {
			t.Errorf("NormalizeURL(%q) = %q, %v; want %q", raw, got, err, want)
		}
	}
	for _, raw := range []string{"http://portico.example.com", "https://user@portico.example.com", "https://portico.example.com/x", "https://portico.example.com?a=1", "ftp://x", ""} {
		if got, err := NormalizeURL(raw); err == nil {
			t.Errorf("NormalizeURL(%q) = %q, want an error", raw, got)
		}
	}
	if got := CleanName("Tarun’s MacBook.local"); !ValidName(got) {
		t.Errorf("CleanName produced an invalid name %q", got)
	}
	if ValidName("") || ValidName("-x") || ValidName(strings.Repeat("a", 64)) {
		t.Error("ValidName accepted a bad name")
	}
}
