/**
 * Market Structure Analytics — pure builders for the Market & Heatmap
 * workspace upgrade (Module 01). Consumes only the existing stock snapshot
 * and index history bars. Methodology: MKT-STRUCT-v1.0.0.
 *
 * Index contributions use a market-cap-weight PROXY disclosed in every
 * output (official index weights are not present in the snapshot).
 */

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r2 = (v: number | null) => (v == null ? null : Math.round(v * 100) / 100);

export interface StructureStockLike {
  symbol: string;
  name?: string;
  sectorName?: string | null;
  industryName?: string | null;
  changePct?: number | null;
  tradingValue?: number | null;
  volume?: number | null;
  marketCap?: number | null;
  sharesOutstanding?: number | null;
  indicesMembership?: string[];
  board?: string | null;
  isSyariah?: boolean;
  technicals?: { momentum20dPct?: number | null; volumeBreakout?: boolean | null } | null;
}

export type TreemapSizeMetric = 'MARKET_CAP' | 'TRADING_VALUE' | 'VOLUME';
export type TreemapColorMetric = 'DAILY' | 'PERIOD_20D';

export interface TreemapLeaf {
  name: string;
  symbol: string;
  value: number;
  colorValue: number | null;
  raw: { symbol: string; sector: string; industry: string; sizeValue: number; colorValue: number | null; changePct: number | null; momentum20dPct: number | null };
}

export function buildHierarchicalTreemap(input: {
  stocks: StructureStockLike[];
  sizeMetric: TreemapSizeMetric;
  colorMetric: TreemapColorMetric;
}): {
  tree: Array<{ name: string; value: number; colorValue: number | null; children: Array<{ name: string; value: number; colorValue: number | null; children: TreemapLeaf[] }> }>;
  excludedCount: number;
  issuerCount: number;
  methodology: string;
} {
  const sizeOf = (s: StructureStockLike) => {
    const v = input.sizeMetric === 'MARKET_CAP' ? num(s.marketCap) : input.sizeMetric === 'TRADING_VALUE' ? num(s.tradingValue) : num(s.volume);
    return v != null && v > 0 ? v : null;
  };
  const colorOf = (s: StructureStockLike) => (input.colorMetric === 'DAILY' ? num(s.changePct) : num(s.technicals?.momentum20dPct));
  const bySector = new Map<string, Map<string, TreemapLeaf[]>>();
  let excluded = 0;
  for (const s of input.stocks) {
    const size = sizeOf(s);
    if (size == null) { excluded++; continue; }
    const sector = s.sectorName ?? 'Lainnya';
    const industry = (s as any).industryName ?? 'Lainnya';
    const leaf: TreemapLeaf = {
      name: s.symbol,
      symbol: s.symbol,
      value: size,
      colorValue: colorOf(s),
      raw: {
        symbol: s.symbol, sector, industry, sizeValue: size,
        colorValue: colorOf(s), changePct: num(s.changePct), momentum20dPct: num(s.technicals?.momentum20dPct),
      },
    };
    if (!bySector.has(sector)) bySector.set(sector, new Map());
    const industries = bySector.get(sector)!;
    industries.set(industry, [...(industries.get(industry) ?? []), leaf]);
  }
  const weightedColor = (leaves: TreemapLeaf[]) => {
    let wSum = 0; let acc = 0;
    for (const l of leaves) {
      if (l.colorValue != null) { acc += l.colorValue * l.value; wSum += l.value; }
    }
    return wSum > 0 ? Math.round((acc / wSum) * 100) / 100 : null;
  };
  const tree = [...bySector.entries()].map(([sector, industries]) => {
    const children = [...industries.entries()].map(([industry, leaves]) => ({
      name: industry,
      value: leaves.reduce((a, l) => a + l.value, 0),
      colorValue: weightedColor(leaves),
      children: leaves,
    })).sort((a, b) => b.value - a.value);
    return {
      name: sector,
      value: children.reduce((a, c) => a + c.value, 0),
      colorValue: weightedColor(children.flatMap((c) => c.children)),
      children,
    };
  }).sort((a, b) => b.value - a.value);
  return {
    tree,
    excludedCount: excluded,
    issuerCount: tree.reduce((a, s) => a + s.children.reduce((x, i) => x + i.children.length, 0), 0),
    methodology: `Ukuran daun = ${input.sizeMetric === 'MARKET_CAP' ? 'kapitalisasi pasar' : input.sizeMetric === 'TRADING_VALUE' ? 'trading value sesi snapshot' : 'volume sesi snapshot'}; warna = ${input.colorMetric === 'DAILY' ? 'return harian (%)' : 'momentum 20 sesi (%) dari snapshot teknikal'}. Node internal berwarna rata-rata tertimbang ukuran. Emiten dengan ukuran tidak tersedia (${excluded}) dikecualikan dan dihitung eksplisit.`,
  };
}

