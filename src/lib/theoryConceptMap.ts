import { THEORY_DOMAIN_SUMMARIES, isValidTheoryIdFormat } from './investmentTheoriesLoader.ts';
import type { InvestmentTheory, TheoryDomainId } from './investmentTheoriesTypes.ts';

export type ConceptRelationType =
  | 'prerequisite'
  | 'complement'
  | 'contrast'
  | 'bei_application';

export type ConceptRelationFilter = 'all' | ConceptRelationType;

export type FinanceDomainFamilyId =
  | 'fundamental-valuation'
  | 'portfolio-quant'
  | 'market-behavior'
  | 'macro-fixed-income'
  | 'alternatives-syariah';

export type FinanceFamilyFilter = 'all' | FinanceDomainFamilyId;
export type CorrelationFilterPreset = 'all' | 'strong' | 'moderate' | 'inverse';
export type MatrixFamilyScope = 'connected' | 'internal';

export type CorrelationTier =
  | 'strong_positive'
  | 'moderate_positive'
  | 'moderate_inverse'
  | 'strong_inverse';

export interface FinanceFamilyMeta {
  id: FinanceDomainFamilyId;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  domainIds: TheoryDomainId[];
}

export interface ConceptMatrixFilterOptions {
  relationFilter?: ConceptRelationFilter;
  correlationPreset?: CorrelationFilterPreset;
  minAbsCorrelation?: number;
  familyFilter?: FinanceFamilyFilter;
  familyScope?: MatrixFamilyScope;
  searchQuery?: string;
}

export interface ConceptRelationEdge {
  id: string;
  sourceTheoryId: string;
  targetTheoryId: string;
  relationType: ConceptRelationType;
  correlationScore: number;
  correlationMethodNote: string;
  directionLabel: string;
  bridgeSummary: string;
  whenToChooseAOverB: string;
  beiExamplePair: string;
  relatedCaseId?: string;
}

export interface ConceptAnchorPreset {
  theoryId: string;
  fallbackTitle: string;
  fallbackCode: string;
  domainId: TheoryDomainId;
}

export interface ConceptConstellationNode {
  theoryId: string;
  edge: ConceptRelationEdge;
  isIncoming: boolean;
  domainId: TheoryDomainId;
  fallbackTitle: string;
  fallbackCode: string;
}

export interface DomainMatrixCell {
  rowDomainId: TheoryDomainId;
  colDomainId: TheoryDomainId;
  count: number;
  edges: ConceptRelationEdge[];
  avgCorrelation: number | null;
  maxAbsCorrelation: number;
  dominantDirection: 'positive' | 'negative' | 'mixed' | 'none';
}

export interface DomainMatrixResult {
  domains: Array<{
    id: TheoryDomainId;
    shortLabel: string;
    accentHex: string;
    order: number;
    familyId: FinanceDomainFamilyId;
  }>;
  cells: DomainMatrixCell[];
  maxCount: number;
  totalMatchingEdges: number;
  avgAbsCorrelation: number;
}

export interface ConceptMapLocalState {
  lastCenterTheoryId: string;
  pinnedEdgeIds: string[];
  synthesisNotesByEdgeId: Record<string, string>;
  updatedAtIso: string;
}

export const FINANCE_FAMILY_CATALOG: FinanceFamilyMeta[] = [
  {
    id: 'fundamental-valuation',
    label: 'Valuasi & Fundamental Korporasi',
    shortLabel: 'Valuasi & Fundamental',
    description: 'Nilai intrinsik, arus kas bebas, keunggulan kompetitif (moat), kualitas laba, dividen, dan tata kelola.',
    accentHex: '#059669',
    domainIds: [
      'value-fundamental',
      'corporate-valuation',
      'dividend-income',
      'forensic-accounting',
      'competitive-moat-strategy',
      'ma-event-driven',
      'corporate-governance',
    ],
  },
  {
    id: 'portfolio-quant',
    label: 'Portofolio, Kuantitatif & Risiko',
    shortLabel: 'Portofolio & Quant',
    description: 'Alokasi mean-variance, model faktor, ekonometrika, derivatif, posisi Kelly, dan kontrol drawdown.',
    accentHex: '#2563eb',
    domainIds: [
      'mpt-portfolio',
      'quant-factor',
      'risk-sizing',
      'derivatives-options',
      'econometrics-timeseries',
      'ai-ml-finance',
      'hedge-fund-strategies',
      'econophysics-complexity',
      'algo-execution',
    ],
  },
  {
    id: 'market-behavior',
    label: 'Teknikal, Perilaku & Mikrostruktur BEI',
    shortLabel: 'Perilaku & Struktur BEI',
    description: 'Psikologi investor, bias kognitif, pembacaan tren harga, likuiditas order book, serta aturan papan BEI.',
    accentHex: '#d97706',
    domainIds: [
      'technical-price',
      'behavioral',
      'idx-structure',
      'microstructure-smartmoney',
      'game-theory-markets',
    ],
  },
  {
    id: 'macro-fixed-income',
    label: 'Makroekonomi, Perbankan & Kredit',
    shortLabel: 'Makro, Bank & Kredit',
    description: 'Kebijakan suku bunga, durasi SBN, NIM dan CASA perbankan, serta probabilitas gagal bayar kredit.',
    accentHex: '#0891b2',
    domainIds: [
      'macro-monetary',
      'fixed-income',
      'credit-distressed',
      'banking-basel',
      'fx-global-macro',
      'emerging-markets',
      'actuarial-pension',
      'secular-demographics',
      'geopolitics-energy',
    ],
  },
  {
    id: 'alternatives-syariah',
    label: 'Komoditas, Properti & Keuangan Syariah',
    shortLabel: 'Komoditas & Alternatif',
    description: 'Beta komoditas energi, DIRE properti, instrumen syariah DSN-MUI, ESG, aset digital, dan perencanaan kekayaan.',
    accentHex: '#b45309',
    domainIds: [
      'alternatives-commodities',
      'reits-realassets',
      'sharia-idx',
      'islamic-finance-advanced',
      'esg-sustainable',
      'tax-wealth',
      'digital-assets-defi',
      'private-equity-vc',
      'personal-finance-lifecycle',
      'etf-structured-products',
    ],
  },
];

const DOMAIN_TO_FAMILY_MAP = new Map<TheoryDomainId, FinanceFamilyMeta>();
for (const fam of FINANCE_FAMILY_CATALOG) {
  for (const domId of fam.domainIds) {
    DOMAIN_TO_FAMILY_MAP.set(domId, fam);
  }
}

export function getDomainFinanceFamily(domainId: TheoryDomainId): FinanceFamilyMeta {
  return DOMAIN_TO_FAMILY_MAP.get(domainId) ?? FINANCE_FAMILY_CATALOG[0];
}

export function classifyCorrelation(score: number): {
  tier: CorrelationTier;
  absScore: number;
  label: string;
  shortLabel: string;
  formatted: string;
  isInverse: boolean;
} {
  const absScore = Math.abs(score);
  const isInverse = score < 0;
  const formatted = `${score >= 0 ? '+' : ''}${score.toFixed(2)}`;

  if (!isInverse && absScore >= 0.75) {
    return {
      tier: 'strong_positive',
      absScore,
      label: 'Korelasi Kuat Searah',
      shortLabel: 'Kuat (+)',
      formatted,
      isInverse,
    };
  }
  if (!isInverse) {
    return {
      tier: 'moderate_positive',
      absScore,
      label: 'Korelasi Moderat Searah',
      shortLabel: 'Sedang (+)',
      formatted,
      isInverse,
    };
  }
  if (absScore >= 0.75) {
    return {
      tier: 'strong_inverse',
      absScore,
      label: 'Korelasi Kuat Berlawanan',
      shortLabel: 'Kuat (−)',
      formatted,
      isInverse,
    };
  }
  return {
    tier: 'moderate_inverse',
    absScore,
    label: 'Korelasi Moderat Berlawanan',
    shortLabel: 'Sedang (−)',
    formatted,
    isInverse,
  };
}

export const CONCEPT_MAP_STORAGE_KEY = 'wealthrio.theory-hub.concept-map.v1';
const MAX_PINNED_EDGES = 30;
const MAX_SYNTHESIS_NOTES = 60;
const MAX_NOTE_CHARS = 400;

