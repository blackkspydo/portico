import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { resetKeyCacheForTests } from "./access.ts";
import { signingInput, verifySignedRequest } from "./agentauth.ts";
import { base64UrlToBytes, fingerprint } from "./encoding.ts";
import { fakeDatabase } from "./fakedb.ts";
import { handle, type Env } from "./handler.ts";
import { authenticateMachine } from "./machines.ts";
import { AUD, NOW, NOW_MS, TEAM, b64url, fetcherFor, goodClaims, makeKey, sign } from "./testkit.ts";

const HOST = "home.example.com";
const loginKey = await makeKey("k1");
const ownerToken = await sign(loginKey, goodClaims());

let env: Env;
let nowMs: number;

/** A stand-in for Cloudflare's tunnel API. */
let tunnels: Map<string, { name: string; secret: string; status: string }>;
let cloudflareDown: boolean;
let cloudflareCalls: string[];
/** Runs just before the stand-in answers a request to create a tunnel. */
let beforeCreateAnswers: (() => Promise<void>) | null;
/** Runs when a request to create a tunnel arrives, before the tunnel exists. */
let beforeCreateStarts: (() => Promise<void>) | null;
const INSTALL = "abcdef0123456789";

async function cloudflareFetch(url: string, init: RequestInit): Promise<Response> {
  const reply = (result: unknown, status = 200) =>
    new Response(JSON.stringify({ success: status < 300, result, errors: status < 300 ? [] : [{ message: "refused" }] }), { status });
  const { pathname, searchParams } = new URL(url);
  assert.equal((init.headers as Record<string, string>).authorization, "Bearer worker-token");
  assert.ok(pathname.startsWith("/client/v4/accounts/acct-1/cfd_tunnel"), pathname);
  const rest = pathname.slice("/client/v4/accounts/acct-1/cfd_tunnel".length);
  cloudflareCalls.push(`${init.method} ${rest}`);
  if (cloudflareDown) return reply(null, 500);
  if (init.method === "POST" && rest === "") {
    const body = JSON.parse(init.body as string);
    assert.equal(body.config_src, "local");
    const early = beforeCreateStarts;
    beforeCreateStarts = null;
    if (early) await early();
    if ([...tunnels.values()].some((tunnel) => tunnel.name === body.name)) return reply(null, 409);
    const id = `00000000-0000-4000-8000-${String(tunnels.size + 1).padStart(6, "0")}${String(cloudflareCalls.length).padStart(6, "0")}`;
    tunnels.set(id, { name: body.name, secret: body.tunnel_secret, status: "inactive" });
    const hook = beforeCreateAnswers;
    beforeCreateAnswers = null;
    if (hook) await hook();
    return reply({ id });
  }
  if (init.method === "GET" && rest === "") {
    const name = searchParams.get("name");
    const prefix = searchParams.get("include_prefix");
    const found = [...tunnels].filter(([, t]) => (name ? t.name === name : t.name.startsWith(prefix ?? "")));
    return reply(found.map(([id, t]) => ({ id, name: t.name, status: t.status })));
  }
  const id = rest.split("/")[1]!;
  if (!tunnels.has(id)) return reply(null, 404);
  if (init.method === "GET") return reply({ id, deleted_at: null });
  if (init.method === "DELETE" && rest.endsWith("/connections")) return reply(null);
  if (init.method === "DELETE") {
    tunnels.delete(id);
    return reply(null);
  }
  return reply(null, 400);
}

beforeEach(() => {
  resetKeyCacheForTests();
  nowMs = NOW_MS;
  tunnels = new Map();
  cloudflareDown = false;
  cloudflareCalls = [];
  beforeCreateAnswers = null;
  beforeCreateStarts = null;
  env = {
    DB: fakeDatabase(),
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    OWNER_EMAIL: "owner@example.com",
    PORTICO_HOSTNAME: HOST,
    PORTICO_VERSION: "test",
    PORTICO_INSTALL_ID: INSTALL,
    CF_API_TOKEN: "worker-token",
    CF_ACCOUNT_ID: "acct-1",
  };
});

