import { DOMAINS_PART_1 } from './investmentTheoriesPart1.ts';
import { DOMAINS_PART_2 } from './investmentTheoriesPart2.ts';
import { DOMAINS_PART_3 } from './investmentTheoriesPart3.ts';
import { DOMAINS_PART_4 } from './investmentTheoriesPart4.ts';
import {
  CHART_LABELS,
  CHART_SLIDERS,
  type CompactDomain,
  type CompactPillar,
} from './investmentTheoriesPresets.ts';
import type {
  InvestmentTheory,
  TheoryChartKind,
  TheoryDifficulty,
  TheoryDomainId,
  TheoryDomainMeta,
  TheoryProgressState,
  TheoryQuizItem,
  TheorySliderSpec,
} from './investmentTheoriesTypes.ts';

interface AnalyticalLens {
  id: string;
  tag: string;
  titleSuffix: string;
  enSuffix: string;
  subtopicSuffix: string;
  diffShift: 0 | 1 | -1;
  summaryPrefix: string;
  intuitionNote: string;
  idxSuffix: string;
  assumptionFocus: string;
  limitationFocus: string;
  sliderShift: number;
  quizPrompt: (title: string) => string;
  quizFocus: string;
}

const DIFF_ORDER: TheoryDifficulty[] = ['PEMULA', 'MENENGAH', 'LANJUTAN'];

function shiftDifficulty(base: TheoryDifficulty, delta: -1 | 0 | 1): TheoryDifficulty {
  const idx = DIFF_ORDER.indexOf(base);
  const next = Math.max(0, Math.min(DIFF_ORDER.length - 1, idx + delta));
  return DIFF_ORDER[next];
}

