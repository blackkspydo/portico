---
title: Documentation
description: How to install Portico, add machines and devices, give your apps private addresses, and how it all works underneath.
section: Start
order: 1
---
Portico is one dashboard for reaching the web apps on your own machines, privately, from anywhere. It is built on Cloudflare Tunnel and runs entirely in your own Cloudflare account.

> **Early software.** Portico is not yet released. Machines, services, private and public addresses, and device certificates work and are tested against a real Cloudflare account. See [what is built and what is not](status.html).

## Start here

<ul class="cards">
<li><h3><a href="getting-started.html">Get started</a></h3><p>Install the command, set up your dashboard, and open your first private address. About ten minutes.</p></li>
<li><h3><a href="how-it-works.html">How it works</a></h3><p>The parts, what gets created in your Cloudflare account, and the path a request takes.</p></li>
</ul>

## Guides

<ul class="cards">
<li><h3><a href="machines.html">Machines</a></h3><p>Add a computer with a pairing code, keep it connected, and limit what it will serve.</p></li>
<li><h3><a href="services.html">Services</a></h3><p>Private addresses, public links that close by themselves, and what to do when one fails.</p></li>
<li><h3><a href="devices.html">Devices</a></h3><p>Add a phone or laptop by QR code, install its certificate, and revoke it again.</p></li>
<li><h3><a href="updating.html">Update and remove</a></h3><p>Update the command and the dashboard, or take Portico out of your account.</p></li>
<li><h3><a href="troubleshooting.html">Troubleshooting</a></h3><p>What to check when a machine, a service or an address does not work.</p></li>
</ul>

## Reference

<ul class="cards">
<li><h3><a href="cli.html">Command reference</a></h3><p>Every <code>portico</code> command and option.</p></li>
<li><h3><a href="api.html">Dashboard API</a></h3><p>The HTTP API between the dashboard, the Worker and the machines.</p></li>
<li><h3><a href="security.html">Security</a></h3><p>The rules that keep a private service private, and the risks that remain.</p></li>
<li><h3><a href="status.html">Status and roadmap</a></h3><p>What works today, what has not been checked, and what is not built.</p></li>
</ul>

## What you need

- A Cloudflare account with a domain on it, and Zero Trust switched on. The free plan is fine.
- A computer that runs Linux, macOS or Windows for each machine you want to reach.

There is nothing else to install: `portico` is one file, and it fetches Cloudflare's `cloudflared` for you when a machine needs it.
