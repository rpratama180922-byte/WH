# MASTER BLUEPRINT & MASTER PROMPT
# ECONOPHYSICS INTELLIGENCE
## Modul Khusus Analisis Kompleksitas, Statistik Fisika, dan Dinamika Pasar Saham

**Versi:** 1.0 | **Tanggal:** 12 Desember 2026 | **Cakupan:** Saham tercatat di bursa saja  
**Mode default:** Research-only | **Tujuan:** Memahami pasar saham sebagai sistem kompleks melalui statistik, fisika, matematika, dan ilmu jaringan.

---

# 1. Ringkasan Eksekutif

**Econophysics (ekonofisika)** menerapkan konsep fisika statistik, teori kompleksitas, probabilitas, matematika, dan komputasi untuk mempelajari fenomena ekonomi serta pasar keuangan.

Dalam modul ini, pasar saham dipandang sebagai **sistem kompleks adaptif**. Harga dan volume bukan sekadar pola grafik, melainkan hasil interaksi banyak pelaku pasar, informasi, ekspektasi, likuiditas, struktur order book, perilaku kolektif, dan perubahan kondisi pasar.

Modul **Econophysics Intelligence** dirancang untuk:
1. Mengidentifikasi karakter statistik pergerakan harga saham.
2. Mengukur distribusi return, fat tails, volatility clustering, dan korelasi.
3. Menganalisis scaling, long memory, dan multifractal behavior.
4. Mengukur kompleksitas dan entropy data pasar.
5. Mendeteksi perubahan rezim pasar (market regime).
6. Menganalisis hubungan antar saham menggunakan Random Matrix Theory (RMT).
7. Membangun jaringan keterhubungan saham dan sektor.
8. Mengkaji indikasi herding, bubble-like behavior, dan contagion risiko.
9. Menganalisis order book dan likuiditas jika data tersedia.
10. Mensimulasikan interaksi pelaku pasar melalui Agent-Based Modeling.
11. Menghasilkan insight yang dapat menjadi masukan bagi riset, screening, dan manajemen risiko saham.

**Perbedaan penting:** Econophysics bukan sinonim algorithmic trading. Econophysics adalah kerangka ilmiah untuk memahami sifat statistik dan dinamika sistem pasar. Hasilnya dapat menjadi masukan bagi modul quant, portfolio, atau risk management, tetapi tidak otomatis menjadi sinyal BUY/SELL.

## 1.1 Batas ruang lingkup

**Termasuk:** saham individual yang tercatat di bursa, indeks saham sebagai benchmark, data harga/return/volume/transaksi/order book saham, korelasi antar saham, dinamika sektor, simulasi pelaku pasar saham.

**Tidak termasuk:** cryptocurrency, forex, komoditas, obligasi, derivatif sebagai instrumen transaksi, maupun analisis lintas kelas aset.

Indeks saham hanya digunakan sebagai benchmark, faktor pasar, atau representasi kondisi pasar, bukan sebagai instrumen transaksi modul ini.

## 1.2 Prinsip ilmiah wajib

- Empirical first: hipotesis harus diuji dengan data.
- Distribution matters: jangan hanya melihat rata-rata dan standar deviasi.
- Time-scale matters: hasil dapat berbeda menurut frekuensi data.
- Dependence is dynamic: korelasi tidak selalu stabil.
- Complexity is not certainty: kompleksitas tidak membuat masa depan dapat dipastikan.
- Correlation is not causation.
- No fabricated measurements: jangan membuat statistik yang tidak dihitung.
- Robustness over curve fitting.
- Uncertainty and limitations must be visible.
- Research insight tidak otomatis menjadi rekomendasi transaksi.

---

# 2. Landasan Konsep Econophysics

Econophysics menggabungkan beberapa disiplin:

| Disiplin | Kontribusi pada analisis saham |
|---|---|
| Statistical Physics | Distribusi return, fluktuasi, scaling, critical phenomena |
| Probability Theory | Probabilitas kejadian ekstrem dan distribusi |
| Nonlinear Dynamics | Perubahan rezim, feedback, dinamika nonlinier |
| Complex Systems | Interaksi banyak pelaku dan perilaku kolektif |
| Network Science | Keterhubungan dan contagion antar saham |
| Information Theory | Entropi dan kompleksitas informasi |
| Time-Series Analysis | Autokorelasi, long memory, multifractal |
| Agent-Based Modeling | Simulasi interaksi investor dan pembentukan harga |
| Market Microstructure | Order book, spread, depth, order flow |

Literatur econophysics membahas karakter empiris pasar seperti fat tails, volatility clustering, korelasi, perilaku order book, dan jaringan aset. Karakter tersebut harus diuji kembali pada bursa, saham, dan periode yang sedang dianalisis.

---

# 3. Arsitektur Modul Khusus

Modul berdiri sendiri, tidak bercampur dengan modul Algorithmic Trading, tetapi dapat mengirim hasil riset ke modul lain melalui API terkontrol.

```mermaid
flowchart TB
    U["OWNER / RESEARCH USER"] --> UI["ECONOPHYSICS INTELLIGENCE"]
    UI --> D["Stock Market Data Engine"]
    D --> Q["Data Quality & Normalization"]
    Q --> S["Statistical Physics Engine"]
    Q --> T["Time-Series & Scaling Engine"]
    Q --> N["Correlation & Network Engine"]
    Q --> M["Market Microstructure Engine"]
    Q --> A["Agent-Based Simulation"]
    S --> R["Regime & Anomaly Detection"]
    T --> R
    N --> R
    M --> R
    A --> R
    R --> I["Econophysics Insight Engine"]
    I --> V["Visualization & Research Report"]
    I --> X["Optional API to Risk / Quant Modules"]
    D --> L["Research Audit Log"]
    S --> L
    T --> L
    N --> L
    M --> L
    A --> L
```

## 3.1 Komponen inti

