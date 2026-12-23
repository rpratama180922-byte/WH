import type { InvestmentTheory, TheoryDomainId } from './investmentTheoriesTypes.ts';

export interface PracticeBridgeTarget {
  id: string;
  moduleCode: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  to: string;
  actionKind: 'route' | 'dcf_lab';
  ticker?: string;
}

const KNOWN_IDX_TICKERS = [
  'BBCA',
  'BBRI',
  'BMRI',
  'BBNI',
  'BRIS',
  'TLKM',
  'ISAT',
  'ASII',
  'UNTR',
  'ADRO',
  'PTBA',
  'ITMG',
  'INDF',
  'ICBP',
  'UNVR',
  'KLBF',
  'AMMN',
  'ANTM',
  'MDKA',
  'INCO',
  'GOTO',
  'CPIN',
  'JPFA',
  'SMGR',
  'INTP',
  'PWON',
  'BSDE',
  'CTRA',
  'AKRA',
  'PGAS',
  'JSMR',
  'EXCL',
];

const DOMAIN_DEFAULT_TICKER: Partial<Record<TheoryDomainId, string>> = {
  'value-fundamental': 'BBCA',
  'corporate-valuation': 'ICBP',
  'dividend-income': 'BBRI',
  'sharia-idx': 'BRIS',
  'islamic-finance-advanced': 'BRIS',
  'banking-basel': 'BMRI',
  'alternatives-commodities': 'ADRO',
  'geopolitics-energy': 'PTBA',
  'reits-realassets': 'PWON',
  'competitive-moat-strategy': 'BBCA',
  'forensic-accounting': 'KLBF',
  'credit-distressed': 'SMGR',
  'ma-event-driven': 'ISAT',
  'idx-structure': 'TLKM',
  'esg-sustainable': 'UNTR',
};

export function extractIdxTickerFromTheory(theory: InvestmentTheory): string {
  const hay = `${theory.idxExample} ${theory.title} ${theory.summary}`.toUpperCase();
  for (const ticker of KNOWN_IDX_TICKERS) {
    if (new RegExp(`\\b${ticker}\\b`).test(hay)) {
      return ticker;
    }
  }
  return DOMAIN_DEFAULT_TICKER[theory.domainId] ?? 'BBCA';
}

export function resolveTheoryPracticeBridges(theory: InvestmentTheory): PracticeBridgeTarget[] {
  const ticker = extractIdxTickerFromTheory(theory);
  const d = theory.domainId;
  const targets: PracticeBridgeTarget[] = [];

  if (
    d === 'value-fundamental' ||
    d === 'corporate-valuation' ||
    d === 'competitive-moat-strategy' ||
    d === 'ma-event-driven' ||
    d === 'forensic-accounting' ||
    d === 'private-equity-vc' ||
    theory.chartKind === 'dcf_compounding'
  ) {
    targets.push({
      id: 'eq-valuation',
      moduleCode: 'MOD 02',
      title: `Kalkulator Valuasi & DCF (${ticker})`,
      subtitle: `Uji nilai wajar ${ticker} secara langsung dengan data emiten BEI.`,
      ctaLabel: `Valuasi ${ticker}`,
      to: `/equity-research/valuation?symbol=${ticker}`,
      actionKind: 'route',
      ticker,
    });
    targets.push({
      id: 'inline-dcf',
      moduleCode: 'LAB TEORI',
      title: 'Praktikum DCF Interaktif di Halaman Ini',
      subtitle: 'Tarik profil emiten BEI, ubah WACC/g, dan ekspor memo riset 1 halaman.',
      ctaLabel: 'Buka Lab DCF',
      to: '#dcf-lab',
      actionKind: 'dcf_lab',
      ticker,
    });
    targets.push({
      id: 'eq-workbench',
      moduleCode: 'MOD 02',
      title: `Bedah Laporan Keuangan (${ticker})`,
      subtitle: 'Cek rasio ROIC, kualitas laba, dan arus kas bebas di Research Workbench.',
      ctaLabel: 'Buka Workbench',
      to: `/equity-research/workbench?symbol=${ticker}`,
      actionKind: 'route',
      ticker,
    });
  } else if (
    d === 'mpt-portfolio' ||
    d === 'risk-sizing' ||
    d === 'actuarial-pension' ||
    d === 'hedge-fund-strategies' ||
    d === 'etf-structured-products' ||
    d === 'tax-wealth' ||
    d === 'personal-finance-lifecycle'
  ) {
    targets.push({
      id: 'port-risk',
      moduleCode: 'MOD 05',
      title: 'Uji pada Portofolio Aktif',
      subtitle: 'Evaluasi VaR, drawdown, korelasi, dan eksposur risiko portofolio Anda.',
      ctaLabel: 'Analisis Risiko',
      to: '/portfolio-office/risk',
      actionKind: 'route',
    });
    targets.push({
      id: 'port-sim',
      moduleCode: 'MOD 05',
      title: 'Simulasi Alokasi & Stress Test',
      subtitle: 'Simulasikan bobot posisi dan ketahanan portofolio di berbagai skenario pasar.',
      ctaLabel: 'Buka Simulator',
      to: '/portfolio-office/simulator',
      actionKind: 'route',
    });
    targets.push({
      id: 'quant-val',
      moduleCode: 'MOD 03',
      title: 'Optimasi & Monte Carlo',
      subtitle: 'Bandingkan kurva efficient frontier dan simulasi jalur modal.',
      ctaLabel: 'Lab Optimasi',
      to: '/quant-studio/validation',
      actionKind: 'route',
    });
  } else if (
    d === 'quant-factor' ||
    d === 'ai-ml-finance' ||
    d === 'econophysics-complexity' ||
    d === 'econometrics-timeseries' ||
    d === 'algo-execution'
  ) {
    targets.push({
      id: 'mkt-screener',
      moduleCode: 'MOD 01',
      title: 'Kirim ke Screener Saham BEI',
      subtitle: 'Saring emiten BEI berdasarkan faktor fundamental, nilai, dan momentum.',
      ctaLabel: 'Buka Screener',
      to: '/market-opportunity/screener',
      actionKind: 'route',
    });
    targets.push({
      id: 'quant-val',
      moduleCode: 'MOD 03',
      title: 'Uji Faktor & Backtest Historis',
      subtitle: 'Validasi sinyal di Quant Studio melalui walk-forward & faktor riset.',
      ctaLabel: 'Quant Studio',
      to: '/quant-studio/validation',
      actionKind: 'route',
    });
    targets.push({
      id: 'quant-econ',
      moduleCode: 'MOD 03',
      title: 'Lab Ekonometrika & Runtun Waktu',
      subtitle: 'Eksplorasi kointegrasi, stasioneritas, dan model regresi kuantitatif.',
      ctaLabel: 'Lab Ekonometrika',
      to: '/quant-studio/econometrics',
      actionKind: 'route',
    });
  } else if (d === 'technical-price' || d === 'microstructure-smartmoney') {
    targets.push({
      id: 'quant-tech',
      moduleCode: 'MOD 03',
      title: 'Chart Teknikal & Indikator BEI',
      subtitle: `Amati aksi harga, volume, dan sinyal indikator teknikal pada ${ticker}.`,
      ctaLabel: 'Chart Teknikal',
      to: '/quant-studio/technical',
      actionKind: 'route',
      ticker,
    });
    targets.push({
      id: 'smart-money',
      moduleCode: 'MOD 04',
      title: 'Lacak Aliran Dana & Smart Money',
      subtitle: 'Analisis akumulasi/distribusi broker, order flow, dan peta likuiditas.',
      ctaLabel: 'Smart Money Lab',
      to: `/smart-money-lab/${ticker}`,
      actionKind: 'route',
      ticker,
    });
    targets.push({
      id: 'mkt-screener',
      moduleCode: 'MOD 01',
      title: 'Saring Saham Berlikuiditas Tinggi',
      subtitle: 'Temukan emiten aktif dengan spread rapat dan momentum terukur.',
      ctaLabel: 'Buka Screener',
      to: '/market-opportunity/screener',
      actionKind: 'route',
    });
  } else if (d === 'dividend-income' || d === 'sharia-idx' || d === 'islamic-finance-advanced' || d === 'esg-sustainable') {
    targets.push({
      id: 'mkt-dividends',
      moduleCode: 'MOD 01',
      title: 'Kalender & Yield Dividen BEI',
      subtitle: `Bandingkan yield dividen, payout ratio, dan konsistensi arus kas (${ticker}).`,
      ctaLabel: 'Papan Dividen',
      to: '/market-opportunity/dividends',
      actionKind: 'route',
      ticker,
    });
    targets.push({
      id: 'mkt-screener',
      moduleCode: 'MOD 01',
      title: 'Saring Saham Syariah / ESG / Dividen',
      subtitle: 'Filter emiten BEI sesuai kriteria rasio utang, dividen, dan valuasi.',
      ctaLabel: 'Buka Screener',
      to: '/market-opportunity/screener',
      actionKind: 'route',
    });
    targets.push({
      id: 'eq-val',
      moduleCode: 'MOD 02',
      title: `Cek Profil & Tata Kelola (${ticker})`,
      subtitle: `Tinjau fundamental dan keberlanjutan bisnis emiten ${ticker}.`,
      ctaLabel: `Riset ${ticker}`,
      to: `/equity-research/workspace?symbol=${ticker}`,
      actionKind: 'route',
      ticker,
    });
  } else if (
    d === 'fixed-income' ||
    d === 'credit-distressed' ||
    d === 'derivatives-options' ||
    d === 'banking-basel' ||
    d === 'macro-monetary' ||
    d === 'fx-global-macro' ||
    d === 'emerging-markets' ||
    d === 'secular-demographics' ||
    d === 'geopolitics-energy'
  ) {
    targets.push({
      id: 'fixed-income',
      moduleCode: 'MOD 03',
      title: 'Lab Obligasi SBN & Derivatif',
      subtitle: 'Hitung yield, durasi, konveksitas, dan sensitivitas suku bunga.',
      ctaLabel: 'Lab Obligasi',
      to: '/quant-studio/fixed-income',
      actionKind: 'route',
    });
    targets.push({
      id: 'mkt-sectors',
      moduleCode: 'MOD 01',
      title: 'Peta Sektor & Transmisi Makro',
      subtitle: 'Lihat rotasi sektoral BEI terhadap pergerakan suku bunga, komoditas, & kurs.',
      ctaLabel: 'Rotasi Sektor',
      to: '/market-opportunity/sectors',
      actionKind: 'route',
    });
    targets.push({
      id: 'eq-credit',
      moduleCode: 'MOD 02',
      title: `Audit Kesehatan Neraca (${ticker})`,
      subtitle: `Periksa rasio utang, solvabilitas, dan valuasi emiten ${ticker}.`,
      ctaLabel: `Audit ${ticker}`,
      to: `/equity-research/valuation?symbol=${ticker}`,
      actionKind: 'route',
      ticker,
    });
  } else {
    // behavioral, game-theory-markets, corporate-governance, idx-structure, alternatives-commodities, reits-realassets, digital-assets-defi
    targets.push({
      id: 'dec-behavior',
      moduleCode: 'MOD 06',
      title: 'Audit Bias Perilaku & Keputusan',
      subtitle: 'Evaluasi disiplin keputusan portofolio dan hindari bias emosional.',
      ctaLabel: 'Behavioral Analytics',
      to: '/decision-command/behavioral-analytics',
      actionKind: 'route',
    });
    targets.push({
      id: 'dec-journal',
      moduleCode: 'MOD 06',
      title: 'Catat Tesis di Jurnal Keputusan',
      subtitle: 'Dokumentasikan alasan masuk/keluar sebelum mengeksekusi transaksi.',
      ctaLabel: 'Jurnal Keputusan',
      to: '/decision-command/journal',
      actionKind: 'route',
    });
    targets.push({
      id: 'eq-research',
      moduleCode: 'MOD 02',
      title: `Validasi Data Emiten (${ticker})`,
      subtitle: `Konfirmasi hipotesis dengan fakta laporan keuangan ${ticker}.`,
      ctaLabel: `Riset ${ticker}`,
      to: `/equity-research/workspace?symbol=${ticker}`,
      actionKind: 'route',
      ticker,
    });
  }

  return targets;
}

export type FormulaCategory =
  | 'Valuasi & Fundamental'
  | 'Portofolio & Risiko'
  | 'Kredit & Kesehatan'
  | 'Kinerja & Kuantitatif';

export interface FormulaVariableSpec {
  symbol: string;
  name: string;
  unit: string;
  meaning: string;
}

