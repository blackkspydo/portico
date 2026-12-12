import { CLOCK_SKEW_SECONDS, hasFreshTimestamp, hasSigningHeaders, parsePublicKey, verifySignedRequest } from "./agentauth.ts";
import type { Cloudflare } from "./cloudflare.ts";
import { bytesToBase64Url, fingerprint, randomHex, sha256Hex } from "./encoding.ts";
import { json, parseJsonObject, readBody } from "./http.ts";
import { agentSync, cleanUpServices } from "./services.ts";

/** What every machine endpoint needs to do its work. */
export interface Context {
  db: D1Database;
  /** The dashboard's hostname, which signatures are bound to. */
  host: string;
  nowMs: number;
  /** Null when setup could not give the dashboard its Cloudflare token. */
  cloudflare: Cloudflare | null;
  /** The domain services get their addresses under. Empty on installs made before services. */
  domain: string;
  /**
   * This install's random ID. Tunnels are named after it, so a tunnel carrying the name
   * is this install's and nobody else's.
   */
  installId: string;
}

const tunnelPrefix = (ctx: Context) => `portico-${ctx.installId}-`;
const tunnelName = (ctx: Context, machineId: string) => tunnelPrefix(ctx) + machineId;

/** How long a request may hold a machine's tunnel row before another may take over. */
const TUNNEL_WORK_SECONDS = 60;

export const PAIRING_CODE_TTL_SECONDS = 600;
/** Unused codes that may exist at once. Each one is a chance for a stranger to ask to join. */
const MAX_OPEN_CODES = 5;

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 symbols; no 0, 1, I or O
const CODE_LENGTH = 10; // 50 bits

const MACHINE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,62}$/;
const MACHINE_ID = /^[0-9a-f]{16}$/;

interface MachineRow {
  id: string;
  name: string;
  public_key: string;
  fingerprint: string;
  status: "pending" | "active";
  created_at: number;
  approved_at: number | null;
  last_seen_at: number | null;
}

export function newPairingCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  // 256 is a multiple of 32, so taking five bits of each byte is unbiased.
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte & 31]).join("");
}

export function normalizeCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== CODE_LENGTH) return null;
  for (const char of code) if (!CODE_ALPHABET.includes(char)) return null;
  return code;
}

const hashCode = (code: string) => sha256Hex(`portico-pairing-code-v1:${code}`);

// --- Owner endpoints. The caller has already passed the login and owner checks. ---

export async function listMachines(ctx: Context): Promise<Response> {
  return json(await machineList(ctx));
}

export async function machineList(ctx: Context) {
  // Finish deleting the tunnels of removed machines, if any are still waiting.
  const cleanupPending = await cleanUpTunnels(ctx);
  const { results } = await ctx.db
    .prepare(
      "SELECT m.id, m.name, m.fingerprint, m.status, m.created_at, m.approved_at, m.last_seen_at, t.tunnel_id " +
        "FROM machines m LEFT JOIN tunnels t ON t.machine_id = m.id AND t.state = 'ready' ORDER BY m.created_at",
    )
    .all<MachineRow & { tunnel_id: string | null }>();
  // Whether each machine's tunnel is connected is Cloudflare's to say. If it cannot be
  // asked, the list is still shown, with the connection marked unknown.
  let statuses: Map<string, string> | null = null;
  if (ctx.cloudflare && results.some((row) => row.tunnel_id)) {
    try {
      statuses = await ctx.cloudflare.tunnelStatuses(tunnelPrefix(ctx));
    } catch (error) {
      console.warn("tunnel status unavailable", String(error));
    }
  }
  const connection = (tunnelId: string | null) => {
    if (!tunnelId) return "none";
    if (!statuses) return "unknown";
    const status = statuses.get(tunnelId);
    return status === "healthy" || status === "degraded" ? "online" : "offline";
  };
  return {
    cleanupPending,
    machines: results.map((row) => ({
      connection: connection(row.tunnel_id),
      id: row.id,
      name: row.name,
      fingerprint: row.fingerprint,
      status: row.status,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      lastSeenAt: row.last_seen_at,
    })),
  };
}

