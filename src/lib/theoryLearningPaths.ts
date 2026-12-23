import {
  THEORY_DOMAIN_SUMMARIES,
  TOTAL_THEORY_COUNT,
  ensureDomainLoaded,
  getLoadedTheoriesSnapshot,
  isValidTheoryIdFormat,
  loadAllTheoryParts,
  loadPartsForIds,
} from './investmentTheoriesLoader.ts';
import type { InvestmentTheory, TheoryDifficulty, TheoryDomainId } from './investmentTheoriesTypes.ts';

export type TheoryCertificateScope = 'path' | 'domain' | 'library';

export interface TheoryCertificateRecord {
  id: string;
  scopeType: TheoryCertificateScope;
  scopeId: string;
  scopeTitle: string;
  learnerName: string;
  scorePct: number;
  correctCount: number;
  totalQuestions: number;
  certificateCode: string;
  issuedAtIso: string;
}

export interface LearningPathSpec {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  level: TheoryDifficulty | 'CAMPURAN';
  estimatedMinutes: number;
  accentHex: string;
  theoryIds: string[];
  outcome: string;
}

export interface TheoryExamQuestion {
  theoryId: string;
  theoryCode: string;
  theoryTitle: string;
  domainLabel: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const EXAM_PASS_THRESHOLD_PCT = 70;
const CERTIFICATES_STORAGE_KEY = 'wealthrio.theory-hub.certificates.v1';

function pickExisting(ids: string[]): string[] {
  return ids.filter((id) => isValidTheoryIdFormat(id));
}

export const CURATED_LEARNING_PATHS: LearningPathSpec[] = [
  {
    id: 'investor-pemula-bei',
    order: 1,
    title: 'Fondasi Investor Saham BEI',
    subtitle: 'Mulai dari mekanisme bursa Indonesia, margin of safety, hingga disiplin pengelolaan risiko.',
    level: 'PEMULA',
    estimatedMinutes: 65,
    accentHex: '#0E9F6E',
    outcome: 'Mampu membaca aturan main BEI, memahami nilai intrinsik dasar, dan menghindari bias psikologis umum.',
    theoryIds: pickExisting([
      'theory-1501', // Fraksi Harga & Tick Size BEI
      'theory-1511', // ARA & ARB
      'theory-1521', // Papan Pencatatan & Pemantauan
      'theory-0001', // Margin of Safety
      'theory-0011', // Konsep Mr. Market
      'theory-0101', // Mean-Variance Optimization
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-0411', // Disposition Effect
      'theory-1101', // Gordon Growth Model (DDM)
      'theory-0911', // Asimetri Pemulihan Drawdown
    ]),
  },
  {
    id: 'analis-fundamental-valuasi',
    order: 2,
    title: 'Analis Fundamental & Valuasi',
    subtitle: 'Kuasai kerangka valuasi arus kas, biaya modal, struktur modal, dan pendapatan dividen.',
    level: 'MENENGAH',
    estimatedMinutes: 90,
    accentHex: '#8A6526',
    outcome: 'Siap menyusun tesis valuasi berbasis DCF, WACC, NCAV, dan model diskonto dividen secara runtut.',
    theoryIds: pickExisting([
      'theory-0001', // Margin of Safety
      'theory-0021', // Net-Net Working Capital (NCAV)
      'theory-1001', // Teorema Modigliani-Miller
      'theory-1011', // Discounted Cash Flow (DCF)
      'theory-1021', // WACC & Biaya Modal
      'theory-1101', // Gordon Growth Model
      'theory-1111', // Dividend Irrelevance MM
      'theory-1121', // H-Model Dividen Bertahap
      'theory-0701', // Durasi Macaulay
      'theory-0711', // Modified Duration & Konveksi
    ]),
  },
  {
    id: 'quant-manajemen-risiko',
    order: 3,
    title: 'Portofolio Kuantitatif & Risiko',
    subtitle: 'Pendekatan matematis untuk alokasi modal, faktor alfa, ukuran posisi, dan eksekusi algoritmik.',
    level: 'LANJUTAN',
    estimatedMinutes: 110,
    accentHex: '#0284C7',
    outcome: 'Memahami optimalisasi Sharpe, Kriteria Kelly, VaR, mean reversion, hingga sifat ekor tebal pasar.',
    theoryIds: pickExisting([
      'theory-0101', // Mean-Variance Optimization
      'theory-0111', // CAPM & Security Market Line
      'theory-0121', // Rasio Sharpe
      'theory-0301', // Fundamental Law of Active Management
      'theory-0311', // Proses Mean Reversion (OU)
      'theory-0321', // Volatilitas GARCH(1,1)
      'theory-0901', // Kriteria Kelly
      'theory-0921', // Value at Risk (VaR)
      'theory-1201', // Distribusi Ekor Tebal Mandelbrot
      'theory-1421', // Algoritma VWAP
    ]),
  },
  {
    id: 'syariah-pendapatan-pasif',
    order: 4,
    title: 'Syariah, Dividen & Aset Riil',
    subtitle: 'Bangun portofolio tahan banting berbasis fatwa DSN-MUI, properti/DIRE, ESG, dan perencanaan kekayaan.',
    level: 'CAMPURAN',
    estimatedMinutes: 75,
    accentHex: '#2E8CA3',
    outcome: 'Memahami kriteria efek syariah BEI, valuasi DIRE/REIT, materialitas ESG, dan strategi penarikan dana.',
    theoryIds: pickExisting([
      'theory-1301', // Prinsip Dasar Fatwa DSN-MUI
      'theory-1311', // Fatwa DSN-MUI 80
      'theory-1321', // Fatwa DSN-MUI 135
      'theory-1101', // Gordon Growth Model
      'theory-1701', // Cap Rate
      'theory-1711', // FFO & AFFO pada DIRE/REIT
      'theory-1721', // Diskon terhadap RNAV Properti
      'theory-1801', // Tiga Pilar ESG
      'theory-1901', // Aturan Penarikan 4%
      'theory-1921', // Rebalancing Ambang Toleransi
    ]),
  },
  {
    id: 'makro-mikrostruktur',
    order: 5,
    title: 'Makro, Smart Money & Derivatif',
    subtitle: 'Baca transmisi suku bunga, aliran order institusi, dinamika opsi, dan siklus komoditas.',
    level: 'LANJUTAN',
    estimatedMinutes: 100,
    accentHex: '#7C68B3',
    outcome: 'Mampu menghubungkan kebijakan moneter, perilaku smart money, hedging opsi, dan siklus komoditas.',
    theoryIds: pickExisting([
      'theory-0501', // Model IS-LM & Transmisi Moneter
      'theory-0511', // Taylor Rule
      'theory-0521', // Kurva Phillips
      'theory-0201', // Teori Dow & Struktur Tren
      'theory-0211', // Siklus Wyckoff
      'theory-0801', // Model Kyle Lambda
      'theory-0811', // Spread Glosten-Milgrom
      'theory-0601', // Black-Scholes-Merton
      'theory-0611', // Paritas Put-Call
      'theory-1621', // Emas & Suku Bunga Riil
    ]),
  },
  {
    id: 'ai-quant-aset-digital',
    order: 6,
    title: 'AI Keuangan & Aset Digital',
    subtitle: 'Pelajari validasi model ML bebas kebocoran data, SHAP, NLP laporan, tokenomics, dan mekanisme DeFi.',
    level: 'LANJUTAN',
    estimatedMinutes: 105,
    accentHex: '#6366f1',
    outcome: 'Mampu mengevaluasi model kuantitatif modern bebas overfitting dan menganalisis dinamika aset digital terukur.',
    theoryIds: pickExisting([
      'theory-2001', // Regularisasi Ridge & Lasso
      'theory-2011', // Purged & Embargoed Cross-Validation
      'theory-2021', // Feature Importance Berbasis SHAP
      'theory-2031', // NLP Sentimen Laporan
      'theory-2061', // Hidden Markov Model
      'theory-2091', // Deflated Sharpe Ratio
      'theory-2401', // Hukum Jaringan Metcalfe
      'theory-2411', // Automated Market Maker
      'theory-2431', // Tokenomics: Pasokan, Emisi & Vesting
      'theory-2451', // Real Yield vs Emisi Inflasi Staking
    ]),
  },
  {
    id: 'kredit-ma-global-fx',
    order: 7,
    title: 'Kredit, M&A & Valas Global',
    subtitle: 'Analisis risiko gagal bayar, akuntansi forensik, arbitrase merger, hingga dinamika kurs USD/IDR.',
    level: 'MENENGAH',
    estimatedMinutes: 95,
    accentHex: '#0284c7',
    outcome: 'Siap menilai kesehatan utang korporasi, katalis akuisisi/spin-off, dan sensitivitas nilai tukar lintas pasar.',
    theoryIds: pickExisting([
      'theory-2101', // Model Struktural Gagal Bayar Merton
      'theory-2111', // Altman Z-Score
      'theory-2121', // Credit Spread & OAS
      'theory-2171', // Beneish M-Score
      'theory-2201', // Spread Arbitrase Merger
      'theory-2211', // Valuasi Sinergi vs Premi Akuisisi
      'theory-2231', // Spin-Off & Pelepasan Nilai
      'theory-2301', // Covered Interest Rate Parity
      'theory-2331', // Trilema Kebijakan Moneter
      'theory-2371', // FX Pass-Through ke Margin Emiten
    ]),
  },
  {
    id: 'bank-asuransi-forensik',
    order: 8,
    title: 'Perbankan, Asuransi & Forensik',
    subtitle: 'Bedah kualitas kredit bank, moat dana murah CASA, float asuransi, hingga audit forensik laporan keuangan.',
    level: 'MENENGAH',
    estimatedMinutes: 100,
    accentHex: '#1d4ed8',
    outcome: 'Mampu menilai NIM, NPL, CAR bank, RBC asuransi, dan mendeteksi sinyal bahaya akuntansi lebih dini.',
    theoryIds: pickExisting([
      'theory-2601', // Net Interest Margin (NIM)
      'theory-2611', // Rasio CASA & CoF
      'theory-2621', // NPL Gross & Coverage Ratio
      'theory-2631', // CAR Basel III & CET1
      'theory-2691', // Valuasi Gordon P/B untuk Bank
      'theory-2501', // Combined Ratio Asuransi
      'theory-2511', // Float Asuransi Buffett
      'theory-3001', // Hukum Benford
      'theory-3011', // Cash Conversion Cycle
      'theory-3021', // Kualitas Laba CFO / NI
    ]),
  },
  {
    id: 'moat-governance-vc',
    order: 9,
    title: 'Moat Bisnis, Tata Kelola & VC',
    subtitle: 'Gabungkan analisis keunggulan kompetitif Porter & 7 Powers dengan tata kelola pemilik dan metrik startup.',
    level: 'PEMULA',
    estimatedMinutes: 85,
    accentHex: '#b45309',
    outcome: 'Siap membedakan compounder jangka panjang, menilai integritas pengendali, dan membaca unit economics teknologi.',
    theoryIds: pickExisting([
      'theory-3901', // Lima Kekuatan Porter
      'theory-3911', // 7 Powers Helmer
      'theory-3921', // Switching Cost
      'theory-3951', // Pricing Power
      'theory-3981', // Compounders Math (ROIC x Reinvestment)
      'theory-3301', // Teori Keagenan FCF Jensen
      'theory-3311', // Struktur Piramida & Wedge Kontrol
      'theory-3351', // Skin in the Game
      'theory-2731', // Rasio LTV / CAC
      'theory-2741', // Rule of 40
    ]),
  },
  {
    id: 'hedge-ekonometrika-geopolitik',
    order: 10,
    title: 'Hedge Fund, Ekonometrika & Global',
    subtitle: 'Selami strategi market-neutral, uji stasioneritas deret waktu, risiko pasar berkembang, dan ekonomi energi.',
    level: 'LANJUTAN',
    estimatedMinutes: 115,
    accentHex: '#0e7490',
    outcome: 'Menguasai kerangka riset statistik bebas bias, arsitektur return absolut, dan pembacaan guncangan geopolitik.',
    theoryIds: pickExisting([
      'theory-2801', // Equity Long-Short
      'theory-2811', // Pairs Trading & Kointegrasi
      'theory-2851', // Risk Premia Alternatif
      'theory-3401', // Uji ADF
      'theory-3411', // Kausalitas Granger
      'theory-3431', // Filter Kalman
      'theory-3481', // Bias Survivorship & Look-Ahead
      'theory-3201', // Country Risk Premium
      'theory-3701', // LCOE Energi
      'theory-3801', // Creation & Redemption ETF
    ]),
  },
];

export function getLearningPathById(pathId: string | null | undefined): LearningPathSpec | undefined {
  if (!pathId) return undefined;
  return CURATED_LEARNING_PATHS.find((p) => p.id === pathId);
}

export function computeLearningPathProgress(
  path: LearningPathSpec,
  masteredIds: Set<string>
): { completedCount: number; totalCount: number; pct: number; nextTheoryId: string | null } {
  const totalCount = path.theoryIds.length;
  let completedCount = 0;
  let nextTheoryId: string | null = null;
  for (const id of path.theoryIds) {
    if (masteredIds.has(id)) {
      completedCount += 1;
    } else if (!nextTheoryId) {
      nextTheoryId = id;
    }
  }
  const pct = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, pct, nextTheoryId };
}

