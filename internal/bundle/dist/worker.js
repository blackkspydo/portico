// src/dashboard.html
var dashboard_default = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Portico</title>
<style>
  :root { color-scheme: light dark; --fg: #16181d; --muted: #5d6470; --bg: #fafafa; --card: #fff; --line: #e3e5e8; --ok: #1a7f4b; --warn: #9a6200; }
  @media (prefers-color-scheme: dark) { :root { --fg: #eceef1; --muted: #9aa1ac; --bg: #0f1114; --card: #171a1f; --line: #2a2e35; --ok: #4cc38a; --warn: #e0a84a; } }
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: var(--fg); background: var(--bg); }
  main { max-width: 640px; margin: 0 auto; padding: 48px 20px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  p { margin: 0 0 12px; }
  .muted { color: var(--muted); }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px 18px; margin-top: 20px; }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--line); }
  .row:last-child { border-bottom: 0; }
  .ok { color: var(--ok); } .warn { color: var(--warn); }
  code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
</style>
</head>
<body>
<main>
  <h1>Portico</h1>
  <p class="muted">Your control plane is running in your own Cloudflare account.</p>

  <div class="card" id="status">
    <div class="row"><span>Signed in as</span><span id="email" class="muted">\u2026</span></div>
    <div class="row"><span>Version</span><span id="version" class="muted">\u2026</span></div>
    <div class="row"><span>Cloudflare API access</span><span id="token" class="muted">\u2026</span></div>
  </div>

  <div class="card">
    <p><strong>No machines yet.</strong></p>
    <p class="muted">Adding machines and services arrives in the next version of Portico.</p>
  </div>
</main>
<script>
  (async () => {
    const set = (id, text, cls) => { const el = document.getElementById(id); el.textContent = text; if (cls) el.className = cls; };
    try {
      const res = await fetch("/api/me", { headers: { accept: "application/json" } });
      if (!res.ok) throw new Error(String(res.status));
      const me = await res.json();
      set("email", me.email);
      set("version", me.version);
      set("token", me.apiTokenReady ? "Ready" : "Not set up", me.apiTokenReady ? "ok" : "warn");
    } catch {
      set("email", "Could not load. Refresh the page.", "warn");
    }
  })();
