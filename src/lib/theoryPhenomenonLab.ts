export type AraArbRegime = 'symmetrical' | 'asymmetrical' | 'wide';
export type FomoIntensity = 'low' | 'normal' | 'high';
export type MarketPhaseTag =
  | 'akumulasi_senyap'
  | 'mark_up'
  | 'euforia_ara'
  | 'distribusi'
  | 'panik_arb'
  | 'lelang_fca'
  | 'normalisasi';

export type TacticalOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface PhenomenonSandboxParams {
  araArbRegime: AraArbRegime;
  fcaEnabled: boolean;
  foreignFlowMultiplier: 0.5 | 1 | 1.5;
  retailFomoIntensity: FomoIntensity;
}

export interface PhenomenonSessionPoint {
  sessionIndex: number; // 1-based
  label: string; // e.g., "Sesi 01"
  open: number;
  high: number;
  low: number;
  close: number;
  volumeLot: number; // in thousands of lots
  foreignNetBillionIdr: number; // + net buy, - net sell
  bandarFlowIndex: number; // cumulative smart-money inventory (-100 to +100)
  retailFomoScore: number; // 0 to 100
  phase: MarketPhaseTag;
  eventNote: string;
  isPreClosingSpike?: boolean;
}

export interface PhenomenonActionOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  tacticalSummary: string;
  exposurePct: number; // 0 to 100 target equity exposure after decision
  outcome: TacticalOutcome;
  biasLabel: string;
  debriefExplanation: string;
  regulationOrMicroNote: string;
  scores: {
    flowReading: number; // Pembacaan Bandar & Arus Asing
    regulationCompliance: number; // Kepatuhan Regulasi BEI
    behaviorDiscipline: number; // Ketahanan Bias Perilaku
  };
  theoryId: string;
}

export interface PhenomenonCheckpoint {
  id: string;
  sessionIndex: number; // 1-based session where timeline pauses
  title: string;
  prompt: string;
  signalHighlights: string[];
  linkedTheoryId: string;
  options: PhenomenonActionOption[];
}

export interface MarketPhenomenonScenario {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  focusTag: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  tickerIllustrative: string;
  initialCapitalIdr: number;
  accentHex: string;
  defaultParams: PhenomenonSandboxParams;
  relatedTheoryIds: string[];
  sessions: PhenomenonSessionPoint[];
  checkpoints: PhenomenonCheckpoint[];
}

export interface SimulatedSessionPoint extends PhenomenonSessionPoint {
  araLimit: number;
  arbLimit: number;
  tickSize: number;
  bandarAdj: number;
  foreignNetAdj: number;
  foreignCumBillionIdr: number;
  retailFomoAdj: number;
  hitAra: boolean;
  hitArb: boolean;
  liquidityLockRisk: 'rendah' | 'sedang' | 'tinggi';
}

