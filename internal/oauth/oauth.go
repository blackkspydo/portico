// Package oauth runs Cloudflare's "authorization code with PKCE" login for a command-line
// tool: it opens the consent page in the browser and receives the result on a local port.
package oauth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	DefaultAuthURL   = "https://dash.cloudflare.com/oauth2/auth"
	DefaultTokenURL  = "https://dash.cloudflare.com/oauth2/token"
	DefaultRevokeURL = "https://dash.cloudflare.com/oauth2/revoke"

	// The redirect address must match one registered on the OAuth client exactly,
	// so the port is fixed.
	CallbackAddr = "127.0.0.1:8976"
	CallbackPath = "/callback"
)

type Config struct {
	ClientID  string
	Scopes    []string
	AuthURL   string
	TokenURL  string
	RevokeURL string
	// Addr is the local listen address. Defaults to CallbackAddr.
	Addr string
	// OpenBrowser is called with the consent URL. It may fail; the URL is also printed.
	OpenBrowser func(url string) error
	// Notify receives the consent URL for display to the user.
	Notify func(url string)
	HTTP   *http.Client
}

type Token struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	TokenType    string `json:"token_type"`
	Scope        string `json:"scope"`
	ExpiresIn    int    `json:"expires_in"`
}

func (c *Config) withDefaults() Config {
	out := *c
	if out.AuthURL == "" {
		out.AuthURL = DefaultAuthURL
	}
	if out.TokenURL == "" {
		out.TokenURL = DefaultTokenURL
	}
	if out.RevokeURL == "" {
		out.RevokeURL = DefaultRevokeURL
	}
	if out.Addr == "" {
		out.Addr = CallbackAddr
	}
	if out.HTTP == nil {
		out.HTTP = &http.Client{
			Timeout: 30 * time.Second,
			// A redirected POST would resend the login code and verifier, or the token
			// being revoked, to wherever it pointed.
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		}
	}
	return out
}

func randomToken(bytes int) (string, error) {
	buf := make([]byte, bytes)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(buf), nil
}

func challenge(verifier string) string {
	sum := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

type callbackResult struct {
	code string
	err  error
}

// Login runs the whole flow and returns the token. It listens only on the loopback
// interface, accepts exactly one valid callback, and stops when ctx ends.
func Login(ctx context.Context, cfg Config) (Token, error) {
	cfg = cfg.withDefaults()
	if cfg.ClientID == "" {
		return Token{}, errors.New("no OAuth client ID configured")
	}

	state, err := randomToken(32)
	if err != nil {
		return Token{}, err
	}
	verifier, err := randomToken(64)
	if err != nil {
		return Token{}, err
	}

	// Listen before opening the browser so the redirect always has somewhere to land.
	listener, err := net.Listen("tcp4", cfg.Addr)
	if err != nil {
		return Token{}, fmt.Errorf("cannot listen on %s for the login callback (is another portico running?): %w", cfg.Addr, err)
	}
	redirectURI := "http://" + cfg.Addr + CallbackPath

	results := make(chan callbackResult, 1)
	mux := http.NewServeMux()
	mux.HandleFunc(CallbackPath, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'")
		// A page on another site cannot make the browser send this Host, so this rejects
		// DNS-rebinding attempts against the local port.
		if r.Method != http.MethodGet || r.Host != cfg.Addr {
			http.Error(w, "bad request", http.StatusBadRequest)
			return
		}
		query := r.URL.Query()
		if subtle.ConstantTimeCompare([]byte(query.Get("state")), []byte(state)) != 1 {
			// Not ours: ignore it and keep waiting for the real callback.
			http.Error(w, "state mismatch", http.StatusBadRequest)
			return
		}
		result := callbackResult{code: query.Get("code")}
		if denied := query.Get("error"); denied != "" {
			result.err = fmt.Errorf("Cloudflare login was not completed: %s %s", denied, query.Get("error_description"))
		} else if result.code == "" {
			result.err = errors.New("Cloudflare login returned no code")
		}
		select {
		case results <- result:
			if result.err != nil {
				fmt.Fprint(w, page("Login was not completed", html.EscapeString(result.err.Error())))
				return
			}
			fmt.Fprint(w, page("Connected", "You can close this tab and return to the terminal."))
		default:
			http.Error(w, "already used", http.StatusConflict)
		}
	})
	server := &http.Server{Handler: mux, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second}
	go func() { _ = server.Serve(listener) }()
	defer func() {
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		_ = server.Shutdown(shutdownCtx)
	}()

	consent := cfg.AuthURL + "?" + url.Values{
		"response_type":         {"code"},
		"client_id":             {cfg.ClientID},
		"redirect_uri":          {redirectURI},
		"scope":                 {strings.Join(cfg.Scopes, " ")},
		"state":                 {state},
		"code_challenge":        {challenge(verifier)},
		"code_challenge_method": {"S256"},
	}.Encode()
	if cfg.Notify != nil {
		cfg.Notify(consent)
	}
	if cfg.OpenBrowser != nil {
		_ = cfg.OpenBrowser(consent)
	}

	var result callbackResult
	select {
	case <-ctx.Done():
		return Token{}, fmt.Errorf("login was not completed: %w", ctx.Err())
	case result = <-results:
	}
	if result.err != nil {
		return Token{}, result.err
	}
	return exchange(ctx, cfg, result.code, verifier, redirectURI)
}

