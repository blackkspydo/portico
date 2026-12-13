import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import forge from "node-forge";

import { begin } from "../enrol/enrol.ts";
import { resetKeyCacheForTests } from "./access.ts";
import { signingInput } from "./agentauth.ts";
import { certificateRuleExpression } from "./cloudflare.ts";
import { certificateFingerprint, matchCode, parseCsr } from "./devices.ts";
import { fakeDatabase } from "./fakedb.ts";
import { handle, tick, type Env } from "./handler.ts";
import { AUD, NOW, NOW_MS, TEAM, b64url, fetcherFor, goodClaims, makeKey, sign } from "./testkit.ts";

const HOST = "portico.example.com";
const INSTALL = "abcdef0123456789";
const TUNNEL_A = "00000000-0000-4000-8000-00000000000a";
const TUNNEL_B = "00000000-0000-4000-8000-00000000000b";
const RULE_REF = `portico_${INSTALL}_private`;
const loginKey = await makeKey("k1");

// A certificate authority standing in for Cloudflare's, so issued certificates are real.
const authorityKeys = forge.pki.rsa.generateKeyPair(2048);

let env: Env;
let nowMs: number;
let calls: string[];
let down: boolean;
let failNext: string | null;
let dns: Map<string, { name: string; content: string; comment?: string }>;
let rules: { id: string; ref: string; expression: string; action: string; enabled: boolean }[] | null;
let certificateHosts: string[];
let certificates: Map<string, { revoked: boolean }>;
let counter: number;

function issue(csrPem: string): string {
  const request = forge.pki.certificationRequestFromPem(csrPem);
  assert.ok(request.verify(), "the request must be signed by its own key");
  const certificate = forge.pki.createCertificate();
  certificate.publicKey = request.publicKey!;
  certificate.serialNumber = "01";
  certificate.validity.notBefore = new Date(nowMs - 60_000);
  certificate.validity.notAfter = new Date(nowMs + 3650 * 86_400_000);
  certificate.setSubject(request.subject.attributes);
  certificate.setIssuer([{ name: "commonName", value: "Test Authority" }]);
  certificate.sign(authorityKeys.privateKey, forge.md.sha256.create());
  return forge.pki.certificateToPem(certificate);
}

async function cloudflareFetch(url: string, init: RequestInit): Promise<Response> {
  const reply = (result: unknown, status = 200, message = "refused") =>
    new Response(JSON.stringify({ success: status < 300, result, errors: status < 300 ? [] : [{ message }] }), { status });
  const { pathname, searchParams } = new URL(url);
  assert.equal((init.headers as Record<string, string>).authorization, "Bearer worker-token");
  const method = init.method ?? "GET";
  const body = init.body ? JSON.parse(init.body as string) : null;
  if (pathname.startsWith("/client/v4/accounts/acct-1/cfd_tunnel")) {
    // Both tunnels exist and are connected; services are what is under test here.
    return reply([
      { id: TUNNEL_A, status: "healthy" },
      { id: TUNNEL_B, status: "healthy" },
    ]);
  }
  assert.ok(pathname.startsWith("/client/v4/zones/zone-1/"), pathname);
  const rest = pathname.slice("/client/v4/zones/zone-1".length);
  const call = `${method} ${rest}`;
  calls.push(call);
  if (down) return reply(null, 500);
  if (failNext && call.startsWith(failNext)) {
    failNext = null;
    return reply(null, 500);
  }
  const id = () => `id-${++counter}`;

  if (rest === "/dns_records") {
    if (method === "GET") {
      const name = searchParams.get("name");
      return reply([...dns].filter(([, record]) => record.name === name).map(([recordId, record]) => ({ id: recordId, type: record.content.endsWith(".cfargotunnel.com") ? "CNAME" : "A", content: record.content, comment: record.comment ?? null })));
    }
    if (method === "POST") {
      if ([...dns.values()].some((record) => record.name === body.name)) return reply(null, 400, "record exists");
      assert.deepEqual([body.type, body.proxied], ["CNAME", true]);
      const recordId = id();
      dns.set(recordId, { name: body.name, content: body.content, comment: body.comment });
      return reply({ id: recordId });
    }
  }
  const record = /^\/dns_records\/([^/]+)$/.exec(rest);
  if (record) {
    if (!dns.has(record[1]!)) return reply(null, 404);
    if (method === "PATCH") dns.get(record[1]!)!.content = body.content;
    if (method === "DELETE") dns.delete(record[1]!);
    return reply({ id: record[1] });
  }

  if (rest === "/rulesets/phases/http_request_firewall_custom/entrypoint") {
    if (method === "GET") return rules ? reply({ id: "ruleset-1", rules }) : reply(null, 404);
    if (method === "PUT") {
      rules = body.rules.map((rule: (typeof rules & {})[number]) => ({ ...rule, id: id() }));
      return reply({ id: "ruleset-1", rules });
    }
  }
  if (rest === "/rulesets/ruleset-1/rules" && method === "POST" && rules) {
    assert.deepEqual(body.position, { index: 1 });
    const { position: _position, ...rule } = body;
    rules.unshift({ ...rule, id: id() });
    return reply({ id: "ruleset-1", rules });
  }
  const rule = /^\/rulesets\/ruleset-1\/rules\/([^/]+)$/.exec(rest);
  if (rule && rules) {
    const index = rules.findIndex((each) => each.id === rule[1]);
    if (index < 0) return reply(null, 404);
    if (method === "PATCH") {
      const { position, ...changes } = body;
      // Like Cloudflare: a move to the place a rule already has is refused.
      if (position && index === 0) return reply(null, 400, "'1' is not a valid value for index because the rule is already in that position");
      if (index !== 0) assert.deepEqual(position, { index: 1 }, "our rule must ask to be first");
      const [moved] = rules.splice(index, 1);
      rules.unshift({ ...moved!, ...changes });
    }
    if (method === "DELETE") rules.splice(index, 1);
    return reply({ id: "ruleset-1", rules });
  }

  if (rest === "/certificate_authorities/hostname_associations") {
    if (method === "GET") return reply({ hostnames: certificateHosts.length ? certificateHosts : null });
    if (method === "PUT") {
      certificateHosts = body.hostnames;
      return reply({ hostnames: certificateHosts });
    }
  }
  if (rest === "/client_certificates" && method === "POST") {
    assert.equal(body.validity_days, 3650);
    const certId = id();
    certificates.set(certId, { revoked: false });
    return reply({ id: certId, certificate: issue(body.csr), expires_on: new Date(nowMs + 3650 * 86_400_000).toISOString() });
  }
  const certificate = /^\/client_certificates\/([^/]+)$/.exec(rest);
  if (certificate && method === "DELETE") {
    const found = certificates.get(certificate[1]!);
    if (!found) return reply(null, 404);
    if (found.revoked) return reply(null, 400, "Certificate is already deleted.");
    found.revoked = true;
    return reply({ id: certificate[1] });
  }
  return reply(null, 400, `unexpected ${call}`);
}

