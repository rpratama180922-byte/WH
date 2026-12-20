import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ClipboardCheck,
  Download,
  FileSearch,
  FlaskConical,
  GitCompareArrows,
  LineChart,
  Network,
  Plus,
  RefreshCw,
  Save,
  Scale,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { useQuantLab } from '../context/QuantLabContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart, FinancialWaterfall } from '../components/charts/index.ts';
import {
  buildCommitmentVarianceWaterfall,
  buildContradictionMatrix,
  buildForensicInsight,
  buildInvestmentAccountabilityCenter,
  buildKaplanMeier,
  buildRealityMetrics,
  buildSimulatedAccountabilityDataset,
  buildSimulatedThesisCohort,
  buildThesisAttributionNetwork,
  driverSupport,
  SOURCE_REGISTRY,
  type CommitmentCategory,
  type CommitmentType,
  type EvidenceInput,
  type ManagementCommitment,
  type RealityMetric,
  type ThesisDriver,
  type ThesisInput,
} from '../lib/investmentAccountability.ts';

type PanelId = 'accountability' | 'evidence' | 'thesis';
type Mode = 'REAL' | 'SIM';
type BadgeTone = 'positive' | 'negative' | 'warning' | 'info' | 'neutral';

interface StockDetailLike {
  symbol?: string;
  name?: string;
  sectorName?: string;
  asset?: { symbol?: string; name?: string; sectorName?: string } | null;
  statements?: any[];
  ratios?: any[];
  financials?: { statements?: any[]; ratios?: any[] } | null;
}

interface LocalThesis {
  id: string;
  symbol: string;
  title: string;
  statement: string;
  createdAt: string;
  drivers: Array<ThesisDriver & { metricCode?: string }>;
}

const COMMITMENTS_KEY = 'wr-iac-commitments-v1';
const THESES_KEY = 'wr-iac-theses-v1';

const CATEGORIES: CommitmentCategory[] = [
  'REVENUE_GROWTH_TARGET', 'PROFITABILITY_TARGET', 'MARGIN_IMPROVEMENT', 'CAPEX_COMMITMENT',
  'PRODUCTION_EXPANSION', 'CAPACITY_EXPANSION', 'MARKET_EXPANSION', 'EXPORT_TARGET',
  'DEBT_REDUCTION', 'DIVIDEND_COMMITMENT', 'OPERATIONAL_EFFICIENCY', 'NEW_PRODUCT_LAUNCH',
  'ACQUISITION_OR_PARTNERSHIP', 'SUSTAINABILITY_COMMITMENT', 'OTHER_STRATEGIC',
];
const TYPES: CommitmentType[] = ['EXPLICIT', 'GUIDANCE', 'STRATEGIC_INTENTION', 'CONDITIONAL', 'ASPIRATIONAL'];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

function fmtVal(v: number | null | undefined, unit?: string | null): string {
  if (v == null || !Number.isFinite(v)) return 'INSUFFICIENT DATA';
  const abs = Math.abs(v);
  let s: string;
  if (abs >= 1e12) s = `${(v / 1e12).toFixed(2)} T`;
  else if (abs >= 1e9) s = `${(v / 1e9).toFixed(2)} M`;
  else if (abs >= 1e6) s = `${(v / 1e6).toFixed(3)} Jt`;
  else s = v.toLocaleString('id-ID', { maximumFractionDigits: 2 });
  return unit === '%' ? `${v.toFixed(2)}%` : unit ? `${s} ${unit}` : s;
}

function commitmentStatusTone(status: string): BadgeTone {
  if (status === 'FULFILLED' || status === 'ON_TRACK') return 'positive';
  if (status === 'MISSED' || status === 'CANCELLED') return 'negative';
  if (status === 'PARTIALLY_FULFILLED' || status === 'DELAYED' || status === 'REVISED') return 'warning';
  if (status === 'NEEDS_REVIEW') return 'warning';
  return 'info';
}

function thesisStatusTone(status: string): BadgeTone {
  if (status === 'STRENGTHENING' || status === 'RESURRECTED' || status === 'VALID') return 'positive';
  if (status === 'INVALIDATED' || status === 'AT_RISK') return 'negative';
  if (status === 'WEAKENING' || status === 'POTENTIAL_RESURRECTION') return 'warning';
  return 'neutral';
}

function evidenceTone(cls: string): BadgeTone {
  if (cls === 'VERIFIED' || cls === 'SUPPORTED') return 'positive';
  if (cls === 'CONTRADICTED') return 'negative';
  if (cls === 'EMERGING') return 'info';
  if (cls === 'STALE' || cls === 'UNCONFIRMED') return 'warning';
  return 'neutral';
}

interface DrawerContent {
  title: string;
  kind: string;
  lines: Array<[string, string]>;
}

