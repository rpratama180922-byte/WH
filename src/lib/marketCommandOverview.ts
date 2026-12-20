/**
 * Market Intelligence Command Overview — pure analytics core (Module 01).
 *
 * Consumes only existing data: server-aggregated breadth history
 * (/api/market/breadth-history over market_prices), IHSG index bars, and the
 * terminal stock snapshot. Every annotation is computed from those inputs;
 * unavailable inputs produce explicit INSUFFICIENT DATA, never narratives.
 * Methodology: MKT-CMD-v1.0.0
 */

export const MKT_CMD_METHODOLOGY_VERSION = 'MKT-CMD-v1.0.0';

export interface BreadthPoint {
  date: string;
  adv: number;
  dec: number;
  unchanged: number;
  participating: number;
  cumAd: number;
  pctAboveSma50: number | null;
  pctAboveSma200: number | null;
}

export interface BreadthPayloadLike {
  dates?: string[];
  breadth?: BreadthPoint[];
  sectors?: Array<{ sector: string; cum: Array<{ date: string; value: number }>; latestCum?: number | null }>;
  universe?: { requested?: number; symbolsUsed?: number };
  provenance?: { source?: string; method?: string; latestDate?: string | null; staleDays?: number | null };
}

export interface IndexBarLike {
  date: string;
  close: number;
}

export interface StockLike {
  symbol: string;
  name?: string;
  sectorName?: string | null;
  close?: number | null;
  changePct?: number | null;
  tradingValue?: number | null;
  marketCap?: number | null;
  technicals?: { momentum20dPct?: number | null; sma50?: number | null; sma200?: number | null } | null;
}

