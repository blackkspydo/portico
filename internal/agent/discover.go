package agent

import (
	"bufio"
	"bytes"
	"context"
	"crypto/tls"
	"fmt"
	"html"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"reflect"
	"regexp"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
)

// Ports that are well known for something other than a web page. They are not asked,
// to avoid sending an HTTP request to a database or a mail server.
var notWeb = map[int]bool{
	21: true, 22: true, 23: true, 25: true, 53: true, 88: true, 110: true, 111: true, 139: true, 143: true,
	389: true, 445: true, 465: true, 548: true, 587: true, 631: true, 993: true, 995: true, 1433: true,
	1521: true, 2049: true, 3306: true, 3389: true, 5432: true, 5900: true, 6379: true, 11211: true, 27017: true,
	135: true, 1883: true, 2375: true, 2376: true, 5672: true, 6000: true, 6443: true, 9092: true, 9222: true, 9229: true, 10250: true,
}

// Names for services people commonly run, recognised by their page title.
var knownTitles = []struct{ contains, name string }{
	{"grafana", "grafana"}, {"jellyfin", "jellyfin"}, {"home assistant", "home"}, {"prometheus", "prometheus"},
	{"portainer", "portainer"}, {"pi-hole", "pihole"}, {"plex", "plex"}, {"sonarr", "sonarr"}, {"radarr", "radarr"},
	{"nextcloud", "nextcloud"}, {"syncthing", "syncthing"}, {"adguard", "adguard"}, {"uptime kuma", "uptime"},
	{"t3 code", "t3code"}, {"immich", "immich"}, {"paperless", "paperless"}, {"vaultwarden", "vault"},
	{"gitea", "gitea"}, {"n8n", "n8n"}, {"node-red", "nodered"}, {"transmission", "transmission"},
	{"qbittorrent", "qbittorrent"}, {"open webui", "chat"}, {"hermes", "hermes"},
}

const (
	maxProbed     = 80
	maxFound      = 40
	probeTimeout  = 1200 * time.Millisecond
	maxTitleRunes = 80
	// How long a port that is listening but not answering is asked again on every scan.
	settleFor = 30 * time.Second
)

// Discoverer finds web services listening on this machine.
type Discoverer struct {
	// Skip lists ports never to report, such as the tunnel's own.
	Skip map[int]bool
	// Only, when not empty, lists the only ports looked at: a machine told to serve
	// only certain ports does not go knocking on the others.
	Only map[int]bool
	// Ports lists the listening TCP ports. Tests replace it.
	Ports func(ctx context.Context) ([]int, error)
	// Containers maps a published port to the name of the Docker container behind it.
	Containers func(ctx context.Context) map[int]string

	// What Scan remembers between calls: the ports that answered, the ones that are
	// listening but have not answered yet and since when, and when all were last asked.
	answered map[int]Found
	waiting  map[int]time.Time
	fullAt   time.Time
	last     []Found
}

func NewDiscoverer(skip ...int) *Discoverer {
	d := &Discoverer{Skip: map[int]bool{}, Ports: listeningPorts, Containers: dockerPorts}
	for _, port := range skip {
		d.Skip[port] = true
	}
	return d
}

// Find asks every listening port on localhost whether it serves web pages.
func (d *Discoverer) Find(ctx context.Context) []Found {
	ports, err := d.candidates(ctx)
	if err != nil {
		return nil
	}
	answered := d.probeAll(ctx, ports)
	found := make([]Found, 0, len(answered))
	for _, entry := range answered {
		found = append(found, entry)
	}
	return named(found)
}

// Scan is Find for calling every few seconds. Listing the listening ports is cheap, so
// it does that every time, but it only knocks on ports it has not seen before. Ones that
// already answered are asked again once a minute, in case their page changed. It
// reports whether the list differs from the one it returned last.
func (d *Discoverer) Scan(ctx context.Context) ([]Found, bool) {
	ports, err := d.candidates(ctx)
	if err != nil || ctx.Err() != nil {
		return d.last, false
	}
	now := time.Now()
	full := d.answered == nil || now.Sub(d.fullAt) >= rediscoverEvery
	if d.answered == nil {
		d.answered, d.waiting = map[int]Found{}, map[int]time.Time{}
	}
	present := map[int]bool{}
	var ask []int
	for _, port := range ports {
		present[port] = true
		_, has := d.answered[port]
		since, waiting := d.waiting[port]
		switch {
		case full:
			ask = append(ask, port)
		case has:
		case !waiting:
			d.waiting[port] = now
			ask = append(ask, port)
		case now.Sub(since) < settleFor:
			// An app often listens a moment before it can answer. Keep trying for a while.
			ask = append(ask, port)
		}
	}
	for port := range d.answered {
		if !present[port] {
			delete(d.answered, port)
		}
	}
	for port := range d.waiting {
		if !present[port] {
			delete(d.waiting, port)
		}
	}
	if len(ask) > 0 {
		answers := d.probeAll(ctx, ask)
		if ctx.Err() != nil {
			return d.last, false
		}
		for _, port := range ask {
			if entry, ok := answers[port]; ok {
				d.answered[port] = entry
				delete(d.waiting, port)
				continue
			}
			delete(d.answered, port)
			if _, waiting := d.waiting[port]; !waiting {
				d.waiting[port] = now
			}
		}
	}
	if full {
		d.fullAt = now
	}
	found := make([]Found, 0, len(d.answered))
	for _, entry := range d.answered {
		found = append(found, entry)
	}
	found = named(found)
	changed := !reflect.DeepEqual(found, d.last)
	d.last = found
	return found, changed
}

