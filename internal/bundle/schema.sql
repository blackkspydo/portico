CREATE TABLE IF NOT EXISTS portico_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO portico_meta (key, value) VALUES ('schema_version', '2') ON CONFLICT(key) DO UPDATE SET value = excluded.value;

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
