# Portico

One dashboard for reaching the web services on your own machines, privately, from anywhere. Built on
Cloudflare Tunnel, running entirely in your own Cloudflare account.

> Status: early, and not yet released. Machines, services, private and public addresses, and device
> certificates work and are tested against a real Cloudflare account. The VPN route and sharing with
> named people are not built. See [docs/PLAN.md](docs/PLAN.md).

**Website: <https://portico.blackkspydo.com>** · **Documentation: <https://portico.blackkspydo.com/docs/>**

## What it does

- **Add machines** (Raspberry Pi, PC, server) with a pairing code. Each gets its own Cloudflare
  Tunnel, which Portico keeps connected.
- **Find the web apps running on them**, such as Grafana on port 3000, and list them in the dashboard.
- **Give an app a private address**, such as `grafana.<your domain>`, that only your own devices can
  open. A device is let in by a certificate that Portico makes for it.
- **Make an app public** for anyone with the link, for good or for a set time, after which it
  closes by itself.
- **Add your phone or laptop** by scanning a QR code and approving it in the dashboard.

You bring a Cloudflare account and a domain. Portico hosts nothing and sees none of your traffic.

Not built yet: reaching services over a VPN instead of a certificate, and sharing a service with
named people by email.

## Pieces

| Piece | Built with | Runs on |
|---|---|---|
| `portico` command (setup tool and machine agent) | Go, one binary | Linux, macOS, Windows |
| Dashboard and its API | Cloudflare Worker + D1, plain HTML and TypeScript | Your Cloudflare account, at `portico.<your domain>` |

## Installing

On Linux and macOS:

```sh
curl -fsSL https://portico.blackkspydo.com/install.sh | sh
```

The script is [scripts/install.sh](scripts/install.sh), served by the documentation site. It downloads the release for your computer, checks it against the release's `checksums.txt`, and
puts one file, `portico`, in `~/.local/bin` (or `/usr/local/bin` when run as root). It never uses
sudo. Set `PORTICO_VERSION=v0.1.0` to pick a release, or `PORTICO_INSTALL_DIR` to pick the place.

On Windows, download `portico_windows_amd64.zip` from the
[releases page](https://github.com/blackkspydo/portico/releases/latest) and unpack `portico.exe`
somewhere on your `PATH`.

With Go installed, `go install github.com/blackkspydo/portico/cmd/portico@latest` builds it from
source.

## Using it

You need a Cloudflare account with a domain on it and Zero Trust switched on (free plan is fine).

**Set it up**, once, on one computer:

```sh
portico init
```

It logs in to Cloudflare in your browser, asks which domain to use, shows what it will create, and
asks before changing anything. On Cloudflare's permission page, switch on **Account API Tokens
Write** under "Sensitive scopes" before you choose Authorize: Cloudflare leaves it off, and without
it the dashboard cannot connect any machine. When it finishes, your dashboard is at
`portico.<your domain>`, behind a login only your email can pass, and the computer you ran it on is
on your list of machines (pass `--no-machine` to skip that). Run it again at any time to update.

**Add another machine.** In the dashboard choose "Add a machine", then on that machine:

```sh
portico join https://portico.<your domain>
```

It asks for the code the dashboard shows, then prints a fingerprint. Approve the machine in the
dashboard only if the same fingerprint appears there.

**Make an app reachable.** Open the dashboard. Under Services it lists the web apps it found on
your machines; choose "Make available" on one, give it a name, and pick private or public. A
private service needs at least one device first: under Devices choose "Add this device" on the
phone or laptop you are using, or "Add another device" to get a QR code for a different one, and
install the certificate file it gives you with the password shown. The address starts working
about a minute later.

A machine only ever serves apps on its own `localhost`, and refuses a few ports that should never
be shared, such as SSH and Docker's. To limit a machine to a fixed list, start it with
`portico up --only-ports 3000,8096`.

**Day to day:**

```sh
portico                   # where things stand, and what to type next
portico up                # connect this computer, in this window, until you press Ctrl-C
portico up --background   # keep it connected after the window closes and after a restart
portico down              # stop connecting in the background
portico status            # how this computer is set up and whether it is connected (--json for scripts)
portico open              # open the dashboard in your browser
portico logs              # what the background connection has been doing (-f to follow)
portico doctor            # check this computer for problems, and say how to fix each one
portico help <command>    # a command's options, with an example
```

`portico up` needs [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/),
Cloudflare's program that carries the connection. If it is not installed, Portico offers to
download it: one pinned version, from Cloudflare's GitHub releases, checked against a SHA-256
compiled into `portico` before it is ever run. In a script, pass `--download-cloudflared` to allow
that without being asked, or `--cloudflared <path>` to use your own copy.

`portico up --background` uses what the system already has: a launchd agent on macOS, a systemd
user service on Linux (a system service when run as root), and a task at log-on on Windows. It
never asks for a password. Where a step needs one, such as letting a Linux service keep running
after you log out, it prints the command for you to run.

**Remove it:**

```sh
portico uninstall                # remove the dashboard from your Cloudflare account; the database is kept
portico uninstall --purge-data   # delete the database too, with your machines, services and devices
portico agent forget             # on a machine: delete its key, so it is no longer one of your machines
```

The earlier commands `portico agent pair --url <address>`, `portico agent run` and
`portico agent status` still work.

On a computer without a browser, set `PORTICO_CF_API_TOKEN` to a Cloudflare API token and run
`portico init --yes --email you@example.com`.

The default login only works for members of the Cloudflare account that registered the project's
development OAuth client. Until a public client ships, register your own and set
`PORTICO_OAUTH_CLIENT_ID`, or use an API token.

## Building

```sh
make build    # Go only. The Worker bundle is committed, so Node.js is not needed.
make test
make worker   # Rebuild the Worker bundle after changing files under worker/. Needs Node.js and pnpm.
```

The website is built by a small Go program: the landing page is `site/landing.html`, and the
documentation is the Markdown files in `site/content`.

```sh
make docs     # Writes the site to site/_site. Open site/_site/index.html to read it.
```

## Licence

[MIT](LICENSE)
