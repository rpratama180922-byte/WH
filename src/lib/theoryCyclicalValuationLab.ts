export type CyclicalDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type CyclicalVerdict =
  | 'diskon_siklus_nyata'
  | 'area_netral_uji_roe'
  | 'jebakan_pe_murah';

export interface CyclicalValuationParams {
  /** Cycle earnings / commodity price shock (-50% .. +50%) */
  earningsCyclePct: number;
  /** Cost of equity / interest rate benchmark (6% .. 14%) */
  costOfEquityPct: number;
}

export interface CyclicalPeriodData {
  periodIndex: number;
  label: string;
  price: number;
  bookValuePerShare: number;
  baseEps: number;
  cycleTag: string;
  eventTag?: string;
}

export interface CyclicalBandStats {
  mean: number;
  lowBand: number;
  highBand: number;
}

export interface CyclicalCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number;
  highlightEndIdx: number;
  whyItHappens: string;
  multipleParadox: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface CyclicalCheckpointOption {
  id: string;
  label: string;
  actionText: string;
  outcome: CyclicalDecisionOutcome;
  baseReturnPct: number;
  cycleMult: number;
  coeMult: number;
  disciplineScore: number;
  diagnosis: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface CyclicalCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number;
  headline: string;
  valuationNote: string;
  options: CyclicalCheckpointOption[];
}

export interface CyclicalValuationScenario {
  id: string;
  shortTitle: string;
  title: string;
  categoryTag: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  marketContext: string;
  whySummary: string;
  peIllusionText: string;
  pbvRealityText: string;
  actionSummary: string;
  defaultParams: CyclicalValuationParams;
  peBand: CyclicalBandStats;
  pbvBand: CyclicalBandStats;
  relatedTheoryIds: string[];
  causalSteps: CyclicalCausalStep[];
  timeline: CyclicalPeriodData[];
  checkpoints: CyclicalCheckpoint[];
}

export interface SimulatedCyclicalPoint extends CyclicalPeriodData {
  adjustedEps: number;
  peRatio: number;
  pbvRatio: number;
  roePct: number;
  fairPbvGordon: number;
}

