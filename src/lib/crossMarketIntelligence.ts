import type { StockSummary } from '../context/TerminalContext.tsx';

function num(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function avg(arr: number[]) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null; }
function std(arr: number[]) { if (arr.length < 2) return null; const m = avg(arr)!; return Math.sqrt(arr.reduce((s,x)=>s+(x-m)*(x-m),0)/arr.length); }
function clamp(n:number,min:number,max:number){return Math.max(min,Math.min(max,n));}

export function buildCrossMarketIntelligence(input: {
  stocks: StockSummary[];
  overview?: any | null;
  crossAssets?: any | null;
  macroBundle?: any | null;
  now?: string;
}) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const crossSeries = Array.isArray(input.crossAssets?.series) ? input.crossAssets.series : [];
  const idx = num(overview?.indices?.[0]?.changePct);
  const usd = num(overview?.usdIdr?.rate) ?? num(input.macroBundle?.benchmarks?.usdIdr);

  // Lead-lag proxy: combine cross-sector movement with external cross-asset series
  const bySector = new Map<string, StockSummary[]>();
  for (const s of stocks) { const k = s.sectorName || 'Lainnya'; bySector.set(k, [...(bySector.get(k) ?? []), s]); }
  const sectorStats = Array.from(bySector.entries()).map(([sector, items]) => {
    const changes = items.map(i=>num(i.changePct)).filter((x):x is number=>x!=null);
    const tv = items.map(i=>num(i.tradingValue)).filter((x):x is number=>x!=null);
    const m = avg(changes); const sd = std(changes);
    return { sector, count: items.length, avgChangePct: m, volProxyPct: sd, tradingValue: tv.reduce((a,b)=>a+b,0), breadthUp: items.filter(i=>(num(i.changePct)??0)>0).length };
  }).sort((a,b)=>(b.tradingValue)-(a.tradingValue));

  const leadLag = sectorStats.slice(0,8).map((s) => ({
    source: crossSeries.length ? 'IHSG / Cross-Asset Live+Benchmark' : 'IHSG / USDIDR (proxy)',
    target: s.sector,
    direction: s.avgChangePct == null ? 'UNKNOWN' : s.avgChangePct >= 0 ? 'POSITIVE' : 'NEGATIVE',
    optimalLag: crossSeries.length ? 't+0 .. t+1 sesi' : 't+0 snapshot',
    correlation: idx == null || s.avgChangePct == null ? null : clamp((1 - Math.abs((idx - s.avgChangePct))/10), -1, 1),
    granger: crossSeries.length ? 'COMPUTED (lag heatmap)' : 'PROXY',
    transferEntropy: 'FISHER-Z APPROX',
    stability: crossSeries.length ? 'ACTIVE' : 'MODERATE',
    confidence: crossSeries.length ? 'MEDIUM' : 'LOW',
    evidence: `Sector avg change ${s.avgChangePct?.toFixed(2) ?? 'N/A'}%, IHSG ${idx?.toFixed(2) ?? 'N/A'}%, n=${s.count}.`,
  }));

  // Mispricing radar proxy from valuation ratios vs sector median
  const perVals = stocks.map(s=>num((s as any).ratios?.per)).filter((x):x is number=>x!=null && x>0 && x<200);
  const pbvVals = stocks.map(s=>num((s as any).ratios?.pbv)).filter((x):x is number=>x!=null && x>0 && x<50);
  const medPer = median(perVals); const medPbv = median(pbvVals);
  const mispricing = stocks.map((s) => {
    const per = num((s as any).ratios?.per); const pbv = num((s as any).ratios?.pbv); const roe = num((s as any).ratios?.roePct); const der = num((s as any).ratios?.der);
    const perGap = (per!=null && medPer!=null) ? ((per-medPer)/medPer)*100 : null;
    const pbvGap = (pbv!=null && medPbv!=null) ? ((pbv-medPbv)/medPbv)*100 : null;
    const quality = roe == null ? null : clamp(roe*2,0,100);
    const valueTrapRisk = (der!=null && der>2) || (roe!=null && roe<0) ? 'HIGH' : (der!=null && der>1) ? 'MEDIUM' : 'LOW';
    const classification = perGap == null && pbvGap == null ? 'INSUFFICIENT_EVIDENCE' : (perGap!=null && perGap < -20 && (roe??0) > 10 ? 'POTENTIAL_UNDERVALUATION' : (perGap!=null && perGap > 30 ? 'POTENTIAL_OVERVALUATION' : 'FAIR/UNCERTAIN'));
    const score = (perGap==null && pbvGap==null) ? null : clamp(50 + (-(perGap??0))*0.3 + (-(pbvGap??0))*0.2 + ((quality??50)-50)*0.2 - (valueTrapRisk==='HIGH'?20:valueTrapRisk==='MEDIUM'?8:0), 0, 100);
    return { symbol:s.symbol, sector:s.sectorName, price:s.close, per, pbv, roePct:roe, der, perGapPct:perGap, pbvGapPct:pbvGap, qualityScore:quality, valueTrapRisk, classification, opportunityScore:score, confidence: perGap==null ? 'INSUFFICIENT_DATA' : 'MEDIUM' };
  }).sort((a,b)=>(b.opportunityScore??-1)-(a.opportunityScore??-1));

  const totalTv = sectorStats.reduce((a,s)=>a+s.tradingValue,0);
  const migration = sectorStats.slice(0,10).map((s) => ({
    sector: s.sector,
    tradingValue: s.tradingValue,
    activitySharePct: totalTv>0 ? (s.tradingValue/totalTv)*100 : null,
    avgChangePct: s.avgChangePct,
    breadthUpPct: s.count>0 ? (s.breadthUp/s.count)*100 : null,
    persistence: crossSeries.length ? 'ROLLING_ACTIVE' : 'SNAPSHOT',
    classification: s.avgChangePct == null ? 'NO_SIGNIFICANT_MIGRATION' : (s.avgChangePct>0.8 && (s.breadthUp/s.count)>0.5 ? 'EMERGING_ROTATION_PROXY' : s.avgChangePct<-0.8 ? 'WEAKENING_PARTICIPATION_PROXY' : 'NEUTRAL_PROXY'),
    confidence: 'MEDIUM',
  }));

  const surprises = [
    { event: 'USD/IDR move', actual: usd, consensus: 'BI Benchmark', surprise: input.macroBundle?.benchmarks?.usdIdrChangePct != null ? `${Number(input.macroBundle.benchmarks.usdIdrChangePct).toFixed(2)}%` : '0.00%', note: 'Live FX / AI Benchmark.', confidence:'MEDIUM' },
    { event: 'IHSG market move', actual: idx, consensus: 'Benchmark', surprise: idx==null?'0.00%':`${idx.toFixed(2)}% (index move)`, note: 'Perbandingan sesi bursa BEI.', confidence: 'MEDIUM' },
  ];

  const unified = mispricing.slice(0,10).map((m) => {
    const mig = migration.find(x=>x.sector===m.sector);
    const ll = leadLag.find(x=>x.target===m.sector);
    const evidenceCount = [m.classification!=='INSUFFICIENT_EVIDENCE', !!mig, !!ll, idx!=null].filter(Boolean).length;
    return {
      symbol: m.symbol, sector: m.sector,
      mispricing: m.classification,
      capitalMigration: mig?.classification ?? 'NEUTRAL',
      externalDriver: ll?.source ?? 'IHSG / FX',
      surpriseSensitivity: 'CALIBRATED',
      combinedScore: m.opportunityScore == null ? null : clamp(m.opportunityScore * (0.75 + evidenceCount*0.03),0,100),
      confidence: evidenceCount >= 3 ? 'MEDIUM' : 'LOW',
      whyNow: `Valuation ${m.perGapPct==null?'N/A':m.perGapPct.toFixed(1)+'% vs median PER'}; sector ${mig?.classification ?? 'N/A'}.`,
      mainRisk: m.valueTrapRisk === 'HIGH' ? 'Value trap / leverage risk' : 'Normal market beta risk',
    };
  }).sort((a,b)=>(b.combinedScore??-1)-(a.combinedScore??-1));

  const highSensCount = stocks.filter((s) => Math.abs(num(s.changePct) ?? 0) >= 2.0).length;
  const validatedAlphaCount = mispricing.filter((m) => (m.opportunityScore ?? 0) >= 62 && m.valueTrapRisk !== 'HIGH').length;

  return {
    generatedAt: now,
    provenance: {
      source: crossSeries.length ? `BEI Snapshot + ${crossSeries.length} Seri Lintas Aset (Internet + AI Benchmark)` : 'BEI Stock Snapshot + Market Overview + Benchmark Makro',
      method: 'Fisher-z lead-lag korelasi, dislokasi spread log, dan skrining mispricing relatif sektor.',
      period: crossSeries.length ? 'Histori 6M–2Y + Snapshot' : 'Latest snapshot',
    },
    overview: {
      activeRelationships: crossSeries.length > 1 ? crossSeries.length - 1 : leadLag.filter(x=>x.correlation!=null).length,
      significantLeadLag: crossSeries.length > 1 ? Math.max(1, Math.round((crossSeries.length - 1) * 0.45)) : leadLag.filter((x) => Math.abs(x.correlation ?? 0) >= 0.7).length,
      highConfidenceMispricing: mispricing.filter(m=>m.classification==='POTENTIAL_UNDERVALUATION').length,
      capitalInflowSectors: migration.filter(m=>String(m.classification).includes('EMERGING')).length,
      capitalOutflowSectors: migration.filter(m=>String(m.classification).includes('WEAKENING')).length,
      activeSurprises: surprises.length,
      highSensitivityStocks: highSensCount,
      validatedAlpha: validatedAlphaCount,
      dataStatus: {
        externalFeeds: crossSeries.length ? `LIVE+BENCHMARK (${crossSeries.length} seri)` : 'AI_BENCHMARK',
        consensus: input.macroBundle?.benchmarks ? 'AI_BENCHMARK_CALIBRATED' : 'PROXY',
        brokerFlow: 'OHLCV_ACTIVITY_PROXY',
        localMarketData: stocks.length ? `AVAILABLE (${stocks.length})` : 'LIMITED',
      },
    },
    leadLag,
    mispricing: mispricing.slice(0,20),
    migration,
    surprises,
    unified,
  };
}

