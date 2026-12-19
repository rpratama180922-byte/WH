# Market Opportunity Intelligence Hub Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one integrated "Market Opportunity Intelligence Hub" page inside Module 01 that turns real market/sector/stock data into traceable opportunity intelligence (genealogy, economic transmission, expectation gap, competition, lifecycle) with explicit provenance/confidence and no fabricated data.

**Architecture:** Compute a shared `MarketOpportunity` object deterministically from existing real data (`useTerminal()` overview/stocks, existing `buildStockOpportunityCandidates`, sector aggregates). Render one page with executive dashboard + 5 internal tabs; each tab reads the same opportunity records. Missing external inputs (analyst consensus, commodity feed, issuer-level FX exposure) are rendered as `INSUFFICIENT DATA` with explanation, never invented.

**Tech Stack:** React + TypeScript, existing Terminal primitives/charts (ECharts wrappers), existing `useTerminal`/market routes, no new deps/DB migrations.

## Global Constraints
- Keep all existing Module 01 submodules/routes/features working; add only one new hub entry inside Module 01.
- No mock/fabricated market, consensus, exposure, or sensitivity numbers; show `INSUFFICIENT DATA` when absent.
- Deterministic calculations in code; narrative text is evidence-labeled and derived from available numbers.
- Reuse existing opportunity engine/components/charts; no duplicate data pipeline.
- Every insight shows source/period/timestamp/confidence or explicit limitation.

## Review Focus
- Opportunity IDs/names stay consistent across all 5 tabs and executive summary.
- No synthetic consensus/FX/commodity values rendered as real data.
- Missing data path renders `INSUFFICIENT DATA` (not empty broken UI).
- Existing Module 01 tabs/routes still render.
- Calculations handle null/zero/empty arrays without NaN/Infinity.

---

### Task 1: Shared opportunity intelligence model

**Files:**
- Create: `src/lib/marketOpportunityHub.ts`
- Test: `src/lib/marketOpportunityHub.test.ts`

- [ ] **Step 1: Write failing test**
Test `buildMarketOpportunityHub({ stocks, overview, usdIdr, now })` returns: opportunities with stable IDs, 5 capability views, provenance fields, and `INSUFFICIENT_DATA` markers when macro/consensus inputs missing.
- [ ] **Step 2: Run test to verify fail**
Run: `cd C:\Users\ASUS\WH; npx tsx --test src/lib/marketOpportunityHub.test.ts`
- [ ] **Step 3: Implement minimal deterministic builders**
Exports: types (`MarketOpportunity`, `OpportunityEvidence`, `LifecycleStage`, `TransmissionAssessment`, `ExpectationGapAssessment`, `CompetitionAssessment`), `buildMarketOpportunityHub()`. Uses `buildStockOpportunityCandidates` for base ranking; derives sector/market signals from real stocks/overview; marks unavailable fields insufficient.
- [ ] **Step 4: Run test to verify pass**
- [ ] **Step 5: Commit**

### Task 2: Hub page UI

**Files:**
- Create: `src/pages/MarketOpportunityIntelligenceHubPage.tsx`
- Modify: `src/pages/unified/MarketOpportunityModulePage.tsx`

- [ ] **Step 1: Build page**
Executive dashboard (counts by lifecycle, top opportunities, brief, provenance). Internal tabs: Opportunity Genealogy, Economic Transmission, Expectation Gap, Opportunity Competition, Opportunity Lifecycle. Use existing Panels/KPI/chart primitives; SVG/simple node-edge timeline for genealogy/lifecycle; tables/matrix/scatter via ECharts wrappers. All cards show source/confidence/insufficient-data.
- [ ] **Step 2: Wire Module 01 tab**
Add tab id `hub` label "Opportunity Hub" and route `/market-opportunity/hub`; add overview card linking to it; render page when active.
- [ ] **Step 3: Typecheck**
Run: `cd C:\Users\ASUS\WH; npx tsc --noEmit`
- [ ] **Step 4: Commit**

### Task 3: Verify, ship

**Files:**
- Modify as needed from fixes.

- [ ] **Step 1: Run tests**
`npx tsx --test src/lib/marketOpportunityHub.test.ts src/lib/wnie/wnie.test.ts`
- [ ] **Step 2: Build/typecheck clean**
- [ ] **Step 3: Commit and push main**
- [ ] **Step 4: Retag v1.7.16 and build/upload exe** (`npm run electron:build:win`, copy artifacts, `gh release upload ... --clobber`)
- [ ] **Step 5: Report evidence**
