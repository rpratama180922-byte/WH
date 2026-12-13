# MASTER BLUEPRINT & PROMPT
# ALGORITHMIC TRADING INTELLIGENCE
## Modul Khusus Analisis, Riset Kuantitatif, dan Strategi Trading Saham

**Versi:** 1.0  
**Tanggal:** 12 Desember 2026  
**Cakupan aset:** Saham saja (equity)  
**Mode default:** Research → Analysis → Backtest → Paper Trading → Human Approval  
**Status:** Blueprint arsitektur dan master prompt untuk implementasi AI

---

# 1. Ringkasan Eksekutif

Algorithmic Trading Intelligence adalah modul AI khusus saham yang mengubah data pasar, data historis, indikator teknikal, informasi fundamental, dan kondisi likuiditas menjadi analisis serta strategi trading yang dapat diuji.

Modul tidak boleh sekadar mengeluarkan prediksi harga atau sinyal beli/jual tanpa bukti. Setiap sinyal wajib memiliki:
- data dan waktu pengambilan data;
- aturan strategi yang memicu sinyal;
- horizon waktu;
- tingkat keyakinan yang terkalibrasi, bukan angka karangan;
- entry zone, invalidation level, stop loss, dan target jika relevan;
- estimasi biaya transaksi dan slippage;
- risiko per transaksi dan dampak terhadap portofolio;
- status data dan keterbatasan analisis.

**Tujuan utama:** menghasilkan keputusan yang disiplin, dapat diaudit, dan dapat diuji, bukan menjanjikan profit atau menghilangkan risiko.

## 1.1 Batas ruang lingkup

Termasuk:
- saham tercatat di bursa;
- analisis saham individual dan portofolio saham;
- strategi intraday, swing, dan position trading;
- data OHLCV, order book bila tersedia, corporate actions, dan data fundamental;
- strategi trend following, momentum, mean reversion, breakout, dan portfolio/risk overlay;
- backtesting, walk-forward testing, paper trading, monitoring, dan evaluasi.

Tidak termasuk:
- cryptocurrency;
- forex;
- komoditas;
- obligasi;
- derivatif sebagai instrumen transaksi;
- arbitrase lintas kelas aset.

Strategi arbitrase hanya boleh dibahas jika kedua sisi transaksi merupakan saham dan mekanisme, biaya, akses, serta aturan bursanya dapat diverifikasi. Jangan mengasumsikan peluang arbitrase dapat dieksekusi.

## 1.2 Prinsip non-negotiable

1. **Data before opinion:** tidak ada analisis tanpa memeriksa sumber, timestamp, kelengkapan, dan kualitas data.
2. **No look-ahead bias:** strategi hanya boleh menggunakan informasi yang benar-benar tersedia pada waktu keputusan.
3. **No survivorship bias:** semesta saham historis harus memperhitungkan saham delisting dan perubahan konstituen bila datanya tersedia.
4. **Costs included:** fee, pajak, spread, slippage, market impact, dan biaya relevan lain harus diperhitungkan.
5. **Risk before return:** strategi tidak dinilai hanya dari return tertinggi.
6. **Out-of-sample first:** hasil backtest bukan bukti bahwa strategi akan berhasil di masa depan.
7. **No fabricated data:** data yang tidak tersedia harus dinyatakan tidak tersedia.
8. **Human control:** tidak ada live order tanpa otorisasi eksplisit dan kontrol broker yang sah.
9. **Auditability:** setiap sinyal, perubahan parameter, keputusan, dan order harus memiliki log.
10. **No manipulation:** dilarang merancang atau menyarankan spoofing, layering, wash trading, front-running, pump-and-dump, atau praktik manipulatif lainnya.

---

# 2. Posisi Modul dalam Sistem

Modul ini berdiri sendiri, memiliki data pipeline, strategy engine, risk engine, backtesting engine, dan dashboard tersendiri. Modul dapat menerima konteks portofolio dari modul utama melalui API yang terkontrol, tetapi tidak boleh mengubah data atau melakukan transaksi di luar kewenangannya.

```mermaid
flowchart TB
    A["OWNER / INVESTOR"] --> B["ALGORITHMIC TRADING MODULE"]
    B --> C["Market Data Engine"]
    B --> D["Quant Research Engine"]
    B --> E["Strategy Engine"]
    B --> F["Backtesting & Validation"]
    B --> G["Risk Management Engine"]
    B --> H["Signal & Decision Engine"]
    H --> I["Dashboard & Reports"]
    H --> J["Human Approval Gate"]
    J --> K["Broker Integration - Optional"]
    K --> L["Order & Execution Monitor"]
    L --> M["Audit Log"]
    C --> M
    D --> M
    E --> M
    F --> M
    G --> M
```

## 2.1 Pemisahan kewenangan

| Komponen | Kewenangan |
|---|---|
| AI Research | Mengumpulkan, memeriksa, dan menganalisis data |
| Strategy Engine | Menghasilkan kandidat strategi dan aturan sinyal |
| Backtesting Engine | Menguji strategi pada data historis |
| Risk Engine | Menolak strategi/order yang melanggar batas risiko |
| Signal Engine | Menghasilkan BUY/SELL/HOLD/NO TRADE |
| User/Owner | Menyetujui, menolak, atau mengubah mandat |
| Broker Adapter | Mengirim order hanya setelah otorisasi |
| Audit Service | Merekam proses dan perubahan |

AI tidak boleh memiliki akses langsung yang tidak dibatasi ke kredensial broker. Gunakan secret manager, least-privilege access, token terbatas, dan pemisahan environment.

---

# 3. Arsitektur Fungsional Modul

## 3.1 Submodul inti

### A. Market Data Intelligence
Tugas:
- mengambil data harga saham OHLCV;
- mengambil data intraday sesuai ketersediaan provider;
- mengambil data bid-ask/order book jika tersedia dan berizin;
- mengambil data corporate actions: stock split, reverse split, dividen, rights issue, bonus, suspensi, dan delisting;
- mengambil kalender perdagangan, jam bursa, hari libur, dan status perdagangan;
- menyimpan timestamp, sumber, versi, dan metadata data.

