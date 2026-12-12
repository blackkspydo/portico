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
| Dashboard | React + TypeScript | Machines, discovered services, toggles, share, add device |
| Worker API | Cloudflare Worker + D1 | Pairs machines, signs certificates, calls the Cloudflare API |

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

1. **Gate first, address second.** Create the firewall rule or Access rule before the DNS record. In
   testing a new firewall rule took 8 to 16 seconds to take effect.
2. **The firewall rule always checks for revoked certificates,** not only for a verified one.
3. **The agent owns its tunnel configuration.** Tunnels are created as locally managed: the machine
   invents the tunnel's secret (the dashboard stores only a hash) and a file on the machine decides
   what the tunnel serves. The dashboard can only enable services the agent discovered on that
   machine. Other devices on the home network need an opt-in in a local config file.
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
7. **OAuth is for setup and upgrade only.** Existing installs keep working if the project's OAuth client goes away.
8. **Releases are signed.** The installer verifies checksums.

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

## Not yet verified

- Onboarding on a brand-new Cloudflare account. Reports say Zero Trust needs a payment card and a
  manual setup step even on the free plan.
- Installing a certificate on iOS and Android from a browser download.
- Readable names for services on the VPN route.
- Whether an Access login page and long-lived connections behave well for Grafana and T3 Code on phones.

## Milestones

1. **One machine, one service, certificate route.**
   Done: `portico init` (login, pick domain, deploy Worker and dashboard), and pairing a machine with
   a code (`portico agent pair`, approve in the dashboard), and a tunnel per machine kept running by
   `portico agent run`. Remaining: add a service by hand, create a per-device certificate, open the
   private URL. Also: run the agent as a system service, and download `cloudflared` when it is missing.
2. **Discovery and device sharing.** Agent reports listening web ports and Docker containers. QR flow
   for adding devices. Shared certificates. Revoke and replace.
3. **Sharing with people.** Share by email with a one-time code, public link with expiry, quick
   throwaway tunnels.
4. **VPN route.** Configure enrolment, routes and split tunnelling for Cloudflare One Agent.
5. **Release.** Verify the project domain, make the OAuth client public, signed builds, `portico upgrade`.

## Existing projects to study

T3 Code's relay (control plane in front of Cloudflare Tunnel, host pairing, signed requests),
DockFlare and similar Docker-label tools, and Pangolin (self-hosted alternative without Cloudflare).
