export type ValueTrapVerdict = 'pencipta_nilai' | 'netral_rentan' | 'penghancur_nilai';
export type ValueTrapActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface ValueTrapSandboxParams {
  roicWaccSpreadPct: number; // -10 to +12 (%)
  fcfYieldPct: number; // -6 to +12 (%)
}

export interface ValueTrapCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartQ: number; // 1..12
  highlightEndQ: number; // 1..12
  whyItHappens: string;
  fundamentalDriver: string;
  behavioralTrap: string;
  visualCueOnChart: string;
  linkedTheoryId: string;
}

export interface ValueTrapQuarterPoint {
  quarterIndex: number; // 1..12
  label: string; // Q1..Q12
  basePrice: number;
  baseIntrinsicValue: number;
  headlineMetricLabel: string; // e.g. "P/E 4,5× · FCF -1,2%"
  quarterNote: string;
}

export interface ValueTrapActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  timingLabel: string;
  stance: 'audit_roic' | 'stagger_verify' | 'passive_hold' | 'chase_illusion';
  outcome: ValueTrapActionOutcome;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
  baseQuarterlyReturnsPct: number[]; // length 12
  baseSlippagePct: number;
  disciplineScore: number;
}

export interface ValueTrapCase {
  id: string;
  title: string;
  shortTitle: string;
  categoryTag: string;
  sectorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  surfaceIllusionText: string;
  economicRealityText: string;
  whySummary: string;
  actionSummary: string;
  defaultParams: ValueTrapSandboxParams;
  relatedTheoryIds: string[];
  causalSteps: ValueTrapCausalStep[]; // exact length 4
  quarters: ValueTrapQuarterPoint[]; // exact length 12
  actions: ValueTrapActionChoice[]; // exact length 4
}

export interface SimulatedValueTrapQuarter extends ValueTrapQuarterPoint {
  price: number;
  intrinsicValue: number;
  marginOfSafetyPct: number;
}

export interface SimulatedValueTrapActionEval {
  action: ValueTrapActionChoice;
  equityCurvePct: Array<{ label: string; cumReturnPct: number }>;
  netReturnPct: number;
  maxDrawdownPct: number;
  opportunityCostPct: number; // vs optimal
  effectiveOutcome: ValueTrapActionOutcome;
}

export interface ValueTrapSimulationOutput {
  simulatedQuarters: SimulatedValueTrapQuarter[];
  verdict: ValueTrapVerdict;
  annualValueCreationPct: number;
  evaluations: SimulatedValueTrapActionEval[];
  selectedEvaluation: SimulatedValueTrapActionEval;
  optimalEvaluation: SimulatedValueTrapActionEval;
  trapEvaluation: SimulatedValueTrapActionEval;
  disciplineEdgePct: number;
}

