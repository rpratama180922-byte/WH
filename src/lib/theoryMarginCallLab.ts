export type MarginDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type MarginAccountStatus = 'safe' | 'margin_call' | 'forced_sell';
export type MarginVerdict =
  | 'aman_terkendali'
  | 'zona_margin_call'
  | 'likuidasi_paksa';

export interface MarginCallParams {
  /** Portfolio leverage ratio (1.0x cash .. 4.0x margin) */
  leverageRatio: number;
  /** Stress depth for downside shock magnitude (10% .. 45%) */
  initialShockPct: number;
}

export interface MarginPeriodData {
  periodIndex: number;
  label: string;
  price: number;
  /** Relative forced-sell volume intensity (0..100) */
  forcedSellIntensity: number;
  liquidityNote: string;
  eventTag?: string;
}

export interface MarginCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number;
  highlightEndIdx: number;
  whyItHappens: string;
  leverageEffect: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface MarginCheckpointOption {
  id: string;
  label: string;
  actionText: string;
  outcome: MarginDecisionOutcome;
  baseReturnPct: number;
  leverageMult: number;
  shockMult: number;
  disciplineScore: number;
  diagnosis: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface MarginCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number;
  headline: string;
  brokerNotice: string;
  options: MarginCheckpointOption[];
}

export interface MarginCallScenario {
  id: string;
  shortTitle: string;
  title: string;
  categoryTag: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  marketContext: string;
  whySummary: string;
  cascadeMechanismText: string;
  actionSummary: string;
  defaultParams: MarginCallParams;
  relatedTheoryIds: string[];
  causalSteps: MarginCausalStep[];
  timeline: MarginPeriodData[];
  checkpoints: MarginCheckpoint[];
}

export interface SimulatedMarginPoint extends MarginPeriodData {
  simulatedPrice: number;
  positionValue: number;
  debtValue: number;
  equityValue: number;
  equityRatioPct: number;
  ltvPct: number;
  status: MarginAccountStatus;
}