export const CONCEPT_ANCHOR_CATALOG: Record<string, ConceptAnchorPreset> = {
  'theory-0001': {
    theoryId: 'theory-0001',
    fallbackCode: 'VAL-01',
    fallbackTitle: 'Margin of Safety',
    domainId: 'value-fundamental',
  },
  'theory-0011': {
    theoryId: 'theory-0011',
    fallbackCode: 'VAL-02',
    fallbackTitle: 'Konsep Mr. Market',
    domainId: 'value-fundamental',
  },
  'theory-0031': {
    theoryId: 'theory-0031',
    fallbackCode: 'VAL-04',
    fallbackTitle: 'Economic Moat & ROIC Spread',
    domainId: 'value-fundamental',
  },
  'theory-0041': {
    theoryId: 'theory-0041',
    fallbackCode: 'VAL-05',
    fallbackTitle: 'Owner Earnings Buffett',
    domainId: 'value-fundamental',
  },
  'theory-0051': {
    theoryId: 'theory-0051',
    fallbackCode: 'VAL-06',
    fallbackTitle: 'Piotroski F-Score',
    domainId: 'value-fundamental',
  },
  'theory-0061': {
    theoryId: 'theory-0061',
    fallbackCode: 'VAL-07',
    fallbackTitle: 'Dekomposisi DuPont ROE',
    domainId: 'value-fundamental',
  },
  'theory-0081': {
    theoryId: 'theory-0081',
    fallbackCode: 'VAL-09',
    fallbackTitle: 'Rasio PEG Lynch',
    domainId: 'value-fundamental',
  },
  'theory-0091': {
    theoryId: 'theory-0091',
    fallbackCode: 'VAL-10',
    fallbackTitle: 'Beneish M-Score',
    domainId: 'value-fundamental',
  },
  'theory-0101': {
    theoryId: 'theory-0101',
    fallbackCode: 'MPT-01',
    fallbackTitle: 'Mean-Variance Optimization',
    domainId: 'mpt-portfolio',
  },
  'theory-0111': {
    theoryId: 'theory-0111',
    fallbackCode: 'MPT-02',
    fallbackTitle: 'CAPM & Security Market Line',
    domainId: 'mpt-portfolio',
  },
  'theory-0121': {
    theoryId: 'theory-0121',
    fallbackCode: 'MPT-03',
    fallbackTitle: 'Rasio Sharpe',
    domainId: 'mpt-portfolio',
  },
  'theory-0131': {
    theoryId: 'theory-0131',
    fallbackCode: 'MPT-04',
    fallbackTitle: 'Efficient Market Hypothesis',
    domainId: 'mpt-portfolio',
  },
  'theory-0141': {
    theoryId: 'theory-0141',
    fallbackCode: 'MPT-05',
    fallbackTitle: 'Fama-French 3-Factor',
    domainId: 'mpt-portfolio',
  },
  'theory-0151': {
    theoryId: 'theory-0151',
    fallbackCode: 'MPT-06',
    fallbackTitle: 'Arbitrage Pricing Theory (APT)',
    domainId: 'mpt-portfolio',
  },
  'theory-0161': {
    theoryId: 'theory-0161',
    fallbackCode: 'MPT-07',
    fallbackTitle: 'Risk Parity (ERC)',
    domainId: 'mpt-portfolio',
  },
  'theory-0181': {
    theoryId: 'theory-0181',
    fallbackCode: 'MPT-09',
    fallbackTitle: 'Rasio Sortino',
    domainId: 'mpt-portfolio',
  },
  'theory-0201': {
    theoryId: 'theory-0201',
    fallbackCode: 'TA-01',
    fallbackTitle: 'Teori Dow & Struktur Tren',
    domainId: 'technical-price',
  },
  'theory-0231': {
    theoryId: 'theory-0231',
    fallbackCode: 'TA-04',
    fallbackTitle: 'Relative Strength Index (RSI)',
    domainId: 'technical-price',
  },
  'theory-0251': {
    theoryId: 'theory-0251',
    fallbackCode: 'TA-06',
    fallbackTitle: 'MACD & Konvergensi EMA',
    domainId: 'technical-price',
  },
  'theory-0311': {
    theoryId: 'theory-0311',
    fallbackCode: 'QNT-02',
    fallbackTitle: 'Proses Mean Reversion (OU)',
    domainId: 'quant-factor',
  },
  'theory-0321': {
    theoryId: 'theory-0321',
    fallbackCode: 'QNT-03',
    fallbackTitle: 'Volatilitas GARCH(1,1)',
    domainId: 'quant-factor',
  },
  'theory-0401': {
    theoryId: 'theory-0401',
    fallbackCode: 'BEH-01',
    fallbackTitle: 'Prospect Theory & Loss Aversion',
    domainId: 'behavioral',
  },
  'theory-0411': {
    theoryId: 'theory-0411',
    fallbackCode: 'BEH-02',
    fallbackTitle: 'Disposition Effect',
    domainId: 'behavioral',
  },
  'theory-0421': {
    theoryId: 'theory-0421',
    fallbackCode: 'BEH-03',
    fallbackTitle: 'Heuristik & Anchoring Bias',
    domainId: 'behavioral',
  },
  'theory-0511': {
    theoryId: 'theory-0511',
    fallbackCode: 'MAC-02',
    fallbackTitle: 'Taylor Rule',
    domainId: 'macro-monetary',
  },
  'theory-0711': {
    theoryId: 'theory-0711',
    fallbackCode: 'BND-02',
    fallbackTitle: 'Modified Duration & Konveksitas',
    domainId: 'fixed-income',
  },
  'theory-0901': {
    theoryId: 'theory-0901',
    fallbackCode: 'RSK-01',
    fallbackTitle: 'Kriteria Kelly',
    domainId: 'risk-sizing',
  },
  'theory-0911': {
    theoryId: 'theory-0911',
    fallbackCode: 'RSK-02',
    fallbackTitle: 'Asimetri Pemulihan Drawdown',
    domainId: 'risk-sizing',
  },
  'theory-0921': {
    theoryId: 'theory-0921',
    fallbackCode: 'RSK-03',
    fallbackTitle: 'Value at Risk (VaR)',
    domainId: 'risk-sizing',
  },
  'theory-1001': {
    theoryId: 'theory-1001',
    fallbackCode: 'CRP-01',
    fallbackTitle: 'Teorema Modigliani-Miller (MM)',
    domainId: 'corporate-valuation',
  },
  'theory-1011': {
    theoryId: 'theory-1011',
    fallbackCode: 'CRP-02',
    fallbackTitle: 'Discounted Cash Flow (DCF)',
    domainId: 'corporate-valuation',
  },
  'theory-1021': {
    theoryId: 'theory-1021',
    fallbackCode: 'CRP-03',
    fallbackTitle: 'WACC & Biaya Modal',
    domainId: 'corporate-valuation',
  },
  'theory-1101': {
    theoryId: 'theory-1101',
    fallbackCode: 'DIV-01',
    fallbackTitle: 'Gordon Growth Model (DDM)',
    domainId: 'dividend-income',
  },
  'theory-1111': {
    theoryId: 'theory-1111',
    fallbackCode: 'DIV-02',
    fallbackTitle: 'Dividend Irrelevance MM',
    domainId: 'dividend-income',
  },
  'theory-1131': {
    theoryId: 'theory-1131',
    fallbackCode: 'DIV-04',
    fallbackTitle: 'Sustained Payout Ratio & Coverage',
    domainId: 'dividend-income',
  },
  'theory-1501': {
    theoryId: 'theory-1501',
    fallbackCode: 'IDX-01',
    fallbackTitle: 'Fraksi Harga & Tick Size BEI',
    domainId: 'idx-structure',
  },
  'theory-1511': {
    theoryId: 'theory-1511',
    fallbackCode: 'IDX-02',
    fallbackTitle: 'Auto Rejection Atas & Bawah (ARA/ARB)',
    domainId: 'idx-structure',
  },
  'theory-1521': {
    theoryId: 'theory-1521',
    fallbackCode: 'IDX-03',
    fallbackTitle: 'Papan Pencatatan & Pemantauan Khusus',
    domainId: 'idx-structure',
  },
  'theory-1681': {
    theoryId: 'theory-1681',
    fallbackCode: 'ALT-09',
    fallbackTitle: 'Beta Komoditas terhadap Emiten',
    domainId: 'alternatives-commodities',
  },
  'theory-2101': {
    theoryId: 'theory-2101',
    fallbackCode: 'CRD-01',
    fallbackTitle: 'KMV Distance-to-Default & EDF',
    domainId: 'credit-distressed',
  },
  'theory-2111': {
    theoryId: 'theory-2111',
    fallbackCode: 'CRD-02',
    fallbackTitle: 'Ohlson O-Score (Logit Kebangkrutan)',
    domainId: 'credit-distressed',
  },
  'theory-2601': {
    theoryId: 'theory-2601',
    fallbackCode: 'BNK-01',
    fallbackTitle: 'Net Interest Margin (NIM) & Spread',
    domainId: 'banking-basel',
  },
  'theory-2611': {
    theoryId: 'theory-2611',
    fallbackCode: 'BNK-02',
    fallbackTitle: 'Rasio CASA & Biaya Dana (CoF)',
    domainId: 'banking-basel',
  },
  'theory-3011': {
    theoryId: 'theory-3011',
    fallbackCode: 'FOR-02',
    fallbackTitle: 'Cash Conversion Cycle (CCC)',
    domainId: 'forensic-accounting',
  },
  'theory-3901': {
    theoryId: 'theory-3901',
    fallbackCode: 'MOT-01',
    fallbackTitle: 'Lima Kekuatan Persaingan Porter',
    domainId: 'competitive-moat-strategy',
  },
};

