import type { StockSummary } from '../context/TerminalContext.tsx';

export interface WatchlistItemLike { symbol: string; name: string; targetBuyPrice: number | null; targetSellPrice?: number | null; note?: string | null; }
export interface AlertLike { id: string; symbol: string; conditionType: string; thresholdValue: number; isActive: boolean; }

export type MonitorEventType = 'ALERT_TRIGGER' | 'PRICE_NEAR_TARGET' | 'TECHNICAL_BREAKOUT' | 'MOMENTUM_SHIFT' | 'VALUATION_CHANGE' | 'FUNDAMENTAL_DETERIORATION' | 'LIQUIDITY_DETERIORATION' | 'FINANCIAL_DATA_UPDATE' | 'SECTOR_ROTATION' | 'DIVIDEND_EVENT' | 'THESIS_INVALIDATION';
export type EventSourceKind = 'ACTUAL_ALERT' | 'CALCULATED_SIGNAL' | 'SNAPSHOT_OBSERVATION';

export interface OpportunityEvent {
  id: string;
  timestamp: string; // ISO or date label
  ticker: string;
  eventType: MonitorEventType;
  severity: 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  affectedMetric: string;
  message: string;
  source: string;
  sourceKind: EventSourceKind;
}

function nowIso() { return new Date().toISOString(); }

function num(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v); }

