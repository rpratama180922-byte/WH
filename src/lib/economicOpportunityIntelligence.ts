import type { StockSummary } from '../context/TerminalContext.tsx';

export interface EconIntelInput {
  stocks: StockSummary[];
  overview?: any | null;
  now?: string;
}

function n(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }
function pct(v: number | null) { return v == null ? 'INSUFFICIENT DATA' : `${v.toFixed(2)}%`; }

export function buildEconomicOpportunityIntelligence(input: EconIntelInput) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const idx = n(overview?.indices?.[0]?.changePct);
  const usd = n(overview?.usdIdr?.rate);

  const bySector = new Map<string, StockSummary[]>();
  for (const s of stocks) { const k = s.sectorName || 'Lainnya'; bySector.set(k, [...(bySector.get(k) ?? []), s]); }
  const sectorRows = Array.from(bySector.entries()).map(([sector, items]) => {
    const avgChg = items.reduce((a, s) => a + (n(s.changePct) ?? 0), 0) / Math.max(1, items.length);
    const avgDer = avg(items.map((s) => n((s as any).ratios?.der)));
    const avgRoe = avg(items.map((s) => n((s as any).ratios?.roePct)));
    return { sector, count: items.length, avgChangePct: avgChg, avgDer, avgRoe };
  }).sort((a,b)=>b.avgChangePct-a.avgChangePct);

  const beneficiaries = [...stocks].filter(s => (n(s.changePct) ?? -999) > 0).sort((a,b)=>(n(b.changePct)??0)-(n(a.changePct)??0)).slice(0,5).map(s=>({symbol:s.symbol, sector:s.sectorName, reason:`Change ${pct(n(s.changePct))}, ROE ${pct(n((s as any).ratios?.roePct))}`, confidence:'MEDIUM'}));
  const vulnerable = [...stocks].filter(s => (n(s.changePct) ?? 999) < 0).sort((a,b)=>(n(a.changePct)??0)-(n(b.changePct)??0)).slice(0,5).map(s=>({symbol:s.symbol, sector:s.sectorName, reason:`Change ${pct(n(s.changePct))}, DER ${pct(n((s as any).ratios?.der))}`, confidence:'MEDIUM'}));

  return {
    generatedAt: now,
    provenance: { source: 'Stocks + market overview (real snapshot)', method: 'Deterministic aggregation; no external policy/commodity/consensus feeds fabricated', period: 'Latest snapshot' },
    overview: {
      economicOpportunityScore: stocks.length ? Math.min(100, Math.max(0, 50 + (idx ?? 0) * 5)) : null,
      policyImpactExposure: 'INSUFFICIENT DATA',
      commoditySensitivityExposure: 'INSUFFICIENT DATA',
      marketExpectationGap: 'INSUFFICIENT DATA',
      industryBottleneckRisk: 'INSUFFICIENT DATA',
      narrativeMomentum: idx == null ? 'INSUFFICIENT DATA' : idx > 0 ? 'POSITIVE_PROXY' : 'NEGATIVE_PROXY',
      emergingThemes: sectorRows.slice(0,3).map(s=>`${s.sector} (price momentum proxy)`),
      beneficiaryIssuers: beneficiaries,
      vulnerableIssuers: vulnerable,
      uncertaintyWatchlist: ['Policy feed not connected', 'Commodity feed not connected', 'Analyst consensus not connected', 'Capacity/bottleneck dataset not connected'],
    },
    workspaces: {
      policyRadar: {
        status: 'INSUFFICIENT_DATA',
        note: 'Belum ada feed kebijakan bertanggal/status hukum terintegrasi. Tidak ada event kebijakan yang difabrikasi.',
        sampleFramework: ['Policy Event','Economic Variable','Industry Exposure','Issuer Exposure','Financial Impact','Investment Implication'],
      },
      commodityTransmission: {
        status: usd == null && idx == null ? 'INSUFFICIENT_DATA' : 'PARTIAL_PROXY',
        macro: { usdIdr: usd, ihsgChangePct: idx },
        sectorSensitivity: sectorRows.slice(0,8).map(r=>({ sector:r.sector, issuers:r.count, avgChangePct:r.avgChangePct, avgDer:r.avgDer, avgRoe:r.avgRoe, note:'Proxy dari snapshot pasar/rasio; bukan sensitivitas komoditas per-emiten.' })),
      },
      expectationDecomposition: {
        status: 'PARTIAL_PROXY',
        note: 'Dekomposisi penuh (earnings/multiple/risk premium/konsensus) butuh data forward/consensus. Ditampilkan proxy valuasi snapshot.',
        valuationProxy: [...stocks].filter(s=>n((s as any).ratios?.per)!=null).slice(0,10).map(s=>({ symbol:s.symbol, per:n((s as any).ratios?.per), pbv:n((s as any).ratios?.pbv), roePct:n((s as any).ratios?.roePct), changePct:n(s.changePct) })),
      },
      bottleneck: {
        status: 'INSUFFICIENT_DATA',
        note: 'Butuh data kapasitas/utilisasi/lead-time/impor per industri. Tidak disimpulkan dari permintaan saja.',
      },
      narrative: {
        status: 'INSUFFICIENT_DATA',
        note: 'Butuh pipeline berita bertanggal + topic clustering + price/volume confirmation. Saat ini hanya momentum harga sektor sebagai proxy lemah.',
        sectorMomentumProxy: sectorRows.slice(0,6).map(r=>({ sector:r.sector, avgChangePct:r.avgChangePct, signal:r.avgChangePct>1?'ACCELERATING_PROXY':r.avgChangePct<-1?'WEAKENING_PROXY':'NEUTRAL_PROXY' })),
      },
    },
  };
}

function avg(values: Array<number | null>) { const v = values.filter((x): x is number => x != null); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; }
