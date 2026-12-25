export type OvertradingVerdict = 'sehat_efisien' | 'friksi_meningkat' | 'erosi_berat';
export type OvertradingActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export const INITIAL_CAPITAL_IDR = 100_000_000;

export interface OvertradingParams {
  turnoverPctPerYear: number; // 10 to 600 (%)
  roundTripFrictionPct: number; // 0.2 to 2.0 (%)
}

export interface OvertradingCascadeStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartY: number; // 1..10
  highlightEndY: number; // 1..10
  whyItHappens: string;
  erosionMechanism: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface OvertradingActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  habitLabel: string;
  stance: 'calm_rebalance' | 'monthly_cap' | 'blind_hold' | 'impulsive_churn';
  outcome: OvertradingActionOutcome;
  turnoverMultiplier: number; // scales user's turnover
  behaviorGapMultiplier: number; // scales scenario behavior gap
  bonusAnnualAlphaPct: number; // small discipline edge (positive or negative)
  disciplineScore: number;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
}

export interface OvertradingScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  investorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  momentThoughtText: string;
  tenYearRealityText: string;
  whySummary: string;
  actionSummary: string;
  grossAnnualReturnPct: number;
  baseBehaviorGapAnnualPct: number;
  defaultParams: OvertradingParams;
  relatedTheoryIds: string[];
  cascadeSteps: OvertradingCascadeStep[]; // length 4
  actions: OvertradingActionChoice[]; // length 4
}

export interface OvertradingYearPoint {
  year: number; // 1..10
  label: string; // T1..T10
  grossWealthIdr: number;
  feeOnlyWealthIdr: number;
  activeWealthIdr: number;
  disciplinedWealthIdr: number;
}

export interface SimulatedOvertradingActionEval {
  action: OvertradingActionChoice;
  finalWealthIdr: number;
  totalReturnPct: number;
  annualNetReturnPct: number;
  annualFeeDragPct: number;
  annualBehaviorGapPct: number;
  totalErosionVsGrossIdr: number;
  yearlyWealthIdr: number[]; // length 10 (T1..T10)
}

export interface OvertradingSimulationOutput {
  annualFeeTaxDragPct: number;
  annualBehaviorGapPct: number;
  annualTotalDragPct: number;
  annualNetReturnPct: number;
  verdict: OvertradingVerdict;
  years: OvertradingYearPoint[];
  finalGrossIdr: number;
  finalActiveIdr: number;
  finalDisciplinedIdr: number;
  totalFeeTaxDragIdr: number;
  totalBehaviorGapIdr: number;
  totalLostIdr: number;
  lostShareOfGrossPct: number;
  evaluations: SimulatedOvertradingActionEval[];
  selectedEvaluation: SimulatedOvertradingActionEval;
  optimalEvaluation: SimulatedOvertradingActionEval;
  trapEvaluation: SimulatedOvertradingActionEval;
  disciplineEdgeIdr: number;
}

export interface OvertradingCaseProgress {
  scenarioId: string;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  selectedActionId: string | null;
  params: OvertradingParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface OvertradingLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, OvertradingCaseProgress>;
  updatedAtIso: string;
}

export const OVERTRADING_STORAGE_KEY = 'wealthrio.theory-hub.overtrading-lab.v1';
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

