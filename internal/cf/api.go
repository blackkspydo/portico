package cf

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/textproto"
	"net/url"
)

type User struct {
	ID    string `json:"id"`
	Email string `json:"email"`
}

func (c *Client) CurrentUser(ctx context.Context) (User, error) {
	var out User
	return out, c.call(ctx, http.MethodGet, "/user", nil, &out)
}

type Account struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Zone struct {
	ID      string  `json:"id"`
	Name    string  `json:"name"`
	Status  string  `json:"status"`
	Account Account `json:"account"`
}

// Zones lists up to 200 zones. That is plenty for a personal account; paging can come
// when someone needs it.
func (c *Client) Zones(ctx context.Context) ([]Zone, error) {
	var all []Zone
	for page := 1; page <= 4; page++ {
		var out []Zone
		if err := c.call(ctx, http.MethodGet, "/zones"+q("per_page", "50", "page", fmt.Sprint(page)), nil, &out); err != nil {
			return nil, err
		}
		all = append(all, out...)
		if len(out) < 50 {
			break
		}
	}
	return all, nil
}

type DNSRecord struct {
	ID      string `json:"id"`
	Type    string `json:"type"`
	Name    string `json:"name"`
	Content string `json:"content"`
	Comment string `json:"comment"`
}

func (c *Client) DNSRecordsByName(ctx context.Context, zoneID, name string) ([]DNSRecord, error) {
	var out []DNSRecord
	return out, c.call(ctx, http.MethodGet, "/zones/"+seg(zoneID)+"/dns_records"+q("name", name), nil, &out)
}

// --- Zero Trust / Access ---

type AccessOrganization struct {
	Name       string `json:"name"`
	AuthDomain string `json:"auth_domain"`
}

func (c *Client) AccessOrganization(ctx context.Context, accountID string) (AccessOrganization, error) {
	var out AccessOrganization
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/access/organizations", nil, &out)
}

type AccessPolicy struct {
	ID       string           `json:"id,omitempty"`
	Name     string           `json:"name"`
	Decision string           `json:"decision"`
	Include  []map[string]any `json:"include"`
}

// EmailPolicy allows exactly one email address.
func EmailPolicy(name, email string) AccessPolicy {
	return AccessPolicy{
		Name:     name,
		Decision: "allow",
		Include:  []map[string]any{{"email": map[string]string{"email": email}}},
	}
}

// BypassPolicy lets every request through without a login. It is only ever attached to
// the agent path, where the Worker checks a machine's signature instead.
func BypassPolicy(name string) AccessPolicy {
	return AccessPolicy{
		Name:     name,
		Decision: "bypass",
		Include:  []map[string]any{{"everyone": map[string]any{}}},
	}
}

func (c *Client) CreateAccessPolicy(ctx context.Context, accountID string, policy AccessPolicy) (AccessPolicy, error) {
	var out AccessPolicy
	return out, c.call(ctx, http.MethodPost, "/accounts/"+seg(accountID)+"/access/policies", policy, &out)
}

func (c *Client) UpdateAccessPolicy(ctx context.Context, accountID, policyID string, policy AccessPolicy) error {
	policy.ID = ""
	return c.call(ctx, http.MethodPut, "/accounts/"+seg(accountID)+"/access/policies/"+seg(policyID), policy, nil)
}

func (c *Client) DeleteAccessPolicy(ctx context.Context, accountID, policyID string) error {
	return c.call(ctx, http.MethodDelete, "/accounts/"+seg(accountID)+"/access/policies/"+seg(policyID), nil, nil)
}

type AccessPolicyRef struct {
	ID         string `json:"id"`
	Precedence int    `json:"precedence"`
}

type AccessApp struct {
	ID     string `json:"id,omitempty"`
	Name   string `json:"name"`
	Domain string `json:"domain"`
	// SelfHostedDomains lists every address the rule covers. Cloudflare fills it from
	// Domain when it is left out, and it can hold more addresses than Domain shows.
	SelfHostedDomains  []string          `json:"self_hosted_domains,omitempty"`
	Type               string            `json:"type"`
	SessionDuration    string            `json:"session_duration,omitempty"`
	AppLauncherVisible bool              `json:"app_launcher_visible"`
	HTTPOnlyCookie     bool              `json:"http_only_cookie_attribute"`
	Audience           string            `json:"aud,omitempty"`
	Policies           []AccessPolicyRef `json:"policies"`
}

