export interface PatternOhlcBar {
  barIndex: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeRel: number; // relative to average = 100
}

export interface PatternGuessOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  patternName: string;
  cognitiveTrap: string;
  isCorrect: boolean;
  explanation: string;
  biasMechanism: string;
  linkedTheoryId: string;
}

export interface PatternMonteCarloParams {
  volatilityPct: number; // 1.5 to 6.0 per step
  fomoDriftBias: number; // 0 to 100
  lossAversionLambda: number; // 1.0 to 3.2 (Kahneman-Tversky)
  stopDisciplinePct: number; // 3 to 18 (%)
  simulationSeed: number;
}

export interface PatternChallengeCase {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  sectorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  expectedDirection: 'bullish' | 'bearish';
  baseDriftPctPerBar: number;
  defaultParams: PatternMonteCarloParams;
  relatedTheoryIds: string[];
  maskedBars: PatternOhlcBar[];
  revealedBars: PatternOhlcBar[];
  promptQuestion: string;
  clueNotes: string[];
  options: PatternGuessOption[];
}

export interface MonteCarloPercentileStep {
  step: number; // 1..forwardSteps
  label: string;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  biasedP50: number;
  biasedP10: number;
}

export interface MonteCarloPatternOutput {
  startPrice: number;
  forwardSteps: number;
  percentiles: MonteCarloPercentileStep[];
  samplePaths: number[][]; // 10 sample disciplined trajectories
  disciplined: {
    medianReturnPct: number;
    p10ReturnPct: number;
    p90ReturnPct: number;
    winRatePct: number;
    tailLossRiskPct: number; // % of paths ending <= -15%
  };
  biased: {
    medianReturnPct: number;
    p10ReturnPct: number;
    p90ReturnPct: number;
    winRatePct: number;
    tailLossRiskPct: number;
  };
  behavioralGapPct: number; // disciplined.medianReturnPct - biased.medianReturnPct
}

