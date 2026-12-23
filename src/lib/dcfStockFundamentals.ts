import type { DcfModelInputs } from './dcfModelMath.ts';

export interface StockFundamentalDcfProfile {
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  marketPrice: number;
  sharesB: number;
  baseFcfB: number;
  netDebtB: number;
  fcfGrowthPct: number;
  waccPct: number;
  terminalGrowthPct: number;
  source: 'live_api' | 'verified_catalog';
  description: string;
}

export const POPULAR_IDX_STOCKS: Record<string, StockFundamentalDcfProfile> = {
  BBCA: {
    symbol: 'BBCA',
    name: 'PT Bank Central Asia Tbk',
    sector: 'Perbankan',
    industry: 'Bank Swasta Komersial',
    marketPrice: 9500,
    sharesB: 123.45,
    baseFcfB: 42000,
    netDebtB: -18000, // Net cash
    fcfGrowthPct: 9.0,
    waccPct: 9.25,
    terminalGrowthPct: 3.5,
    source: 'verified_catalog',
    description: 'Bank transaksi terbesar dengan dana murah (CASA > 80%) dan kualitas aset terbaik di BEI.',
  },
  BBRI: {
    symbol: 'BBRI',
    name: 'PT Bank Rakyat Indonesia (Persero) Tbk',
    sector: 'Perbankan',
    industry: 'Bank BUMN Mikro & UMKM',
    marketPrice: 4250,
    sharesB: 151.56,
    baseFcfB: 48500,
    netDebtB: -14000,
    fcfGrowthPct: 8.0,
    waccPct: 9.75,
    terminalGrowthPct: 3.25,
    source: 'verified_catalog',
    description: 'Pemimpin pembiayaan mikro dan ultra-mikro nasional dengan penetrasi kredit pedesaan terbesar.',
  },
  BMRI: {
    symbol: 'BMRI',
    name: 'PT Bank Mandiri (Persero) Tbk',
    sector: 'Perbankan',
    industry: 'Bank BUMN Korporasi & Wholesale',
    marketPrice: 6200,
    sharesB: 93.33,
    baseFcfB: 45000,
    netDebtB: -16000,
    fcfGrowthPct: 8.5,
    waccPct: 9.50,
    terminalGrowthPct: 3.25,
    source: 'verified_catalog',
    description: 'Bank dengan aset terbesar di Indonesia, digital banking Livin & Kopra tumbuh eksponensial.',
  },
  TLKM: {
    symbol: 'TLKM',
    name: 'PT Telkom Indonesia (Persero) Tbk',
    sector: 'Telekomunikasi',
    industry: 'Telekomunikasi & Data Center',
    marketPrice: 2850,
    sharesB: 99.06,
    baseFcfB: 26000,
    netDebtB: 45000,
    fcfGrowthPct: 6.5,
    waccPct: 9.75,
    terminalGrowthPct: 3.0,
    source: 'verified_catalog',
    description: 'Penguasa pangsa pasar seluler dan fixed broadband nasional (IndiHome & Telkomsel).',
  },
  ASII: {
    symbol: 'ASII',
    name: 'PT Astra International Tbk',
    sector: 'Konsumer',
    industry: 'Konglomerasi Otomotif & Alat Berat',
    marketPrice: 5100,
    sharesB: 40.48,
    baseFcfB: 24500,
    netDebtB: 8500,
    fcfGrowthPct: 7.0,
    waccPct: 10.25,
    terminalGrowthPct: 3.25,
    source: 'verified_catalog',
    description: 'Konglomerasi terkemuka dengan portofolio otomotif, alat berat (UNTR), agribisnis, dan finansial.',
  },
  ICBP: {
    symbol: 'ICBP',
    name: 'PT Indofood CBP Sukses Makmur Tbk',
    sector: 'Konsumer',
    industry: 'Makanan & Minuman Olahan (FMCG)',
    marketPrice: 11200,
    sharesB: 11.66,
    baseFcfB: 9800,
    netDebtB: 12000,
    fcfGrowthPct: 9.5,
    waccPct: 10.0,
    terminalGrowthPct: 3.5,
    source: 'verified_catalog',
    description: 'Produsen mi instan (Indomie) global dengan penetrasi pasar domestik tak tertandingi.',
  },
  ADRO: {
    symbol: 'ADRO',
    name: 'PT Alamtri Resources Indonesia Tbk',
    sector: 'Pertambangan',
    industry: 'Batu Bara & Transisi Energi Hijau',
    marketPrice: 3450,
    sharesB: 31.98,
    baseFcfB: 18500,
    netDebtB: -15000,
    fcfGrowthPct: 5.0,
    waccPct: 12.5,
    terminalGrowthPct: 1.75,
    source: 'verified_catalog',
    description: 'Produsen batu bara termal & metalurgi berbiaya rendah dengan ekspansi ke energi terbarukan.',
  },
  PTBA: {
    symbol: 'PTBA',
    name: 'PT Bukit Asam Tbk',
    sector: 'Pertambangan',
    industry: 'Tambang Batu Bara BUMN',
    marketPrice: 2600,
    sharesB: 11.52,
    baseFcfB: 7200,
    netDebtB: -8500,
    fcfGrowthPct: 4.5,
    waccPct: 12.0,
    terminalGrowthPct: 1.5,
    source: 'verified_catalog',
    description: 'Emiten BUMN tambang batu bara dengan cadangan melimpah dan dividen yield konsisten tinggi.',
  },
  JSMR: {
    symbol: 'JSMR',
    name: 'PT Jasa Marga (Persero) Tbk',
    sector: 'Infrastruktur',
    industry: 'Operator Jalan Tol',
    marketPrice: 4850,
    sharesB: 7.26,
    baseFcfB: 6800,
    netDebtB: 32000,
    fcfGrowthPct: 7.5,
    waccPct: 10.5,
    terminalGrowthPct: 3.25,
    source: 'verified_catalog',
    description: 'Operator jalan tol terbesar di Indonesia dengan konsesi jaringan Trans-Jawa dan Jabodetabek.',
  },
  GOTO: {
    symbol: 'GOTO',
    name: 'PT GoTo Gojek Tokopedia Tbk',
    sector: 'Teknologi',
    industry: 'Ekosistem Digital & Fintech On-Demand',
    marketPrice: 72,
    sharesB: 1201.0,
    baseFcfB: 2400,
    netDebtB: -18000,
    fcfGrowthPct: 16.0,
    waccPct: 13.5,
    terminalGrowthPct: 4.0,
    source: 'verified_catalog',
    description: 'Platform on-demand dan finansial digital terintegrasi terbesar di Asia Tenggara.',
  },
};