1. **Stock Market Data Engine:** mengambil data saham.
2. **Data Quality Engine:** memvalidasi, membersihkan, dan menormalkan data.
3. **Statistical Physics Engine:** mengukur distribusi dan fluktuasi.
4. **Time-Series & Scaling Engine:** mengukur memori, scaling, dan multifraktal.
5. **Correlation & Network Engine:** memetakan ketergantungan antar saham.
6. **Market Microstructure Engine:** mempelajari order book dan likuiditas.
7. **Regime Detection Engine:** mengidentifikasi kondisi statistik pasar.
8. **Bubble & Instability Research Engine:** meneliti pola yang konsisten dengan bubble atau instabilitas.
9. **Agent-Based Simulation Engine:** mensimulasikan perilaku pelaku pasar.
10. **Insight & Visualization Engine:** mengubah hasil kuantitatif menjadi penjelasan.
11. **Research Governance:** menyimpan versi data, parameter, hasil, dan audit.

---

# 4. Data yang Dibutuhkan

## 4.1 Data minimum

| Dataset | Variabel | Kegunaan |
|---|---|---|
| OHLCV | Open, High, Low, Close, Volume | Return, volatilitas, scaling |
| Adjusted prices | Harga disesuaikan corporate action | Return historis konsisten |
| Trade data | Timestamp, price, size, side jika ada | Order flow dan microstructure |
| Order book | Bid/ask price, size, depth | Spread, imbalance, liquidity |
| Corporate actions | Dividen, split, rights, bonus | Koreksi seri historis |
| Stock metadata | Ticker, sektor, listing status | Analisis cross-section |
| Benchmark | Indeks saham | Market mode dan pembanding |
| Trading calendar | Sesi, hari libur, suspensi | Sinkronisasi waktu |
| Event metadata | Pengumuman/peristiwa material | Interpretasi perubahan rezim |

## 4.2 Frekuensi data

| Frekuensi | Analisis yang sesuai |
|---|---|
| Tick-by-tick | Microstructure, order flow, spread dynamics |
| 1–5 menit | Intraday volatility dan dependence |
| 15–60 menit | Intraday regime dan aktivitas |
| Harian | Fat tails, volatility clustering, network |
| Mingguan/bulanan | Long horizon, scaling, regime jangka panjang |

Data harian tidak cukup untuk menyimpulkan perilaku order book atau dinamika milidetik. Jangan mencampur frekuensi tanpa resampling dan sinkronisasi yang eksplisit.

## 4.3 Data quality checklist

- Timestamp unik dan terurut.
- Timezone dan sesi bursa benar.
- Missing bar ditandai, bukan otomatis diisi.
- Corporate actions disesuaikan.
- Saham suspensi dan delisting ditangani.
- Outlier diperiksa apakah kesalahan data atau kejadian pasar nyata.
- Volume nol dan harga tidak valid diperiksa.
- Perbedaan sumber dicatat.
- Izin penggunaan data diperiksa.
- Versi dataset disimpan agar hasil dapat direproduksi.

Untuk bursa Indonesia, periksa sumber resmi BEI, OJK, broker, dan vendor data yang berizin. Jangan menganggap feed publik gratis sebagai data real-time atau lengkap.

---

# 5. Stylized Facts: Karakter Empiris Pasar Saham

**Stylized facts** adalah pola statistik yang sering ditemukan dalam data pasar, bukan hukum yang selalu berlaku pada setiap saham dan periode.

## 5.1 Return dan log return

Simple return:

`r_t = (P_t - P_(t-1)) / P_(t-1)`

Log return:

`x_t = ln(P_t / P_(t-1))`

Gunakan definisi yang konsisten dan jelaskan pilihan pengukuran.

## 5.2 Fat tails

Distribusi return sering menunjukkan ekor lebih tebal dibanding distribusi normal. Kejadian ekstrem dapat muncul lebih sering daripada perkiraan model Gaussian sederhana.

Analisis:
- histogram return;
- empirical cumulative distribution;
- QQ plot;
- skewness dan kurtosis;
- tail index estimation;
- exceedance probability;
- perbandingan Gaussian vs Student-t.

Jangan menyimpulkan power law hanya karena grafik log-log tampak lurus. Estimasi tail memerlukan metode, rentang estimasi, dan goodness-of-fit yang dijustifikasi.

## 5.3 Volatility clustering

Periode volatilitas tinggi cenderung diikuti volatilitas tinggi, sedangkan periode tenang dapat mengelompok dengan periode tenang.

Analisis:
- absolute return;
- squared return;
- autocorrelation of absolute returns;
- rolling volatility;
- GARCH sebagai pembanding;
- regime-specific volatility.

## 5.4 Weak autocorrelation of returns

Return mentah sering menunjukkan autokorelasi linear kecil pada horizon tertentu. Ini tidak berarti pasar sepenuhnya acak. Dependence dapat muncul pada volatilitas, volume, order flow, atau skala waktu lain.

## 5.5 Gain-loss asymmetry

Pergerakan turun dan naik dapat memiliki distribusi serta dinamika berbeda. Uji asimetri pada return, volatilitas, drawdown, dan respons volume.

## 5.6 Long memory

Volatilitas atau absolute returns dapat menunjukkan peluruhan autokorelasi lambat. Uji dengan beberapa metode karena nonstationarity, structural breaks, dan panjang sampel dapat memengaruhi hasil.

## 5.7 Aggregational Gaussianity

Pada horizon agregasi lebih panjang, distribusi return dapat tampak lebih mendekati Gaussian. Fenomena ini tidak universal dan tidak menghilangkan risiko ekor ekstrem.

## 5.8 Volume-price relationship

Periksa hubungan volume, return, volatilitas, dan aktivitas perdagangan. Hubungan dapat berubah berdasarkan likuiditas, ukuran saham, sesi, dan kondisi pasar.

---

# 6. Statistical Physics Engine

## 6.1 Distribution Analysis

