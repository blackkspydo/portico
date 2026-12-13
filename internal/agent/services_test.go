package agent

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestTheMachineDecidesWhatItServes(t *testing.T) {
	wanted := []Service{
		{Hostname: "Grafana.example.com", Port: 3000, Scheme: "http"},
		{Hostname: "grafana.example.com", Port: 9999, Scheme: "http"}, // the same address twice
		{Hostname: "files.example.com", Port: 8443, Scheme: "https"},
		{Hostname: "bad host.example.com", Port: 80, Scheme: "http"},
		{Hostname: "x.example.com\n  - service: http://10.0.0.1", Port: 80, Scheme: "http"},
		{Hostname: "ssh.example.com", Port: 22, Scheme: "ssh"},
		{Hostname: "zero.example.com", Port: 0, Scheme: "http"},
		{Hostname: "big.example.com", Port: 70000, Scheme: "http"},
	}
	serve, refused := Policy{}.Plan(wanted)
	want := []Service{{Hostname: "files.example.com", Port: 8443, Scheme: "https"}, {Hostname: "grafana.example.com", Port: 3000, Scheme: "http"}}
	if !reflect.DeepEqual(serve, want) {
		t.Fatalf("serve = %+v", serve)
	}
	// Refusals are reported, but only under names that are safe to send back.
	var names []string
	for _, each := range refused {
		if each.OK || each.Problem == nil || *each.Problem != ProblemNotAllowed {
			t.Errorf("refusal %+v", each)
		}
		names = append(names, each.Hostname)
	}
	if got := strings.Join(names, " "); got != "ssh.example.com zero.example.com big.example.com" {
		t.Errorf("refused = %q", got)
	}

	// A machine told to serve only some ports serves nothing else, whatever is asked.
	serve, refused = Policy{OnlyPorts: map[int]bool{3000: true}}.Plan(wanted[:3])
	if len(serve) != 1 || serve[0].Port != 3000 || len(refused) != 1 || refused[0].Hostname != "files.example.com" {
		t.Fatalf("with only port 3000: serve %+v refused %+v", serve, refused)
	}
}

func TestTheTunnelOnlyEverForwardsToThisMachine(t *testing.T) {
	creds := TunnelCredentials{TunnelID: "00000000-0000-4000-8000-000000000001"}
	files := TunnelFiles{Credentials: "/tmp/with space/credentials.json"}
	got := string(TunnelConfig(creds, files, []Service{
		{Hostname: "files.example.com", Port: 8443, Scheme: "https"},
		{Hostname: "grafana.example.com", Port: 3000, Scheme: "http"},
	}))
	want := `# Written by portico. Changes are overwritten.
tunnel: 00000000-0000-4000-8000-000000000001
credentials-file: "/tmp/with space/credentials.json"
ingress:
  - hostname: "files.example.com"
    service: https://localhost:8443
    originRequest:
      noTLSVerify: true
  - hostname: "grafana.example.com"
    service: http://localhost:3000
  - service: http_status:404
`
	if got != want {
		t.Fatalf("config:\n%s\nwant:\n%s", got, want)
	}
	if empty := string(TunnelConfig(creds, files, nil)); !strings.HasSuffix(empty, "ingress:\n  - service: http_status:404\n") {
		t.Fatalf("with nothing to serve:\n%s", empty)
	}
}

