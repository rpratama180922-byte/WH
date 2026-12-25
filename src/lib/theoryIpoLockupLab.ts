export type IpoDecisionOutcome = 'optimal' | 'prudent' | 'risky' | 'trap';
export type IpoVerdict = 'jebakan_hype' | 'waspada_unlock' | 'koreksi_sehat';
export type IpoLimitStatus = 'normal' | 'ARA' | 'ARB' | 'UNLOCK';

export interface IpoLockupParams {
  /** Effective public free float (%) — lower float magnifies both ARA spike and downside cascade */
  freeFloatPct: number;
  /** Lock-up selling / warrant dilution pressure (0..100%) */
  unlockPressurePct: number;
}

export interface IpoPeriodData {
  periodIndex: number;
  label: string;
  basePrice: number;
  fairValue: number;
  tradableSupplyPct: number;
  unlockDeltaPct: number;
  limitStatus: IpoLimitStatus;
  supplyNote: string;
  eventTag?: string;
}

export interface IpoCausalStep {
  id: string;
  stepOrder: 1 | 2 | 3 | 4;
  stageTag: string;
  shortLabel: string;
  title: string;
  highlightStartIdx: number;
  highlightEndIdx: number;
  whyItHappens: string;
  supplyMechanism: string;
  behavioralTrap: string;
  visualCue: string;
  linkedTheoryId: string;
}

export interface IpoCheckpointOption {
  id: string;
  label: string;
  actionText: string;
  outcome: IpoDecisionOutcome;
  baseReturnPct: number;
  floatRiskMult: number;
  unlockRiskMult: number;
  disciplineScore: number;
  diagnosis: string;
  playbookRule: string;
  linkedTheoryId: string;
}

export interface IpoCheckpoint {
  id: string;
  code: 'K1' | 'K2' | 'K3';
  periodIndex: number;
  headline: string;
  marketSituationNote: string;
  options: IpoCheckpointOption[];
}

export interface IpoLockupScenario {
  id: string;
  shortTitle: string;
  title: string;
  categoryTag: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  marketContext: string;
  ipoOfferingPrice: number;
  lockupDurationLabel: string;
  whySummary: string;
  hypeSurfaceText: string;
  supplyRealityText: string;
  actionSummary: string;
  defaultParams: IpoLockupParams;
  relatedTheoryIds: string[];
  causalSteps: IpoCausalStep[];
  timeline: IpoPeriodData[];
  checkpoints: IpoCheckpoint[];
}

export interface SimulatedIpoPoint extends IpoPeriodData {
  simulatedPrice: number;
  premiumToFairPct: number;
  returnFromIpoPct: number;
  effectiveTradablePct: number;
  effectiveUnlockDeltaPct: number;
}

export interface EvaluatedIpoDecision {
  checkpoint: IpoCheckpoint;
  selectedOption: IpoCheckpointOption | null;
  effectiveReturnPct: number | null;
}

export interface IpoLockupRunSummary {
  verdict: IpoVerdict;
  currentPrice: number;
  currentFairValue: number;
  currentPremiumPct: number;
  currentReturnFromIpoPct: number;
  currentTradablePct: number;
  currentUnlockDeltaPct: number;
  currentLimitStatus: IpoLimitStatus;
  riskScore: number;
  isCompleted: boolean;
  answeredCount: number;
  playerNetReturnPct: number;
  optimalNetReturnPct: number;
  trapNetReturnPct: number;
  disciplineScore: number;
  disciplineEdgePct: number;
  simulatedTimeline: SimulatedIpoPoint[];
  checkpointEvals: EvaluatedIpoDecision[];
}

export interface IpoLockupCaseProgress {
  scenarioId: string;
  playheadIndex: number;
  activeStepOrder: 1 | 2 | 3 | 4;
  visitedStepOrders: Array<1 | 2 | 3 | 4>;
  decisionsByCheckpointId: Record<string, string>;
  params: IpoLockupParams;
  reflectionNote: string;
  updatedAtIso: string;
}

export interface IpoLockupLabLocalState {
  activeScenarioId: string;
  scenarios: Record<string, IpoLockupCaseProgress>;
  updatedAtIso: string;
}

