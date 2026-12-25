export type CrossLiquidityOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type CrossLiquidityVerdict =
  | 'likuiditas_dalam_aman'
  | 'tembok_iceberg_terdeteksi'
  | 'vakum_likuiditas_rawan_slippage';

export interface CrossLiquidityParams {
  /** Block order size attempting to cross/penetrate the book (5,000 .. 80,000 lots) */
  blockSizeLots: number;
  /** Multiplier for hidden iceberg / reserve wall depth relative to displayed depth (0.5 .. 5.0) */
  hiddenWallRatio: number;
}

export interface OrderbookDepthLevel {
  level: 1 | 2 | 3 | 4 | 5;
  side: 'bid' | 'offer';
  price: number;
  visibleLots: number;
  hiddenLots: number;
  totalLots: number;
  isPenetrated: boolean;
  isHiddenWallAnchor: boolean;
}

export interface CrossLiquidityPeriodData {
  periodIndex: number;
  label: string;
  midPrice: number;
  /** Displayed top-5 bid depth (base lots) */
  baseVisibleBidLots: number;
  /** Displayed top-5 offer depth (base lots) */
  baseVisibleOfferLots: number;
  /** Relative hidden wall intensity on offer side (0..100) */
  hiddenOfferIntensity: number;
  /** Relative hidden wall intensity on bid side (0..100) */
  hiddenBidIntensity: number;
  /** Actual block print volume crossing during this period (lots) */
  blockCrossLots: number;
  /** Which side dominates the hidden wall in this period */
  dominantSide: 'offer' | 'bid' | 'balanced';
  tapeNote: string;
  eventTag?: string;
}

export interface CrossLiquidityCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number;
  highlightEndIdx: number;
  whyItHappens: string;
  depthDynamics: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface CrossLiquidityCheckpointOption {
  id: string;
  label: string;
  actionText: string;
  outcome: CrossLiquidityOutcome;
  baseReturnPct: number;
  blockMult: number;
  hiddenMult: number;
  disciplineScore: number;
  diagnosis: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface CrossLiquidityCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number;
  headline: string;
  orderbookNotice: string;
  options: CrossLiquidityCheckpointOption[];
}

export interface CrossLiquidityScenario {
  id: string;
  shortTitle: string;
  title: string;
  categoryTag: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  marketContext: string;
  tickSize: number;
  targetSide: 'buy' | 'sell';
  whySummary: string;
  hiddenVsVisibleSummary: string;
  actionSummary: string;
  defaultParams: CrossLiquidityParams;
  relatedTheoryIds: string[];
  causalSteps: CrossLiquidityCausalStep[];
  timeline: CrossLiquidityPeriodData[];
  checkpoints: CrossLiquidityCheckpoint[];
}

export interface SimulatedCrossPoint extends CrossLiquidityPeriodData {
  visibleTotalLots: number;
  hiddenOfferLots: number;
  hiddenBidLots: number;
  hiddenTotalLots: number;
  hiddenSharePct: number;
  slippageBps: number;
  penetrationTicks: number;
  effectiveImpactPct: number;
}

