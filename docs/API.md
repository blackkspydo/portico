# Dashboard API

What the dashboard page and the Worker agree on. The Worker serves three kinds of path:

| Path | Who | Protection |
|---|---|---|
| `/`, `/api/*`, `/assets/*` | The owner, in a browser | Cloudflare Access login, owner's email only |
| `/join`, `/join/*` | A new device being added | None at the edge. A single-use code from the owner, then the owner's approval. `POST`s must come from the page itself (`Origin` is checked) with `content-type: application/json` |
| `/agent/*` | Machines running `portico agent` | Signed requests (see `internal/agent`) |

All bodies are JSON. Errors are `{ "error": "<code>" }` with a 4xx or 5xx status. Times are Unix
seconds. Every `POST` and `DELETE` under `/api/` must send the header `x-portico-request: 1`
(the Worker also checks `Origin`).

## Pages and assets

- `GET /` the dashboard (`worker/src/dashboard.html`).
- `GET /join` the page a new device opens from a QR code or link (`worker/src/join.html`). The code
  is in the URL fragment (`/join#ABCDE-FGHJK`), which browsers never send to a server.
- `GET /assets/enrol.js` a script that defines `window.PorticoEnrol`, below. Behind the login, so
  only the dashboard can load it from here.
- `GET /join/enrol.js` the same script for the join page, which has no login. `join.html` must load
  it from this path; `/assets/enrol.js` would send a signed-out device to the login page.

## `GET /api/state`

Everything the dashboard shows, in one call. The page polls it (every 5 seconds is fine).

```jsonc
{
  "me": { "email": "you@example.com" },
  "version": "0.3.0",
  "now": 1765503600,                   // the server's clock (Unix seconds). Use it, not the browser's, for countdowns.
  "hostname": "portico.example.com",   // the dashboard's own address
  "domain": "example.com",             // services get <name>.<domain>
  "apiReady": true,                    // false: setup could not give the dashboard its Cloudflare token.
                                       // Nothing below can be changed until `portico init` is run again.
  "cleanupPending": 0,                 // tunnels of removed machines still waiting to be deleted
  "changesPending": false,             // true while something removed, revoked or made private is not yet
                                       // confirmed by Cloudflare. The dashboard keeps trying; show a notice.
  "machines": [
    {
      "id": "315f044b9daf0cde",
      "name": "living-room-pi",
      "fingerprint": "a1b2-c3d4-e5f6-a7b8",
      "status": "active",              // "pending": paired with a code, waiting for the owner's approval
      "connection": "online",          // "online" | "offline" | "none" (never started) | "unknown"
      "createdAt": 1765500000, "approvedAt": 1765500100, "lastSeenAt": 1765503600,
      "agentVersion": "0.3.0",         // null until the machine first reports
      "found": [                       // what the agent sees listening on the machine; [] until it reports
        { "port": 3000, "scheme": "http", "name": "grafana", "title": "Grafana", "source": "port" },
        { "port": 8096, "scheme": "http", "name": "jellyfin", "title": "Jellyfin", "source": "docker" }
      ]
    }
  ],
  "services": [
    {
      "id": "9f8e7d6c5b4a3210",
      "machineId": "315f044b9daf0cde",
      "name": "grafana",               // also the first label of the address
      "hostname": "grafana.example.com",
      "url": "https://grafana.example.com",
      "port": 3000, "scheme": "http",  // where it listens on the machine (always localhost)
      "access": "private",             // "private": only devices holding a certificate. "public": anyone with the link
      "publicUntil": null,             // when a public service turns private again by itself; null = until changed
      "state": "live",                 // "starting": being set up. The address is made only after the machine
                                       // confirms it serves this port and, for a private service, the certificate
                                       // rule has had 30 seconds to take effect. Expect up to a minute, also
                                       // after switching a public service to private (it is closed meanwhile).
                                       // "live": the machine is serving it   "failed": see "problem"
      "problem": null,                 // short code when failed or refused: "port-closed", "not-allowed" (the machine refuses that port),
                                       // "name-taken" (another DNS record has the address), "cloudflare-failed"
      "createdAt": 1765501000
    }
  ],
  "devices": [                         // certificates that open private services
    { "id": "c0ffee0123456789", "name": "My iPhone", "kind": "device",   // or "shared"
      "createdAt": 1765502000, "expiresAt": 1923182000 }
  ],
  "deviceRequests": [                  // new devices waiting for approval (from /join)
    { "id": "0123456789abcdef", "name": "Work laptop", "matchCode": "4821-7730", "createdAt": 1765503000 }
  ]
}
```

## Machines

- `POST /api/pairing-codes` → `201 { "code": "ABCDE-FGHJK", "expiresAt": 1765500600 }`.
  For `portico agent pair` on another machine. Errors: `429 too-many-codes`.
- `POST /api/machines/{id}/approve` → `{ "ok": true }`
- `DELETE /api/machines/{id}` → `{ "ok": true, "cleanupPending": 0 }`. Also removes its services.

## Services

