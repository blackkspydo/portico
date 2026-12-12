package agent

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	purposePair  = "portico-pair-v1"
	purposeAgent = "portico-agent-v1"

	maxResponseBytes = 64 * 1024
)

var (
	// ErrBadCode means the pairing code was wrong, already used, or too old.
	ErrBadCode = errors.New("that code was not accepted. Codes work once and for ten minutes; create a new one in the dashboard")
	// ErrNotRecognised means the dashboard does not know this machine's key.
	ErrNotRecognised = errors.New("the dashboard does not recognise this machine. It may have been removed there; run `portico agent forget`, then `portico join` again")
	// ErrClock means the dashboard refused the request because this machine's clock is wrong.
	ErrClock = errors.New("this machine's clock is wrong")
	// ErrLoginWall means the address answered with a login page instead of the agent endpoint.
	ErrLoginWall = errors.New("that address asked for a login instead of answering. Check the address, and run `portico init` again on the computer that set Portico up so it is up to date")
)

var machineName = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9 ._-]{0,62}$`)

// CleanName turns a hostname into a name the dashboard accepts.
func CleanName(name string) string {
	var b strings.Builder
	for _, r := range strings.TrimSpace(name) {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == ' ', r == '.', r == '_', r == '-':
			b.WriteRune(r)
		default:
			b.WriteRune('-')
		}
	}
	out := strings.TrimLeft(b.String(), " ._-")
	if len(out) > 63 {
		out = out[:63]
	}
	return out
}

func ValidName(name string) bool { return machineName.MatchString(name) }

// NormalizeURL checks and tidies a dashboard address. Plain http is accepted only for
// this computer itself, which is what tests use.
func NormalizeURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	parsed, err := url.Parse(raw)
	if err != nil || parsed.Hostname() == "" {
		return "", fmt.Errorf("%q is not an address", raw)
	}
	if parsed.User != nil || (parsed.Path != "" && parsed.Path != "/") || parsed.RawQuery != "" || parsed.Fragment != "" {
		return "", fmt.Errorf("give only the dashboard's address, such as https://portico.example.com")
	}
	loopback := parsed.Hostname() == "localhost"
	if ip := net.ParseIP(parsed.Hostname()); ip != nil && ip.IsLoopback() {
		loopback = true
	}
	if parsed.Scheme != "https" && !(parsed.Scheme == "http" && loopback) {
		return "", errors.New("the dashboard address must start with https://")
	}
	return parsed.Scheme + "://" + strings.ToLower(parsed.Host), nil
}

// Client makes signed requests to one dashboard as one machine.
type Client struct {
	Identity *Identity
	HTTP     *http.Client
	Now      func() time.Time
}

func NewClient(id *Identity) *Client {
	return &Client{
		Identity: id,
		Now:      time.Now,
		HTTP: &http.Client{
			Timeout: 30 * time.Second,
			// A signed request is meant for one address only. Never carry it elsewhere.
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
}

// sign must match signingInput in worker/src/agentauth.ts line for line. Both sides are
// tested against testdata/signing-vector.json.
func sign(key ed25519.PrivateKey, purpose, host, path, subject, timestamp, nonce string, body []byte) string {
	bodyHash := sha256.Sum256(body)
	input := strings.Join([]string{
		purpose, http.MethodPost, host, path, subject, timestamp, nonce, hex.EncodeToString(bodyHash[:]),
	}, "\n")
	return base64.RawURLEncoding.EncodeToString(ed25519.Sign(key, []byte(input)))
}

type apiError struct {
	Status int
	Code   string
	Now    int64
}

func (e *apiError) Error() string {
	return fmt.Sprintf("the dashboard answered HTTP %d (%s)", e.Status, e.Code)
}

// post signs body and sends it. subject is what the dashboard looks the key up by: the
// public key when pairing, the machine ID afterwards.
func (c *Client) post(ctx context.Context, purpose, path string, payload, out any) error {
	key, err := c.Identity.key()
	if err != nil {
		return err
	}
	target, err := url.Parse(c.Identity.URL)
	if err != nil {
		return err
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	publicKey := base64.RawURLEncoding.EncodeToString(key.Public().(ed25519.PublicKey))
	subject := c.Identity.MachineID
	if purpose == purposePair {
		subject = publicKey
	}
	nonceBytes := make([]byte, 16)
	if _, err := rand.Read(nonceBytes); err != nil {
		return err
	}
	nonce := base64.RawURLEncoding.EncodeToString(nonceBytes)
	timestamp := strconv.FormatInt(c.Now().Unix(), 10)
	signature := sign(key, purpose, target.Hostname(), path, subject, timestamp, nonce, body)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.Identity.URL+path, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Portico-Timestamp", timestamp)
	req.Header.Set("X-Portico-Nonce", nonce)
	req.Header.Set("X-Portico-Signature", signature)
	if purpose == purposePair {
		req.Header.Set("X-Portico-Public-Key", publicKey)
	} else {
		req.Header.Set("X-Portico-Machine", c.Identity.MachineID)
	}

	res, err := c.HTTP.Do(req)
	if err != nil {
		return fmt.Errorf("could not reach %s: %w", c.Identity.URL, err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxResponseBytes))
	if err != nil {
		return err
	}
	if res.StatusCode >= 300 && res.StatusCode < 400 {
		return ErrLoginWall
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 {
		failure := &apiError{Status: res.StatusCode, Code: "no details"}
		var parsed struct {
			Error string `json:"error"`
			Now   int64  `json:"now"`
		}
		if json.Unmarshal(raw, &parsed) == nil && parsed.Error != "" {
			failure.Code, failure.Now = parsed.Error, parsed.Now
		}
		if failure.Code == "clock" {
			return fmt.Errorf("%w: it is off by about %s. Set the correct time and try again",
				ErrClock, c.Now().Sub(time.Unix(failure.Now, 0)).Abs().Round(time.Second))
		}
		return failure
	}
	if out == nil {
		return nil
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("the dashboard's answer could not be read: %w", err)
	}
	return nil
}

func hasCode(err error, status int, code string) bool {
	var failure *apiError
	return errors.As(err, &failure) && failure.Status == status && (code == "" || failure.Code == code)
}

// Pair asks the dashboard to add this machine, using a code the owner created there.
// On success the identity has its machine ID; the owner still has to approve it.
//
// It is safe to repeat: if an earlier answer was lost, the dashboard recognises the key
// and returns the same machine without spending another code.
func (c *Client) Pair(ctx context.Context, code string) (Status, error) {
	var out struct {
		MachineID   string `json:"machineId"`
		Name        string `json:"name"`
		Fingerprint string `json:"fingerprint"`
		Status      string `json:"status"`
	}
	err := c.post(ctx, purposePair, "/agent/pair", map[string]string{"code": code, "name": c.Identity.Name}, &out)
	switch {
	case hasCode(err, http.StatusForbidden, "bad-code"):
		return Status{}, ErrBadCode
	case err != nil:
		return Status{}, err
	}
	local, err := c.Identity.Fingerprint()
	if err != nil {
		return Status{}, err
	}
	if out.MachineID == "" || out.Fingerprint != local {
		return Status{}, errors.New("the dashboard's answer does not match this machine's key; pairing was not completed")
	}
	c.Identity.MachineID = out.MachineID
	// On a repeat the dashboard keeps the name it was first given.
	if ValidName(out.Name) {
		c.Identity.Name = out.Name
	}
	return Status{Name: c.Identity.Name, Status: out.Status}, nil
}

// Status is what the dashboard says about this machine.
type Status struct {
	Name   string `json:"name"`
	Status string `json:"status"`
	// TunnelID is the tunnel the dashboard has on record for this machine, if any.
	TunnelID string `json:"tunnelId"`
}

func (s Status) Approved() bool { return s.Status == "active" }

// Hello checks in with the dashboard.
func (c *Client) Hello(ctx context.Context) (Status, error) {
	if c.Identity.MachineID == "" {
		return Status{}, errors.New("this machine is not paired yet")
	}
	var out Status
	err := c.post(ctx, purposeAgent, "/agent/hello", struct{}{}, &out)
	if hasCode(err, http.StatusUnauthorized, "unauthorized") {
		return Status{}, ErrNotRecognised
	}
	return out, err
}