async function send(request: Request) {
  const response = await handle(request, env, { dashboardHtml: "", fetchKeys: fetcherFor(() => [loginKey]), nowMs, cloudflareFetch });
  const text = await response.text();
  return { status: response.status, body: text.startsWith("{") ? JSON.parse(text) : text };
}

function owner(method: string, path: string, headers: Record<string, string> = {}) {
  const change = method === "GET" ? {} : { origin: `https://${HOST}`, "x-portico-request": "1" };
  return send(new Request(`https://${HOST}${path}`, { method, headers: { "cf-access-jwt-assertion": ownerToken, ...change, ...headers } }));
}

async function newMachine() {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publicKey = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  return { privateKey: pair.privateKey, publicKey, id: "" };
}
type Machine = Awaited<ReturnType<typeof newMachine>>;

let nonceCounter = 0;

/** Builds a request the way the agent does. `tamper` changes what is sent after signing. */
async function signed(
  machine: Machine,
  path: "/agent/pair" | "/agent/hello" | "/agent/tunnel",
  payload: unknown,
  options: { host?: string; timestamp?: number; nonce?: string; signedPath?: string; sentBody?: string; purpose?: string } = {},
) {
  const body = JSON.stringify(payload);
  const pairing = path === "/agent/pair";
  const timestamp = String(options.timestamp ?? NOW);
  const nonce = options.nonce ?? `nonce-${String(nonceCounter++).padStart(12, "0")}`;
  const bodyHash = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body))).toString("hex");
  const input = signingInput({
    purpose: options.purpose ?? (pairing ? "portico-pair-v1" : "portico-agent-v1"),
    method: "POST",
    host: options.host ?? HOST,
    path: options.signedPath ?? path,
    subject: pairing ? machine.publicKey : machine.id,
    timestamp,
    nonce,
    bodyHash,
  });
  const signature = b64url(new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, machine.privateKey, input)));
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-portico-timestamp": timestamp,
    "x-portico-nonce": nonce,
    "x-portico-signature": signature,
  };
  if (pairing) headers["x-portico-public-key"] = machine.publicKey;
  else headers["x-portico-machine"] = machine.id;
  return new Request(`https://${HOST}${path}`, { method: "POST", headers, body: options.sentBody ?? body });
}

async function pairedMachine(name = "raspberry-pi") {
  const { body } = await owner("POST", "/api/pairing-codes");
  const machine = await newMachine();
  const result = await send(await signed(machine, "/agent/pair", { code: body.code, name }));
  assert.equal(result.status, 201, JSON.stringify(result.body));
  machine.id = result.body.machineId;
  return machine;
}

test("a machine pairs with a code, waits as pending, and is active once the owner approves", async () => {
  const created = await owner("POST", "/api/pairing-codes");
  assert.equal(created.status, 201);
  assert.match(created.body.code, /^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/);

  const machine = await newMachine();
  // Typed in lower case with spaces, as a person might.
  const typed = ` ${created.body.code.toLowerCase().replace("-", " ")} `;
  const paired = await send(await signed(machine, "/agent/pair", { code: typed, name: "raspberry-pi" }));
  assert.equal(paired.status, 201);
  assert.equal(paired.body.status, "pending");
  machine.id = paired.body.machineId;

  let list = (await owner("GET", "/api/machines")).body.machines;
  assert.equal(list.length, 1);
  assert.deepEqual(
    { name: list[0].name, status: list[0].status, fingerprint: list[0].fingerprint },
    { name: "raspberry-pi", status: "pending", fingerprint: paired.body.fingerprint },
  );
  assert.match(list[0].fingerprint, /^([0-9a-f]{4}-){3}[0-9a-f]{4}$/);
  assert.equal((await send(await signed(machine, "/agent/hello", {}))).body.status, "pending");
  // Checking in while unapproved does not count as being seen.
  assert.equal((await owner("GET", "/api/machines")).body.machines[0].lastSeenAt, null);

  assert.equal((await owner("POST", `/api/machines/${machine.id}/approve`)).status, 200);
  const hello = await send(await signed(machine, "/agent/hello", {}));
  assert.deepEqual(hello.body, { machineId: machine.id, name: "raspberry-pi", status: "active", tunnelId: null });
  list = (await owner("GET", "/api/machines")).body.machines;
  assert.equal(list[0].lastSeenAt, NOW);

  assert.equal((await owner("DELETE", `/api/machines/${machine.id}`)).status, 200);
  assert.equal((await send(await signed(machine, "/agent/hello", {}))).status, 401);
  assert.equal((await owner("DELETE", `/api/machines/${machine.id}`)).status, 404);
});

