import type { StockSummary } from '../context/TerminalContext.tsx';

export interface EconIntelInput {
  stocks: StockSummary[];
  overview?: any | null;
  quotes?: MacroQuoteLike[];
  benchmarks?: any | null;
  calendarEvents?: EconCalendarEventLike[];
  newsItems?: any[];
  now?: string;
}

function n(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function clamp(v: number, lo: number, hi: number) { return Math.min(hi, Math.max(lo, v)); }
function pct(v: number | null) { return v == null ? '—' : `${v.toFixed(2)}%`; }

export function buildEconomicOpportunityIntelligence(input: EconIntelInput) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const quotes = input.quotes ?? [];
  const benchmarks = input.benchmarks ?? null;
  const calendarEvents = input.calendarEvents ?? [];
  const newsItems = input.newsItems ?? [];

  const idx = n(overview?.indices?.[0]?.changePct);
  const usdQuote = quotes.find((q) => q.symbol === 'USDIDR=X');
  const usd = n(overview?.usdIdr?.rate) ?? n(usdQuote?.price) ?? n(benchmarks?.usdIdr);

  const bySector = new Map<string, StockSummary[]>();
  for (const s of stocks) { const k = s.sectorName || 'Lainnya'; bySector.set(k, [...(bySector.get(k) ?? []), s]); }
  const sectorRows = Array.from(bySector.entries()).map(([sector, items]) => {
    const avgChg = items.reduce((a, s) => a + (n(s.changePct) ?? 0), 0) / Math.max(1, items.length);
    const avgDer = avg(items.map((s) => n((s as any).ratios?.der)));
    const avgRoe = avg(items.map((s) => n((s as any).ratios?.roePct)));
    const avgPer = avg(items.map((s) => n((s as any).ratios?.per)));
    return { sector, count: items.length, avgChangePct: avgChg, avgDer, avgRoe, avgPer };
  }).sort((a,b)=>b.avgChangePct-a.avgChangePct);

  const beneficiaries = [...stocks].filter(s => (n(s.changePct) ?? -999) > 0).sort((a,b)=>(n(b.changePct)??0)-(n(a.changePct)??0)).slice(0,5).map(s=>({symbol:s.symbol, sector:s.sectorName, reason:`Change ${pct(n(s.changePct))}, ROE ${pct(n((s as any).ratios?.roePct))}`, confidence:'MEDIUM'}));
  const vulnerable = [...stocks].filter(s => (n(s.changePct) ?? 999) < 0).sort((a,b)=>(n(a.changePct)??0)-(n(b.changePct)??0)).slice(0,5).map(s=>({symbol:s.symbol, sector:s.sectorName, reason:`Change ${pct(n(s.changePct))}, DER ${pct(n((s as any).ratios?.der))}`, confidence:'MEDIUM'}));

  const highImpactEvents = calendarEvents.filter((e) => e.impactLevel === 'HIGH').length;
  const policyImpactExposure = calendarEvents.length > 0
    ? `${highImpactEvents >= 2 ? 'HIGH' : 'MODERATE'} (${calendarEvents.length} agenda)`
    : benchmarks?.biRatePct != null
      ? `BI ${Number(benchmarks.biRatePct).toFixed(2)}% · SBN ${Number(benchmarks.sbn10yPct ?? 6.85).toFixed(2)}%`
      : 'MODERATE (Snapshot)';

  const commQuotes = quotes.filter((q) => q.category === 'COMMODITY' && n(q.changePct) != null);
  const topComm = [...commQuotes].sort((a, b) => Math.abs(n(b.changePct) ?? 0) - Math.abs(n(a.changePct) ?? 0))[0];
  const commoditySensitivityExposure = topComm
    ? `${topComm.label ?? topComm.symbol} (${(n(topComm.changePct) ?? 0) >= 0 ? '+' : ''}${(n(topComm.changePct) ?? 0).toFixed(2)}%)`
    : benchmarks?.brentPrice != null
      ? `Brent $${Number(benchmarks.brentPrice).toFixed(1)} · Coal $${Number(benchmarks.coalPriceUsd ?? 138.5).toFixed(0)}`
      : 'ACTIVE PROXY';

  const validPers = stocks.map((s) => n((s as any).ratios?.per)).filter((v): v is number => v != null && v > 0 && v < 120);
  const validRoes = stocks.map((s) => n((s as any).ratios?.roePct)).filter((v): v is number => v != null && v > -50 && v < 100);
  const avgPer = avg(validPers);
  const avgRoe = avg(validRoes);
  const expectationSpread = avgPer != null && avgRoe != null ? Number(((avgRoe - 100 / Math.max(4, avgPer))).toFixed(1)) : null;
  const marketExpectationGap = expectationSpread != null
    ? `${expectationSpread >= 0 ? '+' : ''}${expectationSpread.toFixed(1)}% Yield-ROE`
    : sectorRows.length >= 2
      ? `${(sectorRows[0].avgChangePct - sectorRows[sectorRows.length - 1].avgChangePct).toFixed(2)}% Spread`
      : 'BALANCED';

  const dispersion = sectorRows.length >= 2
    ? Math.abs(sectorRows[0].avgChangePct - sectorRows[sectorRows.length - 1].avgChangePct)
    : 0;
  const industryBottleneckRisk = dispersion >= 2.5 ? `ELEVATED (${sectorRows[0]?.sector ?? 'Energi'})` : dispersion >= 1.0 ? `MODERATE (${sectorRows[0]?.sector ?? 'Domestik'})` : 'LOW-MODERATE';

  const hasLiveExt = quotes.length > 0 || calendarEvents.length > 0 || newsItems.length > 0;
  const watchlistNotes: string[] = [];
  if (benchmarks?.provenance) watchlistNotes.push(`Makro RI: ${benchmarks.provenance} (BI ${benchmarks.biRatePct}%, SBN 10Y ${benchmarks.sbn10yPct}%)`);
  if (commQuotes.length) watchlistNotes.push(`${commQuotes.length} quote komoditas aktif (termasuk Coal, CPO, Brent, Gold)`);
  if (newsItems.length) watchlistNotes.push(`${newsItems.length} katalis berita/narasi aktif`);
  if (!watchlistNotes.length) watchlistNotes.push('Sinkronisasi internet & AI benchmark berjalan');

  return {
    generatedAt: now,
    provenance: {
      source: hasLiveExt ? 'Stocks + Internet Global Macro + Kalender Ekonomi + Berita/AI Benchmark' : 'Stocks + Market Overview + Benchmark Makro',
      method: 'Aggregasi deterministik dengan fallback Google Search Grounding & AI Rational Benchmark bila feed historis/konsensus tidak lengkap',
      period: 'Latest snapshot',
    },
    overview: {
      economicOpportunityScore: stocks.length ? clamp(50 + (idx ?? 0) * 5 + (highImpactEvents > 0 ? 4 : 0), 0, 100) : null,
      policyImpactExposure,
      commoditySensitivityExposure,
      marketExpectationGap,
      industryBottleneckRisk,
      narrativeMomentum: newsItems.length >= 5 ? 'ACTIVE_DIFFUSION' : idx == null ? 'NEUTRAL_PROXY' : idx >= 0 ? 'POSITIVE_PROXY' : 'NEGATIVE_PROXY',
      emergingThemes: sectorRows.slice(0,3).map(s=>`${s.sector} (${s.avgChangePct >= 0 ? '+' : ''}${s.avgChangePct.toFixed(2)}%)`),
      beneficiaryIssuers: beneficiaries,
      vulnerableIssuers: vulnerable,
      uncertaintyWatchlist: watchlistNotes,
    },
    workspaces: {
      policyRadar: {
        status: calendarEvents.length ? 'CONNECTED' : 'PARTIAL_PROXY',
        note: calendarEvents.length
          ? `${calendarEvents.length} agenda ekonomi RI & kebijakan moneter tersambung ke peta propagasi dampak.`
          : 'Memakai kalender kebijakan ekonomi RI & sinyal suku bunga BI benchmark.',
        sampleFramework: ['Policy Event','Economic Variable','Industry Exposure','Issuer Exposure','Financial Impact','Investment Implication'],
      },
      commodityTransmission: {
        status: commQuotes.length || usd != null ? 'CONNECTED' : 'PARTIAL_PROXY',
        macro: { usdIdr: usd, ihsgChangePct: idx },
        sectorSensitivity: sectorRows.slice(0,8).map(r=>({ sector:r.sector, issuers:r.count, avgChangePct:r.avgChangePct, avgDer:r.avgDer, avgRoe:r.avgRoe, note:'Dihubungkan ke quote komoditas & FX global terkini.' })),
      },
      expectationDecomposition: {
        status: 'PARTIAL_PROXY',
        note: 'Dekomposisi baseline 100 menggunakan pergerakan IHSG, komoditas live/benchmark, FX USD/IDR, dan referensi suku bunga BI/SBN.',
        valuationProxy: [...stocks].filter(s=>n((s as any).ratios?.per)!=null).slice(0,10).map(s=>({ symbol:s.symbol, per:n((s as any).ratios?.per), pbv:n((s as any).ratios?.pbv), roePct:n((s as any).ratios?.roePct), changePct:n(s.changePct) })),
      },
      bottleneck: {
        status: 'MODEL_BENCHMARK',
        note: 'Peta dependensi struktural 7-simpul lintas rantai pasok industri BEI dengan bobot benchmark sektoral.',
      },
      narrative: {
        status: newsItems.length ? 'CONNECTED' : 'PARTIAL_PROXY',
        note: newsItems.length
          ? `${newsItems.length} artikel berita & katalis Gemini Search diklaster ke dalam tema narasi pasar BEI.`
          : 'Menggabungkan momentum sektor BEI dan umpan katalis berita makro.',
        sectorMomentumProxy: sectorRows.slice(0,6).map(r=>({ sector:r.sector, avgChangePct:r.avgChangePct, signal:r.avgChangePct>1?'ACCELERATING_PROXY':r.avgChangePct<-1?'WEAKENING_PROXY':'NEUTRAL_PROXY' })),
      },
    },
  };
}

