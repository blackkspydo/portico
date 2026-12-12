package setup

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
)

// AddThisMachine puts the computer running setup on the machine list, already approved.
//
// Other machines prove themselves with a pairing code and wait for approval. This one
// needs neither: whoever runs setup has just logged in to the Cloudflare account that
// owns the dashboard, and the machine's key is written straight into the dashboard's
// database over that login rather than sent through the public pairing endpoint.
func (in *Installer) AddThisMachine(ctx context.Context, state *State, identityPath, name string) error {
	if state.D1DatabaseID == "" || state.Hostname == "" {
		return errors.New("Portico is not set up yet")
	}
	if !agent.ValidName(name) {
		return fmt.Errorf("the name %q will not do; pass another with --machine-name", name)
	}
	dashboard := "https://" + state.Hostname
	id, err := agent.LoadIdentity(identityPath)
	if err != nil {
		return err
	}
	switch {
	case id == nil:
		if id, err = agent.NewIdentity(dashboard, name); err != nil {
			return err
		}
	case id.URL != dashboard:
		// The dashboard may simply have moved to a new address. If this install's
		// database already lists the key, it is the same machine of the same install.
		key, keyErr := id.PublicKey()
		if keyErr != nil {
			return keyErr
		}
		rows, err := in.CF.SelectD1(ctx, state.AccountID, state.D1DatabaseID, "SELECT id FROM machines WHERE public_key = ?1", key)
		if err != nil {
			return err
		}
		if len(rows) == 1 {
			id.URL = dashboard
			break
		}
		return fmt.Errorf("this computer is already a machine of %s. Run `portico agent forget` first if it should join this dashboard instead", id.URL)
	}
	// Used only if the key is not listed yet. It is written to the identity file after
	// the dashboard's database has confirmed it, never before: a machine ID on disk
	// means "paired", and `portico agent pair` refuses to run over it. Always a new one:
	// an ID this machine held before it was removed may still have a tunnel waiting to
	// be deleted under it.
	buf := make([]byte, 8)
	if _, err := rand.Read(buf); err != nil {
		return err
	}
	candidate := hex.EncodeToString(buf)
	publicKey, err := id.PublicKey()
	if err != nil {
		return err
	}
	fingerprint, err := id.Fingerprint()
	if err != nil {
		return err
	}
	// The key is on disk before the dashboard hears of it.
	if err := agent.SaveIdentity(identityPath, id); err != nil {
		return fmt.Errorf("cannot save this machine's key: %w", err)
	}

	now := time.Now().Unix()
	// If the key is already listed (an earlier run, or a pairing that was never approved),
	// that entry is approved and kept; otherwise a new one is added.
	rows, err := in.CF.SelectD1(ctx, state.AccountID, state.D1DatabaseID,
		"INSERT INTO machines (id, name, public_key, fingerprint, status, created_at, approved_at) VALUES (?1, ?2, ?3, ?4, 'active', ?5, ?5) "+
			"ON CONFLICT(public_key) DO UPDATE SET status = 'active', approved_at = COALESCE(approved_at, ?5) RETURNING id, name",
		candidate, id.Name, publicKey, fingerprint, now)
	if err != nil {
		return err
	}
	if len(rows) != 1 {
		return errors.New("the dashboard's database did not confirm the machine")
	}
	listedID, _ := rows[0]["id"].(string)
	listedName, _ := rows[0]["name"].(string)
	if listedID == "" {
		return errors.New("the dashboard's database did not confirm the machine")
	}
	if listedID != id.MachineID || (agent.ValidName(listedName) && listedName != id.Name) {
		id.MachineID = listedID
		if agent.ValidName(listedName) {
			id.Name = listedName
		}
		if err := agent.SaveIdentity(identityPath, id); err != nil {
			return err
		}
	}
	in.say("This computer is on your list of machines as %q.", id.Name)
	return nil
}

// ForgetThisMachine deletes this computer's key if it belongs to the dashboard at
// hostname, whose database is gone.
func ForgetThisMachine(identityPath, hostname string) {
	if id, err := agent.LoadIdentity(identityPath); err == nil && id != nil && id.URL == "https://"+hostname {
		_ = agent.RemoveIdentity(identityPath)
		// The tunnel went with the database too, so its secret is of no use.
		_ = agent.RemoveTunnelFiles(agent.TunnelFilesFor(identityPath))
	}
}
