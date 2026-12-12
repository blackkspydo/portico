package main

import (
	"context"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/blackkspydo/portico/internal/agent"
	"github.com/blackkspydo/portico/internal/cf"
	"github.com/blackkspydo/portico/internal/cloudflared"
	"github.com/blackkspydo/portico/internal/service"
	"github.com/blackkspydo/portico/internal/setup"
	"github.com/blackkspydo/portico/internal/ui"
)

// dashboardError remembers which dashboard an error is about, so its explanation can
// name the address to open or to join.
type dashboardError struct {
	err error
	url string
}

func (e *dashboardError) Error() string { return e.err.Error() }
func (e *dashboardError) Unwrap() error { return e.err }

// at notes the dashboard an error came from.
func at(dashboard string, err error) error {
	if err == nil || dashboard == "" {
		return err
	}
	return &dashboardError{err: err, url: dashboard}
}

const (
	issuesURL    = "https://github.com/blackkspydo/portico/issues"
	zeroTrustURL = "https://one.dash.cloudflare.com/"
)

// explain turns any error into words for the person at the keyboard: what went wrong,
// then exactly what to do next. Errors that are already written that way pass through.
// Anything unrecognised is still shown, with a pointer to `portico doctor`.
func explain(err error) *ui.Problem {
	var problem *ui.Problem
	if errors.As(err, &problem) {
		return problem
	}
	dashboard := "<dashboard address>"
	open := "your dashboard"
	var where *dashboardError
	if errors.As(err, &where) {
		dashboard, open = where.url, where.url
	}
	made := func(what, fix string, run ...string) *ui.Problem {
		return &ui.Problem{What: what, Fix: fix, Run: run, Cause: err}
	}

	var manual *service.ManualError
	if errors.As(err, &manual) {
		return &ui.Problem{What: manual.Reason, Fix: strings.Join(manual.Steps, "\n"), Run: manual.Commands, Detail: manual.Output, Cause: err}
	}

	switch {
	// --- This machine and its dashboard ---
	case errors.Is(err, agent.ErrNotPaired):
		return made("This computer is not paired with a dashboard yet.",
			"In your dashboard choose \"Add a machine\", then run:",
			"portico join "+dashboard)
	case errors.Is(err, agent.ErrNotRecognised):
		return made("The dashboard does not recognise this machine. It was most likely removed there.",
			"To add it again, delete its old key and pair it once more:",
			"portico agent forget", "portico join "+dashboard)
	case errors.Is(err, agent.ErrNotApproved):
		return made("This machine has not been approved yet.",
			"Open "+open+", check the fingerprint shown there matches "+ui.Cmd("portico status")+", and approve it. Then run:",
			"portico up")
	case errors.Is(err, agent.ErrTunnelReplaced):
		return made("The dashboard has a different tunnel on record for this machine than the one it is running.",
			"Another copy of this machine's key may be running on another computer. Stop that one, then take the tunnel back with:",
			"portico up")
	case errors.Is(err, agent.ErrForgotten):
		return made("This machine's key was deleted from this computer while it was connected.",
			"To connect it again, pair it once more:",
			"portico join "+dashboard)
	case errors.Is(err, agent.ErrNoAPIAccess):
		return made("The dashboard cannot create tunnels yet, because setup could not give it access to Cloudflare.",
			"On the computer that set Portico up, run this and switch on \"Account API Tokens Write\" under \"Sensitive scopes\" on Cloudflare's permission page:",
			"portico init")
	case errors.Is(err, agent.ErrClock):
		what := "This computer's clock is wrong, so the dashboard refused it."
		if _, detail, ok := strings.Cut(err.Error(), "it is off by about "); ok {
			amount, _, _ := strings.Cut(detail, ". ")
			what = "This computer's clock is off by about " + amount + ", so the dashboard refused it."
		}
		return made(what, "Switch on automatic date and time in this computer's settings, then try again.")
	case errors.Is(err, agent.ErrLoginWall):
		return made("That address asked for a login instead of answering.",
			"Check that "+open+" is your Portico dashboard's address. If it is, the dashboard needs updating: run this on the computer that set Portico up:",
			"portico init")
	case errors.Is(err, agent.ErrBadCode):
		return made("That pairing code was not accepted.",
			"A code works once and for ten minutes. In the dashboard choose \"Add a machine\" for a new one, then run this again.")
	case errors.Is(err, agent.ErrBusy):
		return made("The dashboard is still setting up this machine's tunnel.", "Wait a minute, then run this again.")
	case errors.Is(err, agent.ErrOldDashboard):
		return made("The dashboard is older than this portico and does not know about services yet.",
			"Update it by running this on the computer that set Portico up:", "portico init")

	// --- Setting up in Cloudflare ---
	case errors.Is(err, setup.ErrZeroTrustNotReady):
		return made("Cloudflare Zero Trust is not switched on for this account yet. Portico uses it for the login in front of your dashboard.",
			"Open "+zeroTrustURL+" once, choose a team name and the Free plan, then run:",
			"portico init")

	// --- cloudflared ---
	case errors.Is(err, cloudflared.ErrChecksum):
		return &ui.Problem{
			What: "The cloudflared that was downloaded is not the file Portico expects, so it was thrown away.",
			Fix: "A broken download is the usual cause: try once more. If it happens again, do not run that file. Install cloudflared yourself from\n" +
				cloudflared.DownloadsURL + "\nand tell us at " + issuesURL,
			Detail: err.Error(), Cause: err,
		}
	case errors.Is(err, cloudflared.ErrIncomplete):
		return &ui.Problem{What: "The cloudflared download was cut short.", Fix: "Check this computer's internet connection and run this again.", Detail: err.Error(), Cause: err}
	case errors.Is(err, cloudflared.ErrUnsupported):
		return made("There is no cloudflared download for this kind of computer.",
			"Install cloudflared yourself from\n"+cloudflared.DownloadsURL+"\nthen run this again. If it is not on your PATH, say where it is with --cloudflared.")

	// --- Being interrupted ---
	case errors.Is(err, context.DeadlineExceeded):
		return made("That took too long and was given up on.", "Check this computer's internet connection and try again. "+ui.Cmd("portico doctor")+" can tell you more.")
	}

	if explained := explainLogin(err); explained != nil {
		return explained
	}
	if explained := explainCloudflare(err); explained != nil {
		return explained
	}
	if explained := explainNetwork(err, open); explained != nil {
		return explained
	}
	if errors.Is(err, os.ErrPermission) {
		return &ui.Problem{
			What: "Portico was not allowed to read or write one of its files.", Detail: err.Error(), Cause: err,
			Fix: "Check that the file belongs to you. " + ui.Cmd("portico doctor") + " shows where Portico keeps its files.",
		}
	}
	return &ui.Problem{
		What:  sentence(err.Error()),
		Fix:   "If that does not tell you what to do, run " + ui.Cmd("portico doctor") + " to check this computer.",
		Cause: err,
	}
}

