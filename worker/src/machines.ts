import { CLOCK_SKEW_SECONDS, hasFreshTimestamp, hasSigningHeaders, parsePublicKey, verifySignedRequest } from "./agentauth.ts";
import { bytesToBase64Url, fingerprint, randomHex, sha256Hex } from "./encoding.ts";
import { json, parseJsonObject, readBody } from "./http.ts";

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

export async function listMachines(db: D1Database): Promise<Response> {
  const { results } = await db
    .prepare("SELECT id, name, fingerprint, status, created_at, approved_at, last_seen_at FROM machines ORDER BY created_at")
    .all<MachineRow>();
  return json({
    machines: results.map((row) => ({
      id: row.id,
      name: row.name,
      fingerprint: row.fingerprint,
      status: row.status,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      lastSeenAt: row.last_seen_at,
    })),
  });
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

export async function removeMachine(db: D1Database, id: string): Promise<Response> {
  if (!MACHINE_ID.test(id)) return json({ error: "not-found" }, 404);
  const [removed] = await db.batch([
    db.prepare("DELETE FROM machines WHERE id = ?1").bind(id),
    db.prepare("DELETE FROM agent_nonces WHERE machine_id = ?1").bind(id),
  ]);
  return removed!.meta.changes === 1 ? json({ ok: true }) : json({ error: "not-found" }, 404);
}

// --- Agent endpoints. Reached without a login; every one authenticates by signature. ---

const unauthorized = () => json({ error: "unauthorized" }, 401);
const clockError = (nowMs: number) => json({ error: "clock", now: Math.floor(nowMs / 1000) }, 401);

export async function handleAgent(request: Request, db: D1Database, host: string, nowMs: number): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path !== "/agent/pair" && path !== "/agent/hello") return json({ error: "not-found" }, 404);
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  const body = await readBody(request);
  if (!body) return json({ error: "too-large" }, 413);
  return path === "/agent/pair" ? pair(request, body, db, host, nowMs) : hello(request, body, db, host, nowMs);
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
  if (machine.status === "active") {
    await db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, Math.floor(nowMs / 1000)).run();
  }
  return json({ machineId: machine.id, name: machine.name, status: machine.status });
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