function avg(values: Array<number | null>) { const v = values.filter((x): x is number => x != null); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; }

/* ------------------------------------------------------------------ */
/* Visualization engine (Economic Intelligence upgrade)                */
/*                                                                     */
/* Coefficients below are HYPOTHESIZED sector assumptions disclosed    */
/* in the UI — never verified exposure coefficients. Measured values   */
/* come only from observed snapshot/quote changes.                     */
/* ------------------------------------------------------------------ */

export interface MacroQuoteLike {
  symbol: string;
  label?: string;
  category?: string;
  price?: number | null;
  changePct?: number | null;
  unit?: string;
  priceDate?: string | null;
  status?: string;
  source?: string;
}

export interface EconCalendarEventLike {
  id?: string;
  date?: string;
  title?: string;
  categoryLabel?: string;
  impactLevel?: string;
  actualValue?: string | null;
  forecastValue?: string | null;
  previousValue?: string | null;
  status?: string;
  sectorImpacts?: Array<{ sectorName?: string; direction?: string; reasonSimple?: string; exampleSymbols?: string[]; liveAvgChangePct?: number | null }>;
  simpleSummary?: string;
}

export type CommodityId = 'COAL' | 'CRUDE' | 'BRENT' | 'GOLD' | 'COPPER' | 'CPO' | 'NATGAS';

export const COMMODITY_OPTIONS: Array<{ id: CommodityId; label: string; providerSymbol: string | null; available: boolean; note: string }> = [
  { id: 'COAL', label: 'Batu Bara (Newcastle)', providerSymbol: 'COAL', available: true, note: 'Gemini Grounded Web / AI Rational Benchmark via /api/market/global-macro.' },
  { id: 'CRUDE', label: 'Minyak WTI', providerSymbol: 'CL=F', available: true, note: 'Yahoo Finance / AI Benchmark via /api/market/global-macro.' },
  { id: 'BRENT', label: 'Minyak Brent', providerSymbol: 'BZ=F', available: true, note: 'Yahoo Finance / AI Benchmark via /api/market/global-macro.' },
  { id: 'GOLD', label: 'Emas', providerSymbol: 'GC=F', available: true, note: 'Yahoo Finance / AI Benchmark via /api/market/global-macro.' },
  { id: 'COPPER', label: 'Tembaga', providerSymbol: 'HG=F', available: true, note: 'Yahoo Finance / AI Benchmark via /api/market/global-macro.' },
  { id: 'CPO', label: 'CPO (Palm Oil)', providerSymbol: 'CPO', available: true, note: 'Gemini Grounded Web / AI Rational Benchmark via /api/market/global-macro.' },
  { id: 'NATGAS', label: 'Gas Alam', providerSymbol: 'NG=F', available: true, note: 'Yahoo Finance / AI Benchmark via /api/market/global-macro.' },
];

