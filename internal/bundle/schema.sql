CREATE TABLE IF NOT EXISTS portico_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO portico_meta (key, value) VALUES ('schema_version', '3') ON CONFLICT(key) DO UPDATE SET value = excluded.value;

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