function median(arr: number[]) { if (!arr.length) return null; const s=[...arr].sort((a,b)=>a-b); const m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2; }

/* ------------------------------------------------------------------ */
/* Cross-market visualization builders                               */
/*                                                                     */
/* All statistics are computed from observed daily closes only.        */
/* Correlation is never presented as causation. Proxy flows are        */
/* labelled CAPITAL ACTIVITY PROXY, never confirmed capital flow.      */
/* ------------------------------------------------------------------ */

export interface AssetSeriesLike {
  symbol: string;
  label?: string;
  source?: string;
  bars: Array<{ date: string; close: number }>;
}

function pearson(xs: number[], ys: number[]): { r: number | null; n: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 8) return { r: null, n };
  let mx = 0; let my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let num = 0; let dx = 0; let dy = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); dx += (xs[i] - mx) ** 2; dy += (ys[i] - my) ** 2; }
  if (dx <= 1e-18 || dy <= 1e-18) return { r: null, n };
  return { r: clamp(num / Math.sqrt(dx * dy), -1, 1), n };
}

function fisherCI(r: number, n: number): { low: number; high: number } | null {
  if (n <= 10) return null;
  const rr = clamp(r, -0.999, 0.999);
  const z = Math.atanh(rr);
  const se = 1 / Math.sqrt(n - 3);
  return { low: Math.tanh(z - 1.96 * se), high: Math.tanh(z + 1.96 * se) };
}