func exchange(ctx context.Context, cfg Config, code, verifier, redirectURI string) (Token, error) {
	form := url.Values{
		"grant_type":    {"authorization_code"},
		"code":          {code},
		"redirect_uri":  {redirectURI},
		"client_id":     {cfg.ClientID},
		"code_verifier": {verifier},
	}
	body, status, err := postForm(ctx, cfg.HTTP, cfg.TokenURL, form)
	if err != nil {
		return Token{}, fmt.Errorf("exchanging login code: %w", err)
	}
	if status != http.StatusOK {
		return Token{}, fmt.Errorf("exchanging login code: HTTP %d: %s", status, oauthError(body))
	}
	var token Token
	if err := json.Unmarshal(body, &token); err != nil || token.AccessToken == "" {
		return Token{}, errors.New("exchanging login code: response had no access token")
	}
	return token, nil
}

// Revoke ends the grant. Callers treat failure as a warning: the token also expires by itself.
func Revoke(ctx context.Context, cfg Config, token Token) error {
	cfg = cfg.withDefaults()
	var firstErr error
	for _, value := range []string{token.RefreshToken, token.AccessToken} {
		if value == "" {
			continue
		}
		body, status, err := postForm(ctx, cfg.HTTP, cfg.RevokeURL, url.Values{"token": {value}, "client_id": {cfg.ClientID}})
		if err == nil && status != http.StatusOK {
			err = fmt.Errorf("HTTP %d: %s", status, oauthError(body))
		}
		if err != nil && firstErr == nil {
			firstErr = err
		}
	}
	return firstErr
}

func postForm(ctx context.Context, client *http.Client, endpoint string, form url.Values) ([]byte, int, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(form.Encode()))
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	req.Header.Set("Accept", "application/json")
	res, err := client.Do(req)
	if err != nil {
		return nil, 0, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	return body, res.StatusCode, err
}

func oauthError(body []byte) string {
	var parsed struct {
		Error       string `json:"error"`
		Description string `json:"error_description"`
	}
	if json.Unmarshal(body, &parsed) == nil && parsed.Error != "" {
		return strings.TrimSpace(parsed.Error + " " + parsed.Description)
	}
	return "unexpected response"
}

func page(title, message string) string {
	return `<!doctype html><meta charset="utf-8"><title>Portico</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:32rem;margin:18vh auto;padding:0 1.5rem;color-scheme:light dark}</style>
<h1>` + title + `</h1><p>` + message + `</p>`
}
