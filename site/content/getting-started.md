---
title: Get started
description: Install Portico, set up your dashboard, and open your first service from another device.
section: Start
order: 2
---
From nothing to a private address for one of your apps. It takes about ten minutes, most of it waiting for Cloudflare.

## Before you begin

You need:

- **A Cloudflare account with a domain on it.** Services get addresses under that domain, such as `grafana.example.com`.
- **Zero Trust switched on** in that account. The free plan is enough. Cloudflare may ask for a payment card to switch it on, even for the free plan.
- **A computer to run the first setup on.** It becomes your first machine unless you say otherwise.

## 1. Install the command

On Linux and macOS:

```sh
curl -fsSL https://portico.blackkspydo.com/install.sh | sh
```

That downloads the release for your computer, checks it against the release's `checksums.txt`, and puts one file, `portico`, in `~/.local/bin` (or `/usr/local/bin` when run as root). It never uses sudo.

On Windows, download `portico_windows_amd64.zip` from the [releases page](https://github.com/blackkspydo/portico/releases/latest) and unpack `portico.exe` somewhere on your `PATH`.

With Go installed, you can build it from source instead:

```sh
go install github.com/blackkspydo/portico/cmd/portico@latest
```

To pick a release or a place, set `PORTICO_VERSION=v0.1.0` or `PORTICO_INSTALL_DIR=/some/dir` before the install command.

## 2. Set up your dashboard

```sh
portico init
```

This opens Cloudflare in your browser and asks for permission.

> **The browser login is not open to everyone yet.** Until the project's Cloudflare login is made public, it only works for members of the account that registered it. Everyone else sets up [with an API token](cli.html#without-a-browser), which does the same job. [Why](status.html#the-browser-login).

> **Switch on "Account API Tokens Write".** On Cloudflare's permission page it is listed under "Sensitive scopes", and Cloudflare leaves it off. Switch it on before you choose Authorize. Without it the dashboard cannot connect any machine. Portico uses it once, to make the [narrow token](security.html#a-narrow-token) the dashboard itself runs with.

Back in the terminal, Portico asks which domain to use, shows what it will create, and asks before changing anything:

- a dashboard at `portico.<your domain>`: a Worker with a small database
- a login in front of it that only your email can pass
- a limited API token for the dashboard itself
- this computer on your list of machines

Nothing that is already in your account is changed, and [`portico uninstall`](updating.html#remove-portico) takes all of it away again.

On a computer without a browser, see [setting up with an API token](cli.html#without-a-browser).

## 3. Connect this computer

When setup finishes it offers to keep this computer connected. You can also do that yourself at any time:

```sh
portico up --background
```

If Cloudflare's `cloudflared` program is not installed, Portico offers to download it. [More about that](machines.html#cloudflared).

## 4. Open the dashboard

```sh
portico open
```

Log in with your email. You should see this computer under Machines, and under Services the web apps Portico found on it.

## 5. Add the device you are holding

A private address only opens on devices you have added, so add one first. Under Devices choose **Add this device**, give it a name, and install the certificate file it downloads, using the password shown. The dashboard lists the steps for your kind of device; they are also in [Devices](devices.html#installing-the-certificate).

## 6. Make an app available

Under Services, choose **Make available** beside an app. Give it a name, which becomes the first part of its address, and keep **Private**. About a minute later the address works on the device you added, and on no other.

## Where next

- [Add another machine](machines.html)
- [Add your phone with a QR code](devices.html#add-another-device)
- [Share something with a public link](services.html#public-services)
- [Check a computer for problems](troubleshooting.html)