test("a pairing code works once, expires, and is not stored in a usable form", async () => {
  const first = (await owner("POST", "/api/pairing-codes")).body.code;
  const stored = await env.DB.prepare("SELECT code_hash FROM pairing_codes").all<{ code_hash: string }>();
  const digest = createHash("sha256").update(`portico-pairing-code-v1:${first.replace("-", "")}`).digest("hex");
  assert.deepEqual(stored.results.map((row) => row.code_hash), [digest]);

  assert.equal((await send(await signed(await newMachine(), "/agent/pair", { code: first, name: "a" }))).status, 201);
  const again = await send(await signed(await newMachine(), "/agent/pair", { code: first, name: "b" }));
  assert.deepEqual([again.status, again.body.error], [403, "bad-code"]);

  const second = (await owner("POST", "/api/pairing-codes")).body.code;
  nowMs += 601_000;
  const late = await send(await signed(await newMachine(), "/agent/pair", { code: second, name: "c" }, { timestamp: nowMs / 1000 }));
  assert.deepEqual([late.status, late.body.error], [403, "bad-code"]);

  for (const code of ["AAAAA-AAAAA", "", "short", 42]) {
    const wrong = await send(await signed(await newMachine(), "/agent/pair", { code, name: "d" }, { timestamp: nowMs / 1000 }));
    assert.equal(wrong.status, 403, String(code));
  }
  assert.equal((await owner("GET", "/api/machines")).body.machines.length, 1);
});

test("two requests racing with one code enrol only one machine", async () => {
  const code = (await owner("POST", "/api/pairing-codes")).body.code;
  const requests = await Promise.all([1, 2, 3].map(async (n) => signed(await newMachine(), "/agent/pair", { code, name: `m${n}` })));
  const statuses = (await Promise.all(requests.map(send))).map((r) => r.status).sort();
  assert.deepEqual(statuses, [201, 403, 403]);
});

test("pairing is refused without proof of the key, and with a bad name", async () => {
  const code = (await owner("POST", "/api/pairing-codes")).body.code;
  const machine = await newMachine();
  const other = await newMachine();

  // Signed by one key while claiming another.
  const stolen = await signed(machine, "/agent/pair", { code, name: "x" });
  stolen.headers.set("x-portico-public-key", other.publicKey);
  assert.equal((await send(stolen)).status, 401);
  // Body changed after signing.
  const altered = await signed(machine, "/agent/pair", { code, name: "x" }, { sentBody: JSON.stringify({ code, name: "evil" }) });
  assert.equal((await send(altered)).status, 401);
  // A signature made for a different install.
  assert.equal((await send(await signed(machine, "/agent/pair", { code, name: "x" }, { host: "other.example.com" }))).status, 401);
  for (const name of ["", "<script>", "a".repeat(64), "-lead", "new\nline"]) {
    assert.equal((await send(await signed(machine, "/agent/pair", { code, name }))).status, 400, name);
  }
  // None of the refusals used the code up.
  assert.equal((await send(await signed(machine, "/agent/pair", { code, name: "x" }))).status, 201);
  // Asking again with the same key returns the same machine and spends no code.
  const first = (await owner("GET", "/api/machines")).body.machines[0];
  const next = (await owner("POST", "/api/pairing-codes")).body.code;
  for (const code of [next, "AAAAA-AAAAA"]) {
    const again = await send(await signed(machine, "/agent/pair", { code, name: "y" }));
    assert.deepEqual([again.status, again.body.machineId, again.body.status, again.body.name], [200, first.id, "pending", "x"]);
  }
  assert.equal((await owner("GET", "/api/machines")).body.machines.length, 1);
  assert.equal((await send(await signed(other, "/agent/pair", { code: next, name: "z" }))).status, 201);
});

