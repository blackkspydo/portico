package setup

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/blackkspydo/portico/internal/cf"
)

const firewallPhase = "http_request_firewall_custom"

// privateRuleRef must match ruleRef in worker/src/services.ts.
func privateRuleRef(state *State) string { return "portico_" + state.InstallID + "_private" }

func alreadyRevoked(err error) bool {
	text := strings.ToLower(err.Error())
	return cf.IsStatus(err, http.StatusBadRequest) && (strings.Contains(text, "already deleted") || strings.Contains(text, "already revoked"))
}

// removeServices takes down everything the dashboard made for services and devices: each
// service's address, the firewall rule that kept private ones private, the list of
// hostnames browsers are asked for a certificate on, and the device certificates.
//
// It reads the dashboard's database, so it runs before the database is deleted. It
// removes only what that database lists or what carries this install's ID.
func (in *Installer) removeServices(ctx context.Context, state *State) error {
	missingTable := func(err error) bool { return err != nil && strings.Contains(err.Error(), "no such table") }
	services, err := in.CF.SelectD1(ctx, state.AccountID, state.D1DatabaseID, "SELECT hostname, dns_record_id FROM services")
	if missingTable(err) {
		// A database from before services existed has nothing to remove.
		return nil
	}
	if err != nil {
		return fmt.Errorf("reading the list of services: %w", err)
	}
	devices, err := in.CF.SelectD1(ctx, state.AccountID, state.D1DatabaseID, "SELECT cert_id FROM devices")
	if err != nil && !missingTable(err) {
		return fmt.Errorf("reading the list of devices: %w", err)
	}
	if len(services) == 0 && len(devices) == 0 {
		// The rule and the certificate hostnames exist only while there are services.
		return nil
	}
	gone := func(err error) bool { return err == nil || cf.IsStatus(err, http.StatusNotFound) }

	ours := map[string]bool{}
	for _, service := range services {
		hostname, _ := service["hostname"].(string)
		recordID, _ := service["dns_record_id"].(string)
		if hostname == "" {
			continue
		}
		ours[hostname] = true
		// A record is deleted only if it is the one the dashboard made: under this
		// name, and either the ID the dashboard wrote down or carrying this install's
		// mark (the dashboard can make a record without learning its ID).
		records, err := in.CF.DNSRecordsByName(ctx, state.ZoneID, hostname)
		if err != nil {
			return fmt.Errorf("looking up %s: %w", hostname, err)
		}
		for _, record := range records {
			marked := record.Type == "CNAME" && record.Comment == "portico:"+state.InstallID
			if !marked && (recordID == "" || record.ID != recordID) {
				continue
			}
			recordID := record.ID
			in.say("Removing address %s…", hostname)
			if err := in.CF.DeleteDNSRecord(ctx, state.ZoneID, recordID); !gone(err) {
				return fmt.Errorf("removing address %s: %w", hostname, err)
			}
		}
	}

	ruleset, err := in.CF.ZoneEntrypoint(ctx, state.ZoneID, firewallPhase)
	if err != nil && !cf.IsStatus(err, http.StatusNotFound) {
		return fmt.Errorf("reading the domain's firewall rules: %w", err)
	}
	for _, rule := range ruleset.Rules {
		if rule.Ref != privateRuleRef(state) {
			continue
		}
		in.say("Removing the rule that kept services private…")
		if err := in.CF.DeleteRule(ctx, state.ZoneID, ruleset.ID, rule.ID); !gone(err) {
			return fmt.Errorf("removing the private services rule: %w", err)
		}
	}

	if len(ours) > 0 {
		current, err := in.CF.CertificateHostnames(ctx, state.ZoneID)
		if err != nil {
			return fmt.Errorf("reading the certificate hostnames: %w", err)
		}
		keep := []string{}
		for _, hostname := range current {
			if !ours[hostname] {
				keep = append(keep, hostname)
			}
		}
		if len(keep) != len(current) {
			if err := in.CF.SetCertificateHostnames(ctx, state.ZoneID, keep); err != nil {
				return fmt.Errorf("updating the certificate hostnames: %w", err)
			}
		}
	}

	if len(devices) > 0 {
		in.say("Revoking %d device certificate(s)…", len(devices))
	}
	for _, device := range devices {
		certID, _ := device["cert_id"].(string)
		if certID == "" {
			continue
		}
		// Cloudflare answers 400 "already deleted" for a certificate revoked earlier.
		if err := in.CF.RevokeClientCertificate(ctx, state.ZoneID, certID); err != nil && !gone(err) && !alreadyRevoked(err) {
			return fmt.Errorf("revoking a device certificate: %w", err)
		}
	}
	return nil
}
