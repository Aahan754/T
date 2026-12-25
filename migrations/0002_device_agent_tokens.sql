-- Apply once to databases created before device pairing was introduced.
ALTER TABLE devices ADD COLUMN agent_token_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_devices_agent_token_hash ON devices(agent_token_hash);
