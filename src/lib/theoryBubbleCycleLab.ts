export type BubbleCyclePhase =
  | 'displacement'
  | 'boom'
  | 'euphoria'
  | 'profit_taking'
  | 'panic';

export type BubbleActionStyle = 'contrarian' | 'herd' | 'balanced' | 'panic_exit';
export type BubbleDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface BubbleSandboxParams {
  herdingSensitivityPct: number; // 30 to 100 (%)
  marketLeverageRatio: number; // 1.0 to 3.0 (x)
  contrarianRebalanceBandPct: number; // 15 to 60 (%)
}

export interface BubbleCyclePeriodBase {
  periodIndex: number; // 1..18
  label: string; // e.g. "P01"
  phase: BubbleCyclePhase;
  basePrice: number;
  fairValue: number;
  baseHerdingIndex: number; // 0..100
  baseLeverageHeat: number; // 0..100
  narrativeHeadline: string;
}

export interface BubbleDecisionOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  actionStyle: BubbleActionStyle;
  targetExposurePct: number; // 0..100
  outcome: BubbleDecisionOutcome;
  biasTag: string;
  debrief: string;
  psychologicalMechanism: string;
  resiliencePoints: number; // 0..25 per checkpoint
  theoryId: string;
}

export interface BubblePhaseCheckpoint {
  id: string;
  periodIndex: number;
  phase: BubbleCyclePhase;
  title: string;
  prompt: string;
  crowdMood: string;
  linkedTheoryId: string;
  options: BubbleDecisionOption[];
}

export interface BubbleCycleScenario {
  id: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  sectorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  initialCapitalIdr: number;
  accentHex: string;
  defaultParams: BubbleSandboxParams;
  relatedTheoryIds: string[];
  periods: BubbleCyclePeriodBase[];
  checkpoints: BubblePhaseCheckpoint[];
}

export interface SimulatedBubblePoint extends BubbleCyclePeriodBase {
  price: number;
  valuationGapPct: number; // (price - fairValue) / fairValue * 100
  herdingIndex: number; // 0..100
  marginCallPressure: number; // 0..100
  contrarianEquityIdr: number;
  contrarianExposurePct: number;
  momentumEquityIdr: number;
  momentumExposurePct: number;
  playerEquityIdr: number;
  playerExposurePct: number;
}

export interface StrategyDuelMetrics {
  finalEquityIdr: number;
  totalReturnPct: number;
  peakEquityIdr: number;
  peakPeriodIndex: number;
  maxDrawdownPct: number;
  avgExposurePct: number;
  euphoriaExposurePct: number;
  panicCashBufferPct: number;
}

export interface BubbleDuelRunSummary {
  simulatedPeriods: SimulatedBubblePoint[];
  contrarian: StrategyDuelMetrics;
  momentum: StrategyDuelMetrics;
  player: StrategyDuelMetrics;
  duelWinner: 'contrarian' | 'momentum' | 'tie';
  contrarianEdgeOverHerdPct: number;
  playerEdgeOverHerdPct: number;
  answeredCount: number;
  totalCheckpoints: number;
  resilienceScore: number; // 0..100
  isCompleted: boolean;
}

export interface BubbleScenarioProgress {
  scenarioId: string;
  playheadIndex: number;
  decisionsByCheckpointId: Record<string, string>;
  sandboxParams: BubbleSandboxParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface BubbleCycleLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, BubbleScenarioProgress>;
  updatedAtIso: string;
}

export const BUBBLE_CYCLE_STORAGE_KEY = 'wealthrio.theory-hub.bubble-cycle-lab.v1';
const MAX_REFLECTION_CHARS = 400;

export const BUBBLE_PHASE_META: Record<
  BubbleCyclePhase,
  {
    order: number;
    label: string;
    shortLabel: string;
    psychologyCue: string;
    accentHex: string;
  }
> = {
  displacement: {
    order: 1,
    label: '1. Displacement (Katalis Baru)',
    shortLabel: 'Displacement',
    psychologyCue: 'Inovasi atau perubahan makro memicu minat awal uang pintar sementara mayoritas masih ragu.',
    accentHex: '#0284c7',
  },
  boom: {
    order: 2,
    label: '2. Boom & Akselerasi Tren',
    shortLabel: 'Boom',
    psychologyCue: 'Kenaikan harga mengonfirmasi narasi; strategi ikut arus mulai menyalip karena momentum menular.',
    accentHex: '#059669',
  },
  euphoria: {
    order: 3,
    label: '3. Euforia FOMO & Leverage',
    shortLabel: 'Euforia',
    psychologyCue: 'Valuasi terlepas dari fundamental; pembeli yakin akan selalu ada pembeli berikutnya (Greater Fool).',
    accentHex: '#d97706',
  },
  profit_taking: {
    order: 4,
    label: '4. Distribusi & Retak Awal',
    shortLabel: 'Distribusi',
    psychologyCue: 'Kubu disiplin mengunci kas di tengah volatilitas puncak; ritel masih buy-the-dip akibat anchoring.',
    accentHex: '#ea580c',
  },
  panic: {
    order: 5,
    label: '5. Panic Selling & Kapitulasi',
    shortLabel: 'Panic Selling',
    psychologyCue: 'Minsky Moment: margin call berantai memaksa likuidasi di harga diskon dalam dari nilai wajar.',
    accentHex: '#dc2626',
  },
};