const ANALYTICAL_LENSES: AnalyticalLens[] = [
  {
    id: 'core',
    tag: 'Inti',
    titleSuffix: '',
    enSuffix: '',
    subtopicSuffix: '',
    diffShift: 0,
    summaryPrefix: '',
    intuitionNote: '',
    idxSuffix: '',
    assumptionFocus: 'Data pasar dan laporan keuangan tersedia akurat tanpa bias keterlambatan.',
    limitationFocus: 'Hasil sensitif terhadap perubahan rezim pasar dan asumsi input utama.',
    sliderShift: 0,
    quizPrompt: (t) => `Apa inti penerapan konsep "${t}" dalam pengambilan keputusan investasi?`,
    quizFocus: 'Menerapkan kerangka dasar secara konsisten dan terukur.',
  },
  {
    id: 'calibration',
    tag: 'Kalibrasi',
    titleSuffix: ' — Kalibrasi Empiris & Estimasi',
    enSuffix: ' (Empirical Calibration)',
    subtopicSuffix: ' · Kalibrasi',
    diffShift: 1,
    summaryPrefix: 'Fokus estimasi parameter historis dan penyesuaian sampel pada ',
    intuitionNote: 'Parameter yang baik menstabilkan keputusan saat data historis terbatas.',
    idxSuffix: ' Di BEI, estimasi biasanya memakai jendela bergulir 3–5 tahun untuk mengurangi noise likuiditas.',
    assumptionFocus: 'Distribusi historis cukup representatif sebagai titik awal estimasi ke depan.',
    limitationFocus: 'Kesalahan estimasi input (estimation error) dapat memicu bobot ekstrem.',
    sliderShift: 0.14,
    quizPrompt: (t) => `Mengapa kalibrasi empiris penting saat memakai "${t}"?`,
    quizFocus: 'Menekan kesalahan estimasi parameter agar sinyal lebih stabil.',
  },
  {
    id: 'stress',
    tag: 'Stress Test',
    titleSuffix: ' — Sensitivitas & Stress Test',
    enSuffix: ' (Stress Testing)',
    subtopicSuffix: ' · Uji Tekanan',
    diffShift: 1,
    summaryPrefix: 'Menguji daya tahan asumsi di bawah guncangan suku bunga, inflasi, dan likuiditas pada ',
    intuitionNote: 'Simulasi skenario ekstrem memperlihatkan titik rapuh sebelum modal riil terkena dampak.',
    idxSuffix: ' Pengujian mencakup rezim tekanan seperti kenaikan BI-Rate mendadak atau arus keluar asing di LQ45.',
    assumptionFocus: 'Hubungan antar variabel dapat menjadi non-linear saat terjadi guncangan ekor (tail shock).',
    limitationFocus: 'Skenario historis tidak menjamin seluruh bentuk krisis baru tertangkap.',
    sliderShift: -0.18,
    quizPrompt: (t) => `Apa tujuan utama melakukan stress test pada model "${t}"?`,
    quizFocus: 'Mengukur kerentanan hasil ketika asumsi pasar memburuk ekstrem.',
  },
  {
    id: 'idx',
    tag: 'Studi BEI',
    titleSuffix: ' — Implementasi Pasar Indonesia (BEI/IHSG)',
    enSuffix: ' (IDX Implementation)',
    subtopicSuffix: ' · Aplikasi BEI',
    diffShift: 0,
    summaryPrefix: 'Adaptasi lokal memperhitungkan lot, fraksi harga, biaya transaksi, pajak, dan likuiditas BEI untuk ',
    intuitionNote: 'Teori global perlu disesuaikan dengan mikrostruktur dan regulasi domestik agar realistis.',
    idxSuffix: ' Perhitungkan pajak jual final 0,1%, ukuran 1 lot = 100 lembar, serta batas ARA/ARB yang berlaku.',
    assumptionFocus: 'Likuiditas saham memenuhi standar eksekusi minimum portofolio ritel maupun institusi.',
    limitationFocus: 'Saham lapis tiga dengan bid-ask lebar dapat menggerus keunggulan teoretis.',
    sliderShift: 0.08,
    quizPrompt: (t) => `Faktor lokal apa yang wajib diperhitungkan saat menerapkan "${t}" di BEI?`,
    quizFocus: 'Biaya transaksi, pajak jual, ukuran lot, dan likuiditas antrean.',
  },
  {
    id: 'volatility',
    tag: 'Rezim Tinggi',
    titleSuffix: ' — Perilaku Rezim Volatilitas Tinggi',
    enSuffix: ' (High-Volatility Regime)',
    subtopicSuffix: ' · Volatilitas',
    diffShift: 1,
    summaryPrefix: 'Dinamika dan koreksi posisi saat volatilitas implisit serta korelasi lintas aset melonjak pada ',
    intuitionNote: 'Saat pasar cemas, korelasi cenderung mendekati satu sehingga diversifikasi biasa melemah.',
    idxSuffix: ' Pantau lonjakan rentang harian IHSG dan pelebaran spread bid-ask sebelum memperbesar eksposur.',
    assumptionFocus: 'Volatilitas bersifat mengelompok (clustered) sehingga periode gejolak cenderung berlanjut.',
    limitationFocus: 'Sinyal rata-rata bisa terlambat beradaptasi saat pergeseran rezim terjadi tiba-tiba.',
    sliderShift: 0.24,
    quizPrompt: (t) => `Apa risiko utama "${t}" ketika pasar memasuki rezim volatilitas tinggi?`,
    quizFocus: 'Korelasi antar aset naik dan slippage eksekusi melebar drastis.',
  },
  {
    id: 'cross-asset',
    tag: 'Lintas Aset',
    titleSuffix: ' — Komparasi Lintas Kelas Aset',
    enSuffix: ' (Cross-Asset Lens)',
    subtopicSuffix: ' · Lintas Aset',
    diffShift: 0,
    summaryPrefix: 'Membandingkan efisiensi hasil dan risiko antara saham, SBN/Sukuk, emas, dan kas melalui ',
    intuitionNote: 'Perspektif lintas aset membantu menilai biaya peluang secara jujur.',
    idxSuffix: ' Selalu bandingkan premi hasil terhadap imbal hasil SBN ritel atau obligasi negara 10 tahun bebas gagal bayar lokal.',
    assumptionFocus: 'Arus kas dan profil risiko tiap kelas aset disetarakan pada horizon evaluasi sama.',
    limitationFocus: 'Perbedaan perlakuan pajak final dan likuiditas antar instrumen memengaruhi hasil bersih.',
    sliderShift: -0.1,
    quizPrompt: (t) => `Mengapa komparasi lintas aset memperkuat analisis "${t}"?`,
    quizFocus: 'Memastikan imbal hasil sebanding dengan biaya peluang aset bebas risiko.',
  },
  {
    id: 'behavioral-trap',
    tag: 'Bias & Jebakan',
    titleSuffix: ' — Bias Perilaku & Kegagalan Asumsi',
    enSuffix: ' (Behavioral Pitfalls)',
    subtopicSuffix: ' · Psikologi',
    diffShift: 0,
    summaryPrefix: 'Mengidentifikasi bias kognitif dan jebakan interpretasi umum yang merusak efektivitas ',
    intuitionNote: 'Sebagian besar kegagalan strategi berasal dari eksekusi emosional, bukan kelemahan rumus.',
    idxSuffix: ' Catat alasan masuk secara tertulis sebelum order agar terhindar dari FOMO dan anchoring harga masa lalu.',
    assumptionFocus: 'Investor cenderung rasional terbatas dan rentan terhadap loss aversion saat rugi.',
    limitationFocus: 'Mengenali bias secara teori tidak otomatis menghapus pengaruhnya tanpa aturan baku.',
    sliderShift: -0.22,
    quizPrompt: (t) => `Bagaimana cara memitigasi kegagalan perilaku saat memakai "${t}"?`,
    quizFocus: 'Menerapkan checklist objektif dan batas risiko sebelum emosi muncul.',
  },
  {
    id: 'risk-integration',
    tag: 'Manajemen Risiko',
    titleSuffix: ' — Integrasi Anggaran Risiko & Sizing',
    enSuffix: ' (Risk Budgeting)',
    subtopicSuffix: ' · Risk Control',
    diffShift: 1,
    summaryPrefix: 'Menerjemahkan sinyal menjadi ukuran posisi terukur berdasarkan batas drawdown pada ',
    intuitionNote: 'Sinyal terbaik tetap bisa menghancurkan modal bila ukuran taruhannya terlalu besar.',
    idxSuffix: ' Terapkan batas risiko per posisi (misalnya 0,5%–2% ekuitas) dan plafon konsentrasi per sektor BEI.',
    assumptionFocus: 'Kerugian maksimum portofolio dibatasi sebelum posisi dibuka.',
    limitationFocus: 'Risiko gap pembukaan dapat menembus level stop-loss yang direncanakan.',
    sliderShift: 0.19,
    quizPrompt: (t) => `Mengapa sinyal dari "${t}" wajib dipasangkan dengan position sizing?`,
    quizFocus: 'Untuk menjaga kelangsungan modal saat serangkaian prediksi meleset.',
  },
  {
    id: 'validation',
    tag: 'Validasi',
    titleSuffix: ' — Validasi Backtest & Uji Out-of-Sample',
    enSuffix: ' (Out-of-Sample Validation)',
    subtopicSuffix: ' · Backtest',
    diffShift: 1,
    summaryPrefix: 'Mencegah overfitting melalui pemisahan data latih-uji dan pengujian walk-forward pada ',
    intuitionNote: 'Strategi yang tangguh tetap bekerja baik saat parameter digeser sedikit pada data baru.',
    idxSuffix: ' Sertakan saham yang sudah delisting bila tersedia agar uji historis BEI bebas survivorship bias.',
    assumptionFocus: 'Uji dijalankan tanpa look-ahead bias atas tanggal rilis laporan keuangan.',
    limitationFocus: 'Optimasi terlalu rapat pada masa lalu cenderung menurun di masa depan.',
    sliderShift: -0.06,
    quizPrompt: (t) => `Apa tujuan pengujian out-of-sample pada kerangka "${t}"?`,
    quizFocus: 'Memastikan keunggulan nyata dan bukan kebetulan overfitting historis.',
  },
  {
    id: 'execution',
    tag: 'Aturan Disiplin',
    titleSuffix: ' — Panduan Eksekusi & Tata Kelola Disiplin',
    enSuffix: ' (Execution Playbook)',
    subtopicSuffix: ' · Playbook',
    diffShift: -1,
    summaryPrefix: 'Langkah operasional berulang mulai dari screening, entri, pemantauan, hingga evaluasi untuk ',
    intuitionNote: 'Proses sederhana yang dijalankan konsisten mengalahkan teori rumit yang tak pernah dipraktikkan.',
    idxSuffix: ' Jadwalkan evaluasi mingguan/bulanan terstruktur serta tinjau ulang bobot saat laporan kuartalan rilis.',
    assumptionFocus: 'Investor memiliki jurnal evaluasi tertulis untuk melacak kesesuaian eksekusi.',
    limitationFocus: 'Disiplin aturan membutuhkan penyesuaian berkala bila fundamental berubah permanen.',
    sliderShift: 0.04,
    quizPrompt: (t) => `Ciri utama playbook eksekusi yang baik untuk "${t}" adalah?`,
    quizFocus: 'Aturan jelas, dapat diulang, terukur, dan dievaluasi secara berkala.',
  },
];

