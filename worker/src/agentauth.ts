import { base64UrlToBytes, sha256Hex } from "./encoding.ts";

// Machines prove who they are by signing each request with their Ed25519 key. These
// requests do not pass through the Cloudflare login, so this check is all that stands
// between the internet and the agent endpoints.

/** How far a machine's clock may differ from Cloudflare's. */
export const CLOCK_SKEW_SECONDS = 300;

export interface Signed {
  timestamp: number;
  nonce: string;
}

export type SignatureResult = { ok: true; signed: Signed } | { ok: false; reason: "malformed" | "clock" | "signature" };

/**
 * The exact bytes a machine signs. The purpose and hostname are part of them, so a
 * signature made for one endpoint kind or one install is useless for another.
 */
export function signingInput(parts: {
  purpose: string;
  method: string;
  host: string;
  path: string;
  subject: string;
  timestamp: string;
  nonce: string;
  bodyHash: string;
}): Uint8Array {
  return new TextEncoder().encode(
    [parts.purpose, parts.method, parts.host, parts.path, parts.subject, parts.timestamp, parts.nonce, parts.bodyHash].join("\n"),
  );
}

export function parsePublicKey(value: string | null): Uint8Array | null {
  if (!value || value.length !== 43) return null;
  const bytes = base64UrlToBytes(value);
  return bytes && bytes.byteLength === 32 ? bytes : null;
}

const TIMESTAMP = /^[0-9]{1,12}$/;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;
const SIGNATURE = /^[A-Za-z0-9_-]{86}$/;

/** Whether the request carries the three signing headers in the right shape. */
export function hasSigningHeaders(request: Request): boolean {
  return (
    TIMESTAMP.test(request.headers.get("x-portico-timestamp") ?? "") &&
    NONCE.test(request.headers.get("x-portico-nonce") ?? "") &&
    SIGNATURE.test(request.headers.get("x-portico-signature") ?? "")
  );
}

/** Whether the request's timestamp is close enough to now. Checked before any database work. */
export function hasFreshTimestamp(request: Request, nowMs: number): boolean {
  return Math.abs(nowMs / 1000 - Number(request.headers.get("x-portico-timestamp"))) <= CLOCK_SKEW_SECONDS;
}

export async function verifySignedRequest(
  request: Request,
  body: Uint8Array,
  options: { purpose: string; host: string; subject: string; publicKey: Uint8Array; nowMs: number },
): Promise<SignatureResult> {
  const timestampText = request.headers.get("x-portico-timestamp") ?? "";
  const nonce = request.headers.get("x-portico-nonce") ?? "";
  const signature = base64UrlToBytes(request.headers.get("x-portico-signature") ?? "");
  if (!hasSigningHeaders(request) || !signature || signature.byteLength !== 64) {
    return { ok: false, reason: "malformed" };
  }
  const timestamp = Number(timestampText);
  if (!hasFreshTimestamp(request, options.nowMs)) return { ok: false, reason: "clock" };

  const input = signingInput({
    purpose: options.purpose,
    method: request.method,
    host: options.host,
    path: new URL(request.url).pathname,
    subject: options.subject,
    timestamp: timestampText,
    nonce,
    bodyHash: await sha256Hex(body),
  });
  try {
    const key = await crypto.subtle.importKey("raw", options.publicKey, { name: "Ed25519" }, false, ["verify"]);
    if (await crypto.subtle.verify({ name: "Ed25519" }, key, signature, input)) {
      return { ok: true, signed: { timestamp, nonce } };
    }
  } catch {
    // A key the runtime will not import is treated like a wrong signature.
  }
  return { ok: false, reason: "signature" };
}
