export type EarningsTimelineStage = 'pra_rilis' | 'hari_rilis' | 'pasca_rilis';
export type EarningsActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';

export interface EarningsSandboxParams {
  preRunupExpectationPct: number; // -10 to +30 (%)
  cashQualityCfoPct: number; // 20 to 140 (%) CFO / Net Income
}

export interface EarningsSessionPoint {
  sessionIndex: number; // 1..16 (6 is H0 release day)
  label: string; // "H-5" .. "H0" .. "H+10"
  stage: EarningsTimelineStage;
  basePrice: number;
  baseFairValue: number;
  instFlow: number; // -100..+100
  retailFlow: number; // -100..+100
  headlineNote: string;
}

export interface EarningsActionChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  timingLabel: string;
  stance: 'audit_drift' | 'wait_confirm' | 'pre_hype' | 'headline_chase';
  outcome: EarningsActionOutcome;
  whyOutcomeOccurs: string;
  actionPlaybookRule: string;
  linkedTheoryId: string;
  entrySessionIndex: number; // 4 (pre), 6 (H0), 7 (H+1), 8 (H+2)
  hypeSlippageBasePct: number;
  disciplineScore: number;
}

export interface EarningsAnomalyCase {
  id: string;
  title: string;
  shortTitle: string;
  anomalyTag: string;
  sectorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  accentHex: string;
  consensusEpsGrowthPct: number;
  officialEpsGrowthPct: number;
  whisperSpreadOverConsensusPct: number;
  defaultParams: EarningsSandboxParams;
  whySummary: string;
  actionSummary: string;
  stageDiagnostics: Record<
    EarningsTimelineStage,
    {
      title: string;
      whyItHappens: string;
      whatActionToTake: string;
      linkedTheoryId: string;
    }
  >;
  relatedTheoryIds: string[];
  sessions: EarningsSessionPoint[];
  actions: EarningsActionChoice[];
}

export interface SimulatedEarningsSession extends EarningsSessionPoint {
  price: number;
  fairValue: number;
  valuationSpreadPct: number;
  instCumFlow: number;
  retailCumFlow: number;
}

export interface SimulatedActionEvaluation {
  action: EarningsActionChoice;
  forwardCurvePct: Array<{ label: string; returnPct: number }>;
  netReturnPct: number;
  slippagePct: number;
  maxDrawdownPct: number;
  effectiveOutcome: EarningsActionOutcome;
}

export interface EarningsSimulationOutput {
  simulatedSessions: SimulatedEarningsSession[];
  dynamicWhisperPct: number;
  consensusSurprisePct: number;
  whisperSurprisePct: number;
  cashQualityVerdict: 'kuat' | 'memadai' | 'rapuh_akrual';
  evaluations: SimulatedActionEvaluation[];
  selectedEvaluation: SimulatedActionEvaluation;
  optimalEvaluation: SimulatedActionEvaluation;
  trapEvaluation: SimulatedActionEvaluation;
  disciplineEdgePct: number;
}