// candidates lists the listening ports worth asking, lowest first.
func (d *Discoverer) candidates(ctx context.Context) ([]int, error) {
	ports, err := d.Ports(ctx)
	if err != nil {
		return nil, err
	}
	var candidates []int
	seen := map[int]bool{}
	for _, port := range ports {
		if port < 1 || port > 65535 || seen[port] || d.Skip[port] || notWeb[port] || (len(d.Only) > 0 && !d.Only[port]) {
			continue
		}
		seen[port] = true
		candidates = append(candidates, port)
	}
	sort.Ints(candidates)
	if len(candidates) > maxProbed {
		candidates = candidates[:maxProbed]
	}
	return candidates, nil
}

// probeAll asks each port whether it serves web pages, and returns the ones that do.
func (d *Discoverer) probeAll(ctx context.Context, ports []int) map[int]Found {
	containers := map[int]string{}
	if d.Containers != nil && len(ports) > 0 {
		containers = d.Containers(ctx)
	}
	var (
		mu    sync.Mutex
		found = map[int]Found{}
		wg    sync.WaitGroup
		slots = make(chan struct{}, 8)
	)
	for _, port := range ports {
		wg.Add(1)
		go func() {
			defer wg.Done()
			slots <- struct{}{}
			defer func() { <-slots }()
			scheme, title, ok := probe(ctx, port)
			if !ok {
				return
			}
			entry := Found{Port: port, Scheme: scheme, Title: title, Source: "port"}
			if container := containers[port]; container != "" {
				entry.Source = "docker"
				entry.Name = slug(container)
			}
			if known := knownName(title); known != "" {
				entry.Name = known
			}
			if entry.Name == "" {
				entry.Name = slug(title)
			}
			if entry.Name == "" {
				entry.Name = fmt.Sprintf("port-%d", port)
			}
			mu.Lock()
			found[port] = entry
			mu.Unlock()
		}()
	}
	wg.Wait()
	return found
}

// named puts what was found in order and makes sure no two share a name.
func named(found []Found) []Found {
	sort.Slice(found, func(i, j int) bool { return found[i].Port < found[j].Port })
	if len(found) > maxFound {
		found = found[:maxFound]
	}
	// Two services with the same title still need different names.
	taken := map[string]bool{}
	for i := range found {
		if taken[found[i].Name] {
			found[i].Name = fmt.Sprintf("%s-%d", found[i].Name, found[i].Port)
		}
		taken[found[i].Name] = true
	}
	return found
}

func knownName(title string) string {
	lower := strings.ToLower(title)
	for _, known := range knownTitles {
		if strings.Contains(lower, known.contains) {
			return known.name
		}
	}
	return ""
}

// slug makes a short name that can be the first label of an address: a-z, 0-9 and "-".
// A long title gives its first few words, not a sentence.
func slug(text string) string {
	var b strings.Builder
	dash, words := false, 1
	for _, r := range strings.ToLower(text) {
		switch {
		case (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'):
			b.WriteRune(r)
			dash = false
		case b.Len() > 0 && !dash:
			if words++; words > 3 {
				return strings.Trim(b.String(), "-")
			}
			b.WriteByte('-')
			dash = true
		}
		if b.Len() >= 24 {
			break
		}
	}
	return strings.Trim(b.String(), "-")
}

var (
	titleTag = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)
	// Scripts and comments can contain the text "<title>" without being the page's title.
	notMarkup = regexp.MustCompile(`(?is)<script\b.*?</script\s*>|<!--.*?-->|<svg\b.*?</svg\s*>`)
)

// pageTitle finds the title of an HTML page.
func pageTitle(body []byte) string {
	if match := titleTag.FindSubmatch(notMarkup.ReplaceAll(body, nil)); match != nil {
		return cleanTitle(string(match[1]))
	}
	return ""
}

// cleanTitle keeps a page title short and printable. It comes from whatever answers
// on a local port, so it is treated as untrusted text.
func cleanTitle(raw string) string {
	text := strings.Join(strings.Fields(html.UnescapeString(raw)), " ")
	var b strings.Builder
	count := 0
	for _, r := range text {
		if !unicode.IsPrint(r) {
			continue
		}
		if count++; count > maxTitleRunes {
			break
		}
		b.WriteRune(r)
	}
	return strings.TrimSpace(b.String())
}

var probeClient = &http.Client{
	Timeout: probeTimeout,
	// Only the first answer matters; a redirect is still a web server.
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	Transport: &http.Transport{
		// Local services use certificates made for themselves. Nothing secret is sent.
		TLSClientConfig:       &tls.Config{InsecureSkipVerify: true},
		DisableKeepAlives:     true,
		ResponseHeaderTimeout: probeTimeout,
		Proxy:                 nil,
	},
}