const ruleSets = () => {
  const rule = rules?.find((each) => each.ref === RULE_REF);
  const sets = rule ? [...rule.expression.matchAll(/\{([^}]*)\}/g)].map((set) => [...set[1]!.matchAll(/"([^"]+)"/g)].map((match) => match[1]!)) : [];
  return { hosts: sets[0] ?? [], fingerprints: sets[1] ?? [] };
};
const privateHosts = () => ruleSets().hosts;
/** Whether Cloudflare, as it stands now, would let this certificate through to a private hostname. */
const opens = async (certificatePem: string) => ruleSets().fingerprints.includes((await certificateFingerprint(certificatePem))!);

type Machine = { id: string; privateKey: CryptoKey };
let machineA: Machine;
let machineB: Machine;

async function addMachine(id: string, tunnelId: string | null): Promise<Machine> {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const publicKey = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  await env.DB.prepare("INSERT INTO machines (id, name, public_key, fingerprint, status, created_at, approved_at) VALUES (?1, ?2, ?3, 'f', 'active', ?4, ?4)")
    .bind(id, `machine-${id.slice(0, 2)}`, publicKey, NOW)
    .run();
  if (tunnelId) {
    await env.DB.prepare("INSERT INTO tunnels (machine_id, tunnel_id, secret_hash, state, started_at) VALUES (?1, ?2, 'h', 'ready', ?3)").bind(id, tunnelId, NOW).run();
  }
  return { id, privateKey: pair.privateKey };
}

beforeEach(async () => {
  resetKeyCacheForTests();
  nowMs = NOW_MS;
  calls = [];
  down = false;
  failNext = null;
  dns = new Map();
  rules = null;
  certificateHosts = [];
  certificates = new Map();
  counter = 0;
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
    CF_ZONE_ID: "zone-1",
    PORTICO_DOMAIN: "example.com",
  };
  machineA = await addMachine("aaaaaaaaaaaaaaaa", TUNNEL_A);
  machineB = await addMachine("bbbbbbbbbbbbbbbb", TUNNEL_B);
});

async function send(request: Request) {
  const response = await handle(request, env, {
    dashboardHtml: "dashboard",
    joinHtml: "join page",
    enrolJs: "enrol script",
    fetchKeys: fetcherFor(() => [loginKey]),
    nowMs,
    cloudflareFetch,
  });
  const text = await response.text();
  return { status: response.status, body: text.startsWith("{") ? JSON.parse(text) : text };
}