func (c *Client) AccessApps(ctx context.Context, accountID string) ([]AccessApp, error) {
	var out []AccessApp
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/access/apps"+q("per_page", "1000"), nil, &out)
}

func (c *Client) GetAccessApp(ctx context.Context, accountID, appID string) (AccessApp, error) {
	var out AccessApp
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/access/apps/"+seg(appID), nil, &out)
}

func (c *Client) CreateAccessApp(ctx context.Context, accountID string, app AccessApp) (AccessApp, error) {
	var out AccessApp
	return out, c.call(ctx, http.MethodPost, "/accounts/"+seg(accountID)+"/access/apps", app, &out)
}

func (c *Client) UpdateAccessApp(ctx context.Context, accountID, appID string, app AccessApp) (AccessApp, error) {
	app.ID = ""
	app.Audience = ""
	var out AccessApp
	return out, c.call(ctx, http.MethodPut, "/accounts/"+seg(accountID)+"/access/apps/"+seg(appID), app, &out)
}

func (c *Client) DeleteAccessApp(ctx context.Context, accountID, appID string) error {
	return c.call(ctx, http.MethodDelete, "/accounts/"+seg(accountID)+"/access/apps/"+seg(appID), nil, nil)
}

// --- D1 ---

type D1Database struct {
	UUID string `json:"uuid"`
	Name string `json:"name"`
}

func (c *Client) D1Databases(ctx context.Context, accountID, name string) ([]D1Database, error) {
	var out []D1Database
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/d1/database"+q("name", name, "per_page", "100"), nil, &out)
}

func (c *Client) GetD1Database(ctx context.Context, accountID, databaseID string) (D1Database, error) {
	var out D1Database
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/d1/database/"+seg(databaseID), nil, &out)
}

func (c *Client) CreateD1Database(ctx context.Context, accountID, name string) (D1Database, error) {
	var out D1Database
	return out, c.call(ctx, http.MethodPost, "/accounts/"+seg(accountID)+"/d1/database", map[string]string{"name": name}, &out)
}

func (c *Client) DeleteD1Database(ctx context.Context, accountID, databaseID string) error {
	return c.call(ctx, http.MethodDelete, "/accounts/"+seg(accountID)+"/d1/database/"+seg(databaseID), nil, nil)
}

// SelectD1 runs one statement with parameters and returns its rows.
func (c *Client) SelectD1(ctx context.Context, accountID, databaseID, sql string, params ...any) ([]map[string]any, error) {
	var out []struct {
		Success bool             `json:"success"`
		Results []map[string]any `json:"results"`
	}
	if params == nil {
		params = []any{}
	}
	path := "/accounts/" + seg(accountID) + "/d1/database/" + seg(databaseID) + "/query"
	if err := c.call(ctx, http.MethodPost, path, map[string]any{"sql": sql, "params": params}, &out); err != nil {
		return nil, err
	}
	if len(out) != 1 || !out[0].Success {
		return nil, errors.New("d1 statement failed")
	}
	return out[0].Results, nil
}

// QueryD1 runs SQL and fails if any statement in it failed.
func (c *Client) QueryD1(ctx context.Context, accountID, databaseID, sql string) error {
	var out []struct {
		Success bool `json:"success"`
	}
	path := "/accounts/" + seg(accountID) + "/d1/database/" + seg(databaseID) + "/query"
	if err := c.call(ctx, http.MethodPost, path, map[string]any{"sql": sql, "params": []string{}}, &out); err != nil {
		return err
	}
	for i, statement := range out {
		if !statement.Success {
			return fmt.Errorf("d1 statement %d failed", i+1)
		}
	}
	return nil
}

// --- Workers ---

type WorkerBinding map[string]string

func D1Binding(name, databaseID string) WorkerBinding {
	return WorkerBinding{"type": "d1", "name": name, "id": databaseID}
}

func TextBinding(name, text string) WorkerBinding {
	return WorkerBinding{"type": "plain_text", "name": name, "text": text}
}

type WorkerUpload struct {
	Name              string
	ModuleName        string
	Module            []byte
	CompatibilityDate string
	Bindings          []WorkerBinding
}

