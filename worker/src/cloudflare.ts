// The few Cloudflare API calls the dashboard makes with its own narrow token.

export class CloudflareError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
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
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export function cloudflareClient(token: string, accountId: string, fetcher: Fetcher = (url, init) => fetch(url, init)): Cloudflare {
  const base = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/cfd_tunnel`;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetcher(base + path, {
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
  };
}
