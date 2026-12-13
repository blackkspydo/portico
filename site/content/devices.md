---
title: Devices
search: Devices: certificates for your phone and laptop
description: Add the phones and laptops that may open your private services, and take one away again.
section: Guides
order: 3
---
A device is a phone, tablet or laptop you browse from. What lets it into your private services is a certificate that Portico makes for it and that you install once. After that there is nothing to log in to: the browser shows the certificate by itself.

## Add this device

When you are using the dashboard on the device you want to add:

1. Under Devices, choose **Add this device** and give it a name.
2. The browser makes a key and the dashboard signs a certificate for it. The dashboard shows a password for the file, with a Download button under it. Downloading also copies the password, ready to paste.
3. [Install the file](#installing-the-certificate). On an iPhone or iPad there is no password to enter.

Keep the page open until you are done. The key exists only in that page: after a reload it is gone, and you add the device again.

## Add another device

For a device that is not logged in to the dashboard, such as your phone:

1. In the dashboard, choose **Add another device**. It shows a QR code and a link, good for ten minutes and for one use.
2. On the new device, scan the code or open the link, and give the device a name. It shows a short code, such as `4821-7730`.
3. The dashboard shows a request with a code of its own. **Approve it only if the two codes match.** The code is worked out from the new device's own key, so a match means the request came from the device in your hand.
4. The new device shows the file's password, a Download button and the steps. Downloading copies the password. An iPhone or iPad has no password to enter.

The new device never sees the dashboard and needs no login. The link's code sits after the `#` in the address, which browsers do not send to any server.

On an iPhone or iPad, open the link in Safari. Other browsers there cannot hand a certificate to the Settings app.

## Installing the certificate

The page that gave you the file shows these steps for your kind of device.

Where a step asks for the file's password, paste it: downloading the file copied it. It is also shown above the Download button, so read it there before the system's own window covers the page.

### iPhone and iPad

1. Tap Download, then Allow when asked about a configuration profile.
2. Open the Settings app. Tap "Profile Downloaded" near the top.
3. Tap Install and enter your device passcode. There is no other password: the profile carries the file's own.
4. Open your private services in Safari. Tap Continue when it asks which certificate to use.

### Android

1. Tap Download, then open the file from the notification or your Downloads.
2. Paste the password when asked.
3. If asked what it is for, choose "VPN and app user certificate", and keep the suggested name.
4. Open your private services in Chrome. Tap Select when it asks which certificate to use.

### Mac

1. Download the file, then open it. Keychain Access opens.
2. Choose the "login" keychain if asked, then paste the password.
3. Open your private services in Safari or Chrome. Pick the Portico certificate when asked, and allow access to the key.

Firefox keeps its own list: Settings → Privacy & Security → View Certificates → Your Certificates → Import.

### Windows

1. Download the file, then open it. The Certificate Import Wizard opens.
2. Keep "Current User", click Next twice, then paste the password.
3. Keep "Automatically select the certificate store" and finish.
4. Open your private services in Edge or Chrome and pick the Portico certificate when asked.

Firefox: Settings → Privacy & Security → View Certificates → Your Certificates → Import.

### Linux

1. Download the file.
2. Chrome: Settings → Privacy and security → Security → Manage certificates → Your certificates → Import.
3. Firefox: Settings → Privacy & Security → View Certificates → Your Certificates → Import.
4. Paste the password when asked, then open your private services and pick the Portico certificate when asked.

> **Not yet checked on a real phone.** The files follow each platform's documentation, and are accepted by OpenSSL, curl and the macOS keychain. Nobody has yet tapped through the install on a real iPhone or Android phone. If a step is wrong for you, please [open an issue](https://github.com/blackkspydo/portico/issues).

## One certificate for several devices

Adding each device on its own is the safer way: you can revoke one without touching the others. If you would rather install one file everywhere, choose **Create shared certificate**.

1. Download the file and copy it to each device, for example with AirDrop, a USB stick or your own cloud storage.
2. On each device, open the file and enter the password shown. On an iPhone or iPad, save it to Files, tap it, then install it under Settings → "Profile Downloaded".

The file is downloaded once and the dashboard keeps no copy. Anyone who gets the file and its password can open your private services, and revoking it shuts out every device that uses it at once.

## Revoke a device

Open the device in the dashboard and choose **Revoke**. Its certificate is taken out of the rule that guards your services and revoked with Cloudflare. It stops working within about a minute.

Do this when a device is lost, sold, or no longer yours.

## Limits

- Cloudflare's free plan allows 100 active certificates on a domain. Revoked ones do not count.
- One firewall rule lists every private address and every device, and its size is limited. Roughly 30 devices with 30 private services fit together. The dashboard tells you when there is no room left.
- A certificate lasts ten years unless you revoke it. The dashboard shows when each one runs out.
- Apps that are not browsers mostly cannot show a certificate, so a private address may not work inside a third-party phone app. See [what is not built](status.html#not-built-yet).