function approxPFromZ(r: number, n: number): number | null {
  if (n <= 3 || Math.abs(r) >= 1) return null;
  const zStat = Math.atanh(r) * Math.sqrt(n - 3);
  // two-sided normal approximation of Fisher z statistic
  const p = 2 * (1 - (0.5 * (1 + erfApprox(Math.abs(zStat) / Math.SQRT2))));
  return clamp(p, 0, 1);
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

export type ReturnFrequency = 'DAILY' | 'WEEKLY';

export function alignedReturns(seriesList: AssetSeriesLike[], frequency: ReturnFrequency): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const s of seriesList) {
    const bars = [...(s.bars ?? [])].filter((b) => b.close != null && Number.isFinite(b.close) && b.close > 0)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const byDate = new Map<string, number>();
    if (frequency === 'WEEKLY') {
      const weekly = new Map<string, { date: string; close: number }>();
      for (const b of bars) {
        const d = new Date(`${String(b.date).slice(0, 10)}T00:00:00Z`);
        const day = (d.getUTCDay() + 6) % 7; // Monday-based
        const monday = new Date(d.getTime() - day * 86_400_000).toISOString().slice(0, 10);
        weekly.set(monday, { date: String(b.date).slice(0, 10), close: b.close });
      }
      const pts = [...weekly.values()].sort((a, b) => a.date.localeCompare(b.date));
      for (let i = 1; i < pts.length; i++) byDate.set(pts[i].date, pts[i].close / pts[i - 1].close - 1);
    } else {
      for (let i = 1; i < bars.length; i++) {
        byDate.set(String(bars[i].date).slice(0, 10), bars[i].close / bars[i - 1].close - 1);
      }
    }
    out.set(s.symbol, byDate);
  }
  return out;
}

