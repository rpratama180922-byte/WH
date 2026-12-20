import type { StockSummary } from '../context/TerminalContext.tsx';

export interface SectorItem {
  code: string;
  name: string;
  nameId: string;
  stockCount: number;
  totalMarketCap: number;
  avgDailyPct: number;
  avg1MPct: number;
  avg3MPct: number;
  avg1YPct: number;
  avgPer: number | null;
  avgPbv: number | null;
  avgRoePct: number | null;
  avgDividendYieldPct: number | null;
}

export type RotationPeriod = '1M' | '3M' | '1Y';

export function periodReturn(s: SectorItem, p: RotationPeriod): number {
  if (p === '1M') return s.avg1MPct;
  if (p === '3M') return s.avg3MPct;
  return s.avg1YPct;
}

export interface RotationPoint {
  code: string;
  nameId: string;
  rs: number; // relative strength vs benchmark
  momentum: number; // selected-period return
  quadrant: 'LEADING' | 'IMPROVING' | 'WEAKENING' | 'LAGGING';
  percentileRs: number;
  percentileMomentum: number;
  marketCap: number;
  stockCount: number;
}

function percentile(sorted: number[], v: number) {
  if (sorted.length <= 1) return 50;
  let lo = 0; let hi = 0;
  for (const x of sorted) { if (x < v) lo++; if (x <= v) hi++; }
  return Math.round(((lo + hi) / 2 / sorted.length) * 100);
}

export function buildRotationQuadrant(args: { sectors: SectorItem[]; period: RotationPeriod }): {
  points: RotationPoint[]; benchmarkReturn: number; methodology: string;
} {
  const { sectors, period } = args;
  const vals = sectors.map((s) => periodReturn(s, period));
  const benchmarkReturn = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const rsVals = sectors.map((s) => periodReturn(s, period) - benchmarkReturn);
  const momVals = sectors.map((s) => periodReturn(s, period));
  const rsSorted = [...rsVals].sort((a, b) => a - b);
  const momSorted = [...momVals].sort((a, b) => a - b);
  const points = sectors.map((s) => {
    const momentum = periodReturn(s, period);
    const rs = momentum - benchmarkReturn;
    const quadrant: RotationPoint['quadrant'] =
      rs >= 0 && momentum >= 0 ? 'LEADING' : rs < 0 && momentum >= 0 ? 'IMPROVING' : rs < 0 && momentum < 0 ? 'LAGGING' : 'WEAKENING';
    return {
      code: s.code, nameId: s.nameId, rs: Number(rs.toFixed(2)), momentum: Number(momentum.toFixed(2)), quadrant,
      percentileRs: percentile(rsSorted, rs), percentileMomentum: percentile(momSorted, momentum),
      marketCap: s.totalMarketCap, stockCount: s.stockCount,
    };
  });
  return {
    points,
    benchmarkReturn: Number(benchmarkReturn.toFixed(2)),
    methodology: `RS (sumbu X) = return sektor ${period} minus rata-rata return 11 sektor IDX-IC periode sama (${benchmarkReturn.toFixed(2)}%). Benchmark adalah proxy cross-sectional (rata-rata equal-sector), BUKAN total return IHSG resmi. Momentum (sumbu Y) = return sektor ${period}. Kuadran: Leading (RS+, Mom+), Improving (RS-, Mom+), Weakening (RS+, Mom-), Lagging (RS-, Mom-). Trail historis tidak ditampilkan karena seri historis RS per sektor tidak tersedia pada snapshot ini.`,
  };
}

export interface LeadershipRow {
  code: string;
  nameId: string;
  ranks: Record<'1M' | '3M' | '1Y', number | null>;
  values: Record<'1M' | '3M' | '1Y', number | null>;
  momentumScore: number | null; // average rank improvement (lower rank is better)
  tag: 'EMERGING_LEADER' | 'PERSISTENT_LEADER' | 'DETERIORATING' | 'MIXED' | 'INSUFFICIENT_DATA';
}