async function owner(method: string, path: string, body?: unknown) {
  // The login token is made for the current time, so tests can move the clock.
  resetKeyCacheForTests();
  const token = await sign(loginKey, goodClaims({ iat: nowMs / 1000 - 10, nbf: nowMs / 1000 - 10, exp: nowMs / 1000 + 600 }));
  const change = method === "GET" ? {} : { origin: `https://${HOST}`, "x-portico-request": "1" };
  return send(
    new Request(`https://${HOST}${path}`, {
      method,
      headers: { "cf-access-jwt-assertion": token, "content-type": "application/json", ...change },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

const visitor = (method: string, path: string, body?: unknown, headers: Record<string, string> = { origin: `https://${HOST}` }) =>
  send(
    new Request(`https://${HOST}${path}`, {
      method,
      headers: { "content-type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );

let nonceCounter = 0;
async function sync(machine: Machine, payload: Record<string, unknown> = {}) {
  const body = JSON.stringify({ agentVersion: "1.2.3", found: [], serving: [], ...payload });
  const timestamp = String(Math.floor(nowMs / 1000));
  const nonce = `nonce-${String(nonceCounter++).padStart(12, "0")}`;
  const bodyHash = Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body))).toString("hex");
  const input = signingInput({ purpose: "portico-agent-v1", method: "POST", host: HOST, path: "/agent/sync", subject: machine.id, timestamp, nonce, bodyHash });
  const signature = b64url(new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, machine.privateKey, input)));
  return send(
    new Request(`https://${HOST}/agent/sync`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-portico-timestamp": timestamp, "x-portico-nonce": nonce, "x-portico-signature": signature, "x-portico-machine": machine.id },
      body,
    }),
  );
}

async function addDevice(name = "My phone") {
  const pending = await begin(name);
  const made = await owner("POST", "/api/devices", { name, kind: "device", csr: pending.csr });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  return { pending, ...made.body };
}

const grafana = (extra: Record<string, unknown> = {}) => ({ machineId: machineA.id, name: "grafana", port: 3000, scheme: "http", access: "private", ...extra });
const state = async () => (await owner("GET", "/api/state")).body;
const rows = async (sql: string) => (await env.DB.prepare(sql).all()).results.map((row) => ({ ...row }));

type Asked = { hostname: string; port: number; scheme: string; until?: number };
const hostnames = (services: Asked[]) => services.map((service) => service.hostname);
const addresses = () => [...dns.values()].map((record) => record.name).sort();
/** One round of what a real machine does: ask what to serve, then say that it serves it. */
async function machineServes(machine: Machine): Promise<Asked[]> {
  const asked: Asked[] = (await sync(machine)).body.services;
  const serving = asked.map((service) => ({ hostname: service.hostname, ok: true, problem: null, port: service.port, scheme: service.scheme }));
  return (await sync(machine, { serving })).body.services;
}
/** Lets the certificate rule settle and the machine confirm, which is when addresses are made. */
async function goLive(machine: Machine = machineA) {
  await machineServes(machine);
  nowMs += 31_000;
  return machineServes(machine);
}

test("a private service is protected first, served second, and given its address last", async () => {
  // Nobody could open a private service without a device.
  assert.deepEqual((await owner("POST", "/api/services", grafana())).body, { error: "no-devices" });
  const device = await addDevice();
  calls = [];

  const made = await owner("POST", "/api/services", grafana());
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.deepEqual(
    { hostname: made.body.hostname, url: made.body.url, access: made.body.access, state: made.body.state, machineId: made.body.machineId },
    { hostname: "grafana.example.com", url: "https://grafana.example.com", access: "private", state: "starting", machineId: machineA.id },
  );
  // The rule is written, then browsers are asked for certificates. No address yet.
  const ruleAt = calls.findIndex((call) => /^(PUT|POST|PATCH) \/rulesets\//.test(call));
  const hostsAt = calls.indexOf("PUT /certificate_authorities/hostname_associations");
  assert.ok(ruleAt >= 0 && hostsAt > ruleAt, calls.join(", "));
  assert.equal(calls.includes("POST /dns_records"), false);
  assert.deepEqual(privateHosts(), ["grafana.example.com"]);
  assert.equal(rules![0]!.expression, certificateRuleExpression(["grafana.example.com"], [(await certificateFingerprint(device.certificate))!]));
  assert.deepEqual(certificateHosts, ["grafana.example.com"]);

  // The machine is told to serve it at once: without an address nobody can reach it.
  assert.deepEqual((await sync(machineA)).body, { tunnelId: TUNNEL_A, services: [{ hostname: "grafana.example.com", port: 3000, scheme: "http" }] });
  // Another machine is never told to serve it.
  assert.deepEqual((await sync(machineB)).body, { tunnelId: TUNNEL_B, services: [] });

  // The machine says it serves it, but Cloudflare may not be enforcing the rule yet.
  await machineServes(machineA);
  assert.deepEqual([dns.size, (await state()).services[0].state], [0, "starting"]);
  nowMs += 31_000;
  await machineServes(machineA);
  assert.deepEqual([...dns.values()], [{ name: "grafana.example.com", content: `${TUNNEL_A}.cfargotunnel.com`, comment: `portico:${INSTALL}` }]);
  assert.equal((await state()).services[0].state, "live");

  await sync(machineA, { serving: [{ hostname: "grafana.example.com", ok: false, problem: "port-closed", port: 3000, scheme: "http" }] });
  const failed = (await state()).services[0];
  assert.deepEqual([failed.state, failed.problem], ["failed", "port-closed"]);
  // A machine's word counts only for its own services.
  await sync(machineB, { serving: [{ hostname: "grafana.example.com", ok: true, problem: null, port: 3000, scheme: "http" }] });
  assert.equal((await state()).services[0].state, "failed");
});

test("an address is made only when the machine routes that name to the port the owner chose", async () => {
  await addDevice();
  // A private Grafana on port 3000, live.
  const old = (await owner("POST", "/api/services", grafana())).body;
  await goLive();
  assert.deepEqual(addresses(), ["grafana.example.com"]);

  // It is removed, and the same name is given, publicly, to something else on port 8001,
  // before the machine has checked in. The machine's tunnel still sends the name to 3000.
  assert.deepEqual((await owner("DELETE", `/api/services/${old.id}`)).body, { ok: true, pending: false });
  assert.deepEqual(addresses(), []);
  assert.equal((await owner("POST", "/api/services", grafana({ port: 8001, access: "public" }))).status, 201);
  const stale = [{ hostname: "grafana.example.com", ok: true, problem: null, port: 3000, scheme: "http" }];
  const asked = (await sync(machineA, { serving: stale })).body.services;
  assert.deepEqual(asked, [{ hostname: "grafana.example.com", port: 8001, scheme: "http" }]);
  assert.deepEqual(addresses(), [], "the old Grafana must not become public under the new address");
  assert.equal((await state()).services[0].state, "starting");
  // A machine that reports nothing about where it routes (an older agent) gets no address either.
  await sync(machineA, { serving: [{ hostname: "grafana.example.com", ok: true, problem: null }] });
  assert.deepEqual(addresses(), []);

  // Once the machine routes the name to the new port, the address appears.
  await sync(machineA, { serving: [{ ...stale[0], port: 8001 }] });
  assert.deepEqual(addresses(), ["grafana.example.com"]);
  assert.equal((await state()).services[0].state, "live");
});

test("an address that is already in use is never taken over", async () => {
  await addDevice();
  dns.set("theirs", { name: "blog.example.com", content: "192.0.2.1" });
  assert.deepEqual((await owner("POST", "/api/services", grafana({ name: "blog" }))).body, { error: "name-taken" });
  // The dashboard's own address is behind a login, not a certificate.
  assert.deepEqual((await owner("POST", "/api/services", grafana({ name: "portico" }))).body, { error: "name-taken" });
  assert.equal((await owner("POST", "/api/services", grafana())).status, 201);
  assert.deepEqual((await owner("POST", "/api/services", grafana({ machineId: machineB.id }))).body, { error: "name-taken" });

  // Someone makes a record with the service's name before its address is made: it is left alone.
  dns.set("theirs-2", { name: "grafana.example.com", content: "192.0.2.2" });
  await goLive();
  assert.deepEqual([...dns.keys()], ["theirs", "theirs-2"]);
  // And the owner is told why it is not coming up, rather than left waiting.
  const stuck = (await state()).services[0];
  assert.deepEqual([stuck.state, stuck.problem], ["failed", "name-taken"]);
  // When the other record goes, the service gets its address after all.
  dns.delete("theirs-2");
  nowMs += 61_000;
  await machineServes(machineA);
  assert.equal((await state()).services[0].state, "live");

  for (const bad of [{ name: "Grafana" }, { name: "-x" }, { name: "a.b" }, { port: 0 }, { port: 70000 }, { port: "3000" }, { scheme: "ftp" }, { access: "open" }, { access: "public", publicHours: -1 }]) {
    assert.equal((await owner("POST", "/api/services", grafana(bad))).status, 400, JSON.stringify(bad));
  }
  assert.equal((await owner("POST", "/api/services", grafana({ name: "x", machineId: "cccccccccccccccc" }))).status, 404);
});

test("a public service is open for as long as asked, and is closed on time even if no timer runs", async () => {
  await addDevice();
  const made = await owner("POST", "/api/services", grafana({ access: "public", publicHours: 1 }));
  assert.equal(made.status, 201);
  assert.equal(made.body.publicUntil, NOW + 3600);
  assert.deepEqual(privateHosts(), []);
  // Nothing to settle: its address is made as soon as the machine serves it. The machine
  // is told when to stop by itself.
  assert.deepEqual(await machineServes(machineA), [{ hostname: "grafana.example.com", port: 3000, scheme: "http", until: NOW + 3600 }]);
  assert.deepEqual(addresses(), ["grafana.example.com"]);

  nowMs += 3_599_000;
  assert.equal((await state()).services[0].access, "public");
  nowMs += 2_000;
  // No timer and nobody looking: the machine's own check-in closes it. First the
  // address goes; it comes back only after the rule has been in place for a while.
  const asked = (await sync(machineA, { serving: [{ hostname: "grafana.example.com", ok: true, problem: null, port: 3000, scheme: "http" }] })).body.services;
  assert.deepEqual(addresses(), []);
  assert.deepEqual(privateHosts(), ["grafana.example.com"]);
  assert.deepEqual(asked, [{ hostname: "grafana.example.com", port: 3000, scheme: "http" }]);
  const after = (await state()).services[0];
  assert.deepEqual([after.access, after.publicUntil, after.state], ["private", null, "starting"]);
  await goLive();
  assert.deepEqual([addresses(), (await state()).services[0].state], [["grafana.example.com"], "live"]);
});

test("the timer closes a public service whose machine is away", async () => {
  await addDevice();
  await owner("POST", "/api/services", grafana({ access: "public", publicHours: 1 }));
  await machineServes(machineA);
  nowMs += 3_601_000;
  await tick(env, { nowMs, cloudflareFetch });
  assert.deepEqual([addresses(), privateHosts()], [[], ["grafana.example.com"]]);
});

test("switching a service between private and public rewrites the rule and leaves the owner's other hostnames alone", async () => {
  await addDevice();
  certificateHosts = ["api.example.com"];
  const a = (await owner("POST", "/api/services", grafana())).body;
  const b = (await owner("POST", "/api/services", grafana({ name: "jellyfin", port: 8096 }))).body;
  assert.deepEqual(privateHosts(), ["grafana.example.com", "jellyfin.example.com"]);
  assert.deepEqual(certificateHosts, ["api.example.com", "grafana.example.com", "jellyfin.example.com"]);
  await goLive();
  assert.deepEqual(addresses(), ["grafana.example.com", "jellyfin.example.com"]);

  const opened = await owner("POST", `/api/services/${a.id}/access`, { access: "public" });
  assert.deepEqual([opened.status, opened.body.access, opened.body.publicUntil, opened.body.state], [200, "public", null, "live"]);
  assert.deepEqual(privateHosts(), ["jellyfin.example.com"]);
  assert.deepEqual(certificateHosts, ["api.example.com", "jellyfin.example.com"]);

  await owner("POST", `/api/services/${b.id}/access`, { access: "public", publicHours: 24 });
  // With nothing private the rule is gone, and the owner's own hostname is still there.
  assert.deepEqual([rules, certificateHosts], [[], ["api.example.com"]]);

  // Private again: closed at once (no address), and not called live until it is open
  // again behind the rule.
  const closed = await owner("POST", `/api/services/${a.id}/access`, { access: "private" });
  assert.deepEqual([closed.body.access, closed.body.state], ["private", "starting"]);
  assert.deepEqual([privateHosts(), addresses()], [["grafana.example.com"], ["jellyfin.example.com"]]);
  await goLive();
  assert.deepEqual(addresses(), ["grafana.example.com", "jellyfin.example.com"]);
  // Saying "private" about a service that is already private and live changes nothing.
  const again = await owner("POST", `/api/services/${a.id}/access`, { access: "private" });
  assert.deepEqual([again.body.state, addresses().length], ["live", 2]);
});

test("the owner's own rule above ours is put back below it", async () => {
  await addDevice();
  await owner("POST", "/api/services", grafana());
  rules!.unshift({ id: "theirs", ref: "theirs", expression: "(true)", action: "skip", enabled: true });
  await owner("POST", "/api/services", grafana({ name: "wiki", port: 8080 }));
  assert.deepEqual(rules!.map((rule) => rule.ref), [RULE_REF, "theirs"]);
  // Even when nothing else about the rule changes.
  rules!.reverse();
  await addDevice("tablet");
  rules!.reverse();
  await env.DB.prepare("UPDATE portico_meta SET value = '999' WHERE key = 'gate_want'").run();
  rules!.reverse();
  await state();
  assert.deepEqual(rules!.map((rule) => rule.ref), [RULE_REF, "theirs"]);
});

test("if Cloudflare fails while a service turns private, the machine stops serving it and it is retried", async () => {
  await addDevice();
  const made = (await owner("POST", "/api/services", grafana({ access: "public" }))).body;
  assert.deepEqual(hostnames(await machineServes(machineA)), ["grafana.example.com"]);
  down = true;
  assert.equal((await owner("POST", `/api/services/${made.id}/access`, { access: "private" })).status, 502);
  assert.deepEqual(privateHosts(), []);
  // Cloudflare could not be told anything, so the machine is what closes it.
  assert.deepEqual((await sync(machineA)).body.services, []);
  assert.equal((await state()).services[0].state, "starting");
  assert.equal((await state()).changesPending, true);
  down = false;
  // The next look at the dashboard finishes the job.
  const after = await state();
  assert.deepEqual([after.services[0].access, after.changesPending], ["private", false]);
  assert.deepEqual([privateHosts(), addresses()], [["grafana.example.com"], []]);
  await goLive();
  assert.deepEqual(addresses(), ["grafana.example.com"]);
});

test("a request that died after saying the rule was up to date does not leave a service unprotected for good", async () => {
  await addDevice();
  // A private service whose rule was never written, with nothing marked as behind: what
  // a request killed half way could leave.
  await env.DB.prepare(
    "INSERT INTO services (id, machine_id, name, hostname, port, scheme, access, serve_after, state, created_at) " +
      "VALUES ('1111111111111111', ?1, 'secret', 'secret.example.com', 9000, 'http', 'private', 0, 'active', ?2)",
  )
    .bind(machineA.id, NOW)
    .run();
  // Not served and without an address, whatever the machine says.
  assert.deepEqual(await machineServes(machineA), []);
  assert.deepEqual([addresses(), (await state()).services[0].state], [[], "starting"]);
  // Looking at the dashboard (or the timer) notices and writes the rule.
  assert.deepEqual(privateHosts(), ["secret.example.com"]);
  await goLive();
  assert.deepEqual(addresses(), ["secret.example.com"]);
});

test("a service that cannot be protected leaves nothing behind", async () => {
  await addDevice();
  failNext = "PUT /rulesets";
  assert.equal((await owner("POST", "/api/services", grafana())).status, 502);
  assert.deepEqual([await rows("SELECT id FROM services"), dns.size, privateHosts(), certificateHosts], [[], 0, [], []]);
  // The row is written but the database's answer is lost: the owner is told it failed,
  // so nothing of it may stay.
  loseNextAnswer("INSERT OR IGNORE INTO services");
  assert.notEqual((await owner("POST", "/api/services", grafana())).status, 201);
  assert.deepEqual([await rows("SELECT id FROM services"), dns.size, privateHosts()], [[], 0, []]);
  // And the name is free to try again.
  assert.equal((await owner("POST", "/api/services", grafana())).status, 201);
});

test("an address made without its ID being learned is found again, and is removed with its service", async () => {
  await addDevice();
  const made = (await owner("POST", "/api/services", grafana({ access: "public" }))).body;
  // Cloudflare makes the record, but the answer never arrives.
  const real = cloudflareFetch;
  dns.set("lost", { name: "grafana.example.com", content: `${TUNNEL_B}.cfargotunnel.com`, comment: `portico:${INSTALL}` });
  await machineServes(machineA);
  // Adopted and pointed at the right tunnel, not duplicated.
  assert.deepEqual([...dns.entries()], [["lost", { name: "grafana.example.com", content: `${TUNNEL_A}.cfargotunnel.com`, comment: `portico:${INSTALL}` }]]);
  assert.equal(real, cloudflareFetch);

  // A second lost record, for a service whose row knows no ID, goes when the service goes.
  await env.DB.prepare("UPDATE services SET dns_record_id = NULL, dns_tunnel_id = NULL WHERE id = ?1").bind(made.id).run();
  assert.deepEqual((await owner("DELETE", `/api/services/${made.id}`)).body, { ok: true, pending: false });
  assert.deepEqual([dns.size, await rows("SELECT id FROM services")], [0, []]);
});

test("a failed address is not retried on every check-in", async () => {
  await addDevice();
  await owner("POST", "/api/services", grafana({ access: "public" }));
  down = true;
  await machineServes(machineA);
  const tries = calls.length;
  for (let i = 0; i < 5; i++) await machineServes(machineA);
  assert.equal(calls.length, tries, "one attempt per minute, not one per check-in");
  down = false;
  nowMs += 61_000;
  await machineServes(machineA);
  assert.deepEqual(addresses(), ["grafana.example.com"]);
});

test("removing a service takes its address down first and says so if Cloudflare is away", async () => {
  await addDevice();
  const made = (await owner("POST", "/api/services", grafana())).body;
  await goLive();
  down = true;
  assert.deepEqual((await owner("DELETE", `/api/services/${made.id}`)).body, { ok: true, pending: true });
  // Gone from the list and from the machine at once, even though Cloudflare was not reached.
  assert.deepEqual((await sync(machineA)).body.services, []);
  assert.equal(dns.size, 1);
  assert.deepEqual(privateHosts(), ["grafana.example.com"], "still protected while the address exists");
  const waiting = await state();
  assert.deepEqual([waiting.services, waiting.changesPending], [[], true]);
  down = false;
  const done = await state();
  assert.deepEqual([done.services, done.changesPending], [[], false]);
  assert.deepEqual([dns.size, privateHosts(), certificateHosts, await rows("SELECT id FROM services")], [0, [], [], []]);
  assert.equal((await owner("DELETE", `/api/services/${made.id}`)).status, 404);
});

test("removing a machine removes its services, and a new tunnel moves the addresses", async () => {
  await addDevice();
  await owner("POST", "/api/services", grafana());
  await owner("POST", "/api/services", grafana({ name: "files", machineId: machineB.id, port: 8080 }));
  await goLive(machineA);
  await goLive(machineB);
  assert.deepEqual(addresses(), ["files.example.com", "grafana.example.com"]);

  // Machine B's tunnel is made again with a new ID.
  await env.DB.prepare("UPDATE tunnels SET tunnel_id = ?1 WHERE machine_id = ?2").bind("00000000-0000-4000-8000-00000000000c", machineB.id).run();
  await machineServes(machineB);
  assert.equal([...dns.values()].find((record) => record.name === "files.example.com")!.content, "00000000-0000-4000-8000-00000000000c.cfargotunnel.com");

  assert.equal((await owner("DELETE", `/api/machines/${machineA.id}`)).status, 200);
  assert.deepEqual((await state()).services.map((service: { name: string }) => service.name), ["files"]);
  assert.deepEqual(addresses(), ["files.example.com"]);
  assert.deepEqual(privateHosts(), ["files.example.com"]);
});

test("a service made before its machine ever connected gets its address when the machine does", async () => {
  await addDevice();
  const fresh = await addMachine("dddddddddddddddd", null);
  const made = await owner("POST", "/api/services", grafana({ machineId: fresh.id }));
  assert.deepEqual([made.status, made.body.state, dns.size], [201, "starting", 0]);
  assert.deepEqual(privateHosts(), ["grafana.example.com"]);
  await env.DB.prepare("INSERT INTO tunnels (machine_id, tunnel_id, secret_hash, state, started_at) VALUES (?1, ?2, 'h', 'ready', ?3)").bind(fresh.id, TUNNEL_A, NOW).run();
  assert.equal((await goLive(fresh)).length, 1);
  assert.equal(dns.size, 1);
});

test("there is never one service more than the limit, however the requests arrive", async () => {
  await addDevice();
  const insert = env.DB.prepare(
    "INSERT INTO services (id, machine_id, name, hostname, port, scheme, access, serve_after, state, created_at) VALUES (?1, ?2, ?3, ?4, 80, 'http', 'public', 0, 'active', ?5)",
  );
  for (let i = 0; i < 59; i++) await insert.bind(String(i).padStart(16, "0"), machineA.id, `s${i}`, `s${i}.example.com`, NOW).run();
  const both = await Promise.all([owner("POST", "/api/services", grafana({ access: "public" })), owner("POST", "/api/services", grafana({ name: "wiki", access: "public" }))]);
  assert.deepEqual(both.map((each) => each.status).sort(), [201, 409]);
  assert.equal((await rows("SELECT id FROM services")).length, 60);
});

test("what a machine says is cleaned and bounded before it is stored", async () => {
  const found = [
    { port: 3000, scheme: "http", name: "grafana", title: "Grafana", source: "port" },
    { port: 3000, scheme: "http", name: "dup", title: "same port again", source: "port" },
    { port: 8096, scheme: "https", name: "Bad Name!", title: "x".repeat(200) + "\u0000<script>", source: "docker" },
    { port: 99999, name: "nope" },
    "junk",
    null,
  ];
  assert.equal((await sync(machineA, { found, agentVersion: "9.9.9\n" + "x".repeat(100) })).status, 200);
  const machine = (await state()).machines.find((each: { id: string }) => each.id === machineA.id);
  assert.equal(machine.agentVersion.length <= 32, true);
  assert.deepEqual(machine.found, [
    { port: 3000, scheme: "http", name: "grafana", title: "Grafana", source: "port" },
    { port: 8096, scheme: "https", name: "port-8096", title: "x".repeat(80), source: "docker" },
  ]);
  assert.deepEqual([machine.connection, machine.lastSeenAt], ["online", NOW]);

  // Many contradicting reports about one hostname cost one write, not one each.
  await addDevice();
  await owner("POST", "/api/services", grafana({ access: "public" }));
  let writes = 0;
  const batch = env.DB.batch.bind(env.DB);
  env.DB.batch = (async (statements: D1PreparedStatement[]) => {
    writes = Math.max(writes, statements.length);
    return batch(statements);
  }) as typeof env.DB.batch;
  const serving = Array.from({ length: 120 }, (_, i) => ({ hostname: "grafana.example.com", ok: i % 2 === 0, problem: null, port: 3000, scheme: "http" }));
  assert.equal((await sync(machineA, { serving })).status, 200);
  assert.equal(writes <= 3, true, `${writes} statements`);
});

test("the state lists everything the dashboard shows", async () => {
  const empty = await state();
  assert.deepEqual(
    { me: empty.me, hostname: empty.hostname, domain: empty.domain, apiReady: empty.apiReady, services: empty.services, devices: empty.devices, deviceRequests: empty.deviceRequests, changesPending: empty.changesPending },
    { me: { email: "owner@example.com" }, hostname: HOST, domain: "example.com", apiReady: true, services: [], devices: [], deviceRequests: [], changesPending: false },
  );
  assert.equal(empty.machines.length, 2);
  // An install without its token can show things but says it cannot change them.
  delete env.CF_API_TOKEN;
  assert.equal((await state()).apiReady, false);
  assert.equal((await owner("POST", "/api/services", grafana())).status, 503);
  assert.equal((await owner("POST", "/api/devices", { name: "x", csr: "y" })).status, 503);
});

test("a device gets a certificate for a key that never leaves it, and revoking it shuts it out", async () => {
  const pending = await begin("Tarun's iPhone 📱");
  assert.match(pending.matchCode, /^\d{4}-\d{4}$/);
  // Both sides compute the code from the same bytes.
  assert.equal(await matchCode(parseCsr(pending.csr)!), pending.matchCode);

  const made = await owner("POST", "/api/devices", { name: "My phone", kind: "device", csr: pending.csr });
  assert.equal(made.status, 201);
  assert.deepEqual([made.body.device.name, made.body.device.kind], ["My phone", "device"]);
  assert.deepEqual((await state()).devices.map((device: { name: string }) => device.name), ["My phone"]);

  // The file the device installs holds the key and the certificate, under the password.
  const file = await pending.finish(made.body.certificate);
  assert.match(file.filename, /^portico-taruns-iphone\.p12$/);
  assert.match(file.password, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.ok(file.steps.length >= 3);
  const bytes = Buffer.from(await file.blob.arrayBuffer()).toString("binary");
  const opened = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(bytes), file.password);
  assert.equal(opened.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]!.length, 1);
  assert.equal(opened.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]!.length, 1);
  assert.throws(() => forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(bytes), "wrong"));
  // An iPhone gets a profile that carries the password, so nobody has to type it.
  const agent = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1" } });
  try {
    const profile = await pending.finish(made.body.certificate);
    assert.match(profile.filename, /\.mobileconfig$/);
    assert.equal(profile.password, "", "nothing is shown to type");
    assert.ok(!profile.steps.join(" ").includes("password shown"));
    const xml = await profile.blob.text();
    const inside = /<key>Password<\/key>\s*<string>([a-z2-9-]{14})<\/string>/.exec(xml);
    assert.ok(inside, "the profile holds the file's password");
    const packed = Buffer.from(/<data>([^<]+)<\/data>/.exec(xml)![1]!.replace(/\s+/g, ""), "base64").toString("binary");
    assert.doesNotThrow(() => forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(packed), inside[1]!));
  } finally {
    if (agent) Object.defineProperty(globalThis, "navigator", agent);
    else delete (globalThis as { navigator?: unknown }).navigator;
  }
  // A certificate made for another key is refused rather than packed.
  const other = await begin("other");
  await assert.rejects(other.finish(made.body.certificate));

  for (const bad of [{ csr: "nope" }, { name: "" }, { name: "x".repeat(41) }, { kind: "root" }, { csr: made.body.certificate }]) {
    assert.equal((await owner("POST", "/api/devices", { name: "x", kind: "device", csr: pending.csr, ...bad })).status, 400, JSON.stringify(bad));
  }

  // Only the certificates of this install's devices open a service. One signed by the
  // same authority for something else of the owner's does not.
  await owner("POST", "/api/services", grafana());
  assert.equal(await opens(made.body.certificate), true);
  assert.equal(await opens(issue((await begin("something else")).csr)), false);

  // Cloudflare is away: the owner is told the device is not shut out yet.
  down = true;
  assert.deepEqual((await owner("DELETE", `/api/devices/${made.body.device.id}`)).body, { ok: true, pending: true });
  const waiting = await state();
  assert.deepEqual([waiting.devices, waiting.changesPending], [[], true], "gone from the list at once, and said to be unfinished");
  assert.equal([...certificates.values()][0]!.revoked, false);
  down = false;
  assert.equal((await state()).changesPending, false);
  assert.equal([...certificates.values()][0]!.revoked, true);
  assert.equal(await opens(made.body.certificate), false);
  assert.deepEqual(await rows("SELECT id FROM devices"), []);

  // If only the revocation fails, the rule alone already shuts the device out.
  const second = await addDevice("tablet");
  assert.equal(await opens(second.certificate), true);
  failNext = "DELETE /client_certificates";
  assert.deepEqual((await owner("DELETE", `/api/devices/${second.device.id}`)).body, { ok: true, pending: true });
  assert.equal(await opens(second.certificate), false);
  await state();
  assert.deepEqual(await rows("SELECT id FROM devices"), []);

  // A certificate someone already revoked at Cloudflare does not get a device stuck.
  const third = await addDevice("watch");
  [...certificates.values()][2]!.revoked = true;
  assert.deepEqual((await owner("DELETE", `/api/devices/${third.device.id}`)).body, { ok: true, pending: false });
  assert.deepEqual(await rows("SELECT id FROM devices"), []);
});

