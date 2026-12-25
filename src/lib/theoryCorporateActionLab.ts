export type CorporateActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type LiquidityVerdict = 'efisien' | 'tergerus_biaya' | 'jebakan_likuiditas';

export interface CorporateActionLiquidityParams {
  orderShareOfAdvPct: number; // 1 to 35 (%) of daily volume
  spreadPct: number; // 0.2 to 6.0 (%) bid-ask spread
}

export interface CorporateActionDayPoint {
  dayIndex: number; // 0..13
  label: string; // H-5..H+8
  marketPrice: number;
  theoreticalPrice: number;
  relativeVolume: number; // 1.0 = normal ADV
  effectiveSpreadPct: number;
  eventNote: string;
}

export interface CorporateActionCheckpointOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  executionStyle: 'limit_patient' | 'partial_hedge' | 'passive_hold' | 'market_chase';
  outcome: CorporateActionOutcome;
  baseReturnDeltaPct: number;
  slippageMultiplier: number; // multiplies market impact cost
  disciplinePoints: number; // 0..100
  whyOutcomeOccurs: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface CorporateActionCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  dayIndex: number; // index into days array
  stageTitle: string;
  prompt: string;
  trapHint: string;
  options: CorporateActionCheckpointOption[]; // length 4
}

export interface CorporateActionScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  issuerContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  headlineIllusion: string;
  marketMechanicsReality: string;
  whySummary: string;
  actionSummary: string;
  formulaNote: string;
  defaultParams: CorporateActionLiquidityParams;
  relatedTheoryIds: string[];
  days: CorporateActionDayPoint[]; // length 14 (H-5..H+8)
  checkpoints: CorporateActionCheckpoint[]; // length 3 (K1..K3)
}

export interface CorporateActionCheckpointEval {
  checkpointId: string;
  code: 'K1' | 'K2' | 'K3';
  selectedOption: CorporateActionCheckpointOption | null;
  optimalOption: CorporateActionCheckpointOption;
  trapOption: CorporateActionCheckpointOption;
  netReturnDeltaPct: number;
  slippageCostPct: number;
}

export interface CorporateActionRunSummary {
  liquidityVerdict: LiquidityVerdict;
  baseMarketOrderSlippagePct: number;
  limitOrderSlippagePct: number;
  checkpointEvals: CorporateActionCheckpointEval[];
  completedCount: number;
  isCompleted: boolean;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  playerTotalSlippagePct: number;
  disciplineScore: number; // 0..100
  equitySeries: Array<{ label: string; playerEquity: number; optimalEquity: number; trapEquity: number }>;
}

export interface CorporateActionCaseProgress {
  scenarioId: string;
  playheadIndex: number; // 0..13
  decisionsByCheckpointId: Record<string, string>;
  params: CorporateActionLiquidityParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface CorporateActionLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, CorporateActionCaseProgress>;
  updatedAtIso: string;
}

export const CORPORATE_ACTION_STORAGE_KEY = 'wealthrio.theory-hub.corporate-action-lab.v1';
const MAX_REFLECTION_CHARS = 400;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Simplified Kyle Lambda + Half-Spread execution cost model (round-trip % estimate).
 */
export function computeOrderSlippagePct(
  orderShareOfAdvPct: number,
  spreadPct: number,
  multiplier = 1.0
): number {
  const safeShare = clamp(orderShareOfAdvPct, 1, 35);
  const safeSpread = clamp(spreadPct, 0.2, 6.0);
  const halfSpread = safeSpread * 0.5;
  const kyleImpact = 0.52 * Math.sqrt(safeShare / 10) * (1 + safeSpread * 0.35);
  const rawCost = (halfSpread + kyleImpact) * Math.max(0.15, multiplier);
  return round2(clamp(rawCost, 0.08, 18.0));
}