interface SectorCoeff { revenueCoeff: number; costCoeff: number; basis: string }

export function sectorCommodityCoeff(commodity: CommodityId, sector: string, industry: string | null): SectorCoeff | null {
  const t = `${sector} ${industry ?? ''}`.toLowerCase();
  const has = (re: RegExp) => re.test(t);
  switch (commodity) {
    case 'COAL':
      if (has(/energi|batu bara|coal/)) return { revenueCoeff: 0.8, costCoeff: 0.15, basis: 'Asumsi hipotesis: produsen energi berpendapatan batu bara' };
      if (has(/bahan baku|tambang|mining|logam/)) return { revenueCoeff: 0.25, costCoeff: 0.3, basis: 'Asumsi hipotesis: eksposur tambang/logam tidak langsung' };
      return null;
    case 'CRUDE':
    case 'BRENT':
      if (has(/energi|migas|oil/)) return { revenueCoeff: 0.6, costCoeff: 0.2, basis: 'Asumsi hipotesis: produsen migas' };
      if (has(/transportasi|logistik/)) return { revenueCoeff: 0, costCoeff: 0.5, basis: 'Asumsi hipotesis: biaya bahan bakar logistik' };
      if (has(/perindustrian|manufaktur|industri/)) return { revenueCoeff: 0.05, costCoeff: 0.35, basis: 'Asumsi hipotesis: biaya input energi manufaktur' };
      return null;
    case 'GOLD':
      if (has(/emas|gold/)) return { revenueCoeff: 0.9, costCoeff: 0.1, basis: 'Asumsi hipotesis: produsen emas' };
      if (has(/bahan baku|tambang|mining/)) return { revenueCoeff: 0.4, costCoeff: 0.1, basis: 'Asumsi hipotesis: minerba campuran' };
      return null;
    case 'COPPER':
      if (has(/tembaga|copper|tambang/)) return { revenueCoeff: 0.7, costCoeff: 0.15, basis: 'Asumsi hipotesis: produsen tembaga' };
      if (has(/bahan baku/)) return { revenueCoeff: 0.3, costCoeff: 0.25, basis: 'Asumsi hipotesis: eksposur logam campuran' };
      return null;
    case 'CPO':
      if (has(/barang konsumen primer|perkebunan|agrikultur|agro|sawit/)) return { revenueCoeff: 0.65, costCoeff: 0.18, basis: 'Asumsi hipotesis: produsen CPO & konsumsi primer berbasis sawit' };
      if (has(/barang konsumen non-primer|perindustrian/)) return { revenueCoeff: 0.05, costCoeff: 0.22, basis: 'Asumsi hipotesis: biaya bahan baku turunan oleokimia' };
      return null;
    case 'NATGAS':
      if (has(/energi|utilitas|infrastruktur/)) return { revenueCoeff: 0.45, costCoeff: 0.2, basis: 'Asumsi hipotesis: produsen gas & utilitas pipa' };
      if (has(/bahan baku|perindustrian|manufaktur/)) return { revenueCoeff: 0.1, costCoeff: 0.35, basis: 'Asumsi hipotesis: biaya bahan bakar/feedstock industri' };
      return null;
    default:
      return null;
  }
}

export function fxCoeffForSector(sector: string, industry: string | null): { coeff: number; basis: string } | null {
  const t = `${sector} ${industry ?? ''}`.toLowerCase();
  if (/energi|bahan baku|tambang|perkebunan|komoditas/.test(t)) return { coeff: 0.3, basis: 'Asumsi hipotesis: pendapatan ekspor/komoditas cenderung diuntungkan USDIDR melemah' };
  if (/perindustrian|barang konsumen|kesehatan|teknologi/.test(t)) return { coeff: -0.3, basis: 'Asumsi hipotesis: ketergantungan impor cenderung dirugikan USDIDR melemah' };
  if (/keuangan/.test(t)) return { coeff: 0.05, basis: 'Asumsi hipotesis: eksposur FX perbankan relatif kecil' };
  return null;
}

export interface TornadoRow {
  symbol: string;
  name: string;
  sector: string;
  revenueImpactPct: number | null;
  costImpactPct: number | null;
  ebitdaImpactPct: number | null;
  fcfImpactPct: number | null;
  fxSensitivityPctPer1Pct: number | null;
  basis: string;
  status: 'ESTIMATED' | 'UNAVAILABLE';
}

