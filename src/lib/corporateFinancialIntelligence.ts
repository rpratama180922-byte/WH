import type { StockSummary } from '../context/TerminalContext.tsx';

type Num = number | null;
const n = (v: unknown): Num => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const pct = (v: Num, d = 2) => (v == null ? 'INSUFFICIENT DATA' : `${v.toFixed(d)}%`);

export interface CorporateFinancialIntelligence {
  symbol: string;
  generatedAt: string;
  provenance: { source: string; method: string; period: string; confidence: 'LOW' | 'MEDIUM' | 'INSUFFICIENT_DATA' };
  overview: {
    dependencyRisk: { score: Num; label: string; key: string };
    earningsPropagationExposure: { score: Num; label: string; key: string };
    financialDistressRisk: { score: Num; label: string; key: string };
    accountingAnomalyRisk: { score: Num; label: string; key: string };
    capitalAllocationEfficiency: { score: Num; label: string; key: string };
  };
  dependency: { items: Array<{ metric: string; value: string; evidence: string; status: string }>; note: string };
  propagation: { items: Array<{ metric: string; value: string; evidence: string; status: string }>; note: string };
  distress: { items: Array<{ metric: string; value: string; evidence: string; status: string }>; note: string };
  anomaly: { items: Array<{ metric: string; value: string; evidence: string; status: string }>; note: string };
  capitalAllocation: { items: Array<{ metric: string; value: string; evidence: string; status: string }>; note: string };
  assessment: { facts: string[]; calculated: string[]; estimates: string[]; limitations: string[]; implication: string };
}

