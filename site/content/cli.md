---
title: Command reference
search: Command reference: every portico command and option
description: Every portico command and option, with examples. init, join, up, down, status, open, logs, doctor, update and uninstall.
section: Reference
order: 1
---
`portico` is one program. It sets Portico up in your Cloudflare account, and it is what runs on each machine. Run it with no command to see where things stand on this computer and what to type next.

```sh
portico                   # where things stand, and what to type next
portico help              # every command
portico help <command>    # one command's options, with an example
```

Options are written with two dashes and may come before or after other words: `portico join --name pi https://portico.example.com`.

## Get started

### portico init

Sets up Portico in your Cloudflare account, or updates it. It logs in to Cloudflare in your browser, lets you pick a domain, shows what it will create, and asks before changing anything.

Run it again after updating `portico` to update the dashboard. It names the version the dashboard is from and the one it will become before it logs in. When the dashboard is already up to date it says so and stops, without logging in.

| Option | What it does |
|---|---|
| `--domain <domain>` | The Cloudflare domain to use, such as `example.com`. Default: you are asked |
| `--hostname <address>` | The dashboard's address. Default: `portico.<domain>` |
| `--email <email>` | The only email allowed to open the dashboard. Default: your Cloudflare login |
| `--yes` | Do not ask before making changes, and do not offer anything afterwards |
| `--force` | Publish the dashboard again even when it is already up to date, for example to repair it |
| `--no-machine` | Do not add this computer to the list of machines |
| `--machine-name <name>` | The name for this computer in the list of machines. Default: its hostname |

### portico join

Adds this computer to a dashboard that already exists. It asks for the pairing code the dashboard shows under "Add a machine", prints a fingerprint to compare, and waits for you to approve the machine.

```sh
portico join https://portico.example.com
```

| Option | What it does |
|---|---|
| `--name <name>` | The name for this machine in the dashboard. Default: its hostname |
| `--wait <time>` | How long to wait for your approval, such as `10m`. `0` does not wait. Default: `10m` |
| `--background` | Once approved, keep this machine connected in the background without asking |
| `--download-cloudflared` | Download cloudflared without asking, if it is missing |

## Day to day

### portico up

Connects this computer so the services you switched on can be reached. On its own it runs in this window until you press Ctrl-C.

```sh
portico up --background
```

| Option | What it does |
|---|---|
| `--background` | Keep running after this window closes, and start again when the computer does |
| `--only-ports <ports>` | The only local ports this computer will ever serve, whatever the dashboard asks, such as `3000,8096`. Default: any, except [ones such as SSH and Docker's](machines.html#what-a-machine-will-serve) |
| `--no-discovery` | Do not tell the dashboard which web apps are running on this computer |
| `--cloudflared <path>` | The cloudflared program to use. Default: the one on your `PATH` or in Portico's own directory |
| `--download-cloudflared` | Download cloudflared without asking, if it is missing |
| `--check-every <time>` | How long to leave between asking the dashboard what this machine should serve. Default: `15s` |

### portico down

Stops the background connection that `portico up --background` started and removes it, so it does not start again. Your dashboard and this machine's pairing are left alone.

### portico status

One screen: the dashboard this computer set up or belongs to, whether it is an approved machine, whether it is connected in the background, and anything that needs fixing. `--json` prints the same facts for scripts.

### portico open

Opens your dashboard in the default browser and prints its address.

### portico logs

Shows the last lines of Portico's own log and of cloudflared's.

| Option | What it does |
|---|---|
| `-f`, `--follow` | Keep showing new lines until you press Ctrl-C |
| `-n <lines>` | How many of the last lines of each log to show. Default: 20 |

### portico doctor

Checks this computer for problems, and says how to fix each one. See [what it checks](troubleshooting.html#run-the-doctor).

### portico update

Replaces this `portico` with the newest release for this computer, after checking the download against the checksum published with the release. On the computer that set Portico up it then updates your dashboard as well, if that is older: it says what will change and asks first, exactly as `portico init` does, and logs in to Cloudflare only when there is something to publish. See [Update](updating.html#update).

| Option | What it does |
|---|---|
| `--check` | Only say whether a newer version exists |
| `--version <version>` | Install this version instead of the newest, such as `0.1.1` |
| `--yes` | Do not ask before replacing a `portico` that was built from source |
| `--no-dashboard` | Leave the dashboard as it is, even if it is older than the command |

## Other

### portico uninstall

Removes what `portico init` created in your Cloudflare account. The database, with your list of machines, is kept unless you pass `--purge-data`. See [Remove Portico](updating.html#remove-portico).

| Option | What it does |
|---|---|
| `--purge-data` | Also delete the database, with your list of machines, services and devices |
| `--yes` | Do not ask first |

### portico version

Prints the version, and nothing else.

### portico agent

The names the machine commands had before. They still work.

| Command | Same as |
|---|---|
| `portico agent pair --url <address>` | `portico join <address>` |
| `portico agent run` | `portico up`, always in this window |
| `portico agent status` | Asks the dashboard whether this machine is approved |
| `portico agent forget` | Deletes this machine's key and tunnel files from this computer, so it can be paired afresh. The machine stays on the dashboard's list until you remove it there |

## Options for more than one install

Most people have one Portico and never need these.

| Option | On | What it does |
|---|---|---|
| `--name <name>` | `init`, `uninstall`, `status`, `open`, `doctor` | The name of this install's Worker and database, to keep two installs apart. Default: `portico` |
| `--state <path>` | the same | The file that records this install. Default: in your config directory |
| `--identity <path>` | `join`, `up` and the other machine commands | This machine's identity file. Default: in your config directory |

Run `portico help <command>` to see exactly which of these a command takes.

## Without a browser

On a computer with no browser, such as a server you reach over SSH, give `portico init` a Cloudflare API token in place of the browser login:

```sh
export PORTICO_CF_API_TOKEN=<your token>
portico init --yes --email you@example.com
```

## Environment variables

| Variable | What it does |
|---|---|
| `PORTICO_CF_API_TOKEN` | A Cloudflare API token for `init` and `uninstall` to use in place of the browser login |
| `PORTICO_OAUTH_CLIENT_ID` | Your own Cloudflare OAuth client for the browser login. See [the login](status.html#the-browser-login) |
| `PORTICO_VERSION` | For the install script: the release to install, such as `v0.1.0` |
| `PORTICO_INSTALL_DIR` | For the install script: where to put `portico` |

## Files on your computer

Portico keeps its files under your system's config directory: `~/.config/portico` on Linux, `~/Library/Application Support/portico` on macOS, and `%AppData%\portico` on Windows.

| File | What it is |
|---|---|
| `portico.json` | A record of the install this computer set up: the account, the domain and what was created. No secrets that open your account |
| `agent/identity.json` | This machine's key. Whoever has it can act as this machine, so it is readable only by you |
| `bin/cloudflared` | The copy of cloudflared that Portico downloaded, if it did |
