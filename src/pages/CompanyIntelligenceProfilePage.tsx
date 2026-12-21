import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock3,
  FileSearch,
  GitCompareArrows,
  Layers3,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { fetchJson } from '../lib/apiClient.ts';
import { getChartThemeTokens } from '../lib/chartEngine.ts';
import { useTerminal } from '../context/TerminalContext.tsx';
import { Panel, SectionHeader, StatusTextBadge, KpiMetric } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialLineChart, FinancialBarChart, FinancialDonutChart, FinancialRadarChart } from '../components/charts/index.ts';
import { NarrativeInfographicPanel } from '../components/infographic/NarrativeInfographicPanel.tsx';
import { buildEquityStorySpec } from '../lib/wnie/specBuilder.ts';

interface StockDetail {
  id: string; symbol: string; name: string; yahooSymbol?: string; idxTicker?: string;
  sectorCode?: string; sectorName?: string; industryCode?: string; industryName?: string;
  board?: string; listingDate?: string; sharesOutstanding?: number; marketCap?: number;
  latestPrice?: { close: number; previousClose: number; change: number; changePct: number; volume: number; tradingValue: number; priceDate: string } | null;
  profile?: { description?: string; website?: string; address?: string; phone?: string; employees?: number; mainBusiness?: string; management?: Array<{ name: string; position: string }>; subsidiaries?: Array<{ name: string; ownershipPct: number }> } | null;
  financials?: { statements: Array<{ statementType: string; fiscalYear: number; periodLabel: string; periodEndDate: string; publicationDate: string; sourceProvider: string; isAudited: boolean; items: Array<{ lineCode: string; lineName: string; amount: number }> }>; ratios: Array<any> };
}

type Tone = 'positive' | 'negative' | 'warning' | 'neutral';

function fmtIDR(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const abs = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}Rp ${(abs / 1e12).toFixed(2)} T`;
  if (abs >= 1e9) return `${sign}Rp ${(abs / 1e9).toFixed(2)} M`;
  if (abs >= 1e6) return `${sign}Rp ${(abs / 1e6).toFixed(2)} Jt`;
  return `${sign}Rp ${abs.toLocaleString('id-ID')}`;
}
function fmtPct(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(2)}%`;
}
function fmtRatio(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(2)}x`;
}

function toneFrom(value: number | null | undefined, goodAbove = 0): Tone {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'neutral';
  if (value > goodAbove) return 'positive';
  if (value < 0) return 'negative';
  return 'warning';
}

function pctDelta(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null || !Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

function getItem(stmts: StockDetail['financials'], type: string, year: number, code: string): number | null {
  const s = stmts?.statements?.find((x) => x.statementType === type && x.fiscalYear === year);
  const it = s?.items?.find((x) => x.lineCode === code);
  return it ? Number(it.amount) : null;
}

function yearsOf(stmts: StockDetail['financials']): number[] {
  const ys = new Set<number>();
  for (const s of stmts?.statements ?? []) if (s.fiscalYear) ys.add(s.fiscalYear);
  return Array.from(ys).sort((a,b)=>a-b);
}

function badge(status: string, tone: Tone) {
  const map: Record<Tone, string> = {
    positive: 'bg-[rgba(16,185,129,0.12)] text-[var(--wt-positive)] border-[rgba(16,185,129,0.35)]',
    negative: 'bg-[rgba(239,68,68,0.12)] text-[var(--wt-negative)] border-[rgba(239,68,68,0.35)]',
    warning: 'bg-[rgba(245,158,11,0.12)] text-[var(--wt-warning)] border-[rgba(245,158,11,0.35)]',
    neutral: 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] border-[var(--wt-border)]',
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${map[tone]}`}>{status}</span>;
}

function StatRow({ label, value, note, tone = 'neutral' }: { label: string; value: string; note?: string; tone?: Tone }) {
  const color = tone === 'positive' ? 'text-[var(--wt-positive)]' : tone === 'negative' ? 'text-[var(--wt-negative)]' : tone === 'warning' ? 'text-[var(--wt-warning)]' : 'text-[var(--wt-text)]';
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-[var(--wt-border)] last:border-b-0">
      <div className="min-w-0">
        <div className="text-[11px] text-[var(--wt-muted)]">{label}</div>
        {note && <div className="text-[10px] text-[var(--wt-muted)]/80 mt-0.5">{note}</div>}
      </div>
      <div className={`text-[11px] font-mono font-semibold tabular-nums ${color}`}>{value}</div>
    </div>
  );
}

const SECTION_LINKS = [
  ['overview', 'Business Fingerprint'],
  ['earnings', 'Earnings Reality'],
  ['drivers', 'Business Drivers'],
  ['valuation', 'Valuation Reality'],
  ['narrative', 'Narrative & Peers'],
  ['allocation', 'Capital Allocation'],
  ['anomaly', 'Anomaly Timeline'],
  ['thesis', 'Thesis Monitor'],
] as const;