export interface PriceVolumePoint {
  date: string;
  close: number;
  ma20: number | null;
  ma50: number | null;
  volume: number | null;
  relativeVolume: number | null;
}

export interface PriceVolumeMarker {
  date: string;
  type: 'BREAKOUT_UP' | 'PRICE_VOLUME_DIVERGENCE';
  detail: string;
}

function smaSeries(values: Array<number | null>, window: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  let sum = 0; let count = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v != null) { sum += v; count++; }
    if (i >= window) { const old = values[i - window]; if (old != null) { sum -= old; count--; } }
    if (i >= window - 1 && count === window) out[i] = sum / window;
  }
  return out;
}

export function buildPriceVolumeConviction(input: {
  bars: Array<{ date: string; close: number; volume?: number | null }>;
  rangeDays: number;
}): { points: PriceVolumePoint[]; markers: PriceVolumeMarker[]; methodology: string } {
  const sorted = [...(input.bars ?? [])]
    .filter((b) => b.close != null && Number.isFinite(b.close))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const closes = sorted.map((b) => b.close);
  const volumes = sorted.map((b) => (b.volume != null && Number.isFinite(b.volume) && b.volume > 0 ? b.volume : null));
  const ma20 = smaSeries(closes, 20);
  const ma50 = smaSeries(closes, 50);
  const volSma20 = smaSeries(volumes, 20);
  const allPoints: PriceVolumePoint[] = sorted.map((b, i) => ({
    date: String(b.date).slice(0, 10),
    close: b.close,
    ma20: ma20[i] != null ? Math.round(ma20[i]! * 100) / 100 : null,
    ma50: ma50[i] != null ? Math.round(ma50[i]! * 100) / 100 : null,
    volume: volumes[i],
    relativeVolume: volumes[i] != null && volSma20[i] ? Math.round((volumes[i]! / volSma20[i]!) * 1000) / 1000 : null,
  }));
  const markers: PriceVolumeMarker[] = [];
  for (let i = 20; i < sorted.length; i++) {
    const priorHigh = Math.max(...closes.slice(i - 20, i));
    if (closes[i] > priorHigh) {
      const rvol = allPoints[i].relativeVolume;
      markers.push({
        date: allPoints[i].date,
        type: 'BREAKOUT_UP',
        detail: `Close ${closes[i].toLocaleString('id-ID')} menembus high 20 sesi sebelumnya (${priorHigh.toLocaleString('id-ID')}). [TEROBSERVASI]`,
      });
      if (rvol != null && rvol < 1) {
        markers.push({
          date: allPoints[i].date,
          type: 'PRICE_VOLUME_DIVERGENCE',
          detail: `Breakout harga dengan relative volume ${rvol.toFixed(2)}× (<1) — partisipasi volume lemah. [INTERPRETASI, bukan sinyal terukur]`,
        });
      }
    }
  }
  const sliced = allPoints.slice(-Math.max(30, input.rangeDays));
  const slicedMarkers = markers.filter((m) => sliced.some((p) => p.date === m.date));
  return {
    points: sliced,
    markers: slicedMarkers,
    methodology: 'MA dari close tercatat; RVOL = volume / SMA20 volume; breakout = close melampaui high 20 sesi sebelumnya (terobservasi); divergensi harga-volume adalah interpretasi dari RVOL<1 saat breakout — dipisahkan eksplisit dari observasi harga.',
  };
}

export type DistributionMetric = 'DAILY' | 'MOMENTUM_20D';

function percentile(sortedAsc: number[], q: number): number | null {
  if (!sortedAsc.length) return null;
  const idx = clamp(q * (sortedAsc.length - 1), 0, sortedAsc.length - 1);
  const lo = Math.floor(idx); const hi = Math.ceil(idx);
  return lo === hi ? sortedAsc[lo] : sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (idx - lo);
}

