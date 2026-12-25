export type AnatomyStageTag =
  | 'Pola Teramati'
  | 'Psikologi & Insentif'
  | 'Mekanika Reaksi Harga'
  | 'Tindakan Tepat';

export type AnatomyActionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type AnatomyActionStance = 'playbook' | 'confirm' | 'hesitate' | 'impulsive';

export interface AnatomyOhlcBar {
  barIndex: number; // 1..14
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volumeRel: number; // 100 = average
}

export interface AnatomyCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: AnatomyStageTag;
  title: string;
  shortLabel: string;
  highlightBarStart: number; // 1-based inclusive
  highlightBarEnd: number; // 1-based inclusive
  whyItHappens: string;
  microOrPsychDriver: string;
  visualCueOnChart: string;
  linkedTheoryId: string;
}

export interface AnatomyActionOption {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  stance: AnatomyActionStance;
  outcome: AnatomyActionOutcome;
  whyOutcomeOccurs: string;
  actionGuidance: string;
  linkedTheoryId: string;
  impactProfile: {
    baseForwardTrajectoryPct: number[]; // 10 forward sessions (%)
    liquiditySensitivity: number; // 0..1.5 (impulsive suffers heavily when liquidity is thin)
    emotionSensitivity: number; // -0.5..1.5 (negative for playbook benefit, positive for trap penalty)
    baseSlippagePct: number; // e.g., 0.15..1.4
    disciplineScore: number; // 0..100
  };
}

export interface AnatomyPlaybookItem {
  id: string;
  order: number;
  actionTitle: string;
  howToVerify: string;
  whyRequired: string;
}

export interface PhenomenonAnatomyCase {
  id: string;
  title: string;
  shortTitle: string;
  patternBadgeText: string;
  behaviorSummaryText: string;
  sectorContext: string;
  difficulty: 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
  accentHex: string;
  keyQuestionWhy: string;
  keyAnswerAction: string;
  referenceLevelPrice: number;
  referenceLevelLabel: string;
  defaultImpactParams: {
    liquidityDepthPct: number; // 20..100 (%)
    crowdEmotionPct: number; // 20..100 (%)
  };
  relatedTheoryIds: string[];
  bars: AnatomyOhlcBar[];
  causalSteps: AnatomyCausalStep[];
  actions: AnatomyActionOption[];
  playbookChecklist: AnatomyPlaybookItem[];
}

export interface AnatomyImpactParams {
  liquidityDepthPct: number; // 20..100
  crowdEmotionPct: number; // 20..100
}

export interface AnatomyForwardStep {
  step: number; // 1..10
  label: string;
  selectedReturnPct: number;
  optimalReturnPct: number;
  trapReturnPct: number;
}

export interface AnatomyActionImpactResult {
  selectedAction: AnatomyActionOption;
  optimalAction: AnatomyActionOption;
  trapAction: AnatomyActionOption;
  forwardSteps: AnatomyForwardStep[];
  netReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  slippageCostPct: number;
  trapSlippageCostPct: number;
  maxDrawdownPct: number;
  trapProbabilityPct: number;
  riskRewardRatio: number;
  playbookEdgePct: number;
}

export interface AnatomyCaseProgress {
  caseId: string;
  activeCausalStepOrder: 1 | 2 | 3 | 4;
  visitedCausalStepOrders: number[];
  selectedActionId: string | null;
  impactParams: AnatomyImpactParams;
  checkedPlaybookIds: string[];
  reflectionNote: string;
  updatedAtIso: string;
}

export interface AnatomyLabLocalState {
  activeCaseId: string;
  cases: Record<string, AnatomyCaseProgress>;
  updatedAtIso: string;
}

export const ANATOMY_LAB_STORAGE_KEY = 'wealthrio.theory-hub.anatomy-lab.v1';
const MAX_REFLECTION_CHARS = 400;

