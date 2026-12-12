import { CloudflareError } from "./cloudflare.ts";
import { bytesToHex, randomHex, sha256, sha256Hex } from "./encoding.ts";
import { json, parseJsonObject, readBody, respond } from "./http.ts";
import { newPairingCode, normalizeCode, type Context } from "./machines.ts";
import { gateChanged, gateHasRoom, syncGate, UNSAFE_TEXT } from "./services.ts";

const HEX_ID = /^[0-9a-f]{16}$/;
const POLL_TOKEN = /^[0-9a-f]{64}$/;
/** Cloudflare's free plan allows 100 active certificates per domain. */
const MAX_DEVICES = 50;
const MAX_OPEN_INVITES = 5;
export const INVITE_TTL_SECONDS = 600;
/** Ten years. A device is taken off by revoking its certificate, not by waiting. */
const VALIDITY_DAYS = 3650;
const MAX_CSR_CHARS = 4096;

const seconds = (ctx: Context) => Math.floor(ctx.nowMs / 1000);
const hashInvite = (code: string) => sha256Hex(`portico-device-invite-v1:${code}`);
const hashPoll = (token: string) => sha256Hex(`portico-device-poll-v1:${token}`);

interface DeviceRow {
  id: string;
  name: string;
  kind: "device" | "shared";
  cert_id: string | null;
  state: "issuing" | "active" | "revoking";
  created_at: number;
  expires_at: number;
}

const deviceView = (row: Pick<DeviceRow, "id" | "name" | "kind" | "created_at" | "expires_at">) => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
});

/** A device's name is shown to the owner. It comes from the device, so it is kept short and printable. */
function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = Array.from(value.trim())
    .filter((char) => !UNSAFE_TEXT.test(char))
    .join("")
    .replace(/\s+/g, " ");
  return name.length >= 1 && Array.from(name).length <= 40 ? name : null;
}

/** Returns the bytes of a certificate request written in PEM, or null if it is not one. */
export function parseCsr(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || value.length > MAX_CSR_CHARS) return null;
  const match = /^-----BEGIN CERTIFICATE REQUEST-----\r?\n([A-Za-z0-9+/=\r\n]+)-----END CERTIFICATE REQUEST-----\s*$/.exec(value.trim());
  if (!match) return null;
  try {
    const binary = atob(match[1]!.replace(/[\r\n]/g, ""));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    // A request is one DER sequence.
    return bytes.length > 64 && bytes[0] === 0x30 ? bytes : null;
  } catch {
    return null;
  }
}

/**
 * Eight digits derived from the certificate request. The new device shows what it made;
 * the dashboard shows what arrived. If they match, the request is that device's.
 */
