export type OrderbookVerdict = 'valid' | 'rawan_manipulasi' | 'jebakan_orderbook';
export type OrderbookActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface OrderbookParams {
  spoofCancelRatioPct: number; // 0 to 90 (%)
  volumeCvdConfirmPct: number; // -100 to +100 (%)
}

export interface OrderbookLevelTemplate {
  price: number;
  visibleLots: number;
  isSpoofCandidate?: boolean; // fraction pulled scales with spoofCancelRatioPct
  spoofWeight?: number; // 0..1 multiplier on how much of this level is phantom liquidity
}

export interface OrderbookStepSnapshot {
  note: string;
  bidLevels: OrderbookLevelTemplate[]; // 5 levels (highest bid first)
  askLevels: OrderbookLevelTemplate[]; // 5 levels (lowest ask first)
  cancelBiasMultiplier: number; // scales how visibly spoof pulls in this phase
}

export interface OrderbookCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartBar: number; // 1..16
  highlightEndBar: number; // 1..16
  whyItHappens: string;
  microstructureSignal: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
  orderbookSnapshot: OrderbookStepSnapshot;
}

export interface OrderbookBarPoint {
  barIndex: number; // 1..16
  timeLabel: string;
  price: number;
  baseVolume: number; // in lots (thousands)
  baseCvd: number; // cumulative volume delta (index points)
}

export interface OrderbookActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  executionStyle: string;
  stance: 'wait_retest_limit' | 'staged_cvd_confirm' | 'passive_no_plan' | 'chase_market_order';
  outcome: OrderbookActionOutcome;
  baseGrossReturnPct: number;
  spoofSensitivity: number; // negative hit when spoof ratio is high
  cvdSensitivity: number; // impact from volume/CVD confirmation
  baseSlippagePct: number;
  isMarketOrder: boolean;
  disciplineScore: number;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
}

export interface OrderbookScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  tickerContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  screenIllusionText: string;
  orderflowRealityText: string;
  whySummary: string;
  actionSummary: string;
  keyLevelLabel: string;
  keyLevelPrice: number;
  defaultParams: OrderbookParams;
  relatedTheoryIds: string[];
  bars: OrderbookBarPoint[]; // length 16
  cascadeSteps: OrderbookCausalStep[]; // length 4
  actions: OrderbookActionChoice[]; // length 4
}

export interface SimulatedOrderbookLevel {
  price: number;
  visibleLots: number;
  realRemainingLots: number;
  pulledLots: number;
  pulledPct: number;
  isSpoofWarning: boolean;
}

export interface SimulatedOrderbookBar {
  barIndex: number;
  timeLabel: string;
  price: number;
  volume: number;
  cvd: number;
}

export interface SimulatedOrderbookActionEval {
  action: OrderbookActionChoice;
  netReturnPct: number;
  slippagePct: number;
  effectiveOutcome: OrderbookActionOutcome;
  disciplineScore: number;
}

export interface OrderbookSimulationOutput {
  effectiveSpoofPct: number;
  authenticityScore: number; // 0..100
  whipsawRiskPct: number; // 5..95
  verdict: OrderbookVerdict;
  bidVisibleTotalLots: number;
  bidRealTotalLots: number;
  askVisibleTotalLots: number;
  askRealTotalLots: number;
  apparentBidAskRatio: number;
  realBidAskRatio: number;
  bidLadder: SimulatedOrderbookLevel[];
  askLadder: SimulatedOrderbookLevel[];
  simulatedBars: SimulatedOrderbookBar[];
  evaluations: SimulatedOrderbookActionEval[];
  selectedEvaluation: SimulatedOrderbookActionEval;
  optimalEvaluation: SimulatedOrderbookActionEval;
  trapEvaluation: SimulatedOrderbookActionEval;
  disciplineEdgePct: number;
}

export interface OrderbookCaseProgress {
  scenarioId: string;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  selectedActionId: string | null;
  params: OrderbookParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface OrderbookLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, OrderbookCaseProgress>;
  updatedAtIso: string;
}

export const ORDERBOOK_STORAGE_KEY = 'wealthrio.theory-hub.orderbook-lab.v1';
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

const TIMES_16 = [
  '09:05',
  '09:20',
  '09:35',
  '09:50',
  '10:15',
  '10:40',
  '11:05',
  '11:30',
  '13:35',
  '13:55',
  '14:15',
  '14:35',
  '14:55',
  '15:15',
  '15:35',
  '15:50',
];

function makeBars(
  prices: number[],
  volumes: number[],
  cvds: number[]
): OrderbookBarPoint[] {
  return prices.map((price, idx) => ({
    barIndex: idx + 1,
    timeLabel: TIMES_16[idx],
    price,
    baseVolume: volumes[idx],
    baseCvd: cvds[idx],
  }));
}