export async function createPairingCode(db: D1Database, nowMs: number): Promise<Response> {
  const now = Math.floor(nowMs / 1000);
  await db.prepare("DELETE FROM pairing_codes WHERE expires_at <= ?1 OR used_at IS NOT NULL").bind(now).run();
  const code = newPairingCode();
  const expiresAt = now + PAIRING_CODE_TTL_SECONDS;
  // Only the hash is stored: reading the database does not reveal a usable code. The
  // limit is checked by the same statement that inserts, so two clicks cannot both pass it.
  const inserted = await db
    .prepare(
      "INSERT INTO pairing_codes (code_hash, created_at, expires_at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM pairing_codes) < ?4",
    )
    .bind(await hashCode(code), now, expiresAt, MAX_OPEN_CODES)
    .run();
  if (inserted.meta.changes !== 1) return json({ error: "too-many-codes" }, 429);
  return json({ code: `${code.slice(0, 5)}-${code.slice(5)}`, expiresAt }, 201);
}

export async function approveMachine(db: D1Database, id: string, nowMs: number): Promise<Response> {
  if (!MACHINE_ID.test(id)) return json({ error: "not-found" }, 404);
  const result = await db
    .prepare("UPDATE machines SET status = 'active', approved_at = ?2 WHERE id = ?1 AND status = 'pending'")
    .bind(id, Math.floor(nowMs / 1000))
    .run();
  if (result.meta.changes === 1) return json({ ok: true });
  const exists = await db.prepare("SELECT 1 AS x FROM machines WHERE id = ?1").bind(id).first();
  return exists ? json({ ok: true }) : json({ error: "not-found" }, 404);
}

export async function removeMachine(ctx: Context, id: string): Promise<Response> {
  if (!MACHINE_ID.test(id)) return json({ error: "not-found" }, 404);
  // One step takes the machine off the list and marks its tunnel for deletion. From
  // here on its signature is refused, and a tunnel request of its that is still in
  // flight can no longer finish. The tunnel row stays until Cloudflare has confirmed
  // the tunnel is gone, so a failed deletion is retried instead of forgotten.
  const [removed] = await ctx.db.batch([
    ctx.db.prepare("DELETE FROM machines WHERE id = ?1").bind(id),
    ctx.db.prepare("DELETE FROM agent_nonces WHERE machine_id = ?1").bind(id),
    ctx.db.prepare("UPDATE tunnels SET state = 'removing', op_id = NULL WHERE machine_id = ?1").bind(id),
    // Its services go with it. Their addresses are taken down by the cleanup below.
    ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE machine_id = ?1").bind(id),
    ctx.db.prepare("DELETE FROM machine_reports WHERE machine_id = ?1").bind(id),
  ]);
  if (removed!.meta.changes !== 1) return json({ error: "not-found" }, 404);
  await cleanUpServices(ctx);
  return json({ ok: true, cleanupPending: await cleanUpTunnels(ctx) });
}

/**
 * Deletes the tunnels of removed machines. Returns how many are still waiting, which is
 * what the dashboard warns the owner about.
 */
export async function cleanUpTunnels(ctx: Context): Promise<number> {
  const { results } = await ctx.db
    .prepare("SELECT machine_id, tunnel_id, started_at FROM tunnels WHERE state = 'removing'")
    .all<{ machine_id: string; tunnel_id: string | null; started_at: number }>();
  if (results.length === 0 || !ctx.cloudflare) return results.length;
  const now = Math.floor(ctx.nowMs / 1000);
  let pending = 0;
  for (const row of results) {
    try {
      if (row.tunnel_id) await ctx.cloudflare.deleteTunnel(row.tunnel_id);
      // A request that was creating a tunnel when the machine was removed may have
      // left one behind under the machine's name.
      const stray = await ctx.cloudflare.findTunnel(tunnelName(ctx, row.machine_id));
      if (stray) await ctx.cloudflare.deleteTunnel(stray);
      // Such a request may also not have reached Cloudflare yet. The record is kept
      // until any request that started before the removal must have ended, and the
      // name is looked up again then.
      if (row.started_at > now - 2 * TUNNEL_WORK_SECONDS) {
        pending++;
        continue;
      }
      await ctx.db.prepare("DELETE FROM tunnels WHERE machine_id = ?1 AND state = 'removing'").bind(row.machine_id).run();
    } catch (error) {
      console.warn("tunnel not removed yet", String(error));
      pending++;
    }
  }
  return pending;
}

