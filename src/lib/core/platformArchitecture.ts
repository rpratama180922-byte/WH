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

export interface UnifiedModuleSpec {
  id: UnifiedModuleId;
  code: string;
  title: string;
  shortTitle: string;
  navigationLabel: string;
  basePath: string;
  description: string;
  primaryResponsibility: string;
  offlineCapabilities: string[];
  onlineOnlyActions: string[];
  legacyRoutes: string[];
  subTabs: Array<{ id: string; label: string; description: string }>;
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
    title: 'Market Opportunity Intelligence',
    shortTitle: 'Peluang Pasar',
    navigationLabel: 'Market Opportunity',
    basePath: '/market-opportunity',
    description:
      'Pusat penemuan peluang pasar BEI: pulse IHSG, heatmap sektor, emiten Tbk, screener multi-faktor, dividen, watchlist, dan peringkat kandidat saham.',
    primaryResponsibility: 'Market discovery, sector rotation, stock screening, liquidity & dividend screening',
    offlineCapabilities: ['Baca snapshot harga, indeks, FX, direktori emiten dan fundamental tersimpan', 'Screener, watchlist, heatmap dan ranking menghitung dari data lokal'],
    onlineOnlyActions: ['Sinkronisasi harga BEI, indeks, FX dan profil perusahaan'],
    legacyRoutes: ['/markets', '/stocks', '/screener', '/sectors', '/dividends', '/watchlists'],
    subTabs: [
      { id: 'overview', label: 'Ringkasan Pasar', description: 'Ringkasan peluang pasar, rezim IHSG & radar kandidat teratas' },
      { id: 'hub', label: 'Opportunity Hub', description: 'Genealogi peluang, transmisi ekonomi, expectation gap, kompetisi & lifecycle' },
      { id: 'economic-intelligence', label: 'Economic Intel Center', description: 'Policy radar, commodity-to-earnings, expectation decomposition, bottleneck & narrative diffusion' },
      { id: 'cross-market-intelligence', label: 'Cross-Market Intel', description: 'Lead-lag lintas aset, mispricing radar, capital migration, dan market surprise' },
      { id: 'macro-transmission', label: 'Macro Transmission', description: 'Macro-to-equity transmission, cross-asset dislocation, catalyst propagation, liquidity regime' },
      { id: 'accountability-center', label: 'Accountability Center', description: 'Investment Intelligence & Accountability Center: management promise vs reality, cross-source evidence asymmetry, thesis decay & resurrection' },
      { id: 'markets', label: 'Pasar & Heatmap', description: 'IHSG, LQ45, heatmap sektoral & makro global' },
      { id: 'stocks', label: 'Direktori Tbk', description: 'Katalog lengkap emiten Bursa Efek Indonesia' },
      { id: 'screener', label: 'Screener', description: 'Penyaring fundamental, rasio kualitas & teknikal' },
      { id: 'sectors', label: 'Rotasi Sektor', description: 'Analisis rotasi & distribusi 11 sektor IDX-IC' },
      { id: 'dividends', label: 'Dividen & Aksi', description: 'Jadwal cum-date, yield neto & aksi korporasi' },
      { id: 'watchlists', label: 'Watchlist & Alert', description: 'Daftar pantauan harga target & alarm kondisi' },
    ],
  },
  {
    id: 'MOD_02_EQUITY_RESEARCH',
    code: '02',
    title: 'Equity Research & Valuation Workbench',
    shortTitle: 'Riset & Valuasi',
    navigationLabel: 'Equity Research',
    basePath: '/equity-research',
    description:
      'Satu Company Research Workspace aktif per ticker: profil bisnis, kualitas laba, moat, proyeksi 3-statement, valuasi multi-model (DCF/DDM/APV/RI/Graham), tesis, debat Bull/Bear & bukti.',
    primaryResponsibility: 'Canonical per-ticker company research workspace, financial normalization & multi-model valuation',
    offlineCapabilities: ['Baca laporan, rasio, profil perusahaan dan tesis yang tersimpan', 'Valuasi deterministik dan analisis lokal memakai data tersimpan'],
    onlineOnlyActions: ['Pembaruan data keuangan dari provider eksternal', 'Provider AI eksternal untuk narasi riset'],
    legacyRoutes: ['/research', '/valuation', '/research-workbench', '/stocks/:symbol'],
    subTabs: [
      { id: 'workspace', label: 'Company Workspace', description: 'Pusat riset aktif per ticker, moat, tesis & bukti' },
      { id: 'intelligence', label: 'Company Intelligence', description: 'DNA bisnis, kualitas laba, valuasi & tesis terpadu' },
      { id: 'corporate-intelligence', label: 'Advanced Financial Intel', description: 'Dependency, earnings propagation, distress early warning, anomaly red flags & capital allocation' },
      { id: 'financial-dna', label: 'Financial DNA & Econ Reality', description: 'Financial DNA fingerprint, economic vs accounting reality, hidden capital consumption' },
      { id: 'corporate-thesis', label: 'Corporate Intel & Thesis', description: 'Corporate relationships, signal archaeology, narrative divergence, thesis survival, cross-company contagion' },
      { id: 'valuation', label: 'Valuation Studio', description: 'DCF, Reverse DCF, DDM, APV, Residual Income, Owner Earnings & Graham' },
      { id: 'statements', label: 'Fundamental & Narasi', description: 'Laporan keuangan 3-statement, kualitas akrual & copilot' },
      { id: 'workbench', label: 'Workbench 20-Modul', description: 'Alur kerja riset institusional lengkap 20 submodul' },
    ],
  },
  {
    id: 'MOD_03_QUANT_STRATEGY',
    code: '03',
    title: 'Quantitative Strategy & Trading Lab',
    shortTitle: 'Lab Kuantitatif',
    basePath: '/quant-studio',
    description:
      'Quant Research Workspace terpadu untuk metodologi Technical, Econometrics, Stochastic, Qlib BEI, Physics Surge, Econophysics & Backtesting via Quant Execution Core.',
    primaryResponsibility: 'Scientific alpha research, backtest standardization & deployment risk gate',
    offlineCapabilities: ['Analisis kuantitatif dan backtest JS/Python dengan data lokal yang tersedia', 'Strategi, hasil eksperimen dan risk gate tersimpan lokal'],
    onlineOnlyActions: ['Sinkronisasi data pasar/makro', 'Unduh data atau model dari provider eksternal'],
    navigationLabel: 'Quant & Trading Lab',
    legacyRoutes: ['/technical', '/quant-lab', '/backtest', '/econophysics', '/derivatives-bonds'],
    subTabs: [
      { id: 'overview', label: 'Quant Command', description: 'Peta metodologi kuantitatif, Execution Core & Deployment Risk Gate' },
      { id: 'advanced-quant-lab', label: 'Advanced Quant Intel Lab', description: 'Deep learning research, TFT/TCN/GNN/RL, calibration, EVT, causal & robustness (research workspace)' },
      { id: 'technical', label: 'Teknikal', description: 'Grafik candlestick, multi-timeframe & indikator teknikal' },
      { id: 'econometrics', label: 'Ekonometrika & MC', description: 'GARCH, PCA, stasioneritas, SDE stokastik & Monte Carlo' },
      { id: 'backtesting', label: 'Backtesting Core', description: 'Engine JS/Python terpadu, Strategy Builder & Strategy Library' },
      { id: 'validation', label: 'Validasi & Optimasi', description: 'Optimization, Walk-Forward, Monte Carlo, Journal & Risk Attribution' },
      { id: 'qlib', label: 'Qlib AI BEI', description: 'Factor Mining Alpha158/360 & LightGBM Top-K BEI' },
      { id: 'physics', label: 'Physics Surge', description: 'Termodinamika pasar, criticality, entropy & Hurst' },
      { id: 'econophysics', label: 'Econophysics', description: 'Stylized facts, MF-DFA, RMT network, herding & simulasi ABM' },
      { id: 'fixed-income', label: 'Obligasi & Derivatif', description: 'YTM SBN, durasi modifikasi, konveksitas & opsi Black-Scholes' },
    ],
  },
  {
    id: 'MOD_04_SMART_MONEY',
    code: '04',
    title: 'Smart Money & Market Microstructure',
    shortTitle: 'Smart Money',
    navigationLabel: 'Smart Money & Flow',
    basePath: '/smart-money-lab',
    description:
      'Analisis partisipasi institusional & mikrostruktur BEI dengan pemisahan ketat: VERIFIED DATA, PROXY, POTENTIAL, HYPOTHESIS, dan DATA NOT AVAILABLE.',
    primaryResponsibility: 'Volume anomaly, OHLCV institutional flow proxy, broker L2 parser, order book & event study',
    offlineCapabilities: ['Analisis OHLCV lokal dan berkas broker yang sudah diimpor', 'Flow berbasis OHLCV tetap berlabel proxy, bukan data institusi terverifikasi'],
    onlineOnlyActions: ['Sinkronisasi OHLCV terbaru', 'Feed broker/order-book langsung tidak tersedia offline'],
    legacyRoutes: ['/smart-money-lab', '/smart-money-lab/:symbol'],
    subTabs: [
      { id: 'lab', label: 'Microstructure Lab', description: 'Scanner RVOL, Proxy Akumulasi, Stock 360, Broker L2 & Event Study' },
    ],
  },
  {
    id: 'MOD_05_PORTFOLIO_RISK',
    code: '05',
    title: 'Portfolio & Risk Office',
    shortTitle: 'Portofolio & Risiko',
    navigationLabel: 'Portfolio & Risk Office',
    basePath: '/portfolio-office',
    description:
      'Satu buku besar transaksi kanonik, dasbor eksekutif portofolio, analitik VaR/CVaR & stress test, simulasi multi-industri, serta Portfolio Suitability Evaluator.',
    primaryResponsibility: 'Canonical portfolio ledger, risk analytics, rebalancing, IPS mandate & suitability gate',
    offlineCapabilities: ['Ledger transaksi, holdings, mandat dan hasil analisis risiko tersimpan lokal', 'Perhitungan risiko/suitability memakai ledger lokal dan harga tersimpan'],
    onlineOnlyActions: ['Pembaruan harga pasar dari provider eksternal'],
    legacyRoutes: ['/dashboard', '/portfolio', '/holdings', '/transactions', '/risk', '/portfolio-simulation'],
    subTabs: [
      { id: 'overview', label: 'Ringkasan & Suitability', description: 'Dasbor eksekutif portofolio, KPI, alokasi & uji kecocokan kandidat saham' },
      { id: 'portfolios', label: 'Portofolio & Rekening', description: 'Manajemen portofolio, kas RDN & aturan IPS' },
      { id: 'holdings', label: 'Kepemilikan', description: 'Posisi lot, harga rata-rata & unrealized P/L' },
      { id: 'transactions', label: 'Buku Besar Transaksi', description: 'Satu ledger kanonik beli, jual, dividen & mutasi kas' },
      { id: 'risk', label: 'Analitik Risiko', description: 'VaR 95/99%, CVaR, Euler decomposition, korelasi & optimizer' },
      { id: 'simulator', label: 'Simulasi Multi-Industri', description: 'Simulasi alokasi 11 sektor & 19 industri BEI' },
    ],
  },
  {
    id: 'MOD_06_DECISION_AI',
    code: '06',
    title: 'Investment Decision & AI Command Center',
    shortTitle: 'Keputusan & AI',
    navigationLabel: 'Decision & AI Command',
    basePath: '/decision-command',
    description:
      'Pusat tata kelola keputusan investasi 12-bidang, Komite 12-Peran, Digital Twin, Knowledge Graph, Predictive Risk Surveillance, Jurnal & Laporan Institusional.',
    primaryResponsibility: 'Structured decision governance, post-mortem attribution, surveillance & read-only AI orchestration',
    offlineCapabilities: ['Decision ledger, jurnal, audit keputusan dan simulasi skenario tersimpan lokal', 'Analisis deterministik berjalan dengan data lokal yang tersedia'],
    onlineOnlyActions: ['Provider AI eksternal dan sumber riset online'],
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
      { id: 'decision-hub', label: 'Decision Ledger', description: 'Keputusan terstruktur, komite 12-peran & scorecard 7 dimensi' },
      { id: 'integration-hub', label: 'Integration Hub', description: 'Orkestrasi lintas 8 modul: causality, scenario propagation, evidence chain, contradiction & knowledge compounding' },
      { id: 'behavioral-analytics', label: 'Behavioral Analytics', description: 'Forensik regret, kalibrasi keyakinan, kontaminasi keputusan, mutasi tesis & portabilitas framework' },
      { id: 'digital-twin', label: 'Digital Twin', description: 'Simulasi skenario Base/Bull/Bear/Stress & sensitivitas Tornado' },
      { id: 'knowledge-graph', label: 'Knowledge Graph', description: 'Graf relasi emiten, sektor, pengendali, makro & risiko' },
      { id: 'research-assistant', label: 'Asisten Riset AI', description: 'Orkestrator riset otonom (read-only, tanpa auto-approve)' },
      { id: 'risk-surveillance', label: 'Risk Surveillance', description: 'Deteksi anomali & peringatan dini drawdown' },
      { id: 'learning-feedback', label: 'Learning Loop', description: 'Evaluasi hasil keputusan & umpan balik pembelajaran' },
      { id: 'journal', label: 'Jurnal Investasi', description: 'Catatan tesis & evaluasi post-mortem' },
      { id: 'reports', label: 'Pusat Laporan', description: 'Ekspor laporan PDF, Excel & CSV institusional' },
    ],
  },
  {
    id: 'MOD_07_GOVERNANCE',
    code: '07',
    title: 'Data & Model Governance Center',
    shortTitle: 'Data & Tata Kelola',
    navigationLabel: 'Data & Governance',
    basePath: '/governance-center',
    description:
      'Pusat tata kelola data, kelayakan data rekomendasi (Eligibility Gate), Model Registry, System Audit (UWSAE), System Atlas, Knowledge Center & Pengaturan.',
    primaryResponsibility: 'Data quality quarantine gate, model risk governance, system audit, knowledge hub & settings',
    offlineCapabilities: ['Registry, audit, pengaturan, dokumentasi dan backup lokal tersedia offline', 'Status kualitas menggunakan bukti tersimpan; tidak mengarang data yang belum disinkronkan'],
    onlineOnlyActions: ['Sinkronisasi data pasar', 'Provider AI eksternal dan backup cloud'],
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
      { id: 'data-intelligence', label: 'Data Governance 17', description: 'Registry, Quality Gate, PiT, Lineage, Freshness & DR' },
      { id: 'data-ops', label: 'Operasi Data', description: 'Sinkronisasi BEI, status provider & browser Python runtime' },
      { id: 'model-registry', label: 'Model Registry', description: 'Inventaris 18 model, Model Cards & status validasi' },
      { id: 'system-audit', label: 'System Audit', description: 'UWSAE audit otomatis arsitektur, keamanan, performa & WCAG' },
      { id: 'system-atlas', label: 'System Atlas', description: 'Peta 28 sub-sistem, tabel DB, API & analisis dampak' },
      { id: 'architecture', label: 'Arsitektur & Flow', description: 'Diagram Mermaid & dokumentasi alur lintas modul' },
      { id: 'knowledge', label: 'Pusat Pengetahuan', description: 'Buku ajar, Lab Akademik & Legenda Visual Provenance' },
      { id: 'settings', label: 'Pengaturan', description: 'Tema, kepadatan UI, backup Drive, keamanan & AI provider' },
    ],
  },
  {
    id: 'MOD_08_AUTONOMOUS_TRADING',
    code: '08',
    title: 'Autonomous Trading Intelligence',
    shortTitle: 'Autonomous Trading',
    navigationLabel: 'Autonomous Trading Intelligence',
    basePath: '/autonomous-trading',
    description:
      'Command center riset terintegrasi saham BEI: review deterministik, Physics Surge, forecast LSTM multi-horizon, validasi OOS, hard Risk Gate, paper approval, dan audit. Live trading tetap nonaktif.',
    primaryResponsibility: 'Standalone stock-intelligence review, OOS-qualified paper proposals, hard risk veto, human approval and reconciled paper ledger',
    offlineCapabilities: ['Review kuantitatif memakai OHLCV lokal jika Python dan data memadai tersedia', 'Screening, backtest dan ledger paper memakai data tersimpan; persetujuan tetap manual', 'Order live tetap nonaktif; hanya paper approval manual'],
    onlineOnlyActions: ['Pembaruan data pasar dan provider AI opsional', 'Live broker execution tidak tersedia dan tetap dinonaktifkan'],
    legacyRoutes: ['/algo-trading', '/algo-trading/:tab', '/quant-studio/algo', '/quant-studio/algo/:tab'],
    subTabs: [
      { id: 'intelligence-command', label: 'Intelligence Command', description: 'Review manual satu saham yang menggabungkan sinyal, Physics Surge, forecast LSTM dan Risk Gate; bukti yang belum tersedia tetap ditandai' },
      { id: 'market-screening', label: 'Market & Screening', description: 'Screening BEI dan siklus paper yang hanya mengantrekan proposal lolos validasi' },
      { id: 'signal-detail', label: 'Analisis & Sinyal', description: 'Analisis sinyal saham deterministik dengan hasil Risk Gate' },
      { id: 'strategy-backtest', label: 'Strategy & Backtest', description: 'Backtest saham dengan pemisahan in-sample, out-of-sample dan embargo' },
      { id: 'risk-governance', label: 'Risk & Governance', description: 'Mandat, hard veto risiko, kill switch dan batas eksekusi' },
      { id: 'paper-approval', label: 'Paper & Approval', description: 'Proposal simulasi yang memerlukan persetujuan eksplisit manusia' },
      { id: 'ai-analyst', label: 'AI Quant Analyst', description: 'Riset berbantuan provider opsional; bukan otorisasi trading' },
      { id: 'architecture-kpi', label: 'Arsitektur & KPI', description: 'Konfigurasi, status implementasi dan batasan sistem' },
      { id: 'audit-log', label: 'Audit Log', description: 'Riwayat aktivitas dan rekonsiliasi paper' },
    ],
  },
];

export const UNIFIED_MODULE_NAV_ITEMS = UNIFIED_MODULES.map((module) => ({
  moduleId: module.id,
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
