package setup

import (
	"context"
	"fmt"
	"net/http"

	"github.com/blackkspydo/portico/internal/cf"
)

const (
	accountScope = "com.cloudflare.api.account"
	zoneScope    = "com.cloudflare.api.account.zone"

	apiTokenSecret = "CF_API_TOKEN"
)

// workerPermissions is everything the dashboard Worker may do in Cloudflare on its own:
// run tunnels for machines, give services an address, and issue and enforce device
// certificates. It deliberately cannot edit login rules, including the one in front of
// the dashboard itself.
var workerPermissions = []struct{ name, scope string }{
	{"Cloudflare Tunnel Write", accountScope},
	{"DNS Write", zoneScope},
	{"SSL and Certificates Write", zoneScope},
	{"Zone WAF Write", zoneScope},
}

// ensureWorkerToken gives the Worker its own narrow Cloudflare API token. Failure is
// reported and tolerated: the dashboard works without it and says so, and a later run
// tries again.
func (in *Installer) ensureWorkerToken(ctx context.Context, state *State, record func(what, id string) error) error {
	if state.APITokenID != "" {
		token, err := in.CF.GetAccountToken(ctx, state.AccountID, state.APITokenID)
		usable := err == nil && token.Status == "active"
		if usable {
			// A recorded token proves nothing about the Worker holding it: an earlier run
			// may have stopped between creating the token and handing it over.
			held, heldErr := in.CF.WorkerHasSecret(ctx, state.AccountID, state.WorkerName, apiTokenSecret)
			switch {
			case heldErr != nil:
				in.say("  Note: could not check that the dashboard holds its Cloudflare token (%v). Leaving it as it is.", heldErr)
				return nil
			case held:
				return nil
			}
		}
		switch {
		case usable || err == nil:
			// Active but never delivered, or disabled by hand. Its value cannot be read
			// again, so it is replaced. The old one must be gone before it is forgotten.
			if delErr := in.CF.DeleteAccountToken(ctx, state.AccountID, state.APITokenID); delErr != nil && !cf.IsStatus(delErr, http.StatusNotFound) {
				in.say("  Note: could not replace the dashboard's Cloudflare token (%v). Run `portico init` again to retry.", delErr)
				return nil
			}
		case cf.IsStatus(err, http.StatusNotFound):
			// Deleted by hand.
		default:
			in.say("  Note: could not check the dashboard's Cloudflare token (%v). Leaving it as it is.", err)
			return nil
		}
		state.APITokenID = ""
		if err := record("nothing", ""); err != nil {
			return err
		}
	}

	in.say("Giving the dashboard its own limited Cloudflare access…")
	soft := func(reason string, err error) error {
		// "Not done" rather than "Note": the step that is going did not happen.
		in.say("  Not done: %s (%v).", reason, err)
		in.say("  The dashboard works, but cannot manage machines yet. Run `portico init` again to retry.")
		return nil
	}

	groups, err := in.CF.PermissionGroups(ctx, state.AccountID)
	if err != nil {
		return soft("this login is not allowed to create the token", err)
	}
	policies := map[string]*cf.TokenPolicy{
		accountScope: {Effect: "allow", Resources: map[string]string{accountScope + "." + state.AccountID: "*"}},
		zoneScope:    {Effect: "allow", Resources: map[string]string{zoneScope + "." + state.ZoneID: "*"}},
	}
	for _, want := range workerPermissions {
		id := ""
		for _, group := range groups {
			if group.Name == want.name && contains(group.Scopes, want.scope) {
				id = group.ID
				break
			}
		}
		if id == "" {
			return soft("Cloudflare no longer offers a permission this needs", fmt.Errorf("%q not found", want.name))
		}
		policies[want.scope].PermissionGroups = append(policies[want.scope].PermissionGroups, map[string]string{"id": id})
	}

	token, err := in.CF.CreateAccountToken(ctx, state.AccountID, "Portico dashboard ("+state.Name+")",
		[]cf.TokenPolicy{*policies[accountScope], *policies[zoneScope]})
	if err != nil {
		return soft("this login is not allowed to create the token", err)
	}
	state.APITokenID = token.ID
	// A hard failure: the token exists and nothing would know to delete it.
	if err := record("the dashboard's Cloudflare token", token.ID); err != nil {
		return err
	}
	if err := in.CF.PutWorkerSecret(ctx, state.AccountID, state.WorkerName, apiTokenSecret, token.Value); err != nil {
		// A token nothing holds is only a liability. Take it back.
		if delErr := in.CF.DeleteAccountToken(ctx, state.AccountID, token.ID); delErr == nil || cf.IsStatus(delErr, http.StatusNotFound) {
			state.APITokenID = ""
			if saveErr := record("nothing", ""); saveErr != nil {
				return saveErr
			}
		}
		return soft("could not hand the token to the dashboard", err)
	}
	return nil
}

func contains(values []string, want string) bool {
	for _, v := range values {
		if v == want {
			return true
		}
	}
	return false
}
