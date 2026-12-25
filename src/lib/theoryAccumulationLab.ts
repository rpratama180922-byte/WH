export type AccumulationDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type AccumulationVerdict =
  | 'akumulasi_senyap'
  | 'netral_transisi'
  | 'distribusi_tersembunyi';

export interface AccumulationParams {
  /** Threshold (lot) above which an order print is classified as a Block Trade */
  blockThresholdLot: number;
  /** Sensitivity (20..100%) to detect hidden absorption / effort-vs-result divergence */
  absorptionSensitivity: number;
}

export interface AccumulationPeriodData {
  periodIndex: number;
  label: string;
  price: number;
  retailBuyLots: number;
  retailSellLots: number;
  blockBuyLots: number;
  blockSellLots: number;
  tapeSpeedTps: number;
  avgTicketLot: number;
  tapePrintTag: string;
  eventTag?: string;
}

export interface AccumulationCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number;
  highlightEndIdx: number;
  whyItHappens: string;
  smartMoneyFootprint: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface AccumulationCheckpointOption {
  id: string;
  label: string;
  actionText: string;
  outcome: AccumulationDecisionOutcome;
  baseReturnPct: number;
  sensitivityMult: number;
  disciplineScore: number;
  diagnosis: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface AccumulationCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number;
  headline: string;
  tapeSituationNote: string;
  options: AccumulationCheckpointOption[];
}

export interface AccumulationScenario {
  id: string;
  shortTitle: string;
  title: string;
  categoryTag: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  marketContext: string;
  whySummary: string;
  retailSurfaceText: string;
  hiddenRealityText: string;
  actionSummary: string;
  defaultParams: AccumulationParams;
  relatedTheoryIds: string[];
  causalSteps: AccumulationCausalStep[];
  timeline: AccumulationPeriodData[];
  checkpoints: AccumulationCheckpoint[];
}

export interface LiveTapePrint {
  id: string;
  timeLabel: string;
  price: number;
  lots: number;
  side: 'HAKA' | 'HAKI';
  classification: 'block' | 'retail';
  note: string;
}

export interface SimulatedAccumulationPoint extends AccumulationPeriodData {
  retailNetLots: number;
  blockNetLots: number;
  cumulativeRetailDelta: number;
  cumulativeBlockDelta: number;
  effectiveBlockBuyLots: number;
  effectiveBlockSellLots: number;
  totalVolumeLots: number;
  blockSharePct: number;
}

