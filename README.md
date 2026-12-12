# Portico

One dashboard for reaching the web services on your own machines, privately, from anywhere. Built on
Cloudflare Tunnel, running entirely in your own Cloudflare account.

> Status: planning. Nothing here works yet. See [docs/PLAN.md](docs/PLAN.md).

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
| Dashboard | React + TypeScript | Your Cloudflare account, at `home.<your domain>` |
| Control-plane API | Cloudflare Worker + D1 | Your Cloudflare account |

## Building

```sh
go build -o bin/portico ./cmd/portico
```

## Licence

[MIT](LICENSE)
