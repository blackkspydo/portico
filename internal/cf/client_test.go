package cf

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func serve(t *testing.T, handler http.HandlerFunc) *Client {
	t.Helper()
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)
	client := New("secret-token")
	client.BaseURL = server.URL
	return client
}

func TestAFailureReportedInA200BodyIsStillAnError(t *testing.T) {
	client := serve(t, func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`{"success":false,"errors":[{"code":7003,"message":"no route"}],"result":null}`))
	})
	_, err := client.CurrentUser(context.Background())
	if err == nil || !strings.Contains(err.Error(), "no route (code 7003)") {
		t.Fatalf("got %v", err)
	}
	if strings.Contains(err.Error(), "secret-token") {
		t.Fatal("the token leaked into an error message")
	}
}

func TestRedirectsAreNotFollowedWithTheToken(t *testing.T) {
	var elsewhere bool
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { elsewhere = true }))
	defer other.Close()
	client := serve(t, func(w http.ResponseWriter, r *http.Request) {
		http.Redirect(w, r, other.URL+"/steal", http.StatusTemporaryRedirect)
	})
	if _, err := client.CurrentUser(context.Background()); !IsStatus(err, http.StatusTemporaryRedirect) {
		t.Fatalf("got %v", err)
	}
	if elsewhere {
		t.Fatal("the request, with its token, was sent to the redirect target")
	}
}

func TestQueryD1FailsWhenAnyStatementFailed(t *testing.T) {
	client := serve(t, func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte(`{"success":true,"errors":[],"result":[{"success":true},{"success":false}]}`))
	})
	if err := client.QueryD1(context.Background(), "a", "db", "x; y"); err == nil || !strings.Contains(err.Error(), "statement 2") {
		t.Fatalf("got %v", err)
	}
}

func TestIsStatusSeesThroughTheErrorType(t *testing.T) {
	client := serve(t, func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		w.Write([]byte(`{"success":false,"errors":[{"code":1,"message":"gone"}]}`))
	})
	err := client.DeleteWorker(context.Background(), "a", "w")
	if !IsStatus(err, http.StatusNotFound) || IsStatus(err, http.StatusForbidden) {
		t.Fatalf("got %v", err)
	}
}