export async function matchCode(csr: Uint8Array): Promise<string> {
  const digest = await sha256(csr);
  const number = (((digest[0]! << 24) | (digest[1]! << 16) | (digest[2]! << 8) | digest[3]!) >>> 0) % 100_000_000;
  const digits = number.toString().padStart(8, "0");
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

const failure = (error: unknown) => {
  console.warn("device change failed", String(error));
  if (error instanceof CloudflareError && error.status === 503) return json({ error: "no-api-access" }, 503);
  return json({ error: "cloudflare-failed" }, 502);
};

export async function deviceState(ctx: Context) {
  const now = seconds(ctx);
  const [devices, requests] = await Promise.all([
    ctx.db.prepare("SELECT id, name, kind, created_at, expires_at FROM devices WHERE state = 'active' ORDER BY created_at").all<DeviceRow>(),
    ctx.db
      .prepare("SELECT id, name, match_code, created_at FROM device_requests WHERE status = 'pending' AND expires_at > ?1 ORDER BY created_at")
      .bind(now)
      .all<{ id: string; name: string; match_code: string; created_at: number }>(),
  ]);
  return {
    devices: devices.results.map(deviceView),
    deviceRequests: requests.results.map((row) => ({ id: row.id, name: row.name, matchCode: row.match_code, createdAt: row.created_at })),
  };
}

// --- Owner endpoints. The caller has already passed the login and owner checks. ---

/** The SHA-256 of a certificate written in PEM, as the firewall rule compares it. */
export async function certificateFingerprint(pem: string): Promise<string | null> {
  const match = /-----BEGIN CERTIFICATE-----([A-Za-z0-9+/=\s]+)-----END CERTIFICATE-----/.exec(pem);
  if (!match) return null;
  try {
    const binary = atob(match[1]!.replace(/\s/g, ""));
    return sha256Hex(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** A place held for longer than this belongs to a request that died half way. */
const ISSUING_STALE_SECONDS = 120;

/**
 * Signs a request and records the device. Returns null if there was no room or the
 * request was no longer waiting.
 *
 * A certificate opens a service only when the firewall rule lists its fingerprint, and
 * the rule lists only devices recorded here as active. So a certificate that was signed
 * but, through some failure, never recorded opens nothing.
 */
async function issue(ctx: Context, name: string, kind: "device" | "shared", csr: string, requestId: string | null) {
  const cf = ctx.cloudflare!;
  const db = ctx.db;
  const now = seconds(ctx);
  const id = randomHex(8);
  const waiting = "(?2 IS NULL OR EXISTS (SELECT 1 FROM device_requests WHERE id = ?2 AND status = 'pending' AND expires_at > ?3))";
  const drop = async () => {
    try {
      await db.prepare("DELETE FROM devices WHERE id = ?1 AND state = 'issuing'").bind(id).run();
    } catch (error) {
      console.warn("a held place could not be given back", String(error));
    }
  };

  // A place first, so the limit holds however many requests arrive at once.
  try {
    const held = await db
      .prepare(
        `INSERT INTO devices (id, name, kind, state, created_at, expires_at) SELECT ?1, ?4, ?5, 'issuing', ?3, 0 WHERE (SELECT COUNT(*) FROM devices) < ?6 AND ${waiting}`,
      )
      .bind(id, requestId, now, name, kind, MAX_DEVICES)
      .run();
    if (held.meta.changes !== 1) return null;
  } catch (error) {
    await drop();
    throw error;
  }
  let issued;
  try {
    issued = await cf.issueCertificate(csr, VALIDITY_DAYS);
  } catch (error) {
    await drop();
    throw error;
  }
  const print = await certificateFingerprint(issued.certificate);

  let recorded = false;
  if (print) {
    try {
      const statements = [
        db
          .prepare(`UPDATE devices SET cert_id = ?4, fingerprint = ?5, expires_at = ?6, state = 'active' WHERE id = ?1 AND state = 'issuing' AND ${waiting}`)
          .bind(id, requestId, now, issued.id, print, issued.expiresAt),
        gateChanged(ctx),
      ];
      if (requestId) {
        // The answer waits for the new device to collect it, for as long as an invite lasts.
        statements.push(
          db
            .prepare(
              "UPDATE device_requests SET status = 'approved', certificate = ?2, device_id = ?3, expires_at = ?4 " +
                "WHERE id = ?1 AND status = 'pending' AND EXISTS (SELECT 1 FROM devices WHERE id = ?3 AND state = 'active')",
            )
            .bind(requestId, issued.certificate, id, now + INVITE_TTL_SECONDS),
        );
      }
      const [written] = await db.batch(statements);
      recorded = written!.meta.changes === 1;
    } catch (error) {
      // A database error does not say whether the rows were written. Look.
      console.warn("device not recorded at first", String(error));
      try {
        const row = await db.prepare("SELECT state, cert_id FROM devices WHERE id = ?1").bind(id).first<{ state: string; cert_id: string | null }>();
        recorded = row?.state === "active" && row.cert_id === issued.id;
      } catch (again) {
        console.warn("could not look either", String(again));
      }
    }
  }
  if (!recorded) {
    // The certificate is kept on record as one to revoke, and revoked now if possible.
    // Its fingerprint is not kept, so the rule never lists it.
    try {
      await db.batch([
        db.prepare("UPDATE devices SET cert_id = ?2, fingerprint = NULL, state = 'revoking' WHERE id = ?1").bind(id, issued.id),
        db.prepare("UPDATE device_requests SET status = 'pending', certificate = NULL, device_id = NULL WHERE device_id = ?1").bind(id),
        gateChanged(ctx),
      ]);
    } catch (error) {
      console.warn("a certificate could not be put down for revoking", issued.id, String(error));
    }
    await cleanUpDevices(ctx);
    throw new CloudflareError(502, "the device's certificate could not be recorded");
  }
  // The certificate works once the rule lists it. If that fails now it is done again on
  // a timer and whenever the owner looks at the dashboard.
  try {
    await syncGate(ctx);
  } catch (error) {
    console.warn("the certificate rule does not list the new device yet", String(error));
  }
  return { device: { id, name, kind, created_at: now, expires_at: issued.expiresAt }, certificate: issued.certificate };
}

export async function createDevice(ctx: Context, body: Uint8Array): Promise<Response> {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  const fields = parseJsonObject(body);
  const name = cleanName(fields?.name);
  const kind = fields?.kind ?? "device";
  if (!fields || !name || (kind !== "device" && kind !== "shared") || !parseCsr(fields.csr)) return json({ error: "bad-request" }, 400);
  const count = await ctx.db.prepare("SELECT COUNT(*) AS n FROM devices").first<{ n: number }>();
  if (count!.n >= MAX_DEVICES || !(await gateHasRoom(ctx, null, 0))) return json({ error: "too-many-devices" }, 409);
  try {
    const made = await issue(ctx, name, kind, fields.csr as string, null);
    if (!made) return json({ error: "too-many-devices" }, 409);
    return json({ device: deviceView(made.device), certificate: made.certificate }, 201);
  } catch (error) {
    return failure(error);
  }
}

export async function revokeDevice(ctx: Context, id: string): Promise<Response> {
  if (!HEX_ID.test(id)) return json({ error: "not-found" }, 404);
  const [marked] = await ctx.db.batch([
    ctx.db.prepare("UPDATE devices SET state = 'revoking' WHERE id = ?1 AND state = 'active'").bind(id),
    gateChanged(ctx),
  ]);
  if (marked!.meta.changes !== 1) return json({ error: "not-found" }, 404);
  // Two locks, either of which shuts the device out: the rule stops listing its
  // certificate, and Cloudflare revokes it. The owner is told if neither is done yet.
  let shut = true;
  try {
    await syncGate(ctx);
  } catch (error) {
    console.warn("the certificate rule still lists a revoked device", String(error));
    shut = false;
  }
  const waiting = await cleanUpDevices(ctx);
  return json({ ok: true, pending: !shut || waiting > 0 });
}

/** Tells Cloudflare about revoked certificates. Returns how many are still waiting. */
export async function cleanUpDevices(ctx: Context): Promise<number> {
  await ctx.db.prepare("DELETE FROM devices WHERE state = 'issuing' AND created_at <= ?1").bind(seconds(ctx) - ISSUING_STALE_SECONDS).run();
  const { results } = await ctx.db.prepare("SELECT id, cert_id FROM devices WHERE state = 'revoking'").all<{ id: string; cert_id: string | null }>();
  if (results.length === 0) return 0;
  if (!ctx.cloudflare) return results.length;
  let pending = 0;
  for (const row of results) {
    try {
      if (row.cert_id) await ctx.cloudflare.revokeCertificate(row.cert_id);
      await ctx.db.prepare("DELETE FROM devices WHERE id = ?1 AND state = 'revoking'").bind(row.id).run();
    } catch (error) {
      console.warn("certificate not revoked yet", String(error));
      pending++;
    }
  }
  return pending;
}

export async function createInvite(ctx: Context): Promise<Response> {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  const now = seconds(ctx);
  await ctx.db.batch([
    ctx.db.prepare("DELETE FROM device_invites WHERE expires_at <= ?1 OR used_at IS NOT NULL").bind(now),
    ctx.db.prepare("DELETE FROM device_requests WHERE expires_at <= ?1").bind(now),
  ]);
  const code = newPairingCode();
  const expiresAt = now + INVITE_TTL_SECONDS;
  // Only the hash is stored, and the limit is checked by the statement that inserts.
  const inserted = await ctx.db
    .prepare("INSERT INTO device_invites (code_hash, created_at, expires_at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM device_invites) < ?4")
    .bind(await hashInvite(code), now, expiresAt, MAX_OPEN_INVITES)
    .run();
  if (inserted.meta.changes !== 1) return json({ error: "too-many-codes" }, 429);
  const shown = `${code.slice(0, 5)}-${code.slice(5)}`;
  // The code rides in the fragment, which browsers do not send to any server.
  return json({ code: shown, url: `https://${ctx.host}/join#${shown}`, expiresAt }, 201);
}

export async function approveRequest(ctx: Context, id: string): Promise<Response> {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  if (!HEX_ID.test(id)) return json({ error: "not-found" }, 404);
  const request = await ctx.db
    .prepare("SELECT name, csr, status FROM device_requests WHERE id = ?1 AND expires_at > ?2")
    .bind(id, seconds(ctx))
    .first<{ name: string; csr: string; status: string }>();
  if (!request) return json({ error: "not-found" }, 404);
  if (request.status === "approved") return json({ ok: true });
  if (request.status !== "pending") return json({ error: "not-found" }, 404);
  if (!(await gateHasRoom(ctx, null, 0))) return json({ error: "too-many-devices" }, 409);
  let failed: unknown = null;
  try {
    if (await issue(ctx, request.name, "device", request.csr, id)) return json({ ok: true });
  } catch (error) {
    failed = error;
  }
  // Not made by this request. A second click may have got there first; the request may
  // have been refused or run out meanwhile; or there is no room for another device.
  const again = await ctx.db
    .prepare("SELECT status FROM device_requests WHERE id = ?1 AND expires_at > ?2")
    .bind(id, seconds(ctx))
    .first<{ status: string }>();
  if (again?.status === "approved") return json({ ok: true });
  if (again?.status !== "pending") return json({ error: "not-found" }, 404);
  return failed ? failure(failed) : json({ error: "too-many-devices" }, 409);
}

export async function refuseRequest(ctx: Context, id: string): Promise<Response> {
  if (!HEX_ID.test(id)) return json({ error: "not-found" }, 404);
  const refused = await ctx.db.prepare("UPDATE device_requests SET status = 'refused' WHERE id = ?1 AND status = 'pending'").bind(id).run();
  return refused.meta.changes === 1 ? json({ ok: true }) : json({ error: "not-found" }, 404);
}

// --- The join page. Reached without a login by a device that holds an invite. ---

export interface JoinAssets {
  joinHtml: string;
  enrolJs: string;
}

export const script = (body: string) => respond(body, 200, "text/javascript; charset=utf-8");

export async function handleJoin(request: Request, ctx: Context, assets: JoinAssets): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (request.method === "GET" || request.method === "HEAD") {
    if (path === "/join" || path === "/join/") return respond(assets.joinHtml, 200, "text/html; charset=utf-8");
    if (path === "/join/enrol.js") return script(assets.enrolJs);
    return json({ error: "not-found" }, 404);
  }
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  // Only this page talks to these endpoints. Another site cannot send JSON here from a
  // visitor's browser without a preflight, which is never approved.
  if (request.headers.get("origin") !== `https://${ctx.host}` || (request.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase() !== "application/json") {
    return json({ error: "forbidden" }, 403);
  }
  const body = await readBody(request);
  if (!body) return json({ error: "too-large" }, 413);
  const fields = parseJsonObject(body);
  if (!fields) return json({ error: "bad-request" }, 400);
  if (path === "/join/requests") return joinRequest(ctx, fields);
  const poll = /^\/join\/requests\/([0-9a-f]{16})\/poll$/.exec(path);
  if (poll) return joinPoll(ctx, poll[1]!, fields);
  return json({ error: "not-found" }, 404);
}

async function joinRequest(ctx: Context, fields: Record<string, unknown>): Promise<Response> {
  const name = cleanName(fields.name);
  const csr = parseCsr(fields.csr);
  if (!name || !csr) return json({ error: "bad-request" }, 400);
  // Anything that cannot be a code is refused before it costs a database read.
  const code = typeof fields.code === "string" ? normalizeCode(fields.code) : null;
  if (!code) return json({ error: "bad-code" }, 403);

  const now = seconds(ctx);
  const codeHash = await hashInvite(code);
  // A guessed code costs one read, not a write.
  const open = await ctx.db.prepare("SELECT 1 AS found FROM device_invites WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2").bind(codeHash, now).first();
  if (!open) return json({ error: "bad-code" }, 403);
  const id = randomHex(8);
  const pollToken = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const shown = await matchCode(csr);
  // One transaction: the request exists only if the code was still good, and the code
  // is spent in the same step.
  const [inserted] = await ctx.db.batch([
    ctx.db
      .prepare(
        "INSERT INTO device_requests (id, name, csr, match_code, poll_hash, status, created_at, expires_at) SELECT ?1, ?2, ?3, ?4, ?5, 'pending', ?6, ?7 " +
          "WHERE EXISTS (SELECT 1 FROM device_invites WHERE code_hash = ?8 AND used_at IS NULL AND expires_at > ?6)",
      )
      .bind(id, name, (fields.csr as string).trim(), shown, await hashPoll(pollToken), now, now + INVITE_TTL_SECONDS, codeHash),
    ctx.db
      .prepare("UPDATE device_invites SET used_at = ?2 WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND EXISTS (SELECT 1 FROM device_requests WHERE id = ?3)")
      .bind(codeHash, now, id),
  ]);
  if (inserted!.meta.changes !== 1) return json({ error: "bad-code" }, 403);
  return json({ id, pollToken, matchCode: shown }, 201);
}

async function joinPoll(ctx: Context, id: string, fields: Record<string, unknown>): Promise<Response> {
  if (typeof fields.pollToken !== "string" || !POLL_TOKEN.test(fields.pollToken)) return json({ error: "not-found" }, 404);
  const row = await ctx.db
    .prepare(
      "SELECT r.status, r.certificate, (SELECT COUNT(*) FROM devices d WHERE d.id = r.device_id AND d.state = 'active') AS live " +
        "FROM device_requests r WHERE r.id = ?1 AND r.poll_hash = ?2 AND r.expires_at > ?3",
    )
    .bind(id, await hashPoll(fields.pollToken), seconds(ctx))
    .first<{ status: string; certificate: string | null; live: number }>();
  if (!row) return json({ error: "not-found" }, 404);
  if (row.status === "refused") return json({ status: "refused" });
  if (row.status !== "approved" || !row.certificate) return json({ status: "pending" });
  // A device revoked since is told nothing more, not even what services exist.
  if (row.live !== 1) return json({ status: "refused" });
  const { results } = await ctx.db
    // Only services that have their address: a link that does not work yet helps nobody.
    .prepare("SELECT name, hostname FROM services WHERE state = 'active' AND dns_record_id IS NOT NULL ORDER BY name")
    .all<{ name: string; hostname: string }>();
  return json({
    status: "approved",
    certificate: row.certificate,
    services: results.map((service) => ({ name: service.name, url: `https://${service.hostname}` })),
  });
}