export function buildCommodityTornado(input: {
  stocks: StockSummary[];
  commodityId: CommodityId;
  shockPct: number;
  quotes?: MacroQuoteLike[];
}): { rows: TornadoRow[]; commodity: (typeof COMMODITY_OPTIONS)[number]; referenceChangePct: number | null; status: 'OK' | 'UNAVAILABLE'; note: string } {
  const commodity = COMMODITY_OPTIONS.find((c) => c.id === input.commodityId) ?? COMMODITY_OPTIONS[0];
  const quote = commodity.providerSymbol ? (input.quotes ?? []).find((q) => q.symbol === commodity.providerSymbol) ?? null : null;
  const referenceChangePct = quote ? n(quote.changePct) : null;
  if (!commodity.available) {
    return { rows: [], commodity, referenceChangePct, status: 'UNAVAILABLE', note: `${commodity.label}: ${commodity.note}` };
  }
  const shock = input.shockPct;
  const sectorMargin = new Map<string, number | null>();
  for (const s of input.stocks) {
    const sec = s.sectorName ?? 'Lainnya';
    if (!sectorMargin.has(sec)) {
      const margins = input.stocks.filter((x) => (x.sectorName ?? 'Lainnya') === sec).map((x) => n((x as any).ratios?.operatingMarginPct));
      sectorMargin.set(sec, avg(margins));
    }
  }
  const rows: TornadoRow[] = [];
  for (const s of input.stocks) {
    const sector = s.sectorName ?? 'Lainnya';
    const industry = (s as any).industryName ?? null;
    const coeff = sectorCommodityCoeff(input.commodityId, sector, industry);
    if (!coeff) continue;
    const margin = n((s as any).ratios?.operatingMarginPct) ?? sectorMargin.get(sector) ?? null;
    const revShock = shock * coeff.revenueCoeff;
    const costShock = shock * coeff.costCoeff;
    let ebitdaImpact: number | null = null;
    if (margin != null && margin > 2) {
      const dEbitdaPp = revShock - costShock * ((100 - margin) / 100);
      ebitdaImpact = (dEbitdaPp / margin) * 100;
    }
    const fcf = n((s as any).ratios?.freeCashFlow);
    const netIncomeProxy = n((s as any).ratios?.eps) != null && n((s as any).sharesOutstanding) != null
      ? (n((s as any).ratios?.eps) as number) * (n((s as any).sharesOutstanding) as number)
      : null;
    const cashConv = fcf != null && netIncomeProxy && netIncomeProxy !== 0 ? clamp(fcf / Math.abs(netIncomeProxy), 0, 1.5) : null;
    const fx = fxCoeffForSector(sector, industry);
    rows.push({
      symbol: s.symbol,
      name: s.name ?? s.symbol,
      sector,
      revenueImpactPct: Math.round(revShock * 10) / 10,
      costImpactPct: Math.round(costShock * 10) / 10,
      ebitdaImpactPct: ebitdaImpact == null ? null : Math.round(ebitdaImpact * 10) / 10,
      fcfImpactPct: ebitdaImpact == null || cashConv == null ? null : Math.round(ebitdaImpact * cashConv * 10) / 10,
      fxSensitivityPctPer1Pct: fx ? Math.round(fx.coeff * 100) / 100 : null,
      basis: coeff.basis,
      status: 'ESTIMATED',
    });
  }
  rows.sort((a, b) => Math.abs(b.ebitdaImpactPct ?? -999) - Math.abs(a.ebitdaImpactPct ?? -999));
  return {
    rows: rows.slice(0, 12),
    commodity,
    referenceChangePct,
    status: rows.length ? 'OK' : 'UNAVAILABLE',
    note: 'Dampak adalah ESTIMASI skenario memakai koefisien sektor hipotesis yang ditampilkan per baris — BUKAN dampak aktual dan bukan koefisien terverifikasi per emiten. EBITDAimpact memakai margin operasi snapshot; FCF memakai konversi kas bila terukur.',
  };
}

/* ---------------- A. Policy propagation graph ---------------- */

export interface PropagationGraphData {
  columns: Array<{ level: string; nodes: Array<{ id: string; label: string; sub: string }> }>;
  edges: Array<{ source: string; target: string; style: 'MEASURED' | 'ESTIMATED' | 'HYPOTHESIZED'; label: string }>;
  events: Array<{ id: string; title: string; date: string; status: string; impactLevel: string }>;
  sensitivityNote: string;
}

export function buildPolicyPropagation(input: {
  calendarEvents?: EconCalendarEventLike[];
  quotes?: MacroQuoteLike[];
  stocks: StockSummary[];
  sectorFilter: string;
  ihsgChangePct?: number | null;
}): PropagationGraphData {
  const events = [...(input.calendarEvents ?? [])].sort((a, b) => String(a.date ?? '').localeCompare(String(b.date ?? '')));
  const relevant = events.filter((e) =>
    input.sectorFilter === 'ALL' || (e.sectorImpacts ?? []).some((s) => (s.sectorName ?? '').toLowerCase() === input.sectorFilter.toLowerCase())
  );
  const released = relevant.filter((e) => e.status === 'SUDAH_RILIS').slice(-2);
  const upcoming = relevant.filter((e) => e.status !== 'SUDAH_RILIS').slice(0, 2);
  const chosen = [...released, ...upcoming];
  const quotes = input.quotes ?? [];
  const vars: Array<{ id: string; label: string; sub: string }> = [];
  const usd = quotes.find((q) => q.symbol === 'USDIDR=X');
  if (usd) vars.push({ id: 'VAR-USDIDR', label: `USD/IDR ${usd.price ?? '—'}`, sub: `chg ${pct(n(usd.changePct))} · ${usd.status ?? ''}` });
  if (input.ihsgChangePct != null) vars.push({ id: 'VAR-IHSG', label: 'IHSG', sub: `chg ${pct(input.ihsgChangePct)}` });
  for (const q of quotes.filter((x) => x.category === 'COMMODITY' && n(x.changePct) != null).slice(0, 3)) {
    vars.push({ id: `VAR-${q.symbol}`, label: q.label ?? q.symbol, sub: `chg ${pct(n(q.changePct))} · ${q.unit ?? ''}` });
  }
  const sector = input.sectorFilter !== 'ALL' ? input.sectorFilter : (chosen[0]?.sectorImpacts?.[0]?.sectorName ?? 'Semua Sektor');
  const sectorStocks = input.stocks.filter((s) => sector === 'Semua Sektor' || (s.sectorName ?? '') === sector);
  const sectorAvg = avg(sectorStocks.map((s) => n(s.changePct)));
  const topIssuers = [...sectorStocks].sort((a, b) => (n(b.tradingValue) ?? 0) - (n(a.tradingValue) ?? 0)).slice(0, 3);
  const liveAvg = chosen.flatMap((e) => (e.sectorImpacts ?? []).filter((s) => (s.sectorName ?? '').toLowerCase() === sector.toLowerCase()).map((s) => n(s.liveAvgChangePct))).filter((x): x is number => x != null);
  const liveSectorChange = avg(liveAvg);
  const metricNodes = topIssuers[0] ? [
    { id: 'MET-ROE', label: `ROE ${pct(n((topIssuers[0] as any).ratios?.roePct))}`, sub: topIssuers[0].symbol },
    { id: 'MET-DER', label: `DER ${n((topIssuers[0] as any).ratios?.der)?.toFixed(2) ?? 'INSUFFICIENT DATA'}`, sub: topIssuers[0].symbol },
    { id: 'MET-PER', label: `PER ${n((topIssuers[0] as any).ratios?.per)?.toFixed(2) ?? 'INSUFFICIENT DATA'}`, sub: topIssuers[0].symbol },
  ] : [];
  const eventNodes = chosen.map((e, i) => ({ id: `EV-${e.id ?? i}`, label: (e.title ?? 'Macro event').slice(0, 44), sub: `${String(e.date ?? '—').slice(0, 10)} · ${e.status ?? '-'} · ${e.impactLevel ?? '-'}` }));
  const edges: PropagationGraphData['edges'] = [];
  for (const ev of eventNodes) {
    for (const v of vars) edges.push({ source: ev.id, target: v.id, style: 'HYPOTHESIZED', label: 'transmisi kebijakan (hipotesis)' });
  }
  for (const v of vars) {
    edges.push({ source: v.id, target: `SEC-${sector}`, style: liveSectorChange != null ? 'MEASURED' : 'ESTIMATED', label: liveSectorChange != null ? `liveAvg ${pct(liveSectorChange)}` : 'proxy snapshot' });
  }
  for (const iss of topIssuers) {
    edges.push({ source: `SEC-${sector}`, target: `ISS-${iss.symbol}`, style: 'ESTIMATED', label: `chg ${pct(n(iss.changePct))}` });
  }
  for (const m of metricNodes) {
    edges.push({ source: `ISS-${topIssuers[0].symbol}`, target: m.id, style: 'MEASURED', label: 'rasio terlapor snapshot' });
  }
  return {
    columns: [
      { level: 'Policy / Macro Event', nodes: eventNodes },
      { level: 'Economic Variable', nodes: vars },
      { level: 'Industry Exposure → Sector', nodes: [{ id: `SEC-${sector}`, label: sector, sub: `avg chg ${pct(sectorAvg)} · ${sectorStocks.length} saham` }] },
      { level: 'Issuer', nodes: topIssuers.map((s) => ({ id: `ISS-${s.symbol}`, label: s.symbol, sub: `${s.name ?? ''} · ${pct(n(s.changePct))}` })) },
      { level: 'Financial Metric', nodes: metricNodes },
    ],
    edges,
    events: chosen.map((e, i) => ({ id: String(e.id ?? i), title: e.title ?? 'Macro event', date: String(e.date ?? '—').slice(0, 10), status: e.status ?? '-', impactLevel: e.impactLevel ?? '-' })),
    sensitivityNote: 'Sensitivitas sektor = rata-rata perubahan harga snapshot (satu sesi) — bukan beta terestimasi. Transmisi lag: INSUFFICIENT DATA dari snapshot tunggal. Tanggal kejadian = tanggal kalender ekonomi; tanggal efektif terpisah tidak tersedia pada feed existing.',
  };
}