export interface EarningsCaseProgress {
  caseId: string;
  playheadIndex: number; // 1..16
  selectedActionId: string | null;
  params: EarningsSandboxParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface EarningsAnomalyLabLocalState {
  activeCaseId: string;
  cases: Record<string, EarningsCaseProgress>;
  updatedAtIso: string;
}

export const EARNINGS_ANOMALY_STORAGE_KEY = 'wealthrio.theory-hub.earnings-anomaly-lab.v1';
const MAX_REFLECTION_CHARS = 400;

export const EARNINGS_ANOMALY_CASES: EarningsAnomalyCase[] = [
  {
    id: 'earnings-sell-on-good-news',
    title: 'Sell on Good News (Laba Naik +22%, Saham Malah Turun)',
    shortTitle: 'Sell on Good News',
    anomalyTag: 'Whisper Priced-In · Distribusi H0',
    sectorContext: 'Emiten Perbankan / Konsumer Besar',
    difficulty: 'PEMULA',
    accentHex: '#d97706',
    consensusEpsGrowthPct: 18,
    officialEpsGrowthPct: 22,
    whisperSpreadOverConsensusPct: 10,
    defaultParams: {
      preRunupExpectationPct: 18,
      cashQualityCfoPct: 98,
    },
    whySummary:
      'Harga sudah naik +18% sebelum hari rilis karena pasar mengharapkan whisper +28%; realisasi +22% mengalahkan konsensus tapi gagal melampaui ekspektasi tersirat.',
    actionSummary:
      'Hindari beli mengejar headline hijau di H0 setelah reli pra-rilis tinggi; realisasikan sebagian posisi lama di H0 dan tunggu debu mereda di H+3..H+5.',
    stageDiagnostics: {
      pra_rilis: {
        title: 'Pra-Rilis (H-5 s.d. H-1): Optimisme Sudah Masuk ke Harga',
        whyItHappens:
          'Rumor kinerja cemerlang membuat harga merangkak naik jauh sebelum laporan resmi terbit. Pembeli institusi sudah mengunci posisi di awal, sementara media menaikkan ekspektasi whisper.',
        whatActionToTake:
          'Jangan membeli penuh menjelang pengumuman jika harga sudah naik belasan persen dari basis wajar.',
        linkedTheoryId: 'theory-0131',
      },
      hari_rilis: {
        title: 'Hari Rilis (H0): Jebakan Selisih Whisper vs Headline',
        whyItHappens:
          'Ritel melihat headline "Laba +22% lampaui konsensus +18%" lalu antre beli FOMO, tetapi institusi menjual ke lonjakan likuiditas tersebut karena whisper (+28%) tak tercapai.',
        whatActionToTake:
          'Jangan HAKA pada pembukaan H0; jika punya posisi lama, gunakan lonjakan pembukaan untuk trim bertahap.',
        linkedTheoryId: 'theory-0461',
      },
      pasca_rilis: {
        title: 'Pasca-Rilis (H+1 s.d. H+10): Pencernaan & Normalisasi Harga',
        whyItHappens:
          'Pembeli FOMO H0 yang langsung minus terjebak menjual rugi sehingga harga melemah menuju nilai repricing fundamental yang lebih realistis.',
        whatActionToTake:
          'Tunggu minimal 3–5 sesi pasca-rilis hingga volume jual mereda dan harga dekat nilai wajar baru.',
        linkedTheoryId: 'theory-0481',
      },
    },
    relatedTheoryIds: [
      'theory-0131', // Efficient Market Hypothesis
      'theory-0461', // Herding & Information Cascades
      'theory-0481', // Confirmation Bias
      'theory-3021', // Dekomposisi Kualitas Laba
      'theory-2261', // PEAD
    ],
    sessions: [
      { sessionIndex: 1, label: 'H-5', stage: 'pra_rilis', basePrice: 3400, baseFairValue: 3500, instFlow: 45, retailFlow: 15, headlineNote: 'Rumor awal pertumbuhan laba kuartalan mulai beredar di pasar.' },
      { sessionIndex: 2, label: 'H-4', stage: 'pra_rilis', basePrice: 3510, baseFairValue: 3520, instFlow: 55, retailFlow: 25, headlineNote: 'Harga menanjak +3,2%; analis menaikkan nada komentar pra-rilis.' },
      { sessionIndex: 3, label: 'H-3', stage: 'pra_rilis', basePrice: 3650, baseFairValue: 3540, instFlow: 40, retailFlow: 48, headlineNote: 'Minat beli ritel meningkat tajam mengejar reli menjelang laporan.' },
      { sessionIndex: 4, label: 'H-2', stage: 'pra_rilis', basePrice: 3820, baseFairValue: 3550, instFlow: 18, retailFlow: 72, headlineNote: 'Target whisper +28% ramai dibahas; valuasi mulai melampaui nilai wajar.' },
      { sessionIndex: 5, label: 'H-1', stage: 'pra_rilis', basePrice: 4010, baseFairValue: 3560, instFlow: -12, retailFlow: 86, headlineNote: 'Harga +18% dalam 4 hari; sebagian institusi mulai kurangi eksposur diam-diam.' },
      { sessionIndex: 6, label: 'H0', stage: 'hari_rilis', basePrice: 4090, baseFairValue: 3640, instFlow: -78, retailFlow: 94, headlineNote: 'RILIS: Laba +22% (kalahkan konsensus +18%, tapi di bawah whisper +28%) — FOMO pagi langsung disambut distribusi.' },
      { sessionIndex: 7, label: 'H+1', stage: 'pasca_rilis', basePrice: 3880, baseFairValue: 3650, instFlow: -65, retailFlow: 35, headlineNote: 'Saham berbalik turun -5,1%; pembeli pembukaan H0 bingung mengapa laba naik tapi harga jatuh.' },
      { sessionIndex: 8, label: 'H+2', stage: 'pasca_rilis', basePrice: 3740, baseFairValue: 3660, instFlow: -45, retailFlow: -28, headlineNote: 'Aksi jual lanjutan karena posisi jangka pendek kecewa tidak langsung reli.' },
      { sessionIndex: 9, label: 'H+3', stage: 'pasca_rilis', basePrice: 3660, baseFairValue: 3670, instFlow: -15, retailFlow: -48, headlineNote: 'Harga menyentuh nilai repricing wajar Rp3.670; tekanan jual mulai berkurang.' },
      { sessionIndex: 10, label: 'H+4', stage: 'pasca_rilis', basePrice: 3620, baseFairValue: 3680, instFlow: 12, retailFlow: -35, headlineNote: 'Likuiditas kembali tenang pasca pembubaran posisi pra-rilis.' },
      { sessionIndex: 11, label: 'H+5', stage: 'pasca_rilis', basePrice: 3650, baseFairValue: 3690, instFlow: 24, retailFlow: -15, headlineNote: 'Investor disiplin mulai melihat valuasi sehat kembali.' },
      { sessionIndex: 12, label: 'H+6', stage: 'pasca_rilis', basePrice: 3690, baseFairValue: 3700, instFlow: 28, retailFlow: 5, headlineNote: 'Konsolidasi datar sejajar fundamental.' },
      { sessionIndex: 13, label: 'H+7', stage: 'pasca_rilis', basePrice: 3720, baseFairValue: 3710, instFlow: 30, retailFlow: 10, headlineNote: 'Struktur kepemilikan kembali seimbang.' },
      { sessionIndex: 14, label: 'H+8', stage: 'pasca_rilis', basePrice: 3740, baseFairValue: 3720, instFlow: 26, retailFlow: 14, headlineNote: 'Pertumbuhan stabil sesuai laba aktual +22%.' },
      { sessionIndex: 15, label: 'H+9', stage: 'pasca_rilis', basePrice: 3760, baseFairValue: 3730, instFlow: 30, retailFlow: 18, headlineNote: 'Tidak ada gejolak berlebih.' },
      { sessionIndex: 16, label: 'H+10', stage: 'pasca_rilis', basePrice: 3790, baseFairValue: 3750, instFlow: 32, retailFlow: 20, headlineNote: 'Pelajaran: beli saat tenang, bukan mengejar puncak ekspektasi H0.' },
    ],
    actions: [
      {
        id: 'son-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Tidak kejar H0; trim di euforia H0 lalu tunggu normalisasi H+4',
        timingLabel: 'H0 Trim / H+4 Re-entry',
        stance: 'audit_drift',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menyadari run-up +18% dan whisper tinggi menghindarkan Anda menjadi exit liquidity bagi institusi sekaligus membeli kembali di harga wajar Rp3.620.',
        actionPlaybookRule: 'Bila saham naik >12% sebelum rilis, wajib waspadai Sell on News saat pengumuman.',
        linkedTheoryId: 'theory-0131',
        entrySessionIndex: 10, // H+4
        hypeSlippageBasePct: 0.15,
        disciplineScore: 95,
      },
      {
        id: 'son-act-confirm',
        code: 'B',
        label: 'Tahan Kas & Sabar: Tunggu 3 sesi pasca-rilis (H+3) baru ambil posisi di area wajar',
        timingLabel: 'H+3 Konfirmasi',
        stance: 'wait_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Menunggu debu distribusi mereda 3 hari menjaga harga beli tetap dekat nilai wajar Rp3.660 tanpa terkena pullback awal.',
        actionPlaybookRule: 'Aturan jeda 3 hari pasca-rilis mencegah beli impulsif pada gap pembukaan.',
        linkedTheoryId: 'theory-0481',
        entrySessionIndex: 9, // H+3
        hypeSlippageBasePct: 0.2,
        disciplineScore: 86,
      },
      {
        id: 'son-act-pre',
        code: 'C',
        label: 'Masuk Telat Sebelum Rilis (H-1): Beli saat harga sudah naik +18% berharap whisper tembus',
        timingLabel: 'H-1 Pra-Rilis',
        stance: 'pre_hype',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Masuk ketika seluruh optimisme hampir tercermin membuat ruang upside tipis dan langsung terseret koreksi H+1..H+4.',
        actionPlaybookRule: 'Hindari membuka posisi baru tepat H-1 sesudah reli parabolik.',
        linkedTheoryId: 'theory-0461',
        entrySessionIndex: 5, // H-1
        hypeSlippageBasePct: 0.45,
        disciplineScore: 42,
      },
      {
        id: 'son-act-chase',
        code: 'D',
        label: 'Hajar Kanan Headline (H0): Beli penuh saat melihat berita laba +22% di pagi H0',
        timingLabel: 'H0 Pembukaan',
        stance: 'headline_chase',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Membeli di Rp4.090 tepat ketika institusi melepas posisi ke ritel menanggung slippage puncak dan rugi langsung -11,5% dalam 4 hari.',
        actionPlaybookRule: 'Headline berita +22% bukan sinyal beli otomatis bila harga sudah melesat mendahului.',
        linkedTheoryId: 'theory-0461',
        entrySessionIndex: 6, // H0
        hypeSlippageBasePct: 0.85,
        disciplineScore: 14,
      },
    ],
  },
  {
    id: 'earnings-pead-real-beat',
    title: 'Post-Earnings Announcement Drift (PEAD: Kejutan Laba + Kas Kuat)',
    shortTitle: 'PEAD (Drift Lanjutan)',
    anomalyTag: 'Anchoring Analis · Drift Naik Bertahap',
    sectorContext: 'Emiten Manufaktur / Infrastruktur Ekspansi',
    difficulty: 'MENENGAH',
    accentHex: '#059669',
    consensusEpsGrowthPct: 12,
    officialEpsGrowthPct: 34,
    whisperSpreadOverConsensusPct: 2,
    defaultParams: {
      preRunupExpectationPct: 2,
      cashQualityCfoPct: 122,
    },
    whySummary:
      'Laba melonjak +34% (jauh di atas konsensus +12%) didukung kas riil CFO/NI 122% saat harga belum reli. Analis & investor lambat memperbarui keyakinan sehingga harga terus merangkak naik.',
    actionSummary:
      'Jangan ragu ikut aliran PEAD setelah mengaudit rasio kas CFO/NI > 100%; masuk bertahap pada H+1 setelah konfirmasi volume dan ikuti drift hingga target repricing.',
    stageDiagnostics: {
      pra_rilis: {
        title: 'Pra-Rilis (H-5 s.d. H-1): Pasar Sepi & Belum Priced-In',
        whyItHappens:
          'Harga bergerak mendatar di Rp2.100–Rp2.140 karena konsensus mengira pertumbuhan hanya moderat +12%. Tidak ada hype berlebihan.',
        whatActionToTake:
          'Catat angka konsensus dan siapkan checklist audit arus kas sebelum angka resmi terbit.',
        linkedTheoryId: 'theory-2261',
      },
      hari_rilis: {
        title: 'Hari Rilis (H0): Kejutan Nyata & Validasi Kas CFO/NI 122%',
        whyItHappens:
          'Laba naik +34% bukan manipulasi akuntansi karena arus kas operasional lebih besar dari laba bersih. Sebagian investor awalnya meragukan ("mungkin hanya kebetulan").',
        whatActionToTake:
          'Verifikasi kualitas kas (CFO/NI) dan masuk awal secara disiplin saat konfirmasi penutupan H0/H+1.',
        linkedTheoryId: 'theory-3021',
      },
      pasca_rilis: {
        title: 'Pasca-Rilis (H+1 s.d. H+10): Drift Naik Seiring Revisi Analis',
        whyItHappens:
          'Karena Anchoring Bias membuat konsensus terlambat menyesuaikan proyeksi, dana institusi masuk bertahap sepanjang dua minggu menciptakan anomali PEAD.',
        whatActionToTake:
          'Biarkan pemenang terus berlari selama tren higher-low dan arus institusi tetap positif; jangan buru-buru jual cepat (+3%).',
        linkedTheoryId: 'theory-2261',
      },
    },
    relatedTheoryIds: [
      'theory-2261', // Post-Earnings Announcement Drift (PEAD)
      'theory-3021', // Dekomposisi Kualitas Laba (CFO/NI)
      'theory-0421', // Anchoring Bias
      'theory-0051', // Piotroski F-Score
      'theory-0411', // Disposition Effect
    ],
    sessions: [
      { sessionIndex: 1, label: 'H-5', stage: 'pra_rilis', basePrice: 2100, baseFairValue: 2140, instFlow: 10, retailFlow: -5, headlineNote: 'Perdagangan tenang; konsensus mematok pertumbuhan moderat +12%.' },
      { sessionIndex: 2, label: 'H-4', stage: 'pra_rilis', basePrice: 2110, baseFairValue: 2140, instFlow: 12, retailFlow: -4, headlineNote: 'Tidak ada lonjakan rumor maupun euforia media.' },
      { sessionIndex: 3, label: 'H-3', stage: 'pra_rilis', basePrice: 2120, baseFairValue: 2150, instFlow: 14, retailFlow: 0, headlineNote: 'Harga tetap datar di Rp2.120.' },
      { sessionIndex: 4, label: 'H-2', stage: 'pra_rilis', basePrice: 2130, baseFairValue: 2150, instFlow: 16, retailFlow: 5, headlineNote: 'Volatilitas rendah menjelang laporan kuartalan.' },
      { sessionIndex: 5, label: 'H-1', stage: 'pra_rilis', basePrice: 2140, baseFairValue: 2160, instFlow: 20, retailFlow: 8, headlineNote: 'Belum ada run-up berarti (+1,9% dalam 4 sesi).' },
      { sessionIndex: 6, label: 'H0', stage: 'hari_rilis', basePrice: 2290, baseFairValue: 2620, instFlow: 76, retailFlow: 24, headlineNote: 'RILIS: Laba melompat +34% vs konsensus +12% dengan kas operasional CFO/NI 122% — repricing fundamental baru dimulai!' },
      { sessionIndex: 7, label: 'H+1', stage: 'pasca_rilis', basePrice: 2360, baseFairValue: 2630, instFlow: 82, retailFlow: 32, headlineNote: 'Institusi mulai masuk kuat di hari pertama setelah membedah catatan arus kas.' },
      { sessionIndex: 8, label: 'H+2', stage: 'pasca_rilis', basePrice: 2420, baseFairValue: 2640, instFlow: 78, retailFlow: 38, headlineNote: 'Analis sekuritas pertama merevisi naik target harga tahunan.' },
      { sessionIndex: 9, label: 'H+3', stage: 'pasca_rilis', basePrice: 2470, baseFairValue: 2650, instFlow: 72, retailFlow: 42, headlineNote: 'Sebagian ritel yang anchor di Rp2.100 justru menjual terlalu cepat (Disposition).' },
      { sessionIndex: 10, label: 'H+4', stage: 'pasca_rilis', basePrice: 2510, baseFairValue: 2660, instFlow: 68, retailFlow: 46, headlineNote: 'Drift naik berlanjut tenang dengan koreksi intraday dangkal.' },
      { sessionIndex: 11, label: 'H+5', stage: 'pasca_rilis', basePrice: 2560, baseFairValue: 2670, instFlow: 64, retailFlow: 50, headlineNote: 'Konsensus pasar secara bertahap menggeser proyeksi kuartal berikutnya.' },
      { sessionIndex: 12, label: 'H+6', stage: 'pasca_rilis', basePrice: 2610, baseFairValue: 2680, instFlow: 58, retailFlow: 54, headlineNote: 'Harga mendekati nilai wajar baru Rp2.680.' },
      { sessionIndex: 13, label: 'H+7', stage: 'pasca_rilis', basePrice: 2650, baseFairValue: 2690, instFlow: 52, retailFlow: 58, headlineNote: 'PEAD mengonfirmasi keterlambatan efisiensi informasi jangka pendek.' },
      { sessionIndex: 14, label: 'H+8', stage: 'pasca_rilis', basePrice: 2680, baseFairValue: 2700, instFlow: 46, retailFlow: 60, headlineNote: 'Harga mulai berkonvergensi penuh.' },
      { sessionIndex: 15, label: 'H+9', stage: 'pasca_rilis', basePrice: 2710, baseFairValue: 2710, instFlow: 40, retailFlow: 58, headlineNote: 'Stabil di level repricing fundamental baru.' },
      { sessionIndex: 16, label: 'H+10', stage: 'pasca_rilis', basePrice: 2740, baseFairValue: 2720, instFlow: 35, retailFlow: 56, headlineNote: 'Total drift pasca-H0 mencapai +19,6% bagi yang disiplin mengikuti data kas.' },
    ],
    actions: [
      {
        id: 'pead-act-playbook',
        code: 'A',
        label: 'Playbook PEAD: Audit CFO/NI > 100% di H0 lalu masuk & tahan drift hingga repricing wajar',
        timingLabel: 'H0 Penutupan / Ikuti Drift',
        stance: 'audit_drift',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Kombinasi kejutan laba +22% di atas konsensus, minimnya run-up awal, dan kas riil 122% memicu arus masuk institusi berkelanjutan.',
        actionPlaybookRule: 'Jika kejutan laba besar ditopang kas CFO/NI > 100% dan pra-rilis tenang, ikuti PEAD.',
        linkedTheoryId: 'theory-2261',
        entrySessionIndex: 6, // H0
        hypeSlippageBasePct: 0.2,
        disciplineScore: 96,
      },
      {
        id: 'pead-act-confirm',
        code: 'B',
        label: 'Masuk di H+1 Setelah Revisi Analis Pertama: Tunggu stabilisasi pagi H+1 sebelum membeli',
        timingLabel: 'H+1 Konfirmasi',
        stance: 'wait_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Masih menangkap mayoritas gelombang drift (+16%) dengan keyakinan lebih tinggi setelah validasi volume hari kedua.',
        actionPlaybookRule: 'Masuk di H+1 tetap efektif selama celah terhadap nilai wajar repricing masih lebar.',
        linkedTheoryId: 'theory-3021',
        entrySessionIndex: 7, // H+1
        hypeSlippageBasePct: 0.25,
        disciplineScore: 88,
      },
      {
        id: 'pead-act-hesitate',
        code: 'C',
        label: 'Terjebak Anchoring (Telat Masuk H+6): Ragu beli karena merasa harga sudah naik dari Rp2.100',
        timingLabel: 'H+6 Terlambat',
        stance: 'pre_hype',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Terpaku pada harga lama Rp2.100 membuat Anda melewatkan sebagian besar drift dan baru masuk ketika repricing hampir selesai.',
        actionPlaybookRule: 'Evaluasi jarak ke nilai wajar baru (Rp2.650), bukan hanya kenaikan dari harga lama.',
        linkedTheoryId: 'theory-0421',
        entrySessionIndex: 12, // H+6
        hypeSlippageBasePct: 0.3,
        disciplineScore: 48,
      },
      {
        id: 'pead-act-trap',
        code: 'D',
        label: 'Jual Cepat Disposition di H0 (+6%): Langsung lepas seluruh posisi lama demi cuan kilat',
        timingLabel: 'H0 Jual Prematur',
        stance: 'headline_chase',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menjual habis tepat di awal repricing struktural meninggalkan hampir +20% potensi lanjutan yang dipanen institusi.',
        actionPlaybookRule: 'Jangan terburu-buru take-profit 100% ketika terjadi kejutan laba berkualitas kas tinggi.',
        linkedTheoryId: 'theory-0411',
        entrySessionIndex: 6,
        hypeSlippageBasePct: 0.4,
        disciplineScore: 22,
      },
    ],
  },
  {
    id: 'earnings-accrual-trap-sloan',
    title: 'Jebakan Laba Akuntansi (Accrual Trap: EPS +28%, Kas CFO/NI 32%)',
    shortTitle: 'Accrual Trap (Sloan)',
    anomalyTag: 'Laba Semu Piutang · Pembalikan Tajam',
    sectorContext: 'Emiten Konstruksi / Ekspansi Kredit Agresif',
    difficulty: 'LANJUTAN',
    accentHex: '#dc2626',
    consensusEpsGrowthPct: 10,
    officialEpsGrowthPct: 28,
    whisperSpreadOverConsensusPct: 2,
    defaultParams: {
      preRunupExpectationPct: 12,
      cashQualityCfoPct: 32,
    },
    whySummary:
      'Laba akuntansi tampak melonjak +28% akibat pengakuan piutang penjualan, padahal kas riil (CFO/NI) hanya 32%. Pasar awalnya terkecoh headline lalu berbalik turun usai bedah laporan.',
    actionSummary:
      'Selalu periksa Arus Kas Operasi dibanding Laba Bersih (CFO/NI) di hari rilis; tolak beli bila CFO/NI < 60% dan pangkas posisi sebelum koreksi akrual menyusul.',
    stageDiagnostics: {
      pra_rilis: {
        title: 'Pra-Rilis (H-5 s.d. H-1): Optimisme Kontrak Baru Mengangkat Harga',
        whyItHappens:
          'Pasar antusias oleh berita nilai kontrak baru sehingga saham menguat +12% sebelum laporan kas diaudit.',
        whatActionToTake:
          'Tandai metrik piutang & arus kas operasi sebagai syarat wajib validasi pada hari rilis.',
        linkedTheoryId: 'theory-0091',
      },
      hari_rilis: {
        title: 'Hari Rilis (H0): Headline Hijau (+28%) Menyembunyikan Kas Kering',
        whyItHappens:
          'Ritel bereaksi cepat hanya pada pertumbuhan EPS +28%, padahal kenaikan ditopang akrual (piutang membengkak, arus kas operasional jauh di bawah laba).',
        whatActionToTake:
          'Buka laporan arus kas sebelum menekan tombol beli; hindari FOMO H0 bila CFO/NI < 60%.',
        linkedTheoryId: 'theory-2171',
      },
      pasca_rilis: {
        title: 'Pasca-Rilis (H+1 s.d. H+10): Institusi Mengoreksi Nilai Wajar Turun',
        whyItHappens:
          'Begitu analis fundamental dan manajer risiko menyoroti lonjakan akrual dan utang modal kerja, dana besar melepas posisi dan mendorong harga turun tajam.',
        whatActionToTake:
          'Jauhi jebakan "diskon murah" sampai kualitas konversi kas kembali pulih di atas 85%.',
        linkedTheoryId: 'theory-3021',
      },
    },
    relatedTheoryIds: [
      'theory-2171', // Anomali Akrual Sloan (Kualitas Kas)
      'theory-3021', // Dekomposisi Kualitas Laba (CFO/NI)
      'theory-0091', // Beneish M-Score
      'theory-0481', // Confirmation Bias
      'theory-0421', // Anchoring
    ],
    sessions: [
      { sessionIndex: 1, label: 'H-5', stage: 'pra_rilis', basePrice: 1600, baseFairValue: 1620, instFlow: 22, retailFlow: 15, headlineNote: 'Ekspektasi pertumbuhan proyek memicu minat awal.' },
      { sessionIndex: 2, label: 'H-4', stage: 'pra_rilis', basePrice: 1640, baseFairValue: 1620, instFlow: 20, retailFlow: 28, headlineNote: 'Harga menguat perlahan jelang rilis kuartalan.' },
      { sessionIndex: 3, label: 'H-3', stage: 'pra_rilis', basePrice: 1690, baseFairValue: 1610, instFlow: 10, retailFlow: 42, headlineNote: 'Sentimen ritel semakin optimistis.' },
      { sessionIndex: 4, label: 'H-2', stage: 'pra_rilis', basePrice: 1740, baseFairValue: 1600, instFlow: -5, retailFlow: 58, headlineNote: 'Beberapa analis menyoroti peningkatan modal kerja di kuartal lalu.' },
      { sessionIndex: 5, label: 'H-1', stage: 'pra_rilis', basePrice: 1790, baseFairValue: 1590, instFlow: -18, retailFlow: 68, headlineNote: 'Harga +11,9% sebelum laporan lengkap dirilis.' },
      { sessionIndex: 6, label: 'H0', stage: 'hari_rilis', basePrice: 1910, baseFairValue: 1420, instFlow: -62, retailFlow: 92, headlineNote: 'RILIS: EPS +28% memicu beli ritel pagi ke Rp1.910, NAMUN CFO/NI cuma 32% & piutang melonjak!' },
      { sessionIndex: 7, label: 'H+1', stage: 'pasca_rilis', basePrice: 1760, baseFairValue: 1410, instFlow: -78, retailFlow: 25, headlineNote: 'Laporan bedah arus kas terbit: "Kualitas laba lemah, utang kerja naik" — saham anjlok -7,8%.' },
      { sessionIndex: 8, label: 'H+2', stage: 'pasca_rilis', basePrice: 1630, baseFairValue: 1400, instFlow: -82, retailFlow: -20, headlineNote: 'Dana institusi menurunkan eksposur beruntun.' },
      { sessionIndex: 9, label: 'H+3', stage: 'pasca_rilis', basePrice: 1540, baseFairValue: 1390, instFlow: -68, retailFlow: -45, headlineNote: 'P/E tampak "murah sekali", menjebak investor yang tak cek arus kas.' },
      { sessionIndex: 10, label: 'H+4', stage: 'pasca_rilis', basePrice: 1470, baseFairValue: 1380, instFlow: -54, retailFlow: -55, headlineNote: 'Tekanan distribusi berlanjut mendekati nilai wajar terdiskon.' },
      { sessionIndex: 11, label: 'H+5', stage: 'pasca_rilis', basePrice: 1420, baseFairValue: 1380, instFlow: -42, retailFlow: -60, headlineNote: 'Anomali Akrual Sloan memukul imbal hasil pembeli berbasis headline.' },
      { sessionIndex: 12, label: 'H+6', stage: 'pasca_rilis', basePrice: 1380, baseFairValue: 1370, instFlow: -30, retailFlow: -50, headlineNote: 'Harga berkonvergensi ke nilai kas riil.' },
      { sessionIndex: 13, label: 'H+7', stage: 'pasca_rilis', basePrice: 1360, baseFairValue: 1370, instFlow: -22, retailFlow: -42, headlineNote: 'Sepi peminat hingga ada bukti penagihan piutang nyata.' },
      { sessionIndex: 14, label: 'H+8', stage: 'pasca_rilis', basePrice: 1350, baseFairValue: 1360, instFlow: -18, retailFlow: -35, headlineNote: 'Pelajaran: laba akuntansi adalah opini, arus kas operasi adalah fakta.' },
      { sessionIndex: 15, label: 'H+9', stage: 'pasca_rilis', basePrice: 1340, baseFairValue: 1360, instFlow: -12, retailFlow: -30, headlineNote: 'Konsolidasi lemah di bawah nilai sebelum rilis.' },
      { sessionIndex: 16, label: 'H+10', stage: 'pasca_rilis', basePrice: 1330, baseFairValue: 1350, instFlow: -10, retailFlow: -28, headlineNote: 'Total penurunan -30,4% dari puncak H0.' },
    ],
    actions: [
      {
        id: 'acc-act-playbook',
        code: 'A',
        label: 'Playbook Audit Kas: Cek CFO/NI (32%), hindari beli & amankan modal di H0',
        timingLabel: 'H0 Audit & Hindari',
        stance: 'audit_drift',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memeriksa rasio konversi kas langsung mengungkap ketidaksesuaian laba akuntansi sehingga Anda lolos dari penurunan -30% pada H+1..H+10.',
        actionPlaybookRule: 'Wajib verifikasi CFO/NI >= 80% dan cek lonjakan piutang sebelum membeli kejutan laba.',
        linkedTheoryId: 'theory-2171',
        entrySessionIndex: 6,
        hypeSlippageBasePct: 0.1,
        disciplineScore: 97,
      },
      {
        id: 'acc-act-confirm',
        code: 'B',
        label: 'Tunda & Pantau H+2: Menunggu analisis riset arus kas terbit sebelum mengambil keputusan',
        timingLabel: 'H+2 Evaluasi Tenang',
        stance: 'wait_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Sikap sabar menunggu reaksi hari kedua memberi gambaran jelas bahwa arus dana institusi justru keluar deras.',
        actionPlaybookRule: 'Jangan pernah beli saham dengan catatan akrual mencurigakan di hari pertama rilis.',
        linkedTheoryId: 'theory-3021',
        entrySessionIndex: 8,
        hypeSlippageBasePct: 0.2,
        disciplineScore: 86,
      },
      {
        id: 'acc-act-hesitate',
        code: 'C',
        label: 'Beli Value-Trap di H+3: Masuk di Rp1.540 karena P/E tampak sangat murah akibat laba akrual',
        timingLabel: 'H+3 Tangkap Pisau',
        stance: 'pre_hype',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Menggunakan penyebut laba akuntansi semu membuat saham terlihat murah padahal tetap tertekan hingga Rp1.330.',
        actionPlaybookRule: 'Gunakan Price-to-FCF / Operating Cash Flow, bukan sekadar P/E headline.',
        linkedTheoryId: 'theory-0091',
        entrySessionIndex: 9,
        hypeSlippageBasePct: 0.4,
        disciplineScore: 36,
      },
      {
        id: 'acc-act-chase',
        code: 'D',
        label: 'Hajar Kanan Headline (H0): Beli penuh di Rp1.910 begitu melihat "Laba Melejit +28%"',
        timingLabel: 'H0 FOMO Headline',
        stance: 'headline_chase',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Tertipu judul laba tanpa membaca baris Arus Kas Operasi membuat Anda menanggung seluruh kejatuhan -30% setelah laporan dibedah.',
        actionPlaybookRule: 'Headline tanpa konfirmasi arus kas adalah jebakan klasik Anomali Akrual Sloan.',
        linkedTheoryId: 'theory-2171',
        entrySessionIndex: 6,
        hypeSlippageBasePct: 0.9,
        disciplineScore: 10,
      },
    ],
  },
  {
    id: 'earnings-oneoff-overreaction',
    title: 'Overreaksi Berita Buruk Sesaat (Rugi Non-Kas Satu Kali)',
    shortTitle: 'Overreaksi Write-Down',
    anomalyTag: 'Loss Aversion Panik · Rebound Mean Reversion',
    sectorContext: 'Emiten Konsumer / Kesehatan Berkas Operasional Solid',
    difficulty: 'MENENGAH',
    accentHex: '#0284c7',
    consensusEpsGrowthPct: 8,
    officialEpsGrowthPct: -14,
    whisperSpreadOverConsensusPct: -2,
    defaultParams: {
      preRunupExpectationPct: -4,
      cashQualityCfoPct: 118,
    },
    whySummary:
      'Rugi bersih -14% disebabkan penghapusan aset non-kas satu kali (one-off write-down), padahal kas operasi inti tumbuh kuat (CFO/NI 118%). Ritel panik di H0–H+2 membuka diskon wajar.',
    actionSummary:
      'Pisahkan pos luar biasa non-kas dari arus kas inti; tahan diri dari panic sell pada pembukaan H0 dan akumulasi bertahap saat kepanikan mereda di H+2..H+3.',
    stageDiagnostics: {
      pra_rilis: {
        title: 'Pra-Rilis (H-5 s.d. H-1): Sentimen Hati-Hati Menekan Harga Ringan',
        whyItHappens:
          'Pasar agak berhati-hati menjelang audit tahunan (-4%) sehingga valuasi sudah cukup konservatif sebelum angka resmi keluar.',
        whatActionToTake:
          'Siapkan daftar metrik inti (EBITDA & Arus Kas Operasional) untuk membedakan masalah struktural vs non-kas.',
        linkedTheoryId: 'theory-0051',
      },
      hari_rilis: {
        title: 'Hari Rilis (H0): Kepanikan Judul "Laba Anjlok -14%"',
        whyItHappens:
          'Algoritma berita & ketakutan Loss Aversion bereaksi serentak terhadap angka minus headline tanpa sempat membaca bahwa beban berasal dari write-off aset usang non-tunai.',
        whatActionToTake:
          'Jangan jual panik di lubang gap pagi; periksa catatan kaki pos non-kas dan arus kas operasional.',
        linkedTheoryId: 'theory-0401',
      },
      pasca_rilis: {
        title: 'Pasca-Rilis (H+1 s.d. H+10): Klarifikasi Manajemen & Pemulihan Cepat',
        whyItHappens:
          'Setelah paparan analis mengonfirmasi bisnis inti tetap mencetak kas kuat serta margin sehat, pembeli rasional mengoleksi diskon dan mengembalikan harga ke nilai wajar.',
        whatActionToTake:
          'Eksekusi bertahap di H+2–H+3 saat volatilitas menurun memberi rasio risk/reward terbaik.',
        linkedTheoryId: 'theory-3131',
      },
    },
    relatedTheoryIds: [
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-3021', // Dekomposisi Kualitas Laba
      'theory-3131', // Sinyal Mahal Spence
      'theory-0051', // Piotroski F-Score
      'theory-0421', // Anchoring
    ],
    sessions: [
      { sessionIndex: 1, label: 'H-5', stage: 'pra_rilis', basePrice: 2860, baseFairValue: 2900, instFlow: 5, retailFlow: -8, headlineNote: 'Perdagangan sepi menjelang rilis laporan audit tahunan.' },
      { sessionIndex: 2, label: 'H-4', stage: 'pra_rilis', basePrice: 2830, baseFairValue: 2900, instFlow: 0, retailFlow: -12, headlineNote: 'Konsensus mengantisipasi kinerja datar.' },
      { sessionIndex: 3, label: 'H-3', stage: 'pra_rilis', basePrice: 2800, baseFairValue: 2900, instFlow: -4, retailFlow: -15, headlineNote: 'Sedikit kehati-hatian pelaku pasar.' },
      { sessionIndex: 4, label: 'H-2', stage: 'pra_rilis', basePrice: 2770, baseFairValue: 2890, instFlow: -5, retailFlow: -18, headlineNote: 'Harga terkoreksi tipis ke Rp2.770.' },
      { sessionIndex: 5, label: 'H-1', stage: 'pra_rilis', basePrice: 2740, baseFairValue: 2890, instFlow: -8, retailFlow: -22, headlineNote: 'Belum ada kepanikan berarti sebelum pengumuman.' },
      { sessionIndex: 6, label: 'H0', stage: 'hari_rilis', basePrice: 2460, baseFairValue: 2880, instFlow: 15, retailFlow: -88, headlineNote: 'RILIS: Laba -14% akibat write-down non-kas 1×; ritel panik buang barang meski arus kas inti CFO/NI 118%!' },
      { sessionIndex: 7, label: 'H+1', stage: 'pasca_rilis', basePrice: 2380, baseFairValue: 2880, instFlow: 42, retailFlow: -74, headlineNote: 'Sisa panic selling berlanjut ke Rp2.380 (-17% di bawah nilai wajar inti).' },
      { sessionIndex: 8, label: 'H+2', stage: 'pasca_rilis', basePrice: 2440, baseFairValue: 2890, instFlow: 68, retailFlow: -35, headlineNote: 'Public expose mengonfirmasi operasional inti +11% & dividen tetap aman.' },
      { sessionIndex: 9, label: 'H+3', stage: 'pasca_rilis', basePrice: 2540, baseFairValue: 2900, instFlow: 76, retailFlow: -10, headlineNote: 'Institusi menyerap barang diskon secara tenang.' },
      { sessionIndex: 10, label: 'H+4', stage: 'pasca_rilis', basePrice: 2630, baseFairValue: 2900, instFlow: 72, retailFlow: 12, headlineNote: 'Pemulihan mantap menuju nilai wajar.' },
      { sessionIndex: 11, label: 'H+5', stage: 'pasca_rilis', basePrice: 2710, baseFairValue: 2910, instFlow: 64, retailFlow: 25, headlineNote: 'Overreaksi berita satu kali mulai terkoreksi kembali ke atas.' },
      { sessionIndex: 12, label: 'H+6', stage: 'pasca_rilis', basePrice: 2780, baseFairValue: 2910, instFlow: 55, retailFlow: 32, headlineNote: 'Ritel yang panik jual di H0 menyesal melihat pemulihan.' },
      { sessionIndex: 13, label: 'H+7', stage: 'pasca_rilis', basePrice: 2840, baseFairValue: 2920, instFlow: 48, retailFlow: 36, headlineNote: 'Kembali mendekati level sebelum rilis.' },
      { sessionIndex: 14, label: 'H+8', stage: 'pasca_rilis', basePrice: 2890, baseFairValue: 2930, instFlow: 42, retailFlow: 38, headlineNote: 'Harga berkonvergensi penuh ke nilai wajar kas inti.' },
      { sessionIndex: 15, label: 'H+9', stage: 'pasca_rilis', basePrice: 2920, baseFairValue: 2940, instFlow: 38, retailFlow: 40, headlineNote: 'Stabilitas pulih sepenuhnya.' },
      { sessionIndex: 16, label: 'H+10', stage: 'pasca_rilis', basePrice: 2950, baseFairValue: 2950, instFlow: 34, retailFlow: 42, headlineNote: 'Pembeli rasional memanen +23% dari titik overreaksi H+1.' },
    ],
    actions: [
      {
        id: 'ovr-act-playbook',
        code: 'A',
        label: 'Playbook Audit Pos Non-Kas: Pisahkan write-down 1×, lalu cicil beli di H+1..H+2 saat kas inti kuat',
        timingLabel: 'H+1 / H+2 Diskon Rasional',
        stance: 'audit_drift',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memeriksa arus kas operasi (CFO/NI 118%) mengungkap bahwa penurunan laba sekadar akuntansi satu kali, sehingga beli saat panik memberi pemulihan tinggi.',
        actionPlaybookRule: 'Jika laba turun karena pos non-kas sementara arus kas operasional tumbuh, manfaatkan overreaksi.',
        linkedTheoryId: 'theory-3021',
        entrySessionIndex: 7, // H+1
        hypeSlippageBasePct: 0.2,
        disciplineScore: 95,
      },
      {
        id: 'ovr-act-confirm',
        code: 'B',
        label: 'Tunggu Klarifikasi Paparan Analis (H+2): Masuk usai konfirmasi manajemen & pantulan awal',
        timingLabel: 'H+2 Terkonfirmasi',
        stance: 'wait_confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Menunggu konfirmasi resmi memangkas risiko jika penurunan ternyata berlanjut, sambil tetap memanen kenaikan menuju Rp2.950.',
        actionPlaybookRule: 'Konfirmasi public expose menghilangkan ketidakpastian apakah beban bersifat berulang.',
        linkedTheoryId: 'theory-3131',
        entrySessionIndex: 8, // H+2
        hypeSlippageBasePct: 0.25,
        disciplineScore: 87,
      },
      {
        id: 'ovr-act-hesitate',
        code: 'C',
        label: 'Masuk Sebelum Rilis Tanpa Lindung Kas (H-1): Menahan volatilitas gap H0–H+1 penuh',
        timingLabel: 'H-1 Pra-Rilis',
        stance: 'pre_hype',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Walau akhirnya pulih ke Rp2.950 pada H+10, masuk di H-1 memaksa menanggung drawdown mendadak -13% saat gap panik.',
        actionPlaybookRule: 'Jaga ukuran posisi sebelum rilis agar tahan guncangan angka satu kali.',
        linkedTheoryId: 'theory-0051',
        entrySessionIndex: 5, // H-1
        hypeSlippageBasePct: 0.3,
        disciplineScore: 52,
      },
      {
        id: 'ovr-act-panic',
        code: 'D',
        label: 'Panic Market Sell di Pagi H0: Buang barang saat melihat berita "-14%" tanpa cek kas inti',
        timingLabel: 'H0 Jual Panik',
        stance: 'headline_chase',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menjual karena kaget headline negatif mengunci kerugian di Rp2.460 tepat sebelum institusi memborong diskon hingga Rp2.950.',
        actionPlaybookRule: 'Jangan pernah jual panik hanya karena angka headline tanpa memeriksa sumber beban.',
        linkedTheoryId: 'theory-0401',
        entrySessionIndex: 6,
        hypeSlippageBasePct: 0.9,
        disciplineScore: 12,
      },
    ],
  },
];

export function getEarningsAnomalyCaseById(id: string): EarningsAnomalyCase {
  return EARNINGS_ANOMALY_CASES.find((c) => c.id === id) ?? EARNINGS_ANOMALY_CASES[0];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function computeEarningsAnomalySimulation(
  anatomyCase: EarningsAnomalyCase,
  selectedActionId: string | null,
  params: EarningsSandboxParams
): EarningsSimulationOutput {
  const preRunupDiff = params.preRunupExpectationPct - anatomyCase.defaultParams.preRunupExpectationPct;
  const cashQualityDiff = params.cashQualityCfoPct - anatomyCase.defaultParams.cashQualityCfoPct;

  const dynamicWhisperPct = Math.round(
    anatomyCase.consensusEpsGrowthPct +
      anatomyCase.whisperSpreadOverConsensusPct +
      preRunupDiff * 0.45
  );
  const consensusSurprisePct = anatomyCase.officialEpsGrowthPct - anatomyCase.consensusEpsGrowthPct;
  const whisperSurprisePct = anatomyCase.officialEpsGrowthPct - dynamicWhisperPct;

  const cashQualityVerdict: EarningsSimulationOutput['cashQualityVerdict'] =
    params.cashQualityCfoPct >= 100
      ? 'kuat'
      : params.cashQualityCfoPct >= 65
        ? 'memadai'
        : 'rapuh_akrual';

  let instCum = 0;
  let retailCum = 0;
  const simulatedSessions: SimulatedEarningsSession[] = anatomyCase.sessions.map((s) => {
    let priceFactor = 1;
    let fvFactor = 1;

    if (s.stage === 'pra_rilis') {
      const rampRatio = s.sessionIndex / 5;
      priceFactor += (preRunupDiff / 100) * rampRatio;
    } else if (s.stage === 'hari_rilis') {
      priceFactor += (preRunupDiff / 100) * 0.95 + (cashQualityDiff / 100) * 0.04;
      fvFactor += (cashQualityDiff / 100) * 0.16;
    } else {
      // Pasca-rilis drift reacts inversely to excessive pre-runup and positively to strong cash quality
      const postStep = (s.sessionIndex - 6) / 10; // 0.1 .. 1.0
      const runupReversalDrag = -(preRunupDiff / 100) * 0.55 * postStep;
      const cashQualityDrift = (cashQualityDiff / 100) * 0.28 * postStep;
      priceFactor += runupReversalDrag + cashQualityDrift;
      fvFactor += (cashQualityDiff / 100) * 0.22;
    }

    const price = Math.max(100, Math.round(s.basePrice * priceFactor));
    const fairValue = Math.max(100, Math.round(s.baseFairValue * fvFactor));
    const valuationSpreadPct = Math.round(((price - fairValue) / fairValue) * 1000) / 10;

    const instAdjusted = Math.round(
      clamp(
        s.instFlow + (s.stage === 'pasca_rilis' ? cashQualityDiff * 0.45 - preRunupDiff * 0.8 : 0),
        -100,
        100
      )
    );
    const retailAdjusted = Math.round(
      clamp(s.retailFlow + (s.stage === 'pra_rilis' ? preRunupDiff * 0.9 : 0), -100, 100)
    );

    instCum += instAdjusted;
    retailCum += retailAdjusted;

    return {
      ...s,
      price,
      fairValue,
      valuationSpreadPct,
      instFlow: instAdjusted,
      retailFlow: retailAdjusted,
      instCumFlow: instCum,
      retailCumFlow: retailCum,
    };
  });

  // Evaluate all 4 real-time actions over sessions from their entry point to H+10 (or inverse for sell traps)
  const evaluations: SimulatedActionEvaluation[] = anatomyCase.actions.map((act) => {
    const entryIdxZero = clamp(act.entrySessionIndex - 1, 0, simulatedSessions.length - 1);
    const entryPrice = simulatedSessions[entryIdxZero].price;
    const endPrice = simulatedSessions[simulatedSessions.length - 1].price;

    // Headline trap actions that sell prematurely at H0 during PEAD/Overreaction suffer opportunity/reversal drag
    const isShortOrExitTrap =
      (anatomyCase.id === 'earnings-pead-real-beat' ||
        anatomyCase.id === 'earnings-oneoff-overreaction') &&
      act.outcome === 'trap';

    const slippagePct =
      Math.round(
        (act.hypeSlippageBasePct +
          (act.stance === 'headline_chase' ? Math.max(0, preRunupDiff) * 0.03 : 0)) *
          100
      ) / 100;

    const rawSlice = simulatedSessions.slice(entryIdxZero);
    let peakRet = 0;
    let maxDd = 0;

    const forwardCurvePct = rawSlice.map((pt) => {
      let rawPct = ((pt.price - entryPrice) / entryPrice) * 100;
      if (isShortOrExitTrap) {
        // Selling away a quality PEAD/one-off recovery locks negative opportunity divergence vs holding/buying
        rawPct = -Math.max(0, ((pt.price - entryPrice) / entryPrice) * 100) - 2.5;
      } else if (
        (anatomyCase.id === 'earnings-sell-on-good-news' ||
          anatomyCase.id === 'earnings-accrual-trap-sloan') &&
        act.stance === 'audit_drift'
      ) {
        // Avoiding the drop + entering after normalization/trim captures capital preservation + disciplined rebound
        const avoidedDropPct = Math.max(0, ((simulatedSessions[5].price - pt.price) / simulatedSessions[5].price) * 100) * 0.45;
        rawPct = Math.max(rawPct, Math.round(avoidedDropPct * 10) / 10);
      }

      const netPct = Math.round((rawPct - slippagePct) * 10) / 10;
      if (netPct > peakRet) peakRet = netPct;
      const dd = Math.max(0, peakRet - netPct, -netPct);
      if (dd > maxDd) maxDd = dd;
      return {
        label: pt.label,
        returnPct: netPct,
      };
    });

    const finalNet = forwardCurvePct[forwardCurvePct.length - 1]?.returnPct ?? 0;

    // Effective outcome can shift dynamically if user lowers cash quality on PEAD or eliminates pre-runup on Sell-on-News
    let effectiveOutcome: EarningsActionOutcome = act.outcome;
    if (
      anatomyCase.id === 'earnings-pead-real-beat' &&
      params.cashQualityCfoPct < 55 &&
      act.stance === 'audit_drift' &&
      endPrice < entryPrice
    ) {
      effectiveOutcome = 'risky';
    }

    return {
      action: act,
      forwardCurvePct,
      netReturnPct: finalNet,
      slippagePct,
      maxDrawdownPct: Math.round(maxDd * 10) / 10,
      effectiveOutcome,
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
    simulatedSessions,
    dynamicWhisperPct,
    consensusSurprisePct,
    whisperSurprisePct,
    cashQualityVerdict,
    evaluations,
    selectedEvaluation,
    optimalEvaluation,
    trapEvaluation,
    disciplineEdgePct:
      Math.round((optimalEvaluation.netReturnPct - trapEvaluation.netReturnPct) * 10) / 10,
  };
}

export function createDefaultEarningsLabState(): EarningsAnomalyLabLocalState {
  const now = new Date().toISOString();
  const cases: Record<string, EarningsCaseProgress> = {};
  for (const c of EARNINGS_ANOMALY_CASES) {
    cases[c.id] = {
      caseId: c.id,
      playheadIndex: 6, // Start right on H0 Release Day so users see the surprise immediately, can scrub H-5..H+10
      selectedActionId: null,
      params: { ...c.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeCaseId: EARNINGS_ANOMALY_CASES[0].id,
    cases,
    updatedAtIso: now,
  };
}

export function loadEarningsLabState(): EarningsAnomalyLabLocalState {
  const fallback = createDefaultEarningsLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(EARNINGS_ANOMALY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<EarningsAnomalyLabLocalState>;
    const merged: Record<string, EarningsCaseProgress> = { ...fallback.cases };
    if (parsed.cases && typeof parsed.cases === 'object') {
      for (const c of EARNINGS_ANOMALY_CASES) {
        const entry = parsed.cases[c.id];
        if (entry && typeof entry === 'object') {
          merged[c.id] = {
            caseId: c.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 1, c.sessions.length)
                : fallback.cases[c.id].playheadIndex,
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              c.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            params: {
              preRunupExpectationPct:
                typeof entry.params?.preRunupExpectationPct === 'number'
                  ? clamp(entry.params.preRunupExpectationPct, -10, 30)
                  : c.defaultParams.preRunupExpectationPct,
              cashQualityCfoPct:
                typeof entry.params?.cashQualityCfoPct === 'number'
                  ? clamp(entry.params.cashQualityCfoPct, 20, 140)
                  : c.defaultParams.cashQualityCfoPct,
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

export function saveEarningsLabState(state: EarningsAnomalyLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(EARNINGS_ANOMALY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function updateEarningsPlayhead(
  state: EarningsAnomalyLabLocalState,
  caseId: string,
  playheadIndex: number
): EarningsAnomalyLabLocalState {
  const c = getEarningsAnomalyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultEarningsLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: EarningsAnomalyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        playheadIndex: clamp(Math.round(playheadIndex), 1, c.sessions.length),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveEarningsLabState(next);
  return next;
}

export function recordEarningsActionChoice(
  state: EarningsAnomalyLabLocalState,
  caseId: string,
  actionId: string
): EarningsAnomalyLabLocalState {
  const c = getEarningsAnomalyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultEarningsLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: EarningsAnomalyLabLocalState = {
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
  saveEarningsLabState(next);
  return next;
}

export function updateEarningsParams(
  state: EarningsAnomalyLabLocalState,
  caseId: string,
  patch: Partial<EarningsSandboxParams>
): EarningsAnomalyLabLocalState {
  const c = getEarningsAnomalyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultEarningsLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: EarningsAnomalyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        params: {
          preRunupExpectationPct: clamp(
            patch.preRunupExpectationPct ?? existing.params.preRunupExpectationPct,
            -10,
            30
          ),
          cashQualityCfoPct: clamp(
            patch.cashQualityCfoPct ?? existing.params.cashQualityCfoPct,
            20,
            140
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveEarningsLabState(next);
  return next;
}

export function updateEarningsReflection(
  state: EarningsAnomalyLabLocalState,
  caseId: string,
  note: string
): EarningsAnomalyLabLocalState {
  const c = getEarningsAnomalyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultEarningsLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: EarningsAnomalyLabLocalState = {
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
  saveEarningsLabState(next);
  return next;
}

export function resetEarningsCase(
  state: EarningsAnomalyLabLocalState,
  caseId: string
): EarningsAnomalyLabLocalState {
  const c = getEarningsAnomalyCaseById(caseId);
  const now = new Date().toISOString();
  const next: EarningsAnomalyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        caseId: c.id,
        playheadIndex: 6,
        selectedActionId: null,
        params: { ...c.defaultParams },
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveEarningsLabState(next);
  return next;
}