test("a signed request is refused when replayed, stale, altered, or made for something else", async () => {
  const machine = await pairedMachine();
  await owner("POST", `/api/machines/${machine.id}/approve`);
  const stranger = { ...(await newMachine()), id: machine.id };

  const replayable = await signed(machine, "/agent/hello", {}, { nonce: "the-same-nonce-0001" });
  assert.equal((await send(replayable.clone())).status, 200);
  assert.equal((await send(replayable.clone())).status, 401);

  const stale = await send(await signed(machine, "/agent/hello", {}, { timestamp: NOW - 301 }));
  assert.deepEqual([stale.status, stale.body], [401, { error: "clock", now: NOW }]);
  assert.equal((await send(await signed(machine, "/agent/hello", {}, { timestamp: NOW + 301 }))).status, 401);

  assert.equal((await send(await signed(stranger, "/agent/hello", {}))).status, 401);
  assert.equal((await send(await signed(machine, "/agent/hello", {}, { sentBody: '{"x":1}' }))).status, 401);
  assert.equal((await send(await signed(machine, "/agent/hello", {}, { signedPath: "/agent/other" }))).status, 401);
  assert.equal((await send(await signed(machine, "/agent/hello", {}, { purpose: "portico-pair-v1" }))).status, 401);
  assert.equal((await send(await signed(machine, "/agent/hello", {}, { host: "other.example.com" }))).status, 401);
  assert.equal((await send(await signed({ ...machine, id: "0000000000000000" }, "/agent/hello", {}))).status, 401);

  const unsigned = new Request(`https://${HOST}/agent/hello`, { method: "POST", headers: { "x-portico-machine": machine.id }, body: "{}" });
  assert.equal((await send(unsigned)).status, 401);
  // A replay stays refused for as long as its timestamp would still be accepted.
  nowMs += 299_000;
  assert.equal((await send(replayable.clone())).status, 401);
});

test("the agent path serves nothing but its endpoints, and a login buys nothing there", async () => {
  const withLogin = { "cf-access-jwt-assertion": ownerToken };
  assert.equal((await send(new Request(`https://${HOST}/agent/pair`, { headers: withLogin }))).status, 405);
  assert.equal((await send(new Request(`https://${HOST}/agent/machines`, { headers: withLogin }))).status, 404);
  assert.equal((await send(new Request(`https://${HOST}/agent/hello`, { method: "POST", headers: withLogin, body: "{}" }))).status, 401);
  // The endpoint that spends the dashboard's Cloudflare token least of all.
  assert.equal((await send(new Request(`https://${HOST}/agent/tunnel`, { headers: withLogin }))).status, 405);
  const loggedIn = new Request(`https://${HOST}/agent/tunnel`, { method: "POST", headers: withLogin, body: JSON.stringify({ tunnelSecret: Buffer.alloc(32, 1).toString("base64") }) });
  assert.equal((await send(loggedIn)).status, 401);
  assert.deepEqual(cloudflareCalls, []);
  // Paths that merely look similar still need the login.
  for (const path of ["/agent", "/agents/pair", "/api/machines", "/AGENT/pair"]) {
    assert.equal((await send(new Request(`https://${HOST}${path}`))).status, 403, path);
  }
  const big = new Request(`https://${HOST}/agent/pair`, { method: "POST", body: "x".repeat(9000) });
  assert.equal((await send(big)).status, 413);
});