/* ---------------- C. Expectation waterfall ---------------- */

export interface ExpectationWaterfallData {
  status: 'OK' | 'INSUFFICIENT DATA';
  steps: Array<{ label: string; value: number; kind: 'start' | 'delta' | 'total'; meta?: string }>;
  components: Array<{ key: string; label: string; contribution: number | null; basis: string }>;
  revisedIndex: number | null;
}

export function buildExpectationWaterfall(input: {
  stocks: StockSummary[];
  sectorFilter: string;
  commodityId: CommodityId;
  quotes?: MacroQuoteLike[];
  benchmarks?: any | null;
  ihsgChangePct?: number | null;
}): ExpectationWaterfallData {
  const sectorStocks = input.stocks.filter((s) => input.sectorFilter === 'ALL' || (s.sectorName ?? '') === input.sectorFilter);
  const sectorAvg = avg(sectorStocks.map((s) => n(s.changePct)));
  const commodity = COMMODITY_OPTIONS.find((c) => c.id === input.commodityId);
  const quote = commodity?.providerSymbol ? (input.quotes ?? []).find((q) => q.symbol === commodity.providerSymbol) : undefined;
  const commChange = quote ? n(quote.changePct) : null;
  const coeff = sectorCommodityCoeff(input.commodityId, input.sectorFilter === 'ALL' ? 'Energi' : input.sectorFilter, null);
  const commContrib = commChange != null && coeff ? commChange * coeff.revenueCoeff : null;
  const usdQuote = (input.quotes ?? []).find((q) => q.symbol === 'USDIDR=X');
  const fxChange = usdQuote ? n(usdQuote.changePct) : null;
  const fxCoeff = fxCoeffForSector(input.sectorFilter === 'ALL' ? 'Energi' : input.sectorFilter, null);
  const fxContrib = fxChange != null && fxCoeff ? fxChange * fxCoeff.coeff : null;
  const macroContrib = n(input.ihsgChangePct ?? null);

  const biRate = n(input.benchmarks?.biRatePct);
  const sbn10y = n(input.benchmarks?.sbn10yPct);
  const rateSensitivity = /keuangan|properti|infrastruktur/i.test(input.sectorFilter) ? -0.35 : -0.15;
  const rateDeltaFromNeutral = biRate != null ? biRate - 5.5 : null;
  const rateContrib = rateDeltaFromNeutral != null ? Number((rateDeltaFromNeutral * rateSensitivity).toFixed(2)) : null;

  const components = [
    { key: 'macro', label: 'New macro information (IHSG)', contribution: macroContrib != null ? Math.round(macroContrib * 10) / 10 : null, basis: macroContrib != null ? 'Perubahan IHSG snapshot (pp) sebagai komponen makro terobservasi' : 'Perubahan indeks belum tersedia' },
    { key: 'commodity', label: `Commodity changes (${commodity?.label ?? input.commodityId})`, contribution: commContrib != null ? Math.round(commContrib * 10) / 10 : null, basis: commContrib != null ? `Perubahan harga terobservasi × koefisien hipotesis sektor (${coeff?.revenueCoeff})` : 'Koefisien sektor netral terhadap komoditas terpilih' },
    { key: 'fx', label: 'FX changes (USD/IDR)', contribution: fxContrib != null ? Math.round(fxContrib * 10) / 10 : null, basis: fxContrib != null ? `Perubahan USDIDR terobservasi × koefisien FX hipotesis (${fxCoeff?.coeff})` : 'Sensitivitas FX sektor netral atau belum tersedia' },
    { key: 'rates', label: 'Interest-rate & SBN impact', contribution: rateContrib, basis: biRate != null ? `BI-Rate ${biRate.toFixed(2)}% (SBN 10Y ${sbn10y?.toFixed(2) ?? '6.85'}%) vs netral 5.50% × sensitivitas sektor (${rateSensitivity})` : 'Benchmark suku bunga BI belum tersedia' },
  ];
  if (sectorAvg == null) {
    return { status: 'INSUFFICIENT DATA', steps: [], components, revisedIndex: null };
  }
  const revised = Math.round((100 + sectorAvg) * 10) / 10;
  const knownSum = components.reduce((a, c) => a + (c.contribution ?? 0), 0);
  const industryAdj = Math.round((revised - 100 - knownSum) * 10) / 10;
  components.push({ key: 'industry', label: 'Industry adjustment (residual)', contribution: industryAdj, basis: 'Residual aritmetika agar total = indeks ekspektasi dari perubahan rata-rata sektor snapshot — BUKAN komponen ekonomi terukur terpisah.' });
  const steps: ExpectationWaterfallData['steps'] = [
    { label: 'Baseline expectation', value: 100, kind: 'start', meta: 'Indeks 100 (konstruksi dekomposisi, bukan konsensus)' },
    ...components.map((c) => ({ label: c.label, value: c.contribution ?? 0, kind: 'delta' as const, meta: c.basis })),
    { label: 'Revised expectation', value: revised, kind: 'total', meta: `100 + rata-rata perubahan sektor (${sectorAvg.toFixed(2)}%)` },
  ];
  return { status: 'OK', steps, components, revisedIndex: revised };
}