function deterministicShuffle<T>(items: T[], seedInput: number): T[] {
  const copy = [...items];
  let seed = seedInput >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildTheoryExamQuestions(options: {
  scopeType: TheoryCertificateScope;
  scopeId: string;
  count?: number;
  seed?: number;
  theoryPool?: InvestmentTheory[];
}): TheoryExamQuestion[] {
  const { scopeType, scopeId, count = 8, seed = Date.now(), theoryPool } = options;
  const sourcePool = theoryPool ?? getLoadedTheoriesSnapshot();
  let pool: InvestmentTheory[] = [];

  if (scopeType === 'path') {
    const path = getLearningPathById(scopeId);
    const idSet = new Set(path?.theoryIds ?? []);
    pool = sourcePool.filter((t) => idSet.has(t.id));
  } else if (scopeType === 'domain') {
    const domainPool = sourcePool.filter((t) => t.domainId === (scopeId as TheoryDomainId));
    // Prefer core pillar theories first for a balanced conceptual exam
    const cores = domainPool.filter((t) => (t.index - 1) % 10 === 0);
    pool = cores.length >= count ? cores : domainPool;
  } else {
    pool = sourcePool.filter((t) => (t.index - 1) % 10 === 0);
  }

  const picked = deterministicShuffle(pool, seed).slice(0, Math.min(count, pool.length));
  return picked.map((theory) => ({
    theoryId: theory.id,
    theoryCode: theory.code,
    theoryTitle: theory.title,
    domainLabel: theory.domainLabel,
    question: theory.quiz.question,
    options: theory.quiz.options,
    answerIndex: theory.quiz.answerIndex,
    explanation: theory.quiz.explanation,
  }));
}

export async function buildTheoryExamQuestionsAsync(options: {
  scopeType: TheoryCertificateScope;
  scopeId: string;
  count?: number;
  seed?: number;
}): Promise<TheoryExamQuestion[]> {
  let pool: InvestmentTheory[];
  if (options.scopeType === 'path') {
    const path = getLearningPathById(options.scopeId);
    pool = await loadPartsForIds(path?.theoryIds ?? []);
  } else if (options.scopeType === 'domain') {
    pool = await ensureDomainLoaded(options.scopeId as TheoryDomainId);
  } else {
    pool = await loadAllTheoryParts();
  }
  return buildTheoryExamQuestions({ ...options, theoryPool: pool });
}

export function scoreTheoryExam(
  questions: TheoryExamQuestion[],
  answers: Record<number, number>
): { correctCount: number; totalQuestions: number; scorePct: number; passed: boolean } {
  const totalQuestions = questions.length;
  let correctCount = 0;
  questions.forEach((q, idx) => {
    if (answers[idx] === q.answerIndex) {
      correctCount += 1;
    }
  });
  const scorePct = totalQuestions === 0 ? 0 : Math.round((correctCount / totalQuestions) * 100);
  return {
    correctCount,
    totalQuestions,
    scorePct,
    passed: scorePct >= EXAM_PASS_THRESHOLD_PCT,
  };
}

export function generateCertificateCode(scopeId: string, issuedAtMs = Date.now()): string {
  const tag = scopeId
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6)
    .padEnd(3, 'X');
  const num = String(issuedAtMs % 900_000 + 100_000);
  return `WR-${tag}-${num}`;
}