function buildAdjustedSliders(chartKind: TheoryChartKind, shiftRatio: number, seed: number): TheorySliderSpec[] {
  const base = CHART_SLIDERS[chartKind];
  return base.map((spec, idx) => {
    const directional = (idx % 2 === 0 ? 1 : -1) * shiftRatio + Math.sin(seed * 0.37 + idx * 1.4) * 0.09;
    const raw = spec.defaultValue + (spec.max - spec.min) * directional;
    const snapped = Math.round(raw / spec.step) * spec.step;
    const clamped = Math.max(spec.min, Math.min(spec.max, Number(snapped.toFixed(4))));
    return { ...spec, defaultValue: clamped };
  });
}

function buildQuiz(
  pillar: CompactPillar,
  lens: AnalyticalLens,
  domainLabel: string,
  seed: number
): TheoryQuizItem {
  const correctText =
    lens.id === 'core'
      ? pillar.summary
      : `${lens.quizFocus} (${pillar.subtopic})`;
  const distractors = [
    'Mengabaikan seluruh risiko dan selalu memakai leverage penuh tanpa batas drawdown.',
    'Menganggap harga historis pasti selalu berulang persis tanpa perubahan rezim makro.',
    'Mengambil keputusan semata-mata berdasarkan rumor tanpa verifikasi data dan biaya.',
  ];
  const answerIndex = seed % 4;
  const options = [...distractors];
  options.splice(answerIndex, 0, correctText);

  return {
    question: lens.quizPrompt(pillar.title),
    options,
    answerIndex,
    explanation: `${pillar.title} (${pillar.author}, ${pillar.year}) dalam domain ${domainLabel}: ${pillar.intuition}${lens.intuitionNote ? ` ${lens.intuitionNote}` : ''}`,
  };
}