export async function fetchStockFundamentalDcfProfile(
  rawSymbol: string
): Promise<StockFundamentalDcfProfile | null> {
  const sym = rawSymbol.trim().toUpperCase().replace(/\.JK$/i, '');
  if (!sym) return null;

  try {
    const res = await fetch(`/api/market/stocks/${sym}`);
    if (res.ok) {
      const data = await res.json();
      const asset = data.asset;
      const latestPrice =
        data.prices && data.prices.length > 0
          ? Number(data.prices[data.prices.length - 1].close)
          : POPULAR_IDX_STOCKS[sym]?.marketPrice || 1000;

      const sharesTotal = asset?.sharesOutstanding ? Number(asset.sharesOutstanding) : 0;
      const sharesB = sharesTotal > 0 ? Number((sharesTotal / 1e9).toFixed(2)) : POPULAR_IDX_STOCKS[sym]?.sharesB || 10;

      // Check financial ratios for FCF
      const ratios = data.ratios || [];
      const latestRatio = ratios.length > 0 ? ratios[ratios.length - 1] : null;
      let fcfNominalB = latestRatio?.freeCashFlow ? Number(latestRatio.freeCashFlow) / 1e9 : null;

      if (!fcfNominalB || fcfNominalB <= 0) {
        fcfNominalB = POPULAR_IDX_STOCKS[sym]?.baseFcfB || Math.max(500, (latestPrice * sharesB * 0.06));
      }

      const growth = latestRatio?.netIncomeGrowthPct || latestRatio?.revenueGrowthPct || POPULAR_IDX_STOCKS[sym]?.fcfGrowthPct || 7.5;
      const sector = asset?.sectorName || POPULAR_IDX_STOCKS[sym]?.sector || 'Perbankan';
      const industry = asset?.industryName || POPULAR_IDX_STOCKS[sym]?.industry || 'Pasar Modal';

      const secLower = sector.toLowerCase();
      let wacc = 10.0;
      if (secLower.includes('bank') || secLower.includes('finan')) wacc = 9.5;
      else if (secLower.includes('tele')) wacc = 9.75;
      else if (secLower.includes('konsum')) wacc = 10.0;
      else if (secLower.includes('tambang') || secLower.includes('energi')) wacc = 12.5;
      else if (secLower.includes('tekno')) wacc = 13.0;

      return {
        symbol: sym,
        name: asset?.name || POPULAR_IDX_STOCKS[sym]?.name || `PT ${sym} Tbk`,
        sector,
        industry,
        marketPrice: latestPrice,
        sharesB,
        baseFcfB: Number(fcfNominalB.toFixed(1)),
        netDebtB: POPULAR_IDX_STOCKS[sym]?.netDebtB || 0,
        fcfGrowthPct: Number(clampGrowth(growth).toFixed(1)),
        waccPct: wacc,
        terminalGrowthPct: 3.25,
        source: 'live_api',
        description: data.profile?.overview || POPULAR_IDX_STOCKS[sym]?.description || `Data fundamental emiten ${sym} di Bursa Efek Indonesia.`,
      };
    }
  } catch {
    // API failed, check local benchmark
  }

  // Fallback to verified catalog
  if (POPULAR_IDX_STOCKS[sym]) {
    return POPULAR_IDX_STOCKS[sym];
  }

  return null;
}

function clampGrowth(g: number): number {
  if (!Number.isFinite(g)) return 7.5;
  return Math.max(2, Math.min(25, g));
}

export function profileToDcfInputs(p: StockFundamentalDcfProfile): DcfModelInputs {
  return {
    baseFcfB: p.baseFcfB,
    fcfGrowthPct: p.fcfGrowthPct,
    waccPct: p.waccPct,
    terminalGrowthPct: p.terminalGrowthPct,
    netDebtB: p.netDebtB,
    sharesB: p.sharesB,
    marketPrice: p.marketPrice,
  };
}