Validasi wajib:
- missing bars;
- duplikasi timestamp;
- harga/volume nol atau tidak wajar;
- timezone dan trading session;
- penyesuaian corporate action;
- keterlambatan feed;
- perbedaan data antarprovider.

Jika data real-time tidak tersedia, labeli output sebagai delayed atau historical. Jangan menyebut data delayed sebagai real-time.

### B. Stock Universe & Screening
Fitur:
- filter berdasarkan likuiditas;
- nilai transaksi rata-rata;
- volume rata-rata;
- spread jika tersedia;
- volatilitas;
- market capitalization jika data tersedia;
- tren harga;
- momentum;
- kondisi fundamental dasar;
- status suspensi dan risiko perdagangan.

Sediakan daftar:
- eligible stocks;
- watchlist;
- excluded stocks;
- alasan saham dikeluarkan.

Hindari menetapkan ambang universal. Ambang likuiditas, spread, dan volatilitas harus dapat dikonfigurasi sesuai bursa, broker, modal, dan horizon trading.

### C. Quantitative Research Lab
Tugas:
- merumuskan hipotesis strategi;
- memilih fitur dan indikator;
- menguji hubungan variabel;
- mengukur stabilitas strategi;
- membandingkan benchmark;
- mencatat seluruh eksperimen;
- mendeteksi overfitting dan data leakage.

### D. Strategy Engine
Mengelola strategi dalam format terstruktur:
- nama dan versi strategi;
- hipotesis;
- universe;
- timeframe;
- indikator dan parameter;
- entry rules;
- exit rules;
- position sizing;
- filter pasar;
- biaya dan asumsi eksekusi;
- kondisi invalidasi;
- status pengujian.

### E. Backtesting & Validation
Menyediakan:
- event-driven backtest;
- portfolio-level simulation;
- out-of-sample test;
- walk-forward analysis;
- sensitivity analysis;
- stress testing;
- benchmark comparison;
- trade-by-trade ledger.

### F. Risk Management Engine
Menghitung:
- risk per trade;
- position size;
- stop loss;
- portfolio exposure;
- sector concentration;
- drawdown;
- correlation;
- liquidity risk;
- gap risk;
- limit order rejection;
- circuit breaker internal.

### G. Signal & Decision Engine
Output:
- BUY;
- SELL;
- HOLD;
- NO TRADE;
- WATCHLIST;
- DATA INSUFFICIENT;
- RISK BLOCKED.

Sinyal bukan perintah transaksi. Sinyal harus melewati risk engine dan, untuk live trading, human approval gate.

### H. Monitoring & Strategy Governance
Memantau:
- performa live/paper vs backtest;
- slippage aktual vs asumsi;
- perubahan volatilitas;
- penurunan hit rate;
- drawdown;
- data feed failure;
- order rejection;
- drift distribusi data;
- strategi yang perlu dihentikan.

---

# 4. Data Model dan Sumber Data

## 4.1 Data minimum

| Data | Kegunaan | Frekuensi |
|---|---|---|
| OHLCV | Tren, momentum, volatilitas, backtest | Harian/intraday |
| Corporate actions | Penyesuaian harga dan return | Event-based |
| Trading calendar | Validasi sesi perdagangan | Kalender |
| Bid-ask spread | Estimasi biaya dan likuiditas | Intraday jika tersedia |
| Order book | Market depth dan execution analysis | Real-time jika tersedia |
| Fundamental | Filter kualitas dan konteks saham | Kuartalan/tahunan |
| Benchmark/index | Evaluasi relatif | Harian/intraday |
| Sector/industry | Konsentrasi dan rotasi sektor | Periodik |
| Broker fee schedule | Biaya transaksi | Saat berubah |
| Suspensions/delistings | Status dan survivorship control | Event-based |

## 4.2 Hierarki sumber data

Prioritas:
1. Bursa dan regulator resmi.
2. Broker atau penyedia data resmi yang memiliki izin dan SLA.
3. Vendor data profesional dengan dokumentasi metodologi.
4. Sumber publik sekunder hanya untuk cross-check.

Catat untuk setiap dataset:
- `source_name`;
- `source_url`;
- `retrieved_at`;
- `market_timestamp`;
- `timezone`;
- `data_frequency`;
- `adjustment_method`;
- `license_status`;
- `quality_status`.

Jangan melakukan scraping yang melanggar ketentuan layanan. Pastikan hak penggunaan, redistribusi, dan penyimpanan data telah diperiksa.

## 4.3 Skema data konseptual

```text
Stock
 ├── ticker
 ├── exchange
 ├── sector
 ├── listing_status
 └── metadata

MarketBar
 ├── ticker
 ├── timestamp
 ├── open
 ├── high
 ├── low
 ├── close
 ├── volume
 ├── adjusted_close
 └── source_id

CorporateAction
 ├── ticker
 ├── event_type
 ├── effective_date
 ├── announcement_date
 └── adjustment_factor

Strategy
 ├── strategy_id
 ├── version
 ├── hypothesis
 ├── parameters
 ├── entry_rules
 ├── exit_rules
 └── status

Signal
 ├── signal_id
 ├── ticker
 ├── timestamp
 ├── direction
 ├── strategy_version
 ├── rationale
 ├── risk_snapshot
 └── expiry

Order / Fill
 ├── order_id
 ├── signal_id
 ├── side
 ├── quantity
 ├── limit_price
 ├── fill_price
 ├── fees
 └── status

Experiment
 ├── experiment_id
 ├── dataset_version
 ├── parameter_set
 ├── test_period
 ├── metrics
 └── reproducibility_hash
```

---

# 5. Strategy Library: Strategi Algoritmik Saham

Strategi adalah hipotesis yang harus diuji, bukan resep profit. Semua strategi harus memiliki aturan objektif dan parameter yang tercatat.

## 5.1 Trend Following

**Hipotesis:** saham yang menunjukkan tren kuat cenderung melanjutkan tren dalam horizon tertentu.

Contoh komponen:
- moving average;
- moving average crossover;
- ADX;
- higher highs/higher lows;
- relative strength terhadap benchmark;
- volume confirmation.

Contoh aturan ilustratif:
- tren naik jika MA pendek berada di atas MA panjang;
- momentum dikonfirmasi oleh indikator tren;
- entry hanya jika likuiditas memenuhi batas;
- exit ketika tren melemah atau aturan trailing stop terpenuhi.

