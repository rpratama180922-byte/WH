# WealthRio Narrative Infographic Engine (WNIE)

Institutional narrative-infographic layer built on **AntV Infographic**
(`@antv/infographic` 0.2.20, verified compatible: 276 registered templates)
on top of WealthRio's existing Aurum design system. No second chart engine,
no new top-level menu, no fabricated data.

## 1. Repository audit findings

- Visualization stack already present: ECharts 6 (`Financial*Chart` ×11),
  Recharts, Plotly, TradingView Lightweight-Charts, D3, Motion/jsPDF.
  AntV Infographic is used only for declarative narrative infographics;
  time-series/trading charts stay on ECharts/Lightweight-Charts.
- Data sources: `/api/market/stocks/:symbol` returns statements + backend
  ratios + dividends; portfolio/risk/quant modules expose their own engines
  (`quantExpansion`, `quantModels`, `chartEngine` builders).
- Existing narrative assets: `buildFundamentalNarrativeReport`
  (`FundamentalNarrativePanel`), `QuantInsightPanel`, daily brief panels.
  WNIE complements them with structured, exportable infographics.
- Exporters already existed (`exportToCSV`, SVG/PNG download helpers in
  `chartEngine.ts`, jsPDF); WNIE reuses them.

## 2. Architecture

```
Data sources → Normalization (MetricRef) → Metric engine (deterministic)
→ Insight rules → Narrative (SCQA + WHAT/WHY/SO WHAT/NOW WHAT)
→ Template selection → AntV DSL adapter → AntV renderer (lazy) → Export
```

Files:

| File | Role |
|---|---|
| `src/lib/wnie/types.ts` | `MetricRef`, `InsightFinding`, `NarrativeObject`, `WnieSpec` schemas with period/unit/source/quality/method |
| `src/lib/wnie/metricEngine.ts` | `pctChange`, `marginPct`, `ratio`, formatters — null-safe, zero-denominator-safe |
| `src/lib/wnie/narrativeEngine.ts` | Rule-based findings (divergence, margin expansion/compression, leverage, cash conversion) + SCQA/WWNW narrative that cites source numbers and refuses invented causality |
| `src/lib/wnie/templates.ts` | Template registry (7 WNIE templates over verified AntV ids) + `selectTemplate(objective)` |
| `src/lib/wnie/adapter.ts` | `WnieSpec → AntV DSL` (Aurum palette, semantic icons, null metrics dropped) |
| `src/lib/wnie/specBuilder.ts` | Equity adapter: statements + backend ratios → spec |
| `src/components/infographic/InfographicCanvas.tsx` | Lazy AntV renderer with loading/error/retry, instance handle for export |
| `src/components/infographic/NarrativeInfographicPanel.tsx` | 3-panel workspace: metrics + drill-down, canvas + narrative blocks, template/text editing + SVG/PNG/PDF/copy/fullscreen export |

## 3. Templates (verified in installed AntV 0.2.20)

KPI strip (`list-row-horizontal-icon-arrow`), two-period comparison
(`compare-binary-horizontal-simple-fold`, exactly two roots), driver chain
(`sequence-ascending-steps`), trend (`chart-line-plain-text`), composition
(`chart-pie-donut-plain-text`), hierarchy
(`hierarchy-tree-curved-line-rounded-rect-node`), thesis/SWOT (`compare-swot`).
Selection is by analytical objective (single KPI / comparison / history /
process / hierarchy / composition / drivers / thesis), not number shape.

## 4. Module integration status

| Module | Status |
|---|---|
| Equity Research (Fair Value Lab) | **Pilot live**: `NarrativeInfographicPanel` under `FundamentalNarrativePanel`, fed by real statements/ratios (`buildEquityStorySpec`) |
| Market Opportunity | Engine ready; adapter target: `MarketPages` sector/breadth data |
| Quant & Trading Lab | Engine ready; adapter target: backtest summary outputs (`QuantLabPage`) |
| Smart Money & Flow | Engine ready; adapter target: broker/flow aggregates (`SmartMoneyLabPage`) |
| Portfolio & Risk Office | Engine ready; bridge exists (`buildPortfolioAttributionWaterfall`); adapter target: `RiskPage` composition/concentration |
| Decision & AI Command | Engine ready; SCQA narrative aligns with `FundamentalNarrativePanel`. Prompt-driven AI DSL generation (§12 of brief) is **roadmap** — deterministic engine ships first so numbers are never AI-invented |
| Data & Governance | Engine ready; adapter target: lineage/quality panels (`SystemAtlasPage`) |

Each remaining module needs only a `specBuilder`-style adapter mapping its
existing payload to `MetricRef[]`; rendering, narrative, templates and export
are shared.

## 5. Data integrity rules enforced

- Null/zero-denominator inputs produce `null`, rendered as unavailable — never synthesized.
- Growth/margin/ROE/DER values are taken from the backend ratio engine verbatim; only amount change % is computed locally via `pctChange`.
- WHY text states missing causal evidence explicitly instead of inventing causes; limitations are listed in the panel.
- Absolute amounts keep currency/unit/period in every DSL item (`desc`) and in the drill-down detail (comparison, method, source).

## 6. Testing results

- `src/lib/wnie/wnie.test.ts`: 8/8 pass (metric guards, divergence narrative cites both numbers, no fabricated causality, DSL head/palette, comparison has exactly two roots, empty-data → null spec, template selection).
- `src/lib/chartEngine.test.ts`: 7/7 pass (no regression).
- `tsc --noEmit`: clean. `vite build`: clean; AntV templates confirmed in dist chunks; renderer is dynamic-imported (lazy).

## 7. Known limitations / roadmap

1. AI prompt → DSL generation (§12) not yet wired; panel text editing is manual/local.
2. Six modules await their data adapters (engine + workspace are shared and ready).
3. AntV `editable` editor mode is available in the library but the panel uses controlled re-render on text edits instead of direct canvas editing.
4. No browser-based visual smoke test in CI; canvas has loading/error/retry states and the pilot only mounts with real data.
