import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { resetKeyCacheForTests } from "./access.ts";
import { AUD, NOW_MS, TEAM, fetcherFor, goodClaims, makeKey, sign } from "./testkit.ts";
import { handle, type Env } from "./handler.ts";

const env = {
  ACCESS_TEAM_DOMAIN: TEAM,
  ACCESS_AUD: AUD,
  OWNER_EMAIL: "Owner@Example.com",
  PORTICO_HOSTNAME: "home.example.com",
  PORTICO_VERSION: "1.2.3",
} as Env;

const key = await makeKey("k1");
const deps = { dashboardHtml: "<h1>dashboard</h1>", fetchKeys: fetcherFor(() => [key]), nowMs: NOW_MS };

async function call(path: string, options: { token?: string; host?: string; method?: string; env?: Env } = {}) {
  const headers = new Headers();
  if (options.token) headers.set("cf-access-jwt-assertion", options.token);
  const request = new Request(`https://${options.host ?? "home.example.com"}${path}`, {
    method: options.method ?? "GET",
    headers,
  });
  const response = await handle(request, options.env ?? env, deps);
  return { status: response.status, body: await response.text(), headers: response.headers };
}

beforeEach(() => resetKeyCacheForTests());

test("the owner gets the dashboard and their details", async () => {
  const token = await sign(key, goodClaims());
  const page = await call("/", { token });
  assert.equal(page.status, 200);
  assert.equal(page.body, "<h1>dashboard</h1>");
  assert.equal(page.headers.get("cache-control"), "no-store");
  assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);

  const me = await call("/api/me", { token });
  assert.deepEqual(JSON.parse(me.body), { email: "owner@example.com", version: "1.2.3", apiTokenReady: false });
});

test("nothing is served without a valid owner login", async () => {
  const owner = await sign(key, goodClaims());
  const stranger = await sign(key, goodClaims({ email: "someone-else@example.com" }));
  const refused = [
    await call("/"),
    await call("/api/me"),
    await call("/", { token: "a.b.c" }),
    // A real login for this application, by a person who is not the owner.
    await call("/", { token: stranger }),
    await call("/api/me", { token: stranger }),
    // The owner, arriving at an address the login rule does not cover.
    await call("/", { token: owner, host: "portico.someone.workers.dev" }),
    // A Worker deployed without its settings must not fall open.
    await call("/", { token: owner, env: { ...env, OWNER_EMAIL: "" } }),
    await call("/", { token: owner, env: { ...env, PORTICO_HOSTNAME: "" } }),
    await call("/", { token: owner, env: { ...env, ACCESS_AUD: "" } }),
  ];
  for (const [index, response] of refused.entries()) {
    assert.equal(response.status, 403, `case ${index}`);
    assert.equal(response.body, "Forbidden", `case ${index}`);
  }
});

test("unknown methods and paths are refused", async () => {
  const token = await sign(key, goodClaims());
  assert.equal((await call("/api/me", { token, method: "PUT" })).status, 405);
  // A change without the dashboard's own origin is refused before it is even routed.
  assert.equal((await call("/api/me", { token, method: "POST" })).status, 403);
  assert.equal((await call("/nope", { token })).status, 404);
});