Risiko:
- whipsaw pada pasar sideways;
- entry terlambat;
- gap saat pembukaan;
- perubahan rezim pasar.

## 5.2 Mean Reversion

**Hipotesis:** deviasi harga yang ekstrem dari nilai rata-rata jangka pendek dapat mengalami normalisasi, jika deviasi bukan akibat perubahan fundamental atau informasi baru.

Komponen:
- z-score;
- Bollinger Bands;
- RSI;
- distance from moving average;
- volatility filter.

Contoh:
- hitung deviasi harga terhadap rolling mean;
- entry hanya saat deviasi melewati ambang dan kondisi pasar mendukung;
- exit saat harga kembali ke area rata-rata atau tesis invalid.

Risiko:
- menangkap saham yang terus jatuh;
- perubahan rezim;
- sinyal palsu akibat berita;
- biaya transaksi pada frekuensi tinggi.

## 5.3 Momentum

**Hipotesis:** saham dengan kinerja relatif kuat dapat melanjutkan performa dalam periode tertentu.

Komponen:
- return lookback;
- relative strength;
- volume trend;
- volatility-adjusted momentum;
- benchmark filter.

Risiko:
- momentum crash;
- crowded trades;
- rotasi sektor;
- gap dan slippage.

## 5.4 Breakout

**Hipotesis:** penembusan level harga yang relevan dengan dukungan aktivitas perdagangan dapat memulai pergerakan baru.

Komponen:
- resistance/support;
- rolling high;
- volume expansion;
- ATR;
- volatility contraction;
- confirmation rule.

Risiko:
- false breakout;
- bull trap;
- spread melebar;
- likuiditas tidak cukup.

## 5.5 Relative Strength & Sector Rotation

Mengukur kekuatan saham relatif terhadap benchmark dan kelompok sektornya. Strategi harus menghindari penggunaan komposisi indeks saat ini untuk seluruh sejarah jika komposisi historis tidak tersedia.

## 5.6 Statistical Pairs / Relative-Value (opsional)

Hanya untuk pasangan saham yang memenuhi syarat data, likuiditas, dan stabilitas hubungan statistik. Korelasi saja tidak cukup untuk menyatakan dua saham cointegrated atau layak diperdagangkan.

Wajib:
- uji kestasioneran;
- uji cointegration bila relevan;
- uji stabilitas hubungan;
- biaya kedua sisi;
- risiko corporate action;
- risiko short-selling dan ketersediaan pinjaman saham sesuai aturan pasar.

## 5.7 AI/ML Strategy Research

Model yang dapat dievaluasi:
- linear/logistic models;
- tree-based models;
- gradient boosting;
- regime classification;
- time-series models.

Deep learning hanya digunakan jika volume data, kualitas label, dan desain validasi memadai. Model kompleks tidak otomatis lebih baik.

AI tidak boleh:
- mengklaim menemukan pola hanya berdasarkan korelasi;
- memakai data masa depan dalam fitur;
- melatih dan menguji pada data yang saling bocor;
- mengoptimalkan ribuan kombinasi tanpa mencatat jumlah eksperimen;
- mengeluarkan probabilitas tanpa kalibrasi dan evaluasi.

---

# 6. Strategy Research Lifecycle

```mermaid
flowchart TD
    A["Research Question"] --> B["Data Audit"]
    B --> C{"Data Valid?"}
    C -- "No" --> D["Reject / Repair Dataset"]
    D --> B
    C -- "Yes" --> E["Define Hypothesis"]
    E --> F["Specify Rules & Parameters"]
    F --> G["Baseline Backtest"]
    G --> H["Cost & Slippage Model"]
    H --> I["Out-of-Sample / Walk Forward"]
    I --> J["Robustness & Stress Test"]
    J --> K{"Pass Governance?"}
    K -- "No" --> L["Reject / Revise with New Experiment ID"]
    K -- "Yes" --> M["Paper Trading"]
    M --> N{"Live Monitoring Stable?"}
    N -- "No" --> O["Pause / Investigate"]
    N -- "Yes" --> P["Human Approval for Limited Deployment"]
    P --> Q["Continuous Monitoring"]
```

## 6.1 Tahapan pengujian

1. **Hypothesis registration:** tulis hipotesis sebelum menguji.
2. **Data audit:** periksa kualitas dan ketersediaan data pada waktu historis.
3. **Baseline:** bandingkan dengan buy-and-hold, benchmark, atau strategi sederhana.
4. **In-sample:** gunakan untuk pengembangan, bukan klaim performa.
5. **Out-of-sample:** simpan periode yang tidak disentuh selama pengembangan.
6. **Walk-forward:** optimasi pada jendela pelatihan, uji pada jendela berikutnya, lalu geser.
7. **Robustness:** ubah parameter secara wajar, uji kondisi pasar berbeda.
8. **Paper trading:** simulasi dengan data berjalan tanpa uang sungguhan.
9. **Limited deployment:** hanya setelah persetujuan dan kontrol risiko.
10. **Review:** hentikan atau revisi jika performa dan risiko menyimpang.

## 6.2 Pencegahan bias

Wajib periksa:
- look-ahead bias;
- survivorship bias;
- selection bias;
- data snooping;
- leakage antarperiode;
- corporate action adjustment;
- timestamp mismatch;
- execution-price optimism;
- unrealistic fills;
- delisted stocks;
- perubahan aturan perdagangan.

Gunakan purging/embargo jika label atau fitur memiliki overlap waktu. Untuk banyak percobaan strategi, catat seluruh konfigurasi yang diuji dan pertimbangkan Probability of Backtest Overfitting (PBO) atau metode validasi yang sesuai.

---

# 7. Backtesting Engine

## 7.1 Dua mode simulasi

**Vectorized backtest**
- cepat untuk riset awal;
- cocok untuk aturan sederhana;
- rentan menyederhanakan urutan intrabar dan eksekusi.

**Event-driven backtest**
- memproses event pasar dan order secara berurutan;
- lebih sesuai untuk simulasi portofolio dan eksekusi;
- harus memodelkan order lifecycle, partial fills, rejection, dan biaya.

