---
title: Status and roadmap
description: What works in Portico today, what has not been checked, and what is not built.
section: Project
order: 3
---
Portico is early software, at its first releases. This page says plainly what you can rely on.

## Built and tested

These were run end to end against a real Cloudflare account on the free plan, most recently on 13 December 2026:

- **Setup and removal.** `portico init` and `portico uninstall`, with the browser login and with an API token. `uninstall --purge-data` left nothing in the account or on the domain.
- **Machines.** Pairing with a single-use code and an approval, tunnels that connect and report healthy, and a removed machine being refused at once.
- **Discovery.** Machines report the web apps they see, including Docker containers.
- **Private services.** 403 without a certificate, 200 with a device's certificate, 403 for a certificate from the same authority that is not a recorded device, and 403 again for a revoked device within seconds.
- **Public services.** Open to anyone, and turning private again on time, by the machine's own clock.
- **Devices.** Adding the current device, adding another by link with matching codes, shared certificates, and revoking.
- **The command.** Tests run on Linux and macOS, and it is built for Linux, macOS and Windows on every change.

## Not yet checked

- **A brand-new Cloudflare account.** Zero Trust is reported to need a payment card and a manual step even on the free plan.
- **Installing a certificate on a real iPhone or Android phone.** The file formats follow each platform's documentation, but nobody has tapped through it on a real phone.
- **The dashboard in a real browser behind the login.** The pages were exercised against a local stand-in for the API, and the API against Cloudflare, but not the two together.
- **Windows.** The command builds for Windows; it has not been run there.
- **The background service on real systems.** The launchd, systemd and Windows task set-up is covered by tests, not by a real restart.

## Not built yet

- **A VPN route.** Reaching services through Cloudflare's One Agent, which would cover native apps, SSH and services that are not web pages.
- **Sharing with named people.** Letting a friend in by their email address. Today the choice is private or public.
- **Per-service access.** Every device opens every private service.

## Known gaps

- Changing what a machine serves restarts its `cloudflared`, which drops that machine's open connections for a second or two.
- The database schema has no migration step yet, so a future version that changes it may need one.
- Two installs racing on a brand-new domain could overwrite each other's first firewall rule.

## The browser login

The one-click login in `portico init` uses a Cloudflare OAuth client that belongs to the project. It is public, so any Cloudflare user can authorise it, and Cloudflare has verified that it belongs to `portico.blackkspydo.com`. It has no secret: the login uses PKCE and answers on `127.0.0.1` on your own computer.

It has not yet been tried from a Cloudflare account other than the author's. If it does not work for you, there are two other ways to set up:

- Use an API token: see [setting up without a browser](cli.html#without-a-browser).
- Register an OAuth client of your own in your Cloudflare account and set `PORTICO_OAUTH_CLIENT_ID` to its id.

Either way, an install does not depend on the project's client afterwards. It is used for setup and updates only.

## Next

- Try the browser login from a second Cloudflare account.
- Check certificate installs on real phones, and the command on Windows.

## Contributing

Portico is MIT licensed. The code, the issues and this site's source are in the [repository](https://github.com/blackkspydo/portico); the site's pages are Markdown files under `site/content`.