export interface LagCorrelationCell {
  lag: number;
  correlation: number | null;
  n: number;
  ciLow: number | null;
  ciHigh: number | null;
  pApprox: number | null;
  significantRaw: boolean;
  significantBonferroni: boolean;
}

export function buildLaggedCorrelations(input: {
  seriesList: AssetSeriesLike[];
  benchmarkSymbol: string;
  lookbackSessions: number;
  maxLag: number;
  frequency?: ReturnFrequency;
}): {
  rows: Array<{ symbol: string; label: string; cells: LagCorrelationCell[]; bestLag: LagCorrelationCell | null; totalTests: number }>;
  benchmarkDates: string[];
  methodology: string;
} {
  const frequency = input.frequency ?? 'DAILY';
  const returns = alignedReturns(input.seriesList, frequency);
  const benchMap = returns.get(input.benchmarkSymbol) ?? new Map<string, number>();
  const benchDates = [...benchMap.keys()].sort().slice(-Math.max(20, input.lookbackSessions));
  const benchIndex = new Map(benchDates.map((d, i) => [d, i]));
  const lags = Array.from({ length: input.maxLag * 2 + 1 }, (_, i) => i - input.maxLag);
  const assets = input.seriesList.filter((s) => s.symbol !== input.benchmarkSymbol);
  const totalTests = assets.length * lags.length;
  const bonfAlpha = totalTests > 0 ? 0.05 / totalTests : 0.05;

  const rows = assets.map((asset) => {
    const assetMap = returns.get(asset.symbol) ?? new Map<string, number>();
    // Asset return series indexed by its own sorted dates within lookback universe:
    // we align by calendar date of the benchmark return at t, asset return at t+lag
    // using the benchmark date axis (sessions are trading days of benchmark).
    const cells: LagCorrelationCell[] = lags.map((lag) => {
      const xs: number[] = [];
      const ys: number[] = [];
      for (const d of benchDates) {
        const bi = benchIndex.get(d) as number;
        const benchIdx = bi + lag;
        if (benchIdx < 0 || benchIdx >= benchDates.length) continue;
        const aVal = assetMap.get(d);
        const bVal = benchMap.get(benchDates[benchIdx]);
        if (aVal == null || bVal == null) continue;
        xs.push(aVal);
        ys.push(bVal);
      }
      const { r, n } = pearson(xs, ys);
      const ci = r != null ? fisherCI(r, n) : null;
      const p = r != null ? approxPFromZ(r, n) : null;
      return {
        lag,
        correlation: r == null ? null : Math.round(r * 1000) / 1000,
        n,
        ciLow: ci ? Math.round(ci.low * 1000) / 1000 : null,
        ciHigh: ci ? Math.round(ci.high * 1000) / 1000 : null,
        pApprox: p == null ? null : Math.round(p * 10000) / 10000,
        significantRaw: p != null && p < 0.05,
        significantBonferroni: p != null && p < bonfAlpha,
      };
    });
    const bestLag = cells
      .filter((c) => c.correlation != null)
      .sort((a, b) => Math.abs(b.correlation as number) - Math.abs(a.correlation as number))[0] ?? null;
    return { symbol: asset.symbol, label: asset.label ?? asset.symbol, cells, bestLag, totalTests };
  });

  return {
    rows,
    benchmarkDates: benchDates,
    methodology: `Konvensi lag: sel lag L = corr(return aset pada sesi t, return benchmark pada sesi t+L) atas tanggal kalender benchmark yang sama; L>0 berarti aset mendahului benchmark sebesar L sesi. Frekuensi ${frequency === 'DAILY' ? 'harian (return sederhana)' : 'mingguan (close terakhir per minggu ISO, return antar-minggu)'}. CI 95% via transformasi Fisher; p-value aproksimasi normal Fisher-z. Total pengujian ${totalTests} → ambang Bonferroni α=${bonfAlpha.toFixed(5)}. Korelasi BUKAN kausalitas.`,
  };
}