export const ORDERBOOK_SCENARIOS: OrderbookScenario[] = [
  {
    id: 'ob-spoofing-bid-palsu',
    title: 'Bid Palsu / Spoofing & Guyuran Offer di Layar Tebal',
    shortTitle: 'Bid Palsu / Spoofing',
    categoryTag: 'Orderbook Rapuh · Penarikan Likuiditas',
    tickerContext: 'Simulasi Emiten Lapis 2 · Level Kunci Rp1.000',
    difficulty: 'PEMULA',
    screenIllusionText:
      '“Antrean Bid di Rp995–Rp985 tebal sampai 120.000 lot! Aman banget buat hajar kanan offer Rp1.000 sebelum terbang.”',
    orderflowRealityText:
      'Sebagian besar tembok Bid ditarik mendadak begitu order beli ritel masuk di Offer; rasio Bid riil langsung runtuh dan harga turun tajam menembus Rp960.',
    whySummary:
      'Pelaku bermodal besar bisa menempatkan antrean beli tebal yang tidak pernah diniatkan untuk tereksekusi (spoofing/layering). Tembok palsu ini mengeksploitasi bias herding ritel agar segera menekan beli pasar (market order) di harga Offer lebih tinggi.',
    actionSummary:
      'Jangan mengambil keputusan hanya dari ukuran antrean Bid statis. Tunggu bukti transaksi yang benar-benar terjadi (tape & CVD), gunakan limit order bertahap, dan jauhi hajar kanan saat rasio pembatalan tinggi.',
    keyLevelLabel: 'Area Tembok Bid Palsu',
    keyLevelPrice: 995,
    defaultParams: {
      spoofCancelRatioPct: 72,
      volumeCvdConfirmPct: -45,
    },
    relatedTheoryIds: [
      'theory-0881', // Iceberg & Likuiditas Tersembunyi
      'theory-0831', // Order Flow & CVD
      'theory-0861', // VPIN Toksisitas Arus
      'theory-0461', // Herding & Information Cascades
      'theory-1451', // Limit vs Market Order Trade-Off
    ],
    bars: makeBars(
      [990, 995, 1000, 1005, 1010, 1015, 1010, 1005, 995, 985, 975, 970, 965, 962, 960, 958],
      [18, 24, 38, 52, 64, 48, 42, 58, 76, 84, 72, 60, 48, 36, 32, 28],
      [5, 12, 16, 18, 12, 2, -14, -32, -56, -78, -92, -104, -110, -116, -120, -122]
    ),
    cascadeSteps: [
      {
        id: 'ob1-s1',
        stepOrder: 1,
        stageTag: 'Umpan',
        shortLabel: 'Tembok Bid Dipasang',
        title: 'Antrean Bid Tebal Dijejerkan agar Terlihat Ada Penyangga Kuat',
        highlightStartBar: 1,
        highlightEndBar: 4,
        whyItHappens:
          'Order beli besar dipasang 1–3 tick di bawah harga saat ini untuk menciptakan ilusi permintaan berlimpah. Trader ritel yang hanya melihat total lot Bid mengira risiko turun sangat kecil.',
        microstructureSignal: 'Total Bid terlihat 3–4× lebih besar daripada total Offer, padahal transaksi nyata di tape belum meningkat sebanding.',
        behavioralTrap: 'Herding & Visual Anchoring: menganggap ukuran tembok Bid sebagai jaminan perlindungan modal.',
        visualCue: 'Bar 1–4 memperlihatkan harga merangkak naik ke Rp1.005 sementara CVD baru naik tipis.',
        linkedTheoryId: 'theory-0881',
        orderbookSnapshot: {
          note: 'Fase umpan: Bid Rp995–Rp985 tampak sangat tebal sehingga memancing keyakinan palsu.',
          cancelBiasMultiplier: 0.45,
          bidLevels: [
            { price: 1000, visibleLots: 8400, isSpoofCandidate: true, spoofWeight: 0.5 },
            { price: 995, visibleLots: 42500, isSpoofCandidate: true, spoofWeight: 0.95 },
            { price: 990, visibleLots: 38200, isSpoofCandidate: true, spoofWeight: 0.9 },
            { price: 985, visibleLots: 26800, isSpoofCandidate: true, spoofWeight: 0.8 },
            { price: 980, visibleLots: 14100, isSpoofCandidate: false, spoofWeight: 0.15 },
          ],
          askLevels: [
            { price: 1005, visibleLots: 7200 },
            { price: 1010, visibleLots: 9600 },
            { price: 1015, visibleLots: 11400 },
            { price: 1020, visibleLots: 13200 },
            { price: 1025, visibleLots: 15800 },
          ],
        },
      },
      {
        id: 'ob1-s2',
        stepOrder: 2,
        stageTag: 'Jebakan Likuiditas',
        shortLabel: 'Ritel Hajar Kanan',
        title: 'Pembelian Pasar Ritel Menyerap Offer yang Sebenarnya Dijual Pelaku',
        highlightStartBar: 5,
        highlightEndBar: 7,
        whyItHappens:
          'Rasa takut ketinggalan (FOMO) membuat investor ritel menekan market order di Rp1.010–Rp1.015. Di balik layar, penjual menyuplai barang secara tersembunyi (iceberg offer) sambil mulai menipiskan Bid palsunya.',
        microstructureSignal: 'Harga mencetak puncak harian Rp1.015, namun CVD mulai berbalik datar lalu turun menandakan distribusi agresif.',
        behavioralTrap: 'FOMO & Confirmation Bias: hanya melihat warna hijau candle tanpa mengecek apakah arus order searah.',
        visualCue: 'Bar 5–7 menandai divergensi jelas: harga masih di atas Rp1.005 tetapi garis CVD sudah jatuh.',
        linkedTheoryId: 'theory-0831',
        orderbookSnapshot: {
          note: 'Fase jebakan: sebagian Bid tebal mulai dicabut sementara antrean Offer diam-diam ditambah.',
          cancelBiasMultiplier: 0.85,
          bidLevels: [
            { price: 1005, visibleLots: 6200, isSpoofCandidate: true, spoofWeight: 0.6 },
            { price: 1000, visibleLots: 28400, isSpoofCandidate: true, spoofWeight: 0.9 },
            { price: 995, visibleLots: 22100, isSpoofCandidate: true, spoofWeight: 0.85 },
            { price: 990, visibleLots: 11800, isSpoofCandidate: true, spoofWeight: 0.65 },
            { price: 985, visibleLots: 9200, isSpoofCandidate: false, spoofWeight: 0.2 },
          ],
          askLevels: [
            { price: 1010, visibleLots: 18400 },
            { price: 1015, visibleLots: 22900 },
            { price: 1020, visibleLots: 19600 },
            { price: 1025, visibleLots: 16400 },
            { price: 1030, visibleLots: 14100 },
          ],
        },
      },
      {
        id: 'ob1-s3',
        stepOrder: 3,
        stageTag: 'Distribusi',
        shortLabel: 'Tembok Bid Dicabut',
        title: 'Cancel Order Massal Membuat Lantai Harga Mendadak Kosong',
        highlightStartBar: 8,
        highlightEndBar: 11,
        whyItHappens:
          'Begitu barang di atas terserap, antrean Bid tebal dicabut dalam hitungan detik. Saat ritel panik mencoba keluar dengan market order jual, buku order di bawahnya tipis sehingga harga merosot beberapa tick sekaligus.',
        microstructureSignal: 'VPIN (toksisitas arus jual) melonjak tajam; spread bid-ask melebar dan slippage penjualan membesar.',
        behavioralTrap: 'Panic Selling & Myopic Loss Aversion: jual berebut tepat ketika likuiditas Bid paling kosong.',
        visualCue: 'Bar 8–11 memperlihatkan lonjakan volume merah disertai kemerosotan tajam harga dan CVD.',
        linkedTheoryId: 'theory-0861',
        orderbookSnapshot: {
          note: 'Fase pencabutan: tembok Bid menghilang dan tekanan jual membanjiri Offer di Rp990–Rp1.000.',
          cancelBiasMultiplier: 1.0,
          bidLevels: [
            { price: 980, visibleLots: 3800, isSpoofCandidate: true, spoofWeight: 0.5 },
            { price: 975, visibleLots: 4900, isSpoofCandidate: true, spoofWeight: 0.45 },
            { price: 970, visibleLots: 5200, isSpoofCandidate: false, spoofWeight: 0.2 },
            { price: 965, visibleLots: 6100, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 960, visibleLots: 7400, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 985, visibleLots: 26800 },
            { price: 990, visibleLots: 31200 },
            { price: 995, visibleLots: 24500 },
            { price: 1000, visibleLots: 19800 },
            { price: 1005, visibleLots: 17400 },
          ],
        },
      },
      {
        id: 'ob1-s4',
        stepOrder: 4,
        stageTag: 'Realisasi',
        shortLabel: 'Nyangkut & Slippage',
        title: 'Pembeli Pucuk Menanggung Rugi Cepat & Menunggu Lama Tanpa Likuiditas',
        highlightStartBar: 12,
        highlightEndBar: 16,
        whyItHappens:
          'Setelah distribusi selesai, volume mengering dan harga bertahan di bawah Rp970. Investor yang tadi membeli di Rp1.010–Rp1.015 kini terperangkap dalam kerugian −4% s.d. −6% hanya dalam satu sesi.',
        microstructureSignal: 'Volume menyusut di dasar sesi sementara CVD negatif stabil; tidak ada pembeli institusional yang menyerap.',
        behavioralTrap: 'Anchoring ke Harga Beli: menolak evaluasi ulang tesis karena “tadi sempat lihat Bid tebal di Rp995”.',
        visualCue: 'Bar 12–16 mendatar rendah di sekitar Rp960 dengan volume tipis.',
        linkedTheoryId: 'theory-0801',
        orderbookSnapshot: {
          note: 'Fase pasca-distribusi: minat beli sepi dan antrean Offer menahan setiap pantulan kecil.',
          cancelBiasMultiplier: 0.35,
          bidLevels: [
            { price: 955, visibleLots: 4100, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 950, visibleLots: 5800, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 945, visibleLots: 6200, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 940, visibleLots: 7900, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 935, visibleLots: 8400, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 960, visibleLots: 14200 },
            { price: 965, visibleLots: 18600 },
            { price: 970, visibleLots: 21400 },
            { price: 975, visibleLots: 16800 },
            { price: 980, visibleLots: 15200 },
          ],
        },
      },
    ],
    actions: [
      {
        id: 'ob1-act-a',
        code: 'A',
        label: 'Abaikan Tembok Bid, Tunggu Bukti Penyerapan Nyata & Pasang Limit Order Bertahap',
        executionStyle: 'Disiplin Order Flow',
        stance: 'wait_retest_limit',
        outcome: 'optimal',
        baseGrossReturnPct: 2.8,
        spoofSensitivity: 0.4,
        cvdSensitivity: 0.8,
        baseSlippagePct: 0.15,
        isMarketOrder: false,
        disciplineScore: 97,
        whyOutcomeOccurs:
          'Dengan menolak hajar kanan di depan tembok palsu dan hanya memakai limit order saat CVD kembali positif, Anda terhindar dari jebakan guyuran dan menghemat biaya slippage.',
        actionPlaybookRule: 'Anggap antrean Bid besar baru “nyata” jika mau menerima guyuran jual dan tidak ditarik saat harga mendekat.',
        linkedTheoryId: 'theory-1451',
      },
      {
        id: 'ob1-act-b',
        code: 'B',
        label: 'Masuk Porsi Kecil (≤25%) Sambil Pantau CVD; Batal Tambah Jika Bid Mulai Hilang',
        executionStyle: 'Uji Terukur',
        stance: 'staged_cvd_confirm',
        outcome: 'prudent',
        baseGrossReturnPct: 0.9,
        spoofSensitivity: -0.9,
        cvdSensitivity: 0.7,
        baseSlippagePct: 0.25,
        isMarketOrder: false,
        disciplineScore: 84,
        whyOutcomeOccurs:
          'Ukuran kecil dan aturan batal berbasis arus order membatasi kerusakan jauh di bawah pembeli penuh, meski masih terdampak sedikit koreksi awal.',
        actionPlaybookRule: 'Selalu pisahkan entri uji (probe) dari ukuran penuh hingga tape & volume terkonfirmasi.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'ob1-act-c',
        code: 'C',
        label: 'Beli Ikut-ikutan di Tengah Sesi Tanpa Batas Rugi & Tunggu “Siapa Tahu Memantul”',
        executionStyle: 'Pasif Tanpa Rencana',
        stance: 'passive_no_plan',
        outcome: 'risky',
        baseGrossReturnPct: -1.8,
        spoofSensitivity: -2.2,
        cvdSensitivity: 1.0,
        baseSlippagePct: 0.45,
        isMarketOrder: true,
        disciplineScore: 44,
        whyOutcomeOccurs:
          'Masuk tanpa konfirmasi dan tanpa rencana keluar membiarkan posisi tergerus oleh distribusi pasca-pencabutan Bid.',
        actionPlaybookRule: 'Tentukan kondisi invalidasi sebelum order terkirim, bukan sesudah posisi merah.',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'ob1-act-d',
        code: 'D',
        label: 'Hajar Kanan Market Order Penuh Karena Yakin Tembok Bid Rp995 Tidak Akan Jebol',
        executionStyle: 'Terjebak Spoofing',
        stance: 'chase_market_order',
        outcome: 'trap',
        baseGrossReturnPct: -3.2,
        spoofSensitivity: -3.8,
        cvdSensitivity: 1.2,
        baseSlippagePct: 0.95,
        isMarketOrder: true,
        disciplineScore: 14,
        whyOutcomeOccurs:
          'Market order penuh menyerap Offer distribusi di pucuk tepat sebelum tembok Bid dicabut, menggandakan kerugian akibat arah harga dan slippage.',
        actionPlaybookRule: 'Jangan pernah menggunakan ukuran penuh + market order hanya karena melihat antrean Bid tebal di layar.',
        linkedTheoryId: 'theory-0461',
      },
    ],
  },
  {
    id: 'ob-fake-breakout-kering',
    title: 'Fake Breakout Volume Tipis (Bull Trap di Resistance)',
    shortTitle: 'Fake Breakout Tipis',
    categoryTag: 'Breakout Semu · Divergensi CVD',
    tickerContext: 'Simulasi Saham Siklikal · Resistance Rp2.000',
    difficulty: 'PEMULA',
    screenIllusionText:
      '“Akhirnya tembus Rp2.000! Sinyal breakout klasik, harus masuk sekarang sebelum ditutup ARA atau lari jauh.”',
    orderflowRealityText:
      'Penembusan hanya dipicu volume sepi tanpa partisipasi institusional; Offer tebal langsung menutup pintu dan harga kembali jatuh ke dalam rentang Rp1.900.',
    whySummary:
      'Resistance psikologis seperti Rp2.000 adalah tempat bertumpuknya order breakout ritel dan stop-loss penjual. Pelaku besar memanfaatkan lonjakan tipis untuk menjual di harga premium tanpa harus mengejar pembeli.',
    actionSummary:
      'Tunggu penutupan candle atau retest bersih di atas resistance yang didukung volume ≥1,5× rata-rata dan CVD naik searah sebelum menambah posisi.',
    keyLevelLabel: 'Garis Resistance Psikologis',
    keyLevelPrice: 2000,
    defaultParams: {
      spoofCancelRatioPct: 58,
      volumeCvdConfirmPct: -55,
    },
    relatedTheoryIds: [
      'theory-0291', // Volume Profile & POC
      'theory-0831', // Order Flow & CVD
      'theory-0241', // Bollinger Bands & Squeeze
      'theory-0481', // Confirmation Bias
      'theory-1491', // Simulasi Bracket SL/TP & Partial Exit
    ],
    bars: makeBars(
      [1960, 1970, 1980, 1990, 2010, 2030, 2025, 2005, 1985, 1965, 1950, 1935, 1925, 1915, 1910, 1905],
      [30, 32, 34, 38, 29, 26, 35, 62, 74, 81, 68, 56, 48, 42, 39, 36],
      [4, 8, 10, 12, 6, -4, -18, -42, -64, -84, -98, -110, -118, -124, -128, -130]
    ),
    cascadeSteps: [
      {
        id: 'ob2-s1',
        stepOrder: 1,
        stageTag: 'Umpan',
        shortLabel: 'Dorongan Tipis ke Rp2.000',
        title: 'Harga Menguji Resistance Berulang Kali di Volume Rendah',
        highlightStartBar: 1,
        highlightEndBar: 4,
        whyItHappens:
          'Harga sengaja digiring mendekati angka bulat Rp2.000 agar menarik perhatian pemindai saham breakout dan memicu kesiapan order beli otomatis.',
        microstructureSignal: 'Volume tidak meningkat saat mendekati resistance; area nilai (POC) masih tertahan di Rp1.950.',
        behavioralTrap: 'Confirmation Bias: terlalu fokus mencari alasan breakout akan berhasil karena grafik terlihat rapi.',
        visualCue: 'Bar 1–4 bergerak rapi naik ke Rp1.990 namun batang volume nyaris datar.',
        linkedTheoryId: 'theory-0291',
        orderbookSnapshot: {
          note: 'Uji resistance: Offer tipis di Rp2.000 memberi kesan jalan terbuka ke atas.',
          cancelBiasMultiplier: 0.4,
          bidLevels: [
            { price: 1985, visibleLots: 14200, isSpoofCandidate: true, spoofWeight: 0.6 },
            { price: 1980, visibleLots: 18600, isSpoofCandidate: true, spoofWeight: 0.7 },
            { price: 1975, visibleLots: 15400, isSpoofCandidate: true, spoofWeight: 0.55 },
            { price: 1970, visibleLots: 11200, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1965, visibleLots: 9800, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 1995, visibleLots: 6100 },
            { price: 2000, visibleLots: 9400 },
            { price: 2005, visibleLots: 12200 },
            { price: 2010, visibleLots: 15800 },
            { price: 2015, visibleLots: 18400 },
          ],
        },
      },
      {
        id: 'ob2-s2',
        stepOrder: 2,
        stageTag: 'Jebakan Likuiditas',
        shortLabel: 'Tembus Tanpa Volume',
        title: 'Breakout di Atas Rp2.000 Memicu Beli Otomatis Namun CVD Negatif',
        highlightStartBar: 5,
        highlightEndBar: 6,
        whyItHappens:
          'Harga disapu melewati Rp2.000 hingga Rp2.030 hanya dengan volume kecil. Pembeli breakout masuk beramai-ramai namun setiap kenaikan langsung diserap oleh penjualan tersembunyi.',
        microstructureSignal: 'Volume breakout lebih rendah dari rata-rata sesi sebelumnya; divergensi bearish muncul tajam pada CVD.',
        behavioralTrap: 'Fear of Missing Out (FOMO): percaya bahwa “breakout pertama pasti langsung terbang”.',
        visualCue: 'Bar 5–6 berada di atas garis resistance Rp2.000, tetapi CVD justru merosot di bawah nol.',
        linkedTheoryId: 'theory-0831',
        orderbookSnapshot: {
          note: 'Puncak fake breakout: Offer besar muncul di Rp2.030–Rp2.040 untuk menahan laju naik.',
          cancelBiasMultiplier: 0.8,
          bidLevels: [
            { price: 2020, visibleLots: 9800, isSpoofCandidate: true, spoofWeight: 0.75 },
            { price: 2015, visibleLots: 16400, isSpoofCandidate: true, spoofWeight: 0.8 },
            { price: 2010, visibleLots: 12100, isSpoofCandidate: true, spoofWeight: 0.7 },
            { price: 2005, visibleLots: 8400, isSpoofCandidate: false, spoofWeight: 0.25 },
            { price: 2000, visibleLots: 7200, isSpoofCandidate: false, spoofWeight: 0.2 },
          ],
          askLevels: [
            { price: 2030, visibleLots: 28900 },
            { price: 2035, visibleLots: 31400 },
            { price: 2040, visibleLots: 26200 },
            { price: 2045, visibleLots: 19800 },
            { price: 2050, visibleLots: 16500 },
          ],
        },
      },
      {
        id: 'ob2-s3',
        stepOrder: 3,
        stageTag: 'Distribusi',
        shortLabel: 'Gagal Bertahan & Re-entry',
        title: 'Harga Kembali Masuk ke Bawah Rp2.000 Memicu Cut-Loss Berantai',
        highlightStartBar: 7,
        highlightEndBar: 11,
        whyItHappens:
          'Begitu pembeli baru menyadari breakout gagal dan harga jatuh balik di bawah Rp2.000, stop-loss massal ikut terpicu dan mempercepat penurunan dengan volume melonjak.',
        microstructureSignal: 'Volume penjualan asli lebih dari 2× volume saat naik menembus Rp2.000.',
        behavioralTrap: 'Regret & Hesitation: lambat menerima fakta breakout gagal karena berharap harga segera kembali.',
        visualCue: 'Bar 7–11 menembus ke bawah Rp2.000 disertai batang volume tertinggi sesi.',
        linkedTheoryId: 'theory-0241',
        orderbookSnapshot: {
          note: 'Fase bull trap terkonfirmasi: Offer menekan balik ke bawah Rp2.000 dengan Bid yang tipis.',
          cancelBiasMultiplier: 0.95,
          bidLevels: [
            { price: 1960, visibleLots: 4200, isSpoofCandidate: true, spoofWeight: 0.45 },
            { price: 1955, visibleLots: 5100, isSpoofCandidate: false, spoofWeight: 0.2 },
            { price: 1950, visibleLots: 6800, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1945, visibleLots: 7400, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1940, visibleLots: 8200, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 1965, visibleLots: 24500 },
            { price: 1970, visibleLots: 27800 },
            { price: 1975, visibleLots: 22100 },
            { price: 1980, visibleLots: 19600 },
            { price: 1985, visibleLots: 18200 },
          ],
        },
      },
      {
        id: 'ob2-s4',
        stepOrder: 4,
        stageTag: 'Realisasi',
        shortLabel: 'Turun ke Dasar Rentang',
        title: 'Uji Ulang Resistance Berubah Menjadi Suplai dari Pembeli Terjebak',
        highlightStartBar: 12,
        highlightEndBar: 16,
        whyItHappens:
          'Investor yang membeli di Rp2.010–Rp2.030 kini menunggu “balik modal” untuk menjual di sekitar Rp1.980–Rp2.000, menciptakan suplai baru yang menahan pemulihan.',
        microstructureSignal: 'Distribusi selesai, CVD negatif mendatar, dan setiap pantulan tertahan oleh Offer berlapis.',
        behavioralTrap: 'Break-Even Bias: terus menahan rugi semata menunggu kembali ke harga beli awal.',
        visualCue: 'Bar 12–16 meluncur ke Rp1.905–Rp1.915 di bawah rata-rata rentang.',
        linkedTheoryId: 'theory-1491',
        orderbookSnapshot: {
          note: 'Pasca bull trap: suplai tertahan di atas Rp1.920 akibat posisi nyangkut ritel.',
          cancelBiasMultiplier: 0.3,
          bidLevels: [
            { price: 1900, visibleLots: 5400, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1895, visibleLots: 6200, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1890, visibleLots: 7800, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1885, visibleLots: 8400, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1880, visibleLots: 9600, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 1905, visibleLots: 14800 },
            { price: 1910, visibleLots: 18200 },
            { price: 1915, visibleLots: 16400 },
            { price: 1920, visibleLots: 19900 },
            { price: 1925, visibleLots: 17100 },
          ],
        },
      },
    ],
    actions: [
      {
        id: 'ob2-act-a',
        code: 'A',
        label: 'Tunggu Retest Bersih di Atas Rp2.000 dengan Konfirmasi Volume & CVD Positif',
        executionStyle: 'Konfirmasi Retest',
        stance: 'wait_retest_limit',
        outcome: 'optimal',
        baseGrossReturnPct: 3.1,
        spoofSensitivity: 0.5,
        cvdSensitivity: 0.9,
        baseSlippagePct: 0.15,
        isMarketOrder: false,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Aturan retest menyaring fake breakout kering secara otomatis—jika harga jatuh balik di bawah Rp2.000 tanpa volume, modal Anda tetap 100% aman.',
        actionPlaybookRule: 'Breakout yang tidak mampu bertahan saat diuji ulang dengan volume sehat bukanlah sinyal entri.',
        linkedTheoryId: 'theory-0291',
      },
      {
        id: 'ob2-act-b',
        code: 'B',
        label: 'Entri Uji Kecil dengan Bracket Stop-Loss Ketat di Bawah Rp1.985',
        executionStyle: 'Risiko Terukur',
        stance: 'staged_cvd_confirm',
        outcome: 'prudent',
        baseGrossReturnPct: 0.6,
        spoofSensitivity: -0.8,
        cvdSensitivity: 0.75,
        baseSlippagePct: 0.25,
        isMarketOrder: false,
        disciplineScore: 83,
        whyOutcomeOccurs:
          'Kerugian tetap sangat kecil berkat aturan bracket SL dan ukuran posisi terbatas saat sinyal kembali ke dalam rentang.',
        actionPlaybookRule: 'Gunakan bracket SL/TP otomatis jika terpaksa menguji breakout awal sebelum retest.',
        linkedTheoryId: 'theory-1491',
      },
      {
        id: 'ob2-act-c',
        code: 'C',
        label: 'Beli Saat Menembus Rp2.015 Tanpa Cek Volume dan Geser Stop-Loss Makin Jauh',
        executionStyle: 'Abaikan Sinyal Peringatan',
        stance: 'passive_no_plan',
        outcome: 'risky',
        baseGrossReturnPct: -2.0,
        spoofSensitivity: -2.1,
        cvdSensitivity: 1.1,
        baseSlippagePct: 0.4,
        isMarketOrder: true,
        disciplineScore: 41,
        whyOutcomeOccurs:
          'Menggeser stop-loss hanya mengubah kerugian kecil menjadi drawdown lebih dalam ketika bull trap meluncur ke Rp1.905.',
        actionPlaybookRule: 'Jangan pernah melebarkan batas rugi pada posisi yang alasan masuknya (breakout) sudah batal.',
        linkedTheoryId: 'theory-0481',
      },
      {
        id: 'ob2-act-d',
        code: 'D',
        label: 'All-In Market Order di Rp2.025–Rp2.030 Mengira Breakout Pasti Melanjutkan Reli',
        executionStyle: 'Jebakan Bull Trap',
        stance: 'chase_market_order',
        outcome: 'trap',
        baseGrossReturnPct: -3.6,
        spoofSensitivity: -3.4,
        cvdSensitivity: 1.35,
        baseSlippagePct: 0.85,
        isMarketOrder: true,
        disciplineScore: 12,
        whyOutcomeOccurs:
          'Menjadi likuiditas keluar di puncak fake breakout menghasilkan kerugian harga instan sekaligus biaya slippage tinggi.',
        actionPlaybookRule: 'Jika volume breakout lebih kecil dari rata-rata dan CVD melemah, perlakukan sebagai peringatan bukan undangan.',
        linkedTheoryId: 'theory-0831',
      },
    ],
  },
  {
    id: 'ob-stop-hunt-spring',
    title: 'Stop-Hunt / Spring Wyckoff di Bawah Support Kunci',
    shortTitle: 'Stop-Hunt / Spring',
    categoryTag: 'Sapuan Stop-Loss · Rebut Kembali Support',
    tickerContext: 'Simulasi Saham Blue-Chip Menengah · Support Rp1.500',
    difficulty: 'MENENGAH',
    screenIllusionText:
      '“Support Rp1.500 jebol ke Rp1.470! Panik, jual semua sekarang di market order sebelum ARB.”',
    orderflowRealityText:
      'Penembusan singkat Rp1.470–Rp1.480 langsung diserap agresif oleh pembeli institusional (CVD melonjak saat harga rendah) lalu direbut kembali ke Rp1.545.',
    whySummary:
      'Pelaku besar yang ingin mengumpulkan lot dalam jumlah besar membutuhkan penjual panik agar harga belinya tidak melambung. Menembus support secara singkat memicu stop-loss otomatis ritel sehingga suplai murah tersedia seketika.',
    actionSummary:
      'Beri jarak stop-loss di luar noise wajar berbasis ATR, jangan panik menekan jual di dasar lonjakan merah, dan tunggu konfirmasi rebut kembali (reclaim) support dengan volume naik.',
    keyLevelLabel: 'Support Kunci & Area Spring',
    keyLevelPrice: 1500,
    defaultParams: {
      spoofCancelRatioPct: 52,
      volumeCvdConfirmPct: 62,
    },
    relatedTheoryIds: [
      'theory-0211', // Siklus Wyckoff
      'theory-0831', // Order Flow & CVD
      'theory-0841', // Rasio Illikuiditas Amihud
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-0891', // Lelang Pembukaan & Penutupan
    ],
    bars: makeBars(
      [1525, 1515, 1510, 1505, 1495, 1475, 1470, 1485, 1505, 1515, 1525, 1532, 1538, 1542, 1545, 1550],
      [28, 30, 34, 42, 68, 92, 88, 76, 82, 74, 62, 54, 48, 44, 40, 38],
      [-6, -12, -16, -18, -22, 8, 34, 58, 78, 92, 102, 110, 116, 120, 124, 128]
    ),
    cascadeSteps: [
      {
        id: 'ob3-s1',
        stepOrder: 1,
        stageTag: 'Umpan',
        shortLabel: 'Support Diuji Berulang',
        title: 'Harga Mendekat ke Rp1.500 Tempat Stop-Loss Ritel Menumpuk',
        highlightStartBar: 1,
        highlightEndBar: 4,
        whyItHappens:
          'Banyak trader menempatkan stop-loss tepat 1–2 tick di bawah support rapi Rp1.500. Semakin sering level ini diuji, semakin besar kolam likuiditas jual yang menunggu di bawahnya.',
        microstructureSignal: 'Penurunan lambat dengan volume kecil menandakan tekanan jual fundamental sebenarnya lemah.',
        behavioralTrap: 'Recency Fear: mengira sentuhan ke-3 pada support pasti langsung runtuh tanpa pantulan.',
        visualCue: 'Bar 1–4 melandai pelan mendekati garis support Rp1.500.',
        linkedTheoryId: 'theory-0211',
        orderbookSnapshot: {
          note: 'Mendekati support: Bid di Rp1.500 sempat menipis agar memancing kecemasan penjual.',
          cancelBiasMultiplier: 0.6,
          bidLevels: [
            { price: 1500, visibleLots: 9200, isSpoofCandidate: true, spoofWeight: 0.5 },
            { price: 1495, visibleLots: 6400, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1490, visibleLots: 7800, isSpoofCandidate: false, spoofWeight: 0.15 },
            { price: 1485, visibleLots: 14200, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1480, visibleLots: 19600, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 1505, visibleLots: 14800 },
            { price: 1510, visibleLots: 18400 },
            { price: 1515, visibleLots: 15200 },
            { price: 1520, visibleLots: 12600 },
            { price: 1525, visibleLots: 10800 },
          ],
        },
      },
      {
        id: 'ob3-s2',
        stepOrder: 2,
        stageTag: 'Sapuan Stop-Loss',
        shortLabel: 'Jebol Singkat ke Rp1.470',
        title: 'Wyckoff Spring: Penurunan Cepat Menyerap Seluruh Jual Panik',
        highlightStartBar: 5,
        highlightEndBar: 7,
        whyItHappens:
          'Harga sengaja disapu menembus Rp1.500 ke Rp1.470. Order stop-loss otomatis terpicu serentak dan langsung ditampung oleh order beli tersembunyi (iceberg bid) di area bawah.',
        microstructureSignal: 'Anomali bullish tajam: harga mencetak titik terendah sesi Rp1.470 tetapi CVD justru berbalik melesat naik.',
        behavioralTrap: 'Loss Aversion & Panic Market Sell: mengeksekusi jual paksa tepat di dasar likuiditas.',
        visualCue: 'Bar 5–7 membentuk ekor bawah pada harga saat garis CVD melonjak dari negatif ke positif.',
        linkedTheoryId: 'theory-0831',
        orderbookSnapshot: {
          note: 'Fase penyerapan: Offer jual panik ditampung habis di Rp1.470–Rp1.480.',
          cancelBiasMultiplier: 0.35,
          bidLevels: [
            { price: 1475, visibleLots: 24800, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1470, visibleLots: 36200, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 1465, visibleLots: 28400, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 1460, visibleLots: 22100, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 1455, visibleLots: 19400, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 1480, visibleLots: 11200 },
            { price: 1485, visibleLots: 9800 },
            { price: 1490, visibleLots: 8600 },
            { price: 1495, visibleLots: 7400 },
            { price: 1500, visibleLots: 6900 },
          ],
        },
      },
      {
        id: 'ob3-s3',
        stepOrder: 3,
        stageTag: 'Rebut Kembali',
        shortLabel: 'Reclaim Rp1.500 dengan Kuat',
        title: 'Harga Kembali ke Atas Support Memicu Pembelian Balik & Short Squeeze',
        highlightStartBar: 8,
        highlightEndBar: 11,
        whyItHappens:
          'Setelah suplai lemah habis terserap di Rp1.470, tidak banyak lagi penjual yang tersisa di Rp1.500–Rp1.525. Dorongan beli moderat saja cukup mengangkat harga kembali menembus Rp1.500.',
        microstructureSignal: 'Volume reclaim tinggi dengan CVD menanjak mulus; Offer di atas mudah tersapu.',
        behavioralTrap: 'Shock Paralysis: terdiam menyesali cut-loss di dasar sehingga takut masuk kembali saat sinyal pulih.',
        visualCue: 'Bar 8–11 menyeberangi kembali garis Rp1.500 dengan CVD menguat menuju +100.',
        linkedTheoryId: 'theory-0841',
        orderbookSnapshot: {
          note: 'Fase reclaim: antrean Offer tipis sementara permintaan asli mengisi kembali Rp1.500–Rp1.515.',
          cancelBiasMultiplier: 0.2,
          bidLevels: [
            { price: 1515, visibleLots: 18400, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1510, visibleLots: 22600, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1505, visibleLots: 24900, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1500, visibleLots: 28200, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 1495, visibleLots: 19400, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 1520, visibleLots: 7800 },
            { price: 1525, visibleLots: 8400 },
            { price: 1530, visibleLots: 9600 },
            { price: 1535, visibleLots: 11200 },
            { price: 1540, visibleLots: 12800 },
          ],
        },
      },
      {
        id: 'ob3-s4',
        stepOrder: 4,
        stageTag: 'Realisasi',
        shortLabel: 'Ekspansi Naik Rp1.550',
        title: 'Pembeli Disiplin Menikmati Pantulan Pasca-Spring',
        highlightStartBar: 12,
        highlightEndBar: 16,
        whyItHappens:
          'Ritel yang tadi panik menjual di Rp1.470 kini menatap harga melaju ke Rp1.545–Rp1.550 (+5,4% dari titik sapuan). Pelajaran pentingnya adalah membedakan breakdown riil dari sapuan likuiditas sesaat.',
        microstructureSignal: 'Tren naik berlanjut teratur tanpa anomali penarikan Bid besar.',
        behavioralTrap: 'Outcome Bias: menyalahkan pasar padahal masalah utamanya adalah penempatan SL terlalu rapat di titik ramai.',
        visualCue: 'Bar 12–16 menanjak stabil di atas support dengan CVD terus mencetak puncak baru.',
        linkedTheoryId: 'theory-0891',
        orderbookSnapshot: {
          note: 'Fase ekspansi sehat: struktur orderbook kembali seimbang mendukung kenaikan.',
          cancelBiasMultiplier: 0.15,
          bidLevels: [
            { price: 1545, visibleLots: 14600, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1540, visibleLots: 18200, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1535, visibleLots: 16900, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1530, visibleLots: 15400, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 1525, visibleLots: 17100, isSpoofCandidate: false, spoofWeight: 0.1 },
          ],
          askLevels: [
            { price: 1550, visibleLots: 11200 },
            { price: 1555, visibleLots: 12800 },
            { price: 1560, visibleLots: 14100 },
            { price: 1565, visibleLots: 15400 },
            { price: 1570, visibleLots: 16900 },
          ],
        },
      },
    ],
    actions: [
      {
        id: 'ob3-act-a',
        code: 'A',
        label: 'Tunggu Konfirmasi Reclaim di Atas Rp1.500 + CVD Naik lalu Masuk dengan Limit Order',
        executionStyle: 'Tunggu Konfirmasi Spring',
        stance: 'wait_retest_limit',
        outcome: 'optimal',
        baseGrossReturnPct: 3.4,
        spoofSensitivity: 0.4,
        cvdSensitivity: 1.1,
        baseSlippagePct: 0.15,
        isMarketOrder: false,
        disciplineScore: 96,
        whyOutcomeOccurs:
          'Menunggu harga merebut kembali Rp1.500 bersama CVD positif memberi konfirmasi bahwa sapuan di Rp1.470 adalah penyerapan, bukan keruntuhan fundamental.',
        actionPlaybookRule: 'Jika support ditembus sebentar lalu direbut kembali bersama lonjakan CVD, itu sinyal kekuatan bukan kelemahan.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'ob3-act-b',
        code: 'B',
        label: 'Beri Jarak Stop-Loss di Luar Noise ATR & Tahan Posisi Inti Sampai Penutupan',
        executionStyle: 'Anti-Noise ATR',
        stance: 'staged_cvd_confirm',
        outcome: 'prudent',
        baseGrossReturnPct: 2.1,
        spoofSensitivity: -0.4,
        cvdSensitivity: 0.9,
        baseSlippagePct: 0.2,
        isMarketOrder: false,
        disciplineScore: 86,
        whyOutcomeOccurs:
          'Batas rugi berbasis volatilitas (ATR) mencegah Anda tersapu jarum intraday sekaligus menjaga perlindungan bila benar terjadi breakdown.',
        actionPlaybookRule: 'Jangan meletakkan stop-loss tepat 1 tick di bawah angka support bulat tempat semua orang memasangnya.',
        linkedTheoryId: 'theory-0841',
      },
      {
        id: 'ob3-act-c',
        code: 'C',
        label: 'Menangkap Pisau Jatuh Tanpa Syarat CVD Saat Harga Baru Menyentuh Rp1.475',
        executionStyle: 'Spekulasi Terlalu Cepat',
        stance: 'passive_no_plan',
        outcome: 'risky',
        baseGrossReturnPct: 0.2,
        spoofSensitivity: -1.8,
        cvdSensitivity: 1.25,
        baseSlippagePct: 0.35,
        isMarketOrder: false,
        disciplineScore: 52,
        whyOutcomeOccurs:
          'Membeli sebelum ada bukti penyerapan berisiko besar apabila ternyata penurunan berlanjut menjadi distribusi sungguhan.',
        actionPlaybookRule: 'Tunggu setidaknya tanda berhentinya tekanan jual atau reclaim level sebelum menambah posisi.',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'ob3-act-d',
        code: 'D',
        label: 'Panik Tekan Market Sell Penuh di Rp1.470 Saat Melihat Support Merah Berkedip',
        executionStyle: 'Korban Stop-Hunt',
        stance: 'chase_market_order',
        outcome: 'trap',
        baseGrossReturnPct: -2.9,
        spoofSensitivity: -2.5,
        cvdSensitivity: -0.9,
        baseSlippagePct: 0.85,
        isMarketOrder: true,
        disciplineScore: 15,
        whyOutcomeOccurs:
          'Menjual panik lewat market order di dasar sapuan tepat memberi barang murah kepada penyerap institusional lalu tertinggal saat reli ke Rp1.550.',
        actionPlaybookRule: 'Hindari memicu jual pasar di tengah lonjakan merah sesaat; evaluasi struktur volume & penutupan bar.',
        linkedTheoryId: 'theory-0401',
      },
    ],
  },
  {
    id: 'ob-breakout-valid-institusi',
    title: 'Pembanding Sehat: Breakout Terkonfirmasi Institusi & CVD Kuat',
    shortTitle: 'Breakout Valid Sehat',
    categoryTag: 'Kontrol Sehat · Likuiditas Riil',
    tickerContext: 'Simulasi Saham Big-Cap · Resistance Rp4.000',
    difficulty: 'MENENGAH',
    screenIllusionText:
      '“Sudah naik +3% melewati Rp4.000, kayaknya terlalu tinggi—mending tunggu jatuh dulu atau cepat-cepat profit taking kecil.”',
    orderflowRealityText:
      'Tebusan Offer di Rp4.000 diserap penuh dengan volume 2,4× rata-rata, rasio pembatalan Bid sangat rendah, dan CVD menanjak mulus menandakan akumulasi institusional nyata.',
    whySummary:
      'Tidak semua lonjakan di orderbook adalah manipulasi. Pada breakout valid, transaksi aktual menggerus Offer asli, Bid bergerak naik mengikuti harga tanpa ditarik, dan pullback kecil langsung ditampung pembeli baru.',
    actionSummary:
      'Gunakan metrik objektif (volume ≥1,5×, CVD searah, spoof ratio rendah) agar tidak paranoid melewatkan tren sehat; masuk bertahap di retest atau ikuti tren dengan trailing stop terukur.',
    keyLevelLabel: 'Resistance Validasi Institusi',
    keyLevelPrice: 4000,
    defaultParams: {
      spoofCancelRatioPct: 14,
      volumeCvdConfirmPct: 78,
    },
    relatedTheoryIds: [
      'theory-0871', // Konsentrasi Broker & Foreign Flow
      'theory-0831', // Order Flow & CVD
      'theory-0811', // Spread Glosten-Milgrom
      'theory-0291', // Volume Profile & POC
      'theory-1481', // Anti-Churning & Cooldown Timer
    ],
    bars: makeBars(
      [3960, 3970, 3980, 3990, 4010, 4030, 4050, 4035, 4025, 4040, 4070, 4090, 4110, 4130, 4145, 4160],
      [32, 36, 44, 58, 92, 108, 96, 52, 48, 76, 88, 94, 82, 74, 68, 66],
      [8, 18, 30, 46, 78, 108, 134, 128, 132, 152, 174, 194, 210, 224, 236, 248]
    ),
    cascadeSteps: [
      {
        id: 'ob4-s1',
        stepOrder: 1,
        stageTag: 'Penyerapan Awal',
        shortLabel: 'Offer Rp4.000 Digerus Nyata',
        title: 'Arus Beli Berkelanjutan Memakan Offer Secara Bertahap Tanpa Tembok Palsu',
        highlightStartBar: 1,
        highlightEndBar: 4,
        whyItHappens:
          'Institusi mengumpulkan saham berdasarkan valuasi dan target bobot indeks. Order beli tidak dipamerkan sebagai tembok besar semu, melainkan dieksekusi konsisten terhadap Offer yang tersedia.',
        microstructureSignal: 'Spread bid-ask tetap ketat, tingkat pembatalan order sangat rendah, dan CVD menanjak sejak sesi awal.',
        behavioralTrap: 'Paranoia Berlebihan: menganggap setiap kenaikan bersih sebagai jebakan bandar.',
        visualCue: 'Bar 1–4 naik tenang sambil CVD sudah melonjak ke +46.',
        linkedTheoryId: 'theory-0871',
        orderbookSnapshot: {
          note: 'Akumulasi sehat: proporsi Bid riil tetap tinggi dan tidak ditarik saat Offer disentuh.',
          cancelBiasMultiplier: 0.2,
          bidLevels: [
            { price: 3985, visibleLots: 16400, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 3980, visibleLots: 19200, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 3975, visibleLots: 17800, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 3970, visibleLots: 21400, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 3965, visibleLots: 18600, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 3990, visibleLots: 14200 },
            { price: 3995, visibleLots: 16800 },
            { price: 4000, visibleLots: 22400 },
            { price: 4005, visibleLots: 15900 },
            { price: 4010, visibleLots: 13200 },
          ],
        },
      },
      {
        id: 'ob4-s2',
        stepOrder: 2,
        stageTag: 'Breakout Terkonfirmasi',
        shortLabel: 'Tembus Volume 2,4×',
        title: 'Lonjakan Volume Nyata Mendorong Harga Menembus Rp4.000–Rp4.050',
        highlightStartBar: 5,
        highlightEndBar: 7,
        whyItHappens:
          'Permintaan agresif institusional melampaui seluruh Offer Rp4.000. Kenaikan didukung arus kas masuk nyata sehingga tidak meninggalkan jurang likuiditas di belakang harga.',
        microstructureSignal: 'Volume lebih dari 2× rata-rata dan CVD searah mencetak puncak baru di +134.',
        behavioralTrap: 'Anchoring “Sudah Mahal”: menolak membeli hanya karena tidak sempat masuk di Rp3.960.',
        visualCue: 'Bar 5–7 menembus garis Rp4.000 dengan batang volume tertinggi dan CVD curam ke atas.',
        linkedTheoryId: 'theory-0831',
        orderbookSnapshot: {
          note: 'Breakout valid: antrean Bid baru segera mengisi level Rp4.000–Rp4.040 untuk menjaga lantai harga.',
          cancelBiasMultiplier: 0.15,
          bidLevels: [
            { price: 4045, visibleLots: 15800, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 4040, visibleLots: 21200, isSpoofCandidate: false, spoofWeight: 0.1 },
            { price: 4035, visibleLots: 19600, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4030, visibleLots: 24400, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4020, visibleLots: 26800, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 4050, visibleLots: 12400 },
            { price: 4055, visibleLots: 13800 },
            { price: 4060, visibleLots: 14900 },
            { price: 4065, visibleLots: 16200 },
            { price: 4070, visibleLots: 17500 },
          ],
        },
      },
      {
        id: 'ob4-s3',
        stepOrder: 3,
        stageTag: 'Retest Sehat',
        shortLabel: 'Koreksi Dangkal Volume Tipis',
        title: 'Pullback ke Rp4.025 Bertahan Tanpa Tekanan Jual Besar',
        highlightStartBar: 8,
        highlightEndBar: 9,
        whyItHappens:
          'Aksi ambil untung jangka pendek berlangsung singkat dengan volume kecil. Pembeli baru segera menampung di atas Rp4.000—bukti bahwa bekas resistance telah berubah menjadi support.',
        microstructureSignal: 'Volume turun hampir separuh saat koreksi, sementara CVD bertahan tinggi di atas +125.',
        behavioralTrap: 'Premature Exit: menjual terlalu cepat di retest sehat sehingga kehilangan kelanjutan tren.',
        visualCue: 'Bar 8–9 turun tipis ke Rp4.025 dengan batang volume pendek dan CVD tetap tinggi.',
        linkedTheoryId: 'theory-0811',
        orderbookSnapshot: {
          note: 'Retest sehat: Offer tidak menumpuk di bawah Rp4.050 sementara Bid tetap kokoh di Rp4.000–Rp4.020.',
          cancelBiasMultiplier: 0.12,
          bidLevels: [
            { price: 4020, visibleLots: 22400, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4015, visibleLots: 25600, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4010, visibleLots: 28100, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4005, visibleLots: 30200, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4000, visibleLots: 34800, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 4025, visibleLots: 9200 },
            { price: 4030, visibleLots: 10800 },
            { price: 4035, visibleLots: 12100 },
            { price: 4040, visibleLots: 13600 },
            { price: 4045, visibleLots: 14900 },
          ],
        },
      },
      {
        id: 'ob4-s4',
        stepOrder: 4,
        stageTag: 'Realisasi',
        shortLabel: 'Kelanjutan Tren ke Rp4.160',
        title: 'Pembeli Bertahap Mengikuti Tren Tanpa Drama Likuiditas',
        highlightStartBar: 10,
        highlightEndBar: 16,
        whyItHappens:
          'Permintaan berlanjut sepanjang sisa sesi dan mendorong penutupan kuat di dekat titik tertinggi Rp4.160. Disiplin berbasis data membantu membedakan peluang nyata dari jebakan orderbook.',
        microstructureSignal: 'Volume konsisten sehat, spread ketat, dan CVD ditutup di puncak +248.',
        behavioralTrap: 'Over-Caution: tidak pernah berpartisipasi dalam tren kuat karena selalu menunggu harga turun jauh.',
        visualCue: 'Bar 10–16 naik teratur dari Rp4.040 ke Rp4.160 sejalan dengan CVD.',
        linkedTheoryId: 'theory-1481',
        orderbookSnapshot: {
          note: 'Penutupan kuat: keseimbangan buku order tetap sehat dan mencerminkan permintaan riil.',
          cancelBiasMultiplier: 0.1,
          bidLevels: [
            { price: 4155, visibleLots: 18400, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4150, visibleLots: 22100, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4145, visibleLots: 24800, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4140, visibleLots: 26200, isSpoofCandidate: false, spoofWeight: 0.08 },
            { price: 4135, visibleLots: 21900, isSpoofCandidate: false, spoofWeight: 0.08 },
          ],
          askLevels: [
            { price: 4160, visibleLots: 13200 },
            { price: 4165, visibleLots: 14600 },
            { price: 4170, visibleLots: 15800 },
            { price: 4175, visibleLots: 17100 },
            { price: 4180, visibleLots: 18400 },
          ],
        },
      },
    ],
    actions: [
      {
        id: 'ob4-act-a',
        code: 'A',
        label: 'Masuk Bertahap di Retest Rp4.020–Rp4.030 dengan Limit Order & Trailing Stop',
        executionStyle: 'Ikuti Arus Terkonfirmasi',
        stance: 'wait_retest_limit',
        outcome: 'optimal',
        baseGrossReturnPct: 3.6,
        spoofSensitivity: -0.6,
        cvdSensitivity: 1.4,
        baseSlippagePct: 0.12,
        isMarketOrder: false,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Breakout terkonfirmasi volume dan CVD rendah-spoof memberi rasio risiko/imbal hasil terbaik saat dieksekusi tenang di retest.',
        actionPlaybookRule: 'Saat volume nyata, CVD searah, dan spoof ratio rendah, manfaatkan retest sehat untuk ikut tren.',
        linkedTheoryId: 'theory-0871',
      },
      {
        id: 'ob4-act-b',
        code: 'B',
        label: 'Beli Porsi Awal 50% Saat Breakout Valid & Tambah 50% Setelah Retest Bertahan',
        executionStyle: 'Skala Dua Tahap',
        stance: 'staged_cvd_confirm',
        outcome: 'prudent',
        baseGrossReturnPct: 2.7,
        spoofSensitivity: -0.9,
        cvdSensitivity: 1.25,
        baseSlippagePct: 0.22,
        isMarketOrder: false,
        disciplineScore: 89,
        whyOutcomeOccurs:
          'Pembagian dua tahap mengamankan eksposur sejak awal tren sambil tetap memberi ruang evaluasi di fase pullback.',
        actionPlaybookRule: 'Skala posisi 50/50 mengurangi stres takut ketinggalan maupun takut beli di pucuk.',
        linkedTheoryId: 'theory-0291',
      },
      {
        id: 'ob4-act-c',
        code: 'C',
        label: 'Ragu Total dan Melewatkan Seluruh Kenaikan Karena Takut Semua Breakout Palsu',
        executionStyle: 'Terlalu Defensif',
        stance: 'passive_no_plan',
        outcome: 'risky',
        baseGrossReturnPct: 0.0,
        spoofSensitivity: 0.2,
        cvdSensitivity: -0.4,
        baseSlippagePct: 0.0,
        isMarketOrder: false,
        disciplineScore: 54,
        whyOutcomeOccurs:
          'Menolak semua sinyal secara pukul rata membuat Anda aman dari jebakan, tetapi juga kehilangan peluang valid yang terkonfirmasi data.',
        actionPlaybookRule: 'Gunakan daftar cek objektif (volume, CVD, spoof ratio), bukan rasa curiga emosional.',
        linkedTheoryId: 'theory-1481',
      },
      {
        id: 'ob4-act-d',
        code: 'D',
        label: 'Berlawanan Arah / Jual Cepat Semua Saham Inti di Rp4.010 Saat Akumulasi Baru Mulai',
        executionStyle: 'Melawan Arus Valid',
        stance: 'chase_market_order',
        outcome: 'trap',
        baseGrossReturnPct: -1.8,
        spoofSensitivity: 1.1,
        cvdSensitivity: -1.5,
        baseSlippagePct: 0.35,
        isMarketOrder: true,
        disciplineScore: 22,
        whyOutcomeOccurs:
          'Menutup posisi pemenang terlalu dini tepat ketika akumulasi institusional menembus resistance menghilangkan seluruh potensi kenaikan lanjutan.',
        actionPlaybookRule: 'Biarkan pemenang yang didukung arus riil tumbuh dengan trailing stop, jangan potong di awal breakout.',
        linkedTheoryId: 'theory-0831',
      },
    ],
  },
];

