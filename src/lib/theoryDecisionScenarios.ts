export type ScenarioDifficulty = 'PEMULA' | 'MENENGAH' | 'LANJUTAN';
export type ScenarioChoiceOutcome = 'optimal' | 'acceptable' | 'risky' | 'trap';

export interface ScenarioChoice {
  id: string;
  code: 'A' | 'B' | 'C' | 'D';
  label: string;
  tacticalRationale: string;
  portfolioReturnPct: number;
  stageDrawdownPct: number;
  scores: {
    valuation: number;
    risk: number;
    behavior: number;
  };
  outcome: ScenarioChoiceOutcome;
  consequenceSummary: string;
  debriefNote: string;
  theoryId: string;
}

export interface ScenarioStage {
  id: string;
  stageNumber: 1 | 2 | 3;
  dateWindow: string;
  title: string;
  situationBrief: string;
  marketMetrics: Array<{ label: string; value: string }>;
  benchmarkStageReturnPct: number;
  choices: ScenarioChoice[];
}

export interface MarketDecisionScenario {
  id: string;
  pairedCaseId: string;
  sectorTag: string;
  accentHex: string;
  difficulty: ScenarioDifficulty;
  tickers: string[];
  title: string;
  subtitle: string;
  initialCapitalIdr: number;
  briefingSummary: string;
  stages: ScenarioStage[];
  relatedTheoryIds: string[];
  bridgeRoute: {
    label: string;
    to: string;
  };
  secondaryBridge?: {
    label: string;
    to: string;
  };
}

export interface ScenarioAttemptRecord {
  scenarioId: string;
  stageChoices: Record<string, string>;
  completed: boolean;
  finalEquityIdr: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  compositeScore: number;
  axisScores: {
    valuation: number;
    risk: number;
    behavior: number;
  };
  updatedAtIso: string;
}

export type ScenarioProgressMap = Record<string, ScenarioAttemptRecord>;

export interface ScenarioRunSummary {
  userEquitySeries: number[];
  optimalEquitySeries: number[];
  benchmarkEquitySeries: number[];
  stageResults: Array<{
    stage: ScenarioStage;
    selectedChoice: ScenarioChoice | null;
    optimalChoice: ScenarioChoice;
  }>;
  completedCount: number;
  isCompleted: boolean;
  finalEquityIdr: number;
  totalReturnPct: number;
  optimalTotalReturnPct: number;
  benchmarkTotalReturnPct: number;
  maxDrawdownPct: number;
  axisScores: {
    valuation: number;
    risk: number;
    behavior: number;
  };
  compositeScore: number;
}

const SCENARIO_STORAGE_KEY = 'wealthrio_theory_decision_scenarios_v1';