export interface VizAnalytics {
  keyInsight: string;
  whatHappened: string;
  whyItMatters: string;
  supportingEvidence: string[];
  riskContradiction: string;
  investmentImplication: string;
  provenance: string;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (v: number | null): number | null => (v == null ? null : Math.round(v * 10) / 10);
const fmtPct = (v: number | null) => (v == null ? 'INSUFFICIENT DATA' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`);

function sma(values: Array<number | null>, window: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v != null) { sum += v; count++; }
    if (i >= window) {
      const old = values[i - window];
      if (old != null) { sum -= old; count--; }
    }
    if (i >= window - 1 && count === window) out[i] = sum / window;
  }
  return out;
}

function stdev(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs) as number;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
}

/* ---------------- 1. Breadth divergence ---------------- */

export interface BreadthView {
  dates: string[];
  netAd: Array<number | null>;
  cumAd: Array<number | null>;
  pctAboveSma50: Array<number | null>;
  pctAboveSma200: Array<number | null>;
  ihsgRebased: Array<number | null>;
  ihsgChangePct: number | null;
  cumAdChange: number | null;
  divergence: 'POSITIVE' | 'NEGATIVE' | 'NONE' | 'INSUFFICIENT DATA';
  narrowLeadership: boolean;
  broadParticipation: boolean;
  latest: BreadthPoint | null;
}

export function buildBreadthView(input: {
  payload: BreadthPayloadLike;
  indexBars: IndexBarLike[];
  rangeDays: number;
}): BreadthView {
  const all = input.payload.breadth ?? [];
  const points = all.slice(-Math.max(10, input.rangeDays));
  const dates = points.map((p) => p.date);
  const byDate = new Map((input.indexBars ?? []).map((b) => [String(b.date).slice(0, 10), b.close]));
  const closes = dates.map((d) => byDate.get(d) ?? null);
  const firstClose = closes.find((c) => c != null) ?? null;
  const ihsgRebased = closes.map((c) => (c != null && firstClose ? Math.round((c / firstClose) * 1000) / 10 : null));
  const lastClose = [...closes].reverse().find((c) => c != null) ?? null;
  const ihsgChangePct = firstClose && lastClose ? ((lastClose - firstClose) / firstClose) * 100 : null;
  const cumAdChange = points.length >= 2 ? points[points.length - 1].cumAd - points[0].cumAd : null;

  let divergence: BreadthView['divergence'] = 'INSUFFICIENT DATA';
  if (ihsgChangePct != null && cumAdChange != null && points.length >= 10) {
    if (ihsgChangePct > 0 && cumAdChange < 0) divergence = 'NEGATIVE';
    else if (ihsgChangePct < 0 && cumAdChange > 0) divergence = 'POSITIVE';
    else divergence = 'NONE';
  }
  const latest = points[points.length - 1] ?? null;
  const narrowLeadership = Boolean(
    ihsgChangePct != null && ihsgChangePct > 0 && latest?.pctAboveSma50 != null && latest.pctAboveSma50 < 40
  );
  const advShare = latest && latest.participating ? (latest.adv / latest.participating) * 100 : null;
  const broadParticipation = Boolean(
    latest?.pctAboveSma50 != null && latest.pctAboveSma50 > 60 && advShare != null && advShare > 55
  );

  return {
    dates,
    netAd: points.map((p) => p.adv - p.dec),
    cumAd: points.map((p) => p.cumAd),
    pctAboveSma50: points.map((p) => p.pctAboveSma50),
    pctAboveSma200: points.map((p) => p.pctAboveSma200),
    ihsgRebased,
    ihsgChangePct: round1(ihsgChangePct),
    cumAdChange,
    divergence,
    narrowLeadership,
    broadParticipation,
    latest,
  };
}

/* ---------------- 3. Regime timeline ---------------- */

export type MarketRegime = 'Bullish' | 'Bearish' | 'Sideways' | 'High Volatility';

export interface RegimePoint {
  date: string;
  close: number;
  sma50: number | null;
  sma200: number | null;
  volatilityPct: number | null;
  volatilityPercentile: number | null;
  regime: MarketRegime;
  certainty: number | null;
}

export function buildRegimeTimeline(bars: IndexBarLike[], rangeDays: number): {
  points: RegimePoint[];
  current: RegimePoint | null;
  transitions: Array<{ date: string; from: MarketRegime; to: MarketRegime }>;
  methodology: string;
} {
  const sorted = [...(bars ?? [])]
    .filter((b) => b.close != null && Number.isFinite(b.close))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const closes = sorted.map((b) => b.close);
  const sma50 = sma(closes, 50);
  const sma200 = sma(closes, 200);
  const returns: Array<number | null> = closes.map((c, i) => (i === 0 ? null : ((c - closes[i - 1]) / closes[i - 1]) * 100));
  const vols: Array<number | null> = closes.map((_, i) => {
    if (i < 20) return null;
    const window = returns.slice(i - 19, i + 1).filter((x): x is number => x != null);
    const sd = stdev(window);
    return sd == null ? null : sd * Math.sqrt(252);
  });

  const points: RegimePoint[] = sorted.map((b, i) => {
    const vol = vols[i];
    let pctile: number | null = null;
    if (vol != null) {
      const prior = vols.slice(0, i).filter((x): x is number => x != null);
      if (prior.length >= 60) {
        pctile = Math.round((prior.filter((x) => x <= (vol as number)).length / prior.length) * 1000) / 10;
      }
    }
    const c = closes[i];
    const s50 = sma50[i];
    const s200 = sma200[i];
    let regime: MarketRegime = 'Sideways';
    if (pctile != null && pctile >= 80) regime = 'High Volatility';
    else if (s50 != null && s200 != null && c > s200 && s50 > s200) regime = 'Bullish';
    else if (s50 != null && s200 != null && c < s200 && s50 < s200) regime = 'Bearish';
    let certainty: number | null = null;
    if (s200 != null) {
      const trendStrength = Math.abs((c / s200 - 1) * 100);
      certainty = Math.round(clamp(50 + trendStrength * 4 + (pctile != null ? Math.abs(pctile - 50) / 5 : 0), 50, 95) * 10) / 10;
    }
    return { date: String(b.date).slice(0, 10), close: c, sma50: s50, sma200: s200, volatilityPct: round1(vol), volatilityPercentile: pctile, regime, certainty };
  });

  const windowed = points.slice(-Math.max(30, rangeDays));
  const transitions: Array<{ date: string; from: MarketRegime; to: MarketRegime }> = [];
  for (let i = 1; i < windowed.length; i++) {
    if (windowed[i].regime !== windowed[i - 1].regime) {
      transitions.push({ date: windowed[i].date, from: windowed[i - 1].regime, to: windowed[i].regime });
    }
  }
  return {
    points: windowed,
    current: windowed[windowed.length - 1] ?? null,
    transitions,
    methodology: 'Bullish bila close>SMA200 & SMA50>SMA200; Bearish bila keduanya di bawah; High Volatility bila volatilitas 20-hari (annualized) ≥ persentil-80 dari histori sebelumnya; sisanya Sideways. Certainty adalah proksi heuristik jarak dari ambang — bukan signifikansi statistik.',
  };
}

/* ---------------- 2. Sector quadrant ---------------- */

export type SectorQuadrant = 'Leading' | 'Improving' | 'Weakening' | 'Lagging';

export interface SectorQuadrantPoint {
  sector: string;
  relativeStrengthPct: number | null;
  momentumPct: number | null;
  tradingValue: number;
  marketCap: number;
  stockCount: number;
  quadrant: SectorQuadrant;
  trail: Array<{ x: number; y: number; date: string }>;
}

export function buildSectorQuadrant(input: {
  stocks: StockLike[];
  ihsgChangePct: number | null;
  sectorSeries?: Array<{ sector: string; cum: Array<{ date: string; value: number }> }>;
  indexBars?: IndexBarLike[];
}): SectorQuadrantPoint[] {
  const bySector = new Map<string, StockLike[]>();
  for (const s of input.stocks ?? []) {
    const sector = s.sectorName ?? 'Lainnya';
    bySector.set(sector, [...(bySector.get(sector) ?? []), s]);
  }
  const indexByDate = new Map((input.indexBars ?? []).map((b) => [String(b.date).slice(0, 10), b.close]));
  const indexDates = [...indexByDate.keys()].sort();
  const indexRebased = (date: string): number | null => {
    const first = indexDates.length ? indexByDate.get(indexDates[0]) : null;
    const v = indexByDate.get(date);
    return first && v ? (v / first) * 100 : null;
  };

  return [...bySector.entries()].map(([sector, members]) => {
    let wSum = 0; let wChange = 0; let tv = 0; let mc = 0;
    for (const m of members) {
      const w = Math.max(0, num(m.tradingValue) ?? 0);
      const ch = num(m.changePct);
      if (ch != null && w > 0) { wChange += ch * w; wSum += w; }
      tv += Math.max(0, num(m.tradingValue) ?? 0);
      mc += Math.max(0, num(m.marketCap) ?? 0);
    }
    const avgChange = wSum > 0 ? wChange / wSum : null;
    const rel = avgChange != null && input.ihsgChangePct != null ? avgChange - input.ihsgChangePct : null;
    const mom = mean(members.map((m) => num(m.technicals?.momentum20dPct)).filter((x): x is number => x != null));
    const quadrant: SectorQuadrant =
      rel != null && mom != null
        ? rel >= 0 && mom >= 0 ? 'Leading' : rel < 0 && mom >= 0 ? 'Improving' : rel >= 0 && mom < 0 ? 'Weakening' : 'Lagging'
        : 'Lagging';

    const series = (input.sectorSeries ?? []).find((s) => s.sector === sector);
    const trail: SectorQuadrantPoint['trail'] = [];
    if (series) {
      const relCum = series.cum.map((p) => {
        const ib = indexRebased(p.date);
        return { date: p.date, rel: ib ? (p.value / ib) * 100 : p.value };
      });
      for (let i = 4; i < relCum.length; i++) {
        const prev = relCum[i - 4].rel;
        if (!prev) continue;
        trail.push({
          x: Math.round((relCum[i].rel - 100) * 10) / 10,
          y: Math.round(((relCum[i].rel / prev) - 1) * 1000) / 10,
          date: relCum[i].date,
        });
      }
    }
    return {
      sector,
      relativeStrengthPct: round1(rel),
      momentumPct: round1(mom),
      tradingValue: tv,
      marketCap: mc,
      stockCount: members.length,
      quadrant,
      trail: trail.slice(-6),
    };
  }).sort((a, b) => b.tradingValue - a.tradingValue);
}

/* ---------------- 4. Activity bubble ---------------- */

export interface ActivityPoint {
  symbol: string;
  name: string;
  sector: string;
  x: number;
  y: number;
  size: number;
  changePct: number;
  tradingValue: number;
  marketCap: number;
}

export function buildActivityPoints(input: {
  stocks: StockLike[];
  sectorFilter: string;
  minLiquidity: number;
  limit?: number;
}): { points: ActivityPoint[]; totalMatching: number; truncated: boolean } {
  const limit = input.limit ?? 400;
  const filtered = (input.stocks ?? []).filter((s) => {
    const tv = num(s.tradingValue) ?? 0;
    const mc = num(s.marketCap) ?? 0;
    const ch = num(s.changePct);
    if (ch == null || tv <= 0 || mc <= 0) return false;
    if (tv < input.minLiquidity) return false;
    if (input.sectorFilter !== 'ALL' && (s.sectorName ?? 'Lainnya') !== input.sectorFilter) return false;
    return true;
  }).sort((a, b) => (num(b.tradingValue) ?? 0) - (num(a.tradingValue) ?? 0));
  return {
    points: filtered.slice(0, limit).map((s) => ({
      symbol: s.symbol,
      name: s.name ?? s.symbol,
      sector: s.sectorName ?? 'Lainnya',
      x: num(s.changePct) as number,
      y: num(s.tradingValue) as number,
      size: num(s.marketCap) as number,
      changePct: num(s.changePct) as number,
      tradingValue: num(s.tradingValue) as number,
      marketCap: num(s.marketCap) as number,
    })),
    totalMatching: filtered.length,
    truncated: filtered.length > limit,
  };
}

/* ---------------- Analytics layer ---------------- */

export function buildVizAnalytics(input: {
  breadth: BreadthView;
  quadrant: SectorQuadrantPoint[];
  regime: ReturnType<typeof buildRegimeTimeline>;
  activity: { points: ActivityPoint[]; totalMatching: number; truncated: boolean };
  breadthProvenance: string;
  ihsgClose: number | null;
  ihsgChangePct: number | null;
  latestDate: string | null;
  staleDays: number | null;
}): Record<'breadth' | 'quadrant' | 'regime' | 'activity', VizAnalytics> {
  const { breadth, quadrant, regime, activity } = input;
  const latest = breadth.latest;
  const prov = `${input.breadthProvenance} | IHSG snapshot ${input.latestDate ?? 'INSUFFICIENT DATA'}${input.staleDays != null ? ` (stale ${input.staleDays} hari)` : ''}`;

  const breadthAnalytics: VizAnalytics = {
    keyInsight:
      breadth.divergence === 'NEGATIVE' ? 'Divergensi breadth negatif: indeks menguat sementara cumulative A/D menurun.'
        : breadth.divergence === 'POSITIVE' ? 'Divergensi breadth positif: indeks melemah sementara cumulative A/D membaik.'
          : breadth.narrowLeadership ? 'Kepemimpinan sempit: indeks naik tetapi partisipasi saham di atas SMA50 rendah.'
            : breadth.broadParticipation ? 'Partisipasi luas: mayoritas saham di atas SMA50 dengan advancers dominan.'
              : 'Breadth netral pada jendela terpilih.',
    whatHappened: latest
      ? `Sesi terakhir: ${latest.adv} advancers vs ${latest.dec} decliners; %above SMA50 ${latest.pctAboveSma50 ?? 'INSUFFICIENT DATA'}%, SMA200 ${latest.pctAboveSma200 ?? 'INSUFFICIENT DATA'}%; IHSG ${fmtPct(breadth.ihsgChangePct)} pada jendela.`
      : 'Data breadth tidak tersedia pada jendela terpilih.',
    whyItMatters: breadth.divergence === 'NEGATIVE' || breadth.narrowLeadership
      ? 'Kenaikan indeks yang tidak didukung partisipasi luas lebih rapuh terhadap rotasi/aksi ambil untung pada saham pemimpin.'
      : 'Breadth yang sehat mengonfirmasi kualitas tren; breadth lemah memberi sinyal kehati-hatian meski indeks menguat.',
    supportingEvidence: [
      latest ? `Cumulative A/D berubah ${breadth.cumAdChange ?? 'INSUFFICIENT DATA'} poin pada jendela.` : 'Cumulative A/D: INSUFFICIENT DATA',
      `Divergence terdeteksi: ${breadth.divergence}`,
      `Narrow leadership: ${breadth.narrowLeadership ? 'YA' : 'tidak'} · Broad participation: ${breadth.broadParticipation ? 'YA' : 'tidak'}`,
    ],
    riskContradiction: breadth.divergence === 'POSITIVE'
      ? 'Divergensi positif dapat berbalik bila advancers tidak bertahan; jangan perlakukan sebagai sinyal beli otomatis.'
      : 'Divergensi dihitung dari agregasi close harian — tidak ada uji signifikansi statistik yang diklaim.',
    investmentImplication: breadth.divergence === 'NEGATIVE' || breadth.narrowLeadership
      ? 'Kurilkan eksposur terpusat pada pemimpin indeks; utamakan konfirmasi partisipasi sebelum menambah risiko.'
      : 'Partisipasi luas mendukung kelanjutan tren — tetap verifikasi valuasi & likuiditas per emiten.',
    provenance: prov,
  };

  const leading = quadrant.filter((q) => q.quadrant === 'Leading');
  const weakening = quadrant.filter((q) => q.quadrant === 'Weakening');
  const quadrantAnalytics: VizAnalytics = {
    keyInsight: leading.length
      ? `${leading.length} sektor Leading (relatif kuat & momentum positif); terbesar: ${leading[0].sector}.`
      : 'Tidak ada sektor pada kuadran Leading pada snapshot ini.',
    whatHappened: quadrant.length
      ? ` ${quadrant.length} sektor dipetakan dari ${quadrant.reduce((a, q) => a + q.stockCount, 0)} saham snapshot (relatif vs IHSG ${fmtPct(input.ihsgChangePct)}).`
      : 'Snapshot saham tidak tersedia.',
    whyItMatters: 'Kuadran memisahkan kepemimpinan sejati dari reli teknikal sesaat: sektor Improving adalah kandidat rotasi awal, Weakening menandai kejenuhan kepemimpinan.',
    supportingEvidence: [
      ...leading.slice(0, 3).map((q) => `Leading: ${q.sector} (rel ${fmtPct(q.relativeStrengthPct)}, mom ${fmtPct(q.momentumPct)})`),
      ...weakening.slice(0, 2).map((q) => `Weakening: ${q.sector} (rel ${fmtPct(q.relativeStrengthPct)}, mom ${fmtPct(q.momentumPct)})`),
      'Bubble = total trading value sektor; trail = jalur relatif kumulatif vs IHSG (bila seri sektor tersedia).',
    ],
    riskContradiction: 'Momentum snapshot (20 sesi) dapat berubah cepat; trail memakai agregasi likuid teratas sehingga bukan seluruh universe sektor.',
    investmentImplication: leading.length ? `Fokus riset pada Leading (${leading.map((q) => q.sector).slice(0, 3).join(', ')}) dan pantau Improving sebagai rotasi awal.` : 'Tidak ada kepemimpinan jelas — kurangi agresivitas sektoral sampai kuadran membaik.',
    provenance: prov,
  };

  const cur = regime.current;
  const lastTransition = regime.transitions[regime.transitions.length - 1];
  const regimeAnalytics: VizAnalytics = {
    keyInsight: cur ? `Regime kini: ${cur.regime} (certainty ${cur.certainty ?? 'INSUFFICIENT DATA'}%).` : 'Regime tidak dapat diklasifikasikan dari histori yang tersedia.',
    whatHappened: cur
      ? `IHSG ${cur.close.toLocaleString('id-ID', { maximumFractionDigits: 2 })} vs SMA200 ${cur.sma200 != null ? Math.round(cur.sma200).toLocaleString('id-ID') : 'INSUFFICIENT DATA'}; volatilitas 20-hari ${cur.volatilityPct ?? 'INSUFFICIENT DATA'}% (persentil ${cur.volatilityPercentile ?? 'INSUFFICIENT DATA'}).${lastTransition ? ` Transisi terakhir ${lastTransition.from} → ${lastTransition.to} pada ${lastTransition.date}.` : ''}`
      : 'Histori indeks tidak tersedia.',
    whyItMatters: 'Regime menentukan mode risiko yang masuk akal: perilaku harga dan volatilitas berbeda material antar-regime.',
    supportingEvidence: [
      `Metodologi: ${regime.methodology}`,
      `${regime.transitions.length} transisi terdeteksi pada jendela terpilih.`,
    ],
    riskContradiction: 'Klasifikasi berbasis ambang SMA/volatilitas — certainty adalah proksi heuristik jarak dari ambang, bukan signifikansi statistik; regime dapat berbalik cepat pada volatilitas tinggi.',
    investmentImplication: cur?.regime === 'Bullish' ? 'Mode selektif-agresif pada pemimpin kuadran; tetap waspada bila certainty menurun.'
      : cur?.regime === 'High Volatility' ? 'Kurangi ukuran posisi, lebarkan stop, hindari leverage sampai volatilitas normalisasi.'
        : cur?.regime === 'Bearish' ? 'Defensif: prioritaskan likuiditas dan hindari mengejar penurunan.'
          : 'Netral: swing selektif dengan konfirmasi breadth sebelum sizing besar.',
    provenance: prov,
  };

  const topMovers = [...activity.points].sort((a, b) => Math.abs(b.x) - Math.abs(a.x)).slice(0, 3);
  const activityAnalytics: VizAnalytics = {
    keyInsight: activity.points.length
      ? `${activity.totalMatching} saham lolos filter; gerak absolut terbesar: ${topMovers.map((p) => `${p.symbol} ${fmtPct(p.x)}`).join(', ')}.`
      : 'Tidak ada saham yang lolos filter likuiditas/sektor terpilih.',
    whatHappened: activity.points.length
      ? `Sumbu-Y adalah trading value harian (log), ukuran bubble = kapitalisasi pasar; ${activity.truncated ? 'tampilan dibatasi 400 saham terlikuid (dinyatakan eksplisit).' : 'seluruh saham yang cocok ditampilkan.'}`
      : 'Filter terlalu ketat atau snapshot kosong.',
    whyItMatters: 'Memisahkan gerak harga pada likuiditas nyata dari gerak pada saham sepi — bubble besar di kanan atas adalah uang besar yang bergerak.',
    supportingEvidence: topMovers.map((p) => `${p.symbol} (${p.sector}): ${fmtPct(p.x)}, TV ${p.tradingValue.toLocaleString('id-ID')}`),
    riskContradiction: 'Satu sesi snapshot dapat didominasi aksi korporasi/berita sesaat; bubble besar bukan bukti kelanjutan tren.',
    investmentImplication: 'Gunakan peta ini untuk menemukan likuiditas & atensi — konfirmasi fundamental sebelum menindaklanjuti gerak ekstrem.',
    provenance: prov,
  };

  return { breadth: breadthAnalytics, quadrant: quadrantAnalytics, regime: regimeAnalytics, activity: activityAnalytics };
}
