import { certificateRuleExpression, CloudflareError, MAX_RULE_EXPRESSION } from "./cloudflare.ts";
import { cleanUpDevices, deviceState } from "./devices.ts";
import { randomHex } from "./encoding.ts";
import { json, parseJsonObject } from "./http.ts";
import { authenticateMachine, machineList, type Context } from "./machines.ts";

const SERVICE_NAME = /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/;
const HEX_ID = /^[0-9a-f]{16}$/;
const MAX_SERVICES = 60;
/** A request works on one address for at most this long before another may take over. */
const DNS_CLAIM_SECONDS = 60;
/** A new certificate rule took up to 16 seconds to take effect when measured. */
const GATE_SETTLE_SECONDS = 30;
const LOCK_STALE_SECONDS = 90;
const MAX_PUBLIC_HOURS = 24 * 90;
const MAX_FOUND = 40;
const PROBLEMS = new Set(["port-closed", "not-allowed"]);
/** Control characters, and the ones that reorder text on screen so a name can pose as another. */
export const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/;

interface ServiceRow {
  id: string;
  machine_id: string;
  name: string;
  hostname: string;
  port: number;
  scheme: "http" | "https";
  access: "private" | "public";
  public_until: number | null;
  gated: number;
  serve_after: number;
  state: "active" | "removing";
  dns_record_id: string | null;
  dns_tunnel_id: string | null;
  agent_ok: number | null;
  agent_problem: string | null;
  agent_port: number | null;
  agent_scheme: string | null;
  dns_problem: string | null;
  created_at: number;
}

const seconds = (ctx: Context) => Math.floor(ctx.nowMs / 1000);
const ruleRef = (ctx: Context) => `portico_${ctx.installId}_private`;
const dnsComment = (ctx: Context) => `portico:${ctx.installId}`;

function view(row: ServiceRow, now: number) {
  let state = "starting";
  let problem: string | null = null;
  // Not called live while it is being closed or opened: only once its address exists
  // and, for a private one, the certificate rule has had time to take effect.
  const ready = row.dns_record_id && (row.access === "public" || (row.gated === 1 && row.serve_after <= now));
  // The machine refusing or lacking the port is worth showing even before the address exists.
  if (!ready && row.agent_ok === 0 && row.agent_port === null) {
    state = "failed";
    problem = row.agent_problem ?? "port-closed";
  }
  // The address could not be made: say so instead of "starting" for ever.
  if (!ready && !row.dns_record_id && row.dns_problem) {
    state = "failed";
    problem = row.dns_problem;
  }
  if (ready && row.agent_ok === 1) state = "live";
  if (ready && row.agent_ok === 0) {
    state = "failed";
    problem = row.agent_problem ?? "port-closed";
  }
  return {
    id: row.id,
    machineId: row.machine_id,
    name: row.name,
    hostname: row.hostname,
    url: `https://${row.hostname}`,
    port: row.port,
    scheme: row.scheme,
    access: row.access,
    publicUntil: row.public_until,
    state,
    problem,
    createdAt: row.created_at,
  };
}

class Busy extends Error {}

const failure = (error: unknown) => {
  console.warn("service change failed", String(error));
  if (error instanceof Busy) return json({ error: "try-again" }, 409);
  if (error instanceof CloudflareError && error.status === 503) return json({ error: "no-api-access" }, 503);
  return json({ error: "cloudflare-failed" }, 502);
};

/**
 * Runs work that rewrites a setting shared by the whole domain, one holder at a time.
 * Without this, two changes at once could each write a list that lacks the other's entry.
 */
