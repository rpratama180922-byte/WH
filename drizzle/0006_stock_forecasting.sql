CREATE TABLE IF NOT EXISTS stock_forecast_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_code text NOT NULL,
  symbol text NOT NULL,
  model_family text NOT NULL DEFAULT 'DIRECT_MULTI_HORIZON_LSTM',
  model_artifact_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  horizons_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  benchmarks_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  scenarios_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  walk_forward_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  governance_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  data_quality_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'COMPLETED',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stock_forecast_runs_user_symbol_idx
  ON stock_forecast_runs(user_id, symbol, created_at);
