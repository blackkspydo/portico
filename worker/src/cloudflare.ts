// The few Cloudflare API calls the dashboard makes with its own narrow token.

export class CloudflareError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface DnsRecord {
  id: string;
  type: string;
  content: string;
  comment?: string | null;
}

export interface IssuedCertificate {
  id: string;
  certificate: string;
  /** Unix seconds. */
  expiresAt: number;
}

export interface Cloudflare {
  accountId: string;
  /** Creates a tunnel that only its machine can run and configure. Returns its ID. */
  createTunnel(name: string, secretBase64: string): Promise<string>;
  /** Cuts a tunnel's connections and deletes it. A tunnel that is already gone is fine. */
  deleteTunnel(id: string): Promise<void>;
  findTunnel(name: string): Promise<string | null>;
  /** Whether a tunnel still exists and has not been deleted. */
  tunnelExists(id: string): Promise<boolean>;
  /** Tunnel ID to status ("healthy", "degraded", "down", "inactive") for tunnels whose name starts with prefix. */
  tunnelStatuses(prefix: string): Promise<Map<string, string>>;

  // --- The domain. Absent pieces of setup make these throw. ---

  /** Every DNS record with exactly this name. */
  dnsFind(hostname: string): Promise<DnsRecord[]>;
  /** Points a name at a tunnel, through Cloudflare. Returns the record's ID. */
  dnsCreate(hostname: string, tunnelId: string, comment: string): Promise<string>;
  dnsRetarget(recordId: string, tunnelId: string): Promise<void>;
  /** A record that is already gone is fine. */
  dnsDelete(recordId: string): Promise<void>;
  /**
   * Makes the firewall rule with this ref block these hostnames for anyone who does not
   * present one of these certificates (SHA-256 fingerprints, lower-case hex). An empty
   * list of hostnames removes the rule. The rule is kept first in the domain's list.
   */
  setCertificateRule(ref: string, hostnames: string[], fingerprints: string[]): Promise<void>;
  /** The hostnames Cloudflare asks visitors' browsers for a certificate on. */
  getCertificateHosts(): Promise<string[]>;
  setCertificateHosts(hostnames: string[]): Promise<void>;
  /** Signs a device's certificate request with the domain's Cloudflare-managed authority. */
  issueCertificate(csr: string, validityDays: number): Promise<IssuedCertificate>;
  /** A certificate that is already revoked or gone is fine. */
  revokeCertificate(id: string): Promise<void>;
}

/** Cloudflare refuses a rule whose expression is longer than this. */
export const MAX_RULE_EXPRESSION = 4096;

/**
 * The firewall expression that keeps hostnames private. Being signed by the domain's
 * certificate authority is not enough: the owner may use that authority for other things.
 * Only the certificates listed here open a service. Values must already be checked.
 */
