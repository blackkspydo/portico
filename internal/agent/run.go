package agent

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"strconv"
	"time"
)

// RunOptions is everything `portico agent run` needs.
type RunOptions struct {
	// IdentityPath is the machine's identity file. It must be paired.
	IdentityPath string
	// Cloudflared is the path of the cloudflared program.
	Cloudflared string
	// SyncEvery is how often the dashboard is asked what to serve. At least 5 seconds.
	SyncEvery time.Duration
	// Version is this program's version, shown in the dashboard.
	Version string
	// OnlyPorts, when not empty, are the only local ports this machine will serve.
	OnlyPorts []int
	// NoDiscovery stops the machine from telling the dashboard what it sees listening.
	NoDiscovery bool
	// Log receives one line per thing worth telling the person running the agent.
	Log func(line string)
	// TunnelLog receives cloudflared's own output. Nil keeps it in a file next to the
	// tunnel's other files.
	TunnelLog io.Writer
}

// ErrNotPaired means the identity file is missing or was never paired.
var ErrNotPaired = errors.New("this machine is not paired")

// ErrForgotten means the machine's key was deleted while the agent was running.
var ErrForgotten = errors.New("this machine's key was deleted from this computer")

const (
	rediscoverEvery = time.Minute
	maxTunnelLog    = 5 << 20
)

// Tests shorten these.
var (
	minSyncEvery = 5 * time.Second
	// The first check-in after cloudflared starts, to report what is now served.
	firstSyncAfter = 3 * time.Second
	// How often the machine looks at which ports are listening. When that changes what
	// it has found, it tells the dashboard at once instead of at the next check-in.
	watchEvery = 5 * time.Second
	// The least time between two of those early check-ins, so an app that keeps
	// restarting does not turn into a stream of requests.
	minEarlySync = 10 * time.Second
)