export const BUBBLE_CYCLE_SCENARIOS: BubbleCycleScenario[] = [
  {
    id: 'bubble-tech-ipo-euphoria',
    title: 'Euforia Saham Teknologi & Gelombang IPO Ritel',
    shortTitle: 'Euforia Teknologi & IPO',
    subtitle:
      'Lonjakan narasi pertumbuhan tanpa batas mendorong valuasi 3,5× di atas nilai wajar sebelum pembubaran margin memicu kapitulasi.',
    sectorContext: 'Sektor Teknologi & Ekosistem Digital (Ilustratif BEI)',
    difficulty: 'PEMULA',
    initialCapitalIdr: 100_000_000,
    accentHex: '#d97706',
    defaultParams: {
      herdingSensitivityPct: 65,
      marketLeverageRatio: 1.8,
      contrarianRebalanceBandPct: 30,
    },
    relatedTheoryIds: [
      'theory-0461', // Herding & Information Cascades
      'theory-0581', // Hipotesis Minsky
      'theory-0011', // Konsep Mr. Market
      'theory-0421', // Heuristik & Anchoring Bias
      'theory-0331', // Momentum Cross-Sectional 12-1
    ],
    periods: [
      { periodIndex: 1, label: 'P01', phase: 'displacement', basePrice: 1200, fairValue: 1180, baseHerdingIndex: 18, baseLeverageHeat: 15, narrativeHeadline: 'Rilis produk digital baru mencetak adopsi awal di luar dugaan.' },
      { periodIndex: 2, label: 'P02', phase: 'displacement', basePrice: 1310, fairValue: 1220, baseHerdingIndex: 26, baseLeverageHeat: 20, narrativeHeadline: 'Institusi mulai masuk diam-diam; berita media masih netral.' },
      { periodIndex: 3, label: 'P03', phase: 'displacement', basePrice: 1440, fairValue: 1260, baseHerdingIndex: 34, baseLeverageHeat: 25, narrativeHeadline: 'Kenaikan bertahap menembus resistensi 6 bulan.' },
      { periodIndex: 4, label: 'P04', phase: 'boom', basePrice: 1680, fairValue: 1300, baseHerdingIndex: 48, baseLeverageHeat: 34, narrativeHeadline: 'Laba kotor naik dan analis menaikkan target harga serentak.' },
      { periodIndex: 5, label: 'P05', phase: 'boom', basePrice: 2040, fairValue: 1340, baseHerdingIndex: 62, baseLeverageHeat: 44, narrativeHeadline: 'Media sosial ramai membagikan tangkapan layar cuan puluhan persen.' },
      { periodIndex: 6, label: 'P06', phase: 'boom', basePrice: 2480, fairValue: 1380, baseHerdingIndex: 74, baseLeverageHeat: 56, narrativeHeadline: 'Dana momentum mengalir deras; saham selalu ditutup menguat.' },
      { periodIndex: 7, label: 'P07', phase: 'euphoria', basePrice: 3120, fairValue: 1400, baseHerdingIndex: 86, baseLeverageHeat: 72, narrativeHeadline: 'Rasio harga terhadap pendapatan melonjak 2,2× nilai wajar historis.' },
      { periodIndex: 8, label: 'P08', phase: 'euphoria', basePrice: 3920, fairValue: 1420, baseHerdingIndex: 94, baseLeverageHeat: 85, narrativeHeadline: 'Narasi "kali ini valuasi lama tak berlaku"; fasilitas margin laris manis.' },
      { periodIndex: 9, label: 'P09', phase: 'euphoria', basePrice: 4680, fairValue: 1430, baseHerdingIndex: 97, baseLeverageHeat: 93, narrativeHeadline: 'Puncak euforia: semua orang membicarakan target harga Rp7.000.' },
      { periodIndex: 10, label: 'P10', phase: 'profit_taking', basePrice: 4280, fairValue: 1430, baseHerdingIndex: 82, baseLeverageHeat: 88, narrativeHeadline: 'Koreksi tajam -8,5% disambut ritel dengan seruan "diskon murah".' },
      { periodIndex: 11, label: 'P11', phase: 'profit_taking', basePrice: 3860, fairValue: 1440, baseHerdingIndex: 75, baseLeverageHeat: 82, narrativeHeadline: 'Pemegang saham awal melepas porsi besar di tengah pantulan lemah.' },
      { periodIndex: 12, label: 'P12', phase: 'profit_taking', basePrice: 3340, fairValue: 1440, baseHerdingIndex: 66, baseLeverageHeat: 76, narrativeHeadline: 'Likuiditas beli menipis; rasio utang margin mulai menyentuh batas peringatan.' },
      { periodIndex: 13, label: 'P13', phase: 'panic', basePrice: 2560, fairValue: 1450, baseHerdingIndex: 52, baseLeverageHeat: 91, narrativeHeadline: 'Minsky Moment: gagal bayar margin memicu jual paksa beruntun.' },
      { periodIndex: 14, label: 'P14', phase: 'panic', basePrice: 1840, fairValue: 1450, baseHerdingIndex: 35, baseLeverageHeat: 80, narrativeHeadline: 'Sentimen berbalik total menjadi ketakutan; antrean jual menumpuk.' },
      { periodIndex: 15, label: 'P15', phase: 'panic', basePrice: 1260, fairValue: 1460, baseHerdingIndex: 19, baseLeverageHeat: 55, narrativeHeadline: 'Harga jatuh di bawah nilai wajar fundamental akibat kapitulasi ritel.' },
      { periodIndex: 16, label: 'P16', phase: 'panic', basePrice: 1040, fairValue: 1480, baseHerdingIndex: 14, baseLeverageHeat: 34, narrativeHeadline: 'Mayoritas pengikut tren berhenti menonton bursa dan menjual sisa rugi.' },
      { periodIndex: 17, label: 'P17', phase: 'displacement', basePrice: 1220, fairValue: 1500, baseHerdingIndex: 22, baseLeverageHeat: 22, narrativeHeadline: 'Kubu kontrarian mengoleksi saham sehat di diskon hampir 20%.' },
      { periodIndex: 18, label: 'P18', phase: 'displacement', basePrice: 1480, fairValue: 1520, baseHerdingIndex: 29, baseLeverageHeat: 18, narrativeHeadline: 'Harga pulih perlahan mendekati nilai wajar dengan struktur kepemilikan sehat.' },
    ],
    checkpoints: [
      {
        id: 'tech-cp-1',
        periodIndex: 4,
        phase: 'boom',
        title: 'Akselerasi Boom Awal (P04)',
        prompt:
          'Harga sudah naik +40% dari basis Rp1.200 dan mulai menembus nilai wajar Rp1.300 (+29%). Kubu Ikut Arus mulai mengungguli imbal hasil jangka pendek.',
        crowdMood: 'Optimisme sehat berubah menjadi antusiasme media.',
        linkedTheoryId: 'theory-0331',
        options: [
          {
            id: 'tech-cp1-a',
            code: 'A',
            label: 'Ikut momentum terukur: pertahankan 65% ekuitas + stop disiplin',
            actionStyle: 'balanced',
            targetExposurePct: 65,
            outcome: 'optimal',
            biasTag: 'Disiplin Tren Terkendali',
            debrief:
              'Mengakui inersia fase Boom tanpa meninggalkan batas risiko menjaga portofolio tetap ikut menikmati tren sehat.',
            psychologicalMechanism: 'Menyeimbangkan Momentum Cross-Sectional dengan kontrol ukuran posisi.',
            resiliencePoints: 25,
            theoryId: 'theory-0331',
          },
          {
            id: 'tech-cp1-b',
            code: 'B',
            label: 'Masuk penuh 100% plus margin karena tren terlihat pasti',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'risky',
            biasTag: 'Overconfidence Awal',
            debrief:
              'Menguntungkan sementara selama Boom, namun menghapus bantalan kas ketika volatilitas berbalik tajam.',
            psychologicalMechanism: 'Overconfidence membuat investor menganggap tren awal bebas risiko.',
            resiliencePoints: 12,
            theoryId: 'theory-0441',
          },
          {
            id: 'tech-cp1-c',
            code: 'C',
            label: 'Pangkas cepat ke 25% karena takut ketinggian',
            actionStyle: 'contrarian',
            targetExposurePct: 25,
            outcome: 'prudent',
            biasTag: 'Konservatif Terlalu Dini',
            debrief:
              'Aman dari gejolak, tetapi melewatkan sebagian besar ekspansi fase Boom sebelum terjadi euforia ekstrem.',
            psychologicalMechanism: 'Kehati-hatian ekstra menghindari gelembung sejak dini.',
            resiliencePoints: 18,
            theoryId: 'theory-0011',
          },
          {
            id: 'tech-cp1-d',
            code: 'D',
            label: 'Jual habis 0% sekarang karena harga tidak mungkin naik lagi',
            actionStyle: 'panic_exit',
            targetExposurePct: 0,
            outcome: 'trap',
            biasTag: 'Anchoring Harga Lama',
            debrief:
              'Menganggap harga Rp1.200 sebagai batas mutlak mengabaikan katalis fundamental baru di fase Displacement.',
            psychologicalMechanism: 'Anchoring Bias membuat kita menolak memutakhirkan ekspektasi.',
            resiliencePoints: 5,
            theoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'tech-cp-2',
        periodIndex: 9,
        phase: 'euphoria',
        title: 'Puncak Euforia FOMO (P09)',
        prompt:
          'Harga melesat +227% di atas nilai wajar fundamental (Rp4.680 vs Rp1.430). Kubu Ikut Arus berjaya di puncak, sementara narasi media menyebut valuasi tradisional sudah usang.',
        crowdMood: 'Euforia kolektif 97/100 · Leverage panas 93/100.',
        linkedTheoryId: 'theory-0461',
        options: [
          {
            id: 'tech-cp2-a',
            code: 'A',
            label: 'Kontrarian: pangkas ke 20% ekuitas & kunci 80% di kas/SBN',
            actionStyle: 'contrarian',
            targetExposurePct: 20,
            outcome: 'optimal',
            biasTag: 'Anti-Herding & Margin of Safety',
            debrief:
              'Ketika Mr. Market sangat manik dan menawarkan harga >3× nilai wajar, melepas mayoritas saham ke pihak yang euforia menyelamatkan profit.',
            psychologicalMechanism: 'Konsep Mr. Market & perlawanan terhadap Herding Cascade.',
            resiliencePoints: 25,
            theoryId: 'theory-0011',
          },
          {
            id: 'tech-cp2-b',
            code: 'B',
            label: 'Rebalance moderat ke 45% dengan trailing take-profit ketat',
            actionStyle: 'balanced',
            targetExposurePct: 45,
            outcome: 'prudent',
            biasTag: 'Realisasi Bertahap',
            debrief:
              'Cukup bijak mengurangi eksposur setengahnya, meski masih menyisakan risiko slippage saat likuiditas mengering.',
            psychologicalMechanism: 'Mengurangi risiko ekor tanpa menutup seluruh peluang.',
            resiliencePoints: 18,
            theoryId: 'theory-0001',
          },
          {
            id: 'tech-cp2-c',
            code: 'C',
            label: 'All-in 100% mengikuti arus karena semua analis memuji',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Greater Fool & FOMO',
            debrief:
              'Masuk penuh saat rasio utang margin dan FOMO sudah maksimal menjadikan Anda pembeli terakhir sebelum distribusi dimulai.',
            psychologicalMechanism: 'Information Cascade membutakan sinyal kerapuhan Minsky.',
            resiliencePoints: 2,
            theoryId: 'theory-0461',
          },
          {
            id: 'tech-cp2-d',
            code: 'D',
            label: 'Tahan 80% sambil berharap target Rp7.000 tercapai',
            actionStyle: 'herd',
            targetExposurePct: 80,
            outcome: 'risky',
            biasTag: 'Confirmation Bias',
            debrief:
              'Hanya membaca target optimis sambil mengabaikan jarak harga ekstrem terhadap nilai wajar.',
            psychologicalMechanism: 'Confirmation Bias menyingkirkan indikator risiko kredit.',
            resiliencePoints: 8,
            theoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'tech-cp-3',
        periodIndex: 11,
        phase: 'profit_taking',
        title: 'Retakan Distribusi & Pantulan Palsu (P11)',
        prompt:
          'Harga turun -17,5% dari puncak ke Rp3.860, tetapi masih +168% di atas nilai wajar Rp1.440. Banyak ritel berteriak "kesempatan buy the dip dari puncak Rp4.680!".',
        crowdMood: 'Ritel terpaku pada harga puncak lama Rp4.680.',
        linkedTheoryId: 'theory-0581',
        options: [
          {
            id: 'tech-cp3-a',
            code: 'A',
            label: 'Tetap defensif 15% ekuitas sampai harga mendekati nilai wajar',
            actionStyle: 'contrarian',
            targetExposurePct: 15,
            outcome: 'optimal',
            biasTag: 'Bebas Anchoring Puncak',
            debrief:
              'Harga yang turun 17% dari gelembung +227% tetap sangat mahal; menjaga kas menghindari jebakan bull-trap distribusi.',
            psychologicalMechanism: 'Menilai terhadap nilai intrinsik, bukan harga puncak masa lalu.',
            resiliencePoints: 25,
            theoryId: 'theory-0421',
          },
          {
            id: 'tech-cp3-b',
            code: 'B',
            label: 'Pertahankan kas mayoritas (25% ekuitas) & lunasi seluruh margin',
            actionStyle: 'balanced',
            targetExposurePct: 25,
            outcome: 'prudent',
            biasTag: 'De-leveraging Dini',
            debrief:
              'Langkah krusial sebelum Minsky Moment: memastikan tidak ada kewajiban paksa yang memicu likuidasi.',
            psychologicalMechanism: 'Mengamankan diri dari fase spekulatif/Ponzi Minsky.',
            resiliencePoints: 20,
            theoryId: 'theory-0581',
          },
          {
            id: 'tech-cp3-c',
            code: 'C',
            label: 'Averaging down ke 85% karena merasa sudah "diskon Rp820"',
            actionStyle: 'herd',
            targetExposurePct: 85,
            outcome: 'trap',
            biasTag: 'Anchoring & Averaging Down Prematur',
            debrief:
              'Memakai puncak Rp4.680 sebagai jangkar membuat Rp3.860 tampak murah padahal masih 2,6× nilai wajar.',
            psychologicalMechanism: 'Anchoring + Disposition menahan rugi menjadi kerugian sistemik.',
            resiliencePoints: 4,
            theoryId: 'theory-0411',
          },
          {
            id: 'tech-cp3-d',
            code: 'D',
            label: 'Tahan 70% menunggu balik modal ke puncak sebelum dijual',
            actionStyle: 'herd',
            targetExposurePct: 70,
            outcome: 'risky',
            biasTag: 'Break-Even Trap (Prospect Theory)',
            debrief:
              'Menunggu titik impas saat momentum sudah patah dan margin heat 82/100 memperbesar risiko terjebak crash.',
            psychologicalMechanism: 'Loss Aversion mendorong perjudian untuk menghindari realisasi rugi.',
            resiliencePoints: 8,
            theoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'tech-cp-4',
        periodIndex: 15,
        phase: 'panic',
        title: 'Kapitulasi & Diskon di Bawah Nilai Wajar (P15)',
        prompt:
          'Pasca margin call berantai, harga ambruk ke Rp1.260 (-14% di bawah nilai wajar Rp1.460) sementara Kubu Ikut Arus panik menjual habis di dasar.',
        crowdMood: 'Ketakutan ekstrem · Herding Index anjlok ke 19/100.',
        linkedTheoryId: 'theory-0491',
        options: [
          {
            id: 'tech-cp4-a',
            code: 'A',
            label: 'Kontrarian bertahap: alokasikan 80% kas ke saham fundamental diskon',
            actionStyle: 'contrarian',
            targetExposurePct: 80,
            outcome: 'optimal',
            biasTag: 'Disiplin Kontrarian & Compounding',
            debrief:
              'Cadangan kas yang dijaga sejak fase Euforia kini dapat memanen aset bagus saat publik menjual karena terpaksa.',
            psychologicalMechanism: 'Psikologi ketahanan kas membalik kepanikan menjadi keunggulan jangka panjang.',
            resiliencePoints: 25,
            theoryId: 'theory-0491',
          },
          {
            id: 'tech-cp4-b',
            code: 'B',
            label: 'Cicil masuk 55% dulu dan sisakan 45% untuk antisipasi guncangan susulan',
            actionStyle: 'balanced',
            targetExposurePct: 55,
            outcome: 'prudent',
            biasTag: 'Akumulasi Terukur',
            debrief:
              'Membagi peluru mencegah kecemasan jika kapitulasi berlanjut satu sesi lagi sambil tetap menangkap pemulihan.',
            psychologicalMechanism: 'Margin of Safety + manajemen emosi saat volatilitas tinggi.',
            resiliencePoints: 20,
            theoryId: 'theory-0001',
          },
          {
            id: 'tech-cp4-c',
            code: 'C',
            label: 'Ikut menjual sisa posisi ke 10% karena takut bursa runtuh permanen',
            actionStyle: 'panic_exit',
            targetExposurePct: 10,
            outcome: 'trap',
            biasTag: 'Kapitulasi & Myopic Loss Aversion',
            debrief:
              'Menjual di harga terdiskon setelah menahan dari atas mengunci kerugian terbesar tepat sebelum harga kembali ke nilai wajar.',
            psychologicalMechanism: 'Myopic Loss Aversion mengubah koreksi sementara menjadi rugi permanen.',
            resiliencePoints: 3,
            theoryId: 'theory-0471',
          },
          {
            id: 'tech-cp4-d',
            code: 'D',
            label: 'Diam total 15% ekuitas menunggu berita sangat cerah dulu',
            actionStyle: 'panic_exit',
            targetExposurePct: 15,
            outcome: 'risky',
            biasTag: 'Paralisis Pasca Trauma',
            debrief:
              'Ketika berita kembali cerah sepenuhnya, harga biasanya sudah pulih mendahului di atas nilai wajar.',
            psychologicalMechanism: 'Ketakutan berkepanjangan mengorbankan fase pemulihan awal.',
            resiliencePoints: 10,
            theoryId: 'theory-0311',
          },
        ],
      },
    ],
  },
  {
    id: 'bubble-commodity-margin-boom',
    title: 'Ledakan Siklikal Komoditas & Efek Domino Margin',
    shortTitle: 'Komoditas & Margin Call',
    subtitle:
      'Kejutan pasokan memicu reli tajam komoditas hingga memikat utang margin ekstrem, sebelum normalisasi suplai meruntuhkan harga.',
    sectorContext: 'Sektor Energi, Logam & Siklikal (Ilustratif BEI)',
    difficulty: 'LANJUTAN',
    initialCapitalIdr: 100_000_000,
    accentHex: '#dc2626',
    defaultParams: {
      herdingSensitivityPct: 75,
      marketLeverageRatio: 2.4,
      contrarianRebalanceBandPct: 25,
    },
    relatedTheoryIds: [
      'theory-0581', // Hipotesis Minsky
      'theory-0461', // Herding
      'theory-0571', // Rotasi Sektor Siklus Bisnis
      'theory-0311', // Mean Reversion
      'theory-0401', // Prospect Theory
    ],
    periods: [
      { periodIndex: 1, label: 'P01', phase: 'displacement', basePrice: 1800, fairValue: 1850, baseHerdingIndex: 22, baseLeverageHeat: 18, narrativeHeadline: 'Gangguan rantai pasok global mengerek harga spot komoditas acuan.' },
      { periodIndex: 2, label: 'P02', phase: 'displacement', basePrice: 2020, fairValue: 1920, baseHerdingIndex: 31, baseLeverageHeat: 24, narrativeHeadline: 'Arus kas kuartalan emiten tambang mulai berbalik surplus.' },
      { periodIndex: 3, label: 'P03', phase: 'boom', basePrice: 2360, fairValue: 2000, baseHerdingIndex: 47, baseLeverageHeat: 35, narrativeHeadline: 'Sektor siklikal memimpin rotasi dana besar di indeks utama.' },
      { periodIndex: 4, label: 'P04', phase: 'boom', basePrice: 2820, fairValue: 2080, baseHerdingIndex: 63, baseLeverageHeat: 50, narrativeHeadline: 'Dividen interim spesial diumumkan; antusiasme investor melonjak.' },
      { periodIndex: 5, label: 'P05', phase: 'boom', basePrice: 3360, fairValue: 2120, baseHerdingIndex: 76, baseLeverageHeat: 64, narrativeHeadline: 'Banyak trader menggunakan limit repo dan margin 2× untuk mengejar reli.' },
      { periodIndex: 6, label: 'P06', phase: 'euphoria', basePrice: 4120, fairValue: 2140, baseHerdingIndex: 88, baseLeverageHeat: 80, narrativeHeadline: 'Proyeksi supercycle abadi mendominasi tajuk berita ekonomi.' },
      { periodIndex: 7, label: 'P07', phase: 'euphoria', basePrice: 4950, fairValue: 2150, baseHerdingIndex: 95, baseLeverageHeat: 90, narrativeHeadline: 'Ritel mengekstrapolasi P/E rendah di puncak siklus tanpa koreksi normalisasi.' },
      { periodIndex: 8, label: 'P08', phase: 'euphoria', basePrice: 5520, fairValue: 2120, baseHerdingIndex: 96, baseLeverageHeat: 95, narrativeHeadline: 'Kapasitas tambang baru dunia mulai aktif tetapi diabaikan oleh pasar.' },
      { periodIndex: 9, label: 'P09', phase: 'profit_taking', basePrice: 4980, fairValue: 2080, baseHerdingIndex: 81, baseLeverageHeat: 89, narrativeHeadline: 'Inventori global mulai menumpuk; pelaku industri melakukan hedging jual.' },
      { periodIndex: 10, label: 'P10', phase: 'profit_taking', basePrice: 4320, fairValue: 2040, baseHerdingIndex: 70, baseLeverageHeat: 86, narrativeHeadline: 'Harga saham gagal menembus puncak lagi; sinyal distribusi makin jelas.' },
      { periodIndex: 11, label: 'P11', phase: 'panic', basePrice: 3340, fairValue: 1980, baseHerdingIndex: 54, baseLeverageHeat: 94, narrativeHeadline: 'Minsky Moment: harga spot jatuh tajam dan margin call serentak pecah.' },
      { periodIndex: 12, label: 'P12', phase: 'panic', basePrice: 2480, fairValue: 1950, baseHerdingIndex: 36, baseLeverageHeat: 84, narrativeHeadline: 'Forced sell dari akun berutang menekan harga harian ke batas bawah.' },
      { periodIndex: 13, label: 'P13', phase: 'panic', basePrice: 1760, fairValue: 1920, baseHerdingIndex: 20, baseLeverageHeat: 60, narrativeHeadline: 'Harga turun menembus biaya marginal rata-rata; pesimisme total.' },
      { periodIndex: 14, label: 'P14', phase: 'panic', basePrice: 1420, fairValue: 1900, baseHerdingIndex: 13, baseLeverageHeat: 38, narrativeHeadline: 'Produsen berbiaya tinggi memangkas produksi; valuasi terdiskon -25%.' },
      { periodIndex: 15, label: 'P15', phase: 'displacement', basePrice: 1580, fairValue: 1910, baseHerdingIndex: 19, baseLeverageHeat: 24, narrativeHeadline: 'Neraca bersih emiten kuartil biaya terendah tetap menghasilkan kas positif.' },
      { periodIndex: 16, label: 'P16', phase: 'displacement', basePrice: 1780, fairValue: 1940, baseHerdingIndex: 25, baseLeverageHeat: 20, narrativeHeadline: 'Investor kontrarian mulai membangun posisi tanpa leverage.' },
      { periodIndex: 17, label: 'P17', phase: 'displacement', basePrice: 1920, fairValue: 1960, baseHerdingIndex: 31, baseLeverageHeat: 18, narrativeHeadline: 'Keseimbangan pasokan-permintaan pulih; saham bergerak stabil.' },
      { periodIndex: 18, label: 'P18', phase: 'boom', basePrice: 2040, fairValue: 1980, baseHerdingIndex: 36, baseLeverageHeat: 20, narrativeHeadline: 'Siklus baru kembali ke jalur fundamental tanpa beban spekulatif.' },
    ],
    checkpoints: [
      {
        id: 'comm-cp-1',
        periodIndex: 4,
        phase: 'boom',
        title: 'Rotasi Siklikal Menguat (P04)',
        prompt:
          'Laba komoditas melonjak membuat P/E tampak sangat murah walau harga sudah naik +56% dari awal. Banyak investor mengira valuasi sedang "murah sekali".',
        crowdMood: 'Antusiasme dividen & P/E rendah semu di puncak siklus.',
        linkedTheoryId: 'theory-0571',
        options: [
          {
            id: 'comm-cp1-a',
            code: 'A',
            label: 'Ikuti tren dengan batas porsi 60% & nol utang margin',
            actionStyle: 'balanced',
            targetExposurePct: 60,
            outcome: 'optimal',
            biasTag: 'Sadar Siklus Tanpa Leverage',
            debrief:
              'Memahami bahwa laba siklikal berada di atas rata-rata normal sehingga tetap ikut tren tanpa memakai utang.',
            psychologicalMechanism: 'Menghindari ekstrapolasi laba puncak secara permanen.',
            resiliencePoints: 25,
            theoryId: 'theory-0571',
          },
          {
            id: 'comm-cp1-b',
            code: 'B',
            label: 'Pakai margin 100% karena P/E masih satu digit',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Jebakan P/E Siklikal',
            debrief:
              'Pada saham siklikal, P/E paling rendah justru sering muncul dekat puncak laba sebelum komoditas berbalik.',
            psychologicalMechanism: 'Anchoring pada laba kuartal terbaik memperbesar risiko margin.',
            resiliencePoints: 6,
            theoryId: 'theory-0421',
          },
          {
            id: 'comm-cp1-c',
            code: 'C',
            label: 'Jaga porsi moderat 40% dan siapkan kas rotasi defensif',
            actionStyle: 'contrarian',
            targetExposurePct: 40,
            outcome: 'prudent',
            biasTag: 'Disiplin Rotasi Dini',
            debrief:
              'Sangat terkendali terhadap volatilitas komoditas, meskipun sedikit tertinggal pada fase euforia jangka pendek.',
            psychologicalMechanism: 'Mengantisipasi pembalikan rata-rata (Mean Reversion).',
            resiliencePoints: 19,
            theoryId: 'theory-0311',
          },
          {
            id: 'comm-cp1-d',
            code: 'D',
            label: 'Keluar total 0% dari sektor komoditas',
            actionStyle: 'panic_exit',
            targetExposurePct: 0,
            outcome: 'risky',
            biasTag: 'Terlalu Dini Melawan Tren',
            debrief:
              'Melewatkan lanjutan fase Boom yang masih punya katalis dividen jangka pendek.',
            psychologicalMechanism: 'Berdiri terlalu awal di depan momentum siklikal.',
            resiliencePoints: 10,
            theoryId: 'theory-0331',
          },
        ],
      },
      {
        id: 'comm-cp-2',
        periodIndex: 8,
        phase: 'euphoria',
        title: 'Puncak Supercycle & Leverage 95/100 (P08)',
        prompt:
          'Harga Rp5.520 melonjak +160% di atas nilai wajar normalisasi Rp2.120 sementara kapasitas tambang baru mulai siap berproduksi.',
        crowdMood: 'Narasi "kekurangan struktural permanen" · Leverage ekstrem.',
        linkedTheoryId: 'theory-0581',
        options: [
          {
            id: 'comm-cp2-a',
            code: 'A',
            label: 'Kontrarian: pangkas ke 15% saat pasar euforia sebelum suplai masuk',
            actionStyle: 'contrarian',
            targetExposurePct: 15,
            outcome: 'optimal',
            biasTag: 'Deteksi Titik Rapuh Minsky',
            debrief:
              'Mencium jarak harga ekstrem dan suplai baru yang segera membanjiri pasar menyelamatkan modal dari kejatuhan -74%.',
            psychologicalMechanism: 'Hipotesis Minsky: stabilitas & euforia kredit melahirkan kerapuhan.',
            resiliencePoints: 25,
            theoryId: 'theory-0581',
          },
          {
            id: 'comm-cp2-b',
            code: 'B',
            label: 'Kurangi bertahap ke 40% untuk mengunci sebagian untung',
            actionStyle: 'balanced',
            targetExposurePct: 40,
            outcome: 'prudent',
            biasTag: 'Take-Profit Parsial',
            debrief:
              'Mengamankan sebagian modal sebelum Minsky Moment, meski sisa 40% masih terimbas penurunan tajam.',
            psychologicalMechanism: 'Pengendalian risiko menengah saat euforia puncak.',
            resiliencePoints: 17,
            theoryId: 'theory-0001',
          },
          {
            id: 'comm-cp2-c',
            code: 'C',
            label: 'Tambah hingga 100% mengejar dividen final',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Dividend Trap di Puncak Bubble',
            debrief:
              'Kejatuhan modal jauh lebih besar daripada nilai dividen begitu harga spot komoditas berbalik.',
            psychologicalMechanism: 'Herding & Mental Accounting antara dividen dan risiko modal.',
            resiliencePoints: 2,
            theoryId: 'theory-0461',
          },
          {
            id: 'comm-cp2-d',
            code: 'D',
            label: 'Tahan 85% karena menganggap gangguan pasok tak akan selesai',
            actionStyle: 'herd',
            targetExposurePct: 85,
            outcome: 'risky',
            biasTag: 'Status Quo & Confirmation Bias',
            debrief:
              'Mengabaikan hukum dasar pasokan-permintaan bahwa harga tinggi menarik produksi baru.',
            psychologicalMechanism: 'Confirmation Bias menolak bukti peningkatan inventori.',
            resiliencePoints: 7,
            theoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'comm-cp-3',
        periodIndex: 11,
        phase: 'panic',
        title: 'Minsky Moment & Margin Call Berantai (P11)',
        prompt:
          'Harga ambruk ke Rp3.340 (-39% dari puncak), tetapi masih +69% di atas nilai wajar jangka panjang Rp1.980. Akun margin mulai terkena likuidasi paksa.',
        crowdMood: 'Kepanikan awal · Kubu Ikut Arus mulai rugi berat.',
        linkedTheoryId: 'theory-0401',
        options: [
          {
            id: 'comm-cp3-a',
            code: 'A',
            label: 'Pertahankan disiplin kas tinggi (15% ekuitas) hingga badai margin reda',
            actionStyle: 'contrarian',
            targetExposurePct: 15,
            outcome: 'optimal',
            biasTag: 'Tahan Diri dari Menangkap Pisau Jatuh',
            debrief:
              'Menunggu gelombang forced liquidation selesai dan harga benar-benar jatuh di bawah nilai wajar menghindarkan kerugian lanjutan.',
            psychologicalMechanism: 'Menghindari Disposition Effect dan anchoring ke puncak lama.',
            resiliencePoints: 25,
            theoryId: 'theory-0411',
          },
          {
            id: 'comm-cp3-b',
            code: 'B',
            label: 'Turunkan ke 25% & hindari menambah posisi selama margin call aktif',
            actionStyle: 'balanced',
            targetExposurePct: 25,
            outcome: 'prudent',
            biasTag: 'Kewaspadaan Likuiditas',
            debrief:
              'Langkah aman agar kas tidak terbakar di tengah gelombang jual paksa institusi.',
            psychologicalMechanism: 'Pengendalian risiko saat likuiditas orderbook menipis.',
            resiliencePoints: 20,
            theoryId: 'theory-0581',
          },
          {
            id: 'comm-cp3-c',
            code: 'C',
            label: 'Naikkan ke 90% karena sudah turun 39% dari puncak',
            actionStyle: 'herd',
            targetExposurePct: 90,
            outcome: 'trap',
            biasTag: 'Fallacy Diskon Relatif',
            debrief:
              'Meskipun turun 39% dari Rp5.520, harga Rp3.340 masih 69% lebih mahal dibanding nilai wajar Rp1.980.',
            psychologicalMechanism: 'Anchoring harga puncak menyamarkan overvaluasi sisa.',
            resiliencePoints: 4,
            theoryId: 'theory-0421',
          },
          {
            id: 'comm-cp3-d',
            code: 'D',
            label: 'Biarkan di 75% berharap besok langsung memantul ke Rp5.000',
            actionStyle: 'herd',
            targetExposurePct: 75,
            outcome: 'risky',
            biasTag: 'Wishful Thinking (Loss Aversion)',
            debrief:
              'Menolak memotong eksposur di tengah Minsky Moment berisiko menanggung penurunan kedua hingga Rp1.420.',
            psychologicalMechanism: 'Prospect Theory: memilih risiko besar demi menghindari sakit cut-loss.',
            resiliencePoints: 6,
            theoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'comm-cp-4',
        periodIndex: 14,
        phase: 'panic',
        title: 'Kapitulasi di Bawah Biaya Marginal (P14)',
        prompt:
          'Harga merosot ke Rp1.420 (-25% di bawah nilai wajar Rp1.900). Produsen mahal mulai tutup pabrik sementara ritel menyerah menjual rugi.',
        crowdMood: 'Pesimisme total · Herding Index 13/100.',
        linkedTheoryId: 'theory-0311',
        options: [
          {
            id: 'comm-cp4-a',
            code: 'A',
            label: 'Kontrarian: masuk 85% ke emiten biaya terendah di harga diskon -25%',
            actionStyle: 'contrarian',
            targetExposurePct: 85,
            outcome: 'optimal',
            biasTag: 'Mean Reversion & Margin of Safety',
            debrief:
              'Saat harga di bawah biaya produksi marjinal, hukum pasokan menekan suplai dan memberi bantalan kuat bagi pemulihan.',
            psychologicalMechanism: 'Mean Reversion + Konsep Mr. Market saat depresi ekstrem.',
            resiliencePoints: 25,
            theoryId: 'theory-0311',
          },
          {
            id: 'comm-cp4-b',
            code: 'B',
            label: 'Alokasi bertahap 55% dulu dan pantau stabilisasi harga spot',
            actionStyle: 'balanced',
            targetExposurePct: 55,
            outcome: 'prudent',
            biasTag: 'Eksekusi Disiplin',
            debrief:
              'Menangkap diskon fundamental sambil tetap menjaga cadangan peluru jika kepanikan berlangsung lebih lama.',
            psychologicalMechanism: 'Pengelolaan ukuran taruhan yang tenang di fase kapitulasi.',
            resiliencePoints: 20,
            theoryId: 'theory-0001',
          },
          {
            id: 'comm-cp4-c',
            code: 'C',
            label: 'Cut-loss seluruhnya ke 5% karena takut sektor mati selamanya',
            actionStyle: 'panic_exit',
            targetExposurePct: 5,
            outcome: 'trap',
            biasTag: 'Jual di Dasar Kapitulasi',
            debrief:
              'Ketakutan ekstrem membuat Anda menjual tepat saat siklus penyeimbangan pasokan mulai bekerja.',
            psychologicalMechanism: 'Myopic Loss Aversion di titik keputusasaan.',
            resiliencePoints: 3,
            theoryId: 'theory-0471',
          },
          {
            id: 'comm-cp4-d',
            code: 'D',
            label: 'Tahan 15% kas penuh tanpa menyentuh emiten sehat',
            actionStyle: 'panic_exit',
            targetExposurePct: 15,
            outcome: 'risky',
            biasTag: 'Bias Trauma Baru Saja (Recency)',
            debrief:
              'Terlalu takut oleh kejatuhan terakhir membuat Anda gagal memanen diskon langka pada emiten bebas utang.',
            psychologicalMechanism: 'Pengalaman rugi terakhir membutakan peluang asimetris.',
            resiliencePoints: 10,
            theoryId: 'theory-0491',
          },
        ],
      },
    ],
  },
  {
    id: 'bubble-consumer-narrative-mania',
    title: 'Gelembung Valuasi Konsumer "Kualitas Tanpa Batas Harga"',
    shortTitle: 'Narasi Konsumer Overvalued',
    subtitle:
      'Keyakinan bahwa emiten bermerek kuat boleh dibeli pada harga berapa pun (Nifty-Fifty) runtuh pelan saat suku bunga naik.',
    sectorContext: 'Sektor Konsumer & Ritel Bermerek (Ilustratif BEI)',
    difficulty: 'PEMULA',
    initialCapitalIdr: 100_000_000,
    accentHex: '#0284c7',
    defaultParams: {
      herdingSensitivityPct: 55,
      marketLeverageRatio: 1.4,
      contrarianRebalanceBandPct: 25,
    },
    relatedTheoryIds: [
      'theory-0001', // Margin of Safety
      'theory-0011', // Mr. Market
      'theory-0481', // Confirmation Bias
      'theory-0421', // Anchoring
      'theory-0491', // Psikologi Uang
    ],
    periods: [
      { periodIndex: 1, label: 'P01', phase: 'displacement', basePrice: 2000, fairValue: 2050, baseHerdingIndex: 20, baseLeverageHeat: 12, narrativeHeadline: 'Ekspansi gerai konsumer berjalan solid dengan margin laba stabil.' },
      { periodIndex: 2, label: 'P02', phase: 'displacement', basePrice: 2180, fairValue: 2120, baseHerdingIndex: 28, baseLeverageHeat: 16, narrativeHeadline: 'Kualitas bisnis dipuji konsisten; valuasi masih masuk akal.' },
      { periodIndex: 3, label: 'P03', phase: 'boom', basePrice: 2480, fairValue: 2180, baseHerdingIndex: 44, baseLeverageHeat: 24, narrativeHeadline: 'Dana jangka panjang terus mengalir karena reputasi "saham aman".' },
      { periodIndex: 4, label: 'P04', phase: 'boom', basePrice: 2880, fairValue: 2240, baseHerdingIndex: 58, baseLeverageHeat: 32, narrativeHeadline: 'P/E melebar ke 32×; pembeli berdalih kualitas bisnis membenarkan segalanya.' },
      { periodIndex: 5, label: 'P05', phase: 'boom', basePrice: 3340, fairValue: 2280, baseHerdingIndex: 70, baseLeverageHeat: 42, narrativeHeadline: 'Sentimen "beli dan lupa selamanya" mendorong arus beli berulang.' },
      { periodIndex: 6, label: 'P06', phase: 'euphoria', basePrice: 3880, fairValue: 2320, baseHerdingIndex: 82, baseLeverageHeat: 54, narrativeHeadline: 'P/E menyentuh 46×; kenaikan harga jauh melampaui pertumbuhan laba 9%.' },
      { periodIndex: 7, label: 'P07', phase: 'euphoria', basePrice: 4320, fairValue: 2350, baseHerdingIndex: 89, baseLeverageHeat: 64, narrativeHeadline: 'Analis mengabaikan risiko kenaikan suku bunga diskonto DCF.' },
      { periodIndex: 8, label: 'P08', phase: 'euphoria', basePrice: 4620, fairValue: 2360, baseHerdingIndex: 92, baseLeverageHeat: 70, narrativeHeadline: 'Harga hampir 2× nilai intrinsik meski pertumbuhan melandai.' },
      { periodIndex: 9, label: 'P09', phase: 'profit_taking', basePrice: 4280, fairValue: 2360, baseHerdingIndex: 76, baseLeverageHeat: 66, narrativeHeadline: 'Bank sentral memberi sinyal suku bunga tinggi lebih lama; de-rating dimulai.' },
      { periodIndex: 10, label: 'P10', phase: 'profit_taking', basePrice: 3840, fairValue: 2380, baseHerdingIndex: 64, baseLeverageHeat: 60, narrativeHeadline: 'Laba tumbuh 7%, namun valuasi dikompres turun tiap rilis kuartal.' },
      { periodIndex: 11, label: 'P11', phase: 'profit_taking', basePrice: 3360, fairValue: 2400, baseHerdingIndex: 52, baseLeverageHeat: 55, narrativeHeadline: 'Investor momentum kecewa karena saham terus mencetak puncak lebih rendah.' },
      { periodIndex: 12, label: 'P12', phase: 'panic', basePrice: 2840, fairValue: 2420, baseHerdingIndex: 39, baseLeverageHeat: 62, narrativeHeadline: 'Redemption reksa dana pertumbuhan memaksa penjualan blok besar.' },
      { periodIndex: 13, label: 'P13', phase: 'panic', basePrice: 2320, fairValue: 2440, baseHerdingIndex: 27, baseLeverageHeat: 52, narrativeHeadline: 'Setelah turun -50% dari puncak, sentimen berbalik meragukan daya saing.' },
      { periodIndex: 14, label: 'P14', phase: 'panic', basePrice: 1960, fairValue: 2460, baseHerdingIndex: 18, baseLeverageHeat: 35, narrativeHeadline: 'Harga terbuang -20% di bawah nilai wajar meski arus kas bebas tetap kuat.' },
      { periodIndex: 15, label: 'P15', phase: 'panic', basePrice: 1840, fairValue: 2480, baseHerdingIndex: 15, baseLeverageHeat: 24, narrativeHeadline: 'Mayoritas ritel lelah menunggu dan menyerah di dekat titik terendah.' },
      { periodIndex: 16, label: 'P16', phase: 'displacement', basePrice: 2080, fairValue: 2510, baseHerdingIndex: 24, baseLeverageHeat: 18, narrativeHeadline: 'Pembeli nilai dan dividen mulai masuk kembali ke bisnis berkualitas.' },
      { periodIndex: 17, label: 'P17', phase: 'displacement', basePrice: 2340, fairValue: 2540, baseHerdingIndex: 31, baseLeverageHeat: 15, narrativeHeadline: 'Pemulihan mantap didorong pertumbuhan laba riil dan yield dividen.' },
      { periodIndex: 18, label: 'P18', phase: 'displacement', basePrice: 2520, fairValue: 2560, baseHerdingIndex: 35, baseLeverageHeat: 15, narrativeHeadline: 'Kembali ke ekuilibrium wajar.' },
    ],
    checkpoints: [
      {
        id: 'cons-cp-1',
        periodIndex: 4,
        phase: 'boom',
        title: 'Valuasi Mulai Melampaui Fundamental (P04)',
        prompt:
          'Bisnis konsumer ini sangat bagus, tetapi P/E naik ke 32× (+29% di atas nilai wajar) dan sebagian mulai memakai narasi "saham bagus tidak pernah terlalu mahal".',
        crowdMood: 'Keyakinan tinggi pada merek · Momentum stabil.',
        linkedTheoryId: 'theory-0001',
        options: [
          {
            id: 'cons-cp1-a',
            code: 'A',
            label: 'Tahan 60% posisi inti tanpa menambah beli di valuasi premium',
            actionStyle: 'balanced',
            targetExposurePct: 60,
            outcome: 'optimal',
            biasTag: 'Disiplin Margin of Safety',
            debrief:
              'Membedakan antara perusahaan hebat dan harga beli yang terlalu mahal mencegah over-eksposur.',
            psychologicalMechanism: 'Margin of Safety menjaga batas harga masuk tetap rasional.',
            resiliencePoints: 25,
            theoryId: 'theory-0001',
          },
          {
            id: 'cons-cp1-b',
            code: 'B',
            label: 'Tambah hingga 90% karena merek pasti terus menang jangka panjang',
            actionStyle: 'herd',
            targetExposurePct: 90,
            outcome: 'risky',
            biasTag: 'Halo Effect Perusahaan Bagus',
            debrief:
              'Mengira kualitas bisnis kebal terhadap de-rating valuasi saat suku bunga naik.',
            psychologicalMechanism: 'Confirmation Bias mengabaikan sensitivitas multiple DCF.',
            resiliencePoints: 10,
            theoryId: 'theory-0481',
          },
          {
            id: 'cons-cp1-c',
            code: 'C',
            label: 'Kurangi ke 35% dan rotasi ke kas menunggu harga lebih wajar',
            actionStyle: 'contrarian',
            targetExposurePct: 35,
            outcome: 'prudent',
            biasTag: 'Kehati-hatian Valuasi',
            debrief:
              'Terhindar dari risiko de-rating meskipun mengorbankan lanjutan reli euforia.',
            psychologicalMechanism: 'Ketat mengikuti pita nilai intrinsik.',
            resiliencePoints: 18,
            theoryId: 'theory-0011',
          },
          {
            id: 'cons-cp1-d',
            code: 'D',
            label: 'Jual habis 0% karena P/E di atas 25× otomatis penipuan',
            actionStyle: 'panic_exit',
            targetExposurePct: 0,
            outcome: 'trap',
            biasTag: 'Heuristik Terlalu Kaku',
            debrief:
              'Melepas 100% aset berkualitas di awal Boom menghilangkan compounding wajar dari laba.',
            psychologicalMechanism: 'Jalan pintas kaku mengabaikan pertumbuhan arus kas riil.',
            resiliencePoints: 6,
            theoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'cons-cp-2',
        periodIndex: 8,
        phase: 'euphoria',
        title: 'Puncak P/E 46× (P08)',
        prompt:
          'Harga hampir 2× nilai intrinsik (Rp4.620 vs Rp2.360) sementara pertumbuhan laba hanya 9%/tahun dan sinyal pengetatan suku bunga mulai muncul.',
        crowdMood: 'Herding 92/100 · Narasi "hold forever no matter what".',
        linkedTheoryId: 'theory-0011',
        options: [
          {
            id: 'cons-cp2-a',
            code: 'A',
            label: 'Kontrarian: pangkas ke 20% ekuitas untuk lindungi hasil akumulasi',
            actionStyle: 'contrarian',
            targetExposurePct: 20,
            outcome: 'optimal',
            biasTag: 'Disiplin Harga vs Kualitas',
            debrief:
              'Even a great business becomes a poor investment if bought or held blindly at 2× fair value.',
            psychologicalMechanism: 'Konsep Mr. Market membantu merealisasikan premi euforia.',
            resiliencePoints: 25,
            theoryId: 'theory-0011',
          },
          {
            id: 'cons-cp2-b',
            code: 'B',
            label: 'Rebalance setengahnya ke 45% untuk antisipasi kompresi P/E',
            actionStyle: 'balanced',
            targetExposurePct: 45,
            outcome: 'prudent',
            biasTag: 'Kompromi Terkendali',
            debrief:
              'Mengurangi dampak de-rating namun tetap menjaga sebagian posisi inti.',
            psychologicalMechanism: 'Pengelolaan bobot portofolio rasional.',
            resiliencePoints: 18,
            theoryId: 'theory-0001',
          },
          {
            id: 'cons-cp2-c',
            code: 'C',
            label: 'Tahan 100% penuh karena yakin harga akan tumbuh ke langit',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Jebakan Nifty-Fifty',
            debrief:
              'Meski bisnis bertahan hidup, de-rating P/E dari 46× ke 18× membuat saham turun -60% dalam beberapa tahun.',
            psychologicalMechanism: 'Overconfidence & Herding pada narasi "kualitas abadi".',
            resiliencePoints: 3,
            theoryId: 'theory-0461',
          },
          {
            id: 'cons-cp2-d',
            code: 'D',
            label: 'Hold 80% tanpa rencana keluar karena malas menghitung ulang DCF',
            actionStyle: 'herd',
            targetExposurePct: 80,
            outcome: 'risky',
            biasTag: 'Inersia & Anchoring',
            debrief:
              'Enggan memperbarui asumsi suku bunga diskonto menggerus imbal hasil secara perlahan.',
            psychologicalMechanism: 'Status quo bias membuat eksposur terlalu berat di puncak.',
            resiliencePoints: 8,
            theoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'cons-cp-3',
        periodIndex: 11,
        phase: 'profit_taking',
        title: 'Kompresi Valuasi Berlanjut (P11)',
        prompt:
          'Harga telah turun -27% ke Rp3.360, namun sebenarnya masih +40% di atas nilai wajar Rp2.400. Media mulai menyebut ini "koreksi sehat".',
        crowdMood: 'Ritel bertahan dengan alasan "fundamentalnya kan masih untung".',
        linkedTheoryId: 'theory-0481',
        options: [
          {
            id: 'cons-cp3-a',
            code: 'A',
            label: 'Tetap sabar dengan kas tinggi (20% ekuitas) hingga diskon di bawah nilai wajar',
            actionStyle: 'contrarian',
            targetExposurePct: 20,
            outcome: 'optimal',
            biasTag: 'Kesabaran Valuasi',
            debrief:
              'Koreksi -27% dari gelembung masih menyisakan jarak +40% sebelum menyentuh nilai wajar Rp2.400.',
            psychologicalMechanism: 'Menolak beli hanya karena harga lebih rendah dari puncak.',
            resiliencePoints: 25,
            theoryId: 'theory-0001',
          },
          {
            id: 'cons-cp3-b',
            code: 'B',
            label: 'Jaga eksposur rendah 30% dan sisihkan kas di SBN berimbal hasil',
            actionStyle: 'balanced',
            targetExposurePct: 30,
            outcome: 'prudent',
            biasTag: 'Sabar Menunggu Margin of Safety',
            debrief:
              'Kas berimbal hasil memberi daya tahan sambil menunggu kompresi multiple selesai.',
            psychologicalMechanism: 'Kombinasi disiplin kas dan evaluasi objektif.',
            resiliencePoints: 19,
            theoryId: 'theory-0491',
          },
          {
            id: 'cons-cp3-c',
            code: 'C',
            label: 'Belanja agresif 85% karena merasa sudah diskon besar dari Rp4.620',
            actionStyle: 'herd',
            targetExposurePct: 85,
            outcome: 'trap',
            biasTag: 'Anchoring Puncak Lama',
            debrief:
              'Masuk agresif di +40% di atas nilai wajar membuat portofolio masih menanggung kejatuhan lanjutan ke Rp1.840.',
            psychologicalMechanism: 'Anchoring mengaburkan perbandingan terhadap nilai wajar.',
            resiliencePoints: 4,
            theoryId: 'theory-0421',
          },
          {
            id: 'cons-cp3-d',
            code: 'D',
            label: 'Tahan 75% sambil mengabaikan proyeksi suku bunga ketat',
            actionStyle: 'herd',
            targetExposurePct: 75,
            outcome: 'risky',
            biasTag: 'Confirmation Bias',
            debrief:
              'Menghindari kerugian di atas kertas sambil berharap sentimen membalik sendiri.',
            psychologicalMechanism: 'Selective exposure terhadap berita positif merek.',
            resiliencePoints: 8,
            theoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'cons-cp-4',
        periodIndex: 15,
        phase: 'panic',
        title: 'Kapitulasi Lelah & Diskon -26% (P15)',
        prompt:
          'Setelah turun berlarut ke Rp1.840 (-26% di bawah nilai wajar Rp2.480), sentimen berbalik menjadi apatis total padahal kas operasional tetap kuat.',
        crowdMood: 'Kejenuhan & kapitulasi pelan · Herding 15/100.',
        linkedTheoryId: 'theory-0491',
        options: [
          {
            id: 'cons-cp4-a',
            code: 'A',
            label: 'Kontrarian: tambah eksposur ke 85% saat diskon kualitas tersedia',
            actionStyle: 'contrarian',
            targetExposurePct: 85,
            outcome: 'optimal',
            biasTag: 'Beli Kualitas di Saat Sepi',
            debrief:
              'Membeli bisnis konsumer tangguh pada diskon 26% di bawah nilai intrinsik memberi landasan compounding tinggi.',
            psychologicalMechanism: 'Psikologi kontrarian memanfaatkan kejenuhan pasar.',
            resiliencePoints: 25,
            theoryId: 'theory-0001',
          },
          {
            id: 'cons-cp4-b',
            code: 'B',
            label: 'Akumulasi bertahap ke 60% agar tetap nyaman secara psikologis',
            actionStyle: 'balanced',
            targetExposurePct: 60,
            outcome: 'prudent',
            biasTag: 'Entry Terencana',
            debrief:
              'Memanfaatkan diskon nilai sambil tetap menjaga ruang napas psikologis.',
            psychologicalMechanism: 'Keseimbangan antara peluang nilai dan toleransi gejolak.',
            resiliencePoints: 20,
            theoryId: 'theory-0491',
          },
          {
            id: 'cons-cp4-c',
            code: 'C',
            label: 'Jual habis ke 10% karena bosan dan kecewa dengan saham ini',
            actionStyle: 'panic_exit',
            targetExposurePct: 10,
            outcome: 'trap',
            biasTag: 'Menyerah Tepat Sebelum Pemulihan',
            debrief:
              'Menjual karena kelelahan emosional di harga murah menyerahkan seluruh pemulihan kepada pembeli kontrarian.',
            psychologicalMechanism: 'Myopic Loss Aversion & kelelahan perilaku.',
            resiliencePoints: 3,
            theoryId: 'theory-0471',
          },
          {
            id: 'cons-cp4-d',
            code: 'D',
            label: 'Biarkan di 20% tanpa menambah posisi meski valuasi murah',
            actionStyle: 'panic_exit',
            targetExposurePct: 20,
            outcome: 'risky',
            biasTag: 'Keraguan Berlebih',
            debrief:
              'Menghindari kerugian lebih lanjut tapi menyia-nyiakan cadangan kas yang sudah disiapkan.',
            psychologicalMechanism: 'Trauma penurunan panjang menumpulkan keberanian bertindak.',
            resiliencePoints: 10,
            theoryId: 'theory-0401',
          },
        ],
      },
    ],
  },
  {
    id: 'bubble-banking-liquidity-panic',
    title: 'Kejutan Panik Likuiditas & Peluang Rebound Kontrarian',
    shortTitle: 'Panik Likuiditas & Rebound',
    subtitle:
      'Rumors pengetatan likuiditas memicu jual paksa emiten perbankan solid hingga terbuang -42% di bawah nilai wajar sebelum pulih cepat.',
    sectorContext: 'Sektor Perbankan Besar & Keuangan (Ilustratif BEI)',
    difficulty: 'MENENGAH',
    initialCapitalIdr: 100_000_000,
    accentHex: '#059669',
    defaultParams: {
      herdingSensitivityPct: 70,
      marketLeverageRatio: 1.9,
      contrarianRebalanceBandPct: 20,
    },
    relatedTheoryIds: [
      'theory-0011', // Konsep Mr. Market
      'theory-0531', // Inversi Kurva Yield
      'theory-0461', // Herding
      'theory-0311', // Mean Reversion
      'theory-0471', // Myopic Loss Aversion
    ],
    periods: [
      { periodIndex: 1, label: 'P01', phase: 'displacement', basePrice: 4200, fairValue: 4150, baseHerdingIndex: 25, baseLeverageHeat: 20, narrativeHeadline: 'Pertumbuhan kredit sehat dan rasio CAR perbankan kuat di atas 22%.' },
      { periodIndex: 2, label: 'P02', phase: 'boom', basePrice: 4650, fairValue: 4220, baseHerdingIndex: 48, baseLeverageHeat: 32, narrativeHeadline: 'Dana institusi global menambah porsi bank besar secara merata.' },
      { periodIndex: 3, label: 'P03', phase: 'boom', basePrice: 5180, fairValue: 4280, baseHerdingIndex: 66, baseLeverageHeat: 45, narrativeHeadline: 'Reli stabil membuat indeks sektor mencetak rekor tertinggi baru.' },
      { periodIndex: 4, label: 'P04', phase: 'euphoria', basePrice: 5840, fairValue: 4320, baseHerdingIndex: 82, baseLeverageHeat: 64, narrativeHeadline: 'Investor ritel menganggap saham bank kebal koreksi dan menambah leverage.' },
      { periodIndex: 5, label: 'P05', phase: 'euphoria', basePrice: 6320, fairValue: 4350, baseHerdingIndex: 91, baseLeverageHeat: 76, narrativeHeadline: 'Valuasi PBV melonjak jauh di atas pita rata-rata 10 tahun.' },
      { periodIndex: 6, label: 'P06', phase: 'profit_taking', basePrice: 5760, fairValue: 4350, baseHerdingIndex: 74, baseLeverageHeat: 72, narrativeHeadline: 'Kabar tekanan bank regional luar negeri memicu aksi ambil untung awal.' },
      { periodIndex: 7, label: 'P07', phase: 'profit_taking', basePrice: 5120, fairValue: 4360, baseHerdingIndex: 60, baseLeverageHeat: 68, narrativeHeadline: 'Arus asing keluar bertahap meski kualitas kredit domestik tetap stabil.' },
      { periodIndex: 8, label: 'P08', phase: 'panic', basePrice: 4160, fairValue: 4360, baseHerdingIndex: 42, baseLeverageHeat: 84, narrativeHeadline: 'Rumor kepanikan likuiditas menyebar di media sosial tanpa verifikasi neraca.' },
      { periodIndex: 9, label: 'P09', phase: 'panic', basePrice: 3280, fairValue: 4380, baseHerdingIndex: 24, baseLeverageHeat: 90, narrativeHeadline: 'Minsky Moment: penjualan panik & margin call mendorong harga di bawah PBV wajar.' },
      { periodIndex: 10, label: 'P10', phase: 'panic', basePrice: 2680, fairValue: 4400, baseHerdingIndex: 14, baseLeverageHeat: 74, narrativeHeadline: 'Harga jatuh -39% di bawah nilai wajar padahal rasio likuiditas bank aman.' },
      { periodIndex: 11, label: 'P11', phase: 'panic', basePrice: 2540, fairValue: 4420, baseHerdingIndex: 11, baseLeverageHeat: 52, narrativeHeadline: 'Kapitulasi puncak: pengikut arus menjual habis demi "mengamankan tidur".' },
      { periodIndex: 12, label: 'P12', phase: 'displacement', basePrice: 2980, fairValue: 4450, baseHerdingIndex: 22, baseLeverageHeat: 34, narrativeHeadline: 'Laporan resmi menunjukkan dana pihak ketiga dan CAR tetap kokoh.' },
      { periodIndex: 13, label: 'P13', phase: 'displacement', basePrice: 3480, fairValue: 4480, baseHerdingIndex: 31, baseLeverageHeat: 26, narrativeHeadline: 'Pemulihan V-shape awal dipimpin dana jangka panjang dan kontrarian.' },
      { periodIndex: 14, label: 'P14', phase: 'boom', basePrice: 3960, fairValue: 4520, baseHerdingIndex: 43, baseLeverageHeat: 24, narrativeHeadline: 'Spread kredit kembali normal dan minat beli perlahan pulih.' },
      { periodIndex: 15, label: 'P15', phase: 'boom', basePrice: 4360, fairValue: 4560, baseHerdingIndex: 52, baseLeverageHeat: 24, narrativeHeadline: 'Harga kembali menyentuh nilai intrinsik dengan investor lebih tenang.' },
      { periodIndex: 16, label: 'P16', phase: 'boom', basePrice: 4620, fairValue: 4600, baseHerdingIndex: 56, baseLeverageHeat: 25, narrativeHeadline: 'Konsolidasi sehat di area keseimbangan.' },
      { periodIndex: 17, label: 'P17', phase: 'boom', basePrice: 4780, fairValue: 4640, baseHerdingIndex: 58, baseLeverageHeat: 26, narrativeHeadline: 'Laba per saham kembali bertumbuh sesuai tren historis.' },
      { periodIndex: 18, label: 'P18', phase: 'boom', basePrice: 4920, fairValue: 4680, baseHerdingIndex: 60, baseLeverageHeat: 27, narrativeHeadline: 'Siklus penuh memvalidasi ketahanan kontrarian atas kepanikan sesaat.' },
    ],
    checkpoints: [
      {
        id: 'bank-cp-1',
        periodIndex: 5,
        phase: 'euphoria',
        title: 'Ekstensi PBV di Puncak Euforia (P05)',
        prompt:
          'Harga Rp6.320 diperdagangkan +45% di atas nilai wajar Rp4.350 dengan leverage panas 76/100. Kubu Ikut Arus berteriak pasar akan terus mencetak rekor.',
        crowdMood: 'Optimisme tinggi · Herding 91/100.',
        linkedTheoryId: 'theory-0011',
        options: [
          {
            id: 'bank-cp1-a',
            code: 'A',
            label: 'Kontrarian: pangkas ke 20% & simpan 80% kas saat PBV jauh di atas rata-rata',
            actionStyle: 'contrarian',
            targetExposurePct: 20,
            outcome: 'optimal',
            biasTag: 'Disiplin Pita Valuasi',
            debrief:
              'Mengambil untung saat PBV melampaui pita historis menyiapkan amunisi besar jika rumor atau guncangan datang.',
            psychologicalMechanism: 'Menghormati rata-rata jangka panjang (Mean Reversion).',
            resiliencePoints: 25,
            theoryId: 'theory-0311',
          },
          {
            id: 'bank-cp1-b',
            code: 'B',
            label: 'Turunkan moderat ke 45% untuk mengurangi risiko koreksi',
            actionStyle: 'balanced',
            targetExposurePct: 45,
            outcome: 'prudent',
            biasTag: 'Pengendalian Eksposur',
            debrief:
              'Langkah hati-hati mengurangi beban sebelum kabar tekanan global masuk.',
            psychologicalMechanism: 'Menurunkan risiko ekor tanpa keluar total.',
            resiliencePoints: 18,
            theoryId: 'theory-0001',
          },
          {
            id: 'bank-cp1-c',
            code: 'C',
            label: 'Masuk penuh 100% mengejar reli karena bank pasti aman',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Overconfidence & Leverage Bias',
            debrief:
              'Sekalipun bank sehat, valuasi mahal membuat penurunan sentimen tetap menghantam harga -60%.',
            psychologicalMechanism: 'Herding membuat investor lupa membedakan risiko kredit dan risiko harga.',
            resiliencePoints: 3,
            theoryId: 'theory-0461',
          },
          {
            id: 'bank-cp1-d',
            code: 'D',
            label: 'Tahan 80% tanpa rencana rebalancing',
            actionStyle: 'herd',
            targetExposurePct: 80,
            outcome: 'risky',
            biasTag: 'Inersia Portofolio',
            debrief:
              'Membiarkan bobot membesar di harga mahal membuat portofolio rentan terhadap panik likuiditas.',
            psychologicalMechanism: 'Keengganan merealisasikan untung bertahap.',
            resiliencePoints: 8,
            theoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'bank-cp-2',
        periodIndex: 7,
        phase: 'profit_taking',
        title: 'Rumor Tekanan Global Mulai Masuk (P07)',
        prompt:
          'Harga terkoreksi ke Rp5.120 (-19% dari puncak, masih +17% di atas nilai wajar Rp4.360). Arus keluar dana asing mulai membesar.',
        crowdMood: 'Kecemasan mulai menyebar · Banyak spekulan bingung.',
        linkedTheoryId: 'theory-0531',
        options: [
          {
            id: 'bank-cp2-a',
            code: 'A',
            label: 'Pertahankan 20% & pastikan bebas margin menunggu kejelasan neraca',
            actionStyle: 'contrarian',
            targetExposurePct: 20,
            outcome: 'optimal',
            biasTag: 'Kesiapan Likuiditas Pribadi',
            debrief:
              'Belum ada diskon Margin of Safety di harga Rp5.120; mempertahankan kas menjaga fleksibilitas penuh.',
            psychologicalMechanism: 'Disiplin menunggu harga jatuh di bawah nilai wajar.',
            resiliencePoints: 25,
            theoryId: 'theory-0001',
          },
          {
            id: 'bank-cp2-b',
            code: 'B',
            label: 'Jaga 30% ekuitas sebagai porsi dasar tanpa menambah',
            actionStyle: 'balanced',
            targetExposurePct: 30,
            outcome: 'prudent',
            biasTag: 'Defensif Terukur',
            debrief:
              'Melindungi mayoritas ekuitas dari gelombang panik berikutnya.',
            psychologicalMechanism: 'Manajemen risiko terhadap penularan sentimen global.',
            resiliencePoints: 19,
            theoryId: 'theory-0531',
          },
          {
            id: 'bank-cp2-c',
            code: 'C',
            label: 'Borrow & buy 90% karena menganggap penurunan 19% sudah selesai',
            actionStyle: 'herd',
            targetExposurePct: 90,
            outcome: 'trap',
            biasTag: 'Catching Falling Knife Prematur',
            debrief:
              'Membeli penuh ketika rumor belum tervalidasi dan harga masih di atas nilai wajar berujung drawdown berat.',
            psychologicalMechanism: 'Anchoring pada puncak Rp6.320.',
            resiliencePoints: 4,
            theoryId: 'theory-0421',
          },
          {
            id: 'bank-cp2-d',
            code: 'D',
            label: 'Hold 75% menunggu balik modal ke Rp6.000',
            actionStyle: 'herd',
            targetExposurePct: 75,
            outcome: 'risky',
            biasTag: 'Break-Even Anchoring',
            debrief:
              'Bertahan penuh ketika kepanikan makro baru memanas menguras kekuatan psikologis.',
            psychologicalMechanism: 'Loss Aversion menghambat pengurangan risiko dini.',
            resiliencePoints: 7,
            theoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'bank-cp-3',
        periodIndex: 11,
        phase: 'panic',
        title: 'Kapitulasi Total di Diskon -42% (P11)',
        prompt:
          'Rumor medsos menyebabkan jual paksa hingga harga Rp2.540 (-42,5% di bawah nilai wajar Rp4.420), padahal data OJK/BI menunjukkan CAR > 22% & likuiditas aman.',
        crowdMood: 'Panik ekstrem · Herding 11/100 · Semua takut menyentuh bank.',
        linkedTheoryId: 'theory-0011',
        options: [
          {
            id: 'bank-cp3-a',
            code: 'A',
            label: 'Kontrarian penuh: kerahkan 90% kas membeli bank solid di diskon -42%',
            actionStyle: 'contrarian',
            targetExposurePct: 90,
            outcome: 'optimal',
            biasTag: 'Keberanian Berbasis Data Neraca',
            debrief:
              'Saat Mr. Market panik membanting aset kuat 42% di bawah nilai intrinsik akibat rumor, pembeli kontrarian mengunci peluang langka.',
            psychologicalMechanism: 'Konsep Mr. Market + verifikasi data melampaui ketakutan kerumunan.',
            resiliencePoints: 25,
            theoryId: 'theory-0011',
          },
          {
            id: 'bank-cp3-b',
            code: 'B',
            label: 'Beli bertahap 65% & sisakan 35% kas berjaga jika volatilitas berlanjut',
            actionStyle: 'balanced',
            targetExposurePct: 65,
            outcome: 'prudent',
            biasTag: 'Eksekusi Tenang',
            debrief:
              'Menangkap sebagian besar rebound tanpa mengorbankan kenyamanan tidur.',
            psychologicalMechanism: 'Ruang kesalahan menjaga emosi stabil saat volatilitas tinggi.',
            resiliencePoints: 20,
            theoryId: 'theory-0491',
          },
          {
            id: 'bank-cp3-c',
            code: 'C',
            label: 'Jual habis ke 0% karena semua grup chat mengatakan krisis 1998 terulang',
            actionStyle: 'panic_exit',
            targetExposurePct: 0,
            outcome: 'trap',
            biasTag: 'Kapitulasi & Herding Ketakutan',
            debrief:
              'Terseret panik sosial tanpa mengecek rasio CAR/likuiditas membuat Anda keluar tepat di titik terendah siklus.',
            psychologicalMechanism: 'Availability Heuristic & Information Cascade dalam fase panik.',
            resiliencePoints: 2,
            theoryId: 'theory-0461',
          },
          {
            id: 'bank-cp3-d',
            code: 'D',
            label: 'Tahan 15% kas penuh menunggu harga naik balik ke Rp4.500 dulu',
            actionStyle: 'panic_exit',
            targetExposurePct: 15,
            outcome: 'risky',
            biasTag: 'Paralisis Ketakutan',
            debrief:
              'Menunggu kepastian sempurna berarti melewatkan kenaikan hampir +80% dari dasar Rp2.540 ke Rp4.500.',
            psychologicalMechanism: 'Myopic Loss Aversion melumpuhkan eksekusi saat diskon.',
            resiliencePoints: 9,
            theoryId: 'theory-0471',
          },
        ],
      },
      {
        id: 'bank-cp-4',
        periodIndex: 15,
        phase: 'boom',
        title: 'Normalisasi Nilai Wajar (P15)',
        prompt:
          'Harga telah pulih +72% dari titik panik kembali ke nilai wajar Rp4.360. Kubu Ikut Arus mulai baru berani masuk lagi setelah kehilangan bagian tercuram.',
        crowdMood: 'Kepercayaan pulih · Transisi menuju stabilitas normal.',
        linkedTheoryId: 'theory-0491',
        options: [
          {
            id: 'bank-cp4-a',
            code: 'A',
            label: 'Rebalance kembali ke bobot inti sehat 60% untuk compounding tenang',
            actionStyle: 'balanced',
            targetExposurePct: 60,
            outcome: 'optimal',
            biasTag: 'Disiplin Rebalancing Pasca-Rebound',
            debrief:
              'Setelah diskon -42% terbayar penuh menuju nilai wajar, mengembalikan bobot inti mengunci kemenangan kontrarian dengan rapi.',
            psychologicalMechanism: 'Psikologi Uang & disiplin menjaga keseimbangan aset jangka panjang.',
            resiliencePoints: 25,
            theoryId: 'theory-0491',
          },
          {
            id: 'bank-cp4-b',
            code: 'B',
            label: 'Pertahankan 75% ekuitas karena tren pemulihan masih berlanjut',
            actionStyle: 'contrarian',
            targetExposurePct: 75,
            outcome: 'prudent',
            biasTag: 'Biarkan Pemenang Tumbuh Wajar',
            debrief:
              'Masih wajar selama valuasi baru menyentuh garis tengah dan tidak ada tanda euforia berlebihan.',
            psychologicalMechanism: 'Menghindari Disposition Effect menjual pemenang terlalu cepat.',
            resiliencePoints: 20,
            theoryId: 'theory-0411',
          },
          {
            id: 'bank-cp4-c',
            code: 'C',
            label: 'Gunakan margin 100% mengejar ketertinggalan dari reli pemulihan',
            actionStyle: 'herd',
            targetExposurePct: 100,
            outcome: 'trap',
            biasTag: 'Revenge / FOMO Re-Entry',
            debrief:
              'Memakai leverage setelah harga sudah naik +72% dari dasar justru mengulang kesalahan fase euforia sebelumnya.',
            psychologicalMechanism: 'FOMO memicu pengambilan risiko agresif pada saat yang keliru.',
            resiliencePoints: 4,
            theoryId: 'theory-0441',
          },
          {
            id: 'bank-cp4-d',
            code: 'D',
            label: 'Jual seluruhnya ke 0% sekadar lega balik modal',
            actionStyle: 'panic_exit',
            targetExposurePct: 0,
            outcome: 'risky',
            biasTag: 'Disposition Effect',
            debrief:
              'Keluar 100% dari aset sehat tepat ketika sentimen baru mulai stabil memutus efek compounding.',
            psychologicalMechanism: 'Mental Relief menjual segera setelah pulih dari trauma.',
            resiliencePoints: 10,
            theoryId: 'theory-0411',
          },
        ],
      },
    ],
  },
];

export function getBubbleScenarioById(id: string): BubbleCycleScenario {
  return BUBBLE_CYCLE_SCENARIOS.find((s) => s.id === id) ?? BUBBLE_CYCLE_SCENARIOS[0];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Compute simulated price, herding, margin pressure, and side-by-side equity curves
 * for Contrarian vs Herd/Momentum vs Player strategies.
 */
export function computeBubbleDuelRunSummary(
  scenario: BubbleCycleScenario,
  params: BubbleSandboxParams,
  decisionsByCheckpointId: Record<string, string>
): BubbleDuelRunSummary {
  const herdingScale = clamp(params.herdingSensitivityPct, 30, 100) / 65;
  const leverageScale = clamp(params.marketLeverageRatio, 1.0, 3.0) / 1.8;
  const rebalanceBandRatio = clamp(params.contrarianRebalanceBandPct, 15, 60) / 100;

  const cashRatePerPeriod = 0.0022; // ~0.22% per period (~4.5% annualized risk-free buffer)
  const initialCap = scenario.initialCapitalIdr;

  let contrarianEquity = initialCap;
  let momentumEquity = initialCap;
  let playerEquity = initialCap;

  let contrarianPeak = initialCap;
  let contrarianPeakIdx = 1;
  let contrarianMaxDd = 0;

  let momentumPeak = initialCap;
  let momentumPeakIdx = 1;
  let momentumMaxDd = 0;

  let playerPeak = initialCap;
  let playerPeakIdx = 1;
  let playerMaxDd = 0;

  let contrarianExp = 0.6;
  let momentumExp = 0.35;
  let playerExp = 0.5;

  const checkpointByPeriod = new Map<number, BubblePhaseCheckpoint>();
  for (const cp of scenario.checkpoints) {
    checkpointByPeriod.set(cp.periodIndex, cp);
  }

  let contrarianExpSum = 0;
  let momentumExpSum = 0;
  let playerExpSum = 0;

  let contrarianEuphoriaSum = 0;
  let momentumEuphoriaSum = 0;
  let playerEuphoriaSum = 0;
  let euphoriaCount = 0;

  let contrarianPanicCashSum = 0;
  let momentumPanicCashSum = 0;
  let playerPanicCashSum = 0;
  let panicCount = 0;

  let prevPrice = scenario.periods[0].basePrice;
  const simulatedPeriods: SimulatedBubblePoint[] = [];

  for (let i = 0; i < scenario.periods.length; i++) {
    const p = scenario.periods[i];
    const baseDeviation = p.basePrice - p.fairValue;

    // Amplify bubble overshoot & panic undershoot with herding & leverage settings
    let dynamicPrice = p.fairValue + baseDeviation;
    if (p.phase === 'boom' || p.phase === 'euphoria') {
      const bubbleAmplifier = 1 + (herdingScale - 1) * 0.58 + (leverageScale - 1) * 0.25;
      dynamicPrice = p.fairValue + Math.max(0, baseDeviation) * bubbleAmplifier + Math.min(0, baseDeviation);
    } else if (p.phase === 'profit_taking') {
      const overhangAmplifier = 1 + (herdingScale - 1) * 0.3 - (leverageScale - 1) * 0.22;
      dynamicPrice = p.fairValue + baseDeviation * Math.max(0.55, overhangAmplifier);
    } else if (p.phase === 'panic') {
      // Minsky forced liquidation deepens panic drops when leverage is elevated
      const panicDepthScale = 1 + (leverageScale - 1) * 0.42 + (herdingScale - 1) * 0.25;
      if (baseDeviation < 0) {
        dynamicPrice = p.fairValue + baseDeviation * panicDepthScale;
      } else {
        dynamicPrice = p.fairValue + baseDeviation / Math.max(0.85, panicDepthScale);
      }
    }

    const price = Math.max(Math.round(p.fairValue * 0.35), Math.round(dynamicPrice));
    const valuationGapPct = ((price - p.fairValue) / p.fairValue) * 100;
    const herdingIndex = Math.round(clamp(p.baseHerdingIndex * (0.7 + 0.3 * herdingScale), 5, 100));
    const marginCallPressure = Math.round(
      clamp(p.baseLeverageHeat * (0.65 + 0.35 * leverageScale), 5, 100)
    );

    const periodAssetReturn = i === 0 ? 0 : (price - prevPrice) / prevPrice;

    // Apply returns from previous period allocations
    if (i > 0) {
      // Contrarian: strictly unleveraged (cash earns positive yield)
      const cRet = contrarianExp * periodAssetReturn + (1 - contrarianExp) * cashRatePerPeriod;
      contrarianEquity = Math.max(initialCap * 0.05, Math.round(contrarianEquity * (1 + cRet)));

      // Herd / Momentum: ramps leverage during euphoria & suffers amplified margin losses on drops
      const effectiveHerdLeverage =
        momentumExp >= 0.85 && (p.phase === 'euphoria' || p.phase === 'profit_taking' || p.phase === 'panic')
          ? 1 + (params.marketLeverageRatio - 1) * 0.48
          : 1;
      const mExposureEffective = momentumExp * effectiveHerdLeverage;
      const mCash = Math.max(0, 1 - momentumExp);
      const marginBorrowCost = mExposureEffective > 1 ? (mExposureEffective - 1) * 0.005 : 0;
      const mRet = mExposureEffective * periodAssetReturn + mCash * cashRatePerPeriod - marginBorrowCost;
      momentumEquity = Math.max(initialCap * 0.04, Math.round(momentumEquity * (1 + mRet)));

      // Player path
      const pRet = playerExp * periodAssetReturn + (1 - playerExp) * cashRatePerPeriod;
      playerEquity = Math.max(initialCap * 0.05, Math.round(playerEquity * (1 + pRet)));
    }

    // Track peaks & max drawdowns
    if (contrarianEquity > contrarianPeak) {
      contrarianPeak = contrarianEquity;
      contrarianPeakIdx = p.periodIndex;
    }
    const cDd = ((contrarianPeak - contrarianEquity) / contrarianPeak) * 100;
    if (cDd > contrarianMaxDd) contrarianMaxDd = cDd;

    if (momentumEquity > momentumPeak) {
      momentumPeak = momentumEquity;
      momentumPeakIdx = p.periodIndex;
    }
    const mDd = ((momentumPeak - momentumEquity) / momentumPeak) * 100;
    if (mDd > momentumMaxDd) momentumMaxDd = mDd;

    if (playerEquity > playerPeak) {
      playerPeak = playerEquity;
      playerPeakIdx = p.periodIndex;
    }
    const pDd = ((playerPeak - playerEquity) / playerPeak) * 100;
    if (pDd > playerMaxDd) playerMaxDd = pDd;

    // Update target allocations for the NEXT period based on strategy rules
    const gapRatio = valuationGapPct / 100;

    // 1. Contrarian Strategy Rule: scales out as price stretches above +band, buys aggressively below -band*0.45
    if (gapRatio >= rebalanceBandRatio * 2.2) {
      contrarianExp = 0.12;
    } else if (gapRatio >= rebalanceBandRatio * 1.2) {
      contrarianExp = 0.25;
    } else if (gapRatio >= rebalanceBandRatio * 0.6) {
      contrarianExp = 0.45;
    } else if (gapRatio <= -rebalanceBandRatio * 0.55) {
      contrarianExp = 0.9;
    } else if (gapRatio <= 0.05 && p.phase === 'displacement') {
      contrarianExp = 0.68;
    } else if (p.phase === 'profit_taking' && gapRatio > 0.2) {
      contrarianExp = 0.18;
    } else {
      contrarianExp = 0.55;
    }

    // 2. Herd / Momentum Strategy Rule: chases strength, stays crowded in euphoria & distribution, panic-sells in capitulation
    if (p.phase === 'displacement') {
      momentumExp = i < 2 ? 0.35 : 0.6;
    } else if (p.phase === 'boom') {
      momentumExp = 0.82;
    } else if (p.phase === 'euphoria') {
      momentumExp = 1.0;
    } else if (p.phase === 'profit_taking') {
      momentumExp = 0.9; // stubborn anchoring / buy-the-dip trap
    } else if (p.phase === 'panic') {
      momentumExp = valuationGapPct < -12 ? 0.12 : 0.48; // forced capitulation near bottom
    }

    // 3. Player Strategy Rule: checkpoint override if selected, otherwise balanced tactical glide
    const cp = checkpointByPeriod.get(p.periodIndex);
    if (cp) {
      const chosenOptId = decisionsByCheckpointId[cp.id];
      const chosenOpt = cp.options.find((o) => o.id === chosenOptId);
      if (chosenOpt) {
        playerExp = chosenOpt.targetExposurePct / 100;
      } else {
        // Default neutral stance if checkpoint not yet answered
        playerExp = p.phase === 'euphoria' ? 0.5 : p.phase === 'panic' ? 0.4 : 0.55;
      }
    }

    const contrarianExpPct = Math.round(contrarianExp * 100);
    const momentumExpPct = Math.round(momentumExp * 100);
    const playerExpPct = Math.round(playerExp * 100);

    contrarianExpSum += contrarianExpPct;
    momentumExpSum += momentumExpPct;
    playerExpSum += playerExpPct;

    if (p.phase === 'euphoria') {
      euphoriaCount += 1;
      contrarianEuphoriaSum += contrarianExpPct;
      momentumEuphoriaSum += momentumExpPct;
      playerEuphoriaSum += playerExpPct;
    }
    if (p.phase === 'panic') {
      panicCount += 1;
      contrarianPanicCashSum += 100 - contrarianExpPct;
      momentumPanicCashSum += 100 - momentumExpPct;
      playerPanicCashSum += 100 - playerExpPct;
    }

    simulatedPeriods.push({
      ...p,
      price,
      valuationGapPct: Math.round(valuationGapPct * 10) / 10,
      herdingIndex,
      marginCallPressure,
      contrarianEquityIdr: contrarianEquity,
      contrarianExposurePct: contrarianExpPct,
      momentumEquityIdr: momentumEquity,
      momentumExposurePct: momentumExpPct,
      playerEquityIdr: playerEquity,
      playerExposurePct: playerExpPct,
    });

    prevPrice = price;
  }

  const n = simulatedPeriods.length;
  const contrarianReturnPct = Math.round(((contrarianEquity - initialCap) / initialCap) * 1000) / 10;
  const momentumReturnPct = Math.round(((momentumEquity - initialCap) / initialCap) * 1000) / 10;
  const playerReturnPct = Math.round(((playerEquity - initialCap) / initialCap) * 1000) / 10;

  // Checkpoint scoring
  let answeredCount = 0;
  let earnedResilience = 0;
  let maxPossibleResilience = 0;
  for (const cp of scenario.checkpoints) {
    maxPossibleResilience += 25;
    const chosenId = decisionsByCheckpointId[cp.id];
    const opt = cp.options.find((o) => o.id === chosenId);
    if (opt) {
      answeredCount += 1;
      earnedResilience += opt.resiliencePoints;
    }
  }

  const resilienceScore =
    answeredCount === 0
      ? 0
      : Math.round((earnedResilience / Math.max(1, maxPossibleResilience)) * 100);

  const duelWinner: 'contrarian' | 'momentum' | 'tie' =
    Math.abs(contrarianEquity - momentumEquity) < 250_000
      ? 'tie'
      : contrarianEquity > momentumEquity
        ? 'contrarian'
        : 'momentum';

  return {
    simulatedPeriods,
    contrarian: {
      finalEquityIdr: contrarianEquity,
      totalReturnPct: contrarianReturnPct,
      peakEquityIdr: contrarianPeak,
      peakPeriodIndex: contrarianPeakIdx,
      maxDrawdownPct: Math.round(contrarianMaxDd * 10) / 10,
      avgExposurePct: Math.round(contrarianExpSum / n),
      euphoriaExposurePct: euphoriaCount > 0 ? Math.round(contrarianEuphoriaSum / euphoriaCount) : 25,
      panicCashBufferPct: panicCount > 0 ? Math.round(contrarianPanicCashSum / panicCount) : 60,
    },
    momentum: {
      finalEquityIdr: momentumEquity,
      totalReturnPct: momentumReturnPct,
      peakEquityIdr: momentumPeak,
      peakPeriodIndex: momentumPeakIdx,
      maxDrawdownPct: Math.round(momentumMaxDd * 10) / 10,
      avgExposurePct: Math.round(momentumExpSum / n),
      euphoriaExposurePct: euphoriaCount > 0 ? Math.round(momentumEuphoriaSum / euphoriaCount) : 95,
      panicCashBufferPct: panicCount > 0 ? Math.round(momentumPanicCashSum / panicCount) : 15,
    },
    player: {
      finalEquityIdr: playerEquity,
      totalReturnPct: playerReturnPct,
      peakEquityIdr: playerPeak,
      peakPeriodIndex: playerPeakIdx,
      maxDrawdownPct: Math.round(playerMaxDd * 10) / 10,
      avgExposurePct: Math.round(playerExpSum / n),
      euphoriaExposurePct: euphoriaCount > 0 ? Math.round(playerEuphoriaSum / euphoriaCount) : 50,
      panicCashBufferPct: panicCount > 0 ? Math.round(playerPanicCashSum / panicCount) : 45,
    },
    duelWinner,
    contrarianEdgeOverHerdPct: Math.round((contrarianReturnPct - momentumReturnPct) * 10) / 10,
    playerEdgeOverHerdPct: Math.round((playerReturnPct - momentumReturnPct) * 10) / 10,
    answeredCount,
    totalCheckpoints: scenario.checkpoints.length,
    resilienceScore,
    isCompleted: answeredCount === scenario.checkpoints.length,
  };
}

export function createDefaultBubbleLabState(): BubbleCycleLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, BubbleScenarioProgress> = {};
  for (const s of BUBBLE_CYCLE_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      playheadIndex: 4,
      decisionsByCheckpointId: {},
      sandboxParams: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: BUBBLE_CYCLE_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadBubbleLabState(): BubbleCycleLabLocalState {
  const fallback = createDefaultBubbleLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(BUBBLE_CYCLE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BubbleCycleLabLocalState>;
    const merged: Record<string, BubbleScenarioProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of BUBBLE_CYCLE_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          merged[s.id] = {
            scenarioId: s.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 1, s.periods.length)
                : fallback.scenarios[s.id].playheadIndex,
            decisionsByCheckpointId:
              entry.decisionsByCheckpointId && typeof entry.decisionsByCheckpointId === 'object'
                ? { ...entry.decisionsByCheckpointId }
                : {},
            sandboxParams: {
              herdingSensitivityPct:
                typeof entry.sandboxParams?.herdingSensitivityPct === 'number'
                  ? clamp(entry.sandboxParams.herdingSensitivityPct, 30, 100)
                  : s.defaultParams.herdingSensitivityPct,
              marketLeverageRatio:
                typeof entry.sandboxParams?.marketLeverageRatio === 'number'
                  ? clamp(entry.sandboxParams.marketLeverageRatio, 1.0, 3.0)
                  : s.defaultParams.marketLeverageRatio,
              contrarianRebalanceBandPct:
                typeof entry.sandboxParams?.contrarianRebalanceBandPct === 'number'
                  ? clamp(entry.sandboxParams.contrarianRebalanceBandPct, 15, 60)
                  : s.defaultParams.contrarianRebalanceBandPct,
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
      typeof parsed.activeScenarioId === 'string' && merged[parsed.activeScenarioId]
        ? parsed.activeScenarioId
        : fallback.activeScenarioId;
    return {
      activeScenarioId: activeId,
      scenarios: merged,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveBubbleLabState(state: BubbleCycleLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(BUBBLE_CYCLE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function updateBubblePlayhead(
  state: BubbleCycleLabLocalState,
  scenarioId: string,
  playheadIndex: number
): BubbleCycleLabLocalState {
  const scenario = getBubbleScenarioById(scenarioId);
  const existing = state.scenarios[scenario.id] ?? createDefaultBubbleLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: BubbleCycleLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        ...existing,
        playheadIndex: clamp(Math.round(playheadIndex), 1, scenario.periods.length),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveBubbleLabState(next);
  return next;
}

export function recordBubbleDecision(
  state: BubbleCycleLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): BubbleCycleLabLocalState {
  const scenario = getBubbleScenarioById(scenarioId);
  const existing = state.scenarios[scenario.id] ?? createDefaultBubbleLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: BubbleCycleLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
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
  saveBubbleLabState(next);
  return next;
}

export function updateBubbleSandboxParams(
  state: BubbleCycleLabLocalState,
  scenarioId: string,
  patch: Partial<BubbleSandboxParams>
): BubbleCycleLabLocalState {
  const scenario = getBubbleScenarioById(scenarioId);
  const existing = state.scenarios[scenario.id] ?? createDefaultBubbleLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const nextParams: BubbleSandboxParams = {
    herdingSensitivityPct: clamp(
      patch.herdingSensitivityPct ?? existing.sandboxParams.herdingSensitivityPct,
      30,
      100
    ),
    marketLeverageRatio:
      Math.round(
        clamp(patch.marketLeverageRatio ?? existing.sandboxParams.marketLeverageRatio, 1.0, 3.0) * 10
      ) / 10,
    contrarianRebalanceBandPct: clamp(
      patch.contrarianRebalanceBandPct ?? existing.sandboxParams.contrarianRebalanceBandPct,
      15,
      60
    ),
  };
  const next: BubbleCycleLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        ...existing,
        sandboxParams: nextParams,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveBubbleLabState(next);
  return next;
}

export function updateBubbleReflection(
  state: BubbleCycleLabLocalState,
  scenarioId: string,
  note: string
): BubbleCycleLabLocalState {
  const scenario = getBubbleScenarioById(scenarioId);
  const existing = state.scenarios[scenario.id] ?? createDefaultBubbleLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: BubbleCycleLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        ...existing,
        reflectionNote: note.slice(0, MAX_REFLECTION_CHARS),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveBubbleLabState(next);
  return next;
}

export function resetBubbleScenario(
  state: BubbleCycleLabLocalState,
  scenarioId: string
): BubbleCycleLabLocalState {
  const scenario = getBubbleScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: BubbleCycleLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        scenarioId: scenario.id,
        playheadIndex: 4,
        decisionsByCheckpointId: {},
        sandboxParams: { ...scenario.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveBubbleLabState(next);
  return next;
}
