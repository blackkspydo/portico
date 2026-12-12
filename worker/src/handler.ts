import { verifyAccessToken, type KeyFetcher } from "./access.ts";
import { approveRequest, createDevice, createInvite, handleJoin, refuseRequest, revokeDevice, script } from "./devices.ts";
import { forbidden, json, readBody, respond } from "./http.ts";
import { cloudflareClient, type Fetcher } from "./cloudflare.ts";
import { approveMachine, cleanUpTunnels, createPairingCode, handleAgent, listMachines, removeMachine, type Context } from "./machines.ts";
import { createService, fullState, maintain, removeService, setServiceAccess } from "./services.ts";

export interface Env {
  DB: D1Database;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  OWNER_EMAIL: string;
  PORTICO_VERSION: string;
  PORTICO_HOSTNAME: string;
  PORTICO_INSTALL_ID?: string;
  /** Narrow Cloudflare API token. Absent when setup could not create one. */
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  /** The domain services get addresses under, and its ID at Cloudflare. */
  CF_ZONE_ID?: string;
  PORTICO_DOMAIN?: string;
}

export interface Deps {
  dashboardHtml: string;
  /** The page a new device opens, and the script both pages use to make certificates. */
  joinHtml?: string;
  enrolJs?: string;
  fetchKeys?: KeyFetcher;
  nowMs?: number;
  /** Replaces calls to the Cloudflare API in tests. */
  cloudflareFetch?: Fetcher;
}

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const nowMs = deps.nowMs ?? Date.now();
  // Only the hostname the Access login protects is served. Any other address that
  // reaches this Worker (workers.dev, a stray route) gets nothing.
  // Plain http is refused too: a pairing code or a login token must never arrive unencrypted.
  if (!env.PORTICO_HOSTNAME || url.hostname !== env.PORTICO_HOSTNAME || url.protocol !== "https:") return forbidden();

  // Machines cannot log in through a browser, so /agent/ is let past the login and
  // checks a signature on every request instead. A new device cannot log in either, so
  // /join/ is let past too and checks a single-use code, then waits for the owner.
  // Nothing else is served without a login, and nothing on these two paths trusts one.
  const ctx = context(env, nowMs, deps.cloudflareFetch);
  if (url.pathname.startsWith("/agent/")) return handleAgent(request, ctx);
  if (url.pathname === "/join" || url.pathname.startsWith("/join/")) {
    return handleJoin(request, ctx, { joinHtml: deps.joinHtml ?? "", enrolJs: deps.enrolJs ?? "" });
  }

  const result = await verifyAccessToken(
    request.headers.get("cf-access-jwt-assertion"),
    { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD },
    deps.fetchKeys,
    nowMs,
  );
  if (!result.ok) {
    // The reason is logged, not returned, so probes learn nothing about the check.
    console.warn("access check failed", result.reason);
    return forbidden();
  }
  // Access already limits who gets a token; this keeps the dashboard owner-only even if
  // someone later widens the Access policy by mistake.
  if (!env.OWNER_EMAIL || result.identity.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()) {
    console.warn("access check failed", "not-owner");
    return forbidden();
  }

  const read = request.method === "GET" || request.method === "HEAD";
  if (!read) {
    if (request.method !== "POST" && request.method !== "DELETE") return json({ error: "method-not-allowed" }, 405);
    // The login is a cookie, which the browser attaches to requests made by any site.
    // A change must therefore come from the dashboard's own page: other sites cannot
    // set this Origin, and cannot send the custom header without a preflight that
    // this Worker never approves.
    if (request.headers.get("origin") !== `https://${env.PORTICO_HOSTNAME}` || request.headers.get("x-portico-request") !== "1") {
      return forbidden();
    }
  }

  const path = url.pathname;
  if (read) {
    if (path === "/api/me") {
      return json({ email: result.identity.email, version: env.PORTICO_VERSION, apiTokenReady: ctx.cloudflare !== null });
    }
    if (path === "/api/machines") return listMachines(ctx);
    if (path === "/api/state") return fullState(ctx, result.identity.email, env.PORTICO_VERSION);
    if (path === "/assets/enrol.js") return script(deps.enrolJs ?? "");
    if (path === "/" || path === "/index.html") return respond(deps.dashboardHtml, 200, "text/html; charset=utf-8");
    return json({ error: "not-found" }, 404);
  }

  const post = request.method === "POST";
  const remove = request.method === "DELETE";
  if (post && path === "/api/pairing-codes") return createPairingCode(env.DB, nowMs);
  const approve = /^\/api\/machines\/([^/]+)\/approve$/.exec(path);
  if (post && approve) return approveMachine(env.DB, approve[1]!, nowMs);
  const machine = /^\/api\/machines\/([^/]+)$/.exec(path);
  if (remove && machine) return removeMachine(ctx, machine[1]!);

  const service = /^\/api\/services\/([^/]+)$/.exec(path);
  if (remove && service) return removeService(ctx, service[1]!);
  const device = /^\/api\/devices\/([^/]+)$/.exec(path);
  if (remove && device) return revokeDevice(ctx, device[1]!);
  const deviceRequest = /^\/api\/device-requests\/([^/]+)$/.exec(path);
  if (remove && deviceRequest) return refuseRequest(ctx, deviceRequest[1]!);
  const approveDevice = /^\/api\/device-requests\/([^/]+)\/approve$/.exec(path);
  if (post && approveDevice) return approveRequest(ctx, approveDevice[1]!);
  if (post && path === "/api/device-invites") return createInvite(ctx);

  const access = /^\/api\/services\/([^/]+)\/access$/.exec(path);
  if (post && (path === "/api/services" || path === "/api/devices" || access)) {
    const body = await readBody(request);
    if (!body) return json({ error: "too-large" }, 413);
    if (access) return setServiceAccess(ctx, access[1]!, body);
    return path === "/api/services" ? createService(ctx, body) : createDevice(ctx, body);
  }
  return json({ error: "not-found" }, 404);
}

function context(env: Env, nowMs: number, cloudflareFetch?: Fetcher): Context {
  return {
    db: env.DB,
    host: env.PORTICO_HOSTNAME,
    nowMs,
    // Without the install's ID tunnels could not be told apart from anyone else's, so
    // none are made.
    cloudflare:
      env.CF_API_TOKEN && env.CF_ACCOUNT_ID && env.PORTICO_INSTALL_ID
        ? cloudflareClient(env.CF_API_TOKEN, env.CF_ACCOUNT_ID, env.CF_ZONE_ID, cloudflareFetch)
        : null,
    installId: env.PORTICO_INSTALL_ID ?? "",
    domain: env.CF_ZONE_ID ? (env.PORTICO_DOMAIN ?? "") : "",
  };
}

/** Runs on a timer: public links that have run out turn private, and unfinished removals are finished. */
export async function tick(env: Env, deps: Pick<Deps, "nowMs" | "cloudflareFetch"> = {}): Promise<void> {
  if (!env.PORTICO_HOSTNAME) return;
  const ctx = context(env, deps.nowMs ?? Date.now(), deps.cloudflareFetch);
  await maintain(ctx);
  await cleanUpTunnels(ctx);
  const now = Math.floor(ctx.nowMs / 1000);
  await ctx.db.batch([
    ctx.db.prepare("DELETE FROM agent_nonces WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM pairing_codes WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM device_invites WHERE expires_at <= ?1").bind(now),
    ctx.db.prepare("DELETE FROM device_requests WHERE expires_at <= ?1").bind(now),
  ]);
}
