-- Corporate Intelligence & Thesis Monitoring (Module 02)
-- User-verified relationships, corporate events, management narrative
-- claims, and intelligence runs. Thesis registry itself reuses
-- investment_theses; graph/contagion analytics are recomputed
-- deterministically from these records.

CREATE TABLE IF NOT EXISTS corporate_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  source_key text NOT NULL,
  target_key text NOT NULL,
  target_name text,
  target_type text,
  relation_type text NOT NULL,
  classification text NOT NULL DEFAULT 'HYPOTHESIS',
  confidence numeric(6,4),
  valid_from date,
  valid_until date,
  evidence_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS corp_relationships_user_symbol_idx
  ON corporate_relationships(user_id, symbol, created_at);

CREATE TABLE IF NOT EXISTS corporate_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  entity_key text NOT NULL,
  title text NOT NULL,
  kind text NOT NULL,
  event_date date,
  publication_date date,
  source_name text NOT NULL DEFAULT 'Input pengguna',
  source_url text,
  excerpt text NOT NULL DEFAULT '',
  confidence numeric(6,4),
  verification_status text NOT NULL DEFAULT 'PENDING',
  financial_implication text,
  project_tag text,
  polarity text NOT NULL DEFAULT 'UNKNOWN',
  data_mode text NOT NULL DEFAULT 'REAL',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS corp_events_user_symbol_idx
  ON corporate_events(user_id, symbol, event_date);

CREATE TABLE IF NOT EXISTS management_narratives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  entity_key text NOT NULL,
  statement text NOT NULL,
  category text NOT NULL DEFAULT 'Business Outlook',
  speaker text,
  publication_date date NOT NULL,
  reporting_period text,
  source_document text NOT NULL,
  source_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mgmt_narratives_user_symbol_idx
  ON management_narratives(user_id, symbol, publication_date);

CREATE TABLE IF NOT EXISTS corporate_intelligence_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  mode text NOT NULL DEFAULT 'REAL',
  engine_version text NOT NULL DEFAULT 'CITM-CORE-v1.0.0',
  input_ref_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence text NOT NULL DEFAULT 'LOW',
  limitations_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS corp_intel_runs_user_symbol_idx
  ON corporate_intelligence_runs(user_id, symbol, created_at);