async function withLock<T>(ctx: Context, name: string, work: (opId: string, stillSafe: () => void) => Promise<T>): Promise<T> {
  const opId = randomHex(8);
  let held = false;
  let takenAt = 0;
  for (let attempt = 0; attempt < 24 && !held; attempt++) {
    const now = Math.floor(Date.now() / 1000);
    const taken = await ctx.db
      .prepare(
        "INSERT INTO locks (name, op_id, taken_at) VALUES (?1, ?2, ?3) " +
          "ON CONFLICT(name) DO UPDATE SET op_id = excluded.op_id, taken_at = excluded.taken_at WHERE locks.taken_at <= ?3 - ?4",
      )
      .bind(name, opId, now, LOCK_STALE_SECONDS)
      .run();
    held = taken.meta.changes === 1;
    takenAt = Date.now();
    if (!held) await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!held) throw new Busy("another change is still in progress");
  try {
    // Called before each change at Cloudflare. A request that has held its turn for so
    // long that another may soon take over stops, rather than write something stale
    // over the newer work. The margin is longer than any one call can take.
    return await work(opId, () => {
      if (Date.now() - takenAt > (LOCK_STALE_SECONDS - 25) * 1000) throw new Busy("this change took too long and was stopped");
    });
  } finally {
    try {
      await ctx.db.prepare("DELETE FROM locks WHERE name = ?1 AND op_id = ?2").bind(name, opId).run();
    } catch (error) {
      console.warn("a lock was not released; it runs out by itself", String(error));
    }
  }
}

/**
 * Says that the certificate rule no longer matches the database. Put in the same
 * transaction as the change itself, so the two cannot come apart; the rule is rewritten
 * until the number it was written for catches up with this one.
 */
export const gateChanged = (ctx: Context) =>
  ctx.db.prepare(
    "INSERT INTO portico_meta (key, value) VALUES ('gate_want', '1') ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)",
  );

async function gateBehind(ctx: Context): Promise<boolean> {
  const row = await ctx.db
    .prepare(
      "SELECT COALESCE((SELECT value FROM portico_meta WHERE key = 'gate_want'), '0') != COALESCE((SELECT value FROM portico_meta WHERE key = 'gate_done'), '0') AS behind, " +
        "(SELECT COUNT(*) FROM services WHERE state = 'active' AND access = 'private' AND gated = 0) AS waiting",
    )
    .first<{ behind: number; waiting: number }>();
  return !!row && (row.behind === 1 || row.waiting > 0);
}

/** What the rule must hold: every private hostname and every device's certificate. */
async function gateContents(ctx: Context) {
  const [services, devices] = await Promise.all([
    ctx.db
      .prepare("SELECT id, hostname, access, state, dns_record_id, gated FROM services")
      .all<Pick<ServiceRow, "id" | "hostname" | "access" | "state" | "dns_record_id" | "gated">>(),
    ctx.db.prepare("SELECT fingerprint FROM devices WHERE state = 'active' AND fingerprint IS NOT NULL").all<{ fingerprint: string }>(),
  ]);
  // A service being removed stays protected until its address is known to be gone
  // (which, on a row being removed, is what gated = 1 records).
  const covered = services.results.filter((row) => row.access === "private" && (row.state === "active" || row.dns_record_id || row.gated === 0));
  return {
    all: services.results,
    covered,
    hosts: covered.map((row) => row.hostname).sort(),
    fingerprints: devices.results.map((row) => row.fingerprint).sort(),
  };
}

/** Whether the rule would still fit Cloudflare's size limit with this much more in it. */
export async function gateHasRoom(ctx: Context, extraHost: string | null, extraDevices: number): Promise<boolean> {
  const { hosts, fingerprints } = await gateContents(ctx);
  const more = Array.from({ length: extraDevices }, () => "0".repeat(64));
  const all = extraHost && !hosts.includes(extraHost) ? [...hosts, extraHost] : hosts;
  // Room is kept for one more device, so a full rule never stops the owner adding a phone.
  return certificateRuleExpression(all.length ? all : ["x"], [...fingerprints, ...more, "0".repeat(64)]).length <= MAX_RULE_EXPRESSION;
}

/**
 * Makes Cloudflare match the database: exactly the private services are behind the
 * certificate rule, and exactly the devices' certificates pass it. A failure leaves the
 * rule marked as behind, so it is retried; nothing is served as private until its
 * hostname is known to be in the rule.
 */
