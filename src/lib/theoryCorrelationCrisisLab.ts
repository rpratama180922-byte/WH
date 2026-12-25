export type CorrelationCrisisVerdict = 'kokoh' | 'rentan_terkonsentrasi' | 'korelasi_runtuh';
export type CorrelationActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type MatrixDisplayMode = 'side_by_side' | 'calm' | 'crisis';

export interface CorrelationCrisisParams {
  crisisCorrTarget: number; // -0.20 to 0.95
  cashBufferPct: number; // 0 to 40 (%)
}

export interface CorrelationTransmissionStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartP: number; // 1..12
  highlightEndP: number; // 1..12
  whyItHappens: string;
  fundamentalTrigger: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface CorrelationPeriodPoint {
  periodIndex: number; // 1..12
  label: string; // P1..P12
  naivePortfolioIndex: number; // base 100
  hedgedPortfolioIndex: number; // base 100
  rollingCorr: number; // -0.30..0.95
  periodHeadline: string;
  periodNote: string;
}

export interface CorrelationActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  timingLabel: string;
  stance: 'barbell_rebalance' | 'gradual_cash' | 'passive_hold' | 'panic_or_leverage';
  outcome: CorrelationActionOutcome;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
  basePeriodReturnsPct: number[]; // length 12
  baseSlippagePct: number;
  disciplineScore: number;
}

export interface CorrelationCrisisScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  assetContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  calmIllusionText: string;
  crisisRealityText: string;
  whySummary: string;
  actionSummary: string;
  assetLabels: [string, string, string, string, string];
  calmMatrix: number[][]; // 5x5 symmetric, diagonal 1
  crisisMatrix: number[][]; // 5x5 symmetric, diagonal 1
  defaultParams: CorrelationCrisisParams;
  relatedTheoryIds: string[];
  transmissionSteps: CorrelationTransmissionStep[]; // length 4
  periods: CorrelationPeriodPoint[]; // length 12
  actions: CorrelationActionChoice[]; // length 4
}

export interface SimulatedCorrelationActionEval {
  action: CorrelationActionChoice;
  equityCurvePct: Array<{ label: string; cumReturnPct: number }>;
  netReturnPct: number;
  maxDrawdownPct: number;
  cvar95Pct: number; // average of worst 2 period returns (magnitude negative or positive loss)
  recoveryNeededPct: number; // gain needed to break even from max drawdown
  opportunityCostPct: number; // vs optimal
  effectiveOutcome: CorrelationActionOutcome;
}

export interface CorrelationCrisisSimulationOutput {
  calmAvgCorr: number;
  crisisAvgCorrBase: number;
  dynamicCrisisMatrix: number[][];
  dynamicCrisisAvgCorr: number;
  effectiveAvgCorrWithCash: number;
  calmEffectiveBets: number;
  crisisEffectiveBets: number;
  corrJumpDelta: number;
  verdict: CorrelationCrisisVerdict;
  simulatedPeriods: CorrelationPeriodPoint[];
  evaluations: SimulatedCorrelationActionEval[];
  selectedEvaluation: SimulatedCorrelationActionEval;
  optimalEvaluation: SimulatedCorrelationActionEval;
  trapEvaluation: SimulatedCorrelationActionEval;
  disciplineEdgePct: number;
}

export interface CorrelationCrisisCaseProgress {
  scenarioId: string;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  selectedActionId: string | null;
  matrixMode: MatrixDisplayMode;
  params: CorrelationCrisisParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface CorrelationCrisisLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, CorrelationCrisisCaseProgress>;
  updatedAtIso: string;
}

export const CORRELATION_CRISIS_STORAGE_KEY = 'wealthrio.theory-hub.correlation-crisis-lab.v1';
const MAX_REFLECTION_CHARS = 400;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeAverageOffDiagCorr(matrix: number[][]): number {
  const n = matrix.length;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      sum += matrix[i][j];
      count += 1;
    }
  }
  return count > 0 ? round2(sum / count) : 0;
}

export function computeEffectiveIndependentBets(avgCorr: number, n = 5): number {
  const safeCorr = Math.max(0, Math.min(0.99, avgCorr));
  return round2(n / (1 + (n - 1) * safeCorr));
}

