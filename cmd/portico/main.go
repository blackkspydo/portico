package main

import (
	"bufio"
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"os/signal"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cf"
	"github.com/blackkspydo/portico/internal/oauth"
	"github.com/blackkspydo/portico/internal/setup"
)

// Set at release time with -ldflags.
var (
	version = "dev"
	// The default is a private development client: only members of the Cloudflare account
	// that registered it can use it. Releases will ship a public client's ID. A client ID
	// is an identifier, not a secret.
	oauthClientID = "03c7132188fe319761e984a70d06c428"
)

const usage = `Portico: private access to the web services on your own machines.

Usage:
  portico init        Set up Portico in your Cloudflare account, or update it
  portico uninstall   Remove what init created
  portico agent       Add this machine to your dashboard, or check on it
  portico version     Print the version

Run "portico <command> -h" for a command's options.
`

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "portico:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, args []string) error {
	if len(args) == 0 {
		fmt.Print(usage)
		return nil
	}
	switch args[0] {
	case "init":
		return runInit(ctx, args[1:])
	case "uninstall":
		return runUninstall(ctx, args[1:])
	case "agent":
		return runAgent(ctx, args[1:])
	case "version", "--version", "-v":
		fmt.Println(version)
		return nil
	case "help", "--help", "-h":
		fmt.Print(usage)
		return nil
	default:
		return fmt.Errorf("unknown command %q. Run `portico help`", args[0])
	}
}

type commonFlags struct {
	name      string
	statePath string
}

func addCommon(fs *flag.FlagSet) *commonFlags {
	c := &commonFlags{}
	fs.StringVar(&c.name, "name", "portico", "name for this install's Worker and database")
	fs.StringVar(&c.statePath, "state", "", "path of the local state file (default: your config directory)")
	return c
}

func (c *commonFlags) resolveState() (string, error) {
	if !validName(c.name) {
		return "", fmt.Errorf("--name %q must be lowercase letters, digits and dashes", c.name)
	}
	if c.statePath != "" {
		return c.statePath, nil
	}
	return setup.DefaultStatePath(c.name)
}

// parse rejects stray arguments. The flag package stops at the first one and silently
// ignores every flag after it, which for uninstall could mean removing the wrong install.
func parse(fs *flag.FlagSet, args []string) error {
	if err := fs.Parse(args); err != nil {
		return err
	}
	if fs.NArg() > 0 {
		return fmt.Errorf("unexpected argument %q. Options must be written as flags, e.g. --name", fs.Arg(0))
	}
	return nil
}

func validName(name string) bool {
	if name == "" || len(name) > 40 || name[0] == '-' || name[len(name)-1] == '-' {
		return false
	}
	for _, r := range name {
		if !(r >= 'a' && r <= 'z' || r >= '0' && r <= '9' || r == '-') {
			return false
		}
	}
	return true
}

// session is a way to call Cloudflare plus how to give the permission back afterwards.
type session struct {
	client *cf.Client
	close  func()
}

// connect uses PORTICO_CF_API_TOKEN when set, and the browser login otherwise.
func connect(ctx context.Context, out io.Writer) (*session, error) {
	if token := strings.TrimSpace(os.Getenv("PORTICO_CF_API_TOKEN")); token != "" {
		return &session{client: cf.New(token), close: func() {}}, nil
	}
	clientID := oauthClientID
	if override := strings.TrimSpace(os.Getenv("PORTICO_OAUTH_CLIENT_ID")); override != "" {
		clientID = override
	}
	if clientID == "" {
		return nil, errors.New("this build has no Cloudflare login configured. Set PORTICO_OAUTH_CLIENT_ID, or set PORTICO_CF_API_TOKEN to a Cloudflare API token")
	}
	cfg := oauth.Config{
		ClientID:    clientID,
		Scopes:      setup.Scopes,
		OpenBrowser: openBrowser,
		Notify: func(url string) {
			fmt.Fprint(out, "Opening Cloudflare in your browser to ask for permission.\n\n"+
				"  On that page, switch on \"Account API Tokens Write\" under \"Sensitive scopes\".\n"+
				"  Cloudflare leaves it off. Portico uses it to create, and later remove, the one\n"+
				"  limited token your dashboard keeps. Without it the dashboard cannot manage tunnels.\n\n")
			fmt.Fprintf(out, "If the browser does not open, visit:\n\n  %s\n\n", url)
		},
	}
	loginCtx, cancel := context.WithTimeout(ctx, 10*time.Minute)
	defer cancel()
	token, err := oauth.Login(loginCtx, cfg)
	if err != nil {
		return nil, err
	}
	return &session{
		client: cf.New(token.AccessToken),
		close: func() {
			// Runs after the work, even when it failed or was interrupted, so it gets its own deadline.
			revokeCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
			defer cancel()
			if err := oauth.Revoke(revokeCtx, cfg, token); err != nil {
				fmt.Fprintf(out, "Note: could not hand back the Cloudflare permission (%v). It expires on its own.\n", err)
			}
		},
	}, nil
}