const RAW_DOMAINS: CompactDomain[] = [
  ...DOMAINS_PART_1,
  ...DOMAINS_PART_2,
  ...DOMAINS_PART_3,
  ...DOMAINS_PART_4,
];

function generateCatalog(): {
  domains: TheoryDomainMeta[];
  theories: InvestmentTheory[];
} {
  const theories: InvestmentTheory[] = [];
  const domains: TheoryDomainMeta[] = [];

  RAW_DOMAINS.forEach((domain) => {
    const domainStartCount = theories.length;

    domain.pillars.forEach((pillar, pillarIdx) => {
      const chartKind: TheoryChartKind = pillar.chart ?? domain.defaultChartKind;
      const refs = pillar.refs && pillar.refs.length > 0 ? pillar.refs : domain.defaultRefs;

      ANALYTICAL_LENSES.forEach((lens, lensIdx) => {
        const index = theories.length + 1;
        const seed = domain.order * 100 + pillarIdx * 10 + lensIdx;
        const padded = String(index).padStart(4, '0');
        const id = `theory-${padded}`;
        const code = lensIdx === 0 ? pillar.code : `${pillar.code}-L${lensIdx}`;
        const title = `${pillar.title}${lens.titleSuffix}`;
        const englishTitle = `${pillar.en}${lens.enSuffix}`;
        const summary = lensIdx === 0 ? pillar.summary : `${lens.summaryPrefix}${pillar.title}. ${pillar.summary}`;
        const intuition = lens.intuitionNote ? `${pillar.intuition} ${lens.intuitionNote}` : pillar.intuition;
        const idxExample = `${pillar.idx}${lens.idxSuffix}`;

        theories.push({
          id,
          index,
          code,
          domainId: domain.id as TheoryDomainId,
          domainLabel: domain.shortLabel,
          subtopic: `${pillar.subtopic}${lens.subtopicSuffix}`,
          title,
          englishTitle,
          difficulty: shiftDifficulty(pillar.diff, lens.diffShift),
          author: pillar.author,
          year: pillar.year,
          summary,
          intuition,
          formula: pillar.formula,
          variablesNote: pillar.vars,
          idxExample,
          assumptions: [
            pillar.vars,
            lens.assumptionFocus,
            `Diterapkan dalam konteks ${domain.shortLabel} (${pillar.subtopic}).`,
          ],
          limitations: [
            lens.limitationFocus,
            'Kinerja historis maupun simulasi edukatif tidak menjamin hasil masa depan.',
          ],
          chartKind,
          chartTitle: CHART_LABELS[chartKind],
          sliders: buildAdjustedSliders(chartKind, lens.sliderShift, seed),
          references: refs,
          quiz: buildQuiz(pillar, lens, domain.shortLabel, seed),
        });
      });
    });

    domains.push({
      id: domain.id as TheoryDomainId,
      order: domain.order,
      shortLabel: domain.shortLabel,
      label: domain.label,
      description: domain.description,
      defaultChartKind: domain.defaultChartKind,
      accentHex: domain.accentHex,
      theoryCount: theories.length - domainStartCount,
    });
  });

  return { domains, theories };
}