export function getOrderbookScenarioById(id: string): OrderbookScenario {
  return ORDERBOOK_SCENARIOS.find((s) => s.id === id) ?? ORDERBOOK_SCENARIOS[0];
}

export function computeOrderbookSimulation(
  scenario: OrderbookScenario,
  activeStepOrder: 1 | 2 | 3 | 4,
  selectedActionId: string | null,
  params: OrderbookParams
): OrderbookSimulationOutput {
  const safeSpoof = clamp(params.spoofCancelRatioPct, 0, 90);
  const safeCvdConfirm = clamp(params.volumeCvdConfirmPct, -100, 100);

  const activeStep =
    scenario.cascadeSteps.find((st) => st.stepOrder === activeStepOrder) ??
    scenario.cascadeSteps[0];

  // Authenticity score: lower spoof + positive CVD/volume confirmation raise validity
  const authenticityScore = Math.round(
    clamp(55 - safeSpoof * 0.65 + safeCvdConfirm * 0.42, 0, 100)
  );
  const whipsawRiskPct = Math.round(clamp(100 - authenticityScore * 0.9, 5, 95));

  const verdict: OrderbookVerdict =
    authenticityScore >= 62
      ? 'valid'
      : authenticityScore >= 36
        ? 'rawan_manipulasi'
        : 'jebakan_orderbook';

  // Compute simulated 5-level Bid/Offer ladder reactive to spoofCancelRatioPct & active step
  const cancelRatioUnit = safeSpoof / 100;
  const bidLadder: SimulatedOrderbookLevel[] = activeStep.orderbookSnapshot.bidLevels.map((lvl) => {
    const weight = lvl.spoofWeight ?? (lvl.isSpoofCandidate ? 0.8 : 0.12);
    const pulledFrac = clamp(
      cancelRatioUnit * weight * activeStep.orderbookSnapshot.cancelBiasMultiplier,
      0,
      0.95
    );
    const pulledLots = Math.round(lvl.visibleLots * pulledFrac);
    const realRemainingLots = Math.max(0, lvl.visibleLots - pulledLots);
    const pulledPct = Math.round(pulledFrac * 100);
    return {
      price: lvl.price,
      visibleLots: lvl.visibleLots,
      realRemainingLots,
      pulledLots,
      pulledPct,
      isSpoofWarning: Boolean(lvl.isSpoofCandidate && pulledPct >= 30),
    };
  });

  const askLadder: SimulatedOrderbookLevel[] = activeStep.orderbookSnapshot.askLevels.map((lvl) => {
    const weight = lvl.spoofWeight ?? 0.08;
    const pulledFrac = clamp(
      cancelRatioUnit * weight * 0.35 * activeStep.orderbookSnapshot.cancelBiasMultiplier,
      0,
      0.6
    );
    const pulledLots = Math.round(lvl.visibleLots * pulledFrac);
    const realRemainingLots = Math.max(0, lvl.visibleLots - pulledLots);
    const pulledPct = Math.round(pulledFrac * 100);
    return {
      price: lvl.price,
      visibleLots: lvl.visibleLots,
      realRemainingLots,
      pulledLots,
      pulledPct,
      isSpoofWarning: pulledPct >= 30,
    };
  });

  const bidVisibleTotalLots = bidLadder.reduce((acc, l) => acc + l.visibleLots, 0);
  const bidRealTotalLots = bidLadder.reduce((acc, l) => acc + l.realRemainingLots, 0);
  const askVisibleTotalLots = askLadder.reduce((acc, l) => acc + l.visibleLots, 0);
  const askRealTotalLots = askLadder.reduce((acc, l) => acc + l.realRemainingLots, 0);

  const apparentBidAskRatio = round2(bidVisibleTotalLots / Math.max(1, askVisibleTotalLots));
  const realBidAskRatio = round2(bidRealTotalLots / Math.max(1, askRealTotalLots));

  // Adjust bar volumes & CVD smoothly with the user's volumeCvdConfirmPct delta from default
  const cvdDelta = (safeCvdConfirm - scenario.defaultParams.volumeCvdConfirmPct) / 100; // -2..+2
  const spoofDelta = (safeSpoof - scenario.defaultParams.spoofCancelRatioPct) / 100; // -0.9..+0.9

  const simulatedBars: SimulatedOrderbookBar[] = scenario.bars.map((bar, idx) => {
    const progress = (idx + 1) / 16;
    const volScale = clamp(1 + cvdDelta * 0.45 * progress, 0.35, 2.2);
    const cvdShift = (cvdDelta * 95 - spoofDelta * 35) * progress;
    return {
      barIndex: bar.barIndex,
      timeLabel: bar.timeLabel,
      price: bar.price,
      volume: Math.max(8, Math.round(bar.baseVolume * volScale)),
      cvd: Math.round(bar.baseCvd + cvdShift),
    };
  });

  // Evaluate actions A-D dynamically against current slider values
  const evaluations: SimulatedOrderbookActionEval[] = scenario.actions.map((action) => {
    const slippagePct = round2(
      clamp(
        action.baseSlippagePct +
          (action.isMarketOrder ? safeSpoof * 0.008 : safeSpoof * 0.0015),
        0,
        2.5
      )
    );
    const grossAdjusted =
      action.baseGrossReturnPct +
      spoofDelta * action.spoofSensitivity * 2.2 +
      cvdDelta * action.cvdSensitivity * 2.0;
    const netReturnPct = round2(grossAdjusted - slippagePct);

    const effectiveOutcome: OrderbookActionOutcome =
      netReturnPct >= 1.8 && action.disciplineScore >= 80
        ? 'optimal'
        : netReturnPct >= -0.2 && action.disciplineScore >= 70
          ? 'prudent'
          : netReturnPct <= -2.0 || action.disciplineScore < 30
            ? 'trap'
            : 'risky';

    return {
      action,
      netReturnPct,
      slippagePct,
      effectiveOutcome,
      disciplineScore: action.disciplineScore,
    };
  });

  const optimalEvaluation =
    evaluations.find((e) => e.action.outcome === 'optimal') ?? evaluations[0];
  const trapEvaluation =
    evaluations.find((e) => e.action.outcome === 'trap') ?? evaluations[evaluations.length - 1];
  const selectedEvaluation =
    evaluations.find((e) => e.action.id === selectedActionId) ?? optimalEvaluation;

  const disciplineEdgePct = round2(
    Math.max(0, optimalEvaluation.netReturnPct - trapEvaluation.netReturnPct)
  );

  return {
    effectiveSpoofPct: safeSpoof,
    authenticityScore,
    whipsawRiskPct,
    verdict,
    bidVisibleTotalLots,
    bidRealTotalLots,
    askVisibleTotalLots,
    askRealTotalLots,
    apparentBidAskRatio,
    realBidAskRatio,
    bidLadder,
    askLadder,
    simulatedBars,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgePct,
  };
}

