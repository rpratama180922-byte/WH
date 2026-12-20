-- Financial DNA & Economic Reality Intelligence (Module 02, Phase B)
-- One row per analysis run so results are re-runnable and historically
-- comparable. DNA features themselves are recomputed deterministically from
-- financial statements; this table stores run identity + output summary.

CREATE TABLE IF NOT EXISTS financial_dna_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  symbol text NOT NULL,
  period_label text NOT NULL DEFAULT 'latest',
  engine_version text NOT NULL DEFAULT 'FDNA-CORE-v1.0.0',
  model_version text NOT NULL DEFAULT 'FDNA-CORE-v1.0.0',
  input_ref_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  output_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  confidence text NOT NULL DEFAULT 'LOW',
  limitations_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS financial_dna_runs_user_symbol_idx
  ON financial_dna_runs(user_id, symbol, created_at);