export function buildOpportunityEvents(args: {
  watchlistItems: WatchlistItemLike[];
  alerts: AlertLike[];
  stockMap: Map<string, StockSummary>;
  sectorAvgChangeByName: Map<string, number>;
  theses?: Array<{ symbol: string | null; status: string; conviction: string; title: string; updatedAt?: string; createdAt?: string }>;
}): OpportunityEvent[] {
  const events: OpportunityEvent[] = [];
  const observedAt = nowIso();

  for (const item of args.watchlistItems) {
    const s = args.stockMap.get(item.symbol);
    if (!s) {
      events.push({ id: `missing-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'FINANCIAL_DATA_UPDATE', severity: 'MEDIUM', affectedMetric: 'market_snapshot', message: 'Data snapshot emiten tidak ditemukan pada market feed saat ini.', source: 'Market snapshot', sourceKind: 'SNAPSHOT_OBSERVATION' });
      continue;
    }

    // Actual alert triggers (evaluated now against actual saved rules)
    for (const al of args.alerts.filter((a) => a.symbol === item.symbol && a.isActive)) {
      const triggered =
        (al.conditionType === 'PRICE_BELOW' && s.close <= al.thresholdValue) ||
        (al.conditionType === 'PRICE_ABOVE' && s.close >= al.thresholdValue) ||
        (al.conditionType === 'RSI_BELOW' && num(s.technicals.rsi14) && s.technicals.rsi14 <= al.thresholdValue) ||
        (al.conditionType === 'RSI_ABOVE' && num(s.technicals.rsi14) && s.technicals.rsi14 >= al.thresholdValue);
      if (triggered) {
        events.push({ id: `alert-${al.id}`, timestamp: observedAt, ticker: item.symbol, eventType: 'ALERT_TRIGGER', severity: 'HIGH', affectedMetric: al.conditionType, message: `Aturan alert aktual TERPICU: ${al.conditionType} ${al.thresholdValue.toLocaleString('id-ID')} (nilai saat ini: ${al.conditionType.startsWith('PRICE') ? s.close.toLocaleString('id-ID') : (s.technicals.rsi14?.toFixed(1) ?? '—')}).`, source: 'Saved alert rule', sourceKind: 'ACTUAL_ALERT' });
      }
    }

    // Calculated signals (from current snapshot)
    if (item.targetBuyPrice != null && item.targetBuyPrice > 0) {
      const distPct = ((s.close - item.targetBuyPrice) / item.targetBuyPrice) * 100;
      if (s.close <= item.targetBuyPrice) {
        events.push({ id: `target-hit-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'ALERT_TRIGGER', severity: 'HIGH', affectedMetric: 'target_buy_price', message: `Harga ${s.close.toLocaleString('id-ID')} <= target beli ${item.targetBuyPrice.toLocaleString('id-ID')} (${distPct.toFixed(2)}%).`, source: 'Watchlist target (calculated vs live price)', sourceKind: 'CALCULATED_SIGNAL' });
      } else if (distPct <= 3) {
        events.push({ id: `near-target-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'PRICE_NEAR_TARGET', severity: 'MEDIUM', affectedMetric: 'target_buy_price', message: `Harga mendekati target beli: jarak ${distPct.toFixed(2)}% di atas target ${item.targetBuyPrice.toLocaleString('id-ID')}.`, source: 'Watchlist target (calculated vs live price)', sourceKind: 'CALCULATED_SIGNAL' });
      }
    }

    if (s.technicals.volumeBreakout) {
      events.push({ id: `volbreak-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'TECHNICAL_BREAKOUT', severity: 'MEDIUM', affectedMetric: 'volume_breakout', message: 'Volume breakout terdeteksi (>1.4x rata-rata 20 hari) pada snapshot teknikal saat ini.', source: 'Technical snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }
    if (s.technicals.goldenCross) {
      events.push({ id: `golden-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'TECHNICAL_BREAKOUT', severity: 'INFO', affectedMetric: 'golden_cross', message: 'Golden cross aktif (SMA50 > SMA200) pada snapshot teknikal saat ini.', source: 'Technical snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }
    if (s.technicals.deathCross) {
      events.push({ id: `death-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'MOMENTUM_SHIFT', severity: 'HIGH', affectedMetric: 'death_cross', message: 'Death cross aktif (SMA50 < SMA200) pada snapshot teknikal saat ini.', source: 'Technical snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }
    if (num(s.technicals.rsi14) && s.technicals.rsi14 <= 30) {
      events.push({ id: `rsi-os-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'MOMENTUM_SHIFT', severity: 'MEDIUM', affectedMetric: 'RSI14', message: `RSI14 oversold (${s.technicals.rsi14.toFixed(1)}).`, source: 'Technical snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }
    if (num(s.technicals.rsi14) && s.technicals.rsi14 >= 70) {
      events.push({ id: `rsi-ob-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'MOMENTUM_SHIFT', severity: 'MEDIUM', affectedMetric: 'RSI14', message: `RSI14 overbought (${s.technicals.rsi14.toFixed(1)}).`, source: 'Technical snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }

    const der = s.ratios?.der;
    if (num(der) && der > 2) {
      events.push({ id: `lev-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'FUNDAMENTAL_DETERIORATION', severity: 'MEDIUM', affectedMetric: 'DER', message: `Leverage tinggi: DER ${der.toFixed(2)}x (>2.0).`, source: 'Fundamental snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }
    const roe = s.ratios?.roePct;
    const nm = s.ratios?.netMarginPct;
    if ((num(roe) && roe < 0) || (num(nm) && nm < 0)) {
      events.push({ id: `loss-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'FUNDAMENTAL_DETERIORATION', severity: 'HIGH', affectedMetric: 'profitability', message: `Indikasi profitabilitas negatif (ROE ${num(roe) ? roe.toFixed(1) + '%' : '—'}, Net Margin ${num(nm) ? nm.toFixed(1) + '%' : '—'}).`, source: 'Fundamental snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }

    // Liquidity deterioration proxy: low trading value
    if (num(s.tradingValue) && s.tradingValue < 1_000_000_000) {
      events.push({ id: `liq-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'LIQUIDITY_DETERIORATION', severity: 'LOW', affectedMetric: 'trading_value', message: `Likuiditas rendah: nilai transaksi harian Rp ${(s.tradingValue / 1e9).toFixed(2)} miliar.`, source: 'Market snapshot', sourceKind: 'CALCULATED_SIGNAL' });
    }

    // Financial data update (snapshot observation)
    if (s.ratios?.asOfDate) {
      events.push({ id: `fupdate-${item.symbol}`, timestamp: s.ratios.asOfDate, ticker: item.symbol, eventType: 'FINANCIAL_DATA_UPDATE', severity: 'INFO', affectedMetric: 'financial_ratios_as_of', message: `Snapshot rasio keuangan tersedia per ${s.ratios.asOfDate}.`, source: s.sourceProvider || 'Market snapshot', sourceKind: 'SNAPSHOT_OBSERVATION' });
    }
    if (s.priceDate) {
      events.push({ id: `pupdate-${item.symbol}`, timestamp: s.priceDate, ticker: item.symbol, eventType: 'FINANCIAL_DATA_UPDATE', severity: 'INFO', affectedMetric: 'price_date', message: `Harga terakhir diperbarui ${s.priceDate} (close ${s.close.toLocaleString('id-ID')}, ${s.changePct.toFixed(2)}%).`, source: s.sourceProvider || 'Market snapshot', sourceKind: 'SNAPSHOT_OBSERVATION' });
    }

    // Sector rotation (calculated from current sector avg change)
    const secAvg = args.sectorAvgChangeByName.get(s.sectorName);
    if (num(secAvg)) {
      if (secAvg >= 1.5 || secAvg <= -1.5) {
        events.push({ id: `sector-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'SECTOR_ROTATION', severity: Math.abs(secAvg) >= 2.5 ? 'MEDIUM' : 'LOW', affectedMetric: 'sector_avg_change_pct', message: `Sektor ${s.sectorName} bergerak ${secAvg.toFixed(2)}% hari ini (konteks rotasi sektor, bukan sinyal transaksi).`, source: 'Sector snapshot (calculated)', sourceKind: 'CALCULATED_SIGNAL' });
      }
    }

    // Valuation change proxy: extreme PER/PBV (snapshot observation, not historical diff)
    const per = s.ratios?.per;
    if (num(per) && per > 0 && per < 8) {
      events.push({ id: `val-lowper-${item.symbol}`, timestamp: observedAt, ticker: item.symbol, eventType: 'VALUATION_CHANGE', severity: 'INFO', affectedMetric: 'PER', message: `PER snapshot rendah (${per.toFixed(2)}x). Ini observasi valuasi, bukan otomatis undervalued.`, source: 'Fundamental snapshot', sourceKind: 'SNAPSHOT_OBSERVATION' });
    }
  }

  // Thesis invalidation (from actual thesis records)
  for (const t of (args.theses ?? [])) {
    if (!t.symbol) continue;
    if (!args.watchlistItems.some((w) => w.symbol === t.symbol)) continue;
    if (t.status === 'INVALIDATED' || t.status === 'RETIRED' || t.conviction === 'LOW') {
      events.push({ id: `thesis-${t.symbol}-${t.title}`, timestamp: t.updatedAt || t.createdAt || observedAt, ticker: t.symbol, eventType: 'THESIS_INVALIDATION', severity: t.status === 'INVALIDATED' ? 'HIGH' : 'MEDIUM', affectedMetric: 'thesis_status', message: `Thesis "${t.title}" berstatus ${t.status} (conviction ${t.conviction}).`, source: 'Thesis record', sourceKind: 'SNAPSHOT_OBSERVATION' });
    }
  }

  const sevRank = { HIGH: 0, MEDIUM: 1, LOW: 2, INFO: 3 };
  return events.sort((a, b) => (sevRank[a.severity] - sevRank[b.severity]) || b.timestamp.localeCompare(a.timestamp));
}

// --- Intelligence Matrix ---
export interface MatrixRow {
  symbol: string;
  name: string;
  fundamentalQuality: number | null;
  valuation: number | null;
  momentum: number | null;
  liquidity: number | null;
  financialRisk: number | null; // higher = better (lower risk)
  sectorStrength: number | null;
  thesisStatus: 'ACTIVE' | 'WEAKENING' | 'INVALIDATED' | 'NO_THESIS';
  thesisLabel: string;
  alertsTriggered: number;
  totalScore: number | null;
}

function clampScore(v: number) { return Math.max(0, Math.min(100, Math.round(v))); }

function scoreHigherBetter(value: number | null, good: number, bad: number): number | null {
  if (!num(value)) return null;
  if (good === bad) return 50;
  const t = (value - bad) / (good - bad);
  return clampScore(t * 100);
}
function scoreLowerBetter(value: number | null, good: number, bad: number): number | null {
  if (!num(value)) return null;
  if (good === bad) return 50;
  const t = (bad - value) / (bad - good);
  return clampScore(t * 100);
}

export function buildWatchlistMatrix(args: {
  items: WatchlistItemLike[];
  stockMap: Map<string, StockSummary>;
  alerts: AlertLike[];
  sectorAvgChangeByName: Map<string, number>;
  theses?: Array<{ symbol: string | null; status: string; conviction: string; title: string }>;
}): MatrixRow[] {
  return args.items.map((item) => {
    const s = args.stockMap.get(item.symbol);
    const triggeredAlerts = args.alerts.filter((a) => a.symbol === item.symbol && a.isActive).filter((al) => {
      if (!s) return false;
      return (al.conditionType === 'PRICE_BELOW' && s.close <= al.thresholdValue) ||
        (al.conditionType === 'PRICE_ABOVE' && s.close >= al.thresholdValue) ||
        (al.conditionType === 'RSI_BELOW' && num(s.technicals.rsi14) && s.technicals.rsi14 <= al.thresholdValue) ||
        (al.conditionType === 'RSI_ABOVE' && num(s.technicals.rsi14) && s.technicals.rsi14 >= al.thresholdValue);
    }).length;

    const thesesFor = (args.theses ?? []).filter((t) => t.symbol === item.symbol);
    let thesisStatus: MatrixRow['thesisStatus'] = 'NO_THESIS';
    let thesisLabel = 'Tidak ada thesis';
    if (thesesFor.length) {
      const bad = thesesFor.find((t) => t.status === 'INVALIDATED' || t.status === 'RETIRED');
      const weak = thesesFor.find((t) => t.conviction === 'LOW' || t.status === 'REVIEW');
      if (bad) { thesisStatus = 'INVALIDATED'; thesisLabel = bad.title; }
      else if (weak) { thesisStatus = 'WEAKENING'; thesisLabel = weak.title; }
      else { thesisStatus = 'ACTIVE'; thesisLabel = thesesFor[0].title; }
    }

    if (!s) {
      return { symbol: item.symbol, name: item.name, fundamentalQuality: null, valuation: null, momentum: null, liquidity: null, financialRisk: null, sectorStrength: null, thesisStatus, thesisLabel, alertsTriggered: triggeredAlerts, totalScore: null };
    }

    const roe = s.ratios?.roePct ?? null;
    const nm = s.ratios?.netMarginPct ?? null;
    const fqParts = [scoreHigherBetter(roe, 20, -5), scoreHigherBetter(nm, 20, -5)].filter((v): v is number => v != null);
    const fundamentalQuality = fqParts.length ? clampScore(fqParts.reduce((a, b) => a + b, 0) / fqParts.length) : null;

    const per = s.ratios?.per ?? null;
    const pbv = s.ratios?.pbv ?? null;
    const valParts = [num(per) && per > 0 ? scoreLowerBetter(per, 8, 35) : null, num(pbv) && pbv > 0 ? scoreLowerBetter(pbv, 0.8, 5) : null].filter((v): v is number => v != null);
    // valuation score is a relative positioning score, not an "undervalued" verdict
    const valuation = valParts.length ? clampScore(valParts.reduce((a, b) => a + b, 0) / valParts.length) : null;

    const rsi = s.technicals.rsi14 ?? null;
    const mom20 = s.technicals.momentum20dPct ?? null;
    const momParts = [scoreHigherBetter(mom20, 10, -10), num(rsi) ? clampScore(100 - Math.abs(rsi - 55) * 2) : null].filter((v): v is number => v != null);
    const momentum = momParts.length ? clampScore(momParts.reduce((a, b) => a + b, 0) / momParts.length) : null;

    const tv = s.tradingValue;
    const liquidity = num(tv) ? clampScore(Math.log10(Math.max(1, tv)) / Math.log10(5_000_000_000_000) * 100) : null;

    const der = s.ratios?.der ?? null;
    const financialRisk = num(der) ? scoreLowerBetter(der, 0.3, 3) : null;

    const secAvg = args.sectorAvgChangeByName.get(s.sectorName);
    const sectorStrength = num(secAvg) ? scoreHigherBetter(secAvg, 2, -2) : null;

    const scoreParts = [fundamentalQuality, valuation, momentum, liquidity, financialRisk, sectorStrength].filter((v): v is number => v != null);
    const totalScore = scoreParts.length >= 3 ? clampScore(scoreParts.reduce((a, b) => a + b, 0) / scoreParts.length) : null;

    return { symbol: item.symbol, name: item.name, fundamentalQuality, valuation, momentum, liquidity, financialRisk, sectorStrength, thesisStatus, thesisLabel, alertsTriggered: triggeredAlerts, totalScore };
  });
}

export type MatrixSort = 'totalScore' | 'financialRisk' | 'momentum' | 'valuation' | 'fundamentalQuality' | 'alertsTriggered';

export function sortMatrix(rows: MatrixRow[], by: MatrixSort, dir: 'asc' | 'desc'): MatrixRow[] {
  const m = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = a[by] ?? -999;
    const bv = b[by] ?? -999;
    return m * ((av as number) - (bv as number));
  });
}

// Ranking snapshots (local, user-initiated only)
export type WatchlistRankingSnapshot = { savedAt: string; rows: Array<{ symbol: string; rank: number; totalScore: number | null }> };

export function loadWatchlistSnapshots(): WatchlistRankingSnapshot[] {
  try { const raw = localStorage.getItem('wr.watchlist.rankingSnapshots'); const p = raw ? JSON.parse(raw) : []; return Array.isArray(p) ? p : []; } catch { return []; }
}
export function saveWatchlistSnapshot(snap: WatchlistRankingSnapshot): WatchlistRankingSnapshot[] {
  const next = [...loadWatchlistSnapshots().filter((s) => s.savedAt !== snap.savedAt), snap].sort((a, b) => a.savedAt.localeCompare(b.savedAt)).slice(-30);
  localStorage.setItem('wr.watchlist.rankingSnapshots', JSON.stringify(next));
  return next;
}