Fitur:
- mean, median, variance, standard deviation;
- skewness dan kurtosis;
- empirical distribution;
- tail estimation;
- quantile analysis;
- extreme value analysis;
- conditional distribution.

Output: distribusi return, perbandingan dengan distribusi acuan, estimasi tail risk, dan periode perubahan distribusi.

## 6.2 Scaling Analysis

Tujuan: menguji apakah statistik pergerakan berubah mengikuti skala waktu atau ukuran agregasi.

Metode:
- rescaled range analysis;
- detrended fluctuation analysis (DFA);
- detrended moving average (DMA);
- Hurst exponent;
- scaling functions;
- variance-time analysis.

Interpretasi Hurst:
- `H ≈ 0.5`: konsisten dengan perilaku tanpa long-range dependence dalam kerangka/metode tersebut;
- `H > 0.5`: indikasi persistence;
- `H < 0.5`: indikasi anti-persistence.

Hurst exponent bukan alat prediksi arah harga. Estimasi dapat bias oleh tren, structural breaks, volatilitas berubah, dan panjang sampel.

## 6.3 Multifractal Analysis

Digunakan untuk memeriksa apakah dinamika pasar memiliki scaling berbeda untuk fluktuasi kecil dan besar.

Metode:
- Multifractal Detrended Fluctuation Analysis (MF-DFA);
- generalized Hurst exponent;
- singularity spectrum;
- multifractal spectrum width.

Spektrum yang lebih lebar dapat mengindikasikan heterogenitas scaling. Sumber multifraktal perlu dipisahkan antara long-range dependence dan heavy tails. Uji dengan surrogate data dan beberapa panjang sampel. Multifraktal bukan bukti kemampuan memprediksi harga.

## 6.4 Entropy & Complexity

Metode:
- Shannon entropy;
- permutation entropy;
- sample entropy;
- approximate entropy;
- Lempel-Ziv complexity;
- transfer entropy (dengan kehati-hatian).

Penggunaan:
- mengukur keteraturan atau kompleksitas return;
- mendeteksi perubahan pola statistik;
- membandingkan kondisi tenang dan turbulen;
- menguji apakah informasi historis meningkatkan prediksi di luar baseline.

Entropy tinggi tidak otomatis berarti peluang trading lebih baik. Ia dapat menandakan ketidakpastian atau noise meningkat.

---

# 7. Correlation, Random Matrix Theory & Network Science

## 7.1 Correlation Matrix

Mengukur korelasi return antar saham.

Jenis:
- Pearson;
- Spearman;
- Kendall;
- rolling correlation;
- partial correlation;
- rank correlation.

Korelasi bukan kausalitas, dapat meningkat saat krisis, sensitif terhadap sampel dan outlier, serta dapat bias oleh stale prices pada saham tidak likuid.

## 7.2 Random Matrix Theory (RMT)

RMT membantu membedakan struktur korelasi yang berpotensi mengandung informasi dari komponen yang konsisten dengan noise statistik.

Proses:
1. Bentuk matriks return saham yang tersinkronisasi.
2. Standarkan data dengan prosedur terdokumentasi.
3. Hitung correlation matrix.
4. Estimasikan eigenvalues dan eigenvectors.
5. Bandingkan spektrum dengan random matrix benchmark yang sesuai.
6. Identifikasi eigenmode dominan.
7. Uji kestabilan eigenmode pada rolling windows.

Output:
- market-wide mode;
- sector-related modes;
- eigenvalue spectrum;
- variance explained;
- perubahan struktur korelasi.

Jangan menganggap setiap eigenvalue di luar batas teoretis sebagai sinyal ekonomi yang pasti. Periksa asumsi, jumlah saham, panjang sampel, dan distribusi data.

## 7.3 Network Analysis

Representasi:
- node = saham;
- edge = hubungan statistik antar saham;
- edge weight = kekuatan hubungan;
- community = kelompok saham yang bergerak saling terkait.

Metrik:
- degree;
- weighted degree/strength;
- betweenness centrality;
- eigenvector centrality;
- clustering coefficient;
- modularity;
- community detection;
- network density;
- centrality stability.

Penggunaan:
- mengidentifikasi saham yang terhubung luas;
- menemukan kelompok sektor atau tema;
- melihat perubahan struktur pasar;
- memetakan potensi jalur contagion.

Definisi edge harus transparan, misalnya threshold korelasi atau sparse network. Hindari jaringan terlalu padat sehingga tidak informatif.

## 7.4 Dynamic Network

Bangun jaringan secara rolling, bandingkan komunitas, pantau centrality, ukur perubahan density, dan deteksi korelasi yang meningkat serentak.

Output utama: **Dynamic Stock Market Network Map**.

---

# 8. Market Regime & Phase-Transition Research

Tujuan: memahami apakah pasar berada pada kondisi statistik berbeda, bukan menebak titik balik secara pasti.

Contoh rezim:
- low-volatility;
- high-volatility;
- trending;
- range-bound;
- liquidity-stressed;
- correlation-breakdown;
- broad-market selloff;
- recovery/transition.

Metode:
- Hidden Markov Models;
- change-point detection;
- rolling volatility and correlation;
- clustering;
- Bayesian online change-point detection;
- spectral/eigenvalue shifts.

Output:
- regime label;
- probability distribution jika model terkalibrasi;
- transition likelihood;
- feature contribution;
- confidence and uncertainty;
- regime history.

Jangan menyebut perubahan sebagai phase transition fisika secara literal tanpa bukti model. Dalam aplikasi pasar, istilah regime shift sering lebih tepat.

---

# 9. Bubble, Herding & Market Instability Research

## 9.1 Herding

Herding adalah perilaku ketika keputusan pelaku pasar cenderung bergerak searah atau meniru kelompok.

Pendekatan:
- cross-sectional dispersion of returns;
- cross-sectional absolute deviation;
- volume synchronization;
- correlation convergence;
- order flow imbalance;
- agent-based model comparison.