export function buildCorporateFinancialIntelligence(input: { symbol: string; stock?: StockSummary | null; peers?: StockSummary[]; now?: string }): CorporateFinancialIntelligence {
  const stock = input.stock ?? null;
  const peers = (input.peers ?? []).filter((p) => p.symbol !== input.symbol);
  const r: any = stock?.ratios ?? {};
  const roe = n(r.roePct);
  const npm = n(r.npmPct);
  const der = n(r.der);
  const per = n(r.per);
  const pbv = n(r.pbv);
  const eps = n(r.eps);
  const dpr = n(r.dprPct);
  const dy = n(r.dividendYieldPct);
  const now = input.now ?? new Date().toISOString();

  const sectorPeers = peers.filter((p) => p.sectorName && p.sectorName === stock?.sectorName);
  const peerPers = sectorPeers.map((p) => n((p as any).ratios?.per)).filter((x): x is number => x != null && x > 0 && x < 200);
  const peerMedianPer = median(peerPers);

  // Dependency proxy (no supplier/customer disclosure graph available in snapshot)
  const depScore = stock ? 50 : null; // unknown without disclosures
  const dependency = {
    items: [
      { metric: 'Supplier concentration (HHI/disclosure)', value: 'INSUFFICIENT DATA', evidence: 'Butuh disclosure supplier/customer/segment dari laporan tahunan.', status: 'DATA_REQUIRED' },
      { metric: 'Customer concentration', value: 'INSUFFICIENT DATA', evidence: 'Butuh data pelanggan/kontrak.', status: 'DATA_REQUIRED' },
      { metric: 'Input cost / FX sensitivity proxy', value: stock?.sectorName ? `Sector: ${stock.sectorName} (proxy only)` : 'INSUFFICIENT DATA', evidence: 'Mapping sektoral saja; bukan sensitivitas biaya aktual per emiten.', status: 'PROXY' },
      { metric: 'Pricing power proxy (NPM)', value: pct(npm), evidence: 'Net Profit Margin snapshot sebagai proxy kasar; bukan pass-through historis.', status: npm == null ? 'INSUFFICIENT_DATA' : 'PROXY' },
      { metric: 'Leverage exposure (DER)', value: der == null ? 'INSUFFICIENT DATA' : der.toFixed(2), evidence: 'DER dari rasio snapshot.', status: der == null ? 'INSUFFICIENT_DATA' : 'OBSERVED' },
    ],
    note: 'Tidak ada nama supplier/pelanggan yang difabrikasi. Ketergantungan nyata butuh disclosure/laporan tahunan terstruktur.',
  };

  // Earnings propagation proxy (sector/peer only)
  const propagation = {
    items: [
      { metric: 'Sector peer universe', value: stock?.sectorName ? `${sectorPeers.length} peers di ${stock.sectorName}` : 'INSUFFICIENT DATA', evidence: 'Peer set dari sektor snapshot.', status: stock?.sectorName ? 'OBSERVED' : 'INSUFFICIENT_DATA' },
      { metric: 'Peer median PER', value: peerMedianPer == null ? 'INSUFFICIENT DATA' : peerMedianPer.toFixed(2), evidence: 'Median PER peer sektoral.', status: peerMedianPer == null ? 'INSUFFICIENT_DATA' : 'CALCULATED' },
      { metric: 'Earnings surprise / consensus', value: 'INSUFFICIENT DATA', evidence: 'Butuh data actual vs consensus + tanggal publikasi.', status: 'DATA_REQUIRED' },
      { metric: 'Cross-company propagation graph', value: 'INSUFFICIENT DATA', evidence: 'Butuh relasi supplier/customer/ownership terverifikasi; gunakan Knowledge Graph existing bila tersedia.', status: 'DATA_REQUIRED' },
      { metric: 'Event-study abnormal return', value: 'INSUFFICIENT DATA', evidence: 'Butuh event window + benchmark model.', status: 'DATA_REQUIRED' },
    ],
    note: 'Propagasi laba lintas emiten belum dihitung sebagai kausal; butuh event/relasi/data konsensus aktual.',
  };

  // Distress early warning proxy from ratios
  const distressFlags: string[] = [];
  if (der != null && der > 2) distressFlags.push('DER tinggi (>2)');
  if (roe != null && roe < 0) distressFlags.push('ROE negatif');
  if (npm != null && npm < 0) distressFlags.push('NPM negatif');
  if (stock && n(stock.changePct) != null && (n(stock.changePct) as number) < -5) distressFlags.push('Penurunan harga tajam (proxy tekanan pasar)');
  const distressScore = clamp(100 - (der != null ? Math.min(der, 5) * 10 : 20) - (roe != null && roe < 0 ? 20 : 0) - (npm != null && npm < 0 ? 20 : 0) + (roe != null && roe > 15 ? 10 : 0), 0, 100);
  const distress = {
    items: [
      { metric: 'Leverage (DER)', value: der == null ? 'INSUFFICIENT DATA' : der.toFixed(2), evidence: 'Rasio snapshot.', status: der == null ? 'INSUFFICIENT_DATA' : 'OBSERVED' },
      { metric: 'Profitability (ROE/NPM)', value: `ROE ${pct(roe)} / NPM ${pct(npm)}`, evidence: 'Rasio snapshot.', status: roe == null && npm == null ? 'INSUFFICIENT_DATA' : 'OBSERVED' },
      { metric: 'CFO vs Net Income / CCC / DSO / DIO', value: 'INSUFFICIENT DATA', evidence: 'Butuh time-series laporan arus kas/modal kerja per periode.', status: 'DATA_REQUIRED' },
      { metric: 'Debt maturity/refinancing risk', value: 'INSUFFICIENT DATA', evidence: 'Butuh jadwal jatuh tempo utang/covenant.', status: 'DATA_REQUIRED' },
      { metric: 'Distress proxy flags', value: distressFlags.length ? distressFlags.join('; ') : 'No major ratio red flag (proxy)', evidence: 'Rule-based proxy; bukan model survival terkalibrasi.', status: 'PROXY' },
    ],
    note: 'Ini early-warning proxy dari rasio snapshot, bukan probabilitas kebangkrutan. Model Cox/GB-survival butuh dataset historis berlabel + validasi out-of-sample.',
  };

  // Accounting anomaly proxy (uses available ratios; existing Beneish/Sloan engines remain source of truth where implemented)
  const anomalyFlags: string[] = [];
  if (npm != null && roe != null && npm > 25 && roe > 30) anomalyFlags.push('Profitabilitas sangat tinggi (perlu cek kualitas laba/kas)');
  if (per != null && per > 100) anomalyFlags.push('PER ekstrem (cek basis laba/one-off)');
  if (per != null && per < 0) anomalyFlags.push('PER negatif (rugi/perlu cek keberlanjutan)');
  const anomalyScore = clamp((anomalyFlags.length * 20) + (der != null && der > 3 ? 15 : 0), 0, 100);
  const anomaly = {
    items: [
      { metric: 'Beneish M / Sloan / accrual engines', value: 'USE EXISTING M02/M06 ENGINES', evidence: 'Jangan duplikasi; gunakan hasil Beneish/Sloan/quality score existing bila tersedia.', status: 'REUSE_EXISTING' },
      { metric: 'Cash conversion / revenue vs receivable trend', value: 'INSUFFICIENT DATA', evidence: 'Butuh multi-periode laporan keuangan.', status: 'DATA_REQUIRED' },
      { metric: 'Margin/expense anomaly vs peers', value: 'INSUFFICIENT DATA', evidence: 'Butuh histori margin peer & normalisasi.', status: 'DATA_REQUIRED' },
      { metric: 'Snapshot red flags (proxy)', value: anomalyFlags.length ? anomalyFlags.join('; ') : 'No obvious snapshot anomaly flag', evidence: 'Rule-based dari rasio snapshot; bukan tuduhan manipulasi.', status: 'PROXY' },
      { metric: 'Accounting policy/restatement check', value: 'INSUFFICIENT DATA', evidence: 'Butuh parsing disclosure/catatan atas laporan keuangan.', status: 'DATA_REQUIRED' },
    ],
    note: 'Red flags hanya indikator investigasi. Bukan tuduhan manipulasi akuntansi.',
  };

  // Capital allocation proxy
  const allocFlags: string[] = [];
  if (roe != null && roe >= 15) allocFlags.push('ROE sehat');
  if (dpr != null && dpr > 100) allocFlags.push('DPR >100% (risiko keberlanjutan dividen)');
  if (der != null && der > 2 && dpr != null && dpr > 50) allocFlags.push('Dividen/leverage perlu cek sumber dana');
  const allocScore = clamp((roe != null ? Math.min(roe, 30) * 2 : 20) + (npm != null ? Math.min(Math.max(npm, 0), 20) : 0) - (dpr != null && dpr > 100 ? 15 : 0) - (der != null && der > 2 ? 10 : 0), 0, 100);
  const capitalAllocation = {
    items: [
      { metric: 'ROE / NPM proxy', value: `ROE ${pct(roe)} / NPM ${pct(npm)}`, evidence: 'Rasio snapshot.', status: roe == null && npm == null ? 'INSUFFICIENT_DATA' : 'OBSERVED' },
      { metric: 'Incremental ROIC / reinvestment rate', value: 'INSUFFICIENT DATA', evidence: 'Butuh NOPAT & invested capital multi-periode.', status: 'DATA_REQUIRED' },
      { metric: 'Dividend policy (DPR / yield)', value: `DPR ${pct(dpr)} / Yield ${pct(dy)}`, evidence: 'Rasio snapshot.', status: dpr == null && dy == null ? 'INSUFFICIENT_DATA' : 'OBSERVED' },
      { metric: 'Buyback/acquisition effectiveness', value: 'INSUFFICIENT DATA', evidence: 'Butuh histori aksi korporasi/akuisisi dan harga buyback.', status: 'DATA_REQUIRED' },
      { metric: 'Allocation assessment (proxy)', value: allocFlags.length ? allocFlags.join('; ') : 'INSUFFICIENT DATA', evidence: 'Rule-based proxy; bukan penilaian manajemen final.', status: allocFlags.length ? 'PROXY' : 'INSUFFICIENT_DATA' },
    ],
    note: 'Penilaian alokasi modal penuh butuh ROIC incremental, WACC, dan histori penggunaan kas multi-periode.',
  };

  const overallConfidence = stock ? 'LOW' : 'INSUFFICIENT_DATA';
  return {
    symbol: input.symbol,
    generatedAt: now,
    provenance: { source: 'Stock snapshot/ratios (real) + existing M02 engine references', method: 'Deterministic proxy diagnostics; no fabricated disclosures/events/models', period: 'Latest snapshot', confidence: overallConfidence },
    overview: {
      dependencyRisk: { score: depScore, label: 'INSUFFICIENT DISCLOSURE', key: 'Dependency map butuh disclosure supplier/customer aktual.' },
      earningsPropagationExposure: { score: sectorPeers.length ? clamp(sectorPeers.length * 5, 0, 100) : null, label: sectorPeers.length ? 'PEER CONTEXT AVAILABLE' : 'INSUFFICIENT DATA', key: 'Propagation kausal/event-study butuh data event & relasi.' },
      financialDistressRisk: { score: clamp(100 - distressScore, 0, 100), label: distressFlags.length ? 'ELEVATED (PROXY)' : 'NO MAJOR RATIO FLAG (PROXY)', key: distressFlags[0] ?? 'Cek tren CFO/working capital/debt maturity.' },
      accountingAnomalyRisk: { score: anomalyScore, label: anomalyFlags.length ? 'RED FLAG (PROXY)' : 'NO OBVIOUS SNAPSHOT FLAG', key: anomalyFlags[0] ?? 'Gunakan Beneish/Sloan/accrual engine existing untuk konfirmasi.' },
      capitalAllocationEfficiency: { score: allocScore, label: allocScore >= 60 ? 'ADEQUATE (PROXY)' : 'MIXED/INSUFFICIENT (PROXY)', key: allocFlags[0] ?? 'Butuh incremental ROIC & histori alokasi modal.' },
    },
    dependency,
    propagation,
    distress,
    anomaly,
    capitalAllocation,
    assessment: {
      facts: [
        `Symbol ${input.symbol}${stock?.name ? ` (${stock.name})` : ''}.`,
        `Sector: ${stock?.sectorName ?? 'INSUFFICIENT DATA'}.`,
        `Snapshot ratios: PER ${per ?? 'N/A'}, PBV ${pbv ?? 'N/A'}, ROE ${pct(roe)}, DER ${der ?? 'N/A'}, DPR ${pct(dpr)}.`,
      ],
      calculated: [
        `Peer median PER (${stock?.sectorName ?? 'sector N/A'}): ${peerMedianPer?.toFixed(2) ?? 'INSUFFICIENT DATA'}.`,
        `Distress proxy score: ${distressScore.toFixed(1)}/100 (rule-based).`,
        `Capital allocation proxy score: ${allocScore.toFixed(1)}/100 (rule-based).`,
      ],
      estimates: [
        'Dependency/propagation/survival/true anomaly membutuhkan data disclosure, event, time-series, dan model tervalidasi.',
      ],
      limitations: [
        'Tidak ada data supplier/customer/consensus/debt-maturity/akuisisi terstruktur di snapshot ini.',
        'Tidak ada model survival/anomaly ML terkalibrasi yang dijalankan pada halaman ini.',
        'Red flags bukan tuduhan manipulasi; hasil proxy bukan rekomendasi transaksi.',
      ],
      implication: 'Gunakan sebagai layar investigasi awal; konfirmasi dengan laporan keuangan multi-periode, disclosure, Beneish/Sloan/Altman/Piotroski engine existing, dan Knowledge Graph.',
    },
  };
}

function median(arr: number[]) { if (!arr.length) return null; const s=[...arr].sort((a,b)=>a-b); const m=Math.floor(s.length/2); return s.length%2?s[m]:(s[m-1]+s[m])/2; }