export const CORRELATION_CRISIS_SCENARIOS: CorrelationCrisisScenario[] = [
  {
    id: 'cc-ilusi-10-saham',
    title: 'Ilusi 10 Saham Beda Sektor (Satu Faktor Beta)',
    shortTitle: 'Ilusi 10 Saham',
    categoryTag: 'Diversifikasi Semu · Faktor Domestik Tunggal',
    assetContext: 'Portofolio 100% Saham Besar BEI Lintas Sektor',
    difficulty: 'PEMULA',
    calmIllusionText: 'Di masa tenang, 5 sektor tampak bergerak mandiri dengan korelasi rata-rata hanya +0,28.',
    crisisRealityText: 'Saat arus dana asing keluar tajam, kelima sektor jatuh serempak ke korelasi rata-rata +0,82.',
    whySummary:
      'Membeli banyak kode saham dalam satu pasar ekuitas hanya mengurangi risiko spesifik perusahaan, bukan risiko faktor sistemik. Saat likuiditas menyusut, satu faktor makro (arus dana asing & sentimen indeks) mendominasi seluruh harga.',
    actionSummary:
      'Ukur diversifikasi dari sumber risiko (faktor PCA, durasi, mata uang, kas), bukan dari jumlah ticker di portofolio.',
    assetLabels: ['Bank', 'Otomotif', 'Properti', 'Konsumer', 'Telko'],
    calmMatrix: [
      [1.0, 0.36, 0.34, 0.22, 0.28],
      [0.36, 1.0, 0.31, 0.25, 0.19],
      [0.34, 0.31, 1.0, 0.24, 0.26],
      [0.22, 0.25, 0.24, 1.0, 0.35],
      [0.28, 0.19, 0.26, 0.35, 1.0],
    ],
    crisisMatrix: [
      [1.0, 0.86, 0.84, 0.78, 0.81],
      [0.86, 1.0, 0.85, 0.76, 0.79],
      [0.84, 0.85, 1.0, 0.79, 0.82],
      [0.78, 0.76, 0.79, 1.0, 0.85],
      [0.81, 0.79, 0.82, 0.85, 1.0],
    ],
    defaultParams: {
      crisisCorrTarget: 0.82,
      cashBufferPct: 5,
    },
    relatedTheoryIds: [
      'theory-0981', // Evans-Archer Diversification Limit
      'theory-0381', // PCA Factor Decomposition
      'theory-0101', // Mean-Variance Optimization
      'theory-0431', // Mental Accounting
      'theory-0911', // Asimetri Pemulihan Drawdown
    ],
    transmissionSteps: [
      {
        id: 'cc1-s1',
        stepOrder: 1,
        stageTag: 'Masa Tenang',
        shortLabel: 'Ilusi Banyak Ticker',
        title: 'Kenyamanan Semu dari 5 Sektor Berbeda',
        highlightStartP: 1,
        highlightEndP: 3,
        whyItHappens:
          'Saat ekonomi stabil, kabar laba tiap emiten berbeda sehingga grafik harian tampak saling meniadakan. Investor mengira portofolionya sudah memiliki 3–4 sumber return terpisah.',
        fundamentalTrigger: 'Risiko spesifik perusahaan mendominasi volatilitas harian di masa tenang.',
        behavioralTrap: 'Mental Accounting: menghitung jumlah kode saham, bukan faktor risiko yang sama.',
        visualCue: 'Pada P1–P3 korelasi bergulir masih rendah di sekitar 0,25–0,32.',
        linkedTheoryId: 'theory-0981',
      },
      {
        id: 'cc1-s2',
        stepOrder: 2,
        stageTag: 'Pemicu',
        shortLabel: 'Outflow Indeks',
        title: 'Tekanan Jual Pasif pada Saham Berlikuiditas Tinggi',
        highlightStartP: 4,
        highlightEndP: 6,
        whyItHappens:
          'Dana institusi asing mengurangi bobot indeks secara serentak lewat penjualan keranjang (basket selling). Saham paling likuid lintas sektor menjadi sasaran utama pencairan.',
        fundamentalTrigger: 'Arus keluar dana ETF & reksa dana indeks memukul semua konstituen sekaligus.',
        behavioralTrap: 'Status Quo Bias: menolak mengurangi bobot ekuitas karena yakin "sektor konsumer aman".',
        visualCue: 'Pada P4–P6 korelasi melonjak cepat dari 0,32 ke 0,68.',
        linkedTheoryId: 'theory-0381',
      },
      {
        id: 'cc1-s3',
        stepOrder: 3,
        stageTag: 'Penularan',
        shortLabel: 'Korelasi +0,82',
        title: 'Lima Sektor Menyusut Menjadi Satu Taruhan Tunggal',
        highlightStartP: 7,
        highlightEndP: 9,
        whyItHappens:
          'Ketika kepanikan meningkat, investor menjual aset yang masih untung untuk menutup kerugian atau panggilan margin. Jumlah taruhan independen jatuh dari 2,4 menjadi hampir 1,1.',
        fundamentalTrigger: 'Satu faktor risiko ekuitas domestik menguasai lebih dari 80% varians harian.',
        behavioralTrap: 'Herding & Panik: semua pelaku pasar melarikan diri melalui pintu keluar sempit yang sama.',
        visualCue: 'Pada P7–P9 indeks naif merosot tajam sementara korelasi menempel di atas 0,80.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'cc1-s4',
        stepOrder: 4,
        stageTag: 'Pemulihan',
        shortLabel: 'Beban Drawdown',
        title: 'Asimetri Pemulihan & Keunggulan Penyangga Kas',
        highlightStartP: 10,
        highlightEndP: 12,
        whyItHappens:
          'Portofolio yang jatuh -30% membutuhkan kenaikan +42,9% hanya untuk balik modal. Sebaliknya, portofolio dengan kas dan aset rendah korelasi segera membeli ulang di harga diskon.',
        fundamentalTrigger: 'Asimetri matematis drawdown memperbesar jarak kinerja jangka panjang.',
        behavioralTrap: 'Myopic Loss Aversion: menjual di dasar P9 dan kehilangan pantulan awal P10–P12.',
        visualCue: 'Pada P10–P12 garis terlindungi pulih melampaui modal awal jauh lebih cepat.',
        linkedTheoryId: 'theory-0911',
      },
    ],
    periods: [
      { periodIndex: 1, label: 'P1', naivePortfolioIndex: 100, hedgedPortfolioIndex: 100, rollingCorr: 0.26, periodHeadline: 'Ekspansi tenang', periodNote: 'Kinerja 5 sektor tersebar wajar.' },
      { periodIndex: 2, label: 'P2', naivePortfolioIndex: 103, hedgedPortfolioIndex: 102, rollingCorr: 0.28, periodHeadline: 'Rotasi mikro', periodNote: 'Properti naik sementara konsumer datar.' },
      { periodIndex: 3, label: 'P3', naivePortfolioIndex: 106, hedgedPortfolioIndex: 104, rollingCorr: 0.30, periodHeadline: 'Rasa aman', periodNote: 'Investor yakin 5 sektor sudah cukup aman.' },
      { periodIndex: 4, label: 'P4', naivePortfolioIndex: 102, hedgedPortfolioIndex: 102, rollingCorr: 0.44, periodHeadline: 'Outflow awal', periodNote: 'Dana asing mulai memangkas keranjang indeks.' },
      { periodIndex: 5, label: 'P5', naivePortfolioIndex: 96, hedgedPortfolioIndex: 99, rollingCorr: 0.58, periodHeadline: 'Tekanan meluas', periodNote: 'Bank & otomotif jatuh bersamaan.' },
      { periodIndex: 6, label: 'P6', naivePortfolioIndex: 90, hedgedPortfolioIndex: 96, rollingCorr: 0.70, periodHeadline: 'Retak korelasi', periodNote: 'Konsumer defensif mulai ikut tertekan.' },
      { periodIndex: 7, label: 'P7', naivePortfolioIndex: 82, hedgedPortfolioIndex: 93, rollingCorr: 0.79, periodHeadline: 'Jual paksa', periodNote: 'Likuidasi margin mendorong telko ikut turun.' },
      { periodIndex: 8, label: 'P8', naivePortfolioIndex: 74, hedgedPortfolioIndex: 91, rollingCorr: 0.85, periodHeadline: 'Puncak krisis', periodNote: 'Hampir semua saham jatuh searah.' },
      { periodIndex: 9, label: 'P9', naivePortfolioIndex: 71, hedgedPortfolioIndex: 92, rollingCorr: 0.82, periodHeadline: 'Kapitulasi', periodNote: 'Sentimen tergelap; ritel menjual massal.' },
      { periodIndex: 10, label: 'P10', naivePortfolioIndex: 78, hedgedPortfolioIndex: 98, rollingCorr: 0.64, periodHeadline: 'Stabilisasi', periodNote: 'Kas digunakan masuk bertahap di valuasi rendah.' },
      { periodIndex: 11, label: 'P11', naivePortfolioIndex: 85, hedgedPortfolioIndex: 104, rollingCorr: 0.48, periodHeadline: 'Normalisasi', periodNote: 'Diferensiasi fundamental mulai kembali.' },
      { periodIndex: 12, label: 'P12', naivePortfolioIndex: 91, hedgedPortfolioIndex: 109, rollingCorr: 0.36, periodHeadline: 'Hasil akhir', periodNote: 'Portofolio naif masih rugi -9%; disiplin unggul jauh.' },
    ],
    actions: [
      {
        id: 'cc1-act-a',
        code: 'A',
        label: 'Rebalancing Barbell & Kas Defensif: Pisahkan faktor risiko (kas/SBN pendek 25%) & tambah bertahap di P9–P10',
        timingLabel: 'Terencana & Antifragile',
        stance: 'barbell_rebalance',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memisahkan eksposur ke kas/SBN pendek mencegah semua aset jatuh bersamaan dan menyediakan amunisi saat pasar menyerah.',
        actionPlaybookRule: 'Batasi eksposur pada satu faktor risiko makro; simpan penyangga kas sebelum krisis datang.',
        linkedTheoryId: 'theory-0991',
        basePeriodReturnsPct: [1.6, 1.8, 1.4, -0.8, -1.6, -1.2, -1.5, -0.8, 0.9, 5.2, 4.6, 3.8],
        baseSlippagePct: 0.25,
        disciplineScore: 97,
      },
      {
        id: 'cc1-act-b',
        code: 'B',
        label: 'Volatility Targeting Bertahap: Turunkan bobot ekuitas saat korelasi menembus 0,60 di P5–P6',
        timingLabel: 'Kontrol Risiko Adaptif',
        stance: 'gradual_cash',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Aturan objektif berbasis volatilitas & korelasi memangkas eksposur sebelum puncak krisis P8 sehingga drawdown tetap dangkal.',
        actionPlaybookRule: 'Kecilkan ukuran posisi secara otomatis ketika korelasi lintas sektor melompat tajam.',
        linkedTheoryId: 'theory-0941',
        basePeriodReturnsPct: [2.1, 2.3, 1.9, -1.6, -3.1, -1.8, -1.4, -1.1, 0.5, 3.4, 3.2, 2.8],
        baseSlippagePct: 0.45,
        disciplineScore: 88,
      },
      {
        id: 'cc1-act-c',
        code: 'C',
        label: 'Tahan Pasif 100% Saham Lintas Sektor: Percaya "diversifikasi 5 sektor cukup untuk jangka panjang"',
        timingLabel: 'Tahan Pasif',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Meski tidak menjual di dasar, drawdown tajam -33% menguras waktu pemulihan dan meninggalkan return negatif di akhir P12.',
        actionPlaybookRule: 'Diversifikasi antar-ticker dalam satu kelas aset tetap menyimpan risiko penuh saat krisis sistemik.',
        linkedTheoryId: 'theory-0911',
        basePeriodReturnsPct: [3.0, 2.9, 2.8, -3.8, -5.9, -6.2, -8.9, -9.8, -4.1, 9.8, 8.9, 7.1],
        baseSlippagePct: 0.15,
        disciplineScore: 54,
      },
      {
        id: 'cc1-act-d',
        code: 'D',
        label: 'Average Down dengan Margin di P6 lalu Panik Jual di Dasar P9 saat Margin Call',
        timingLabel: 'Leverage & Panik',
        stance: 'panic_or_leverage',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menambah leverage tepat saat korelasi mendekati 1 melipatgandakan kerugian ekor hingga terpaksa menjual di titik terendah.',
        actionPlaybookRule: 'Jangan pernah menggunakan utang margin untuk mengejar rata-rata bawah saat korelasi krisis meningkat.',
        linkedTheoryId: 'theory-0471',
        basePeriodReturnsPct: [3.0, 2.9, 2.8, -3.8, -5.9, -8.4, -12.6, -14.2, -6.5, 0.3, 0.3, 0.3],
        baseSlippagePct: 1.6,
        disciplineScore: 14,
      },
    ],
  },
  {
    id: 'cc-kontagion-usd',
    title: 'Kontagion Likuiditas Global (Lonjakan Dolar AS)',
    shortTitle: 'Kontagion USD',
    categoryTag: 'Risk-Off Global · Guncangan Likuiditas',
    assetContext: 'Multi-Aset Berisiko: Growth, Komoditas, EM, Properti & Aset Digital',
    difficulty: 'MENENGAH',
    calmIllusionText: 'Aset global terlihat tersebar lintas geografi dengan korelasi tenang hanya +0,22.',
    crisisRealityText: 'Saat biaya pendanaan USD melonjak, semua aset berisiko dijual bersamaan untuk menutup kewajiban dolar.',
    whySummary:
      'Dalam krisis likuiditas global, yang dijual bukan selalu aset terburuk melainkan aset paling likuid yang bisa segera diubah menjadi kas USD. Akibatnya, korelasi lintas negara dan aset melonjak ke +0,86.',
    actionSummary:
      'Siapkan likuiditas berdenominasi keras/kas berkualitas serta batasi aset bervolatilitas ekstrem dengan aturan ukuran posisi.',
    assetLabels: ['Growth', 'Komoditas', 'Digital', 'Properti', 'EM Saham'],
    calmMatrix: [
      [1.0, 0.14, 0.32, 0.21, 0.28],
      [0.14, 1.0, 0.12, 0.26, 0.35],
      [0.32, 0.12, 1.0, 0.08, 0.19],
      [0.21, 0.26, 0.08, 1.0, 0.29],
      [0.28, 0.35, 0.19, 0.29, 1.0],
    ],
    crisisMatrix: [
      [1.0, 0.82, 0.88, 0.84, 0.87],
      [0.82, 1.0, 0.79, 0.85, 0.89],
      [0.88, 0.79, 1.0, 0.81, 0.86],
      [0.84, 0.85, 0.81, 1.0, 0.88],
      [0.87, 0.89, 0.86, 0.88, 1.0],
    ],
    defaultParams: {
      crisisCorrTarget: 0.86,
      cashBufferPct: 5,
    },
    relatedTheoryIds: [
      'theory-2391', // Global Dollar Liquidity & Financial Cycle
      'theory-0931', // Expected Shortfall (CVaR)
      'theory-0841', // Amihud Illiquidity Ratio
      'theory-0461', // Herding & Information Cascades
      'theory-0971', // Stress Testing Skenario
    ],
    transmissionSteps: [
      {
        id: 'cc2-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Global',
        shortLabel: 'Tersebar Geografi',
        title: 'Mengira Beda Negara & Aset Berarti Bebas Risiko Bersama',
        highlightStartP: 1,
        highlightEndP: 3,
        whyItHappens:
          'Saat dolar AS murah dan likuiditas global melimpah, tiap aset naik karena katalis berbeda—teknologi, siklus barang mentah, maupun adopsi digital.',
        fundamentalTrigger: 'Likuiditas dolar global menopang semua aset berisiko secara diam-diam.',
        behavioralTrap: 'Recency Bias: memproyeksikan korelasi rendah 3 tahun terakhir sebagai hukum permanen.',
        visualCue: 'Pada P1–P3 korelasi tampak sangat jinak di rentang 0,18–0,25.',
        linkedTheoryId: 'theory-2391',
      },
      {
        id: 'cc2-s2',
        stepOrder: 2,
        stageTag: 'Squeeze USD',
        shortLabel: 'Dash for Cash',
        title: 'Pengetatan Dolar Mengeringkan Buku Order',
        highlightStartP: 4,
        highlightEndP: 6,
        whyItHappens:
          'Kenaikan suku bunga mendadak dan penguatan indeks dolar memaksa dana lindung nilai menutup posisi utang. Spread jual-beli melebar tajam (risiko illikuiditas Amihud).',
        fundamentalTrigger: 'Kewajiban margin dan pendanaan dolar membutuhkan kas tunai secepatnya.',
        behavioralTrap: 'Anchoring: menunggu harga aset digital/komoditas kembali ke puncak kemarin sebelum bertindak.',
        visualCue: 'Pada P4–P6 korelasi melompat cepat menuju 0,72.',
        linkedTheoryId: 'theory-0841',
      },
      {
        id: 'cc2-s3',
        stepOrder: 3,
        stageTag: 'Kontagion',
        shortLabel: 'CVaR Membengkak',
        title: 'Risiko Ekor Terjadi Serentak di Semua Portofolio',
        highlightStartP: 7,
        highlightEndP: 9,
        whyItHappens:
          'Model risiko VaR standar yang memakai data tenang gagal menangkap kerugian ekstrem. Semua aset berisiko membukukan korelasi +0,86–0,91.',
        fundamentalTrigger: 'Tail dependence melonjak drastis pada rezim stres likuiditas.',
        behavioralTrap: 'Loss Aversion & Panik: ketakutan kehilangan seluruh modal memicu penjualan bersamaan.',
        visualCue: 'Pada P7–P9 garis naif menembus jauh di bawah 70.',
        linkedTheoryId: 'theory-0931',
      },
      {
        id: 'cc2-s4',
        stepOrder: 4,
        stageTag: 'Evaluasi',
        shortLabel: 'Uji Stres Nyata',
        title: 'Manfaat Stress Testing & Ukuran Posisi Berbasis Risiko',
        highlightStartP: 10,
        highlightEndP: 12,
        whyItHappens:
          'Investor yang sejak awal menguji skenario krisis dolar menjaga kas dan membatasi aset bervolatilitas ekstrem tetap tenang membeli peluang saat spread mulai menyempit.',
        fundamentalTrigger: 'Disiplin ukuran posisi menyelamatkan modal dari risiko kehancuran permanen.',
        behavioralTrap: 'Overconfidence: terlalu yakin mampu menebak titik dasar dolar AS.',
        visualCue: 'Pada P10–P12 strategi terukur jauh unggul dari portofolio penuh risiko.',
        linkedTheoryId: 'theory-0971',
      },
    ],
    periods: [
      { periodIndex: 1, label: 'P1', naivePortfolioIndex: 100, hedgedPortfolioIndex: 100, rollingCorr: 0.20, periodHeadline: 'Likuiditas melimpah', periodNote: 'Aset global tumbuh dengan jalur berbeda.' },
      { periodIndex: 2, label: 'P2', naivePortfolioIndex: 105, hedgedPortfolioIndex: 103, rollingCorr: 0.22, periodHeadline: 'Reli merata', periodNote: 'Diversifikasi global tampak bekerja sempurna.' },
      { periodIndex: 3, label: 'P3', naivePortfolioIndex: 108, hedgedPortfolioIndex: 105, rollingCorr: 0.26, periodHeadline: 'Dolar mulai naik', periodNote: 'Sinyal awal pengetatan belum dihiraukan.' },
      { periodIndex: 4, label: 'P4', naivePortfolioIndex: 101, hedgedPortfolioIndex: 102, rollingCorr: 0.48, periodHeadline: 'Deleveraging', periodNote: 'Aset growth & digital mulai dijual.' },
      { periodIndex: 5, label: 'P5', naivePortfolioIndex: 93, hedgedPortfolioIndex: 99, rollingCorr: 0.65, periodHeadline: 'Komoditas terseret', periodNote: 'Korelasi lintas aset naik melampaui 0,60.' },
      { periodIndex: 6, label: 'P6', naivePortfolioIndex: 84, hedgedPortfolioIndex: 96, rollingCorr: 0.76, periodHeadline: 'Spread melebar', periodNote: 'Likuiditas pasar sekunder menipis tajam.' },
      { periodIndex: 7, label: 'P7', naivePortfolioIndex: 75, hedgedPortfolioIndex: 94, rollingCorr: 0.86, periodHeadline: 'Dash for cash', periodNote: 'Hampir seluruh aset dijual untuk kas USD.' },
      { periodIndex: 8, label: 'P8', naivePortfolioIndex: 66, hedgedPortfolioIndex: 92, rollingCorr: 0.91, periodHeadline: 'Titik stres puncak', periodNote: 'Kerugian ekor menghantam secara serempak.' },
      { periodIndex: 9, label: 'P9', naivePortfolioIndex: 68, hedgedPortfolioIndex: 94, rollingCorr: 0.84, periodHeadline: 'Likuidasi mereda', periodNote: 'Dana terkuat mulai menyerap tekanan jual.' },
      { periodIndex: 10, label: 'P10', naivePortfolioIndex: 75, hedgedPortfolioIndex: 100, rollingCorr: 0.66, periodHeadline: 'Rebound awal', periodNote: 'Pemulihan selektif pada aset berneraca kuat.' },
      { periodIndex: 11, label: 'P11', naivePortfolioIndex: 82, hedgedPortfolioIndex: 106, rollingCorr: 0.47, periodHeadline: 'Dolar stabil', periodNote: 'Korelasi kembali melonggar ke level wajar.' },
      { periodIndex: 12, label: 'P12', naivePortfolioIndex: 88, hedgedPortfolioIndex: 112, rollingCorr: 0.34, periodHeadline: 'Hasil akhir', periodNote: 'Selisih disiplin melampaui +24 poin persentase.' },
    ],
    actions: [
      {
        id: 'cc2-act-a',
        code: 'A',
        label: 'Struktur Stress-Tested: Batasi aset spekulatif ≤10%, simpan kas keras 30%, rebalancing bertahap di P9',
        timingLabel: 'Siaga Likuiditas',
        stance: 'barbell_rebalance',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Porsi kas berkualitas melindungi nilai tukar dan memungkinkan pembelian ulang saat seller terpaksa menjual di diskon besar.',
        actionPlaybookRule: 'Selalu hitung ukuran posisi untuk skenario korelasi krisis +0,85, bukan korelasi masa tenang.',
        linkedTheoryId: 'theory-0971',
        basePeriodReturnsPct: [1.5, 2.0, 1.4, -1.0, -1.4, -1.1, -1.2, -0.7, 2.2, 5.8, 4.9, 4.2],
        baseSlippagePct: 0.3,
        disciplineScore: 98,
      },
      {
        id: 'cc2-act-b',
        code: 'B',
        label: 'Pangkas Aset Berisiko Tinggi di P4 saat Indeks Dolar Melonjak & Alihkan ke Pasar Uang',
        timingLabel: 'Defensif Cepat',
        stance: 'gradual_cash',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Merespons pengetatan likuiditas lebih awal mencegah paparan pada lonjakan kerugian ekor di P7–P8.',
        actionPlaybookRule: 'Kurangi aset paling tidak likuid lebih dulu ketika biaya pendanaan global naik tajam.',
        linkedTheoryId: 'theory-0841',
        basePeriodReturnsPct: [2.8, 3.6, 2.1, -2.5, -2.1, -1.2, -0.9, -0.5, 1.1, 3.1, 2.8, 2.4],
        baseSlippagePct: 0.5,
        disciplineScore: 87,
      },
      {
        id: 'cc2-act-c',
        code: 'C',
        label: 'Tahan Pasif 5 Aset Berisiko Tanpa Kas: Yakin diversifikasi global otomatis melindungi modal',
        timingLabel: 'Terbuka Kontagion',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Tanpa kas penyangga, portofolio menanggung drawdown hampir -39% karena seluruh aset global runtuh searah.',
        actionPlaybookRule: 'Diversifikasi geografi tidak melindungi modal dari krisis likuiditas mata uang cadangan.',
        linkedTheoryId: 'theory-0931',
        basePeriodReturnsPct: [3.2, 4.8, 2.8, -6.5, -7.9, -9.6, -10.7, -12.0, 3.0, 10.2, 9.3, 7.3],
        baseSlippagePct: 0.2,
        disciplineScore: 48,
      },
      {
        id: 'cc2-act-d',
        code: 'D',
        label: 'Kejar Aset Digital & Growth yang Turun -25% di P6 (Buy the Dip Terlalu Dini) lalu Menyerah di P8',
        timingLabel: 'Tangkap Pisau Jatuh',
        stance: 'panic_or_leverage',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membeli aset paling volatil saat arus likuiditas masih menyedot keluar memperparah kerugian ketika kapitulasi P8 terjadi.',
        actionPlaybookRule: 'Jangan mengejar pantulan aset spekulatif sebelum korelasi stres dan likuiditas dolar mereda.',
        linkedTheoryId: 'theory-0461',
        basePeriodReturnsPct: [3.2, 4.8, 2.8, -6.5, -7.9, -11.4, -14.8, -15.5, 0.2, 0.2, 0.2, 0.2],
        baseSlippagePct: 1.8,
        disciplineScore: 12,
      },
    ],
  },
  {
    id: 'cc-saham-obligasi-inflasi',
    title: 'Pecahnya Korelasi Saham–Obligasi (Rezim Inflasi)',
    shortTitle: 'Saham–Obligasi',
    categoryTag: 'Guncangan Suku Bunga · Rezim Inflasi',
    assetContext: 'Portofolio Konvensional 60/40 (Saham + Obligasi Panjang)',
    difficulty: 'LANJUTAN',
    calmIllusionText: 'Di era inflasi rendah, obligasi panjang berlawanan arah dengan saham (korelasi -0,25 s.d. +0,05).',
    crisisRealityText: 'Saat inflasi dan suku bunga melonjak, saham dan obligasi durasi panjang jatuh bersamaan (+0,72).',
    whySummary:
      'Korelasi negatif saham–obligasi bukan hukum alam, melainkan ciri rezim deflasi/pertumbuhan lambat. Ketika guncangan berasal dari inflasi, naiknya diskonto menekan valuasi saham sekaligus menghantam harga obligasi panjang.',
    actionSummary:
      'Perpendek durasi obligasi saat risiko inflasi meningkat dan lengkapi dengan kuadran tahan inflasi seperti kas bunga mengambang atau komoditas riil.',
    assetLabels: ['Saham BEI', 'SUN 10Y', 'SUN 20Y', 'Properti', 'Tech'],
    calmMatrix: [
      [1.0, -0.22, -0.28, 0.34, 0.38],
      [-0.22, 1.0, 0.88, -0.18, -0.25],
      [-0.28, 0.88, 1.0, -0.21, -0.30],
      [0.34, -0.18, -0.21, 1.0, 0.24],
      [0.38, -0.25, -0.30, 0.24, 1.0],
    ],
    crisisMatrix: [
      [1.0, 0.68, 0.72, 0.74, 0.81],
      [0.68, 1.0, 0.94, 0.65, 0.71],
      [0.72, 0.94, 1.0, 0.69, 0.76],
      [0.74, 0.65, 0.69, 1.0, 0.70],
      [0.81, 0.71, 0.76, 0.70, 1.0],
    ],
    defaultParams: {
      crisisCorrTarget: 0.72,
      cashBufferPct: 10,
    },
    relatedTheoryIds: [
      'theory-0551', // All-Weather Four Quadrants
      'theory-0161', // Risk Parity (ERC)
      'theory-3881', // Bond ETF Liquidity Asymmetry
      'theory-0451', // Behavioral Portfolio Theory
      'theory-0941', // Volatility Targeting
    ],
    transmissionSteps: [
      {
        id: 'cc3-s1',
        stepOrder: 1,
        stageTag: 'Rezim Lama',
        shortLabel: 'Korelasi Negatif',
        title: 'Mengandalkan Rumus 60/40 dari Era Inflasi Jinak',
        highlightStartP: 1,
        highlightEndP: 3,
        whyItHappens:
          'Selama satu dekade suku bunga rendah, obligasi panjang selalu naik ketika saham turun. Investor meyakini kombinasi 60/40 otomatis menjadi pelindung abadi.',
        fundamentalTrigger: 'Guncangan pertumbuhan (bukan inflasi) mendorong pelarian aman ke obligasi.',
        behavioralTrap: 'Recency Bias: memperlakukan data 10 tahun terakhir sebagai rezim tunggal.',
        visualCue: 'Pada P1–P3 korelasi saham–obligasi masih berada di zona negatif (-0,20 s.d. -0,05).',
        linkedTheoryId: 'theory-0551',
      },
      {
        id: 'cc3-s2',
        stepOrder: 2,
        stageTag: 'Guncangan',
        shortLabel: 'Inflasi & Yield',
        title: 'Kenaikan Suku Bunga Memukul Diskonto Dua Arah',
        highlightStartP: 4,
        highlightEndP: 6,
        whyItHappens:
          'Inflasi persisten memaksa bank sentral menaikkan suku bunga acuan. Harga obligasi durasi 10–20 tahun jatuh akibat sensitivitas durasi, sementara valuasi saham growth ikut terkompresi.',
        fundamentalTrigger: 'Satu variabel (yield riil) menekan nilai kini arus kas saham dan kupon tetap.',
        behavioralTrap: 'Behavioral Portfolio Theory trap: menganggap "kantong obligasi" mustahil merugi.',
        visualCue: 'Pada P4–P6 korelasi berbalik arah dari negatif ke positif +0,52.',
        linkedTheoryId: 'theory-0451',
      },
      {
        id: 'cc3-s3',
        stepOrder: 3,
        stageTag: 'Pembalikan',
        shortLabel: 'Pelindung Gagal',
        title: 'Arus Keluar Reksa Dana & ETF Obligasi Memperdalam Tekanan',
        highlightStartP: 7,
        highlightEndP: 9,
        whyItHappens:
          'Investor konservatif terkejut melihat porsi obligasi panjang ikut merah lalu mencairkan dana massal. Efek likuiditas asimetris mendorong harga obligasi turun lebih tajam lagi.',
        fundamentalTrigger: 'Redemption beruntun memperlebar diskon pasar obligasi & kredit.',
        behavioralTrap: 'Loss Aversion: menjual obligasi tepat saat imbal hasil masa depannya mulai sangat menarik.',
        visualCue: 'Pada P7–P9 korelasi menembus +0,72 sehingga kedua sisi 60/40 tergerus.',
        linkedTheoryId: 'theory-3881',
      },
      {
        id: 'cc3-s4',
        stepOrder: 4,
        stageTag: 'Adaptasi',
        shortLabel: 'Empat Kuadran',
        title: 'Keseimbangan All-Weather & Durasi Pendek',
        highlightStartP: 10,
        highlightEndP: 12,
        whyItHappens:
          'Pemangkasan durasi ke instrumen pendek dan penambahan lindung nilai inflasi meredam guncangan sambil mengunci bunga kupon baru yang lebih tinggi.',
        fundamentalTrigger: 'Alokasi empat kuadran makro memisahkan risiko pertumbuhan dari risiko inflasi.',
        behavioralTrap: 'Anchoring: terpaku pada yield lama 4% dan gagal melihat reset imbal hasil.',
        visualCue: 'Pada P10–P12 portofolio adaptif kembali mencetak rekor tertinggi baru.',
        linkedTheoryId: 'theory-0161',
      },
    ],
    periods: [
      { periodIndex: 1, label: 'P1', naivePortfolioIndex: 100, hedgedPortfolioIndex: 100, rollingCorr: -0.22, periodHeadline: 'Era 60/40 nyaman', periodNote: 'Obligasi masih meredam fluktuasi saham.' },
      { periodIndex: 2, label: 'P2', naivePortfolioIndex: 102, hedgedPortfolioIndex: 102, rollingCorr: -0.14, periodHeadline: 'Inflasi merangkak', periodNote: 'Pasar menganggap lonjakan hanya sementara.' },
      { periodIndex: 3, label: 'P3', naivePortfolioIndex: 103, hedgedPortfolioIndex: 104, rollingCorr: 0.08, periodHeadline: 'Korelasi netral', periodNote: 'Bantalan obligasi mulai kehilangan daya.' },
      { periodIndex: 4, label: 'P4', naivePortfolioIndex: 98, hedgedPortfolioIndex: 102, rollingCorr: 0.34, periodHeadline: 'Kejutan suku bunga', periodNote: 'Yield melonjak menekan SUN 20Y dan tech.' },
      { periodIndex: 5, label: 'P5', naivePortfolioIndex: 93, hedgedPortfolioIndex: 100, rollingCorr: 0.52, periodHeadline: 'Kedua sisi merah', periodNote: 'Korelasi saham–obligasi resmi berbalik positif.' },
      { periodIndex: 6, label: 'P6', naivePortfolioIndex: 88, hedgedPortfolioIndex: 99, rollingCorr: 0.64, periodHeadline: 'Redemption obligasi', periodNote: 'Dana pendapatan tetap panjang mulai keluar.' },
      { periodIndex: 7, label: 'P7', naivePortfolioIndex: 83, hedgedPortfolioIndex: 98, rollingCorr: 0.72, periodHeadline: 'Puncak tekanan yield', periodNote: 'Portofolio 60/40 jatuh hampir -20% bersama.' },
      { periodIndex: 8, label: 'P8', naivePortfolioIndex: 80, hedgedPortfolioIndex: 99, rollingCorr: 0.76, periodHeadline: 'Ragu konservatif', periodNote: 'Banyak investor konservatif kapitulasi di dasar.' },
      { periodIndex: 9, label: 'P9', naivePortfolioIndex: 83, hedgedPortfolioIndex: 102, rollingCorr: 0.58, periodHeadline: 'Inflasi melandai', periodNote: 'Imbal hasil baru mulai menarik minat.' },
      { periodIndex: 10, label: 'P10', naivePortfolioIndex: 88, hedgedPortfolioIndex: 106, rollingCorr: 0.30, periodHeadline: 'Reset kupon', periodNote: 'Instrumen pendek & riil menjaga keunggulan.' },
      { periodIndex: 11, label: 'P11', naivePortfolioIndex: 92, hedgedPortfolioIndex: 109, rollingCorr: 0.05, periodHeadline: 'Korelasi kembali', periodNote: 'Keseimbangan pertumbuhan–inflasi membaik.' },
      { periodIndex: 12, label: 'P12', naivePortfolioIndex: 95, hedgedPortfolioIndex: 113, rollingCorr: -0.10, periodHeadline: 'Hasil akhir', periodNote: 'All-weather adaptif unggul +18 poin dari 60/40 kaku.' },
    ],
    actions: [
      {
        id: 'cc3-act-a',
        code: 'A',
        label: 'Rebalancing All-Weather: Pangkas durasi ke SBN pendek/kas + porsi aset tahan inflasi',
        timingLabel: 'Adaptif Empat Kuadran',
        stance: 'barbell_rebalance',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menurunkan durasi melindungi pokok saat suku bunga melonjak, sementara aset riil menahan daya beli selama inflasi tinggi.',
        actionPlaybookRule: 'Pisahkan lindung nilai krisis pertumbuhan (obligasi panjang) dari lindung nilai inflasi (kas/aset riil).',
        linkedTheoryId: 'theory-0551',
        basePeriodReturnsPct: [1.4, 1.8, 1.6, -1.2, -1.4, -0.8, -0.6, 0.9, 2.8, 3.6, 2.8, 3.2],
        baseSlippagePct: 0.25,
        disciplineScore: 96,
      },
      {
        id: 'cc3-act-b',
        code: 'B',
        label: 'Risk Parity Dinamis: Kurangi bobot aset dengan volatilitas & korelasi naik di P4–P5',
        timingLabel: 'Penyeimbang Risiko',
        stance: 'gradual_cash',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Mempertahankan anggaran risiko setara otomatis mengurangi ukuran obligasi panjang ketika volatilitas yield meningkat.',
        actionPlaybookRule: 'Alokasikan modal berdasarkan kontribusi risiko, bukan rasio nominal statis 60/40.',
        linkedTheoryId: 'theory-0161',
        basePeriodReturnsPct: [1.6, 1.5, 1.1, -2.1, -2.2, -1.5, -1.1, 0.4, 2.1, 2.9, 2.4, 2.3],
        baseSlippagePct: 0.4,
        disciplineScore: 86,
      },
      {
        id: 'cc3-act-c',
        code: 'C',
        label: 'Tahan Kaku 60/40 (SUN 20Y + Saham Growth): Berharap obligasi panjang segera melindungi',
        timingLabel: 'Kaku Rezim Lama',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Saat guncangan berupa inflasi, kedua komponen jatuh searah sehingga drawdown mencapai -22% dan belum pulih penuh di P12.',
        actionPlaybookRule: 'Asumsi korelasi negatif saham–obligasi harus selalu diuji terhadap risiko rezim inflasi.',
        linkedTheoryId: 'theory-0451',
        basePeriodReturnsPct: [1.9, 1.2, 0.8, -4.8, -5.1, -5.4, -5.6, -3.6, 3.7, 5.9, 4.5, 3.3],
        baseSlippagePct: 0.15,
        disciplineScore: 52,
      },
      {
        id: 'cc3-act-d',
        code: 'D',
        label: 'Lipat Gandakan Obligasi Panjang dengan Leverage di P4 karena "Obligasi Aman"',
        timingLabel: 'Leverage Salah Rezim',
        stance: 'panic_or_leverage',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menggunakan asumsi volatilitas rendah era deflasi untuk memasang leverage pada obligasi panjang berakibat kerugian besar.',
        actionPlaybookRule: 'Aset berlabel "aman" pun dapat mengalami drawdown dalam ketika durasi tinggi bertemu inflasi.',
        linkedTheoryId: 'theory-3881',
        basePeriodReturnsPct: [1.9, 1.2, 0.8, -7.8, -9.2, -8.5, -9.1, -5.2, 0.4, 0.4, 0.4, 0.4],
        baseSlippagePct: 1.3,
        disciplineScore: 16,
      },
    ],
  },
  {
    id: 'cc-barbell-sehat',
    title: 'Pembanding Sehat: Struktur Barbell & Aset Rendah Korelasi',
    shortTitle: 'Barbell Sehat',
    categoryTag: 'Diversifikasi Sejati · Sumber Risiko Terpisah',
    assetContext: 'Saham Kualitas + Kas/RDPU + SBN Pendek + Emas + Defensif Riil',
    difficulty: 'PEMULA',
    calmIllusionText: 'Pada reli euforia, portofolio ini tampak "agak lambat" dibanding saham spekulatif penuh.',
    crisisRealityText: 'Saat krisis datang, korelasi rata-rata tetap rendah (+0,18) sehingga modal utuh dan siap bermanuver.',
    whySummary:
      'Diversifikasi sejati menggabungkan aset yang memiliki penggerak ekonomi berbeda (pertumbuhan laba, suku bunga pendek, lindung nilai moneter, serta opsi likuiditas tunai). Ketika satu mesin terhenti, mesin lain menahan portofolio.',
    actionSummary:
      'Pertahankan struktur barbell yang sederhana dan lakukan rebalancing disiplin saat bobot menyimpang, alih-alih mengejar euforia jangka pendek.',
    assetLabels: ['Saham Mutu', 'Kas/RDPU', 'SBN Pendek', 'Emas', 'Defensif'],
    calmMatrix: [
      [1.0, -0.05, 0.02, -0.08, 0.24],
      [-0.05, 1.0, 0.35, 0.04, 0.02],
      [0.02, 0.35, 1.0, 0.08, 0.05],
      [-0.08, 0.04, 0.08, 1.0, -0.04],
      [0.24, 0.02, 0.05, -0.04, 1.0],
    ],
    crisisMatrix: [
      [1.0, 0.02, 0.06, -0.18, 0.42],
      [0.02, 1.0, 0.44, 0.14, 0.08],
      [0.06, 0.44, 1.0, 0.18, 0.12],
      [-0.18, 0.14, 0.18, 1.0, -0.06],
      [0.42, 0.08, 0.12, -0.06, 1.0],
    ],
    defaultParams: {
      crisisCorrTarget: 0.18,
      cashBufferPct: 25,
    },
    relatedTheoryIds: [
      'theory-0991', // Barbell Antifragile
      'theory-0161', // Risk Parity (ERC)
      'theory-0551', // All-Weather Four Quadrants
      'theory-0911', // Asimetri Pemulihan Drawdown
      'theory-0401', // Prospect Theory & Loss Aversion
    ],
    transmissionSteps: [
      {
        id: 'cc4-s1',
        stepOrder: 1,
        stageTag: 'Ujian Sabar',
        shortLabel: 'Tampak Lambat',
        title: 'Mengatasi Rasa Iri Saat Portofolio Penuh Risiko Naik Cepat',
        highlightStartP: 1,
        highlightEndP: 3,
        whyItHappens:
          'Di fase euforia, memiliki kas dan emas membuat kinerja sedikit tertinggal dibanding spekulan yang memakai leverage. Banyak investor tergoda membongkar pertahanannya di saat paling salah.',
        fundamentalTrigger: 'Premi keamanan tampak seperti "biaya peluang" sebelum krisis datang.',
        behavioralTrap: 'FOMO & Envy Bias: membubarkan diversifikasi sejati tepat sebelum badai.',
        visualCue: 'Pada P1–P3 korelasi stabil rendah di bawah 0,10.',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'cc4-s2',
        stepOrder: 2,
        stageTag: 'Guncangan',
        shortLabel: 'Bantalan Bekerja',
        title: 'Emas, Kas, dan SBN Pendek Menahan Penurunan Ekuitas',
        highlightStartP: 4,
        highlightEndP: 6,
        whyItHappens:
          'Ketika saham terkoreksi, emas cenderung naik sebagai pelindung moneter sementara kas/RDPU dan SBN pendek tetap menghasilkan bunga stabil tanpa drawdown.',
        fundamentalTrigger: 'Sumber imbal hasil yang benar-benar independen saling menetralkan.',
        behavioralTrap: 'Myopic Loss Aversion: tetap tenang karena drawdown portofolio total sangat kecil.',
        visualCue: 'Pada P4–P6 korelasi krisis tetap terjaga di sekitar 0,14–0,20.',
        linkedTheoryId: 'theory-0991',
      },
      {
        id: 'cc4-s3',
        stepOrder: 3,
        stageTag: 'Peluang',
        shortLabel: 'Rebalancing',
        title: 'Memanen Aset Kuat untuk Membeli Aset Diskon',
        highlightStartP: 7,
        highlightEndP: 9,
        whyItHappens:
          'Bobot emas dan kas yang membesar otomatis menjadi amunisi. Rebalancing terjadwal membeli saham berkualitas ketika valuasinya diskon tanpa perlu meminjam uang.',
        fundamentalTrigger: 'Mekanisme "jual mahal, beli murah" bekerja secara matematis & bebas emosi.',
        behavioralTrap: 'Disiplin aturan mengatasi kelumpuhan rasa takut saat berita pasar terburuk.',
        visualCue: 'Pada P7–P9 garis terjaga mendatar lalu mulai melesat sebelum pasar umum pulih.',
        linkedTheoryId: 'theory-0161',
      },
      {
        id: 'cc4-s4',
        stepOrder: 4,
        stageTag: 'Compounding',
        shortLabel: 'Menang Jangka Panjang',
        title: 'Drawdown Kecil Mengalahkan Return Puncak yang Rapuh',
        highlightStartP: 10,
        highlightEndP: 12,
        whyItHappens:
          'Dengan drawdown minimal, seluruh energi pertumbuhan langsung menambah modal baru bukan sekadar menambal lubang kerugian lama.',
        fundamentalTrigger: 'Stabilitas compound return menang telak dibanding volatilitas ekstrem.',
        behavioralTrap: 'Bias hasil tunggal: menilai strategi dari satu kuartal euforia, bukan satu siklus penuh.',
        visualCue: 'Pada P10–P12 kurva barbell melampaui strategi agresif dengan jauh lebih tenang.',
        linkedTheoryId: 'theory-0911',
      },
    ],
    periods: [
      { periodIndex: 1, label: 'P1', naivePortfolioIndex: 100, hedgedPortfolioIndex: 100, rollingCorr: 0.06, periodHeadline: 'Reli euforia', periodNote: 'Aset agresif melaju sedikit lebih kencang.' },
      { periodIndex: 2, label: 'P2', naivePortfolioIndex: 106, hedgedPortfolioIndex: 103, rollingCorr: 0.08, periodHeadline: 'Godaan FOMO', periodNote: 'Tekanan psikologis untuk membuang kas & emas.' },
      { periodIndex: 3, label: 'P3', naivePortfolioIndex: 111, hedgedPortfolioIndex: 105, rollingCorr: 0.09, periodHeadline: 'Puncak optimisme', periodNote: 'Diversifikasi sejati menjaga struktur tetap utuh.' },
      { periodIndex: 4, label: 'P4', naivePortfolioIndex: 103, hedgedPortfolioIndex: 104, rollingCorr: 0.14, periodHeadline: 'Koreksi mulai', periodNote: 'Emas & RDPU menahan penurunan saham.' },
      { periodIndex: 5, label: 'P5', naivePortfolioIndex: 94, hedgedPortfolioIndex: 103, rollingCorr: 0.18, periodHeadline: 'Bantalan aktif', periodNote: 'Penurunan total hanya -2% dibanding pasar -15%.' },
      { periodIndex: 6, label: 'P6', naivePortfolioIndex: 86, hedgedPortfolioIndex: 102, rollingCorr: 0.21, periodHeadline: 'Korelasi terjaga', periodNote: 'Tersisa lebih dari 3,6 taruhan independen.' },
      { periodIndex: 7, label: 'P7', naivePortfolioIndex: 78, hedgedPortfolioIndex: 101, rollingCorr: 0.22, periodHeadline: 'Krisis mendalam', periodNote: 'Rebalancing memindahkan sebagian emas/kas ke saham.' },
      { periodIndex: 8, label: 'P8', naivePortfolioIndex: 74, hedgedPortfolioIndex: 102, rollingCorr: 0.19, periodHeadline: 'Titik balik', periodNote: 'Pembelian saham berkualitas dilakukan dengan tenang.' },
      { periodIndex: 9, label: 'P9', naivePortfolioIndex: 79, hedgedPortfolioIndex: 107, rollingCorr: 0.15, periodHeadline: 'Akselerasi pulih', periodNote: 'Modal utuh langsung mencetak rekor baru.' },
      { periodIndex: 10, label: 'P10', naivePortfolioIndex: 86, hedgedPortfolioIndex: 112, rollingCorr: 0.11, periodHeadline: 'Compounding bersih', periodNote: 'Tidak perlu waktu panjang untuk balik modal.' },
      { periodIndex: 11, label: 'P11', naivePortfolioIndex: 92, hedgedPortfolioIndex: 116, rollingCorr: 0.08, periodHeadline: 'Stabilitas tinggi', periodNote: 'Rasio Sharpe dan Sortino jauh lebih unggul.' },
      { periodIndex: 12, label: 'P12', naivePortfolioIndex: 97, hedgedPortfolioIndex: 120, rollingCorr: 0.07, periodHeadline: 'Hasil akhir', periodNote: 'Barbell disiplin unggul +23 poin atas spekulasi rapuh.' },
    ],
    actions: [
      {
        id: 'cc4-act-a',
        code: 'A',
        label: 'Pertahankan Barbell & Rebalancing Disiplin di P7–P8 saat Bobot Aset Menyimpang',
        timingLabel: 'Disiplin Penuh',
        stance: 'barbell_rebalance',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Konsistensi menjaga aset rendah korelasi dan rebalancing mekanis memanfaatkan volatilitas krisis sebagai peluang beli murah.',
        actionPlaybookRule: 'Bangun portofolio yang dapat bertahan di berbagai rezim, lalu rebalancing saat ambang batas terlampaui.',
        linkedTheoryId: 'theory-0991',
        basePeriodReturnsPct: [2.2, 2.5, 2.0, -0.6, -0.8, -0.5, -0.4, 1.2, 4.8, 4.6, 3.6, 3.5],
        baseSlippagePct: 0.2,
        disciplineScore: 98,
      },
      {
        id: 'cc4-act-b',
        code: 'B',
        label: 'Tahan Struktur Barbell Tanpa Rebalancing Aktif (Biarkan Bobot Mengalir)',
        timingLabel: 'Aman Pasif',
        stance: 'gradual_cash',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Modal tetap terlindungi dengan baik dari krisis berkat rendahnya korelasi, meski melewatkan sedikit bonus rebalancing di P7–P8.',
        actionPlaybookRule: 'Struktur risiko yang tepat sudah menyelesaikan sebagian besar perlindungan modal bahkan sebelum eksekusi taktis.',
        linkedTheoryId: 'theory-0161',
        basePeriodReturnsPct: [2.2, 2.5, 2.0, -0.8, -1.1, -0.9, -0.8, 0.7, 3.1, 3.0, 2.5, 2.4],
        baseSlippagePct: 0.1,
        disciplineScore: 86,
      },
      {
        id: 'cc4-act-c',
        code: 'C',
        label: 'Bosan di P2: Jual Separuh Kas & Emas lalu Kejar Saham Agresif Karena Merasa Tertinggal',
        timingLabel: 'Goyah Euforia',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Membubarkan bantalan di puncak optimisme membuat portofolio kehilangan sifat rendah korelasinya tepat saat koreksi P4 tiba.',
        actionPlaybookRule: 'Jangan mengevaluasi portofolio defensif menggunakan tolok ukur euforia jangka pendek.',
        linkedTheoryId: 'theory-0401',
        basePeriodReturnsPct: [2.2, 2.5, 5.1, -4.5, -5.8, -5.6, -5.1, -2.2, 4.1, 4.6, 3.8, 3.0],
        baseSlippagePct: 0.45,
        disciplineScore: 46,
      },
      {
        id: 'cc4-act-d',
        code: 'D',
        label: 'Buang Semua Kas/Emas di P3 & Pakai Margin Penuh ke Saham Beta Tinggi lalu Panik di P7',
        timingLabel: 'Hancurkan Barbell',
        stance: 'panic_or_leverage',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menukar struktur antifragile dengan leverage pro-siklus menghapus seluruh keunggulan diversifikasi dan memicu kerugian permanen.',
        actionPlaybookRule: 'Menghapus proteksi tepat ketika pasar tampak paling aman adalah sumber kerugian terbesar investor.',
        linkedTheoryId: 'theory-0911',
        basePeriodReturnsPct: [2.2, 2.5, 6.2, -9.8, -11.5, -10.8, -12.4, 0.3, 0.3, 0.3, 0.3, 0.3],
        baseSlippagePct: 1.5,
        disciplineScore: 10,
      },
    ],
  },
];