test("changes need the owner, the dashboard's own origin, and the request marker", async () => {
  const machine = await pairedMachine();
  const stranger = await sign(loginKey, goodClaims({ email: "someone-else@example.com" }));
  const attempts = [
    await owner("POST", "/api/pairing-codes", { origin: "https://evil.example" }),
    await owner("POST", "/api/pairing-codes", { origin: "" }),
    await owner("POST", "/api/pairing-codes", { "x-portico-request": "" }),
    await owner("POST", `/api/machines/${machine.id}/approve`, { origin: `http://${HOST}` }),
    await owner("DELETE", `/api/machines/${machine.id}`, { origin: "null" }),
    await owner("POST", "/api/pairing-codes", { "cf-access-jwt-assertion": stranger }),
    await owner("GET", "/api/machines", { "cf-access-jwt-assertion": stranger }),
    await send(new Request(`https://${HOST}/api/machines`)),
    await send(new Request(`http://${HOST}/`, { headers: { "cf-access-jwt-assertion": ownerToken } })),
    await send(new Request(`http://${HOST}/agent/pair`, { method: "POST", body: "{}" })),
  ];
  for (const [index, attempt] of attempts.entries()) assert.equal(attempt.status, 403, `attempt ${index}`);
  assert.equal((await owner("GET", "/api/machines")).body.machines[0].status, "pending");

  assert.equal((await owner("PUT", "/api/machines")).status, 405);
  assert.equal((await owner("POST", "/api/machines/not-an-id/approve")).status, 404);
  assert.equal((await owner("POST", "/api/machines/0000000000000000/approve")).status, 404);
});

test("only a few unused codes can exist at once", async () => {
  for (let i = 0; i < 4; i++) assert.equal((await owner("POST", "/api/pairing-codes")).status, 201);
  // Two clicks at once with one place left.
  const racing = await Promise.all([owner("POST", "/api/pairing-codes"), owner("POST", "/api/pairing-codes")]);
  assert.deepEqual(racing.map((r) => r.status).sort(), [201, 429]);
  assert.equal((await owner("POST", "/api/pairing-codes")).status, 429);
  nowMs += 601_000;
  assert.equal((await owner("POST", "/api/pairing-codes")).status, 201);
});

// The Go agent's tests sign this same file, so the two sides cannot drift apart.
test("a signature made by the Go agent verifies here", async () => {
  const vector = JSON.parse(readFileSync(new URL("../../internal/agent/testdata/signing-vector.json", import.meta.url), "utf8"));
  const publicKey = base64UrlToBytes(vector.publicKey)!;
  const request = (signature: string) =>
    new Request(`https://${vector.host}${vector.path}`, {
      method: vector.method,
      headers: { "x-portico-timestamp": vector.timestamp, "x-portico-nonce": vector.nonce, "x-portico-signature": signature },
      body: vector.body,
    });
  const check = (signature: string) =>
    verifySignedRequest(request(signature), new TextEncoder().encode(vector.body), {
      purpose: vector.purpose,
      host: vector.host,
      subject: vector.subject,
      publicKey,
      nowMs: Number(vector.timestamp) * 1000,
    });
  assert.equal((await check(vector.signature)).ok, true);
  const flipped = (vector.signature[0] === "A" ? "B" : "A") + vector.signature.slice(1);
  assert.equal((await check(flipped)).ok, false);
  assert.equal(await fingerprint(publicKey), vector.fingerprint);
});

test("a body sent without a declared length is cut off at the limit", async () => {
  let pulled = 0;
  const endless = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled++;
      controller.enqueue(new Uint8Array(4096));
    },
  });
  const request = new Request(`https://${HOST}/agent/pair`, { method: "POST", body: endless, duplex: "half" } as RequestInit);
  assert.equal((await send(request)).status, 413);
  assert.ok(pulled < 10, `read ${pulled} pieces`);
});

test("an unapproved machine is refused by default, even with a valid signature", async () => {
  const machine = await pairedMachine();
  const check = async () => {
    const request = await signed(machine, "/agent/hello", {});
    const result = await authenticateMachine(request, new TextEncoder().encode("{}"), env.DB, HOST, nowMs);
    return result instanceof Response ? result.status : result.status;
  };
  assert.equal(await check(), 403);
  await owner("POST", `/api/machines/${machine.id}/approve`);
  assert.equal(await check(), "active");
});

const SECRET_A = Buffer.alloc(32, 1).toString("base64");
const SECRET_B = Buffer.alloc(32, 2).toString("base64");