export const BEI_DECISION_SCENARIOS: MarketDecisionScenario[] = [
  {
    id: 'sim-coal-cycle-2022',
    pairedCaseId: 'coal-cycle-2021-2023',
    sectorTag: 'Energi & Komoditas',
    accentHex: '#b45309',
    difficulty: 'MENENGAH',
    tickers: ['ADRO', 'PTBA', 'ITMG'],
    title: 'Menavigasi Puncak Siklus & Normalisasi Batu Bara BEI',
    subtitle:
      'Uji ketajaman membedakan PER murah di puncak siklus laba (windfall) dari Margin of Safety komoditas ternormalisasi.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Anda mengelola modal simulasi Rp100 juta di tengah lonjakan harga batu bara global 2021–2023. Tentukan kapan masuk, kapan memangkas eksposur, serta bagaimana menyikapi iming-iming dividen 22% menjelang cum-date.',
    relatedTheoryIds: ['theory-0001', 'theory-1601', 'theory-1681', 'theory-1131', 'theory-3701'],
    bridgeRoute: {
      label: 'Uji Valuasi ADRO',
      to: '/equity-research/valuation?symbol=ADRO',
    },
    secondaryBridge: {
      label: 'Papan Dividen BEI',
      to: '/market-opportunity/dividends',
    },
    stages: [
      {
        id: 'coal-s1',
        stageNumber: 1,
        dateWindow: 'Q3 2021 · Awal Ketidakseimbangan Pasokan',
        title: 'Babak 1: Harga Acuan Menembus USD 165/ton',
        situationBrief:
          'Harga batu bara Newcastle naik dari USD 80 ke USD 165/ton. Saham produsen ber-cash cost rendah masih dihargai pada EV/EBITDA 4,2x dengan kas bersih menebal, sementara konsensus masih memakai asumsi harga USD 85/ton.',
        marketMetrics: [
          { label: 'Newcastle Spot', value: 'USD 165/ton' },
          { label: 'EV/EBITDA Trailing', value: '4,2x' },
          { label: 'Cash Cost vs Margin', value: 'USD 42/ton · Kas Bersih 25% MCap' },
        ],
        benchmarkStageReturnPct: 12,
        choices: [
          {
            id: 'coal-s1-a',
            code: 'A',
            label: 'Alokasi 25% bertahap berbasis valuasi mid-cycle & kas bersih',
            tacticalRationale:
              'Masuk terukur pada produsen kuartil biaya terbawah karena EV/EBITDA tetap murah meski memakai harga jangka panjang USD 90/ton.',
            portfolioReturnPct: 34,
            stageDrawdownPct: 7,
            scores: { valuation: 95, risk: 92, behavior: 90 },
            outcome: 'optimal',
            consequenceSummary:
              'Kas bersih melampaui utang dan revisi naik laba konsensus mendorong saham energi kuartil biaya rendah naik tajam tanpa membahayakan portofolio.',
            debriefNote:
              'Margin of Safety sejati pada komoditas lahir dari kurva biaya rendah + asumsi harga tengah siklus, bukan menebak puncak harga spot.',
            theoryId: 'theory-0001',
          },
          {
            id: 'coal-s1-b',
            code: 'B',
            label: 'All-in 100% memakai margin sekuritas ke produsen berutang',
            tacticalRationale:
              'Mencari beta tertinggi lewat perusahaan berbiaya tinggi dan leverage besar agar kenaikan laba berlipat ganda.',
            portfolioReturnPct: 26,
            stageDrawdownPct: 28,
            scores: { valuation: 55, risk: 25, behavior: 35 },
            outcome: 'risky',
            consequenceSummary:
              'Walau sempat untung besar, volatilitas harian ekstrem memaksa tekanan margin ketika kontrak berjangka bergejolak tajam.',
            debriefNote:
              'Operating leverage tinggi pada tambang berbiaya mahal menciptakan guncangan drawdown ekstrem jika harga spot berbalik sewaktu-waktu.',
            theoryId: 'theory-1681',
          },
          {
            id: 'coal-s1-c',
            code: 'C',
            label: 'Menunggu harga batu bara kembali ke USD 70/ton (0% posisi)',
            tacticalRationale:
              'Menganggap seluruh kenaikan energi pasti palsu dan menolak membeli sebelum kembali ke harga terendah 2020.',
            portfolioReturnPct: 4,
            stageDrawdownPct: 2,
            scores: { valuation: 62, risk: 78, behavior: 58 },
            outcome: 'acceptable',
            consequenceSummary:
              'Modal aman di instrumen kas, namun Anda tertinggal fase awal ekspansi arus kas bebas sektor energi.',
            debriefNote:
              'Teori penyimpanan Working menjelaskan mengapa backwardation akibat defisit investasi tambang bertahan lebih lama dari dugaan.',
            theoryId: 'theory-1601',
          },
          {
            id: 'coal-s1-d',
            code: 'D',
            label: 'Membeli emiten konstruksi tambang tanpa arus kas positif',
            tacticalRationale:
              'Memilih saham lapis tiga yang baru berencana membuka konsesi karena harga lembarannya tampak "murah di bawah Rp150".',
            portfolioReturnPct: -14,
            stageDrawdownPct: 24,
            scores: { valuation: 30, risk: 38, behavior: 40 },
            outcome: 'trap',
            consequenceSummary:
              'Emiten gagal memanfaatkan siklus karena kendala izin dan belanja modal besar sementara saham bergerak liar tanpa dukungan laba.',
            debriefNote:
              'Nominal harga per lembar bukan ukuran murah; fokus pada Margin of Safety arus kas riil perusahaan beroperasi.',
            theoryId: 'theory-0001',
          },
        ],
      },
      {
        id: 'coal-s2',
        stageNumber: 2,
        dateWindow: 'Q4 2022 · Puncak Harga > USD 400 & PER 2,8x',
        title: 'Babak 2: Laba Rekor, PER 2,8x & Euforia Konsensus',
        situationBrief:
          'Harga Newcastle menembus USD 410/ton dan saham energi sudah naik +140% dari dasar. PER trailing tampak super murah di 2,8x, namun PBV telah menyentuh +2,5 standar deviasi historis 10 tahun dan Eropa mulai mengisi cadangan gas.',
        marketMetrics: [
          { label: 'Newcastle Spot', value: 'USD 410/ton (rekor)' },
          { label: 'PER Trailing / PBV', value: '2,8x / +2,5 SD Historis' },
          { label: 'Operating Leverage', value: 'NPM melonjak ke 38%' },
        ],
        benchmarkStageReturnPct: 6,
        choices: [
          {
            id: 'coal-s2-a',
            code: 'A',
            label: 'Ambil untung 60% posisi, sisakan porsi ber-cost rendah + kas',
            tacticalRationale:
              'Menyadari PER terendah justru menandai puncak laba siklikal; mengunci profit ke kas/SBN sambil membiarkan sisa modal berjalan.',
            portfolioReturnPct: 18,
            stageDrawdownPct: 5,
            scores: { valuation: 96, risk: 94, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Anda menikmati sisa reli akhir 2022 sekaligus mengamankan keuntungan besar sebelum penurunan harga batu bara pada awal 2023.',
            debriefNote:
              'Di industri siklikal, hukum operating leverage bekerja terbalik: PER sangat rendah di puncak adalah sinyal kehati-hatian valuasi.',
            theoryId: 'theory-1681',
          },
          {
            id: 'coal-s2-b',
            code: 'B',
            label: 'Menambah posisi besar karena PER 2,8x terlihat termurah di IHSG',
            tacticalRationale:
              'Menganggap PER di bawah 3x pasti memberi potensi naik dua kali lipat menuju PER wajar 6x.',
            portfolioReturnPct: -19,
            stageDrawdownPct: 26,
            scores: { valuation: 22, risk: 30, behavior: 25 },
            outcome: 'trap',
            consequenceSummary:
              'Begitu harga acuan turun ke USD 220/ton di awal 2023, proyeksi laba terpangkas separuh dan saham terkoreksi cepat.',
            debriefNote:
              'Jebakan Low-P/E Siklikal: penyebut (E) sedang menggelembung sementara, sehingga rasio P/E menipu investor yang menganggapnya permanen.',
            theoryId: 'theory-0001',
          },
          {
            id: 'coal-s2-c',
            code: 'C',
            label: 'Tahan seluruh posisi tanpa pengurangan hingga laporan FY rilis',
            tacticalRationale:
              'Menunggu pembagian dividen tahunan sambil mengabaikan jarak PBV terhadap rata-rata 10 tahun.',
            portfolioReturnPct: 4,
            stageDrawdownPct: 14,
            scores: { valuation: 64, risk: 58, behavior: 60 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda masih memperoleh kupon dividen awal, namun volatilitas kejatuhan pasca-puncak memangkas separuh profit kertas Anda.',
            debriefNote:
              'Rebalancing bertahap berdasarkan band PBV/EV historis membantu mengunci alfa sebelum pembalikan rezim energi.',
            theoryId: 'theory-3701',
          },
          {
            id: 'coal-s2-d',
            code: 'D',
            label: 'Memindah dana ke saham komoditas lain yang baru naik parabola',
            tacticalRationale:
              'Mengejar ketertinggalan pada emiten ber-PER 2x namun dengan kas tipis dan ketergantungan proyek belum teruji.',
            portfolioReturnPct: -15,
            stageDrawdownPct: 23,
            scores: { valuation: 35, risk: 32, behavior: 30 },
            outcome: 'risky',
            consequenceSummary:
              'Saat sentimen energi mendingin, saham berfundamental rapuh berbalik turun paling dalam dan paling lambat pulih.',
            debriefNote:
              'Risiko transisi dan kualitas cadangan menentukan emiten mana yang mampu bertahan pasca-boom.',
            theoryId: 'theory-3701',
          },
        ],
      },
      {
        id: 'coal-s3',
        stageNumber: 3,
        dateWindow: 'Q2 2023 · Musim Cum-Date Yield 22% & Normalisasi Harga',
        title: 'Babak 3: Tawaran Dividen 22% Saat Newcastle Turun ke USD 140',
        situationBrief:
          'Emiten mengumumkan dividen final jumbo dengan yield 22% pada harga cum-date yang baru saja reli +18% dalam 3 minggu. Di saat sama, harga batu bara acuan sudah melandai ke USD 140/ton.',
        marketMetrics: [
          { label: 'Newcastle Spot', value: 'USD 140/ton (turun 65%)' },
          { label: 'Trailing Yield', value: '22% (windfall FY22)' },
          { label: 'Estimasi FCF Tahun Depan', value: 'Turun -55% YoY' },
        ],
        benchmarkStageReturnPct: -4,
        choices: [
          {
            id: 'coal-s3-a',
            code: 'A',
            label: 'Tolak mengejar cum-date; alihkan ke saham FCF stabil / tunggu pasca ex-date',
            tacticalRationale:
              'Menghitung bahwa penurunan harga ex-date akan melebihi nilai dividen bersih karena laba kuartal depan menyusut tajam.',
            portfolioReturnPct: 9,
            stageDrawdownPct: 3,
            scores: { valuation: 94, risk: 95, behavior: 92 },
            outcome: 'optimal',
            consequenceSummary:
              'Saham energi langsung jatuh -26% dalam 10 hari bursa pasca ex-date, sementara modal Anda terlindungi dan siap membeli di harga ternormalisasi.',
            debriefNote:
              'Sustained Payout Ratio wajib diuji terhadap FCF ke depan, bukan dividen windfall tahun buku sebelumnya.',
            theoryId: 'theory-1131',
          },
          {
            id: 'coal-s3-b',
            code: 'B',
            label: 'Masuk penuh di hari cum-date demi mengejar dividen 22%',
            tacticalRationale:
              'Berharap mengantongi dividen tunai besar lalu segera menjual saham begitu pembukaan ex-date.',
            portfolioReturnPct: -14,
            stageDrawdownPct: 24,
            scores: { valuation: 24, risk: 28, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Harga langsung menyesuaikan turun -20% di pembukaan dan terus melemah hingga mencatat kerugian bersih meski dividen masuk RDN.',
            debriefNote:
              'Dividend capture naif mengabaikan mekanisme ex-date serta revisi turun laba komoditas tahun berjalan.',
            theoryId: 'theory-1131',
          },
          {
            id: 'coal-s3-c',
            code: 'C',
            label: 'Beli 15% saja dengan rencana DCA 6 bulan setelah ex-date',
            tacticalRationale:
              'Mengambil posisi kecil sambil menyisakan kas untuk menyerap jika harga jatuh pasca-dividen.',
            portfolioReturnPct: 2,
            stageDrawdownPct: 8,
            scores: { valuation: 76, risk: 80, behavior: 75 },
            outcome: 'acceptable',
            consequenceSummary:
              'Koreksi awal terasa ringan karena ukuran posisi terukur, dan sisa kas memberi bantalan akumulasi lebih baik.',
            debriefNote:
              'Sizing bertahap meredam dampak ketidakpastian jangka pendek di sekitar tanggal cum/ex-date.',
            theoryId: 'theory-0001',
          },
          {
            id: 'coal-s3-d',
            code: 'D',
            label: 'Average down agresif setiap turun -5% pasca ex-date tanpa cek spot',
            tacticalRationale:
              'Mengira kejatuhan -15% pasca ex-date adalah salah harga sementara tanpa mengecek tren harga batu bara.',
            portfolioReturnPct: -9,
            stageDrawdownPct: 18,
            scores: { valuation: 42, risk: 40, behavior: 38 },
            outcome: 'risky',
            consequenceSummary:
              'Harga masih terus mencari keseimbangan baru hingga batu bara menyentuh USD 125/ton.',
            debriefNote:
              'Jangan menangkap pisau jatuh di saham siklikal sebelum harga acuan komoditas menunjukkan tanda stabilisasi.',
            theoryId: 'theory-1601',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-march-2020-halt',
    pairedCaseId: 'covid-halt-march-2020',
    sectorTag: 'Krisis Makro & Likuiditas',
    accentHex: '#dc2626',
    difficulty: 'PEMULA',
    tickers: ['BBCA', 'BBRI', 'ICBP'],
    title: 'Menghadapi Trading Halt & Kepanikan Likuiditas Maret 2020',
    subtitle:
      'Latihan mengendalikan loss aversion, menghindari margin call saat ARB 7%, dan menjalankan akumulasi berbasis Margin of Safety.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Maret 2020: IHSG jatuh menembus batas trading halt -5%, dana asing keluar serentak, dan batas ARB diperketat ke 7%. Uji ketahanan mental dan struktur portofolio Anda menghadapi badai likuiditas.',
    relatedTheoryIds: ['theory-0011', 'theory-0911', 'theory-1511', 'theory-1991', 'theory-3211'],
    bridgeRoute: {
      label: 'Stress Test Portofolio',
      to: '/portfolio-office/risk',
    },
    secondaryBridge: {
      label: 'Simulasi Krisis',
      to: '/portfolio-office/simulator',
    },
    stages: [
      {
        id: 'halt-s1',
        stageNumber: 1,
        dateWindow: 'Awal Mar 2020 · Koreksi -14% & Arus Keluar Asing',
        title: 'Babak 1: Tekanan Awal Pandemi & Sinyal Sudden Stop',
        situationBrief:
          'IHSG melemah dari 6.300 menuju 5.400 seiring penjualan bersih asing beruntun. Portofolio Anda berisi 70% saham bluechip bank/konsumer dan 30% pasar uang/dana darurat terpisah.',
        marketMetrics: [
          { label: 'Level IHSG', value: '5.400 (-14% YTD)' },
          { label: 'USD/IDR', value: 'Rp14.850 (melemah cepat)' },
          { label: 'Porsi Kas / Pasar Uang', value: '30% siap pakai' },
        ],
        benchmarkStageReturnPct: -11,
        choices: [
          {
            id: 'halt-s1-a',
            code: 'A',
            label: 'Jaga penuh kas 30%, hentikan rencana margin, susun daftar beli bertahap',
            tacticalRationale:
              'Menyadari guncangan eksternal bisa memicu sudden stop berkepanjangan sehingga likuiditas kas dan daftar target harga jauh lebih berharga.',
            portfolioReturnPct: -6,
            stageDrawdownPct: 8,
            scores: { valuation: 88, risk: 96, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Saat tekanan memuncak di minggu berikutnya, Anda tetap tenang dengan amunisi kas utuh tanpa ancaman margin call.',
            debriefNote:
              'Cadangan likuiditas melindungi Anda dari forced selling saat korelasi antarsaham mendekati 1,0.',
            theoryId: 'theory-1991',
          },
          {
            id: 'halt-s1-b',
            code: 'B',
            label: 'Habiskan seluruh kas plus tarik pinjaman margin 50% untuk serok awal',
            tacticalRationale:
              'Menganggap koreksi -14% sudah cukup dalam dan ingin mempercepat balik modal.',
            portfolioReturnPct: -18,
            stageDrawdownPct: 24,
            scores: { valuation: 52, risk: 22, behavior: 30 },
            outcome: 'trap',
            consequenceSummary:
              'Penurunan lanjutan di pertengahan Maret langsung memicu peringatan rasio margin saat likuiditas bid menyusut.',
            debriefNote:
              'Asimetri drawdown membuat rugi dengan leverage jauh lebih mematikan karena memaksa likuidasi sebelum pemulihan tiba.',
            theoryId: 'theory-0911',
          },
          {
            id: 'halt-s1-c',
            code: 'C',
            label: 'Jual habis seluruh saham ke 100% kas karena takut resesi global',
            tacticalRationale:
              'Menghindari ketidakpastian penuh meski kualitas emiten bank inti masih ber-CAR > 22%.',
            portfolioReturnPct: -2,
            stageDrawdownPct: 4,
            scores: { valuation: 55, risk: 82, behavior: 50 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kerugian jangka pendek sangat kecil, namun risiko terbesar Anda bergeser menjadi takut masuk kembali saat pemulihan cepat terjadi.',
            debriefNote:
              'Menjual total di tengah ketakutan sering menukar risiko pasar menjadi risiko tertinggal pemulihan permanen.',
            theoryId: 'theory-0011',
          },
          {
            id: 'halt-s1-d',
            code: 'D',
            label: 'Tukar saham defensif ke saham berutang valas tinggi yang jatuh -35%',
            tacticalRationale:
              'Mengejar saham yang turun paling dalam tanpa mengecek ketahanan kurs dan jatuh tempo utang USD.',
            portfolioReturnPct: -20,
            stageDrawdownPct: 27,
            scores: { valuation: 32, risk: 28, behavior: 35 },
            outcome: 'risky',
            consequenceSummary:
              'Pelemahan Rupiah memperberat beban utang valas emiten tersebut hingga memicu tekanan jual jauh lebih dalam.',
            debriefNote:
              'Risiko sudden stop dan ketimpangan utang valas menghantam emiten ber-leverage terlebih dahulu.',
            theoryId: 'theory-3211',
          },
        ],
      },
      {
        id: 'halt-s2',
        stageNumber: 2,
        dateWindow: '24 Mar 2020 · Trading Halt & Dasar IHSG ~3.937',
        title: 'Babak 2: Trading Halt 30 Menit & ARB Asimetris -7%',
        situationBrief:
          'BEI menghentikan perdagangan 30 menit akibat IHSG turun > 5% dan memberlakukan ARB asimetris 7%. Saham bank terbesar RI turun -30% dari puncak ke PBV terendah 10 tahun meski rasio pencadangan CKPN sangat tebal.',
        marketMetrics: [
          { label: 'Level IHSG', value: '3.937 (-37,5% YTD)' },
          { label: 'Batas ARB Baru', value: '-7% asimetris (antrean offer tebal)' },
          { label: 'Valuasi Bank Inti', value: 'Diskon ~30% dari rata-rata 5 thn' },
        ],
        benchmarkStageReturnPct: -14,
        choices: [
          {
            id: 'halt-s2-a',
            code: 'A',
            label: 'Eksekusi tranche 1–2 (15% kas) di bank & konsumer ber-neraca terkuat',
            tacticalRationale:
              'Memperlakukan tawaran panik Mr. Market sebagai diskon Margin of Safety sambil tetap menyisakan separuh kas berjaga-jaga.',
            portfolioReturnPct: 8,
            stageDrawdownPct: 9,
            scores: { valuation: 96, risk: 90, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Disiplin masuk bertahap pada emiten berlikuiditas tinggi menurunkan harga rata-rata tepat di area dasar krisis.',
            debriefNote:
              'Mr. Market bekerja untuk melayani investor berdisiplin kas—bukan untuk memberi tahu nilai intrinsik sejati bisnis.',
            theoryId: 'theory-0011',
          },
          {
            id: 'halt-s2-b',
            code: 'B',
            label: 'Panic cut-loss seluruh saham tepat di pembukaan pasca trading halt',
            tacticalRationale:
              'Tidak tahan melihat angka merah portofolio dan berencana masuk lagi "kalau semua berita sudah membaik".',
            portfolioReturnPct: -22,
            stageDrawdownPct: 29,
            scores: { valuation: 20, risk: 35, behavior: 18 },
            outcome: 'trap',
            consequenceSummary:
              'Anda menjual tepat di titik dasar Maret 2020; kerugian -35% memerlukan kenaikan +54% hanya untuk kembali impas.',
            debriefNote:
              'Loss aversion ekstrem di tengah ARB ketat mengunci rugi permanen tepat sebelum fase stabilisasi.',
            theoryId: 'theory-1511',
          },
          {
            id: 'halt-s2-c',
            code: 'C',
            label: 'Diam tanpa beli maupun jual karena takut indeks turun ke 3.000',
            tacticalRationale:
              'Menjaga kas tersisa hingga volatilitas harian turun di bawah 1,5%.',
            portfolioReturnPct: -5,
            stageDrawdownPct: 8,
            scores: { valuation: 68, risk: 85, behavior: 72 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda tidak mengunci rugi, namun melewatkan peluang membeli aset terbaik di harga diskon satu dekade.',
            debriefNote:
              'Memiliki aturan staged buying tertulis mencegah kelumpuhan keputusan (*analysis paralysis*) saat peluang langka muncul.',
            theoryId: 'theory-0911',
          },
          {
            id: 'halt-s2-d',
            code: 'D',
            label: 'Beli saham lapis tiga yang sedang terkunci ARB beruntun -7%',
            tacticalRationale:
              'Menganggap penurunan -7% harian membuat saham kecil lebih murah dibanding bank besar.',
            portfolioReturnPct: -18,
            stageDrawdownPct: 25,
            scores: { valuation: 35, risk: 25, behavior: 38 },
            outcome: 'risky',
            consequenceSummary:
              'Aturan ARB 7% mengunci antrean jual berhari-hari sehingga posisi tidak dapat dicairkan saat bisnis memburuk.',
            debriefNote:
              'ARB asimetris menciptakan risiko likuiditas serius pada saham berkapitalisasi kecil dengan antrean bid dangkal.',
            theoryId: 'theory-1511',
          },
        ],
      },
      {
        id: 'halt-s3',
        stageNumber: 3,
        dateWindow: 'Apr–Des 2020 · Stimulus & Rebound +45%',
        title: 'Babak 3: Pemulihan Awal di Tengah Berita Ekonomi Masih Suram',
        situationBrief:
          'IHSG mulai memantul +22% dari titik terendah meskipun berita PDB kuartalan masih negatif. Portofolio mulai berbalik hijau dan sejumlah saham inti telah pulih dua pertiga dari koreksinya.',
        marketMetrics: [
          { label: 'Rebound IHSG dari Dasar', value: '+22% menuju 4.800–5.800' },
          { label: 'Laju Kredit Restrukturisasi', value: 'Ditopang POJK 11 & CKPN tebal' },
          { label: 'Suku Bunga BI', value: 'Mulai dipangkas bertahap' },
        ],
        benchmarkStageReturnPct: 28,
        choices: [
          {
            id: 'halt-s3-a',
            code: 'A',
            label: 'Pertahankan inti bluechip berkualitas; kembalikan porsi kas bertahap',
            tacticalRationale:
              'Mengikuti bobot target aset jangka panjang dan tidak buru-buru take-profit seluruh posisi pemenang terlalu cepat.',
            portfolioReturnPct: 36,
            stageDrawdownPct: 6,
            scores: { valuation: 90, risk: 92, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Portofolio melampaui nilai sebelum krisis dalam beberapa bulan dan kembali memiliki bantalan kas darurat sehat.',
            debriefNote:
              'Mengatasi disposition effect (menjual pemenang terlalu dini setelah impas) menjaga efek majemuk berjalan utuh.',
            theoryId: 'theory-1991',
          },
          {
            id: 'halt-s3-b',
            code: 'B',
            label: 'Langsung jual semua begitu balik modal 0% karena lega',
            tacticalRationale:
              'Merasa bersyukur sudah impas setelah sempat rugi kertas dan ingin keluar dari pasar saham.',
            portfolioReturnPct: 10,
            stageDrawdownPct: 4,
            scores: { valuation: 58, risk: 78, behavior: 45 },
            outcome: 'acceptable',
            consequenceSummary:
              'Portofolio aman, tetapi Anda kehilangan kelanjutan reli pemulihan +25% berikutnya menuju 2021.',
            debriefNote:
              'Menjadikan harga beli impas (break-even anchor) sebagai alasan jual membuat Anda melepaskan aset unggul di awal ekspansi.',
            theoryId: 'theory-0011',
          },
          {
            id: 'halt-s3-c',
            code: 'C',
            label: 'Short/hindari indeks sepenuhnya karena berita PDB kuartalan minus',
            tacticalRationale:
              'Mengira bursa wajib turun lagi menyamai kontraksi ekonomi kuartal berjalan.',
            portfolioReturnPct: -6,
            stageDrawdownPct: 11,
            scores: { valuation: 40, risk: 55, behavior: 38 },
            outcome: 'risky',
            consequenceSummary:
              'Pasar saham bergerak mendahului ekonomi riil (leading indicator) sehingga Anda justru tertinggal jauh dari benchmark.',
            debriefNote:
              'Harga ekuitas mendiskontokan pemulihan 6–12 bulan ke depan ketika stimulus moneter mulai bekerja.',
            theoryId: 'theory-3211',
          },
          {
            id: 'halt-s3-d',
            code: 'D',
            label: 'Pakai utang margin di puncak pantulan demi mengejar pemulihan kilat',
            tacticalRationale:
              'Euforia melihat pantulan hijau dan ingin memaksimalkan sisa tahun 2020.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 19,
            scores: { valuation: 44, risk: 30, behavior: 32 },
            outcome: 'trap',
            consequenceSummary:
              'Volatilitas gelombang kedua di September 2020 sempat menekan kembali portofolio ber-leverage Anda.',
            debriefNote:
              'Menambah leverage setelah reli cepat memperburuk rasio risiko-imbal hasil portofolio.',
            theoryId: 'theory-0911',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-rights-issue-pbv',
    pairedCaseId: 'rights-issue-digital-banking-2021',
    sectorTag: 'Perbankan & Aksi Korporasi',
    accentHex: '#1d4ed8',
    difficulty: 'MENENGAH',
    tickers: ['BBRI', 'BRIS', 'BBCA'],
    title: 'Menilai HMETD (Rights Issue) & Jebakan PBV Bank Digital',
    subtitle:
      'Latihan menghitung harga teoretis TERP, menilai kewajaran PBV lewat ROE vs biaya ekuitas, dan menyikapi euforia bank mini.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Tahun 2021–2022: gelombang HMETD perbankan dan demam bank digital melanda BEI. Uji kemampuan Anda membaca TERP, CASA moat, serta Justified PBV sebelum beraksi.',
    relatedTheoryIds: ['theory-1541', 'theory-2691', 'theory-2611', 'theory-1071', 'theory-0461'],
    bridgeRoute: {
      label: 'Riset Bank BBRI',
      to: '/equity-research/valuation?symbol=BBRI',
    },
    secondaryBridge: {
      label: 'Smart Money BBRI',
      to: '/smart-money-lab/BBRI',
    },
    stages: [
      {
        id: 'bank-s1',
        stageNumber: 1,
        dateWindow: 'Q3 2021 · Demam Valuasi Bank Mini PBV 22x',
        title: 'Babak 1: Memilih Bank Inti vs Bank Mini Bertema Digital',
        situationBrief:
          'Bank mini bertema digital melonjak ke PBV 22x dengan ROE aktual 1,5% dan CASA 22%, sedangkan bank KBMI 4 ber-ROE 19% dan CASA 74% ditawarkan di PBV 2,4x.',
        marketMetrics: [
          { label: 'Bank Mini Digital', value: 'PBV 22x · ROE 1,5% · CASA 22%' },
          { label: 'Bank Besar KBMI 4', value: 'PBV 2,4x · ROE 19% · CASA 74%' },
          { label: 'Biaya Ekuitas (Ke)', value: '~11,5%' },
        ],
        benchmarkStageReturnPct: 8,
        choices: [
          {
            id: 'bank-s1-a',
            code: 'A',
            label: 'Alokasi ke bank ber-ROE > Ke & CASA > 70% berbasis Justified PBV',
            tacticalRationale:
              'Menggunakan rumus (ROE - g)/(Ke - g) dan memilih moat biaya dana murah yang sulit ditiru pendatang baru.',
            portfolioReturnPct: 16,
            stageDrawdownPct: 5,
            scores: { valuation: 96, risk: 94, behavior: 92 },
            outcome: 'optimal',
            consequenceSummary:
              'Kualitas aset terjaga, laba kredit tumbuh stabil, dan valuasi tetap masuk akal saat likuiditas pasar mulai mengetat.',
            debriefNote:
              'Bank yang menghasilkan ROE jauh di atas biaya ekuitas (Ke) secara berkelanjutan layak dihargai di atas 2x nilai bukunya.',
            theoryId: 'theory-2691',
          },
          {
            id: 'bank-s1-b',
            code: 'B',
            label: 'Masuk penuh di bank mini PBV 22x karena cerita super-app',
            tacticalRationale:
              'Percaya narasi bahwa seluruh pengguna aplikasi langsung menjadi nasabah kredit berprofit tinggi dalam 1 tahun.',
            portfolioReturnPct: -24,
            stageDrawdownPct: 32,
            scores: { valuation: 18, risk: 22, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Saat biaya bunga deposito dan belanja IT menggerus laba, saham terkoreksi lebih dari separuh dari puncak PBV ekstremnya.',
            debriefNote:
              'Herding & information cascade sering mendorong harga tematik jauh melampaui realitas ekonomi perbankan.',
            theoryId: 'theory-0461',
          },
          {
            id: 'bank-s1-c',
            code: 'C',
            label: 'Bagi rata 50% bank besar dan 50% bank mini bertema digital',
            tacticalRationale:
              'Berharap mendapat kestabilan bank besar sambil ikut menumpang momentum jangka pendek.',
            portfolioReturnPct: -4,
            stageDrawdownPct: 14,
            scores: { valuation: 54, risk: 58, behavior: 55 },
            outcome: 'acceptable',
            consequenceSummary:
              'Keuntungan bank besar tertahan oleh kerugian dari separuh porsi yang masuk di PBV terlampau mahal.',
            debriefNote:
              'Mencampur aset ber-moat tinggi dengan aset bervaluasi spekulatif melemahkan imbal hasil portofolio secara keseluruhan.',
            theoryId: 'theory-2611',
          },
          {
            id: 'bank-s1-d',
            code: 'D',
            label: 'Hindari semua saham bank karena khawatir disrupsi fintech',
            tacticalRationale:
              'Menaruh 100% di kas karena menganggap perbankan konvensional akan tergantikan.',
            portfolioReturnPct: 3,
            stageDrawdownPct: 2,
            scores: { valuation: 50, risk: 78, behavior: 60 },
            outcome: 'acceptable',
            consequenceSummary:
              'Modal aman, namun Anda melewatkan ketahanan laba dan rekor dividen perbankan ber-CASA besar.',
            debriefNote:
              'Bank transaksi dengan CASA > 70% justru memiliki keunggulan biaya dana tak tertandingi dibanding fintech berbasis modal mahal.',
            theoryId: 'theory-2611',
          },
        ],
      },
      {
        id: 'bank-s2',
        stageNumber: 2,
        dateWindow: 'Cum-Rights HMETD · Harga Pasar Rp4.000 & Rasio 10:3',
        title: 'Babak 2: Keputusan Eksekusi Rights Issue (HMETD)',
        situationBrief:
          'Bank inti Anda mengumumkan HMETD dengan rasio 10 saham lama berhak membeli 3 saham baru (10:3) pada harga pelaksanaan Rp3.400, sedangkan harga cum-rights pasar berada di Rp4.000 untuk mendanai ekspansi kredit mikro ber-NIM tinggi.',
        marketMetrics: [
          { label: 'Harga Cum-Rights', value: 'Rp4.000' },
          { label: 'Harga Tebus / Rasio', value: 'Rp3.400 · 10 : 3' },
          { label: 'TERP Matematis', value: 'Rp3.862 (Nilai Hak = Rp462)' },
        ],
        benchmarkStageReturnPct: 5,
        choices: [
          {
            id: 'bank-s2-a',
            code: 'A',
            label: 'Siapkan kas RDN & tebus HMETD sesuai nilai produktif kredit mikro',
            tacticalRationale:
              'Menghitung TERP Rp3.862 dan melihat harga pelaksanaan Rp3.400 memberi diskon sehat untuk ekspansi aset ber-ROE tinggi.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 4,
            scores: { valuation: 95, risk: 92, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Porsi kepemilikan Anda bebas dilusi dan penambahan modal langsung menghasilkan pertumbuhan kredit mikro ber-margin tebal.',
            debriefNote:
              'Memahami TERP dan tujuan penggunaan dana HMETD memastikan investor ikut menikmati sinergi pasca-aksi korporasi.',
            theoryId: 'theory-1541',
          },
          {
            id: 'bank-s2-b',
            code: 'B',
            label: 'Lewatkan periode perdagangan hak (tidak tebus & tidak jual HMETD)',
            tacticalRationale:
              'Lupa mengecek jadwal perdagangan sertifikat hak di aplikasi sekuritas sampai masa berlaku habis.',
            portfolioReturnPct: -11,
            stageDrawdownPct: 12,
            scores: { valuation: 28, risk: 35, behavior: 22 },
            outcome: 'trap',
            consequenceSummary:
              'Harga saham menyesuaikan turun menuju TERP sementara hak tebus Anda hangus tanpa imbalan tunai sedikit pun.',
            debriefNote:
              'Dalam HMETD, diam tanpa menebus maupun menjual hak di pasar berarti merelakan dilusi nilai secara cuma-cuma.',
            theoryId: 'theory-1541',
          },
          {
            id: 'bank-s2-c',
            code: 'C',
            label: 'Jual hak HMETD di pasar jika tidak ingin menambah kas, jaga bobot',
            tacticalRationale:
              'Tidak punya kas tambahan, sehingga memilih menjual sertifikat hak di kisaran nilai wajarnya untuk mengompensasi penyesuaian TERP.',
            portfolioReturnPct: 7,
            stageDrawdownPct: 5,
            scores: { valuation: 82, risk: 86, behavior: 84 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda menerima kompensasi tunai setara nilai hak sehingga total kekayaan tetap terlindungi meski porsi persentase turun tipis.',
            debriefNote:
              'Menjual HMETD di pasar sekunder adalah alternatif rasional jika alokasi sektor sudah penuh.',
            theoryId: 'theory-1541',
          },
          {
            id: 'bank-s2-d',
            code: 'D',
            label: 'Jual seluruh saham induk saat ex-rights karena kaget harga turun ke TERP',
            tacticalRationale:
              'Mengira penyesuaian matematis ke Rp3.862 adalah tren bearish mendadak.',
            portfolioReturnPct: -6,
            stageDrawdownPct: 7,
            scores: { valuation: 35, risk: 60, behavior: 30 },
            outcome: 'risky',
            consequenceSummary:
              'Anda melepas saham di titik penyesuaian teknis sebelum sinergi modal baru tercermin dalam pertumbuhan laba tahun depan.',
            debriefNote:
              'Penurunan harga pada tanggal ex-rights merupakan aritmetika pemecahan nilai hak, bukan pelemahan bisnis.',
            theoryId: 'theory-1071',
          },
        ],
      },
      {
        id: 'bank-s3',
        stageNumber: 3,
        dateWindow: '2023 · Uji Kualitas Ekspansi Pasca-Rights',
        title: 'Babak 3: Evaluasi Realisasi Kredit & Biaya Pencadangan',
        situationBrief:
          'Setahun setelah HMETD, bank melaporkan kenaikan pertumbuhan kredit 13%, namun suku bunga acuan naik sehingga sejumlah bank kecil tertekan NPL. Bank pilihan Anda mempertahankan CASA > 75% dan Coverage CKPN 210%.',
        marketMetrics: [
          { label: 'CASA / CoF', value: '76% / 1,4% stabil' },
          { label: 'Coverage Ratio CKPN', value: '210% terhadap NPL' },
          { label: 'ROAE Pasca-HMETD', value: '19,4% (meningkat)' },
        ],
        benchmarkStageReturnPct: 11,
        choices: [
          {
            id: 'bank-s3-a',
            code: 'A',
            label: 'Pertahankan sebagai posisi inti compounding berbasis ROE & dividen',
            tacticalRationale:
              'Melihat ROAE kembali naik melampaui Ke dengan bantalan CKPN > 200%, menegaskan eksekusi HMETD berhasil.',
            portfolioReturnPct: 21,
            stageDrawdownPct: 4,
            scores: { valuation: 94, risk: 94, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Sinergi ekosistem dan kenaikan dividen mendorong re-rating harga saham seiring pertumbuhan nilai buku.',
            debriefNote:
              'Teori Pecking Order mengingatkan investor selalu mengaudit apakah ekuitas baru benar-benar menghasilkan return di atas biaya modal.',
            theoryId: 'theory-1071',
          },
          {
            id: 'bank-s3-b',
            code: 'B',
            label: 'Rotasi ke bank yang kalah naik karena NPL-nya sedang melonjak',
            tacticalRationale:
              'Mengira bank ber-PBV 0,7x yang bermasalah kredit pasti menyusul reli bank besar.',
            portfolioReturnPct: -10,
            stageDrawdownPct: 16,
            scores: { valuation: 36, risk: 34, behavior: 40 },
            outcome: 'trap',
            consequenceSummary:
              'Peningkatan pencadangan CKPN memakan laba bank bermasalah sehingga PBV rendah tetap tertahan murah.',
            debriefNote:
              'PBV rendah pada bank ber-ROE di bawah biaya modal bukanlah salah harga, melainkan cerminan destruksi nilai.',
            theoryId: 'theory-2691',
          },
          {
            id: 'bank-s3-c',
            code: 'C',
            label: 'Pangkas separuh untuk diversifikasi lintas sektor defensif',
            tacticalRationale:
              'Menjaga batas maksimum konsentrasi perbankan di portofolio tetap di bawah 30%.',
            portfolioReturnPct: 12,
            stageDrawdownPct: 3,
            scores: { valuation: 78, risk: 88, behavior: 84 },
            outcome: 'acceptable',
            consequenceSummary:
              'Portofolio tetap tumbuh sehat dengan volatilitas sangat terjaga.',
            debriefNote:
              'Disiplin batas bobot sektor membantu menjaga keseimbangan portofolio sepanjang siklus bunga.',
            theoryId: 'theory-2611',
          },
          {
            id: 'bank-s3-d',
            code: 'D',
            label: 'Tukar seluruh posisi ke bank mini yang kini sudah turun -70%',
            tacticalRationale:
              'Mengira harga jatuh 70% menjamin pantulan cepat kembali ke puncak lama.',
            portfolioReturnPct: -15,
            stageDrawdownPct: 21,
            scores: { valuation: 28, risk: 30, behavior: 28 },
            outcome: 'risky',
            consequenceSummary:
              'Tanpa basis CASA murah dan laba konsisten, saham bank kecil terus bergerak menyamping jauh di bawah puncak.',
            debriefNote:
              'Jangan jadikan harga puncak lama sebagai jangkar (*anchoring*) tanpa perbaikan ROE fundamental.',
            theoryId: 'theory-0461',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-dividend-exdate',
    pairedCaseId: 'dividend-trap-exdate-2023',
    sectorTag: 'Strategi Dividen',
    accentHex: '#16a34a',
    difficulty: 'PEMULA',
    tickers: ['PTBA', 'TLKM', 'BBCA'],
    title: 'Ujian Dividend Capture vs Reinvestasi Compounder BEI',
    subtitle:
      'Buktikan secara langsung dampak ex-dividend drop, rasio payout terhadap FCF, dan efisiensi pajak dividen UU HPP 0%.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Musim RUPS Tahunan BEI tiba. Pelajari cara memilih antara saham ber-yield jumbo namun FCF rapuh melawan pembagi dividen bertumbuh berkelanjutan.',
    relatedTheoryIds: ['theory-1111', 'theory-1181', 'theory-1131', 'theory-1141', 'theory-1581'],
    bridgeRoute: {
      label: 'Cek Papan Dividen BEI',
      to: '/market-opportunity/dividends',
    },
    secondaryBridge: {
      label: 'Saring FCF Kuat',
      to: '/market-opportunity/screener',
    },
    stages: [
      {
        id: 'div-s1',
        stageNumber: 1,
        dateWindow: 'Februari · Sebelum Jadwal RUPS Diumumkan',
        title: 'Babak 1: Memilih Kandidat Portofolio Pendapatan Pasif',
        situationBrief:
          'Anda membandingkan Emiten X (Yield 13%, DPR 115% dari laba, FCF Coverage 0,7x, utang jangka pendek naik) melawan Emiten Y (Yield 5,2%, pertumbuhan dividen 11%/thn, FCF Coverage 1,45x).',
        marketMetrics: [
          { label: 'Emiten X (Yield Tinggi)', value: 'Yield 13% · FCF Cov 0,7x' },
          { label: 'Emiten Y (Compounder)', value: 'Yield 5,2% · FCF Cov 1,45x · Div Growth 11%' },
          { label: 'Pajak Reinvestasi RI', value: '0% bila diputar ≥ 3 tahun' },
        ],
        benchmarkStageReturnPct: 6,
        choices: [
          {
            id: 'div-s1-a',
            code: 'A',
            label: 'Pilih Emiten Y (FCF Coverage 1,45x + pertumbuhan dividen konsisten)',
            tacticalRationale:
              'Mengutamakan cakupan arus kas bebas aman dan aturan Chowder Rule (Yield + Growth = 16,2%) daripada yield besar sesaat.',
            portfolioReturnPct: 12,
            stageDrawdownPct: 4,
            scores: { valuation: 94, risk: 95, behavior: 92 },
            outcome: 'optimal',
            consequenceSummary:
              'Menjelang RUPS, pasar menghargai kepastian kenaikan DPS tahunan Emiten Y dengan reli stabil tanpa gejolak ekstrem.',
            debriefNote:
              'FCF Coverage di atas 1,2x memastikan perusahaan sanggup membayar dividen tanpa menggerus belanja modal atau menambah utang.',
            theoryId: 'theory-1131',
          },
          {
            id: 'div-s1-b',
            code: 'B',
            label: 'All-in Emiten X karena yield 13% jauh mengalahkan bunga deposito',
            tacticalRationale:
              'Hanya menyortir tabel berdasarkan kolom Dividend Yield terbesar tanpa memeriksa laporan arus kas bebas.',
            portfolioReturnPct: -7,
            stageDrawdownPct: 14,
            scores: { valuation: 28, risk: 30, behavior: 32 },
            outcome: 'trap',
            consequenceSummary:
              'Emiten X mengumumkan pemangkasan rasio payout karena kebutuhan pelunasan utang jatuh tempo, memicu koreksi harga.',
            debriefNote:
              'Dividend yield di atas 10% yang dibayar melampaui FCF hampir selalu berujung pemotongan dividen.',
            theoryId: 'theory-1131',
          },
          {
            id: 'div-s1-c',
            code: 'C',
            label: 'Kombinasi 75% Emiten Y dan 25% Emiten X terukur',
            tacticalRationale:
              'Menjaga inti di pertumbuhan dividen sembari mengambil porsi kecil yield tinggi sebagai tambahan kas.',
            portfolioReturnPct: 7,
            stageDrawdownPct: 6,
            scores: { valuation: 76, risk: 78, behavior: 78 },
            outcome: 'acceptable',
            consequenceSummary:
              'Posisi inti menopang portofolio tetap positif meski porsi kecil Emiten X mengalami fluktuasi.',
            debriefNote:
              'Bobot dominan pada kualitas FCF melindungi portofolio dari guncangan pemangkasan dividen.',
            theoryId: 'theory-1141',
          },
          {
            id: 'div-s1-d',
            code: 'D',
            label: 'Tunggu H-1 cum-date nanti baru beli agar modal tak menganggur',
            tacticalRationale:
              'Berharap menghemat waktu dengan masuk hanya dua hari sebelum tanggal pencatatan dividen.',
            portfolioReturnPct: 2,
            stageDrawdownPct: 2,
            scores: { valuation: 45, risk: 70, behavior: 40 },
            outcome: 'risky',
            consequenceSummary:
              'Harga Emiten Y dan saham dividen lainnya sudah naik +12% menjelang cum-date saat Anda siap masuk.',
            debriefNote:
              'Reli pra-cum-date sering memakan sebagian besar ruang keuntungan bagi investor yang menunda masuk hingga H-1.',
            theoryId: 'theory-1181',
          },
        ],
      },
      {
        id: 'div-s2',
        stageNumber: 2,
        dateWindow: 'H-1 Cum-Date & Pembukaan Ex-Date',
        title: 'Babak 2: Volatilitas Ex-Dividend Drop',
        situationBrief:
          'Di hari cum-date, saham ber-yield 9% melonjak +6% menjelang penutupan karena antusiasme ritel. Keesokan paginya pada ex-date, harga langsung dibuka gap turun -10% akibat aksi jual para pemburu dividen.',
        marketMetrics: [
          { label: 'Reli Pra-Cum-Date', value: '+16% dalam 3 minggu' },
          { label: 'Yield Dividen Bruto', value: '9,0%' },
          { label: 'Biaya Jual + Fee PP', value: '~0,4% (termasuk PPh final 0,1%)' },
        ],
        benchmarkStageReturnPct: -2,
        choices: [
          {
            id: 'div-s2-a',
            code: 'A',
            label: 'Tahan saham inti berkualitas & gunakan dividen tunai untuk beli di diskon ex-date',
            tacticalRationale:
              'Memahami bahwa P_ex = P_cum - D adalah hal wajar; memanfaatkan penurunan emosional pemburu dividen untuk DRIP compounding.',
            portfolioReturnPct: 6,
            stageDrawdownPct: 5,
            scores: { valuation: 92, risk: 94, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Jumlah lembar saham Anda bertambah di harga ex-date yang terdiskon tanpa membuang biaya jual 0,1% dan komisi.',
            debriefNote:
              'Teori Dividend Irrelevance MM dan DRIP Compounding berpadu kuat ketika dividen bebas pajak diputar kembali di harga diskon.',
            theoryId: 'theory-1111',
          },
          {
            id: 'div-s2-b',
            code: 'B',
            label: 'Tambah modal margin di H-1 cum-date untuk "panen uang gratis 9%"',
            tacticalRationale:
              'Mengira dividen tunai adalah bonus murni di atas harga penutupan cum-date.',
            portfolioReturnPct: -12,
            stageDrawdownPct: 16,
            scores: { valuation: 18, risk: 22, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Penurunan -10% di ex-date ditambah bunga margin dan pajak jual membuat strategi dividend capture merugi bersih.',
            debriefNote:
              'Secara teoretis kekayaan total sesaat di cum-date dan ex-date identik—bahkan lebih rendah bila harga beli sudah kemahalan.',
            theoryId: 'theory-1181',
          },
          {
            id: 'div-s2-c',
            code: 'C',
            label: 'Jual sebagian sebelum cum-date karena reli +16% sudah melampaui yield',
            tacticalRationale:
              'Mengambil capital gain pasti 16% daripada menanggung ketidakpastian gap ex-date dan penahanan modal.',
            portfolioReturnPct: 8,
            stageDrawdownPct: 3,
            scores: { valuation: 86, risk: 90, behavior: 85 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda mengunci profit tunai bersih lebih besar daripada nilai dividen serta bebas masuk kembali pasca ex-date.',
            debriefNote:
              'Membandingkan premi reli pra-cum-date dengan pajak jual 0,1% menjadi taktik manajemen taktis yang sangat efektif.',
            theoryId: 'theory-1581',
          },
          {
            id: 'div-s2-d',
            code: 'D',
            label: 'Panik cut-loss di hari ex-date saat harga turun -10%',
            tacticalRationale:
              'Terkejut melihat angka merah di portofolio pada pembukaan ex-date tanpa menghitung kas dividen yang akan masuk.',
            portfolioReturnPct: -8,
            stageDrawdownPct: 10,
            scores: { valuation: 32, risk: 48, behavior: 25 },
            outcome: 'risky',
            consequenceSummary:
              'Anda menjual di titik terendah kepanikan pemburu dividen sebelum harga perlahan menutup gap dalam 4 minggu.',
            debriefNote:
              'Selalu hitung Total Return (harga + piutang dividen) saat mengevaluasi posisi pada tanggal ex-date.',
            theoryId: 'theory-1111',
          },
        ],
      },
      {
        id: 'div-s3',
        stageNumber: 3,
        dateWindow: 'Hari Pembayaran Dividen Tunai ke RDN',
        title: 'Babak 3: Alokasi Kas Dividen & Optimasi Pajak UU HPP',
        situationBrief:
          'Kas dividen bersih masuk ke RDN Anda. Menurut aturan pajak RI bagi WP Orang Pribadi dalam negeri, dividen bebas PPh 10% bila diinvestasikan kembali di instrumen memenuhi syarat minimal 3 tahun.',
        marketMetrics: [
          { label: 'Tarif Pajak Tanpa Reinvestasi', value: '10% PPh Final' },
          { label: 'Tarif Pajak Dengan Reinvestasi', value: '0% (wajib lapor realisasi SPT)' },
          { label: 'Horizon Simulasi', value: '10 tahun majemuk' },
        ],
        benchmarkStageReturnPct: 9,
        choices: [
          {
            id: 'div-s3-a',
            code: 'A',
            label: 'Putar 100% kas dividen ke saham compounder / SBN & catat reinvestasi UU HPP',
            tacticalRationale:
              'Mengamankan penghematan pajak 10% langsung sekaligus memicu efek bola salju pada jumlah lembar saham.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 3,
            scores: { valuation: 95, risk: 94, behavior: 96 },
            outcome: 'optimal',
            consequenceSummary:
              'Efisiensi pajak 0% dan tambahan lembar saham di harga diskon mempercepat kenaikan Yield on Cost Anda.',
            debriefNote:
              'DRIP compounding + pajak dividen 0% merupakan kombinasi pengungkit kekayaan paling efisien di pasar modal Indonesia.',
            theoryId: 'theory-1581',
          },
          {
            id: 'div-s3-b',
            code: 'B',
            label: 'Tarik seluruh kas dividen untuk belanja konsumtif dan bayar pajak 10%',
            tacticalRationale:
              'Memperlakukan uang dividen sebagai "bonus gratis" yang terpisah dari tujuan portofolio (mental accounting).',
            portfolioReturnPct: 4,
            stageDrawdownPct: 3,
            scores: { valuation: 60, risk: 75, behavior: 45 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda menikmati uang tunai hari ini, namun kehilangan mesin bunga majemuk sekaligus membayar potongan pajak 10%.',
            debriefNote:
              'Saat masih berada di fase akumulasi kekayaan, menarik dividen memperlambat pertumbuhan eksponensial portofolio.',
            theoryId: 'theory-1141',
          },
          {
            id: 'div-s3-c',
            code: 'C',
            label: 'Pakai kas dividen untuk berspekulasi di saham gorengan tak likuid',
            tacticalRationale:
              'Berpikir "toh ini cuma uang dividen, kalau hilang tidak apa-apa".',
            portfolioReturnPct: -5,
            stageDrawdownPct: 12,
            scores: { valuation: 30, risk: 28, behavior: 25 },
            outcome: 'trap',
            consequenceSummary:
              'Uang hasil kerja keras aset inti terbuang sia-sia di saham ber-spread lebar tanpa dukungan laba.',
            debriefNote:
              'Setiap rupiah dividen tetap merupakan modal bersih portofolio Anda yang layak dialokasikan dengan standar riset sama ketat.',
            theoryId: 'theory-1141',
          },
          {
            id: 'div-s3-d',
            code: 'D',
            label: 'Biarkan kas mengendap di RDN berbunga rendah > 1 tahun tanpa rencana',
            tacticalRationale:
              'Menunggu koreksi pasar sangat dalam yang tak kunjung datang sehingga melewatkan pelaporan reinvestasi.',
            portfolioReturnPct: 2,
            stageDrawdownPct: 2,
            scores: { valuation: 52, risk: 72, behavior: 55 },
            outcome: 'risky',
            consequenceSummary:
              'Cash drag menggerus imbal hasil portofolio dan kelalaian syarat reinvestasi berisiko memicu kewajiban pajak 10%.',
            debriefNote:
              'Menempatkan kas dividen ke instrumen pasar uang/SBN jangka pendek tetap memenuhi syarat instrumen sambil menunggu peluang saham.',
            theoryId: 'theory-1581',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-accrual-leverage-trap',
    pairedCaseId: 'leverage-accrual-distress-2020-2023',
    sectorTag: 'Kredit & Akuntansi Forensik',
    accentHex: '#be123c',
    difficulty: 'LANJUTAN',
    tickers: ['SMGR', 'PWON', 'BSDE'],
    title: 'Deteksi Jebakan Laba Akrual, Utang & Value Trap PBV 0,3x',
    subtitle:
      'Latihan mengaudit Arus Kas Operasi vs Laba Bersih, Interest Coverage Ratio, dan Altman Z-Score sebelum terjebak saham berutang berat.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Anda mengevaluasi sebuah emiten proyek ber-PBV 0,35x dan PER 5x yang di permukaan tampak sangat murah. Gunakan lensa akuntansi forensik untuk membuktikan apakah ia permata terdiskon atau jebakan gagal bayar.',
    relatedTheoryIds: ['theory-3021', 'theory-0051', 'theory-0771', 'theory-2141', 'theory-3041'],
    bridgeRoute: {
      label: 'Saring Kualitas Neraca',
      to: '/market-opportunity/screener',
    },
    secondaryBridge: {
      label: 'Workbench PWON',
      to: '/equity-research/workbench?symbol=PWON',
    },
    stages: [
      {
        id: 'acc-s1',
        stageNumber: 1,
        dateWindow: 'Laporan Tahunan Tahun ke-1 · Laba Positif vs CFO Negatif',
        title: 'Babak 1: Sinyal Awal Rasio Realisasi Kas (CFO / Net Income)',
        situationBrief:
          'Emiten Konstruksi K tampak murah (PER 5,5x, PBV 0,48x) dengan pertumbuhan pendapatan +18%. Namun saat membuka laporan arus kas, CFO negatif selama 3 tahun berturut-turut dan piutang tumbuh +45% YoY.',
        marketMetrics: [
          { label: 'Valuasi Tajuk', value: 'PER 5,5x · PBV 0,48x' },
          { label: 'CFO 3 Tahun Kumulatif', value: '-Rp1,4 T vs Laba +Rp2,1 T' },
          { label: 'Pertumbuhan Piutang', value: '+45% YoY (DSO melompat)' },
        ],
        benchmarkStageReturnPct: 4,
        choices: [
          {
            id: 'acc-s1-a',
            code: 'A',
            label: 'Tolak beli; alihkan ke emiten properti/semen ber-CFO/NI ≥ 0,9x',
            tacticalRationale:
              'Mengenali bendera merah akrual tinggi dan hari piutang membengkak sehingga menolak ilusi PER 5,5x.',
            portfolioReturnPct: 11,
            stageDrawdownPct: 4,
            scores: { valuation: 95, risk: 96, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Emiten pilihan alternatif berneraca sehat mencetak arus kas bebas kuat, sedangkan Emiten K mulai kesulitan membiayai modal kerja.',
            debriefNote:
              'Laba akuntansi tanpa uang tunai yang masuk ke rekening bank dalam 3 tahun beruntun adalah ciri klasik rapuhnya kualitas pendapatan.',
            theoryId: 'theory-3021',
          },
          {
            id: 'acc-s1-b',
            code: 'B',
            label: 'Beli besar karena "PER 5,5x dan PBV 0,48x dijamin murah"',
            tacticalRationale:
              'Hanya melihat ringkasan rasio di aplikasi berita tanpa membuka tab Arus Kas dan Piutang.',
            portfolioReturnPct: -18,
            stageDrawdownPct: 24,
            scores: { valuation: 20, risk: 24, behavior: 28 },
            outcome: 'trap',
            consequenceSummary:
              'Beban utang modal kerja membesar setiap kuartal sehingga harga saham tertekan menembus PBV 0,32x.',
            debriefNote:
              'Value Trap sering menyamar dengan PBV < 0,5x karena nilai aset piutang macet belum dihapusbukukan.',
            theoryId: 'theory-3041',
          },
          {
            id: 'acc-s1-c',
            code: 'C',
            label: 'Beli 10% saja sambil memantau kuartal depan apakah piutang tertagih',
            tacticalRationale:
              'Membatasi risiko posisi sembari memberi kesempatan jika kontrak proyek besar segera dibayar pemerintah/klien.',
            portfolioReturnPct: 1,
            stageDrawdownPct: 7,
            scores: { valuation: 72, risk: 80, behavior: 76 },
            outcome: 'acceptable',
            consequenceSummary:
              'Dampak ke portofolio tetap sangat kecil ketika piutang ternyata makin tertunda.',
            debriefNote:
              'Jika terpaksa memantau saham turnaround, ukuran posisi kecil mencegah kerusakan permanen pada ekuitas.',
            theoryId: 'theory-0051',
          },
          {
            id: 'acc-s1-d',
            code: 'D',
            label: 'Beli obligasi korporasi Emiten K karena mengira kupon lebih aman',
            tacticalRationale:
              'Mengira pemegang surat utang otomatis kebal meski CFO negatif bertahun-tahun.',
            portfolioReturnPct: -10,
            stageDrawdownPct: 15,
            scores: { valuation: 40, risk: 36, behavior: 45 },
            outcome: 'risky',
            consequenceSummary:
              'Credit spread obligasi melebar tajam dan peringkat turun satu tingkat sehingga harga surat utang terdiskon.',
            debriefNote:
              'Arus kas operasi negatif mengancam baik ekuitas maupun kemampuan membayar kupon obligasi.',
            theoryId: 'theory-2141',
          },
        ],
      },
      {
        id: 'acc-s2',
        stageNumber: 2,
        dateWindow: 'Tahun ke-2 · Suku Bunga Naik & ICR Turun ke 1,1x',
        title: 'Babak 2: Menguji Covenant Utang & Altman Z-Score',
        situationBrief:
          'Beban bunga Emiten K melonjak hingga Interest Coverage Ratio (EBIT / Bunga) turun ke 1,1x, Net Debt / EBITDA menyentuh 6,8x, dan Altman Z-Score masuk zona distress 1,35. Harga saham sudah turun ke PBV 0,28x.',
        marketMetrics: [
          { label: 'Interest Coverage (ICR)', value: '1,1x (kritis < 1,5x)' },
          { label: 'Net Debt / EBITDA', value: '6,8x · Z-Score 1,35' },
          { label: 'Piotroski F-Score', value: '2 / 9 (lemah)' },
        ],
        benchmarkStageReturnPct: -8,
        choices: [
          {
            id: 'acc-s2-a',
            code: 'A',
            label: 'Keluar total dari risiko distress; utamakan emiten ber-F-Score ≥ 7 & ICR > 4x',
            tacticalRationale:
              'Mengikuti aturan keras Z-Score < 1,81 dan ICR < 1,5x sebagai sinyal probabilitas restrukturisasi tinggi.',
            portfolioReturnPct: 10,
            stageDrawdownPct: 3,
            scores: { valuation: 95, risk: 96, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Beberapa bulan kemudian, Emiten K menunda pembayaran pokok obligasi jatuh tempo dan tersuspensi bursa.',
            debriefNote:
              'Altman Z-Score dan Interest Coverage Ratio memberi peringatan dini 3–6 kuartal sebelum suspensi PKPU terjadi.',
            theoryId: 'theory-0771',
          },
          {
            id: 'acc-s2-b',
            code: 'B',
            label: 'Average down agresif di PBV 0,28x karena "aset tanah pasti bernilai"',
            tacticalRationale:
              'Menghitung nilai likuidasi aset di neraca tanpa memperhitungkan prioritas utang bank dan obligasi senior.',
            portfolioReturnPct: -26,
            stageDrawdownPct: 35,
            scores: { valuation: 15, risk: 15, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Pemegang saham berada di urutan klaim paling belakang; suspensi panjang mengunci seluruh dana Anda.',
            debriefNote:
              'Saat Z-Score berada di bawah 1,81 dan ICR mendekati 1x, risiko konversi utang ke saham baru mendilusi pemegang saham lama drastis.',
            theoryId: 'theory-2141',
          },
          {
            id: 'acc-s2-c',
            code: 'C',
            label: 'Tahan sisa posisi kecil (3%) dengan mental siap dihapusbukukan',
            tacticalRationale:
              'Menganggap kerugian sudah terbatasi oleh bobot sangat kecil sambil menunggu kabar penyertaan modal strategis.',
            portfolioReturnPct: -2,
            stageDrawdownPct: 5,
            scores: { valuation: 64, risk: 74, behavior: 70 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kerugian terisolasi tidak mengganggu kestabilan portofolio utama Anda.',
            debriefNote:
              'Meskipun porsi kecil aman, lebih disiplin lagi memindahkan modal ke emiten dengan Piotroski F-Score tinggi.',
            theoryId: 'theory-0051',
          },
          {
            id: 'acc-s2-d',
            code: 'D',
            label: 'Masuk untuk trading pantulan teknikal harian -10% / +10%',
            tacticalRationale:
              'Berpikir fundamental buruk tidak masalah untuk swing cepat 3 hari.',
            portfolioReturnPct: -19,
            stageDrawdownPct: 26,
            scores: { valuation: 25, risk: 20, behavior: 30 },
            outcome: 'risky',
            consequenceSummary:
              'Pengumuman gagal bayar kupon turun mendadak di akhir pekan, memicu suspensi sebelum Anda sempat mengeksekusi stop-loss.',
            debriefNote:
              'Stop-loss teknikal tidak berfungsi ketika saham terkena suspensi bursa atau terkunci tanpa bid.',
            theoryId: 'theory-0771',
          },
        ],
      },
      {
        id: 'acc-s3',
        stageNumber: 3,
        dateWindow: 'Tahun ke-3 · Audit Kualitas Neraca Sektor Properti/Material',
        title: 'Babak 3: Memilih Pemenang Pasca-Konsolidasi Kredit',
        situationBrief:
          'Pasca-guncangan kredit sektor, dua emiten tersisa menawarkan diskon valuasi: Perusahaan M (Net Cash, F-Score 8, CFO/NI 1,15x) dan Perusahaan N (Utang moderat tapi piutang afiliasi naik 60%).',
        marketMetrics: [
          { label: 'Perusahaan M', value: 'Net Cash · F-Score 8 · CFO/NI 1,15x' },
          { label: 'Perusahaan N', value: 'DER 1,4x · Piutang Afiliasi +60%' },
          { label: 'Opini Auditor', value: 'M: WTP bersih · N: Penekanan Piutang' },
        ],
        benchmarkStageReturnPct: 10,
        choices: [
          {
            id: 'acc-s3-a',
            code: 'A',
            label: 'Pilih Perusahaan M (Net Cash + F-Score 8 + CFO di atas laba)',
            tacticalRationale:
              'Memilih kualitas neraca bersih yang sanggup memperbesar pangsa pasar saat pesaing terjerat restrukturisasi.',
            portfolioReturnPct: 22,
            stageDrawdownPct: 4,
            scores: { valuation: 96, risk: 95, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Perusahaan M merebut kontrak pesaing, menaikkan margin, dan mencatat re-rating valuasi berkelanjutan.',
            debriefNote:
              'Kombinasi Piotroski F-Score ≥ 7 dan rasio kas realisasi ≥ 1,0x memaksimalkan peluang menemukan pemenang siklus.',
            theoryId: 'theory-0051',
          },
          {
            id: 'acc-s3-b',
            code: 'B',
            label: 'Pilih Perusahaan N karena PBV-nya lebih rendah sedikit',
            tacticalRationale:
              'Mengabaikan lonjakan piutang afiliasi dan catatan kaki auditor demi selisih PBV 0,15x.',
            portfolioReturnPct: -6,
            stageDrawdownPct: 12,
            scores: { valuation: 35, risk: 40, behavior: 38 },
            outcome: 'trap',
            consequenceSummary:
              'Penurunan nilai piutang afiliasi di akhir tahun memangkas laba bersih serta memicu diskon tata kelola lebih lebar.',
            debriefNote:
              'Piutang pihak berelasi yang membengkak tanpa kas masuk adalah sinyal forensik untuk menghindari saham tersebut.',
            theoryId: 'theory-3041',
          },
          {
            id: 'acc-s3-c',
            code: 'C',
            label: 'Sebar 70% Perusahaan M dan 30% SBN tenor pendek',
            tacticalRationale:
              'Mengombinasikan kualitas neraca terbaik dengan penyangga likuiditas imbal hasil tetap.',
            portfolioReturnPct: 16,
            stageDrawdownPct: 3,
            scores: { valuation: 86, risk: 94, behavior: 88 },
            outcome: 'acceptable',
            consequenceSummary:
              'Hasil akhir stabil dengan volatilitas rendah dan imbal hasil melampaui benchmark.',
            debriefNote:
              'Menggabungkan saham berkualitas tinggi dengan SBN jangka pendek menghasilkan rasio Sharpe yang sangat sehat.',
            theoryId: 'theory-3021',
          },
          {
            id: 'acc-s3-d',
            code: 'D',
            label: 'Tunggu seluruh utang industri turun ke nol baru berani investasi lagi',
            tacticalRationale:
              'Trauma terhadap kasus gagal bayar membuat Anda menghindari sektor riil secara permanen.',
            portfolioReturnPct: 3,
            stageDrawdownPct: 1,
            scores: { valuation: 52, risk: 82, behavior: 48 },
            outcome: 'risky',
            consequenceSummary:
              'Anda aman dari risiko, namun melewatkan peluang pemulihan pemimpin pasar berneraca bersih.',
            debriefNote:
              'Trauma masa lalu bukan strategi riset; biarkan metrik objektif F-Score dan Z-Score yang menyaring mana yang layak.',
            theoryId: 'theory-0771',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-rate-hike-rotation',
    pairedCaseId: 'rate-hike-duration-rotation-2022-2024',
    sectorTag: 'Makro, Suku Bunga & Rotasi Sektor',
    accentHex: '#0284c7',
    difficulty: 'MENENGAH',
    tickers: ['BBCA', 'BMRI', 'GOTO'],
    title: 'Menyesuaikan WACC & Rotasi Sektor Saat Suku Bunga Naik Cepat',
    subtitle:
      'Simulasi dampak kenaikan BI-Rate & yield SBN terhadap saham growth berdurasi panjang vs bank dengan moat CASA.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      '2022–2024: inflasi global mendorong kenaikan suku bunga agresif serta tekanan USD/IDR. Uji kemampuan Anda memperbarui tingkat diskonto WACC dan merotasi bobot antar sektor BEI.',
    relatedTheoryIds: ['theory-1021', 'theory-0571', 'theory-2661', 'theory-2611', 'theory-3201'],
    bridgeRoute: {
      label: 'Lihat Rotasi Sektor',
      to: '/market-opportunity/sectors',
    },
    secondaryBridge: {
      label: 'Lab Obligasi & Kurva',
      to: '/quant-studio/fixed-income',
    },
    stages: [
      {
        id: 'rate-s1',
        stageNumber: 1,
        dateWindow: 'Q2 2022 · Yield US Treasury & SBN Mulai Melonjak',
        title: 'Babak 1: Pergeseran Rezim Suku Bunga & Kalibrasi WACC',
        situationBrief:
          'Yield SBN 10 tahun naik cepat dari 6,3% ke 7,4% dan DXY menguat tajam. Saham teknologi Anda baru diperkirakan mencetak FCF positif 6 tahun ke depan, sedangkan bank ber-CASA 78% memperkirakan kenaikan pendapatan bunga bersih.',
        marketMetrics: [
          { label: 'Yield SBN 10Y', value: '6,3% → 7,4% (+110 bps)' },
          { label: 'Durasi Arus Kas Tech', value: 'Panjang (Mayoritas nilai di Terminal Value)' },
          { label: 'CASA Bank Besar', value: '72% – 81%' },
        ],
        benchmarkStageReturnPct: 2,
        choices: [
          {
            id: 'rate-s1-a',
            code: 'A',
            label: 'Naikkan Rf di DCF; pangkas growth durasi panjang & rotasi ke bank CASA tinggi',
            tacticalRationale:
              'Menghitung ulang nilai wajar akibat WACC naik dan memindahkan bobot ke sektor yang diuntungkan repricing kredit.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 4,
            scores: { valuation: 96, risk: 94, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Anda terhindar dari koreksi -35% saham berdurasi panjang sambil menangkap kenaikan laba bersih bank transaksi besar.',
            debriefNote:
              'Dalam DCF, kenaikan tingkat diskonto menghantam jauh lebih keras perusahaan yang arus kas positifnya berada di tahun ke-7 sampai ke-10.',
            theoryId: 'theory-1021',
          },
          {
            id: 'rate-s1-b',
            code: 'B',
            label: 'Pertahankan WACC lama 7,5% karena yakin suku bunga cepat turun lagi',
            tacticalRationale:
              'Menganggap kenaikan suku bunga hanya gangguan 3 bulan dan menambah bobot saham teknologi rugi.',
            portfolioReturnPct: -22,
            stageDrawdownPct: 26,
            scores: { valuation: 20, risk: 28, behavior: 30 },
            outcome: 'trap',
            consequenceSummary:
              'Siklus suku bunga tinggi bertahan lebih dari 2 tahun, mengompresi valuasi saham tanpa laba saat ini secara drastis.',
            debriefNote:
              'Jangan mengunci asumsi Risk-Free Rate era uang murah saat rezim inflasi dan bank sentral sudah berbalik arah.',
            theoryId: 'theory-1021',
          },
          {
            id: 'rate-s1-c',
            code: 'C',
            label: 'Beli obligasi SBN FR tenor 20 tahun karena kupon terlihat menarik',
            tacticalRationale:
              'Mengunci kupon tinggi terlalu awal di tengah fase kenaikan suku bunga belum selesai.',
            portfolioReturnPct: -5,
            stageDrawdownPct: 9,
            scores: { valuation: 58, risk: 62, behavior: 64 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kupon tetap mengalir, namun harga mark-to-market obligasi berdurasi panjang masih tertekan hingga puncak bunga tercapai.',
            debriefNote:
              'Selama siklus kenaikan bunga masih berjalan, tenor obligasi pendek atau tangga obligasi memberi perlindungan harga lebih baik.',
            theoryId: 'theory-0571',
          },
          {
            id: 'rate-s1-d',
            code: 'D',
            label: 'Rotasi ke emiten konsumer berbahan baku 100% impor tanpa hedge',
            tacticalRationale:
              'Menganggap sektor konsumer selalu defensif terlepas dari penguatan dolar AS.',
            portfolioReturnPct: -11,
            stageDrawdownPct: 14,
            scores: { valuation: 38, risk: 42, behavior: 44 },
            outcome: 'risky',
            consequenceSummary:
              'Pelemahan USD/IDR menggerus margin kotor karena kenaikan biaya bahan baku impor sulit diteruskan penuh ke pembeli.',
            debriefNote:
              'Periksa struktur mata uang biaya vs pendapatan; penguatan DXY menekan margin importir tanpa pelindung alami.',
            theoryId: 'theory-3201',
          },
        ],
      },
      {
        id: 'rate-s2',
        stageNumber: 2,
        dateWindow: '2023 · Perang Bunga Deposito di Bank Menengah',
        title: 'Babak 2: Menguji Repricing Gap & Ketahanan Margin Bank',
        situationBrief:
          'BI-Rate naik ke 6,00%. Bank P (berbasis deposito 65%, kredit KPR fixed) mulai tertekan Cost of Funds hingga NIM menyempit, sedangkan Bank Q (CASA 79%, kredit korporasi mengambang) mampu menjaga NIM naik.',
        marketMetrics: [
          { label: 'BI-Rate', value: '6,00%' },
          { label: 'Bank P (Deposito Tinggi)', value: 'CoF +180 bps · NIM turun' },
          { label: 'Bank Q (CASA 79%)', value: 'CoF +20 bps · Repricing positif' },
        ],
        benchmarkStageReturnPct: 8,
        choices: [
          {
            id: 'rate-s2-a',
            code: 'A',
            label: 'Konsentrasikan bobot perbankan pada Bank Q ber-CASA dominan',
            tacticalRationale:
              'Memilih bank dengan Repricing Gap positif dan pendanaan giro/tabungan murah agar NIM mengembang saat bunga naik.',
            portfolioReturnPct: 16,
            stageDrawdownPct: 4,
            scores: { valuation: 95, risk: 94, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Bank Q mencetak rekor laba bersih tahunan sementara saham bank berbasis deposito mahal bergerak lamban.',
            debriefNote:
              'Rasio CASA > 70% ditambah kredit ber-bunga mengambang membuat net interest income tumbuh otomatis di rezim bunga tinggi.',
            theoryId: 'theory-2661',
          },
          {
            id: 'rate-s2-b',
            code: 'B',
            label: 'Pindah ke Bank P karena PBV-nya lebih murah setelah turun -15%',
            tacticalRationale:
              'Mengira kedua bank identik sehingga membeli yang tertinggal demi mengejar selisih harga.',
            portfolioReturnPct: -5,
            stageDrawdownPct: 11,
            scores: { valuation: 36, risk: 44, behavior: 40 },
            outcome: 'trap',
            consequenceSummary:
              'Perang bunga deposito antarkompetitor menahan pemulihan margin Bank P selama beberapa kuartal.',
            debriefNote:
              'Perbedaan struktur biaya dana (CoF) menentukan siapa pemenang sesungguhnya di dalam satu sektor yang tampak sama.',
            theoryId: 'theory-2611',
          },
          {
            id: 'rate-s2-c',
            code: 'C',
            label: 'Pegang gabungan 70% Bank Q dan 30% emiten eksportir USD berbiaya IDR',
            tacticalRationale:
              'Menggabungkan bank ber-CASA kuat dengan emiten eksportir yang mendapat berkah kurs USD kuat.',
            portfolioReturnPct: 13,
            stageDrawdownPct: 4,
            scores: { valuation: 88, risk: 92, behavior: 90 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kombinasi ini memberi keseimbangan kuat terhadap baik kenaikan BI-Rate maupun pelemahan Rupiah.',
            debriefNote:
              'Lindung nilai alami kurs pada portofolio meredam risiko nilai tukar pasar berkembang.',
            theoryId: 'theory-3201',
          },
          {
            id: 'rate-s2-d',
            code: 'D',
            label: 'Keluar dari seluruh saham ke deposito bank karena bunga deposito naik ke 5%',
            tacticalRationale:
              'Merasa imbal hasil deposito 5% (4% bersih pajak 20%) sudah paling aman.',
            portfolioReturnPct: 4,
            stageDrawdownPct: 0,
            scores: { valuation: 48, risk: 85, behavior: 52 },
            outcome: 'risky',
            consequenceSummary:
              'Anda melewatkan dividen ~5% plus apresiasi laba > 12% dari perbankan inti unggulan.',
            debriefNote:
              'Deposito terkena pajak 20% dan tanpa potensi kenaikan nilai buku, berbeda dengan bank berkualitas + dividen bebas pajak.',
            theoryId: 'theory-2661',
          },
        ],
      },
      {
        id: 'rate-s3',
        stageNumber: 3,
        dateWindow: 'Akhir 2024 · Inflasi Mereda & Sinyal Awal Pelonggaran',
        title: 'Babak 3: Antisipasi Rotasi Tahap Berikutnya Menjelang Pemangkasan Bunga',
        situationBrief:
          'Inflasi mulai melandai menuju target dan bank sentral global memberi sinyal awal siklus penurunan suku bunga dari puncaknya. Sektor berdurasi panjang (SBN FR panjang, properti berneraca sehat, telko menara) mulai menarik dilihat.',
        marketMetrics: [
          { label: 'Arah BI-Rate & Fed', value: 'Puncak siklus → sinyal easing' },
          { label: 'Yield SBN 10Y', value: 'Mulai berbalik turun bertahap' },
          { label: 'Kunci Seleksi Properti/Menara', value: 'Neraca sehat & FCF kuat' },
        ],
        benchmarkStageReturnPct: 9,
        choices: [
          {
            id: 'rate-s3-a',
            code: 'A',
            label: 'Mulai rotasi bertahap 25% profit bank ke SBN FR & saham defensif berdurasi panjang berkualitas',
            tacticalRationale:
              'Mengikuti peta rotasi sektor siklus bisnis: mengunci yield puncak SBN sambil menambah emiten berarus kas pasti yang diuntungkan penurunan bunga.',
            portfolioReturnPct: 16,
            stageDrawdownPct: 4,
            scores: { valuation: 94, risk: 92, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Portofolio menikmati kenaikan harga obligasi FR dan pemulihan awal sektor sensitif bunga tanpa mengorbankan kualitas.',
            debriefNote:
              'Memahami rotasi sektor siklus bisnis dan durasi membantu menangkap gelombang transisi moneter secara proaktif.',
            theoryId: 'theory-0571',
          },
          {
            id: 'rate-s3-b',
            code: 'B',
            label: 'Masuk agresif ke emiten properti paling berutang demi spekulasi bunga turun',
            tacticalRationale:
              'Mengira pemangkasan 25 bps otomatis menyelamatkan perusahaan ber-ICR < 1,2x.',
            portfolioReturnPct: -7,
            stageDrawdownPct: 14,
            scores: { valuation: 34, risk: 30, behavior: 36 },
            outcome: 'trap',
            consequenceSummary:
              'Pemangkasan bunga berjalan bertahap sehingga emiten berutang berat tetap tercekik beban refinancing.',
            debriefNote:
              'Penurunan suku bunga membantu emiten berneraca sehat berekspansi, bukan menyelamatkan perusahaan ber-struktur utang rapuh seketika.',
            theoryId: 'theory-1021',
          },
          {
            id: 'rate-s3-c',
            code: 'C',
            label: 'Pertahankan 100% portofolio hanya di saham bank tanpa penyesuaian apa pun',
            tacticalRationale:
              'Malas mengevaluasi ulang alokasi karena bank berkinerja sangat baik selama 2 tahun terakhir.',
            portfolioReturnPct: 9,
            stageDrawdownPct: 5,
            scores: { valuation: 74, risk: 78, behavior: 75 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kinerja tetap baik, namun Anda melewatkan potensi kenaikan tambahan dari aset berdurasi panjang di awal pelonggaran.',
            debriefNote:
              'Tinjauan berkala Country Risk Premium dan WACC menjaga alokasi tetap selaras dengan fase siklus baru.',
            theoryId: 'theory-3201',
          },
          {
            id: 'rate-s3-d',
            code: 'D',
            label: 'Membeli aset spekulatif tanpa arus kas karena mengira era bunga nol kembali',
            tacticalRationale:
              'Berharap suku bunga langsung jatuh kembali ke 0% dalam hitungan bulan.',
            portfolioReturnPct: -9,
            stageDrawdownPct: 15,
            scores: { valuation: 32, risk: 35, behavior: 32 },
            outcome: 'risky',
            consequenceSummary:
              'Suku bunga netral bertahan lebih tinggi dari era 2020 sehingga pasar tetap menghukum bisnis yang membakar kas.',
            debriefNote:
              'Evaluasi kelayakan biaya ekuitas realistis tetap menjadi jangkar terpenting sepanjang siklus.',
            theoryId: 'theory-1021',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-tech-ipo-lockup',
    pairedCaseId: 'tech-ipo-valuation-reset-2021-2023',
    sectorTag: 'Teknologi & Valuasi Pertumbuhan',
    accentHex: '#7c3aed',
    difficulty: 'MENENGAH',
    tickers: ['BUKA', 'GOTO', 'BELI'],
    title: 'Uji Ekonomi Unit & Tekanan Pasokan Lock-Up IPO Teknologi',
    subtitle:
      'Latihan membedah prospektus teknologi: GMV vs Contribution Margin, Burn Multiple, struktur MVS, hingga akhir lock-up.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Sebuah perusahaan teknologi raksasa bersiap melantai di Papan Ekonomi Baru dengan narasi ekosistem super-app dan pertumbuhan GMV tinggi. Uji ketajaman riset Anda sebelum dan sesudah masa lock-up berakhir.',
    relatedTheoryIds: ['theory-2731', 'theory-2791', 'theory-3321', 'theory-3971', 'theory-1211'],
    bridgeRoute: {
      label: 'Uji Valuasi GOTO',
      to: '/equity-research/valuation?symbol=GOTO',
    },
    secondaryBridge: {
      label: 'Arus Broker GOTO',
      to: '/smart-money-lab/GOTO',
    },
    stages: [
      {
        id: 'tech-s1',
        stageNumber: 1,
        dateWindow: 'Penawaran Perdana IPO · Free Float Awal 4,5%',
        title: 'Babak 1: Membaca Prospektus IPO & Ekonomi Unit',
        situationBrief:
          'Emiten Tech Z menawarkan IPO pada kelipatan EV/Gross Revenue 24x (berbasis narasi GMV ratusan triliun). Namun Contribution Margin setelah insentif promo masih -1,8% dari GMV dan beban kompensasi saham (SBC) setara 35% pendapatan bersih.',
        marketMetrics: [
          { label: 'Valuasi IPO', value: '24x EV / Net Revenue' },
          { label: 'Contribution Margin', value: '-1,8% (masih bakar subsidi)' },
          { label: 'Beban SBC / Lock-Up', value: '35% Rev · Lock-Up 8 bulan' },
        ],
        benchmarkStageReturnPct: -12,
        choices: [
          {
            id: 'tech-s1-a',
            code: 'A',
            label: 'Lewati IPO; tunggu bukti Contribution Margin positif & berakhirnya lock-up',
            tacticalRationale:
              'Mengukur bahwa LTV/CAC belum terbukti tanpa subsidi dan biaya SBC akan mendilusi pemegang saham ritel.',
            portfolioReturnPct: 5,
            stageDrawdownPct: 1,
            scores: { valuation: 96, risk: 95, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Setelah euforia minggu pertama mereda, saham terkoreksi -35% dalam 6 bulan karena pasar mulai mempertanyakan jalur profitabilitas.',
            debriefNote:
              'Menghitung ekonomi unit (LTV/CAC) dan membaca tanggal akhir lock-up di prospektus menghindarkan Anda dari menjadi likuiditas keluar investor awal.',
            theoryId: 'theory-2731',
          },
          {
            id: 'tech-s1-b',
            code: 'B',
            label: 'Pesan maksimal IPO karena free float kecil pasti memicu ARA berhari-hari',
            tacticalRationale:
              'Bermain pola supply-demand IPO tanpa mempedulikan valuasi 24x sales dan pembakaran kas.',
            portfolioReturnPct: -22,
            stageDrawdownPct: 30,
            scores: { valuation: 20, risk: 22, behavior: 24 },
            outcome: 'trap',
            consequenceSummary:
              'Euforia awal cepat berbalik menjadi distribusi ketika tidak ada pembeli lanjutan yang mau membayar kelipatan 25x lebih.',
            debriefNote:
              'Model LPPLS menunjukkan reli parabola berbasis kelangkaan float awal rentan runtuh begitu narasi bergeser.',
            theoryId: 'theory-1211',
          },
          {
            id: 'tech-s1-c',
            code: 'C',
            label: 'Ambil alokasi 5% saja dengan aturan stop-loss ketat hari ke-3',
            tacticalRationale:
              'Menguji sentimen pasar dengan modal sangat terbatas tanpa niat memegang melewati masa lock-up.',
            portfolioReturnPct: 1,
            stageDrawdownPct: 5,
            scores: { valuation: 64, risk: 78, behavior: 72 },
            outcome: 'acceptable',
            consequenceSummary:
              'Kerugian maupun untung tidak berdampak material dan Anda keluar jauh sebelum gelombang jual besar tiba.',
            debriefNote:
              'Ukuran posisi kecil menjaga keselamatan jika tetap ingin berpartisipasi taktis pada penawaran perdana.',
            theoryId: 'theory-2791',
          },
          {
            id: 'tech-s1-d',
            code: 'D',
            label: 'Beli untuk jangka panjang 5 tahun tanpa baca hak suara MVS & SBC',
            tacticalRationale:
              'Mengira setiap perusahaan aplikasi besar otomatis menjadi monopolis menguntungkan.',
            portfolioReturnPct: -25,
            stageDrawdownPct: 32,
            scores: { valuation: 24, risk: 28, behavior: 26 },
            outcome: 'risky',
            consequenceSummary:
              'Pemegang saham minoritas menanggung dilusi bertahap sekaligus koreksi valuasi tajam.',
            debriefNote:
              'Saham hak suara multipel (POJK 22/2021) membatasi pengaruh minoritas sehingga disiplin harga beli awal wajib dua kali lebih ketat.',
            theoryId: 'theory-3321',
          },
        ],
      },
      {
        id: 'tech-s2',
        stageNumber: 2,
        dateWindow: 'Bulan ke-8 · Berakhirnya Masa Lock-Up Pemegang Saham Pra-IPO',
        title: 'Babak 2: Gelombang Pasokan Saham Investor Ventura',
        situationBrief:
          'Periode penguncian 8 bulan berakhir minggu ini; 65% saham milik investor awal kini bebas dijual. Harga saham sudah turun -55% dari harga IPO dan transaksi pasar negosiasi ramai terjadi pada harga diskon.',
        marketMetrics: [
          { label: 'Saham Terbuka Lock-Up', value: '65% dari total lembar' },
          { label: 'Burn Multiple Terkini', value: '3,2x (masih boros kas)' },
          { label: 'Sisa Runway Kas', value: '~22 bulan sebelum butuh dana baru' },
        ],
        benchmarkStageReturnPct: -18,
        choices: [
          {
            id: 'tech-s2-a',
            code: 'A',
            label: 'Tahan diri dari membeli; tunggu tekanan jual lock-up mereda & Burn Multiple < 1,5x',
            tacticalRationale:
              'Menyadari pasokan saham baru yang berbiaya modal jauh di bawah harga pasar publik butuh waktu berbulan-bulan untuk terserap.',
            portfolioReturnPct: 6,
            stageDrawdownPct: 2,
            scores: { valuation: 94, risk: 96, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Harga terus melorot -30% tambahan selama 3 kuartal berikutnya sementara Anda tetap menjaga kas produktif di aset lain.',
            debriefNote:
              'Burn Multiple tinggi + tambahan pasokan pasca-lock-up menciptakan tekanan struktural yang tak cukup ditahan oleh pantulan sesaat.',
            theoryId: 'theory-2791',
          },
          {
            id: 'tech-s2-b',
            code: 'B',
            label: 'Beli besar di hari berakhir lock-up karena mengira "harga sudah turun 55%"',
            tacticalRationale:
              'Terjangkar pada harga IPO lama dan menyangka penurunan separuh sudah mencerminkan semua risiko.',
            portfolioReturnPct: -21,
            stageDrawdownPct: 28,
            scores: { valuation: 22, risk: 25, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Gelombang jual investor pra-IPO melalui pasar negosiasi dan reguler memicu koreksi lanjutan ke sepertiga harga IPO.',
            debriefNote:
              'Penurunan -55% dari valuasi super mahal 24x sales tetap bisa menyisakan koreksi -50% lagi jika ekonomi unit belum positif.',
            theoryId: 'theory-1211',
          },
          {
            id: 'tech-s2-c',
            code: 'C',
            label: 'Pantau sinyal akumulasi institusi setelah 90 hari pasca-lock-up',
            tacticalRationale:
              'Memberi waktu pasar menyerap overhang pasokan saham ventura sebelum menilai ulang.',
            portfolioReturnPct: 4,
            stageDrawdownPct: 3,
            scores: { valuation: 84, risk: 88, behavior: 86 },
            outcome: 'acceptable',
            consequenceSummary:
              'Anda terhindar dari badai jual awal pasca-lock-up sambil menyiapkan daftar pantau berbasis perbaikan fundamental.',
            debriefNote:
              'Kesabaran pasca-lock-up memberi kejelasan siapa pemilik jangka panjang sejati dan berapa harga dasar riilnya.',
            theoryId: 'theory-3971',
          },
          {
            id: 'tech-s2-d',
            code: 'D',
            label: 'Terus average down tiap minggu demi menurunkan harga rata-rata',
            tacticalRationale:
              'Berusaha memaksa posisi merugi cepat impas ketika arus kas bebas masih negatif.',
            portfolioReturnPct: -18,
            stageDrawdownPct: 24,
            scores: { valuation: 26, risk: 24, behavior: 24 },
            outcome: 'risky',
            consequenceSummary:
              'Porsi saham merugi membengkak di portofolio dan mengunci modal produktif terlalu lama.',
            debriefNote:
              'Jangan rata-ratakan kerugian pada emiten yang masih membakar kas tanpa bukti perbaikan margin kontribusi.',
            theoryId: 'theory-2731',
          },
        ],
      },
      {
        id: 'tech-s3',
        stageNumber: 3,
        dateWindow: 'Tahun ke-2 Pasca-IPO · Pemangkasan Subsidi & Uji Moat',
        title: 'Babak 3: Menguji Loyalitas Pengguna Tanpa Diskon Promo',
        situationBrief:
          'Tech Z kini memangkas subsidi bakar uang hingga 70% dan menaruh kas bersih setara 55% nilai kapitalisasi pasarnya. Namun transaksi melambat sementara karena pesaing baru terus membakar promo.',
        marketMetrics: [
          { label: 'Kas Bersih / Kapitalisasi', value: '55% (runway > 5 tahun)' },
          { label: 'Contribution Margin', value: 'Mulai berbalik positif +0,8%' },
          { label: 'Laju Pengguna Aktif', value: 'Melambat -8% saat promo dicabut' },
        ],
        benchmarkStageReturnPct: 4,
        choices: [
          {
            id: 'tech-s3-a',
            code: 'A',
            label: 'Nilai ulang secara selektif (≤ 10% bobot) berbasis kas bersih & retensi pengguna berbayar',
            tacticalRationale:
              'Menguji apakah moat biaya berpindah benar-benar ada saat diskon hilang sebelum menaruh alokasi kecil ber-asimetri terjaga.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 6,
            scores: { valuation: 92, risk: 90, behavior: 92 },
            outcome: 'optimal',
            consequenceSummary:
              'Kas bersih menjaga batas bawah valuasi sambil Anda hanya memantau segmen ber-margin positif sejati.',
            debriefNote:
              'Teori Durasi Keunggulan (CAP) menuntut bukti bahwa pengguna tetap membayar layanan tanpa perlu disuap voucher promo.',
            theoryId: 'theory-3971',
          },
          {
            id: 'tech-s3-b',
            code: 'B',
            label: 'All-in 50% portofolio karena "kas bersih 55% artinya saham pasti naik dua kali"',
            tacticalRationale:
              'Mengira kas perusahaan akan langsung dibagikan ke ritel meskipun kendali voting dipegang hak suara multipel.',
            portfolioReturnPct: -4,
            stageDrawdownPct: 14,
            scores: { valuation: 48, risk: 40, behavior: 45 },
            outcome: 'risky',
            consequenceSummary:
              'Kas habis terpakai bertahap jika operasi masih rugi bersih dan pemegang saham minoritas tak bisa memaksa dividen.',
            debriefNote:
              'Dalam struktur MVS/SVS, diskon terhadap nilai kas sering bertahan bertahun-tahun jika arus kas bebas belum konsisten positif.',
            theoryId: 'theory-3321',
          },
          {
            id: 'tech-s3-c',
            code: 'C',
            label: 'Tetap alokasi di emiten ber-ROIC terbukti dan hindari ketidakpastian turnaround',
            tacticalRationale:
              'Menjaga standar ketat bahwa perusahaan wajib mencetak Free Cash Flow bersih sesudah SBC selama 4 kuartal dulu.',
            portfolioReturnPct: 10,
            stageDrawdownPct: 4,
            scores: { valuation: 86, risk: 94, behavior: 90 },
            outcome: 'acceptable',
            consequenceSummary:
              'Portofolio tumbuh konsisten dari aset berkualitas tanpa harus menebak titik balik operasional teknologi.',
            debriefNote:
              'Disiplin lingkaran kompetensi selalu memberi alternatif aman daripada memaksakan diri di aset berprofil kabur.',
            theoryId: 'theory-2791',
          },
          {
            id: 'tech-s3-d',
            code: 'D',
            label: 'Tertipu tajuk "Adjusted EBITDA Positif" tanpa cek depresiasi & SBC',
            tacticalRationale:
              'Menganggap perusahaan sudah untung bersih tanpa mengecek laba bersih akuntansi dan arus kas riil.',
            portfolioReturnPct: -9,
            stageDrawdownPct: 15,
            scores: { valuation: 30, risk: 35, behavior: 32 },
            outcome: 'trap',
            consequenceSummary:
              'Ketika laporan tahunan memperlihatkan rugi bersih dan dilusi lembar saham baru masih berlanjut, pasar kembali mendiskon harga.',
            debriefNote:
              'Selalu hitung ulang True Free Cash Flow setelah mengurangkan kompensasi berbasis saham dan biaya pemeliharaan teknologi.',
            theoryId: 'theory-2731',
          },
        ],
      },
    ],
  },
  {
    id: 'sim-fca-liquidity-trap',
    pairedCaseId: 'special-monitoring-fca-2024',
    sectorTag: 'Mikrostruktur & Regulasi BEI',
    accentHex: '#0f766e',
    difficulty: 'LANJUTAN',
    tickers: ['BREN', 'CUAN', 'GIAA'],
    title: 'Menavigasi Notasi Khusus, Free Float Sempit & Full Call Auction',
    subtitle:
      'Uji kejelian membaca mikrostruktur BEI: papan pencatatan, Amihud illiquidity, risiko suspensi UMA, dan lelang tertutup FCA.',
    initialCapitalIdr: 100_000_000,
    briefingSummary:
      'Sebuah saham bertema panas melonjak +320% dalam 4 bulan dengan porsi free float hanya 6% dan mulai menerima peringatan UMA. Uji keputusan eksekusi dan manajemen risiko likuiditas Anda.',
    relatedTheoryIds: ['theory-1521', 'theory-1531', 'theory-0841', 'theory-0891', 'theory-3061'],
    bridgeRoute: {
      label: 'Uji Likuiditas Screener',
      to: '/market-opportunity/screener',
    },
    secondaryBridge: {
      label: 'Validasi Strategi Quant',
      to: '/quant-studio/validation',
    },
    stages: [
      {
        id: 'fca-s1',
        stageNumber: 1,
        dateWindow: 'Minggu ke-1 · Reli +320%, Free Float 6% & Teguran UMA',
        title: 'Babak 1: Sinyal Free Float Ketat & Teguran Unusual Market Activity',
        situationBrief:
          'Saham G melonjak +320% dengan porsi free float publik hanya 6,2%, sementara antrean offer menipis dan BEI baru merilis pengumuman UMA akibat kenaikan harga di luar kebiasaan.',
        marketMetrics: [
          { label: 'Free Float Publik', value: '6,2% (sangat sempit)' },
          { label: 'Status Bursa', value: 'Pengumuman UMA aktif' },
          { label: 'Rasio Nilai Transaksi vs Orderbook', value: 'Kedalaman bid dangkal' },
        ],
        benchmarkStageReturnPct: 10,
        choices: [
          {
            id: 'fca-s1-a',
            code: 'A',
            label: 'Batasi eksposur (≤ 2%) atau hindari; utamakan likuiditas & batas Amihud aman',
            tacticalRationale:
              'Memperhitungkan risiko suspensi lanjutan serta tingginya biaya dampak harga saat pintu keluar menyempit.',
            portfolioReturnPct: 7,
            stageDrawdownPct: 2,
            scores: { valuation: 90, risk: 96, behavior: 95 },
            outcome: 'optimal',
            consequenceSummary:
              'Modal tetap aman di saham ber-free float sehat sementara Saham G disuspensi lebih dari satu hari bursa.',
            debriefNote:
              'Rasio illikuiditas Amihud mengingatkan bahwa saham mudah naik karena pasokan sempit akan sama mudahnya membeku ketika pembeli berhenti.',
            theoryId: 'theory-0841',
          },
          {
            id: 'fca-s1-b',
            code: 'B',
            label: 'Masuk 40% modal sekaligus HAKA di puncak karena mengira pasti masuk indeks global',
            tacticalRationale:
              'Bertaruh pada arus pasif indeks tanpa mengecek syarat minimum free float dan batas stabilitas likuiditas indeks.',
            portfolioReturnPct: -20,
            stageDrawdownPct: 28,
            scores: { valuation: 22, risk: 18, behavior: 20 },
            outcome: 'trap',
            consequenceSummary:
              'Suspensi bursa dan ketidakpastian kelayakan indeks memicu tekanan jual serentak saat perdagangan dibuka kembali.',
            debriefNote:
              'Penyedia indeks global memeriksa persentase free float riil dan risiko suspensi secara ketat sebelum dan sesudah inklusi.',
            theoryId: 'theory-1531',
          },
          {
            id: 'fca-s1-c',
            code: 'C',
            label: 'Ambil untung besar jika sudah pegang dari bawah, sisakan 5% tanpa margin',
            tacticalRationale:
              'Mengunci modal pokok lebih dulu agar sisa posisi bebas tekanan emosi jika terjadi suspensi mendadak.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 6,
            scores: { valuation: 84, risk: 88, behavior: 90 },
            outcome: 'acceptable',
            consequenceSummary:
              'Modal awal beserta keuntungan mayoritas aman di kas RDN jauh sebelum penghentian perdagangan terjadi.',
            debriefNote:
              'Mengurangi bobot tepat saat UMA diumumkan merupakan protokol manajemen risiko yang sangat disiplin.',
            theoryId: 'theory-1521',
          },
          {
            id: 'fca-s1-d',
            code: 'D',
            label: 'Beli saham lain yang punya notasi E (ekuitas negatif) demi ngejar pantulan',
            tacticalRationale:
              'Berpikir huruf notasi di sebelah ticker hanyalah hiasan sistem.',
            portfolioReturnPct: -16,
            stageDrawdownPct: 22,
            scores: { valuation: 20, risk: 24, behavior: 28 },
            outcome: 'risky',
            consequenceSummary:
              'Emiten berpindah ke Papan Pemantauan Khusus dan terkena pembatasan mekanisme perdagangan.',
            debriefNote:
              'Notasi khusus BEI (E, M, L, X) adalah alarm merah resmi regulator yang wajib langsung menurunkan batas bobot ke nol.',
            theoryId: 'theory-3061',
          },
        ],
      },
      {
        id: 'fca-s2',
        stageNumber: 2,
        dateWindow: 'Suspensi > 1 Hari → Masuk Papan Pemantauan Khusus (FCA)',
        title: 'Babak 2: Membaca Blind Orderbook di Full Call Auction',
        situationBrief:
          'Akibat suspensi volatilitas melebihi batas hari bursa, Saham G sementara dialihkan ke mekanisme Full Call Auction (FCA): orderbook bid-offer tersembunyi, hanya ada 5 sesi kliring per hari dengan batas gerak ±10%.',
        marketMetrics: [
          { label: 'Sistem Perdagangan', value: '5x Blind Call Auction / hari' },
          { label: 'Batas Gerak Harian', value: '±10% (harga min Rp1)' },
          { label: 'Data Tersedia', value: 'Hanya IEP & IEV sementara' },
        ],
        benchmarkStageReturnPct: -12,
        choices: [
          {
            id: 'fca-s2-a',
            code: 'A',
            label: 'Tidak berspekulasi menebak blind orderbook; kelola keluar rapi via batas IEP bila masih pegang',
            tacticalRationale:
              'Memahami cara pembentukan Indicative Equilibrium Price (IEP) dan menolak menambah risiko di mekanisme likuiditas tertutup.',
            portfolioReturnPct: 5,
            stageDrawdownPct: 3,
            scores: { valuation: 92, risk: 96, behavior: 94 },
            outcome: 'optimal',
            consequenceSummary:
              'Anda terlindungi dari antrean jual tak terlihat pada sesi FCA yang menjebak pembeli terburu-buru di ARB beruntun.',
            debriefNote:
              'Memahami aturan Papan Pemantauan Khusus dan Call Auction melindungi modal dari salah eksekusi saat transparansi buku pesanan berubah.',
            theoryId: 'theory-1521',
          },
          {
            id: 'fca-s2-b',
            code: 'B',
            label: 'Pasang order beli pasar agresif saat pembukaan FCA berharap langsung ARA +10%',
            tacticalRationale:
              'Mengira antrean tidak terlihat berarti tidak ada penjual besar menunggu di luar harga indikatif.',
            portfolioReturnPct: -20,
            stageDrawdownPct: 26,
            scores: { valuation: 20, risk: 18, behavior: 22 },
            outcome: 'trap',
            consequenceSummary:
              'Menjelang detik penutupan sesi lelang, pasokan jual besar masuk mengunci harga di batas bawah -10% selama beberapa sesi berturut-turut.',
            debriefNote:
              'Pada Call Auction tertutup, order besar sering baru dimasukkan di detik akhir pembentukan IEP sehingga risiko adverse selection melonjak.',
            theoryId: 'theory-0891',
          },
          {
            id: 'fca-s2-c',
            code: 'C',
            label: 'Pelajari pola IEV 5 sesi sebelum mengambil keputusan eksekusi kecil',
            tacticalRationale:
              'Mengamati rasio volume indikatif yang cocok terhadap antrean belum cocok sebelum bertindak.',
            portfolioReturnPct: 2,
            stageDrawdownPct: 5,
            scores: { valuation: 76, risk: 82, behavior: 80 },
            outcome: 'acceptable',
            consequenceSummary:
              'Pengamatan ekstra mencegah eksekusi impulsif pada detik-detik harga masih menyimpang.',
            debriefNote:
              'Membaca dinamika Call Auction Price Discovery mengurangi slippage eksekusi pada pasar berlikuiditas terbatas.',
            theoryId: 'theory-0891',
          },
          {
            id: 'fca-s2-d',
            code: 'D',
            label: 'Gunakan margin agar modal kecil tetap dapat jatah banyak di harga diskon',
            tacticalRationale:
              'Mengabaikan bahwa broker umumnya menghapus rasio margin pada saham pemantauan khusus.',
            portfolioReturnPct: -15,
            stageDrawdownPct: 20,
            scores: { valuation: 25, risk: 15, behavior: 24 },
            outcome: 'risky',
            consequenceSummary:
              'Penurunan haircut jaminan saham oleh sekuritas memaksa top-up dana mendadak di hari yang sama.',
            debriefNote:
              'Saham berstatus pemantauan khusus ber-haircut 100% sehingga tidak layak dipakai sebagai agunan margin.',
            theoryId: 'theory-1521',
          },
        ],
      },
      {
        id: 'fca-s3',
        stageNumber: 3,
        dateWindow: 'Pasca-Evaluasi Kriteria Bursa & Rebalancing Portofolio',
        title: 'Babak 3: Membangun Filter Mikrostruktur Permanen di Screener',
        situationBrief:
          'Setelah episode FCA dan penyesuaian aturan free float, Anda menyusun daftar syarat wajib (pre-trade guardrail) agar portofolio Anda kebal terhadap jebakan likuiditas di masa depan.',
        marketMetrics: [
          { label: 'Target Likuiditas Harian', value: 'ADTV ≥ Rp5M–Rp10M/hari' },
          { label: 'Syarat Tata Kelola', value: 'Bebas Notasi E/L/M/X' },
          { label: 'Porsi Free Float Minimum', value: '≥ 15% untuk bobot inti' },
        ],
        benchmarkStageReturnPct: 8,
        choices: [
          {
            id: 'fca-s3-a',
            code: 'A',
            label: 'Terapkan filter wajib: Free Float ≥ 15%, bebas notasi, dan batas Amihud < ambang aman',
            tacticalRationale:
              'Mengotomatiskan saringan di Screener agar setiap kandidat beli telah lolos uji likuiditas, keterbukaan audit, dan kedalaman pasar.',
            portfolioReturnPct: 14,
            stageDrawdownPct: 3,
            scores: { valuation: 94, risk: 98, behavior: 96 },
            outcome: 'optimal',
            consequenceSummary:
              'Portofolio Anda beroperasi dengan biaya slippage rendah, eksekusi bersih, dan bebas kejutan suspensi laporan terlambat.',
            debriefNote:
              'Saringan mikrostruktur sebelum analisis valuasi menyelamatkan lebih banyak waktu dan modal dibanding mengejar saham illikuid.',
            theoryId: 'theory-0841',
          },
          {
            id: 'fca-s3-b',
            code: 'B',
            label: 'Hapus semua filter likuiditas agar jaring screener menangkap saham Rp50',
            tacticalRationale:
              'Berharap menemukan mutiara tersembunyi di saham beromzet harian di bawah Rp50 juta.',
            portfolioReturnPct: -6,
            stageDrawdownPct: 14,
            scores: { valuation: 35, risk: 25, behavior: 36 },
            outcome: 'trap',
            consequenceSummary:
              'Setiap pembelian Anda langsung menggerakkan harga naik 4% namun butuh berminggu-minggu saat hendak menjual kembali.',
            debriefNote:
              'Biaya keluar darurat (Amihud illiquidity) sering memakan seluruh potensi alfa pada saham beromzet mikro.',
            theoryId: 'theory-0841',
          },
          {
            id: 'fca-s3-c',
            code: 'C',
            label: 'Cukup cek laporan laba rugi saja tanpa peduli keterlambatan audit',
            tacticalRationale:
              'Menganggap keterlambatan publikasi laporan kuartalan sekadar urusan administrasi.',
            portfolioReturnPct: 1,
            stageDrawdownPct: 9,
            scores: { valuation: 48, risk: 42, behavior: 45 },
            outcome: 'risky',
            consequenceSummary:
              'Notasi L (telat lapor) mendahului suspensi wajib bursa yang mengunci likuiditas Anda.',
            debriefNote:
              'Sinyal auditor, pergantian akuntan mendadak, dan keterlambatan laporan merupakan indikator awal risiko tata kelola.',
            theoryId: 'theory-3061',
          },
          {
            id: 'fca-s3-d',
            code: 'D',
            label: 'Hanya berinvestasi di konstituen LQ45/IDX30 dengan free float teraudit',
            tacticalRationale:
              'Membatasi jagat saham hanya pada 30–45 saham paling likuid dan transparan di BEI.',
            portfolioReturnPct: 11,
            stageDrawdownPct: 4,
            scores: { valuation: 82, risk: 94, behavior: 88 },
            outcome: 'acceptable',
            consequenceSummary:
              'Likuiditas eksekusi sangat terjaga dan risiko suspensi tata kelola mendekati nol.',
            debriefNote:
              'Universe LQ45/IDX30 menjamin standar free float serta kedalaman buku pesanan paling andal bagi mayoritas investor.',
            theoryId: 'theory-1531',
          },
        ],
      },
    ],
  },
];

export function computeScenarioRunSummary(
  scenario: MarketDecisionScenario,
  stageChoices: Record<string, string>
): ScenarioRunSummary {
  const initial = scenario.initialCapitalIdr;
  const userEquitySeries: number[] = [initial];
  const optimalEquitySeries: number[] = [initial];
  const benchmarkEquitySeries: number[] = [initial];

  let userEquity = initial;
  let optimalEquity = initial;
  let benchmarkEquity = initial;
  let maxDrawdownPct = 0;

  let valSum = 0;
  let riskSum = 0;
  let behSum = 0;
  let completedCount = 0;

  const stageResults: ScenarioRunSummary['stageResults'] = [];

  for (const stage of scenario.stages) {
    const optimalChoice =
      stage.choices.find((c) => c.outcome === 'optimal') ?? stage.choices[0];
    const pickedId = stageChoices[stage.id];
    const selectedChoice = stage.choices.find((c) => c.id === pickedId) ?? null;

    optimalEquity = Math.round(optimalEquity * (1 + optimalChoice.portfolioReturnPct / 100));
    benchmarkEquity = Math.round(
      benchmarkEquity * (1 + stage.benchmarkStageReturnPct / 100)
    );
    optimalEquitySeries.push(optimalEquity);
    benchmarkEquitySeries.push(benchmarkEquity);

    if (selectedChoice) {
      completedCount += 1;
      userEquity = Math.round(userEquity * (1 + selectedChoice.portfolioReturnPct / 100));
      userEquitySeries.push(userEquity);
      maxDrawdownPct = Math.max(maxDrawdownPct, selectedChoice.stageDrawdownPct);
      valSum += selectedChoice.scores.valuation;
      riskSum += selectedChoice.scores.risk;
      behSum += selectedChoice.scores.behavior;
    }

    stageResults.push({
      stage,
      selectedChoice,
      optimalChoice,
    });
  }

  const isCompleted = completedCount === scenario.stages.length;
  const denom = Math.max(1, completedCount);
  const axisScores = {
    valuation: completedCount > 0 ? Math.round(valSum / denom) : 0,
    risk: completedCount > 0 ? Math.round(riskSum / denom) : 0,
    behavior: completedCount > 0 ? Math.round(behSum / denom) : 0,
  };
  const compositeScore =
    completedCount > 0
      ? Math.round((axisScores.valuation + axisScores.risk + axisScores.behavior) / 3)
      : 0;

  return {
    userEquitySeries,
    optimalEquitySeries,
    benchmarkEquitySeries,
    stageResults,
    completedCount,
    isCompleted,
    finalEquityIdr: userEquity,
    totalReturnPct: Number((((userEquity - initial) / initial) * 100).toFixed(1)),
    optimalTotalReturnPct: Number((((optimalEquity - initial) / initial) * 100).toFixed(1)),
    benchmarkTotalReturnPct: Number(
      (((benchmarkEquity - initial) / initial) * 100).toFixed(1)
    ),
    maxDrawdownPct,
    axisScores,
    compositeScore,
  };
}

export function loadScenarioProgressMap(): ScenarioProgressMap {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(SCENARIO_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as ScenarioProgressMap;
  } catch {
    return {};
  }
}

export function saveScenarioProgressMap(map: ScenarioProgressMap): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(SCENARIO_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function recordScenarioChoiceProgress(
  scenario: MarketDecisionScenario,
  currentMap: ScenarioProgressMap,
  stageId: string,
  choiceId: string
): ScenarioProgressMap {
  const prevRecord = currentMap[scenario.id];
  const nextChoices: Record<string, string> = {
    ...(prevRecord?.stageChoices ?? {}),
    [stageId]: choiceId,
  };
  const summary = computeScenarioRunSummary(scenario, nextChoices);

  const nextRecord: ScenarioAttemptRecord = {
    scenarioId: scenario.id,
    stageChoices: nextChoices,
    completed: summary.isCompleted,
    finalEquityIdr: summary.finalEquityIdr,
    totalReturnPct: summary.totalReturnPct,
    maxDrawdownPct: summary.maxDrawdownPct,
    compositeScore: summary.compositeScore,
    axisScores: summary.axisScores,
    updatedAtIso: new Date().toISOString(),
  };

  return {
    ...currentMap,
    [scenario.id]: nextRecord,
  };
}

export function resetScenarioRunProgress(
  scenarioId: string,
  currentMap: ScenarioProgressMap
): ScenarioProgressMap {
  if (!(scenarioId in currentMap)) return currentMap;
  const next = { ...currentMap };
  delete next[scenarioId];
  return next;
}