export interface ValueTrapCaseProgress {
  caseId: string;
  activeCausalStepOrder: 1 | 2 | 3 | 4;
  visitedCausalStepOrders: Array<1 | 2 | 3 | 4>;
  selectedActionId: string | null;
  params: ValueTrapSandboxParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface ValueTrapLabLocalState {
  activeCaseId: string;
  cases: Record<string, ValueTrapCaseProgress>;
  updatedAtIso: string;
}

export const VALUE_TRAP_STORAGE_KEY = 'wealthrio.theory-hub.value-trap-lab.v1';
const MAX_REFLECTION_CHARS = 400;

export const VALUE_TRAP_CASES: ValueTrapCase[] = [
  {
    id: 'vt-pe-murah-erosi',
    title: 'Value Trap: P/E 4,5× & PBV 0,4× di Bisnis Menurun',
    shortTitle: 'Value Trap (P/E Rendah)',
    categoryTag: 'De-Rating Struktural · Kas Mengering',
    sectorContext: 'Emiten Manufaktur Konvensional / Media Cetak',
    difficulty: 'PEMULA',
    surfaceIllusionText: 'Terlihat super murah: P/E 4,5×, PBV 0,4×, turun -55% dari puncak historis.',
    economicRealityText: 'ROIC di bawah WACC (-4,5%), laba & arus kas bebas menyusut setiap tahun.',
    whySummary:
      'Rasio P/E dan PBV yang rendah memakai laba dan nilai buku masa lalu. Ketika pangsa pasar tergerus permanen, nilai intrinsik ikut turun sehingga saham yang "murah" justru tetap mahal.',
    actionSummary:
      'Jangan membeli hanya karena diskon dari harga puncak lama; wajib audit tren ROIC, arus kas bebas, dan skor Piotroski sebelum masuk.',
    defaultParams: {
      roicWaccSpreadPct: -4.5,
      fcfYieldPct: -1.5,
    },
    relatedTheoryIds: [
      'theory-0001', // Margin of Safety
      'theory-0051', // Piotroski F-Score
      'theory-0031', // Economic Moat & ROIC Spread
      'theory-0421', // Anchoring Bias
      'theory-0481', // Confirmation Bias
    ],
    causalSteps: [
      {
        id: 'vt-pe-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Awal',
        shortLabel: 'Tampak Murah (P/E 4,5×)',
        title: 'Anchoring pada Harga Puncak & Rasio Trailing',
        highlightStartQ: 1,
        highlightEndQ: 3,
        whyItHappens:
          'Investor melihat saham turun dari Rp2.200 ke Rp1.000 dengan P/E 4,5× lalu langsung mengira ada Margin of Safety besar, tanpa memeriksa bahwa laba masa lalu tak lagi berulang.',
        fundamentalDriver: 'Rasio P/E memakai laba historis yang belum mencerminkan penurunan pesanan.',
        behavioralTrap: 'Anchoring Bias: terpaku pada harga lama Rp2.200 sebagai patokan "wajar".',
        visualCueOnChart: 'Pada Q1–Q3 harga datar di Rp940–Rp1.000 tampak "tenang", tetapi nilai intrinsik diam-diam mulai menukik.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'vt-pe-s2',
        stepOrder: 2,
        stageTag: 'Erosi',
        shortLabel: 'ROIC Turun & Kas Kering',
        title: 'Margin Tertekan & Arus Kas Bebas Negatif',
        highlightStartQ: 4,
        highlightEndQ: 6,
        whyItHappens:
          'Volume penjualan melemah sementara biaya tetap pabrik sulit dipangkas. Arus kas operasi habis untuk modal kerja dan perawatan aset tua sehingga nilai buku mulai usang.',
        fundamentalDriver: 'Spread ROIC − WACC negatif (-4,5%) dan FCF Yield merosot ke -1,5%.',
        behavioralTrap: 'Confirmation Bias: hanya mencari berita efisiensi kecil untuk membenarkan posisi rugi.',
        visualCueOnChart: 'Pada Q4–Q6 garis nilai intrinsik turun lebih cepat di bawah harga pasar.',
        linkedTheoryId: 'theory-0031',
      },
      {
        id: 'vt-pe-s3',
        stepOrder: 3,
        stageTag: 'Re-Rating',
        shortLabel: 'Laba Merosot, P/E Membesar',
        title: 'Pasar Menghukum Valuasi Lebih Rendah Lagi',
        highlightStartQ: 7,
        highlightEndQ: 9,
        whyItHappens:
          'Begitu laporan kuartalan baru memperlihatkan laba turun -35%, "P/E 4,5×" mendadak berubah menjadi P/E 7×–9×. Dana institusi keluar dan memicu penurunan bertahap baru.',
        fundamentalDriver: 'Piotroski F-Score turun ke 2/9 (sinyal pelemahan operasional lintas rasio).',
        behavioralTrap: 'Loss Aversion: enggan cut-loss karena menunggu "balik modal" ke Rp1.000.',
        visualCueOnChart: 'Pada Q7–Q9 harga jebol ke bawah Rp720 tanpa pantulan berarti.',
        linkedTheoryId: 'theory-0051',
      },
      {
        id: 'vt-pe-s4',
        stepOrder: 4,
        stageTag: 'Hasil Akhir',
        shortLabel: 'Modal Tergerus & Peluang Hilang',
        title: 'Diskon Menjadi Permanen & Opportunity Cost Tinggi',
        highlightStartQ: 10,
        highlightEndQ: 12,
        whyItHappens:
          'Setelah 3 tahun, harga berhenti di kisaran Rp500-an—setengah dari harga "murah" Q1—sementara saham berkualitas yang mencetak kas terus tumbuh di atas pasar.',
        fundamentalDriver: 'Penghancuran nilai kumulatif karena aset terus gagal menutup biaya modal.',
        behavioralTrap: 'Sunk Cost Fallacy: bertahan lama semata-mata karena sudah terlanjur memegang.',
        visualCueOnChart: 'Pada Q10–Q12 kurva keputusan jebakan jatuh jauh di bawah strategi disiplin.',
        linkedTheoryId: 'theory-0001',
      },
    ],
    quarters: [
      { quarterIndex: 1, label: 'Q1', basePrice: 1000, baseIntrinsicValue: 960, headlineMetricLabel: 'P/E 4,5× · PBV 0,4×', quarterNote: 'Investor tertarik diskon -55% dari puncak historis Rp2.200.' },
      { quarterIndex: 2, label: 'Q2', basePrice: 970, baseIntrinsicValue: 910, headlineMetricLabel: 'P/E 4,7× · FCF 0,5%', quarterNote: 'Pendapatan turun -6%; manajemen menyebut kondisi "sementara".' },
      { quarterIndex: 3, label: 'Q3', basePrice: 940, baseIntrinsicValue: 860, headlineMetricLabel: 'P/E 5,1× · FCF 0,1%', quarterNote: 'Persediaan menumpuk; arus kas operasi mulai menipis.' },
      { quarterIndex: 4, label: 'Q4', basePrice: 880, baseIntrinsicValue: 800, headlineMetricLabel: 'P/E 5,6× · FCF -0,6%', quarterNote: 'Margin kotor tergerus 320 bps akibat persaingan produk pengganti.' },
      { quarterIndex: 5, label: 'Q5', basePrice: 830, baseIntrinsicValue: 740, headlineMetricLabel: 'P/E 6,3× · FCF -1,1%', quarterNote: 'ROIC resmi jatuh di bawah biaya modal (WACC).' },
      { quarterIndex: 6, label: 'Q6', basePrice: 780, baseIntrinsicValue: 690, headlineMetricLabel: 'P/E 6,9× · FCF -1,5%', quarterNote: 'Dividen dipangkas; minat institusi mulai menghilang.' },
      { quarterIndex: 7, label: 'Q7', basePrice: 710, baseIntrinsicValue: 640, headlineMetricLabel: 'P/E 7,8× · FCF -2,0%', quarterNote: 'Laba bersih turun -32%; rasio murah Q1 terbukti semu.' },
      { quarterIndex: 8, label: 'Q8', basePrice: 660, baseIntrinsicValue: 600, headlineMetricLabel: 'P/E 8,5× · FCF -2,2%', quarterNote: 'Penurunan nilai aset pabrik (impairment) memangkas nilai buku.' },
      { quarterIndex: 9, label: 'Q9', basePrice: 620, baseIntrinsicValue: 570, headlineMetricLabel: 'P/E 9,1× · FCF -1,8%', quarterNote: 'Ritel yang average down sejak Q1 mulai kelelahan psikologis.' },
      { quarterIndex: 10, label: 'Q10', basePrice: 590, baseIntrinsicValue: 540, headlineMetricLabel: 'P/E 9,4× · FCF -1,6%', quarterNote: 'Likuiditas harian menyusut tajam.' },
      { quarterIndex: 11, label: 'Q11', basePrice: 560, baseIntrinsicValue: 520, headlineMetricLabel: 'P/E 9,8× · FCF -1,5%', quarterNote: 'Tidak ada katalis pemulihan struktural yang nyata.' },
      { quarterIndex: 12, label: 'Q12', basePrice: 540, baseIntrinsicValue: 500, headlineMetricLabel: 'P/E 10,2× · FCF -1,4%', quarterNote: 'Total rugi -46% sejak harga yang dulu tampak "super murah".' },
    ],
    actions: [
      {
        id: 'vt-pe-act-a',
        code: 'A',
        label: 'Playbook Audit ROIC & F-Score: Tolak beli di Q1, alihkan modal ke bisnis berkualitas (ROIC > WACC)',
        timingLabel: 'Hindari & Realokasi',
        stance: 'audit_roic',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memeriksa tren arus kas bebas & ROIC langsung mendeteksi erosi nilai di Q1 sehingga modal berkembang stabil di emiten pencipta nilai.',
        actionPlaybookRule: 'Saham murah hanya layak dibeli jika ROIC stabil/membaik dan FCF positif.',
        linkedTheoryId: 'theory-0051',
        baseQuarterlyReturnsPct: [2.6, 2.9, 2.5, 3.1, 2.8, 3.0, 2.7, 3.2, 2.9, 3.1, 2.8, 3.3],
        baseSlippagePct: 0.2,
        disciplineScore: 97,
      },
      {
        id: 'vt-pe-act-b',
        code: 'B',
        label: 'Beli Uji Coba Kecil (10%) + Batas Stop-Thesis: Keluar di Q4 saat FCF negatif & ROIC < WACC',
        timingLabel: 'Disiplin Stop-Thesis',
        stance: 'stagger_verify',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Ukuran posisi kecil dan disiplin memotong tesis yang gagal di Q4 membatasi kerugian di bawah -3% dan menyelamatkan sisa modal.',
        actionPlaybookRule: 'Selalu tetapkan kriteria fundamental yang membatalkan tesis sebelum membeli saham diskon.',
        linkedTheoryId: 'theory-0001',
        baseQuarterlyReturnsPct: [-0.8, -0.5, -0.6, -1.2, 2.2, 2.4, 2.1, 2.5, 2.3, 2.4, 2.2, 2.6],
        baseSlippagePct: 0.35,
        disciplineScore: 86,
      },
      {
        id: 'vt-pe-act-c',
        code: 'C',
        label: 'Tahan Pasif 3 Tahun (Q1–Q12): Menolak cut-loss karena masih memegang patokan harga puncak lama',
        timingLabel: 'Tahan Pasif',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Menolak evaluasi ulang menyebabkan modal mengering perlahan sebesar -46% selama 3 tahun penuh.',
        actionPlaybookRule: 'Bedakan kesabaran terhadap fluktuasi harga dengan keras kepala terhadap bisnis yang memburuk.',
        linkedTheoryId: 'theory-0421',
        baseQuarterlyReturnsPct: [-3.0, -3.1, -6.4, -5.7, -6.0, -9.0, -7.0, -6.1, -4.8, -5.1, -3.6, -3.2],
        baseSlippagePct: 0.25,
        disciplineScore: 34,
      },
      {
        id: 'vt-pe-act-d',
        code: 'D',
        label: 'Average Down Agresif Tiap Turun (Q1, Q4, Q7): Gandakan porsi karena "P/E & PBV makin murah"',
        timingLabel: 'Average Down Trap',
        stance: 'chase_illusion',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menambah modal berulang kali ke bisnis penghancur nilai memperbesar kerugian absolut dan menjebak portofolio bertahun-tahun.',
        actionPlaybookRule: 'Jangan pernah average down hanya karena harga turun bila fundamental ikut melemah.',
        linkedTheoryId: 'theory-0481',
        baseQuarterlyReturnsPct: [-3.2, -3.5, -7.0, -7.8, -8.2, -10.5, -9.2, -7.6, -5.8, -5.9, -4.2, -3.6],
        baseSlippagePct: 0.65,
        disciplineScore: 10,
      },
    ],
  },
  {
    id: 'vt-growth-semu-roic',
    title: 'Pertumbuhan Semu: Pendapatan +35%/thn tapi ROIC < WACC',
    shortTitle: 'Pertumbuhan Semu (Dilusi)',
    categoryTag: 'Omzet Naik · Nilai per Saham Turun',
    sectorContext: 'Emiten Ekspansi Agresif / Konglomerasi Baru',
    difficulty: 'MENENGAH',
    surfaceIllusionText: 'Headline spektakuler: pendapatan tumbuh +35%/tahun dan ekspansi gerai/proyek masif.',
    economicRealityText: 'ROIC di bawah WACC (-3,5%), dibiayai utang baru & rights issue berulang yang mendilusi EPS.',
    whySummary:
      'Pertumbuhan hanya menciptakan nilai bila imbal hasil modal baru (ROIC) melampaui biaya modal (WACC). Bila lebih rendah, semakin cepat perusahaan berekspansi semakin cepat nilai per saham menyusut.',
    actionSummary:
      'Uji pertumbuhan dengan rumus Nilai = Pertumbuhan × (ROIC − WACC); utamakan pertumbuhan EPS & FCF per saham yang didanai arus kas internal.',
    defaultParams: {
      roicWaccSpreadPct: -3.5,
      fcfYieldPct: -3.2,
    },
    relatedTheoryIds: [
      'theory-0031', // Economic Moat & ROIC Spread
      'theory-2221', // Analisis Akresi & Dilusi EPS
      'theory-0061', // Dekomposisi DuPont ROE
      'theory-0091', // Beneish M-Score
      'theory-0441', // Overconfidence & Turnover
    ],
    causalSteps: [
      {
        id: 'vt-gr-s1',
        stepOrder: 1,
        stageTag: 'Euforia',
        shortLabel: 'Headline Omzet +35%',
        title: 'Terpukau Pertumbuhan Pendapatan & Cerita Ekspansi',
        highlightStartQ: 1,
        highlightEndQ: 3,
        whyItHappens:
          'Media menyoroti lonjakan omzet +35% dan pembukaan cabang/akuisisi agresif. Harga saham terdorong naik melampaui nilai intrinsiknya.',
        fundamentalDriver: 'Pertumbuhan top-line didorong belanja modal (capex) & akuisisi mahal.',
        behavioralTrap: 'Overconfidence: mengasumsikan laju ekspansi otomatis menghasilkan kekayaan pemegang saham.',
        visualCueOnChart: 'Pada Q1–Q3 harga melonjak +28% jauh meninggalkan nilai intrinsik.',
        linkedTheoryId: 'theory-0441',
      },
      {
        id: 'vt-gr-s2',
        stepOrder: 2,
        stageTag: 'Dilusi',
        shortLabel: 'Utang & Rights Issue Berulang',
        title: 'Arus Kas Bebas Minus Memicu Pendanaan Eksternal',
        highlightStartQ: 4,
        highlightEndQ: 6,
        whyItHappens:
          'Karena bisnis baru menghasilkan ROIC lebih rendah dari bunga utang dan biaya ekuitas, kas internal tidak cukup sehingga manajemen menerbitkan saham baru (dilusi).',
        fundamentalDriver: 'Spread ROIC − WACC negatif (-3,5%) & FCF Yield jatuh ke -3,2%.',
        behavioralTrap: 'Confirmation Bias: menganggap rights issue sebagai "katalis ekspansi positif" tanpa menghitung dilusi per saham.',
        visualCueOnChart: 'Pada Q4–Q6 nilai intrinsik per saham berbalik mendatar lalu turun.',
        linkedTheoryId: 'theory-2221',
      },
      {
        id: 'vt-gr-s3',
        stepOrder: 3,
        stageTag: 'Koreksi',
        shortLabel: 'EPS per Saham Turun',
        title: 'Pasar Menyadari Laba Tidak Mengikuti Besarnya Modal',
        highlightStartQ: 7,
        highlightEndQ: 9,
        whyItHappens:
          'Laporan tahunan menunjukkan total laba naik tipis sementara jumlah saham beredar bertambah 40% dan beban bunga melonjak. Valuasi premium langsung dipangkas.',
        fundamentalDriver: 'Dekomposisi DuPont mengungkap ROE ditopang utang, bukan efisiensi margin.',
        behavioralTrap: 'Anchoring pada valuasi puncak Q3 membuat investor enggan keluar saat harga berbalik turun.',
        visualCueOnChart: 'Pada Q7–Q9 harga jatuh tajam menembus nilai intrinsik ke bawah.',
        linkedTheoryId: 'theory-0061',
      },
      {
        id: 'vt-gr-s4',
        stepOrder: 4,
        stageTag: 'Hasil Akhir',
        shortLabel: 'Nilai per Saham Tergerus',
        title: 'Perusahaan Makin Besar, Pemegang Saham Makin Rugi',
        highlightStartQ: 10,
        highlightEndQ: 12,
        whyItHappens:
          'Dalam 3 tahun, ukuran aset dan pendapatan berlipat ganda, tetapi pemegang saham lama mengalami kerugian nyata karena pengenceran kepemilikan dan biaya bunga.',
        fundamentalDriver: 'Ekspansi destruktif menurunkan nilai intrinsik per saham secara berkelanjutan.',
        behavioralTrap: 'Menyamakan "perusahaan besar/ramai" dengan "investasi bagus".',
        visualCueOnChart: 'Pada Q10–Q12 kurva jebakan tertinggal tajam dari strategi fokus ROIC.',
        linkedTheoryId: 'theory-0031',
      },
    ],
    quarters: [
      { quarterIndex: 1, label: 'Q1', basePrice: 1200, baseIntrinsicValue: 1120, headlineMetricLabel: 'Rev +32% · FCF -1,8%', quarterNote: 'Peluncuran rencana ekspansi besar mengangkat euforia awal.' },
      { quarterIndex: 2, label: 'Q2', basePrice: 1360, baseIntrinsicValue: 1140, headlineMetricLabel: 'Rev +35% · FCF -2,4%', quarterNote: 'Valuasi melebar ke 28× laba berkat narasi pertumbuhan tinggi.' },
      { quarterIndex: 3, label: 'Q3', basePrice: 1520, baseIntrinsicValue: 1110, headlineMetricLabel: 'Rev +38% · FCF -3,0%', quarterNote: 'Puncak optimisme pasar; utang jangka panjang naik +45%.' },
      { quarterIndex: 4, label: 'Q4', basePrice: 1410, baseIntrinsicValue: 1060, headlineMetricLabel: 'Rev +34% · Dilusi +18%', quarterNote: 'Rights issue pertama diumumkan untuk menutup kebutuhan kas.' },
      { quarterIndex: 5, label: 'Q5', basePrice: 1290, baseIntrinsicValue: 1000, headlineMetricLabel: 'Rev +30% · FCF -3,5%', quarterNote: 'Beban bunga menyedot sebagian besar laba operasi.' },
      { quarterIndex: 6, label: 'Q6', basePrice: 1180, baseIntrinsicValue: 940, headlineMetricLabel: 'Rev +26% · EPS/sh -8%', quarterNote: 'EPS per saham turun meski total pendapatan terus naik.' },
      { quarterIndex: 7, label: 'Q7', basePrice: 1040, baseIntrinsicValue: 880, headlineMetricLabel: 'Rev +22% · Dilusi +22%', quarterNote: 'Penerbitan saham baru tahap dua memicu tekanan jual institusi.' },
      { quarterIndex: 8, label: 'Q8', basePrice: 920, baseIntrinsicValue: 830, headlineMetricLabel: 'Rev +18% · FCF -2,8%', quarterNote: 'Re-rating valuasi dari 28× turun drastis ke 14×.' },
      { quarterIndex: 9, label: 'Q9', basePrice: 840, baseIntrinsicValue: 790, headlineMetricLabel: 'Rev +15% · FCF -2,1%', quarterNote: 'Manajemen mulai menghentikan proyek berimbal hasil rendah.' },
      { quarterIndex: 10, label: 'Q10', basePrice: 790, baseIntrinsicValue: 760, headlineMetricLabel: 'Rev +12% · FCF -1,4%', quarterNote: 'Ritel yang membeli di puncak Q3 masih terjebak rugi -48%.' },
      { quarterIndex: 11, label: 'Q11', basePrice: 760, baseIntrinsicValue: 740, headlineMetricLabel: 'Rev +10% · FCF -1,1%', quarterNote: 'Konsolidasi lambat di bawah harga Q1.' },
      { quarterIndex: 12, label: 'Q12', basePrice: 730, baseIntrinsicValue: 720, headlineMetricLabel: 'Rev +9% · EPS/sh -24%', quarterNote: 'Bukti bahwa pertumbuhan tanpa ROIC > WACC merusak kekayaan.' },
    ],
    actions: [
      {
        id: 'vt-gr-act-a',
        code: 'A',
        label: 'Playbook Uji ROIC & Dilusi: Hindari pertumbuhan berutang, fokus pada bisnis ber-FCF positif & ROIC tinggi',
        timingLabel: 'Prioritas ROIC > WACC',
        stance: 'audit_roic',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menilai pertumbuhan berdasarkan arus kas bebas dan ROIC per saham menjauhkan Anda dari siklus dilusi dan menggandakan modal secara sehat.',
        actionPlaybookRule: 'Sebelum membeli saham growth, cek apakah FCF positif dan jumlah saham tidak terus membengkak.',
        linkedTheoryId: 'theory-0031',
        baseQuarterlyReturnsPct: [2.8, 3.1, 2.7, 3.4, 3.0, 2.9, 3.2, 3.1, 2.8, 3.0, 3.3, 3.2],
        baseSlippagePct: 0.25,
        disciplineScore: 96,
      },
      {
        id: 'vt-gr-act-b',
        code: 'B',
        label: 'Ambil Untung Bertahap Saat Rights Issue (Q4): Kunci sebagian reli Q1–Q3 & alihkan ke emiten bernilai',
        timingLabel: 'Trim Saat Dilusi',
        stance: 'stagger_verify',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Menjadikan pengumuman dilusi tanpa akresi jelas sebagai pemicu keluar menyelamatkan profit awal sebelum koreksi Q5–Q12.',
        actionPlaybookRule: 'Segera evaluasi ulang bila pertumbuhan agresif mulai menuntut pendanaan ekuitas berulang.',
        linkedTheoryId: 'theory-2221',
        baseQuarterlyReturnsPct: [10.0, 9.5, 4.5, -2.5, 2.4, 2.6, 2.5, 2.7, 2.4, 2.6, 2.8, 2.5],
        baseSlippagePct: 0.4,
        disciplineScore: 88,
      },
      {
        id: 'vt-gr-act-c',
        code: 'C',
        label: 'Tahan Sejak Q1 Menembus Dilusi: Percaya narasi omzet besar tanpa memeriksa arus kas bebas',
        timingLabel: 'Tahan Buta Narasi',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Walau sempat hijau di Q2–Q3, gagal mendeteksi erosi ROIC menghapus seluruh keuntungan dan berakhir minus -39%.',
        actionPlaybookRule: 'Jangan pernah hanya membaca baris paling atas (Pendapatan) tanpa memeriksa EPS terdilusi & FCF.',
        linkedTheoryId: 'theory-0061',
        baseQuarterlyReturnsPct: [13.3, 11.7, -7.2, -8.5, -8.5, -11.8, -11.5, -8.7, -6.0, -3.8, -3.9, -2.5],
        baseSlippagePct: 0.35,
        disciplineScore: 36,
      },
      {
        id: 'vt-gr-act-d',
        code: 'D',
        label: 'Hajar Kanan Euforia Q3 & Ikut Semua Rights Issue: All-in di puncak valuasi 28× demi "cerita besar"',
        timingLabel: 'All-In Puncak Growth',
        stance: 'chase_illusion',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membayar valuasi mahal tepat sebelum gelombang dilusi beruntun menghasilkan kombinasi terburuk: kompresi kelipatan + penurunan EPS.',
        actionPlaybookRule: 'Hindari membayar P/E tinggi pada emiten yang membakar kas negatif terus-menerus.',
        linkedTheoryId: 'theory-0441',
        baseQuarterlyReturnsPct: [0.0, 0.0, -7.2, -9.8, -9.5, -13.0, -12.5, -9.4, -6.2, -4.1, -4.0, -2.8],
        baseSlippagePct: 0.85,
        disciplineScore: 12,
      },
    ],
  },
  {
    id: 'vt-dividend-debt-trap',
    title: 'Jebakan Dividend Yield Jumbo Berbasis Utang',
    shortTitle: 'Dividend Trap (Utang)',
    categoryTag: 'Yield 11% Semu · Neraca Melemah',
    sectorContext: 'Emiten Telekomunikasi Lama / Utilitas Berutang Tinggi',
    difficulty: 'MENENGAH',
    surfaceIllusionText: 'Menawarkan Dividend Yield 11,5% jauh di atas deposito dan obligasi pemerintah.',
    economicRealityText: 'Rasio pembayaran >120% dari FCF, kekurangan kas ditutup dengan menambah utang berbunga.',
    whySummary:
      'Dividen yang melampaui arus kas bebas bukanlah imbal hasil sejati, melainkan pengembalian modal sendiri yang menggerogoti neraca. Saat refinancing tiba, dividen dipangkas dan harga ambles bersamaan.',
    actionSummary:
      'Uji ketahanan dividen memakai FCF Payout Ratio (<80%), rasio utang, dan Altman Z-Score sebelum tergiur yield tinggi.',
    defaultParams: {
      roicWaccSpreadPct: -2.0,
      fcfYieldPct: 1.8,
    },
    relatedTheoryIds: [
      'theory-0771', // Altman Z-Score
      'theory-2131', // Tingkat Pemulihan & Senioritas Utang
      'theory-1011', // Discounted Cash Flow (FCF)
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-0001', // Margin of Safety
    ],
    causalSteps: [
      {
        id: 'vt-div-s1',
        stepOrder: 1,
        stageTag: 'Daya Tarik',
        shortLabel: 'Yield 11,5% Memikat',
        title: 'Membandingkan Yield Saham Langsung dengan Bunga Deposito',
        highlightStartQ: 1,
        highlightEndQ: 3,
        whyItHappens:
          'Investor pendapatan (income investor) tergiur angka yield dua digit tanpa menyadari bahwa yield terlihat tinggi justru karena pasar mulai mendiskon risiko pemangkasan dividen.',
        fundamentalDriver: 'Dividend payout ratio mencapai 125% dari arus kas bebas (defisit kas).',
        behavioralTrap: 'Mencari rasa aman dari arus kas dividen semu sambil mengabaikan risiko modal pokok.',
        visualCueOnChart: 'Pada Q1–Q3 harga tampak stabil sementara utang bersih terus membengkak.',
        linkedTheoryId: 'theory-1011',
      },
      {
        id: 'vt-div-s2',
        stepOrder: 2,
        stageTag: 'Tekanan',
        shortLabel: 'Utang Naik Tutupi Dividen',
        title: 'Beban Refinancing Suku Bunga Menggerus Ruang Kas',
        highlightStartQ: 4,
        highlightEndQ: 6,
        whyItHappens:
          'Obligasi lama jatuh tempo harus diganti dengan kupon bunga lebih tinggi. Uang yang tadinya bisa dibagikan kini tersedot ke pembayaran bunga kreditur.',
        fundamentalDriver: 'Altman Z-Score merosot mendekati zona waspada akibat lonjakan leverage.',
        behavioralTrap: 'Menolak menjual karena takut kehilangan jadwal cum-date dividen berikutnya.',
        visualCueOnChart: 'Pada Q4–Q6 nilai intrinsik turun tajam di bawah harga pasar.',
        linkedTheoryId: 'theory-0771',
      },
      {
        id: 'vt-div-s3',
        stepOrder: 3,
        stageTag: 'Pemangkasan',
        shortLabel: 'Dividen Dipotong 60%',
        title: 'Reaksi Jual Massal Investor Dividen',
        highlightStartQ: 7,
        highlightEndQ: 9,
        whyItHappens:
          'Begitu manajemen memangkas dividen untuk menyelamatkan neraca, investor pendapatan menjual serentak sehingga harga langsung anjlok menghapus dividen 3 tahun sebelumnya.',
        fundamentalDriver: 'Prioritas klaim arus kas berpindah sepenuhnya ke kreditur utang.',
        behavioralTrap: 'Loss Aversion: kaget kehilangan arus kas dan modal pokok di saat bersamaan.',
        visualCueOnChart: 'Pada Q7–Q9 terjadi gap kejatuhan harga paling dalam.',
        linkedTheoryId: 'theory-2131',
      },
      {
        id: 'vt-div-s4',
        stepOrder: 4,
        stageTag: 'Hasil Akhir',
        shortLabel: 'Total Return Minus Lebar',
        title: 'Yield Tinggi Gagal Menutup Penurunan Harga Saham',
        highlightStartQ: 10,
        highlightEndQ: 12,
        whyItHappens:
          'Meski menerima dividen di tahun pertama, penurunan nilai pokok saham membuat total imbal hasil tetap negatif besar dibanding memilih dividen moderat (4%–5%) yang ditopang FCF kuat.',
        fundamentalDriver: 'Keberlanjutan arus kas bebas menentukan nilai dividen sesungguhnya.',
        behavioralTrap: 'Terpaku pada persentase yield sesaat dibanding pertumbuhan FCF.',
        visualCueOnChart: 'Pada Q10–Q12 celah return terhadap strategi dividen sehat makin melebar.',
        linkedTheoryId: 'theory-0001',
      },
    ],
    quarters: [
      { quarterIndex: 1, label: 'Q1', basePrice: 1800, baseIntrinsicValue: 1620, headlineMetricLabel: 'Yield 11,5% · FCF 1,8%', quarterNote: 'Yield dua digit menarik arus beli ritel pencari passive income.' },
      { quarterIndex: 2, label: 'Q2', basePrice: 1760, baseIntrinsicValue: 1560, headlineMetricLabel: 'Yield 11,8% · Payout 125%', quarterNote: 'Dividen dibayar sebagian dengan pinjaman modal kerja baru.' },
      { quarterIndex: 3, label: 'Q3', basePrice: 1710, baseIntrinsicValue: 1490, headlineMetricLabel: 'DER 2,6× · FCF 1,4%', quarterNote: 'Suku bunga refinancing naik +200 bps.' },
      { quarterIndex: 4, label: 'Q4', basePrice: 1620, baseIntrinsicValue: 1410, headlineMetricLabel: 'DER 2,9× · Z-Score 1,9', quarterNote: 'Analis kredit menurunkan prospek neraca menjadi negatif.' },
      { quarterIndex: 5, label: 'Q5', basePrice: 1540, baseIntrinsicValue: 1320, headlineMetricLabel: 'Yield 12,9% · FCF 0,8%', quarterNote: 'Yield di layar tampak makin tinggi hanya karena harga turun.' },
      { quarterIndex: 6, label: 'Q6', basePrice: 1450, baseIntrinsicValue: 1240, headlineMetricLabel: 'DER 3,2× · FCF 0,2%', quarterNote: 'Kreditur membatasi rasio pembayaran kas pemegang saham.' },
      { quarterIndex: 7, label: 'Q7', basePrice: 1180, baseIntrinsicValue: 1140, headlineMetricLabel: 'Dividen -60% · FCF 0,5%', quarterNote: 'Pengumuman pemangkasan dividen memicu aksi jual serentak.' },
      { quarterIndex: 8, label: 'Q8', basePrice: 1090, baseIntrinsicValue: 1100, headlineMetricLabel: 'Yield 4,6% · DER 3,0×', quarterNote: 'Harga berkonvergensi turun menuju nilai neraca yang tertekan.' },
      { quarterIndex: 9, label: 'Q9', basePrice: 1060, baseIntrinsicValue: 1080, headlineMetricLabel: 'DER 2,9× · FCF 1,1%', quarterNote: 'Perusahaan mulai fokus membayar utang alih-alih dividen.' },
      { quarterIndex: 10, label: 'Q10', basePrice: 1040, baseIntrinsicValue: 1070, headlineMetricLabel: 'Yield 4,5% · FCF 1,5%', quarterNote: 'Konsolidasi lambat pasca pemangkasan.' },
      { quarterIndex: 11, label: 'Q11', basePrice: 1050, baseIntrinsicValue: 1080, headlineMetricLabel: 'DER 2,7× · FCF 1,9%', quarterNote: 'Total return pemegang lama masih minus besar.' },
      { quarterIndex: 12, label: 'Q12', basePrice: 1060, baseIntrinsicValue: 1090, headlineMetricLabel: 'Yield 4,8% · FCF 2,1%', quarterNote: 'Pelajaran: utamakan FCF coverage, bukan besarnya yield hari ini.' },
    ],
    actions: [
      {
        id: 'vt-div-act-a',
        code: 'A',
        label: 'Playbook Dividen Berkelanjutan: Tolak yield utang, pilih yield 4%–5% dengan FCF payout <70%',
        timingLabel: 'Dividen + FCF Kuat',
        stance: 'audit_roic',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Arus kas bebas berlebih menjamin dividen terus naik sekaligus menjaga nilai pokok saham tetap tumbuh stabil.',
        actionPlaybookRule: 'Wajib pastikan dividen tahunan < 80% Free Cash Flow sebelum membeli saham income.',
        linkedTheoryId: 'theory-1011',
        baseQuarterlyReturnsPct: [2.2, 2.5, 2.3, 2.6, 2.4, 2.8, 2.5, 2.7, 2.4, 2.6, 2.9, 2.8],
        baseSlippagePct: 0.2,
        disciplineScore: 96,
      },
      {
        id: 'vt-div-act-b',
        code: 'B',
        label: 'Keluar Dini Saat Z-Score & DER Memburuk (Q4): Kunci dividen tahun pertama sebelum pemangkasan',
        timingLabel: 'Pantau Neraca',
        stance: 'stagger_verify',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Membaca peringatan kesehatan neraca pada Q4 memungkinkan Anda berpindah sebelum kejatuhan pemangkasan dividen di Q7.',
        actionPlaybookRule: 'Tinjau rasio bunga/laba (interest coverage) tiap kuartal pada emiten dividen tinggi.',
        linkedTheoryId: 'theory-0771',
        baseQuarterlyReturnsPct: [0.5, 0.2, -0.5, -2.2, 2.0, 2.2, 2.1, 2.3, 2.2, 2.4, 2.5, 2.3],
        baseSlippagePct: 0.3,
        disciplineScore: 87,
      },
      {
        id: 'vt-div-act-c',
        code: 'C',
        label: 'Tahan Pasif Demi Dividen (Q1–Q12): Tetap pegang melewati pemotongan dividen Q7',
        timingLabel: 'Tahan Melewati Cut',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Dividen awal yang diterima tak cukup menutup penurunan -41% harga saham akibat perubahan status arus kas.',
        actionPlaybookRule: 'Jika sumber pembayaran dividen berasal dari utang baru, yield tinggi adalah sinyal bahaya.',
        linkedTheoryId: 'theory-2131',
        baseQuarterlyReturnsPct: [0.4, -0.3, -1.2, -3.5, -3.8, -5.2, -16.5, -6.5, -2.0, -1.2, 0.8, 1.0],
        baseSlippagePct: 0.25,
        disciplineScore: 38,
      },
      {
        id: 'vt-div-act-d',
        code: 'D',
        label: 'Berburu Yield di Q5 (12,9%): All-in menjelang cum-date tepat sebelum dividen dipangkas 60%',
        timingLabel: 'All-In Yield Trap',
        stance: 'chase_illusion',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membeli tepat ketika yield melambung karena penurunan harga justru mengundang kerugian modal tercepat saat pemangkasan resmi keluar.',
        actionPlaybookRule: 'Yield yang melonjak tajam akibat harga saham jatuh patut dicurigai sebagai tanda risiko pemotongan.',
        linkedTheoryId: 'theory-0401',
        baseQuarterlyReturnsPct: [0.0, 0.0, 0.0, 0.0, -4.5, -6.0, -18.5, -7.2, -2.5, -1.6, 0.5, 0.8],
        baseSlippagePct: 0.75,
        disciplineScore: 11,
      },
    ],
  },
  {
    id: 'vt-turnaround-sehat',
    title: 'Pembanding Sehat: Turnaround Nyata & Pertumbuhan Bernilai',
    shortTitle: 'Value Nyata (Pembanding)',
    categoryTag: 'ROIC > WACC · FCF Pulih Kuat',
    sectorContext: 'Emiten Konsumer / Infrastruktur Efisien',
    difficulty: 'PEMULA',
    surfaceIllusionText: 'Pada Q1 tampak sepi & murah (P/E 7,5×) karena baru selesai melewati masa restrukturisasi.',
    economicRealityText: 'F-Score melonjak dari 4 ke 8, ROIC naik melampaui WACC (+6,5%), dan FCF Yield +7,8%.',
    whySummary:
      'Berbeda dari Value Trap, diskon sejati ditopang pembaikan struktural: utang mengecil, margin operasi pulih, dan setiap rupiah modal baru menghasilkan pengembalian di atas biaya modal.',
    actionSummary:
      'Gunakan kombinasi Margin of Safety, Piotroski F-Score meningkat, dan ROIC − WACC positif untuk membedakan saham murah sejati dari jebakan.',
    defaultParams: {
      roicWaccSpreadPct: 6.5,
      fcfYieldPct: 7.8,
    },
    relatedTheoryIds: [
      'theory-0001', // Margin of Safety
      'theory-0051', // Piotroski F-Score
      'theory-0031', // Economic Moat & ROIC Spread
      'theory-0061', // Dekomposisi DuPont ROE
      'theory-0421', // Anchoring Bias
    ],
    causalSteps: [
      {
        id: 'vt-ok-s1',
        stepOrder: 1,
        stageTag: 'Diskon Nyata',
        shortLabel: 'Murah + Kas Mulai Positif',
        title: 'Pasar Masih Skeptis meski Neraca Mulai Membaik',
        highlightStartQ: 1,
        highlightEndQ: 3,
        whyItHappens:
          'Investor ramai masih trauma dengan tahun buruk sebelumnya (Anchoring negatif), padahal beban utang sudah turun dan arus kas bebas mulai berbalik positif.',
        fundamentalDriver: 'Piotroski F-Score membaik dari 4 ke 6; FCF Yield menembus +5%.',
        behavioralTrap: 'Terlalu takut masuk karena mengingat berita negatif masa lalu.',
        visualCueOnChart: 'Pada Q1–Q3 harga masih jauh di bawah nilai intrinsik yang mulai menanjak.',
        linkedTheoryId: 'theory-0001',
      },
      {
        id: 'vt-ok-s2',
        stepOrder: 2,
        stageTag: 'Konfirmasi',
        shortLabel: 'ROIC Tembus Di Atas WACC',
        title: 'Bukti Efisiensi Modal & Margin Mulai Terlihat',
        highlightStartQ: 4,
        highlightEndQ: 6,
        whyItHappens:
          'Margin bersih naik tanpa menambah utang, menandakan kekuatan harga dan efisiensi operasional yang nyata.',
        fundamentalDriver: 'Spread ROIC − WACC positif (+6,5%) & ROE naik via margin (DuPont sehat).',
        behavioralTrap: 'Ragu bertahan karena merasa untung +20% sudah "terlalu cepat".',
        visualCueOnChart: 'Pada Q4–Q6 kedua garis mulai naik beriringan dengan stabil.',
        linkedTheoryId: 'theory-0061',
      },
      {
        id: 'vt-ok-s3',
        stepOrder: 3,
        stageTag: 'Re-Rating',
        shortLabel: 'Ekspansi Kelipatan Sehat',
        title: 'Institusi Masuk Mengangkat Valuasi ke Level Wajar',
        highlightStartQ: 7,
        highlightEndQ: 9,
        whyItHappens:
          'Double engine bekerja: laba per saham naik sekaligus pasar bersedia memberi kelipatan P/E lebih wajar (dari 7,5× menuju 12×).',
        fundamentalDriver: 'F-Score mencapai 8/9 dan arus kas bebas mendanai ekspansi mandiri.',
        behavioralTrap: 'Anchoring di harga beli Q1 membuat investor menjual terlalu awal.',
        visualCueOnChart: 'Pada Q7–Q9 harga bergerak mantap menutup celah ke nilai intrinsik.',
        linkedTheoryId: 'theory-0051',
      },
      {
        id: 'vt-ok-s4',
        stepOrder: 4,
        stageTag: 'Hasil Akhir',
        shortLabel: 'Compounding Nilai Nyata',
        title: 'Imbal Hasil Tinggi Lahir dari Penciptaan Nilai Sejati',
        highlightStartQ: 10,
        highlightEndQ: 12,
        whyItHappens:
          'Selama 3 tahun, nilai intrinsik dan harga sama-sama bertumbuh berlipat tanpa mengandalkan hype atau dilusi saham baru.',
        fundamentalDriver: 'Kombinasi Margin of Safety awal + ROIC > WACC berkelanjutan.',
        behavioralTrap: 'Fokus jangka pendek sering membuat investor kehilangan fase compounding terkuat.',
        visualCueOnChart: 'Pada Q10–Q12 kurva keputusan disiplin memuncak kuat melampaui pembanding.',
        linkedTheoryId: 'theory-0031',
      },
    ],
    quarters: [
      { quarterIndex: 1, label: 'Q1', basePrice: 1100, baseIntrinsicValue: 1450, headlineMetricLabel: 'P/E 7,5× · FCF 5,1%', quarterNote: 'Margin of Safety lebar; pasar masih skeptis pasca restrukturisasi.' },
      { quarterIndex: 2, label: 'Q2', basePrice: 1160, baseIntrinsicValue: 1510, headlineMetricLabel: 'P/E 7,7× · F-Score 6/9', quarterNote: 'Utang bersih turun -18% didanai kas internal.' },
      { quarterIndex: 3, label: 'Q3', basePrice: 1250, baseIntrinsicValue: 1580, headlineMetricLabel: 'P/E 8,1× · FCF 6,2%', quarterNote: 'Margin operasi membaik dua kuartal beruntun.' },
      { quarterIndex: 4, label: 'Q4', basePrice: 1380, baseIntrinsicValue: 1660, headlineMetricLabel: 'P/E 8,6× · ROIC > WACC', quarterNote: 'Spread nilai resmi positif; institusi mulai mengakumulasi.' },
      { quarterIndex: 5, label: 'Q5', basePrice: 1500, baseIntrinsicValue: 1750, headlineMetricLabel: 'P/E 9,2× · F-Score 7/9', quarterNote: 'Laba tumbuh +18% tanpa penerbitan saham baru.' },
      { quarterIndex: 6, label: 'Q6', basePrice: 1640, baseIntrinsicValue: 1840, headlineMetricLabel: 'P/E 9,8× · FCF 7,4%', quarterNote: 'Dividen tunai sehat dinaikkan 25%.' },
      { quarterIndex: 7, label: 'Q7', basePrice: 1790, baseIntrinsicValue: 1930, headlineMetricLabel: 'P/E 10,4× · F-Score 8/9', quarterNote: 'Re-rating valuasi berlanjut seiring konsensus revisi naik.' },
      { quarterIndex: 8, label: 'Q8', basePrice: 1910, baseIntrinsicValue: 2020, headlineMetricLabel: 'P/E 11,0× · FCF 7,6%', quarterNote: 'Kesenjangan terhadap nilai intrinsik makin tertutup.' },
      { quarterIndex: 9, label: 'Q9', basePrice: 2040, baseIntrinsicValue: 2110, headlineMetricLabel: 'P/E 11,4× · FCF 7,8%', quarterNote: 'Pertumbuhan kas terus menopang harga baru.' },
      { quarterIndex: 10, label: 'Q10', basePrice: 2140, baseIntrinsicValue: 2200, headlineMetricLabel: 'P/E 11,7× · FCF 7,9%', quarterNote: 'Stabilitas tinggi dengan volatilitas rendah.' },
      { quarterIndex: 11, label: 'Q11', basePrice: 2240, baseIntrinsicValue: 2290, headlineMetricLabel: 'P/E 12,0× · FCF 8,0%', quarterNote: 'Compounding nilai sejati terkonfirmasi.' },
      { quarterIndex: 12, label: 'Q12', basePrice: 2350, baseIntrinsicValue: 2380, headlineMetricLabel: 'P/E 12,2× · +113% 3th', quarterNote: 'Bukti beda Value Nyata vs Value Trap.' },
    ],
    actions: [
      {
        id: 'vt-ok-act-a',
        code: 'A',
        label: 'Playbook Value Nyata: Akumulasi di Q1–Q2 (MoS lebar + F-Score naik) & biarkan compounding hingga Q12',
        timingLabel: 'Beli Diskon & Compounding',
        stance: 'audit_roic',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menangkap ganda keuntungan dari penutupan diskon Margin of Safety dan pertumbuhan nilai intrinsik berkelanjutan.',
        actionPlaybookRule: 'Beli saat valuasi murah terkonfirmasi oleh FCF positif, utang turun, dan ROIC > WACC.',
        linkedTheoryId: 'theory-0001',
        baseQuarterlyReturnsPct: [5.5, 7.8, 10.4, 8.7, 9.3, 9.1, 6.7, 6.8, 4.9, 4.7, 4.9, 4.5],
        baseSlippagePct: 0.25,
        disciplineScore: 98,
      },
      {
        id: 'vt-ok-act-b',
        code: 'B',
        label: 'Masuk Bertahap Usai Konfirmasi ROIC > WACC (Q4): Korbankan sedikit awal demi keyakinan penuh',
        timingLabel: 'Konfirmasi Q4',
        stance: 'stagger_verify',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Meski membeli sedikit lebih tinggi dibanding Q1, risiko salah diagnosis jauh lebih kecil dan masih memanen reli besar Q4–Q12.',
        actionPlaybookRule: 'Menunggu konfirmasi kuartal ROIC > WACC tetap sangat menguntungkan pada turnaround sejati.',
        linkedTheoryId: 'theory-0051',
        baseQuarterlyReturnsPct: [0.8, 0.9, 1.0, 8.7, 9.3, 9.1, 6.7, 6.8, 4.9, 4.7, 4.9, 4.5],
        baseSlippagePct: 0.25,
        disciplineScore: 90,
      },
      {
        id: 'vt-ok-act-c',
        code: 'C',
        label: 'Jual Cepat di Q3 (+14%): Terburu-buru ambil untung karena masih trauma berita lama',
        timingLabel: 'Jual Prematur Q3',
        stance: 'passive_hold',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Melepas pemenang terlalu dini ketika ROIC baru saja mulai berakselerasi menghilangkan mayoritas kenaikan Q4–Q12.',
        actionPlaybookRule: 'Selama nilai intrinsik terus tumbuh dan fundamental membaik, jangan terburu-buru menjual habis.',
        linkedTheoryId: 'theory-0421',
        baseQuarterlyReturnsPct: [5.5, 7.8, 1.2, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
        baseSlippagePct: 0.3,
        disciplineScore: 52,
      },
      {
        id: 'vt-ok-act-d',
        code: 'D',
        label: 'Abai & Baru Ikut di Q10 (FOMO): Menolak analisis neraca awal, lalu masuk terlambat saat valuasi wajar',
        timingLabel: 'Terlambat FOMO',
        stance: 'chase_illusion',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menolak riset saat sepi membuat Anda kehilangan Margin of Safety dan baru membeli ketika seluruh re-rating hampir usai.',
        actionPlaybookRule: 'Riset fundamental paling bernilai dilakukan sebelum pasar ramai mengonfirmasinya.',
        linkedTheoryId: 'theory-0031',
        baseQuarterlyReturnsPct: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 4.2, 3.8, 2.5],
        baseSlippagePct: 0.55,
        disciplineScore: 28,
      },
    ],
  },
];

export function getValueTrapCaseById(id: string): ValueTrapCase {
  return VALUE_TRAP_CASES.find((c) => c.id === id) ?? VALUE_TRAP_CASES[0];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeValueTrapSimulation(
  caseItem: ValueTrapCase,
  selectedActionId: string | null,
  params: ValueTrapSandboxParams
): ValueTrapSimulationOutput {
  const spreadDiff = params.roicWaccSpreadPct - caseItem.defaultParams.roicWaccSpreadPct;
  const fcfDiff = params.fcfYieldPct - caseItem.defaultParams.fcfYieldPct;

  const annualValueCreationPct = round1(
    params.roicWaccSpreadPct * 0.85 + params.fcfYieldPct * 0.65
  );

  const verdict: ValueTrapVerdict =
    params.roicWaccSpreadPct >= 2 && params.fcfYieldPct >= 3
      ? 'pencipta_nilai'
      : params.roicWaccSpreadPct <= -1 || params.fcfYieldPct <= 0
        ? 'penghancur_nilai'
        : 'netral_rentan';

  const simulatedQuarters: SimulatedValueTrapQuarter[] = caseItem.quarters.map((q) => {
    const progress = (q.quarterIndex - 1) / 11; // 0..1
    const intrinsicShift = 1 + ((spreadDiff * 0.032 + fcfDiff * 0.025) * progress);
    const priceShift = 1 + ((spreadDiff * 0.026 + fcfDiff * 0.02) * progress);
    const intrinsicValue = Math.max(100, Math.round(q.baseIntrinsicValue * intrinsicShift));
    const price = Math.max(100, Math.round(q.basePrice * priceShift));
    const marginOfSafetyPct = round1(((intrinsicValue - price) / intrinsicValue) * 100);
    return {
      ...q,
      price,
      intrinsicValue,
      marginOfSafetyPct,
    };
  });

  const evaluations: SimulatedValueTrapActionEval[] = caseItem.actions.map((act) => {
    let equity = 100;
    let peakEquity = 100;
    let maxDd = 0;

    const equityCurvePct = act.baseQuarterlyReturnsPct.map((baseRet, idx) => {
      let adjRet = baseRet;
      if (act.stance === 'audit_roic' || act.stance === 'stagger_verify') {
        if (caseItem.id === 'vt-turnaround-sehat') {
          adjRet = baseRet + spreadDiff * 0.4 + fcfDiff * 0.25;
        } else {
          // Disciplined reallocation captures stable quality spread; better if user simulates healthy parameters
          adjRet = baseRet + Math.max(0, spreadDiff * 0.12);
        }
      } else {
        // Passive hold / chasing illusion directly absorbs fundamental shift of the underlying stock
        adjRet = baseRet + spreadDiff * 0.65 + fcfDiff * 0.45;
      }

      if (idx === 0) adjRet -= act.baseSlippagePct;

      equity *= 1 + adjRet / 100;
      if (equity > peakEquity) peakEquity = equity;
      const dd = ((peakEquity - equity) / peakEquity) * 100;
      if (dd > maxDd) maxDd = dd;

      return {
        label: caseItem.quarters[idx]?.label ?? `Q${idx + 1}`,
        cumReturnPct: round1(equity - 100),
      };
    });

    const netReturnPct = equityCurvePct[equityCurvePct.length - 1]?.cumReturnPct ?? 0;

    let effectiveOutcome: ValueTrapActionOutcome = act.outcome;
    if (
      caseItem.id !== 'vt-turnaround-sehat' &&
      verdict === 'pencipta_nilai' &&
      act.stance === 'passive_hold' &&
      netReturnPct > 15
    ) {
      effectiveOutcome = 'prudent';
    }

    return {
      action: act,
      equityCurvePct,
      netReturnPct,
      maxDrawdownPct: round1(maxDd),
      opportunityCostPct: 0, // filled below
      effectiveOutcome,
    };
  });

  const optimalEvaluation =
    evaluations.find((e) => e.action.outcome === 'optimal') ?? evaluations[0];
  const trapEvaluation =
    evaluations.find((e) => e.action.outcome === 'trap') ??
    evaluations[evaluations.length - 1];

  for (const ev of evaluations) {
    ev.opportunityCostPct = round1(Math.max(0, optimalEvaluation.netReturnPct - ev.netReturnPct));
  }

  const selectedEvaluation =
    evaluations.find((e) => e.action.id === selectedActionId) ?? optimalEvaluation;

  return {
    simulatedQuarters,
    verdict,
    annualValueCreationPct,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgePct: round1(optimalEvaluation.netReturnPct - trapEvaluation.netReturnPct),
  };
}

export function createDefaultValueTrapLabState(): ValueTrapLabLocalState {
  const now = new Date().toISOString();
  const cases: Record<string, ValueTrapCaseProgress> = {};
  for (const c of VALUE_TRAP_CASES) {
    cases[c.id] = {
      caseId: c.id,
      activeCausalStepOrder: 1,
      visitedCausalStepOrders: [1],
      selectedActionId: null,
      params: { ...c.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeCaseId: VALUE_TRAP_CASES[0].id,
    cases,
    updatedAtIso: now,
  };
}

export function loadValueTrapLabState(): ValueTrapLabLocalState {
  const fallback = createDefaultValueTrapLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(VALUE_TRAP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ValueTrapLabLocalState>;
    const merged: Record<string, ValueTrapCaseProgress> = { ...fallback.cases };
    if (parsed.cases && typeof parsed.cases === 'object') {
      for (const c of VALUE_TRAP_CASES) {
        const entry = parsed.cases[c.id];
        if (entry && typeof entry === 'object') {
          const validOrder =
            entry.activeCausalStepOrder === 1 ||
            entry.activeCausalStepOrder === 2 ||
            entry.activeCausalStepOrder === 3 ||
            entry.activeCausalStepOrder === 4
              ? entry.activeCausalStepOrder
              : 1;
          const validVisited: Array<1 | 2 | 3 | 4> = Array.isArray(entry.visitedCausalStepOrders)
            ? entry.visitedCausalStepOrders.filter(
                (v): v is 1 | 2 | 3 | 4 => v === 1 || v === 2 || v === 3 || v === 4
              )
            : [1];
          merged[c.id] = {
            caseId: c.id,
            activeCausalStepOrder: validOrder,
            visitedCausalStepOrders: validVisited.length > 0 ? validVisited : [1],
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              c.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            params: {
              roicWaccSpreadPct:
                typeof entry.params?.roicWaccSpreadPct === 'number'
                  ? clamp(entry.params.roicWaccSpreadPct, -10, 12)
                  : c.defaultParams.roicWaccSpreadPct,
              fcfYieldPct:
                typeof entry.params?.fcfYieldPct === 'number'
                  ? clamp(entry.params.fcfYieldPct, -6, 12)
                  : c.defaultParams.fcfYieldPct,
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
      typeof parsed.activeCaseId === 'string' && merged[parsed.activeCaseId]
        ? parsed.activeCaseId
        : fallback.activeCaseId;
    return {
      activeCaseId: activeId,
      cases: merged,
      updatedAtIso: typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveValueTrapLabState(state: ValueTrapLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(VALUE_TRAP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota safely
  }
}

export function setValueTrapCausalStep(
  state: ValueTrapLabLocalState,
  caseId: string,
  stepOrder: 1 | 2 | 3 | 4
): ValueTrapLabLocalState {
  const c = getValueTrapCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultValueTrapLabState().cases[c.id];
  const visited = existing.visitedCausalStepOrders.includes(stepOrder)
    ? existing.visitedCausalStepOrders
    : [...existing.visitedCausalStepOrders, stepOrder].sort();
  const now = new Date().toISOString();
  const next: ValueTrapLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        activeCausalStepOrder: stepOrder,
        visitedCausalStepOrders: visited,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveValueTrapLabState(next);
  return next;
}

export function recordValueTrapActionChoice(
  state: ValueTrapLabLocalState,
  caseId: string,
  actionId: string
): ValueTrapLabLocalState {
  const c = getValueTrapCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultValueTrapLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: ValueTrapLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        selectedActionId: actionId,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveValueTrapLabState(next);
  return next;
}

export function updateValueTrapParams(
  state: ValueTrapLabLocalState,
  caseId: string,
  patch: Partial<ValueTrapSandboxParams>
): ValueTrapLabLocalState {
  const c = getValueTrapCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultValueTrapLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: ValueTrapLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        params: {
          roicWaccSpreadPct: clamp(
            patch.roicWaccSpreadPct ?? existing.params.roicWaccSpreadPct,
            -10,
            12
          ),
          fcfYieldPct: clamp(patch.fcfYieldPct ?? existing.params.fcfYieldPct, -6, 12),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveValueTrapLabState(next);
  return next;
}

export function updateValueTrapReflection(
  state: ValueTrapLabLocalState,
  caseId: string,
  note: string
): ValueTrapLabLocalState {
  const c = getValueTrapCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultValueTrapLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: ValueTrapLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        reflectionNote: note.slice(0, MAX_REFLECTION_CHARS),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveValueTrapLabState(next);
  return next;
}

export function resetValueTrapCase(
  state: ValueTrapLabLocalState,
  caseId: string
): ValueTrapLabLocalState {
  const c = getValueTrapCaseById(caseId);
  const now = new Date().toISOString();
  const next: ValueTrapLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        caseId: c.id,
        activeCausalStepOrder: 1,
        visitedCausalStepOrders: [1],
        selectedActionId: null,
        params: { ...c.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveValueTrapLabState(next);
  return next;
}