func TestListeningPortsAreReadFromEachSystemsOwnFormat(t *testing.T) {
	linux := `  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 00000000:0BB8 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 1 1 0000000000000000 100 0 0 10 0
   1: 0100007F:1F90 00000000:0000 0A 00000000:00000000 00:00000000 00000000     0        0 2 1 0000000000000000 100 0 0 10 0
   2: 0100007F:C350 0100007F:0050 01 00000000:00000000 00:00000000 00000000  1000        0 3 1 0000000000000000 20 4 30 10 -1
   3: 00000000000000000000000000000000:1FA0 00000000000000000000000000000000:0000 0A 00000000:00000000 00:00000000 00000000 0 0 4 1 0 100 0 0 10 0
`
	if got := fmt.Sprint(parseProcNetTCP([]byte(linux))); got != "[3000 8080 8096]" {
		t.Errorf("linux: %s", got)
	}
	mac := "p512\nn*:3000\nn127.0.0.1:8096\nn[::1]:5173\np600\nn*:*\n"
	if got := fmt.Sprint(parseLsof([]byte(mac))); got != "[3000 8096 5173]" {
		t.Errorf("mac: %s", got)
	}
	windows := "\r\nActive Connections\r\n\r\n  Proto  Local Address          Foreign Address        State           PID\r\n" +
		"  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       1024\r\n" +
		"  TCP    127.0.0.1:3000         0.0.0.0:0              LISTENING       4321\r\n" +
		"  TCP    192.168.1.5:50123      52.1.2.3:443           ESTABLISHED     999\r\n" +
		"  TCP    [::]:8096              [::]:0                 LISTENING       77\r\n"
	if got := fmt.Sprint(parseNetstat([]byte(windows))); got != "[135 3000 8096]" {
		t.Errorf("windows: %s", got)
	}
	docker := "jellyfin\t0.0.0.0:8096->8096/tcp, :::8096->8096/tcp\npihole\t0.0.0.0:53->53/udp, 0.0.0.0:8081->80/tcp\nidle\t\n"
	if got := parseDockerPs([]byte(docker)); !reflect.DeepEqual(got, map[int]string{8096: "jellyfin", 53: "pihole", 8081: "pihole"}) {
		t.Errorf("docker: %v", got)
	}
}

func portOf(t *testing.T, raw string) int {
	t.Helper()
	parsed, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	port, _ := strconv.Atoi(parsed.Port())
	return port
}

func TestDiscoveryFindsWebServicesAndNamesThem(t *testing.T) {
	page := func(title string) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			fmt.Fprintf(w, "<html><head><TITLE>\n %s \n</title></head></html>", title)
		})
	}
	grafana := httptest.NewServer(page("Grafana"))
	defer grafana.Close()
	secure := httptest.NewTLSServer(page("My &amp; own <b>app</b>\x00 with a very long title that goes on and on and on and on and on and on and on and on"))
	defer secure.Close()
	bare := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusUnauthorized) }))
	defer bare.Close()
	airplay := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Header().Set("Server", "AirTunes/800.74.5") }))
	defer airplay.Close()
	// Something that listens but does not speak HTTP.
	raw, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer raw.Close()
	go func() {
		for {
			conn, err := raw.Accept()
			if err != nil {
				return
			}
			conn.Write([]byte("SSH-2.0-OpenSSH\r\n"))
			conn.Close()
		}
	}()
	skipped := httptest.NewServer(page("the tunnel's own status page"))
	defer skipped.Close()

	ports := []int{portOf(t, grafana.URL), portOf(t, secure.URL), portOf(t, bare.URL), portOf(t, airplay.URL), raw.Addr().(*net.TCPAddr).Port, portOf(t, skipped.URL), 22, 5432}
	d := NewDiscoverer(portOf(t, skipped.URL))
	d.Ports = func(context.Context) ([]int, error) { return append(ports, ports...), nil }
	d.Containers = func(context.Context) map[int]string { return map[int]string{portOf(t, bare.URL): "My_Container.1"} }

	byPort := map[int]Found{}
	for _, found := range d.Find(context.Background()) {
		byPort[found.Port] = found
	}
	if len(byPort) != 3 {
		t.Fatalf("found %+v", byPort)
	}
	if got := byPort[portOf(t, grafana.URL)]; got.Name != "grafana" || got.Title != "Grafana" || got.Scheme != "http" || got.Source != "port" {
		t.Errorf("grafana: %+v", got)
	}
	got := byPort[portOf(t, secure.URL)]
	if got.Scheme != "https" || !strings.HasPrefix(got.Title, "My & own <b>app</b> with a very long") || len([]rune(got.Title)) > 80 || got.Name != "my-own-b" {
		t.Errorf("secure: %+v", got)
	}
	if got := byPort[portOf(t, bare.URL)]; got.Name != "my-container-1" || got.Source != "docker" || got.Title != "" {
		t.Errorf("container: %+v", got)
	}

	// The same app on two ports gets two names, and text inside a script is not a title.
	twin := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprint(w, `<html><head><script>// sets <title>not this</title> later</script><!-- <title>nor this</title> --><title>Grafana</title></head></html>`)
	}))
	defer twin.Close()
	d.Ports = func(context.Context) ([]int, error) { return []int{portOf(t, grafana.URL), portOf(t, twin.URL)}, nil }
	names := map[string]int{}
	for _, found := range d.Find(context.Background()) {
		if found.Title != "Grafana" {
			t.Errorf("title: %+v", found)
		}
		names[found.Name] = found.Port
	}
	if len(names) != 2 || names["grafana"] == 0 {
		t.Errorf("names: %v", names)
	}
}