export interface PatternCaseProgressEntry {
  caseId: string;
  selectedOptionId: string | null;
  isCorrect: boolean | null;
  revealed: boolean;
  params: PatternMonteCarloParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface PatternLabLocalState {
  activeCaseId: string;
  cases: Record<string, PatternCaseProgressEntry>;
  stats: {
    totalAttempted: number;
    correctCount: number;
    currentStreak: number;
    bestStreak: number;
  };
  updatedAtIso: string;
}

const STORAGE_KEY = 'wealthrio.theory-hub.pattern-bias-lab.v1';

export const PATTERN_BIAS_CASES: PatternChallengeCase[] = [
  {
    id: 'pattern-wyckoff-spring',
    title: 'Penjebakan Support Palsu & Pembalikan Kuat (Wyckoff Spring)',
    shortTitle: 'Wyckoff Spring Shakeout',
    subtitle:
      'Harga sempat menjebol support datar Rp2.000 dengan ekor bawah panjang lalu langsung ditutup kembali di atas Rp2.020 dengan volume melonjak.',
    sectorContext: 'Saham Konsumer / Blue-Chip BEI',
    difficulty: 'MENENGAH',
    expectedDirection: 'bullish',
    baseDriftPctPerBar: 1.05,
    defaultParams: {
      volatilityPct: 2.8,
      fomoDriftBias: 45,
      lossAversionLambda: 2.2,
      stopDisciplinePct: 7,
      simulationSeed: 101,
    },
    relatedTheoryIds: ['theory-0211', 'theory-0401', 'theory-0881', 'theory-0271'],
    maskedBars: [
      { barIndex: 1, label: 'B01', open: 2140, high: 2160, low: 2090, close: 2100, volumeRel: 92 },
      { barIndex: 2, label: 'B02', open: 2100, high: 2120, low: 2040, close: 2050, volumeRel: 105 },
      { barIndex: 3, label: 'B03', open: 2050, high: 2070, low: 2000, close: 2010, volumeRel: 118 },
      { barIndex: 4, label: 'B04', open: 2010, high: 2060, low: 2000, close: 2040, volumeRel: 88 },
      { barIndex: 5, label: 'B05', open: 2040, high: 2090, low: 2020, close: 2080, volumeRel: 95 },
      { barIndex: 6, label: 'B06', open: 2080, high: 2100, low: 2030, close: 2040, volumeRel: 76 },
      { barIndex: 7, label: 'B07', open: 2040, high: 2050, low: 2000, close: 2010, volumeRel: 84 },
      { barIndex: 8, label: 'B08', open: 2010, high: 2070, low: 2000, close: 2060, volumeRel: 91 },
      { barIndex: 9, label: 'B09', open: 2060, high: 2080, low: 2010, close: 2030, volumeRel: 72 },
      { barIndex: 10, label: 'B10', open: 2030, high: 2040, low: 2000, close: 2005, volumeRel: 68 },
      { barIndex: 11, label: 'B11', open: 2005, high: 2030, low: 1995, close: 2010, volumeRel: 79 },
      { barIndex: 12, label: 'B12', open: 2010, high: 2020, low: 1915, close: 2025, volumeRel: 186 },
      { barIndex: 13, label: 'B13', open: 2025, high: 2065, low: 2015, close: 2055, volumeRel: 142 },
      { barIndex: 14, label: 'B14', open: 2055, high: 2095, low: 2045, close: 2085, volumeRel: 158 },
    ],
    revealedBars: [
      { barIndex: 15, label: 'B15', open: 2085, high: 2130, low: 2075, close: 2120, volumeRel: 165 },
      { barIndex: 16, label: 'B16', open: 2120, high: 2160, low: 2100, close: 2145, volumeRel: 148 },
      { barIndex: 17, label: 'B17', open: 2145, high: 2180, low: 2120, close: 2170, volumeRel: 132 },
      { barIndex: 18, label: 'B18', open: 2170, high: 2210, low: 2150, close: 2195, volumeRel: 140 },
      { barIndex: 19, label: 'B19', open: 2195, high: 2220, low: 2165, close: 2180, volumeRel: 112 },
      { barIndex: 20, label: 'B20', open: 2180, high: 2250, low: 2175, close: 2240, volumeRel: 176 },
      { barIndex: 21, label: 'B21', open: 2240, high: 2290, low: 2225, close: 2280, volumeRel: 160 },
      { barIndex: 22, label: 'B22', open: 2280, high: 2330, low: 2260, close: 2310, volumeRel: 152 },
      { barIndex: 23, label: 'B23', open: 2310, high: 2350, low: 2280, close: 2300, volumeRel: 118 },
      { barIndex: 24, label: 'B24', open: 2300, high: 2370, low: 2295, close: 2360, volumeRel: 145 },
      { barIndex: 25, label: 'B25', open: 2360, high: 2410, low: 2345, close: 2395, volumeRel: 150 },
      { barIndex: 26, label: 'B26', open: 2395, high: 2440, low: 2370, close: 2425, volumeRel: 142 },
    ],
    promptQuestion:
      'Pada Bar 12, harga menusuk ke Rp1.915 di bawah support Rp2.000 lalu langsung memantul ditutup di Rp2.025 dengan volume 1,86x rata-rata, diikuti Bar 13–14 menguat. Pola & jebakan psikologis apa yang sedang terjadi?',
    clueNotes: [
      'Konsolidasi panjang di atas Rp2.000 dengan volume menurun (B04–B11)',
      'Tusukan cepat di bawah Rp2.000 pada B12 langsung diserap penuh sebelum penutupan',
      'Bar 13–14 menutup lebih tinggi dengan konfirmasi kenaikan volume',
    ],
    options: [
      {
        id: 'opt-spring-a',
        code: 'A',
        patternName: 'Wyckoff Spring (Shakeout Akumulasi)',
        cognitiveTrap: 'Myopic Panic & Shakeout Capitulation',
        isCorrect: true,
        explanation:
          'Tepat! Jebolnya support sesaat di B12 menyapu bersih antrean stop-loss ritel yang panik, lalu pasokan langsung diserap institusi (Effort/Result tinggi) menandai awal fase Mark-Up.',
        biasMechanism:
          'Ritel yang terpancing panik menjual tepat di dasar B12 kehilangan momentum kenaikan +16% berikutnya dan ragu masuk kembali.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'opt-spring-b',
        code: 'B',
        patternName: 'Bearish Breakdown Berlanjut',
        cognitiveTrap: 'Recency Bias Terhadap Candle Merah',
        isCorrect: false,
        explanation:
          'Belum tepat. Pada breakdown sejati, harga gagal merebut kembali level Rp2.000 dan penutupan tetap melemah; di sini B12 justru memantul penuh di atas Rp2.025.',
        biasMechanism:
          'Fokus berlebihan pada ekor merah sesaat tanpa mengecek harga penutupan dan penyerapan volume.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'opt-spring-c',
        code: 'C',
        patternName: 'Head & Shoulders Puncak',
        cognitiveTrap: 'Confirmation Bias Negatif',
        isCorrect: false,
        explanation:
          'Kurang sesuai. Pola terjadi di dasar konsolidasi setelah penurunan awal, bukan di puncak tren naik panjang.',
        biasMechanism:
          'Memaksakan pola pembalikan puncak di zona akumulasi bawah.',
        linkedTheoryId: 'theory-0481',
      },
      {
        id: 'opt-spring-d',
        code: 'D',
        patternName: 'Dead Cat Bounce Tanpa Volume',
        cognitiveTrap: 'Status Quo Paralysis',
        isCorrect: false,
        explanation:
          'Tidak tepat karena B12–B14 disertai lonjakan volume 1,5x–1,8x, jauh berbeda dengan pantulan sepi pada Dead Cat Bounce.',
        biasMechanism:
          'Menunggu terlalu lama sampai harga jauh di atas Rp2.250 baru berani mengejar.',
        linkedTheoryId: 'theory-0401',
      },
    ],
  },
  {
    id: 'pattern-bull-trap-fomo',
    title: 'Breakout Palsu Resistensi & Jebakan FOMO Ritel (Bull Trap)',
    shortTitle: 'Bull Trap Breakout & FOMO',
    subtitle:
      'Setelah menanjak panjang, harga menembus puncak Rp1.500 satu sesi dengan ekor atas panjang namun langsung gagal bertahan di sesi berikutnya.',
    sectorContext: 'Saham Sektor Teknologi / Siklikal BEI',
    difficulty: 'PEMULA',
    expectedDirection: 'bearish',
    baseDriftPctPerBar: -1.15,
    defaultParams: {
      volatilityPct: 3.4,
      fomoDriftBias: 75,
      lossAversionLambda: 2.5,
      stopDisciplinePct: 6,
      simulationSeed: 202,
    },
    relatedTheoryIds: ['theory-0461', 'theory-0201', 'theory-0831', 'theory-0401'],
    maskedBars: [
      { barIndex: 1, label: 'B01', open: 1240, high: 1270, low: 1230, close: 1260, volumeRel: 95 },
      { barIndex: 2, label: 'B02', open: 1260, high: 1300, low: 1255, close: 1290, volumeRel: 110 },
      { barIndex: 3, label: 'B03', open: 1290, high: 1345, low: 1285, close: 1335, volumeRel: 128 },
      { barIndex: 4, label: 'B04', open: 1335, high: 1390, low: 1325, close: 1380, volumeRel: 145 },
      { barIndex: 5, label: 'B05', open: 1380, high: 1440, low: 1370, close: 1425, volumeRel: 162 },
      { barIndex: 6, label: 'B06', open: 1425, high: 1495, low: 1410, close: 1480, volumeRel: 190 },
      { barIndex: 7, label: 'B07', open: 1480, high: 1500, low: 1435, close: 1450, volumeRel: 135 },
      { barIndex: 8, label: 'B08', open: 1450, high: 1485, low: 1420, close: 1470, volumeRel: 120 },
      { barIndex: 9, label: 'B09', open: 1470, high: 1505, low: 1455, close: 1490, volumeRel: 140 },
      { barIndex: 10, label: 'B10', open: 1490, high: 1560, low: 1485, close: 1510, volumeRel: 235 },
      { barIndex: 11, label: 'B11', open: 1510, high: 1535, low: 1465, close: 1475, volumeRel: 175 },
      { barIndex: 12, label: 'B12', open: 1475, high: 1490, low: 1435, close: 1445, volumeRel: 148 },
      { barIndex: 13, label: 'B13', open: 1445, high: 1465, low: 1415, close: 1425, volumeRel: 130 },
      { barIndex: 14, label: 'B14', open: 1425, high: 1440, low: 1390, close: 1400, volumeRel: 155 },
    ],
    revealedBars: [
      { barIndex: 15, label: 'B15', open: 1400, high: 1415, low: 1350, close: 1360, volumeRel: 162 },
      { barIndex: 16, label: 'B16', open: 1360, high: 1375, low: 1310, close: 1320, volumeRel: 170 },
      { barIndex: 17, label: 'B17', open: 1320, high: 1345, low: 1275, close: 1290, volumeRel: 150 },
      { barIndex: 18, label: 'B18', open: 1290, high: 1315, low: 1250, close: 1265, volumeRel: 138 },
      { barIndex: 19, label: 'B19', open: 1265, high: 1290, low: 1235, close: 1250, volumeRel: 122 },
      { barIndex: 20, label: 'B20', open: 1250, high: 1275, low: 1200, close: 1215, volumeRel: 144 },
      { barIndex: 21, label: 'B21', open: 1215, high: 1240, low: 1185, close: 1195, volumeRel: 128 },
      { barIndex: 22, label: 'B22', open: 1195, high: 1225, low: 1170, close: 1185, volumeRel: 112 },
      { barIndex: 23, label: 'B23', open: 1185, high: 1215, low: 1165, close: 1195, volumeRel: 98 },
      { barIndex: 24, label: 'B24', open: 1195, high: 1220, low: 1175, close: 1185, volumeRel: 90 },
      { barIndex: 25, label: 'B25', open: 1185, high: 1205, low: 1150, close: 1165, volumeRel: 105 },
      { barIndex: 26, label: 'B26', open: 1165, high: 1190, low: 1140, close: 1155, volumeRel: 96 },
    ],
    promptQuestion:
      'Bar 10 sempat menembus puncak Rp1.500 hingga Rp1.560 bervolume 2,35x, tetapi langsung melemah berturut-turut kembali ke bawah Rp1.450 (B11–B14). Apa diagnosis pola dan bias utamanya?',
    clueNotes: [
      'Lonjakan volume puncak di B10 menghasilkan ekor atas panjang (penolakan harga Rp1.560)',
      'Harga kembali masuk ke bawah level breakout Rp1.500 di B11 (gagal bertahan)',
      'Lower High & Lower Low beruntun terbentuk hingga Rp1.400 di B14',
    ],
    options: [
      {
        id: 'opt-trap-a',
        code: 'A',
        patternName: 'Bull Trap / Upthrust Distribusi',
        cognitiveTrap: 'Herding & FOMO Breakout Chasing',
        isCorrect: true,
        explanation:
          'Benar! Tembusan cepat di atas Rp1.500 dengan ekor atas panjang mengundang ritel mengejar HAKA (Herding), menjadi likuiditas jual bagi pemegang awal sebelum tren berbalik turun.',
        biasMechanism:
          'Ditambah Loss Aversion, pembeli di Rp1.510–Rp1.550 menolak cut-loss saat jatuh kembali di bawah Rp1.475 sehingga terjebak penurunan menuju Rp1.155.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'opt-trap-b',
        code: 'B',
        patternName: 'Bull Flag Sehat Siap Terbang',
        cognitiveTrap: 'Optimism & Wishful Thinking',
        isCorrect: false,
        explanation:
          'Keliru. Bull Flag sehat bertahan di atas level breakout Rp1.500 dengan volume menyusut; di sini harga gagal total mempertahankan Rp1.500 dan menembus ke bawah Rp1.425.',
        biasMechanism:
          'Menganggap penurunan beruntun sebagai sekadar koreksi kecil tanpa menguji struktur Lower Low.',
        linkedTheoryId: 'theory-0201',
      },
      {
        id: 'opt-trap-c',
        code: 'C',
        patternName: 'Cup and Handle Akumulasi',
        cognitiveTrap: 'Pattern Pareidolia',
        isCorrect: false,
        explanation:
          'Tidak cocok: struktur tidak membentuk mangkuk konsolidasi panjang melainkan reli vertikal diikuti penolakan tajam di B10.',
        biasMechanism:
          'Mencari-cari nama pola bullish pada grafik yang jelas mengalami penolakan pasokan.',
        linkedTheoryId: 'theory-0271',
      },
      {
        id: 'opt-trap-d',
        code: 'D',
        patternName: 'Bollinger Squeeze Netral',
        cognitiveTrap: 'Anchoring Angka Genap',
        isCorrect: false,
        explanation:
          'Salah. Volatilitas justru sedang melebar ekstrem (ekor Rp1.485–Rp1.560 dan volume 235%), bukan kompresi.',
        biasMechanism:
          'Mengabaikan sinyal ekspansi risiko di puncak tren.',
        linkedTheoryId: 'theory-0241',
      },
    ],
  },
  {
    id: 'pattern-double-top-divergence',
    title: 'Double Top Divergensi & Jebakan Disposition Effect',
    shortTitle: 'Double Top & Disposition',
    subtitle:
      'Puncak kedua gagal menembus puncak pertama Rp3.200 dengan volume lebih lemah lalu menembus garis leher Rp2.980.',
    sectorContext: 'Saham Komoditas / Siklikal BEI',
    difficulty: 'MENENGAH',
    expectedDirection: 'bearish',
    baseDriftPctPerBar: -0.95,
    defaultParams: {
      volatilityPct: 2.9,
      fomoDriftBias: 55,
      lossAversionLambda: 2.6,
      stopDisciplinePct: 6,
      simulationSeed: 303,
    },
    relatedTheoryIds: ['theory-0231', 'theory-0411', 'theory-0421', 'theory-0911'],
    maskedBars: [
      { barIndex: 1, label: 'B01', open: 2780, high: 2850, low: 2760, close: 2840, volumeRel: 115 },
      { barIndex: 2, label: 'B02', open: 2840, high: 2940, low: 2830, close: 2920, volumeRel: 138 },
      { barIndex: 3, label: 'B03', open: 2920, high: 3060, low: 2910, close: 3040, volumeRel: 164 },
      { barIndex: 4, label: 'B04', open: 3040, high: 3200, low: 3030, close: 3180, volumeRel: 192 },
      { barIndex: 5, label: 'B05', open: 3180, high: 3210, low: 3080, close: 3100, volumeRel: 145 },
      { barIndex: 6, label: 'B06', open: 3100, high: 3110, low: 2980, close: 2990, volumeRel: 130 },
      { barIndex: 7, label: 'B07', open: 2990, high: 3050, low: 2975, close: 3040, volumeRel: 98 },
      { barIndex: 8, label: 'B08', open: 3040, high: 3120, low: 3030, close: 3110, volumeRel: 108 },
      { barIndex: 9, label: 'B09', open: 3110, high: 3190, low: 3095, close: 3165, volumeRel: 112 },
      { barIndex: 10, label: 'B10', open: 3165, high: 3185, low: 3080, close: 3090, volumeRel: 104 },
      { barIndex: 11, label: 'B11', open: 3090, high: 3100, low: 2990, close: 3010, volumeRel: 124 },
      { barIndex: 12, label: 'B12', open: 3010, high: 3030, low: 2945, close: 2960, volumeRel: 158 },
      { barIndex: 13, label: 'B13', open: 2960, high: 2990, low: 2920, close: 2940, volumeRel: 142 },
      { barIndex: 14, label: 'B14', open: 2940, high: 2975, low: 2890, close: 2905, volumeRel: 165 },
    ],
    revealedBars: [
      { barIndex: 15, label: 'B15', open: 2905, high: 2920, low: 2840, close: 2855, volumeRel: 152 },
      { barIndex: 16, label: 'B16', open: 2855, high: 2880, low: 2800, close: 2815, volumeRel: 140 },
      { barIndex: 17, label: 'B17', open: 2815, high: 2855, low: 2770, close: 2790, volumeRel: 134 },
      { barIndex: 18, label: 'B18', open: 2790, high: 2830, low: 2740, close: 2755, volumeRel: 148 },
      { barIndex: 19, label: 'B19', open: 2755, high: 2785, low: 2700, close: 2720, volumeRel: 126 },
      { barIndex: 20, label: 'B20', open: 2720, high: 2760, low: 2685, close: 2700, volumeRel: 118 },
      { barIndex: 21, label: 'B21', open: 2700, high: 2740, low: 2660, close: 2675, volumeRel: 122 },
      { barIndex: 22, label: 'B22', open: 2675, high: 2710, low: 2640, close: 2655, volumeRel: 110 },
      { barIndex: 23, label: 'B23', open: 2655, high: 2690, low: 2620, close: 2640, volumeRel: 102 },
      { barIndex: 24, label: 'B24', open: 2640, high: 2685, low: 2610, close: 2660, volumeRel: 95 },
      { barIndex: 25, label: 'B25', open: 2660, high: 2695, low: 2615, close: 2630, volumeRel: 98 },
      { barIndex: 26, label: 'B26', open: 2630, high: 2660, low: 2590, close: 2610, volumeRel: 104 },
    ],
    promptQuestion:
      'Puncak kedua di B09 (Rp3.190) bertenaga lebih lemah (volume 112% vs 192% di B04), lalu garis leher Rp2.980 tertembus di B12–B14. Mengapa investor ritel paling sering merugi di struktur ini?',
    clueNotes: [
      'Puncak B09 lebih rendah dari puncak B04 disertai penurunan volume drastis',
      'Garis leher (neckline) Rp2.980 jebol di B12 dengan lonjakan volume jual',
      'Retest kecil B13 tertahan tepat di bawah garis leher lama Rp2.990',
    ],
    options: [
      {
        id: 'opt-dtop-a',
        code: 'A',
        patternName: 'Double Top + Bearish Divergence',
        cognitiveTrap: 'Anchoring Rp3.200 & Disposition Effect',
        isCorrect: true,
        explanation:
          'Tepat! Kegagalan puncak kedua diikuti jebolnya neckline Rp2.980 mengonfirmasi pembalikan turun. Ritel terpatok (Anchored) pada angka Rp3.200 dan enggan merealisasikan jual (Disposition Effect) saat neckline patah.',
        biasMechanism:
          'Menolak menjual saat sinyal jebol neckline Rp2.960 justru mengubah untung tipis atau rugi kecil menjadi penurunan -18%.',
        linkedTheoryId: 'theory-0411',
      },
      {
        id: 'opt-dtop-b',
        code: 'B',
        patternName: 'Ascending Triangle Siap Breakout',
        cognitiveTrap: 'Selective Attention',
        isCorrect: false,
        explanation:
          'Salah arah. Puncak B09 lebih rendah dan dukungan dasar Rp2.980 sudah patah di B12–B14.',
        biasMechanism:
          'Mengabaikan penembusan support nyata demi mempertahankan tesis lama.',
        linkedTheoryId: 'theory-0231',
      },
      {
        id: 'opt-dtop-c',
        code: 'C',
        patternName: 'Wyckoff Re-Accumulation Range',
        cognitiveTrap: 'Overconfidence Bias',
        isCorrect: false,
        explanation:
          'Kurang tepat. Re-akumulasi tidak menembus batas bawah rentang dengan volume meningkat dan kegagalan retest seperti B12–B14.',
        biasMechanism:
          'Menyamakan distribusi bertahap dengan konsolidasi naik.',
        linkedTheoryId: 'theory-0211',
      },
      {
        id: 'opt-dtop-d',
        code: 'D',
        patternName: 'Double Bottom Pembalikan Naik',
        cognitiveTrap: 'Inverse Anchoring',
        isCorrect: false,
        explanation:
          'Terbalik: lembah baru Rp2.890 justru terbentuk lebih rendah dari B06 (Rp2.975), ciri khas tren turun awal.',
        biasMechanism:
          'Menganggap pantulan sesaat sebagai dasar permanen.',
        linkedTheoryId: 'theory-0421',
      },
    ],
  },
  {
    id: 'pattern-dead-cat-bounce',
    title: 'Pantulan Kucing Mati (Dead Cat Bounce) & Confirmation Bias',
    shortTitle: 'Dead Cat Bounce & Bias',
    subtitle:
      'Setelah jatuh tajam -24% dari Rp1.000, saham memantul cepat 2 sesi ke Rp835 dengan volume tipis lalu mulai goyah lagi.',
    sectorContext: 'Emiten Turnaround / Ritel BEI',
    difficulty: 'LANJUTAN',
    expectedDirection: 'bearish',
    baseDriftPctPerBar: -1.1,
    defaultParams: {
      volatilityPct: 3.8,
      fomoDriftBias: 60,
      lossAversionLambda: 2.8,
      stopDisciplinePct: 7,
      simulationSeed: 404,
    },
    relatedTheoryIds: ['theory-0481', 'theory-0421', 'theory-0911', 'theory-0201'],
    maskedBars: [
      { barIndex: 1, label: 'B01', open: 1000, high: 1010, low: 955, close: 960, volumeRel: 140 },
      { barIndex: 2, label: 'B02', open: 960, high: 965, low: 905, close: 910, volumeRel: 165 },
      { barIndex: 3, label: 'B03', open: 910, high: 920, low: 855, close: 860, volumeRel: 185 },
      { barIndex: 4, label: 'B04', open: 860, high: 870, low: 805, close: 815, volumeRel: 210 },
      { barIndex: 5, label: 'B05', open: 815, high: 825, low: 760, close: 770, volumeRel: 225 },
      { barIndex: 6, label: 'B06', open: 770, high: 785, low: 745, close: 760, volumeRel: 160 },
      { barIndex: 7, label: 'B07', open: 760, high: 805, low: 755, close: 798, volumeRel: 92 },
      { barIndex: 8, label: 'B08', open: 798, high: 842, low: 790, close: 832, volumeRel: 88 },
      { barIndex: 9, label: 'B09', open: 832, high: 848, low: 812, close: 820, volumeRel: 82 },
      { barIndex: 10, label: 'B10', open: 820, high: 828, low: 785, close: 792, volumeRel: 118 },
      { barIndex: 11, label: 'B11', open: 792, high: 806, low: 772, close: 780, volumeRel: 126 },
      { barIndex: 12, label: 'B12', open: 780, high: 790, low: 755, close: 765, volumeRel: 138 },
      { barIndex: 13, label: 'B13', open: 765, high: 778, low: 742, close: 750, volumeRel: 145 },
      { barIndex: 14, label: 'B14', open: 750, high: 762, low: 728, close: 735, volumeRel: 156 },
    ],
    revealedBars: [
      { barIndex: 15, label: 'B15', open: 735, high: 745, low: 705, close: 712, volumeRel: 160 },
      { barIndex: 16, label: 'B16', open: 712, high: 728, low: 685, close: 692, volumeRel: 168 },
      { barIndex: 17, label: 'B17', open: 692, high: 710, low: 665, close: 675, volumeRel: 154 },
      { barIndex: 18, label: 'B18', open: 675, high: 695, low: 650, close: 660, volumeRel: 140 },
      { barIndex: 19, label: 'B19', open: 660, high: 682, low: 640, close: 652, volumeRel: 125 },
      { barIndex: 20, label: 'B20', open: 652, high: 670, low: 625, close: 635, volumeRel: 134 },
      { barIndex: 21, label: 'B21', open: 635, high: 655, low: 615, close: 625, volumeRel: 118 },
      { barIndex: 22, label: 'B22', open: 625, high: 645, low: 605, close: 618, volumeRel: 110 },
      { barIndex: 23, label: 'B23', open: 618, high: 638, low: 598, close: 610, volumeRel: 105 },
      { barIndex: 24, label: 'B24', open: 610, high: 632, low: 595, close: 620, volumeRel: 98 },
      { barIndex: 25, label: 'B25', open: 620, high: 638, low: 600, close: 608, volumeRel: 102 },
      { barIndex: 26, label: 'B26', open: 608, high: 625, low: 590, close: 598, volumeRel: 108 },
    ],
    promptQuestion:
      'Pantulan singkat B07–B08 menuju Rp832 hanya didukung volume < 92%, lalu berbalik membentuk Lower High di Rp848 dan turun menembus Rp745 pada B13–B14. Fenomena apa ini?',
    clueNotes: [
      'Jatuh keras bervolume besar (B01–B05) hanya diikuti pantulan volume sepi (B07–B08)',
      'Harga tidak mampu merebut kembali level resistensi kunci Rp860',
      'Penembusan ke bawah dasar B06 (Rp745) mengonfirmasi berlanjutnya tren turun',
    ],
    options: [
      {
        id: 'opt-dcb-a',
        code: 'A',
        patternName: 'Dead Cat Bounce (Reli Bantuan Sementara)',
        cognitiveTrap: 'Confirmation Bias & Sunk Cost Averaging',
        isCorrect: true,
        explanation:
          'Benar! Pantulan lemah tanpa partisipasi akumulasi institusi hanyalah jeda teknis dalam tren turun besar. Ritel yang mencari-cari alasan optimistis (Confirmation Bias) justru menambah posisi di Rp800–Rp830.',
        biasMechanism:
          'Menggabungkan Anchoring Rp1.000 dengan Loss Aversion membuat ritel terus melakukan averaging down hingga modal tergerus -40%.',
        linkedTheoryId: 'theory-0481',
      },
      {
        id: 'opt-dcb-b',
        code: 'B',
        patternName: 'V-Shape Recovery Permanen',
        cognitiveTrap: 'Optimism Bias',
        isCorrect: false,
        explanation:
          'Salah. V-Shape sejati diiringi volume beli melonjak dan terus menembus titik jatuhnya, sedangkan B07–B08 bervolume lemah dan gagal di Rp848.',
        biasMechanism:
          'Berharap pemulihan cepat setelah kejatuhan tajam tanpa verifikasi arus.',
        linkedTheoryId: 'theory-0201',
      },
      {
        id: 'opt-dcb-c',
        code: 'C',
        patternName: 'Cup Base Akumulasi Sehat',
        cognitiveTrap: 'Premature Bottom Fishing',
        isCorrect: false,
        explanation:
          'Tidak tepat. Dasar grafik belum stabil dan malah mencetak Lower Low baru di bawah Rp745.',
        biasMechanism:
          'Menangkap pisau jatuh sebelum volatilitas jual mereda.',
        linkedTheoryId: 'theory-0911',
      },
      {
        id: 'opt-dcb-d',
        code: 'D',
        patternName: 'Wyckoff Spring Terkonfirmasi',
        cognitiveTrap: 'Pattern Confusion',
        isCorrect: false,
        explanation:
          'Keliru. Tidak ada rentang dasar mendatar maupun lonjakan volume penyerapan saat menyentuh dasar.',
        biasMechanism:
          'Menyamakan pantulan singkat pada tren turun dengan fase akhir akumulasi.',
        linkedTheoryId: 'theory-0211',
      },
    ],
  },
  {
    id: 'pattern-bollinger-squeeze',
    title: 'Kompresi Volatilitas (Bollinger Squeeze) & Bias Ketidaksabaran',
    shortTitle: 'Bollinger Squeeze & Sabar',
    subtitle:
      'Rentang gerak menyempit ekstrem di Rp1.180–Rp1.215 selama 9 sesi sebelum candle B14 menembus ke atas Rp1.235 bervolume tinggi.',
    sectorContext: 'Saham Infrastruktur / Energi BEI',
    difficulty: 'PEMULA',
    expectedDirection: 'bullish',
    baseDriftPctPerBar: 1.15,
    defaultParams: {
      volatilityPct: 2.5,
      fomoDriftBias: 40,
      lossAversionLambda: 2.0,
      stopDisciplinePct: 6,
      simulationSeed: 505,
    },
    relatedTheoryIds: ['theory-0241', 'theory-0441', 'theory-0271', 'theory-0201'],
    maskedBars: [
      { barIndex: 1, label: 'B01', open: 1140, high: 1185, low: 1130, close: 1175, volumeRel: 120 },
      { barIndex: 2, label: 'B02', open: 1175, high: 1220, low: 1165, close: 1205, volumeRel: 135 },
      { barIndex: 3, label: 'B03', open: 1205, high: 1225, low: 1180, close: 1195, volumeRel: 102 },
      { barIndex: 4, label: 'B04', open: 1195, high: 1215, low: 1185, close: 1200, volumeRel: 82 },
      { barIndex: 5, label: 'B05', open: 1200, high: 1210, low: 1185, close: 1190, volumeRel: 70 },
      { barIndex: 6, label: 'B06', open: 1190, high: 1205, low: 1185, close: 1198, volumeRel: 64 },
      { barIndex: 7, label: 'B07', open: 1198, high: 1210, low: 1190, close: 1202, volumeRel: 60 },
      { barIndex: 8, label: 'B08', open: 1202, high: 1212, low: 1192, close: 1196, volumeRel: 55 },
      { barIndex: 9, label: 'B09', open: 1196, high: 1206, low: 1190, close: 1200, volumeRel: 52 },
      { barIndex: 10, label: 'B10', open: 1200, high: 1210, low: 1194, close: 1204, volumeRel: 58 },
      { barIndex: 11, label: 'B11', open: 1204, high: 1214, low: 1196, close: 1208, volumeRel: 65 },
      { barIndex: 12, label: 'B12', open: 1208, high: 1218, low: 1200, close: 1212, volumeRel: 78 },
      { barIndex: 13, label: 'B13', open: 1212, high: 1226, low: 1206, close: 1224, volumeRel: 125 },
      { barIndex: 14, label: 'B14', open: 1224, high: 1265, low: 1220, close: 1255, volumeRel: 195 },
    ],
    revealedBars: [
      { barIndex: 15, label: 'B15', open: 1255, high: 1295, low: 1245, close: 1285, volumeRel: 185 },
      { barIndex: 16, label: 'B16', open: 1285, high: 1330, low: 1275, close: 1320, volumeRel: 174 },
      { barIndex: 17, label: 'B17', open: 1320, high: 1350, low: 1300, close: 1340, volumeRel: 150 },
      { barIndex: 18, label: 'B18', open: 1340, high: 1365, low: 1315, close: 1330, volumeRel: 120 },
      { barIndex: 19, label: 'B19', open: 1330, high: 1385, low: 1325, close: 1375, volumeRel: 164 },
      { barIndex: 20, label: 'B20', open: 1375, high: 1415, low: 1360, close: 1405, volumeRel: 158 },
      { barIndex: 21, label: 'B21', open: 1405, high: 1440, low: 1385, close: 1430, volumeRel: 148 },
      { barIndex: 22, label: 'B22', open: 1430, high: 1455, low: 1405, close: 1420, volumeRel: 118 },
      { barIndex: 23, label: 'B23', open: 1420, high: 1470, low: 1415, close: 1460, volumeRel: 152 },
      { barIndex: 24, label: 'B24', open: 1460, high: 1495, low: 1445, close: 1485, volumeRel: 146 },
      { barIndex: 25, label: 'B25', open: 1485, high: 1515, low: 1465, close: 1505, volumeRel: 140 },
      { barIndex: 26, label: 'B26', open: 1505, high: 1535, low: 1485, close: 1520, volumeRel: 138 },
    ],
    promptQuestion:
      'Setelah rentang harga sangat sempit dan membosankan selama B04–B12, Bar 14 memecah ke atas Rp1.255 disertai lonjakan volume 1,95x. Pola & jebakan perilaku ritel apa yang paling relevan?',
    clueNotes: [
      'Volatilitas dan volume mengerucut ke titik terendah pada B06–B10 (Band Squeeze)',
      'Harga tidak pernah menutup di bawah Rp1.185 sepanjang fase kompresi',
      'Ekspansi awal di B13–B14 langsung terkonfirmasi lonjakan volume hampir 2x rata-rata',
    ],
    options: [
      {
        id: 'opt-sqz-a',
        code: 'A',
        patternName: 'Bollinger Volatility Squeeze Breakout',
        cognitiveTrap: 'Impatience & Excessive Turnover Bias',
        isCorrect: true,
        explanation:
          'Benar! Kompresi volatilitas berkepanjangan menyimpan energi menuju ekspansi baru. Ritel yang bosan di B06–B11 kerap berpindah-pindah saham lain (Excessive Turnover) tepat sebelum breakout tervalidasi di B14.',
        biasMechanism:
          'Barber & Odean membuktikan hasrat mencari aksi cepat (overconfidence turnover) memangkas imbal hasil bersih lewat biaya transaksi dan kehilangan momen ekspansi.',
        linkedTheoryId: 'theory-0241',
      },
      {
        id: 'opt-sqz-b',
        code: 'B',
        patternName: 'Head & Shoulders Pembalikan Turun',
        cognitiveTrap: 'Boredom & Bearish Projection',
        isCorrect: false,
        explanation:
          'Kurang tepat. Tidak ada tiga puncak membulat yang menembus support; justru harga baru memecah ke atas batas kompresi di B14.',
        biasMechanism:
          'Menjual karena bosan lalu menyalahkan grafik saat harga melejit.',
        linkedTheoryId: 'theory-0441',
      },
      {
        id: 'opt-sqz-c',
        code: 'C',
        patternName: 'Bull Trap Puncak Euforia',
        cognitiveTrap: 'Anchoring Angka Rp1.200',
        isCorrect: false,
        explanation:
          'Keliru. Bull trap terjadi setelah reli vertikal panjang dengan penutupan melemah kembali; di B14 harga justru baru keluar dari kompresi tenang dan ditutup kuat di dekat high.',
        biasMechanism:
          'Takut membeli breakout sehat hanya karena merasa harga kemarin Rp1.200.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'opt-sqz-d',
        code: 'D',
        patternName: 'Dead Cat Bounce Pasca-Crash',
        cognitiveTrap: 'Availability Heuristic',
        isCorrect: false,
        explanation:
          'Tidak cocok karena tidak ada kejatuhan tajam sebelumnya; fase B01–B12 adalah konsolidasi tenang di atas Rp1.185.',
        biasMechanism:
          'Menyamakan fase tenang dengan ancaman crash.',
        linkedTheoryId: 'theory-0271',
      },
    ],
  },
];

export function getPatternCaseById(caseId: string | null | undefined): PatternChallengeCase {
  return PATTERN_BIAS_CASES.find((c) => c.id === caseId) ?? PATTERN_BIAS_CASES[0];
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rand: () => number): number {
  const u1 = Math.max(1e-7, rand());
  const u2 = rand();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function quantile(sortedAsc: number[], q: number): number {
  if (sortedAsc.length === 0) return 0;
  const pos = (sortedAsc.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sortedAsc[lo];
  const frac = pos - lo;
  return sortedAsc[lo] * (1 - frac) + sortedAsc[hi] * frac;
}

/**
 * Parameterized deterministic Monte Carlo simulation engine comparing:
 * 1) Disciplined execution (respecting stopDisciplinePct and trailing winners), vs
 * 2) Cognitive-biased retail execution (penalized by FOMO entry chase + Disposition Effect / Loss Aversion).
 */
export function runPatternBehavioralMonteCarlo(
  patternCase: PatternChallengeCase,
  params: PatternMonteCarloParams,
  numPaths = 120
): MonteCarloPatternOutput {
  const lastMasked = patternCase.maskedBars[patternCase.maskedBars.length - 1];
  const startPrice = lastMasked?.close ?? 1000;
  const forwardSteps = patternCase.revealedBars.length || 12;

  const sigma = Math.max(0.005, Math.min(0.1, params.volatilityPct / 100));
  const mu = patternCase.baseDriftPctPerBar / 100;
  const stopFloorFactor = 1 - Math.max(0.02, Math.min(0.25, params.stopDisciplinePct / 100));

  // Behavioral distortion multipliers from sliders
  const fomoEntryPenalty = 1 - (params.fomoDriftBias / 100) * 0.045; // chasing late costs up to 4.5% entry slippage
  const lambdaExcess = Math.max(0, params.lossAversionLambda - 1);
  // Disposition effect: cuts upside early when winning, holds losers far past stop limit
  const winnerCapRetention = Math.max(0.45, 1 - lambdaExcess * 0.18);

  const rand = createMulberry32(
    (params.simulationSeed || 1) * 977 + patternCase.maskedBars.length * 31
  );

  // Store values[step][pathIdx]
  const discMatrix: number[][] = Array.from({ length: forwardSteps }, () => []);
  const biasMatrix: number[][] = Array.from({ length: forwardSteps }, () => []);
  const samplePaths: number[][] = [];

  for (let p = 0; p < numPaths; p += 1) {
    let discEq = startPrice;
    let biasEq = startPrice * fomoEntryPenalty;
    let discStoppedOut = false;

    const samplePath: number[] = [];

    for (let s = 0; s < forwardSteps; s += 1) {
      const z = sampleNormal(rand);
      const stepReturn = mu - 0.5 * sigma * sigma + sigma * z;

      // Disciplined account: cuts loss cleanly at stopFloorFactor and lets winners compound
      if (!discStoppedOut) {
        const nextVal = discEq * Math.exp(stepReturn);
        if (nextVal <= startPrice * stopFloorFactor) {
          discEq = Math.round(startPrice * stopFloorFactor);
          discStoppedOut = true;
        } else {
          discEq = nextVal;
        }
      }

      // Biased account: holds losers without stop (plus extra panic overshoot), trims winners prematurely
      if (stepReturn > 0 && biasEq >= startPrice) {
        biasEq = biasEq * Math.exp(stepReturn * winnerCapRetention);
      } else {
        const panicStress = stepReturn < 0 ? 1 + lambdaExcess * 0.12 : 1;
        biasEq = biasEq * Math.exp(stepReturn * panicStress);
      }

      discMatrix[s].push(discEq);
      biasMatrix[s].push(biasEq);
      if (p < 10) {
        samplePath.push(Math.round(discEq));
      }
    }

    if (p < 10) {
      samplePaths.push(samplePath);
    }
  }

  const percentiles: MonteCarloPercentileStep[] = [];
  for (let s = 0; s < forwardSteps; s += 1) {
    const sortedDisc = [...discMatrix[s]].sort((a, b) => a - b);
    const sortedBias = [...biasMatrix[s]].sort((a, b) => a - b);
    percentiles.push({
      step: s + 1,
      label: patternCase.revealedBars[s]?.label ?? `B${15 + s}`,
      p10: Math.round(quantile(sortedDisc, 0.1)),
      p25: Math.round(quantile(sortedDisc, 0.25)),
      p50: Math.round(quantile(sortedDisc, 0.5)),
      p75: Math.round(quantile(sortedDisc, 0.75)),
      p90: Math.round(quantile(sortedDisc, 0.9)),
      biasedP50: Math.round(quantile(sortedBias, 0.5)),
      biasedP10: Math.round(quantile(sortedBias, 0.1)),
    });
  }

  const finalDisc = discMatrix[forwardSteps - 1];
  const finalBias = biasMatrix[forwardSteps - 1];

  const summarize = (arr: number[]) => {
    const returns = arr.map((v) => ((v - startPrice) / startPrice) * 100).sort((a, b) => a - b);
    const wins = returns.filter((r) => r > 0).length;
    const tailLosses = returns.filter((r) => r <= -15).length;
    return {
      medianReturnPct: Number(quantile(returns, 0.5).toFixed(2)),
      p10ReturnPct: Number(quantile(returns, 0.1).toFixed(2)),
      p90ReturnPct: Number(quantile(returns, 0.9).toFixed(2)),
      winRatePct: Math.round((wins / arr.length) * 100),
      tailLossRiskPct: Math.round((tailLosses / arr.length) * 100),
    };
  };

  const disciplined = summarize(finalDisc);
  const biased = summarize(finalBias);

  return {
    startPrice,
    forwardSteps,
    percentiles,
    samplePaths,
    disciplined,
    biased,
    behavioralGapPct: Number((disciplined.medianReturnPct - biased.medianReturnPct).toFixed(2)),
  };
}

export function createDefaultPatternCaseEntry(
  patternCase: PatternChallengeCase
): PatternCaseProgressEntry {
  return {
    caseId: patternCase.id,
    selectedOptionId: null,
    isCorrect: null,
    revealed: false,
    params: { ...patternCase.defaultParams },
    reflectionNote: '',
    updatedAtIso: new Date().toISOString(),
  };
}

export function createDefaultPatternLabState(): PatternLabLocalState {
  const first = PATTERN_BIAS_CASES[0];
  return {
    activeCaseId: first.id,
    cases: Object.fromEntries(
      PATTERN_BIAS_CASES.map((c) => [c.id, createDefaultPatternCaseEntry(c)])
    ),
    stats: {
      totalAttempted: 0,
      correctCount: 0,
      currentStreak: 0,
      bestStreak: 0,
    },
    updatedAtIso: new Date().toISOString(),
  };
}

function recomputeStats(casesMap: Record<string, PatternCaseProgressEntry>, prevBest: number) {
  let totalAttempted = 0;
  let correctCount = 0;
  let streak = 0;
  for (const c of PATTERN_BIAS_CASES) {
    const entry = casesMap[c.id];
    if (entry && entry.isCorrect !== null) {
      totalAttempted += 1;
      if (entry.isCorrect) {
        correctCount += 1;
        streak += 1;
      } else {
        streak = 0;
      }
    }
  }
  return {
    totalAttempted,
    correctCount,
    currentStreak: streak,
    bestStreak: Math.max(prevBest, streak),
  };
}

export function loadPatternLabState(): PatternLabLocalState {
  const fallback = createDefaultPatternLabState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PatternLabLocalState>;
    const activeCaseId = getPatternCaseById(parsed.activeCaseId).id;
    const mergedCases: Record<string, PatternCaseProgressEntry> = { ...fallback.cases };

    for (const c of PATTERN_BIAS_CASES) {
      const saved = parsed.cases?.[c.id];
      if (saved && typeof saved === 'object') {
        mergedCases[c.id] = {
          caseId: c.id,
          selectedOptionId: typeof saved.selectedOptionId === 'string' ? saved.selectedOptionId : null,
          isCorrect: typeof saved.isCorrect === 'boolean' ? saved.isCorrect : null,
          revealed: Boolean(saved.revealed),
          params: {
            volatilityPct:
              typeof saved.params?.volatilityPct === 'number' &&
              Number.isFinite(saved.params.volatilityPct)
                ? Math.max(1.5, Math.min(6, saved.params.volatilityPct))
                : c.defaultParams.volatilityPct,
            fomoDriftBias:
              typeof saved.params?.fomoDriftBias === 'number' &&
              Number.isFinite(saved.params.fomoDriftBias)
                ? Math.max(0, Math.min(100, saved.params.fomoDriftBias))
                : c.defaultParams.fomoDriftBias,
            lossAversionLambda:
              typeof saved.params?.lossAversionLambda === 'number' &&
              Number.isFinite(saved.params.lossAversionLambda)
                ? Math.max(1, Math.min(3.2, saved.params.lossAversionLambda))
                : c.defaultParams.lossAversionLambda,
            stopDisciplinePct:
              typeof saved.params?.stopDisciplinePct === 'number' &&
              Number.isFinite(saved.params.stopDisciplinePct)
                ? Math.max(3, Math.min(18, saved.params.stopDisciplinePct))
                : c.defaultParams.stopDisciplinePct,
            simulationSeed:
              typeof saved.params?.simulationSeed === 'number' &&
              Number.isFinite(saved.params.simulationSeed)
                ? saved.params.simulationSeed
                : c.defaultParams.simulationSeed,
          },
          reflectionNote: typeof saved.reflectionNote === 'string' ? saved.reflectionNote : '',
          updatedAtIso:
            typeof saved.updatedAtIso === 'string' ? saved.updatedAtIso : new Date().toISOString(),
        };
      }
    }

    const prevBest = typeof parsed.stats?.bestStreak === 'number' ? parsed.stats.bestStreak : 0;
    return {
      activeCaseId,
      cases: mergedCases,
      stats: recomputeStats(mergedCases, prevBest),
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : new Date().toISOString(),
    };
  } catch {
    return fallback;
  }
}

export function savePatternLabState(state: PatternLabLocalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordPatternGuess(
  state: PatternLabLocalState,
  caseId: string,
  optionId: string
): PatternLabLocalState {
  const patternCase = getPatternCaseById(caseId);
  const current = state.cases[patternCase.id] ?? createDefaultPatternCaseEntry(patternCase);
  const option = patternCase.options.find((o) => o.id === optionId);
  if (!option) return state;

  const now = new Date().toISOString();
  const nextCases: Record<string, PatternCaseProgressEntry> = {
    ...state.cases,
    [patternCase.id]: {
      ...current,
      selectedOptionId: option.id,
      isCorrect: option.isCorrect,
      revealed: true,
      updatedAtIso: now,
    },
  };

  const next: PatternLabLocalState = {
    ...state,
    activeCaseId: patternCase.id,
    cases: nextCases,
    stats: recomputeStats(nextCases, state.stats.bestStreak),
    updatedAtIso: now,
  };
  savePatternLabState(next);
  return next;
}

export function updatePatternSliderParams(
  state: PatternLabLocalState,
  caseId: string,
  patch: Partial<PatternMonteCarloParams>
): PatternLabLocalState {
  const patternCase = getPatternCaseById(caseId);
  const current = state.cases[patternCase.id] ?? createDefaultPatternCaseEntry(patternCase);
  const now = new Date().toISOString();
  const next: PatternLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [patternCase.id]: {
        ...current,
        params: {
          ...current.params,
          ...patch,
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePatternLabState(next);
  return next;
}

export function updatePatternReflection(
  state: PatternLabLocalState,
  caseId: string,
  reflectionNote: string
): PatternLabLocalState {
  const patternCase = getPatternCaseById(caseId);
  const current = state.cases[patternCase.id] ?? createDefaultPatternCaseEntry(patternCase);
  const now = new Date().toISOString();
  const next: PatternLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [patternCase.id]: {
        ...current,
        reflectionNote,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePatternLabState(next);
  return next;
}

export function togglePatternRevealOnly(
  state: PatternLabLocalState,
  caseId: string,
  revealed: boolean
): PatternLabLocalState {
  const patternCase = getPatternCaseById(caseId);
  const current = state.cases[patternCase.id] ?? createDefaultPatternCaseEntry(patternCase);
  const now = new Date().toISOString();
  const next: PatternLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [patternCase.id]: {
        ...current,
        revealed,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  savePatternLabState(next);
  return next;
}

export function resetPatternCase(
  state: PatternLabLocalState,
  caseId: string
): PatternLabLocalState {
  const patternCase = getPatternCaseById(caseId);
  const now = new Date().toISOString();
  const nextCases: Record<string, PatternCaseProgressEntry> = {
    ...state.cases,
    [patternCase.id]: createDefaultPatternCaseEntry(patternCase),
  };
  const next: PatternLabLocalState = {
    ...state,
    cases: nextCases,
    stats: recomputeStats(nextCases, state.stats.bestStreak),
    updatedAtIso: now,
  };
  savePatternLabState(next);
  return next;
}
