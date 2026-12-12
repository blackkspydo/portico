// Package agent is the part of Portico that runs on a machine being shared: it holds the
// machine's key and talks to the dashboard in the owner's Cloudflare account.
package agent

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
)

// Identity is what a machine keeps about itself. The private key never leaves this file.
type Identity struct {
	Version int `json:"version"`
	// URL is the dashboard this machine belongs to.
	URL string `json:"url"`
	// MachineID is empty until the dashboard has accepted a pairing code.
	MachineID  string `json:"machine_id,omitempty"`
	Name       string `json:"name"`
	PrivateKey string `json:"private_key"`
}

const identityVersion = 1

// DefaultIdentityPath is where the identity lives when the user does not choose a path.
func DefaultIdentityPath() (string, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("finding the config directory: %w", err)
	}
	// Its own directory: install state files live next door, named after the install.
	return filepath.Join(dir, "portico", "agent", "identity.json"), nil
}

func NewIdentity(url, name string) (*Identity, error) {
	_, private, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return nil, err
	}
	return &Identity{
		Version:    identityVersion,
		URL:        url,
		Name:       name,
		PrivateKey: base64.RawURLEncoding.EncodeToString(private.Seed()),
	}, nil
}

func (id *Identity) key() (ed25519.PrivateKey, error) {
	seed, err := base64.RawURLEncoding.DecodeString(id.PrivateKey)
	if err != nil || len(seed) != ed25519.SeedSize {
		return nil, errors.New("the machine's key is damaged")
	}
	return ed25519.NewKeyFromSeed(seed), nil
}

// PublicKey is the form the dashboard stores.
func (id *Identity) PublicKey() (string, error) {
	key, err := id.key()
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(key.Public().(ed25519.PublicKey)), nil
}

// Fingerprint is a short form of the public key that a person can compare by eye. The
// dashboard computes the same value from the key it received.
func (id *Identity) Fingerprint() (string, error) {
	key, err := id.key()
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256(key.Public().(ed25519.PublicKey))
	text := hex.EncodeToString(sum[:8])
	return text[0:4] + "-" + text[4:8] + "-" + text[8:12] + "-" + text[12:16], nil
}

// LoadIdentity returns nil, nil when this machine has no identity yet.
func LoadIdentity(path string) (*Identity, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var id Identity
	if err := json.Unmarshal(raw, &id); err != nil {
		return nil, fmt.Errorf("identity file %s is not valid: %w", path, err)
	}
	if id.Version != identityVersion {
		return nil, fmt.Errorf("identity file %s has version %d; this portico understands version %d", path, id.Version, identityVersion)
	}
	if _, err := id.key(); err != nil {
		return nil, fmt.Errorf("identity file %s: %w", path, err)
	}
	return &id, nil
}

// SaveIdentity writes atomically and readable by this user only.
func SaveIdentity(path string, id *Identity) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return err
	}
	raw, err := json.MarshalIndent(id, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".agent-*")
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

func RemoveIdentity(path string) error {
	if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
