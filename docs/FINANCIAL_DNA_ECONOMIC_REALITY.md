# Financial DNA & Economic Reality Intelligence — Module 02

One workspace page (`/equity-research/financial-dna`) integrating three engines.
Methodology version: **FDNA-CORE-v1.0.0** (TypeScript core
`src/lib/financialDnaIntelligence.ts` and Python mirror
`python/financial_dna_intelligence.py` implement identical formulas; the page
can cross-check both via *Verifikasi Python*).

## Engines

### A — Financial DNA & Accounting Fingerprint
22 features (revenue/cash conversion, accrual intensity, margins, cost
elasticity, asset intensity/turnover, working-capital days & CCC, capex and
depreciation behavior, rolling revenue volatility). Each feature: formula,
required inputs, availability. Deviation uses **expanding-window robust z**
(median/MAD of prior years only — no look-ahead) with a documented scale
floor of 10%×|median| so near-constant baselines do not explode. Deviation
score = clamp(mean|z| / 4.5 × 100); anomalies at |z| ≥ 2.5; change-point
candidates at |z| ≥ 3. Peer similarity = 100×1/(1+mean normalized distance)
over shared features (needs ≥3 peers × ≥3 shared features).

### B — Economic Reality vs Accounting Reality
Industry-specific required-indicator matrix (mining/manufacturing/consumer/
banking/telecom/energy/generic). Five alignment components with documented
weights (revenue-activity 30%, inventory 20%, capex-capacity 20%,
receivable-cash internal-derived 15%, cost-input 15%), renormalized over
available components; score requires ≥2 components. Estimated revenue =
sales volume × price only when both exist, labelled ESTIMATED with explicit
benchmark≠realized-price assumptions and uncertainty from source reliability.
Production volume is never silently treated as sales volume.

### C — Hidden Capital Consumption
ΔRevenue, ΔEBITDA (only when depreciation exists), ΔCFO, incremental capex +
ΔWC, Growth Capital Intensity, Cash Conversion of Growth (null when
ΔEBITDA ≤ 0), Growth Capital Efficiency, FCF after investment,
capex/depreciation. Maintenance capex is always an **ESTIMATED Low/Base/High
range** (median depreciation ±20% when available, else capex-history
min/median/max) — never an actual. Classification rules are deterministic and
ordered: Cash-Consuming → Deteriorating → Sustainable but Capital Intensive →
Capital Efficient Growth → Insufficient Evidence. Hidden Reinvestment Burden
(0–100) combines capex-growth gap, conversion shortfall, and FCF negativity.

### Integrated score & findings
DNA Stability (100 − deviation) 40% + Economic Consistency 30% + Growth
Capital Efficiency percentile 30%, renormalized over available components;
status Stable / Watchlist / Diverging / Deteriorating / Insufficient
Evidence. Findings use WHAT → WHY → EVIDENCE → EXPLANATION → ALTERNATIVE →
CONFIDENCE/LIMITATIONS → NEXT INVESTIGATION. Scores are pattern statistics,
never fraud probabilities.

## Data actually available in WealthRio today

| Input | Status |
|---|---|
| Statements (INCOME/BALANCE/CASHFLOW) via `/api/market/stocks/:symbol` | Available. Seeded line codes: REVENUE, GROSS_PROFIT (conditional), OPERATING_PROFIT, NET_INCOME, CASH, TOTAL_ASSETS, TOTAL_DEBT, TOTAL_LIABILITIES, TOTAL_EQUITY, CFO, CAPEX (negative sign normalized), FCF |
| Ratios per FY (margins, growth, ROE, DER…) | Available (fallback for margins) |
| Receivables / inventory / payables / depreciation statements | Not in seeded set → dependent DNA features & ΔWC are UNAVAILABLE in real mode (present in SIMULATED scenarios) |
| Company production/sales volumes, realized prices | Not connected → most Engine-B components UNAVAILABLE in real mode; score withheld below 2 components |
| Peer snapshot ratios (same terminal context) | Available for similarity (margin/growth features) |
| Global commodity quotes | Exist (`/api/market/global-macro`) but not mapped per-company; intentionally not presented as company evidence |

Data classification labels: LIVE / REPORTED / DERIVED / ESTIMATED /
SIMULATED / UNAVAILABLE. SIMULATED scenarios A–D (§11 of the blueprint) live
in `DNA_SCENARIOS` and are banner-labelled in the UI; they never mix with
real data.

## Persistence & API (`/api/v1/financial-dna`, all `requireAuth`, user-scoped)

- Table `financial_dna_runs` (migration `drizzle/0008_financial_dna_runs.sql`,
  registered in mockDb) stores each run: symbol, period, engine/model
  version, input reference, output summary, confidence, limitations.
- `POST /runs/:symbol`, `GET /runs/:symbol`, `GET /runs/:symbol/:id`
- `POST /evaluate-python` — deterministic Python mirror via `quant_cli`
  action `financial_dna_evaluate` (stdlib only; no pandas/sklearn needed —
  sample sizes are annual statements, so robust statistics are appropriate;
  PCA/clustering/DTW deliberately not used at this data scale).

## Validation performed
- TS unit tests (`financialDnaIntelligence.test.ts`): scenarios A–D expected
  classifications, unavailable-feature honesty, insufficient-data refusal,
  peer minimum sample, maintenance-range labelling.
- Python unittest (`test_financial_dna_intelligence.py`): same scenarios
  through the Python mirror (parity).
- Server tests (`financialDna.test.ts`): schema fields, migration 0008, routes.

## Limitations / next steps
- Multi-year peer DNA (fetching peer statements) would strengthen similarity
  beyond snapshot ratios.
- Company operational disclosures (production/sales volumes, realized
  prices) need a governed ingestion source before Engine B can score most
  real issuers; until then it correctly reports INSUFFICIENT DATA.
- Quarterly statements, restatement handling, and currency normalization are
  not yet modelled; annual consolidated statements only.
- Backtesting/false-positive measurement requires labelled historical cases
  that do not yet exist in-repo; thresholds are documented heuristics, not
  calibrated probabilities.

## Run / test
```bash
npx tsx --test src/lib/financialDnaIntelligence.test.ts src/server/routes/financialDna.test.ts
python -m unittest test_financial_dna_intelligence   # from python/
npm run build && npm run build:server
```
