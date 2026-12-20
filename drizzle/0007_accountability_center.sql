-- Investment Intelligence & Accountability Center (Phase B)
-- management_commitments is the only genuinely new entity; accountability
-- snapshots keep score history traceable; intelligence_audit_logs records
-- every user action. Evidence links continue to live in thesis_evidence /
-- knowledge_edges and the thesis registry in investment_theses (no duplicates).

CREATE TABLE IF NOT EXISTS management_commitments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  company_name text,
  statement text NOT NULL,
  source_document text NOT NULL,
  source_url text,
  publication_date date NOT NULL,
  statement_date date,
  speaker text,
  category text NOT NULL DEFAULT 'OTHER_STRATEGIC',
  commitment_type text NOT NULL DEFAULT 'GUIDANCE',
  target_metric text,
  baseline_value numeric(24,6),
  target_value numeric(24,6),
  target_unit text,
  target_deadline date,
  confidence_language text,
  verification_method text,
  expected_impact text,
  revision_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'NEEDS_REVIEW',
  fulfillment_pct numeric(6,2),
  evidence_status text NOT NULL DEFAULT 'MISSING',
  source_type text NOT NULL DEFAULT 'MANUAL',
  needs_review boolean NOT NULL DEFAULT true,
  review_status text NOT NULL DEFAULT 'PENDING',
  raw_extract_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mgmt_commitments_user_symbol_idx
  ON management_commitments(user_id, symbol, created_at);
CREATE INDEX IF NOT EXISTS mgmt_commitments_deadline_idx
  ON management_commitments(target_deadline);

CREATE TABLE IF NOT EXISTS accountability_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  credibility_score numeric(6,2),
  credibility_status text NOT NULL DEFAULT 'INSUFFICIENT_EVIDENCE',
  components_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  kpis_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  engine_summary_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  methodology_version text NOT NULL DEFAULT 'IAC-CORE-v1.0.0',
  data_classification text NOT NULL DEFAULT 'UNVERIFIED',
  verifiable_count integer NOT NULL DEFAULT 0,
  calculated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS accountability_snapshots_user_symbol_idx
  ON accountability_snapshots(user_id, symbol, calculated_at);

CREATE TABLE IF NOT EXISTS intelligence_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL DEFAULT 'GENERAL',
  entity_id text,
  detail_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS intel_audit_user_symbol_idx
  ON intelligence_audit_logs(user_id, symbol, created_at);
