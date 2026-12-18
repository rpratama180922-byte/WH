import type { TextbookChapter } from './systemWorkflowTextbook.ts';

/**
 * Bab 17-21 — Buku Ajar Akademik & Logika Berpikir (perluasan mendalam)
 * Referensi buku/artikel nyata dicantumkan untuk konteks belajar (bukan klaim afiliasi).
 * Konten ini bersifat edukasi umum, bukan rekomendasi investasi personal.
 */
export const SYSTEM_WORKFLOW_TEXTBOOK_ACADEMIC: TextbookChapter[] = [
  {
    "id": "bab-17-logika-berpikir-investasi",
    "chapterNumber": 17,
    "title": "Bab 17 Kerangka Logika Berpikir Investasi: Dari Premis ke Keputusan",
    "subtitle": "Membangun kebiasaan berpikir jernih dengan rantai premis-bukti-kesimpulan, membedakan korelasi dan kausalitas, serta memakai peta modul WealthRio sebagai laboratorium logika.",
    "readingMinutes": 22,
    "relatedRoute": "/learning",
    "relatedRouteLabel": "Buka Learning Hub",
    "keyTerms": [
      "Logic Thinking",
      "Premis dan Kesimpulan",
      "Korelasi vs Kausalitas",
      "Second-Order Thinking",
      "Inversion",
      "Decision Journal",
      "Probabilitas"
    ],
    "leadQuote": "Investor yang bertahan lama bukan yang paling sering benar, melainkan yang paling jelas alasan berpikirnya sehingga kesalahan bisa diperbaiki.",
    "sections": [
      {
        "id": "bab-17-1-rantai-logika",
        "heading": "17.1 Rantai Logika: Premis, Bukti, Kesimpulan, Keputusan",
        "paragraphs": [
          "Setiap keputusan investasi yang baik dapat ditulis sebagai rantai logika sederhana. Premis adalah pernyataan awal yang kita anggap relevan. Bukti adalah data yang menguji premis itu. Kesimpulan adalah penilaian sementara setelah bukti ditimbang. Keputusan adalah tindakan yang diambil dengan ukuran risiko yang sadar. Jika salah satu mata rantai ini hilang, keputusan mudah berubah menjadi tebakan yang terasa meyakinkan padahal rapuh.",
          "Contoh praktis di WealthRio: premisnya adalah \"emiten A layak dibeli karena labanya tumbuh\". Buktinya harus diperiksa di modul Financials dan Valuation. Apakah laba tumbuh karena penjualan naik, atau hanya karena keuntungan non-operasional satu kali. Apakah arus kas operasi ikut naik. Apakah margin membaik. Kesimpulannya mungkin \"kualitas laba belum cukup kuat\". Keputusannya bisa \"tunggu bukti dua kuartal lagi\" bukan langsung membeli. Rantai ini sederhana, tetapi memaksa kita bergerak dari opini ke verifikasi.",
          "Buku Daniel Kahneman, Thinking, Fast and Slow (Farrar, Straus and Giroux, 2011), menjelaskan bahwa manusia mudah memakai Sistem 1 yang cepat dan intuitif. Logika investasi yang ditulis memperlambat kita ke Sistem 2 yang analitis. Di terminal, kebiasaan menulis premis sebelum klik beli adalah cara praktis melawan bias spontan.",
          "Howard Marks dalam The Most Important Thing (Columbia Business School Publishing, 2011) menekankan second-level thinking. Bukan hanya \"perusahaan bagus, beli\", tetapi \"apa ekspektasi pasar sudah mencerminkan kualitas ini, dan apa yang bisa salah\". Rantai logika membantu kita sampai ke level kedua karena ia memaksa pertanyaan tandingan.",
          "Latihan harian: untuk satu ide saham, tulis satu premis, dua bukti pendukung, satu bukti penyangkal, satu kesimpulan, dan satu aturan keluar. Format ini bisa disimpan ke Jurnal Investasi agar keputusan bisa diaudit di masa depan. Audit bukan untuk menyalahkan diri, tetapi untuk memperbaiki proses.",
          "Logika yang baik juga mengenali batas informasi. Jika data belum lengkap, kesimpulan harus diberi label sementara. Di WealthRio, label provenance dan confidence membantu membedakan fakta, asumsi, dan simulasi. Keputusan yang matang menyebutkan apa yang belum diketahui."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Jika premis salah, kesimpulan bisa salah. Jika bukti lemah, keyakinan harus turun. Jika risiko besar, ukuran posisi harus kecil."
      },
      {
        "id": "bab-17-2-korelasi-kausalitas",
        "heading": "17.2 Membedakan Korelasi dan Kausalitas",
        "paragraphs": [
          "Korelasi berarti dua hal bergerak bersama. Kausalitas berarti satu hal menyebabkan hal lain. Kesalahan umum investor adalah melihat dua grafik naik bersamaan lalu menyimpulkan sebab-akibat. Di pasar, banyak variabel bergerak bersama karena faktor ketiga seperti likuiditas, siklus komoditas, atau sentimen risiko global.",
          "Contoh: harga saham komoditas naik saat dolar melemah. Apakah dolar melemah selalu menyebabkan saham itu naik. Tidak selalu. Bisa jadi harga komoditas global naik lebih dulu, lalu keduanya bergerak. Modul Multi-Industry dan Macro membantu memisahkan variabel: cek harga komoditas, kurs, suku bunga, dan arus dana sebelum menyimpulkan sebab.",
          "Judea Pearl dan Dana Mackenzie dalam The Book of Why (Basic Books, 2018) mengingatkan bahwa data saja tidak cukup tanpa model sebab-akibat. Untuk investor ritel, versi sederhananya adalah: tanyakan \"apa mekanismenya\" dan \"apa variabel perantaranya\". Jika mekanisme tidak bisa dijelaskan, perlakukan hubungan itu sebagai hipotesis, bukan kebenaran.",
          "Uji sederhana: apakah hubungan tetap muncul di periode berbeda. Apakah masuk akal secara ekonomi. Apakah ada penjelasan alternatif. Jika tiga jawaban ini lemah, jangan gunakan korelasi sebagai dasar ukuran posisi besar. Hubungan yang rapuh sering pecah tepat saat paling dibutuhkan.",
          "Di WealthRio, gunakan Price Lab untuk melihat ko-pergerakan, Financials untuk mekanisme bisnis, dan News/Risk untuk peristiwa pemicu. Keputusan baru diambil saat mekanisme dan data searah. Bila tidak searah, turunkan ukuran taruhan atau tunggu bukti tambahan.",
          "Kesalahan kausalitas juga muncul saat membaca berita. Berita menjelaskan pergerakan harga setelah kejadian, tetapi penjelasan itu bisa sekadar cerita yang rapi. Selalu cek apakah pasar sudah bereaksi sebelum berita, atau apakah ada aliran dana yang lebih dulu terlihat."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Bersama belum tentu menyebabkan. Selalu cari mekanisme, bukan hanya pola."
      },
      {
        "id": "bab-17-3-inversion",
        "heading": "17.3 Berpikir Terbalik (Inversion) dan Margin of Safety",
        "paragraphs": [
          "Charlie Munger mempopulerkan inversion: alih-alih hanya bertanya bagaimana investasi ini sukses, tanyakan juga bagaimana investasi ini gagal. Pendekatan ini menurunkan overconfidence karena memaksa kita melihat jalur kerugian. Pertanyaan \"apa yang bisa salah\" sering lebih berguna daripada daftar alasan optimistis.",
          "Di modul Valuation, inversion berarti menguji asumsi DCF. Apa yang terjadi jika pertumbuhan turun 3 persen, margin turun 2 persen, atau WACC naik 1 persen. Di modul Portfolio, inversion berarti bertanya saham apa yang paling merusak jika salah. Di modul Risk, inversion berarti melihat skenario drawdown terburuk dan dampaknya ke total kekayaan.",
          "Benjamin Graham dalam The Intelligent Investor (Harper & Brothers, 1949) memperkenalkan margin of safety: membeli dengan jarak aman antara nilai intrinsik dan harga. Logikanya sederhana: estimasi bisa salah, maka kita butuh bantalan. Bantalan bukan tanda takut, tetapi pengakuan bahwa masa depan tidak pasti.",
          "Inversion juga berlaku untuk proses. Jika hasil backtest sangat bagus, tanyakan apakah ada look-ahead bias. Jika AI memberi ringkasan bullish, tanyakan data mana yang tidak dipakai. Jika portofolio naik, tanyakan apakah karena skill atau karena pasar sedang naik. Pertanyaan ini menjaga ego tetap kecil.",
          "Checklist inversion WealthRio: pertama, tulis tiga penyebab tesis gagal. Kedua, tentukan satu indikator yang membatalkan tesis. Ketiga, tetapkan batas rugi atau posisi maksimum. Keempat, tentukan bukti baru yang harus dipantau. Checklist ini membuat keputusan lebih tenang saat harga bergerak cepat.",
          "Inversion tidak membuat kita lumpuh. Justru ia membantu memilih risiko yang layak diambil. Setelah risiko gagal dipahami, kita bisa memutuskan apakah imbal hasilnya sepadan."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Jangan hanya cari alasan membeli. Cari alasan untuk tidak membeli, lalu timbang mana yang lebih kuat buktinya."
      },
      {
        "id": "bab-17-4-expected-value",
        "heading": "17.4 Probabilitas, Nilai Harapan, dan Ukuran Keyakinan",
        "paragraphs": [
          "Keputusan investasi bukan soal benar atau salah tunggal, tetapi soal probabilitas dan dampak. Nilai harapan sederhana: peluang untung dikali besar untung dikurangi peluang rugi dikali besar rugi. Ide dengan peluang menang sedang bisa menarik jika kerugiannya terkendali dan imbal hasilnya asimetris.",
          "Annie Duke dalam Thinking in Bets (Portfolio/Penguin, 2018) mengajarkan memisahkan kualitas keputusan dari hasil jangka pendek. Keputusan baik bisa menghasilkan rugi sementara, dan keputusan buruk bisa untung sementara. Karena itu jurnal keputusan harus mencatat alasan, probabilitas, dan ukuran posisi, bukan hanya hasil akhir.",
          "Di WealthRio, probabilitas bisa didekati dari beberapa sudut: valuasi (margin of safety), kualitas fundamental (Piotroski/Altman), momentum (trend/volume), dan risiko (VaR/drawdown). Tidak ada satu angka probabilitas ajaib. Yang penting adalah konsistensi bobot bukti dan kesediaan merevisi saat bukti berubah.",
          "Ukuran posisi adalah bagian dari logika. Jika keyakinan 55 persen dan ketidakpastian tinggi, posisi kecil itu rasional. Jika keyakinan tinggi tetapi risiko ekor besar, posisi tetap perlu dibatasi. Ini sejalan dengan prinsip Kelly sizing yang dibahas di modul Quant/Risk, tetapi versi sederhananya adalah: makin rapuh bukti, makin kecil taruhan.",
          "Gunakan bahasa probabilitas di catatan: kemungkinan besar, sedang, rendah, disertai pemicu yang mengubah probabilitas. Bahasa ini membuat diskusi tesis lebih dewasa daripada bahasa pasti. Ia juga mengurangi rasa malu saat mengubah pandangan karena sejak awal keputusan diakui sebagai probabilistik.",
          "Hasil buruk bukan selalu berarti proses buruk. Hasil baik juga bukan selalu berarti proses baik. Evaluasi proses membantu kita belajar tanpa menjadi terlalu keras atau terlalu puas."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Tanya: seberapa mungkin benar, seberapa besar untungnya, seberapa besar ruginya, dan seberapa tahan saya jika salah."
      },
      {
        "id": "bab-17-5-peta-modul",
        "heading": "17.5 Memakai Modul WealthRio sebagai Laboratorium Logika",
        "paragraphs": [
          "Setiap modul WealthRio bisa dipetakan ke langkah logika. Data Intelligence menjawab apakah datanya bisa dipercaya. Financials menjawab apa fakta bisnisnya. Valuation menjawab berapa harga wajar dan asumsi apa yang dipakai. Price/Quant menjawab bagaimana perilaku harga dan risiko. Portfolio menjawab apa dampaknya ke total kekayaan. Journal menjawab apa yang saya pelajari.",
          "Peta ini mencegah lompatan logika. Banyak kesalahan terjadi karena langsung lompat dari harga naik ke kesimpulan beli. Dengan peta modul, Anda bisa memaksa urutan: data benar, bisnis dipahami, valuasi masuk akal, risiko cocok, baru keputusan. Urutan ini tidak kaku, tetapi melindungi dari impuls.",
          "Modul Learning Hub adalah tempat menyatukan semua itu. Buku ajar memberi konsep, latihan memberi umpan balik, capstone memaksa integrasi. Tujuannya bukan menghafal istilah, tetapi membentuk kebiasaan berpikir yang bisa dipakai ulang di saham, sektor, dan siklus yang berbeda.",
          "Saat memakai AI Research Assistant, perlakukan output sebagai draf yang harus diuji. AI membantu merangkum, tetapi rantai logika tetap milik pengguna. Periksa angka penting ke modul sumber sebelum percaya kesimpulan naratif. Ini sesuai prinsip verifiability di WealthRio.",
          "Siklus belajar yang sehat: baca konsep, lihat contoh di data BEI, tulis keputusan kecil, ukur hasil, perbaiki aturan. Siklus ini pelan tetapi memadatkan kemampuan. Kualitas datang dari pengulangan yang sadar.",
          "Buat template pribadi: premis, bukti, bantahan, valuasi, risiko, ukuran posisi, pemicu keluar, dan pelajaran. Template sederhana ini membuat semua modul terasa terhubung."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Modul bukan sekadar menu. Modul adalah urutan pertanyaan: data benar? bisnis kuat? harga masuk akal? risiko terkendali? keputusan apa?"
      }
    ],
    "keyTakeaway": "Berpikir investasi yang kuat adalah proses menulis premis, menguji bukti, memisahkan korelasi dari kausalitas, memakai inversion, dan mengukur probabilitas sebelum menentukan ukuran keputusan."
  },
  {
    "id": "bab-18-literatur-valuasi",
    "chapterNumber": 18,
    "title": "Bab 18 Valuasi dan Fundamental: Literatur Klasik sampai Praktik BEI",
    "subtitle": "Menghubungkan konsep Graham, Buffett, Damodaran, dan laporan keuangan ke modul Financials/Valuation WealthRio dengan logika sederhana.",
    "readingMinutes": 24,
    "relatedRoute": "/valuation",
    "relatedRouteLabel": "Buka Valuation Lab",
    "keyTerms": [
      "Intrinsic Value",
      "Margin of Safety",
      "DCF",
      "WACC",
      "FCFF/FCFE",
      "Relative Valuation",
      "Damodaran",
      "Graham",
      "Penman"
    ],
    "leadQuote": "Nilai intrinsik adalah estimasi, bukan fakta; tugas analis adalah membuat estimasi itu disiplin, dapat diuji, dan punya bantalan kesalahan.",
    "sections": [
      {
        "id": "bab-18-1-graham",
        "heading": "18.1 Benjamin Graham: Nilai, Harga, dan Margin of Safety",
        "paragraphs": [
          "Benjamin Graham dan David Dodd meletakkan dasar investasi nilai dalam Security Analysis (1934) dan The Intelligent Investor (1949). Ide utamanya sederhana: harga pasar adalah apa yang Anda bayar, nilai intrinsik adalah perkiraan nilai bisnis. Pasar bisa emosional dalam jangka pendek, tetapi keputusan beli yang baik butuh selisih aman antara harga dan nilai.",
          "Margin of safety adalah konsep paling praktis untuk pemula. Jika Anda memperkirakan nilai wajar Rp1.000 tetapi membeli di Rp980, kesalahan kecil membuat Anda rugi. Jika membeli di Rp700, Anda punya bantalan terhadap kesalahan estimasi, siklus bisnis, atau kejutan buruk. WealthRio menampilkan ini sebagai diskon atau premium terhadap fair value sehingga logika Graham menjadi terlihat.",
          "Graham juga membedakan investasi dan spekulasi. Investasi menurutnya memerlukan analisis menyeluruh, keamanan pokok, dan imbal hasil memadai. Spekulasi tidak selalu salah, tetapi harus disadari sebagai spekulasi. Di terminal, memisahkan watchlist riset dan posisi trading membantu disiplin ini.",
          "Logika sederhana Graham: bisnis punya nilai ekonomi; pasar memberi harga; beli ketika harga jauh di bawah nilai; tunggu. Ini tidak mudah secara emosi, tetapi mudah dipahami secara struktur. Kesulitan utamanya adalah disiplin menunggu dan disiplin menolak harga mahal.",
          "Untuk saham BEI, margin of safety harus mempertimbangkan likuiditas, kualitas laporan, tata kelola, dan risiko valuta atau komoditas. Bantalan numerik saja tidak cukup tanpa konteks bisnis. Perusahaan murah bisa tetap murah jika masalah strukturalnya nyata.",
          "Seth Klarman dalam Margin of Safety (1991) memperluas gagasan Graham: investor defensif fokus menghindari kerugian permanen. Logika ini cocok untuk pemula karena mencegah obsesi mencari saham paling cepat naik."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Benjamin Graham, The Intelligent Investor (1949); Graham & Dodd, Security Analysis (1934); Seth Klarman, Margin of Safety (1991)."
      },
      {
        "id": "bab-18-2-laporan-keuangan",
        "heading": "18.2 Membaca Laporan Keuangan sebagai Cerita Sebab-Akibat",
        "paragraphs": [
          "Laporan laba rugi menjawab apakah bisnis menghasilkan laba. Neraca menjawab apa yang dimiliki dan bagaimana dibiayai. Arus kas menjawab apakah laba berubah menjadi kas. Tiga laporan ini harus dibaca bersama, bukan terpisah. Jika dipisah, kita mudah tertipu oleh satu angka yang tampak bagus.",
          "Logika sebab-akibat: penjualan naik di laba rugi tetapi piutang naik lebih cepat di neraca bisa menekan kas operasi di arus kas. Laba bersih naik tetapi utang melonjak juga bisa berarti risiko meningkat. Modul Financials WealthRio menampilkan tren ini agar hubungan sebab-akibat terlihat.",
          "Buku Warren Buffett and the Interpretation of Financial Statements (Mary Buffett & David Clark, 2008) memberi cara praktis membaca pos penting. Untuk level lebih teknis, Stephen Penman dalam Financial Statement Analysis and Security Valuation menjelaskan hubungan laporan keuangan dan valuasi secara ketat.",
          "Pertanyaan logika sederhana saat membaca angka: dari mana uang masuk, ke mana uang keluar, apa yang belum dibayar, apa yang bisa memburuk jika kondisi ekonomi berubah. Empat pertanyaan ini menjaga analisis tetap membumi. Pertanyaan ini juga membantu saat membaca emiten yang model bisnisnya rumit.",
          "Di BEI, perhatikan catatan atas laporan keuangan, transaksi berelasi, perubahan kebijakan akuntansi, dan item non-recurring. Angka bagus tanpa konteks bisa menyesatkan. Satu kali keuntungan jual aset tidak sama dengan kekuatan operasi.",
          "Thomas Ittelson dalam Financial Statements (2009) menjelaskan alur tiga laporan dengan bahasa sederhana. Ini rujukan bagus untuk pemula sebelum masuk ke valuasi lanjutan."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Laba adalah opini akuntansi yang perlu diuji; kas adalah kenyataan yang lebih keras; neraca menunjukkan daya tahan."
      },
      {
        "id": "bab-18-3-dcf",
        "heading": "18.3 DCF: Nilai Sekarang dari Arus Kas Masa Depan",
        "paragraphs": [
          "Discounted Cash Flow (DCF) menghitung nilai hari ini dari arus kas yang diharapkan di masa depan. Logikanya: uang masa depan lebih tidak pasti dan punya biaya kesempatan, jadi harus didiskon. Aswath Damodaran dalam Investment Valuation menjelaskan DCF sebagai alat disiplin, bukan mesin kebenaran.",
          "Rumus intinya sederhana: nilai sama dengan jumlah arus kas masa depan dibagi faktor diskonto, ditambah nilai terminal. Yang sulit bukan rumusnya, tetapi asumsi. Pertumbuhan, margin, reinvestment, dan WACC adalah asumsi yang harus punya alasan. Asumsi tanpa alasan adalah fiksi.",
          "FCFF cocok untuk menilai perusahaan secara keseluruhan (enterprise value). FCFE cocok untuk ekuitas setelah kewajiban utang. WealthRio memisahkan ini agar pengguna tidak mencampur arus kas perusahaan dengan arus kas pemegang saham. Kesalahan ini sering membuat hasil valuasi terlihat masuk akal padahal salah konsep.",
          "Damodaran juga menekankan narrative + numbers: cerita perusahaan harus bisa diterjemahkan ke angka. Jika cerita tumbuh cepat tetapi reinvestment dan margin tidak mendukung, DCF akan memperlihatkan ketidakcocokan itu. Cerita tanpa angka adalah dongeng; angka tanpa cerita adalah hitung-hitungan kosong.",
          "Uji logika DCF: jika semua asumsi sedikit lebih buruk, apakah tesis masih bertahan. Jika hanya bertahan pada asumsi paling optimistis, margin of safety belum ada. Sensitivity table di WealthRio dirancang untuk uji ini.",
          "McKinsey & Company (Koller, Goedhart, Wessels) dalam Valuation menekankan ROIC dan pertumbuhan sebagai penggerak nilai. Kerangka ini membantu mengecek apakah proyeksi DCF masuk akal secara ekonomi."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Aswath Damodaran, Investment Valuation; Damodaran, The Little Book of Valuation (2011); Koller/Goedhart/Wessels, Valuation (McKinsey)."
      },
      {
        "id": "bab-18-4-relative",
        "heading": "18.4 Relative Valuation: P/E, PBV, EV/EBITDA, dan Bahayanya",
        "paragraphs": [
          "Relative valuation membandingkan harga dengan pembanding: P/E, PBV, EV/EBITDA, PEG. Ini cepat dan populer, tetapi logikanya harus lengkap: murah dibanding apa, dan apakah perbedaannya wajar karena risiko, pertumbuhan, atau kualitas. Tanpa konteks, murah hanya kata.",
          "P/E rendah bisa berarti murah, bisa juga berarti laba sedang puncak siklus atau risiko tinggi. PBV rendah bisa menarik untuk bank, tetapi bisa jadi jebakan nilai jika ROE buruk. EV/EBITDA berguna membandingkan struktur utang berbeda, tetapi tetap perlu melihat capex dan kebutuhan modal kerja.",
          "Buku Damodaran Investment Valuation dan McKinsey Valuation menjelaskan bahwa multiple harus konsisten dengan fundamental. Multiple adalah hasil, bukan penyebab nilai. Nilai ditentukan oleh arus kas, risiko, dan pertumbuhan; multiple hanya cara meringkasnya.",
          "Di WealthRio, relative valuation dipakai sebagai cross-check DCF. Jika DCF bilang murah tetapi multiple sangat mahal terhadap peers, cari tahu kenapa. Perbedaan adalah sinyal investigasi, bukan gangguan. Bisa jadi pasar melihat kualitas lebih tinggi, atau model DCF terlalu optimistis.",
          "Logika sederhana: jangan bandingkan apel dengan jeruk. Bandingkan perusahaan dengan model bisnis, risiko, dan siklus yang mirip. Bank dibanding bank, konsumer dibanding konsumer, komoditas dibanding komoditas dengan struktur biaya mirip.",
          "Gunakan median dan rentang, bukan satu angka peers. Outlier bisa menyesatkan. Selalu cek denominatornya: laba satu kali bisa membuat P/E tampak murah palsu."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Multiple itu pintasan. Pintasan boleh dipakai setelah Anda tahu jalan panjangnya."
      },
      {
        "id": "bab-18-5-bei-practice",
        "heading": "18.5 Praktik Valuasi di BEI dengan Modul WealthRio",
        "paragraphs": [
          "Langkah praktik: pilih emiten di Stock Screener, baca Financials 3 sampai 5 tahun, cek kualitas laba dan utang, lalu buka Valuation untuk DCF dan relative. Catat asumsi utama: pertumbuhan pendapatan, margin, capex, modal kerja, WACC, terminal growth. Asumsi adalah bagian paling penting dari model.",
          "Gunakan sensitivity table. Jika fair value sangat sensitif terhadap 1 persen perubahan WACC, berarti ketidakpastian model tinggi. Keputusan posisi harus lebih konservatif. Model sensitif butuh margin of safety lebih lebar.",
          "Hubungkan dengan Price Lab: valuasi menjawab nilai, price action menjawab timing dan sentimen. Keduanya berbeda. Saham undervalued bisa tetap turun jika katalis belum ada. Karena itu valuasi perlu dipadukan dengan manajemen risiko.",
          "Simpan tesis ke Journal/Notes: saya beli karena X, asumsi Y, bukti batal Z. Ini membuat valuasi menjadi proses belajar, bukan sekadar angka layar. Saat tesis salah, Anda bisa melihat letak kesalahannya.",
          "Untuk emiten siklikal BEI seperti komoditas, batu bara, nikel, dan CPO, gunakan normalized earnings bukan satu tahun puncak. Ini mencegah overvaluation saat siklus tinggi. Logikanya: puncak siklus bukan keadaan normal.",
          "Terakhir, pisahkan fakta dari asumsi. Harga saat ini adalah fakta pasar. Laporan historis adalah fakta terlapor. Proyeksi adalah asumsi. Fair value adalah keluaran model. WealthRio menandai ini agar keputusan tidak mencampur kategori."
        ],
        "calloutTitle": "Workflow Steps Praktik",
        "workflowSteps": [
          {
            "step": "Pilih emiten",
            "detail": "Gunakan screener untuk sempitkan kandidat berdasarkan likuiditas, sektor, dan kualitas dasar."
          },
          {
            "step": "Baca laporan keuangan",
            "detail": "Cek tren revenue, margin, utang, arus kas operasi, dan kualitas laba."
          },
          {
            "step": "Bangun valuasi",
            "detail": "Isi asumsi DCF dan bandingkan dengan multiple peers yang sebanding."
          },
          {
            "step": "Uji sensitivitas",
            "detail": "Ubah WACC, pertumbuhan, dan margin untuk melihat rentang nilai wajar."
          },
          {
            "step": "Tulis keputusan",
            "detail": "Catat premis, margin of safety, risiko, dan pemicu batal di jurnal."
          }
        ],
        "technicalStack": [
          "/screener",
          "/financials",
          "/valuation",
          "/price-lab"
        ]
      }
    ],
    "keyTakeaway": "Valuasi yang baik menggabungkan literatur (Graham, Damodaran, McKinsey), laporan keuangan, asumsi yang eksplisit, sensitivitas, dan margin of safety yang bisa dijelaskan."
  },
  {
    "id": "bab-19-portofolio-risiko",
    "chapterNumber": 19,
    "title": "Bab 19 Portofolio, Risiko, dan Diversifikasi: Logika Modern Portfolio",
    "subtitle": "Menerjemahkan Markowitz, Sharpe, CAPM, VaR, dan drawdown ke praktik Portfolio/Risk WealthRio.",
    "readingMinutes": 24,
    "relatedRoute": "/portfolio-risk",
    "relatedRouteLabel": "Buka Portfolio Risk",
    "keyTerms": [
      "Diversification",
      "Efficient Frontier",
      "CAPM",
      "Sharpe Ratio",
      "VaR",
      "Expected Shortfall",
      "Drawdown",
      "Kelly",
      "Correlation"
    ],
    "leadQuote": "Risiko bukan hanya turun harga; risiko adalah ketidakpastian yang tidak cocok dengan kemampuan finansial dan mental investor.",
    "sections": [
      {
        "id": "bab-19-1-markowitz",
        "heading": "19.1 Markowitz: Diversifikasi adalah Matematika, Bukan Jumlah Saham",
        "paragraphs": [
          "Harry Markowitz dalam Portfolio Selection (Journal of Finance, 1952) menunjukkan bahwa risiko portofolio bukan sekadar rata-rata risiko saham, tetapi juga tergantung korelasi antar aset. Dua aset volatil bisa menghasilkan portofolio lebih stabil jika tidak bergerak bersama. Ini adalah inti diversifikasi modern.",
          "Logika sederhana: jangan menaruh semua telur di keranjang yang sama. Versi matematisnya adalah covariance matters. WealthRio memakai matriks korelasi dan covariance untuk menunjukkan efek ini. Angka korelasi membuat intuisi menjadi terukur.",
          "Diversifikasi efektif bukan punya banyak saham yang sama-sama sensitif ke komoditas yang sama. Itu terlihat banyak, tetapi risikonya terkonsentrasi. Cek sektor, faktor, dan sumber profit. Sepuluh saham batu bara bukan diversifikasi.",
          "Efficient frontier adalah kumpulan portofolio yang memberi return terbaik untuk tingkat risiko tertentu. Ini alat bantu, bukan ramalan. Input expected return yang salah akan menghasilkan frontier yang salah. Karena itu frontier harus dipakai dengan skeptis.",
          "Untuk investor individu, pelajaran Markowitz cukup dipraktikkan dengan: batasi posisi tunggal, pahami korelasi, dan hindari konsentrasi tersembunyi. Disiplin sederhana ini sering lebih berguna daripada optimasi rumit.",
          "Bodie, Kane, dan Marcus dalam Investments menjelaskan portofolio theory dengan jembatan ke praktik. Ini rujukan akademik yang baik untuk memahami batas mean-variance optimization."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Harry Markowitz, Portfolio Selection (1952); Bodie, Kane, Marcus, Investments."
      },
      {
        "id": "bab-19-2-capm-sharpe",
        "heading": "19.2 CAPM, Beta, dan Sharpe Ratio",
        "paragraphs": [
          "CAPM (Sharpe 1964; Lintner; Mossin) menghubungkan expected return dengan risiko sistematis (beta). Beta mengukur sensitivitas terhadap pasar. Beta tinggi bukan buruk otomatis, tetapi berarti portofolio lebih terpukul saat pasar jatuh. Logikanya: risiko sistematis tidak bisa dihilangkan dengan diversifikasi biasa.",
          "Sharpe Ratio mengukur excess return per unit risiko volatilitas. Logika sederhana: return besar tidak impresif jika naik-turunnya ekstrem. Bandingkan strategi dengan menormalkan risiko. Ini membuat perbandingan lebih adil.",
          "Batasan penting: beta historis bisa berubah, dan Sharpe bisa tampak bagus pada periode pendek. Karena itu WealthRio menampilkan beberapa metrik: Sharpe, Sortino, max drawdown, VaR, concentration. Satu metrik tidak cukup.",
          "Gunakan CAPM sebagai bahasa risiko, bukan kebenaran final. Di BEI, banyak saham punya likuiditas rendah sehingga beta bisa bias. Volume tipis bisa membuat pergerakan harga tampak tidak stabil atau justru terlalu diam.",
          "Logika sederhana: saya dapat return berapa, dengan guncangan seberapa besar, dan apakah saya tahan guncangan itu. Jika guncangan membuat Anda panik jual, maka risiko itu terlalu besar untuk Anda.",
          "William Sharpe juga menekankan pentingnya memahami sumber return. Return dari risiko pasar berbeda dari return dari skill atau faktor spesifik."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Return tanpa konteks risiko adalah cerita yang belum selesai."
      },
      {
        "id": "bab-19-3-var",
        "heading": "19.3 VaR, Expected Shortfall, dan Drawdown",
        "paragraphs": [
          "Value at Risk (VaR) memperkirakan batas kerugian pada tingkat kepercayaan tertentu. Misalnya VaR 95 persen harian 2 persen berarti dalam kondisi normal, kerugian harian yang lebih buruk dari 2 persen diperkirakan jarang, tetapi bukan mustahil. VaR adalah alat komunikasi risiko, bukan jaminan.",
          "Expected Shortfall (CVaR) melihat rata-rata kerugian saat kondisi buruk benar-benar terjadi. Ini penting karena VaR tidak menjelaskan seberapa parah saat ekor distribusi ditembus. Buku Philippe Jorion, Value at Risk, adalah rujukan klasik praktik manajemen risiko.",
          "Max drawdown mengukur jatuh dari puncak ke lembah. Investor sering meremehkan ini. Drawdown 40 persen butuh kenaikan 66,7 persen untuk pulih. Jadi pengendalian drawdown adalah soal bertahan hidup, bukan sekadar kenyamanan psikologis.",
          "Modul Risk WealthRio menampilkan VaR, ES, dan drawdown agar pengguna melihat risiko downside, bukan hanya return. Gunakan ini untuk menentukan ukuran posisi dan cash buffer. Angka risiko harus memengaruhi keputusan.",
          "Logika sederhana: bukan hanya berapa peluang untung, tetapi jika salah, seberapa dalam jatuhnya dan apakah saya masih bisa lanjut. Investor yang kehabisan modal tidak bisa menunggu pemulihan.",
          "Nassim Nicholas Taleb dalam The Black Swan (2007) mengingatkan risiko ekor dan peristiwa langka berdampak besar. Karena itu jangan hanya percaya distribusi normal yang rapi."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Philippe Jorion, Value at Risk; Nassim Taleb, The Black Swan (2007)."
      },
      {
        "id": "bab-19-4-kelly",
        "heading": "19.4 Ukuran Posisi dan Kelly Criterion",
        "paragraphs": [
          "Kelly Criterion (J. L. Kelly, 1956) memberi formula ukuran taruhan optimal berdasarkan edge dan odds. Dalam praktik, full Kelly terlalu agresif karena estimasi edge sering salah. Karena itu banyak praktisi memakai half Kelly atau seperempat Kelly. Kesalahan estimasi probabilitas adalah alasan utama kehati-hatian.",
          "Logika sederhana: jika Anda terlalu besar bertaruh saat yakin, satu kesalahan bisa fatal. Jika terlalu kecil terus, peluang tidak termanfaatkan. Ukuran posisi adalah jembatan antara keyakinan dan kerentanan. Sizing adalah manajemen risiko dalam bentuk tindakan.",
          "Ralph Vince dalam The Mathematics of Money Management membahas money management secara praktis. Intinya: sistem bagus bisa gagal jika sizing buruk. Banyak strategi gagal bukan karena sinyalnya salah total, tetapi karena ukurannya tidak terkendali.",
          "Di WealthRio, position sizing harus dikaitkan dengan stop/risk, volatilitas, dan batas konsentrasi. Jangan pakai satu angka Kelly tanpa uji sensitivitas. Jika edge tidak pasti, sizing harus lebih kecil.",
          "Aturan praktis: batasi risiko per ide, batasi paparan sektor, simpan kas untuk peluang dan kesalahan tak terduga. Kas bukan musuh return; kas adalah opsi.",
          "Van Tharp dalam Trade Your Way to Financial Freedom juga menekankan bahwa expectancy dan position sizing menentukan hasil jangka panjang. Proses ini cocok dipadukan dengan jurnal trade."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Bahkan ide bagus bisa merusak portofolio jika ukurannya terlalu besar."
      },
      {
        "id": "bab-19-5-praktik",
        "heading": "19.5 Praktik Manajemen Portofolio di WealthRio",
        "paragraphs": [
          "Mulai dari Portfolio Dashboard: lihat alokasi, P/L, dan konsentrasi. Lanjut ke Portfolio Risk: cek correlation, VaR, drawdown. Lalu ke Trade Evaluator/Trade Planner untuk disiplin eksekusi. Urutan ini membuat risiko terlihat sebelum aksi.",
          "Gunakan skenario what-if: jika saham terbesar turun 20 persen, apa dampak ke total portofolio. Jika sektor komoditas korelasinya naik saat risk-off, apakah diversifikasi Anda nyata. Pertanyaan sederhana ini sering membuka risiko tersembunyi.",
          "Tulis aturan rebalancing. Rebalancing memaksa menjual yang overweight dan menambah yang underweight sesuai rencana, bukan emosi. Ini adalah disiplin logika. Tanpa aturan, investor cenderung membiarkan pemenang terlalu besar.",
          "Simpan catatan post-mortem saat rugi. Bedakan rugi karena proses buruk vs rugi karena risiko yang memang sudah diperhitungkan. Perbedaan ini penting untuk belajar tanpa menyiksa diri secara tidak produktif.",
          "Tujuan akhir bukan portofolio yang tidak pernah turun, tetapi portofolio yang turunannya bisa Anda pahami dan tahan. Portofolio yang bisa bertahan memberi kesempatan compounding.",
          "Gunakan modul Notes/Journal untuk menghubungkan keputusan portofolio dengan tesis awal. Ini menutup loop belajar."
        ],
        "technicalStack": [
          "/portfolio-dashboard",
          "/portfolio-risk",
          "/trade-evaluator",
          "/trade-planner"
        ]
      }
    ],
    "keyTakeaway": "Portofolio yang sehat dibangun dari diversifikasi nyata, pemahaman korelasi, metrik downside, dan ukuran posisi yang sesuai keyakinan serta toleransi rugi."
  },
  {
    "id": "bab-20-quant-behavior",
    "chapterNumber": 20,
    "title": "Bab 20 Kuantitatif, Backtesting, dan Behavioral Finance",
    "subtitle": "Menggabungkan metode kuantitatif (Fama-French, backtest, momentum/value) dengan bias perilaku (Kahneman, Thaler) agar strategi BEI lebih realistis.",
    "readingMinutes": 24,
    "relatedRoute": "/quant-lab",
    "relatedRouteLabel": "Buka Quant Lab",
    "keyTerms": [
      "Factor Investing",
      "Backtesting",
      "Look-ahead Bias",
      "Momentum",
      "Value",
      "Behavioral Finance",
      "Kahneman",
      "Thaler",
      "Overfitting"
    ],
    "leadQuote": "Model kuantitatif memberi disiplin; behavioral finance menjelaskan kenapa disiplin itu sering gagal dijalankan manusia.",
    "sections": [
      {
        "id": "bab-20-1-factors",
        "heading": "20.1 Faktor Investasi: Value, Size, Momentum, Quality",
        "paragraphs": [
          "Eugene Fama dan Kenneth French (1992, 1993) menunjukkan bahwa return saham dapat dijelaskan sebagian oleh faktor seperti market, size, dan value. Penelitian berikutnya menambah momentum (Carhart, 1997), profitability, investment, dan lain-lain. Intinya: return bukan hanya soal memilih saham bagus, tetapi juga eksposur faktor.",
          "Logika sederhana: saham murah cenderung punya premi value dalam jangka panjang, saham yang naik cenderung punya momentum, tetapi tidak selalu dan tidak di semua periode. Faktor bisa underperform bertahun-tahun. Karena itu investor perlu horizon dan disiplin.",
          "Di WealthRio, screener dan quant lab dapat dipakai untuk menguji faktor secara transparan. Jangan pakai nama faktor sebagai mantra; cek data dan periode. Faktor yang tidak tahan biaya transaksi atau tidak stabil antar periode perlu dicurigai.",
          "Buku Andrew Ang, Asset Management: A Systematic Approach to Factor Investing (2014), memberi kerangka praktis. Untuk BEI, perhatikan likuiditas dan biaya transaksi. Faktor yang indah di data likuid rendah bisa sulit dieksekusi.",
          "Pertanyaan logika: apakah premi faktor ini kompensasi risiko, kesalahan harga perilaku, atau hasil data mining. Jawaban ini menentukan seberapa percaya kita pada strategi.",
          "Gunakan faktor sebagai lensa, bukan sebagai mesin uang otomatis. Kombinasikan dengan kualitas bisnis dan konteks risiko."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Fama & French (1992,1993); Carhart (1997); Andrew Ang, Asset Management (2014)."
      },
      {
        "id": "bab-20-2-backtest",
        "heading": "20.2 Backtesting yang Jujur",
        "paragraphs": [
          "Backtest adalah uji strategi pada data historis. Manfaatnya memberi disiplin. Bahayanya memberi ilusi kepastian. Kesalahan umum: look-ahead bias (pakai data yang belum tersedia saat itu), survivorship bias (hanya lihat saham yang masih hidup), overfitting (terlalu cocok ke masa lalu).",
          "Marcos Lopez de Prado dalam Advances in Financial Machine Learning (2018) memperingatkan banyak backtest palsu. Walau konteksnya machine learning, prinsipnya umum: evaluasi harus out-of-sample. Strategi yang terlihat hebat bisa hanya kebetulan.",
          "Logika sederhana: jika strategi hanya bagus di data yang dipakai untuk membuatnya, itu mungkin hafalan, bukan pemahaman. Gunakan walk-forward, periode uji terpisah, dan uji biaya transaksi. Kejujuran pengujian lebih penting daripada hasil cantik.",
          "WealthRio Quant/Backtest harus dipakai dengan skeptis sehat. Lihat drawdown, turnover, dan stabilitas antar periode, bukan hanya return total. Return tinggi dengan turnover gila bisa hancur oleh biaya.",
          "Checklist backtest jujur: data point-in-time, biaya transaksi, slippage, split/dividen, out-of-sample, dan aturan yang sederhana. Semakin banyak parameter, semakin besar risiko overfit.",
          "Campbell Harvey dan Yan Liu membahas masalah multiple testing dalam riset faktor. Pelajaran praktisnya: jika Anda mencoba banyak aturan, beberapa akan tampak sukses secara kebetulan."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Backtest yang terlalu indah sering kali sedang berbohong dengan halus."
      },
      {
        "id": "bab-20-3-behavior",
        "heading": "20.3 Bias Perilaku yang Menghancurkan Logika",
        "paragraphs": [
          "Daniel Kahneman dan Amos Tversky (Prospect Theory, 1979) menunjukkan manusia merasakan rugi lebih berat daripada untung setara. Ini memicu loss aversion, disposition effect, dan overtrading. Kita cenderung menjual pemenang terlalu cepat dan memegang pecundang terlalu lama.",
          "Richard Thaler dalam Misbehaving (2015) menjelaskan bahwa manusia bukan econ yang selalu rasional. Kita dipengaruhi framing, mental accounting, dan herd behavior. Di pasar BEI, FOMO saat saham viral adalah contoh klasik. Nama perusahaan yang populer juga bisa memengaruhi persepsi.",
          "Logika sederhana anti-bias: tulis aturan sebelum masuk, batasi ukuran, gunakan checklist, dan evaluasi proses. Sistem membantu ketika emosi naik. Saat panik, aturan yang sudah ditulis lebih berguna daripada niat baik.",
          "Gunakan Journal untuk mencatat emosi saat keputusan dibuat. Setelah beberapa bulan, pola bias pribadi akan terlihat. Ini pembelajaran yang sangat mahal jika tidak dicatat. Catatan membuat bias menjadi objek yang bisa dipelajari.",
          "Buku rujukan: Kahneman, Thinking, Fast and Slow; Thaler, Misbehaving; James Montier, The Little Book of Behavioral Investing. Ketiganya membantu investor mengenali musuh internal.",
          "Bias tidak hilang hanya karena kita tahu namanya. Yang membantu adalah desain lingkungan keputusan: checklist, batas posisi, jeda sebelum transaksi, dan review berkala."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Daniel Kahneman, Thinking, Fast and Slow (2011); Richard Thaler, Misbehaving (2015); James Montier, The Little Book of Behavioral Investing."
      },
      {
        "id": "bab-20-4-momentum-value",
        "heading": "20.4 Momentum, Value, dan Siklus Pasar",
        "paragraphs": [
          "Momentum bekerja karena tren dan underreaction/overreaction perilaku bisa berlangsung. Value bekerja karena harga bisa terlalu murah terhadap fundamental. Keduanya bisa saling bertabrakan dalam jangka pendek. Tidak ada gaya yang menang sepanjang waktu.",
          "Logika sederhana: value bertanya berapa nilai bisnis, momentum bertanya apa arah tekanan harga. Investor bisa memakai keduanya dengan aturan jelas, misalnya cari bisnis undervalued yang mulai membaik secara momentum. Ini menggabungkan nilai dan konfirmasi.",
          "Howard Marks dalam Mastering the Market Cycle (2018) menekankan siklus. Strategi yang bagus di satu fase bisa buruk di fase lain. Karena itu konteks makro/likuiditas penting. Jangan menyalahkan strategi tanpa melihat rezim pasar.",
          "Di BEI, siklus komoditas sangat memengaruhi value/momentum. Saat siklus puncak, metrik murah bisa palsu. Saat siklus bawah, momentum buruk bisa menutupi perbaikan fundamental. Konteks industri wajib dipakai.",
          "Gunakan Multi-Industry module untuk konteks siklus dan Quant/Price Lab untuk konfirmasi perilaku harga. Kombinasi modul mengurangi keputusan satu dimensi.",
          "Cliff Asness telah menulis banyak tentang value dan momentum sebagai pendekatan yang bisa saling melengkapi. Pelajaran praktisnya: diversifikasi gaya juga penting."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Jangan jatuh cinta pada satu gaya. Tanyakan kondisi apa yang membuat gaya ini bekerja atau gagal."
      },
      {
        "id": "bab-20-5-eksperimen",
        "heading": "20.5 Eksperimen Kecil dan Loop Belajar",
        "paragraphs": [
          "Perlakukan strategi sebagai eksperimen. Hipotesis, aturan masuk/keluar, ukuran kecil, evaluasi, revisi. Ini lebih ilmiah daripada pindah strategi setiap minggu. Eksperimen kecil melindungi modal sambil memberi data.",
          "WealthRio mendukung loop ini: screener untuk hipotesis, backtest untuk uji awal, paper trade/simulasi untuk latihan, journal untuk evaluasi. Setiap modul punya peran dalam loop. Loop yang lengkap lebih penting daripada satu alat canggih.",
          "Logika sederhana: satu perubahan pada satu waktu. Jika Anda ubah banyak hal sekaligus, Anda tidak tahu mana yang bekerja. Ini prinsip eksperimen dasar yang sering dilupakan investor.",
          "Catat metrik proses: kepatuhan aturan, kualitas catatan, drawdown, dan alasan keluar. Proses yang baik bisa diulang. Proses yang buruk tapi untung harus tetap diperbaiki.",
          "Tujuan belajar kuantitatif bukan menjadi hedge fund, tetapi menjadi pengambil keputusan yang lebih disiplin dan sadar risiko. Kecanggihan harus melayani kejelasan.",
          "Ray Dalio dalam Principles (2017) mendorong radical transparency dan belajar dari kesalahan. Versi personalnya adalah jurnal keputusan yang jujur."
        ],
        "calloutTitle": "Workflow Steps Praktik",
        "workflowSteps": [
          {
            "step": "Hipotesis",
            "detail": "Tulis aturan strategi dalam kalimat sederhana dan bisa diuji."
          },
          {
            "step": "Uji historis",
            "detail": "Backtest dengan biaya, slippage, dan out-of-sample."
          },
          {
            "step": "Uji kecil",
            "detail": "Gunakan simulasi/paper trade atau ukuran kecil."
          },
          {
            "step": "Evaluasi",
            "detail": "Bandingkan hasil dengan ekspektasi, risiko, dan kepatuhan proses."
          },
          {
            "step": "Perbaiki",
            "detail": "Ubah satu variabel, catat alasannya, lalu ulangi."
          }
        ],
        "technicalStack": [
          "/quant-lab",
          "/screener",
          "/portfolio-dashboard"
        ]
      }
    ],
    "keyTakeaway": "Strategi yang matang memadukan uji kuantitatif yang jujur dengan kesadaran bias perilaku, sehingga keputusan tetap disiplin saat pasar memancing emosi."
  },
  {
    "id": "bab-21-makro-industri-bei",
    "chapterNumber": 21,
    "title": "Bab 21 Makro, Siklus Industri, dan Konteks BEI",
    "subtitle": "Membaca ekonomi makro, suku bunga, inflasi, nilai tukar, dan siklus sektor agar analisis saham tidak berdiri sendiri.",
    "readingMinutes": 22,
    "relatedRoute": "/multi-industry",
    "relatedRouteLabel": "Buka Multi-Industry",
    "keyTerms": [
      "Macro",
      "Business Cycle",
      "Interest Rate",
      "Inflation",
      "FX",
      "Commodity Cycle",
      "IHSG",
      "Sector Rotation",
      "Liquidity"
    ],
    "leadQuote": "Saham tidak bergerak di ruang hampa; ia hidup dalam ekonomi, industri, dan arus likuiditas.",
    "sections": [
      {
        "id": "bab-21-1-siklus",
        "heading": "21.1 Siklus Bisnis dan Dampaknya ke Saham",
        "paragraphs": [
          "Siklus bisnis memengaruhi laba perusahaan: ekspansi, puncak, perlambatan, resesi, pemulihan. Sektor berbeda bereaksi berbeda. Sektor siklikal seperti komoditas bisa melonjak saat ekspansi, sementara defensif lebih stabil saat perlambatan. Mengenal fase siklus membantu menilai apakah kinerja saat ini normal atau puncak.",
          "Logika sederhana: tanya kita sedang di fase apa sebelum menilai angka. Margin tinggi di puncak siklus belum tentu permanen. Margin rendah di bawah siklus juga belum tentu permanen. Konteks mengubah makna angka.",
          "Ray Dalio dalam A Template for Understanding Big Debt Crises (2018) dan materi How the Economic Machine Works memberi kerangka utang-siklus. Untuk investor, cukup pahami hubungan pertumbuhan, inflasi, suku bunga, dan likuiditas. Tidak perlu menjadi ekonom makro penuh waktu.",
          "Di WealthRio, modul Multi-Industry dan Macro News membantu menghubungkan konteks ini ke emiten. Data harga komoditas, kurs, dan indikator sektor bisa dipakai sebagai konteks tesis.",
          "Jangan gunakan makro untuk menebak semua hal. Gunakan makro sebagai konteks risiko dan peluang sektor. Makro yang baik mempersempit perhatian pada variabel yang benar-benar relevan.",
          "Howard Marks menekankan bahwa siklus berasal dari perilaku manusia: euforia dan keputusasaan. Karena itu siklus sulit dihilangkan."
        ],
        "calloutTitle": "Buku Rujukan",
        "calloutBody": "Ray Dalio, A Template for Understanding Big Debt Crises (2018); Howard Marks, Mastering the Market Cycle (2018)."
      },
      {
        "id": "bab-21-2-suku-bunga",
        "heading": "21.2 Suku Bunga, Inflasi, dan Valuasi",
        "paragraphs": [
          "Suku bunga memengaruhi diskonto dan biaya modal. Ketika suku bunga naik, valuasi aset jangka panjang bisa tertekan karena arus kas masa depan didiskon lebih tinggi. Ini penting untuk DCF dan untuk saham growth yang kasnya jauh di masa depan.",
          "Inflasi memengaruhi biaya input, daya beli, dan pricing power. Perusahaan dengan pricing power bisa melewati inflasi; yang tidak akan tertekan marginnya. Logika sederhana: bisakah perusahaan menaikkan harga tanpa kehilangan pelanggan.",
          "Nilai tukar penting untuk emiten BEI dengan utang USD atau pendapatan ekspor. Perubahan kurs bisa mengubah laba bersih drastis. Cek struktur utang dan natural hedge.",
          "Logika sederhana: cek variabel makro mana yang benar-benar menyentuh mesin bisnis emiten. Jangan pakai berita makro secara generik. Suku bunga naik tidak berdampak sama ke bank, properti, dan eksportir komoditas.",
          "Di modul Valuation, asumsi risk-free/WACC harus konsisten dengan kondisi suku bunga. Di Financials, cek biaya bunga dan struktur utang. Inkonsistensi asumsi makro dan valuasi sering jadi sumber kesalahan.",
          "Mishkin dalam The Economics of Money, Banking, and Financial Markets memberi dasar hubungan suku bunga, inflasi, dan sistem keuangan. Untuk investor, cukup pahami kanal transmisi utamanya."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Makro masuk ke valuasi melalui diskonto, dan masuk ke bisnis melalui biaya, harga jual, serta permintaan."
      },
      {
        "id": "bab-21-3-komoditas",
        "heading": "21.3 Siklus Komoditas dan Emiten BEI",
        "paragraphs": [
          "Banyak emiten BEI terkait komoditas: batu bara, nikel, sawit, minyak, emas. Harga komoditas global sering menjadi driver utama pendapatan dan margin. Karena itu analisis komoditas BEI harus memisahkan harga, volume, biaya, dan kebijakan.",
          "Logika sederhana: bedakan keuntungan karena harga komoditas naik dan keuntungan karena keunggulan operasional. Keduanya bisa bagus, tetapi keberlanjutannya berbeda. Keunggulan biaya lebih tahan siklus daripada sekadar harga tinggi.",
          "Gunakan normalisasi siklus. Saat harga komoditas tinggi, pasar sering memberi P/E rendah karena laba tinggi; ini bisa jebakan jika laba normal lebih rendah. Sebaliknya saat siklus bawah, P/E bisa tampak tinggi.",
          "Cek neraca: apakah perusahaan memakai windfall untuk bayar utang, capex disiplin, atau ekspansi agresif di puncak siklus. Alokasi modal saat puncak siklus menentukan nasib saat siklus turun.",
          "WealthRio Multi-Industry membantu memetakan rantai nilai dan sensitivitas komoditas. Gunakan juga catatan risiko untuk kebijakan ekspor, royalti, dan ESG.",
          "Pertanyaan penting: jika harga komoditas turun 30 persen, apakah emiten masih menghasilkan kas. Jika jawabannya tidak jelas, risiko siklus belum dipahami."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Laba puncak siklus bukan laba normal. Tanyakan apa yang terjadi jika harga komoditas kembali ke rata-rata."
      },
      {
        "id": "bab-21-4-sektor-rotation",
        "heading": "21.4 Rotasi Sektor dan Konteks Portofolio",
        "paragraphs": [
          "Rotasi sektor terjadi ketika investor memindahkan modal antar sektor sesuai siklus, suku bunga, atau tema. Ini tidak berarti harus selalu pindah, tetapi membantu memahami tekanan relatif. Rotasi bisa menjelaskan kenapa saham bagus stagnan sementara sektor lain naik.",
          "Gunakan IHSG/LQ45/sector movers sebagai konteks, bukan sinyal wajib transaksi. Portofolio yang terlalu sering rotasi bisa habis oleh biaya dan noise. Frekuensi transaksi harus sebanding dengan kualitas sinyal.",
          "Logika sederhana: bedakan perubahan struktural jangka panjang dengan noise rotasi jangka pendek. Tema yang populer belum tentu mengubah arus kas perusahaan.",
          "Untuk investor fundamental, konteks sektor dipakai untuk mengatur ekspektasi dan manajemen risiko, bukan untuk panik. Jika tesis fundamental intact, tekanan sektor bisa jadi peluang atau hanya noise.",
          "Catat di journal: keputusan karena fundamental vs karena rotasi pasar. Ini membantu evaluasi proses. Tanpa catatan, kita mudah merasionalisasi keputusan impulsif.",
          "Gunakan screener untuk melihat apakah peluang baru muncul di sektor yang sedang ditekan tetapi fundamentalnya kuat."
        ],
        "technicalStack": [
          "/multi-industry",
          "/macro-news",
          "/screener"
        ]
      },
      {
        "id": "bab-21-5-checklist-makro",
        "heading": "21.5 Checklist Makro Sederhana untuk Satu Emiten",
        "paragraphs": [
          "Sebelum membeli, jawab: apa driver makro utama emiten ini, bagaimana sensitivitas ke suku bunga/kurs/komoditas, apakah risiko makro sudah masuk ke valuasi, dan indikator apa yang harus dipantau. Checklist ini menjaga analisis tetap fokus.",
          "Checklist membuat analisis makro tidak melebar. Anda tidak perlu memprediksi seluruh ekonomi, cukup variabel yang relevan ke tesis. Fokus pada apa yang menggerakkan arus kas perusahaan.",
          "Gunakan data seperlunya. Terlalu banyak indikator makro bisa membuat kelumpuhan analisis. Lebih baik tiga indikator relevan yang dipantau konsisten daripada tiga puluh indikator yang tidak dipakai.",
          "Simpan checklist ini di note/journal agar bisa dipakai ulang. Template mempercepat proses tanpa menurunkan kualitas. Ini juga membantu saat membandingkan emiten berbeda.",
          "Tujuan makro adalah memperbaiki kualitas konteks keputusan, bukan membuat ramalan dramatis. Ramalan makro yang presisi sering lebih sulit daripada memahami sensitivitas bisnis.",
          "Hubungkan checklist makro dengan risk module: jika variabel makro utama bergerak buruk, apa dampaknya ke posisi dan portofolio."
        ],
        "calloutTitle": "Callout Logika Sederhana",
        "calloutBody": "Makro yang baik itu relevan dan sempit, bukan ramai dan rumit."
      }
    ],
    "keyTakeaway": "Konteks makro dan industri membantu investor BEI memahami sumber laba, risiko valuasi, dan batas asumsi sehingga tesis saham tidak buta siklus."
  }
];
