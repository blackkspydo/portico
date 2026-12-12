package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

func (a *app) cmdJoin(ctx context.Context, args []string) error {
	return a.pair(ctx, findCommand(commands, "join"), args, true)
}

func (a *app) cmdAgentPair(ctx context.Context, args []string) error {
	return a.pair(ctx, findCommand(agentCommands, "pair"), args, false)
}

// pair is `portico join <address>` and `portico agent pair --url <address>`. They do the
// same thing; join also checks the address before asking for a code, picks up a pairing
// that is still waiting for approval, and offers to keep the machine connected.
func (a *app) pair(ctx context.Context, me *command, args []string, friendly bool) error {
	fs := newFlags(me)
	rawURL := fs.String("url", "", "your dashboard's `address`, such as https://portico.example.com")
	name := fs.String("name", "", "the `name` for this machine in the dashboard (default: its hostname)")
	wait := fs.Duration("wait", 10*time.Minute, "how much `time` to wait for you to approve the machine, such as 10m; 0 to not wait")
	identityPath := identityFlag(fs)
	background, download := new(bool), new(bool)
	positional := 0
	if friendly {
		positional = 1
		background = fs.Bool("background", false, "once approved, keep this machine connected in the background without asking")
		download = fs.Bool("download-cloudflared", false, "download cloudflared without asking, if it is missing")
	}
	// There is deliberately no option for the code: command lines are visible to other
	// users of the machine and are kept in shell history.
	words, err := a.parse(me, fs, args, positional)
	if err != nil {
		return helpOK(err)
	}
	if len(words) == 1 {
		if *rawURL != "" && *rawURL != words[0] {
			return usageProblem(me.path, "The dashboard's address was given twice: %q and --url %q.", words[0], *rawURL)
		}
		*rawURL = words[0]
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	example := "portico join https://portico.example.com"
	if !friendly {
		example = "portico agent pair --url https://portico.example.com"
	}
	if *rawURL == "" {
		return &ui.Problem{
			What: "Which dashboard should this computer join? Its address is missing.",
			Fix:  "The dashboard shows the exact command under \"Add a machine\". It looks like this:",
			Run:  []string{example},
			Code: 2,
		}
	}
	target, err := agent.NormalizeURL(*rawURL)
	if err != nil {
		return &ui.Problem{
			What:   fmt.Sprintf("%q is not a dashboard's address.", *rawURL),
			Fix:    "The dashboard shows the exact command under \"Add a machine\". It looks like this:",
			Run:    []string{example},
			Detail: err.Error(),
			Code:   2,
		}
	}
	if *name == "" {
		host, _ := os.Hostname()
		*name = agent.CleanName(host)
	}
	if !agent.ValidName(*name) {
		return usageProblem(me.path, "The name %q will not do. Use up to 63 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit, and pass it with --name.", *name)
	}

	p := a.out
	opts := backgroundOptions{identity: path, explicitIdentity: *identityPath != "", download: *download}
	id, err := agent.LoadIdentity(path)
	if err != nil {
		return identityProblem(path, err)
	}
	switch {
	case id != nil && id.MachineID != "" && friendly && id.URL == target:
		// Paired with this very dashboard already. Carry on from wherever that got to.
		return a.resumeJoin(ctx, id, *wait, opts, *background)
	case id != nil && id.MachineID != "":
		return &ui.Problem{
			What: fmt.Sprintf("This computer is already paired with %s as %q.", id.URL, id.Name),
			Fix:  "Run " + ui.Cmd("portico status") + " to check on it. To pair it afresh, delete its key first:",
			Run:  []string{"portico agent forget"},
		}
	case id != nil && id.URL == target:
		// An earlier attempt got as far as making a key. Keep it.
		id.Name = *name
	default:
		if id, err = agent.NewIdentity(target, *name); err != nil {
			return err
		}
	}

	if friendly {
		checking := p.Step("Looking for your dashboard at %s", target)
		if err := a.checkAgentPath(ctx, target); err != nil {
			checking.Fail("")
			return err
		}
		checking.Done("Found your dashboard at %s", target)
	}
	// The key is on disk before the dashboard hears of it, so a crash cannot leave the
	// dashboard holding a key this machine has lost.
	if err := agent.SaveIdentity(path, id); err != nil {
		return fmt.Errorf("this machine's key could not be saved: %w", err)
	}

	if friendly {
		p.Blank()
		p.Line("This computer will join as %q. To get a pairing code, open the dashboard", id.Name)
		p.Line("and choose \"Add a machine\". The code works once, for ten minutes.")
		p.Blank()
	}
	code, err := a.ask.Ask(ctx, "Pairing code from the dashboard")
	if err != nil {
		return err
	}
	if code == "" {
		return &ui.Problem{
			What: "No pairing code was entered.",
			Fix:  "Open " + target + ", choose \"Add a machine\", and run this again with the code it shows.",
		}
	}
	sending := p.Step("Sending the code to the dashboard")
	client := agent.NewClient(id)
	status, err := client.Pair(ctx, code)
	if err != nil {
		sending.Fail("")
		return at(target, err)
	}
	if err := agent.SaveIdentity(path, id); err != nil {
		sending.Fail("")
		return &ui.Problem{
			What:   "The dashboard accepted the code, but this computer could not save that.",
			Fix:    "Reject the machine in the dashboard, make sure " + path + " can be written, and run this again.",
			Detail: err.Error(),
		}
	}
	sending.Done("The dashboard accepted the code")
	return a.finishJoin(ctx, id, status, *wait, opts, *background, friendly)
}

// resumeJoin picks up a pairing that already has its code accepted.
func (a *app) resumeJoin(ctx context.Context, id *agent.Identity, wait time.Duration, opts backgroundOptions, background bool) error {
	asking := a.out.Step("Asking %s about this computer", id.URL)
	status, err := agent.NewClient(id).Hello(ctx)
	if err != nil {
		asking.Fail("")
		return at(id.URL, err)
	}
	asking.Done("This computer has already asked to join %s as %q", id.URL, id.Name)
	return a.finishJoin(ctx, id, status, wait, opts, background, true)
}

// finishJoin shows the fingerprint, waits for approval, and says what comes next.
func (a *app) finishJoin(ctx context.Context, id *agent.Identity, status agent.Status, wait time.Duration, opts backgroundOptions, background, friendly bool) error {
	p := a.out
	fingerprint, err := id.Fingerprint()
	if err != nil {
		return err
	}
	later := []ui.Suggestion{
		{Command: "portico status", Why: "See whether it has been approved"},
		{Command: "portico up --background", Why: "Once approved, keep this machine connected"},
	}
	if !status.Approved() {
		p.Blank()
		p.Box("Check this fingerprint",
			"",
			"    "+ui.Strong(fingerprint),
			"",
			fmt.Sprintf("Open %s and approve %q. Approve it only if the dashboard shows this same fingerprint.", id.URL, id.Name),
			"",
		)
		p.Blank()
		if wait <= 0 {
			p.Next(later...)
			return nil
		}
		waiting := p.Wait("Waiting for you to approve it in the dashboard (Ctrl-C stops waiting; the request stays open)")
		approved, err := a.waitForApproval(ctx, agent.NewClient(id), wait)
		switch {
		case err != nil:
			waiting.Fail("This machine was not approved")
			return at(id.URL, err)
		case ctx.Err() != nil:
			waiting.Stop()
			p.Line("Stopped waiting. The request stays open: approve it in the dashboard when you are ready.")
			p.Next(later...)
			return nil
		case !approved:
			waiting.Skip("Not approved yet. The request stays open")
			p.Next(later...)
			return nil
		}
		waiting.Done("Approved. This machine is now part of your Portico")
	} else {
		p.Success("This machine is approved as %q (fingerprint %s)", id.Name, fingerprint)
	}

	connected := false
	switch {
	case background:
		if err := a.startBackground(ctx, opts); err != nil {
			return err
		}
		connected = true
	case friendly && a.ask.Interactive():
		p.Blank()
		connected = a.offerBackground(ctx, "Keep this machine connected in the background?", opts)
	}
	var next []ui.Suggestion
	if !connected {
		next = append(next, ui.Suggestion{Command: "portico up --background", Why: "Keep this machine connected, so its services can be reached"})
	}
	next = append(next,
		ui.Suggestion{Command: "portico status", Why: "Check on this machine"},
	)
	p.Next(next...)
	p.Blank()
	p.Line("Then turn a service on for this machine in the dashboard: %s", id.URL)
	return nil
}

// checkAgentPath makes sure address answers like a Portico dashboard, before a pairing
// code is spent on it. The path machines use refuses a GET in a way only Portico does.
func (a *app) checkAgentPath(ctx context.Context, address string) error {
	status, _, _, err := a.probe(ctx, address+setup.AgentPath+"/hello")
	switch {
	case err != nil:
		return at(address, err)
	case status == http.StatusMethodNotAllowed:
		return nil
	case status >= 300 && status < 400:
		return at(address, agent.ErrLoginWall)
	}
	return &ui.Problem{
		What: fmt.Sprintf("%s does not answer like a Portico dashboard (it said HTTP %d).", address, status),
		Fix:  "Check the address. The dashboard shows the exact command to run under \"Add a machine\".",
	}
}

// probe fetches an address without following redirects, and reports the status, where a
// redirect points, and the time the server says it is.
func (a *app) probe(ctx context.Context, address string) (status int, location string, date time.Time, err error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return 0, "", time.Time{}, err
	}
	res, err := a.http.Do(req)
	if err != nil {
		return 0, "", time.Time{}, err
	}
	defer res.Body.Close()
	date, _ = http.ParseTime(res.Header.Get("Date"))
	return res.StatusCode, res.Header.Get("Location"), date, nil
}

// waitForApproval asks the dashboard every few seconds until the machine is approved,
// the limit passes, or ctx ends. An error means waiting longer would not help.
func (a *app) waitForApproval(ctx context.Context, client *agent.Client, limit time.Duration) (bool, error) {
	deadline := a.now().Add(limit)
	for {
		status, err := client.Hello(ctx)
		switch {
		case errors.Is(err, agent.ErrNotRecognised):
			return false, &ui.Problem{
				What: "The dashboard no longer lists this machine, so the request was most likely rejected there.",
				Fix:  "To ask again, delete this machine's key and pair it once more:",
				Run:  []string{"portico agent forget", "portico join " + client.Identity.URL},
			}
		case errors.Is(err, agent.ErrLoginWall), errors.Is(err, agent.ErrClock):
			return false, err
		case err == nil && status.Approved():
			return true, nil
		}
		// Anything else is usually a network blip; keep trying until the deadline.
		if !a.now().Before(deadline) {
			return false, nil
		}
		if a.sleep(ctx, 3*time.Second) != nil {
			return false, nil
		}
	}
}