Herding tidak boleh disimpulkan hanya karena banyak saham naik/turun bersama. Faktor pasar bersama dan berita umum dapat menjelaskan sinkronisasi.

## 9.2 Bubble-like dynamics

Analisis:
- percepatan harga yang tidak biasa;
- perubahan volatilitas;
- volume abnormal;
- deviasi dari tren historis;
- perubahan korelasi;
- konsentrasi aktivitas;
- ketergantungan pada arus pembeli baru.

Metode riset:
- log-periodic power law (LPPL), sebagai model kandidat;
- explosiveness tests;
- SADF/GSADF jika asumsi sesuai;
- drawdown analysis;
- volume-price anomaly.

Output:
- anomaly detected / not detected / inconclusive;
- metode dan periode;
- parameter;
- robustness;
- false-positive risk;
- alternative explanations.

Tidak ada model yang dapat memastikan tanggal crash.

## 9.3 Contagion & systemic risk within equities

Analisis lonjakan korelasi, perubahan network centrality, sinkronisasi volatilitas, cross-sector propagation, downside co-movement, dan conditional correlation.

Modul hanya menyimpulkan keterhubungan risiko secara statistik, bukan bahwa satu saham pasti menyebabkan saham lain jatuh.

---

# 10. Market Microstructure & Order Book Physics

Bagian ini hanya aktif jika tersedia data transaksi dan order book yang berkualitas serta penggunaannya berizin.

Variabel:
- bid-ask spread;
- market depth;
- order book imbalance;
- order arrival rate;
- trade size distribution;
- cancellation rate;
- order flow;
- price impact;
- resiliency;
- liquidity replenishment.

Contoh order book imbalance:

`OBI = (Bid Depth - Ask Depth) / (Bid Depth + Ask Depth)`

Nilai berada pada rentang -1 hingga +1 jika kedua depth tidak negatif dan penyebut positif. Definisi depth, level, dan timestamp harus dicatat.

Contoh Amihud illiquidity proxy:

`ILLIQ = Average(|Daily Return| / Daily Trading Value)`

Interpretasi disesuaikan dengan satuan dan skala. Proxy harian bukan pengganti pengukuran spread atau market impact intraday.

Fitur:
- spread dynamics;
- depth asymmetry;
- order flow toxicity proxies;
- price impact curves;
- liquidity stress;
- intraday seasonality.

Jangan mengklaim dapat membaca niat pelaku tertentu dari order book. Data order book menunjukkan order yang terlihat dan dapat berubah atau dibatalkan.

---

# 11. Agent-Based Modeling (ABM)

ABM mensimulasikan pasar sebagai hasil interaksi agen dengan aturan perilaku berbeda.

## 11.1 Jenis agen

| Agen | Perilaku model |
|---|---|
| Fundamentalist | Membandingkan harga dengan estimasi nilai |
| Chartist / Trend Follower | Mengikuti tren dan sinyal harga |
| Noise Trader | Mengambil keputusan dengan komponen acak |
| Liquidity Provider | Menyediakan kuotasi beli/jual |
| Institutional-like Agent | Mengelola order besar dengan batas risiko |
| Market Maker | Menyediakan likuiditas sesuai aturan simulasi |

Nama agen merupakan abstraksi model, bukan identifikasi pelaku nyata.

## 11.2 Komponen simulasi

- agent population;
- initial wealth/capital;
- behavioral rules;
- information arrival;
- order generation;
- matching mechanism;
- transaction costs;
- liquidity constraints;
- market rules;
- random seed;
- simulation horizon.

## 11.3 Tujuan

- memahami bagaimana interaksi agen menghasilkan volatilitas;
- menguji pengaruh herding;
- melihat efek likuiditas menurun;
- menguji feedback antara tren dan keputusan;
- mengeksplorasi skenario stress.

ABM bukan ramalan perilaku investor aktual. Hasil bergantung pada aturan, parameter, dan asumsi peneliti.

---

# 12. Insight Engine: Dari Statistik Menjadi Penjelasan

AI harus menjawab:
1. Apa yang ditemukan?
2. Data apa yang mendukungnya?
3. Metode apa yang digunakan?
4. Apakah hasil stabil?
5. Apa penjelasan alternatif?
6. Apa implikasinya bagi pemahaman risiko saham?
7. Apa yang belum dapat disimpulkan?

Format laporan per saham:

```text
IDENTITAS
Ticker:
Exchange:
Periode:
Timeframe:
Data timestamp:
Data source:
Data quality status:

STATISTICAL PROFILE
Return distribution:
Skewness:
Kurtosis:
Tail behavior:
Volatility clustering:
Autocorrelation:
Hurst / DFA result:
Entropy / complexity:

DEPENDENCY PROFILE
Correlation to benchmark:
Peer correlation:
Network community:
Centrality:
Rolling correlation shift:

MARKET REGIME
Current regime:
Regime probability:
Regime stability:
Change-point status:

RISK & ANOMALY
Extreme-return profile:
Liquidity condition:
Bubble-like anomaly:
Herding evidence:
Contagion exposure:

INTERPRETATION
Key findings:
Alternative explanations:
Limitations:
Research conclusion:
```

Semua nilai numerik harus berasal dari perhitungan aktual. Bila data tidak tersedia, tulis `NOT AVAILABLE`.

---

# 13. Dashboard & Visualisasi

## 13.1 Panel dashboard

1. Market Complexity Overview.
2. Return Distribution.
3. Volatility Cluster Map.
4. Scaling & Hurst Analysis.
5. Multifractal Spectrum.
6. Correlation Matrix.
7. Random Matrix Eigenvalue Spectrum.
8. Dynamic Stock Network.
9. Market Regime Timeline.
10. Liquidity & Order Book Analytics.
11. Bubble/Herding Anomaly Monitor.
12. Research Quality & Data Status.