test("a new device joins with a single-use code and gets its certificate only after the owner approves", async () => {
  const invite = await owner("POST", "/api/device-invites");
  assert.equal(invite.status, 201);
  assert.equal(invite.body.url, `https://${HOST}/join#${invite.body.code}`);

  // The page and its script are served without a login; the dashboard's copy is not.
  assert.deepEqual((await visitor("GET", "/join", undefined, {})).body, "join page");
  assert.deepEqual((await visitor("GET", "/join/enrol.js", undefined, {})).body, "enrol script");
  assert.equal((await visitor("GET", "/assets/enrol.js", undefined, {})).status, 403);
  assert.equal((await owner("GET", "/assets/enrol.js")).body, "enrol script");

  const pending = await begin("Work laptop");
  const request = { code: invite.body.code, name: "Work laptop", csr: pending.csr };
  // Another website cannot post for a visitor, and a wrong code gets nothing.
  assert.equal((await visitor("POST", "/join/requests", request, { origin: "https://evil.example" })).status, 403);
  assert.equal((await visitor("POST", "/join/requests", request, { origin: `https://${HOST}`, "content-type": "application/jsonx" })).status, 403);
  assert.deepEqual((await visitor("POST", "/join/requests", { ...request, code: "AAAAA-AAAAA" })).body, { error: "bad-code" });

  const asked = await visitor("POST", "/join/requests", request);
  assert.equal(asked.status, 201, JSON.stringify(asked.body));
  assert.equal(asked.body.matchCode, pending.matchCode);
  // The code is spent.
  assert.deepEqual((await visitor("POST", "/join/requests", request)).body, { error: "bad-code" });

  const poll = (token = asked.body.pollToken) => visitor("POST", `/join/requests/${asked.body.id}/poll`, { pollToken: token });
  assert.deepEqual((await poll()).body, { status: "pending" });
  // Only the device that asked can collect the answer.
  assert.equal((await poll("0".repeat(64))).status, 404);

  const waiting = (await state()).deviceRequests;
  assert.deepEqual(waiting, [{ id: asked.body.id, name: "Work laptop", matchCode: pending.matchCode, createdAt: NOW }]);
  assert.equal(certificates.size, 0, "nothing is signed before the owner approves");

  await addDevice("first");
  await owner("POST", "/api/services", grafana());
  // A second service that has no address yet is not offered to the new device.
  await owner("POST", "/api/services", grafana({ name: "later", machineId: machineB.id, port: 9 }));
  await goLive();
  assert.deepEqual((await owner("POST", `/api/device-requests/${asked.body.id}/approve`)).body, { ok: true });
  // A second click changes nothing and signs nothing more.
  assert.deepEqual((await owner("POST", `/api/device-requests/${asked.body.id}/approve`)).body, { ok: true });
  assert.equal([...certificates.values()].filter((certificate) => !certificate.revoked).length, 2);

  const answer = (await poll()).body;
  assert.equal(answer.status, "approved");
  assert.deepEqual(answer.services, [{ name: "grafana", url: "https://grafana.example.com" }]);
  await pending.finish(answer.certificate);
  assert.equal(await opens(answer.certificate), true);
  const after = await state();
  assert.deepEqual([after.deviceRequests, after.devices.map((device: { name: string }) => device.name)], [[], ["first", "Work laptop"]]);

  // Once revoked, the device learns nothing more by asking, not even what services exist.
  const joined = after.devices.find((device: { name: string }) => device.name === "Work laptop");
  await owner("DELETE", `/api/devices/${joined.id}`);
  assert.deepEqual((await poll()).body, { status: "refused" });
  assert.equal(await opens(answer.certificate), false);

  nowMs += 601_000;
  assert.equal((await poll()).status, 404, "the answer does not wait for ever");
});

