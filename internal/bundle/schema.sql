CREATE TABLE IF NOT EXISTS portico_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO portico_meta (key, value) VALUES ('schema_version', '5') ON CONFLICT(key) DO UPDATE SET value = excluded.value;

CREATE TABLE IF NOT EXISTS machines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  public_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active')),
  created_at INTEGER NOT NULL,
  approved_at INTEGER,
  last_seen_at INTEGER
);

CREATE TABLE IF NOT EXISTS pairing_codes (
  code_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

DROP TABLE IF EXISTS pairing_failures;

CREATE TABLE IF NOT EXISTS agent_nonces (
  machine_id TEXT NOT NULL,
  nonce TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (machine_id, nonce)
);
CREATE INDEX IF NOT EXISTS agent_nonces_expiry ON agent_nonces (expires_at);

-- An earlier, unreleased layout.
DROP TABLE IF EXISTS machine_tunnels;

-- One tunnel per machine, and the record of work in progress on it. A row is written
-- before Cloudflare is asked for anything, so a tunnel can never exist without one.
-- Only a hash of the tunnel's secret is kept; the secret itself stays on the machine.
--   creating: a request holds the row (op_id) and is talking to Cloudflare
--   ready:    tunnel_id is the machine's working tunnel
--   failed:   the last request did not finish; the next one starts over
--   removing: the machine was removed and its tunnel still has to be deleted
CREATE TABLE IF NOT EXISTS tunnels (
  machine_id TEXT PRIMARY KEY,
  tunnel_id TEXT,
  secret_hash TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('creating', 'ready', 'failed', 'removing')),
  op_id TEXT,
  started_at INTEGER NOT NULL
);

-- What each machine's agent last said about itself: its version and the web services it
-- sees listening. found_json is a checked and bounded JSON array.
CREATE TABLE IF NOT EXISTS machine_reports (
  machine_id TEXT PRIMARY KEY,
  agent_version TEXT,
  found_json TEXT NOT NULL,
  reported_at INTEGER NOT NULL
);

-- A service: a port on a machine's localhost with an address of its own.
--   access:        private = only with a device certificate; public = anyone with the link
--   public_until:  when a public service turns private again by itself
--   gated:         1 once Cloudflare is known to have the certificate rule covering this
--                  hostname. A private service is not served and has no address before.
--   serve_after:   a private service gets no address before this, so the certificate
--                  rule has taken effect by the time the address works
--   dns_record_id: the address's DNS record; dns_tunnel_id: the tunnel it points at
--   dns_claim_at:  when a request last started changing the address, so two do not at once
--   dns_problem:   why the address could not be made, if it could not
--   agent_ok / agent_problem: what the machine last reported about serving it
--   agent_port / agent_scheme: what the machine says this hostname leads to. The address
--                  is made only once this matches, so it never leads to an older service.
--   state:         removing = deleted by the owner; its DNS record still has to go
CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  machine_id TEXT NOT NULL,
  name TEXT NOT NULL UNIQUE,
  hostname TEXT NOT NULL UNIQUE,
  port INTEGER NOT NULL,
  scheme TEXT NOT NULL CHECK (scheme IN ('http', 'https')),
  access TEXT NOT NULL CHECK (access IN ('private', 'public')),
  public_until INTEGER,
  gated INTEGER NOT NULL DEFAULT 0,
  serve_after INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('active', 'removing')),
  dns_record_id TEXT,
  dns_tunnel_id TEXT,
  dns_claim_at INTEGER,
  dns_problem TEXT,
  agent_ok INTEGER,
  agent_problem TEXT,
  agent_port INTEGER,
  agent_scheme TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS services_machine ON services (machine_id);

-- A device is a certificate that opens private services. The key never reaches here.
--   issuing:     a place held while Cloudflare signs the certificate
--   revoking:    the owner revoked it; Cloudflare still has to be told
--   fingerprint: SHA-256 of the certificate. Only certificates listed in the firewall
--                rule by fingerprint open a private service.
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('device', 'shared')),
  cert_id TEXT,
  fingerprint TEXT,
  state TEXT NOT NULL CHECK (state IN ('issuing', 'active', 'revoking')),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- Single-use codes that let a new device ask for a certificate without a login.
CREATE TABLE IF NOT EXISTS device_invites (
  code_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

-- A new device's request, waiting for the owner. poll_hash is the hash of a secret only
-- that device holds, which it uses to collect the answer.
CREATE TABLE IF NOT EXISTS device_requests (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  csr TEXT NOT NULL,
  match_code TEXT NOT NULL,
  poll_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'refused')),
  certificate TEXT,
  device_id TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- One holder at a time for work that rewrites a shared Cloudflare setting.
CREATE TABLE IF NOT EXISTS locks (
  name TEXT PRIMARY KEY,
  op_id TEXT NOT NULL,
  taken_at INTEGER NOT NULL
);