export interface EvaluatedCrossDecision {
  checkpoint: CrossLiquidityCheckpoint;
  selectedOption: CrossLiquidityCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface CrossLiquidityRunSummary {
  verdict: CrossLiquidityVerdict;
  currentPrice: number;
  currentVisibleBidLots: number;
  currentVisibleOfferLots: number;
  currentHiddenBidLots: number;
  currentHiddenOfferLots: number;
  currentHiddenSharePct: number;
  currentSlippageBps: number;
  currentPenetrationTicks: number;
  currentVisibleFillPct: number;
  currentHiddenFillPct: number;
  currentUnfilledPct: number;
  depthLadder: OrderbookDepthLevel[];
  kyleLambdaScore: number;
  riskScore: number;
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedCrossPoint[];
  checkpointEvals: EvaluatedCrossDecision[];
}

export interface CrossLiquidityCaseProgress {
  scenarioId: string;
  playheadIndex: number;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: CrossLiquidityParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface CrossLiquidityLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, CrossLiquidityCaseProgress>;
  updatedAtIso: string;
}

export const CROSS_LIQUIDITY_STORAGE_KEY =
  'wealthrio.theory-hub.cross-liquidity-lab.v1';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const CROSS_LIQUIDITY_SCENARIOS: CrossLiquidityScenario[] = [
  {
    id: 'xlq-iceberg-offer-wall',
    shortTitle: 'Tembok Iceberg di Offer',
    title: 'Penetrasi Order Blok terhadap Tembok Offer Tersembunyi (Iceberg)',
    categoryTag: 'Hidden Walls & Iceberg',
    difficulty: 'Pemula',
    marketContext: 'Saham Big-Cap Likuid · Area Resistensi',
    tickSize: 25,
    targetSide: 'buy',
    whySummary:
      'Di layar orderbook, antrean offer terlihat tipis seakan breakout mudah ditembus. Padahal penjual institusi memecah ratusan ribu lot lewat order iceberg yang otomatis mengisi ulang di harga sama begitu terhajar, menyerap seluruh momentum beli.',
    hiddenVsVisibleSummary:
      'Depth terlihat hanya 10%–20% dari pasokan asli; setiap sapuan beli ditelan ulang oleh tembok tersembunyi hingga pembeli kehabisan tenaga.',
    actionSummary:
      'Amati gejala "banyak HAKA tapi harga tidak naik tick"; pecah order dengan limit/TWAP atau tunggu tembok offer benar-benar habis sebelum masuk penuh.',
    defaultParams: {
      blockSizeLots: 30000,
      hiddenWallRatio: 2.5,
    },
    relatedTheoryIds: ['theory-0881', 'theory-0831', 'theory-1411', 'theory-1451'],
    causalSteps: [
      {
        id: 'ice-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Tipis',
        shortLabel: 'Offer Layar Tampak Mudah Tembus',
        title: 'Mengapa Pembeli Ritel Mengira Resistensi Akan Jebol',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Penjual besar sengaja hanya menampilkan porsi kecil (display size) di offer terbaik agar tidak menakuti pembeli dan menghindari harga jatuh lebih dulu.',
        depthDynamics:
          'Antrean terlihat tipis di level offer 1–2, sedangkan cadangan tersembunyi jauh lebih tebal di balik level resistensi.',
        behavioralTrap:
          'Overconfidence membaca layar: mengira angka offer kecil berarti tidak ada penjual besar.',
        visualCue: 'Depth terlihat rendah, tetapi mulai muncul blok kecil berulang tanpa kenaikan harga.',
        linkedTheoryId: 'theory-0881',
      },
      {
        id: 'ice-s2',
        stepOrder: 2,
        stageTag: 'Absorpsi',
        shortLabel: 'HAKA Besar Ditelan di Harga Sama',
        title: 'Order Iceberg Mengisi Ulang Tiap Kali Dihajar',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Saat order blok atau gerombolan ritel menyapu offer, sistem otomatis melepaskan potongan iceberg berikutnya tepat di tick yang sama.',
        depthDynamics:
          'Rasio likuiditas tersembunyi melonjak di atas 60% dari total depth; slippage naik tipis meski volume transaksi meledak.',
        behavioralTrap:
          'Herding: ikut menekan market buy berturut-turut hanya karena melihat pita transaksi berjalan hijau cepat.',
        visualCue: 'Batang blok penetrasi membesar, namun garis harga mendatar keras membentur satu atap.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'ice-s3',
        stepOrder: 3,
        stageTag: 'Kelelahan',
        shortLabel: 'Pembeli Habis, Spread Melebar',
        title: 'Ketika Permintaan Beli Menyerah di Depan Tembok',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Begitu agresivitas pembeli mengering, tembok offer mulai turun satu tick demi satu tick untuk menghabiskan sisa pasokan.',
        depthDynamics:
          'Bid tipis di bawah langsung tersapu turun karena pembeli breakout ramai melakukan cut loss serempak.',
        behavioralTrap:
          'Confirmation bias: menolak percaya resistensi gagal meski volume beli raksasa tidak mampu mengangkat harga.',
        visualCue: 'Harga mulai tergelincir turun tepat setelah puncak batang volume absorpsi.',
        linkedTheoryId: 'theory-0481',
      },
      {
        id: 'ice-s4',
        stepOrder: 4,
        stageTag: 'Reset',
        shortLabel: 'Uji Ulang Setelah Iceberg Kosong',
        title: 'Tanda Tembok Sudah Selesai Melakukan Distribusi',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Setelah target jual institusi tercapai, pengisian ulang otomatis berhenti dan orderbook kembali mencerminkan pasokan asli.',
        depthDynamics:
          'Porsi likuiditas tersembunyi menyusut normal di bawah 30% sehingga penetrasi blok berikutnya bergerak jauh lebih mulus.',
        behavioralTrap:
          'Trauma terhadap level tersebut sehingga melewatkan breakout asli ketika penjual besar akhirnya benar-benar pergi.',
        visualCue: 'Rasio hidden wall melandai turun dan harga mulai menemukan keseimbangan baru.',
        linkedTheoryId: 'theory-1411',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'M1', midPrice: 4100, baseVisibleBidLots: 18000, baseVisibleOfferLots: 12000, hiddenOfferIntensity: 18, hiddenBidIntensity: 12, blockCrossLots: 4000, dominantSide: 'balanced', tapeNote: 'Orderbook awal relatif seimbang' },
      { periodIndex: 1, label: 'M2', midPrice: 4125, baseVisibleBidLots: 21000, baseVisibleOfferLots: 10500, hiddenOfferIntensity: 28, hiddenBidIntensity: 14, blockCrossLots: 7500, dominantSide: 'balanced', tapeNote: 'Minat beli mendekati resistensi' },
      { periodIndex: 2, label: 'M3', midPrice: 4150, baseVisibleBidLots: 23000, baseVisibleOfferLots: 9000, hiddenOfferIntensity: 45, hiddenBidIntensity: 15, blockCrossLots: 12000, dominantSide: 'offer', tapeNote: 'Offer layar menipis · iceberg dipasang', eventTag: 'Pasang Iceberg' },
      { periodIndex: 3, label: 'M4', midPrice: 4175, baseVisibleBidLots: 25000, baseVisibleOfferLots: 8200, hiddenOfferIntensity: 62, hiddenBidIntensity: 14, blockCrossLots: 19000, dominantSide: 'offer', tapeNote: 'Mulai isi ulang di Rp4.200' },
      { periodIndex: 4, label: 'M5', midPrice: 4175, baseVisibleBidLots: 24000, baseVisibleOfferLots: 7800, hiddenOfferIntensity: 84, hiddenBidIntensity: 12, blockCrossLots: 32000, dominantSide: 'offer', tapeNote: 'HAKA 32 rb lot tertahan di Rp4.200!', eventTag: 'Absorpsi #1' },
      { periodIndex: 5, label: 'M6', midPrice: 4175, baseVisibleBidLots: 22500, baseVisibleOfferLots: 7500, hiddenOfferIntensity: 94, hiddenBidIntensity: 11, blockCrossLots: 41000, dominantSide: 'offer', tapeNote: 'Tembok iceberg puncak terus refill!' },
      { periodIndex: 6, label: 'M7', midPrice: 4150, baseVisibleBidLots: 19000, baseVisibleOfferLots: 11500, hiddenOfferIntensity: 88, hiddenBidIntensity: 12, blockCrossLots: 28000, dominantSide: 'offer', tapeNote: 'Penjual mulai turunkan offer 1 tick', eventTag: 'Gagal Tembus' },
      { periodIndex: 7, label: 'M8', midPrice: 4125, baseVisibleBidLots: 15500, baseVisibleOfferLots: 14000, hiddenOfferIntensity: 74, hiddenBidIntensity: 14, blockCrossLots: 24000, dominantSide: 'offer', tapeNote: 'Bid breakout mulai goyah' },
      { periodIndex: 8, label: 'M9', midPrice: 4075, baseVisibleBidLots: 12500, baseVisibleOfferLots: 16500, hiddenOfferIntensity: 56, hiddenBidIntensity: 18, blockCrossLots: 21000, dominantSide: 'offer', tapeNote: 'Cut loss ritel menyapu bid tipis' },
      { periodIndex: 9, label: 'M10', midPrice: 4025, baseVisibleBidLots: 13000, baseVisibleOfferLots: 15500, hiddenOfferIntensity: 40, hiddenBidIntensity: 24, blockCrossLots: 16000, dominantSide: 'offer', tapeNote: 'Tekanan iceberg mulai berkurang', eventTag: 'Lelah Jual' },
      { periodIndex: 10, label: 'M11', midPrice: 4000, baseVisibleBidLots: 15500, baseVisibleOfferLots: 14000, hiddenOfferIntensity: 28, hiddenBidIntensity: 32, blockCrossLots: 11000, dominantSide: 'balanced', tapeNote: 'Bid pasif kembali terisi' },
      { periodIndex: 11, label: 'M12', midPrice: 4025, baseVisibleBidLots: 17500, baseVisibleOfferLots: 13000, hiddenOfferIntensity: 22, hiddenBidIntensity: 34, blockCrossLots: 8500, dominantSide: 'balanced', tapeNote: 'Spread bid-offer kembali rapat' },
      { periodIndex: 12, label: 'M13', midPrice: 4050, baseVisibleBidLots: 19500, baseVisibleOfferLots: 12500, hiddenOfferIntensity: 18, hiddenBidIntensity: 30, blockCrossLots: 7000, dominantSide: 'balanced', tapeNote: 'Tembok selesai distribusi', eventTag: 'Reset Depth' },
      { periodIndex: 13, label: 'M14', midPrice: 4075, baseVisibleBidLots: 20500, baseVisibleOfferLots: 12000, hiddenOfferIntensity: 15, hiddenBidIntensity: 26, blockCrossLots: 6500, dominantSide: 'balanced', tapeNote: 'Likuiditas normal kembali' },
      { periodIndex: 14, label: 'M15', midPrice: 4125, baseVisibleBidLots: 21500, baseVisibleOfferLots: 11500, hiddenOfferIntensity: 16, hiddenBidIntensity: 24, blockCrossLots: 9000, dominantSide: 'balanced', tapeNote: 'Uji ulang organik tanpa refill' },
      { periodIndex: 15, label: 'M16', midPrice: 4175, baseVisibleBidLots: 23000, baseVisibleOfferLots: 11000, hiddenOfferIntensity: 14, hiddenBidIntensity: 22, blockCrossLots: 11500, dominantSide: 'balanced', tapeNote: 'Resistensi terbuka bersih' },
    ],
    checkpoints: [
      {
        id: 'ice-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Offer Rp4.200 terlihat cuma 7.800 lot, tetapi 32.000 lot sudah dihajar & harga tetap diam!',
        orderbookNotice: 'Pola klasik pengisian ulang otomatis (iceberg offer) sedang aktif di pucuk antrean.',
        options: [
          {
            id: 'ice-k1-a',
            label: 'A',
            actionText: 'Tahan diri dari market buy; tunggu hingga Rp4.200 benar-benar bersih & ditutup di atasnya',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            blockMult: 0.00004,
            hiddenMult: 0.55,
            disciplineScore: 97,
            diagnosis: 'Presisi tinggi: menolak jadi likuiditas gratis bagi penjual iceberg di harga atap.',
            playbookRule: 'Jika volume HAKA berlipat kali offer terlihat namun harga tidak naik tick, anggap ada iceberg aktif.',
            linkedTheoryId: 'theory-0881',
          },
          {
            id: 'ice-k1-b',
            label: 'B',
            actionText: 'Pasang bid pasif (limit order) di bawah harga rata-rata dan pecah pesanan dengan metode TWAP',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            blockMult: 0.00002,
            hiddenMult: 0.35,
            disciplineScore: 88,
            diagnosis: 'Disiplin eksekusi: menghemat slippage sekaligus tidak mengejar harga di depan tembok jual.',
            playbookRule: 'Gunakan limit order atau TWAP saat menduga ada likuiditas tersembunyi berlawanan arah.',
            linkedTheoryId: 'theory-1411',
          },
          {
            id: 'ice-k1-c',
            label: 'C',
            actionText: 'Masuk setengah porsi sekarang dengan market buy agar tidak ketinggalan jika tembus',
            outcome: 'risky',
            baseReturnPct: -1.9,
            blockMult: -0.00003,
            hiddenMult: -0.4,
            disciplineScore: 36,
            diagnosis: 'Bias FOMO: tetap membayar harga termahal tepat ke dalam tangan penjual besar.',
            playbookRule: 'Jangan membeli separuh di area absorpsi hanya demi rasa tenang FOMO.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'ice-k1-d',
            label: 'D',
            actionText: 'Hajar kanan (sweep) seluruh sisa 30.000 lot sekaligus untuk memaksa breakout',
            outcome: 'trap',
            baseReturnPct: -4.8,
            blockMult: -0.00006,
            hiddenMult: -0.85,
            disciplineScore: 10,
            diagnosis: 'Kesalahan mahal: order Anda justru memperkaya penjual iceberg dan langsung berbalik rugi.',
            playbookRule: 'Jangan pernah mencoba "mengalahkan" tembok institusi memakai market sweep.',
            linkedTheoryId: 'theory-0831',
          },
        ],
      },
      {
        id: 'ice-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'Penjual iceberg mulai menurunkan offer 1 tick ke Rp4.175 & bid mulai menipis!',
        orderbookNotice: 'Rasio hidden wall masih sangat tinggi sementara antrean pembeli mulai mundur.',
        options: [
          {
            id: 'ice-k2-a',
            label: 'A',
            actionText: 'Hindari tangkap jatuh & pangkas posisi spekulasi breakout yang gagal menembus resistensi',
            outcome: 'optimal',
            baseReturnPct: 3.6,
            blockMult: 0.00003,
            hiddenMult: 0.45,
            disciplineScore: 95,
            diagnosis: 'Cepat dan objektif: kegagalan tembok iceberg biasanya diikuti sapuan turun ke bid tipis.',
            playbookRule: 'Saat offer besar mulai menurunkan harga pasca-absorpsi, segera amankan modal.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ice-k2-b',
            label: 'B',
            actionText: 'Turunkan antrean beli ke area support bawah Rp4.000–Rp4.025 sambil pantau rasio hidden wall',
            outcome: 'prudent',
            baseReturnPct: 2.6,
            blockMult: 0.00002,
            hiddenMult: 0.3,
            disciplineScore: 87,
            diagnosis: 'Rapi: menggeser harga masuk ke zona dengan rasio risiko-imbal hasil jauh lebih sehat.',
            playbookRule: 'Sesuaikan harga limit mengikuti perubahan struktur depth orderbook.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'ice-k2-c',
            label: 'C',
            actionText: 'Averaging down tipis setiap turun 1 tick karena merasa harga tadi sudah "diborong bandar"',
            outcome: 'risky',
            baseReturnPct: -2.2,
            blockMult: -0.00003,
            hiddenMult: -0.45,
            disciplineScore: 32,
            diagnosis: 'Salah baca pita: transaksi besar di resistensi tadi adalah distribusi, bukan akumulasi.',
            playbookRule: 'Volume besar tanpa kenaikan harga di resistensi lebih sering menandakan pasokan keluar.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'ice-k2-d',
            label: 'D',
            actionText: 'Menambah posisi besar dengan margin tepat saat harga jebol ke bawah Rp4.150',
            outcome: 'trap',
            baseReturnPct: -4.9,
            blockMult: -0.00005,
            hiddenMult: -0.8,
            disciplineScore: 8,
            diagnosis: 'Berbahaya: melawan arus distribusi institusi sekaligus menambah beban risiko leverage.',
            playbookRule: 'Dilarang menambah ukuran saat tesis breakout sudah dibatalkan orderbook.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'ice-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Order iceberg selesai di Rp4.050 · hidden share turun di bawah 25% dan spread kembali rapat',
        orderbookNotice: 'Orderbook kembali normal tanpa pengisian ulang tersembunyi yang agresif.',
        options: [
          {
            id: 'ice-k3-a',
            label: 'A',
            actionText: 'Baru eksekusi akumulasi bertahap (sliced limit / VWAP) karena depth sudah kembali jujur',
            outcome: 'optimal',
            baseReturnPct: 3.8,
            blockMult: 0.00003,
            hiddenMult: 0.35,
            disciplineScore: 96,
            diagnosis: 'Sangat profesional: menunggu likuiditas kembali transparan memberi harga masuk yang bersih.',
            playbookRule: 'Eksekusi terbaik terjadi saat rasio likuiditas tersembunyi sudah mereda dan spread rapat.',
            linkedTheoryId: 'theory-1421',
          },
          {
            id: 'ice-k3-b',
            label: 'B',
            actionText: 'Uji penetrasi porsi kecil (25%) dulu untuk memastikan tidak ada tembok sisa',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            blockMult: 0.00002,
            hiddenMult: 0.25,
            disciplineScore: 88,
            diagnosis: 'Sangat terukur: teknik "probe order" melindungi Anda dari biaya dampak pasar besar.',
            playbookRule: 'Gunakan order uji kecil sebelum mengirim blok utama pada saham yang baru selesai distribusi.',
            linkedTheoryId: 'theory-1401',
          },
          {
            id: 'ice-k3-c',
            label: 'C',
            actionText: 'Tetap takut masuk sampai harga tembus Rp4.200 jauh di atas puncak sebelumnya',
            outcome: 'risky',
            baseReturnPct: -1.5,
            blockMult: -0.00002,
            hiddenMult: -0.25,
            disciplineScore: 38,
            diagnosis: 'Bias kehati-hatian berlebih: kehilangan area beli terbaik setelah penjual besar resmi keluar.',
            playbookRule: 'Evaluasi ulang orderbook saat fakta pasokan sudah berubah.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'ice-k3-d',
            label: 'D',
            actionText: 'Kirim order market buy tunggal 50.000 lot sekaligus meski depth terlihat pas-pasan',
            outcome: 'trap',
            baseReturnPct: -4.1,
            blockMult: -0.00006,
            hiddenMult: -0.45,
            disciplineScore: 14,
            diagnosis: 'Slippage tak perlu: ukuran blok besar dalam satu klik menyapu beberapa tick sekaligus.',
            playbookRule: 'Selalu bandingkan ukuran order terhadap depth level 1–5 sebelum menekan market order.',
            linkedTheoryId: 'theory-0801',
          },
        ],
      },
    ],
  },
  {
    id: 'xlq-block-sweep-impact',
    shortTitle: 'Penetrasi Blok & Slippage',
    title: 'Dampak Pasar (Kyle Lambda) saat Order Blok Menyapu Orderbook Tipis',
    categoryTag: 'Market Impact & Slippage',
    difficulty: 'Menengah',
    marketContext: 'Saham Lapis Dua · Rotasi Blok Institusi',
    tickSize: 10,
    targetSide: 'buy',
    whySummary:
      'Ketika order blok besar harus dieksekusi terburu-buru di pasar reguler yang tipis, transaksi menyapu 3–5 level harga sekaligus. Ini menciptakan lonjakan harga sementara (overshoot) yang segera mengempis kembali begitu dampak eksekusi berlalu.',
    hiddenVsVisibleSummary:
      'Ketika hidden liquidity minim, seluruh beban ukuran order menabrak langsung depth tipis — memicu slippage ratusan basis poin (Almgren-Chriss & Kyle Lambda).',
    actionSummary:
      'Gunakan algoritma pemecah order (TWAP/VWAP/POV) untuk menjaga participation rate rendah dan hindari mengejar lonjakan harga yang hanya disebabkan satu sapuan blok.',
    defaultParams: {
      blockSizeLots: 45000,
      hiddenWallRatio: 1.0,
    },
    relatedTheoryIds: ['theory-0801', 'theory-1401', 'theory-1431', 'theory-1441'],
    causalSteps: [
      {
        id: 'swp-s1',
        stepOrder: 1,
        stageTag: 'Depth Tipis',
        shortLabel: 'Order Besar vs Antrean Kecil',
        title: 'Ketimpangan Ukuran Blok Melampaui Kedalaman 5 Level',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Dana institusi yang terlambat masuk ingin membeli segera, padahal total offer level 1–5 jauh lebih kecil dari ukuran bloknya.',
        depthDynamics:
          'Koefisien dampak harga (Kyle Lambda) tinggi karena sedikit volume saja mampu menggerakkan harga banyak tick.',
        behavioralTrap:
          'Trader mengira ukuran order kecil-besar sama saja dan mengabaikan biaya slippage tersembunyi.',
        visualCue: 'Depth terlihat rendah dengan batang blok mulai meningkat mendekati total antrean layar.',
        linkedTheoryId: 'theory-0801',
      },
      {
        id: 'swp-s2',
        stepOrder: 2,
        stageTag: 'Sapuan',
        shortLabel: 'Sweep 4–5 Tick Sekaligus',
        title: 'Lonjakan Harga Vertikal Akibat Implementation Shortfall',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Eksekusi market sweep memakan seluruh offer level 1 hingga 5 dalam hitungan detik, memicu slippage ekstrem dan spike grafik.',
        depthDynamics:
          'Harga eksekusi rata-rata jauh lebih mahal dibanding mid-price sebelum order dikirim (temporary impact).',
        behavioralTrap:
          'Ritel mengira spike vertikal adalah berita besar rahasia sehingga ikut mengejar tepat di pucuk overshoot.',
        visualCue: 'Batang penetrasi blok melonjak tinggi dan harga melompat tajam meninggalkan nilai wajar.',
        linkedTheoryId: 'theory-1431',
      },
      {
        id: 'swp-s3',
        stepOrder: 3,
        stageTag: 'Reversi',
        shortLabel: 'Kempes Cepat Saat Arus Berhenti',
        title: 'Dampak Sementara (Temporary Impact) Menghilang',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Setelah blok selesai terisi, pembuat pasar dan penjual mengisi ulang offer sehingga harga melandai kembali ke ekuilibrium.',
        depthDynamics:
          'Bagian terbesar lonjakan tadi ternyata murni biaya likuiditas, bukan kenaikan nilai intrinsik.',
        behavioralTrap:
          'Terjebak di puncak lonjakan lalu panik jual ketika harga hanya kembali ke level sebelum sapuan.',
        visualCue: 'Garis harga turun melengkung kembali ke dekat area awal sementara volume blok mengecil.',
        linkedTheoryId: 'theory-1401',
      },
      {
        id: 'swp-s4',
        stepOrder: 4,
        stageTag: 'Disiplin',
        shortLabel: 'Eksekusi Halus via POV / VWAP',
        title: 'Menekan Biaya Slippage dengan Pemecahan Order Adaptif',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Dengan membatasi partisipasi order 10%–15% dari volume menit berjalan, blok besar terserap tanpa mengacaukan harga pasar.',
        depthDynamics:
          'Slippage turun drastis ke puluhan basis poin dibanding ratusan basis poin saat market sweep.',
        behavioralTrap:
          'Tidak sabar menunggu eksekusi penuh lalu membatalkan jadwal POV demi klik market buy impulsif.',
        visualCue: 'Pergerakan harga naik landai dan sehat seiring blok tersebar rata di banyak periode.',
        linkedTheoryId: 'theory-1441',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'M1', midPrice: 1450, baseVisibleBidLots: 9500, baseVisibleOfferLots: 8800, hiddenOfferIntensity: 10, hiddenBidIntensity: 10, blockCrossLots: 3000, dominantSide: 'balanced', tapeNote: 'Likuiditas tipis normal' },
      { periodIndex: 1, label: 'M2', midPrice: 1460, baseVisibleBidLots: 9800, baseVisibleOfferLots: 8200, hiddenOfferIntensity: 12, hiddenBidIntensity: 11, blockCrossLots: 6500, dominantSide: 'balanced', tapeNote: 'Order beli mulai muncul' },
      { periodIndex: 2, label: 'M3', midPrice: 1470, baseVisibleBidLots: 10200, baseVisibleOfferLots: 7800, hiddenOfferIntensity: 14, hiddenBidIntensity: 12, blockCrossLots: 12000, dominantSide: 'balanced', tapeNote: 'Size order melebihi top-2 offer' },
      { periodIndex: 3, label: 'M4', midPrice: 1490, baseVisibleBidLots: 11000, baseVisibleOfferLots: 6800, hiddenOfferIntensity: 15, hiddenBidIntensity: 10, blockCrossLots: 26000, dominantSide: 'offer', tapeNote: 'Sapuan blok awal 2 tick!', eventTag: 'Awal Sweep' },
      { periodIndex: 4, label: 'M5', midPrice: 1540, baseVisibleBidLots: 10500, baseVisibleOfferLots: 5400, hiddenOfferIntensity: 12, hiddenBidIntensity: 8, blockCrossLots: 48000, dominantSide: 'offer', tapeNote: 'Market sweep 5 tick! Slippage tinggi', eventTag: 'Overshoot' },
      { periodIndex: 5, label: 'M6', midPrice: 1580, baseVisibleBidLots: 9200, baseVisibleOfferLots: 6200, hiddenOfferIntensity: 16, hiddenBidIntensity: 8, blockCrossLots: 44000, dominantSide: 'offer', tapeNote: 'Ritel ikut mengejar di pucuk!' },
      { periodIndex: 6, label: 'M7', midPrice: 1560, baseVisibleBidLots: 8400, baseVisibleOfferLots: 9800, hiddenOfferIntensity: 20, hiddenBidIntensity: 10, blockCrossLots: 22000, dominantSide: 'offer', tapeNote: 'Arus blok utama selesai' },
      { periodIndex: 7, label: 'M8', midPrice: 1520, baseVisibleBidLots: 8800, baseVisibleOfferLots: 11200, hiddenOfferIntensity: 18, hiddenBidIntensity: 12, blockCrossLots: 14000, dominantSide: 'balanced', tapeNote: 'Offer terisi ulang · harga kempes', eventTag: 'Reversi' },
      { periodIndex: 8, label: 'M9', midPrice: 1490, baseVisibleBidLots: 9400, baseVisibleOfferLots: 10500, hiddenOfferIntensity: 15, hiddenBidIntensity: 14, blockCrossLots: 10000, dominantSide: 'balanced', tapeNote: 'Pengejar FOMO terjebak di atas' },
      { periodIndex: 9, label: 'M10', midPrice: 1470, baseVisibleBidLots: 10200, baseVisibleOfferLots: 9800, hiddenOfferIntensity: 14, hiddenBidIntensity: 16, blockCrossLots: 7500, dominantSide: 'balanced', tapeNote: 'Kembali mendekati mid-price awal' },
      { periodIndex: 10, label: 'M11', midPrice: 1470, baseVisibleBidLots: 11400, baseVisibleOfferLots: 9500, hiddenOfferIntensity: 12, hiddenBidIntensity: 18, blockCrossLots: 6500, dominantSide: 'balanced', tapeNote: 'Strategi POV 12% mulai aktif', eventTag: 'POV Aktif' },
      { periodIndex: 11, label: 'M12', midPrice: 1480, baseVisibleBidLots: 12000, baseVisibleOfferLots: 9200, hiddenOfferIntensity: 14, hiddenBidIntensity: 18, blockCrossLots: 7200, dominantSide: 'balanced', tapeNote: 'Dampak pasar minimal' },
      { periodIndex: 12, label: 'M13', midPrice: 1490, baseVisibleBidLots: 12400, baseVisibleOfferLots: 9100, hiddenOfferIntensity: 14, hiddenBidIntensity: 16, blockCrossLots: 7400, dominantSide: 'balanced', tapeNote: 'Rata-rata isi jauh lebih murah' },
      { periodIndex: 13, label: 'M14', midPrice: 1500, baseVisibleBidLots: 12800, baseVisibleOfferLots: 9000, hiddenOfferIntensity: 12, hiddenBidIntensity: 16, blockCrossLots: 7600, dominantSide: 'balanced', tapeNote: 'Eksekusi mulus tanpa spike' },
      { periodIndex: 14, label: 'M15', midPrice: 1510, baseVisibleBidLots: 13200, baseVisibleOfferLots: 8900, hiddenOfferIntensity: 12, hiddenBidIntensity: 15, blockCrossLots: 7500, dominantSide: 'balanced', tapeNote: 'Arus beli organik mendukung' },
      { periodIndex: 15, label: 'M16', midPrice: 1520, baseVisibleBidLots: 13500, baseVisibleOfferLots: 8800, hiddenOfferIntensity: 11, hiddenBidIntensity: 14, blockCrossLots: 7000, dominantSide: 'balanced', tapeNote: 'Keseimbangan likuiditas sehat' },
    ],
    checkpoints: [
      {
        id: 'swp-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Satu sapuan blok 48.000 lot melompatkan harga 5 tick ke Rp1.540 dengan slippage tinggi!',
        orderbookNotice: 'Total offer terlihat hanya 5.400 lot; spread langsung melebar lebar.',
        options: [
          {
            id: 'swp-k1-a',
            label: 'A',
            actionText: 'Pecah pesanan ke beberapa irisan kecil (TWAP/POV) agar tidak ikut membayar overshoot',
            outcome: 'optimal',
            baseReturnPct: 4.1,
            blockMult: 0.00004,
            hiddenMult: 0.25,
            disciplineScore: 97,
            diagnosis: 'Cerdas dan hemat: meminimalkan biaya dampak pasar sekaligus terhindar dari puncak sementara.',
            playbookRule: 'Jangan pernah mengejar market sweep yang melompat jauh di atas depth wajar.',
            linkedTheoryId: 'theory-1401',
          },
          {
            id: 'swp-k1-b',
            label: 'B',
            actionText: 'Pasang limit order sabar di area sebelum sapuan (Rp1.470–Rp1.490) menunggu mean reversion',
            outcome: 'prudent',
            baseReturnPct: 3.1,
            blockMult: 0.00003,
            hiddenMult: 0.2,
            disciplineScore: 89,
            diagnosis: 'Efisien: memanfaatkan sifat sementara dari temporary market impact.',
            playbookRule: 'Setelah spike likuiditas tanpa berita fundamental, harga sering menguji ulang titik berangkatnya.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'swp-k1-c',
            label: 'C',
            actionText: 'Ikut masuk separuh porsi di Rp1.540 karena takut tidak diberi harga bawah lagi',
            outcome: 'risky',
            baseReturnPct: -1.8,
            blockMult: -0.00003,
            hiddenMult: -0.2,
            disciplineScore: 36,
            diagnosis: 'Biaya eksekusi tinggi: membayar premi likuiditas milik institusi yang terburu-buru.',
            playbookRule: 'Cek apakah kenaikan disebabkan katalis baru atau murni order blok besar di buku tipis.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'swp-k1-d',
            label: 'D',
            actionText: 'Kirim market buy penuh di Rp1.550 mengejar momentum vertikal satu menit',
            outcome: 'trap',
            baseReturnPct: -4.9,
            blockMult: -0.00007,
            hiddenMult: -0.35,
            disciplineScore: 9,
            diagnosis: 'Slippage berlipat: membeli tepat di puncak overshoot langsung merugi begitu depth terisi ulang.',
            playbookRule: 'Ukur rasio ukuran order terhadap depth level 1–5 sebelum eksekusi market order.',
            linkedTheoryId: 'theory-0801',
          },
        ],
      },
      {
        id: 'swp-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Order blok selesai; harga kempes cepat kembali ke Rp1.520 saat offer terisi ulang!',
        orderbookNotice: 'Porsi temporary impact mulai hilang dan spread kembali mendekati normal.',
        options: [
          {
            id: 'swp-k2-a',
            label: 'A',
            actionText: 'Tunggu stabilisasi spread lalu lanjutkan eksekusi bertahap mengikuti volume berjalan (POV)',
            outcome: 'optimal',
            baseReturnPct: 3.7,
            blockMult: 0.00003,
            hiddenMult: 0.25,
            disciplineScore: 95,
            diagnosis: 'Konsisten: menjaga jejak order tetap kecil sehingga rata-rata harga beli tetap unggul.',
            playbookRule: 'Gunakan aturan partisipasi maks 10–15% volume ketika mengeksekusi posisi besar.',
            linkedTheoryId: 'theory-1441',
          },
          {
            id: 'swp-k2-b',
            label: 'B',
            actionText: 'Catat biaya Implementation Shortfall antara harga awal keputusan vs harga eksekusi aktual',
            outcome: 'prudent',
            baseReturnPct: 2.7,
            blockMult: 0.00002,
            hiddenMult: 0.15,
            disciplineScore: 88,
            diagnosis: 'Evaluasi berbasis data: membangun kebiasaan disiplin mengukur biaya likuiditas tersembunyi.',
            playbookRule: 'Selalu hitung selisih harga keputusan vs harga rata-rata transaksi untuk memperbaiki strategi.',
            linkedTheoryId: 'theory-1431',
          },
          {
            id: 'swp-k2-c',
            label: 'C',
            actionText: 'Panik cut loss di dasar koreksi tepat ketika tekanan reversi selesai',
            outcome: 'risky',
            baseReturnPct: -2.0,
            blockMult: -0.00003,
            hiddenMult: -0.2,
            disciplineScore: 34,
            diagnosis: 'Whip-saw klasik: membeli di puncak dampak pasar dan menjual di bawah harga keseimbangan.',
            playbookRule: 'Pisahkan batas rugi fundamental dari osilasi dampak likuiditas sementara.',
            linkedTheoryId: 'theory-0441',
          },
          {
            id: 'swp-k2-d',
            label: 'D',
            actionText: 'Kirim market buy besar lagi untuk "mendorong balik" harga ke Rp1.580',
            outcome: 'trap',
            baseReturnPct: -4.7,
            blockMult: -0.00006,
            hiddenMult: -0.35,
            disciplineScore: 10,
            diagnosis: 'Melawan gravitasi likuiditas: mendorong harga sendiri hanya memperbesar biaya tanpa nilai tambah.',
            playbookRule: 'Jangan pernah berusaha mempertahankan harga menggunakan uang Anda sendiri.',
            linkedTheoryId: 'theory-1401',
          },
        ],
      },
      {
        id: 'swp-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Eksekusi terpecah POV berhasil mengakumulasi di Rp1.470–Rp1.490 tanpa lonjakan spread!',
        orderbookNotice: 'Seluruh order terserap rapi jauh di bawah rata-rata harga sapuan awal Rp1.560.',
        options: [
          {
            id: 'swp-k3-a',
            label: 'A',
            actionText: 'Pertahankan standar eksekusi terukur & tinjau ulang ukuran maksimum lot di saham lapis dua',
            outcome: 'optimal',
            baseReturnPct: 3.5,
            blockMult: 0.00003,
            hiddenMult: 0.2,
            disciplineScore: 96,
            diagnosis: 'Sistem matang: penghematan slippage berulang kali memberikan alpha bersih jangka panjang.',
            playbookRule: 'Di saham likuiditas sedang, keunggulan eksekusi sering sama berharganya dengan analisis fundamental.',
            linkedTheoryId: 'theory-1421',
          },
          {
            id: 'swp-k3-b',
            label: 'B',
            actionText: 'Simpan cadangan limit bid untuk menangkap koreksi mikro berikutnya secara pasif',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            blockMult: 0.00002,
            hiddenMult: 0.15,
            disciplineScore: 88,
            diagnosis: 'Efisien: mendapat spread negatif (dibayar likuiditas) ketimbang membayar spread.',
            playbookRule: 'Gunakan limit order pada posisi yang tidak mendesak secara waktu.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'swp-k3-c',
            label: 'C',
            actionText: 'Bosan menunggu & selesaikan sisa posisi dengan market buy agresif di sore hari',
            outcome: 'risky',
            baseReturnPct: -1.6,
            blockMult: -0.00002,
            hiddenMult: -0.15,
            disciplineScore: 38,
            diagnosis: 'Merusak disiplin akhir: membuang sebagian penghematan biaya hanya karena ketidaksabaran.',
            playbookRule: 'Jalankan rencana eksekusi hingga tuntas tanpa intervensi impulsif.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'swp-k3-d',
            label: 'D',
            actionText: 'Gunakan aturan "1 klik penuh" kembali pada saham ber-depth lebih tipis besok pagi',
            outcome: 'trap',
            baseReturnPct: -4.2,
            blockMult: -0.00006,
            hiddenMult: -0.3,
            disciplineScore: 12,
            diagnosis: 'Mengulang kebocoran biaya slippage yang justru jauh lebih parah di saham lebih tipis.',
            playbookRule: 'Sesuaikan metode eksekusi dengan skor likuiditas masing-masing saham.',
            linkedTheoryId: 'theory-0841',
          },
        ],
      },
    ],
  },
  {
    id: 'xlq-closing-auction-cross',
    shortTitle: 'Likuiditas Silang Pre-Closing',
    title: 'Pertemuan Blok Besar di Lelang Penutupan (Pre-Closing Crossing)',
    categoryTag: 'Lelang Penutupan BEI',
    difficulty: 'Menengah',
    marketContext: 'Rebalancing Indeks Global · Sesi Pre-Closing',
    tickSize: 25,
    targetSide: 'buy',
    whySummary:
      'Menjelang rebalancing indeks MSCI/FTSE, orderbook sesi reguler sengaja dibuat sepi karena dana pasif memilih memusatkan jutaan lot likuiditas silang di sesi lelang penutupan (pre-closing). Satu harga clearing mempertemukan pasokan dan permintaan raksasa sekaligus.',
    hiddenVsVisibleSummary:
      'Sepanjang sesi siang depth terlihat sepi, namun lonjakan likuiditas tersembunyi (indikatif matching) tiba-tiba meledak di menit akhir pre-closing.',
    actionSummary:
      'Hindari bereaksi berlebihan pada volatilitas siang hari menjelang rebalancing; manfaatkan likuiditas terkumpul di pre-closing atau tunggu normalisasi esok pagi.',
    defaultParams: {
      blockSizeLots: 50000,
      hiddenWallRatio: 3.0,
    },
    relatedTheoryIds: ['theory-0891', 'theory-1591', 'theory-1421', 'theory-1501'],
    causalSteps: [
      {
        id: 'auc-s1',
        stepOrder: 1,
        stageTag: 'Sepi Siang',
        shortLabel: 'Volume Reguler Mengering',
        title: 'Likuiditas Menunggu Waktu Lelang Penutupan',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Dana indeks wajib mengeksekusi mendekati harga penutupan resmi (closing price) untuk meminimalkan tracking error terhadap tolok ukur.',
        depthDynamics:
          'Kedalaman orderbook reguler tampak tipis karena pelaku besar menahan ordernya hingga jendela pre-closing dibuka.',
        behavioralTrap:
          'Salah mengira saham "ditinggal sepi" lalu menjual terlalu murah di sesi siang.',
        visualCue: 'Depth reguler datar dan blok lintas pasar masih rendah pada awal timeline.',
        linkedTheoryId: 'theory-1591',
      },
      {
        id: 'auc-s2',
        stepOrder: 2,
        stageTag: 'Indikatif',
        shortLabel: 'Order Silang Menumpuk di Lelang',
        title: 'Harga Indikatif Bergerak Liar Sebelum Matching',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Berbagai order blok beli dan jual masuk bersamaan di fase pre-closing sehingga harga keseimbangan sementara (IEP) meloncat-loncat.',
        depthDynamics:
          'Likuiditas tersembunyi dan minat silang meningkat pesat di kedua sisi bid serta offer.',
        behavioralTrap:
          'Panik mengubah limit order berkali-kali akibat gertakan harga indikatif sebelum menit terakhir.',
        visualCue: 'Lonjakan tajam blok crossing dan hidden liquidity di kedua sisi book secara bersamaan.',
        linkedTheoryId: 'theory-0891',
      },
      {
        id: 'auc-s3',
        stepOrder: 3,
        stageTag: 'Matching',
        shortLabel: 'Satu Harga Clearing Raksasa',
        title: 'Volume Jumbo Cocok di Satu Titik Tanpa Merusak Spread',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Sistem lelang bursa mempertemukan jumlah lot maksimum pada satu harga tunggal yang meminimalkan ketidakseimbangan.',
        depthDynamics:
          'Slippage jauh lebih kecil untuk blok raksasa dibanding menyapu buku reguler selama 5 jam perdagangan.',
        behavioralTrap:
          'Mengejar harga penutupan artifisial menggunakan market order tepat di detik terakhir.',
        visualCue: 'Puncak blok crossing raksasa tercetak bersamaan dengan harga clearing stabil.',
        linkedTheoryId: 'theory-1421',
      },
      {
        id: 'auc-s4',
        stepOrder: 4,
        stageTag: 'Pasca',
        shortLabel: 'Normalisasi Harga Esok Pagi',
        title: 'Ketidakseimbangan Sesaat Kembali Rata',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu kewajiban beli/jual indeks tuntas di closing, pembukaan hari berikutnya biasanya membalikkan sedikit kelebihan harga.',
        depthDynamics:
          'Depth reguler kembali terisi normal dan spread merapat ke tick size standar BEI.',
        behavioralTrap:
          'Membuka posisi jangka panjang semata-mata karena grafik lonjakan 1 batang rebalancing.',
        visualCue: 'Rasio hidden wall turun kembali normal dan harga bergerak tenang di dekat nilai wajar.',
        linkedTheoryId: 'theory-1501',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'M1', midPrice: 6400, baseVisibleBidLots: 14000, baseVisibleOfferLots: 13500, hiddenOfferIntensity: 18, hiddenBidIntensity: 18, blockCrossLots: 5000, dominantSide: 'balanced', tapeNote: 'Sesi reguler relatif sepi' },
      { periodIndex: 1, label: 'M2', midPrice: 6425, baseVisibleBidLots: 13500, baseVisibleOfferLots: 13000, hiddenOfferIntensity: 24, hiddenBidIntensity: 22, blockCrossLots: 8000, dominantSide: 'balanced', tapeNote: 'Pelaku besar menunggu lelang' },
      { periodIndex: 2, label: 'M3', midPrice: 6400, baseVisibleBidLots: 12800, baseVisibleOfferLots: 12800, hiddenOfferIntensity: 32, hiddenBidIntensity: 30, blockCrossLots: 12000, dominantSide: 'balanced', tapeNote: 'Jelang pembukaan pre-closing' },
      { periodIndex: 3, label: 'M4', midPrice: 6450, baseVisibleBidLots: 15000, baseVisibleOfferLots: 14500, hiddenOfferIntensity: 48, hiddenBidIntensity: 52, blockCrossLots: 21000, dominantSide: 'balanced', tapeNote: 'Order indikatif mulai masuk', eventTag: 'Pre-Closing' },
      { periodIndex: 4, label: 'M5', midPrice: 6500, baseVisibleBidLots: 19000, baseVisibleOfferLots: 16000, hiddenOfferIntensity: 60, hiddenBidIntensity: 74, blockCrossLots: 38000, dominantSide: 'bid', tapeNote: 'IEP melonjak karena arus pasif!' },
      { periodIndex: 5, label: 'M6', midPrice: 6550, baseVisibleBidLots: 22000, baseVisibleOfferLots: 18500, hiddenOfferIntensity: 72, hiddenBidIntensity: 84, blockCrossLots: 56000, dominantSide: 'bid', tapeNote: 'Matching blok silang memuncak' },
      { periodIndex: 6, label: 'M7', midPrice: 6525, baseVisibleBidLots: 24500, baseVisibleOfferLots: 23000, hiddenOfferIntensity: 86, hiddenBidIntensity: 88, blockCrossLots: 74000, dominantSide: 'balanced', tapeNote: 'Kedua sisi blok bertemu besar!', eventTag: 'Clearing Match' },
      { periodIndex: 7, label: 'M8', midPrice: 6525, baseVisibleBidLots: 26000, baseVisibleOfferLots: 24500, hiddenOfferIntensity: 82, hiddenBidIntensity: 80, blockCrossLots: 68000, dominantSide: 'balanced', tapeNote: 'Eksekusi penutupan resmi selesai' },
      { periodIndex: 8, label: 'M9', midPrice: 6475, baseVisibleBidLots: 18500, baseVisibleOfferLots: 17500, hiddenOfferIntensity: 42, hiddenBidIntensity: 38, blockCrossLots: 22000, dominantSide: 'balanced', tapeNote: 'Pembukaan esok mulai normalisasi' },
      { periodIndex: 9, label: 'M10', midPrice: 6450, baseVisibleBidLots: 17500, baseVisibleOfferLots: 16800, hiddenOfferIntensity: 28, hiddenBidIntensity: 28, blockCrossLots: 14000, dominantSide: 'balanced', tapeNote: 'Lonjakan indeks sebagian mengempis', eventTag: 'Normalisasi' },
      { periodIndex: 10, label: 'M11', midPrice: 6450, baseVisibleBidLots: 18000, baseVisibleOfferLots: 17000, hiddenOfferIntensity: 20, hiddenBidIntensity: 22, blockCrossLots: 10000, dominantSide: 'balanced', tapeNote: 'Keseimbangan harga wajar' },
      { periodIndex: 11, label: 'M12', midPrice: 6475, baseVisibleBidLots: 18500, baseVisibleOfferLots: 16800, hiddenOfferIntensity: 18, hiddenBidIntensity: 20, blockCrossLots: 9500, dominantSide: 'balanced', tapeNote: 'Spread ketat sesuai tick size' },
      { periodIndex: 12, label: 'M13', midPrice: 6475, baseVisibleBidLots: 19000, baseVisibleOfferLots: 16500, hiddenOfferIntensity: 16, hiddenBidIntensity: 18, blockCrossLots: 8500, dominantSide: 'balanced', tapeNote: 'Arus reguler kembali memimpin' },
      { periodIndex: 13, label: 'M14', midPrice: 6500, baseVisibleBidLots: 19500, baseVisibleOfferLots: 16000, hiddenOfferIntensity: 15, hiddenBidIntensity: 18, blockCrossLots: 9000, dominantSide: 'balanced', tapeNote: 'Akumulasi organik tenang' },
      { periodIndex: 14, label: 'M15', midPrice: 6500, baseVisibleBidLots: 20000, baseVisibleOfferLots: 15800, hiddenOfferIntensity: 14, hiddenBidIntensity: 16, blockCrossLots: 8500, dominantSide: 'balanced', tapeNote: 'Likuiditas sehat normal' },
      { periodIndex: 15, label: 'M16', midPrice: 6525, baseVisibleBidLots: 20500, baseVisibleOfferLots: 15500, hiddenOfferIntensity: 14, hiddenBidIntensity: 16, blockCrossLots: 9500, dominantSide: 'balanced', tapeNote: 'Tren kembali berbasis fundamental' },
    ],
    checkpoints: [
      {
        id: 'auc-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Harga indikatif pre-closing melonjak ke Rp6.500 dengan arus beli pasif besar',
        orderbookNotice: 'Likuiditas silang masih terus bertambah di kedua sisi sebelum waktu matching.',
        options: [
          {
            id: 'auc-k1-a',
            label: 'A',
            actionText: 'Pasang limit order terukur dengan harga batas wajar & hindari market order buta di lelang',
            outcome: 'optimal',
            baseReturnPct: 3.7,
            blockMult: 0.00003,
            hiddenMult: 0.3,
            disciplineScore: 96,
            diagnosis: 'Sangat rapi: mendapat akses ke likuiditas raksasa lelang tanpa risiko terisi di harga ekstrem.',
            playbookRule: 'Di sesi lelang penutupan, selalu gunakan limit order untuk mengunci batas slippage maksimum.',
            linkedTheoryId: 'theory-0891',
          },
          {
            id: 'auc-k1-b',
            label: 'B',
            actionText: 'Tunggu pasca-closing & evaluasi ulang harga pembukaan normal esok pagi',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            blockMult: 0.00002,
            hiddenMult: 0.25,
            disciplineScore: 89,
            diagnosis: 'Tenang dan objektif: menghindari kebisingan teknis rebalancing satu hari.',
            playbookRule: 'Jika tidak terikat tracking error indeks, Anda bebas menunggu normalisasi esok pagi.',
            linkedTheoryId: 'theory-1591',
          },
          {
            id: 'auc-k1-c',
            label: 'C',
            actionText: 'Mengubah harga order naik terus mengikuti tiap lompatan layar indikatif',
            outcome: 'risky',
            baseReturnPct: -1.7,
            blockMult: -0.00003,
            hiddenMult: -0.25,
            disciplineScore: 36,
            diagnosis: 'Terpancing fluktuasi sementara: berisiko membayar puncak rebalancing sebelum kempes.',
            playbookRule: 'Tetapkan batas harga maksimal di awal sebelum jendela lelang memanas.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'auc-k1-d',
            label: 'D',
            actionText: 'Masuk penuh di harga tinggi +5% tepat di sesi siang sebelum rebalancing selesai',
            outcome: 'trap',
            baseReturnPct: -4.4,
            blockMult: -0.00005,
            hiddenMult: -0.5,
            disciplineScore: 10,
            diagnosis: 'Salah timing: menyediakan likuiditas bagi arus beli pasif dan langsung tergerus saat normalisasi.',
            playbookRule: 'Jangan mencampur strategi jangka panjang dengan euforia mekanis rebalancing indeks.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'auc-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'Tepat saat matching: 74.000 lot cocok di satu titik clearing Rp6.525!',
        orderbookNotice: 'Order blok raksasa selesai tanpa merusak spread bid-offer reguler.',
        options: [
          {
            id: 'auc-k2-a',
            label: 'A',
            actionText: 'Manfaatkan kedalaman lelang untuk menyilangkan porsi besar dengan dampak pasar paling kecil',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            blockMult: 0.00004,
            hiddenMult: 0.35,
            disciplineScore: 96,
            diagnosis: 'Efisiensi maksimum: lelang penutupan memang sarana termurah menukar blok ukuran besar.',
            playbookRule: 'Pusatkan kebutuhan eksekusi blok non-mendesak saat likuiditas terkumpul paling dalam.',
            linkedTheoryId: 'theory-1421',
          },
          {
            id: 'auc-k2-b',
            label: 'B',
            actionText: 'Catat level harga clearing sebagai acuan likuiditas penting untuk perdagangan esok hari',
            outcome: 'prudent',
            baseReturnPct: 2.7,
            blockMult: 0.00002,
            hiddenMult: 0.2,
            disciplineScore: 88,
            diagnosis: 'Cermat: titik clearing bervolume masif kerap menjadi magnet support/resistensi jangka pendek.',
            playbookRule: 'Simpan jejak harga matching besar pada jurnal volume profile Anda.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'auc-k2-c',
            label: 'C',
            actionText: 'Menafsirkan lonjakan volume satu kali ini sebagai jaminan reli 20% besok pagi',
            outcome: 'risky',
            baseReturnPct: -1.8,
            blockMult: -0.00002,
            hiddenMult: -0.25,
            disciplineScore: 34,
            diagnosis: 'Bias narasi: sebagian besar volume berasal dari penyesuaian indeks mekanis, bukan perubahan laba.',
            playbookRule: 'Selalu cek kalender rebalancing sebelum mengartikan lonjakan volume penutupan.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'auc-k2-d',
            label: 'D',
            actionText: 'Pasang order margin besar di pembukaan besok berharap lonjakan berlanjut otomatis',
            outcome: 'trap',
            baseReturnPct: -4.2,
            blockMult: -0.00005,
            hiddenMult: -0.45,
            disciplineScore: 11,
            diagnosis: 'Berbahaya: pembukaan pasca-rebalancing justru rawan turun sementara akibat normalisasi arus.',
            playbookRule: 'Hindari membuka posisi ber-leverage mengejar spike penutupan indeks.',
            linkedTheoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'auc-k3',
        code: 'K3',
        periodIndex: 9,
        headline: 'Esok pagi: harga melandai tenang ke Rp6.450 dan spread kembali ketat normal',
        orderbookNotice: 'Seluruh efek mekanis rebalancing sudah menguap; fundamental kembali menentukan arah.',
        options: [
          {
            id: 'auc-k3-a',
            label: 'A',
            actionText: 'Evaluasi kembali valuasi normal & cicil tenang dengan limit order jika sesuai rencana',
            outcome: 'optimal',
            baseReturnPct: 3.4,
            blockMult: 0.00003,
            hiddenMult: 0.25,
            disciplineScore: 95,
            diagnosis: 'Disiplin: mengambil keuntungan dari normalisasi harga tanpa membayar premi lelang.',
            playbookRule: 'Harga tenang pasca-rebalancing memberi informasi jauh lebih jujur bagi investor fundamental.',
            linkedTheoryId: 'theory-1501',
          },
          {
            id: 'auc-k3-b',
            label: 'B',
            actionText: 'Tetap disiplin sesuai alokasi target tanpa menambah risiko akibat fluktuasi satu sesi',
            outcome: 'prudent',
            baseReturnPct: 2.7,
            blockMult: 0.00002,
            hiddenMult: 0.2,
            disciplineScore: 88,
            diagnosis: 'Rapi: portofolio tetap konsisten pada batas risiko jangka panjang.',
            playbookRule: 'Jangan ubah tesis investasi hanya karena lonjakan volume sesaat dari indeks global.',
            linkedTheoryId: 'theory-1591',
          },
          {
            id: 'auc-k3-c',
            label: 'C',
            actionText: 'Panik menjual di Rp6.450 karena mengira kenaikan penutupan kemarin adalah jebakan bandar',
            outcome: 'risky',
            baseReturnPct: -1.6,
            blockMult: -0.00002,
            hiddenMult: -0.2,
            disciplineScore: 36,
            diagnosis: 'Salah diagnosa: normalisasi tipis setelah rebalancing adalah perilaku pasar yang sepenuhnya normal.',
            playbookRule: 'Kenali struktur mikro bursa sebelum menyalahkan manipulasi pasar.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'auc-k3-d',
            label: 'D',
            actionText: 'Tutup posisi rugi lalu pindah mengejar saham rebalancing lain yang juga sedang tinggi',
            outcome: 'trap',
            baseReturnPct: -4.0,
            blockMult: -0.00005,
            hiddenMult: -0.4,
            disciplineScore: 12,
            diagnosis: 'Churning tak perlu: menggandakan biaya transaksi dan slippage di puncak rebalancing berikutnya.',
            playbookRule: 'Fokus pada struktur likuiditas dan nilai wajar, bukan mengejar kalender indeks.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
    ],
  },
  {
    id: 'xlq-thin-bid-vacuum',
    shortTitle: 'Vakum Bid & Penetrasi Bawah',
    title: 'Runtuhnya Bid Tipis & Kantong Likuiditas Tersembunyi di Bawah',
    categoryTag: 'Liquidity Vacuum',
    difficulty: 'Lanjutan',
    marketContext: 'Saham Mid-Cap · Penjualan Blok Mendesak',
    tickSize: 10,
    targetSide: 'sell',
    whySummary:
      'Ketika pemegang saham besar harus keluar cepat, barisan bid terlihat yang tipis segera menguap (liquidity vacuum). Harga melorot tajam menembus 4–5 tick hingga menemukan kantong bid tersembunyi (reserve bid) milik pembeli institusi di harga diskon dalam.',
    hiddenVsVisibleSummary:
      'Layar tampak punya bantalan bid rapi, tetapi begitu tekanan blok jual datang, bid tingkat atas lenyap dan likuiditas asli baru menunggu jauh di bawah.',
    actionSummary:
      'Jangan membuang blok besar memakai market sell di area vakum bid; pecah bertahap atau cari zona kantong reserve bid yang mulai menyerap volume.',
    defaultParams: {
      blockSizeLots: 40000,
      hiddenWallRatio: 2.0,
    },
    relatedTheoryIds: ['theory-0841', 'theory-0811', 'theory-0851', 'theory-1471'],
    causalSteps: [
      {
        id: 'vac-s1',
        stepOrder: 1,
        stageTag: 'Retak',
        shortLabel: 'Bid Atas Sekadar Pajangan Tipis',
        title: 'Mengapa Support Dekat Sering Gagal Menahan Blok Jual',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Antrean bid teratas sebagian besar berasal dari market maker jangka pendek yang langsung mundur begitu risiko arus toksik meningkat.',
        depthDynamics:
          'Spread Glosten-Milgrom mulai melebar karena pelaku pasar khawatir menghadapi penjual yang memiliki informasi lebih cepat.',
        behavioralTrap:
          'Rasa aman semu melihat tumpukan lot bid kecil di layar tanpa memeriksa keaslian kedalamannya.',
        visualCue: 'Depth bid mulai menipis perlahan sementara blok jual awal baru mulai terlihat.',
        linkedTheoryId: 'theory-0811',
      },
      {
        id: 'vac-s2',
        stepOrder: 2,
        stageTag: 'Vakum',
        shortLabel: 'Bid Lenyap, Harga Jatuh Cepat',
        title: 'Penetrasi Bawah Memicu Slippage Tajam',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Satu penjualan blok menembus beberapa level bid kosong sehingga harga jatuh jauh lebih dalam dibanding rasio volume normal.',
        depthDynamics:
          'Rasio illikuiditas Amihud melonjak dan biaya slippage melejit ratusan basis poin bagi penjual panik.',
        behavioralTrap:
          'Panic market sell tepat saat lubang vakum terbuka lebar sehingga mendapat harga jual terburuk.',
        visualCue: 'Batang blok jual tinggi menghantam depth bid yang menyusut ke level terendah.',
        linkedTheoryId: 'theory-0841',
      },
      {
        id: 'vac-s3',
        stepOrder: 3,
        stageTag: 'Kantong',
        shortLabel: 'Reserve Bid Tersembunyi Menahan',
        title: 'Pembeli Sabar Menampung Penjual Terpaksa di Harga Diskon',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Institusi jangka panjang jarang mengantre di atas; mereka menempatkan reserve bid tersembunyi jauh di bawah untuk memanen kepanikan.',
        depthDynamics:
          'Hidden bid share melonjak drastis di harga dasar baru, menghentikan penetrasi blok lebih lanjut.',
        behavioralTrap:
          'Terlambat mengenali absorpsi bawah sehingga tetap takut bahkan setelah kejatuhan resmi tertahan.',
        visualCue: 'Hidden bid melonjak hijau-kuat menahan blok jual besar tanpa harga turun tick lagi.',
        linkedTheoryId: 'theory-0851',
      },
      {
        id: 'vac-s4',
        stepOrder: 4,
        stageTag: 'Stabil',
        shortLabel: 'Orderbook Terisi & Pantul Normal',
        title: 'Kembali ke Spread Sehat Pasca-Vakum',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Setelah blok jual mendesak habis, market maker kembali mengisi bid-offer dekat sehingga harga kembali stabil.',
        depthDynamics:
          'Biaya eksekusi (latency & slippage decay) turun tajam sehingga keluar maupun masuk kembali efisien.',
        behavioralTrap:
          'Lupa mengevaluasi kedalaman likuiditas sebelum membangun posisi besar di saham serupa.',
        visualCue: 'Depth bid kembali tebal normal dan kurva harga pulih perlahan.',
        linkedTheoryId: 'theory-1471',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'M1', midPrice: 2450, baseVisibleBidLots: 14500, baseVisibleOfferLots: 12000, hiddenOfferIntensity: 14, hiddenBidIntensity: 16, blockCrossLots: 4000, dominantSide: 'balanced', tapeNote: 'Bid atas tampak rapi' },
      { periodIndex: 1, label: 'M2', midPrice: 2440, baseVisibleBidLots: 12200, baseVisibleOfferLots: 13000, hiddenOfferIntensity: 18, hiddenBidIntensity: 16, blockCrossLots: 8000, dominantSide: 'balanced', tapeNote: 'Market maker mulai mundur' },
      { periodIndex: 2, label: 'M3', midPrice: 2420, baseVisibleBidLots: 9000, baseVisibleOfferLots: 14500, hiddenOfferIntensity: 22, hiddenBidIntensity: 18, blockCrossLots: 15000, dominantSide: 'offer', tapeNote: 'Bid tipis · spread melebar', eventTag: 'Bid Tipis' },
      { periodIndex: 3, label: 'M4', midPrice: 2380, baseVisibleBidLots: 6200, baseVisibleOfferLots: 15500, hiddenOfferIntensity: 24, hiddenBidIntensity: 22, blockCrossLots: 26000, dominantSide: 'offer', tapeNote: 'Blok jual mulai menyapu bid' },
      { periodIndex: 4, label: 'M5', midPrice: 2310, baseVisibleBidLots: 4200, baseVisibleOfferLots: 16500, hiddenOfferIntensity: 20, hiddenBidIntensity: 28, blockCrossLots: 42000, dominantSide: 'offer', tapeNote: 'Vakum bid! Jatuh 7 tick cepat', eventTag: 'Vakum Bid' },
      { periodIndex: 5, label: 'M6', midPrice: 2260, baseVisibleBidLots: 4800, baseVisibleOfferLots: 15500, hiddenOfferIntensity: 18, hiddenBidIntensity: 52, blockCrossLots: 38000, dominantSide: 'bid', tapeNote: 'Mulai mendekati kantong bid' },
      { periodIndex: 6, label: 'M7', midPrice: 2240, baseVisibleBidLots: 6500, baseVisibleOfferLots: 14000, hiddenOfferIntensity: 15, hiddenBidIntensity: 84, blockCrossLots: 44000, dominantSide: 'bid', tapeNote: 'Reserve bid raksasa menyerap!', eventTag: 'Reserve Bid' },
      { periodIndex: 7, label: 'M8', midPrice: 2240, baseVisibleBidLots: 7400, baseVisibleOfferLots: 13200, hiddenOfferIntensity: 14, hiddenBidIntensity: 92, blockCrossLots: 36000, dominantSide: 'bid', tapeNote: 'Penjualan blok ditahan di Rp2.240' },
      { periodIndex: 8, label: 'M9', midPrice: 2260, baseVisibleBidLots: 9800, baseVisibleOfferLots: 12000, hiddenOfferIntensity: 12, hiddenBidIntensity: 76, blockCrossLots: 21000, dominantSide: 'bid', tapeNote: 'Tekanan blok jual menipis' },
      { periodIndex: 9, label: 'M10', midPrice: 2290, baseVisibleBidLots: 12200, baseVisibleOfferLots: 11500, hiddenOfferIntensity: 12, hiddenBidIntensity: 54, blockCrossLots: 14000, dominantSide: 'balanced', tapeNote: 'Bid reguler kembali terisi', eventTag: 'Pulih Depth' },
      { periodIndex: 10, label: 'M11', midPrice: 2320, baseVisibleBidLots: 13800, baseVisibleOfferLots: 11200, hiddenOfferIntensity: 11, hiddenBidIntensity: 38, blockCrossLots: 10000, dominantSide: 'balanced', tapeNote: 'Spread merapat normal' },
      { periodIndex: 11, label: 'M12', midPrice: 2350, baseVisibleBidLots: 14800, baseVisibleOfferLots: 11000, hiddenOfferIntensity: 12, hiddenBidIntensity: 28, blockCrossLots: 9000, dominantSide: 'balanced', tapeNote: 'Harga beranjak stabil' },
      { periodIndex: 12, label: 'M13', midPrice: 2370, baseVisibleBidLots: 15500, baseVisibleOfferLots: 10800, hiddenOfferIntensity: 12, hiddenBidIntensity: 22, blockCrossLots: 8000, dominantSide: 'balanced', tapeNote: 'Likuiditas dua arah seimbang' },
      { periodIndex: 13, label: 'M14', midPrice: 2390, baseVisibleBidLots: 16000, baseVisibleOfferLots: 10600, hiddenOfferIntensity: 11, hiddenBidIntensity: 20, blockCrossLots: 7500, dominantSide: 'balanced', tapeNote: 'Kepercayaan pelaku kembali' },
      { periodIndex: 14, label: 'M15', midPrice: 2410, baseVisibleBidLots: 16400, baseVisibleOfferLots: 10500, hiddenOfferIntensity: 12, hiddenBidIntensity: 18, blockCrossLots: 7000, dominantSide: 'balanced', tapeNote: 'Normalisasi pasca-vakum' },
      { periodIndex: 15, label: 'M16', midPrice: 2420, baseVisibleBidLots: 16800, baseVisibleOfferLots: 10500, hiddenOfferIntensity: 12, hiddenBidIntensity: 18, blockCrossLots: 6500, dominantSide: 'balanced', tapeNote: 'Keseimbangan penuh' },
    ],
    checkpoints: [
      {
        id: 'vac-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Vakum bid terbuka di Rp2.310! Total bid layar tinggal 4.200 lot sementara blok jual 42.000 lot!',
        orderbookNotice: 'Slippage jual melejit tajam jika membuang seluruh posisi memakai market sell.',
        options: [
          {
            id: 'vac-k1-a',
            label: 'A',
            actionText: 'Hindari market sell panik; gunakan limit keluar bertahap atau tunggu pantulan likuiditas',
            outcome: 'optimal',
            baseReturnPct: 4.0,
            blockMult: 0.00004,
            hiddenMult: 0.4,
            disciplineScore: 96,
            diagnosis: 'Cerdas: menghemat ratusan basis poin slippage dibanding ikut membuang ke lubang vakum.',
            playbookRule: 'Di area vakum bid, market sell satu klik selalu memberi harga keluar paling buruk.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'vac-k1-b',
            label: 'B',
            actionText: 'Pecah pesanan jual kecil-kecil & tempatkan di offer pasif sembari memantau arus toksik',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            blockMult: 0.00002,
            hiddenMult: 0.3,
            disciplineScore: 88,
            diagnosis: 'Terukur: meminimalkan jejak penjualan sehingga market maker tidak kabur makin jauh.',
            playbookRule: 'Posisi besar di saham tipis harus selalu keluar secara bertahap.',
            linkedTheoryId: 'theory-0811',
          },
          {
            id: 'vac-k1-c',
            label: 'C',
            actionText: 'Serok besar dengan market buy di Rp2.310 sebelum ada bukti reserve bid menahan',
            outcome: 'risky',
            baseReturnPct: -2.0,
            blockMult: -0.00003,
            hiddenMult: -0.3,
            disciplineScore: 34,
            diagnosis: 'Prematur: vakum bid masih terbuka sehingga risiko turun ke lantai berikutnya masih tinggi.',
            playbookRule: 'Tunggu bukti nyata absorpsi bid tersembunyi sebelum menangkap kejatuhan blok.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'vac-k1-d',
            label: 'D',
            actionText: 'Klik market sell 100% posisi sekaligus tepat di tengah lubang vakum Rp2.310',
            outcome: 'trap',
            baseReturnPct: -5.1,
            blockMult: -0.00007,
            hiddenMult: -0.6,
            disciplineScore: 8,
            diagnosis: 'Slippage terburuk: order Anda menyapu seluruh bid kosong dan langsung terserap murah oleh pembeli besar.',
            playbookRule: 'Jangan pernah menggunakan market sell penuh pada saham ber-depth tipis.',
            linkedTheoryId: 'theory-1471',
          },
        ],
      },
      {
        id: 'vac-k2',
        code: 'K2',
        periodIndex: 6,
        headline: '44.000 lot jual menghantam Rp2.240, namun harga berhenti turun karena reserve bid raksasa!',
        orderbookNotice: 'Likuiditas tersembunyi di sisi bid melonjak tajam menahan penetrasi bawah.',
        options: [
          {
            id: 'vac-k2-a',
            label: 'A',
            actionText: 'Catat area reserve bid sebagai dasar aman & cicil beli bertahap dengan limit di dekat Rp2.240',
            outcome: 'optimal',
            baseReturnPct: 4.3,
            blockMult: 0.00004,
            hiddenMult: 0.5,
            disciplineScore: 97,
            diagnosis: 'Eksekusi tajam: berpihak bersama pembeli institusi yang baru menyerap gelombang panik.',
            playbookRule: 'Penjualan masif yang gagal menembus tick bawah adalah tanda kuat lantai reserve bid aktif.',
            linkedTheoryId: 'theory-0851',
          },
          {
            id: 'vac-k2-b',
            label: 'B',
            actionText: 'Tunggu volume jual paksa menyusut satu periode lagi lalu masuk porsi kecil terukur',
            outcome: 'prudent',
            baseReturnPct: 3.0,
            blockMult: 0.00002,
            hiddenMult: 0.3,
            disciplineScore: 89,
            diagnosis: 'Sangat aman: memastikan reserve bid tidak hanya menahan sesaat sebelum ditarik mundur.',
            playbookRule: 'Konfirmasi dua periode mengurangi risiko jebakan support sementara.',
            linkedTheoryId: 'theory-0811',
          },
          {
            id: 'vac-k2-c',
            label: 'C',
            actionText: 'Ikut menjual rugi di Rp2.240 tepat ke tangan reserve bid institusi',
            outcome: 'risky',
            baseReturnPct: -2.2,
            blockMult: -0.00003,
            hiddenMult: -0.35,
            disciplineScore: 30,
            diagnosis: 'Keluar tepat di titik absorpsi bawah: memberikan diskon murah kepada pembeli paling sabar.',
            playbookRule: 'Periksa apakah tekanan jual masih berhasil menembus harga atau sudah mentok di lantai tersembunyi.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'vac-k2-d',
            label: 'D',
            actionText: 'Gunakan margin agresif untuk all-in karena mengira reserve bid tidak mungkin habis',
            outcome: 'trap',
            baseReturnPct: -4.6,
            blockMult: -0.00006,
            hiddenMult: -0.5,
            disciplineScore: 10,
            diagnosis: 'Overconfidence: pembeli reserve bisa saja selesai atau membatalkan sisa antreannya sewaktu-waktu.',
            playbookRule: 'Jangan pernah bertaruh penuh ber-leverage hanya pada satu level orderbook.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'vac-k3',
        code: 'K3',
        periodIndex: 9,
        headline: 'Depth reguler kembali tebal di Rp2.290 dan spread bid-offer merapat normal',
        orderbookNotice: 'Periode vakum berakhir; biaya dampak pasar turun jauh ke level normal.',
        options: [
          {
            id: 'vac-k3-a',
            label: 'A',
            actionText: 'Sesuaikan batas ukuran maksimum posisi di saham ini agar tidak rawan vakum bid lagi',
            outcome: 'optimal',
            baseReturnPct: 3.5,
            blockMult: 0.00003,
            hiddenMult: 0.25,
            disciplineScore: 95,
            diagnosis: 'Manajemen risiko kelas atas: mencegah jebakan slippage di masa depan sejak tahap sizing.',
            playbookRule: 'Selalu hitung apakah seluruh posisi Anda bisa keluar mulus tanpa menembus lebih dari 2 tick.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'vac-k3-b',
            label: 'B',
            actionText: 'Kawal posisi rebound dengan limit ambil untung bertahap di dekat area sebelum vakum',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            blockMult: 0.00002,
            hiddenMult: 0.2,
            disciplineScore: 88,
            diagnosis: 'Rapi: mengunci pengembalian nilai wajar pasca-gangguan likuiditas.',
            playbookRule: 'Area sebelum vakum sering kali menjadi target wajar pantulan awal.',
            linkedTheoryId: 'theory-0291',
          },
          {
            id: 'vac-k3-c',
            label: 'C',
            actionText: 'Tetap menghindari semua saham mid-cap selamanya meski rasio likuiditasnya sudah sehat',
            outcome: 'risky',
            baseReturnPct: -1.4,
            blockMult: -0.00002,
            hiddenMult: -0.15,
            disciplineScore: 40,
            diagnosis: 'Reaksi berlebih: kunci keberhasilan adalah menyesuaikan ukuran posisi, bukan menjauh buta.',
            playbookRule: 'Sesuaikan sizing dengan depth saham yang bersangkutan.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'vac-k3-d',
            label: 'D',
            actionText: 'Kembali menumpuk lot raksasa tanpa rencana keluar bertahap',
            outcome: 'trap',
            baseReturnPct: -4.1,
            blockMult: -0.00005,
            hiddenMult: -0.4,
            disciplineScore: 12,
            diagnosis: 'Mengulang kerentanan yang sama jika gelombang jual berikutnya kembali muncul.',
            playbookRule: 'Likuiditas di saat tenang selalu lebih tebal dibanding saat pasar tertekan.',
            linkedTheoryId: 'theory-1471',
          },
        ],
      },
    ],
  },
];

export function getCrossLiquidityScenarioById(id: string): CrossLiquidityScenario {
  return (
    CROSS_LIQUIDITY_SCENARIOS.find((s) => s.id === id) ??
    CROSS_LIQUIDITY_SCENARIOS[0]
  );
}

export function computeCrossLiquiditySummary(
  scenario: CrossLiquidityScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: CrossLiquidityParams
): CrossLiquidityRunSummary {
  const safeBlock = clamp(Math.round(params.blockSizeLots / 1000) * 1000, 5000, 80000);
  const safeHiddenRatio = clamp(Math.round(params.hiddenWallRatio * 10) / 10, 0.5, 5.0);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  const simulatedTimeline: SimulatedCrossPoint[] = scenario.timeline.map((pt) => {
    const visibleTotalLots = pt.baseVisibleBidLots + pt.baseVisibleOfferLots;
    const hiddenOfferLots = Math.round(
      pt.baseVisibleOfferLots * (pt.hiddenOfferIntensity / 100) * safeHiddenRatio
    );
    const hiddenBidLots = Math.round(
      pt.baseVisibleBidLots * (pt.hiddenBidIntensity / 100) * safeHiddenRatio
    );
    const hiddenTotalLots = hiddenOfferLots + hiddenBidLots;
    const hiddenSharePct = round2(
      (hiddenTotalLots / Math.max(1, visibleTotalLots + hiddenTotalLots)) * 100
    );

    const targetVisible =
      scenario.targetSide === 'buy' ? pt.baseVisibleOfferLots : pt.baseVisibleBidLots;
    const targetHidden =
      scenario.targetSide === 'buy' ? hiddenOfferLots : hiddenBidLots;

    // Penetration calculation: when blockSize > visible liquidity without matching hidden wall, slippage spikes
    const overflowVsVisible = Math.max(0, safeBlock - targetVisible * 0.45);
    const effectiveDepth = targetVisible + targetHidden * 0.35;
    const impactRatio = overflowVsVisible / Math.max(1500, effectiveDepth);
    const slippageBps = Math.round(clamp(12 + impactRatio * 145, 10, 420));
    const penetrationTicks = Math.min(
      5,
      Math.max(0, Math.round((safeBlock / Math.max(1000, targetVisible)) * 1.45 - (targetHidden / Math.max(2000, safeBlock)) * 0.5))
    );
    const effectiveImpactPct = round2(slippageBps / 100);

    return {
      ...pt,
      visibleTotalLots,
      hiddenOfferLots,
      hiddenBidLots,
      hiddenTotalLots,
      hiddenSharePct,
      slippageBps,
      penetrationTicks,
      effectiveImpactPct,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];

  // Build 10-level orderbook depth ladder (5 offer levels + 5 bid levels)
  const offerWeights = [0.26, 0.22, 0.2, 0.17, 0.15];
  const bidWeights = [0.27, 0.22, 0.19, 0.17, 0.15];
  const hiddenWeightsOffer = [0.42, 0.26, 0.15, 0.1, 0.07];
  const hiddenWeightsBid = [0.4, 0.26, 0.16, 0.1, 0.08];

  const remainingBuyPenetration = scenario.targetSide === 'buy' ? safeBlock : 0;
  const remainingSellPenetration = scenario.targetSide === 'sell' ? safeBlock : 0;

  let remBuy = remainingBuyPenetration;
  const offerLevels: OrderbookDepthLevel[] = [5, 4, 3, 2, 1].map((lvl) => {
    const idx = lvl - 1;
    const visibleLots = Math.round(currentPt.baseVisibleOfferLots * offerWeights[idx]);
    const hiddenLots = Math.round(currentPt.hiddenOfferLots * hiddenWeightsOffer[idx]);
    const totalLots = visibleLots + hiddenLots;
    const isHiddenWallAnchor =
      currentPt.hiddenOfferIntensity >= 55 && idx === 0 && hiddenLots >= visibleLots * 0.85;
    return {
      level: lvl as 1 | 2 | 3 | 4 | 5,
      side: 'offer' as const,
      price: currentPt.midPrice + lvl * scenario.tickSize,
      visibleLots,
      hiddenLots,
      totalLots,
      isPenetrated: false,
      isHiddenWallAnchor,
    };
  });

  // Compute offer penetration starting from level 1 upward
  for (let lvl = 1; lvl <= 5; lvl++) {
    const row = offerLevels.find((r) => r.level === lvl);
    if (!row) continue;
    if (remBuy > 0) {
      row.isPenetrated = true;
      remBuy = Math.max(0, remBuy - row.totalLots);
    }
  }

  let remSell = remainingSellPenetration;
  const bidLevels: OrderbookDepthLevel[] = [1, 2, 3, 4, 5].map((lvl) => {
    const idx = lvl - 1;
    const visibleLots = Math.round(currentPt.baseVisibleBidLots * bidWeights[idx]);
    const hiddenLots = Math.round(currentPt.hiddenBidLots * hiddenWeightsBid[idx]);
    const totalLots = visibleLots + hiddenLots;
    const isHiddenWallAnchor =
      currentPt.hiddenBidIntensity >= 55 && idx === 0 && hiddenLots >= visibleLots * 0.85;
    let isPenetrated = false;
    if (remSell > 0) {
      isPenetrated = true;
      remSell = Math.max(0, remSell - totalLots);
    }
    return {
      level: lvl as 1 | 2 | 3 | 4 | 5,
      side: 'bid' as const,
      price: Math.max(50, currentPt.midPrice - (lvl - 1) * scenario.tickSize),
      visibleLots,
      hiddenLots,
      totalLots,
      isPenetrated,
      isHiddenWallAnchor,
    };
  });

  const depthLadder = [...offerLevels, ...bidLevels];

  // Fill breakdown for target side
  const targetVisibleTotal =
    scenario.targetSide === 'buy' ? currentPt.baseVisibleOfferLots : currentPt.baseVisibleBidLots;
  const targetHiddenTotal =
    scenario.targetSide === 'buy' ? currentPt.hiddenOfferLots : currentPt.hiddenBidLots;

  const filledFromVisible = Math.min(safeBlock, targetVisibleTotal);
  const afterVisible = Math.max(0, safeBlock - filledFromVisible);
  const filledFromHidden = Math.min(afterVisible, targetHiddenTotal);
  const unfilled = Math.max(0, afterVisible - filledFromHidden);

  const currentVisibleFillPct = round2((filledFromVisible / Math.max(1, safeBlock)) * 100);
  const currentHiddenFillPct = round2((filledFromHidden / Math.max(1, safeBlock)) * 100);
  const currentUnfilledPct = round2((unfilled / Math.max(1, safeBlock)) * 100);

  const hasStrongWall =
    currentPt.hiddenOfferIntensity >= 60 ||
    currentPt.hiddenBidIntensity >= 60 ||
    currentPt.hiddenSharePct >= 52;
  const hasVacuum =
    currentPt.slippageBps >= 145 ||
    (scenario.targetSide === 'sell' && currentPt.baseVisibleBidLots <= 7000) ||
    (scenario.targetSide === 'buy' && currentPt.baseVisibleOfferLots <= 6500 && currentPt.hiddenOfferIntensity < 40);

  const verdict: CrossLiquidityVerdict = hasVacuum
    ? 'vakum_likuiditas_rawan_slippage'
    : hasStrongWall
      ? 'tembok_iceberg_terdeteksi'
      : 'likuiditas_dalam_aman';

  const kyleLambdaScore = round2(
    clamp((currentPt.slippageBps / 120) * (safeBlock / 30000), 0.15, 9.99)
  );
  const riskScore = Math.round(
    clamp(
      (currentPt.slippageBps / 3.2) * 0.55 +
        (hasStrongWall ? 22 : 0) +
        (hasVacuum ? 24 : 0) +
        (currentUnfilledPct > 0 ? 12 : 0),
      10,
      98
    )
  );

  const calcOptionReturn = (opt: CrossLiquidityCheckpointOption): number =>
    round2(
      opt.baseReturnPct +
        (safeBlock - scenario.defaultParams.blockSizeLots) * opt.blockMult +
        (safeHiddenRatio - scenario.defaultParams.hiddenWallRatio) * opt.hiddenMult
    );

  const checkpointEvals: EvaluatedCrossDecision[] = scenario.checkpoints.map((cp) => {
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
    currentPrice: currentPt.midPrice,
    currentVisibleBidLots: currentPt.baseVisibleBidLots,
    currentVisibleOfferLots: currentPt.baseVisibleOfferLots,
    currentHiddenBidLots: currentPt.hiddenBidLots,
    currentHiddenOfferLots: currentPt.hiddenOfferLots,
    currentHiddenSharePct: currentPt.hiddenSharePct,
    currentSlippageBps: currentPt.slippageBps,
    currentPenetrationTicks: currentPt.penetrationTicks,
    currentVisibleFillPct,
    currentHiddenFillPct,
    currentUnfilledPct,
    depthLadder,
    kyleLambdaScore,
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

export function createDefaultCrossLiquidityLabState(): CrossLiquidityLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, CrossLiquidityCaseProgress> = {};
  for (const s of CROSS_LIQUIDITY_SCENARIOS) {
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
    activeScenarioId: CROSS_LIQUIDITY_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadCrossLiquidityLabState(): CrossLiquidityLabLocalState {
  const fallback = createDefaultCrossLiquidityLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(CROSS_LIQUIDITY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CrossLiquidityLabLocalState>;
    const merged: Record<string, CrossLiquidityCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of CROSS_LIQUIDITY_SCENARIOS) {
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
              blockSizeLots:
                typeof entry.params?.blockSizeLots === 'number'
                  ? clamp(Math.round(entry.params.blockSizeLots / 1000) * 1000, 5000, 80000)
                  : s.defaultParams.blockSizeLots,
              hiddenWallRatio:
                typeof entry.params?.hiddenWallRatio === 'number'
                  ? clamp(Math.round(entry.params.hiddenWallRatio * 10) / 10, 0.5, 5.0)
                  : s.defaultParams.hiddenWallRatio,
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
    const validActive = CROSS_LIQUIDITY_SCENARIOS.some(
      (s) => s.id === parsed.activeScenarioId
    )
      ? (parsed.activeScenarioId as string)
      : CROSS_LIQUIDITY_SCENARIOS[0].id;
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

export function saveCrossLiquidityLabState(
  state: CrossLiquidityLabLocalState
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CROSS_LIQUIDITY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function updateScenarioProgress(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  updater: (
    prev: CrossLiquidityCaseProgress,
    scenario: CrossLiquidityScenario
  ) => CrossLiquidityCaseProgress
): CrossLiquidityLabLocalState {
  const scenario = getCrossLiquidityScenarioById(scenarioId);
  const existing =
    state.scenarios[scenario.id] ??
    createDefaultCrossLiquidityLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: CrossLiquidityLabLocalState = {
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
  saveCrossLiquidityLabState(next);
  return next;
}

export function setCrossLiquidityPlayhead(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  playheadIndex: number
): CrossLiquidityLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
  }));
}

export function setCrossLiquidityCausalStep(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): CrossLiquidityLabLocalState {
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

export function recordCrossLiquidityDecision(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): CrossLiquidityLabLocalState {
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

export function updateCrossLiquidityParams(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  patch: Partial<CrossLiquidityParams>
): CrossLiquidityLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    params: {
      blockSizeLots:
        typeof patch.blockSizeLots === 'number'
          ? clamp(Math.round(patch.blockSizeLots / 1000) * 1000, 5000, 80000)
          : prev.params.blockSizeLots,
      hiddenWallRatio:
        typeof patch.hiddenWallRatio === 'number'
          ? clamp(Math.round(patch.hiddenWallRatio * 10) / 10, 0.5, 5.0)
          : prev.params.hiddenWallRatio,
    },
  }));
}

export function updateCrossLiquidityReflection(
  state: CrossLiquidityLabLocalState,
  scenarioId: string,
  note: string
): CrossLiquidityLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    reflectionNote: note.slice(0, 400),
  }));
}

export function resetCrossLiquidityScenario(
  state: CrossLiquidityLabLocalState,
  scenarioId: string
): CrossLiquidityLabLocalState {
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