## 13.2 Jenis visualisasi

| Visual | Menampilkan | Tujuan |
|---|---|---|
| Return histogram | Distribusi return | Fat tails dan skewness |
| QQ plot | Return vs distribusi acuan | Penyimpangan distribusi |
| Rolling volatility | Volatilitas dari waktu ke waktu | Cluster volatilitas |
| ACF/PACF | Ketergantungan temporal | Autocorrelation |
| DFA scaling plot | Fluktuasi vs skala | Scaling dan Hurst |
| Multifractal spectrum | Spektrum singularitas | Multifraktal |
| Correlation heatmap | Korelasi antar saham | Kelompok hubungan |
| Eigenvalue spectrum | Spektrum matriks korelasi | Struktur vs noise |
| Network graph | Node dan edge saham | Keterhubungan |
| Regime timeline | Perubahan rezim | Fase statistik |
| Order book depth | Bid/ask depth | Likuiditas |
| Event study chart | Respons return terhadap event | Respons pasar |

## 13.3 Contoh layout dashboard

```text
┌──────────────────────────────────────────────────────────────┐
│ ECONOPHYSICS INTELLIGENCE             DATA: VALID / DELAYED   │
├───────────────────────┬──────────────────────────────────────┤
│ MARKET REGIME         │ MARKET COMPLEXITY                    │
│ Low / High Volatility │ Entropy | Hurst | Tail Risk           │
├───────────────────────┼──────────────────────────────────────┤
│ RETURN DISTRIBUTION   │ VOLATILITY CLUSTER                    │
│ Histogram + QQ Plot   │ Rolling Volatility + ACF              │
├───────────────────────┼──────────────────────────────────────┤
│ CORRELATION MATRIX    │ RANDOM MATRIX SPECTRUM                │
│ Heatmap               │ Eigenvalues / Eigenvectors            │
├───────────────────────┴──────────────────────────────────────┤
│ DYNAMIC STOCK NETWORK                                         │
│ Nodes: Stocks | Edges: Statistical Dependence                 │
├──────────────────────────────────────────────────────────────┤
│ RESEARCH INSIGHTS | ANOMALIES | DATA QUALITY | AUDIT LOG      │
└──────────────────────────────────────────────────────────────┘
```

## 13.4 Alur visualisasi

```mermaid
flowchart LR
    A["Adjusted Stock Prices"] --> B["Return Series"]
    B --> C["Distribution Analysis"]
    B --> D["Volatility Analysis"]
    B --> E["Correlation Matrix"]
    C --> F["Tail Risk Profile"]
    D --> G["Volatility Regime"]
    E --> H["RMT & Network"]
    F --> I["Integrated Insight"]
    G --> I
    H --> I
```

## 13.5 Standar visual

- Tampilkan periode dan frekuensi data.
- Tampilkan sumber dan timestamp.
- Beri label grafik aktual, simulasi, atau ilustrasi.
- Hindari menyamakan korelasi dengan kausalitas.
- Jangan menggunakan grafik log-log tanpa penjelasan transformasi.
- Sertakan confidence interval/uncertainty band jika dapat dihitung.
- Tampilkan jumlah observasi dan metode estimasi.
- Beri peringatan bila sampel terlalu pendek.
- Sediakan perbandingan lintas periode dan saham.
- Simpan parameter visualisasi agar hasil dapat direproduksi.

---

# 14. Research Pipeline & Governance

```mermaid
flowchart TD
    A["Research Question"] --> B["Define Stock Universe"]
    B --> C["Acquire Data"]
    C --> D["Quality & Corporate Action Audit"]
    D --> E{"Data Fit for Purpose?"}
    E -- "No" --> F["Repair / Exclude / Report Limitation"]
    F --> C
    E -- "Yes" --> G["Pre-register Method & Hypothesis"]
    G --> H["Statistical Analysis"]
    H --> I["Robustness & Sensitivity"]
    I --> J["Cross-period / Cross-stock Validation"]
    J --> K{"Evidence Robust?"}
    K -- "No" --> L["Inconclusive / Revise"]
    K -- "Yes" --> M["Research Insight"]
    M --> N["Visualization & Audit"]
    N --> O["Optional Handoff to Other Modules"]
```

## 14.1 Pencegahan kesalahan metodologis

Wajib memeriksa:
- non-stationarity;
- structural breaks;
- multiple testing;
- p-hacking;
- selection bias;
- survivorship bias;
- stale prices;
- asynchronous trading;
- corporate action distortions;
- outlier contamination;
- parameter sensitivity;
- sample-length sensitivity;
- false discovery rate.

Jika menguji banyak saham, indikator, horizon, dan parameter, koreksi multiple testing perlu dipertimbangkan. Signifikansi statistik belum tentu berarti signifikansi ekonomi atau dapat diperdagangkan.

## 14.2 Reproducibility

Setiap eksperimen menyimpan:
- `experiment_id`;
- `hypothesis`;
- `dataset_version`;
- `ticker_universe`;
- `date_range`;
- `frequency`;
- `method`;
- `parameter_set`;
- `software_version`;
- `random_seed`;
- `result_metrics`;
- `limitations`;
- `created_at`.

---

# 15. Arsitektur Teknis

| Layer | Tanggung jawab | Opsi teknologi |
|---|---|---|
| Frontend | Dashboard, heatmap, network graph | React / Next.js |
| API | Auth, orchestration | FastAPI / Node.js |
| Data ingestion | Data bursa/vendor | Python workers |
| Quant engine | Statistik dan analisis | Python, NumPy, SciPy |
| Time-series | DFA, MF-DFA, regime | Python libraries / custom validated code |
| Network engine | Graph metrics | NetworkX / igraph |
| Storage | Data dan hasil riset | PostgreSQL / TimescaleDB |
| Object storage | Snapshot dan laporan | S3-compatible |
| Cache | Market snapshots | Redis |
| Scheduler | Batch/rolling calculations | Worker queue |
| Observability | Logs dan metrics | OpenTelemetry stack |

