import type {
  MarketOverview,
  PortfolioRecord,
  StockSummary,
  ThesisRecord,
  WatchlistRecord,
  NoteRecord,
  UserSettingsData,
} from '../context/TerminalContext.tsx';
import type { StrategicInsightPayload } from '../context/ModuleInsightContext.tsx';
import { formatCompactIDR, formatPct } from '../lib/finance.ts';

export interface ModuleInsightLiveContext {
  pathname: string;
  stocks: StockSummary[];
  overview: MarketOverview | null;
  activePortfolio: PortfolioRecord | null;
  portfolios: PortfolioRecord[];
  watchlists: WatchlistRecord[];
  alertsCount: number;
  theses: ThesisRecord[];
  notes: NoteRecord[];
  settings: UserSettingsData;
}

export interface ModuleBriefDefinition {
  id: string;
  title: string;
  fungsiSingkat: string;
  cocokUntuk: string;
  langkahCepat: [string, string, string];
  buildStrategicInsight: (ctx: ModuleInsightLiveContext) => StrategicInsightPayload;
}

const universeStatsCache = new WeakMap<
  StockSummary[],
  { overviewRef: MarketOverview | null; result: ReturnType<typeof computeUniverseStatsUncached> }
>();

function computeUniverseStats(stocks: StockSummary[], overview: MarketOverview | null) {
  const cached = universeStatsCache.get(stocks);
  if (cached && cached.overviewRef === overview) {
    return cached.result;
  }
  const result = computeUniverseStatsUncached(stocks, overview);
  universeStatsCache.set(stocks, { overviewRef: overview, result });
  return result;
}

function computeUniverseStatsUncached(stocks: StockSummary[], overview: MarketOverview | null) {
  const total = stocks.length;
  const sectors = new Map<string, { sumChg: number; sumRoe: number; countRoe: number; count: number; totalCap: number }>();
  let gainers = 0;
  let losers = 0;
  let syariah = 0;
  let valueQuality: StockSummary[] = [];
  let highYield: StockSummary[] = [];

  for (const s of stocks) {
    if (s.changePct > 0) gainers++;
    else if (s.changePct < 0) losers++;
    if (s.isSyariah) syariah++;

    const per = s.ratios?.per;
    const roe = s.ratios?.roePct;
    const yld = s.ratios?.dividendYieldPct;
    if (per !== null && per !== undefined && per > 0 && per <= 13 && roe !== null && roe !== undefined && roe >= 13) {
      valueQuality.push(s);
    }
    if (yld !== null && yld !== undefined && yld >= 5) {
      highYield.push(s);
    }

    const sec = s.sectorName || 'Lainnya';
    const cur = sectors.get(sec) ?? { sumChg: 0, sumRoe: 0, countRoe: 0, count: 0, totalCap: 0 };
    cur.sumChg += s.changePct;
    cur.count += 1;
    cur.totalCap += s.marketCap ?? 0;
    if (roe !== null && roe !== undefined && Number.isFinite(roe)) {
      cur.sumRoe += roe;
      cur.countRoe += 1;
    }
    sectors.set(sec, cur);
  }

  valueQuality = valueQuality.sort((a, b) => (b.ratios?.roePct ?? 0) - (a.ratios?.roePct ?? 0));
  highYield = highYield.sort((a, b) => (b.ratios?.dividendYieldPct ?? 0) - (a.ratios?.dividendYieldPct ?? 0));

  const sectorList = [...sectors.entries()].map(([name, v]) => ({
    name,
    avgChg: v.count > 0 ? v.sumChg / v.count : 0,
    avgRoe: v.countRoe > 0 ? v.sumRoe / v.countRoe : 0,
    count: v.count,
    totalCap: v.totalCap,
  }));
  const bestSector = [...sectorList].sort((a, b) => b.avgChg - a.avgChg)[0] ?? null;
  const worstSector = [...sectorList].sort((a, b) => a.avgChg - b.avgChg)[0] ?? null;
  const ihsg = overview?.indices.find((i) => i.symbol === '^JKSE') ?? overview?.indices[0] ?? null;
  const usdIdr = overview?.usdIdr?.rate ?? null;
  const topLiquid = [...stocks].sort((a, b) => b.tradingValue - a.tradingValue)[0] ?? null;

  return {
    total,
    sectorCount: sectors.size,
    gainers,
    losers,
    breadthPct: total > 0 ? (gainers / total) * 100 : 0,
    syariah,
    valueQuality,
    highYield,
    bestSector,
    worstSector,
    ihsg,
    usdIdr,
    topLiquid,
  };
}

function computePortfolioStats(activePortfolio: PortfolioRecord | null) {
  if (!activePortfolio) {
    return {
      hasPortfolio: false,
      totalValue: 0,
      cashBalance: 0,
      cashPct: 0,
      holdingsCount: 0,
      totalReturnPct: 0,
      unrealizedPnl: 0,
      dividendIncome: 0,
      topHolding: null as { symbol: string; weightPct: number; unrealizedPnlPct: number } | null,
      txCount: 0,
    };
  }
  const s = activePortfolio.summary;
  const totalValue = s.totalValue || 0;
  const cashPct = totalValue > 0 ? (s.cashBalance / totalValue) * 100 : 0;
  const sorted = [...s.holdings].sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0));
  const top = sorted[0];
  return {
    hasPortfolio: true,
    totalValue,
    cashBalance: s.cashBalance,
    cashPct,
    holdingsCount: s.holdings.length,
    totalReturnPct: s.totalReturnPct ?? 0,
    unrealizedPnl: s.unrealizedPnl,
    dividendIncome: s.dividendIncome,
    topHolding: top
      ? {
          symbol: top.symbol,
          weightPct: totalValue > 0 ? ((top.marketValue ?? 0) / totalValue) * 100 : 0,
          unrealizedPnlPct: top.unrealizedPnlPct ?? 0,
        }
      : null,
    txCount: activePortfolio.transactions.length,
  };
}

function buildGenericDataIntelligenceBrief(sub: string): ModuleBriefDefinition {
  const subLabelMap: Record<string, { title: string; fn: string }> = {
    overview: {
      title: 'Pusat Operasi Data Pasar',
      fn: 'Memantau kesehatan seluruh sumber data saham BEI, kelengkapan harga, dan status sinkronisasi dalam satu layar.',
    },
    sources: {
      title: 'Registri Sumber Data',
      fn: 'Menampilkan daftar sumber data eksternal (BEI, Yahoo Finance, kurs ECB) beserta prioritas dan status aktifnya.',
    },
    providers: {
      title: 'Manajemen Penyedia Data Pasar',
      fn: 'Mengatur urutan prioritas penyedia harga dan cadangan otomatis agar terminal tetap akurat saat salah satu feed lambat.',
    },
    'financial-statements': {
      title: 'Repositori Laporan Keuangan',
      fn: 'Menyimpan dan memeriksa laporan laba rugi, neraca, serta arus kas tahunan seluruh emiten Tbk BEI.',
    },
    'historical-ohlcv': {
      title: 'Repositori Harga Historis OHLCV',
      fn: 'Memeriksa kelengkapan data harga pembukaan, tertinggi, terendah, penutupan, dan volume harian saham BEI.',
    },
    intraday: {
      title: 'Repositori Data Intraday',
      fn: 'Mengelola data pergerakan harga per menit/jam untuk analisis lonjakan jangka pendek dan eksekusi presisi.',
    },
    'corporate-actions': {
      title: 'Mesin Penyesuaian Aksi Korporasi',
      fn: 'Menyesuaikan harga historis terhadap stock split, right issue, dan dividen agar grafik serta return tidak bias.',
    },
    normalization: {
      title: 'Mesin Normalisasi Data',
      fn: 'Menyeragamkan satuan mata uang, rasio keuangan, dan format tanggal lintas penyedia data.',
    },
    quality: {
      title: 'Validasi & Kualitas Data',
      fn: 'Mendeteksi harga anomali, bar kosong, atau data kedaluwarsa sebelum dipakai untuk valuasi maupun backtest.',
    },
    reconciliation: {
      title: 'Pusat Rekonsiliasi Lintas Sumber',
      fn: 'Membandingkan angka harga dan kurs antar sumber data untuk memastikan selisih tetap berada dalam batas aman.',
    },
    'point-in-time': {
      title: 'Manajemen Data Point-in-Time',
      fn: 'Menjaga tanggal rilis data historis agar simulasi dan backtest tidak terkena bias melihat masa depan.',
    },
    lineage: {
      title: 'Jejak Asal Data (Lineage)',
      fn: 'Melacak dari mana setiap angka berasal—apakah harga aktual pasar, laporan resmi, atau hasil kalkulasi model.',
    },
    freshness: {
      title: 'Pemantauan Kesegaran Data',
      fn: 'Mengecek usia data harga, indeks, dan kurs terbaru agar keputusan selalu memakai informasi terkini.',
    },
    revisions: {
      title: 'Riwayat Revisi Data',
      fn: 'Mencatat perubahan atau pembaruan angka laporan keuangan dan harga historis untuk keperluan audit.',
    },
    'import-export': {
      title: 'Impor & Ekspor Dataset',
      fn: 'Memasukkan data CSV/JSON kustom ke terminal atau mengunduh dataset terstruktur untuk olah lanjutan.',
    },
    'backup-recovery': {
      title: 'Cadangan & Pemulihan Data',
      fn: 'Menyimpan salinan aman basis data lokal dan memulihkan workspace bila diperlukan.',
    },
    'access-governance': {
      title: 'Tata Kelola Akses Data',
      fn: 'Mengatur isolasi data per workspace pengguna, audit akses, dan kepatuhan keamanan lokal.',
    },
  };
  const meta = subLabelMap[sub] ?? subLabelMap.overview;
  return {
    id: `data-intel-${sub}`,
    title: meta.title,
    fungsiSingkat: meta.fn,
    cocokUntuk: 'Memastikan angka harga, laporan keuangan, dan kurs yang dipakai seluruh modul benar-benar bersih dan mutakhir.',
    langkahCepat: [
      'Cek indikator status kesegaran dan jumlah emiten aktif pada panel atas.',
      'Buka sub-tab terkait untuk memeriksa log sinkronisasi atau anomali kualitas data.',
      'Jalankan pembaruan otomatis jika terlihat data yang belum terbaru.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const stale = ctx.overview?.freshness?.isStale;
      return {
        verdictBadge: stale ? 'Perlu Sinkronisasi' : 'Data Siap Uji',
        tone: stale ? 'warning' : 'positive',
        headline: `${u.total} Emiten Tbk BEI & ${u.sectorCount} Sektor Terindeks Aktif`,
        summary: stale
          ? `Terdapat data harga berumur ${ctx.overview?.freshness?.daysOld ?? 0} hari. Segarkan kolektor Python multi-sumber agar valuasi, screener, dan Smart Money memakai harga terkini.`
          : `Seluruh ${u.total} perusahaan terbuka BEI lintas ${u.sectorCount} sektor IDX-IC siap dipakai untuk uji Smart Money, Valuasi DCF, Screener, dan Backtesting.`,
        actionPoints: [
          `Cakupan saat ini: ${u.total} emiten (${u.syariah} saham Syariah ISSI).`,
          u.usdIdr ? `Kurs USD/IDR terekonsiliasi aktif di Rp ${u.usdIdr.toLocaleString('id-ID', { maximumFractionDigits: 0 })}.` : 'Jalankan pembaruan Python untuk menarik kurs FX terbaru.',
        ],
        actionLink: { label: 'Buka Direktori Perusahaan Terbuka', to: '/stocks' },
      };
    },
  };
}

function buildResearchWorkbenchBrief(sub: string): ModuleBriefDefinition {
  const map: Record<string, { title: string; fn: string }> = {
    overview: { title: 'Ringkasan Riset Institusional', fn: 'Melihat daftar cakupan riset saham BEI, status analisis 12 langkah, dan prioritas kajian emiten.' },
    workspace: { title: 'Ruang Kerja Riset Emiten', fn: 'Menggabungkan profil bisnis, laporan keuangan, valuasi, tesis Bull/Bear, dan bukti riset satu saham dalam satu tempat.' },
    profile: { title: 'Profil Perusahaan Emiten', fn: 'Merangkum identitas perusahaan, lini bisnis utama, struktur kepemilikan, dan posisi kompetitif di BEI.' },
    'business-model': { title: 'Analisis Model Bisnis & Moat', fn: 'Membedah sumber pendapatan, keunggulan kompetitif, serta daya tahan margin perusahaan.' },
    segments: { title: 'Analisis Segmen Pendapatan', fn: 'Melihat kontribusi tiap lini usaha terhadap pendapatan dan laba agar risiko ketergantungan produk terlihat jelas.' },
    'industry-peers': { title: 'Perbandingan Industri & Kompetitor', fn: 'Membandingkan valuasi, pertumbuhan, dan profitabilitas emiten terhadap pesaing satu sektor.' },
    governance: { title: 'Tata Kelola (GCG) & Kepemilikan', fn: 'Menilai kualitas manajemen, struktur pemegang saham pengendali, dan risiko benturan kepentingan.' },
    financials: { title: 'Bedah Laporan Keuangan Multi-Tahun', fn: 'Menelaah tren pendapatan, laba bersih, neraca utang, dan arus kas bebas beberapa tahun terakhir.' },
    'earnings-quality': { title: 'Kualitas Laba & Akrual', fn: 'Menguji apakah laba bersih didukung arus kas riil melalui Beneish M-Score, rasio akrual, dan DuPont.' },
    'fundamental-score': { title: 'Skor Fundamental Terpadu', fn: 'Merangkum kesehatan keuangan, profitabilitas, dan valuasi ke dalam skor objektif yang mudah dibandingkan.' },
    forecasting: { title: 'Proyeksi Keuangan 3–5 Tahun', fn: 'Menyusun perkiraan pendapatan, margin, dan arus kas masa depan untuk dasar perhitungan nilai wajar.' },
    valuation: { title: 'Pemodelan Valuasi & Football Field', fn: 'Menghitung rentang harga wajar dari berbagai metode valuasi untuk menentukan batas aman pembelian.' },
    scenarios: { title: 'Analisis Skenario & Sensitivitas', fn: 'Menguji dampak skenario Bull, Base, dan Bear terhadap nilai wajar saham saat asumsi berubah.' },
    thesis: { title: 'Penyusunan Tesis Investasi', fn: 'Menuliskan alasan beli, pendorong nilai, target harga, dan syarat batal beli secara terstruktur.' },
    debate: { title: 'Debat Bull vs Bear', fn: 'Menguji ketahanan argumen investasi dengan menimbang sisi optimistis dan risiko terburuk secara seimbang.' },
    evidence: { title: 'Manajer Bukti Riset', fn: 'Mengumpulkan dokumen, angka kunci, dan fakta pendukung agar keputusan tidak didasarkan pada rumor.' },
    'catalysts-risks': { title: 'Peta Katalis & Risiko Utama', fn: 'Memetakan pemicu kenaikan harga jangka pendek sekaligus faktor risiko yang bisa menggagalkan tesis.' },
    versions: { title: 'Kontrol Versi Riset', fn: 'Melacak perubahan asumsi dan revisi target harga dari waktu ke waktu untuk evaluasi akurasi riset.' },
    report: { title: 'Laporan Analis Eksekutif', fn: 'Menyusun dokumen riset terstruktur siap baca atau ekspor dari seluruh temuan emiten.' },
    archive: { title: 'Arsip & Riwayat Riset', fn: 'Menyimpan catatan riset lama untuk ditinjau ulang saat kondisi pasar berubah.' },
  };
  const m = map[sub] ?? map.overview;
  return {
    id: `rw-${sub}`,
    title: m.title,
    fungsiSingkat: m.fn,
    cocokUntuk: 'Riset fundamental mendalam ala analis institusi sebelum mengalokasikan modal besar ke satu saham.',
    langkahCepat: [
      'Pilih emiten target BEI pada pemilih saham di bagian atas.',
      'Periksa skor kualitas laba, valuasi wajar, dan argumen kontra (Bear case).',
      'Simpan tesis dan teruskan rekomendasi ke Decision Hub jika batas aman terpenuhi.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const topPick = u.valueQuality[0];
      return {
        verdictBadge: 'Fokus Fundamental',
        tone: 'info',
        headline: topPick
          ? `Kandidat Riset Prioritas: ${topPick.symbol} (ROE ${topPick.ratios?.roePct?.toFixed(1)}% · PER ${topPick.ratios?.per?.toFixed(1)}x)`
          : `${u.total} Emiten BEI Siap Dibedah Fundamental`,
        summary: `Dari ${u.total} perusahaan terbuka BEI, terdapat ${u.valueQuality.length} emiten dengan kombinasi valuasi wajar (PER ≤ 13x) dan ROE kuat (≥ 13%) yang layak diprioritaskan di Research Workbench.`,
        actionPoints: [
          `Pastikan setiap tesis mencatat titik invalidasi (kapan harus keluar jika fundamental meleset).`,
          `Bandingkan kualitas arus kas operasi (CFO) terhadap laba bersih sebelum menetapkan target harga.`,
        ],
        actionLink: { label: 'Saring Kandidat di Screener', to: '/screener' },
      };
    },
  };
}

