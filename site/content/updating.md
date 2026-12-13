---
title: Update and remove
search: Update or uninstall Portico
description: Update the dashboard and the command, and remove Portico from a machine or from your Cloudflare account.
section: Guides
order: 4
---
## Update

Portico has two parts, and each updates on its own.

**The command.** On each computer that has it:

```sh
portico update
```

This downloads the newest release for that computer from Portico's GitHub releases, checks it against the checksum published with the release, and replaces the `portico` file. If a newer version is not out, it says so and changes nothing. `portico update --check` only tells you whether one is.

If `portico` is installed somewhere only an administrator may write, such as `/usr/local/bin`, run `sudo portico update`.

A background connection keeps running the old version until it is restarted. Start it again the way you first did:

```sh
portico up --background
```

`portico update` arrived in version 0.1.2. On an older version, run the [install script](getting-started.html#1-install-the-command) again instead; it replaces the file with the latest release.

**The dashboard.** The dashboard's code is inside the `portico` command, so a new command usually carries a new dashboard. On the computer that set Portico up, `portico update` takes care of it: after replacing the command it checks the dashboard, says which version it is from and which it will become, and asks before publishing. Publishing needs your Cloudflare login. Your machines, services and devices are kept, and who can open the dashboard stays the same.

If the dashboard is already current, nothing is said and there is no login. Running `portico update` when the command is already the newest still checks the dashboard, so it is the one command to run either way.

You can also do this step on its own:

```sh
portico init
```

It stops without logging in when there is nothing to update. `portico status` tells you when the dashboard is older than the command. To publish it again regardless, for example after something was changed by hand in Cloudflare, run `portico init --force`. To update the command and leave the dashboard alone, run `portico update --no-dashboard`.

Where there is no terminal to ask on, such as in a script, `portico update` replaces the command only and reminds you to run `portico init`.

## Stop using a machine

On the machine:

```sh
portico down           # stop the background connection
portico agent forget   # delete this machine's key from this computer
```

Then remove the machine in the dashboard. That deletes its tunnel and its services' addresses.

## Remove Portico

```sh
portico uninstall
```

This removes your dashboard from your Cloudflare account: the Worker, the login in front of it, and the dashboard's API token. It shows what it will do and asks first. The database, with your lists of machines, services and devices, is kept, so `portico init` brings everything back as it was.

To remove everything:

```sh
portico uninstall --purge-data
```

This also removes the addresses of your services, the rule that guards the private ones and the certificate settings it added, revokes every device's certificate, and deletes every machine's tunnel and the database. That cannot be undone. It was checked against a real account: nothing of Portico's was left in the account or on the domain.

Run it on the computer that set Portico up. The record of what was created is kept there, and that record is what tells `uninstall` what to remove.

Afterwards, on each machine, run `portico down` and `portico agent forget`, and delete the `portico` file itself. On each device, delete the Portico certificate from the keychain, certificate store or profile list it was installed in.