const CATALOG = generateCatalog();

export const THEORY_DOMAINS: TheoryDomainMeta[] = CATALOG.domains;
export const ALL_INVESTMENT_THEORIES: InvestmentTheory[] = CATALOG.theories;

const THEORY_BY_ID = new Map<string, InvestmentTheory>(
  ALL_INVESTMENT_THEORIES.map((t) => [t.id, t])
);

export function getTheoryById(id: string | null | undefined): InvestmentTheory | undefined {
  if (!id) return undefined;
  return THEORY_BY_ID.get(id);
}

export interface TheoryFilterOptions {
  query?: string;
  domainId?: TheoryDomainId | 'ALL';
  difficulty?: TheoryDifficulty | 'ALL';
  chartKind?: TheoryChartKind | 'ALL';
  status?: 'all' | 'mastered' | 'unmastered' | 'bookmarked';
  progress?: TheoryProgressState;
}

export function filterTheories(
  theories: InvestmentTheory[],
  opts: TheoryFilterOptions
): InvestmentTheory[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const masteredSet = new Set(opts.progress?.masteredIds ?? []);
  const bookmarkedSet = new Set(opts.progress?.bookmarkedIds ?? []);

  return theories.filter((t) => {
    if (opts.domainId && opts.domainId !== 'ALL' && t.domainId !== opts.domainId) {
      return false;
    }
    if (opts.difficulty && opts.difficulty !== 'ALL' && t.difficulty !== opts.difficulty) {
      return false;
    }
    if (opts.chartKind && opts.chartKind !== 'ALL' && t.chartKind !== opts.chartKind) {
      return false;
    }
    if (opts.status === 'mastered' && !masteredSet.has(t.id)) {
      return false;
    }
    if (opts.status === 'unmastered' && masteredSet.has(t.id)) {
      return false;
    }
    if (opts.status === 'bookmarked' && !bookmarkedSet.has(t.id)) {
      return false;
    }
    if (q) {
      const hay = `${t.code} ${t.title} ${t.englishTitle} ${t.domainLabel} ${t.subtopic} ${t.author} ${t.summary} ${t.idxExample}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });
}

const PROGRESS_STORAGE_KEY = 'wealthrio.theory-hub.progress.v1';

export const DEFAULT_THEORY_PROGRESS: TheoryProgressState = {
  masteredIds: [],
  bookmarkedIds: [],
  quizCorrectIds: [],
  lastViewedId: null,
  streakDays: 1,
  lastStudyDate: null,
};

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function advanceStreak(prev: TheoryProgressState): TheoryProgressState {
  const today = todayIsoDate();
  if (prev.lastStudyDate === today) return prev;
  if (!prev.lastStudyDate) {
    return { ...prev, lastStudyDate: today, streakDays: 1 };
  }
  const prevMs = Date.parse(`${prev.lastStudyDate}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const diffDays = Math.round((todayMs - prevMs) / 86_400_000);
  const nextStreak = diffDays === 1 ? prev.streakDays + 1 : 1;
  return { ...prev, lastStudyDate: today, streakDays: nextStreak };
}

export function loadTheoryProgress(): TheoryProgressState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_THEORY_PROGRESS };
  }
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEORY_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<TheoryProgressState>;
    return {
      masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
      bookmarkedIds: Array.isArray(parsed.bookmarkedIds) ? parsed.bookmarkedIds : [],
      quizCorrectIds: Array.isArray(parsed.quizCorrectIds) ? parsed.quizCorrectIds : [],
      lastViewedId: typeof parsed.lastViewedId === 'string' ? parsed.lastViewedId : null,
      streakDays: typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays) ? Math.max(1, parsed.streakDays) : 1,
      lastStudyDate: typeof parsed.lastStudyDate === 'string' ? parsed.lastStudyDate : null,
    };
  } catch {
    return { ...DEFAULT_THEORY_PROGRESS };
  }
}