export function createDefaultOrderbookLabState(): OrderbookLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, OrderbookCaseProgress> = {};
  for (const s of ORDERBOOK_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      activeStepOrder: 1,
      visitedStepOrders: [1],
      selectedActionId: null,
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: ORDERBOOK_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadOrderbookLabState(): OrderbookLabLocalState {
  const fallback = createDefaultOrderbookLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(ORDERBOOK_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OrderbookLabLocalState>;
    const merged: Record<string, OrderbookCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of ORDERBOOK_SCENARIOS) {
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
          merged[s.id] = {
            scenarioId: s.id,
            activeStepOrder: validOrder,
            visitedStepOrders: validVisited.length > 0 ? validVisited : [1],
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              s.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            params: {
              spoofCancelRatioPct:
                typeof entry.params?.spoofCancelRatioPct === 'number'
                  ? clamp(entry.params.spoofCancelRatioPct, 0, 90)
                  : s.defaultParams.spoofCancelRatioPct,
              volumeCvdConfirmPct:
                typeof entry.params?.volumeCvdConfirmPct === 'number'
                  ? clamp(entry.params.volumeCvdConfirmPct, -100, 100)
                  : s.defaultParams.volumeCvdConfirmPct,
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
      ORDERBOOK_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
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

export function saveOrderbookLabState(state: OrderbookLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ORDERBOOK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function setOrderbookCausalStep(
  state: OrderbookLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): OrderbookLabLocalState {
  const s = getOrderbookScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOrderbookLabState().scenarios[s.id];
  const visited = existing.visitedStepOrders.includes(stepOrder)
    ? existing.visitedStepOrders
    : ([...existing.visitedStepOrders, stepOrder].sort() as Array<1 | 2 | 3 | 4>);
  const now = new Date().toISOString();
  const next: OrderbookLabLocalState = {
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
  saveOrderbookLabState(next);
  return next;
}

export function recordOrderbookActionChoice(
  state: OrderbookLabLocalState,
  scenarioId: string,
  actionId: string
): OrderbookLabLocalState {
  const s = getOrderbookScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOrderbookLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OrderbookLabLocalState = {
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
  saveOrderbookLabState(next);
  return next;
}

export function updateOrderbookParams(
  state: OrderbookLabLocalState,
  scenarioId: string,
  patch: Partial<OrderbookParams>
): OrderbookLabLocalState {
  const s = getOrderbookScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOrderbookLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OrderbookLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          spoofCancelRatioPct: clamp(
            patch.spoofCancelRatioPct ?? existing.params.spoofCancelRatioPct,
            0,
            90
          ),
          volumeCvdConfirmPct: clamp(
            patch.volumeCvdConfirmPct ?? existing.params.volumeCvdConfirmPct,
            -100,
            100
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveOrderbookLabState(next);
  return next;
}

export function updateOrderbookReflection(
  state: OrderbookLabLocalState,
  scenarioId: string,
  note: string
): OrderbookLabLocalState {
  const s = getOrderbookScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOrderbookLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OrderbookLabLocalState = {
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
  saveOrderbookLabState(next);
  return next;
}

export function resetOrderbookScenario(
  state: OrderbookLabLocalState,
  scenarioId: string
): OrderbookLabLocalState {
  const s = getOrderbookScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: OrderbookLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        scenarioId: s.id,
        activeStepOrder: 1,
        visitedStepOrders: [1],
        selectedActionId: null,
        params: { ...s.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveOrderbookLabState(next);
  return next;
}
