export type RotationQuadrant = 'leading' | 'weakening' | 'lagging' | 'improving';
export type RotationPhaseKey = 'awal_rotasi' | 'puncak_divergensi' | 'normalisasi';
export type RotationActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface RotationSandboxParams {
  foreignFlowIntensityPct: number; // 40..160 (%)
  retailFomoSpeedPct: number; // 20..160 (%)
}

export interface SectorTrajectoryPoint {
  periodIndex: number; // 1..12
  rsRatio: number; // ~90..112 (100 = neutral vs IHSG)
  rsMomentum: number; // ~90..112 (100 = neutral momentum)
  foreignFlow: number; // -100..+100 (billions proxy / normalized intensity)
  retailFlow: number; // -100..+100
  periodReturnPct: number; // monthly relative return proxy
}

export interface SectorRotationTrack {
  id: string;
  code: string;
  name: string;
  cycleGroup: 'Siklus Awal' | 'Komoditas & Inflasi' | 'Defensif' | 'Sensitif Suku Bunga' | 'Index Heavyweight';
  colorHex: string;
  roleSummary: string;
  points: SectorTrajectoryPoint[]; // exact length 12
}

export interface RotationActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  timingLabel: string;
  stance: 'proactive_rotate' | 'barbell_confirm' | 'late_hold' | 'chase_peak';
  outcome: RotationActionOutcome;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
  targetSectorIds: string[]; // used to derive dynamic curve sensitivity
  baseMonthlyReturnsPct: number[]; // length 12
  baseSlippagePct: number;
  disciplineScore: number;
}

export interface RotationPeriodNote {
  periodIndex: number; // 1..12
  label: string; // M01..M12
  phase: RotationPhaseKey;
  headlineNote: string;
}

export interface SectorRotationScenario {
  id: string;
  title: string;
  shortTitle: string;
  macroTag: string;
  regimeContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  defaultFocusedSectorId: string;
  defaultParams: RotationSandboxParams;
  whySummary: string;
  actionSummary: string;
  phaseDiagnostics: Record<
    RotationPhaseKey,
    {
      title: string;
      whyItHappens: string;
      whatActionToTake: string;
      linkedTheoryId: string;
    }
  >;
  relatedTheoryIds: string[];
  periods: RotationPeriodNote[]; // length 12
  sectors: SectorRotationTrack[]; // 5..6 sectors
  actions: RotationActionChoice[]; // 4 actions
}

export interface SimulatedSectorPoint extends SectorTrajectoryPoint {
  quadrant: RotationQuadrant;
  foreignCumFlow: number;
  retailCumFlow: number;
}

export interface SimulatedSectorTrack {
  sector: SectorRotationTrack;
  points: SimulatedSectorPoint[];
}

export interface SimulatedMarketFlowPoint {
  periodIndex: number;
  label: string;
  phase: RotationPhaseKey;
  headlineNote: string;
  foreignNetFlow: number;
  retailNetFlow: number;
  foreignCumFlow: number;
  retailCumFlow: number;
  divergenceGap: number; // retail - foreign normalized
}

export interface SimulatedRotationActionEval {
  action: RotationActionChoice;
  monthlyCurvePct: Array<{ label: string; cumReturnPct: number }>;
  netReturnPct: number;
  slippagePct: number;
  maxDrawdownPct: number;
  effectiveOutcome: RotationActionOutcome;
}

export interface SectorRotationSimulationOutput {
  simulatedSectors: SimulatedSectorTrack[];
  marketFlows: SimulatedMarketFlowPoint[];
  evaluations: SimulatedRotationActionEval[];
  selectedEvaluation: SimulatedRotationActionEval;
  optimalEvaluation: SimulatedRotationActionEval;
  trapEvaluation: SimulatedRotationActionEval;
  disciplineEdgePct: number;
}

export interface SectorRotationCaseProgress {
  scenarioId: string;
  playheadIndex: number; // 1..12
  focusedSectorId: string;
  selectedActionId: string | null;
  params: RotationSandboxParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface SectorRotationLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, SectorRotationCaseProgress>;
  updatedAtIso: string;
}

export const SECTOR_ROTATION_STORAGE_KEY = 'wealthrio.theory-hub.sector-rotation-lab.v1';
const MAX_REFLECTION_CHARS = 400;

export const ROTATION_QUADRANT_META: Record<
  RotationQuadrant,
  {
    label: string;
    shortDesc: string;
    accentHex: string;
    textClass: string;
    bgTint: string;
  }
> = {
  leading: {
    label: 'Leading',
    shortDesc: 'Kuat & akselerasi',
    accentHex: '#059669',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    bgTint: 'rgba(16, 185, 129, 0.08)',
  },
  weakening: {
    label: 'Weakening',
    shortDesc: 'Tinggi tapi melambat',
    accentHex: '#d97706',
    textClass: 'text-amber-700 dark:text-amber-300',
    bgTint: 'rgba(217, 119, 6, 0.08)',
  },
  lagging: {
    label: 'Lagging',
    shortDesc: 'Lemah & tertekan',
    accentHex: '#dc2626',
    textClass: 'text-rose-700 dark:text-rose-300',
    bgTint: 'rgba(220, 38, 38, 0.08)',
  },
  improving: {
    label: 'Improving',
    shortDesc: 'Mulai berbalik naik',
    accentHex: '#0284c7',
    textClass: 'text-sky-700 dark:text-sky-300',
    bgTint: 'rgba(2, 132, 199, 0.08)',
  },
};