export async function syncGate(ctx: Context): Promise<void> {
  const cf = ctx.cloudflare;
  if (!cf) throw new CloudflareError(503, "no Cloudflare access");
  const started = Date.now();
  await withLock(ctx, "gate", async (opId, stillSafe) => {
    const want = await ctx.db.prepare("SELECT value FROM portico_meta WHERE key = 'gate_want'").first<{ value: string }>();
    const { all, covered, hosts, fingerprints } = await gateContents(ctx);
    // The rule first: a hostname in the rule that browsers are not yet asked for a
    // certificate on is closed to everyone, which is the safe way to be half done.
    stillSafe();
    await cf.setCertificateRule(ruleRef(ctx), hosts, fingerprints);
    const ours = new Set(all.map((row) => row.hostname));
    const current = await cf.getCertificateHosts();
    stillSafe();
    // Hostnames the owner set up for something else are kept as they are.
    const wanted = [...new Set([...current.filter((hostname) => !ours.has(hostname)), ...hosts])].sort();
    if (wanted.join("\n") !== [...current].sort().join("\n")) await cf.setCertificateHosts(wanted);
    // Only now may these services be served, and a little later get an address. Every
    // write is refused if this request lost its turn meanwhile: whoever took over has
    // written a newer rule, and what this one wrote no longer counts.
    const held = "EXISTS (SELECT 1 FROM locks WHERE name = 'gate' AND op_id = ?1)";
    const settled = seconds(ctx) + Math.ceil((Date.now() - started) / 1000) + GATE_SETTLE_SECONDS;
    await ctx.db.batch([
      ...covered.map((row) =>
        ctx.db
          .prepare(`UPDATE services SET gated = 1, serve_after = ?3 WHERE id = ?2 AND state = 'active' AND access = 'private' AND gated = 0 AND ${held}`)
          .bind(opId, row.id, settled),
      ),
      ctx.db
        .prepare(`INSERT INTO portico_meta (key, value) SELECT 'gate_done', ?2 WHERE ${held} ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
        .bind(opId, want?.value ?? "0"),
    ]);
  });
}

/**
 * Takes away the address of every private service whose protection is not confirmed. A
 * service that was public and is private again is closed this way first, and gets its
 * address back once the certificate rule covers it.
 */
async function closeUnprotected(ctx: Context): Promise<void> {
  const cf = ctx.cloudflare;
  const { results } = await ctx.db
    .prepare("SELECT id, hostname, dns_record_id FROM services WHERE state = 'active' AND access = 'private' AND gated = 0 AND dns_record_id IS NOT NULL")
    .all<Pick<ServiceRow, "id" | "hostname" | "dns_record_id">>();
  if (results.length === 0) return;
  if (!cf) throw new CloudflareError(503, "no Cloudflare access");
  for (const row of results) {
    await cf.dnsDelete(row.dns_record_id!);
    await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL WHERE id = ?1 AND dns_record_id = ?2").bind(row.id, row.dns_record_id).run();
  }
}

/**
 * Gives a machine's services their addresses, pointing at the machine's current tunnel.
 * An address is made only when the machine itself says that hostname leads to the port
 * the owner chose: a machine still routing the hostname to something older gets none.
 */
async function ensureDns(ctx: Context, machineId: string): Promise<void> {
  const cf = ctx.cloudflare;
  if (!cf) return;
  const now = seconds(ctx);
  const tunnel = await ctx.db
    .prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'")
    .bind(machineId)
    .first<{ tunnel_id: string }>();
  if (!tunnel?.tunnel_id) return;
  const eligible =
    "state = 'active' AND agent_port = port AND agent_scheme = scheme " +
    "AND ((access = 'public' AND (public_until IS NULL OR public_until > ?2)) OR (access = 'private' AND gated = 1 AND serve_after <= ?2))";
  const { results } = await ctx.db
    .prepare(
      `SELECT id, hostname, dns_record_id FROM services WHERE machine_id = ?1 AND ${eligible} ` +
        "AND (dns_record_id IS NULL OR dns_tunnel_id IS NOT ?3) AND (dns_claim_at IS NULL OR dns_claim_at <= ?2 - ?4)",
    )
    .bind(machineId, now, tunnel.tunnel_id, DNS_CLAIM_SECONDS)
    .all<Pick<ServiceRow, "id" | "hostname" | "dns_record_id">>();
  for (const row of results) {
    // Only one request works on an address at a time. The claim runs out by itself, so
    // one that died half way does not block the address for good; and it stays after a
    // failure, so a Cloudflare that is down is not asked again on every check-in.
    const claimed = await ctx.db
      .prepare("UPDATE services SET dns_claim_at = ?2 WHERE id = ?1 AND state = 'active' AND (dns_claim_at IS NULL OR dns_claim_at <= ?2 - ?3)")
      .bind(row.id, now, DNS_CLAIM_SECONDS)
      .run();
    if (claimed.meta.changes !== 1) continue;
    try {
      let recordId = row.dns_record_id;
      if (!recordId) {
        // An earlier attempt may have made the record without learning its ID.
        const existing = await cf.dnsFind(row.hostname);
        const ours = existing.find((record) => record.type === "CNAME" && record.comment === dnsComment(ctx));
        if (existing.length > 0 && !ours) {
          console.warn("address belongs to something else", row.hostname);
          await ctx.db.prepare("UPDATE services SET dns_problem = 'name-taken' WHERE id = ?1").bind(row.id).run();
          continue;
        }
        recordId = ours?.id ?? null;
      }
      if (recordId) await cf.dnsRetarget(recordId, tunnel.tunnel_id);
      else recordId = await cf.dnsCreate(row.hostname, tunnel.tunnel_id, dnsComment(ctx));
      const kept = await ctx.db
        .prepare(`UPDATE services SET dns_record_id = ?3, dns_tunnel_id = ?4, dns_claim_at = NULL, dns_problem = NULL WHERE id = ?1 AND ${eligible}`)
        .bind(row.id, now, recordId, tunnel.tunnel_id)
        .run();
      // Removed or closed while the record was being made: take the record away again.
      if (kept.meta.changes !== 1) {
        await cf.dnsDelete(recordId);
        await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL WHERE id = ?1 AND dns_record_id IS ?2").bind(row.id, recordId).run();
      }
    } catch (error) {
      console.warn("address not set yet", row.hostname, String(error));
      try {
        await ctx.db.prepare("UPDATE services SET dns_problem = 'cloudflare-failed' WHERE id = ?1 AND dns_record_id IS NULL").bind(row.id).run();
      } catch {
        // Only a note for the owner; the next try writes it.
      }
    }
  }
}

// --- Owner endpoints. The caller has already passed the login and owner checks. ---

function publicUntil(fields: Record<string, unknown>, now: number): number | null | undefined {
  if (fields.publicHours === undefined || fields.publicHours === null) return null;
  const hours = fields.publicHours;
  if (typeof hours !== "number" || !Number.isFinite(hours) || hours <= 0 || hours > MAX_PUBLIC_HOURS) return undefined;
  return now + Math.round(hours * 3600);
}

export async function createService(ctx: Context, body: Uint8Array): Promise<Response> {
  const cf = ctx.cloudflare;
  if (!cf || !ctx.domain) return json({ error: "no-api-access" }, 503);
  const fields = parseJsonObject(body);
  const now = seconds(ctx);
  const name = typeof fields?.name === "string" ? fields.name : "";
  const port = fields?.port;
  const scheme = fields?.scheme ?? "http";
  const access = fields?.access;
  const until = access === "public" && fields ? publicUntil(fields, now) : null;
  if (
    !fields ||
    typeof fields.machineId !== "string" ||
    !SERVICE_NAME.test(name) ||
    typeof port !== "number" ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535 ||
    (scheme !== "http" && scheme !== "https") ||
    (access !== "private" && access !== "public") ||
    until === undefined
  ) {
    return json({ error: "bad-request" }, 400);
  }
  const machineId = fields.machineId;
  const hostname = `${name}.${ctx.domain}`;
  if (hostname.length > 253) return json({ error: "bad-request" }, 400);
  // The dashboard's own address is behind a login, not a certificate. It is never a service.
  if (hostname === ctx.host) return json({ error: "name-taken" }, 409);

  const machine = HEX_ID.test(machineId)
    ? await ctx.db.prepare("SELECT status FROM machines WHERE id = ?1").bind(machineId).first<{ status: string }>()
    : null;
  if (!machine) return json({ error: "not-found" }, 404);
  if (machine.status !== "active") return json({ error: "machine-not-ready" }, 409);
  const counts = await ctx.db
    .prepare(
      "SELECT (SELECT COUNT(*) FROM devices WHERE state = 'active') AS devices, (SELECT COUNT(*) FROM services) AS services, " +
        "(SELECT COUNT(*) FROM services WHERE name = ?1) AS same",
    )
    .bind(name)
    .first<{ devices: number; services: number; same: number }>();
  if (counts!.same > 0) return json({ error: "name-taken" }, 409);
  if (counts!.services >= MAX_SERVICES) return json({ error: "too-many-services" }, 409);
  // A private service nobody holds a certificate for could not be opened by anyone.
  if (access === "private" && counts!.devices === 0) return json({ error: "no-devices" }, 409);
  // It may be made private later, so it must fit the rule either way.
  if (!(await gateHasRoom(ctx, hostname, 0))) return json({ error: "too-many-services" }, 409);

  try {
    // An address that already means something in this domain is never taken over.
    if ((await cf.dnsFind(hostname)).length > 0) return json({ error: "name-taken" }, 409);
  } catch (error) {
    return failure(error);
  }

  const id = randomHex(8);
  try {
    const [inserted] = await ctx.db.batch([
      ctx.db
        .prepare(
          "INSERT OR IGNORE INTO services (id, machine_id, name, hostname, port, scheme, access, public_until, serve_after, state, created_at) " +
            "SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'active', ?9 WHERE EXISTS (SELECT 1 FROM machines WHERE id = ?2 AND status = 'active') " +
            "AND (SELECT COUNT(*) FROM services) < ?10",
        )
        .bind(id, machineId, name, hostname, port, scheme, access, until, now, MAX_SERVICES),
      gateChanged(ctx),
    ]);
    if (inserted!.meta.changes !== 1) return json({ error: "name-taken" }, 409);
  } catch (error) {
    // A database error does not say whether the row was written. If it was, it must not
    // stay: the owner is told this failed.
    try {
      await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1").bind(id).run();
      await cleanUpServices(ctx);
    } catch (again) {
      console.warn("could not undo a service", String(again));
    }
    return failure(error);
  }

  try {
    // The certificate rule comes first. The address is made later, when the machine has
    // said it serves this port under this name; until then the service shows as starting.
    if (access === "private") await syncGate(ctx);
  } catch (error) {
    // Undo: the owner is told it failed, so nothing of it may stay behind.
    await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1").bind(id).run();
    await cleanUpServices(ctx);
    return failure(error);
  }
  const row = await ctx.db.prepare("SELECT * FROM services WHERE id = ?1").bind(id).first<ServiceRow>();
  return row ? json(view(row, now), 201) : json({ error: "not-found" }, 404);
}

export async function setServiceAccess(ctx: Context, id: string, body: Uint8Array): Promise<Response> {
  if (!ctx.cloudflare) return json({ error: "no-api-access" }, 503);
  const fields = parseJsonObject(body);
  const now = seconds(ctx);
  const access = fields?.access;
  const until = access === "public" && fields ? publicUntil(fields, now) : null;
  if (!fields || !HEX_ID.test(id) || (access !== "private" && access !== "public") || until === undefined) {
    return json({ error: "bad-request" }, 400);
  }
  if (access === "private") {
    const devices = await ctx.db.prepare("SELECT COUNT(*) AS n FROM devices WHERE state = 'active'").first<{ n: number }>();
    if (devices!.n === 0) return json({ error: "no-devices" }, 409);
  }
  try {
    const [changed] = await ctx.db.batch([
      ctx.db
        // A service that is already private and protected stays as it is. One that was
        // public is not served again until the rule is known to cover it.
        .prepare(
          "UPDATE services SET access = ?2, public_until = ?3, gated = CASE WHEN access = 'private' AND ?2 = 'private' THEN gated ELSE 0 END " +
            "WHERE id = ?1 AND state = 'active'",
        )
        .bind(id, access, until),
      gateChanged(ctx),
    ]);
    if (changed!.meta.changes !== 1) return json({ error: "not-found" }, 404);
    // From this moment the machine is no longer told to serve it. Its address is taken
    // away before anything else, so it is closed even while the rule is being written.
    let first: unknown = null;
    try {
      await closeUnprotected(ctx);
    } catch (error) {
      first = error;
    }
    await syncGate(ctx);
    if (first) throw first;
  } catch (error) {
    // The database already says what the owner asked for and is marked as not applied.
    // It is applied again on a timer and on the next look at the dashboard.
    return failure(error);
  }
  const row = await ctx.db.prepare("SELECT * FROM services WHERE id = ?1").bind(id).first<ServiceRow>();
  return row ? json(view(row, now)) : json({ error: "not-found" }, 404);
}

export async function removeService(ctx: Context, id: string): Promise<Response> {
  if (!HEX_ID.test(id)) return json({ error: "not-found" }, 404);
  const removed = await ctx.db.prepare("UPDATE services SET state = 'removing', gated = 0 WHERE id = ?1 AND state = 'active'").bind(id).run();
  if (removed.meta.changes !== 1) return json({ error: "not-found" }, 404);
  // From here the machine is no longer told to serve it. The address goes next; if
  // Cloudflare cannot be reached now, the owner is told it is not finished.
  const pending = await cleanUpServices(ctx);
  return json({ ok: true, pending: pending > 0 });
}

/**
 * Finishes removing services: the address, then the certificate rule's entry, then the
 * record. Returns how many are still waiting because Cloudflare could not be reached.
 */
export async function cleanUpServices(ctx: Context): Promise<number> {
  const { results } = await ctx.db
    .prepare("SELECT id, hostname, dns_record_id FROM services WHERE state = 'removing'")
    .all<Pick<ServiceRow, "id" | "hostname" | "dns_record_id">>();
  if (results.length === 0) return 0;
  const cf = ctx.cloudflare;
  if (!cf) return results.length;
  let pending = 0;
  const confirmed: string[] = [];
  for (const row of results) {
    try {
      if (row.dns_record_id) await cf.dnsDelete(row.dns_record_id);
      // A record may exist that was made without its ID being learned.
      for (const record of await cf.dnsFind(row.hostname)) {
        if (record.type === "CNAME" && record.comment === dnsComment(ctx)) await cf.dnsDelete(record.id);
      }
      await ctx.db.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL, gated = 1 WHERE id = ?1").bind(row.id).run();
      confirmed.push(row.id);
    } catch (error) {
      console.warn("address not removed yet", row.hostname, String(error));
      pending++;
    }
  }
  try {
    // With the addresses gone, their entries leave the certificate rule. The records
    // are deleted only after that, because they are how the entries are known as ours.
    await syncGate(ctx);
    // gated = 1 marks, on a row being removed, that its address is known to be gone.
    // Only the rows this request saw through: another request's are still listed in
    // what it is about to write to Cloudflare, and are its to delete.
    if (confirmed.length > 0) {
      await ctx.db.batch(confirmed.map((id) => ctx.db.prepare("DELETE FROM services WHERE id = ?1 AND state = 'removing' AND dns_record_id IS NULL AND gated = 1").bind(id)));
    }
  } catch (error) {
    console.warn("certificate rule not updated yet", String(error));
    return results.length;
  }
  return pending;
}

/** Public services whose time is up turn private again. Reports whether any did. */
async function expirePublic(ctx: Context): Promise<boolean> {
  const now = seconds(ctx);
  const due = await ctx.db
    .prepare("SELECT COUNT(*) AS n FROM services WHERE access = 'public' AND public_until IS NOT NULL AND public_until <= ?1")
    .bind(now)
    .first<{ n: number }>();
  if (!due || due.n === 0) return false;
  await ctx.db.batch([
    ctx.db
      .prepare("UPDATE services SET access = 'private', public_until = NULL, gated = 0 WHERE access = 'public' AND public_until IS NOT NULL AND public_until <= ?1")
      .bind(now),
    gateChanged(ctx),
  ]);
  return true;
}

/**
 * Work that keeps Cloudflare in step with the database. Runs on a timer, whenever the
 * owner looks, and when a machine's check-in finds a public service past its time.
 */
export async function maintain(ctx: Context): Promise<void> {
  const step = async (what: string, work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (error) {
      console.warn(`maintenance: ${what} did not finish`, String(error));
    }
  };
  await step("expiry", () => expirePublic(ctx));
  await step("closing", () => closeUnprotected(ctx));
  await step("removals", () => cleanUpServices(ctx));
  await step("the certificate rule", async () => {
    if (ctx.cloudflare && (await gateBehind(ctx))) await syncGate(ctx);
  });
  // After the rule: a revoked device is shut out by the rule even if Cloudflare cannot
  // be told to revoke its certificate yet.
  await step("revocations", () => cleanUpDevices(ctx));
}

export async function fullState(ctx: Context, email: string, version: string): Promise<Response> {
  await maintain(ctx);
  const { cleanupPending, machines } = await machineList(ctx);
  const [reports, services, devices] = await Promise.all([
    ctx.db.prepare("SELECT machine_id, agent_version, found_json FROM machine_reports").all<{ machine_id: string; agent_version: string | null; found_json: string }>(),
    ctx.db.prepare("SELECT * FROM services WHERE state = 'active' ORDER BY created_at").all<ServiceRow>(),
    deviceState(ctx),
  ]);
  const report = new Map(reports.results.map((row) => [row.machine_id, row]));
  const found = (machineId: string) => {
    try {
      return JSON.parse(report.get(machineId)?.found_json ?? "[]") as unknown[];
    } catch {
      return [];
    }
  };
  return json({
    me: { email },
    version,
    // The server's clock, so the page's countdowns do not depend on the browser's.
    now: seconds(ctx),
    hostname: ctx.host,
    domain: ctx.domain,
    apiReady: ctx.cloudflare !== null && ctx.domain !== "",
    cleanupPending,
    machines: machines.map((machine) => ({
      ...machine,
      agentVersion: report.get(machine.id)?.agent_version ?? null,
      found: machine.status === "active" ? found(machine.id) : [],
    })),
    services: services.results.map((row) => view(row, seconds(ctx))),
    // True while something the owner removed or revoked is not yet gone from Cloudflare.
    changesPending: await changesPending(ctx),
    ...devices,
  });
}

async function changesPending(ctx: Context): Promise<boolean> {
  const row = await ctx.db
    .prepare("SELECT (SELECT COUNT(*) FROM services WHERE state = 'removing') + (SELECT COUNT(*) FROM devices WHERE state = 'revoking') AS n")
    .first<{ n: number }>();
  return (row?.n ?? 0) > 0 || (await gateBehind(ctx));
}

// --- The machine's check-in. Reached without a login; authenticated by signature. ---

const printable = (value: unknown, max: number) =>
  typeof value === "string"
    ? Array.from(value)
        .filter((char) => !UNSAFE_TEXT.test(char))
        .slice(0, max)
        .join("")
        .trim()
    : "";

/** Keeps only well-formed entries of what a machine says it sees. A machine is not trusted to send clean data. */
function cleanFound(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const found = [];
  for (const entry of value.slice(0, MAX_FOUND * 2)) {
    if (typeof entry !== "object" || entry === null) continue;
    const { port, scheme, name, title, source } = entry as Record<string, unknown>;
    if (typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65535 || seen.has(port)) continue;
    seen.add(port);
    found.push({
      port,
      scheme: scheme === "https" ? "https" : "http",
      name: typeof name === "string" && SERVICE_NAME.test(name) ? name : `port-${port}`,
      title: printable(title, 80),
      source: source === "docker" ? "docker" : "port",
    });
    if (found.length >= MAX_FOUND) break;
  }
  return found;
}

export async function agentSync(request: Request, body: Uint8Array, ctx: Context): Promise<Response> {
  const machine = await authenticateMachine(request, body, ctx.db, ctx.host, ctx.nowMs);
  if (machine instanceof Response) return machine;
  const fields = parseJsonObject(body);
  if (!fields) return json({ error: "bad-request" }, 400);
  const now = seconds(ctx);
  const version = printable(fields.agentVersion, 32) || null;
  const foundJson = JSON.stringify(cleanFound(fields.found));

  const writes = [
    ctx.db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1 AND (last_seen_at IS NULL OR last_seen_at <= ?2 - 30)").bind(machine.id, now),
    // Written only when something changed: this runs every few seconds for every machine.
    ctx.db
      .prepare(
        "INSERT INTO machine_reports (machine_id, agent_version, found_json, reported_at) VALUES (?1, ?2, ?3, ?4) " +
          "ON CONFLICT(machine_id) DO UPDATE SET agent_version = excluded.agent_version, found_json = excluded.found_json, reported_at = excluded.reported_at " +
          "WHERE machine_reports.found_json != excluded.found_json OR machine_reports.agent_version IS NOT excluded.agent_version",
      )
      .bind(machine.id, version, foundJson, now),
  ];
  if (Array.isArray(fields.serving)) {
    // One entry per hostname, and no more entries than there can be services: a machine
    // cannot make one check-in cost more than that.
    const statuses = new Map<string, unknown[]>();
    for (const entry of fields.serving.slice(0, MAX_SERVICES * 4)) {
      if (typeof entry !== "object" || entry === null) continue;
      const { hostname, ok, problem, port, scheme } = entry as Record<string, unknown>;
      if (typeof hostname !== "string" || hostname.length > 253 || typeof ok !== "boolean") continue;
      if (statuses.size >= MAX_SERVICES && !statuses.has(hostname)) continue;
      const code = ok ? null : typeof problem === "string" && PROBLEMS.has(problem) ? problem : "port-closed";
      // What the machine's tunnel routes this hostname to; absent when it refused to.
      const routed = typeof port === "number" && Number.isInteger(port) && port >= 1 && port <= 65535 && (scheme === "http" || scheme === "https");
      statuses.set(hostname, [ok ? 1 : 0, code, routed ? port : null, routed ? scheme : null]);
    }
    for (const [hostname, [ok, code, port, scheme]] of statuses) {
      // A machine can only report on its own services.
      writes.push(
        ctx.db
          .prepare(
            "UPDATE services SET agent_ok = ?3, agent_problem = ?4, agent_port = ?5, agent_scheme = ?6 WHERE machine_id = ?1 AND hostname = ?2 AND state = 'active' " +
              "AND (agent_ok IS NOT ?3 OR agent_problem IS NOT ?4 OR agent_port IS NOT ?5 OR agent_scheme IS NOT ?6)",
          )
          .bind(machine.id, hostname, ok, code, port, scheme),
      );
    }
  }
  await ctx.db.batch(writes);

  // A public service past its time is closed here too, so closing it does not wait for
  // the timer or for the owner to look.
  if (await expirePublic(ctx)) await maintain(ctx);
  // Addresses are made, or pointed at a tunnel that was made again, once the machine
  // has said what it serves.
  await ensureDns(ctx, machine.id);
  const tunnel = await ctx.db
    .prepare("SELECT tunnel_id FROM tunnels WHERE machine_id = ?1 AND state = 'ready'")
    .bind(machine.id)
    .first<{ tunnel_id: string }>();
  const tunnelId = tunnel?.tunnel_id ?? null;
  const { results } = tunnelId
    ? await ctx.db
        .prepare(
          // A private service whose protection is not confirmed is not served at all,
          // and neither is a public one past its time.
          "SELECT hostname, port, scheme, public_until AS until FROM services WHERE machine_id = ?1 AND state = 'active' " +
            "AND ((access = 'public' AND (public_until IS NULL OR public_until > ?2)) OR (access = 'private' AND gated = 1)) ORDER BY hostname",
        )
        .bind(machine.id, now)
        .all<Pick<ServiceRow, "hostname" | "port" | "scheme"> & { until: number | null }>()
    : { results: [] };
  // `until` lets the machine stop serving a public service on time by itself.
  return json({ tunnelId, services: results.map(({ until, ...service }) => (until ? { ...service, until } : service)) });
}