func (c *Client) UploadWorker(ctx context.Context, accountID string, upload WorkerUpload) error {
	metadata, err := json.Marshal(map[string]any{
		"main_module":        upload.ModuleName,
		"compatibility_date": upload.CompatibilityDate,
		"bindings":           upload.Bindings,
		// Secrets are set through their own endpoint; without this a re-upload drops them.
		"keep_bindings": []string{"secret_text", "secret_key"},
	})
	if err != nil {
		return err
	}

	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	writePart := func(name, filename, contentType string, data []byte) error {
		header := textproto.MIMEHeader{}
		disposition := fmt.Sprintf(`form-data; name=%q`, name)
		if filename != "" {
			disposition += fmt.Sprintf(`; filename=%q`, filename)
		}
		header.Set("Content-Disposition", disposition)
		header.Set("Content-Type", contentType)
		part, err := form.CreatePart(header)
		if err != nil {
			return err
		}
		_, err = part.Write(data)
		return err
	}
	if err := writePart("metadata", "", "application/json", metadata); err != nil {
		return err
	}
	if err := writePart(upload.ModuleName, upload.ModuleName, "application/javascript+module", upload.Module); err != nil {
		return err
	}
	if err := form.Close(); err != nil {
		return err
	}
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(upload.Name)
	return c.send(ctx, http.MethodPut, path, form.FormDataContentType(), &body, nil)
}

// WorkerExists reports whether a Worker with this name is already in the account.
func (c *Client) WorkerExists(ctx context.Context, accountID, name string) (bool, error) {
	var out []struct {
		ID string `json:"id"`
	}
	if err := c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/workers/scripts", nil, &out); err != nil {
		return false, err
	}
	for _, script := range out {
		if script.ID == name {
			return true, nil
		}
	}
	return false, nil
}

// WorkerHasSecret reports whether a Worker holds a secret of this name. Cloudflare never
// returns a secret's value, only that it is there.
func (c *Client) WorkerHasSecret(ctx context.Context, accountID, name, secret string) (bool, error) {
	var out struct {
		Bindings []struct {
			Type string `json:"type"`
			Name string `json:"name"`
		} `json:"bindings"`
	}
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(name) + "/settings"
	if err := c.call(ctx, http.MethodGet, path, nil, &out); err != nil {
		return false, err
	}
	for _, b := range out.Bindings {
		if b.Type == "secret_text" && b.Name == secret {
			return true, nil
		}
	}
	return false, nil
}

// WorkerTextBinding returns the value of a plain-text binding on a Worker, or "" when
// the Worker has no such binding.
func (c *Client) WorkerTextBinding(ctx context.Context, accountID, name, binding string) (string, error) {
	var out struct {
		Bindings []struct {
			Type string `json:"type"`
			Name string `json:"name"`
			Text string `json:"text"`
		} `json:"bindings"`
	}
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(name) + "/settings"
	if err := c.call(ctx, http.MethodGet, path, nil, &out); err != nil {
		return "", err
	}
	for _, b := range out.Bindings {
		if b.Type == "plain_text" && b.Name == binding {
			return b.Text, nil
		}
	}
	return "", nil
}

// DisableWorkersDev turns off the workers.dev address and preview addresses, which would
// otherwise serve the Worker outside the Access login.
func (c *Client) DisableWorkersDev(ctx context.Context, accountID, name string) error {
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(name) + "/subdomain"
	return c.call(ctx, http.MethodPost, path, map[string]bool{"enabled": false, "previews_enabled": false}, nil)
}

func (c *Client) DeleteWorker(ctx context.Context, accountID, name string) error {
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(name) + q("force", "true")
	return c.call(ctx, http.MethodDelete, path, nil, nil)
}

type WorkerDomain struct {
	ID       string `json:"id"`
	Hostname string `json:"hostname"`
	Service  string `json:"service"`
	ZoneID   string `json:"zone_id"`
}

func (c *Client) WorkerDomains(ctx context.Context, accountID, hostname string) ([]WorkerDomain, error) {
	var out []WorkerDomain
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/workers/domains"+q("hostname", hostname), nil, &out)
}

