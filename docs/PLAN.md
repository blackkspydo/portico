# Portico plan

## Problem

Cloudflare Tunnel is a good way to reach services on home machines without opening router ports or
running a VPN. Setting it up is spread across three areas of Cloudflare (tunnels, DNS, access rules),
is mostly done by command line, and has nothing that ties machines and services together.

Portico is one dashboard that does all of it: add machines, discover their services, give each a
private URL, and share one when needed.

## Constraints

- **Bring your own Cloudflare account.** Everything runs in the user's account. The project hosts nothing.
- **One "Connect Cloudflare" button** for setup, with no manual work in Cloudflare's dashboard where avoidable.
- **Works on Cloudflare's free plan.**
- **No runtime dependencies** for users: one Go binary, no Node.js.
- **Open source.**

## Architecture

```
Devices you browse from          User's Cloudflare account              Machines that serve things
-----------------------          --------------------------             --------------------------
Browser + certificate   ──────►  Firewall rule (certificate check) ─┐
Cloudflare One Agent    ──────►  Gateway (VPN route)               ─┼─► Tunnel ◄── cloudflared ◄── agent
Browser + login         ──────►  Access (login page)               ─┘                    │
                                                                                          ▼
                                 Dashboard + Worker API + D1  ◄──── signed requests ──  services on
                                 (portico.<domain>, behind Access)                      localhost ports
```

### What we build

| Piece | Built with | Job |
|---|---|---|
| `portico` binary | Go | Setup tool on the user's computer; agent on each machine |
| Dashboard | Two plain HTML pages, no framework | Machines, discovered services, private or public, add device |
| Worker API | Cloudflare Worker + D1 | Pairs machines, signs certificates, calls the Cloudflare API |
| Enrolment script | TypeScript in the browser | Makes a device's key and packs its certificate into an installable file |

`docs/API.md` is the contract between the pages and the Worker.

The dashboard and Worker are compiled at release time and embedded in the Go binary. Setup uploads them
through Cloudflare's API, so users never need Node.js or `wrangler`.

### What Cloudflare provides

Tunnel and `cloudflared` (data path), the managed certificate authority and firewall rules (certificate
route), Cloudflare One Agent and Gateway (VPN route), and Access (login page).

## Access routes

A private URL is reachable only from the owner's devices, by one of two routes. Each service can enable
either or both. On the free plan the two routes cannot share one hostname, so a service has one address
per route.

| Route | Client needs | Good for | Limits |
|---|---|---|---|
| Device certificate | A certificate installed once | Browsers and scripts, works alongside a company VPN | Most third-party native apps cannot present a certificate |
| VPN | Cloudflare One Agent | Native apps, SSH, non-web services | Uses the phone's single VPN slot; can clash with a company VPN |

The login page stays for three cases: the dashboard itself, enrolling the first device, and sharing a
service with another person by email.

### Certificates

- **Per device (default).** An enrolled device shows a QR code; the new device opens it, generates its
  own key, and the first device approves a matching short code. The private key never leaves the new device.
- **Shared (optional).** One password-protected file the user copies to several devices. Downloaded
  once, never stored by the dashboard. A "Replace" action issues a new one and revokes the old.
- In the first version every certificate opens every certificate-gated service.
- The free plan allows 100 active certificates per domain. Revoked ones do not count.

## Security rules

1. **Gate first, address last.** The firewall rule is written before anything else. The DNS record
   is made only after the rule has had 30 seconds to take effect (it took 8 to 16 in testing) and
   after the machine has reported that its tunnel sends that hostname to the port the owner chose.
   So an address never leads to an unprotected service, nor to whatever the machine served under
   that name before.
2. **The firewall rule lists each device's certificate by fingerprint** and checks for revoked
   ones. A certificate signed by the same Cloudflare authority for another purpose opens nothing,
   and neither does one that was signed but never recorded. Revoking a device removes it from the
   rule and revokes the certificate; either alone shuts it out. The rule is kept first in the
   domain's list. Its size (4,096 characters) limits how many addresses and devices fit together:
   roughly 30 devices with 30 private-capable services.
3. **The agent owns its tunnel configuration.** Tunnels are created as locally managed: the machine
   invents the tunnel's secret (the dashboard stores only a hash) and a file on the machine decides
   what the tunnel serves. The dashboard asks; the agent decides. It only ever forwards to its own
   `localhost`, never to its own tunnel's status port, and `--only-ports` narrows that to a fixed
   list. It never forwards to other devices on the home network. A timed public service carries its
   end time, and the machine stops serving it then even if the dashboard cannot be reached.
   Accepted risk: by default any localhost port can be asked for, so whoever controls the owner's
   Cloudflare account can expose a local admin page. `--only-ports` is the answer for machines
   where that matters.
   Open question: whether someone holding the dashboard's token could switch a tunnel to remote
   management and push their own configuration to a running `cloudflared`. Cloudflare's documents
   do not say.
4. **Pairing uses a single-use code and an approval click.** The code only puts a machine on the
   list as pending; the owner approves it after comparing a key fingerprint shown on both sides. The
   code is typed at a prompt, never passed on a command line.
5. **Agent requests are signed** with the machine's Ed25519 key over purpose, method, hostname, path,
   machine, timestamp, nonce and body, with replay protection. `/agent/` is the only path exempt from
   the login, and nothing there trusts a login.
6. **The Worker's Cloudflare API token is narrow.** Tunnels for the account; DNS, certificates and
   firewall rules for one domain. It cannot edit login rules, including the one in front of the
   dashboard. Only the Worker holds its value.
