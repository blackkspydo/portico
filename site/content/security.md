---
title: Security
search: Security model: how private services stay private
description: The rules Portico follows to keep a private service private, who you have to trust, and the risks that remain.
section: Project
order: 2
---
A tool that puts home services on the internet has to be clear about what protects them. These are the rules Portico is built to, and the risks it does not remove.

## What you are trusting

- **Cloudflare.** It terminates TLS for your addresses and can see the traffic, as it can for any site it proxies. Portico does not change that.
- **Your Cloudflare account.** Whoever controls it controls Portico. Protect it with two-factor login.
- **The `portico` command and `cloudflared`** on each machine. Portico is open source, and releases come with checksums that the installer verifies. `cloudflared` is Cloudflare's, pinned to one version and checked against a SHA-256 before it is run.
- **Not the Portico project.** It runs no servers, holds no account and sees no traffic.

## Gate first, address last

The firewall rule that guards a private service is written before anything else. Its DNS record is made only after two things have happened: the rule has had 30 seconds to take effect, and the machine has reported that its tunnel sends that address to the port you chose.

So an address never leads to an unprotected service, nor to whatever the machine served under that name before. This is why a new service spends up to a minute as "starting".

## Closed until proven protected

Every change is recorded together with a counter that says the firewall rule is behind. The rule is rewritten until it has caught up. A private service gets no address, and its machine is not told to serve it, until Cloudflare has confirmed the rule that covers it.

A public service that turns private, because you said so or because its time ran out, loses its address first and gets it back behind the rule. A failure half way through leaves a service closed, never open, and the dashboard says when a removal or a revocation is not yet confirmed.

## Certificates are listed one by one

The rule does not accept "any certificate from this authority". It lists each device's certificate by fingerprint, and checks for revoked ones.

- A certificate signed by the same Cloudflare authority for some other purpose opens nothing.
- So does one that was signed but never recorded as a device.
- Revoking a device takes it out of the rule and revokes the certificate. Either alone would shut it out.

In testing, a new device's certificate worked within seconds, and a revoked one was refused within about half a minute.

## A device proves itself twice

A new device needs a single-use code from you just to ask. You then approve it after comparing a short code that is worked out from the device's own signing request, so a request swapped along the way would show a different code.

The private key is made on the device and never leaves it. The dashboard only signs.

## Machines sign every request

Pairing uses a single-use code and an approval click. The code only puts a machine on the list as waiting; you approve it after comparing a key fingerprint shown on both sides. The code is typed at a prompt, never passed on a command line.

After that, every request a machine makes is signed with its Ed25519 key over the purpose, method, address, path, machine, time, a one-time number and the body, and replays are refused. A machine whose clock is more than five minutes out is refused too.

## The machine owns its tunnel

Tunnels are created as locally managed. The machine invents the tunnel's secret, of which the dashboard stores only a hash, and a file on the machine decides what the tunnel serves. The dashboard asks; the machine decides.

A machine only ever forwards to its own `localhost`. It never forwards to other devices on your network, and it [refuses ports such as SSH and Docker's](machines.html#what-a-machine-will-serve). A timed public service carries its end time, and the machine stops serving it then even if the dashboard cannot be reached.

## A narrow token

The dashboard runs with a Cloudflare API token of its own, limited to tunnels in the account, and to DNS, certificates and firewall rules on one domain. It cannot edit login rules, including the one in front of the dashboard itself. Only the Worker holds its value; it is not written to any file on your computer.

The broad permission you grant in the browser during `portico init` is used for setup and for updates, and handed back afterwards. An install keeps working without it.

## The dashboard's own doors

- Everything under `/` and `/api/` is behind the Cloudflare Access login for your email alone. Requests that change something must also come from the dashboard page itself.
- `/join` has no login, because a new device has none. It accepts only a single-use code, and gives out a certificate only after your approval.
- `/agent/` has no login, because machines cannot log in. Nothing there trusts a login; every request must be signed by a known machine. It is rate limited.

## Risks that remain

- **Any `localhost` port can be asked for.** By default, whoever controls your Cloudflare account can ask a machine to serve any local port outside the refused list, including a local admin page. On machines where that matters, start with `--only-ports`.
- **Remote management of a tunnel.** It is an open question whether someone holding the dashboard's token could switch a tunnel to remote management and push their own configuration to a running `cloudflared`. Cloudflare's documents do not say.
- **Every certificate opens every private service.** Per-service access is not built.
- **A shared certificate is a shared secret.** Anyone with the file and its password is in until you revoke it.
- **Public means public.** A public service has nothing in front of it but its own login, if it has one.

## Reporting a problem

If you find a security problem, please report it privately through the repository's [security advisories](https://github.com/blackkspydo/portico/security/advisories/new) and not in a public issue.