func (c *Client) AttachWorkerDomain(ctx context.Context, accountID string, domain WorkerDomain) (WorkerDomain, error) {
	var out WorkerDomain
	body := map[string]string{
		"hostname":    domain.Hostname,
		"service":     domain.Service,
		"zone_id":     domain.ZoneID,
		"environment": "production",
	}
	return out, c.call(ctx, http.MethodPut, "/accounts/"+seg(accountID)+"/workers/domains", body, &out)
}

func (c *Client) DetachWorkerDomain(ctx context.Context, accountID, domainID string) error {
	return c.call(ctx, http.MethodDelete, "/accounts/"+seg(accountID)+"/workers/domains/"+seg(domainID), nil, nil)
}

// PutWorkerSecret sets a secret on a Worker. The value is write-only: Cloudflare never
// returns it again.
func (c *Client) PutWorkerSecret(ctx context.Context, accountID, script, name, value string) error {
	path := "/accounts/" + seg(accountID) + "/workers/scripts/" + seg(script) + "/secrets"
	return c.call(ctx, http.MethodPut, path, map[string]string{"name": name, "text": value, "type": "secret_text"}, nil)
}

// --- Account-owned API tokens ---

type PermissionGroup struct {
	ID     string   `json:"id"`
	Name   string   `json:"name"`
	Scopes []string `json:"scopes"`
}

func (c *Client) PermissionGroups(ctx context.Context, accountID string) ([]PermissionGroup, error) {
	var out []PermissionGroup
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/tokens/permission_groups", nil, &out)
}

type TokenPolicy struct {
	Effect           string              `json:"effect"`
	Resources        map[string]string   `json:"resources"`
	PermissionGroups []map[string]string `json:"permission_groups"`
}

type AccountToken struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	// Value is only present in the response to creation.
	Value string `json:"value"`
}

func (c *Client) CreateAccountToken(ctx context.Context, accountID, name string, policies []TokenPolicy) (AccountToken, error) {
	var out AccountToken
	body := map[string]any{"name": name, "policies": policies}
	return out, c.call(ctx, http.MethodPost, "/accounts/"+seg(accountID)+"/tokens", body, &out)
}

func (c *Client) GetAccountToken(ctx context.Context, accountID, tokenID string) (AccountToken, error) {
	var out AccountToken
	return out, c.call(ctx, http.MethodGet, "/accounts/"+seg(accountID)+"/tokens/"+seg(tokenID), nil, &out)
}

func (c *Client) DeleteAccountToken(ctx context.Context, accountID, tokenID string) error {
	return c.call(ctx, http.MethodDelete, "/accounts/"+seg(accountID)+"/tokens/"+seg(tokenID), nil, nil)
}

// --- Rulesets ---

type RateLimit struct {
	Characteristics   []string `json:"characteristics"`
	Period            int      `json:"period"`
	RequestsPerPeriod int      `json:"requests_per_period"`
	MitigationTimeout int      `json:"mitigation_timeout"`
}

type Rule struct {
	ID          string     `json:"id,omitempty"`
	Ref         string     `json:"ref,omitempty"`
	Description string     `json:"description"`
	Expression  string     `json:"expression"`
	Action      string     `json:"action"`
	Enabled     bool       `json:"enabled"`
	RateLimit   *RateLimit `json:"ratelimit,omitempty"`
}

type Ruleset struct {
	ID    string `json:"id"`
	Rules []Rule `json:"rules"`
}

func entrypoint(zoneID, phase string) string {
	return "/zones/" + seg(zoneID) + "/rulesets/phases/" + seg(phase) + "/entrypoint"
}

// ZoneEntrypoint returns the zone's rules for one phase. A zone that has never had a
// rule in that phase answers 404.
func (c *Client) ZoneEntrypoint(ctx context.Context, zoneID, phase string) (Ruleset, error) {
	var out Ruleset
	return out, c.call(ctx, http.MethodGet, entrypoint(zoneID, phase), nil, &out)
}

// CreateZoneEntrypoint makes the phase's rule list with one rule in it. Only for a zone
// where ZoneEntrypoint answered 404: it would replace an existing list.
func (c *Client) CreateZoneEntrypoint(ctx context.Context, zoneID, phase string, rule Rule) (Ruleset, error) {
	var out Ruleset
	return out, c.call(ctx, http.MethodPut, entrypoint(zoneID, phase), map[string]any{"rules": []Rule{rule}}, &out)
}