export function getCorrelationCrisisScenarioById(id: string): CorrelationCrisisScenario {
  return (
    CORRELATION_CRISIS_SCENARIOS.find((s) => s.id === id) ?? CORRELATION_CRISIS_SCENARIOS[0]
  );
}

export function buildDynamicCrisisMatrix(
  baseMatrix: number[][],
  targetAvgCorr: number
): number[][] {
  const baseAvg = computeAverageOffDiagCorr(baseMatrix);
  const shift = targetAvgCorr - baseAvg;
  const n = baseMatrix.length;
  return baseMatrix.map((row, i) =>
    row.map((val, j) => {
      if (i === j) return 1.0;
      return round2(clamp(val + shift, -0.85, 0.98));
    })
  );
}

export function computeCorrelationCrisisSimulation(
  scenario: CorrelationCrisisScenario,
  selectedActionId: string | null,
  params: CorrelationCrisisParams
): CorrelationCrisisSimulationOutput {
  const safeTarget = clamp(params.crisisCorrTarget, -0.2, 0.95);
  const safeCash = clamp(params.cashBufferPct, 0, 40);

  const calmAvgCorr = computeAverageOffDiagCorr(scenario.calmMatrix);
  const crisisAvgCorrBase = computeAverageOffDiagCorr(scenario.crisisMatrix);
  const dynamicCrisisMatrix = buildDynamicCrisisMatrix(scenario.crisisMatrix, safeTarget);
  const dynamicCrisisAvgCorr = computeAverageOffDiagCorr(dynamicCrisisMatrix);

  // Cash buffer lowers portfolio exposure to correlated equity/asset drawdowns
  const cashDamping = (safeCash / 100) * 0.68;
  const effectiveAvgCorrWithCash = round2(clamp(dynamicCrisisAvgCorr * (1 - cashDamping), -0.4, 0.95));

  const calmEffectiveBets = computeEffectiveIndependentBets(calmAvgCorr, 5);
  const crisisEffectiveBets = computeEffectiveIndependentBets(effectiveAvgCorrWithCash, 5);
  const corrJumpDelta = round2(effectiveAvgCorrWithCash - calmAvgCorr);

  const verdict: CorrelationCrisisVerdict =
    effectiveAvgCorrWithCash < 0.35 || (safeCash >= 28 && effectiveAvgCorrWithCash < 0.58)
      ? 'kokoh'
      : effectiveAvgCorrWithCash < 0.62
        ? 'rentan_terkonsentrasi'
        : 'korelasi_runtuh';

  // Stress delta relative to scenario defaults
  const corrStressDelta = safeTarget - scenario.defaultParams.crisisCorrTarget; // positive = worse contagion
  const cashDeltaPct = (safeCash - scenario.defaultParams.cashBufferPct) / 100; // positive = safer cash buffer

  const simulatedPeriods: CorrelationPeriodPoint[] = scenario.periods.map((p, idx) => {
    const crisisWeight = idx >= 3 && idx <= 9 ? 1 : idx >= 10 ? 0.5 : 0.15;
    const adjustedCorr = round2(clamp(p.rollingCorr + corrStressDelta * crisisWeight, -0.35, 0.96));
    const naiveShock = corrStressDelta * 18 * crisisWeight - cashDeltaPct * 24 * crisisWeight;
    const hedgedShock = corrStressDelta * 6 * crisisWeight - cashDeltaPct * 8 * crisisWeight;
    return {
      ...p,
      rollingCorr: adjustedCorr,
      naivePortfolioIndex: round1(Math.max(35, p.naivePortfolioIndex - naiveShock)),
      hedgedPortfolioIndex: round1(Math.max(65, p.hedgedPortfolioIndex - hedgedShock)),
    };
  });

  const evaluations: SimulatedCorrelationActionEval[] = scenario.actions.map((action) => {
    const curve: Array<{ label: string; cumReturnPct: number }> = [];
    let equity = 100;
    let peak = 100;
    let maxDd = 0;
    const periodRets: number[] = [];

    // Action sensitivity to correlation jump and cash buffer
    const isDefensive = action.stance === 'barbell_rebalance' || action.stance === 'gradual_cash';
    const isTrap = action.stance === 'panic_or_leverage';

    for (let i = 0; i < action.basePeriodReturnsPct.length; i++) {
      const baseRet = action.basePeriodReturnsPct[i];
      const inCrisis = baseRet < 0;
      let adjRet = baseRet;

      if (inCrisis) {
        if (isDefensive) {
          // Higher cash buffer protects further, extreme correlation hurts mildly
          adjRet = baseRet * (1 - cashDeltaPct * 0.9 + corrStressDelta * 0.25);
        } else if (isTrap) {
          // Higher correlation amplifies leverage/panic losses severely
          adjRet = baseRet * (1 + corrStressDelta * 0.95 - cashDeltaPct * 0.45);
        } else {
          // Passive hold feels full correlation breakdown minus cash cushion
          adjRet = baseRet * (1 + corrStressDelta * 0.7 - cashDeltaPct * 0.75);
        }
      } else {
        // Positive periods slightly dampened by extra cash drag
        const cashDrag = action.stance === 'barbell_rebalance' ? 0.15 : 0.35;
        adjRet = baseRet * (1 - cashDeltaPct * cashDrag);
      }

      adjRet = clamp(adjRet, -35, 30);
      periodRets.push(adjRet);
      equity *= 1 + adjRet / 100;
      if (equity > peak) peak = equity;
      const dd = peak > 0 ? ((peak - equity) / peak) * 100 : 0;
      if (dd > maxDd) maxDd = dd;
      curve.push({
        label: scenario.periods[i]?.label ?? `P${i + 1}`,
        cumReturnPct: round1(equity - 100),
      });
    }

    const netEquity = equity * (1 - action.baseSlippagePct / 100);
    const netReturnPct = round1(netEquity - 100);
    const maxDrawdownPct = round1(maxDd);
    const worstTwo = [...periodRets].sort((a, b) => a - b).slice(0, 2);
    const cvar95Pct = round1((worstTwo[0] + worstTwo[1]) / 2);
    const recoveryNeededPct =
      maxDrawdownPct >= 99 ? 999 : round1((maxDrawdownPct / (100 - maxDrawdownPct)) * 100);

    return {
      action,
      equityCurvePct: curve,
      netReturnPct,
      maxDrawdownPct,
      cvar95Pct,
      recoveryNeededPct,
      opportunityCostPct: 0,
      effectiveOutcome: action.outcome,
    };
  });

  const bestNet = Math.max(...evaluations.map((e) => e.netReturnPct));
  for (const ev of evaluations) {
    ev.opportunityCostPct = round1(Math.max(0, bestNet - ev.netReturnPct));
  }

  const optimalEvaluation =
    evaluations.find((e) => e.action.outcome === 'optimal') ?? evaluations[0];
  const trapEvaluation =
    evaluations.find((e) => e.action.outcome === 'trap') ?? evaluations[evaluations.length - 1];
  const selectedEvaluation =
    evaluations.find((e) => e.action.id === selectedActionId) ?? optimalEvaluation;

  const disciplineEdgePct = round1(optimalEvaluation.netReturnPct - trapEvaluation.netReturnPct);

  return {
    calmAvgCorr,
    crisisAvgCorrBase,
    dynamicCrisisMatrix,
    dynamicCrisisAvgCorr,
    effectiveAvgCorrWithCash,
    calmEffectiveBets,
    crisisEffectiveBets,
    corrJumpDelta,
    verdict,
    simulatedPeriods,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgePct,
  };
}