export interface EvaluatedAccumulationDecision {
  checkpoint: AccumulationCheckpoint;
  selectedOption: AccumulationCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface AccumulationRunSummary {
  verdict: AccumulationVerdict;
  stealthScore: number;
  currentBlockNetLots: number;
  currentRetailNetLots: number;
  cumulativeBlockDelta: number;
  cumulativeRetailDelta: number;
  currentBlockSharePct: number;
  divergenceDetected: boolean;
  divergenceLabel: string;
  liveTapePrints: LiveTapePrint[];
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedAccumulationPoint[];
  checkpointEvals: EvaluatedAccumulationDecision[];
}

export interface AccumulationCaseProgress {
  scenarioId: string;
  playheadIndex: number;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: AccumulationParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface AccumulationLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, AccumulationCaseProgress>;
  updatedAtIso: string;
}

export const ACCUMULATION_STORAGE_KEY = 'wealthrio.theory-hub.accumulation-lab.v1';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const ACCUMULATION_SCENARIOS: AccumulationScenario[] = [
  {
    id: 'acc-iceberg-sideways',
    shortTitle: 'Akumulasi Iceberg Sideways',
    title: 'Akumulasi Iceberg di Rentang Sideways Senyap',
    categoryTag: 'Iceberg & Absorpsi',
    difficulty: 'Pemula',
    marketContext: 'Saham Lapis 2 · Rentang Rp1.180–Rp1.230',
    whySummary:
      'Institusi memecah order beli besar menggunakan iceberg di bid agar tidak memicu kenaikan harga lebih awal sementara ritel yang bosan terus menjual.',
    retailSurfaceText:
      'Harga bergerak datar selama berminggu-minggu, pita tape sepi dari euforia hijau, dan komentar ritel mulai menyerah.',
    hiddenRealityText:
      'Setiap tekanan jual ritel di dekat Rp1.180 langsung diserap block bid tersembunyi sehingga delta block kumulatif menanjak tajam.',
    actionSummary:
      'Pantau konsistensi absorpsi di support dan tunggu konfirmasi perpindahan block buy ke harga offer sebelum menambah posisi bertahap.',
    defaultParams: {
      blockThresholdLot: 2500,
      absorptionSensitivity: 60,
    },
    relatedTheoryIds: ['theory-0211', 'theory-0881', 'theory-0831', 'theory-0291'],
    causalSteps: [
      {
        id: 'ice-s1',
        stepOrder: 1,
        stageTag: 'Pemicu',
        shortLabel: 'Kelelahan Ritel & Sunyi',
        title: 'Fase Bosan Setelah Koreksi Panjang',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Setelah reli gagal sebelumnya, trader jangka pendek melepas posisi sedikit demi sedikit karena biaya waktu dan rasa frustrasi.',
        smartMoneyFootprint:
          'Order bid iceberg mulai dipasang tipis di layar (100 lot tampak, ribuan lot tersembunyi) untuk menampung buangan tanpa menaikkan harga.',
        behavioralTrap:
          'Mengira saham mati karena grafik datar dan berita sepi, padahal pasokan mengambang sedang berpindah tangan.',
        visualCue: 'Harga mendatar dekat lantai sementara garis delta block mulai miring naik di atas nol.',
        linkedTheoryId: 'theory-0881',
      },
      {
        id: 'ice-s2',
        stepOrder: 2,
        stageTag: 'Absorpsi',
        shortLabel: 'Block Bid Serap HAKI',
        title: 'Divergensi Tape Ritel Merah vs Block Hijau',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Saat ritel membuang barang di harga bid (HAKI beruntun kecil), harga gagal menembus ke bawah karena seluruh pasokan dimakan pembeli besar.',
        smartMoneyFootprint:
          'Muncul cetakan block buy ≥ 2.500 lot berulang di pita tape-reading tepat di dekat area support.',
        behavioralTrap:
          'Panik ikut menekan jual ketika melihat deretan teks merah cepat di tape ritel tanpa memeriksa ukuran lot penyerap.',
        visualCue: 'Batang hijau block trade membesar di dasar sementara kurva delta ritel terus jatuh.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'ice-s3',
        stepOrder: 3,
        stageTag: 'Uji Pasokan',
        shortLabel: 'Volume Kering (No Supply)',
        title: 'Pasokan Jual Mengering di Dasar Rentang',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Karena sebagian besar saham beredar sudah berpindah ke tangan kuat, percobaan tekan turun hanya menghasilkan volume kecil.',
        smartMoneyFootprint:
          'Kecepatan tape melambat drastis saat koreksi kecil, tetapi sedikit HAKA sudah mampu mengangkat harga beberapa fraksi.',
        behavioralTrap:
          'Terlambat sadar ketika rentang sideways mulai mengetat atau malah menjual impas tepat sebelum markup.',
        visualCue: 'Volume ritel menyusut tajam sementara harga mulai membentuk lantai lebih tinggi.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'ice-s4',
        stepOrder: 4,
        stageTag: 'Markup',
        shortLabel: 'Tarik Offer & Tindak Lanjut',
        title: 'Penembusan Rentang Diikuti Arus Ritel',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Pembeli besar menghentikan bid pasif dan mulai menyapu offer (HAKA block) untuk menguji kekuatan minat beli pasar.',
        smartMoneyFootprint:
          'Cetakan block buy kini terjadi di atas resisten Rp1.230 dan rata-rata lot per transaksi melonjak.',
        behavioralTrap:
          'Mengejar harga penuh emosi di puncak lonjakan pertama setelah mengabaikan fase akumulasi tenang sebelumnya.',
        visualCue: 'Harga menembus atap rentang bersamaan dengan lonjakan delta block dan volume total.',
        linkedTheoryId: 'theory-0291',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 1205, retailBuyLots: 900, retailSellLots: 1450, blockBuyLots: 1600, blockSellLots: 400, tapeSpeedTps: 12, avgTicketLot: 42, tapePrintTag: 'Tape tipis dominan HAKI kecil' },
      { periodIndex: 1, label: 'H2', price: 1195, retailBuyLots: 820, retailSellLots: 1680, blockBuyLots: 2100, blockSellLots: 300, tapeSpeedTps: 15, avgTicketLot: 54, tapePrintTag: 'Antrean bid terisi ulang diam-diam' },
      { periodIndex: 2, label: 'H3', price: 1190, retailBuyLots: 780, retailSellLots: 1850, blockBuyLots: 2800, blockSellLots: 350, tapeSpeedTps: 18, avgTicketLot: 68, tapePrintTag: 'Block bid 2.800 lot tampung buangan' },
      { periodIndex: 3, label: 'H4', price: 1185, retailBuyLots: 690, retailSellLots: 2150, blockBuyLots: 3400, blockSellLots: 280, tapeSpeedTps: 21, avgTicketLot: 79, tapePrintTag: 'Absorpsi kuat di Rp1.185', eventTag: 'Uji Lantai 1' },
      { periodIndex: 4, label: 'H5', price: 1190, retailBuyLots: 740, retailSellLots: 1920, blockBuyLots: 3100, blockSellLots: 320, tapeSpeedTps: 16, avgTicketLot: 72, tapePrintTag: 'Iceberg beli menyaring jual panik' },
      { periodIndex: 5, label: 'H6', price: 1185, retailBuyLots: 620, retailSellLots: 2300, blockBuyLots: 4100, blockSellLots: 250, tapeSpeedTps: 24, avgTicketLot: 95, tapePrintTag: 'Block serap 4.100 lot tanpa jebol' },
      { periodIndex: 6, label: 'H7', price: 1195, retailBuyLots: 850, retailSellLots: 1600, blockBuyLots: 3650, blockSellLots: 300, tapeSpeedTps: 14, avgTicketLot: 81, tapePrintTag: 'Pantulan senyap di atas support' },
      { periodIndex: 7, label: 'H8', price: 1190, retailBuyLots: 660, retailSellLots: 1750, blockBuyLots: 4400, blockSellLots: 200, tapeSpeedTps: 19, avgTicketLot: 102, tapePrintTag: 'Divergensi delta capai puncak', eventTag: 'Puncak Absorpsi' },
      { periodIndex: 8, label: 'H9', price: 1200, retailBuyLots: 920, retailSellLots: 1150, blockBuyLots: 2700, blockSellLots: 250, tapeSpeedTps: 9, avgTicketLot: 64, tapePrintTag: 'Jual ritel mulai mengering' },
      { periodIndex: 9, label: 'H10', price: 1205, retailBuyLots: 880, retailSellLots: 920, blockBuyLots: 2950, blockSellLots: 200, tapeSpeedTps: 8, avgTicketLot: 69, tapePrintTag: 'No supply test di Rp1.200' },
      { periodIndex: 10, label: 'H11', price: 1215, retailBuyLots: 1080, retailSellLots: 860, blockBuyLots: 3200, blockSellLots: 280, tapeSpeedTps: 11, avgTicketLot: 75, tapePrintTag: 'Offer tipis mulai dimakan' },
      { periodIndex: 11, label: 'H12', price: 1220, retailBuyLots: 1150, retailSellLots: 810, blockBuyLots: 3500, blockSellLots: 300, tapeSpeedTps: 13, avgTicketLot: 84, tapePrintTag: 'Lantai naik mendekati resisten' },
      { periodIndex: 12, label: 'H13', price: 1245, retailBuyLots: 1850, retailSellLots: 950, blockBuyLots: 4800, blockSellLots: 450, tapeSpeedTps: 31, avgTicketLot: 118, tapePrintTag: 'Block HAKA tembus Rp1.230', eventTag: 'Breakout Awal' },
      { periodIndex: 13, label: 'H14', price: 1270, retailBuyLots: 2400, retailSellLots: 1120, blockBuyLots: 3900, blockSellLots: 600, tapeSpeedTps: 38, avgTicketLot: 104, tapePrintTag: 'Arus ritel mulai ikut mengejar' },
      { periodIndex: 14, label: 'H15', price: 1290, retailBuyLots: 2650, retailSellLots: 1350, blockBuyLots: 3100, blockSellLots: 750, tapeSpeedTps: 35, avgTicketLot: 92, tapePrintTag: 'Reli sehat dengan uji pullback mini' },
      { periodIndex: 15, label: 'H16', price: 1315, retailBuyLots: 2800, retailSellLots: 1420, blockBuyLots: 2850, blockSellLots: 800, tapeSpeedTps: 33, avgTicketLot: 88, tapePrintTag: 'Markup terkonfirmasi di atas rentang' },
    ],
    checkpoints: [
      {
        id: 'ice-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'Harga datar di Rp1.185, pita merah ramai, tapi block buy 3.400 lot menampung di bid',
        tapeSituationNote: 'Ritel menjual karena bosan; order bid tidak kunjung jebol meski dihantam HAKI.',
        options: [
          {
            id: 'ice-k1-a',
            label: 'A',
            actionText: 'Tunggu bukti absorpsi berlanjut dan catat level support Rp1.185 sebagai zona pantau',
            outcome: 'optimal',
            baseReturnPct: 2.8,
            sensitivityMult: 0.015,
            disciplineScore: 95,
            diagnosis: 'Tepat: Anda membaca divergensi antara tape ritel dan serapan block tanpa terburu-buru.',
            playbookRule: 'Iceberg di support bukan alasan all-in, melainkan sinyal menyiapkan entri terukur.',
            linkedTheoryId: 'theory-0881',
          },
          {
            id: 'ice-k1-b',
            label: 'B',
            actionText: 'Cicil porsi uji coba kecil (15% rencana) dengan batas stop tipis di bawah Rp1.175',
            outcome: 'prudent',
            baseReturnPct: 2.1,
            sensitivityMult: 0.012,
            disciplineScore: 84,
            diagnosis: 'Terukur: ukuran posisi kecil melindungi modal jika ternyata support masih diuji ulang.',
            playbookRule: 'Ukuran awal kecil menjaga ketenangan selama fase sideways yang memakan waktu.',
            linkedTheoryId: 'theory-0831',
          },
          {
            id: 'ice-k1-c',
            label: 'C',
            actionText: 'All-in sekarang juga agar mendapat harga terendah sebelum siapapun tahu',
            outcome: 'risky',
            baseReturnPct: -0.9,
            sensitivityMult: -0.01,
            disciplineScore: 42,
            diagnosis: 'Terlalu agresif: fase akumulasi bisa berlangsung lama atau sempat mengalami shakeout.',
            playbookRule: 'Jangan habiskan seluruh daya beli sebelum pasokan jual terbukti mengering.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'ice-k1-d',
            label: 'D',
            actionText: 'Cut loss ikut arus HAKI ritel karena mengira pita merah pertanda saham akan ambruk',
            outcome: 'trap',
            baseReturnPct: -3.2,
            sensitivityMult: -0.025,
            disciplineScore: 15,
            diagnosis: 'Terjebak ilusi tape: Anda justru menyuplai likuiditas murah ke tangan pembeli block.',
            playbookRule: 'Pisahkan volume transaksi kecil panik dari aliran bersih transaksi besar.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'ice-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Delta block mencapai puncak baru sementara volume ritel mulai kehabisan tenaga',
        tapeSituationNote: 'Terjadi block serap 4.400 lot tanpa penurunan harga berarti di Rp1.190.',
        options: [
          {
            id: 'ice-k2-a',
            label: 'A',
            actionText: 'Bangun posisi bertahap kedua di zona Rp1.190–Rp1.200 dengan risiko terdefinisi',
            outcome: 'optimal',
            baseReturnPct: 3.4,
            sensitivityMult: 0.018,
            disciplineScore: 96,
            diagnosis: 'Optimal: konfirmasi berulang dari block buy + gagal turunnya harga memberi rasio imbal hasil sangat baik.',
            playbookRule: 'Tambahkan posisi hanya saat tesis absorpsi terbukti lebih dari satu kali.',
            linkedTheoryId: 'theory-0831',
          },
          {
            id: 'ice-k2-b',
            label: 'B',
            actionText: 'Tahan posisi awal dan tunggu penembusan Rp1.220 agar konfirmasi harga lebih tegas',
            outcome: 'prudent',
            baseReturnPct: 2.3,
            sensitivityMult: 0.01,
            disciplineScore: 82,
            diagnosis: 'Aman: mengorbankan sedikit margin harga demi kepastian momentum markup.',
            playbookRule: 'Pilih konfirmasi harga jika psikologi Anda kurang nyaman menahan sideways.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'ice-k2-c',
            label: 'C',
            actionText: 'Tukar saham ini ke saham lain yang sedang ramai naik hari ini karena bosan menunggu',
            outcome: 'risky',
            baseReturnPct: -1.4,
            sensitivityMult: -0.012,
            disciplineScore: 36,
            diagnosis: 'Kurang sabar: keluar tepat ketika akumulasi hampir selesai membuat Anda tertinggal.',
            playbookRule: 'Ukur peluang dari bukti arus dana, bukan dari seberapa berisik pergerakan harian.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'ice-k2-d',
            label: 'D',
            actionText: 'Jual habis atau short karena frustrasi harga belum juga bergerak naik',
            outcome: 'trap',
            baseReturnPct: -4.1,
            sensitivityMult: -0.028,
            disciplineScore: 10,
            diagnosis: 'Jebakan waktu: melepas barang saat pasokan paling kering tepat sebelum markup.',
            playbookRule: 'Kelelahan waktu adalah senjata utama fase akumulasi tersembunyi.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'ice-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Breakout awal ke Rp1.245 disertai block HAKA 4.800 lot menembus resisten Rp1.230',
        tapeSituationNote: 'Kecepatan tape melonjak menjadi 31 transaksi/detik; ritel mulai mengejar.',
        options: [
          {
            id: 'ice-k3-a',
            label: 'A',
            actionText: 'Lengkapi sisa posisi sesuai rencana awal dan geser stop pengaman ke impas/Rp1.215',
            outcome: 'optimal',
            baseReturnPct: 3.1,
            sensitivityMult: 0.014,
            disciplineScore: 95,
            diagnosis: 'Disiplin: Anda mengunci perlindungan modal sambil membiarkan tren markup bekerja.',
            playbookRule: 'Breakout valid adalah saat block buy ikut agresif di sisi offer.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'ice-k3-b',
            label: 'B',
            actionText: 'Pertahankan posisi yang ada dan tunggu retest tenang di sekitar Rp1.230',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            sensitivityMult: 0.011,
            disciplineScore: 86,
            diagnosis: 'Bijaksana: menghindari slippage ketika antrean tape tiba-tiba menjadi sangat cepat.',
            playbookRule: 'Biarkan euforia menit pertama mereda bila harga sudah menjauh dari area risiko.',
            linkedTheoryId: 'theory-1421',
          },
          {
            id: 'ice-k3-c',
            label: 'C',
            actionText: 'Jual seluruh posisi hanya untuk profit 3% meski markup baru dimulai',
            outcome: 'risky',
            baseReturnPct: -0.7,
            sensitivityMult: -0.008,
            disciplineScore: 44,
            diagnosis: 'Disposition effect: memangkas potensi tren besar setelah menunggu lama di fase dasar.',
            playbookRule: 'Ambil profit bertahap hanya jika mulai tampak tanda distribusi atau churning.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'ice-k3-d',
            label: 'D',
            actionText: 'Gunakan margin agresif mengejar harga di puncak lonjakan tanpa rencana stop-loss',
            outcome: 'trap',
            baseReturnPct: -2.9,
            sensitivityMult: -0.02,
            disciplineScore: 18,
            diagnosis: 'Ceroboh: leverage tanpa stop pada breakout rentan terkena kocokan pullback normal.',
            playbookRule: 'Jangan gandakan risiko ketika harga sudah bergerak jauh di atas zona akumulasi.',
            linkedTheoryId: 'theory-1451',
          },
        ],
      },
    ],
  },
  {
    id: 'acc-wyckoff-spring',
    shortTitle: 'Spring & Shakeout Likuiditas',
    title: 'Spring Bawah Support & Penyapuan Stop-Loss',
    categoryTag: 'Wyckoff Spring',
    difficulty: 'Menengah',
    marketContext: 'Saham Big/Mid Cap · Support Kunci Rp2.400',
    whySummary:
      'Sebelum menggerakkan harga naik, pelaku besar membiarkan harga menembus support untuk memicu gelombang stop-loss ritel, lalu menyerap seluruh likuiditas murah itu dalam sekejap.',
    retailSurfaceText:
      'Breakdown menakutkan menembus Rp2.400 dengan pita tape merah deras dan kepanikan massal.',
    hiddenRealityText:
      'Di bawah support muncul block buy raksasa yang menyerap seluruh HAKI paksa, lalu harga segera ditarik kembali menutup di atas Rp2.400.',
    actionSummary:
      'Jangan pernah langsung short atau panik saat breakdown satu sesi; tunggu reaksi penutupan kembali di atas support dengan konfirmasi block buy.',
    defaultParams: {
      blockThresholdLot: 3000,
      absorptionSensitivity: 65,
    },
    relatedTheoryIds: ['theory-0211', 'theory-0801', 'theory-0861', 'theory-0891'],
    causalSteps: [
      {
        id: 'spr-s1',
        stepOrder: 1,
        stageTag: 'Retak Support',
        shortLabel: 'Uji Ulang & Keraguan',
        title: 'Tekanan Tipis Mengarah ke Lantai Psikologis Rp2.400',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Area support yang terlalu jelas dilihat semua orang menyimpan kumpulan order stop-loss ritel tepat di bawahnya.',
        smartMoneyFootprint:
          'Antrean bid tampak ditarik tipis untuk menguji apakah ada penjual besar yang benar-benar mau melepas barang.',
        behavioralTrap:
          'Menempatkan stop-loss tepat 1 tick di bawah angka bulat psikologis yang mudah tersapu.',
        visualCue: 'Harga merayap turun ke Rp2.400 sementara kecepatan tape masih relatif normal.',
        linkedTheoryId: 'theory-0801',
      },
      {
        id: 'spr-s2',
        stepOrder: 2,
        stageTag: 'Spring',
        shortLabel: 'Breakdown & Sapu SL',
        title: 'Jebol Palsu Memicu Kaskade HAKI Ritel',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Begitu Rp2.400 pecah, order stop-loss otomatis ritel membanjiri tape dengan penjualan panik berlot kecil-menengah.',
        smartMoneyFootprint:
          'Volume block buy melonjak paling tinggi sepanjang periode tepat di Rp2.320–Rp2.360.',
        behavioralTrap:
          'Ikut menjual di dasar lembah atau membuka posisi short tepat di titik likuiditas puncak.',
        visualCue: 'Jarum turun tajam harga diiringi batang hijau block raksasa dan lonjakan kecepatan tape.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'spr-s3',
        stepOrder: 3,
        stageTag: 'Reklaim',
        shortLabel: 'Tarik Balik di Atas Rp2.400',
        title: 'Harga Kembali Masuk Rentang Tanpa Perlawanan',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Setelah penjual lemah tersapu bersih, hanya sedikit pembelian yang diperlukan untuk mengembalikan harga di atas Rp2.400.',
        smartMoneyFootprint:
          'Block buy aktif menjaga penutupan harian di atas support sementara tekanan jual ritel anjlok.',
        behavioralTrap:
          'Tetap keras kepala bearish karena bias konfirmasi setelah tadi melihat berita breakdown.',
        visualCue: 'Kurva harga berbalik cepat membentuk huruf V di atas garis support dengan delta block naik curam.',
        linkedTheoryId: 'theory-0861',
      },
      {
        id: 'spr-s4',
        stepOrder: 4,
        stageTag: 'Akselerasi',
        shortLabel: 'Short Covering & Reli',
        title: 'Markup Bersih Pasca Shakeout',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Ritel yang tadi cut loss terpaksa membeli balik di harga lebih tinggi, memperkuat momentum naik.',
        smartMoneyFootprint:
          'Rata-rata lot transaksi tetap tinggi dan setiap koreksi dangkal kembali diserap block bid.',
        behavioralTrap:
          'Menolak masuk kembali karena trauma rugi kecil saat terjebak shakeout sebelumnya.',
        visualCue: 'Harga menanjak konsisten jauh melampaui rentang awal diiringi delta block positif.',
        linkedTheoryId: 'theory-0891',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 2450, retailBuyLots: 1100, retailSellLots: 1300, blockBuyLots: 1200, blockSellLots: 900, tapeSpeedTps: 16, avgTicketLot: 55, tapePrintTag: 'Transaksi normal di atas support' },
      { periodIndex: 1, label: 'H2', price: 2430, retailBuyLots: 950, retailSellLots: 1550, blockBuyLots: 1400, blockSellLots: 700, tapeSpeedTps: 18, avgTicketLot: 58, tapePrintTag: 'Antrean bid mulai menipis' },
      { periodIndex: 2, label: 'H3', price: 2410, retailBuyLots: 880, retailSellLots: 1850, blockBuyLots: 1800, blockSellLots: 650, tapeSpeedTps: 22, avgTicketLot: 62, tapePrintTag: 'Mendekati stop-loss massal Rp2.400' },
      { periodIndex: 3, label: 'H4', price: 2390, retailBuyLots: 720, retailSellLots: 2650, blockBuyLots: 2900, blockSellLots: 500, tapeSpeedTps: 35, avgTicketLot: 74, tapePrintTag: 'Support Rp2.400 jebol tipis', eventTag: 'Breakdown Awal' },
      { periodIndex: 4, label: 'H5', price: 2350, retailBuyLots: 640, retailSellLots: 3800, blockBuyLots: 5200, blockSellLots: 420, tapeSpeedTps: 52, avgTicketLot: 112, tapePrintTag: 'Panic HAKI disedot block 5.200 lot' },
      { periodIndex: 5, label: 'H6', price: 2330, retailBuyLots: 580, retailSellLots: 4250, blockBuyLots: 6800, blockSellLots: 350, tapeSpeedTps: 61, avgTicketLot: 138, tapePrintTag: 'Spring klimaks! Likuiditas SL habis', eventTag: 'Titik Spring' },
      { periodIndex: 6, label: 'H7', price: 2370, retailBuyLots: 920, retailSellLots: 2100, blockBuyLots: 4600, blockSellLots: 300, tapeSpeedTps: 34, avgTicketLot: 115, tapePrintTag: 'Harga memantul cepat dari dasar' },
      { periodIndex: 7, label: 'H8', price: 2415, retailBuyLots: 1280, retailSellLots: 1250, blockBuyLots: 4100, blockSellLots: 380, tapeSpeedTps: 27, avgTicketLot: 98, tapePrintTag: 'Reklaim di atas Rp2.400!', eventTag: 'Reklaim Valid' },
      { periodIndex: 8, label: 'H9', price: 2405, retailBuyLots: 980, retailSellLots: 960, blockBuyLots: 2800, blockSellLots: 290, tapeSpeedTps: 14, avgTicketLot: 84, tapePrintTag: 'Retest volume rendah di Rp2.405' },
      { periodIndex: 9, label: 'H10', price: 2435, retailBuyLots: 1350, retailSellLots: 920, blockBuyLots: 3450, blockSellLots: 320, tapeSpeedTps: 19, avgTicketLot: 91, tapePrintTag: 'Block bid dorong harga menjauh' },
      { periodIndex: 10, label: 'H11', price: 2460, retailBuyLots: 1620, retailSellLots: 1050, blockBuyLots: 3750, blockSellLots: 400, tapeSpeedTps: 23, avgTicketLot: 96, tapePrintTag: 'Arus beli institusi konsisten' },
      { periodIndex: 11, label: 'H12', price: 2495, retailBuyLots: 1950, retailSellLots: 1120, blockBuyLots: 4200, blockSellLots: 480, tapeSpeedTps: 29, avgTicketLot: 105, tapePrintTag: 'Ritel mulai sadar salah jual' },
      { periodIndex: 12, label: 'H13', price: 2530, retailBuyLots: 2450, retailSellLots: 1280, blockBuyLots: 4400, blockSellLots: 620, tapeSpeedTps: 36, avgTicketLot: 108, tapePrintTag: 'Re-entry FOMO memperkuat reli' },
      { periodIndex: 13, label: 'H14', price: 2575, retailBuyLots: 2780, retailSellLots: 1400, blockBuyLots: 3900, blockSellLots: 780, tapeSpeedTps: 39, avgTicketLot: 99, tapePrintTag: 'Tembus resisten rentang atas' },
      { periodIndex: 14, label: 'H15', price: 2610, retailBuyLots: 2900, retailSellLots: 1580, blockBuyLots: 3400, blockSellLots: 950, tapeSpeedTps: 37, avgTicketLot: 92, tapePrintTag: 'Tren sehat pasca spring' },
      { periodIndex: 15, label: 'H16', price: 2645, retailBuyLots: 3050, retailSellLots: 1720, blockBuyLots: 3150, blockSellLots: 1100, tapeSpeedTps: 34, avgTicketLot: 88, tapePrintTag: 'Target markup tahap awal tercapai' },
    ],
    checkpoints: [
      {
        id: 'spr-k1',
        code: 'K1',
        periodIndex: 5,
        headline: 'Jebol tajam ke Rp2.330! Tape ritel penuh HAKI, tapi block buy menyedot 6.800 lot',
        tapeSituationNote: 'Kecepatan tape memuncak di 61 transaksi/detik dengan serapan masif.',
        options: [
          {
            id: 'spr-k1-a',
            label: 'A',
            actionText: 'Tahan diri dari jual panik; tunggu konfirmasi harga kembali di atas Rp2.400',
            outcome: 'optimal',
            baseReturnPct: 3.3,
            sensitivityMult: 0.017,
            disciplineScore: 96,
            diagnosis: 'Cerdas: Anda mengenali ciri klasik penyapuan stop-loss dari lonjakan block buy.',
            playbookRule: 'Breakdown disertai serapan block terbesar wajib diuji ulang sebelum dipercaya.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'spr-k1-b',
            label: 'B',
            actionText: 'Siapkan order buy stop bertahap tepat saat harga mampu merebut balik Rp2.405',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            sensitivityMult: 0.013,
            disciplineScore: 87,
            diagnosis: 'Disiplin: menunggu bukti kekuatan kembali ke rentang sebelum bertaruh.',
            playbookRule: 'Jangan menangkap pisau jatuh; belilah saat pisau mulai memantul ke atas meja.',
            linkedTheoryId: 'theory-0801',
          },
          {
            id: 'spr-k1-c',
            label: 'C',
            actionText: 'Langsung averaging down besar di Rp2.330 tanpa melihat reaksi penutupan',
            outcome: 'risky',
            baseReturnPct: -1.1,
            sensitivityMult: -0.012,
            disciplineScore: 40,
            diagnosis: 'Berisiko: bila ternyata fundamental memburuk, penurunan bisa berlanjut jauh lebih dalam.',
            playbookRule: 'Selalu bedakan spring sementara dari distribusi nyata lewat penutupan sesi.',
            linkedTheoryId: 'theory-0861',
          },
          {
            id: 'spr-k1-d',
            label: 'D',
            actionText: 'Jual seluruh barang di dasar Rp2.330 karena panik melihat angka merah deras',
            outcome: 'trap',
            baseReturnPct: -4.4,
            sensitivityMult: -0.025,
            disciplineScore: 10,
            diagnosis: 'Kena shakeout penuh: menjual di puncak kepanikan tepat ke kantong bandar.',
            playbookRule: 'Hindari keputusan jual emosional di menit klimaks kecepatan tape.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'spr-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Harga reklamasi cepat kembali ke Rp2.415 dengan block buy 4.100 lot',
        tapeSituationNote: 'Tekanan jual ritel jatuh lebih dari 70% dibanding titik panik H6.',
        options: [
          {
            id: 'spr-k2-a',
            label: 'A',
            actionText: 'Masuk posisi terukur di Rp2.415 dengan stop-loss di bawah ekor spring Rp2.320',
            outcome: 'optimal',
            baseReturnPct: 3.6,
            sensitivityMult: 0.018,
            disciplineScore: 95,
            diagnosis: 'Sangat presisi: titik invalidasi jelas di bawah ekor spring memberi keunggulan statistik tinggi.',
            playbookRule: 'Ekor spring adalah patokan invalidasi paling jujur untuk menguji tesis.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'spr-k2-b',
            label: 'B',
            actionText: 'Masuk setengah porsi dulu dan sisanya saat retest volume rendah terbukti aman',
            outcome: 'prudent',
            baseReturnPct: 2.6,
            sensitivityMult: 0.014,
            disciplineScore: 88,
            diagnosis: 'Seimbang: membagi risiko jika terjadi uji ulang sekunder ke Rp2.400.',
            playbookRule: 'Spring kerap diikuti retest tenang sebelum reli utama berjalan.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'spr-k2-c',
            label: 'C',
            actionText: 'Tetap menunggu di luar sampai harga tembus Rp2.580 karena masih ragu',
            outcome: 'risky',
            baseReturnPct: -0.6,
            sensitivityMult: -0.008,
            disciplineScore: 48,
            diagnosis: 'Bias kehati-hatian berlebih: kehilangan rasio imbal hasil terbaik pasca konfirmasi.',
            playbookRule: 'Eksekusi rencana saat syarat teknikal dan arus dana sudah terpenuhi.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'spr-k2-d',
            label: 'D',
            actionText: 'Menjual saham saat pantulan impas dengan anggapan hanya dead-cat bounce',
            outcome: 'trap',
            baseReturnPct: -3.1,
            sensitivityMult: -0.02,
            disciplineScore: 18,
            diagnosis: 'Terjebak trauma: membuang pemenang tepat saat kekuatan beli besar baru memimpin.',
            playbookRule: 'Cek delta block kumulatif untuk membedakan dead-cat bounce dari reklaim asli.',
            linkedTheoryId: 'theory-0411',
          },
        ],
      },
      {
        id: 'spr-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Reli menyentuh Rp2.530, tape kembali ramai oleh re-entry ritel yang ketinggalan',
        tapeSituationNote: 'Block buy tetap positif tetapi mulai diimbangi block sell kecil di resisten.',
        options: [
          {
            id: 'spr-k3-a',
            label: 'A',
            actionText: 'Kawal posisi dengan trailing stop di bawah swing low terbaru dan pantau block sell',
            outcome: 'optimal',
            baseReturnPct: 2.9,
            sensitivityMult: 0.015,
            disciplineScore: 94,
            diagnosis: 'Profesional: mengamankan profit sambil tetap memberi ruang bagi tren naik.',
            playbookRule: 'Saat tape ritel memanas, fokus bergeser ke pengawalan risiko dan sinyal distribusi.',
            linkedTheoryId: 'theory-1421',
          },
          {
            id: 'spr-k3-b',
            label: 'B',
            actionText: 'Ambil profit parsial 30% di resisten dan tahan sisanya mengikuti tren',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            sensitivityMult: 0.012,
            disciplineScore: 85,
            diagnosis: 'Stabil: mengunci kemenangan awal tanpa memutus seluruh potensi kenaikan.',
            playbookRule: 'Partial exit menjaga ketenangan emosi di area resisten psikologis.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'spr-k3-c',
            label: 'C',
            actionText: 'Tambah lot lebih besar dari posisi dasar karena yakin harga pasti terus terbang',
            outcome: 'risky',
            baseReturnPct: -1.3,
            sensitivityMult: -0.012,
            disciplineScore: 38,
            diagnosis: 'Piramida terbalik: menaikkan harga rata-rata secara berbahaya jauh di atas area spring.',
            playbookRule: 'Posisi lanjutan selalu harus lebih kecil daripada posisi dasar.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'spr-k3-d',
            label: 'D',
            actionText: 'Lepas trailing stop dan targetkan kekayaan instan tanpa memantau volume',
            outcome: 'trap',
            baseReturnPct: -2.8,
            sensitivityMult: -0.022,
            disciplineScore: 14,
            diagnosis: 'Lalai disiplin: membiarkan kemenangan mudah berubah menjadi rugi bila fase distribusi tiba.',
            playbookRule: 'Tanpa proteksi risiko, tidak ada strategi arus dana yang kebal pembalikan.',
            linkedTheoryId: 'theory-0861',
          },
        ],
      },
    ],
  },
  {
    id: 'dist-churning-puncak',
    shortTitle: 'Distribusi Churning & Upthrust',
    title: 'Distribusi Tersembunyi & Churning di Puncak Euforia',
    categoryTag: 'Effort vs Result',
    difficulty: 'Menengah',
    marketContext: 'Saham Momentum · Puncak Rp3.200–Rp3.320',
    whySummary:
      'Setelah reli panjang, pelaku besar menjual inventarisnya pelan-pelan ke dalam arus beli euforia ritel. Volume meledak namun harga gagal mencetak kemajuan berarti (churning).',
    retailSurfaceText:
      'Berita positif berseliweran, pita tape hijau super cepat, dan saham seakan sedang breakout baru di atas Rp3.250.',
    hiddenRealityText:
      'Block sell mengalir deras di sisi offer tersembunyi (iceberg sell), membuat delta block terjun bebas sementara delta ritel membumbung tinggi.',
    actionSummary:
      'Kurangi posisi bertahap begitu terlihat volume besar gagal mendorong harga naik, dan hindari mengejar breakout euforia dengan divergensi arus negatif.',
    defaultParams: {
      blockThresholdLot: 2000,
      absorptionSensitivity: 65,
    },
    relatedTheoryIds: ['theory-0211', 'theory-0831', 'theory-0841', 'theory-0461'],
    causalSteps: [
      {
        id: 'dst-s1',
        stepOrder: 1,
        stageTag: 'Euforia',
        shortLabel: 'Tape Hijau Sangat Ramai',
        title: 'Arus Beli Ritel Membanjiri Berita Puncak',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Optimisme puncak dan berita ekspansi menarik pembeli baru yang takut ketinggalan (FOMO) pada harga tinggi.',
        smartMoneyFootprint:
          'Likuiditas beli ritel yang tebal menjadi kesempatan sempurna bagi pemegang besar untuk mulai melepas barang tanpa menjatuhkan harga.',
        behavioralTrap:
          'Mengartikan keramaian transaksi kecil hijau sebagai bukti kekuatan baru untuk all-in.',
        visualCue: 'Kurva delta ritel naik tajam sementara kenaikan harga mulai melambat di dekat Rp3.250.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'dst-s2',
        stepOrder: 2,
        stageTag: 'Churning',
        shortLabel: 'Volume Besar, Harga Stagnan',
        title: 'Divergensi Effort vs Result di Puncak',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Setiap dorongan HAKA ritel segera disiram block sell tersembunyi di offer, sehingga tenaga beli habis tanpa kenaikan harga sepadan.',
        smartMoneyFootprint:
          'Batang merah block sell membesar di setiap percobaan tembus Rp3.300; rata-rata lot transaksi jual jauh melampaui lot beli.',
        behavioralTrap:
          'Terus menambah posisi karena yakin harga sedang berkonsolidasi sehat sebelum terbang lagi.',
        visualCue: 'Garis delta block berbalik menukik tajam ke bawah saat delta ritel mencapai rekor tertinggi.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'dst-s3',
        stepOrder: 3,
        stageTag: 'Upthrust',
        shortLabel: 'Fake Breakout Rp3.320',
        title: 'Jebakan Tembus Atas Terakhir Sebelum Jatuh',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Lonjakan sesaat ke Rp3.320 menyedot gelombang akhir pembeli breakout sekaligus menutup sisa inventaris distribusi.',
        smartMoneyFootprint:
          'Transaksi block sell terbesar tercetak di pucuk tepat sebelum harga gagal bertahan di atas Rp3.280.',
        behavioralTrap:
          'Mengejar breakout di atas resisten yang tampak berkilau padahal likuiditas besar sedang keluar.',
        visualCue: 'Puncak harga lancip (upthrust) disertai batang merah block sell tertinggi.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'dst-s4',
        stepOrder: 4,
        stageTag: 'Markdown',
        shortLabel: 'Bid Rontok & Jebakan Nyangkut',
        title: 'Support Patah Saat Penahan Besar Pergi',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu pelaku besar selesai menjual, tidak ada lagi bid besar yang menahan tekanan turun sehingga harga merosot cepat.',
        smartMoneyFootprint:
          'Block buy nyaris hilang dari pita tape, menyisakan ritel yang saling berebut keluar.',
        behavioralTrap:
          'Menolak cut loss dan berubah menjadi investor jangka panjang dadakan di puncak siklus.',
        visualCue: 'Harga meluncur jatuh di bawah Rp3.150 dengan delta block sangat negatif.',
        linkedTheoryId: 'theory-0841',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 3180, retailBuyLots: 2200, retailSellLots: 1100, blockBuyLots: 1650, blockSellLots: 1400, tapeSpeedTps: 34, avgTicketLot: 58, tapePrintTag: 'Berita positif angkat tape hijau' },
      { periodIndex: 1, label: 'H2', price: 3220, retailBuyLots: 2750, retailSellLots: 1200, blockBuyLots: 1300, blockSellLots: 2200, tapeSpeedTps: 42, avgTicketLot: 52, tapePrintTag: 'Ritel ramai HAKA, block mulai jual' },
      { periodIndex: 2, label: 'H3', price: 3240, retailBuyLots: 3150, retailSellLots: 1320, blockBuyLots: 950, blockSellLots: 2850, tapeSpeedTps: 46, avgTicketLot: 49, tapePrintTag: 'Iceberg sell tahan Rp3.250' },
      { periodIndex: 3, label: 'H4', price: 3250, retailBuyLots: 3550, retailSellLots: 1250, blockBuyLots: 800, blockSellLots: 3400, tapeSpeedTps: 50, avgTicketLot: 46, tapePrintTag: 'Tape cepat tapi harga macet', eventTag: 'Awal Churning' },
      { periodIndex: 4, label: 'H5', price: 3240, retailBuyLots: 3400, retailSellLots: 1480, blockBuyLots: 700, blockSellLots: 3850, tapeSpeedTps: 48, avgTicketLot: 44, tapePrintTag: 'Block sell 3.850 lot guyur antrean' },
      { periodIndex: 5, label: 'H6', price: 3255, retailBuyLots: 3800, retailSellLots: 1500, blockBuyLots: 680, blockSellLots: 4200, tapeSpeedTps: 53, avgTicketLot: 43, tapePrintTag: 'Effort besar hasil mini' },
      { periodIndex: 6, label: 'H7', price: 3235, retailBuyLots: 3100, retailSellLots: 1750, blockBuyLots: 620, blockSellLots: 3900, tapeSpeedTps: 44, avgTicketLot: 48, tapePrintTag: 'Pantulan mulai melemah' },
      { periodIndex: 7, label: 'H8', price: 3260, retailBuyLots: 4100, retailSellLots: 1620, blockBuyLots: 750, blockSellLots: 4650, tapeSpeedTps: 58, avgTicketLot: 51, tapePrintTag: 'Divergensi puncak makin lebar', eventTag: 'Sinyal Churning' },
      { periodIndex: 8, label: 'H9', price: 3320, retailBuyLots: 4850, retailSellLots: 1700, blockBuyLots: 600, blockSellLots: 5900, tapeSpeedTps: 72, avgTicketLot: 64, tapePrintTag: 'Upthrust! Guyuran 5.900 lot', eventTag: 'Puncak Upthrust' },
      { periodIndex: 9, label: 'H10', price: 3265, retailBuyLots: 3200, retailSellLots: 2150, blockBuyLots: 450, blockSellLots: 4800, tapeSpeedTps: 55, avgTicketLot: 69, tapePrintTag: 'Gagal bertahan di atas resisten' },
      { periodIndex: 10, label: 'H11', price: 3210, retailBuyLots: 2450, retailSellLots: 2400, blockBuyLots: 400, blockSellLots: 4100, tapeSpeedTps: 41, avgTicketLot: 72, tapePrintTag: 'Bid penahan hilang bertahap' },
      { periodIndex: 11, label: 'H12', price: 3160, retailBuyLots: 1900, retailSellLots: 2750, blockBuyLots: 350, blockSellLots: 3700, tapeSpeedTps: 37, avgTicketLot: 76, tapePrintTag: 'Jebol lantai Rp3.180' },
      { periodIndex: 12, label: 'H13', price: 3090, retailBuyLots: 1550, retailSellLots: 3150, blockBuyLots: 300, blockSellLots: 3200, tapeSpeedTps: 44, avgTicketLot: 82, tapePrintTag: 'Markdown cepat mulai terjadi', eventTag: 'Markdown' },
      { periodIndex: 13, label: 'H14', price: 3020, retailBuyLots: 1400, retailSellLots: 3300, blockBuyLots: 320, blockSellLots: 2900, tapeSpeedTps: 39, avgTicketLot: 78, tapePrintTag: 'Ritel terlambat panik cut loss' },
      { periodIndex: 14, label: 'H15', price: 2970, retailBuyLots: 1250, retailSellLots: 2950, blockBuyLots: 480, blockSellLots: 2400, tapeSpeedTps: 31, avgTicketLot: 70, tapePrintTag: 'Harapan pantulan palsu di Rp2.970' },
      { periodIndex: 15, label: 'H16', price: 2920, retailBuyLots: 1100, retailSellLots: 2800, blockBuyLots: 520, blockSellLots: 2150, tapeSpeedTps: 28, avgTicketLot: 66, tapePrintTag: 'Tren turun berlanjut' },
    ],
    checkpoints: [
      {
        id: 'dst-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'Tape hijau meledak 50 transaksi/detik tapi harga macet di Rp3.250 dan block sell 3.400 lot',
        tapeSituationNote: 'Volume besar tidak menghasilkan kemajuan harga berarti (churning awal).',
        options: [
          {
            id: 'dst-k1-a',
            label: 'A',
            actionText: 'Kurangi 40% posisi profit dan kencangkan stop-loss di bawah Rp3.180',
            outcome: 'optimal',
            baseReturnPct: 3.1,
            sensitivityMult: 0.016,
            disciplineScore: 96,
            diagnosis: 'Tajam: Anda membaca peringatan dini dari ketimpangan tenaga beli ritel vs guyuran block.',
            playbookRule: 'Volume besar di puncak dengan harga stagnan adalah ciri klasik pasokan sedang dilepas.',
            linkedTheoryId: 'theory-0831',
          },
          {
            id: 'dst-k1-b',
            label: 'B',
            actionText: 'Berhenti menambah posisi baru dan amati reaksi offer di Rp3.250–Rp3.280',
            outcome: 'prudent',
            baseReturnPct: 2.0,
            sensitivityMult: 0.011,
            disciplineScore: 83,
            diagnosis: 'Waspada: menghentikan FOMO menyelamatkan Anda dari memperburuk harga rata-rata.',
            playbookRule: 'Ketika arus besar berlawanan dengan arus kecil, rem ekspansi posisi terlebih dahulu.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'dst-k1-c',
            label: 'C',
            actionText: 'Tahan seluruh posisi tanpa stop karena berita fundamental masih terdengar sangat bagus',
            outcome: 'risky',
            baseReturnPct: -1.8,
            sensitivityMult: -0.014,
            disciplineScore: 35,
            diagnosis: 'Terlena narasi: harga dan arus dana kerap berbalik jauh sebelum berita berubah.',
            playbookRule: 'Berita puncak sering menjadi latar belakang sempurna bagi fase distribusi.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'dst-k1-d',
            label: 'D',
            actionText: 'Tambah beli agresif karena mengira tape hijau ramai pasti menjamin breakout besar',
            outcome: 'trap',
            baseReturnPct: -4.2,
            sensitivityMult: -0.025,
            disciplineScore: 10,
            diagnosis: 'Menjadi likuiditas keluar: membeli tepat saat iceberg sell menyiram pasar.',
            playbookRule: 'Ramai tidak selalu berarti kuat; selalu bandingkan lot besar dengan progres harga.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'dst-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'Upthrust ke Rp3.320! Euforia memuncak sementara block sell mencetak rekor 5.900 lot',
        tapeSituationNote: 'Laju tape mencapai 72 transaksi/detik dengan lonjakan jual tersembunyi.',
        options: [
          {
            id: 'dst-k2-a',
            label: 'A',
            actionText: 'Ambil profit mayoritas di area euforia Rp3.280–Rp3.320 tanpa ragu',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            sensitivityMult: 0.019,
            disciplineScore: 98,
            diagnosis: 'Eksekusi institusi: memanfaatkan lonjakan likuiditas terakhir untuk keluar bersih.',
            playbookRule: 'Jual ke dalam euforia saat block sell memecahkan rekor tertinggi siklus.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'dst-k2-b',
            label: 'B',
            actionText: 'Pasang stop ketat di Rp3.240 sehingga otomatis keluar begitu upthrust gagal',
            outcome: 'prudent',
            baseReturnPct: 2.4,
            sensitivityMult: 0.013,
            disciplineScore: 86,
            diagnosis: 'Terlindungi: disiplin harga menyelamatkan profit meski keluar sedikit di bawah pucuk.',
            playbookRule: 'Gagal bertahan di atas resisten baru adalah tanda konfirmasi upthrust.',
            linkedTheoryId: 'theory-0831',
          },
          {
            id: 'dst-k2-c',
            label: 'C',
            actionText: 'Berharap target lebih tinggi lagi dan membiarkan sinyal jual terlewati',
            outcome: 'risky',
            baseReturnPct: -2.1,
            sensitivityMult: -0.015,
            disciplineScore: 30,
            diagnosis: 'Keserakahan: membiarkan sinyal pembalikan jelas tanpa perlindungan profit.',
            playbookRule: 'Jangan tukar keuntungan nyata dengan angan-angan tanpa dukungan arus dana besar.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'dst-k2-d',
            label: 'D',
            actionText: 'HAKA breakout di Rp3.320 karena takut ketinggalan roket ke harga Rp4.000',
            outcome: 'trap',
            baseReturnPct: -5.2,
            sensitivityMult: -0.03,
            disciplineScore: 8,
            diagnosis: 'Terjebak pucuk upthrust: membeli tepat saat distribusi klimaks sedang dieksekusi.',
            playbookRule: 'Breakout di atas churning negatif adalah salah satu jebakan paling mahal di bursa.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'dst-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Support Rp3.180 patah, harga meluncur ke Rp3.090 tanpa adanya block buy penahan',
        tapeSituationNote: 'Bid tipis dan block sell masih mendominasi 3.200 lot.',
        options: [
          {
            id: 'dst-k3-a',
            label: 'A',
            actionText: 'Disiplin keluar penuh sisa posisi dan tunggu fase akumulasi baru di bawah',
            outcome: 'optimal',
            baseReturnPct: 2.7,
            sensitivityMult: 0.014,
            disciplineScore: 95,
            diagnosis: 'Menyelamatkan modal: Anda keluar saat markdown baru mulai tanpa berharap keajaiban.',
            playbookRule: 'Saat penopang besar pergi, jangan berdiri di bawah tangga yang jatuh.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'dst-k3-b',
            label: 'B',
            actionText: 'Tetap di uang tunai dan catat zona Rp2.900 ke bawah untuk mengecek kembalinya iceberg',
            outcome: 'prudent',
            baseReturnPct: 1.9,
            sensitivityMult: 0.01,
            disciplineScore: 85,
            diagnosis: 'Sabar: menjaga daya beli untuk peluang dengan struktur risiko jauh lebih sehat.',
            playbookRule: 'Posisi tunai adalah posisi aktif saat pasar berada dalam fase markdown.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'dst-k3-c',
            label: 'C',
            actionText: 'Averaging down cepat di Rp3.090 karena mengira sudah diskon 7% dari puncak',
            outcome: 'risky',
            baseReturnPct: -2.4,
            sensitivityMult: -0.016,
            disciplineScore: 28,
            diagnosis: 'Bias jangkar: harga terlihat murah hanya dibanding puncak euforia yang salah.',
            playbookRule: 'Jangan averaging down selama delta block masih menukik tanpa bukti absorpsi.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'dst-k3-d',
            label: 'D',
            actionText: 'Menutup aplikasi dan menolak menjual meski kerugian terus membengkak',
            outcome: 'trap',
            baseReturnPct: -4.6,
            sensitivityMult: -0.028,
            disciplineScore: 10,
            diagnosis: 'Jebakan investor nyangkut: mengunci modal mati di saham berarus keluar besar.',
            playbookRule: 'Menolak melihat realitas tape tidak menghentikan harga turun lebih jauh.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
    ],
  },
  {
    id: 'dist-crossing-negosiasi',
    shortTitle: 'Crossing Negosiasi & Pelepasan',
    title: 'Ilusi Volume Crossing & Distribusi Bertahap ke Ritel',
    categoryTag: 'Crossing & Flow',
    difficulty: 'Lanjutan',
    marketContext: 'Saham Konglomerasi · Area Rp840–Rp890',
    whySummary:
      'Lonjakan volume raksasa akibat transaksi crossing di pasar negosiasi atau lelang penutupan sering disalahartikan ritel sebagai akumulasi baru, padahal di pasar reguler barang dilepas perlahan ke bid.',
    retailSurfaceText:
      'Grafik harian menampilkan batang volume raksasa dan berita transaksi bernilai ratusan miliar.',
    hiddenRealityText:
      'Transaksi crossing hanya memindahkan kepemilikan antar-pihak; sementara tape reguler memperlihatkan block sell konsisten memanfaatkan minat beli ritel yang terpicu.',
    actionSummary:
      'Pisahkan transaksi crossing/negosiasi satu kali dari aliran block trade berkelanjutan di papan reguler sebelum menyimpulkan akumulasi.',
    defaultParams: {
      blockThresholdLot: 3500,
      absorptionSensitivity: 55,
    },
    relatedTheoryIds: ['theory-0871', 'theory-1531', 'theory-1591', 'theory-0811'],
    causalSteps: [
      {
        id: 'crs-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Volume',
        shortLabel: 'Spike Crossing Raksasa',
        title: 'Transaksi Negosiasi Menciptakan Sensasi Ramai',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Pemindahan saham antar-entitas terafiliasi atau rebalancing indeks memunculkan angka volume harian spektakuler di layar ringkas.',
        smartMoneyFootprint:
          'Di papan reguler, pergerakan harga sebenarnya biasa saja dan tidak ada dorongan block buy lanjutan.',
        behavioralTrap:
          'Langsung menyimpulkan "bandar besar sedang borong!" hanya dari satu batang volume harian tinggi.',
        visualCue: 'Satu lonjakan volume di awal tanpa kenaikan konsisten di delta block reguler.',
        linkedTheoryId: 'theory-0871',
      },
      {
        id: 'crs-s2',
        stepOrder: 2,
        stageTag: 'Pemancing',
        shortLabel: 'Dorong Tipis Pancing Tape',
        title: 'Kenaikan Semu dengan Lot Kecil Mengundang FOMO',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Kenaikan beberapa tick menggunakan order reguler kecil membuat saham masuk daftar top gainer/frekuensi dan mengundang ritel.',
        smartMoneyFootprint:
          'Ritel berbondong-bondong HAKA, sedangkan block sell mulai mengalir di Rp875–Rp890.',
        behavioralTrap:
          'Mengira berita crossing tadi benar-benar mulai mendorong tren baru ke atas Rp1.000.',
        visualCue: 'Harga mengapung ke Rp885 sementara garis delta block justru menukik merah.',
        linkedTheoryId: 'theory-1531',
      },
      {
        id: 'crs-s3',
        stepOrder: 3,
        stageTag: 'Pelepasan',
        shortLabel: 'Distribusi Diam-Diam di Bid',
        title: 'Pelepasan Inventaris Berlanjut ke Likuiditas Ritel',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Selama antrean bid ritel masih tebal karena narasi crossing, distribusi reguler dapat berlangsung halus tanpa memicu kepanikan.',
        smartMoneyFootprint:
          'Rasio block sell di papan reguler mendominasi beruntun selama 4 sesi berturut-turut.',
        behavioralTrap:
          'Membeli pullback dangkal karena mengira sedang mendapat harga diskon di bawah harga crossing.',
        visualCue: 'Batang merah block sell konsisten menumpuk sementara harga perlahan miring turun.',
        linkedTheoryId: 'theory-1591',
      },
      {
        id: 'crs-s4',
        stepOrder: 4,
        stageTag: 'Realisasi',
        shortLabel: 'Kembali di Bawah Harga Awal',
        title: 'Spread Melebar & Likuiditas Menyusut',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Ketika minat ritel reda, harga turun kembali menembus Rp840 dan pihak yang tadi membeli kehilangan likuiditas keluar.',
        smartMoneyFootprint:
          'Volume reguler menciut drastis sementara penjual besar sudah lama menuntaskan pelepasannya.',
        behavioralTrap:
          'Meyakinkan diri bahwa saham masih aman selama belum menyentuh harga terendah tahun lalu.',
        visualCue: 'Harga tergelincir di bawah rentang awal disertai delta block sangat negatif.',
        linkedTheoryId: 'theory-0811',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 845, retailBuyLots: 1400, retailSellLots: 1200, blockBuyLots: 2600, blockSellLots: 2100, tapeSpeedTps: 18, avgTicketLot: 68, tapePrintTag: 'Pergerakan reguler masih netral' },
      { periodIndex: 1, label: 'H2', price: 850, retailBuyLots: 2400, retailSellLots: 1150, blockBuyLots: 4200, blockSellLots: 4000, tapeSpeedTps: 36, avgTicketLot: 124, tapePrintTag: 'Crossing besar pindah tangan', eventTag: 'Spike Crossing' },
      { periodIndex: 2, label: 'H3', price: 860, retailBuyLots: 3100, retailSellLots: 1100, blockBuyLots: 2200, blockSellLots: 3100, tapeSpeedTps: 42, avgTicketLot: 76, tapePrintTag: 'Euforia berita crossing mulai muncul' },
      { periodIndex: 3, label: 'H4', price: 870, retailBuyLots: 3450, retailSellLots: 1280, blockBuyLots: 1650, blockSellLots: 3800, tapeSpeedTps: 45, avgTicketLot: 64, tapePrintTag: 'Tape hijau ramai, block reguler jual' },
      { periodIndex: 4, label: 'H5', price: 880, retailBuyLots: 3800, retailSellLots: 1350, blockBuyLots: 1400, blockSellLots: 4450, tapeSpeedTps: 49, avgTicketLot: 59, tapePrintTag: 'Masuk top frekuensi ritel' },
      { periodIndex: 5, label: 'H6', price: 885, retailBuyLots: 4100, retailSellLots: 1400, blockBuyLots: 1250, blockSellLots: 5100, tapeSpeedTps: 52, avgTicketLot: 57, tapePrintTag: 'Block sell 5.100 lot di offer', eventTag: 'Puncak Pancingan' },
      { periodIndex: 6, label: 'H7', price: 875, retailBuyLots: 3250, retailSellLots: 1550, blockBuyLots: 1100, blockSellLots: 4700, tapeSpeedTps: 41, avgTicketLot: 62, tapePrintTag: 'Ritel tangkap barang di Rp875' },
      { periodIndex: 7, label: 'H8', price: 870, retailBuyLots: 2900, retailSellLots: 1700, blockBuyLots: 980, blockSellLots: 4600, tapeSpeedTps: 38, avgTicketLot: 65, tapePrintTag: 'Distribusi halus ke antrean bid' },
      { periodIndex: 8, label: 'H9', price: 860, retailBuyLots: 2550, retailSellLots: 1850, blockBuyLots: 880, blockSellLots: 4300, tapeSpeedTps: 33, avgTicketLot: 68, tapePrintTag: 'Harga miring turun di bawah rata-rata' },
      { periodIndex: 9, label: 'H10', price: 855, retailBuyLots: 2200, retailSellLots: 2050, blockBuyLots: 750, blockSellLots: 4050, tapeSpeedTps: 29, avgTicketLot: 71, tapePrintTag: 'Tesis diskon crossing mulai retak', eventTag: 'Uji Ulang Gagal' },
      { periodIndex: 10, label: 'H11', price: 845, retailBuyLots: 1850, retailSellLots: 2300, blockBuyLots: 680, blockSellLots: 3900, tapeSpeedTps: 27, avgTicketLot: 74, tapePrintTag: 'Support Rp845 diuji berulang' },
      { periodIndex: 11, label: 'H12', price: 830, retailBuyLots: 1500, retailSellLots: 2650, blockBuyLots: 620, blockSellLots: 3650, tapeSpeedTps: 31, avgTicketLot: 79, tapePrintTag: 'Jebol di bawah harga crossing' },
      { periodIndex: 12, label: 'H13', price: 815, retailBuyLots: 1250, retailSellLots: 2800, blockBuyLots: 550, blockSellLots: 3100, tapeSpeedTps: 25, avgTicketLot: 72, tapePrintTag: 'Likuiditas beli mulai menghilang', eventTag: 'Bocor Bawah' },
      { periodIndex: 13, label: 'H14', price: 800, retailBuyLots: 1100, retailSellLots: 2600, blockBuyLots: 580, blockSellLots: 2750, tapeSpeedTps: 22, avgTicketLot: 68, tapePrintTag: 'Spread bid-offer melebar' },
      { periodIndex: 14, label: 'H15', price: 790, retailBuyLots: 980, retailSellLots: 2450, blockBuyLots: 640, blockSellLots: 2400, tapeSpeedTps: 19, avgTicketLot: 65, tapePrintTag: 'Volume menyusut sepi' },
      { periodIndex: 15, label: 'H16', price: 780, retailBuyLots: 900, retailSellLots: 2300, blockBuyLots: 700, blockSellLots: 2200, tapeSpeedTps: 17, avgTicketLot: 62, tapePrintTag: 'Sisa distribusi mereda di bawah Rp800' },
    ],
    checkpoints: [
      {
        id: 'crs-k1',
        code: 'K1',
        periodIndex: 2,
        headline: 'Berita crossing ratusan miliar viral! Tape ritel hijau ramai, tapi block reguler net sell',
        tapeSituationNote: 'Crossing hanya perpindahan tangan (netral), sementara papan reguler bocor jual.',
        options: [
          {
            id: 'crs-k1-a',
            label: 'A',
            actionText: 'Abaikan sensasi crossing dan verifikasi arus block bersih khusus papan reguler',
            outcome: 'optimal',
            baseReturnPct: 2.9,
            sensitivityMult: 0.015,
            disciplineScore: 95,
            diagnosis: 'Analitis: membedakan transaksi negosiasi satu kali dari akumulasi reguler berkelanjutan.',
            playbookRule: 'Selalu pisahkan volume pasar negosiasi dari delta bersih pasar reguler.',
            linkedTheoryId: 'theory-0871',
          },
          {
            id: 'crs-k1-b',
            label: 'B',
            actionText: 'Tunggu 3–4 sesi apakah harga bertahan di atas Rp865 dengan block buy konsisten',
            outcome: 'prudent',
            baseReturnPct: 2.1,
            sensitivityMult: 0.012,
            disciplineScore: 86,
            diagnosis: 'Bijak: memberi waktu bagi pasar untuk membuktikan niat asli di balik transaksi besar.',
            playbookRule: 'Akumulasi sejati selalu tercermin pada konsistensi, bukan satu angka mencolok.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'crs-k1-c',
            label: 'C',
            actionText: 'Masuk posisi spekulatif karena berharap pelaku crossing bakal segera menggerek harga',
            outcome: 'risky',
            baseReturnPct: -1.7,
            sensitivityMult: -0.013,
            disciplineScore: 36,
            diagnosis: 'Asumsi rapuh: banyak transaksi crossing murni urusan pajak, repo, atau pelepasan saham.',
            playbookRule: 'Jangan berasumsi harga crossing otomatis menjadi lantai baja di pasar reguler.',
            linkedTheoryId: 'theory-1591',
          },
          {
            id: 'crs-k1-d',
            label: 'D',
            actionText: 'Beli penuh mengejar narasi viral "bandar sudah masuk ratusan miliar!"',
            outcome: 'trap',
            baseReturnPct: -4.1,
            sensitivityMult: -0.024,
            disciplineScore: 12,
            diagnosis: 'Jebakan narasi crossing: Anda menjadi pembeli keluar bagi pihak yang menjual reguler.',
            playbookRule: 'Headline transaksi besar kerap menjadi umpan likuiditas terbaik di papan reguler.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'crs-k2',
        code: 'K2',
        periodIndex: 5,
        headline: 'Harga menyentuh Rp885 masuk top frekuensi, tapi block sell meledak 5.100 lot',
        tapeSituationNote: 'Kontras tajam: delta ritel sangat positif sedangkan delta block terjun.',
        options: [
          {
            id: 'crs-k2-a',
            label: 'A',
            actionText: 'Hindari entri baru dan jual seluruh posisi spekulatif ke dalam ramainya antrean beli',
            outcome: 'optimal',
            baseReturnPct: 3.5,
            sensitivityMult: 0.017,
            disciplineScore: 97,
            diagnosis: 'Sangat disiplin: tidak terpesona status top frekuensi dan tegas membaca arus keluar.',
            playbookRule: 'Ramainya top frekuensi diiringi block sell besar adalah lampu merah klasik.',
            linkedTheoryId: 'theory-0871',
          },
          {
            id: 'crs-k2-b',
            label: 'B',
            actionText: 'Kunci modal dengan stop ketat di bawah Rp860 dan tutup pintu pembelian tambahan',
            outcome: 'prudent',
            baseReturnPct: 2.3,
            sensitivityMult: 0.012,
            disciplineScore: 84,
            diagnosis: 'Aman: membatasi kerugian jika distribusi benar-benar berlanjut ke bawah.',
            playbookRule: 'Stop disiplin menyelamatkan portofolio ketika tesis arus dana batal.',
            linkedTheoryId: 'theory-0811',
          },
          {
            id: 'crs-k2-c',
            label: 'C',
            actionText: 'Pertahankan karena harga masih terlihat hijau hari ini dan ramai diperbincangkan',
            outcome: 'risky',
            baseReturnPct: -1.9,
            sensitivityMult: -0.015,
            disciplineScore: 32,
            diagnosis: 'Ilusi hijau harian: harga penutupan tinggi dapat menutupi distribusi aktif sepanjang sesi.',
            playbookRule: 'Lihat siapa yang menaruh lot besar, bukan warna papan ringkas semata.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'crs-k2-d',
            label: 'D',
            actionText: 'Tambah beli besar di Rp885 karena takut kehilangan reli breakout',
            outcome: 'trap',
            baseReturnPct: -4.8,
            sensitivityMult: -0.028,
            disciplineScore: 10,
            diagnosis: 'Sangat mahal: membeli tepat di puncak pancingan distribusi reguler.',
            playbookRule: 'Jangan pernah kejar harga saat delta block dan delta ritel berlawanan arah di resisten.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'crs-k3',
        code: 'K3',
        periodIndex: 9,
        headline: 'Harga kembali ke Rp855 (mendekati harga crossing awal) dengan block sell 4.050 lot',
        tapeSituationNote: 'Banyak ritel menganggap area ini diskon murah di bawah puncak Rp885.',
        options: [
          {
            id: 'crs-k3-a',
            label: 'A',
            actionText: 'Tolak jebakan "diskon crossing"; tetap di luar hingga block sell mereda tuntas',
            outcome: 'optimal',
            baseReturnPct: 2.8,
            sensitivityMult: 0.015,
            disciplineScore: 95,
            diagnosis: 'Presisi: menyelamatkan diri dari penurunan lanjutan ke bawah Rp800.',
            playbookRule: 'Harga crossing masa lalu bukan jaminan keamanan jika aliran kini terus keluar.',
            linkedTheoryId: 'theory-0811',
          },
          {
            id: 'crs-k3-b',
            label: 'B',
            actionText: 'Catat di watchlist saja dan syaratkan 3 sesi beruntun block buy > block sell sebelum lirik',
            outcome: 'prudent',
            baseReturnPct: 2.0,
            sensitivityMult: 0.011,
            disciplineScore: 86,
            diagnosis: 'Objektif: mengganti opini subjektif dengan syarat data arus dana yang terukur.',
            playbookRule: 'Daftar tunggu berbasis aturan menjauhkan Anda dari spekulasi terburu-buru.',
            linkedTheoryId: 'theory-1591',
          },
          {
            id: 'crs-k3-c',
            label: 'C',
            actionText: 'Beli untuk swing singkat mengharap bandar akan membela harga modal crossing-nya',
            outcome: 'risky',
            baseReturnPct: -2.2,
            sensitivityMult: -0.016,
            disciplineScore: 28,
            diagnosis: 'Mitos pasar: pelaku besar kerap menjual di luar papan reguler atau sudah hedge posisi.',
            playbookRule: 'Anda tidak pernah tahu harga pokok bersih sesungguhnya dari entitas di balik crossing.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'crs-k3-d',
            label: 'D',
            actionText: 'Averaging down terus tiap turun 15 poin karena yakin tidak mungkin rugi',
            outcome: 'trap',
            baseReturnPct: -4.5,
            sensitivityMult: -0.027,
            disciplineScore: 9,
            diagnosis: 'Terjebak ilusi rata-rata turun: memperbesar eksposur di tren turun tanpa penahan.',
            playbookRule: 'Menambah posisi pada arus distribusi aktif mempercepat kehancuran modal.',
            linkedTheoryId: 'theory-0411',
          },
        ],
      },
    ],
  },
];

export function getAccumulationScenarioById(id: string): AccumulationScenario {
  return (
    ACCUMULATION_SCENARIOS.find((s) => s.id === id) ?? ACCUMULATION_SCENARIOS[0]
  );
}

function buildTapePrintsForPoint(
  pt: AccumulationPeriodData,
  thresholdLot: number
): LiveTapePrint[] {
  const times = ['09:14:08', '09:42:19', '10:28:51', '11:09:34', '13:47:12', '15:48:26'];
  const tickStep = pt.price >= 2000 ? 10 : pt.price >= 500 ? 5 : 2;
  const blockBuyMajor = Math.round(pt.blockBuyLots * 0.58);
  const blockBuyMinor = Math.max(200, Math.round(pt.blockBuyLots * 0.42));
  const blockSellMajor = Math.round(pt.blockSellLots * 0.6);
  const blockSellMinor = Math.max(200, Math.round(pt.blockSellLots * 0.4));
  const retailBuySample = Math.max(50, Math.round(pt.retailBuyLots * 0.22));
  const retailSellSample = Math.max(50, Math.round(pt.retailSellLots * 0.24));

  const raw: Array<{
    timeLabel: string;
    price: number;
    lots: number;
    side: 'HAKA' | 'HAKI';
    note: string;
  }> = [
    {
      timeLabel: times[0],
      price: pt.price - tickStep,
      lots: retailSellSample,
      side: 'HAKI',
      note: 'Pelepasan ritel di bid',
    },
    {
      timeLabel: times[1],
      price: pt.price,
      lots: blockBuyMajor,
      side: 'HAKA',
      note: pt.blockBuyLots >= pt.blockSellLots ? 'Serapan / dorongan block utama' : 'Coba tahan tekanan',
    },
    {
      timeLabel: times[2],
      price: pt.price + tickStep,
      lots: retailBuySample,
      side: 'HAKA',
      note: 'Pesanan kecil mengikuti momentum',
    },
    {
      timeLabel: times[3],
      price: pt.price,
      lots: blockSellMajor,
      side: 'HAKI',
      note: pt.blockSellLots > pt.blockBuyLots ? 'Guyuran block di offer/bid' : 'Ambil untung terbatas',
    },
    {
      timeLabel: times[4],
      price: pt.price - tickStep,
      lots: blockBuyMinor,
      side: 'HAKA',
      note: 'Lanjutan antrean iceberg',
    },
    {
      timeLabel: times[5],
      price: pt.price,
      lots: blockSellMinor,
      side: 'HAKI',
      note: 'Pelepasan menjelang tutup sesi',
    },
  ];

  return raw.map((item, idx) => ({
    id: `tape-${pt.periodIndex}-${idx}`,
    ...item,
    classification: item.lots >= thresholdLot ? 'block' : 'retail',
  }));
}

export function computeAccumulationSummary(
  scenario: AccumulationScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: AccumulationParams
): AccumulationRunSummary {
  const safeThreshold = clamp(Math.round(params.blockThresholdLot), 1000, 6000);
  const safeSensitivity = clamp(Math.round(params.absorptionSensitivity), 20, 100);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  // Higher threshold filters more medium prints out of block classification
  const thresholdFactor = clamp(scenario.defaultParams.blockThresholdLot / safeThreshold, 0.45, 1.55);

  let runningRetail = 0;
  let runningBlock = 0;

  const simulatedTimeline: SimulatedAccumulationPoint[] = scenario.timeline.map((pt) => {
    const effectiveBlockBuyLots = Math.round(pt.blockBuyLots * thresholdFactor);
    const effectiveBlockSellLots = Math.round(pt.blockSellLots * thresholdFactor);
    const retailNetLots = pt.retailBuyLots - pt.retailSellLots;
    const blockNetLots = effectiveBlockBuyLots - effectiveBlockSellLots;

    runningRetail += retailNetLots;
    runningBlock += blockNetLots;

    const totalVolumeLots =
      pt.retailBuyLots + pt.retailSellLots + pt.blockBuyLots + pt.blockSellLots;
    const blockSharePct =
      totalVolumeLots > 0
        ? round2(((effectiveBlockBuyLots + effectiveBlockSellLots) / totalVolumeLots) * 100)
        : 0;

    return {
      ...pt,
      retailNetLots,
      blockNetLots,
      cumulativeRetailDelta: runningRetail,
      cumulativeBlockDelta: runningBlock,
      effectiveBlockBuyLots,
      effectiveBlockSellLots,
      totalVolumeLots,
      blockSharePct,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];
  const sensScale = safeSensitivity / 60;
  const weightedBlock = currentPt.cumulativeBlockDelta * sensScale;
  const currentBlockNetLots = currentPt.blockNetLots;
  const currentRetailNetLots = currentPt.retailNetLots;

  const verdict: AccumulationVerdict =
    weightedBlock >= 4500
      ? 'akumulasi_senyap'
      : weightedBlock <= -4500
        ? 'distribusi_tersembunyi'
        : 'netral_transisi';

  const stealthScore = Math.round(
    clamp(
      (Math.abs(currentPt.cumulativeBlockDelta) / 28000) * 65 * sensScale +
        (currentPt.cumulativeBlockDelta * currentPt.cumulativeRetailDelta < 0 ? 28 : 8),
      12,
      98
    )
  );

  const divergenceDetected =
    (currentPt.cumulativeBlockDelta > 2500 && currentPt.cumulativeRetailDelta < -1500) ||
    (currentPt.cumulativeBlockDelta < -2500 && currentPt.cumulativeRetailDelta > 1500);

  const divergenceLabel =
    currentPt.cumulativeBlockDelta > 2500 && currentPt.cumulativeRetailDelta < -1500
      ? 'Divergensi Positif: Block Menyerap Saat Ritel Menjual'
      : currentPt.cumulativeBlockDelta < -2500 && currentPt.cumulativeRetailDelta > 1500
        ? 'Divergensi Negatif: Block Melepas Saat Ritel Euforia'
        : 'Belum Ada Divergensi Kuat';

  const liveTapePrints = buildTapePrintsForPoint(currentPt, safeThreshold);

  const calcOptionReturn = (opt: AccumulationCheckpointOption): number =>
    round2(opt.baseReturnPct + (safeSensitivity - 60) * opt.sensitivityMult);

  const checkpointEvals: EvaluatedAccumulationDecision[] = scenario.checkpoints.map((cp) => {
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
    stealthScore,
    currentBlockNetLots,
    currentRetailNetLots,
    cumulativeBlockDelta: currentPt.cumulativeBlockDelta,
    cumulativeRetailDelta: currentPt.cumulativeRetailDelta,
    currentBlockSharePct: currentPt.blockSharePct,
    divergenceDetected,
    divergenceLabel,
    liveTapePrints,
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

export function createDefaultAccumulationLabState(): AccumulationLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, AccumulationCaseProgress> = {};
  for (const s of ACCUMULATION_SCENARIOS) {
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
    activeScenarioId: ACCUMULATION_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadAccumulationLabState(): AccumulationLabLocalState {
  const fallback = createDefaultAccumulationLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(ACCUMULATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AccumulationLabLocalState>;
    const merged: Record<string, AccumulationCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of ACCUMULATION_SCENARIOS) {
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
              blockThresholdLot:
                typeof entry.params?.blockThresholdLot === 'number'
                  ? clamp(Math.round(entry.params.blockThresholdLot), 1000, 6000)
                  : s.defaultParams.blockThresholdLot,
              absorptionSensitivity:
                typeof entry.params?.absorptionSensitivity === 'number'
                  ? clamp(Math.round(entry.params.absorptionSensitivity), 20, 100)
                  : s.defaultParams.absorptionSensitivity,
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
    const validActive = ACCUMULATION_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
      ? (parsed.activeScenarioId as string)
      : ACCUMULATION_SCENARIOS[0].id;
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

export function saveAccumulationLabState(state: AccumulationLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ACCUMULATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function updateScenarioProgress(
  state: AccumulationLabLocalState,
  scenarioId: string,
  updater: (prev: AccumulationCaseProgress, scenario: AccumulationScenario) => AccumulationCaseProgress
): AccumulationLabLocalState {
  const scenario = getAccumulationScenarioById(scenarioId);
  const existing =
    state.scenarios[scenario.id] ?? createDefaultAccumulationLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: AccumulationLabLocalState = {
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
  saveAccumulationLabState(next);
  return next;
}

export function setAccumulationPlayhead(
  state: AccumulationLabLocalState,
  scenarioId: string,
  playheadIndex: number
): AccumulationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
  }));
}

export function setAccumulationCausalStep(
  state: AccumulationLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): AccumulationLabLocalState {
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

export function recordAccumulationDecision(
  state: AccumulationLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): AccumulationLabLocalState {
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

export function updateAccumulationParams(
  state: AccumulationLabLocalState,
  scenarioId: string,
  patch: Partial<AccumulationParams>
): AccumulationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    params: {
      blockThresholdLot:
        typeof patch.blockThresholdLot === 'number'
          ? clamp(Math.round(patch.blockThresholdLot), 1000, 6000)
          : prev.params.blockThresholdLot,
      absorptionSensitivity:
        typeof patch.absorptionSensitivity === 'number'
          ? clamp(Math.round(patch.absorptionSensitivity), 20, 100)
          : prev.params.absorptionSensitivity,
    },
  }));
}

export function updateAccumulationReflection(
  state: AccumulationLabLocalState,
  scenarioId: string,
  note: string
): AccumulationLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    reflectionNote: note.slice(0, 400),
  }));
}

export function resetAccumulationScenario(
  state: AccumulationLabLocalState,
  scenarioId: string
): AccumulationLabLocalState {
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