export interface EvaluatedMarginDecision {
  checkpoint: MarginCheckpoint;
  selectedOption: MarginCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface MarginCallRunSummary {
  verdict: MarginVerdict;
  currentPrice: number;
  currentEquityValue: number;
  currentDebtValue: number;
  currentPositionValue: number;
  currentEquityRatioPct: number;
  currentLtvPct: number;
  currentStatus: MarginAccountStatus;
  marginCallPrice: number;
  forcedSellPrice: number;
  dropToMarginCallPct: number;
  dropToForcedSellPct: number;
  firstMarginCallIdx: number | null;
  firstForcedSellIdx: number | null;
  minEquityRatioPct: number;
  drawdownFromStartPct: number;
  recoveryNeededPct: number;
  peakForcedSellIdx: number;
  totalForcedSellPressure: number;
  isOverIdxLimit: boolean;
  riskScore: number;
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedMarginPoint[];
  checkpointEvals: EvaluatedMarginDecision[];
}

export interface MarginCaseProgress {
  scenarioId: string;
  playheadIndex: number;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: MarginCallParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface MarginCallLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, MarginCaseProgress>;
  updatedAtIso: string;
}

export const MARGIN_CALL_STORAGE_KEY = 'wealthrio.theory-hub.margin-call-lab.v1';

/** Standard equity thresholds: Margin Call <= 35% (LTV 65%), Forced Sell <= 20% (LTV 80%) */
export const MARGIN_CALL_EQUITY_THRESHOLD_PCT = 35;
export const FORCED_SELL_EQUITY_THRESHOLD_PCT = 20;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const MARGIN_CALL_SCENARIOS: MarginCallScenario[] = [
  {
    id: 'mgn-repo-cascade',
    shortTitle: 'Jebakan Margin & Repo Agunan',
    title: 'Kaskade Forced Sell pada Saham Ber-Margin & Repo Agunan',
    categoryTag: 'Spiral Deleveraging',
    difficulty: 'Pemula',
    marketContext: 'Saham Lapis Dua · Agunan Margin & Repo',
    whySummary:
      'Ketika harga saham yang diagunkan turun melewati batas haircut, broker tidak menunggu fundamental membaik — sistem langsung menjual paksa di harga pasar (forced sell). Penjualan ini mendorong harga makin rendah sehingga memicu Margin Call akun berikutnya secara berantai.',
    cascadeMechanismText:
      'Guncangan −15% menggerus ekuitas 2,25x lebih cepat → LTV menembus 65% (Margin Call) → gagal top-up memicu jual paksa → bid menipis dan akun lain ikut terseret ke 80% LTV.',
    actionSummary:
      'Batasi leverage jauh di bawah kapasitas maksimum, siapkan dana cadangan di luar saham, dan pangkas ukuran posisi sebelum antrean bid hilang.',
    defaultParams: {
      leverageRatio: 2.25,
      initialShockPct: 25,
    },
    relatedTheoryIds: ['theory-0581', 'theory-0961', 'theory-0911', 'theory-0841'],
    causalSteps: [
      {
        id: 'rep-s1',
        stepOrder: 1,
        stageTag: 'Euforia',
        shortLabel: 'Tumpuk Leverage di Tren Naik',
        title: 'Rasa Aman Palsu di Fase Ekspansi Minsky',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Kenaikan stabil membuat trader percaya diri menambah fasilitas margin karena keuntungan berlipat ganda terasa mudah.',
        leverageEffect:
          'Rasio utang (LTV) tampak sehat selama harga naik, tetapi bantalan terhadap penurunan mendadak menyempit drastis.',
        behavioralTrap:
          'Overconfidence: mengira tren naik akan memberi waktu cukup untuk keluar jika pasar berbalik.',
        visualCue: 'Harga naik perlahan, rasio ekuitas terlihat nyaman di atas 40%, volume forced sell masih nol.',
        linkedTheoryId: 'theory-0581',
      },
      {
        id: 'rep-s2',
        stepOrder: 2,
        stageTag: 'Pemicu',
        shortLabel: 'Guncangan Awal & Haircut',
        title: 'Satu Koreksi Tajam Melampaui Batas Haircut',
        highlightStartIdx: 4,
        highlightEndIdx: 6,
        whyItHappens:
          'Berita negatif kecil atau aksi jual pemilik besar memicu penurunan awal yang langsung menembus rasio agunan broker.',
        leverageEffect:
          'Pada leverage 2,25x, penurunan harga 16% menghapus lebih dari 36% ekuitas dan mendorong LTV melewati 65%.',
        behavioralTrap:
          'Loss aversion: menunda cut loss kecil sambil berharap harga memantul kembali ke harga modal esok pagi.',
        visualCue: 'Kurva ekuitas memotong garis amber Margin Call (35%) diikuti lonjakan awal batang forced sell.',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'rep-s3',
        stepOrder: 3,
        stageTag: 'Spiral',
        shortLabel: 'Forced Sell Berantai',
        title: 'Penjualan Paksa Menarik Harga Jauh di Bawah Wajar',
        highlightStartIdx: 7,
        highlightEndIdx: 11,
        whyItHappens:
          'Sistem manajemen risiko broker mengeksekusi jual paksa tanpa peduli harga, menguras bid dan menarik akun ber-leverage lain ikut kolaps.',
        leverageEffect:
          'LTV melonjak di atas 80% (ekuitas ≤ 20%). Kerugian 75% membutuhkan pantulan +300% hanya untuk kembali impas.',
        behavioralTrap:
          'Panic averaging down memakai sisa uang darurat ke saham yang sedang dihantam forced sell.',
        visualCue: 'Batang volume forced sell memuncak merah pekat sementara kurva ekuitas menembus garis merah 20%.',
        linkedTheoryId: 'theory-0961',
      },
      {
        id: 'rep-s4',
        stepOrder: 4,
        stageTag: 'Bersih',
        shortLabel: 'Deleveraging Usai & Pantulan',
        title: 'Setelah Posisi Utang Habis, Tekanan Jual Mereda',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu seluruh akun margin bermasalah selesai dilikuidasi, tidak ada lagi penjual terpaksa di pasar.',
        leverageEffect:
          'Investor tanpa utang bisa bertahan dan membeli di diskon dalam, sementara akun forced sell sudah tidak punya saham saat harga pulih.',
        behavioralTrap:
          'Trauma emosional membuat trader tunai takut mengambil posisi ketika tekanan likuidasi sudah benar-benar reda.',
        visualCue: 'Batang forced sell menyusut ke nol dan kurva harga mendatar lalu memantul stabil.',
        linkedTheoryId: 'theory-0911',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 2000, forcedSellIntensity: 0, liquidityNote: 'Bid tebal · tren naik tenang' },
      { periodIndex: 1, label: 'H2', price: 2080, forcedSellIntensity: 0, liquidityNote: 'Minat margin ritel meningkat' },
      { periodIndex: 2, label: 'H3', price: 2140, forcedSellIntensity: 0, liquidityNote: 'Posisi repo terkonsentrasi' },
      { periodIndex: 3, label: 'H4', price: 2060, forcedSellIntensity: 5, liquidityNote: 'Koreksi ringan pertama' },
      { periodIndex: 4, label: 'H5', price: 1860, forcedSellIntensity: 18, liquidityNote: 'Bid mulai tipis · rumor haircut', eventTag: 'Guncangan' },
      { periodIndex: 5, label: 'H6', price: 1700, forcedSellIntensity: 36, liquidityNote: 'Notifikasi Margin Call meluas!', eventTag: 'Margin Call' },
      { periodIndex: 6, label: 'H7', price: 1540, forcedSellIntensity: 58, liquidityNote: 'Jual paksa tahap 1 aktif' },
      { periodIndex: 7, label: 'H8', price: 1360, forcedSellIntensity: 84, liquidityNote: 'Spiral forced sell puncak!', eventTag: 'Forced Sell' },
      { periodIndex: 8, label: 'H9', price: 1210, forcedSellIntensity: 96, liquidityNote: 'Likuidasi repo berantai' },
      { periodIndex: 9, label: 'H10', price: 1120, forcedSellIntensity: 82, liquidityNote: 'Kapitulasi akhir akun leverage' },
      { periodIndex: 10, label: 'H11', price: 1080, forcedSellIntensity: 48, liquidityNote: 'Tekanan jual mulai berkurang' },
      { periodIndex: 11, label: 'H12', price: 1110, forcedSellIntensity: 24, liquidityNote: 'Sisa likuidasi terserap kas' },
      { periodIndex: 12, label: 'H13', price: 1190, forcedSellIntensity: 8, liquidityNote: 'Bid institusi masuk kembali', eventTag: 'Deleveraging Usai' },
      { periodIndex: 13, label: 'H14', price: 1290, forcedSellIntensity: 3, liquidityNote: 'Pantulan sehat tanpa utang' },
      { periodIndex: 14, label: 'H15', price: 1380, forcedSellIntensity: 0, liquidityNote: 'Spread bid-offer normal' },
      { periodIndex: 15, label: 'H16', price: 1460, forcedSellIntensity: 0, liquidityNote: 'Pemulihan bertahap' },
    ],
    checkpoints: [
      {
        id: 'rep-k1',
        code: 'K1',
        periodIndex: 5,
        headline: 'Surat Margin Call tiba! Harga turun ke Rp1.700 dan ekuitas menyentuh batas peringatan',
        brokerNotice: 'Broker meminta penurunan rasio utang dalam T+2 atau saham akan dijual paksa.',
        options: [
          {
            id: 'rep-k1-a',
            label: 'A',
            actionText: 'Jual sebagian posisi segera untuk menurunkan leverage ke zona aman tanpa menambah utang',
            outcome: 'optimal',
            baseReturnPct: 4.4,
            leverageMult: 0.9,
            shockMult: -0.05,
            disciplineScore: 97,
            diagnosis: 'Langkah paling sehat: mengurangi eksposur menghentikan spiral risiko sebelum jual paksa tiba.',
            playbookRule: 'Saat Margin Call pertama muncul, prioritaskan memangkas risiko daripada menebak titik pantul.',
            linkedTheoryId: 'theory-0911',
          },
          {
            id: 'rep-k1-b',
            label: 'B',
            actionText: 'Tutup setengah margin dengan kas dingin yang memang disiapkan, lalu pasang batas rugi ketat',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            leverageMult: 0.4,
            shockMult: -0.07,
            disciplineScore: 86,
            diagnosis: 'Terukur selama sumber kas benar-benar dana dingin dan tidak menguras dana darurat.',
            playbookRule: 'Top-up hanya dibenarkan bila disertai penurunan target leverage dan batas rugi tertulis.',
            linkedTheoryId: 'theory-0951',
          },
          {
            id: 'rep-k1-c',
            label: 'C',
            actionText: 'Abaikan notifikasi sambil menunggu pantulan teknikal esok hari',
            outcome: 'risky',
            baseReturnPct: -2.4,
            leverageMult: -1.1,
            shockMult: -0.1,
            disciplineScore: 34,
            diagnosis: 'Berbahaya: membiarkan sistem broker memegang kendali atas harga keluar Anda.',
            playbookRule: 'Jangan pernah menyerahkan eksekusi jual ke mesin likuidasi paksa.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'rep-k1-d',
            label: 'D',
            actionText: 'Pindahkan pinjaman dari dana darurat untuk averaging down agresif di Rp1.700',
            outcome: 'trap',
            baseReturnPct: -6.8,
            leverageMult: -1.9,
            shockMult: -0.18,
            disciplineScore: 8,
            diagnosis: 'Kesalahan fatal: menumpuk risiko di tengah likuidasi memperbesar peluang bangkrut total.',
            playbookRule: 'Dilarang keras averaging down memakai utang atau dana kebutuhan pokok.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
      {
        id: 'rep-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'Forced sell meledak di Rp1.210 · bid menipis dan media ramai menyebut saham ini "bangkrut"',
        brokerNotice: 'Volume jual paksa memuncak; akun yang tidak dipangkas sebelumnya mulai habis terjual otomatis.',
        options: [
          {
            id: 'rep-k2-a',
            label: 'A',
            actionText: 'Amankan sisa modal tunai di pinggir & tunggu tanda volume forced sell benar-benar surut',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            leverageMult: 0.7,
            shockMult: -0.02,
            disciplineScore: 95,
            diagnosis: 'Disiplin tinggi: melindungi modal psikologis dan uang tunai hingga badai likuidasi selesai.',
            playbookRule: 'Jangan menangkap pisau jatuh saat volume forced sell masih meningkat setiap hari.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'rep-k2-b',
            label: 'B',
            actionText: 'Tinjau apakah penurunan murni akibat forced sell atau ada kerusakan fundamental permanen',
            outcome: 'prudent',
            baseReturnPct: 2.7,
            leverageMult: 0.5,
            shockMult: -0.02,
            disciplineScore: 89,
            diagnosis: 'Objektif: memisahkan risiko harga sementara dari kebangkrutan bisnis asli.',
            playbookRule: 'Riset ulang neraca saat pasar panik sebelum menyusun daftar pantau pembelian.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'rep-k2-c',
            label: 'C',
            actionText: 'Langsung masuk kembali dengan margin penuh karena harga sudah turun lebih dari 40%',
            outcome: 'risky',
            baseReturnPct: -2.2,
            leverageMult: -1.0,
            shockMult: -0.09,
            disciplineScore: 30,
            diagnosis: 'Bias anchoring: penurunan 40% bisa berlanjut jadi 60% jika gelombang forced sell kedua datang.',
            playbookRule: 'Murah dibanding harga puncak bukan alasan memakai leverage baru.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'rep-k2-d',
            label: 'D',
            actionText: 'Pinjam kartu kredit / KTA untuk menutup margin call di saham yang sedang runtuh',
            outcome: 'trap',
            baseReturnPct: -6.2,
            leverageMult: -1.7,
            shockMult: -0.14,
            disciplineScore: 6,
            diagnosis: 'Bencana keuangan pribadi: mengubah risiko portofolio menjadi utang berbunga tinggi.',
            playbookRule: 'Jangan pernah mencampur utang konsumsi ke dalam risiko pasar modal.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
      {
        id: 'rep-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Likuidasi selesai di Rp1.190 · antrean jual paksa hilang dan bid sehat kembali terbentuk',
        brokerNotice: 'Tidak ada lagi konsentrasi repo besar yang jatuh tempo; spread kembali normal.',
        options: [
          {
            id: 'rep-k3-a',
            label: 'A',
            actionText: 'Uji masuk bertahap memakai 100% kas dingin dengan batas risiko 1–2% dari total ekuitas',
            outcome: 'optimal',
            baseReturnPct: 4.1,
            leverageMult: 0.6,
            shockMult: 0.03,
            disciplineScore: 96,
            diagnosis: 'Sangat rapi: memanfaatkan diskon pasca-deleveraging tanpa mengulangi jebakan utang.',
            playbookRule: 'Peluang rebound terbaik pasca-likuidasi hanya aman diambil dengan kas penuh dan sizing kecil.',
            linkedTheoryId: 'theory-0951',
          },
          {
            id: 'rep-k3-b',
            label: 'B',
            actionText: 'Pilih alternatif saham pemimpin sektor berneraca kuat ketimbang langsung kembali ke saham lama',
            outcome: 'prudent',
            baseReturnPct: 3.1,
            leverageMult: 0.4,
            shockMult: 0.02,
            disciplineScore: 88,
            diagnosis: 'Bijak: menjaga kualitas portofolio dan menghindari trauma saham tunggal.',
            playbookRule: 'Pemulihan teraman sering terjadi pada aset berkualitas tinggi tanpa beban repo.',
            linkedTheoryId: 'theory-1381',
          },
          {
            id: 'rep-k3-c',
            label: 'C',
            actionText: 'Balas dendam rugi lama dengan langsung menaikkan leverage ke 3x demi cepat impas',
            outcome: 'risky',
            baseReturnPct: -2.8,
            leverageMult: -1.3,
            shockMult: -0.08,
            disciplineScore: 26,
            diagnosis: 'Revenge trading: memaksa pasar mengembalikan rugi lewat risiko berlipat justru mengundang kehancuran kedua.',
            playbookRule: 'Terima kerugian sebagai biaya belajar; jangan pernah mengejar balik modal dengan leverage tinggi.',
            linkedTheoryId: 'theory-0441',
          },
          {
            id: 'rep-k3-d',
            label: 'D',
            actionText: 'All-in kembali dengan margin penuh di hari pertama pantulan tanpa stop loss',
            outcome: 'trap',
            baseReturnPct: -5.4,
            leverageMult: -1.6,
            shockMult: -0.11,
            disciplineScore: 10,
            diagnosis: 'Tidak belajar dari siklus: satu uji ulang dasar harga saja sudah cukup memicu Margin Call jilid dua.',
            playbookRule: 'Setiap entri baru wajib memiliki batas rugi tertulis sebelum order dikirim.',
            linkedTheoryId: 'theory-1491',
          },
        ],
      },
    ],
  },
  {
    id: 'mgn-arb-liquidity-lock',
    shortTitle: 'ARB Berjilid & Kunci Likuiditas',
    title: 'Auto Rejection Bawah (ARB) Berjilid & Macetnya Eksekusi T+2',
    categoryTag: 'Risiko Likuiditas BEI',
    difficulty: 'Menengah',
    marketContext: 'Pasar Reguler BEI · Antrean ARB Satu Arah',
    whySummary:
      'Di BEI, batas Auto Rejection Bawah (ARB) tampak melindungi harga agar tidak langsung jatuh 50% sehari. Namun bagi pemegang margin, antrean jual tanpa pembeli mengunci posisi sehingga tidak bisa cut loss sementara jatuh tempo T+2 terus berjalan.',
    cascadeMechanismText:
      'ARB hari 1 mengunci eksekusi → bunga & jatuh tempo T+2 tetap berjalan → broker melikuidasi paksa di pembukaan berikutnya tepat saat gap turun melebar.',
    actionSummary:
      'Jangan pakai margin pada saham berlikuiditas tipis yang rawan terkunci ARB, dan hitung risiko gap turun lintas hari sebelum meminjam.',
    defaultParams: {
      leverageRatio: 2.0,
      initialShockPct: 30,
    },
    relatedTheoryIds: ['theory-1511', 'theory-1561', 'theory-0841', 'theory-0931'],
    causalSteps: [
      {
        id: 'arb-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Likuid',
        shortLabel: 'Ramai Saat Naik, Tipis Saat Turun',
        title: 'Volume Tinggi di Fase ARA Menyamarkan Risiko Keluar',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Saat harga naik beruntun, orderbook terlihat tebal karena semua orang mengantre beli, memberi ilusi keluar kapan saja itu mudah.',
        leverageEffect:
          'Leverage 2x terasa aman di atas kertas selama simulasi kerugian masih memakai asumsi eksekusi mulus.',
        behavioralTrap:
          'Mengira stop loss otomatis selalu bisa tereksekusi tepat di harga yang dipasang.',
        visualCue: 'Harga mendatar tinggi dengan catatan likuiditas semu tanpa tekanan forced sell.',
        linkedTheoryId: 'theory-1511',
      },
      {
        id: 'arb-s2',
        stepOrder: 2,
        stageTag: 'Terkunci',
        shortLabel: 'ARB Tanpa Bid (Hari 1–2)',
        title: 'Stop Loss Gagal Jalan di Antrean Jual Satu Arah',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Ketika berita buruk atau aksi jual mendadak muncul, seluruh pembeli mundur sehingga antrean jual menumpuk di harga ARB.',
        leverageEffect:
          'Ekuitas terus tergerus melewati 35% sementara perintah jual Anda mengantre di belakang jutaan lot forced sell.',
        behavioralTrap:
          'Memaksakan jual di pagi hari hanya dengan berharap antrean mendadak terserap tanpa menyiapkan rencana kas.',
        visualCue: 'Harga melompat turun bertangga sementara kurva ekuitas jatuh cepat menembus garis Margin Call.',
        linkedTheoryId: 'theory-1561',
      },
      {
        id: 'arb-s3',
        stepOrder: 3,
        stageTag: 'Lelang Buka',
        shortLabel: 'Likuidasi Paksa di Titik Terendah',
        title: 'Efek Pelipat Kerugian saat ARB Terbuka Pertama Kali',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Hari pertama ARB terbuka langsung menyedot tumpukan order forced sell dari broker yang tertahan berhari-hari sebelumnya.',
        leverageEffect:
          'Seluruh kerugian gap turun terakumulasi ke akun margin, mendorong rasio ekuitas di bawah 20%.',
        behavioralTrap:
          'Herding panik ikut membuang saham di menit pertama pembukaan saat lonjakan jual paksa memuncak.',
        visualCue: 'Volume forced sell meledak tinggi di celah pembalikan ARB sebelum berangsur reda.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'arb-s4',
        stepOrder: 4,
        stageTag: 'Normal',
        shortLabel: 'Harga Keseimbangan Baru',
        title: 'Spread Merapat Kembali Setelah Antrean Utang Bersih',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Setelah akun yang terkunci T+2 selesai dibersihkan, pasar baru menemukan harga wajar sebenarnya.',
        leverageEffect:
          'Aset yang tersisa tanpa utang memiliki waktu untuk pulih; akun terlikuidasi kehilangan kesempatan ikut rebound.',
        behavioralTrap:
          'Mengabaikan pelajaran likuiditas dan mengulangi margin di saham lapis tiga pada siklus berikutnya.',
        visualCue: 'Harga membentuk dasar baru sementara intensitas forced sell melandai ke nol.',
        linkedTheoryId: 'theory-0931',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 1200, forcedSellIntensity: 0, liquidityNote: 'Euforia volume tinggi' },
      { periodIndex: 1, label: 'H2', price: 1260, forcedSellIntensity: 0, liquidityNote: 'Retail ramai tambah margin' },
      { periodIndex: 2, label: 'H3', price: 1290, forcedSellIntensity: 0, liquidityNote: 'Antrean beli tampak tebal' },
      { periodIndex: 3, label: 'H4', price: 1210, forcedSellIntensity: 6, liquidityNote: 'Aksi jual besar di sore hari' },
      { periodIndex: 4, label: 'H5', price: 1030, forcedSellIntensity: 28, liquidityNote: 'ARB hari ke-1 · bid menghilang!', eventTag: 'ARB #1' },
      { periodIndex: 5, label: 'H6', price: 880, forcedSellIntensity: 52, liquidityNote: 'ARB hari ke-2 · T+2 jatuh tempo', eventTag: 'ARB #2' },
      { periodIndex: 6, label: 'H7', price: 760, forcedSellIntensity: 74, liquidityNote: 'Antrean jual paksa menumpuk' },
      { periodIndex: 7, label: 'H8', price: 660, forcedSellIntensity: 91, liquidityNote: 'Gap pembukaan · forced sell massal!', eventTag: 'ARB Dibuka' },
      { periodIndex: 8, label: 'H9', price: 590, forcedSellIntensity: 98, liquidityNote: 'Puncak pembuangan likuidasi' },
      { periodIndex: 9, label: 'H10', price: 560, forcedSellIntensity: 72, liquidityNote: 'Pembeli oportunis mulai menyerap' },
      { periodIndex: 10, label: 'H11', price: 585, forcedSellIntensity: 40, liquidityNote: 'Antrean jual paksa menipis' },
      { periodIndex: 11, label: 'H12', price: 625, forcedSellIntensity: 20, liquidityNote: 'Fluktuasi mereda' },
      { periodIndex: 12, label: 'H13', price: 675, forcedSellIntensity: 7, liquidityNote: 'Spread bid-offer normalisasi', eventTag: 'Stabil' },
      { periodIndex: 13, label: 'H14', price: 710, forcedSellIntensity: 2, liquidityNote: 'Konsolidasi tenang' },
      { periodIndex: 14, label: 'H15', price: 745, forcedSellIntensity: 0, liquidityNote: 'Minat akumulasi hati-hati' },
      { periodIndex: 15, label: 'H16', price: 775, forcedSellIntensity: 0, liquidityNote: 'Keseimbangan baru' },
    ],
    checkpoints: [
      {
        id: 'arb-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Saham terkunci ARB hari ke-1 tanpa pembeli di Rp1.030; margin masih terbuka penuh',
        brokerNotice: 'Stop loss otomatis Anda tidak tereksekusi karena bid kosong.',
        options: [
          {
            id: 'arb-k1-a',
            label: 'A',
            actionText: 'Pasang antrean jual awal untuk kurangi eksposur & siapkan rencana kas jika jatuh tempo T+2 tiba',
            outcome: 'optimal',
            baseReturnPct: 4.0,
            leverageMult: 0.85,
            shockMult: -0.04,
            disciplineScore: 96,
            diagnosis: 'Realistis dan cepat: mengakui risiko likuiditas jauh lebih baik daripada berharap keajaiban.',
            playbookRule: 'Di hari pertama ARB tak wajar, fokus utama adalah menyelamatkan likuiditas akun.',
            linkedTheoryId: 'theory-1511',
          },
          {
            id: 'arb-k1-b',
            label: 'B',
            actionText: 'Cek portofolio lain untuk melihat saham likuid yang bisa dijual lebih dulu jika perlu menutup T+2',
            outcome: 'prudent',
            baseReturnPct: 2.8,
            leverageMult: 0.45,
            shockMult: -0.06,
            disciplineScore: 87,
            diagnosis: 'Terencana: mencegah sanksi suspensi beli atau forced sell acak dari broker.',
            playbookRule: 'Kelola risiko penyelesaian T+2 sebelum tenggat hari ketiga.',
            linkedTheoryId: 'theory-1561',
          },
          {
            id: 'arb-k1-c',
            label: 'C',
            actionText: 'Batalkan antrean jual karena merasa besok pasti ada "bandar" yang mengangkat harga',
            outcome: 'risky',
            baseReturnPct: -2.6,
            leverageMult: -1.1,
            shockMult: -0.1,
            disciplineScore: 30,
            diagnosis: 'Menyerahkan keselamatan akun pada harapan tanpa bukti arus beli nyata.',
            playbookRule: 'Jangan pernah bertaruh nyawa margin pada teori pantulan yang belum terjadi.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'arb-k1-d',
            label: 'D',
            actionText: 'Tampung antrean ARB dengan fasilitas margin tambahan agar harga rata-rata turun',
            outcome: 'trap',
            baseReturnPct: -6.5,
            leverageMult: -1.8,
            shockMult: -0.17,
            disciplineScore: 8,
            diagnosis: 'Menambah beban di aset yang kehilangan pintu keluar adalah resep likuidasi berantai.',
            playbookRule: 'Dilarang menambah posisi dengan utang saat harga terkunci ARB tanpa bid.',
            linkedTheoryId: 'theory-0841',
          },
        ],
      },
      {
        id: 'arb-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Hari pertama ARB terbuka di Rp660 · lonjakan forced sell jutaan lot menyapu orderbook',
        brokerNotice: 'Ekuitas akun margin menyentuh batas kritis di bawah 25%.',
        options: [
          {
            id: 'arb-k2-a',
            label: 'A',
            actionText: 'Lepas sisa eksposur utang sesegera mungkin agar kerugian berhenti dan akun selamat',
            outcome: 'optimal',
            baseReturnPct: 3.8,
            leverageMult: 0.75,
            shockMult: -0.02,
            disciplineScore: 95,
            diagnosis: 'Memutus pendarahan lebih penting daripada mempertahankan ego harga modal lama.',
            playbookRule: 'Saat pintu keluar akhirnya terbuka setelah ARB berjilid, segera nolkan posisi margin.',
            linkedTheoryId: 'theory-0931',
          },
          {
            id: 'arb-k2-b',
            label: 'B',
            actionText: 'Kurangi ukuran posisi hingga 100% bebas utang dan tahan sisa kecil hanya jika sesuai thesis',
            outcome: 'prudent',
            baseReturnPct: 2.6,
            leverageMult: 0.4,
            shockMult: -0.03,
            disciplineScore: 86,
            diagnosis: 'Disiplin: menghilangkan risiko kebangkrutan sambil memberi ruang evaluasi objektif.',
            playbookRule: 'Menghapus leverage segera memulihkan kendali penuh atas keputusan Anda.',
            linkedTheoryId: 'theory-0911',
          },
          {
            id: 'arb-k2-c',
            label: 'C',
            actionText: 'Tahan seluruh margin karena berharap pantulan tajam V-shape selesai dalam 15 menit',
            outcome: 'risky',
            baseReturnPct: -2.5,
            leverageMult: -1.15,
            shockMult: -0.1,
            disciplineScore: 32,
            diagnosis: 'Bias optimisme: saham yang baru keluar dari ARB sering diuji turun lagi oleh sisa forced sell.',
            playbookRule: 'Jangan pertaruhkan sisa ekuitas pada harapan pantulan cepat satu sesi.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'arb-k2-d',
            label: 'D',
            actionText: 'Beli lagi 2x lipat memakai limit tersisa di menit pertama ARB terbuka',
            outcome: 'trap',
            baseReturnPct: -5.9,
            leverageMult: -1.75,
            shockMult: -0.14,
            disciplineScore: 7,
            diagnosis: 'Terlalu cepat & berisiko ekstrem: menampung gelombang forced sell pertama kerap tersapu gelombang kedua.',
            playbookRule: 'Tunggu bukti konsolidasi likuiditas sebelum mempertimbangkan masuk kembali.',
            linkedTheoryId: 'theory-0461',
          },
        ],
      },
      {
        id: 'arb-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Spread bid-offer kembali rapi di Rp675 setelah seluruh antrean T+2 selesai',
        brokerNotice: 'Tidak ada lagi tagihan Margin Call masif di sistem bursa.',
        options: [
          {
            id: 'arb-k3-a',
            label: 'A',
            actionText: 'Susun aturan keras: hanya izinkan saham sangat likuid dengan risiko rugi maks 1–2% per transaksi',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            leverageMult: 0.55,
            shockMult: 0.02,
            disciplineScore: 96,
            diagnosis: 'Pelajaran mahal berubah jadi sistem pertahanan permanen untuk masa depan portofolio.',
            playbookRule: 'Ukur risiko maksimum memakai skenario terburuk (tail risk), bukan volatilitas harian biasa.',
            linkedTheoryId: 'theory-0951',
          },
          {
            id: 'arb-k3-b',
            label: 'B',
            actionText: 'Catat rasio likuiditas harian sebelum masuk agar tidak lagi terjebak posisi terlalu besar',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            leverageMult: 0.4,
            shockMult: 0.02,
            disciplineScore: 88,
            diagnosis: 'Teknis dan tepat: membatasi ukuran posisi terhadap rata-rata nilai transaksi harian.',
            playbookRule: 'Pastikan seluruh posisi bisa dijual mulus dalam 1 sesi normal.',
            linkedTheoryId: 'theory-0841',
          },
          {
            id: 'arb-k3-c',
            label: 'C',
            actionText: 'Kembali trading saham tipis bermargin dengan janji "kali ini akan lebih cepat keluar"',
            outcome: 'risky',
            baseReturnPct: -2.4,
            leverageMult: -1.1,
            shockMult: -0.08,
            disciplineScore: 28,
            diagnosis: 'Pengulangan kesalahan: kecepatan klik tangan tidak bisa mengalahkan antrean ARB kosong.',
            playbookRule: 'Perbaiki aturan risiko, bukan mengandalkan refleks eksekusi.',
            linkedTheoryId: 'theory-0441',
          },
          {
            id: 'arb-k3-d',
            label: 'D',
            actionText: 'Tutup kerugian saham ini dengan membuka posisi margin besar di saham gorengan lain',
            outcome: 'trap',
            baseReturnPct: -5.6,
            leverageMult: -1.65,
            shockMult: -0.11,
            disciplineScore: 9,
            diagnosis: 'Menggandakan bahaya: memindahkan emosi ke instrumen berisiko lebih tinggi mempercepat kebangkrutan.',
            playbookRule: 'Jeda transaksi pasca-guncangan besar untuk memulihkan kejernihan berpikir.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
    ],
  },
  {
    id: 'mgn-dash-for-cash',
    shortTitle: 'Dash for Cash Lintas Aset',
    title: 'Jual Saham Sehat Demi Menutup Margin Call di Posisi Lain',
    categoryTag: 'Penularan Krisis',
    difficulty: 'Menengah',
    marketContext: 'Blue-Chip Likuid · Arus Keluar Institusi',
    whySummary:
      'Saat krisis likuiditas menghantam pasar, investor tidak menjual apa yang mereka ingin jual — mereka menjual apa yang BISA dijual. Saham blue-chip sehat ikut terbanting sementara karena berfungsi sebagai ATM kas tercepat.',
    cascadeMechanismText:
      'Posisi berisiko terkunci → institusi butuh kas seketika → saham likuid sehat dibuang → korelasi aset melonjak menuju +1,0 saat panik memuncak.',
    actionSummary:
      'Pahami bahwa penurunan tajam saham sehat akibat dash for cash bersifat sementara; jaga cadangan kas di luar ekuitas agar tidak ikut terpaksa menjual.',
    defaultParams: {
      leverageRatio: 1.75,
      initialShockPct: 20,
    },
    relatedTheoryIds: ['theory-0971', 'theory-0801', 'theory-0581', 'theory-0951'],
    causalSteps: [
      {
        id: 'dfc-s1',
        stepOrder: 1,
        stageTag: 'Retak Awal',
        shortLabel: 'Krisis Dimulai di Aset Pinggiran',
        title: 'Guncangan Kredit Muncul di Luar Saham Blue-Chip',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Awal tekanan terjadi di aset spekulatif atau obligasi berperingkat rendah yang kehilangan likuiditas lebih dulu.',
        leverageEffect:
          'Saham blue-chip masih tampak tenang sehingga banyak investor merasa aman dengan leverage moderat 1,75x.',
        behavioralTrap:
          'Mengira portofolio blue-chip kebal terhadap krisis likuiditas di segmen pasar lain.',
        visualCue: 'Harga blue-chip baru turun tipis sementara sinyal tekanan likuiditas mulai merayap naik.',
        linkedTheoryId: 'theory-0971',
      },
      {
        id: 'dfc-s2',
        stepOrder: 2,
        stageTag: 'ATM Kas',
        shortLabel: 'Blue-Chip Dipakai Jadi Sumber Kas',
        title: 'Penjualan Bukan Karena Fundamental, Melainkan Kebutuhan Tunai',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Untuk memenuhi Margin Call dan penarikan dana (redemption), manajer dana menjual aset paling likuid tanpa peduli valuasi.',
        leverageEffect:
          'Penurunan cepat menguji akun margin 1,75x mendekati ambang peringatan 35% ekuitas.',
        behavioralTrap:
          'Panik mengira ada skandal tersembunyi di emiten sehat hanya karena harganya jatuh serempak.',
        visualCue: 'Kurva harga melandai curam bersamaan dengan naiknya batang jual paksa dari institusi.',
        linkedTheoryId: 'theory-0801',
      },
      {
        id: 'dfc-s3',
        stepOrder: 3,
        stageTag: 'Korelasi 1',
        shortLabel: 'Semua Aset Jatuh Bersamaan',
        title: 'Puncak Dash for Cash Menghapus Diversifikasi Sesaat',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Gelombang deleveraging global memaksa hampir semua portofolio mengejar satu hal yang sama: uang tunai.',
        leverageEffect:
          'Di leverage tinggi (≥2,5x), saham blue-chip terbaik sekalipun tetap bisa memicu Margin Call dan forced sell.',
        behavioralTrap:
          'Menjual aset terbaik di titik paling terdiskon hanya untuk mengejar rasa nyaman emosional sesaat.',
        visualCue: 'Puncak volume forced sell bersamaan dengan titik terendah kurva harga dan ekuitas.',
        linkedTheoryId: 'theory-0581',
      },
      {
        id: 'dfc-s4',
        stepOrder: 4,
        stageTag: 'Pulih Cepat',
        shortLabel: 'Kualitas Memimpin Rebound Pertama',
        title: 'Begitu Likuiditas Cair, Blue-Chip Paling Cepat Kembali',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu kebutuhan kas institusi terpenuhi, modal kembali ke aset berkualitas tinggi yang sempat dijual terlalu murah.',
        leverageEffect:
          'Pemilik kas murni memanen diskon langka sementara akun yang terlalu ber-leverage sudah tersingkir di dasar.',
        behavioralTrap:
          'Terlambat membeli ulang karena menunggu seluruh berita ekonomi makro kembali sempurna.',
        visualCue: 'Harga memantul tajam kembali mendekati level awal sementara forced sell turun ke nol.',
        linkedTheoryId: 'theory-0951',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 5000, forcedSellIntensity: 0, liquidityNote: 'Blue-chip stabil & likuid' },
      { periodIndex: 1, label: 'H2', price: 4950, forcedSellIntensity: 3, liquidityNote: 'Aset pinggiran mulai terguncang' },
      { periodIndex: 2, label: 'H3', price: 4860, forcedSellIntensity: 8, liquidityNote: 'Volatilitas valas meningkat' },
      { periodIndex: 3, label: 'H4', price: 4720, forcedSellIntensity: 16, liquidityNote: 'Arus redemption reksadana awal' },
      { periodIndex: 4, label: 'H5', price: 4460, forcedSellIntensity: 34, liquidityNote: 'Institusi mulai jual blue-chip', eventTag: 'ATM Kas' },
      { periodIndex: 5, label: 'H6', price: 4200, forcedSellIntensity: 52, liquidityNote: 'Korelasi lintas aset mendekati 1' },
      { periodIndex: 6, label: 'H7', price: 3960, forcedSellIntensity: 68, liquidityNote: 'Margin Call ritel ikut terseret', eventTag: 'Tekanan Luas' },
      { periodIndex: 7, label: 'H8', price: 3760, forcedSellIntensity: 82, liquidityNote: 'Puncak dash for cash!', eventTag: 'Puncak Jual' },
      { periodIndex: 8, label: 'H9', price: 3680, forcedSellIntensity: 74, liquidityNote: 'Arus jual asing mulai jenuh' },
      { periodIndex: 9, label: 'H10', price: 3790, forcedSellIntensity: 48, liquidityNote: 'Likuiditas bank sentral menenangkan' },
      { periodIndex: 10, label: 'H11', price: 3980, forcedSellIntensity: 26, liquidityNote: 'Dana jangka panjang menyerap diskon' },
      { periodIndex: 11, label: 'H12', price: 4180, forcedSellIntensity: 12, liquidityNote: 'Blue-chip memimpin pantulan' },
      { periodIndex: 12, label: 'H13', price: 4420, forcedSellIntensity: 4, liquidityNote: 'Volume forced sell hampir nol', eventTag: 'Pulih' },
      { periodIndex: 13, label: 'H14', price: 4620, forcedSellIntensity: 0, liquidityNote: 'Kinerja laba inti tetap utuh' },
      { periodIndex: 14, label: 'H15', price: 4780, forcedSellIntensity: 0, liquidityNote: 'Aliran dana asing kembali masuk' },
      { periodIndex: 15, label: 'H16', price: 4920, forcedSellIntensity: 0, liquidityNote: 'Valuasi kembali seimbang' },
    ],
    checkpoints: [
      {
        id: 'dfc-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Emiten blue-chip sehat mendadak turun cepat ke Rp4.460 tanpa satu pun berita buruk internal',
        brokerNotice: 'Rasio ekuitas mulai menyusut; rumor global memicu pencairan dana besar-besaran.',
        options: [
          {
            id: 'dfc-k1-a',
            label: 'A',
            actionText: 'Turunkan leverage segera & pertahankan porsi inti dengan kas penuh sambil siapkan daftar beli diskon',
            outcome: 'optimal',
            baseReturnPct: 4.1,
            leverageMult: 0.75,
            shockMult: -0.02,
            disciplineScore: 96,
            diagnosis: 'Cerdas: menghilangkan risiko likuidasi paksa sehingga Anda bebas memanfaatkan panic selling.',
            playbookRule: 'Ubah posisi blue-chip dari utang menjadi tunai ketika krisis likuiditas mulai merembet.',
            linkedTheoryId: 'theory-0971',
          },
          {
            id: 'dfc-k1-b',
            label: 'B',
            actionText: 'Cek apakah kinerja bisnis & dividen berubah atau murni tekanan arus jual paksa asing',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            leverageMult: 0.45,
            shockMult: -0.02,
            disciplineScore: 89,
            diagnosis: 'Tenang dan analitis: kunci membedakan salah harga sementara dari kerusakan fundamental.',
            playbookRule: 'Selalu pisahkan krisis likuiditas dari krisis solvabilitas emiten.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'dfc-k1-c',
            label: 'C',
            actionText: 'Menjual habis seluruh saham sehat karena takut berita buruk rahasia akan rilis besok',
            outcome: 'risky',
            baseReturnPct: -2.0,
            leverageMult: -0.8,
            shockMult: -0.06,
            disciplineScore: 38,
            diagnosis: 'Bias panik: keluar dari aset terbaik di tengah dash for cash sering berujung membeli kembali jauh lebih mahal.',
            playbookRule: 'Jangan ikut panik tanpa bukti perubahan negatif pada neraca perusahaan.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'dfc-k1-d',
            label: 'D',
            actionText: 'Naikkan leverage ke 3x karena "blue-chip tidak mungkin turun lebih dalam lagi"',
            outcome: 'trap',
            baseReturnPct: -5.4,
            leverageMult: -1.65,
            shockMult: -0.14,
            disciplineScore: 10,
            diagnosis: 'Overconfidence: bahkan saham terbaik pun bisa jatuh 25–30% saat gelombang likuidasi global.',
            playbookRule: 'Jangan pernah mengandalkan label blue-chip sebagai pengganti manajemen leverage.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'dfc-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Puncak dash for cash di Rp3.760 · seluruh indeks memerah serentak dengan volume jual raksasa',
        brokerNotice: 'Korelasi antar-sektor mendekati +1,0; hanya uang tunai yang tidak bergerak turun.',
        options: [
          {
            id: 'dfc-k2-a',
            label: 'A',
            actionText: 'Mulai cicil bertahap (1/3 porsi) memakai kas murni tanpa utang di saham inti berkualitas',
            outcome: 'optimal',
            baseReturnPct: 4.5,
            leverageMult: 0.7,
            shockMult: 0.03,
            disciplineScore: 97,
            diagnosis: 'Timing disiplin: membeli saham sehat dari penjual terpaksa dengan kas penuh memberi rasio imbal hasil sangat unggul.',
            playbookRule: 'Saat krisis likuiditas memuncak, cicil bertahap dengan kas dingin dan tanpa margin.',
            linkedTheoryId: 'theory-0951',
          },
          {
            id: 'dfc-k2-b',
            label: 'B',
            actionText: 'Tunggu satu konfirmasi volume forced sell menurun sambil menjaga cadangan kas tetap aman',
            outcome: 'prudent',
            baseReturnPct: 3.1,
            leverageMult: 0.45,
            shockMult: 0.02,
            disciplineScore: 88,
            diagnosis: 'Sangat aman: mengorbankan sedikit harga terbawah demi kepastian tekanan jual mulai reda.',
            playbookRule: 'Membeli sedikit setelah titik terendah jauh lebih tenang daripada menebak pisau jatuh.',
            linkedTheoryId: 'theory-0801',
          },
          {
            id: 'dfc-k2-c',
            label: 'C',
            actionText: 'Jual rugi seluruh blue-chip di Rp3.760 lalu simpan semuanya di deposito selama bertahun-tahun',
            outcome: 'risky',
            baseReturnPct: -2.4,
            leverageMult: -0.9,
            shockMult: -0.05,
            disciplineScore: 34,
            diagnosis: 'Menjual tepat di puncak ketakutan mengunci rugi dan melewatkan fase rebound tercepat.',
            playbookRule: 'Hindari perubahan drastis alokasi portofolio tepat saat emosi ketakutan memuncak.',
            linkedTheoryId: 'theory-0401',
          },
          {
            id: 'dfc-k2-d',
            label: 'D',
            actionText: 'All-in margin penuh di Rp3.760 untuk mengejar pantulan instan besok pagi',
            outcome: 'trap',
            baseReturnPct: -5.1,
            leverageMult: -1.6,
            shockMult: -0.12,
            disciplineScore: 12,
            diagnosis: 'Mengganti strategi sehat dengan taruhan rapuh: gelombang jual kedua saja bisa melikuidasi akun.',
            playbookRule: 'Jangan pernah menggunakan leverage tinggi ketika volatilitas harian belum mereda.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
      {
        id: 'dfc-k3',
        code: 'K3',
        periodIndex: 12,
        headline: 'Harga blue-chip pulih cepat ke Rp4.420 sementara banyak saham lapis bawah masih terkapar',
        brokerNotice: 'Likuiditas pasar kembali normal; arus dana institusi berbalik masuk.',
        options: [
          {
            id: 'dfc-k3-a',
            label: 'A',
            actionText: 'Rebalancing disiplin: sisihkan kembali cadangan kas strategis agar siap menghadapi krisis berikutnya',
            outcome: 'optimal',
            baseReturnPct: 3.6,
            leverageMult: 0.5,
            shockMult: 0.02,
            disciplineScore: 95,
            diagnosis: 'Sempurna: siklus krisis selesai dan Anda kembali memiliki bantalan kas segar untuk peluang masa depan.',
            playbookRule: 'Bangun kembali cadangan likuiditas di saat pasar tenang, bukan saat krisis sudah pecah.',
            linkedTheoryId: 'theory-0971',
          },
          {
            id: 'dfc-k3-b',
            label: 'B',
            actionText: 'Pertahankan posisi inti berkualitas tanpa menambah utang berlebihan',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            leverageMult: 0.35,
            shockMult: 0.02,
            disciplineScore: 89,
            diagnosis: 'Konsisten: membiarkan compounding berjalan mulus di perusahaan sehat.',
            playbookRule: 'Disiplin bebas utang menjaga portofolio tetap kokoh lintas rezim pasar.',
            linkedTheoryId: 'theory-0491',
          },
          {
            id: 'dfc-k3-c',
            label: 'C',
            actionText: 'Menjual semua saham inti untuk mengejar saham berisiko yang belum pulih',
            outcome: 'risky',
            baseReturnPct: -1.8,
            leverageMult: -0.7,
            shockMult: -0.05,
            disciplineScore: 36,
            diagnosis: 'Salah rotasi: saham yang belum pulih sering kali memang memiliki masalah fundamental atau repo.',
            playbookRule: 'Jangan menukar aset pemenang berkualitas dengan aset lemah hanya karena tertinggal.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'dfc-k3-d',
            label: 'D',
            actionText: 'Menganggap krisis sudah berlalu selamanya dan kembali mengagunkan seluruh portofolio',
            outcome: 'trap',
            baseReturnPct: -4.8,
            leverageMult: -1.5,
            shockMult: -0.1,
            disciplineScore: 10,
            diagnosis: 'Amnesia pasar: krisis likuiditas selalu berulang dengan pemicu berbeda.',
            playbookRule: 'Siapkan struktur portofolio tahan banting sebelum siklus euphoria berikutnya memuncak.',
            linkedTheoryId: 'theory-0581',
          },
        ],
      },
    ],
  },
  {
    id: 'mgn-post-capitulation-cash',
    shortTitle: 'Kas Tunai & Kapitulasi',
    title: 'Menjadi Pembeli Tanpa Utang Saat Gelombang Forced Sell Berakhir',
    categoryTag: 'Keunggulan Kas Tunai',
    difficulty: 'Lanjutan',
    marketContext: 'Pasca-Kapitulasi · Peluang Kontrarian',
    whySummary:
      'Sisi lain dari Margin Call adalah terciptanya diskon sementara bagi investor yang disiplin memegang kas tanpa utang. Namun kuncinya adalah sabar menunggu indikator kelelahan jual paksa agar tidak tersapu terlalu cepat.',
    cascadeMechanismText:
      'Akun margin terpaksa menjual di bawah nilai wajar → rasio ekuitas pemain kas tetap 100% → saat volume forced sell turun 3 periode berturut, asimetri risiko-imbal hasil berbalik menguntungkan.',
    actionSummary:
      'Gunakan posisi kas 1,0x untuk memiliki fleksibilitas waktu. Petakan tanda akhir forced sell: lonjakan volume ekstrem yang gagal menekan harga lebih rendah lagi.',
    defaultParams: {
      leverageRatio: 1.0,
      initialShockPct: 25,
    },
    relatedTheoryIds: ['theory-0911', 'theory-0901', 'theory-1081', 'theory-0491'],
    causalSteps: [
      {
        id: 'cap-s1',
        stepOrder: 1,
        stageTag: 'Sabar Tunai',
        shortLabel: 'Ekuitas 100% Kebal Margin Call',
        title: 'Mengapa Kas Penuh Memberi Keunggulan Waktu',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Tanpa fasilitas utang, penurunan harga sementara tidak pernah memaksa broker menutup posisi Anda di dasar pasar.',
        leverageEffect:
          'Pada leverage 1,0x (tunai), rasio ekuitas selalu 100% — garis Margin Call dan Forced Sell tidak akan pernah tersentuh.',
        behavioralTrap:
          'Merasa "ketinggalan kereta" saat pasar naik kencang karena menolak memakai margin.',
        visualCue: 'Kurva ekuitas tetap datar aman di 100% hijau meski harga mulai bergejolak.',
        linkedTheoryId: 'theory-0491',
      },
      {
        id: 'cap-s2',
        stepOrder: 2,
        stageTag: 'Pembersihan',
        shortLabel: 'Biarkan Akun Utang Selesai Dibuang',
        title: 'Mengenali Puncak Forced Sell vs Pantulan Palsu',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Di tengah gelombang likuidasi, pantulan singkat sering kali hanyalah jeda sebelum broker mengeksekusi sisa akun margin pada sesi berikutnya.',
        leverageEffect:
          'Menambah leverage di tahap ini merusak keuntungan kas tunai dan menyeret Anda masuk ke jebakan yang sama.',
        behavioralTrap:
          'Prematur all-in di penurunan pertama karena merasa sudah "hemat" dibanding harga puncak.',
        visualCue: 'Batang forced sell masih meninggi dan harga masih mencetak titik terendah baru.',
        linkedTheoryId: 'theory-0901',
      },
      {
        id: 'cap-s3',
        stepOrder: 3,
        stageTag: 'Divergensi',
        shortLabel: 'Volume Tinggi, Harga Tidak Lagi Jebol',
        title: 'Tanda Kapitulasi Asli yang Diserap Pembeli Jangka Panjang',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Ketika penjualan paksa terakhir bertemu permintaan tunai tebal, harga membentuk ekor bawah kuat dan berhenti turun lebih dalam.',
        leverageEffect:
          'Entri bertahap tanpa utang memungkinkan Anda bertahan meski pasar bergerak menyamping berminggu-minggu.',
        behavioralTrap:
          'Berubah jadi terlalu pesimis sehingga menolak membeli meski tekanan likuidasi jelas mereda.',
        visualCue: 'Batang forced sell turun drastis sementara kurva harga mulai berbalik mendatar ke atas.',
        linkedTheoryId: 'theory-0911',
      },
      {
        id: 'cap-s4',
        stepOrder: 4,
        stageTag: 'Panen Tenang',
        shortLabel: 'Pemulihan Sehat Tanpa Risiko Likuidasi',
        title: 'Asimetri Imbal Hasil Maksimal dari Disiplin Struktur Modal',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Begitu pasokan jual paksa lenyap, kenaikan permintaan moderat saja cukup mengangkat harga kembali mendekati nilai wajar.',
        leverageEffect:
          'Menggabungkan diskon pasca-likuidasi dan rasio utang nol menjaga pertumbuhan portofolio jangka panjang tetap mulus.',
        behavioralTrap:
          'Lupa mengunci sebagian profit ketika harga kembali ke wilayah valuasi normal.',
        visualCue: 'Harga pulih mantap dengan volume normal dan rasio ekuitas aman sempurna.',
        linkedTheoryId: 'theory-1081',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', price: 3200, forcedSellIntensity: 2, liquidityNote: 'Awal tekanan margin sektor' },
      { periodIndex: 1, label: 'H2', price: 3040, forcedSellIntensity: 10, liquidityNote: 'Koreksi berlanjut' },
      { periodIndex: 2, label: 'H3', price: 2820, forcedSellIntensity: 22, liquidityNote: 'Rumor haircut agunan' },
      { periodIndex: 3, label: 'H4', price: 2620, forcedSellIntensity: 40, liquidityNote: 'Margin Call tahap awal' },
      { periodIndex: 4, label: 'H5', price: 2410, forcedSellIntensity: 62, liquidityNote: 'Gelombang jual paksa #1', eventTag: 'Gelombang #1' },
      { periodIndex: 5, label: 'H6', price: 2510, forcedSellIntensity: 46, liquidityNote: 'Pantulan palsu singkat' },
      { periodIndex: 6, label: 'H7', price: 2260, forcedSellIntensity: 78, liquidityNote: 'Gelombang jual paksa #2' },
      { periodIndex: 7, label: 'H8', price: 2050, forcedSellIntensity: 94, liquidityNote: 'Puncak kapitulasi ekstrem!', eventTag: 'Kapitulasi' },
      { periodIndex: 8, label: 'H9', price: 2030, forcedSellIntensity: 68, liquidityNote: 'Harga berhenti jebol meski jual besar' },
      { periodIndex: 9, label: 'H10', price: 2110, forcedSellIntensity: 38, liquidityNote: 'Penyerapan tunai konsisten', eventTag: 'Divergensi' },
      { periodIndex: 10, label: 'H11', price: 2220, forcedSellIntensity: 18, liquidityNote: 'Forced sell tinggal sisa kecil' },
      { periodIndex: 11, label: 'H12', price: 2360, forcedSellIntensity: 6, liquidityNote: 'Arus beli sehat mengambil alih' },
      { periodIndex: 12, label: 'H13', price: 2520, forcedSellIntensity: 2, liquidityNote: 'Tren naik awal terbentuk', eventTag: 'Pulih Sehat' },
      { periodIndex: 13, label: 'H14', price: 2690, forcedSellIntensity: 0, liquidityNote: 'Kembali mendekati nilai tengah' },
      { periodIndex: 14, label: 'H15', price: 2860, forcedSellIntensity: 0, liquidityNote: 'Sentimen berangsur optimis' },
      { periodIndex: 15, label: 'H16', price: 3020, forcedSellIntensity: 0, liquidityNote: 'Rebound tuntas pasca-deleveraging' },
    ],
    checkpoints: [
      {
        id: 'cap-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Gelombang forced sell #1 menekan harga ke Rp2.410; beberapa forum berteriak "saatnya serok!"',
        brokerNotice: 'Anda sedang memegang kas tunai penuh (1,0x) tanpa beban utang sedikit pun.',
        options: [
          {
            id: 'cap-k1-a',
            label: 'A',
            actionText: 'Tahan sebagian besar kas & baru uji posisi kecil (maks 20% target) sambil menunggu gelombang #2',
            outcome: 'optimal',
            baseReturnPct: 4.0,
            leverageMult: 0.7,
            shockMult: 0.02,
            disciplineScore: 96,
            diagnosis: 'Sabar dan presisi: menjaga amunisi terbaik ketika forced sell belum benar-benar habis.',
            playbookRule: 'Pada fase deleveraging aktif, sisakan porsi kas utama untuk konfirmasi akhir kapitulasi.',
            linkedTheoryId: 'theory-0901',
          },
          {
            id: 'cap-k1-b',
            label: 'B',
            actionText: 'Pantau tren penurunan volume forced sell dan fundamental neraca tanpa tergesa masuk',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            leverageMult: 0.45,
            shockMult: 0.02,
            disciplineScore: 88,
            diagnosis: 'Sangat tenang: tidak terprovokasi FOMO ketika diskon lebih baik mungkin segera tiba.',
            playbookRule: 'Menunggu bukti lebih baik daripada menjadi likuiditas bagi penjual terpaksa.',
            linkedTheoryId: 'theory-0491',
          },
          {
            id: 'cap-k1-c',
            label: 'C',
            actionText: 'Habiskan 100% kas hari ini juga di Rp2.410 karena mengira harga sudah terlalu murah',
            outcome: 'risky',
            baseReturnPct: -1.9,
            leverageMult: -0.6,
            shockMult: -0.05,
            disciplineScore: 40,
            diagnosis: 'Kehabisan peluru terlalu dini: meski aman dari margin call, Anda gagal mengoptimalkan diskon gelombang #2.',
            playbookRule: 'Bagi entri kontrarian minimal ke 3 tahap terpisah.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'cap-k1-d',
            label: 'D',
            actionText: 'Aktifkan margin 3x untuk serok besar di gelombang jual paksa pertama',
            outcome: 'trap',
            baseReturnPct: -6.0,
            leverageMult: -1.8,
            shockMult: -0.15,
            disciplineScore: 8,
            diagnosis: 'Melepaskan satu-satunya keunggulan Anda (kas tunai) dan ikut menjadi korban Margin Call di gelombang #2.',
            playbookRule: 'Jangan pernah menggunakan leverage tinggi untuk menangkap saham yang masih dilikuidasi.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
      {
        id: 'cap-k2',
        code: 'K2',
        periodIndex: 9,
        headline: 'Forced sell anjlok dari puncak 94 ke 38 sementara harga bertahan mantap di atas Rp2.030',
        brokerNotice: 'Penjual terpaksa mulai kehabisan barang dan pembeli kas mulai mendominasi.',
        options: [
          {
            id: 'cap-k2-a',
            label: 'A',
            actionText: 'Masuk bertahap porsi inti dengan 100% kas tunai sekarang saat divergensi kapitulasi terkonfirmasi',
            outcome: 'optimal',
            baseReturnPct: 4.7,
            leverageMult: 0.65,
            shockMult: 0.04,
            disciplineScore: 98,
            diagnosis: 'Eksekusi buku teks: memperoleh rasio risiko-imbal hasil optimal tepat setelah forced sell mereda.',
            playbookRule: 'Kombinasi "volume forced sell turun tajam + harga berhenti jebol" adalah sinyal akumulasi terkuat.',
            linkedTheoryId: 'theory-0911',
          },
          {
            id: 'cap-k2-b',
            label: 'B',
            actionText: 'Tambah 1/3 lagi dan simpan 1/3 terakhir untuk konfirmasi penembusan Rp2.250',
            outcome: 'prudent',
            baseReturnPct: 3.4,
            leverageMult: 0.45,
            shockMult: 0.03,
            disciplineScore: 90,
            diagnosis: 'Rapi dan seimbang: tetap terlindungi seandainya ada sisa guncangan kecil lagi.',
            playbookRule: 'Gunakan konfirmasi bertingkat agar keyakinan selalu sejalan dengan data pasar.',
            linkedTheoryId: 'theory-0951',
          },
          {
            id: 'cap-k2-c',
            label: 'C',
            actionText: 'Tetap takut masuk karena trauma melihat berita merah di seluruh media pekan lalu',
            outcome: 'risky',
            baseReturnPct: -1.7,
            leverageMult: -0.5,
            shockMult: -0.02,
            disciplineScore: 36,
            diagnosis: 'Biaya kesempatan: media biasanya paling pesimis tepat saat pembersihan utang selesai.',
            playbookRule: 'Gunakan data arus jual paksa yang objektif, bukan nada emosional berita utama.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'cap-k2-d',
            label: 'D',
            actionText: 'Menjadikan rebound awal alasan untuk langsung memaksimalkan limit margin 3,5x',
            outcome: 'trap',
            baseReturnPct: -4.9,
            leverageMult: -1.6,
            shockMult: -0.11,
            disciplineScore: 12,
            diagnosis: 'Serakah di waktu yang salah: satu ayunan balik tipis saja mampu memicu Margin Call kilat.',
            playbookRule: 'Biarkan diskon harga bekerja untuk Anda tanpa merusaknya lewat utang ekstrem.',
            linkedTheoryId: 'theory-1081',
          },
        ],
      },
      {
        id: 'cap-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'Harga kembali pulih ke Rp2.690 (+32% dari titik kapitulasi) dengan sentimen pasar membaik',
        brokerNotice: 'Rasio utang pasar kembali tenang; trader lama mulai kembali melirik margin.',
        options: [
          {
            id: 'cap-k3-a',
            label: 'A',
            actionText: 'Amankan sebagian keuntungan dan pulihkan cadangan kas strategis untuk siklus koreksi berikutnya',
            outcome: 'optimal',
            baseReturnPct: 3.7,
            leverageMult: 0.45,
            shockMult: 0.02,
            disciplineScore: 95,
            diagnosis: 'Siklus sempurna: profit terkunci, struktur modal tetap bersih, dan siap memanfaatkan peluang masa depan.',
            playbookRule: 'Isi ulang cadangan kas ketika euforia kembali muncul, bukan saat krisis meledak.',
            linkedTheoryId: 'theory-0491',
          },
          {
            id: 'cap-k3-b',
            label: 'B',
            actionText: 'Kawal posisi inti bebas utang dengan trailing stop wajar selama fundamental tetap tumbuh',
            outcome: 'prudent',
            baseReturnPct: 3.0,
            leverageMult: 0.35,
            shockMult: 0.02,
            disciplineScore: 89,
            diagnosis: 'Disiplin: menjaga potensi kenaikan lebih lanjut tanpa risiko likuidasi paksa.',
            playbookRule: 'Trailing stop mengamankan hasil kerja keras dari pembalikan tren tak terduga.',
            linkedTheoryId: 'theory-1491',
          },
          {
            id: 'cap-k3-c',
            label: 'C',
            actionText: 'Baru mulai berencana menggunakan margin karena yakin pasar sudah "pasti aman naik"',
            outcome: 'risky',
            baseReturnPct: -2.2,
            leverageMult: -0.9,
            shockMult: -0.06,
            disciplineScore: 30,
            diagnosis: 'Paradoks risiko: keinginan berutang justru memuncak ketika margin of safety sudah jauh menipis.',
            playbookRule: 'Hindari menaikkan risiko saat harga sudah melambung jauh dari area kapitulasi.',
            linkedTheoryId: 'theory-0581',
          },
          {
            id: 'cap-k3-d',
            label: 'D',
            actionText: 'Gunakan keuntungan ini sebagai jaminan margin penuh demi mengejar dua kali lipat lagi',
            outcome: 'trap',
            baseReturnPct: -5.2,
            leverageMult: -1.6,
            shockMult: -0.1,
            disciplineScore: 10,
            diagnosis: 'Jebakan piramida terbalik: menumpuk leverage dari profit semu membuat koreksi normal menghapus seluruh hasil.',
            playbookRule: 'Kunci profit nyata ke aset aman, jangan diagunkan kembali secara agresif.',
            linkedTheoryId: 'theory-0961',
          },
        ],
      },
    ],
  },
];

export function getMarginScenarioById(id: string): MarginCallScenario {
  return (
    MARGIN_CALL_SCENARIOS.find((s) => s.id === id) ?? MARGIN_CALL_SCENARIOS[0]
  );
}

export function computeMarginCallSummary(
  scenario: MarginCallScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: MarginCallParams
): MarginCallRunSummary {
  const safeLeverage = clamp(Math.round(params.leverageRatio * 4) / 4, 1.0, 4.0);
  const safeShock = clamp(Math.round(params.initialShockPct), 10, 45);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  const p0 = scenario.timeline[0].price;
  const shockScale = clamp(safeShock / Math.max(10, scenario.defaultParams.initialShockPct), 0.5, 1.75);
  const startingEquity = 100;
  const initialExposure = startingEquity * safeLeverage;
  const debtValue = round2(startingEquity * (safeLeverage - 1));

  // Price thresholds for Margin Call (equity <= 35%, LTV >= 65%) and Forced Sell (equity <= 20%, LTV >= 80%)
  const ltvMc = 1 - MARGIN_CALL_EQUITY_THRESHOLD_PCT / 100; // 0.65
  const ltvFs = 1 - FORCED_SELL_EQUITY_THRESHOLD_PCT / 100; // 0.80
  const hasDebt = debtValue > 0.01;
  const marginCallPrice = hasDebt
    ? Math.round((p0 * (safeLeverage - 1)) / (safeLeverage * ltvMc))
    : 0;
  const forcedSellPrice = hasDebt
    ? Math.round((p0 * (safeLeverage - 1)) / (safeLeverage * ltvFs))
    : 0;

  const dropToMarginCallPct = hasDebt
    ? round2(Math.max(0, (1 - marginCallPrice / p0) * 100))
    : 100;
  const dropToForcedSellPct = hasDebt
    ? round2(Math.max(0, (1 - forcedSellPrice / p0) * 100))
    : 100;

  const simulatedTimeline: SimulatedMarginPoint[] = scenario.timeline.map((pt) => {
    const delta = pt.price - p0;
    const adjustedDelta = delta < 0 ? delta * shockScale : delta;
    const simulatedPrice = Math.round(Math.max(p0 * 0.12, p0 + adjustedDelta));
    const positionValue = round2(initialExposure * (simulatedPrice / Math.max(1, p0)));
    const equityValue = round2(Math.max(0, positionValue - debtValue));
    const equityRatioPct =
      positionValue > 0
        ? round2(clamp((equityValue / positionValue) * 100, 0, 100))
        : 0;
    const ltvPct =
      positionValue > 0 && hasDebt
        ? round2(clamp((debtValue / positionValue) * 100, 0, 150))
        : 0;
    const status: MarginAccountStatus = !hasDebt
      ? 'safe'
      : equityRatioPct <= FORCED_SELL_EQUITY_THRESHOLD_PCT
        ? 'forced_sell'
        : equityRatioPct <= MARGIN_CALL_EQUITY_THRESHOLD_PCT
          ? 'margin_call'
          : 'safe';

    return {
      ...pt,
      simulatedPrice,
      positionValue,
      debtValue,
      equityValue,
      equityRatioPct,
      ltvPct,
      status,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];
  const firstMarginCallIdxRaw = simulatedTimeline.findIndex((p) => p.status === 'margin_call' || p.status === 'forced_sell');
  const firstForcedSellIdxRaw = simulatedTimeline.findIndex((p) => p.status === 'forced_sell');
  const firstMarginCallIdx = firstMarginCallIdxRaw >= 0 ? firstMarginCallIdxRaw : null;
  const firstForcedSellIdx = firstForcedSellIdxRaw >= 0 ? firstForcedSellIdxRaw : null;

  const minEquityRatioPct = round2(
    Math.min(...simulatedTimeline.map((p) => p.equityRatioPct))
  );

  const drawdownFromStartPct = round2(clamp(startingEquity - currentPt.equityValue, 0, 100));
  const recoveryNeededPct =
    currentPt.equityValue <= 0.1
      ? 999
      : currentPt.equityValue >= startingEquity
        ? 0
        : round2((startingEquity / currentPt.equityValue - 1) * 100);

  let peakForcedSellIdx = 0;
  let maxForcedSellVal = -1;
  let totalForcedSellPressure = 0;
  for (const pt of simulatedTimeline) {
    totalForcedSellPressure += pt.forcedSellIntensity;
    if (pt.forcedSellIntensity > maxForcedSellVal) {
      maxForcedSellVal = pt.forcedSellIntensity;
      peakForcedSellIdx = pt.periodIndex;
    }
  }

  const verdict: MarginVerdict =
    currentPt.status === 'forced_sell'
      ? 'likuidasi_paksa'
      : currentPt.status === 'margin_call'
        ? 'zona_margin_call'
        : 'aman_terkendali';

  const isOverIdxLimit = safeLeverage > 2.0;

  const riskScore = Math.round(
    clamp(
      (hasDebt ? ((100 - currentPt.equityRatioPct) / 80) * 62 : 12) +
        (safeLeverage - 1) * 11 +
        (currentPt.forcedSellIntensity / 100) * 18,
      6,
      99
    )
  );

  // Leverage amplifies downside/upside differences between disciplined exits and reckless holding
  const calcOptionReturn = (opt: MarginCheckpointOption): number =>
    round2(
      opt.baseReturnPct +
        (safeLeverage - scenario.defaultParams.leverageRatio) * opt.leverageMult +
        (safeShock - scenario.defaultParams.initialShockPct) * opt.shockMult
    );

  const checkpointEvals: EvaluatedMarginDecision[] = scenario.checkpoints.map((cp) => {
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
    currentPrice: currentPt.simulatedPrice,
    currentEquityValue: currentPt.equityValue,
    currentDebtValue: debtValue,
    currentPositionValue: currentPt.positionValue,
    currentEquityRatioPct: currentPt.equityRatioPct,
    currentLtvPct: currentPt.ltvPct,
    currentStatus: currentPt.status,
    marginCallPrice,
    forcedSellPrice,
    dropToMarginCallPct,
    dropToForcedSellPct,
    firstMarginCallIdx,
    firstForcedSellIdx,
    minEquityRatioPct,
    drawdownFromStartPct,
    recoveryNeededPct,
    peakForcedSellIdx,
    totalForcedSellPressure,
    isOverIdxLimit,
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

export function createDefaultMarginCallLabState(): MarginCallLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, MarginCaseProgress> = {};
  for (const s of MARGIN_CALL_SCENARIOS) {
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
    activeScenarioId: MARGIN_CALL_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadMarginCallLabState(): MarginCallLabLocalState {
  const fallback = createDefaultMarginCallLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(MARGIN_CALL_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MarginCallLabLocalState>;
    const merged: Record<string, MarginCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of MARGIN_CALL_SCENARIOS) {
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
              leverageRatio:
                typeof entry.params?.leverageRatio === 'number'
                  ? clamp(Math.round(entry.params.leverageRatio * 4) / 4, 1.0, 4.0)
                  : s.defaultParams.leverageRatio,
              initialShockPct:
                typeof entry.params?.initialShockPct === 'number'
                  ? clamp(Math.round(entry.params.initialShockPct), 10, 45)
                  : s.defaultParams.initialShockPct,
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
    const validActive = MARGIN_CALL_SCENARIOS.some(
      (s) => s.id === parsed.activeScenarioId
    )
      ? (parsed.activeScenarioId as string)
      : MARGIN_CALL_SCENARIOS[0].id;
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

export function saveMarginCallLabState(state: MarginCallLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MARGIN_CALL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function updateScenarioProgress(
  state: MarginCallLabLocalState,
  scenarioId: string,
  updater: (
    prev: MarginCaseProgress,
    scenario: MarginCallScenario
  ) => MarginCaseProgress
): MarginCallLabLocalState {
  const scenario = getMarginScenarioById(scenarioId);
  const existing =
    state.scenarios[scenario.id] ??
    createDefaultMarginCallLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: MarginCallLabLocalState = {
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
  saveMarginCallLabState(next);
  return next;
}

export function setMarginPlayhead(
  state: MarginCallLabLocalState,
  scenarioId: string,
  playheadIndex: number
): MarginCallLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
  }));
}

export function setMarginCausalStep(
  state: MarginCallLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): MarginCallLabLocalState {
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

export function recordMarginDecision(
  state: MarginCallLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): MarginCallLabLocalState {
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

export function updateMarginParams(
  state: MarginCallLabLocalState,
  scenarioId: string,
  patch: Partial<MarginCallParams>
): MarginCallLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    params: {
      leverageRatio:
        typeof patch.leverageRatio === 'number'
          ? clamp(Math.round(patch.leverageRatio * 4) / 4, 1.0, 4.0)
          : prev.params.leverageRatio,
      initialShockPct:
        typeof patch.initialShockPct === 'number'
          ? clamp(Math.round(patch.initialShockPct), 10, 45)
          : prev.params.initialShockPct,
    },
  }));
}

export function updateMarginReflection(
  state: MarginCallLabLocalState,
  scenarioId: string,
  note: string
): MarginCallLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    reflectionNote: note.slice(0, 400),
  }));
}

export function resetMarginScenario(
  state: MarginCallLabLocalState,
  scenarioId: string
): MarginCallLabLocalState {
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
