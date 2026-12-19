import type { StockSummary } from '../context/TerminalContext.tsx';

const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function buildMacroMarketTransmission(input: { stocks: StockSummary[]; overview?: any | null; now?: string }) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const idx = n(overview?.indices?.[0]?.changePct);
  const usd = n(overview?.usdIdr?.rate);

  const sectors = new Map<string, StockSummary[]>();
  for (const s of stocks) sectors.set(s.sectorName || 'Lainnya', [...(sectors.get(s.sectorName || 'Lainnya') ?? []), s]);
  const sectorRows = Array.from(sectors.entries()).map(([sector, items]) => {
    const changes = items.map(i => n(i.changePct)).filter((x): x is number => x != null);
    const avg = changes.length ? changes.reduce((a,b)=>a+b,0)/changes.length : null;
    const tv = items.map(i => n(i.tradingValue) ?? 0).reduce((a,b)=>a+b,0);
    return { sector, count: items.length, avgChangePct: avg, tradingValue: tv };
  }).sort((a,b)=>b.tradingValue-a.tradingValue);

  const macroTransmission = sectorRows.slice(0, 8).map((s) => ({
    sector: s.sector,
    macroDriver: 'USD/IDR / IHSG / Commodity (feed eksternal belum terhubung)',
    observedProxy: s.avgChangePct == null ? 'INSUFFICIENT DATA' : `${s.avgChangePct.toFixed(2)}% avg sector move (snapshot)`,
    transmission: 'Macro variable -> revenue/cost -> EBITDA/FCF/fair value (butuh model + exposure emiten)',
    confidence: 'LOW',
    status: 'PROXY_ONLY',
  }));

  const dislocations = sectorRows.slice(0, 8).map((s) => ({
    pair: `${s.sector} vs IHSG`,
    relation: idx == null || s.avgChangePct == null ? 'INSUFFICIENT DATA' : `Spread ${(s.avgChangePct - idx).toFixed(2)}% (same-day proxy)`,
    zScore: 'INSUFFICIENT DATA (butuh histori residual/cointegration)',
    hedgeRatio: 'INSUFFICIENT DATA (Kalman butuh seri historis)',
    status: 'PROXY_ONLY',
  }));

  const catalysts = [
    { catalyst: 'Commodity / FX / Rate macro shocks', source: 'DATA SOURCE REQUIRED', mechanism: 'Harga input/ekspor/biaya bunga -> margin -> FCF -> valuasi', impacted: sectorRows.slice(0,3).map(s=>s.sector).join(', ') || 'INSUFFICIENT DATA', confidence: 'INSUFFICIENT_DATA' },
  ];

  const totalTv = sectorRows.reduce((a,s)=>a+s.tradingValue,0);
  const liquidity = sectorRows.slice(0, 8).map((s) => ({
    sector: s.sector,
    metric: 'Trading value share / avg move (OHLCV proxy)',
    value: totalTv > 0 ? `${((s.tradingValue/totalTv)*100).toFixed(2)}% share` : 'INSUFFICIENT DATA',
    regime: 'OHLCV-DERIVED PROXY',
    note: 'Bid-ask/depth/order-book actual tidak tersedia.',
  }));

  const integrated = stocks.slice(0, 10).map((s) => {
    const sec = sectorRows.find(x=>x.sector === (s.sectorName || 'Lainnya'));
    return {
      symbol: s.symbol,
      sector: s.sectorName || 'Lainnya',
      macroTransmission: sec?.avgChangePct == null ? 'INSUFFICIENT DATA' : `Sector proxy ${sec.avgChangePct.toFixed(2)}%`,
      catalyst: 'DATA SOURCE REQUIRED',
      dislocation: 'INSUFFICIENT DATA',
      liquidity: 'OHLCV-DERIVED PROXY',
      valuationImplication: n((s as any).ratios?.per) == null ? 'INSUFFICIENT DATA' : `PER ${n((s as any).ratios?.per)?.toFixed(2)} (snapshot)`,
      researchPriority: clamp(50 + ((n(s.changePct) ?? 0) * 2), 0, 100),
      confidence: 'LOW',
    };
  }).sort((a,b)=>b.researchPriority-a.researchPriority);

  return {
    generatedAt: now,
    provenance: {
      source: 'Stock snapshot + market overview (real). External macro/commodity/order-book feeds not connected.',
      method: 'Deterministic orchestration/proxy. No fabricated macro series, no fake depth/spread, no causal claims.',
      period: 'Latest snapshot',
    },
    overview: {
      globalMacroRegime: 'INSUFFICIENT DATA',
      indonesiaMacroRegime: idx == null ? 'INSUFFICIENT DATA' : (idx >= 0 ? 'RISK-ON PROXY' : 'RISK-OFF PROXY'),
      commodityExposure: 'INSUFFICIENT DATA',
      crossAssetDislocations: 0,
      activeCatalysts: 0,
      liquidityCondition: 'OHLCV-DERIVED PROXY',
      mostExposedSectors: sectorRows.slice(0,3).map(s=>s.sector),
      mostAffectedIssuers: integrated.slice(0,3).map(x=>x.symbol),
      highestConviction: 0,
    },
    macroTransmission,
    dislocations,
    catalysts,
    liquidity,
    integrated,
    guards: [
      'ACTUAL MARKET DEPTH DATA NOT AVAILABLE',
      'External macro/commodity/yield/FX historical feeds not connected',
      'Cointegration/Kalman/structural-break models not computed (insufficient time-series)',
      'Catalyst propagation uses no fabricated news/events',
    ],
  };
}