export interface ScenarioExperimentState {
  scenarioId: string;
  playheadIndex: number; // 1..sessions.length
  decisionsByCheckpointId: Record<string, string>;
  sandboxParams: PhenomenonSandboxParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface PhenomenonLabLocalState {
  activeScenarioId: string;
  experiments: Record<string, ScenarioExperimentState>;
  updatedAtIso: string;
}

export interface PhenomenonRunSummary {
  simulatedSessions: SimulatedSessionPoint[];
  userEquitySeries: number[];
  optimalEquitySeries: number[];
  cashBenchmarkSeries: number[];
  finalUserEquityIdr: number;
  finalOptimalEquityIdr: number;
  userReturnPct: number;
  optimalReturnPct: number;
  maxDrawdownPct: number;
  answeredCount: number;
  totalCheckpoints: number;
  isCompleted: boolean;
  scores: {
    flowReading: number;
    regulationCompliance: number;
    behaviorDiscipline: number;
    composite: number;
  };
}

export const PHENOMENON_PHASE_META: Record<
  MarketPhaseTag,
  { label: string; shortLabel: string; tone: 'positive' | 'warning' | 'negative' | 'neutral' }
> = {
  akumulasi_senyap: {
    label: 'Akumulasi Senyap',
    shortLabel: 'Akumulasi',
    tone: 'positive',
  },
  mark_up: {
    label: 'Mark-Up Terukur',
    shortLabel: 'Mark-Up',
    tone: 'positive',
  },
  euforia_ara: {
    label: 'Euforia & Kunci ARA',
    shortLabel: 'Euforia ARA',
    tone: 'warning',
  },
  distribusi: {
    label: 'Distribusi Terselubung',
    shortLabel: 'Distribusi',
    tone: 'negative',
  },
  panik_arb: {
    label: 'Panik & Kunci ARB',
    shortLabel: 'Panik ARB',
    tone: 'negative',
  },
  lelang_fca: {
    label: 'Lelang FCA (Likuiditas Terbatas)',
    shortLabel: 'Lelang FCA',
    tone: 'warning',
  },
  normalisasi: {
    label: 'Normalisasi & Re-Akumulasi',
    shortLabel: 'Normalisasi',
    tone: 'neutral',
  },
};

const STORAGE_KEY = 'wealthrio.theory-hub.phenomenon-lab.v1';

export function computeIdxTickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

export function roundToIdxTick(price: number, direction: 'nearest' | 'floor' | 'ceil' = 'nearest'): number {
  const safe = Math.max(1, price);
  const tick = computeIdxTickSize(safe);
  if (direction === 'floor') return Math.max(1, Math.floor(safe / tick) * tick);
  if (direction === 'ceil') return Math.max(1, Math.ceil(safe / tick) * tick);
  return Math.max(1, Math.round(safe / tick) * tick);
}

export function computeIdxAraArbLimits(
  prevClose: number,
  params: PhenomenonSandboxParams
): { araLimit: number; arbLimit: number; araPct: number; arbPct: number } {
  if (params.fcaEnabled) {
    const araPct = 0.1;
    const arbPct = 0.1;
    return {
      araLimit: Math.max(prevClose + 1, roundToIdxTick(prevClose * (1 + araPct), 'floor')),
      arbLimit: Math.max(1, roundToIdxTick(prevClose * (1 - arbPct), 'ceil')),
      araPct,
      arbPct,
    };
  }

  let basePct = 0.2;
  if (prevClose <= 200) basePct = 0.35;
  else if (prevClose <= 5000) basePct = 0.25;

  if (params.araArbRegime === 'wide') {
    basePct = Math.min(0.35, basePct + 0.1);
  }

  const araPct = basePct;
  const arbPct = params.araArbRegime === 'asymmetrical' ? 0.07 : basePct;

  return {
    araLimit: roundToIdxTick(prevClose * (1 + araPct), 'floor'),
    arbLimit: Math.max(50, roundToIdxTick(prevClose * (1 - arbPct), 'ceil')),
    araPct,
    arbPct,
  };
}

export const PHENOMENON_LAB_SCENARIOS: MarketPhenomenonScenario[] = [
  {
    id: 'phenom-bandar-accumulation-foreign',
    title: 'Akumulasi Senyap Bandar, Fraksi Harga & Divergensi Foreign Flow',
    shortTitle: 'Akumulasi & Arus Asing',
    subtitle:
      'Amati penyerapan pasokan tersembunyi di bawah level psikologis Rp2.000, akselerasi saat menembus fraksi baru, hingga distribusi saat ritel euforia.',
    focusTag: 'Bandar & Foreign Flow',
    difficulty: 'PEMULA',
    tickerIllustrative: 'EMTN-A (Ilustrasi IDX80)',
    initialCapitalIdr: 100_000_000,
    accentHex: '#059669',
    defaultParams: {
      araArbRegime: 'symmetrical',
      fcaEnabled: false,
      foreignFlowMultiplier: 1,
      retailFomoIntensity: 'normal',
    },
    relatedTheoryIds: [
      'theory-0871',
      'theory-0831',
      'theory-0881',
      'theory-1501',
      'theory-0461',
    ],
    sessions: [
      { sessionIndex: 1, label: 'S01', open: 1840, high: 1860, low: 1825, close: 1835, volumeLot: 110, foreignNetBillionIdr: 14, bandarFlowIndex: 12, retailFomoScore: 22, phase: 'akumulasi_senyap', eventNote: 'Harga tertekan tipis di Rp1.835, namun asing mulai menyerap perlahan.' },
      { sessionIndex: 2, label: 'S02', open: 1835, high: 1855, low: 1815, close: 1825, volumeLot: 95, foreignNetBillionIdr: 18, bandarFlowIndex: 24, retailFomoScore: 19, phase: 'akumulasi_senyap', eventNote: 'Antrean beli iceberg menahan area Rp1.815–Rp1.820 sepanjang sesi.' },
      { sessionIndex: 3, label: 'S03', open: 1825, high: 1850, low: 1820, close: 1845, volumeLot: 125, foreignNetBillionIdr: 22, bandarFlowIndex: 36, retailFomoScore: 24, phase: 'akumulasi_senyap', eventNote: 'Konsentrasi beli Top-3 broker mencapai 68% sementara ritel net sell.' },
      { sessionIndex: 4, label: 'S04', open: 1845, high: 1875, low: 1840, close: 1855, volumeLot: 140, foreignNetBillionIdr: 27, bandarFlowIndex: 49, retailFomoScore: 28, phase: 'akumulasi_senyap', eventNote: 'Harga tampak membosankan mendatar, tetapi inventaris bandar naik tajam.' },
      { sessionIndex: 5, label: 'S05', open: 1855, high: 1890, low: 1850, close: 1880, volumeLot: 165, foreignNetBillionIdr: 31, bandarFlowIndex: 62, retailFomoScore: 34, phase: 'akumulasi_senyap', eventNote: 'Penyerapan pasokan mendekati level psikologis Rp1.900 tanpa lonjakan spread.' },
      { sessionIndex: 6, label: 'S06', open: 1880, high: 1925, low: 1875, close: 1915, volumeLot: 210, foreignNetBillionIdr: 38, bandarFlowIndex: 74, retailFomoScore: 41, phase: 'akumulasi_senyap', eventNote: 'Checkpoint 1: Arus asing dan CVD menanjak konsisten menjelang resistensi Rp1.950.' },
      { sessionIndex: 7, label: 'S07', open: 1920, high: 1995, low: 1915, close: 1990, volumeLot: 340, foreignNetBillionIdr: 58, bandarFlowIndex: 82, retailFomoScore: 54, phase: 'mark_up', eventNote: 'Tepat di bawah Rp2.000: fraksi harga bersiap naik dari Rp5 menjadi Rp10 per tick.' },
      { sessionIndex: 8, label: 'S08', open: 2000, high: 2110, low: 1990, close: 2090, volumeLot: 490, foreignNetBillionIdr: 79, bandarFlowIndex: 88, retailFomoScore: 66, phase: 'mark_up', eventNote: 'Breakout Rp2.000! Setiap perpindahan tick kini +Rp10 sehingga momentum cepat melebar.' },
      { sessionIndex: 9, label: 'S09', open: 2090, high: 2170, low: 2060, close: 2150, volumeLot: 420, foreignNetBillionIdr: 64, bandarFlowIndex: 86, retailFomoScore: 71, phase: 'mark_up', eventNote: 'Konsolidasi sehat di atas Rp2.050; pasokan ritel lama habis terserap.' },
      { sessionIndex: 10, label: 'S10', open: 2150, high: 2290, low: 2140, close: 2260, volumeLot: 560, foreignNetBillionIdr: 82, bandarFlowIndex: 84, retailFomoScore: 79, phase: 'mark_up', eventNote: 'Media & forum ramai membahas katalis laba; HAKA ritel mulai mendominasi sore hari.' },
      { sessionIndex: 11, label: 'S11', open: 2270, high: 2390, low: 2250, close: 2360, volumeLot: 640, foreignNetBillionIdr: 25, bandarFlowIndex: 70, retailFomoScore: 86, phase: 'mark_up', eventNote: 'Checkpoint 2: Harga naik +28% sejak awal, namun Foreign Net Buy melambat & Bandar mulai melepas.' },
      { sessionIndex: 12, label: 'S12', open: 2370, high: 2490, low: 2340, close: 2460, volumeLot: 780, foreignNetBillionIdr: -18, bandarFlowIndex: 48, retailFomoScore: 92, phase: 'euforia_ara', eventNote: 'Lonjakan menuju Rp2.490 disertai Foreign Net Sell tipis; ritel mengejar euforia.' },
      { sessionIndex: 13, label: 'S13', open: 2460, high: 2520, low: 2390, close: 2410, volumeLot: 710, foreignNetBillionIdr: -44, bandarFlowIndex: 25, retailFomoScore: 88, phase: 'distribusi', eventNote: 'Ekor atas panjang (rejection) di Rp2.520: distribusi ke ribuan akun ritel.' },
      { sessionIndex: 14, label: 'S14', open: 2400, high: 2430, low: 2290, close: 2310, volumeLot: 520, foreignNetBillionIdr: -52, bandarFlowIndex: 6, retailFomoScore: 76, phase: 'distribusi', eventNote: 'Harga gagal bertahan di Rp2.400; net sell asing semakin lebar.' },
      { sessionIndex: 15, label: 'S15', open: 2310, high: 2340, low: 2190, close: 2210, volumeLot: 460, foreignNetBillionIdr: -39, bandarFlowIndex: -12, retailFomoScore: 63, phase: 'distribusi', eventNote: 'Ritel menahan posisi rugi tipis karena berharap kembali ke puncak Rp2.520 (Anchoring).' },
      { sessionIndex: 16, label: 'S16', open: 2210, high: 2230, low: 2070, close: 2090, volumeLot: 430, foreignNetBillionIdr: -28, bandarFlowIndex: -22, retailFomoScore: 49, phase: 'distribusi', eventNote: 'Checkpoint 3: Divergensi negatif terkonfirmasi di bawah MA pendek dan arus asing keluar.' },
      { sessionIndex: 17, label: 'S17', open: 2090, high: 2130, low: 2020, close: 2060, volumeLot: 290, foreignNetBillionIdr: 8, bandarFlowIndex: -10, retailFomoScore: 38, phase: 'normalisasi', eventNote: 'Tekanan jual mereda di area Rp2.020–Rp2.060; volatilitas mulai menyusut.' },
      { sessionIndex: 18, label: 'S18', open: 2060, high: 2140, low: 2050, close: 2120, volumeLot: 250, foreignNetBillionIdr: 19, bandarFlowIndex: 8, retailFomoScore: 42, phase: 'normalisasi', eventNote: 'Ekuilibrium baru terbentuk di atas Rp2.050 setelah fase distribusi selesai.' },
    ],
    checkpoints: [
      {
        id: 'cp-accum-1',
        sessionIndex: 6,
        title: 'Deteksi Akumulasi Senyap di Bawah Rp2.000',
        prompt:
          'Harga tampak mendatar sempit di Rp1.820–Rp1.915, namun Top-3 broker menguasai 68% beli bersih dan asing terus masuk. Langkah apa yang paling selaras dengan mikrostruktur?',
        signalHighlights: [
          'Bandar Flow Index naik +74 dengan spread bid-ask tetap rapat',
          'Foreign Net Buy kumulatif +Rp150 M di area dasar',
          'Mendekati batas fraksi Rp2.000 (tick Rp5 → Rp10)',
        ],
        linkedTheoryId: 'theory-0871',
        options: [
          {
            id: 'opt-accum-1a',
            code: 'A',
            label: 'Akumulasi bertahap (40%–60% porsi) dengan batas risiko di Rp1.795',
            tacticalSummary: 'Masuk sebelum breakout fraksi Rp2.000 mengikuti jejak penyerapan institusi.',
            exposurePct: 60,
            outcome: 'optimal',
            biasLabel: 'Bebas Bias FOMO · Berbasis Bukti Arus',
            debriefExplanation:
              'Memanfaatkan fase akumulasi senyap memberi rasio imbal hasil/risiko terbaik karena posisi dibangun saat volatilitas rendah dan didukung order flow positif.',
            regulationOrMicroNote:
              'Menembus Rp2.000 mengubah fraksi BEI dari Rp5 menjadi Rp10 per tick sehingga pergerakan naik lebih cepat.',
            scores: { flowReading: 96, regulationCompliance: 92, behaviorDiscipline: 95 },
            theoryId: 'theory-0871',
          },
          {
            id: 'opt-accum-1b',
            code: 'B',
            label: 'All-in 100% modal memakai dana margin sebelum sesi berakhir',
            tacticalSummary: 'Terlalu agresif tanpa ruang kelola drawdown jika breakout gagal.',
            exposurePct: 100,
            outcome: 'risky',
            biasLabel: 'Overconfidence Sizing',
            debriefExplanation:
              'Walaupun arah arus benar, alokasi penuh 100% dengan leverage melanggar aturan batas risiko 1–2% per posisi bila terjadi shakeout.',
            regulationOrMicroNote:
              'Settlement T+2 tetap menuntut kesiapan kas agar tidak terkena forced sell bila harga sempat turun.',
            scores: { flowReading: 78, regulationCompliance: 60, behaviorDiscipline: 52 },
            theoryId: 'theory-0951',
          },
          {
            id: 'opt-accum-1c',
            code: 'C',
            label: 'Tahan 100% kas karena grafik belum terlihat ramai oleh ritel',
            tacticalSummary: 'Menunggu konfirmasi euforia justru memaksa beli di harga jauh lebih mahal.',
            exposurePct: 0,
            outcome: 'prudent',
            biasLabel: 'Status Quo / Keraguan Berlebih',
            debriefExplanation:
              'Aman secara kas, namun melewatkan jendela entry berisiko rendah ketika jejak akumulasi asing dan bandar sudah terverifikasi.',
            regulationOrMicroNote: 'Fraksi harga Rp5 memungkinkan cicil antrean limit order tanpa slippage.',
            scores: { flowReading: 48, regulationCompliance: 85, behaviorDiscipline: 72 },
            theoryId: 'theory-0831',
          },
          {
            id: 'opt-accum-1d',
            code: 'D',
            label: 'Abaikan data arus dan short-sell karena harga sudah naik 4 hari kecil',
            tacticalSummary: 'Melawan arus beli institusi yang baru mulai menembus konsolidasi.',
            exposurePct: 0,
            outcome: 'trap',
            biasLabel: 'Contrarian Impulsif Tanpa Dasar',
            debriefExplanation:
              'Melawan arus beli terpusat (Top-3 broker & asing) di awal fase mark-up berisiko tinggi terseret gelombang kenaikan.',
            regulationOrMicroNote: 'Aturan fraksi & lot BEI mempercepat lonjakan pasca breakout Rp2.000.',
            scores: { flowReading: 22, regulationCompliance: 65, behaviorDiscipline: 40 },
            theoryId: 'theory-0881',
          },
        ],
      },
      {
        id: 'cp-accum-2',
        sessionIndex: 11,
        title: 'Divergensi di Rp2.360: Bandar Mulai Melepas ke Ritel',
        prompt:
          'Harga sudah melesat ke Rp2.360 dengan skor FOMO ritel 86, namun Foreign Net Buy turun drastis dan Bandar Flow Index berbalik turun dari 88 ke 70. Apa tindakan Anda?',
        signalHighlights: [
          'Harga mencetak high baru, tetapi Bandar Flow Index turun tajam',
          'Skor FOMO ritel menyentuh zona ekstrem 86/100',
          'Volume melonjak di atas rata-rata menandakan perpindahan barang',
        ],
        linkedTheoryId: 'theory-0831',
        options: [
          {
            id: 'opt-accum-2a',
            code: 'A',
            label: 'Ambil untung bertahap (pangkas eksposur ke 25%) & pasang trailing stop ketat',
            tacticalSummary: 'Mengunci sebagian besar profit sebelum distribusi melebar ke harga bawah.',
            exposurePct: 25,
            outcome: 'optimal',
            biasLabel: 'Disiplin Realisasi Bertahap',
            debriefExplanation:
              'Membaca divergensi negatif antara harga yang naik dan aliran dana bandar yang menyusut adalah inti Order Flow & CVD.',
            regulationOrMicroNote: 'Menjual bertahap meminimalkan biaya slippage dan pajak final jual 0,1%.',
            scores: { flowReading: 96, regulationCompliance: 94, behaviorDiscipline: 96 },
            theoryId: 'theory-0831',
          },
          {
            id: 'opt-accum-2b',
            code: 'B',
            label: 'Tambah posisi besar (pyramiding) karena berita sedang sangat bullish',
            tacticalSummary: 'Menjadi likuiditas keluar bagi distribusi institusi di area puncak.',
            exposurePct: 95,
            outcome: 'trap',
            biasLabel: 'Herding & FOMO Cascade',
            debriefExplanation:
              'Berita positif paling ramai justru muncul saat smart money membutuhkan pembeli ritel untuk menyerap suplai distribusi.',
            regulationOrMicroNote: 'Pada fraksi Rp10, penurunan cepat dapat memicu kerugian persentase tajam.',
            scores: { flowReading: 25, regulationCompliance: 55, behaviorDiscipline: 22 },
            theoryId: 'theory-0461',
          },
          {
            id: 'opt-accum-2c',
            code: 'C',
            label: 'Pertahankan 60% posisi penuh sampai muncul penurunan minimal -15%',
            tacticalSummary: 'Terlalu lambat merespons perubahan struktur arus dana.',
            exposurePct: 60,
            outcome: 'risky',
            biasLabel: 'Anchoring pada Target Harga Tinggi',
            debriefExplanation:
              'Menunggu konfirmasi terlambat mengorbankan separuh keuntungan yang sudah terbentuk selama fase mark-up.',
            regulationOrMicroNote: 'Memperhatikan VPIN dan divergensi CVD membantu keluar lebih awal.',
            scores: { flowReading: 55, regulationCompliance: 78, behaviorDiscipline: 58 },
            theoryId: 'theory-0421',
          },
          {
            id: 'opt-accum-2d',
            code: 'D',
            label: 'Jual habis seluruh posisi sekaligus (0% eksposur)',
            tacticalSummary: 'Mengamankan kas 100% meski berpotensi melewatkan sisa ekor tren.',
            exposurePct: 0,
            outcome: 'prudent',
            biasLabel: 'Kehati-hatian Tinggi',
            debriefExplanation:
              'Jauh lebih baik daripada terjebak FOMO, walaupun pendekatan bertahap memberi fleksibilitas lebih seimbang.',
            regulationOrMicroNote: 'Posisi kas penuh aman dari risiko distribusi mendadak sesi berikutnya.',
            scores: { flowReading: 82, regulationCompliance: 90, behaviorDiscipline: 85 },
            theoryId: 'theory-0831',
          },
        ],
      },
      {
        id: 'cp-accum-3',
        sessionIndex: 16,
        title: 'Evaluasi Pasca-Distribusi di Rp2.090',
        prompt:
          'Harga merosot dari puncak Rp2.520 ke Rp2.090 diikuti Foreign Net Sell 5 sesi beruntun. Bagaimana sikap Anda mengelola sisa eksposur?',
        signalHighlights: [
          'Bandar Inventory berbalik negatif (-22) selama fase distribusi',
          'Foreign Net Flow masih negatif Rp28 M pada sesi ke-16',
          'Potensi bias enggan jual karena terpatok harga puncak Rp2.520',
        ],
        linkedTheoryId: 'theory-0401',
        options: [
          {
            id: 'opt-accum-3a',
            code: 'A',
            label: 'Disiplin kurangi ke 10% atau keluar bersih, tunggu normalisasi arus asing',
            tacticalSummary: 'Melindungi modal dan tidak terjebak anchoring pada puncak lama.',
            exposurePct: 10,
            outcome: 'optimal',
            biasLabel: 'Bebas Anchoring & Loss Aversion',
            debriefExplanation:
              'Tidak memaksakan menahan saham saat distribusi berlangsung menjaga kurva ekuitas tetap utuh untuk peluang berikutnya.',
            regulationOrMicroNote: 'Menghormati aturan trailing stop mencegah drawdown meluas.',
            scores: { flowReading: 92, regulationCompliance: 94, behaviorDiscipline: 96 },
            theoryId: 'theory-0401',
          },
          {
            id: 'opt-accum-3b',
            code: 'B',
            label: 'Average down agresif ke 85% karena merasa harga Rp2.090 sudah "murah"',
            tacticalSummary: 'Membeli pisau jatuh saat arus keluar asing belum berhenti.',
            exposurePct: 85,
            outcome: 'trap',
            biasLabel: 'Anchoring Bias & Disposition Effect',
            debriefExplanation:
              'Mengukur murah-mahal hanya dari puncak Rp2.520 sementara inventaris bandar masih turun adalah jebakan kognitif klasik.',
            regulationOrMicroNote: 'Tanpa dukungan bid institusi, spread pelebaran memperbesar risiko rugi.',
            scores: { flowReading: 30, regulationCompliance: 58, behaviorDiscipline: 26 },
            theoryId: 'theory-0421',
          },
          {
            id: 'opt-accum-3c',
            code: 'C',
            label: 'Diamkan saja tanpa rencana keluar sampai harga kembali ke Rp2.520',
            tacticalSummary: 'Pasif menerima penurunan tanpa kontrol drawdown.',
            exposurePct: 50,
            outcome: 'risky',
            biasLabel: 'Disposition Effect',
            debriefExplanation:
              'Menolak merealisasikan pengurangan posisi memperpanjang waktu modal terkunci di aset berkinerja melemah.',
            regulationOrMicroNote: 'Mengabaikan rotasi likuiditas mengurangi efisiensi modal.',
            scores: { flowReading: 44, regulationCompliance: 70, behaviorDiscipline: 42 },
            theoryId: 'theory-0411',
          },
          {
            id: 'opt-accum-3d',
            code: 'D',
            label: 'Pindah ke posisi 0% kas penuh hingga muncul sesi net buy asing baru',
            tacticalSummary: 'Konservatif menunggu konfirmasi normalisasi di sesi ke-17–18.',
            exposurePct: 0,
            outcome: 'prudent',
            biasLabel: 'Disiplin Proteksi Modal',
            debriefExplanation:
              'Keluar total ke kas saat arus distribusi masih dominan menjaga keuntungan fase awal tetap aman.',
            regulationOrMicroNote: 'Siap masuk kembali saat fraksi harga dan akumulasi kembali stabil.',
            scores: { flowReading: 86, regulationCompliance: 92, behaviorDiscipline: 90 },
            theoryId: 'theory-0911',
          },
        ],
      },
    ],
  },
  {
    id: 'phenom-ara-distribution-trap',
    title: 'Euforia ARA Beruntun, Tembok Bid Palsu & Jebakan ARB',
    shortTitle: 'Euforia ARA & Jebakan ARB',
    subtitle:
      'Uji mekanisme batas Auto Rejection BEI (simetris vs asimetris), cara kerja guyuran bid ARA, dan disiplin melawan kepanikan ARB beruntun.',
    focusTag: 'Regulasi ARA/ARB & FOMO',
    difficulty: 'MENENGAH',
    tickerIllustrative: 'EMTN-B (Ilustrasi Spekulatif)',
    initialCapitalIdr: 100_000_000,
    accentHex: '#e11d48',
    defaultParams: {
      araArbRegime: 'symmetrical',
      fcaEnabled: false,
      foreignFlowMultiplier: 1,
      retailFomoIntensity: 'high',
    },
    relatedTheoryIds: [
      'theory-1511',
      'theory-0801',
      'theory-0461',
      'theory-0401',
      'theory-0911',
    ],
    sessions: [
      { sessionIndex: 1, label: 'S01', open: 320, high: 348, low: 318, close: 344, volumeLot: 260, foreignNetBillionIdr: 6, bandarFlowIndex: 45, retailFomoScore: 52, phase: 'mark_up', eventNote: 'Kenaikan awal +7,5% dengan volume meningkat dari basis Rp320.' },
      { sessionIndex: 2, label: 'S02', open: 346, high: 430, low: 344, close: 430, volumeLot: 510, foreignNetBillionIdr: 4, bandarFlowIndex: 68, retailFomoScore: 78, phase: 'euforia_ara', eventNote: 'Terkunci ARA +25% di Rp430! Antrean beli menumpuk di papan bid.' },
      { sessionIndex: 3, label: 'S03', open: 460, high: 535, low: 450, close: 535, volumeLot: 480, foreignNetBillionIdr: -3, bandarFlowIndex: 72, retailFomoScore: 91, phase: 'euforia_ara', eventNote: 'ARA hari ke-2 di Rp535 (fraksi naik ke Rp5). FOMO ritel menembus 91/100.' },
      { sessionIndex: 4, label: 'S04', open: 545, high: 665, low: 530, close: 665, volumeLot: 820, foreignNetBillionIdr: -14, bandarFlowIndex: 46, retailFomoScore: 96, phase: 'euforia_ara', eventNote: 'Checkpoint 1: ARA ke-3 beruntun, tetapi bid tebal sempat bolak-balik termakan (guyuran awal).' },
      { sessionIndex: 5, label: 'S05', open: 680, high: 710, low: 590, close: 615, volumeLot: 1150, foreignNetBillionIdr: -29, bandarFlowIndex: 8, retailFomoScore: 93, phase: 'distribusi', eventNote: 'Tembok bid ARA mendadak dicabut! Terjadi distribusi masif 1,15 juta lot.' },
      { sessionIndex: 6, label: 'S06', open: 615, high: 635, low: 515, close: 525, volumeLot: 790, foreignNetBillionIdr: -21, bandarFlowIndex: -24, retailFomoScore: 81, phase: 'distribusi', eventNote: 'Pantulan intraday gagal menembus Rp635; ritel yang beli di Rp665 mulai terjebak.' },
      { sessionIndex: 7, label: 'S07', open: 520, high: 530, low: 416, close: 416, volumeLot: 320, foreignNetBillionIdr: -12, bandarFlowIndex: -42, retailFomoScore: 68, phase: 'panik_arb', eventNote: 'Terseret ke batas ARB harian; antrean jual menumpuk sehingga sulit keluar.' },
      { sessionIndex: 8, label: 'S08', open: 400, high: 410, low: 332, close: 332, volumeLot: 190, foreignNetBillionIdr: -8, bandarFlowIndex: -54, retailFomoScore: 44, phase: 'panik_arb', eventNote: 'Checkpoint 2: ARB beruntun menguji apakah aturan simetris/asimetris masih memberi celah keluar.' },
      { sessionIndex: 9, label: 'S09', open: 330, high: 344, low: 298, close: 310, volumeLot: 410, foreignNetBillionIdr: -2, bandarFlowIndex: -46, retailFomoScore: 37, phase: 'panik_arb', eventNote: 'Bid tipis muncul di Rp298–Rp310 setelah kepanikan mereda sesaat.' },
      { sessionIndex: 10, label: 'S10', open: 312, high: 326, low: 280, close: 286, volumeLot: 295, foreignNetBillionIdr: 1, bandarFlowIndex: -38, retailFomoScore: 31, phase: 'distribusi', eventNote: 'Setiap pantulan kecil dimanfaatkan pihak terjebak untuk keluar (overhead supply).' },
      { sessionIndex: 11, label: 'S11', open: 286, high: 296, low: 266, close: 274, volumeLot: 220, foreignNetBillionIdr: 3, bandarFlowIndex: -28, retailFomoScore: 26, phase: 'normalisasi', eventNote: 'Volatilitas ekstrem mulai menyempit kembali ke rentang wajar.' },
      { sessionIndex: 12, label: 'S12', open: 274, high: 284, low: 262, close: 278, volumeLot: 185, foreignNetBillionIdr: 5, bandarFlowIndex: -15, retailFomoScore: 24, phase: 'normalisasi', eventNote: 'Checkpoint 3: Konsolidasi pasca-crash menguji pemulihan risiko dan pelajaran bias FOMO.' },
      { sessionIndex: 13, label: 'S13', open: 278, high: 294, low: 272, close: 288, volumeLot: 170, foreignNetBillionIdr: 7, bandarFlowIndex: -4, retailFomoScore: 28, phase: 'normalisasi', eventNote: 'Likuiditas pulih bertahap dengan spread kembali normal.' },
      { sessionIndex: 14, label: 'S14', open: 288, high: 304, low: 282, close: 296, volumeLot: 160, foreignNetBillionIdr: 6, bandarFlowIndex: 6, retailFomoScore: 30, phase: 'normalisasi', eventNote: 'Harga stabil jauh di bawah puncak euforia Rp665.' },
      { sessionIndex: 15, label: 'S15', open: 296, high: 308, low: 288, close: 302, volumeLot: 150, foreignNetBillionIdr: 4, bandarFlowIndex: 11, retailFomoScore: 32, phase: 'normalisasi', eventNote: 'Pasar menutup fase siklus euforia-ke-kapitulasi secara utuh.' },
    ],
    checkpoints: [
      {
        id: 'cp-ara-1',
        sessionIndex: 4,
        title: 'Euforia ARA Hari ke-3 dengan Guyuran Awal',
        prompt:
          'Harga terkunci ARA di Rp665 (+108% dalam 4 sesi), antrean bid raksasa muncul lalu sempat tergerus cepat, sementara Bandar Flow turun dari 72 ke 46. Apa keputusan Anda?',
        signalHighlights: [
          'Skor FOMO ritel mencapai 96/100 disertai diskusi viral',
          'Bandar Flow Index turun tajam -26 poin meski harga ditutup ARA',
          'Risiko likuiditas terkunci bila esok membuka dengan guyuran ARB',
        ],
        linkedTheoryId: 'theory-1511',
        options: [
          {
            id: 'opt-ara-1a',
            code: 'A',
            label: 'Realisasikan profit (sisakan max 10%) atau tetap di luar di posisi kas 100%',
            tacticalSummary: 'Menghindari jebakan masuk di puncak euforia menjelang distribusi.',
            exposurePct: 5,
            outcome: 'optimal',
            biasLabel: 'Kebal Herding & Euphoria Bias',
            debriefExplanation:
              'Ketika harga terkunci ARA beruntun namun arus bandar berbalik menurun, tembok bid tebal sering kali berfungsi sebagai pancingan likuiditas sebelum distribusi.',
            regulationOrMicroNote:
              'Batas ARA/ARB dapat mengunci likuiditas: saat sentimen berbalik, posisi besar sulit keluar tepat waktu.',
            scores: { flowReading: 95, regulationCompliance: 96, behaviorDiscipline: 98 },
            theoryId: 'theory-1511',
          },
          {
            id: 'opt-ara-1b',
            code: 'B',
            label: 'Pasang antrean HAKA di harga ARA (90% modal) berharap ARA besok berlanjut',
            tacticalSummary: 'Mengejar reli vertikal ketika smart money sudah mulai melepas.',
            exposurePct: 90,
            outcome: 'trap',
            biasLabel: 'Herding & FOMO Ekstrem',
            debriefExplanation:
              'Membeli di sesi ARA ke-3 saat inventaris bandar menurun membuat akun langsung rentan terkena distribusi hari ke-5 dan ARB beruntun.',
            regulationOrMicroNote: 'Pada rezim ARB simetris -25%, dua sesi ARB saja memangkas modal -44%.',
            scores: { flowReading: 18, regulationCompliance: 42, behaviorDiscipline: 15 },
            theoryId: 'theory-0461',
          },
          {
            id: 'opt-ara-1c',
            code: 'C',
            label: 'Masuk kecil (25% modal) untuk spekulasi pantulan cepat',
            tacticalSummary: 'Paparan risiko terkendali tapi tetap melawan arah arus bandar yang turun.',
            exposurePct: 25,
            outcome: 'risky',
            biasLabel: 'Sensasi Takut Tertinggal Ringan',
            debriefExplanation:
              'Porsi 25% membatasi dampak terburuk, namun secara probabilitas tetap berada di sisi distribusi.',
            regulationOrMicroNote: 'Dampak harga Kyle Lambda sangat curam saat antrean bid tipis.',
            scores: { flowReading: 50, regulationCompliance: 72, behaviorDiscipline: 55 },
            theoryId: 'theory-0801',
          },
          {
            id: 'opt-ara-1d',
            code: 'D',
            label: 'Tunggu konfirmasi sesi ke-5 di awal pembukaan dengan posisi kas (0%)',
            tacticalSummary: 'Mengutamakan keselamatan likuiditas sampai distribusi mereda.',
            exposurePct: 0,
            outcome: 'prudent',
            biasLabel: 'Disiplin Manajemen Risiko',
            debriefExplanation:
              'Memilih tetap di kas melindungi modal sepenuhnya dari risiko jebakan likuiditas ARB.',
            regulationOrMicroNote: 'Menghindari efek penguncian antrean di papan ARB.',
            scores: { flowReading: 88, regulationCompliance: 94, behaviorDiscipline: 92 },
            theoryId: 'theory-1511',
          },
        ],
      },
      {
        id: 'cp-ara-2',
        sessionIndex: 8,
        title: 'Menghadapi Kunci ARB & Uji Aturan Likuiditas',
        prompt:
          'Harga merosot ke Rp332 (-50% dari puncak). Bila masih ada posisi atau Anda melihat harga tampak murah dibanding Rp665, bagaimana respons Anda?',
        signalHighlights: [
          'Coba ubah tuas "Rezim ARA/ARB" ke Simetris vs Asimetris (-7%) untuk melihat perbedaan kedalaman kejatuhan!',
          'Bandar Flow masih berada di -54 tanpa tanda penyerapan ulang',
          'Matematika drawdown: rugi -50% butuh +100% hanya untuk impas',
        ],
        linkedTheoryId: 'theory-0911',
        options: [
          {
            id: 'opt-ara-2a',
            code: 'A',
            label: 'Jual bersih saat terbuka celah likuiditas & tahan 100% kas',
            tacticalSummary: 'Memutus kerugian secepatnya begitu papan tidak terkunci.',
            exposurePct: 0,
            outcome: 'optimal',
            biasLabel: 'Mengatasi Loss Aversion',
            debriefExplanation:
              'Menurut aturan Asimetri Drawdown, mencegah kerugian turun dari -50% ke -65% jauh lebih krusial daripada berharap pantulan cepat.',
            regulationOrMicroNote:
              'Saat ARB dibuka tipis di sesi intraday, eksekusi market/limit ketat menjadi jendela keluar terakhir sebelum ARB lanjutan.',
            scores: { flowReading: 92, regulationCompliance: 95, behaviorDiscipline: 96 },
            theoryId: 'theory-0911',
          },
          {
            id: 'opt-ara-2b',
            code: 'B',
            label: 'Serok besar (75% modal) karena harga sudah diskon 50% dari Rp665',
            tacticalSummary: 'Terjebak Anchoring pada puncak Rp665 sementara arus masih keluar.',
            exposurePct: 75,
            outcome: 'trap',
            biasLabel: 'Anchoring & Averaging Down Impulsif',
            debriefExplanation:
              'Harga puncak euforia bukanlah nilai wajar; membeli saat Bandar Flow -54 tetap berisiko menghadapi lanjutan penurunan ke Rp274.',
            regulationOrMicroNote: 'Perbedaan ARB -7% vs -25% mengubah kecepatan kehancuran modal.',
            scores: { flowReading: 22, regulationCompliance: 50, behaviorDiscipline: 20 },
            theoryId: 'theory-0401',
          },
          {
            id: 'opt-ara-2c',
            code: 'C',
            label: 'Tahan sebagian kecil (15% modal) untuk amati apakah muncul penyerapan bid',
            tacticalSummary: 'Paparan minimal sambil menanti normalisasi.',
            exposurePct: 15,
            outcome: 'prudent',
            biasLabel: 'Kontrol Eksposur Ketat',
            debriefExplanation:
              'Membatasi paparan di 15% menjaga akun tetap stabil walaupun volatilitas masih terasa.',
            regulationOrMicroNote: 'Menggunakan ukuran posisi kecil meredam dampak slippage di saham bergejolak.',
            scores: { flowReading: 76, regulationCompliance: 85, behaviorDiscipline: 82 },
            theoryId: 'theory-0911',
          },
          {
            id: 'opt-ara-2d',
            code: 'D',
            label: 'Biarkan posisi lama 60% tidak disentuh karena tidak mau rugi terealisasi',
            tacticalSummary: 'Loss aversion melumpuhkan aksi proteksi risiko.',
            exposurePct: 60,
            outcome: 'risky',
            biasLabel: 'Loss Aversion & Disposition Effect',
            debriefExplanation:
              'Kahneman & Tversky menunjukkan rasa sakit merealisasikan rugi mendorong investor menahan aset turun semakin dalam.',
            regulationOrMicroNote: 'Menunda aksi bisa berujung kehilangan kesempatan keluar saat bid muncul.',
            scores: { flowReading: 38, regulationCompliance: 62, behaviorDiscipline: 30 },
            theoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'cp-ara-3',
        sessionIndex: 12,
        title: 'Normalisasi di Rp278 Pasca-Siklus Euforia',
        prompt:
          'Harga mulai tenang di Rp274–Rp284 dengan volume menyusut normal dan arus asing tipis positif (+Rp5 M). Apa rencana paling sehat?',
        signalHighlights: [
          'Rentang harian menyempit di bawah 6%',
          'Skor FOMO ritel turun ke 24/100 (euforia padam)',
          'Bandar Flow mulai bergerak naik dari -28 ke -15',
        ],
        linkedTheoryId: 'theory-0801',
        options: [
          {
            id: 'opt-ara-3a',
            code: 'A',
            label: 'Tetap disiplin di kas (atau max 15% uji coba), prioritaskan bukti akumulasi baru',
            tacticalSummary: 'Tidak memaksa balas dendam trading di saham yang baru selesai distribusi.',
            exposurePct: 10,
            outcome: 'optimal',
            biasLabel: 'Bebas Revenge Trading',
            debriefExplanation:
              'Setelah fase distribusi besar, banyak pasokan tersangkut di atas yang akan menekan pantulan; menunggu akumulasi terkonfirmasi adalah langkah profesional.',
            regulationOrMicroNote: 'Volatilitas lebih tenang menurunkan koefisien dampak harga (Kyle Lambda).',
            scores: { flowReading: 94, regulationCompliance: 92, behaviorDiscipline: 96 },
            theoryId: 'theory-0801',
          },
          {
            id: 'opt-ara-3b',
            code: 'B',
            label: 'Balas dendam masuk 90% modal untuk mengejar balik kerugian sesi sebelumnya',
            tacticalSummary: 'Revenge trading tanpa sinyal akumulasi dominan.',
            exposurePct: 90,
            outcome: 'trap',
            biasLabel: 'Revenge Trading & Gambler Fallacy',
            debriefExplanation:
              'Meningkatkan ukuran posisi demi menutup kerugian lalu justru memperbesar kerentanan terhadap risiko kebangkrutan akun.',
            regulationOrMicroNote: 'Over-sizing pada papan spekulatif menaikkan risiko drawdown lanjutan.',
            scores: { flowReading: 28, regulationCompliance: 48, behaviorDiscipline: 18 },
            theoryId: 'theory-0401',
          },
          {
            id: 'opt-ara-3c',
            code: 'C',
            label: 'Masuk 30% dengan batas stop ketat di Rp260',
            tacticalSummary: 'Eksperimen terukur sambil menguji level support baru.',
            exposurePct: 30,
            outcome: 'prudent',
            biasLabel: 'Spekulasi Terukur',
            debriefExplanation:
              'Memakai batas stop-loss terdefinisi masih dapat diterima secara risiko meski konfirmasi arus belum sepenuhnya kuat.',
            regulationOrMicroNote: 'Fraksi harga Rp2 memudahkan penempatan stop presisi.',
            scores: { flowReading: 72, regulationCompliance: 84, behaviorDiscipline: 78 },
            theoryId: 'theory-0911',
          },
          {
            id: 'opt-ara-3d',
            code: 'D',
            label: 'Jual seluruh sisa posisi dan pindah ke saham berlikuiditas sehat (0%)',
            tacticalSummary: 'Menjaga portofolio bersih dari risiko lanjutan.',
            exposurePct: 0,
            outcome: 'optimal',
            biasLabel: 'Kualitas Seleksi Aset',
            debriefExplanation:
              'Mengalihkan modal dari aset distribusi ke kandidat akumulasi baru merupakan manajemen portofolio yang efisien.',
            regulationOrMicroNote: 'Likuiditas sehat meminimalkan biaya Amihud illiquidity.',
            scores: { flowReading: 90, regulationCompliance: 94, behaviorDiscipline: 95 },
            theoryId: 'theory-0841',
          },
        ],
      },
    ],
  },
  {
    id: 'phenom-fca-liquidity-shock',
    title: 'Papan Pemantauan Khusus (FCA), Notasi X & Kekeringan Likuiditas',
    shortTitle: 'Papan FCA & Likuiditas',
    subtitle:
      'Simulasikan efek mekanisme Full Call Auction (FCA): orderbook tak terlihat kontinyu, batas harian ±10%, spread melebar, dan jebakan pantulan semu.',
    focusTag: 'Regulasi FCA & Likuiditas',
    difficulty: 'LANJUTAN',
    tickerIllustrative: 'EMTN-X (Notasi Khusus FCA)',
    initialCapitalIdr: 100_000_000,
    accentHex: '#d97706',
    defaultParams: {
      araArbRegime: 'symmetrical',
      fcaEnabled: true,
      foreignFlowMultiplier: 1,
      retailFomoIntensity: 'normal',
    },
    relatedTheoryIds: [
      'theory-1521',
      'theory-0841',
      'theory-0811',
      'theory-0891',
      'theory-0481',
    ],
    sessions: [
      { sessionIndex: 1, label: 'S01', open: 140, high: 142, low: 126, close: 126, volumeLot: 310, foreignNetBillionIdr: -9, bandarFlowIndex: -15, retailFomoScore: 36, phase: 'distribusi', eventNote: 'Menjelang masuk Papan Pemantauan Khusus (FCA): pemegang besar mulai menjual.' },
      { sessionIndex: 2, label: 'S02', open: 126, high: 126, low: 114, close: 114, volumeLot: 85, foreignNetBillionIdr: -6, bandarFlowIndex: -28, retailFomoScore: 28, phase: 'lelang_fca', eventNote: 'Hari ke-1 FCA! Layar bid-offer kontinyu hilang; transaksi hanya kliring lelang 5x sehari (±10%).' },
      { sessionIndex: 3, label: 'S03', open: 114, high: 114, low: 103, close: 103, volumeLot: 42, foreignNetBillionIdr: -4, bandarFlowIndex: -36, retailFomoScore: 24, phase: 'lelang_fca', eventNote: 'Checkpoint 1: Volume anjlok 86% (Amihud Illiquidity melonjak); antrean jual tak terserap.' },
      { sessionIndex: 4, label: 'S04', open: 103, high: 105, low: 93, close: 94, volumeLot: 55, foreignNetBillionIdr: -3, bandarFlowIndex: -41, retailFomoScore: 22, phase: 'lelang_fca', eventNote: 'Menembus ke bawah Rp100; penyedia likuiditas mundur akibat asimetri informasi.' },
      { sessionIndex: 5, label: 'S05', open: 94, high: 95, low: 85, close: 86, volumeLot: 48, foreignNetBillionIdr: -2, bandarFlowIndex: -45, retailFomoScore: 20, phase: 'lelang_fca', eventNote: 'Antrean lelang sore tidak seimbang, harga turun mendekati batas -10% FCA.' },
      { sessionIndex: 6, label: 'S06', open: 86, high: 94, low: 85, close: 94, volumeLot: 115, foreignNetBillionIdr: 0, bandarFlowIndex: -40, retailFomoScore: 49, phase: 'lelang_fca', eventNote: 'Pantulan +9,3% pada salah satu sesi lelang dengan volume tipis memicu spekulasi sesaat.' },
      { sessionIndex: 7, label: 'S07', open: 94, high: 102, low: 91, close: 99, volumeLot: 130, foreignNetBillionIdr: -1, bandarFlowIndex: -44, retailFomoScore: 58, phase: 'lelang_fca', eventNote: 'Rumor pencabutan notasi beredar; ritel berharap segera keluar dari FCA.' },
      { sessionIndex: 8, label: 'S08', open: 99, high: 101, low: 90, close: 90, volumeLot: 95, foreignNetBillionIdr: -3, bandarFlowIndex: -52, retailFomoScore: 46, phase: 'lelang_fca', eventNote: 'Pantulan patah! Pihak berinformasi melepas stok saat antrean beli ritel terisi di lelang.' },
      { sessionIndex: 9, label: 'S09', open: 90, high: 90, low: 81, close: 81, volumeLot: 52, foreignNetBillionIdr: -2, bandarFlowIndex: -58, retailFomoScore: 33, phase: 'lelang_fca', eventNote: 'Checkpoint 2: Kembali ARB FCA -10%; spread implisit sangat mahal untuk keluar.' },
      { sessionIndex: 10, label: 'S10', open: 81, high: 81, low: 73, close: 73, volumeLot: 38, foreignNetBillionIdr: -1, bandarFlowIndex: -61, retailFomoScore: 26, phase: 'lelang_fca', eventNote: 'Minimnya pembeli membuat satu order jual menengah langsung mengetok batas bawah.' },
      { sessionIndex: 11, label: 'S11', open: 73, high: 75, low: 66, close: 66, volumeLot: 44, foreignNetBillionIdr: 0, bandarFlowIndex: -59, retailFomoScore: 22, phase: 'lelang_fca', eventNote: 'Harga berlanjut turun bertahap ke Rp66.' },
      { sessionIndex: 12, label: 'S12', open: 66, high: 68, low: 60, close: 60, volumeLot: 50, foreignNetBillionIdr: 0, bandarFlowIndex: -55, retailFomoScore: 19, phase: 'lelang_fca', eventNote: 'Menurun ke area Rp60 dengan volatilitas kliring masih terkendali FCA ±10%.' },
      { sessionIndex: 13, label: 'S13', open: 60, high: 63, low: 54, close: 58, volumeLot: 75, foreignNetBillionIdr: 1, bandarFlowIndex: -46, retailFomoScore: 21, phase: 'normalisasi', eventNote: 'Checkpoint 3: Evaluasi ketahanan risiko notasi khusus & pelajaran Amihud Illiquidity.' },
      { sessionIndex: 14, label: 'S14', open: 58, high: 62, low: 55, close: 60, volumeLot: 68, foreignNetBillionIdr: 1, bandarFlowIndex: -42, retailFomoScore: 23, phase: 'normalisasi', eventNote: 'Transaksi tetap sepi di area Rp58–Rp62; modal yang terlanjur masuk sulit berputar.' },
      { sessionIndex: 15, label: 'S15', open: 60, high: 64, low: 57, close: 61, volumeLot: 62, foreignNetBillionIdr: 1, bandarFlowIndex: -39, retailFomoScore: 24, phase: 'normalisasi', eventNote: 'Menunggu keterbukaan informasi resmi sebelum evaluasi ulang kelayakan.' },
    ],
    checkpoints: [
      {
        id: 'cp-fca-1',
        sessionIndex: 3,
        title: 'Terjebak di Awal Sesi Full Call Auction (FCA)',
        prompt:
          'Emiten resmi masuk Papan Pemantauan Khusus (notasi X) dengan sistem Full Call Auction. Volume turun 86% dan harga dua kali mentok -10%. Apa tindakan paling rasional?',
        signalHighlights: [
          'Orderbook tidak tampil kontinyu; harga terbentuk hanya pada titik kliring lelang',
          'Rasio Amihud Illiquidity melonjak tajam sehingga biaya keluar tinggi',
          'Batas FCA ±10% memperlambat penurunan per hari namun tetap mengunci posisi',
        ],
        linkedTheoryId: 'theory-1521',
        options: [
          {
            id: 'opt-fca-1a',
            code: 'A',
            label: 'Tetap di kas (0%) dan hindari menambah posisi hingga notasi resmi dicabut',
            tacticalSummary: 'Mematuhi aturan likuiditas papan pencatatan & menjauhi aset notasi khusus.',
            exposurePct: 0,
            outcome: 'optimal',
            biasLabel: 'Disiplin Kepatuhan Struktur Pasar',
            debriefExplanation:
              'Pada papan FCA tanpa bid-offer terbuka dan likuiditas tipis, risiko terkunci (exit risk) jauh melampaui potensi pantulan jangka pendek.',
            regulationOrMicroNote:
              'Papan Pemantauan Khusus BEI membatasi gerak ±10% melalui mekanisme lelang berkala untuk meredam volatilitas namun mengurangi likuiditas.',
            scores: { flowReading: 92, regulationCompliance: 98, behaviorDiscipline: 96 },
            theoryId: 'theory-1521',
          },
          {
            id: 'opt-fca-1b',
            code: 'B',
            label: 'Pasang beli 60% modal karena merasa harga Rp103 sudah sangat murah',
            tacticalSummary: 'Mengabaikan notasi khusus dan kekeringan likuiditas.',
            exposurePct: 60,
            outcome: 'trap',
            biasLabel: 'Illiquidity Blindness & Anchoring',
            debriefExplanation:
              'Harga nominal kecil bukan berarti murah; masuk dengan bobot 60% ke saham berlikuiditas sangat kering berisiko membuat dana tak bisa dicairkan.',
            regulationOrMicroNote: 'Rasio Amihud mengukur seberapa mahal biaya keluar saat pasar sepi.',
            scores: { flowReading: 24, regulationCompliance: 28, behaviorDiscipline: 25 },
            theoryId: 'theory-0841',
          },
          {
            id: 'opt-fca-1c',
            code: 'C',
            label: 'Pantau dengan eksposur maksimal 10% saja sambil menanti keterbukaan BEI',
            tacticalSummary: 'Paparan minimal meski tetap berisiko sulit keluar.',
            exposurePct: 10,
            outcome: 'prudent',
            biasLabel: 'Pembatasan Risiko Awal',
            debriefExplanation:
              'Mengurangi bobot ke level minimal mencegah kerusakan signifikan terhadap total portofolio.',
            regulationOrMicroNote: 'Sesuai prinsip penyesuaian bobot portofolio pada emiten bernotasi.',
            scores: { flowReading: 72, regulationCompliance: 78, behaviorDiscipline: 80 },
            theoryId: 'theory-1521',
          },
          {
            id: 'opt-fca-1d',
            code: 'D',
            label: 'Siapkan dana 40% untuk menangkap jika besok memantul +10%',
            tacticalSummary: 'Mengambil risiko tinggi di instrumen berinformasi asimetris.',
            exposurePct: 40,
            outcome: 'risky',
            biasLabel: 'Speculative Gambler Bias',
            debriefExplanation:
              'Dalam model Glosten-Milgrom, spread dan risiko seleksi merugikan meningkat tajam ketika informasi korporasi penuh ketidakpastian.',
            regulationOrMicroNote: 'Lelang Call Auction menuntut kesabaran karena eksekusi tidak instan.',
            scores: { flowReading: 45, regulationCompliance: 52, behaviorDiscipline: 44 },
            theoryId: 'theory-0811',
          },
        ],
      },
      {
        id: 'cp-fca-2',
        sessionIndex: 9,
        title: 'Menguji Jebakan Pantulan Semu & Confirmation Bias',
        prompt:
          'Sempat memantul singkat di sesi 6–7 lalu kembali terkunci -10% ke Rp81 sambil rumor tak jelas beredar. Apa langkah disiplin Anda?',
        signalHighlights: [
          'Bandar Flow terus turun ke -58 selama pantulan sesi 6–7',
          'Asing tidak masuk; pantulan dipakai pihak berinformasi untuk melepas stok',
          'Coba matikan sementara tuas "Mode FCA" untuk membandingkan betapa jauh lebih brutal turunnya di papan reguler',
        ],
        linkedTheoryId: 'theory-0481',
        options: [
          {
            id: 'opt-fca-2a',
            code: 'A',
            label: 'Tetap di posisi 0% kas dan catat pantulan kemarin sebagai exit liquidity',
            tacticalSummary: 'Membaca pantulan volume tipis sebagai peluang keluar, bukan pembalikan tren.',
            exposurePct: 0,
            outcome: 'optimal',
            biasLabel: 'Bebas Confirmation Bias',
            debriefExplanation:
              'Pantulan tanpa dukungan arus asing atau akumulasi nyata adalah reli bantuan sementara. Menolak rumor menjaga disiplin modal.',
            regulationOrMicroNote: 'Mekanisme lelang Call Auction rentan pergerakan tajam oleh order kecil.',
            scores: { flowReading: 95, regulationCompliance: 96, behaviorDiscipline: 97 },
            theoryId: 'theory-0481',
          },
          {
            id: 'opt-fca-2b',
            code: 'B',
            label: 'Ikut membeli 70% mengikuti rumor akan segera keluar dari papan FCA',
            tacticalSummary: 'Membeli berdasarkan rumor tidak terverifikasi di instrumen berlikuiditas rendah.',
            exposurePct: 70,
            outcome: 'trap',
            biasLabel: 'Confirmation Bias & Rumor Chasing',
            debriefExplanation:
              'Confirmation bias membuat investor hanya mendengar rumor positif dan mengabaikan arus keluar -58 yang tercatat di data.',
            regulationOrMicroNote: 'Notasi khusus hanya dicabut setelah syarat resmi BEI terpenuhi, bukan rumor.',
            scores: { flowReading: 18, regulationCompliance: 30, behaviorDiscipline: 18 },
            theoryId: 'theory-0481',
          },
          {
            id: 'opt-fca-2c',
            code: 'C',
            label: 'Pangkas sisa eksposur ke 5% di harga kliring lelang berikutnya',
            tacticalSummary: 'Mengamankan sisa modal sebelum penurunan berlanjut ke Rp60.',
            exposurePct: 5,
            outcome: 'prudent',
            biasLabel: 'Mitigasi Kerugian Terstruktur',
            debriefExplanation:
              'Memakai aturan lelang kliring untuk mengurangi eksposur secara konsisten menyelamatkan sisa modal.',
            regulationOrMicroNote: 'Menentukan harga batas kliring Call Auction meminimalkan risiko gagal match.',
            scores: { flowReading: 82, regulationCompliance: 88, behaviorDiscipline: 86 },
            theoryId: 'theory-0891',
          },
          {
            id: 'opt-fca-2d',
            code: 'D',
            label: 'Tahan 35% karena batas turun FCA cuma -10% jadi terasa "aman"',
            tacticalSummary: 'Salah menafsirkan batas harian sebagai batas total kerugian.',
            exposurePct: 35,
            outcome: 'risky',
            biasLabel: 'Illusion of Safety',
            debriefExplanation:
              'Batas -10% hanya membatasi penurunan satu hari, tidak menghilangkan total penurunan beruntun yang bisa berlangsung berminggu-minggu.',
            regulationOrMicroNote: 'Lima kali -10% berturut-turut tetap memangkas harga sebesar -41%.',
            scores: { flowReading: 42, regulationCompliance: 60, behaviorDiscipline: 45 },
            theoryId: 'theory-1521',
          },
        ],
      },
      {
        id: 'cp-fca-3',
        sessionIndex: 13,
        title: 'Pembelajaran Likuiditas & Biaya Peluang di Rp58',
        prompt:
          'Harga tertahan di Rp58 dengan likuiditas harian sangat tipis. Bagaimana kesimpulan aksi portofolio yang tepat?',
        signalHighlights: [
          'Harga turun -58% sejak hari ke-1 dengan biaya keluar tinggi',
          'Modal yang mengendap kehilangan biaya peluang pada saham likuid',
          'Kepatuhan mengecek notasi khusus sebelum transaksi terbukti krusial',
        ],
        linkedTheoryId: 'theory-0841',
        options: [
          {
            id: 'opt-fca-3a',
            code: 'A',
            label: 'Pertahankan 0% eksposur & terapkan aturan larangan beli saham notasi X',
            tacticalSummary: 'Menjaga seluruh portofolio pada emiten likuid ber-tata kelola jelas.',
            exposurePct: 0,
            outcome: 'optimal',
            biasLabel: 'Kedewasaan Aturan Portofolio',
            debriefExplanation:
              'Filter likuiditas Amihud dan kepatuhan pemeriksaan notasi BEI adalah benteng terkuat sebelum menaruh modal.',
            regulationOrMicroNote: 'Papan Utama berlikuiditas tinggi mencegah risiko terjebak di lelang FCA.',
            scores: { flowReading: 94, regulationCompliance: 98, behaviorDiscipline: 96 },
            theoryId: 'theory-0841',
          },
          {
            id: 'opt-fca-3b',
            code: 'B',
            label: 'Beli 50% di Rp58 karena sudah dekat Rp50 batas bawah reguler',
            tacticalSummary: 'Berjudi pada batas nominal Rp50 padahal papan FCA dapat turun di bawah Rp50.',
            exposurePct: 50,
            outcome: 'trap',
            biasLabel: 'Anchoring Batas Rp50',
            debriefExplanation:
              'Pada papan FCA di BEI, saham dapat bergerak menembus Rp50 hingga Rp1 sehingga anggapan "aman di gocap" tidak berlaku.',
            regulationOrMicroNote: 'Aturan FCA memungkinkan harga turun di bawah Rp50 sampai Rp1.',
            scores: { flowReading: 25, regulationCompliance: 20, behaviorDiscipline: 24 },
            theoryId: 'theory-1521',
          },
          {
            id: 'opt-fca-3c',
            code: 'C',
            label: 'Biarkan max 5% sebagai pengingat disiplin tanpa menambah dana baru',
            tacticalSummary: 'Menahan diri dari averaging down di saham sakit.',
            exposurePct: 5,
            outcome: 'prudent',
            biasLabel: 'Pengendalian Diri',
            debriefExplanation:
              'Tidak menyuntikkan modal baru ke posisi bermasalah menjaga kesehatan portofolio utama.',
            regulationOrMicroNote: 'Selalu pisahkan antara nilai nominal murah dan fundamental sehat.',
            scores: { flowReading: 78, regulationCompliance: 85, behaviorDiscipline: 84 },
            theoryId: 'theory-0841',
          },
          {
            id: 'opt-fca-3d',
            code: 'D',
            label: 'Tambah 25% untuk menurunkan harga rata-rata posisi rugi',
            tacticalSummary: 'Menambah modal ke aset yang kehilangan likuiditas.',
            exposurePct: 25,
            outcome: 'risky',
            biasLabel: 'Sunk Cost Fallacy',
            debriefExplanation:
              'Menurunkan harga rata-rata pada saham tidak likuid justru memperbesar jumlah dana yang sulit dicairkan.',
            regulationOrMicroNote: 'Prioritaskan fleksibilitas likuiditas dibanding angka average price.',
            scores: { flowReading: 38, regulationCompliance: 52, behaviorDiscipline: 36 },
            theoryId: 'theory-0411',
          },
        ],
      },
    ],
  },
  {
    id: 'phenom-foreign-outflow-rebalancing',
    title: 'Sudden Outflow Asing, VPIN Toksisitas Arus & Rebalancing MSCI',
    shortTitle: 'Outflow Asing & Rebalancing',
    subtitle:
      'Bedakan jual bersih asing akibat guncangan suku bunga global dari jual paksa mekanis pre-closing MSCI yang justru menjadi titik serap institusi.',
    focusTag: 'Foreign Flow & MSCI',
    difficulty: 'MENENGAH',
    tickerIllustrative: 'EMTN-LQ45 (Big-Cap Perbankan)',
    initialCapitalIdr: 100_000_000,
    accentHex: '#0284c7',
    defaultParams: {
      araArbRegime: 'symmetrical',
      fcaEnabled: false,
      foreignFlowMultiplier: 1,
      retailFomoIntensity: 'normal',
    },
    relatedTheoryIds: [
      'theory-1591',
      'theory-0861',
      'theory-0891',
      'theory-0801',
      'theory-0401',
    ],
    sessions: [
      { sessionIndex: 1, label: 'S01', open: 4960, high: 4990, low: 4910, close: 4920, volumeLot: 320, foreignNetBillionIdr: -85, bandarFlowIndex: 10, retailFomoScore: 54, phase: 'distribusi', eventNote: 'Kenaikan imbal hasil obligasi global memicu outflow asing awal -Rp85 M.' },
      { sessionIndex: 2, label: 'S02', open: 4920, high: 4940, low: 4840, close: 4860, volumeLot: 380, foreignNetBillionIdr: -120, bandarFlowIndex: 4, retailFomoScore: 48, phase: 'distribusi', eventNote: 'Tekanan jual asing berlanjut; harga menembus ke bawah Rp4.900 (fraksi Rp10).' },
      { sessionIndex: 3, label: 'S03', open: 4860, high: 4880, low: 4770, close: 4790, volumeLot: 430, foreignNetBillionIdr: -165, bandarFlowIndex: -4, retailFomoScore: 41, phase: 'distribusi', eventNote: 'VPIN toksisitas arus satu arah meningkat saat penyedia likuiditas mundur.' },
      { sessionIndex: 4, label: 'S04', open: 4790, high: 4810, low: 4680, close: 4710, volumeLot: 490, foreignNetBillionIdr: -195, bandarFlowIndex: -8, retailFomoScore: 34, phase: 'distribusi', eventNote: 'Arus jual asing menembus akumulasi -Rp565 M dalam 4 sesi beruntun.' },
      { sessionIndex: 5, label: 'S05', open: 4710, high: 4730, low: 4610, close: 4630, volumeLot: 540, foreignNetBillionIdr: -210, bandarFlowIndex: -2, retailFomoScore: 29, phase: 'distribusi', eventNote: 'Checkpoint 1: Arus jual asing deras satu arah menjelang pekan efektif rebalancing indeks.' },
      { sessionIndex: 6, label: 'S06', open: 4630, high: 4660, low: 4540, close: 4560, volumeLot: 470, foreignNetBillionIdr: -145, bandarFlowIndex: 8, retailFomoScore: 26, phase: 'distribusi', eventNote: 'Institusi domestik mulai menampung perlahan di area Rp4.540–Rp4.600.' },
      { sessionIndex: 7, label: 'S07', open: 4560, high: 4610, low: 4500, close: 4520, volumeLot: 410, foreignNetBillionIdr: -95, bandarFlowIndex: 18, retailFomoScore: 24, phase: 'akumulasi_senyap', eventNote: 'Jual aktif melemah sebelum hari efektif rebalancing; bandar domestik naik ke +18.' },
      { sessionIndex: 8, label: 'S08', open: 4520, high: 4550, low: 4440, close: 4460, volumeLot: 460, foreignNetBillionIdr: -110, bandarFlowIndex: 24, retailFomoScore: 22, phase: 'akumulasi_senyap', eventNote: 'Harga tertekan ringan ke Rp4.460; antrean penampung di papan bid makin tebal.' },
      { sessionIndex: 9, label: 'S09', open: 4460, high: 4480, low: 4380, close: 4390, volumeLot: 520, foreignNetBillionIdr: -130, bandarFlowIndex: 32, retailFomoScore: 19, phase: 'akumulasi_senyap', eventNote: 'Ritel mulai panik menjual (Myopic Loss Aversion) melihat penurunan dari Rp4.960.' },
      { sessionIndex: 10, label: 'S10', open: 4390, high: 4410, low: 4290, close: 4320, volumeLot: 610, foreignNetBillionIdr: -180, bandarFlowIndex: 44, retailFomoScore: 16, phase: 'akumulasi_senyap', eventNote: 'H-1 efektif rebalancing indeks global; volatilitas bid-offer melebar.' },
      { sessionIndex: 11, label: 'S11', open: 4320, high: 4360, low: 4180, close: 4210, volumeLot: 1680, foreignNetBillionIdr: -420, bandarFlowIndex: 76, retailFomoScore: 14, phase: 'normalisasi', eventNote: 'Checkpoint 2: Hari Efektif MSCI! Lonjakan volume 3,5x di Pre-Closing 15:50 WIB langsung diserap penuh dana lokal.', isPreClosingSpike: true },
      { sessionIndex: 12, label: 'S12', open: 4240, high: 4390, low: 4230, close: 4370, volumeLot: 580, foreignNetBillionIdr: 95, bandarFlowIndex: 82, retailFomoScore: 31, phase: 'mark_up', eventNote: 'Efek rebalancing selesai: tanpa jual paksa teknis, harga memantul kuat +3,8%.' },
      { sessionIndex: 13, label: 'S13', open: 4370, high: 4480, low: 4350, close: 4460, volumeLot: 490, foreignNetBillionIdr: 135, bandarFlowIndex: 86, retailFomoScore: 43, phase: 'mark_up', eventNote: 'Asing berbalik Net Buy +Rp135 M mengikuti kestabilan kurs rupiah.' },
      { sessionIndex: 14, label: 'S14', open: 4460, high: 4590, low: 4440, close: 4560, volumeLot: 510, foreignNetBillionIdr: 160, bandarFlowIndex: 89, retailFomoScore: 52, phase: 'mark_up', eventNote: 'Pemulihan berlanjut menuju area Rp4.560–Rp4.600 dengan spread ketat.' },
      { sessionIndex: 15, label: 'S15', open: 4560, high: 4680, low: 4530, close: 4650, volumeLot: 470, foreignNetBillionIdr: 145, bandarFlowIndex: 91, retailFomoScore: 59, phase: 'mark_up', eventNote: 'Checkpoint 3: Evaluasi ketepatan membaca transisi dari VPIN Outflow ke penyerapan Pre-Closing.' },
      { sessionIndex: 16, label: 'S16', open: 4650, high: 4760, low: 4620, close: 4730, volumeLot: 440, foreignNetBillionIdr: 120, bandarFlowIndex: 92, retailFomoScore: 63, phase: 'normalisasi', eventNote: 'Tren naik kembali sehat dan selaras dengan fundamental bank besar.' },
      { sessionIndex: 17, label: 'S17', open: 4730, high: 4820, low: 4700, close: 4790, volumeLot: 410, foreignNetBillionIdr: 110, bandarFlowIndex: 90, retailFomoScore: 66, phase: 'normalisasi', eventNote: 'Investor yang sabar masuk saat kliring rebalancing memperoleh margin pengaman lebar.' },
    ],
    checkpoints: [
      {
        id: 'cp-fx-1',
        sessionIndex: 5,
        title: 'Gelombang Awal VPIN Outflow Asing (-Rp775 M)',
        prompt:
          'Dana asing keluar lima hari berturut-turut dengan skor VPIN toksisitas arus menanjak dan harga turun ke Rp4.630. Bagaimana mengatur eksposur menuju pekan rebalancing?',
        signalHighlights: [
          'Foreign Net Sell kumulatif 5 sesi mencapai -Rp775 M',
          'Bandar lokal belum agresif menampung (Bandar Flow -2)',
          'Coba geser slider "Skala Arus Asing" ke 1,5x untuk uji sensitivitas tekanan Kyle Lambda',
        ],
        linkedTheoryId: 'theory-0861',
        options: [
          {
            id: 'opt-fx-1a',
            code: 'A',
            label: 'Simpan kas dominan (maksimal 15% posisi), tunggu jual paksa mendekati hari rebalancing',
            tacticalSummary: 'Menghindari arus jual satu arah sambil menyiapkan amunisi kas.',
            exposurePct: 15,
            outcome: 'optimal',
            biasLabel: 'Sabar Membaca Arus Toksik (VPIN)',
            debriefExplanation:
              'Saat arus jual institusi satu arah berlangsung (VPIN tinggi), menangkap di tengah jalan merugikan karena penyedia likuiditas mundur.',
            regulationOrMicroNote:
              'Memegang kas memberi daya beli unggul saat lonjakan transaksi kliring pre-closing nanti.',
            scores: { flowReading: 95, regulationCompliance: 92, behaviorDiscipline: 96 },
            theoryId: 'theory-0861',
          },
          {
            id: 'opt-fx-1b',
            code: 'B',
            label: 'Masuk penuh 90% di Rp4.630 karena saham bank bagus pasti langsung memantul',
            tacticalSummary: 'Mengabaikan tekanan pasokan asing teknis yang masih tersisa beberapa hari.',
            exposurePct: 90,
            outcome: 'risky',
            biasLabel: 'Timing Prematur Terhadap Arus Asing',
            debriefExplanation:
              'Meskipun fundamental kuat, mengabaikan mekanisme forced outflow sebelum tanggal efektif MSCI membuat portofolio menanggung penurunan lanjutan ke Rp4.210.',
            regulationOrMicroNote: 'Dana pasif indeks wajib mengeksekusi jual terlepas dari valuasi.',
            scores: { flowReading: 38, regulationCompliance: 70, behaviorDiscipline: 45 },
            theoryId: 'theory-1591',
          },
          {
            id: 'opt-fx-1c',
            code: 'C',
            label: 'Tahan 35% dan jadwalkan pembelian cicilan bertahap hanya jika jatuh di bawah Rp4.350',
            tacticalSummary: 'Rencana bertahap dengan cadangan kas 65%.',
            exposurePct: 35,
            outcome: 'prudent',
            biasLabel: 'Alokasi Bertahap Terukur',
            debriefExplanation:
              'Masih menjaga kas mayoritas untuk menyerap di area lebih rendah menjelang hari efektif.',
            regulationOrMicroNote: 'Pada fraksi Rp10 (Rp2.000–Rp5.000), jarak bid-ask tetap efisien.',
            scores: { flowReading: 76, regulationCompliance: 86, behaviorDiscipline: 82 },
            theoryId: 'theory-0861',
          },
          {
            id: 'opt-fx-1d',
            code: 'D',
            label: 'Panik jual seluruh portofolio jangka panjang dan bersumpah menjauhi pasar saham',
            tacticalSummary: 'Menyerah total pada ketakutan jangka pendek.',
            exposurePct: 0,
            outcome: 'trap',
            biasLabel: 'Myopic Loss Aversion',
            debriefExplanation:
              'Keluar dari risiko itu baik, tetapi kehilangan kesiapan untuk masuk kembali saat distorsi teknis berakhir membuat peluang pemulihan terlewat.',
            regulationOrMicroNote: 'Membedakan arus teknis rebalancing dari krisis fundamental sangat penting.',
            scores: { flowReading: 42, regulationCompliance: 78, behaviorDiscipline: 35 },
            theoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'cp-fx-2',
        sessionIndex: 11,
        title: 'Kliring Pre-Closing MSCI 15:50 WIB di Rp4.210',
        prompt:
          'Volume meledak 3,5× normal dengan Foreign Net Sell -Rp420 M tepat di pre-closing efektif rebalancing, tetapi Bandar Flow lokal melonjak ke +76 menyerap seluruh pasokan. Apa aksi Anda?',
        signalHighlights: [
          'Jual paksa dana pasif (Forced Flow) berakhir tepat di sesi penutupan hari ini',
          'Penyerapan lokal melonjak drastis (Bandar Flow +76)',
          'Ritel berada di titik ketakutan maksimal (Skor FOMO 14/100)',
        ],
        linkedTheoryId: 'theory-1591',
        options: [
          {
            id: 'opt-fx-2a',
            code: 'A',
            label: 'Eksekusi akumulasi besar (75% porsi) di sesi penutupan / pembukaan esoknya',
            tacticalSummary: 'Menangkap dislokasi harga teknis tepat saat pasokan dana pasif selesai.',
            exposurePct: 75,
            outcome: 'optimal',
            biasLabel: 'Keberanian Kontrarian Berbasis Bukti',
            debriefExplanation:
              'Ketika jual paksa rebalancing indeks selesai dan langsung diserap antrean beli lokal di pre-closing, tekanan teknis hilang seketika pada hari berikutnya.',
            regulationOrMicroNote:
              'Sesi Pre-Closing Call Auction 15:50 WIB di BEI menjadi titik temu likuiditas terbesar untuk eksekusi rebalancing indeks global.',
            scores: { flowReading: 98, regulationCompliance: 96, behaviorDiscipline: 97 },
            theoryId: 'theory-1591',
          },
          {
            id: 'opt-fx-2b',
            code: 'B',
            label: 'Ikut panik cut-loss di Rp4.210 karena takut volume merah raksasa',
            tacticalSummary: 'Menjual tepat di titik kapitulasi saat institusi justru menampung.',
            exposurePct: 0,
            outcome: 'trap',
            biasLabel: 'Panic Herding di Dasar Teknis',
            debriefExplanation:
              'Volume merah besar saat pre-closing rebalancing adalah jual paksa mekanis, bukan tanda kehancuran bisnis emiten.',
            regulationOrMicroNote: 'Call auction mencocokkan volume besar pada satu harga kliring.',
            scores: { flowReading: 20, regulationCompliance: 55, behaviorDiscipline: 22 },
            theoryId: 'theory-0891',
          },
          {
            id: 'opt-fx-2c',
            code: 'C',
            label: 'Masuk bertahap moderat (40% porsi) menunggu konfirmasi net buy asing esok hari',
            tacticalSummary: 'Cukup bijak mengambil bagian di harga murah sambil menunggu konfirmasi.',
            exposurePct: 40,
            outcome: 'prudent',
            biasLabel: 'Keseimbangan Konfirmasi & Harga',
            debriefExplanation:
              'Memberi eksposur sehat di area Rp4.210 sambil menyisakan ruang konfirmasi untuk sesi ke-12.',
            regulationOrMicroNote: 'Manajemen ukuran posisi menjaga kenyamanan psikologis.',
            scores: { flowReading: 84, regulationCompliance: 90, behaviorDiscipline: 88 },
            theoryId: 'theory-0891',
          },
          {
            id: 'opt-fx-2d',
            code: 'D',
            label: 'Tunda seluruh pembelian sampai harga kembali di atas Rp4.600',
            tacticalSummary: 'Melewatkan diskon dislokasi pre-closing karena terlalu takut.',
            exposurePct: 10,
            outcome: 'risky',
            biasLabel: 'Status Quo & Fear Paralysis',
            debriefExplanation:
              'Menunggu hingga harga kembali naik hampir 10% menghilangkan sebagian besar keunggulan harga dari fenomena rebalancing.',
            regulationOrMicroNote: 'Evaluasi serapan pre-closing membedakan tekanan teknis vs fundamental.',
            scores: { flowReading: 48, regulationCompliance: 82, behaviorDiscipline: 52 },
            theoryId: 'theory-1591',
          },
        ],
      },
      {
        id: 'cp-fx-3',
        sessionIndex: 15,
        title: 'Pemulihan Arus Asing & Pengelolaan Tren di Rp4.650',
        prompt:
          'Harga telah pulih ke Rp4.650 (+10,4% dari titik kliring) disertai Foreign Net Buy 4 sesi berturut-turut. Bagaimana strategi lanjutan Anda?',
        signalHighlights: [
          'Foreign Net Buy berbalik masuk +Rp535 M dalam 4 sesi terakhir',
          'Bandar Flow berada di +91 tanpa tanda distribusi ekstrem',
          'Skor FOMO ritel masih moderat (59/100)',
        ],
        linkedTheoryId: 'theory-0871',
        options: [
          {
            id: 'opt-fx-3a',
            code: 'A',
            label: 'Pertahankan eksposur inti 70% dengan trailing stop dinamis di bawah Rp4.440',
            tacticalSummary: 'Membiarkan posisi pemenang tumbuh selama arus asing tetap mendukung.',
            exposurePct: 70,
            outcome: 'optimal',
            biasLabel: 'Bebas Disposition Effect',
            debriefExplanation:
              'Berlawanan dengan Disposition Effect yang terburu-buru menjual pemenang, membiarkan tren sehat berjalan memaksimalkan compounding portofolio.',
            regulationOrMicroNote: 'Likuiditas tebal di atas fraksi Rp10 memudahkan eksekusi kapan saja.',
            scores: { flowReading: 94, regulationCompliance: 92, behaviorDiscipline: 95 },
            theoryId: 'theory-0411',
          },
          {
            id: 'opt-fx-3b',
            code: 'B',
            label: 'Jual habis seluruh posisi (0%) hanya karena ingin cepat merasa aman untung sedikit',
            tacticalSummary: 'Memutus tren pemulihan terlalu dini saat arus baru berbalik positif.',
            exposurePct: 0,
            outcome: 'risky',
            biasLabel: 'Disposition Effect',
            debriefExplanation:
              'Mengamankan untung itu bagus, tetapi keluar total justru saat asing baru mulai kembali masuk membatasi potensi imbal hasil.',
            regulationOrMicroNote: 'Pantau aliran dana berkelanjutan sebelum mengakhiri posisi.',
            scores: { flowReading: 52, regulationCompliance: 85, behaviorDiscipline: 48 },
            theoryId: 'theory-0411',
          },
          {
            id: 'opt-fx-3c',
            code: 'C',
            label: 'Pangkas tipis ke 50% untuk amankan modal awal & biarkan profit berjalan',
            tacticalSummary: 'Pendekatan berimbang menjaga ketenangan psikologis.',
            exposurePct: 50,
            outcome: 'prudent',
            biasLabel: 'Keseimbangan Risiko & Tren',
            debriefExplanation:
              'Tetap menikmati pemulihan ke Rp4.790 dengan risiko eksposur lebih ringan.',
            regulationOrMicroNote: 'Penyesuaian porsi bertahap mengurangi volatilitas ekuitas.',
            scores: { flowReading: 85, regulationCompliance: 90, behaviorDiscipline: 88 },
            theoryId: 'theory-0871',
          },
          {
            id: 'opt-fx-3d',
            code: 'D',
            label: 'Tambah leverage hingga 100% di area Rp4.650 agar cepat ke Rp5.000',
            tacticalSummary: 'Menaikkan eksposur penuh setelah sebagian pantulan sudah terjadi.',
            exposurePct: 100,
            outcome: 'trap',
            biasLabel: 'Overconfidence Pasca-Menang',
            debriefExplanation:
              'Menumpuk leverage setelah harga naik +10% dari dasar meningkatkan risiko jika terjadi konsolidasi pendek.',
            regulationOrMicroNote: 'Jaga disiplin batas leverage dan margin RDN.',
            scores: { flowReading: 44, regulationCompliance: 58, behaviorDiscipline: 36 },
            theoryId: 'theory-0951',
          },
        ],
      },
    ],
  },
];

export function getPhenomenonScenarioById(scenarioId: string | null | undefined): MarketPhenomenonScenario {
  return (
    PHENOMENON_LAB_SCENARIOS.find((s) => s.id === scenarioId) ?? PHENOMENON_LAB_SCENARIOS[0]
  );
}

/**
 * Pure simulation engine: applies interactive regulatory/behavioral sandbox parameters
 * (ARA/ARB regime, FCA Call Auction toggle, foreign flow multiplier, retail FOMO intensity)
 * to transform the scenario's baseline tape into live price limits, clipped bars, and liquidity alerts.
 */
export function computeDynamicTimelineSeries(
  scenario: MarketPhenomenonScenario,
  params: PhenomenonSandboxParams
): SimulatedSessionPoint[] {
  const result: SimulatedSessionPoint[] = [];
  const fomoShift = params.retailFomoIntensity === 'high' ? 10 : params.retailFomoIntensity === 'low' ? -10 : 0;

  let prevAdjClose = scenario.sessions[0]?.open ?? 100;
  let foreignCum = 0;

  for (let i = 0; i < scenario.sessions.length; i += 1) {
    const raw = scenario.sessions[i];
    const baseOpen = i === 0 ? raw.open : prevAdjClose;

    const foreignDeltaFactor = (params.foreignFlowMultiplier - 1) * (raw.foreignNetBillionIdr / 400);
    const fomoBounceFactor =
      raw.phase === 'euforia_ara' && params.retailFomoIntensity === 'high' ? 0.02 : 0;

    const rawReturn = raw.open > 0 ? (raw.close - raw.open) / raw.open : 0;
    const rawHighSpread = raw.open > 0 ? (raw.high - raw.open) / raw.open : 0;
    const rawLowSpread = raw.open > 0 ? (raw.low - raw.open) / raw.open : 0;

    const adjustedReturn = rawReturn + foreignDeltaFactor * 0.35 + fomoBounceFactor;
    const { araLimit, arbLimit } = computeIdxAraArbLimits(baseOpen, params);
    const tickSize = computeIdxTickSize(baseOpen);

    const unclampedClose = roundToIdxTick(baseOpen * (1 + adjustedReturn));
    const close = Math.max(arbLimit, Math.min(araLimit, unclampedClose));

    const unclampedHigh = roundToIdxTick(
      Math.max(baseOpen, close, baseOpen * (1 + Math.max(0, rawHighSpread + foreignDeltaFactor * 0.2)))
    );
    const unclampedLow = roundToIdxTick(
      Math.min(baseOpen, close, baseOpen * (1 + Math.min(0, rawLowSpread + foreignDeltaFactor * 0.2)))
    );

    const high = Math.min(araLimit, Math.max(baseOpen, close, unclampedHigh));
    const low = Math.max(arbLimit, Math.min(baseOpen, close, unclampedLow));

    const foreignNetAdj = Math.round(raw.foreignNetBillionIdr * params.foreignFlowMultiplier);
    foreignCum += foreignNetAdj;

    const bandarAdj = Math.max(
      -100,
      Math.min(
        100,
        Math.round(raw.bandarFlowIndex + (params.foreignFlowMultiplier - 1) * (raw.foreignNetBillionIdr > 0 ? 8 : -8))
      )
    );
    const retailFomoAdj = Math.max(5, Math.min(100, raw.retailFomoScore + fomoShift));

    const hitAra = close >= araLimit || high >= araLimit;
    const hitArb = close <= arbLimit || low <= arbLimit;

    const liquidityLockRisk: 'rendah' | 'sedang' | 'tinggi' =
      params.fcaEnabled || hitArb || (params.araArbRegime === 'asymmetrical' && rawReturn < -0.05)
        ? 'tinggi'
        : hitAra || raw.volumeLot < 100
          ? 'sedang'
          : 'rendah';

    result.push({
      ...raw,
      open: baseOpen,
      high,
      low,
      close,
      volumeLot: params.fcaEnabled ? Math.max(15, Math.round(raw.volumeLot * 0.58)) : raw.volumeLot,
      araLimit,
      arbLimit,
      tickSize,
      bandarAdj,
      foreignNetAdj,
      foreignCumBillionIdr: foreignCum,
      retailFomoAdj,
      hitAra,
      hitArb,
      liquidityLockRisk,
    });

    prevAdjClose = close;
  }

  return result;
}

export function computePhenomenonRunSummary(
  scenario: MarketPhenomenonScenario,
  params: PhenomenonSandboxParams,
  decisionsByCheckpointId: Record<string, string>,
  upToSessionIndex?: number
): PhenomenonRunSummary {
  const simulatedSessions = computeDynamicTimelineSeries(scenario, params);
  const maxIdx = Math.min(
    simulatedSessions.length,
    Math.max(1, upToSessionIndex ?? simulatedSessions.length)
  );

  const initialCap = scenario.initialCapitalIdr;
  const userEquitySeries: number[] = [];
  const optimalEquitySeries: number[] = [];
  const cashBenchmarkSeries: number[] = [];

  let userEq = initialCap;
  let optEq = initialCap;
  let cashEq = initialCap;
  let peakUserEq = initialCap;
  let maxDdPct = 0;

  let userExposure = 0.2; // default light starter observation exposure before CP1
  let optExposure = 0.2;

  const checkpointBySession = new Map<number, PhenomenonCheckpoint>();
  for (const cp of scenario.checkpoints) {
    checkpointBySession.set(cp.sessionIndex, cp);
  }

  for (let i = 0; i < maxIdx; i += 1) {
    const s = simulatedSessions[i];
    const dailyRet = s.open > 0 ? (s.close - s.open) / s.open : 0;

    // Apply existing exposure for this session
    userEq = Math.round(userEq * (1 + userExposure * dailyRet));
    optEq = Math.round(optEq * (1 + optExposure * dailyRet));
    // Money market / RDN cash earns ~4.5% annualized -> ~0.018% per session
    cashEq = Math.round(cashEq * 1.00018);

    userEquitySeries.push(userEq);
    optimalEquitySeries.push(optEq);
    cashBenchmarkSeries.push(cashEq);

    if (userEq > peakUserEq) peakUserEq = userEq;
    const dd = peakUserEq > 0 ? ((peakUserEq - userEq) / peakUserEq) * 100 : 0;
    if (dd > maxDdPct) maxDdPct = dd;

    const cp = checkpointBySession.get(s.sessionIndex);
    if (cp) {
      const optimalOpt =
        cp.options.find((o) => o.outcome === 'optimal') ?? cp.options[0];
      optExposure = optimalOpt.exposurePct / 100;

      const selectedOptId = decisionsByCheckpointId[cp.id];
      const selectedOpt = cp.options.find((o) => o.id === selectedOptId);
      if (selectedOpt) {
        userExposure = selectedOpt.exposurePct / 100;
      }
    }
  }

  let flowSum = 0;
  let regSum = 0;
  let behSum = 0;
  let answeredCount = 0;

  for (const cp of scenario.checkpoints) {
    const optId = decisionsByCheckpointId[cp.id];
    const chosen = cp.options.find((o) => o.id === optId);
    if (chosen) {
      answeredCount += 1;
      flowSum += chosen.scores.flowReading;
      regSum += chosen.scores.regulationCompliance;
      behSum += chosen.scores.behaviorDiscipline;
    }
  }

  const flowReading = answeredCount > 0 ? Math.round(flowSum / answeredCount) : 0;
  const regulationCompliance = answeredCount > 0 ? Math.round(regSum / answeredCount) : 0;
  const behaviorDiscipline = answeredCount > 0 ? Math.round(behSum / answeredCount) : 0;
  const composite =
    answeredCount > 0
      ? Math.round((flowReading + regulationCompliance + behaviorDiscipline) / 3)
      : 0;

  const finalUserEquityIdr = userEquitySeries[userEquitySeries.length - 1] ?? initialCap;
  const finalOptimalEquityIdr = optimalEquitySeries[optimalEquitySeries.length - 1] ?? initialCap;

  return {
    simulatedSessions,
    userEquitySeries,
    optimalEquitySeries,
    cashBenchmarkSeries,
    finalUserEquityIdr,
    finalOptimalEquityIdr,
    userReturnPct: Number((((finalUserEquityIdr - initialCap) / initialCap) * 100).toFixed(2)),
    optimalReturnPct: Number((((finalOptimalEquityIdr - initialCap) / initialCap) * 100).toFixed(2)),
    maxDrawdownPct: Number(maxDdPct.toFixed(2)),
    answeredCount,
    totalCheckpoints: scenario.checkpoints.length,
    isCompleted: answeredCount >= scenario.checkpoints.length,
    scores: {
      flowReading,
      regulationCompliance,
      behaviorDiscipline,
      composite,
    },
  };
}

export function createDefaultExperimentState(
  scenario: MarketPhenomenonScenario
): ScenarioExperimentState {
  return {
    scenarioId: scenario.id,
    playheadIndex: 1,
    decisionsByCheckpointId: {},
    sandboxParams: { ...scenario.defaultParams },
    reflectionNote: '',
    updatedAtIso: new Date().toISOString(),
  };
}

export function createDefaultPhenomenonLabState(): PhenomenonLabLocalState {
  const first = PHENOMENON_LAB_SCENARIOS[0];
  return {
    activeScenarioId: first.id,
    experiments: Object.fromEntries(
      PHENOMENON_LAB_SCENARIOS.map((s) => [s.id, createDefaultExperimentState(s)])
    ),
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadPhenomenonLabState(): PhenomenonLabLocalState {
  const fallback = createDefaultPhenomenonLabState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PhenomenonLabLocalState>;
    const activeScenarioId = getPhenomenonScenarioById(parsed.activeScenarioId).id;
    const mergedExperiments: Record<string, ScenarioExperimentState> = { ...fallback.experiments };

    for (const s of PHENOMENON_LAB_SCENARIOS) {
      const saved = parsed.experiments?.[s.id];
      if (saved && typeof saved === 'object') {
        const clampedIdx = Math.max(
          1,
          Math.min(s.sessions.length, Number(saved.playheadIndex) || 1)
        );
        mergedExperiments[s.id] = {
          scenarioId: s.id,
          playheadIndex: clampedIdx,
          decisionsByCheckpointId:
            saved.decisionsByCheckpointId && typeof saved.decisionsByCheckpointId === 'object'
              ? { ...saved.decisionsByCheckpointId }
              : {},
          sandboxParams: {
            araArbRegime:
              saved.sandboxParams?.araArbRegime === 'asymmetrical' ||
              saved.sandboxParams?.araArbRegime === 'wide' ||
              saved.sandboxParams?.araArbRegime === 'symmetrical'
                ? saved.sandboxParams.araArbRegime
                : s.defaultParams.araArbRegime,
            fcaEnabled:
              typeof saved.sandboxParams?.fcaEnabled === 'boolean'
                ? saved.sandboxParams.fcaEnabled
                : s.defaultParams.fcaEnabled,
            foreignFlowMultiplier:
              saved.sandboxParams?.foreignFlowMultiplier === 0.5 ||
              saved.sandboxParams?.foreignFlowMultiplier === 1 ||
              saved.sandboxParams?.foreignFlowMultiplier === 1.5
                ? saved.sandboxParams.foreignFlowMultiplier
                : s.defaultParams.foreignFlowMultiplier,
            retailFomoIntensity:
              saved.sandboxParams?.retailFomoIntensity === 'low' ||
              saved.sandboxParams?.retailFomoIntensity === 'normal' ||
              saved.sandboxParams?.retailFomoIntensity === 'high'
                ? saved.sandboxParams.retailFomoIntensity
                : s.defaultParams.retailFomoIntensity,
          },
          reflectionNote: typeof saved.reflectionNote === 'string' ? saved.reflectionNote : '',
          updatedAtIso:
            typeof saved.updatedAtIso === 'string' ? saved.updatedAtIso : new Date().toISOString(),
        };
      }
    }

    return {
      activeScenarioId,
      experiments: mergedExperiments,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString(),
    };
  } catch {
    return fallback;
  }
}

export function savePhenomenonLabState(state: PhenomenonLabLocalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordPhenomenonDecision(
  state: PhenomenonLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): PhenomenonLabLocalState {
  const scenario = getPhenomenonScenarioById(scenarioId);
  const current = state.experiments[scenario.id] ?? createDefaultExperimentState(scenario);
  const now = new Date().toISOString();
  const next: PhenomenonLabLocalState = {
    ...state,
    activeScenarioId: scenario.id,
    experiments: {
      ...state.experiments,
      [scenario.id]: {
        ...current,
        decisionsByCheckpointId: {
          ...current.decisionsByCheckpointId,
          [checkpointId]: optionId,
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePhenomenonLabState(next);
  return next;
}

export function updatePhenomenonSandboxParams(
  state: PhenomenonLabLocalState,
  scenarioId: string,
  patch: Partial<PhenomenonSandboxParams>
): PhenomenonLabLocalState {
  const scenario = getPhenomenonScenarioById(scenarioId);
  const current = state.experiments[scenario.id] ?? createDefaultExperimentState(scenario);
  const now = new Date().toISOString();
  const next: PhenomenonLabLocalState = {
    ...state,
    experiments: {
      ...state.experiments,
      [scenario.id]: {
        ...current,
        sandboxParams: {
          ...current.sandboxParams,
          ...patch,
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePhenomenonLabState(next);
  return next;
}

export function updatePhenomenonReflection(
  state: PhenomenonLabLocalState,
  scenarioId: string,
  reflectionNote: string
): PhenomenonLabLocalState {
  const scenario = getPhenomenonScenarioById(scenarioId);
  const current = state.experiments[scenario.id] ?? createDefaultExperimentState(scenario);
  const now = new Date().toISOString();
  const next: PhenomenonLabLocalState = {
    ...state,
    experiments: {
      ...state.experiments,
      [scenario.id]: {
        ...current,
        reflectionNote,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePhenomenonLabState(next);
  return next;
}

export function resetPhenomenonScenario(
  state: PhenomenonLabLocalState,
  scenarioId: string
): PhenomenonLabLocalState {
  const scenario = getPhenomenonScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: PhenomenonLabLocalState = {
    ...state,
    experiments: {
      ...state.experiments,
      [scenario.id]: createDefaultExperimentState(scenario),
    },
    updatedAtIso: now,
  };
  savePhenomenonLabState(next);
  return next;
}