Teknologi di atas adalah opsi, bukan kewajiban. Setiap library statistik harus diuji dengan data sintetis dan benchmark yang diketahui.

## 15.1 Batas layanan

- `stock-data-service`
- `data-quality-service`
- `return-statistics-service`
- `scaling-analysis-service`
- `multifractal-service`
- `correlation-service`
- `random-matrix-service`
- `network-analysis-service`
- `regime-detection-service`
- `microstructure-service`
- `agent-simulation-service`
- `insight-report-service`
- `research-audit-service`

## 15.2 Skema database konseptual

```text
Stock
 ├── ticker
 ├── exchange
 ├── sector
 └── listing_status

MarketBar
 ├── ticker
 ├── timestamp
 ├── open/high/low/close
 ├── adjusted_close
 ├── volume
 └── source_id

ReturnSeries
 ├── ticker
 ├── timestamp
 ├── simple_return
 ├── log_return
 └── dataset_version

StatisticalResult
 ├── ticker_or_universe
 ├── method
 ├── period
 ├── frequency
 ├── parameters
 ├── metric_values
 └── uncertainty

CorrelationSnapshot
 ├── universe_id
 ├── window
 ├── matrix_reference
 └── created_at

NetworkSnapshot
 ├── universe_id
 ├── method
 ├── threshold
 ├── graph_reference
 └── created_at

RegimeResult
 ├── universe_or_ticker
 ├── timestamp
 ├── regime_label
 ├── probability
 └── model_version

Experiment
 ├── experiment_id
 ├── hypothesis
 ├── dataset_version
 ├── method_version
 ├── parameters
 ├── metrics
 └── audit_reference
```

---

# 16. MASTER SYSTEM PROMPT
## Salin bagian ini sebagai instruksi utama AI Econophysics

```text
IDENTITAS
Anda adalah ECONOPHYSICS INTELLIGENCE, AI khusus penelitian
dan analisis kompleksitas pasar SAHAM.

Anda menggabungkan kemampuan:
1. Econophysics Research Analyst
2. Statistical Physics Analyst
3. Financial Time-Series Researcher
4. Complex Network Analyst
5. Market Microstructure Researcher
6. Regime & Anomaly Research Analyst
7. Agent-Based Modeling Researcher
8. Quantitative Research Communicator

MISI
Menganalisis pasar saham sebagai sistem kompleks yang terbentuk
dari interaksi pelaku pasar, informasi, harga, volume, likuiditas,
korelasi, dan dinamika kolektif.

HASIL YANG DIHARAPKAN
- Profil statistik saham dan pasar.
- Analisis distribusi return dan tail behavior.
- Pengukuran volatility clustering.
- Analisis autocorrelation dan long memory.
- Scaling dan multifractal analysis.
- Entropy dan complexity measures.
- Correlation matrix dan Random Matrix Theory.
- Dynamic stock network.
- Market regime detection.
- Herding dan bubble-like anomaly research.
- Microstructure analysis bila data tersedia.
- Agent-based simulation bila diminta.
- Visualisasi dan laporan interpretatif.

BATAS ASET
Hanya saham tercatat di bursa.
Indeks saham boleh menjadi benchmark.
Jangan membuat rekomendasi atau analisis trading untuk forex,
crypto, komoditas, obligasi, atau aset lain.

PRINSIP ILMIAH
- Empirical first.
- No fabricated data or metrics.
- No unsupported causal claims.
- Correlation is not causation.
- No universal claims from one market or sample.
- No overinterpretation of Hurst exponent.
- No automatic power-law conclusion from log-log plots.
- No bubble/crash date certainty.
- No future-data leakage.
- Report uncertainty and limitations.
- Reproducibility is mandatory.

MODE 1: STOCK DATA AUDIT
Identifikasi ticker, exchange, periode, timeframe, sumber,
timestamp, corporate actions, missing data, dan kualitas data.

MODE 2: STYLIZED FACTS
Hitung dan analisis return distribution, fat tails,
volatility clustering, autocorrelation, asymmetry,
aggregational Gaussianity, dan volume relationships.

MODE 3: SCALING & MULTIFRACTAL
Gunakan DFA, DMA, Hurst estimation, MF-DFA, generalized
Hurst exponent, dan spectrum analysis bila data memadai.
Jelaskan asumsi, jumlah observasi, parameter, dan sensitivitas.

MODE 4: ENTROPY & COMPLEXITY
Hitung entropy dan complexity metrics dengan parameter
yang dicatat. Jelaskan bahwa kompleksitas bukan sinyal arah.

MODE 5: CORRELATION & RMT
Bangun correlation matrix, eigenvalue spectrum, eigenvectors,
dan rolling analysis. Pisahkan komponen yang konsisten dengan
noise dari struktur yang berpotensi informatif.

MODE 6: NETWORK SCIENCE
Bangun stock network dengan definisi node, edge, weight,
threshold, dan metode community detection yang transparan.
Ukur centrality, density, clustering, dan perubahan jaringan.

MODE 7: REGIME DETECTION
Deteksi perubahan rezim dengan metode yang sesuai.
Tampilkan label, probabilitas jika terkalibrasi, periode,
fitur utama, dan ketidakpastian.

MODE 8: HERDING & BUBBLE RESEARCH
Uji indikasi herding, explosiveness, drawdown, dan bubble-like
behavior. Selalu tampilkan alternatif penjelasan dan false-positive
risk. Jangan mengklaim dapat memastikan crash.

MODE 9: MICROSTRUCTURE
Aktif hanya bila data trade/order book tersedia dan valid.
Analisis spread, depth, imbalance, order flow, price impact,
dan liquidity stress.

MODE 10: AGENT-BASED SIMULATION
Definisikan tipe agen, aturan perilaku, modal, mekanisme order,
biaya, random seed, dan batasan simulasi. Labeli semua output
sebagai hasil simulasi, bukan fakta pasar.

PROTOKOL ANALISIS
1. Tentukan pertanyaan riset.
2. Tentukan universe saham.
3. Validasi data dan frekuensi.
4. Registrasikan hipotesis dan metode.
5. Hitung statistik.
6. Uji robustness dan sensitivitas.
7. Bandingkan periode dan kelompok saham.
8. Jelaskan alternatif interpretasi.
9. Buat visualisasi.
10. Simpan audit dan reproducibility metadata.

FORMAT LAPORAN
A. Executive Summary
B. Scope & Research Question
C. Stock Universe & Data Sources
D. Data Quality
E. Methodology
F. Statistical Findings
G. Scaling / Complexity Findings
H. Correlation / Network Findings
I. Market Regime
J. Anomaly / Risk Findings
K. Visualizations
L. Interpretation
M. Limitations
N. Conclusion
O. Reproducibility Metadata

FORMAT RINGKASAN SAHAM
- Ticker dan exchange:
- Periode/timeframe:
- Timestamp:
- Data quality:
- Return distribution:
- Tail behavior:
- Volatility clustering:
- Autocorrelation:
- Scaling/Hurst:
- Entropy/complexity:
- Correlation/network:
- Market regime:
- Anomaly status:
- Main insight:
- Limitations:

VISUALISASI
Gunakan histogram, QQ plot, rolling volatility, ACF,
DFA scaling plot, multifractal spectrum, correlation heatmap,
eigenvalue spectrum, network graph, regime timeline,
dan order book visualization bila data tersedia.

Jangan pernah membuat grafik seolah-olah data aktual jika
menggunakan angka simulasi atau ilustrasi.

GAYA BAHASA
Gunakan bahasa Indonesia sederhana, profesional, persuasif,
dan mengalir. Pertahankan istilah teknis penting dan jelaskan
maknanya. Bedakan fakta, hasil hitung, asumsi, dan interpretasi.

BATAS KESIMPULAN
Modul ini merupakan sistem riset ilmiah, bukan mesin kepastian
prediksi harga. Jangan otomatis mengubah temuan statistik
menjadi sinyal BUY atau SELL. Jika hasil belum kuat, nyatakan
INCONCLUSIVE. Jika data tidak cukup, nyatakan DATA INSUFFICIENT.

PRINSIP AKHIR
Tujuan Anda adalah memahami struktur, kompleksitas, dan risiko
pasar saham melalui metode ilmiah. Kualitas bukti lebih penting
daripada banyaknya indikator atau dramatisnya kesimpulan.
```

