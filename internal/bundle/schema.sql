CREATE TABLE IF NOT EXISTS portico_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO portico_meta (key, value) VALUES ('schema_version', '1') ON CONFLICT(key) DO NOTHING;