export const CONCEPT_RELATION_EDGES: ConceptRelationEdge[] = [
  {
    id: 'edge-dcf-to-mos',
    sourceTheoryId: 'theory-1011',
    targetTheoryId: 'theory-0001',
    relationType: 'prerequisite',
    correlationScore: 0.86,
    correlationMethodNote: 'Keselarasan langsung antara estimasi nilai wajar DCF dan penentuan harga beli berdiskon.',
    directionLabel: 'Memasok nilai intrinsik ke',
    bridgeSummary:
      'DCF menghasilkan estimasi nilai wajar intrinsik (V), sedangkan Margin of Safety menentukan diskon aman harga beli (P) terhadap V untuk meredam kesalahan proyeksi.',
    whenToChooseAOverB:
      'Gunakan DCF untuk menghitung kisaran nilai wajar bisnis; gunakan aturan Margin of Safety untuk menetapkan harga eksekusi beli dan batas disiplin tunggu.',
    beiExamplePair: 'Proyeksi DCF BBRI berada di Rp5.800; disiplin MoS 25% menahan pembelian sampai area Rp4.350.',
  },
  {
    id: 'edge-mrmarket-mos',
    sourceTheoryId: 'theory-0011',
    targetTheoryId: 'theory-0001',
    relationType: 'complement',
    correlationScore: 0.68,
    correlationMethodNote: 'Dislokasi sentimen Mr. Market memperlebar peluang diskon nilai intrinsik secara periodik.',
    directionLabel: 'Menciptakan peluang bagi',
    bridgeSummary:
      'Fluktuasi emosional Mr. Market menjelaskan mengapa harga saham perusahaan sehat bisa jauh menyimpang di bawah nilai intrinsik sehingga Margin of Safety tercapai.',
    whenToChooseAOverB:
      'Pakai Mr. Market untuk membaca apakah penurunan harga dipicu sentimen sementara; pakai Margin of Safety untuk mengukur seberapa besar diskon yang memadai.',
    beiExamplePair: 'Kepanikan jual asing sementara di BBCA membuka selisih lebar antara harga pasar dan nilai wajarnya.',
    relatedCaseId: 'covid-halt-march-2020',
  },
  {
    id: 'edge-mos-piotroski',
    sourceTheoryId: 'theory-0001',
    targetTheoryId: 'theory-0051',
    relationType: 'complement',
    correlationScore: 0.71,
    correlationMethodNote: 'Korelasi kualitas fundamental F-Score terhadap keberhasilan realisasi diskon PBV murah.',
    directionLabel: 'Disaring value trap oleh',
    bridgeSummary:
      'Saham dengan kelipatan PBV/PER murah belum tentu punya Margin of Safety riil jika fundamentalnya memburuk; Piotroski F-Score memisahkan saham diskon sehat dari value trap.',
    whenToChooseAOverB:
      'Mulai dengan skrining Margin of Safety / PBV murah, lalu wajib loloskan emiten lewat skor F-Score ≥ 7 agar tidak membeli bisnis yang laba kasnya terus turun.',
    beiExamplePair: 'Membandingkan dua emiten konstruksi/tekstil BEI ber-PBV 0,6x: hanya yang berarus kas operasi positif yang layak dikoleksi.',
  },
  {
    id: 'edge-mos-commodity-beta',
    sourceTheoryId: 'theory-0001',
    targetTheoryId: 'theory-1681',
    relationType: 'bei_application',
    correlationScore: -0.66,
    correlationMethodNote: 'Sensitivitas berlawanan: PER rendah di puncak siklus komoditas berbalik menyusut saat harga acuan turun.',
    directionLabel: 'Waspada jebakan siklus pada',
    bridgeSummary:
      'Pada emiten komoditas BEI, PER rendah saat puncak harga batu bara memberi ilusi Margin of Safety semu karena beta komoditas membuat laba cepat menyusut saat harga acuan turun.',
    whenToChooseAOverB:
      'Gunakan Margin of Safety berbasis laba ternormalisasi 5 tahun dan uji sensitivitas Beta Komoditas sebelum membeli saham energi.',
    beiExamplePair: 'Saham batu bara BEI terlihat PER 3x di puncak 2022 sebelum normalisasi harga global 2023 memangkas dividen dan harga saham.',
    relatedCaseId: 'coal-cycle-2021-2023',
  },
  {
    id: 'edge-porter-moat',
    sourceTheoryId: 'theory-3901',
    targetTheoryId: 'theory-0031',
    relationType: 'prerequisite',
    correlationScore: 0.81,
    correlationMethodNote: 'Struktur hambatan masuk Porter berkorelasi kuat dengan persistensi ROIC di atas biaya modal.',
    directionLabel: 'Menjelaskan ketahanan',
    bridgeSummary:
      'Lima Kekuatan Porter memetakan struktur persaingan industri dari sisi pemasok, pembeli, dan pendatang baru untuk membuktikan mengapa spread ROIC > WACC suatu emiten dapat bertahan.',
    whenToChooseAOverB:
      'Pakai kerangka Porter untuk riset kualitatif struktur pasar; pakai Economic Moat & ROIC Spread untuk memvalidasi jejak keunggulannya di laporan keuangan.',
    beiExamplePair: 'Tingginya biaya pindah nasabah payroll BCA (Porter) tercermin dari CASA tinggi dan ROE konsisten di atas biaya modal.',
  },
  {
    id: 'edge-wacc-moat',
    sourceTheoryId: 'theory-1021',
    targetTheoryId: 'theory-0031',
    relationType: 'prerequisite',
    correlationScore: 0.83,
    correlationMethodNote: 'Keterkaitan matematis langsung: ROIC − WACC menentukan penciptaan nilai ekonomi riil.',
    directionLabel: 'Menjadi patokan spread',
    bridgeSummary:
      'Bisnis tidak otomatis menciptakan nilai pemegang saham hanya karena tumbuh cepat; Economic Moat baru terbukti ketika ROIC secara konsisten melampaui biaya modal WACC.',
    whenToChooseAOverB:
      'Hitung WACC terlebih dahulu sebagai batas minimum imbal hasil yang adil, lalu bandingkan dengan ROIC bisnis.',
    beiExamplePair: 'Ekspansi agresif emiten infrastruktur dengan ROIC 6% ketika WACC 10% justru menggerus nilai pemegang saham.',
  },
  {
    id: 'edge-capm-wacc',
    sourceTheoryId: 'theory-0111',
    targetTheoryId: 'theory-1021',
    relationType: 'prerequisite',
    correlationScore: 0.85,
    correlationMethodNote: 'Biaya ekuitas CAPM menjadi komponen langsung pembentuk bobot WACC korporasi.',
    directionLabel: 'Memasok biaya ekuitas ke',
    bridgeSummary:
      'CAPM menghitung tingkat imbal hasil yang dituntut pemegang saham (Ke = Rf + β × ERP) menggunakan imbal hasil SBN dan Beta saham sebagai komponen utama WACC.',
    whenToChooseAOverB:
      'Gunakan CAPM khusus untuk mengestimasi biaya ekuitas; gunakan WACC ketika menggabungkan biaya ekuitas dan biaya utang setelah pajak untuk valuasi perusahaan.',
    beiExamplePair: 'Menggunakan yield SBN 10Y (~6,7%) + Beta saham TLKM dalam CAPM untuk menurunkan WACC model DCF.',
  },
  {
    id: 'edge-capm-ff3',
    sourceTheoryId: 'theory-0111',
    targetTheoryId: 'theory-0141',
    relationType: 'contrast',
    correlationScore: -0.54,
    correlationMethodNote: 'Ketegangan penjelasan empiris: faktor Size & Value mengoreksi kegagalan model Beta tunggal CAPM.',
    directionLabel: 'Diperluas & diuji asumsi oleh',
    bridgeSummary:
      'CAPM mengandalkan satu faktor Beta pasar, sedangkan Fama-French membuktikan secara empiris bahwa faktor ukuran (small cap) dan nilai (PBV rendah) ikut menjelaskan perbedaan return.',
    whenToChooseAOverB:
      'CAPM praktis dan ringkas untuk estimasi cepat biaya modal perusahaan; Fama-French lebih akurat untuk menguji apakah kinerja manajer investasi benar-benar menghasilkan alpha.',
    beiExamplePair: 'Portofolio saham second-liner murah di BEI sering mengungguli ekspektasi CAPM murni karena eksposur premi faktor Value & Size.',
  },
  {
    id: 'edge-mvo-capm',
    sourceTheoryId: 'theory-0101',
    targetTheoryId: 'theory-0111',
    relationType: 'prerequisite',
    correlationScore: 0.82,
    correlationMethodNote: 'Penurunan ekuilibrium CAPM berasal langsung dari kurva efficient frontier Markowitz.',
    directionLabel: 'Melahirkan keseimbangan',
    bridgeSummary:
      'Mean-Variance Optimization Markowitz merancang kurva efficient frontier portofolio, dan ketika seluruh investor dianggap rasional mengoptimalkan kurva tersebut lahirlah ekuilibrium CAPM.',
    whenToChooseAOverB:
      'Pakai MVO untuk menyusun bobot alokasi portofolio pribadi Anda; pakai CAPM untuk menilai apakah suatu saham dihargai wajar dibanding risiko pasarnya.',
    beiExamplePair: 'Menggabungkan sektor perbankan, konsumer defensif, dan SBN guna menggeser kurva risiko-return portofolio lebih efisien.',
  },
  {
    id: 'edge-mvo-riskparity',
    sourceTheoryId: 'theory-0101',
    targetTheoryId: 'theory-0161',
    relationType: 'contrast',
    correlationScore: -0.58,
    correlationMethodNote: 'Pendekatan bobot berlawanan: konsentrasi bobot return MVO dikoreksi oleh keseimbangan varians Risk Parity.',
    directionLabel: 'Dikoreksi stabilitasnya oleh',
    bridgeSummary:
      'MVO klasik sangat rapuh terhadap kesalahan perkiraan ekspektasi return sehingga kerap memusatkan modal di satu aset; Risk Parity mengabaikan tebakan return dan menyetarakan porsi risiko.',
    whenToChooseAOverB:
      'Pilih MVO ketika Anda punya pandangan kuat terhadap ekspektasi return tiap kelas aset; pilih Risk Parity saat fokus pada ketahanan lintas rezim makro.',
    beiExamplePair: 'Dalam alokasi ekuitas IDX30 + SBN + emas, Risk Parity memberi bobot lebih besar ke SBN bervolatilitas rendah agar risiko seimbang.',
  },
  {
    id: 'edge-sharpe-sortino',
    sourceTheoryId: 'theory-0121',
    targetTheoryId: 'theory-0181',
    relationType: 'contrast',
    correlationScore: 0.73,
    correlationMethodNote: 'Korelasi peringkat portofolio tinggi pada distribusi simetris, namun menyimpang pada return asimetris.',
    directionLabel: 'Disempurnakan sisi turun oleh',
    bridgeSummary:
      'Rasio Sharpe menghukum seluruh simpangan harga termasuk lonjakan naik yang menguntungkan, sementara Rasio Sortino memfokuskan penalti hanya pada volatilitas di bawah ambang return minimum.',
    whenToChooseAOverB:
      'Gunakan Sharpe untuk membandingkan strategi simetris seperti saham berkapitalisasi besar; gunakan Sortino untuk saham bertumbuh atau strategi berdistribusi asimetris.',
    beiExamplePair: 'Saham defensif berdividen rutin dapat memiliki Sortino lebih unggul saat reli maupun koreksi moderat.',
  },
  {
    id: 'edge-emh-prospect',
    sourceTheoryId: 'theory-0131',
    targetTheoryId: 'theory-0401',
    relationType: 'contrast',
    correlationScore: -0.84,
    correlationMethodNote: 'Kontradiksi fondasi kuat: asumsi rasionalitas efisiensi pasar bertolak belakang dengan asimetri rugi-untung.',
    directionLabel: 'Dibantah perilaku nyata oleh',
    bridgeSummary:
      'EMH mengasumsikan pelaku pasar rasional dan harga selalu mencerminkan informasi secara tepat, sementara Prospect Theory membuktikan rasa sakit rugi ~2× lebih kuat dari untung sehingga memicu salah harga.',
    whenToChooseAOverB:
      'Gunakan kerangka EMH pada saham super likuid saat berita rutin keluar agar tidak overtrading; pakai teori perilaku untuk menangkap peluang saat kepanikan massal.',
    beiExamplePair: 'Aksi jual panik pada Maret 2020 menekan saham berfundamental kokoh jauh di bawah nilai intrinsik rasional.',
    relatedCaseId: 'covid-halt-march-2020',
  },
  {
    id: 'edge-prospect-disposition',
    sourceTheoryId: 'theory-0401',
    targetTheoryId: 'theory-0411',
    relationType: 'prerequisite',
    correlationScore: 0.84,
    correlationMethodNote: 'Korelasi psikologis tinggi: kurva nilai asimetris langsung memicu aksi jual cepat saat profit & tahan rugi.',
    directionLabel: 'Memicu perilaku',
    bridgeSummary:
      'Kurva nilai asimetris Prospect Theory membuat investor enggan mengambil risiko saat posisi untung (buru-buru take profit) dan nekat menahan risiko saat posisi rugi (takut cut loss).',
    whenToChooseAOverB:
      'Gunakan Prospect Theory untuk memahami akar emosi untung-rugi; pakai checklist Disposition Effect untuk mengaudit apakah portofolio Anda penuh saham merah yang ditahan.',
    beiExamplePair: 'Menjual BBCA setelah naik +8% lalu menahan saham siklikal rugi -40% berharap balik modal.',
  },
  {
    id: 'edge-disposition-dow',
    sourceTheoryId: 'theory-0411',
    targetTheoryId: 'theory-0201',
    relationType: 'complement',
    correlationScore: 0.58,
    correlationMethodNote: 'Aturan struktur higher-low Teori Dow mengurangi kesalahan take profit prematur akibat bias perilaku.',
    directionLabel: 'Diredam aturan tren oleh',
    bridgeSummary:
      'Aturan struktur higher-high dan higher-low Teori Dow memberi patokan objektif kapan tren naik masih utuh sehingga investor tidak memotong posisi pemenang terlalu cepat akibat Disposition Effect.',
    whenToChooseAOverB:
      'Kombinasikan target nilai fundamental dengan filter struktur tren Dow agar saham bertumbuh tetap dipegang selama tren primer naik.',
    beiExamplePair: 'Menahan posisi saham perbankan unggulan selama tetap membentuk higher low di atas garis tren jangka menengah.',
  },
  {
    id: 'edge-anchoring-mrmarket',
    sourceTheoryId: 'theory-0421',
    targetTheoryId: 'theory-0011',
    relationType: 'complement',
    correlationScore: 0.61,
    correlationMethodNote: 'Kesadaran atas bias harga jangkar masa lalu membantu mengadopsi objektivitas mental model Mr. Market.',
    directionLabel: 'Dinetralkan sudut pandang',
    bridgeSummary:
      'Anchoring membuat investor terpaku pada harga beli pribadi atau puncak harga historis, sedangkan mental model Mr. Market melatih penilaian berdasarkan nilai bisnis saat ini tanpa bias masa lalu.',
    whenToChooseAOverB:
      'Setiap kali Anda ragu melepas saham karena "harganya dulu pernah Rp5.000", uji ulang tesis dengan kacamata Mr. Market dan valuasi terkini.',
    beiExamplePair: 'Menolak menjual emiten teknologi setelah IPO karena terikat harga puncak pasca-listing, alih-alih mengevaluasi arus kas terbaru.',
    relatedCaseId: 'tech-ipo-valuation-reset-2021-2023',
  },
  {
    id: 'edge-drawdown-kelly',
    sourceTheoryId: 'theory-0911',
    targetTheoryId: 'theory-0901',
    relationType: 'prerequisite',
    correlationScore: 0.78,
    correlationMethodNote: 'Risiko drawdown geometrik berbanding lurus dengan penyesuaian fraksi Half-Kelly agar pertumbuhan bertahan.',
    directionLabel: 'Membatasi agresivitas',
    bridgeSummary:
      'Asimetri pemulihan drawdown (rugi 50% butuh untung +100% untuk impas) membuktikan mengapa bertaruh melebihi fraksi Kelly atau memakai Full Kelly tanpa margin error merusak pertumbuhan majemuk.',
    whenToChooseAOverB:
      'Gunakan tabel pemulihan drawdown untuk menentukan batas rugi maksimal portofolio; gunakan Half-Kelly untuk menghitung bobot ideal per posisi.',
    beiExamplePair: 'Membatasi satu posisi saham lapis dua maksimal 5–10% modal agar koreksi ARB tidak memukul total ekuitas.',
  },
  {
    id: 'edge-mvo-kelly',
    sourceTheoryId: 'theory-0101',
    targetTheoryId: 'theory-0901',
    relationType: 'complement',
    correlationScore: 0.62,
    correlationMethodNote: 'Keduanya mengoptimalkan pertumbuhan portofolio dengan pembatasan varians melalui pendekatan periode tunggal vs geometrik.',
    directionLabel: 'Mengatur skala posisi dengan',
    bridgeSummary:
      'MVO berfokus pada efisiensi ragam antar periode tunggal, sedangkan Kriteria Kelly mengoptimalkan laju pertumbuhan geometrik majemuk jangka panjang dari taruhan berulang.',
    whenToChooseAOverB:
      'Gunakan MVO untuk menentukan komposisi persentase antar sektor/aset, lalu kendalikan ukuran eksposur total (leverage atau porsi kas) lewat Half-Kelly.',
    beiExamplePair: 'Menentukan kombinasi bobot bank/konsumer lewat diversifikasi sambil menjaga bobot saham berkeyakinan tinggi tidak melebihi batas Kelly aman.',
  },
  {
    id: 'edge-var-araarb',
    sourceTheoryId: 'theory-0921',
    targetTheoryId: 'theory-1511',
    relationType: 'bei_application',
    correlationScore: -0.63,
    correlationMethodNote: 'Risiko tersembunyi negatif: penguncian likuiditas ARB menyebabkan kerugian riil menyimpang dari asumsi VaR normal.',
    directionLabel: 'Menghadapi risiko ekor di',
    bridgeSummary:
      'Perhitungan Value at Risk berbasis distribusi normal dapat meremehkan kerugian riil di BEI ketika mekanisme Auto Rejection Bawah (ARB) mengunci antrean jual selama beberapa hari berturut-turut.',
    whenToChooseAOverB:
      'Pakai VaR sebagai baseline risiko harian pada saham likuid LQ45, dan tambahkan skenario stress test ARB bertingkat untuk saham berkapitalisasi kecil.',
    beiExamplePair: 'Volatilitas ekstrem Maret 2020 mengaktifkan ARB dan trading halt IHSG yang melampaui estimasi VaR 99% normal.',
    relatedCaseId: 'covid-halt-march-2020',
  },
  {
    id: 'edge-apt-taylor',
    sourceTheoryId: 'theory-0511',
    targetTheoryId: 'theory-0151',
    relationType: 'complement',
    correlationScore: 0.69,
    correlationMethodNote: 'Kejutan selisih suku bunga Taylor Rule langsung memengaruhi faktor premi risiko makro pada APT.',
    directionLabel: 'Menjelaskan faktor suku bunga pada',
    bridgeSummary:
      'Taylor Rule membantu memprediksi respons suku bunga acuan bank sentral terhadap inflasi, yang menjadi salah satu faktor risiko makro paling dominan dalam kerangka multi-faktor APT.',
    whenToChooseAOverB:
      'Baca Taylor Rule untuk memperkirakan rezim suku bunga ke depan, lalu ukur sensitivitas sektor portofolio Anda melalui faktor suku bunga APT.',
    beiExamplePair: 'Kenaikan BI-Rate 2022–2024 menekan emiten berdurasi panjang & utang mengambang sekaligus menguntungkan bank ber-CASA kuat.',
    relatedCaseId: 'rate-hike-duration-rotation-2022-2024',
  },
  {
    id: 'edge-duration-dcf',
    sourceTheoryId: 'theory-0711',
    targetTheoryId: 'theory-1011',
    relationType: 'complement',
    correlationScore: -0.79,
    correlationMethodNote: 'Korelasi terbalik kuat terhadap suku bunga: semakin panjang durasi arus kas DCF, semakin tajam penurunan nilai saat yield naik.',
    directionLabel: 'Mengukur sensitivitas bunga pada',
    bridgeSummary:
      'Konsep Modified Duration dari pasar obligasi juga berlaku pada valuasi DCF ekuitas: saham bertumbuh yang arus kasnya bertumpu pada tahun ke-5 hingga terminal memiliki sensitivitas tinggi terhadap kenaikan suku bunga diskonto.',
    whenToChooseAOverB:
      'Pakai Modified Duration saat menilai obligasi SBN; gunakan uji sensitivitas WACC di DCF untuk mengukur "durasi ekuitas" saham pertumbuhan.',
    beiExamplePair: 'Emiten teknologi merugi di BEI terkoreksi jauh lebih tajam saat yield SBN naik dibanding emiten konsumer penghasil kas cepat.',
    relatedCaseId: 'rate-hike-duration-rotation-2022-2024',
  },
  {
    id: 'edge-ownerearnings-beneish',
    sourceTheoryId: 'theory-0041',
    targetTheoryId: 'theory-0091',
    relationType: 'complement',
    correlationScore: 0.67,
    correlationMethodNote: 'Keselarasan audit kas: skor anomali akrual Beneish yang rendah memperkuat validitas Owner Earnings.',
    directionLabel: 'Diaudit kualitas labanya dengan',
    bridgeSummary:
      'Owner Earnings mengukur kas riil yang tersisa bagi pemilik setelah pemeliharaan aset, sementara Beneish M-Score menandai anomali akuntansi ketika laba bersih melonjak lewat piutang atau kapitalisasi biaya.',
    whenToChooseAOverB:
      'Gunakan Beneish M-Score sebagai bendera peringatan forensik awal, lalu hitung Owner Earnings untuk menemukan daya cetak kas sesungguhnya.',
    beiExamplePair: 'Memeriksa kesesuaian pertumbuhan laba bersih terhadap arus kas operasi sebelum menambah bobot saham konstruksi atau distribusi.',
  },
  {
    id: 'edge-dupont-kmv',
    sourceTheoryId: 'theory-0061',
    targetTheoryId: 'theory-2101',
    relationType: 'contrast',
    correlationScore: -0.68,
    correlationMethodNote: 'Trade-off leverage berlawanan: kenaikan pengali utang DuPont mempersempit jarak keamanan gagal bayar KMV.',
    directionLabel: 'Menguji sisi gelap leverage pada',
    bridgeSummary:
      'Dekomposisi DuPont menunjukkan bahwa pengali utang (Assets/Equity) mendongkrak ROE, tetapi KMV Distance-to-Default memperingatkan bahwa utang berlebih mempersempit jarak perusahaan menuju gagal bayar.',
    whenToChooseAOverB:
      'Jika ROE tinggi terutama berasal dari Net Margin & Asset Turnover (DuPont), risiko kredit rendah; jika berasal dari Equity Multiplier tinggi, wajib cek KMV / Altman Z.',
    beiExamplePair: 'Membedakan ROE emiten konsumer efisien dari ROE perusahaan non-bank yang membebani neraca dengan utang jangka pendek.',
    relatedCaseId: 'leverage-accrual-distress-2020-2023',
  },
  {
    id: 'edge-ccc-kmv',
    sourceTheoryId: 'theory-3011',
    targetTheoryId: 'theory-2101',
    relationType: 'complement',
    correlationScore: 0.72,
    correlationMethodNote: 'Perlambatan siklus konversi kas menjadi indikator awal peningkatan probabilitas gagal bayar EDF.',
    directionLabel: 'Mendeteksi dini tekanan likuiditas',
    bridgeSummary:
      'Cash Conversion Cycle (CCC) yang melambat membuat kas macet di piutang dan persediaan berbulan-bulan sebelum rasio gagal bayar KMV atau restrukturisasi utang muncul ke permukaan.',
    whenToChooseAOverB:
      'Pantau tren kuartalan CCC untuk deteksi operasional dini, lalu ukur risiko solvabilitas neraca keseluruhan memakai Distance-to-Default atau O-Score.',
    beiExamplePair: 'Lonjakan hari tagih piutang pada emiten proyek BEI menjadi indikator awal stres arus kas sebelum gagal bayar kupon obligasi.',
    relatedCaseId: 'leverage-accrual-distress-2020-2023',
  },
  {
    id: 'edge-mm-ohlson',
    sourceTheoryId: 'theory-1001',
    targetTheoryId: 'theory-2111',
    relationType: 'contrast',
    correlationScore: -0.76,
    correlationMethodNote: 'Berlawanan di dunia nyata: netralitas struktur modal MM runtuh ketika skor probabilitas kebangkrutan O-Score melonjak.',
    directionLabel: 'Diimbangi biaya distres oleh',
    bridgeSummary:
      'Teorema Modigliani-Miller ideal menyatakan struktur utang vs ekuitas tidak mengubah nilai perusahaan, namun Ohlson O-Score menunjukkan bahwa friksi biaya kebangkrutan membuat leverage ekstrem menghancurkan nilai.',
    whenToChooseAOverB:
      'Gunakan MM sebagai tolok ukur teori agar tidak tertipu rekayasa finansial sederhana (stock split/refinancing kosmetik); pakai O-Score untuk mengukur risiko riil kebangkrutan.',
    beiExamplePair: 'Evaluasi emiten berutang tinggi di BEI yang melakukan aksi korporasi penerbitan saham baru demi menekan rasio gagal bayar.',
  },
  {
    id: 'edge-peg-dcf',
    sourceTheoryId: 'theory-0081',
    targetTheoryId: 'theory-1011',
    relationType: 'contrast',
    correlationScore: 0.63,
    correlationMethodNote: 'Proksi korelasi moderat: PEG selaras dengan DCF selama struktur modal stabil dan ROIC konsisten.',
    directionLabel: 'Menyederhanakan proyeksi arus kas',
    bridgeSummary:
      'Rasio PEG menyatukan valuasi P/E dengan laju pertumbuhan EPS dalam satu angka praktis, sedangkan DCF menuntut proyeksi lengkap belanja modal, pajak, perubahan modal kerja, dan biaya modal.',
    whenToChooseAOverB:
      'Gunakan PEG untuk penyaringan cepat emiten bertumbuh (GARP); beralih ke DCF ketika melakukan riset mendalam sebelum mengambil bobot besar.',
    beiExamplePair: 'Menyaring emiten kesehatan atau ritel konsumer dengan PEG < 1x terlebih dahulu lalu menguji margin ekspansi lewat model DCF.',
  },
  {
    id: 'edge-gordon-mmdiv',
    sourceTheoryId: 'theory-1101',
    targetTheoryId: 'theory-1111',
    relationType: 'contrast',
    correlationScore: -0.72,
    correlationMethodNote: 'Pandangan berlawanan atas relevansi kebijakan dividen dalam penciptaan nilai ekuitas.',
    directionLabel: 'Berbeda pandangan atas nilai dividen dengan',
    bridgeSummary:
      'Gordon Growth Model menilai saham langsung dari aliran dividen bertumbuh (D1/(Ke-g)), sedangkan Teorema Dividen MM membuktikan pembagian dividen bersifat netral jika perusahaan tetap berinvestasi sama.',
    whenToChooseAOverB:
      'Pakai Gordon DDM untuk bank besar atau emiten matang dengan payout stabil; ingat prinsip MM saat harga saham turun sebesar dividen pada ex-date.',
    beiExamplePair: 'Evaluasi ekspektasi return saham bank BUMN pembayar dividen rutin sambil memahami penyesuaian harga otomatis saat ex-date.',
    relatedCaseId: 'dividend-trap-exdate-2023',
  },
  {
    id: 'edge-ownerearnings-payout',
    sourceTheoryId: 'theory-0041',
    targetTheoryId: 'theory-1131',
    relationType: 'prerequisite',
    correlationScore: 0.80,
    correlationMethodNote: 'Keberlanjutan pembayaran dividen jangka panjang sangat bergantung pada surplus Owner Earnings.',
    directionLabel: 'Menjamin keberlanjutan bagi',
    bridgeSummary:
      'Payout ratio terhadap laba akuntansi bisa terlihat aman padahal kas bebas pemilik (Owner Earnings) negatif akibat belanja modal besar; cakupan arus kas bebas adalah kunci keamanan dividen.',
    whenToChooseAOverB:
      'Selalu cocokkan total kas dividen tahunan dengan Owner Earnings atau Free Cash Flow, bukan hanya laba bersih akuntansi.',
    beiExamplePair: 'Menghindari jebakan dividend trap pada emiten dengan yield sesaat 15–20% ketika arus kas operasi mulai menyusut.',
    relatedCaseId: 'dividend-trap-exdate-2023',
  },
  {
    id: 'edge-casa-nim',
    sourceTheoryId: 'theory-2611',
    targetTheoryId: 'theory-2601',
    relationType: 'prerequisite',
    correlationScore: 0.89,
    correlationMethodNote: 'Korelasi struktural terkuat di perbankan BEI: porsi CASA tinggi langsung menekan CoF dan menjaga NIM.',
    directionLabel: 'Menjaga efisiensi spread',
    bridgeSummary:
      'Rasio dana murah (giro & tabungan / CASA) yang dominan menekan Biaya Dana (Cost of Funds), sehingga bank mampu mempertahankan Net Interest Margin (NIM) tinggi tanpa harus menyalurkan kredit berisiko.',
    whenToChooseAOverB:
      'Cek rasio CASA untuk menilai keunggulan struktural pendanaan bank; cek tren NIM untuk memantau hasil akhir spread bunga bersih di laporan laba rugi.',
    beiExamplePair: 'Bank KBMI 4 ber-CASA > 70% mampu menjaga NIM tangguh saat biaya deposito perbankan naik.',
    relatedCaseId: 'rights-issue-digital-banking-2021',
  },
  {
    id: 'edge-nim-taylor',
    sourceTheoryId: 'theory-2601',
    targetTheoryId: 'theory-0511',
    relationType: 'bei_application',
    correlationScore: 0.55,
    correlationMethodNote: 'Kenaikan BI-Rate sesuai Taylor Rule menopang NIM bank ber-CASA kuat, meski menekan bank dana mahal.',
    directionLabel: 'Menguji sensitivitas suku bunga di',
    bridgeSummary:
      'Siklus kenaikan suku bunga acuan yang diproyeksikan Taylor Rule memengaruhi penyesuaian suku bunga deposito lebih cepat dibanding bunga kredit pada bank bermodal dana mahal, menekan NIM secara asimetris.',
    whenToChooseAOverB:
      'Gunakan Taylor Rule untuk memetakan siklus pengetatan BI-Rate dan bandingkan dampaknya terhadap NIM bank besar vs bank digital ber-PBV tinggi.',
    beiExamplePair: 'Kenaikan suku bunga 2022–2023 menggeser minat pasar dari bank digital bervaluasi PBV tinggi ke bank konvensional ber-CASA kuat.',
    relatedCaseId: 'rights-issue-digital-banking-2021',
  },
  {
    id: 'edge-ticksize-fca',
    sourceTheoryId: 'theory-1501',
    targetTheoryId: 'theory-1521',
    relationType: 'bei_application',
    correlationScore: 0.66,
    correlationMethodNote: 'Perubahan papan FCA langsung menggeser fraksi harga minimum ke Rp1 dan struktur likuiditas order book.',
    directionLabel: 'Mengubah mikrostruktur order book di',
    bridgeSummary:
      'Saham yang masuk Papan Pemantauan Khusus (notasi khusus / FCA BEI) berpindah dari continuous auction ke periodic call auction dengan fraksi harga minimum Rp1 sehingga spread dan likuiditas berubah drastis.',
    whenToChooseAOverB:
      'Kenali aturan Fraksi Harga untuk eksekusi limit order di papan reguler, lalu wajib cek status Papan Pemantauan Khusus sebelum membeli saham berharga rendah.',
    beiExamplePair: 'Saham bermasalah likuiditas atau ekuitas negatif di BEI berpindah ke mekanisme FCA periodic auction dengan batasan auto rejection berbeda.',
    relatedCaseId: 'special-monitoring-fca-2024',
  },
  {
    id: 'edge-rsi-macd',
    sourceTheoryId: 'theory-0231',
    targetTheoryId: 'theory-0251',
    relationType: 'complement',
    correlationScore: 0.64,
    correlationMethodNote: 'Konfirmasi dua osilator momentum memberikan penyaringan sinyal yang lebih konsisten saat tren terbentuk.',
    directionLabel: 'Melengkapi timing momentum dengan',
    bridgeSummary:
      'MACD memantau arah dan percepatan tren rata-rata bergerak, sementara RSI membaca kejenuhan ayunan jangka pendek (overbought/oversold) agar entri tidak mengejar harga pucuk.',
    whenToChooseAOverB:
      'Andalkan MACD saat pasar sedang trending kuat; prioritaskan RSI ketika harga bergerak menyamping (sideways) di rentang support-resistance.',
    beiExamplePair: 'Menunggu RSI keluar dari jenuh jual saat MACD mulai menyilang ke atas pada saham likuid BEI pasca-koreksi.',
  },
  {
    id: 'edge-ou-garch',
    sourceTheoryId: 'theory-0311',
    targetTheoryId: 'theory-0321',
    relationType: 'complement',
    correlationScore: 0.76,
    correlationMethodNote: 'Integrasi parameter mean-reversion OU dengan estimasi varians bersyarat GARCH meningkatkan stabilitas rasio Sharpe.',
    directionLabel: 'Menyesuaikan lebar pita risiko lewat',
    bridgeSummary:
      'Model Ornstein-Uhlenbeck mengukur kecepatan kembalinya spread harga ke rata-rata, sedangkan GARCH(1,1) memprediksi pengelompokan volatilitas agar batas masuk dan stop-loss dinamis mengikuti rezim gejolak pasar.',
    whenToChooseAOverB:
      'Pakai OU untuk memetakan sinyal mean reversion antar dua saham berkointegrasi; tambahkan GARCH untuk menyesuaikan ukuran posisi saat volatilitas melonjak.',
    beiExamplePair: 'Pasangan saham sektor perbankan BEI menyesuaikan batas entri z-score secara adaptif saat volatilitas kuartalan meningkat.',
  },
];