export function certificateRuleExpression(hostnames: string[], fingerprints: string[]): string {
  const set = (values: string[]) => [...values].sort().map((value) => `"${value}"`).join(" ");
  // With no device at all, nobody gets in.
  // Lower-cased, so a request cannot step around the rule by spelling the name in capitals.
  if (fingerprints.length === 0) return `(lower(http.host) in {${set(hostnames)}})`;
  return (
    `(lower(http.host) in {${set(hostnames)}} and (not cf.tls_client_auth.cert_verified or cf.tls_client_auth.cert_revoked ` +
    `or not cf.tls_client_auth.cert_fingerprint_sha256 in {${set(fingerprints)}}))`
  );
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

const CALL_TIMEOUT_MS = 10_000;
const RULE_PHASE = "http_request_firewall_custom";

export function cloudflareClient(
  token: string,
  accountId: string,
  zoneId: string | undefined,
  fetcher: Fetcher = (url, init) => fetch(url, init),
): Cloudflare {
  const api = "https://api.cloudflare.com/client/v4";
  const base = `${api}/accounts/${encodeURIComponent(accountId)}/cfd_tunnel`;

  const call = <T>(method: string, path: string, body?: unknown) => request<T>(method, base + path, body);
  function zone<T>(method: string, path: string, body?: unknown): Promise<T> {
    if (!zoneId) throw new CloudflareError(503, "this install does not know its domain; run `portico init` again");
    return request<T>(method, `${api}/zones/${encodeURIComponent(zoneId)}${path}`, body);
  }

  async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // An API answer must never be followed somewhere else with the token attached.
      redirect: "manual",
    });
    let parsed: { success?: boolean; result?: T; errors?: { message?: string }[] } | null = null;
    try {
      parsed = await response.json();
    } catch {
      // Not JSON; reported below by status.
    }
    if (!response.ok || !parsed?.success) {
      throw new CloudflareError(response.status, parsed?.errors?.[0]?.message ?? `HTTP ${response.status}`);
    }
    return parsed.result as T;
  }
  const gone = (error: unknown) => error instanceof CloudflareError && error.status === 404;

  return {
    accountId,
    async createTunnel(name, secretBase64) {
      // "local" means the machine's own file decides what the tunnel serves; this
      // dashboard cannot point it at anything.
      const tunnel = await call<{ id: string }>("POST", "", { name, tunnel_secret: secretBase64, config_src: "local" });
      if (!/^[0-9a-f-]{36}$/.test(tunnel.id ?? "")) throw new CloudflareError(502, "Cloudflare returned no tunnel ID");
      return tunnel.id;
    },
    async deleteTunnel(id) {
      const path = `/${encodeURIComponent(id)}`;
      try {
        await call("DELETE", `${path}/connections`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
      try {
        await call("DELETE", path);
      } catch (error) {
        if (!gone(error)) throw error;
      }
    },
    async findTunnel(name) {
      const found = await call<{ id: string; name: string }[]>("GET", `?is_deleted=false&name=${encodeURIComponent(name)}`);
      return found.find((tunnel) => tunnel.name === name)?.id ?? null;
    },
    async tunnelExists(id) {
      try {
        const tunnel = await call<{ deleted_at?: string | null }>("GET", `/${encodeURIComponent(id)}`);
        return !tunnel.deleted_at;
      } catch (error) {
        if (gone(error)) return false;
        throw error;
      }
    },
    async tunnelStatuses(prefix) {
      const statuses = new Map<string, string>();
      const perPage = 1000;
      // One page covers a thousand machines; the limit only guards against a loop.
      for (let page = 1; page <= 20; page++) {
        const found = await call<{ id: string; status: string }[]>(
          "GET",
          `?is_deleted=false&per_page=${perPage}&page=${page}&include_prefix=${encodeURIComponent(prefix)}`,
        );
        for (const tunnel of found) statuses.set(tunnel.id, tunnel.status);
        if (found.length < perPage) break;
      }
      return statuses;
    },
    async dnsFind(hostname) {
      return zone<DnsRecord[]>("GET", `/dns_records?name=${encodeURIComponent(hostname)}&per_page=100`);
    },
    async dnsCreate(hostname, tunnelId, comment) {
      const record = await zone<{ id: string }>("POST", "/dns_records", {
        type: "CNAME",
        name: hostname,
        content: `${tunnelId}.cfargotunnel.com`,
        proxied: true,
        ttl: 1,
        comment,
      });
      if (!record.id) throw new CloudflareError(502, "Cloudflare returned no record ID");
      return record.id;
    },
    async dnsRetarget(recordId, tunnelId) {
      await zone("PATCH", `/dns_records/${encodeURIComponent(recordId)}`, { content: `${tunnelId}.cfargotunnel.com`, proxied: true });
    },
    async dnsDelete(recordId) {
      try {
        await zone("DELETE", `/dns_records/${encodeURIComponent(recordId)}`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
    },
    async setCertificateRule(ref, hostnames, fingerprints) {
      type Ruleset = { id: string; rules?: { id: string; ref?: string; expression?: string; enabled?: boolean; action?: string }[] };
      let ruleset: Ruleset | null = null;
      try {
        ruleset = await zone<Ruleset>("GET", `/rulesets/phases/${RULE_PHASE}/entrypoint`);
      } catch (error) {
        if (!gone(error)) throw error;
      }
      const existing = ruleset?.rules?.find((rule) => rule.ref === ref);
      if (hostnames.length === 0) {
        if (ruleset && existing) await zone("DELETE", `/rulesets/${ruleset.id}/rules/${existing.id}`);
        return;
      }
      const rule = {
        ref,
        action: "block",
        enabled: true,
        description: "Portico: private services open only with a device certificate",
        expression: certificateRuleExpression(hostnames, fingerprints),
      };
      if (!ruleset) {
        // The domain has no custom rules yet. This creates the list with ours in it.
        await zone("PUT", `/rulesets/phases/${RULE_PHASE}/entrypoint`, { rules: [rule] });
      } else if (!existing) {
        // First in the list, so a later rule of the owner's cannot let someone past it.
        await zone("POST", `/rulesets/${ruleset.id}/rules`, { ...rule, position: { index: 1 } });
      } else {
        // A rule moved above ours could let a visitor skip it, so ours goes back to the
        // top. Cloudflare refuses a move to the position a rule already has.
        const first = ruleset.rules?.[0]?.id === existing.id;
        if (!first || existing.expression !== rule.expression || existing.enabled !== true || existing.action !== "block") {
          await zone("PATCH", `/rulesets/${ruleset.id}/rules/${existing.id}`, first ? rule : { ...rule, position: { index: 1 } });
        }
      }
    },
    async getCertificateHosts() {
      const found = await zone<{ hostnames?: string[] | null }>("GET", "/certificate_authorities/hostname_associations");
      return found.hostnames ?? [];
    },
    async setCertificateHosts(hostnames) {
      await zone("PUT", "/certificate_authorities/hostname_associations", { hostnames });
    },
    async issueCertificate(csr, validityDays) {
      const issued = await zone<{ id: string; certificate: string; expires_on: string }>("POST", "/client_certificates", {
        csr,
        validity_days: validityDays,
      });
      const expiresAt = Math.floor(Date.parse(issued.expires_on) / 1000);
      if (!issued.id || !issued.certificate?.includes("BEGIN CERTIFICATE") || !Number.isFinite(expiresAt)) {
        throw new CloudflareError(502, "Cloudflare returned no certificate");
      }
      return { id: issued.id, certificate: issued.certificate, expiresAt };
    },
    async revokeCertificate(id) {
      try {
        await zone("DELETE", `/client_certificates/${encodeURIComponent(id)}`);
      } catch (error) {
        // Cloudflare answers 400 "Certificate is already deleted" for one revoked earlier.
        if (!gone(error) && !(error instanceof CloudflareError && error.status === 400 && /already (deleted|revoked)/i.test(error.message))) throw error;
      }
    },
  };
}