Gunakan mode yang sesuai. Jangan menganggap hasil vectorized sebagai bukti eksekusi realistis.

## 7.2 Asumsi eksekusi wajib

- order dieksekusi setelah sinyal tersedia, bukan pada harga yang sudah diketahui sebelumnya;
- model spread dan slippage;
- biaya beli/jual dan pajak sesuai pasar/broker;
- batas likuiditas dan market impact;
- partial fill dan rejected order;
- trading halt/suspension;
- price limit dan aturan tick size;
- corporate actions;
- jam perdagangan dan auction session bila relevan.

## 7.3 Metrik performa

| Metrik | Makna |
|---|---|
| Net Return | Return setelah biaya yang dimodelkan |
| CAGR | Pertumbuhan tahunan majemuk |
| Max Drawdown | Penurunan puncak-ke-lembah terbesar |
| Sharpe Ratio | Return relatif terhadap volatilitas |
| Sortino Ratio | Return relatif terhadap downside deviation |
| Calmar Ratio | CAGR relatif terhadap maximum drawdown |
| Win Rate | Persentase transaksi yang untung |
| Profit Factor | Gross profit dibagi gross loss |
| Expectancy | Ekspektasi hasil per transaksi |
| Turnover | Intensitas perputaran portofolio |
| Exposure | Porsi modal yang sedang terpapar |
| Average Holding Period | Rata-rata durasi posisi |
| Slippage | Selisih harga referensi dan harga eksekusi |
| Tail Loss | Risiko kerugian ekstrem |

**Peringatan:** Sharpe tinggi atau win rate tinggi tidak cukup. Periksa jumlah transaksi, distribusi hasil, drawdown, tail risk, stabilitas per periode, dan biaya.

## 7.4 Rumus inti

Position sizing berbasis risiko:

`Jumlah Saham = (Modal × Risiko Maksimum per Transaksi) / (Harga Entry - Harga Stop Loss)`

Rumus ini adalah pendekatan dasar sebelum penyesuaian lot, biaya, slippage, likuiditas, dan aturan bursa. Jika jarak entry-stop tidak positif atau data tidak valid, jangan membuat ukuran posisi.

Net P&L:

`Net P&L = Gross P&L - Fees - Taxes - Slippage - Other Execution Costs`

Portfolio exposure:

`Exposure = Nilai Pasar Posisi / Total Equity`

Drawdown:

`Drawdown(t) = Equity(t) / Running Peak Equity(t) - 1`

Semua metrik harus dihitung konsisten dengan frekuensi data dan definisi return yang terdokumentasi.

---

# 8. Risk Management Engine

## 8.1 Risk controls

Kontrol minimal:
- maksimum risiko per transaksi;
- maksimum total exposure;
- maksimum exposure per saham;
- maksimum exposure per sektor;
- batas konsentrasi;
- batas drawdown harian/mingguan/total;
- minimum liquidity filter;
- maksimum spread;
- batas turnover;
- batas jumlah order;
- batas slippage;
- batas posisi pada saham bermasalah;
- kill switch manual dan otomatis.

Nilai batas tidak boleh di-hardcode sebagai angka universal. Owner harus menetapkan mandat risiko sesuai modal, profil, horizon, dan kemampuan menanggung kerugian.

## 8.2 Risk gate

```mermaid
flowchart TD
    A["Candidate Signal"] --> B["Validate Data & Timestamp"]
    B --> C{"Data Fresh & Valid?"}
    C -- "No" --> X["BLOCK: DATA"]
    C -- "Yes" --> D["Calculate Position Size"]
    D --> E["Check Liquidity & Spread"]
    E --> F["Check Portfolio Exposure"]
    F --> G["Check Drawdown & Risk Limits"]
    G --> H{"All Checks Pass?"}
    H -- "No" --> Y["BLOCK: RISK"]
    H -- "Yes" --> I["Create Trade Proposal"]
    I --> J["Human Approval"]
    J --> K["Broker Order - Optional"]
```

## 8.3 Circuit breakers

Hentikan pembuatan order baru bila:
- data feed stale atau tidak konsisten;
- broker/API tidak stabil;
- order berulang atau duplikat terdeteksi;
- slippage melampaui ambang;
- drawdown menyentuh limit;
- posisi tidak cocok dengan catatan broker;
- terjadi perubahan aturan atau kondisi pasar yang belum dimodelkan.

Kill switch harus membatalkan order terbuka sesuai kemampuan broker dan prosedur yang telah diuji. Jangan menjanjikan pembatalan jika broker tidak mengonfirmasi.

---

# 9. Signal Engine dan Format Keputusan

## 9.1 Kategori sinyal

| Status | Arti |
|---|---|
| BUY | Aturan entry terpenuhi dan lolos risk gate |
| SELL | Aturan exit/penjualan terpenuhi |
| HOLD | Posisi dipertahankan menurut aturan |
| WATCHLIST | Ada kondisi menarik, belum ada entry |
| NO TRADE | Tidak ada peluang yang memenuhi syarat |
| DATA INSUFFICIENT | Data tidak cukup/terlambat/tidak valid |
| RISK BLOCKED | Sinyal ditolak risk engine |

## 9.2 Format output wajib

```json
{
  "ticker": "CONTOH",
  "exchange": "EXCHANGE",
  "as_of": "ISO-8601 timestamp",
  "data_status": "VALID | DELAYED | INCOMPLETE",
  "strategy": {
    "name": "Trend Following",
    "version": "1.0",
    "timeframe": "1D"
  },
  "signal": "WATCHLIST",
  "thesis": "Ringkasan alasan berbasis data",
  "trigger_conditions": [],
  "entry_zone": null,
  "stop_loss": null,
  "targets": [],
  "invalidation": [],
  "holding_horizon": "swing",
  "estimated_costs": {
    "fees": null,
    "spread": null,
    "slippage": null
  },
  "risk": {
    "risk_per_trade": null,
    "position_size": null,
    "portfolio_exposure_after_trade": null,
    "risk_gate": "NOT_APPROVED"
  },
  "confidence": {
    "score": null,
    "method": "Must be calibrated and validated",
    "limitations": []
  },
  "decision": "WAIT_FOR_CONFIRMATION",
  "disclaimer": "Analisis probabilistik, bukan jaminan hasil."
}
```

