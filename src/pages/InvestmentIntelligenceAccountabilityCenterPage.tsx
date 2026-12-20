import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  FlaskConical,
  LineChart,
  Network,
  Plus,
  RefreshCw,
  Scale,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { useQuantLab } from '../context/QuantLabContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialLineChart } from '../components/charts/index.ts';
import {
  buildInvestmentAccountabilityCenter,
  buildRealityMetrics,
  buildSimulatedAccountabilityDataset,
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
    const commitments = [...serverCommitments, ...notesCommitments].filter((c) => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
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
        dataClassification: assembled.classification,
        now: new Date().toISOString(),
      }),
    [effectiveSymbol, assembled, periodFilteredEvidence]
  );

  useEffect(() => {
    setLastAnalysisAt(new Date().toISOString());
  }, [result.generatedAt]);

  const kpis = result.kpis;
  const credTrend = useMemo(() => {
    if (isSim) return assembled.credibilityHistory;
    const byDeadline = new Map<string, number[]>();
    for (const v of result.engine1.verdicts) {
      if (v.achievementRatio == null) continue;
      const c = assembled.commitments.find((x) => x.id === v.commitmentId);
      const yr = (c?.targetDeadline ?? c?.publicationDate ?? '').slice(0, 4) || 'n/a';
      byDeadline.set(yr, [...(byDeadline.get(yr) ?? []), Math.min(1, v.achievementRatio) * 100]);
    }
    return [...byDeadline.entries()].sort().map(([period, vals]) => ({ period, score: Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 }));
  }, [isSim, assembled, result.engine1.verdicts]);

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
        const compact = JSON.stringify({
          v: 1, id: commitment.id, cat: commitment.category, type: commitment.commitmentType,
          m: commitment.targetMetric, base: commitment.baselineValue, tgt: commitment.targetValue,
          unit: commitment.targetUnit, dl: commitment.targetDeadline, spk: commitment.speaker,
          url: commitment.sourceUrl, rev: 0, pd: commitment.publicationDate, sd: commitment.sourceDocument,
        });
        await apiFetch(`/api/v1/research-workbench/workspace/${encodeURIComponent(effectiveSymbol)}/evidence`, {
          method: 'POST',
          body: JSON.stringify({
            claim: commitment.statement.slice(0, 1000),
            source: commitment.sourceDocument.slice(0, 200),
            publicationDate: commitment.publicationDate,
            dataPeriod: commitment.targetDeadline ? `target s.d. ${commitment.targetDeadline}` : 'lanjutan',
            referencePage: commitment.speaker?.slice(0, 60) ?? '—',
            evidenceCategory: 'ANALYST_ASSUMPTION',
            confidence: 'MEDIUM',
            verificationStatus: 'PENDING',
            linkedSectionKey: 'commitment',
            notes: compact.slice(0, 600),
          }),
        });
        serverNote = 'Tersimpan ke Research Workbench (status PENDING — perlu review) + salinan lokal.';
        setRefreshTick((t) => t + 1);
      } catch {
        serverNote = 'Tersimpan lokal; sinkronisasi ke Research Workbench belum berhasil (workspace tidak ditemukan/offline).';
      }
    }
    setSaveStatus(serverNote);
    notify('success', 'Commitment record disimpan sebagai draft UNVERIFIED.');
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
            subValue={isSim && credTrend.length >= 2 ? `Δ periode ${credTrend[credTrend.length - 1].score - credTrend[credTrend.length - 2].score >= 0 ? '+' : ''}${(credTrend[credTrend.length - 1].score - credTrend[credTrend.length - 2].score).toFixed(0)} poin (simulasi)` : 'Δ periode: INSUFFICIENT DATA'}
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

            <div className="mt-4 overflow-auto">
              <table className="w-full text-[11px]">
                <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                  <th className="p-2 text-left">Commitment (kutipan asli)</th><th className="p-2 text-left">Kategori / Tipe</th>
                  <th className="p-2 text-left">Target</th><th className="p-2 text-left">Aktual</th><th className="p-2 text-left">Achievement</th>
                  <th className="p-2 text-left">Status</th><th className="p-2 text-left">Deadline</th><th className="p-2 text-left">Sumber</th>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* ================= PANEL 03 ================= */}
      {panel === 'thesis' && (
        <div className="space-y-4">
          <Panel title="Panel 03 — Investment Thesis Intelligence" subtitle="Thesis Decay & Resurrection: status berubah mengikuti driver terukur. Satu indikator membaik tidak otomatis memulihkan thesis.">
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
          </div>
        </div>
      )}
    </div>
  );
}

function clampNum(v: number, lo: number, hi: number, fallback: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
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