export const ANATOMY_PHENOMENON_CASES: PhenomenonAnatomyCase[] = [
  {
    id: 'anatomy-stop-hunt-squeeze',
    title: 'Liquidity Sweep & Pantulan Short-Covering (Jebakan Stop-Hunt)',
    shortTitle: 'Stop-Hunt & Squeeze',
    patternBadgeText: 'Pola Wyckoff Spring · Ekor Bawah Panjang',
    behaviorSummaryText: 'Panik Stop-Loss Ritel + Absorpsi Likuiditas Institusi',
    sectorContext: 'Saham Likuid Berkapitalisasi Besar',
    difficulty: 'MENENGAH',
    accentHex: '#059669',
    keyQuestionWhy:
      'Mengapa harga sering menembus support sebentar lalu langsung berbalik naik kencang?',
    keyAnswerAction:
      'Jangan pasang market sell panik di bawah support tipis; tunggu penutupan kembali di atas support terkonfirmasi volume absorpsi sebelum masuk dengan batas risiko terukur.',
    referenceLevelPrice: 4000,
    referenceLevelLabel: 'Support Klaster Stop-Loss Rp4.000',
    defaultImpactParams: {
      liquidityDepthPct: 60,
      crowdEmotionPct: 65,
    },
    relatedTheoryIds: [
      'theory-0211', // Siklus Wyckoff
      'theory-0801', // Model Kyle Lambda
      'theory-0831', // Order Flow & CVD
      'theory-0401', // Prospect Theory & Loss Aversion
      'theory-0291', // Volume Profile & POC
    ],
    bars: [
      { barIndex: 1, label: 'B01', open: 4180, high: 4220, low: 4120, close: 4150, volumeRel: 90 },
      { barIndex: 2, label: 'B02', open: 4150, high: 4180, low: 4080, close: 4100, volumeRel: 85 },
      { barIndex: 3, label: 'B03', open: 4100, high: 4130, low: 4030, close: 4050, volumeRel: 95 },
      { barIndex: 4, label: 'B04', open: 4050, high: 4090, low: 4010, close: 4040, volumeRel: 105 },
      { barIndex: 5, label: 'B05', open: 4040, high: 4100, low: 4020, close: 4080, volumeRel: 92 },
      { barIndex: 6, label: 'B06', open: 4080, high: 4090, low: 4010, close: 4030, volumeRel: 100 },
      { barIndex: 7, label: 'B07', open: 4030, high: 4060, low: 4000, close: 4020, volumeRel: 112 },
      { barIndex: 8, label: 'B08', open: 4020, high: 4040, low: 3990, close: 4010, volumeRel: 118 },
      { barIndex: 9, label: 'B09', open: 4010, high: 4030, low: 3860, close: 4030, volumeRel: 245 },
      { barIndex: 10, label: 'B10', open: 4030, high: 4140, low: 4010, close: 4120, volumeRel: 195 },
      { barIndex: 11, label: 'B11', open: 4120, high: 4210, low: 4090, close: 4190, volumeRel: 165 },
      { barIndex: 12, label: 'B12', open: 4190, high: 4260, low: 4150, close: 4240, volumeRel: 150 },
      { barIndex: 13, label: 'B13', open: 4240, high: 4320, low: 4210, close: 4300, volumeRel: 145 },
      { barIndex: 14, label: 'B14', open: 4300, high: 4380, low: 4270, close: 4350, volumeRel: 155 },
    ],
    causalSteps: [
      {
        id: 'sh-step-1',
        stepOrder: 1,
        stageTag: 'Pola Teramati',
        title: 'Uji Ulang Support Datar & Konsentrasi Stop Order',
        shortLabel: 'Support Datar',
        highlightBarStart: 3,
        highlightBarEnd: 8,
        whyItHappens:
          'Harga berkali-kali memantul dari level bulat Rp4.000 sehingga ribuan pelaku ritel menaruh perintah cut-loss otomatis tepat beberapa tik di bawah Rp4.000.',
        microOrPsychDriver:
          'Heuristik angka bulat dan konvergensi buku order menciptakan kolam likuiditas jual tersembunyi.',
        visualCueOnChart: 'B03–B08 membentuk lantai rata di sekitar garis Rp4.000 dengan volume moderat.',
        linkedTheoryId: 'theory-0291',
      },
      {
        id: 'sh-step-2',
        stepOrder: 2,
        stageTag: 'Psikologi & Insentif',
        title: 'Pemicu Panik Sesaat & Penyerapan Smart Money',
        shortLabel: 'Sweep & Panik',
        highlightBarStart: 9,
        highlightBarEnd: 9,
        whyItHappens:
          'Begitu harga menyentuh Rp3.980–Rp3.860, pesanan jual otomatis terpicu serentak. Pembeli institusional memanfaatkan gelombang jual paksa ini untuk menyerap lot besar tanpa mengerek harga ke atas.',
        microOrPsychDriver:
          'Prospect Theory membuat rasa takut melampaui akal sehat saat support pecah; pelaku besar butuh likuiditas jual ritel.',
        visualCueOnChart: 'B09 menusuk tajam ke Rp3.860 lalu langsung ditutup balik ke Rp4.030 dengan volume 245%.',
        linkedTheoryId: 'theory-0801',
      },
      {
        id: 'sh-step-3',
        stepOrder: 3,
        stageTag: 'Mekanika Reaksi Harga',
        title: 'Kekosongan Penjual & Short-Covering Berantai',
        shortLabel: 'Reversal Cepat',
        highlightBarStart: 10,
        highlightBarEnd: 12,
        whyItHappens:
          'Setelah penjual lemah tersapu bersih di B09, antrean offer menjadi tipis. Pelaku yang telanjur short atau cut-loss panik terpaksa membeli kembali sehingga mendorong reli tajam.',
        microOrPsychDriver:
          'Ketidakseimbangan Order Flow (CVD positif) + penutupan posisi short memicu percepatan harga.',
        visualCueOnChart: 'B10–B12 mencetak rangkaian candle hijau lebar menjauh dari Rp4.000.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'sh-step-4',
        stepOrder: 4,
        stageTag: 'Tindakan Tepat',
        title: 'Tunggu Reclaim Penutupan & Masuk Terukur',
        shortLabel: 'Playbook Aksi',
        highlightBarStart: 10,
        highlightBarEnd: 14,
        whyItHappens:
          'Tindakan terbaik bukan menebak dasar saat ekor jatuh, melainkan menunggu bar ditutup kembali di atas support (B09/B10) dengan stop-loss di bawah ekor terendah Rp3.860.',
        microOrPsychDriver:
          'Disiplin Wyckoff Spring menggantikan reaksi impulsif dengan verifikasi struktur & volume.',
        visualCueOnChart: 'Konfirmasi reclaim di atas Rp4.030 memberi rasio risk/reward asimetris.',
        linkedTheoryId: 'theory-0211',
      },
    ],
    actions: [
      {
        id: 'sh-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Masuk bertahap usai close reclaim > Rp4.030 + SL di bawah Rp3.850',
        stance: 'playbook',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Konfirmasi penutupan di atas Rp4.000 memastikan pasokan jual panik sudah terserap, sementara limit entry menghindari slippage.',
        actionGuidance:
          'Gunakan limit order di area re-test B10 dan ukur ukuran lot dari jarak ke low B09.',
        linkedTheoryId: 'theory-0211',
        impactProfile: {
          baseForwardTrajectoryPct: [1.4, 2.8, 4.1, 5.2, 6.4, 7.6, 8.5, 9.8, 10.9, 12.2],
          liquiditySensitivity: 0.25,
          emotionSensitivity: -0.2,
          baseSlippagePct: 0.2,
          disciplineScore: 95,
        },
      },
      {
        id: 'sh-act-confirm',
        code: 'B',
        label: 'Konfirmasi Ekstra: Tunggu break high B10 (Rp4.140) baru masuk separuh porsi',
        stance: 'confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Sangat aman terhadap penipuan ulang karena tren naik sudah terbukti, meski harga masuk sedikit lebih tinggi sehingga net return agak lebih moderat.',
        actionGuidance:
          'Cocok untuk profil konservatif; pastikan jarak stop-loss tetap masuk akal.',
        linkedTheoryId: 'theory-0831',
        impactProfile: {
          baseForwardTrajectoryPct: [0.8, 1.7, 2.6, 3.5, 4.4, 5.2, 6.0, 6.9, 7.6, 8.4],
          liquiditySensitivity: 0.3,
          emotionSensitivity: -0.1,
          baseSlippagePct: 0.25,
          disciplineScore: 84,
        },
      },
      {
        id: 'sh-act-hesitate',
        code: 'C',
        label: 'Ragu Tanpa Aksi: Menunggu harga kembali naik ke Rp4.350 baru berani mengejar',
        stance: 'hesitate',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Mengejar setelah harga sudah melesat +12% dari ekor B09 membuat rasio risk/reward berbalik buruk dan rentan terkena profit-taking jangka pendek.',
        actionGuidance:
          'Jangan kejar reli yang sudah jauh dari titik invalidasi; tunggu konsolidasi baru.',
        linkedTheoryId: 'theory-0421',
        impactProfile: {
          baseForwardTrajectoryPct: [-0.8, -1.6, -0.9, -1.9, -2.4, -1.5, -2.2, -1.4, -0.8, 0.4],
          liquiditySensitivity: 0.55,
          emotionSensitivity: 0.45,
          baseSlippagePct: 0.5,
          disciplineScore: 48,
        },
      },
      {
        id: 'sh-act-impulsive',
        code: 'D',
        label: 'Panik Jual / Short di Dasar: Market sell saat B09 menyentuh Rp3.880 tanpa menunggu close',
        stance: 'impulsive',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menjual dengan market order tepat di lubang likuiditas menelan slippage terburuk sekaligus kehilangan pantulan cepat.',
        actionGuidance:
          'Jangan pernah eksekusi panic market sell di tengah lonjakan ekor; tunggu konfirmasi penutupan sesi.',
        linkedTheoryId: 'theory-0401',
        impactProfile: {
          baseForwardTrajectoryPct: [-2.4, -4.2, -5.8, -6.9, -8.1, -9.0, -9.8, -10.6, -11.4, -12.0],
          liquiditySensitivity: 1.2,
          emotionSensitivity: 1.15,
          baseSlippagePct: 1.15,
          disciplineScore: 15,
        },
      },
    ],
    playbookChecklist: [
      {
        id: 'sh-chk-1',
        order: 1,
        actionTitle: 'Cek apakah ekor bawah ditutup kembali di atas area support',
        howToVerify: 'Lihat rasio body vs lower wick >= 1:2 dan posisi close > support.',
        whyRequired: 'Membedakan shakeout institusi dari breakdown struktural yang berlanjut turun.',
      },
      {
        id: 'sh-chk-2',
        order: 2,
        actionTitle: 'Konfirmasi lonjakan volume absorpsi minimal 1,8× rata-rata',
        howToVerify: 'Volume relatif bar sweep > 180% menandakan perpindahan barang besar.',
        whyRequired: 'Tanpa volume tinggi, pantulan sering lemah dan mudah ditembus ulang.',
      },
      {
        id: 'sh-chk-3',
        order: 3,
        actionTitle: 'Gunakan limit order bertahap, hindari market hajar kanan/kiri',
        howToVerify: 'Pasang antrean limit dekat harga reclaim atau re-test 50% wick.',
        whyRequired: 'Menghemat biaya spread/slippage saat buku order sedang bergejolak.',
      },
      {
        id: 'sh-chk-4',
        order: 4,
        actionTitle: 'Kunci titik invalidasi di bawah harga terendah ekor (low B09)',
        howToVerify: 'Hitung ukuran posisi agar rugi maksimal <= 1%–1,5% modal.',
        whyRequired: 'Bila ternyata bukan spring, kerugian tetap terbatasi secara matematis.',
      },
    ],
  },
  {
    id: 'anatomy-falling-knife-value-trap',
    title: 'Falling Knife vs Value Trap (Jebakan Anchoring Harga Lama)',
    shortTitle: 'Falling Knife & Value Trap',
    patternBadgeText: 'Pola Lower-High Beruntun · Volume Jual Tinggi',
    behaviorSummaryText: 'Anchoring Puncak Lama + Disposition Menahan Rugi',
    sectorContext: 'Emiten Siklikal/Ritel Dengan Penurunan Laba',
    difficulty: 'PEMULA',
    accentHex: '#dc2626',
    keyQuestionWhy:
      'Mengapa saham yang sudah turun -50% sering kali terus jatuh -40% lagi meski terlihat "murah"?',
    keyAnswerAction:
      'Jangan pakai harga puncak historis sebagai patokan murah; tunggu pembalikan estimasi laba & struktur higher-low terkonfirmasi sebelum membeli.',
    referenceLevelPrice: 2000,
    referenceLevelLabel: 'Jangkar Harga Beli Lama Rp2.000',
    defaultImpactParams: {
      liquidityDepthPct: 55,
      crowdEmotionPct: 75,
    },
    relatedTheoryIds: [
      'theory-0421', // Heuristik & Anchoring Bias
      'theory-0411', // Disposition Effect
      'theory-0001', // Margin of Safety
      'theory-0201', // Teori Dow & Struktur Tren
      'theory-0401', // Prospect Theory
    ],
    bars: [
      { barIndex: 1, label: 'B01', open: 2080, high: 2120, low: 2000, close: 2020, volumeRel: 110 },
      { barIndex: 2, label: 'B02', open: 2020, high: 2040, low: 1890, close: 1910, volumeRel: 135 },
      { barIndex: 3, label: 'B03', open: 1910, high: 1940, low: 1780, close: 1800, volumeRel: 150 },
      { barIndex: 4, label: 'B04', open: 1800, high: 1860, low: 1760, close: 1840, volumeRel: 115 },
      { barIndex: 5, label: 'B05', open: 1840, high: 1850, low: 1690, close: 1700, volumeRel: 160 },
      { barIndex: 6, label: 'B06', open: 1700, high: 1720, low: 1550, close: 1570, volumeRel: 175 },
      { barIndex: 7, label: 'B07', open: 1570, high: 1640, low: 1540, close: 1610, volumeRel: 105 },
      { barIndex: 8, label: 'B08', open: 1610, high: 1620, low: 1460, close: 1480, volumeRel: 165 },
      { barIndex: 9, label: 'B09', open: 1480, high: 1500, low: 1340, close: 1360, volumeRel: 185 },
      { barIndex: 10, label: 'B10', open: 1360, high: 1410, low: 1290, close: 1320, volumeRel: 140 },
      { barIndex: 11, label: 'B11', open: 1320, high: 1350, low: 1180, close: 1200, volumeRel: 190 },
      { barIndex: 12, label: 'B12', open: 1200, high: 1260, low: 1160, close: 1220, volumeRel: 125 },
      { barIndex: 13, label: 'B13', open: 1220, high: 1230, low: 1080, close: 1100, volumeRel: 170 },
      { barIndex: 14, label: 'B14', open: 1100, high: 1130, low: 990, close: 1020, volumeRel: 195 },
    ],
    causalSteps: [
      {
        id: 'fk-step-1',
        stepOrder: 1,
        stageTag: 'Pola Teramati',
        title: 'Struktur Lower-High & Lower-Low Tanpa Dasar Stabil',
        shortLabel: 'Tren Turun Aktif',
        highlightBarStart: 1,
        highlightBarEnd: 6,
        whyItHappens:
          'Setiap pantulan lemah (B04, B07) langsung gagal mencetak puncak baru dan berlanjut menembus lembah sebelumnya disertai volume jual lebih tebal daripada volume pantulan.',
        microOrPsychDriver:
          'Teori Dow menegaskan tren turun masih utuh selama belum terbentuk higher-low dan higher-high.',
        visualCueOnChart: 'B01–B06 membentuk tangga turun tajam tanpa base akumulasi mendatar.',
        linkedTheoryId: 'theory-0201',
      },
      {
        id: 'fk-step-2',
        stepOrder: 2,
        stageTag: 'Psikologi & Insentif',
        title: 'Jebakan Anchoring Harga Lama & Averaging Down Prematur',
        shortLabel: 'Anchoring Puncak',
        highlightBarStart: 6,
        highlightBarEnd: 10,
        whyItHappens:
          'Investor terikat pada harga lama Rp2.000 sehingga mengira Rp1.500 atau Rp1.300 "otomatis murah", padahal nilai intrinsik perusahaan ikut turun akibat erosi margin laba.',
        microOrPsychDriver:
          'Heuristik Anchoring + Disposition Effect membuat ritel menambah modal ke posisi rugi demi menurunkan rata-rata.',
        visualCueOnChart: 'Setiap pantulan kecil B07 dan B10 memicu ritel masuk menyumbang likuiditas bagi penjual.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'fk-step-3',
        stepOrder: 3,
        stageTag: 'Mekanika Reaksi Harga',
        title: 'Tekanan Distribusi Berulang & De-rating Fundamental',
        shortLabel: 'Erosi Laba',
        highlightBarStart: 9,
        highlightBarEnd: 14,
        whyItHappens:
          'Saat laporan kuartalan mengonfirmasi penurunan laba, investor institusi mengurangi bobot secara sistematis pada tiap pantulan kecil, menyebabkan harga jatuh -50% lebih lanjut.',
        microOrPsychDriver:
          'Revisi laba ke bawah memicu pasokan saham jangka panjang jauh melampaui daya beli ritel.',
        visualCueOnChart: 'B09–B14 mencetak lembah beruntun ke Rp1.020 dengan volume distribusi persisten.',
        linkedTheoryId: 'theory-0411',
      },
      {
        id: 'fk-step-4',
        stepOrder: 4,
        stageTag: 'Tindakan Tepat',
        title: 'Hentikan Averaging Down & Tunggu Konfirmasi Base + Katalis',
        shortLabel: 'Playbook Aksi',
        highlightBarStart: 12,
        highlightBarEnd: 14,
        whyItHappens:
          'Tindakan penyelamat adalah mengevaluasi ulang nilai wajar dari arus kas terbaru, membatasi rugi bila tesis fundamental rusak, dan baru masuk jika harga membentuk base datar + higher-low.',
        microOrPsychDriver:
          'Margin of Safety dihitung dari arus kas masa depan, bukan persentase diskon dari puncak lama.',
        visualCueOnChart: 'Hindari tangkap pisau selama kemiringan harga & revisi laba masih negatif.',
        linkedTheoryId: 'theory-0001',
      },
    ],
    actions: [
      {
        id: 'fk-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Tahan kas, reset jangkar valuasi & tunggu struktur base higher-low',
        stance: 'playbook',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menjaga kas bebas dari erosi tambahan selama gelombang penurunan berlanjut, sekaligus siap masuk hanya ketika fundamental dan struktur harga pulih.',
        actionGuidance:
          'Hitung ulang DCF/laba normalisasi dan terapkan checklist turnaround sebelum menyentuh saham ini.',
        linkedTheoryId: 'theory-0001',
        impactProfile: {
          baseForwardTrajectoryPct: [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.9, 2.2],
          liquiditySensitivity: 0.1,
          emotionSensitivity: -0.15,
          baseSlippagePct: 0.1,
          disciplineScore: 96,
        },
      },
      {
        id: 'fk-act-confirm',
        code: 'B',
        label: 'Pangkas Separuh Posisi Rugi: Kurangi risiko 50% sambil menunggu rilis kinerja kuartalan',
        stance: 'confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Mengurangi setengah beban kerugian bila penurunan berlanjut sambil memberi ruang evaluasi objektif tanpa tekanan psikologis penuh.',
        actionGuidance:
          'Tetapkan batas waktu/harga evaluasi ketat untuk sisa 50% posisi.',
        linkedTheoryId: 'theory-0411',
        impactProfile: {
          baseForwardTrajectoryPct: [-0.9, -1.6, -2.2, -2.8, -3.1, -3.3, -3.5, -3.6, -3.4, -3.2],
          liquiditySensitivity: 0.35,
          emotionSensitivity: 0.15,
          baseSlippagePct: 0.25,
          disciplineScore: 76,
        },
      },
      {
        id: 'fk-act-hesitate',
        code: 'C',
        label: 'Diam Menunggu Impas: Hold 100% tanpa cut-loss karena tidak mau merealisasikan rugi',
        stance: 'hesitate',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Loss aversion membekukan portofolio di aset yang terus kehilangan nilai sementara modal terkunci dari peluang sehat.',
        actionGuidance:
          'Tanyakan: "Apakah saya masih mau membeli saham ini di harga hari ini jika memegang uang tunai?"',
        linkedTheoryId: 'theory-0401',
        impactProfile: {
          baseForwardTrajectoryPct: [-2.1, -4.4, -6.2, -8.5, -10.2, -11.8, -13.0, -14.2, -15.1, -15.8],
          liquiditySensitivity: 0.55,
          emotionSensitivity: 0.65,
          baseSlippagePct: 0.35,
          disciplineScore: 34,
        },
      },
      {
        id: 'fk-act-impulsive',
        code: 'D',
        label: 'Averaging Down Agresif: Gandakan lot di Rp1.020 karena merasa sudah diskon 50%',
        stance: 'impulsive',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Melipatgandakan eksposur di tengah tren turun tanpa perbaikan laba membuat portofolio terpapar drawdown berat.',
        actionGuidance:
          'Jangan pernah averaging down pada saham yang mematahkan tesis fundamentalnya.',
        linkedTheoryId: 'theory-0421',
        impactProfile: {
          baseForwardTrajectoryPct: [-3.5, -7.2, -10.5, -13.8, -16.9, -19.5, -21.8, -23.9, -25.4, -26.8],
          liquiditySensitivity: 0.95,
          emotionSensitivity: 1.25,
          baseSlippagePct: 0.7,
          disciplineScore: 12,
        },
      },
    ],
    playbookChecklist: [
      {
        id: 'fk-chk-1',
        order: 1,
        actionTitle: 'Uji ulang tesis laba tanpa melihat harga beli lama',
        howToVerify: 'Bandingkan laba bersih & arus kas bebas 4 kuartal terakhir (TTM) vs tahun lalu.',
        whyRequired: 'Mencegah Anchoring Bias menyamarkan kerusakan fundamental.',
      },
      {
        id: 'fk-chk-2',
        order: 2,
        actionTitle: 'Syarat wajib: terbentuk base mendatar minimal 6–10 sesi',
        howToVerify: 'Tidak ada lower-low baru dan volatilitas harian mulai menyempit.',
        whyRequired: 'Memastikan tekanan jual institusional benar-benar mulai habis.',
      },
      {
        id: 'fk-chk-3',
        order: 3,
        actionTitle: 'Cek kesehatan utang & bunga (DER & Interest Coverage)',
        howToVerify: 'Interest coverage > 2,5× dan kas lancar menutup utang jatuh tempo 12 bulan.',
        whyRequired: 'Emiten berutang berat sulit pulih dan rawan right issue dilutif.',
      },
      {
        id: 'fk-chk-4',
        order: 4,
        actionTitle: 'Terapkan aturan "beli saat kekuatan baru muncul", bukan saat jatuh bebas',
        howToVerify: 'Tunggu higher-low dan penutupan di atas MA jangka pendek + volume naik.',
        whyRequired: 'Membeli konfirmasi jauh lebih aman daripada menebak dasar pisau jatuh.',
      },
    ],
  },
  {
    id: 'anatomy-bull-trap-fakeout',
    title: 'Bull Trap Breakout & Euforia Volume Palsu (Fakeout Resistance)',
    shortTitle: 'Bull Trap & Fakeout',
    patternBadgeText: 'Pola Breakout Gagal · Wick Atas Panjang',
    behaviorSummaryText: 'Confirmation Bias + Herding FOMO Mengejar Puncak',
    sectorContext: 'Saham Mid-Cap Berberita Positif Mendadak',
    difficulty: 'MENENGAH',
    accentHex: '#d97706',
    keyQuestionWhy:
      'Mengapa breakout yang tampak kuat dengan berita bagus justru berbalik anjlok menyeret pembeli FOMO?',
    keyAnswerAction:
      'Jangan langsung hajar kanan saat harga menyentuh resistensi di tengah hype berita; tunggu re-test bertahan atau konfirmasi penutupan tanpa penolakan ekor atas panjang.',
    referenceLevelPrice: 1500,
    referenceLevelLabel: 'Resistensi Breakout Rp1.500',
    defaultImpactParams: {
      liquidityDepthPct: 50,
      crowdEmotionPct: 80,
    },
    relatedTheoryIds: [
      'theory-0461', // Herding & Information Cascades
      'theory-0271', // Uji Statistik Pola Chart
      'theory-0831', // Order Flow & CVD
      'theory-0231', // Relative Strength Index (RSI)
      'theory-0421', // Anchoring
    ],
    bars: [
      { barIndex: 1, label: 'B01', open: 1320, high: 1360, low: 1300, close: 1350, volumeRel: 90 },
      { barIndex: 2, label: 'B02', open: 1350, high: 1410, low: 1340, close: 1400, volumeRel: 105 },
      { barIndex: 3, label: 'B03', open: 1400, high: 1480, low: 1390, close: 1460, volumeRel: 120 },
      { barIndex: 4, label: 'B04', open: 1460, high: 1500, low: 1430, close: 1450, volumeRel: 115 },
      { barIndex: 5, label: 'B05', open: 1450, high: 1470, low: 1400, close: 1420, volumeRel: 95 },
      { barIndex: 6, label: 'B06', open: 1420, high: 1490, low: 1410, close: 1475, volumeRel: 125 },
      { barIndex: 7, label: 'B07', open: 1475, high: 1620, low: 1470, close: 1515, volumeRel: 260 },
      { barIndex: 8, label: 'B08', open: 1515, high: 1540, low: 1440, close: 1455, volumeRel: 190 },
      { barIndex: 9, label: 'B09', open: 1455, high: 1480, low: 1380, close: 1400, volumeRel: 165 },
      { barIndex: 10, label: 'B10', open: 1400, high: 1420, low: 1320, close: 1340, volumeRel: 155 },
      { barIndex: 11, label: 'B11', open: 1340, high: 1360, low: 1270, close: 1290, volumeRel: 145 },
      { barIndex: 12, label: 'B12', open: 1290, high: 1310, low: 1220, close: 1240, volumeRel: 140 },
      { barIndex: 13, label: 'B13', open: 1240, high: 1270, low: 1190, close: 1210, volumeRel: 130 },
      { barIndex: 14, label: 'B14', open: 1210, high: 1230, low: 1150, close: 1170, volumeRel: 135 },
    ],
    causalSteps: [
      {
        id: 'bt-step-1',
        stepOrder: 1,
        stageTag: 'Pola Teramati',
        title: 'Uji Resistensi Berulang & Penumpukan Pesanan Breakout',
        shortLabel: 'Tembok Rp1.500',
        highlightBarStart: 3,
        highlightBarEnd: 6,
        whyItHappens:
          'Resistensi Rp1.500 terpantau luas oleh seluruh pelaku teknikal. Banyak trader menyiapkan buy-stop atau siap HAKA begitu angka Rp1.500 tertembus.',
        microOrPsychDriver:
          'Keseragaman level resistensi menciptakan lonjakan permintaan beli sesaat tepat di atas Rp1.500.',
        visualCueOnChart: 'B03–B06 tertahan rapi di bawah garis resistensi Rp1.500.',
        linkedTheoryId: 'theory-0271',
      },
      {
        id: 'bt-step-2',
        stepOrder: 2,
        stageTag: 'Psikologi & Insentif',
        title: 'Ledakan FOMO Berita & Penjualan Blok Distribusi',
        shortLabel: 'Fakeout & Hype',
        highlightBarStart: 7,
        highlightBarEnd: 7,
        whyItHappens:
          'Kabar positif mengundang arus beli ritel mengejar Rp1.620 di pagi hari. Pemegang posisi besar memanfaatkan likuiditas beli mendadak ini untuk menjual bersih di harga premium.',
        microOrPsychDriver:
          'Herding Cascade + Confirmation Bias membuat ritel mengabaikan divergensi indikator dan penolakan atas.',
        visualCueOnChart: 'B07 menyentuh Rp1.620 tetapi ditutup jauh di bawah puncak (Rp1.515) dengan wick atas lebar.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'bt-step-3',
        stepOrder: 3,
        stageTag: 'Mekanika Reaksi Harga',
        title: 'Gagal Bertahan di Atas Resistensi & Terkuncinya Pembeli Puncak',
        shortLabel: 'Balik Masuk Range',
        highlightBarStart: 8,
        highlightBarEnd: 11,
        whyItHappens:
          'Begitu harga turun kembali di bawah Rp1.500 pada B08, seluruh pembeli yang masuk di Rp1.520–Rp1.620 terjebak rugi dan memicu gelombang cut-loss susulan ke bawah.',
        microOrPsychDriver:
          'Arus dana kumulatif (CVD) melemah saat pembeli baru kehabisan tenaga beli.',
        visualCueOnChart: 'B08 menelan balik seluruh penguatan breakout, diikuti B09–B11 turun ke Rp1.290.',
        linkedTheoryId: 'theory-0831',
      },
      {
        id: 'bt-step-4',
        stepOrder: 4,
        stageTag: 'Tindakan Tepat',
        title: 'Tolak Kejar Ekor Atas; Tunggu Re-Test Bersih di Atas Rp1.500',
        shortLabel: 'Playbook Aksi',
        highlightBarStart: 7,
        highlightBarEnd: 9,
        whyItHappens:
          'Breakout sehat ditutup kokoh di sepertiga atas candle dan mampu bertahan di atas resistensi saat re-test. Jika wick atas mendominasi dan B08 gagal bertahan, keluar cepat menyelamatkan modal.',
        microOrPsychDriver:
          'Uji statistik breakout menuntut filter penutupan dan ketiadaan penolakan supply.',
        visualCueOnChart: 'Wick atas B07 + close B08 < Rp1.500 adalah sinyal batal mutlak.',
        linkedTheoryId: 'theory-0271',
      },
    ],
    actions: [
      {
        id: 'bt-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Tidak kejar spike B07; tunggu re-test bertahan > Rp1.500 (hasilnya skip)',
        stance: 'playbook',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Aturan menunggu re-test sukses membuat Anda lolos total dari perangkap fakeout B07–B08 sambil menghemat modal 100%.',
        actionGuidance:
          'Jika memiliki posisi lama dari Rp1.350, kurangi separuh di spike B07 dan pasang trailing stop ketat di Rp1.490.',
        linkedTheoryId: 'theory-0271',
        impactProfile: {
          baseForwardTrajectoryPct: [0.3, 0.5, 0.8, 1.0, 1.2, 1.4, 1.7, 2.0, 2.3, 2.6],
          liquiditySensitivity: 0.15,
          emotionSensitivity: -0.2,
          baseSlippagePct: 0.1,
          disciplineScore: 95,
        },
      },
      {
        id: 'bt-act-confirm',
        code: 'B',
        label: 'Cut-Loss Disiplin Cepat: Sempat coba posisi kecil namun langsung keluar saat B08 < Rp1.490',
        stance: 'confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Mengakui sinyal breakout gagal segera setelah harga masuk kembali ke kotak konsolidasi menjaga kerugian tetap mikro.',
        actionGuidance:
          'Terapkan stop berbasis struktur kotak konsolidasi tanpa menawar.',
        linkedTheoryId: 'theory-0831',
        impactProfile: {
          baseForwardTrajectoryPct: [-1.4, -1.3, -1.1, -0.9, -0.8, -0.6, -0.5, -0.3, -0.1, 0.2],
          liquiditySensitivity: 0.3,
          emotionSensitivity: 0.1,
          baseSlippagePct: 0.25,
          disciplineScore: 82,
        },
      },
      {
        id: 'bt-act-hesitate',
        code: 'C',
        label: 'Tahan Posisi Nyangkut: Hold pembelian Rp1.560 karena berita emiten katanya masih bagus',
        stance: 'hesitate',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Mengandalkan narasi berita ketika struktur harga jelas menolak breakout membuat modal tergerus perlahan ke Rp1.170.',
        actionGuidance:
          'Selalu pisahkan narasi berita dengan bukti aksi harga & order flow.',
        linkedTheoryId: 'theory-0231',
        impactProfile: {
          baseForwardTrajectoryPct: [-1.8, -3.6, -5.2, -7.0, -8.5, -10.0, -11.2, -12.4, -13.3, -14.1],
          liquiditySensitivity: 0.6,
          emotionSensitivity: 0.7,
          baseSlippagePct: 0.45,
          disciplineScore: 30,
        },
      },
      {
        id: 'bt-act-impulsive',
        code: 'D',
        label: 'Hajar Kanan Penuh (FOMO): Beli all-in di Rp1.590 saat berita viral lalu tambah lagi saat turun',
        stance: 'impulsive',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Menjadi pembeli terakhir di wick atas menanggung slippage beli plus tekanan jual berantai ke Rp1.170.',
        actionGuidance:
          'Jangan pernah masuk penuh saat jarak ke support validasi sudah melampaui 8%.',
        linkedTheoryId: 'theory-0461',
        impactProfile: {
          baseForwardTrajectoryPct: [-3.2, -6.5, -9.8, -12.5, -15.2, -17.6, -19.5, -21.2, -22.6, -24.0],
          liquiditySensitivity: 1.15,
          emotionSensitivity: 1.25,
          baseSlippagePct: 1.05,
          disciplineScore: 10,
        },
      },
    ],
    playbookChecklist: [
      {
        id: 'bt-chk-1',
        order: 1,
        actionTitle: 'Ukur panjang wick atas pada bar breakout',
        howToVerify: 'Wick atas > 40% dari total rentang candle menandakan tekanan jual agresif.',
        whyRequired: 'Breakout valid jarang menyisakan ekor penolakan atas yang panjang.',
      },
      {
        id: 'bt-chk-2',
        order: 2,
        actionTitle: 'Wajibkan 2 sesi penutupan di atas resistensi atau re-test sukses',
        howToVerify: 'Harga bertahan di atas garis resistensi selama sesi berikutnya dengan volume tenang.',
        whyRequired: 'Memfilter bull trap satu hari yang sering menjerat trader FOMO.',
      },
      {
        id: 'bt-chk-3',
        order: 3,
        actionTitle: 'Bandingkan divergensi RSI & arus beli-jual (CVD)',
        howToVerify: 'Pastikan harga baru diikuti kekuatan CVD baru, bukan melemah.',
        whyRequired: 'Volume tinggi tetapi CVD datar menandakan distribusi tersembunyi.',
      },
      {
        id: 'bt-chk-4',
        order: 4,
        actionTitle: 'Pasang batas keluar otomatis tepat di bawah batas atas kotak lama',
        howToVerify: 'Bila harga kembali ditutup di dalam range lama, tesis breakout gugur.',
        whyRequired: 'Mencegah kerugian breakout gagal berubah menjadi posisi nyangkut panjang.',
      },
    ],
  },
  {
    id: 'anatomy-window-dressing-rebalance',
    title: 'Window Dressing & Rebalancing Indeks Akhir Periode',
    shortTitle: 'Window Dressing & Rebalance',
    patternBadgeText: 'Pola Reli Akhir Periode + Reversal Awal Bulan',
    behaviorSummaryText: 'Insentif Pelaporan Dana + Aliran Pasif Free-Float',
    sectorContext: 'Konstituen Indeks Utama & Blue-Chip BEI',
    difficulty: 'PEMULA',
    accentHex: '#0284c7',
    keyQuestionWhy:
      'Mengapa saham indeks besar sering melesat di hari terakhir kuartal/tahun lalu melemah di minggu pertama bulan baru?',
    keyAnswerAction:
      'Pahami bahwa dorongan beli bersifat kalender/struktural sementara; gunakan untuk merealisasikan sebagian untung di puncak lonjakan alih-alih mengejar beli saat euforia tutup buku.',
    referenceLevelPrice: 5250,
    referenceLevelLabel: 'Rata-Rata Wajar Sebelum Tutup Buku Rp5.250',
    defaultImpactParams: {
      liquidityDepthPct: 75,
      crowdEmotionPct: 55,
    },
    relatedTheoryIds: [
      'theory-1531', // Pergerakan Free Float & Bobot Indeks
      'theory-0801', // Model Kyle Lambda
      'theory-0291', // Volume Profile & POC
      'theory-0461', // Herding
      'theory-0011', // Konsep Mr. Market
    ],
    bars: [
      { barIndex: 1, label: 'B01', open: 5180, high: 5240, low: 5150, close: 5210, volumeRel: 90 },
      { barIndex: 2, label: 'B02', open: 5210, high: 5270, low: 5190, close: 5250, volumeRel: 95 },
      { barIndex: 3, label: 'B03', open: 5250, high: 5310, low: 5220, close: 5290, volumeRel: 105 },
      { barIndex: 4, label: 'B04', open: 5290, high: 5380, low: 5280, close: 5360, volumeRel: 120 },
      { barIndex: 5, label: 'B05', open: 5360, high: 5480, low: 5350, close: 5460, volumeRel: 145 },
      { barIndex: 6, label: 'B06', open: 5460, high: 5620, low: 5450, close: 5600, volumeRel: 185 },
      { barIndex: 7, label: 'B07', open: 5600, high: 5790, low: 5580, close: 5760, volumeRel: 240 },
      { barIndex: 8, label: 'B08', open: 5740, high: 5760, low: 5610, close: 5630, volumeRel: 135 },
      { barIndex: 9, label: 'B09', open: 5630, high: 5650, low: 5490, close: 5510, volumeRel: 125 },
      { barIndex: 10, label: 'B10', open: 5510, high: 5530, low: 5380, close: 5410, volumeRel: 115 },
      { barIndex: 11, label: 'B11', open: 5410, high: 5440, low: 5310, close: 5340, volumeRel: 105 },
      { barIndex: 12, label: 'B12', open: 5340, high: 5380, low: 5270, close: 5300, volumeRel: 95 },
      { barIndex: 13, label: 'B13', open: 5300, high: 5340, low: 5240, close: 5290, volumeRel: 90 },
      { barIndex: 14, label: 'B14', open: 5290, high: 5360, low: 5260, close: 5330, volumeRel: 95 },
    ],
    causalSteps: [
      {
        id: 'wd-step-1',
        stepOrder: 1,
        stageTag: 'Pola Teramati',
        title: 'Akselerasi Tajam Menjelang Tanggal Tutup Buku & Rebalancing',
        shortLabel: 'Reli Tutup Buku',
        highlightBarStart: 4,
        highlightBarEnd: 7,
        whyItHappens:
          'Permintaan beli meningkat beruntun pada 3–4 hari terakhir kuartal hingga memuncak di sesi pre-closing B07 tanpa ada berita fundamental baru dari perusahaan.',
        microOrPsychDriver:
          'Tenggat pelaporan NAB reksa dana serta penyesuaian bobot indeks memaksa pembelian tepat waktu.',
        visualCueOnChart: 'B04–B07 menanjak cepat dari Rp5.290 ke Rp5.760 dengan volume memuncak 240%.',
        linkedTheoryId: 'theory-1531',
      },
      {
        id: 'wd-step-2',
        stepOrder: 2,
        stageTag: 'Psikologi & Insentif',
        title: 'Insentif Manajer Investasi & Kesalahpahaman Ritel',
        shortLabel: 'Insentif & FOMO',
        highlightBarStart: 6,
        highlightBarEnd: 7,
        whyItHappens:
          'Pengelola dana memoles tampilan portofolio akhir periode (*window dressing*), sementara ritel yang melihat kenaikan cepat B06–B07 mengira telah terjadi lonjakan fundamental permanen.',
        microOrPsychDriver:
          'Principal-Agent incentive pada dana kelolaan bertemu dengan Herding ritel jangka pendek.',
        visualCueOnChart: 'Harga menjauh +9,7% di atas rata-rata keseimbangan Rp5.250 hanya dalam 4 sesi.',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'wd-step-3',
        stepOrder: 3,
        stageTag: 'Mekanika Reaksi Harga',
        title: 'Kekosongan Pembeli Mekanis & Normalisasi Harga Awal Periode',
        shortLabel: 'Reversal Awal Bulan',
        highlightBarStart: 8,
        highlightBarEnd: 12,
        whyItHappens:
          'Begitu tanggal tutup buku/rebalancing lewat (B08), pesanan beli wajib menghilang sehingga tekanan jual wajar menarik harga kembali menuju Point of Control (Rp5.250–Rp5.300).',
        microOrPsychDriver:
          'Dampak sementara Kyle Lambda mengempis saat arus order satu arah berhenti.',
        visualCueOnChart: 'B08–B12 melandai kembali dari Rp5.760 ke Rp5.300.',
        linkedTheoryId: 'theory-0291',
      },
      {
        id: 'wd-step-4',
        stepOrder: 4,
        stageTag: 'Tindakan Tepat',
        title: 'Manfaatkan Lonjakan untuk Trim & Tunggu Normalisasi Jika Baru Masuk',
        shortLabel: 'Playbook Aksi',
        highlightBarStart: 7,
        highlightBarEnd: 13,
        whyItHappens:
          'Investor yang sudah memegang sejak awal dapat memangkas sebagian di B07 lalu membeli ulang lebih rendah saat normalisasi B12–B13, bukannya FOMO di hari tutup buku.',
        microOrPsychDriver:
          'Memahami Mr. Market musiman membantu mengoptimalkan timing rebalancing tanpa overtrading.',
        visualCueOnChart: 'Area Rp5.250–Rp5.300 (B12–B14) memberi entry yang jauh lebih sehat.',
        linkedTheoryId: 'theory-0011',
      },
    ],
    actions: [
      {
        id: 'wd-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Jangan kejar B07; trim 30% di spike & beli kembali saat normalisasi B12',
        stance: 'playbook',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Memanfaatkan aliran beli mekanis untuk realisasi harga tinggi dan menghindari kehabisan napas saat arus beli berhenti di awal bulan.',
        actionGuidance:
          'Pantau jadwal rebalancing indeks global/domestik & sesi pre-closing.',
        linkedTheoryId: 'theory-1531',
        impactProfile: {
          baseForwardTrajectoryPct: [0.9, 1.8, 2.5, 3.2, 3.8, 4.4, 5.1, 5.8, 6.4, 7.1],
          liquiditySensitivity: 0.2,
          emotionSensitivity: -0.15,
          baseSlippagePct: 0.12,
          disciplineScore: 94,
        },
      },
      {
        id: 'wd-act-confirm',
        code: 'B',
        label: 'Sabar Menunggu Konsolidasi: Tahan kas di B07 & baru masuk bertahap usai koreksi 5 sesi',
        stance: 'confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Menghindari pembelian di puncak musiman sehingga harga rata-rata masuk kembali sejajar dengan nilai wajar Rp5.300.',
        actionGuidance:
          'Gunakan Volume Profile POC sebagai jangkar batas beli ulang.',
        linkedTheoryId: 'theory-0291',
        impactProfile: {
          baseForwardTrajectoryPct: [0.4, 0.9, 1.4, 1.9, 2.4, 3.0, 3.5, 4.1, 4.7, 5.3],
          liquiditySensitivity: 0.2,
          emotionSensitivity: -0.05,
          baseSlippagePct: 0.15,
          disciplineScore: 86,
        },
      },
      {
        id: 'wd-act-hesitate',
        code: 'C',
        label: 'Hold Pasif Penuh: Tidak ikut FOMO beli tapi melewatkan kesempatan trim saat spike tinggi',
        stance: 'hesitate',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Masih relatif aman untuk investasi jangka panjang, namun kehilangan potensi selisih rebalancing sementara harga kembali turun ke awal.',
        actionGuidance:
          'Pertimbangkan aturan rebalancing pita persentase bobot portofolio.',
        linkedTheoryId: 'theory-0011',
        impactProfile: {
          baseForwardTrajectoryPct: [-1.2, -2.5, -3.6, -4.4, -4.8, -4.5, -3.9, -3.2, -2.6, -1.9],
          liquiditySensitivity: 0.25,
          emotionSensitivity: 0.2,
          baseSlippagePct: 0.2,
          disciplineScore: 60,
        },
      },
      {
        id: 'wd-act-impulsive',
        code: 'D',
        label: 'FOMO Pre-Closing (B07): Hajar kanan penuh di Rp5.760 karena mengira akan terus terbang',
        stance: 'impulsive',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Masuk tepat pada puncak permintaan mekanis membuat Anda menanggung kejatuhan normalisasi awal bulan.',
        actionGuidance:
          'Cek apakah lonjakan pre-closing bertepatan dengan tanggal rebalancing indeks sebelum membeli.',
        linkedTheoryId: 'theory-0461',
        impactProfile: {
          baseForwardTrajectoryPct: [-2.4, -4.5, -6.2, -7.4, -8.1, -7.9, -7.5, -7.1, -6.8, -6.4],
          liquiditySensitivity: 0.75,
          emotionSensitivity: 0.9,
          baseSlippagePct: 0.65,
          disciplineScore: 20,
        },
      },
    ],
    playbookChecklist: [
      {
        id: 'wd-chk-1',
        order: 1,
        actionTitle: 'Cocokkan tanggal reli dengan akhir kuartal atau efektif indeks',
        howToVerify: 'Lihat kalender tutup buku kuartalan & pengumuman rebalancing FTSE/MSCI/IDX.',
        whyRequired: 'Membedakan aliran beli kalender sementara dari katalis laba organik.',
      },
      {
        id: 'wd-chk-2',
        order: 2,
        actionTitle: 'Periksa ada-tidaknya keterbukaan informasi fundamental baru',
        howToVerify: 'Jika tak ada berita laba/ekspansi signifikan, reli kemungkinan bersifat aliran dana.',
        whyRequired: 'Mencegah narasi palsu menjustifikasi pembelian terlalu mahal.',
      },
      {
        id: 'wd-chk-3',
        order: 3,
        actionTitle: 'Gunakan aturan rebalancing parsial bila bobot emiten melampaui batas',
        howToVerify: 'Kunci 20%–30% kenaikan ekstrem lewat limit sell menjelang penutupan.',
        whyRequired: 'Mengamankan kas untuk membeli kembali saat awal bulan melemah.',
      },
      {
        id: 'wd-chk-4',
        order: 4,
        actionTitle: 'Tunggu 3–5 sesi awal periode baru sebelum entry baru',
        howToVerify: 'Biarkan antrean jual pasca-tutup buku reda mendekati area POC sebelumnya.',
        whyRequired: 'Menghindari membayar premi sementara pada puncak rebalancing.',
      },
    ],
  },
  {
    id: 'anatomy-liquidity-vacuum-spread',
    title: 'Liquidity Vacuum & Pelebaran Spread Saat Panik (Risiko Slippage)',
    shortTitle: 'Liquidity Vacuum & Spread',
    patternBadgeText: 'Pola Gap & Wick Lebar · Orderbook Tipis',
    behaviorSummaryText: 'Toksisitas Arus VPIN + Myopic Loss Aversion Panik',
    sectorContext: 'Saham Lapis Dua Saat Guncangan Makro Mendadak',
    difficulty: 'LANJUTAN',
    accentHex: '#7c3aed',
    keyQuestionWhy:
      'Mengapa saat panik tiba, harga saham lapis dua bisa melompat turun jauh lebih dalam daripada beritanya dan menelan slippage besar?',
    keyAnswerAction:
      'Jangan pernah kirim market sell/buy berukuran besar saat spread melebar dan VPIN tinggi; pecah pesanan memakai limit order di papan bid-offer dan tunggu meredanya badai volatilitas.',
    referenceLevelPrice: 900,
    referenceLevelLabel: 'Area Nilai Tengah Sebelum Guncangan Rp900',
    defaultImpactParams: {
      liquidityDepthPct: 35,
      crowdEmotionPct: 85,
    },
    relatedTheoryIds: [
      'theory-0861', // VPIN Toksisitas Arus
      'theory-0471', // Myopic Loss Aversion
      'theory-1511', // ARA / ARB
      'theory-0801', // Model Kyle Lambda
      'theory-0001', // Margin of Safety
    ],
    bars: [
      { barIndex: 1, label: 'B01', open: 910, high: 925, low: 895, close: 910, volumeRel: 95 },
      { barIndex: 2, label: 'B02', open: 910, high: 920, low: 890, close: 900, volumeRel: 90 },
      { barIndex: 3, label: 'B03', open: 900, high: 915, low: 885, close: 895, volumeRel: 88 },
      { barIndex: 4, label: 'B04', open: 895, high: 905, low: 850, close: 860, volumeRel: 145 },
      { barIndex: 5, label: 'B05', open: 840, high: 865, low: 760, close: 780, volumeRel: 230 },
      { barIndex: 6, label: 'B06', open: 760, high: 810, low: 690, close: 720, volumeRel: 260 },
      { barIndex: 7, label: 'B07', open: 720, high: 790, low: 675, close: 765, volumeRel: 210 },
      { barIndex: 8, label: 'B08', open: 765, high: 825, low: 730, close: 805, volumeRel: 175 },
      { barIndex: 9, label: 'B09', open: 805, high: 845, low: 775, close: 825, volumeRel: 140 },
      { barIndex: 10, label: 'B10', open: 825, high: 860, low: 805, close: 845, volumeRel: 120 },
      { barIndex: 11, label: 'B11', open: 845, high: 870, low: 820, close: 855, volumeRel: 105 },
      { barIndex: 12, label: 'B12', open: 855, high: 880, low: 835, close: 870, volumeRel: 100 },
      { barIndex: 13, label: 'B13', open: 870, high: 895, low: 850, close: 880, volumeRel: 95 },
      { barIndex: 14, label: 'B14', open: 880, high: 905, low: 865, close: 890, volumeRel: 92 },
    ],
    causalSteps: [
      {
        id: 'lv-step-1',
        stepOrder: 1,
        stageTag: 'Pola Teramati',
        title: 'Gap Bawah & Rentang Lilin Melebar Ekstrem (B05–B06)',
        shortLabel: 'Gap & Wick Ekstrem',
        highlightBarStart: 4,
        highlightBarEnd: 6,
        whyItHappens:
          'Harga melompat turun dari Rp895 menuju Rp690 dengan rentang intraday hingga 16% karena penyedia likuiditas menarik antrean bid sementara.',
        microOrPsychDriver:
          'Ketika ketidakseimbangan arus pesanan (VPIN) melonjak, market maker melebarkan spread atau mundur untuk menghindari kerugian seleksi buruk.',
        visualCueOnChart: 'B05–B06 menunjukkan candle berjarak jauh dengan ekor panjang & volume meledak.',
        linkedTheoryId: 'theory-0861',
      },
      {
        id: 'lv-step-2',
        stepOrder: 2,
        stageTag: 'Psikologi & Insentif',
        title: 'Myopic Loss Aversion Memicu Market Order Panik',
        shortLabel: 'Jual Panik Ritel',
        highlightBarStart: 5,
        highlightBarEnd: 6,
        whyItHappens:
          'Menatap layar setiap menit saat pasar merah memicu rasa sakit psikologis intens sehingga ritel memilih jual paksa harga pasar ("yang penting keluar sekarang") tanpa melihat tipisnya antrean bid.',
        microOrPsychDriver:
          'Myopic Loss Aversion memaksa konversi volatilitas sesaat menjadi kerugian permanen di harga terburuk.',
        visualCueOnChart: 'Penjualan panik menghantam antrean bid tipis hingga ke Rp675–Rp690.',
        linkedTheoryId: 'theory-0471',
      },
      {
        id: 'lv-step-3',
        stepOrder: 3,
        stageTag: 'Mekanika Reaksi Harga',
        title: 'Dampak Kyle Lambda & Pemulihan Spread Pasca-Badai',
        shortLabel: 'Pulihnya Orderbook',
        highlightBarStart: 7,
        highlightBarEnd: 11,
        whyItHappens:
          'Pada saham tipis (Kyle Lambda tinggi), volume kecil menggeser harga besar. Begitu aksi jual paksa mereda (B07–B08), penyedia likuiditas kembali masuk dan harga cepat memantul ke Rp845–Rp870.',
        microOrPsychDriver:
          'Normalisasi spread & meredanya toksisitas VPIN mengembalikan keseimbangan harga.',
        visualCueOnChart: 'B07–B11 pulih bertahap dari Rp675 menuju Rp855 seiring penyempitan rentang harian.',
        linkedTheoryId: 'theory-0801',
      },
      {
        id: 'lv-step-4',
        stepOrder: 4,
        stageTag: 'Tindakan Tepat',
        title: 'Wajib Limit Order Terpecah & Patokan Margin of Safety',
        shortLabel: 'Playbook Aksi',
        highlightBarStart: 6,
        highlightBarEnd: 10,
        whyItHappens:
          'Baik untuk keluar defensif maupun beli diskon, eksekusi terpecah via limit order menjaga harga rata-rata bebas dari potongan slippage ekstrem.',
        microOrPsychDriver:
          'Disiplin mikrostruktur + perlindungan batas ARA/ARB menghindarkan jebakan eksekusi.',
        visualCueOnChart: 'Eksekusi tenang pasca stabilisasi B08 menjaga selisih bersih lebih dari +12%.',
        linkedTheoryId: 'theory-1511',
      },
    ],
    actions: [
      {
        id: 'lv-act-playbook',
        code: 'A',
        label: 'Playbook Disiplin: Tolak market order saat panik; pakai limit order bertahap usai spread menyempit',
        stance: 'playbook',
        outcome: 'optimal',
        whyOutcomeOccurs:
          'Menghindari dampak harga Kyle Lambda saat buku order kosong dan mengeksekusi hanya ketika likuiditas kembali pulih.',
        actionGuidance:
          'Batasi maksimal lot per antrean <= 5%–10% volume menit berjalan.',
        linkedTheoryId: 'theory-0801',
        impactProfile: {
          baseForwardTrajectoryPct: [1.5, 3.1, 4.6, 6.0, 7.2, 8.3, 9.4, 10.2, 11.0, 11.8],
          liquiditySensitivity: 0.18,
          emotionSensitivity: -0.2,
          baseSlippagePct: 0.15,
          disciplineScore: 96,
        },
      },
      {
        id: 'lv-act-confirm',
        code: 'B',
        label: 'Tahan Posisi & Jeda Layar: Tidak menambah atau menjual selama B05–B07, evaluasi di B09',
        stance: 'confirm',
        outcome: 'prudent',
        whyOutcomeOccurs:
          'Mengendalikan Myopic Loss Aversion dengan tidak menyentuh tombol panik saat spread melebar memberi pemulihan alami.',
        actionGuidance:
          'Cocok selama tesis fundamental emiten tidak tersentuh guncangan langsung.',
        linkedTheoryId: 'theory-0471',
        impactProfile: {
          baseForwardTrajectoryPct: [0.9, 2.0, 3.1, 4.0, 4.8, 5.6, 6.2, 6.9, 7.4, 8.0],
          liquiditySensitivity: 0.25,
          emotionSensitivity: -0.05,
          baseSlippagePct: 0.2,
          disciplineScore: 85,
        },
      },
      {
        id: 'lv-act-hesitate',
        code: 'C',
        label: 'Beli Sekaligus Pakai Market Order Saat Spread Masih Lebar (B06)',
        stance: 'hesitate',
        outcome: 'risky',
        whyOutcomeOccurs:
          'Meski arah beli benar, eksekusi market order di tengah spread lebar langsung memotong keuntungan awal secara signifikan.',
        actionGuidance:
          'Selalu periksa persentase jarak bid-offer sebelum menekan beli/jual.',
        linkedTheoryId: 'theory-0861',
        impactProfile: {
          baseForwardTrajectoryPct: [-1.1, -0.4, 0.4, 1.0, 1.5, 2.1, 2.5, 3.0, 3.4, 3.8],
          liquiditySensitivity: 0.85,
          emotionSensitivity: 0.45,
          baseSlippagePct: 0.95,
          disciplineScore: 46,
        },
      },
      {
        id: 'lv-act-impulsive',
        code: 'D',
        label: 'Panic Market Sell Penuh di Antrean Tipis B06 (Rp690) Karena Panik Layar Merah',
        stance: 'impulsive',
        outcome: 'trap',
        whyOutcomeOccurs:
          'Pesanan jual besar menyapu bid hingga dasar kekosongan likuiditas, mengunci rugi terburuk plus slippage terparah.',
        actionGuidance:
          'Gunakan aturan cooldown 15 menit saat volatilitas meledak sebelum menekan order apa pun.',
        linkedTheoryId: 'theory-0471',
        impactProfile: {
          baseForwardTrajectoryPct: [-3.8, -6.4, -8.8, -10.9, -12.6, -14.1, -15.3, -16.4, -17.2, -18.0],
          liquiditySensitivity: 1.35,
          emotionSensitivity: 1.25,
          baseSlippagePct: 1.4,
          disciplineScore: 10,
        },
      },
    ],
    playbookChecklist: [
      {
        id: 'lv-chk-1',
        order: 1,
        actionTitle: 'Ukur lebar spread Bid-Ask sebelum mengirim pesanan',
        howToVerify: 'Jika jarak bid ke offer > 2–3 tik normal (atau > 1,5%), tunda market order.',
        whyRequired: 'Mencegah hilangnya modal seketika hanya karena biaya dampak likuiditas.',
      },
      {
        id: 'lv-chk-2',
        order: 2,
        actionTitle: 'Periksa kedalaman 5 lapis papan Bid & Offer',
        howToVerify: 'Pastikan ukuran lot Anda tidak lebih besar dari total 3 lapis antrean teratas.',
        whyRequired: 'Order terlalu besar di buku tipis memicu slippage berantai (Kyle Lambda).',
      },
      {
        id: 'lv-chk-3',
        order: 3,
        actionTitle: 'Aktifkan cooldown emosional & verifikasi fundamental cepat',
        howToVerify: 'Tanya apakah kabar berdampak permanen ke laba 2 tahun ke depan atau sekadar panik makro.',
        whyRequired: 'Menghentikan reaksi refleks Myopic Loss Aversion.',
      },
      {
        id: 'lv-chk-4',
        order: 4,
        actionTitle: 'Eksekusi hanya via Limit Order bertahap (Slicing)',
        howToVerify: 'Pecah pesanan menjadi 3–4 bagian kecil seiring spread kembali normal.',
        whyRequired: 'Mempertahankan kontrol penuh atas harga eksekusi bersih.',
      },
    ],
  },
];

