// Verifies the signed login token Cloudflare Access adds to every request it lets through.
// The Worker treats this as its only identity check, so every failure path must reject.

export interface AccessConfig {
  /** e.g. "example.cloudflareaccess.com", without scheme. */
  teamDomain: string;
  /** The Access application's audience tag. */
  audience: string;
}

export interface AccessIdentity {
  email: string;
  subject: string;
}

export type AccessResult =
  | { ok: true; identity: AccessIdentity }
  | { ok: false; reason: string };

interface Jwk {
  kid: string;
  kty: string;
  alg?: string;
  use?: string;
  n: string;
  e: string;
}

interface KeyCache {
  fetchedAt: number;
  keys: Map<string, CryptoKey>;
}

const CLOCK_SKEW_SECONDS = 60;
const KEYS_MAX_AGE_MS = 60 * 60 * 1000;
// Fetches of the keys are at least this far apart, so forged tokens with made-up key ids
// cannot make the Worker hammer the keys endpoint.
const KEYS_MIN_REFETCH_MS = 30 * 1000;

const caches = new Map<string, KeyCache>();
// When a fetch was last started, whether or not it worked. Throttling on this, not on the
// last success, keeps an outage of the keys endpoint from turning every request into a fetch.
const attempts = new Map<string, number>();
const pending = new Map<string, Promise<KeyCache | null>>();

export type KeyFetcher = (url: string) => Promise<Response>;

function base64UrlToBytes(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

function parseJsonSegment(segment: string): Record<string, unknown> | null {
  const bytes = base64UrlToBytes(segment);
  if (!bytes) return null;
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

async function loadKeys(teamDomain: string, fetcher: KeyFetcher, now: number): Promise<KeyCache | null> {
  const response = await fetcher(`https://${teamDomain}/cdn-cgi/access/certs`);
  if (!response.ok) return null;
  const body = (await response.json()) as { keys?: Jwk[] };
  const keys = new Map<string, CryptoKey>();
  for (const jwk of body.keys ?? []) {
    if (jwk.kty !== "RSA" || !jwk.kid) continue;
    // Skip keys published for another algorithm or for encryption.
    if ((jwk.alg && jwk.alg !== "RS256") || (jwk.use && jwk.use !== "sig")) continue;
    try {
      const key = await crypto.subtle.importKey(
        "jwk",
        { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
        { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
        false,
        ["verify"],
      );
      keys.set(jwk.kid, key);
    } catch {
      // One unusable entry must not discard the usable ones.
    }
  }
  if (keys.size === 0) return null;
  const cache = { fetchedAt: now, keys };
  caches.set(teamDomain, cache);
  return cache;
}

/** Starts one fetch per team at a time; concurrent callers share it. */
function refresh(teamDomain: string, fetcher: KeyFetcher, now: number): Promise<KeyCache | null> {
  let inFlight = pending.get(teamDomain);
  if (!inFlight) {
    attempts.set(teamDomain, now);
    inFlight = loadKeys(teamDomain, fetcher, now)
      .catch(() => null)
      .finally(() => pending.delete(teamDomain));
    pending.set(teamDomain, inFlight);
  }
  return inFlight;
}

async function keyFor(
  teamDomain: string,
  kid: string,
  fetcher: KeyFetcher,
  now: number,
): Promise<CryptoKey | null> {
  let cache = caches.get(teamDomain) ?? null;
  const fresh = cache !== null && now - cache.fetchedAt <= KEYS_MAX_AGE_MS;
  const lastAttempt = attempts.get(teamDomain);
  const mayFetch = pending.has(teamDomain) || lastAttempt === undefined || now - lastAttempt > KEYS_MIN_REFETCH_MS;
  // An unknown key id triggers a fetch so rotation is picked up.
  if ((!fresh || !cache?.keys.has(kid)) && mayFetch) {
    cache = (await refresh(teamDomain, fetcher, now)) ?? cache;
  }
  // Keys older than the maximum age are never used, even if the endpoint is down.
  if (!cache || now - cache.fetchedAt > KEYS_MAX_AGE_MS) return null;
  return cache.keys.get(kid) ?? null;
}

export function resetKeyCacheForTests(): void {
  caches.clear();
  attempts.clear();
  pending.clear();
}

export async function verifyAccessToken(
  token: string | null,
  config: AccessConfig,
  fetcher: KeyFetcher = (url) => fetch(url),
  nowMs: number = Date.now(),
): Promise<AccessResult> {
  if (!config.teamDomain || !config.audience) return { ok: false, reason: "not-configured" };
  if (!token) return { ok: false, reason: "missing-token" };

  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "malformed" };
  const [headerPart, payloadPart, signaturePart] = parts as [string, string, string];

  const header = parseJsonSegment(headerPart);
  const payload = parseJsonSegment(payloadPart);
  const signature = base64UrlToBytes(signaturePart);
  if (!header || !payload || !signature) return { ok: false, reason: "malformed" };

  // Only RS256 is accepted; this also rules out "none" and HMAC confusion.
  if (header.alg !== "RS256" || typeof header.kid !== "string") return { ok: false, reason: "bad-algorithm" };

  const key = await keyFor(config.teamDomain, header.kid, fetcher, nowMs);
  if (!key) return { ok: false, reason: "unknown-key" };

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    signature,
    new TextEncoder().encode(`${headerPart}.${payloadPart}`),
  );
  if (!valid) return { ok: false, reason: "bad-signature" };

  const now = Math.floor(nowMs / 1000);
  if (payload.iss !== `https://${config.teamDomain}`) return { ok: false, reason: "bad-issuer" };

  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(config.audience)) return { ok: false, reason: "bad-audience" };

  if (typeof payload.exp !== "number" || payload.exp + CLOCK_SKEW_SECONDS < now) {
    return { ok: false, reason: "expired" };
  }
  if (typeof payload.nbf === "number" && payload.nbf - CLOCK_SKEW_SECONDS > now) {
    return { ok: false, reason: "not-yet-valid" };
  }
  if (typeof payload.iat === "number" && payload.iat - CLOCK_SKEW_SECONDS > now) {
    return { ok: false, reason: "issued-in-future" };
  }

  // Service tokens carry no email. The dashboard is for people only.
  if (typeof payload.email !== "string" || payload.email === "" || typeof payload.sub !== "string") {
    return { ok: false, reason: "not-a-user" };
  }
  return { ok: true, identity: { email: payload.email, subject: payload.sub } };
}
