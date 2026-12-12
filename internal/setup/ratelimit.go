package setup

import (
	"context"
	"fmt"
	"net/http"

	"github.com/blackkspydo/portico/internal/cf"
)

const rateLimitPhase = "http_ratelimit"

// Machines call the agent path a handful of times an hour. This is far above that and
// far below what it takes to use up a free plan's daily allowance.
const agentRequestsPer10s = 20

func rateLimitRef(state *State) string { return "portico_" + state.InstallID }

// removeRateLimit deletes this install's rule, and only that: the rule is looked up
// again and must still carry this install's marker.
func (in *Installer) removeRateLimit(ctx context.Context, state *State) error {
	rules, err := in.CF.ZoneEntrypoint(ctx, state.ZoneID, rateLimitPhase)
	if err != nil {
		return err
	}
	for _, rule := range rules.Rules {
		if rule.ID == state.RateLimitRuleID && rule.Ref == rateLimitRef(state) {
			return in.CF.DeleteRule(ctx, state.ZoneID, rules.ID, rule.ID)
		}
	}
	return nil
}

// ensureRateLimit caps how fast one address may call the agent path, the only part of
// the dashboard strangers can reach. Without it a flood could use up the account's free
// daily allowance and lock the owner out until the next day.
//
// Failure is reported and tolerated. Free plans allow one such rule per domain, and the
// domain may already be using it.
func (in *Installer) ensureRateLimit(ctx context.Context, opts Options, state *State, record func(what, id string) error) error {
	soft := func(err error) error {
		in.say("  Note: could not limit how fast strangers may call %s%s/ (%v).", opts.Hostname, AgentPath, err)
		in.say("  Portico works without it. Free plans allow one rate limiting rule per domain; if yours is in use, that is why.")
		return nil
	}
	rule := cf.Rule{
		Ref:         rateLimitRef(state),
		Description: "Portico: limit calls to the machine endpoints (" + opts.Name + ")",
		// Everything the login exemptions let through, which includes "/agent" itself.
		Expression: fmt.Sprintf(`(http.host eq %q and (starts_with(http.request.uri.path, %q) or starts_with(http.request.uri.path, %q)))`, opts.Hostname, AgentPath, JoinPath),
		Action:     "block",
		Enabled:    true,
		RateLimit: &cf.RateLimit{
			Characteristics:   []string{"ip.src", "cf.colo.id"},
			Period:            10,
			RequestsPerPeriod: agentRequestsPer10s,
			MitigationTimeout: 10,
		},
	}

	existing, err := in.CF.ZoneEntrypoint(ctx, state.ZoneID, rateLimitPhase)
	missing := cf.IsStatus(err, http.StatusNotFound)
	if err != nil && !missing {
		return soft(err)
	}
	// Found by its marker rather than by the recorded ID, so a rule from a run that
	// stopped before recording it is updated instead of duplicated.
	for _, have := range existing.Rules {
		if have.Ref != rule.Ref {
			continue
		}
		if state.RateLimitRuleID != have.ID || state.RateLimitRulesetID != existing.ID {
			state.RateLimitRulesetID, state.RateLimitRuleID = existing.ID, have.ID
			if err := record("the rate limiting rule", have.ID); err != nil {
				return err
			}
		}
		if err := in.CF.UpdateRule(ctx, state.ZoneID, existing.ID, have.ID, rule); err != nil {
			return soft(err)
		}
		return nil
	}

	var updated cf.Ruleset
	if missing {
		updated, err = in.CF.CreateZoneEntrypoint(ctx, state.ZoneID, rateLimitPhase, rule)
	} else {
		updated, err = in.CF.AddRule(ctx, state.ZoneID, existing.ID, rule)
	}
	if err != nil {
		return soft(err)
	}
	for _, have := range updated.Rules {
		if have.Ref == rule.Ref {
			state.RateLimitRulesetID, state.RateLimitRuleID = updated.ID, have.ID
			return record("the rate limiting rule", have.ID)
		}
	}
	return soft(fmt.Errorf("Cloudflare accepted the rule but did not list it"))
}