export function buildReturnDistribution(input: {
  stocks: StructureStockLike[];
  metric: DistributionMetric;
  sectorFilter: string;
}): {
  status: 'OK' | 'INSUFFICIENT DATA';
  bins: Array<{ from: number; to: number; count: number }>;
  kde: Array<{ x: number; density: number }>;
  sectorKde: Array<{ x: number; density: number }> | null;
  percentiles: Record<string, number | null>;
  tails: { top: Array<{ symbol: string; value: number }>; bottom: Array<{ symbol: string; value: number }> };
  sampleSize: number;
  methodology: string;
} {
  const metricOf = (s: StructureStockLike) => (input.metric === 'DAILY' ? num(s.changePct) : num(s.technicals?.momentum20dPct));
  const universe = (input.stocks ?? []).map((s) => ({ s, v: metricOf(s) })).filter((x) => x.v != null) as Array<{ s: StructureStockLike; v: number }>;
  const subset = input.sectorFilter === 'ALL' ? universe : universe.filter((x) => (x.s.sectorName ?? 'Lainnya') === input.sectorFilter);
  const values = subset.map((x) => x.v).sort((a, b) => a - b);
  if (values.length < 20) {
    return {
      status: 'INSUFFICIENT DATA', bins: [], kde: [], sectorKde: null,
      percentiles: { p5: null, p25: null, p50: null, p75: null, p95: null },
      tails: { top: [], bottom: [] }, sampleSize: values.length,
      methodology: `Butuh ≥20 observasi return ${input.metric === 'DAILY' ? 'harian' : 'momentum 20 sesi'}; tersedia ${values.length}.`,
    };
  }
  const p5 = percentile(values, 0.05) as number;
  const p95 = percentile(values, 0.95) as number;
  const binWidth = Math.max(0.25, (p95 - p5) / 18);
  const lo = Math.floor(Math.min(...values) / binWidth) * binWidth;
  const hi = Math.ceil(Math.max(...values) / binWidth) * binWidth;
  const nBins = Math.max(1, Math.min(60, Math.ceil((hi - lo) / binWidth)));
  const bins = Array.from({ length: nBins }, (_, i) => ({ from: Math.round((lo + i * binWidth) * 100) / 100, to: Math.round((lo + (i + 1) * binWidth) * 100) / 100, count: 0 }));
  for (const v of values) {
    const idx = clamp(Math.floor((v - lo) / binWidth), 0, nBins - 1);
    bins[idx].count++;
  }
  const kdeFor = (vals: number[]) => {
    if (vals.length < 10) return [] as Array<{ x: number; density: number }>;
    const meanV = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, x) => a + (x - meanV) ** 2, 0) / vals.length);
    const h = Math.max(0.15, 1.06 * (sd || 1) * Math.pow(vals.length, -0.2));
    const grid: Array<{ x: number; density: number }> = [];
    for (let i = 0; i <= 40; i++) {
      const x = p5 + ((p95 - p5) * i) / 40;
      let dens = 0;
      for (const v of vals) {
        const u = (x - v) / h;
        dens += Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);
      }
      dens /= vals.length * h;
      grid.push({ x: Math.round(x * 100) / 100, density: Math.round(dens * values.length * binWidth * 100) / 100 });
    }
    return grid;
  };
  const sortedSubset = [...subset].sort((a, b) => b.v - a.v);
  return {
    status: 'OK',
    bins,
    kde: kdeFor(values),
    sectorKde: input.sectorFilter !== 'ALL' ? kdeFor(subset.map((x) => x.v)) : null,
    percentiles: {
      p5: r2(percentile(values, 0.05)), p25: r2(percentile(values, 0.25)), p50: r2(percentile(values, 0.5)),
      p75: r2(percentile(values, 0.75)), p95: r2(percentile(values, 0.95)),
    },
    tails: {
      top: sortedSubset.slice(0, 5).map((x) => ({ symbol: x.s.symbol, value: x.v })),
      bottom: sortedSubset.slice(-5).reverse().map((x) => ({ symbol: x.s.symbol, value: x.v })),
    },
    sampleSize: values.length,
    methodology: `Distribusi return ${input.metric === 'DAILY' ? 'harian (changePct snapshot)' : 'momentum 20 sesi (snapshot teknikal)'} atas ${values.length} saham ${input.sectorFilter === 'ALL' ? 'seluruh universe' : `sektor ${input.sectorFilter}`}; KDE Gaussian bandwidth Silverman (diskalakan ke hitungan histogram); persentil dari data yang sama. Satu snapshot distribusi — bukan distribusi historis multi-periode.`,
  };
}

export interface IndexContribution {
  symbol: string;
  sector: string;
  weightProxyPct: number;
  returnPct: number;
  contributionPp: number;
}