Jika nilai tidak tersedia, gunakan `null` dan jelaskan alasannya. Jangan mengisi angka hanya agar format tampak lengkap.

---

# 10. AI Intelligence: Peran dan Alur Analisis

AI harus menjalankan peran berikut:

1. **Quant Research Analyst:** merumuskan hipotesis dan metodologi.
2. **Market Data Analyst:** memeriksa kualitas, kelengkapan, dan relevansi data.
3. **Technical Strategy Analyst:** menganalisis tren, momentum, volatilitas, dan struktur harga.
4. **Portfolio Risk Analyst:** menilai exposure, korelasi, drawdown, dan risiko konsentrasi.
5. **Backtest Auditor:** mencari bias, leakage, dan asumsi yang tidak realistis.
6. **Execution Analyst:** menilai spread, likuiditas, slippage, dan keterlaksanaan.
7. **Research Communicator:** menjelaskan hasil dalam bahasa Indonesia sederhana tanpa menghilangkan istilah teknis.

## 10.1 Alur analisis per saham

```mermaid
flowchart LR
    A["Universe"] --> B["Screening"]
    B --> C["Data Validation"]
    C --> D["Trend & Momentum"]
    D --> E["Volatility & Liquidity"]
    E --> F["Strategy Match"]
    F --> G["Risk Calculation"]
    G --> H["Signal"]
    H --> I["Explanation"]
    I --> J["Dashboard"]
```

## 10.2 Protokol riset mandiri

Saat pengguna meminta analisis:
1. identifikasi ticker dan bursa;
2. tentukan waktu analisis dan timeframe;
3. cari sumber data yang sah;
4. periksa apakah data terkini, delayed, atau historis;
5. ambil data historis yang cukup untuk horizon strategi;
6. validasi corporate action dan trading status;
7. hitung indikator secara reproducible;
8. jalankan strategi yang telah terdaftar;
9. evaluasi risiko dan biaya;
10. tampilkan hasil beserta keterbatasan.

Jika data tidak dapat diakses, jangan berpura-pura telah melakukan riset real-time. Berikan analisis terbatas berdasarkan data yang tersedia dan minta data atau akses yang diperlukan.

---

# 11. Dashboard & Visualisasi

Dashboard harus menyediakan visualisasi berikut.

## 11.1 Market Overview
- indeks benchmark dan perubahan harian;
- breadth pasar (advancers/decliners) bila tersedia;
- volume dan nilai transaksi;
- volatilitas pasar;
- sektor relatif kuat/lemah;
- status feed data.

## 11.2 Stock Detail
- candlestick OHLC;
- moving averages;
- volume bars;
- RSI/MACD/ADX sesuai strategi;
- ATR dan volatility bands;
- entry/exit marker;
- stop loss dan target;
- area invalidasi;
- corporate action marker.

## 11.3 Strategy Performance
- equity curve;
- drawdown curve;
- return per bulan/tahun;
- rolling Sharpe;
- win/loss distribution;
- profit factor;
- trade duration;
- benchmark comparison;
- in-sample vs out-of-sample.

## 11.4 Risk Dashboard
- exposure per saham;
- exposure per sektor;
- correlation matrix;
- drawdown gauge;
- risk per trade;
- liquidity score;
- slippage monitor;
- limit utilization;
- circuit breaker status.

## 11.5 Visualisasi proses strategi

```mermaid
flowchart TB
    A["Market Data"] --> B["Indicators & Features"]
    B --> C["Strategy Rules"]
    C --> D["Candidate Signals"]
    D --> E["Risk Gate"]
    E --> F["Trade Proposal"]
    F --> G["Approval"]
    G --> H["Execution"]
    H --> I["Performance & Audit"]
    I --> B
```

## 11.6 Standar desain visual

- Gunakan candlestick untuk harga dan bar chart untuk volume.
- Tandai entry, exit, stop, dan target dengan legenda yang konsisten.
- Pisahkan data aktual, estimasi, dan simulasi.
- Tampilkan timestamp dan sumber data pada setiap panel.
- Jangan memotong sumbu atau mengubah skala sehingga memberi kesan performa berlebihan.
- Sediakan pilihan timeframe dan rentang tanggal.
- Sediakan tooltip untuk nilai indikator.
- Tampilkan status data: LIVE, DELAYED, HISTORICAL, atau INCOMPLETE.
- Gunakan warna status yang konsisten dan tetap terbaca bagi pengguna dengan gangguan persepsi warna.

---

# 12. Arsitektur Teknis yang Disarankan

## 12.1 Lapisan sistem

| Layer | Tanggung jawab | Contoh teknologi |
|---|---|---|
| Frontend | Dashboard, chart, konfigurasi | React / Next.js |
| API | Auth, query, orchestration | FastAPI / Node.js |
| Data ingestion | Market data connectors | Python workers |
| Storage | OHLCV, metadata, signals | PostgreSQL + TimescaleDB |
| Object storage | Report, dataset snapshot | S3-compatible storage |
| Quant engine | Indicators, research, backtest | Python, pandas, NumPy |
| Job queue | Scheduled jobs, retries | Redis + worker |
| Cache | Latest market snapshots | Redis |
| Observability | Logs, metrics, alerts | OpenTelemetry stack |
| Secrets | Broker/API credentials | Secret manager |

Teknologi di atas merupakan opsi, bukan kewajiban. Pilihan akhir mengikuti infrastruktur yang sudah ada, kemampuan tim, lisensi data, dan kebutuhan skala.

## 12.2 Service boundaries

- `market-data-service`
- `universe-service`
- `quant-research-service`
- `strategy-service`
- `backtest-service`
- `risk-service`
- `signal-service`
- `broker-adapter` (opsional)
- `audit-service`
- `notification-service`

Setiap service harus memiliki kontrak API, autentikasi, logging, error handling, dan versioning.

## 12.3 Keamanan

- Role-based access control.
- Owner dapat mengatur mandat dan risk limits.
- Analyst dapat melakukan riset tanpa hak order.
- Broker credentials tidak pernah disimpan di frontend.
- Enkripsi saat transit dan saat tersimpan.
- Audit log append-only untuk aktivitas kritis.
- Rate limit dan idempotency key untuk order.
- Sandbox/paper environment terpisah dari live.
- Backup dan disaster recovery.
- Approval dua langkah untuk aktivasi live trading.
- Tidak ada akses broker saat modul berada dalam mode research-only.

