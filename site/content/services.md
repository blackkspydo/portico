---
title: Services
search: Services: private addresses and public links
description: Give an app on one of your machines a private address, or a public link that closes by itself.
section: Guides
order: 2
---
A service is one web app on one machine, with an address under your domain. Every service is either private, for your own devices only, or public, for anyone with the link.

## Make an app available

Under Services the dashboard lists the web apps it found on your machines. Choose **Make available** beside one. It asks two things before anything is created:

- **Service name.** One to forty lowercase letters, digits and hyphens. It becomes the first part of the address: `grafana` gives `grafana.example.com`. The dashboard suggests the name the machine found; change it to whatever you like. A service cannot be renamed later, so to change its address you remove it and add it again.
- **Access.** Private or public.

If the app is not on the list, choose **Add by port** and say which machine and which port. The app has to be listening on that machine's `localhost`.

A new service shows as **starting** for up to a minute, then **live**. The wait is deliberate: the address is created only after the machine has confirmed it serves that port and, for a private service, after the rule that protects it has had time to take effect. See [gate first, address last](security.html#gate-first-address-last).

## Private services

A private service opens only on [devices you have added](devices.html). A browser without one of your certificates gets a 403 from Cloudflare and never reaches your machine.

You need at least one device before you can make a private service; otherwise nobody could open it, and the dashboard says so.

Every device opens every private service. Choosing which device may open which service is not built.

## Public services

A public service opens for anyone who has the link. There is no login in front of it, so only make something public that is safe to show, or that has a login of its own.

When you make a service public you choose how long for:

- **Until you change it**, or
- **A set time**, such as one hour or one day. When the time is up the service turns private again by itself. The machine carries the end time, so it stops serving on time even if it cannot reach the dashboard.

## Change or remove a service

Open the service in the dashboard and choose **Make private**, **Make public** or **Remove service**.

- Turning a public service **private** closes it first. It loses its address, and gets it back about a minute later, behind the certificate check.
- **Removing** a service removes its address, and the machine stops serving it.

If Cloudflare cannot be told about a change straight away, the dashboard shows a notice and keeps trying. Until the change is confirmed a service stays closed, never open.

Changing what a machine serves restarts its `cloudflared`, which interrupts that machine's other services for a few seconds.

## When a service fails

| The dashboard says | What it means | What to do |
|---|---|---|
| Nothing is listening on that port | The machine could not find the app on its `localhost` | Start the app, or check the port number |
| The machine refuses that port | The port is on the machine's [never-share list](machines.html#what-a-machine-will-serve), or outside its `--only-ports` | Pick another port, or change `--only-ports` on the machine |
| That address is already in use | Another DNS record on your domain has the name | Choose a different name, or delete the other record in Cloudflare |
| Cloudflare could not be changed | A call to Cloudflare failed | Try again shortly; if it persists, run `portico init` again |

If a service is live but will not open, see [Troubleshooting](troubleshooting.html#a-private-address-will-not-open).