export function getConceptAnchorPreset(theoryId: string): ConceptAnchorPreset | undefined {
  return CONCEPT_ANCHOR_CATALOG[theoryId];
}

export function getConceptAnchorList(): ConceptAnchorPreset[] {
  return Object.values(CONCEPT_ANCHOR_CATALOG).sort((a, b) =>
    a.fallbackCode.localeCompare(b.fallbackCode)
  );
}

export function matchesConceptFilters(
  edge: ConceptRelationEdge,
  options: ConceptMatrixFilterOptions = {},
  loadedLookup?: (id: string) => InvestmentTheory | undefined
): boolean {
  const {
    relationFilter = 'all',
    correlationPreset = 'all',
    minAbsCorrelation = 0,
    familyFilter = 'all',
    familyScope = 'connected',
    searchQuery = '',
  } = options;

  if (relationFilter !== 'all' && edge.relationType !== relationFilter) return false;

  const absCorr = Math.abs(edge.correlationScore);
  if (minAbsCorrelation > 0 && absCorr + 1e-9 < minAbsCorrelation) return false;

  if (correlationPreset === 'strong' && absCorr < 0.75) return false;
  if (correlationPreset === 'moderate' && (absCorr < 0.45 || absCorr >= 0.75)) return false;
  if (correlationPreset === 'inverse' && edge.correlationScore >= 0) return false;

  const srcDom = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId]?.domainId;
  const tgtDom = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId]?.domainId;

  if (familyFilter !== 'all') {
    const srcFam = srcDom ? getDomainFinanceFamily(srcDom).id : undefined;
    const tgtFam = tgtDom ? getDomainFinanceFamily(tgtDom).id : undefined;
    if (familyScope === 'internal') {
      if (srcFam !== familyFilter || tgtFam !== familyFilter) return false;
    } else if (srcFam !== familyFilter && tgtFam !== familyFilter) {
      return false;
    }
  }

  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;

  const srcPreset = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId];
  const tgtPreset = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId];
  const srcLoaded = loadedLookup?.(edge.sourceTheoryId);
  const tgtLoaded = loadedLookup?.(edge.targetTheoryId);
  const srcFamLabel = srcDom ? getDomainFinanceFamily(srcDom).label : '';
  const tgtFamLabel = tgtDom ? getDomainFinanceFamily(tgtDom).label : '';

  const hay = [
    srcPreset?.fallbackTitle ?? '',
    srcPreset?.fallbackCode ?? '',
    srcLoaded?.title ?? '',
    srcLoaded?.domainLabel ?? '',
    srcFamLabel,
    tgtPreset?.fallbackTitle ?? '',
    tgtPreset?.fallbackCode ?? '',
    tgtLoaded?.title ?? '',
    tgtLoaded?.domainLabel ?? '',
    tgtFamLabel,
    edge.bridgeSummary,
    edge.whenToChooseAOverB,
    edge.beiExamplePair,
    edge.correlationMethodNote,
  ]
    .join(' ')
    .toLowerCase();

  return hay.includes(q);
}

