export type ArbitrageVerdict = 'peluang_bersih' | 'impas_friksi' | 'jebakan_arb';
export type ArbitrageDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface ArbitrageParams {
  totalFrictionPct: number; // 0.2 to 3.0 (% fee + pajak + spread + carry T+2)
  executionRiskPct: number; // 0 to 100 (% risiko gagal / jeda konvergensi)
}

export interface BoardPriceSnapshot {
  boardName: string;
  settlementLabel: string;
  price: number;
  refSpreadNote: string;
  liquidityLevel: 'Tinggi' | 'Sedang' | 'Tipis';
  isReference?: boolean;
}

export interface ArbitrageTimelinePoint {
  periodIndex: number; // 0..15 (H1..H16)
  label: string; // H1..H16
  boardAPrice: number; // e.g., Reguler T+2
  boardBPrice: number; // e.g., Tunai T+0 / Paritas / Tender Price
  eventTag?: string;
}

export interface ArbitrageCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number; // 0..15
  highlightEndIdx: number; // 0..15
  whyItHappens: string;
  frictionLimit: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface ArbitrageCheckpointOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  styleTag: string;
  outcome: ArbitrageDecisionOutcome;
  baseGrossReturnPct: number;
  frictionMult: number; // scales impact of totalFrictionPct
  riskPenaltyMult: number; // scales hit from executionRiskPct
  disciplineScore: number;
  whyOutcomeOccurs: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface ArbitrageCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number; // 0..15
  headline: string;
  boardSituationNote: string;
  options: ArbitrageCheckpointOption[]; // length 4
}

export interface ArbitrageScenario {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  marketContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  boardALabel: string;
  boardBLabel: string;
  boardCLabel: string;
  boardCSettlement: string;
  boardCPriceOffsetPct: number; // relative to boardB at active bar
  boardCLiquidity: 'Tinggi' | 'Sedang' | 'Tipis';
  grossIllusionText: string;
  netRealityText: string;
  whySummary: string;
  actionSummary: string;
  defaultParams: ArbitrageParams;
  relatedTheoryIds: string[];
  timeline: ArbitrageTimelinePoint[]; // length 16
  causalSteps: ArbitrageCausalStep[]; // length 4
  checkpoints: ArbitrageCheckpoint[]; // length 3
}

export interface SimulatedArbitragePoint {
  periodIndex: number;
  label: string;
  boardAPrice: number;
  boardBPrice: number;
  grossSpreadPct: number;
  netSpreadPct: number;
  effectiveCostPct: number;
  eventTag?: string;
}