export function getAnatomyCaseById(id: string): PhenomenonAnatomyCase {
  return ANATOMY_PHENOMENON_CASES.find((c) => c.id === id) ?? ANATOMY_PHENOMENON_CASES[0];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Simulates forward payoff, execution slippage cost, drawdown, and behavioral edge
 * for a chosen action under user-adjustable liquidity depth and crowd emotion parameters.
 */
export function simulateAnatomyActionImpact(
  anatomyCase: PhenomenonAnatomyCase,
  actionId: string | null,
  params: AnatomyImpactParams
): AnatomyActionImpactResult {
  const optimalAction =
    anatomyCase.actions.find((a) => a.outcome === 'optimal') ?? anatomyCase.actions[0];
  const trapAction =
    anatomyCase.actions.find((a) => a.outcome === 'trap') ??
    anatomyCase.actions[anatomyCase.actions.length - 1];
  const selectedAction =
    anatomyCase.actions.find((a) => a.id === actionId) ?? optimalAction;

  const liquidityThinness = clamp((100 - params.liquidityDepthPct) / 80, 0, 1); // 0 = deep, 1 = very thin
  const crowdEmotionHeat = clamp((params.crowdEmotionPct - 20) / 80, 0, 1); // 0 = calm, 1 = extreme panic/FOMO

  const computePath = (act: AnatomyActionOption) => {
    const slippagePct =
      Math.round(
        (act.impactProfile.baseSlippagePct *
          (1 + liquidityThinness * 1.45 * act.impactProfile.liquiditySensitivity + crowdEmotionHeat * 0.45)) *
          100
      ) / 100;

    let minCumulative = 0;
    let maxPeak = 0;
    let maxDd = 0;

    const series = act.impactProfile.baseForwardTrajectoryPct.map((basePt, idx) => {
      const progressRatio = (idx + 1) / act.impactProfile.baseForwardTrajectoryPct.length;
      const emotionAdjust =
        act.impactProfile.emotionSensitivity < 0
          ? -act.impactProfile.emotionSensitivity * crowdEmotionHeat * 2.8 * progressRatio
          : -act.impactProfile.emotionSensitivity * crowdEmotionHeat * 4.2 * progressRatio;

      const liqAdjust =
        act.stance === 'impulsive' || act.stance === 'hesitate'
          ? -liquidityThinness * act.impactProfile.liquiditySensitivity * 2.4 * progressRatio
          : 0;

      const netVal = Math.round((basePt + emotionAdjust + liqAdjust - slippagePct) * 10) / 10;
      if (netVal > maxPeak) maxPeak = netVal;
      if (netVal < minCumulative) minCumulative = netVal;
      const ddFromPeak = Math.max(0, maxPeak - netVal, -netVal);
      if (ddFromPeak > maxDd) maxDd = ddFromPeak;
      return netVal;
    });

    return {
      series,
      slippagePct,
      finalNetReturnPct: series[series.length - 1] ?? 0,
      maxDrawdownPct: Math.round(maxDd * 10) / 10,
    };
  };

  const selectedSim = computePath(selectedAction);
  const optimalSim = computePath(optimalAction);
  const trapSim = computePath(trapAction);

  const forwardSteps: AnatomyForwardStep[] = selectedSim.series.map((val, idx) => ({
    step: idx + 1,
    label: `+S${String(idx + 1).padStart(2, '0')}`,
    selectedReturnPct: val,
    optimalReturnPct: optimalSim.series[idx] ?? val,
    trapReturnPct: trapSim.series[idx] ?? val,
  }));

  const baseTrapProb =
    selectedAction.outcome === 'optimal'
      ? 14
      : selectedAction.outcome === 'prudent'
        ? 24
        : selectedAction.outcome === 'risky'
          ? 64
          : 88;
  const trapProbabilityPct = Math.round(
    clamp(baseTrapProb + crowdEmotionHeat * 10 + liquidityThinness * 8 - (selectedAction.outcome === 'optimal' ? 6 : 0), 8, 97)
  );

  const effectiveRisk = Math.max(1.2, selectedSim.maxDrawdownPct);
  const riskRewardRatio =
    selectedSim.finalNetReturnPct <= 0
      ? 0.1
      : Math.round((selectedSim.finalNetReturnPct / effectiveRisk) * 100) / 100;

  return {
    selectedAction,
    optimalAction,
    trapAction,
    forwardSteps,
    netReturnPct: selectedSim.finalNetReturnPct,
    optimalNetReturnPct: optimalSim.finalNetReturnPct,
    trapNetReturnPct: trapSim.finalNetReturnPct,
    slippageCostPct: selectedSim.slippagePct,
    trapSlippageCostPct: trapSim.slippagePct,
    maxDrawdownPct: selectedSim.maxDrawdownPct,
    trapProbabilityPct,
    riskRewardRatio,
    playbookEdgePct: Math.round((optimalSim.finalNetReturnPct - trapSim.finalNetReturnPct) * 10) / 10,
  };
}

export function createDefaultAnatomyLabState(): AnatomyLabLocalState {
  const now = new Date().toISOString();
  const cases: Record<string, AnatomyCaseProgress> = {};
  for (const c of ANATOMY_PHENOMENON_CASES) {
    cases[c.id] = {
      caseId: c.id,
      activeCausalStepOrder: 1,
      visitedCausalStepOrders: [1],
      selectedActionId: null,
      impactParams: { ...c.defaultImpactParams },
      checkedPlaybookIds: [],
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeCaseId: ANATOMY_PHENOMENON_CASES[0].id,
    cases,
    updatedAtIso: now,
  };
}

export function loadAnatomyLabState(): AnatomyLabLocalState {
  const fallback = createDefaultAnatomyLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(ANATOMY_LAB_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AnatomyLabLocalState>;
    const merged: Record<string, AnatomyCaseProgress> = { ...fallback.cases };
    if (parsed.cases && typeof parsed.cases === 'object') {
      for (const c of ANATOMY_PHENOMENON_CASES) {
        const entry = parsed.cases[c.id];
        if (entry && typeof entry === 'object') {
          const validOrder =
            entry.activeCausalStepOrder === 1 ||
            entry.activeCausalStepOrder === 2 ||
            entry.activeCausalStepOrder === 3 ||
            entry.activeCausalStepOrder === 4
              ? entry.activeCausalStepOrder
              : 1;
          merged[c.id] = {
            caseId: c.id,
            activeCausalStepOrder: validOrder,
            visitedCausalStepOrders: Array.isArray(entry.visitedCausalStepOrders)
              ? entry.visitedCausalStepOrders.filter((n) => n >= 1 && n <= 4)
              : [1],
            selectedActionId:
              typeof entry.selectedActionId === 'string' &&
              c.actions.some((a) => a.id === entry.selectedActionId)
                ? entry.selectedActionId
                : null,
            impactParams: {
              liquidityDepthPct:
                typeof entry.impactParams?.liquidityDepthPct === 'number'
                  ? clamp(entry.impactParams.liquidityDepthPct, 20, 100)
                  : c.defaultImpactParams.liquidityDepthPct,
              crowdEmotionPct:
                typeof entry.impactParams?.crowdEmotionPct === 'number'
                  ? clamp(entry.impactParams.crowdEmotionPct, 20, 100)
                  : c.defaultImpactParams.crowdEmotionPct,
            },
            checkedPlaybookIds: Array.isArray(entry.checkedPlaybookIds)
              ? entry.checkedPlaybookIds.filter((id) =>
                  c.playbookChecklist.some((p) => p.id === id)
                )
              : [],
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

export function saveAnatomyLabState(state: AnatomyLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ANATOMY_LAB_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota safely
  }
}

export function setAnatomyActiveCausalStep(
  state: AnatomyLabLocalState,
  caseId: string,
  stepOrder: 1 | 2 | 3 | 4
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultAnatomyLabState().cases[c.id];
  const visitedSet = new Set<number>(existing.visitedCausalStepOrders);
  visitedSet.add(stepOrder);
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        activeCausalStepOrder: stepOrder,
        visitedCausalStepOrders: [...visitedSet].sort((a, b) => a - b),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveAnatomyLabState(next);
  return next;
}

export function recordAnatomyActionChoice(
  state: AnatomyLabLocalState,
  caseId: string,
  actionId: string
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultAnatomyLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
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
  saveAnatomyLabState(next);
  return next;
}

export function updateAnatomyImpactParams(
  state: AnatomyLabLocalState,
  caseId: string,
  patch: Partial<AnatomyImpactParams>
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultAnatomyLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        impactParams: {
          liquidityDepthPct: clamp(
            patch.liquidityDepthPct ?? existing.impactParams.liquidityDepthPct,
            20,
            100
          ),
          crowdEmotionPct: clamp(
            patch.crowdEmotionPct ?? existing.impactParams.crowdEmotionPct,
            20,
            100
          ),
        },
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveAnatomyLabState(next);
  return next;
}

export function toggleAnatomyPlaybookItem(
  state: AnatomyLabLocalState,
  caseId: string,
  itemId: string
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultAnatomyLabState().cases[c.id];
  const hasItem = existing.checkedPlaybookIds.includes(itemId);
  const nextChecked = hasItem
    ? existing.checkedPlaybookIds.filter((id) => id !== itemId)
    : [...existing.checkedPlaybookIds, itemId];
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        ...existing,
        checkedPlaybookIds: nextChecked,
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveAnatomyLabState(next);
  return next;
}

export function updateAnatomyReflection(
  state: AnatomyLabLocalState,
  caseId: string,
  note: string
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const existing = state.cases[c.id] ?? createDefaultAnatomyLabState().cases[c.id];
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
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
  saveAnatomyLabState(next);
  return next;
}

export function resetAnatomyCase(
  state: AnatomyLabLocalState,
  caseId: string
): AnatomyLabLocalState {
  const c = getAnatomyCaseById(caseId);
  const now = new Date().toISOString();
  const next: AnatomyLabLocalState = {
    ...state,
    cases: {
      ...state.cases,
      [c.id]: {
        caseId: c.id,
        activeCausalStepOrder: 1,
        visitedCausalStepOrders: [1],
        selectedActionId: null,
        impactParams: { ...c.defaultImpactParams },
        checkedPlaybookIds: [],
        reflectionNote: '',
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveAnatomyLabState(next);
  return next;
}
