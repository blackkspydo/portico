package oauth

import (
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

func freeAddr(t *testing.T) string {
	t.Helper()
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	return l.Addr().String()
}

// tokenServer checks the PKCE verifier against the challenge the "browser" saw.
func tokenServer(t *testing.T, challengeSeen *string, revoked *[]string) *httptest.Server {
	t.Helper()
	mux := http.NewServeMux()
	mux.HandleFunc("/token", func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		if r.Form.Get("grant_type") != "authorization_code" || r.Form.Get("code") != "the-code" ||
			r.Form.Get("client_id") != "client-1" || challenge(r.Form.Get("code_verifier")) != *challengeSeen {
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{"error": "invalid_grant", "error_description": "bad verifier"})
			return
		}
		_ = json.NewEncoder(w).Encode(Token{AccessToken: "access-1", RefreshToken: "refresh-1"})
	})
	mux.HandleFunc("/revoke", func(w http.ResponseWriter, r *http.Request) {
		_ = r.ParseForm()
		*revoked = append(*revoked, r.Form.Get("token"))
	})
	server := httptest.NewServer(mux)
	t.Cleanup(server.Close)
	return server
}

func get(target, host string) (int, error) {
	req, _ := http.NewRequest(http.MethodGet, target, nil)
	if host != "" {
		req.Host = host
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return 0, err
	}
	res.Body.Close()
	return res.StatusCode, nil
}

func TestLoginCompletesAndIgnoresForgedCallbacks(t *testing.T) {
	var challengeSeen string
	var revoked []string
	server := tokenServer(t, &challengeSeen, &revoked)
	addr := freeAddr(t)

	cfg := Config{
		ClientID: "client-1", Scopes: []string{"a.read", "b.write"},
		AuthURL: "https://auth.example/auth", TokenURL: server.URL + "/token", RevokeURL: server.URL + "/revoke",
		Addr: addr,
		OpenBrowser: func(consent string) error {
			parsed, err := url.Parse(consent)
			if err != nil {
				return err
			}
			query := parsed.Query()
			if query.Get("code_challenge_method") != "S256" || query.Get("scope") != "a.read b.write" || query.Get("response_type") != "code" {
				return fmt.Errorf("unexpected consent parameters: %s", consent)
			}
			challengeSeen = query.Get("code_challenge")
			redirect := query.Get("redirect_uri")
			go func() {
				// A callback with the wrong state, and one aimed at the port under another
				// host name, must both be refused without ending the login.
				if status, _ := get(redirect+"?code=stolen&state=wrong", ""); status != http.StatusBadRequest {
					t.Errorf("wrong state: got HTTP %d", status)
				}
				if status, _ := get(redirect+"?code=the-code&state="+query.Get("state"), "evil.example"); status != http.StatusBadRequest {
					t.Errorf("wrong host: got HTTP %d", status)
				}
				if status, _ := get(redirect+"?code=the-code&state="+query.Get("state"), ""); status != http.StatusOK {
					t.Errorf("real callback: got HTTP %d", status)
				}
			}()
			return nil
		},
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	token, err := Login(ctx, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if token.AccessToken != "access-1" {
		t.Fatalf("got token %+v", token)
	}
	if err := Revoke(ctx, cfg, token); err != nil {
		t.Fatal(err)
	}
	if strings.Join(revoked, ",") != "refresh-1,access-1" {
		t.Fatalf("revoked %v", revoked)
	}
	// The local port is released once login returns.
	if l, err := net.Listen("tcp4", addr); err != nil {
		t.Fatalf("port still held after login: %v", err)
	} else {
		l.Close()
	}
}

func TestLoginReportsDenialAndTimeout(t *testing.T) {
	var challengeSeen string
	var revoked []string
	server := tokenServer(t, &challengeSeen, &revoked)

	denied := Config{
		ClientID: "client-1", AuthURL: "https://auth.example/auth", TokenURL: server.URL + "/token", Addr: freeAddr(t),
		OpenBrowser: func(consent string) error {
			parsed, _ := url.Parse(consent)
			query := parsed.Query()
			go get(query.Get("redirect_uri")+"?error=access_denied&state="+query.Get("state"), "")
			return nil
		},
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if _, err := Login(ctx, denied); err == nil || !strings.Contains(err.Error(), "access_denied") {
		t.Fatalf("denial: got %v", err)
	}

	short, cancelShort := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancelShort()
	waiting := Config{ClientID: "client-1", AuthURL: "https://auth.example/auth", TokenURL: server.URL + "/token", Addr: freeAddr(t)}
	if _, err := Login(short, waiting); err == nil {
		t.Fatal("expected a timeout error")
	}
}

func TestLoginFailsClearlyWhenPortIsTaken(t *testing.T) {
	l, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	_, err = Login(context.Background(), Config{ClientID: "client-1", Addr: l.Addr().String()})
	if err == nil || !strings.Contains(err.Error(), "cannot listen") {
		t.Fatalf("got %v", err)
	}
}