export const OVERTRADING_SCENARIOS: OvertradingScenario[] = [
  {
    id: 'ot-fee-tax-drag',
    title: 'Erosi Overtrading & Fee/Tax Drag (Beli–Jual Tiap Pekan)',
    shortTitle: 'Fee & Tax Drag',
    categoryTag: 'Turnover Tinggi · Kebocoran Senyap',
    investorContext: 'Modal Awal Rp100 Juta · Cek Aplikasi Setiap Jam',
    difficulty: 'PEMULA',
    momentThoughtText: '“Cuma fee broker + pajak + spread 0,75% sekali putar, kecil banget dibanding target untung +5%.”',
    tenYearRealityText: 'Diputar 4,2× per tahun, biaya 0,75% berubah menjadi kebocoran −3,15%/tahun plus salah waktu yang memakan puluhan juta rupiah.',
    whySummary:
      'Otak manusia menilai biaya transaksi per satu klik (terlihat kecil), bukan secara majemuk sepanjang 10 tahun. Setiap rupiah yang hilang hari ini juga kehilangan seluruh potensi pertumbuhannya selama sisa periode investasi.',
    actionSummary:
      'Batasi frekuensi transaksi dengan aturan jeda 48 jam, pantau portofolio secara mingguan/bulanan, dan prioritaskan kualitas alokasi daripada kesibukan layar.',
    grossAnnualReturnPct: 11.5,
    baseBehaviorGapAnnualPct: 2.6,
    defaultParams: {
      turnoverPctPerYear: 420,
      roundTripFrictionPct: 0.75,
    },
    relatedTheoryIds: [
      'theory-0441', // Overconfidence & Turnover
      'theory-1961', // Efek Drag Biaya (Fee Drag)
      'theory-1581', // Pajak Final Saham & Dividen RI
      'theory-1471', // Latency & Slippage Decay
      'theory-0491', // Psikologi Uang & Compounding
    ],
    cascadeSteps: [
      {
        id: 'ot1-s1',
        stepOrder: 1,
        stageTag: 'Pemicu',
        shortLabel: 'Ilusi Kontrol Layar',
        title: 'Terlalu Sering Mengecek Harga Memicu Dorongan Bertindak',
        highlightStartY: 1,
        highlightEndY: 2,
        whyItHappens:
          'Semakin sering Anda membuka layar portofolio, semakin banyak fluktuasi acak yang tampak seperti "sinyal penting". Investor merasa harus melakukan sesuatu agar terlihat aktif mengelola uang.',
        erosionMechanism: 'Frekuensi transaksi naik jauh melampaui perubahan fundamental emiten.',
        behavioralTrap: 'Overconfidence & Action Bias: yakin transaksi lebih sering pasti menghasilkan return lebih tinggi.',
        visualCue: 'Pada T1–T2 selisih kurva bersih vs kotor masih tampak tipis sehingga kebocoran belum terasa.',
        linkedTheoryId: 'theory-0441',
      },
      {
        id: 'ot1-s2',
        stepOrder: 2,
        stageTag: 'Friksi',
        shortLabel: 'Bocor Fee, Pajak & Spread',
        title: 'Biaya 0,75% Berlipat Menjadi Pajak Sukarela Tahunan',
        highlightStartY: 3,
        highlightEndY: 5,
        whyItHappens:
          'Setiap putaran beli-jual menarik komisi broker, pajak final penjualan 0,1%, biaya bursa, dan bid-ask spread. Dengan turnover 420%/tahun, biaya tetap yang pasti keluar mencapai >3%/tahun.',
        erosionMechanism: 'Biaya transaksi 100% pasti terjadi, sedangkan return saham tidak pernah dijamin.',
        behavioralTrap: 'Peanuts Effect: meremehkan potongan kecil berulang yang sebenarnya bersifat eksponensial.',
        visualCue: 'Pada T3–T5 jurang antara garis bruto dan garis biaya mulai melebar jelas.',
        linkedTheoryId: 'theory-1961',
      },
      {
        id: 'ot1-s3',
        stepOrder: 3,
        stageTag: 'Kesalahan Waktu',
        shortLabel: 'Jual Terlalu Cepat',
        title: 'Tersingkir dari Hari-Hari Kenaikan Terbaik Pasar',
        highlightStartY: 6,
        highlightEndY: 8,
        whyItHappens:
          'Dalam kondisi sering keluar-masuk kas, investor kerap tertinggal saat reli kejutan 3–5% terjadi dalam satu sesi, sambil tetap terpapar saat koreksi mendalam berlangsung.',
        erosionMechanism: 'Behavior gap (selisih waktu masuk-keluar) menambah kehilangan 2–3%/tahun di atas biaya.',
        behavioralTrap: 'Myopic Loss Aversion: ketakutan melihat merah jangka pendek memaksa jual di waktu buruk.',
        visualCue: 'Pada T6–T8 garis aktif tertinggal semakin jauh di belakang strategi tenang.',
        linkedTheoryId: 'theory-0471',
      },
      {
        id: 'ot1-s4',
        stepOrder: 4,
        stageTag: 'Kaskade Akhir',
        shortLabel: 'Erosi Majemuk 10 Tahun',
        title: 'Uang yang Hilang Ikut Kehilangan Bunga Berbunga',
        highlightStartY: 9,
        highlightEndY: 10,
        whyItHappens:
          'Rp1 juta biaya pada tahun ke-1 bukan hanya hilang Rp1 juta—melainkan juga kehilangan nilai majemuknya selama 9 tahun berikutnya. Hasil akhir tergerus puluhan persen dari potensi penuhnya.',
        erosionMechanism: 'Efek compound bekerja dua arah: menggandakan laba bagi yang sabar, menggandakan kebocoran bagi yang sibuk.',
        behavioralTrap: 'Outcome Blindness: jarang menghitung total fee & pajak setahun penuh di laporan tahunan.',
        visualCue: 'Pada T9–T10 jarak kekayaan bersih vs disiplin sudah melebihi Rp100 juta.',
        linkedTheoryId: 'theory-0491',
      },
    ],
    actions: [
      {
        id: 'ot1-act-a',
        code: 'A',
        label: 'Rebalancing Tenang & Reinvestasi (Turnover ≤25%/thn): Jeda 48 jam & limit order',
        habitLabel: 'Compounding Bersih',
        stance: 'calm_rebalance',
        outcome: 'optimal',
        turnoverMultiplier: 0.06,
        behaviorGapMultiplier: 0.08,
        bonusAnnualAlphaPct: 0.15,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Menekan turnover di bawah 25%/tahun memotong lebih dari 90% biaya transaksi dan membiarkan compounding bekerja tanpa gangguan.',
        actionPlaybookRule: 'Audit total fee & pajak Anda setiap akhir tahun; jaga turnover inti di bawah 30%/tahun.',
        linkedTheoryId: 'theory-0491',
      },
      {
        id: 'ot1-act-b',
        code: 'B',
        label: 'Batasi Maksimal 1 Transaksi Terencana per Bulan (Turnover ~80%/thn)',
        habitLabel: 'Kontrol Terukur',
        stance: 'monthly_cap',
        outcome: 'prudent',
        turnoverMultiplier: 0.2,
        behaviorGapMultiplier: 0.28,
        bonusAnnualAlphaPct: 0.0,
        disciplineScore: 86,
        whyOutcomeOccurs:
          'Kuota transaksi bulanan menyaring kebisingan harian sekaligus memberi ruang penyesuaian saat tesis fundamental benar-benar berubah.',
        actionPlaybookRule: 'Tetapkan jadwal cek & eksekusi khusus agar keputusan tidak diambil dari notifikasi harga.',
        linkedTheoryId: 'theory-1451',
      },
      {
        id: 'ot1-act-c',
        code: 'C',
        label: 'Aktif Mingguan “Kalau Sempat” Tanpa Mencatat Total Biaya (Turnover ~220%/thn)',
        habitLabel: 'Kebocoran Sedang',
        stance: 'blind_hold',
        outcome: 'risky',
        turnoverMultiplier: 0.55,
        behaviorGapMultiplier: 0.65,
        bonusAnnualAlphaPct: -0.25,
        disciplineScore: 46,
        whyOutcomeOccurs:
          'Meski terasa "tidak terlalu sering", putaran 2×/tahun tetap memakan porsi besar laba bersih dan melemahkan pertumbuhan majemuk.',
        actionPlaybookRule: 'Catat setiap alasan masuk-keluar dan hitung return bersih setelah seluruh biaya broker & pajak.',
        linkedTheoryId: 'theory-1961',
      },
      {
        id: 'ot1-act-d',
        code: 'D',
        label: 'Scalping & Ganti Posisi Tiap Pekan Pakai Market Order (Turnover Penuh)',
        habitLabel: 'Erosi Berat',
        stance: 'impulsive_churn',
        outcome: 'trap',
        turnoverMultiplier: 1.0,
        behaviorGapMultiplier: 1.05,
        bonusAnnualAlphaPct: -0.6,
        disciplineScore: 14,
        whyOutcomeOccurs:
          'Kombinasi komisi, pajak final, spread, dan kesalahan timing memakan hampir separuh potensi hasil 10 tahun Anda.',
        actionPlaybookRule: 'Semakin sering Anda mengklik beli-jual di pasar acak, semakin besar bagian laba yang berpindah ke biaya.',
        linkedTheoryId: 'theory-0441',
      },
    ],
  },
  {
    id: 'ot-disposition-effect',
    title: 'Disposition Effect: Cepat Jual Untung, Tahan Lama Saham Rugi',
    shortTitle: 'Disposition Effect',
    categoryTag: 'Loss Aversion · Asimetri Portofolio',
    investorContext: 'Portofolio Campuran · Saham Sehat & Saham Bermasalah',
    difficulty: 'MENENGAH',
    momentThoughtText: '“Yang sudah hijau +8% amankan dulu biar tenang; yang merah −35% biarkan saja sampai balik modal.”',
    tenYearRealityText: 'Pemenang fundamental terpotong terlalu dini sementara pecundang menumpuk dan mendominasi isi portofolio selama bertahun-tahun.',
    whySummary:
      'Prospect Theory menjelaskan bahwa rasa sakit akibat merealisasikan rugi terasa dua kali lebih kuat daripada rasa senang akibat untung setara. Hasilnya: portofolio perlahan dipenuhi saham bermasalah.',
    actionSummary:
      'Evaluasi setiap posisi dari prospek ke depan seolah Anda baru memegang kas hari ini—bukan dari harga beli masa lalu Anda.',
    grossAnnualReturnPct: 11.0,
    baseBehaviorGapAnnualPct: 3.8,
    defaultParams: {
      turnoverPctPerYear: 220,
      roundTripFrictionPct: 0.65,
    },
    relatedTheoryIds: [
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-0421', // Heuristik & Anchoring Bias
      'theory-0481', // Confirmation Bias
      'theory-0911', // Asimetri Pemulihan Drawdown
      'theory-0491', // Psikologi Uang & Compounding
    ],
    cascadeSteps: [
      {
        id: 'ot2-s1',
        stepOrder: 1,
        stageTag: 'Asimetri Emosi',
        shortLabel: 'Bangga Jual Hijau',
        title: 'Mengamankan Untung Kecil Demi Rasa Benar Sesaat',
        highlightStartY: 1,
        highlightEndY: 2,
        whyItHappens:
          'Saat saham berkualitas baru naik +8% hingga +12%, rasa takut untung hilang memicu penjualan cepat, padahal perusahaan baru mulai fase pertumbuhan labanya.',
        erosionMechanism: 'Kehilangan pemenang berlipat ganda (multi-bagger) yang seharusnya menopang seluruh portofolio.',
        behavioralTrap: 'Prospect Theory: memilih kepastian untung kecil daripada potensi pertumbuhan bernilai.',
        visualCue: 'Pada T1–T2 banyak transaksi tampak "sukses hijau", tetapi return tahunan mulai tertinggal.',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'ot2-s2',
        stepOrder: 2,
        stageTag: 'Menyiram Gulma',
        shortLabel: 'Tahan Posisi Merah',
        title: 'Menolak Cut-Loss Karena Terpaku pada Harga Beli Lama',
        highlightStartY: 3,
        highlightEndY: 5,
        whyItHappens:
          'Ketika saham turun −25% karena fundamental memburuk, investor memilih tidak menjual agar kerugian "tidak terasa nyata" dan mulai mencari berita kecil yang mendukung harapan balik modal.',
        erosionMechanism: 'Modal produktif terkunci di saham menurun dengan biaya peluang semakin besar.',
        behavioralTrap: 'Anchoring & Confirmation Bias: menganggap harga beli awal sebagai tujuan wajib pasar.',
        visualCue: 'Pada T3–T5 jurang antara portofolio aktif dan disiplin melebar tajam.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'ot2-s3',
        stepOrder: 3,
        stageTag: 'Asimetri Rugi',
        shortLabel: 'Lubang Drawdown Dalam',
        title: 'Satu Posisi −50% Butuh +100% Hanya Untuk Balik Modal',
        highlightStartY: 6,
        highlightEndY: 8,
        whyItHappens:
          'Karena pemenang sudah dijual dan pecundang terus ditahan, bobot saham buruk perlahan menguasai isi portofolio. Kerugian dalam menghancurkan efisiensi compounding.',
        erosionMechanism: 'Rasio imbal hasil yang dibutuhkan untuk pulih meningkat secara non-linear.',
        behavioralTrap: 'Loss Aversion ekstrem: menolak kerugian kecil −10% hingga berubah menjadi −50%.',
        visualCue: 'Pada T6–T8 pertumbuhan portofolio melambat jauh meski pasar umum naik.',
        linkedTheoryId: 'theory-0911',
      },
      {
        id: 'ot2-s4',
        stepOrder: 4,
        stageTag: 'Akibat 10 Tahun',
        shortLabel: 'Portofolio Penuh Sisa',
        title: 'Kemenangan Kecil Kalah Telak dari Beban Rugi Besar',
        highlightStartY: 9,
        highlightEndY: 10,
        whyItHappens:
          'Setelah 10 tahun, meski tingkat kemenangan transaksi mencapai 70%, rata-rata rugi per transaksi jauh lebih besar dari rata-rata untung sehingga nilai akhir sangat tertinggal.',
        erosionMechanism: 'Expectancy negatif: menang sering dalam nominal kecil, kalah jarang dalam nominal besar.',
        behavioralTrap: 'Win-Rate Illusion: merasa hebat karena sering "cuan tipis" padahal kekayaan tertinggal jauh.',
        visualCue: 'Pada T9–T10 disiplin membiarkan pemenang tumbuh menghasilkan selisih fantastis.',
        linkedTheoryId: 'theory-0491',
      },
    ],
    actions: [
      {
        id: 'ot2-act-a',
        code: 'A',
        label: 'Uji “Jika Punya Kas Hari Ini”: Pangkas tesis rusak & biarkan pemenang fundamental tumbuh',
        habitLabel: 'Bebas Anchoring',
        stance: 'calm_rebalance',
        outcome: 'optimal',
        turnoverMultiplier: 0.12,
        behaviorGapMultiplier: 0.08,
        bonusAnnualAlphaPct: 0.2,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Memotong rugi saat tesis berubah dan membiarkan pemenang terus berkembang membalikkan matematika menjadi expectancy positif kuat.',
        actionPlaybookRule: 'Tanyakan tiap kuartal: "Jika saya memegang kas hari ini, apakah saya tetap akan membeli saham ini?"',
        linkedTheoryId: 'theory-0401',
      },
      {
        id: 'ot2-act-b',
        code: 'B',
        label: 'Gunakan Batas Stop-Thesis Tertulis & Rebalancing Bertahap Saat Bobot Terlalu Besar',
        habitLabel: 'Aturan Objektif',
        stance: 'monthly_cap',
        outcome: 'prudent',
        turnoverMultiplier: 0.28,
        behaviorGapMultiplier: 0.25,
        bonusAnnualAlphaPct: 0.05,
        disciplineScore: 87,
        whyOutcomeOccurs:
          'Kriteria objektif yang ditulis sebelum membeli mencegah rasionalisasi emosional ketika harga mulai jatuh.',
        actionPlaybookRule: 'Tulis kondisi pembatalan tesis (fundamental/arus kas) sebelum menekan tombol beli.',
        linkedTheoryId: 'theory-0481',
      },
      {
        id: 'ot2-act-c',
        code: 'C',
        label: 'Tahan Semua Tanpa Tinjauan Ulang: Tidak memotong rugi maupun menambah pemenang',
        habitLabel: 'Pasif Berisiko',
        stance: 'blind_hold',
        outcome: 'risky',
        turnoverMultiplier: 0.45,
        behaviorGapMultiplier: 0.6,
        bonusAnnualAlphaPct: -0.3,
        disciplineScore: 50,
        whyOutcomeOccurs:
          'Menolak evaluasi membuat modal terlalu lama terjebak di saham yang bisnisnya sudah melemah permanen.',
        actionPlaybookRule: 'Sabar berbeda dengan membiarkan tesis bisnis yang gagal membusuk tanpa batas.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'ot2-act-d',
        code: 'D',
        label: 'Rutin Take Profit +8% & Tahan Seluruh Saham Merah Sampai “Balik Modal”',
        habitLabel: 'Potong Bunga',
        stance: 'impulsive_churn',
        outcome: 'trap',
        turnoverMultiplier: 1.0,
        behaviorGapMultiplier: 1.08,
        bonusAnnualAlphaPct: -0.65,
        disciplineScore: 12,
        whyOutcomeOccurs:
          'Rasa nyaman win-rate tinggi menyembunyikan kebocoran besar akibat pemenang hilang dan modal terkunci di posisi merah.',
        actionPlaybookRule: 'Nilai keberhasilan investasi dari pertumbuhan total modal, bukan persentase transaksi hijau.',
        linkedTheoryId: 'theory-0911',
      },
    ],
  },
  {
    id: 'ot-performance-chasing',
    title: 'Sindrom Pindah Gerbong (Performance Chasing & FOMO)',
    shortTitle: 'Pindah Gerbong',
    categoryTag: 'Beli Tinggi Jual Rendah · Herding',
    investorContext: 'Mengejar Sektor/Saham Paling Ramai Kuartal Lalu',
    difficulty: 'MENENGAH',
    momentThoughtText: '“Saham saya cuma naik +2% sementara saham viral naik +60%. Lebih baik pindah ke sana sekarang.”',
    tenYearRealityText: 'Berpindah tepat setelah reli panjang membuat Anda selalu tiba di puncak antrean dan menjual saham sendiri tepat sebelum giliran naiknya.',
    whySummary:
      'Kinerja masa lalu jangka pendek sering memicu arus masuk massal (Herding) yang mendorong valuasi melampaui nilai wajar. Ketika momentum berganti, pengejar kinerja menanggung kerugian ganda: rugi di aset baru dan ketinggalan pantulan di aset lama.',
    actionSummary:
      'Gunakan disiplin alokasi bobot dan evaluasi valuasi ke depan sebelum memindahkan modal ke aset yang baru saja melonjak tinggi.',
    grossAnnualReturnPct: 11.2,
    baseBehaviorGapAnnualPct: 4.2,
    defaultParams: {
      turnoverPctPerYear: 300,
      roundTripFrictionPct: 0.85,
    },
    relatedTheoryIds: [
      'theory-0461', // Herding & Information Cascades
      'theory-0431', // Mental Accounting
      'theory-0441', // Overconfidence & Turnover
      'theory-1961', // Efek Drag Biaya (Fee Drag)
      'theory-1471', // Latency & Slippage Decay
    ],
    cascadeSteps: [
      {
        id: 'ot3-s1',
        stepOrder: 1,
        stageTag: 'Iri Kinerja',
        shortLabel: 'Bandingkan Tetangga',
        title: 'Tidak Sabar Melihat Saham Berkualitas Bergerak Pelan',
        highlightStartY: 1,
        highlightEndY: 2,
        whyItHappens:
          'Narasi media sosial selalu menyorot pemenang tertinggi kuartal lalu. Investor merasa tertinggal (FOMO) ketika portofolionya tumbuh normal sementara berita dipenuhi keuntungan instan.',
        erosionMechanism: 'Keputusan pindah dipicu oleh rasa bosan dan iri, bukan penurunan kualitas fundamental.',
        behavioralTrap: 'Herding & Social Proof: menganggap keramaian sebagai bukti keamanan.',
        visualCue: 'Pada T1–T2 perpindahan pertama masih terasa "logis" dan menggairahkan.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'ot3-s2',
        stepOrder: 2,
        stageTag: 'Masuk Pucuk',
        shortLabel: 'Beli Setelah Reli',
        title: 'Menukar Valuasi Wajar dengan Valuasi Panas',
        highlightStartY: 3,
        highlightEndY: 5,
        whyItHappens:
          'Saat berpindah, Anda menjual saham tenang bervaluasi wajar lalu membayar premi mahal + slippage lebar untuk mengejar saham yang sudah naik +50% hingga +100%.',
        erosionMechanism: 'Setiap perpindahan memicu beban biaya 0,85% sekaligus memperkecil margin of safety.',
        behavioralTrap: 'Recency Bias: mengasumsikan tren kencang 3 bulan lalu akan terus lurus selamanya.',
        visualCue: 'Pada T3–T5 kurva aktif tertahan akibat koreksi aset viral yang baru dibeli.',
        linkedTheoryId: 'theory-1471',
      },
      {
        id: 'ot3-s3',
        stepOrder: 3,
        stageTag: 'Whipsaw Ganda',
        shortLabel: 'Ketinggalan Rotasi',
        title: 'Menjual Aset Lama Tepat Sebelum Giliran Relinya',
        highlightStartY: 6,
        highlightEndY: 8,
        whyItHappens:
          'Pasar bersifat siklis. Aset yang dulu membosankan akhirnya mulai pulih tepat setelah Anda tinggalkan, memicu rasa frustrasi baru yang mengulang siklus pindah gerbong.',
        erosionMechanism: 'Terkena kerugian dua sisi (whipsaw) berulang kali menguras lebih dari 4%/tahun.',
        behavioralTrap: 'Cycle of Greed & Frustration: membeli optimisme puncak dan menjual kejenuhan dasar.',
        visualCue: 'Pada T6–T8 jurang kerugian perilaku melampaui beban biaya transaksi.',
        linkedTheoryId: 'theory-0441',
      },
      {
        id: 'ot3-s4',
        stepOrder: 4,
        stageTag: 'Hasil 10 Tahun',
        shortLabel: 'Return Jauh di Bawah',
        title: 'Pengejar Pemenang Berakhir Jauh di Bawah Indeks',
        highlightStartY: 9,
        highlightEndY: 10,
        whyItHappens:
          'Dalam 10 tahun, kebiasaan membeli yang sedang ramai dan menjual yang sedang sepi mengubah pasar yang menghasilkan +11%/thn menjadi hasil pribadi yang nyaris stagnan.',
        erosionMechanism: 'Biaya majemuk whipsaw memangkas kekayaan akhir hingga separuh atau lebih.',
        behavioralTrap: 'Attribution Error: menyalahkan "pasar tidak adil", bukan kebiasaan pindah posisi.',
        visualCue: 'Pada T9–T10 disiplin tetap tenang di rencana awal unggul ratusan persen.',
        linkedTheoryId: 'theory-0491',
      },
    ],
    actions: [
      {
        id: 'ot3-act-a',
        code: 'A',
        label: 'Rebalancing Berlawanan Arus (Kontrarian Terjadwal): Pangkas yang mahal, tambah yang tertinggal sehat',
        habitLabel: 'Anti-FOMO',
        stance: 'calm_rebalance',
        outcome: 'optimal',
        turnoverMultiplier: 0.1,
        behaviorGapMultiplier: 0.06,
        bonusAnnualAlphaPct: 0.25,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Rebalancing disiplin memaksa Anda menjual sebagian aset yang sudah memanas dan membeli aset berkualitas yang sedang sepi.',
        actionPlaybookRule: 'Jangan pernah memindahkan posisi inti ke saham yang sudah naik >40% hanya karena ramai dibahas.',
        linkedTheoryId: 'theory-0491',
      },
      {
        id: 'ot3-act-b',
        code: 'B',
        label: 'Kantong Eksplorasi Terbatas ≤5%: 95% modal tetap tenang di strategi inti',
        habitLabel: 'Wadah Aman',
        stance: 'monthly_cap',
        outcome: 'prudent',
        turnoverMultiplier: 0.22,
        behaviorGapMultiplier: 0.22,
        bonusAnnualAlphaPct: 0.05,
        disciplineScore: 86,
        whyOutcomeOccurs:
          'Menyalurkan rasa ingin tahu pada porsi kecil melindungi 95% modal utama dari kerusakan whipsaw dan FOMO.',
        actionPlaybookRule: 'Pisahkan akun investasi inti dari porsi kecil taktis agar emosi tidak merusak tabungan utama.',
        linkedTheoryId: 'theory-0431',
      },
      {
        id: 'ot3-act-c',
        code: 'C',
        label: 'Ikut Pindah Sekali-kali Saat Tren Ramai Sudah Berjalan Beberapa Bulan',
        habitLabel: 'Terlambat Masuk',
        stance: 'blind_hold',
        outcome: 'risky',
        turnoverMultiplier: 0.55,
        behaviorGapMultiplier: 0.65,
        bonusAnnualAlphaPct: -0.35,
        disciplineScore: 44,
        whyOutcomeOccurs:
          'Masuk ketika berita sudah merata membuat Anda membeli tanpa diskon nilai wajar dan rentan koreksi tajam.',
        actionPlaybookRule: 'Berita yang sudah viral umumnya telah tercermin penuh dalam harga pasar.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'ot3-act-d',
        code: 'D',
        label: 'Rutin Jual Aset Datar & All-In ke Pemenang Teratas Kuartal Lalu',
        habitLabel: 'Whipsaw Maksimal',
        stance: 'impulsive_churn',
        outcome: 'trap',
        turnoverMultiplier: 1.0,
        behaviorGapMultiplier: 1.1,
        bonusAnnualAlphaPct: -0.7,
        disciplineScore: 10,
        whyOutcomeOccurs:
          'Mengulang siklus beli puncak–jual bosan menggabungkan friksi tinggi dengan salah waktu ekstrem setiap tahun.',
        actionPlaybookRule: 'Kinerja terbaik masa lalu dalam jangka pendek sering menjadi kandidat teratas untuk kembali ke rata-rata.',
        linkedTheoryId: 'theory-1471',
      },
    ],
  },
  {
    id: 'ot-compounding-tenang',
    title: 'Pembanding Sehat: Compounding Tenang & Rebalancing Tahunan',
    shortTitle: 'Compounding Tenang',
    categoryTag: 'Turnover Rendah · Disiplin Waktu',
    investorContext: 'Modal Awal Rp100 Juta · Reinvestasi Dividen & Evaluasi Kuartalan',
    difficulty: 'PEMULA',
    momentThoughtText: '“Rasanya membosankan karena jarang klik beli-jual; apakah saya benar-benar bertumbuh?”',
    tenYearRealityText: 'Justru karena biaya dan bias mendekati nol, hampir seluruh imbal hasil bruto pasar utuh menjadi kekayaan bersih Anda.',
    whySummary:
      'Keunggulan investor individu terbesar bukan kecepatan reaksi, melainkan kesabaran waktu. Menjaga turnover rendah, memakai limit order, dan mereinvestasi dividen memaksimalkan keajaiban bunga berbunga.',
    actionSummary:
      'Jaga struktur portofolio sederhana, jadwalkan tinjauan rutin per kuartal/tahun, dan hindari mengintervensi aset berkualitas tanpa alasan fundamental.',
    grossAnnualReturnPct: 11.5,
    baseBehaviorGapAnnualPct: 0.45,
    defaultParams: {
      turnoverPctPerYear: 25,
      roundTripFrictionPct: 0.45,
    },
    relatedTheoryIds: [
      'theory-0491', // Psikologi Uang & Compounding
      'theory-1141', // DRIP Compounding Reinvestasi
      'theory-1961', // Efek Drag Biaya (Fee Drag)
      'theory-1451', // Limit vs Market Order Trade-Off
      'theory-0471', // Myopic Loss Aversion
    ],
    cascadeSteps: [
      {
        id: 'ot4-s1',
        stepOrder: 1,
        stageTag: 'Fondasi',
        shortLabel: 'Struktur Sederhana',
        title: 'Mengurangi Jumlah Keputusan Harian yang Menguras Emosi',
        highlightStartY: 1,
        highlightEndY: 2,
        whyItHappens:
          'Semakin sedikit keputusan acak yang harus Anda ambil, semakin kecil peluang membuat kesalahan fatal karena kelelahan mental atau kepanikan berita.',
        erosionMechanism: 'Turnover rendah 25%/tahun menjaga kebocoran biaya hanya ~0,11%/tahun.',
        behavioralTrap: 'Mengatasi ilusi bahwa "sibuk = produktif" dalam berinvestasi.',
        visualCue: 'Pada T1–T2 garis bersih menempel sangat rapat di bawah garis bruto.',
        linkedTheoryId: 'theory-0471',
      },
      {
        id: 'ot4-s2',
        stepOrder: 2,
        stageTag: 'Reinvestasi',
        shortLabel: 'Dividen Berbunga',
        title: 'Menyalurkan Kembali Arus Kas ke Aset Berkualitas',
        highlightStartY: 3,
        highlightEndY: 5,
        whyItHappens:
          'Setiap dividen dan kas baru direinvestasikan secara disiplin tanpa menunggu prediksi puncak/dasar pasar sehingga jumlah lembar aset terus bertambah.',
        erosionMechanism: 'Efek DRIP mempercepat laju pertumbuhan modal pada tahun ke-4 dan seterusnya.',
        behavioralTrap: 'Menghindari godaan menghabiskan dividen untuk konsumsi atau spekulasi jangka pendek.',
        visualCue: 'Pada T3–T5 kelengkungan kurva naik mulai tampak menonjol.',
        linkedTheoryId: 'theory-1141',
      },
      {
        id: 'ot4-s3',
        stepOrder: 3,
        stageTag: 'Eksekusi Rapi',
        shortLabel: 'Biaya Minimal',
        title: 'Limit Order & Rebalancing Tahunan Menekan Friksi',
        highlightStartY: 6,
        highlightEndY: 8,
        whyItHappens:
          'Transaksi hanya dilakukan saat bobot menyimpang jauh atau ada perubahan fundamental nyata, dengan limit order sabar agar spread terhemat penuh.',
        erosionMechanism: 'Selisih penghematan 3–5%/tahun dibanding trader impulsif mulai menjadi puluhan juta.',
        behavioralTrap: 'Tetap teguh tidak membubarkan strategi tenang meski pasar sementara ramai euforia.',
        visualCue: 'Pada T6–T8 jurang keunggulan atas overtrading makin tajam.',
        linkedTheoryId: 'theory-1451',
      },
      {
        id: 'ot4-s4',
        stepOrder: 4,
        stageTag: 'Hasil Akhir',
        shortLabel: 'Compounding Utuh',
        title: 'Waktu & Disiplin Melipatgandakan Modal Secara Bersih',
        highlightStartY: 9,
        highlightEndY: 10,
        whyItHappens:
          'Pada akhir tahun ke-10, lebih dari 95% potensi return bruto tetap utuh berada di rekening Anda—bukan habis di komisi, pajak, dan kesalahan waktu.',
        erosionMechanism: 'Pengembalian hampir mendekati batas teoretis optimal tanpa stres harian.',
        behavioralTrap: 'Menghargai kebosanan yang sehat sebagai ciri investasi jangka panjang yang berhasil.',
        visualCue: 'Pada T9–T10 modal Rp100 juta tumbuh mendekati Rp300 juta secara bersih.',
        linkedTheoryId: 'theory-0491',
      },
    ],
    actions: [
      {
        id: 'ot4-act-a',
        code: 'A',
        label: 'Pertahankan Turnover ≤25%/thn + Reinvestasi Dividen & Rebalancing Tahunan',
        habitLabel: 'Optimal & Tenang',
        stance: 'calm_rebalance',
        outcome: 'optimal',
        turnoverMultiplier: 0.8,
        behaviorGapMultiplier: 0.5,
        bonusAnnualAlphaPct: 0.25,
        disciplineScore: 98,
        whyOutcomeOccurs:
          'Kombinasi biaya minimal, reinvestasi dividen, dan hampir nol kesalahan waktu memaksimalkan seluruh daya compounding 10 tahun.',
        actionPlaybookRule: 'Biarkan investasi terasa tenang seperti menumbuhkan pohon, bukan seperti menonton layar kasino.',
        linkedTheoryId: 'theory-1141',
      },
      {
        id: 'ot4-act-b',
        code: 'B',
        label: 'Evaluasi Semesteran dengan Penyesuaian Kecil Menggunakan Limit Order',
        habitLabel: 'Disiplin Halus',
        stance: 'monthly_cap',
        outcome: 'prudent',
        turnoverMultiplier: 1.4,
        behaviorGapMultiplier: 0.85,
        bonusAnnualAlphaPct: 0.05,
        disciplineScore: 88,
        whyOutcomeOccurs:
          'Sedikit tambahan transaksi tetap jauh lebih efisien dibanding aktivitas harian dan menjaga bobot risiko sesuai target.',
        actionPlaybookRule: 'Frekuensi tinjauan 2–4 kali setahun sudah sangat cukup bagi mayoritas investor jangka panjang.',
        linkedTheoryId: 'theory-1451',
      },
      {
        id: 'ot4-act-c',
        code: 'C',
        label: 'Mulai Bosan di Tahun ke-3 dan Tambah Transaksi Sampingan Tanpa Batas',
        habitLabel: 'Bocor Pelan',
        stance: 'blind_hold',
        outcome: 'risky',
        turnoverMultiplier: 4.5,
        behaviorGapMultiplier: 3.2,
        bonusAnnualAlphaPct: -0.4,
        disciplineScore: 48,
        whyOutcomeOccurs:
          'Menambah kesibukan tanpa keunggulan informasi langsung memperbesar biaya dan menggerus hasil yang semula sudah rapi.',
        actionPlaybookRule: 'Jangan merusak rencana investasi yang sudah bekerja baik semata karena terasa membosankan.',
        linkedTheoryId: 'theory-0471',
      },
      {
        id: 'ot4-act-d',
        code: 'D',
        label: 'Bongkar Portofolio Inti untuk Mengejar Trading Harian Penuh Waktu',
        habitLabel: 'Hancurkan Compounding',
        stance: 'impulsive_churn',
        outcome: 'trap',
        turnoverMultiplier: 12.0,
        behaviorGapMultiplier: 7.5,
        bonusAnnualAlphaPct: -0.9,
        disciplineScore: 14,
        whyOutcomeOccurs:
          'Melipatgandakan turnover 12× langsung menghidupkan kembali pajak biaya dan whipsaw yang menguras puluhan juta rupiah.',
        actionPlaybookRule: 'Hampir semua keunggulan jangka panjang hilang ketika portofolio inti berubah menjadi bahan spekulasi harian.',
        linkedTheoryId: 'theory-1961',
      },
    ],
  },
];