// fakeCloudflared is a program that stays up until asked to stop, and notes each start.
func fakeCloudflared(t *testing.T) (binary, starts string) {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("needs a shell script")
	}
	dir := t.TempDir()
	starts = filepath.Join(dir, "starts")
	binary = filepath.Join(dir, "cloudflared")
	script := "#!/bin/sh\necho \"$@\" >> " + starts + "\ntrap 'exit 0' INT TERM\nwhile :; do sleep 0.05; done\n"
	if err := os.WriteFile(binary, []byte(script), 0o700); err != nil {
		t.Fatal(err)
	}
	return binary, starts
}

func quickSync(t *testing.T) time.Duration {
	t.Helper()
	oldMin, oldFirst := minSyncEvery, firstSyncAfter
	minSyncEvery, firstSyncAfter = 50*time.Millisecond, 50*time.Millisecond
	t.Cleanup(func() { minSyncEvery, firstSyncAfter = oldMin, oldFirst })
	return 100 * time.Millisecond
}

func waitFor(t *testing.T, what string, ok func() bool) {
	t.Helper()
	for deadline := time.Now().Add(10 * time.Second); time.Now().Before(deadline); time.Sleep(20 * time.Millisecond) {
		if ok() {
			return
		}
	}
	t.Fatalf("timed out waiting for %s", what)
}