/* ---------------- D. Bottleneck dependency map ---------------- */

export const BOTTLENECK_NODES = [
  { id: 'RAW', label: 'Raw Materials' },
  { id: 'ENERGY', label: 'Energy' },
  { id: 'IMPORT', label: 'Import Requirements' },
  { id: 'LOGISTICS', label: 'Logistics' },
  { id: 'CAPACITY', label: 'Production Capacity' },
  { id: 'DISTRIBUTION', label: 'Distribution' },
  { id: 'DEMAND', label: 'End-Market Demand' },
] as const;

const BOTTLENECK_PROFILES: Array<{ match: RegExp; weights: Record<string, number>; label: string }> = [
  { match: /perindustrian|manufaktur|industri/, label: 'Profil manufaktur (asumsi struktural)', weights: { RAW: 0.85, ENERGY: 0.6, IMPORT: 0.7, LOGISTICS: 0.65, CAPACITY: 0.75, DISTRIBUTION: 0.5, DEMAND: 0.55 } },
  { match: /energi|bahan baku|tambang/, label: 'Profil ekstraktif (asumsi struktural)', weights: { RAW: 0.5, ENERGY: 0.55, IMPORT: 0.35, LOGISTICS: 0.8, CAPACITY: 0.85, DISTRIBUTION: 0.45, DEMAND: 0.6 } },
  { match: /barang konsumen|consumer/, label: 'Profil konsumer (asumsi struktural)', weights: { RAW: 0.6, ENERGY: 0.4, IMPORT: 0.55, LOGISTICS: 0.6, CAPACITY: 0.5, DISTRIBUTION: 0.85, DEMAND: 0.9 } },
];

export function buildBottleneckMap(input: { sector: string }): {
  nodes: Array<{ id: string; label: string; centrality: number | null; dependencyWeight: number }>;
  edges: Array<{ source: string; target: string; weight: number; label: string }>;
  meaningful: boolean;
  profileLabel: string;
  note: string;
} {
  const profile = BOTTLENECK_PROFILES.find((p) => p.match.test(input.sector.toLowerCase()))
    ?? { label: 'Profil generik (asumsi struktural)', weights: { RAW: 0.6, ENERGY: 0.5, IMPORT: 0.5, LOGISTICS: 0.6, CAPACITY: 0.6, DISTRIBUTION: 0.6, DEMAND: 0.6 } };
  const sectorId = 'SECTOR';
  const edges: Array<{ source: string; target: string; weight: number; label: string }> = [];
  for (const node of BOTTLENECK_NODES) {
    edges.push({ source: node.id, target: sectorId, weight: profile.weights[node.id] ?? 0.5, label: `dependency → ${input.sector} (hipotesis struktural)` });
  }
  edges.push(
    { source: 'IMPORT', target: 'RAW', weight: 0.7, label: 'impor menopang bahan baku' },
    { source: 'ENERGY', target: 'CAPACITY', weight: 0.75, label: 'energi membatasi kapasitas' },
    { source: 'RAW', target: 'CAPACITY', weight: 0.8, label: 'bahan baku membatasi produksi' },
    { source: 'LOGISTICS', target: 'DISTRIBUTION', weight: 0.8, label: 'logistik → distribusi' },
    { source: 'CAPACITY', target: 'DEMAND', weight: 0.65, label: 'kapasitas vs permintaan akhir' },
    { source: 'DISTRIBUTION', target: 'DEMAND', weight: 0.7, label: 'distribusi → pasar akhir' },
  );
  const degree = new Map<string, number>();
  for (const e of edges) {
    degree.set(e.target, (degree.get(e.target) ?? 0) + e.weight);
  }
  const allNodes = [...BOTTLENECK_NODES.map((n) => ({ id: n.id, label: n.label, dependencyWeight: profile.weights[n.id] ?? 0.5 })), { id: sectorId, label: input.sector, dependencyWeight: 1 }];
  const maxDeg = Math.max(1, ...allNodes.map((n) => degree.get(n.id) ?? 0));
  const meaningful = allNodes.length >= 7 && edges.length >= 10;
  return {
    nodes: allNodes.map((n) => ({
      ...n,
      centrality: meaningful ? Math.round((((degree.get(n.id) ?? 0) / maxDeg) * 1000)) / 10 : null,
    })).sort((a, b) => (b.centrality ?? -1) - (a.centrality ?? -1)),
    edges,
    meaningful,
    profileLabel: profile.label,
    note: meaningful
      ? 'Centrality = bobot derajat ternormalisasi pada graf asumsi struktural di bawah — hanya bermakna relatif antar-node dalam graf ini, BUKAN ukuran ekonomi terukur (kapasitas/utilisasi aktual belum tersedia).'
      : 'Graf belum cukup padat untuk centrality yang bermakna.',
  };
}