// AddRule appends a rule to an existing list, leaving the others as they are.
func (c *Client) AddRule(ctx context.Context, zoneID, rulesetID string, rule Rule) (Ruleset, error) {
	var out Ruleset
	return out, c.call(ctx, http.MethodPost, "/zones/"+seg(zoneID)+"/rulesets/"+seg(rulesetID)+"/rules", rule, &out)
}

func (c *Client) UpdateRule(ctx context.Context, zoneID, rulesetID, ruleID string, rule Rule) error {
	rule.ID = ""
	return c.call(ctx, http.MethodPatch, "/zones/"+seg(zoneID)+"/rulesets/"+seg(rulesetID)+"/rules/"+seg(ruleID), rule, nil)
}

func (c *Client) DeleteRule(ctx context.Context, zoneID, rulesetID, ruleID string) error {
	return c.call(ctx, http.MethodDelete, "/zones/"+seg(zoneID)+"/rulesets/"+seg(rulesetID)+"/rules/"+seg(ruleID), nil, nil)
}

// --- Tunnels ---

type Tunnel struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Tunnels lists the account's live tunnels whose name starts with prefix.
func (c *Client) Tunnels(ctx context.Context, accountID, prefix string) ([]Tunnel, error) {
	const perPage = 1000
	var out []Tunnel
	// The limit only guards against a loop; one page already holds a thousand tunnels.
	for page := 1; page <= 50; page++ {
		var batch []Tunnel
		path := fmt.Sprintf("/accounts/%s/cfd_tunnel?is_deleted=false&per_page=%d&page=%d&include_prefix=%s", seg(accountID), perPage, page, url.QueryEscape(prefix))
		if err := c.call(ctx, http.MethodGet, path, nil, &batch); err != nil {
			return nil, err
		}
		out = append(out, batch...)
		if len(batch) < perPage {
			return out, nil
		}
	}
	return nil, errors.New("too many tunnels to list")
}

// DeleteTunnel cuts a tunnel's connections, then deletes it. Cloudflare refuses to
// delete a tunnel that is still connected.
func (c *Client) DeleteTunnel(ctx context.Context, accountID, tunnelID string) error {
	path := "/accounts/" + seg(accountID) + "/cfd_tunnel/" + seg(tunnelID)
	if err := c.call(ctx, http.MethodDelete, path+"/connections", nil, nil); err != nil && !IsStatus(err, http.StatusNotFound) {
		return err
	}
	return c.call(ctx, http.MethodDelete, path, nil, nil)
}

func (c *Client) DeleteDNSRecord(ctx context.Context, zoneID, recordID string) error {
	return c.call(ctx, http.MethodDelete, "/zones/"+seg(zoneID)+"/dns_records/"+seg(recordID), nil, nil)
}

// CertificateHostnames lists the hostnames on which Cloudflare asks visitors' browsers
// for a client certificate from the domain's managed authority.
func (c *Client) CertificateHostnames(ctx context.Context, zoneID string) ([]string, error) {
	var out struct {
		Hostnames []string `json:"hostnames"`
	}
	err := c.call(ctx, http.MethodGet, "/zones/"+seg(zoneID)+"/certificate_authorities/hostname_associations", nil, &out)
	return out.Hostnames, err
}

func (c *Client) SetCertificateHostnames(ctx context.Context, zoneID string, hostnames []string) error {
	body := map[string]any{"hostnames": hostnames}
	return c.call(ctx, http.MethodPut, "/zones/"+seg(zoneID)+"/certificate_authorities/hostname_associations", body, nil)
}

func (c *Client) RevokeClientCertificate(ctx context.Context, zoneID, certificateID string) error {
	return c.call(ctx, http.MethodDelete, "/zones/"+seg(zoneID)+"/client_certificates/"+seg(certificateID), nil, nil)
}

// SetWorkerSchedules replaces the times at which a Worker runs by itself.
func (c *Client) SetWorkerSchedules(ctx context.Context, accountID, name string, crons []string) error {
	body := make([]map[string]string, 0, len(crons))
	for _, cron := range crons {
		body = append(body, map[string]string{"cron": cron})
	}
	return c.call(ctx, http.MethodPut, "/accounts/"+seg(accountID)+"/workers/scripts/"+seg(name)+"/schedules", body, nil)
}