export function getOvertradingScenarioById(id: string): OvertradingScenario {
  return OVERTRADING_SCENARIOS.find((s) => s.id === id) ?? OVERTRADING_SCENARIOS[0];
}

function compoundWealth(annualRatePct: number, years: number): number[] {
  const out: number[] = [];
  let w = INITIAL_CAPITAL_IDR;
  for (let y = 1; y <= years; y++) {
    w *= 1 + annualRatePct / 100;
    out.push(Math.round(w));
  }
  return out;
}

export function computeOvertradingSimulation(
  scenario: OvertradingScenario,
  selectedActionId: string | null,
  params: OvertradingParams
): OvertradingSimulationOutput {
  const safeTurnover = clamp(params.turnoverPctPerYear, 10, 600);
  const safeFriction = clamp(params.roundTripFrictionPct, 0.2, 2.0);

  const annualFeeTaxDragPct = round2((safeTurnover / 100) * safeFriction);
  const turnoverRatio = safeTurnover / Math.max(25, scenario.defaultParams.turnoverPctPerYear);
  const annualBehaviorGapPct = round2(
    clamp(scenario.baseBehaviorGapAnnualPct * (0.35 + 0.65 * Math.min(2.2, turnoverRatio)), 0.1, 7.5)
  );
  const annualTotalDragPct = round2(annualFeeTaxDragPct + annualBehaviorGapPct);
  const annualNetReturnPct = round2(scenario.grossAnnualReturnPct - annualTotalDragPct);

  const verdict: OvertradingVerdict =
    annualTotalDragPct < 1.2
      ? 'sehat_efisien'
      : annualTotalDragPct < 3.5
        ? 'friksi_meningkat'
        : 'erosi_berat';

  const grossSeries = compoundWealth(scenario.grossAnnualReturnPct, 10);
  const feeOnlySeries = compoundWealth(scenario.grossAnnualReturnPct - annualFeeTaxDragPct, 10);
  const activeSeries = compoundWealth(annualNetReturnPct, 10);
  const disciplinedSeries = compoundWealth(scenario.grossAnnualReturnPct - 0.18, 10);

  const years: OvertradingYearPoint[] = Array.from({ length: 10 }, (_, idx) => ({
    year: idx + 1,
    label: `T${idx + 1}`,
    grossWealthIdr: grossSeries[idx],
    feeOnlyWealthIdr: feeOnlySeries[idx],
    activeWealthIdr: activeSeries[idx],
    disciplinedWealthIdr: disciplinedSeries[idx],
  }));

  const finalGrossIdr = grossSeries[9];
  const finalFeeOnlyIdr = feeOnlySeries[9];
  const finalActiveIdr = activeSeries[9];
  const finalDisciplinedIdr = disciplinedSeries[9];
  const totalFeeTaxDragIdr = Math.max(0, finalGrossIdr - finalFeeOnlyIdr);
  const totalBehaviorGapIdr = Math.max(0, finalFeeOnlyIdr - finalActiveIdr);
  const totalLostIdr = totalFeeTaxDragIdr + totalBehaviorGapIdr;
  const lostShareOfGrossPct =
    finalGrossIdr > INITIAL_CAPITAL_IDR
      ? round1((totalLostIdr / (finalGrossIdr - INITIAL_CAPITAL_IDR)) * 100)
      : 0;

  const evaluations: SimulatedOvertradingActionEval[] = scenario.actions.map((action) => {
    const effTurnover = clamp(safeTurnover * action.turnoverMultiplier, 10, 600);
    const effFee = round2((effTurnover / 100) * safeFriction);
    const effGap = round2(
      clamp(scenario.baseBehaviorGapAnnualPct * action.behaviorGapMultiplier, 0.05, 7.5)
    );
    const effNetRate = round2(
      scenario.grossAnnualReturnPct - effFee - effGap + action.bonusAnnualAlphaPct
    );
    const series = compoundWealth(effNetRate, 10);
    const finalWealthIdr = series[9];
    const totalReturnPct = round1(((finalWealthIdr - INITIAL_CAPITAL_IDR) / INITIAL_CAPITAL_IDR) * 100);
    const totalErosionVsGrossIdr = Math.max(0, finalGrossIdr - finalWealthIdr);
    return {
      action,
      finalWealthIdr,
      totalReturnPct,
      annualNetReturnPct: effNetRate,
      annualFeeDragPct: effFee,
      annualBehaviorGapPct: effGap,
      totalErosionVsGrossIdr,
      yearlyWealthIdr: series,
    };
  });

  const optimalEvaluation =
    evaluations.find((e) => e.action.outcome === 'optimal') ?? evaluations[0];
  const trapEvaluation =
    evaluations.find((e) => e.action.outcome === 'trap') ?? evaluations[evaluations.length - 1];
  const selectedEvaluation =
    evaluations.find((e) => e.action.id === selectedActionId) ?? optimalEvaluation;

  const disciplineEdgeIdr = Math.max(0, optimalEvaluation.finalWealthIdr - trapEvaluation.finalWealthIdr);

  return {
    annualFeeTaxDragPct,
    annualBehaviorGapPct,
    annualTotalDragPct,
    annualNetReturnPct,
    verdict,
    years,
    finalGrossIdr,
    finalActiveIdr,
    finalDisciplinedIdr,
    totalFeeTaxDragIdr,
    totalBehaviorGapIdr,
    totalLostIdr,
    lostShareOfGrossPct,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgeIdr,
  };
}