export function getConceptNeighborhood(
  centerTheoryId: string,
  filterOrOptions: ConceptRelationFilter | ConceptMatrixFilterOptions = 'all',
  loadedLookup?: (id: string) => InvestmentTheory | undefined
): ConceptConstellationNode[] {
  const options: ConceptMatrixFilterOptions =
    typeof filterOrOptions === 'string'
      ? { relationFilter: filterOrOptions }
      : filterOrOptions;

  const results: ConceptConstellationNode[] = [];
  for (const edge of CONCEPT_RELATION_EDGES) {
    if (!matchesConceptFilters(edge, options, loadedLookup)) continue;

    if (edge.sourceTheoryId === centerTheoryId) {
      const targetPreset = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId];
      if (!targetPreset) continue;
      results.push({
        theoryId: edge.targetTheoryId,
        edge,
        isIncoming: false,
        domainId: targetPreset.domainId,
        fallbackTitle: targetPreset.fallbackTitle,
        fallbackCode: targetPreset.fallbackCode,
      });
    } else if (edge.targetTheoryId === centerTheoryId) {
      const sourcePreset = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId];
      if (!sourcePreset) continue;
      results.push({
        theoryId: edge.sourceTheoryId,
        edge,
        isIncoming: true,
        domainId: sourcePreset.domainId,
        fallbackTitle: sourcePreset.fallbackTitle,
        fallbackCode: sourcePreset.fallbackCode,
      });
    }
  }
  return results;
}

