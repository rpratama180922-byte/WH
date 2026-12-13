import type { TextbookChapter } from './systemWorkflowTextbook.ts';

/**
 * Bab 13 s.d. Bab 16 — Perluasan Buku Ajar Komprehensif WealthRio
 * Melengkapi cakupan 100% seluruh modul, submodul, visualisasi keuangan,
 * direktori 840+ perusahaan terbuka BEI, kolektor Python multi-sumber otomatis,
 * dan Sistem Legenda Visual Semantik WealthRio Meridian v3.0.
 */
export const SYSTEM_WORKFLOW_TEXTBOOK_EXPANDED: TextbookChapter[] = [
  {
    id: 'bab-13-legenda-visual-semantik-dan-design-tokens',
    chapterNumber: 13,
    title: 'Bab 13 Modul Legenda Visual Semantik dan Sistem Token Desain WealthRio Meridian v3.0',
    subtitle:
      'Memahami bagaimana penandaan warna-bentuk berbasis standar aksesibilitas WCAG 1.4.1 menggantikan penanda teknis mentah agar setiap angka di layar langsung jelas apakah berasal dari data aktual, asumsi model, simulasi, acuan, risiko, atau sintesis AI.',
    readingMinutes: 14,
    relatedRoute: '/visual-legend',
    relatedRouteLabel: 'Buka Modul Legenda Visual',
    keyTerms: [
      'Legenda Visual Semantik',
      'WealthRio Meridian v3.0',
      'Asumsi Warna Biru',
      'Data Aktual Warna Hijau',
      'WCAG 1.4.1 Warna + Bentuk',
      'Sanitasi Label Antarmuka',
      'Forced Colors Accessibility',
    ],
    leadQuote:
      'Keputusan finansial yang jernih lahir dari antarmuka yang jujur sekaligus tenang: pembaca tidak seharusnya menebak makna kode teknis berkurung atau garis bawah, melainkan cukup melirik legenda warna dan bentuk yang seragam di seluruh modul relevan.',
    sections: [
      {
        id: 'bab-13-mengapa-menghapus-tanda-baca-teknis',
        heading: '13.1 Mengapa Penanda Teknis Mentah Merusak Ergonomi Riset Keuangan',
        paragraphs: [
          'Pada banyak aplikasi analitik tahap awal, informasi penting mengenai asal-usul angka sering kali disisipkan secara mentah langsung di dalam judul kolom tabel, tombol, atau nilai metrik. Contoh klasiknya adalah kemunculan kata berkurung seperti penanda proxy mentah, kode huruf kapital berpenghubung garis bawah (snake case), atau singkatan basis data yang berasal langsung dari kolom SQL maupun enum backend. Meski niat awalnya baik demi transparansi, tumpukan tanda baca teknis semacam itu menciptakan beban kognitif berat bagi investor yang sedang membandingkan puluhan rasio keuangan sekaligus.',
          'Ketika seorang analis melihat tabel yang memuat dua belas kolom angka dengan tambahan label berkurung yang berulang di setiap baris, mata dipaksa menyaring derau teks sebelum otak sempat membaca besaran nilainya. Lebih buruk lagi, penggunaan istilah teknis yang tidak seragam antara satu halaman dengan halaman lain membuat pengguna awam keliru mengira angka estimasi sebagai data bursa langsung, atau sebaliknya meragukan keabsahan data aktual karena tampilannya menyerupai peringatan galat.',
          'WealthRio Meridian v3.0 menyelesaikan persoalan ini melalui dua lapis disiplin antarmuka. Lapis pertama adalah utilitas pembersih label manusiawi (src/lib/displayLabels.ts) yang secara otomatis menerjemahkan seluruh kode internal backend seperti metode biaya rata-rata, nama penyedia data referensi bursa, klasifikasi aliran volume, status keyakinan, kategori tesis, hingga jenis siklus bisnis menjadi istilah Bahasa Indonesia yang bersih tanpa garis bawah maupun tanda kurung teknis. Lapis kedua adalah Sistem Legenda Visual Semantik yang memindahkan metadata asal-usul data menjadi penanda warna dan bentuk geometris yang ringkas, konsisten, dan elegan.',
        ],
        calloutTitle: 'Prinsip Emas Desain Informasi Finansial',
        calloutBody:
          'Pisahkan angka dari metadata statusnya: biarkan angka tampil bersih dengan tipografi tabular sejajar vertikal, sementara sifat epistemik angka tersebut (Aktual, Asumsi, Kuantitatif, Simulasi, Acuan, Risiko, atau Sintesis AI) dikomunikasikan seragam melalui kode warna dan bentuk legenda.',
        technicalStack: [
          'src/lib/displayLabels.ts',
          'src/lib/designTokens.ts',
          'src/components/ui/SemanticLegend.tsx',
          'src/pages/VisualLegendCenterPage.tsx',
        ],
      },
      {
        id: 'bab-13-tujuh-kategori-legenda-warna-bentuk',
        heading: '13.2 Tujuh Kategori Legenda Semantik dan Standar Aksesibilitas WCAG 1.4.1',
        paragraphs: [
          'Salah satu aturan fundamental aksesibilitas web modern (WCAG 1.4.1 Use of Color) menegaskan bahwa informasi atau status penting tidak boleh disampaikan hanya melalui perbedaan warna semata, karena sekitar delapan persen pria memiliki variasi persepsi warna merah-hijau atau biru-kuning. Oleh karena itu, setiap kategori dalam Sistem Legenda Visual WealthRio selalu memadukan tiga sinyal sekaligus: warna token dengan rasio kontras teks minimal 4,5 banding 1, bentuk geometris SVG yang unik, serta label teks singkat dalam Bahasa Indonesia.',
          'Kategori pertama adalah Data Pasar Aktual yang ditandai warna Hijau Zamrud dengan bentuk lingkaran penuh. Setiap kali Anda melihat penanda hijau zamrud, angka tersebut mencerminkan realitas yang benar-benar terjadi di Bursa Efek Indonesia, laporan keuangan teraudit yang telah dipublikasikan, kurs pasar terekonsiliasi, atau catatan transaksi portofolio aktual di buku besar Anda. Kategori kedua adalah Asumsi dan Estimasi Model yang ditandai warna Biru Meridian dengan bentuk belah ketupat. Penanda biru secara tegas memberi tahu pembaca bahwa parameter seperti tingkat diskonto WACC, asumsi pertumbuhan terminal DCF, proyeksi margin tiga laporan, atau skor estimasi aliran volume berbasis OHLCV mengandung unsur asumsi analis atau pendekatan matematis.',
          'Kategori ketiga adalah Indikator Kuantitatif berwarna Teal Sian dengan bentuk segi enam, digunakan untuk metrik turunan matematis seperti RSI, MACD, Piotroski F-Score, eksponen Hurst, entropi Shannon, dan kekuatan relatif sektoral. Kategori keempat adalah Simulasi dan Proyeksi berwarna Ungu Violet dengan bentuk persegi, menandai seluruh keluaran bersyarat seperti jalur Monte Carlo, hasil backtesting historis, uji walk-forward, Digital Twin, dan simulasi portofolio multi-industri. Kategori kelima adalah Acuan dan Indeks berwarna Amber Emas dengan bentuk cincin berongga untuk indeks IHSG, LQ45, kurva imbal hasil SBN referensi, dan batas kebijakan investasi IPS.',
          'Kategori keenam adalah Risiko dan Peringatan berwarna Merah Koral dengan bentuk segitiga, menyoroti eksposur kerugian ekstrem seperti Value at Risk, Expected Shortfall, drawdown mendalam, konsentrasi saham melebihi ambang aman, atau karantina anomali data. Kategori ketujuh adalah Sintesis AI Terverifikasi berwarna Magenta Plum dengan bentuk bintang percikan, yang menandai ringkasan naratif, debat tesis Bull melawan Bear, dan wawasan eksekutif yang dirangkai mesin kecerdasan buatan berdasarkan fakta terukur di basis data WealthRio.',
        ],
        workflowSteps: [
          {
            step: 'Langkah 1 Pindai Bilah Legenda Atas Modul',
            detail: 'Saat membuka modul analitik relevan seperti Lab Valuasi atau Smart Money Lab, perhatikan bilah SemanticLegendBar ringkas di bawah judul halaman.',
          },
          {
            step: 'Langkah 2 Buka Arti Warna Bila Perlu',
            detail: 'Klik tombol disclosure "Arti Warna" untuk melihat penjelasan kontekstual tiap warna khusus untuk modul tersebut tanpa berpindah halaman.',
          },
          {
            step: 'Langkah 3 Telusuri Modul Legenda Terpadu',
            detail: 'Klik tautan "Modul Legenda" menuju /visual-legend untuk menyaring ketujuh kategori warna-bentuk sekaligus melihat peta seluruh modul yang menggunakannya.',
          },
        ],
      },
      {
        id: 'bab-13-arsitektur-token-meridian-v3',
        heading: '13.3 Arsitektur Token Desain WealthRio Meridian v3.0 dan Pemasangan Selektif',
        paragraphs: [
          'Seluruh warna, tipografi, radius sudut, elevasi bayangan, dan seri grafik di WealthRio dikendalikan oleh satu sumber kebenaran token desain bernama WealthRio Meridian v3.0 yang disinkronkan lintas tiga berkas: variabel CSS di src/index.css, cerminan tipe TypeScript di src/lib/designTokens.ts untuk seluruh grafik ECharts dan Recharts, serta spesifikasi standar W3C Design Tokens Community Group di design-system/wealthterminal/tokens.json.',
          'Pada mode terang (Institutional Daylight), kanvas utama memakai alabaster sejuk (#F3F5F8) yang memisahkan kartu putih murni (#FFFFFF) secara tegas tanpa silau berlebihan, dengan tinta utama biru-tinta gelap (#102033) berasio kontras di atas 14 banding 1. Pada mode gelap (Obsidian Terminal), kanvas menggunakan obsidian dalam (#0D1219) dan permukaan kartu slate malam (#161F2C) agar sesi riset malam berjam-jam tetap nyaman di mata. Selain itu, aturan media forced-colors memastikan pengguna mode kontras tinggi sistem operasi tetap melihat batas kartu dan chip legenda dengan jelas.',
          'Satu prinsip desain yang dijaga ketat dalam WealthRio adalah pemasangan legenda secara selektif hanya pada modul-modul relevan. Bilah Legenda Visual hanya ditempatkan pada tiga belas modul analitik yang benar-benar memadukan data aktual, asumsi, kuantitatif, simulasi, acuan, risiko, atau AI — yakni Dasbor Eksekutif, Pasar BEI, Direktori Perusahaan Terbuka, Lab Valuasi, Riset dan AI, Smart Money Lab, Analitik Risiko, Lab Ekonometrika, Strategy Builder, Strategy Library, Physics Surge Engine, Obligasi dan Derivatif, Simulasi Multi-Industri, Research Workbench, Decision Intelligence Hub, dan Data Intelligence Center. Halaman utilitas murni seperti Pengaturan, Jurnal Pribadi, atau Manajemen Profil tidak dibebani bilah legenda agar layar tetap bersih dan berfokus pada tugas inti.',
        ],
        technicalStack: [
          'src/index.css',
          'src/lib/designTokens.ts',
          'design-system/wealthterminal/tokens.json',
          'design-system/wealthterminal/tokens.css',
          'DESIGN.md',
        ],
      },
    ],
    keyTakeaway:
      'WealthRio Meridian v3.0 menyingkirkan kode teknis mentah dan tanda baca mengganggu dari antarmuka, menggantinya dengan tujuh penanda legenda warna-bentuk WCAG 1.4.1 (Hijau Aktual, Biru Asumsi, Teal Kuantitatif, Ungu Simulasi, Amber Acuan, Merah Risiko, Magenta AI) yang dipasang selektif hanya pada modul analitik relevan.',
  },
  {
    id: 'bab-14-direktori-perusahaan-terbuka-python-auto-refresh',
    chapterNumber: 14,
    title: 'Bab 14 Direktori 840+ Perusahaan Terbuka BEI, Kolektor Python Multi-Sumber dan Pembaruan Otomatis',
    subtitle:
      'Menelusuri bagaimana WealthRio menghimpun katalog luas perusahaan terbuka Indonesia lintas sebelas sektor IDX-IC menggunakan kolektor Python multi-sumber serta menjaga kesegaran dataset secara otomatis di latar belakang.',
    readingMinutes: 15,
    relatedRoute: '/stocks',
    relatedRouteLabel: 'Buka Direktori Perusahaan Terbuka',
    keyTerms: [
      'Perusahaan Terbuka Emiten Tbk',
      '11 Sektor IDX-IC',
      'Kolektor Python Multi-Sumber',
      'Yahoo Finance IDX & Fundamentals',
      'Rekonsiliasi Kurs Frankfurter & Open ER-API',
      'Penjadwal Auto-Refresh Dataset',
      'Indeks LQ45, IDX80, Kompas100 & ISSI',
    ],
    leadQuote:
      'Riset pasar modal Indonesia yang serius membutuhkan semesta emiten yang cukup luas untuk membandingkan pesaing lintas industri sekaligus mesin pembaruan otomatis yang menjaga harga, kurs, dan rasio tetap hidup tanpa kerja manual berulang.',
    sections: [
      {
        id: 'bab-14-cakupan-116-emiten-tbk-sebelas-sektor',
        heading: '14.1 Cakupan Katalog 840+ Perusahaan Terbuka Lintas Sebelas Sektor IDX-IC',
        paragraphs: [
          'Salah satu lompatan kapabilitas terbesar WealthRio adalah perluasan katalog semesta saham dari sekadar beberapa saham unggulan menjadi lebih dari seratus enam belas perusahaan terbuka (Emiten Tbk) Bursa Efek Indonesia yang terstruktur rapi pada sebelas sektor klasifikasi resmi IDX Industrial Classification (IDX-IC). Perluasan ini menggabungkan tiga puluh tiga emiten inti bersama delapan puluh tiga perusahaan terbuka tambahan pada berkas src/services/marketData/extendedIdxCompanies.ts yang seluruh angka harga pasar, volume perdagangan tiga puluh hari, volatilitas harian, jumlah saham beredar, serta laporan keuangan tahunannya diperkaya langsung menggunakan kolektor Python multi-sumber.',
          'Pada sektor Keuangan (IDXFIN), katalog tidak hanya berhenti pada empat bank raksasa BUMN dan swasta (BBCA, BBRI, BMRI, BBNI) serta perbankan syariah (BRIS, BTPS), melainkan juga mencakup bank pembangunan daerah berdividen tinggi (BJBR, BJTM), bank swasta menengah terafiliasi grup regional Asia (BNGA, NISP, BDMN, BNLI, BNII, PNBN, MEGA), bank spesialis KPR (BBTN), bank digital (ARTO), hingga perusahaan investasi dan pembiayaan (SRTG, BFIN, ADMF). Kelengkapan ini memungkinkan perbandingan rasio PBV terhadap ROE lintas seluruh spektrum perbankan Indonesia secara objektif.',
          'Demikian pula pada sepuluh sektor lainnya: Energi (ADRO, ITMG, PTBA, PGAS, AKRA, MEDC, HRUM, INDY, BUMI, BYAN, ENRG, ELSA, RAJA, DOID, ABMM, TOBA), Barang Baku (AMMN, ANTM, MDKA, SMGR, INCO, TINS, NCKL, MBMA, BRPT, TPIA, INKP, TKIM, INTP, ESSA, BRMS, AVIA), Infrastruktur dan Telekomunikasi (TLKM, ISAT, JSMR, EXCL, TOWR, TBIG, MTEL, PGEO, BREN, POWR, PTPP, WIKA, ADHI, CMNP), Barang Konsumen Primer (ICBP, INDF, MYOR, UNVR, AMRT, CPIN, JPFA, GGRM, HMSP, CMRY, LSIP, AALI, TAPG, ULTJ), Barang Konsumen Non-Primer (ACES, MAPI, SCMA, ERAA, LPPF, RALS, MNCN, AUTO, MAPA), Perindustrian (ASII, UNTR, ASGR, ARNA, HEXA, IMPC), Kesehatan (KLBF, MIKA, SIDO, HEAL, SILO, TSPC), Properti dan Real Estat (BSDE, PWON, CTRA, SMRA, DMAS, PANI), Teknologi (GOTO, BUKA, EMTK, MTDL, DCII), serta Transportasi dan Logistik (BIRD, ASSA, SMDR, TMAS).',
          'Setiap perusahaan terbuka dilengkapi profil korporasi berbahasa Indonesia, komposisi segmen pendapatan, daftar pemegang saham pengendali dan publik, auditor eksternal, tanggal pencatatan IPO, status papan pencatatan (Papan Utama atau Papan Pengembangan), status Efek Syariah (ISSI dan JII), keanggotaan indeks bergengsi (LQ45, IDX30, IDX80, Kompas100, IDX High Dividend 20), laporan keuangan multi-tahun (Pendapatan, Laba Bruto, Laba Usaha, Laba Bersih, Total Aset, Liabilitas, Ekuitas, Utang Berbunga, Kas, Arus Kas Operasi, Belanja Modal, dan Arus Kas Bebas), serta riwayat dividen tunai.',
        ],
        technicalStack: [
          'src/services/marketData/seedCatalog.ts',
          'src/services/marketData/extendedIdxCompanies.ts',
          'src/pages/MarketPages.tsx',
        ],
      },
      {
        id: 'bab-14-kolektor-python-multi-sumber',
        heading: '14.2 Arsitektur Kolektor Python Multi-Sumber Tanpa Ketergantungan Rapuh',
        paragraphs: [
          'Untuk menjamin dataset perusahaan terbuka dapat diperbarui langsung dari berbagai sumber data publik di komputer lokal maupun lingkungan cloud tanpa gagal akibat hilangnya pustaka eksternal, WealthRio memperkenalkan modul python/idx_multi_source_fetcher.py yang ditulis murni menggunakan pustaka standar Python 3 (urllib, concurrent.futures, ssl, json, statistics, dan datetime). Dengan pemrosesan paralel multi-thread hingga sepuluh pekerja jaringan serentak, kolektor ini mampu menyegarkan harga dan statistik lebih dari seratus emiten BEI dalam hitungan detik.',
          'Kolektor Python tersebut mengintegrasikan empat aliran sumber data independen dalam satu kali orkestrasi. Pertama, Yahoo Finance Chart API dengan mekanisme perpindahan otomatis antara server query1 dan query2 untuk menarik bar OHLCV harian (.JK), harga penutupan terbaru, rentang tertinggi-terendah 52 minggu, rata-rata volume 30 hari, serta indeks acuan IHSG (^JKSE) dan LQ45 (^JKLQ45). Kedua, Yahoo Finance Fundamentals Timeseries API yang mengambil pos-pos utama laporan laba rugi, neraca, arus kas, jumlah saham beredar (annualOrdinarySharesNumber dan annualShareIssued), serta total dividen kas tahunan, lengkap dengan konversi otomatis bila emiten melaporkan keuangan dalam dolar AS (seperti emiten batu bara dan nikel).',
          'Ketiga dan keempat adalah sumber kurs nilai tukar ganda: Frankfurter ECB Reference API serta Open ExchangeRate API. Alih-alih mempercayai satu sumber nilai tukar secara mentah, kolektor Python menarik kurs enam pasangan utama sekaligus terhadap Rupiah (USD/IDR, EUR/IDR, SGD/IDR, JPY/IDR, CNY/IDR, dan MYR/IDR), menghitung nilai tengah terekonsiliasi, lalu mengukur selisih persentase antar-sumber (crossSourceSpreadPct) guna memastikan konsistensi kurs sebelum disimpan ke tabel fx_rates.',
        ],
        calloutTitle: 'Ketangguhan Operasional Berlapis',
        calloutBody:
          'Bila lingkungan pengguna sedang membatasi eksekusi subproses Python atau menghadapi gangguan jaringan sementara, penjadwal server otomatis beralih dengan mulus ke mesin sinkronisasi TypeScript cadangan tanpa memutus ketersediaan data di layar.',
        technicalStack: [
          'python/idx_multi_source_fetcher.py',
          'src/services/marketData/providers.ts',
          'src/services/marketData/validation.ts',
        ],
      },
      {
        id: 'bab-14-penjadwal-auto-refresh-dan-eksplorasi-direktori',
        heading: '14.3 Penjadwal Pembaruan Otomatis Dataset dan Eksplorasi Visual Direktori Tbk',
        paragraphs: [
          'Kesegaran data di WealthRio tidak lagi bergantung sepenuhnya pada tombol manual. Melalui layanan MarketAutoRefreshScheduler di src/services/marketData/autoRefreshScheduler.ts yang aktif seketika saat server Express menyala, sistem menjalankan siklus pembaruan berkala otomatis (bawaan setiap 15 menit, dapat dikonfigurasi mulai 5 hingga 240 menit melalui antarmuka maupun variabel lingkungan MARKET_AUTO_REFRESH_MINUTES). Setiap siklus selesai, harga harian, statistik 52 minggu, kapitalisasi pasar terkini, dan kurs USD/IDR langsung diperbarui secara atomik melalui operasi upsert PostgreSQL/Drizzle, dicatat dalam riwayat audit data_sync_jobs dan data_sync_logs, lalu disiarkan melalui Domain Event Bus (MarketPriceUpdated) agar modul turunan selalu membaca angka paling mutakhir.',
          'Di sisi antarmuka, halaman Perusahaan Terbuka (/stocks) menampilkan panel kendali PublicCompaniesAutoRefreshBar secara langsung di bagian atas halaman. Dari panel tersebut pengguna dapat memantau waktu pembaruan terakhir dan jadwal siklus berikutnya dalam format WIB, melihat status tiap sumber data aktif beserta kurs mata uang terkini, menjeda atau mengubah interval jadwal (5, 15, 30, atau 60 menit), atau memicu penarikan langsung via tombol "Perbarui via Python".',
          'Tepat di bawah panel pembaruan otomatis, WealthRio menyajikan lima metrik ringkasan semesta tersaring, dua grafik analitik interaktif — Distribusi Kapitalisasi Pasar per Sektor IDX-IC dan Peta Sebaran Valuasi PER terhadap Dividend Yield — serta lima tombol preset saringan instan (Semua Emiten, Valuasi Diskon PER <= 13x dan ROE >= 13%, Dividen Tinggi >= 4%, Saham Syariah ISSI, dan Blue-Chip Kapitalisasi >= Rp 50 Triliun). Tabel direktori mendukung pencarian cepat lintas kode, nama PT Tbk, maupun sektor, pengurutan multi-kolom, kolom emiten menempel (sticky) agar tetap terbaca di layar sempit, serta ekspor langsung ke CSV.',
        ],
        workflowSteps: [
          {
            step: 'Tahap 1 Inisiasi Jadwal di Server',
            detail: 'Saat server.ts aktif, marketAutoRefreshScheduler mulai menjadwalkan siklus penarikan berkala ke kolektor Python multi-sumber.',
          },
          {
            step: 'Tahap 2 Penarikan Paralel & Rekonsiliasi',
            detail: 'Skrip Python menarik OHLCV .JK, indeks acuan, dan kurs multi-sumber secara paralel lalu mengembalikan payload JSON terstruktur.',
          },
          {
            step: 'Tahap 3 Upsert Basis Data & Event Bus',
            detail: 'Harga baru, rentang 52 minggu, kapitalisasi pasar, dan kurs diperbarui ke tabel market_prices, market_statistics, dan fx_rates lalu dicatat di data_sync_jobs.',
          },
          {
            step: 'Tahap 4 Pemindaian & Aksi Investor',
            detail: 'Investor memfilter 840+ emiten Tbk memakai preset valuasi diskon atau dividen tinggi lalu membuka detail saham, Lab Valuasi, atau Research Workbench dengan satu klik.',
          },
        ],
        technicalStack: [
          'src/services/marketData/autoRefreshScheduler.ts',
          'src/server/routes/market.ts',
          'src/components/market/PublicCompaniesAutoRefreshBar.tsx',
          'server.ts',
        ],
      },
    ],
    keyTakeaway:
      'Katalog 840+ perusahaan terbuka BEI lintas 11 sektor IDX-IC diperkaya langsung oleh kolektor Python multi-sumber (Yahoo Finance IDX, Fundamentals Timeseries, Frankfurter FX, Open ER-API) dan dijaga kesegarannya secara otomatis melalui penjadwal latar belakang yang dapat dipantau dan dikendalikan dari antarmuka.',
  },
  {
    id: 'bab-15-visualisasi-finance-insight-screener-dan-teknikal',
    chapterNumber: 15,
    title: 'Bab 15 Visualisasi Keuangan Eksekutif, Pusat Insight Multi-Dimensi, Screener dan Analisis Teknikal',
    subtitle:
      'Membedah bagaimana Dasbor mengubah angka mentah menjadi empat grafik finansial berstandar institusi, sepuluh lensa insight otomatis, saringan fundamental Piotroski-Altman-Magic Formula, serta riset faktor dan teknikal.',
    readingMinutes: 15,
    relatedRoute: '/dashboard',
    relatedRouteLabel: 'Buka Dasbor Eksekutif',
    keyTerms: [
      'Jembatan Nilai Ekuitas Waterfall',
      'Peta Kuadran Valuasi PBV vs ROE',
      'Grafik Dual-Axis 11 Sektor IDX-IC',
      'Kurva Underwater Drawdown',
      'Pusat Insight Multi-Dimensi',
      'Piotroski F-Score & Magic Formula',
      'Factor Research & 18+ Indikator Teknikal',
    ],
    leadQuote:
      'Grafik yang hebat bukan sekadar penghias layar, melainkan alat pemampatan kompleksitas: dalam lima detik, sebuah kuadran PBV melawan ROE atau jembatan arus kas mampu menyingkap kebenaran yang tersembunyi di balik seribu baris angka.',
    sections: [
      {
        id: 'bab-15-empat-visualisasi-keuangan-dasbor',
        heading: '15.1 Empat Visualisasi Keuangan Eksekutif pada Dasbor WealthRio',
        paragraphs: [
          'Di atas fondasi ringkasan nilai portofolio, strip KPI enam kolom, dan dek analitik SAP Fiori, Dasbor WealthRio kini dilengkapi rangkaian FinanceInsightsAndVizDeck yang menghadirkan empat visualisasi keuangan berstandar manajer investasi. Visualisasi pertama adalah Jembatan Nilai Ekuitas dan Arus Kas Portofolio (Equity Waterfall Bridge). Grafik air terjun ini menjawab pertanyaan paling mendasar setiap pemilik modal: dari mana tepatnya pertumbuhan atau penurunan kekayaan saya berasal? Batang pertama menampilkan Modal Bersih Disetor, disusul batang kontribusi Laba/Rugi Terealisasi (Realized P/L), batang Pendapatan Dividen Tunai, batang Laba/Rugi Belum Terealisasi (Unrealized P/L), hingga bermuara pada Total Ekuitas saat ini. Dengan satu pandangan, investor tahu apakah kinerjanya ditopang arus dividen yang stabil atau hanya fluktuasi harga sesaat.',
          'Visualisasi kedua adalah Peta Kuadran Valuasi BEI (PBV vs ROE Scatter Quadrant) yang memetakan seluruh emiten dalam katalog 840+ perusahaan terbuka di sumbu mendatar Price-to-Book Value (PBV) dan sumbu tegak Return on Equity (ROE), dengan ukuran gelembung mencerminkan kapitalisasi pasar. Garis putus-putus membelah bidang menjadi empat kuadran strategis (PBV 2,2x dan ROE 14%). Kuadran kiri-atas merupakan zona paling dicari oleh investor nilai berkualitas (Quality Value): perusahaan mencetak profitabilitas ekuitas tinggi di atas 14% namun pasar masih menghargainya murah di bawah 2,2x nilai buku. Seluruh posisi portofolio Anda disorot khusus berwarna Hijau Zamrud sehingga Anda dapat langsung memeriksa apakah kepemilikan Anda terkumpul di zona berkualitas atau justru tergelincir ke zona mahal berimbal hasil rendah. Mengklik titik emiten mana pun langsung memuat inspeksi grafik saham tersebut.',
          'Visualisasi ketiga adalah Perbandingan Keuangan Sebelas Sektor IDX-IC bergaya sumbu ganda (Dual-Axis Bar & Line). Pengguna dapat beralih cepat antara mode "ROE & Dividen" — yang menyandingkan batang rerata ROE tiap sektor bersama garis rerata imbal hasil dividen — dan mode "Kap & Return 1H" untuk melihat bobot kapitalisasi pasar triliunan Rupiah tiap sektor terhadap pergerakan harga hariannya. Visualisasi keempat adalah Profil Underwater Drawdown Portofolio melawan IHSG, sebuah grafik area gunung terbalik yang menampakkan seberapa dalam penurunan portofolio dari puncak historisnya dibandingkan penurunan indeks pasar. Profil ini jauh lebih jujur bagi psikologi investor dibanding sekadar melihat kurva return rata-rata.',
        ],
        technicalStack: [
          'src/components/dashboard/FinanceInsightsAndVizDeck.tsx',
          'src/components/dashboard/FioriExecutiveAnalyticsDeck.tsx',
          'src/pages/DashboardPage.tsx',
        ],
      },
      {
        id: 'bab-15-pusat-insight-multi-dimensi',
        heading: '15.2 Arsitektur Pusat Insight Eksekutif Sepuluh Lensa Otomatis',
        paragraphs: [
          'Banyak investor pemula maupun menengah mengalami kebuntuan ketika berhadapan dengan puluhan grafik: mereka melihat angkanya, tetapi bingung tindakan apa yang perlu diprioritaskan hari ini. Untuk menjembatani celah antara data dan keputusan, WealthRio membangun Pusat Insight Eksekutif Multi-Dimensi yang menghitung ulang secara langsung sepuluh kartu wawasan terukur setiap kali portofolio, harga saham, atau kurs berubah.',
          'Kesepuluh lensa tersebut mencakup: (1) Pemindaian Valuasi Diskon Berkualitas (mencari emiten dengan PER <= 13x, PBV <= 2,8x, dan ROE >= 14% dari 840+ emiten Tbk), (2) Proyeksi Pendapatan Pasif Dividen dalam Rupiah per tahun beserta emiten ber-yield tertinggi di BEI, (3) Diagnostik Konsentrasi Herfindahl-Hirschman Index (HHI) yang memperingatkan otomatis apabila satu saham melampaui 25% atau satu sektor melampaui 45% portofolio, (4) Evaluasi Efisiensi Risiko melalui perbandingan Sharpe Ratio, Beta IHSG, dan volatilitas tahunan terhadap suku bunga acuan SBN, serta (5) Peta Rotasi Sektor dan Market Breadth (jumlah saham naik berbanding turun di seluruh bursa).',
          'Lima lensa pelengkap berikutnya memantau: (6) Peluang Kuartil Bawah 52 Minggu (emiten ber-ROE minimal 10% yang sedang mendekati area support tahunan), (7) Pemimpin Pertumbuhan Laba Bersih di atas 15% YoY, (8) Audit Proporsi Kas RDN (menilai apakah kas terlalu gemuk di atas 25% sehingga menghambat compounding, terlalu tipis di bawah 5%, atau ideal di zona 5%–25%), (9) Perbandingan Kualitas ROE Portofolio melawan rerata seluruh universe BEI, serta (10) Lensa Makro Nilai Tukar USD/IDR dan cakupan emiten Syariah ISSI. Setiap kartu diberi penanda warna Legenda Semantik, dapat disaring menurut kategori (Valuasi, Risiko, Dividen, Sektor, Kualitas, Kas), dan menyertakan tautan satu klik menuju modul eksekusi atau analisis lanjutan yang relevan.',
        ],
        calloutTitle: 'Insight Terukur Bukan Sekadar Opini Umum',
        calloutBody:
          'Seluruh sepuluh kartu insight dihitung secara deterministik dari angka portofolio aktif dan basis data 840+ emiten Tbk, bukan teks statis yang sama bagi setiap pengguna. Setiap klaim selalu menyertakan angka pembuktian serta tombol navigasi langsung ke halaman pendalaman.',
      },
      {
        id: 'bab-15-screener-multifaktor-teknikal-dan-factor-research',
        heading: '15.3 Multi-Factor Screener, Analisis Teknikal 18+ Indikator, dan Factor Research',
        paragraphs: [
          'Setelah menangkap ide awal dari Pusat Insight Dasbor atau Direktori Perusahaan Terbuka, tahap penyaringan ketat dilakukan di Multi-Factor Screener (/screener). Screener WealthRio memadukan tiga kerangka fundamental klasik yang telah teruji puluhan tahun di literatur akademik: Piotroski F-Score (skala 0 hingga 9 yang menilai profitabilitas positif, kualitas arus kas operasi melebihi laba bersih, penurunan rasio utang, peningkatan likuiditas, tidak adanya dilusi saham, kenaikan margin bruto, dan perputaran aset), Altman Z-Score untuk mengukur jarak terhadap risiko kebangkrutan korporasi, serta Magic Formula ala Joel Greenblatt yang memeringkat gabungan Return on Invested Capital (ROIC) dan Earnings Yield.',
          'Satu ketelitian khusus untuk pasar modal Indonesia diterapkan di sini: sistem secara otomatis menonaktifkan perhitungan Altman Z-Score bagi emiten sektor Keuangan dan Perbankan. Mengapa? Karena dalam akuntansi bank, Dana Pihak Ketiga (giro, tabungan, dan deposito nasabah) tercatat sebagai liabilitas, sehingga struktur modal kerja dan rasio utang bank secara alami sangat berbeda dari perusahaan manufaktur dan akan menghasilkan angka Z-Score yang keliru jika dipaksakan.',
          'Bagi penyelarasan waktu masuk dan keluar (timing), modul Analisis Teknikal (/technical) menyediakan grafik interaktif TradingView Lightweight Charts yang dilengkapi delapan belas indikator mulai dari keluarga pengikut tren (SMA, EMA, Ichimoku Cloud, Supertrend, Parabolic SAR, ADX), keluarga momentum dan osilator (RSI, Stochastic, MACD, CCI, Williams %R, ROC), keluarga volatilitas (Bollinger Bands, Keltner Channel, ATR untuk penentuan jarak stop-loss objektif), hingga volume (OBV, VWAP, CMF). Di sisi kuantitatif lintas-saham, halaman Factor & Signal Research (/quant-lab/factor-research) menghitung skor komposit multi-faktor (Value, Quality, Momentum, Low Volatility, Size) lintas seluruh universe BEI sehingga peneliti dapat menguji hipotesis faktor secara sistematis sebelum membawanya ke Backtesting Engine.',
        ],
        technicalStack: [
          'src/pages/ScreenerPage.tsx',
          'src/pages/TechnicalPage.tsx',
          'src/pages/quant/FactorAndSignalsPage.tsx',
          'src/lib/quantIndicators.ts',
        ],
      },
    ],
    keyTakeaway:
      'Kombinasi empat visualisasi keuangan eksekutif, sepuluh lensa insight otomatis, Multi-Factor Screener yang sadar akuntansi perbankan, Analisis Teknikal 18+ indikator, serta Factor Research mempersingkat jarak dari pemindaian 840+ emiten Tbk menuju tesis yang teruji.',
  },
  {
    id: 'bab-16-peta-cakupan-menyeluruh-dan-playbook-institusional',
    chapterNumber: 16,
    title: 'Bab 16 Peta Cakupan 100% Seluruh Modul WealthRio dan Playbook Operasional Investor Institusional',
    subtitle:
      'Menyatukan seluruh sembilan kelompok navigasi, 56+ rute aplikasi, rutinitas berkala, studi kasus portofolio Rp 1 Miliar end-to-end, serta tata kelola desktop Electron dan pembaruan rilis otomatis.',
    readingMinutes: 16,
    relatedRoute: '/system-atlas',
    relatedRouteLabel: 'Buka System Atlas Lengkap',
    keyTerms: [
      'Cakupan 100% Modul WealthRio',
      '9 Kelompok Navigasi Utama',
      'Rutinitas Riset Harian-Kuartalan',
      'Playbook Portofolio Rp 1 Miliar',
      'Electron Desktop Auto-Updater',
      'Disiplin Psikologi & Jurnal',
      'Integrasi Lintas Modul',
    ],
    leadQuote:
      'Keunggulan sejati bukan datang dari memiliki lima puluh fitur yang berjalan sendiri-sendiri, melainkan dari disiplin merangkai seluruh modul tersebut ke dalam satu alur kerja yang dapat diulang dengan tenang di tengah pasar yang bergejolak maupun euforia.',
    sections: [
      {
        id: 'bab-16-inventaris-utuh-sembilan-kelompok-modul',
        heading: '16.1 Inventaris Utuh Sembilan Kelompok Navigasi WealthRio Tanpa Terkecuali',
        paragraphs: [
          'Sebagai penutup buku ajar komprehensif ini, mari kita pastikan setiap satu pun modul di dalam ekosistem WealthRio telah terpeta dengan jelas tanpa ada satu pun rute yang terlewat. Kelompok pertama, Ringkasan dan Portofolio, menaungi Dasbor Eksekutif (/dashboard), Daftar dan Detail Portofolio (/portfolio dan /portfolio/:id), Simulasi Portofolio Multi-Industri (/portfolio-simulation), Kepemilikan Aktif (/holdings), serta Buku Besar Transaksi (/transactions). Kelompok kedua, Pasar dan Emiten BEI, mencakup Pasar BEI dan Makro Global (/markets), Direktori 840+ Perusahaan Terbuka Tbk dengan pembaruan Python otomatis (/stocks serta detail tiap emiten /stocks/:symbol), Multi-Factor Screener (/screener), Dividen dan Aksi Korporasi (/dividends), serta Intelijen Sektor IDX-IC (/sectors).',
          'Kelompok ketiga, Riset dan Kuantitatif, memusatkan sebelas modul analitik inti: Smart Money Lab (/smart-money-lab), Riset dan AI 9-Bagian (/research), Lab Valuasi Multi-Model (/valuation), Analisis Teknikal 18+ Indikator (/technical), Analitik Risiko Euler VaR dan Optimasi (/risk), Backtesting Cepat (/backtest), Lab Ekonometrika Empiris (/quant-lab), Obligasi SBN dan Derivatif Opsi (/derivatives-bonds), Lab Akademik Fama-French (/academy), Modul Pembelajaran Buku Ajar ini (/learning), serta Modul Legenda Visual Semantik (/visual-legend). Kelompok keempat, Intelijen Keputusan Phase 3, menghimpun tujuh modul kecerdasan tingkat lanjut: Decision Workspace & Ledger (/decision-hub), Digital Twin & Skenario (/digital-twin), Knowledge Graph Temporal (/knowledge-graph), Asisten Riset Otonom Berfirewall (/research-assistant), Risk Surveillance & Alert (/risk-surveillance), Model Risk & Registry (/model-registry), serta Orkestrasi & Learning Feedback Loop (/learning-feedback).',
          'Kelompok kelima, Quantitative Lab, menyediakan enam belas ruang kerja sistematis: Physics Surge Engine (/quant-lab/physics-surge), Backtesting Engine (/quant-lab/backtesting), Strategy Builder (/quant-lab/strategy-builder), Strategy Library (/quant-lab/strategy-library), Compare & Stress Experiments (/quant-lab/experiments), Market Regime (/quant-lab/market-regime), Market Data Pipeline (/quant-lab/market-data), Technical Indicators Explorer (/quant-lab/indicators), Parameter Optimization (/quant-lab/optimization), Walk-Forward Validation (/quant-lab/walk-forward), Monte Carlo Simulation (/quant-lab/monte-carlo), Portfolio Backtest (/quant-lab/portfolio), Quant Trade Journal (/quant-lab/trade-journal), Performance Analytics (/quant-lab/performance), Quant Risk Analysis (/quant-lab/risk), serta Factor & Signal Research (/quant-lab/factor-research).',
          'Kelompok keenam, Institutional Data Intelligence Center (/data-intelligence/overview hingga /access-governance), menyediakan tujuh belas submodul tata kelola data mulai dari Data Operations Overview, Source Registry, Provider Management, Financial Statement Repository, Historical OHLCV, Intraday, Corporate Actions, Normalization, Quality & Validation, Reconciliation, Point-in-Time, Lineage, Freshness, Revision History, Import/Export, Backup & Recovery, hingga Access Governance. Kelompok ketujuh, Institutional Research Workbench (/research-workbench/overview hingga /archive), menyatukan dua puluh submodul analis ekuitas dari Overview, Company Workspace, Profile, Business Model, Segments, Industry & Peers, Governance, Financials, Earnings Quality, Fundamental Score, Forecasting, Valuation, Scenarios, Thesis, Bull/Bear Debate, Evidence Manager, Catalysts & Risks, Version Control, Analyst Report, hingga Archive. Akhirnya, Kelompok kedelapan (Arsitektur & Sistem: System Atlas /system-atlas dan Arsitektur & Workflow /architecture-workflows) bersama Kelompok kesembilan (Alat & Operasi: Watchlist & Alert /watchlists, Jurnal Investasi /journal, Pusat Laporan /reports, Operasi Data /data-center, System Audit UWSAE /system-audit, serta Pengaturan PIN, AI & Backup /settings) melengkapi 100% seluruh peta WealthRio.',
        ],
        technicalStack: [
          'src/App.tsx',
          'src/components/layout/TerminalShell.tsx',
          'src/pages/SystemAtlasPage.tsx',
        ],
      },
      {
        id: 'bab-16-rutinitas-operasional-harian-hingga-kuartalan',
        heading: '16.2 Rutinitas Operasional Harian, Mingguan, Bulanan dan Kuartalan',
        paragraphs: [
          'Agar tidak terjebak menatap pergerakan harga menit demi menit yang memicu keputusan impulsif, investor institusional menerapkan irama kerja terjadwal. Pada rutinitas harian (10 hingga 15 menit setelah penutupan sesi BEI pukul 16:00 WIB), buka Dasbor Eksekutif (/dashboard) untuk memeriksa status kesegaran data otomatis Python, baca sepuluh kartu Pusat Insight Multi-Dimensi, tinjau apakah ada peringatan konsentrasi atau drawdown merah, lalu cek daftar Watchlist & Alert (/watchlists) dan berita katalis di Smart Money Lab (/smart-money-lab).',
          'Pada rutinitas mingguan (akhir pekan selama 45 menit), kunjungi Pasar BEI (/markets) dan Intelijen Sektor (/sectors) untuk membaca rotasi sebelas sektor IDX-IC dan Market Breadth. Lanjutkan ke Direktori Perusahaan Terbuka (/stocks) dengan preset Valuasi Diskon atau Dividen Tinggi untuk memperbarui daftar kandidat pantauan, lalu jalankan pemindaian singkat di Physics Surge Engine (/quant-lab/physics-surge) atau Factor Research (/quant-lab/factor-research) guna melihat apakah kandidat berfundamental sehat mulai didukung momentum dan likuiditas.',
          'Pada rutinitas bulanan, catat seluruh transaksi beli, jual, setoran RDN, dan penerimaan dividen di Buku Besar (/transactions), lalu audit kesehatan portofolio melalui Analitik Risiko (/risk) dan X-Ray Konsentrasi: periksa Euler Component VaR, hari keluar likuiditas 10% ADV, serta kepatuhan batas IPS. Catat pelajaran psikologis di Jurnal Investasi (/journal) setiap kali Anda merasa tergoda melanggar rencana awal. Pada rutinitas kuartalan setelah emiten merilis laporan keuangan resmi, buka Institutional Research Workbench (/research-workbench/workspace) dan Lab Valuasi (/valuation) untuk memutakhirkan model tiga laporan keuangan, memperbarui tesis di Decision Hub (/decision-hub), menyimulasikan perubahan bobot di Digital Twin (/digital-twin), mencetak laporan komite di Pusat Laporan (/reports), dan mencadangkan seluruh arsip ke Google Drive Cloud melalui Pengaturan (/settings).',
        ],
        workflowSteps: [
          {
            step: 'Harian (15 Menit)',
            detail: 'Cek Dasbor, Pusat Insight 10-Lensa, status Auto-Refresh Python, Watchlist Alert, dan katalis berita Smart Money Lab.',
          },
          {
            step: 'Mingguan (45 Menit)',
            detail: 'Evaluasi rotasi 11 sektor IDX-IC, preset 840+ Emiten Tbk, Multi-Factor Screener, dan kalibrasi momentum teknikal.',
          },
          {
            step: 'Bulanan (1 Jam)',
            detail: 'Rekonsiliasi buku besar transaksi, audit Euler Component VaR & IPS, tinjauan Jurnal Investasi, serta uji backtest strategi.',
          },
          {
            step: 'Kuartalan (2 Jam)',
            detail: 'Perbarui valuasi DCF/DDM, debat Bull vs Bear di Research Workbench, simulasi Digital Twin, ekspor Laporan PDF/Excel, dan Backup Google Drive.',
          },
        ],
      },
      {
        id: 'bab-16-playbook-studi-kasus-dan-desktop-electron',
        heading: '16.3 Playbook Studi Kasus Rp 1 Miliar serta Tata Kelola Desktop Electron & Pembaruan Rilis',
        paragraphs: [
          'Bayangkan Anda diberi mandat mengelola dana awal Rp 1.000.000.000 di Bursa Efek Indonesia dengan target pertumbuhan majemuk di atas inflasi dan IHSG sambil membatasi Max Drawdown maksimal 20% serta bobot maksimal 20% per emiten dan 40% per sektor. Langkah pertama adalah membuat workspace khusus yang terkunci PIN di WealthRio, lalu merancang kerangka alokasi awal di Simulasi Portofolio Multi-Industri (/portfolio-simulation) — misalnya memadukan inti Perbankan CASA kuat dan BPD berdividen tinggi (BBCA, BMRI, BNGA), Telekomunikasi & Infrastruktur Energi Terbarukan (TLKM, TOWR, PGEO), Konsumen Primer & Kesehatan defensif (ICBP, AMRT, SIDO, MIKA), serta eksposur selektif Energi/Komoditas (ADRO, MEDC, INCO) dengan penyangga kas RDN 12% atau Obligasi SBN yang dievaluasi durasinya di modul Obligasi (/derivatives-bonds).',
          'Langkah kedua adalah memvalidasi setiap emiten kandidat di Lab Valuasi (/valuation) dan Research Workbench (/research-workbench/thesis) dengan disiplin Legenda Visual: pastikan fakta historis (Hijau) dipisahkan jelas dari asumsi pertumbuhan WACC/DCF Anda (Biru) dan rentang sensitivitas skenario (Ungu). Langkah ketiga adalah menguji ketahanan gabungan portofolio di Analitik Risiko (/risk) memakai Black-Litterman atau Risk Parity, serta menjalankan uji stres guncangan pasar minus 20% dan lonjakan kurs USD/IDR di Digital Twin (/digital-twin). Sebelum mengeksekusi transaksi perdana di Buku Besar (/transactions), dokumentasikan alasan masuk, target harga, dan syarat batal tesis di Decision Ledger (/decision-hub) agar kelak Learning Loop (/learning-feedback) dapat mengkalibrasi ketajaman keputusan Anda secara objektif.',
          'Akhirnya, bagi pengguna aplikasi desktop WealthRio berbasis Electron, seluruh ekosistem React, server API Express lokal, mesin kuantitatif Python, dan penjadwal pembaruan dataset berjalan menyatu di perangkat Anda. Modul DesktopBridge dan UpdateCenterModal di pojok aplikasi memantau rilis terbaru dari repositori GitHub resmi secara otomatis, mengunduh pembaruan dengan verifikasi integritas, tanpa pernah menyentuh atau menghapus basis data portofolio maupun skema PostgreSQL Anda. Dengan menggabungkan keamanan PIN, cadangan Google Drive ber-hash SHA-256, audit mandiri UWSAE (/system-audit), serta penguasaan seluruh enam belas bab buku ajar ini, Anda telah memiliki standar kerja riset dan pengelolaan kekayaan setara meja investasi institusional.',
        ],
        technicalStack: [
          'electron/main.js',
          'src/components/desktop/UpdateCenterModal.tsx',
          'src/components/security/PinGate.tsx',
          'src/components/settings/GoogleDriveBackupPanel.tsx',
          'src/pages/SystemAuditEnginePage.tsx',
        ],
      },
    ],
    keyTakeaway:
      'Enam belas bab buku ajar ini mencakup 100% seluruh 56+ rute dan 9 kelompok navigasi WealthRio tanpa terkecuali, dilengkapi playbook rutinitas harian hingga kuartalan serta studi kasus pengelolaan portofolio Rp 1 Miliar secara terukur dan disiplin.',
  },
];