export function InvestmentIntelligenceAccountabilityCenterPage() {
  const { stocks, overview, theses, apiFetch, notify } = useTerminal();
  const { activeSymbol, setActiveSymbol } = useQuantLab();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<Mode>('REAL');
  const [symbol, setSymbol] = useState<string>(() => (searchParams.get('symbol') || activeSymbol || 'BBCA').toUpperCase().replace(/\.JK$/i, ''));
  const [query, setQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [periodYears, setPeriodYears] = useState<string>('5');
  const [panel, setPanel] = useState<PanelId>('accountability');
  const [detail, setDetail] = useState<StockDetailLike | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<any | null>(null);
  const [newsItems, setNewsItems] = useState<any[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);
  const [lastAnalysisAt, setLastAnalysisAt] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [evidenceClassFilter, setEvidenceClassFilter] = useState<string>('ALL');
  const [localCommitments, setLocalCommitments] = useState<ManagementCommitment[]>(() => loadJson(COMMITMENTS_KEY, []));
  const [localTheses, setLocalTheses] = useState<LocalThesis[]>(() => loadJson(THESES_KEY, []));
  const searchRef = useRef<HTMLDivElement>(null);

  const [commitForm, setCommitForm] = useState({
    statement: '', sourceDocument: '', sourceUrl: '', speaker: '', category: 'REVENUE_GROWTH_TARGET' as CommitmentCategory,
    commitmentType: 'EXPLICIT' as CommitmentType, targetMetric: 'REVENUE_GROWTH', baseline: '', target: '', unit: '%',
    deadline: '', publicationDate: new Date().toISOString().slice(0, 10),
  });
  const [thesisForm, setThesisForm] = useState({ title: '', statement: '' });
  const [driverDraft, setDriverDraft] = useState({ name: '', metricCode: 'OPERATING_MARGIN', direction: 'UP' as 'UP' | 'DOWN', target: '', sensitivity: '0.7' });
  const [driverDrafts, setDriverDrafts] = useState<Array<ThesisDriver & { metricCode?: string }>>([]);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [apiCommitments, setApiCommitments] = useState<ManagementCommitment[]>([]);
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [auditRows, setAuditRows] = useState<any[]>([]);
  const [pythonState, setPythonState] = useState<{ status: 'idle' | 'loading' | 'done' | 'error'; message?: string; data?: any }>({ status: 'idle' });
  const [extractForm, setExtractForm] = useState({ title: '', url: '', publishedAt: new Date().toISOString().slice(0, 10), text: '' });
  const [drafts, setDrafts] = useState<any[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractEngine, setExtractEngine] = useState<string | null>(null);
  const [compareInput, setCompareInput] = useState('');
  const [compareRows, setCompareRows] = useState<any[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [selectedThesisId, setSelectedThesisId] = useState<string | null>(null);
  const [forensicCommitmentId, setForensicCommitmentId] = useState<string | null>(null);
  const [drawerNote, setDrawerNote] = useState('');

  useEffect(() => {
    try { window.localStorage.setItem(COMMITMENTS_KEY, JSON.stringify(localCommitments)); } catch { /* ignore */ }
  }, [localCommitments]);
  useEffect(() => {
    try { window.localStorage.setItem(THESES_KEY, JSON.stringify(localTheses)); } catch { /* ignore */ }
  }, [localTheses]);

  const effectiveSymbol = mode === 'SIM' ? 'NME' : symbol;
  const isSim = mode === 'SIM';

  function selectSymbol(next: string) {
    const clean = next.toUpperCase().replace(/\.JK$/i, '').trim();
    if (!clean) return;
    setSymbol(clean);
    setActiveSymbol(clean);
    setQuery('');
    setShowSuggestions(false);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('symbol', clean);
    setSearchParams(nextParams, { replace: true });
  }

  const suggestions = useMemo(() => {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    return stocks.filter((s) => s.symbol.includes(q) || s.name.toUpperCase().includes(q) || (s.sectorName ?? '').toUpperCase().includes(q)).slice(0, 8);
  }, [query, stocks]);

  /* ---------------- data fetching (REAL mode) ---------------- */
  useEffect(() => {
    if (isSim) return;
    let alive = true;
    setDetailLoading(true);
    setDetailError(null);
    fetchJson<StockDetailLike>(`/api/market/stocks/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setDetail(d); })
      .catch((e: any) => { if (alive) setDetailError(e?.message ?? 'Gagal memuat laporan keuangan emiten.'); })
      .finally(() => { if (alive) setDetailLoading(false); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick]);

  useEffect(() => {
    if (isSim) return;
    let alive = true;
    apiFetch<any>(`/api/v1/research-workbench/workspace/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setWorkspace(d); })
      .catch(() => { if (alive) setWorkspace(null); });
    fetchJson<any>(`/api/smart-money/news?symbol=${encodeURIComponent(symbol)}`)
      .then((d) => {
        if (!alive) return;
        const arr = Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.news) ? d.news : [];
        setNewsItems(arr);
      })
      .catch(() => { if (alive) setNewsItems([]); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick, apiFetch]);

  useEffect(() => {
    if (isSim) return;
    let alive = true;
    apiFetch<any>(`/api/v1/accountability/commitments/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setApiCommitments(Array.isArray(d?.commitments) ? d.commitments : []); })
      .catch(() => { if (alive) setApiCommitments([]); });
    apiFetch<any>(`/api/v1/accountability/snapshots/${encodeURIComponent(symbol)}?limit=30`)
      .then((d) => { if (alive) setSnapshots(Array.isArray(d?.snapshots) ? d.snapshots : []); })
      .catch(() => { if (alive) setSnapshots([]); });
    apiFetch<any>(`/api/v1/accountability/audit/${encodeURIComponent(symbol)}?limit=30`)
      .then((d) => { if (alive) setAuditRows(Array.isArray(d?.audit) ? d.audit : []); })
      .catch(() => { if (alive) setAuditRows([]); });
    return () => { alive = false; };
  }, [symbol, isSim, refreshTick, apiFetch]);

  /* ---------------- assemble inputs ---------------- */
  const stock = useMemo(() => stocks.find((s) => s.symbol === effectiveSymbol) ?? null, [stocks, effectiveSymbol]);

  const serverEvidenceRows: any[] = useMemo(() => {
    if (!workspace || typeof workspace !== 'object') return [];
    for (const key of ['evidence', 'thesisEvidence', 'evidences', 'evidenceRows']) {
      if (Array.isArray(workspace[key])) return workspace[key];
    }
    return [];
  }, [workspace]);

  const serverCommitments: ManagementCommitment[] = useMemo(() => {
    const out: ManagementCommitment[] = [];
    for (const row of serverEvidenceRows) {
      if (row.linkedSectionKey !== 'commitment') continue;
      let parsed: any = null;
      try { parsed = row.notes ? JSON.parse(String(row.notes)) : null; } catch { parsed = null; }
      if (parsed && typeof parsed === 'object') {
        if (parsed.m) {
          out.push({
            id: String(parsed.id ?? row.id), symbol: effectiveSymbol, statement: String(row.claim ?? ''),
            sourceDocument: String(row.source ?? parsed.sd ?? 'Evidence tersimpan'), sourceUrl: parsed.url ?? null,
            publicationDate: String(row.publicationDate ?? parsed.pd ?? ''), speaker: parsed.spk ?? null,
            category: parsed.cat ?? 'OTHER_STRATEGIC', commitmentType: parsed.type ?? 'GUIDANCE',
            targetMetric: parsed.m ?? null, baselineValue: parsed.base ?? null, targetValue: parsed.tgt ?? null,
            targetUnit: parsed.unit ?? null, targetDeadline: parsed.dl ?? null, revisionCount: parsed.rev ?? 0,
          });
        } else if (parsed.statement) {
          out.push(parsed as ManagementCommitment);
        }
      }
    }
    return out;
  }, [serverEvidenceRows, effectiveSymbol]);

  const assembled = useMemo(() => {
    if (isSim) {
      const demo = buildSimulatedAccountabilityDataset();
      return {
        companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
        commitments: demo.commitments,
        reality: demo.reality,
        evidence: demo.evidence,
        theses: demo.theses,
        classification: 'SIMULATED' as const,
        credibilityHistory: demo.credibilityHistory,
      };
    }

    const statements = ((detail?.financials?.statements ?? detail?.statements) ?? []) as any[];
    const ratios = ((detail?.financials?.ratios ?? detail?.ratios) ?? []) as any[];
    let reality: RealityMetric[] = statements.length
      ? buildRealityMetrics({ statements, ratios })
      : [];
    if (!reality.length && stock?.ratios) {
      const r = stock.ratios;
      const m = (code: string, label: string, value: number | null, unit: string): RealityMetric => ({
        code, label, value, unit, period: r.asOfDate ?? null,
        source: `Snapshot terminal (${stock.sourceProvider ?? 'provider'})`, classification: 'LIVE',
      });
      reality = [
        m('REVENUE_GROWTH', 'Revenue growth (snapshot)', r.revenueGrowthPct, '%'),
        m('GROSS_MARGIN', 'Gross margin (snapshot)', r.grossMarginPct, '%'),
        m('OPERATING_MARGIN', 'Operating margin (snapshot)', r.operatingMarginPct, '%'),
        m('NET_MARGIN', 'Net margin (snapshot)', r.netMarginPct, '%'),
        m('NET_INCOME_GROWTH', 'Net income growth (snapshot)', r.netIncomeGrowthPct, '%'),
        m('DER', 'DER (snapshot)', r.der, 'x'),
        m('ROE', 'ROE (snapshot)', r.roePct, '%'),
        m('DIVIDEND_YIELD', 'Dividend yield (snapshot)', r.dividendYieldPct, '%'),
        m('PAYOUT_RATIO', 'Payout ratio (snapshot)', r.payoutRatioPct, '%'),
      ];
    }
    const realityByCode = new Map(reality.map((x) => [x.code, x]));

    const notesCommitments: ManagementCommitment[] = localCommitments.filter((c) => c.symbol === effectiveSymbol);
    const seen = new Set<string>();
    const seenStatements = new Set<string>();
    const commitments = [...apiCommitments, ...serverCommitments, ...notesCommitments].filter((c) => {
      const key = (c.statement ?? '').trim().toLowerCase().slice(0, 160);
      if (seen.has(c.id) || (key && seenStatements.has(key))) return false;
      seen.add(c.id);
      if (key) seenStatements.add(key);
      return true;
    });

    const evidence: EvidenceInput[] = [];
    for (const row of serverEvidenceRows) {
      if (row.linkedSectionKey === 'commitment') continue;
      evidence.push({
        id: String(row.id),
        label: String(row.claim ?? row.label ?? 'Evidence riset'),
        kind: row.evidenceCategory === 'CALCULATED_METRIC' ? 'FINANCIAL_METRIC' : 'FILING',
        source: String(row.source ?? 'Research Workbench'),
        publishedAt: row.publicationDate ?? null,
        stance: row.verificationStatus === 'DISPUTED' ? 'CONTRADICTS' : 'NEUTRAL',
        verificationStatus: ['VERIFIED', 'PENDING', 'DISPUTED', 'STALE'].includes(row.verificationStatus) ? row.verificationStatus : 'PENDING',
        confidence: row.confidence === 'HIGH' ? 0.9 : row.confidence === 'MEDIUM' ? 0.6 : 0.3,
        dataClassification: 'UNVERIFIED',
      });
    }
    for (const n of newsItems.slice(0, 12)) {
      evidence.push({
        id: `NEWS-${n.id ?? n.title}`,
        label: String(n.title ?? n.headline ?? 'Berita pasar'),
        kind: 'NEWS',
        source: String(n.sourceName ?? n.source ?? 'RSS news feed'),
        sourceUrl: n.url ?? null,
        publishedAt: n.publishedAt ?? n.pubDate ?? null,
        topic: n.category ?? null,
        stance: 'UNKNOWN',
        verificationStatus: 'PENDING',
        confidence: 0.4,
      });
    }
    for (const mtr of reality.filter((x) => x.value != null).slice(0, 6)) {
      evidence.push({
        id: `METRIC-${mtr.code}`,
        label: `${mtr.label}: ${fmtVal(mtr.value, mtr.unit)} (${mtr.period ?? '-'})`,
        kind: 'FINANCIAL_METRIC',
        source: mtr.source,
        period: mtr.period ?? null,
        topic: mtr.code,
        stance: 'NEUTRAL',
        verificationStatus: 'VERIFIED',
        confidence: 0.9,
        relatedId: `METRIC:${mtr.code}`,
        dataClassification: mtr.classification,
      });
    }

    const journalTheses = (theses ?? []).filter((t) => (t.symbol ?? '').toUpperCase() === effectiveSymbol);
    const journalInputs: ThesisInput[] = journalTheses.map((t) => ({
      id: t.id,
      title: t.title,
      statement: t.entryRationale || t.title,
      previousStatus: null,
      drivers: [],
    }));
    const localInputs: ThesisInput[] = localTheses
      .filter((t) => t.symbol === effectiveSymbol)
      .map((t) => ({
        id: t.id,
        title: t.title,
        statement: t.statement,
        previousStatus: null,
        drivers: t.drivers.map((d) => ({
          ...d,
          currentValue: d.metricCode ? (realityByCode.get(d.metricCode)?.value ?? d.currentValue) : d.currentValue,
          source: d.metricCode ? (realityByCode.get(d.metricCode)?.source ?? d.source) : d.source,
        })),
      }));

    return {
      companyName: detail?.name ?? detail?.asset?.name ?? stock?.name ?? effectiveSymbol,
      commitments,
      reality,
      evidence,
      theses: [...localInputs, ...journalInputs],
      classification: 'UNVERIFIED' as const,
      credibilityHistory: [] as Array<{ period: string; score: number }>,
    };
  }, [isSim, detail, stock, serverCommitments, serverEvidenceRows, localCommitments, localTheses, effectiveSymbol, theses, newsItems]);

  const periodFilteredEvidence = useMemo(() => {
    if (periodYears === 'ALL') return assembled.evidence;
    const years = Number(periodYears);
    if (!Number.isFinite(years)) return assembled.evidence;
    const cutoff = Date.now() - years * 365 * 86_400_000;
    return assembled.evidence.filter((e) => {
      const t = e.publishedAt ? Date.parse(e.publishedAt) : NaN;
      return Number.isFinite(t) ? t >= cutoff : true;
    });
  }, [assembled.evidence, periodYears]);

  const result = useMemo(
    () =>
      buildInvestmentAccountabilityCenter({
        symbol: effectiveSymbol,
        companyName: assembled.companyName,
        commitments: assembled.commitments,
        reality: assembled.reality,
        evidence: periodFilteredEvidence,
        theses: assembled.theses,
        previousKpis: isSim ? null : (snapshots[0]?.kpisJson ?? null),
        dataClassification: assembled.classification,
        now: new Date().toISOString(),
      }),
    [effectiveSymbol, assembled, periodFilteredEvidence, isSim, snapshots]
  );

  useEffect(() => {
    setLastAnalysisAt(new Date().toISOString());
  }, [result.generatedAt]);

  const kpis = result.kpis;
  const credTrend = useMemo(() => {
    if (isSim) return assembled.credibilityHistory;
    const scored = snapshots.filter((s) => s.credibilityScore != null);
    if (scored.length >= 2) {
      return [...scored].reverse().map((s) => ({ period: String(s.calculatedAt ?? '').slice(0, 10), score: Number(s.credibilityScore) }));
    }
    const byDeadline = new Map<string, number[]>();
    for (const v of result.engine1.verdicts) {
      if (v.achievementRatio == null) continue;
      const c = assembled.commitments.find((x) => x.id === v.commitmentId);
      const yr = (c?.targetDeadline ?? c?.publicationDate ?? '').slice(0, 4) || 'n/a';
      byDeadline.set(yr, [...(byDeadline.get(yr) ?? []), Math.min(1, v.achievementRatio) * 100]);
    }
    return [...byDeadline.entries()].sort().map(([period, vals]) => ({ period, score: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 }));
  }, [isSim, assembled, result.engine1.verdicts, snapshots]);

  const achievementChart = useMemo(() => {
    const items = result.engine1.verdicts.filter((v) => v.achievementRatio != null);
    return {
      categories: items.map((v) => {
        const c = assembled.commitments.find((x) => x.id === v.commitmentId);
        return c?.targetMetric ?? v.commitmentId;
      }),
      values: items.map((v) => Math.round(Math.min(1.25, v.achievementRatio as number) * 1000) / 10),
    };
  }, [result.engine1.verdicts, assembled.commitments]);

  const coverage = useMemo(() => {
    const parts: string[] = [];
    parts.push(detail ? 'Laporan keuangan' : 'Snapshot rasio');
    parts.push(serverEvidenceRows.length ? `Evidence workbench (${serverEvidenceRows.length})` : 'Evidence workbench: —');
    parts.push(newsItems.length ? `News (${newsItems.length})` : 'News: INSUFFICIENT DATA');
    parts.push(overview?.freshness?.latestDate ? `Pasar ${overview.freshness.latestDate}` : 'Pasar: —');
    return parts.join(' · ');
  }, [detail, serverEvidenceRows.length, newsItems.length, overview]);

  /* ---------------- actions ---------------- */
  const forensicWaterfall = useMemo(
    () => buildCommitmentVarianceWaterfall({ commitments: assembled.commitments, verdicts: result.engine1.verdicts, selectedId: forensicCommitmentId }),
    [assembled.commitments, result.engine1.verdicts, forensicCommitmentId]
  );
  const contradictionMatrix = useMemo(
    () => buildContradictionMatrix({ commitments: assembled.commitments, assessments: result.engine2.assessments }),
    [assembled.commitments, result.engine2.assessments]
  );
  const kaplanMeier = useMemo(() => {
    if (isSim) return buildKaplanMeier({ subjects: buildSimulatedThesisCohort(new Date().toISOString()), now: new Date().toISOString() });
    const subjects: Array<{ id: string; createdAt: string; eventAt: string | null; censoredAt: string | null }> = [];
    const nowIso = new Date().toISOString();
    for (const t of localTheses as any[]) {
      const hist = (t.history ?? []) as Array<{ date: string; status: string }>;
      const inv = hist.find((h) => h.status === 'INVALIDATED');
      subjects.push({ id: t.id, createdAt: t.createdAt ?? hist[0]?.date ?? nowIso, eventAt: inv ? inv.date : null, censoredAt: nowIso });
    }
    for (const t of (theses ?? []).filter((x: any) => (x.symbol ?? '').toUpperCase() === effectiveSymbol)) {
      subjects.push({ id: t.id, createdAt: t.createdAt, eventAt: null, censoredAt: nowIso });
    }
    return buildKaplanMeier({ subjects, now: nowIso });
  }, [isSim, localTheses, theses, effectiveSymbol]);
  const attributionNetwork = useMemo(() => {
    const t = assembled.theses.find((x) => x.id === selectedThesisId) ?? assembled.theses[0];
    if (!t) return null;
    const ev = result.engine3.evaluations.find((e) => e.thesisId === t.id);
    if (!ev) return null;
    return buildThesisAttributionNetwork({ thesis: t as any, evaluation: ev as any, assessments: result.engine2.assessments });
  }, [assembled.theses, selectedThesisId, result.engine3.evaluations, result.engine2.assessments]);
  const forensicInsight = useMemo(
    () => buildForensicInsight({
      credibilityHistory: isSim ? buildSimulatedAccountabilityDataset().credibilityHistory : (snapshots ?? []).filter((s: any) => s.credibilityScore != null).slice().reverse().map((s: any) => ({ period: String(s.calculatedAt ?? '').slice(0, 10), score: Number(s.credibilityScore) })),
      verdicts: result.engine1.verdicts,
      commitments: assembled.commitments,
      contradictionCount: result.kpis.evidenceContradictions,
      thesisEvaluations: result.engine3.evaluations,
    }),
    [isSim, snapshots, result.engine1.verdicts, assembled.commitments, result.kpis.evidenceContradictions, result.engine3.evaluations]
  );

  function handleExportForensicReport() {
    const payload = {
      symbol: effectiveSymbol,
      generatedAt: new Date().toISOString(),
      mode: isSim ? 'SIMULATED' : 'REAL',
      varianceWaterfall: forensicWaterfall,
      contradictionMatrix,
      kaplanMeier,
      attributionNetwork,
      forensicInsight,
      methodologyVersion: result.methodologyVersion,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forensic-accountability-${effectiveSymbol.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleAddCommitment(ev: React.FormEvent) {
    ev.preventDefault();
    const f = commitForm;
    if (!f.statement.trim() || !f.sourceDocument.trim() || !f.publicationDate) {
      setSaveStatus('Pernyataan, dokumen sumber, dan tanggal publikasi wajib diisi (hindari komitmen tanpa provenance).');
      return;
    }
    const target = f.target === '' ? null : Number(f.target);
    const baseline = f.baseline === '' ? null : Number(f.baseline);
    const commitment: ManagementCommitment = {
      id: `USER-${Date.now().toString(36)}`,
      symbol: effectiveSymbol,
      companyName: assembled.companyName,
      statement: f.statement.trim(),
      sourceDocument: f.sourceDocument.trim(),
      sourceUrl: f.sourceUrl.trim() || null,
      publicationDate: f.publicationDate,
      speaker: f.speaker.trim() || null,
      category: f.category,
      commitmentType: f.commitmentType,
      targetMetric: target == null ? null : f.targetMetric,
      baselineValue: baseline,
      targetValue: target,
      targetUnit: f.unit || null,
      targetDeadline: f.deadline || null,
      revisionCount: 0,
      dataClassification: 'UNVERIFIED',
    };
    setLocalCommitments((prev) => [commitment, ...prev]);

    let serverNote = 'Tersimpan lokal (mode offline/dev).';
    if (!isSim) {
      try {
        await apiFetch(`/api/v1/accountability/commitments/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({
            companyName: commitment.companyName ?? null,
            statement: commitment.statement,
            sourceDocument: commitment.sourceDocument,
            sourceUrl: commitment.sourceUrl,
            publicationDate: commitment.publicationDate,
            speaker: commitment.speaker,
            category: commitment.category,
            commitmentType: commitment.commitmentType,
            targetMetric: commitment.targetMetric,
            baselineValue: commitment.baselineValue,
            targetValue: commitment.targetValue,
            targetUnit: commitment.targetUnit,
            targetDeadline: commitment.targetDeadline,
            revisionCount: 0,
            sourceType: 'MANUAL',
          }),
        });
        serverNote = 'Tersimpan ke database (management_commitments, CONFIRMED oleh input manual) + salinan lokal.';
        setRefreshTick((t) => t + 1);
      } catch {
        serverNote = 'Tersimpan lokal; penyimpanan ke database belum berhasil (offline/dev).';
      }
    }
    setSaveStatus(serverNote);
    notify('success', 'Commitment record disimpan.');
  }

  async function handleReviewCommitment(c: ManagementCommitment, action: 'CONFIRM' | 'REJECT') {
    if (isSim) return;
    const isServerRow = /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(c.id);
    if (isServerRow) {
      try {
        await apiFetch(`/api/v1/accountability/commitments/${encodeURIComponent(effectiveSymbol)}/${c.id}/review`, {
          method: 'POST',
          body: JSON.stringify({ action, note: `Manual review dari Accountability Center (${action})` }),
        });
        setSaveStatus(action === 'CONFIRM' ? 'Commitment dikonfirmasi (audit trail tercatat).' : 'Commitment ditolak/dibatalkan (audit trail tercatat).');
        setRefreshTick((t) => t + 1);
      } catch {
        setSaveStatus('Review commitment gagal disimpan ke server; coba lagi saat backend tersedia.');
      }
      return;
    }
    if (action === 'REJECT') {
      setLocalCommitments((prev) => prev.filter((x) => x.id !== c.id));
      setApiCommitments((prev) => prev.filter((x) => x.id !== c.id));
      setSaveStatus('Commitment lokal ditolak dan dihapus dari daftar aktif.');
    } else {
      setSaveStatus('Commitment lokal dikonfirmasi untuk siklus analisis ini.');
    }
  }

  async function handleEvidenceReview(aId: string, status: 'VERIFIED' | 'DISPUTED') {
    const isServerEvidence = serverEvidenceRows.some((r) => String(r.id) === aId);
    try {
      if (isServerEvidence) {
        await apiFetch(`/api/v1/research-workbench/workspace/${encodeURIComponent(effectiveSymbol)}/evidence/${aId}`, {
          method: 'PATCH',
          body: JSON.stringify({ verificationStatus: status }),
        });
      } else {
        await apiFetch(`/api/v1/accountability/audit/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({ action: 'EVIDENCE_REVIEWED', entityType: 'EVIDENCE', entityId: aId, detail: { decision: status } }),
        });
      }
      setSaveStatus(`Review evidence disimpan: ${status}.`);
      setRefreshTick((t) => t + 1);
    } catch {
      setSaveStatus('Review evidence belum dapat disimpan (backend tidak tersedia); status lokal tidak diubah.');
    }
  }

  async function handleSaveSnapshot() {
    if (isSim) { setSaveStatus('Snapshot hanya untuk mode data aktual.'); return; }
    try {
      await apiFetch(`/api/v1/accountability/snapshots/${encodeURIComponent(effectiveSymbol)}`, {
        method: 'POST',
        body: JSON.stringify({
          credibilityScore: result.kpis.credibilityIndex,
          credibilityStatus: result.engine1.credibility.status,
          components: result.engine1.credibility.components,
          kpis: result.kpis,
          engineSummary: {
            engine1: { resultStatus: result.engine1.result_status, findings: result.engine1.findings },
            engine2: { resultStatus: result.engine2.result_status, contradictions: result.kpis.evidenceContradictions },
            engine3: { evaluations: result.engine3.evaluations.map((e) => ({ thesisId: e.thesisId, status: e.status, strengthScore: e.strengthScore })) },
            integrations: result.integrations.map((f) => ({ id: f.id, integration: f.integration, severity: f.severity })),
          },
          methodologyVersion: result.methodologyVersion,
          dataClassification: result.dataClassification,
          verifiableCount: result.engine1.credibility.verifiableCount,
        }),
      });
      setSaveStatus('Snapshot analisis disimpan — KPI delta & trend credibility kini dibandingkan terhadap snapshot ini.');
      setRefreshTick((t) => t + 1);
    } catch {
      setSaveStatus('Gagal menyimpan snapshot (backend/database tidak tersedia).');
    }
  }

  async function handleRunPython() {
    setPythonState({ status: 'loading' });
    const realityMap: Record<string, number | null> = {};
    for (const m of assembled.reality) realityMap[m.code] = m.value;
    try {
      const data = await apiFetch<any>(`/api/v1/accountability/evaluate-python`, {
        method: 'POST',
        body: JSON.stringify({
          commitments: assembled.commitments,
          reality: realityMap,
          theses: assembled.theses,
          now: new Date().toISOString(),
        }),
      });
      setPythonState({ status: 'done', data, message: `Python selesai (${data?.methodologyVersion ?? ''}).` });
      if (!isSim) {
        void apiFetch(`/api/v1/accountability/audit/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({ action: 'PYTHON_EVALUATED', entityType: 'EVALUATION', detail: { credibilityScore: data?.credibility?.score ?? null, credibilityStatus: data?.credibility?.status ?? null } }),
        }).catch(() => undefined);
      }
    } catch (e: any) {
      setPythonState({ status: 'error', message: e?.message ?? 'Evaluasi Python tidak tersedia — perhitungan TypeScript tetap dipakai.' });
    }
  }

  async function handleExtract(ev: React.FormEvent) {
    ev.preventDefault();
    if (!extractForm.title.trim() || extractForm.text.trim().length < 20) {
      setSaveStatus('Judul dokumen dan teks (minimal 20 karakter) wajib untuk ekstraksi.');
      return;
    }
    setExtracting(true);
    try {
      const data = await apiFetch<any>(`/api/v1/accountability/extract`, {
        method: 'POST',
        body: JSON.stringify({
          symbol: effectiveSymbol,
          documents: [{ title: extractForm.title, url: extractForm.url || null, publishedAt: extractForm.publishedAt || null, text: extractForm.text }],
        }),
      });
      setDrafts(Array.isArray(data?.drafts) ? data.drafts : []);
      setExtractEngine(`${data?.engine ?? 'heuristic'} · ${data?.model ?? ''}`);
      setSaveStatus('Draft ekstraksi diterima — periksa setiap kutipan sebelum menyimpan sebagai commitment.');
    } catch {
      setSaveStatus('Pipeline ekstraksi tidak tersedia (backend/AI offline). Tempel teks tetap dapat dipakai sebagai commitment manual.');
      setDrafts([]);
    } finally {
      setExtracting(false);
    }
  }

  async function handleSaveDraft(draft: any) {
    const commitment: ManagementCommitment = {
      id: `USER-${Date.now().toString(36)}`,
      symbol: effectiveSymbol,
      companyName: assembled.companyName,
      statement: String(draft.statement ?? ''),
      sourceDocument: String(draft.sourceDocument ?? extractForm.title),
      sourceUrl: draft.sourceUrl ?? null,
      publicationDate: String(draft.publicationDate ?? extractForm.publishedAt ?? new Date().toISOString().slice(0, 10)),
      speaker: draft.speaker ?? null,
      category: (CATEGORIES.includes(draft.category) ? draft.category : 'OTHER_STRATEGIC') as CommitmentCategory,
      commitmentType: (TYPES.includes(draft.commitmentType) ? draft.commitmentType : 'GUIDANCE') as CommitmentType,
      targetMetric: draft.targetMetric ?? null,
      baselineValue: draft.baselineValue ?? null,
      targetValue: draft.targetValue ?? null,
      targetUnit: draft.targetUnit ?? null,
      targetDeadline: draft.targetDeadline ?? null,
      confidenceLanguage: draft.confidenceLanguage ?? null,
      revisionCount: 0,
      dataClassification: 'UNVERIFIED',
    };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(commitment.publicationDate)) commitment.publicationDate = new Date().toISOString().slice(0, 10);
    setLocalCommitments((prev) => [commitment, ...prev]);
    if (!isSim) {
      try {
        await apiFetch(`/api/v1/accountability/commitments/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({
            companyName: commitment.companyName, statement: commitment.statement, sourceDocument: commitment.sourceDocument,
            sourceUrl: commitment.sourceUrl, publicationDate: commitment.publicationDate, speaker: commitment.speaker,
            category: commitment.category, commitmentType: commitment.commitmentType, targetMetric: commitment.targetMetric,
            baselineValue: commitment.baselineValue, targetValue: commitment.targetValue, targetUnit: commitment.targetUnit,
            targetDeadline: commitment.targetDeadline, confidenceLanguage: commitment.confidenceLanguage,
            revisionCount: 0, sourceType: 'AI_EXTRACTED_DRAFT', rawExtractJson: draft,
          }),
        });
        setSaveStatus('Draft ekstraksi disimpan sebagai AI_EXTRACTED_DRAFT (NEEDS_REVIEW) — konfirmasi manual sebelum dihitung penuh.');
        setRefreshTick((t) => t + 1);
      } catch {
        setSaveStatus('Draft disimpan lokal sebagai NEEDS_REVIEW; sinkronisasi database belum berhasil.');
      }
    }
    setDrafts((prev) => prev.filter((d) => d !== draft));
  }

  async function handleCompare() {
    const symbols = compareInput.split(/[,\s]+/).map((s) => s.trim().toUpperCase().replace(/\.JK$/i, '')).filter(Boolean).slice(0, 4);
    if (!symbols.length) return;
    setCompareLoading(true);
    const rows: any[] = [];
    for (const sym of symbols) {
      const snap = stocks.find((s) => s.symbol === sym);
      let metrics: RealityMetric[] = [];
      try {
        const d = await fetchJson<any>(`/api/market/stocks/${encodeURIComponent(sym)}`);
        const stmts = d?.financials?.statements ?? d?.statements ?? [];
        const ratios = d?.financials?.ratios ?? d?.ratios ?? [];
        metrics = buildRealityMetrics({ statements: stmts, ratios });
      } catch { /* snapshot fallback below */ }
      if (!metrics.length && snap?.ratios) {
        const r = snap.ratios;
        metrics = [
          { code: 'REVENUE_GROWTH', label: 'Revenue growth', value: r.revenueGrowthPct, unit: '%', source: 'snapshot', classification: 'LIVE' },
          { code: 'OPERATING_MARGIN', label: 'Operating margin', value: r.operatingMarginPct, unit: '%', source: 'snapshot', classification: 'LIVE' },
          { code: 'ROE', label: 'ROE', value: r.roePct, unit: '%', source: 'snapshot', classification: 'LIVE' },
          { code: 'DER', label: 'DER', value: r.der, unit: 'x', source: 'snapshot', classification: 'LIVE' },
        ];
      }
      const byCode = new Map(metrics.map((m) => [m.code, m.value]));
      rows.push({
        symbol: sym, name: snap?.name ?? sym, sector: snap?.sectorName ?? '—',
        changePct: snap?.changePct ?? null,
        revenueGrowth: byCode.get('REVENUE_GROWTH') ?? null,
        operatingMargin: byCode.get('OPERATING_MARGIN') ?? null,
        roe: byCode.get('ROE') ?? null,
        der: byCode.get('DER') ?? null,
      });
    }
    setCompareRows(rows);
    setCompareLoading(false);
  }

  async function handleSaveDrawerNote() {
    const note = drawerNote.trim();
    if (!note || !drawer) return;
    if (!isSim) {
      try {
        await apiFetch(`/api/v1/accountability/audit/${encodeURIComponent(effectiveSymbol)}`, {
          method: 'POST',
          body: JSON.stringify({ action: 'ANALYST_NOTE', entityType: 'EVIDENCE', entityId: drawer.title.slice(0, 120), detail: { note } }),
        });
        setSaveStatus('Catatan analis tersimpan ke audit trail.');
        setRefreshTick((t) => t + 1);
      } catch {
        setSaveStatus('Catatan belum tersimpan ke server (offline).');
      }
    } else {
      setSaveStatus('Catatan analis (mode demo tidak disimpan ke database).');
    }
    setDrawerNote('');
  }

  function handleAddDriverDraft() {
    const t = Number(driverDraft.target);
    if (!driverDraft.name.trim() || !Number.isFinite(t)) {
      setSaveStatus('Driver thesis butuh nama dan target numerik.');
      return;
    }
    const metric = assembled.reality.find((m) => m.code === driverDraft.metricCode);
    setDriverDrafts((prev) => [
      ...prev,
      {
        id: `DRV-${Date.now().toString(36)}`,
        name: driverDraft.name.trim(),
        category: 'FINANCIAL',
        currentValue: metric?.value ?? null,
        baselineValue: null,
        targetValue: t,
        expectedDirection: driverDraft.direction,
        sensitivity: clampNum(Number(driverDraft.sensitivity), 0.05, 1, 0.7),
        source: metric?.source ?? 'Input manual pengguna',
        metricCode: driverDraft.metricCode,
      },
    ]);
    setSaveStatus(null);
  }

  function handleSaveThesis(ev: React.FormEvent) {
    ev.preventDefault();
    if (!thesisForm.title.trim() || !thesisForm.statement.trim()) {
      setSaveStatus('Judul dan pernyataan thesis wajib diisi.');
      return;
    }
    if (driverDrafts.length === 0) {
      setSaveStatus('Tambahkan minimal satu driver terukur sebelum menyimpan thesis.');
      return;
    }
    const thesis: LocalThesis = {
      id: `THESIS-${Date.now().toString(36)}`,
      symbol: effectiveSymbol,
      title: thesisForm.title.trim(),
      statement: thesisForm.statement.trim(),
      createdAt: new Date().toISOString(),
      drivers: driverDrafts,
    };
    setLocalTheses((prev) => [thesis, ...prev]);
    setThesisForm({ title: '', statement: '' });
    setDriverDrafts([]);
    setSaveStatus('Investment thesis disimpan dan dievaluasi terhadap data terkini.');
    setPanel('thesis');
  }

  function openCommitmentDrawer(c: ManagementCommitment) {
    const v = result.engine1.verdicts.find((x) => x.commitmentId === c.id);
    setDrawer({
      title: `Commitment ${c.id}`,
      kind: `${c.category} · ${c.commitmentType}`,
      lines: [
        ['Pernyataan', c.statement],
        ['Sumber', `${c.sourceDocument}${c.sourceUrl ? ` — ${c.sourceUrl}` : ''}`],
        ['Tanggal publikasi', c.publicationDate],
        ['Pembicara', c.speaker ?? '—'],
        ['Target', `${c.targetValue ?? '—'} ${c.targetUnit ?? ''} (baseline ${c.baselineValue ?? '—'})`],
        ['Deadline', c.targetDeadline ?? 'tidak ditetapkan'],
        ['Status verifikasi', v ? `${v.status} — ${v.explanation}` : 'INSUFFICIENT DATA'],
        ['Klasifikasi data', String(c.dataClassification ?? 'UNVERIFIED')],
      ],
    });
  }

  function openEvidenceDrawer(id: string) {
    const a = result.engine2.assessments.find((x) => x.id === id);
    if (!a) return;
    setDrawer({
      title: a.label,
      kind: `${a.kind} · ${a.classification}`,
      lines: [
        ['Sumber', `${a.source}${a.sourceUrl ? ` — ${a.sourceUrl}` : ''}`],
        ['Diterbitkan', a.publishedAt ?? '—'],
        ['Periode', a.period ?? '—'],
        ['Topik', a.topic ?? '—'],
        ['Stance', a.stance ?? 'UNKNOWN'],
        ['Verifikasi', a.verificationStatus ?? '—'],
        ['Confidence', a.confidence != null ? `${Math.round(a.confidence * 100)}%` : 'INSUFFICIENT DATA'],
        ['Materiality', a.materiality != null ? `${a.materiality}/100` : 'INSUFFICIENT DATA'],
        ['Evidence Impact Score', a.impactScore != null ? `${a.impactScore}/100 (bukan probabilitas kebenaran)` : 'INSUFFICIENT DATA'],
        ...a.impactComponents.map((c): [string, string] => [`Impact · ${c.key}`, c.score != null ? `${c.score}/100 (bobot ${c.weight})` : 'INSUFFICIENT DATA']),
        ['Klasifikasi data', String(a.dataClassification ?? 'UNVERIFIED')],
      ],
    });
  }

  const filteredAssessments = evidenceClassFilter === 'ALL'
    ? result.engine2.assessments
    : result.engine2.assessments.filter((a) => a.classification === evidenceClassFilter);

  const panels: Array<{ id: PanelId; label: string; icon: typeof Scale }> = [
    { id: 'accountability', label: '01 · Management Accountability', icon: Scale },
    { id: 'evidence', label: '02 · Cross-Source Evidence', icon: Network },
    { id: 'thesis', label: '03 · Thesis Decay & Resurrection', icon: LineChart },
  ];

  return (
    <div className="space-y-4" data-testid="investment-intelligence-accountability-center">
      {/* ---------- Header / Command Center ---------- */}
      <Panel
        title="Investment Intelligence & Accountability Center"
        subtitle="Cross-source evidence, management accountability, and thesis intelligence — satu halaman terpadu di Modul 01."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setMode('REAL')} className={`px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'REAL' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>Data Aktual</button>
            <button type="button" onClick={() => setMode('SIM')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] ${mode === 'SIM' ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <FlaskConical className="w-3.5 h-3.5" /> Demo SIMULATED
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative" ref={searchRef}>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] flex items-center gap-1"><Search className="w-3 h-3" /> Emiten (universe BEI WealthRio)</label>
            <input
              className="wt-input !py-1.5 !px-2.5 !text-xs font-mono min-w-[220px]"
              placeholder={isSim ? 'Mode demo: PT Nusantara Mineral Energi (fiktif)' : 'Cari kode / nama / sektor…'}
              disabled={isSim}
              value={isSim ? 'NME — PT Nusantara Mineral Energi (SIMULATED)' : query || symbol}
              onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              onKeyDown={(e) => { if (e.key === 'Enter') selectSymbol((e.target as HTMLInputElement).value); }}
            />
            {showSuggestions && !isSim && suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 w-[320px] rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xl overflow-hidden">
                {suggestions.map((s) => (
                  <button key={s.symbol} type="button" className="w-full text-left px-3 py-2 hover:bg-[var(--wt-blue-soft)] flex items-center justify-between gap-2"
                    onMouseDown={() => selectSymbol(s.symbol)}>
                    <span className="min-w-0">
                      <span className="font-mono text-xs font-semibold text-[var(--wt-text)]">{s.symbol}</span>
                      <span className="block text-[10px] text-[var(--wt-muted)] truncate">{s.name} · {s.sectorName}</span>
                    </span>
                    <span className={`font-mono text-[11px] ${s.changePct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>{s.changePct >= 0 ? '+' : ''}{s.changePct.toFixed(2)}%</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Periode analisis</label>
            <select className="wt-input !py-1.5 !px-2.5 !text-xs" value={periodYears} onChange={(e) => setPeriodYears(e.target.value)}>
              <option value="3">3 tahun terakhir</option>
              <option value="5">5 tahun terakhir</option>
              <option value="10">10 tahun terakhir</option>
              <option value="ALL">Semua data</option>
            </select>
          </div>

          <button type="button" onClick={() => setRefreshTick((t) => t + 1)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh data
          </button>

          <div className="text-[10px] leading-relaxed text-[var(--wt-muted)] ml-auto text-right">
            <div>Emiten aktif: <span className="font-mono font-semibold text-[var(--wt-text)]">{effectiveSymbol}</span>{stock ? ` · ${stock.name}` : isSim ? ' · Fiktif untuk demo' : ''}</div>
            <div>Last analysis: {lastAnalysisAt ? new Date(lastAnalysisAt).toLocaleString('id-ID') : '—'} · Data pasar: {overview?.freshness?.latestDate ?? 'INSUFFICIENT DATA'}</div>
            <div>Source coverage: {coverage}</div>
          </div>
        </div>

        <div className="mt-3">
          <span className="text-[10px] font-mono uppercase text-[var(--wt-muted)] mr-2">Stock universe:</span>
          <select className="wt-input !py-1 !px-2 !text-[11px] font-mono" disabled={isSim} value={effectiveSymbol} onChange={(e) => selectSymbol(e.target.value)}>
            {!isSim && !stocks.some((s) => s.symbol === effectiveSymbol) && <option value={effectiveSymbol}>{effectiveSymbol}</option>}
            {(isSim ? [{ symbol: 'NME', name: 'PT Nusantara Mineral Energi (SIMULATED)' }] : stocks).map((s: any) => (
              <option key={s.symbol} value={s.symbol}>{s.symbol} — {String(s.name).slice(0, 40)}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div>
            <label className="text-[11px] font-mono text-[var(--wt-muted)] block">Bandingkan emiten lain (maks 4, pisahkan koma)</label>
            <input className="wt-input !py-1.5 !px-2.5 !text-xs font-mono min-w-[240px]" placeholder="mis. BBCA, TLKM, ANTM" value={compareInput} onChange={(e) => setCompareInput(e.target.value)} disabled={isSim} />
          </div>
          <button type="button" onClick={handleCompare} disabled={isSim || compareLoading} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] disabled:opacity-50">
            <GitCompareArrows className="w-3.5 h-3.5" /> {compareLoading ? 'Memuat…' : 'Bandingkan'}
          </button>
        </div>
        {compareRows.length > 0 && (
          <div className="mt-3 overflow-auto">
            <table className="w-full text-[11px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Emiten</th><th className="p-2 text-left">Sektor</th><th className="p-2 text-right">Δ Harga</th><th className="p-2 text-right">Revenue Growth</th><th className="p-2 text-right">Operating Margin</th><th className="p-2 text-right">ROE</th><th className="p-2 text-right">DER</th></tr></thead>
              <tbody>
                {compareRows.map((r) => (
                  <tr key={r.symbol} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => selectSymbol(r.symbol)}>
                    <td className="p-2 font-mono font-semibold text-[var(--wt-text)]">{r.symbol}</td>
                    <td className="p-2 text-[var(--wt-muted)]">{r.sector}</td>
                    <td className="p-2 font-mono text-right">{fmtVal(r.changePct, '%')}</td>
                    <td className="p-2 font-mono text-right">{fmtVal(r.revenueGrowth, '%')}</td>
                    <td className="p-2 font-mono text-right">{fmtVal(r.operatingMargin, '%')}</td>
                    <td className="p-2 font-mono text-right">{fmtVal(r.roe, '%')}</td>
                    <td className="p-2 font-mono text-right">{fmtVal(r.der, 'x')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-[10px] text-[var(--wt-muted)] mt-1">Klik baris untuk menjadikan emiten aktif. Metrik dari laporan keuangan/snapshot per emiten — bukan skor gabungan.</div>
          </div>
        )}
      </Panel>

      {isSim && (
        <div className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 px-4 py-3 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[var(--wt-text)]">
            <span className="font-bold">SIMULATED DATA — NOT ACTUAL MARKET INFORMATION.</span>{' '}
            Seluruh angka pada mode ini adalah simulasi untuk PT Nusantara Mineral Energi Tbk (perusahaan fiktif) dan tidak pernah dicampur dengan data aktual di atas.
          </div>
        </div>
      )}

      {!isSim && detailError && (
        <div className="rounded-xl border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/10 px-4 py-3 text-[11px] text-[var(--wt-text)] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[var(--wt-negative)] shrink-0" />
          Laporan keuangan emiten belum tersedia ({detailError}). Verifikasi memakai rasio snapshot terminal bila ada; bagian lain ditandai INSUFFICIENT DATA.
        </div>
      )}

      {/* ---------- KPI Overview ---------- */}
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
        <button type="button" className="text-left" onClick={() => setPanel('accountability')} title="Klik untuk membuka Management Accountability evidence">
          <KpiMetric label="Management Credibility Index" value={kpis.credibilityIndex != null ? `${kpis.credibilityIndex}/100` : 'INSUFFICIENT EVIDENCE'}
            subValue={result.kpiDeltas.credibilityIndex != null ? `Δ ${result.kpiDeltas.credibilityIndex >= 0 ? '+' : ''}${result.kpiDeltas.credibilityIndex} vs snapshot sebelumnya` : 'Δ periode: INSUFFICIENT DATA (belum ada snapshot)'}
            tone={kpis.credibilityIndex == null ? 'warning' : kpis.credibilityIndex >= 70 ? 'positive' : kpis.credibilityIndex >= 45 ? 'warning' : 'negative'} />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('accountability')} title="Klik untuk bukti fulfilled commitments">
          <KpiMetric label="Verified Commitments (Fulfilled)" value={String(kpis.verifiedCommitments)} subValue="Dari verifikasi vs realisasi" tone="positive" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('accountability')} title="Klik untuk bukti unfulfilled commitments">
          <KpiMetric label="Unfulfilled Commitments" value={String(kpis.unfulfilledCommitments)} subValue="Missed / partial / delayed" tone={kpis.unfulfilledCommitments ? 'negative' : 'neutral'} />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('evidence')} title="Klik untuk evidence contradictions">
          <KpiMetric label="Evidence Contradictions" value={String(kpis.evidenceContradictions)} subValue="Pasangan topik berlawanan" tone={kpis.evidenceContradictions ? 'negative' : 'positive'} />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('thesis')} title="Klik untuk daftar thesis aktif">
          <KpiMetric label="Active Investment Theses" value={String(kpis.activeTheses)} subValue={`untuk ${effectiveSymbol}`} tone="neutral" />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('thesis')} title="Klik untuk thesis yang melemah/berisiko">
          <KpiMetric label="Thesis at Risk" value={String(kpis.thesisAtRisk)} subValue="Weakening / At Risk / Invalidated" tone={kpis.thesisAtRisk ? 'negative' : 'positive'} />
        </button>
        <button type="button" className="text-left" onClick={() => setPanel('thesis')} title="Klik untuk thesis yang kembali menguat">
          <KpiMetric label="Thesis Resurrected" value={String(kpis.thesisResurrected)} subValue="Resurrected / potential resurrection" tone={kpis.thesisResurrected ? 'positive' : 'neutral'} />
        </button>
      </div>

      {/* ---------- Segmented engines ---------- */}
      <div className="flex flex-wrap gap-2">
        {panels.map((p) => {
          const Icon = p.icon;
          const active = panel === p.id;
          return (
            <button key={p.id} type="button" onClick={() => setPanel(p.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-[11px] ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
              <Icon className="w-3.5 h-3.5" />{p.label}
            </button>
          );
        })}
      </div>

      {detailLoading && !isSim && (
        <div className="text-[11px] text-[var(--wt-muted)] font-mono">Memuat laporan keuangan {symbol}…</div>
      )}

      {/* ================= PANEL 01 ================= */}
      {panel === 'accountability' && (
        <div className="space-y-4">
          <Panel title="Panel 01 — Management Accountability Intelligence" subtitle="Corporate Promise vs Reality: setiap komitmen diuji terhadap realisasi yang dapat diverifikasi. Aspirasi tidak disamakan dengan janji terukur.">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
              <KpiMetric label="Credibility Score" value={result.engine1.credibility.score != null ? `${result.engine1.credibility.score}/100` : 'INSUFFICIENT EVIDENCE'}
                subValue={`Confidence ${result.engine1.credibility.confidence} · ${result.engine1.credibility.verifiableCount} komitmen terverifikasi`} tone={result.engine1.credibility.score == null ? 'warning' : 'positive'} />
              <KpiMetric label="Fulfilled" value={String(result.engine1.verdicts.filter((v) => v.status === 'FULFILLED').length)} subValue="Jatuh tempo & tercapai ≥95%" tone="positive" />
              <KpiMetric label="On Track / Not Yet Due" value={String(result.engine1.verdicts.filter((v) => v.status === 'ON_TRACK' || v.status === 'NOT_YET_DUE').length)} subValue="Belum jatuh tempo adalah normal" tone="neutral" />
              <KpiMetric label="Unverifiable / Needs Review" value={String(result.engine1.verdicts.filter((v) => v.status === 'UNVERIFIABLE' || v.status === 'NEEDS_REVIEW').length)} subValue="Butuh bukti milestone / review manual" tone="warning" />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Komponen Management Credibility Score (bobot blueprint, dapat dikonfigurasi)</div>
                <div className="space-y-2">
                  {result.engine1.credibility.components.map((c) => (
                    <div key={c.key} className="flex items-center gap-2 text-[11px]">
                      <span className="w-44 shrink-0 text-[var(--wt-muted)]">{c.label} <span className="font-mono">({Math.round(c.weight * 100)}%)</span></span>
                      <span className="flex-1 h-2 rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                        {c.score != null && <span className="block h-full bg-[var(--wt-cyan)]" style={{ width: `${Math.min(100, c.score)}%` }} />}
                      </span>
                      <span className="font-mono w-20 text-right text-[var(--wt-text)]">{c.score != null ? `${c.score}/100` : 'INSUFFICIENT DATA'}</span>
                    </div>
                  ))}
                </div>
                {result.engine1.credibility.notes.map((n) => (
                  <div key={n} className="text-[10px] text-[var(--wt-muted)] mt-2">{n}</div>
                ))}
              </div>
              <FinancialLineChart
                title="Management Credibility / Achievement Trend"
                subtitle={isSim ? 'Simulasi historis credibility (fiktif).' : 'Rata-rata achievement kumulatif per tahun target (dari komitmen terverifikasi).'}
                labels={credTrend.map((x) => x.period)}
                series={[{ name: 'Score', values: credTrend.map((x) => x.score) }]}
                emptyMessage="INSUFFICIENT DATA — butuh ≥2 titik waktu komitmen terverifikasi."
                height={210}
              />
            </div>

            <div className="mt-4">
              <FinancialBarChart
                title="Promise vs Actual — Achievement Ratio (%)"
                subtitle="Target tercapai ditandai ≥100%. Realisasi dari laporan keuangan / metrik sumber nyata."
                categories={achievementChart.categories}
                series={[{ name: 'Achievement %', values: achievementChart.values }]}
                valueSuffix="%"
                emptyMessage="INSUFFICIENT DATA — belum ada komitmen kuantitatif yang terverifikasi."
                height={220}
              />
            </div>

            <div className="mt-4 rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <div className="text-xs font-semibold text-[var(--wt-text)]">Management Commitment Variance Waterfall (forensik)</div>
                <select className="wt-input !py-1 !px-2 !text-[11px] font-mono ml-auto min-w-[220px]" value={forensicWaterfall?.commitment.id ?? ''} onChange={(e) => setForensicCommitmentId(e.target.value)}>
                  {assembled.commitments.filter((c) => c.targetValue != null && c.commitmentType !== 'ASPIRATIONAL').map((c) => (
                    <option key={c.id} value={c.id}>{c.id} · {c.commitmentType} · {c.targetMetric ?? '—'}</option>
                  ))}
                </select>
                <button type="button" onClick={handleExportForensicReport} className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)]">
                  <Download className="w-3 h-3" /> Export Forensic Report
                </button>
              </div>
              {forensicWaterfall ? (
                <>
                  <FinancialWaterfall
                    title={`${forensicWaterfall.commitment.id} — ${forensicWaterfall.commitment.statement.slice(0, 80)}`}
                    subtitle="Target asli (100) → varians aktual → achievement. Bahasa aspiratif tidak diperlakukan sebagai komitmen terukur."
                    steps={forensicWaterfall.steps}
                    valueFormatter={(v: number) => `${v.toFixed(0)}%`}
                    height={240}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-2 text-[11px]">
                    <div className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2"><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Identified explanation · </span><span className="text-[var(--wt-text)]">{forensicWaterfall.identifiedExplanation}</span></div>
                    <div className="rounded-lg border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-2.5 py-2"><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Unresolved variance · </span><span className="text-[var(--wt-text)]">{forensicWaterfall.unresolvedVariancePct}% belum teratribusi — atribusi kuantitatif per penyebab tidak tersedia pada evidence saat ini.</span></div>
                    <div className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2"><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Dikecualikan · </span><span className="text-[var(--wt-text)]">{forensicWaterfall.excludedAspirational} aspirational · {forensicWaterfall.excludedNonQuantitative} non-kuantitatif (tidak masuk waterfall)</span></div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {forensicWaterfall.byType.map((t) => <StatusTextBadge key={t.type} label={`${t.type}: ${t.measurable} terukur · mean ${t.meanAchievementPct ?? '—'}%`} tone={t.type === 'EXPLICIT' ? 'positive' : 'neutral'} />)}
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada komitmen kuantitatif terverifikasi (EXPLICIT/GUIDANCE/CONDITIONAL) pada emiten ini.</div>
              )}
            </div>

            <div className="mt-4 overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                  <th className="p-2 text-left">Commitment (kutipan asli)</th><th className="p-2 text-left">Kategori / Tipe</th>
                  <th className="p-2 text-left">Target</th><th className="p-2 text-left">Aktual</th><th className="p-2 text-left">Achievement</th>
                  <th className="p-2 text-left">Status</th><th className="p-2 text-left">Deadline</th><th className="p-2 text-left">Sumber</th>
                  {!isSim && <th className="p-2 text-left">Manual Review</th>}
                </tr></thead>
                <tbody>
                  {assembled.commitments.length === 0 && (
                    <tr><td colSpan={8} className="p-3 text-[var(--wt-muted)]">Belum ada Management Commitment Record untuk {effectiveSymbol}. Tambahkan manual di bawah (wajib kutipan + sumber), atau gunakan mode SIMULATED untuk demonstrasi. Sistem tidak mengarang pernyataan manajemen.</td></tr>
                  )}
                  {assembled.commitments.map((c) => {
                    const v = result.engine1.verdicts.find((x) => x.commitmentId === c.id);
                    return (
                      <tr key={c.id} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => openCommitmentDrawer(c)}>
                        <td className="p-2 max-w-[340px]"><div className="text-[var(--wt-text)] line-clamp-2">{c.statement}</div><div className="text-[10px] text-[var(--wt-muted)]">{c.speaker ?? '—'} · {c.publicationDate}</div></td>
                        <td className="p-2 text-[var(--wt-muted)]">{c.category}<div className="text-[10px]">{c.commitmentType}</div></td>
                        <td className="p-2 font-mono">{c.targetValue != null ? fmtVal(c.targetValue, c.targetUnit) : 'non-kuantitatif'}</td>
                        <td className="p-2 font-mono">{v ? fmtVal(v.actualValue, c.targetUnit) : '—'}</td>
                        <td className="p-2 font-mono">{v?.achievementRatio != null ? `${Math.round(v.achievementRatio * 100)}%` : '—'}</td>
                        <td className="p-2">{v && <StatusTextBadge label={v.status} tone={commitmentStatusTone(v.status)} />}</td>
                        <td className="p-2 font-mono text-[var(--wt-muted)]">{c.targetDeadline ?? '—'}</td>
                        <td className="p-2 text-[var(--wt-muted)] max-w-[180px] truncate" title={c.sourceUrl ?? c.sourceDocument}>{c.sourceDocument}</td>
                        {!isSim && (
                          <td className="p-2 whitespace-nowrap">
                            <button type="button" className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] mr-1"
                              onClick={(e) => { e.stopPropagation(); void handleReviewCommitment(c, 'CONFIRM'); }}>Confirm</button>
                            <button type="button" className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)] hover:bg-[var(--wt-negative)]/10"
                              onClick={(e) => { e.stopPropagation(); void handleReviewCommitment(c, 'REJECT'); }}>Reject</button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {(['NOT_YET_DUE', 'ON_TRACK', 'PARTIALLY_FULFILLED', 'FULFILLED', 'MISSED', 'DELAYED', 'REVISED', 'CANCELLED', 'UNVERIFIABLE', 'NEEDS_REVIEW'] as const).map((s) => {
                const n = result.engine1.verdicts.filter((v) => v.status === s).length;
                return n > 0 ? <StatusTextBadge key={s} label={`${s} · ${n}`} tone={commitmentStatusTone(s)} /> : null;
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={handleSaveSnapshot} disabled={isSim} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-50">
                <Save className="w-3.5 h-3.5" /> Simpan snapshot analisis
              </button>
              <button type="button" onClick={handleRunPython} disabled={pythonState.status === 'loading'} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] disabled:opacity-50">
                <ClipboardCheck className="w-3.5 h-3.5" /> {pythonState.status === 'loading' ? 'Python menghitung…' : 'Verifikasi via Python (deterministik)'}
              </button>
              {saveStatus && <span className="text-[10px] text-[var(--wt-muted)]">{saveStatus}</span>}
            </div>
            {pythonState.status === 'done' && pythonState.data && (
              <div className="mt-2 rounded-xl border border-[var(--wt-border)] px-3 py-2 text-[11px] text-[var(--wt-text)]">
                <span className="font-mono text-[10px] text-[var(--wt-muted)]">PYTHON · {pythonState.data.methodologyVersion} · </span>
                Credibility: {pythonState.data.credibility?.score != null ? `${pythonState.data.credibility.score}/100` : pythonState.data.credibility?.status} ·{' '}
                {Array.isArray(pythonState.data.verdicts) ? `${pythonState.data.verdicts.filter((v: any) => v.status === 'FULFILLED').length} fulfilled / ${pythonState.data.verdicts.length} commitment` : ''}
                <span className="text-[var(--wt-muted)]"> — hasil Python dibandingkan dengan perhitungan TypeScript di atas (paritas metodologi IAC-CORE-v1).</span>
              </div>
            )}
            {pythonState.status === 'error' && <div className="mt-2 text-[10px] text-[var(--wt-warning)]">{pythonState.message}</div>}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <FinancialBarChart
                title="Management Guidance Accuracy by Type"
                subtitle="Rata-rata achievement per tipe komitmen (EXPLICIT/GUIDANCE/…). Aspirational tidak terukur dan tidak dihitung."
                categories={result.guidanceByType.map((g) => g.type)}
                series={[{ name: 'Mean achievement %', values: result.guidanceByType.map((g) => g.meanAchievementPct) }]}
                valueSuffix="%"
                emptyMessage="INSUFFICIENT DATA — belum ada komitmen terukur per tipe."
                height={200}
              />
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Commitment Performance by Category</div>
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Kategori</th><th className="p-2 text-right">N</th><th className="p-2 text-right">Terukur</th><th className="p-2 text-right">Mean Achievement</th><th className="p-2 text-right">Fulfilled</th><th className="p-2 text-right">Missed/Partial</th></tr></thead>
                  <tbody>
                    {result.categoryPerformance.length === 0 && <tr><td colSpan={6} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA</td></tr>}
                    {result.categoryPerformance.map((c) => (
                      <tr key={c.category} className="border-b border-[var(--wt-border)]">
                        <td className="p-2 font-mono text-[10px]">{c.category}</td>
                        <td className="p-2 font-mono text-right">{c.commitments}</td>
                        <td className="p-2 font-mono text-right">{c.measurable}</td>
                        <td className="p-2 font-mono text-right">{c.meanAchievementPct != null ? `${c.meanAchievementPct}%` : '—'}</td>
                        <td className="p-2 font-mono text-right text-[var(--wt-positive)]">{c.fulfilled}</td>
                        <td className="p-2 font-mono text-right text-[var(--wt-negative)]">{c.missedOrPartial}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Management Accountability Heatmap (kategori × status)</div>
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Kategori</th><th className="p-2 text-center">Fulfilled</th><th className="p-2 text-center">On Track / Belum Jatuh Tempo</th><th className="p-2 text-center">Missed / Partial</th><th className="p-2 text-center">Unverifiable</th></tr></thead>
                  <tbody>
                    {result.categoryPerformance.length === 0 && <tr><td colSpan={5} className="p-2 text-[var(--wt-muted)]">INSUFFICIENT DATA</td></tr>}
                    {result.categoryPerformance.map((c) => {
                      const vs = result.engine1.verdicts.filter((v) => assembled.commitments.find((x) => x.id === v.commitmentId)?.category === c.category);
                      const cell = (n: number, positive = false) => (
                        <td className="p-2 text-center font-mono" style={{ background: n === 0 ? 'transparent' : positive ? 'rgba(16,185,129,0.18)' : 'rgba(245,158,11,0.16)' }}>{n > 0 ? n : '—'}</td>
                      );
                      return (
                        <tr key={c.category} className="border-b border-[var(--wt-border)]">
                          <td className="p-2 font-mono text-[10px]">{c.category}</td>
                          {cell(vs.filter((v) => v.status === 'FULFILLED').length, true)}
                          {cell(vs.filter((v) => v.status === 'ON_TRACK' || v.status === 'NOT_YET_DUE').length, true)}
                          {cell(vs.filter((v) => v.status === 'MISSED' || v.status === 'PARTIALLY_FULFILLED' || v.status === 'DELAYED').length)}
                          {cell(vs.filter((v) => v.status === 'UNVERIFIABLE' || v.status === 'NEEDS_REVIEW').length)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Fulfillment Gap (100% − achievement per komitmen terukur)</div>
                <div className="space-y-1.5">
                  {result.engine1.verdicts.filter((v) => v.achievementRatio != null).sort((a, b) => (b.achievementRatio ?? 0) - (a.achievementRatio ?? 0)).slice(0, 8).map((v) => {
                    const gap = Math.max(0, 100 - Math.round(Math.min(1, v.achievementRatio as number) * 100));
                    const c = assembled.commitments.find((x) => x.id === v.commitmentId);
                    return (
                      <div key={v.commitmentId} className="flex items-center gap-2 text-[10px]">
                        <span className="w-36 shrink-0 font-mono text-[var(--wt-muted)] truncate">{c?.targetMetric ?? v.commitmentId}</span>
                        <span className="flex-1 h-2 rounded-full bg-[var(--wt-elevated)] overflow-hidden"><span className="block h-full bg-[var(--wt-warning)]" style={{ width: `${gap}%` }} /></span>
                        <span className="font-mono w-14 text-right text-[var(--wt-text)]">gap {gap}%</span>
                      </div>
                    );
                  })}
                  {result.engine1.verdicts.filter((v) => v.achievementRatio != null).length === 0 && <div className="text-[10px] text-[var(--wt-muted)]">INSUFFICIENT DATA</div>}
                </div>
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mt-4 mb-2">Commitment Timeline</div>
                <div className="space-y-1">
                  {[...assembled.commitments].sort((a, b) => String(a.targetDeadline ?? a.publicationDate).localeCompare(String(b.targetDeadline ?? b.publicationDate))).slice(0, 10).map((c) => {
                    const v = result.engine1.verdicts.find((x) => x.commitmentId === c.id);
                    return (
                      <div key={c.id} className="flex items-center gap-2 text-[10px] text-[var(--wt-muted)] cursor-pointer" onClick={() => openCommitmentDrawer(c)}>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${v?.status === 'FULFILLED' ? 'bg-[var(--wt-positive)]' : v?.status === 'MISSED' ? 'bg-[var(--wt-negative)]' : 'bg-[var(--wt-warning)]'}`} />
                        <span className="font-mono shrink-0">{c.targetDeadline ?? c.publicationDate}</span>
                        <span className="truncate text-[var(--wt-text)]">{c.statement}</span>
                        {v && <StatusTextBadge label={v.status} tone={commitmentStatusTone(v.status)} />}
                      </div>
                    );
                  })}
                  {assembled.commitments.length === 0 && <div className="text-[10px] text-[var(--wt-muted)]">Belum ada komitmen.</div>}
                </div>
              </div>
            </div>

            {!isSim && auditRows.length > 0 && (
              <div className="mt-4">
                <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-1.5">Audit Trail (terbaru)</div>
                <div className="space-y-1">
                  {auditRows.slice(0, 8).map((r) => (
                    <div key={r.id} className="flex items-center gap-2 text-[10px] text-[var(--wt-muted)]">
                      <span className="font-mono shrink-0">{String(r.createdAt ?? '').slice(0, 19).replace('T', ' ')}</span>
                      <span className="font-semibold text-[var(--wt-text)] shrink-0">{r.action}</span>
                      <span className="truncate">{r.detailJson?.note ?? r.detailJson?.action ?? r.entityType ?? ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          {!isSim && (
            <Panel title="Tambah Management Commitment Record (manual review)" subtitle="Hasil ekstraksi/input disimpan sebagai UNVERIFIED/PENDING sampai Anda memverifikasinya. Koreksi selalu mungkin — tidak ada pernyataan yang dibuat sistem.">
              <form onSubmit={handleAddCommitment} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <label className="md:col-span-3">Pernyataan asli manajemen<textarea required className="wt-input w-full mt-1 !text-xs" rows={2} value={commitForm.statement} onChange={(e) => setCommitForm({ ...commitForm, statement: e.target.value })} placeholder="Tempel kutipan pernyataan persis dari dokumen sumber…" /></label>
                <label>Dokumen sumber<input required className="wt-input w-full mt-1 !text-xs" value={commitForm.sourceDocument} onChange={(e) => setCommitForm({ ...commitForm, sourceDocument: e.target.value })} placeholder="mis. Public expose, keterbukaan informasi, annual report" /></label>
                <label>URL sumber (opsional)<input className="wt-input w-full mt-1 !text-xs" value={commitForm.sourceUrl} onChange={(e) => setCommitForm({ ...commitForm, sourceUrl: e.target.value })} placeholder="https://…" /></label>
                <label>Tanggal publikasi<input required type="date" className="wt-input w-full mt-1 !text-xs" value={commitForm.publicationDate} onChange={(e) => setCommitForm({ ...commitForm, publicationDate: e.target.value })} /></label>
                <label>Pembicara<input className="wt-input w-full mt-1 !text-xs" value={commitForm.speaker} onChange={(e) => setCommitForm({ ...commitForm, speaker: e.target.value })} placeholder="Nama/jabatan manajemen" /></label>
                <label>Kategori<select className="wt-input w-full mt-1 !text-xs" value={commitForm.category} onChange={(e) => setCommitForm({ ...commitForm, category: e.target.value as CommitmentCategory })}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
                <label>Tipe komitmen<select className="wt-input w-full mt-1 !text-xs" value={commitForm.commitmentType} onChange={(e) => setCommitForm({ ...commitForm, commitmentType: e.target.value as CommitmentType })}>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                <label>Metrik target<select className="wt-input w-full mt-1 !text-xs" value={commitForm.targetMetric} onChange={(e) => setCommitForm({ ...commitForm, targetMetric: e.target.value })}>{assembled.reality.map((m) => <option key={m.code} value={m.code}>{m.label} ({m.code})</option>)}</select></label>
                <label>Baseline<input type="number" step="any" className="wt-input w-full mt-1 !text-xs" value={commitForm.baseline} onChange={(e) => setCommitForm({ ...commitForm, baseline: e.target.value })} placeholder="kosongkan bila tidak diketahui" /></label>
                <label>Target<input type="number" step="any" className="wt-input w-full mt-1 !text-xs" value={commitForm.target} onChange={(e) => setCommitForm({ ...commitForm, target: e.target.value })} placeholder="kosongkan = non-kuantitatif" /></label>
                <label>Satuan<input className="wt-input w-full mt-1 !text-xs" value={commitForm.unit} onChange={(e) => setCommitForm({ ...commitForm, unit: e.target.value })} /></label>
                <label>Deadline target<input type="date" className="wt-input w-full mt-1 !text-xs" value={commitForm.deadline} onChange={(e) => setCommitForm({ ...commitForm, deadline: e.target.value })} /></label>
                <div className="md:col-span-3 flex items-center gap-3">
                  <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]"><Plus className="w-3.5 h-3.5" /> Simpan commitment</button>
                  {saveStatus && <span className="text-[10px] text-[var(--wt-muted)]">{saveStatus}</span>}
                </div>
              </form>
            </Panel>
          )}

          {!isSim && (
            <Panel title="AI Extraction Pipeline — Draft Commitment dari Dokumen" subtitle="Tempel teks public expose / earnings release / keterbukaan informasi. AI (bila provider aktif) atau ekstraksi heuristik deterministik hanya menghasilkan DRAFT verbatim berstatus NEEDS_REVIEW — tidak ada target yang dikarang, dan draft wajib Anda review sebelum disimpan.">
              <form onSubmit={handleExtract} className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                <label>Judul dokumen<input required className="wt-input w-full mt-1 !text-xs" value={extractForm.title} onChange={(e) => setExtractForm({ ...extractForm, title: e.target.value })} placeholder="mis. Public expose FY2026 / Earnings release Q3" /></label>
                <label>URL sumber (opsional)<input className="wt-input w-full mt-1 !text-xs" value={extractForm.url} onChange={(e) => setExtractForm({ ...extractForm, url: e.target.value })} placeholder="https://…" /></label>
                <label>Tanggal publikasi<input type="date" className="wt-input w-full mt-1 !text-xs" value={extractForm.publishedAt} onChange={(e) => setExtractForm({ ...extractForm, publishedAt: e.target.value })} /></label>
                <label className="md:col-span-3">Teks dokumen<textarea required rows={6} className="wt-input w-full mt-1 !text-xs" value={extractForm.text} onChange={(e) => setExtractForm({ ...extractForm, text: e.target.value })} placeholder="Tempel teks dokumen di sini. Contoh kalimat yang terdeteksi: 'Manajemen menargetkan pertumbuhan pendapatan sebesar 20% pada tahun 2027.'" /></label>
                <div className="md:col-span-3 flex items-center gap-3">
                  <button type="submit" disabled={extracting} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-50">
                    <FileSearch className="w-3.5 h-3.5" /> {extracting ? 'Mengekstrak…' : 'Jalankan ekstraksi'}
                  </button>
                  {extractEngine && <span className="text-[10px] font-mono text-[var(--wt-muted)]">engine: {extractEngine}</span>}
                </div>
              </form>
              {drafts.length > 0 && (
                <div className="mt-3 space-y-2">
                  <div className="text-[11px] font-semibold text-[var(--wt-text)]">Draft hasil ekstraksi ({drafts.length}) — review sebelum simpan</div>
                  {drafts.map((d, i) => (
                    <div key={i} className="rounded-xl border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-2.5 text-[11px]">
                      <div className="text-[var(--wt-text)]">“{String(d.statement)}”</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <StatusTextBadge label={String(d.category ?? 'OTHER_STRATEGIC')} tone="info" />
                        <StatusTextBadge label={String(d.commitmentType ?? 'GUIDANCE')} tone="neutral" />
                        <StatusTextBadge label="NEEDS REVIEW" tone="warning" />
                        <span className="font-mono text-[10px] text-[var(--wt-muted)]">
                          {d.targetValue != null ? `target ${d.targetValue} ${d.targetUnit ?? ''}` : 'target numerik: tidak ditemukan di teks'} · deadline {String(d.targetDeadline ?? '—')} · method {String(d.extractionMethod ?? 'HEURISTIC')}
                        </span>
                        <button type="button" onClick={() => void handleSaveDraft(d)} className="ml-auto px-2.5 py-1 rounded-md bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[10px] text-[var(--wt-text)]">Simpan sebagai draft commitment</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          )}
        </div>
      )}

      {/* ================= PANEL 02 ================= */}
      {panel === 'evidence' && (
        <div className="space-y-4">
          <Panel title="Panel 02 — Cross-Source Evidence Intelligence" subtitle="Information Asymmetry Discovery: evidence dari filing, keuangan, pasar, dan berita dihubungkan per topik. Kemiripan ≠ kausalitas.">
            <EvidenceGraphSvg
              result={result}
              onNodeClick={(refId, type) => {
                if (type === 'EVIDENCE') openEvidenceDrawer(refId);
                else if (type === 'COMMITMENT') {
                  const c = assembled.commitments.find((x) => x.id === refId);
                  if (c) openCommitmentDrawer(c);
                } else if (type === 'METRIC') {
                  const m = assembled.reality.find((x) => x.code === refId);
                  if (m) setDrawer({ title: m.label, kind: 'Metrik realita', lines: [['Nilai', fmtVal(m.value, m.unit)], ['Periode', m.period ?? '—'], ['Sumber', m.source], ['Klasifikasi', m.classification]] });
                } else {
                  setDrawer({ title: refId, kind: 'Entitas', lines: [['Emiten', effectiveSymbol], ['Keterangan', 'Node konteks pada evidence graph.']] });
                }
              }}
            />
            <div className="mt-4">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Evidence Contradiction Matrix (forensik) — klik sel untuk membuka evidence</div>
              <div className="overflow-auto">
                <table className="w-full text-[11px]">
                  <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                    <th className="p-2 text-left sticky left-0 bg-[var(--wt-surface)]">Klaim \ Sumber</th>
                    {contradictionMatrix.columns.map((c) => <th key={c.id} className="p-2 text-center min-w-[118px]">{c.label}</th>)}
                  </tr></thead>
                  <tbody>
                    {contradictionMatrix.rows.map((row) => (
                      <tr key={row.id} className="border-b border-[var(--wt-border)]">
                        <td className="p-2 text-[var(--wt-text)] font-medium sticky left-0 bg-[var(--wt-surface)]">{row.label}</td>
                        {contradictionMatrix.columns.map((col) => {
                          const cell = contradictionMatrix.cells.find((x) => x.rowId === row.id && x.columnId === col.id)!;
                          const style = cell.state === 'VERIFIED SUPPORT'
                            ? { background: 'rgba(33,214,163,0.16)', color: '#21D6A3' }
                            : cell.state === 'CONTRADICTION'
                              ? { background: 'rgba(255,100,124,0.16)', color: '#FF647C' }
                              : cell.state === 'PARTIAL SUPPORT' || cell.state === 'PENDING REVIEW'
                                ? { background: 'rgba(255,189,89,0.12)', color: '#FFBD59' }
                                : { background: 'transparent', color: 'var(--wt-muted)' };
                          return (
                            <td key={col.id} className="p-1.5 text-center">
                              <button type="button" className="w-full rounded-md px-1.5 py-1.5 text-[9px] font-mono font-semibold border border-transparent hover:border-[var(--wt-border)]"
                                style={style}
                                onClick={() => {
                                  const items = result.engine2.assessments.filter((a) => cell.evidenceIds.includes(a.id));
                                  setDrawer({
                                    title: `${row.label} × ${col.label}`,
                                    kind: cell.state,
                                    lines: [
                                      ['Status sel', cell.state],
                                      ['Ringkasan', cell.summary],
                                      ...items.slice(0, 6).map((a): [string, string] => [`Evidence · ${a.source}`, `${a.label} — ${a.classification} · ${a.publishedAt ?? a.period ?? '—'}${a.sourceUrl ? ` · ${a.sourceUrl}` : ''}`]),
                                      ...(items.length === 0 ? [['Evidence', 'NOT AVAILABLE pada sumber ini untuk baris klaim tersebut.'] as [string, string]] : []),
                                    ],
                                  });
                                }}>
                                {cell.state}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">Sel dihitung dari assessments evidence berjalan: CONTRADICTION bila ada item terklasifikasi kontradiktif; VERIFIED SUPPORT bila ada item VERIFIED; PARTIAL bila hanya SUPPORTED; PENDING REVIEW bila item ada tetapi belum terverifikasi; NOT AVAILABLE bila tidak ada evidence pada sumber itu.</div>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-2">
              {(['VERIFIED', 'SUPPORTED', 'CONTRADICTED', 'UNCONFIRMED', 'EMERGING', 'STALE', 'INSUFFICIENT DATA'] as const).map((cls) => {
                const n = result.engine2.assessments.filter((a) => a.classification === cls).length;
                return n > 0 ? <StatusTextBadge key={cls} label={`${cls} · ${n}`} tone={evidenceTone(cls)} /> : null;
              })}
            </div>

            {result.engine2.graph.contradictions.length > 0 && (
              <div className="mt-4 space-y-2">
                <div className="text-[11px] font-semibold text-[var(--wt-text)] flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-negative)]" /> Evidence Contradiction Report</div>
                {result.engine2.graph.contradictions.map((c, i) => (
                  <div key={i} className="rounded-xl border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-3 py-2 text-[11px] text-[var(--wt-text)]">
                    <span className="font-mono text-[10px] text-[var(--wt-muted)]">[{c.topic}]</span> {c.explanation}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center gap-2">
              <label className="text-[11px] text-[var(--wt-muted)]">Filter klasifikasi</label>
              <select className="wt-input !py-1 !px-2 !text-[11px]" value={evidenceClassFilter} onChange={(e) => setEvidenceClassFilter(e.target.value)}>
                <option value="ALL">Semua</option>
                {['VERIFIED', 'SUPPORTED', 'CONTRADICTED', 'UNCONFIRMED', 'EMERGING', 'STALE', 'INSUFFICIENT DATA'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="mt-3 overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                  <th className="p-2 text-left">Evidence</th><th className="p-2 text-left">Jenis</th><th className="p-2 text-left">Sumber</th>
                  <th className="p-2 text-left">Tanggal</th><th className="p-2 text-left">Klasifikasi</th><th className="p-2 text-right">Impact</th><th className="p-2 text-right">Materiality</th>
                  {!isSim && <th className="p-2 text-left">Manual Review</th>}
                </tr></thead>
                <tbody>
                  {filteredAssessments.length === 0 && <tr><td colSpan={7} className="p-3 text-[var(--wt-muted)]">INSUFFICIENT DATA — tidak ada evidence pada filter/periode ini. Evidence tersedia dari laporan keuangan, Research Workbench, dan news feed existing.</td></tr>}
                  {filteredAssessments.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--wt-border)] cursor-pointer hover:bg-[var(--wt-blue-soft)]" onClick={() => openEvidenceDrawer(a.id)}>
                      <td className="p-2 max-w-[360px]"><div className="text-[var(--wt-text)] line-clamp-2">{a.label}</div>{a.topic && <div className="text-[10px] font-mono text-[var(--wt-muted)]">topic: {a.topic}</div>}</td>
                      <td className="p-2 text-[var(--wt-muted)]">{a.kind}</td>
                      <td className="p-2 text-[var(--wt-muted)] max-w-[180px] truncate" title={a.source}>{a.source}</td>
                      <td className="p-2 font-mono text-[var(--wt-muted)]">{a.publishedAt ?? a.period ?? '—'}</td>
                      <td className="p-2"><StatusTextBadge label={a.classification} tone={evidenceTone(a.classification)} /></td>
                      <td className="p-2 font-mono text-right">{a.impactScore != null ? `${a.impactScore}` : '—'}</td>
                      <td className="p-2 font-mono text-right">{a.materiality != null ? `${a.materiality}/100` : '—'}</td>
                      {!isSim && (
                        <td className="p-2 whitespace-nowrap">
                          <button type="button" className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] mr-1"
                            onClick={(e) => { e.stopPropagation(); void handleEvidenceReview(a.id, 'VERIFIED'); }}>Confirm</button>
                          <button type="button" className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)] hover:bg-[var(--wt-negative)]/10"
                            onClick={(e) => { e.stopPropagation(); void handleEvidenceReview(a.id, 'DISPUTED'); }}>Dispute</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2">Intelligence Source Registry (reliability per sumber)</div>
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sumber</th><th className="p-2 text-left">Reliability</th><th className="p-2 text-left">Contoh / catatan</th></tr></thead>
                <tbody>
                  {SOURCE_REGISTRY.map((s) => (
                    <tr key={s.key} className="border-b border-[var(--wt-border)]">
                      <td className="p-2 text-[var(--wt-text)]">{s.label} <span className="font-mono text-[10px] text-[var(--wt-muted)]">{s.key}</span></td>
                      <td className="p-2"><StatusTextBadge label={s.reliability} tone={s.reliability === 'HIGH' ? 'positive' : s.reliability === 'MEDIUM' ? 'info' : 'warning'} /></td>
                      <td className="p-2 text-[var(--wt-muted)]">{s.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">Feed berita/komoditas langsung yang belum terhubung ditandai INSUFFICIENT DATA pada evidence terkait — tidak pernah diisi angka proksi sebagai data aktual.</div>
            </div>
          </Panel>
        </div>
      )}

      {/* ================= PANEL 03 ================= */}
      {panel === 'thesis' && (
        <div className="space-y-4">
          <Panel title="Panel 03 — Investment Thesis Intelligence" subtitle="Thesis Decay & Resurrection: status berubah mengikuti driver terukur. Satu indikator membaik tidak otomatis memulihkan thesis.">
            <div className="mb-4 rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-1">Thesis Survival Analysis — Kaplan-Meier (forensik)</div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--wt-muted)] mb-2">
                <span>Kohort: <b className="text-[var(--wt-text)]">n={kaplanMeier.sampleSize}</b> thesis · event invalidasi: <b className="text-[var(--wt-text)]">{kaplanMeier.eventCount}</b> · censored: <b className="text-[var(--wt-text)]">{kaplanMeier.censoredCount}</b></span>
                <StatusTextBadge label={kaplanMeier.status} tone={kaplanMeier.status === 'OK' ? 'positive' : 'warning'} />
                {isSim && <span className="font-mono" style={{ color: '#FFBD59' }}>SIMULATED cohort (12 thesis fiktif)</span>}
                {!isSim && <span>Kohort mode aktual = thesis lokal tercatat (semua simbol) + journal simbol aktif; tanggal invalidasi hanya dari histori thesis yang tercatat.</span>}
              </div>
              {kaplanMeier.status === 'OK' ? (
                <FinancialLineChart
                  title="Kaplan-Meier Survival Estimate (thesis masih valid)"
                  subtitle="Event = invalidasi pertama tercatat · Censoring = masih aktif / akhir observasi · CI Greenwood plain (bukan log-log)"
                  labels={kaplanMeier.points.map((p) => `${p.days}d`)}
                  series={[
                    { name: 'Survival', values: kaplanMeier.points.map((p) => Math.round(p.survival * 1000) / 10) },
                    { name: 'CI low', values: kaplanMeier.points.map((p) => Math.round(p.ciLow * 1000) / 10), dashed: true },
                    { name: 'CI high', values: kaplanMeier.points.map((p) => Math.round(p.ciHigh * 1000) / 10), dashed: true },
                  ]}
                  yAxisSuffix="%"
                  height={240}
                />
              ) : (
                <div className="rounded-lg border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 px-3 py-2.5 text-[11px] text-[var(--wt-text)]">
                  INSUFFICIENT DATA — {kaplanMeier.reason} Kurva tidak digambar pada sampel tidak memadai.
                </div>
              )}
              <div className="text-[10px] text-[var(--wt-muted)] mt-1">{kaplanMeier.reason}</div>
            </div>

            <div className="mb-4 rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-1">Thesis Driver Attribution Network (forensik)</div>
              <div className="text-[10px] text-[var(--wt-muted)] mb-2">Bobot edge hanya bila kontribusi terukur (sensitivity/support driver); tautan evidence tanpa bobot terukur digambar putus-putus tanpa angka.</div>
              {attributionNetwork ? (
                <AttributionNetworkSvg
                  network={attributionNetwork}
                  onNodeClick={(node) => setDrawer({
                    title: node.label,
                    kind: node.type,
                    lines: [
                      ['Tipe node', node.type],
                      ['Thesis terkait', (assembled.theses.find((x) => x.id === selectedThesisId) ?? assembled.theses[0])?.title ?? '—'],
                      ['Bobot terukur', attributionNetwork.edges.filter((e) => e.source === node.id || e.target === node.id).map((e) => `${e.label}${e.weight != null ? ` (weight ${e.weight})` : ''}`).join(' · ') || 'tidak ada edge terukur dari node ini'],
                    ],
                  })}
                />
              ) : (
                <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA — belum ada thesis terpilih dengan evaluasi untuk jaringan atribusi.</div>
              )}
            </div>
            {assembled.theses.length > 0 && (() => {
              const t = assembled.theses.find((x) => x.id === selectedThesisId) ?? assembled.theses[0];
              const ev = result.engine3.evaluations.find((e) => e.thesisId === t.id);
              const trajLabels = [...(t.history ?? []).map((h) => String(h.date).slice(0, 10)), 'Kini'];
              const trajValues = [...(t.history ?? []).map((h) => h.score), ev?.strengthScore ?? null];
              return (
                <div className="mb-4">
                  {assembled.theses.length > 1 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {assembled.theses.map((x) => (
                        <button key={x.id} type="button" onClick={() => setSelectedThesisId(x.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[10px] ${x.id === t.id ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>
                          {x.title.slice(0, 48)}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    <FinancialLineChart
                      title="Thesis Strength Trajectory"
                      subtitle="Skor historis thesis terpilih + evaluasi kini. Bukan probabilitas keberhasilan."
                      labels={trajLabels}
                      series={[{ name: 'Strength', values: trajValues }]}
                      emptyMessage="INSUFFICIENT DATA — thesis belum memiliki histori skor."
                      height={200}
                    />
                    <FinancialBarChart
                      title="Thesis Driver Contribution (support %)"
                      subtitle={`Kontribusi driver "${t.title.slice(0, 40)}" terhadap thesis. Di bawah 35 memicu alert.`}
                      categories={t.drivers.map((d) => d.name.slice(0, 26))}
                      series={[{ name: 'Support %', values: t.drivers.map((d) => { const s = driverSupport(d); return s != null ? Math.round(s * 10) / 10 : null; }) }]}
                      valueSuffix="%"
                      emptyMessage="INSUFFICIENT DATA — belum ada driver terstruktur."
                      height={200}
                    />
                  </div>
                </div>
              );
            })()}
            {assembled.theses.length === 0 && (
              <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-3">
                Belum ada investment thesis untuk {effectiveSymbol}. Buat thesis manual di bawah dengan driver terukur (mis. operating margin, revenue growth — nilai aktual diambil otomatis dari laporan keuangan).
              </div>
            )}
            <div className="space-y-4 mt-2">
              {assembled.theses.map((t) => {
                const ev = result.engine3.evaluations.find((e) => e.thesisId === t.id);
                return (
                  <div key={t.id} className="rounded-xl border border-[var(--wt-border)] p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--wt-text)]">{t.title}</div>
                        <div className="text-[11px] text-[var(--wt-muted)] mt-0.5 max-w-[640px]">{t.statement}</div>
                      </div>
                      {ev && <StatusTextBadge label={ev.status} tone={thesisStatusTone(ev.status)} />}
                    </div>
                    {ev && (
                      <>
                        <div className="text-[11px] text-[var(--wt-muted)] mt-2">{ev.explanation}</div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {ev.categoryScores.filter((c) => c.score != null).map((c) => (
                            <StatusTextBadge key={c.category} label={`${c.category} ${c.score}/100`} tone={(c.score ?? 0) >= 60 ? 'positive' : (c.score ?? 0) >= 35 ? 'warning' : 'negative'} />
                          ))}
                          <StatusTextBadge label={`Confidence ${ev.confidence}`} tone="neutral" />
                        </div>
                        {ev.driverAlerts.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {ev.driverAlerts.map((a) => (
                              <div key={a.driverId} className="text-[10px] rounded-lg border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 px-2.5 py-1.5 text-[var(--wt-text)]">
                                <span className="font-mono font-semibold">[{a.severity}]</span> {a.trigger} <span className="text-[var(--wt-muted)]">Bukti: {a.supportingEvidence}</span>
                              </div>
                            ))}
                          </div>
                        )}
                        <div className="mt-3 overflow-auto">
                          <table className="w-full text-[11px]">
                            <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Driver</th><th className="p-2 text-left">Kini</th><th className="p-2 text-left">Sebelumnya</th><th className="p-2 text-left">Target</th><th className="p-2 text-left">Arah</th><th className="p-2 text-left">Sumber</th></tr></thead>
                            <tbody>
                              {t.drivers.length === 0 && <tr><td colSpan={6} className="p-2 text-[var(--wt-muted)]">Thesis dari journal tanpa driver terstruktur — evaluasi INSUFFICIENT DATA. Definisikan driver lewat form thesis lokal agar dapat dimonitor.</td></tr>}
                              {t.drivers.map((d) => (
                                <tr key={d.id} className="border-b border-[var(--wt-border)]">
                                  <td className="p-2 text-[var(--wt-text)]">{d.name} <span className="text-[10px] font-mono text-[var(--wt-muted)]">{d.category}</span></td>
                                  <td className="p-2 font-mono">{fmtVal(d.currentValue, d.unit)}</td>
                                  <td className="p-2 font-mono text-[var(--wt-muted)]">{fmtVal(d.previousValue ?? null, d.unit)}</td>
                                  <td className="p-2 font-mono">{fmtVal(d.targetValue ?? null, d.unit)}</td>
                                  <td className="p-2"><StatusTextBadge label={d.expectedDirection === 'UP' ? '↑ diharapkan naik' : '↓ diharapkan turun'} tone="info" /></td>
                                  <td className="p-2 text-[var(--wt-muted)] max-w-[200px] truncate" title={d.source}>{d.source}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {ev.lifecycle.length > 1 && (
                          <div className="mt-3">
                            <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)] mb-1.5">Thesis Lifecycle</div>
                            <div className="space-y-1">
                              {ev.lifecycle.map((l, i) => (
                                <div key={i} className="flex items-center gap-2 text-[10px] text-[var(--wt-muted)]">
                                  <span className="w-2 h-2 rounded-full bg-[var(--wt-cyan)] shrink-0" />
                                  <span className="font-mono">{l.date ?? 'kini'}</span>
                                  <span className="font-semibold text-[var(--wt-text)]">{l.event}</span>
                                  <span className="truncate">{l.detail}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </Panel>

          {!isSim && (
            <Panel title="Buat Investment Thesis + Driver (manual)" subtitle="AI/duplikasi tidak dipakai: Anda mendefinisikan thesis dan driver terukur; evaluasi dihitung deterministik terhadap metrik aktual.">
              <form onSubmit={handleSaveThesis} className="space-y-2.5 text-[11px]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <label>Judul thesis<input required className="wt-input w-full mt-1 !text-xs" value={thesisForm.title} onChange={(e) => setThesisForm({ ...thesisForm, title: e.target.value })} placeholder="mis. Margin membaik seiring ekspansi kapasitas" /></label>
                  <label>Pernyataan thesis<input required className="wt-input w-full mt-1 !text-xs" value={thesisForm.statement} onChange={(e) => setThesisForm({ ...thesisForm, statement: e.target.value })} placeholder="Asumsi investasi yang dapat diuji…" /></label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 items-end">
                  <label>Nama driver<input className="wt-input w-full mt-1 !text-xs" value={driverDraft.name} onChange={(e) => setDriverDraft({ ...driverDraft, name: e.target.value })} placeholder="mis. Operating margin" /></label>
                  <label>Metrik aktual<select className="wt-input w-full mt-1 !text-xs" value={driverDraft.metricCode} onChange={(e) => setDriverDraft({ ...driverDraft, metricCode: e.target.value })}>{assembled.reality.map((m) => <option key={m.code} value={m.code}>{m.label}</option>)}</select></label>
                  <label>Arah<select className="wt-input w-full mt-1 !text-xs" value={driverDraft.direction} onChange={(e) => setDriverDraft({ ...driverDraft, direction: e.target.value as 'UP' | 'DOWN' })}><option value="UP">Naik mendukung thesis</option><option value="DOWN">Turun mendukung thesis</option></select></label>
                  <label>Target<input type="number" step="any" className="wt-input w-full mt-1 !text-xs" value={driverDraft.target} onChange={(e) => setDriverDraft({ ...driverDraft, target: e.target.value })} placeholder="nilai target" /></label>
                  <button type="button" onClick={handleAddDriverDraft} className="px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)]">+ Tambah driver</button>
                </div>
                {driverDrafts.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {driverDrafts.map((d) => <StatusTextBadge key={d.id} label={`${d.name}: kini ${fmtVal(d.currentValue, d.unit)} → target ${fmtVal(d.targetValue, d.unit)}`} tone="info" />)}
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <button type="submit" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] text-[11px] text-[var(--wt-text)]"><ShieldCheck className="w-3.5 h-3.5" /> Simpan thesis</button>
                  {saveStatus && <span className="text-[10px] text-[var(--wt-muted)]">{saveStatus}</span>}
                </div>
              </form>
            </Panel>
          )}
        </div>
      )}

      {/* ---------- Cross-Engine Integrations ---------- */}
      <Panel title="CROSS-ENGINE INTEGRATIONS" subtitle="Temuan eksplisit antar-engine (A: promise→thesis · B: evidence→accountability · C: evidence→thesis). Semua berupa prompt review, bukan kesimpulan otomatis.">
        {result.integrations.length === 0 ? (
          <div className="text-[11px] text-[var(--wt-muted)]">Tidak ditemukan tautan lintas-engine pada data saat ini. Integrasi muncul bila (A) komitmen gagal menyentuh metrik driver thesis, (B) evidence kontradiktif terhubung ke komitmen, atau (C) evidence material/emerging terhubung ke metrik thesis.</div>
        ) : (
          <div className="space-y-2">
            {result.integrations.map((f) => (
              <div key={f.id} className="rounded-xl border border-[var(--wt-border)] px-3 py-2.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusTextBadge label={f.integration.replace(/_/g, ' ')} tone={f.severity === 'HIGH' ? 'negative' : f.severity === 'MEDIUM' ? 'warning' : 'info'} />
                  <span className="font-semibold text-[var(--wt-text)]">{f.title}</span>
                </div>
                <div className="text-[var(--wt-muted)] mt-1">{f.detail}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">Suggested review: {f.suggestedAction}</div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* ---------- Unified Verdict ---------- */}
      <Panel title="INVESTMENT INTELLIGENCE VERDICT" subtitle="Integrasi lintas-engine: apa yang diketahui, belum diketahui, dan perlu diverifikasi. Bukan rekomendasi beli/jual.">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-[11px]">
          <div className="rounded-xl border border-[var(--wt-border)] p-3">
            <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Management Accountability</div>
            <div className="mt-1 text-[var(--wt-text)]">{result.verdict.managementAssessment}</div>
          </div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3">
            <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Evidence Integrity</div>
            <div className="mt-1 text-[var(--wt-text)]">{result.verdict.evidenceIntegrityAssessment}</div>
          </div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3">
            <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Thesis Health</div>
            <div className="mt-1 text-[var(--wt-text)]">{result.verdict.thesisHealthAssessment}</div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mt-3 text-[11px]">
          <VerdictList title="Key Positive Developments" items={result.verdict.keyPositiveDevelopments} tone="positive" />
          <VerdictList title="Key Negative Developments" items={result.verdict.keyNegativeDevelopments} tone="negative" />
          <VerdictList title="Critical Contradictions" items={result.verdict.criticalContradictions} tone="negative" />
          <VerdictList title="Unresolved Questions" items={result.verdict.unresolvedQuestions} tone="warning" />
          <VerdictList title="Potential Catalysts" items={result.verdict.potentialCatalysts} tone="positive" />
          <VerdictList title="Thesis Invalidation Triggers" items={result.verdict.invalidationTriggers} tone="warning" />
        </div>
        <div className="mt-3 rounded-xl border border-[var(--wt-border)] p-3 text-[11px]">
          <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)] mb-2">Forensic Insight (ringkasan)</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1.5">
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Credibility change: </span><span className="text-[var(--wt-text)]">{forensicInsight.credibilityChange}</span></div>
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Material commitment failures: </span><span className="text-[var(--wt-text)]">{forensicInsight.materialFailures.join(' · ') || '—'}</span></div>
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Evidence contradictions: </span><span className="text-[var(--wt-text)]">{forensicInsight.contradictions} pasangan/topik</span></div>
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Thesis decay: </span><span className="text-[var(--wt-text)]">{forensicInsight.thesisDecay.join(' · ') || '—'}</span></div>
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Thesis resurrection: </span><span className="text-[var(--wt-text)]">{forensicInsight.thesisResurrected.join(' · ') || '—'}</span></div>
            <div><span className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">Unresolved risks: </span><span className="text-[var(--wt-text)]">{forensicInsight.unresolvedRisks.join(' · ') || '—'}</span></div>
          </div>
        </div>
      </Panel>

      <div className="text-[10px] text-[var(--wt-muted)] space-y-1">
        <div>Sumber: {result.engine1.source_references.slice(0, 4).join(' · ') || 'belum ada sumber terhubung'} | Metode: {result.methodologyVersion} | Periode: {result.engine1.observation_period} | {result.generatedAt} | Klasifikasi: {result.dataClassification}</div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {result.guards.map((g) => <StatusTextBadge key={g} label={g} tone="warning" />)}
        </div>
      </div>

      {/* ---------- Evidence detail drawer ---------- */}
      {drawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button type="button" aria-label="Tutup detail" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(null)} />
          <div className="relative w-full max-w-[420px] h-full overflow-y-auto bg-[var(--wt-surface)] border-l border-[var(--wt-border)] p-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)]">{drawer.kind}</div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] mt-0.5">{drawer.title}</div>
              </div>
              <button type="button" onClick={() => setDrawer(null)} className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-muted)]"><X className="w-4 h-4" /></button>
            </div>
            <div className="mt-3 space-y-2">
              {drawer.lines.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-[var(--wt-border)] px-2.5 py-2">
                  <div className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">{k}</div>
                  <div className="text-[11px] text-[var(--wt-text)] mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-lg border border-[var(--wt-border)] p-2.5">
              <label className="text-[10px] font-mono uppercase text-[var(--wt-muted)]">Catatan analis (audit trail)</label>
              <textarea className="wt-input w-full mt-1 !text-xs" rows={3} value={drawerNote} onChange={(e) => setDrawerNote(e.target.value)} placeholder="Tulis catatan review untuk bukti ini…" />
              <button type="button" onClick={() => void handleSaveDrawerNote()} disabled={!drawerNote.trim()} className="mt-2 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] hover:bg-[var(--wt-blue-soft)] disabled:opacity-50">
                Simpan catatan ke audit trail
              </button>
              {saveStatus && <div className="text-[10px] text-[var(--wt-muted)] mt-1.5">{saveStatus}</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function clampNum(v: number, lo: number, hi: number, fallback: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}

function AttributionNetworkSvg({ network, onNodeClick }: {
  network: NonNullable<ReturnType<typeof buildThesisAttributionNetwork>>;
  onNodeClick: (node: { id: string; label: string; type: string }) => void;
}) {
  const W = 940; const H = 400;
  const colX: Record<string, number> = { THESIS: 100, DRIVER: 340, METRIC: 580, SUPPORTING: 830, CONTRADICTING: 830, INVALIDATION: 100 };
  const byType = new Map<string, typeof network.nodes>();
  for (const n of network.nodes) byType.set(n.type, [...(byType.get(n.type) ?? []), n]);
  const pos = new Map<string, { x: number; y: number }>();
  for (const [type, arr] of byType.entries()) {
    arr.forEach((n, i) => {
      let y = ((i + 1) * H) / (arr.length + 1);
      if (type === 'CONTRADICTING') y = H * 0.55 + i * 56;
      if (type === 'SUPPORTING') y = 60 + i * 56;
      if (type === 'INVALIDATION') y = H - 56 + i * 2;
      pos.set(n.id, { x: colX[type] ?? 460, y: Math.min(H - 24, y) });
    });
  }
  const fill = (t: string) => t === 'THESIS' ? '#A78BFA' : t === 'DRIVER' ? '#477BFF' : t === 'METRIC' ? '#FFBD59' : t === 'SUPPORTING' ? '#21D6A3' : t === 'CONTRADICTING' ? '#FF647C' : '#FF647C';
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)]" style={{ background: '#0B1322' }} role="img" aria-label="Thesis driver attribution network">
        {network.edges.map((e, i) => {
          const a = pos.get(e.source); const b = pos.get(e.target);
          if (!a || !b) return null;
          const isContra = e.label.startsWith('contradicts') || e.label === 'invalidation condition';
          return (
            <path key={i} d={`M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${a.y} ${(a.x + b.x) / 2} ${(a.y + b.y) / 2} T ${b.x} ${b.y}`}
              fill="none" stroke={isContra ? '#FF647C' : '#25D9F8'} strokeWidth={e.weight != null ? 1 + e.weight * 2.4 : 1.1}
              strokeDasharray={e.weight == null ? '5 4' : undefined} opacity={0.85}>
              <title>{`${e.label}${e.weight != null ? ` · weight ${e.weight}` : ' · tanpa bobot terukur'}`}</title>
            </path>
          );
        })}
        {network.nodes.map((n) => {
          const p = pos.get(n.id)!;
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onNodeClick(n)}>
              <rect x={-62} y={-17} width="124" height="34" rx="9" fill="#111A2B" stroke={fill(n.type)} strokeWidth={1.3} />
              <text textAnchor="middle" dy={-2} fontSize="8" fill={fill(n.type)} fontWeight={700}>{n.type}</text>
              <text textAnchor="middle" dy={11} fontSize="8.5" fill="#E6EDF7">{n.label.length > 22 ? `${n.label.slice(0, 22)}…` : n.label}</text>
              <title>{`${n.type}: ${n.label}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1 text-[10px] font-mono text-[var(--wt-muted)]">
        <span style={{ color: '#A78BFA' }}>■ Thesis</span><span style={{ color: '#477BFF' }}>■ Driver</span><span style={{ color: '#FFBD59' }}>■ Metric</span>
        <span style={{ color: '#21D6A3' }}>— measurable weight</span><span>┄ no measured weight (evidence links)</span><span style={{ color: '#FF647C' }}>— contradicting / invalidation</span>
      </div>
    </div>
  );
}

function VerdictList({ title, items, tone }: { title: string; items: string[]; tone: 'positive' | 'negative' | 'warning' }) {
  return (
    <div className="rounded-xl border border-[var(--wt-border)] p-3">
      <div className="font-mono text-[10px] uppercase text-[var(--wt-muted)] mb-1.5">{title}</div>
      {items.length === 0 ? (
        <div className="text-[var(--wt-muted)]">—</div>
      ) : (
        <ul className="space-y-1.5">
          {items.map((it, i) => (
            <li key={i} className="flex gap-1.5"><StatusTextBadge label={tone === 'positive' ? '+' : tone === 'negative' ? '!' : '?'} tone={tone} /><span className="text-[var(--wt-text)]">{it}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EvidenceGraphSvg({
  result,
  onNodeClick,
}: {
  result: ReturnType<typeof buildInvestmentAccountabilityCenter>;
  onNodeClick: (refId: string, type: string) => void;
}) {
  const { nodes, edges } = result.engine2.graph;
  const W = 920;
  const H = 440;
  const columns: Record<string, number> = { COMPANY: 90, THESIS: 300, COMMITMENT: 300, EVIDENCE: 570, METRIC: 830 };
  const byType = new Map<string, typeof nodes>();
  for (const n of nodes) byType.set(n.type, [...(byType.get(n.type) ?? []), n]);
  const pos = new Map<string, { x: number; y: number }>();
  const typeOrder: Array<keyof typeof columns> = ['COMPANY', 'THESIS', 'COMMITMENT', 'EVIDENCE', 'METRIC'];
  for (const t of typeOrder) {
    const arr = byType.get(t) ?? [];
    arr.forEach((n, i) => {
      const y = arr.length <= 1 ? H / 2 : ((i + 1) * H) / (arr.length + 1);
      let x = columns[t];
      if (t === 'THESIS') x = 300;
      if (t === 'COMMITMENT') x = 300;
      pos.set(n.id, { x, y: t === 'COMPANY' ? H / 2 : y });
    });
  }
  // Thesis & commitment share a column: offset thesis nodes upward, commitments downward.
  for (const n of nodes) {
    const p = pos.get(n.id);
    if (!p) continue;
    if (n.type === 'THESIS') p.y = Math.max(28, p.y * 0.45);
    if (n.type === 'COMMITMENT') p.y = Math.min(H - 24, p.y * 0.55 + H * 0.42);
  }

  const edgeColor = (type: string) =>
    type === 'CONTRADICTS' ? '#DC2626' : type === 'SUPPORTS' ? '#0E9F6E' : type === 'STATES' ? '#0284C7' : type === 'MEASURES' ? '#0891B2' : '#64748B';

  if (nodes.length <= 1) {
    return <div className="text-[11px] text-[var(--wt-muted)] border border-[var(--wt-border)] rounded-xl px-3 py-4">INSUFFICIENT DATA — evidence graph kosong untuk filter/periode ini.</div>;
  }

  return (
    <div>
      <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-1">Information Asymmetry Map — Cross-Source Evidence Graph (klik node untuk detail)</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]" role="img" aria-label="Evidence graph">
        {edges.map((e, i) => {
          const a = pos.get(e.source);
          const b = pos.get(e.target);
          if (!a || !b) return null;
          return (
            <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={edgeColor(e.type)} strokeWidth={e.type === 'CONTRADICTS' ? 2 : 1.2}
              strokeDasharray={e.type === 'RELATED_TO' || e.type === 'PART_OF_THESIS' ? '4 3' : undefined} opacity={0.75}>
              <title>{`${e.type}: ${e.note}`}</title>
            </line>
          );
        })}
        {nodes.map((n) => {
          const p = pos.get(n.id)!;
          const fill = n.type === 'COMPANY' ? '#0284C7' : n.type === 'COMMITMENT' ? '#7C3AED' : n.type === 'EVIDENCE' ? '#0E9F6E' : n.type === 'METRIC' ? '#0891B2' : '#D97706';
          return (
            <g key={n.id} transform={`translate(${p.x},${p.y})`} className="cursor-pointer" onClick={() => onNodeClick(n.refId, n.type)}>
              <circle r={n.type === 'COMPANY' ? 20 : 14} fill={fill} fillOpacity={0.9} stroke="#fff" strokeWidth={1.2} />
              <text textAnchor="middle" dy={n.type === 'COMPANY' ? 4 : 3} fontSize={n.type === 'COMPANY' ? 10 : 8} fill="#fff" fontWeight={700}>
                {n.type === 'COMPANY' ? result.symbol : n.type.slice(0, 2)}
              </text>
              <text textAnchor="middle" dy={n.type === 'COMPANY' ? 34 : 26} fontSize={9} fill="var(--wt-text)">
                {n.label.length > 34 ? `${n.label.slice(0, 34)}…` : n.label}
              </text>
              <title>{`${n.type}: ${n.label}`}</title>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap gap-3 mt-1.5 text-[10px] text-[var(--wt-muted)] font-mono">
        <span><span style={{ color: '#0284C7' }}>●</span> Company</span>
        <span><span style={{ color: '#7C3AED' }}>●</span> Commitment</span>
        <span><span style={{ color: '#0E9F6E' }}>●</span> Evidence</span>
        <span><span style={{ color: '#0891B2' }}>●</span> Metric</span>
        <span><span style={{ color: '#D97706' }}>●</span> Thesis</span>
        <span>— supports · — contradicts · ┄ related (hipotesis, bukan kausalitas)</span>
      </div>
    </div>
  );
}