export const CORPORATE_ACTION_SCENARIOS: CorporateActionScenario[] = [
  {
    id: 'ca-rights-issue-dilutif',
    title: 'Jebakan Rights Issue (HMETD) Dilutif & Tekanan Teoretis',
    shortTitle: 'Rights Issue (HMETD)',
    categoryTag: 'Dilusi Saham · Harga Teoretis',
    issuerContext: 'Emiten Lapis Dua · Rasio 1:1 · Harga Tebus Diskon 40%',
    difficulty: 'MENENGAH',
    headlineIllusion: 'Harga tebus tampak "diskon 40%" dari harga pasar sehingga banyak ritel buru-buru membeli sebelum Cum-Date.',
    marketMechanicsReality: 'Harga teoretis langsung menyesuaikan ke bawah saat Ex-Date; tanpa kenaikan ROIC, laba per saham tergerus permanen.',
    whySummary:
      'HMETD bukan hadiah diskon. Jika dana hasil rights issue dipakai menutup utang lama atau proyek berimbal hasil rendah, jumlah saham berlipat ganda sementara laba tetap sehingga nilai intrinsik per saham turun tajam.',
    actionSummary:
      'Hitung harga teoretis HMETD terlebih dahulu, periksa tujuan dana dan siapa pembeli siaga, lalu eksekusi dengan limit order bertahap.',
    formulaNote: 'Harga Teoretis = (N_lama × P_cum + N_baru × P_tebus) / (N_lama + N_baru)',
    defaultParams: {
      orderShareOfAdvPct: 12,
      spreadPct: 2.2,
    },
    relatedTheoryIds: [
      'theory-1541', // Harga Teoretis Right Issue (HMETD)
      'theory-3361', // Hak Memesan Efek & Perlindungan Dilusi
      'theory-0801', // Model Kyle Lambda
      'theory-0421', // Heuristik & Anchoring Bias
      'theory-1451', // Limit vs Market Order Trade-Off
    ],
    days: [
      { dayIndex: 0, label: 'H-5', marketPrice: 1000, theoreticalPrice: 800, relativeVolume: 1.1, effectiveSpreadPct: 1.8, eventNote: 'Kabar awal rights issue rasio 1:1 di harga tebus Rp600.' },
      { dayIndex: 1, label: 'H-4', marketPrice: 1040, theoreticalPrice: 820, relativeVolume: 1.8, effectiveSpreadPct: 2.0, eventNote: 'Ritel tertarik narasi "diskon tebus Rp600".' },
      { dayIndex: 2, label: 'H-3', marketPrice: 1080, theoreticalPrice: 840, relativeVolume: 2.4, effectiveSpreadPct: 2.2, eventNote: 'Titik kritis K1: Euforia pra-Cum memuncak.' },
      { dayIndex: 3, label: 'H-2', marketPrice: 1050, theoreticalPrice: 825, relativeVolume: 2.1, effectiveSpreadPct: 2.3, eventNote: 'Pelaku besar mulai melepas sebagian saham di atas harga wajar.' },
      { dayIndex: 4, label: 'H-1', marketPrice: 1000, theoreticalPrice: 800, relativeVolume: 2.8, effectiveSpreadPct: 2.5, eventNote: 'Cum-Date: hari terakhir berhak atas HMETD.' },
      { dayIndex: 5, label: 'H0', marketPrice: 800, theoreticalPrice: 800, relativeVolume: 3.1, effectiveSpreadPct: 2.9, eventNote: 'Titik kritis K2 (Ex-Date): harga langsung terkoreksi ke harga teoretis Rp800.' },
      { dayIndex: 6, label: 'H+1', marketPrice: 760, theoreticalPrice: 775, relativeVolume: 2.2, effectiveSpreadPct: 2.8, eventNote: 'Investor yang enggan tebus menjual hak & saham induk.' },
      { dayIndex: 7, label: 'H+2', marketPrice: 735, theoreticalPrice: 760, relativeVolume: 1.7, effectiveSpreadPct: 2.7, eventNote: 'Tekanan dilusi mulai terasa pada antrean beli yang menipis.' },
      { dayIndex: 8, label: 'H+3', marketPrice: 720, theoreticalPrice: 750, relativeVolume: 1.3, effectiveSpreadPct: 2.9, eventNote: 'Likuiditas harian menyusut pasca perdagangan HMETD.' },
      { dayIndex: 9, label: 'H+4', marketPrice: 705, theoreticalPrice: 745, relativeVolume: 1.1, effectiveSpreadPct: 3.1, eventNote: 'Titik kritis K3: strategi keluar atau rebalancing di buku order tipis.' },
      { dayIndex: 10, label: 'H+5', marketPrice: 690, theoreticalPrice: 740, relativeVolume: 1.0, effectiveSpreadPct: 3.0, eventNote: 'Pasar menunggu bukti penggunaan dana kas baru.' },
      { dayIndex: 11, label: 'H+6', marketPrice: 685, theoreticalPrice: 740, relativeVolume: 0.9, effectiveSpreadPct: 2.8, eventNote: 'Harga tertahan jauh di bawah patokan pra-Cum Rp1.080.' },
      { dayIndex: 12, label: 'H+7', marketPrice: 695, theoreticalPrice: 745, relativeVolume: 0.9, effectiveSpreadPct: 2.6, eventNote: 'Rentang beli-jual tetap lebar untuk order besar.' },
      { dayIndex: 13, label: 'H+8', marketPrice: 680, theoreticalPrice: 740, relativeVolume: 0.8, effectiveSpreadPct: 2.7, eventNote: 'Evaluasi akhir dampak dilusi & biaya eksekusi.' },
    ],
    checkpoints: [
      {
        id: 'ca1-k1',
        code: 'K1',
        dayIndex: 2,
        stageTitle: 'H-3 · Euforia Pra-Cum Date',
        prompt: 'Harga naik ke Rp1.080 karena rumor "diskon tebus Rp600". Prospektus menunjukkan 80% dana hanya untuk menutup utang kerja. Apa keputusan Anda?',
        trapHint: 'Waspadai ilusi angka tebus murah dibanding harga pasar sebelum menghitung dilusi EPS.',
        options: [
          {
            id: 'ca1-k1-a',
            code: 'A',
            label: 'Tahan diri / jual sebagian dengan limit order di atas harga teoretis',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 6.5,
            slippageMultiplier: 0.4,
            disciplinePoints: 98,
            whyOutcomeOccurs: 'Menjual euforia pra-Cum menggunakan limit order mengunci keuntungan sebelum penyesuaian harga teoretis H0.',
            playbookRule: 'Jangan mengejar reli pra-Cum jika dana HMETD tidak menghasilkan ekspansi arus kas nyata.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'ca1-k1-b',
            code: 'B',
            label: 'Ambil posisi kecil terukur saja sambil menunggu harga Ex-Date',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.5,
            slippageMultiplier: 0.55,
            disciplinePoints: 82,
            whyOutcomeOccurs: 'Menahan eksposur minimal menjaga modal dari pukulan penuh saat dilusi terjadi.',
            playbookRule: 'Selalu hitung ukuran posisi berdasarkan risiko dilusi, bukan diskon nominal tebus.',
            linkedTheoryId: 'theory-3361',
          },
          {
            id: 'ca1-k1-c',
            code: 'C',
            label: 'Tahan penuh tanpa rencana sambil berharap "balik ke Rp1.080 setelah ex-date"',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -4.2,
            slippageMultiplier: 0.25,
            disciplinePoints: 48,
            whyOutcomeOccurs: 'Anchoring pada harga pra-Cum membuat Anda menanggung koreksi mekanis dan erosi valuasi.',
            playbookRule: 'Harga lama pra-Cum tidak lagi sebanding secara per-saham setelah saham baru diterbitkan.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'ca1-k1-d',
            code: 'D',
            label: 'Beli agresif dengan market order agar kebagian seluruh hak HMETD',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -8.6,
            slippageMultiplier: 1.25,
            disciplinePoints: 15,
            whyOutcomeOccurs: 'Membayar spread tinggi di puncak euforia menggandakan kerugian begitu harga terkoreksi ke harga teoretis.',
            playbookRule: 'Hindari market order saat saham ramai oleh FOMO aksi korporasi dilutif.',
            linkedTheoryId: 'theory-0801',
          },
        ],
      },
      {
        id: 'ca1-k2',
        code: 'K2',
        dayIndex: 5,
        stageTitle: 'H0 · Ex-Date & Penyesuaian Teoretis',
        prompt: 'Harga resmi terbuka di Rp800 (−20% dari Cum-Date Rp1.000). Anda masih memegang sebagian hak HMETD. Tindakan terbaik?',
        trapHint: 'Membandingkan tebus hak vs biaya peluang kas Anda selama periode penguncian modal.',
        options: [
          {
            id: 'ca1-k2-a',
            code: 'A',
            label: 'Jual HMETD bertahap / tidak menambah modal baru ke proyek ber-ROIC rendah',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 4.8,
            slippageMultiplier: 0.45,
            disciplinePoints: 96,
            whyOutcomeOccurs: 'Menghindari suntikan kas baru ke bisnis yang belum menciptakan nilai menyelamatkan modal dari penurunan lanjutan.',
            playbookRule: 'Tebus HMETD hanya jika dana dipakai untuk ekspansi produktif atau valuasi pasca-dilusi sangat murah.',
            linkedTheoryId: 'theory-3361',
          },
          {
            id: 'ca1-k2-b',
            code: 'B',
            label: 'Tebus sebagian kecil saja setelah memverifikasi komitmen standby buyer',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.2,
            slippageMultiplier: 0.55,
            disciplinePoints: 80,
            whyOutcomeOccurs: 'Mengurangi ukuran penebusan membatasi risiko terkunci pada saham yang masih tertekan suplai.',
            playbookRule: 'Cek identitas dan harga tebus standby buyer sebelum mengikat tambahan kas.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'ca1-k2-c',
            code: 'C',
            label: 'Biarkan hak HMETD kedaluwarsa tanpa dijual atau ditebus',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -5.4,
            slippageMultiplier: 0.15,
            disciplinePoints: 40,
            whyOutcomeOccurs: 'Hak yang hangus berarti menanggung 100% dilusi tanpa kompensasi nilai jual haknya.',
            playbookRule: 'Jika tidak ingin menebus, selalu jual hak HMETD di pasar selama periode perdagangan.',
            linkedTheoryId: 'theory-0431',
          },
          {
            id: 'ca1-k2-d',
            code: 'D',
            label: 'Setor seluruh kas cadangan untuk menebus 100% hak agar "persentase tidak terdilusi"',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -7.8,
            slippageMultiplier: 0.9,
            disciplinePoints: 18,
            whyOutcomeOccurs: 'Menambah eksposur penuh pada emiten yang sedang tertekan suplai hanya memperbesar kerugian rupiah Anda.',
            playbookRule: 'Jangan mengejar persentase kepemilikan semu dengan mengorbankan kualitas alokasi kas.',
            linkedTheoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'ca1-k3',
        code: 'K3',
        dayIndex: 9,
        stageTitle: 'H+4 · Eksekusi Keluar di Buku Order Tipis',
        prompt: 'Volume harian menyusut separuh dan selisih bid–ask melebar. Anda ingin menutup sisa posisi. Bagaimana cara eksekusinya?',
        trapHint: 'Urutan eksekusi menentukan berapa persen hasil tergerus oleh slippage.',
        options: [
          {
            id: 'ca1-k3-a',
            code: 'A',
            label: 'Pecah menjadi beberapa limit order bertahap di dekat midpoint selama beberapa sesi',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.2,
            slippageMultiplier: 0.35,
            disciplinePoints: 97,
            whyOutcomeOccurs: 'Memecah order dan memasang harga limit menekan biaya dampak pasar dan menghindari pemberian spread gratis.',
            playbookRule: 'Untuk posisi >5% volume harian, selalu pecah eksekusi memakai limit order.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ca1-k3-b',
            code: 'B',
            label: 'Tutup 50% lewat limit order hari ini dan sisanya pada saat volume pulih',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.4,
            slippageMultiplier: 0.5,
            disciplinePoints: 84,
            whyOutcomeOccurs: 'Menggabungkan pengurangan risiko cepat dan kesabaran menjaga slippage tetap terkendali.',
            playbookRule: 'Sesuaikan kecepatan keluar dengan kedalaman antrean beli yang tersedia.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'ca1-k3-c',
            code: 'C',
            label: 'Menunda keluar tanpa batas waktu karena enggan merealisasikan rugi kecil',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -3.5,
            slippageMultiplier: 0.3,
            disciplinePoints: 46,
            whyOutcomeOccurs: 'Menolak keputusan saat tesis gagal membuka risiko modal tertahan di saham tidak likuid.',
            playbookRule: 'Likuiditas buruk semakin mengunci modal ketika Anda benar-benar membutuhkannya.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'ca1-k3-d',
            code: 'D',
            label: 'Hajar kiri seluruh lot sekaligus dengan satu market order besar',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -4.2,
            slippageMultiplier: 1.45,
            disciplinePoints: 16,
            whyOutcomeOccurs: 'Menjual satu blok besar sekaligus menyapu beberapa fraksi harga ke bawah dan memakan biaya slippage sangat besar.',
            playbookRule: 'Hindari market order satu tembakan pada emiten berlikuiditas tipis.',
            linkedTheoryId: 'theory-0801',
          },
        ],
      },
    ],
  },
  {
    id: 'ca-dividend-trap-exdate',
    title: 'Dividend Trap & Koreksi Harga Seketika di Ex-Date',
    shortTitle: 'Dividend Trap',
    categoryTag: 'Ex-Date · Mental Accounting',
    issuerContext: 'Emiten Siklikal · Yield 12% dari Laba Puncak · Payout 95%',
    difficulty: 'PEMULA',
    headlineIllusion: 'Dividen tunai 12% terasa seperti "uang gratis" yang pasti menambah kekayaan dalam satu minggu.',
    marketMechanicsReality: 'Pada Ex-Date harga saham turun sebesar nilai dividen; jika laba siklus melandai, harga tak kunjung kembali menutup gap.',
    whySummary:
      'Dividen hanyalah pemindahan kas dari neraca perusahaan ke rekening pemegang saham. Ketika rasio pembagian terlalu tinggi di puncak siklus, investor terjebak kerugian harga yang jauh melampaui nilai dividen bersih setelah pajak.',
    actionSummary:
      'Evaluasi keberlanjutan arus kas bebas dan payout ratio sebelum mengejar yield tinggi; bandingkan opsi menjual sebelum Cum vs memegang jangka panjang.',
    formulaNote: 'Harga Ex-Date Teoretis ≈ Harga Cum-Date − Dividen per Saham',
    defaultParams: {
      orderShareOfAdvPct: 8,
      spreadPct: 1.4,
    },
    relatedTheoryIds: [
      'theory-1181', // Fenomena Ex-Date & Tax Clienteles
      'theory-1111', // Dividend Irrelevance MM
      'theory-1131', // Sustained Payout Ratio & Coverage
      'theory-1581', // Pajak Final Saham & Dividen RI
      'theory-0431', // Mental Accounting
    ],
    days: [
      { dayIndex: 0, label: 'H-5', marketPrice: 2000, theoreticalPrice: 2000, relativeVolume: 1.0, effectiveSpreadPct: 1.1, eventNote: 'Pengumuman dividen final Rp240/lembar (yield 12%).' },
      { dayIndex: 1, label: 'H-4', marketPrice: 2080, theoreticalPrice: 2000, relativeVolume: 1.9, effectiveSpreadPct: 1.2, eventNote: 'Pemburu dividen masuk mengejar yield dua digit.' },
      { dayIndex: 2, label: 'H-3', marketPrice: 2150, theoreticalPrice: 2000, relativeVolume: 2.5, effectiveSpreadPct: 1.4, eventNote: 'Titik kritis K1: harga sudah naik +7,5% mendahului ex-date.' },
      { dayIndex: 3, label: 'H-2', marketPrice: 2180, theoreticalPrice: 2000, relativeVolume: 2.3, effectiveSpreadPct: 1.4, eventNote: 'Optimisme puncak sebelum Cum-Date.' },
      { dayIndex: 4, label: 'H-1', marketPrice: 2200, theoreticalPrice: 2000, relativeVolume: 3.0, effectiveSpreadPct: 1.6, eventNote: 'Cum-Date: antrean beli sangat ramai menjelang tutup pasar.' },
      { dayIndex: 5, label: 'H0', marketPrice: 1920, theoreticalPrice: 1960, relativeVolume: 3.6, effectiveSpreadPct: 2.1, eventNote: 'Titik kritis K2 (Ex-Date): turun tajam melampaui nilai dividen Rp240.' },
      { dayIndex: 6, label: 'H+1', marketPrice: 1850, theoreticalPrice: 1920, relativeVolume: 2.7, effectiveSpreadPct: 2.2, eventNote: 'Investor jangka pendek ramai-ramai melepas posisi.' },
      { dayIndex: 7, label: 'H+2', marketPrice: 1810, theoreticalPrice: 1900, relativeVolume: 2.0, effectiveSpreadPct: 1.9, eventNote: 'Harga komoditas acuan melemah menekan prospek laba depan.' },
      { dayIndex: 8, label: 'H+3', marketPrice: 1790, theoreticalPrice: 1880, relativeVolume: 1.5, effectiveSpreadPct: 1.8, eventNote: 'Kerugian modal −18,6% sudah melampaui dividen bersih +10,8%.' },
      { dayIndex: 9, label: 'H+4', marketPrice: 1760, theoreticalPrice: 1860, relativeVolume: 1.2, effectiveSpreadPct: 1.7, eventNote: 'Titik kritis K3: evaluasi ulang tesis laba siklus.' },
      { dayIndex: 10, label: 'H+5', marketPrice: 1740, theoreticalPrice: 1850, relativeVolume: 1.0, effectiveSpreadPct: 1.6, eventNote: 'Analis memangkas proyeksi dividen tahun depan.' },
      { dayIndex: 11, label: 'H+6', marketPrice: 1730, theoreticalPrice: 1850, relativeVolume: 0.9, effectiveSpreadPct: 1.5, eventNote: 'Ritel baru menyadari "uang gratis" ternyata menggerus modal.' },
      { dayIndex: 12, label: 'H+7', marketPrice: 1745, theoreticalPrice: 1850, relativeVolume: 0.9, effectiveSpreadPct: 1.4, eventNote: 'Harga stabil rendah menunggu laporan kuartal berikutnya.' },
      { dayIndex: 13, label: 'H+8', marketPrice: 1720, theoreticalPrice: 1840, relativeVolume: 0.8, effectiveSpreadPct: 1.4, eventNote: 'Selisih bersih sangat timpang bagi pengejar dividen sesaat.' },
    ],
    checkpoints: [
      {
        id: 'ca2-k1',
        code: 'K1',
        dayIndex: 2,
        stageTitle: 'H-3 · Demam Pemburu Dividen',
        prompt: 'Harga sudah naik +7,5% sejak pengumuman dividen 12% yang berasal dari laba puncak siklus (payout 95%). Apa pilihan Anda?',
        trapHint: 'Total return = capital gain/loss + dividen bersih setelah pajak, bukan yield saja.',
        options: [
          {
            id: 'ca2-k1-a',
            code: 'A',
            label: 'Kunci profit pra-Cum dengan limit order (ambil gain tanpa menanggung gap ex-date)',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 6.8,
            slippageMultiplier: 0.4,
            disciplinePoints: 97,
            whyOutcomeOccurs: 'Menjual reli euforia sebelum Cum-Date menghindari penurunan ex-date dan bebas beban pajak dividen jika belum direinvestasi.',
            playbookRule: 'Pada saham siklikal payout tinggi, menjual reli pra-Cum sering mengalahkan menahan dividen.',
            linkedTheoryId: 'theory-1181',
          },
          {
            id: 'ca2-k1-b',
            code: 'B',
            label: 'Realokasi sebagian untuk mengamankan modal lalu evaluasi laba kuartal depan',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.4,
            slippageMultiplier: 0.5,
            disciplinePoints: 84,
            whyOutcomeOccurs: 'Mengurangi bobot membatasi dampak penurunan ex-date sambil tetap menguji tesis fundamental.',
            playbookRule: 'Uji apakah arus kas bebas mampu mempertahankan dividen sebelum mengejar yield.',
            linkedTheoryId: 'theory-1131',
          },
          {
            id: 'ca2-k1-c',
            code: 'C',
            label: 'Tahan penuh hanya karena "sayang kehilangan dividen 12%"',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -4.5,
            slippageMultiplier: 0.2,
            disciplinePoints: 45,
            whyOutcomeOccurs: 'Mental accounting memisahkan dividen dari harga saham, sehingga kerugian modal lebih besar luput dari perhatian.',
            playbookRule: 'Selalu hitung total return gabungan harga dan dividen bersih.',
            linkedTheoryId: 'theory-0431',
          },
          {
            id: 'ca2-k1-d',
            code: 'D',
            label: 'Kejar beli di pucuk dengan market order agar tercatat di daftar penerima dividen',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -8.2,
            slippageMultiplier: 1.2,
            disciplinePoints: 14,
            whyOutcomeOccurs: 'Membayar premi harga di atas wajar menjelang Cum-Date memperparah kerugian begitu gap ex-date terjadi.',
            playbookRule: 'Dividen tidak pernah menciptakan kekayaan instan pada hari Ex-Date.',
            linkedTheoryId: 'theory-1111',
          },
        ],
      },
      {
        id: 'ca2-k2',
        code: 'K2',
        dayIndex: 5,
        stageTitle: 'H0 · Kejutan Gap Ex-Date',
        prompt: 'Harga dibuka anjlok −12,7% melebihi nilai dividen dan antrean jual menumpuk. Apa respons paling rasional?',
        trapHint: 'Bedakan koreksi mekanis ex-date dengan pelemahan fundamental laba depan.',
        options: [
          {
            id: 'ca2-k2-a',
            code: 'A',
            label: 'Jangan panik jual di pembukaan; pasang limit keluar/rebalancing saat pantulan tenang',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.4,
            slippageMultiplier: 0.4,
            disciplinePoints: 95,
            whyOutcomeOccurs: 'Menghindari penjualan panik saat spread pembukaan paling lebar menghemat biaya eksekusi signifikan.',
            playbookRule: 'Abaikan 30 menit pertama kepanikan ex-date; evaluasi harga wajar setelah volume normal.',
            linkedTheoryId: 'theory-1471',
          },
          {
            id: 'ca2-k2-b',
            code: 'B',
            label: 'Kurangi risiko bertahap dan alihkan ke emiten dividen berkelanjutan (payout ≤60%)',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.6,
            slippageMultiplier: 0.55,
            disciplinePoints: 82,
            whyOutcomeOccurs: 'Berpindah ke emiten ber-payout sehat memulihkan compounding dividen yang lebih stabil.',
            playbookRule: 'Prioritaskan konsistensi arus kas daripada besaran yield satu tahun.',
            linkedTheoryId: 'theory-1131',
          },
          {
            id: 'ca2-k2-c',
            code: 'C',
            label: 'Menganggap dividen yang diterima sudah menutupi semuanya dan berhenti memantau risiko',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -3.8,
            slippageMultiplier: 0.2,
            disciplinePoints: 42,
            whyOutcomeOccurs: 'Pemangkasan laba siklikal tahun berikutnya terus menekan valuasi jauh di bawah nilai ex-date.',
            playbookRule: 'Laba puncak siklikal jarang menghasilkan yield yang sama dua tahun berturut-turut.',
            linkedTheoryId: 'theory-1581',
          },
          {
            id: 'ca2-k2-d',
            code: 'D',
            label: 'Panik jual seluruh posisi dengan market order di dasar pembukaan H0',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -6.1,
            slippageMultiplier: 1.35,
            disciplinePoints: 18,
            whyOutcomeOccurs: 'Menjual panik tepat ketika spread melebar mengunci kerugian terburuk sekaligus terkena slippage maksimal.',
            playbookRule: 'Keputusan tergesa-gesa di menit pertama ex-date hampir selalu merugikan investor ritel.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'ca2-k3',
        code: 'K3',
        dayIndex: 9,
        stageTitle: 'H+4 · Tinjauan Tesis & Biaya Pajak',
        prompt: 'Proyeksi dividen tahun depan dipangkas separuh. Bagaimana Anda menata ulang posisi?',
        trapHint: 'Cek apakah dividen tunai yang diterima memenuhi syarat bebas pajak atau terkena potongan final.',
        options: [
          {
            id: 'ca2-k3-a',
            code: 'A',
            label: 'Tutup sisa posisi dengan disiplin limit order & reinvestasi terencana ke aset berkualitas',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.1,
            slippageMultiplier: 0.35,
            disciplinePoints: 96,
            whyOutcomeOccurs: 'Menyelamatkan sisa modal dari jebakan dividen menyusut mengembalikan efektivitas compounding jangka panjang.',
            playbookRule: 'Ketika alasan awal memegang saham (keberlanjutan dividen) gugur, eksekusi exit secara rapi.',
            linkedTheoryId: 'theory-1581',
          },
          {
            id: 'ca2-k3-b',
            code: 'B',
            label: 'Pangkas bobot 50% sambil menunggu rilis laporan laba kuartal berikutnya',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.1,
            slippageMultiplier: 0.5,
            disciplinePoints: 80,
            whyOutcomeOccurs: 'Mengurangi ukuran eksposur secara disiplin mencegah kerusakan portofolio lanjutan.',
            playbookRule: 'Disiplin ukuran posisi melindungi modal saat siklus berbalik arah.',
            linkedTheoryId: 'theory-1131',
          },
          {
            id: 'ca2-k3-c',
            code: 'C',
            label: 'Menunggu pasif sampai harga kembali ke Rp2.200 tanpa batas waktu',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -3.2,
            slippageMultiplier: 0.2,
            disciplinePoints: 44,
            whyOutcomeOccurs: 'Modal terkunci bertahun-tahun menghasilkan biaya peluang besar.',
            playbookRule: 'Jangan menyandera modal pada harga puncak lama setelah fundamental melandai.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'ca2-k3-d',
            code: 'D',
            label: 'Average down besar-besaran dengan anggapan "yield sekarang pasti makin besar"',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -5.9,
            slippageMultiplier: 1.15,
            disciplinePoints: 16,
            whyOutcomeOccurs: 'Jika laba turun, yield masa depan ikut terpangkas sehingga harga jatuh lebih dalam lagi.',
            playbookRule: 'Yield tinggi karena harga jatuh sering merupakan tanda bahaya, bukan peluang gratis.',
            linkedTheoryId: 'theory-0431',
          },
        ],
      },
    ],
  },
  {
    id: 'ca-stock-split-tipis',
    title: 'Euforia Stock Split & Risiko Slippage Free Float Tipis',
    shortTitle: 'Stock Split Tipis',
    categoryTag: 'Nominal Murah · Spread Lebar',
    issuerContext: 'Stock Split 1:5 · Free Float Publik 9% · Buku Order Tipis',
    difficulty: 'LANJUTAN',
    headlineIllusion: 'Harga turun dari Rp5.000 menjadi Rp1.000 per lembar sehingga terlihat "lebih terjangkau" dan siap terbang.',
    marketMechanicsReality: 'Pemecahan saham tidak mengubah kapitalisasi pasar maupun laba; pada free float tipis, spread & slippage mendominasi hasil.',
    whySummary:
      'Stock split hanya memotong kue menjadi lebih banyak irisan kecil. FOMO ritel mendorong harga naik sebelum eksekusi split, tetapi ketika free float rendah dan distribusi terjadi, pintu keluar mendadak sangat sempit.',
    actionSummary:
      'Periksa free float dan ketebalan buku order sebelum bertransaksi, abaikan ilusi harga nominal, dan wajib gunakan limit order terukur.',
    formulaNote: 'Kapitalisasi Pasar Tetap: (P / k) × (Q × k) = P × Q',
    defaultParams: {
      orderShareOfAdvPct: 15,
      spreadPct: 3.4,
    },
    relatedTheoryIds: [
      'theory-1551', // Stock Split & Likuiditas Nominal
      'theory-1531', // Pergerakan Free Float & Bobot Indeks
      'theory-0811', // Spread Glosten-Milgrom
      'theory-0841', // Rasio Illikuiditas Amihud
      'theory-0461', // Herding & Information Cascades
    ],
    days: [
      { dayIndex: 0, label: 'H-5', marketPrice: 1000, theoreticalPrice: 1000, relativeVolume: 1.0, effectiveSpreadPct: 2.8, eventNote: 'Harga setara pasca-split 1:5 adalah Rp1.000.' },
      { dayIndex: 1, label: 'H-4', marketPrice: 1070, theoreticalPrice: 1000, relativeVolume: 2.1, effectiveSpreadPct: 3.0, eventNote: 'Antusiasme media sosial mulai meningkat tajam.' },
      { dayIndex: 2, label: 'H-3', marketPrice: 1160, theoreticalPrice: 1000, relativeVolume: 3.0, effectiveSpreadPct: 3.2, eventNote: 'Titik kritis K1: reli +16% murni karena sentimen nominal.' },
      { dayIndex: 3, label: 'H-2', marketPrice: 1210, theoreticalPrice: 1000, relativeVolume: 3.4, effectiveSpreadPct: 3.3, eventNote: 'Order beli ritel padat namun free float tetap tipis.' },
      { dayIndex: 4, label: 'H-1', marketPrice: 1240, theoreticalPrice: 1000, relativeVolume: 3.8, effectiveSpreadPct: 3.5, eventNote: 'Puncak euforia sehari sebelum perdagangan harga baru.' },
      { dayIndex: 5, label: 'H0', marketPrice: 1150, theoreticalPrice: 1000, relativeVolume: 4.5, effectiveSpreadPct: 3.9, eventNote: 'Titik kritis K2 (Hari Split): distribusi cepat saat likuiditas ramai.' },
      { dayIndex: 6, label: 'H+1', marketPrice: 1060, theoreticalPrice: 1000, relativeVolume: 2.9, effectiveSpreadPct: 4.1, eventNote: 'Volume turun drastis sementara antrean bid menghilang.' },
      { dayIndex: 7, label: 'H+2', marketPrice: 1010, theoreticalPrice: 1000, relativeVolume: 1.8, effectiveSpreadPct: 4.2, eventNote: 'Harga kembali ke titik awal Rp1.000 dalam 3 hari.' },
      { dayIndex: 8, label: 'H+3', marketPrice: 970, theoreticalPrice: 1000, relativeVolume: 1.2, effectiveSpreadPct: 4.4, eventNote: 'Spread melebar melampaui 4% di sesi siang.' },
      { dayIndex: 9, label: 'H+4', marketPrice: 940, theoreticalPrice: 990, relativeVolume: 0.9, effectiveSpreadPct: 4.5, eventNote: 'Titik kritis K3: menguji biaya keluar di pasar sepi.' },
      { dayIndex: 10, label: 'H+5', marketPrice: 925, theoreticalPrice: 990, relativeVolume: 0.8, effectiveSpreadPct: 4.2, eventNote: 'Ritel terjebak slippage jika menjual buru-buru.' },
      { dayIndex: 11, label: 'H+6', marketPrice: 935, theoreticalPrice: 990, relativeVolume: 0.7, effectiveSpreadPct: 3.9, eventNote: 'Buku order sangat sensitif terhadap satu order sedang.' },
      { dayIndex: 12, label: 'H+7', marketPrice: 920, theoreticalPrice: 990, relativeVolume: 0.7, effectiveSpreadPct: 4.0, eventNote: 'Ilusi "murah" pudar seiring normalisasi minat.' },
      { dayIndex: 13, label: 'H+8', marketPrice: 915, theoreticalPrice: 990, relativeVolume: 0.6, effectiveSpreadPct: 4.1, eventNote: 'Uji akhir biaya likuiditas vs disiplin ukuran order.' },
    ],
    checkpoints: [
      {
        id: 'ca3-k1',
        code: 'K1',
        dayIndex: 2,
        stageTitle: 'H-3 · FOMO Harga Nominal Murah',
        prompt: 'Harga melompat +16% menjelang split padahal laba tidak berubah dan free float hanya 9%. Tindakan Anda?',
        trapHint: 'Membedakan nilai perusahaan dari perubahan nominal pecahan lot.',
        options: [
          {
            id: 'ca3-k1-a',
            code: 'A',
            label: 'Tetap disiplin di pinggir / ambil profit bertahap lewat limit order saat euforia ramai',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 7.4,
            slippageMultiplier: 0.4,
            disciplinePoints: 98,
            whyOutcomeOccurs: 'Menjual kekuatan likuiditas pra-split memanfaatkan antusiasme ritel tanpa terjebak distribusi H0.',
            playbookRule: 'Stock split tidak mengubah nilai intrinsik; gunakan lonjakan pra-split untuk menguji risiko valuasi.',
            linkedTheoryId: 'theory-1551',
          },
          {
            id: 'ca3-k1-b',
            code: 'B',
            label: 'Batasi ukuran sangat kecil (<3% ADV) jika tetap ingin berpartisipasi taktis',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.0,
            slippageMultiplier: 0.45,
            disciplinePoints: 82,
            whyOutcomeOccurs: 'Ukuran order kecil menjaga kemampuan keluar cepat tanpa menggerakkan harga sendiri.',
            playbookRule: 'Sesuaikan ukuran posisi maksimum dengan rasio free float dan volume harian riil.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'ca3-k1-c',
            code: 'C',
            label: 'Tahan penuh karena yakin "setelah split pasti cepat naik lagi ke Rp2.000"',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -4.8,
            slippageMultiplier: 0.3,
            disciplinePoints: 42,
            whyOutcomeOccurs: 'Anchoring pada angka sebelum split memicu ekspektasi tak berdasar saat suplai keluar.',
            playbookRule: 'Jangan pernah menilai potensi naik saham hanya dari rendahnya harga per lembar.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'ca3-k1-d',
            code: 'D',
            label: 'Kejar beli pakai market order di pucuk karena takut ketinggalan split',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -9.5,
            slippageMultiplier: 1.35,
            disciplinePoints: 12,
            whyOutcomeOccurs: 'Membayar spread 3%+ di puncak euforia langsung meninggalkan kerugian dalam begitu distribusi H0 dimulai.',
            playbookRule: 'Herding pada berita non-fundamental hampir selalu menguntungkan penjual awal.',
            linkedTheoryId: 'theory-0811',
          },
        ],
      },
      {
        id: 'ca3-k2',
        code: 'K2',
        dayIndex: 5,
        stageTitle: 'H0 · Distribusi di Hari Perdana Split',
        prompt: 'Volume meledak 4,5× rata-rata namun harga justru tergelincir −7% dari penutupan H-1. Apa langkah paling tepat?',
        trapHint: 'Volume besar disertai kegagalan mencetak harga baru menandakan suplai aktif.',
        options: [
          {
            id: 'ca3-k2-a',
            code: 'A',
            label: 'Manfaatkan likuiditas tinggi H0 untuk keluar rapi memakai limit order dekat harga bid-ask',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 4.5,
            slippageMultiplier: 0.4,
            disciplinePoints: 96,
            whyOutcomeOccurs: 'Hari bervolume tertinggi adalah kesempatan keluar paling murah sebelum buku order mengering di H+2–H+4.',
            playbookRule: 'Keluarlah ketika likuiditas masih tersedia, bukan saat semua orang mencari pintu darurat.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'ca3-k2-b',
            code: 'B',
            label: 'Pasang trailing limit ketat untuk melindungi sisa keuntungan jika harga jebol Rp1.050',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.5,
            slippageMultiplier: 0.55,
            disciplinePoints: 81,
            whyOutcomeOccurs: 'Batas risiko mekanis membantu keluar sebelum spread melebar ekstrem di hari berikutnya.',
            playbookRule: 'Waspadai lonjakan volume merah tepat setelah aksi korporasi yang ramai diberitakan.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ca3-k2-c',
            code: 'C',
            label: 'Menahan pasif dengan asumsi penurunan H0 cuma "profit taking sehat"',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -4.1,
            slippageMultiplier: 0.25,
            disciplinePoints: 45,
            whyOutcomeOccurs: 'Begitu euforia mereda, likuiditas menguap dan membawa harga di bawah nilai pra-split.',
            playbookRule: 'Evaluasi siapa yang menjual pada volume puncak sebelum meyakini koreksi bersifat sementara.',
            linkedTheoryId: 'theory-0811',
          },
          {
            id: 'ca3-k2-d',
            code: 'D',
            label: 'Tambah posisi besar (buy the dip) memakai market order di H0',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -7.2,
            slippageMultiplier: 1.35,
            disciplinePoints: 14,
            whyOutcomeOccurs: 'Menangkap distribusi besar dengan market order memperlebar kerugian dan biaya dampak harga.',
            playbookRule: 'Jangan menyerap penjualan institusi di saham tipis tanpa dukungan fundamental baru.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'ca3-k3',
        code: 'K3',
        dayIndex: 9,
        stageTitle: 'H+4 · Keluar Saat Buku Order Mengering',
        prompt: 'Spread melebar ke 4,5% dan volume jatuh di bawah normal. Bagaimana Anda mengamankan sisa modal?',
        trapHint: 'Kesabaran limit order menghemat lebih dari setengah biaya slippage pada saham tipis.',
        options: [
          {
            id: 'ca3-k3-a',
            code: 'A',
            label: 'Gunakan limit order terpecah & sabar menunggu antrean alami tanpa mengejar bid',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.0,
            slippageMultiplier: 0.3,
            disciplinePoints: 97,
            whyOutcomeOccurs: 'Disiplin memasang limit order memotong beban spread dan dampak pasar Amihud secara drastis.',
            playbookRule: 'Semakin lebar bid-ask spread, semakin wajib penggunaan limit order terpecah.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ca3-k3-b',
            code: 'B',
            label: 'Kurangi eksposur bertahap 3 hari berturut-turut sesuai kapasitas bid harian',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.2,
            slippageMultiplier: 0.45,
            disciplinePoints: 83,
            whyOutcomeOccurs: 'Membatasi order harian terhadap volume menjaga dampak harga tetap kecil.',
            playbookRule: 'Patuhi aturan porsi maksimum per hari agar tidak merusak harga keluar sendiri.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'ca3-k3-c',
            code: 'C',
            label: 'Pasrah menahan tanpa rencana exit hingga berbulan-bulan',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -3.2,
            slippageMultiplier: 0.25,
            disciplinePoints: 44,
            whyOutcomeOccurs: 'Modal mati di saham berlikuiditas rendah menghilangkan banyak peluang di saham berkualitas.',
            playbookRule: 'Likuiditas adalah asuransi tak terlihat yang baru terasa nilainya saat pasar turun.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'ca3-k3-d',
            code: 'D',
            label: 'Jual paksa satu tembakan market order menembus 4 papan harga sekaligus',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -5.4,
            slippageMultiplier: 1.6,
            disciplinePoints: 10,
            whyOutcomeOccurs: 'Pada spread 4,5%, market order besar menguras langsung lebih dari 5% nilai modal dalam hitungan detik.',
            playbookRule: 'Jangan pernah menggunakan market order besar di saham ber-spread di atas 3%.',
            linkedTheoryId: 'theory-0801',
          },
        ],
      },
    ],
  },
  {
    id: 'ca-buyback-sehat',
    title: 'Pembanding Sehat: Buyback Bernilai & Buku Order Dalam',
    shortTitle: 'Buyback Sehat',
    categoryTag: 'Aksi Korporasi Bernilai · Likuiditas Dalam',
    issuerContext: 'Blue-Chip Arus Kas Kuat · Harga −25% dari Nilai Wajar · Spread 0,6%',
    difficulty: 'PEMULA',
    headlineIllusion: 'Sebagian investor ragu saat pasar lesu dan mengira buyback hanya "trik sementara menahan harga".',
    marketMechanicsReality: 'Buyback yang didanai arus kas bebas saat harga di bawah nilai intrinsik menaikkan EPS dan kepemilikan riil pemegang saham.',
    whySummary:
      'Berbeda dengan rights issue dilutif, buyback di harga diskon memperkecil jumlah saham beredar secara permanen. Dipadukan dengan buku order dalam dan spread ketat, investor dapat masuk dengan biaya eksekusi sangat rendah.',
    actionSummary:
      'Verifikasi sumber dana (kas bebas, bukan utang mahal) dan pastikan harga di bawah nilai intrinsik sebelum berakumulasi bertahap.',
    formulaNote: 'Akresi Nilai Buyback positif bila Yield Laba (E/P) > Biaya Kas/Utang',
    defaultParams: {
      orderShareOfAdvPct: 6,
      spreadPct: 0.6,
    },
    relatedTheoryIds: [
      'theory-1091', // Penciptaan Nilai Buyback
      'theory-1451', // Limit vs Market Order Trade-Off
      'theory-1471', // Latency & Slippage Decay
      'theory-0841', // Rasio Illikuiditas Amihud
      'theory-0401', // Prospect Theory & Loss Aversion
    ],
    days: [
      { dayIndex: 0, label: 'H-5', marketPrice: 3000, theoreticalPrice: 3900, relativeVolume: 1.0, effectiveSpreadPct: 0.6, eventNote: 'Saham tertekan sentimen pasar meski kas bebas melimpah.' },
      { dayIndex: 1, label: 'H-4', marketPrice: 3020, theoreticalPrice: 3900, relativeVolume: 1.1, effectiveSpreadPct: 0.6, eventNote: 'Pengumuman buyback 5% saham dari kas internal.' },
      { dayIndex: 2, label: 'H-3', marketPrice: 3060, theoreticalPrice: 3960, relativeVolume: 1.5, effectiveSpreadPct: 0.5, eventNote: 'Titik kritis K1: harga masih diskon besar dibanding nilai wajar.' },
      { dayIndex: 3, label: 'H-2', marketPrice: 3100, theoreticalPrice: 3980, relativeVolume: 1.6, effectiveSpreadPct: 0.5, eventNote: 'Buyback mulai menyerap suplai secara bertahap.' },
      { dayIndex: 4, label: 'H-1', marketPrice: 3120, theoreticalPrice: 4000, relativeVolume: 1.4, effectiveSpreadPct: 0.6, eventNote: 'Volatilitas mereda; spread tetap sangat rapat.' },
      { dayIndex: 5, label: 'H0', marketPrice: 3180, theoreticalPrice: 4020, relativeVolume: 1.9, effectiveSpreadPct: 0.5, eventNote: 'Titik kritis K2: rilis laporan arus kas bebas melampaui target.' },
      { dayIndex: 6, label: 'H+1', marketPrice: 3250, theoreticalPrice: 4050, relativeVolume: 2.0, effectiveSpreadPct: 0.5, eventNote: 'EPS per lembar naik karena jumlah saham berkurang.' },
      { dayIndex: 7, label: 'H+2', marketPrice: 3290, theoreticalPrice: 4060, relativeVolume: 1.7, effectiveSpreadPct: 0.6, eventNote: 'Institusi mulai kembali masuk di harga diskon.' },
      { dayIndex: 8, label: 'H+3', marketPrice: 3320, theoreticalPrice: 4080, relativeVolume: 1.5, effectiveSpreadPct: 0.6, eventNote: 'Tren naik tenang dan sehat.' },
      { dayIndex: 9, label: 'H+4', marketPrice: 3370, theoreticalPrice: 4100, relativeVolume: 1.4, effectiveSpreadPct: 0.5, eventNote: 'Titik kritis K3: disiplin mengelola posisi & biaya eksekusi.' },
      { dayIndex: 10, label: 'H+5', marketPrice: 3420, theoreticalPrice: 4120, relativeVolume: 1.5, effectiveSpreadPct: 0.5, eventNote: 'Dukungan likuiditas dalam memudahkan penyesuaian bobot.' },
      { dayIndex: 11, label: 'H+6', marketPrice: 3460, theoreticalPrice: 4140, relativeVolume: 1.3, effectiveSpreadPct: 0.6, eventNote: 'Kenaikan +15,3% dengan drawdown sangat dangkal.' },
      { dayIndex: 12, label: 'H+7', marketPrice: 3490, theoreticalPrice: 4160, relativeVolume: 1.3, effectiveSpreadPct: 0.6, eventNote: 'Re-rating bertahap menuju nilai wajar.' },
      { dayIndex: 13, label: 'H+8', marketPrice: 3530, theoreticalPrice: 4180, relativeVolume: 1.4, effectiveSpreadPct: 0.5, eventNote: 'Hasil akhir unggul karena fundamental + likuiditas kuat.' },
    ],
    checkpoints: [
      {
        id: 'ca4-k1',
        code: 'K1',
        dayIndex: 2,
        stageTitle: 'H-3 · Audit Sumber Dana Buyback',
        prompt: 'Perusahaan mengumumkan buyback 5% saham beredar dari kas internal saat harga −22% di bawah nilai wajar. Apa keputusan Anda?',
        trapHint: 'Bedakan buyback bernilai (kas berlebih + diskon) dengan buyback kosmetik (utang mahal di puncak).',
        options: [
          {
            id: 'ca4-k1-a',
            code: 'A',
            label: 'Akumulasi bertahap memakai limit order di dekat harga wajar pasar',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 6.2,
            slippageMultiplier: 0.35,
            disciplinePoints: 98,
            whyOutcomeOccurs: 'Likuiditas dalam dan harga diskon memberi kombinasi imbal hasil tinggi dengan biaya eksekusi minimal.',
            playbookRule: 'Buyback dari kas bebas di bawah nilai intrinsik adalah salah satu sinyal alokasi modal terbaik.',
            linkedTheoryId: 'theory-1091',
          },
          {
            id: 'ca4-k1-b',
            code: 'B',
            label: 'Masuk porsi awal kecil sambil menunggu bukti eksekusi pembelian kembali',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 3.1,
            slippageMultiplier: 0.45,
            disciplinePoints: 86,
            whyOutcomeOccurs: 'Memverifikasi realisasi buyback di laporan bulanan menjaga disiplin berbasis bukti.',
            playbookRule: 'Selalu cek realisasi buyback aktual, bukan hanya rencana maksimum di siaran pers.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ca4-k1-c',
            code: 'C',
            label: 'Ragu dan melewatkan peluang karena takut sentimen makro negatif',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: 0.0,
            slippageMultiplier: 0.15,
            disciplinePoints: 52,
            whyOutcomeOccurs: 'Ketakutan berlebihan saat berita lesu membuat Anda kehilangan titik masuk ber-risiko rendah.',
            playbookRule: 'Gunakan fakta arus kas dan spread, bukan suasana berita harian.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'ca4-k1-d',
            code: 'D',
            label: 'Jual rugi seluruh posisi karena mengira manajemen "sedang membuang uang"',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -4.8,
            slippageMultiplier: 0.85,
            disciplinePoints: 20,
            whyOutcomeOccurs: 'Menjual saham sehat tepat ketika emiten membelinya kembali di diskon membuat Anda kehilangan re-rating EPS.',
            playbookRule: 'Pahami perbedaan antara dilusi (HMETD lemah) dan akresi nilai (buyback murah).',
            linkedTheoryId: 'theory-1091',
          },
        ],
      },
      {
        id: 'ca4-k2',
        code: 'K2',
        dayIndex: 5,
        stageTitle: 'H0 · Konfirmasi Arus Kas Kuat',
        prompt: 'Laporan kas bebas melampaui ekspektasi dan saham naik tenang dengan spread rapat 0,5%. Langkah Anda?',
        trapHint: 'Kenaikan sehat dengan likuiditas dalam berbeda dari lonjakan spekulatif tipis.',
        options: [
          {
            id: 'ca4-k2-a',
            code: 'A',
            label: 'Tambahkan porsi inti terencana dengan limit order & biarkan tesis bekerja',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 4.9,
            slippageMultiplier: 0.35,
            disciplinePoints: 97,
            whyOutcomeOccurs: 'Menambah pada pemenang fundamental yang masih terdiskon memaksimalkan compounding bersih.',
            playbookRule: 'Bedakan aksi korporasi pencipta nilai dari katalis euforia sesaat.',
            linkedTheoryId: 'theory-1091',
          },
          {
            id: 'ca4-k2-b',
            code: 'B',
            label: 'Tahan posisi yang sudah ada hingga mendekati estimasi nilai intrinsik',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.8,
            slippageMultiplier: 0.25,
            disciplinePoints: 86,
            whyOutcomeOccurs: 'Disiplin menahan menghindari biaya turnover yang tidak perlu.',
            playbookRule: 'Minimalkan jual-beli berlebihan selama alasan fundamental masih utuh.',
            linkedTheoryId: 'theory-1471',
          },
          {
            id: 'ca4-k2-c',
            code: 'C',
            label: 'Cepat-cepat jual semua begitu untung +5% karena bias takut untung hilang',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -1.6,
            slippageMultiplier: 0.45,
            disciplinePoints: 50,
            whyOutcomeOccurs: 'Disposition effect memotong potensi pertumbuhan menuju nilai wajar terlalu dini.',
            playbookRule: 'Tentukan target berdasarkan valuasi intrinsik, bukan rasa cukup di +5%.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'ca4-k2-d',
            code: 'D',
            label: 'Tukar seluruh modal ke saham split tipis demi "kejar untung cepat"',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -6.2,
            slippageMultiplier: 1.25,
            disciplinePoints: 16,
            whyOutcomeOccurs: 'Meninggalkan likuiditas dalam dan nilai terukur demi euforia nominal meningkatkan risiko rugi ganda.',
            playbookRule: 'Jangan menukar aset ber-arus kas jelas dengan spekulasi ber-spread lebar.',
            linkedTheoryId: 'theory-0841',
          },
        ],
      },
      {
        id: 'ca4-k3',
        code: 'K3',
        dayIndex: 9,
        stageTitle: 'H+4 · Disiplin Peninjauan Nilai Wajar',
        prompt: 'Harga sudah pulih +12% dan masih menyisakan jarak ke nilai intrinsik. Apa keputusan pengelolaan posisi Anda?',
        trapHint: 'Kualitas buku order memudahkan penyesuaian bobot tanpa membebani hasil.',
        options: [
          {
            id: 'ca4-k3-a',
            code: 'A',
            label: 'Pertahankan bobot sehat & siapkan aturan rebalancing jika diskon menipis',
            executionStyle: 'limit_patient',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.6,
            slippageMultiplier: 0.3,
            disciplinePoints: 96,
            whyOutcomeOccurs: 'Menjaga posisi inti memberi partisipasi penuh atas kenaikan EPS dan re-rating valuasi.',
            playbookRule: 'Kelola bobot berdasarkan margin of safety tersisa, bukan sekadar lama memegang.',
            linkedTheoryId: 'theory-1091',
          },
          {
            id: 'ca4-k3-b',
            code: 'B',
            label: 'Ambil profit sebagian kecil (20%) menggunakan limit order untuk menjaga fleksibilitas kas',
            executionStyle: 'partial_hedge',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.0,
            slippageMultiplier: 0.35,
            disciplinePoints: 84,
            whyOutcomeOccurs: 'Mengunci sebagian keuntungan sambil tetap memegang porsi besar menjaga ketenangan psikologis.',
            playbookRule: 'Likuiditas dalam memungkinkan rebalancing bertahap berbiaya rendah.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ca4-k3-c',
            code: 'C',
            label: 'Jual habis seluruh posisi padahal diskon ke nilai wajar masih lebar',
            executionStyle: 'passive_hold',
            outcome: 'risky',
            baseReturnDeltaPct: -1.4,
            slippageMultiplier: 0.4,
            disciplinePoints: 48,
            whyOutcomeOccurs: 'Biaya peluang muncul ketika Anda keluar terlalu dini dari bisnis yang terus menciptakan nilai.',
            playbookRule: 'Jual ketika valuasi mahal atau tesis berubah, bukan semata karena warna hijau.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'ca4-k3-d',
            code: 'D',
            label: 'Beli berlebih pakai leverage karena yakin buyback pasti menjamin harga tak pernah turun',
            executionStyle: 'market_chase',
            outcome: 'trap',
            baseReturnDeltaPct: -4.6,
            slippageMultiplier: 1.1,
            disciplinePoints: 22,
            whyOutcomeOccurs: 'Buyback bukan jaminan lantai harga permanen saat guncangan pasar luas terjadi.',
            playbookRule: 'Jangan menghapus batas ukuran posisi bahkan pada emiten berkualitas tinggi.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
    ],
  },
];

export function getCorporateActionScenarioById(id: string): CorporateActionScenario {
  return (
    CORPORATE_ACTION_SCENARIOS.find((s) => s.id === id) ?? CORPORATE_ACTION_SCENARIOS[0]
  );
}

export function computeCorporateActionRunSummary(
  scenario: CorporateActionScenario,
  decisionsByCheckpointId: Record<string, string>,
  params: CorporateActionLiquidityParams
): CorporateActionRunSummary {
  const safeShare = clamp(params.orderShareOfAdvPct, 1, 35);
  const safeSpread = clamp(params.spreadPct, 0.2, 6.0);

  const baseMarketOrderSlippagePct = computeOrderSlippagePct(safeShare, safeSpread, 1.0);
  const limitOrderSlippagePct = computeOrderSlippagePct(safeShare, safeSpread, 0.35);

  const liquidityVerdict: LiquidityVerdict =
    baseMarketOrderSlippagePct < 1.5
      ? 'efisien'
      : baseMarketOrderSlippagePct < 3.6
        ? 'tergerus_biaya'
        : 'jebakan_likuiditas';

  let playerNet = 0;
  let optimalNet = 0;
  let trapNet = 0;
  let playerSlippage = 0;
  let disciplineSum = 0;
  let completedCount = 0;

  const checkpointEvals: CorporateActionCheckpointEval[] = scenario.checkpoints.map((cp) => {
    const chosenId = decisionsByCheckpointId[cp.id];
    const selectedOption = cp.options.find((o) => o.id === chosenId) ?? null;
    const optimalOption = cp.options.find((o) => o.outcome === 'optimal') ?? cp.options[0];
    const trapOption = cp.options.find((o) => o.outcome === 'trap') ?? cp.options[cp.options.length - 1];

    const optSlip = computeOrderSlippagePct(safeShare, safeSpread, optimalOption.slippageMultiplier);
    const trapSlip = computeOrderSlippagePct(safeShare, safeSpread, trapOption.slippageMultiplier);

    optimalNet += optimalOption.baseReturnDeltaPct - optSlip;
    trapNet += trapOption.baseReturnDeltaPct - trapSlip;

    if (selectedOption) {
      const selSlip = computeOrderSlippagePct(safeShare, safeSpread, selectedOption.slippageMultiplier);
      const selNet = selectedOption.baseReturnDeltaPct - selSlip;
      playerNet += selNet;
      playerSlippage += selSlip;
      disciplineSum += selectedOption.disciplinePoints;
      completedCount += 1;
      return {
        checkpointId: cp.id,
        code: cp.code,
        selectedOption,
        optimalOption,
        trapOption,
        netReturnDeltaPct: round1(selNet),
        slippageCostPct: round2(selSlip),
      };
    }

    // Default preview uses optimal net when unselected
    return {
      checkpointId: cp.id,
      code: cp.code,
      selectedOption: null,
      optimalOption,
      trapOption,
      netReturnDeltaPct: round1(optimalOption.baseReturnDeltaPct - optSlip),
      slippageCostPct: round2(optSlip),
    };
  });

  // Build 14-day equity curve stepping at checkpoint day indices
  const equitySeries: Array<{
    label: string;
    playerEquity: number;
    optimalEquity: number;
    trapEquity: number;
  }> = [];

  let pEq = 100;
  let oEq = 100;
  let tEq = 100;
  const evalByDay = new Map<number, CorporateActionCheckpointEval>();
  scenario.checkpoints.forEach((cp, idx) => {
    evalByDay.set(cp.dayIndex, checkpointEvals[idx]);
  });

  for (let d = 0; d < scenario.days.length; d++) {
    const ev = evalByDay.get(d);
    if (ev) {
      const optSlip = computeOrderSlippagePct(safeShare, safeSpread, ev.optimalOption.slippageMultiplier);
      const trapSlip = computeOrderSlippagePct(safeShare, safeSpread, ev.trapOption.slippageMultiplier);
      oEq *= 1 + (ev.optimalOption.baseReturnDeltaPct - optSlip) / 100;
      tEq *= 1 + (ev.trapOption.baseReturnDeltaPct - trapSlip) / 100;
      if (ev.selectedOption) {
        pEq *= 1 + ev.netReturnDeltaPct / 100;
      } else {
        pEq = oEq;
      }
    }
    equitySeries.push({
      label: scenario.days[d].label,
      playerEquity: round1(pEq),
      optimalEquity: round1(oEq),
      trapEquity: round1(tEq),
    });
  }

  return {
    liquidityVerdict,
    baseMarketOrderSlippagePct,
    limitOrderSlippagePct,
    checkpointEvals,
    completedCount,
    isCompleted: completedCount === scenario.checkpoints.length,
    playerNetReturnPct: round1(completedCount > 0 ? playerNet : 0),
    optimalNetReturnPct: round1(optimalNet),
    trapNetReturnPct: round1(trapNet),
    playerTotalSlippagePct: round2(playerSlippage),
    disciplineScore: completedCount > 0 ? Math.round(disciplineSum / completedCount) : 0,
    equitySeries,
  };
}

export function createDefaultCorporateActionLabState(): CorporateActionLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, CorporateActionCaseProgress> = {};
  for (const s of CORPORATE_ACTION_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      playheadIndex: s.checkpoints[0].dayIndex, // open right at K1
      decisionsByCheckpointId: {},
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: CORPORATE_ACTION_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadCorporateActionLabState(): CorporateActionLabLocalState {
  const fallback = createDefaultCorporateActionLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(CORPORATE_ACTION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CorporateActionLabLocalState>;
    const merged: Record<string, CorporateActionCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of CORPORATE_ACTION_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          const validDecisions: Record<string, string> = {};
          if (entry.decisionsByCheckpointId && typeof entry.decisionsByCheckpointId === 'object') {
            for (const cp of s.checkpoints) {
              const val = entry.decisionsByCheckpointId[cp.id];
              if (typeof val === 'string' && cp.options.some((o) => o.id === val)) {
                validDecisions[cp.id] = val;
              }
            }
          }
          merged[s.id] = {
            scenarioId: s.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 0, s.days.length - 1)
                : s.checkpoints[0].dayIndex,
            decisionsByCheckpointId: validDecisions,
            params: {
              orderShareOfAdvPct:
                typeof entry.params?.orderShareOfAdvPct === 'number'
                  ? clamp(entry.params.orderShareOfAdvPct, 1, 35)
                  : s.defaultParams.orderShareOfAdvPct,
              spreadPct:
                typeof entry.params?.spreadPct === 'number'
                  ? clamp(entry.params.spreadPct, 0.2, 6.0)
                  : s.defaultParams.spreadPct,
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
      CORPORATE_ACTION_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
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

export function saveCorporateActionLabState(state: CorporateActionLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CORPORATE_ACTION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota safely
  }
}

export function updateCorporateActionPlayhead(
  state: CorporateActionLabLocalState,
  scenarioId: string,
  playheadIndex: number
): CorporateActionLabLocalState {
  const s = getCorporateActionScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorporateActionLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorporateActionLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        playheadIndex: clamp(Math.round(playheadIndex), 0, s.days.length - 1),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorporateActionLabState(next);
  return next;
}

export function recordCorporateActionDecision(
  state: CorporateActionLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): CorporateActionLabLocalState {
  const s = getCorporateActionScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorporateActionLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorporateActionLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        decisionsByCheckpointId: {
          ...existing.decisionsByCheckpointId,
          [checkpointId]: optionId,
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorporateActionLabState(next);
  return next;
}

export function updateCorporateActionParams(
  state: CorporateActionLabLocalState,
  scenarioId: string,
  patch: Partial<CorporateActionLiquidityParams>
): CorporateActionLabLocalState {
  const s = getCorporateActionScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorporateActionLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorporateActionLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          orderShareOfAdvPct: clamp(
            patch.orderShareOfAdvPct ?? existing.params.orderShareOfAdvPct,
            1,
            35
          ),
          spreadPct: clamp(patch.spreadPct ?? existing.params.spreadPct, 0.2, 6.0),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorporateActionLabState(next);
  return next;
}

export function updateCorporateActionReflection(
  state: CorporateActionLabLocalState,
  scenarioId: string,
  note: string
): CorporateActionLabLocalState {
  const s = getCorporateActionScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultCorporateActionLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: CorporateActionLabLocalState = {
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
  saveCorporateActionLabState(next);
  return next;
}

export function resetCorporateActionScenario(
  state: CorporateActionLabLocalState,
  scenarioId: string
): CorporateActionLabLocalState {
  const s = getCorporateActionScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: CorporateActionLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        scenarioId: s.id,
        playheadIndex: s.checkpoints[0].dayIndex,
        decisionsByCheckpointId: {},
        params: { ...s.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCorporateActionLabState(next);
  return next;
}
