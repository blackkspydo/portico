// Package cf is a small client for the parts of the Cloudflare API that Portico uses.
package cf

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const DefaultBaseURL = "https://api.cloudflare.com/client/v4"

// maxResponseBytes bounds how much of a response is read, so a misbehaving endpoint
// cannot exhaust memory.
const maxResponseBytes = 8 << 20

type Client struct {
	BaseURL string
	Token   string
	HTTP    *http.Client
}

func New(token string) *Client {
	return &Client{
		BaseURL: DefaultBaseURL,
		Token:   token,
		HTTP: &http.Client{
			Timeout: 60 * time.Second,
			// API calls never need to follow a redirect, and following one could send the
			// bearer token to another host.
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
}

type apiMessage struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

// APIError is a failed Cloudflare API call.
type APIError struct {
	Method string
	Path   string
	Status int
	Errors []apiMessage
}

func (e *APIError) Error() string {
	parts := make([]string, 0, len(e.Errors))
	for _, m := range e.Errors {
		parts = append(parts, fmt.Sprintf("%s (code %d)", m.Message, m.Code))
	}
	detail := strings.Join(parts, "; ")
	if detail == "" {
		detail = "no error detail returned"
	}
	return fmt.Sprintf("cloudflare %s %s: HTTP %d: %s", e.Method, e.Path, e.Status, detail)
}

// IsStatus reports whether err is an APIError with the given HTTP status.
func IsStatus(err error, status int) bool {
	var apiErr *APIError
	return errors.As(err, &apiErr) && apiErr.Status == status
}

type envelope struct {
	Success bool            `json:"success"`
	Errors  []apiMessage    `json:"errors"`
	Result  json.RawMessage `json:"result"`
}

func (c *Client) send(ctx context.Context, method, path, contentType string, body io.Reader, out any) error {
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.Token)
	req.Header.Set("Accept", "application/json")
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	res, err := c.HTTP.Do(req)
	if err != nil {
		return fmt.Errorf("cloudflare %s %s: %w", method, path, err)
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, maxResponseBytes))
	if err != nil {
		return fmt.Errorf("cloudflare %s %s: reading response: %w", method, path, err)
	}

	var env envelope
	if len(bytes.TrimSpace(raw)) > 0 {
		if err := json.Unmarshal(raw, &env); err != nil {
			if res.StatusCode >= 200 && res.StatusCode < 300 {
				return fmt.Errorf("cloudflare %s %s: unexpected response body", method, path)
			}
			return &APIError{Method: method, Path: path, Status: res.StatusCode}
		}
	} else if res.StatusCode >= 200 && res.StatusCode < 300 {
		return nil
	}
	if res.StatusCode < 200 || res.StatusCode >= 300 || !env.Success {
		return &APIError{Method: method, Path: path, Status: res.StatusCode, Errors: env.Errors}
	}
	if out != nil && len(env.Result) > 0 && string(env.Result) != "null" {
		if err := json.Unmarshal(env.Result, out); err != nil {
			return fmt.Errorf("cloudflare %s %s: decoding result: %w", method, path, err)
		}
	}
	return nil
}

func (c *Client) call(ctx context.Context, method, path string, in, out any) error {
	if in == nil {
		return c.send(ctx, method, path, "", nil, out)
	}
	payload, err := json.Marshal(in)
	if err != nil {
		return err
	}
	return c.send(ctx, method, path, "application/json", bytes.NewReader(payload), out)
}

func q(values ...string) string {
	v := url.Values{}
	for i := 0; i+1 < len(values); i += 2 {
		v.Set(values[i], values[i+1])
	}
	return "?" + v.Encode()
}

func seg(s string) string { return url.PathEscape(s) }