test("a refused or expired request gets no certificate", async () => {
  const first = (await owner("POST", "/api/device-invites")).body;
  const pending = await begin("Stranger");
  const asked = (await visitor("POST", "/join/requests", { code: first.code, name: "Stranger", csr: pending.csr })).body;
  assert.deepEqual((await owner("DELETE", `/api/device-requests/${asked.id}`)).body, { ok: true });
  assert.deepEqual((await visitor("POST", `/join/requests/${asked.id}/poll`, { pollToken: asked.pollToken })).body, { status: "refused" });
  assert.equal((await owner("POST", `/api/device-requests/${asked.id}/approve`)).status, 404);

  const second = (await owner("POST", "/api/device-invites")).body;
  nowMs += 601_000;
  assert.deepEqual((await visitor("POST", "/join/requests", { code: second.code, name: "Late", csr: pending.csr })).body, { error: "bad-code" });
  assert.equal(certificates.size, 0);

  // Only a handful of invites can be open at once.
  for (let i = 0; i < 5; i++) assert.equal((await owner("POST", "/api/device-invites")).status, 201);
  assert.equal((await owner("POST", "/api/device-invites")).status, 429);
});

/** Makes the next database batch (or statement matching `sql`) succeed and then report failure, as a lost answer would. */
function loseNextAnswer(sql: string) {
  const db = env.DB;
  const prepare = db.prepare.bind(db);
  const batch = db.batch.bind(db);
  let armed = true;
  const matches = new WeakSet<object>();
  db.prepare = ((text: string) => {
    const wrap = (statement: D1PreparedStatement): D1PreparedStatement => {
      const bind = statement.bind.bind(statement);
      const run = statement.run.bind(statement);
      if (text.startsWith(sql)) matches.add(statement);
      statement.bind = (...values: unknown[]) => wrap(bind(...values));
      statement.run = (async () => {
        const result = await run();
        if (armed && text.startsWith(sql)) {
          armed = false;
          throw new Error("D1_ERROR: internal error");
        }
        return result;
      }) as typeof statement.run;
      return statement;
    };
    return wrap(prepare(text));
  }) as typeof db.prepare;
  db.batch = (async (statements: D1PreparedStatement[]) => {
    const result = await batch(statements);
    if (armed && statements.some((statement) => matches.has(statement))) {
      armed = false;
      throw new Error("D1_ERROR: internal error");
    }
    return result;
  }) as typeof db.batch;
}