export interface EvaluatedCyclicalDecision {
  checkpoint: CyclicalCheckpoint;
  selectedOption: CyclicalCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface CyclicalValuationRunSummary {
  verdict: CyclicalVerdict;
  currentPrice: number;
  currentPe: number;
  currentPbv: number;
  currentRoePct: number;
  currentFairPbv: number;
  pePositionLabel: string;
  pbvPositionLabel: string;
  paradoxDetected: boolean;
  paradoxExplanation: string;
  riskScore: number;
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedCyclicalPoint[];
  checkpointEvals: EvaluatedCyclicalDecision[];
}

export interface CyclicalCaseProgress {
  scenarioId: string;
  playheadIndex: number;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: CyclicalValuationParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface CyclicalValuationLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, CyclicalCaseProgress>;
  updatedAtIso: string;
}

export const CYCLICAL_VALUATION_STORAGE_KEY =
  'wealthrio.theory-hub.cyclical-valuation-lab.v1';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const CYCLICAL_VALUATION_SCENARIOS: CyclicalValuationScenario[] = [
  {
    id: 'cyc-batubara-pe-trap',
    shortTitle: 'Jebakan PE 3x Batu Bara',
    title: 'Jebakan PE Super Murah di Puncak Siklus Batu Bara',
    categoryTag: 'Paradoks PE Komoditas',
    difficulty: 'Pemula',
    marketContext: 'Tambang Batu Bara · Supercycle Harga',
    whySummary:
      'Pada saham komoditas, lonjakan harga jual membuat laba bersih (EPS) melesat berlipat ganda sehingga rasio P/E tampak sangat murah (2,5x–3,5x). Padahal P/BV berada di puncak historis (+1 SD hingga +2 SD) menandakan pasar sudah siap menghadapi penurunan laba.',
    peIllusionText:
      'Screener menyorot "PE 3x! Dividen 18%!" — terlihat seperti saham paling murah di seluruh bursa.',
    pbvRealityText:
      'P/BV sudah menyentuh 2,3x–2,5x (puncak band historis) dan laba puncak tidak mungkin bertahan selamanya saat pasokan tambang global bertambah.',
    actionSummary:
      'Pada puncak siklus komoditas, curigai PE yang terlalu rendah; gunakan P/BV band dan normalisasi laba rata-rata siklus (mid-cycle earnings) sebelum membeli.',
    defaultParams: {
      earningsCyclePct: 20,
      costOfEquityPct: 10,
    },
    peBand: { mean: 6.5, lowBand: 3.5, highBand: 9.5 },
    pbvBand: { mean: 1.45, lowBand: 0.9, highBand: 2.0 },
    relatedTheoryIds: ['theory-1611', 'theory-1681', 'theory-1051', 'theory-0421'],
    causalSteps: [
      {
        id: 'bat-s1',
        stepOrder: 1,
        stageTag: 'Normal',
        shortLabel: 'EPS Wajar & PE Rata-Rata',
        title: 'Valuasi Awal Seimbang di Tengah Siklus',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Saat harga batu bara berada di rata-rata jangka panjang, margin tambang stabil sehingga PE dan PBV sama-sama dekat garis tengah historis.',
        multipleParadox:
          'Tidak ada distorsi ekstrem: PE berada di kisaran 6x–7x dan PBV di dekat 1,3x–1,4x.',
        behavioralTrap:
          'Mengabaikan emiten siklikal saat tenang karena dividen dan beritanya belum spektakuler.',
        visualCue: 'Kedua grafik PE dan PBV masih menempel tenang di sekitar garis rata-rata band.',
        linkedTheoryId: 'theory-1681',
      },
      {
        id: 'bat-s2',
        stepOrder: 2,
        stageTag: 'Puncak Laba',
        shortLabel: 'PE Anjlok ke 3x, PBV Melonjak',
        title: 'Jebakan Screener "PE Termurah" Tepat di Puncak',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Kenaikan harga jual langsung mengalir menjadi laba bersih karena biaya produksi tambang relatif tetap (operating leverage).',
        multipleParadox:
          'Penyebut EPS membengkak lebih cepat dari harga saham sehingga PE turun drastis ke 3x, sementara PBV menembus +1 SD (di atas 2,0x).',
        behavioralTrap:
          'Membeli besar-besaran demi dividen jumbo dan label "PE 3x murah banget!" tanpa sadar laba sedang di puncak.',
        visualCue: 'Garis PE menyentuh dasar band hijau sedangkan garis PBV menembus atap band merah!',
        linkedTheoryId: 'theory-1611',
      },
      {
        id: 'bat-s3',
        stepOrder: 3,
        stageTag: 'Normalisasi',
        shortLabel: 'Harga Turun, PE Malah Naik',
        title: 'Laba Merosot Lebih Cepat dari Harga Saham',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Pasokan tambang global baru mulai berproduksi dan harga energi mendingin; margin tertekan tajam dari puncak.',
        multipleParadox:
          'Meski harga saham sudah jatuh 30%, PE justru naik dari 3x menjadi 7x–9x karena EPS menyusut jauh lebih cepat.',
        behavioralTrap:
          'Terkejut saat saham "PE murah" terus turun dan tetap menahan karena menunggu dividen raksasa tahun lalu terulang.',
        visualCue: 'PBV meluncur turun ke bawah garis tengah sementara PE justru merangkak naik.',
        linkedTheoryId: 'theory-1051',
      },
      {
        id: 'bat-s4',
        stepOrder: 4,
        stageTag: 'Dasar Siklus',
        shortLabel: 'PE Tampak Mahal di Area Murah',
        title: 'Peluang Kontrarian Saat PBV Dekat −1 SD',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Sentimen berubah sangat pesimis dan berita dividen turun membuat ritel melepas saham di sekitar nilai buku.',
        multipleParadox:
          'PE melambung di atas 9x (tampak mahal di screener!), padahal PBV berada di bawah 1,0x dengan risiko penurunan terbatas.',
        behavioralTrap:
          'Menjual panik di dasar siklus tepat ketika rasio PBV memberikan diskon paling aman.',
        visualCue: 'PE menembus batas atas band sementara PBV menyentuh batas bawah band historis.',
        linkedTheoryId: 'theory-0421',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 2400, bookValuePerShare: 1800, baseEps: 360, cycleTag: 'Tengah siklus normal' },
      { periodIndex: 1, label: 'H2', price: 2550, bookValuePerShare: 1830, baseEps: 400, cycleTag: 'Permintaan energi naik' },
      { periodIndex: 2, label: 'H3', price: 2800, bookValuePerShare: 1870, baseEps: 480, cycleTag: 'Margin mulai melebar' },
      { periodIndex: 3, label: 'H4', price: 3250, bookValuePerShare: 1920, baseEps: 680, cycleTag: 'Reli komoditas kencang' },
      { periodIndex: 4, label: 'H5', price: 3850, bookValuePerShare: 1980, baseEps: 980, cycleTag: 'Boom laba! PE tampak turun', eventTag: 'Awal Boom' },
      { periodIndex: 5, label: 'H6', price: 4450, bookValuePerShare: 2050, baseEps: 1280, cycleTag: 'Puncak supercycle · PE ~3x!', eventTag: 'Puncak PE 3x' },
      { periodIndex: 6, label: 'H7', price: 4300, bookValuePerShare: 2090, baseEps: 1180, cycleTag: 'Dividen jumbo dibagikan' },
      { periodIndex: 7, label: 'H8', price: 3900, bookValuePerShare: 2060, baseEps: 920, cycleTag: 'Ex-date dividen & harga turun' },
      { periodIndex: 8, label: 'H9', price: 3350, bookValuePerShare: 2020, baseEps: 620, cycleTag: 'Harga komoditas mendingin', eventTag: 'Laba Berbalik' },
      { periodIndex: 9, label: 'H10', price: 2900, bookValuePerShare: 1990, baseEps: 440, cycleTag: 'EPS anjlok · PE naik lagi' },
      { periodIndex: 10, label: 'H11', price: 2550, bookValuePerShare: 1970, baseEps: 320, cycleTag: 'Ritel kecewa dividen turun' },
      { periodIndex: 11, label: 'H12', price: 2250, bookValuePerShare: 1960, baseEps: 250, cycleTag: 'Sentimen berbalik suram' },
      { periodIndex: 12, label: 'H13', price: 1980, bookValuePerShare: 1950, baseEps: 195, cycleTag: 'PBV ~1,0x meski PE tinggi!', eventTag: 'Diskon PBV' },
      { periodIndex: 13, label: 'H14', price: 1850, bookValuePerShare: 1960, baseEps: 180, cycleTag: 'Dekat nilai buku bersih' },
      { periodIndex: 14, label: 'H15', price: 1920, bookValuePerShare: 1980, baseEps: 205, cycleTag: 'Kapitulasi mulai mereda' },
      { periodIndex: 15, label: 'H16', price: 2100, bookValuePerShare: 2010, baseEps: 260, cycleTag: 'Awal pemulihan siklus baru' },
    ],
    checkpoints: [
      {
        id: 'bat-k1',
        code: 'K1',
        periodIndex: 5,
        headline: 'Laba meledak! Saham di Rp4.450 punya PE hanya ~2,9x tetapi PBV sudah 2,17x (+1 SD)',
        valuationNote: 'Judul berita ramai memuji rekor dividen dan PE termurah sepanjang sejarah.',
        options: [
          {
            id: 'bat-k1-a',
            label: 'A',
            actionText: 'Realisasi profit bertahap karena PBV puncak + PE super rendah adalah tanda bahaya siklus',
            outcome: 'optimal',
            baseReturnPct: 4.1,
            cycleMult: 0.03,
            coeMult: 0.12,
            disciplineScore: 97,
            diagnosis: 'Klasik institusi: Anda tidak tertipu oleh ilusi penyebut EPS puncak pada saham komoditas.',
            playbookRule: 'Pada saham siklikal, PE paling rendah justru sering muncul tepat di puncak harga.',
            linkedTheoryId: 'theory-1611',
          },
          {
            id: 'bat-k1-b',
            label: 'B',
            actionText: 'Berhenti menambah posisi baru dan pasang trailing stop ketat di bawah Rp4.000',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            cycleMult: 0.015,
            coeMult: 0.08,
            disciplineScore: 87,
            diagnosis: 'Terukur: melindungi profit besar tanpa terburu-buru keluar sebelum tren harga patah.',
            playbookRule: 'Gunakan trailing stop disiplin ketika PBV sudah melampaui +1 SD historis.',
            linkedTheoryId: 'theory-1681',
          },
          {
            id: 'bat-k1-c',
            label: 'C',
            actionText: 'Beli untuk mengejar dividend yield jumbo 18% tanpa peduli risiko ex-date',
            outcome: 'risky',
            baseReturnPct: -2.4,
            cycleMult: -0.025,
            coeMult: -0.1,
            disciplineScore: 32,
            diagnosis: 'Jebakan dividend capture: penurunan harga pasca ex-date di puncak siklus kerap melebihi nilai dividen.',
            playbookRule: 'Dividend yield berbasis laba puncak jarang berulang di tahun berikutnya.',
            linkedTheoryId: 'theory-1181',
          },
          {
            id: 'bat-k1-d',
            label: 'D',
            actionText: 'All-in karena screener menunjukkan "PE 3x, saham salah harga!"',
            outcome: 'trap',
            baseReturnPct: -5.5,
            cycleMult: -0.045,
            coeMult: -0.15,
            disciplineScore: 8,
            diagnosis: 'Terjebak paradoks PE penuh: membeli tepat di puncak siklus dengan eksposur maksimal.',
            playbookRule: 'Jangan pernah menilai saham komoditas hanya memakai PE 12 bulan terakhir.',
            linkedTheoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'bat-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'Harga turun ke Rp3.350, tapi karena EPS anjlok, PE malah naik menjadi ~4,5x–6x',
        valuationNote: 'Analis mulai memangkas proyeksi laba tahun depan seiring turunnya indeks batu bara.',
        options: [
          {
            id: 'bat-k2-a',
            label: 'A',
            actionText: 'Tetap di luar / selesaikan exit; tunggu PBV mendekati atau di bawah rata-rata historis 1,45x',
            outcome: 'optimal',
            baseReturnPct: 3.4,
            cycleMult: 0.025,
            coeMult: 0.1,
            disciplineScore: 95,
            diagnosis: 'Disiplin: menyelamatkan modal dari penurunan lanjutan menuju Rp1.850.',
            playbookRule: 'Selama proyeksi laba masih direvisi turun, jangan buru-buru menganggap koreksi awal murah.',
            linkedTheoryId: 'theory-1051',
          },
          {
            id: 'bat-k2-b',
            label: 'B',
            actionText: 'Hitung ulang valuasi dengan EPS rata-rata 5 tahun (mid-cycle) sebelum mempertimbangkan entri',
            outcome: 'prudent',
            baseReturnPct: 2.3,
            cycleMult: 0.015,
            coeMult: 0.07,
            disciplineScore: 86,
            diagnosis: 'Rapi: mengembalikan fokus ke daya cetak laba normal, bukan rekor boom kemarin.',
            playbookRule: 'Valuasi EV/EBITDA dan EPS rata-rata siklus mencegah jebakan optimisme semu.',
            linkedTheoryId: 'theory-1681',
          },
          {
            id: 'bat-k2-c',
            label: 'C',
            actionText: 'Serok di Rp3.350 karena merasa sudah diskon 25% dari puncak Rp4.450',
            outcome: 'risky',
            baseReturnPct: -2.2,
            cycleMult: -0.025,
            coeMult: -0.08,
            disciplineScore: 34,
            diagnosis: 'Anchoring bias: harga turun dari puncak belum murah bila PBV masih di atas garis tengah.',
            playbookRule: 'Ukur kemurahan terhadap nilai buku dan mid-cycle earnings, bukan puncak lama.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'bat-k2-d',
            label: 'D',
            actionText: 'Averaging down agresif berharap harga langsung balik ke Rp4.450 seperti semester lalu',
            outcome: 'trap',
            baseReturnPct: -4.8,
            cycleMult: -0.04,
            coeMult: -0.12,
            disciplineScore: 10,
            diagnosis: 'Melawan tren siklus: memperbesar risiko saat margin perusahaan terus menyusut.',
            playbookRule: 'Hindari averaging down pada siklikal sebelum tanda penurunan proyeksi laba berhenti.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'bat-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Harga di Rp1.980: PE terlihat tinggi (~8–10x), tapi PBV sudah jatuh mendekati 1,0x!',
        valuationNote: 'Sentimen pasar suram; berita media memprediksi sektor tambang tamat.',
        options: [
          {
            id: 'bat-k3-a',
            label: 'A',
            actionText: 'Mulai riset akumulasi bertahap karena PBV di batas bawah −1 SD memberi margin of safety',
            outcome: 'optimal',
            baseReturnPct: 3.3,
            cycleMult: 0.02,
            coeMult: 0.09,
            disciplineScore: 95,
            diagnosis: 'Kontrarian terukur: inilah sisi lain dari paradoks siklikal—mahal di PE, murah di PBV.',
            playbookRule: 'Saat neraca sehat dan PBV dekat 1,0x, risiko penurunan struktural jauh lebih kecil.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'bat-k3-b',
            label: 'B',
            actionText: 'Pastikan utang rendah dan arus kas positif dulu (F-Score) sebelum mencicil porsi awal',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            cycleMult: 0.015,
            coeMult: 0.06,
            disciplineScore: 88,
            diagnosis: 'Sangat aman: memverifikasi ketahanan bertahan hidup selama musim dingin komoditas.',
            playbookRule: 'Hanya akumulasi siklikal di dasar siklus jika neracanya tahan menghadapi rugi sementara.',
            linkedTheoryId: 'theory-0051',
          },
          {
            id: 'bat-k3-c',
            label: 'C',
            actionText: 'Menolak melirik karena PE terlihat "lebih mahal" dibanding waktu di puncak Rp4.450',
            outcome: 'risky',
            baseReturnPct: -1.4,
            cycleMult: -0.018,
            coeMult: -0.06,
            disciplineScore: 38,
            diagnosis: 'Terjebak indikator terbalik: menggunakan PE untuk membeli di puncak dan menghindari dasar.',
            playbookRule: 'Bandingkan PBV band historis untuk melihat posisi asli dalam siklus.',
            linkedTheoryId: 'theory-1611',
          },
          {
            id: 'bat-k3-d',
            label: 'D',
            actionText: 'Cut loss panik seluruh barang lama di Rp1.980 tepat saat PBV menyentuh lantai historis',
            outcome: 'trap',
            baseReturnPct: -3.9,
            cycleMult: -0.032,
            coeMult: -0.1,
            disciplineScore: 14,
            diagnosis: 'Beli di puncak, jual di dasar: siklus penuh dari jebakan emosi dan salah baca PE.',
            playbookRule: 'Jangan menjual pada kepanikan berita terburuk bila rasio PBV sudah mendiskon krisis.',
            linkedTheoryId: 'theory-0011',
          },
        ],
      },
    ],
  },
  {
    id: 'cyc-nikel-trough-buy',
    shortTitle: 'Paradoks PE Tinggi Dasar Siklus',
    title: 'PE Terlihat 25x di Dasar Siklus Nikel & Logam Industri',
    categoryTag: 'Kontrarian PBV Band',
    difficulty: 'Menengah',
    marketContext: 'Tambang Logam & Smelter · PBV 0,75x',
    whySummary:
      'Saat harga logam tertekan, laba emiten menyusut drastis sehingga PE meledak di atas 20x–30x dan otomatis terbuang dari filter "value investing" pemula. Padahal P/BV berada di −1,5 SD di bawah nilai aset bersih smelter & cadangan.',
    peIllusionText:
      'PE 25x–30x tampak jauh lebih mahal daripada saham defensif blue-chip!',
    pbvRealityText:
      'P/BV jatuh ke 0,75x–0,85x (diskon nilai aset), sementara kapasitas pabrik tetap utuh dan siap menghasilkan lonjakan ROE begitu harga logam berbalik.',
    actionSummary:
      'Pada dasar siklus, cari emiten berneraca kuat yang memiliki PE tampak tinggi namun PBV di batas bawah −1 SD, lalu cicil sabar sambil menunggu sinyal stabilisasi harga acuan.',
    defaultParams: {
      earningsCyclePct: -20,
      costOfEquityPct: 10,
    },
    peBand: { mean: 14, lowBand: 8, highBand: 22 },
    pbvBand: { mean: 1.35, lowBand: 0.8, highBand: 1.95 },
    relatedTheoryIds: ['theory-0001', 'theory-1611', 'theory-0051', 'theory-0571'],
    causalSteps: [
      {
        id: 'nkl-s1',
        stepOrder: 1,
        stageTag: 'Kelebihan Pasokan',
        shortLabel: 'Laba Mini & PE Melonjak',
        title: 'Margin Tertekan Memicu Lonjakan Rasio P/E',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Pembangunan smelter serentak menyebabkan surplus pasokan sementara, menekan laba nyaris ke titik impas.',
        multipleParadox:
          'EPS mengecil membuat PE membumbung tinggi (22x–30x), meski harga saham terus meluncur turun.',
        behavioralTrap:
          'Langsung mencoret saham dari daftar pantau hanya karena angka PE terlihat ekstrem.',
        visualCue: 'PE bertengger di atas band merah sementara PBV justru tenggelam di bawah band hijau.',
        linkedTheoryId: 'theory-1611',
      },
      {
        id: 'nkl-s2',
        stepOrder: 2,
        stageTag: 'Diskon Aset',
        shortLabel: 'PBV 0,75x di Bawah Buku',
        title: 'Kapitalisasi Pasar di Bawah Biaya Pengganti Pabrik',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Pesimisme puncak mendorong harga saham jatuh jauh di bawah nilai wajar aset tetap dan cadangan tambang.',
        multipleParadox:
          'Ritel melihat kerugian kuartalan dan kabur, sedangkan investor siklus melihat P/BV −1,5 SD.',
        behavioralTrap:
          'Menunggu laba pulih 100% dan berita positif penuh sebelum berani mulai meneliti.',
        visualCue: 'Kurva PBV menyentuh lembah terdalam di bawah garis 0,8x.',
        linkedTheoryId: 'theory-0001',
      },
      {
        id: 'nkl-s3',
        stepOrder: 3,
        stageTag: 'Titik Balik',
        shortLabel: 'Pemangkasan Pasokan & Rebound',
        title: 'EPS Pulih Cepat, PE Turun Sendiri Saat Harga Naik',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Produsen berbiaya tinggi berhenti beroperasi sehingga keseimbangan pasokan-permintaan kembali mengetat.',
        multipleParadox:
          'Harga saham sudah naik +40%, tetapi rasio PE justru membaik (turun drastis dari 28x ke 11x)!',
        behavioralTrap:
          'Terlambat sadar atau menjual terlalu cepat saat kembali ke harga modal awal.',
        visualCue: 'Harga dan PBV berbalik naik sementara PE justru terjun menuju garis tengah band.',
        linkedTheoryId: 'theory-0571',
      },
      {
        id: 'nkl-s4',
        stepOrder: 4,
        stageTag: 'Re-Rating',
        shortLabel: 'ROE Normal & Ekspansi PBV',
        title: 'Nilai Pasar Kembali Melampaui Nilai Buku',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Kepercayaan institusi pulih seiring naiknya ROE melampaui biaya modal ekuitas (CoE).',
        multipleParadox:
          'PBV naik melewati 1,4x–1,8x sementara PE tampak nyaman di 8x–11x.',
        behavioralTrap:
          'Mengejar penuh dengan optimisme tinggi tepat ketika siklus mulai masuk fase matang.',
        visualCue: 'PBV kembali mendekati batas atas band sementara PE terlihat tenang.',
        linkedTheoryId: 'theory-0051',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 1180, bookValuePerShare: 1120, baseEps: 72, cycleTag: 'Margin mulai tergerus' },
      { periodIndex: 1, label: 'H2', price: 1080, bookValuePerShare: 1130, baseEps: 58, cycleTag: 'Kelebihan pasokan logam' },
      { periodIndex: 2, label: 'H3', price: 980, bookValuePerShare: 1135, baseEps: 45, cycleTag: 'PE melonjak di atas 22x' },
      { periodIndex: 3, label: 'H4', price: 900, bookValuePerShare: 1140, baseEps: 38, cycleTag: 'Filter PE buang saham ini', eventTag: 'PE Ekstrem' },
      { periodIndex: 4, label: 'H5', price: 860, bookValuePerShare: 1145, baseEps: 36, cycleTag: 'PBV 0,75x di bawah buku!', eventTag: 'Lembah PBV' },
      { periodIndex: 5, label: 'H6', price: 880, bookValuePerShare: 1150, baseEps: 40, cycleTag: 'Produsen mahal tutup operasi' },
      { periodIndex: 6, label: 'H7', price: 940, bookValuePerShare: 1160, baseEps: 48, cycleTag: 'Harga logam mulai stabil' },
      { periodIndex: 7, label: 'H8', price: 1040, bookValuePerShare: 1175, baseEps: 68, cycleTag: 'Titik balik margin kuartalan', eventTag: 'Titik Balik' },
      { periodIndex: 8, label: 'H9', price: 1190, bookValuePerShare: 1195, baseEps: 96, cycleTag: 'Harga naik tapi PE turun!' },
      { periodIndex: 9, label: 'H10', price: 1340, bookValuePerShare: 1220, baseEps: 122, cycleTag: 'Kembali di atas nilai buku' },
      { periodIndex: 10, label: 'H11', price: 1480, bookValuePerShare: 1250, baseEps: 148, cycleTag: 'Analis mulai naikkan target' },
      { periodIndex: 11, label: 'H12', price: 1620, bookValuePerShare: 1280, baseEps: 170, cycleTag: 'ROE melampaui biaya modal' },
      { periodIndex: 12, label: 'H13', price: 1780, bookValuePerShare: 1315, baseEps: 192, cycleTag: 'Re-rating PBV > 1,35x', eventTag: 'Re-Rating' },
      { periodIndex: 13, label: 'H14', price: 1920, bookValuePerShare: 1350, baseEps: 210, cycleTag: 'Sentimen media berubah bullish' },
      { periodIndex: 14, label: 'H15', price: 2040, bookValuePerShare: 1385, baseEps: 224, cycleTag: 'PBV mendekati +1 SD' },
      { periodIndex: 15, label: 'H16', price: 2120, bookValuePerShare: 1410, baseEps: 230, cycleTag: 'Siklus memasuki area matang' },
    ],
    checkpoints: [
      {
        id: 'nkl-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'PBV jatuh ke 0,75x (−1,5 SD) tetapi PE tampak mengerikan di atas 25x–30x!',
        valuationNote: 'Neraca perusahaan tetap sehat dengan rasio utang rendah dan kas cukup untuk 2 tahun.',
        options: [
          {
            id: 'nkl-k1-a',
            label: 'A',
            actionText: 'Mulai cicil akumulasi bertahap memakai tolok ukur PBV bawah dan ketahanan neraca',
            outcome: 'optimal',
            baseReturnPct: 4.0,
            cycleMult: 0.025,
            coeMult: -0.08,
            disciplineScore: 96,
            diagnosis: 'Tajam: inilah inti valuasi siklikal—berani membeli ketika PE tampak mahal tetapi aset didiskon.',
            playbookRule: 'Gunakan PBV dan daya tahan kas, bukan PE, saat menguji emiten di dasar siklus.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'nkl-k1-b',
            label: 'B',
            actionText: 'Masukkan daftar prioritas dan siapkan beli begitu harga logam berhenti mencetak titik rendah baru',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            cycleMult: 0.015,
            coeMult: -0.05,
            disciplineScore: 88,
            diagnosis: 'Disiplin: menghindari menunggu terlalu lama saat siklus datar (dead money).',
            playbookRule: 'Gabungkan diskon PBV dengan sinyal stabilisasi harga komoditas acuan.',
            linkedTheoryId: 'theory-0571',
          },
          {
            id: 'nkl-k1-c',
            label: 'C',
            actionText: 'Abaikan total karena angka PE di atas 25x otomatis dianggap "overvalued"',
            outcome: 'risky',
            baseReturnPct: -1.8,
            cycleMult: -0.02,
            coeMult: 0.06,
            disciplineScore: 34,
            diagnosis: 'Salah alat ukur: menerapkan standar PE saham konsumer ke emiten tambang di dasar siklus.',
            playbookRule: 'Pilih metrik valuasi yang sesuai sifat bisnis, bukan satu rumus untuk semua sektor.',
            linkedTheoryId: 'theory-1611',
          },
          {
            id: 'nkl-k1-d',
            label: 'D',
            actionText: 'Jual rugi seluruh saham di PBV 0,75x karena panik melihat penurunan laba kuartalan',
            outcome: 'trap',
            baseReturnPct: -4.9,
            cycleMult: -0.04,
            coeMult: 0.1,
            disciplineScore: 9,
            diagnosis: 'Kapitulasi di lembah: menyerahkan aset bernilai dengan diskon besar ke tangan sabar.',
            playbookRule: 'Jangan keluar pada puncak pesimisme ketika neraca perusahaan masih kokoh.',
            linkedTheoryId: 'theory-0011',
          },
        ],
      },
      {
        id: 'nkl-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'Harga sudah naik ke Rp1.190, namun PE justru turun drastis mendekati 12x–15x',
        valuationNote: 'Pemulihan margin kuartalan membuat penyebut EPS melebar jauh lebih cepat.',
        options: [
          {
            id: 'nkl-k2-a',
            label: 'A',
            actionText: 'Lengkapi posisi bertahap karena titik balik siklus mulai terkonfirmasi fundamental',
            outcome: 'optimal',
            baseReturnPct: 3.5,
            cycleMult: 0.022,
            coeMult: -0.07,
            disciplineScore: 95,
            diagnosis: 'Tepat: menambah keyakinan saat ROE mulai menanjak mendekati biaya modal.',
            playbookRule: 'Kenaikan harga yang diikuti penurunan PE adalah tanda pemulihan siklus paling sehat.',
            linkedTheoryId: 'theory-0571',
          },
          {
            id: 'nkl-k2-b',
            label: 'B',
            actionText: 'Tahan posisi inti dan geser stop pengaman ke titik impas Rp900–Rp950',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            cycleMult: 0.015,
            coeMult: -0.04,
            disciplineScore: 86,
            diagnosis: 'Aman: mengunci perlindungan risiko sambil memberi ruang untuk re-rating lanjutan.',
            playbookRule: 'Biarkan pemenang siklus berlari sampai PBV mendekati rata-rata atau +1 SD.',
            linkedTheoryId: 'theory-0051',
          },
          {
            id: 'nkl-k2-c',
            label: 'C',
            actionText: 'Jual cepat di Rp1.190 karena merasa sudah lega bisa untung tipis dari lembah Rp860',
            outcome: 'risky',
            baseReturnPct: -1.3,
            cycleMult: -0.018,
            coeMult: 0.05,
            disciplineScore: 40,
            diagnosis: 'Prematur: keluar tepat saat fase re-rating PBV dari 1,0x ke 1,5x baru dimulai.',
            playbookRule: 'Tentukan target keluar berdasarkan pita valuasi dan ROE, bukan rasa lega sesaat.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'nkl-k2-d',
            label: 'D',
            actionText: 'Buka posisi short karena mengira reli +38% dari dasar terlalu cepat tanpa alasan',
            outcome: 'trap',
            baseReturnPct: -4.4,
            cycleMult: -0.035,
            coeMult: 0.09,
            disciplineScore: 12,
            diagnosis: 'Melawan pemulihan laba nyata: saham melaju terus hingga melampaui Rp2.000.',
            playbookRule: 'Jangan melawan pemulihan siklus yang didukung perbaikan margin riil.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'nkl-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'Media mulai ramai bullish! Harga di Rp1.920, PBV naik ke ~1,42x sementara PE nyaman ~9–11x',
        valuationNote: 'Ekspektasi pertumbuhan jangka panjang sudah banyak terharga di pasar.',
        options: [
          {
            id: 'nkl-k3-a',
            label: 'A',
            actionText: 'Kawal ketat dengan trailing stop dan siapkan ambil profit bertahap saat PBV mendekati +1 SD',
            outcome: 'optimal',
            baseReturnPct: 3.1,
            cycleMult: 0.02,
            coeMult: -0.05,
            disciplineScore: 95,
            diagnosis: 'Cerdas dan matang: menikmati re-rating penuh tanpa terjebak keserakahan puncak siklus.',
            playbookRule: 'Di atas mean PBV band, disiplin pengamanan profit lebih penting daripada FOMO.',
            linkedTheoryId: 'theory-1611',
          },
          {
            id: 'nkl-k3-b',
            label: 'B',
            actionText: 'Ambil profit parsial 35% untuk memulangkan modal kerja dan sisanya ikut arus tren',
            outcome: 'prudent',
            baseReturnPct: 2.4,
            cycleMult: 0.015,
            coeMult: -0.03,
            disciplineScore: 87,
            diagnosis: 'Seimbang: mengunci keuntungan besar sambil menjaga ketenangan jika siklus berlanjut.',
            playbookRule: 'Ambil untung bertahap sejalan naiknya optimisme media.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'nkl-k3-c',
            label: 'C',
            actionText: 'Menambah pembelian besar karena sekarang PE tampak sangat "murah dan meyakinkan"',
            outcome: 'risky',
            baseReturnPct: -1.9,
            cycleMult: -0.022,
            coeMult: 0.06,
            disciplineScore: 34,
            diagnosis: 'Terbalik waktu: menaikkan harga rata-rata drastis saat diskon aset sudah hilang.',
            playbookRule: 'Jangan membeli ukuran terbesar Anda setelah siklus sudah berjalan jauh ke atas.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'nkl-k3-d',
            label: 'D',
            actionText: 'Pakai margin penuh dengan target harga 3x lipat lagi mengikuti narasi supercycle selamanya',
            outcome: 'trap',
            baseReturnPct: -4.2,
            cycleMult: -0.038,
            coeMult: 0.1,
            disciplineScore: 10,
            diagnosis: 'Kesalahan berulang: setiap siklus komoditas pasti memiliki batas pasokan dan koreksi.',
            playbookRule: 'Kalimat "kali ini berbeda" hampir selalu menjadi tanda bahaya di pasar siklikal.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
    ],
  },
  {
    id: 'cyc-properti-pbv-discount',
    shortTitle: 'Diskon PBV Properti & Bunga',
    title: 'PBV 0,4x Properti: Diskon Nyata atau Jebakan Biaya Modal?',
    categoryTag: 'PBV vs Suku Bunga',
    difficulty: 'Menengah',
    marketContext: 'Pengembang Properti · Suku Bunga Tinggi',
    whySummary:
      'Banyak saham properti di BEI diperdagangkan di PBV 0,35x–0,50x selama bertahun-tahun. Diskon besar itu bukan otomatis salah harga, melainkan cerminan ROE yang jauh di bawah biaya modal (CoE) saat suku bunga tinggi menahan permintaan KPR.',
    peIllusionText:
      'PBV 0,40x terlihat seperti diskon 60% yang pasti akan segera kembali ke 1,0x!',
    pbvRealityText:
      'Menurut Gordon P/B, jika ROE hanya 4–5% sedangkan biaya modal ekuitas (CoE) 11%, maka nilai PBV wajarnya memang rendah — hingga suku bunga turun dan ROE kembali tumbuh.',
    actionSummary:
      'Jangan membeli saham ber-PBV murah tanpa membandingkan ROE terhadap biaya modal (CoE); tunggu katalis penurunan bunga atau kenaikan marketing sales nyata.',
    defaultParams: {
      earningsCyclePct: -5,
      costOfEquityPct: 12,
    },
    peBand: { mean: 11.5, lowBand: 7.5, highBand: 16.5 },
    pbvBand: { mean: 0.72, lowBand: 0.4, highBand: 1.1 },
    relatedTheoryIds: ['theory-1721', 'theory-1791', 'theory-0061', 'theory-2691'],
    causalSteps: [
      {
        id: 'prp-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Diskon',
        shortLabel: 'PBV 0,42x Terlihat Gratis',
        title: 'Jebakan "Murah di Atas Kertas" Tanpa Cek ROE',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Nilai tanah tercatat di buku besar (BVPS) tampak jauh lebih tinggi dari harga pasar, menciptakan diskon visual memukau.',
        multipleParadox:
          'Namun aset tanah tidak menghasilkan kas cepat bila suku bunga KPR mahal dan inventaris lambat terserap.',
        behavioralTrap:
          'Membeli hanya karena kata "PBV di bawah 0,5x pasti murah" tanpa memeriksa laju ROE vs CoE.',
        visualCue: 'PBV terjebak datar dekat 0,4x di bawah garis nilai wajar Gordon selama berkuartal-kuartal.',
        linkedTheoryId: 'theory-1721',
      },
      {
        id: 'prp-s2',
        stepOrder: 2,
        stageTag: 'Beban Bunga',
        shortLabel: 'ROE < CoE Tahan Re-Rating',
        title: 'Modal Mati Selama Suku Bunga Tetap Tinggi',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Beban bunga obligasi/bank menggerus laba bersih sementara pembeli rumah menunda transaksi.',
        multipleParadox:
          'PBV tetap tertekan rendah dan PE merangkak naik karena laba stagnan.',
        behavioralTrap:
          'Terus averaging down karena yakin tahun depan pasti kembali ke PBV 1,0x.',
        visualCue: 'Harga mendatar lemah sementara selisih antara ROE dan biaya modal tetap negatif.',
        linkedTheoryId: 'theory-0061',
      },
      {
        id: 'prp-s3',
        stepOrder: 3,
        stageTag: 'Katalis Makro',
        shortLabel: 'Suku Bunga Turun & Sales Naik',
        title: 'Kombinasi Penurunan CoE dan Pemulihan Margin',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Pelonggaran moneter menurunkan beban utang sekaligus menghidupkan kembali permintaan KPR dan pra-penjualan.',
        multipleParadox:
          'Nilai wajar PBV Gordon naik tajam bahkan sebelum ROE memuncak penuh.',
        behavioralTrap:
          'Menjual bosan di harga datar tepat sebelum sinyal pemangkasan suku bunga pertama.',
        visualCue: 'PBV mulai menembus rata-rata band sementara PE justru stabil membaik.',
        linkedTheoryId: 'theory-1791',
      },
      {
        id: 'prp-s4',
        stepOrder: 4,
        stageTag: 'Re-Rating',
        shortLabel: 'Normalisasi ke 0,85x–1,0x',
        title: 'Diskon Menyempit Seiring Ekspansi ROE',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Ketika pengembang kembali menghasilkan ROE di dekat atau di atas CoE, pasar mulai menghargai ulang nilai buku asetnya.',
        multipleParadox:
          'Kenaikan harga paling besar terjadi di awal transisi dari pesimisme ke normalisasi.',
        behavioralTrap:
          'Baru berani masuk penuh setelah berita pemangkasan bunga selesai dan PBV sudah mendekati +1 SD.',
        visualCue: 'Kedua grafik bergerak konstruktif mendekati batas atas band historis.',
        linkedTheoryId: 'theory-2691',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 540, bookValuePerShare: 1200, baseEps: 48, cycleTag: 'Bunga tinggi tahan sales' },
      { periodIndex: 1, label: 'H2', price: 515, bookValuePerShare: 1210, baseEps: 44, cycleTag: 'PBV 0,43x stagnan' },
      { periodIndex: 2, label: 'H3', price: 495, bookValuePerShare: 1220, baseEps: 42, cycleTag: 'Beban bunga tekan margin' },
      { periodIndex: 3, label: 'H4', price: 480, bookValuePerShare: 1225, baseEps: 39, cycleTag: 'Dead money · ritel bosan', eventTag: 'PBV 0,39x' },
      { periodIndex: 4, label: 'H5', price: 485, bookValuePerShare: 1235, baseEps: 40, cycleTag: 'ROE masih di bawah CoE' },
      { periodIndex: 5, label: 'H6', price: 500, bookValuePerShare: 1245, baseEps: 44, cycleTag: 'Insentif PPN DTP diuji' },
      { periodIndex: 6, label: 'H7', price: 525, bookValuePerShare: 1260, baseEps: 50, cycleTag: 'Pra-penjualan mulai membaik' },
      { periodIndex: 7, label: 'H8', price: 575, bookValuePerShare: 1280, baseEps: 60, cycleTag: 'Sinyal potong suku bunga!', eventTag: 'Katalis Bunga' },
      { periodIndex: 8, label: 'H9', price: 660, bookValuePerShare: 1300, baseEps: 72, cycleTag: 'Arus institusi mulai masuk' },
      { periodIndex: 9, label: 'H10', price: 740, bookValuePerShare: 1325, baseEps: 85, cycleTag: 'Beban utang mulai turun' },
      { periodIndex: 10, label: 'H11', price: 820, bookValuePerShare: 1355, baseEps: 98, cycleTag: 'PBV tembus rata-rata band' },
      { periodIndex: 11, label: 'H12', price: 890, bookValuePerShare: 1385, baseEps: 110, cycleTag: 'KPR tumbuh dua digit' },
      { periodIndex: 12, label: 'H13', price: 960, bookValuePerShare: 1415, baseEps: 120, cycleTag: 'ROE dekati biaya modal' },
      { periodIndex: 13, label: 'H14', price: 1020, bookValuePerShare: 1445, baseEps: 128, cycleTag: 'Analis naikkan RNAV target', eventTag: 'Re-Rating' },
      { periodIndex: 14, label: 'H15', price: 1080, bookValuePerShare: 1475, baseEps: 134, cycleTag: 'PBV sentuh 0,73x–0,85x' },
      { periodIndex: 15, label: 'H16', price: 1120, bookValuePerShare: 1500, baseEps: 138, cycleTag: 'Normalisasi valuasi selesai' },
    ],
    checkpoints: [
      {
        id: 'prp-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'PBV 0,39x terlihat sangat murah, tapi suku bunga tinggi menekan ROE di bawah 4%',
        valuationNote: 'Coba geser slider Biaya Modal (CoE) ke bawah vs atas untuk melihat pergeseran nilai wajar Gordon P/B.',
        options: [
          {
            id: 'prp-k1-a',
            label: 'A',
            actionText: 'Tunggu katalis pelonggaran bunga & pulihnya marketing sales sebelum masuk penuh',
            outcome: 'optimal',
            baseReturnPct: 3.6,
            cycleMult: 0.02,
            coeMult: -0.1,
            disciplineScore: 95,
            diagnosis: 'Cerdas: menghindarkan modal terparkir mati selama spread ROE − CoE masih negatif.',
            playbookRule: 'PBV rendah tanpa katalis ROE atau suku bunga sering berubah menjadi jebakan waktu.',
            linkedTheoryId: 'theory-1721',
          },
          {
            id: 'prp-k1-b',
            label: 'B',
            actionText: 'Pantau pengembang berutang rendah dengan recurring income sambil siapkan porsi kecil',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            cycleMult: 0.015,
            coeMult: -0.06,
            disciplineScore: 87,
            diagnosis: 'Terukur: kualitas neraca dan arus kas sewa melindungi modal di era bunga tinggi.',
            playbookRule: 'Utamakan properti dengan arus kas berulang saat biaya utang sedang mahal.',
            linkedTheoryId: 'theory-0061',
          },
          {
            id: 'prp-k1-c',
            label: 'C',
            actionText: 'All-in sekarang hanya karena diskon 60% dari nilai buku (PBV 0,39x)',
            outcome: 'risky',
            baseReturnPct: -1.8,
            cycleMult: -0.02,
            coeMult: 0.08,
            disciplineScore: 34,
            diagnosis: 'Mengabaikan biaya waktu: diskon besar dapat bertahan bertahun-tahun bila bunga tetap tinggi.',
            playbookRule: 'Bandingkan PBV dengan ROE dan biaya modal sebelum menyebutnya salah harga.',
            linkedTheoryId: 'theory-2691',
          },
          {
            id: 'prp-k1-d',
            label: 'D',
            actionText: 'Pilih pengembang berutang paling besar dengan harapan pantulan paling liar',
            outcome: 'trap',
            baseReturnPct: -4.6,
            cycleMult: -0.035,
            coeMult: 0.14,
            disciplineScore: 10,
            diagnosis: 'Berbahaya: leverage tinggi di era bunga tinggi rawan memicu gagal bayar atau dilusi rights issue.',
            playbookRule: 'Jangan pernah mengambil risiko kebangkrutan demi mengejar diskon PBV.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'prp-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Sinyal pemangkasan suku bunga pertama muncul & marketing sales berbalik naik!',
        valuationNote: 'Harga baru mulai beranjak ke Rp575 (PBV 0,45x) dengan PE mulai turun.',
        options: [
          {
            id: 'prp-k2-a',
            label: 'A',
            actionText: 'Masuk bertahap sekarang karena katalis ROE dan penurunan CoE mulai sejalan',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            cycleMult: 0.025,
            coeMult: -0.12,
            disciplineScore: 96,
            diagnosis: 'Tepat momentum: Anda mendapat diskon PBV sekaligus pemicu re-rating nyata.',
            playbookRule: 'Kombinasi PBV bawah + katalis makro adalah sinyal masuk paling bernilai.',
            linkedTheoryId: 'theory-1791',
          },
          {
            id: 'prp-k2-b',
            label: 'B',
            actionText: 'Masuk 50% alokasi dulu dan tambah sisanya saat laporan penjualan kuartal berikut rilis',
            outcome: 'prudent',
            baseReturnPct: 2.7,
            cycleMult: 0.015,
            coeMult: -0.07,
            disciplineScore: 86,
            diagnosis: 'Rapi: membagi risiko jika pemangkasan bunga ternyata tertunda.',
            playbookRule: 'Gunakan entri bertahap saat mengonfirmasi titik balik kebijakan moneter.',
            linkedTheoryId: 'theory-0571',
          },
          {
            id: 'prp-k2-c',
            label: 'C',
            actionText: 'Menolak masuk karena masih trauma saham sempat mendatar lama di Rp480',
            outcome: 'risky',
            baseReturnPct: -1.3,
            cycleMult: -0.016,
            coeMult: 0.05,
            disciplineScore: 40,
            diagnosis: 'Bias masa lalu: melewatkan fase re-rating tercepat saat kondisi makro berubah.',
            playbookRule: 'Evaluasi ulang saham begitu variabel makro utamanya bergeser.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'prp-k2-d',
            label: 'D',
            actionText: 'Jual impas seluruh posisi lama tepat di Rp575 karena lega akhirnya naik sedikit',
            outcome: 'trap',
            baseReturnPct: -3.5,
            cycleMult: -0.03,
            coeMult: 0.08,
            disciplineScore: 16,
            diagnosis: 'Disposition effect klasik: keluar tepat saat tren re-rating bunga turun baru mulai.',
            playbookRule: 'Jangan menjual pemenang baru hanya karena lega kembali ke harga modal.',
            linkedTheoryId: 'theory-0011',
          },
        ],
      },
      {
        id: 'prp-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'Reli tembus Rp1.020 (PBV > 0,7x); berita properti cerah penuh di semua media',
        valuationNote: 'Sebagian besar efek penurunan suku bunga sudah terefleksi di harga.',
        options: [
          {
            id: 'prp-k3-a',
            label: 'A',
            actionText: 'Kawal dengan trailing stop atau pangkas sebagian profit di atas PBV rata-rata band',
            outcome: 'optimal',
            baseReturnPct: 2.9,
            cycleMult: 0.018,
            coeMult: -0.06,
            disciplineScore: 94,
            diagnosis: 'Disiplin penuh: mengunci keuntungan besar sejalan berkurangnya diskon terhadap nilai wajar.',
            playbookRule: 'Saat diskon PBV sudah menutup, alihkan fokus ke perlindungan profit dan ROE lanjutan.',
            linkedTheoryId: 'theory-2691',
          },
          {
            id: 'prp-k3-b',
            label: 'B',
            actionText: 'Tahan sebagian saham ber-recurring income terbaik dan rebalance sisanya',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            cycleMult: 0.012,
            coeMult: -0.04,
            disciplineScore: 86,
            diagnosis: 'Seimbang: tetap memiliki kualitas inti tanpa terlalu terkonsentrasi di akhir reli.',
            playbookRule: 'Rebalancing menjaga portofolio tetap kokoh menghadapi perubahan arah bunga.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'prp-k3-c',
            label: 'C',
            actionText: 'Baru mulai membeli penuh di Rp1.020 setelah yakin tren sudah jelas naik',
            outcome: 'risky',
            baseReturnPct: -1.7,
            cycleMult: -0.02,
            coeMult: 0.06,
            disciplineScore: 34,
            diagnosis: 'Terlambat: margin of safety jauh menipis dibandingkan fase Rp500–Rp575.',
            playbookRule: 'Jangan mengejar penuh saham siklikal ketika diskon PBV sudah hampir habis.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'prp-k3-d',
            label: 'D',
            actionText: 'Menaikkan target ke PBV 2,0x memakai margin karena yakin era bunga rendah abadi',
            outcome: 'trap',
            baseReturnPct: -4.1,
            cycleMult: -0.035,
            coeMult: 0.1,
            disciplineScore: 10,
            diagnosis: 'Kesalahan ekstrapolasi: tidak ada siklus kredit yang bertahan satu arah selamanya.',
            playbookRule: 'Selalu uji sensitivitas valuasi jika suku bunga naik kembali 1–2%.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
    ],
  },
  {
    id: 'cyc-bank-pbv-roe',
    shortTitle: 'Bank: P/BV Band vs ROE',
    title: 'Menilai Bank Siklikal dengan Gordon P/B vs P/E',
    categoryTag: 'Studi Pembanding Bank',
    difficulty: 'Lanjutan',
    marketContext: 'Perbankan Besar · Koreksi Kualitas Kredit',
    whySummary:
      'Untuk saham bank, aset utamanya bersifat finansial sehingga P/BV yang dipasangkan dengan ROE (model Gordon P/B) jauh lebih jujur dibanding P/E saja. Anda belajar membedakan koreksi makro sementara dari kerusakan modal akibat NPL.',
    peIllusionText:
      'Saat biaya pencadangan naik sesaat, PE melebar dan memicu ketakutan seolah bisnis inti bank runtuh.',
    pbvRealityText:
      'Selama ROE struktural bertahan jauh di atas biaya modal (CoE), penurunan PBV menuju −1 SD justru menciptakan peluang compounding langka.',
    actionSummary:
      'Gunakan grafik P/BV band bersama selisih (ROE − CoE) untuk memutuskan apakah koreksi saham bank adalah peluang akumulasi atau sinyal bahaya kredit.',
    defaultParams: {
      earningsCyclePct: 0,
      costOfEquityPct: 10,
    },
    peBand: { mean: 14.5, lowBand: 11, highBand: 18 },
    pbvBand: { mean: 2.35, lowBand: 1.75, highBand: 2.95 },
    relatedTheoryIds: ['theory-2691', 'theory-0061', 'theory-0001', 'theory-1131'],
    causalSteps: [
      {
        id: 'bnk-s1',
        stepOrder: 1,
        stageTag: 'Premi Tinggi',
        shortLabel: 'ROE Kuat & PBV +1 SD',
        title: 'Efisiensi Modal Tinggi Membenarkan PBV Premium',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Bank berdana murah (CASA tinggi) menjaga margin bunga bersih sehingga ROE stabil di kisaran 16–19%.',
        multipleParadox:
          'PBV 2,8x tetap wajar selama spread ROE terhadap CoE tetap besar dan berkelanjutan.',
        behavioralTrap:
          'Menilai bank kualitas unggul "mahal" semata-mata karena PBV-nya di atas 2,0x dibanding bank kecil.',
        visualCue: 'PBV dan PE bergerak seirama di paruh atas pita band historis.',
        linkedTheoryId: 'theory-2691',
      },
      {
        id: 'bnk-s2',
        stepOrder: 2,
        stageTag: 'Pencadangan',
        shortLabel: 'Koreksi Sementara ke −1 SD',
        title: 'Lonjakan Cadangan Kredit Menekan Laba Jangka Pendek',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Perlambatan makro membuat bank bersikap konservatif menaikkan pencadangan (CKPN) sehingga EPS kuartalan melandai.',
        multipleParadox:
          'Harga turun lebih cepat ke PBV −1 SD (1,8x) meski permodalan CAR dan rasio CASA tidak rusak.',
        behavioralTrap:
          'Panik menjual bank inti di dekat batas bawah PBV band karena berita kenaikan pencadangan.',
        visualCue: 'Garis PBV menyelam ke batas bawah band hijau sementara BVPS tetap bertumbuh.',
        linkedTheoryId: 'theory-0061',
      },
      {
        id: 'bnk-s3',
        stepOrder: 3,
        stageTag: 'Pemulihan',
        shortLabel: 'Normalisasi CKPN & Dividen',
        title: 'Kualitas Kredit Membaik, Laba Melompat Bersih',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Begitu restrukturisasi selesai, beban pencadangan turun dan laba bersih kembali tumbuh ke rekor baru.',
        multipleParadox:
          'PBV kembali ke rata-rata band 2,35x sambil didorong pertumbuhan nilai buku.',
        behavioralTrap:
          'Menunggu konfirmasi penuh saat harga sudah jauh melampaui garis tengah band.',
        visualCue: 'Kurva PBV memantul naik dari −1 SD dengan dukungan EPS yang kembali menguat.',
        linkedTheoryId: 'theory-1131',
      },
      {
        id: 'bnk-s4',
        stepOrder: 4,
        stageTag: 'Compounding',
        shortLabel: 'Nilai Buku & Harga Naik Bersama',
        title: 'Keunggulan Bank Unggul di Atas Siklus',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Berbeda dari komoditas murni, bank unggul menggandakan nilai buku (BVPS) tiap tahun lewat laba ditahan.',
        multipleParadox:
          'Meski PBV tidak menembus rekor +2 SD, kenaikan harga tetap tinggi berkat naiknya BVPS.',
        behavioralTrap:
          'Terburu-buru keluar hanya karena harga sudah melewati puncak lama padahal nilai bukunya jauh lebih besar.',
        visualCue: 'Nilai buku naik konsisten mengangkat batas wajar harga ke tingkat baru.',
        linkedTheoryId: 'theory-0001',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 9600, bookValuePerShare: 3400, baseEps: 610, cycleTag: 'PBV ~2,8x · ROE sehat' },
      { periodIndex: 1, label: 'H2', price: 9400, bookValuePerShare: 3460, baseEps: 615, cycleTag: 'Kenaikan bunga global' },
      { periodIndex: 2, label: 'H3', price: 8900, bookValuePerShare: 3520, baseEps: 590, cycleTag: 'Arus asing keluar sementara' },
      { periodIndex: 3, label: 'H4', price: 8200, bookValuePerShare: 3580, baseEps: 540, cycleTag: 'Pencadangan CKPN naik' },
      { periodIndex: 4, label: 'H5', price: 7450, bookValuePerShare: 3640, baseEps: 490, cycleTag: 'Sentimen makro pesimis' },
      { periodIndex: 5, label: 'H6', price: 6900, bookValuePerShare: 3710, baseEps: 470, cycleTag: 'PBV ~1,86x mendekati −1 SD!', eventTag: 'Area −1 SD' },
      { periodIndex: 6, label: 'H7', price: 7100, bookValuePerShare: 3780, baseEps: 505, cycleTag: 'CAR kuat, CASA tetap stabil' },
      { periodIndex: 7, label: 'H8', price: 7650, bookValuePerShare: 3860, baseEps: 560, cycleTag: 'Beban kredit melandai' },
      { periodIndex: 8, label: 'H9', price: 8300, bookValuePerShare: 3940, baseEps: 615, cycleTag: 'Pemulihan arus dana asing', eventTag: 'Normalisasi' },
      { periodIndex: 9, label: 'H10', price: 8950, bookValuePerShare: 4030, baseEps: 655, cycleTag: 'Kembali mendekati mean PBV' },
      { periodIndex: 10, label: 'H11', price: 9500, bookValuePerShare: 4120, baseEps: 690, cycleTag: 'BVPS tembus Rp4.100' },
      { periodIndex: 11, label: 'H12', price: 10100, bookValuePerShare: 4210, baseEps: 725, cycleTag: 'Laba bersih cetak rekor' },
      { periodIndex: 12, label: 'H13', price: 10650, bookValuePerShare: 4300, baseEps: 755, cycleTag: 'Dividen naik konsisten', eventTag: 'Compounding' },
      { periodIndex: 13, label: 'H14', price: 11100, bookValuePerShare: 4390, baseEps: 780, cycleTag: 'PBV tetap disiplin di mean' },
      { periodIndex: 14, label: 'H15', price: 11450, bookValuePerShare: 4480, baseEps: 805, cycleTag: 'Nilai buku dorong harga' },
      { periodIndex: 15, label: 'H16', price: 11800, bookValuePerShare: 4570, baseEps: 830, cycleTag: 'Tren jangka panjang sehat' },
    ],
    checkpoints: [
      {
        id: 'bnk-k1',
        code: 'K1',
        periodIndex: 5,
        headline: 'PBV turun mendekati −1 SD (1,86x) karena kenaikan pencadangan CKPN sementara',
        valuationNote: 'Rasio CASA dan kecukupan modal CAR tetap kuat; ROE struktural tetap di atas CoE.',
        options: [
          {
            id: 'bnk-k1-a',
            label: 'A',
            actionText: 'Cicil bertahap bank inti ini karena PBV −1 SD di atas fondasi ROE struktural yang utuh',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            cycleMult: 0.02,
            coeMult: -0.09,
            disciplineScore: 96,
            diagnosis: 'Cerdas: memanfaatkan koreksi makro sementara pada bisnis ber-ROE tinggi.',
            playbookRule: 'PBV −1 SD pada bank ber-CASA tinggi dan CAR kuat adalah zona compounding klasik.',
            linkedTheoryId: 'theory-2691',
          },
          {
            id: 'bnk-k1-b',
            label: 'B',
            actionText: 'Verifikasi tren NPL 2 kuartal beruntun sambil membangun porsi awal terukur',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            cycleMult: 0.014,
            coeMult: -0.06,
            disciplineScore: 89,
            diagnosis: 'Sangat hati-hati: memastikan lonjakan CKPN bersifat sementara, bukan krisis kredit sistemik.',
            playbookRule: 'Selalu cek tren kredit bermasalah sebelum menambah alokasi besar pada perbankan.',
            linkedTheoryId: 'theory-0061',
          },
          {
            id: 'bnk-k1-c',
            label: 'C',
            actionText: 'Menolak membeli karena PBV 1,86x terlihat tetap lebih mahal dibanding bank kecil ber-PBV 0,6x',
            outcome: 'risky',
            baseReturnPct: -1.5,
            cycleMult: -0.015,
            coeMult: 0.06,
            disciplineScore: 36,
            diagnosis: 'Salah banding: bank ber-ROE tinggi pantas ber-PBV lebih mahal daripada bank ber-ROE 4%.',
            playbookRule: 'Jangan membandingkan PBV antar-bank tanpa menyertakan perbedaan ROE masing-masing.',
            linkedTheoryId: 'theory-2691',
          },
          {
            id: 'bnk-k1-d',
            label: 'D',
            actionText: 'Cut loss panik di Rp6.900 tepat saat arus keluar asing memuncak',
            outcome: 'trap',
            baseReturnPct: -4.2,
            cycleMult: -0.032,
            coeMult: 0.1,
            disciplineScore: 10,
            diagnosis: 'Emosional: menjual bank unggulan di diskon terbaik sepanjang siklus.',
            playbookRule: 'Gunakan model Gordon P/B agar tetap rasional saat berita makro sementara memburuk.',
            linkedTheoryId: 'theory-0011',
          },
        ],
      },
      {
        id: 'bnk-k2',
        code: 'K2',
        periodIndex: 9,
        headline: 'Harga pulih ke Rp8.950 (PBV ~2,22x dekat mean) seiring normalisasi CKPN',
        valuationNote: 'Nilai buku terus naik dari Rp3.710 menjadi Rp4.030 per lembar.',
        options: [
          {
            id: 'bnk-k2-a',
            label: 'A',
            actionText: 'Pertahankan posisi inti dan biarkan compounding BVPS + dividen bekerja',
            outcome: 'optimal',
            baseReturnPct: 3.1,
            cycleMult: 0.018,
            coeMult: -0.06,
            disciplineScore: 95,
            diagnosis: 'Matang: memahami perbedaan antara siklikal murni dengan compounding bank berkualitas.',
            playbookRule: 'Selama ROE jauh di atas CoE, nilai buku yang naik terus mengangkat harga wajar.',
            linkedTheoryId: 'theory-1131',
          },
          {
            id: 'bnk-k2-b',
            label: 'B',
            actionText: 'Rebalance tipis bila bobot satu saham sudah melewati batas diversifikasi portofolio',
            outcome: 'prudent',
            baseReturnPct: 2.3,
            cycleMult: 0.012,
            coeMult: -0.04,
            disciplineScore: 87,
            diagnosis: 'Disiplin risiko: menjaga komposisi portofolio tetap seimbang.',
            playbookRule: 'Pangkas karena manajemen porsi, bukan karena takut nilai wajar tidak tumbuh.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'bnk-k2-c',
            label: 'C',
            actionText: 'Jual habis seluruh saham di Rp8.950 karena mengira tidak mungkin menembus puncak lama Rp9.600',
            outcome: 'risky',
            baseReturnPct: -1.4,
            cycleMult: -0.016,
            coeMult: 0.05,
            disciplineScore: 38,
            diagnosis: 'Bias jangkar: mengabaikan pertumbuhan nilai buku (BVPS) yang sudah jauh lebih tinggi.',
            playbookRule: 'Nilai puncak lama tidak lagi relevan ketika modal per saham telah meningkat signifikan.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'bnk-k2-d',
            label: 'D',
            actionText: 'Tukar ke saham gorengan karena pertumbuhan bank terasa terlalu tenang',
            outcome: 'trap',
            baseReturnPct: -3.6,
            cycleMult: -0.03,
            coeMult: 0.08,
            disciplineScore: 14,
            diagnosis: 'Bosan yang mahal: menukar pertumbuhan stabil terukur demi risiko spekulatif.',
            playbookRule: 'Imbal hasil konsisten tidak perlu terasa mendebarkan setiap hari.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'bnk-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'Harga cetak rekor baru Rp11.100, namun PBV tetap wajar ~2,53x berkat BVPS Rp4.390',
        valuationNote: 'Berbeda dari komoditas boom, rasio valuasi tetap berada di dalam pita wajar.',
        options: [
          {
            id: 'bnk-k3-a',
            label: 'A',
            actionText: 'Lanjutkan hold berdisiplin sambil mengevaluasi ROE vs CoE tiap kuartal',
            outcome: 'optimal',
            baseReturnPct: 2.8,
            cycleMult: 0.016,
            coeMult: -0.05,
            disciplineScore: 95,
            diagnosis: 'Perspektif jangka panjang yang tepat: rekor harga bukan otomatis gelembung bila BVPS ikut naik.',
            playbookRule: 'Bedakan rekor harga akibat ekspansi kelipatan vs akibat pertumbuhan nilai buku.',
            linkedTheoryId: 'theory-2691',
          },
          {
            id: 'bnk-k3-b',
            label: 'B',
            actionText: 'Reinvestasi dividen secara selektif hanya saat PBV kembali menyentuh di bawah garis tengah',
            outcome: 'prudent',
            baseReturnPct: 2.1,
            cycleMult: 0.01,
            coeMult: -0.03,
            disciplineScore: 88,
            diagnosis: 'Cerdas: menjaga disiplin harga pembelian sambil mempertahankan inti portofolio.',
            playbookRule: 'Simpan posisi inti di atas rata-rata, tambah baru di bawah rata-rata band.',
            linkedTheoryId: 'theory-1131',
          },
          {
            id: 'bnk-k3-c',
            label: 'C',
            actionText: 'Menjual semua hanya karena angkanya terlihat "sudah tembus Rp11.000"',
            outcome: 'risky',
            baseReturnPct: -1.3,
            cycleMult: -0.015,
            coeMult: 0.05,
            disciplineScore: 40,
            diagnosis: 'Ilusi angka bulat: mengabaikan rasio valuasi sehat yang menopang harga.',
            playbookRule: 'Selalu pakai rasio terhadap buku dan laba, bukan nominal rupiah semata.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'bnk-k3-d',
            label: 'D',
            actionText: 'Leverage besar di atas mean band karena yakin perbankan kebal terhadap perlambatan siklus',
            outcome: 'trap',
            baseReturnPct: -3.2,
            cycleMult: -0.028,
            coeMult: 0.08,
            disciplineScore: 16,
            diagnosis: 'Terlalu yakin: bahkan bank terbaik pun tetap menghadapi siklus kenaikan CKPN.',
            playbookRule: 'Jangan pernah menggunakan utang margin untuk mengejar saham berkualitas.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
    ],
  },
];

export function getCyclicalScenarioById(id: string): CyclicalValuationScenario {
  return (
    CYCLICAL_VALUATION_SCENARIOS.find((s) => s.id === id) ??
    CYCLICAL_VALUATION_SCENARIOS[0]
  );
}

export function computeCyclicalValuationSummary(
  scenario: CyclicalValuationScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: CyclicalValuationParams
): CyclicalValuationRunSummary {
  const safeCycle = clamp(Math.round(params.earningsCyclePct), -50, 50);
  const safeCoe = clamp(params.costOfEquityPct, 6, 14);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  const cycleMult = clamp(1 + safeCycle / 100, 0.45, 1.85);
  const gRate = 0.03; // conservative terminal growth 3%
  const coeDec = safeCoe / 100;

  // Cyclical Gordon P/B blends spot ROE with mid-cycle average ROE so temporary
  // commodity spikes or troughs do not pin the perpetual fair P/B at its clamp.
  const midCycleRoeDec =
    scenario.timeline.reduce(
      (acc, pt) => acc + Math.max(10, round2(pt.baseEps * cycleMult)) / Math.max(1, pt.bookValuePerShare),
      0
    ) / Math.max(1, scenario.timeline.length);

  const simulatedTimeline: SimulatedCyclicalPoint[] = scenario.timeline.map((pt) => {
    const adjustedEps = Math.max(10, round2(pt.baseEps * cycleMult));
    const peRatio = round2(pt.price / Math.max(1, adjustedEps));
    const pbvRatio = round2(pt.price / Math.max(1, pt.bookValuePerShare));
    const roePct = round2((adjustedEps / Math.max(1, pt.bookValuePerShare)) * 100);
    const roeDec = roePct / 100;
    const sustainableRoeDec = clamp(roeDec * 0.3 + midCycleRoeDec * 0.7, 0.055, 0.24);
    const rawGordon = (sustainableRoeDec - gRate) / Math.max(0.025, coeDec - gRate);
    const fairPbvGordon = round2(clamp(rawGordon, 0.25, 3.8));
    return {
      ...pt,
      adjustedEps,
      peRatio,
      pbvRatio,
      roePct,
      fairPbvGordon,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];
  const currentPe = currentPt.peRatio;
  const currentPbv = currentPt.pbvRatio;
  const currentRoePct = currentPt.roePct;
  const currentFairPbv = currentPt.fairPbvGordon;

  const pePositionLabel =
    currentPe <= scenario.peBand.lowBand
      ? 'Rendah (≤ −1 SD)'
      : currentPe >= scenario.peBand.highBand
        ? 'Tinggi (≥ +1 SD)'
        : 'Tengah Band';

  const pbvPositionLabel =
    currentPbv <= scenario.pbvBand.lowBand
      ? 'Murah (≤ −1 SD)'
      : currentPbv >= scenario.pbvBand.highBand
        ? 'Mahal (≥ +1 SD)'
        : 'Tengah Band';

  const peLooksCheapButPbvExpensive =
    currentPe <= scenario.peBand.lowBand * 1.1 && currentPbv >= scenario.pbvBand.highBand * 0.92;
  const peLooksExpensiveButPbvCheap =
    currentPe >= scenario.peBand.highBand * 0.9 && currentPbv <= scenario.pbvBand.lowBand * 1.15;

  const paradoxDetected = peLooksCheapButPbvExpensive || peLooksExpensiveButPbvCheap;
  const paradoxExplanation = peLooksCheapButPbvExpensive
    ? 'Paradoks Puncak: PE tampak murah karena laba meluap, tetapi PBV sudah di atap band historis!'
    : peLooksExpensiveButPbvCheap
      ? 'Paradoks Dasar: PE tampak mahal karena laba tertekan, tetapi PBV sudah diskon di dekat nilai buku!'
      : 'Tidak ada kontras ekstrem PE vs PBV di periode ini.';

  const verdict: CyclicalVerdict =
    peLooksCheapButPbvExpensive ||
    (currentPbv >= scenario.pbvBand.highBand * 1.02 && currentPbv > currentFairPbv * 1.15)
      ? 'jebakan_pe_murah'
      : peLooksExpensiveButPbvCheap ||
          (currentPbv <= scenario.pbvBand.lowBand * 1.08 && currentPbv <= currentFairPbv * 1.08)
        ? 'diskon_siklus_nyata'
        : 'area_netral_uji_roe';

  const riskScore = Math.round(
    clamp(
      ((currentPbv - scenario.pbvBand.lowBand) /
        Math.max(0.2, scenario.pbvBand.highBand - scenario.pbvBand.lowBand)) *
        58 +
        (peLooksCheapButPbvExpensive ? 24 : 0) +
        Math.max(0, safeCoe - currentRoePct) * 2.5,
      10,
      98
    )
  );

  const calcOptionReturn = (opt: CyclicalCheckpointOption): number =>
    round2(
      opt.baseReturnPct +
        safeCycle * opt.cycleMult +
        (safeCoe - scenario.defaultParams.costOfEquityPct) * opt.coeMult
    );

  const checkpointEvals: EvaluatedCyclicalDecision[] = scenario.checkpoints.map((cp) => {
    const chosenId = decisionsByCheckpointId[cp.id];
    const selectedOption = cp.options.find((o) => o.id === chosenId) ?? null;
    return {
      checkpoint: cp,
      selectedOption,
      effectiveReturnPct: selectedOption ? calcOptionReturn(selectedOption) : null,
    };
  });

  const answeredEvals = checkpointEvals.filter((e) => e.selectedOption !== null);
  const answeredCount = answeredEvals.length;
  const isCompleted = answeredCount === scenario.checkpoints.length;

  const optimalNetReturnPct = round2(
    scenario.checkpoints.reduce((acc, cp) => {
      const opt = cp.options.find((o) => o.outcome === 'optimal') ?? cp.options[0];
      return acc + calcOptionReturn(opt);
    }, 0)
  );
  const trapNetReturnPct = round2(
    scenario.checkpoints.reduce((acc, cp) => {
      const trap =
        cp.options.find((o) => o.outcome === 'trap') ?? cp.options[cp.options.length - 1];
      return acc + calcOptionReturn(trap);
    }, 0)
  );

  const playerNetReturnPct = round2(
    answeredEvals.reduce((acc, e) => acc + (e.effectiveReturnPct ?? 0), 0)
  );
  const disciplineScore =
    answeredCount > 0
      ? Math.round(
          answeredEvals.reduce(
            (acc, e) => acc + (e.selectedOption?.disciplineScore ?? 0),
            0
          ) / answeredCount
        )
      : 0;
  const disciplineEdgePct = round2(Math.max(0, optimalNetReturnPct - trapNetReturnPct));

  return {
    verdict,
    currentPrice: currentPt.price,
    currentPe,
    currentPbv,
    currentRoePct,
    currentFairPbv,
    pePositionLabel,
    pbvPositionLabel,
    paradoxDetected,
    paradoxExplanation,
    riskScore,
    isCompleted,
    answeredCount,
    playerNetReturnPct,
    optimalNetReturnPct,
    trapNetReturnPct,
    disciplineScore,
    disciplineEdgePct,
    simulatedTimeline,
    checkpointEvals,
  };
}

export function createDefaultCyclicalValuationLabState(): CyclicalValuationLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, CyclicalCaseProgress> = {};
  for (const s of CYCLICAL_VALUATION_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      playheadIndex: s.checkpoints[0].periodIndex,
      activeStepOrder: 1,
      visitedStepOrders: [1],
      decisionsByCheckpointId: {},
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: CYCLICAL_VALUATION_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadCyclicalValuationLabState(): CyclicalValuationLabLocalState {
  const fallback = createDefaultCyclicalValuationLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(CYCLICAL_VALUATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CyclicalValuationLabLocalState>;
    const merged: Record<string, CyclicalCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of CYCLICAL_VALUATION_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          const validOrder: 1 | 2 | 3 | 4 =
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
          const cleanDecisions: Record<string, string> = {};
          if (
            entry.decisionsByCheckpointId &&
            typeof entry.decisionsByCheckpointId === 'object'
          ) {
            for (const cp of s.checkpoints) {
              const val = entry.decisionsByCheckpointId[cp.id];
              if (typeof val === 'string' && cp.options.some((o) => o.id === val)) {
                cleanDecisions[cp.id] = val;
              }
            }
          }
          merged[s.id] = {
            scenarioId: s.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 0, 15)
                : s.checkpoints[0].periodIndex,
            activeStepOrder: validOrder,
            visitedStepOrders: validVisited.length > 0 ? validVisited : [1],
            decisionsByCheckpointId: cleanDecisions,
            params: {
              earningsCyclePct:
                typeof entry.params?.earningsCyclePct === 'number'
                  ? clamp(Math.round(entry.params.earningsCyclePct), -50, 50)
                  : s.defaultParams.earningsCyclePct,
              costOfEquityPct:
                typeof entry.params?.costOfEquityPct === 'number'
                  ? clamp(entry.params.costOfEquityPct, 6, 14)
                  : s.defaultParams.costOfEquityPct,
            },
            reflectionNote:
              typeof entry.reflectionNote === 'string'
                ? entry.reflectionNote.slice(0, 400)
                : '',
            updatedAtIso:
              typeof entry.updatedAtIso === 'string' ? entry.updatedAtIso : fallback.updatedAtIso,
          };
        }
      }
    }
    const validActive = CYCLICAL_VALUATION_SCENARIOS.some(
      (s) => s.id === parsed.activeScenarioId
    )
      ? (parsed.activeScenarioId as string)
      : CYCLICAL_VALUATION_SCENARIOS[0].id;
    return {
      activeScenarioId: validActive,
      scenarios: merged,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveCyclicalValuationLabState(
  state: CyclicalValuationLabLocalState
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CYCLICAL_VALUATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function updateScenarioProgress(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  updater: (
    prev: CyclicalCaseProgress,
    scenario: CyclicalValuationScenario
  ) => CyclicalCaseProgress
): CyclicalValuationLabLocalState {
  const scenario = getCyclicalScenarioById(scenarioId);
  const existing =
    state.scenarios[scenario.id] ??
    createDefaultCyclicalValuationLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: CyclicalValuationLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        ...updater(existing, scenario),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveCyclicalValuationLabState(next);
  return next;
}

export function setCyclicalPlayhead(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  playheadIndex: number
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
  }));
}

export function setCyclicalCausalStep(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => {
    const visited = prev.visitedStepOrders.includes(stepOrder)
      ? prev.visitedStepOrders
      : [...prev.visitedStepOrders, stepOrder].sort((a, b) => a - b);
    return {
      ...prev,
      activeStepOrder: stepOrder,
      visitedStepOrders: visited,
    };
  });
}

export function recordCyclicalDecision(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev, scenario) => {
    const cp = scenario.checkpoints.find((c) => c.id === checkpointId);
    if (!cp || !cp.options.some((o) => o.id === optionId)) return prev;
    return {
      ...prev,
      decisionsByCheckpointId: {
        ...prev.decisionsByCheckpointId,
        [checkpointId]: optionId,
      },
    };
  });
}

export function updateCyclicalParams(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  patch: Partial<CyclicalValuationParams>
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    params: {
      earningsCyclePct:
        typeof patch.earningsCyclePct === 'number'
          ? clamp(Math.round(patch.earningsCyclePct), -50, 50)
          : prev.params.earningsCyclePct,
      costOfEquityPct:
        typeof patch.costOfEquityPct === 'number'
          ? clamp(patch.costOfEquityPct, 6, 14)
          : prev.params.costOfEquityPct,
    },
  }));
}

export function updateCyclicalReflection(
  state: CyclicalValuationLabLocalState,
  scenarioId: string,
  note: string
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    reflectionNote: note.slice(0, 400),
  }));
}

export function resetCyclicalScenario(
  state: CyclicalValuationLabLocalState,
  scenarioId: string
): CyclicalValuationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (_prev, scenario) => ({
    scenarioId: scenario.id,
    playheadIndex: scenario.checkpoints[0].periodIndex,
    activeStepOrder: 1,
    visitedStepOrders: [1],
    decisionsByCheckpointId: {},
    params: { ...scenario.defaultParams },
    reflectionNote: '',
    updatedAtIso: new Date().toISOString(),
  }));
}