export function buildDomainMatrixData(
  filterOrOptions: ConceptRelationFilter | ConceptMatrixFilterOptions = 'all',
  loadedLookup?: (id: string) => InvestmentTheory | undefined
): DomainMatrixResult {
  const options: ConceptMatrixFilterOptions =
    typeof filterOrOptions === 'string'
      ? { relationFilter: filterOrOptions }
      : filterOrOptions;

  const matchingEdges = CONCEPT_RELATION_EDGES.filter((edge) =>
    matchesConceptFilters(edge, options, loadedLookup)
  );

  const hasNarrowingFilter =
    (options.relationFilter && options.relationFilter !== 'all') ||
    (options.correlationPreset && options.correlationPreset !== 'all') ||
    (options.minAbsCorrelation && options.minAbsCorrelation > 0) ||
    (options.familyFilter && options.familyFilter !== 'all') ||
    Boolean(options.searchQuery && options.searchQuery.trim().length > 0);

  const involvedDomainIds = new Set<TheoryDomainId>();
  const sourceEdgesForDomains = hasNarrowingFilter ? matchingEdges : CONCEPT_RELATION_EDGES;
  for (const edge of sourceEdgesForDomains) {
    const src = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId]?.domainId;
    const tgt = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId]?.domainId;
    if (src) involvedDomainIds.add(src);
    if (tgt) involvedDomainIds.add(tgt);
  }

  const domains = THEORY_DOMAIN_SUMMARIES.filter((d) => involvedDomainIds.has(d.id))
    .map((d) => ({
      id: d.id,
      shortLabel: d.shortLabel,
      accentHex: d.accentHex,
      order: d.order,
      familyId: getDomainFinanceFamily(d.id).id,
    }))
    .sort((a, b) => a.order - b.order);

  const cells: DomainMatrixCell[] = [];
  let maxCount = 0;

  for (const row of domains) {
    for (const col of domains) {
      const cellEdges = matchingEdges.filter((edge) => {
        const srcDom = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId]?.domainId;
        const tgtDom = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId]?.domainId;
        if (!srcDom || !tgtDom) return false;
        return (
          (srcDom === row.id && tgtDom === col.id) ||
          (srcDom === col.id && tgtDom === row.id)
        );
      });
      if (cellEdges.length > maxCount) maxCount = cellEdges.length;

      let avgCorrelation: number | null = null;
      let maxAbsCorrelation = 0;
      let dominantDirection: DomainMatrixCell['dominantDirection'] = 'none';

      if (cellEdges.length > 0) {
        const sumCorr = cellEdges.reduce((acc, e) => acc + e.correlationScore, 0);
        avgCorrelation = Number((sumCorr / cellEdges.length).toFixed(2));
        maxAbsCorrelation = Math.max(...cellEdges.map((e) => Math.abs(e.correlationScore)));
        const hasPos = cellEdges.some((e) => e.correlationScore >= 0);
        const hasNeg = cellEdges.some((e) => e.correlationScore < 0);
        dominantDirection = hasPos && hasNeg ? 'mixed' : hasNeg ? 'negative' : 'positive';
      }

      cells.push({
        rowDomainId: row.id,
        colDomainId: col.id,
        count: cellEdges.length,
        edges: cellEdges,
        avgCorrelation,
        maxAbsCorrelation,
        dominantDirection,
      });
    }
  }

  const avgAbsCorrelation =
    matchingEdges.length > 0
      ? Number(
          (
            matchingEdges.reduce((acc, e) => acc + Math.abs(e.correlationScore), 0) /
            matchingEdges.length
          ).toFixed(2)
        )
      : 0;

  return {
    domains,
    cells,
    maxCount,
    totalMatchingEdges: matchingEdges.length,
    avgAbsCorrelation,
  };
}

