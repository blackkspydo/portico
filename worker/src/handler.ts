import { verifyAccessToken, type KeyFetcher } from "./access.ts";

export interface Env {
  DB: D1Database;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  OWNER_EMAIL: string;
  PORTICO_VERSION: string;
  PORTICO_HOSTNAME: string;
  PORTICO_INSTALL_ID?: string;
  /** Narrow Cloudflare API token. Absent until a later setup step adds one. */
  CF_API_TOKEN?: string;
}

export interface Deps {
  dashboardHtml: string;
  fetchKeys?: KeyFetcher;
  nowMs?: number;
}

const SECURITY_HEADERS: Record<string, string> = {
  "content-security-policy":
    "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store",
};

function respond(body: string, status: number, contentType: string): Response {
  return new Response(body, { status, headers: { "content-type": contentType, ...SECURITY_HEADERS } });
}

function json(value: unknown, status = 200): Response {
  return respond(JSON.stringify(value), status, "application/json; charset=utf-8");
}

const forbidden = () => respond("Forbidden", 403, "text/plain; charset=utf-8");

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  // Only the hostname the Access login protects is served. Any other address that
  // reaches this Worker (workers.dev, a stray route) gets nothing.
  if (!env.PORTICO_HOSTNAME || url.hostname !== env.PORTICO_HOSTNAME) return forbidden();

  const result = await verifyAccessToken(
    request.headers.get("cf-access-jwt-assertion"),
    { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD },
    deps.fetchKeys,
    deps.nowMs,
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

  if (request.method !== "GET" && request.method !== "HEAD") {
    return json({ error: "method-not-allowed" }, 405);
  }
  if (url.pathname === "/api/me") {
    return json({
      email: result.identity.email,
      version: env.PORTICO_VERSION,
      apiTokenReady: Boolean(env.CF_API_TOKEN),
    });
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    return respond(deps.dashboardHtml, 200, "text/html; charset=utf-8");
  }
  return json({ error: "not-found" }, 404);
}