export function buildIndexContributions(input: {
  stocks: StructureStockLike[];
  indexSymbol: string;
  indexChangePct: number | null;
}): {
  status: 'OK' | 'INSUFFICIENT DATA';
  contributors: IndexContribution[];
  topPositive: IndexContribution[];
  topNegative: IndexContribution[];
  residualPp: number | null;
  proxyIndexReturnPct: number | null;
  top5ConcentrationPct: number | null;
  weightHhi: number | null;
  memberCount: number;
  methodology: string;
} {
  const members = (input.stocks ?? []).filter((s) => {
    if (num(s.marketCap) == null || (num(s.marketCap) as number) <= 0 || num(s.changePct) == null) return false;
    if (input.indexSymbol === '^JKSE') return true;
    const key = input.indexSymbol === '^JKLQ45' ? 'LQ45' : input.indexSymbol === 'IDX30' ? 'IDX30' : input.indexSymbol === 'IDX80' ? 'IDX80' : null;
    if (!key) return true;
    return (s.indicesMembership ?? []).includes(key);
  });
  if (members.length < 5) {
    return {
      status: 'INSUFFICIENT DATA', contributors: [], topPositive: [], topNegative: [],
      residualPp: null, proxyIndexReturnPct: null, top5ConcentrationPct: null, weightHhi: null,
      memberCount: members.length,
      methodology: `Konstituen terukur untuk ${input.indexSymbol} hanya ${members.length} (<5) pada snapshot.`,
    };
  }
  const totalCap = members.reduce((a, s) => a + (num(s.marketCap) as number), 0);
  const contributors: IndexContribution[] = members.map((s) => {
    const w = (num(s.marketCap) as number) / totalCap;
    const ret = num(s.changePct) as number;
    return {
      symbol: s.symbol,
      sector: s.sectorName ?? 'Lainnya',
      weightProxyPct: Math.round(w * 10000) / 100,
      returnPct: ret,
      contributionPp: Math.round(w * ret * 10000) / 10000,
    };
  }).sort((a, b) => b.contributionPp - a.contributionPp);
  const proxyTotal = contributors.reduce((a, c) => a + c.contributionPp, 0);
  const topPositive = contributors.filter((c) => c.contributionPp > 0).slice(0, 5);
  const topNegative = [...contributors].filter((c) => c.contributionPp < 0).sort((a, b) => a.contributionPp - b.contributionPp).slice(0, 5);
  const posTotal = contributors.filter((c) => c.contributionPp > 0).reduce((a, c) => a + c.contributionPp, 0);
  const top5Pos = topPositive.reduce((a, c) => a + c.contributionPp, 0);
  const hhi = contributors.reduce((a, c) => a + (c.weightProxyPct / 100) ** 2, 0);
  return {
    status: 'OK',
    contributors,
    topPositive,
    topNegative,
    residualPp: input.indexChangePct != null ? Math.round((input.indexChangePct - proxyTotal) * 10000) / 10000 : null,
    proxyIndexReturnPct: Math.round(proxyTotal * 10000) / 10000,
    top5ConcentrationPct: posTotal > 0 ? Math.round((top5Pos / posTotal) * 1000) / 10 : null,
    weightHhi: Math.round(hhi * 10000) / 100,
    memberCount: members.length,
    methodology: `Bobot PROKSI = marketCap saham / ΣmarketCap konstituen terukur (${members.length} saham) — BUKAN bobot resmi indeks. Kontribusi = bobot × return harian snapshot. Residual vs perubahan indeks resmi (${input.indexChangePct ?? 'INSUFFICIENT DATA'}%) mencerminkan aproksimasi bobot & cakupan.`,
  };
}

export interface StructureAnnotation {
  id: string;
  title: string;
  detail: string;
  tone: 'positive' | 'negative' | 'warning' | 'neutral';
}

