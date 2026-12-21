/**
 * Curated Real-World BEI / IDX Corporate Intelligence Pack for Module 02
 * (Equity Research, Valuation, Company Intelligence, Financial DNA, Corporate Relations & Thesis).
 *
 * All curated entries are grounded in public BEI/IDX disclosures, company reports,
 * and verified 2024-2026 Indonesian market news. Non-curated issuers fall back to
 * rational, sector-aware templates explicitly tagged as AI_DERIVED_SECTOR_MODEL.
 */

export type CuratedRelationType =
  | 'OWNS'
  | 'AFFILIATED_WITH'
  | 'DIRECTOR_OF'
  | 'COMMISSIONER_OF'
  | 'HAS_CONTRACT_WITH'
  | 'SUPPLIES_TO'
  | 'PURCHASES_FROM'
  | 'PARTICIPATES_IN_PROJECT'
  | 'LOCATED_NEAR'
  | 'RELATED_PARTY_TRANSACTION'
  | 'FORMERLY_CONNECTED_TO';

export type CuratedEventKind =
  | 'Expansion'
  | 'New Project'
  | 'Procurement'
  | 'Hiring'
  | 'Licensing'
  | 'Production Capacity'
  | 'Export / Import'
  | 'Operational Disruption'
  | 'Acquisition'
  | 'Contract Announcement'
  | 'Facility Development'
  | 'Regulatory Change'
  | 'Other Corporate Event';

export interface CuratedSubsidiary {
  name: string;
  ownershipPct: number;
  lineOfBusiness: string;
}

export interface CuratedCorporateAction {
  actionType: 'STOCK_SPLIT' | 'REVERSE_SPLIT' | 'RIGHTS_ISSUE' | 'BONUS_SHARES' | 'SPIN_OFF' | 'MERGER' | 'BUYBACK';
  announcementDate?: string;
  effectiveDate: string;
  ratioNumerator?: number;
  ratioDenominator?: number;
  exercisePrice?: number;
  description: string;
  sourceProvider: string;
}

export interface CuratedRelationship {
  sourceKey: string;
  targetKey: string;
  targetName: string;
  targetType:
    | 'LISTED_COMPANY'
    | 'PRIVATE_COMPANY'
    | 'SUBSIDIARY'
    | 'DIRECTOR'
    | 'COMMISSIONER'
    | 'SHAREHOLDER'
    | 'SUPPLIER'
    | 'CUSTOMER'
    | 'CONTRACTOR'
    | 'PROJECT'
    | 'FACILITY'
    | 'COMMODITY'
    | 'GOVERNMENT_INSTITUTION';
  relationType: CuratedRelationType;
  classification: 'VERIFIED' | 'INDICATED' | 'HYPOTHESIS';
  confidence: number;
  validFrom?: string;
  excerpt: string;
  source: string;
  url?: string;
}

export interface CuratedEvent {
  title: string;
  kind: CuratedEventKind;
  eventDate: string;
  publicationDate: string;
  sourceName: string;
  sourceUrl?: string;
  excerpt: string;
  confidence: number;
  verificationStatus: 'VERIFIED' | 'PENDING';
  financialImplication: string;
  projectTag?: string;
  polarity: 'POSITIVE' | 'NEGATIVE' | 'MIXED' | 'UNKNOWN';
}

export interface CuratedNarrative {
  statement: string;
  category: string;
  speaker: string;
  publicationDate: string;
  reportingPeriod: string;
  sourceDocument: string;
  sourceUrl?: string;
}

export interface CuratedCatalyst {
  title: string;
  catalystType: 'EARNINGS' | 'DIVIDEND' | 'EXPANSION' | 'REGULATORY' | 'M_AND_A' | 'MACRO';
  expectedWindow: string;
  direction: 'POSITIVE' | 'NEGATIVE' | 'BINARY';
  probabilityPct: number;
  expectedImpactSummary: string;
  sourceRef: string;
}

export interface CuratedRisk {
  riskTitle: string;
  riskCategory: 'COMPETITIVE' | 'MACRO' | 'REGULATORY' | 'COMMODITY' | 'BALANCE_SHEET' | 'EXECUTION';
  probability: 'HIGH' | 'MEDIUM' | 'LOW';
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  earlyWarningIndicator: string;
  mitigationPlan: string;
}

export interface CuratedEvidence {
  claim: string;
  source: string;
  publicationDate: string;
  dataPeriod: string;
  evidenceCategory: 'VERIFIED_FACT' | 'CALCULATED_METRIC' | 'ANALYST_ASSUMPTION' | 'AI_INTERPRETATION';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  linkedSectionKey: string;
  notes?: string;
}

export interface BeiIssuerEnrichment {
  overview?: string;
  competitiveLandscape?: string;
  auditor?: string;
  subsidiaries?: CuratedSubsidiary[];
  corporateActions?: CuratedCorporateAction[];
  relationships: CuratedRelationship[];
  events: CuratedEvent[];
  narratives: CuratedNarrative[];
  catalysts: CuratedCatalyst[];
  risks: CuratedRisk[];
  evidence: CuratedEvidence[];
}