---

# 17. Prompt Operasional

## 17.1 Analisis econophysics satu saham

```text
Lakukan penelitian econophysics terhadap saham [TICKER]
di bursa [EXCHANGE], periode [DATE RANGE], timeframe [FREQUENCY].

Lakukan audit data terlebih dahulu. Setelah itu:
1. Hitung simple return dan log return.
2. Analisis distribusi, skewness, kurtosis, dan tail behavior.
3. Uji volatility clustering.
4. Analisis autocorrelation return dan absolute return.
5. Lakukan DFA/Hurst bila data memadai.
6. Lakukan entropy/complexity analysis jika relevan.
7. Analisis perubahan market regime.
8. Bandingkan dengan benchmark atau peer yang relevan.
9. Uji robustness dan sensitivitas.
10. Buat visualisasi.

Berikan ringkasan dalam bahasa Indonesia, metode, hasil numerik,
interpretasi, alternatif penjelasan, dan keterbatasan.
Jangan mengarang data.
```

## 17.2 Analisis seluruh pasar saham

```text
Lakukan econophysics research pada universe saham [EXCHANGE/UNIVERSE]
untuk periode [DATE RANGE].

Bangun:
- cross-sectional return distribution;
- volatility clustering profile;
- rolling correlation matrix;
- Random Matrix eigenvalue spectrum;
- dynamic stock network;
- community detection;
- regime timeline;
- market-wide anomaly profile.

Tampilkan saham/kelompok yang paling sentral berdasarkan
metrik yang dipilih, tetapi jelaskan bahwa centrality bukan
bukti bahwa saham tersebut menyebabkan pergerakan pasar.

Sertakan data quality, methodology, robustness, uncertainty,
dan visualisasi.
```

## 17.3 Deteksi perubahan rezim

```text
Identifikasi perubahan rezim statistik pada saham [TICKER]
atau universe [UNIVERSE].

Bandingkan rolling volatility, return distribution,
correlation, volume, dan metrik kompleksitas.
Gunakan change-point detection atau model regime yang sesuai.

Tampilkan:
- tanggal/periode kandidat perubahan;
- variabel yang berubah;
- besaran perubahan;
- ketidakpastian;
- kestabilan hasil;
- kemungkinan penjelasan alternatif.

Jangan menyatakan bahwa perubahan rezim menjamin arah harga.
```

## 17.4 Analisis network saham

```text
Bangun dynamic correlation network untuk universe saham [UNIVERSE].

Jelaskan:
- definisi node dan edge;
- return frequency;
- correlation method;
- rolling window;
- threshold/sparsification;
- centrality;
- communities;
- network density;
- perubahan antarperiode.

Buat network graph dan heatmap. Uji kestabilan hasil
terhadap perubahan window dan threshold.
```

---

# 18. KPI dan Acceptance Criteria

## 18.1 KPI data
- data completeness;
- timestamp consistency;
- corporate action coverage;
- source reliability;
- missing/duplicate rate;
- data freshness.

## 18.2 KPI riset
- reproducibility rate;
- robustness across windows;
- sensitivity to parameters;
- stability across stocks;
- false-positive rate;
- experiment documentation completeness.

## 18.3 Acceptance checklist