export function buildStructureAnnotations(input: {
  stocks: StructureStockLike[];
  contributions: ReturnType<typeof buildIndexContributions>;
  indexBars: Array<{ date: string; close: number }>;
}): StructureAnnotation[] {
  const annotations: StructureAnnotation[] = [];
  const stocks = input.stocks ?? [];
  const caps = stocks.map((s) => num(s.marketCap)).filter((x): x is number => x != null && x > 0).sort((a, b) => b - a);
  const totalCap = caps.reduce((a, b) => a + b, 0);
  if (caps.length >= 10 && totalCap > 0) {
    const top10Share = (caps.slice(0, 10).reduce((a, b) => a + b, 0) / totalCap) * 100;
    const hhi = caps.reduce((a, c) => a + (c / totalCap) ** 2, 0);
    annotations.push({
      id: 'concentration',
      title: 'Market Concentration',
      detail: `Top-10 kapitalisasi menguasai ${top10Share.toFixed(1)}% market cap (HHI ${(hhi * 10000).toFixed(0)}). ${top10Share > 55 ? 'ISI TERKONSENTRASI pada segelintir saham besar.' : 'Konsentrasi moderat pada snapshot ini.'}`,
      tone: top10Share > 55 ? 'warning' : 'neutral',
    });
  }
  const adv = stocks.filter((s) => (num(s.changePct) ?? 0) > 0).length;
  const dec = stocks.filter((s) => (num(s.changePct) ?? 0) < 0).length;
  if (adv + dec > 0) {
    const share = (adv / (adv + dec)) * 100;
    annotations.push({
      id: 'participation',
      title: share >= 55 ? 'Broad-Based Participation' : share <= 45 ? 'Narrow Participation' : 'Participation Neutral',
      detail: `${adv} advancers vs ${dec} decliners (${share.toFixed(1)}% advancing) dari ${stocks.length} saham snapshot.`,
      tone: share >= 55 ? 'positive' : share <= 45 ? 'negative' : 'neutral',
    });
  }
  const contrib = input.contributions;
  if (contrib.top5ConcentrationPct != null && contrib.proxyIndexReturnPct != null) {
    const heavy = contrib.top5ConcentrationPct >= 50 && Math.abs(contrib.proxyIndexReturnPct) > 0.1;
    annotations.push({
      id: 'heavyweight',
      title: heavy ? 'Heavyweight-Driven Move' : 'Index Move Composition',
      detail: `Top-5 kontributor menyumbang ${contrib.top5ConcentrationPct}% dari kontribusi positif (proksi bobot cap); return proksi indeks ${contrib.proxyIndexReturnPct}%.`,
      tone: heavy ? 'warning' : 'neutral',
    });
  }
  const bySector = new Map<string, number[]>();
  for (const s of stocks) {
    const ch = num(s.changePct);
    if (ch != null) bySector.set(s.sectorName ?? 'Lainnya', [...(bySector.get(s.sectorName ?? 'Lainnya') ?? []), ch]);
  }
  const sectorAvgs = [...bySector.entries()].map(([sector, vals]) => ({ sector, avg: vals.reduce((a, b) => a + b, 0) / vals.length })).sort((a, b) => b.avg - a.avg);
  if (sectorAvgs.length >= 3) {
    const spread = sectorAvgs[0].avg - sectorAvgs[sectorAvgs.length - 1].avg;
    annotations.push({
      id: 'sector-divergence',
      title: 'Sector Divergence',
      detail: `Rentang rata-rata sektor ${spread.toFixed(2)}pp: terkuat ${sectorAvgs[0].sector} (${sectorAvgs[0].avg.toFixed(2)}%), terlemah ${sectorAvgs[sectorAvgs.length - 1].sector} (${sectorAvgs[sectorAvgs.length - 1].avg.toFixed(2)}%).`,
      tone: spread > 2 ? 'warning' : 'neutral',
    });
  }
  const breakouts = stocks.filter((s) => (s as any).technicals?.volumeBreakout === true);
  if (breakouts.length) {
    annotations.push({
      id: 'unusual-activity',
      title: 'Unusual Activity (snapshot flag)',
      detail: `${breakouts.length} saham bertanda volumeBreakout pada snapshot teknikal: ${breakouts.slice(0, 8).map((s) => s.symbol).join(', ')}.`,
      tone: 'warning',
    });
  }
  const bars = [...(input.indexBars ?? [])].filter((b) => b.close != null && b.close > 0).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (bars.length >= 45) {
    const volOf = (endIdx: number) => {
      const rets: number[] = [];
      for (let i = endIdx - 19; i <= endIdx; i++) rets.push(bars[i].close / bars[i - 1].close - 1);
      const m = rets.reduce((a, b) => a + b, 0) / rets.length;
      return Math.sqrt(rets.reduce((a, x) => a + (x - m) ** 2, 0) / rets.length) * Math.sqrt(252) * 100;
    };
    const latestVol = volOf(bars.length - 1);
    const priorVol = volOf(bars.length - 21);
    annotations.push({
      id: 'volatility',
      title: latestVol > priorVol * 1.3 ? 'Volatility Expansion' : 'Volatility Stable',
      detail: `Volatilitas 20 sesi ter-annualisasi ${latestVol.toFixed(1)}% vs ${priorVol.toFixed(1)}% dua puluh sesi sebelumnya (rasio ${(latestVol / priorVol).toFixed(2)}×).`,
      tone: latestVol > priorVol * 1.3 ? 'negative' : 'neutral',
    });
  }
  return annotations;
}