async function approvedMachine() {
  const machine = await pairedMachine();
  await owner("POST", `/api/machines/${machine.id}/approve`);
  return machine;
}
const askTunnel = async (machine: Machine, tunnelSecret: unknown = SECRET_A) => send(await signed(machine, "/agent/tunnel", { tunnelSecret }));
const tunnelRows = async () =>
  (await env.DB.prepare("SELECT machine_id, tunnel_id, state, op_id FROM tunnels ORDER BY machine_id").all<Record<string, unknown>>()).results.map((row) => ({ ...row }));

test("an approved machine gets one tunnel, named after this install and itself", async () => {
  const machine = await approvedMachine();
  const first = await askTunnel(machine);
  assert.equal(first.status, 201);
  assert.equal(first.body.accountTag, "acct-1");
  assert.deepEqual([...tunnels.values()], [{ name: `portico-${INSTALL}-${machine.id}`, secret: SECRET_A, status: "inactive" }]);

  // The secret is not kept, only a hash of it.
  const stored = await env.DB.prepare("SELECT * FROM tunnels").all<Record<string, unknown>>();
  assert.equal(stored.results.length, 1);
  assert.ok(!JSON.stringify(stored.results).includes(SECRET_A));

  // Asking again with the same secret returns the same tunnel and creates nothing.
  const again = await askTunnel(machine);
  assert.deepEqual([again.status, again.body.tunnelId], [200, first.body.tunnelId]);
  assert.equal(tunnels.size, 1);

  // A check-in reports the tunnel without the secret being sent, and counts as being seen.
  const hello = await send(await signed(machine, "/agent/hello", {}));
  assert.equal(hello.body.tunnelId, first.body.tunnelId);
  assert.equal((await owner("GET", "/api/machines")).body.machines[0].lastSeenAt, NOW);

  // A machine that lost its secret gets a new tunnel, and the old one is deleted.
  const replaced = await askTunnel(machine, SECRET_B);
  assert.equal(replaced.status, 201);
  assert.notEqual(replaced.body.tunnelId, first.body.tunnelId);
  assert.deepEqual([...tunnels.keys()], [replaced.body.tunnelId]);

  // The list says whether the tunnel is connected.
  const connection = async () => (await owner("GET", "/api/machines")).body.machines[0].connection;
  assert.equal(await connection(), "offline");
  tunnels.get(replaced.body.tunnelId)!.status = "healthy";
  assert.equal(await connection(), "online");
  cloudflareDown = true;
  assert.equal(await connection(), "unknown");
});

test("each machine has its own tunnel and cannot touch another's", async () => {
  const one = await approvedMachine();
  const two = await approvedMachine("second");
  const first = await askTunnel(one, SECRET_A);
  // Same secret, different machine: a different tunnel, and the first is untouched.
  const second = await askTunnel(two, SECRET_A);
  assert.equal(second.status, 201);
  assert.notEqual(second.body.tunnelId, first.body.tunnelId);
  await askTunnel(two, SECRET_B);
  assert.ok(tunnels.has(first.body.tunnelId));
  assert.equal((await send(await signed(one, "/agent/hello", {}))).body.tunnelId, first.body.tunnelId);
  assert.equal(tunnels.size, 2);
});

test("no tunnel for a machine that is not approved, has a bad secret, or when the dashboard has no API access", async () => {
  const pending = await pairedMachine();
  const refused = await askTunnel(pending);
  assert.deepEqual([refused.status, refused.body.error], [403, "not-approved"]);
  assert.equal((await owner("GET", "/api/machines")).body.machines[0].connection, "none");
  assert.equal((await send(await signed(pending, "/agent/hello", {}))).body.tunnelId, null);

  await owner("POST", `/api/machines/${pending.id}/approve`);
  for (const tunnelSecret of ["", "short", Buffer.alloc(31, 1).toString("base64"), Buffer.alloc(32, 1).toString("base64url"), 7]) {
    assert.equal((await askTunnel(pending, tunnelSecret)).status, 400, String(tunnelSecret));
  }
  for (const missing of ["CF_API_TOKEN", "CF_ACCOUNT_ID", "PORTICO_INSTALL_ID"] as const) {
    const saved = env[missing];
    env[missing] = undefined;
    assert.equal((await askTunnel(pending)).status, 503, missing);
    env[missing] = saved;
  }
  assert.deepEqual(cloudflareCalls, []);
  assert.deepEqual(await tunnelRows(), []);
});

