---
title: How it works
search: How Portico works with Cloudflare Tunnel and mTLS
description: The parts of Portico, what it creates in your Cloudflare account, and the path a request takes to reach your app.
section: Project
order: 1
---
Portico adds no servers of its own. It arranges parts that Cloudflare already provides, in your account, and gives you one place to see and change them.

To watch the traffic move, see the [animated architecture page](../architecture.html).

## The parts

| Part | Built with | Runs on |
|---|---|---|
| The `portico` command: setup tool and machine agent | Go, one file | Your computers: Linux, macOS, Windows |
| The dashboard and its API | A Cloudflare Worker with a D1 database, plain HTML and TypeScript | Your Cloudflare account, at `portico.<your domain>` |
| The enrolment script | TypeScript, in the browser | The device being added |

The dashboard is compiled ahead of time and carried inside the `portico` command. Setup uploads it through Cloudflare's API, so you never need Node.js or Cloudflare's `wrangler`.

Cloudflare provides the rest: tunnels and `cloudflared` carry the traffic, its certificate authority and firewall rules guard the private addresses, and its Access login guards the dashboard.

```text
Devices you browse from          Your Cloudflare account                Machines that serve things
-----------------------          -----------------------                --------------------------
Browser + certificate   ──────►  Firewall rule (certificate check) ─┐
                                                                    ├─► Tunnel ◄── cloudflared ◄── portico
Browser + login         ──────►  Access (login page)               ─┘                    │
                                                                                         ▼
                                 Dashboard + Worker API + D1  ◄──── signed requests ──  apps on
                                 (portico.<domain>, behind Access)                      localhost ports
```

## What setup creates

`portico init` shows this list and asks before making any of it:

- **A Worker and a D1 database**, both named `portico`. The Worker serves the dashboard and its API; the database holds your lists of machines, services and devices.
- **The dashboard's address**, `portico.<your domain>`.
- **A login** (a Cloudflare Access application) in front of that address, which only your email can pass. Two paths are exempt, because the things that use them cannot log in: `/agent/`, where machines call in with signed requests, and `/join`, the page a new device opens.
- **A rate limit** on the machine path, so strangers cannot hammer it.
- **An API token for the dashboard itself**, limited to tunnels in the account, and to DNS, certificates and firewall rules on your one domain.

As you use the dashboard, it creates in turn:

- **A tunnel for each machine**, when the machine is approved.
- **A DNS record for each service**, pointing its address at its machine's tunnel.
- **One firewall rule** that lists every private address and every device's certificate.
- **A certificate for each device**, signed by your domain's own Cloudflare certificate authority.

Nothing that was already in your account is changed, and [`portico uninstall --purge-data`](updating.html#remove-portico) removes all of it.

## The path of a request

When you open `https://grafana.example.com` on your phone:

1. DNS sends the request to Cloudflare, as for any site on your domain.
2. Your browser shows its Portico certificate during the TLS handshake.
3. Cloudflare's firewall rule checks the address. For a private one, it lets the request through only if the certificate is one of yours and has not been revoked. Anything else gets a 403.
4. Cloudflare passes the request down the machine's tunnel to `cloudflared`.
5. `cloudflared` forwards it to `localhost:3000` on that machine, where Grafana answers.

Your traffic goes from your device to Cloudflare to your machine. It never passes through anything run by the Portico project, because there is no such thing.

## How a machine stays in step

Every fifteen seconds a connected machine sends the dashboard a signed report: which web apps it sees, and which addresses it is serving and where they lead. The answer is the list of services it should serve.

Between reports the machine looks at which ports are listening every five seconds. That costs almost nothing, and it only sends a request to a port it has not seen before. When an app starts or stops, it reports at once instead of waiting its turn, so a new app shows in the dashboard within about ten seconds. Once a minute it asks every app again, in case a page's title changed.

The machine then decides for itself. It writes its own tunnel configuration, [refuses what its rules forbid](machines.html#what-a-machine-will-serve), and reports back. The dashboard creates a service's address only after the machine has reported that it serves that address from the port you chose.

The same check-in is how a machine learns that it has been removed, and stops.

## How a device gets its certificate

1. The device's browser makes a key pair. The private key stays in that page.
2. It sends a signing request to the dashboard: directly if you are logged in on that device, or through the `/join` page with a single-use code from you.
3. After you approve, the Worker has Cloudflare's certificate authority for your domain sign the request, records the certificate's fingerprint, and adds it to the firewall rule.
4. The browser packs the key and the certificate into one password-protected file for you to install: a PKCS#12 file, which on iPhone and iPad is wrapped in a configuration profile. The profile carries the password, so Settings does not ask for it. Elsewhere the page shows the password and copies it when you download.

The dashboard never has a device's private key. For the security reasoning behind each of these steps, see [Security](security.html).