const ROUTE_BRIEFS: Record<string, ModuleBriefDefinition> = {
  '/dashboard': {
    id: 'dashboard',
    title: 'Dasbor Eksekutif & Kontrol Portofolio',
    fungsiSingkat: 'Menampilkan ringkasan total aset, untung-rugi, perbandingan terhadap IHSG, 10 insight keuangan otomatis, serta 4 grafik valuasi dan risiko dalam satu layar utama.',
    cocokUntuk: 'Pengecekan cepat kondisi portofolio dan pasar BEI setiap hari sebelum mengambil keputusan transaksi.',
    langkahCepat: [
      'Pantau nilai ekuitas, kas RDN, dan selisih imbal hasil terhadap IHSG di kartu atas.',
      'Gunakan filter kategori pada Hub Insight untuk menemukan peluang valuasi, dividen, atau peringatan risiko.',
      'Klik tombol arah pada kartu insight atau grafik untuk langsung mendalami modul terkait.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const ihsgChg = u.ihsg?.changePct ?? 0;
      if (!p.hasPortfolio) {
        return {
          verdictBadge: 'Mulai Portofolio',
          tone: 'info',
          headline: `${u.total} Emiten Tbk BEI Siap Dipantau (${u.valueQuality.length} Valuasi Menarik)`,
          summary: `Pasar BEI saat ini mencakup ${u.total} perusahaan terbuka dengan ${u.gainers} saham menguat. Buat portofolio atau catat transaksi pertama untuk mengaktifkan pelacakan XIRR, alpha, dan risiko otomatis.`,
          actionPoints: [
            `Coba Simulasi Portofolio Multi-Industri untuk menguji alokasi modal tanpa risiko.`,
            `Tinjau ${u.valueQuality.length} saham berkualitas bervaluasi diskon di menu Perusahaan Terbuka.`,
          ],
          actionLink: { label: 'Buka Simulasi Portofolio', to: '/portfolio-simulation' },
        };
      }
      const concentrated = (p.topHolding?.weightPct ?? 0) > 30;
      return {
        verdictBadge: concentrated ? 'Cek Konsentrasi' : p.totalReturnPct >= 0 ? 'Kinerja Sehat' : 'Evaluasi Drawdown',
        tone: concentrated ? 'warning' : p.totalReturnPct >= 0 ? 'positive' : 'negative',
        headline: `Total Aset ${formatCompactIDR(p.totalValue)} · Return ${formatPct(p.totalReturnPct)} · Kas ${p.cashPct.toFixed(1)}%`,
        summary: `Portofolio aktif memiliki ${p.holdingsCount} emiten dengan dividen terkumpul ${formatCompactIDR(p.dividendIncome)}. IHSG bergerak ${formatPct(ihsgChg)} dengan ${u.valueQuality.length} kandidat valuasi menarik di seluruh ${u.total} saham BEI.`,
        actionPoints: [
          concentrated && p.topHolding
            ? `Bobot ${p.topHolding.symbol} mencapai ${p.topHolding.weightPct.toFixed(1)}% — pertimbangkan rebalancing bertahap agar risiko tidak terpusat.`
            : `Sebaran posisi relatif terjaga pada ${p.holdingsCount} emiten aktif.`,
          p.cashPct > 25
            ? `Kas RDN sebesar ${p.cashPct.toFixed(1)}% cukup longgar untuk akumulasi bertahap pada saham ber-ROE tinggi dan PER diskon.`
            : `Jaga cadangan kas RDN minimal 10–15% untuk menangkap peluang saat pasar terkoreksi.`,
        ],
        actionLink: { label: 'Evaluasi Risiko & Stress Test', to: '/risk' },
      };
    },
  },
  '/portfolio': {
    id: 'portfolio',
    title: 'Manajemen Portofolio & Target Alokasi',
    fungsiSingkat: 'Mengelola daftar portofolio, akun sekuritas/RDN, biaya transaksi, serta target bobot tiap saham untuk panduan rebalancing otomatis.',
    cocokUntuk: 'Membuat portofolio baru, mengatur target porsi saham, dan melihat rencana beli/jual penyeimbangan lot BEI.',
    langkahCepat: [
      'Pilih portofolio aktif atau buat portofolio baru sesuai strategi (Nilai, Dividen, Pertumbuhan).',
      'Atur target persentase bobot per saham agar sistem menghitung deviasi alokasi otomatis.',
      'Tinjau saran rebalancing kelipatan 100 lembar (1 lot BEI) sebelum eksekusi di sekuritas.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      return {
        verdictBadge: p.cashPct < 5 ? 'Kas Tipis' : 'Alokasi Terkelola',
        tone: p.cashPct < 5 ? 'warning' : 'positive',
        headline: `${ctx.portfolios.length} Portofolio Aktif · Ekuitas ${formatCompactIDR(p.totalValue)}`,
        summary: `Portofolio utama memegang ${p.holdingsCount} saham dengan saldo kas RDN ${formatCompactIDR(p.cashBalance)} (${p.cashPct.toFixed(1)}%). Menetapkan bobot target mencegah emosi membeli berlebihan pada satu saham.`,
        actionPoints: [
          `Gunakan metode akuntansi Biaya Rata-Rata atau FIFO secara konsisten untuk audit pajak & realisasi P/L.`,
          `Periksa selisih bobot aktual terhadap target tiap kuartal atau setelah kenaikan harga > 20%.`,
        ],
        actionLink: { label: 'Catat Transaksi Baru', to: '/transactions' },
      };
    },
  },
  '/portfolio-simulation': {
    id: 'portfolio-simulation',
    title: 'Simulasi Portofolio Multi-Industri',
    fungsiSingkat: 'Mensimulasikan penyusunan portofolio lintas 11 sektor BEI secara bebas risiko lengkap dengan stress test dan perbandingan Biaya Rata-Rata vs FIFO.',
    cocokUntuk: 'Merancang komposisi portofolio ideal sebelum menaruh uang sungguhan di pasar saham.',
    langkahCepat: [
      'Pilih profil modal awal, strategi sektor, dan metode pencatatan biaya.',
      'Jalankan simulasi untuk melihat proyeksi imbal hasil, drawdown, dan skor diversifikasi.',
      'Bandingkan skenario dan terapkan blueprint terbaik ke portofolio nyata jika sudah sesuai.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Ruang Uji Bebas Risiko',
        tone: 'info',
        headline: `Uji Diversifikasi Lintas ${u.sectorCount} Sektor & ${u.total} Emiten Tbk`,
        summary: `Sektor terkuat hari ini adalah ${u.bestSector?.name ?? 'Keuangan'} (${formatPct(u.bestSector?.avgChg ?? 0)}). Membagi modal minimal ke 4–6 sektor tidak berkorelasi terbukti menekan drawdown portofolio saat krisis.`,
        actionPoints: [
          `Kombinasikan saham defensif (Konsumen Primer/Kesehatan), penopang kas (Perbankan/Dividen), dan pendorong pertumbuhan.`,
          `Uji ketahanan skenario koreksi IHSG -20% sebelum mengunci komposisi akhir.`,
        ],
      };
    },
  },
  '/holdings': {
    id: 'holdings',
    title: 'Daftar Kepemilikan Saham (Holdings)',
    fungsiSingkat: 'Menampilkan seluruh saham yang sedang dimiliki lengkap dengan jumlah lot, harga beli rata-rata, nilai pasar terkini, serta untung-rugi belum terealisasi.',
    cocokUntuk: 'Memantau saham mana yang sedang profit besar, merugi, atau memiliki porsi bobot terlalu besar.',
    langkahCepat: [
      'Urutkan tabel berdasarkan Nilai Pasar atau Untung/Rugi (%) untuk melihat penggerak utama portofolio.',
      'Bandingkan metode Biaya Rata-Rata vs FIFO menggunakan tombol beralih di atas tabel.',
      'Klik kode saham mana saja untuk membuka analisis mendalam emiten tersebut.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      return {
        verdictBadge: p.unrealizedPnl >= 0 ? 'Posisi Profit' : 'Evaluasi Posisi',
        tone: p.unrealizedPnl >= 0 ? 'positive' : 'warning',
        headline: `${p.holdingsCount} Saham Dimiliki · Unrealized P/L ${formatCompactIDR(p.unrealizedPnl)}`,
        summary: p.topHolding
          ? `Posisi terbesar saat ini adalah ${p.topHolding.symbol} (${p.topHolding.weightPct.toFixed(1)}% portofolio, P/L ${formatPct(p.topHolding.unrealizedPnlPct)}). Pastikan bobot tiap saham sejalan dengan tingkat keyakinan fundamentalnya.`
          : 'Belum ada posisi saham aktif. Tambahkan transaksi beli atau jalankan simulasi untuk mulai melacak kepemilikan.',
        actionPoints: [
          `Tinjau ulang tesis saham yang mengalami penurunan > 15% dari harga rata-rata sebelum menambah posisi (averaging down).`,
          `Amankan sebagian keuntungan secara disiplin jika bobot satu emiten melampaui batas maksimal risiko Anda.`,
        ],
      };
    },
  },
  '/transactions': {
    id: 'transactions',
    title: 'Buku Besar Transaksi & Arus Kas RDN',
    fungsiSingkat: 'Mencatat setiap transaksi beli, jual, dividen tunai, stock split, deposit, dan penarikan kas RDN sebagai sumber kebenaran tunggal seluruh metrik portofolio.',
    cocokUntuk: 'Memasukkan transaksi harian/bulanan atau mengimpor riwayat dari sekuritas agar XIRR dan realisasi P/L akurat 100%.',
    langkahCepat: [
      'Pilih jenis transaksi (Beli, Jual, Dividen, Split, Deposit/Tarik Kas) dan kode saham BEI.',
      'Masukkan jumlah lot, harga eksekusi, serta fee broker & pajak penjualan otomatis.',
      'Simpan entri — seluruh dasbor, holdings, dan grafik performa otomatis terhitung ulang.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      return {
        verdictBadge: 'Audit Ledger Aktif',
        tone: 'info',
        headline: `${p.txCount} Catatan Ledger · Dividen Masuk ${formatCompactIDR(p.dividendIncome)}`,
        summary: `Setiap angka return, pajak, dan saldo kas (${formatCompactIDR(p.cashBalance)}) direkonstruksi secara deterministik dari riwayat transaksi tanpa estimasi kasar.`,
        actionPoints: [
          `Selalu catat dividen tunai dan setoran/penarikan kas agar kalkulasi XIRR mencerminkan kinerja riil uang Anda.`,
          `Manfaatkan fitur ekspor laporan PDF/Excel untuk arsip pajak tahunan.`,
        ],
        actionLink: { label: 'Ekspor Laporan Pajak & Portofolio', to: '/reports' },
      };
    },
  },
  '/markets': {
    id: 'markets',
    title: 'Ringkasan Pasar BEI & Peta Panas',
    fungsiSingkat: 'Menampilkan pergerakan indeks utama (IHSG, LQ45, IDX30, IDX80), saham paling naik/turun/aktif, kurs makro, serta kalender ekonomi Indonesia.',
    cocokUntuk: 'Membaca sentimen pasar harian (risk-on vs risk-off) sebelum memutuskan waktu masuk atau keluar pasar.',
    langkahCepat: [
      'Cek arah indeks IHSG & LQ45 serta rasio jumlah saham naik dibanding turun (market breadth).',
      'Periksa daftar Top Gainers, Top Losers, dan Most Active untuk menangkap aliran dana harian.',
      'Pantau kurs USD/IDR dan agenda makro di panel Global Macro Pulse.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const bullishBreadth = u.breadthPct >= 50;
      return {
        verdictBadge: bullishBreadth ? 'Sentimen Konstruktif' : 'Pasar Selektif',
        tone: bullishBreadth ? 'positive' : 'warning',
        headline: `IHSG ${u.ihsg ? u.ihsg.close.toLocaleString('id-ID') : '—'} (${formatPct(u.ihsg?.changePct ?? 0)}) · ${u.gainers} Naik vs ${u.losers} Turun`,
        summary: `Dari ${u.total} saham BEI, ${u.breadthPct.toFixed(0)}% bergerak positif. Sektor pemimpin hari ini adalah ${u.bestSector?.name ?? '—'} (${formatPct(u.bestSector?.avgChg ?? 0)}), sedangkan ${u.worstSector?.name ?? '—'} (${formatPct(u.worstSector?.avgChg ?? 0)}) paling tertekan.`,
        actionPoints: [
          bullishBreadth
            ? `Partisipasi pasar luas mendukung strategi tren dan akumulasi bertahap pada pemimpin sektor.`
            : `Karena mayoritas saham masih konsolidasi/melemah, prioritaskan emiten berfundamental kuat dengan likuiditas tinggi.`,
          u.topLiquid ? `Likuiditas tertinggi saat ini tercatat pada ${u.topLiquid.symbol} (${formatCompactIDR(u.topLiquid.tradingValue)}).` : 'Pantau saham paling likuid untuk menghindari risiko slippage.',
        ],
        actionLink: { label: 'Buka Smart Money Scanner', to: '/smart-money-lab' },
      };
    },
  },
  '/stocks': {
    id: 'stocks',
    title: 'Direktori Lengkap Perusahaan Terbuka (Emiten Tbk BEI)',
    fungsiSingkat: 'Menyajikan katalog lengkap seluruh emiten saham tercatat di Bursa Efek Indonesia beserta harga, rasio valuasi, sektor, grafik distribusi, dan mesin pembaruan otomatis Python.',
    cocokUntuk: 'Mencari saham BEI mana saja, menyaring emiten unggulan dengan preset 1-klik, dan memperbarui data harga otomatis.',
    langkahCepat: [
      'Gunakan tombol preset (Valuasi Diskon, Dividen Tinggi, Syariah ISSI, Blue-Chip) untuk menyaring instan.',
      'Klik "Perbarui via Python" di panel atas untuk menarik harga terkini seluruh emiten BEI & kurs FX.',
      'Klik baris emiten mana pun untuk melihat profil 360°, laporan keuangan, dan valuasi lengkapnya.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: `${u.total} Emiten BEI Aktif`,
        tone: 'positive',
        headline: `${u.valueQuality.length} Emiten Diskon Berkualitas · ${u.highYield.length} Emiten Dividen ≥ 5%`,
        summary: `Katalog mencakup ${u.total} perusahaan terbuka lintas ${u.sectorCount} sektor IDX-IC (${u.syariah} saham Syariah ISSI). Tersedia peluang nyata pada emiten ber-PER rendah namun tetap mencetak ROE tinggi.`,
        actionPoints: [
          u.valueQuality.length > 0
            ? `Contoh emiten Value + Quality menonjol: ${u.valueQuality.slice(0, 4).map((s) => s.symbol).join(', ')}.`
            : `Gunakan filter sektor untuk membandingkan PER & PBV relatif antar kompetitor.`,
          u.highYield.length > 0
            ? `Kandidat arus kas dividen tinggi (≥ 5%): ${u.highYield.slice(0, 4).map((s) => s.symbol).join(', ')}.`
            : `Periksa keberlanjutan arus kas bebas sebelum mengejar dividend yield tinggi.`,
        ],
        actionLink: { label: 'Lanjut ke Multi-Factor Screener', to: '/screener' },
      };
    },
  },
  '/stocks/:symbol': {
    id: 'stock-detail',
    title: 'Detail Emiten 360° & Laporan Keuangan',
    fungsiSingkat: 'Membedah satu perusahaan terbuka secara menyeluruh: grafik harga, profil bisnis, pemegang saham, laporan keuangan multi-tahun, rasio valuasi, dan riwayat dividen.',
    cocokUntuk: 'Memeriksa kelayakan fundamental dan harga wajar sebuah saham sebelum membeli atau menambah posisi.',
    langkahCepat: [
      'Cek tren harga 1 tahun dan jarak terhadap titik tertinggi/terendah 52 minggu.',
      'Buka tab Laporan Keuangan & Rasio untuk memastikan pendapatan, laba, dan kas tumbuh sehat.',
      'Lanjutkan ke Lab Valuasi atau Smart Money Lab untuk menguji harga wajar dan aliran volumenya.',
    ],
    buildStrategicInsight: (ctx) => {
      const sym = ctx.pathname.split('/')[2]?.toUpperCase() ?? '';
      const st = ctx.stocks.find((s) => s.symbol === sym);
      if (!st) {
        return {
          verdictBadge: 'Analisis Emiten',
          tone: 'info',
          headline: `Memuat Data Emiten ${sym || 'BEI'}`,
          summary: 'Periksa pertumbuhan pendapatan, ROE, tingkat utang (DER), dan arus kas operasi sebelum menentukan keputusan beli.',
          actionPoints: ['Pastikan margin laba stabil atau membaik dibanding tahun lalu.', 'Bandingkan PER & PBV dengan rata-rata sektornya.'],
        };
      }
      const per = st.ratios?.per;
      const pbv = st.ratios?.pbv;
      const roe = st.ratios?.roePct;
      const yld = st.ratios?.dividendYieldPct;
      const goodVal = per !== null && per !== undefined && per > 0 && per <= 14 && (roe ?? 0) >= 12;
      return {
        verdictBadge: goodVal ? 'Fundamental & Valuasi Atraktif' : (roe ?? 0) >= 15 ? 'Kualitas Tinggi' : 'Cermati Valuasi & Risiko',
        tone: goodVal ? 'positive' : (roe ?? 0) >= 15 ? 'info' : 'warning',
        headline: `${st.symbol} (${st.sectorName}) · Rp ${st.close.toLocaleString('id-ID')} (${formatPct(st.changePct)})`,
        summary: `PER ${per !== null && per !== undefined ? `${per.toFixed(1)}x` : '—'} · PBV ${pbv !== null && pbv !== undefined ? `${pbv.toFixed(2)}x` : '—'} · ROE ${roe !== null && roe !== undefined ? `${roe.toFixed(1)}%` : '—'} · Div. Yield ${yld !== null && yld !== undefined ? `${yld.toFixed(2)}%` : '—'} · Kapitalisasi ${formatCompactIDR(st.marketCap ?? 0)}.`,
        actionPoints: [
          goodVal
            ? `Kombinasi profitabilitas solid dan valuasi moderat menjadikan ${st.symbol} kandidat kuat untuk uji nilai wajar DCF.`
            : `Uji sensitivitas pertumbuhan dan risiko utang ${st.symbol} di Lab Valuasi sebelum masuk dengan porsi besar.`,
          `Periksa konfirmasi volume dan akumulasi ${st.symbol} di Smart Money Lab untuk ketepatan waktu beli.`,
        ],
        actionLink: { label: `Uji ${st.symbol} di Smart Money Lab`, to: `/smart-money-lab/${st.symbol}` },
      };
    },
  },
  '/screener': {
    id: 'screener',
    title: 'Stock Screener Multi-Faktor BEI',
    fungsiSingkat: 'Menyaring ratusan saham BEI secara instan berdasarkan kombinasi kriteria fundamental (PER, PBV, ROE, DER, Dividen) dan sinyal teknikal.',
    cocokUntuk: 'Menemukan ide saham baru yang memenuhi aturan investasi Anda secara objektif tanpa bias emosi.',
    langkahCepat: [
      'Pilih preset strategi siap pakai atau atur batas angka PER, PBV, ROE, dan sektor sendiri.',
      'Urutkan hasil saringan berdasarkan ROE tertinggi, PER termurah, atau Dividend Yield.',
      'Masukkan 3–5 saham terbaik hasil saringan ke Watchlist untuk riset lanjutan.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Mesin Ide Saham',
        tone: 'positive',
        headline: `${u.valueQuality.length} Saham Lolos Saringan Value-Quality dari ${u.total} Emiten BEI`,
        summary: `Saringan ketat pada ${u.total} perusahaan terbuka menyisakan ${u.valueQuality.length} emiten dengan PER ≤ 13x dan ROE ≥ 13%, serta ${u.highYield.length} emiten pembagi dividen ≥ 5%.`,
        actionPoints: [
          `Hindari membeli saham PER sangat murah (< 4x) tanpa mengecek apakah labanya hanya berasal dari pendapatan sekali waktu (one-off).`,
          `Gabungkan saringan fundamental dengan filter likuiditas agar mudah masuk dan keluar pasar.`,
        ],
      };
    },
  },
  '/smart-money-lab': {
    id: 'smart-money-lab',
    title: 'Smart Money & Catalyst Lab',
    fungsiSingkat: 'Mendeteksi lonjakan volume tidak biasa, estimasi aliran akumulasi/distribusi dana besar, analisis Broker Summary & Order Book L2, serta dampak berita (Event Study CAR).',
    cocokUntuk: 'Mengonfirmasi apakah kenaikan/penurunan saham didukung akumulasi volume besar atau sekadar pergerakan sementara.',
    langkahCepat: [
      'Gunakan tab Peringkat untuk mencari emiten BEI dengan skor aliran dana dan anomali volume tertinggi.',
      'Buka tab Stock 360° untuk memeriksa skor komposit, RVOL, CLV, dan risiko likuiditas Amihud.',
      'Uji skenario Broker/L2 1-klik atau masukkan berita katalis di tab News & Event Study.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Pemindai Aliran Dana',
        tone: 'info',
        headline: `Memindai ${u.total} Emiten BEI · Paling Likuid: ${u.topLiquid?.symbol ?? 'BBCA'}`,
        summary: `Seluruh ${u.total} saham BEI siap diuji lintas 4 tab (Peringkat, Stock 360°, Broker & L2, serta News Event Study). Gunakan paket simulasi 1-klik pada tab Broker & L2 untuk menguji sensitivitas fusi sinyal.`,
        actionPoints: [
          `Bedakan tanda Biru (estimasi volume OHLCV) dari Hijau (data Broker KSEI/L2 yang diimpor langsung).`,
          `Waspadai lonjakan volume tinggi disertai penutupan di harga terendah harian (indikasi distribusi).`,
        ],
      };
    },
  },
  '/research': {
    id: 'research',
    title: 'Riset Fundamental & AI Intelligence',
    fungsiSingkat: 'Menyediakan analisis naratif fundamental berbasis AI, ringkasan kinerja emiten, dan kurasi berita pasar modal Indonesia.',
    cocokUntuk: 'Memahami gambaran besar kualitas bisnis dan katalis berita terkini suatu saham dalam hitungan menit.',
    langkahCepat: [
      'Pilih emiten BEI yang ingin dianalisis atau masukkan pertanyaan riset spesifik.',
      'Baca sintesis narasi fundamental, kekuatan, serta risiko utama perusahaan.',
      'Cocokkan temuan AI dengan angka aktual di Laporan Keuangan sebelum bertindak.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Sintesis Riset AI',
        tone: 'info',
        headline: `Riset Cepat Lintas ${u.total} Emiten Tbk & Berita Makro Indonesia`,
        summary: `Gunakan asisten naratif untuk mempercepat pemahaman model bisnis, lalu verifikasi klaim kuantitatif menggunakan metrik aktual berwarna Hijau.`,
        actionPoints: [
          `Selalu perlakukan output AI (badge Magenta) sebagai hipotesis awal yang perlu dikonfirmasi laporan keuangan resmi.`,
          `Untuk kajian institusional lengkap 20 sub-modul, lanjutkan ke Research Workbench.`,
        ],
        actionLink: { label: 'Buka Research Workbench', to: '/research-workbench/overview' },
      };
    },
  },
  '/valuation': {
    id: 'valuation',
    title: 'Lab Valuasi Intrinsik (DCF, DDM & Relatif)',
    fungsiSingkat: 'Menghitung harga wajar saham menggunakan arus kas bebas terdiskonto (DCF), model dividen (DDM), dan perbandingan kelipatan pasar lengkap dengan Margin of Safety.',
    cocokUntuk: 'Menentukan apakah harga saham saat ini sedang murah (diskon), wajar, atau sudah terlalu mahal.',
    langkahCepat: [
      'Pilih emiten BEI dan sesuaikan asumsi pertumbuhan, WACC, serta terminal growth (ditandai Biru).',
      'Bandingkan nilai intrinsik hasil model dengan harga pasar aktual hari ini.',
      'Terapkan Margin of Safety minimal 20–30% untuk meredam risiko kesalahan proyeksi.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const top = u.valueQuality[0];
      return {
        verdictBadge: 'Disiplin Harga Wajar',
        tone: 'positive',
        headline: top
          ? `Uji Valuasi Disarankan: ${top.symbol} (PER ${top.ratios?.per?.toFixed(1)}x · PBV ${top.ratios?.pbv?.toFixed(2)}x)`
          : 'Hitung Margin of Safety Sebelum Membeli',
        summary: `Terdapat ${u.valueQuality.length} emiten BEI yang diperdagangkan di PER ≤ 13x dengan ROE ≥ 13%. Model DCF ideal untuk perusahaan non-bank, sedangkan DDM & PBV-ROE lebih akurat untuk perbankan.`,
        actionPoints: [
          `Gunakan WACC realistis untuk Indonesia (umumnya 10–13% menyesuaikan imbal hasil SBN 10Y + premi risiko ekuitas).`,
          `Uji skenario konservatif (pertumbuhan dipangkas 30%) agar tetap aman jika ekonomi melambat.`,
        ],
      };
    },
  },
  '/technical': {
    id: 'technical',
    title: 'Analisis Teknikal & Grafik Harga',
    fungsiSingkat: 'Menampilkan grafik candlestick interaktif, indikator tren dan momentum (SMA, EMA, RSI, MACD, Bollinger Bands), serta perbandingan kekuatan relatif antar saham.',
    cocokUntuk: 'Menentukan titik masuk (entry), area support/resistance, dan manajemen stop-loss yang disiplin.',
    langkahCepat: [
      'Pilih saham BEI dan rentang waktu analisis (1B, 3B, 6B, 1T, Semua).',
      'Aktifkan indikator tren (SMA 20/50/200) dan momentum (RSI/MACD) untuk membaca fase tren.',
      'Bandingkan pergerakan saham terhadap IHSG atau kompetitor satu sektor.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Timing & Tren Harga',
        tone: 'info',
        headline: `Pantauan Tren ${u.total} Saham BEI · Breadth ${u.breadthPct.toFixed(0)}% Positif`,
        summary: `Analisis teknikal paling efektif bila dipadukan dengan seleksi fundamental: beli saham bagus saat mendekati support kuat atau breakout terkonfirmasi volume tinggi.`,
        actionPoints: [
          `Hindari mengejar saham yang sudah naik tajam jauh di atas SMA 20 (RSI > 75) tanpa pullback.`,
          `Selalu tetapkan level batas rugi (invalidation level) sebelum memasang order beli.`,
        ],
      };
    },
  },
  '/dividends': {
    id: 'dividends',
    title: 'Kalender Dividen & Aksi Korporasi',
    fungsiSingkat: 'Melacak jadwal cum-date, ex-date, besaran dividen per saham (DPS), dividend yield, dan aksi korporasi (stock split/right issue) seluruh emiten BEI.',
    cocokUntuk: 'Membangun portofolio pendapatan pasif (dividend investing) dan mengantisipasi penurunan harga saat ex-date.',
    langkahCepat: [
      'Urutkan daftar berdasarkan Dividend Yield atau tanggal cum-date terdekat.',
      'Periksa Payout Ratio dan pertumbuhan laba agar terhindar dari jebakan dividen sesaat (dividend trap).',
      'Catat jadwal dividen saham yang Anda pegang agar proyeksi kas RDN akurat.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const topDiv = u.highYield.slice(0, 3);
      return {
        verdictBadge: `${u.highYield.length} Saham Yield ≥ 5%`,
        tone: 'positive',
        headline: topDiv.length > 0
          ? `Yield Tertinggi BEI: ${topDiv.map((s) => `${s.symbol} (${s.ratios?.dividendYieldPct?.toFixed(1)}%)`).join(', ')}`
          : 'Pantau Stabilitas Pembagian Dividen Tahunan',
        summary: `Terdapat ${u.highYield.length} emiten BEI dengan estimasi imbal hasil dividen ≥ 5%. Reinvestasi dividen tunai secara konsisten menjadi mesin compounding utama jangka panjang.`,
        actionPoints: [
          `Waspadai dividend trap pada saham komoditas siklikal yang yield-nya tinggi hanya karena harga saham anjlok.`,
          `Prioritaskan emiten dengan payout ratio sehat (30–75%) dan arus kas operasi positif konsisten.`,
        ],
      };
    },
  },
  '/sectors': {
    id: 'sectors',
    title: 'Intelijen Rotasi 11 Sektor IDX-IC',
    fungsiSingkat: 'Memetakan kinerja, kapitalisasi pasar, valuasi rata-rata, dan aliran rotasi modal lintas 11 sektor resmi Bursa Efek Indonesia.',
    cocokUntuk: 'Mengidentifikasi sektor mana yang sedang memimpin pasar (outperform) dan sektor mana yang mulai murah untuk akumulasi.',
    langkahCepat: [
      'Bandingkan performa harian dan profitabilitas (ROE) antar 11 sektor IDX-IC.',
      'Klik sektor unggulan untuk melihat daftar emiten pemimpin di dalamnya.',
      'Cocokkan bobot sektor portofolio Anda agar tidak timpang pada satu tema ekonomi saja.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Peta Rotasi Sektor',
        tone: 'info',
        headline: `Pemimpin: ${u.bestSector?.name ?? '—'} (${formatPct(u.bestSector?.avgChg ?? 0)}) · Tertekan: ${u.worstSector?.name ?? '—'} (${formatPct(u.worstSector?.avgChg ?? 0)})`,
        summary: `Seluruh ${u.total} perusahaan terbuka BEI terpetakan ke ${u.sectorCount} sektor resmi IDX-IC. Rotasi lintas sektor membantu mengalihkan modal dari sektor yang jenuh ke sektor yang sedang bangkit.`,
        actionPoints: [
          `Jangan taruh lebih dari 35–40% total modal pada satu sektor yang sama untuk melindungi portofolio dari guncangan regulasi/komoditas.`,
          `Gunakan sektor tertekan berfundamental kuat sebagai radar belanja contrarian bertahap.`,
        ],
      };
    },
  },
  '/risk': {
    id: 'risk',
    title: 'Analitik Risiko, VaR & Stress Testing',
    fungsiSingkat: 'Mengukur potensi kerugian maksimum portofolio (VaR 95%/99%, CVaR, Max Drawdown), sensitivitas terhadap IHSG (Beta), konsentrasi HHI, dan simulasi guncangan krisis.',
    cocokUntuk: 'Memastikan portofolio tidak melebihi batas toleransi rugi Anda saat pasar jatuh tajam atau suku bunga naik.',
    langkahCepat: [
      'Cek angka VaR 95%, volatilitas tahunan, dan Beta portofolio terhadap IHSG.',
      'Lihat hasil simulasi Stress Test (IHSG -10%/-20%, kenaikan BI Rate, depresiasi Rupiah).',
      'Jika ada indikator melewati batas kebijakan risiko (warna Merah), kurangi bobot saham paling volatil.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      const highConc = (p.topHolding?.weightPct ?? 0) > ctx.settings.riskMaxSingleStockPct;
      return {
        verdictBadge: highConc ? 'Batas Risiko Terlewati' : 'Risiko Terpantau',
        tone: highConc ? 'negative' : 'positive',
        headline: p.topHolding
          ? `Eksposur Terbesar: ${p.topHolding.symbol} (${p.topHolding.weightPct.toFixed(1)}% vs Batas ${ctx.settings.riskMaxSingleStockPct}%)`
          : `Batas Kebijakan Risiko Aktif: Vol ≤ ${ctx.settings.riskMaxVolatilityPct}% · Drawdown ≤ ${ctx.settings.riskMaxDrawdownPct}%`,
        summary: highConc
          ? `Posisi terbesar melampaui batas risiko per saham (${ctx.settings.riskMaxSingleStockPct}%). Diversifikasi atau penyeimbangan bertahap disarankan untuk menekan tail risk.`
          : `Pengendalian risiko berjalan disiplin. Pantau terus korelasi antar saham agar saat pasar turun tidak semua posisi jatuh serentak.`,
        actionPoints: [
          `Simulasikan skenario krisis IHSG -20% dan cek apakah penurunan Rupiah masih dalam batas psikologis Anda.`,
          `Atur batas risiko pribadi secara ketat di halaman Pengaturan agar peringatan otomatis tetap relevan.`,
        ],
      };
    },
  },
  '/backtest': {
    id: 'backtest',
    title: 'Backtesting Strategi Saham BEI (Python)',
    fungsiSingkat: 'Menguji aturan beli dan jual saham pada data historis BEI lengkap dengan biaya broker, pajak jual, ukuran lot, serta simulasi ketahanan strategi.',
    cocokUntuk: 'Membuktikan apakah ide strategi trading/investasi benar-benar menguntungkan secara historis sebelum dipakai uang asli.',
    langkahCepat: [
      'Pilih emiten BEI, strategi (mis. MA Crossover, RSI Mean Reversion, Breakout), dan modal uji.',
      'Jalankan mesin Python untuk melihat CAGR, Sharpe Ratio, Max Drawdown, dan Win Rate.',
      'Bandingkan hasilnya dengan strategi sederhana Buy & Hold pada saham yang sama.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Validasi Historis',
        tone: 'info',
        headline: `Mesin Backtest Python Siap Uji pada ${u.total} Emiten BEI`,
        summary: `Seluruh simulasi sudah memasukkan biaya transaksi riil BEI (fee beli 0,15% & jual 0,25% termasuk pajak) dan eksekusi next-bar untuk mencegah bias melihat masa depan.`,
        actionPoints: [
          `Strategi yang layak dipertimbangkan idealnya memiliki Sharpe Ratio > 1,0 dan Max Drawdown lebih rendah dari Buy & Hold.`,
          `Lanjutkan uji Walk-Forward dan Monte Carlo di Quantitative Lab untuk memastikan strategi tidak overfitting.`,
        ],
        actionLink: { label: 'Buka Walk-Forward Analysis', to: '/quant-lab/walk-forward' },
      };
    },
  },
  '/quant-lab': {
    id: 'quant-lab',
    title: 'Lab Ekonometrika & Pemodelan Kuantitatif',
    fungsiSingkat: 'Menyediakan alat statistik dan matematika keuangan tingkat lanjut seperti optimasi Black-Litterman, volatilitas GARCH, regresi faktor, dan kointegrasi.',
    cocokUntuk: 'Menghitung bobot portofolio optimal berbasis matematika risiko-imbal hasil dan analisis statistik deret waktu.',
    langkahCepat: [
      'Pilih model kuantitatif yang ingin dijalankan (Optimasi Portofolio, GARCH, Faktor).',
      'Tentukan daftar saham BEI serta parameter periode pengamatan.',
      'Interpretasikan kontribusi risiko dan bobot optimal sebelum menerapkannya ke portofolio.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Analitik Kuantitatif',
        tone: 'info',
        headline: `Universe ${u.total} Saham BEI Siap untuk Optimasi & Pemodelan Faktor`,
        summary: `Model ekonometrika membantu mengubah pandangan kualitatif menjadi alokasi angka yang objektif dan terukur secara statistik.`,
        actionPoints: [
          `Gunakan estimasi volatilitas GARCH untuk menyesuaikan ukuran posisi saat pasar sedang bergejolak tinggi.`,
          `Selalu kombinasikan bobot matematis dengan batasan fundamental dan likuiditas BEI.`,
        ],
      };
    },
  },
  '/quant-lab/physics-surge': {
    id: 'physics-surge',
    title: 'Physics Surge Prediction Engine',
    fungsiSingkat: 'Menganalisis energi pasar, kompresi volatilitas, entropi, eksponen Hurst, dan indeks kritis (MCI/MSPI) untuk mendeteksi fase pra-lonjakan harga saham BEI.',
    cocokUntuk: 'Memindai saham yang sedang mengalami akumulasi energi/kompresi sebelum potensi breakout besar.',
    langkahCepat: [
      'Jalankan Scanner untuk memindai seluruh universe BEI berdasarkan skor MCI, MSPI, dan fase rezim.',
      'Klik emiten berstatus Pre-Surge atau Criticality untuk membedah 8 pilar fisika pasar.',
      'Cek kalibrasi probabilitas dan kelayakan likuiditas eksekusi harian sebelum masuk.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Riset Ekonofisika',
        tone: 'info',
        headline: `Pemindaian Fase Kritis & Pra-Lonjakan Lintas ${u.total} Emiten BEI`,
        summary: `Mesin fisika pasar bekerja secara kausal (tanpa melihat masa depan) untuk membedakan fase Dormant, Compression, Pre-Surge, hingga Exhaustion.`,
        actionPoints: [
          `Fokuskan perhatian hanya pada sinyal dengan skor kelayakan likuiditas BEI memadai agar transaksi mudah dieksekusi.`,
          `Gunakan sinyal ekonofisika sebagai konfirmasi tambahan, bukan pengganti manajemen risiko stop-loss.`,
        ],
      };
    },
  },
  '/quant-lab/backtesting': {
    id: 'quant-bt',
    title: 'Quantitative Backtesting Engine v2',
    fungsiSingkat: 'Menjalankan pengujian strategi kuantitatif presisi tinggi dengan aturan eksekusi next-bar, pembulatan lot BEI, slippage, dan analisis kurva ekuitas lengkap.',
    cocokUntuk: 'Menguji strategi aturan kustom dari Strategy Builder atau Strategy Library secara komprehensif.',
    langkahCepat: [
      'Pilih strategi aktif, saham BEI, modal awal, dan parameter biaya transaksi.',
      'Jalankan backtest dan evaluasi Return, Sharpe, Sortino, Profit Factor, serta Max Drawdown.',
      'Simpan hasil eksperimen untuk dibandingkan dengan variasi strategi lainnya.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Simulasi Presisi BEI',
      tone: 'info',
      headline: `Siap Menguji Strategi pada ${ctx.stocks.length} Saham BEI`,
      summary: 'Engine v2 memaksa eksekusi pada bar berikutnya dan memperhitungkan biaya riil bursa sehingga hasil uji mendekati kondisi perdagangan sebenarnya.',
      actionPoints: [
        'Waspadai strategi dengan jumlah transaksi terlalu sedikit (< 20 trade) karena belum cukup signifikan secara statistik.',
        'Lanjutkan ke Walk-Forward & Monte Carlo untuk memeriksa kestabilan performa di luar sampel.',
      ],
    }),
  },
  '/quant-lab/strategy-builder': {
    id: 'quant-builder',
    title: 'Visual Strategy Builder (Tanpa Coding)',
    fungsiSingkat: 'Merancang aturan beli dan jual saham secara visual menggunakan blok logika IF/AND/OR/NOT dan indikator teknikal tanpa perlu menulis kode program.',
    cocokUntuk: 'Mengubah aturan trading Anda sendiri menjadi sistem terukur yang bisa langsung di-backtest.',
    langkahCepat: [
      'Susun syarat Entry (beli) dan Exit (jual) dari pilihan indikator teknikal.',
      'Tambahkan aturan stop-loss, take-profit, serta ukuran posisi agar risiko terkendali.',
      'Klik jalankan uji untuk langsung melihat performa aturan Anda di Backtesting Engine.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Builder Tanpa Kode',
      tone: 'info',
      headline: 'Strategi Sederhana dengan 2–3 Aturan Jelas Lebih Tangguh daripada Aturan Rumit',
      summary: 'Terlalu banyak syarat indikator sering membuat strategi hanya cocok pada data masa lalu (overfitting) namun gagal saat pasar berubah.',
      actionPoints: [
        'Padukan maksimal 1 indikator tren (mis. EMA/SMA), 1 pemicu momentum (RSI/MACD), dan 1 filter volume.',
        'Selalu pasang aturan batas rugi (Stop Loss) di dalam desain strategi sejak awal.',
      ],
    }),
  },
  '/quant-lab/strategy-library': {
    id: 'quant-library',
    title: 'Perpustakaan Template Strategi Institusional',
    fungsiSingkat: 'Menyediakan koleksi template strategi kuantitatif siap pakai (Tren, Momentum, Mean Reversion, Volatilitas, Volume) yang bisa langsung dikloning dan diuji.',
    cocokUntuk: 'Memulai riset strategi secara cepat tanpa harus menyusun aturan dari nol.',
    langkahCepat: [
      'Filter template berdasarkan gaya strategi (Tren, Momentum, Kembali ke Rerata, dll.).',
      'Kloning strategi pilihan untuk disesuaikan parameternya di Strategy Builder.',
      'Bandingkan ketahanan beberapa template di kondisi pasar tren maupun sideways.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: '10+ Template Siap Uji',
      tone: 'positive',
      headline: 'Cocokkan Gaya Strategi dengan Karakter Saham & Rezim Pasar BEI',
      summary: 'Strategi Trend Following unggul saat pasar sedang tren kuat, sedangkan Mean Reversion bekerja lebih baik pada saham blue-chip saat pasar bergerak mendatar (sideways).',
      actionPoints: [
        'Uji minimal 2 gaya strategi berbeda (mis. Trend vs Mean Reversion) agar portofolio tetap adaptif.',
        'Cek Market Regime terlebih dahulu sebelum mengaktifkan strategi tertentu.',
      ],
    }),
  },
  '/quant-lab/market-data': {
    id: 'quant-market-data',
    title: 'Penjelajah Data Historis OHLCV Quant',
    fungsiSingkat: 'Memeriksa kualitas deret harga historis harian, kelengkapan bar, serta mengimpor data CSV eksternal untuk keperluan pengujian strategi kuantitatif.',
    cocokUntuk: 'Memastikan data saham yang akan di-backtest bersih dari lonjakan palsu atau tanggal yang bolong.',
    langkahCepat: [
      'Pilih emiten BEI untuk menginspeksi rentang tanggal dan kelengkapan OHLCV.',
      'Periksa diagnostik kualitas bar sebelum menjalankan optimasi.',
      'Impor file CSV OHLCV tambahan jika ingin menguji data khusus.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Integritas Data Uji',
      tone: 'positive',
      headline: `${ctx.stocks.length} Seri Harga Saham BEI Tersedia untuk Riset Kuantitatif`,
      summary: 'Kualitas hasil backtest sangat bergantung pada kebersihan data masukan (garbage in, garbage out).',
      actionPoints: [
        'Pastikan jumlah bar minimal 200 hari bursa sebelum menguji indikator SMA 200 atau Walk-Forward.',
        'Periksa lonjakan volume dan split adjustment sebelum memercayai sinyal ekstrem.',
      ],
    }),
  },
  '/quant-lab/indicators': {
    id: 'quant-indicators',
    title: 'Laboratorium 25 Indikator Teknikal',
    fungsiSingkat: 'Mengeksplorasi cara kerja, parameter, dan tampilan visual 25 indikator teknikal populer (RSI, MACD, Supertrend, ADX, VWAP, OBV, ATR) langsung di atas grafik saham BEI.',
    cocokUntuk: 'Memahami sensitivitas parameter indikator sebelum memasukkannya ke Strategy Builder.',
    langkahCepat: [
      'Pilih indikator dan emiten BEI yang ingin diamati.',
      'Ubah periode/parameter untuk melihat perubahan kecepatan sinyal vs sinyal palsu.',
      'Gunakan indikator yang paling konsisten sebagai blok bangunan strategi Anda.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Kalibrasi Indikator',
      tone: 'info',
      headline: 'Gunakan Indikator Saling Melengkapi, Bukan yang Mengukur Hal Sama',
      summary: 'Menggabungkan RSI, Stochastic, dan CCI bersamaan hanya mengulang informasi momentum yang sama; jauh lebih baik memadukan Tren + Volatilitas + Volume.',
      actionPoints: [
        'Gunakan ATR untuk menentukan jarak stop-loss adaptif sesuai karakter volatilitas tiap saham.',
        'Cek ADX untuk membedakan saham sedang tren kuat (> 25) atau mendatar (< 20).',
      ],
    }),
  },
  '/quant-lab/optimization': {
    id: 'quant-opt',
    title: 'Optimasi Parameter Strategi (Grid & Bayesian)',
    fungsiSingkat: 'Mencari kombinasi parameter strategi yang paling tangguh melalui Grid Search, Random Search, dan Bayesian Optimization lengkap dengan peta panas 2D.',
    cocokUntuk: 'Menemukan zona parameter yang stabil (plateau) tanpa terjebak nilai ekstrem yang rapuh.',
    langkahCepat: [
      'Tentukan rentang parameter yang ingin diuji dan metrik tujuan (mis. Sharpe Ratio).',
      'Jalankan optimasi dan amati peta panas 2D hasilnya.',
      'Pilih area parameter yang stabil di tengah zona hijau, bukan satu titik tajam yang terisolasi.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Anti-Overfitting',
      tone: 'warning',
      headline: 'Cari Zona Stabil (Plateau), Hindari Parameter Puncak Tunggal yang Rapuh',
      summary: 'Parameter terbaik di masa lalu sering gagal di masa depan jika sedikit perubahan angka langsung membuat performa anjlok drastis.',
      actionPoints: [
        'Selalu verifikasi parameter hasil optimasi menggunakan Walk-Forward Out-of-Sample.',
        'Batasi jumlah parameter yang dioptimalkan (maksimal 2–3 parameter utama).',
      ],
    }),
  },
  '/quant-lab/walk-forward': {
    id: 'quant-wf',
    title: 'Walk-Forward Analysis (Uji Luar Sampel)',
    fungsiSingkat: 'Menguji ketahanan strategi secara bergulir pada data masa depan yang belum pernah dilihat saat optimasi (In-Sample vs Out-of-Sample).',
    cocokUntuk: 'Memastikan strategi benar-benar bisa bertahan di pasar nyata dan bukan hasil kebetulan optimasi.',
    langkahCepat: [
      'Pilih skema jendela Rolling atau Expanding serta rasio In-Sample / Out-of-Sample.',
      'Jalankan uji dan bandingkan performa rata-rata OOS terhadap IS.',
      'Terima strategi hanya jika efisiensi OOS tetap positif dan konsisten lintas periode.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Uji Ketahanan OOS',
      tone: 'info',
      headline: 'Strategi Tangguh Mempertahankan Minimal 50–60% Kinerja di Luar Sampel',
      summary: 'Jika performa Out-of-Sample merosot jauh dari In-Sample, besar kemungkinan strategi terlalu disesuaikan dengan noise historis.',
      actionPoints: [
        'Sederhanakan aturan strategi bila efisiensi Walk-Forward rendah.',
        'Lanjutkan ke Monte Carlo Simulation setelah lolos Walk-Forward.',
      ],
    }),
  },
  '/quant-lab/monte-carlo': {
    id: 'quant-mc',
    title: 'Simulasi Monte Carlo & Risk of Ruin',
    fungsiSingkat: 'Mengacak ribuan urutan hasil transaksi (bootstrap) untuk memperkirakan skenario terbaik, median, terburuk, serta peluang kehabisan modal (Risk of Ruin).',
    cocokUntuk: 'Mengukur seberapa dalam drawdown terburuk yang mungkin terjadi meski strategi Anda menguntungkan.',
    langkahCepat: [
      'Tentukan jumlah simulasi (1.000–10.000 jalur) dan batas kerugian kritis.',
      'Perhatikan kurva persentil bawah (P5/P10) sebagai skenario terburuk realistis.',
      'Kecilkan ukuran posisi per transaksi bila Risk of Ruin masih di atas 1–2%.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Stres Probabilistik',
      tone: 'warning',
      headline: 'Kendalikan Risiko per Trade ≤ 1–2% Modal agar Risk of Ruin Mendekati Nol',
      summary: 'Urutan rugi beruntun (losing streak) pasti terjadi secara statistik; ukuran posisi yang tepat memastikan akun tetap selamat melewatinya.',
      actionPoints: [
        'Jadikan drawdown persentil 95% sebagai acuan cadangan modal dan kesiapan mental.',
        'Bandingkan Risk of Ruin sebelum dan sesudah menurunkan leverage atau ukuran lot.',
      ],
    }),
  },
  '/quant-lab/portfolio': {
    id: 'quant-portfolio',
    title: 'Portfolio Backtesting & Korelasi Multi-Saham',
    fungsiSingkat: 'Menguji performa strategi saat dijalankan bersamaan pada sekelompok saham BEI menggunakan pembobotan Equal Weight, Risk Parity, atau Volatility Targeting.',
    cocokUntuk: 'Melihat manfaat nyata diversifikasi dan batas korelasi pada stabilitas kurva ekuitas.',
    langkahCepat: [
      'Pilih kumpulan saham lintas sektor dan metode pembobotan portofolio.',
      'Jalankan simulasi untuk melihat matriks korelasi dan penurunan drawdown gabungan.',
      'Gunakan Risk Parity bila saham pilihan memiliki tingkat volatilitas yang sangat berbeda.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Efisiensi Diversifikasi',
      tone: 'positive',
      headline: 'Risk Parity Menyeimbangkan Kontribusi Risiko Antar Saham Tenang & Volatil',
      summary: 'Pembobotan sama rata (Equal Weight) sering membuat 1 saham bervolatilitas tinggi mendominasi total risiko portofolio.',
      actionPoints: [
        'Hindari memasukkan beberapa saham dengan korelasi > 0,80 sekaligus bila tujuan Anda mengurangi risiko.',
        'Aktifkan rebalancing berkala untuk mengunci keuntungan secara disiplin.',
      ],
    }),
  },
  '/quant-lab/trade-journal': {
    id: 'quant-trade-journal',
    title: 'Jurnal Transaksi Kuantitatif (MAE/MFE & R-Multiple)',
    fungsiSingkat: 'Membedah setiap pasangan transaksi beli-jual dari hasil backtest untuk melihat seberapa efisien entry, exit, profit terbesar (MFE), dan drawdown transaksi (MAE).',
    cocokUntuk: 'Mencari kebocoran profit—apakah stop-loss terlalu ketat atau take-profit terlalu cepat.',
    langkahCepat: [
      'Inspeksi daftar transaksi pemenang dan pecundang terbesar beserta nilai R-Multiple.',
      'Cek MAE/MFE untuk mengetahui apakah harga sering menyentuh stop-loss sebelum berbalik arah.',
      'Perbaiki aturan exit di Strategy Builder berdasarkan temuan pola distribusi trade.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Audit Eksekusi Trade',
      tone: 'info',
      headline: 'Perbaikan Kecil pada Aturan Exit Sering Berdampak Lebih Besar daripada Mengubah Entry',
      summary: 'Memotong kerugian lebih cepat dan membiarkan pemenang berjalan (R-Multiple > 2R) adalah kunci expectancy positif jangka panjang.',
      actionPoints: [
        'Evaluasi transaksi dengan MFE tinggi yang berakhir rugi — pertimbangkan trailing stop.',
        'Periksa apakah mayoritas kerugian terkonsentrasi pada rezim pasar tertentu.',
      ],
    }),
  },
  '/quant-lab/performance': {
    id: 'quant-performance',
    title: 'Analitik Performa Strategi & Peta Panas Bulanan',
    fungsiSingkat: 'Menampilkan rincian imbal hasil bulanan/tahunan, konsistensi rolling Sharpe, dan atribusi performa strategi dari waktu ke waktu.',
    cocokUntuk: 'Mengecek apakah keuntungan strategi merata setiap tahun atau hanya bergantung pada satu bulan keberuntungan.',
    langkahCepat: [
      'Amati heatmap return bulanan untuk mengidentifikasi pola musiman atau periode kering.',
      'Pantau grafik Rolling Sharpe untuk melihat apakah keunggulan strategi masih terjaga.',
      'Bandingkan konsistensi strategi dengan indeks acuan IHSG.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Evaluasi Konsistensi',
      tone: 'positive',
      headline: 'Konsistensi Return Bulanan Lebih Bernilai daripada Lonjakan Sesaat Berisiko Tinggi',
      summary: 'Strategi yang stabil lintas berbagai tahun pasar jauh lebih mudah dijalankan secara disiplin oleh investor.',
      actionPoints: [
        'Cek apakah ada periode drawdown berkepanjangan (> 6 bulan) yang dapat menguji disiplin eksekusi.',
        'Gabungkan 2 strategi yang memiliki bulan terlemah berbeda untuk menghaluskan kurva ekuitas.',
      ],
    }),
  },
  '/quant-lab/risk': {
    id: 'quant-risk',
    title: 'Analisis Risiko Strategi & Likuiditas BEI',
    fungsiSingkat: 'Menganalisis kurva underwater drawdown, VaR/CVaR strategi, konsentrasi posisi, dan kelayakan likuiditas transaksi di Bursa Efek Indonesia.',
    cocokUntuk: 'Memastikan strategi kuantitatif aman dijalankan dengan kapasitas modal yang Anda miliki.',
    langkahCepat: [
      'Periksa kedalaman dan durasi pemulihan pada grafik Underwater Drawdown.',
      'Cek metrik tail risk (CVaR 99%) dan batas likuiditas harian saham target.',
      'Sesuaikan batas alokasi per emiten agar tidak membebani order book BEI.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Pengaman Modal Quant',
      tone: 'warning',
      headline: 'Perhatikan Durasi Pemulihan Drawdown, Bukan Hanya Kedalamannya',
      summary: 'Penurunan -30% membutuhkan kenaikan +42,9% hanya untuk kembali impas; menjaga batas drawdown tetap dangkal mempercepat compounding.',
      actionPoints: [
        'Pastikan nilai order strategi tidak melebihi 2–5% rata-rata nilai transaksi harian saham BEI.',
        'Terapkan circuit breaker (jeda sementara) jika strategi menembus batas drawdown historisnya.',
      ],
    }),
  },
  '/quant-lab/experiments': {
    id: 'quant-experiments',
    title: 'Perbandingan Eksperimen & Stress Test Strategi',
    fungsiSingkat: 'Membandingkan beberapa hasil uji backtest secara berdampingan untuk memilih strategi dengan keseimbangan imbal hasil dan risiko terbaik.',
    cocokUntuk: 'Menentukan versi strategi mana yang layak dipromosikan ke tahap penggunaan nyata.',
    langkahCepat: [
      'Pilih 2–4 eksperimen strategi yang tersimpan untuk dibandingkan.',
      'Bandingkan Sharpe Ratio, Calmar Ratio, Max Drawdown, dan jumlah transaksi secara objektif.',
      'Pilih strategi pemenang yang paling seimbang, bukan semata return tertinggi.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Seleksi Strategi Objektif',
      tone: 'info',
      headline: 'Pilih Strategi Berdasarkan Rasio Imbal Hasil per Unit Risiko (Sharpe & Calmar)',
      summary: 'Membandingkan eksperimen secara terstruktur mencegah bias memori saat menyempurnakan strategi.',
      actionPoints: [
        'Dokumentasikan hipotesis sebelum setiap uji baru agar tidak terjebak data mining.',
        'Prioritaskan strategi dengan profil drawdown paling terkendali.',
      ],
    }),
  },
  '/quant-lab/market-regime': {
    id: 'quant-regime',
    title: 'Deteksi Rezim Pasar (Market Regime)',
    fungsiSingkat: 'Mengklasifikasikan kondisi pasar saat ini (Bullish Tren, Bearish, Volatilitas Tinggi, atau Sideways) untuk menyesuaikan gaya investasi secara adaptif.',
    cocokUntuk: 'Mengetahui kapan saatnya agresif menambah saham dan kapan saatnya memperbesar porsi kas defensif.',
    langkahCepat: [
      'Cek rezim IHSG saat ini dan tren volatilitas bergulirnya.',
      'Lihat strategi mana yang secara historis paling cocok pada rezim tersebut.',
      'Sesuaikan porsi kas dan ukuran posisi mengikuti tingkat turbulensi pasar.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      const bull = (u.ihsg?.changePct ?? 0) >= 0 && u.breadthPct >= 48;
      return {
        verdictBadge: bull ? 'Rezim Konstruktif' : 'Rezim Hati-Hati',
        tone: bull ? 'positive' : 'warning',
        headline: `IHSG ${formatPct(u.ihsg?.changePct ?? 0)} · Breadth Pasar ${u.breadthPct.toFixed(0)}%`,
        summary: bull
          ? 'Keluasan penguatan saham mendukung eksposur ekuitas terukur pada saham berfundamental dan momentum positif.'
          : 'Kondisi pasar selektif/tertekan menuntut disiplin manajemen kas dan fokus pada saham defensif berdividen solid.',
        actionPoints: [
          'Kurangi ukuran posisi saat volatilitas melonjak agar risiko rupiah portofolio tetap konstan.',
          'Gunakan sinyal pergantian rezim untuk memicu peninjauan ulang alokasi aset.',
        ],
      };
    },
  },
  '/quant-lab/factor-research': {
    id: 'quant-factor',
    title: 'Riset Faktor & Sinyal Multi-Kriteria',
    fungsiSingkat: 'Menguji kekuatan faktor klasik investasi (Value, Quality, Momentum, Low Volatility, Size) lintas saham BEI untuk menemukan pendorong alpha paling konsisten.',
    cocokUntuk: 'Menyusun strategi investasi berbasis faktor sistematis pada universe ratusan emiten BEI.',
    langkahCepat: [
      'Bandingkan skor faktor Value, Quality, dan Momentum antar saham BEI.',
      'Amati sebaran kuartil faktor untuk melihat perbedaan kinerja saham terbaik vs terburuk.',
      'Kombinasikan 2–3 faktor rendah korelasi (mis. Value + Quality + Momentum).',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Alpha Multi-Faktor',
        tone: 'positive',
        headline: `Pemeringkatan Faktor Aktif pada ${u.total} Perusahaan Terbuka BEI`,
        summary: `Menggabungkan faktor Value (PER/PBV murah) dengan Quality (ROE tinggi) secara efektif menyaring ${u.valueQuality.length} saham unggulan sekaligus membuang jebakan nilai (value traps).`,
        actionPoints: [
          'Tambahkan filter Momentum 3–6 bulan agar tidak membeli saham murah yang masih jatuh bebas.',
          'Tinjau ulang peringkat faktor secara berkala setiap kuartal pasca rilis laporan keuangan.',
        ],
      };
    },
  },
  '/derivatives-bonds': {
    id: 'derivatives-bonds',
    title: 'Kalkulator Obligasi SBN & Derivatif Opsi',
    fungsiSingkat: 'Menghitung harga bersih obligasi, Yield to Maturity (YTM), Durasi, Konveksitas, kurva imbal hasil SBN, serta harga wajar & Greeks opsi Black-Scholes.',
    cocokUntuk: 'Membandingkan imbal hasil aman obligasi negara (SBN) terhadap potensi return saham dan memahami risiko suku bunga.',
    langkahCepat: [
      'Masukkan kupon, harga, dan jatuh tempo obligasi SBN untuk mendapatkan YTM & Durasi.',
      'Gunakan kurva SBN sebagai patokan suku bunga bebas risiko (Risk-Free Rate) untuk valuasi saham.',
      'Uji sensitivitas harga obligasi bila suku bunga BI naik atau turun 100 bps.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Patokan Imbal Hasil Aman',
      tone: 'info',
      headline: 'Gunakan Yield SBN 10 Tahun sebagai Standar Minimal Investasi Saham',
      summary: 'Saham mengandung risiko volatilitas lebih tinggi daripada SBN; pastikan potensi imbal hasil tahunan saham pilihan menawarkan premi risiko yang sepadan di atas yield SBN.',
      actionPoints: [
        'Semakin panjang durasi obligasi, semakin sensitif harganya terhadap perubahan suku bunga BI.',
        'Pertimbangkan porsi obligasi/SBN sebagai penyeimbang stabil saat valuasi pasar saham sudah mahal.',
      ],
    }),
  },
  '/academy': {
    id: 'academy',
    title: 'Lab Akademik & Simulasi Interaktif',
    fungsiSingkat: 'Menyediakan ruang eksperimen interaktif konsep teori portofolio modern, Efficient Frontier, dan ekonometrika keuangan secara visual.',
    cocokUntuk: 'Mempraktikkan langsung teori keuangan dengan menggeser parameter dan melihat dampaknya seketika.',
    langkahCepat: [
      'Pilih topik laboratorium (Efficient Frontier, CAPM, Simulasi Probabilitas).',
      'Ubah asumsi return, risiko, dan korelasi untuk melihat pergeseran kurva optimal.',
      'Terapkan prinsip diversifikasi yang dipelajari ke portofolio aktual Anda.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Belajar Lewat Simulasi',
      tone: 'info',
      headline: 'Diversifikasi yang Benar Menurunkan Risiko Tanpa Harus Mengorbankan Return',
      summary: 'Memahami matematika di balik Efficient Frontier membantu investor membangun portofolio rasional dan tahan banting.',
      actionPoints: [
        'Amati bagaimana korelasi rendah antar aset melengkungkan kurva risiko ke arah lebih aman.',
        'Lengkapi pemahaman teori dengan membaca 16 bab Buku Ajar di Modul Pembelajaran.',
      ],
      actionLink: { label: 'Buka Buku Ajar 16 Bab', to: '/learning' },
    }),
  },
  '/decision-hub': {
    id: 'decision-hub',
    title: 'Decision Workspace & Buku Besar Keputusan',
    fungsiSingkat: 'Mencatat keputusan investasi terstruktur, daftar cek kualitas, alasan masuk/keluar, serta memisahkan mana hasil yang berasal dari proses bagus vs sekadar keberuntungan.',
    cocokUntuk: 'Membangun disiplin pengambilan keputusan layaknya komite investasi profesional.',
    langkahCepat: [
      'Buat catatan keputusan sebelum mengeksekusi transaksi penting.',
      'Lengkapi skor keyakinan, risiko utama, dan syarat batal (kill switch).',
      'Lakukan evaluasi pasca-eksekusi untuk memperbaiki kualitas proses keputusan berikutnya.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Komite Keputusan',
      tone: 'info',
      headline: `${ctx.theses.length} Tesis & ${ctx.notes.length} Catatan Riset Siap Dievaluasi`,
      summary: 'Keputusan yang dicatat sebelum hasil diketahui melindungi investor dari bias menjustifikasi kesalahan di kemudian hari (hindsight bias).',
      actionPoints: [
        'Jangan mengeksekusi posisi besar tanpa menuliskan minimal 2 skenario yang dapat menggagalkan tesis.',
        'Tinjau ulang keputusan lama setiap 3 bulan untuk memetakan pola kesalahan berulang.',
      ],
    }),
  },
  '/digital-twin': {
    id: 'digital-twin',
    title: 'Portfolio Digital Twin & Simulasi Skenario',
    fungsiSingkat: 'Membuat kembaran digital dari portofolio aktual Anda untuk menguji dampak penambahan saham baru, perubahan makro, atau guncangan pasar sebelum dilakukan.',
    cocokUntuk: 'Menguji "bagaimana jika" (what-if analysis) tanpa mengubah data transaksi portofolio asli.',
    langkahCepat: [
      'Muat kondisi portofolio aktif ke dalam kembaran digital.',
      'Tambahkan rencana transaksi atau skenario guncangan makro.',
      'Bandingkan profil risiko-imbal hasil sebelum dan sesudah perubahan.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      return {
        verdictBadge: 'Simulasi What-If',
        tone: 'info',
        headline: `Kembaran Digital Aktif · Nilai Dasar ${formatCompactIDR(p.totalValue)}`,
        summary: 'Uji setiap rencana perubahan alokasi pada Digital Twin terlebih dahulu untuk memastikan tidak ada lonjakan korelasi atau konsentrasi tersembunyi.',
        actionPoints: [
          'Bandingkan efek penambahan saham baru terhadap volatilitas total portofolio.',
          'Simpan skenario terbaik sebagai acuan eksekusi bertahap.',
        ],
      };
    },
  },
  '/knowledge-graph': {
    id: 'knowledge-graph',
    title: 'Knowledge Graph Keterkaitan Emiten & Sektor',
    fungsiSingkat: 'Memvisualisasikan jaringan hubungan antara emiten, sektor, pengendali, portofolio, dan potensi penularan risiko (contagion) secara grafis.',
    cocokUntuk: 'Melihat risiko tersembunyi ketika beberapa saham berbeda ternyata berada dalam satu grup usaha atau rantai ekonomi yang sama.',
    langkahCepat: [
      'Arahkan kursor atau klik simpul (node) emiten/sektor untuk melihat seluruh relasinya.',
      'Identifikasi titik pusat konsentrasi (hub) yang terhubung ke banyak posisi Anda.',
      'Gunakan wawasan jaringan untuk menyebar risiko lintas grup konglomerasi dan sektor.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Peta Relasi & Risiko',
      tone: 'info',
      headline: `Memetakan Relasi Emiten, Sektor & Portofolio di Universe ${ctx.stocks.length} Saham`,
      summary: 'Memegang 5 saham berbeda dari grup usaha atau rantai pasok yang sama tetap mengandung risiko terkonsentrasi.',
      actionPoints: [
        'Cek apakah portofolio Anda terlalu terhubung ke satu pengendali atau satu pemicu makro.',
        'Gunakan pemetaan ini sebagai pelengkap analisis korelasi harga.',
      ],
    }),
  },
  '/research-assistant': {
    id: 'research-assistant',
    title: 'Asisten Riset Otonom',
    fungsiSingkat: 'Membantu menyusun ringkasan cepat, perbandingan kompetitor, dan identifikasi risiko emiten secara otomatis dari data pasar dan laporan keuangan terminal.',
    cocokUntuk: 'Mempercepat riset awal (screening mendalam) atas emiten BEI yang baru Anda kenal.',
    langkahCepat: [
      'Pilih emiten BEI dan topik pertanyaan riset.',
      'Tinjau rangkuman temuan terstruktur beserta daftar data pendukungnya.',
      'Verifikasi angka kunci sebelum meneruskannya ke tesis investasi.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Akselerator Riset',
      tone: 'info',
      headline: `Siap Membantu Riset Cepat Lintas ${ctx.stocks.length} Perusahaan Terbuka BEI`,
      summary: 'Asisten otomatis mempersingkat waktu baca data mentah agar Anda bisa lebih fokus pada penilaian kualitas bisnis dan margin of safety.',
      actionPoints: [
        'Gunakan untuk membandingkan 2–3 emiten satu sektor secara cepat.',
        'Simpan poin terpenting langsung ke Jurnal Investasi agar terdokumentasi.',
      ],
    }),
  },
  '/risk-surveillance': {
    id: 'risk-surveillance',
    title: 'Risk Surveillance & Pusat Peringatan Dini',
    fungsiSingkat: 'Memantau secara terus-menerus pelanggaran batas risiko, anomali penurunan harga, dan peringatan aturan portofolio agar respons bisa dilakukan lebih cepat.',
    cocokUntuk: 'Menjaga portofolio tetap dalam koridor aman tanpa harus memelototi layar setiap menit.',
    langkahCepat: [
      'Periksa daftar peringatan aktif berdasarkan tingkat keparahan (Kritis, Waspada, Info).',
      'Atur aturan notifikasi batas penurunan harga atau konsentrasi bobot.',
      'Tindak lanjuti peringatan kritis sebelum kerugian membesar.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: ctx.alertsCount > 0 ? `${ctx.alertsCount} Aturan Pantau Aktif` : 'Siap Dipasang Alert',
      tone: ctx.alertsCount > 0 ? 'positive' : 'warning',
      headline: ctx.alertsCount > 0
        ? `Pengawasan Otomatis Berjalan pada ${ctx.alertsCount} Aturan Peringatan`
        : 'Belum Ada Aturan Alert Harga/Risiko Terpasang',
      summary: 'Sistem peringatan dini menghilangkan ketergantungan pada emosi saat pasar bergerak ekstrem.',
      actionPoints: [
        'Pasang minimal 1 batas peringatan penurunan (drawdown alert) untuk tiap posisi inti portofolio.',
        'Tinjau ulang peringatan yang sering terpicu agar tidak menimbulkan alert fatigue.',
      ],
    }),
  },
  '/model-registry': {
    id: 'model-registry',
    title: 'Registri & Tata Kelola Model Analitik',
    fungsiSingkat: 'Mendata seluruh model matematika, valuasi, risiko, dan kuantitatif di WealthRio beserta versi, status validasi, serta batas penggunaannya.',
    cocokUntuk: 'Memahami transparansi cara kerja setiap rumus dan mengetahui keterbatasan masing-masing model.',
    langkahCepat: [
      'Telusuri katalog model berdasarkan kategori (Valuasi, Risiko, Kuantitatif, Ekonofisika).',
      'Periksa status validasi, asumsi utama, dan risiko kesalahan model.',
      'Gunakan hanya model yang sesuai dengan jenis industri saham yang dianalisis.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Tata Kelola Model',
      tone: 'positive',
      headline: 'Semua Model Keuangan Punya Asumsi — Pahami Batasannya Sebelum Memercayainya',
      summary: 'Registri transparan memastikan tidak ada kotak hitam (black box) dalam keputusan investasi Anda.',
      actionPoints: [
        'Gunakan validasi silang minimal 2 model berbeda (mis. DCF + Relative PBV/PER) untuk keputusan besar.',
        'Periksa catatan keterbatasan tiap model terutama pada emiten rugi atau siklikal.',
      ],
    }),
  },
  '/learning-feedback': {
    id: 'learning-feedback',
    title: 'Orkestrasi & Loop Evaluasi Pembelajaran',
    fungsiSingkat: 'Mengukur akurasi prediksi, kalibrasi keputusan masa lalu, dan umpan balik perbaikan sistem agar kualitas analisis terus meningkat dari waktu ke waktu.',
    cocokUntuk: 'Menilai apakah strategi dan penilaian Anda semakin tajam atau perlu kalibrasi ulang.',
    langkahCepat: [
      'Tinjau ringkasan umpan balik akurasi keputusan dan sinyal historis.',
      'Identifikasi area di mana keyakinan terlalu tinggi dibanding hasil aktual.',
      'Terapkan penyesuaian pada daftar cek keputusan berikutnya.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Perbaikan Berkelanjutan',
      tone: 'info',
      headline: 'Keunggulan Investasi Jangka Panjang Lahir dari Evaluasi Jujur atas Kesalahan',
      summary: 'Menutup siklus umpan balik (feedback loop) mengubah setiap transaksi—baik untung maupun rugi—menjadi aset pengetahuan.',
      actionPoints: [
        'Catat pelajaran utama setiap kali menutup posisi saham.',
        'Kalibrasi ulang bobot sinyal yang terbukti berkinerja rendah di luar sampel.',
      ],
    }),
  },
  '/learning': {
    id: 'learning',
    title: 'Modul Pembelajaran & Buku Ajar Lengkap (16 Bab)',
    fungsiSingkat: 'Berisi buku ajar lengkap ribuan kata yang menjelaskan cara kerja 100% seluruh modul WealthRio, kurikulum 23 modul pasar modal, teori keuangan, glosarium, dan kuis latihan.',
    cocokUntuk: 'Mempelajari seluruh fungsi aplikasi secara terstruktur dari dasar hingga mahir, lengkap dengan studi kasus Rp 1 Miliar.',
    langkahCepat: [
      'Pilih tab Buku Ajar (16 Bab) untuk panduan menyeluruh setiap modul tanpa terkecuali.',
      'Gunakan tab Kurikulum Modul & Kuis untuk menguji pemahaman rumus dan penerapannya di BEI.',
      'Klik tombol "Buka Modul" di tiap bab untuk langsung mempraktikkannya.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: '100% Cakupan Modul',
      tone: 'positive',
      headline: '16 Bab Buku Ajar (~11.000+ Kata) · 23 Modul Kurikulum · 27 Topik Teori',
      summary: 'Seluruh 56+ rute dan mesin komputasi WealthRio terdokumentasi penuh dari arsitektur dasar, valuasi, Smart Money, hingga operasional investasi harian.',
      actionPoints: [
        'Mulai dari Bab 13–16 untuk menguasai Legenda Visual, Direktori 840+ Emiten Tbk, dan Playbook Operasional.',
        'Praktikkan langsung setiap bab menggunakan simulasi portofolio bebas risiko.',
      ],
    }),
  },
  '/visual-legend': {
    id: 'visual-legend',
    title: 'Standar Legenda Visual & Kode Data',
    fungsiSingkat: 'Menjelaskan arti 7 kode warna dan bentuk geometris WealthRio (Hijau = Aktual, Biru = Asumsi, Ungu = Simulasi, Teal = Kuantitatif, Amber = Acuan, Merah = Risiko, Magenta = AI).',
    cocokUntuk: 'Memastikan Anda langsung tahu jenis dan sumber setiap angka di seluruh modul analitik hanya dalam sekali lihat.',
    langkahCepat: [
      'Kenali 7 kombinasi warna + bentuk unik agar mudah dibedakan termasuk oleh pengguna buta warna.',
      'Lihat tabel pemetaan modul untuk mengetahui di mana setiap kode warna diterapkan.',
      'Gunakan kode ini saat membaca grafik dan rekomendasi agar fakta aktual tidak tertukar dengan asumsi.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Transparansi Visual',
      tone: 'positive',
      headline: '7 Warna + 7 Bentuk Geometris Unik Memisahkan Fakta Aktual dari Asumsi & Simulasi',
      summary: 'Standar Meridian v3.0 menghilangkan label teknis mentah dan menggantinya dengan sistem legenda visual yang konsisten, bersih, dan aksesibel.',
      actionPoints: [
        'Utamakan angka Hijau (Aktual) sebagai dasar fakta, lalu evaluasi sensitivitas angka Biru (Asumsi).',
        'Legenda diterapkan secara selektif hanya pada modul analitik agar halaman utilitas tetap bersih.',
      ],
    }),
  },
  '/watchlists': {
    id: 'watchlists',
    title: 'Watchlist & Aturan Peringatan Harga',
    fungsiSingkat: 'Menyimpan daftar saham incaran lengkap dengan harga target beli, catatan singkat, serta aturan notifikasi otomatis ketika harga menyentuh level target.',
    cocokUntuk: 'Memantau kandidat saham unggulan sambil menunggu harga masuk ke area diskon ideal.',
    langkahCepat: [
      'Buat daftar pantauan per tema (mis. Dividen Inti, Diskon Valuasi, Saham Syariah).',
      'Isi target harga beli untuk setiap emiten agar tidak tergoda membeli di harga pucuk.',
      'Pasang alert otomatis agar sistem memberi tahu saat harga target tercapai.',
    ],
    buildStrategicInsight: (ctx) => {
      const totalItems = ctx.watchlists.reduce((sum, w) => sum + w.items.length, 0);
      return {
        verdictBadge: totalItems > 0 ? `${totalItems} Saham Dipantau` : 'Bangun Radar Incaran',
        tone: totalItems > 0 ? 'positive' : 'info',
        headline: `${ctx.watchlists.length} Daftar Watchlist · ${totalItems} Emiten Incaran · ${ctx.alertsCount} Alert Aktif`,
        summary: 'Investor disiplin menyiapkan daftar saham berkualitas jauh hari sebelum pasar terkoreksi, lalu mengeksekusi saat harga menyentuh target.',
        actionPoints: [
          'Batasi watchlist inti pada 10–15 saham terbaik agar fokus riset tetap tajam.',
          'Tambahkan target harga beli berbasis Margin of Safety dari Lab Valuasi.',
        ],
        actionLink: { label: 'Cari Kandidat di 840+ Emiten BEI', to: '/stocks' },
      };
    },
  },
  '/journal': {
    id: 'journal',
    title: 'Jurnal Investasi & Catatan Post-Mortem',
    fungsiSingkat: 'Mencatat tesis investasi, alasan beli/jual, pelajaran dari transaksi berhasil maupun gagal, serta refleksi psikologis secara rapi.',
    cocokUntuk: 'Membangun rekam jejak belajar pribadi agar tidak mengulangi kesalahan investasi yang sama.',
    langkahCepat: [
      'Tulis tesis singkat sebelum membeli saham (mengapa beli, target, dan risiko utama).',
      'Tambahkan catatan perkembangan saat emiten merilis laporan keuangan kuartalan.',
      'Buat evaluasi post-mortem setiap kali sebuah posisi ditutup penuh.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Disiplin Dokumentasi',
      tone: 'info',
      headline: `${ctx.theses.length} Tesis Investasi & ${ctx.notes.length} Catatan Jurnal Tersimpan`,
      summary: 'Menulis alasan keputusan secara eksplisit memaksa pikiran menjadi jernih dan mencegah transaksi impulsif mengikuti keramaian pasar.',
      actionPoints: [
        'Review jurnal setiap akhir bulan untuk mengenali kebiasaan transaksi paling menguntungkan dan paling merugikan.',
        'Tautkan setiap catatan dengan kode emiten BEI agar mudah dicari kembali.',
      ],
    }),
  },
  '/reports': {
    id: 'reports',
    title: 'Pusat Laporan Eksekutif (PDF, Excel & CSV)',
    fungsiSingkat: 'Mengekspor ringkasan portofolio, daftar kepemilikan, buku besar transaksi, dan laporan analitik ke format PDF, Excel (.xlsx), dan CSV siap cetak atau arsip.',
    cocokUntuk: 'Pelaporan berkala, arsip akuntansi pajak tahunan, dan berbagi ringkasan kinerja secara profesional.',
    langkahCepat: [
      'Pilih portofolio aktif dan jenis laporan yang ingin diunduh.',
      'Klik ekspor PDF untuk laporan presentasi atau Excel (.xlsx) untuk olah angka lanjutan.',
      'Simpan arsip laporan rutin setiap akhir kuartal atau tahun buku.',
    ],
    buildStrategicInsight: (ctx) => {
      const p = computePortfolioStats(ctx.activePortfolio);
      return {
        verdictBadge: 'Siap Ekspor Institusional',
        tone: 'positive',
        headline: `Laporan Siap Cetak · ${p.holdingsCount} Posisi & ${p.txCount} Transaksi Tercatat`,
        summary: 'Seluruh ekspor Excel menggunakan generator OOXML native tanpa celah kerentanan pihak ketiga dan angka sinkron 100% dengan buku besar.',
        actionPoints: [
          'Unduh laporan akhir tahun secara rutin untuk memudahkan rekonsiliasi SPT pajak investasi.',
          'Gunakan versi PDF sebagai bahan evaluasi tahunan kinerja portofolio vs IHSG.',
        ],
      };
    },
  },
  '/data-center': {
    id: 'data-center',
    title: 'Pusat Data & Sinkronisasi Pasar',
    fungsiSingkat: 'Memantau status koneksi feed harga BEI, memicu sinkronisasi manual, melihat log pembaruan, serta memeriksa kualitas dan kesegaran data.',
    cocokUntuk: 'Memastikan harga pasar, kurs, dan laporan keuangan terbaru sudah masuk ke terminal lokal.',
    langkahCepat: [
      'Cek waktu sinkronisasi terakhir dan status seluruh penyedia data.',
      'Klik sinkronisasi jika harga belum mencerminkan penutupan sesi bursa terakhir.',
      'Pantau log error bila koneksi internet sempat terputus.',
    ],
    buildStrategicInsight: (ctx) => {
      const u = computeUniverseStats(ctx.stocks, ctx.overview);
      return {
        verdictBadge: 'Sinkronisasi Data',
        tone: 'positive',
        headline: `${u.total} Perusahaan Terbuka BEI Terhubung ke Kolektor Otomatis`,
        summary: `Sumber harga mencakup BEI Full-Market Scanner, Yahoo Finance IDX, Frankfurter ECB FX, dan Open ExchangeRate API.`,
        actionPoints: [
          'Atur interval pembaruan otomatis sesuai kebutuhan di halaman Perusahaan Terbuka.',
          'Buka Data Intelligence Center untuk audit mendalam kualitas dan lineage data.',
        ],
        actionLink: { label: 'Buka Data Intelligence Center', to: '/data-intelligence/overview' },
      };
    },
  },
  '/architecture-workflows': {
    id: 'arch-workflows',
    title: 'Peta Arsitektur & Alur Kerja Sistem',
    fungsiSingkat: 'Menampilkan diagram alur data empat lapisan WealthRio dari antarmuka browser, API Express, mesin kuantitatif Python, hingga penyimpanan data lokal/cloud.',
    cocokUntuk: 'Memahami bagaimana seluruh bagian aplikasi saling terhubung secara transparan dan aman.',
    langkahCepat: [
      'Pilih tab diagram alur (Portofolio, Smart Money, Quant Backtesting, Arsitektur Sistem).',
      'Klik tahapan alur untuk membaca peran tiap komponen dan gerbang validasinya.',
      'Gunakan sebagai referensi teknis saat mengaudit integritas kalkulasi.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Transparansi Sistem',
      tone: 'info',
      headline: 'Arsitektur 4 Lapisan Memisahkan UI, API Tervalidasi, Mesin Python & Data',
      summary: 'Pemisahan lapisan memastikan kalkulasi berat tetap stabil dan rahasia kunci API/PIN terlindungi di sisi server lokal.',
      actionPoints: [
        'Tinjau alur Portfolio Ledger untuk melihat bagaimana XIRR & P/L dijaga tetap deterministik.',
        'Buka System Audit jika ingin menjalankan pemeriksaan kesehatan otomatis.',
      ],
    }),
  },
  '/system-atlas': {
    id: 'system-atlas',
    title: 'Atlas Sistem & Peta Modul Menyeluruh',
    fungsiSingkat: 'Menyajikan peta interaktif seluruh modul, dependensi antar fitur, dan cakupan fungsionalitas WealthRio dalam satu direktori visual.',
    cocokUntuk: 'Menjelajahi fitur-fitur WealthRio yang mungkin belum sempat Anda coba dan melihat keterkaitannya.',
    langkahCepat: [
      'Jelajahi daftar lapisan dan modul utama dari portofolio hingga ekonofisika.',
      'Klik modul mana saja untuk melihat status implementasi dan langsung membuka halamannya.',
      'Gunakan pencarian cepat untuk menemukan fitur tertentu.',
    ],
    buildStrategicInsight: () => ({
      verdictBadge: 'Peta Lengkap Platform',
      tone: 'info',
      headline: '56+ Rute Terintegrasi dari Buku Besar Portofolio hingga Mesin Kuantitatif Python',
      summary: 'Semua modul berbagi satu katalog emiten BEI dan satu buku besar transaksi sehingga angka konsisten di mana pun Anda membukanya.',
      actionPoints: [
        'Gunakan pintasan Ctrl+K (Command Palette) untuk melompat cepat ke modul atau emiten mana pun.',
        'Cek Buku Ajar Bab 16 untuk daftar inventaris lengkap semua rute.',
      ],
    }),
  },
  '/system-audit': {
    id: 'system-audit',
    title: 'Mesin Audit Kesehatan & Integritas Sistem',
    fungsiSingkat: 'Menjalankan pemeriksaan otomatis atas kesehatan API, ketersediaan Python, integritas database, keamanan, serta kelengkapan data pasar.',
    cocokUntuk: 'Mengecek kesiapan seluruh mesin lokal setelah pembaruan aplikasi atau saat mendiagnosis kendala.',
    langkahCepat: [
      'Jalankan pemindaian audit untuk mengecek status semua subsistem.',
      'Tinjau laporan temuan jika ada komponen berstatus peringatan atau luring.',
      'Ikuti saran perbaikan langsung pada kartu diagnostik.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Diagnostik Aktif',
      tone: 'positive',
      headline: `Audit Siap Memeriksa Katalog ${ctx.stocks.length} Emiten, API & Mesin Python`,
      summary: 'Pemeriksaan kesehatan berkala menjamin tidak ada kesalahan diam-diam pada perhitungan portofolio maupun koneksi data.',
      actionPoints: [
        'Pastikan status Python tersedia untuk menjalankan Smart Money, Backtest, dan Auto-Refresh multi-sumber.',
        'Lakukan pencadangan workspace secara berkala melalui menu Pengaturan.',
      ],
    }),
  },
  '/settings': {
    id: 'settings',
    title: 'Pengaturan Terminal, Keamanan PIN & Profil Risiko',
    fungsiSingkat: 'Mengatur tema terang/gelap, biaya broker & pajak default, metode akuntansi biaya, batas risiko portofolio, keamanan kunci PIN, penyedia AI, serta cadangan data.',
    cocokUntuk: 'Menyesuaikan parameter aplikasi agar sesuai 100% dengan akun sekuritas dan profil risiko pribadi Anda.',
    langkahCepat: [
      'Sesuaikan persentase fee beli/jual sekuritas dan pajak dividen pada tab Preferensi.',
      'Tetapkan batas maksimal volatilitas, bobot per saham, dan drawdown di profil risiko.',
      'Atur kunci PIN lokal dan cadangkan data secara rutin agar workspace selalu aman.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Personalisasi Akurat',
      tone: 'positive',
      headline: `Batas Risiko: Saham ≤ ${ctx.settings.riskMaxSingleStockPct}% · Sektor ≤ ${ctx.settings.riskMaxSectorPct}% · Drawdown ≤ ${ctx.settings.riskMaxDrawdownPct}%`,
      summary: `Fee transaksi default saat ini Beli ${ctx.settings.defaultBuyFeePct}% / Jual ${ctx.settings.defaultSellFeePct}%. Menyesuaikan fee sesuai sekuritas Anda membuat hitungan P/L bersih dan backtest jauh lebih realistis.`,
      actionPoints: [
        'Aktifkan pencadangan data lokal/cloud berkala agar riwayat transaksi dan jurnal aman.',
        'Periksa status sinkronisasi PWA dan koneksi engine Python pada bilah navigasi.',
      ],
    }),
  },
  '/quant-lab/qlib-bei': {
    id: 'qlib-bei',
    title: 'Microsoft Qlib AI Quant Lab — Seleksi Manual Emiten BEI',
    fungsiSingkat: 'Mengonversi dan memproses maksimal 50 emiten pilihan manual ke format biner Microsoft Qlib, menjalankan ekstraksi faktor Alpha158/Alpha360, melatih model LightGBM, dan menguji portofolio Top-K Dropout dengan biaya transaksi BEI.',
    cocokUntuk: 'Investor kuantitatif dan analis riset yang ingin mencari faktor alpha harga-volume terbaik serta menguji strategi ranking saham BEI berbasis Machine Learning.',
    langkahCepat: [
      'Pilih 1–50 emiten melalui daftar atau input kode manual.',
      'Klik konversi untuk membangun database biner Qlib hanya dari emiten terpilih, lalu pilih Alpha158 atau Alpha360 dan parameter Top-K.',
      'Jalankan Factor Mining & Backtest untuk melihat kurva ekuitas, faktor paling berpengaruh, dan daftar sinyal saham teratas.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'Qlib AI Siap',
      tone: 'info',
      headline: 'Pipeline Microsoft Qlib Siap untuk Emiten Pilihan (Alpha158/Alpha360 + LightGBM)',
      summary: 'Kombinasi faktor harga-volume Alpha158/Alpha360 dan model LightGBM membantu menyaring emiten BEI berpotensi outperform secara objektif dan terukur.',
      actionPoints: [
        'Pastikan database biner Qlib sudah dikonversi lewat tombol dump_bin.py agar pembacaan fitur Cython berjalan cepat.',
        'Bandingkan Alpha158 (fitur rolling terstruktur) dengan Alpha360 (sekuens 60 hari) pada tab Riwayat Eksperimen untuk memilih model dengan Rank IC dan Sharpe terbaik.',
      ],
    }),
  },
  '/algo-trading': {
    id: 'algo-trading',
    title: 'Autonomous Trading Intelligence — Riset Saham BEI',
    fungsiSingkat: 'Menjalankan screening kuantitatif 6 bucket, audit kualitas data OHLCV, evaluasi sinyal saham berstandar JSON dengan Risk Gate 8 langkah, backtesting Out-of-Sample & Walk-Forward, sandbox paper trading dengan Human Approval Gate, serta AI Quant Stock Analyst.',
    cocokUntuk: 'Riset algoritmik disiplin, pengujian strategi saham bebas look-ahead bias, manajemen risiko berbasis lot & fraksi harga BEI, dan audit keputusan trading.',
    langkahCepat: [
      'Jalankan Stock Screener untuk menyaring emiten likuid BEI ke 6 kategori strategi tanpa rekomendasi beli otomatis.',
      'Pilih emiten pada Analisis & Sinyal Saham untuk melihat chart candlestick, level invalidasi, hasil Risk Gate 8 tahap, dan output JSON terstruktur.',
      'Validasi strategi di Strategi & Backtesting Lab (In-Sample vs Out-of-Sample + biaya BEI) sebelum membuat proposal Paper Trading.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'RESEARCH ONLY · Saham Saja',
      tone: 'info',
      headline: `Pipeline Algoritmik Siap Mengaudit ${ctx.stocks.length} Emiten BEI (Broker Disabled · Live Trading Off)`,
      summary: 'Seluruh sinyal, sizing lot 100 lembar, fraksi harga BEI, biaya transaksi (beli 0,15% / jual+pajak 0,25%), dan Kill Switch berjalan terisolasi dari portofolio utama.',
      actionPoints: [
        'NO TRADE, DATA INSUFFICIENT, dan RISK BLOCKED adalah keputusan sah ketika validasi data atau batas risiko tidak terpenuhi.',
        'Setiap proposal Paper Trading wajib melewati Risk Gate 8 langkah dan persetujuan eksplisit manusia (Human Approval Gate).',
      ],
      actionLink: { label: 'Buka Risk Gate & Kill Switch', to: '/autonomous-trading/risk-governance' },
    }),
  },
  '/econophysics': {
    id: 'econophysics',
    title: 'Econophysics Intelligence — Laboratorium Kompleksitas & Statistik Fisika Saham (BEI)',
    fungsiSingkat: 'Laboratorium riset ilmiah khusus saham BEI untuk menganalisis distribusi return & fat tails, volatility clustering, scaling Hurst (DFA/DMA/R-S), multifraktal MF-DFA + surrogate, entropi, Random Matrix Theory (Marchenko-Pastur), jaringan korelasi dinamis, herding CSAD, rezim & change-point, proxy mikrostruktur Amihud, serta simulasi 6-agen ABM.',
    cocokUntuk: 'Riset struktur pasar, pengukuran kompleksitas & tail risk, deteksi klaster korelasi lintas saham BEI, serta eksperimen in-silico yang dapat direproduksi tanpa sinyal order otomatis.',
    langkahCepat: [
      'Pilih emiten saham BEI pada bilah atas untuk mengaudit kualitas data OHLCV, distribusi fat tails, QQ plot, dan klasterisasi volatilitas.',
      'Eksplorasi tab Scaling/MF-DFA untuk melihat kurva log-log Hurst dan uji surrogate multifraktal, serta tab Korelasi/RMT untuk spektrum Marchenko-Pastur dan jaringan saham.',
      'Gunakan tab Laporan Riset & AI Lab untuk sintesis ilmiah Bagian 12/16/17 atau daftarkan eksperimen reproducible di tab Arsitektur & Tata Kelola.',
    ],
    buildStrategicInsight: (ctx) => ({
      verdictBadge: 'RESEARCH_ONLY · Tanpa Sinyal Order',
      tone: 'info',
      headline: `Laboratorium Ekonofisika Siap Membedah ${ctx.stocks.length} Emiten Saham BEI (Order Book L2: NOT AVAILABLE)`,
      summary: 'Seluruh perhitungan statistik fisika, RMT, jaringan, dan ABM dipisahkan penuh dari Algorithmic Trading. Simulasi ABM diberi label SIMULASI_ABM_BUKAN_DATA_AKTUAL dan tidak pernah memicu order BUY/SELL.',
      actionPoints: [
        'Selalu periksa ketidakpastian sampel, penjelasan alternatif herding/bubble, dan peringatan bahwa korelasi/sentralitas bukan bukti kausalitas.',
        'Ekspor konteks risiko read-only tersedia pada endpoint /api/econophysics/handoff/:ticker dengan tradingSignalIncluded = false.',
      ],
      actionLink: { label: 'Buka Korelasi, RMT & Jaringan', to: '/econophysics/correlation-network' },
    }),
  },
};