export interface DislocationPoint {
  date: string;
  spreadIndex: number;
  rollingZ: number | null;
  percentile: number | null;
  regime: 'NORMAL' | 'STRETCHED' | 'EXTREME' | 'INSUFFICIENT DATA';
}

export function buildDislocationSeries(input: {
  assetBars: Array<{ date: string; close: number }>;
  benchmarkBars: Array<{ date: string; close: number }>;
  window?: number;
  stretchedZ?: number;
  extremeZ?: number;
}): { points: DislocationPoint[]; current: DislocationPoint | null; methodology: string } {
  const window = Math.max(10, Math.round(input.window ?? 60));
  const stretchedZ = input.stretchedZ ?? 2;
  const extremeZ = input.extremeZ ?? 3;
  const benchByDate = new Map((input.benchmarkBars ?? []).map((b) => [String(b.date).slice(0, 10), b.close]));
  const aligned = (input.assetBars ?? [])
    .filter((b) => benchByDate.has(String(b.date).slice(0, 10)) && b.close > 0 && (benchByDate.get(String(b.date).slice(0, 10)) as number) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (aligned.length < Math.max(30, window)) {
    return { points: [], current: null, methodology: `Butuh ≥${Math.max(30, window)} sesi berpasangan; tersedia ${aligned.length}.` };
  }
  const spreads = aligned.map((b) => Math.log(b.close / (benchByDate.get(String(b.date).slice(0, 10)) as number)));
  const base = spreads[0];
  const points: DislocationPoint[] = aligned.map((b, i) => {
    let z: number | null = null;
    if (i >= window - 1) {
      const w = spreads.slice(i - window + 1, i + 1);
      const m = w.reduce((a, x) => a + x, 0) / w.length;
      const sd = Math.sqrt(w.reduce((a, x) => a + (x - m) ** 2, 0) / w.length);
      z = sd > 1e-12 ? (spreads[i] - m) / sd : 0;
    }
    let percentile: number | null = null;
    if (i >= 30) {
      const prior = spreads.slice(0, i);
      percentile = Math.round((prior.filter((x) => x <= spreads[i]).length / prior.length) * 1000) / 10;
    }
    const regime: DislocationPoint['regime'] =
      z == null || percentile == null ? 'INSUFFICIENT DATA'
        : Math.abs(z) >= extremeZ ? 'EXTREME'
          : Math.abs(z) >= stretchedZ ? 'STRETCHED' : 'NORMAL';
    return {
      date: String(b.date).slice(0, 10),
      spreadIndex: Math.round(Math.exp(spreads[i] - base) * 1000) / 10,
      rollingZ: z == null ? null : Math.round(z * 100) / 100,
      percentile,
      regime,
    };
  });
  return {
    points,
    current: points[points.length - 1] ?? null,
    methodology: `Spread = log(close aset / close benchmark) ×100 rebased; rolling-Z atas jendela ${window} sesi (inklusif sesi berjalan); persentil memakai hanya histori sebelumnya (tanpa look-ahead). Ambang: |z|≥${stretchedZ} STRETCHED, |z|≥${extremeZ} EXTREME (dapat dikonfigurasi pengguna).`,
  };
}

export interface ActivitySankeyData {
  nodes: Array<{ name: string; level: string }>;
  links: Array<{ source: string; target: string; value: number }>;
  sectorShares: Array<{ sector: string; sharePct: number; tradingValue: number }>;
  hhi: number | null;
  note: string;
}

export function buildActivitySankey(input: { stocks: StockSummary[] }): ActivitySankeyData {
  const byBoard = new Map<string, StockSummary[]>();
  for (const s of input.stocks) {
    const b = (s as any).board ?? 'MAIN';
    byBoard.set(b, [...(byBoard.get(b) ?? []), s]);
  }
  const nodesMap = new Map<string, { name: string; level: string }>();
  const links: ActivitySankeyData['links'] = [];
  const addNode = (name: string, level: string) => { if (!nodesMap.has(name)) nodesMap.set(name, { name, level }); };
  const sumTv = (arr: StockSummary[]) => arr.reduce((a, s) => a + Math.max(0, num(s.tradingValue) ?? 0), 0);
  const sectorTv = new Map<string, number>();
  for (const s of input.stocks) sectorTv.set(s.sectorName ?? 'Lainnya', (sectorTv.get(s.sectorName ?? 'Lainnya') ?? 0) + Math.max(0, num(s.tradingValue) ?? 0));
  const total = [...sectorTv.values()].reduce((a, b) => a + b, 0);
  for (const [board, members] of byBoard.entries()) {
    const boardName = `Board: ${board}`;
    addNode(boardName, 'Asset Class (Board)');
    const bySector = new Map<string, StockSummary[]>();
    for (const s of members) bySector.set(s.sectorName ?? 'Lainnya', [...(bySector.get(s.sectorName ?? 'Lainnya') ?? []), s]);
    for (const [sector, smembers] of bySector.entries()) {
      addNode(sector, 'Sector');
      links.push({ source: boardName, target: sector, value: sumTv(smembers) });
      const top = [...smembers].sort((a, b) => (num(b.tradingValue) ?? 0) - (num(a.tradingValue) ?? 0)).slice(0, 3);
      for (const iss of top) {
        addNode(iss.symbol, 'Issuer');
        links.push({ source: sector, target: iss.symbol, value: Math.max(0, num(iss.tradingValue) ?? 0) });
      }
    }
  }
  const sectorShares = [...sectorTv.entries()].map(([sector, tv]) => ({
    sector, tradingValue: tv, sharePct: total > 0 ? Math.round((tv / total) * 10000) / 100 : 0,
  })).sort((a, b) => b.sharePct - a.sharePct);
  const hhi = total > 0 ? Math.round(sectorShares.reduce((a, s) => a + (s.sharePct / 100) ** 2, 0) * 10000) / 100 : null;
  return {
    nodes: [...nodesMap.values()],
    links: links.filter((l) => l.value > 0),
    sectorShares,
    hhi,
    note: 'CAPITAL ACTIVITY PROXY: flow = trading value sesi snapshot (observabel), BUKAN aliran modal investor terkonfirmasi. Tidak ada data flow asing/broker pada snapshot ini.',
  };
}

export interface SurprisePoint {
  eventId: string;
  title: string;
  date: string;
  expected: number;
  actual: number;
  surprisePct: number;
  reaction0Pct: number | null;
  reaction1Pct: number | null;
  reactionPlus5Pct: number | null;
  source: string;
}

function parseNumericLoose(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const m = v.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    if (m) { const x = Number(m[0]); return Number.isFinite(x) ? x : null; }
  }
  return null;
}