export function createDefaultCorrelationCrisisLabState(): CorrelationCrisisLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, CorrelationCrisisCaseProgress> = {};
  for (const s of CORRELATION_CRISIS_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      activeStepOrder: 1,
      visitedStepOrders: [1],
      selectedActionId: null,
      matrixMode: 'side_by_side',
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: CORRELATION_CRISIS_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadCorrelationCrisisLabState(): CorrelationCrisisLabLocalState {
  const fallback = createDefaultCorrelationCrisisLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(CORRELATION_CRISIS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CorrelationCrisisLabLocalState>;
    const merged: Record<string, CorrelationCrisisCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of CORRELATION_CRISIS_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          const validOrder =
            entry.activeStepOrder === 1 ||
            entry.activeStepOrder === 2 ||
            entry.activeStepOrder === 3 ||
            entry.activeStepOrder === 4
              ? entry.activeStepOrder
              : 1;
          const validVisited: Array<1 | 2 | 3 | 4> = Array.isArray(entry.visitedStepOrders)
            ? entry.visitedStepOrders.filter(
                (v): v is 1 | 2 | 3 | 4 => v === 1 || v === 2 || v === 3 || v === 4
              )
            : [1];
          const validMode: MatrixDisplayMode =
            entry.matrixMode === 'calm' ||
            entry.matrixMode === 'crisis' ||
            entry.matrixMode === 'side_by_side'
              ? entry.matrixMode
              : 'side_by_side';
          merged[s.id] = {
            scenarioId: s.id,
            activeStepOrder: validOrder,
            visitedStepOrders: validVisited.length > 0 ? validVisited : [1],
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              s.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            matrixMode: validMode,
            params: {
              crisisCorrTarget:
                typeof entry.params?.crisisCorrTarget === 'number'
                  ? clamp(entry.params.crisisCorrTarget, -0.2, 0.95)
                  : s.defaultParams.crisisCorrTarget,
              cashBufferPct:
                typeof entry.params?.cashBufferPct === 'number'
                  ? clamp(entry.params.cashBufferPct, 0, 40)
                  : s.defaultParams.cashBufferPct,
            },
            reflectionNote:
              typeof entry.reflectionNote === 'string'
                ? entry.reflectionNote.slice(0, MAX_REFLECTION_CHARS)
                : '',
            updatedAtIso:
              typeof entry.updatedAtIso === 'string' ? entry.updatedAtIso : fallback.updatedAtIso,
          };
        }
      }
    }
    const activeId =
      typeof parsed.activeScenarioId === 'string' &&
      CORRELATION_CRISIS_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
        ? parsed.activeScenarioId
        : fallback.activeScenarioId;
    return {
      activeScenarioId: activeId,
      scenarios: merged,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveCorrelationCrisisLabState(state: CorrelationCrisisLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CORRELATION_CRISIS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota safely
  }
}