export function filterConceptEdges(
  edges: ConceptRelationEdge[],
  searchQuery: string,
  relationFilter: ConceptRelationFilter,
  loadedLookup?: (id: string) => InvestmentTheory | undefined
): ConceptRelationEdge[] {
  return edges.filter((edge) =>
    matchesConceptFilters(edge, { searchQuery, relationFilter }, loadedLookup)
  );
}

export function createDefaultConceptMapState(): ConceptMapLocalState {
  return {
    lastCenterTheoryId: 'theory-0001',
    pinnedEdgeIds: [],
    synthesisNotesByEdgeId: {},
    updatedAtIso: new Date(0).toISOString(),
  };
}

export function sanitizeSynthesisNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, MAX_NOTE_CHARS);
}

export function loadLocalConceptMapState(): ConceptMapLocalState {
  if (typeof window === 'undefined') return createDefaultConceptMapState();
  try {
    const raw = window.localStorage.getItem(CONCEPT_MAP_STORAGE_KEY);
    if (!raw) return createDefaultConceptMapState();
    const parsed = JSON.parse(raw) as Partial<ConceptMapLocalState>;
    const validIds = new Set(CONCEPT_RELATION_EDGES.map((e) => e.id));

    const lastCenterTheoryId =
      typeof parsed.lastCenterTheoryId === 'string' &&
      isValidTheoryIdFormat(parsed.lastCenterTheoryId) &&
      parsed.lastCenterTheoryId in CONCEPT_ANCHOR_CATALOG
        ? parsed.lastCenterTheoryId
        : 'theory-0001';

    const pinnedEdgeIds = Array.isArray(parsed.pinnedEdgeIds)
      ? Array.from(
          new Set(
            parsed.pinnedEdgeIds.filter(
              (id): id is string => typeof id === 'string' && validIds.has(id)
            )
          )
        ).slice(0, MAX_PINNED_EDGES)
      : [];

    const synthesisNotesByEdgeId: Record<string, string> = {};
    if (
      parsed.synthesisNotesByEdgeId &&
      typeof parsed.synthesisNotesByEdgeId === 'object' &&
      !Array.isArray(parsed.synthesisNotesByEdgeId)
    ) {
      for (const [edgeId, note] of Object.entries(parsed.synthesisNotesByEdgeId).slice(
        0,
        MAX_SYNTHESIS_NOTES
      )) {
        if (!validIds.has(edgeId)) continue;
        const clean = sanitizeSynthesisNote(note);
        if (clean.trim().length > 0) {
          synthesisNotesByEdgeId[edgeId] = clean;
        }
      }
    }

    return {
      lastCenterTheoryId,
      pinnedEdgeIds,
      synthesisNotesByEdgeId,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' && parsed.updatedAtIso
          ? parsed.updatedAtIso
          : new Date().toISOString(),
    };
  } catch {
    return createDefaultConceptMapState();
  }
}

