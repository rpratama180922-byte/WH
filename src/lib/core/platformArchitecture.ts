/**
 * WealthRio Platform Architecture Registry
 * Defines the 8 Unified Investment Intelligence Modules, 12 Shared Core Services,
 * and backward-compatible route consolidation mappings.
 */

export type UnifiedModuleId =
  | 'MOD_01_MARKET_OPPORTUNITY'
  | 'MOD_02_EQUITY_RESEARCH'
  | 'MOD_03_QUANT_STRATEGY'
  | 'MOD_04_SMART_MONEY'
  | 'MOD_05_PORTFOLIO_RISK'
  | 'MOD_06_DECISION_AI'
  | 'MOD_07_GOVERNANCE'
  | 'MOD_08_AUTONOMOUS_TRADING';

export type ModuleNavigationTier = 'ESSENTIAL' | 'PRO';

export interface UnifiedModuleSpec {
  id: UnifiedModuleId;
  code: string;
  tier: ModuleNavigationTier;
  title: string;
  shortTitle: string;
  navigationLabel: string;
  basePath: string;
  description: string;
  primaryResponsibility: string;
  offlineCapabilities: string[];
  onlineOnlyActions: string[];
  legacyRoutes: string[];
  subTabs: Array<{ id: string; label: string; description: string; tier: ModuleNavigationTier }>;
}

export interface SharedCoreServiceSpec {
  id: string;
  name: string;
  responsibility: string;
  canonicalFiles: string[];
  consumers: UnifiedModuleId[];
}

