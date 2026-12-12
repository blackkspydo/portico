package agent

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

var (
	// ErrNotApproved means the owner has not approved this machine in the dashboard yet.
	ErrNotApproved = errors.New("this machine is not approved yet. Approve it in the dashboard, then run this again")
	// ErrTunnelReplaced means the dashboard has a different tunnel on record than the one
	// this machine is running, or none.
	ErrTunnelReplaced = errors.New("this machine's tunnel is no longer the one the dashboard has on record. Another copy of this machine's key may be running somewhere. Run `portico up` again to take the tunnel back")
	// ErrBusy means another request for this machine's tunnel is still being handled.
	ErrBusy = errors.New("the dashboard is still working on this machine's tunnel")
	// ErrNoAPIAccess means the dashboard has no Cloudflare token of its own.
	ErrNoAPIAccess = errors.New("the dashboard cannot create tunnels yet. On the computer that set Portico up, run `portico init` again and switch on \"Account API Tokens Write\" on Cloudflare's permission page")
)

// retryBusyAfter is how long to wait when the dashboard is busy with this machine's
// tunnel. Tests shorten it.
var retryBusyAfter = 3 * time.Second

// TunnelCredentials is the file cloudflared reads to run a tunnel. The key names are
// cloudflared's, not ours.
type TunnelCredentials struct {
	AccountTag   string `json:"AccountTag"`
	TunnelSecret string `json:"TunnelSecret"`
	TunnelID     string `json:"TunnelID"`
}

var (
	tunnelID   = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)
	accountTag = regexp.MustCompile(`^[0-9a-f]{32}$`)
)

// TunnelFiles are what the agent keeps for one identity's tunnel. They live in a
// directory of their own, named after the identity file, so two identities kept side by
// side never share a tunnel secret or overwrite each other.
type TunnelFiles struct {
	Dir         string
	Credentials string
	Config      string
	// Owner records which dashboard and machine the credentials were made for.
	Owner string
}

func TunnelFilesFor(identityPath string) TunnelFiles {
	dir := strings.TrimSuffix(identityPath, filepath.Ext(identityPath)) + ".tunnel"
	return TunnelFiles{
		Dir:         dir,
		Credentials: filepath.Join(dir, "credentials.json"),
		Config:      filepath.Join(dir, "config.yml"),
		Owner:       filepath.Join(dir, "owner"),
	}
}

// RemoveTunnelFiles deletes an identity's tunnel directory.
func RemoveTunnelFiles(files TunnelFiles) error {
	return os.RemoveAll(files.Dir)
}

// Tunnel asks the dashboard for this machine's tunnel, creating it if need be.
func (c *Client) Tunnel(ctx context.Context, secret string) (id, account string, err error) {
	if c.Identity.MachineID == "" {
		return "", "", errors.New("this machine is not paired yet")
	}
	var out struct {
		TunnelID   string `json:"tunnelId"`
		AccountTag string `json:"accountTag"`
	}
	err = c.post(ctx, purposeAgent, "/agent/tunnel", map[string]string{"tunnelSecret": secret}, &out)
	switch {
	case hasCode(err, http.StatusUnauthorized, "unauthorized"):
		return "", "", ErrNotRecognised
	case hasCode(err, http.StatusForbidden, "not-approved"):
		return "", "", ErrNotApproved
	case hasCode(err, http.StatusServiceUnavailable, "no-api-access"):
		return "", "", ErrNoAPIAccess
	case hasCode(err, http.StatusConflict, "try-again"):
		return "", "", ErrBusy
	case err != nil:
		return "", "", err
	}
	// These two values end up in a file cloudflared reads. Take nothing on trust.
	if !tunnelID.MatchString(out.TunnelID) || !accountTag.MatchString(out.AccountTag) {
		return "", "", errors.New("the dashboard's answer about the tunnel could not be understood")
	}
	return out.TunnelID, out.AccountTag, nil
}