export function setCorrelationTransmissionStep(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorrelationCrisisLabState().scenarios[s.id];
  const visited = existing.visitedStepOrders.includes(stepOrder)
    ? existing.visitedStepOrders
    : ([...existing.visitedStepOrders, stepOrder].sort() as Array<1 | 2 | 3 | 4>);
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        activeStepOrder: stepOrder,
        visitedStepOrders: visited,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}

export function setCorrelationMatrixMode(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string,
  mode: MatrixDisplayMode
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorrelationCrisisLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        matrixMode: mode,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}

export function recordCorrelationActionChoice(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string,
  actionId: string
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorrelationCrisisLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        selectedActionId: actionId,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}

export function updateCorrelationParams(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string,
  patch: Partial<CorrelationCrisisParams>
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorrelationCrisisLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          crisisCorrTarget: clamp(
            patch.crisisCorrTarget ?? existing.params.crisisCorrTarget,
            -0.2,
            0.95
          ),
          cashBufferPct: clamp(patch.cashBufferPct ?? existing.params.cashBufferPct, 0, 40),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}

export function updateCorrelationReflection(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string,
  note: string
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorrelationCrisisLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        reflectionNote: note.slice(0, MAX_REFLECTION_CHARS),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}

export function resetCorrelationScenario(
  state: CorrelationCrisisLabLocalState,
  scenarioId: string
): CorrelationCrisisLabLocalState {
  const s = getCorrelationCrisisScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: CorrelationCrisisLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        scenarioId: s.id,
        activeStepOrder: 1,
        visitedStepOrders: [1],
        selectedActionId: null,
        matrixMode: 'side_by_side',
        params: { ...s.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorrelationCrisisLabState(next);
  return next;
}
