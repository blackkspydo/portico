package setup

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
)

// State records what this install created in the user's Cloudflare account. It holds
// identifiers only, never credentials. Uninstall removes exactly what is listed here.
type State struct {
	Version   int    `json:"version"`
	InstallID string `json:"install_id"`
	// Name is the --name this install was created with. It never changes.
	Name string `json:"name"`

	AccountID   string `json:"account_id"`
	AccountName string `json:"account_name,omitempty"`
	ZoneID      string `json:"zone_id"`
	ZoneName    string `json:"zone_name"`
	Hostname    string `json:"hostname"`
	OwnerEmail  string `json:"owner_email"`
	TeamDomain  string `json:"team_domain,omitempty"`

	D1DatabaseID   string `json:"d1_database_id,omitempty"`
	AccessPolicyID string `json:"access_policy_id,omitempty"`
	AccessAppID    string `json:"access_app_id,omitempty"`
	AccessAudience string `json:"access_audience,omitempty"`
	WorkerName     string `json:"worker_name,omitempty"`
	WorkerDomainID string `json:"worker_domain_id,omitempty"`
}

const stateVersion = 1

// DefaultStatePath is where state lives when the user does not choose a path.
func DefaultStatePath(name string) (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("finding the config directory: %w", err)
	}
	return filepath.Join(dir, "portico", name+".json"), nil
}

// LoadState returns nil, nil when there is no state file yet.
func LoadState(path string) (*State, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var state State
	if err := json.Unmarshal(raw, &state); err != nil {
		return nil, fmt.Errorf("state file %s is not valid: %w", path, err)
	}
	if state.Version != stateVersion {
		return nil, fmt.Errorf("state file %s has version %d; this portico understands version %d", path, state.Version, stateVersion)
	}
	return &state, nil
}

// SaveState writes atomically, so an interrupted run never leaves a half-written file.
func SaveState(path string, state *State) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(state, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".state-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if err := tmp.Chmod(0o600); err != nil {
		tmp.Close()
		return err
	}
	if _, err := tmp.Write(append(raw, '\n')); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}

func newInstallID() (string, error) {
	buf := make([]byte, 8)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

func removeFile(path string) error {
	if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