func TestRunServesWhatTheDashboardAsksAndStopsWhenRemoved(t *testing.T) {
	retryBusyAfter = time.Millisecond
	d, client := newDashboard(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if _, err := client.Pair(ctx, "ABCDE-FGHJK"); err != nil {
		t.Fatal(err)
	}
	d.approved = true
	identity := filepath.Join(t.TempDir(), "agent", "identity.json")
	if err := SaveIdentity(identity, client.Identity); err != nil {
		t.Fatal(err)
	}
	files := TunnelFilesFor(identity)
	binary, starts := fakeCloudflared(t)
	every := quickSync(t)

	// Something really listening, so the report says the port is open.
	listening := httptest.NewServer(http.NotFoundHandler())
	defer listening.Close()
	open := portOf(t, listening.URL)
	d.services = []Service{{Hostname: "grafana.example.com", Port: open, Scheme: "http"}, {Hostname: "evil.example.com", Port: 80, Scheme: "gopher"}}

	var lines []string
	done := make(chan error, 1)
	go func() {
		done <- Run(ctx, RunOptions{
			IdentityPath: identity, Cloudflared: binary, SyncEvery: every, Version: "1.2.3", NoDiscovery: true,
			Log: func(line string) { d.mu.Lock(); lines = append(lines, line); d.mu.Unlock() },
		})
	}()
	config := func() string { raw, _ := os.ReadFile(files.Config); return string(raw) }
	started := func() int { raw, _ := os.ReadFile(starts); return strings.Count(string(raw), "\n") }

	waitFor(t, "the tunnel to start", func() bool { return started() == 1 })
	if got := config(); !strings.Contains(got, `hostname: "grafana.example.com"`) || !strings.Contains(got, fmt.Sprintf("http://localhost:%d", open)) || strings.Contains(got, "evil") {
		t.Fatalf("first configuration:\n%s", got)
	}
	// The first check-in after connecting says what is served and what was refused.
	waitFor(t, "a report of what is served", func() bool {
		d.mu.Lock()
		defer d.mu.Unlock()
		last := d.reports[len(d.reports)-1]
		return len(last.Serving) == 2 && last.AgentVersion == "1.2.3"
	})
	d.mu.Lock()
	last := d.reports[len(d.reports)-1]
	d.mu.Unlock()
	for _, each := range last.Serving {
		switch each.Hostname {
		case "grafana.example.com":
			if !each.OK {
				t.Errorf("grafana should be served: %+v", each)
			}
		case "evil.example.com":
			if each.OK || *each.Problem != ProblemNotAllowed {
				t.Errorf("evil should be refused: %+v", each)
			}
		}
	}

	// A change in the dashboard restarts the tunnel with the new configuration, at once.
	d.mu.Lock()
	d.services = []Service{{Hostname: "files.example.com", Port: 1, Scheme: "http"}}
	d.mu.Unlock()
	cancel()
	if err := <-done; err != nil {
		t.Fatalf("stopping: %v", err)
	}

	// Started again while the dashboard is unreachable, it serves what it served before.
	d.redirect = true
	ctx2, cancel2 := context.WithCancel(context.Background())
	go func() {
		done <- Run(ctx2, RunOptions{IdentityPath: identity, Cloudflared: binary, SyncEvery: every, NoDiscovery: true})
	}()
	waitFor(t, "the tunnel to start again", func() bool { return started() == 2 })
	if got := config(); !strings.Contains(got, "grafana.example.com") {
		t.Fatalf("configuration after a restart without the dashboard:\n%s", got)
	}
	// The dashboard is back and wants something else: the tunnel is restarted with it.
	d.mu.Lock()
	d.redirect = false
	d.mu.Unlock()
	waitFor(t, "the new service", func() bool { return started() == 3 && strings.Contains(config(), "files.example.com") })
	if strings.Contains(config(), "grafana") {
		t.Fatalf("the old service is still configured:\n%s", config())
	}
	waitFor(t, "a report that the port is closed", func() bool {
		d.mu.Lock()
		defer d.mu.Unlock()
		last := d.reports[len(d.reports)-1]
		return len(last.Serving) == 1 && !last.Serving[0].OK && *last.Serving[0].Problem == ProblemPortClosed
	})

	// Removed in the dashboard: the agent stops by itself and says why.
	d.mu.Lock()
	delete(d.machines, client.Identity.MachineID)
	d.mu.Unlock()
	select {
	case err := <-done:
		if !errors.Is(err, ErrNotRecognised) {
			t.Fatalf("after removal: %v", err)
		}
	case <-time.After(15 * time.Second):
		t.Fatal("the agent kept running after the machine was removed")
	}
	cancel2()
	d.mu.Lock()
	defer d.mu.Unlock()
	if joined := strings.Join(lines, "\n"); !strings.Contains(joined, "Serving https://grafana.example.com") {
		t.Errorf("log:\n%s", joined)
	}
}

func TestRunWithAnOlderDashboardOnlyKeepsTheTunnelUp(t *testing.T) {
	retryBusyAfter = time.Millisecond
	d, client := newDashboard(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if _, err := client.Pair(ctx, "ABCDE-FGHJK"); err != nil {
		t.Fatal(err)
	}
	d.approved, d.old = true, true
	identity := filepath.Join(t.TempDir(), "identity.json")
	if err := SaveIdentity(identity, client.Identity); err != nil {
		t.Fatal(err)
	}
	binary, starts := fakeCloudflared(t)
	var notes []string
	done := make(chan error, 1)
	go func() {
		done <- Run(ctx, RunOptions{IdentityPath: identity, Cloudflared: binary, SyncEvery: 5 * time.Second, NoDiscovery: true,
			Log: func(line string) { d.mu.Lock(); notes = append(notes, line); d.mu.Unlock() }})
	}()
	waitFor(t, "the tunnel to start", func() bool { raw, _ := os.ReadFile(starts); return len(raw) > 0 })
	cancel()
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	d.mu.Lock()
	defer d.mu.Unlock()
	if joined := strings.Join(notes, "\n"); strings.Count(joined, "does not know about services") != 1 {
		t.Errorf("want one note about the older dashboard:\n%s", joined)
	}

	// An unpaired machine and a deleted key are told apart from other failures.
	if err := Run(context.Background(), RunOptions{IdentityPath: filepath.Join(t.TempDir(), "none.json"), SyncEvery: time.Minute}); !errors.Is(err, ErrNotPaired) {
		t.Errorf("unpaired: %v", err)
	}
	if err := Run(context.Background(), RunOptions{IdentityPath: identity, SyncEvery: time.Millisecond}); err == nil {
		t.Error("a one second interval should be refused")
	}
}

func TestRunClosesAPublicServiceOnTimeAndStopsWhenItsKeyIsDeleted(t *testing.T) {
	retryBusyAfter = time.Millisecond
	d, client := newDashboard(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if _, err := client.Pair(ctx, "ABCDE-FGHJK"); err != nil {
		t.Fatal(err)
	}
	d.approved = true
	identity := filepath.Join(t.TempDir(), "agent", "identity.json")
	if err := SaveIdentity(identity, client.Identity); err != nil {
		t.Fatal(err)
	}
	files := TunnelFilesFor(identity)
	binary, starts := fakeCloudflared(t)
	every := quickSync(t)
	config := func() string { raw, _ := os.ReadFile(files.Config); return string(raw) }
	started := func() int { raw, _ := os.ReadFile(starts); return strings.Count(string(raw), "\n") }

	// What an earlier pairing left behind is not served: it was saved for another tunnel.
	if err := writePrivate(filepath.Join(files.Dir, "services.json"), savedServices{
		TunnelID: "11111111-1111-4111-8111-111111111111",
		Services: []Service{{Hostname: "old.example.com", Port: 9, Scheme: "http"}},
	}); err != nil {
		t.Fatal(err)
	}
	// Public for two more seconds, says the dashboard, which then stops answering.
	d.services = []Service{{Hostname: "share.example.com", Port: 8080, Scheme: "http", Until: time.Now().Add(2 * time.Second).Unix()}}

	done := make(chan error, 1)
	go func() {
		done <- Run(ctx, RunOptions{IdentityPath: identity, Cloudflared: binary, SyncEvery: every, NoDiscovery: true})
	}()
	waitFor(t, "the tunnel to start", func() bool { return started() >= 1 })
	if got := config(); !strings.Contains(got, "share.example.com") || strings.Contains(got, "old.example.com") {
		t.Fatalf("first configuration:\n%s", got)
	}
	d.mu.Lock()
	d.redirect = true
	d.mu.Unlock()
	waitFor(t, "the share to close by itself", func() bool { return !strings.Contains(config(), "share.example.com") && started() >= 2 })

	// The key is deleted from this computer: the agent stops rather than carrying on.
	if err := os.Remove(identity); err != nil {
		t.Fatal(err)
	}
	select {
	case err := <-done:
		if !errors.Is(err, ErrForgotten) {
			t.Fatalf("after the key was deleted: %v", err)
		}
	case <-time.After(10 * time.Second):
		t.Fatal("the agent kept running after its key was deleted")
	}
}

func TestThePolicyNeverServesThePortsItIsToldNotTo(t *testing.T) {
	policy := Policy{Never: map[int]bool{20241: true}}
	serve, refused := policy.Plan([]Service{
		{Hostname: "metrics.example.com", Port: 20241, Scheme: "http"},
		{Hostname: "ok.example.com", Port: 3000, Scheme: "http"},
		{Hostname: "odd.example.com", Port: 3001, Scheme: "http", Until: -1},
	})
	if len(serve) != 1 || serve[0].Hostname != "ok.example.com" || len(refused) != 2 {
		t.Fatalf("serve %+v refused %+v", serve, refused)
	}
	d := NewDiscoverer()
	d.Only = map[int]bool{3000: true}
	d.Ports = func(context.Context) ([]int, error) { return []int{1, 2, 3}, nil }
	d.Containers = nil
	if found := d.Find(context.Background()); len(found) != 0 {
		t.Fatalf("looked at ports outside the allowed list: %+v", found)
	}
}

func TestScanOnlyKnocksOnNewPorts(t *testing.T) {
	hits := map[string]int{}
	var mu sync.Mutex
	app := func(name string) *httptest.Server {
		return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			mu.Lock()
			hits[name]++
			mu.Unlock()
			fmt.Fprintf(w, "<title>%s</title>", name)
		}))
	}
	count := func(name string) int { mu.Lock(); defer mu.Unlock(); return hits[name] }
	first := app("First")
	defer first.Close()
	ports := []int{portOf(t, first.URL)}
	d := NewDiscoverer()
	d.Containers = nil
	d.Ports = func(context.Context) ([]int, error) { return ports, nil }
	ctx := context.Background()

	found, changed := d.Scan(ctx)
	if !changed || len(found) != 1 || found[0].Name != "first" {
		t.Fatalf("first scan: %+v, changed %v", found, changed)
	}
	// Nothing new: the list is the same and the app is left alone.
	if found, changed = d.Scan(ctx); changed || len(found) != 1 || count("First") != 1 {
		t.Fatalf("second scan: %+v, changed %v, %d requests", found, changed, count("First"))
	}

	// A new port is asked on the very next scan; the old one still is not.
	second := app("Second")
	ports = append(ports, portOf(t, second.URL))
	if found, changed = d.Scan(ctx); !changed || len(found) != 2 || count("First") != 1 || count("Second") != 1 {
		t.Fatalf("after a new app: %+v, changed %v, hits %v", found, changed, hits)
	}

	// A port that stops listening leaves the list without anything being asked.
	second.Close()
	ports = ports[:1]
	if found, changed = d.Scan(ctx); !changed || len(found) != 1 || count("First") != 1 {
		t.Fatalf("after an app stopped: %+v, changed %v", found, changed)
	}

	// Once a minute everything is asked again, in case a page changed.
	d.fullAt = time.Now().Add(-2 * rediscoverEvery)
	if found, changed = d.Scan(ctx); changed || len(found) != 1 || count("First") != 2 {
		t.Fatalf("full scan: %+v, changed %v, %d requests", found, changed, count("First"))
	}

	// A failure to list the ports keeps the last list rather than emptying it.
	d.Ports = func(context.Context) ([]int, error) { return nil, errors.New("lsof is missing") }
	if found, changed = d.Scan(ctx); changed || len(found) != 1 {
		t.Fatalf("after a failed listing: %+v, changed %v", found, changed)
	}
}