/** Looks at the list after enough time has passed for any unfinished request to have ended. */
async function listLater() {
  nowMs += 121_000;
  resetKeyCacheForTests();
  const token = await sign(loginKey, goodClaims({ iat: nowMs / 1000 - 10, nbf: nowMs / 1000 - 10, exp: nowMs / 1000 + 600 }));
  return (await owner("GET", "/api/machines", { "cf-access-jwt-assertion": token })).body;
}

for (const moment of ["before", "after"] as const) {
  test(`a machine removed just ${moment} Cloudflare makes its tunnel does not end up with one`, async () => {
    const machine = await approvedMachine();
    const remove = async () => {
      const removed = await owner("DELETE", `/api/machines/${machine.id}`);
      // The record is kept: a request for this machine's tunnel may still be running.
      assert.deepEqual([removed.status, removed.body.cleanupPending], [200, 1]);
    };
    if (moment === "before") beforeCreateStarts = remove;
    else beforeCreateAnswers = remove;

    const result = await askTunnel(machine);
    assert.notEqual(result.status, 201);
    assert.equal(result.body.tunnelId, undefined);
    assert.equal(tunnels.size, 0, "the tunnel made for a removed machine must be deleted");
    assert.equal((await tunnelRows()).length, 1);
    assert.equal((await listLater()).cleanupPending, 0);
    assert.deepEqual(await tunnelRows(), []);
  });
}

test("a tunnel that slipped through for a removed machine is found by name and deleted", async () => {
  const machine = await approvedMachine();
  beforeCreateStarts = async () => {
    await owner("DELETE", `/api/machines/${machine.id}`);
  };
  // The request made the tunnel but died before it could delete it again.
  beforeCreateAnswers = async () => {
    cloudflareDown = true;
  };
  await askTunnel(machine);
  assert.equal(tunnels.size, 1);
  cloudflareDown = false;
  assert.equal((await listLater()).cleanupPending, 0);
  assert.equal(tunnels.size, 0);
});

test("a slow request that lost its turn cannot delete the newer request's tunnel", async () => {
  const machine = await approvedMachine();
  const first = await askTunnel(machine, SECRET_A);
  // The slow request is replacing the tunnel. While it waits on Cloudflare, a minute
  // passes and a newer request takes over and finishes.
  let newer: Awaited<ReturnType<typeof askTunnel>> | undefined;
  const realFetch = cloudflareCalls;
  let stalled = false;
  const original = env.DB.prepare.bind(env.DB);
  env.DB.prepare = (sql: string) => {
    const statement = original(sql);
    if (!stalled && sql.startsWith("UPDATE tunnels SET tunnel_id = NULL")) {
      stalled = true;
      const bind = statement.bind.bind(statement);
      statement.bind = (...values: unknown[]) => {
        const bound = bind(...values);
        const run = bound.run.bind(bound);
        bound.run = async () => {
          nowMs += 61_000;
          newer = await send(await signed(machine, "/agent/tunnel", { tunnelSecret: SECRET_A }, { timestamp: nowMs / 1000 }));
          return run();
        };
        return bound;
      };
    }
    return statement;
  };
  const slow = await askTunnel(machine, SECRET_B);
  env.DB.prepare = original;
  void realFetch;
  assert.equal(newer!.status, 201);
  assert.deepEqual([slow.status, slow.body.error], [409, "try-again"]);
  assert.notEqual(newer!.body.tunnelId, first.body.tunnelId);
  assert.deepEqual([...tunnels.keys()], [newer!.body.tunnelId], "the newer request's tunnel must survive");
  assert.deepEqual((await tunnelRows())[0], { machine_id: machine.id, tunnel_id: newer!.body.tunnelId, state: "ready", op_id: null });
});