// --- Agent endpoints. Reached without a login; every one authenticates by signature. ---

const unauthorized = () => json({ error: "unauthorized" }, 401);
const clockError = (nowMs: number) => json({ error: "clock", now: Math.floor(nowMs / 1000) }, 401);

export async function handleAgent(request: Request, ctx: Context): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path !== "/agent/pair" && path !== "/agent/hello" && path !== "/agent/tunnel" && path !== "/agent/sync") {
    return json({ error: "not-found" }, 404);
  }
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  // A check-in lists what the machine sees, so it may be longer than the others.
  const body = await readBody(request, path === "/agent/sync" ? 48 * 1024 : undefined);
  if (!body) return json({ error: "too-large" }, 413);
  const { db, host, nowMs } = ctx;
  if (path === "/agent/sync") return agentSync(request, body, ctx);
  if (path === "/agent/pair") return pair(request, body, db, host, nowMs);
  if (path === "/agent/hello") return hello(request, body, db, host, nowMs);
  return tunnel(request, body, ctx);
}

/**
 * An approved machine asks for its tunnel. The machine makes up the tunnel's secret and
 * keeps it; the dashboard passes it to Cloudflare once and remembers only a hash.
 *
 * Asking again with the same secret returns the same tunnel. Asking with a new one means
 * the machine lost the old secret, so the old tunnel is replaced. Machines call this
 * only when they start; routine check-ins use /agent/hello and send no secret.
 */
