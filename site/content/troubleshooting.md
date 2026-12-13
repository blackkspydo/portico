---
title: Troubleshooting
search: Troubleshooting connections and private addresses
description: What to check when a machine will not connect, a service will not start, or a private address will not open.
section: Guides
order: 5
---
Start with the doctor. It finds most problems and says how to fix each one.

## Run the doctor

```sh
portico doctor
```

It checks, in order:

| Check | A failure usually means |
|---|---|
| Portico's files | A file is missing, unreadable, or readable by other people on the computer |
| This machine's identity | The machine was never joined, or its key file is damaged |
| The dashboard | The address does not answer, or answers without asking for a login |
| That machines can reach the dashboard | The machine path is being asked to log in. Run `portico init` again |
| This computer's clock | The clock is more than five minutes out, so the dashboard refuses its requests |
| Whether the dashboard has approved this machine | The machine is still waiting for approval, or was removed |
| cloudflared | It is not installed, or cannot be run |
| The way out to Cloudflare's tunnel network | The network blocks outgoing connections to Cloudflare |
| The background connection | It is not set up, or it stopped |

Fix the first failure, then run it again: later checks often depend on earlier ones.

Two more commands show what is going on:

```sh
portico status    # how this computer is set up and whether it is connected
portico logs -f   # what the background connection is doing, as it happens
```

## The dashboard cannot connect any machine

The dashboard shows a notice that it has no access to Cloudflare. During setup, "Account API Tokens Write" was left switched off on Cloudflare's permission page, so setup could not give the dashboard its token.

Run `portico init` again, and on the permission page switch on **Account API Tokens Write** under "Sensitive scopes" before you choose Authorize.

## The login is refused during setup

The login is open to any Cloudflare user, so a refusal usually means the browser is signed in to a different Cloudflare account than you meant, or the permission page was closed before choosing Authorize. Run `portico init` again. If it keeps failing, there are [two ways round it](status.html#the-browser-login).

## A machine shows as offline

- Is it switched on and online? `portico status` on the machine says whether it is connected.
- Was it started in a window that has since been closed? Use `portico up --background`.
- On Linux, a user service stops when you log out unless lingering is on. `portico up --background` prints the command to switch it on.
- `portico logs` shows why the connection stopped.

## A service stays on "starting"

Up to a minute is normal. Beyond that:

- The machine must be online. A service is given its address only after its machine confirms it.
- Another change may still be in progress. The dashboard applies changes to the firewall rule one at a time.
- The dashboard may be waiting for Cloudflare, in which case it shows a notice and keeps trying.

For a service that shows as failed, see [when a service fails](services.html#when-a-service-fails).

## A private address will not open

**You get a 403 page from Cloudflare.** The browser did not show one of your certificates.

- Is this device on the list under Devices? If not, [add it](devices.html).
- Is it a computer that is on your list of machines? That lets it serve apps, not open private addresses. It needs a certificate as well, like any other device. On that computer itself, `http://localhost:<port>` reaches the app without one.
- Did the browser ask which certificate to use? If you dismissed the question, close the browser completely and open the address again.
- Firefox keeps its own certificate list. Import the file there too.
- On an iPhone or iPad, the profile has to be installed in Settings after it is downloaded. Downloading alone is not enough.
- A certificate that was just added or a service that was just created can take up to a minute to work.

**You get an error page that mentions the tunnel or the origin** (such as 502 or 1033). The request passed the certificate check, and the machine or the app did not answer.

- Is the machine online in the dashboard?
- Is the app running on that port, on `localhost`? On the machine, try `curl -I http://localhost:<port>`.

**The app loads but behaves oddly.** Some apps need to be told their public address, or check the `Host` header. Look for a "base URL", "external URL" or "trusted proxies" setting in the app.

## An app on my phone cannot reach a private address

Most apps that are not browsers cannot show a certificate, so they are refused. Use the service in the browser, or make it public if it has a strong login of its own. A VPN route, which would cover native apps, is [not built yet](status.html#not-built-yet).

## Starting again from scratch

```sh
portico uninstall --purge-data
portico init
```

This deletes every machine, service and device. Machines must be joined again, after `portico agent forget` on each, and devices need new certificates.

## Still stuck

[Open an issue](https://github.com/blackkspydo/portico/issues) with what you ran, what you expected, and the output of `portico doctor`. Leave out anything you would not want public, such as your domain.
