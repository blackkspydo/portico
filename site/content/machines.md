---
title: Machines
search: Machines: connect a home server or Raspberry Pi
description: Add a machine to Portico, keep it connected, and decide which of its ports may be served.
section: Guides
order: 1
---
A machine is a computer whose web apps you want to reach: a Raspberry Pi, a home server, a desktop. Each one runs the `portico` command, which keeps a Cloudflare Tunnel of its own connected.

## Add a machine

The computer you ran `portico init` on is added for you. For any other:

1. In the dashboard, under Machines, choose **Add a machine**. It shows a pairing code, good for ten minutes and for one use.
2. On the machine, [install `portico`](getting-started.html#1-install-the-command) and run:

   ```sh
   portico join https://portico.example.com
   ```

3. Type the pairing code when asked. The command prints a fingerprint, such as `a1b2-c3d4-e5f6-a7b8`.
4. The machine appears in the dashboard as waiting. **Approve it only if the dashboard shows the same fingerprint.** That is what proves the machine on the list is the one in front of you.
5. Back on the machine, `portico join` notices the approval and offers to keep the machine connected.

The code is typed at a prompt and never passed on the command line, so it does not end up in your shell history.

Useful options: `--name` sets the name shown in the dashboard (the default is the computer's hostname), and `--background` connects in the background as soon as the machine is approved, without asking.

## Keep it connected

```sh
portico up                # in this window, until you press Ctrl-C
portico up --background   # after the window closes, and after a restart
portico down              # stop connecting in the background
```

`portico up --background` uses what the system already has:

| System | What it sets up |
|---|---|
| macOS | A launchd agent for your user |
| Linux | A systemd user service, or a system service when run as root |
| Windows | A task that starts when you log on |

It never asks for a password. Where a step needs one, such as letting a Linux user service keep running after you log out, it prints the command for you to run.

`portico status` shows whether this computer is connected, and `portico logs` shows what the background connection has been doing.

## cloudflared

`portico up` needs [cloudflared](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/), Cloudflare's program that carries the connection. Portico starts it, watches it and restarts it.

If it is not installed, Portico offers to download it: one pinned version, from Cloudflare's GitHub releases, checked against a SHA-256 that is compiled into `portico` before the download is ever run. In a script, pass `--download-cloudflared` to allow that without being asked, or `--cloudflared <path>` to use your own copy.

## What a machine will serve

A machine decides for itself what it serves. The dashboard asks; the machine checks the request against its own rules:

- It only ever forwards to its own `localhost`. It never forwards to other devices on your home network.
- It refuses a few ports that should never be shared this way, whatever the dashboard asks: SSH (22), printing (631), Docker's API (2375, 2376), Kubernetes (6443, 10250) and browser and Node.js debugging ports (9222, 9229).
- A service the machine refuses shows in the dashboard as failed, with the reason "the machine refuses that port".

To limit a machine to a fixed list of ports:

```sh
portico up --only-ports 3000,8096
```

This is worth doing on a machine that has admin pages on `localhost` you would never want reachable, because by default any other local port can be asked for by whoever controls your Cloudflare account.

## Discovery

While it is connected, a machine tells the dashboard which web apps it sees listening: the port, whether it speaks HTTP or HTTPS, the page's title, and the container's name when Docker published the port. That list is what appears under Services as "found". Nothing is reachable until you choose **Make available**.

To stop a machine reporting what it runs, start it with `portico up --no-discovery`. You can still add a service by typing its port in the dashboard.

## Remove a machine

In the dashboard, open the machine and choose **Remove**. Its services and their addresses go with it, its tunnel is deleted, and the machine is refused from then on. The `portico` command on it notices within a few minutes and stops.

To use that computer with Portico again, clear its old key first and then join again:

```sh
portico agent forget
```
