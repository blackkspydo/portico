import assert from "node:assert/strict";

import type { KeyFetcher } from "./access.ts";

export const TEAM = "team.cloudflareaccess.com";
export const AUD = "aud-tag-1";
export const NOW_MS = 1_800_000_000_000;
export const NOW = NOW_MS / 1000;
export const config = { teamDomain: TEAM, audience: AUD };

export const b64url = (input: Uint8Array | string): string =>
  Buffer.from(input).toString("base64url");

export async function makeKey(kid: string) {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { kid, privateKey: pair.privateKey, jwk: { ...jwk, kid } };
}

export type TestKey = Awaited<ReturnType<typeof makeKey>>;

export async function sign(key: TestKey, claims: Record<string, unknown>, header: Record<string, unknown> = {}) {
  const head = b64url(JSON.stringify({ alg: "RS256", kid: key.kid, typ: "JWT", ...header }));
  const body = b64url(JSON.stringify(claims));
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(signature))}`;
}

export const goodClaims = (overrides: Record<string, unknown> = {}) => ({
  iss: `https://${TEAM}`,
  aud: [AUD],
  sub: "user-1",
  email: "owner@example.com",
  iat: NOW - 10,
  nbf: NOW - 10,
  exp: NOW + 600,
  ...overrides,
});

export function fetcherFor(keys: () => TestKey[], counter = { calls: 0 }): KeyFetcher {
  return async (url) => {
    counter.calls++;
    assert.equal(url, `https://${TEAM}/cdn-cgi/access/certs`);
    return new Response(JSON.stringify({ keys: keys().map((k) => k.jwk) }), { status: 200 });
  };
}