func runInit(ctx context.Context, args []string) error {
	fs := flag.NewFlagSet("init", flag.ContinueOnError)
	common := addCommon(fs)
	domain := fs.String("domain", "", "the Cloudflare domain to use, e.g. example.com")
	hostname := fs.String("hostname", "", "dashboard address (default: portico.<domain>)")
	email := fs.String("email", "", "the only email allowed to open the dashboard (default: your Cloudflare login)")
	noMachine := fs.Bool("no-machine", false, "do not add this computer to the machine list")
	machineName := fs.String("machine-name", "", "what to call this computer in the machine list (default: its hostname)")
	identityPath := identityFlag(fs)
	if err := parse(fs, args); err != nil {
		return err
	}
	statePath, err := common.resolveState()
	if err != nil {
		return err
	}

	// Running init again updates an install. Anything not given on the command line keeps
	// its current value, so a bare `portico init` can never change who may log in.
	existing, err := setup.LoadState(statePath)
	if err != nil {
		return err
	}
	if existing != nil {
		if *domain == "" {
			*domain = existing.ZoneName
		}
		if *hostname == "" {
			*hostname = existing.Hostname
		}
		if *email == "" {
			*email = existing.OwnerEmail
		}
	}

	out := os.Stdout
	sess, err := connect(ctx, out)
	if err != nil {
		return err
	}
	defer sess.close()

	zone, err := pickZone(ctx, sess.client, *domain, os.Stdin, out)
	if err != nil {
		return err
	}
	if *email == "" {
		user, err := sess.client.CurrentUser(ctx)
		if err != nil || user.Email == "" {
			return errors.New("could not read your Cloudflare email. Pass it with --email")
		}
		*email = user.Email
	}
	if *hostname == "" {
		*hostname = "portico." + zone.Name
	}

	installer := setup.NewInstaller(sess.client, out)
	state, err := installer.Init(ctx, setup.Options{
		Name:       common.name,
		Zone:       zone,
		Hostname:   *hostname,
		OwnerEmail: *email,
		Version:    version,
		StatePath:  statePath,
	})
	if state != nil && !*noMachine && (err == nil || errors.Is(err, setup.ErrNotConfirmed)) {
		// Never fatal: the dashboard is up either way, and `portico agent pair` still works.
		if addErr := addThisMachine(ctx, installer, state, *identityPath, *machineName); addErr != nil {
			fmt.Fprintf(out, "  Note: this computer was not added to the machine list (%v).\n", addErr)
		}
	}
	if errors.Is(err, setup.ErrNotConfirmed) {
		fmt.Fprintf(out, "\nPortico is set up, but %v.\nA new address can take a few minutes. Then open https://%s and check that it asks you to log in.\n", err, state.Hostname)
		return nil
	}
	if err != nil {
		return err
	}
	fmt.Fprintf(out, "\nPortico is ready: https://%s\nOnly %s can open it.\n", state.Hostname, state.OwnerEmail)
	return nil
}

func addThisMachine(ctx context.Context, installer *setup.Installer, state *setup.State, identityPath, name string) error {
	path, err := resolveIdentity(identityPath)
	if err != nil {
		return err
	}
	if name == "" {
		host, _ := os.Hostname()
		name = agent.CleanName(host)
	}
	return installer.AddThisMachine(ctx, state, path, name)
}

func runUninstall(ctx context.Context, args []string) error {
	fs := flag.NewFlagSet("uninstall", flag.ContinueOnError)
	common := addCommon(fs)
	purge := fs.Bool("purge-data", false, "also delete the database")
	identityPath := identityFlag(fs)
	if err := parse(fs, args); err != nil {
		return err
	}
	statePath, err := common.resolveState()
	if err != nil {
		return err
	}
	out := os.Stdout
	sess, err := connect(ctx, out)
	if err != nil {
		return err
	}
	defer sess.close()
	before, err := setup.LoadState(statePath)
	if err != nil {
		return err
	}
	if err := setup.NewInstaller(sess.client, out).Uninstall(ctx, statePath, *purge); err != nil {
		return err
	}
	if *purge && before != nil {
		// The machine list went with the database, so this computer's key means nothing now.
		if path, err := resolveIdentity(*identityPath); err == nil {
			if before.Hostname != "" {
				setup.ForgetThisMachine(path, before.Hostname)
			} else if id, _ := agent.LoadIdentity(path); id != nil {
				// The dashboard was removed in an earlier run, so its address is no
				// longer on record to compare this computer's key against.
				fmt.Fprintf(out, "This computer still has a machine key for %s. If that was this install, run `portico agent forget`.\n", id.URL)
			}
		}
	}
	fmt.Fprintln(out, "Done.")
	return nil
}

func pickZone(ctx context.Context, client *cf.Client, domain string, in io.Reader, out io.Writer) (cf.Zone, error) {
	zones, err := client.Zones(ctx)
	if err != nil {
		return cf.Zone{}, err
	}
	var active []cf.Zone
	for _, zone := range zones {
		if zone.Status == "active" {
			active = append(active, zone)
		}
	}
	if len(active) == 0 {
		return cf.Zone{}, errors.New("no active domains found in this Cloudflare account. Add a domain to Cloudflare first")
	}
	if domain != "" {
		for _, zone := range active {
			if strings.EqualFold(zone.Name, domain) {
				return zone, nil
			}
		}
		return cf.Zone{}, fmt.Errorf("domain %q is not an active domain in this Cloudflare account", domain)
	}
	if len(active) == 1 {
		return active[0], nil
	}
	fmt.Fprintln(out, "Which domain should Portico use?")
	for i, zone := range active {
		fmt.Fprintf(out, "  %2d. %s\n", i+1, zone.Name)
	}
	fmt.Fprint(out, "Number: ")
	line, err := bufio.NewReader(in).ReadString('\n')
	if err != nil && line == "" {
		return cf.Zone{}, errors.New("no domain chosen. Pass one with --domain")
	}
	choice, err := strconv.Atoi(strings.TrimSpace(line))
	if err != nil || choice < 1 || choice > len(active) {
		return cf.Zone{}, fmt.Errorf("%q is not one of the listed numbers", strings.TrimSpace(line))
	}
	return active[choice-1], nil
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	return cmd.Start()
}