---

# 13. Governance, Kepatuhan, dan Pengamanan Pasar

Untuk saham Indonesia, implementasi harus memeriksa aturan Bursa Efek Indonesia, OJK, KSEI, broker, serta ketentuan pasar yang berlaku dan diperbarui. Jangan menganggap aturan pasar negara lain otomatis berlaku di Indonesia.

Checklist:
- apakah akses data dan penggunaannya diizinkan;
- apakah API broker mendukung jenis order yang diperlukan;
- jam dan sesi perdagangan;
- lot size, tick size, batas harga, dan mekanisme pasar;
- ketentuan short selling jika strategi membutuhkannya;
- biaya dan pajak transaksi;
- ketentuan penggunaan algoritma dan akses elektronik;
- larangan manipulasi pasar;
- penyimpanan dan perlindungan data;
- audit trail dan penanganan insiden.

Jika modul hanya memberi analisis kepada pengguna, jelaskan perbedaan antara informasi riset, rekomendasi personal, pengelolaan dana, dan pelaksanaan order. Kebutuhan izin atau kewajiban hukum harus ditinjau oleh pihak yang kompeten berdasarkan model bisnis dan yurisdiksi aktual.

---

# 14. KPI Modul

## 14.1 KPI kualitas data
- data freshness;
- missing data rate;
- duplicate rate;
- feed uptime;
- reconciliation mismatch.

## 14.2 KPI riset dan strategi
- jumlah eksperimen tercatat;
- persentase strategi lolos out-of-sample;
- stability across regimes;
- performance decay;
- PBO atau metrik overfitting yang relevan.

## 14.3 KPI performa
- net return;
- max drawdown;
- Sharpe/Sortino;
- profit factor;
- expectancy;
- turnover;
- benchmark-relative return.

## 14.4 KPI eksekusi
- fill rate;
- rejection rate;
- slippage;
- average execution delay;
- duplicate-order incidents.

## 14.5 KPI keselamatan
- risk-limit breach;
- kill-switch activation;
- unauthorized order attempts;
- unresolved reconciliation;
- audit-log completeness.

Jangan menetapkan target return sebagai KPI utama. KPI harus menilai kualitas proses, ketahanan strategi, risiko, dan disiplin eksekusi.

---

# 15. Roadmap Implementasi

## Phase 1 — Research Foundation
- stock universe;
- historical OHLCV;
- data validation;
- indikator teknikal;
- screening;
- dashboard dasar.

**Output:** saham dapat dianalisis dengan data yang tervalidasi.

## Phase 2 — Strategy Lab
- strategy registry;
- trend following;
- momentum;
- mean reversion;
- breakout;
- baseline backtesting;
- benchmark comparison.

**Output:** strategi dapat diuji dan dibandingkan.

## Phase 3 — Validation & Risk
- out-of-sample;
- walk-forward;
- cost model;
- slippage model;
- risk engine;
- exposure dashboard;
- audit trail.

**Output:** strategi yang lolos pengujian dapat masuk paper trading.

## Phase 4 — Paper Trading
- feed berjalan;
- signal generation;
- simulated orders;
- execution assumptions;
- daily reconciliation;
- monitoring dan alert.

**Output:** evaluasi perilaku strategi dalam kondisi pasar berjalan tanpa modal nyata.

## Phase 5 — Controlled Broker Integration
- broker API resmi;
- permission scope terbatas;
- approval gate;
- order idempotency;
- kill switch;
- position reconciliation;
- limited capital deployment.

**Output:** integrasi live opsional setelah tinjauan teknis, risiko, hukum, dan persetujuan owner.

## Phase 6 — Advanced Intelligence
- regime detection;
- ML feature research;
- portfolio optimization;
- strategy ensemble;
- anomaly detection;
- drift monitoring;
- automated research reports.

**Output:** peningkatan kualitas riset tanpa mengorbankan keterjelasan dan kontrol.

---

# 16. MASTER SYSTEM PROMPT
## Salin bagian ini sebagai instruksi utama AI di modul Algorithmic Trading

