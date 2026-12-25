export type BandarPhaseVerdict =
  | 'akumulasi_senyap'
  | 'markup_sehat'
  | 'distribusi_euforia'
  | 'netral_transisi';

export type BandarDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface SentimentBandarParams {
  mediaHypePct: number; // -100 (panik/pesimis) to +100 (euforia/pom-pom)
  brokerAccumPct: number; // -100 (distribusi masif) to +100 (akumulasi kuat)
}

export interface BandarTimelinePoint {
  periodIndex: number; // 0..15 (H1..H16)
  label: string; // H1..H16
  cumPriceReturnPct: number; // cumulative price change % from H1
  volumeLotsK: number; // daily volume (thousands of lots)
  baseBrokerAccumIdx: number; // cumulative Top-3 broker flow index
  baseMediaSentiment: number; // -100..+100
  eventTag?: string;
}

export interface BandarCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number; // 0..15
  highlightEndIdx: number; // 0..15
  whyItHappens: string;
  brokerFlowCue: string;
  mediaBiasTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface BandarCheckpointOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  styleTag: string;
  outcome: BandarDecisionOutcome;
  baseReturnDeltaPct: number;
  mediaSensitivity: number; // penalty/bonus when hype is extreme
  brokerSensitivity: number; // reward/penalty based on real broker accumulation
  disciplineScore: number;
  whyOutcomeOccurs: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface BandarCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number; // 0..15
  headline: string;
  mediaHeadlineQuote: string;
  brokerTapeNote: string;
  options: BandarCheckpointOption[]; // length 4
}

export interface SentimentBandarScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  issuerContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  headlineIllusionText: string;
  bandarRealityText: string;
  whySummary: string;
  actionSummary: string;
  defaultParams: SentimentBandarParams;
  relatedTheoryIds: string[];
  timeline: BandarTimelinePoint[]; // length 16
  causalSteps: BandarCausalStep[]; // length 4
  checkpoints: BandarCheckpoint[]; // length 3
}

export interface SimulatedBandarPoint {
  periodIndex: number;
  label: string;
  cumPriceReturnPct: number;
  volumeLotsK: number;
  brokerAccumIdx: number;
  mediaSentiment: number;
  eventTag?: string;
}

export interface EvaluatedCheckpointDecision {
  checkpoint: BandarCheckpoint;
  selectedOption: BandarCheckpointOption | null;
  effectiveReturnDeltaPct: number | null;
}

export interface SentimentBandarRunSummary {
  phaseVerdict: BandarPhaseVerdict;
  divergenceIndex: number; // -100..+100 (positive = bullish stealth accum, negative = bearish distribution hype)
  top3ConcentrationPct: number; // 15..85%
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedBandarPoint[];
  checkpointEvals: EvaluatedCheckpointDecision[];
}

export interface SentimentBandarCaseProgress {
  scenarioId: string;
  playheadIndex: number; // 0..15
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: SentimentBandarParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface SentimentBandarLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, SentimentBandarCaseProgress>;
  updatedAtIso: string;
}

export const SENTIMENT_BANDAR_STORAGE_KEY =
  'wealthrio.theory-hub.sentiment-bandar-lab.v1';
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

function makeTimeline(
  cumPrices: number[],
  volumes: number[],
  brokerIdxs: number[],
  sentiments: number[],
  eventMap: Record<number, string> = {}
): BandarTimelinePoint[] {
  return cumPrices.map((cumPriceReturnPct, idx) => ({
    periodIndex: idx,
    label: `H${idx + 1}`,
    cumPriceReturnPct,
    volumeLotsK: volumes[idx],
    baseBrokerAccumIdx: brokerIdxs[idx],
    baseMediaSentiment: sentiments[idx],
    eventTag: eventMap[idx],
  }));
}

