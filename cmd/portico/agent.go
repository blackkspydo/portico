package main

import (
	"bufio"
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"strings"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
)

const agentUsage = `Commands for a machine you want to reach through Portico.

Usage:
  portico agent pair --url <dashboard address>   Add this machine to your dashboard
  portico agent status                           Show whether this machine is approved
  portico agent forget                           Delete this machine's key from this computer
`

func runAgent(ctx context.Context, args []string) error {
	if len(args) == 0 {
		fmt.Print(agentUsage)
		return nil
	}
	switch args[0] {
	case "pair":
		return runAgentPair(ctx, args[1:], os.Stdin, os.Stdout)
	case "status":
		return runAgentStatus(ctx, args[1:], os.Stdout)
	case "forget":
		return runAgentForget(args[1:], os.Stdout)
	case "help", "--help", "-h":
		fmt.Print(agentUsage)
		return nil
	default:
		return fmt.Errorf("unknown agent command %q. Run `portico agent help`", args[0])
	}
}

func identityFlag(fs *flag.FlagSet) *string {
	return fs.String("identity", "", "path of this machine's identity file (default: your config directory)")
}

func resolveIdentity(path string) (string, error) {
	if path != "" {
		return path, nil
	}
	return agent.DefaultIdentityPath()
}

func runAgentPair(ctx context.Context, args []string, in io.Reader, out io.Writer) error {
	fs := flag.NewFlagSet("agent pair", flag.ContinueOnError)
	rawURL := fs.String("url", "", "your dashboard's address, e.g. https://portico.example.com")
	name := fs.String("name", "", "what to call this machine (default: its hostname)")
	wait := fs.Duration("wait", 10*time.Minute, "how long to wait for approval; 0 to not wait")
	identityPath := identityFlag(fs)
	// There is deliberately no flag for the code: command lines are visible to other
	// users of the machine and are kept in shell history.
	if err := parse(fs, args); err != nil {
		return err
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	if *rawURL == "" {
		return errors.New("pass your dashboard's address with --url. The dashboard shows the exact command under \"Add a machine\"")
	}
	target, err := agent.NormalizeURL(*rawURL)
	if err != nil {
		return err
	}
	if *name == "" {
		host, _ := os.Hostname()
		*name = agent.CleanName(host)
	}
	if !agent.ValidName(*name) {
		return fmt.Errorf("the name %q will not do: use up to 63 letters, digits, spaces, dots, dashes or underscores, starting with a letter or digit. Pass one with --name", *name)
	}

	id, err := agent.LoadIdentity(path)
	if err != nil {
		return err
	}
	switch {
	case id != nil && id.MachineID != "":
		return fmt.Errorf("this machine is already paired with %s. Run `portico agent status`, or `portico agent forget` to start over", id.URL)
	case id != nil && id.URL == target:
		// An earlier attempt got as far as making a key. Keep it.
		id.Name = *name
	default:
		if id, err = agent.NewIdentity(target, *name); err != nil {
			return err
		}
	}
	// The key is on disk before the dashboard hears of it, so a crash cannot leave the
	// dashboard holding a key this machine has lost.
	if err := agent.SaveIdentity(path, id); err != nil {
		return fmt.Errorf("cannot save this machine's key: %w", err)
	}

	fmt.Fprint(out, "Pairing code from the dashboard: ")
	code, err := readLine(ctx, in)
	if err != nil {
		return err
	}
	if code == "" {
		return errors.New("no code entered")
	}
	client := agent.NewClient(id)
	status, err := client.Pair(ctx, code)
	if err != nil {
		return err
	}
	if err := agent.SaveIdentity(path, id); err != nil {
		return fmt.Errorf("paired, but could not save that (%w). Reject the machine in the dashboard and try again", err)
	}
	fingerprint, err := id.Fingerprint()
	if err != nil {
		return err
	}
	if status.Approved() {
		fmt.Fprintf(out, "\nThis machine is already approved as %q (fingerprint %s).\n", id.Name, fingerprint)
		return nil
	}
	fmt.Fprintf(out, "\nThis machine asked to join as %q.\n\n  Fingerprint: %s\n\nOpen %s and approve it. Only approve if the dashboard shows this same fingerprint.\n", id.Name, fingerprint, id.URL)
	if *wait <= 0 {
		return nil
	}
	fmt.Fprintln(out, "Waiting for approval… (Ctrl-C to stop waiting; the request stays open)")
	return waitForApproval(ctx, client, *wait, 3*time.Second, out)
}

// readLine reads one line, and gives up when ctx ends so Ctrl-C works at a prompt.
func readLine(ctx context.Context, in io.Reader) (string, error) {
	type result struct {
		line string
		err  error
	}
	done := make(chan result, 1)
	go func() {
		line, err := bufio.NewReader(in).ReadString('\n')
		done <- result{line, err}
	}()
	select {
	case <-ctx.Done():
		return "", errors.New("cancelled")
	case got := <-done:
		line := strings.TrimSpace(got.line)
		if got.err != nil && line == "" && !errors.Is(got.err, io.EOF) {
			return "", got.err
		}
		return line, nil
	}
}

func waitForApproval(ctx context.Context, client *agent.Client, limit, every time.Duration, out io.Writer) error {
	deadline := time.Now().Add(limit)
	for {
		status, err := client.Hello(ctx)
		switch {
		case errors.Is(err, agent.ErrNotRecognised):
			return errors.New("the dashboard no longer lists this machine, so the request was most likely rejected there. Run `portico agent forget` before pairing again")
		case errors.Is(err, agent.ErrLoginWall), errors.Is(err, agent.ErrClock):
			// Waiting will not fix these.
			return fmt.Errorf("could not check for approval: %w", err)
		case err == nil && status.Approved():
			fmt.Fprintln(out, "Approved. This machine is now part of your Portico.")
			return nil
		}
		// Anything else is usually a network blip; keep trying until the deadline.
		if time.Now().After(deadline) {
			if err != nil {
				return fmt.Errorf("could not find out whether this machine was approved: %w. Run `portico agent status` to check later", err)
			}
			fmt.Fprintln(out, "Not approved yet. Run `portico agent status` to check later.")
			return nil
		}
		timer := time.NewTimer(every)
		select {
		case <-ctx.Done():
			timer.Stop()
			return nil
		case <-timer.C:
		}
	}
}

func runAgentStatus(ctx context.Context, args []string, out io.Writer) error {
	fs := flag.NewFlagSet("agent status", flag.ContinueOnError)
	identityPath := identityFlag(fs)
	if err := parse(fs, args); err != nil {
		return err
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	id, err := agent.LoadIdentity(path)
	if err != nil {
		return err
	}
	if id == nil || id.MachineID == "" {
		fmt.Fprintln(out, "This machine is not paired. Run `portico agent pair --url <dashboard address>`.")
		return nil
	}
	fingerprint, err := id.Fingerprint()
	if err != nil {
		return err
	}
	status, err := agent.NewClient(id).Hello(ctx)
	if err != nil {
		return err
	}
	state := "waiting for approval in the dashboard"
	if status.Approved() {
		state = "approved"
	}
	fmt.Fprintf(out, "Dashboard:   %s\nName:        %s\nFingerprint: %s\nStatus:      %s\n", id.URL, status.Name, fingerprint, state)
	return nil
}

func runAgentForget(args []string, out io.Writer) error {
	fs := flag.NewFlagSet("agent forget", flag.ContinueOnError)
	identityPath := identityFlag(fs)
	if err := parse(fs, args); err != nil {
		return err
	}
	path, err := resolveIdentity(*identityPath)
	if err != nil {
		return err
	}
	id, err := agent.LoadIdentity(path)
	if err != nil {
		// Never delete a file that cannot be recognised as a machine's identity.
		return fmt.Errorf("%w. Nothing was deleted; remove %s by hand if it is no longer needed", err, path)
	}
	if id == nil {
		fmt.Fprintln(out, "This machine has no key to delete.")
		return nil
	}
	if err := agent.RemoveIdentity(path); err != nil {
		return err
	}
	if id.MachineID != "" {
		fmt.Fprintf(out, "Deleted this machine's key. Also remove the machine at %s so it leaves the list.\n", id.URL)
		return nil
	}
	fmt.Fprintln(out, "Deleted this machine's key.")
	return nil
}