// Run connects this machine and keeps it connected until ctx ends or the dashboard no
// longer wants it. It serves what the dashboard asks for, as far as the machine's own
// policy allows.
func Run(ctx context.Context, o RunOptions) error {
	if o.SyncEvery < minSyncEvery {
		return errors.New("the check interval must be at least 5s")
	}
	log := func(format string, args ...any) {
		if o.Log != nil {
			o.Log(fmt.Sprintf(format, args...))
		}
	}
	id, err := LoadIdentity(o.IdentityPath)
	if err != nil {
		return err
	}
	if id == nil || id.MachineID == "" {
		return ErrNotPaired
	}
	client := NewClient(id)
	files := TunnelFilesFor(o.IdentityPath)
	creds, err := EnsureTunnel(ctx, client, files)
	if err != nil {
		// A machine that already has its tunnel does not need the dashboard to start:
		// after a power cut it comes back even if the dashboard cannot be reached yet.
		definite := Final(err) || errors.Is(err, ErrNoAPIAccess) || ctx.Err() != nil
		if definite || !tunnelID.MatchString(creds.TunnelID) || !accountTag.MatchString(creds.AccountTag) {
			return err
		}
		log("Could not reach the dashboard (%v). Starting with the tunnel this machine already has.", err)
	}

	metricsPort := freePort()
	policy := Policy{OnlyPorts: map[int]bool{}, Never: map[int]bool{metricsPort: true}}
	for _, port := range o.OnlyPorts {
		policy.OnlyPorts[port] = true
	}
	discoverer := NewDiscoverer(metricsPort)
	discoverer.Only = policy.OnlyPorts
	servicesFile := filepath.Join(files.Dir, "services.json")

	// What the tunnel is configured to serve. Kept on disk so a restart while the
	// dashboard is unreachable serves the same things as before. What was saved for
	// another tunnel is not used: it belongs to an earlier pairing.
	var applied []Service
	if raw, err := os.ReadFile(servicesFile); err == nil {
		var saved savedServices
		if json.Unmarshal(raw, &saved) == nil && saved.TunnelID == creds.TunnelID {
			applied, _ = policy.Plan(current(saved.Services, time.Now()))
		}
	}
	if err := writeFileAtomic(files.Config, TunnelConfig(creds, files, applied)); err != nil {
		return err
	}
	// apply makes the tunnel's configuration, and the copy kept for a restart, say this.
	apply := func(serve []Service) error {
		if len(serve) == 0 {
			serve = nil
		}
		if err := writeFileAtomic(files.Config, TunnelConfig(creds, files, serve)); err != nil {
			return err
		}
		if err := writePrivate(servicesFile, savedServices{TunnelID: creds.TunnelID, Services: serve}); err != nil {
			return err
		}
		applied = serve
		return nil
	}

	var (
		found      []Found
		foundAt    time.Time
		refused    []Serving
		oldWarned  bool
		everSynced bool
	)
	// sync reports to the dashboard and applies what it wants. It reports whether the
	// tunnel's configuration changed.
	sync := func(ctx context.Context) (bool, error) {
		if _, err := os.Stat(o.IdentityPath); errors.Is(err, os.ErrNotExist) {
			return false, ErrForgotten
		}
		// A public service past its time stops here, even if the dashboard cannot be
		// reached to say so.
		expired := false
		if kept := current(applied, time.Now()); len(kept) != len(applied) {
			describeChange(log, applied, kept, false)
			if err := apply(kept); err != nil {
				return false, err
			}
			expired = true
		}
		if !o.NoDiscovery && time.Since(foundAt) >= time.Second {
			found, _ = discoverer.Scan(ctx)
			foundAt = time.Now()
		}
		report := SyncReport{AgentVersion: o.Version, Found: found, Serving: append([]Serving{}, refused...)}
		for _, s := range applied {
			entry := Serving{Hostname: s.Hostname, OK: true, Port: s.Port, Scheme: s.Scheme}
			if !PortOpen(s.Port) {
				problem := ProblemPortClosed
				entry.OK, entry.Problem = false, &problem
			}
			report.Serving = append(report.Serving, entry)
		}
		answer, err := client.Sync(ctx, report)
		if errors.Is(err, ErrOldDashboard) {
			if !oldWarned {
				oldWarned = true
				log("Note: %v.", err)
			}
			return expired, CheckTunnel(ctx, client, creds.TunnelID)
		}
		if err != nil {
			return expired, err
		}
		if answer.TunnelID != creds.TunnelID {
			return false, ErrTunnelReplaced
		}
		var serve []Service
		serve, refused = policy.Plan(current(answer.Services, time.Now()))
		if everSynced && reflect.DeepEqual(serve, applied) {
			return expired, nil
		}
		changed := !reflect.DeepEqual(serve, applied)
		describeChange(log, applied, serve, !everSynced)
		everSynced = true
		if !changed {
			return expired, nil
		}
		if err := apply(serve); err != nil {
			return expired, err
		}
		return true, nil
	}

	// Ask once before connecting, so the first connection already serves the right things.
	if _, err := sync(ctx); err != nil {
		if Final(err) {
			return err
		}
		if ctx.Err() != nil {
			return nil
		}
		log("Could not ask the dashboard what to serve (%v). Carrying on with what was served before.", err)
	}

	var tunnelLog io.Writer = o.TunnelLog
	if tunnelLog == nil {
		path := filepath.Join(files.Dir, "cloudflared.log")
		if info, err := os.Stat(path); err == nil && info.Size() > maxTunnelLog {
			os.Remove(path)
		}
		file, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600)
		if err != nil {
			return err
		}
		defer file.Close()
		tunnelLog = file
	}

	// Set by the periodic sync when it finds a reason to stop for good.
	var final error
	// When the tunnel was last restarted for a new configuration. A dashboard whose
	// answers keep changing restarts it once per check, not every few seconds.
	var (
		reloadedAt time.Time
		flapping   bool
		earlyAt    time.Time
	)
	supervisor := Supervisor{
		Start: func(parent context.Context) error {
			// cloudflared neither notices when its tunnel is deleted nor rereads its
			// configuration. So the dashboard is asked regularly, and cloudflared is
			// stopped when this machine was removed or should serve something else.
			ctx, stop := context.WithCancel(parent)
			type outcome struct {
				final  error
				reload bool
			}
			done := make(chan outcome, 1)
			first := firstSyncAfter
			if flapping {
				first = o.SyncEvery
			}
			go func() {
				timer := time.NewTimer(first)
				defer timer.Stop()
				// A nil channel is never ready, so a machine told not to look does not.
				var watch <-chan time.Time
				if !o.NoDiscovery {
					ticker := time.NewTicker(watchEvery)
					defer ticker.Stop()
					watch = ticker.C
				}
				for {
					select {
					case <-ctx.Done():
						done <- outcome{}
						return
					case <-watch:
						if time.Since(earlyAt) < minEarlySync {
							continue
						}
						var differs bool
						if found, differs = discoverer.Scan(ctx); !differs {
							continue
						}
						foundAt, earlyAt = time.Now(), time.Now()
						if !timer.Stop() {
							select {
							case <-timer.C:
							default:
							}
						}
						timer.Reset(0)
					case <-timer.C:
						changed, err := sync(ctx)
						if Final(err) {
							stop()
							done <- outcome{final: err}
							return
						}
						if changed {
							stop()
							done <- outcome{reload: true}
							return
						}
						timer.Reset(o.SyncEvery)
					}
				}
			}()
			cmd := exec.CommandContext(ctx, o.Cloudflared, "tunnel", "--no-autoupdate",
				"--metrics", net.JoinHostPort("127.0.0.1", strconv.Itoa(metricsPort)), "--config", files.Config, "run")
			cmd.Stdout, cmd.Stderr = tunnelLog, tunnelLog
			// Ask it to close its connections cleanly; kill it only if it will not.
			cmd.Cancel = func() error {
				if err := cmd.Process.Signal(os.Interrupt); err != nil {
					return cmd.Process.Kill()
				}
				return nil
			}
			cmd.WaitDelay = 10 * time.Second
			err := cmd.Run()
			// The sync is finished before this returns, so it never overlaps the
			// decision about what to do next.
			stop()
			result := <-done
			if result.final != nil {
				final = result.final
			}
			if result.reload && parent.Err() == nil {
				flapping = time.Since(reloadedAt) < 2*o.SyncEvery
				reloadedAt = time.Now()
				return ErrReload
			}
			return err
		},
		StillWanted: func(ctx context.Context) error {
			if final != nil {
				return final
			}
			_, err := sync(ctx)
			return err
		},
		Log: log,
		Sleep: func(ctx context.Context, d time.Duration) error {
			timer := time.NewTimer(d)
			defer timer.Stop()
			select {
			case <-ctx.Done():
				return ctx.Err()
			case <-timer.C:
				return nil
			}
		},
		Now: time.Now,
	}
	log("Connected as %q. Leave this running.", id.Name)
	return supervisor.Run(ctx)
}

// savedServices is what is kept on disk between runs.
type savedServices struct {
	TunnelID string    `json:"tunnelId"`
	Services []Service `json:"services"`
}

// current drops public services whose time is up.
func current(services []Service, now time.Time) []Service {
	kept := make([]Service, 0, len(services))
	for _, s := range services {
		if s.Until > 0 && s.Until <= now.Unix() {
			continue
		}
		kept = append(kept, s)
	}
	return kept
}

func describeChange(log func(string, ...any), before, after []Service, first bool) {
	had := map[string]Service{}
	for _, s := range before {
		had[s.Hostname] = s
	}
	for _, s := range after {
		old, existed := had[s.Hostname]
		delete(had, s.Hostname)
		if !existed || old != s || first {
			log("Serving https://%s from localhost:%d.", s.Hostname, s.Port)
		}
	}
	for hostname := range had {
		log("No longer serving https://%s.", hostname)
	}
	if first && len(after) == 0 {
		log("Nothing to serve yet. Turn a service on in the dashboard.")
	}
}

// freePort finds a local port nothing is using, for cloudflared's own status page.
func freePort() int {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return 20241
	}
	defer listener.Close()
	return listener.Addr().(*net.TCPAddr).Port
}
