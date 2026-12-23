import type { LedgerReconciliationResult, LedgerTransaction, ReconciledHolding } from './finance.ts';
import { isValidTheoryIdFormat } from './investmentTheoriesLoader.ts';

export type ClinicSeverity = 'high' | 'medium' | 'enrichment';
export type ClinicTriageStatus = 'open' | 'resolved' | 'dismissed';
export type ClinicFilterMode = 'all' | 'open' | 'completed' | 'dismissed';

export interface ClinicPortfolioInput {
  id: string;
  name: string;
  strategyType?: string;
  costBasisMethod?: string;
  targets?: Array<{ symbol: string; targetWeightPct: number }>;
  transactions?: LedgerTransaction[];
  summary: Pick<
    LedgerReconciliationResult,
    | 'cashBalance'
    | 'equityValue'
    | 'totalValue'
    | 'realizedPnl'
    | 'unrealizedPnl'
    | 'dividendIncome'
    | 'totalReturnPct'
    | 'holdings'
  >;
}

export interface ClinicStockInput {
  symbol: string;
  name?: string;
  sector?: string;
  fundamentals?: {
    per?: number | null;
    pbv?: number | null;
    roePct?: number | null;
    der?: number | null;
    dividendYieldPct?: number | null;
    payoutRatioPct?: number | null;
    freeCashFlow?: number | null;
  } | null;
  technicals?: {
    rsi14?: number | null;
    deathCross?: boolean;
    goldenCross?: boolean;
    momentum20dPct?: number | null;
  } | null;
}

export interface ClinicRiskThresholds {
  maxSingleStockPct?: number;
  maxSectorPct?: number;
  maxDrawdownPct?: number;
}

export interface PortfolioClinicSnapshot {
  portfolioId: string | null;
  portfolioName: string;
  strategyType: string;
  isEmptyPortfolio: boolean;
  totalValueIdr: number;
  equityValueIdr: number;
  cashBalanceIdr: number;
  cashWeightPct: number;
  holdingsCount: number;
  topHoldingSymbol: string | null;
  topHoldingWeightPct: number;
  topSectorName: string | null;
  topSectorWeightPct: number;
  distinctSectorsCount: number;
  unrealizedPnlPct: number | null;
  largestLoserSymbol: string | null;
  largestLoserPct: number | null;
  largestGainerSymbol: string | null;
  largestGainerPct: number | null;
  hasTargetAllocation: boolean;
  maxTargetDriftPct: number;
}

export interface PrescribedTheoryRef {
  theoryId: string;
  fallbackTitle: string;
  relevanceNote: string;
  isMastered: boolean;
}

export interface PortfolioTheoryPrescription {
  ruleId: string;
  severity: ClinicSeverity;
  categoryLabel: string;
  title: string;
  evidenceSummary: string;
  whyItMatters: string;
  affectedSymbols: string[];
  recommendedTheories: PrescribedTheoryRef[];
  relatedScenarioId?: string;
  relatedCaseId?: string;
  suggestedTutorSymbol?: string | null;
  triageStatus: ClinicTriageStatus;
  personalNote: string;
  noteUpdatedAtIso: string | null;
  masteredCount: number;
  allTheoriesMastered: boolean;
  isCompleted: boolean;
  isStarterGuide?: boolean;
}

export interface ClinicEntryRecord {
  status: ClinicTriageStatus;
  note: string;
  updatedAtIso: string;
}

export interface TheoryClinicState {
  entries: Record<string, ClinicEntryRecord>;
  updatedAtIso: string;
}

export interface PortfolioClinicEvaluation {
  snapshot: PortfolioClinicSnapshot;
  prescriptions: PortfolioTheoryPrescription[];
  counts: {
    total: number;
    open: number;
    highOpen: number;
    mediumOpen: number;
    enrichmentOpen: number;
    completed: number;
    dismissed: number;
  };
}

export const CLINIC_STORAGE_KEY = 'wealthrio.theory-hub.clinic.v1';
const MAX_CLINIC_ENTRIES = 40;
const MAX_NOTE_LENGTH = 400;
const MAX_ENTRIES_JSON_CHARS = 19_500;
const RULE_ID_PATTERN = /^[a-z0-9_-]{2,48}$/;

const BANK_TICKER_SET = new Set([
  'BBCA',
  'BBRI',
  'BMRI',
  'BBNI',
  'BRIS',
  'ARTO',
  'BBTN',
  'BNGA',
  'NISP',
  'BDMN',
  'BTPS',
  'BNLI',
  'MEGA',
  'PNBN',
  'BBYB',
  'BANK',
  'AGRO',
]);