function normalizeStockDetailPayload(raw: any): StockDetail {
  const asset = raw?.asset ?? raw ?? {};
  const profileRaw = raw?.profile ?? null;
  const statements = raw?.financials?.statements ?? raw?.statements ?? [];
  const ratios = raw?.financials?.ratios ?? raw?.ratios ?? [];
  const pricesArr: any[] = Array.isArray(raw?.prices) ? raw.prices : [];
  const lastBar = pricesArr.length > 0 ? pricesArr[pricesArr.length - 1] : null;
  const prevBar = pricesArr.length > 1 ? pricesArr[pricesArr.length - 2] : lastBar;
  const close = lastBar ? Number(lastBar.close) : 0;
  const prevClose = prevBar ? Number(prevBar.close) : close;
  const change = close - prevClose;
  const changePct = prevClose > 0 ? (change / prevClose) * 100 : 0;
  const shares = asset.sharesOutstanding != null ? Number(asset.sharesOutstanding) : undefined;
  const marketCap = raw?.statistics?.marketCap != null
    ? Number(raw.statistics.marketCap)
    : (raw?.marketCap != null ? Number(raw.marketCap) : (close > 0 && shares ? close * shares : undefined));

  return {
    id: asset.id ?? '',
    symbol: asset.symbol ?? raw?.symbol ?? '',
    name: asset.name ?? raw?.name ?? '',
    yahooSymbol: asset.yahooSymbol ?? raw?.yahooSymbol,
    idxTicker: asset.symbol ?? raw?.idxTicker,
    sectorCode: asset.sectorCode ?? raw?.sectorCode,
    sectorName: asset.sectorName ?? raw?.sectorName,
    industryCode: asset.industryCode ?? raw?.industryCode,
    industryName: asset.industryName ?? raw?.industryName,
    board: asset.board ?? raw?.board,
    listingDate: asset.listingDate ?? raw?.listingDate,
    sharesOutstanding: shares,
    marketCap,
    latestPrice: raw?.latestPrice ?? (lastBar ? {
      close,
      previousClose: prevClose,
      change,
      changePct,
      volume: Number(lastBar.volume ?? 0),
      tradingValue: Number(lastBar.volume ?? 0) * close,
      priceDate: String(lastBar.date ?? ''),
    } : null),
    profile: profileRaw ? {
      description: profileRaw.description ?? profileRaw.overview ?? undefined,
      website: profileRaw.website ?? undefined,
      address: profileRaw.address ?? undefined,
      phone: profileRaw.phone ?? undefined,
      employees: profileRaw.employees ?? undefined,
      mainBusiness: profileRaw.mainBusiness ?? profileRaw.competitiveLandscape ?? undefined,
      management: Array.isArray(profileRaw.management)
        ? profileRaw.management.map((m: any) => ({ name: m.name, position: m.position ?? m.role ?? '' }))
        : undefined,
      subsidiaries: Array.isArray(profileRaw.subsidiaries) ? profileRaw.subsidiaries : undefined,
    } : null,
    financials: {
      statements: Array.isArray(statements) ? statements : [],
      ratios: Array.isArray(ratios) ? ratios : [],
    },
  };
}

