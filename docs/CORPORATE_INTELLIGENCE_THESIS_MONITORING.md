# Corporate Intelligence & Thesis Monitoring — Module 02

One workspace page (`/equity-research/corporate-thesis`) integrating five
engines over one shared evidence architecture. Methodology:
**CITM-CORE-v1.0.0** (TypeScript core `src/lib/corporateIntelligence.ts` +
Python graph mirror `python/corporate_intelligence.py`, stdlib only).

## Repository audit findings (what was reused, not rebuilt)

| Existing capability | How this workspace uses it |
|---|---|
| Market detail API `GET /api/market/stocks/:symbol` | Shareholder list → OWNS edges; management list → DIRECTOR_OF/COMMISSIONER_OF; subsidiaries → OWNS; corporate actions → events; statements/ratios → narrative financial evidence (via `buildYearFinancials` from Financial DNA lib) |
| Terminal stocks snapshot | Sector peers as graph context entities |
| Smart-money RSS news endpoint | Tier-3 PENDING event candidates (heuristic extraction) |
| Journal theses (`investmentTheses`, context `theses`) | Shown as thesis entries; without structured conditions they correctly evaluate to *Insufficient Evidence* |
| `thesisEvidence` / knowledge graph (Research Workbench) | Not duplicated; new tables only where no analogue existed |
| UI primitives (Panel/KpiMetric/StatusTextBadge), ECharts wrappers, `apiFetch` workspace auth, pythonQuantRunner bridge | Reused as-is |

## The five engines

1. **Corporate Relationship Discovery** — entity resolution (normalized
   legal names/aliases, ambiguous containment refused), BFS multi-hop graph,
   degree centrality, common-neighbor link candidates that are always
   labelled HYPOTHESIS. Evidence classification is computed, not chosen:
   explicit Tier-1/2 → VERIFIED; ≥2 supporting records or Tier≤2 → INDICATED;
   otherwise HYPOTHESIS.
2. **Investment Signal Archaeology** — deterministic keyword event
   extraction from pasted document text (verbatim excerpts, dedupe),
   13-kind taxonomy, sequence classification (CONFIRMED only via shared
   project tag; temporal chains are PROBABLE, never causal).
3. **Corporate Narrative Divergence** — claims scored on Financial (45%) /
   Operational-event (35%) / Temporal (20%) consistency vs Modul 02
   financials; score withheld (INSUFFICIENT DATA) without financial evidence.
4. **Thesis Survival Simulator** — supporting/weakening/invalidation
   conditions evaluated against metrics + events; status by transparent
   rules. Survival Index is an **uncalibrated model estimate**, explicitly
   not an objective probability and not an investment recommendation.
   Reassessment appends to local history; runs snapshot to the database.
5. **Cross-Company Contagion** — rule-based BFS propagation (≤3 hops) with
   channel mapping per relation type and 0.85^hop confidence decay; UNKNOWN
   polarity stays Uncertain; proximity is never presented as proven impact.

## Persistence & API (`/api/v1/corporate-intelligence`, `requireAuth`, user-scoped)

Migration `drizzle/0009_corporate_intelligence.sql` + mockDb registration:

- `corporate_relationships` — user-verified relationships with evidence JSON
- `corporate_events` — corporate events with provenance/confidence/polarity
- `management_narratives` — verbatim management claims with source documents
- `corporate_intelligence_runs` — analysis snapshots (thesis history is
  never overwritten)

Endpoints: `GET /workspace/:symbol`, `POST /relationships/:symbol`,
`POST /events/:symbol`, `POST /narratives/:symbol`, `POST /runs/:symbol`,
`POST /evaluate-python` (Python graph mirror via `quant_cli` action
`corporate_graph_evaluate`).

## Data sources — status

| Source | Status |
|---|---|
| WealthRio market detail (shareholders, management, subsidiaries, corporate actions, statements) | LIVE via existing API |
| Smart-money RSS news | LIVE (Tier 3, PENDING) |
| User-entered relationships/events/claims with excerpts | MANUAL (persisted) |
| IDX disclosure feed, LKPP tenders, BPS/Comtrade volumes, company IR scraping | NOT connected — no legal API assumed; events enter via manual text extraction or stored records, labelled by tier |
| SIMULATED ecosystem (PT Aruna Mineral et al.) | Demo only, banner-labelled `SIMULATION — NOT REAL CORPORATE RELATIONSHIP`, never mixed into real mode |

## Implementation Gap Matrix

| Capability | Existing | Enhanced | New | Verified |
|---|---|---|---|---|
| Entity Resolution | — | — | ● normalized legal/alias resolution, ambiguity refusal | ● unit tests TS+PY |
| Knowledge Graph | ◐ (knowledgeEdges for workbench) | ● derived edges from market detail | ● corporate graph tables + BFS/centrality | ● tests + runtime smoke |
| Event Extraction | — | — | ● deterministic keyword extraction, verbatim excerpts, dedupe, sequences | ● tests |
| Narrative Divergence | ◐ (Modul 02 financials) | ● claims vs financials/events scoring | ● claim registry + matrix | ● tests |
| Thesis Monitoring | ◐ (journal theses) | ● condition evaluation over shared evidence | ● survival simulator + snapshot history | ● tests |
| Event Transmission | — | — | ● rule-based propagation with channels/decay | ● tests TS+PY |
| Evidence Repository | ◐ (thesisEvidence) | ● source tiers 1–4 on every record | ● relationships/events/narratives tables | ● smoke (401/201/200) |
| Temporal Analysis | ◐ (validFrom/Until) | ● bitemporal-ish event/publication dates, 180d emerging window | ● unified evidence timeline | ● tests |

● = implemented in this delivery · ◐ = pre-existing capability reused/extended

## Known limitations
- No live IDX/LKPP/BPS ingestion (see table) — real-mode graph richness
  depends on stored/user-entered evidence plus derived profile edges.
- Event extraction is keyword-heuristic (no OCR/NER model); AI provider can
  be layered later, still draft-only with human review.
- Link prediction is common-neighbor baseline; GNN deliberately not used at
  this dataset size.
- Survival Index is uncalibrated; no backtest corpus exists yet.
- Cross-module sends (M03 valuation assumptions, M06 concentration, M07
  alerts…) are not wired as automated writes — the page exports JSON and
  shares the same underlying APIs, avoiding circular dependencies and
  unapproved strategy changes.

## Run / test
```bash
npx tsx --test src/lib/corporateIntelligence.test.ts src/server/routes/corporateIntelligence.test.ts
python -m unittest test_corporate_intelligence   # from python/
npm run build && npm run build:server
```
