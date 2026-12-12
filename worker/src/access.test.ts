import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { resetKeyCacheForTests, verifyAccessToken, type KeyFetcher } from "./access.ts";
import { AUD, NOW, NOW_MS, TEAM, config, fetcherFor, goodClaims, makeKey, sign } from "./testkit.ts";

beforeEach(() => resetKeyCacheForTests());

test("accepts a valid token and returns the identity", async () => {
  const key = await makeKey("k1");
  const result = await verifyAccessToken(await sign(key, goodClaims()), config, fetcherFor(() => [key]), NOW_MS);
  assert.deepEqual(result, { ok: true, identity: { email: "owner@example.com", subject: "user-1" } });
});

test("rejects every way a token can be wrong", async () => {
  const key = await makeKey("k1");
  const other = await makeKey("k1");
  const fetcher = fetcherFor(() => [key]);
  const cases: Array<[string, string | null]> = [
    ["missing-token", null],
    ["malformed", "not-a-token"],
    ["bad-audience", await sign(key, goodClaims({ aud: ["someone-else"] }))],
    ["bad-issuer", await sign(key, goodClaims({ iss: "https://evil.cloudflareaccess.com" }))],
    ["expired", await sign(key, goodClaims({ exp: NOW - 120 }))],
    ["expired", await sign(key, goodClaims({ exp: undefined }))],
    ["not-yet-valid", await sign(key, goodClaims({ nbf: NOW + 120 }))],
    ["issued-in-future", await sign(key, goodClaims({ iat: NOW + 120, nbf: undefined }))],
    ["bad-signature", await sign(other, goodClaims())],
    ["bad-algorithm", await sign(key, goodClaims(), { alg: "none" })],
    ["bad-algorithm", await sign(key, goodClaims(), { alg: "HS256" })],
    ["not-a-user", await sign(key, goodClaims({ email: undefined, common_name: "service-token" }))],
  ];
  for (const [reason, token] of cases) {
    assert.deepEqual(await verifyAccessToken(token, config, fetcher, NOW_MS), { ok: false, reason }, reason);
  }
});

test("rejects when the Worker has no Access settings", async () => {
  const key = await makeKey("k1");
  const token = await sign(key, goodClaims({ aud: [""] }));
  const result = await verifyAccessToken(token, { teamDomain: TEAM, audience: "" }, fetcherFor(() => [key]), NOW_MS);
  assert.deepEqual(result, { ok: false, reason: "not-configured" });
});

test("picks up a rotated key, without refetching on every unknown key id", async () => {
  const first = await makeKey("k1");
  const second = await makeKey("k2");
  let published = [first];
  const counter = { calls: 0 };
  const fetcher = fetcherFor(() => published, counter);

  assert.equal((await verifyAccessToken(await sign(first, goodClaims()), config, fetcher, NOW_MS)).ok, true);
  assert.equal(counter.calls, 1);

  published = [second];
  const rotated = await sign(second, goodClaims());
  // Inside the refetch floor an unknown key id is rejected from cache.
  assert.deepEqual(await verifyAccessToken(rotated, config, fetcher, NOW_MS + 5_000), { ok: false, reason: "unknown-key" });
  assert.equal(counter.calls, 1);
  // After it, the new key is fetched and accepted.
  assert.equal((await verifyAccessToken(rotated, config, fetcher, NOW_MS + 31_000)).ok, true);
  assert.equal(counter.calls, 2);
});

test("fails closed when keys cannot be fetched", async () => {
  const key = await makeKey("k1");
  const failing: KeyFetcher = async () => new Response("nope", { status: 503 });
  assert.deepEqual(await verifyAccessToken(await sign(key, goodClaims()), config, failing, NOW_MS), {
    ok: false,
    reason: "unknown-key",
  });
});

test("an outage of the keys endpoint does not turn every request into a fetch", async () => {
  const key = await makeKey("k1");
  const token = await sign(key, goodClaims());
  let calls = 0;
  const failing: KeyFetcher = async () => {
    calls++;
    return new Response("down", { status: 503 });
  };
  await Promise.all([
    verifyAccessToken(token, config, failing, NOW_MS),
    verifyAccessToken(token, config, failing, NOW_MS),
    verifyAccessToken(token, config, failing, NOW_MS + 1_000),
  ]);
  await verifyAccessToken(token, config, failing, NOW_MS + 10_000);
  assert.equal(calls, 1);
  await verifyAccessToken(token, config, failing, NOW_MS + 31_000);
  assert.equal(calls, 2);
});

test("keys past their maximum age are not used when they cannot be refreshed", async () => {
  const key = await makeKey("k1");
  let up = true;
  const fetcher: KeyFetcher = async () =>
    up ? new Response(JSON.stringify({ keys: [key.jwk] })) : new Response("down", { status: 503 });
  assert.equal((await verifyAccessToken(await sign(key, goodClaims()), config, fetcher, NOW_MS)).ok, true);
  up = false;
  const later = NOW_MS + 2 * 60 * 60 * 1000;
  const token = await sign(key, goodClaims({ iat: later / 1000, nbf: later / 1000, exp: later / 1000 + 600 }));
  assert.deepEqual(await verifyAccessToken(token, config, fetcher, later), { ok: false, reason: "unknown-key" });
});

test("ignores published keys that are not RS256 signing keys, and survives a broken one", async () => {
  const good = await makeKey("good");
  const encryption = await makeKey("enc");
  const otherAlg = await makeKey("ps");
  const fetcher: KeyFetcher = async () =>
    new Response(
      JSON.stringify({
        keys: [
          { kty: "RSA", kid: "broken", n: "!!!", e: "AQAB" },
          { ...encryption.jwk, use: "enc" },
          { ...otherAlg.jwk, alg: "PS256" },
          good.jwk,
        ],
      }),
    );
  assert.equal((await verifyAccessToken(await sign(good, goodClaims()), config, fetcher, NOW_MS)).ok, true);
  for (const key of [encryption, otherAlg]) {
    assert.deepEqual(await verifyAccessToken(await sign(key, goodClaims()), config, fetcher, NOW_MS), {
      ok: false,
      reason: "unknown-key",
    });
  }
});