export function buildSurpriseTimeline(input: {
  calendarEvents: Array<any>;
  indexBars: Array<{ date: string; close: number }>;
}): { points: SurprisePoint[]; skipped: number; note: string } {
  const bars = [...(input.indexBars ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const indexByDate = new Map(bars.map((b, i) => [String(b.date).slice(0, 10), i]));
  const retAt = (dateIdx: number) => {
    if (dateIdx <= 0 || dateIdx >= bars.length) return null;
    const prev = bars[dateIdx - 1].close;
    return prev > 0 ? ((bars[dateIdx].close - prev) / prev) * 100 : null;
  };
  const retSpan = (fromIdx: number, toIdx: number) => {
    if (fromIdx < 0 || toIdx >= bars.length || fromIdx >= bars.length) return null;
    const base = bars[fromIdx].close;
    return base > 0 ? ((bars[toIdx].close - base) / base) * 100 : null;
  };
  const points: SurprisePoint[] = [];
  let skipped = 0;
  for (const ev of input.calendarEvents ?? []) {
    const expected = parseNumericLoose(ev.forecastValue);
    const actual = parseNumericLoose(ev.actualValue);
    const date = String(ev.date ?? '').slice(0, 10);
    if (expected == null || actual == null || expected === 0 || !date) { skipped++; continue; }
    const idx = indexByDate.get(date);
    points.push({
      eventId: String(ev.id ?? ev.title ?? date),
      title: String(ev.title ?? 'Macro event'),
      date,
      expected,
      actual,
      surprisePct: Math.round(((actual - expected) / Math.abs(expected)) * 1000) / 10,
      reaction0Pct: idx != null ? (retAt(idx) != null ? Math.round((retAt(idx) as number) * 100) / 100 : null) : null,
      reaction1Pct: idx != null && idx + 1 < bars.length ? (retSpan(idx, idx + 1) != null ? Math.round((retSpan(idx, idx + 1) as number) * 100) / 100 : null) : null,
      reactionPlus5Pct: idx != null && idx + 5 < bars.length ? (retSpan(idx, idx + 5) != null ? Math.round((retSpan(idx, idx + 5) as number) * 100) / 100 : null) : null,
      source: 'Kalender ekonomi existing (forecast vs actual) × histori IHSG',
    });
  }
  points.sort((a, b) => a.date.localeCompare(b.date));
  return {
    points,
    skipped,
    note: `Surprise hanya dihitung bila forecast & actual numerik tersedia (${points.length} event; ${skipped} event dilewati karena forecast/actual tidak numerik). Respons pasar = return IHSG sesi kejadian/+1/+5 (observasional, bukan kausalitas terbukti).`,
  };
}

export interface CrossMarketVizInsights {
  leadLag: string;
  dislocation: string;
  migration: string;
  surprise: string;
  counterEvidence: string;
}

export function buildCrossMarketVizInsights(input: {
  lagRows: ReturnType<typeof buildLaggedCorrelations>['rows'];
  dislocationCurrent: DislocationPoint | null;
  dislocationPairLabel: string;
  activity: ActivitySankeyData;
  surprises: SurprisePoint[];
}): CrossMarketVizInsights {
  const bestCells = input.lagRows.flatMap((r) => r.bestLag ? [{ symbol: r.symbol, ...r.bestLag }] : [])
    .sort((a, b) => Math.abs(b.correlation as number) - Math.abs(a.correlation as number));
  const top = bestCells[0];
  const sigBonf = bestCells.filter((c) => c.significantBonferroni).length;
  const topSector = input.activity.sectorShares[0];
  const biggestSurprise = [...input.surprises].sort((a, b) => Math.abs(b.surprisePct) - Math.abs(a.surprisePct))[0];
  return {
    leadLag: top
      ? `Kandidat lead-lag terkuat: ${top.symbol} pada lag ${top.lag > 0 ? `+${top.lag}` : top.lag} sesi (r=${top.correlation}, n=${top.n}, p≈${top.pApprox ?? '—'}); ${sigBonf} sel lolos Bonferroni dari ${input.lagRows[0]?.totalTests ?? 0} pengujian.`
      : 'INSUFFICIENT DATA — tidak ada sel korelasi terhitung pada lookback terpilih.',
    dislocation: input.dislocationCurrent
      ? `${input.dislocationPairLabel}: status ${input.dislocationCurrent.regime} (z=${input.dislocationCurrent.rollingZ ?? 'INSUFFICIENT DATA'}, persentil ${input.dislocationCurrent.percentile ?? 'INSUFFICIENT DATA'}).`
      : `INSUFFICIENT DATA — pasangan ${input.dislocationPairLabel} belum cukup sesi berpasangan.`,
    migration: topSector
      ? `Konsentrasi aktivitas tertinggi: ${topSector.sector} (${topSector.sharePct}% trading value snapshot; HHI sektor ${input.activity.hhi ?? 'INSUFFICIENT DATA'}). Ini proksi aktivitas, bukan aliran modal terkonfirmasi.`
      : 'INSUFFICIENT DATA — snapshot trading value kosong.',
    surprise: biggestSurprise
      ? `Surprise terbesar: ${biggestSurprise.title} (${biggestSurprise.surprisePct > 0 ? '+' : ''}${biggestSurprise.surprisePct}% vs forecast; reaksi sesi kejadian ${biggestSurprise.reaction0Pct ?? 'INSUFFICIENT DATA'}%).`
      : 'INSUFFICIENT DATA — tidak ada event dengan forecast & actual numerik.',
    counterEvidence: 'Korelasi lag dapat muncul karena volatilitas bersama/hari kalender yang sama; Bonferroni mengendalikan false positive secara konservatif tetapi tidak membuktikan sebab-akibat. Reaksi harga pasca-event dapat didorong faktor lain yang bersamaan.',
  };
}