export function saveTheoryProgress(state: TheoryProgressState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function toggleTheoryMastered(state: TheoryProgressState, theoryId: string): TheoryProgressState {
  const exists = state.masteredIds.includes(theoryId);
  const masteredIds = exists
    ? state.masteredIds.filter((id) => id !== theoryId)
    : [...state.masteredIds, theoryId];
  return advanceStreak({ ...state, masteredIds });
}

export function toggleTheoryBookmark(state: TheoryProgressState, theoryId: string): TheoryProgressState {
  const exists = state.bookmarkedIds.includes(theoryId);
  const bookmarkedIds = exists
    ? state.bookmarkedIds.filter((id) => id !== theoryId)
    : [...state.bookmarkedIds, theoryId];
  return { ...state, bookmarkedIds };
}

export function recordTheoryQuizResult(
  state: TheoryProgressState,
  theoryId: string,
  correct: boolean
): TheoryProgressState {
  const next = advanceStreak(state);
  if (!correct || next.quizCorrectIds.includes(theoryId)) return next;
  return { ...next, quizCorrectIds: [...next.quizCorrectIds, theoryId] };
}

export function markTheoryViewed(state: TheoryProgressState, theoryId: string): TheoryProgressState {
  return { ...state, lastViewedId: theoryId };
}