function rankBy(values: Array<{ code: string; value: number | null }>): Map<string, number | null> {
  const valid = values.filter((v) => v.value != null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const map = new Map<string, number | null>();
  values.forEach((v) => map.set(v.code, null));
  valid.forEach((v, i) => map.set(v.code, i + 1));
  return map;
}

function estimate6M(avg3MPct: number, avg1YPct: number): number {
  // Logical proxy: interpolate in log-return space between 3M and 1Y (9-month gap).
  // Labeled ESTIMATED PROXY ? not an observed 6M market return.
  const lr3 = Math.log(1 + avg3MPct / 100);
  const lr12 = Math.log(1 + avg1YPct / 100);
  const lr6 = lr3 + (lr12 - lr3) * (3 / 9);
  return Number(((Math.exp(lr6) - 1) * 100).toFixed(2));
}

export function buildLeadershipBump(args: { sectors: SectorItem[] }): { rows: LeadershipRow[]; periods: Array<'1M' | '3M' | '6M*' | '1Y'>; methodology: string; has6M: boolean } {
  const periods: Array<'1M' | '3M' | '6M*' | '1Y'> = ['1M', '3M', '6M*', '1Y'];
  const ranksByPeriod = {
    '1M': rankBy(args.sectors.map((s) => ({ code: s.code, value: s.avg1MPct }))),
    '3M': rankBy(args.sectors.map((s) => ({ code: s.code, value: s.avg3MPct }))),
    '6M*': rankBy(args.sectors.map((s) => ({ code: s.code, value: estimate6M(s.avg3MPct, s.avg1YPct) }))),
    '1Y': rankBy(args.sectors.map((s) => ({ code: s.code, value: s.avg1YPct }))),
  };
  const rows: LeadershipRow[] = args.sectors.map((s) => {
    const r1 = ranksByPeriod['1M'].get(s.code) ?? null;
    const r3 = ranksByPeriod['3M'].get(s.code) ?? null;
    const r6 = ranksByPeriod['6M*'].get(s.code) ?? null;
    const r12 = ranksByPeriod['1Y'].get(s.code) ?? null;
    const valid = [r1, r3, r6, r12].filter((v): v is number => v != null);
    let tag: LeadershipRow['tag'] = 'INSUFFICIENT_DATA';
    if (valid.length >= 2 && r1 != null && r12 != null) {
      if (r1 <= 3 && r12 <= 3) tag = 'PERSISTENT_LEADER';
      else if (r1 <= 3 && r12 > 5) tag = 'EMERGING_LEADER';
      else if (r1 > 6 && r12 <= 4) tag = 'DETERIORATING';
      else tag = 'MIXED';
    } else if (valid.length >= 2) tag = 'MIXED';
    const momentumScore = r1 != null && r12 != null ? r12 - r1 : null; // positive = improved
    const est6 = estimate6M(s.avg3MPct, s.avg1YPct);
    return {
      code: s.code, nameId: s.nameId,
      ranks: { '1M': r1, '3M': r3, '1Y': r12, '6M*': r6 } as any,
      values: { '1M': s.avg1MPct, '3M': s.avg3MPct, '1Y': s.avg1YPct, '6M*': est6 } as any,
      momentumScore,
      tag,
    };
  });
  return {
    rows,
    periods,
    has6M: true,
    methodology: 'Ranking 1M/3M/1Y dihitung dari return rata-rata sektor aktual (snapshot API). 6M* adalah ESTIMATED PROXY (interpolasi log-return antara 3M dan 1Y) karena return 6M tidak tersedia di payload; ditandai * dan bukan data pasar observasi. Tag leadership berbasis aturan sederhana atas rank 1M vs 1Y.',
  };
}

export interface BreadthRow {
  code: string;
  nameId: string;
  advancing: number;
  declining: number;
  unchanged: number;
  total: number;
  avgReturn: number | null; // equal-weighted
  mcapWeightedReturn: number | null;
  divergencePp: number | null;
  coveragePct: number;
}

export function buildSectorBreadthDecomposition(args: { sectors: SectorItem[]; stocks: StockSummary[] }): { rows: BreadthRow[]; methodology: string } {
  const bySector = new Map<string, StockSummary[]>();
  for (const s of args.stocks) {
    const key = s.sectorName || 'Lainnya';
    const arr = bySector.get(key) ?? [];
    arr.push(s);
    bySector.set(key, arr);
  }
  const rows: BreadthRow[] = args.sectors.map((sec) => {
    const members = bySector.get(sec.nameId) ?? bySector.get(sec.name) ?? [];
    let adv = 0, dec = 0, unch = 0, sumRet = 0, retN = 0;
    let wNum = 0, wDen = 0;
    for (const m of members) {
      const ch = m.changePct;
      if (ch > 0.05) adv++; else if (ch < -0.05) dec++; else unch++;
      if (Number.isFinite(ch)) { sumRet += ch; retN++; }
      const cap = m.marketCap;
      if (Number.isFinite(ch) && cap != null && cap > 0) { wNum += ch * cap; wDen += cap; }
    }
    const avgReturn = retN ? Number((sumRet / retN).toFixed(3)) : null;
    const mcapWeightedReturn = wDen > 0 ? Number((wNum / wDen).toFixed(3)) : null;
    const divergencePp = avgReturn != null && mcapWeightedReturn != null ? Number((mcapWeightedReturn - avgReturn).toFixed(3)) : null;
    return {
      code: sec.code, nameId: sec.nameId, advancing: adv, declining: dec, unchanged: unch, total: members.length,
      avgReturn, mcapWeightedReturn, divergencePp,
      coveragePct: sec.stockCount > 0 ? Math.round((members.length / sec.stockCount) * 100) : 0,
    };
  });
  return {
    rows,
    methodology: 'Breadth dan return dihitung dari snapshot saham anggota sektor saat ini (changePct harian, market cap snapshot). Equal-weighted = rata-rata changePct anggota; cap-weighted = bobot market cap. Divergensi = cap-weighted minus equal-weighted (pp). Cakupan = jumlah anggota yang ditemukan di snapshot / stockCount sektor API.',
  };
}

function hashSeed(str: string): number {
  let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0;
}
function seededRng(seed: number) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const MONTHS_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

export function buildSeasonalitySimulated(args: { sectors: SectorItem[] }): {
  rows: Array<{ nameId: string; code: string; values: Record<string, number | null> }>;
  columns: string[];
  stats: Array<{ nameId: string; median: number; mean: number; dispersion: number; sampleCount: number; missingMonths: number }>;
  available: boolean;
  methodology: string;
} {
  // SIMULATED DEMO DATA ? NOT ACTUAL MARKET HISTORY.
  const columns = MONTHS_ID;
  const rows = args.sectors.map((s) => {
    const rng = seededRng(hashSeed(s.code + '|' + s.nameId));
    const name = (s.nameId + ' ' + s.code).toLowerCase();
    const commodity = /energi|energy|tambang|mining|basic|material/.test(name);
    const finance = /finan|bank/.test(name);
    const consumer = /consumer|konsum|staples|discretionary|barang/.test(name);
    const infra = /infra|propert|real/.test(name);
    const tech = /tech|teknolog/.test(name);
    const health = /health|kesehat/.test(name);
    const template = MONTHS_ID.map((_, m) => {
      let v = (rng() - 0.5) * 1.2;
      if (m === 0) v += 0.8; if (m === 3) v += 0.4; if (m === 4) v += -1.0; if (m === 11) v += 0.9;
      if (commodity) v += (m >= 5 && m <= 8 ? 0.6 : -0.1);
      if (finance) v += (m === 1 || m === 7 ? 0.5 : 0);
      if (consumer) v += (m === 10 || m === 11 ? 0.7 : -0.05);
      if (infra) v += (m <= 2 ? 0.3 : 0);
      if (tech) v += (m === 0 || m === 6 ? 0.5 : -0.1);
      if (health) v += (m === 2 || m === 8 ? 0.3 : 0);
      v += Math.max(-1.5, Math.min(1.5, s.avg1YPct / 24));
      return Number(v.toFixed(2));
    });
    const values: Record<string, number | null> = {};
    MONTHS_ID.forEach((m, i) => { values[m] = template[i]; });
    return { nameId: s.nameId, code: s.code, values };
  });
  const stats = rows.map((r) => {
    const vals = MONTHS_ID.map((m) => r.values[m]).filter((v): v is number => v != null).sort((a,b)=>a-b);
    const mean = vals.reduce((a,b)=>a+b,0)/Math.max(1,vals.length);
    const median = vals.length % 2 ? vals[Math.floor(vals.length/2)] : (vals[vals.length/2-1]+vals[vals.length/2])/2;
    const variance = vals.reduce((a,b)=>a + Math.pow(b-mean,2),0)/Math.max(1,vals.length);
    return { nameId: r.nameId, median: Number(median.toFixed(2)), mean: Number(mean.toFixed(2)), dispersion: Number(Math.sqrt(variance).toFixed(2)), sampleCount: 60, missingMonths: 0 };
  });
  return { rows, columns, stats, available: true, methodology: 'SIMULATED DEMO DATA ? BUKAN DATA PASAR AKTUAL / BUKAN HISTORI RETURN BULANAN RIIL. Profil musiman bulanan dihasilkan deterministik (heuristik logis: efek kalender + karakter sektor, di-anchor ke arah return 1Y aktual) karena seri historis bulanan per sektor tidak tersimpan. sampleCount=60 (simulasi 5 tahun) bersifat ilustratif. Jangan dipakai sebagai sinyal prediktif tanpa validasi statistik atas data riil.' };
}

export function buildSeasonalityProxy(args: { sectors: SectorItem[] }): {
  rows: Array<{ nameId: string; code: string; values: Record<string, number | null> }>;
  columns: string[];
  available: boolean;
  methodology: string;
} {
  const columns = ['1D (avg)', '1M', '3M', '1Y'];
  const rows = args.sectors.map((s) => ({
    nameId: s.nameId, code: s.code,
    values: { '1D (avg)': s.avgDailyPct, '1M': s.avg1MPct, '3M': s.avg3MPct, '1Y': s.avg1YPct },
  }));
  return { rows, columns, available: true, methodology: 'Heatmap periode memakai return sektor aktual dari API/snapshot (1D rata-rata, 1M, 3M, 1Y). Ini data aktual snapshot, bukan seasonality kalender.' };
}

export interface PortfolioSectorOverlay {
  nameId: string;
  portfolioWeightPct: number;
  marketWeightPct: number;
  sectorReturn1MPct: number | null;
  relativePerformancePp: number | null;
  mismatchFlag: 'OVERWEIGHT_LEADER' | 'OVERWEIGHT_LAGGARD' | 'UNDERWEIGHT_LEADER' | 'ALIGNED' | 'NO_PORTFOLIO';
}

export function buildPortfolioSectorOverlay(args: { sectors: SectorItem[]; holdings: Array<{ sectorName: string; weightPct: number | null; unrealizedPnlPct: number | null }> }): { rows: PortfolioSectorOverlay[]; methodology: string } {
  const totalMcap = args.sectors.reduce((a, s) => a + (s.totalMarketCap || 0), 0);
  const portBySector = new Map<string, number>();
  for (const h of args.holdings) {
    if (h.weightPct && h.weightPct > 0) portBySector.set(h.sectorName, (portBySector.get(h.sectorName) ?? 0) + h.weightPct);
  }
  const avg1M = args.sectors.length ? args.sectors.reduce((a, s) => a + s.avg1MPct, 0) / args.sectors.length : 0;
  const rows = args.sectors.map((s) => {
    const portfolioWeightPct = Number((portBySector.get(s.nameId) ?? 0).toFixed(2));
    const marketWeightPct = totalMcap > 0 ? Number(((s.totalMarketCap / totalMcap) * 100).toFixed(2)) : 0;
    const leader = s.avg1MPct >= avg1M;
    let mismatchFlag: PortfolioSectorOverlay['mismatchFlag'] = 'ALIGNED';
    if (args.holdings.length === 0) mismatchFlag = 'NO_PORTFOLIO';
    else if (leader && portfolioWeightPct < marketWeightPct - 2) mismatchFlag = 'UNDERWEIGHT_LEADER';
    else if (leader && portfolioWeightPct > marketWeightPct + 2) mismatchFlag = 'OVERWEIGHT_LEADER';
    else if (!leader && portfolioWeightPct > marketWeightPct + 2) mismatchFlag = 'OVERWEIGHT_LAGGARD';
    return {
      nameId: s.nameId, portfolioWeightPct, marketWeightPct,
      sectorReturn1MPct: Number(s.avg1MPct.toFixed(2)),
      relativePerformancePp: Number((s.avg1MPct - avg1M).toFixed(2)),
      mismatchFlag,
    };
  });
  return { rows, methodology: 'Bobot pasar = proporsi market cap sektor terhadap total market cap 11 sektor (snapshot). Bobot portofolio = jumlah weightPct holdings aktif per sektor. "Leader/laggard" berbasis return 1M relatif terhadap rata-rata 11 sektor; ini indikator konteks, bukan sinyal transaksi.' };
}
