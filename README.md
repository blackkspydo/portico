# Portico

One dashboard for reaching the web services on your own machines, privately, from anywhere. Built on
Cloudflare Tunnel, running entirely in your own Cloudflare account.

> Status: early. `portico init` works and deploys the dashboard. Adding machines and services is
> next. See [docs/PLAN.md](docs/PLAN.md).

## What it will do

- **Add machines** (Raspberry Pi, PC, server) with a pairing code.
- **Discover services** running on them, such as Grafana on port 3000.
- **Give each service a private URL** that only your own devices can open, by device certificate or by VPN.
- **Share a service** with someone else by email, or make it public for a while.

You bring a Cloudflare account and a domain. Portico hosts nothing and sees none of your traffic.

## Pieces

| Piece | Built with | Runs on |
|---|---|---|
| `portico` command (setup tool and machine agent) | Go, one binary | Linux, macOS, Windows |
| Dashboard | React + TypeScript | Your Cloudflare account, at `portico.<your domain>` |
| Control-plane API | Cloudflare Worker + D1 | Your Cloudflare account |

## Using it

You need a Cloudflare account with a domain on it and Zero Trust switched on (free plan is fine).

```sh
portico init         # log in with Cloudflare, pick a domain, deploy the dashboard
portico uninstall    # remove what init created; add --purge-data to delete the database too
```

`init` opens Cloudflare's consent page, creates a login rule limited to your email, then puts the
dashboard at `portico.<your domain>`. It can be run again to update. On a machine without a browser,
set `PORTICO_CF_API_TOKEN` to a Cloudflare API token and pass `--email`.

The default login only works for members of the Cloudflare account that registered the project's
development OAuth client. Until a public client ships, register your own and set
`PORTICO_OAUTH_CLIENT_ID`, or use an API token.

## Building

```sh
make build    # Go only. The Worker bundle is committed, so Node.js is not needed.
make test
make worker   # Rebuild the Worker bundle after changing files under worker/. Needs Node.js and pnpm.
```

## Licence

[MIT](LICENSE)