async function tunnel(request: Request, body: Uint8Array, ctx: Context): Promise<Response> {
  const machine = await authenticateMachine(request, body, ctx.db, ctx.host, ctx.nowMs);
  if (machine instanceof Response) return machine;
  const cf = ctx.cloudflare;
  if (!cf) return json({ error: "no-api-access" }, 503);

  const secret = parseJsonObject(body)?.tunnelSecret;
  if (typeof secret !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(secret)) return json({ error: "bad-request" }, 400);
  const secretHash = await sha256Hex(`portico-tunnel-secret-v1:${secret}`);
  const answer = (tunnelId: string, status: number) => json({ tunnelId, accountTag: cf.accountId }, status);
  const now = Math.floor(ctx.nowMs / 1000);

  let row: { tunnel_id: string | null; secret_hash: string; state: string } | null;
  try {
    row = await ctx.db.prepare("SELECT tunnel_id, secret_hash, state FROM tunnels WHERE machine_id = ?1").bind(machine.id).first();
    // The recorded tunnel is only as good as Cloudflare says: one deleted by hand has
    // to be made again, not handed out for ever.
    if (row?.state === "ready" && row.tunnel_id && row.secret_hash === secretHash && (await cf.tunnelExists(row.tunnel_id))) {
      await ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, now).run();
      return answer(row.tunnel_id, 200);
    }
  } catch (error) {
    console.warn("tunnel request failed", String(error));
    return json({ error: "cloudflare-failed" }, 502);
  }

  // Take the machine's row before touching Cloudflare. Only one request can hold it, so
  // two requests can never delete each other's work, and the row is refused once the
  // machine has been removed. A holder that died is replaced after a minute.
  const opId = randomHex(8);
  const claimed = await ctx.db
    .prepare(
      "INSERT INTO tunnels (machine_id, tunnel_id, secret_hash, state, op_id, started_at) " +
        "SELECT ?1, NULL, ?2, 'creating', ?3, ?4 WHERE EXISTS (SELECT 1 FROM machines WHERE id = ?1 AND status = 'active') " +
        "ON CONFLICT(machine_id) DO UPDATE SET secret_hash = excluded.secret_hash, state = 'creating', op_id = excluded.op_id, started_at = excluded.started_at " +
        "WHERE tunnels.state IN ('ready', 'failed') OR (tunnels.state = 'creating' AND tunnels.started_at <= ?4 - ?5)",
    )
    .bind(machine.id, secretHash, opId, now, TUNNEL_WORK_SECONDS)
    .run();
  if (claimed.meta.changes !== 1) return json({ error: "try-again" }, 409);

  const name = tunnelName(ctx, machine.id);
  // A slow request can lose the row to a newer one. It checks before every step that
  // would destroy or make something, so it cannot undo the newer request's work.
  const stillMine = async () =>
    (
      await ctx.db
        .prepare("UPDATE tunnels SET tunnel_id = NULL WHERE machine_id = ?1 AND op_id = ?2 AND state = 'creating'")
        .bind(machine.id, opId)
        .run()
    ).meta.changes === 1;
  let created: string | null = null;
  try {
    // Everything under this machine's name is its own and is replaced: the previous
    // tunnel, and anything an earlier request left half made.
    if (row?.tunnel_id) await cf.deleteTunnel(row.tunnel_id);
    if (!(await stillMine())) return json({ error: "try-again" }, 409);
    const stray = await cf.findTunnel(name);
    if (stray) {
      if (!(await stillMine())) return json({ error: "try-again" }, 409);
      await cf.deleteTunnel(stray);
    }
    if (!(await stillMine())) return json({ error: "try-again" }, 409);

    created = await cf.createTunnel(name, secret);
    // Recorded only if this request still holds the row and the machine is still
    // approved. Otherwise the tunnel just made must not survive.
    const finished = await ctx.db
      .prepare(
        "UPDATE tunnels SET tunnel_id = ?3, state = 'ready', op_id = NULL WHERE machine_id = ?1 AND op_id = ?2 AND state = 'creating' " +
          "AND EXISTS (SELECT 1 FROM machines WHERE id = ?1 AND status = 'active')",
      )
      .bind(machine.id, opId, created)
      .run();
    if (finished.meta.changes === 1) {
      await ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, now).run();
      return answer(created, 201);
    }
  } catch (error) {
    console.warn("tunnel request failed", String(error));
  }
  // Not finished. Undo what can be undone; whatever cannot is found by name next time.
  if (created) {
    try {
      await cf.deleteTunnel(created);
    } catch (error) {
      console.warn("could not delete an unfinished tunnel", String(error));
    }
  }
  try {
    await ctx.db.prepare("UPDATE tunnels SET state = 'failed', op_id = NULL WHERE machine_id = ?1 AND op_id = ?2").bind(machine.id, opId).run();
  } catch (error) {
    console.warn("could not release the tunnel row", String(error));
  }
  return json({ error: "cloudflare-failed" }, 502);
}

/**
 * A new machine asks to join. A valid code only gets it onto the list as "pending";
 * the owner still has to approve it in the dashboard after comparing fingerprints.
 */