<\/script>
</body>
</html>
`;

// src/access.ts
var caches = /* @__PURE__ */ new Map(), attempts = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Map();
function base64UrlToBytes(value) {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  let padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  try {
    let binary = atob(padded), bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}
function parseJsonSegment(segment) {
  let bytes = base64UrlToBytes(segment);
  if (!bytes) return null;
  try {
    let parsed = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
async function loadKeys(teamDomain, fetcher, now) {
  let response = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) return null;
  let body = await response.json(), keys = /* @__PURE__ */ new Map();
  for (let jwk of body.keys ?? [])
    if (!(jwk.kty !== "RSA" || !jwk.kid) && !(jwk.alg && jwk.alg !== "RS256" || jwk.use && jwk.use !== "sig"))
      try {
        let key = await crypto.subtle.importKey(
          "jwk",
          { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: !0 },
          { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
          !1,
          ["verify"]
        );
        keys.set(jwk.kid, key);
      } catch {
      }
  if (keys.size === 0) return null;
  let cache = { fetchedAt: now, keys };
  return caches.set(teamDomain, cache), cache;
}
function refresh(teamDomain, fetcher, now) {
  let inFlight = pending.get(teamDomain);
  return inFlight || (attempts.set(teamDomain, now), inFlight = loadKeys(teamDomain, fetcher, now).catch(() => null).finally(() => pending.delete(teamDomain)), pending.set(teamDomain, inFlight)), inFlight;
}
async function keyFor(teamDomain, kid, fetcher, now) {
  let cache = caches.get(teamDomain) ?? null, fresh = cache !== null && now - cache.fetchedAt <= 36e5, lastAttempt = attempts.get(teamDomain), mayFetch = pending.has(teamDomain) || lastAttempt === void 0 || now - lastAttempt > 3e4;
  return (!fresh || !cache?.keys.has(kid)) && mayFetch && (cache = await refresh(teamDomain, fetcher, now) ?? cache), !cache || now - cache.fetchedAt > 36e5 ? null : cache.keys.get(kid) ?? null;
}
async function verifyAccessToken(token, config, fetcher = (url) => fetch(url), nowMs = Date.now()) {
  if (!config.teamDomain || !config.audience) return { ok: !1, reason: "not-configured" };
  if (!token) return { ok: !1, reason: "missing-token" };
  let parts = token.split(".");
  if (parts.length !== 3) return { ok: !1, reason: "malformed" };
  let [headerPart, payloadPart, signaturePart] = parts, header = parseJsonSegment(headerPart), payload = parseJsonSegment(payloadPart), signature = base64UrlToBytes(signaturePart);
  if (!header || !payload || !signature) return { ok: !1, reason: "malformed" };
  if (header.alg !== "RS256" || typeof header.kid != "string") return { ok: !1, reason: "bad-algorithm" };
  let key = await keyFor(config.teamDomain, header.kid, fetcher, nowMs);
  if (!key) return { ok: !1, reason: "unknown-key" };
  if (!await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    new TextEncoder().encode(`${headerPart}.${payloadPart}`)
  )) return { ok: !1, reason: "bad-signature" };
  let now = Math.floor(nowMs / 1e3);
  return payload.iss !== `https://${config.teamDomain}` ? { ok: !1, reason: "bad-issuer" } : (Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(config.audience) ? typeof payload.exp != "number" || payload.exp + 60 < now ? { ok: !1, reason: "expired" } : typeof payload.nbf == "number" && payload.nbf - 60 > now ? { ok: !1, reason: "not-yet-valid" } : typeof payload.iat == "number" && payload.iat - 60 > now ? { ok: !1, reason: "issued-in-future" } : typeof payload.email != "string" || payload.email === "" || typeof payload.sub != "string" ? { ok: !1, reason: "not-a-user" } : { ok: !0, identity: { email: payload.email, subject: payload.sub } } : { ok: !1, reason: "bad-audience" };
}

// src/handler.ts
var SECURITY_HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store"
};
function respond(body, status, contentType) {
  return new Response(body, { status, headers: { "content-type": contentType, ...SECURITY_HEADERS } });
}
function json(value, status = 200) {
  return respond(JSON.stringify(value), status, "application/json; charset=utf-8");
}
var forbidden = () => respond("Forbidden", 403, "text/plain; charset=utf-8");
async function handle(request, env, deps) {
  let url = new URL(request.url);
  if (!env.PORTICO_HOSTNAME || url.hostname !== env.PORTICO_HOSTNAME) return forbidden();
  let result = await verifyAccessToken(
    request.headers.get("cf-access-jwt-assertion"),
    { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD },
    deps.fetchKeys,
    deps.nowMs
  );
  return result.ok ? !env.OWNER_EMAIL || result.identity.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase() ? (console.warn("access check failed", "not-owner"), forbidden()) : request.method !== "GET" && request.method !== "HEAD" ? json({ error: "method-not-allowed" }, 405) : url.pathname === "/api/me" ? json({
    email: result.identity.email,
    version: env.PORTICO_VERSION,
    apiTokenReady: !!env.CF_API_TOKEN
  }) : url.pathname === "/" || url.pathname === "/index.html" ? respond(deps.dashboardHtml, 200, "text/html; charset=utf-8") : json({ error: "not-found" }, 404) : (console.warn("access check failed", result.reason), forbidden());
}

// src/index.ts
var index_default = {
  fetch: (request, env) => handle(request, env, { dashboardHtml: dashboard_default })
};
export {
  index_default as default
};
