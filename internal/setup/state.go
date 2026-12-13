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
	// The agent path is exempt from the login: machines sign their requests instead.
	AgentPolicyID string `json:"agent_policy_id,omitempty"`
	AgentAppID    string `json:"agent_app_id,omitempty"`
	// JoinAppID is the login exemption for the page a new device opens.
	JoinAppID string `json:"join_app_id,omitempty"`
	// The rule that caps how fast strangers may call the agent path.
	RateLimitRulesetID string `json:"rate_limit_ruleset_id,omitempty"`
	RateLimitRuleID    string `json:"rate_limit_rule_id,omitempty"`
	WorkerName         string `json:"worker_name,omitempty"`
	WorkerDomainID     string `json:"worker_domain_id,omitempty"`
	// APITokenID identifies the Worker's Cloudflare API token. The token's value is
	// never written here; only the Worker holds it.
	APITokenID string `json:"api_token_id,omitempty"`

	// Which dashboard was last published in full, and by which version of portico.
	// Empty when that is not known: an install made before this was recorded, or a
	// run that did not finish. See bundle.Hash.
	DashboardHash    string `json:"dashboard_hash,omitempty"`
	DashboardVersion string `json:"dashboard_version,omitempty"`
}

// Version 2 added the machine rule and the dashboard's token. Older builds refuse a
// version-2 file, so they cannot uninstall while leaving those two behind.
const stateVersion = 2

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
	if state.InstallID == "" || state.Name == "" {
		return nil, fmt.Errorf("%s is not a Portico state file", path)
	}
	if state.Version == 1 {
		// Version 1 has the same fields, minus the ones added since.
		state.Version = stateVersion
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
