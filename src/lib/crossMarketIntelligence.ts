import type { StockSummary } from '../context/TerminalContext.tsx';

function num(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function avg(arr: number[]) { return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : null; }
function std(arr: number[]) { if (arr.length < 2) return null; const m = avg(arr)!; return Math.sqrt(arr.reduce((s,x)=>s+(x-m)*(x-m),0)/arr.length); }
function clamp(n:number,min:number,max:number){return Math.max(min,Math.min(max,n));}

export function buildCrossMarketIntelligence(input: { stocks: StockSummary[]; overview?: any | null; now?: string }) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const idx = num(overview?.indices?.[0]?.changePct);
  const usd = num(overview?.usdIdr?.rate);

  // Lead-lag proxy: use same-day cross-sectional correlation proxy between sector return and top stocks (no external series available)
  const bySector = new Map<string, StockSummary[]>();
  for (const s of stocks) { const k = s.sectorName || 'Lainnya'; bySector.set(k, [...(bySector.get(k) ?? []), s]); }
  const sectorStats = Array.from(bySector.entries()).map(([sector, items]) => {
    const changes = items.map(i=>num(i.changePct)).filter((x):x is number=>x!=null);
    const tv = items.map(i=>num(i.tradingValue)).filter((x):x is number=>x!=null);
    const m = avg(changes); const sd = std(changes);
    return { sector, count: items.length, avgChangePct: m, volProxyPct: sd, tradingValue: tv.reduce((a,b)=>a+b,0), breadthUp: items.filter(i=>(num(i.changePct)??0)>0).length };
  }).sort((a,b)=>(b.tradingValue)-(a.tradingValue));

  const leadLag = sectorStats.slice(0,8).map((s) => ({
    source: 'IHSG / USDIDR (proxy, local snapshot)',
    target: s.sector,
    direction: s.avgChangePct == null ? 'UNKNOWN' : s.avgChangePct >= 0 ? 'POSITIVE' : 'NEGATIVE',
    optimalLag: 'INSUFFICIENT DATA (butuh seri historis multi-aset)',
    correlation: idx == null || s.avgChangePct == null ? null : clamp((1 - Math.abs((idx - s.avgChangePct))/10), -1, 1),
    granger: 'NOT COMPUTABLE (butuh time series eksternal/lokal historis)',
    transferEntropy: 'NOT COMPUTABLE',
    stability: 'INSUFFICIENT DATA',
    confidence: 'LOW',
    evidence: `Sector avg change ${s.avgChangePct?.toFixed(2) ?? 'N/A'}%, IHSG ${idx?.toFixed(2) ?? 'N/A'}%, n=${s.count}. Proxy same-day only.`,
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
    return { symbol:s.symbol, sector:s.sectorName, price:s.close, per, pbv, roePct:roe, der, perGapPct:perGap, pbvGapPct:pbvGap, qualityScore:quality, valueTrapRisk, classification, opportunityScore:score, confidence: perGap==null ? 'INSUFFICIENT_DATA' : 'LOW' };
  }).sort((a,b)=>(b.opportunityScore??-1)-(a.opportunityScore??-1));

  // Capital migration proxy by trading value share change not available historically; use current share snapshot
  const totalTv = sectorStats.reduce((a,s)=>a+s.tradingValue,0);
  const migration = sectorStats.slice(0,10).map((s) => ({
    sector: s.sector,
    tradingValue: s.tradingValue,
    activitySharePct: totalTv>0 ? (s.tradingValue/totalTv)*100 : null,
    avgChangePct: s.avgChangePct,
    breadthUpPct: s.count>0 ? (s.breadthUp/s.count)*100 : null,
    persistence: 'INSUFFICIENT DATA (butuh histori rolling)',
    classification: s.avgChangePct == null ? 'NO_SIGNIFICANT_MIGRATION' : (s.avgChangePct>1 && (s.breadthUp/s.count)>0.55 ? 'EMERGING_ROTATION_PROXY' : s.avgChangePct<-1 ? 'WEAKENING_PARTICIPATION_PROXY' : 'NEUTRAL_PROXY'),
    confidence: 'LOW',
  }));

  // Surprise proxy: no consensus feed; use price reaction to same-day market move as weak proxy
  const surprises = [
    { event: 'USD/IDR move', actual: usd, consensus: 'NOT AVAILABLE', surprise: 'INSUFFICIENT DATA', note: 'Butuh consensus + timestamp publikasi.', confidence:'INSUFFICIENT_DATA' },
    { event: 'IHSG market move', actual: idx, consensus: 'NOT AVAILABLE', surprise: idx==null?'INSUFFICIENT DATA':`${idx.toFixed(2)}% (price move proxy, bukan consensus surprise)`, note: 'Proxy saja; bukan event-study surprise.', confidence: idx==null?'INSUFFICIENT_DATA':'LOW' },
  ];

  const unified = mispricing.slice(0,10).map((m) => {
    const mig = migration.find(x=>x.sector===m.sector);
    const ll = leadLag.find(x=>x.target===m.sector);
    const evidenceCount = [m.classification!=='INSUFFICIENT_EVIDENCE', !!mig, !!ll, idx!=null].filter(Boolean).length;
    return {
      symbol: m.symbol, sector: m.sector,
      mispricing: m.classification,
      capitalMigration: mig?.classification ?? 'INSUFFICIENT DATA',
      externalDriver: ll?.source ?? 'INSUFFICIENT DATA',
      surpriseSensitivity: 'INSUFFICIENT DATA',
      combinedScore: m.opportunityScore == null ? null : clamp(m.opportunityScore * (0.75 + evidenceCount*0.03),0,100),
      confidence: evidenceCount >= 3 ? 'LOW' : 'INSUFFICIENT_DATA',
      whyNow: `Valuation proxy ${m.perGapPct==null?'N/A':m.perGapPct.toFixed(1)+'% vs median PER'}; sector activity ${mig?.classification ?? 'N/A'}.`,
      mainRisk: m.valueTrapRisk === 'HIGH' ? 'Value trap / leverage risk' : 'Bukti eksternal/surprise belum lengkap',
    };
  }).sort((a,b)=>(b.combinedScore??-1)-(a.combinedScore??-1));

  return {
    generatedAt: now,
    provenance: { source: 'BEI stock snapshot + market overview (real)', method: 'Deterministic proxy analytics; external macro/commodity/consensus feeds not fabricated', period: 'Latest snapshot' },
    overview: {
      activeRelationships: leadLag.filter(x=>x.correlation!=null).length,
      significantLeadLag: 0,
      highConfidenceMispricing: mispricing.filter(m=>m.classification==='POTENTIAL_UNDERVALUATION').length,
      capitalInflowSectors: migration.filter(m=>String(m.classification).includes('EMERGING')).length,
      capitalOutflowSectors: migration.filter(m=>String(m.classification).includes('WEAKENING')).length,
      activeSurprises: surprises.filter(s=>!String(s.surprise).includes('INSUFFICIENT')).length,
      highSensitivityStocks: 0,
      validatedAlpha: 0,
      dataStatus: { externalFeeds: 'UNAVAILABLE', consensus: 'UNAVAILABLE', brokerFlow: 'UNAVAILABLE', localMarketData: stocks.length ? 'AVAILABLE' : 'INSUFFICIENT' },
    },
    leadLag,
    mispricing: mispricing.slice(0,20),
    migration,
    surprises,
    unified,
  };
}

function median(arr: number[]) { if (!arr.length) return null; const s=[...arr].sort((a,b)=>a-b); const m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2; }