// EnsureTunnel makes sure this machine has a tunnel and that the files cloudflared needs
// describe it. It is what `agent run` does when it starts.
//
// The machine invents the tunnel's secret and keeps it. The dashboard hands it to
// Cloudflare when the tunnel is made and stores only a hash. The secret is sent once per
// start, which is also what lets the dashboard notice a tunnel that was deleted behind
// its back and make it again; the checks while running (CheckTunnel) send nothing secret.
func EnsureTunnel(ctx context.Context, client *Client, files TunnelFiles) (TunnelCredentials, error) {
	owner := client.Identity.URL + "\n" + client.Identity.MachineID + "\n"
	creds := TunnelCredentials{}
	// Credentials made for another dashboard or machine are never reused: sending that
	// secret here would hand one dashboard the key to another's tunnel.
	recorded, err := os.ReadFile(files.Owner)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return creds, err
	}
	if err == nil && string(recorded) == owner {
		raw, err := os.ReadFile(files.Credentials)
		switch {
		case err == nil:
			if json.Unmarshal(raw, &creds) != nil {
				creds = TunnelCredentials{}
			}
		case !errors.Is(err, os.ErrNotExist):
			// Unreadable is not the same as missing: making a new secret here would
			// throw away a working tunnel over a passing problem.
			return creds, err
		}
	}
	if decoded, err := base64.StdEncoding.DecodeString(creds.TunnelSecret); err != nil || len(decoded) != 32 {
		secret := make([]byte, 32)
		if _, err := rand.Read(secret); err != nil {
			return creds, err
		}
		creds = TunnelCredentials{TunnelSecret: base64.StdEncoding.EncodeToString(secret)}
		// On disk before the dashboard hears of it: a tunnel whose secret was lost
		// would have to be thrown away.
		// The owner note is removed first and written last, so at no point does it
		// vouch for credentials that were made for someone else.
		if err := os.Remove(files.Owner); err != nil && !errors.Is(err, os.ErrNotExist) {
			return creds, err
		}
		if err := writePrivate(files.Credentials, creds); err != nil {
			return creds, fmt.Errorf("cannot save the tunnel's secret: %w", err)
		}
		if err := writeFileAtomic(files.Owner, []byte(owner)); err != nil {
			return creds, fmt.Errorf("cannot save the tunnel's secret: %w", err)
		}
	}

	var id, account string
	for attempt := 0; ; attempt++ {
		id, account, err = client.Tunnel(ctx, creds.TunnelSecret)
		if !errors.Is(err, ErrBusy) || attempt == 5 {
			break
		}
		select {
		case <-ctx.Done():
			return creds, ctx.Err()
		case <-time.After(retryBusyAfter):
		}
	}
	if err != nil {
		return creds, err
	}
	if creds.TunnelID != id || creds.AccountTag != account {
		creds.TunnelID, creds.AccountTag = id, account
		if err := writePrivate(files.Credentials, creds); err != nil {
			return creds, err
		}
	}
	// Nothing is served until the dashboard has been asked what should be.
	if err := writeFileAtomic(files.Config, TunnelConfig(creds, files, nil)); err != nil {
		return creds, err
	}
	return creds, nil
}

// CheckTunnel asks the dashboard whether this machine is still wanted and still has the
// tunnel it is running. It sends nothing secret and changes nothing.
func CheckTunnel(ctx context.Context, client *Client, tunnelID string) error {
	status, err := client.Hello(ctx)
	switch {
	case err != nil:
		return err
	case !status.Approved():
		return ErrNotApproved
	case status.TunnelID != tunnelID:
		return ErrTunnelReplaced
	}
	return nil
}

// Final reports whether err means the tunnel should be stopped and not restarted.
func Final(err error) bool {
	return errors.Is(err, ErrNotRecognised) || errors.Is(err, ErrNotApproved) || errors.Is(err, ErrTunnelReplaced) || errors.Is(err, ErrForgotten)
}

func writePrivate(path string, value any) error {
	raw, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return err
	}
	return writeFileAtomic(path, append(raw, '\n'))
}

func writeFileAtomic(path string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if err := tmp.Chmod(0o600); err != nil {
		tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}

// ErrReload is returned by Supervisor.Start when the process was stopped only to start
// again with a new configuration.
var ErrReload = errors.New("restarting with a new configuration")

// Supervisor keeps one tunnel process running until told to stop.
type Supervisor struct {
	// Start runs the tunnel process and returns when it exits.
	Start func(ctx context.Context) error
	// StillWanted is asked after each exit. An error ends the supervision, which is how
	// a machine removed from the dashboard stops instead of retrying for ever.
	StillWanted func(ctx context.Context) error
	Log         func(format string, args ...any)
	// Sleep waits between restarts. Tests replace it.
	Sleep func(ctx context.Context, d time.Duration) error
	// Now is the clock. Tests replace it.
	Now func() time.Time
}

const (
	minBackoff = 2 * time.Second
	maxBackoff = 2 * time.Minute
	// A process that stayed up this long is considered to have been working.
	stableAfter = time.Minute
)

// Run returns nil when ctx ends, and an error when the tunnel should not be restarted.
func (s *Supervisor) Run(ctx context.Context) error {
	backoff := minBackoff
	for {
		started := s.Now()
		err := s.Start(ctx)
		if ctx.Err() != nil {
			return nil
		}
		if errors.Is(err, ErrReload) {
			// Stopped on purpose to pick up a new configuration: no waiting.
			backoff = minBackoff
			continue
		}
		if s.Now().Sub(started) >= stableAfter {
			backoff = minBackoff
		}
		s.Log("The tunnel stopped (%v).", err)
		if err := s.StillWanted(ctx); err != nil {
			if ctx.Err() != nil {
				return nil
			}
			if Final(err) {
				return err
			}
			// The dashboard being unreachable is no reason to give up on the tunnel.
			s.Log("Could not ask the dashboard (%v).", err)
		}
		s.Log("Starting it again in %s.", backoff)
		if s.Sleep(ctx, backoff) != nil {
			return nil
		}
		if backoff *= 2; backoff > maxBackoff {
			backoff = maxBackoff
		}
	}
}