export const UNIFIED_MODULES: UnifiedModuleSpec[] = [
  {
    id: 'MOD_01_MARKET_OPPORTUNITY',
    code: '01',
    tier: 'ESSENTIAL',
    title: 'Intelijen Peluang Pasar',
    shortTitle: 'Peluang Pasar',
    navigationLabel: 'Peluang Pasar',
    basePath: '/market-opportunity',
    description:
      'Pusat penemuan peluang pasar BEI: denyut IHSG, peta panas sektor, emiten Tbk, screener multi-faktor, dividen, watchlist, dan peringkat kandidat saham.',
    primaryResponsibility: 'Penemuan peluang pasar, rotasi sektor, screening saham, likuiditas & skrining dividen',
    offlineCapabilities: ['Baca snapshot harga, indeks, kurs, direktori emiten dan fundamental tersimpan', 'Screener, watchlist, peta panas dan peringkat menghitung dari data lokal'],
    onlineOnlyActions: ['Sinkronisasi harga BEI, indeks, kurs dan profil perusahaan'],
    legacyRoutes: ['/markets', '/stocks', '/screener', '/sectors', '/dividends', '/watchlists'],
    subTabs: [
      { id: 'overview', label: 'Ringkasan Pasar', description: 'Ringkasan peluang pasar, rezim IHSG & radar kandidat teratas', tier: 'ESSENTIAL' },
      { id: 'markets', label: 'Pasar & Peta Panas', description: 'IHSG, LQ45, peta panas sektoral & makro global', tier: 'ESSENTIAL' },
      { id: 'stocks', label: 'Direktori Tbk', description: 'Katalog lengkap emiten Bursa Efek Indonesia', tier: 'ESSENTIAL' },
      { id: 'screener', label: 'Screener Saham', description: 'Penyaring fundamental, rasio kualitas & teknikal', tier: 'ESSENTIAL' },
      { id: 'dividends', label: 'Dividen & Aksi', description: 'Jadwal cum-date, yield neto & aksi korporasi', tier: 'ESSENTIAL' },
      { id: 'watchlists', label: 'Watchlist & Alert', description: 'Daftar pantauan harga target & alarm kondisi', tier: 'ESSENTIAL' },
      { id: 'sectors', label: 'Rotasi Sektor', description: 'Analisis rotasi & distribusi 11 sektor IDX-IC', tier: 'PRO' },
      { id: 'hub', label: 'Hub Peluang Pasar', description: 'Genealogi peluang, transmisi ekonomi, celah ekspektasi, kompetisi & siklus hidup', tier: 'PRO' },
      { id: 'economic-intelligence', label: 'Pusat Intelijen Ekonomi', description: 'Radar kebijakan, komoditas-ke-laba, dekomposisi ekspektasi, bottleneck & difusi narasi', tier: 'PRO' },
      { id: 'cross-market-intelligence', label: 'Intelijen Lintas Pasar', description: 'Lead-lag lintas aset, radar mispricing, migrasi modal, dan kejutan pasar', tier: 'PRO' },
      { id: 'macro-transmission', label: 'Transmisi Makro', description: 'Transmisi makro ke ekuitas, dislokasi lintas aset, propagasi katalis, rezim likuiditas', tier: 'PRO' },
      { id: 'accountability-center', label: 'Pusat Akuntabilitas', description: 'Akuntabilitas intelijen investasi: janji manajemen vs realitas, asimetri bukti & keluruhan tesis', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_02_EQUITY_RESEARCH',
    code: '02',
    tier: 'ESSENTIAL',
    title: 'Riset Ekuitas & Meja Valuasi',
    shortTitle: 'Riset & Valuasi',
    navigationLabel: 'Riset & Valuasi',
    basePath: '/equity-research',
    description:
      'Satu ruang riset aktif per ticker: profil bisnis, kualitas laba, moat, proyeksi 3-statement, valuasi multi-model (DCF/DDM/APV/RI/Graham), tesis, debat Bull/Bear & bukti.',
    primaryResponsibility: 'Ruang kerja riset perusahaan kanonik per ticker, normalisasi finansial & valuasi multi-model',
    offlineCapabilities: ['Baca laporan, rasio, profil perusahaan dan tesis yang tersimpan', 'Valuasi deterministik dan analisis lokal memakai data tersimpan'],
    onlineOnlyActions: ['Pembaruan data keuangan dari penyedia eksternal', 'Penyedia AI eksternal untuk narasi riset'],
    legacyRoutes: ['/research', '/valuation', '/research-workbench', '/stocks/:symbol'],
    subTabs: [
      { id: 'workspace', label: 'Ruang Riset Emiten', description: 'Pusat riset aktif per ticker, moat, tesis & bukti', tier: 'ESSENTIAL' },
      { id: 'valuation', label: 'Studio Valuasi', description: 'DCF, Reverse DCF, DDM, APV, Residual Income, Owner Earnings & Graham', tier: 'ESSENTIAL' },
      { id: 'statements', label: 'Fundamental & Narasi', description: 'Laporan keuangan 3-statement, kualitas akrual & asisten analisis', tier: 'ESSENTIAL' },
      { id: 'intelligence', label: 'Intelijen Perusahaan', description: 'DNA bisnis, kualitas laba, valuasi & tesis terpadu', tier: 'ESSENTIAL' },
      { id: 'corporate-intelligence', label: 'Intelijen Finansial Lanjutan', description: 'Ketergantungan, propagasi laba, peringatan dini distres, red flag anomali & alokasi modal', tier: 'PRO' },
      { id: 'financial-dna', label: 'DNA Finansial & Realitas Ekonomi', description: 'Sidik jari DNA finansial, realitas ekonomi vs akuntansi, konsumsi modal tersembunyi', tier: 'PRO' },
      { id: 'corporate-thesis', label: 'Relasi Korporasi & Tesis', description: 'Relasi korporasi, arkeologi sinyal, divergensi narasi, daya tahan tesis & penularan lintas emiten', tier: 'PRO' },
      { id: 'workbench', label: 'Meja Kerja 20-Modul', description: 'Alur kerja riset institusional lengkap 20 submodul', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_03_QUANT_STRATEGY',
    code: '03',
    tier: 'ESSENTIAL',
    title: 'Strategi Kuantitatif & Lab Trading',
    shortTitle: 'Lab Kuantitatif',
    basePath: '/quant-studio',
    description:
      'Ruang kerja riset kuantitatif terpadu untuk Teknikal, Ekonometrika, Stokastik, Qlib BEI, Fisika Pasar, Ekonofisika & Backtesting melalui Inti Eksekusi Kuantitatif.',
    primaryResponsibility: 'Riset alfa ilmiah, standardisasi backtest & gerbang risiko deployment',
    offlineCapabilities: ['Analisis kuantitatif dan backtest JS/Python dengan data lokal yang tersedia', 'Strategi, hasil eksperimen dan gerbang risiko tersimpan lokal'],
    onlineOnlyActions: ['Sinkronisasi data pasar/makro', 'Unduh data atau model dari penyedia eksternal'],
    navigationLabel: 'Lab Kuantitatif',
    legacyRoutes: ['/technical', '/quant-lab', '/backtest', '/econophysics', '/derivatives-bonds'],
    subTabs: [
      { id: 'technical', label: 'Teknikal', description: 'Grafik candlestick, multi-timeframe & indikator teknikal', tier: 'ESSENTIAL' },
      { id: 'backtesting', label: 'Inti Backtesting', description: 'Mesin JS/Python terpadu, Pembuat Strategi & Pustaka Strategi', tier: 'ESSENTIAL' },
      { id: 'overview', label: 'Komando Kuantitatif', description: 'Peta metodologi kuantitatif, Inti Eksekusi & Gerbang Risiko Deployment', tier: 'ESSENTIAL' },
      { id: 'validation', label: 'Validasi & Optimasi', description: 'Optimasi, Walk-Forward, Monte Carlo, Jurnal Transaksi & Atribusi Risiko', tier: 'PRO' },
      { id: 'econometrics', label: 'Ekonometrika & Monte Carlo', description: 'GARCH, PCA, stasioneritas, SDE stokastik & Monte Carlo', tier: 'PRO' },
      { id: 'advanced-quant-lab', label: 'Lab Intelijen Kuantitatif', description: 'Riset deep learning, TFT/TCN/GNN/RL, kalibrasi, EVT, kausal & ketahanan strategi', tier: 'PRO' },
      { id: 'qlib', label: 'Qlib AI BEI', description: 'Penambangan Faktor Alpha158/360 & LightGBM Top-K BEI', tier: 'PRO' },
      { id: 'physics', label: 'Fisika Pasar (Physics Surge)', description: 'Termodinamika pasar, kekritisan, entropi & Hurst', tier: 'PRO' },
      { id: 'econophysics', label: 'Ekonofisika', description: 'Fakta bergaya pasar, MF-DFA, jaringan RMT, herding & simulasi ABM', tier: 'PRO' },
      { id: 'fixed-income', label: 'Obligasi & Derivatif', description: 'YTM SBN, durasi modifikasi, konveksitas & opsi Black-Scholes', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_04_SMART_MONEY',
    code: '04',
    tier: 'PRO',
    title: 'Aliran Dana Institusional & Mikrostruktur',
    shortTitle: 'Smart Money',
    navigationLabel: 'Smart Money & Aliran Dana',
    basePath: '/smart-money-lab',
    description:
      'Analisis partisipasi institusional & mikrostruktur BEI dengan pemisahan ketat: VERIFIED DATA, PROXY, POTENTIAL, HYPOTHESIS, dan DATA NOT AVAILABLE.',
    primaryResponsibility: 'Anomali volume, proksi aliran institusional OHLCV, parser broker L2, order book & studi peristiwa',
    offlineCapabilities: ['Analisis OHLCV lokal dan berkas broker yang sudah diimpor', 'Aliran berbasis OHLCV tetap berlabel proksi, bukan data institusi terverifikasi'],
    onlineOnlyActions: ['Sinkronisasi OHLCV terbaru', 'Feed broker/order-book langsung tidak tersedia offline'],
    legacyRoutes: ['/smart-money-lab', '/smart-money-lab/:symbol'],
    subTabs: [
      { id: 'lab', label: 'Lab Mikrostruktur', description: 'Pemindai RVOL, Proksi Akumulasi, Saham 360, Broker L2 & Studi Peristiwa', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_05_PORTFOLIO_RISK',
    code: '05',
    tier: 'ESSENTIAL',
    title: 'Kantor Portofolio & Risiko',
    shortTitle: 'Portofolio & Risiko',
    navigationLabel: 'Portofolio & Risiko',
    basePath: '/portfolio-office',
    description:
      'Satu buku besar transaksi kanonik, dasbor eksekutif portofolio, analitik VaR/CVaR & uji tekanan, simulasi multi-industri, serta Evaluator Kecocokan Portofolio.',
    primaryResponsibility: 'Buku besar portofolio kanonik, analitik risiko, rebalancing, mandat IPS & gerbang kecocokan',
    offlineCapabilities: ['Buku besar transaksi, kepemilikan, mandat dan hasil analisis risiko tersimpan lokal', 'Perhitungan risiko/kecocokan memakai buku besar lokal dan harga tersimpan'],
    onlineOnlyActions: ['Pembaruan harga pasar dari penyedia eksternal'],
    legacyRoutes: ['/dashboard', '/portfolio', '/holdings', '/transactions', '/risk', '/portfolio-simulation'],
    subTabs: [
      { id: 'overview', label: 'Ringkasan & Kecocokan', description: 'Dasbor eksekutif portofolio, KPI, alokasi & uji kecocokan kandidat saham', tier: 'ESSENTIAL' },
      { id: 'portfolios', label: 'Portofolio & Rekening', description: 'Manajemen portofolio, kas RDN & aturan IPS', tier: 'ESSENTIAL' },
      { id: 'holdings', label: 'Kepemilikan', description: 'Posisi lot, harga rata-rata & laba/rugi belum terealisasi', tier: 'ESSENTIAL' },
      { id: 'transactions', label: 'Buku Besar Transaksi', description: 'Satu ledger kanonik beli, jual, dividen & mutasi kas', tier: 'ESSENTIAL' },
      { id: 'risk', label: 'Analitik Risiko', description: 'VaR 95/99%, CVaR, dekomposisi Euler, korelasi & pengoptimal', tier: 'ESSENTIAL' },
      { id: 'simulator', label: 'Simulasi Multi-Industri', description: 'Simulasi alokasi 11 sektor & 19 industri BEI', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_06_DECISION_AI',
    code: '06',
    tier: 'ESSENTIAL',
    title: 'Pusat Komando Keputusan & AI',
    shortTitle: 'Keputusan & AI',
    navigationLabel: 'Keputusan & AI',
    basePath: '/decision-command',
    description:
      'Pusat tata kelola keputusan investasi 12-bidang, Komite 12-Peran, Kembaran Digital, Grafik Pengetahuan, Pengawasan Risiko Prediktif, Jurnal & Laporan Institusional.',
    primaryResponsibility: 'Tata kelola keputusan terstruktur, atribusi pasca-keputusan, pengawasan & orkestrasi AI baca-saja',
    offlineCapabilities: ['Buku besar keputusan, jurnal, audit keputusan dan simulasi skenario tersimpan lokal', 'Analisis deterministik berjalan dengan data lokal yang tersedia'],
    onlineOnlyActions: ['Penyedia AI eksternal dan sumber riset online'],
    legacyRoutes: [
      '/decision-hub',
      '/digital-twin',
      '/knowledge-graph',
      '/research-assistant',
      '/risk-surveillance',
      '/learning-feedback',
      '/journal',
      '/reports',
    ],
    subTabs: [
      { id: 'decision-hub', label: 'Buku Besar Keputusan', description: 'Keputusan terstruktur, komite 12-peran & kartu skor 7 dimensi', tier: 'ESSENTIAL' },
      { id: 'journal', label: 'Jurnal Investasi', description: 'Catatan tesis & evaluasi pasca-keputusan', tier: 'ESSENTIAL' },
      { id: 'reports', label: 'Pusat Laporan', description: 'Ekspor laporan PDF, Excel & CSV institusional', tier: 'ESSENTIAL' },
      { id: 'research-assistant', label: 'Asisten Riset AI', description: 'Orkestrator riset otonom (hanya-baca, tanpa persetujuan otomatis)', tier: 'PRO' },
      { id: 'risk-surveillance', label: 'Pengawasan Risiko', description: 'Deteksi anomali & peringatan dini drawdown', tier: 'PRO' },
      { id: 'digital-twin', label: 'Kembaran Digital', description: 'Simulasi skenario Base/Bull/Bear/Stress & sensitivitas Tornado', tier: 'PRO' },
      { id: 'integration-hub', label: 'Hub Integrasi', description: 'Orkestrasi lintas 8 modul: kausalitas, propagasi skenario, rantai bukti & kontradiksi', tier: 'PRO' },
      { id: 'behavioral-analytics', label: 'Analitik Perilaku', description: 'Forensik regret, kalibrasi keyakinan, kontaminasi keputusan, mutasi tesis & portabilitas', tier: 'PRO' },
      { id: 'knowledge-graph', label: 'Grafik Pengetahuan', description: 'Graf relasi emiten, sektor, pengendali, makro & risiko', tier: 'PRO' },
      { id: 'learning-feedback', label: 'Siklus Pembelajaran', description: 'Evaluasi hasil keputusan & umpan balik pembelajaran', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_07_GOVERNANCE',
    code: '07',
    tier: 'ESSENTIAL',
    title: 'Pusat Tata Kelola Data & Model',
    shortTitle: 'Tata Kelola & Sistem',
    navigationLabel: 'Tata Kelola Data & Model',
    basePath: '/governance-center',
    description:
      'Pusat tata kelola data, kelayakan data rekomendasi (Gerbang Kelayakan), Registri Model, Audit Sistem (UWSAE), Atlas Sistem, Pusat Pengetahuan & Pengaturan.',
    primaryResponsibility: 'Gerbang karantina kualitas data, tata kelola risiko model, audit sistem, pusat pengetahuan & pengaturan',
    offlineCapabilities: ['Registri, audit, pengaturan, dokumentasi dan cadangan lokal tersedia offline', 'Status kualitas memakai bukti tersimpan; tidak mengarang data yang belum disinkronkan'],
    onlineOnlyActions: ['Sinkronisasi data pasar', 'Penyedia AI eksternal dan cadangan cloud'],
    legacyRoutes: [
      '/data-intelligence',
      '/data-center',
      '/model-registry',
      '/system-audit',
      '/system-atlas',
      '/architecture-workflows',
      '/learning',
      '/academy',
      '/visual-legend',
      '/settings',
    ],
    subTabs: [
      { id: 'data-ops', label: 'Operasi Data', description: 'Sinkronisasi BEI, status penyedia & runtime Python browser', tier: 'ESSENTIAL' },
      { id: 'knowledge', label: 'Pusat Pengetahuan', description: 'Buku ajar, Lab Akademik & Legenda Visual Provenance', tier: 'ESSENTIAL' },
      { id: 'settings', label: 'Pengaturan', description: 'Tema, kepadatan UI, cadangan Drive, keamanan & penyedia AI', tier: 'ESSENTIAL' },
      { id: 'data-intelligence', label: 'Tata Kelola Data 17', description: 'Registri, Gerbang Kualitas, PiT, Silsilah Data, Kesegaran & Pemulihan', tier: 'PRO' },
      { id: 'model-registry', label: 'Registri Model', description: 'Inventaris 18 model, Kartu Model & status validasi', tier: 'PRO' },
      { id: 'system-audit', label: 'Audit Sistem', description: 'Audit otomatis UWSAE untuk arsitektur, keamanan, performa & aksesibilitas', tier: 'PRO' },
      { id: 'system-atlas', label: 'Atlas Sistem', description: 'Peta 28 sub-sistem, tabel basis data, API & analisis dampak', tier: 'PRO' },
      { id: 'architecture', label: 'Arsitektur & Alur Kerja', description: 'Diagram Mermaid & dokumentasi alur lintas modul', tier: 'PRO' },
    ],
  },
  {
    id: 'MOD_08_AUTONOMOUS_TRADING',
    code: '08',
    tier: 'PRO',
    title: 'Intelijen Trading Otonom',
    shortTitle: 'Trading Otonom',
    navigationLabel: 'Trading Otonom',
    basePath: '/autonomous-trading',
    description:
      'Pusat komando riset terintegrasi saham BEI: tinjauan deterministik, Physics Surge, proyeksi LSTM multi-horizon, validasi OOS, Gerbang Risiko keras, persetujuan paper, dan audit. Trading live tetap nonaktif.',
    primaryResponsibility: 'Tinjauan intelijen saham mandiri, proposal paper lolos OOS, veto risiko keras, persetujuan manusia & buku besar paper',
    offlineCapabilities: ['Tinjauan kuantitatif memakai OHLCV lokal jika Python dan data memadai tersedia', 'Screening, backtest dan buku besar paper memakai data tersimpan; persetujuan tetap manual', 'Order live tetap nonaktif; hanya persetujuan paper manual'],
    onlineOnlyActions: ['Pembaruan data pasar dan penyedia AI opsional', 'Eksekusi broker live tidak tersedia dan tetap dinonaktifkan'],
    legacyRoutes: ['/algo-trading', '/algo-trading/:tab', '/quant-studio/algo', '/quant-studio/algo/:tab'],
    subTabs: [
      { id: 'intelligence-command', label: 'Komando Intelijen', description: 'Tinjauan manual satu saham yang menggabungkan sinyal, Physics Surge, proyeksi LSTM dan Gerbang Risiko; bukti yang belum tersedia tetap ditandai', tier: 'PRO' },
      { id: 'market-screening', label: 'Pasar & Screening', description: 'Screening BEI dan siklus paper yang hanya mengantrekan proposal lolos validasi', tier: 'PRO' },
      { id: 'signal-detail', label: 'Analisis & Sinyal', description: 'Analisis sinyal saham deterministik dengan hasil Gerbang Risiko', tier: 'PRO' },
      { id: 'strategy-backtest', label: 'Strategi & Backtest', description: 'Backtest saham dengan pemisahan in-sample, out-of-sample dan embargo', tier: 'PRO' },
      { id: 'risk-governance', label: 'Risiko & Tata Kelola', description: 'Mandat, veto risiko keras, kill switch dan batas eksekusi', tier: 'PRO' },
      { id: 'paper-approval', label: 'Paper & Persetujuan', description: 'Proposal simulasi yang memerlukan persetujuan eksplisit manusia', tier: 'PRO' },
      { id: 'ai-analyst', label: 'Analis Kuantitatif AI', description: 'Riset berbantuan penyedia AI opsional; bukan otorisasi trading', tier: 'PRO' },
      { id: 'architecture-kpi', label: 'Arsitektur & KPI', description: 'Konfigurasi, status implementasi dan batasan sistem', tier: 'PRO' },
      { id: 'audit-log', label: 'Log Audit', description: 'Riwayat aktivitas dan rekonsiliasi transaksi paper', tier: 'PRO' },
    ],
  },
];

export const UNIFIED_MODULE_NAV_ITEMS = UNIFIED_MODULES.map((module) => ({
  moduleId: module.id,
  tier: module.tier,
  to: module.basePath,
  label: `${module.code} · ${module.navigationLabel}`,
}));

export const SHARED_CORE_SERVICES: SharedCoreServiceSpec[] = [
  {
    id: 'CORE_01_MARKET_DATA',
    name: 'Unified Market Data Service',
    responsibility: 'Ingesti harga harian/intraday BEI, indeks acuan (^JKSE/LQ45), FX & kalender ekonomi.',
    canonicalFiles: ['src/services/marketData/syncService.ts', 'src/server/routes/market.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_03_QUANT_STRATEGY', 'MOD_04_SMART_MONEY', 'MOD_05_PORTFOLIO_RISK', 'MOD_07_GOVERNANCE', 'MOD_08_AUTONOMOUS_TRADING'],
  },
  {
    id: 'CORE_02_FINANCIAL_REPO',
    name: 'Financial Data Repository',
    responsibility: 'Penyimpanan terstandar laporan keuangan 3-statement, rasio & Point-in-Time publication date.',
    canonicalFiles: ['src/server/services/dataGovernance/governedDataService.ts', 'src/db/schema.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE'],
  },
  {
    id: 'CORE_03_INSTRUMENT_REGISTRY',
    name: 'Unified Stock Identity & Instrument Registry',
    responsibility: 'Identitas emiten kanonik (symbol, yahooSymbol, sektor IDX-IC, syariah, corporate actions).',
    canonicalFiles: ['src/services/marketData/idxUniverse.ts', 'src/db/schema.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_03_QUANT_STRATEGY', 'MOD_04_SMART_MONEY', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE', 'MOD_08_AUTONOMOUS_TRADING'],
  },
  {
    id: 'CORE_04_RECOMMENDATION_INTELLIGENCE',
    name: 'Recommendation Intelligence & Suitability Service',
    responsibility: 'Peringkat peluang saham per perspektif modul (Opportunity, Research, Quant, Smart Money, Portfolio Fit, Decision) + gerbang kelayakan data.',
    canonicalFiles: ['src/lib/core/recommendationIntelligence.ts', 'src/server/routes/unifiedCore.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_03_QUANT_STRATEGY', 'MOD_04_SMART_MONEY', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI'],
  },
  {
    id: 'CORE_05_EVIDENCE_PROVENANCE',
    name: 'Evidence & Provenance Service',
    responsibility: 'Pelacakan sumber bukti, status VERIFIED DATA / PROXY / POTENTIAL / HYPOTHESIS / DATA NOT AVAILABLE.',
    canonicalFiles: ['src/lib/sharedContracts.ts', 'src/lib/designTokens.ts', 'src/server/services/researchWorkbench/workbenchService.ts'],
    consumers: ['MOD_02_EQUITY_RESEARCH', 'MOD_04_SMART_MONEY', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE'],
  },
  {
    id: 'CORE_06_FINANCIAL_CALC',
    name: 'Financial Calculation Service',
    responsibility: 'Perhitungan deterministik XIRR, FIFO/AVG cost ledger, DCF, DDM, APV, Owner Earnings, Graham, DuPont & Beneish.',
    canonicalFiles: ['src/lib/finance.ts', 'src/lib/quantModels.ts', 'src/lib/phase1Intelligence.ts', 'src/lib/quantExpansion.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI'],
  },
  {
    id: 'CORE_07_QUANT_EXECUTION',
    name: 'Quant Execution Core',
    responsibility: 'Kontrak asumsi eksekusi BEI standar (lot 100, fee 0.15%/0.25%, slippage, T+2, corporate action), adapter lintas engine & gerbang validasi strategi.',
    canonicalFiles: ['src/lib/core/quantExecutionCore.ts', 'src/lib/phase2Quantitative.ts'],
    consumers: ['MOD_03_QUANT_STRATEGY', 'MOD_05_PORTFOLIO_RISK', 'MOD_07_GOVERNANCE'],
  },
  {
    id: 'CORE_08_RISK_VALIDATION',
    name: 'Risk & Validation Service',
    responsibility: 'VaR/CVaR, Euler decomposition, stress test, IPS check, kelayakan data & Strategy Deployment Risk Gate.',
    canonicalFiles: ['src/lib/phase2Quantitative.ts', 'src/lib/core/recommendationIntelligence.ts', 'src/lib/core/quantExecutionCore.ts'],
    consumers: ['MOD_03_QUANT_STRATEGY', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE'],
  },
  {
    id: 'CORE_09_AI_ORCHESTRATION',
    name: 'AI Orchestration Service (Strict Advisory Guardrail)',
    responsibility: 'Orkestrator narasi & sintesis riset multi-provider; dilarang mengubah asumsi model, mengeksekusi order, atau menyetujui keputusan otomatis.',
    canonicalFiles: ['src/server/services/aiProviderService.ts', 'src/server/services/geminiModel.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_03_QUANT_STRATEGY', 'MOD_04_SMART_MONEY', 'MOD_06_DECISION_AI', 'MOD_08_AUTONOMOUS_TRADING'],
  },
  {
    id: 'CORE_10_EVENTS_NOTIFICATIONS',
    name: 'Notification & Domain Event Service',
    responsibility: 'Domain Event Bus in-memory/audit & WebSocket alert portofolio serta smart alert.',
    canonicalFiles: ['src/server/services/domainEventBus.ts', 'src/server/services/portfolioAlertEngine.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE'],
  },
  {
    id: 'CORE_11_WORKSPACE_IDENTITY',
    name: 'Workspace & Identity Service',
    responsibility: 'Isolasi multi-workspace user, autentikasi Firebase/PIN lock & preferensi terminal.',
    canonicalFiles: ['src/middleware/auth.ts', 'src/context/SecurityContext.tsx', 'src/lib/workspaceUsers.ts'],
    consumers: ['MOD_01_MARKET_OPPORTUNITY', 'MOD_02_EQUITY_RESEARCH', 'MOD_03_QUANT_STRATEGY', 'MOD_04_SMART_MONEY', 'MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE', 'MOD_08_AUTONOMOUS_TRADING'],
  },
  {
    id: 'CORE_12_AUDIT_REPORTING',
    name: 'Audit & Reporting Service',
    responsibility: 'UWSAE system audit, full app backup/restore, export CSV/XLSX/PDF institusional & System Atlas.',
    canonicalFiles: ['src/server/routes/audit.ts', 'src/server/services/fullAppBackupService.ts', 'src/lib/exporters.ts'],
    consumers: ['MOD_05_PORTFOLIO_RISK', 'MOD_06_DECISION_AI', 'MOD_07_GOVERNANCE'],
  },
];

export function resolveUnifiedModuleFromPath(pathname: string): UnifiedModuleSpec {
  const clean = pathname.split('?')[0].toLowerCase();
  if (
    clean.startsWith('/market-opportunity') ||
    clean.startsWith('/markets') ||
    (clean.startsWith('/stocks') && !clean.match(/^\/stocks\/[a-z0-9]+/)) ||
    clean.startsWith('/screener') ||
    clean.startsWith('/sectors') ||
    clean.startsWith('/dividends') ||
    clean.startsWith('/watchlists')
  ) {
    return UNIFIED_MODULES[0];
  }
  if (
    clean.startsWith('/equity-research') ||
    clean.startsWith('/research-workbench') ||
    (clean.startsWith('/research') && !clean.startsWith('/research-assistant')) ||
    clean.startsWith('/valuation') ||
    /^\/stocks\/[a-z0-9]+/i.test(clean)
  ) {
    return UNIFIED_MODULES[1];
  }
  if (
    clean.startsWith('/autonomous-trading') ||
    clean.startsWith('/algo-trading') ||
    clean.startsWith('/quant-studio/algo')
  ) {
    return UNIFIED_MODULES[7];
  }
  if (
    clean.startsWith('/quant-studio') ||
    clean.startsWith('/quant-lab') ||
    clean.startsWith('/technical') ||
    clean.startsWith('/backtest') ||
    clean.startsWith('/econophysics') ||
    clean.startsWith('/derivatives-bonds')
  ) {
    return UNIFIED_MODULES[2];
  }
  if (clean.startsWith('/smart-money-lab')) {
    return UNIFIED_MODULES[3];
  }
  if (
    clean.startsWith('/portfolio-office') ||
    clean.startsWith('/dashboard') ||
    clean.startsWith('/portfolio') ||
    clean.startsWith('/holdings') ||
    clean.startsWith('/transactions') ||
    (clean.startsWith('/risk') && !clean.startsWith('/risk-surveillance'))
  ) {
    return UNIFIED_MODULES[4];
  }
  if (
    clean.startsWith('/decision-command') ||
    clean.startsWith('/decision-hub') ||
    clean.startsWith('/digital-twin') ||
    clean.startsWith('/knowledge-graph') ||
    clean.startsWith('/research-assistant') ||
    clean.startsWith('/risk-surveillance') ||
    clean.startsWith('/learning-feedback') ||
    clean.startsWith('/journal') ||
    clean.startsWith('/reports')
  ) {
    return UNIFIED_MODULES[5];
  }
  return UNIFIED_MODULES[6];
}