- `POST /api/services` with `{ "machineId", "name", "port", "scheme": "http" | "https", "access": "private" | "public", "publicHours": 24 }`
  → `201` and the service object. `publicHours` is optional and only read when `access` is `public`.
  `name` is 1 to 40 of `a-z`, `0-9` and `-`, not starting or ending with `-`.
  Errors: `400 bad-request`, `404 not-found` (machine), `409 name-taken` (a service or a DNS record
  already uses that address), `409 machine-not-ready` (not approved), `409 too-many-services`, `409 try-again` (another change is
  still being applied; retry shortly), `409 no-devices` (private asked
  for, but no certificate exists yet: nobody could open it), `503 no-api-access`, `502 cloudflare-failed`.
- `POST /api/services/{id}/access` with `{ "access": "private" | "public", "publicHours": 24 }` → the service object.
- `DELETE /api/services/{id}` → `{ "ok": true, "pending": false }`. `pending: true` means Cloudflare
  could not be told yet: the machine stops serving it, but its address is not confirmed gone.

## Devices

A device is a certificate. The private key is made in the browser of the device that will use it
and never leaves it; the Worker only signs.

- `POST /api/devices` with `{ "name", "kind": "device" | "shared", "csr": "-----BEGIN CERTIFICATE REQUEST-----…" }`
  → `201 { "device": { …as in state… }, "certificate": "-----BEGIN CERTIFICATE-----…" }`.
  Used by "add this device" (the owner is logged in on it) and by "shared certificate".
  Errors: `400 bad-request`, `409 too-many-devices` (also when the firewall rule that lists every
  private address and every device has no room left), `503 no-api-access`, `502 cloudflare-failed`.
  A new certificate starts working once the firewall rule lists it, normally within seconds.
- `DELETE /api/devices/{id}` → `{ "ok": true, "pending": false }`. Takes the certificate out of the
  firewall rule and revokes it. Cloudflare takes up to a minute to stop accepting it. `pending: true`
  means Cloudflare could not be told yet.
- `POST /api/device-invites` → `201 { "code": "ABCDE-FGHJK", "url": "https://portico.example.com/join#ABCDE-FGHJK", "expiresAt": … }`.
  Single use, 10 minutes. Shown as a QR code and a link.
- `POST /api/device-requests/{id}/approve` → `{ "ok": true }`. The owner compares `matchCode` with the
  one on the new device's screen first.
- `DELETE /api/device-requests/{id}` → `{ "ok": true }` (refuse).

## The join page (no login)

- `POST /join/requests` with `{ "code": "ABCDE-FGHJK", "name": "Work laptop", "csr": "…" }`
  → `201 { "id", "pollToken", "matchCode": "4821-7730" }`. Errors: `400 bad-request`, `403 bad-code`
  (wrong, used or expired), `429 too-many`.
- `POST /join/requests/{id}/poll` with `{ "pollToken" }` →
  `{ "status": "pending" }`, `{ "status": "refused" }`, or
  `{ "status": "approved", "certificate": "…", "services": [ { "name", "url" } ] }`.
  A request expires 10 minutes after it is made, and an approved one 10 minutes after the approval
  (`404 not-found`). Until then the approved answer can be collected again.

## `window.PorticoEnrol` (from `/assets/enrol.js` or `/join/enrol.js`)

```ts
interface PorticoEnrol {
  /** "ios" | "android" | "mac" | "windows" | "linux" | "other", from the browser. */
  platform(): string;
  /** A sensible default name for this device, e.g. "iPhone" or "Mac (Chrome)". */
  suggestName(): string;
  /** Makes a key in this browser and a signing request for it. Takes a second or two. */
  /** `shared: true` always gives a plain .p12 with steps for copying it to several devices. */
  begin(name: string, options?: { shared?: boolean }): Promise<PendingDevice>;
  /** An SVG string of a QR code for the text. */
  qrSvg(text: string): string;
}
interface PendingDevice {
  csr: string;         // send as "csr"
  matchCode: string;   // "4821-7730"; equals the matchCode the Worker reports for this request
  /** Turns the signed certificate into a file to install. The key exists only in this page:
   *  after a reload it is gone and the device must be added again. */
  finish(certificate: string): Promise<InstallFile>;
}
interface InstallFile {
  blob: Blob;
  filename: string;     // "portico-my-iphone.mobileconfig" on iOS, "….p12" elsewhere
  password: string;     // asked for when the file is opened; show it until the user is done
  steps: string[];      // plain-language install steps for this platform, in order
}
```

## Agent

- `POST /agent/pair`, `POST /agent/hello`, `POST /agent/tunnel`: see `internal/agent/client.go`.
- `POST /agent/sync` with `{ "agentVersion", "found": [ { "port", "scheme", "name", "title", "source" } ], "serving": [ { "hostname", "ok": true, "problem": null, "port", "scheme" } ] }`
  → `{ "tunnelId", "services": [ { "hostname", "port", "scheme", "until"? } ] }`. The machine reports what it
  sees and what it serves, and gets what it should serve. It only ever forwards to its own localhost.
  `port` and `scheme` in `serving` say where the machine's tunnel sends that hostname; a service gets
  its address only once they match what the owner chose. `until` (Unix seconds) is when a public
  service stops being public; the machine stops serving it then by itself.