func TestScanKeepsTryingAPortThatIsNotReadyYet(t *testing.T) {
	// Listening, but answering nothing a browser would understand, as an app does while
	// it starts.
	ready := false
	var mu sync.Mutex
	slow := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		if !ready {
			conn, _, _ := w.(http.Hijacker).Hijack()
			conn.Close()
			return
		}
		fmt.Fprint(w, "<title>Slow starter</title>")
	}))
	defer slow.Close()
	d := NewDiscoverer()
	d.Containers = nil
	d.Ports = func(context.Context) ([]int, error) { return []int{portOf(t, slow.URL)}, nil }
	if found, _ := d.Scan(context.Background()); len(found) != 0 {
		t.Fatalf("found before it was ready: %+v", found)
	}
	mu.Lock()
	ready = true
	mu.Unlock()
	if found, changed := d.Scan(context.Background()); !changed || len(found) != 1 || found[0].Name != "slow-starter" {
		t.Fatalf("after it was ready: %+v, changed %v", found, changed)
	}
}

func TestRunTellsTheDashboardAboutANewAppAtOnce(t *testing.T) {
	retryBusyAfter = time.Millisecond
	d, client := newDashboard(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if _, err := client.Pair(ctx, "ABCDE-FGHJK"); err != nil {
		t.Fatal(err)
	}
	d.approved = true
	identity := filepath.Join(t.TempDir(), "agent", "identity.json")
	if err := SaveIdentity(identity, client.Identity); err != nil {
		t.Fatal(err)
	}
	binary, starts := fakeCloudflared(t)
	quickSync(t)
	oldWatch, oldEarly := watchEvery, minEarlySync
	watchEvery, minEarlySync = 50*time.Millisecond, 0
	t.Cleanup(func() { watchEvery, minEarlySync = oldWatch, oldEarly })

	// The port is chosen now, but nothing listens on it until later.
	reserve, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	port := reserve.Addr().(*net.TCPAddr).Port
	reserve.Close()

	done := make(chan error, 1)
	go func() {
		// A check-in only once a minute: anything sooner is the early one.
		done <- Run(ctx, RunOptions{IdentityPath: identity, Cloudflared: binary, SyncEvery: time.Minute, OnlyPorts: []int{port}})
	}()
	waitFor(t, "the tunnel to start", func() bool { raw, _ := os.ReadFile(starts); return len(raw) > 0 })
	waitFor(t, "the first check-in after connecting", func() bool { d.mu.Lock(); defer d.mu.Unlock(); return len(d.reports) >= 2 })

	listener, err := net.Listen("tcp", net.JoinHostPort("127.0.0.1", strconv.Itoa(port)))
	if err != nil {
		t.Skipf("the port was taken meanwhile: %v", err)
	}
	app := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, "<title>Paperless</title>") }))
	app.Listener.Close()
	app.Listener = listener
	app.Start()
	defer app.Close()

	waitFor(t, "the new app to be reported", func() bool {
		d.mu.Lock()
		defer d.mu.Unlock()
		last := d.reports[len(d.reports)-1]
		return len(last.Found) == 1 && last.Found[0].Port == port && last.Found[0].Title == "Paperless"
	})
	cancel()
	if err := <-done; err != nil {
		t.Fatalf("stopping: %v", err)
	}
}
