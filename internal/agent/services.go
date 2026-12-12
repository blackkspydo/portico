package agent

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strings"
)

// Service is one address the dashboard wants this machine to serve.
type Service struct {
	Hostname string `json:"hostname"`
	Port     int    `json:"port"`
	Scheme   string `json:"scheme"`
	// Until, when set, is the time (Unix seconds) a public service stops being public.
	// The machine stops serving it then, whether or not it can reach the dashboard.
	Until int64 `json:"until,omitempty"`
}

// Found is one web service the agent saw listening on this machine.
type Found struct {
	Port   int    `json:"port"`
	Scheme string `json:"scheme"`
	Name   string `json:"name"`
	Title  string `json:"title"`
	Source string `json:"source"`
}

// Serving is what became of one service the dashboard asked for.
type Serving struct {
	Hostname string  `json:"hostname"`
	OK       bool    `json:"ok"`
	Problem  *string `json:"problem"`
	// Port and Scheme say where this machine's tunnel sends the hostname. The dashboard
	// gives a service its address only once these match what the owner chose, so an
	// address never leads to something this machine served under that name before.
	Port   int    `json:"port,omitempty"`
	Scheme string `json:"scheme,omitempty"`
}

// SyncReport is what the machine tells the dashboard on every check-in.
type SyncReport struct {
	AgentVersion string    `json:"agentVersion"`
	Found        []Found   `json:"found"`
	Serving      []Serving `json:"serving"`
}

// SyncAnswer is what the dashboard wants from this machine.
type SyncAnswer struct {
	TunnelID string    `json:"tunnelId"`
	Services []Service `json:"services"`
}

// ErrOldDashboard means the dashboard predates services. The agent then only keeps the
// tunnel connected.
var ErrOldDashboard = errors.New("the dashboard does not know about services yet; run `portico init` again on the computer that set it up")

// Sync reports what this machine sees and serves, and learns what it should serve.
func (c *Client) Sync(ctx context.Context, report SyncReport) (SyncAnswer, error) {
	if c.Identity.MachineID == "" {
		return SyncAnswer{}, errors.New("this machine is not paired yet")
	}
	if report.Found == nil {
		report.Found = []Found{}
	}
	if report.Serving == nil {
		report.Serving = []Serving{}
	}
	var out SyncAnswer
	err := c.post(ctx, purposeAgent, "/agent/sync", report, &out)
	switch {
	case hasCode(err, http.StatusUnauthorized, "unauthorized"):
		return SyncAnswer{}, ErrNotRecognised
	case hasCode(err, http.StatusForbidden, "not-approved"):
		return SyncAnswer{}, ErrNotApproved
	case hasCode(err, http.StatusNotFound, ""):
		return SyncAnswer{}, ErrOldDashboard
	}
	return out, err
}

var serviceHostname = regexp.MustCompile(`^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$`)

// Problems the machine can report for a service.
const (
	ProblemNotAllowed = "not-allowed"
	ProblemPortClosed = "port-closed"
)

// Policy is the machine's own say over what the dashboard may expose. The dashboard can
// ask for any port; this decides. A tunnel only ever forwards to this machine's own
// localhost, whatever the dashboard says.
type Policy struct {
	// OnlyPorts, when not empty, lists the only ports that may be served.
	OnlyPorts map[int]bool
	// Never lists ports that are not served whatever anyone asks, such as the tunnel
	// program's own status page.
	Never map[int]bool
}

// Accept checks one requested service. It returns a problem code, or "" if it may be served.
func (p Policy) Accept(s Service) string {
	if len(s.Hostname) > 253 || !serviceHostname.MatchString(s.Hostname) {
		return ProblemNotAllowed
	}
	if s.Scheme != "http" && s.Scheme != "https" {
		return ProblemNotAllowed
	}
	if s.Port < 1 || s.Port > 65535 {
		return ProblemNotAllowed
	}
	if s.Until < 0 || p.Never[s.Port] {
		return ProblemNotAllowed
	}
	if len(p.OnlyPorts) > 0 && !p.OnlyPorts[s.Port] {
		return ProblemNotAllowed
	}
	if sensitivePorts[s.Port] && !p.OnlyPorts[s.Port] {
		return ProblemNotAllowed
	}
	return ""
}

// sensitivePorts are local ports that commonly answer anyone on the machine without a
// password and give away control of it: SSH, the printing system, Docker's API,
// Kubernetes, and browser and Node debuggers. They are served only when the person
// running the agent lists them in OnlyPorts.
var sensitivePorts = map[int]bool{22: true, 631: true, 2375: true, 2376: true, 6443: true, 9222: true, 9229: true, 10250: true}

// maxServices bounds how many addresses one machine serves, so a dashboard gone wrong
// cannot make the configuration grow without limit.
const maxServices = 200

// Plan turns the dashboard's wishes into what this machine will serve, in a stable
// order, with one entry per hostname.
func (p Policy) Plan(wanted []Service) (serve []Service, refused []Serving) {
	seen := map[string]bool{}
	for _, s := range wanted {
		s.Hostname = strings.ToLower(s.Hostname)
		if seen[s.Hostname] {
			continue
		}
		seen[s.Hostname] = true
		problem := p.Accept(s)
		if problem == "" && len(serve) >= maxServices {
			problem = ProblemNotAllowed
		}
		if problem != "" {
			code := problem
			// Never echo a hostname that did not pass the check into a report.
			if serviceHostname.MatchString(s.Hostname) && len(s.Hostname) <= 253 && len(refused) < maxServices {
				refused = append(refused, Serving{Hostname: s.Hostname, OK: false, Problem: &code})
			}
			continue
		}
		serve = append(serve, s)
	}
	sort.Slice(serve, func(i, j int) bool { return serve[i].Hostname < serve[j].Hostname })
	return serve, refused
}

// TunnelConfig is the cloudflared configuration for a set of services. This file, not
// the dashboard, decides what the tunnel serves.
func TunnelConfig(creds TunnelCredentials, files TunnelFiles, services []Service) []byte {
	var b strings.Builder
	fmt.Fprintf(&b, "# Written by portico. Changes are overwritten.\ntunnel: %s\ncredentials-file: %q\ningress:\n", creds.TunnelID, files.Credentials)
	for _, s := range services {
		fmt.Fprintf(&b, "  - hostname: %q\n    service: %s://localhost:%d\n", s.Hostname, s.Scheme, s.Port)
		if s.Scheme == "https" {
			// A service on localhost rarely has a certificate a stranger would accept.
			b.WriteString("    originRequest:\n      noTLSVerify: true\n")
		}
	}
	b.WriteString("  - service: http_status:404\n")
	return []byte(b.String())
}
