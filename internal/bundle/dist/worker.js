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
  .small { font-size: 13px; }
  .head, .machine { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .machine { padding: 12px 0; border-top: 1px solid var(--line); }
  .head { margin-bottom: 12px; }
  .name { font-weight: 600; }
  .actions { display: flex; gap: 8px; flex-shrink: 0; }
  .code { font: 600 26px ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 2px; }
  #pairing { border-top: 1px solid var(--line); padding: 12px 0 4px; }
  button { font: inherit; padding: 6px 12px; border-radius: 7px; border: 1px solid var(--fg); background: var(--fg); color: var(--bg); cursor: pointer; }
  button.quiet { background: transparent; color: var(--fg); border-color: var(--line); }
  button:disabled { opacity: .5; cursor: default; }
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
    <div class="head">
      <strong>Machines</strong>
      <button id="add" type="button">Add a machine</button>
    </div>
    <div id="pairing" hidden>
      <p>On the machine you want to add, run:</p>
      <p><code id="command"></code></p>
      <p>and enter this code when it asks:</p>
      <p class="code" id="code"></p>
      <p class="muted">The code works once and stops working at <span id="expires"></span>. The machine then appears below for you to approve.</p>
    </div>
    <p id="error" class="warn" hidden></p>
    <div id="machines"><p class="muted">Loading\u2026</p></div>
  </div>
</main>
<script>
  (() => {
    const $ = (id) => document.getElementById(id);
    const set = (id, text, cls) => { const el = $(id); el.textContent = text; if (cls) el.className = cls; };
    const el = (tag, text, cls) => { const node = document.createElement(tag); if (text) node.textContent = text; if (cls) node.className = cls; return node; };

    async function api(method, path) {
      const headers = { accept: "application/json" };
      // Marks the request as coming from this page; the server refuses changes without it.
      if (method !== "GET") headers["x-portico-request"] = "1";
      const res = await fetch(path, { method, headers });
      if (!res.ok) throw new Error(res.status === 403 ? "Your login has expired. Refresh the page." : "Request failed (" + res.status + ").");
      return res.json();
    }
    function fail(error) { const box = $("error"); box.textContent = error.message; box.hidden = false; }
    const ago = (seconds) => {
      if (!seconds) return "never";
      const diff = Math.max(0, Math.floor(Date.now() / 1000) - seconds);
      if (diff < 90) return "just now";
      if (diff < 5400) return Math.round(diff / 60) + " min ago";
      if (diff < 129600) return Math.round(diff / 3600) + " h ago";
      return Math.round(diff / 86400) + " days ago";
    };

    function button(label, onClick, cls) {
      const node = el("button", label, cls);
      node.type = "button";
      node.addEventListener("click", async () => {
        node.disabled = true;
        try { $("error").hidden = true; await onClick(); await loadMachines(); } catch (error) { fail(error); }
        node.disabled = false;
      });
      return node;
    }

    function render(machines) {
      const list = $("machines");
      list.replaceChildren();
      if (machines.length === 0) { list.append(el("p", "No machines yet.", "muted")); return; }
      for (const machine of machines) {
        const row = el("div", "", "machine");
        const about = el("div");
        about.append(el("div", machine.name, "name"));
        const pending = machine.status === "pending";
        about.append(el("div", pending
          ? "Waiting for your approval. Check that the machine shows the same fingerprint: " + machine.fingerprint
          : "Fingerprint " + machine.fingerprint + " \xB7 last seen " + ago(machine.lastSeenAt), pending ? "warn small" : "muted small"));
        const actions = el("div", "", "actions");
        if (pending) actions.append(button("Approve", () => api("POST", "/api/machines/" + machine.id + "/approve")));
        actions.append(button(pending ? "Reject" : "Remove", async () => {
          if (pending || confirm("Remove " + machine.name + "? It will lose access at once.")) await api("DELETE", "/api/machines/" + machine.id);
        }, "quiet"));
        row.append(about, actions);
        list.append(row);
      }
    }

    async function loadMachines() { render((await api("GET", "/api/machines")).machines); }

    $("add").addEventListener("click", async () => {
      $("add").disabled = true;
      try {
        $("error").hidden = true;
        const { code, expiresAt } = await api("POST", "/api/pairing-codes");
        set("command", "portico agent pair --url " + location.origin);
        set("code", code);
        set("expires", new Date(expiresAt * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        $("pairing").hidden = false;
      } catch (error) { fail(error.message.includes("429") ? new Error("Too many unused codes. Wait a few minutes for one to expire.") : error); }
      $("add").disabled = false;
    });

    (async () => {
      try {
        const me = await api("GET", "/api/me");
        set("email", me.email);
        set("version", me.version);
        set("token", me.apiTokenReady ? "Ready" : "Not set up", me.apiTokenReady ? "ok" : "warn");
        await loadMachines();
      } catch (error) {
        set("email", "Could not load. Refresh the page.", "warn");
      }
      // Keeps the list current while a machine is being added or approved.
      setInterval(() => { if (!document.hidden) loadMachines().catch(() => {}); }, 5000);
    })();
  })();
<\/script>
</body>
</html>
`;

// src/encoding.ts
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
function bytesToBase64Url(bytes) {
  let binary = "";
  for (let byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256(data) {
  let bytes = typeof data == "string" ? new TextEncoder().encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
async function sha256Hex(data) {
  return bytesToHex(await sha256(data));
}
function randomHex(byteLength) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLength)));
}
async function fingerprint(publicKey) {
  return bytesToHex((await sha256(publicKey)).slice(0, 8)).match(/.{4}/g).join("-");
}

// src/access.ts
var CLOCK_SKEW_SECONDS = 60, KEYS_MAX_AGE_MS = 3600 * 1e3, KEYS_MIN_REFETCH_MS = 30 * 1e3, caches = /* @__PURE__ */ new Map(), attempts = /* @__PURE__ */ new Map(), pending = /* @__PURE__ */ new Map();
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
  let cache = caches.get(teamDomain) ?? null, fresh = cache !== null && now - cache.fetchedAt <= KEYS_MAX_AGE_MS, lastAttempt = attempts.get(teamDomain), mayFetch = pending.has(teamDomain) || lastAttempt === void 0 || now - lastAttempt > KEYS_MIN_REFETCH_MS;
  return (!fresh || !cache?.keys.has(kid)) && mayFetch && (cache = await refresh(teamDomain, fetcher, now) ?? cache), !cache || now - cache.fetchedAt > KEYS_MAX_AGE_MS ? null : cache.keys.get(kid) ?? null;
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
  return payload.iss !== `https://${config.teamDomain}` ? { ok: !1, reason: "bad-issuer" } : (Array.isArray(payload.aud) ? payload.aud : [payload.aud]).includes(config.audience) ? typeof payload.exp != "number" || payload.exp + CLOCK_SKEW_SECONDS < now ? { ok: !1, reason: "expired" } : typeof payload.nbf == "number" && payload.nbf - CLOCK_SKEW_SECONDS > now ? { ok: !1, reason: "not-yet-valid" } : typeof payload.iat == "number" && payload.iat - CLOCK_SKEW_SECONDS > now ? { ok: !1, reason: "issued-in-future" } : typeof payload.email != "string" || payload.email === "" || typeof payload.sub != "string" ? { ok: !1, reason: "not-a-user" } : { ok: !0, identity: { email: payload.email, subject: payload.sub } } : { ok: !1, reason: "bad-audience" };
}

// src/http.ts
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
var forbidden = () => respond("Forbidden", 403, "text/plain; charset=utf-8"), MAX_BODY_BYTES = 8 * 1024;
async function readBody(request) {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) return null;
  if (!request.body) return new Uint8Array();
  let reader = request.body.getReader(), bytes = new Uint8Array(MAX_BODY_BYTES), length = 0;
  for (; ; ) {
    let { done, value } = await reader.read();
    if (done) return bytes.slice(0, length);
    if (length + value.byteLength > MAX_BODY_BYTES)
      return await reader.cancel(), null;
    bytes.set(value, length), length += value.byteLength;
  }
}
function parseJsonObject(bytes) {
  try {
    let parsed = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed == "object" && parsed !== null && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// src/agentauth.ts
var CLOCK_SKEW_SECONDS2 = 300;
function signingInput(parts) {
  return new TextEncoder().encode(
    [parts.purpose, parts.method, parts.host, parts.path, parts.subject, parts.timestamp, parts.nonce, parts.bodyHash].join(`
`)
  );
}
function parsePublicKey(value) {
  if (!value || value.length !== 43) return null;
  let bytes = base64UrlToBytes(value);
  return bytes && bytes.byteLength === 32 ? bytes : null;
}
var TIMESTAMP = /^[0-9]{1,12}$/, NONCE = /^[A-Za-z0-9_-]{16,64}$/, SIGNATURE = /^[A-Za-z0-9_-]{86}$/;
function hasSigningHeaders(request) {
  return TIMESTAMP.test(request.headers.get("x-portico-timestamp") ?? "") && NONCE.test(request.headers.get("x-portico-nonce") ?? "") && SIGNATURE.test(request.headers.get("x-portico-signature") ?? "");
}
function hasFreshTimestamp(request, nowMs) {
  return Math.abs(nowMs / 1e3 - Number(request.headers.get("x-portico-timestamp"))) <= CLOCK_SKEW_SECONDS2;
}
async function verifySignedRequest(request, body, options) {
  let timestampText = request.headers.get("x-portico-timestamp") ?? "", nonce = request.headers.get("x-portico-nonce") ?? "", signature = base64UrlToBytes(request.headers.get("x-portico-signature") ?? "");
  if (!hasSigningHeaders(request) || !signature || signature.byteLength !== 64)
    return { ok: !1, reason: "malformed" };
  let timestamp = Number(timestampText);
  if (!hasFreshTimestamp(request, options.nowMs)) return { ok: !1, reason: "clock" };
  let input = signingInput({
    purpose: options.purpose,
    method: request.method,
    host: options.host,
    path: new URL(request.url).pathname,
    subject: options.subject,
    timestamp: timestampText,
    nonce,
    bodyHash: await sha256Hex(body)
  });
  try {
    let key = await crypto.subtle.importKey("raw", options.publicKey, { name: "Ed25519" }, !1, ["verify"]);
    if (await crypto.subtle.verify({ name: "Ed25519" }, key, signature, input))
      return { ok: !0, signed: { timestamp, nonce } };
  } catch {
  }
  return { ok: !1, reason: "signature" };
}

// src/machines.ts
var PAIRING_CODE_TTL_SECONDS = 600, MAX_OPEN_CODES = 5, CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ", CODE_LENGTH = 10, MACHINE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,62}$/, MACHINE_ID = /^[0-9a-f]{16}$/;
function newPairingCode() {
  let bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (byte) => CODE_ALPHABET[byte & 31]).join("");
}
function normalizeCode(input) {
  let code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== CODE_LENGTH) return null;
  for (let char of code) if (!CODE_ALPHABET.includes(char)) return null;
  return code;
}
var hashCode = (code) => sha256Hex(`portico-pairing-code-v1:${code}`);
async function listMachines(db) {
  let { results } = await db.prepare("SELECT id, name, fingerprint, status, created_at, approved_at, last_seen_at FROM machines ORDER BY created_at").all();
  return json({
    machines: results.map((row) => ({
      id: row.id,
      name: row.name,
      fingerprint: row.fingerprint,
      status: row.status,
      createdAt: row.created_at,
      approvedAt: row.approved_at,
      lastSeenAt: row.last_seen_at
    }))
  });
}
async function createPairingCode(db, nowMs) {
  let now = Math.floor(nowMs / 1e3);
  await db.prepare("DELETE FROM pairing_codes WHERE expires_at <= ?1 OR used_at IS NOT NULL").bind(now).run();
  let code = newPairingCode(), expiresAt = now + PAIRING_CODE_TTL_SECONDS;
  return (await db.prepare(
    "INSERT INTO pairing_codes (code_hash, created_at, expires_at) SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM pairing_codes) < ?4"
  ).bind(await hashCode(code), now, expiresAt, MAX_OPEN_CODES).run()).meta.changes !== 1 ? json({ error: "too-many-codes" }, 429) : json({ code: `${code.slice(0, 5)}-${code.slice(5)}`, expiresAt }, 201);
}
async function approveMachine(db, id, nowMs) {
  return MACHINE_ID.test(id) ? (await db.prepare("UPDATE machines SET status = 'active', approved_at = ?2 WHERE id = ?1 AND status = 'pending'").bind(id, Math.floor(nowMs / 1e3)).run()).meta.changes === 1 ? json({ ok: !0 }) : await db.prepare("SELECT 1 AS x FROM machines WHERE id = ?1").bind(id).first() ? json({ ok: !0 }) : json({ error: "not-found" }, 404) : json({ error: "not-found" }, 404);
}
async function removeMachine(db, id) {
  if (!MACHINE_ID.test(id)) return json({ error: "not-found" }, 404);
  let [removed] = await db.batch([
    db.prepare("DELETE FROM machines WHERE id = ?1").bind(id),
    db.prepare("DELETE FROM agent_nonces WHERE machine_id = ?1").bind(id)
  ]);
  return removed.meta.changes === 1 ? json({ ok: !0 }) : json({ error: "not-found" }, 404);
}
var unauthorized = () => json({ error: "unauthorized" }, 401), clockError = (nowMs) => json({ error: "clock", now: Math.floor(nowMs / 1e3) }, 401);
async function handleAgent(request, db, host, nowMs) {
  let path = new URL(request.url).pathname;
  if (path !== "/agent/pair" && path !== "/agent/hello") return json({ error: "not-found" }, 404);
  if (request.method !== "POST") return json({ error: "method-not-allowed" }, 405);
  let body = await readBody(request);
  return body ? path === "/agent/pair" ? pair(request, body, db, host, nowMs) : hello(request, body, db, host, nowMs) : json({ error: "too-large" }, 413);
}
async function pair(request, body, db, host, nowMs) {
  let publicKeyText = request.headers.get("x-portico-public-key"), publicKey = parsePublicKey(publicKeyText), fields = parseJsonObject(body);
  if (!publicKey || !publicKeyText || !fields) return json({ error: "bad-request" }, 400);
  let name = typeof fields.name == "string" ? fields.name.trim() : "", code = typeof fields.code == "string" ? normalizeCode(fields.code) : null;
  if (!MACHINE_NAME.test(name)) return json({ error: "bad-name" }, 400);
  let verified = await verifySignedRequest(request, body, {
    purpose: "portico-pair-v1",
    host,
    subject: publicKeyText,
    publicKey,
    nowMs
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();
  if (!code) return json({ error: "bad-code" }, 403);
  let storedKey = bytesToBase64Url(publicKey), existing = await db.prepare("SELECT id, name, fingerprint, status FROM machines WHERE public_key = ?1").bind(storedKey).first();
  if (existing) return json({ machineId: existing.id, name: existing.name, fingerprint: existing.fingerprint, status: existing.status });
  let now = Math.floor(nowMs / 1e3), codeHash = await hashCode(code), id = randomHex(8), print = await fingerprint(publicKey), [inserted] = await db.batch([
    db.prepare(
      "INSERT OR IGNORE INTO machines (id, name, public_key, fingerprint, status, created_at) SELECT ?1, ?2, ?3, ?4, 'pending', ?5 WHERE EXISTS (SELECT 1 FROM pairing_codes WHERE code_hash = ?6 AND used_at IS NULL AND expires_at > ?5)"
    ).bind(id, name, storedKey, print, now, codeHash),
    db.prepare("UPDATE pairing_codes SET used_at = ?2 WHERE code_hash = ?1 AND used_at IS NULL AND expires_at > ?2 AND EXISTS (SELECT 1 FROM machines WHERE id = ?3)").bind(codeHash, now, id)
  ]);
  return inserted.meta.changes !== 1 ? json({ error: "bad-code" }, 403) : json({ machineId: id, name, fingerprint: print, status: "pending" }, 201);
}
async function hello(request, body, db, host, nowMs) {
  let machine = await authenticateMachine(request, body, db, host, nowMs, { allowPending: !0 });
  return machine instanceof Response ? machine : (machine.status === "active" && await db.prepare("UPDATE machines SET last_seen_at = ?2 WHERE id = ?1").bind(machine.id, Math.floor(nowMs / 1e3)).run(), json({ machineId: machine.id, name: machine.name, status: machine.status }));
}
async function authenticateMachine(request, body, db, host, nowMs, options = {}) {
  let id = request.headers.get("x-portico-machine") ?? "";
  if (!MACHINE_ID.test(id) || !hasSigningHeaders(request)) return unauthorized();
  if (!hasFreshTimestamp(request, nowMs)) return clockError(nowMs);
  let machine = await db.prepare("SELECT * FROM machines WHERE id = ?1").bind(id).first(), publicKey = machine ? parsePublicKey(machine.public_key) : null;
  if (!machine || !publicKey) return unauthorized();
  let verified = await verifySignedRequest(request, body, {
    purpose: "portico-agent-v1",
    host,
    subject: id,
    publicKey,
    nowMs
  });
  if (!verified.ok) return verified.reason === "clock" ? clockError(nowMs) : unauthorized();
  let now = Math.floor(nowMs / 1e3), [, remembered] = await db.batch([
    db.prepare("DELETE FROM agent_nonces WHERE expires_at <= ?1").bind(now),
    db.prepare("INSERT OR IGNORE INTO agent_nonces (machine_id, nonce, expires_at) VALUES (?1, ?2, ?3)").bind(id, verified.signed.nonce, verified.signed.timestamp + 2 * CLOCK_SKEW_SECONDS2 + 1)
  ]);
  return remembered.meta.changes !== 1 ? unauthorized() : machine.status !== "active" && !options.allowPending ? json({ error: "not-approved" }, 403) : machine;
}

// src/handler.ts
async function handle(request, env, deps) {
  let url = new URL(request.url), nowMs = deps.nowMs ?? Date.now();
  if (!env.PORTICO_HOSTNAME || url.hostname !== env.PORTICO_HOSTNAME || url.protocol !== "https:") return forbidden();
  if (url.pathname.startsWith("/agent/")) return handleAgent(request, env.DB, env.PORTICO_HOSTNAME, nowMs);
  let result = await verifyAccessToken(
    request.headers.get("cf-access-jwt-assertion"),
    { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD },
    deps.fetchKeys,
    nowMs
  );
  if (!result.ok)
    return console.warn("access check failed", result.reason), forbidden();
  if (!env.OWNER_EMAIL || result.identity.email.toLowerCase() !== env.OWNER_EMAIL.toLowerCase())
    return console.warn("access check failed", "not-owner"), forbidden();
  let read = request.method === "GET" || request.method === "HEAD";
  if (!read) {
    if (request.method !== "POST" && request.method !== "DELETE") return json({ error: "method-not-allowed" }, 405);
    if (request.headers.get("origin") !== `https://${env.PORTICO_HOSTNAME}` || request.headers.get("x-portico-request") !== "1")
      return forbidden();
  }
  let path = url.pathname;
  if (read)
    return path === "/api/me" ? json({ email: result.identity.email, version: env.PORTICO_VERSION, apiTokenReady: !!env.CF_API_TOKEN }) : path === "/api/machines" ? listMachines(env.DB) : path === "/" || path === "/index.html" ? respond(deps.dashboardHtml, 200, "text/html; charset=utf-8") : json({ error: "not-found" }, 404);
  if (request.method === "POST" && path === "/api/pairing-codes") return createPairingCode(env.DB, nowMs);
  let approve = /^\/api\/machines\/([^/]+)\/approve$/.exec(path);
  if (request.method === "POST" && approve) return approveMachine(env.DB, approve[1], nowMs);
  let machine = /^\/api\/machines\/([^/]+)$/.exec(path);
  return request.method === "DELETE" && machine ? removeMachine(env.DB, machine[1]) : json({ error: "not-found" }, 404);
}

// src/index.ts
var index_default = {
  fetch: (request, env) => handle(request, env, { dashboardHtml: dashboard_default })
};
export {
  index_default as default
};