test("a certificate whose record was lost opens nothing, and one that was recorded after all works", async () => {
  await addDevice("first");
  await owner("POST", "/api/services", grafana());

  // The database wrote the device but its answer was lost: it turns out to be recorded,
  // so the owner gets a working device rather than an error and an orphan.
  const lucky = await begin("phone");
  loseNextAnswer("UPDATE devices SET cert_id");
  const made = await owner("POST", "/api/devices", { name: "phone", kind: "device", csr: lucky.csr });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal(await opens(made.body.certificate), true);

  // The approval is recorded, its answer lost, and the look afterwards fails too. The
  // certificate cannot be revoked either. It still opens nothing: the rule never lists it.
  const invite = (await owner("POST", "/api/device-invites")).body;
  const pending = await begin("laptop");
  const asked = (await visitor("POST", "/join/requests", { code: invite.code, name: "laptop", csr: pending.csr })).body;
  const first = env.DB.prepare.bind(env.DB);
  let broken = false;
  env.DB.prepare = ((text: string) => {
    if (broken && text.startsWith("SELECT state, cert_id FROM devices")) throw new Error("D1_ERROR: internal error");
    return first(text);
  }) as typeof env.DB.prepare;
  loseNextAnswer("UPDATE devices SET cert_id");
  broken = true;
  failNext = "DELETE /client_certificates";
  const approved = await owner("POST", `/api/device-requests/${asked.id}/approve`);
  broken = false;
  assert.notDeepEqual(approved.body, { ok: true });
  const issued = [...certificates.keys()].at(-1)!;
  assert.equal(certificates.get(issued)!.revoked, false, "the first try at revoking failed");
  assert.equal(ruleSets().fingerprints.length, 2, "only the two real devices are listed");
  // It was put down for revoking, and the next round of upkeep revokes it.
  await state();
  assert.equal(certificates.get(issued)!.revoked, true);
  assert.deepEqual((await state()).devices.map((device: { name: string }) => device.name), ["first", "phone"]);
});

test("a place held for a device that was never finished is given back", async () => {
  await env.DB.prepare("INSERT INTO devices (id, name, kind, state, created_at, expires_at) VALUES ('2222222222222222', 'ghost', 'device', 'issuing', ?1, 0)").bind(NOW).run();
  assert.deepEqual((await state()).devices, []);
  nowMs += 121_000;
  await state();
  assert.deepEqual(await rows("SELECT id FROM devices"), []);
});