export function createDefaultOvertradingLabState(): OvertradingLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, OvertradingCaseProgress> = {};
  for (const s of OVERTRADING_SCENARIOS) {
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
    activeScenarioId: OVERTRADING_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadOvertradingLabState(): OvertradingLabLocalState {
  const fallback = createDefaultOvertradingLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(OVERTRADING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OvertradingLabLocalState>;
    const merged: Record<string, OvertradingCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of OVERTRADING_SCENARIOS) {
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
              turnoverPctPerYear:
                typeof entry.params?.turnoverPctPerYear === 'number'
                  ? clamp(entry.params.turnoverPctPerYear, 10, 600)
                  : s.defaultParams.turnoverPctPerYear,
              roundTripFrictionPct:
                typeof entry.params?.roundTripFrictionPct === 'number'
                  ? clamp(entry.params.roundTripFrictionPct, 0.2, 2.0)
                  : s.defaultParams.roundTripFrictionPct,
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
      OVERTRADING_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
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

export function saveOvertradingLabState(state: OvertradingLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(OVERTRADING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota safely
  }
}

export function setOvertradingCascadeStep(
  state: OvertradingLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): OvertradingLabLocalState {
  const s = getOvertradingScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOvertradingLabState().scenarios[s.id];
  const visited = existing.visitedStepOrders.includes(stepOrder)
    ? existing.visitedStepOrders
    : ([...existing.visitedStepOrders, stepOrder].sort() as Array<1 | 2 | 3 | 4>);
  const now = new Date().toISOString();
  const next: OvertradingLabLocalState = {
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
  saveOvertradingLabState(next);
  return next;
}

export function recordOvertradingActionChoice(
  state: OvertradingLabLocalState,
  scenarioId: string,
  actionId: string
): OvertradingLabLocalState {
  const s = getOvertradingScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOvertradingLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OvertradingLabLocalState = {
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
  saveOvertradingLabState(next);
  return next;
}

export function updateOvertradingParams(
  state: OvertradingLabLocalState,
  scenarioId: string,
  patch: Partial<OvertradingParams>
): OvertradingLabLocalState {
  const s = getOvertradingScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOvertradingLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OvertradingLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          turnoverPctPerYear: clamp(
            patch.turnoverPctPerYear ?? existing.params.turnoverPctPerYear,
            10,
            600
          ),
          roundTripFrictionPct: clamp(
            patch.roundTripFrictionPct ?? existing.params.roundTripFrictionPct,
            0.2,
            2.0
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveOvertradingLabState(next);
  return next;
}

export function updateOvertradingReflection(
  state: OvertradingLabLocalState,
  scenarioId: string,
  note: string
): OvertradingLabLocalState {
  const s = getOvertradingScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultOvertradingLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: OvertradingLabLocalState = {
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
  saveOvertradingLabState(next);
  return next;
}

export function resetOvertradingScenario(
  state: OvertradingLabLocalState,
  scenarioId: string
): OvertradingLabLocalState {
  const s = getOvertradingScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: OvertradingLabLocalState = {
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
  saveOvertradingLabState(next);
  return next;
}
