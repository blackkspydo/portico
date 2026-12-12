import { verifyAccessToken, type KeyFetcher } from "./access.ts";
import { forbidden, json, respond } from "./http.ts";
import { cloudflareClient, type Fetcher } from "./cloudflare.ts";
import { approveMachine, createPairingCode, handleAgent, listMachines, removeMachine, type Context } from "./machines.ts";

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
}

export interface Deps {
  dashboardHtml: string;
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
  // checks a signature on every request instead. Nothing else is ever served from here,
  // and nothing under /agent/ trusts a login.
  const ctx: Context = {
    db: env.DB,
    host: env.PORTICO_HOSTNAME,
    nowMs,
    // Without the install's ID tunnels could not be told apart from anyone else's, so
    // none are made.
    cloudflare:
      env.CF_API_TOKEN && env.CF_ACCOUNT_ID && env.PORTICO_INSTALL_ID
        ? cloudflareClient(env.CF_API_TOKEN, env.CF_ACCOUNT_ID, deps.cloudflareFetch)
        : null,
    installId: env.PORTICO_INSTALL_ID ?? "",
  };
  if (url.pathname.startsWith("/agent/")) return handleAgent(request, ctx);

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
    if (path === "/" || path === "/index.html") return respond(deps.dashboardHtml, 200, "text/html; charset=utf-8");
    return json({ error: "not-found" }, 404);
  }

  if (request.method === "POST" && path === "/api/pairing-codes") return createPairingCode(env.DB, nowMs);
  const approve = /^\/api\/machines\/([^/]+)\/approve$/.exec(path);
  if (request.method === "POST" && approve) return approveMachine(env.DB, approve[1]!, nowMs);
  const machine = /^\/api\/machines\/([^/]+)$/.exec(path);
  if (request.method === "DELETE" && machine) return removeMachine(ctx, machine[1]!);
  return json({ error: "not-found" }, 404);
}