export interface FormulaInputSpec {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface FormulaCheatItem {
  id: string;
  code: string;
  name: string;
  category: FormulaCategory;
  relatedTheoryId: string;
  formulaExpr: string;
  unit: string;
  benchmarkNote: string;
  variables: FormulaVariableSpec[];
  inputs: FormulaInputSpec[];
  evaluate: (vals: Record<string, number>) => {
    valueLabel: string;
    verdict: string;
    tone: 'positive' | 'neutral' | 'negative';
  };
}

export const FORMULA_CATEGORIES: FormulaCategory[] = [
  'Valuasi & Fundamental',
  'Portofolio & Risiko',
  'Kredit & Kesehatan',
  'Kinerja & Kuantitatif',
];

export const FORMULA_CHEATSHEET: FormulaCheatItem[] = [
  {
    id: 'margin-of-safety',
    code: 'VAL-01',
    name: 'Margin of Safety (Graham)',
    category: 'Valuasi & Fundamental',
    relatedTheoryId: 'theory-0001',
    formulaExpr: 'MoS = ((V_intrinsik - P_pasar) / V_intrinsik) × 100%',
    unit: '%',
    benchmarkNote: 'Standar konservatif value investing BEI: >= 25% untuk bluechip, >= 35% untuk siklikal.',
    variables: [
      { symbol: 'V_intrinsik', name: 'Nilai Intrinsik', unit: 'Rp/lembar', meaning: 'Estimasi nilai wajar dari DCF/DDM/aset bersih.' },
      { symbol: 'P_pasar', name: 'Harga Pasar', unit: 'Rp/lembar', meaning: 'Harga transaksi saham saat ini di BEI.' },
    ],
    inputs: [
      { key: 'intrinsic', label: 'Nilai Intrinsik', unit: 'Rp', min: 50, max: 100_000, step: 50, defaultValue: 11_500 },
      { key: 'price', label: 'Harga Pasar', unit: 'Rp', min: 50, max: 100_000, step: 50, defaultValue: 8_500 },
    ],
    evaluate: (v) => {
      const iv = v.intrinsic ?? 11_500;
      const p = v.price ?? 8_500;
      if (iv <= 0) {
        return { valueLabel: 'N/A', verdict: 'Nilai intrinsik harus > 0', tone: 'negative' };
      }
      const mos = ((iv - p) / iv) * 100;
      return {
        valueLabel: `${mos.toFixed(1)}%`,
        verdict:
          mos >= 25
            ? 'Diskon atraktif (memenuhi margin pengaman)'
            : mos >= 0
              ? 'Diskon tipis — pantau sensitivitas asumsi'
              : 'Premium di atas nilai wajar',
        tone: mos >= 25 ? 'positive' : mos >= 0 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'wacc',
    code: 'VAL-02',
    name: 'WACC (Biaya Modal Rata-rata Tertimbang)',
    category: 'Valuasi & Fundamental',
    relatedTheoryId: 'theory-1011',
    formulaExpr: 'WACC = (E/V)·Ke + (D/V)·Kd·(1 - Tax)',
    unit: '%',
    benchmarkNote: 'Di Indonesia, WACC emiten besar non-bank umumnya berada pada kisaran 9,5%–13,5%.',
    variables: [
      { symbol: 'E/V', name: 'Bobot Ekuitas', unit: '%', meaning: 'Proporsi kapitalisasi pasar terhadap total nilai modal.' },
      { symbol: 'Ke', name: 'Biaya Ekuitas', unit: '%', meaning: 'Imbal hasil yang disyaratkan pemegang saham (via CAPM).' },
      { symbol: 'Kd', name: 'Biaya Utang Bruto', unit: '%', meaning: 'Suku bunga rata-rata pinjaman perusahaan sebelum pajak.' },
      { symbol: 'Tax', name: 'Tarif Pajak Efektif', unit: '%', meaning: 'Umumnya ~22% tarif PPh Badan Indonesia.' },
    ],
    inputs: [
      { key: 'eqWeight', label: 'Bobot Ekuitas', unit: '%', min: 10, max: 100, step: 5, defaultValue: 75 },
      { key: 'ke', label: 'Biaya Ekuitas (Ke)', unit: '%', min: 4, max: 30, step: 0.25, defaultValue: 12.0 },
      { key: 'kd', label: 'Biaya Utang (Kd)', unit: '%', min: 2, max: 20, step: 0.25, defaultValue: 8.0 },
      { key: 'tax', label: 'Pajak Efektif', unit: '%', min: 0, max: 40, step: 1, defaultValue: 22 },
    ],
    evaluate: (v) => {
      const wE = Math.min(100, Math.max(0, v.eqWeight ?? 75)) / 100;
      const wD = 1 - wE;
      const ke = v.ke ?? 12;
      const kd = v.kd ?? 8;
      const tax = Math.min(99, Math.max(0, v.tax ?? 22)) / 100;
      const wacc = wE * ke + wD * kd * (1 - tax);
      return {
        valueLabel: `${wacc.toFixed(2)}%`,
        verdict:
          wacc <= 10.5
            ? 'Biaya modal efisien — mendukung valuasi tinggi'
            : wacc <= 13.5
              ? 'Rentang normal emiten Indonesia'
              : 'Biaya modal tinggi — proyek butuh ROIC > WACC',
        tone: wacc <= 10.5 ? 'positive' : wacc <= 13.5 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'gordon-ddm',
    code: 'VAL-03',
    name: 'Gordon Growth Model (DDM)',
    category: 'Valuasi & Fundamental',
    relatedTheoryId: 'theory-1101',
    formulaExpr: 'P_0 = D_1 / (r - g)',
    unit: 'Rp/lembar',
    benchmarkNote: 'Syarat mutlak: tingkat diskonto (r) harus lebih tinggi daripada pertumbuhan dividen abadi (g).',
    variables: [
      { symbol: 'D_1', name: 'Dividen Tahun Depan', unit: 'Rp/lembar', meaning: 'D_0 × (1 + g) ekspektasi dividen per saham.' },
      { symbol: 'r', name: 'Required Return', unit: '%', meaning: 'Biaya ekuitas yang diharapkan investor.' },
      { symbol: 'g', name: 'Pertumbuhan Abadi', unit: '%', meaning: 'Laju pertumbuhan dividen jangka panjang (<= inflasi/PDB nominal).' },
    ],
    inputs: [
      { key: 'd1', label: 'Dividen Tahun Depan (D1)', unit: 'Rp', min: 10, max: 5_000, step: 10, defaultValue: 320 },
      { key: 'r', label: 'Tingkat Diskonto (r)', unit: '%', min: 5, max: 25, step: 0.25, defaultValue: 10.5 },
      { key: 'g', label: 'Pertumbuhan Abadi (g)', unit: '%', min: 0, max: 12, step: 0.25, defaultValue: 5.0 },
    ],
    evaluate: (v) => {
      const d1 = v.d1 ?? 320;
      const r = (v.r ?? 10.5) / 100;
      const g = (v.g ?? 5.0) / 100;
      if (r <= g) {
        return { valueLabel: 'Tak Terdefinisi', verdict: 'Gagal: r wajib lebih besar dari g', tone: 'negative' };
      }
      const val = d1 / (r - g);
      return {
        valueLabel: `Rp ${Math.round(val).toLocaleString('id-ID')}`,
        verdict: `Implied yield D1 = ${((d1 / val) * 100).toFixed(2)}% (spread r-g = ${((r - g) * 100).toFixed(2)}%)`,
        tone: 'positive',
      };
    },
  },
  {
    id: 'peg-ratio',
    code: 'VAL-04',
    name: 'PEG Ratio (Peter Lynch)',
    category: 'Valuasi & Fundamental',
    relatedTheoryId: 'theory-0041',
    formulaExpr: 'PEG = (PER) / (CAGR Laba per Saham × 100)',
    unit: 'x',
    benchmarkNote: 'PEG < 1,0x sering dianggap growth-at-a-reasonable-price (GARP); > 2,0x tergolong mahal.',
    variables: [
      { symbol: 'PER', name: 'Price-to-Earnings', unit: 'x', meaning: 'Rasio harga saham terhadap laba per saham tahunan.' },
      { symbol: 'g_EPS', name: 'Pertumbuhan EPS', unit: '%/thn', meaning: 'Proyeksi pertumbuhan laba tahunan 3–5 tahun.' },
    ],
    inputs: [
      { key: 'per', label: 'Rasio PER', unit: 'x', min: 1, max: 80, step: 0.5, defaultValue: 14 },
      { key: 'epsGrowth', label: 'Pertumbuhan EPS', unit: '%', min: 1, max: 60, step: 0.5, defaultValue: 16 },
    ],
    evaluate: (v) => {
      const per = v.per ?? 14;
      const g = v.epsGrowth ?? 16;
      if (g <= 0) {
        return { valueLabel: 'N/A', verdict: 'Pertumbuhan EPS harus > 0%', tone: 'negative' };
      }
      const peg = per / g;
      return {
        valueLabel: `${peg.toFixed(2)}x`,
        verdict:
          peg < 1
            ? 'Atraktif (GARP — pertumbuhan lebih cepat dari valuasi)'
            : peg <= 1.5
              ? 'Wajar (harga seimbang dengan pertumbuhan)'
              : 'Mahal relatif terhadap pertumbuhan laba',
        tone: peg < 1 ? 'positive' : peg <= 1.5 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'eva-roic-spread',
    code: 'VAL-05',
    name: 'ROIC - WACC Spread (Value Creation)',
    category: 'Valuasi & Fundamental',
    relatedTheoryId: 'theory-1031',
    formulaExpr: 'EVA = (ROIC - WACC) × Invested Capital',
    unit: 'Miliar Rp',
    benchmarkNote: 'Pertumbuhan penjualan hanya menciptakan nilai bagi pemegang saham jika ROIC > WACC.',
    variables: [
      { symbol: 'ROIC', name: 'Return on Invested Capital', unit: '%', meaning: 'NOPAT dibagi total modal kerja & aset tetap produktif.' },
      { symbol: 'WACC', name: 'Biaya Modal', unit: '%', meaning: 'Biaya kesempatan rata-rata modal utang & ekuitas.' },
      { symbol: 'IC', name: 'Invested Capital', unit: 'Miliar Rp', meaning: 'Total modal operasional yang ditanam di bisnis.' },
    ],
    inputs: [
      { key: 'roic', label: 'ROIC', unit: '%', min: 0, max: 60, step: 0.5, defaultValue: 18 },
      { key: 'wacc', label: 'WACC', unit: '%', min: 4, max: 25, step: 0.5, defaultValue: 11 },
      { key: 'ic', label: 'Invested Capital', unit: 'M Rp', min: 100, max: 500_000, step: 500, defaultValue: 50_000 },
    ],
    evaluate: (v) => {
      const spread = (v.roic ?? 18) - (v.wacc ?? 11);
      const eva = (spread / 100) * (v.ic ?? 50_000);
      return {
        valueLabel: `${spread >= 0 ? '+' : ''}${spread.toFixed(1)}% (EVA Rp ${Math.round(eva).toLocaleString('id-ID')} M)`,
        verdict:
          spread > 3
            ? 'Pencipta nilai kuat — indikasi moat ekonomi positif'
            : spread >= 0
              ? 'Impas — nilai tambah ekonomi tipis'
              : 'Penghancur nilai (ROIC di bawah biaya modal)',
        tone: spread > 3 ? 'positive' : spread >= 0 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'capm',
    code: 'PRT-01',
    name: 'CAPM (Capital Asset Pricing Model)',
    category: 'Portofolio & Risiko',
    relatedTheoryId: 'theory-0111',
    formulaExpr: 'E(R_i) = R_f + β_i · (E(R_m) - R_f)',
    unit: '%',
    benchmarkNote: 'Gunakan yield SBN 10Y (~6,5%–7,0%) sebagai Rf dan ekspektasi IHSG (~11%–12%) sebagai E(Rm).',
    variables: [
      { symbol: 'R_f', name: 'Risk-Free Rate', unit: '%', meaning: 'Imbal hasil obligasi negara SBN 10 tahun bebas gagal bayar.' },
      { symbol: 'β_i', name: 'Beta Saham', unit: 'x', meaning: 'Sensitivitas pergerakan saham relatif terhadap IHSG.' },
      { symbol: 'E(R_m)', name: 'Return Pasar (IHSG)', unit: '%', meaning: 'Ekspektasi imbal hasil tahunan indeks pasar.' },
    ],
    inputs: [
      { key: 'rf', label: 'Yield SBN 10Y (Rf)', unit: '%', min: 2, max: 12, step: 0.25, defaultValue: 6.75 },
      { key: 'beta', label: 'Beta Saham (β)', unit: 'x', min: 0.1, max: 3.0, step: 0.05, defaultValue: 1.1 },
      { key: 'rm', label: 'Ekspektasi IHSG (Rm)', unit: '%', min: 6, max: 20, step: 0.25, defaultValue: 11.75 },
    ],
    evaluate: (v) => {
      const rf = v.rf ?? 6.75;
      const beta = v.beta ?? 1.1;
      const rm = v.rm ?? 11.75;
      const erp = rm - rf;
      const er = rf + beta * erp;
      return {
        valueLabel: `${er.toFixed(2)}% / thn`,
        verdict: `Premi risiko saham = ${(beta * erp).toFixed(2)}% (ERP pasar ${erp.toFixed(2)}%)`,
        tone: er > rf ? 'positive' : 'negative',
      };
    },
  },
  {
    id: 'sharpe-ratio',
    code: 'PRT-02',
    name: 'Sharpe Ratio (Return per Unit Risiko)',
    category: 'Portofolio & Risiko',
    relatedTheoryId: 'theory-0121',
    formulaExpr: 'Sharpe = (R_p - R_f) / σ_p',
    unit: 'rasio',
    benchmarkNote: 'Sharpe > 1,0 sangat baik; 0,5–1,0 wajar; < 0,5 berarti imbal hasil belum sepadan volatilitasnya.',
    variables: [
      { symbol: 'R_p', name: 'Return Portofolio', unit: '%/thn', meaning: 'Imbal hasil tahunan rata-rata portofolio.' },
      { symbol: 'R_f', name: 'Aset Bebas Risiko', unit: '%/thn', meaning: 'Imbal hasil pasar uang / SBN jangka pendek.' },
      { symbol: 'σ_p', name: 'Volatilitas Tahunan', unit: '%', meaning: 'Standar deviasi return portofolio per tahun.' },
    ],
    inputs: [
      { key: 'rp', label: 'Return Portofolio (Rp)', unit: '%', min: -30, max: 60, step: 0.5, defaultValue: 17.5 },
      { key: 'rf', label: 'Suku Bunga Bebas Risiko (Rf)', unit: '%', min: 1, max: 12, step: 0.25, defaultValue: 6.0 },
      { key: 'vol', label: 'Volatilitas Tahunan (σ)', unit: '%', min: 2, max: 60, step: 0.5, defaultValue: 13.5 },
    ],
    evaluate: (v) => {
      const vol = v.vol ?? 13.5;
      if (vol <= 0) {
        return { valueLabel: 'N/A', verdict: 'Volatilitas wajib > 0%', tone: 'negative' };
      }
      const sharpe = ((v.rp ?? 17.5) - (v.rf ?? 6.0)) / vol;
      return {
        valueLabel: sharpe.toFixed(2),
        verdict:
          sharpe >= 1
            ? 'Efisiensi risiko prima (Sharpe >= 1,0)'
            : sharpe >= 0.5
              ? 'Efisiensi risiko cukup sehat'
              : 'Kurang efisien — pertimbangkan diversifikasi',
        tone: sharpe >= 1 ? 'positive' : sharpe >= 0.5 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'kelly-criterion',
    code: 'RSK-01',
    name: 'Kelly Criterion & Half-Kelly Sizing',
    category: 'Portofolio & Risiko',
    relatedTheoryId: 'theory-0901',
    formulaExpr: 'f* = (p · b - q) / b = p - (1 - p) / b',
    unit: '% modal',
    benchmarkNote: 'Praktisi institusi memakai Half-Kelly (0,5 × f*) atau Quarter-Kelly untuk menghindari volatilitas ekstrem.',
    variables: [
      { symbol: 'p', name: 'Peluang Menang', unit: 'desimal', meaning: 'Probabilitas historis trade/tesis berhasil.' },
      { symbol: 'q', name: 'Peluang Kalah (1-p)', unit: 'desimal', meaning: 'Probabilitas skenario rugi terjadi.' },
      { symbol: 'b', name: 'Rasio Payoff (Reward/Risk)', unit: 'x', meaning: 'Rata-rata untung dibagi rata-rata rugi.' },
    ],
    inputs: [
      { key: 'winPct', label: 'Win Rate (p)', unit: '%', min: 10, max: 90, step: 1, defaultValue: 55 },
      { key: 'payoff', label: 'Reward / Risk (b)', unit: 'x', min: 0.3, max: 6, step: 0.1, defaultValue: 1.8 },
    ],
    evaluate: (v) => {
      const p = (v.winPct ?? 55) / 100;
      const q = 1 - p;
      const b = v.payoff ?? 1.8;
      const fullKelly = ((p * b - q) / b) * 100;
      if (fullKelly <= 0) {
        return {
          valueLabel: '0,0% (Jangan Masuk)',
          verdict: 'Ekspektasi matematis negatif — perbaiki rasio payoff atau akurasi',
          tone: 'negative',
        };
      }
      const halfKelly = fullKelly * 0.5;
      return {
        valueLabel: `Full ${fullKelly.toFixed(1)}% · Half ${halfKelly.toFixed(1)}%`,
        verdict:
          halfKelly <= 20
            ? `Batas posisi Half-Kelly aman: ${halfKelly.toFixed(1)}% modal`
            : `Half-Kelly tinggi (${halfKelly.toFixed(1)}%) — terapkan plafon konsentrasi 15%–20%`,
        tone: halfKelly <= 20 ? 'positive' : 'neutral',
      };
    },
  },
  {
    id: 'parametric-var',
    code: 'RSK-02',
    name: 'Value at Risk (VaR Parametrik Harian)',
    category: 'Portofolio & Risiko',
    relatedTheoryId: 'theory-0911',
    formulaExpr: 'VaR_α = Portofolio × σ_harian × Z_α',
    unit: 'Juta Rp',
    benchmarkNote: 'Z = 1,645 untuk kepercayaan 95% (1 hari buruk dari 20 hari bursa), Z = 2,326 untuk 99%.',
    variables: [
      { symbol: 'Portofolio', name: 'Nilai Portofolio', unit: 'Juta Rp', meaning: 'Total ekuitas portofolio yang terekspos pasar.' },
      { symbol: 'σ_harian', name: 'Volatilitas Harian', unit: '%', meaning: 'Standar deviasi return harian (~vol tahunan / √250).' },
      { symbol: 'Z_α', name: 'Skor Z Statistik', unit: 'z', meaning: '1,645 (95% CI) atau 2,326 (99% CI).' },
    ],
    inputs: [
      { key: 'portM', label: 'Nilai Portofolio', unit: 'Juta Rp', min: 10, max: 50_000, step: 50, defaultValue: 500 },
      { key: 'dailyVol', label: 'Volatilitas Harian (σ)', unit: '%', min: 0.3, max: 8, step: 0.1, defaultValue: 1.4 },
      { key: 'z', label: 'Skor Z (95%=1,65 | 99%=2,33)', unit: 'z', min: 1.28, max: 3.0, step: 0.05, defaultValue: 1.65 },
    ],
    evaluate: (v) => {
      const port = v.portM ?? 500;
      const vol = (v.dailyVol ?? 1.4) / 100;
      const z = v.z ?? 1.65;
      const varRp = port * vol * z;
      const pct = (vol * z) * 100;
      return {
        valueLabel: `Rp ${varRp.toFixed(1)} Juta (-${pct.toFixed(2)}%)`,
        verdict:
          pct <= 2.5
            ? 'Risiko harian terkendali dalam batas normal'
            : 'Volatilitas portofolio tinggi — perhatikan cash buffer & stop-loss',
        tone: pct <= 2.5 ? 'positive' : 'neutral',
      };
    },
  },
  {
    id: 'sortino-ratio',
    code: 'RSK-03',
    name: 'Sortino Ratio (Downside Risk Only)',
    category: 'Portofolio & Risiko',
    relatedTheoryId: 'theory-0921',
    formulaExpr: 'Sortino = (R_p - MAR) / σ_downside',
    unit: 'rasio',
    benchmarkNote: 'Lebih adil daripada Sharpe bagi strategi yang memiliki lonjakan profit ke atas (positively skewed).',
    variables: [
      { symbol: 'R_p', name: 'Return Portofolio', unit: '%/thn', meaning: 'Imbal hasil aktual portofolio.' },
      { symbol: 'MAR', name: 'Minimum Acceptable Return', unit: '%/thn', meaning: 'Target batas bawah investor (misal yield SBN 6%).' },
      { symbol: 'σ_d', name: 'Downside Deviation', unit: '%', meaning: 'Standar deviasi khusus return di bawah MAR.' },
    ],
    inputs: [
      { key: 'rp', label: 'Return Portofolio', unit: '%', min: -20, max: 60, step: 0.5, defaultValue: 18 },
      { key: 'mar', label: 'Target Minimal (MAR)', unit: '%', min: 0, max: 15, step: 0.5, defaultValue: 6.5 },
      { key: 'downDev', label: 'Downside Deviation', unit: '%', min: 1, max: 50, step: 0.5, defaultValue: 8.5 },
    ],
    evaluate: (v) => {
      const dd = v.downDev ?? 8.5;
      if (dd <= 0) return { valueLabel: 'N/A', verdict: 'Downside deviation harus > 0', tone: 'negative' };
      const sortino = ((v.rp ?? 18) - (v.mar ?? 6.5)) / dd;
      return {
        valueLabel: sortino.toFixed(2),
        verdict:
          sortino >= 1.5
            ? 'Proteksi kerugian sangat baik (Sortino >= 1,5)'
            : sortino >= 0.8
              ? 'Cukup seimbang antara return & downside risk'
              : 'Downside volatility terlalu besar dibanding target hasil',
        tone: sortino >= 1.5 ? 'positive' : sortino >= 0.8 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'altman-z',
    code: 'CRD-01',
    name: 'Altman Z-Score (Deteksi Distress)',
    category: 'Kredit & Kesehatan',
    relatedTheoryId: 'theory-2121',
    formulaExpr: 'Z = 1.2X1 + 1.4X2 + 3.3X3 + 0.6X4 + 1.0X5',
    unit: 'skor Z',
    benchmarkNote: 'Z > 2,99 Zona Aman · 1,81–2,99 Zona Abu-abu · Z < 1,81 Risiko Kebangkrutan Tinggi (non-bank).',
    variables: [
      { symbol: 'X1', name: 'Modal Kerja / Total Aset', unit: 'rasio', meaning: 'Likuiditas bersih jangka pendek terhadap aset.' },
      { symbol: 'X2', name: 'Laba Ditahan / Total Aset', unit: 'rasio', meaning: 'Akumulasi profitabilitas historis perusahaan.' },
      { symbol: 'X3', name: 'EBIT / Total Aset', unit: 'rasio', meaning: 'Produktivitas laba operasi sebelum bunga & pajak.' },
      { symbol: 'X4', name: 'Market Cap / Total Liabilitas', unit: 'rasio', meaning: 'Bantalan nilai pasar ekuitas terhadap seluruh utang.' },
      { symbol: 'X5', name: 'Penjualan / Total Aset', unit: 'rasio', meaning: 'Efisiensi perputaran aset menghasilkan pendapatan.' },
    ],
    inputs: [
      { key: 'x1', label: 'X1 (WC / Total Aset)', unit: 'rasio', min: -0.5, max: 0.8, step: 0.02, defaultValue: 0.2 },
      { key: 'x2', label: 'X2 (Laba Ditahan / Aset)', unit: 'rasio', min: -0.5, max: 0.8, step: 0.02, defaultValue: 0.3 },
      { key: 'x3', label: 'X3 (EBIT / Aset)', unit: 'rasio', min: -0.3, max: 0.5, step: 0.02, defaultValue: 0.14 },
      { key: 'x4', label: 'X4 (Market Cap / Liabilitas)', unit: 'x', min: 0.1, max: 8, step: 0.1, defaultValue: 1.8 },
      { key: 'x5', label: 'X5 (Sales / Aset)', unit: 'x', min: 0.1, max: 4, step: 0.05, defaultValue: 0.9 },
    ],
    evaluate: (v) => {
      const z =
        1.2 * (v.x1 ?? 0.2) +
        1.4 * (v.x2 ?? 0.3) +
        3.3 * (v.x3 ?? 0.14) +
        0.6 * (v.x4 ?? 1.8) +
        1.0 * (v.x5 ?? 0.9);
      return {
        valueLabel: z.toFixed(2),
        verdict:
          z > 2.99
            ? 'Zona Aman — kesehatan neraca solid'
            : z >= 1.81
              ? 'Zona Abu-abu — pantau arus kas & jatuh tempo utang'
              : 'Zona Distress — risiko gagal bayar/restrukturisasi tinggi',
        tone: z > 2.99 ? 'positive' : z >= 1.81 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'interest-coverage',
    code: 'CRD-02',
    name: 'Interest Coverage Ratio (ICR)',
    category: 'Kredit & Kesehatan',
    relatedTheoryId: 'theory-2131',
    formulaExpr: 'ICR = EBIT / Beban Bunga Tahunan',
    unit: 'x',
    benchmarkNote: 'Standar aman kredit korporasi BEI: ICR >= 3,0x. Di bawah 1,5x sangat rentan saat BI-Rate naik.',
    variables: [
      { symbol: 'EBIT', name: 'Laba Usaha (EBIT)', unit: 'Miliar Rp', meaning: 'Laba operasional sebelum beban bunga dan pajak.' },
      { symbol: 'Bunga', name: 'Beban Bunga', unit: 'Miliar Rp', meaning: 'Total biaya bunga obligasi & kredit bank dalam 1 tahun.' },
    ],
    inputs: [
      { key: 'ebit', label: 'Laba Usaha (EBIT)', unit: 'M Rp', min: 0, max: 100_000, step: 100, defaultValue: 1_500 },
      { key: 'interest', label: 'Beban Bunga', unit: 'M Rp', min: 1, max: 50_000, step: 50, defaultValue: 350 },
    ],
    evaluate: (v) => {
      const intr = v.interest ?? 350;
      if (intr <= 0) return { valueLabel: 'Bebas Utang', verdict: 'Beban bunga nol', tone: 'positive' };
      const icr = (v.ebit ?? 1_500) / intr;
      return {
        valueLabel: `${icr.toFixed(2)}x`,
        verdict:
          icr >= 3
            ? 'Aman — laba operasi menutup beban bunga >= 3x'
            : icr >= 1.5
              ? 'Moderat — waspadai kenaikan suku bunga refinancing'
              : 'Kritis — laba hampir tidak cukup membayar bunga',
        tone: icr >= 3 ? 'positive' : icr >= 1.5 ? 'neutral' : 'negative',
      };
    },
  },
  {
    id: 'rule-of-72',
    code: 'KNT-01',
    name: 'Rule of 72 (Pelipatgandaan Modal)',
    category: 'Kinerja & Kuantitatif',
    relatedTheoryId: 'theory-3601',
    formulaExpr: 'Tahun 2× = 72 / CAGR (%)',
    unit: 'tahun',
    benchmarkNote: 'Aproksimasi cepat efek bunga majemuk; akurat untuk kisaran CAGR 4%–18% per tahun.',
    variables: [
      { symbol: 'CAGR', name: 'Laju Pertumbuhan Majemuk', unit: '%/thn', meaning: 'Rata-rata imbal hasil majemuk tahunan bersih setelah biaya/pajak.' },
    ],
    inputs: [{ key: 'cagr', label: 'Target CAGR Tahunan', unit: '%', min: 1, max: 40, step: 0.5, defaultValue: 12 }],
    evaluate: (v) => {
      const cagr = v.cagr ?? 12;
      if (cagr <= 0) return { valueLabel: 'N/A', verdict: 'CAGR harus > 0%', tone: 'negative' };
      const yrs = 72 / cagr;
      return {
        valueLabel: `${yrs.toFixed(1)} tahun`,
        verdict: `Modal 4× dalam ~${(yrs * 2).toFixed(1)} tahun pada CAGR ${cagr.toFixed(1)}%`,
        tone: 'positive',
      };
    },
  },
  {
    id: 'information-ratio',
    code: 'KNT-02',
    name: 'Information Ratio (Konsistensi Alpha)',
    category: 'Kinerja & Kuantitatif',
    relatedTheoryId: 'theory-0311',
    formulaExpr: 'IR = (R_p - R_b) / Tracking_Error',
    unit: 'rasio',
    benchmarkNote: 'Mengukur konsistensi manajer/strategi mengalahkan IHSG dibanding penyimpangan risikonya (IR > 0,5 unggul).',
    variables: [
      { symbol: 'R_p', name: 'Return Portofolio', unit: '%/thn', meaning: 'Imbal hasil strategi aktif.' },
      { symbol: 'R_b', name: 'Return Benchmark (IHSG)', unit: '%/thn', meaning: 'Imbal hasil indeks acuan pada periode sama.' },
      { symbol: 'TE', name: 'Tracking Error', unit: '%', meaning: 'Standar deviasi selisih return (R_p - R_b).' },
    ],
    inputs: [
      { key: 'rp', label: 'Return Portofolio', unit: '%', min: -20, max: 50, step: 0.5, defaultValue: 16 },
      { key: 'rb', label: 'Return IHSG/Benchmark', unit: '%', min: -20, max: 50, step: 0.5, defaultValue: 10 },
      { key: 'te', label: 'Tracking Error', unit: '%', min: 1, max: 30, step: 0.5, defaultValue: 7 },
    ],
    evaluate: (v) => {
      const te = v.te ?? 7;
      if (te <= 0) return { valueLabel: 'N/A', verdict: 'Tracking error wajib > 0%', tone: 'negative' };
      const active = (v.rp ?? 16) - (v.rb ?? 10);
      const ir = active / te;
      return {
        valueLabel: `${ir.toFixed(2)} (Alpha ${active >= 0 ? '+' : ''}${active.toFixed(1)}%)`,
        verdict:
          ir >= 0.5
            ? 'Alpha aktif konsisten mengungguli acuan'
            : ir >= 0
              ? 'Unggul tipis — evaluasi apakah biaya transaksi sebanding'
              : 'Tertinggal dari benchmark — pertimbangkan porsi ETF indeks',
        tone: ir >= 0.5 ? 'positive' : ir >= 0 ? 'neutral' : 'negative',
      };
    },
  },
];

export interface BeiCaseTimelinePhase {
  phase: string;
  dateLabel: string;
  detail: string;
  marketSignal: string;
}

export interface BeiCasePrePostRow {
  metric: string;
  beforeCrisis: string;
  peakOrTrough: string;
  recoveryOrAftermath: string;
}

export interface BeiCaseInvestorPlaybook {
  persona: string;
  approach: string;
  outcome: string;
  verdict: 'berhasil' | 'gagal' | 'campuran';
}

export interface BeiCaseTheoryDeepLink {
  theoryId: string;
  roleTag: string;
  applicationNote: string;
}

export interface BeiCaseStudy {
  id: string;
  period: string;
  sectorTag: string;
  accentHex?: string;
  title: string;
  subtitle: string;
  tickers: string[];
  marketMetrics: Array<{ label: string; value: string }>;
  chronology: string;
  timelinePhases: BeiCaseTimelinePhase[];
  prePostMatrix: BeiCasePrePostRow[];
  investorPlaybooks: BeiCaseInvestorPlaybook[];
  whatWorked: string[];
  mistakeLessons: string[];
  relatedTheoryIds: string[];
  theoryDeepLinks: BeiCaseTheoryDeepLink[];
  verificationChecklist: string[];
  bridgeRoute: {
    label: string;
    to: string;
  };
  secondaryBridge?: {
    label: string;
    to: string;
  };
}

export const BEI_CASE_STUDIES: BeiCaseStudy[] = [
  {
    id: 'coal-cycle-2021-2023',
    period: '2021–2023',
    sectorTag: 'Energi & Komoditas',
    accentHex: '#b45309',
    title: 'Boom & Normalisasi Siklus Batu Bara BEI (2021–2023)',
    subtitle:
      'Mengapa PER 2x–3x di puncak siklus harga komoditas justru menjadi jebakan valuasi & dividend trap ketika harga acuan kembali normal.',
    tickers: ['ADRO', 'PTBA', 'ITMG', 'UNTR'],
    marketMetrics: [
      { label: 'Harga Acuan Newcastle', value: 'USD 80 (2020) → > 400 (2022) → ~130/ton' },
      { label: 'PER Puncak Siklus', value: '2,2x – 4,0x (laba windfall abnormal)' },
      { label: 'Dividend Yield Puncak', value: '15% – 28% (bersifat siklikal, bukan permanen)' },
    ],
    chronology:
      'Pemulihan permintaan listrik pasca-pandemi berbarengan dengan disrupsi pasokan energi Eropa 2022 mendorong harga batu bara Newcastle menembus USD 400/ton. Produsen berbiaya rendah BEI mencetak lonjakan margin laba bersih di atas 30%–40% serta menumpuk kas bersih melampaui separuh kapitalisasi pasarnya. Banyak investor ritel baru masuk pada akhir 2022 hingga awal 2023 karena terpikat rasio PER 3x dan dividend yield > 20%, tanpa menyadari bahwa di saham siklikal PER terendah justru menandai puncak siklus laba.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Akumulasi Awal Siklus',
        dateLabel: 'Q1–Q4 2021',
        detail:
          'Harga acuan pulih dari USD 80 ke 150–200/ton setelah pembukaan ekonomi global sementara belanja modal tambang global masih tertahan selama lima tahun.',
        marketSignal: 'PER masih tampak moderat/tinggi (10x–14x), EV/EBITDA rendah, neraca bersih mulai berbalik surplus kas.',
      },
      {
        phase: 'Fase 2 · Kejutan Pasokan & Windfall',
        dateLabel: 'Feb–Sep 2022',
        detail:
          'Krisis energi global memicu backwardation ekstrem; harga spot meledak di atas USD 400/ton dan laba kuartalan emiten IDX Energi berlipat 3x–4x.',
        marketSignal: 'Harga saham menembus level tertinggi historis; konsensus analis berulang kali menaikkan target EPS.',
      },
      {
        phase: 'Fase 3 · Euforia Dividen & Puncak Valuasi',
        dateLabel: 'Q4 2022–Q1 2023',
        detail:
          'Ritel berbondong mengejar dividen final tahun buku 2022 saat harga acuan batu bara sudah mulai melandai di bawah USD 200/ton.',
        marketSignal: 'PER trailing tampak ultra-murah (2,5x–3,5x), namun EV/EBITDA terhadap laba normal sudah premium.',
      },
      {
        phase: 'Fase 4 · Normalisasi & Ex-Date Drop',
        dateLabel: 'Q2–Q4 2023',
        detail:
          'Harga batu bara turun menuju USD 120–145/ton; laba bersih kuartalan menyusut 40%–65% dan harga saham turun melampaui dividen yang baru diterima.',
        marketSignal: 'PER trailing naik kembali ke 6x–9x meski harga saham turun 25%–45% dari puncak.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Harga Batu Bara Newcastle',
        beforeCrisis: 'USD 65 – 85 / ton',
        peakOrTrough: 'USD 400 – 457 / ton',
        recoveryOrAftermath: 'USD 120 – 145 / ton',
      },
      {
        metric: 'Rasio PER Trailing Emiten',
        beforeCrisis: '9x – 13x',
        peakOrTrough: '2,2x – 3,8x (puncak laba)',
        recoveryOrAftermath: '6,0x – 8,5x (laba normal)',
      },
      {
        metric: 'Margin Laba Bersih (NPM)',
        beforeCrisis: '10% – 15%',
        peakOrTrough: '30% – 42%',
        recoveryOrAftermath: '14% – 20%',
      },
      {
        metric: 'Dividend Yield Tahunan',
        beforeCrisis: '5% – 8%',
        peakOrTrough: '16% – 28% (windfall)',
        recoveryOrAftermath: '7% – 12% (payout normal)',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Value Siklikal Berbasis Mid-Cycle',
        approach:
          'Masuk di 2021 memakai asumsi harga jangka panjang USD 90/ton; memangkas posisi bertahap saat EV/EBITDA dan PBV melampaui +2 SD historis di akhir 2022.',
        outcome: 'Mengunci imbal hasil total > +140% beserta sebagian dividen sebelum penurunan 2023.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pemburu PER Murah & Yield Cum-Date',
        approach:
          'Membeli penuh menjelang cum-date Q2 2023 karena terpikat PER 3x dan estimasi dividen 22% tanpa menyesuaikan harga batu bara berjalan.',
        outcome: 'Mengalami capital loss 25%–38% pasca ex-date yang menghapus seluruh manfaat dividen tunai.',
        verdict: 'gagal',
      },
      {
        persona: 'Pemegang Kas Bersih & Diversifikasi Hilir',
        approach:
          'Memilih emiten ber-cash cost kuartil bawah dengan cadangan kas besar serta rencana diversifikasi non-batu bara.',
        outcome: 'Drawdown lebih terkendali karena nilai buku kas menopang lantai harga di pasar.',
        verdict: 'campuran',
      },
    ],
    whatWorked: [
      'Menghitung nilai wajar memakai harga komoditas jangka panjang ternormalisasi (mid-cycle), bukan laba kuartal puncak.',
      'Memantau struktur biaya tunai (strip ratio & cash cost) serta posisi kas bersih di neraca.',
      'Mengukur valuasi lewat EV/EBITDA ternormalisasi dan rasio PBV historis 10 tahun alih-alih terpaku pada PER rendah.',
    ],
    mistakeLessons: [
      'Jebakan Low-P/E Siklikal: PER tampak termurah justru di puncak siklus laba, lalu membengkak saat laba turun.',
      'Memasukkan dividen windfall satu kali ke dalam asumsi pertumbuhan dividen abadi (Gordon Growth Model).',
      'Mengabaikan operating leverage terbalik: penurunan harga jual 50% memangkas laba bersih jauh lebih dalam dari 50%.',
    ],
    relatedTheoryIds: ['theory-0001', 'theory-1601', 'theory-1681', 'theory-1131', 'theory-3701'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-0001',
        roleTag: 'Valuasi Intrinsik',
        applicationNote: 'Menetapkan Margin of Safety berdasarkan rata-rata arus kas siklus 7–10 tahun, bukan laba puncak satu tahun.',
      },
      {
        theoryId: 'theory-1601',
        roleTag: 'Dinamika Pasokan',
        applicationNote: 'Menjelaskan mengapa kelangkaan stok fisik memicu backwardation ekstrem yang sifatnya sementara.',
      },
      {
        theoryId: 'theory-1681',
        roleTag: 'Sensitivitas Laba',
        applicationNote: 'Mengukur operating leverage emiten tambang agar investor sadar efek berlipat saat harga komoditas berbalik turun.',
      },
      {
        theoryId: 'theory-1131',
        roleTag: 'Keberlanjutan Dividen',
        applicationNote: 'Menguji apakah dividend yield > 15% berasal dari FCF struktural atau sekadar windfall musiman.',
      },
      {
        theoryId: 'theory-3701',
        roleTag: 'Geopolitik Energi',
        applicationNote: 'Memetakan risiko transisi energi dan guncangan pasokan global terhadap umur keekonomian aset fosil.',
      },
    ],
    verificationChecklist: [
      'Sudahkah saya menghitung ulang valuasi DCF memakai harga acuan komoditas rata-rata 5 tahun, bukan harga spot tertinggi?',
      'Berapa persentase kontribusi kas bersih terhadap kapitalisasi pasar jika laba tahun depan turun 50%?',
      'Apakah tingkat harga saham saat ini sudah memperhitungkan penyesuaian ex-dividend yang realistis?',
      'Di kuartil berapa posisi cash cost dan strip ratio emiten ini dibanding rata-rata industri nasional?',
    ],
    bridgeRoute: {
      label: 'Uji Valuasi ADRO',
      to: '/equity-research/valuation?symbol=ADRO',
    },
    secondaryBridge: {
      label: 'Bandingkan Dividen BEI',
      to: '/market-opportunity/dividends',
    },
  },
  {
    id: 'covid-halt-march-2020',
    period: 'Feb–Apr 2020',
    sectorTag: 'Krisis Makro & Likuiditas',
    accentHex: '#dc2626',
    title: 'Krisis Likuiditas & Trading Halt IHSG Maret 2020',
    subtitle:
      'Pelajaran perilaku Mr. Market, lonjakan korelasi lintas sektor menuju 1,0, bahaya margin call, dan pentingnya dana darurat.',
    tickers: ['BBCA', 'BBRI', 'TLKM', 'ICBP'],
    marketMetrics: [
      { label: 'Koreksi IHSG (Jan–Mar 2020)', value: '-37,5% (titik terendah ~3.937)' },
      { label: 'Pengaman Darurat Bursa', value: 'Trading Halt 30 Menit (-5%) & ARB Asimetris -7%' },
      { label: 'Pemulihan 12 Bulan Berikutnya', value: '+52% s.d. +75% pada bank & konsumer inti' },
    ],
    chronology:
      'Penyebaran global COVID-19 dan pembatasan sosial memicu "dash for cash" serentak di pasar global sepanjang Maret 2020. Dana institusi asing melepas saham likuid LQ45 untuk memenuhi penarikan dana (redemption), membuat IHSG menembus batas penurunan harian 5% berkali-kali dan memicu beberapa kali trading halt. Pada fase terburuknya, saham perbankan dan telekomunikasi berneraca sehat ikut terjual paksa akibat likuidasi margin hingga diperdagangkan pada diskon valuasi terendah satu dekade.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Penyangkal Awal & Tekanan Asing',
        dateLabel: 'Akhir Jan–Feb 2020',
        detail:
          'IHSG melemah bertahap dari ~6.300 ke 5.450 seiring arus keluar dana asing awal di pasar negara berkembang, namun optimisme domestik masih kuat.',
        marketSignal: 'Net foreign sell meningkat stabil; volatilitas harian dan USD/IDR mulai menanjak.',
      },
      {
        phase: 'Fase 2 · Trading Halt & Panik Likuiditas',
        dateLabel: '9–24 Mar 2020',
        detail:
          'BEI memberlakukan kebijakan trading halt 30 menit saat indeks turun 5% dan ARB asimetris 7%; margin call memaksa penjualan aset terbaik sekalipun.',
        marketSignal: 'IHSG menyentuh ~3.937; korelasi antarsaham mendekati 1,0; USD/IDR sempat menyentuh > Rp16.500.',
      },
      {
        phase: 'Fase 3 · Intervensi Kebijakan & Stabilisasi',
        dateLabel: 'Apr–Jun 2020',
        detail:
          'Paket stimulus fiskal, relaksasi restrukturisasi kredit POJK 11/2020, serta pemangkasan suku bunga global menenangkan krisis likuiditas.',
        marketSignal: 'Likuiditas pasar uang membaik; saham dengan kas bersih dan pangsa pasar kuat mulai membentuk basis akumulasi.',
      },
      {
        phase: 'Fase 4 · Pemulihan V-Shape Saham Berkualitas',
        dateLabel: 'Jul 2020–Mar 2021',
        detail:
          'Emiten berkualitas inti yang bertahan tanpa dilusi berlebih bangkit kembali di atas level pra-pandemi jauh lebih cepat daripada ekonomi riil.',
        marketSignal: 'Investor yang menahan posisi atau menukar ke saham berkualitas mencatat pemulihan portofolio tercepat.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Level Indeks IHSG',
        beforeCrisis: '~6.300 (Jan 2020)',
        peakOrTrough: '3.937 (24 Mar 2020)',
        recoveryOrAftermath: '~6.100 (Q1 2021)',
      },
      {
        metric: 'Kurs USD/IDR',
        beforeCrisis: 'Rp13.650 – 13.900',
        peakOrTrough: 'Rp16.575 (puncak cemas)',
        recoveryOrAftermath: 'Rp14.100 – 14.500',
      },
      {
        metric: 'Batas Auto Reject Bawah (ARB)',
        beforeCrisis: 'Simetris 20% – 35%',
        peakOrTrough: 'Asimetris ketat 7%',
        recoveryOrAftermath: 'Kembali simetris bertahap (2023)',
      },
      {
        metric: 'Imbal Hasil SBN 10 Tahun',
        beforeCrisis: '6,7% – 7,0%',
        peakOrTrough: '8,1% – 8,3% (tekanan jual)',
        recoveryOrAftermath: '6,1% – 6,5% (pelonggaran BI)',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Investor Berdana Darurat & Akumulasi Bertahap',
        approach:
          'Memiliki 25%–30% aset likuid di pasar uang/SBN jangka pendek dan melakukan pembelian bertahap dalam 4–5 tranche di saham bank inti & konsumer.',
        outcome: 'Harga rata-rata turun signifikan tanpa pernah terpaksa jual rugi; portofolio pulih penuh dalam < 9 bulan.',
        verdict: 'berhasil',
      },
      {
        persona: 'Trader Margin Agresif Tanpa Stop-Loss',
        approach:
          'Menggunakan fasilitas margin/repo 1:2 saat IHSG turun -10% karena mengira koreksi sudah selesai ("sudah murah").',
        outcome: 'Terkena forced sell beruntun ketika ARB 7% mengunci likuiditas dan kehilangan > 60% ekuitas di titik dasar.',
        verdict: 'gagal',
      },
      {
        persona: 'Investor Panik Cut-Loss di Dasar',
        approach:
          'Menjual seluruh saham bluechip pada akhir Maret 2020 karena takut pandemi berlangsung permanen lalu baru masuk lagi setelah IHSG naik 40%.',
        outcome: 'Mengunci kerugian permanen akibat asimetri pemulihan drawdown (-40% butuh +66,7% hanya untuk impas).',
        verdict: 'gagal',
      },
    ],
    whatWorked: [
      'Memisahkan dana darurat 6–12 bulan dan SBN jangka pendek dari akun RDN agar tidak pernah mengalami forced selling.',
      'Menyusun rencana pembelian bertahap (staged buying) berbasis Margin of Safety sebelum krisis datang, bukan saat pasar panik.',
      'Memfokuskan seleksi pada emiten dengan utang rendah, Coverage CKPN kuat, dan kebutuhan pokok tak tergantikan.',
    ],
    mistakeLessons: [
      'Menggunakan leverage margin di tengah volatilitas tinggi yang dapat memicu likuidasi paksa saat ARB mengunci antrean.',
      'Mengira memiliki 15 saham berbeda sudah cukup terdiversifikasi padahal saat krisis likuiditas korelasi seluruh sektor melonjak mendekati 1.',
      'Mengabaikan matematika pemulihan drawdown dan membiarkan loss aversion mendikte keputusan di dasar pasar.',
    ],
    relatedTheoryIds: ['theory-0011', 'theory-0911', 'theory-1511', 'theory-1991', 'theory-3211'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-0011',
        roleTag: 'Psikologi Harga',
        applicationNote: 'Memperlakukan kejatuhan harga ekstrem Maret 2020 sebagai tawaran emosional Mr. Market, bukan vonis nilai bisnis jangka panjang.',
      },
      {
        theoryId: 'theory-0911',
        roleTag: 'Matematika Risiko',
        applicationNote: 'Membuktikan betapa mahalnya membiarkan kerugian menyentuh -50% (butuh +100% untuk kembali impas).',
      },
      {
        theoryId: 'theory-1511',
        roleTag: 'Mikrostruktur BEI',
        applicationNote: 'Memahami bagaimana batas ARB asimetris 7% dan trading halt memengaruhi risiko eksekusi dan antrean likuiditas.',
      },
      {
        theoryId: 'theory-1991',
        roleTag: 'Ketahanan Neraca Pribadi',
        applicationNote: 'Menjamin fondasi dana darurat dan arus kas rumah tangga sebelum menyentuh ekuitas berisiko.',
      },
      {
        theoryId: 'theory-3211',
        roleTag: 'Arus Modal Global',
        applicationNote: 'Membaca dinamika sudden stop dana asing di pasar berkembang yang sempat menekan aset berkualitas sekalipun.',
      },
    ],
    verificationChecklist: [
      'Apakah saya masih sanggup memenuhi kebutuhan hidup 12 bulan tanpa menjual satu lembar saham pun jika bursa jatuh 40%?',
      'Apakah portofolio bebas dari utang margin yang dapat memicu forced sell saat saham terkena ARB beruntun?',
      'Apakah emiten pilihan saya memiliki rasio kas dan fasilitas kredit cukup untuk bertahan 12 bulan pendapatan terganggu?',
      'Sudahkah saya menyiapkan aturan eksekusi bertahap tertulis agar tidak lumpuh atau panik saat trading halt terjadi?',
    ],
    bridgeRoute: {
      label: 'Stress Test Portofolio',
      to: '/portfolio-office/risk',
    },
    secondaryBridge: {
      label: 'Simulasi Skenario Krisis',
      to: '/portfolio-office/simulator',
    },
  },
  {
    id: 'rights-issue-digital-banking-2021',
    period: '2021–2023',
    sectorTag: 'Perbankan & Aksi Korporasi',
    accentHex: '#1d4ed8',
    title: 'Rights Issue Jumbo (HMETD) & Euforia PBV Perbankan (2021–2023)',
    subtitle:
      'Membedakan nilai hak teoretis ex-rights (TERP) & sinergi ekosistem dari gelembung PBV 10x–30x bank kecil bertema digital.',
    tickers: ['BBRI', 'BRIS', 'BBCA', 'BMRI'],
    marketMetrics: [
      { label: 'Rentang PBV Bank KBMI 4', value: '1,8x – 4,8x (ditopang ROE 16%–22%)' },
      { label: 'PBV Puncak Bank Mini Digital', value: '10x – 35x (ROE aktual < 3%)' },
      { label: 'Metrik Kunci HMETD', value: 'TERP, Harga Tebus, Rasio Dilusi & Penggunaan Dana' },
    ],
    chronology:
      'Aturan modal inti minimum bank Rp3 triliun (POJK 12/2020) bertepatan dengan euforia likuiditas pasca-pandemi memicu gelombang rights issue (HMETD) perbankan pada 2021–2022. Di satu sisi, aksi korporasi besar seperti penguatan ekosistem ultra-mikro BBRI atau konsolidasi bank syariah (BRIS) jelas meningkatkan skala dan profitabilitas aset. Di sisi lain, puluhan bank kecil berlabel "bank digital" sempat diperdagangkan pada PBV 10x–35x sebelum akhirnya terkoreksi 60%–85% ketika pasar menuntut bukti ROE nyata.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Katalis Regulasi Modal Inti & Digitalisasi',
        dateLabel: 'Q1–Q3 2021',
        detail:
          'OJK mewajibkan bank kecil menaikkan modal inti menjadi Rp3 triliun; masuknya investor strategis teknologi mendorong spekulasi akuisisi bank kecil.',
        marketSignal: 'Saham bank mini melonjak beruntun ARA meskipun laba bersih masih kecil atau negatif.',
      },
      {
        phase: 'Fase 2 · Puncak Euforia PBV & Pengumuman HMETD',
        dateLabel: 'Q4 2021–Q1 2022',
        detail:
          'Beberapa saham bank bertema digital mencapai valuasi kapitalisasi puluhan triliun dengan PBV > 15x, melampaui bank BUMN besar ber-ROE 18%.',
        marketSignal: 'Ritel berebut membeli sebelum cum-rights tanpa menghitung harga teoretis ex-rights (TERP).',
      },
      {
        phase: 'Fase 3 · Eksekusi Rights Issue & Penyerapan Pasar',
        dateLabel: '2022',
        detail:
          'Pasca ex-rights, harga saham menyesuaikan ke TERP sementara investor yang tidak menebus hak mengalami dilusi kepemilikan besar.',
        marketSignal: 'Pasokan saham baru masuk ke bursa; tekanan jual muncul bila dana HMETD hanya menutup kerugian atau belum produktif.',
      },
      {
        phase: 'Fase 4 · Divergensi Fundamental (ROE Berbicara)',
        dateLabel: '2023–2024',
        detail:
          'Bank ber-CASA kuat (BBCA, BMRI, BBRI, BRIS) membukukan pertumbuhan ROE konsisten, sedangkan bank mini tanpa ekosistem terkoreksi panjang.',
        marketSignal: 'Pasar kembali menilai bank memakai jangkar Justified PBV = (ROE - g) / (Ke - g).',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Rasio PBV Bank Ber-Moat Kuat',
        beforeCrisis: '2,0x – 4,2x',
        peakOrTrough: '2,5x – 4,9x',
        recoveryOrAftermath: '2,2x – 4,7x (selaras ROE)',
      },
      {
        metric: 'Rasio PBV Bank Mini Tematik',
        beforeCrisis: '0,8x – 1,5x',
        peakOrTrough: '10x – 35x (euforia)',
        recoveryOrAftermath: '1,2x – 3,0x (-70% s.d. -85%)',
      },
      {
        metric: 'Rasio CASA Bank Inti',
        beforeCrisis: '58% – 76%',
        peakOrTrough: '62% – 81%',
        recoveryOrAftermath: '65% – 82% (biaya dana terjaga)',
      },
      {
        metric: 'Dampak Kepemilikan Tanpa Tebus HMETD',
        beforeCrisis: '100% porsi awal',
        peakOrTrough: 'Terdilusi sesuai rasio baru',
        recoveryOrAftermath: 'Hilang nilai HMETD jika tak dijual',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Analis Justified PBV & Kalkulator TERP',
        approach:
          'Menghitung (ROE - g)/(Ke - g) untuk menetapkan batas atas PBV wajar, serta menebus atau menjual hak HMETD sebelum batas perdagangan berakhir.',
        outcome: 'Terhindar dari gelembung PBV 20x sambil memanfaatkan HMETD bank besar berkualitas pada harga pelaksanaan menarik.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pembeli Narasi Digital Tanpa Hitung ROE',
        approach:
          'Membeli bank mini di PBV 15x karena mengira aplikasi baru otomatis menyaingi bank transaksi nasional dalam setahun.',
        outcome: 'Tertahan di koreksi -75% ketika biaya akuisisi nasabah dan deposito berbunga tinggi menekan laba.',
        verdict: 'gagal',
      },
      {
        persona: 'Investor Pasif Lupa Periode HMETD',
        approach:
          'Memegang saham melewati cum-rights lalu tidak menebus maupun menjual sertifikat HMETD hingga masa perdagangan hak hangus.',
        outcome: 'Mengalami penurunan harga ex-rights sekaligus dilusi ekuitas tanpa kompensasi tunai sedikit pun.',
        verdict: 'gagal',
      },
    ],
    whatWorked: [
      'Menghitung Harga Teoretis Ex-Rights (TERP) serta nilai hak = TERP − Harga Pelaksanaan sebelum tanggal cum-rights.',
      'Mengevaluasi bank menggunakan Justified PBV = (ROE − g) / (Ke − g), bukan rasio PER atau EV/EBITDA biasa.',
      'Memverifikasi kekuatan pendanaan murah (CASA > 65%), rasio kredit bermasalah (NPL/LAR), dan penggunaan dana HMETD yang produktif.',
    ],
    mistakeLessons: [
      'Herding bias membayar PBV dua digit untuk bank dengan ROE negatif/rendah hanya karena label "ekosistem digital".',
      'Mengira harga turun di hari ex-rights adalah kerugian atau diskon murah padahal merupakan penyesuaian matematis TERP.',
      'Lupa menyiapkan kas RDN untuk menebus HMETD atau membiarkan hak hangus tidak terjual.',
    ],
    relatedTheoryIds: ['theory-1541', 'theory-2691', 'theory-2611', 'theory-1071', 'theory-0461'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-1541',
        roleTag: 'Matematika Aksi Korporasi',
        applicationNote: 'Menghitung TERP, nilai teoretis HMETD, dan persentase dilusi sebelum menentukan eksekusi tebus atau jual hak.',
      },
      {
        theoryId: 'theory-2691',
        roleTag: 'Valuasi Bank',
        applicationNote: 'Menjelaskan mengapa hanya bank ber-ROE jauh di atas biaya ekuitas (Ke) yang layak ber-PBV di atas 2,5x.',
      },
      {
        theoryId: 'theory-2611',
        roleTag: 'Moat Biaya Dana',
        applicationNote: 'Membedakan keunggulan struktural bank ber-CASA tinggi dari bank digital yang harus membakar bunga deposito mahal.',
      },
      {
        theoryId: 'theory-1071',
        roleTag: 'Sinyal Pendanaan',
        applicationNote: 'Menguji alasan manajemen menerbitkan ekuitas baru: apakah untuk sinergi bernilai tambah atau menambal modal lemah.',
      },
      {
        theoryId: 'theory-0461',
        roleTag: 'Psikologi Kerumunan',
        applicationNote: 'Mengenali mekanisme herding dan information cascade yang mendorong harga saham tematik jauh di atas fundamental.',
      },
    ],
    verificationChecklist: [
      'Sudahkah saya menghitung TERP dan memastikan kas RDN cukup jika berencana menebus hak HMETD?',
      'Apakah dana hasil rights issue dipakai untuk ekspansi ber-ROIC/ROE tinggi atau sekadar menutup rasio kecukupan modal?',
      'Berapa proyeksi ROE 3 tahun ke depan dibandingkan PBV saat ini lewat rumus Justified PBV?',
      'Apakah rasio CASA bank tersebut tumbuh organik tanpa mengandalkan promo bunga deposito tinggi sementara?',
    ],
    bridgeRoute: {
      label: 'Riset Bank BBRI',
      to: '/equity-research/valuation?symbol=BBRI',
    },
    secondaryBridge: {
      label: 'Pantau Smart Money BBRI',
      to: '/smart-money-lab/BBRI',
    },
  },
  {
    id: 'dividend-trap-exdate-2023',
    period: '2022–2024',
    sectorTag: 'Strategi Dividen',
    accentHex: '#16a34a',
    title: 'Fenomena Ex-Dividend Drop & Strategi Dividen Konsisten BEI',
    subtitle:
      'Mengurai mengapa strategi beli tepat di cum-date sering berakhir rugi, serta cara membedakan compounder dividen dari dividend trap.',
    tickers: ['BBCA', 'BBRI', 'TLKM', 'PTBA'],
    marketMetrics: [
      { label: 'Pajak Dividen WP OP RI', value: '0% bila diinvestasikan ulang ≥ 3 thn (UU HPP)' },
      { label: 'Rasio Payout Aman', value: '40% – 75% dari Arus Kas Bebas (FCF)' },
      { label: 'Pola Ex-Date Yield > 10%', value: 'Harga lazim terkoreksi ≥ nilai dividen bruto' },
    ],
    chronology:
      'Setiap musim RUPS Tahunan BEI (Maret–Juni), saham ber-dividend yield di atas 8% kerap mengalami reli spekulatif menjelang cum-date. Pelaku pasar jangka pendek yang masuk tepat beberapa hari sebelum cum-date demi mengincar dividen cepat sering terkejut saat pembukaan ex-date langsung turun tajam—bahkan di era ARB ketat sempat mengunci posisi investor—karena harga teoritis menyesuaikan nilai kas yang keluar dari perusahaan. Sebaliknya, investor jangka panjang pada emiten ber-FCF stabil justru menikmati efek compounding bebas pajak lewat reinvestasi dividen.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Antisipasi Pra-RUPS',
        dateLabel: 'Jan–Mar',
        detail:
          'Laporan tahunan dirilis; pasar mulai memproyeksikan Dividend Payout Ratio (DPR) dan menaikkan harga saham ber-yield atraktif.',
        marketSignal: 'Harga saham sudah naik 10%–25% sebelum pengumuman resmi jadwal dividen.',
      },
      {
        phase: 'Fase 2 · Euforia Menjelang Cum-Date',
        dateLabel: 'H-5 s.d. Cum-Date',
        detail:
          'Pembeli jangka pendek ("dividend hunter") mendorong harga puncak tepat di hari cum-date untuk mencatat hak dividen di daftar pemegang saham.',
        marketSignal: 'Volume melonjak tinggi di cum-date; imbal hasil beli di puncak menjadi tipis relatif risiko penurunan esok hari.',
      },
      {
        phase: 'Fase 3 · Penyesuaian Ex-Date',
        dateLabel: 'Ex-Date (T+1)',
        detail:
          'Pembeli baru di ex-date tidak lagi mendapat dividen sehingga harga menyesuaikan turun minimal sebesar DPS bruto, bahkan sering lebih dalam jika prospek laba melemah.',
        marketSignal: 'Gap down di pembukaan sesi I; dividend hunter yang panik ikut menjual dan memperdalam penurunan.',
      },
      {
        phase: 'Fase 4 · Pemulihan vs Jebakan Permanen',
        dateLabel: '1–6 Bulan Pasca Ex-Date',
        detail:
          'Emiten pencetak kas bertumbuh (seperti bank besar/konsumer) menutup gap ex-date dalam beberapa minggu–bulan; emiten siklikal ber-DPR > 100% cenderung tertahan turun.',
        marketSignal: 'Divergensi jelas antara saham Dividend Growth dan saham Windfall Yield.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Harga Saham Relatif Cum-Date',
        beforeCrisis: '+8% s.d. +20% reli pra-cum',
        peakOrTrough: 'Puncak likuiditas di Cum-Date',
        recoveryOrAftermath: '-1,0× s.d. -1,6× nilai dividen di Ex-Date',
      },
      {
        metric: 'Rasio Payout terhadap FCF',
        beforeCrisis: '50% – 75% (berkelanjutan)',
        peakOrTrough: '90% – 140% (windfall/agresif)',
        recoveryOrAftermath: 'Pemangkasan DPS bila FCF turun',
      },
      {
        metric: 'Pajak Dividen Bersih (WP OP)',
        beforeCrisis: '10% PPh Final (era lama)',
        peakOrTrough: '0% via Reinvestasi UU HPP',
        recoveryOrAftermath: 'Wajib lapor realisasi SPT 3 tahun',
      },
      {
        metric: 'Kecepatan Tutup Gap Ex-Date',
        beforeCrisis: 'Cepat jika EPS tumbuh > 8%',
        peakOrTrough: 'Lambat/gagal jika laba turun',
        recoveryOrAftermath: 'YoC terus naik pada compounder',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Investor Compounder & Reinvestasi UU HPP',
        approach:
          'Akumulasi 3–6 bulan sebelum musim RUPS pada emiten ber-ROIC tinggi dengan pertumbuhan dividen konsisten, lalu memutar dividen bebas pajak di ex-date diskon.',
        outcome: 'Yield on Cost (YoC) menanjak stabil tiap tahun dan bebas risiko terkunci gap ex-date.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pemburu Dividen H-1 Cum-Date',
        approach:
          'Membeli sekaligus di sesi penutupan cum-date dengan ekspektasi langsung jual saat pembukaan ex-date untuk mengantongi "uang gratis".',
        outcome: 'Harga langsung turun melampaui nilai dividen ditambah biaya transaksi & pajak jual 0,1%.',
        verdict: 'gagal',
      },
      {
        persona: 'Penyaring Total Shareholder Yield',
        approach:
          'Menghindari emiten yang meminjam utang jangka pendek demi membayar DPR > 100%, dan memilih FCF Coverage > 1,2x.',
        outcome: 'Menghindari pemotongan dividen mendadak pada tahun buku berikutnya.',
        verdict: 'berhasil',
      },
    ],
    whatWorked: [
      'Menghitung Dividend Payout Ratio terhadap Free Cash Flow (bukan sekadar laba bersih akuntansi) agar belanja modal inti tetap aman.',
      'Mengutamakan kombinasi Yield + Pertumbuhan Dividen 5 Tahun (Chowder Rule) dibandingkan mengejar angka yield terbesar di screener.',
      'Memanfaatkan pembebasan pajak dividen 0% lewat reinvestasi terencana ke instrumen pasar modal/keuangan selama ≥ 3 tahun sesuai UU HPP.',
    ],
    mistakeLessons: [
      'Ilusi "Uang Gratis Cum-Date": melupakan bahwa nilai tunai dividen keluar langsung dari aset perusahaan di tanggal ex-date.',
      'Membeli saham hanya karena yield tahun lalu terlihat > 12% tanpa mengecek apakah proyeksi laba tahun berjalan menyusut.',
      'Mengabaikan kenaikan utang atau penurunan modal kerja yang dipakai manajemen untuk memoles dividen.',
    ],
    relatedTheoryIds: ['theory-1111', 'theory-1181', 'theory-1131', 'theory-1141', 'theory-1581'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-1111',
        roleTag: 'Teori Dasar Ex-Date',
        applicationNote: 'Membuktikan secara matematis bahwa kekayaan total investor sesaat di cum-date dan ex-date bersifat netral (P_cum = P_ex + Dividen).',
      },
      {
        theoryId: 'theory-1181',
        roleTag: 'Mekanisme Ex-Drop',
        applicationNote: 'Menjelaskan mengapa rasio penurunan harga terhadap dividen dipengaruhi struktur pajak dan perilaku pemburu dividen.',
      },
      {
        theoryId: 'theory-1131',
        roleTag: 'Filter Keamanan Kas',
        applicationNote: 'Memastikan rasio FCF Coverage di atas 1,2x agar dividen tidak dibayar dari utang baru atau mengorbankan operasi.',
      },
      {
        theoryId: 'theory-1141',
        roleTag: 'Efek Compounding',
        applicationNote: 'Mengukur lompatan jumlah lembar saham jangka panjang lewat pemutaran ulang dividen saat harga koreksi.',
      },
      {
        theoryId: 'theory-1581',
        roleTag: 'Aturan Pajak BEI',
        applicationNote: 'Mengoptimalkan aturan bebas pajak dividen dalam negeri (UU HPP) dan menghitung biaya pajak jual 0,1% bagi trader.',
      },
    ],
    verificationChecklist: [
      'Berapa rasio Free Cash Flow terhadap total kas dividen yang dibagikan (target sehat ≥ 1,2x)?',
      'Apakah harga saham sudah naik > 15% dalam sebulan terakhir menjelang cum-date sehingga margin keamanan menipis?',
      'Apakah dividen didanai oleh laba operasional berulang atau keuntungan penjualan aset satu kali?',
      'Sudahkah saya mencatat jadwal reinvestasi dividen agar memenuhi syarat bebas PPh dividen dalam negeri?',
    ],
    bridgeRoute: {
      label: 'Cek Papan Dividen BEI',
      to: '/market-opportunity/dividends',
    },
    secondaryBridge: {
      label: 'Saring Saham FCF Kuat',
      to: '/market-opportunity/screener',
    },
  },
  {
    id: 'leverage-accrual-distress-2020-2023',
    period: '2020–2023',
    sectorTag: 'Kredit & Akuntansi Forensik',
    accentHex: '#be123c',
    title: 'Jebakan Laba Akuntansi (Akrual) vs Arus Kas & Gagal Bayar Utang',
    subtitle:
      'Mengapa rasio DER, Interest Coverage, Cash Realization Ratio, dan Altman Z-Score lebih jujur daripada angka laba bersih dan PBV 0,3x.',
    tickers: ['SMGR', 'INTP', 'PWON', 'BSDE'],
    marketMetrics: [
      { label: 'Bendera Merah Akrual', value: 'CFO < Laba Bersih selama 3+ tahun berturut-turut' },
      { label: 'Batas Aman Covenant Kredit', value: 'ICR ≥ 3,0x · Net Debt / EBITDA < 3,0x' },
      { label: 'Peringatan Value Trap', value: 'PBV 0,2x–0,5x dengan utang jatuh tempo menumpuk' },
    ],
    chronology:
      'Sepanjang periode 2016–2023 di sejumlah emiten konstruksi, infrastruktur, tekstil, hingga properti bermodal utang tinggi di BEI, laporan laba rugi berulang kali mencatat laba bersih positif padahal arus kas operasi (CFO) negatif karena tertahan di piutang proyek jangka panjang dan persediaan lambat terjual. Ketika biaya bunga naik dan perbankan memperketat refinancing pasca-pandemi, emiten ber-leverage tinggi terpaksa memasuki PKPU/restrukturisasi meski secara kosmetik terlihat "murah" di PBV 0,3x—sementara emiten semen dan properti berneraca konservatif mampu bertahan dan mencetak arus kas positif.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Ekspansi Berbasis Utang & Akrual Tinggi',
        dateLabel: '2017–2019',
        detail:
          'Pendapatan diakui agresif berbasis progres proyek sementara kas baru tertagih bertahun kemudian; utang berbunga naik lebih cepat daripada EBITDA.',
        marketSignal: 'Laba bersih tumbuh stabil, namun CFO negatif dan hari piutang (DSO) membengkak.',
      },
      {
        phase: 'Fase 2 · Guncangan Pendapatan & Pengetatan Kredit',
        dateLabel: '2020–2021',
        detail:
          'Pembayaran proyek tersendat, beban bunga memakan mayoritas laba operasi (ICR < 1,2x), dan bank memperketat batas covenant.',
        marketSignal: 'Penurunan peringkat kredit (Pefindo), pengajuan perpanjangan jatuh tempo obligasi/sukuk.',
      },
      {
        phase: 'Fase 3 · Ilusi "Saham Murah" PBV < 0,5x',
        dateLabel: '2021–2022',
        detail:
          'Investor pemburu PBV murah masuk karena melihat nilai buku besar, mengabaikan bahwa nilai aset piutang/persediaan rentan di-impair.',
        marketSignal: 'Rasio Altman Z-Score masuk zona distress (< 1,81) dan Piotroski F-Score turun ke 1–3.',
      },
      {
        phase: 'Fase 4 · Restrukturisasi, Suspensi & Konversi Utang',
        dateLabel: '2022–2024',
        detail:
          'Gagal bayar kupon atau PKPU memicu suspensi perdagangan berkepanjangan hingga potensi masuk Papan Pemantauan Khusus dan dilusi ekuitas berat.',
        marketSignal: 'Ekuitas pemegang saham tergerus akibat write-down dan penerbitan saham baru kepada kreditur.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Cash Realization (CFO / Net Income)',
        beforeCrisis: '< 0,3x (akrual negatif)',
        peakOrTrough: 'Negatif berturut-turut',
        recoveryOrAftermath: 'Standar sehat ≥ 0,85x – 1,0x',
      },
      {
        metric: 'Interest Coverage Ratio (EBIT / Bunga)',
        beforeCrisis: '1,8x – 2,2x (menipis)',
        peakOrTrough: '< 1,0x (gagal tutup bunga)',
        recoveryOrAftermath: 'Pembanding sehat ≥ 3,0x – 6,0x',
      },
      {
        metric: 'Net Debt / EBITDA',
        beforeCrisis: '4,0x – 6,0x',
        peakOrTrough: '> 8,0x / EBITDA negatif',
        recoveryOrAftermath: 'Emiten konservatif < 1,5x – 2,5x',
      },
      {
        metric: 'Altman Z-Score',
        beforeCrisis: '1,8 – 2,3 (zona abu-abu)',
        peakOrTrough: '< 1,2 (distress akut)',
        recoveryOrAftermath: 'Emiten kuat > 3,0 (zona aman)',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Analis Kualitas Kas & Neraca Bersih',
        approach:
          'Mensyaratkan kumulatif CFO 3 tahun ≥ 85% kumulatif laba bersih, ICR ≥ 3,0x, serta memilih emiten semen/properti ber-kas bersih atau utang terkendali.',
        outcome: 'Terhindar penuh dari kasus suspensi gagal bayar utang dan menjaga modal tetap likuid.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pemburu Value Trap Berbasis PBV Rendah',
        approach:
          'Membeli saham ber-PBV 0,3x–0,4x hanya karena PER tampak murah dan menganggap aset tetap/proyek pasti bernilai penuh.',
        outcome: 'Modal terkunci akibat suspensi efek, penghapusan nilai buku aset, dan restrukturisasi utang.',
        verdict: 'gagal',
      },
      {
        persona: 'Pemeriksa Catatan Kaki Utang & Piutang',
        approach:
          'Membaca jadwal jatuh tempo obligasi 12 bulan ke depan, opini auditor (Going Concern), serta umur piutang pihak berelasi.',
        outcome: 'Mendeteksi krisis likuiditas 4–6 kuartal sebelum suspensi bursa terjadi.',
        verdict: 'berhasil',
      },
    ],
    whatWorked: [
      'Menjadikan rasio CFO / Laba Bersih 3–5 tahun dan Free Cash Flow sebagai saringan wajib sebelum melirik rasio PER atau PBV.',
      'Menguji kesehatan neraca dengan Altman Z-Score, Piotroski F-Score, serta memantau pertumbuhan piutang relatif terhadap penjualan.',
      'Memeriksa jadwal jatuh tempo utang jangka pendek vs kas tersedia ditambah fasilitas kredit yang belum ditarik.',
    ],
    mistakeLessons: [
      'Value Trap Klasik: menyamakan harga di bawah nilai buku (PBV 0,3x) dengan Margin of Safety padahal ekuitas terancam utang senior.',
      'Hanya membaca headline pertumbuhan EPS tanpa mengecek apakah laba berubah menjadi uang tunai di laporan arus kas.',
      'Mengabaikan catatan kaki opini auditor, pelanggaran kovenan bank, dan lonjakan transaksi piutang afiliasi.',
    ],
    relatedTheoryIds: ['theory-3021', 'theory-0051', 'theory-0771', 'theory-2141', 'theory-3041'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-3021',
        roleTag: 'Audit Arus Kas',
        applicationNote: 'Membandingkan arus kas operasi terhadap laba bersih selama 3–5 tahun untuk menangkap akrual agresif sejak dini.',
      },
      {
        theoryId: 'theory-0051',
        roleTag: 'Skoring Fundamental',
        applicationNote: 'Menggunakan 9 sinyal Piotroski F-Score untuk memisahkan saham PBV rendah yang membaik dari value trap berutang.',
      },
      {
        theoryId: 'theory-0771',
        roleTag: 'Deteksi Kebangkrutan',
        applicationNote: 'Mengukur jarak perusahaan terhadap zona distress (< 1,81) sebelum peringkat kredit diturunkan.',
      },
      {
        theoryId: 'theory-2141',
        roleTag: 'Kapasitas Bayar Utang',
        applicationNote: 'Menguji berapa tahun EBITDA dibutuhkan melunasi utang bersih serta margin aman membayar bunga (ICR).',
      },
      {
        theoryId: 'theory-3041',
        roleTag: 'Forensik Piutang',
        applicationNote: 'Mendeteksi saat pertumbuhan piutang jauh melampaui pendapatan akibat penagihan macet atau channel stuffing.',
      },
    ],
    verificationChecklist: [
      'Apakah total Arus Kas Operasi 3 tahun terakhir minimal 80%–85% dari total Laba Bersih periode sama?',
      'Apakah Interest Coverage Ratio (EBIT / Beban Bunga) berada aman di atas 3,0x tanpa bergantung pendapatan non-operasional?',
      'Apakah ada utang obligasi atau pinjaman bank jatuh tempo dalam 12 bulan ke depan yang melampaui saldo kas?',
      'Sudahkah saya memeriksa opini auditor independen dan tren umur piutang di catatan atas laporan keuangan?',
    ],
    bridgeRoute: {
      label: 'Saring Kualitas Neraca',
      to: '/market-opportunity/screener',
    },
    secondaryBridge: {
      label: 'Cek Fundamental PWON',
      to: '/equity-research/workbench?symbol=PWON',
    },
  },
  {
    id: 'rate-hike-duration-rotation-2022-2024',
    period: '2022–2024',
    sectorTag: 'Makro, Suku Bunga & Rotasi Sektor',
    accentHex: '#0284c7',
    title: 'Kenaikan Suku Bunga Global, Tekanan Kurs & Rotasi Sektor BEI',
    subtitle:
      'Mengapa lonjakan biaya modal (WACC) memangkas saham pertumbuhan berdurasi panjang sambil memperkuat bank ber-CASA tinggi.',
    tickers: ['BBCA', 'BMRI', 'GOTO', 'TLKM'],
    marketMetrics: [
      { label: 'Kenaikan Suku Bunga Acuan', value: 'Fed +525 bps · BI-Rate 3,50% → 6,25%' },
      { label: 'Sensitivitas Diskonto WACC', value: 'Kenaikan Rf +150 bps memangkas nilai arus kas jauh' },
      { label: 'Pemenang Likuiditas Lokal', value: 'Bank ber-CASA > 70% menjaga biaya dana & NIM' },
    ],
    chronology:
      'Lonjakan inflasi global 2022 memaksa bank sentral AS menaikkan suku bunga paling agresif dalam empat dekade, diikuti Bank Indonesia menaikkan BI-Rate secara terukur dari 3,50% hingga 6,25% untuk menjaga selisih imbal hasil dan stabilitas Rupiah. Pergeseran rezim ini menciptakan rotasi tajam di BEI: saham teknologi berdurasi ekuitas panjang (arus kas positif masih jauh di masa depan) terkoreksi dalam akibat naiknya tingkat diskonto, sementara bank KBMI 4 berbiaya dana murah mampu memanen imbal hasil kredit lebih tinggi dan mencetak rekor laba.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Kejutan Inflasi & Penguatan Dolar (DXY)',
        dateLabel: 'Q1–Q3 2022',
        detail:
          'Imbal hasil obligasi global melesat, indeks DXY menembus > 110, dan investor global memangkas eksposur pada saham pertumbuhan tanpa laba berjalan.',
        marketSignal: 'Valuasi EV/Sales dan DCF saham teknologi mulai tertekan; arus keluar asing menguji ketahanan Rupiah.',
      },
      {
        phase: 'Fase 2 · Siklus Pengetatan BI-Rate',
        dateLabel: 'Agu 2022–Okt 2023',
        detail:
          'Bank Indonesia menaikkan suku bunga bertahap guna menjaga stabilitas kurs dan inflasi domestik di tengah dinamika "higher-for-longer".',
        marketSignal: 'Bank berbasis deposito mahal mengalami kenaikan Cost of Funds cepat, sedangkan bank ber-CASA tinggi menjaga spread NIM.',
      },
      {
        phase: 'Fase 3 · Divergensi Kinerja Sektoral BEI',
        dateLabel: '2023–Q1 2024',
        detail:
          'Emiten perbankan besar membukukan pertumbuhan laba bersih dua digit dan dividen rekor, sementara sektor sensitif bunga/impor tertekan biaya pembiayaan.',
        marketSignal: 'Rotasi institusional memusat ke bank ber-CASA tinggi, konsumer pokok, dan SBN tenor pendek-menengah.',
      },
      {
        phase: 'Fase 4 · Puncak Suku Bunga & Antisipasi Pelonggaran',
        dateLabel: 'Pertengahan–Akhir 2024',
        detail:
          'Ekspektasi penurunan suku bunga mulai mengembalikan minat bertahap pada aset berdurasi panjang (SBN FR panjang, properti, telekomunikasi menara).',
        marketSignal: 'Kurva imbal hasil dan arus masuk asing pada SBN menjadi indikator awal rotasi tahap berikutnya.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'BI-Rate / Suku Bunga Acuan',
        beforeCrisis: '3,50% (era pelonggaran 2021)',
        peakOrTrough: '6,25% (siklus ketat 2024)',
        recoveryOrAftermath: 'Mulai ruang pelonggaran bertahap',
      },
      {
        metric: 'Cost of Funds Bank CASA > 75% vs Bank Deposito',
        beforeCrisis: '1,1% vs 3,4%',
        peakOrTrough: '1,3% vs 5,2% (spread melebar)',
        recoveryOrAftermath: 'Keunggulan NIM tetap bertahan',
      },
      {
        metric: 'Dampak +200 bps WACC ke Saham Growth (Laba Thn 8–10)',
        beforeCrisis: 'Nilai kini sangat tinggi',
        peakOrTrough: '-30% s.d. -55% kompresi kelipatan',
        recoveryOrAftermath: 'Pasar tuntut arus kas positif dini',
      },
      {
        metric: 'Beban Bunga & Utang Valas Emiten Impor',
        beforeCrisis: 'Terkendali saat USD ~Rp14.300',
        peakOrTrough: 'Naik tajam saat USD > Rp16.000',
        recoveryOrAftermath: 'Emiten lindung nilai jauh lebih tangguh',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Allocator Durasi & Kualitas CASA',
        approach:
          'Memindahkan bobot ke bank ber-CASA > 70% dengan repricing kredit cepat, serta menaikkan asumsi Risk-Free Rate (SBN 10Y) di seluruh model DCF.',
        outcome: 'Portofolio mencetak return positif stabil lewat kenaikan laba dan dividen saat sektor growth tertekan.',
        verdict: 'berhasil',
      },
      {
        persona: 'Modeler DCF Era Suku Bunga Nol',
        approach:
          'Tetap memakai WACC 7% dan kelipatan terminal value tinggi dari era 2021 untuk menahan saham teknologi merugi penuh.',
        outcome: 'Menanggung koreksi kompresi valuasi jangka panjang sebelum arus kas positif terwujud.',
        verdict: 'gagal',
      },
      {
        persona: 'Rotator Siklus Makro Bertahap',
        approach:
          'Menjaga porsi obligasi bertangga pendek saat suku bunga naik, lalu memperpanjang durasi ke sektor sensitif bunga hanya setelah puncak inflasi terkonfirmasi.',
        outcome: 'Menghindari rugi mark-to-market obligasi 2022 dan menangkap peluang re-rating berikutnya.',
        verdict: 'berhasil',
      },
    ],
    whatWorked: [
      'Memperbarui Risk-Free Rate (yield SBN 10Y) dan Country Risk Premium di model WACC setiap rezim suku bunga bergeser.',
      'Menyeimbangkan durasi ekuitas portofolio antara pencetak kas berjalan saat ini (dividend/bank kuat) dan emiten pertumbuhan.',
      'Mengaudit struktur pendanaan bank (rasio CASA & repricing gap) serta eksposur utang/biaya impor USD pada emiten non-keuangan.',
    ],
    mistakeLessons: [
      'Memakai biaya modal era suku bunga rendah historis (2020–2021) untuk menilai saham yang baru menghasilkan kas 7–10 tahun lagi.',
      'Mengabaikan transmisi nilai tukar USD/IDR terhadap arus dana asing di indeks berkapitalisasi besar dan margin emiten importir.',
      'Menyamakan semua saham bank tanpa memeriksa seberapa besar ketergantungan mereka pada deposito berbiaya mahal.',
    ],
    relatedTheoryIds: ['theory-1021', 'theory-0571', 'theory-2661', 'theory-2611', 'theory-3201'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-1021',
        roleTag: 'Biaya Modal WACC',
        applicationNote: 'Mengukur bagaimana kenaikan suku bunga bebas risiko SBN langsung menekan nilai sekarang dari arus kas bebas masa depan.',
      },
      {
        theoryId: 'theory-0571',
        roleTag: 'Peta Rotasi Sektor',
        applicationNote: 'Membaca sektor mana yang diuntungkan vs tertekan sepanjang transisi dari fase ekspansi menuju pengetatan moneter.',
      },
      {
        theoryId: 'theory-2661',
        roleTag: 'Sensitivitas Neraca Bank',
        applicationNote: 'Menganalisis repricing gap aset vs liabilitas bank untuk memprediksi arah Net Interest Margin saat BI-Rate naik.',
      },
      {
        theoryId: 'theory-2611',
        roleTag: 'Ketahanan Biaya Dana',
        applicationNote: 'Menjelaskan mengapa bank dengan porsi tabungan & giro (CASA) dominan tidak perlu ikut perang bunga deposito.',
      },
      {
        theoryId: 'theory-3201',
        roleTag: 'Risiko Negara & Kurs',
        applicationNote: 'Menyesuaikan premi risiko negara (CRP) dan sensitivitas arus modal asing ketika spread suku bunga global menyempit.',
      },
    ],
    verificationChecklist: [
      'Apakah model valuasi DCF saya sudah memakai yield SBN 10Y terkini sebagai Risk-Free Rate?',
      'Seberapa sensitif nilai wajar saham pilihan saya jika WACC naik +150 bps lagi?',
      'Untuk saham perbankan: apakah rasio CASA > 65% dan tren Cost of Funds terjaga dalam 2 kuartal terakhir?',
      'Untuk emiten manufaktur/konsumer: berapa porsi bahan baku impor dan utang berbunga dalam USD yang belum di-hedge?',
    ],
    bridgeRoute: {
      label: 'Lihat Rotasi Sektor BEI',
      to: '/market-opportunity/sectors',
    },
    secondaryBridge: {
      label: 'Analisis Kurva & Obligasi',
      to: '/quant-studio/fixed-income',
    },
  },
  {
    id: 'tech-ipo-valuation-reset-2021-2023',
    period: '2021–2023',
    sectorTag: 'Teknologi & Valuasi Pertumbuhan',
    accentHex: '#7c3aed',
    title: 'Reset Valuasi Saham Teknologi, Unit Economics & Akhir Lock-Up IPO',
    subtitle:
      'Pelajaran dari koreksi 70%–90% saham teknologi pasca-IPO: membedakan GMV dari laba kontribusi riil, burn multiple, serta tekanan pasokan lock-up.',
    tickers: ['BUKA', 'GOTO', 'EMTK', 'BELI'],
    marketMetrics: [
      { label: 'Koreksi Pasca-Puncak IPO', value: '-70% s.d. -92% dalam 12–24 bulan' },
      { label: 'Kunci Ekonomi Unit', value: 'Take Rate, Contribution Margin & LTV/CAC ≥ 3x' },
      { label: 'Risiko Struktur Modal', value: 'Akhir Lock-Up, Saham MVS/SVS & SBC' },
    ],
    chronology:
      'Peluncuran Papan Ekonomi Baru BEI dan POJK 22/2021 tentang Saham dengan Hak Suara Multipel (MVS/SVS) membuka pintu masuknya perusahaan teknologi besar ke pasar publik Indonesia pada 2021–2022. Pada awalnya investor menghargai pertumbuhan GMV (Gross Merchandise Value) pada kelipatan Price-to-Sales tinggi, namun ketika modal ventura global mengering dan suku bunga naik, pasar menuntut jalan menuju EBITDA positif dan memeriksa ulang biaya kompensasi saham (SBC) serta berakhirnya periode penguncian (lock-up) pemegang saham pra-IPO.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Penawaran Perdana & Narasi Pertumbuhan Ekosistem',
        dateLabel: 'Agu 2021–Apr 2022',
        detail:
          'Antusiasme investor terhadap ekonomi digital mendorong valuasi IPO berbasis GMV/pendapatan ketika suku bunga masih mendekati titik terendah.',
        marketSignal: 'Porsi free float awal kecil (~4%–10%), sehingga permintaan awal cepat mengangkat harga di hari-hari pertama.',
      },
      {
        phase: 'Fase 2 · Perubahan Fokus Pasar ke Profitabilitas',
        dateLabel: 'Mei–Nov 2022',
        detail:
          'Investor institusi beralih dari metrik "growth at all costs" menuju margin kontribusi positif, rasio kas terhadap pembakaran tahunan (runway), dan efisiensi promosi.',
        marketSignal: 'Emiten harus memangkas subsidi/bakar uang, yang otomatis memperlambat laju pertumbuhan pengguna.',
      },
      {
        phase: 'Fase 3 · Berakhirnya Masa Lock-Up Pra-IPO',
        dateLabel: 'Akhir 2022–2023',
        detail:
          'Berakhirnya penguncian saham investor awal (8–12 bulan pasca-IPO) melepaskan pasokan saham raksasa ke pasar reguler sehingga memicu tekanan jual struktural.',
        marketSignal: 'Volume jual melonjak di sesi negosiasi dan reguler saat pemegang saham ventura merealisasikan likuiditas.',
      },
      {
        phase: 'Fase 4 · Rasionalisasi Operasi & Uji Daya Tahan Moat',
        dateLabel: '2023–2024',
        detail:
          'Perusahaan memangkas biaya tetap dan keluar dari lini bakar uang untuk mengejar Adjusted EBITDA positif, sementara pasar mengevaluasi seberapa lengket pengguna tanpa promo.',
        marketSignal: 'Harga saham bergerak menyamping mencari keseimbangan baru berbasis kas bersih dan jalur arus kas riil.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Kelipatan Valuasi (Price / Sales)',
        beforeCrisis: '15x – 35x (IPO awal)',
        peakOrTrough: 'Tertekan ke 1,2x – 3,5x',
        recoveryOrAftermath: 'Bergeser ke EV / Gross Profit & FCF',
      },
      {
        metric: 'Pasokan Saham Beredar (Free Float)',
        beforeCrisis: '4% – 10% (saat IPO)',
        peakOrTrough: 'Lonjakan pasokan pasca-lock-up',
        recoveryOrAftermath: 'Kepemilikan tersebar lebih luas',
      },
      {
        metric: 'Fokus Manajemen',
        beforeCrisis: 'Ekspansi GMV & akuisisi user',
        peakOrTrough: 'Pemangkasan promo & PHK efisiensi',
        recoveryOrAftermath: 'Contribution Margin & Cash Runway',
      },
      {
        metric: 'Beban Non-Kas (SBC / MESOP)',
        beforeCrisis: 'Sering diabaikan di Adjusted EBITDA',
        peakOrTrough: 'Menjadi sorotan dilusi tahunan',
        recoveryOrAftermath: 'Wajib dikurangi dari True FCF',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Analis Ekonomi Unit & Jadwal Lock-Up',
        approach:
          'Menilai Gross Profit Take-Rate bersih setelah insentif, memeriksa kalender akhir lock-up di prospektus, dan menunggu reset kelipatan pasca-pasokan masuk.',
        outcome: 'Menghindari kejatuhan -75% pasca-IPO dan baru mengkaji peluang ketika kas bersih > 40% kapitalisasi pasar.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pembeli Hari Pertama Terpikat GMV',
        approach:
          'Menganggap GMV transaksi sebagai pendapatan perusahaan serta mengabaikan biaya subsidi pelanggan dan beban kompensasi saham.',
        outcome: 'Terkejut saat pengetatan biaya menurunkan pertumbuhan sekaligus menekan harga saham jangka panjang.',
        verdict: 'gagal',
      },
      {
        persona: 'Pengaudit Tata Kelola MVS/SVS',
        approach:
          'Membaca klausul sunset hak suara multipel serta menghitung potensi dilusi MESOP di prospektus POJK 22/2021.',
        outcome: 'Memahami batas kendali pemegang saham minoritas sebelum mengalokasikan modal.',
        verdict: 'campuran',
      },
    ],
    whatWorked: [
      'Membedakan GMV (nilai transaksi kotor) dari Net Revenue dan Contribution Margin setelah dikurangi seluruh biaya promo & insentif.',
      'Menghitung Burn Multiple dan sisa Runway Kas serta memeriksa tanggal berakhirnya lock-up investor pra-IPO di prospektus.',
      'Memasukkan beban Stock-Based Compensation (SBC/MESOP) sebagai biaya ekonomi nyata di dalam proyeksi DCF.',
    ],
    mistakeLessons: [
      'Membayar kelipatan teknologi tinggi untuk bisnis dengan margin kotor tipis dan biaya akuisisi pelanggan (CAC) yang belum balik modal.',
      'Mengabaikan dampak pasokan saham pra-IPO ketika masa penguncian 8 bulan berakhir.',
      'Menggunakan metrik "Adjusted EBITDA" secara mentah tanpa mengecek arus kas bebas bersih setelah dilusi saham karyawan.',
    ],
    relatedTheoryIds: ['theory-2731', 'theory-2791', 'theory-3321', 'theory-3971', 'theory-1211'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-2731',
        roleTag: 'Ekonomi Unit',
        applicationNote: 'Menguji apakah keuntungan kotor seumur hidup satu pengguna (LTV) benar-benar melampaui biaya pemasarannya (CAC) tanpa subsidi.',
      },
      {
        theoryId: 'theory-2791',
        roleTag: 'Ketahanan Kas',
        applicationNote: 'Mengukur berapa banyak kas terbakar untuk menghasilkan tiap rupiah pendapatan baru serta sisa napas kas perusahaan.',
      },
      {
        theoryId: 'theory-3321',
        roleTag: 'Tata Kelola IPO',
        applicationNote: 'Memahami hak suara multipel (POJK 22/2021) pada papan ekonomi baru dan implikasinya terhadap perlindungan minoritas.',
      },
      {
        theoryId: 'theory-3971',
        roleTag: 'Durasi Keunggulan',
        applicationNote: 'Menguji apakah penurunan pertumbuhan pasca-pemangkasan subsidi menandakan moat lemah atau daya tahan sejati.',
      },
      {
        theoryId: 'theory-1211',
        roleTag: 'Deteksi Gelembung',
        applicationNote: 'Mengenali pola akselerasi parabola dan pembalikan cepat pada fase euforia tematik pasca-penawaran perdana.',
      },
    ],
    verificationChecklist: [
      'Berapa Take Rate bersih dan Contribution Margin aktual setelah seluruh promo/subsidi dikurangkan?',
      'Kapan tanggal berakhirnya periode lock-up investor pra-IPO dan berapa persen total saham yang berpotensi masuk ke pasar?',
      'Apakah jalur menuju Free Cash Flow positif sudah memperhitungkan dilusi kompensasi saham karyawan (SBC/MESOP)?',
      'Apakah pelanggan tetap bertahan saat subsidi/diskon dihentikan?',
    ],
    bridgeRoute: {
      label: 'Evaluasi Valuasi GOTO',
      to: '/equity-research/valuation?symbol=GOTO',
    },
    secondaryBridge: {
      label: 'Cek Arus Broker GOTO',
      to: '/smart-money-lab/GOTO',
    },
  },
  {
    id: 'special-monitoring-fca-2024',
    period: '2023–2024',
    sectorTag: 'Mikrostruktur & Regulasi BEI',
    accentHex: '#0f766e',
    title: 'Papan Pemantauan Khusus, Notasi Khusus & Full Call Auction (FCA) BEI',
    subtitle:
      'Cara mekanisme lelang penuh (FCA), free float rendah, dan notasi risiko mengubah likuiditas serta penemuan harga di bursa.',
    tickers: ['BREN', 'CUAN', 'WSKT', 'GIAA'],
    marketMetrics: [
      { label: 'Mekanisme Lelang FCA', value: '5 sesi blind orderbook per hari · batas gerak ±10%' },
      { label: 'Kriteria Pemicu Utama', value: 'Notasi E/L/M, likuiditas rendah, atau suspensi > 1 hari' },
      { label: 'Pelajaran Likuiditas', value: 'Free float sempit memperbesar dampak harga & risiko keluar' },
    ],
    chronology:
      'Pada 2023–2024, BEI mengimplementasikan Papan Pemantauan Khusus tahap penuh menggunakan mekanisme Full Call Auction (FCA) untuk melindungi investor dari saham berisiko fundamental, suspensi panjang, atau likuiditas sangat tipis, sekaligus memberi peluang perdagangan terukur dengan batas auto-rejection 10% (dan harga minimum Rp1). Implementasi ini memicu penyesuaian tajam ketika beberapa saham berkapitalisasi besar ber-free float ketat sempat masuk papan pemantauan akibat suspensi volatilitas berulang sebelum akhirnya dievaluasi kembali mekanismenya.',
    timelinePhases: [
      {
        phase: 'Fase 1 · Pemberlakuan Notasi Khusus & Pemantauan Hibrida',
        dateLabel: '2021–2023',
        detail:
          'BEI memperkenalkan huruf notasi (E: ekuitas negatif, X: pemantauan khusus, M: permohonan PKPU, L: telat laporan) sebagai peringatan dini langsung di kode ticker.',
        marketSignal: 'Investor ritel sering mengabaikan huruf notasi saat mengejar pantulan teknikal jangka pendek.',
      },
      {
        phase: 'Fase 2 · Aktivasi Full Call Auction (FCA) Tahap II',
        dateLabel: 'Mar–Mei 2024',
        detail:
          'Seluruh saham dengan notasi X dipindahkan dari lelang berkelanjutan ke 5 sesi call auction tertutup per hari tanpa tampilan penuh antrean bid-offer.',
        marketSignal: 'Likuiditas mengering seketika; saham yang tersuspensi > 1 hari langsung terjebak harga ARB FCA Rp10% beruntun saat dibuka.',
      },
      {
        phase: 'Fase 3 · Kasus Free Float Ketat & Dampak Indeks',
        dateLabel: 'Mei–Jun 2024',
        detail:
          'Masuknya saham berkapitalisasi raksasa akibat aturan suspensi lebih dari satu hari membuktikan sensitivitas bobot IHSG dan keputusan rebalancing penyedia indeks global.',
        marketSignal: 'Volatilitas tajam di IHSG serta evaluasi ulang kriteria FCA oleh otoritas bursa pada Juni 2024.',
      },
      {
        phase: 'Fase 4 · Penyempurnaan Kriteria & Disiplin Likuiditas',
        dateLabel: 'Pertengahan 2024–Kini',
        detail:
          'BEI menyempurnakan syarat suspensi, likuiditas, dan kriteria keluar dari papan pemantauan khusus agar penemuan harga tetap sehat.',
        marketSignal: 'Pelaku pasar profesional kini memasukkan skor Amihud illiquidity & pemantauan notasi sebagai filter wajib pra-beli.',
      },
    ],
    prePostMatrix: [
      {
        metric: 'Transparansi Orderbook Harian',
        beforeCrisis: 'Continuous trading (bid-offer penuh)',
        peakOrTrough: 'Blind call auction 5 sesi (IEP/IEV saja)',
        recoveryOrAftermath: 'Kewaspadaan terhadap pemicu kriteria X',
      },
      {
        metric: 'Batas Harga Minimum & Gerak',
        beforeCrisis: 'Rp50 & ARA/ARB 20%–35%',
        peakOrTrough: 'Rp1 & batas harian ±10% (FCA)',
        recoveryOrAftermath: 'Risiko antrean jual menumpuk lebih nyata',
      },
      {
        metric: 'Dampak Free Float Ketat',
        beforeCrisis: 'Harga mudah terdorong naik tipis volume',
        peakOrTrough: 'Suspensi berulang memicu risiko papan X',
        recoveryOrAftermath: 'Bobot indeks MSCI/FTSE cek free float ketat',
      },
      {
        metric: 'Keterbukaan Risiko Emiten',
        beforeCrisis: 'Tersimpan di catatan laporan keuangan',
        peakOrTrough: 'Ditandai notasi E, M, L, S, Y, X',
        recoveryOrAftermath: 'Filter wajib sebelum penentuan ukuran posisi',
      },
    ],
    investorPlaybooks: [
      {
        persona: 'Trader & Investor Sadar Mikrostruktur',
        approach:
          'Selalu mengecek papan pencatatan, free float, riwayat suspensi UMA/tunggu, dan rasio Amihud illiquidity sebelum menaruh dana > 2% portofolio.',
        outcome: 'Terhindar dari jebakan tidak bisa menjual posisi ketika saham beralih ke lelang tertutup FCA.',
        verdict: 'berhasil',
      },
      {
        persona: 'Pemburu Momentum Tanpa Cek Notasi & Suspensi',
        approach:
          'Mengejar saham yang sudah naik ratusan persen dan terkena Unusual Market Activity (UMA) serta suspensi pertama kali.',
        outcome: 'Terjebak suspensi lanjutan dan perubahan aturan perdagangan yang menyulitkan eksekusi keluar.',
        verdict: 'gagal',
      },
      {
        persona: 'Pengaudit Laporan & Kepatuhan Tata Kelola',
        approach:
          'Segera mengevaluasi pengurangan posisi begitu muncul notasi L (telat lapor), E (ekuitas negatif), atau penggantian auditor mendadak.',
        outcome: 'Melindungi modal jauh sebelum saham berpindah ke Papan Pemantauan Khusus.',
        verdict: 'berhasil',
      },
    ],
    whatWorked: [
      'Memeriksa papan pencatatan (Utama, Pengembangan, Ekonomi Baru, atau Pemantauan Khusus) serta huruf notasi resmi BEI sebelum membeli.',
      'Mengukur kedalaman likuiditas harian (nilai transaksi rata-rata & Amihud illiquidity) serta persentase free float aktual.',
      'Menghindari mengejar reli parabola yang sudah memicu teguran UMA atau berisiko suspensi bursa lebih dari satu hari.',
    ],
    mistakeLessons: [
      'Menganggap papan Rp50 atau aturan bursa bersifat permanen sehingga lalai membaca perubahan regulasi mikrostruktur pasar.',
      'Membeli saham ber-notasi ekuitas negatif (E) atau restrukturisasi utang (M) dengan ukuran posisi besar seperti bluechip.',
      'Mengabaikan risiko kelayakan masuk/keluar indeks global (MSCI/FTSE) akibat porsi free float yang terlalu sempit.',
    ],
    relatedTheoryIds: ['theory-1521', 'theory-1531', 'theory-0841', 'theory-0891', 'theory-3061'],
    theoryDeepLinks: [
      {
        theoryId: 'theory-1521',
        roleTag: 'Regulasi Papan BEI',
        applicationNote: 'Memahami kriteria masuk-keluar Papan Pemantauan Khusus, huruf notasi risiko, dan aturan mekanisme Full Call Auction.',
      },
      {
        theoryId: 'theory-1531',
        roleTag: 'Bobot & Free Float',
        applicationNote: 'Mengukur mengapa saham ber-free float tipis sangat rentan lonjakan ekstrem maupun sanksi suspensi dan aturan indeks global.',
      },
      {
        theoryId: 'theory-0841',
        roleTag: 'Ukur Biaya Keluar',
        applicationNote: 'Menghitung rasio illikuiditas Amihud agar ukuran posisi Anda tidak melebihi kapasitas serap antrean pasar.',
      },
      {
        theoryId: 'theory-0891',
        roleTag: 'Mekanisme Call Auction',
        applicationNote: 'Membaca pembentukan Indicative Equilibrium Price (IEP) dan Volume (IEV) saat bursa beralih ke sistem lelang tertutup.',
      },
      {
        theoryId: 'theory-3061',
        roleTag: 'Sinyal Auditor',
        applicationNote: 'Mengenali keterlambatan rilis laporan, opini modifikasi, dan catatan Going Concern sebelum memicu notasi bursa.',
      },
    ],
    verificationChecklist: [
      'Apakah saham ini memiliki huruf notasi khusus (E, L, M, X, atau lainnya) atau riwayat UMA/suspensi 3 bulan terakhir?',
      'Berapa persen free float aktual dan rata-rata nilai transaksi harian dibanding nilai posisi yang ingin saya beli?',
      'Apakah perusahaan sudah menerbitkan laporan keuangan audit tepat waktu dengan opini wajar tanpa catatan Going Concern?',
      'Jika besok likuiditas tiba-tiba turun 70%, apakah saya masih bisa keluar tanpa merusak harga lebih dari 5%?',
    ],
    bridgeRoute: {
      label: 'Uji Likuiditas & Screener',
      to: '/market-opportunity/screener',
    },
    secondaryBridge: {
      label: 'Validasi Strategi Quant',
      to: '/quant-studio/validation',
    },
  },
];