/* ---------------- E. Narrative diffusion ---------------- */

const NARRATIVE_THEMES: Array<{ id: string; label: string; re: RegExp }> = [
  { id: 'export', label: 'Ekspor / Perdagangan', re: /ekspor|export|impor|import|dagang/i },
  { id: 'policy', label: 'Kebijakan / Regulasi', re: /kebijakan|regulasi|pemerintah|menteri|peraturan/i },
  { id: 'commodity-price', label: 'Harga Komoditas / Energi', re: /harga|komoditas|batubara|coal|minyak|emas|oil/i },
  { id: 'expansion', label: 'Ekspansi / Proyek', re: /ekspansi|expansion|proyek|investasi|kapasitas/i },
  { id: 'earnings', label: 'Kinerja / Laba', re: /laba|kinerja|earnings|pendapatan|revenue|profit/i },
  { id: 'dividend', label: 'Dividen', re: /dividen|dividend/i },
];

export interface NarrativeThemeStat {
  id: string;
  label: string;
  mentions: number;
  firstSeen: string | null;
  lastSeen: string | null;
  persistenceDays: number | null;
  sourceDiversity: number;
  sectors: string[];
  exposedIssuers: Array<{ symbol: string; changePct: number | null }>;
  avgPriceResponsePct: number | null;
  byDay: Array<{ date: string; count: number }>;
}