// explainLogin recognises the ways the browser login goes wrong. The login package has no
// named errors, so these go by its wording.
func explainLogin(err error) *ui.Problem {
	text := err.Error()
	switch {
	case strings.Contains(text, "for the login callback"):
		return &ui.Problem{
			What: "Portico could not listen for the answer from Cloudflare's login page.", Detail: text, Cause: err,
			Fix: "Another portico may still be waiting for a login. Close it, or wait a minute, and run this again.",
		}
	case strings.Contains(text, "login was not completed: context deadline exceeded"):
		return &ui.Problem{
			What: "The Cloudflare login was not finished within ten minutes.", Cause: err,
			Fix: "Run this again and finish the login in the browser window that opens.",
		}
	case strings.Contains(text, "Cloudflare login was not completed"), strings.Contains(text, "Cloudflare login returned no code"):
		return &ui.Problem{
			What: "The Cloudflare login was cancelled or refused.", Detail: text, Cause: err,
			Fix: "Run this again and choose \"Authorize\" on Cloudflare's permission page.",
		}
	case strings.Contains(text, "exchanging login code"):
		return &ui.Problem{
			What: "Cloudflare did not complete the login.", Detail: text, Cause: err,
			Fix: "Run this again. If it keeps happening, set PORTICO_CF_API_TOKEN to a Cloudflare API token instead; " + ui.Cmd("portico help init") + " says how.",
		}
	}
	return nil
}

// explainCloudflare recognises refusals from Cloudflare's API.
func explainCloudflare(err error) *ui.Problem {
	var api *cf.APIError
	if !errors.As(err, &api) {
		return nil
	}
	problem := &ui.Problem{Detail: err.Error(), Cause: err}
	switch api.Status {
	case http.StatusUnauthorized, http.StatusForbidden:
		problem.What = "Cloudflare refused that: the login does not have permission for it."
		problem.Fix = "Run " + ui.Cmd("portico init") + " again and accept every permission on Cloudflare's page, including \"Account API Tokens Write\" under \"Sensitive scopes\".\n" +
			"If you set PORTICO_CF_API_TOKEN, that token is missing a permission."
	case http.StatusTooManyRequests:
		problem.What = "Cloudflare asked Portico to slow down."
		problem.Fix = "Wait a few minutes, then run this again. Nothing is lost: it carries on from where it stopped."
	default:
		if api.Status >= 500 {
			problem.What = "Cloudflare had a problem of its own."
			problem.Fix = "Wait a few minutes, then run this again. https://www.cloudflarestatus.com/ shows whether Cloudflare is having trouble."
		} else {
			problem.What = "Cloudflare would not do one of the things Portico asked."
			problem.Fix = "The details below say which. Running this again is safe: it carries on from where it stopped."
		}
	}
	return problem
}

// explainNetwork recognises not being able to reach something.
func explainNetwork(err error, where string) *ui.Problem {
	var dns *net.DNSError
	var network net.Error
	var request *url.Error
	switch {
	case errors.As(err, &dns) && dns.IsNotFound:
		return &ui.Problem{
			What: fmt.Sprintf("There is no such address as %s.", dns.Name), Cause: err,
			Fix: "Check the spelling. If the address is right and new, give it a few minutes to appear, and check this computer is online.",
		}
	case errors.As(err, &network) && network.Timeout():
		return &ui.Problem{
			What: "No answer came from " + where + " in time.", Detail: err.Error(), Cause: err,
			Fix: "Check this computer's internet connection and try again. " + ui.Cmd("portico doctor") + " can tell you more.",
		}
	case errors.As(err, &dns), errors.As(err, &request), errors.As(err, &network):
		return &ui.Problem{
			What: "Could not reach " + where + ".", Detail: err.Error(), Cause: err,
			Fix: "Check this computer's internet connection and try again. " + ui.Cmd("portico doctor") + " can tell you more.",
		}
	}
	return nil
}
