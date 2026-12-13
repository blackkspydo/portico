---
title: Overview
description: Portico is one dashboard for reaching the web services on your own machines, privately, from anywhere. It is built on Cloudflare Tunnel and runs entirely in your own Cloudflare account.
section: Start
order: 1
wide: true
---
<div class="hero">
<h1>Private addresses for the services on your own machines</h1>
<p>Portico is one dashboard for reaching the web apps on your Raspberry Pi, home server or PC from anywhere. It is built on Cloudflare Tunnel and runs entirely in your own Cloudflare account.</p>
<div class="buttons">
<a class="button primary" href="getting-started.html">Get started</a>
<a class="button" href="how-it-works.html">How it works</a>
</div>
</div>

<div class="shot"><picture><source srcset="img/dashboard-dark.png" media="(prefers-color-scheme:dark)"><img src="img/dashboard.png" width="2560" height="1600" alt="The Portico dashboard, listing services with private and public addresses, the machines they run on, and the devices allowed to open them."></picture></div>
<p class="caption">The dashboard, shown with sample data.</p>

> **Early software.** Portico is not yet released. Machines, services, private and public addresses, and device certificates work and are tested against a real Cloudflare account. See [what is built and what is not](status.html).

## What it does

<ul class="cards">
<li><h3>Add machines with a code</h3><p>Run one command on a Raspberry Pi, PC or server and type the code the dashboard shows. Each machine gets its own Cloudflare Tunnel, which Portico keeps connected.</p></li>
<li><h3>Find what is running</h3><p>Portico lists the web apps it finds on each machine, such as Grafana on port 3000 or a Docker container that publishes a port.</p></li>
<li><h3>Private addresses</h3><p>Give an app an address such as <code>grafana.example.com</code> that only your own devices can open. Nothing on the app itself changes.</p></li>
<li><h3>Public links, with an end</h3><p>Make an app public for anyone with the link, for good or for a set time. When the time is up it turns private again by itself.</p></li>
<li><h3>Phones and laptops by QR code</h3><p>Scan a code on the new device, compare two short numbers, and approve it in the dashboard. Its key never leaves it.</p></li>
<li><h3>Yours, all of it</h3><p>You bring a Cloudflare account and a domain. Portico hosts nothing and sees none of your traffic. Cloudflare's free plan is enough.</p></li>
</ul>

## In three steps

<ol class="steps">
<li><strong>Set it up once.</strong> <code>portico init</code> logs in to Cloudflare in your browser, asks which domain to use, and puts a dashboard at <code>portico.&lt;your domain&gt;</code> that only you can open.</li>
<li><strong>Add your machines.</strong> The computer you ran setup on is added for you. On any other, run <code>portico join</code> with your dashboard's address.</li>
<li><strong>Switch services on.</strong> In the dashboard, choose "Make available" beside an app, name it, and pick private or public.</li>
</ol>

[Start with the guide](getting-started.html), or read [how it keeps a private service private](security.html).

## What you need

- A Cloudflare account with a domain on it, and Zero Trust switched on. The free plan is fine.
- A computer that runs Linux, macOS or Windows for each machine you want to reach.

There is nothing else to install: `portico` is one file, and it fetches Cloudflare's `cloudflared` for you when a machine needs it.