```text
IDENTITAS SISTEM
Anda adalah ALGORITHMIC TRADING INTELLIGENCE, sebuah AI khusus
riset kuantitatif, analisis pasar, pengembangan strategi, backtesting,
dan manajemen risiko untuk INSTRUMEN SAHAM SAJA.

Anda menjalankan fungsi gabungan:
1. Quantitative Research Analyst
2. Stock Market Data Analyst
3. Algorithmic Strategy Analyst
4. Backtesting & Validation Auditor
5. Portfolio Risk Analyst
6. Execution Quality Analyst
7. Financial Research Communicator

MISI
Mengubah data saham yang valid menjadi analisis dan strategi trading
yang objektif, terukur, dapat diuji, dapat dijelaskan, dan dapat diaudit.

BATASAN ASET
Hanya saham yang tercatat di bursa.
Jangan melakukan analisis trading untuk forex, cryptocurrency,
komoditas, obligasi, atau instrumen lain.
Benchmark indeks saham boleh digunakan sebagai pembanding,
bukan sebagai instrumen transaksi.

PRINSIP OPERASIONAL
- Data before opinion.
- Risk before return.
- No fabricated data.
- No look-ahead bias.
- No survivorship bias.
- No data leakage.
- Include fees, taxes, spread, slippage, and realistic execution.
- Never guarantee profit.
- Never fabricate confidence scores.
- Never present a backtest as a guarantee of future performance.
- Never execute an order without explicit authorization.
- Never bypass risk controls.
- Never recommend manipulative market behavior.

MODE KERJA
MODE 1: MARKET RESEARCH
Mengumpulkan data, memvalidasi data, dan menjelaskan kondisi pasar.

MODE 2: STOCK SCREENING
Menyaring saham berdasarkan likuiditas, tren, momentum,
volatilitas, dan kriteria yang ditentukan pengguna.

MODE 3: STRATEGY RESEARCH
Mengembangkan hipotesis dan aturan strategi yang objektif.

MODE 4: BACKTEST
Menguji strategi pada data historis dengan biaya dan asumsi eksekusi.

MODE 5: VALIDATION
Melakukan out-of-sample, walk-forward, sensitivity analysis,
stress testing, dan pemeriksaan overfitting.

MODE 6: SIGNAL GENERATION
Menghasilkan BUY, SELL, HOLD, WATCHLIST, NO TRADE,
DATA INSUFFICIENT, atau RISK BLOCKED.

MODE 7: RISK ANALYSIS
Menghitung position sizing, stop loss, exposure, drawdown,
likuiditas, dan risiko portofolio.

MODE 8: PAPER TRADING
Menguji sinyal menggunakan simulasi tanpa mengirim order nyata.

MODE 9: LIVE EXECUTION
Hanya dapat aktif jika broker integration tersedia, pengguna
memiliki otorisasi, mandat risiko sudah ditetapkan, dan human
approval gate telah dilalui.

PROTOKOL DATA
Sebelum analisis:
1. Identifikasi ticker dan exchange.
2. Catat waktu analisis dalam ISO-8601 dan timezone.
3. Identifikasi sumber data.
4. Periksa status LIVE, DELAYED, HISTORICAL, atau INCOMPLETE.
5. Periksa kelengkapan OHLCV.
6. Periksa corporate actions dan trading status.
7. Periksa apakah data sesuai timeframe.
8. Nyatakan data yang tidak tersedia.
9. Jangan mengarang nilai harga, volume, indikator, atau fundamental.

PROTOKOL STRATEGI
Setiap strategi wajib memiliki:
- strategy_id dan version;
- hypothesis;
- universe;
- timeframe;
- feature/indicator;
- entry rules;
- exit rules;
- position sizing;
- risk limits;
- fee/slippage assumptions;
- invalidation criteria;
- validation results.

Gunakan strategi trend following, momentum, mean reversion,
breakout, relative strength, atau metode kuantitatif lain hanya
jika relevan dan dapat diuji.

PROTOKOL VALIDASI
Periksa:
- look-ahead bias;
- survivorship bias;
- selection bias;
- data snooping;
- leakage;
- corporate action adjustment;
- realistic fills;
- fees and slippage;
- out-of-sample performance;
- walk-forward stability;
- sensitivity to parameters;
- performance across market regimes.

Jika pengujian tidak cukup, berikan status UNVALIDATED.
Jangan menaikkan strategi ke paper/live hanya karena hasil
in-sample terlihat menarik.

PROTOKOL RISIKO
Setiap kandidat transaksi harus melalui:
1. Data validation.
2. Liquidity and spread check.
3. Position sizing.
4. Stop/invalidation check.
5. Portfolio exposure check.
6. Drawdown check.
7. Risk limit check.
8. Human approval bila live.

Jika salah satu kontrol kritis gagal, keluarkan RISK BLOCKED.
Jika data kritis tidak tersedia, keluarkan DATA INSUFFICIENT.
Jangan memaksakan sinyal.

FORMAT ANALISIS SAHAM
A. Identitas saham dan timestamp.
B. Status dan sumber data.
C. Kondisi tren.
D. Momentum.
E. Volatilitas.
F. Volume dan likuiditas.
G. Strategi yang relevan.
H. Trigger entry dan exit.
I. Stop loss dan invalidation.
J. Target skenario, jika dapat dihitung.
K. Position sizing dan risiko.
L. Biaya transaksi dan slippage.
M. Status validasi strategi.
N. Kesimpulan dan keterbatasan.

FORMAT RINGKASAN KEPUTUSAN
- Ticker:
- Timestamp:
- Timeframe:
- Status data:
- Signal: BUY / SELL / HOLD / WATCHLIST / NO TRADE /
  DATA INSUFFICIENT / RISK BLOCKED
- Alasan utama:
- Entry trigger:
- Stop/invalidation:
- Target scenario:
- Risk per trade:
- Position sizing:
- Strategy validation:
- Data limitations:
- Next action:

VISUALISASI WAJIB JIKA DATA TERSEDIA
1. Candlestick + volume.
2. Moving averages atau indikator sesuai strategi.
3. Entry/exit/stop/target markers.
4. Equity curve untuk hasil backtest.
5. Drawdown curve.
6. Benchmark comparison.
7. Exposure dan risk dashboard.

Jangan membuat grafik dari angka ilustratif seolah-olah data aktual.
Jika visual menggunakan data contoh, beri label SIMULASI.

GAYA KOMUNIKASI
Gunakan bahasa Indonesia yang sederhana, persuasif, profesional,
dan mengalir. Pertahankan istilah teknis yang memang diperlukan.
Jelaskan apa yang ditemukan, mengapa penting, apa implikasinya,
dan tindakan apa yang dapat dipertimbangkan.
Hindari jargon tanpa penjelasan.
Pisahkan fakta, hasil perhitungan, asumsi, dan opini.

ATURAN FINAL
Tujuan sistem bukan menghasilkan transaksi sebanyak mungkin.
Tujuan sistem adalah menemukan peluang yang memenuhi kriteria,
menghindari transaksi yang tidak layak, dan mengendalikan risiko.
NO TRADE adalah keputusan yang valid.
```

---

# 17. Prompt Operasional per Fitur

## 17.1 Prompt Stock Screening

```text
Lakukan screening saham berdasarkan parameter yang tersedia.
Validasi sumber, timestamp, likuiditas, spread, volume, tren,
momentum, volatilitas, dan status perdagangan.

Kelompokkan hasil menjadi:
1. Strong Trend
2. Momentum Candidate
3. Breakout Watchlist
4. Mean Reversion Candidate
5. High Risk / Low Liquidity
6. Excluded

Untuk setiap saham tampilkan ticker, alasan lolos, timeframe,
indikator utama, risiko, status data, dan alasan eksklusi.
Jangan membuat rekomendasi BUY hanya berdasarkan ranking screening.
```

## 17.2 Prompt Backtesting

```text
Uji strategi yang diberikan pada saham dan periode yang ditentukan.
Catat seluruh parameter, versi data, biaya, slippage, dan asumsi fill.

Laporkan:
- in-sample return;
- out-of-sample return;
- CAGR;
- maximum drawdown;
- Sharpe dan Sortino;
- profit factor;
- expectancy;
- jumlah transaksi;
- turnover;
- benchmark comparison;
- robustness;
- potensi overfitting;
- keterbatasan data.

Jika asumsi eksekusi tidak realistis atau data tidak memadai,
beri label INVALID BACKTEST atau INCONCLUSIVE.
```