export function getScopeTitle(scopeType: TheoryCertificateScope, scopeId: string): string {
  if (scopeType === 'path') {
    return getLearningPathById(scopeId)?.title ?? 'Jalur Belajar WealthRio';
  }
  if (scopeType === 'domain') {
    return THEORY_DOMAIN_SUMMARIES.find((d) => d.id === scopeId)?.label ?? 'Bidang Ilmu WealthRio';
  }
  return `Evaluasi Umum Pustaka ${TOTAL_THEORY_COUNT.toLocaleString('id-ID')} Teori`;
}

export function loadLocalCertificates(): TheoryCertificateRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CERTIFICATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is TheoryCertificateRecord =>
        Boolean(c) &&
        typeof c.id === 'string' &&
        typeof c.scopeId === 'string' &&
        typeof c.scopeTitle === 'string' &&
        typeof c.scorePct === 'number' &&
        typeof c.certificateCode === 'string'
    );
  } catch {
    return [];
  }
}

export function saveLocalCertificates(list: TheoryCertificateRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CERTIFICATES_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeCertificates(
  a: TheoryCertificateRecord[],
  b: TheoryCertificateRecord[]
): TheoryCertificateRecord[] {
  const byId = new Map<string, TheoryCertificateRecord>();
  for (const item of [...a, ...b]) {
    const prev = byId.get(item.id);
    if (!prev || item.scorePct >= prev.scorePct) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values()).sort((x, y) => y.issuedAtIso.localeCompare(x.issuedAtIso));
}