export function saveLocalConceptMapState(state: ConceptMapLocalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONCEPT_MAP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore local storage limits or private browsing mode gracefully
  }
}

export function togglePinnedConceptEdge(
  prev: ConceptMapLocalState,
  edgeId: string,
  nowIso = new Date().toISOString()
): ConceptMapLocalState {
  const exists = prev.pinnedEdgeIds.includes(edgeId);
  const nextPinned = exists
    ? prev.pinnedEdgeIds.filter((id) => id !== edgeId)
    : [edgeId, ...prev.pinnedEdgeIds].slice(0, MAX_PINNED_EDGES);
  return {
    ...prev,
    pinnedEdgeIds: nextPinned,
    updatedAtIso: nowIso,
  };
}

export function updateConceptSynthesisNote(
  prev: ConceptMapLocalState,
  edgeId: string,
  note: string,
  nowIso = new Date().toISOString()
): ConceptMapLocalState {
  const clean = sanitizeSynthesisNote(note);
  const nextNotes = { ...prev.synthesisNotesByEdgeId };
  if (clean.trim().length === 0) {
    delete nextNotes[edgeId];
  } else {
    nextNotes[edgeId] = clean;
  }
  return {
    ...prev,
    synthesisNotesByEdgeId: nextNotes,
    updatedAtIso: nowIso,
  };
}

export function formatConceptSynthesisMarkdown(
  state: ConceptMapLocalState,
  loadedLookup?: (id: string) => InvestmentTheory | undefined
): string {
  const edgeById = new Map(CONCEPT_RELATION_EDGES.map((e) => [e.id, e]));
  const relevantIds = Array.from(
    new Set([...state.pinnedEdgeIds, ...Object.keys(state.synthesisNotesByEdgeId)])
  ).filter((id) => edgeById.has(id));

  const lines: string[] = [
    '# Catatan Sintesis Peta Konsep Hub Teori WealthRio',
    `Diekspor: ${new Date().toLocaleDateString('id-ID')}`,
    '',
  ];

  if (relevantIds.length === 0) {
    lines.push('Belum ada koneksi yang disematkan atau catatan sintesis lokal tersimpan.');
    return lines.join('\n');
  }

  for (const id of relevantIds) {
    const edge = edgeById.get(id)!;
    const srcTitle =
      loadedLookup?.(edge.sourceTheoryId)?.title ??
      CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId]?.fallbackTitle ??
      edge.sourceTheoryId;
    const tgtTitle =
      loadedLookup?.(edge.targetTheoryId)?.title ??
      CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId]?.fallbackTitle ??
      edge.targetTheoryId;
    const pinnedTag = state.pinnedEdgeIds.includes(id) ? ' [Disematkan]' : '';
    const note = state.synthesisNotesByEdgeId[id];

    lines.push(`## ${srcTitle} ↔ ${tgtTitle}${pinnedTag}`);
    lines.push(`- Relasi: ${edge.directionLabel}`);
    lines.push(`- Jembatan Konsep: ${edge.bridgeSummary}`);
    lines.push(`- Panduan Praktis: ${edge.whenToChooseAOverB}`);
    if (note) {
      lines.push(`- Catatan Pribadi: ${note}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