export function CompanyIntelligenceProfilePage({ symbol }: { symbol: string }) {
  const { theme, overview } = useTerminal();
  const [detail, setDetail] = useState<StockDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError(null);
    fetchJson<any>(`/api/market/stocks/${encodeURIComponent(symbol)}`)
      .then((d) => { if (alive) setDetail(normalizeStockDetailPayload(d)); })
      .catch((e: any) => { if (alive) setError(e?.message ?? 'Gagal memuat profil perusahaan.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [symbol]);

  const ratios = useMemo(() => [...(detail?.financials?.ratios ?? [])].sort((a,b)=>(a.fiscalYear??0)-(b.fiscalYear??0)), [detail]);
  const yrs = useMemo(() => yearsOf(detail?.financials), [detail]);
  const latestYear = yrs[yrs.length - 1] ?? null;
  const prevYear = yrs[yrs.length - 2] ?? null;
  const latestRatio = ratios[ratios.length - 1] ?? null;
  const prevRatio = ratios[ratios.length - 2] ?? null;
  const price = detail?.latestPrice ?? null;

  const series = useMemo(() => {
    const labels = yrs.map(String);
    const revenue = yrs.map((y) => getItem(detail?.financials, 'INCOME', y, 'REVENUE'));
    const netIncome = yrs.map((y) => getItem(detail?.financials, 'INCOME', y, 'NET_INCOME'));
    const opCash = yrs.map((y) => getItem(detail?.financials, 'CASHFLOW', y, 'CFO') ?? getItem(detail?.financials, 'CASHFLOW', y, 'OPERATING_CASH_FLOW'));
    const cfo = yrs.map((y) => getItem(detail?.financials, 'CASHFLOW', y, 'CFO') ?? getItem(detail?.financials, 'CASHFLOW', y, 'OPERATING_CASH_FLOW'));
    const grossMargin = yrs.map((y) => ratios.find(r=>r.fiscalYear===y)?.grossMarginPct ?? null);
    const netMargin = yrs.map((y) => ratios.find(r=>r.fiscalYear===y)?.netMarginPct ?? null);
    return { labels, revenue, netIncome, opCash, cfo, grossMargin, netMargin };
  }, [yrs, detail, ratios]);

  const earningsQuality = useMemo(() => {
    if (!latestYear) return null;
    const ni = getItem(detail?.financials, 'INCOME', latestYear, 'NET_INCOME');
    const cfo = getItem(detail?.financials, 'CASHFLOW', latestYear, 'CFO') ?? getItem(detail?.financials, 'CASHFLOW', latestYear, 'OPERATING_CASH_FLOW');
    const rev = getItem(detail?.financials, 'INCOME', latestYear, 'REVENUE');
    const revPrev = prevYear ? getItem(detail?.financials, 'INCOME', prevYear, 'REVENUE') : null;
    const recv = getItem(detail?.financials, 'BALANCE', latestYear, 'RECEIVABLES');
    const recvPrev = prevYear ? getItem(detail?.financials, 'BALANCE', prevYear, 'RECEIVABLES') : null;
    const inv = getItem(detail?.financials, 'BALANCE', latestYear, 'INVENTORY');
    const invPrev = prevYear ? getItem(detail?.financials, 'BALANCE', prevYear, 'INVENTORY') : null;
    const cashConversion = (ni && ni !== 0 && cfo !== null) ? (cfo / ni) * 100 : null;
    const accrualGap = (ni !== null && cfo !== null) ? ni - cfo : null;
    const revGrowth = pctDelta(rev, revPrev);
    const recvGrowth = pctDelta(recv, recvPrev);
    const invGrowth = pctDelta(inv, invPrev);
    return { ni, cfo, rev, cashConversion, accrualGap, revGrowth, recvGrowth, invGrowth };
  }, [detail, latestYear, prevYear]);

  const anomalies = useMemo(() => {
    const out: Array<{ period: string; indicator: string; change: string; materiality: 'Normal'|'Monitor'|'Warning'|'Critical'; note: string; source: string }> = [];
    if (!latestYear) return out;
    const cc = earningsQuality?.cashConversion;
    if (cc != null && Number.isFinite(cc)) {
      out.push({ period: String(latestYear), indicator: 'Cash Conversion (CFO/Net Income)', change: `${cc.toFixed(1)}%`, materiality: cc < 60 ? 'Warning' : cc < 90 ? 'Monitor' : 'Normal', note: cc < 60 ? 'Konversi kas rendah terhadap laba; perlu cek akrual/modal kerja.' : 'Konversi kas terhadap laba tercatat pada periode ini.', source: 'Laporan Keuangan (INCOME/CASHFLOW)' });
    }
    const revG = earningsQuality?.revGrowth;
    const recvG = earningsQuality?.recvGrowth;
    if (revG != null && recvG != null && Number.isFinite(revG) && Number.isFinite(recvG)) {
      const gap = recvG - revG;
      out.push({ period: String(latestYear), indicator: 'Receivables Growth vs Revenue Growth', change: `AR ${recvG.toFixed(1)}% vs Rev ${revG.toFixed(1)}%`, materiality: gap > 20 ? 'Warning' : gap > 10 ? 'Monitor' : 'Normal', note: gap > 10 ? 'Piutang tumbuh lebih cepat dari pendapatan; indikasi kualitas penjualan/perputaran perlu diuji.' : 'Pertumbuhan piutang relatif selaras dengan pendapatan.', source: 'Laporan Keuangan (INCOME/BALANCE)' });
    }
    const invG = earningsQuality?.invGrowth;
    if (revG != null && invG != null && Number.isFinite(revG) && Number.isFinite(invG)) {
      const gap = invG - revG;
      out.push({ period: String(latestYear), indicator: 'Inventory Growth vs Revenue Growth', change: `Inv ${invG.toFixed(1)}% vs Rev ${revG.toFixed(1)}%`, materiality: gap > 20 ? 'Warning' : gap > 10 ? 'Monitor' : 'Normal', note: gap > 10 ? 'Persediaan tumbuh lebih cepat dari pendapatan; indikasi penumpukan stok/perlambatan permintaan.' : 'Pertumbuhan persediaan relatif selaras dengan pendapatan.', source: 'Laporan Keuangan (INCOME/BALANCE)' });
    }
    const nm = latestRatio?.netMarginPct;
    const nmPrev = prevRatio?.netMarginPct;
    if (nm != null && nmPrev != null && Number.isFinite(Number(nm)) && Number.isFinite(Number(nmPrev))) {
      const delta = Number(nm) - Number(nmPrev);
      out.push({ period: `${prevYear ?? '-'}→${latestYear}`, indicator: 'Net Margin Change', change: `${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pp`, materiality: Math.abs(delta) > 8 ? 'Warning' : Math.abs(delta) > 3 ? 'Monitor' : 'Normal', note: Math.abs(delta) > 3 ? 'Perubahan margin material; cek bauran pendapatan, biaya, atau item non-operasional.' : 'Perubahan margin masih dalam rentang wajar.', source: 'Financial Ratios' });
    }
    return out;
  }, [latestYear, prevYear, earningsQuality, latestRatio, prevRatio]);

  const wnieSpec = useMemo(() => {
    if (!detail?.financials?.statements?.length || !latestYear) return null;
    const ratioPoints = (detail.financials.ratios ?? []).map((r: any) => ({
      fiscalYear: r.fiscalYear,
      roePct: r.roePct ?? null,
      der: r.der ?? null,
      grossMarginPct: r.grossMarginPct ?? null,
      operatingMarginPct: r.operatingMarginPct ?? null,
      netMarginPct: r.netMarginPct ?? null,
      revenueGrowthPct: r.revenueGrowthPct ?? null,
      netIncomeGrowthPct: r.netIncomeGrowthPct ?? null,
      freeCashFlow: null,
      eps: null,
    }));
    const revenue = getItem(detail.financials, 'INCOME', latestYear, 'REVENUE');
    const netIncome = getItem(detail.financials, 'INCOME', latestYear, 'NET_INCOME');
    const grossProfit = getItem(detail.financials, 'INCOME', latestYear, 'GROSS_PROFIT');
    const operatingProfit = getItem(detail.financials, 'INCOME', latestYear, 'OPERATING_PROFIT') ?? getItem(detail.financials, 'INCOME', latestYear, 'OPERATING_INCOME');
    const prevRevenue = prevYear ? getItem(detail.financials, 'INCOME', prevYear, 'REVENUE') : null;
    const prevNetIncome = prevYear ? getItem(detail.financials, 'INCOME', prevYear, 'NET_INCOME') : null;
    return buildEquityStorySpec({
      symbol: detail.symbol,
      companyName: detail.name,
      sectorName: detail.sectorName,
      ratios: ratioPoints,
      amounts: { revenue, netIncome, grossProfit, operatingProfit, previousRevenue: prevRevenue, previousNetIncome: prevNetIncome },
      source: 'Laporan Keuangan & Rasio (WealthRio API)',
    });
  }, [detail, latestYear, prevYear]);

  const dna = useMemo(() => {
    const r = latestRatio;
    if (!r) return null;
    const clamp = (v: number) => Math.max(0, Math.min(100, v));
    return [
      { subject: 'Revenue Engine', value: clamp(Number(r.revenueGrowthPct ?? 0) + 50) },
      { subject: 'Cash Conversion', value: clamp(Number(earningsQuality?.cashConversion ?? 0)) },
      { subject: 'Profitability', value: clamp(Number(r.netMarginPct ?? 0) * 2) },
      { subject: 'Return on Capital', value: clamp(Number(r.roicPct ?? r.roePct ?? 0) * 2) },
      { subject: 'Balance Sheet', value: clamp(100 - Number(r.der ?? 0) * 20) },
      { subject: 'Pricing Power', value: clamp(Number(r.grossMarginPct ?? 0) * 1.5) },
    ];
  }, [latestRatio, earningsQuality]);

  const confidence = useMemo(() => {
    let score = 0;
    if (detail?.profile?.description) score += 15;
    if ((detail?.financials?.statements?.length ?? 0) > 0) score += 35;
    if ((detail?.financials?.ratios?.length ?? 0) > 0) score += 25;
    if (price) score += 15;
    if (detail?.sharesOutstanding) score += 10;
    return Math.min(100, score);
  }, [detail, price]);

  const verdict = useMemo(() => {
    const r = latestRatio;
    const q = earningsQuality;
    const businessQuality = r?.roicPct != null ? (r.roicPct >= 15 ? 'Kuat' : r.roicPct >= 8 ? 'Cukup' : 'Lemah') : 'Data terbatas';
    const earningsCred = q?.cashConversion != null ? (q.cashConversion >= 90 ? 'Kredibel' : q.cashConversion >= 60 ? 'Perlu Monitor' : 'Perlu Perhatian') : 'Data terbatas';
    const valuation = r?.per != null ? (r.per < 12 ? 'Diskon relatif (indikatif)' : r.per > 30 ? 'Ekspektasi tinggi' : 'Wajar/Netral') : 'Data terbatas';
    const thesis = anomalies.some(a => a.materiality === 'Warning' || a.materiality === 'Critical') ? 'Under Review' : (confidence >= 70 ? 'Developing' : 'Data terbatas');
    return { businessQuality, earningsCred, valuation, thesis };
  }, [latestRatio, earningsQuality, anomalies, confidence]);

  const lastUpdated = price?.priceDate ?? latestRatio?.asOfDate ?? detail?.financials?.statements?.[0]?.publicationDate ?? '—';

  if (loading) return <Panel title="Company Intelligence Profile"><div className="p-6 text-sm text-[var(--wt-muted)]">Memuat intelligence profile {symbol}...</div></Panel>;
  if (error) return <Panel title="Company Intelligence Profile"><div className="p-6 text-sm text-[var(--wt-negative)]">{error}</div></Panel>;
  if (!detail) return <Panel title="Company Intelligence Profile"><div className="p-6 text-sm text-[var(--wt-muted)]">Data emiten tidak ditemukan.</div></Panel>;

  return (
    <div className="space-y-4" data-testid="company-intelligence-profile">
      <Panel title={`Company Intelligence Profile — ${detail.symbol}`} subtitle={`${detail.name} · ${detail.sectorName ?? 'Sektor tidak tersedia'} · ${detail.industryName ?? 'Industri tidak tersedia'}`}>
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {SECTION_LINKS.map(([id,label]) => (
              <a key={id} href={`#cip-${id}`} className="px-2.5 py-1 rounded-full border border-[var(--wt-border)] text-[10px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:border-[var(--wt-gold-border)] transition-colors">{label}</a>
            ))}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            <KpiMetric label="Harga" value={price ? fmtIDR(price.close) : '—'} subValue={price ? `${fmtPct(price.changePct)} hari ini` : 'Data harga tidak tersedia'} tone={price ? (price.changePct >= 0 ? 'positive' : 'negative') : 'neutral'} />
            <KpiMetric label="Market Cap" value={detail.marketCap ? fmtIDR(detail.marketCap) : '—'} subValue="Kapitalisasi pasar" />
            <KpiMetric label="Revenue (FY)" value={earningsQuality?.rev != null ? fmtIDR(earningsQuality.rev) : '—'} subValue={latestYear ? `FY ${latestYear}` : 'Periode tidak tersedia'} />
            <KpiMetric label="Net Income (FY)" value={earningsQuality?.ni != null ? fmtIDR(earningsQuality.ni) : '—'} subValue={earningsQuality?.cfo != null ? `CFO ${fmtIDR(earningsQuality.cfo)}` : 'CFO tidak tersedia'} tone={earningsQuality?.ni != null ? (earningsQuality.ni >= 0 ? 'positive':'negative') : 'neutral'} />
            <KpiMetric label="ROIC" value={latestRatio?.roicPct != null ? fmtPct(latestRatio.roicPct) : '—'} subValue={latestRatio?.roePct != null ? `ROE ${fmtPct(latestRatio.roePct)}` : 'ROE tidak tersedia'} />
            <KpiMetric label="Data Confidence" value={`${confidence}%`} subValue={`Update: ${lastUpdated}`} tone={confidence >= 75 ? 'positive' : confidence >= 45 ? 'warning' : 'negative'} />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-2.5">
            {[
              { t:'Business DNA', v: dna ? 'Terbentuk' : 'Data terbatas', tone: dna ? 'positive' as Tone : 'neutral' as Tone, d:'Fingerprint ekonomi dari rasio nyata.' },
              { t:'Earnings Quality', v: verdict.earningsCred, tone: verdict.earningsCred==='Kredibel'?'positive':verdict.earningsCred==='Perlu Monitor'?'warning':verdict.earningsCred==='Perlu Perhatian'?'negative':'neutral' as Tone, d:'CFO vs laba & akrual.' },
              { t:'Competitive Position', v: detail.sectorName ? 'Konteks sektor tersedia' : 'Data terbatas', tone: detail.sectorName ? 'warning' as Tone : 'neutral' as Tone, d:'Peer ekonomi butuh data peer set.' },
              { t:'Capital Allocation', v: latestRatio?.roicPct != null ? `${fmtPct(latestRatio.roicPct)} ROIC` : 'Data terbatas', tone: toneFrom(latestRatio?.roicPct ?? null, 10), d:'ROIC/invested capital indikatif.' },
              { t:'Valuation Range', v: verdict.valuation, tone: verdict.valuation.includes('Diskon')?'positive':verdict.valuation.includes('tinggi')?'warning':'neutral' as Tone, d:'Indikatif dari multiple; bukan rekomendasi.' },
              { t:'Thesis Status', v: verdict.thesis, tone: verdict.thesis==='Developing'?'positive':verdict.thesis==='Under Review'?'warning':'neutral' as Tone, d:'Berbasis bukti laporan tersedia.' },
            ].map((c) => (
              <div key={c.t} className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
                <div className="flex items-center justify-between gap-2"><div className="text-[10px] uppercase tracking-wide text-[var(--wt-muted)]">{c.t}</div>{badge(c.v, c.tone)}</div>
                <div className="mt-2 text-[11px] text-[var(--wt-text)] leading-snug">{c.d}</div>
              </div>
            ))}
          </div>
        </div>
      </Panel>
      <div id="cip-overview" className="grid grid-cols-1 xl:grid-cols-[1.2fr_0.8fr] gap-4">
        <Panel title="A. Business Fingerprint" subtitle="DNA ekonomi berdasarkan rasio dan laporan keuangan aktual (bukan asumsi).">
          <div className="p-4">
            {dna ? <FinancialRadarChart title="Business DNA Radar" indicators={dna.map(d=>({name:d.subject,max:100}))} series={[{name: detail.symbol, values: dna.map(d=>Number(d.value.toFixed(1))), areaFill:true}]} height={320} /> : <div className="text-sm text-[var(--wt-muted)]">Data rasio belum cukup untuk membentuk Business DNA.</div>}
          </div>
        </Panel>
        <Panel title="Profil & Konteks" subtitle="Identitas perusahaan dan sumber data.">
          <div className="p-4 space-y-1">
            <StatRow label="Sektor / Industri" value={`${detail.sectorName ?? '—'} / ${detail.industryName ?? '—'}`} />
            <StatRow label="Board / Listing" value={`${detail.board ?? '—'} / ${detail.listingDate ?? '—'}`} />
            <StatRow label="Saham Beredar" value={detail.sharesOutstanding ? detail.sharesOutstanding.toLocaleString('id-ID') : '—'} />
            <StatRow label="Sumber Harga" value={price ? `Harga pasar (${price.priceDate})` : 'Tidak tersedia'} tone={price ? 'positive':'warning'} />
            <StatRow label="Sumber Laporan" value={detail.financials?.statements?.length ? `${detail.financials.statements.length} statement` : 'Tidak tersedia'} tone={detail.financials?.statements?.length ? 'positive':'warning'} />
            <StatRow label="Website" value={detail.profile?.website ?? '—'} />
            <div className="pt-2 text-[11px] text-[var(--wt-muted)] leading-relaxed">{detail.profile?.description ? detail.profile.description.slice(0, 420) + (detail.profile.description.length>420?'…':'') : 'Deskripsi perusahaan belum tersedia di sumber profil.'}</div>
          </div>
        </Panel>
      </div>

      <div id="cip-earnings" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="B. Earnings Reality" subtitle="Menguji laba terhadap arus kas dan kualitas akrual.">
          <div className="p-4 space-y-2">
            <StatRow label="Net Income (FY terakhir)" value={earningsQuality?.ni != null ? fmtIDR(earningsQuality.ni) : 'Data belum tersedia'} />
            <StatRow label="Operating Cash Flow (FY terakhir)" value={earningsQuality?.cfo != null ? fmtIDR(earningsQuality.cfo) : 'Data belum tersedia'} />
            <StatRow label="Cash Conversion (CFO/NI)" value={earningsQuality?.cashConversion != null ? `${earningsQuality.cashConversion.toFixed(1)}%` : 'Data belum tersedia'} tone={earningsQuality?.cashConversion != null ? (earningsQuality.cashConversion>=90?'positive':earningsQuality.cashConversion>=60?'warning':'negative'):'neutral'} note=">=100% umumnya sehat; <60% perlu investigasi (indikasi, bukan tuduhan)." />
            <StatRow label="Accrual Gap (NI - CFO)" value={earningsQuality?.accrualGap != null ? fmtIDR(earningsQuality.accrualGap) : 'Data belum tersedia'} tone={earningsQuality?.accrualGap != null ? (earningsQuality.accrualGap<=0?'positive':'warning'):'neutral'} />
            <StatRow label="Revenue Growth YoY" value={earningsQuality?.revGrowth != null ? fmtPct(earningsQuality.revGrowth) : 'Data belum tersedia'} />
            <StatRow label="Receivables Growth YoY" value={earningsQuality?.recvGrowth != null ? fmtPct(earningsQuality.recvGrowth) : 'Data belum tersedia'} />
            <StatRow label="Inventory Growth YoY" value={earningsQuality?.invGrowth != null ? fmtPct(earningsQuality.invGrowth) : 'Data belum tersedia'} />
          </div>
        </Panel>
        <Panel title="Laba vs Arus Kas" subtitle="Perbandingan historis (sumber: laporan keuangan).">
          <div className="p-4">
            {series.labels.length ? (
              <FinancialBarChart categories={series.labels} series={[{name:'Net Income', values: series.netIncome as any},{name:'Operating Cash Flow', values: series.cfo as any}]} height={300} valueFormatter={(v)=>fmtIDR(v)} />
            ) : <div className="text-sm text-[var(--wt-muted)]">Belum ada data seri laba/arus kas.</div>}
          </div>
        </Panel>
      </div>

      <div id="cip-drivers" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="C. Business Drivers (Revenue/Margin Trend)" subtitle="Rekonstruksi penggerak dari tren historis nyata.">
          <div className="p-4">
            {series.labels.length ? (
              <FinancialLineChart labels={series.labels} series={[{name:'Revenue', values: series.revenue as any, areaFill:true},{name:'Net Income', values: series.netIncome as any}]} height={300} yAxisFormatter={(v)=>fmtIDR(v)} />
            ) : <div className="text-sm text-[var(--wt-muted)]">Belum ada data tren pendapatan/laba.</div>}
          </div>
        </Panel>
        <Panel title="Margin Bridge (indikatif)" subtitle="Gross vs Net margin historis.">
          <div className="p-4">
            {series.labels.length ? (
              <FinancialLineChart labels={series.labels} series={[{name:'Gross Margin %', values: series.grossMargin as any},{name:'Net Margin %', values: series.netMargin as any, areaFill:true}]} height={300} yAxisFormatter={(v)=>`${v.toFixed(1)}%`} />
            ) : <div className="text-sm text-[var(--wt-muted)]">Belum ada data margin.</div>}
            <div className="mt-2 text-[10px] text-[var(--wt-muted)]">Driver operasional detail (volume/harga/biaya per unit) ditampilkan bila tersedia di sumber data; saat ini menggunakan proxy tren laporan keuangan.</div>
          </div>
        </Panel>
      </div>

      <div id="cip-valuation" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="D. Valuation Reality (indikatif)" subtitle="Multiple & konteks harga pasar vs fundamental (tanpa klaim target price).">
          <div className="p-4 space-y-2">
            <StatRow label="Harga Pasar" value={price ? fmtIDR(price.close) : 'Data belum tersedia'} note={price ? `Tanggal ${price.priceDate}` : undefined} />
            <StatRow label="PER" value={latestRatio?.per != null ? fmtRatio(latestRatio.per) : 'Data belum tersedia'} />
            <StatRow label="PBV" value={latestRatio?.pbv != null ? fmtRatio(latestRatio.pbv) : 'Data belum tersedia'} />
            <StatRow label="EV/EBITDA" value={latestRatio?.evEbitda != null ? fmtRatio(latestRatio.evEbitda) : 'Data belum tersedia'} />
            <StatRow label="ROE / ROIC" value={`${latestRatio?.roePct != null ? fmtPct(latestRatio.roePct) : '—'} / ${latestRatio?.roicPct != null ? fmtPct(latestRatio.roicPct) : '—'}`} />
            <StatRow label="DER" value={latestRatio?.der != null ? fmtRatio(latestRatio.der) : 'Data belum tersedia'} />
            <div className="mt-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-2.5 text-[11px] text-[var(--wt-muted)] leading-relaxed">
              <span className="font-semibold text-[var(--wt-gold-text)]">Catatan integritas:</span> Halaman ini tidak membuat fair value baru yang tidak dapat dilacak. Untuk DCF/DDM/Residual Income/Reverse DCF lengkap, gunakan tab <Link className="underline" to={`/equity-research/valuation?symbol=${encodeURIComponent(detail.symbol)}`}>Valuation Studio</Link> dan <Link className="underline" to={`/equity-research/workbench?symbol=${encodeURIComponent(detail.symbol)}`}>Research Workbench</Link>. Gap asumsi pasar vs kinerja ditandai “butuh model” bila input tidak lengkap.
            </div>
          </div>
        </Panel>
        <Panel title="E. Corporate Narrative & Peers (konteks)" subtitle="Konteks kompetitif berbasis data tersedia; peer ekonomi penuh butuh peer set.">
          <div className="p-4 space-y-2">
            <StatRow label="Sektor / Industri" value={`${detail.sectorName ?? '—'} / ${detail.industryName ?? '—'}`} />
            <StatRow label="Revenue Growth (terakhir)" value={latestRatio?.revenueGrowthPct != null ? fmtPct(latestRatio.revenueGrowthPct) : 'Data belum tersedia'} />
            <StatRow label="Net Income Growth (terakhir)" value={latestRatio?.netIncomeGrowthPct != null ? fmtPct(latestRatio.netIncomeGrowthPct) : 'Data belum tersedia'} />
            <StatRow label="Kompetitor / Peer set" value="Belum dimuat otomatis di halaman ini" tone="warning" note="Gunakan modul peer/benchmark existing untuk perbandingan peer terverifikasi." />
            <div className="text-[11px] text-[var(--wt-muted)]">Perubahan narasi manajemen vs fakta laporan keuangan: butuh sumber keterbukaan/berita terverifikasi per periode. Saat tidak tersedia, sistem menampilkan “Missing Data”.</div>
          </div>
        </Panel>
      </div>

      <div id="cip-allocation" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="F. Capital Allocation (indikatif)" subtitle="Efisiensi modal dari ROIC/utang/arus kas aktual.">
          <div className="p-4 space-y-2">
            <StatRow label="ROIC" value={latestRatio?.roicPct != null ? fmtPct(latestRatio.roicPct) : 'Data belum tersedia'} tone={toneFrom(latestRatio?.roicPct ?? null, 10)} />
            <StatRow label="ROE" value={latestRatio?.roePct != null ? fmtPct(latestRatio.roePct) : 'Data belum tersedia'} />
            <StatRow label="DER" value={latestRatio?.der != null ? fmtRatio(latestRatio.der) : 'Data belum tersedia'} tone={latestRatio?.der != null ? (latestRatio.der <= 1 ? 'positive' : latestRatio.der <= 2 ? 'warning' : 'negative') : 'neutral'} />
            <StatRow label="Dividend Yield / Payout" value={`${latestRatio?.dividendYieldPct != null ? fmtPct(latestRatio.dividendYieldPct) : '—'} / ${latestRatio?.payoutRatioPct != null ? fmtPct(latestRatio.payoutRatioPct) : '—'}`} />
            <StatRow label="Operating CF (FY)" value={earningsQuality?.cfo != null ? fmtIDR(earningsQuality.cfo) : 'Data belum tersedia'} />
            <div className="text-[10px] text-[var(--wt-muted)]">Rincian CAPEX/akuisisi/buyback/dividen historis per aksi korporasi butuh dataset aksi korporasi terverifikasi; nilai yang tidak tersedia ditandai Missing Data.</div>
          </div>
        </Panel>
        <Panel title="G. Financial Anomaly Timeline" subtitle="Deteksi indikasi perubahan tidak biasa berbasis periode laporan.">
          <div className="p-4 space-y-2">
            {anomalies.length === 0 ? <div className="text-sm text-[var(--wt-muted)]">Belum ada data cukup untuk membangun timeline anomali.</div> : anomalies.map((a, i) => (
              <div key={i} className="rounded-lg border border-[var(--wt-border)] p-2.5">
                <div className="flex items-center justify-between gap-2"><div className="text-[11px] font-medium text-[var(--wt-text)]">{a.indicator}</div>{badge(a.materiality, a.materiality==='Critical'?'negative':a.materiality==='Warning'?'warning':a.materiality==='Monitor'?'warning':'positive')}</div>
                <div className="mt-1 text-[10px] text-[var(--wt-muted)]">Periode: {a.period} · Perubahan: <span className="font-mono text-[var(--wt-text)]">{a.change}</span></div>
                <div className="mt-1 text-[11px] text-[var(--wt-muted)]">{a.note}</div>
                <div className="mt-1 text-[10px] text-[var(--wt-muted)]">Sumber: {a.source}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div id="cip-thesis" className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="H. Thesis-to-Financial Reality Monitor" subtitle="Status tesis berbasis bukti yang tersedia (bukan auto-buy/sell).">
          <div className="p-4 space-y-2">
            {[
              { thesis:'Pertumbuhan laba didukung kualitas kas', evidence: earningsQuality?.cashConversion != null ? `Cash conversion ${earningsQuality.cashConversion.toFixed(1)}%` : 'Data CFO/NI belum lengkap', status: earningsQuality?.cashConversion == null ? 'Data terbatas' : earningsQuality.cashConversion >= 80 ? 'Supported' : 'Under Review', tone: earningsQuality?.cashConversion == null ? 'neutral' : earningsQuality.cashConversion >= 80 ? 'positive' : 'warning' },
              { thesis:'Profitabilitas menjaga nilai pemegang saham', evidence: latestRatio?.roicPct != null ? `ROIC ${fmtPct(latestRatio.roicPct)}` : 'ROIC tidak tersedia', status: latestRatio?.roicPct == null ? 'Data terbatas' : latestRatio.roicPct >= 10 ? 'Supported' : 'Under Review', tone: latestRatio?.roicPct == null ? 'neutral' : latestRatio.roicPct >= 10 ? 'positive' : 'warning' },
              { thesis:'Neraca tidak menambah risiko berlebih', evidence: latestRatio?.der != null ? `DER ${fmtRatio(latestRatio.der)}` : 'DER tidak tersedia', status: latestRatio?.der == null ? 'Data terbatas' : latestRatio.der <= 1.5 ? 'Supported' : 'Under Review', tone: latestRatio?.der == null ? 'neutral' : latestRatio.der <= 1.5 ? 'positive' : 'warning' },
            ].map((t) => (
              <div key={t.thesis} className="rounded-lg border border-[var(--wt-border)] p-2.5">
                <div className="flex items-center justify-between gap-2"><div className="text-[11px] font-medium text-[var(--wt-text)]">{t.thesis}</div>{badge(t.status, t.tone as Tone)}</div>
                <div className="mt-1 text-[10px] text-[var(--wt-muted)]">Bukti: {t.evidence}</div>
              </div>
            ))}
            <div className="text-[10px] text-[var(--wt-muted)]">Untuk tesis kustom (asumsi, invalidation conditions, evidence links), gunakan modul Research/Journal/Workbench yang sudah ada; halaman ini merangkum monitor berbasis bukti finansial aktual.</div>
          </div>
        </Panel>
        <Panel title="Narrative Visual (WNIE)" subtitle="Infografik naratif dari data laporan nyata (bila tersedia).">
          <div className="p-4">
            {wnieSpec ? <NarrativeInfographicPanel spec={wnieSpec} /> : <div className="text-sm text-[var(--wt-muted)]">Data laporan belum cukup untuk menghasilkan naratif infografik.</div>}
          </div>
        </Panel>
      </div>

      <Panel title="Final Intelligence Verdict" subtitle="Kesimpulan terintegrasi berbasis bukti yang tersedia.">
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Business Quality</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{verdict.businessQuality}</div></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Earnings Credibility</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{verdict.earningsCred}</div></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Competitive Strength</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{detail.sectorName ? 'Perlu benchmark peer' : 'Data terbatas'}</div></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Capital Allocation Efficiency</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{latestRatio?.roicPct != null ? (latestRatio.roicPct >= 10 ? 'Cukup/baik (ROIC)' : 'Perlu perbaikan (ROIC)') : 'Data terbatas'}</div></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Valuation Attractiveness</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{verdict.valuation}</div></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-[10px] uppercase text-[var(--wt-muted)]">Thesis Integrity</div><div className="mt-1 text-sm font-semibold text-[var(--wt-text)]">{verdict.thesis}</div></div>
        </div>
        <div className="px-4 pb-4 text-[11px] text-[var(--wt-muted)] leading-relaxed">
          <span className="font-semibold text-[var(--wt-gold-text)]">Key Risks / Evidence Gaps:</span> {anomalies.filter(a=>a.materiality!=='Normal').length ? `${anomalies.filter(a=>a.materiality!=='Normal').length} indikator perlu monitor (lihat Anomaly Timeline). ` : 'Tidak ada anomali material terdeteksi dari aturan sederhana. '}
          Data yang belum tersedia tetap ditandai sebagai Missing Data (peer set ekonomi, reverse DCF penuh, rincian CAPEX/aksi korporasi, narasi manajemen terverifikasi). Semua angka berasal dari endpoint data WealthRio yang tersedia; tidak ada data mock.
        </div>
      </Panel>
    </div>
  );
}
