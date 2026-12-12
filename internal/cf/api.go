package cf

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/textproto"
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
	ID                 string            `json:"id,omitempty"`
	Name               string            `json:"name"`
	Domain             string            `json:"domain"`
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