export interface EvaluatedArbitrageDecision {
  checkpoint: ArbitrageCheckpoint;
  selectedOption: ArbitrageCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface ArbitrageRunSummary {
  verdict: ArbitrageVerdict;
  currentGrossSpreadPct: number;
  currentEffectiveCostPct: number;
  currentNetSpreadPct: number;
  efficiencyScore: number; // 0..100 (100 = pasar sangat efisien / minim spread bersih)
  boards: BoardPriceSnapshot[];
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedArbitragePoint[];
  checkpointEvals: EvaluatedArbitrageDecision[];
}

export interface ArbitrageCaseProgress {
  scenarioId: string;
  playheadIndex: number; // 0..15
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: ArbitrageParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface ArbitrageLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, ArbitrageCaseProgress>;
  updatedAtIso: string;
}

export const ARBITRAGE_STORAGE_KEY = 'wealthrio.theory-hub.arbitrage-lab.v1';
const MAX_REFLECTION_CHARS = 400;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function makeTimeline(
  boardAPrices: number[],
  boardBPrices: number[],
  eventMap: Record<number, string> = {}
): ArbitrageTimelinePoint[] {
  return boardAPrices.map((boardAPrice, idx) => ({
    periodIndex: idx,
    label: `H${idx + 1}`,
    boardAPrice,
    boardBPrice: boardBPrices[idx],
    eventTag: eventMap[idx],
  }));
}

export const ARBITRAGE_SCENARIOS: ArbitrageScenario[] = [
  {
    id: 'arb-reguler-vs-tunai',
    title: 'Spread Papan Reguler (T+2) vs Pasar Tunai (T+0) & Negosiasi',
    shortTitle: 'Reguler vs Tunai T+0',
    categoryTag: 'Lintas Papan BEI · Cost of Carry T+2',
    marketContext: 'Simulasi Saham Likuid BEI · Penyelesaian T+2 vs T+0',
    difficulty: 'PEMULA',
    boardALabel: 'Papan Reguler (T+2)',
    boardBLabel: 'Pasar Tunai (T+0)',
    boardCLabel: 'Pasar Negosiasi (Block)',
    boardCSettlement: 'Sesuai Kesepakatan',
    boardCPriceOffsetPct: -0.9,
    boardCLiquidity: 'Tipis',
    grossIllusionText:
      '“Di Pasar Tunai harganya Rp1.000 sedangkan di Reguler Rp1.020! Beli di Tunai lalu jual di Reguler pasti untung gampang +2%.”',
    netRealityText:
      'Setelah dipotong fee beli-jual, pajak final penjualan 0,1%, spread bid-ask, serta selisih waktu pencairan T+2 (dan tipisnya lot di Tunai), laba bersih menyempit drastis bahkan bisa berbalik minus.',
    whySummary:
      'Hukum Satu Harga (Law of One Price) menyatakan aset identik semestinya berharga sama. Di BEI, celah kecil antara papan Reguler (T+2), Tunai (T+0), dan Negosiasi muncul ketika ada penjual yang membutuhkan kas hari ini juga. Celah ini bertahan hanya sebatas biaya friksi, pajak, dan risiko eksekusi.',
    actionSummary:
      'Selalu hitung selisih BERSIH (spread kotor dikurangi total fee dua sisi, pajak jual, slippage, dan biaya dana T+2). Gunakan limit order di dua kaki dan jangan berasumsi lot di papan Tunai selalu mencukupi.',
    defaultParams: {
      totalFrictionPct: 1.15,
      executionRiskPct: 28,
    },
    relatedTheoryIds: [
      'theory-1561', // Settlement T+2 & Cash Management
      'theory-1581', // Pajak Final Saham & Dividen RI
      'theory-1501', // Fraksi Harga & Tick Size BEI
      'theory-1431', // Implementation Shortfall (IS)
      'theory-1451', // Limit vs Market Order Trade-Off
    ],
    timeline: makeTimeline(
      [1020, 1020, 1025, 1020, 1015, 1015, 1010, 1010, 1015, 1010, 1008, 1006, 1005, 1005, 1005, 1005],
      [1000, 1002, 1004, 1005, 1002, 1004, 1002, 1003, 1005, 1004, 1003, 1002, 1003, 1003, 1004, 1004],
      { 0: 'Diskon T+0', 4: 'Lot Tipis', 9: 'Arbitrase Masuk', 14: 'Spread Menutup' }
    ),
    causalSteps: [
      {
        id: 'ab1-s1',
        stepOrder: 1,
        stageTag: 'Pemicu Celah',
        shortLabel: 'Jual Mendesak di T+0',
        title: 'Kebutuhan Kas Hari Ini Membuka Diskon di Pasar Tunai',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Penjual yang wajib menutup kewajiban kas hari yang sama tidak bisa menunggu T+2 di papan Reguler, sehingga rela melepas saham dengan diskon 1,5%–2% di Pasar Tunai.',
        frictionLimit: 'Volume di Pasar Tunai biasanya jauh lebih kecil daripada papan Reguler.',
        behavioralTrap: 'Free-Lunch Illusion: hanya melihat angka selisih kotor tanpa mengecek kedalaman antrean dan settlement.',
        visualCue: 'H1–H4 menunjukkan jarak paling lebar antara garis Reguler (Rp1.020) dan Tunai (Rp1.000).',
        linkedTheoryId: 'theory-1561',
      },
      {
        id: 'ab1-s2',
        stepOrder: 2,
        stageTag: 'Hitung Friksi',
        shortLabel: 'Fee, Pajak & Spread',
        title: 'Biaya Dua Sisi Menggerus Sebagian Besar Spread Kotor',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Eksekusi beli + jual menanggung komisi broker dua kali, pajak final penjualan 0,1%, selisih fraksi harga (tick size), serta risiko satu sisi belum terisi (leg risk).',
        frictionLimit: 'Jika friksi total 1,15%, celah kotor 1,5% hanya menyisakan margin bersih 0,35% sebelum risiko gagal.',
        behavioralTrap: 'Fee Blindness: mengira biaya transaksi saham selalu bisa diabaikan.',
        visualCue: 'Pada grafik bawah H5–H8, batang spread kotor mulai turun mendekati garis biaya friksi.',
        linkedTheoryId: 'theory-1581',
      },
      {
        id: 'ab1-s3',
        stepOrder: 3,
        stageTag: 'Kompetisi Pasar',
        shortLabel: 'Penyeimbang Cepat Masuk',
        title: 'Arbitrase Otomatis & Meja Institusi Menyempitkan Jarak',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Pelaku dengan biaya broker sangat rendah dan persediaan saham siap jual (tanpa menunggu T+2) segera menyerap celah, mendorong dua papan bergerak saling mendekat.',
        frictionLimit: 'Ritel dengan fee lebih tinggi kalah cepat dibandingkan institusi berbiaya mikro.',
        behavioralTrap: 'Latency Overconfidence: yakin masih kebagian celah walau eksekusi manual lambat.',
        visualCue: 'H9–H12 memperlihatkan dua garis harga berangsur menyempit di bawah 0,8%.',
        linkedTheoryId: 'theory-1471',
      },
      {
        id: 'ab1-s4',
        stepOrder: 4,
        stageTag: 'Keseimbangan Baru',
        shortLabel: 'Efisiensi Tercapai',
        title: 'Spread Menyusut ke Bawah Ambang Biaya (No-Arbitrage Band)',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Ketika spread kotor jatuh di bawah biaya transaksi total (~0,1%–0,5%), tidak ada lagi insentif ekonomis untuk melakukan arbitrase. Itulah makna praktis efisiensi pasar.',
        frictionLimit: 'Celah kecil yang tersisa murni mencerminkan nilai waktu kas 2 hari dan biaya minimum bursa.',
        behavioralTrap: 'Overtrading: memaksa masuk saat celah bersih sudah negatif sehingga rugi biaya.',
        visualCue: 'H13–H16 mendatar dengan spread bersih di dekat nol atau negatif.',
        linkedTheoryId: 'theory-1241',
      },
    ],
    checkpoints: [
      {
        id: 'ab1-k1',
        code: 'K1',
        periodIndex: 0,
        headline: 'H1: Reguler Rp1.020 vs Tunai Rp1.000 (Spread Kotor +2,0%)',
        boardSituationNote: 'Hanya tersedia 400 lot di Offer Tunai, sementara kebutuhan jual cepat masih berlangsung.',
        options: [
          {
            id: 'ab1-k1-a',
            code: 'A',
            label: 'Hitung Total Friksi Dulu; Pasang Limit Order di Dua Kaki Sesuai Lot Tersedia',
            styleTag: 'Presisi Dua Kaki',
            outcome: 'optimal',
            baseGrossReturnPct: 2.0,
            frictionMult: 0.9,
            riskPenaltyMult: 0.008,
            disciplineScore: 97,
            whyOutcomeOccurs:
              'Verifikasi biaya bersih dan ukuran lot melindungi Anda dari slippage sekaligus mengunci sisa spread bersih positif.',
            playbookRule: 'Hanya eksekusi arbitrase lintas papan jika spread kotor ≥ 1,6× total friksi dua sisi.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ab1-k1-b',
            code: 'B',
            label: 'Uji Ukuran Kecil dengan Limit Order di Tunai & Tunggu Isi Penuh Sebelum Jual',
            styleTag: 'Uji Konservatif',
            outcome: 'prudent',
            baseGrossReturnPct: 1.4,
            frictionMult: 0.95,
            riskPenaltyMult: 0.012,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Menjaga skala tetap kecil menekan risiko tidak kebagian lot (leg risk).',
            playbookRule: 'Jangan menjual kaki kedua sebelum kaki pertama benar-benar terkonfirmasi terisi.',
            linkedTheoryId: 'theory-1561',
          },
          {
            id: 'ab1-k1-c',
            code: 'C',
            label: 'Hajar Market Order Besar di Tunai Tanpa Menghitung Pajak & Biaya Carry',
            styleTag: 'Lupa Biaya Total',
            outcome: 'risky',
            baseGrossReturnPct: 1.0,
            frictionMult: 1.45,
            riskPenaltyMult: 0.022,
            disciplineScore: 44,
            whyOutcomeOccurs:
              'Slippage akibat menyapu papan tipis dan pajak/fee memakan seluruh keunggulan tipis.',
            playbookRule: 'Market order hampir selalu membunuh profit arbitrase berspread sempit.',
            linkedTheoryId: 'theory-1431',
          },
          {
            id: 'ab1-k1-d',
            code: 'D',
            label: 'Pakai Margin Penuh untuk Mengejar Celah Kecil di Papan Tipis',
            styleTag: 'Overleverage Celah',
            outcome: 'trap',
            baseGrossReturnPct: 0.8,
            frictionMult: 1.8,
            riskPenaltyMult: 0.04,
            disciplineScore: 14,
            whyOutcomeOccurs:
              'Bunga margin dan risiko gagal isi mengubah peluang kecil menjadi kerugian bersih signifikan.',
            playbookRule: 'Jangan pernah menggunakan bunga margin untuk mengejar spread jangka sangat pendek.',
            linkedTheoryId: 'theory-1961',
          },
        ],
      },
      {
        id: 'ab1-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'H7: Spread menyempit ke +0,80% (Reguler Rp1.010 vs Tunai Rp1.002)',
        boardSituationNote: 'Jarak kotor kini lebih tipis dibanding rata-rata biaya total dua sisi (1,15%).',
        options: [
          {
            id: 'ab1-k2-a',
            code: 'A',
            label: 'Hentikan Transaksi Arbitrase Baru & Simpan Kas (Tunggu Celah > Biaya)',
            styleTag: 'Patuh No-Arb Band',
            outcome: 'optimal',
            baseGrossReturnPct: 1.4,
            frictionMult: 0.25,
            riskPenaltyMult: 0.004,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Menghormati ambang biaya mencegah kerugian pasti akibat fee drag dan pajak saat pasar sudah efisien.',
            playbookRule: 'Ketika spread kotor lebih kecil dari total biaya, tidak bertindak adalah keputusan terbaik.',
            linkedTheoryId: 'theory-1241',
          },
          {
            id: 'ab1-k2-b',
            code: 'B',
            label: 'Pantau Saja Lewat Alert Harga Tanpa Menempatkan Modal',
            styleTag: 'Observasi Efisien',
            outcome: 'prudent',
            baseGrossReturnPct: 0.9,
            frictionMult: 0.3,
            riskPenaltyMult: 0.006,
            disciplineScore: 88,
            whyOutcomeOccurs:
              'Modal tetap bebas biaya sambil menunggu jika sewaktu-waktu muncul penjualan mendesak baru.',
            playbookRule: 'Otomatiskan pemantauan celah alih-alih memaksa eksekusi manual di tengah spread tipis.',
            linkedTheoryId: 'theory-1471',
          },
          {
            id: 'ab1-k2-c',
            code: 'C',
            label: 'Tetap Masuk dengan Harapan Reguler Naik Lagi Besok',
            styleTag: 'Berubah Spekulasi',
            outcome: 'risky',
            baseGrossReturnPct: 0.2,
            frictionMult: 1.3,
            riskPenaltyMult: 0.025,
            disciplineScore: 42,
            whyOutcomeOccurs:
              'Anda tidak lagi melakukan arbitrase murni, melainkan bertaruh arah harga sambil menanggung biaya.',
            playbookRule: 'Jangan mencampuradukkan arbitrase bebas-risiko dengan tebakan arah harga.',
            linkedTheoryId: 'theory-0821',
          },
          {
            id: 'ab1-k2-d',
            code: 'D',
            label: 'Tingkatkan Ukuran Transaksi Agar Untung Rupiahnya Terasa Besar',
            styleTag: 'Lipatgandakan Rugi',
            outcome: 'trap',
            baseGrossReturnPct: -0.2,
            frictionMult: 1.9,
            riskPenaltyMult: 0.038,
            disciplineScore: 12,
            whyOutcomeOccurs:
              'Memperbesar lot pada celah bernilai bersih negatif hanya melipatgandakan kerugian fee & slippage.',
            playbookRule: 'Jika persentase bersihnya negatif, volume berapa pun tetap menghasilkan rugi.',
            linkedTheoryId: 'theory-1961',
          },
        ],
      },
      {
        id: 'ab1-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'H14: Harga Reguler Rp1.005 vs Tunai Rp1.003 (Spread +0,20%)',
        boardSituationNote: 'Pasar telah konvergen penuh; hanya institusi berbiaya mikro yang bisa menyeimbangkan selisih tick.',
        options: [
          {
            id: 'ab1-k3-a',
            code: 'A',
            label: 'Tutup Siklus Evaluasi & Catat Ambang Biaya Pribadi Untuk Peluang Berikutnya',
            styleTag: 'Disiplin Evaluasi',
            outcome: 'optimal',
            baseGrossReturnPct: 1.2,
            frictionMult: 0.15,
            riskPenaltyMult: 0.002,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Menghitung biaya nyata pribadi memastikan Anda hanya bertindak saat celah benar-benar menguntungkan.',
            playbookRule: 'Simpan angka ambang impas biaya broker + pajak Anda di catatan transaksi.',
            linkedTheoryId: 'theory-1581',
          },
          {
            id: 'ab1-k3-b',
            code: 'B',
            label: 'Alihkan Fokus ke Strategi Investasi Inti Berbasis Valuasi',
            styleTag: 'Fokus Modal Sehat',
            outcome: 'prudent',
            baseGrossReturnPct: 0.8,
            frictionMult: 0.2,
            riskPenaltyMult: 0.004,
            disciplineScore: 87,
            whyOutcomeOccurs:
              'Efisiensi tinggi di saham likuid membuat usaha arbitrase kecil sering kalah efisien dari alokasi jangka panjang.',
            playbookRule: 'Gunakan energi riset di area yang tidak didominasi algoritma berkecepatan tinggi.',
            linkedTheoryId: 'theory-0151',
          },
          {
            id: 'ab1-k3-c',
            code: 'C',
            label: 'Bolak-Balik Beli-Jual 1 Tick Untuk Mengejar Receh',
            styleTag: 'Overtrading Tick',
            outcome: 'risky',
            baseGrossReturnPct: -0.3,
            frictionMult: 1.5,
            riskPenaltyMult: 0.02,
            disciplineScore: 36,
            whyOutcomeOccurs:
              'Biaya transaksi berulang memakan lebih besar dari 1 tick pada saham Rp1.000-an.',
            playbookRule: 'Selalu bandingkan nilai 1 tick terhadap total fee pulang-pergi.',
            linkedTheoryId: 'theory-1501',
          },
          {
            id: 'ab1-k3-d',
            code: 'D',
            label: 'Memaksa Transaksi di Pasar Negosiasi Tanpa Memahami Risiko Counterparty',
            styleTag: 'Risiko Tanpa Proteksi',
            outcome: 'trap',
            baseGrossReturnPct: -0.9,
            frictionMult: 1.85,
            riskPenaltyMult: 0.04,
            disciplineScore: 14,
            whyOutcomeOccurs:
              'Kesepakatan tidak likuid di papan negosiasi membawa risiko eksekusi dan diskon keluar yang lebih mahal.',
            playbookRule: 'Jangan memasuki papan negosiasi tanpa perhitungan nilai wajar dan likuiditas keluar.',
            linkedTheoryId: 'theory-0811',
          },
        ],
      },
    ],
  },
  {
    id: 'arb-waran-konversi',
    title: 'Paritas Waran & HMETD vs Saham Induk (Jebakan Jeda Tebus)',
    shortTitle: 'Waran & HMETD Parity',
    categoryTag: 'Konversi & Induk · Risiko Waktu Tunggu',
    marketContext: 'Simulasi Saham Induk vs Nilai Paritas Waran/HMETD',
    difficulty: 'MENENGAH',
    boardALabel: 'Harga Saham Induk (Reguler)',
    boardBLabel: 'Biaya Paritas (Waran + Tebus)',
    boardCLabel: 'Saham Induk (Tunai T+0)',
    boardCSettlement: 'T+0 Kas Hari Ini',
    boardCPriceOffsetPct: -0.6,
    boardCLiquidity: 'Sedang',
    grossIllusionText:
      '“Waran Rp120 + harga tebus Rp800 cuma Rp920, padahal saham induknya di Rp1.000! Diskon gratis +8,7%.”',
    netRealityText:
      'Selama jeda tunggu 5–7 hari pencatatan saham hasil konversi, harga induk bisa jatuh mendekati Rp940 dan memakan seluruh diskon ditambah biaya transaksi.',
    whySummary:
      'Diskon paritas antara instrumen turunan (waran/HMETD) dan saham induk jarang merupakan “uang gratis” jika investor tidak dapat menjual induknya saat ini juga untuk mengunci harga. Jeda konversi melahirkan risiko pergerakan harga penuh.',
    actionSummary:
      'Hitung harga paritas tebus secara tepat (harga hak + harga tebus), masukkan margin keamanan terhadap penurunan induk selama jeda konversi, dan hindari spekulasi berlebihan di hari akhir perdagangan hak.',
    defaultParams: {
      totalFrictionPct: 1.4,
      executionRiskPct: 48,
    },
    relatedTheoryIds: [
      'theory-1571', // Waran Terstruktur & Rasio Konversi
      'theory-1541', // Harga Teoretis Right Issue (HMETD)
      'theory-1561', // Settlement T+2 & Cash Management
      'theory-1431', // Implementation Shortfall (IS)
      'theory-0151', // Arbitrage Pricing Theory (APT)
    ],
    timeline: makeTimeline(
      [1000, 995, 990, 985, 975, 965, 955, 950, 945, 940, 942, 945, 946, 948, 950, 950],
      [920, 922, 924, 926, 928, 930, 932, 934, 936, 938, 940, 942, 944, 946, 948, 948],
      { 0: 'Diskon Lebar', 4: 'Jeda Tebus', 9: 'Saham Induk Turun', 14: 'Listing Baru' }
    ),
    causalSteps: [
      {
        id: 'ab2-s1',
        stepOrder: 1,
        stageTag: 'Celah Paritas',
        shortLabel: 'Tampak Diskon +8,7%',
        title: 'Rumus Paritas Waran/HMETD Memancing Pembeli Cepat',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Harga hak/waran sering diperdagangkan di bawah selisih harga induk dikurangi harga tebus karena keterbatasan dana tunai pemegang lama untuk menebus.',
        frictionLimit: 'Biaya modal untuk menebus penuh jauh lebih besar dari sekadar harga warannya.',
        behavioralTrap: 'Mental Accounting: hanya melihat harga waran yang murah secara nominal (Rp120), lupa menyiapkan Rp800 tebus.',
        visualCue: 'H1–H4 menampilkan jurang lebar antara Rp1.000 (Induk) dan Rp920 (Biaya Paritas).',
        linkedTheoryId: 'theory-1571',
      },
      {
        id: 'ab2-s2',
        stepOrder: 2,
        stageTag: 'Risiko Jeda Tebus',
        shortLabel: 'Tidak Bisa Lindung Nilai',
        title: 'Saham Hasil Konversi Belum Bisa Dijual Saat Harga Induk Turun',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Tanpa fasilitas short selling bebas di BEI, pembeli hak tidak bisa mengunci harga induk di Rp1.000. Tekanan jual dari peserta arbitrase lain justru menarik harga induk turun ke Rp950.',
        frictionLimit: 'Risiko pergerakan arah induk jauh melampaui potongan biaya broker biasa.',
        behavioralTrap: 'Static-Price Illusion: mengira harga induk akan diam saja menunggu saham baru tercatat.',
        visualCue: 'H5–H8 menunjukkan garis induk merosot cepat menuju garis paritas.',
        linkedTheoryId: 'theory-1541',
      },
      {
        id: 'ab2-s3',
        stepOrder: 3,
        stageTag: 'Tekanan Suplai Baru',
        shortLabel: 'Konvergensi ke Bawah',
        title: 'Mendekati Tanggal Pencatatan Saham Baru, Diskon Habis Terpakai',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Pasar mengantisipasi banjir suplai saham baru hasil tebus di harga Rp920–Rp940 sehingga harga induk menyesuaikan turun terlebih dahulu.',
        frictionLimit: 'Rasio konversi yang tidak 1:1 dan biaya administrasi tebus menambah selisih tersembunyi.',
        behavioralTrap: 'Panic Hold: terjebak menunggu impas ketika harga induk menembus ke bawah biaya paritas.',
        visualCue: 'H9–H12 memperlihatkan selisih kotor menyusut tinggal di bawah 0,6%.',
        linkedTheoryId: 'theory-1561',
      },
      {
        id: 'ab2-s4',
        stepOrder: 4,
        stageTag: 'Listing Selesai',
        shortLabel: 'Laba Nyaris Impas',
        title: 'Setelah Friksi & Pajak, Selisih Nyata Menjadi Sangat Tipis',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Saat saham baru akhirnya dapat dijual di H14–H16, harga berada di Rp948–Rp950—nyaris menyamai modal paritas setelah biaya transaksi.',
        frictionLimit: 'Risiko turunnya induk selama jeda membuat rasio risiko/imbal hasil sering kurang memadai.',
        behavioralTrap: 'Hindsight Regret: lupa memperhitungkan bahwa penurunan induk adalah konsekuensi alami suplai baru.',
        visualCue: 'H13–H16 kedua kurva menempel rapat di sekitar Rp948–Rp950.',
        linkedTheoryId: 'theory-0151',
      },
    ],
    checkpoints: [
      {
        id: 'ab2-k1',
        code: 'K1',
        periodIndex: 0,
        headline: 'H1: Induk Rp1.000 vs Biaya Paritas Waran/HMETD Rp920 (+8,7% kotor)',
        boardSituationNote: 'Saham hasil tebus baru akan tercatat dan bisa dijual dalam 6 hari bursa.',
        options: [
          {
            id: 'ab2-k1-a',
            code: 'A',
            label: 'Tebus Hanya Jika Anda Memang Ingin Memegang Saham Induk di Rp920 + Buffer ≥5%',
            styleTag: 'Value + Parity',
            outcome: 'optimal',
            baseGrossReturnPct: 3.0,
            frictionMult: 0.7,
            riskPenaltyMult: 0.012,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Menganggap diskon paritas sebagai diskon beli saham induk—bukan arbitrase bebas risiko—menjaga ekspektasi dan sizing tetap sehat.',
            playbookRule: 'Hitung apakah harga paritas sudah memberi Margin of Safety bila induk turun 5–8%.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'ab2-k1-b',
            code: 'B',
            label: 'Sisihkan Porsi Kecil & Siapkan Kas Penuh Tanpa Menjual Aset Inti Secara Panik',
            styleTag: 'Kas Disiplin',
            outcome: 'prudent',
            baseGrossReturnPct: 1.8,
            frictionMult: 0.85,
            riskPenaltyMult: 0.016,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Kesiapan kas penuh menghindari denda atau kegagalan eksekusi tebus.',
            playbookRule: 'Selalu hitung total kebutuhan rupiah tebus sebelum membeli waran atau HMETD.',
            linkedTheoryId: 'theory-1571',
          },
          {
            id: 'ab2-k1-c',
            code: 'C',
            label: 'Beli Waran Tanpa Mengecek Rasio Konversi & Tanggal Jatuh Tempo',
            styleTag: 'Lupa Detail Kontrak',
            outcome: 'risky',
            baseGrossReturnPct: -0.8,
            frictionMult: 1.25,
            riskPenaltyMult: 0.028,
            disciplineScore: 40,
            whyOutcomeOccurs:
              'Kesalahan membaca rasio atau jadwal kedaluwarsa bisa melenyapkan nilai instrumen secara total.',
            playbookRule: 'Verifikasi rasio konversi, harga tebus, dan batas akhir tebus di prospektus resmi.',
            linkedTheoryId: 'theory-1571',
          },
          {
            id: 'ab2-k1-d',
            code: 'D',
            label: 'Pinjam Dana Penuh Demi Menebus Karena Mengira Untung +8,7% Pasti Terkunci',
            styleTag: 'Ilusi Free Lunch',
            outcome: 'trap',
            baseGrossReturnPct: -1.4,
            frictionMult: 1.75,
            riskPenaltyMult: 0.045,
            disciplineScore: 14,
            whyOutcomeOccurs:
              'Saat induk turun 5% selama jeda konversi, seluruh margin menguap sementara biaya bunga tetap berjalan.',
            playbookRule: 'Arbitrase tanpa lindung nilai (naked parity) tetap mengandung risiko penuh harga induk.',
            linkedTheoryId: 'theory-0151',
          },
        ],
      },
      {
        id: 'ab2-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'H7: Induk turun ke Rp955 sementara paritas naik ke Rp932 (+2,5% kotor)',
        boardSituationNote: 'Jeda listing tersisa 3 hari dan suplai antisipasi mulai muncul di papan Offer.',
        options: [
          {
            id: 'ab2-k2-a',
            code: 'A',
            label: 'Hentikan Tambah Hak Baru & Fokus Evaluasi Fundamental Saham Induk',
            styleTag: 'Evaluasi Ulang',
            outcome: 'optimal',
            baseGrossReturnPct: 2.0,
            frictionMult: 0.4,
            riskPenaltyMult: 0.008,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Sisa diskon sudah tidak lagi memadai untuk menutup risiko arah harga dan biaya transaksi.',
            playbookRule: 'Jangan mengejar celah paritas tipis ketika jeda konversi masih berjalan.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'ab2-k2-b',
            code: 'B',
            label: 'Jual Saham Induk Lama yang Sudah Dimiliki di Rp955 Untuk Mengunci Selisih',
            styleTag: 'Natural Hedge',
            outcome: 'prudent',
            baseGrossReturnPct: 1.6,
            frictionMult: 0.75,
            riskPenaltyMult: 0.01,
            disciplineScore: 89,
            whyOutcomeOccurs:
              'Jika Anda sudah punya saham induk lama, menjual sebagian induk sambil menebus hak menggantikan posisi dengan biaya lebih rendah.',
            playbookRule: 'Pemegang saham lama memiliki keunggulan lindung nilai alami dibanding pembeli baru.',
            linkedTheoryId: 'theory-1561',
          },
          {
            id: 'ab2-k2-c',
            code: 'C',
            label: 'Tambah Beli Waran Lagi Mengira Harga Induk Pasti Balik ke Rp1.000',
            styleTag: 'Anchoring Lama',
            outcome: 'risky',
            baseGrossReturnPct: -0.9,
            frictionMult: 1.3,
            riskPenaltyMult: 0.028,
            disciplineScore: 38,
            whyOutcomeOccurs:
              'Menumpuk eksposur di tengah tekanan suplai baru memperbesar kerugian jika induk terus turun.',
            playbookRule: 'Sesuaikan ekspektasi harga induk dengan efek dilusi dan suplai baru.',
            linkedTheoryId: 'theory-1431',
          },
          {
            id: 'ab2-k2-d',
            code: 'D',
            label: 'Panik Jual Waran di Diskon Ekstrem Tanpa Menghitung Ulang Nilai Intrinsiknya',
            styleTag: 'Panik Jual Murah',
            outcome: 'trap',
            baseGrossReturnPct: -2.2,
            frictionMult: 1.5,
            riskPenaltyMult: 0.036,
            disciplineScore: 16,
            whyOutcomeOccurs:
              'Menjual panik di papan tipis menyerahkan nilai sisa kepada pembeli yang lebih sabar.',
            playbookRule: 'Selalu hitung ulang nilai paritas sebelum menjual hak di papan tidak likuid.',
            linkedTheoryId: 'theory-0811',
          },
        ],
      },
      {
        id: 'ab2-k3',
        code: 'K3',
        periodIndex: 14,
        headline: 'H15: Saham hasil tebus resmi tercatat; Induk Rp950 vs Modal Paritas Rp948',
        boardSituationNote: 'Konvergensi selesai; keputusan bergantung pada kualitas bisnis jangka panjang.',
        options: [
          {
            id: 'ab2-k3-a',
            code: 'A',
            label: 'Evaluasi Kembali Berbasis Valuasi & ROIC; Pertahankan Hanya Jika Tesis Sehat',
            styleTag: 'Kembali ke Fundamental',
            outcome: 'optimal',
            baseGrossReturnPct: 1.9,
            frictionMult: 0.35,
            riskPenaltyMult: 0.006,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Setelah celah arbitrase tertutup, satu-satunya alasan menahan saham adalah kinerja fundamentalnya.',
            playbookRule: 'Pisahkan fase eksekusi arbitrase dari fase kepemilikan jangka panjang.',
            linkedTheoryId: 'theory-0151',
          },
          {
            id: 'ab2-k3-b',
            code: 'B',
            label: 'Keluar Rapi Dengan Limit Order Jika Tesis Awal Murni Arbitrase Jangka Pendek',
            styleTag: 'Tutup Bersih',
            outcome: 'prudent',
            baseGrossReturnPct: 0.8,
            frictionMult: 0.65,
            riskPenaltyMult: 0.008,
            disciplineScore: 86,
            whyOutcomeOccurs:
              'Disiplin keluar saat acara korporasi berakhir membebaskan kas untuk peluang berikutnya.',
            playbookRule: 'Gunakan limit order untuk menghindari pelebaran spread saat banyak peserta listing keluar bersama.',
            linkedTheoryId: 'theory-1451',
          },
          {
            id: 'ab2-k3-c',
            code: 'C',
            label: 'Banting Market Order Besar Saat Sesi Pembukaan Hari Listing',
            styleTag: 'Slippage Pembukaan',
            outcome: 'risky',
            baseGrossReturnPct: -0.9,
            frictionMult: 1.4,
            riskPenaltyMult: 0.022,
            disciplineScore: 40,
            whyOutcomeOccurs:
              'Menjual agresif di menit awal hari listing tepat bertemu gelombang penjualan massal peserta lain.',
            playbookRule: 'Hindari market order di sesi pembukaan hari pencatatan saham baru.',
            linkedTheoryId: 'theory-1471',
          },
          {
            id: 'ab2-k3-d',
            code: 'D',
            label: 'Lupa Mengecek Jadwal & Biarkan Hak Hangus Tanpa Ditebus atau Dijual',
            styleTag: 'Kelalaian Fatal',
            outcome: 'trap',
            baseGrossReturnPct: -4.2,
            frictionMult: 1.0,
            riskPenaltyMult: 0.05,
            disciplineScore: 8,
            whyOutcomeOccurs:
              'Hak yang kedaluwarsa tanpa tindakan langsung bernilai nol dan menghasilkan kerugian 100% modal hak.',
            playbookRule: 'Pasang pengingat kalender minimal H-3 sebelum batas akhir perdagangan atau tebus hak.',
            linkedTheoryId: 'theory-1541',
          },
        ],
      },
    ],
  },
  {
    id: 'arb-tender-mto',
    title: 'Spread Penawaran Tender Wajib (MTO) & Risiko Jadwal Eksekusi',
    shortTitle: 'Arbitrase Tender (MTO)',
    categoryTag: 'Event-Driven · Harga MTO vs Pasar',
    marketContext: 'Simulasi Akuisisi Emiten BEI · Target MTO Rp1.200',
    difficulty: 'MENENGAH',
    boardALabel: 'Harga Penawaran Tender (MTO)',
    boardBLabel: 'Harga Papan Reguler',
    boardCLabel: 'Pasar Tunai (T+0)',
    boardCSettlement: 'T+0 Kas Hari Ini',
    boardCPriceOffsetPct: -0.4,
    boardCLiquidity: 'Sedang',
    grossIllusionText:
      '“Pengendali baru wajib tender di Rp1.200, sekarang pasar masih Rp1.110—berarti pasti untung +8,1% tinggal tunggu!”',
    netRealityText:
      'Spread MTO mencerminkan biaya dana selama proses persetujuan berbulan-bulan, risiko penundaan jadwal atau persyaratan regulasi, serta potongan fee & pajak tender.',
    whySummary:
      'Dalam arbitrase merger/MTO, pasar menghargai probabilitas kegagalan dan nilai waktu uang (cost of capital). Semakin lama jadwal pembayaran dan semakin tidak pasti syarat regulator, semakin lebar spread antara harga pasar dan harga tender.',
    actionSummary:
      'Hitung imbal hasil tahunan (annualized spread) setelah biaya, pantau dokumen resmi prospektus MTO, dan batasi ukuran posisi agar tidak terpukul jika jadwal mundur atau batal.',
    defaultParams: {
      totalFrictionPct: 1.25,
      executionRiskPct: 32,
    },
    relatedTheoryIds: [
      'theory-2281', // Penawaran Tender Wajib (MTO)
      'theory-2201', // Spread Arbitrase Merger
      'theory-1581', // Pajak Final Saham & Dividen RI
      'theory-1521', // Papan Pencatatan & Pemantauan Khusus
      'theory-1431', // Implementation Shortfall (IS)
    ],
    timeline: makeTimeline(
      [1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200, 1200],
      [1110, 1122, 1134, 1142, 1130, 1138, 1152, 1164, 1172, 1178, 1184, 1188, 1192, 1194, 1196, 1198],
      { 0: 'Rilis Niat MTO', 4: 'Tanya Jawab OJK', 8: 'Jadwal Pasti', 14: 'Pembayaran' }
    ),
    causalSteps: [
      {
        id: 'ab3-s1',
        stepOrder: 1,
        stageTag: 'Pengumuman Awal',
        shortLabel: 'Diskon Lebar +8,1%',
        title: 'Ketidakpastian Jadwal Membuat Harga Pasar Tertahan di Rp1.110',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Pada tahap niat awal, belum ada kepastian tanggal pembayaran maupun jumlah saham yang wajib dibeli jika melampaui batas. Investor meminta premi risiko atas ketidakpastian tersebut.',
        frictionLimit: 'Modal akan mengendap beberapa bulan dan kehilangan peluang di saham lain.',
        behavioralTrap: 'Nominal-Spread Bias: menilai +8,1% tanpa menimbang berapa bulan durasi tunggunya.',
        visualCue: 'H1–H4 memperlihatkan garis Reguler (Rp1.110) berada jauh di bawah atap MTO (Rp1.200).',
        linkedTheoryId: 'theory-2281',
      },
      {
        id: 'ab3-s2',
        stepOrder: 2,
        stageTag: 'Uji Regulasi',
        shortLabel: 'Rumor Tunda Melebarkan Celah',
        title: 'Pertanyaan Regulator Sempat Menekan Harga Balik ke Rp1.130',
        highlightStartIdx: 4,
        highlightEndIdx: 6,
        whyItHappens:
          'Setiap penundaan dokumen atau klarifikasi teknis membuat arb-trader defensif memangkas posisi sehingga spread kembali melebar sesaat.',
        frictionLimit: 'Risiko pembatalan penuh bisa menjatuhkan harga ke level pra-akuisisi.',
        behavioralTrap: 'Panic Exit on Delay: menjual seluruh posisi saat keterlambatan administratif biasa terjadi.',
        visualCue: 'H5–H7 menampilkan cekungan kecil di Rp1.130 sebelum kembali menanjak.',
        linkedTheoryId: 'theory-2201',
      },
      {
        id: 'ab3-s3',
        stepOrder: 3,
        stageTag: 'Jadwal Efektif',
        shortLabel: 'Spread Menyempit Tajam',
        title: 'Kepastian Prospektus Final Menarik Harga Mendekati Rp1.185',
        highlightStartIdx: 7,
        highlightEndIdx: 11,
        whyItHappens:
          'Setelah tanggal pendaftaran dan pembayaran resmi ditetapkan, risiko kegagalan turun drastis sehingga sisa spread tinggal mencerminkan biaya transaksi dan nilai waktu singkat.',
        frictionLimit: 'Pajak final penjualan dan fee broker tender mengurangi imbal hasil bersih akhir.',
        behavioralTrap: 'Late Chasing: baru membeli di Rp1.188 padahal sisa laba bersih sudah nyaris nol.',
        visualCue: 'H8–H12 memperlihatkan konvergensi halus dari Rp1.164 menuju Rp1.188.',
        linkedTheoryId: 'theory-1581',
      },
      {
        id: 'ab3-s4',
        stepOrder: 4,
        stageTag: 'Penyelesaian',
        shortLabel: 'Konvergensi ke Rp1.198',
        title: 'Pembayaran Tender Menutup Seluruh Celah Harga',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Pada hari akhir pendaftaran dan pembayaran, perbedaan harga pasar vs MTO menyusut hingga sekadar 1 tick dan biaya administrasi.',
        frictionLimit: 'Waspadai saham berisiko berpindah ke papan pemantauan khusus pasca-MTO jika free float menipis.',
        behavioralTrap: 'Lupa Mengajukan Formulir: telat mendaftarkan saham ke sekuritas tepat waktu.',
        visualCue: 'H13–H16 menempel tepat di bawah garis Rp1.200.',
        linkedTheoryId: 'theory-1521',
      },
    ],
    checkpoints: [
      {
        id: 'ab3-k1',
        code: 'K1',
        periodIndex: 0,
        headline: 'H1: Pengumuman MTO Rp1.200 vs Harga Reguler Rp1.110 (+8,1% kotor)',
        boardSituationNote: 'Proses verifikasi regulasi & jadwal pembayaran diperkirakan memakan waktu 3–4 bulan.',
        options: [
          {
            id: 'ab3-k1-a',
            code: 'A',
            label: 'Hitung Net Annualized Spread & Batasi Posisi ≤10% Portofolio Sampai Dokumen Final',
            styleTag: 'Sizing Event-Driven',
            outcome: 'optimal',
            baseGrossReturnPct: 4.5,
            frictionMult: 0.75,
            riskPenaltyMult: 0.015,
            disciplineScore: 97,
            whyOutcomeOccurs:
              'Mengatur ukuran sesuai risiko regulasi sambil menangkap spread lebar di awal memberi hasil seimbang.',
            playbookRule: 'Pada arbitrase MTO, selalu batasi porsi karena risiko batal bersifat asimetris ke bawah.',
            linkedTheoryId: 'theory-2281',
          },
          {
            id: 'ab3-k1-b',
            code: 'B',
            label: 'Tunggu Keterbukaan Prospektus Final Meski Spread Lebih Kecil',
            styleTag: 'Prioritas Kepastian',
            outcome: 'prudent',
            baseGrossReturnPct: 2.8,
            frictionMult: 0.7,
            riskPenaltyMult: 0.008,
            disciplineScore: 88,
            whyOutcomeOccurs:
              'Anda menukar sebagian potensi laba dengan penurunan drastis risiko gagal transaksi.',
            playbookRule: 'Lebih baik mengambil laba bersih lebih kecil yang pasti daripada mengejar janji belum final.',
            linkedTheoryId: 'theory-2201',
          },
          {
            id: 'ab3-k1-c',
            code: 'C',
            label: 'Masuk Tanpa Membaca Klausul Pengecualian & Risiko Free Float',
            styleTag: 'Abaikan Prospektus',
            outcome: 'risky',
            baseGrossReturnPct: 0.6,
            frictionMult: 1.25,
            riskPenaltyMult: 0.028,
            disciplineScore: 42,
            whyOutcomeOccurs:
              'Ketidaktahuan soal jadwal, prasyarat, atau potensi papan khusus pasca-MTO bisa menjebak likuiditas.',
            playbookRule: 'Baca dokumen resmi MTO baris demi baris sebelum menempatkan dana.',
            linkedTheoryId: 'theory-1521',
          },
          {
            id: 'ab3-k1-d',
            code: 'D',
            label: 'All-In Pakai Modal Pinjaman Karena Mengira Rp1.200 Pasti 100% Terjamin',
            styleTag: 'Asimetri Fatal',
            outcome: 'trap',
            baseGrossReturnPct: -0.8,
            frictionMult: 1.8,
            riskPenaltyMult: 0.048,
            disciplineScore: 10,
            whyOutcomeOccurs:
              'Jika akuisisi tertunda lama atau batal, bunga pinjaman dan jatuhnya harga ke pra-rumor dapat menghancurkan modal.',
            playbookRule: 'Tidak ada arbitrase MTO yang 100% bebas risiko—jangan pernah pakai all-in atau leverage.',
            linkedTheoryId: 'theory-2201',
          },
        ],
      },
      {
        id: 'ab3-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'H9: Jadwal efektif disetujui; Harga Rp1.172 (sisa spread +2,4% kotor)',
        boardSituationNote: 'Risiko regulasi menyusut tajam namun sebagian besar kenaikan sudah terjadi.',
        options: [
          {
            id: 'ab3-k2-a',
            code: 'A',
            label: 'Pertahankan Porsi Awal Hingga Konvergensi & Siapkan Administrasi Tender',
            styleTag: 'Eksekusi Terencana',
            outcome: 'optimal',
            baseGrossReturnPct: 2.6,
            frictionMult: 0.6,
            riskPenaltyMult: 0.008,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Mengawal sisa spread tanpa menambah biaya baru memaksimalkan laba bersih yang sudah diraih.',
            playbookRule: 'Konfirmasikan tenggat pengajuan formulir MTO ke sekuritas jauh sebelum hari penutupan.',
            linkedTheoryId: 'theory-2281',
          },
          {
            id: 'ab3-k2-b',
            code: 'B',
            label: 'Jual di Pasar Reguler Bila Spread Bersih Sisa Lebih Kecil Dari Imbal Hasil Kas',
            styleTag: 'Efisiensi Modal',
            outcome: 'prudent',
            baseGrossReturnPct: 2.1,
            frictionMult: 0.7,
            riskPenaltyMult: 0.004,
            disciplineScore: 89,
            whyOutcomeOccurs:
              'Menjual langsung membebaskan kas lebih cepat tanpa menunggu proses penyelesaian tender.',
            playbookRule: 'Bandingkan sisa spread tender terhadap bunga SBN/kas bebas risiko pada durasi yang sama.',
            linkedTheoryId: 'theory-1431',
          },
          {
            id: 'ab3-k2-c',
            code: 'C',
            label: 'Baru Masuk Besar di Rp1.172 Karena “Tinggal Tunggu Sebentar”',
            styleTag: 'Reward Tipis',
            outcome: 'risky',
            baseGrossReturnPct: 0.3,
            frictionMult: 1.35,
            riskPenaltyMult: 0.022,
            disciplineScore: 44,
            whyOutcomeOccurs:
              'Setelah dipotong fee dua sisi dan pajak, sisa +2,4% menyisakan margin sangat tipis terhadap risiko tak terduga.',
            playbookRule: 'Jangan mengejar sisa spread MTO yang sudah kalah dari bunga deposito/SBN.',
            linkedTheoryId: 'theory-1581',
          },
          {
            id: 'ab3-k2-d',
            code: 'D',
            label: 'Melepas Semua di Pasar Tunai Dengan Diskon Lebar Tanpa Alasan Mendesak',
            styleTag: 'Buang Margin',
            outcome: 'trap',
            baseGrossReturnPct: -1.2,
            frictionMult: 1.6,
            riskPenaltyMult: 0.025,
            disciplineScore: 20,
            whyOutcomeOccurs:
              'Tidak ada gunanya membayar diskon T+0 bila tidak ada kebutuhan darurat kas hari ini.',
            playbookRule: 'Gunakan papan Reguler dengan limit order saat kondisi tidak mendesak.',
            linkedTheoryId: 'theory-1451',
          },
        ],
      },
      {
        id: 'ab3-k3',
        code: 'K3',
        periodIndex: 14,
        headline: 'H15: Harga Rp1.196 (0,33% di bawah MTO Rp1.200), batas akhir pendaftaran besok',
        boardSituationNote: 'Risiko likuiditas pasca-MTO tinggi bila saham tidak ditender atau dijual.',
        options: [
          {
            id: 'ab3-k3-a',
            code: 'A',
            label: 'Selesaikan Penjualan / Pengajuan Tender & Hindari Terjebak Free Float Tipis',
            styleTag: 'Keluar Bersih',
            outcome: 'optimal',
            baseGrossReturnPct: 1.6,
            frictionMult: 0.5,
            riskPenaltyMult: 0.004,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Setelah MTO selesai, saham publik menyusut tajam sehingga berisiko turun likuiditasnya.',
            playbookRule: 'Tuntaskan posisi arbitrase sebelum tahap pasca-MTO dimulai.',
            linkedTheoryId: 'theory-1521',
          },
          {
            id: 'ab3-k3-b',
            code: 'B',
            label: 'Jual di Pasar Reguler Rp1.195 untuk Kepastian Kas Instan T+2',
            styleTag: 'Praktis & Cepat',
            outcome: 'prudent',
            baseGrossReturnPct: 1.3,
            frictionMult: 0.55,
            riskPenaltyMult: 0.003,
            disciplineScore: 90,
            whyOutcomeOccurs:
              'Mengorbankan 0,4% demi menghindari risiko administrasi formulir sering sangat rasional.',
            playbookRule: 'Nilai ketenangan dan kecepatan perputaran modal layak diperhitungkan.',
            linkedTheoryId: 'theory-1561',
          },
          {
            id: 'ab3-k3-c',
            code: 'C',
            label: 'Tahan Melewati Tenggat Tanpa Rencana Jelas Pasca-Akuisisi',
            styleTag: 'Lupa Risiko Likuiditas',
            outcome: 'risky',
            baseGrossReturnPct: -0.9,
            frictionMult: 1.1,
            riskPenaltyMult: 0.03,
            disciplineScore: 38,
            whyOutcomeOccurs:
              'Saham pasca-MTO berpotensi bergerak liar atau sepi akibat menyusutnya jumlah saham beredar.',
            playbookRule: 'Periksa syarat minimum free float BEI pasca-penawaran tender wajib.',
            linkedTheoryId: 'theory-1521',
          },
          {
            id: 'ab3-k3-d',
            code: 'D',
            label: 'Beli Tambahan di Rp1.198 Karena Mengira “Pasti Naik Ke Atas Rp1.200”',
            styleTag: 'Overpay di Atap',
            outcome: 'trap',
            baseGrossReturnPct: -2.0,
            frictionMult: 1.7,
            riskPenaltyMult: 0.032,
            disciplineScore: 12,
            whyOutcomeOccurs:
              'Selisih +0,17% tidak mungkin menutup biaya transaksi beli-jual, sehingga secara matematis pasti merugi.',
            playbookRule: 'Jangan pernah membayar mendekati atap MTO saat spread bersih sudah negatif.',
            linkedTheoryId: 'theory-1961',
          },
        ],
      },
    ],
  },
  {
    id: 'arb-holding-stub',
    title: 'Diskon Holding / Stub Value (Mengapa Celah Bertahan Lama)',
    shortTitle: 'Diskon Holding & Stub',
    categoryTag: 'Limits to Arbitrage · Tanpa Katalis',
    marketContext: 'Simulasi Induk Holding vs Nilai Bersih Anak Terbuka',
    difficulty: 'LANJUTAN',
    boardALabel: 'Nilai Pasar Anak (NAV Induk)',
    boardBLabel: 'Harga Saham Holding',
    boardCLabel: 'Nilai Bersih Setelah Diskon 20%',
    boardCSettlement: 'Target Wajar Konservatif',
    boardCPriceOffsetPct: 23,
    boardCLiquidity: 'Tinggi',
    grossIllusionText:
      '“Nilai saham anak perusahaan di dalam holding saja sudah Rp2.000/saham, tapi holdingnya cuma Rp1.300 (diskon 35%)! Pasti segera konvergen.”',
    netRealityText:
      'Tanpa katalis nyata (dividen besar, buyback, atau spin-off), diskon holding bisa bertahan bertahun-tahun karena biaya tata kelola, pajak ganda, dan ketiadaan batas waktu konvergensi.',
    whySummary:
      'Ini adalah contoh klasik “Limits to Arbitrage”: pasar tahu ada diskon 35%, tetapi tidak ada mekanisme paksa yang menyatukan harga induk dan nilai anak dalam waktu dekat. Modal bisa tertahan lama (*dead money*) sambil kehilangan peluang majemuk lain.',
    actionSummary:
      'Jangan membeli diskon holding semata sebagai “arbitrase cepat”. Wajib pastikan adanya katalis pembuka nilai (dividen kas mengalir ke ritel, rencana spin-off, atau tata kelola yang transparan).',
    defaultParams: {
      totalFrictionPct: 1.5,
      executionRiskPct: 64,
    },
    relatedTheoryIds: [
      'theory-2291', // Arbitrase Stub & Diskon Holding
      'theory-0151', // Arbitrage Pricing Theory (APT)
      'theory-1241', // Entropi Shannon & Efisiensi
      'theory-1961', // Efek Drag Biaya (Fee Drag)
      'theory-1431', // Implementation Shortfall (IS)
    ],
    timeline: makeTimeline(
      [2000, 2010, 2020, 2030, 2000, 1980, 1990, 2010, 2040, 2050, 2020, 2010, 2030, 2040, 2050, 2060],
      [1300, 1305, 1300, 1295, 1270, 1255, 1265, 1280, 1305, 1310, 1290, 1285, 1295, 1300, 1305, 1310],
      { 0: 'Diskon 35%', 5: 'Tanpa Katalis', 9: 'Diskon Melebar', 14: 'Dead Money' }
    ),
    causalSteps: [
      {
        id: 'ab4-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Diskon',
        shortLabel: 'NAV Anak Rp2.000 vs Induk Rp1.300',
        title: 'Selisih 35% Terlihat Seperti Arbitrase Paling Mudah',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Secara hitungan kertas, investor merasa membeli anak perusahaan dengan potongan harga 35% ditambah bonus bisnis induk gratis.',
        frictionLimit: 'Tidak ada tombol “likuidasi instan” agar pemegang minoritas dapat mengambil nilai saham anak.',
        behavioralTrap: 'Spreadsheet Illusion: mengira angka diskon teoritis pasti otomatis berubah menjadi kenaikan harga.',
        visualCue: 'H1–H4 menampilkan jurang konstan 35% antara NAV Anak (Rp2.000) dan Harga Holding (Rp1.300).',
        linkedTheoryId: 'theory-2291',
      },
      {
        id: 'ab4-s2',
        stepOrder: 2,
        stageTag: 'Limits to Arbitrage',
        shortLabel: 'Tidak Ada Batas Waktu',
        title: 'Diskon Justru Bisa Melebar Saat Sentimen Pasar Melemah',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Berbeda dari MTO atau Tunai T+0 yang punya tanggal jatuh tempo, diskon holding tidak memiliki jadwal penutupan. Beban utang induk, overhead, atau tata kelola justru menekan harga turun lebih jauh.',
        frictionLimit: 'Biaya peluang waktu (time value) terus menumpuk setiap kuartal tanpa kepastian.',
        behavioralTrap: 'Patience Trap: menyamakan penantian pasif tanpa katalis dengan investasi nilai sejati.',
        visualCue: 'H5–H8 menunjukkan harga holding turun ke Rp1.255 sementara NAV anak bertahan di Rp1.990.',
        linkedTheoryId: 'theory-0151',
      },
      {
        id: 'ab4-s3',
        stepOrder: 3,
        stageTag: 'Penguras Biaya Peluang',
        shortLabel: 'Setahun Stagnan',
        title: 'Nilai Anak Naik, Namun Harga Induk Tetap Tertinggal',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Pasar kerap lebih memilih membeli saham anak secara langsung yang transparan dan likuid daripada mengambil risiko struktur berlapis di induk.',
        frictionLimit: 'Risiko pajak berlapis dan kebijakan alokasi dividen induk membatasi aliran kas ke pemegang saham kecil.',
        behavioralTrap: 'Sunk Cost Anchoring: enggan berpindah karena merasa “sudah menunggu terlalu lama”.',
        visualCue: 'H9–H12 menandai NAV naik ke Rp2.050 sedangkan harga holding masih di kisaran Rp1.285–Rp1.310.',
        linkedTheoryId: 'theory-1241',
      },
      {
        id: 'ab4-s4',
        stepOrder: 4,
        stageTag: 'Pelajaran Efisiensi',
        shortLabel: 'Diskon ≠ Arbitrase',
        title: 'Konvergensi Hanya Terjadi Bila Muncul Katalis Konkret',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Holding yang sehat baru menutup diskonnya ketika ada tindakan nyata: spin-off, buyback agresif, atau lonjakan rasio dividen yang langsung masuk ke kantong investor.',
        frictionLimit: 'Hingga katalis hadir, pasar sebenarnya sedang efisien memberi harga risiko tata kelola.',
        behavioralTrap: 'Value-Stub Confusion: memperlakukan diskon struktural sebagai uang gratis bebas risiko.',
        visualCue: 'H13–H16 terus sejajar jauh terpisah (diskon ~36% tidak kunjung tertutup).',
        linkedTheoryId: 'theory-2291',
      },
    ],
    checkpoints: [
      {
        id: 'ab4-k1',
        code: 'K1',
        periodIndex: 0,
        headline: 'H1: NAV Anak Rp2.000 vs Induk Rp1.300 (Diskon 35%, belum ada katalis)',
        boardSituationNote: 'Tidak ada jadwal spin-off, buyback, ataupun kenaikan dividen yang diumumkan.',
        options: [
          {
            id: 'ab4-k1-a',
            code: 'A',
            label: 'Tuntut Katalis Pembuka Nilai Dulu, Atau Beli Saham Anaknya Langsung',
            styleTag: 'Disiplin Katalis',
            outcome: 'optimal',
            baseGrossReturnPct: 3.4,
            frictionMult: 0.45,
            riskPenaltyMult: 0.008,
            disciplineScore: 97,
            whyOutcomeOccurs:
              'Memilih saham anak langsung atau menunggu bukti katalis membebaskan modal dari risiko stagnan bertahun-tahun.',
            playbookRule: 'Diskon holding hanya menjadi peluang arbitrase jika ada jadwal pembuka nilai yang konkret.',
            linkedTheoryId: 'theory-2291',
          },
          {
            id: 'ab4-k1-b',
            code: 'B',
            label: 'Masuk Porsi Kecil Sebagai Eksposur Dividen Sambil Pantau RUPST',
            styleTag: 'Porsi Sabar',
            outcome: 'prudent',
            baseGrossReturnPct: 1.8,
            frictionMult: 0.65,
            riskPenaltyMult: 0.014,
            disciplineScore: 84,
            whyOutcomeOccurs:
              'Ukuran kecil menjaga biaya peluang tetap rendah sambil tetap memiliki akses jika katalis muncul.',
            playbookRule: 'Pastikan arus dividen cukup menutup waktu tunggu bila memutuskan memegang holding.',
            linkedTheoryId: 'theory-0151',
          },
          {
            id: 'ab4-k1-c',
            code: 'C',
            label: 'Beli Porsi Besar Semata Karena Hitungan NAV Lebih Tinggi 35%',
            styleTag: 'Jebakan Dead Money',
            outcome: 'risky',
            baseGrossReturnPct: -0.9,
            frictionMult: 1.0,
            riskPenaltyMult: 0.025,
            disciplineScore: 42,
            whyOutcomeOccurs:
              'Modal terkunci pada harga mendatar sementara peluang pertumbuhan lain berlalu.',
            playbookRule: 'Selisih nilai teoritis tanpa mekanisme konvergensi bukanlah jaminan imbal hasil.',
            linkedTheoryId: 'theory-1241',
          },
          {
            id: 'ab4-k1-d',
            code: 'D',
            label: 'All-In Pakai Margin Karena Mengira “Pasti Tertutup Dalam Beberapa Pekan”',
            styleTag: 'Fatal Limits to Arb',
            outcome: 'trap',
            baseGrossReturnPct: -2.6,
            frictionMult: 1.75,
            riskPenaltyMult: 0.045,
            disciplineScore: 10,
            whyOutcomeOccurs:
              '“Pasar bisa tetap irasional lebih lama daripada ketahanan margin Anda”—diskon bahkan bisa melebar ke 40%.',
            playbookRule: 'Jangan pernah menggunakan leverage untuk arbitrase tanpa tanggal penyelesaian pasti.',
            linkedTheoryId: 'theory-1961',
          },
        ],
      },
      {
        id: 'ab4-k2',
        code: 'K2',
        periodIndex: 5,
        headline: 'H6: Harga holding justru turun ke Rp1.255 (diskon melebar ke 37%)',
        boardSituationNote: 'Tidak ada berita negatif anak, hanya sentimen tata kelola & minim minat pasar.',
        options: [
          {
            id: 'ab4-k2-a',
            code: 'A',
            label: 'Tinjau Ulang Tesis: Pindahkan Modal Bila Tidak Ada Katalis Dalam 12 Bulan',
            styleTag: 'Audit Biaya Peluang',
            outcome: 'optimal',
            baseGrossReturnPct: 2.8,
            frictionMult: 0.5,
            riskPenaltyMult: 0.008,
            disciplineScore: 95,
            whyOutcomeOccurs:
              'Menghormati batas waktu tesis menghentikan pembekuan modal pada aset yang terus tertinggal.',
            playbookRule: 'Pasang batas waktu peninjauan (time-stop) pada setiap posisi diskon holding.',
            linkedTheoryId: 'theory-2291',
          },
          {
            id: 'ab4-k2-b',
            code: 'B',
            label: 'Tahan Tanpa Menambah & Tunggu Laporan Kebijakan Dividen/Buyback',
            styleTag: 'Netral Terukur',
            outcome: 'prudent',
            baseGrossReturnPct: 1.2,
            frictionMult: 0.55,
            riskPenaltyMult: 0.012,
            disciplineScore: 80,
            whyOutcomeOccurs:
              'Menghindari menambah risiko pada posisi yang belum menunjukkan konvergensi.',
            playbookRule: 'Jangan menambah porsi hanya karena angka diskon melebar 2% lagi.',
            linkedTheoryId: 'theory-1431',
          },
          {
            id: 'ab4-k2-c',
            code: 'C',
            label: 'Average Down Berat Karena Diskon Naik Dari 35% ke 37%',
            styleTag: 'Tambah Dead Money',
            outcome: 'risky',
            baseGrossReturnPct: -1.4,
            frictionMult: 1.2,
            riskPenaltyMult: 0.028,
            disciplineScore: 36,
            whyOutcomeOccurs:
              'Menambah dana saat tidak ada katalis hanya menaikkan konsentrasi di aset stagnan.',
            playbookRule: 'Pelebaran diskon tanpa katalis sering menjadi tanda pasar menemukan risiko baru.',
            linkedTheoryId: 'theory-0151',
          },
          {
            id: 'ab4-k2-d',
            code: 'D',
            label: 'Jual Panik Induk Lalu Mengejar Saham Spekulatif Viral',
            styleTag: 'Kejar Volatilitas',
            outcome: 'trap',
            baseGrossReturnPct: -2.8,
            frictionMult: 1.5,
            riskPenaltyMult: 0.036,
            disciplineScore: 16,
            whyOutcomeOccurs:
              'Mengganti aset lambat dengan spekulasi liar justru menukar biaya peluang dengan kerugian permanen.',
            playbookRule: 'Lakukan perpindahan modal ke aset berkualitas terukur, bukan ke aset viral.',
            linkedTheoryId: 'theory-1961',
          },
        ],
      },
      {
        id: 'ab4-k3',
        code: 'K3',
        periodIndex: 14,
        headline: 'H15: NAV Anak Rp2.050 namun Induk tetap Rp1.305 (1 tahun tanpa konvergensi)',
        boardSituationNote: 'Bukti nyata bahwa tanpa katalis, pasar menolak menutup diskon struktur holding.',
        options: [
          {
            id: 'ab4-k3-a',
            code: 'A',
            label: 'Catat Pelajaran & Realokasikan ke Instrumen Lebih Transparan & Produktif',
            styleTag: 'Realokasi Rasional',
            outcome: 'optimal',
            baseGrossReturnPct: 2.5,
            frictionMult: 0.45,
            riskPenaltyMult: 0.005,
            disciplineScore: 96,
            whyOutcomeOccurs:
              'Menerima fakta bahwa celah tidak tertutup membebaskan modal untuk bekerja pada bisnis yang langsung dihargai pasar.',
            playbookRule: 'Gunakan kriteria ketat: tanpa katalis tertulis, perlakukan diskon holding sebagai fitur permanen.',
            linkedTheoryId: 'theory-1241',
          },
          {
            id: 'ab4-k3-b',
            code: 'B',
            label: 'Ubah Strategi Jadi Pemburu Dividen Pasif Jika Yield Kas Memadai',
            styleTag: 'Revisi Peran Aset',
            outcome: 'prudent',
            baseGrossReturnPct: 1.4,
            frictionMult: 0.45,
            riskPenaltyMult: 0.008,
            disciplineScore: 84,
            whyOutcomeOccurs:
              'Mengganti ekspektasi dari arbitrase harga menjadi pendapatan kas sesuai realitas struktur emiten.',
            playbookRule: 'Selaraskan tujuan kepemilikan dengan cara perusahaan membagikan nilai kepada minoritas.',
            linkedTheoryId: 'theory-2291',
          },
          {
            id: 'ab4-k3-c',
            code: 'C',
            label: 'Tetap Memaksa Menunggu “Sampai Pasar Sadar Sendiri”',
            styleTag: 'Keras Kepala',
            outcome: 'risky',
            baseGrossReturnPct: -1.0,
            frictionMult: 0.85,
            riskPenaltyMult: 0.022,
            disciplineScore: 38,
            whyOutcomeOccurs:
              'Menunggu tanpa batas memperpanjang kerugian biaya peluang dibanding indeks dan obligasi.',
            playbookRule: 'Pasar tidak berkewajiban menutup diskon hanya karena Anda menghitungnya di Excel.',
            linkedTheoryId: 'theory-0151',
          },
          {
            id: 'ab4-k3-d',
            code: 'D',
            label: 'Lipatgandakan Taruhan Karena Yakin “Sudah Lama Tertahan Pasti Meledak”',
            styleTag: 'Gambler Fallacy',
            outcome: 'trap',
            baseGrossReturnPct: -2.9,
            frictionMult: 1.3,
            riskPenaltyMult: 0.04,
            disciplineScore: 14,
            whyOutcomeOccurs:
              'Lamanya stagnasi bukan jaminan pembalikan harga apabila akar masalah tata kelola tidak berubah.',
            playbookRule: 'Hanya katalis baru yang mengubah keseimbangan diskon struktural, bukan lamanya waktu tunggu.',
            linkedTheoryId: 'theory-2291',
          },
        ],
      },
    ],
  },
];

export function getArbitrageScenarioById(id: string): ArbitrageScenario {
  return (
    ARBITRAGE_SCENARIOS.find((s) => s.id === id) ?? ARBITRAGE_SCENARIOS[0]
  );
}

export function computeArbitrageSummary(
  scenario: ArbitrageScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: ArbitrageParams
): ArbitrageRunSummary {
  const safeFriction = clamp(params.totalFrictionPct, 0.2, 3.0);
  const safeRisk = clamp(params.executionRiskPct, 0, 100);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  // Risk surcharge added on top of direct transaction friction
  const riskPremiumPct = round2((safeRisk / 100) * 1.4);
  const effectiveCostPct = round2(safeFriction + riskPremiumPct);

  const simulatedTimeline: SimulatedArbitragePoint[] = scenario.timeline.map((pt) => {
    const low = Math.min(pt.boardAPrice, pt.boardBPrice);
    const high = Math.max(pt.boardAPrice, pt.boardBPrice);
    const grossSpreadPct = round2(((high - low) / Math.max(1, low)) * 100);
    const netSpreadPct = round2(grossSpreadPct - effectiveCostPct);
    return {
      periodIndex: pt.periodIndex,
      label: pt.label,
      boardAPrice: pt.boardAPrice,
      boardBPrice: pt.boardBPrice,
      grossSpreadPct,
      netSpreadPct,
      effectiveCostPct,
      eventTag: pt.eventTag,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];
  const currentGrossSpreadPct = currentPt.grossSpreadPct;
  const currentNetSpreadPct = currentPt.netSpreadPct;

  const verdict: ArbitrageVerdict =
    currentNetSpreadPct >= 0.8 && safeRisk < 55
      ? 'peluang_bersih'
      : currentNetSpreadPct >= -0.4 && safeRisk < 60
        ? 'impas_friksi'
        : 'jebakan_arb';

  // Efficiency score: higher when net spread is tiny/eliminated and execution risk is low
  const efficiencyScore = Math.round(
    clamp(100 - Math.max(0, currentNetSpreadPct) * 16 - safeRisk * 0.25, 10, 99)
  );

  const boardCPrice = Math.round(currentPt.boardBPrice * (1 + scenario.boardCPriceOffsetPct / 100));
  const boards: BoardPriceSnapshot[] = [
    {
      boardName: scenario.boardALabel,
      settlementLabel: scenario.id === 'arb-tender-mto' ? 'Sesuai Prospektus' : scenario.id === 'arb-holding-stub' ? 'Nilai Kertas NAV' : 'T+2 Bursa',
      price: currentPt.boardAPrice,
      refSpreadNote:
        currentPt.boardAPrice >= currentPt.boardBPrice
          ? 'Acuan lebih tinggi'
          : `−${currentPt.grossSpreadPct.toFixed(2)}% vs acuan`,
      liquidityLevel: scenario.id === 'arb-holding-stub' ? 'Sedang' : 'Tinggi',
      isReference: true,
    },
    {
      boardName: scenario.boardBLabel,
      settlementLabel: scenario.id === 'arb-reguler-vs-tunai' ? 'T+0 Kas Hari Ini' : scenario.id === 'arb-waran-konversi' ? 'Jeda Konversi 6 Hari' : 'T+2 Bursa',
      price: currentPt.boardBPrice,
      refSpreadNote: `Spread kotor ${currentPt.grossSpreadPct.toFixed(2)}% · Bersih ${currentPt.netSpreadPct >= 0 ? '+' : ''}${currentPt.netSpreadPct.toFixed(2)}%`,
      liquidityLevel: scenario.id === 'arb-reguler-vs-tunai' ? 'Tipis' : 'Sedang',
    },
    {
      boardName: scenario.boardCLabel,
      settlementLabel: scenario.boardCSettlement,
      price: boardCPrice,
      refSpreadNote:
        scenario.boardCPriceOffsetPct >= 0
          ? `+${scenario.boardCPriceOffsetPct.toFixed(1)}% vs ${scenario.boardBLabel.split(' ')[0]}`
          : `${scenario.boardCPriceOffsetPct.toFixed(1)}% vs ${scenario.boardBLabel.split(' ')[0]}`,
      liquidityLevel: scenario.boardCLiquidity,
    },
  ];

  const calcOptionReturn = (opt: ArbitrageCheckpointOption): number =>
    round2(
      opt.baseGrossReturnPct -
        safeFriction * opt.frictionMult -
        safeRisk * opt.riskPenaltyMult
    );

  const checkpointEvals: EvaluatedArbitrageDecision[] = scenario.checkpoints.map((cp) => {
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
    currentGrossSpreadPct,
    currentEffectiveCostPct: effectiveCostPct,
    currentNetSpreadPct,
    efficiencyScore,
    boards,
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

export function createDefaultArbitrageLabState(): ArbitrageLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, ArbitrageCaseProgress> = {};
  for (const s of ARBITRAGE_SCENARIOS) {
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
    activeScenarioId: ARBITRAGE_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadArbitrageLabState(): ArbitrageLabLocalState {
  const fallback = createDefaultArbitrageLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(ARBITRAGE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ArbitrageLabLocalState>;
    const merged: Record<string, ArbitrageCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of ARBITRAGE_SCENARIOS) {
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
              totalFrictionPct:
                typeof entry.params?.totalFrictionPct === 'number'
                  ? clamp(entry.params.totalFrictionPct, 0.2, 3.0)
                  : s.defaultParams.totalFrictionPct,
              executionRiskPct:
                typeof entry.params?.executionRiskPct === 'number'
                  ? clamp(entry.params.executionRiskPct, 0, 100)
                  : s.defaultParams.executionRiskPct,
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
      ARBITRAGE_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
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

export function saveArbitrageLabState(state: ArbitrageLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ARBITRAGE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function setArbitragePlayhead(
  state: ArbitrageLabLocalState,
  scenarioId: string,
  playheadIndex: number
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultArbitrageLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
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
  saveArbitrageLabState(next);
  return next;
}

export function setArbitrageCausalStep(
  state: ArbitrageLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultArbitrageLabState().scenarios[s.id];
  const visited = existing.visitedStepOrders.includes(stepOrder)
    ? existing.visitedStepOrders
    : ([...existing.visitedStepOrders, stepOrder].sort() as Array<1 | 2 | 3 | 4>);
  const step = s.causalSteps.find((st) => st.stepOrder === stepOrder) ?? s.causalSteps[0];
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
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
  saveArbitrageLabState(next);
  return next;
}

export function recordArbitrageDecision(
  state: ArbitrageLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultArbitrageLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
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
  saveArbitrageLabState(next);
  return next;
}

export function updateArbitrageParams(
  state: ArbitrageLabLocalState,
  scenarioId: string,
  patch: Partial<ArbitrageParams>
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultArbitrageLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          totalFrictionPct: clamp(
            patch.totalFrictionPct ?? existing.params.totalFrictionPct,
            0.2,
            3.0
          ),
          executionRiskPct: clamp(
            patch.executionRiskPct ?? existing.params.executionRiskPct,
            0,
            100
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveArbitrageLabState(next);
  return next;
}

export function updateArbitrageReflection(
  state: ArbitrageLabLocalState,
  scenarioId: string,
  note: string
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const existing =
    state.scenarios[s.id] ?? createDefaultArbitrageLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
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
  saveArbitrageLabState(next);
  return next;
}

export function resetArbitrageScenario(
  state: ArbitrageLabLocalState,
  scenarioId: string
): ArbitrageLabLocalState {
  const s = getArbitrageScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: ArbitrageLabLocalState = {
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
  saveArbitrageLabState(next);
  return next;
}