export function resolveModuleBrief(pathname: string): ModuleBriefDefinition {
  const clean = (pathname || '/portfolio-office').replace(/\/+$/, '') || '/portfolio-office';

  if (ROUTE_BRIEFS[clean]) return ROUTE_BRIEFS[clean];
  if (
    clean.startsWith('/autonomous-trading') ||
    clean.startsWith('/algo-trading') ||
    clean.startsWith('/quant-studio/algo')
  ) {
    return ROUTE_BRIEFS['/algo-trading'];
  }
  if (clean.startsWith('/market-opportunity')) {
    const tab = clean.split('/')[2] || 'markets';
    if (tab === 'stocks') return ROUTE_BRIEFS['/stocks'] ?? ROUTE_BRIEFS['/markets'];
    if (tab === 'screener') return ROUTE_BRIEFS['/screener'] ?? ROUTE_BRIEFS['/markets'];
    if (tab === 'sectors') return ROUTE_BRIEFS['/sectors'] ?? ROUTE_BRIEFS['/markets'];
    if (tab === 'dividends') return ROUTE_BRIEFS['/dividends'] ?? ROUTE_BRIEFS['/markets'];
    if (tab === 'watchlists') return ROUTE_BRIEFS['/watchlists'] ?? ROUTE_BRIEFS['/markets'];
    return ROUTE_BRIEFS['/markets'];
  }
  if (clean.startsWith('/equity-research')) {
    const tab = clean.split('/')[2] || 'workspace';
    if (tab === 'valuation') return ROUTE_BRIEFS['/valuation'] ?? ROUTE_BRIEFS['/research'];
    if (tab === 'statements') return ROUTE_BRIEFS['/research'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'workbench') return buildResearchWorkbenchBrief('overview');
    return ROUTE_BRIEFS['/stocks/:symbol'] ?? ROUTE_BRIEFS['/research'];
  }
  if (clean.startsWith('/quant-studio')) {
    const tab = clean.split('/')[2] || 'overview';
    if (tab === 'technical') return ROUTE_BRIEFS['/technical'] ?? ROUTE_BRIEFS['/quant-lab'];
    if (tab === 'qlib') return ROUTE_BRIEFS['/quant-lab/qlib-bei'] ?? ROUTE_BRIEFS['/quant-lab'];
    if (tab === 'algo') return ROUTE_BRIEFS['/algo-trading'];
    if (tab === 'econophysics') return ROUTE_BRIEFS['/econophysics'];
    if (tab === 'backtesting') return ROUTE_BRIEFS['/backtest'] ?? ROUTE_BRIEFS['/quant-lab'];
    if (tab === 'fixed-income') return ROUTE_BRIEFS['/derivatives-bonds'] ?? ROUTE_BRIEFS['/quant-lab'];
    return ROUTE_BRIEFS['/quant-lab'] ?? ROUTE_BRIEFS['/dashboard'];
  }
  if (clean.startsWith('/portfolio-office')) {
    const tab = clean.split('/')[2] || 'overview';
    if (tab === 'portfolios') return ROUTE_BRIEFS['/portfolio'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'holdings') return ROUTE_BRIEFS['/holdings'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'transactions') return ROUTE_BRIEFS['/transactions'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'risk') return ROUTE_BRIEFS['/risk'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'simulator') return ROUTE_BRIEFS['/portfolio-simulation'] ?? ROUTE_BRIEFS['/dashboard'];
    return ROUTE_BRIEFS['/dashboard'];
  }
  if (clean.startsWith('/decision-command')) {
    const tab = clean.split('/')[2] || 'decision-hub';
    return ROUTE_BRIEFS[`/${tab}`] ?? ROUTE_BRIEFS['/decision-hub'] ?? ROUTE_BRIEFS['/dashboard'];
  }
  if (clean.startsWith('/governance-center')) {
    const tab = clean.split('/')[2] || 'data-intelligence';
    if (tab === 'data-intelligence') return buildGenericDataIntelligenceBrief('overview');
    if (tab === 'data-ops') return ROUTE_BRIEFS['/data-center'] ?? buildGenericDataIntelligenceBrief('overview');
    if (tab === 'knowledge') return ROUTE_BRIEFS['/learning'] ?? ROUTE_BRIEFS['/academy'] ?? ROUTE_BRIEFS['/dashboard'];
    if (tab === 'architecture') return ROUTE_BRIEFS['/architecture-workflows'] ?? ROUTE_BRIEFS['/system-atlas'];
    return ROUTE_BRIEFS[`/${tab}`] ?? ROUTE_BRIEFS['/system-atlas'] ?? ROUTE_BRIEFS['/dashboard'];
  }

  if (clean.startsWith('/stocks/')) return ROUTE_BRIEFS['/stocks/:symbol'];
  if (clean.startsWith('/portfolio/')) return ROUTE_BRIEFS['/portfolio'];
  if (clean.startsWith('/backtest/')) return ROUTE_BRIEFS['/backtest'];
  if (clean.startsWith('/smart-money-lab/')) return ROUTE_BRIEFS['/smart-money-lab'];
  if (clean.startsWith('/econophysics')) return ROUTE_BRIEFS['/econophysics'];
  if (clean.startsWith('/system-atlas/')) return ROUTE_BRIEFS['/system-atlas'];

  if (clean.startsWith('/data-intelligence')) {
    const sub = clean.split('/')[2] || 'overview';
    return buildGenericDataIntelligenceBrief(sub);
  }
  if (clean.startsWith('/research-workbench')) {
    const sub = clean.split('/')[2] || 'overview';
    return buildResearchWorkbenchBrief(sub);
  }

  return ROUTE_BRIEFS['/dashboard'];
}