async function pair(request: Request, body: Uint8Array, db: D1Database, host: string, nowMs: number): Promise<Response> {
  const publicKeyText = request.headers.get("x-portico-public-key");
  const publicKey = parsePublicKey(publicKeyText);
  const fields = parseJsonObject(body);
  if (!publicKey || !publicKeyText || !fields) return json({ error: "bad-request" }, 400);
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  const code = typeof fields.code === "string" ? normalizeCode(fields.code) : null;
  if (!MACHINE_NAME.test(name)) return json({ error: "bad-name" }, 400);

  // The request must be signed by the key being registered, so nobody can enrol a key
  // they do not hold, and a captured request cannot be replayed under another key.
  const verified = await verifySignedRequest(request, body, {
    purpose: "portico-pair-v1",
    host,
    subject: publicKeyText,
    publicKey,
    nowMs,
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();
  // Anything that cannot be a code is refused before it costs a database read.
  if (!code) return json({ error: "bad-code" }, 403);

  // A machine whose first answer got lost asks again. It has proved it holds the key, so
  // it is told what it already has, and no code is spent.
  const storedKey = bytesToBase64Url(publicKey);
  const existing = await db.prepare("SELECT id, name, fingerprint, status FROM machines WHERE public_key = ?1").bind(storedKey).first<MachineRow>();
  if (existing) return json({ machineId: existing.id, name: existing.name, fingerprint: existing.fingerprint, status: existing.status });

  const now = Math.floor(nowMs / 1000);
  const codeHash = await hashCode(code);
  const id = randomHex(8);
  const print = await fingerprint(publicKey);
  // One transaction: the machine is added only if the code is still good, and the code
  // is spent in the same step. Two requests racing with one code cannot both win, and a
  // failure cannot spend a code without adding a machine.
  const [inserted] = await db.batch([
    db
      .prepare(
        "INSERT OR IGNORE INTO machines (id, name, public_key, fingerprint, status, created_at) SELECT ?1, ?2, ?3, ?4, 'pending', ?5 " +
          "WHERE EXISTS (SELECT 1 FROM pairing_codes WHERE code_hash = ?6 AND used_at IS NULL AND expires_at > ?5)",
      )
      .bind(id, name, storedKey, print, now, codeHash),
    db
      .prepare("UPDATE pairing_codes SET used_at = ?2 WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND EXISTS (SELECT 1 FROM machines WHERE id = ?3)")
      .bind(codeHash, now, id),
  ]);
  if (inserted!.meta.changes !== 1) return json({ error: "bad-code" }, 403);
  return json({ machineId: id, name, fingerprint: print, status: "pending" }, 201);
}

/** A machine checks in and learns whether the owner has approved it. */
async function hello(request: Request, body: Uint8Array, db: D1Database, host: string, nowMs: number): Promise<Response> {
  const machine = await authenticateMachine(request, body, db, host, nowMs, { allowPending: true });
  if (machine instanceof Response) return machine;
  let tunnelId: string | null = null;
  if (machine.status === "active") {
    await db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, Math.floor(nowMs / 1000)).run();
    // Lets a running machine see that its tunnel is still the one on record, without
    // sending the tunnel's secret again.
    const row = await db.prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'").bind(machine.id).first<{ tunnel_id: string }>();
    tunnelId = row?.tunnel_id ?? null;
  }
  return json({ machineId: machine.id, name: machine.name, status: machine.status, tunnelId });
}

/**
 * Checks the signature and that the request was not seen before. Every signed endpoint
 * uses this. A machine the owner has not approved is refused unless the endpoint says
 * it may be let in, which only the status check does.
 */
export async function authenticateMachine(
  request: Request,
  body: Uint8Array,
  db: D1Database,
  host: string,
  nowMs: number,
  options: { allowPending?: boolean } = {},
): Promise<MachineRow | Response> {
  const id = request.headers.get("x-portico-machine") ?? "";
  // Requests that cannot be valid are turned away before they cost a database read.
  if (!MACHINE_ID.test(id) || !hasSigningHeaders(request)) return unauthorized();
  if (!hasFreshTimestamp(request, nowMs)) return clockError(nowMs);
  const machine = await db.prepare("SELECT * FROM machines WHERE id = ?1").bind(id).first<MachineRow>();
  const publicKey = machine ? parsePublicKey(machine.public_key) : null;
  if (!machine || !publicKey) return unauthorized();

  const verified = await verifySignedRequest(request, body, {
    purpose: "portico-agent-v1",
    host,
    subject: id,
    publicKey,
    nowMs,
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();

  // Remembered for longer than a timestamp stays acceptable, so a captured request is
  // refused as a repeat until it is refused as too old. Stored only after the signature
  // checked out, so strangers cannot fill the table.
  const now = Math.floor(nowMs / 1000);
  const [, remembered] = await db.batch([
    db.prepare("DELETE FROM agent_nonces WHERE expires_at <= ?1").bind(now),
    db
      .prepare("INSERT OR IGNORE INTO agent_nonces (machine_id, nonce, expires_at) VALUES (?1, ?2, ?3)")
      .bind(id, verified.signed.nonce, verified.signed.timestamp + 2 * CLOCK_SKEW_SECONDS + 1),
  ]);
  if (remembered!.meta.changes !== 1) return unauthorized();
  if (machine.status !== "active" && !options.allowPending) return json({ error: "not-approved" }, 403);
  return machine;
}