7. **A private service is closed until proven protected.** Every change is written to the database
   together with a counter that says the rule is behind; the rule is rewritten until it has caught
   up, on every look at the dashboard and on a timer. A private service gets no address, and its
   machine is not told to serve it, until Cloudflare has confirmed the firewall rule that covers
   it. A public service turned private (by the owner or by its time running out) loses its address
   first and gets it back behind the rule. A failure half way leaves a service closed, never open,
   and the dashboard says when a removal or revocation is not yet confirmed.
8. **A new device proves itself twice.** It needs a single-use code from the owner to ask, and the
   owner approves after comparing a code derived from the device's own certificate request.
9. **OAuth is for setup and upgrade only.** Existing installs keep working if the project's OAuth client goes away.
10. **Releases are signed.** The installer verifies checksums.

## Verified by test (December 2026, free-plan domain)

- The OAuth scope list covers tunnels, DNS, Access, certificates, firewall rules, Workers, D1 and API tokens.
- A private OAuth client with no secret and a `http://127.0.0.1` redirect can be registered.
- Certificates are enforced on tunnel hostnames: no certificate and self-made certificates are blocked.
- A certificate can be issued from a signing request generated locally (`POST /zones/{id}/client_certificates`).
- A revoked certificate was refused about 24 seconds after revocation.

- `portico init` and `uninstall` run end to end with an API token: database, login rule, Worker,
  address, and clean removal. Unauthenticated requests are redirected to the login page.
- The browser login works end to end: consent, deploy with the requested permissions (DNS write
  is not needed to attach the dashboard address), and handing the permission back.
- Pairing runs end to end on Cloudflare: the login exemption covers `/agent/` only, a code works
  once, and a machine is refused as soon as it is removed.
- The browser login can create the dashboard's own API token, as long as the login itself holds
  every permission the token gets. One-click setup therefore needs no pasted token.
- Tunnels run end to end: the dashboard creates a locally managed tunnel with the machine's secret,
  `cloudflared` connects with a credentials file the agent writes, and Cloudflare reports it healthy.
- A deleted tunnel is cut off by Cloudflare at once, but `cloudflared` does not notice and keeps
  running. The agent therefore asks the dashboard every few minutes and stops when it was removed.
- A rate limiting rule on `/agent/` can be created on the free plan (20 requests per 10 seconds).
- Services run end to end: the agent discovers local web apps and reports them; a private service
  answers 403 without a certificate and 200 with a device certificate; a self-made certificate is
  refused; a revoked device is refused about 24 seconds later; a public service opens to anyone
  and turns private again when its time is up; removing a service removes its address.
- A device certificate made by the enrolment script (2048-bit RSA key, PKCS#12 with Triple DES)
  is accepted by OpenSSL, by curl, and by macOS's keychain importer.
- A new device can join through the page that needs no login: single-use code, matching code on
  both sides, certificate only after the owner approves.
- `portico uninstall --purge-data` removes service addresses, the private rule, the certificate
  hostnames it added, and revokes the device certificates.
- Cloudflare's database can report an error for a write that succeeded. Code that issues a
  certificate or creates a service treats a failed write as "unknown" and cleans up both ways.

Checked again on 13 December 2026 against the final build, on a throwaway install that was removed afterwards:

- A private service answers 403 without a certificate and 200 with a device's certificate; a
  certificate signed by the same Cloudflare authority but not recorded as a device gets 403; a
  hostname written in capitals does not get around the rule.
- A new device's certificate works within seconds, and a revoked one is shut out within seconds.
- A service made public for 90 seconds was open, then closed on time by its machine's check-in with
  no timer involved, and came back as private.
- `uninstall --purge-data` removed the address, the rule, the certificate, the tunnel and the
  database, leaving nothing in the account or the domain.
- Changing what a machine serves restarts `cloudflared`, which interrupts its services for a few
  seconds.

## Not yet verified

- Onboarding on a brand-new Cloudflare account. Reports say Zero Trust needs a payment card and a
  manual setup step even on the free plan.
- Installing a certificate on iOS and Android from a browser download. The file formats follow
  each platform's documentation (a configuration profile on iOS, PKCS#12 on Android), and nobody
  has yet tapped through it on a real phone.
- The dashboard's pages in a real browser behind the login. They were exercised against a local
  stand-in for the API, and the API was exercised against Cloudflare, but not both together.
- Readable names for services on the VPN route.
- Whether an Access login page and long-lived connections behave well for Grafana and T3 Code on phones.

## Milestones

1. **One machine, one service, certificate route.** Done.
2. **Discovery and device sharing.** Done: the agent reports listening web apps and Docker
   containers, new devices join by QR code or link, shared certificates, revoke.
3. **Sharing with people.** Done: a public link, optionally for a set time. Not done: sharing with
   named people by email. That needs a Cloudflare login rule per service, and the dashboard's token
   is deliberately not allowed to edit login rules (rule 6); it wants its own design.
4. **VPN route.** Not started. Configure enrolment, routes and split tunnelling for Cloudflare One Agent.
5. **Release.** Build and release tooling is in the repository. Still to do by the owner: verify
   the project domain with Cloudflare, make the OAuth client public, and tag a release.

## Known gaps

- Changing what a machine serves restarts its `cloudflared`, which drops open connections for a
  second or two. `cloudflared` does not reread its configuration.
- The schema is applied with `CREATE TABLE IF NOT EXISTS`. Adding a column to an existing table
  will need a migration step that does not exist yet.
- Every certificate opens every private service. Per-service access is not built.
- The first firewall rule list of a domain is created with an unconditional write; two installs
  racing on a brand-new domain could overwrite each other's first rule.

## Existing projects to study

T3 Code's relay (control plane in front of Cloudflare Tunnel, host pairing, signed requests),
DockFlare and similar Docker-label tools, and Pangolin (self-hosted alternative without Cloudflare).