export const IPO_LOCKUP_STORAGE_KEY = 'wealthrio.theory-hub.ipo-lockup-lab.v1';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const IPO_LOCKUP_SCENARIOS: IpoLockupScenario[] = [
  {
    id: 'ipo-ara-thin-float',
    shortTitle: 'ARA Free Float Sempit',
    title: 'ARA Free Float Sempit & Distribusi Hari ke-3',
    categoryTag: 'ARA / ARB & Float',
    difficulty: 'Pemula',
    marketContext: 'Saham Baru Konsumer · Harga IPO Rp120',
    ipoOfferingPrice: 120,
    lockupDurationLabel: 'Porsi Pooling Mini · Lock-Up 8 Bln',
    whySummary:
      'Ketika porsi saham beredar untuk ritel (free float efektif) sangat kecil, sedikit permintaan FOMO sudah mengunci harga di ARA beruntun. Begitu likuiditas beli tebal tercipta di pucuk, pasokan besar dilepas dan memicu kaskade ARB.',
    hypeSurfaceText:
      'Oversubscribed 45x di e-IPO, antrean beli ratusan ribu lot mengunci ARA sejak detik pembukaan, dan media sosial memproyeksi naik 500%.',
    supplyRealityText:
      'Harga sudah melampaui 2–3x nilai wajar hanya karena kelangkaan barang sementara; ketika pengunci antrean menghilang, bid tipis membuat investor ritel sulit keluar.',
    actionSummary:
      'Jangan mengejar HAKA di puncak ARA tanpa menghitung valuasi wajar; jika sudah punya jatah IPO, siapkan rencana ambil profit bertahap saat ARA mulai terbuka.',
    defaultParams: {
      freeFloatPct: 12,
      unlockPressurePct: 58,
    },
    relatedTheoryIds: ['theory-1511', 'theory-1531', 'theory-0461', 'theory-0001'],
    causalSteps: [
      {
        id: 'ara-s1',
        stepOrder: 1,
        stageTag: 'Kelangkaan',
        shortLabel: 'Pooling Mini & Oversubscribed',
        title: 'Efek Pengungkit Free Float yang Sangat Sempit',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Mayoritas saham masih terkunci atau dipegang pihak terbatas sehingga barang yang bebas diperdagangkan di hari pertama sangat sedikit.',
        supplyMechanism:
          'Hanya sekitar 10–12% total saham yang beredar di publik, menciptakan ketimpangan ekstrem antara minat beli ritel dan ketersediaan offer.',
        behavioralTrap:
          'Menganggap oversubscription tinggi menjamin kualitas fundamental perusahaan setinggi antrean ARA.',
        visualCue: 'Harga melesat tajam menjauhi garis nilai wajar sementara batang pasokan masih rendah.',
        linkedTheoryId: 'theory-1531',
      },
      {
        id: 'ara-s2',
        stepOrder: 2,
        stageTag: 'Hype ARA',
        shortLabel: 'Antrean Kunci & FOMO Pucuk',
        title: 'Rasa Takut Ketinggalan Memaksa HAKA di Premi Tinggi',
        highlightStartIdx: 4,
        highlightEndIdx: 6,
        whyItHappens:
          'Dua hingga tiga hari ARA beruntun menumbuhkan ilusi bahwa saham tidak mungkin turun, sehingga ritel mengantre di harga berapa pun begitu pintu terbuka.',
        supplyMechanism:
          'Antrean beli raksasa justru menjadi wadah likuiditas ideal bagi pemegang awal yang ingin merealisasikan keuntungan besar.',
        behavioralTrap:
          'Menganggap terbukanya kunci ARA di hari ke-3 sebagai "kesempatan diskon emas" untuk masuk penuh.',
        visualCue: 'Selisih antara kurva harga dan garis nilai wajar mencapai puncak ekstrem (+140% s.d. +200%).',
        linkedTheoryId: 'theory-0461',
      },
      {
        id: 'ara-s3',
        stepOrder: 3,
        stageTag: 'Distribusi',
        shortLabel: 'ARA Terbuka & Guyuran Offer',
        title: 'Banjir Pasokan Membalik Sentimen dalam Hitungan Menit',
        highlightStartIdx: 7,
        highlightEndIdx: 10,
        whyItHappens:
          'Saat order beli besar ditarik dan pasokan baru masuk ke papan reguler, daya beli ritel tidak sanggup menahan volume jual yang berlipat.',
        supplyMechanism:
          'Pasokan aktif melonjak tajam di atas daya serap harian sehingga harga cepat menyentuh batas bawah (ARB).',
        behavioralTrap:
          'Menolak menjual karena jangkar harga puncak kemarin dan berharap besok langsung ARA kembali.',
        visualCue: 'Puncak lancip diikuti batang pasokan membesar dan penanda ARB berturut-turut.',
        linkedTheoryId: 'theory-1511',
      },
      {
        id: 'ara-s4',
        stepOrder: 4,
        stageTag: 'Kaskade',
        shortLabel: 'Normalisasi ke Nilai Wajar',
        title: 'Pemulihan Likuiditas di Harga Dekat Valuasi Asli',
        highlightStartIdx: 11,
        highlightEndIdx: 15,
        whyItHappens:
          'Setelah spekulan tersapu keluar, pasar mulai menilai emiten kembali memakai rasio laba, arus kas, dan prospek nyata.',
        supplyMechanism:
          'Volatilitas mereda saat pasokan spekulatif habis dan harga berkumpul di sekitar nilai wajar IPO.',
        behavioralTrap:
          'Terus averaging down sejak hari pertama ARB sehingga harga modal tetap jauh di atas nilai wajar.',
        visualCue: 'Kurva harga turun mendekati atau menembus ke bawah pita nilai wajar.',
        linkedTheoryId: 'theory-0001',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', basePrice: 120, fairValue: 112, tradableSupplyPct: 12, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Harga perdana penawaran IPO' },
      { periodIndex: 1, label: 'H2', basePrice: 162, fairValue: 112, tradableSupplyPct: 12, unlockDeltaPct: 0, limitStatus: 'ARA', supplyNote: 'ARA hari ke-1 · antrean beli tebal', eventTag: 'ARA #1' },
      { periodIndex: 2, label: 'H3', basePrice: 218, fairValue: 112, tradableSupplyPct: 13, unlockDeltaPct: 1, limitStatus: 'ARA', supplyNote: 'ARA hari ke-2 · float sangat sempit', eventTag: 'ARA #2' },
      { periodIndex: 3, label: 'H4', basePrice: 294, fairValue: 114, tradableSupplyPct: 15, unlockDeltaPct: 2, limitStatus: 'ARA', supplyNote: 'ARA hari ke-3 · hype media memuncak', eventTag: 'ARA #3' },
      { periodIndex: 4, label: 'H5', basePrice: 332, fairValue: 114, tradableSupplyPct: 21, unlockDeltaPct: 6, limitStatus: 'normal', supplyNote: 'ARA terbuka! Volume distribusi meledak', eventTag: 'ARA Jebol' },
      { periodIndex: 5, label: 'H6', basePrice: 282, fairValue: 114, tradableSupplyPct: 26, unlockDeltaPct: 5, limitStatus: 'ARB', supplyNote: 'Berbalik ARB · antrean jual menumpuk', eventTag: 'ARB #1' },
      { periodIndex: 6, label: 'H7', basePrice: 240, fairValue: 114, tradableSupplyPct: 28, unlockDeltaPct: 2, limitStatus: 'ARB', supplyNote: 'Bid menghilang, ritel mulai terjebak' },
      { periodIndex: 7, label: 'H8', basePrice: 204, fairValue: 115, tradableSupplyPct: 30, unlockDeltaPct: 2, limitStatus: 'ARB', supplyNote: 'ARB lanjutan · kepanikan menyebar', eventTag: 'ARB #3' },
      { periodIndex: 8, label: 'H9', basePrice: 186, fairValue: 115, tradableSupplyPct: 31, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Dead-cat bounce tipis pancing pembeli' },
      { periodIndex: 9, label: 'H10', basePrice: 162, fairValue: 115, tradableSupplyPct: 33, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Tekanan jual lanjutan dari nyangkut' },
      { periodIndex: 10, label: 'H11', basePrice: 145, fairValue: 116, tradableSupplyPct: 34, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Mendekati harga perdana Rp120' },
      { periodIndex: 11, label: 'H12', basePrice: 132, fairValue: 116, tradableSupplyPct: 35, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Euforia mereda total' },
      { periodIndex: 12, label: 'H13', basePrice: 120, fairValue: 116, tradableSupplyPct: 36, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Kembali impas di harga IPO', eventTag: 'Balik IPO' },
      { periodIndex: 13, label: 'H14', basePrice: 112, fairValue: 117, tradableSupplyPct: 36, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Diperdagangkan dekat nilai wajar' },
      { periodIndex: 14, label: 'H15', basePrice: 108, fairValue: 118, tradableSupplyPct: 36, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Volume menyusut menunggu kinerja' },
      { periodIndex: 15, label: 'H16', basePrice: 110, fairValue: 119, tradableSupplyPct: 36, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Fase konsolidasi pasca hype' },
    ],
    checkpoints: [
      {
        id: 'ara-k1',
        code: 'K1',
        periodIndex: 3,
        headline: 'ARA ke-3 di Rp294 (+145% dari IPO Rp120), jauh melampaui nilai wajar Rp114',
        marketSituationNote: 'Antrean beli tampak raksasa tetapi volume transaksi harian masih kecil karena free float sempit.',
        options: [
          {
            id: 'ara-k1-a',
            label: 'A',
            actionText: 'Tidak mengejar beli; jika pegang jatah IPO, siapkan jual bertahap saat ARA mulai terbuka',
            outcome: 'optimal',
            baseReturnPct: 4.1,
            floatRiskMult: 0.04,
            unlockRiskMult: 0.02,
            disciplineScore: 97,
            diagnosis: 'Sangat tajam: Anda mengenali bahwa ARA beruntun pada float sempit digerakkan kelangkaan, bukan nilai.',
            playbookRule: 'Hitung premi terhadap nilai wajar sebelum tergiur oleh layar hijau penuh.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'ara-k1-b',
            label: 'B',
            actionText: 'Kunci modal pokok bila pegang penjatahan dan sisakan sebagian kecil dengan trailing stop ketat',
            outcome: 'prudent',
            baseReturnPct: 2.9,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 88,
            diagnosis: 'Seimbang: modal awal aman sambil masih memberi ruang kecil jika hype berlanjut satu sesi.',
            playbookRule: 'Tarik modal pokok saat keuntungan IPO sudah di atas 100%.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'ara-k1-c',
            label: 'C',
            actionText: 'Ikut antre beli di ARA dengan porsi besar berharap masih naik dua hari lagi',
            outcome: 'risky',
            baseReturnPct: -2.4,
            floatRiskMult: -0.05,
            unlockRiskMult: -0.025,
            disciplineScore: 34,
            diagnosis: 'Berbahaya: order beli Anda justru rawan terisi tepat ketika guyuran distribusi dimulai.',
            playbookRule: 'Jangan mengejar saham di ARA hari ke-3 ketika rasio imbal hasil terhadap risiko terbalik.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'ara-k1-d',
            label: 'D',
            actionText: 'Pasang order market/HAKA agresif pakai margin karena yakin ARA tidak akan pernah jebol',
            outcome: 'trap',
            baseReturnPct: -5.4,
            floatRiskMult: -0.08,
            unlockRiskMult: -0.04,
            disciplineScore: 8,
            diagnosis: 'Jebakan FOMO terparah: leverage di puncak premi ekstrem berisiko terkurung ARB beruntun.',
            playbookRule: 'Saham IPO ber-float sempit tidak pernah layak dibeli dengan dana pinjaman.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'ara-k2',
        code: 'K2',
        periodIndex: 4,
        headline: 'ARA terbuka di Rp332 dengan lonjakan volume ekstrem dan pasokan baru masuk 6%',
        marketSituationNote: 'Laju transaksi meledak; antrean beli yang semula tebal mulai dicabut sebagian.',
        options: [
          {
            id: 'ara-k2-a',
            label: 'A',
            actionText: 'Ambil profit mayoritas sekarang dan hindari entri baru sampai valuasi kembali wajar',
            outcome: 'optimal',
            baseReturnPct: 4.3,
            floatRiskMult: 0.035,
            unlockRiskMult: 0.025,
            disciplineScore: 98,
            diagnosis: 'Eksekusi telak: Anda keluar ke dalam likuiditas tebal sesaat sebelum antrean berbalik ARB.',
            playbookRule: 'Terbukanya ARA disertai volume raksasa di premi tinggi adalah sinyal keluar utama.',
            linkedTheoryId: 'theory-1511',
          },
          {
            id: 'ara-k2-b',
            label: 'B',
            actionText: 'Langsung pasang stop otomatis di Rp300 sehingga keluar sebelum terkunci ARB',
            outcome: 'prudent',
            baseReturnPct: 2.6,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 85,
            diagnosis: 'Cukup disiplin: meminimalkan risiko terseret ARB hari berikutnya.',
            playbookRule: 'Dalam euforia IPO, kecepatan eksekusi keluar lebih penting daripada menebak puncak persis.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'ara-k2-c',
            label: 'C',
            actionText: 'Membeli sedikit "serok" karena mengira harga turun dari Rp332 ke Rp305 sudah murah',
            outcome: 'risky',
            baseReturnPct: -2.9,
            floatRiskMult: -0.055,
            unlockRiskMult: -0.03,
            disciplineScore: 28,
            diagnosis: 'Anchoring bias: harga Rp305 tetap hampir 3x lipat nilai wajar Rp114.',
            playbookRule: 'Diskon dari puncak hype bukan berarti murah secara fundamental.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'ara-k2-d',
            label: 'D',
            actionText: 'All-in menampung guyuran karena percaya rumor besok akan langsung ARA lagi',
            outcome: 'trap',
            baseReturnPct: -5.8,
            floatRiskMult: -0.085,
            unlockRiskMult: -0.045,
            disciplineScore: 7,
            diagnosis: 'Menangkap distribusi penuh: berubah menjadi pembeli terakhir sebelum tiga sesi ARB.',
            playbookRule: 'Jangan percaya rumor media sosial saat volume distribusi nyata sedang memuncak.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'ara-k3',
        code: 'K3',
        periodIndex: 8,
        headline: 'Mantul tipis ke Rp186 setelah 3 hari ARB; banyak ritel bersorak "sudah bottom!"',
        marketSituationNote: 'Valuasi masih 62% di atas nilai wajar Rp115 dan pasokan nyangkut masih besar.',
        options: [
          {
            id: 'ara-k3-a',
            label: 'A',
            actionText: 'Tetap disiplin di luar (atau kurangi posisi nyangkut) karena premi masih tinggi',
            outcome: 'optimal',
            baseReturnPct: 3.1,
            floatRiskMult: 0.025,
            unlockRiskMult: 0.02,
            disciplineScore: 95,
            diagnosis: 'Tenang dan objektif: menyelamatkan modal dari penurunan lanjutan menuju Rp108.',
            playbookRule: 'Pantulan pertama pasca ARB beruntun umumnya adalah keluarnya trader yang terjebak.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'ara-k3-b',
            label: 'B',
            actionText: 'Masukkan ke daftar pantau saja dan tunggu laporan keuangan pertama pasca-IPO',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.01,
            disciplineScore: 87,
            diagnosis: 'Profesional: memindahkan keputusan dari spekulasi pita ke bukti kinerja nyata.',
            playbookRule: 'Biarkan saham baru membuktikan laporan keuangannya selama 2 kuartal sebelum investasi.',
            linkedTheoryId: 'theory-0041',
          },
          {
            id: 'ara-k3-c',
            label: 'C',
            actionText: 'Averaging down cepat karena merasa sudah turun hampir 45% dari puncak',
            outcome: 'risky',
            baseReturnPct: -2.1,
            floatRiskMult: -0.04,
            unlockRiskMult: -0.02,
            disciplineScore: 32,
            diagnosis: 'Masih prematur: penurunan dari puncak gelembung tidak menghentikan kembalinya harga ke nilai wajar.',
            playbookRule: 'Selalu bandingkan harga pasar dengan nilai wajar, bukan puncak masa lalu.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'ara-k3-d',
            label: 'D',
            actionText: 'Menggandakan modal dengan harapan segera balik modal dari puncak Rp332',
            outcome: 'trap',
            baseReturnPct: -4.7,
            floatRiskMult: -0.06,
            unlockRiskMult: -0.035,
            disciplineScore: 10,
            diagnosis: 'Loss aversion berbahaya: memperbesar taruhan pada saham yang masih dalam tren distribusi.',
            playbookRule: 'Pasar tidak peduli harga beli Anda; lindungi sisa modal sebelum terkikis lebih dalam.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
    ],
  },
  {
    id: 'ipo-lockup-cliff',
    shortTitle: 'Tebing Lock-Up 8 Bulan',
    title: 'Tebing Berakhirnya Lock-Up & Banjir Pasokan Investor Awal',
    categoryTag: 'Supply Shock Lock-Up',
    difficulty: 'Menengah',
    marketContext: 'Saham Teknologi · Lock-Up 8 Bulan Berakhir',
    ipoOfferingPrice: 400,
    lockupDurationLabel: '62% Saham Terkunci Hingga Bulan ke-8',
    whySummary:
      'Selama 6–8 bulan pertama, saham pendiri dan investor pra-IPO terkunci sehingga pasokan tampak langka dan harga bertahan tinggi. Tepat ketika masa lock-up berakhir, insentif ambil untung dari harga modal sangat rendah menciptakan kejutan pasokan besar.',
    hypeSurfaceText:
      'Harga stabil di kisaran Rp540–Rp580 selama berbulan-bulan; analis media memuji ketahanan grafik dan menyebutnya saham tumbuh stabil.',
    supplyRealityText:
      'Investor pra-IPO memiliki harga modal Rp80–Rp150 sehingga melepas di Rp450 sekalipun sudah mencetak keuntungan 300%+; pasokan beredar langsung melonjak dua kali lipat.',
    actionSummary:
      'Selalu catat tanggal berakhirnya masa lock-up di prospektus sebelum membeli saham IPO berusia 4–7 bulan, dan kurangi eksposur sebelum tebing pasokan tiba.',
    defaultParams: {
      freeFloatPct: 18,
      unlockPressurePct: 78,
    },
    relatedTheoryIds: ['theory-1531', 'theory-0421', 'theory-0011', 'theory-0081'],
    causalSteps: [
      {
        id: 'lck-s1',
        stepOrder: 1,
        stageTag: 'Ilusi Stabil',
        shortLabel: 'Rentang Tenang Saat Terkunci',
        title: 'Pasokan Buatan Menjaga Harga Tetap Tinggi',
        highlightStartIdx: 0,
        highlightEndIdx: 4,
        whyItHappens:
          'Peraturan melarang pemegang saham awal menjual selama masa lock-up 8 bulan sehingga hampir tidak ada penjual besar di pasar reguler.',
        supplyMechanism:
          'Hanya 18% saham beredar bebas; keseimbangan harga terbentuk dari pasokan yang sengaja ditahan secara hukum.',
        behavioralTrap:
          'Mengira grafik mendatar stabil di atas harga IPO adalah bukti dukungan kuat investor jangka panjang.',
        visualCue: 'Harga mengapung jauh di atas nilai wajar sementara batang pasokan tetap pendek dan datar.',
        linkedTheoryId: 'theory-1531',
      },
      {
        id: 'lck-s2',
        stepOrder: 2,
        stageTag: 'Hitung Mundur',
        shortLabel: 'H-30 Menuju Buka Kunci',
        title: 'Smart Money Mulai Menghindari Sebelum Tanggal Lock-Up',
        highlightStartIdx: 5,
        highlightEndIdx: 7,
        whyItHappens:
          'Institusi yang membaca jadwal prospektus mulai mengunci keuntungan lebih awal untuk menghindari kemacetan keluar.',
        supplyMechanism:
          'Volume jual bertahap mulai naik dan harga berhenti mencetak puncak baru meski berita masih positif.',
        behavioralTrap:
          'Tetap percaya diri penuh karena mayoritas ritel tidak pernah mengecek tanggal berakhirnya lock-up.',
        visualCue: 'Harga mulai miring turun perlahan menjelang lonjakan batang pasokan.',
        linkedTheoryId: 'theory-0011',
      },
      {
        id: 'lck-s3',
        stepOrder: 3,
        stageTag: 'Tebing Unlock',
        shortLabel: 'Pasokan Melonjak 2–3x Lipat',
        title: 'Investor Pra-IPO Merealisasikan Profit Besar',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Dengan harga perolehan jauh di bawah harga pasar, penjualan sebagian saham oleh pendiri atau modal ventura langsung membanjiri bid.',
        supplyMechanism:
          'Batang pasokan beredar melesat dari 18% ke lebih dari 50% hanya dalam beberapa pekan.',
        behavioralTrap:
          'Mengira penurunan tajam di hari unlock adalah "salah harga" sementara yang wajib langsung diborong.',
        visualCue: 'Batang merah muda/mawar unlock menjulang tinggi bersamaan dengan patahan harga ke bawah.',
        linkedTheoryId: 'theory-0421',
      },
      {
        id: 'lck-s4',
        stepOrder: 4,
        stageTag: 'Ekuilibrium Baru',
        shortLabel: 'Harga Jatuh di Bawah IPO',
        title: 'Valuasi Menyesuaikan Diri dengan Pasokan Nyata',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Kini pasar memiliki pasokan saham yang besar dan memaksa valuasi turun mendekati rasio wajar sektornya.',
        supplyMechanism:
          'Rasio pasokan menetap di level tinggi; pemulihan membutuhkan pertumbuhan laba nyata, bukan kelangkaan buatan.',
        behavioralTrap:
          'Menolak cut loss karena menganggap harga perdana IPO Rp400 adalah lantai wajib yang pasti kembali.',
        visualCue: 'Harga menetap di bawah garis harga IPO dan menyentuh pita nilai wajar.',
        linkedTheoryId: 'theory-0081',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', basePrice: 400, fairValue: 310, tradableSupplyPct: 18, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Pencatatan perdana · lock-up aktif' },
      { periodIndex: 1, label: 'H2', basePrice: 465, fairValue: 312, tradableSupplyPct: 18, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Pasokan terkunci menjaga kenaikan' },
      { periodIndex: 2, label: 'H3', basePrice: 520, fairValue: 314, tradableSupplyPct: 18, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Bulan ke-3 · hype stabilitas' },
      { periodIndex: 3, label: 'H4', basePrice: 560, fairValue: 315, tradableSupplyPct: 18, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Puncak ilusi tenang Rp560', eventTag: 'Puncak Stabil' },
      { periodIndex: 4, label: 'H5', basePrice: 548, fairValue: 316, tradableSupplyPct: 19, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Bulan ke-5 · volume mulai datar' },
      { periodIndex: 5, label: 'H6', basePrice: 525, fairValue: 318, tradableSupplyPct: 21, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'H-30 lock-up · institusi keluar halus', eventTag: 'H-30 Unlock' },
      { periodIndex: 6, label: 'H7', basePrice: 492, fairValue: 320, tradableSupplyPct: 23, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Tekanan antisipasi meningkat' },
      { periodIndex: 7, label: 'H8', basePrice: 460, fairValue: 322, tradableSupplyPct: 25, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Retak support psikologis Rp480' },
      { periodIndex: 8, label: 'H9', basePrice: 392, fairValue: 322, tradableSupplyPct: 44, unlockDeltaPct: 19, limitStatus: 'UNLOCK', supplyNote: 'Lock-up berakhir! Banjir pasokan 19%', eventTag: 'Hari Unlock' },
      { periodIndex: 9, label: 'H10', basePrice: 334, fairValue: 320, tradableSupplyPct: 54, unlockDeltaPct: 10, limitStatus: 'ARB', supplyNote: 'Kaskade jual investor awal', eventTag: 'Supply Shock' },
      { periodIndex: 10, label: 'H11', basePrice: 298, fairValue: 318, tradableSupplyPct: 58, unlockDeltaPct: 4, limitStatus: 'normal', supplyNote: 'Jatuh di bawah harga IPO Rp400' },
      { periodIndex: 11, label: 'H12', basePrice: 278, fairValue: 316, tradableSupplyPct: 60, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Distribusi lanjutan melambat' },
      { periodIndex: 12, label: 'H13', basePrice: 292, fairValue: 316, tradableSupplyPct: 61, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Uji keseimbangan dekat nilai wajar' },
      { periodIndex: 13, label: 'H14', basePrice: 285, fairValue: 318, tradableSupplyPct: 61, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Pasokan baru mulai terserap pasar' },
      { periodIndex: 14, label: 'H15', basePrice: 296, fairValue: 320, tradableSupplyPct: 62, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Volatilitas mereda' },
      { periodIndex: 15, label: 'H16', basePrice: 308, fairValue: 324, tradableSupplyPct: 62, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Kembali dinilai dari laba riil' },
    ],
    checkpoints: [
      {
        id: 'lck-k1',
        code: 'K1',
        periodIndex: 5,
        headline: 'H-30 menjelang berakhirnya lock-up 62% saham; harga mulai melemah dari Rp560 ke Rp525',
        marketSituationNote: 'Modal investor pra-IPO diperkirakan jauh di bawah Rp150 per lembar.',
        options: [
          {
            id: 'lck-k1-a',
            label: 'A',
            actionText: 'Kurangi atau tutup posisi sebelum tanggal unlock untuk menghindari kemacetan jual',
            outcome: 'optimal',
            baseReturnPct: 3.8,
            floatRiskMult: 0.03,
            unlockRiskMult: 0.035,
            disciplineScore: 96,
            diagnosis: 'Langkah institusi: mengantisipasi kalender pasokan yang sudah tertulis jelas di prospektus.',
            playbookRule: 'Jadwal berakhirnya lock-up adalah katalis pasokan yang dapat diprediksi jauh hari.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'lck-k1-b',
            label: 'B',
            actionText: 'Ambil profit parsial 50% dan pasang trailing stop ketat di bawah Rp500',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.02,
            disciplineScore: 86,
            diagnosis: 'Cukup aman: memangkas eksposur sebelum gelombang jual sesungguhnya tiba.',
            playbookRule: 'Mengurangi ukuran posisi menjelang event berisiko menjaga tidur tetap nyenyak.',
            linkedTheoryId: 'theory-0011',
          },
          {
            id: 'lck-k1-c',
            label: 'C',
            actionText: 'Tahan seluruhnya karena yakin manajemen tidak akan menjual saham sendiri',
            outcome: 'risky',
            baseReturnPct: -2.2,
            floatRiskMult: -0.035,
            unlockRiskMult: -0.04,
            disciplineScore: 34,
            diagnosis: 'Terlalu naif: pemegang pra-IPO termasuk modal ventura/angel investor yang memang wajib keluar.',
            playbookRule: 'Pahami struktur pemegang saham di balik lock-up, bukan hanya pendiri utama.',
            linkedTheoryId: 'theory-0481',
          },
          {
            id: 'lck-k1-d',
            label: 'D',
            actionText: 'Tambah beli besar di Rp525 karena merasa sedang diskon dari puncak Rp560',
            outcome: 'trap',
            baseReturnPct: -5.1,
            floatRiskMult: -0.05,
            unlockRiskMult: -0.065,
            disciplineScore: 10,
            diagnosis: 'Timing terburuk: memperbesar posisi tepat di ambang banjir pasokan dua kali lipat.',
            playbookRule: 'Jangan membeli "dip" kecil tepat sebelum masa lock-up besar berakhir.',
            linkedTheoryId: 'theory-0421',
          },
        ],
      },
      {
        id: 'lck-k2',
        code: 'K2',
        periodIndex: 8,
        headline: 'Hari Unlock! Pasokan beredar langsung melonjak +19% dan harga jatuh menembus Rp400',
        marketSituationNote: 'Transaksi jual blok besar terlihat aktif di papan reguler dan negosiasi.',
        options: [
          {
            id: 'lck-k2-a',
            label: 'A',
            actionText: 'Tetap di uang tunai; biarkan banjir pasokan mereda hingga stabilisasi dekat nilai wajar',
            outcome: 'optimal',
            baseReturnPct: 3.4,
            floatRiskMult: 0.025,
            unlockRiskMult: 0.03,
            disciplineScore: 97,
            diagnosis: 'Disiplin tinggi: Anda menolak menjadi penampung likuiditas bagi investor pra-IPO.',
            playbookRule: 'Biarkan pasokan unlock terserap tuntas selama beberapa minggu sebelum melirik lagi.',
            linkedTheoryId: 'theory-0011',
          },
          {
            id: 'lck-k2-b',
            label: 'B',
            actionText: 'Catat area nilai wajar Rp310–Rp325 sebagai zona riset ulang pasca meredanya volume jual',
            outcome: 'prudent',
            baseReturnPct: 2.3,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.02,
            disciplineScore: 88,
            diagnosis: 'Terencana: mengubah kepanikan pasar menjadi rencana pengamatan berbasis valuasi.',
            playbookRule: 'Peluang terbaik pada saham pasca-IPO justru sering muncul setelah lock-up selesai.',
            linkedTheoryId: 'theory-0081',
          },
          {
            id: 'lck-k2-c',
            label: 'C',
            actionText: 'Beli agresif di Rp392 dengan alasan "sudah kembali di bawah harga IPO Rp400!"',
            outcome: 'risky',
            baseReturnPct: -2.4,
            floatRiskMult: -0.04,
            unlockRiskMult: -0.045,
            disciplineScore: 30,
            diagnosis: 'Anchoring bias: harga IPO Rp400 bukan batas bawah alamiah saat pasokan baru baru mulai turun.',
            playbookRule: 'Harga IPO hanyalah angka penawaran lama, bukan lantai dukungan permanen.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'lck-k2-d',
            label: 'D',
            actionText: 'Averaging down habis-habisan saat ARB karena yakin investor awal segera berhenti jual',
            outcome: 'trap',
            baseReturnPct: -4.9,
            floatRiskMult: -0.055,
            unlockRiskMult: -0.06,
            disciplineScore: 9,
            diagnosis: 'Menangkap pisau jatuh: tekanan jual unlock jarang selesai dalam satu hari perdagangan.',
            playbookRule: 'Tunggu bukti volume jual mengecil dan harga berhenti mencetak titik terendah baru.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
      {
        id: 'lck-k3',
        code: 'K3',
        periodIndex: 13,
        headline: 'Harga stabil di Rp285 (diskon 10% dari nilai wajar Rp318), lonjakan unlock sudah 0%',
        marketSituationNote: 'Mayoritas pasokan baru telah berpindah tangan dan pertumbuhan pendapatan mulai terukur.',
        options: [
          {
            id: 'lck-k3-a',
            label: 'A',
            actionText: 'Mulai cicil bertahap berbasis valuasi setelah struktur pasokan kini bersih dan wajar',
            outcome: 'optimal',
            baseReturnPct: 3.0,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 94,
            diagnosis: 'Sabar terbayar: membeli di bawah nilai wajar dengan risiko kejutan pasokan yang jauh menurun.',
            playbookRule: 'Pasca-unlock dengan valuasi diskon sering kali jauh lebih sehat dibanding hari pertama IPO.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'lck-k3-b',
            label: 'B',
            actionText: 'Tunggu konfirmasi satu kuartal laba positif lagi sebelum membangun posisi penuh',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.01,
            disciplineScore: 86,
            diagnosis: 'Konservatif sehat: mengurangi risiko jika fundamental ternyata meleset dari janji prospektus.',
            playbookRule: 'Kombinasikan selesainya unlock dengan verifikasi kinerja operasional.',
            linkedTheoryId: 'theory-0081',
          },
          {
            id: 'lck-k3-c',
            label: 'C',
            actionText: 'Menolak meneliti sama sekali karena trauma saham ini pernah jatuh dari Rp560',
            outcome: 'risky',
            baseReturnPct: -0.9,
            floatRiskMult: -0.015,
            unlockRiskMult: -0.01,
            disciplineScore: 46,
            diagnosis: 'Bias emosional: mengabaikan kondisi risiko-imbal hasil baru yang sudah jauh lebih sehat.',
            playbookRule: 'Evaluasi saham berdasarkan harga dan pasokan hari ini, bukan kenangan masa lalu.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'lck-k3-d',
            label: 'D',
            actionText: 'Langsung cut loss dari pembelian lama di titik paling bawah Rp285 saat jual sudah kering',
            outcome: 'trap',
            baseReturnPct: -3.2,
            floatRiskMult: -0.03,
            unlockRiskMult: -0.025,
            disciplineScore: 16,
            diagnosis: 'Terbalik waktu: menjual panik tepat ketika tekanan pasokan berakhir dan harga sudah di bawah nilai wajar.',
            playbookRule: 'Hindari kapitulasi emosional ketika fundamental masih utuh dan diskon sudah terbentuk.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
    ],
  },
  {
    id: 'ipo-warrant-dilution',
    shortTitle: 'Waran Pemanis & Dilusi',
    title: 'IPO Bonus Waran Gratis & Jebakan Tekanan Dilusi',
    categoryTag: 'Waran & Dilusi',
    difficulty: 'Menengah',
    marketContext: 'Saham Ritel · Bonus 1 Waran per 2 Saham',
    ipoOfferingPrice: 150,
    lockupDurationLabel: 'Konversi Waran Harga Tebus Rp180',
    whySummary:
      'Bonus waran gratis membuat investor ritel merasa mendapat "modal gratis", sehingga mereka bersedia menahan atau mengejar saham induk mahal. Saat periode penebusan dibuka di atas harga tebus, konversi dan jual waran menekan harga induk secara konstan.',
    hypeSurfaceText:
      'Beli IPO dapat waran gratis 2:1! Harga waran terbang ratusan persen di hari pertama dan menciptakan sensasi cuan ganda.',
    supplyRealityText:
      'Nilai gabungan induk + waran tetap terikat pada laba yang sama; setiap waran yang ditebus menambah jumlah lembar saham beredar dan mengencerkan laba per saham (EPS).',
    actionSummary:
      'Hitung valuasi pasca-dilusi penuh (fully diluted) sebelum membeli IPO berwaran, dan manfaatkan lonjakan premi waran untuk mengunci hasil lebih cepat.',
    defaultParams: {
      freeFloatPct: 15,
      unlockPressurePct: 68,
    },
    relatedTheoryIds: ['theory-1571', 'theory-1541', 'theory-0091', 'theory-0441'],
    causalSteps: [
      {
        id: 'war-s1',
        stepOrder: 1,
        stageTag: 'Pemanis',
        shortLabel: 'Ilusi "Bonus Gratis" Waran',
        title: 'Struktur Pemanis Menutupi Valuasi Induk yang Mahal',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Bonus waran sering dipakai agar penawaran saham dengan rasio valuasi cukup mahal tetap laris diserap investor ritel.',
        supplyMechanism:
          'Potensi penerbitan saham baru hingga 50% dari porsi IPO menciptakan beban pasokan tersembunyi di masa depan.',
        behavioralTrap:
          'Mengira waran adalah hadiah tanpa konsekuensi dilusi terhadap kepemilikan saham induk.',
        visualCue: 'Harga melesat cepat di atas nilai wajar pasca-dilusi meski pasokan awal masih kecil.',
        linkedTheoryId: 'theory-1571',
      },
      {
        id: 'war-s2',
        stepOrder: 2,
        stageTag: 'Spekulasi',
        shortLabel: 'Pompa Harga Dekat Tebus',
        title: 'Euforia Induk + Waran Melampaui Nilai Fundamental',
        highlightStartIdx: 4,
        highlightEndIdx: 6,
        whyItHappens:
          'Trader mengejar efek ungkitan (leverage) waran yang persentase naiknya jauh lebih liar daripada saham induknya.',
        supplyMechanism:
          'Ketika harga induk naik melampaui harga tebus Rp180, waran menjadi "in-the-money" dan memicu insentif arbitrase jual.',
        behavioralTrap:
          'Mengejar harga waran di premi tidak masuk akal (harga waran + harga tebus jauh di atas harga induk).',
        visualCue: 'Jarak antara harga induk dan nilai wajar mencapai titik paling renggang.',
        linkedTheoryId: 'theory-0441',
      },
      {
        id: 'war-s3',
        stepOrder: 3,
        stageTag: 'Dilusi',
        shortLabel: 'Konversi & Tekanan Arbitrase',
        title: 'Pasokan Saham Baru Masuk ke Pasar Reguler',
        highlightStartIdx: 7,
        highlightEndIdx: 11,
        whyItHappens:
          'Pemegang waran menebus di Rp180 lalu menjual saham induk di atas Rp210 untuk mengunci selisih bersih tanpa risiko arah.',
        supplyMechanism:
          'Setiap gelombang konversi langsung memperbesar batang pasokan aktif dan menciptakan atap harga yang berat ditembus.',
        behavioralTrap:
          'Heran mengapa setiap kenaikan harga induk langsung diguyur tanpa tahu ada pasokan konversi di Rp180.',
        visualCue: 'Batang unlock/dilusi meningkat sementara harga induk terseret turun menembus Rp200.',
        linkedTheoryId: 'theory-1541',
      },
      {
        id: 'war-s4',
        stepOrder: 4,
        stageTag: 'Penyesuaian',
        shortLabel: 'Induk Terkoreksi & Waran Padam',
        title: 'Harga Menyatu ke Nilai Wajar Pasca-Dilusi',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Ketika harga induk jatuh di bawah harga tebus Rp180, nilai intrinsik waran turun ke nol dan spekulasi padam.',
        supplyMechanism:
          'Stabilitas baru tercapai setelah pasar memperhitungkan seluruh jumlah saham beredar penuh.',
        behavioralTrap:
          'Menahan waran hingga kedaluwarsa tanpa memahami penyusutan nilai waktu (time decay).',
        visualCue: 'Kurva harga turun di bawah harga tebus Rp180 menuju pita nilai wajar.',
        linkedTheoryId: 'theory-0091',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', basePrice: 150, fairValue: 132, tradableSupplyPct: 15, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'IPO Rp150 + bonus waran 2:1 (tebus Rp180)' },
      { periodIndex: 1, label: 'H2', basePrice: 202, fairValue: 132, tradableSupplyPct: 15, unlockDeltaPct: 0, limitStatus: 'ARA', supplyNote: 'ARA hari ke-1 · euforia waran', eventTag: 'Hype Waran' },
      { periodIndex: 2, label: 'H3', basePrice: 252, fairValue: 132, tradableSupplyPct: 16, unlockDeltaPct: 1, limitStatus: 'ARA', supplyNote: 'Di atas harga tebus Rp180' },
      { periodIndex: 3, label: 'H4', basePrice: 274, fairValue: 134, tradableSupplyPct: 18, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Premi tinggi tarik minat jual awal' },
      { periodIndex: 4, label: 'H5', basePrice: 268, fairValue: 134, tradableSupplyPct: 21, unlockDeltaPct: 3, limitStatus: 'normal', supplyNote: 'Distribusi waran di pucuk' },
      { periodIndex: 5, label: 'H6', basePrice: 254, fairValue: 134, tradableSupplyPct: 24, unlockDeltaPct: 3, limitStatus: 'normal', supplyNote: 'Periode konversi waran segera buka', eventTag: 'Buka Tebus' },
      { periodIndex: 6, label: 'H7', basePrice: 236, fairValue: 135, tradableSupplyPct: 31, unlockDeltaPct: 7, limitStatus: 'UNLOCK', supplyNote: 'Konversi batch #1 · jual arbitrase' },
      { periodIndex: 7, label: 'H8', basePrice: 212, fairValue: 135, tradableSupplyPct: 38, unlockDeltaPct: 7, limitStatus: 'UNLOCK', supplyNote: 'Atap suplai tekan harga ke Rp212', eventTag: 'Dilusi Aktif' },
      { periodIndex: 8, label: 'H9', basePrice: 192, fairValue: 136, tradableSupplyPct: 43, unlockDeltaPct: 5, limitStatus: 'normal', supplyNote: 'Mendekati harga tebus Rp180' },
      { periodIndex: 9, label: 'H10', basePrice: 174, fairValue: 136, tradableSupplyPct: 46, unlockDeltaPct: 3, limitStatus: 'normal', supplyNote: 'Jebol di bawah tebus · waran meredup' },
      { periodIndex: 10, label: 'H11', basePrice: 160, fairValue: 137, tradableSupplyPct: 48, unlockDeltaPct: 2, limitStatus: 'normal', supplyNote: 'Investor waran rugi time decay' },
      { periodIndex: 11, label: 'H12', basePrice: 148, fairValue: 138, tradableSupplyPct: 49, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Tembus di bawah harga IPO Rp150' },
      { periodIndex: 12, label: 'H13', basePrice: 140, fairValue: 138, tradableSupplyPct: 50, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Mendekati nilai wajar pasca-dilusi' },
      { periodIndex: 13, label: 'H14', basePrice: 134, fairValue: 139, tradableSupplyPct: 50, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Spekulasi waran hampir nol' },
      { periodIndex: 14, label: 'H15', basePrice: 136, fairValue: 140, tradableSupplyPct: 50, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Ekuilibrium baru tercapai' },
      { periodIndex: 15, label: 'H16', basePrice: 139, fairValue: 142, tradableSupplyPct: 50, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Valuasi sehat tanpa premi semu' },
    ],
    checkpoints: [
      {
        id: 'war-k1',
        code: 'K1',
        periodIndex: 2,
        headline: 'Induk terbang ke Rp252 (+68% di atas IPO) dan harga waran melambung liar',
        marketSituationNote: 'Nilai paritas (harga tebus Rp180 + harga waran) sudah melampaui harga induk.',
        options: [
          {
            id: 'war-k1-a',
            label: 'A',
            actionText: 'Jual bonus waran di premi mahal untuk mengamankan keuntungan tanpa menunggu dilusi',
            outcome: 'optimal',
            baseReturnPct: 3.9,
            floatRiskMult: 0.03,
            unlockRiskMult: 0.03,
            disciplineScore: 96,
            diagnosis: 'Cerdas: memanfaatkan premi irasional pembeli waran untuk mengunci hasil nyata.',
            playbookRule: 'Waran gratis paling bernilai saat dijual ketika euforia memuncak, bukan disimpan sampai akhir.',
            linkedTheoryId: 'theory-1571',
          },
          {
            id: 'war-k1-b',
            label: 'B',
            actionText: 'Hitung valuasi fully-diluted terlebih dahulu sebelum memutuskan menahan saham induk',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 87,
            diagnosis: 'Tepat sasaran: menyertakan potensi saham baru mencegah kesalahan hitung rasio laba.',
            playbookRule: 'Gunakan jumlah saham dilusi penuh saat menilai emiten yang memiliki waran besar.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'war-k1-c',
            label: 'C',
            actionText: 'Beli tambahan waran di pasar reguler karena tertarik pergerakan naik harian yang lebih tinggi',
            outcome: 'risky',
            baseReturnPct: -2.6,
            floatRiskMult: -0.045,
            unlockRiskMult: -0.04,
            disciplineScore: 28,
            diagnosis: 'Overconfidence: leverage tinggi tanpa cek paritas berisiko kehilangan sebagian besar modal.',
            playbookRule: 'Hindari membeli waran dengan premi paritas mahal menjelang pembukaan konversi.',
            linkedTheoryId: 'theory-0441',
          },
          {
            id: 'war-k1-d',
            label: 'D',
            actionText: 'Jual saham induk lalu pindahkan 100% modal ke waran untuk "leverage maksimal"',
            outcome: 'trap',
            baseReturnPct: -5.5,
            floatRiskMult: -0.075,
            unlockRiskMult: -0.06,
            disciplineScore: 6,
            diagnosis: 'Risiko ekstrem: jika induk turun di bawah harga tebus Rp180, nilai intrinsik waran menjadi nol.',
            playbookRule: 'Waran punya batas waktu; jangan pernah memperlakukannya sama seperti saham induk.',
            linkedTheoryId: 'theory-1571',
          },
        ],
      },
      {
        id: 'war-k2',
        code: 'K2',
        periodIndex: 6,
        headline: 'Periode konversi dibuka! Batch #1 menambah pasokan aktif +7% dan induk turun ke Rp236',
        marketSituationNote: 'Pemegang waran meraup selisih bersih dengan menebus di Rp180 lalu menjual di papan reguler.',
        options: [
          {
            id: 'war-k2-a',
            label: 'A',
            actionText: 'Realisasi profit induk sebelum gelombang konversi berikutnya menekan mendekati Rp180',
            outcome: 'optimal',
            baseReturnPct: 3.3,
            floatRiskMult: 0.025,
            unlockRiskMult: 0.03,
            disciplineScore: 95,
            diagnosis: 'Taktis: membaca mekanisme arbitrase konversi yang menekan atap harga.',
            playbookRule: 'Selama harga induk jauh di atas harga tebus, suplai arbitrase akan terus mengalir.',
            linkedTheoryId: 'theory-1541',
          },
          {
            id: 'war-k2-b',
            label: 'B',
            actionText: 'Pasang batas keluar ketat di Rp215 agar tidak ikut terseret jika support patah',
            outcome: 'prudent',
            baseReturnPct: 2.2,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.02,
            disciplineScore: 84,
            diagnosis: 'Disiplin: mencegah kerugian berubah parah saat tekanan dilusi bertambah.',
            playbookRule: 'Tetapkan batas harga berbasis struktur pasokan, bukan angan-angan.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'war-k2-c',
            label: 'C',
            actionText: 'Tetap menahan dengan keyakinan dana tebusan waran otomatis langsung melambungkan harga',
            outcome: 'risky',
            baseReturnPct: -1.9,
            floatRiskMult: -0.03,
            unlockRiskMult: -0.035,
            disciplineScore: 34,
            diagnosis: 'Keliru memahami waktu: dana masuk ke kas baru terasa di kinerja kuartal mendatang, bukan menahan suplai hari ini.',
            playbookRule: 'Pisahkan efek kas jangka panjang dari tekanan jual jangka pendek konversi.',
            linkedTheoryId: 'theory-0091',
          },
          {
            id: 'war-k2-d',
            label: 'D',
            actionText: 'Menebus waran dalam jumlah besar padahal selisih harga terhadap risiko turun makin sempit',
            outcome: 'trap',
            baseReturnPct: -4.2,
            floatRiskMult: -0.05,
            unlockRiskMult: -0.05,
            disciplineScore: 12,
            diagnosis: 'Menambah risiko dilusi di tengah tren menurun yang dapat menggerus nilai di bawah harga tebus.',
            playbookRule: 'Jangan menebus waran tanpa membandingkan harga saham induk setelah jeda pencatatan.',
            linkedTheoryId: 'theory-1571',
          },
        ],
      },
      {
        id: 'war-k3',
        code: 'K3',
        periodIndex: 11,
        headline: 'Induk menembus ke bawah IPO di Rp148 dan mendekati nilai wajar pasca-dilusi Rp138',
        marketSituationNote: 'Sebagian besar pasokan waran sudah tercerna karena harga di bawah tebus Rp180.',
        options: [
          {
            id: 'war-k3-a',
            label: 'A',
            actionText: 'Mulai menilai ulang fundamental bersih emiten tanpa bias dari euforia waran awal',
            outcome: 'optimal',
            baseReturnPct: 2.7,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 93,
            diagnosis: 'Matang: ketika overhang dilusi mereda, fokus kembali murni ke kualitas arus kas dan pertumbuhan.',
            playbookRule: 'Gunakan kondisi pasca-dilusi untuk menyaring emiten yang benar-benar tumbuh.',
            linkedTheoryId: 'theory-0091',
          },
          {
            id: 'war-k3-b',
            label: 'B',
            actionText: 'Tunggu bukti pendapatan dari dana IPO & waran masuk ke laporan laba rugi',
            outcome: 'prudent',
            baseReturnPct: 2.0,
            floatRiskMult: 0.01,
            unlockRiskMult: 0.01,
            disciplineScore: 86,
            diagnosis: 'Hati-hati: memastikan manajemen mengeksekusi rencana penggunaan dana sesuai prospektus.',
            playbookRule: 'Pantau realisasi penggunaan dana IPO pada laporan keterbukaan informasi.',
            linkedTheoryId: 'theory-0041',
          },
          {
            id: 'war-k3-c',
            label: 'C',
            actionText: 'Beli waran murah "receh" hanya karena harganya tampak 90% lebih rendah dari puncak',
            outcome: 'risky',
            baseReturnPct: -2.3,
            floatRiskMult: -0.035,
            unlockRiskMult: -0.03,
            disciplineScore: 30,
            diagnosis: 'Jebakan murah semu: waran jauh di bawah harga tebus sangat rentan berakhir tak bernilai.',
            playbookRule: 'Harga nominal kecil tidak membuat instrumen berbatas waktu menjadi murah.',
            linkedTheoryId: 'theory-0421',
          },
          {
            id: 'war-k3-d',
            label: 'D',
            actionText: 'All-in induk dengan alasan wajib balik ke harga tebus waran Rp180',
            outcome: 'trap',
            baseReturnPct: -3.6,
            floatRiskMult: -0.045,
            unlockRiskMult: -0.04,
            disciplineScore: 16,
            diagnosis: 'Bias jangkar: pasar sama sekali tidak berkewajiban menaikkan harga demi menyelamatkan pemegang waran.',
            playbookRule: 'Nilai perusahaan ditentukan arus kas masa depan, bukan harga tebus di prospektus.',
            linkedTheoryId: 'theory-0401',
          },
        ],
      },
    ],
  },
  {
    id: 'ipo-quality-turnaround',
    shortTitle: 'IPO Berkualitas (Pembanding)',
    title: 'IPO Valuasi Wajar & Peluang Koreksi Sehat (Bukan Jebakan)',
    categoryTag: 'Studi Pembanding',
    difficulty: 'Lanjutan',
    marketContext: 'Saham Infrastruktur/Medis · Valuasi Diskon',
    ipoOfferingPrice: 500,
    lockupDurationLabel: 'Float 28% Sehat · Lock-Up Bertahap',
    whySummary:
      'Tidak semua saham IPO adalah jebakan. Emiten dengan porsi free float sehat, valuasi di bawah rata-rata industri, penggunaan dana ekspansi produktif, dan pertumbuhan laba konsisten justru memberi peluang akumulasi menarik saat koreksi awal terjadi.',
    hypeSurfaceText:
      'Tidak viral di media sosial, tanpa bonus waran, dan sempat turun tipis di minggu pertama sehingga dianggap "IPO gagal" oleh pemburu ARA.',
    supplyRealityText:
      'Free float cukup likuid (28%), hampir tanpa tekanan unlock mendadak, dan kas IPO langsung dipakai membangun kapasitas yang menaikkan nilai wajar fundamental.',
    actionSummary:
      'Bedakan koreksi wajar pada saham berkualitas dari kaskade distribusi jebakan; cicil bertahap ketika harga berada di bawah nilai wajar dengan bukti kinerja kuartalan.',
    defaultParams: {
      freeFloatPct: 28,
      unlockPressurePct: 22,
    },
    relatedTheoryIds: ['theory-0001', 'theory-0041', 'theory-0081', 'theory-1531'],
    causalSteps: [
      {
        id: 'qlt-s1',
        stepOrder: 1,
        stageTag: 'Sepi Hype',
        shortLabel: 'Listing Tenang Tanpa ARA',
        title: 'Minim Euforia Justru Menghindari Premi Berlebihan',
        highlightStartIdx: 0,
        highlightEndIdx: 3,
        whyItHappens:
          'Porsi publik cukup besar dan tidak adanya gimmick membuat pemburu spekulasi jangka pendek memilih pergi.',
        supplyMechanism:
          'Free float 28% menyerap tekanan jual awal secara teratur tanpa lonjakan ARA atau ARB liar.',
        behavioralTrap:
          'Menganggap saham IPO tidak menarik hanya karena gagal ARA di hari pertama.',
        visualCue: 'Harga bergerak dekat dengan garis nilai wajar tanpa jurang premi ekstrem.',
        linkedTheoryId: 'theory-1531',
      },
      {
        id: 'qlt-s2',
        stepOrder: 2,
        stageTag: 'Koreksi Sehat',
        shortLabel: 'Margin of Safety Terbentuk',
        title: 'Penjual Jangka Pendek Menciptakan Diskon Fundamental',
        highlightStartIdx: 4,
        highlightEndIdx: 7,
        whyItHappens:
          'Trader yang mengharap cuan kilat bosan lalu melepas saham di bawah harga perdana Rp500.',
        supplyMechanism:
          'Pasokan beredar tetap stabil dan penurunan terjadi dengan volume moderat tanpa banjir unlock.',
        behavioralTrap:
          'Ikut mencap emiten buruk hanya karena harganya sementara di bawah harga penawaran.',
        visualCue: 'Kurva harga turun sedikit di bawah garis nilai wajar yang justru perlahan naik.',
        linkedTheoryId: 'theory-0001',
      },
      {
        id: 'qlt-s3',
        stepOrder: 3,
        stageTag: 'Eksekusi Dana',
        shortLabel: 'Bukti Laba Kuartalan Naik',
        title: 'Kinerja Riil Mengangkat Nilai Wajar Secara Berkelanjutan',
        highlightStartIdx: 8,
        highlightEndIdx: 11,
        whyItHappens:
          'Dana IPO digunakan untuk ekspansi aset produktif (bukan bayar utang pemegang lama) sehingga arus kas tumbuh.',
        supplyMechanism:
          'Permintaan institusi jangka panjang mulai menyerap pasokan beredar secara konsisten.',
        behavioralTrap:
          'Menjual impas begitu harga menyentuh Rp500 hanya karena ingin cepat lega.',
        visualCue: 'Garis harga kembali memotong ke atas nilai wajar diikuti tren naik tenang.',
        linkedTheoryId: 'theory-0041',
      },
      {
        id: 'qlt-s4',
        stepOrder: 4,
        stageTag: 'Re-Rating',
        shortLabel: 'Apresiasi Sehat Pasca-Lock-Up',
        title: 'Pasar Memberi Premi Wajar Pada Eksekusi Terbukti',
        highlightStartIdx: 12,
        highlightEndIdx: 15,
        whyItHappens:
          'Bahkan saat lock-up bertahap dibuka tipis, kepercayaan institusi menahan tekanan dan tren naik berlanjut.',
        supplyMechanism:
          'Likuiditas dua sisi seimbang sehingga volatilitas tetap terkendali dibanding saham gorengan.',
        behavioralTrap:
          'Menolak masuk karena terlalu sinis akibat pengalaman pahit di IPO hype sebelumnya.',
        visualCue: 'Harga naik bertahap seirama dengan kenaikan nilai wajar perusahaan.',
        linkedTheoryId: 'theory-0081',
      },
    ],
    timeline: [
      { periodIndex: 0, label: 'H1', basePrice: 500, fairValue: 530, tradableSupplyPct: 28, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Listing wajar di bawah nilai intrinsik' },
      { periodIndex: 1, label: 'H2', basePrice: 515, fairValue: 532, tradableSupplyPct: 28, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Likuiditas sehat dua arah' },
      { periodIndex: 2, label: 'H3', basePrice: 490, fairValue: 535, tradableSupplyPct: 29, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Pemburu ARA mulai keluar' },
      { periodIndex: 3, label: 'H4', basePrice: 472, fairValue: 540, tradableSupplyPct: 29, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Diskon 12% di bawah nilai wajar' },
      { periodIndex: 4, label: 'H5', basePrice: 460, fairValue: 546, tradableSupplyPct: 30, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Volume jual melambat di Rp460', eventTag: 'Area Diskon' },
      { periodIndex: 5, label: 'H6', basePrice: 468, fairValue: 552, tradableSupplyPct: 30, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Institusi mulai cicil tenang' },
      { periodIndex: 6, label: 'H7', basePrice: 485, fairValue: 560, tradableSupplyPct: 30, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Ekspansi pabrik beroperasi lebih cepat' },
      { periodIndex: 7, label: 'H8', basePrice: 512, fairValue: 572, tradableSupplyPct: 31, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Laba kuartal I lampaui target', eventTag: 'Laba Tumbuh' },
      { periodIndex: 8, label: 'H9', basePrice: 540, fairValue: 585, tradableSupplyPct: 31, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Tembus kembali di atas harga IPO' },
      { periodIndex: 9, label: 'H10', basePrice: 565, fairValue: 598, tradableSupplyPct: 32, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Re-rating bertahap oleh dana kelola' },
      { periodIndex: 10, label: 'H11', basePrice: 555, fairValue: 610, tradableSupplyPct: 36, unlockDeltaPct: 4, limitStatus: 'normal', supplyNote: 'Lock-up mini terserap mulus', eventTag: 'Unlock Terserap' },
      { periodIndex: 11, label: 'H12', basePrice: 582, fairValue: 622, tradableSupplyPct: 36, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Tidak ada aksi jual agresif' },
      { periodIndex: 12, label: 'H13', basePrice: 610, fairValue: 635, tradableSupplyPct: 37, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Kinerja semester menguat' },
      { periodIndex: 13, label: 'H14', basePrice: 635, fairValue: 648, tradableSupplyPct: 37, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Mendekati nilai wajar baru' },
      { periodIndex: 14, label: 'H15', basePrice: 652, fairValue: 660, tradableSupplyPct: 37, unlockDeltaPct: 0, limitStatus: 'normal', supplyNote: 'Apresiasi stabil berkelanjutan' },
      { periodIndex: 15, label: 'H16', basePrice: 670, fairValue: 675, tradableSupplyPct: 38, unlockDeltaPct: 1, limitStatus: 'normal', supplyNote: 'Tren jangka panjang terkonfirmasi' },
    ],
    checkpoints: [
      {
        id: 'qlt-k1',
        code: 'K1',
        periodIndex: 4,
        headline: 'Sepi hype! Harga turun ke Rp460 meski nilai wajar naik ke Rp546 dan float sehat 28%',
        marketSituationNote: 'Tidak ada gimmick waran dan dana IPO dialokasikan penuh untuk ekspansi kapasitas.',
        options: [
          {
            id: 'qlt-k1-a',
            label: 'A',
            actionText: 'Cicil akumulasi terukur karena margin of safety terbuka dengan struktur pasokan sehat',
            outcome: 'optimal',
            baseReturnPct: 3.7,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.02,
            disciplineScore: 96,
            diagnosis: 'Berpikir independen: Anda memisahkan saham sepi berkualitas dari jebakan hype beracun.',
            playbookRule: 'Koreksi di bawah nilai wajar tanpa banjir unlock adalah peluang riset terbaik pasca-IPO.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'qlt-k1-b',
            label: 'B',
            actionText: 'Masuk porsi uji coba kecil sambil menanti rilis laporan keuangan kuartal pertama',
            outcome: 'prudent',
            baseReturnPct: 2.6,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.012,
            disciplineScore: 88,
            diagnosis: 'Rapi: menguji tesis secara terkendali sampai bukti operasional terbit.',
            playbookRule: 'Porsi awal kecil memberi ruang evaluasi tanpa tekanan psikologis.',
            linkedTheoryId: 'theory-0041',
          },
          {
            id: 'qlt-k1-c',
            label: 'C',
            actionText: 'Mencap saham ini "IPO gagal" hanya karena tidak viral dan tidak ARA hari pertama',
            outcome: 'risky',
            baseReturnPct: -1.4,
            floatRiskMult: -0.02,
            unlockRiskMult: -0.015,
            disciplineScore: 38,
            diagnosis: 'Bias kebisingan: mengira saham terbaik harus selalu berteriak di hari pertama pencatatan.',
            playbookRule: 'Kualitas bisnis tidak diukur dari ramainya linimasa media sosial.',
            linkedTheoryId: 'theory-0461',
          },
          {
            id: 'qlt-k1-d',
            label: 'D',
            actionText: 'Cut loss panik di Rp460 lalu pindah mengejar saham IPO lain yang sedang ARA ke-4',
            outcome: 'trap',
            baseReturnPct: -4.2,
            floatRiskMult: -0.04,
            unlockRiskMult: -0.03,
            disciplineScore: 10,
            diagnosis: 'Salah kaprah: membuang aset diskon sehat demi mengejar risiko gelembung baru.',
            playbookRule: 'Bandingkan selalu valuasi dan struktur float sebelum berpindah posisi.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
      {
        id: 'qlt-k2',
        code: 'K2',
        periodIndex: 7,
        headline: 'Laba kuartal I melampaui proyeksi; harga pulih ke Rp512 (nilai wajar naik ke Rp572)',
        marketSituationNote: 'Bukti ekspansi aset mulai menghasilkan arus kas positif tanpa dilusi.',
        options: [
          {
            id: 'qlt-k2-a',
            label: 'A',
            actionText: 'Tambahkan posisi bertahap karena tesis fundamental dan valuasi masih terkonfirmasi',
            outcome: 'optimal',
            baseReturnPct: 3.4,
            floatRiskMult: 0.02,
            unlockRiskMult: 0.015,
            disciplineScore: 95,
            diagnosis: 'Konsisten: memperbesar alokasi saat risiko eksekusi bisnis menurun nyata.',
            playbookRule: 'Tambahkan pada kekuatan kinerja riil, bukan pada rumor kosong.',
            linkedTheoryId: 'theory-0081',
          },
          {
            id: 'qlt-k2-b',
            label: 'B',
            actionText: 'Tahan posisi awal dengan tenang dan pantau progres jadwal unlock bertahap di depan',
            outcome: 'prudent',
            baseReturnPct: 2.5,
            floatRiskMult: 0.015,
            unlockRiskMult: 0.01,
            disciplineScore: 87,
            diagnosis: 'Disiplin: menjaga eksposur tetap proporsional sambil membiarkan compounding bekerja.',
            playbookRule: 'Tetap periksa kalender pasokan sekalipun pada saham berkualitas.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'qlt-k2-c',
            label: 'C',
            actionText: 'Jual cepat seluruh posisi di Rp512 karena senang sudah impas tipis dari harga IPO',
            outcome: 'risky',
            baseReturnPct: -1.1,
            floatRiskMult: -0.015,
            unlockRiskMult: -0.01,
            disciplineScore: 42,
            diagnosis: 'Disposition effect: memangkas potensi apresiasi tepat ketika perusahaan mulai membuktikan nilai.',
            playbookRule: 'Jangan keluar dari pemenang fundamental hanya karena lega kembali impas.',
            linkedTheoryId: 'theory-0411',
          },
          {
            id: 'qlt-k2-d',
            label: 'D',
            actionText: 'Buka posisi short karena berasumsi semua saham IPO pasti akan rontok di bawah Rp400',
            outcome: 'trap',
            baseReturnPct: -3.8,
            floatRiskMult: -0.035,
            unlockRiskMult: -0.025,
            disciplineScore: 14,
            diagnosis: 'Generalisasi berbahaya: menyamaratakan saham diskon sehat dengan gelembung float sempit.',
            playbookRule: 'Setiap tesis pasar wajib diuji dari valuasi dan pasokan spesifiknya.',
            linkedTheoryId: 'theory-0481',
          },
        ],
      },
      {
        id: 'qlt-k3',
        code: 'K3',
        periodIndex: 10,
        headline: 'Unlock mini +4% muncul tetapi langsung terserap tenang di Rp555 (nilai wajar Rp610)',
        marketSituationNote: 'Tidak ada aksi jual agresif; struktur harga tetap membentuk higher low sehat.',
        options: [
          {
            id: 'qlt-k3-a',
            label: 'A',
            actionText: 'Pertahankan posisi inti dan kawal risiko dengan trailing stop longgar berbasis kinerja',
            outcome: 'optimal',
            baseReturnPct: 2.9,
            floatRiskMult: 0.018,
            unlockRiskMult: 0.015,
            disciplineScore: 95,
            diagnosis: 'Sangat baik: membuktikan pasar institusi bersedia menyerap pasokan tambahan pada valuasi sehat.',
            playbookRule: 'Unlock kecil yang terserap tanpa merusak tren justru menegaskan kekuatan permintaan.',
            linkedTheoryId: 'theory-0041',
          },
          {
            id: 'qlt-k3-b',
            label: 'B',
            actionText: 'Ambil profit parsial 20% bila porsi sudah melampaui batas alokasi portofolio',
            outcome: 'prudent',
            baseReturnPct: 2.1,
            floatRiskMult: 0.012,
            unlockRiskMult: 0.01,
            disciplineScore: 86,
            diagnosis: 'Tertib manajemen portofolio: menjaga keseimbangan risiko tanpa kehilangan tren inti.',
            playbookRule: 'Rebalancing terukur selalu lebih sehat daripada menjual habis karena panik.',
            linkedTheoryId: 'theory-0001',
          },
          {
            id: 'qlt-k3-c',
            label: 'C',
            actionText: 'Jual panik seluruh barang hanya karena membaca label kata "unlock" tanpa cek besarnya',
            outcome: 'risky',
            baseReturnPct: -1.3,
            floatRiskMult: -0.02,
            unlockRiskMult: -0.015,
            disciplineScore: 40,
            diagnosis: 'Reaksi kaku: tidak semua pelepasan saham memicu banjir pasokan jika ukurannya kecil dan valuasi murah.',
            playbookRule: 'Ukur persentase pasokan baru terhadap rata-rata volume harian, bukan sekadar judul berita.',
            linkedTheoryId: 'theory-1531',
          },
          {
            id: 'qlt-k3-d',
            label: 'D',
            actionText: 'Kejar dengan margin penuh di Rp555 karena yakin saham tidak akan pernah terkoreksi lagi',
            outcome: 'trap',
            baseReturnPct: -3.2,
            floatRiskMult: -0.03,
            unlockRiskMult: -0.025,
            disciplineScore: 18,
            diagnosis: 'Terlalu percaya diri: bahkan saham berkualitas tetap mengalami volatilitas siklus pasar.',
            playbookRule: 'Leverage tidak pernah diperlukan untuk menikmati pertumbuhan bisnis yang baik.',
            linkedTheoryId: 'theory-0441',
          },
        ],
      },
    ],
  },
];

export function getIpoLockupScenarioById(id: string): IpoLockupScenario {
  return (
    IPO_LOCKUP_SCENARIOS.find((s) => s.id === id) ?? IPO_LOCKUP_SCENARIOS[0]
  );
}

export function computeIpoLockupSummary(
  scenario: IpoLockupScenario,
  playheadIndex: number,
  decisionsByCheckpointId: Record<string, string>,
  params: IpoLockupParams
): IpoLockupRunSummary {
  const safeFloat = clamp(Math.round(params.freeFloatPct), 5, 40);
  const safeUnlock = clamp(Math.round(params.unlockPressurePct), 0, 100);
  const safePlayhead = clamp(Math.round(playheadIndex), 0, scenario.timeline.length - 1);

  // Lower free float amplifies overshoot above fair value and crash elasticity
  const floatDiff = scenario.defaultParams.freeFloatPct - safeFloat;
  const floatAmp = clamp(1 + floatDiff * 0.028, 0.72, 1.55);
  const unlockMult = clamp(safeUnlock / Math.max(1, scenario.defaultParams.unlockPressurePct || 50), 0.25, 1.8);

  const simulatedTimeline: SimulatedIpoPoint[] = scenario.timeline.map((pt) => {
    const gap = pt.basePrice - pt.fairValue;
    const isHypeZone = gap > 0;
    const unlockShockDrag =
      pt.unlockDeltaPct > 0
        ? Math.min(0.45, (pt.unlockDeltaPct / 100) * (safeUnlock / 60) * 1.15)
        : 0;
    const adjustedGap = isHypeZone
      ? gap * floatAmp * (1 - unlockShockDrag * 0.55)
      : gap * clamp(1 + (safeUnlock - 45) * 0.004, 0.78, 1.32);
    const simulatedPrice = Math.max(50, Math.round(pt.fairValue + adjustedGap));
    const premiumToFairPct = round2(((simulatedPrice - pt.fairValue) / Math.max(1, pt.fairValue)) * 100);
    const returnFromIpoPct = round2(((simulatedPrice - scenario.ipoOfferingPrice) / Math.max(1, scenario.ipoOfferingPrice)) * 100);
    const effectiveUnlockDeltaPct = round2(pt.unlockDeltaPct * clamp(unlockMult, 0.4, 1.7));
    const effectiveTradablePct = round2(
      clamp(
        safeFloat + (pt.tradableSupplyPct - scenario.defaultParams.freeFloatPct) * clamp(unlockMult, 0.5, 1.45),
        5,
        95
      )
    );

    return {
      ...pt,
      simulatedPrice,
      premiumToFairPct,
      returnFromIpoPct,
      effectiveTradablePct,
      effectiveUnlockDeltaPct,
    };
  });

  const currentPt = simulatedTimeline[safePlayhead];
  const currentPremiumPct = currentPt.premiumToFairPct;
  const currentReturnFromIpoPct = currentPt.returnFromIpoPct;
  const currentTradablePct = currentPt.effectiveTradablePct;
  const currentUnlockDeltaPct = currentPt.effectiveUnlockDeltaPct;

  const isQuality = scenario.id === 'ipo-quality-turnaround';
  const verdict: IpoVerdict =
    currentPremiumPct >= 55 || (safeFloat <= 14 && currentPremiumPct >= 25)
      ? 'jebakan_hype'
      : currentUnlockDeltaPct >= 5 || (safeUnlock >= 65 && !isQuality && currentPremiumPct > 5)
        ? 'waspada_unlock'
        : isQuality || (currentPremiumPct <= 20 && safeUnlock < 55)
          ? 'koreksi_sehat'
          : 'waspada_unlock';

  const riskScore = Math.round(
    clamp(
      Math.max(0, currentPremiumPct) * 0.42 +
        Math.max(0, 26 - safeFloat) * 1.65 +
        safeUnlock * 0.34,
      8,
      98
    )
  );

  const calcOptionReturn = (opt: IpoCheckpointOption): number =>
    round2(
      opt.baseReturnPct +
        (scenario.defaultParams.freeFloatPct - safeFloat) * opt.floatRiskMult +
        (safeUnlock - scenario.defaultParams.unlockPressurePct) * opt.unlockRiskMult
    );

  const checkpointEvals: EvaluatedIpoDecision[] = scenario.checkpoints.map((cp) => {
    const chosenId = decisionsByCheckpointId[cp.id];
    const selectedOption = cp.options.find((o) => o.id === chosenId) ?? null;
    return {
      checkpoint: cp,
      selectedOption,
      effectiveReturnPct: selectedOption ? calcOptionReturn(selectedOption) : null,
    };
  });

  const answeredEvals = checkpointEvals.filter((e) => e.selectedOption !== null);
  const answeredCount = answeredEvals.length;
  const isCompleted = answeredCount === scenario.checkpoints.length;

  const optimalNetReturnPct = round2(
    scenario.checkpoints.reduce((acc, cp) => {
      const opt = cp.options.find((o) => o.outcome === 'optimal') ?? cp.options[0];
      return acc + calcOptionReturn(opt);
    }, 0)
  );
  const trapNetReturnPct = round2(
    scenario.checkpoints.reduce((acc, cp) => {
      const trap =
        cp.options.find((o) => o.outcome === 'trap') ?? cp.options[cp.options.length - 1];
      return acc + calcOptionReturn(trap);
    }, 0)
  );

  const playerNetReturnPct = round2(
    answeredEvals.reduce((acc, e) => acc + (e.effectiveReturnPct ?? 0), 0)
  );
  const disciplineScore =
    answeredCount > 0
      ? Math.round(
          answeredEvals.reduce(
            (acc, e) => acc + (e.selectedOption?.disciplineScore ?? 0),
            0
          ) / answeredCount
        )
      : 0;
  const disciplineEdgePct = round2(Math.max(0, optimalNetReturnPct - trapNetReturnPct));

  return {
    verdict,
    currentPrice: currentPt.simulatedPrice,
    currentFairValue: currentPt.fairValue,
    currentPremiumPct,
    currentReturnFromIpoPct,
    currentTradablePct,
    currentUnlockDeltaPct,
    currentLimitStatus: currentPt.limitStatus,
    riskScore,
    isCompleted,
    answeredCount,
    playerNetReturnPct,
    optimalNetReturnPct,
    trapNetReturnPct,
    disciplineScore,
    disciplineEdgePct,
    simulatedTimeline,
    checkpointEvals,
  };
}

export function createDefaultIpoLockupLabState(): IpoLockupLabLocalState {
  const now = new Date().toISOString();
  const scenarios: Record<string, IpoLockupCaseProgress> = {};
  for (const s of IPO_LOCKUP_SCENARIOS) {
    scenarios[s.id] = {
      scenarioId: s.id,
      playheadIndex: s.checkpoints[0].periodIndex,
      activeStepOrder: 1,
      visitedStepOrders: [1],
      decisionsByCheckpointId: {},
      params: { ...s.defaultParams },
      reflectionNote: '',
      updatedAtIso: now,
    };
  }
  return {
    activeScenarioId: IPO_LOCKUP_SCENARIOS[0].id,
    scenarios,
    updatedAtIso: now,
  };
}

export function loadIpoLockupLabState(): IpoLockupLabLocalState {
  const fallback = createDefaultIpoLockupLabState();
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(IPO_LOCKUP_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<IpoLockupLabLocalState>;
    const merged: Record<string, IpoLockupCaseProgress> = { ...fallback.scenarios };
    if (parsed.scenarios && typeof parsed.scenarios === 'object') {
      for (const s of IPO_LOCKUP_SCENARIOS) {
        const entry = parsed.scenarios[s.id];
        if (entry && typeof entry === 'object') {
          const validOrder: 1 | 2 | 3 | 4 =
            entry.activeStepOrder === 1 ||
            entry.activeStepOrder === 2 ||
            entry.activeStepOrder === 3 ||
            entry.activeStepOrder === 4
              ? entry.activeStepOrder
              : 1;
          const validVisited: Array<1 | 2 | 3 | 4> = Array.isArray(entry.visitedStepOrders)
            ? entry.visitedStepOrders.filter(
                (v): v is 1 | 2 | 3 | 4 => v === 1 || v === 2 || v === 3 || v === 4
              )
            : [1];
          const cleanDecisions: Record<string, string> = {};
          if (
            entry.decisionsByCheckpointId &&
            typeof entry.decisionsByCheckpointId === 'object'
          ) {
            for (const cp of s.checkpoints) {
              const val = entry.decisionsByCheckpointId[cp.id];
              if (typeof val === 'string' && cp.options.some((o) => o.id === val)) {
                cleanDecisions[cp.id] = val;
              }
            }
          }
          merged[s.id] = {
            scenarioId: s.id,
            playheadIndex:
              typeof entry.playheadIndex === 'number'
                ? clamp(Math.round(entry.playheadIndex), 0, 15)
                : s.checkpoints[0].periodIndex,
            activeStepOrder: validOrder,
            visitedStepOrders: validVisited.length > 0 ? validVisited : [1],
            decisionsByCheckpointId: cleanDecisions,
            params: {
              freeFloatPct:
                typeof entry.params?.freeFloatPct === 'number'
                  ? clamp(Math.round(entry.params.freeFloatPct), 5, 40)
                  : s.defaultParams.freeFloatPct,
              unlockPressurePct:
                typeof entry.params?.unlockPressurePct === 'number'
                  ? clamp(Math.round(entry.params.unlockPressurePct), 0, 100)
                  : s.defaultParams.unlockPressurePct,
            },
            reflectionNote:
              typeof entry.reflectionNote === 'string'
                ? entry.reflectionNote.slice(0, 400)
                : '',
            updatedAtIso:
              typeof entry.updatedAtIso === 'string' ? entry.updatedAtIso : fallback.updatedAtIso,
          };
        }
      }
    }
    const validActive = IPO_LOCKUP_SCENARIOS.some((s) => s.id === parsed.activeScenarioId)
      ? (parsed.activeScenarioId as string)
      : IPO_LOCKUP_SCENARIOS[0].id;
    return {
      activeScenarioId: validActive,
      scenarios: merged,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' ? parsed.updatedAtIso : fallback.updatedAtIso,
    };
  } catch {
    return fallback;
  }
}

export function saveIpoLockupLabState(state: IpoLockupLabLocalState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(IPO_LOCKUP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function updateScenarioProgress(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  updater: (prev: IpoLockupCaseProgress, scenario: IpoLockupScenario) => IpoLockupCaseProgress
): IpoLockupLabLocalState {
  const scenario = getIpoLockupScenarioById(scenarioId);
  const existing =
    state.scenarios[scenario.id] ?? createDefaultIpoLockupLabState().scenarios[scenario.id];
  const now = new Date().toISOString();
  const next: IpoLockupLabLocalState = {
    ...state,
    scenarios: {
      ...state.scenarios,
      [scenario.id]: {
        ...updater(existing, scenario),
        updatedAtIso: now,
      },
    },
    updatedAtIso: now,
  };
  saveIpoLockupLabState(next);
  return next;
}

export function setIpoLockupPlayhead(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  playheadIndex: number
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    playheadIndex: clamp(Math.round(playheadIndex), 0, 15),
  }));
}

export function setIpoLockupCausalStep(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  stepOrder: 1 | 2 | 3 | 4
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => {
    const visited = prev.visitedStepOrders.includes(stepOrder)
      ? prev.visitedStepOrders
      : [...prev.visitedStepOrders, stepOrder].sort((a, b) => a - b);
    return {
      ...prev,
      activeStepOrder: stepOrder,
      visitedStepOrders: visited,
    };
  });
}

export function recordIpoLockupDecision(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  checkpointId: string,
  optionId: string
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev, scenario) => {
    const cp = scenario.checkpoints.find((c) => c.id === checkpointId);
    if (!cp || !cp.options.some((o) => o.id === optionId)) return prev;
    return {
      ...prev,
      decisionsByCheckpointId: {
        ...prev.decisionsByCheckpointId,
        [checkpointId]: optionId,
      },
    };
  });
}

export function updateIpoLockupParams(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  patch: Partial<IpoLockupParams>
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    params: {
      freeFloatPct:
        typeof patch.freeFloatPct === 'number'
          ? clamp(Math.round(patch.freeFloatPct), 5, 40)
          : prev.params.freeFloatPct,
      unlockPressurePct:
        typeof patch.unlockPressurePct === 'number'
          ? clamp(Math.round(patch.unlockPressurePct), 0, 100)
          : prev.params.unlockPressurePct,
    },
  }));
}

export function updateIpoLockupReflection(
  state: IpoLockupLabLocalState,
  scenarioId: string,
  note: string
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (prev) => ({
    ...prev,
    reflectionNote: note.slice(0, 400),
  }));
}

export function resetIpoLockupScenario(
  state: IpoLockupLabLocalState,
  scenarioId: string
): IpoLockupLabLocalState {
  return updateScenarioProgress(state, scenarioId, (_prev, scenario) => ({
    scenarioId: scenario.id,
    playheadIndex: scenario.checkpoints[0].periodIndex,
    activeStepOrder: 1,
    visitedStepOrders: [1],
    decisionsByCheckpointId: {},
    params: { ...scenario.defaultParams },
    reflectionNote: '',
    updatedAtIso: new Date().toISOString(),
  }));
}