// probe reports whether a web server answers on a local port, and how.
func probe(ctx context.Context, port int) (scheme, title string, ok bool) {
	for _, scheme := range []string{"http", "https"} {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, fmt.Sprintf("%s://localhost:%d/", scheme, port), nil)
		if err != nil {
			return "", "", false
		}
		req.Header.Set("User-Agent", "portico-agent")
		res, err := probeClient.Do(req)
		if err != nil {
			continue
		}
		body, _ := io.ReadAll(io.LimitReader(res.Body, 64<<10))
		res.Body.Close()
		// A plain-text port answers an HTTPS port's request with 400; try https then.
		if scheme == "http" && res.StatusCode == http.StatusBadRequest && bytes.Contains(bytes.ToLower(body), []byte("https")) {
			continue
		}
		// Apple's AirPlay receiver answers HTTP on ports 5000 and 7000. Nobody wants it.
		if strings.HasPrefix(res.Header.Get("Server"), "AirTunes") {
			return "", "", false
		}
		return scheme, pageTitle(body), true
	}
	return "", "", false
}

// PortOpen reports whether something accepts connections on a local port.
func PortOpen(port int) bool {
	conn, err := net.DialTimeout("tcp", net.JoinHostPort("localhost", strconv.Itoa(port)), 500*time.Millisecond)
	if err != nil {
		return false
	}
	conn.Close()
	return true
}

func listeningPorts(ctx context.Context) ([]int, error) {
	ctx, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	switch runtime.GOOS {
	case "linux":
		var ports []int
		for _, file := range []string{"/proc/net/tcp", "/proc/net/tcp6"} {
			raw, err := os.ReadFile(file)
			if err != nil {
				continue
			}
			ports = append(ports, parseProcNetTCP(raw)...)
		}
		return ports, nil
	case "darwin", "freebsd", "openbsd", "netbsd":
		out, err := exec.CommandContext(ctx, "lsof", "-nP", "-iTCP", "-sTCP:LISTEN", "-Fn").Output()
		if err != nil && len(out) == 0 {
			return nil, err
		}
		return parseLsof(out), nil
	case "windows":
		out, err := exec.CommandContext(ctx, "netstat", "-ano", "-p", "TCP").Output()
		if err != nil {
			return nil, err
		}
		return parseNetstat(out), nil
	}
	return nil, nil
}

// parseProcNetTCP reads Linux's table of TCP sockets and returns the listening ports.
func parseProcNetTCP(raw []byte) []int {
	var ports []int
	scanner := bufio.NewScanner(bytes.NewReader(raw))
	for scanner.Scan() {
		fields := strings.Fields(scanner.Text())
		// sl local_address rem_address st …; state 0A is LISTEN.
		if len(fields) < 4 || fields[3] != "0A" {
			continue
		}
		colon := strings.LastIndexByte(fields[1], ':')
		if colon < 0 {
			continue
		}
		if port, err := strconv.ParseUint(fields[1][colon+1:], 16, 16); err == nil {
			ports = append(ports, int(port))
		}
	}
	return ports
}

func parseLsof(raw []byte) []int {
	var ports []int
	for _, line := range strings.Split(string(raw), "\n") {
		if !strings.HasPrefix(line, "n") {
			continue
		}
		colon := strings.LastIndexByte(line, ':')
		if colon < 0 {
			continue
		}
		if port, err := strconv.Atoi(strings.TrimSpace(line[colon+1:])); err == nil {
			ports = append(ports, port)
		}
	}
	return ports
}

func parseNetstat(raw []byte) []int {
	var ports []int
	for _, line := range strings.Split(string(raw), "\n") {
		fields := strings.Fields(line)
		if len(fields) < 4 || fields[0] != "TCP" || fields[3] != "LISTENING" {
			continue
		}
		colon := strings.LastIndexByte(fields[1], ':')
		if colon < 0 {
			continue
		}
		if port, err := strconv.Atoi(fields[1][colon+1:]); err == nil {
			ports = append(ports, port)
		}
	}
	return ports
}

var dockerPublished = regexp.MustCompile(`:(\d+)->`)

// dockerPorts asks Docker, if it is here, which container is behind each published port.
func dockerPorts(ctx context.Context) map[int]string {
	names := map[int]string{}
	binary, err := exec.LookPath("docker")
	if err != nil {
		return names
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	out, err := exec.CommandContext(ctx, binary, "ps", "--format", "{{.Names}}\t{{.Ports}}").Output()
	if err != nil {
		return names
	}
	return parseDockerPs(out)
}

func parseDockerPs(raw []byte) map[int]string {
	names := map[int]string{}
	for _, line := range strings.Split(string(raw), "\n") {
		name, ports, ok := strings.Cut(line, "\t")
		if !ok {
			continue
		}
		for _, match := range dockerPublished.FindAllStringSubmatch(ports, -1) {
			if port, err := strconv.Atoi(match[1]); err == nil {
				names[port] = strings.TrimSpace(name)
			}
		}
	}
	return names
}
