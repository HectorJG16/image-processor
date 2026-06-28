CREATE TABLE IF NOT EXISTS jobs (
  id          UUID PRIMARY KEY,
  status      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL,
  retry_count INT NOT NULL DEFAULT 0,
  input_key   TEXT NOT NULL,
  output_key  TEXT,
  error       TEXT,
  params      JSONB
);