test("two requests at once cannot delete each other's tunnel", async () => {
  const machine = await approvedMachine();
  let second: Awaited<ReturnType<typeof askTunnel>> | undefined;
  beforeCreateAnswers = async () => {
    second = await askTunnel(machine, SECRET_B);
  };
  const first = await askTunnel(machine, SECRET_A);
  assert.equal(first.status, 201);
  assert.deepEqual([second!.status, second!.body.error], [409, "try-again"]);
  assert.deepEqual([...tunnels.keys()], [first.body.tunnelId]);
  assert.deepEqual(await tunnelRows(), [{ machine_id: machine.id, tunnel_id: first.body.tunnelId, state: "ready", op_id: null }]);

  // A request that died while holding the row is taken over, but only after a minute.
  await env.DB.prepare("UPDATE tunnels SET state = 'creating', op_id = 'dead', started_at = ?1").bind(NOW).run();
  assert.equal((await askTunnel(machine, SECRET_B)).status, 409);
  nowMs += 61_000;
  const later = await send(await signed(machine, "/agent/tunnel", { tunnelSecret: SECRET_B }, { timestamp: nowMs / 1000 }));
  assert.equal(later.status, 201);
  assert.deepEqual([...tunnels.keys()], [later.body.tunnelId]);
});

test("failures leave a record to recover from, never a tunnel nobody knows about", async () => {
  const machine = await approvedMachine();
  // Cloudflare is down: nothing is made, and the attempt is on record as failed.
  cloudflareDown = true;
  assert.equal((await askTunnel(machine)).status, 502);
  assert.deepEqual(await tunnelRows(), [{ machine_id: machine.id, tunnel_id: null, state: "failed", op_id: null }]);
  cloudflareDown = false;
  const made = await askTunnel(machine);
  assert.equal(made.status, 201);

  // A tunnel left under the machine's name by a request that never finished is replaced.
  tunnels.clear();
  tunnels.set("00000000-0000-4000-8000-00000000dead", { name: `portico-${INSTALL}-${machine.id}`, secret: "unknown", status: "inactive" });
  // (The recorded tunnel is gone from Cloudflare, as if deleted by hand: the same secret
  // must get a working tunnel, not the dead ID.)
  const recovered = await askTunnel(machine);
  assert.equal(recovered.status, 201);
  assert.notEqual(recovered.body.tunnelId, made.body.tunnelId);
  assert.deepEqual([...tunnels.keys()], [recovered.body.tunnelId]);

  // The database fails right after Cloudflare made the tunnel: the tunnel is deleted again.
  const realPrepare = env.DB.prepare.bind(env.DB);
  beforeCreateAnswers = async () => {
    env.DB.prepare = (sql: string) => {
      if (sql.startsWith("UPDATE tunnels SET tunnel_id = ?3")) throw new Error("database unavailable");
      return realPrepare(sql);
    };
  };
  const failed = await askTunnel(machine, SECRET_B);
  env.DB.prepare = realPrepare;
  assert.equal(failed.status, 502);
  assert.equal(tunnels.size, 0);
  assert.equal((await tunnelRows())[0]!.state, "failed");
  assert.equal((await askTunnel(machine, SECRET_B)).status, 201);
});

test("removing a machine cuts it off at once and keeps trying to delete its tunnel", async () => {
  const machine = await approvedMachine();
  const made = await askTunnel(machine);

  cloudflareDown = true;
  const removed = await owner("DELETE", `/api/machines/${machine.id}`);
  assert.deepEqual([removed.status, removed.body.cleanupPending], [200, 1]);
  // Off the list and refused, even though Cloudflare has not deleted the tunnel yet.
  assert.equal((await send(await signed(machine, "/agent/hello", {}))).status, 401);
  assert.equal((await askTunnel(machine)).status, 401);
  assert.ok(tunnels.has(made.body.tunnelId));
  let list = (await owner("GET", "/api/machines")).body;
  assert.deepEqual([list.machines.length, list.cleanupPending], [0, 1]);

  // The deletion is not forgotten: it happens the next time the owner looks.
  cloudflareDown = false;
  list = await listLater();
  assert.equal(list.cleanupPending, 0);
  assert.equal(tunnels.size, 0);
  assert.deepEqual(await tunnelRows(), []);
});