const COMMODITY_TICKER_SET = new Set([
  'ADRO',
  'PTBA',
  'ITMG',
  'BYAN',
  'HRUM',
  'INDY',
  'BUMI',
  'ANTM',
  'INCO',
  'MDKA',
  'AMMN',
  'UNTR',
  'MEDC',
  'PGAS',
  'AKRA',
  'ELSA',
  'MBMA',
  'NCKL',
  'TINS',
  'AALI',
  'LSIP',
  'TAPG',
]);

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function fmtPctId(val: number): string {
  return `${val.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function isFinancialSector(sectorName: string | null | undefined, symbol: string): boolean {
  const s = (sectorName ?? '').toLowerCase();
  if (BANK_TICKER_SET.has(symbol.toUpperCase())) return true;
  return (
    s.includes('keuangan') ||
    s.includes('bank') ||
    s.includes('finance') ||
    s.includes('financial') ||
    s.includes('asuransi') ||
    s.includes('pembiayaan')
  );
}

function isCommoditySector(sectorName: string | null | undefined, symbol: string): boolean {
  const s = (sectorName ?? '').toLowerCase();
  if (COMMODITY_TICKER_SET.has(symbol.toUpperCase())) return true;
  return (
    s.includes('energi') ||
    s.includes('energy') ||
    s.includes('bahan baku') ||
    s.includes('basic material') ||
    s.includes('pertambangan') ||
    s.includes('mining') ||
    s.includes('komoditas') ||
    s.includes('perkebunan')
  );
}

export function sanitizeClinicRuleId(raw: string): string {
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return clean.slice(0, 48);
}

export function sanitizeClinicNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').slice(0, MAX_NOTE_LENGTH);
}

export function createEmptyClinicState(): TheoryClinicState {
  return {
    entries: {},
    updatedAtIso: new Date(0).toISOString(),
  };
}

export function parseClinicEntriesSafe(rawJson: unknown): Record<string, ClinicEntryRecord> {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return {};
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, ClinicEntryRecord> = {};
    const entries = Object.entries(parsed as Record<string, unknown>);
    for (const [rawKey, rawVal] of entries.slice(0, MAX_CLINIC_ENTRIES)) {
      const ruleId = sanitizeClinicRuleId(rawKey);
      if (!ruleId || !RULE_ID_PATTERN.test(ruleId)) continue;
      if (!rawVal || typeof rawVal !== 'object' || Array.isArray(rawVal)) continue;
      const obj = rawVal as Record<string, unknown>;
      const status: ClinicTriageStatus =
        obj.status === 'resolved' || obj.status === 'dismissed' || obj.status === 'open'
          ? obj.status
          : 'open';
      const note = sanitizeClinicNote(obj.note);
      const updatedAtIso =
        typeof obj.updatedAtIso === 'string' && obj.updatedAtIso.trim().length >= 8
          ? obj.updatedAtIso.trim().slice(0, 40)
          : new Date().toISOString();
      if (status === 'open' && !note.trim()) continue;
      out[ruleId] = { status, note, updatedAtIso };
    }
    return out;
  } catch {
    return {};
  }
}

export function serializeClinicEntriesSafe(entries: Record<string, ClinicEntryRecord>): {
  entriesJson: string;
  entryCount: number;
} {
  const cleaned: Record<string, ClinicEntryRecord> = {};
  const sorted = Object.entries(entries)
    .filter(([key, val]) => {
      const safeKey = sanitizeClinicRuleId(key);
      if (!safeKey || !RULE_ID_PATTERN.test(safeKey) || !val) return false;
      return val.status !== 'open' || val.note.trim().length > 0;
    })
    .sort((a, b) => Date.parse(b[1].updatedAtIso || '') - Date.parse(a[1].updatedAtIso || ''))
    .slice(0, MAX_CLINIC_ENTRIES);

  for (const [key, val] of sorted) {
    const safeKey = sanitizeClinicRuleId(key);
    cleaned[safeKey] = {
      status: val.status === 'resolved' || val.status === 'dismissed' ? val.status : 'open',
      note: sanitizeClinicNote(val.note),
      updatedAtIso: (val.updatedAtIso || new Date().toISOString()).slice(0, 40),
    };
  }

  let json = JSON.stringify(cleaned);
  if (json.length > MAX_ENTRIES_JSON_CHARS) {
    const trimmed: Record<string, ClinicEntryRecord> = {};
    for (const [k, v] of Object.entries(cleaned)) {
      const candidate = { ...trimmed, [k]: v };
      const str = JSON.stringify(candidate);
      if (str.length > MAX_ENTRIES_JSON_CHARS) break;
      trimmed[k] = v;
    }
    json = JSON.stringify(trimmed);
    return { entriesJson: json, entryCount: Object.keys(trimmed).length };
  }

  return { entriesJson: json, entryCount: Object.keys(cleaned).length };
}

export function loadLocalClinicState(): TheoryClinicState {
  if (typeof window === 'undefined') return createEmptyClinicState();
  try {
    const raw = window.localStorage.getItem(CLINIC_STORAGE_KEY);
    if (!raw) return createEmptyClinicState();
    const parsed = JSON.parse(raw) as { entries?: unknown; updatedAtIso?: unknown };
    const entries = parseClinicEntriesSafe(JSON.stringify(parsed?.entries ?? {}));
    const updatedAtIso =
      typeof parsed?.updatedAtIso === 'string' && parsed.updatedAtIso.trim()
        ? parsed.updatedAtIso
        : new Date(0).toISOString();
    return { entries, updatedAtIso };
  } catch {
    return createEmptyClinicState();
  }
}

export function saveLocalClinicState(state: TheoryClinicState): void {
  if (typeof window === 'undefined') return;
  try {
    const { entriesJson } = serializeClinicEntriesSafe(state.entries);
    window.localStorage.setItem(
      CLINIC_STORAGE_KEY,
      JSON.stringify({
        entries: JSON.parse(entriesJson) as Record<string, ClinicEntryRecord>,
        updatedAtIso: state.updatedAtIso,
      })
    );
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function updateClinicEntry(
  prev: TheoryClinicState,
  ruleId: string,
  patch: Partial<Pick<ClinicEntryRecord, 'status' | 'note'>>,
  nowIso = new Date().toISOString()
): TheoryClinicState {
  const safeId = sanitizeClinicRuleId(ruleId);
  if (!safeId) return prev;
  const existing = prev.entries[safeId];
  const nextStatus: ClinicTriageStatus = patch.status ?? existing?.status ?? 'open';
  const nextNote = patch.note !== undefined ? sanitizeClinicNote(patch.note) : existing?.note ?? '';
  const nextEntries = { ...prev.entries };

  if (nextStatus === 'open' && nextNote.trim().length === 0) {
    delete nextEntries[safeId];
  } else {
    nextEntries[safeId] = {
      status: nextStatus,
      note: nextNote,
      updatedAtIso: nowIso,
    };
  }

  return {
    entries: nextEntries,
    updatedAtIso: nowIso,
  };
}

export function mergeTheoryClinicStates(
  local: TheoryClinicState,
  cloud: TheoryClinicState | null
): TheoryClinicState {
  if (!cloud) return local;
  const mergedEntries: Record<string, ClinicEntryRecord> = { ...cloud.entries };

  for (const [ruleId, localEntry] of Object.entries(local.entries)) {
    const cloudEntry = mergedEntries[ruleId];
    if (!cloudEntry) {
      mergedEntries[ruleId] = localEntry;
      continue;
    }
    const localTs = Date.parse(localEntry.updatedAtIso || '');
    const cloudTs = Date.parse(cloudEntry.updatedAtIso || '');
    if (Number.isNaN(cloudTs) || (!Number.isNaN(localTs) && localTs >= cloudTs)) {
      mergedEntries[ruleId] = localEntry;
    }
  }

  const localTopTs = Date.parse(local.updatedAtIso || '');
  const cloudTopTs = Date.parse(cloud.updatedAtIso || '');
  const updatedAtIso =
    Number.isNaN(cloudTopTs) || (!Number.isNaN(localTopTs) && localTopTs >= cloudTopTs)
      ? local.updatedAtIso
      : cloud.updatedAtIso;

  return {
    entries: mergedEntries,
    updatedAtIso: updatedAtIso || new Date().toISOString(),
  };
}

interface RawRuleCandidate {
  ruleId: string;
  severity: ClinicSeverity;
  categoryLabel: string;
  title: string;
  evidenceSummary: string;
  whyItMatters: string;
  affectedSymbols: string[];
  recommendedTheories: Array<{
    theoryId: string;
    fallbackTitle: string;
    relevanceNote: string;
  }>;
  relatedScenarioId?: string;
  relatedCaseId?: string;
  suggestedTutorSymbol?: string | null;
  isStarterGuide?: boolean;
}

function hydrateCandidate(
  cand: RawRuleCandidate,
  masteredSet: Set<string>,
  clinicState: TheoryClinicState
): PortfolioTheoryPrescription {
  const recommendedTheories: PrescribedTheoryRef[] = cand.recommendedTheories
    .filter((ref) => isValidTheoryIdFormat(ref.theoryId))
    .map((ref) => ({
      ...ref,
      isMastered: masteredSet.has(ref.theoryId),
    }));

  const masteredCount = recommendedTheories.filter((r) => r.isMastered).length;
  const allTheoriesMastered =
    recommendedTheories.length > 0 && masteredCount === recommendedTheories.length;

  const entry = clinicState.entries[cand.ruleId];
  const triageStatus: ClinicTriageStatus = entry?.status ?? 'open';
  const isCompleted =
    triageStatus === 'resolved' || (triageStatus !== 'dismissed' && allTheoriesMastered);

  return {
    ruleId: cand.ruleId,
    severity: cand.severity,
    categoryLabel: cand.categoryLabel,
    title: cand.title,
    evidenceSummary: cand.evidenceSummary,
    whyItMatters: cand.whyItMatters,
    affectedSymbols: cand.affectedSymbols,
    recommendedTheories,
    relatedScenarioId: cand.relatedScenarioId,
    relatedCaseId: cand.relatedCaseId,
    suggestedTutorSymbol: cand.suggestedTutorSymbol ?? cand.affectedSymbols[0] ?? null,
    triageStatus,
    personalNote: entry?.note ?? '',
    noteUpdatedAtIso: entry?.updatedAtIso ?? null,
    masteredCount,
    allTheoriesMastered,
    isCompleted,
    isStarterGuide: cand.isStarterGuide,
  };
}

function computeHoldingEffectiveWeightPct(
  holding: ReconciledHolding,
  equityValue: number
): number {
  if (typeof holding.weightPct === 'number' && Number.isFinite(holding.weightPct)) {
    return holding.weightPct;
  }
  if (equityValue > 0) {
    const val = holding.marketValue ?? holding.costBasisTotal;
    return (val / equityValue) * 100;
  }
  return 0;
}

export function evaluatePortfolioClinic(input: {
  portfolio: ClinicPortfolioInput | null;
  stocks: ClinicStockInput[];
  masteredIds: string[];
  clinicState: TheoryClinicState;
  riskThresholds?: ClinicRiskThresholds;
}): PortfolioClinicEvaluation {
  const { portfolio, stocks, masteredIds, clinicState, riskThresholds } = input;
  const maxSingleStockPct = riskThresholds?.maxSingleStockPct ?? 25;
  const maxSectorPct = riskThresholds?.maxSectorPct ?? 40;
  const maxDrawdownPct = riskThresholds?.maxDrawdownPct ?? 15;

  const masteredSet = new Set(masteredIds);
  const stockBySymbol = new Map<string, ClinicStockInput>();
  for (const s of stocks) {
    stockBySymbol.set(s.symbol.toUpperCase(), s);
  }

  const rawHoldings = portfolio?.summary.holdings ?? [];
  const activeHoldings = rawHoldings.filter((h) => h.units > 0);
  const totalValueIdr = portfolio?.summary.totalValue ?? 0;
  const equityValueIdr = portfolio?.summary.equityValue ?? 0;
  const cashBalanceIdr = portfolio?.summary.cashBalance ?? 0;
  const cashWeightPct =
    totalValueIdr > 0 ? Math.max(0, Math.min(100, (cashBalanceIdr / totalValueIdr) * 100)) : 0;

  const weightedHoldings = activeHoldings
    .map((h) => {
      const sym = h.symbol.toUpperCase();
      const stockInfo = stockBySymbol.get(sym);
      const sectorName = h.sectorName || stockInfo?.sector || 'Lainnya';
      const weightPct = computeHoldingEffectiveWeightPct(h, equityValueIdr);
      return {
        holding: h,
        symbol: sym,
        sectorName,
        weightPct,
        stockInfo,
      };
    })
    .sort((a, b) => b.weightPct - a.weightPct);

  const sectorTotals = new Map<string, { weightPct: number; symbols: string[] }>();
  for (const item of weightedHoldings) {
    const prev = sectorTotals.get(item.sectorName) ?? { weightPct: 0, symbols: [] };
    prev.weightPct += item.weightPct;
    prev.symbols.push(item.symbol);
    sectorTotals.set(item.sectorName, prev);
  }
  const sortedSectors = Array.from(sectorTotals.entries()).sort((a, b) => b[1].weightPct - a[1].weightPct);

  const losers = weightedHoldings
    .filter((w) => typeof w.holding.unrealizedPnlPct === 'number')
    .sort((a, b) => (a.holding.unrealizedPnlPct ?? 0) - (b.holding.unrealizedPnlPct ?? 0));
  const gainers = weightedHoldings
    .filter((w) => typeof w.holding.unrealizedPnlPct === 'number')
    .sort((a, b) => (b.holding.unrealizedPnlPct ?? 0) - (a.holding.unrealizedPnlPct ?? 0));

  const targets = portfolio?.targets ?? [];
  const hasTargetAllocation = targets.length > 0;
  let maxTargetDriftPct = 0;
  if (hasTargetAllocation && weightedHoldings.length > 0) {
    const actualMap = new Map(weightedHoldings.map((w) => [w.symbol, w.weightPct]));
    for (const t of targets) {
      const sym = t.symbol.toUpperCase();
      const actual = actualMap.get(sym) ?? 0;
      const drift = Math.abs(actual - t.targetWeightPct);
      if (drift > maxTargetDriftPct) maxTargetDriftPct = drift;
    }
    for (const w of weightedHoldings) {
      if (!targets.some((t) => t.symbol.toUpperCase() === w.symbol)) {
        if (w.weightPct > maxTargetDriftPct) maxTargetDriftPct = w.weightPct;
      }
    }
  }

  const investedCost = activeHoldings.reduce((acc, h) => acc + Math.max(0, h.costBasisTotal), 0);
  const portfolioUnrealizedPct =
    investedCost > 0 && portfolio ? (portfolio.summary.unrealizedPnl / investedCost) * 100 : null;

  const snapshot: PortfolioClinicSnapshot = {
    portfolioId: portfolio?.id ?? null,
    portfolioName: portfolio?.name ?? 'Belum Ada Portofolio',
    strategyType: portfolio?.strategyType ?? 'CORE_VALUE',
    isEmptyPortfolio: weightedHoldings.length === 0,
    totalValueIdr,
    equityValueIdr,
    cashBalanceIdr,
    cashWeightPct: round1(cashWeightPct),
    holdingsCount: weightedHoldings.length,
    topHoldingSymbol: weightedHoldings[0]?.symbol ?? null,
    topHoldingWeightPct: round1(weightedHoldings[0]?.weightPct ?? 0),
    topSectorName: sortedSectors[0]?.[0] ?? null,
    topSectorWeightPct: round1(sortedSectors[0]?.[1].weightPct ?? 0),
    distinctSectorsCount: sortedSectors.length,
    unrealizedPnlPct: portfolioUnrealizedPct !== null ? round1(portfolioUnrealizedPct) : null,
    largestLoserSymbol: losers[0]?.symbol ?? null,
    largestLoserPct:
      typeof losers[0]?.holding.unrealizedPnlPct === 'number'
        ? round1(losers[0].holding.unrealizedPnlPct)
        : null,
    largestGainerSymbol: gainers[0]?.symbol ?? null,
    largestGainerPct:
      typeof gainers[0]?.holding.unrealizedPnlPct === 'number'
        ? round1(gainers[0].holding.unrealizedPnlPct)
        : null,
    hasTargetAllocation,
    maxTargetDriftPct: round1(maxTargetDriftPct),
  };

  const candidates: RawRuleCandidate[] = [];

  if (snapshot.isEmptyPortfolio) {
    candidates.push(
      {
        ruleId: 'starter-risk-sizing',
        severity: 'high',
        categoryLabel: 'Pondasi Risiko',
        title: 'Tetapkan Batas Ukuran Posisi Sebelum Membeli Saham Pertama',
        evidenceSummary:
          'Portofolio aktif belum memiliki posisi saham terbuka — momen terbaik menyusun batas risiko sebelum modal masuk.',
        whyItMatters:
          'Menentukan batas bobot per emiten dan memahami asimetri pemulihan drawdown melindungi modal inti dari kesalahan awal.',
        affectedSymbols: ['BBCA', 'BBRI'],
        recommendedTheories: [
          {
            theoryId: 'theory-0901',
            fallbackTitle: 'Kriteria Kelly',
            relevanceNote: 'Mengukur porsi modal optimal agar pertumbuhan jangka panjang tidak terhancurkan over-betting.',
          },
          {
            theoryId: 'theory-0911',
            fallbackTitle: 'Asimetri Pemulihan Drawdown',
            relevanceNote: 'Memahami mengapa rugi 50% membutuhkan kenaikan 100% hanya untuk impas.',
          },
          {
            theoryId: 'theory-0101',
            fallbackTitle: 'Mean-Variance Optimization',
            relevanceNote: 'Kerangka dasar diversifikasi lintas sektor yang tidak berkorelasi sempurna.',
          },
        ],
        relatedScenarioId: 'sim-march-2020-halt',
        relatedCaseId: 'covid-halt-march-2020',
        suggestedTutorSymbol: 'BBCA',
        isStarterGuide: true,
      },
      {
        ruleId: 'starter-valuation-mos',
        severity: 'medium',
        categoryLabel: 'Pondasi Valuasi',
        title: 'Bangun Disiplin Margin of Safety & Struktur Harga BEI',
        evidenceSummary:
          'Belum ada riwayat kepemilikan aktif. Siapkan tolok ukur nilai wajar dan aturan fraksi/ARA-ARB BEI.',
        whyItMatters:
          'Kombinasi bantalan diskon nilai intrinsik dan pemahaman likuiditas papan bursa mencegah pembelian di pucuk euforia.',
        affectedSymbols: ['BBRI', 'TLKM'],
        recommendedTheories: [
          {
            theoryId: 'theory-0001',
            fallbackTitle: 'Margin of Safety',
            relevanceNote: 'Bantalan kesalahan proyeksi saat membeli saham di bawah nilai intrinsik.',
          },
          {
            theoryId: 'theory-1501',
            fallbackTitle: 'Fraksi Harga & Tick Size BEI',
            relevanceNote: 'Memahami mekanisme antrean order book dan langkah harga di Bursa Efek Indonesia.',
          },
          {
            theoryId: 'theory-1511',
            fallbackTitle: 'Auto Rejection Atas & Bawah (ARA/ARB)',
            relevanceNote: 'Mengantisipasi risiko terkunci likuiditas saat volatilitas ekstrem BEI.',
          },
        ],
        relatedCaseId: 'rights-issue-digital-banking-2021',
        suggestedTutorSymbol: 'BBRI',
        isStarterGuide: true,
      },
      {
        ruleId: 'starter-behavioral-bias',
        severity: 'enrichment',
        categoryLabel: 'Pondasi Psikologi',
        title: 'Kenali Bias Loss Aversion & Disposition Effect Sejak Hari Pertama',
        evidenceSummary:
          'Kesiapan psikologis sebelum transaksi pertama mencegah kebiasaan cepat jual untung dan menahan rugi terlalu lama.',
        whyItMatters:
          'Sebagian besar kesalahan investor ritel di BEI bukan berasal dari kurangnya rumus, melainkan bias perilaku saat harga bergerak.',
        affectedSymbols: ['BMRI'],
        recommendedTheories: [
          {
            theoryId: 'theory-0401',
            fallbackTitle: 'Prospect Theory & Loss Aversion',
            relevanceNote: 'Menjelaskan mengapa rasa sakit rugi terasa dua kali lebih kuat daripada nikmat profit.',
          },
          {
            theoryId: 'theory-0411',
            fallbackTitle: 'Disposition Effect',
            relevanceNote: 'Membongkar kecenderungan memotong pemenang terlalu cepat dan merawat saham merugi.',
          },
        ],
        relatedScenarioId: 'sim-dividend-exdate',
        suggestedTutorSymbol: 'BMRI',
        isStarterGuide: true,
      }
    );
  } else {
    // 1. Single stock concentration
    const overConcentratedStocks = weightedHoldings.filter((w) => w.weightPct > maxSingleStockPct);
    if (overConcentratedStocks.length > 0) {
      const top = overConcentratedStocks[0];
      const severe = top.weightPct >= maxSingleStockPct + 10;
      candidates.push({
        ruleId: 'single-stock-concentration',
        severity: severe ? 'high' : 'medium',
        categoryLabel: 'Konsentrasi Posisi',
        title: `Bobot ${top.symbol} Terlalu Dominan (${fmtPctId(top.weightPct)})`,
        evidenceSummary: `${top.symbol} menyumbang ${fmtPctId(top.weightPct)} dari nilai ekuitas portofolio (ambang disiplin ${fmtPctId(maxSingleStockPct)}).`,
        whyItMatters:
          'Bobot terlalu besar pada satu emiten membuat kinerja seluruh portofolio rentan terhadap risiko spesifik perusahaan, aksi korporasi mendadak, atau penghentian perdagangan.',
        affectedSymbols: overConcentratedStocks.map((x) => x.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0901',
            fallbackTitle: 'Kriteria Kelly',
            relevanceNote: 'Menghitung ukuran posisi maksimum agar over-sizing tidak menurunkan laju pertumbuhan majemuk.',
          },
          {
            theoryId: 'theory-0921',
            fallbackTitle: 'Value at Risk (VaR)',
            relevanceNote: 'Mengukur potensi kerugian ekor ketika satu posisi dominan mengalami gap turun.',
          },
          {
            theoryId: 'theory-0101',
            fallbackTitle: 'Mean-Variance Optimization',
            relevanceNote: 'Menyeimbangkan kontribusi bobot agar risiko portofolio turun lewat korelasi.',
          },
        ],
        relatedScenarioId: 'sim-march-2020-halt',
        relatedCaseId: 'covid-halt-march-2020',
        suggestedTutorSymbol: top.symbol,
      });
    }

    // 2. Sector concentration
    const concentratedSector = sortedSectors.find(
      ([, info]) => info.weightPct > maxSectorPct || (weightedHoldings.length >= 2 && sortedSectors.length === 1)
    );
    if (concentratedSector) {
      const [secName, secInfo] = concentratedSector;
      candidates.push({
        ruleId: 'sector-concentration',
        severity: secInfo.weightPct >= 55 ? 'high' : 'medium',
        categoryLabel: 'Eksposur Sektor',
        title: `Eksposur Sektor ${secName} Mencapai ${fmtPctId(secInfo.weightPct)}`,
        evidenceSummary: `${secInfo.symbols.length} emiten (${secInfo.symbols.join(', ')}) mengelompok pada sektor ${secName} sebesar ${fmtPctId(secInfo.weightPct)}.`,
        whyItMatters:
          'Saham dalam sektor yang sama cenderung bergerak serempak saat rezim suku bunga, nilai tukar, atau regulasi berubah.',
        affectedSymbols: secInfo.symbols,
        recommendedTheories: [
          {
            theoryId: 'theory-0151',
            fallbackTitle: 'Arbitrage Pricing Theory (APT)',
            relevanceNote: 'Memetakan sensitivitas beberapa saham terhadap satu faktor makro atau sektoral yang sama.',
          },
          {
            theoryId: 'theory-0161',
            fallbackTitle: 'Risk Parity (ERC)',
            relevanceNote: 'Menyetarakan kontribusi volatilitas antar sektor, bukan sekadar membagi nominal rupiah.',
          },
          {
            theoryId: 'theory-0101',
            fallbackTitle: 'Mean-Variance Optimization',
            relevanceNote: 'Mengukur manfaat penurunan varians dari kombinasi sektor dengan korelasi rendah.',
          },
        ],
        relatedScenarioId: 'sim-rate-hike-rotation',
        relatedCaseId: 'rate-hike-duration-rotation-2022-2024',
        suggestedTutorSymbol: secInfo.symbols[0],
      });
    }

    // 3. Low diversification count
    if (weightedHoldings.length < 4) {
      candidates.push({
        ruleId: 'low-diversification-count',
        severity: weightedHoldings.length === 1 ? 'high' : 'medium',
        categoryLabel: 'Diversifikasi',
        title: `Jumlah Emiten Aktif Baru ${weightedHoldings.length} Saham`,
        evidenceSummary: `Portofolio hanya memegang ${weightedHoldings.length} emiten (${weightedHoldings.map((w) => w.symbol).join(', ')}); risiko idiosinkratik masih dominan.`,
        whyItMatters:
          'Penambahan beberapa emiten berkualitas lintas sektor yang tidak berkorelasi memangkas risiko unik perusahaan secara drastis tanpa mengorbankan potensi return.',
        affectedSymbols: weightedHoldings.map((w) => w.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0111',
            fallbackTitle: 'CAPM & Security Market Line',
            relevanceNote: 'Membedakan risiko sistematis (Beta) yang dibayar pasar dari risiko spesifik yang tidak dibayar.',
          },
          {
            theoryId: 'theory-0101',
            fallbackTitle: 'Mean-Variance Optimization',
            relevanceNote: 'Dasar matematis kurva efficient frontier saat menambah aset baru ke portofolio.',
          },
        ],
        relatedCaseId: 'covid-halt-march-2020',
        suggestedTutorSymbol: weightedHoldings[0]?.symbol ?? null,
      });
    }

    // 4. Deep unrealized drawdown -> loss aversion & recovery asymmetry
    const deepLosers = weightedHoldings.filter(
      (w) => typeof w.holding.unrealizedPnlPct === 'number' && w.holding.unrealizedPnlPct <= -maxDrawdownPct
    );
    if (deepLosers.length > 0) {
      const worst = [...deepLosers].sort(
        (a, b) => (a.holding.unrealizedPnlPct ?? 0) - (b.holding.unrealizedPnlPct ?? 0)
      )[0];
      const lossPct = worst.holding.unrealizedPnlPct ?? 0;
      candidates.push({
        ruleId: 'deep-drawdown-loss-aversion',
        severity: lossPct <= -25 ? 'high' : 'medium',
        categoryLabel: 'Risiko Drawdown & Perilaku',
        title: `Posisi ${worst.symbol} Mengalami Drawdown ${fmtPctId(lossPct)}`,
        evidenceSummary: `Harga pasar ${worst.symbol} berada ${fmtPctId(Math.abs(lossPct))} di bawah harga beli rata-rata (batas tinjau ${fmtPctId(maxDrawdownPct)}).`,
        whyItMatters:
          'Saat posisi tertekan dalam, bias loss aversion sering mendorong investor menahan saham tanpa evaluasi tesis atau melakukan averaging down secara emosional.',
        affectedSymbols: deepLosers.map((d) => d.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0911',
            fallbackTitle: 'Asimetri Pemulihan Drawdown',
            relevanceNote: 'Menghitung berapa persen kenaikan yang dibutuhkan untuk memulihkan kerugian agar keputusan cut/hold objektif.',
          },
          {
            theoryId: 'theory-0401',
            fallbackTitle: 'Prospect Theory & Loss Aversion',
            relevanceNote: 'Mengenali dorongan psikologis menolak merealisasikan kerugian meski tesis fundamental berubah.',
          },
          {
            theoryId: 'theory-0011',
            fallbackTitle: 'Konsep Mr. Market',
            relevanceNote: 'Memisahkan penurunan harga karena kepanikan pasar jangka pendek dari kerusakan bisnis permanen.',
          },
        ],
        relatedScenarioId: 'sim-march-2020-halt',
        relatedCaseId: 'covid-halt-march-2020',
        suggestedTutorSymbol: worst.symbol,
      });
    }

    // 5. Large winner -> Disposition effect & valuation discipline
    const bigWinners = weightedHoldings.filter(
      (w) => typeof w.holding.unrealizedPnlPct === 'number' && w.holding.unrealizedPnlPct >= 25
    );
    if (bigWinners.length > 0) {
      const topWin = [...bigWinners].sort(
        (a, b) => (b.holding.unrealizedPnlPct ?? 0) - (a.holding.unrealizedPnlPct ?? 0)
      )[0];
      candidates.push({
        ruleId: 'winner-disposition-bias',
        severity: 'enrichment',
        categoryLabel: 'Psikologi Profit',
        title: `Uji Tesis Saham Pemenang ${topWin.symbol} (+${fmtPctId(topWin.holding.unrealizedPnlPct ?? 0)})`,
        evidenceSummary: `${topWin.symbol} mencatat unrealized gain +${fmtPctId(topWin.holding.unrealizedPnlPct ?? 0)} di atas modal rata-rata.`,
        whyItMatters:
          'Disposition effect membuat investor terburu-buru menjual pemenang hanya karena sudah hijau, tanpa mengecek apakah nilai wajar dan pertumbuhan EPS masih mendukung.',
        affectedSymbols: bigWinners.map((w) => w.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0411',
            fallbackTitle: 'Disposition Effect',
            relevanceNote: 'Menghindari kebiasaan mengambil untung kecil terlalu cepat sebelum tren nilai selesai.',
          },
          {
            theoryId: 'theory-0081',
            fallbackTitle: 'Rasio PEG Lynch',
            relevanceNote: 'Menimbang apakah reli harga masih sepadan dengan pertumbuhan laba tahunan.',
          },
          {
            theoryId: 'theory-0001',
            fallbackTitle: 'Margin of Safety',
            relevanceNote: 'Mengukur ulang sisa diskon harga kini terhadap nilai intrinsik terbaru.',
          },
        ],
        relatedCaseId: 'tech-ipo-valuation-reset-2021-2023',
        suggestedTutorSymbol: topWin.symbol,
      });
    }

    // 6. High leverage / non-bank DER check
    const leveragedNonBanks = weightedHoldings.filter((w) => {
      const der = w.stockInfo?.fundamentals?.der;
      return !isFinancialSector(w.sectorName, w.symbol) && typeof der === 'number' && der >= 1.5;
    });
    if (leveragedNonBanks.length > 0) {
      const topLev = [...leveragedNonBanks].sort(
        (a, b) => (b.stockInfo?.fundamentals?.der ?? 0) - (a.stockInfo?.fundamentals?.der ?? 0)
      )[0];
      const derVal = topLev.stockInfo?.fundamentals?.der ?? 0;
      candidates.push({
        ruleId: 'high-leverage-solvency-risk',
        severity: derVal >= 2.2 ? 'high' : 'medium',
        categoryLabel: 'Solvabilitas & Akrual',
        title: `Leverage Non-Bank Tinggi pada ${topLev.symbol} (DER ${derVal.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}x)`,
        evidenceSummary: `Emiten non-keuangan ${leveragedNonBanks.map((l) => l.symbol).join(', ')} memiliki rasio utang terhadap ekuitas (DER) ≥ 1,50x.`,
        whyItMatters:
          'Perusahaan padat utang menghadapi lonjakan beban bunga dan risiko refinancing saat likuiditas mengetat atau siklus permintaan melambat.',
        affectedSymbols: leveragedNonBanks.map((l) => l.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-2101',
            fallbackTitle: 'KMV Distance-to-Default & EDF',
            relevanceNote: 'Memetakan seberapa dekat nilai aset perusahaan menyentuh ambang kewajiban utangnya.',
          },
          {
            theoryId: 'theory-2111',
            fallbackTitle: 'Ohlson O-Score (Logit Kebangkrutan)',
            relevanceNote: 'Menggabungkan leverage, likuiditas modal kerja, dan profitabilitas untuk deteksi dini stres kredit.',
          },
          {
            theoryId: 'theory-3011',
            fallbackTitle: 'Cash Conversion Cycle (CCC)',
            relevanceNote: 'Mengecek apakah kas benar-benar masuk untuk membayar bunga atau tertahan di piutang/persediaan.',
          },
        ],
        relatedScenarioId: 'sim-accrual-leverage-trap',
        relatedCaseId: 'leverage-accrual-distress-2020-2023',
        suggestedTutorSymbol: topLev.symbol,
      });
    }

    // 7. Premium PBV / Negative or Elevated PER valuation risk
    const expensiveHoldings = weightedHoldings.filter((w) => {
      const f = w.stockInfo?.fundamentals;
      if (!f) return false;
      const highPbv = typeof f.pbv === 'number' && f.pbv >= 4.5;
      const highOrNegPer =
        typeof f.per === 'number' && (f.per < 0 || (f.per >= 30 && f.per <= 1000));
      return highPbv || highOrNegPer;
    });
    if (expensiveHoldings.length > 0) {
      const targetExp = expensiveHoldings[0];
      const f = targetExp.stockInfo?.fundamentals;
      const pbvStr = typeof f?.pbv === 'number' ? `PBV ${f.pbv.toFixed(2)}x` : '';
      const perStr =
        typeof f?.per === 'number'
          ? f.per < 0
            ? 'PER negatif'
            : `PER ${f.per.toFixed(1)}x`
          : '';
      const metricsJoined = [pbvStr, perStr].filter(Boolean).join(' · ') || 'kelipatan valuasi premium';
      candidates.push({
        ruleId: 'premium-valuation-risk',
        severity: typeof f?.per === 'number' && f.per < 0 ? 'high' : 'medium',
        categoryLabel: 'Valuasi & Margin of Safety',
        title: `Valuasi Premium / Laba Negatif pada ${targetExp.symbol}`,
        evidenceSummary: `${targetExp.symbol} diperdagangkan di ${metricsJoined}; asumsi pertumbuhan masa depan sudah dihargai sangat tinggi.`,
        whyItMatters:
          'Saham bervaluasi tinggi sangat sensitif terhadap kenaikan tingkat diskonto (WACC) dan koreksi tajam apabila realisasi pertumbuhan meleset sedikit saja.',
        affectedSymbols: expensiveHoldings.map((e) => e.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-1011',
            fallbackTitle: 'Discounted Cash Flow (DCF)',
            relevanceNote: 'Menguji apakah arus kas bebas jangka panjang benar-benar menjustifikasi kapitalisasi pasar saat ini.',
          },
          {
            theoryId: 'theory-0051',
            fallbackTitle: 'Piotroski F-Score',
            relevanceNote: 'Menyaring kekuatan arus kas, margin, dan efisiensi operasional di balik narasi pertumbuhan.',
          },
          {
            theoryId: 'theory-0001',
            fallbackTitle: 'Margin of Safety',
            relevanceNote: 'Menjaga disiplin harga masuk agar risiko overpaying tetap terkendali.',
          },
        ],
        relatedScenarioId: 'sim-rights-issue-pbv',
        relatedCaseId: 'rights-issue-digital-banking-2021',
        suggestedTutorSymbol: targetExp.symbol,
      });
    }

    // 8. Banking / Financial interest rate sensitivity
    const bankingHoldings = weightedHoldings.filter((w) => isFinancialSector(w.sectorName, w.symbol));
    const bankingWeight = bankingHoldings.reduce((acc, w) => acc + w.weightPct, 0);
    if (bankingHoldings.length > 0 && bankingWeight >= 18) {
      candidates.push({
        ruleId: 'banking-interest-rate-exposure',
        severity: bankingWeight >= 40 ? 'medium' : 'enrichment',
        categoryLabel: 'Sektor Perbankan & Moneter',
        title: `Eksposur Perbankan ${fmtPctId(bankingWeight)} — Pantau NIM, CASA & BI-Rate`,
        evidenceSummary: `Kepemilikan sektor bank/keuangan (${bankingHoldings.map((b) => b.symbol).join(', ')}) menyumbang ${fmtPctId(bankingWeight)} portofolio.`,
        whyItMatters:
          'Laba bank sangat dipengaruhi biaya dana (Cost of Funds) dan arah suku bunga acuan; rasio DER konvensional tidak berlaku untuk bank.',
        affectedSymbols: bankingHoldings.map((b) => b.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-2601',
            fallbackTitle: 'Net Interest Margin (NIM) & Spread',
            relevanceNote: 'Mengukur daya cetak spread bunga bersih antara kredit disalurkan dan dana pihak ketiga.',
          },
          {
            theoryId: 'theory-2611',
            fallbackTitle: 'Rasio CASA & Biaya Dana (CoF)',
            relevanceNote: 'Menilai keunggulan dana murah (giro & tabungan) yang menjaga margin saat suku bunga naik.',
          },
          {
            theoryId: 'theory-0511',
            fallbackTitle: 'Taylor Rule',
            relevanceNote: 'Memahami pola respons suku bunga bank sentral terhadap inflasi dan siklus ekonomi.',
          },
        ],
        relatedScenarioId: 'sim-rate-hike-rotation',
        relatedCaseId: 'rate-hike-duration-rotation-2022-2024',
        suggestedTutorSymbol: bankingHoldings[0].symbol,
      });
    }

    // 9. Commodity / cyclical stocks exposure
    const commodityHoldings = weightedHoldings.filter((w) => isCommoditySector(w.sectorName, w.symbol));
    const commodityWeight = commodityHoldings.reduce((acc, w) => acc + w.weightPct, 0);
    if (commodityHoldings.length > 0 && commodityWeight >= 12) {
      candidates.push({
        ruleId: 'commodity-cyclical-exposure',
        severity: commodityWeight >= 30 ? 'medium' : 'enrichment',
        categoryLabel: 'Siklus Komoditas',
        title: `Paparan Emiten Siklikal & Komoditas (${fmtPctId(commodityWeight)})`,
        evidenceSummary: `Emiten energi/komoditas (${commodityHoldings.map((c) => c.symbol).join(', ')}) menyumbang ${fmtPctId(commodityWeight)} portofolio.`,
        whyItMatters:
          'Saham komoditas kerap terlihat memiliki PER terendah justru di puncak siklus laba (windfall profit) sebelum harga acuan berbalik turun.',
        affectedSymbols: commodityHoldings.map((c) => c.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-1601',
            fallbackTitle: 'Teori Penyimpanan Komoditas (Working)',
            relevanceNote: 'Memahami dinamika persediaan, kurva futures, dan siklus pasokan-permintaan bahan baku.',
          },
          {
            theoryId: 'theory-1681',
            fallbackTitle: 'Beta Komoditas terhadap Emiten',
            relevanceNote: 'Mengukur sensitivitas laba emiten terhadap fluktuasi harga batu bara, nikel, atau CPO.',
          },
          {
            theoryId: 'theory-0001',
            fallbackTitle: 'Margin of Safety',
            relevanceNote: 'Menghitung nilai intrinsik dengan margin komoditas ternormalisasi alih-alih laba puncak.',
          },
        ],
        relatedScenarioId: 'sim-coal-cycle-2022',
        relatedCaseId: 'coal-cycle-2021-2023',
        suggestedTutorSymbol: commodityHoldings[0].symbol,
      });
    }

    // 10. Dividend yield / payout sustainability check
    const dividendFocusHoldings = weightedHoldings.filter((w) => {
      const y = w.stockInfo?.fundamentals?.dividendYieldPct ?? w.holding.yieldOnCostPct;
      const p = w.stockInfo?.fundamentals?.payoutRatioPct;
      return (typeof y === 'number' && y >= 5) || (typeof p === 'number' && p >= 70);
    });
    if (dividendFocusHoldings.length > 0 || (portfolio?.summary.dividendIncome ?? 0) > 0) {
      const symbols =
        dividendFocusHoldings.length > 0
          ? dividendFocusHoldings.map((d) => d.symbol)
          : weightedHoldings.slice(0, 2).map((w) => w.symbol);
      candidates.push({
        ruleId: 'dividend-trap-payout-check',
        severity: 'enrichment',
        categoryLabel: 'Dividen & Pendapatan',
        title: 'Audit Ketahanan Dividen & Risiko Ex-Date Drop',
        evidenceSummary:
          dividendFocusHoldings.length > 0
            ? `Emiten ${dividendFocusHoldings.map((d) => d.symbol).join(', ')} memiliki dividend yield ≥ 5% atau payout ratio tinggi.`
            : 'Portofolio telah menerima arus kas dividen; penting menjaga disiplin imbal hasil terhadap nilai pasar.',
        whyItMatters:
          'Imbal hasil dividen historis yang tinggi bisa berubah menjadi dividend trap jika tidak ditopang arus kas bebas atau harga terkoreksi melebihi nilai dividen saat ex-date.',
        affectedSymbols: symbols,
        recommendedTheories: [
          {
            theoryId: 'theory-1131',
            fallbackTitle: 'Sustained Payout Ratio & Coverage',
            relevanceNote: 'Memastikan dividen dibayar dari arus kas bebas riil, bukan menggerus kas operasional atau berutang.',
          },
          {
            theoryId: 'theory-1101',
            fallbackTitle: 'Gordon Growth Model (DDM)',
            relevanceNote: 'Menghitung nilai wajar saham dividen berdasarkan pertumbuhan pembagian laba jangka panjang.',
          },
          {
            theoryId: 'theory-1111',
            fallbackTitle: 'Dividend Irrelevance MM',
            relevanceNote: 'Memahami penyesuaian harga saham secara teoritis sebesar dividen per lembar pada tanggal ex-date.',
          },
        ],
        relatedScenarioId: 'sim-dividend-exdate',
        relatedCaseId: 'dividend-trap-exdate-2023',
        suggestedTutorSymbol: symbols[0] ?? null,
      });
    }

    // 11. Cash drag
    if (totalValueIdr > 0 && cashWeightPct >= 30) {
      candidates.push({
        ruleId: 'cash-drag-idle-capital',
        severity: cashWeightPct >= 50 ? 'medium' : 'enrichment',
        categoryLabel: 'Alokasi Kas',
        title: `Porsi Kas Menganggur Cukup Tinggi (${fmtPctId(cashWeightPct)})`,
        evidenceSummary: `Saldo kas menyumbang ${fmtPctId(cashWeightPct)} dari total nilai portofolio Rp${Math.round(totalValueIdr).toLocaleString('id-ID')}.`,
        whyItMatters:
          'Kas berlebih memang meredam volatilitas, tetapi dalam jangka panjang dapat menciptakan cash drag terhadap inflasi bila tidak dialokasikan bertahap atau diparkir pada instrumen setara kas.',
        affectedSymbols: weightedHoldings.slice(0, 2).map((w) => w.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-1991',
            fallbackTitle: 'Warisan, Likuiditas & Dana Darurat',
            relevanceNote: 'Memisahkan porsi kas cadangan peluang (dry powder) dari likuiditas berlebih yang tidak produktif.',
          },
          {
            theoryId: 'theory-1021',
            fallbackTitle: 'WACC & Biaya Modal',
            relevanceNote: 'Membandingkan biaya peluang modal menganggur terhadap imbal hasil bebas risiko.',
          },
        ],
        relatedScenarioId: 'sim-rate-hike-rotation',
        suggestedTutorSymbol: weightedHoldings[0]?.symbol ?? null,
      });
    }

    // 12. Target allocation missing or drift
    if (weightedHoldings.length >= 2 && (!hasTargetAllocation || maxTargetDriftPct >= 5)) {
      candidates.push({
        ruleId: 'target-rebalancing-discipline',
        severity: maxTargetDriftPct >= 10 ? 'medium' : 'enrichment',
        categoryLabel: 'Rebalancing',
        title: hasTargetAllocation
          ? `Deviasi Bobot Target Mencapai ${fmtPctId(maxTargetDriftPct)}`
          : 'Portofolio Belum Memiliki Target Bobot Rebalancing',
        evidenceSummary: hasTargetAllocation
          ? `Selisih bobot aktual dibanding target alokasi menyentuh ${fmtPctId(maxTargetDriftPct)}.`
          : `Anda memegang ${weightedHoldings.length} emiten namun belum menetapkan target persentase bobot di Portofolio.`,
        whyItMatters:
          'Tanpa target bobot dan pita rebalancing, posisi pemenang bisa membengkak secara pasif atau modal baru teralokasi tanpa arah disiplin.',
        affectedSymbols: weightedHoldings.slice(0, 3).map((w) => w.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0121',
            fallbackTitle: 'Rasio Sharpe',
            relevanceNote: 'Menjaga imbal hasil per unit volatilitas tetap efisien lewat rebalancing berkala.',
          },
          {
            theoryId: 'theory-1901',
            fallbackTitle: 'Aturan Penarikan 4% (Trinity Study)',
            relevanceNote: 'Melihat dampak rebalancing disiplin terhadap ketahanan portofolio jangka panjang.',
          },
        ],
        relatedCaseId: 'coal-cycle-2021-2023',
        suggestedTutorSymbol: weightedHoldings[0]?.symbol ?? null,
      });
    }

    // 13. Corporate actions in transactions (rights issue / split / bonus)
    const corpActionTxs = (portfolio?.transactions ?? []).filter((tx) =>
      ['RIGHTS_ISSUE', 'STOCK_SPLIT', 'REVERSE_SPLIT', 'BONUS_SHARES'].includes(tx.txType)
    );
    if (corpActionTxs.length > 0) {
      const caSymbols = Array.from(
        new Set(corpActionTxs.map((t) => (t.symbol || '').toUpperCase()).filter(Boolean))
      );
      candidates.push({
        ruleId: 'corporate-action-dilution-check',
        severity: 'medium',
        categoryLabel: 'Aksi Korporasi BEI',
        title: 'Evaluasi Dampak Dilusi & Harga Teoritis Aksi Korporasi',
        evidenceSummary: `Tercatat ${corpActionTxs.length} transaksi aksi korporasi (${caSymbols.join(', ') || 'portofolio'}) pada buku besar Anda.`,
        whyItMatters:
          'Rights issue yang tidak ditebus terdilusi kepemilikannya, sementara stock split mengubah satuan fraksi harga tanpa menambah nilai fundamental bisnis.',
        affectedSymbols: caSymbols.length > 0 ? caSymbols : weightedHoldings.slice(0, 2).map((w) => w.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-1001',
            fallbackTitle: 'Teorema Modigliani-Miller (MM)',
            relevanceNote: 'Memahami mengapa pemecahan saham atau struktur modal tidak serta-merta menciptakan nilai ekonomi baru.',
          },
          {
            theoryId: 'theory-0041',
            fallbackTitle: 'Owner Earnings Buffett',
            relevanceNote: 'Menguji apakah dana hasil rights issue menghasilkan imbal hasil di atas biaya modal.',
          },
        ],
        relatedScenarioId: 'sim-rights-issue-pbv',
        relatedCaseId: 'rights-issue-digital-banking-2021',
        suggestedTutorSymbol: caSymbols[0] ?? weightedHoldings[0]?.symbol ?? null,
      });
    }

    // 14. Extreme technical momentum signals on held stocks
    const extremeTech = weightedHoldings.filter((w) => {
      const rsi = w.stockInfo?.technicals?.rsi14;
      const death = w.stockInfo?.technicals?.deathCross;
      return death || (typeof rsi === 'number' && (rsi >= 72 || rsi <= 30));
    });
    if (extremeTech.length > 0) {
      const topTech = extremeTech[0];
      const rsi = topTech.stockInfo?.technicals?.rsi14;
      const signalDesc = topTech.stockInfo?.technicals?.deathCross
        ? 'Death Cross (SMA50 < SMA200)'
        : typeof rsi === 'number' && rsi >= 72
          ? `RSI(14) jenuh beli (${rsi.toFixed(1)})`
          : `RSI(14) jenuh jual (${(rsi ?? 0).toFixed(1)})`;
      candidates.push({
        ruleId: 'technical-momentum-extreme',
        severity: 'enrichment',
        categoryLabel: 'Momentum & Eksekusi',
        title: `Sinyal Teknikal Ekstrem pada ${topTech.symbol}: ${signalDesc}`,
        evidenceSummary: `Indikator pasar ${topTech.symbol} berada di zona ${signalDesc}.`,
        whyItMatters:
          'Kondisi momentum ekstrem berguna untuk mengatur tempo eksekusi (staging beli/jual bertahap) dan mencegah FOMO atau panic selling di zona ekstrem.',
        affectedSymbols: extremeTech.map((t) => t.symbol),
        recommendedTheories: [
          {
            theoryId: 'theory-0231',
            fallbackTitle: 'Relative Strength Index (RSI)',
            relevanceNote: 'Membaca kejenuhan momentum harga jangka pendek dan sinyal divergensi.',
          },
          {
            theoryId: 'theory-0201',
            fallbackTitle: 'Teori Dow & Struktur Tren',
            relevanceNote: 'Memastikan koreksi sekunder tidak disalahartikan sebagai pembalikan tren primer.',
          },
        ],
        relatedScenarioId: 'sim-fca-liquidity-trap',
        suggestedTutorSymbol: topTech.symbol,
      });
    }
  }

  const severityOrder: Record<ClinicSeverity, number> = {
    high: 0,
    medium: 1,
    enrichment: 2,
  };

  const hydrated = candidates
    .map((c) => hydrateCandidate(c, masteredSet, clinicState))
    .sort((a, b) => {
      // Open actionable findings first, then by severity
      const aBucket = a.triageStatus === 'dismissed' ? 2 : a.isCompleted ? 1 : 0;
      const bBucket = b.triageStatus === 'dismissed' ? 2 : b.isCompleted ? 1 : 0;
      if (aBucket !== bBucket) return aBucket - bBucket;
      return severityOrder[a.severity] - severityOrder[b.severity];
    });

  let open = 0;
  let highOpen = 0;
  let mediumOpen = 0;
  let enrichmentOpen = 0;
  let completed = 0;
  let dismissed = 0;

  for (const item of hydrated) {
    if (item.triageStatus === 'dismissed') {
      dismissed += 1;
    } else if (item.isCompleted) {
      completed += 1;
    } else {
      open += 1;
      if (item.severity === 'high') highOpen += 1;
      else if (item.severity === 'medium') mediumOpen += 1;
      else enrichmentOpen += 1;
    }
  }

  return {
    snapshot,
    prescriptions: hydrated,
    counts: {
      total: hydrated.length,
      open,
      highOpen,
      mediumOpen,
      enrichmentOpen,
      completed,
      dismissed,
    },
  };
}