export const CURATED_BEI_MODULE2: Record<string, BeiIssuerEnrichment> = {
  BBCA: {
    overview:
      'Bank swasta terbesar di Indonesia berdasarkan kapitalisasi pasar dengan keunggulan dana murah (CASA >80%), kualitas aset terbaik di kelas KBMI IV, serta ekosistem transaksi digital BCA mobile, myBCA, dan KlikBCA.',
    competitiveLandscape:
      'Bersaing di segmen KBMI IV melawan BBRI, BMRI, dan BBNI. Keunggulan kompetitif struktural (moat) berasal dari biaya dana terendah industri berkat dominasi rekening transaksi ritel/korporasi, disiplin underwriting kredit, dan rasio NPL konservatif.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    subsidiaries: [
      { name: 'PT Bank BCA Syariah', ownershipPct: 99.99, lineOfBusiness: 'Perbankan Syariah' },
      { name: 'PT Bank Digital BCA (blu)', ownershipPct: 99.99, lineOfBusiness: 'Perbankan Digital' },
      { name: 'PT BCA Finance', ownershipPct: 99.58, lineOfBusiness: 'Pembiayaan Otomotif' },
      { name: 'PT BCA Sekuritas', ownershipPct: 90.0, lineOfBusiness: 'Sekuritas & Bank Investasi' },
      { name: 'PT Asuransi Umum BCA', ownershipPct: 75.0, lineOfBusiness: 'Asuransi Umum' },
    ],
    corporateActions: [
      {
        actionType: 'STOCK_SPLIT',
        announcementDate: '2021-07-29',
        effectiveDate: '2021-10-13',
        ratioNumerator: 5,
        ratioDenominator: 1,
        description: 'Pemecahan nilai nominal saham (Stock Split) rasio 1:5 untuk meningkatkan likuiditas ritel.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
      {
        actionType: 'BUYBACK',
        announcementDate: '2025-03-14',
        effectiveDate: '2025-03-25',
        description: 'Program kesiapan pembelian kembali saham (buyback) untuk menjaga stabilitas pasar di tengah volatilitas arus modal asing.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'DJARUM_GROUP', targetKey: 'BBCA', targetName: 'PT Dwimuria Investama Andalan (Grup Djarum)', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali utama BBCA (~54,94%).', source: 'Laporan Tahunan BBCA / BEI' },
      { sourceKey: 'BBCA', targetKey: 'BCADIGITAL', targetName: 'PT Bank Digital BCA (blu)', targetType: 'SUBSIDIARY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Entitas anak perbankan digital untuk akuisisi nasabah muda & ekosistem e-commerce.', source: 'Laporan Tahunan BBCA' },
      { sourceKey: 'BBCA', targetKey: 'BCAS', targetName: 'PT Bank BCA Syariah', targetType: 'SUBSIDIARY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Anak usaha perbankan syariah inti grup BCA.', source: 'Laporan Tahunan BBCA' },
      { sourceKey: 'BBCA', targetKey: 'BI_RATE', targetName: 'Bank Indonesia (Suku Bunga Acuan & Likuiditas)', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'HAS_CONTRACT_WITH', classification: 'VERIFIED', confidence: 0.9, excerpt: 'Sensitivitas NIM & biaya dana terhadap kebijakan BI Rate serta insentif likuiditas KLM.', source: 'Publikasi BI & Paparan Publik BBCA' },
    ],
    events: [
      {
        title: 'Kinerja Laba Bersih BBCA 2025–2026 Tetap Resilien di Kisaran Rp45–54 Triliun',
        kind: 'Other Corporate Event',
        eventDate: '2026-10-25',
        publicationDate: '2026-10-28',
        sourceName: 'Pluang / Kabar Bursa / Laporan Publik BBCA',
        excerpt: 'Akumulasi laba bersih konsolidasian BBCA tetap memimpin efisiensi dan kualitas aset perbankan nasional di tengah dinamika suku bunga.',
        confidence: 0.92,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga ROE >20% dan kapasitas dividen interim serta final yang stabil.',
        polarity: 'POSITIVE',
      },
      {
        title: 'Akselerasi Transaksi Digital myBCA & Penguatan Ekosistem CASA >80%',
        kind: 'Expansion',
        eventDate: '2026-06-15',
        publicationDate: '2026-06-20',
        sourceName: 'Paparan Publik BBCA / IDX',
        excerpt: 'Pertumbuhan volume transaksi digital menekan rasio biaya operasional terhadap pendapatan (CIR) dan mengunci biaya dana murah.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menopang Net Interest Margin (NIM) tanpa ketergantungan deposito mahal.',
        projectTag: 'DIGITAL_BANKING',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan menargetkan pertumbuhan kredit yang sehat dan selektif dengan menjaga rasio CASA di atas 80% serta kualitas aset (NPL) tetap terkendali.',
        category: 'Business Outlook',
        speaker: 'Direksi PT Bank Central Asia Tbk',
        publicationDate: '2026-01-28',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose & Press Release FY2025 BBCA',
      },
      {
        statement: 'Fokus belanja modal IT dan keamanan siber ditingkatkan untuk memperkuat reliabilitas ekosistem myBCA dan memperluas layanan wealth management.',
        category: 'Capital Expenditure',
        speaker: 'Manajemen BBCA',
        publicationDate: '2026-04-22',
        reportingPeriod: 'Q1 2026',
        sourceDocument: 'Earnings Call Q1 2026 BBCA',
      },
    ],
    catalysts: [
      { title: 'Rilis Laba Tahunan FY2026 & Pengumuman Dividen Final', catalystType: 'DIVIDEND', expectedWindow: 'Q1–Q2 2027', direction: 'POSITIVE', probabilityPct: 80, expectedImpactSummary: 'Kenaikan rasio pembayaran dividen atau dividen per saham dapat menjadi katalis re-rating.', sourceRef: 'IDX_CURATED_WEB' },
      { title: 'Siklus Pelonggaran Suku Bunga & Arus Masuk Asing ke Big Banks', catalystType: 'MACRO', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 60, expectedImpactSummary: 'Arus masuk investor asing biasanya mengutamakan likuiditas BBCA sebagai proxy utama IHSG.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Valuasi Premium & Risiko Outflow Asing MSCI', riskCategory: 'MACRO', probability: 'MEDIUM', impact: 'HIGH', earlyWarningIndicator: 'Net foreign sell harian & evaluasi bobot indeks MSCI Indonesia', mitigationPlan: 'Terapkan pembelian bertahap saat PBV turun mendekati rata-rata historis 5 tahun.' },
      { riskTitle: 'Normalisasi NIM & Persaingan Dana Murah', riskCategory: 'COMPETITIVE', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Cost of Funds (CoF) kuartalan naik >25 bps', mitigationPlan: 'Pantau retensi rasio CASA dan pertumbuhan fee-based income.' },
    ],
    evidence: [
      { claim: 'BBCA mempertahankan porsi CASA >80% dan kualitas aset terkuat di antara bank KBMI IV.', source: 'Laporan Keuangan & Paparan Publik BBCA', publicationDate: '2026-10-28', dataPeriod: '9M2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'moat' },
      { claim: 'Laba bersih kumulatif 2026 tetap solid di kisaran Rp45–54 triliun per tahun.', source: 'Rangkuman Pasar BEI / Kabar Bursa', publicationDate: '2026-10-28', dataPeriod: '9M2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'MEDIUM', linkedSectionKey: 'fundamentals' },
    ],
  },

  BBRI: {
    overview:
      'Bank BUMN terbesar di segmen UMKM, mikro, dan ultra-mikro (melalui integrasi holding Pegadaian dan PNM) dengan jaringan distribusi terluas hingga pelosok Indonesia serta platform superapp BRImo.',
    competitiveLandscape:
      'Menguasai pasar mikro dan ultra-mikro Indonesia tanpa tanding langsung berskala setara. Kompetitor utama pada korporasi/ritel adalah BMRI, BBCA, dan BBNI. Risiko siklikal utama terletak pada kualitas kredit mikro (NPL & LAR) dan beban pencadangan (CoC).',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    subsidiaries: [
      { name: 'PT Pegadaian', ownershipPct: 99.99, lineOfBusiness: 'Gadai & Pembiayaan Ultra-Mikro' },
      { name: 'PT Permodalan Nasional Madani (PNM)', ownershipPct: 99.99, lineOfBusiness: 'Pembiayaan Kelompok Ultra-Mikro' },
      { name: 'PT Bank Raya Indonesia Tbk (AGRO)', ownershipPct: 86.85, lineOfBusiness: 'Bank Digital' },
      { name: 'PT BRI Multifinance Indonesia', ownershipPct: 99.99, lineOfBusiness: 'Multifinance' },
      { name: 'PT Asuransi BRI Life', ownershipPct: 51.0, lineOfBusiness: 'Asuransi Jiwa' },
    ],
    corporateActions: [
      {
        actionType: 'RIGHTS_ISSUE',
        announcementDate: '2021-07-02',
        effectiveDate: '2021-09-13',
        ratioNumerator: 230128553,
        ratioDenominator: 1000000000,
        exercisePrice: 3400,
        description: 'PMHMETD I pembentukan Holding Ultra Mikro (inbreng Pegadaian & PNM).',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'GOI_BUMN', targetKey: 'BBRI', targetName: 'Pemerintah Republik Indonesia (Kementerian BUMN)', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali BBRI melalui saham seri A Dwiwarna & mayoritas seri B.', source: 'IDX / Laporan Tahunan BBRI' },
      { sourceKey: 'BBRI', targetKey: 'PEGADAIAN', targetName: 'PT Pegadaian', targetType: 'SUBSIDIARY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pilar Holding Ultra Mikro penyumbang pertumbuhan fee & gadai emas.', source: 'Laporan Tahunan BBRI' },
      { sourceKey: 'BBRI', targetKey: 'PNM', targetName: 'PT Permodalan Nasional Madani', targetType: 'SUBSIDIARY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Penyaluran pembiayaan Mekaar bagi segmen perempuan prasejahtera.', source: 'Laporan Tahunan BBRI' },
      { sourceKey: 'BBRI', targetKey: 'AGRO', targetName: 'PT Bank Raya Indonesia Tbk', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Entitas anak bank digital BBRI untuk gig economy.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Laba Bersih Konsolidasian 9M2026 BBRI Tembus >Rp48 Triliun dengan NII Rp117 Triliun',
        kind: 'Other Corporate Event',
        eventDate: '2026-10-30',
        publicationDate: '2026-11-02',
        sourceName: 'EmitenNews / Pluang / Laporan BRI',
        excerpt: 'Pendapatan bunga bersih memimpin industri perbankan nasional disertai perbaikan efisiensi rasio biaya terhadap pendapatan (CIR).',
        confidence: 0.92,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menopang kapasitas dividend payout ratio tinggi (~80–85%).',
        polarity: 'POSITIVE',
      },
      {
        title: 'Optimalisasi BRImo & Perbaikan Cost-to-Income Ratio (CIR)',
        kind: 'Expansion',
        eventDate: '2026-07-15',
        publicationDate: '2026-07-20',
        sourceName: 'BRI Investor Relations',
        excerpt: 'Migrasi transaksi nasabah mikro ke BRImo dan AgenBRILink meningkatkan pendapatan berbasis komisi serta menekan biaya transaksi fisik.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Meningkatkan daya saing biaya dana jangka menengah.',
        projectTag: 'BRIMO',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'BBRI memprioritaskan penguatan kualitas aset segmen mikro dan penurunan bertahap Cost of Credit sambil mempertahankan daya tarik dividen tinggi bagi pemegang saham.',
        category: 'Business Outlook',
        speaker: 'Direksi PT Bank Rakyat Indonesia (Persero) Tbk',
        publicationDate: '2026-02-12',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Analyst Briefing FY2025 BBRI',
      },
    ],
    catalysts: [
      { title: 'Normalisasi Cost of Credit (CoC) Segmen Mikro & KUR', catalystType: 'EARNINGS', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 68, expectedImpactSummary: 'Setiap penurunan CoC 20 bps memberi tambahan laba bersih material pada skala kredit >Rp1.300T.', sourceRef: 'IDX_CURATED_WEB' },
      { title: 'Dividen Interim & Final Tinggi (DPR Historis ~80%+)', catalystType: 'DIVIDEND', expectedWindow: 'Q4 2026 – Q1 2027', direction: 'POSITIVE', probabilityPct: 82, expectedImpactSummary: 'Imbal hasil dividen tinggi memberi bantalan downside pada valuasi PBV.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Tekanan Daya Beli Segmen Mikro / Ultra-Mikro', riskCategory: 'MACRO', probability: 'MEDIUM', impact: 'HIGH', earlyWarningIndicator: 'Kenaikan rasio NPL mikro >3,0% dan LAR >13%', mitigationPlan: 'Perketat seleksi penyaluran kredit baru & cadangkan CKPN memadai.' },
      { riskTitle: 'Risiko Perubahan Skema Subsidi KUR Pemerintah', riskCategory: 'REGULATORY', probability: 'LOW', impact: 'MEDIUM', earlyWarningIndicator: 'Revisi plafon atau margin subsidi bunga KUR', mitigationPlan: 'Diversifikasi ke pembiayaan komersial, payroll, dan gadai Pegadaian.' },
    ],
    evidence: [
      { claim: 'NII BBRI 9M2026 memimpin industri di kisaran Rp117 triliun dengan laba bersih >Rp48 triliun.', source: 'EmitenNews / Pluang', publicationDate: '2026-11-02', dataPeriod: '9M2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  BMRI: {
    overview:
      'Bank BUMN berorientasi wholesale & corporate banking terbesar di Indonesia dengan ekosistem superapp ritel Livin’ by Mandiri serta platform korporasi Kopra by Mandiri.',
    competitiveLandscape:
      'Unggul kuat pada sindikasi kredit korporasi, transaksi rantai pasok BUMN/swasta besar, dan pertumbuhan CASA melalui Livin’ & Kopra. Bersaing langsung dengan BBCA, BBRI, dan BBNI.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    subsidiaries: [
      { name: 'PT Bank Mandiri Taspen', ownershipPct: 51.08, lineOfBusiness: 'Perbankan Pensiunan & UMKM' },
      { name: 'PT Mandiri Sekuritas', ownershipPct: 99.99, lineOfBusiness: 'Sekuritas & Penjamin Emisi' },
      { name: 'PT Mandiri Tunas Finance', ownershipPct: 51.0, lineOfBusiness: 'Pembiayaan Otomotif' },
      { name: 'PT AXA Mandiri Financial Services', ownershipPct: 51.0, lineOfBusiness: 'Asuransi Jiwa' },
    ],
    corporateActions: [
      {
        actionType: 'STOCK_SPLIT',
        announcementDate: '2023-01-31',
        effectiveDate: '2023-04-04',
        ratioNumerator: 2,
        ratioDenominator: 1,
        description: 'Pemecahan nilai nominal saham (Stock Split) rasio 1:2 efektif 4 April 2023.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'GOI_BUMN', targetKey: 'BMRI', targetName: 'Pemerintah Republik Indonesia', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali BMRI (~52% langsung/tidak langsung).', source: 'IDX / Laporan Tahunan BMRI' },
      { sourceKey: 'BMRI', targetKey: 'BRIS', targetName: 'PT Bank Syariah Indonesia Tbk (BRIS)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.95, excerpt: 'Pemegang saham mayoritas/afiliasi strategis BRIS dengan penyesuaian status konsolidasi 2025–2026.', source: 'EmitenNews / BEI' },
    ],
    events: [
      {
        title: 'Laba Bersih 9M2026 BMRI Mencapai ~Rp45,5 Triliun dengan Pertumbuhan Kompetitif',
        kind: 'Other Corporate Event',
        eventDate: '2026-10-29',
        publicationDate: '2026-10-31',
        sourceName: 'Pluang / EmitenNews',
        excerpt: 'Ekspansi kredit wholesale berkualitas dan efisiensi Livin’ menopang pertumbuhan laba meski terdapat penyesuaian struktur konsolidasi terkait BRIS.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga posisi dua besar laba bersih perbankan nasional dan potensi dividend yield atraktif.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan fokus memonetisasi ekosistem closed-loop antara Kopra by Mandiri dan Livin’ by Mandiri untuk menekan biaya dana dan mempercepat pertumbuhan fee-based income.',
        category: 'Business Outlook',
        speaker: 'Direksi PT Bank Mandiri (Persero) Tbk',
        publicationDate: '2026-02-05',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Analyst Briefing FY2025 BMRI',
      },
    ],
    catalysts: [
      { title: 'Kenaikan Valuasi & Pembagian Dividen Final Tinggi FY2026', catalystType: 'DIVIDEND', expectedWindow: 'Q1–Q2 2027', direction: 'POSITIVE', probabilityPct: 80, expectedImpactSummary: 'Dividend yield kompetitif di kisaran atas Himbara.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Risiko Konsentrasi Kredit Korporasi Besar', riskCategory: 'BALANCE_SHEET', probability: 'LOW', impact: 'HIGH', earlyWarningIndicator: 'Peningkatan kredit dalam perhatian khusus (SM / Stage 2) korporasi', mitigationPlan: 'Diversifikasi sektor dan perkuat jaminan sindikasi.' },
    ],
    evidence: [
      { claim: 'BMRI mencetak laba bersih sekitar Rp45,5 triliun pada periode 9M2026.', source: 'Pluang / Laporan Publik BMRI', publicationDate: '2026-10-31', dataPeriod: '9M2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  BBNI: {
    overview:
      'Bank BUMN berfokus pada perbankan korporasi, internasional, dan transformasi digital ritel melalui aplikasi wondr by BNI serta peningkatan kualitas aset secara struktural.',
    competitiveLandscape:
      'Posisi keempat di KBMI IV namun menawarkan ruang perbaikan ROE dan kualitas aset dibandingkan BBCA/BMRI sehingga kerap diperdagangkan pada valuasi PBV lebih rendah.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    subsidiaries: [
      { name: 'PT Bank Hibank Indonesia', ownershipPct: 63.92, lineOfBusiness: 'Bank Digital UMKM' },
      { name: 'PT BNI Multifinance', ownershipPct: 99.99, lineOfBusiness: 'Pembiayaan' },
      { name: 'PT BNI Sekuritas', ownershipPct: 75.0, lineOfBusiness: 'Sekuritas' },
      { name: 'PT BNI Life Insurance', ownershipPct: 60.0, lineOfBusiness: 'Asuransi Jiwa' },
    ],
    relationships: [
      { sourceKey: 'GOI_BUMN', targetKey: 'BBNI', targetName: 'Pemerintah Republik Indonesia', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali BBNI (60%).', source: 'BEI' },
    ],
    events: [
      {
        title: 'Akselerasi Adopsi wondr by BNI untuk Memperkuat Pendanaan Murah Ritel',
        kind: 'Expansion',
        eventDate: '2026-06-10',
        publicationDate: '2026-06-15',
        sourceName: 'EmitenNews / Publikasi BNI',
        excerpt: 'Fokus manajemen menjaga rasio NPL tetap rendah sambil mendorong pertumbuhan CASA ritel melalui superapp wondr.',
        confidence: 0.88,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Mendukung perbaikan biaya dana dan stabilitas NIM jangka menengah.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'BBNI melanjutkan transformasi kualitas portofolio kredit dengan prioritas pada korporasi berperingkat tinggi serta efisiensi pendanaan.',
        category: 'Business Outlook',
        speaker: 'Direksi BBNI',
        publicationDate: '2026-01-24',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose BBNI',
      },
    ],
    catalysts: [
      { title: 'Re-rating PBV Seiring Konsistensi ROE & Kualitas Aset', catalystType: 'EARNINGS', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 60, expectedImpactSummary: 'Diskon valuasi terhadap BMRI/BBCA berpotensi menyempit bila CoF turun.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Sensitivitas Biaya Dana Saat Likuiditas Ketat', riskCategory: 'MACRO', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Loan-to-Deposit Ratio (LDR) >95%', mitigationPlan: 'Jaga likuiditas valas dan perkuat rekening payroll.' },
    ],
    evidence: [
      { claim: 'BBNI terus memperbaiki profil NPL dan efisiensi pendanaan di era wondr by BNI.', source: 'EmitenNews', publicationDate: '2026-06-15', dataPeriod: '2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'MEDIUM', linkedSectionKey: 'thesis' },
    ],
  },

  BRIS: {
    overview:
      'Bank syariah terbesar di Indonesia hasil merger BRI Syariah, Bank Syariah Mandiri, dan BNI Syariah dengan pangsa pasar pembiayaan syariah nasional dominan serta pertumbuhan bisnis emas dan haji/umrah yang solid.',
    competitiveLandscape:
      'Memimpin pangsa pasar perbankan syariah Indonesia tanpa pesaing setara. Mendapat keunggulan struktural dari penetrasi ekonomi syariah domestik, payroll ASN/BUMN, dan produk Cicil Emas.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationships: [
      { sourceKey: 'BMRI', targetKey: 'BRIS', targetName: 'PT Bank Mandiri (Persero) Tbk', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali strategis BRIS.', source: 'BEI' },
      { sourceKey: 'BBRI', targetKey: 'BRIS', targetName: 'PT Bank Rakyat Indonesia (Persero) Tbk', targetType: 'LISTED_COMPANY', relationType: 'AFFILIATED_WITH', classification: 'VERIFIED', confidence: 0.95, excerpt: 'Salah satu pemegang saham bank Himbara pendiri BSI.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Pertumbuhan Pembiayaan Syariah & Bisnis Bullion/Emas BSI Terus Melesat',
        kind: 'Expansion',
        eventDate: '2026-08-18',
        publicationDate: '2026-08-22',
        sourceName: 'Pluang / BEI',
        excerpt: 'BRIS mempertahankan laju pertumbuhan aset dan laba di atas rata-rata industri perbankan nasional ditopang pembiayaan ritel syariah dan produk emas.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga valuasi pertumbuhan lebih tinggi (growth premium) dibanding bank konvensional.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan menargetkan pertumbuhan pembiayaan syariah dua digit dengan memperluas layanan bank emas (bullion) serta transaksi digital BYOND by BSI.',
        category: 'Business Outlook',
        speaker: 'Direksi BRIS',
        publicationDate: '2026-02-08',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose BRIS',
      },
    ],
    catalysts: [
      { title: 'Ekspansi Bisnis Bullion Bank & Penetrasi Ekonomi Syariah', catalystType: 'EXPANSION', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Margin pembiayaan emas yang tinggi memperkuat diversifikasi fee & NII.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Risiko Perubahan Struktur Kepemilikan / Konsolidasi Pemegang Saham', riskCategory: 'REGULATORY', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Pengumuman aksi korporasi terkait porsi saham pengendali Himbara', mitigationPlan: 'Pantau keterbukaan informasi resmi BEI.' },
    ],
    evidence: [
      { claim: 'BRIS tetap menjadi bank syariah terbesar di Indonesia dengan pertumbuhan pembiayaan solid.', source: 'Pluang / BEI', publicationDate: '2026-08-22', dataPeriod: '2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'moat' },
    ],
  },

  TLKM: {
    overview:
      'Operator telekomunikasi dan infrastruktur digital terbesar di Indonesia (Telkomsel, IndiHome, Telin, Mitratel, dan Infranexia) yang sedang bertransformasi menuju strategic holding terintegrasi.',
    competitiveLandscape:
      'Bersaing di pasar oligopoli 3 pemain seluler pasca-merger XLSmart bersama ISAT dan EXCL. Memiliki keunggulan cakupan jaringan luar Jawa, fiber backbone nasional, dan layanan fixed-mobile convergence (FMC).',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    subsidiaries: [
      { name: 'PT Telekomunikasi Selular (Telkomsel)', ownershipPct: 69.9, lineOfBusiness: 'Seluler & IndiHome FMC' },
      { name: 'PT Dayamitra Telekomunikasi Tbk (MTEL)', ownershipPct: 71.87, lineOfBusiness: 'Menara Telekomunikasi' },
      { name: 'PT Telkom Infrastruktur Indonesia (Infranexia)', ownershipPct: 99.99, lineOfBusiness: 'Wholesale Fiber Connectivity' },
      { name: 'PT Telekomunikasi Indonesia International (Telin)', ownershipPct: 100.0, lineOfBusiness: 'Kabel Laut & Konektivitas Global' },
    ],
    corporateActions: [
      {
        actionType: 'SPIN_OFF',
        announcementDate: '2025-10-20',
        effectiveDate: '2025-12-18',
        description: 'Pemisahan (spin-off) tahap pertama aset Wholesale Fiber Connectivity ke Infranexia (Telkom Infrastruktur Indonesia).',
        sourceProvider: 'IDX_CURATED_WEB',
      },
      {
        actionType: 'BUYBACK',
        announcementDate: '2025-05-27',
        effectiveDate: '2025-06-02',
        description: 'Aksi pembelian kembali saham (buyback) senilai hingga Rp3 triliun untuk memperkuat kepercayaan pemegang saham.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'GOI_BUMN', targetKey: 'TLKM', targetName: 'Pemerintah Republik Indonesia', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali Telkom Indonesia (~52,09%).', source: 'BEI' },
      { sourceKey: 'TLKM', targetKey: 'MTEL', targetName: 'PT Dayamitra Telekomunikasi Tbk (MTEL)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Anak usaha menara telekomunikasi terbesar di Asia Tenggara.', source: 'BEI' },
      { sourceKey: 'TLKM', targetKey: 'INFRANEXIA', targetName: 'PT Telkom Infrastruktur Indonesia (Infranexia)', targetType: 'SUBSIDIARY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.98, excerpt: 'Entitas hasil spin-off aset wholesale fiber connectivity Telkom.', source: 'Telkom / CNBC Indonesia' },
    ],
    events: [
      {
        title: 'Spin-Off Aset Wholesale Fiber Connectivity ke Infranexia & Streamlining Anak Usaha',
        kind: 'Facility Development',
        eventDate: '2025-12-18',
        publicationDate: '2025-12-20',
        sourceName: 'Telkom.co.id / CNBC Indonesia',
        excerpt: 'Restrukturisasi besar dari operating holding menjadi strategic holding disertai target perampingan puluhan entitas anak hingga akhir 2026.',
        confidence: 0.95,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Membuka potensi value unlocking aset infrastruktur fiber & efisiensi capex grup.',
        projectTag: 'INFRANEXIA',
        polarity: 'POSITIVE',
      },
      {
        title: 'Program Buyback Saham Rp3 Triliun & Perbaikan Yield Data Seluler',
        kind: 'Other Corporate Event',
        eventDate: '2026-07-01',
        publicationDate: '2026-07-05',
        sourceName: 'Bloomberg Technoz / Kontan',
        excerpt: 'Pasca konsolidasi industri menjadi 3 operator besar, operator mulai fokus pada peningkatan ARPU dan monetisasi paket data secara rasional.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menahan erosi margin EBITDA seluler dan menjaga stabilitas arus kas dividen.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan berkomitmen merampungkan transformasi menuju strategic holding melalui unlock nilai Infranexia, perampingan anak usaha, dan disiplin belanja modal.',
        category: 'Capital Expenditure',
        speaker: 'Direksi PT Telkom Indonesia (Persero) Tbk',
        publicationDate: '2026-03-18',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose & Press Release TLKM',
      },
    ],
    catalysts: [
      { title: 'Valuasi & Kemitraan Strategis Infranexia (FiberCo)', catalystType: 'M_AND_A', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 70, expectedImpactSummary: 'Potensi masuknya mitra strategis atau IPO FiberCo membuka nilai aset tersembunyi.', sourceRef: 'IDX_CURATED_WEB' },
      { title: 'Pemulihan ARPU & Konsolidasi Tarif Industri 3 Pemain', catalystType: 'EARNINGS', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Berkurangnya perang harga menopang pertumbuhan pendapatan seluler Telkomsel.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Kompetisi Agresif di Pasar Broadband Rumah (Fixed BB)', riskCategory: 'COMPETITIVE', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Penurunan ARPU IndiHome >5% YoY', mitigationPlan: 'Optimalkan paket bundling FMC Telkomsel One.' },
    ],
    evidence: [
      { claim: 'TLKM mengeksekusi spin-off aset Wholesale Fiber Connectivity ke Infranexia dan buyback saham Rp3 triliun.', source: 'Telkom.co.id / Bloomberg Technoz', publicationDate: '2025-12-20', dataPeriod: 'FY2025–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'catalysts' },
    ],
  },

  ISAT: {
    overview:
      'Operator telekomunikasi terbesar kedua di Indonesia (Indosat Ooredoo Hutchison) yang bertransformasi menjadi AI TechCo dengan pertumbuhan laba solid pasca-merger Indosat–H3I.',
    competitiveLandscape:
      'Menjadi penantang utama Telkomsel di oligopoli 3 pemain bersama XLSmart. Fokus pada perluasan jaringan 5G/AI cloud dan kenaikan ARPU berkualitas.',
    auditor: 'KAP Siddharta Widjaja & Rekan (KPMG Indonesia)',
    relationships: [
      { sourceKey: 'OOREDOO_CKH', targetKey: 'ISAT', targetName: 'Ooredoo Hutchison Asia', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali gabungan (~65,6%).', source: 'BEI' },
    ],
    events: [
      {
        title: 'Monetisasi Layanan Data & Inisiatif AI Telco Topang Profitabilitas ISAT',
        kind: 'Expansion',
        eventDate: '2026-08-12',
        publicationDate: '2026-08-16',
        sourceName: 'Kompas / Kontan',
        excerpt: 'Operator seluler mulai menaikkan yield data secara selektif sementara ISAT mengakselerasi pendapatan layanan digital dan AI cloud.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga ekspansi margin EBITDA mendekati kisaran tinggi industri.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Indosat memperkuat posisi sebagai AI Native TechCo dengan fokus pada monetisasi data, efisiensi jaringan, dan kemitraan infrastruktur GPU/data center.',
        category: 'Business Outlook',
        speaker: 'Direksi Indosat Ooredoo Hutchison',
        publicationDate: '2026-02-10',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Analyst Call FY2025 ISAT',
      },
    ],
    catalysts: [
      { title: 'Kenaikan Yield Data & Ekspansi Bisnis AI Cloud / Data Center', catalystType: 'EXPANSION', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 72, expectedImpactSummary: 'Diversifikasi pendapatan non-seluler mengangkat valuasi EV/EBITDA.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Intensitas Capex 5G & Infrastruktur AI', riskCategory: 'EXECUTION', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Rasio Capex/Revenue >25%', mitigationPlan: 'Terapkan skema kemitraan berbagi jaringan dan pembiayaan aset.' },
    ],
    evidence: [
      { claim: 'ISAT konsisten menjaga pertumbuhan laba pasca-merger dan meningkatkan yield data pada 2026.', source: 'Kontan / Kompas', publicationDate: '2026-08-16', dataPeriod: '2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  EXCL: {
    overview:
      'PT XLSmart Telecom Sejahtera Tbk (sebelumnya XL Axiata) hasil merger strategis EXCL, Smartfren (FREN), dan Smart Telecom yang resmi beroperasi efektif sejak April 2025 sebagai salah satu dari tiga operator seluler utama Indonesia.',
    competitiveLandscape:
      'Kini bersaing sejajar dalam oligopoli 3 raksasa melawan Telkomsel (TLKM) dan Indosat (ISAT). Skala spektrum dan pelanggan gabungan membuka potensi sinergi biaya besar pasca-integrasi jaringan.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    corporateActions: [
      {
        actionType: 'MERGER',
        announcementDate: '2024-12-11',
        effectiveDate: '2025-04-16',
        description: 'Merger resmi PT XL Axiata Tbk (EXCL), PT Smartfren Telecom Tbk (FREN), dan PT Smart Telecom menjadi PT XLSmart Telecom Sejahtera Tbk (XLSMART).',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'AXIATA_SINARMAS', targetKey: 'EXCL', targetName: 'Axiata Group & Grup Sinar Mas', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.98, excerpt: 'Pemegang saham pengendali bersama entitas hasil merger XLSMART.', source: 'Kemkomdigi / BEI' },
      { sourceKey: 'EXCL', targetKey: 'LINK', targetName: 'PT Link Net Tbk (LINK)', targetType: 'LISTED_COMPANY', relationType: 'AFFILIATED_WITH', classification: 'VERIFIED', confidence: 0.92, excerpt: 'Sinergi infrastruktur fixed broadband & fiber untuk layanan FMC.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Pengesahan Resmi Merger EXCL & Smartfren Menjadi XLSMART (Efektif April 2025)',
        kind: 'Acquisition',
        eventDate: '2025-04-16',
        publicationDate: '2025-04-17',
        sourceName: 'Kemkomdigi / CNBC Indonesia / Bloomberg Technoz',
        excerpt: 'Konsolidasi 4 operator menjadi 3 raksasa diharapkan mengakhiri perang harga berkepanjangan dan meningkatkan sinergi menara serta spektrum 5G.',
        confidence: 0.96,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Peningkatan gross synergy jangka menengah meski disertai beban integrasi awal.',
        projectTag: 'XLSMART_MERGER',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Realisasi sinergi pasca-merger XLSMART berjalan melampaui fase integrasi awal melalui optimalisasi situs menara, efisiensi operasional, dan perluasan jaringan 5G.',
        category: 'Operational Efficiency',
        speaker: 'Manajemen XLSMART',
        publicationDate: '2026-08-05',
        reportingPeriod: '1H2026',
        sourceDocument: 'Siaran Pers Kinerja XLSMART 1H2026',
      },
    ],
    catalysts: [
      { title: 'Realisasi Penuh Gross Synergy Pasca-Integrasi Jaringan XLSMART', catalystType: 'M_AND_A', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Penghematan biaya sewa menara dan opex jaringan mendongkrak margin EBITDA dan FCF.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Biaya Integrasi & Risiko Churn Pelanggan Selama Transisi', riskCategory: 'EXECUTION', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Kenaikan beban integrasi dan churn pelanggan prabayar >5%', mitigationPlan: 'Jaga konsistensi kualitas sinyal selama migrasi frekuensi.' },
    ],
    evidence: [
      { claim: 'Merger EXCL dan FREN membentuk PT XLSmart Telecom Sejahtera Tbk disetujui Kemkomdigi dan efektif April 2025.', source: 'Postel.go.id / CNBC Indonesia', publicationDate: '2025-04-17', dataPeriod: 'FY2025–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'thesis' },
    ],
  },

  ADRO: {
    overview:
      'PT Alamtri Resources Indonesia Tbk (dahulu Adaro Energy Indonesia) pasca spin-off bisnis batu bara termal (AADI) kini memfokuskan portofolio pada energi hijau, mineral transisi energi (smelter aluminium Kalimantan Utara), batu bara metalurgi (ADMR), dan infrastruktur penunjang.',
    competitiveLandscape:
      'Transformasi radikal menuju emiten transisi energi dan mineral hijau membuatnya lebih ramah terhadap mandat ESG global dibanding emiten batu bara termal murni.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    subsidiaries: [
      { name: 'PT Adaro Minerals Indonesia Tbk (ADMR)', ownershipPct: 83.8, lineOfBusiness: 'Batu Bara Metalurgi & Aluminium' },
      { name: 'PT Adaro Power', ownershipPct: 100.0, lineOfBusiness: 'Pembangkit Listrik & Energi Terbarukan' },
      { name: 'PT Kalimantan Aluminium Industry', ownershipPct: 65.0, lineOfBusiness: 'Smelter Aluminium Hijau' },
    ],
    corporateActions: [
      {
        actionType: 'SPIN_OFF',
        announcementDate: '2024-09-11',
        effectiveDate: '2024-12-05',
        description: 'Spin-off & PUPS unit bisnis batu bara termal PT Adaro Andalan Indonesia Tbk (AADI) disertai dividen spesial jumbo & perubahan nama menjadi PT Alamtri Resources Indonesia Tbk.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'ADRO', targetKey: 'ADMR', targetName: 'PT Adaro Minerals Indonesia Tbk (ADMR)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Mesin pertumbuhan utama ADRO untuk batu bara metalurgi & aluminium.', source: 'BEI' },
      { sourceKey: 'ADRO', targetKey: 'AADI', targetName: 'PT Adaro Andalan Indonesia Tbk (AADI)', targetType: 'LISTED_COMPANY', relationType: 'FORMERLY_CONNECTED_TO', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Eks anak usaha batu bara termal yang di-spin-off & tercatat di BEI 5 Desember 2024.', source: 'IDX / Stockbit' },
    ],
    events: [
      {
        title: 'Rampungnya Spin-Off AADI & Transformasi Menjadi Alamtri Resources (Fokus Hijau)',
        kind: 'Expansion',
        eventDate: '2024-12-05',
        publicationDate: '2024-12-06',
        sourceName: 'IDX / Bareksa / Erdikha',
        excerpt: 'Pemisahan batu bara termal memungkinkan ADRO memperluas proyek smelter aluminium serta energi terbarukan demi menarik modal ESG global.',
        confidence: 0.96,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Mengubah profil pendapatan jangka panjang ke mineral metalurgi & energi bersih dengan potensi re-rating kelipatan valuasi.',
        projectTag: 'GREEN_PIVOT',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Alamtri mempercepat pembangunan proyek smelter aluminium di Kalimantan Utara serta pembangkit energi terbarukan sebagai pilar pendapatan pasca-spin-off.',
        category: 'Expansion / Capacity',
        speaker: 'Direksi Alamtri Resources (ADRO)',
        publicationDate: '2026-03-04',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose ADRO',
      },
    ],
    catalysts: [
      { title: 'Operasional Komersial Smelter Aluminium Kalimantan Utara', catalystType: 'EXPANSION', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Memberikan kontribusi pendapatan non-batu bara baru berskala besar.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Volatilitas Harga Batu Bara Metalurgi & Aluminium Global', riskCategory: 'COMMODITY', probability: 'MEDIUM', impact: 'HIGH', earlyWarningIndicator: 'Pelemahan indeks baja & permintaan manufaktur China', mitigationPlan: 'Jaga struktur neraca kas bersih (net cash) dan biaya produksi rendah.' },
    ],
    evidence: [
      { claim: 'ADRO menyelesaikan spin-off AADI pada 5 Desember 2024 dan berganti nama menjadi PT Alamtri Resources Indonesia Tbk.', source: 'IDX / Bareksa', publicationDate: '2024-12-06', dataPeriod: 'FY2024–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'thesis' },
    ],
  },

  AADI: {
    overview:
      'PT Adaro Andalan Indonesia Tbk (AADI) adalah produsen batu bara termal terkemuka di Indonesia hasil spin-off dari ADRO yang resmi melantai di Papan Utama BEI pada 5 Desember 2024 dengan profil arus kas bebas dan kapasitas dividen yang sangat kuat.',
    competitiveLandscape:
      'Salah satu produsen batu bara termal berbiaya terendah (low-cost producer) di Indonesia bersaing dengan PTBA, ITMG, dan BUMI. Keunggulan pada logistik terintegrasi dan kepastian pasokan.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    corporateActions: [
      {
        actionType: 'SPIN_OFF',
        announcementDate: '2024-10-18',
        effectiveDate: '2024-12-05',
        description: 'Pencatatan perdana saham (IPO/PUPS spin-off dari ADRO) di Papan Utama BEI pada 5 Desember 2024.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'AADI', targetKey: 'ADRO', targetName: 'PT Alamtri Resources Indonesia Tbk (ADRO)', targetType: 'LISTED_COMPANY', relationType: 'FORMERLY_CONNECTED_TO', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Induk historis sebelum aksi korporasi spin-off & PUPS Desember 2024.', source: 'IDX' },
      { sourceKey: 'AADI', targetKey: 'ESDM_RKAB', targetName: 'Kementerian ESDM (Kuota RKAB)', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'HAS_CONTRACT_WITH', classification: 'VERIFIED', confidence: 0.9, excerpt: 'Ketergantungan izin volume produksi tahunan melalui kebijakan RKAB.', source: 'APBI-ICMA' },
    ],
    events: [
      {
        title: 'IPO/PUPS AADI di Papan Utama BEI & Kepastian Kuota Produksi 2026',
        kind: 'Licensing',
        eventDate: '2024-12-05',
        publicationDate: '2026-02-15',
        sourceName: 'IDX / APBI-ICMA',
        excerpt: 'AADI menjadi salah satu pilihan utama sektor batu bara berkat skala suplai besar, neraca solid, dan daya tarik dividend yield di tengah pengetatan RKAB 2026.',
        confidence: 0.93,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga potensi pembagian dividen tinggi meski harga batu bara global ternormalisasi.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan fokus mempertahankan efisiensi biaya tunai produksi batu bara termal dan disiplin alokasi modal untuk mengoptimalkan imbal hasil dividen pemegang saham.',
        category: 'Business Outlook',
        speaker: 'Manajemen AADI',
        publicationDate: '2026-03-10',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose AADI',
      },
    ],
    catalysts: [
      { title: 'Pengumuman Dividend Yield Jumbo Tahun Buku 2026', catalystType: 'DIVIDEND', expectedWindow: 'Q2 2027', direction: 'POSITIVE', probabilityPct: 78, expectedImpactSummary: 'Menjadi magnet utama investor income jika payout ratio >50%.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Normalisasi Harga Batu Bara Termal & Pengetatan Kebijakan RKAB', riskCategory: 'COMMODITY', probability: 'HIGH', impact: 'HIGH', earlyWarningIndicator: 'Penurunan harga indeks Newcastle / ICI di bawah rata-rata historis', mitigationPlan: 'Disiplin strip ratio dan kontrak penjualan jangka panjang.' },
    ],
    evidence: [
      { claim: 'AADI resmi tercatat di Papan Utama BEI pada 5 Desember 2024 pasca-spin-off dari ADRO.', source: 'IDX.co.id', publicationDate: '2024-12-05', dataPeriod: 'FY2024–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'thesis' },
    ],
  },

  ASII: {
    overview:
      'Konglomerasi industri terbesar dan terdiversifikasi di Indonesia yang meliputi otomotif, jasa keuangan, alat berat/pertambangan (UNTR), agribisnis (AALI), infrastruktur, teknologi informasi, dan properti.',
    competitiveLandscape:
      'Memimpin pangsa pasar otomotif domestik (Toyota, Daihatsu, Honda) meski menghadapi kompetisi kendaraan listrik (EV) dari merek China. Diversifikasi ke UNTR dan jasa keuangan meredam siklikalitas.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    subsidiaries: [
      { name: 'PT United Tractors Tbk (UNTR)', ownershipPct: 59.5, lineOfBusiness: 'Alat Berat & Tambang' },
      { name: 'PT Astra Agro Lestari Tbk (AALI)', ownershipPct: 79.68, lineOfBusiness: 'Perkebunan Kelapa Sawit' },
      { name: 'PT Astra Otoparts Tbk (AUTO)', ownershipPct: 80.0, lineOfBusiness: 'Komponen Otomotif' },
      { name: 'PT Bank Jasa Jakarta', ownershipPct: 49.56, lineOfBusiness: 'Perbankan Digital' },
    ],
    relationships: [
      { sourceKey: 'JARDINE', targetKey: 'ASII', targetName: 'Jardine Cycle & Carriage Ltd', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali ASII (~50,11%).', source: 'BEI' },
      { sourceKey: 'ASII', targetKey: 'UNTR', targetName: 'PT United Tractors Tbk (UNTR)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Kontributor laba terbesar grup Astra di luar otomotif.', source: 'BEI' },
      { sourceKey: 'ASII', targetKey: 'AALI', targetName: 'PT Astra Agro Lestari Tbk (AALI)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Entitas anak sektor agribisnis/CPO.', source: 'BEI' },
    ],
    events: [
      {
        title: 'ASII Bagikan Dividen Total FY2025 Rp390/Saham & Interim FY2026 Rp98/Saham',
        kind: 'Other Corporate Event',
        eventDate: '2026-10-12',
        publicationDate: '2026-10-15',
        sourceName: 'Jasa Capital / Maybank Trade / BEI',
        excerpt: 'Dividen final tahun buku 2025 sebesar Rp292/saham dibayarkan Mei 2026, disusul dividen interim tahun buku 2026 Rp98/saham (bayar 30 Oktober 2026).',
        confidence: 0.96,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga daya tarik ASII sebagai saham value & dividen konsisten di LQ45.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Grup Astra memperkuat ekspansi segmen hybrid/EV, layanan kesehatan, serta infrastruktur dan mineral melalui UNTR untuk menjaga pertumbuhan laba di luar siklus otomotif.',
        category: 'Business Outlook',
        speaker: 'Direksi PT Astra International Tbk',
        publicationDate: '2026-04-28',
        reportingPeriod: 'FY2025 / RUPST 2026',
        sourceDocument: 'Siaran Pers RUPST ASII 2026',
      },
    ],
    catalysts: [
      { title: 'Pemulihan Penjualan Mobil Domestik & Adopsi Hybrid Toyota/Daihatsu', catalystType: 'EARNINGS', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 60, expectedImpactSummary: 'Kenaikan volume 4W & 2W langsung mengerek laba otomotif dan pembiayaan.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Persaingan Harga dari Merek EV Asal China', riskCategory: 'COMPETITIVE', probability: 'HIGH', impact: 'MEDIUM', earlyWarningIndicator: 'Pangsa pasar domestik ASII turun di bawah 50%', mitigationPlan: 'Perluas portofolio xEV (HEV/BEV) dan perkuat ekosistem purna jual.' },
    ],
    evidence: [
      { claim: 'ASII menetapkan total dividen FY2025 Rp390/saham (final Rp292) dan dividen interim FY2026 Rp98/saham.', source: 'Maybank Trade / Jasa Capital', publicationDate: '2026-10-15', dataPeriod: 'FY2025–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'dividends' },
    ],
  },

  PGEO: {
    overview:
      'PT Pertamina Geothermal Energy Tbk adalah pengembang energi panas bumi terbesar di Indonesia dengan kapasitas terpasang terkelola sendiri & JOC strategis sebagai tulang punggung transisi energi hijau Pertamina.',
    competitiveLandscape:
      'Bersaing di energi bersih bersama BREN (Star Energy Geothermal). Memiliki keunggulan kontrak jual-beli listrik jangka panjang (take-or-pay dengan PLN) yang menghasilkan arus kas USD stabil dan margin EBITDA tinggi.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    relationships: [
      { sourceKey: 'PERTAMINA_NRE', targetKey: 'PGEO', targetName: 'PT Pertamina Power Indonesia (PNRE)', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali PGEO (~69%).', source: 'BEI' },
      { sourceKey: 'PGEO', targetKey: 'PLN', targetName: 'PT PLN (Persero)', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'SUPPLIES_TO', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pembeli tunggal (offtaker) listrik panas bumi dengan kontrak jangka panjang.', source: 'Laporan Tahunan PGEO' },
    ],
    events: [
      {
        title: 'PGEO Bagikan Dividen Jumbo FY2025 Senilai US$123,9 Juta (Rp49,44/Saham)',
        kind: 'Other Corporate Event',
        eventDate: '2026-04-30',
        publicationDate: '2026-05-02',
        sourceName: 'Bareksa / BEI',
        excerpt: 'RUPST April 2026 menyetujui payout ratio ~90% dari laba bersih dengan pembayaran dividen pada 22 Mei 2026.',
        confidence: 0.95,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menegaskan kualitas konversi arus kas bebas USD dan ramah pemegang saham.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'PGEO menargetkan penambahan kapasitas terpasang melalui proyek Lumut Balai Unit 2 dan pengembangan co-generation serta green hydrogen.',
        category: 'Expansion / Capacity',
        speaker: 'Direksi PGEO',
        publicationDate: '2026-04-22',
        reportingPeriod: 'RUPST 2026',
        sourceDocument: 'Siaran Pers RUPST PGEO 2026',
      },
    ],
    catalysts: [
      { title: 'COD Proyek Ekspansi Kapasitas Panas Bumi & Kontrak PLN Baru', catalystType: 'EXPANSION', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Menambah pendapatan berulang dalam USD.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Risiko Penundaan COD & Belanja Modal Eksplorasi', riskCategory: 'EXECUTION', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Keterlambatan jadwal pengeboran atau perizinan proyek', mitigationPlan: 'Optimalisasi co-generation di lapangan eksisting yang berisiko rendah.' },
    ],
    evidence: [
      { claim: 'PGEO membagikan dividen FY2025 sebesar Rp49,44/saham (payout ~90%) pada 22 Mei 2026.', source: 'Bareksa', publicationDate: '2026-05-02', dataPeriod: 'FY2025', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'dividends' },
    ],
  },

  MBMA: {
    overview:
      'PT Merdeka Battery Materials Tbk mengoperasikan rantai nilai penuh material baterai kendaraan listrik (EV) di Indonesia mulai dari tambang bijih nikel Konawe, smelter RKEF, hingga proyek Acid Iron Metal (AIM) dan HPAL.',
    competitiveLandscape:
      'Bagian inti ekosistem Grup Merdeka (MDKA). Unggul pada skala cadangan nikel dan integrasi kawasan industri IMIP/IKIP bersama mitra global.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    corporateActions: [
      {
        actionType: 'BUYBACK',
        announcementDate: '2026-09-10',
        effectiveDate: '2026-09-15',
        description: 'Rencana pembelian kembali (buyback) saham hingga Rp1,38 triliun (~1,46 miliar saham) untuk menjaga kepercayaan investor.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'MDKA', targetKey: 'MBMA', targetName: 'PT Merdeka Copper Gold Tbk (MDKA)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Perusahaan induk utama MBMA.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Laba Bersih 1H2026 MBMA Melonjak 830% YoY ke US$54 Juta',
        kind: 'Production Capacity',
        eventDate: '2026-08-28',
        publicationDate: '2026-09-01',
        sourceName: 'MerdekaBattery.com / BEI',
        excerpt: 'Produksi bijih nikel mencapai 15,2 juta wmt pada semester I-2026 disertai kontribusi positif pabrik AIM.',
        confidence: 0.95,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Titik balik profitabilitas operasional dari investasi hilirisasi multi-tahun.',
        polarity: 'POSITIVE',
      },
      {
        title: 'Pengumuman Program Buyback Jumbo Rp1,38 Triliun',
        kind: 'Other Corporate Event',
        eventDate: '2026-09-10',
        publicationDate: '2026-09-12',
        sourceName: 'Mirae Asset / BEI',
        excerpt: 'Buyback hingga 1,46 miliar saham menandakan keyakinan manajemen terhadap nilai intrinsik jangka panjang.',
        confidence: 0.92,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menyangga volatilitas saham dan meningkatkan EPS per saham beredar.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Peningkatan produksi bijih nikel dan ramp-up proyek HPAL serta AIM menjadi pendorong utama ekspansi margin dan arus kas MBMA sepanjang 2026–2027.',
        category: 'Production',
        speaker: 'Manajemen MBMA',
        publicationDate: '2026-09-01',
        reportingPeriod: '1H2026',
        sourceDocument: 'Siaran Pers Kinerja 1H2026 MBMA',
      },
    ],
    catalysts: [
      { title: 'Ramp-up Penuh Pabrik HPAL & Eksekusi Buyback Rp1,38T', catalystType: 'EXPANSION', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 76, expectedImpactSummary: 'Menaikkan kontribusi produk nikel bernilai tambah tinggi (MHP/EV grade).', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Fluktuasi Harga Nikel Global & Surplus Pasokan', riskCategory: 'COMMODITY', probability: 'HIGH', impact: 'HIGH', earlyWarningIndicator: 'Harga nikel LME turun tajam di bawah US$15.000/ton', mitigationPlan: 'Turunkan biaya tunai melalui integrasi logistik dan energi.' },
    ],
    evidence: [
      { claim: 'NPATMI MBMA 1H2026 melonjak 830% YoY ke US$54 juta dengan produksi bijih 15,2 juta wmt.', source: 'MerdekaBattery.com', publicationDate: '2026-09-01', dataPeriod: '1H2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  MEDC: {
    overview:
      'PT Medco Energi Internasional Tbk adalah perusahaan energi terintegrasi swasta terbesar di Indonesia dengan operasi hulu migas domestik & regional, ketenagalistrikan (Medco Power), serta kepemilikan strategis pada tambang tembaga-emas Amman Mineral (AMMN).',
    competitiveLandscape:
      'Kombinasi arus kas migas stabil, diversifikasi energi terbarukan, dan nilai aset AMMN memberi bantalan nilai intrinsik (Sum-of-the-Parts) kuat dibanding perusahaan migas murni.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    corporateActions: [
      {
        actionType: 'BUYBACK',
        announcementDate: '2025-06-05',
        effectiveDate: '2025-06-15',
        description: 'Program buyback saham senilai US$30 juta sebagai pelengkap dividen FY2025 senilai US$80 juta.',
        sourceProvider: 'IDX_CURATED_WEB',
      },
    ],
    relationships: [
      { sourceKey: 'MEDC', targetKey: 'AMMN', targetName: 'PT Amman Mineral Internasional Tbk (AMMN)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Kepemilikan saham strategis (~20,9%) di operator tambang Batu Hijau.', source: 'BEI / MedcoEnergi' },
    ],
    events: [
      {
        title: 'Rekor Panduan Produksi Migas 2026 (165–170 mboepd) & Cadangan 2P 564 mmboe',
        kind: 'Production Capacity',
        eventDate: '2026-03-26',
        publicationDate: '2026-03-30',
        sourceName: 'MedcoEnergi.com / BEI',
        excerpt: 'Produksi migas FY2025 mencapai 156 mboepd dengan total shareholder return 27% (dividen US$80 juta + buyback US$30 juta).',
        confidence: 0.95,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga arus kas bebas tinggi untuk pengurangan utang & pengembalian modal.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'MedcoEnergi menargetkan produksi tertinggi sepanjang sejarah di kisaran 165–170 mboepd pada 2026 sambil disiplin menekan biaya produksi per barel.',
        category: 'Production',
        speaker: 'Direksi Medco Energi Internasional',
        publicationDate: '2026-03-30',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Siaran Pers FY2025 MedcoEnergi',
      },
    ],
    catalysts: [
      { title: 'Realisasi Produksi 165–170 mboepd & Kontribusi Dividen AMMN', catalystType: 'EARNINGS', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Katalis kenaikan arus kas dan pengurangan utang bersih.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Volatilitas Harga Minyak Brent & Risiko Deplesi Lapangan', riskCategory: 'COMMODITY', probability: 'MEDIUM', impact: 'HIGH', earlyWarningIndicator: 'Harga Brent turun <US$65/barel dalam jangka panjang', mitigationPlan: 'Gunakan kontrak gas berharga tetap dan hedging terukur.' },
    ],
    evidence: [
      { claim: 'MEDC memandu rekor produksi migas 165–170 mboepd pada 2026 dan membagikan dividen FY2025 US$80 juta + buyback US$30 juta.', source: 'MedcoEnergi.com', publicationDate: '2026-03-30', dataPeriod: 'FY2025–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  CPIN: {
    overview:
      'PT Charoen Pokphand Indonesia Tbk adalah pemimpin pasar industri perunggasan terintegrasi di Indonesia mencakup pakan ternak (poultry feed), bibit ayam (DOC), ayam pedaging (broiler), serta makanan olahan (Fiesta, Champ).',
    competitiveLandscape:
      'Skala ekonomi terbesar di sektor unggas mengungguli JPFA dan MAIN. Kekuatan merek pakan & makanan olahan memberi margin lebih stabil dari gejolak harga live bird.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationships: [
      { sourceKey: 'CP_THAI', targetKey: 'CPIN', targetName: 'PT Charoen Pokphand Indonesia Group', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali CPIN (~55,5%).', source: 'BEI' },
    ],
    events: [
      {
        title: 'Penjualan Neto 1H2026 CPIN Tumbuh 19,2% YoY Menjadi Rp39,42 Triliun',
        kind: 'Other Corporate Event',
        eventDate: '2026-07-31',
        publicationDate: '2026-08-04',
        sourceName: 'Mirae Asset / Ajaib',
        excerpt: 'Pemulihan permintaan pasca-Lebaran dan solidnya margin segmen pakan ternak mendorong lonjakan laba bersih meski sempat terdampak rotasi indeks MSCI.',
        confidence: 0.93,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Mengkonfirmasi perbaikan siklus profitabilitas unggas domestik.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan mengoptimalkan bauran segmen pakan dan produk makanan olahan bernilai tambah tinggi untuk menjaga ketahanan margin terhadap fluktuasi harga jagung.',
        category: 'Business Outlook',
        speaker: 'Manajemen CPIN',
        publicationDate: '2026-08-04',
        reportingPeriod: '1H2026',
        sourceDocument: 'Ulasan Kinerja 1H2026 CPIN',
      },
    ],
    catalysts: [
      { title: 'Stabilitas Harga Jagung & Peningkatan Daya Beli Konsumen', catalystType: 'MACRO', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 65, expectedImpactSummary: 'Menjaga gross margin pakan ternak tetap ekspansif.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Fluktuasi Biaya Bahan Baku Jagung/Kedelai & Oversupply DOC', riskCategory: 'COMMODITY', probability: 'HIGH', impact: 'MEDIUM', earlyWarningIndicator: 'Kenaikan harga jagung pakan >20% YoY', mitigationPlan: 'Pengadaan silang & penyesuaian harga jual pakan.' },
    ],
    evidence: [
      { claim: 'Penjualan neto 1H2026 CPIN mencapai Rp39,42 triliun (+19,2% YoY).', source: 'Mirae Asset Sekuritas', publicationDate: '2026-08-04', dataPeriod: '1H2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'fundamentals' },
    ],
  },

  CTRA: {
    overview:
      'PT Ciputra Development Tbk adalah pengembang properti nasional dengan diversifikasi geografis terluas di lebih dari 33 kota di Indonesia serta portofolio rumah sakit dan pusat perbelanjaan (recurring income).',
    competitiveLandscape:
      'Unggul pada model joint-operation (JO) hemat modal tanah dibanding BSDE dan SMRA sehingga struktur neraca (DER) lebih sehat.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationships: [
      { sourceKey: 'CIPUTRA_FAM', targetKey: 'CTRA', targetName: 'Grup Ciputra (Sanggraha Pelita Jaya)', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali Grup Ciputra.', source: 'BEI' },
    ],
    events: [
      {
        title: 'CTRA Jaga Optimisme Target Marketing Sales Rp9,5 Triliun di Tengah Suku Bunga 6,25%',
        kind: 'Expansion',
        eventDate: '2026-12-08',
        publicationDate: '2026-12-10',
        sourceName: 'Kontan',
        excerpt: 'Manajemen memfokuskan peluncuran proyek pada segmen menengah-atas yang lebih tahan terhadap penyesuaian bunga KPR.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga visibilitas pengakuan pendapatan 2–3 tahun ke depan.',
        polarity: 'MIXED',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan mempertahankan target marketing sales sekitar Rp9,5 triliun hingga akhir 2026 melalui ekspansi hunian tapak segmen menengah-atas.',
        category: 'Business Outlook',
        speaker: 'Manajemen CTRA',
        publicationDate: '2026-12-10',
        reportingPeriod: 'FY2026',
        sourceDocument: 'Liputan Manajemen CTRA / Kontan',
      },
    ],
    catalysts: [
      { title: 'Insentif PPN DTP Properti & Potensi Pelonggaran Suku Bunga', catalystType: 'REGULATORY', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 62, expectedImpactSummary: 'Mendorong percepatan pra-penjualan hunian tapak.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Risiko Suku Bunga KPR Tinggi (BI Rate 6,25%)', riskCategory: 'MACRO', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Realisasi marketing sales kuartalan meleset >15% dari target', mitigationPlan: 'Fokus segmen tunai bertahap/menengah-atas dan perkuat recurring income.' },
    ],
    evidence: [
      { claim: 'CTRA menargetkan marketing sales sekitar Rp9,5 triliun hingga akhir 2026.', source: 'Kontan', publicationDate: '2026-12-10', dataPeriod: 'FY2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'catalysts' },
    ],
  },

  SMGR: {
    overview:
      'PT Semen Indonesia (Persero) Tbk (SIG) adalah produsen semen terbesar di Asia Tenggara dengan kapasitas produksi dominan dan jaringan distribusi domestik serta ekspor clinker/semen ke pasar regional.',
    competitiveLandscape:
      'Bersaing utama dengan INTP di pasar domestik yang mengalami kelebihan pasokan (oversupply). Memanfaatkan skala ekspor dan efisiensi biaya energi untuk menjaga margin.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    relationships: [
      { sourceKey: 'GOI_BUMN', targetKey: 'SMGR', targetName: 'Pemerintah Republik Indonesia', targetType: 'GOVERNMENT_INSTITUTION', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali BUMN semen (~51%).', source: 'BEI' },
    ],
    events: [
      {
        title: 'Pemulihan Laba Kuartalan & Lonjakan Ekspor Semen/Clinker SMGR',
        kind: 'Export / Import',
        eventDate: '2026-05-05',
        publicationDate: '2026-05-08',
        sourceName: 'Bareksa / TradingView',
        excerpt: 'Pertumbuhan volume ekspor menopang utilisasi pabrik di tengah pelemahan permintaan semen domestik.',
        confidence: 0.88,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menjaga arus kas operasional dan rasio cakupan bunga.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'SIG memperluas pasar ekspor regional dan memperkuat efisiensi biaya bahan bakar serta logistik untuk mengimbangi lesunya permintaan infrastruktur domestik.',
        category: 'Demand / Export',
        speaker: 'Direksi SMGR',
        publicationDate: '2026-05-08',
        reportingPeriod: 'Q1 2026',
        sourceDocument: 'Laporan Publik & Berita Pasar SMGR',
      },
    ],
    catalysts: [
      { title: 'Rebound Belanja Infrastruktur Pemerintah & Pertumbuhan Ekspor', catalystType: 'MACRO', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 55, expectedImpactSummary: 'Kenaikan utilisasi pabrik berdampak signifikan pada operating leverage.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Oversupply Semen Domestik & Tekanan Harga Jual Rata-rata', riskCategory: 'COMPETITIVE', probability: 'HIGH', impact: 'MEDIUM', earlyWarningIndicator: 'Volume penjualan semen curah turun >8% YoY', mitigationPlan: 'Optimasi bauran produk hijau/spesial dan ekspor.' },
    ],
    evidence: [
      { claim: 'SMGR mencatat pemulihan laba Q1 2026 berkat pertumbuhan volume ekspor semen dan clinker.', source: 'Bareksa / TradingView', publicationDate: '2026-05-08', dataPeriod: 'Q1 2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'MEDIUM', linkedSectionKey: 'fundamentals' },
    ],
  },

  ACES: {
    overview:
      'PT Aspirasi Hidup Indonesia Tbk (dahulu PT Ace Hardware Indonesia Tbk) adalah jaringan ritel perbaikan rumah dan gaya hidup terkemuka di Indonesia yang telah bertransformasi menuju merek mandiri (AZKO) setelah mengakhiri lisensi Ace Hardware.',
    competitiveLandscape:
      'Pemimpin ritel modern perkakas dan kebutuhan rumah tangga dengan posisi kas bersih kuat (low/zero bank debt) dan penetrasi luas di kota tier-1 hingga tier-3.',
    auditor: 'KAP Amir Abadi Jusuf, Aryanto, Mawar & Rekan (RSM Indonesia)',
    relationships: [
      { sourceKey: 'KAWAN_LAMA', targetKey: 'ACES', targetName: 'PT Kawan Lama Sejahtera (Grup Kawan Lama)', targetType: 'SHAREHOLDER', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham pengendali ACES (~60%).', source: 'BEI' },
    ],
    events: [
      {
        title: 'Transformasi Nama & Merek Mandiri Pasca Pengakhiran Lisensi Ace Hardware',
        kind: 'Other Corporate Event',
        eventDate: '2025-01-01',
        publicationDate: '2025-01-03',
        sourceName: 'BEI / Publikasi ACES',
        excerpt: 'Perusahaan resmi beroperasi sebagai PT Aspirasi Hidup Indonesia Tbk sambil melanjutkan ekspansi gerai baru dan menghemat biaya royalti merek jangka panjang.',
        confidence: 0.95,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menghilangkan beban royalti merek jangka panjang dan memberi fleksibilitas produk privat.',
        projectTag: 'REBRANDING',
        polarity: 'MIXED',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan melanjutkan ekspansi gerai di luar Jawa dan optimalisasi margin kotor melalui pengembangan produk merek mandiri serta kanal omnichannel.',
        category: 'Expansion / Capacity',
        speaker: 'Manajemen ACES',
        publicationDate: '2026-04-15',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose ACES',
      },
    ],
    catalysts: [
      { title: 'Efisiensi Beban Royalti & Same-Store Sales Growth (SSSG) Positif', catalystType: 'EARNINGS', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 68, expectedImpactSummary: 'Mengangkat margin operasi jika loyalitas pelanggan tetap terjaga pasca-rebranding.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Risiko Penurunan Trafik Gerai Selama Masa Transisi Merek', riskCategory: 'COMPETITIVE', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'SSSG negatif selama 2 kuartal berturut-turut', mitigationPlan: 'Program loyalitas member dan promosi terarah.' },
    ],
    evidence: [
      { claim: 'ACES resmi mengubah nama badan hukum menjadi PT Aspirasi Hidup Indonesia Tbk dan meluncurkan merek mandiri.', source: 'BEI', publicationDate: '2025-01-03', dataPeriod: 'FY2025–2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'thesis' },
    ],
  },

  AKRA: {
    overview:
      'PT AKR Corporindo Tbk adalah distributor bahan kimia dasar dan BBM non-subsidi terbesar di Indonesia dengan mesin pertumbuhan jangka panjang kawasan industri terintegrasi KEK JIIPE (Gresik).',
    competitiveLandscape:
      'Model bisnis trading energi/kimia berisiko rendah berbasis pass-through margin disertai potensi margin sangat tinggi dari penjualan lahan & utilitas KEK JIIPE.',
    auditor: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    subsidiaries: [
      { name: 'PT Berkah Kawasan Manyar Sejahtera (JIIPE)', ownershipPct: 60.0, lineOfBusiness: 'Kawasan Industri & Pelabuhan' },
      { name: 'PT Aneka Petroindo Raya (BP-AKR)', ownershipPct: 50.1, lineOfBusiness: 'SPBU Ritel' },
    ],
    relationships: [
      { sourceKey: 'AKRA', targetKey: 'JIIPE', targetName: 'KEK JIIPE Gresik', targetType: 'FACILITY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Kawasan ekonomi khusus seluas ribuan hektar dengan pelabuhan laut dalam & smelter tembaga.', source: 'AKR.co.id' },
      { sourceKey: 'AKRA', targetKey: 'FREEPORT', targetName: 'Smelter PT Freeport Indonesia (Gresik)', targetType: 'CUSTOMER', relationType: 'SUPPLIES_TO', classification: 'VERIFIED', confidence: 0.92, excerpt: 'Tenant utama utilitas & lahan di kawasan industri KEK JIIPE.', source: 'AKR.co.id' },
    ],
    events: [
      {
        title: 'Pertumbuhan Distribusi Kimia/BBM & Ekspansi Tenant KEK JIIPE Gresik',
        kind: 'Facility Development',
        eventDate: '2026-07-22',
        publicationDate: '2026-07-25',
        sourceName: 'AKR.co.id / BEI',
        excerpt: 'Pendapatan berulang dari utilitas industri (listrik, air, gas) di JIIPE terus meningkat seiring beroperasinya tenant besar.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Meningkatkan porsi recurring income bermargin tinggi.',
        projectTag: 'JIIPE',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'KEK JIIPE terus menarik minat investor manufaktur dan hilirisasi domestik maupun global sebagai pendorong utama laba jangka panjang AKRA.',
        category: 'Business Outlook',
        speaker: 'Direksi AKR Corporindo',
        publicationDate: '2026-07-25',
        reportingPeriod: '1H2026',
        sourceDocument: 'Siaran Pers AKRA 1H2026',
      },
    ],
    catalysts: [
      { title: 'Penjualan Lahan Baru & Peningkatan Pendapatan Utilitas JIIPE', catalystType: 'EXPANSION', expectedWindow: '2026–2027', direction: 'POSITIVE', probabilityPct: 75, expectedImpactSummary: 'Setiap transaksi lahan skala besar langsung mendongkrak laba tahunan.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Ketergantungan Waktu Pengakuan Penjualan Lahan Industri', riskCategory: 'EXECUTION', probability: 'MEDIUM', impact: 'MEDIUM', earlyWarningIndicator: 'Realisasi serah terima lahan tertunda melewati tutup buku', mitigationPlan: 'Imbangi dengan recurring income distribusi BBM/kimia & utilitas.' },
    ],
    evidence: [
      { claim: 'KEK JIIPE Gresik menjadi pilar utama pertumbuhan jangka panjang AKRA selain perdagangan kimia dasar dan BBM.', source: 'AKR.co.id', publicationDate: '2026-07-25', dataPeriod: '2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'moat' },
    ],
  },

  GOTO: {
    overview:
      'PT GoTo Gojek Tokopedia Tbk adalah ekosistem digital terbesar di Indonesia dengan dua mesin bisnis utama: On-Demand Services (Gojek) dan Financial Technology (GoTo Financial / GoPay) disertai kemitraan strategis e-commerce bersama TikTok/Tokopedia.',
    competitiveLandscape:
      'Bersaing di mobilitas/pengantaran dengan Grab serta pembayaran digital dengan ShopeePay/DANA/OVO. Fokus 2025–2026 sepenuhnya pada profitabilitas berkelanjutan & disiplin biaya.',
    auditor: 'KAP Siddharta Widjaja & Rekan (KPMG Indonesia)',
    relationships: [
      { sourceKey: 'GOTO', targetKey: 'ARTO', targetName: 'PT Bank Jago Tbk (ARTO)', targetType: 'LISTED_COMPANY', relationType: 'AFFILIATED_WITH', classification: 'VERIFIED', confidence: 0.98, excerpt: 'Kemitraan ekosistem perbankan digital & tabungan terintegrasi GoPay.', source: 'BEI' },
      { sourceKey: 'GOTO', targetKey: 'TIKTOK_TOKOPEDIA', targetName: 'PT Tokopedia (Shop | Tokopedia)', targetType: 'PRIVATE_COMPANY', relationType: 'PARTICIPATES_IN_PROJECT', classification: 'VERIFIED', confidence: 0.98, excerpt: 'Kepemilikan minoritas strategis dengan pendapatan service fee e-commerce.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Disiplin Biaya & Optimalisasi Ekosistem GoPay / On-Demand Tanpa Dividen',
        kind: 'Operational Disruption',
        eventDate: '2026-08-10',
        publicationDate: '2026-08-14',
        sourceName: 'BEI / Publikasi GOTO',
        excerpt: 'Manajemen melanjutkan efisiensi insentif dan beban operasional demi menjaga perbaikan EBITDA yang disesuaikan dan menuju profitabilitas penuh.',
        confidence: 0.9,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Belum membagikan dividen; nilai ekuitas bergantung pada infleksi laba bersih & arus kas positif.',
        polarity: 'MIXED',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan fokus mempertahankan pertumbuhan GTV berkualitas pada layanan on-demand dan pinjaman digital GoTo Financial sembari menjaga disiplin biaya ketat.',
        category: 'Business Outlook',
        speaker: 'Direksi GoTo',
        publicationDate: '2026-03-20',
        reportingPeriod: 'FY2025 / Guidance 2026',
        sourceDocument: 'Public Expose GOTO',
      },
    ],
    catalysts: [
      { title: 'Pencapaian Profitabilitas Berkelanjutan & Pertumbuhan Kredit GoTo Financial', catalystType: 'EARNINGS', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 60, expectedImpactSummary: 'Membuka akses ke investor institusi berbasis laba (GARP).', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Persaingan Ketat On-Demand & Risiko Kualitas Kredit Digital', riskCategory: 'COMPETITIVE', probability: 'HIGH', impact: 'HIGH', earlyWarningIndicator: 'Kenaikan rasio kredit macet BNPL/pinjaman digital atau burn rate kembali naik', mitigationPlan: 'Terapkan credit scoring ketat bersama mitra bank.' },
    ],
    evidence: [
      { claim: 'GOTO masih memprioritaskan efisiensi dan perbaikan bottom-line serta belum membagikan dividen tunai.', source: 'Keterbukaan BEI', publicationDate: '2026-08-14', dataPeriod: '2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'dividends' },
    ],
  },

  ARTO: {
    overview:
      'PT Bank Jago Tbk adalah bank berbasis teknologi (digital banking) dengan integrasi mendalam bersama ekosistem GoTo (GoPay) dan Bibit untuk menghimpun pendanaan ritel dan menyalurkan kredit digital selektif.',
    competitiveLandscape:
      'Bersaing di bank digital melawan SeaBank, blu (BCA Digital), Bank Neo Commerce, dan Superbank. Keunggulan pada rasio CASA digital serta profitabilitas positif.',
    auditor: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    relationships: [
      { sourceKey: 'GOTO', targetKey: 'ARTO', targetName: 'PT GoTo Gojek Tokopedia Tbk (GOTO)', targetType: 'LISTED_COMPANY', relationType: 'OWNS', classification: 'VERIFIED', confidence: 0.99, excerpt: 'Pemegang saham strategis utama & penggerak akuisisi nasabah melalui GoPay.', source: 'BEI' },
    ],
    events: [
      {
        title: 'Pertumbuhan Kredit Digital Selektif & Peningkatan Kualitas Aset ARTO',
        kind: 'Expansion',
        eventDate: '2026-07-28',
        publicationDate: '2026-07-31',
        sourceName: 'BEI / Liputan Bank Digital',
        excerpt: 'Bank Jago terus menggenjot basis nasabah pendanaan dan penyaluran kredit kolaboratif dengan manajemen risiko disiplin.',
        confidence: 0.88,
        verificationStatus: 'VERIFIED',
        financialImplication: 'Menopang pertumbuhan ROE dari basis rendah secara bertahap.',
        polarity: 'POSITIVE',
      },
    ],
    narratives: [
      {
        statement: 'Perseroan fokus pada ekspansi kredit kolaboratif yang sehat dengan menjaga kualitas aset dan efisiensi biaya akuisisi nasabah ekosistem.',
        category: 'Business Outlook',
        speaker: 'Direksi Bank Jago',
        publicationDate: '2026-07-31',
        reportingPeriod: '1H2026',
        sourceDocument: 'Paparan Kinerja 1H2026 ARTO',
      },
    ],
    catalysts: [
      { title: 'Kenaikan ROE Menuju Double Digit melalui Ekspansi Pinjaman Terkelola', catalystType: 'EARNINGS', expectedWindow: '2027', direction: 'POSITIVE', probabilityPct: 58, expectedImpactSummary: 'Mengurangi risiko kompresi valuasi PBV tinggi.', sourceRef: 'IDX_CURATED_WEB' },
    ],
    risks: [
      { riskTitle: 'Valuasi PBV Tinggi & Sensitivitas Biaya Dana Digital', riskCategory: 'COMPETITIVE', probability: 'MEDIUM', impact: 'HIGH', earlyWarningIndicator: 'Kenaikan NPL pinjaman mitra channeling >2,5%', mitigationPlan: 'Diversifikasi mitra ekosistem di luar GoTo.' },
    ],
    evidence: [
      { claim: 'ARTO memanfaatkan kolaborasi ekosistem GoTo dan Bibit untuk pertumbuhan pendanaan digital.', source: 'Laporan Publik ARTO', publicationDate: '2026-07-31', dataPeriod: '1H2026', evidenceCategory: 'VERIFIED_FACT', confidence: 'HIGH', linkedSectionKey: 'moat' },
    ],
  },
};

export interface SectorTemplateSpec {
  competitiveLandscape: string;
  auditorDefault: string;
  relationPartnerName: string;
  relationPartnerType: CuratedRelationship['targetType'];
  relationType: CuratedRelationType;
  relationExcerpt: string;
  eventTitleSuffix: string;
  eventKind: CuratedEventKind;
  eventImplication: string;
  narrativeStatement: string;
  narrativeCategory: string;
  catalystTitle: string;
  catalystType: CuratedCatalyst['catalystType'];
  catalystSummary: string;
  riskTitle: string;
  riskCategory: CuratedRisk['riskCategory'];
  riskIndicator: string;
  riskMitigation: string;
}

const SECTOR_TEMPLATES: Record<string, SectorTemplateSpec> = {
  IDXFIN: {
    competitiveLandscape: 'Beroperasi di sektor keuangan & perbankan BEI dengan sensitivitas tinggi terhadap BI Rate, pertumbuhan kredit nasional, biaya dana (CASA), dan kualitas aset (NPL).',
    auditorDefault: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationPartnerName: 'Otoritas Jasa Keuangan & Bank Indonesia',
    relationPartnerType: 'GOVERNMENT_INSTITUTION',
    relationType: 'HAS_CONTRACT_WITH',
    relationExcerpt: 'Kepatuhan permodalan CAR, likuiditas makroprudensial, dan suku bunga acuan.',
    eventTitleSuffix: 'Penguatan Efisiensi Operasional, Kualitas Aset & Kanal Digital',
    eventKind: 'Expansion',
    eventImplication: 'Menjaga stabilitas Net Interest Margin (NIM) dan rasio biaya terhadap pendapatan (CIR).',
    narrativeStatement: 'Manajemen memprioritaskan pertumbuhan kredit/pembiayaan selektif disertai disiplin pencadangan (CKPN) dan penguatan pendanaan berbiaya rendah.',
    narrativeCategory: 'Business Outlook',
    catalystTitle: 'Pelonggaran Suku Bunga & Perbaikan Margin Bunga Bersih',
    catalystType: 'MACRO',
    catalystSummary: 'Penurunan biaya dana berpotensi memperlebar NIM dan mendorong pertumbuhan kredit.',
    riskTitle: 'Tekanan Kualitas Aset & Kenaikan Cost of Credit',
    riskCategory: 'MACRO',
    riskIndicator: 'Rasio NPL naik >100 bps secara tahunan',
    riskMitigation: 'Perketat standar underwriting & tingkatkan cadangan kerugian kredit.',
  },
  IDXENERGY: {
    competitiveLandscape: 'Beroperasi pada sektor energi & komoditas BEI dengan ketergantungan pada siklus harga energi global, kuota produksi RKAB/regulasi ESDM, dan efisiensi biaya tunai.',
    auditorDefault: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    relationPartnerName: 'Kementerian ESDM (Regulasi Produksi & DMO)',
    relationPartnerType: 'GOVERNMENT_INSTITUTION',
    relationType: 'HAS_CONTRACT_WITH',
    relationExcerpt: 'Persetujuan kuota produksi tahunan (RKAB), kebijakan harga domestik, dan izin operasional.',
    eventTitleSuffix: 'Optimalisasi Produksi, Efisiensi Biaya Tunai & Diversifikasi Energi',
    eventKind: 'Production Capacity',
    eventImplication: 'Menjaga arus kas bebas tetap positif di tengah normalisasi harga jual rata-rata (ASP).',
    narrativeStatement: 'Perseroan fokus pada efisiensi biaya produksi per unit, penguatan cadangan jangka panjang, dan disiplin alokasi belanja modal.',
    narrativeCategory: 'Production',
    catalystTitle: 'Rebound Harga Komoditas Energi & Kebijakan Dividen Menarik',
    catalystType: 'DIVIDEND',
    catalystSummary: 'Kenaikan harga jual atau payout ratio tinggi dapat mengakselerasi total return.',
    riskTitle: 'Normalisasi Harga Komoditas Global & Perubahan Kuota RKAB',
    riskCategory: 'COMMODITY',
    riskIndicator: 'Penurunan indeks harga jual acuan >15% YoY',
    riskMitigation: 'Kontrak jangka panjang, pengendalian strip ratio, dan neraca kas konservatif.',
  },
  IDXBASIC: {
    competitiveLandscape: 'Beroperasi pada industri bahan baku/mineral/kimia/kertas BEI dengan keunggulan ditentukan oleh biaya energi, integrasi hilirisasi, dan skala ekspor.',
    auditorDefault: 'KAP Siddharta Widjaja & Rekan (KPMG Indonesia)',
    relationPartnerName: 'Pasar Ekspor & Industri Hilirisasi Nasional',
    relationPartnerType: 'CUSTOMER',
    relationType: 'SUPPLIES_TO',
    relationExcerpt: 'Eksposur pendapatan terhadap permintaan manufaktur domestik dan harga acuan global.',
    eventTitleSuffix: 'Optimalisasi Utilisasi Pabrik & Ekspansi Nilai Tambah Hilirisasi',
    eventKind: 'Facility Development',
    eventImplication: 'Meningkatkan daya saing biaya serta margin kotor melalui skala produksi lebih besar.',
    narrativeStatement: 'Manajemen mendorong efisiensi bahan baku, diversifikasi pasar ekspor, dan penguatan lini produk bernilai tambah tinggi.',
    narrativeCategory: 'Operational Efficiency',
    catalystTitle: 'Pemulihan Permintaan Manufaktur & Kenaikan Utilisasi Kapasitas',
    catalystType: 'EXPANSION',
    catalystSummary: 'Operating leverage tinggi saat siklus permintaan bahan baku berbalik naik.',
    riskTitle: 'Volatilitas Harga Komoditas Bahan Baku & Nilai Tukar USD/IDR',
    riskCategory: 'COMMODITY',
    riskIndicator: 'Penurunan spread harga jual vs biaya energi >10%',
    riskMitigation: 'Diversifikasi pasokan energi dan kontrak lindung nilai terukur.',
  },
  IDXINFRA: {
    competitiveLandscape: 'Beroperasi pada sektor infrastruktur, telekomunikasi, utilitas, atau menara dengan karakteristik pendapatan berulang (recurring) dan intensitas belanja modal (capex) menengah-tinggi.',
    auditorDefault: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationPartnerName: 'Pelanggan Korporasi & Pemerintah/BUMN Infrastruktur',
    relationPartnerType: 'CUSTOMER',
    relationType: 'HAS_CONTRACT_WITH',
    relationExcerpt: 'Kontrak sewa/layanan jangka panjang yang menopang visibilitas arus kas.',
    eventTitleSuffix: 'Peningkatan Kapasitas Jaringan & Disiplin Belanja Modal',
    eventKind: 'Expansion',
    eventImplication: 'Memperkuat pendapatan berulang dan margin EBITDA jangka panjang.',
    narrativeStatement: 'Perseroan mengoptimalkan pemanfaatan aset eksisting untuk mendorong rasio pengembalian modal serta menjaga kesehatan struktur utang.',
    narrativeCategory: 'Capital Expenditure',
    catalystTitle: 'Penyesuaian Tarif / Tenancy Ratio & Efisiensi Capex',
    catalystType: 'EARNINGS',
    catalystSummary: 'Kenaikan arus kas bebas memperkuat kapasitas pembayaran dividen dan pengurangan utang.',
    riskTitle: 'Tekanan Suku Bunga pada Beban Utang Infrastruktur',
    riskCategory: 'BALANCE_SHEET',
    riskIndicator: 'Net Debt / EBITDA melebihi 3,5x',
    riskMitigation: 'Refinancing ke tenor panjang berbunga tetap dan daur ulang aset.',
  },
  IDXNONCYC: {
    competitiveLandscape: 'Beroperasi di sektor barang konsumen primer yang defensif dengan kekuatan utama pada ekuitas merek, distribusi nasional, dan kemampuan meneruskan inflasi bahan baku (pricing power).',
    auditorDefault: 'KAP Tanudiredja, Wibisana, Rintis & Rekan (PwC Indonesia)',
    relationPartnerName: 'Jaringan Ritel Modern & Distributor Nasional',
    relationPartnerType: 'CUSTOMER',
    relationType: 'SUPPLIES_TO',
    relationExcerpt: 'Penetrasi distribusi massal yang menjaga perputaran persediaan dan kas cepat.',
    eventTitleSuffix: 'Inovasi Produk Inti & Penguatan Penetrasi Distribusi Nasional',
    eventKind: 'Expansion',
    eventImplication: 'Menjaga stabilitas volume penjualan dan ketahanan gross margin.',
    narrativeStatement: 'Manajemen mempertahankan investasi merek, efisiensi rantai pasok, serta penyesuaian harga terukur untuk melindungi margin laba bersih.',
    narrativeCategory: 'Pricing Power',
    catalystTitle: 'Stabilitas Harga Bahan Baku Pangan & Pemulihan Daya Beli',
    catalystType: 'MACRO',
    catalystSummary: 'Penurunan biaya komoditas input langsung memperluas margin kotor.',
    riskTitle: 'Kenaikan Harga Bahan Baku Agribisnis & Persaingan Merek Privat',
    riskCategory: 'COMPETITIVE',
    riskIndicator: 'Gross margin turun >200 bps secara tahunan',
    riskMitigation: 'Efisiensi kemasan, diversifikasi pemasok, dan inovasi varian ekonomis.',
  },
  IDXCYC: {
    competitiveLandscape: 'Beroperasi di sektor konsumen non-primer/ritel/gaya hidup yang sensitif terhadap kepercayaan konsumen kelas menengah, daya beli, serta tren omnichannel.',
    auditorDefault: 'KAP Amir Abadi Jusuf, Aryanto, Mawar & Rekan (RSM Indonesia)',
    relationPartnerName: 'Pengelola Pusat Perbelanjaan & Mitra Merek',
    relationPartnerType: 'SUPPLIER',
    relationType: 'HAS_CONTRACT_WITH',
    relationExcerpt: 'Ketersediaan ruang ritel strategis dan hak distribusi/lisensi merek.',
    eventTitleSuffix: 'Ekspansi Gerai Selektif & Penguatan Penjualan Omnichannel',
    eventKind: 'Expansion',
    eventImplication: 'Mendorong pertumbuhan Same-Store Sales Growth (SSSG) dan perputaran persediaan.',
    narrativeStatement: 'Perseroan fokus pada efisiensi biaya sewa, manajemen persediaan disiplin, dan perluasan basis pelanggan loyal.',
    narrativeCategory: 'Business Outlook',
    catalystTitle: 'Momentum Musiman Konsumsi & SSSG Positif',
    catalystType: 'EARNINGS',
    catalystSummary: 'Pertumbuhan trafik pelanggan mendorong operating leverage yang tinggi.',
    riskTitle: 'Perlambatan Daya Beli & Risiko Penumpukan Persediaan',
    riskCategory: 'COMPETITIVE',
    riskIndicator: 'Inventory Days (DIO) meningkat tajam disertai SSSG negatif',
    riskMitigation: 'Diskon terukur dan pergeseran ke ekspansi gerai berukuran ringkas.',
  },
  IDXPROP: {
    competitiveLandscape: 'Beroperasi pada sektor properti & real estate BEI yang sensitif terhadap tingkat suku bunga KPR, insentif pajak pemerintah, dan lokasi bank tanah (landbank).',
    auditorDefault: 'KAP Purwantono, Sungkoro & Surja (EY Indonesia)',
    relationPartnerName: 'Perbankan Mitra KPR & Pembeli Hunian/Komersial',
    relationPartnerType: 'CUSTOMER',
    relationType: 'HAS_CONTRACT_WITH',
    relationExcerpt: 'Fasilitas pembiayaan KPR dan kontrak pra-penjualan (marketing sales).',
    eventTitleSuffix: 'Peluncuran Klaster Baru & Peningkatan Recurring Income',
    eventKind: 'New Project',
    eventImplication: 'Menjaga visibilitas marketing sales serta arus kas masuk dari sewa komersial.',
    narrativeStatement: 'Perseroan menyeimbangkan pengembangan hunian tapak segmen tahan bunga dengan penguatan aset pendapatan berulang.',
    narrativeCategory: 'Business Outlook',
    catalystTitle: 'Perpanjangan Insentif Properti & Penurunan Bunga KPR',
    catalystType: 'REGULATORY',
    catalystSummary: 'Mempercepat penyerapan marketing sales dan re-rating diskon RNAV.',
    riskTitle: 'Suku Bunga Tinggi & Perlambatan Serah Terima Unit',
    riskCategory: 'MACRO',
    riskIndicator: 'Realisasi marketing sales tertinggal >20% dari target tahunan',
    riskMitigation: 'Disiplin arus kas, skema JV lahan, dan kontrol leverage.',
  },
};

export function getSectorTemplate(sectorCode: string | null | undefined): SectorTemplateSpec {
  const code = (sectorCode || '').toUpperCase();
  if (SECTOR_TEMPLATES[code]) return SECTOR_TEMPLATES[code];
  if (code.includes('FIN')) return SECTOR_TEMPLATES.IDXFIN;
  if (code.includes('EN')) return SECTOR_TEMPLATES.IDXENERGY;
  if (code.includes('BAS')) return SECTOR_TEMPLATES.IDXBASIC;
  if (code.includes('INF')) return SECTOR_TEMPLATES.IDXINFRA;
  if (code.includes('NON')) return SECTOR_TEMPLATES.IDXNONCYC;
  if (code.includes('CYC')) return SECTOR_TEMPLATES.IDXCYC;
  if (code.includes('PROP')) return SECTOR_TEMPLATES.IDXPROP;
  return {
    competitiveLandscape: 'Emiten tercatat di Bursa Efek Indonesia dengan kinerja yang dipengaruhi oleh permintaan domestik, efisiensi operasional, struktur modal, serta tata kelola korporasi.',
    auditorDefault: 'KAP Terdaftar OJK Pasar Modal',
    relationPartnerName: 'Mitra Usaha & Pelanggan Domestik Utama',
    relationPartnerType: 'CUSTOMER',
    relationType: 'SUPPLIES_TO',
    relationExcerpt: 'Hubungan komersial operasional utama berdasarkan struktur sektor emiten.',
    eventTitleSuffix: 'Peningkatan Efisiensi Operasional & Penguatan Tata Kelola',
    eventKind: 'Other Corporate Event',
    eventImplication: 'Menjaga stabilitas marjin usaha dan kualitas konversi arus kas operasional.',
    narrativeStatement: 'Manajemen menekankan efisiensi biaya, kehati-hatian ekspansi modal, serta penguatan posisi keuangan perusahaan.',
    narrativeCategory: 'Business Outlook',
    catalystTitle: 'Ekspansi Laba Berkelanjutan & Normalisasi Valuasi',
    catalystType: 'EARNINGS',
    catalystSummary: 'Perbaikan margin usaha dan pertumbuhan pendapatan menjadi pendorong utama re-rating.',
    riskTitle: 'Tekanan Persaingan & Volatilitas Makro Domestik',
    riskCategory: 'MACRO',
    riskIndicator: 'Penurunan marjin operasi >200 bps atau lonjakan leverage',
    riskMitigation: 'Fokus efisiensi biaya tetap dan penguatan likuiditas kas.',
  };
}