export const SENTIMENT_BANDAR_SCENARIOS: SentimentBandarScenario[] = [
  {
    id: 'sb-euforia-distribusi',
    title: 'Pom-Pom Media & Distribusi Bandar di Puncak Euforia',
    shortTitle: 'Euforia & Distribusi',
    categoryTag: 'Hype Media Tinggi · Top-3 Net Sell',
    issuerContext: 'Simulasi Emiten Lapis 2 · Viral Grup & Berita',
    difficulty: 'PEMULA',
    headlineIllusionText:
      '“Target harga baru naik 2× lipat, semua berita dan influencer menyebut saham ini akan jadi pemenang tahun ini!”',
    bandarRealityText:
      'Saat euforia berita memuncak dan volume harian meledak, 3 broker pengendali justru diam-diam melepas barang besar-besaran (net sell) kepada ritel.',
    whySummary:
      'Pelaku besar tidak bisa menjual jutaan lot ketika pasar sepi tanpa membanting harga. Mereka membutuhkan gelombang berita positif dan FOMO publik sebagai likuiditas keluar (exit liquidity) sehingga distribusi berjalan mulus di harga tinggi.',
    actionSummary:
      'Bandingkan selalu arah harga kumulatif dengan arus akumulasi broker (Top-3) dan volume. Ketika media paling optimis namun indeks broker berbalik turun, mulailah mengunci laba bertahap dan hindari mengejar pucuk.',
    defaultParams: {
      mediaHypePct: 78,
      brokerAccumPct: -68,
    },
    relatedTheoryIds: [
      'theory-2031', // NLP Sentimen Laporan & Keterbukaan
      'theory-0871', // Konsentrasi Broker & Foreign Flow
      'theory-0211', // Siklus Wyckoff
      'theory-0461', // Herding & Information Cascades
      'theory-1491', // Simulasi Bracket SL/TP & Partial Exit
    ],
    timeline: makeTimeline(
      [0, 3, 7, 13, 18, 25, 31, 34, 32, 27, 21, 16, 11, 7, 4, 2],
      [28, 34, 46, 58, 66, 84, 112, 128, 96, 82, 74, 58, 49, 44, 39, 36],
      [18, 32, 48, 62, 70, 62, 44, 18, -14, -46, -68, -82, -92, -98, -102, -104],
      [-10, 5, 22, 40, 58, 76, 88, 94, 82, 54, 28, 4, -18, -32, -40, -45],
      { 3: 'Rumor Naik', 6: 'Viral Media', 10: 'Distribusi', 14: 'Pendinginan' }
    ),
    causalSteps: [
      {
        id: 'sb1-s1',
        stepOrder: 1,
        stageTag: 'Akumulasi Awal',
        shortLabel: 'Sepi Berita, Barang Terkumpul',
        title: 'Harga & Broker Sama-sama Naik Saat Media Masih Netral',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Fase paling sehat terjadi sebelum ramai dibicarakan. Top-3 broker menyerap pasokan secara teratur sehingga harga naik bertahap dengan volume terkendali.',
        brokerFlowCue: 'Indeks akumulasi broker naik mulus searah harga (+18 menuju +62).',
        mediaBiasTrap: 'Mengabaikan saham tenang karena belum ada headline sensasional.',
        visualCue: 'H1–H4 memperlihatkan garis harga dan garis broker naik berdampingan.',
        linkedTheoryId: 'theory-0871',
      },
      {
        id: 'sb1-s2',
        stepOrder: 2,
        stageTag: 'Amplifikasi Media',
        shortLabel: 'Narasi Positif Mulai Viral',
        title: 'Berita Optimis & Target Tinggi Memicu Gelombang Pembeli Baru',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Setelah kenaikan awal menarik perhatian, liputan media dan percakapan grup ramai memproyeksikan kenaikan tanpa batas. Volume melonjak tajam, memberi ruang sempurna bagi pelaku awal untuk mulai melepas posisi.',
        brokerFlowCue: 'Harga masih naik ke +34%, namun indeks akumulasi broker justru berbalik jatuh dari +70 ke +18.',
        mediaBiasTrap: 'Herding & Confirmation Bias: merasa aman karena “semua orang juga ikut beli”.',
        visualCue: 'H5–H8 menampilkan divergensi klasik: harga memuncak sementara kurva broker meluncur turun.',
        linkedTheoryId: 'theory-2031',
      },
      {
        id: 'sb1-s3',
        stepOrder: 3,
        stageTag: 'Distribusi Aktif',
        shortLabel: 'Jual Besar ke Ritel FOMO',
        title: 'Likuiditas Pembeli Telat Menyerap Sisa Guyuran Bandar',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Media masih bernada optimistis saat harga turun tipis (−2% s.d. −7% dari puncak), membuat ritel memandangnya sebagai “diskon”. Padahal broker utama sedang menuntaskan net sell besar.',
        brokerFlowCue: 'Indeks akumulasi broker terjun menembus negatif (−14 hingga −82) disertai volume merah besar.',
        mediaBiasTrap: 'Anchoring ke Harga Puncak (+34%): menganggap harga +21% pasti murah.',
        visualCue: 'H9–H12 menandai volume tetap ramai saat harga dan arus broker sama-sama turun tajam.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'sb1-s4',
        stepOrder: 4,
        stageTag: 'Penurunan Sepi',
        shortLabel: 'Euforia Padam, Ritel Terjebak',
        title: 'Hype Reda dan Harga Kembali ke Area Awal Sebelum Berita',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu distribusi selesai, media beralih ke saham lain dan volume menyusut drastis. Pembeli puncak menghadapi kerugian besar tanpa katalis penyokong baru.',
        brokerFlowCue: 'Arus broker negatif mendatar di −104 tanpa tanda akumulasi ulang.',
        mediaBiasTrap: 'Loss Aversion: menahan posisi nyangkut terlalu lama sambil berharap berita viral terulang.',
        visualCue: 'H13–H16 kembali mendekati +2% dengan sentimen media turun ke −45.',
        linkedTheoryId: 'theory-0461',
      },
    ],
    checkpoints: [
      {
        id: 'sb1-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'H5: Harga sudah naik +18% & mulai sering disebut di kanal berita',
        mediaHeadlineQuote: '“Emiten ini diproyeksikan jadi bintang baru berkat momentum volume tinggi.”',
        brokerTapeNote: 'Top-3 broker masih net buy kumulatif kuat (+70), namun laju tambah lot mulai melambat.',
        options: [
          {
            id: 'sb1-k1-a',
            code: 'A',
            label: 'Ikuti Bertahap Porsi Kecil & Pasang Trailing Take-Profit Ketat',
            styleTag: 'Terukur & Fleksibel',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.4,
            mediaSensitivity: 0.4,
            brokerSensitivity: 1.0,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Masih ada ruang reli saat momentum sehat, namun ukuran kecil dan trailing TP melindungi keuntungan jika distribusi dimulai.',
            playbookRule: 'Saat sentimen mulai memanas, kurangi ukuran entri baru dan perketat pengaman laba.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb1-k1-b',
            code: 'B',
            label: 'Tahan Posisi Lama Tanpa Menambah Lot di Area Tengah Reli',
            styleTag: 'Disiplin Tanpa FOMO',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.1,
            mediaSensitivity: 0.2,
            brokerSensitivity: 0.8,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Menghindari pembelian tambahan di harga mulai tinggi menjaga harga rata-rata tetap aman.',
            playbookRule: 'Jangan menaikkan risiko tepat ketika perhatian media baru meledak.',
            linkedTheoryId: 'theory-1481',
          },
          {
            id: 'sb1-k1-c',
            code: 'C',
            label: 'Tambah Posisi Agresif Sambil Percaya Penuh pada Target Media',
            styleTag: 'Mulai FOMO',
            outcome: 'risky',
            baseReturnDeltaPct: -1.4,
            mediaSensitivity: -1.8,
            brokerSensitivity: 0.9,
            disciplineScore: 46,
            whyOutcomeOccurs:
              'Mengejar kenaikan berdasarkan target berita menggeser titik impas ke area rawan guyuran.',
            playbookRule: 'Verifikasi arus broker dan fundamental, bukan hanya headline target harga.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'sb1-k1-d',
            code: 'D',
            label: 'All-In Pakai Modal Tambahan Sebelum “Telat Naik Kereta”',
            styleTag: 'Terjebak Herding',
            outcome: 'trap',
            baseReturnDeltaPct: -3.8,
            mediaSensitivity: -3.0,
            brokerSensitivity: 1.1,
            disciplineScore: 16,
            whyOutcomeOccurs:
              'Masuk ukuran penuh saat euforia baru dimulai membuat Anda paling rentan menjadi likuiditas keluar.',
            playbookRule: 'Larang penggunaan modal penuh pada saham yang sudah melonjak puluhan persen dalam hitungan hari.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'sb1-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'H8: Puncak harga +34% & sentimen media menyentuh +94, namun Top-3 mulai jual!',
        mediaHeadlineQuote: '“Semua analis serempak optimistis! Rekor harga baru di depan mata!”',
        brokerTapeNote: 'Divergensi keras: harga masih +34% tetapi indeks akumulasi broker anjlok ke +18 (turun 52 poin dari puncak).',
        options: [
          {
            id: 'sb1-k2-a',
            code: 'A',
            label: 'Kunci Sebagian Besar Laba (Partial Exit 60–80%) di Tengah Ramainya Likuiditas',
            styleTag: 'Keluar Saat Ramai',
            outcome: 'optimal',
            baseReturnDeltaPct: 4.2,
            mediaSensitivity: -0.6,
            brokerSensitivity: -1.2,
            disciplineScore: 98,
            whyOutcomeOccurs:
              'Menjual saat volume ritel tinggi justru memberi eksekusi terbaik dengan slippage rendah tepat sebelum distribusi menjatuhkan harga.',
            playbookRule: 'Divergensi antara euforia media (+80 ke atas) dan penurunan broker Top-3 adalah sinyal kunci laba.',
            linkedTheoryId: 'theory-0871',
          },
          {
            id: 'sb1-k2-b',
            code: 'B',
            label: 'Pasang Bracket Stop-Loss Ketat di Bawah Harga +28% untuk Sisa Posisi',
            styleTag: 'Proteksi Otomatis',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.0,
            mediaSensitivity: -0.8,
            brokerSensitivity: -0.9,
            disciplineScore: 84,
            whyOutcomeOccurs:
              'Walau tidak keluar tepat di puncak, pengaman otomatis memotong penurunan ke +2% dengan rapi.',
            playbookRule: 'Biarkan aturan harga objektif melindungi laba ketika sinyal arus order mulai berbalik.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb1-k2-c',
            code: 'C',
            label: 'Abaikan Arus Broker & Tunggu “Sampai Berita Benar-Benar Selesai”',
            styleTag: 'Confirmation Bias',
            outcome: 'risky',
            baseReturnDeltaPct: -2.8,
            mediaSensitivity: -2.0,
            brokerSensitivity: 1.0,
            disciplineScore: 42,
            whyOutcomeOccurs:
              'Berita biasanya baru berubah negatif jauh setelah distribusi selesai dan harga sudah turun dalam.',
            playbookRule: 'Arus uang selalu bergerak lebih cepat daripada nada tajuk berita.',
            linkedTheoryId: 'theory-2031',
          },
          {
            id: 'sb1-k2-d',
            code: 'D',
            label: 'Tambah Beli Besar di Puncak Karena Volume Harian Sedang Tertinggi',
            styleTag: 'Likuiditas Keluar',
            outcome: 'trap',
            baseReturnDeltaPct: -5.4,
            mediaSensitivity: -3.2,
            brokerSensitivity: 1.4,
            disciplineScore: 10,
            whyOutcomeOccurs:
              'Volume raksasa saat harga stagnan + sentimen ekstrem menandakan serah terima barang dari bandar ke ritel.',
            playbookRule: 'Volume tinggi di puncak reli yang tidak mengangkat harga adalah tanda distribusi, bukan kekuatan baru.',
            linkedTheoryId: 'theory-0211',
          },
        ],
      },
      {
        id: 'sb1-k3',
        code: 'K3',
        periodIndex: 11,
        headline: 'H12: Harga turun ke +16% (−18% dari puncak), indeks broker jatuh ke −82',
        mediaHeadlineQuote: '“Koreksi sehat untuk peluang serok bawah sebelum gelombang kenaikan berikutnya!”',
        brokerTapeNote: 'Distribusi masih berlangsung agresif; tidak ada tanda penyerapan balik dari Top-3 broker.',
        options: [
          {
            id: 'sb1-k3-a',
            code: 'A',
            label: 'Tutup Sisa Posisi & Tahan Kas Hingga Muncul Akumulasi Ulang Nyata',
            styleTag: 'Disiplin Kas',
            outcome: 'optimal',
            baseReturnDeltaPct: 2.6,
            mediaSensitivity: -0.3,
            brokerSensitivity: -1.1,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Menghindari penurunan lanjutan ke +2% menjaga modal utuh dan siap digunakan pada peluang baru yang lebih sehat.',
            playbookRule: 'Jangan sebut koreksi sebagai “diskon” sebelum distribusi broker benar-benar berhenti.',
            linkedTheoryId: 'theory-0471',
          },
          {
            id: 'sb1-k3-b',
            code: 'B',
            label: 'Pangkas Separuh & Taruh di Daftar Pantau Tanpa Average Down',
            styleTag: 'Reduksi Risiko',
            outcome: 'prudent',
            baseReturnDeltaPct: 0.8,
            mediaSensitivity: -0.6,
            brokerSensitivity: -0.6,
            disciplineScore: 78,
            whyOutcomeOccurs:
              'Mengurangi paparan memangkas kerugian paruh kedua dan mencegah eskalasi risiko emosional.',
            playbookRule: 'Hentikan kebiasaan average down pada saham yang arus brokernya masih negatif kuat.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'sb1-k3-c',
            code: 'C',
            label: 'Tahan Semua Berharap Kembali ke Harga Puncak +34%',
            styleTag: 'Anchoring Puncak',
            outcome: 'risky',
            baseReturnDeltaPct: -2.4,
            mediaSensitivity: -1.6,
            brokerSensitivity: 0.8,
            disciplineScore: 38,
            whyOutcomeOccurs:
              'Tanpa akumulasi ulang, harga terus meluncur turun ke +2% dan mengunci modal pada biaya peluang tinggi.',
            playbookRule: 'Pasar tidak peduli harga puncak masa lalu atau harga rata-rata beli Anda.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'sb1-k3-d',
            code: 'D',
            label: 'Average Down Agresif Karena Terbujuk Narasi “Serok Bawah”',
            styleTag: 'Menangkap Pisau Jatuh',
            outcome: 'trap',
            baseReturnDeltaPct: -4.6,
            mediaSensitivity: -2.8,
            brokerSensitivity: 1.3,
            disciplineScore: 12,
            whyOutcomeOccurs:
              'Menambah lot saat distribusi masih −82 memperbesar kerugian ganda ketika sentimen akhirnya jatuh negatif.',
            playbookRule: 'Tunggu bukti akumulasi stabil minimal beberapa sesi sebelum mempertimbangkan entri ulang.',
            linkedTheoryId: 'theory-0861',
          },
        ],
      },
    ],
  },
  {
    id: 'sb-akumulasi-senyap',
    title: 'Akumulasi Senyap Saat Berita Pesimis & Harga Mendatar',
    shortTitle: 'Akumulasi Senyap',
    categoryTag: 'Sentimen Negatif · Top-3 Net Buy',
    issuerContext: 'Simulasi Emiten Fundamental Solid · Sepi Sorotan',
    difficulty: 'MENENGAH',
    headlineIllusionText:
      '“Sahamnya membosankan, tidak ada berita bagus, dan grup ramai menyarankan pindah ke saham lain yang lebih cepat terbang.”',
    bandarRealityText:
      'Di balik harga datar dan komentar pesimis, Top-3 broker institusional konsisten menyerap barang dalam volume tenang hingga suplai kering lalu markup dimulai.',
    whySummary:
      'Akumulasi besar harus dilakukan pelan-pelan tanpa memancing perhatian agar biaya beli tetap rendah. Ketidakpedulian dan pesimisme publik justru memberikan pasokan murah bagi pembeli berwawasan panjang.',
    actionSummary:
      'Pantau saham berfundamental sehat yang arus brokernya diam-diam naik meski harga belum bergerak. Cicil posisi dengan sabar alih-alih menunggu berita positif mengonfirmasi kenaikan.',
    defaultParams: {
      mediaHypePct: -55,
      brokerAccumPct: 74,
    },
    relatedTheoryIds: [
      'theory-0211', // Siklus Wyckoff
      'theory-0871', // Konsentrasi Broker & Foreign Flow
      'theory-0881', // Iceberg & Likuiditas Tersembunyi
      'theory-1441', // Adaptive POV (Percentage of Volume)
      'theory-0421', // Heuristik & Anchoring Bias
    ],
    timeline: makeTimeline(
      [0, -1, -2, -1, 0, 1, 3, 5, 9, 14, 18, 22, 25, 27, 29, 32],
      [22, 20, 18, 24, 21, 26, 32, 40, 56, 68, 72, 62, 54, 48, 44, 46],
      [8, 18, 28, 42, 56, 70, 86, 102, 120, 134, 146, 154, 160, 164, 168, 174],
      [-65, -70, -68, -60, -52, -40, -24, -8, 12, 30, 44, 52, 58, 62, 65, 68],
      { 2: 'Sepi Berita', 5: 'Serapan Tenang', 8: 'Breakout Awal', 13: 'Media Menyusul' }
    ),
    causalSteps: [
      {
        id: 'sb2-s1',
        stepOrder: 1,
        stageTag: 'Pesimisme Publik',
        shortLabel: 'Harga Datar & Media Dingin',
        title: 'Berita Buruk Lama Membuat Ritel Jenuh Menunggu',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Setelah periode sepi panjang, investor jangka pendek kehilangan kesabaran dan melepas saham untuk mengejar aset lain yang ramai.',
        brokerFlowCue: 'Indeks akumulasi broker diam-diam melesat naik dari +8 ke +42 saat harga justru −1% s.d. −2%.',
        mediaBiasTrap: 'Recency Bias: mengira saham yang lambat akan terus lambat selamanya.',
        visualCue: 'H1–H4 menampilkan jurang positif: garis broker mendaki tajam sementara harga masih mendatar.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'sb2-s2',
        stepOrder: 2,
        stageTag: 'Penyerapan Tenang',
        shortLabel: 'Iceberg Bid & Suplai Kering',
        title: 'Akumulasi Tersembunyi Menghabiskan Penjual Tidak Sabar',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Institusi membeli secara adaptif (persentase kecil dari volume harian) agar harga tidak melonjak terlalu dini sebelum target lot tercapai.',
        brokerFlowCue: 'Volume perlahan menebal dan akumulasi menembus +102 sambil sentimen media masih negatif (−8).',
        mediaBiasTrap: 'Attention Bias: hanya melirik saham di daftar top gainer harian.',
        visualCue: 'H5–H8 menunjukkan harga mulai naik pelan (+1% ke +5%) bersama volume naik teratur.',
        linkedTheoryId: 'theory-1441',
      },
      {
        id: 'sb2-s3',
        stepOrder: 3,
        stageTag: 'Markup Awal',
        shortLabel: 'Lonjakan Saat Suplai Tipis',
        title: 'Kenaikan Mudah Terjadi Karena Penjual Sudah Terkuras',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Begitu saham yang mengambang di pasar menyusut, tambahan permintaan sedang saja cukup mendorong harga naik cepat dari +9% ke +22%.',
        brokerFlowCue: 'Broker utama tetap memegang posisi (+120 hingga +154), bukan langsung distribusi.',
        mediaBiasTrap: 'Anchoring “Tadi Harganya Datar”: takut masuk saat fase markup baru dimulai.',
        visualCue: 'H9–H12 memperlihatkan akselerasi harga disertai peningkatan sentimen media menjadi positif.',
        linkedTheoryId: 'theory-0871',
      },
      {
        id: 'sb2-s4',
        stepOrder: 4,
        stageTag: 'Media Menyusul',
        shortLabel: 'Berita Baru Ramai di +29%',
        title: 'Publik Baru Terpikat Setelah Keuntungan Awal Tercetak',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Headline positif biasanya baru muncul untuk menjelaskan kenaikan yang sudah terjadi—membuat pembeli sabar di fase akumulasi menikmati bantalan laba besar.',
        brokerFlowCue: 'Akumulasi masih solid (+174) dan volume tetap sehat tanpa tanda guyuran panik.',
        mediaBiasTrap: 'FOMO Terlambat: baru yakin membeli ketika media sudah sepakat optimistis.',
        visualCue: 'H13–H16 mencatat harga +27% s.d. +32% dan sentimen media akhirnya berbalik +68.',
        linkedTheoryId: 'theory-0881',
      },
    ],
    checkpoints: [
      {
        id: 'sb2-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'H4: Harga masih −1%, berita negatif, tetapi Top-3 broker naik +42',
        mediaHeadlineQuote: '“Belum ada katalis menarik; investor disarankan bersikap wait-and-see.”',
        brokerTapeNote: 'Divergensi positif: broker utama konsisten net buy meski harga datar dan sepi.',
        options: [
          {
            id: 'sb2-k1-a',
            code: 'A',
            label: 'Mulai Cicil Bertahap (Tranche Awal 30%) Sambil Verifikasi Fundamental',
            styleTag: 'Akumulasi Disiplin',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.6,
            mediaSensitivity: -0.5,
            brokerSensitivity: 1.2,
            disciplineScore: 97,
            whyOutcomeOccurs:
              'Membeli bertahap selagi suplai murah tersedia memberi bantalan risiko terbaik saat markup dimulai.',
            playbookRule: 'Divergensi bullish (harga datar + berita sepi + akumulasi naik) layak diuji bertahap bila fundamental sehat.',
            linkedTheoryId: 'theory-0211',
          },
          {
            id: 'sb2-k1-b',
            code: 'B',
            label: 'Masukkan Daftar Pantau Utama & Siapkan Limit Order Bertahap',
            styleTag: 'Sabar Terencana',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.0,
            mediaSensitivity: -0.2,
            brokerSensitivity: 0.9,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Menyiapkan rencana eksekusi menghindarkan Anda dari kepanikan maupun keterlambatan ekstrem.',
            playbookRule: 'Persiapkan tesis sebelum berita menjadi ramai agar tidak mengambil keputusan terburu-buru.',
            linkedTheoryId: 'theory-1441',
          },
          {
            id: 'sb2-k1-c',
            code: 'C',
            label: 'Abaikan Sepenuhnya Karena Tidak Masuk Daftar Saham Populer',
            styleTag: 'Bias Perhatian',
            outcome: 'risky',
            baseReturnDeltaPct: -0.4,
            mediaSensitivity: 0.5,
            brokerSensitivity: -0.8,
            disciplineScore: 48,
            whyOutcomeOccurs:
              'Hanya mengikuti berita viral membuat Anda selalu melewatkan fase harga termurah.',
            playbookRule: 'Gunakan saringan data arus order dan valuasi, bukan popularitas media.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'sb2-k1-d',
            code: 'D',
            label: 'Jual Rugi Posisi Bagus Semata Karena Bosan Menunggu Beberapa Pekan',
            styleTag: 'Korban Ketidaksabaran',
            outcome: 'trap',
            baseReturnDeltaPct: -2.8,
            mediaSensitivity: 1.2,
            brokerSensitivity: -1.4,
            disciplineScore: 16,
            whyOutcomeOccurs:
              'Menyerah tepat saat akumulasi berlangsung menyerahkan saham murah kepada pembeli institusional.',
            playbookRule: 'Evaluasi alasan tesis dan arus broker sebelum menjual karena bosan.',
            linkedTheoryId: 'theory-0471',
          },
        ],
      },
      {
        id: 'sb2-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'H9: Harga menembus +9% dengan lonjakan volume & sentimen baru berbalik positif',
        mediaHeadlineQuote: '“Saham mulai bangkit dari fase tidur panjangnya!”',
        brokerTapeNote: 'Top-3 broker terus menambah lot (+120) tanpa tanda jual cepat.',
        options: [
          {
            id: 'sb2-k2-a',
            code: 'A',
            label: 'Tambah Porsi Konfirmasi (Tranche ke-2) & Tetap Kawal dengan Trailing Stop',
            styleTag: 'Konfirmasi Markup',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.4,
            mediaSensitivity: 0.3,
            brokerSensitivity: 1.1,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Penambahan posisi saat transisi dari akumulasi ke markup selaras dengan arus institusi memaksimalkan potensi reli.',
            playbookRule: 'Skala naik dilakukan saat data arus order dan arah harga sudah bergerak searah.',
            linkedTheoryId: 'theory-0871',
          },
          {
            id: 'sb2-k2-b',
            code: 'B',
            label: 'Tahan Seluruh Posisi Awal Tanpa Melakukan Transaksi Tambahan',
            styleTag: 'Tenang Bertumbuh',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.3,
            mediaSensitivity: 0.2,
            brokerSensitivity: 0.8,
            disciplineScore: 87,
            whyOutcomeOccurs:
              'Membiarkan pemenang bertumbuh menjaga efisiensi biaya dan tetap menangkap kenaikan ke +32%.',
            playbookRule: 'Tidak perlu sering mengubah posisi ketika tesis dan arus masih berjalan sesuai rencana.',
            linkedTheoryId: 'theory-1481',
          },
          {
            id: 'sb2-k2-c',
            code: 'C',
            label: 'Jual Semua Karena “Lumayan Sudah +9%, Takut Turun Lagi”',
            styleTag: 'Profit Taking Dini',
            outcome: 'risky',
            baseReturnDeltaPct: -0.9,
            mediaSensitivity: 0.3,
            brokerSensitivity: -0.9,
            disciplineScore: 48,
            whyOutcomeOccurs:
              'Menutup seluruh posisi di awal markup kehilangan +23% kenaikan lanjutan saat arus broker masih kuat.',
            playbookRule: 'Bedakan profit taking di puncak euforia vs menjual dini di awal akumulasi.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'sb2-k2-d',
            code: 'D',
            label: 'Berpindah Melawan Arah Karena Mengira Kenaikan +9% Pasti Jebakan',
            styleTag: 'Paranoia Tanpa Data',
            outcome: 'trap',
            baseReturnDeltaPct: -3.2,
            mediaSensitivity: 0.8,
            brokerSensitivity: -1.4,
            disciplineScore: 18,
            whyOutcomeOccurs:
              'Mengabaikan bukti akumulasi nyata (+120) membuat Anda kehilangan seluruh gelombang utama.',
            playbookRule: 'Jangan pukul rata semua kenaikan sebagai pom-pom—selalu cek data arus brokernya.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'sb2-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'H14: Harga +27%, berita mulai penuh pujian, akumulasi broker masih +164',
        mediaHeadlineQuote: '“Kinerja mulai diapresiasi luas, arus modal asing ikut mengalir masuk.”',
        brokerTapeNote: 'Belum ada distribusi besar, namun kenaikan sudah panjang sehingga rasio risiko mulai seimbang.',
        options: [
          {
            id: 'sb2-k3-a',
            code: 'A',
            label: 'Tahan dengan Trailing Stop Ketat & Siap Partial Exit Bila Broker Berbalik Turun',
            styleTag: 'Manajemen Tren',
            outcome: 'optimal',
            baseReturnDeltaPct: 2.5,
            mediaSensitivity: 0.2,
            brokerSensitivity: 0.9,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Mengawal pemenang dengan aturan keluar berbasis arus broker mengamankan laba tanpa memotong tren sehat.',
            playbookRule: 'Selama arus broker masih naik, kawal dengan trailing stop daripada menebak puncak.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb2-k3-b',
            code: 'B',
            label: 'Ambil Laba Sebagian (30–40%) untuk Mengunci Modal & Biarkan Sisanya Berjalan',
            styleTag: 'Kunci Sebagian',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.8,
            mediaSensitivity: 0.1,
            brokerSensitivity: 0.6,
            disciplineScore: 88,
            whyOutcomeOccurs:
              'Mengunci modal awal menciptakan ketenangan psikologis sekaligus mempertahankan peluang naik lanjutan.',
            playbookRule: 'Partial exit bertahap membantu menjaga disiplin emosi di tren panjang.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'sb2-k3-c',
            code: 'C',
            label: 'Baru Masuk Ukuran Besar Sekarang Karena Berita Sudah Sangat Meyakinkan',
            styleTag: 'Masuk Terlambat',
            outcome: 'risky',
            baseReturnDeltaPct: -1.1,
            mediaSensitivity: -1.4,
            brokerSensitivity: 0.4,
            disciplineScore: 46,
            whyOutcomeOccurs:
              'Harga sudah +27% dari area akumulasi sehingga margin keamanan jauh lebih tipis.',
            playbookRule: 'Hindari ukuran besar ketika alasan membeli baru muncul dari berita retrospektif.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'sb2-k3-d',
            code: 'D',
            label: 'Kejar Pakai Leverage Penuh Agar Mengejar Laba Pembeli Awal',
            styleTag: 'Risk-Chasing',
            outcome: 'trap',
            baseReturnDeltaPct: -3.5,
            mediaSensitivity: -2.4,
            brokerSensitivity: 0.7,
            disciplineScore: 14,
            whyOutcomeOccurs:
              'Mengejar ketertinggalan dengan leverage membesarkan risiko drawdown saat koreksi normal terjadi.',
            playbookRule: 'Tidak pernah ada alasan sehat untuk memakai leverage demi mengejar tren yang sudah matang.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
    ],
  },
  {
    id: 'sb-rumor-backdoor-gagal',
    title: 'Rumor Akuisisi / Backdoor Listing yang Gagal Dikonfirmasi',
    shortTitle: 'Rumor Gagal Klarifikasi',
    categoryTag: 'Spekulasi Rumor · Volatilitas Ekstrem',
    issuerContext: 'Simulasi Emiten Beredar Rumor Media Sosial',
    difficulty: 'LANJUTAN',
    headlineIllusionText:
      '“Katanya investor global bakal masuk lewat backdoor! Beli dulu rumornya sebelum pengumuman resmi keluar.”',
    bandarRealityText:
      'Rumor mendongkrak harga +40% tanpa fakta keterbukaan informasi resmi; begitu emiten merilis klarifikasi membantah rumor, harga merosot tajam disertai antrean jual berlapis.',
    whySummary:
      'Dalam pasar yang efisien parsial, cerita besar tanpa bukti dokumen resmi mudah menjadi pemicu herding. Pemilik informasi awal menjual ke pembeli rumor sebelum klarifikasi resmi menghapus premi spekulatif.',
    actionSummary:
      'Pisahkan tegas fakta keterbukaan informasi BEI dari rumor media sosial. Batasi eksposur spekulatif ≤5% modal dan prioritaskan perlindungan likuiditas.',
    defaultParams: {
      mediaHypePct: 86,
      brokerAccumPct: -52,
    },
    relatedTheoryIds: [
      'theory-2031', // NLP Sentimen Laporan & Keterbukaan
      'theory-0461', // Herding & Information Cascades
      'theory-0861', // VPIN Toksisitas Arus
      'theory-0481', // Confirmation Bias
      'theory-1491', // Simulasi Bracket SL/TP & Partial Exit
    ],
    timeline: makeTimeline(
      [0, 5, 14, 24, 36, 40, 34, 22, 12, 5, -1, -5, -8, -9, -10, -11],
      [26, 44, 78, 108, 134, 142, 126, 98, 86, 72, 60, 48, 38, 32, 28, 26],
      [10, 26, 42, 36, 12, -22, -58, -86, -104, -116, -122, -126, -128, -130, -130, -132],
      [12, 38, 68, 88, 96, 92, 42, -18, -56, -74, -80, -82, -80, -76, -72, -70],
      { 1: 'Rumor Beredar', 4: 'Puncak Hype', 6: 'Klarifikasi', 9: 'Guyuran ARB' }
    ),
    causalSteps: [
      {
        id: 'sb3-s1',
        stepOrder: 1,
        stageTag: 'Percikan Rumor',
        shortLabel: 'Kabar Tanpa Dokumen Resmi',
        title: 'Lonjakan Pesan Grup & Volume Mendahului Keterbukaan Informasi',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Narasi “katanya” tanpa pengajuan resmi BEI menyebar jauh lebih cepat daripada verifikasi fakta. Harga naik +24% semata dari ekspektasi emosional.',
        brokerFlowCue: 'Top-3 broker sempat ikut mendorong awal (+42), namun mulai mengendur pada H4 (+36).',
        mediaBiasTrap: 'Narrative Fallacy: cerita yang terdengar spektakuler terasa lebih meyakinkan daripada laporan keuangan nyata.',
        visualCue: 'H1–H4 melejit vertikal baik harga maupun sentimen media (hingga +88).',
        linkedTheoryId: 'theory-2031',
      },
      {
        id: 'sb3-s2',
        stepOrder: 2,
        stageTag: 'Klimaks Spekulasi',
        shortLabel: 'Puncak +40% & Net Sell Dini',
        title: 'Pemain Awal Mulai Menjual Sebelum Klarifikasi Diumumkan',
        highlightStartIdx: 4,
        highlightEndIdx: 5,
        whyItHappens:
          'Asimetri informasi membuat pihak yang paling cepat menghitung risiko segera mengamankan untung pada lonjakan volume tertinggi.',
        brokerFlowCue: 'Indeks broker berbalik terjun dari +36 ke −22 tepat saat harga mencetak puncak +40%.',
        mediaBiasTrap: 'Overconfidence: yakin bisa keluar lebih cepat dari semua orang saat berita resmi rilis.',
        visualCue: 'H5–H6 memperlihatkan divergensi tajam antara puncak hype (+96) dan kejatuhan garis broker.',
        linkedTheoryId: 'theory-0861',
      },
      {
        id: 'sb3-s3',
        stepOrder: 3,
        stageTag: 'Klarifikasi Resmi',
        shortLabel: 'Bantahan Memicu Panik Likuiditas',
        title: 'Premi Rumor Menguap Seketika Ketika Emiten Membantah',
        highlightStartIdx: 6,
        highlightEndIdx: 9,
        whyItHappens:
          'Tanpa nilai fundamental baru yang menopang harga +40%, seluruh pembeli spekulatif berusaha keluar melalui pintu sempit yang sama.',
        brokerFlowCue: 'Arus broker ambles ke −116 diiringi lonjakan sentimen negatif (−74).',
        mediaBiasTrap: 'Shock Freeze: membeku tidak percaya berita bantahan sambil berharap ada “ralat lanjutan”.',
        visualCue: 'H7–H10 menandai kejatuhan curam dari +34% hingga +5% lalu menembus minus.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'sb3-s4',
        stepOrder: 4,
        stageTag: 'Pasca-Rumor',
        shortLabel: 'Kembali ke Bawah Harga Awal',
        title: 'Modal Terkuras & Kepercayaan Pasar Menghilang',
        highlightStartIdx: 10,
        highlightEndIdx: 15,
        whyItHappens:
          'Ketika debu mereda, harga justru jatuh ke −11% di bawah titik awal karena kerusakan kepercayaan dan penjualan paksa ritel.',
        brokerFlowCue: 'Volume menyusut tajam dan arus broker bertahan rendah di −132.',
        mediaBiasTrap: 'Sunk Cost Fallacy: tetap menahan saham tanpa katalis semata karena sudah rugi besar.',
        visualCue: 'H11–H16 mendatar negatif di sekitar −10% dengan volume sepi.',
        linkedTheoryId: 'theory-0481',
      },
    ],
    checkpoints: [
      {
        id: 'sb3-k1',
        code: 'K1',
        periodIndex: 2,
        headline: 'H3: Harga +14%, rumor backdoor ramai, belum ada keterbukaan resmi BEI',
        mediaHeadlineQuote: '“Bocoran sumber dalam menyebut nilai akuisisi jauh di atas kapitalisasi pasar!”',
        brokerTapeNote: 'Volume melonjak 3× normal tanpa adanya pengumuman resmi di situs bursa.',
        options: [
          {
            id: 'sb3-k1-a',
            code: 'A',
            label: 'Tunggu Keterbukaan Informasi Resmi & Hindari Masuk Ukuran Besar di Rumor',
            styleTag: 'Verifikasi Fakta',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.1,
            mediaSensitivity: -0.4,
            brokerSensitivity: 0.7,
            disciplineScore: 97,
            whyOutcomeOccurs:
              'Menolak bertaruh besar pada informasi yang belum terverifikasi membebaskan modal dari risiko kejatuhan mendadak pasca-klarifikasi.',
            playbookRule: 'Selalu cek keterbukaan informasi resmi BEI sebelum memercayai narasi grup atau media sosial.',
            linkedTheoryId: 'theory-2031',
          },
          {
            id: 'sb3-k1-b',
            code: 'B',
            label: 'Jika Tetap Ingin Menguji, Batasi Ketat ≤3% Modal dengan SL Otomatis',
            styleTag: 'Porsi Spekulasi Aman',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.4,
            mediaSensitivity: -0.8,
            brokerSensitivity: 0.6,
            disciplineScore: 84,
            whyOutcomeOccurs:
              'Ukuran super kecil membuat skenario terburuk pun nyaris tidak menggoyang kesehatan portofolio utama.',
            playbookRule: 'Pisahkan dompet spekulasi kecil (≤5%) dari modal inti investasi jangka panjang.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb3-k1-c',
            code: 'C',
            label: 'Masuk 30% Portofolio Tanpa Memasang Batas Rugi',
            styleTag: 'Terlalu Percaya Rumor',
            outcome: 'risky',
            baseReturnDeltaPct: -2.6,
            mediaSensitivity: -2.0,
            brokerSensitivity: 1.0,
            disciplineScore: 40,
            whyOutcomeOccurs:
              'Eksposur besar pada aset berbasis rumor sangat rentan terkena celah turun cepat tanpa kesempatan keluar.',
            playbookRule: 'Risiko kejadian (event risk) selalu menuntut ukuran posisi lebih kecil dari saham biasa.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'sb3-k1-d',
            code: 'D',
            label: 'All-In Mengejar Rumor Agar Untung Cepat Sebelum Pengumuman',
            styleTag: 'Judi Informasi',
            outcome: 'trap',
            baseReturnDeltaPct: -5.2,
            mediaSensitivity: -3.2,
            brokerSensitivity: 1.3,
            disciplineScore: 10,
            whyOutcomeOccurs:
              'Membeli rumor tak berbukti dengan modal penuh adalah spekulasi murni yang sering berakhir di harga terbawah.',
            playbookRule: 'Jangan pernah mempertaruhkan portofolio inti pada cerita yang belum tercatat di dokumen resmi.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'sb3-k2',
        code: 'K2',
        periodIndex: 5,
        headline: 'H6: Harga +40%, sentimen puncak +92, namun broker mendadak berbalik −22!',
        mediaHeadlineQuote: '“Besok tinggal tunggu pengumuman resmi dan reli lanjut!”',
        brokerTapeNote: 'Divergensi keras: penjualan agresif mulai keluar dari Top-3 broker sebelum kabar resmi.',
        options: [
          {
            id: 'sb3-k2-a',
            code: 'A',
            label: 'Keluar Penuh Sebelum Pengumuman (“Sell the Rumor / Divergence”)',
            styleTag: 'Eksekusi Cepat',
            outcome: 'optimal',
            baseReturnDeltaPct: 4.5,
            mediaSensitivity: -0.5,
            brokerSensitivity: -1.3,
            disciplineScore: 98,
            whyOutcomeOccurs:
              'Mengunci hasil sebelum klarifikasi menyelamatkan keuntungan dari jurang −50 poin persen yang akan datang.',
            playbookRule: 'Ketika arus broker sudah berbalik negatif di puncak rumor, jangan menunggu pengumuman untuk bertindak.',
            linkedTheoryId: 'theory-0861',
          },
          {
            id: 'sb3-k2-b',
            code: 'B',
            label: 'Amankan Modal Pokok + Sebagian Laba Lewat Partial Exit 75%',
            styleTag: 'Amankan Pokok',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.8,
            mediaSensitivity: -0.7,
            brokerSensitivity: -0.9,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Mayoritas dana selamat saat likuiditas masih melimpah.',
            playbookRule: 'Mengambil laba sebagian di lonjakan spekulatif menghindarkan penyesalan penuh.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb3-k2-c',
            code: 'C',
            label: 'Tahan Semua Sampai Rilis Resmi Karena Yakin Rumor Pasti Benar',
            styleTag: 'Confirmation Bias',
            outcome: 'risky',
            baseReturnDeltaPct: -3.2,
            mediaSensitivity: -2.2,
            brokerSensitivity: 1.0,
            disciplineScore: 36,
            whyOutcomeOccurs:
              'Ketika bantahan rilis, antrean jual menumpuk dan harga terlanjur terjun jauh.',
            playbookRule: 'Selalu hitung skenario sebaliknya jika rumor ternyata tidak terbukti.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'sb3-k2-d',
            code: 'D',
            label: 'Tambah Beli Besar di Puncak +40% Karena Takut Pengumuman Terlewat',
            styleTag: 'Korban Klimaks',
            outcome: 'trap',
            baseReturnDeltaPct: -6.0,
            mediaSensitivity: -3.5,
            brokerSensitivity: 1.5,
            disciplineScore: 8,
            whyOutcomeOccurs:
              'Menambah posisi tepat di klimaks distribusi rumor langsung menghantam modal saat bantahan keluar.',
            playbookRule: 'Hindari membeli di lonjakan vertikal ketika arus broker sudah memerah.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'sb3-k3',
        code: 'K3',
        periodIndex: 7,
        headline: 'H8: Emiten resmi membantah rumor, harga langsung anjlok ke +22% (turun −18% dari puncak)',
        mediaHeadlineQuote: '“Klarifikasi bursa: tidak ada rencana akuisisi dalam waktu dekat.”',
        brokerTapeNote: 'Toksisitas arus jual tinggi (broker −86); likuiditas beli menipis drastis.',
        options: [
          {
            id: 'sb3-k3-a',
            code: 'A',
            label: 'Segera Tutup Sisa Posisi Spekulatif Karena Tesis Rumor Sudah Gugur',
            styleTag: 'Patuh Invalidasi',
            outcome: 'optimal',
            baseReturnDeltaPct: 2.4,
            mediaSensitivity: -0.2,
            brokerSensitivity: -1.1,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Menghormati fakta bantahan resmi menyelamatkan modal dari penurunan lebih dalam hingga −11%.',
            playbookRule: 'Jika alasan masuk sudah resmi dibantah, keluar segera tanpa negosiasi emosional.',
            linkedTheoryId: 'theory-0471',
          },
          {
            id: 'sb3-k3-b',
            code: 'B',
            label: 'Pangkas Mayoritas & Sisakan Nominal Sangat Kecil Bila Masih Terikat',
            styleTag: 'Pangkas Cepat',
            outcome: 'prudent',
            baseReturnDeltaPct: 0.6,
            mediaSensitivity: -0.4,
            brokerSensitivity: -0.6,
            disciplineScore: 76,
            whyOutcomeOccurs:
              'Memotong risiko terbesar membatasi dampak lanjutan sambil merapikan portofolio.',
            playbookRule: 'Jangan biarkan posisi gagal spekulasi berubah menjadi investasi nyangkut jangka panjang.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'sb3-k3-c',
            code: 'C',
            label: 'Tahan Saja Berharap Ada Rumor Lain di Bulan Berikutnya',
            styleTag: 'Harapan Kosong',
            outcome: 'risky',
            baseReturnDeltaPct: -2.8,
            mediaSensitivity: -1.5,
            brokerSensitivity: 0.8,
            disciplineScore: 34,
            whyOutcomeOccurs:
              'Menunggu keajaiban membuat modal membeku pada saham yang baru kehilangan kepercayaan pasar.',
            playbookRule: 'Berharap bukanlah strategi manajemen risiko.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'sb3-k3-d',
            code: 'D',
            label: 'Serok Bawah Besar-besaran Mengira Harga Sudah “Diskon Besar”',
            styleTag: 'Jebakan Sunk Cost',
            outcome: 'trap',
            baseReturnDeltaPct: -4.9,
            mediaSensitivity: -2.6,
            brokerSensitivity: 1.3,
            disciplineScore: 10,
            whyOutcomeOccurs:
              'Premi rumor sedang dihilangkan total; harga masih akan terus turun hingga kembali ke valuasi dasarnya.',
            playbookRule: 'Jangan pernah average down pada saham yang katalis utamanya baru dibatalkan.',
            linkedTheoryId: 'theory-0861',
          },
        ],
      },
    ],
  },
  {
    id: 'sb-markup-sehat-katalis',
    title: 'Pembanding Sehat: Katalis Fundamental & Arus Asing Searah',
    shortTitle: 'Katalis Sehat & Asing',
    categoryTag: 'Sentimen Selaras · Akumulasi Institusi',
    issuerContext: 'Simulasi Big-Cap Kinerja Riil · Arus Asing Konsisten',
    difficulty: 'PEMULA',
    headlineIllusionText:
      '“Berita positif sudah banyak keluar dan harga sudah naik +15%, pasti sebentar lagi dibanting bandar!”',
    bandarRealityText:
      'Tidak semua berita positif adalah jebakan distribusi. Pada emiten berkinerja riil, laba kuartalan terverifikasi menarik arus asing/institusi berkelanjutan yang terus menopang harga naik.',
    whySummary:
      'Perbedaan utama antara pom-pom dan pertumbuhan sehat terletak pada keselarasan tiga pilar: fakta laporan keuangan resmi, konsistensi arus akumulasi broker/asing, serta volume yang tidak menunjukkan distribusi panik.',
    actionSummary:
      'Gunakan kombinasi verifikasi laporan resmi dan tren akumulasi broker agar Anda tidak paranoid menjual pemenang sehat terlalu dini.',
    defaultParams: {
      mediaHypePct: 48,
      brokerAccumPct: 72,
    },
    relatedTheoryIds: [
      'theory-0871', // Konsentrasi Broker & Foreign Flow
      'theory-2031', // NLP Sentimen Laporan & Keterbukaan
      'theory-0291', // Volume Profile & POC
      'theory-1481', // Anti-Churning & Cooldown Timer
      'theory-1491', // Simulasi Bracket SL/TP & Partial Exit
    ],
    timeline: makeTimeline(
      [0, 2, 4, 6, 9, 11, 10, 12, 15, 17, 19, 21, 20, 23, 26, 28],
      [34, 36, 40, 48, 62, 58, 38, 46, 56, 60, 54, 52, 40, 50, 56, 54],
      [12, 22, 34, 46, 62, 74, 72, 84, 98, 110, 122, 130, 128, 140, 152, 162],
      [10, 14, 20, 28, 42, 46, 36, 40, 46, 50, 52, 54, 48, 52, 56, 58],
      { 3: 'Rilis Laba Riil', 6: 'Koreksi Sehat', 10: 'Arus Asing', 14: 'Tren Stabil' }
    ),
    causalSteps: [
      {
        id: 'sb4-s1',
        stepOrder: 1,
        stageTag: 'Katalis Terverifikasi',
        shortLabel: 'Laporan Laba Riil Rilis',
        title: 'Fundamental Kuat Menjadi Alasan Objektif Arus Masuk',
        highlightStartIdx: 0,
        highlightEndIdx: 4,
        whyItHappens:
          'Kinerja keuangan resmi naik melebihi ekspektasi wajar tanpa hype berlebihan. Manajer investasi mulai menaikkan bobot kepemilikan.',
        brokerFlowCue: 'Top-3 broker/asing konsisten net buy naik dari +12 ke +62.',
        mediaBiasTrap: 'Paranoia “Semua Berita Positif Jebakan”: menolak mengecek kualitas data laporan resmi.',
        visualCue: 'H1–H5 naik tenang dan simetris antara harga, volume, sentimen, dan broker.',
        linkedTheoryId: 'theory-2031',
      },
      {
        id: 'sb4-s2',
        stepOrder: 2,
        stageTag: 'Koreksi Dangkal',
        shortLabel: 'Pullback Volume Rendah',
        title: 'Istirahat Singkat Tanpa Tekanan Distribusi',
        highlightStartIdx: 5,
        highlightEndIdx: 7,
        whyItHappens:
          'Aksi ambil untung normal berjalan singkat dan volume menyusut hampir separuh—tanda tidak ada kepanikan keluar.',
        brokerFlowCue: 'Indeks broker hampir tidak turun (+74 ke +72) lalu segera naik lagi (+84).',
        mediaBiasTrap: 'Myopic Loss Aversion: menjual terlalu cepat saat melihat merah tipis −1%.',
        visualCue: 'H6–H8 memperlihatkan harga mendatar kecil dengan batang volume pendek.',
        linkedTheoryId: 'theory-0291',
      },
      {
        id: 'sb4-s3',
        stepOrder: 3,
        stageTag: 'Kelanjutan Arus',
        shortLabel: 'Rebalancing Dana Institusi',
        title: 'Permintaan Terukur Terus Mengangkat Harga ke +21%',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Arus modal institusional bekerja bertahap selama berminggu-minggu sehingga menciptakan tren yang rapi dan berkelanjutan.',
        brokerFlowCue: 'Akumulasi naik konsisten menuju +130 sementara sentimen media tetap moderat (+54, tidak euforia ekstrem).',
        mediaBiasTrap: 'Menebak puncak semata karena persentase naik sudah belasan persen.',
        visualCue: 'H9–H12 naik bertahap dengan sentimen moderat tanpa ledakan volume distribusi.',
        linkedTheoryId: 'theory-0871',
      },
      {
        id: 'sb4-s4',
        stepOrder: 4,
        stageTag: 'Realisasi Stabil',
        shortLabel: 'Laba Majemuk Tanpa Drama',
        title: 'Disiplin Mengikuti Data Mengungguli Reaksi Emosional',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Menggabungkan analisis sentimen, verifikasi laporan resmi, dan arus broker membuat Anda tenang menahan pemenang sejati.',
        brokerFlowCue: 'Arus broker mengakhiri periode di +162, selaras penuh dengan harga +28%.',
        mediaBiasTrap: 'Overtrading: keluar-masuk berkali-kali padahal tren sehat tidak pernah patah.',
        visualCue: 'H13–H16 terus menanjak stabil dengan struktur volume terjaga.',
        linkedTheoryId: 'theory-1481',
      },
    ],
    checkpoints: [
      {
        id: 'sb4-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'H4: Laporan keuangan resmi melampaui proyeksi & Top-3 broker naik +46',
        mediaHeadlineQuote: '“Laba bersih tumbuh sehat didukung arus kas operasional kuat.”',
        brokerTapeNote: 'Akumulasi institusi & asing searah harga, sentimen masih moderat (+28).',
        options: [
          {
            id: 'sb4-k1-a',
            code: 'A',
            label: 'Bangun Posisi Inti Bertahap Selagi Sentimen Masih Moderat',
            styleTag: 'Fundamental + Arus',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.5,
            mediaSensitivity: 0.4,
            brokerSensitivity: 1.1,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Masuk berdasarkan kinerja riil dan dukungan arus institusi memberi kombinasi risiko/imbal hasil terbaik.',
            playbookRule: 'Berita positif yang berakar dari laba kas riil + sentimen moderat bukan tanda pom-pom.',
            linkedTheoryId: 'theory-0871',
          },
          {
            id: 'sb4-k1-b',
            code: 'B',
            label: 'Cicil 50% Dulu & Simpan 50% untuk Pullback Sehat',
            styleTag: 'Skala Terukur',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.5,
            mediaSensitivity: 0.3,
            brokerSensitivity: 0.9,
            disciplineScore: 89,
            whyOutcomeOccurs:
              'Strategi 50/50 mengamankan eksposur tren sambil tetap fleksibel bila ada istirahat harga.',
            playbookRule: 'Pembagian entri mengurangi keraguan emosional saat menilai katalis baru.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'sb4-k1-c',
            code: 'C',
            label: 'Tunda Terus Karena Curiga Setiap Berita Bagus Pasti Jebakan',
            styleTag: 'Curiga Berlebihan',
            outcome: 'risky',
            baseReturnDeltaPct: -0.6,
            mediaSensitivity: -0.4,
            brokerSensitivity: -0.8,
            disciplineScore: 50,
            whyOutcomeOccurs:
              'Menghindari saham berkualitas karena paranoia membuat Anda melewatkan reli terkonfirmasi.',
            playbookRule: 'Gunakan bukti arus broker & laporan resmi untuk memisahkan hype dari kualitas.',
            linkedTheoryId: 'theory-2031',
          },
          {
            id: 'sb4-k1-d',
            code: 'D',
            label: 'Jual Seluruh Kepemilikan Lama Tepat Saat Laporan Kinerja Bagus Rilis',
            styleTag: 'Sell Good News Buta',
            outcome: 'trap',
            baseReturnDeltaPct: -2.9,
            mediaSensitivity: -0.6,
            brokerSensitivity: -1.3,
            disciplineScore: 20,
            whyOutcomeOccurs:
              'Aturan “sell on news” tanpa mengecek divergensi broker memotong potensi laba jangka menengah.',
            playbookRule: 'Jual hanya jika ada tanda distribusi nyata, bukan semata karena berita positif terbit.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'sb4-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'H7: Koreksi ringan dari +11% ke +10% dengan volume turun tajam',
        mediaHeadlineQuote: '“Pasar mengambil napas sejenak setelah reli pekan ini.”',
        brokerTapeNote: 'Top-3 broker nyaris tidak melepas barang (+74 ke +72).',
        options: [
          {
            id: 'sb4-k2-a',
            code: 'A',
            label: 'Manfaatkan Pullback Volume Rendah untuk Tambah Posisi Terukur',
            styleTag: 'Buy Healthy Dip',
            outcome: 'optimal',
            baseReturnDeltaPct: 3.1,
            mediaSensitivity: 0.3,
            brokerSensitivity: 1.0,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Koreksi tipis dengan volume menyusut dan broker tetap bertahan adalah peluang tambah posisi paling sehat.',
            playbookRule: 'Koreksi sehat ditandai volume kecil dan minimnya distribusi dari broker utama.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'sb4-k2-b',
            code: 'B',
            label: 'Tahan Tenang Tanpa Overtrading & Jaga Trailing Stop',
            styleTag: 'Disiplin Tenang',
            outcome: 'prudent',
            baseReturnDeltaPct: 2.2,
            mediaSensitivity: 0.2,
            brokerSensitivity: 0.8,
            disciplineScore: 88,
            whyOutcomeOccurs:
              'Meminimalkan transaksi saat tren tetap utuh menjaga efisiensi biaya dan hasil majemuk.',
            playbookRule: 'Jangan bereaksi pada penurunan 1% yang tidak diikuti tekanan jual nyata.',
            linkedTheoryId: 'theory-1481',
          },
          {
            id: 'sb4-k2-c',
            code: 'C',
            label: 'Jual Separuh Karena Cemas Melihat Satu Hari Merah',
            styleTag: 'Myopic Loss Aversion',
            outcome: 'risky',
            baseReturnDeltaPct: -0.8,
            mediaSensitivity: -0.2,
            brokerSensitivity: -0.7,
            disciplineScore: 48,
            whyOutcomeOccurs:
              'Mengurangi pemenang tanpa alasan struktural memangkas hasil akhir reli ke +28%.',
            playbookRule: 'Fokus pada arah arus multi-hari, bukan satu bar merah.',
            linkedTheoryId: 'theory-0471',
          },
          {
            id: 'sb4-k2-d',
            code: 'D',
            label: 'Panik Cut-Loss Semua Karena Mengira Distribusi Bandar Dimulai',
            styleTag: 'Salah Baca Arus',
            outcome: 'trap',
            baseReturnDeltaPct: -2.6,
            mediaSensitivity: -0.4,
            brokerSensitivity: -1.2,
            disciplineScore: 18,
            whyOutcomeOccurs:
              'Keluar total padahal broker utama tetap bertahan membuat Anda tertinggal seluruh reli lanjutan.',
            playbookRule: 'Pastikan ada divergensi broker turun signifikan sebelum menyebut koreksi sebagai distribusi.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'sb4-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'H13: Harga +20% (stabil), sentimen moderat +48, broker kuat +128',
        mediaHeadlineQuote: '“Tren kenaikan tetap terjaga didukung arus modal berkelanjutan.”',
        brokerTapeNote: 'Belum ada lonjakan euforia ekstrem ataupun pembalikan arus jual.',
        options: [
          {
            id: 'sb4-k3-a',
            code: 'A',
            label: 'Pertahankan Posisi dengan Trailing Stop Dinamis Mengikuti Tren',
            styleTag: 'Kawal Pemenang',
            outcome: 'optimal',
            baseReturnDeltaPct: 2.6,
            mediaSensitivity: 0.3,
            brokerSensitivity: 1.0,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Biarkan keuntungan bertumbuh selama struktur fundamental, sentimen moderat, dan arus broker masih selaras.',
            playbookRule: 'Pemain disiplin menangkap reli panjang dengan trailing stop, bukan menebak-nebak puncak.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'sb4-k3-b',
            code: 'B',
            label: 'Ambil Laba Sebagian Kecil (20–30%) untuk Rebalancing Risiko',
            styleTag: 'Rebalance Halus',
            outcome: 'prudent',
            baseReturnDeltaPct: 1.9,
            mediaSensitivity: 0.2,
            brokerSensitivity: 0.7,
            disciplineScore: 87,
            whyOutcomeOccurs:
              'Menjaga bobot portofolio tetap proporsional sembari tetap berpartisipasi pada kenaikan menuju +28%.',
            playbookRule: 'Rebalancing terukur meredam risiko konsentrasi tanpa memutus tren utama.',
            linkedTheoryId: 'theory-1441',
          },
          {
            id: 'sb4-k3-c',
            code: 'C',
            label: 'Tutup Semua Posisi & Pindah ke Saham Rumor yang Lebih Berisiko',
            styleTag: 'Rotasi Impulsif',
            outcome: 'risky',
            baseReturnDeltaPct: -1.4,
            mediaSensitivity: -0.9,
            brokerSensitivity: -0.8,
            disciplineScore: 42,
            whyOutcomeOccurs:
              'Menukar tren sehat dengan spekulasi liar biasanya menurunkan imbal hasil bersih dan menaikkan risiko.',
            playbookRule: 'Jangan membuang saham berkualitas demi mengejar sensasi volatilitas sesaat.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'sb4-k3-d',
            code: 'D',
            label: 'Jual Seluruh Posisi Karena “+20% Sudah Terlalu Tinggi Secara Angka”',
            styleTag: 'Anchoring Angka',
            outcome: 'trap',
            baseReturnDeltaPct: -2.4,
            mediaSensitivity: -0.5,
            brokerSensitivity: -1.1,
            disciplineScore: 22,
            whyOutcomeOccurs:
              'Patokan persentase arbitrer memotong tren sehat yang masih didukung arus akumulasi +162.',
            playbookRule: 'Keputusan jual harus berbasis perubahan arus & valuasi, bukan sekadar angka persen bulat.',
            linkedTheoryId: 'theory-0421',
          },
        ],
      },
    ],
  },
];

export function getSentimentBandarScenarioById(id: string): SentimentBandarScenario {
  return (
    SENTIMENT_BANDAR_SCENARIOS.find((s) => s.id === id) ??
    SENTIMENT_BANDAR_SCENARIOS[0]
  );
}

export function computeSentimentBandarSummary(
  scenario: SentimentBandarScenario,
  decisionsByCheckpointId: Record<string, string>,
  params: SentimentBandarParams
): SentimentBandarRunSummary {
  const safeMedia = clamp(params.mediaHypePct, -100, 100);
  const safeBroker = clamp(params.brokerAccumPct, -100, 100);

  // Divergence index: positive when broker accumulates while media is skeptical/calm; negative when media hypes while broker sells
  const divergenceIndex = Math.round(clamp(safeBroker - safeMedia * 0.55, -100, 100));
  const top3ConcentrationPct = Math.round(clamp(22 + Math.abs(safeBroker) * 0.58, 18, 82));

  const phaseVerdict: BandarPhaseVerdict =
    safeBroker >= 35 && safeMedia <= 15
      ? 'akumulasi_senyap'
      : safeBroker <= -25 && safeMedia >= 20
        ? 'distribusi_euforia'
        : safeBroker >= 35 && safeMedia > 15
          ? 'markup_sehat'
          : 'netral_transisi';

  const mediaDelta = (safeMedia - scenario.defaultParams.mediaHypePct) / 100; // -2..+2
  const brokerDelta = (safeBroker - scenario.defaultParams.brokerAccumPct) / 100; // -2..+2

  const simulatedTimeline: SimulatedBandarPoint[] = scenario.timeline.map((pt, idx) => {
    const progress = (idx + 1) / scenario.timeline.length;
    const brokerAccumIdx = Math.round(pt.baseBrokerAccumIdx + brokerDelta * 68 * progress);
    const mediaSentiment = Math.round(clamp(pt.baseMediaSentiment + mediaDelta * 55, -100, 100));
    const volScale = clamp(1 + (Math.abs(mediaDelta) * 0.25 + brokerDelta * 0.15) * progress, 0.5, 1.8);
    return {
      periodIndex: pt.periodIndex,
      label: pt.label,
      cumPriceReturnPct: pt.cumPriceReturnPct,
      volumeLotsK: Math.max(10, Math.round(pt.volumeLotsK * volScale)),
      brokerAccumIdx,
      mediaSentiment,
      eventTag: pt.eventTag,
    };
  });

  const calcOptionReturn = (opt: BandarCheckpointOption): number =>
    round2(
      opt.baseReturnDeltaPct +
        mediaDelta * opt.mediaSensitivity * 1.1 +
        brokerDelta * opt.brokerSensitivity * 1.2
    );

  const checkpointEvals: EvaluatedCheckpointDecision[] = scenario.checkpoints.map((cp) => {
    const chosenId = decisionsByCheckpointId[cp.id];
    const selectedOption = cp.options.find((o) => o.id === chosenId) ?? null;
    return {
      checkpoint: cp,
      selectedOption,
      effectiveReturnDeltaPct: selectedOption ? calcOptionReturn(selectedOption) : null,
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
    answeredEvals.reduce((acc, e) => acc + (e.effectiveReturnDeltaPct ?? 0), 0)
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
    phaseVerdict,
    divergenceIndex,
    top3ConcentrationPct,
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

export function createDefaultSentimentBandarLabState(): SentimentBandarLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, SentimentBandarCaseProgress> = {};
  for (const s of SENTIMENT_BANDAR_SCENARIOS) {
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
    activeScenarioId: SENTIMENT_BANDAR_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadSentimentBandarLabState(): SentimentBandarLabLocalState {
  const fallback = createDefaultSentimentBandarLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(SENTIMENT_BANDAR_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SentimentBandarLabLocalState>;
    const merged: Record<string, SentimentBandarCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of SENTIMENT_BANDAR_SCENARIOS) {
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
              mediaHypePct:
                typeof entry.params?.mediaHypePct === 'number'
                  ? clamp(entry.params.mediaHypePct, -100, 100)
                  : s.defaultParams.mediaHypePct,
              brokerAccumPct:
                typeof entry.params?.brokerAccumPct === 'number'
                  ? clamp(entry.params.brokerAccumPct, -100, 100)
                  : s.defaultParams.brokerAccumPct,
            },
            reflectionNote:
              typeof entry.reflectionNote === 'string'
                ? entry.reflectionNote.slice(0, MAX_REFLECTION_CHARS)
                : '',
            updatedAtIso:
              typeof entry.updatedAtIso === 'string'
                ? entry.updatedAtIso
                : fallback.updatedAtIso,
          };
        }
      }
    }
    const activeId =
      typeof parsed.activeScenarioId === 'string' &&
      SENTIMENT_BANDAR_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
        ? parsed.activeScenarioId
        : fallback.activeScenarioId;
    return {
      activeScenarioId: activeId,
      scenarios: merged,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string'
          ? parsed.updatedAtIso
          : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveSentimentBandarLabState(state: SentimentBandarLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SENTIMENT_BANDAR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function setSentimentBandarPlayhead(
  state: SentimentBandarLabLocalState,
  scenarioId: string,
  playheadIndex: number
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultSentimentBandarLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSentimentBandarLabState(next);
  return next;
}

export function setSentimentBandarCausalStep(
  state: SentimentBandarLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultSentimentBandarLabState().scenarios[s.id];
  const visited = existing.visitedStepOrders.includes(stepOrder)
    ? existing.visitedStepOrders
    : ([...existing.visitedStepOrders, stepOrder].sort() as Array<1 | 2 | 3 | 4>);
  const step = s.causalSteps.find((st) => st.stepOrder === stepOrder) ?? s.causalSteps[0];
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        activeStepOrder: stepOrder,
        visitedStepOrders: visited,
        playheadIndex: step.highlightStartIdx,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSentimentBandarLabState(next);
  return next;
}

export function recordSentimentBandarDecision(
  state: SentimentBandarLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultSentimentBandarLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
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
  saveSentimentBandarLabState(next);
  return next;
}

export function updateSentimentBandarParams(
  state: SentimentBandarLabLocalState,
  scenarioId: string,
  patch: Partial<SentimentBandarParams>
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultSentimentBandarLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          mediaHypePct: clamp(
            patch.mediaHypePct ?? existing.params.mediaHypePct,
            -100,
            100
          ),
          brokerAccumPct: clamp(
            patch.brokerAccumPct ?? existing.params.brokerAccumPct,
            -100,
            100
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSentimentBandarLabState(next);
  return next;
}

export function updateSentimentBandarReflection(
  state: SentimentBandarLabLocalState,
  scenarioId: string,
  note: string
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultSentimentBandarLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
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
  saveSentimentBandarLabState(next);
  return next;
}

export function resetSentimentBandarScenario(
  state: SentimentBandarLabLocalState,
  scenarioId: string
): SentimentBandarLabLocalState {
  const s = getSentimentBandarScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: SentimentBandarLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        scenarioId: s.id,
        playheadIndex: s.checkpoints[0].periodIndex,
        activeStepOrder: 1,
        visitedStepOrders: [1],
        decisionsByCheckpointId: {},
        params: { ...s.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSentimentBandarLabState(next);
  return next;
}