export function classifyRotationQuadrant(rsRatio: number, rsMomentum: number): RotationQuadrant {
  if (rsRatio >= 100 && rsMomentum >= 100) return 'leading';
  if (rsRatio >= 100 && rsMomentum < 100) return 'weakening';
  if (rsRatio < 100 && rsMomentum < 100) return 'lagging';
  return 'improving';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function buildOrbitPoints(
  phaseShiftRad: number,
  radiusX: number,
  radiusY: number,
  foreignLead: number, // positive = foreign enters early, negative = foreign exits early
  retailLag: number, // typical delay before retail notices
  baseRetAmp: number,
  centerX = 100,
  centerY = 100
): SectorTrajectoryPoint[] {
  const pts: SectorTrajectoryPoint[] = [];
  for (let i = 0; i < 12; i++) {
    // Clockwise rotation: Improving (top-left) -> Leading (top-right) -> Weakening (bottom-right) -> Lagging (bottom-left)
    const angle = phaseShiftRad - (i / 12) * Math.PI * 1.9;
    const rsRatio = round1(clamp(centerX + Math.cos(angle) * radiusX, 91.5, 108.5));
    const rsMomentum = round1(clamp(centerY + Math.sin(angle) * radiusY, 91.5, 108.5));
    const foreignWave = Math.sin(angle + 0.55) * foreignLead;
    const retailWave = Math.sin(angle - retailLag) * Math.abs(foreignLead) * 0.85;
    const periodReturnPct = round1(
      ((rsRatio - 100) * 0.32 + (rsMomentum - 100) * 0.48) * baseRetAmp
    );
    pts.push({
      periodIndex: i + 1,
      rsRatio,
      rsMomentum,
      foreignFlow: Math.round(clamp(foreignWave, -95, 95)),
      retailFlow: Math.round(clamp(retailWave, -95, 95)),
      periodReturnPct,
    });
  }
  return pts;
}

export const SECTOR_ROTATION_SCENARIOS: SectorRotationScenario[] = [
  {
    id: 'rotation-early-recovery',
    title: 'Pemulihan Awal & Penurunan Suku Bunga (Asing Masuk Duluan)',
    shortTitle: 'Pemulihan & Pangkas Bunga',
    macroTag: 'Risk-On Awal · Perbankan & Properti',
    regimeContext: 'Transisi Suku Bunga Tinggi ke Pelonggaran',
    difficulty: 'PEMULA',
    defaultFocusedSectorId: 'rec-bank',
    defaultParams: {
      foreignFlowIntensityPct: 100,
      retailFomoSpeedPct: 100,
    },
    whySummary:
      'Saat sinyal pemangkasan suku bunga muncul, dana asing lebih dulu masuk ke Perbankan dan Properti yang sensitif terhadap biaya modal, sementara ritel masih trauma dan bertahan di saham Defensif.',
    actionSummary:
      'Amati sektor di kuadran Improving dengan arus asing positif; rotasi bertahap dari Defensif ke Siklus Awal sebelum ritel ikut mengejar di puncak Leading.',
    phaseDiagnostics: {
      awal_rotasi: {
        title: 'Fase Awal (M01–M04): Akumulasi Senyap di Kuadran Improving',
        whyItHappens:
          'Institusi asing mendiskon ekspektasi penurunan suku bunga 6–9 bulan lebih cepat. Perbankan & Properti mulai berbelok dari Lagging ke Improving meski berita ekonomi masih terdengar hati-hati.',
        whatActionToTake:
          'Mulai cicil porsi ke sektor Improving yang mencatat akumulasi asing beruntun; jangan tunggu semua berita menjadi cerah.',
        linkedTheoryId: 'theory-0571',
      },
      puncak_divergensi: {
        title: 'Fase Divergensi (M05–M08): Ritel FOMO Saat Asing Mulai Rotasi Keluar',
        whyItHappens:
          'Kinerja Perbankan & Properti yang sudah menguat ramai menghiasi media. Ritel masuk agresif tepat ketika sektor mendekati kuadran Weakening dan asing memindahkan sebagian modal ke Siklikal/Komoditas.',
        whatActionToTake:
          'Ambil untung bertahap (rebalance) pada sektor yang momentumnya turun di bawah 100 meski masih terasa "populer".',
        linkedTheoryId: 'theory-0461',
      },
      normalisasi: {
        title: 'Fase Normalisasi (M09–M12): Rotasi Siklus Berlanjut & Validasi Harga',
        whyItHappens:
          'Arus dana kembali seimbang mengikuti valuasi baru. Investor yang membeli di puncak momentum mengalami drawdown sementara, sedangkan pelaku rotasi disiplin mengunci imbal hasil stabil.',
        whatActionToTake:
          'Tinjau ulang bobot sektor portofolio agar tidak terkonsentrasi di satu tema yang baru saja selesai berlari.',
        linkedTheoryId: 'theory-0101',
      },
    },
    relatedTheoryIds: [
      'theory-0571', // Rotasi Sektor Siklus Bisnis
      'theory-0211', // Siklus Wyckoff
      'theory-0461', // Herding & Information Cascades
      'theory-0101', // Mean-Variance Optimization
      'theory-0831', // Order Flow & CVD
    ],
    periods: [
      { periodIndex: 1, label: 'M01', phase: 'awal_rotasi', headlineNote: 'Inflasi mulai melandai; asing mulai mencicil Perbankan meski sentimen ritel masih lesu.' },
      { periodIndex: 2, label: 'M02', phase: 'awal_rotasi', headlineNote: 'Sinyal dovish bank sentral pertama muncul; Properti beranjak naik di kuadran Improving.' },
      { periodIndex: 3, label: 'M03', phase: 'awal_rotasi', headlineNote: 'Arus masuk asing ke Big Banks menguat 3 bulan berturut-turut; Defensif mulai kehilangan tenaga.' },
      { periodIndex: 4, label: 'M04', phase: 'awal_rotasi', headlineNote: 'Perbankan menembus kuadran Leading; analis mulai merevisi naik target laba.' },
      { periodIndex: 5, label: 'M05', phase: 'puncak_divergensi', headlineNote: 'Pemangkasan bunga perdana diumumkan; headline ramai memicu antrean beli ritel.' },
      { periodIndex: 6, label: 'M06', phase: 'puncak_divergensi', headlineNote: 'Properti & Konsumer Siklikal memimpin, sementara momentum Perbankan mulai mendatar.' },
      { periodIndex: 7, label: 'M07', phase: 'puncak_divergensi', headlineNote: 'Divergensi mencolok: asing mulai trim posisi puncak, ritel justru mencatat net buy tertinggi.' },
      { periodIndex: 8, label: 'M08', phase: 'puncak_divergensi', headlineNote: 'Perbankan memasuki kuadran Weakening; dana besar melirik sektor tertinggal bervaluasi murah.' },
      { periodIndex: 9, label: 'M09', phase: 'normalisasi', headlineNote: 'Konsumer Siklikal melambat; pasar melakukan konsolidasi sehat.' },
      { periodIndex: 10, label: 'M10', phase: 'normalisasi', headlineNote: 'Arus keluar jangka pendek menekan pembeli FOMO bulan M06–M07.' },
      { periodIndex: 11, label: 'M11', phase: 'normalisasi', headlineNote: 'Energi & Telekomunikasi kembali menemukan pijakan di kuadran Improving.' },
      { periodIndex: 12, label: 'M12', phase: 'normalisasi', headlineNote: 'Siklus rotasi penuh selesai; disiplin membaca arah momentum mengalahkan mengejar berita.' },
    ],
    sectors: [
      {
        id: 'rec-bank',
        code: 'IDXFIN',
        name: 'Perbankan Big Cap',
        cycleGroup: 'Sensitif Suku Bunga',
        colorHex: '#059669',
        roleSummary: 'Gerbang utama masuknya likuiditas asing saat siklus pelonggaran dimulai.',
        points: buildOrbitPoints(Math.PI * 0.72, 6.4, 5.8, 86, 0.95, 1.05),
      },
      {
        id: 'rec-prop',
        code: 'IDXPROP',
        name: 'Properti & Real Estat',
        cycleGroup: 'Sensitif Suku Bunga',
        colorHex: '#0284c7',
        roleSummary: 'Beta tinggi terhadap biaya KPR & ekspektasi penurunan yield obligasi.',
        points: buildOrbitPoints(Math.PI * 0.95, 7.1, 6.6, 78, 1.05, 1.18),
      },
      {
        id: 'rec-cyc',
        code: 'IDXCYC',
        name: 'Konsumer Siklikal',
        cycleGroup: 'Siklus Awal',
        colorHex: '#7c3aed',
        roleSummary: 'Menyusul kuat begitu daya beli masyarakat ikut pulih pasca bunga turun.',
        points: buildOrbitPoints(Math.PI * 1.18, 5.8, 5.2, 68, 0.9, 0.96),
      },
      {
        id: 'rec-telco',
        code: 'IDXINFRA',
        name: 'Telekomunikasi',
        cycleGroup: 'Defensif',
        colorHex: '#d97706',
        roleSummary: 'Tempat parkir awal yang mulai ditinggalkan saat risk-appetite membaik.',
        points: buildOrbitPoints(Math.PI * 0.12, 4.9, 4.4, 52, 0.7, 0.75),
      },
      {
        id: 'rec-energy',
        code: 'IDXENER',
        name: 'Energi & Batu Bara',
        cycleGroup: 'Komoditas & Inflasi',
        colorHex: '#dc2626',
        roleSummary: 'Melambat di awal pemulihan, lalu kembali bangun di akhir siklus ekspansi.',
        points: buildOrbitPoints(Math.PI * 1.55, 6.2, 5.5, 62, 0.85, 0.92),
      },
    ],
    actions: [
      {
        id: 'rec-act-a',
        code: 'A',
        label: 'Playbook Rotasi Proaktif: Masuk Perbankan/Properti di Improving (M01–M03), lalu trim di Weakening (M08)',
        timingLabel: 'Improving → Trim Weakening',
        stance: 'proactive_rotate',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Masuk sejajar arus akumulasi asing di awal pelonggaran dan memangkas posisi ketika momentum melemah menangkap inti tren siklus tanpa terseret koreksi akhir.',
        actionPlaybookRule: 'Beli akselerasi di kuadran Improving dengan arus asing positif; kurangi bobot saat masuk Weakening.',
        linkedTheoryId: 'theory-0571',
        targetSectorIds: ['rec-bank', 'rec-prop'],
        baseMonthlyReturnsPct: [2.8, 3.4, 4.1, 3.6, 2.9, 2.2, 1.4, 0.6, 0.9, 1.1, 1.5, 1.8],
        baseSlippagePct: 0.35,
        disciplineScore: 95,
      },
      {
        id: 'rec-act-b',
        code: 'B',
        label: 'Strategi Barbell Terukur: Bagi 50% Bank/Properti & 50% Telekomunikasi defensif dengan rebalancing kuartalan',
        timingLabel: 'Barbell Disiplin',
        stance: 'barbell_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Imbal hasil sedikit lebih kalem daripada rotasi agresif, namun volatilitas dan drawdown jauh lebih terkendali bila ekspektasi suku bunga meleset.',
        actionPlaybookRule: 'Kombinasi siklus awal + defensif menjaga portofolio tetap kokoh saat sinyal makro belum pasti.',
        linkedTheoryId: 'theory-0101',
        targetSectorIds: ['rec-bank', 'rec-telco'],
        baseMonthlyReturnsPct: [1.6, 1.9, 2.2, 2.0, 1.6, 1.3, 1.0, 0.8, 0.7, 0.9, 1.2, 1.3],
        baseSlippagePct: 0.25,
        disciplineScore: 87,
      },
      {
        id: 'rec-act-c',
        code: 'C',
        label: 'Terlalu Defensif & Telat Pindah: Bertahan di Energi/Telco hingga M06 sebelum akhirnya ikut pindah',
        timingLabel: 'Telat Rotasi',
        stance: 'late_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Trauma volatilitas lalu membuat Anda melewatkan reli awal dan baru membeli sektor siklus ketika ruang kenaikan sudah menipis.',
        actionPlaybookRule: 'Jangan mengambil keputusan alokasi semata-mata karena rasa nyaman masa lalu (recency).',
        linkedTheoryId: 'theory-0211',
        targetSectorIds: ['rec-telco', 'rec-energy'],
        baseMonthlyReturnsPct: [0.3, -0.4, -0.8, -0.5, 0.2, 0.8, -1.2, -1.8, -0.9, 0.4, 1.0, 1.2],
        baseSlippagePct: 0.55,
        disciplineScore: 46,
      },
      {
        id: 'rec-act-d',
        code: 'D',
        label: 'Kejar Puncak FOMO (M05–M07): Jual semua Defensif lalu masuk penuh ke Properti saat media euforia',
        timingLabel: 'All-In Puncak',
        stance: 'chase_peak',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Masuk penuh tepat di puncak antusiasme ritel saat asing mulai distribusi menyebabkan slippage tinggi dan langsung menanggung koreksi M08–M10.',
        actionPlaybookRule: 'Jika semua media dan forum memuji sektor yang sama setelah reli berbulan-bulan, risiko rotasi keluar sangat tinggi.',
        linkedTheoryId: 'theory-0461',
        targetSectorIds: ['rec-prop'],
        baseMonthlyReturnsPct: [0.0, 0.0, 0.0, 0.0, 1.2, -0.8, -3.4, -4.6, -2.9, -1.5, -0.4, 0.5],
        baseSlippagePct: 0.95,
        disciplineScore: 16,
      },
    ],
  },
  {
    id: 'rotation-commodity-boom',
    title: 'Boom Komoditas & Inflasi Tinggi (Rotasi ke Aset Riil)',
    shortTitle: 'Boom Komoditas & Inflasi',
    macroTag: 'Inflasi Naik · Energi & Barang Baku',
    regimeContext: 'Lonjakan Harga Energi, Logam & Biaya Pendanaan',
    difficulty: 'MENENGAH',
    defaultFocusedSectorId: 'com-energy',
    defaultParams: {
      foreignFlowIntensityPct: 110,
      retailFomoSpeedPct: 115,
    },
    whySummary:
      'Inflasi mendorong investor institusi beralih dari saham berdurasi panjang (Teknologi/Properti) ke penghasil arus kas komoditas (Energi & Barang Baku). Harga naik tajam namun berbalik mendadak saat pasokan menyusul.',
    actionSummary:
      'Naiki tren Energi & Barang Baku selama kurva RS-Momentum kuat, lalu pasang disiplin trailing trim saat momentum berbelok turun meski laba historis tampak murah (P/E rendah).',
    phaseDiagnostics: {
      awal_rotasi: {
        title: 'Fase Awal (M01–M04): Kejutan Inflasi Mengangkat Arus Kas Aset Riil',
        whyItHappens:
          'Gangguan pasokan dan kenaikan harga komoditas global membuat margin produsen energi dan logam melesat, sementara suku bunga tinggi menekan saham pertumbuhan.',
        whatActionToTake:
          'Kurangi eksposur saham growth berutang tinggi dan alihkan sebagian ke Energi/Barang Baku yang mulai memasuki kuadran Leading.',
        linkedTheoryId: 'theory-1601',
      },
      puncak_divergensi: {
        title: 'Fase Divergensi (M05–M08): Jebakan P/E Murah di Puncak Komoditas',
        whyItHappens:
          'Laba kuartalan puncak membuat saham komoditas tampak super murah (P/E 3×–4×). Ritel memborong karena mengira "diskon", padahal institusi sudah menjual ke depan karena mengantisipasi puncak harga.',
        whatActionToTake:
          'Waspadai P/E terlalu rendah pada emiten siklikal; jadikan penurunan RS-Momentum sebagai alarm untuk mengunci profit bertahap.',
        linkedTheoryId: 'theory-0561',
      },
      normalisasi: {
        title: 'Fase Normalisasi (M09–M12): Rotasi Balik ke Defensif & Bank Berkualitas',
        whyItHappens:
          'Saat inflasi mereda dan pasokan pulih, arus dana asing berbalik meninggalkan komoditas menuju sektor yang stabil dan diuntungkan turunnya biaya input.',
        whatActionToTake:
          'Pindahkan modal hasil profit komoditas secara bertahap ke sektor Defensif atau Perbankan saat kuadran mereka mulai pulih (Improving).',
        linkedTheoryId: 'theory-0571',
      },
    },
    relatedTheoryIds: [
      'theory-1601', // Teori Penyimpanan Komoditas (Working)
      'theory-0561', // Persamaan Fisher
      'theory-0571', // Rotasi Sektor Siklus Bisnis
      'theory-0461', // Herding
      'theory-0151', // APT
    ],
    periods: [
      { periodIndex: 1, label: 'M01', phase: 'awal_rotasi', headlineNote: 'Harga batu bara & nikel melonjak; asing mulai akumulasi Energi & Barang Baku.' },
      { periodIndex: 2, label: 'M02', phase: 'awal_rotasi', headlineNote: 'Saham Teknologi & Properti mulai tertekan ekspektasi kenaikan suku bunga riil.' },
      { periodIndex: 3, label: 'M03', phase: 'awal_rotasi', headlineNote: 'Energi memimpin kuat di kuadran Leading dengan arus dana institusi deras.' },
      { periodIndex: 4, label: 'M04', phase: 'awal_rotasi', headlineNote: 'Barang Baku ikut menyusul naik; inflasi menembus batas atas proyeksi awal.' },
      { periodIndex: 5, label: 'M05', phase: 'puncak_divergensi', headlineNote: 'Rekor laba komoditas terbit; rasio P/E tampak sangat murah (3,5×) memicu antusiasme ritel.' },
      { periodIndex: 6, label: 'M06', phase: 'puncak_divergensi', headlineNote: 'Ritel masuk agresif pada tema dividen jumbo, sementara asing mulai mengurangi eksposur.' },
      { periodIndex: 7, label: 'M07', phase: 'puncak_divergensi', headlineNote: 'Momentum harga komoditas global mulai patah; Energi melandai ke Weakening.' },
      { periodIndex: 8, label: 'M08', phase: 'puncak_divergensi', headlineNote: 'Divergensi arus dana melebar tajam; saham siklikal gagal menembus puncak sebelumnya.' },
      { periodIndex: 9, label: 'M09', phase: 'normalisasi', headlineNote: 'Tekanan jual membesar saat proyeksi laba tahun depan mulai direvisi turun.' },
      { periodIndex: 10, label: 'M10', phase: 'normalisasi', headlineNote: 'Konsumer Primer & Perbankan mulai berputar masuk ke kuadran Improving.' },
      { periodIndex: 11, label: 'M11', phase: 'normalisasi', headlineNote: 'Biaya bahan baku turun membantu margin emiten domestik.' },
      { periodIndex: 12, label: 'M12', phase: 'normalisasi', headlineNote: 'Pelajaran: pada saham komoditas, P/E termurah justru kerap muncul di puncak siklus.' },
    ],
    sectors: [
      {
        id: 'com-energy',
        code: 'IDXENER',
        name: 'Energi & Batu Bara',
        cycleGroup: 'Komoditas & Inflasi',
        colorHex: '#059669',
        roleSummary: 'Penerima manfaat langsung lonjakan harga energi & ekspor.',
        points: buildOrbitPoints(Math.PI * 0.58, 7.2, 6.4, 92, 0.9, 1.22),
      },
      {
        id: 'com-basic',
        code: 'IDXBASIC',
        name: 'Barang Baku & Logam',
        cycleGroup: 'Komoditas & Inflasi',
        colorHex: '#d97706',
        roleSummary: 'Menguat seiring kenaikan harga logam industri & inflasi input.',
        points: buildOrbitPoints(Math.PI * 0.85, 6.5, 5.9, 80, 1.0, 1.12),
      },
      {
        id: 'com-staples',
        code: 'IDXNONCYC',
        name: 'Konsumer Primer',
        cycleGroup: 'Defensif',
        colorHex: '#0284c7',
        roleSummary: 'Tertekan biaya bahan baku di awal, pulih cepat saat inflasi melandai.',
        points: buildOrbitPoints(Math.PI * 1.48, 5.0, 4.5, 56, 0.72, 0.82),
      },
      {
        id: 'com-bank',
        code: 'IDXFIN',
        name: 'Perbankan Big Cap',
        cycleGroup: 'Sensitif Suku Bunga',
        colorHex: '#7c3aed',
        roleSummary: 'Relatif tangguh menjaga NIM dan menjadi tujuan rotasi balik M10+.',
        points: buildOrbitPoints(Math.PI * 1.72, 5.4, 4.8, 66, 0.8, 0.88),
      },
      {
        id: 'com-tech',
        code: 'IDXTECH',
        name: 'Teknologi & Growth',
        cycleGroup: 'Siklus Awal',
        colorHex: '#dc2626',
        roleSummary: 'Paling sensitif terhadap kenaikan tingkat diskonto saat inflasi tinggi.',
        points: buildOrbitPoints(Math.PI * 1.15, 7.5, 6.8, -74, 0.95, 1.15),
      },
    ],
    actions: [
      {
        id: 'com-act-a',
        code: 'A',
        label: 'Playbook Komoditas: Ikuti Energi/Logam sejak M01, kunci untung bertahap saat momentum patah (M06–M07)',
        timingLabel: 'Ikuti Tren & Trim Puncak',
        stance: 'proactive_rotate',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memanen ekspansi arus kas komoditas dan berani menjual sebelum P/E terlihat paling murah melindungi keuntungan dari koreksi siklus tajam.',
        actionPlaybookRule: 'Untuk sektor komoditas, kurangi bobot saat RS-Momentum melintasi turun 100 meski berita dividen ramai.',
        linkedTheoryId: 'theory-1601',
        targetSectorIds: ['com-energy', 'com-basic'],
        baseMonthlyReturnsPct: [3.6, 4.2, 4.8, 3.9, 2.5, 1.8, 0.9, 0.4, 0.8, 1.3, 1.6, 1.9],
        baseSlippagePct: 0.4,
        disciplineScore: 96,
      },
      {
        id: 'com-act-b',
        code: 'B',
        label: 'Rotasi Seimbang: Pegang 40% Energi/Logam, 40% Bank, 20% Defensif & pangkas porsi siklikal di M07',
        timingLabel: 'Seimbang + Pengaman',
        stance: 'barbell_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Meredam guncangan harga komoditas global berkat penopang laba stabil dari perbankan dan konsumer primer.',
        actionPlaybookRule: 'Batasi eksposur siklikal maksimal agar tidak terperangkap pembalikan mendadak harga komoditas.',
        linkedTheoryId: 'theory-0151',
        targetSectorIds: ['com-energy', 'com-bank', 'com-staples'],
        baseMonthlyReturnsPct: [1.9, 2.3, 2.6, 2.1, 1.4, 1.1, 0.8, 0.7, 0.9, 1.2, 1.4, 1.5],
        baseSlippagePct: 0.3,
        disciplineScore: 86,
      },
      {
        id: 'com-act-c',
        code: 'C',
        label: 'Average Down Teknologi (M02–M07): Menahan saham growth terus turun karena yakin "pasti segera pantul"',
        timingLabel: 'Lawan Arus Suku Bunga',
        stance: 'late_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Melawan arus kenaikan suku bunga riil menggerus nilai kini arus kas masa depan dan menumpuk opportunity cost panjang.',
        actionPlaybookRule: 'Hormati tren makro suku bunga; hindari averaging down agresif di kuadran Lagging.',
        linkedTheoryId: 'theory-0561',
        targetSectorIds: ['com-tech'],
        baseMonthlyReturnsPct: [-2.4, -3.1, -2.8, -1.9, -1.2, -0.9, -0.5, 0.3, 0.8, 1.2, 1.4, 1.1],
        baseSlippagePct: 0.45,
        disciplineScore: 38,
      },
      {
        id: 'com-act-d',
        code: 'D',
        label: 'Jebakan P/E Murah & Dividen Jumbo (M06): All-in Energi saat laba puncak & asing sudah jualan',
        timingLabel: 'Beli Puncak Siklus',
        stance: 'chase_peak',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Laba komoditas bersifat siklikal; masuk penuh di M06 membuat Anda memikul seluruh pembalikan harga ketika ekspektasi tahun depan turun.',
        actionPlaybookRule: 'Jangan mengejar saham komoditas hanya karena P/E trailing terlihat sangat kecil setelah reli panjang.',
        linkedTheoryId: 'theory-0461',
        targetSectorIds: ['com-energy'],
        baseMonthlyReturnsPct: [0.0, 0.0, 0.0, 0.0, 0.0, -1.4, -4.8, -5.6, -4.2, -2.8, -1.1, 0.4],
        baseSlippagePct: 0.95,
        disciplineScore: 14,
      },
    ],
  },
  {
    id: 'rotation-foreign-riskoff',
    title: 'Arus Keluar Asing & Risk-Off Global (Lindung Nilai Defensif)',
    shortTitle: 'Risk-Off & Outflow Asing',
    macroTag: 'Dolar Kuat · Defensif & Low-Beta',
    regimeContext: 'Pelemahan Rupiah & Pelarian Dana ke Safe Haven',
    difficulty: 'MENENGAH',
    defaultFocusedSectorId: 'ro-staples',
    defaultParams: {
      foreignFlowIntensityPct: 120,
      retailFomoSpeedPct: 95,
    },
    whySummary:
      'Ketika dolar AS menguat dan ketidakpastian global meningkat, dana asing keluar paling cepat dari saham paling likuid (Big Caps). Modal bertahan di sektor berarus kas domestik stabil dan beta rendah.',
    actionSummary:
      'Kurangi eksposur high-beta dan lindungi modal di sektor Low-Volatility/Defensif; tunggu tanda penghentian net sell asing sebelum kembali membeli Big Caps diskon.',
    phaseDiagnostics: {
      awal_rotasi: {
        title: 'Fase Awal (M01–M04): Outflow Asing Menekan Saham Paling Likuid Lebih Dulu',
        whyItHappens:
          'Manajer investasi global yang butuh likuiditas segera menjual saham berkapitalisasi besar yang mudah dicairkan (ATM effect), bukan selalu karena fundamentalnya rusak.',
        whatActionToTake:
          'Perbesar porsi kas/obligasi pendek dan geser ke sektor Defensif bervolatilitas rendah (Kesehatan, Konsumer Primer).',
        linkedTheoryId: 'theory-0541',
      },
      puncak_divergensi: {
        title: 'Fase Divergensi (M05–M08): Ritel Terjebak "Diskon" Saat Arus Keluar Belum Berhenti',
        whyItHappens:
          'Melihat Big Caps turun -12%, ritel antre beli mengira harga sudah sangat murah. Padahal arus keluar asing masih deras sehingga harga terus meluncur turun.',
        whatActionToTake:
          'Jangan tangkap pisau jatuh hanya karena angka persentase turun; tunggu sinyal net foreign buy dan perbaikan RS-Momentum.',
        linkedTheoryId: 'theory-0371',
      },
      normalisasi: {
        title: 'Fase Normalisasi (M09–M12): Meredanya Outflow Membuka Peluang Rebound Terukur',
        whyItHappens:
          'Setelah nilai tukar stabil dan tekanan jual asing habis, saham berkualitas dengan neraca kuat kembali memimpin pemulihan cepat.',
        whatActionToTake:
          'Lakukan rotasi balik secara bertahap dari Defensif ke Big Caps berkualitas ketika garis momentum berpotongan naik melewati 100.',
        linkedTheoryId: 'theory-1691',
      },
    },
    relatedTheoryIds: [
      'theory-0541', // Purchasing Power Parity
      'theory-0371', // Betting Against Beta (Low-Volatility)
      'theory-1691', // Diversifikasi Korelasi Rendah
      'theory-0761', // Premi Likuiditas Kurva Yield
      'theory-0831', // Order Flow & CVD
    ],
    periods: [
      { periodIndex: 1, label: 'M01', phase: 'awal_rotasi', headlineNote: 'Dolar AS menguat tajam; asing mulai mencatat net sell besar di Big Caps likuid.' },
      { periodIndex: 2, label: 'M02', phase: 'awal_rotasi', headlineNote: 'Kesehatan & Konsumer Primer mulai bergerak naik relatif di kuadran Improving.' },
      { periodIndex: 3, label: 'M03', phase: 'awal_rotasi', headlineNote: 'Sektor High-Beta jatuh tajam ke Lagging seiring kenaikan imbal hasil obligasi global.' },
      { periodIndex: 4, label: 'M04', phase: 'awal_rotasi', headlineNote: 'Defensif memimpin aman di kuadran Leading dengan drawdown jauh lebih dangkal.' },
      { periodIndex: 5, label: 'M05', phase: 'puncak_divergensi', headlineNote: 'Ritel ramai membeli Big Caps "diskon", sementara arus keluar asing belum mereda.' },
      { periodIndex: 6, label: 'M06', phase: 'puncak_divergensi', headlineNote: 'Pelemahan rupiah mencapai puncak; volatilitas indeks melonjak tinggi.' },
      { periodIndex: 7, label: 'M07', phase: 'puncak_divergensi', headlineNote: 'Pembeli terlalu dini terkena tekanan psikologis akibat penurunan lanjutan.' },
      { periodIndex: 8, label: 'M08', phase: 'puncak_divergensi', headlineNote: 'Volume jual asing mulai mengecil; tanda kelelahan jual muncul.' },
      { periodIndex: 9, label: 'M09', phase: 'normalisasi', headlineNote: 'Nilai tukar mulai stabil; Perbankan berbalik ke kuadran Improving.' },
      { periodIndex: 10, label: 'M10', phase: 'normalisasi', headlineNote: 'Net foreign inflow perdana kembali masuk ke saham berkualitas.' },
      { periodIndex: 11, label: 'M11', phase: 'normalisasi', headlineNote: 'Rotasi balik dari Defensif ke Big Caps menguat.' },
      { periodIndex: 12, label: 'M12', phase: 'normalisasi', headlineNote: 'Investor defensif berhasil menjaga modal dan siap memanen rebound awal.' },
    ],
    sectors: [
      {
        id: 'ro-staples',
        code: 'IDXNONCYC',
        name: 'Konsumer Primer',
        cycleGroup: 'Defensif',
        colorHex: '#059669',
        roleSummary: 'Permintaan inelastis menjaga kinerja relatif saat indeks tertekan.',
        points: buildOrbitPoints(Math.PI * 0.65, 5.2, 4.6, 54, 0.85, 0.85),
      },
      {
        id: 'ro-health',
        code: 'IDXHLTH',
        name: 'Kesehatan & Farmasi',
        cycleGroup: 'Defensif',
        colorHex: '#0284c7',
        roleSummary: 'Beta rendah dengan arus kas stabil sebagai perisai risk-off.',
        points: buildOrbitPoints(Math.PI * 0.82, 5.6, 5.0, 58, 0.9, 0.9),
      },
      {
        id: 'ro-telco',
        code: 'IDXINFRA',
        name: 'Telekomunikasi',
        cycleGroup: 'Defensif',
        colorHex: '#7c3aed',
        roleSummary: 'Cepat pulih karena arus kas langganan domestik yang tahan resesi.',
        points: buildOrbitPoints(Math.PI * 0.35, 4.8, 4.2, 44, 0.75, 0.78),
      },
      {
        id: 'ro-bank',
        code: 'IDXFIN',
        name: 'Perbankan Big Cap',
        cycleGroup: 'Index Heavyweight',
        colorHex: '#d97706',
        roleSummary: 'Dijual pertama saat likuiditas dicairkan asing, namun dibeli pertama saat pulih.',
        points: buildOrbitPoints(Math.PI * 1.38, 6.8, 6.2, -88, 0.95, 1.15),
      },
      {
        id: 'ro-tech',
        code: 'IDXTECH',
        name: 'Teknologi & Siklikal',
        cycleGroup: 'Siklus Awal',
        colorHex: '#dc2626',
        roleSummary: 'Mengalami penurunan terdalam saat arus modal global menyusut.',
        points: buildOrbitPoints(Math.PI * 1.18, 7.6, 6.9, -92, 0.88, 1.24),
      },
    ],
    actions: [
      {
        id: 'ro-act-a',
        code: 'A',
        label: 'Playbook Risk-Off: Alihkan ke Defensif/Low-Beta (M01), lalu putar balik ke Big Caps saat outflow reda (M09)',
        timingLabel: 'Lindungi & Rebound',
        stance: 'proactive_rotate',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menghindari gelombang outflow asing terbesar dengan aset defensif sekaligus punya modal segar untuk membeli Big Caps murah di M09–M10.',
        actionPlaybookRule: 'Saat dolar melonjak & net sell asing masif, prioritaskan pelestarian modal sebelum berburu diskon.',
        linkedTheoryId: 'theory-0371',
        targetSectorIds: ['ro-staples', 'ro-health'],
        baseMonthlyReturnsPct: [1.4, 1.8, 2.1, 1.7, 1.3, 1.1, 1.4, 1.9, 2.8, 3.2, 2.9, 2.6],
        baseSlippagePct: 0.3,
        disciplineScore: 97,
      },
      {
        id: 'ro-act-b',
        code: 'B',
        label: 'Tahan Kas + Diversifikasi Korelasi Rendah: Naikkan porsi kas 40% & tetap pegang Kesehatan/Telco',
        timingLabel: 'Perisai Kas 40%',
        stance: 'barbell_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Kas bertindak sebagai bantalan drawdown sekaligus amunisi psikologis agar tidak panik menjual saham berkualitas di dasar.',
        actionPlaybookRule: 'Cadangan kas selama rezim risk-off menurunkan korelasi portofolio secara nyata.',
        linkedTheoryId: 'theory-1691',
        targetSectorIds: ['ro-health', 'ro-telco'],
        baseMonthlyReturnsPct: [0.8, 1.0, 1.1, 0.9, 0.6, 0.5, 0.8, 1.2, 1.6, 1.8, 1.7, 1.5],
        baseSlippagePct: 0.2,
        disciplineScore: 89,
      },
      {
        id: 'ro-act-c',
        code: 'C',
        label: 'Tahan Penuh Big Caps Tanpa Pengaman: Membiarkan seluruh posisi menelan drawdown penuh M01–M08',
        timingLabel: 'Pasif Tahan Badai',
        stance: 'late_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Meski pada akhirnya pulih di akhir tahun, drawdown dalam menguji emosi dan sering memicu panic sell tepat di titik terendah M07–M08.',
        actionPlaybookRule: 'Tanpa penyeimbang defensif, risiko salah mengambil keputusan emosional meningkat tajam.',
        linkedTheoryId: 'theory-0541',
        targetSectorIds: ['ro-bank'],
        baseMonthlyReturnsPct: [-2.8, -3.2, -3.6, -2.1, -1.8, -2.4, -1.5, -0.4, 1.8, 2.6, 2.2, 1.9],
        baseSlippagePct: 0.25,
        disciplineScore: 50,
      },
      {
        id: 'ro-act-d',
        code: 'D',
        label: 'Tangkap Pisau High-Beta di M04–M06: Pakai margin memborong saham teknologi saat net sell asing puncak',
        timingLabel: 'Average Down Agresif',
        stance: 'chase_peak',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membeli terlalu cepat dengan risiko tinggi ketika arus likuiditas asing masih keluar memaksa kerugian besar beruntun sebelum titik balik tiba.',
        actionPlaybookRule: 'Jangan pernah menggunakan leverage atau averaging down agresif saat outflow institusi masih meningkat.',
        linkedTheoryId: 'theory-0831',
        targetSectorIds: ['ro-tech'],
        baseMonthlyReturnsPct: [0.0, 0.0, 0.0, -3.8, -4.6, -5.2, -4.1, -2.3, -0.6, 0.8, 1.2, 0.9],
        baseSlippagePct: 0.85,
        disciplineScore: 11,
      },
    ],
  },
  {
    id: 'rotation-index-rebalance',
    title: 'Rebalancing Indeks Global (MSCI/FTSE) & Efek Akhir Tahun',
    shortTitle: 'Rebalancing Indeks Global',
    macroTag: 'Arus Pasif · Distorsi Likuiditas',
    regimeContext: 'Inklusi/Eksklusi Indeks & Window Dressing',
    difficulty: 'LANJUTAN',
    defaultFocusedSectorId: 'idx-msci',
    defaultParams: {
      foreignFlowIntensityPct: 115,
      retailFomoSpeedPct: 125,
    },
    whySummary:
      'Dana indeks pasif global wajib membeli saham yang masuk MSCI/FTSE pada hari efektif berapa pun harganya. Ini memicu lonjakan harga buatan pra-efektif yang kerap dibalikkan setelah arus pasif selesai.',
    actionSummary:
      'Kenali bahwa lonjakan arus pasif bersifat mekanis dan berbatas waktu; manfaatkan likuiditas hari efektif untuk realisasi sebagian keuntungan, bukan mengejar beli di sesi penutupan.',
    phaseDiagnostics: {
      awal_rotasi: {
        title: 'Fase Pra-Efektif (M01–M04): Front-Running Menjelang Pengumuman Resmi',
        whyItHappens:
          'Pemain institusi aktif mengantisipasi kandidat inklusi indeks jauh sebelum pengumuman resmi, mengangkat momentum saham kandidat lebih awal.',
        whatActionToTake:
          'Fokus pada emiten berfundamental kuat dengan peluang inklusi nyata, bukan sekadar rumor spekulatif tanpa likuiditas.',
        linkedTheoryId: 'theory-1591',
      },
      puncak_divergensi: {
        title: 'Fase Efektif (M05–M08): Lonjakan Volume Pasif vs Aksi Profit Taking',
        whyItHappens:
          'ETF dan reksa dana indeks mengeksekusi pembelian mekanis besar-besaran tepat di penutupan tanggal efektif. Ritel ikut mengejar lonjakan tersebut sementara trader aktif menjual ke arus pasif.',
        whatActionToTake:
          'Gunakan lonjakan likuiditas hari efektif untuk mengurangi posisi overweight; hindari antre market order saat penutupan.',
        linkedTheoryId: 'theory-0831',
      },
      normalisasi: {
        title: 'Fase Pasca-Efektif (M09–M12): Mean Reversion & Rotasi ke Emiten Ditinggalkan',
        whyItHappens:
          'Begitu pembelian mekanis berhenti, saham yang tadinya melesat cepat mendingin kembali ke nilai fundamental. Sebaliknya saham bagus yang terbuang karena eksklusi mulai pulih.',
        whatActionToTake:
          'Evaluasi ulang emiten fundamental kuat yang sempat tertekan akibat keluarnya arus pasif jangka pendek.',
        linkedTheoryId: 'theory-0761',
      },
    },
    relatedTheoryIds: [
      'theory-1591', // Rebalancing Indeks Global (MSCI/FTSE)
      'theory-0831', // Order Flow & CVD
      'theory-0761', // Premi Likuiditas Kurva Yield
      'theory-0461', // Herding
      'theory-0101', // Mean-Variance Optimization
    ],
    periods: [
      { periodIndex: 1, label: 'M01', phase: 'awal_rotasi', headlineNote: 'Proyeksi analis mulai memetakan kandidat inklusi & eksklusi indeks global.' },
      { periodIndex: 2, label: 'M02', phase: 'awal_rotasi', headlineNote: 'Dana aktif melakukan akumulasi awal pada kandidat unggulan (Big Cap Inklusi).' },
      { periodIndex: 3, label: 'M03', phase: 'awal_rotasi', headlineNote: 'Saham yang diperkirakan keluar indeks mulai melemah akibat antisipasi jual.' },
      { periodIndex: 4, label: 'M04', phase: 'awal_rotasi', headlineNote: 'Pengumuman resmi rilis; gap momentum kandidat inklusi melebar tajam.' },
      { periodIndex: 5, label: 'M05', phase: 'puncak_divergensi', headlineNote: 'Spekulasi ritel memuncak menjelang tanggal efektif rebalancing.' },
      { periodIndex: 6, label: 'M06', phase: 'puncak_divergensi', headlineNote: 'TANGGAL EFEKTIF: Lonjakan volume mekanis ETF pasif disambut profit taking institusi aktif.' },
      { periodIndex: 7, label: 'M07', phase: 'puncak_divergensi', headlineNote: 'Arus beli paksa selesai; momentum saham inklusi langsung mendingin.' },
      { periodIndex: 8, label: 'M08', phase: 'puncak_divergensi', headlineNote: 'Divergensi tajam antara pembeli terlambat vs harga wajar fundamental.' },
      { periodIndex: 9, label: 'M09', phase: 'normalisasi', headlineNote: 'Emiten eksklusi berfundamental sehat mulai bangkit di kuadran Improving.' },
      { periodIndex: 10, label: 'M10', phase: 'normalisasi', headlineNote: 'Window dressing akhir tahun mengangkat kembali saham Big Cap inti.' },
      { periodIndex: 11, label: 'M11', phase: 'normalisasi', headlineNote: 'Likuiditas pasar kembali normal sejajar proyeksi laba kuartal depan.' },
      { periodIndex: 12, label: 'M12', phase: 'normalisasi', headlineNote: 'Pelajaran: arus indeks pasif menciptakan peluang likuiditas, bukan kenaikan permanen.' },
    ],
    sectors: [
      {
        id: 'idx-msci',
        code: 'INCLUSION',
        name: 'Kandidat Inklusi Indeks',
        cycleGroup: 'Index Heavyweight',
        colorHex: '#059669',
        roleSummary: 'Melesat menjelang tanggal efektif karena pembelian wajib dana pasif.',
        points: buildOrbitPoints(Math.PI * 0.68, 7.4, 6.8, 94, 0.78, 1.25),
      },
      {
        id: 'idx-bank',
        code: 'IDXFIN',
        name: 'Big Cap Inti',
        cycleGroup: 'Index Heavyweight',
        colorHex: '#0284c7',
        roleSummary: 'Penerima arus stabil saat window dressing akhir tahun.',
        points: buildOrbitPoints(Math.PI * 0.38, 4.9, 4.4, 60, 0.65, 0.85),
      },
      {
        id: 'idx-excl',
        code: 'EXCLUSION',
        name: 'Tertekan Eksklusi Indeks',
        cycleGroup: 'Komoditas & Inflasi',
        colorHex: '#d97706',
        roleSummary: 'Terjual mekanis menjelang efektif lalu kerap memantul setelah tekanan habis.',
        points: buildOrbitPoints(Math.PI * 1.48, 6.6, 6.0, -76, 0.85, 1.08),
      },
      {
        id: 'idx-infra',
        code: 'IDXINFRA',
        name: 'Infrastruktur & Utilitas',
        cycleGroup: 'Defensif',
        colorHex: '#7c3aed',
        roleSummary: 'Relatif tidak terdampak gejolak mekanis jangka pendek.',
        points: buildOrbitPoints(Math.PI * 1.78, 4.6, 4.2, 42, 0.7, 0.72),
      },
      {
        id: 'idx-mid',
        code: 'MIDCAP',
        name: 'Mid-Cap Spekulatif',
        cycleGroup: 'Siklus Awal',
        colorHex: '#dc2626',
        roleSummary: 'Sering terbawa rumor sesaat namun cepat kehilangan likuiditas pasca-rilis.',
        points: buildOrbitPoints(Math.PI * 1.02, 7.0, 6.4, 70, 0.92, 1.15),
      },
    ],
    actions: [
      {
        id: 'idx-act-a',
        code: 'A',
        label: 'Playbook Likuiditas Indeks: Jual sebagian inklusi di hari efektif (M06) & lirik eksklusi sehat di M09',
        timingLabel: 'Jual Arus Pasif',
        stance: 'proactive_rotate',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memanfaatkan lonjakan likuiditas paksa untuk keluar tanpa slippage sekaligus membeli kembali diskon sementara pada emiten eksklusi berkualitas.',
        actionPlaybookRule: 'Arus beli paksa MSCI/FTSE bersifat sementara; gunakan hari efektif sebagai likuiditas keluar atau evaluasi ulang.',
        linkedTheoryId: 'theory-1591',
        targetSectorIds: ['idx-msci', 'idx-excl'],
        baseMonthlyReturnsPct: [2.4, 3.1, 3.8, 3.4, 2.9, 2.6, 1.2, 0.8, 1.9, 2.4, 1.8, 1.5],
        baseSlippagePct: 0.25,
        disciplineScore: 96,
      },
      {
        id: 'idx-act-b',
        code: 'B',
        label: 'Fokus Big Cap Inti: Hindari spekulasi rumor & tetap pegang saham inti berlikuiditas tinggi',
        timingLabel: 'Inti Stabil',
        stance: 'barbell_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Menghindari volatilitas dua arah dari distorsi indeks pasif sambil menikmati dorongan window dressing stabil.',
        actionPlaybookRule: 'Jika tidak mengikuti kalender rebalancing secara presisi, fokus pada emiten inti jauh lebih aman.',
        linkedTheoryId: 'theory-0101',
        targetSectorIds: ['idx-bank', 'idx-infra'],
        baseMonthlyReturnsPct: [1.1, 1.3, 1.4, 1.2, 1.0, 1.2, 0.8, 0.7, 1.1, 1.8, 1.6, 1.4],
        baseSlippagePct: 0.2,
        disciplineScore: 86,
      },
      {
        id: 'idx-act-c',
        code: 'C',
        label: 'Tahan Penuh Emiten Inklusi Pasca-M06: Yakin lonjakan harga akan terus berlangsung tanpa henti',
        timingLabel: 'Lupa Mean Reversion',
        stance: 'late_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Mengira arus beli mekanis akan permanen membuat keuntungan tergerus ketika pembeli pasif selesai mengeksekusi kuota.',
        actionPlaybookRule: 'Bedakan kenaikan berbasis laba fundamental dengan kenaikan karena pembelian kuota indeks.',
        linkedTheoryId: 'theory-0761',
        targetSectorIds: ['idx-msci'],
        baseMonthlyReturnsPct: [1.5, 2.0, 2.6, 2.2, 1.8, 1.4, -2.6, -2.9, -1.5, -0.4, 0.6, 0.9],
        baseSlippagePct: 0.45,
        disciplineScore: 44,
      },
      {
        id: 'idx-act-d',
        code: 'D',
        label: 'Hajar Kanan di Closing Hari Efektif (M06): Beli penuh kandidat inklusi saat volume puncak berita',
        timingLabel: 'Beli Puncak Pasif',
        stance: 'chase_peak',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membeli bersamaan dengan antrean akhir ETF pasif menjamin harga masuk paling mahal sebelum mean reversion menekan harga di M07–M09.',
        actionPlaybookRule: 'Jangan pernah memasang order beli agresif pada lelang penutupan hari efektif rebalancing indeks.',
        linkedTheoryId: 'theory-0831',
        targetSectorIds: ['idx-mid', 'idx-msci'],
        baseMonthlyReturnsPct: [0.0, 0.0, 0.0, 0.0, 0.0, -2.1, -4.5, -3.9, -2.4, -0.8, 0.3, 0.5],
        baseSlippagePct: 1.05,
        disciplineScore: 12,
      },
    ],
  },
];

export function getSectorRotationScenarioById(id: string): SectorRotationScenario {
  return SECTOR_ROTATION_SCENARIOS.find((s) => s.id === id) ?? SECTOR_ROTATION_SCENARIOS[0];
}

export function computeSectorRotationSimulation(
  scenario: SectorRotationScenario,
  selectedActionId: string | null,
  params: RotationSandboxParams
): SectorRotationSimulationOutput {
  const foreignScale = clamp(params.foreignFlowIntensityPct, 40, 160) / 100;
  const retailScale = clamp(params.retailFomoSpeedPct, 20, 160) / 100;

  const simulatedSectors: SimulatedSectorTrack[] = scenario.sectors.map((sec) => {
    let fCum = 0;
    let rCum = 0;
    const points: SimulatedSectorPoint[] = sec.points.map((pt) => {
      // Scale distance from (100,100) by macro foreign flow intensity; retail overshoot bends momentum late
      const ratioOffset = (pt.rsRatio - 100) * (0.72 + 0.28 * foreignScale);
      const momOffset =
        (pt.rsMomentum - 100) * (0.72 + 0.28 * foreignScale) +
        (pt.periodIndex >= 5 && pt.periodIndex <= 8 ? (retailScale - 1) * 1.4 : 0);

      const rsRatio = round1(clamp(100 + ratioOffset, 90.5, 109.5));
      const rsMomentum = round1(clamp(100 + momOffset, 90.5, 109.5));
      const foreignFlow = Math.round(clamp(pt.foreignFlow * foreignScale, -100, 100));
      const retailFlow = Math.round(clamp(pt.retailFlow * retailScale, -100, 100));
      fCum += foreignFlow;
      rCum += retailFlow;

      return {
        ...pt,
        rsRatio,
        rsMomentum,
        foreignFlow,
        retailFlow,
        periodReturnPct: round1(pt.periodReturnPct * (0.65 + 0.35 * foreignScale)),
        quadrant: classifyRotationQuadrant(rsRatio, rsMomentum),
        foreignCumFlow: fCum,
        retailCumFlow: rCum,
      };
    });
    return { sector: sec, points };
  });

  let mForeignCum = 0;
  let mRetailCum = 0;
  const marketFlows: SimulatedMarketFlowPoint[] = scenario.periods.map((p, idx) => {
    const fAvg = Math.round(
      simulatedSectors.reduce((acc, s) => acc + s.points[idx].foreignFlow, 0) /
        simulatedSectors.length
    );
    const rAvg = Math.round(
      simulatedSectors.reduce((acc, s) => acc + s.points[idx].retailFlow, 0) /
        simulatedSectors.length
    );
    mForeignCum += fAvg;
    mRetailCum += rAvg;
    return {
      periodIndex: p.periodIndex,
      label: p.label,
      phase: p.phase,
      headlineNote: p.headlineNote,
      foreignNetFlow: fAvg,
      retailNetFlow: rAvg,
      foreignCumFlow: mForeignCum,
      retailCumFlow: mRetailCum,
      divergenceGap: rAvg - fAvg,
    };
  });

  const evaluations: SimulatedRotationActionEval[] = scenario.actions.map((act) => {
    const slippagePct =
      Math.round(
        (act.baseSlippagePct +
          (act.stance === 'chase_peak' ? Math.max(0, retailScale - 0.8) * 0.65 : 0)) *
          100
      ) / 100;

    let equity = 100;
    let peakEquity = 100;
    let maxDd = 0;

    const monthlyCurvePct = act.baseMonthlyReturnsPct.map((baseRet, idx) => {
      let adjRet = baseRet;
      if (act.stance === 'proactive_rotate') {
        adjRet = baseRet * (0.7 + 0.3 * foreignScale);
      } else if (act.stance === 'barbell_confirm') {
        adjRet = baseRet * (0.8 + 0.2 * foreignScale);
      } else if (act.stance === 'late_hold') {
        adjRet = baseRet * (0.85 + 0.15 * foreignScale) - (retailScale - 1) * 0.25;
      } else if (act.stance === 'chase_peak') {
        // Stronger foreign rotation + faster retail FOMO deepens peak chasing pain
        adjRet = baseRet < 0 ? baseRet * (0.65 + 0.35 * retailScale) * (0.8 + 0.2 * foreignScale) : baseRet;
      }

      // Apply rotation slippage primarily on active entry/transition month
      if (idx === 0 && act.stance !== 'chase_peak') {
        adjRet -= slippagePct * 0.5;
      } else if (idx === 5) {
        adjRet -= slippagePct * (act.stance === 'chase_peak' ? 1.0 : 0.5);
      }

      equity *= 1 + adjRet / 100;
      if (equity > peakEquity) peakEquity = equity;
      const dd = ((peakEquity - equity) / peakEquity) * 100;
      if (dd > maxDd) maxDd = dd;

      return {
        label: scenario.periods[idx]?.label ?? `M${String(idx + 1).padStart(2, '0')}`,
        cumReturnPct: round1(equity - 100),
      };
    });

    const netReturnPct = monthlyCurvePct[monthlyCurvePct.length - 1]?.cumReturnPct ?? 0;

    return {
      action: act,
      monthlyCurvePct,
      netReturnPct,
      slippagePct,
      maxDrawdownPct: round1(maxDd),
      effectiveOutcome: act.outcome,
    };
  });

  const optimalEvaluation =
    evaluations.find((e) => e.action.outcome === 'optimal') ?? evaluations[0];
  const trapEvaluation =
    evaluations.find((e) => e.action.outcome === 'trap') ??
    evaluations[evaluations.length - 1];
  const selectedEvaluation =
    evaluations.find((e) => e.action.id === selectedActionId) ?? optimalEvaluation;

  return {
    simulatedSectors,
    marketFlows,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgePct: round1(optimalEvaluation.netReturnPct - trapEvaluation.netReturnPct),
  };
}

export function createDefaultSectorRotationLabState(): SectorRotationLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, SectorRotationCaseProgress> = {};
  for (const s of SECTOR_ROTATION_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      playheadIndex: 6, // Start mid-cycle so users see comet tails + active divergence immediately
      focusedSectorId: s.defaultFocusedSectorId,
      selectedActionId: null,
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: SECTOR_ROTATION_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadSectorRotationLabState(): SectorRotationLabLocalState {
  const fallback = createDefaultSectorRotationLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(SECTOR_ROTATION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SectorRotationLabLocalState>;
    const merged: Record<string, SectorRotationCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of SECTOR_ROTATION_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          merged[s.id] = {
            scenarioId: s.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 1, s.periods.length)
                : fallback.scenarios[s.id].playheadIndex,
            focusedSectorId:
              typeof entry.focusedSectorId === 'string' &&
              s.sectors.some((sec) => sec.id === entry.focusedSectorId)
                ? entry.focusedSectorId
                : s.defaultFocusedSectorId,
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              s.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            params: {
              foreignFlowIntensityPct:
                typeof entry.params?.foreignFlowIntensityPct === 'number'
                  ? clamp(entry.params.foreignFlowIntensityPct, 40, 160)
                  : s.defaultParams.foreignFlowIntensityPct,
              retailFomoSpeedPct:
                typeof entry.params?.retailFomoSpeedPct === 'number'
                  ? clamp(entry.params.retailFomoSpeedPct, 20, 160)
                  : s.defaultParams.retailFomoSpeedPct,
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

export function saveSectorRotationLabState(state: SectorRotationLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SECTOR_ROTATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function updateRotationPlayhead(
  state: SectorRotationLabLocalState,
  scenarioId: string,
  playheadIndex: number
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const existing = state.scenarios[s.id] ?? createDefaultSectorRotationLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        playheadIndex: clamp(Math.round(playheadIndex), 1, s.periods.length),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSectorRotationLabState(next);
  return next;
}

export function updateRotationFocusedSector(
  state: SectorRotationLabLocalState,
  scenarioId: string,
  sectorId: string
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const existing = state.scenarios[s.id] ?? createDefaultSectorRotationLabState().scenarios[s.id];
  const validSectorId = s.sectors.some((sec) => sec.id === sectorId)
    ? sectorId
    : s.defaultFocusedSectorId;
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        focusedSectorId: validSectorId,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSectorRotationLabState(next);
  return next;
}

export function recordRotationActionChoice(
  state: SectorRotationLabLocalState,
  scenarioId: string,
  actionId: string
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const existing = state.scenarios[s.id] ?? createDefaultSectorRotationLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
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
  saveSectorRotationLabState(next);
  return next;
}

export function updateRotationParams(
  state: SectorRotationLabLocalState,
  scenarioId: string,
  patch: Partial<RotationSandboxParams>
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const existing = state.scenarios[s.id] ?? createDefaultSectorRotationLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        ...existing,
        params: {
          foreignFlowIntensityPct: clamp(
            patch.foreignFlowIntensityPct ?? existing.params.foreignFlowIntensityPct,
            40,
            160
          ),
          retailFomoSpeedPct: clamp(
            patch.retailFomoSpeedPct ?? existing.params.retailFomoSpeedPct,
            20,
            160
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSectorRotationLabState(next);
  return next;
}

export function updateRotationReflection(
  state: SectorRotationLabLocalState,
  scenarioId: string,
  note: string
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const existing = state.scenarios[s.id] ?? createDefaultSectorRotationLabState().scenarios[s.id];
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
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
  saveSectorRotationLabState(next);
  return next;
}

export function resetRotationScenario(
  state: SectorRotationLabLocalState,
  scenarioId: string
): SectorRotationLabLocalState {
  const s = getSectorRotationScenarioById(scenarioId);
  const now = new Date().toISOString();
  const next: SectorRotationLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [s.id]: {
        scenarioId: s.id,
        playheadIndex: 6,
        focusedSectorId: s.defaultFocusedSectorId,
        selectedActionId: null,
        params: { ...s.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveSectorRotationLabState(next);
  return next;
}