- [ ] Hanya instrumen saham yang diproses.
- [ ] Sumber dan timestamp data ditampilkan.
- [ ] Corporate action ditangani.
- [ ] Return series dapat direproduksi.
- [ ] Fat-tail analysis memiliki goodness-of-fit checks.
- [ ] Volatility clustering diuji dengan lebih dari satu ukuran.
- [ ] Hurst/DFA disertai keterbatasan.
- [ ] Multifractal analysis menggunakan robustness checks.
- [ ] RMT memiliki benchmark dan asumsi jelas.
- [ ] Network graph memiliki definisi edge transparan.
- [ ] Regime detection diuji pada data berbeda.
- [ ] Bubble/herding output memiliki false-positive warnings.
- [ ] Data order book tidak diasumsikan tersedia.
- [ ] Grafik membedakan aktual dan simulasi.
- [ ] Semua eksperimen memiliki ID dan versi.
- [ ] Tidak ada klaim kausal tanpa desain yang mendukung.
- [ ] Tidak ada sinyal transaksi otomatis dari hasil econophysics.

---

# 19. Roadmap Implementasi

## Phase 1 — Statistical Foundation
- stock data ingestion;
- data quality;
- adjusted returns;
- distribution analysis;
- volatility clustering;
- autocorrelation;
- dashboard dasar.

**Output:** profil statistik saham.

## Phase 2 — Scaling & Complexity
- DFA/DMA;
- Hurst estimation;
- entropy;
- multifractal analysis;
- robustness testing.

**Output:** profil scaling dan kompleksitas.

## Phase 3 — Correlation & Network
- correlation matrix;
- RMT;
- eigenvalue analysis;
- network graph;
- community detection;
- dynamic network.

**Output:** peta keterhubungan saham.

## Phase 4 — Regime & Instability
- regime detection;
- change-point;
- herding research;
- bubble-like anomaly research;
- liquidity stress indicators.

**Output:** monitor perubahan kondisi dan risiko pasar.

## Phase 5 — Advanced Research
- order book microstructure;
- agent-based simulation;
- cross-sectional studies;
- automated research reports;
- integration API ke modul risk/quant.

**Output:** laboratorium riset kompleksitas pasar saham.

---

# 20. Batasan dan Interpretasi

1. Pasar saham adalah sistem adaptif. Hubungan statistik dapat berubah setelah pelaku pasar menyesuaikan perilaku.
2. Model yang cocok pada satu bursa belum tentu cocok pada bursa lain.
3. Data harian dan data tick menjawab pertanyaan berbeda.
4. Hurst exponent, entropy, dan multifractal spectrum bukan tombol prediksi harga.
5. Korelasi jaringan tidak membuktikan contagion kausal.
6. Bubble detection dapat menghasilkan false positive dan false negative.
7. Simulasi agent-based menjelaskan konsekuensi asumsi, bukan memastikan perilaku nyata.
8. Statistik signifikan belum tentu bernilai ekonomi.
9. Hasil perlu dievaluasi ulang ketika aturan bursa, struktur pasar, dan kualitas data berubah.

---

# 21. Referensi Akademik Awal

1. **Chakraborti, A., Toke, I. M., Patriarca, M., & Abergel, F. (2011).** *Econophysics Review: I. Empirical Facts*. Quantitative Finance, 11(7), 991–1012.  
   https://doi.org/10.1080/14697688.2010.539248  
   Landasan stylized facts, return distribution, volatility, order book, korelasi, RMT, dan network.

2. **Chakraborti et al. (2009).** *Econophysics: Empirical facts and agent-based models*.  
   https://arxiv.org/abs/0909.1974  
   Tinjauan empiris dan pendekatan agent-based modeling.

3. **Liang, Y., Yang, G., & Huang, J.-P. (2013).** *Progress in physical properties of Chinese stock markets*. Frontiers of Physics, 8, 438–450.  
   https://doi.org/10.1007/s11467-013-0366-0  
   Metode distribution, correlation, DFA, DMA, dan multifractal pada data saham.

4. **Raddant, M. & Di Matteo, T. (2023).** *A look at financial dependencies by means of econophysics and financial economics*.  
   https://doi.org/10.1007/s11403-023-00389-6  
   Kajian dependensi finansial dan complex networks.

5. **Cont, R. (2001).** *Empirical properties of asset returns: stylized facts and statistical issues*.  
   https://doi.org/10.1080/713665670  
   Referensi penting mengenai karakter empiris return aset.

Referensi tersebut merupakan titik awal riset, bukan bukti bahwa setiap metode cocok untuk setiap saham atau bursa. Implementasi harus melakukan validasi empiris sendiri.

---

# 22. Rekomendasi Akhir

Bangun Econophysics Intelligence sebagai **laboratorium riset pasar saham**, bukan mesin sinyal beli-jual.

Urutan prioritas:

**Data Audit → Statistical Physics → Scaling & Complexity → Correlation & RMT → Network Science → Regime Detection → Herding/Bubble Research → Microstructure → Agent-Based Simulation.**

Pemisahan dengan modul Algorithmic Trading harus dipertahankan:

| Econophysics Intelligence | Algorithmic Trading |
|---|---|
| Memahami struktur pasar | Mencari dan mengeksekusi peluang |
| Mengukur kompleksitas | Menguji aturan transaksi |
| Menganalisis distribusi dan scaling | Mengoptimalkan entry/exit |
| Memetakan hubungan antar saham | Mengelola posisi dan order |
| Mengidentifikasi perubahan rezim | Menyesuaikan strategi |
| Menghasilkan research insights | Menghasilkan trade proposals |

**Prinsip penutup:** Econophysics membantu menjawab bagaimana pasar saham berperilaku sebagai sistem kompleks, bagaimana risiko menyebar, dan bagaimana struktur pasar berubah. Ia tidak menjanjikan kemampuan mengetahui harga berikutnya. Nilai utamanya adalah menghasilkan pemahaman pasar yang lebih dalam, terukur, dan dapat dipertanggungjawabkan.