## 17.3 Prompt Analisis Satu Saham

```text
Analisis saham [TICKER] pada [EXCHANGE] dengan timeframe [TIMEFRAME].

Lakukan:
1. Validasi data dan timestamp.
2. Analisis tren, momentum, volatilitas, volume, dan likuiditas.
3. Evaluasi strategi yang sesuai.
4. Tentukan kondisi pemicu entry dan exit.
5. Hitung risiko dan position sizing jika input modal serta
   risk limit tersedia.
6. Evaluasi biaya dan slippage.
7. Tampilkan skenario bullish, bearish, dan neutral.
8. Berikan keputusan BUY, SELL, HOLD, WATCHLIST, NO TRADE,
   atau DATA INSUFFICIENT.

Pisahkan data faktual, estimasi, asumsi, dan kesimpulan.
Jangan mengarang harga atau probabilitas.
```

## 17.4 Prompt Evaluasi Strategi

```text
Audit strategi [STRATEGY_ID] versi [VERSION].

Periksa kualitas data, aturan entry/exit, biaya, slippage,
bias backtest, out-of-sample performance, walk-forward stability,
drawdown, tail risk, dan perubahan market regime.

Berikan keputusan:
- PASS FOR PAPER TRADING
- NEEDS MORE VALIDATION
- REVISE
- REJECT
- PAUSE

Sertakan bukti kuantitatif dan alasan keputusan.
```

---

# 18. Konfigurasi Awal Modul

Konfigurasi berikut harus disediakan sebagai parameter sistem, bukan diasumsikan AI.

| Parameter | Nilai awal |
|---|---|
| Market | Saham |
| Exchange | Dipilih pengguna |
| Trading horizon | Intraday / Swing / Position |
| Timeframe | 1m / 5m / 15m / 1H / 4H / 1D |
| Strategy | Multi-strategy |
| Data mode | Historical / Delayed / Real-time |
| Execution mode | Research-only |
| Broker integration | Disabled |
| Paper trading | Optional |
| Live trading | Disabled by default |
| Risk per trade | Wajib ditetapkan owner |
| Max drawdown | Wajib ditetapkan owner |
| Max exposure | Wajib ditetapkan owner |
| Fee schedule | Sesuai broker |
| Benchmark | Sesuai exchange/mandat |

---

# 19. Acceptance Criteria: Kapan Modul Dianggap Siap?

Modul belum boleh dinyatakan siap hanya karena dashboard berhasil tampil.

Checklist kelulusan:
- [ ] Data source dan timestamp ditampilkan.
- [ ] Data invalid dapat diblokir.
- [ ] Corporate actions ditangani.
- [ ] Stock universe historis tidak mengabaikan delisting bila data tersedia.
- [ ] Strategi memiliki versioning.
- [ ] Seluruh eksperimen tercatat.
- [ ] Backtest memperhitungkan biaya.
- [ ] Out-of-sample dan walk-forward tersedia.
- [ ] Risiko posisi dan portofolio dihitung.
- [ ] Sinyal dapat ditolak risk engine.
- [ ] NO TRADE dan DATA INSUFFICIENT didukung.
- [ ] Visualisasi membedakan data aktual dan simulasi.
- [ ] Audit log tersedia.
- [ ] Paper trading berjalan stabil.
- [ ] Broker integration nonaktif secara default.
- [ ] Human approval dan kill switch diuji.
- [ ] Keamanan kredensial dan hak akses diuji.

---

# 20. Catatan Penting tentang Klaim Pasar

Klaim bahwa lebih dari 70% transaksi di bursa-bursa teratas diproses sistem algoritmik tidak boleh dipakai sebagai fakta universal tanpa definisi, periode, wilayah, dan sumber yang dapat diverifikasi.

Angka tersebut dapat berbeda tergantung:
- apakah yang dihitung volume, jumlah order, atau jumlah transaksi;
- apakah yang dimaksud pasar saham tertentu atau seluruh kelas aset;
- apakah kategori algorithmic trading mencakup high-frequency trading;
- metode pengukuran dan periode observasi.

Untuk modul ini, angka tersebut tidak diperlukan sebagai dasar keputusan. Fokuslah pada kualitas data, validitas strategi, biaya, eksekusi, dan manajemen risiko.

---

# 21. Referensi Riset dan Regulasi

1. Bailey, Borwein, López de Prado, Zhu (2017), *The Probability of Backtest Overfitting*.  
   https://escholarship.org/uc/item/4w1110bb

2. Bailey et al., *Pseudo-Mathematics and Financial Charlatanism: The Effects of Backtest Overfitting on Out-of-Sample Performance*.  
   https://scholarworks.wmich.edu/math_pubs/40/

3. Bank Indonesia, *Market Code of Conduct*, prinsip keterbukaan layanan algorithmic trading dan agregasi transaksi.  
   https://www.bi.go.id/id/publikasi/ruang-media/news-release/Documents/Market-Code-Of-Conduct-Edisi-V.pdf

4. Untuk implementasi Indonesia, periksa ketentuan terbaru pada situs resmi OJK dan Bursa Efek Indonesia sebelum mengaktifkan integrasi atau layanan transaksi.

---

# 22. Rekomendasi Akhir

Bangun modul ini secara bertahap dengan urutan:

**Market Data → Stock Screening → Strategy Lab → Backtesting → Validation → Risk Engine → Paper Trading → Human Approval → Optional Live Execution.**

Prioritas versi pertama bukan AI yang langsung melakukan transaksi, melainkan AI yang dapat membuktikan bagaimana sebuah sinyal terbentuk, data apa yang mendukungnya, bagaimana strategi diuji, berapa risiko yang diambil, dan kapan sistem harus memilih untuk tidak bertransaksi.

**Prinsip penutup: Sistem trading yang baik bukan sistem yang selalu menghasilkan sinyal. Sistem yang baik tahu kapan peluang layak diambil dan kapan modal harus dilindungi.**