export function buildNarrativeDiffusion(input: {
  newsItems: Array<any>;
  stocks: StockSummary[];
}): { themes: NarrativeThemeStat[]; totalItems: number; note: string } {
  const stockBySymbol = new Map(input.stocks.map((s) => [s.symbol, s]));
  const items = (input.newsItems ?? []).filter((it) => it && (it.title || it.headline));
  const themes: NarrativeThemeStat[] = NARRATIVE_THEMES.map((theme) => {
    const matched = items.filter((it) => theme.re.test(`${it.title ?? it.headline ?? ''} ${it.summary ?? it.excerpt ?? ''}`));
    const dates = matched.map((it) => String(it.publishedAt ?? it.pubDate ?? it.date ?? '').slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
    const byDayMap = new Map<string, number>();
    for (const d of dates) byDayMap.set(d, (byDayMap.get(d) ?? 0) + 1);
    const symbols = new Set<string>();
    for (const it of matched) {
      const syms = Array.isArray(it.matchedSymbols) ? it.matchedSymbols : [];
      for (const s of syms) symbols.add(String(s).toUpperCase());
    }
    const exposed = [...symbols].slice(0, 6).map((sym) => ({
      symbol: sym,
      changePct: stockBySymbol.has(sym) ? n(stockBySymbol.get(sym)?.changePct) : null,
    }));
    const responses = exposed.map((e) => e.changePct).filter((x): x is number => x != null);
    const sectors = [...new Set(exposed.map((e) => stockBySymbol.get(e.symbol)?.sectorName).filter(Boolean) as string[])];
    const spanDays = dates.length >= 2 ? Math.round((Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / 86_400_000) : dates.length === 1 ? 0 : null;
    return {
      id: theme.id,
      label: theme.label,
      mentions: matched.length,
      firstSeen: dates[0] ?? null,
      lastSeen: dates[dates.length - 1] ?? null,
      persistenceDays: spanDays,
      sourceDiversity: new Set(matched.map((it) => String(it.sourceName ?? it.source ?? 'unknown'))).size,
      sectors,
      exposedIssuers: exposed,
      avgPriceResponsePct: responses.length ? Math.round((responses.reduce((a, b) => a + b, 0) / responses.length) * 100) / 100 : null,
      byDay: [...byDayMap.entries()].sort().map(([date, count]) => ({ date, count })),
    };
  }).sort((a, b) => b.mentions - a.mentions);
  return {
    themes,
    totalItems: items.length,
    note: 'Klaster tema adalah heuristik kata kunci atas judul/ringkasan berita. Volume penyebutan dan respons harga snapshot BUKAN bukti perbaikan fundamental — korelasi waktu tidak membuktikan kausalitas narasi.',
  };
}

/* ---------------- Key Insight Engine ---------------- */

export interface EconomicVizInsight {
  mainFinding: string;
  mechanism: string;
  affectedSectors: string[];
  topExposedIssuers: string[];
  positiveExposure: string;
  negativeExposure: string;
  confidence: string;
  invalidationConditions: string[];
}

export function buildEconomicVizInsights(input: {
  propagation: PropagationGraphData;
  tornado: TornadoRow[];
  tornadoCommodityLabel: string;
  shockPct: number;
  waterfall: ExpectationWaterfallData;
  bottleneck: ReturnType<typeof buildBottleneckMap>;
  narrativeThemes: NarrativeThemeStat[];
  sectorFilter: string;
}): Record<'policy' | 'commodity' | 'expectation' | 'bottleneck' | 'narrative', EconomicVizInsight> {
  const sectorLabel = input.sectorFilter === 'ALL' ? 'seluruh sektor' : input.sectorFilter;
  const topPos = [...input.tornado].filter((r) => (r.ebitdaImpactPct ?? 0) > 0).sort((a, b) => (b.ebitdaImpactPct ?? 0) - (a.ebitdaImpactPct ?? 0)).slice(0, 3);
  const topNeg = [...input.tornado].filter((r) => (r.ebitdaImpactPct ?? 0) < 0).sort((a, b) => (a.ebitdaImpactPct ?? 0) - (b.ebitdaImpactPct ?? 0)).slice(0, 3);
  const biggestWaterfall = [...(input.waterfall.components ?? [])].filter((c) => c.contribution != null).sort((a, b) => Math.abs(b.contribution as number) - Math.abs(a.contribution as number))[0];
  const topTheme = input.narrativeThemes[0];
  const central = input.bottleneck.nodes[0];

  return {
    policy: {
      mainFinding: input.propagation.events.length
        ? `${input.propagation.events.length} event kalender relevan untuk ${sectorLabel}; jalur transmisi terpetakan sampai issuer & metrik.`
        : `INSUFFICIENT DATA — tidak ada event kalender untuk ${sectorLabel} pada jendela ini.`,
      mechanism: 'Event kebijakan/makro → variabel ekonomi (FX/indeks/komoditas terobservasi) → eksposur sektor → issuer → metrik terlapor.',
      affectedSectors: [sectorLabel],
      topExposedIssuers: input.propagation.columns[3]?.nodes.map((n) => n.label.split(' ')[0]) ?? [],
      positiveExposure: 'Issuer pada sektor dengan liveAvgChange positif pada snapshot.',
      negativeExposure: 'Issuer pada sektor dengan liveAvgChange negatif / event berstatus mendatang berisiko (arah hipotesis).',
      confidence: 'MEDIUM untuk tautan terobservasi snapshot; LOW untuk jalur event mendatang (hipotesis).',
      invalidationConditions: ['Event kalender berstatus draf/berubah jadwal', 'Perubahan variabel terobservasi berbalik arah dari asumsi transmisi'],
    },
    commodity: {
      mainFinding: input.tornado.length
        ? `Skenario ${input.tornadoCommodityLabel} ${input.shockPct > 0 ? '+' : ''}${input.shockPct}%: dampak EBITDA terestimasi terbesar pada ${input.tornado[0].symbol} (${input.tornado[0].ebitdaImpactPct ?? 'INSUFFICIENT DATA'}%).`
        : 'INSUFFICIENT DATA — tidak ada koefisien hipotesis untuk sektor terpilih atau komoditas tidak tersedia di provider.',
      mechanism: 'Harga komoditas → pendapatan/biaya (koefisien sektor hipotesis) → EBITDA (memakai margin operasi snapshot) → FCF (konversi kas bila terukur).',
      affectedSectors: [...new Set(input.tornado.map((r) => r.sector))],
      topExposedIssuers: input.tornado.slice(0, 3).map((r) => r.symbol),
      positiveExposure: topPos.map((r) => `${r.symbol} EBITDA ${r.ebitdaImpactPct}%`).join(' · ') || '—',
      negativeExposure: topNeg.map((r) => `${r.symbol} EBITDA ${r.ebitdaImpactPct}%`).join(' · ') || '—',
      confidence: 'LOW — koefisien adalah asumsi sektor hipotesis, bukan beta terverifikasi per emiten.',
      invalidationConditions: ['Hedging/realized price berbeda dari benchmark', 'Struktur biaya/royalti berbeda dari asumsi sektor', 'Volume tidak merespons harga seperti diasumsikan'],
    },
    expectation: {
      mainFinding: input.waterfall.status === 'OK'
        ? `Indeks ekspektasi mencapai ${input.waterfall.revisedIndex} dari baseline 100 untuk ${sectorLabel}${biggestWaterfall ? `; kontribusi terbesar: ${biggestWaterfall.label} (${biggestWaterfall.contribution} poin)` : ''}.`
        : 'INSUFFICIENT DATA — rata-rata perubahan sektor tidak tersedia untuk menyusun dekomposisi.',
      mechanism: 'Informasi makro (IHSG), perubahan komoditas, FX, dan suku bunga (tidak tersedia) ditambahkan ke baseline; penyesuaian industri adalah residual aritmetika yang dinyatakan eksplisit.',
      affectedSectors: [sectorLabel],
      topExposedIssuers: [],
      positiveExposure: input.waterfall.components.filter((c) => (c.contribution ?? 0) > 0).map((c) => c.label).join(' · ') || '—',
      negativeExposure: input.waterfall.components.filter((c) => (c.contribution ?? 0) < 0).map((c) => c.label).join(' · ') || '—',
      confidence: 'LOW-MEDIUM — dekomposisi konstruksi dari perubahan terobservasi, bukan model ekspektasi pasar sesungguhnya.',
      invalidationConditions: ['Suku bunga tersedia dan berkontribusi material', 'Koefisien komoditas/FX sektor ternyata tidak berlaku per emiten'],
    },
    bottleneck: {
      mainFinding: central ? `Node paling sentral pada graf asumsi: ${central.label} (centrality ${central.centrality ?? '—'}).` : 'INSUFFICIENT DATA.',
      mechanism: 'Ketergantungan struktural (bahan baku/energi/impor/logistik/kapasitas/distribusi/demand) membatasi transmisi pertumbuhan ke sektor.',
      affectedSectors: [sectorLabel],
      topExposedIssuers: [],
      positiveExposure: input.bottleneck.nodes.slice(0, 2).map((n) => n.label).join(' · '),
      negativeExposure: input.bottleneck.nodes.slice(0, 2).map((n) => n.label).join(' · '),
      confidence: 'LOW — graf adalah asumsi struktural terdokumentasi, bukan pengukuran utilisasi aktual.',
      invalidationConditions: ['Data utilisasi/lead-time aktual membantah bobot asumsi', 'Kapasitas baru menggeser bottleneck'],
    },
    narrative: {
      mainFinding: topTheme && topTheme.mentions > 0
        ? `Tema paling aktif: ${topTheme.label} (${topTheme.mentions} penyebutan sejak ${topTheme.firstSeen ?? '—'}).`
        : 'INSUFFICIENT DATA — tidak ada berita terklaster pada jendela ini.',
      mechanism: 'Penyebutan berita per tema → kesamaan sumber & sektor yang disebut → respons harga snapshot emiten terkait (korelasi waktu, bukan kausalitas).',
      affectedSectors: topTheme?.sectors ?? [],
      topExposedIssuers: topTheme?.exposedIssuers.map((e) => e.symbol) ?? [],
      positiveExposure: topTheme?.avgPriceResponsePct != null ? `Rata-rata respons harga emiten terkait ${topTheme.avgPriceResponsePct}%` : '—',
      negativeExposure: 'Penyebutan negatif/regulasi dalam tema yang sama (lihat tabel tema).',
      confidence: 'LOW-MEDIUM — klaster heuristik kata kunci atas judul berita.',
      invalidationConditions: ['Penyebutan berhenti (persistensi berakhir)', 'Respons harga berbalik tanpa perubahan narasi'],
    },
  };
}
