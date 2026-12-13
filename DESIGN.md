# DESIGN.md — Sistem Desain & Token WealthRio Meridian v3.0

> Dokumen desain ini merupakan referensi resmi token visual, sistem legenda semantik berbasis warna dan bentuk, hierarki tipografi, serta standar aksesibilitas yang diimplementasikan pada [src/index.css](file:///home/antigravity/shoesre7-wq/WealthRio/src/index.css), [src/lib/designTokens.ts](file:///home/antigravity/shoesre7-wq/WealthRio/src/lib/designTokens.ts), dan [tokens.json](file:///home/antigravity/shoesre7-wq/WealthRio/design-system/wealthterminal/tokens.json).

---

## 1. Filosofi Desain WealthRio Meridian v3.0
- **Presisi Terminal Institusional:** Kontras tajam namun nyaman untuk sesi riset panjang, garis batas 1px yang bersih, serta kepadatan fleksibel (`compact` / `default` / `comfortable`).
- **Dual-Theme Adaptif:** Mode terang *Institutional Daylight* (`#F3F5F8` / `#FFFFFF`) dan mode gelap *Obsidian Terminal* (`#0D1219` / `#161F2C`) dengan `color-scheme` sinkron dan dukungan `@media (forced-colors: active)`.
- **Legenda Semantik Berbasis Warna + Bentuk (WCAG 1.4.1):** Setiap status asal data atau kategori analitik (Aktual, Asumsi, Kuantitatif, Simulasi, Acuan, Risiko, Sintesis AI) ditandai menggunakan warna token + bentuk geometris unik + label teks bersih tanpa tanda baca teknis mentah seperti `[PROXY]` atau `_`.
- **Tipografi Numerik Tabular:** Seluruh harga IDR, rasio, bobot, dan return menggunakan `tabular-nums lining-nums` agar kolom tabel sejajar vertikal sempurna.

---

## 2. Token Permukaan & Aksen Inti

| Token CSS | Light Mode | Dark Mode (`.dark`) | Peran Semantik |
|---|---|---|---|
| `--wt-bg` | `#F3F5F8` | `#0D1219` | Kanvas latar belakang utama |
| `--wt-surface` | `#FFFFFF` | `#161F2C` | Permukaan panel, kartu, baris tabel |
| `--wt-elevated` | `#EDF1F6` | `#1E2A3A` | Header tabel, permukaan hover, kontrol tersegmentasi |
| `--wt-text` | `#102033` | `#EEF2F7` | Teks primer & angka KPI utama (> 13:1 kontras) |
| `--wt-muted` | `#4A607A` | `#9BA9BC` | Label sekunder & metadata (> 6:1 kontras) |
| `--wt-border` | `#D8E1EB` | `#273447` | Batas kartu dan pemisah tabel |
| `--wt-blue` | `#0B5ED7` | `#58B4FF` | Tautan utama, tab aktif, aksen interaktif |
| `--wt-positive` | `#157347` | `#2DD4A0` | Laba, imbal hasil positif, status sehat |
| `--wt-negative` | `#C1272D` | `#FF747D` | Rugi, drawdown, peringatan kritis |
| `--wt-warning` | `#B45309` | `#F5B74F` | Waspada, batas mendekati ambang |

---

## 3. Token Legenda Semantik (7 Kategori)

| Kategori | Warna & Bentuk | Token Light (Teks / Latar) | Token Dark (Teks / Latar) | Cakupan Modul Relevan |
|---|---|---|---|---|
| **Data Pasar Aktual** | Hijau Zamrud (Lingkaran) | `#0F6B43` / `#ECFDF5` | `#34D399` / `rgba(16,185,129,0.14)` | Dasbor, Pasar BEI, Daftar Perusahaan Terbuka, Portofolio, Data Center |
| **Asumsi & Estimasi Model** | Biru Meridian (Belah Ketupat) | `#0B53C1` / `#EFF6FF` | `#60A5FA` / `rgba(59,130,246,0.15)` | Lab Valuasi, Research Workbench, Smart Money Lab, Strategy Builder |
| **Indikator Kuantitatif** | Teal Sian (Segi Enam) | `#0E697F` / `#ECFEFF` | `#22D3EE` / `rgba(6,182,212,0.15)` | Screener, Analisis Teknikal, Physics Surge, Ekonometrika, Smart Money |
| **Simulasi & Proyeksi** | Ungu Violet (Persegi) | `#6D28D9` / `#F5F3FF` | `#C4B5FD` / `rgba(139,92,246,0.16)` | Backtesting, Monte Carlo, Walk-Forward, Digital Twin, Simulasi Multi-Industri |
| **Acuan & Indeks** | Amber Emas (Cincin) | `#9A4D08` / `#FFFBEB` | `#FBBF24` / `rgba(245,158,11,0.15)` | Pasar BEI, Obligasi SBN, Analitik Risiko, Kalender Ekonomi |
| **Risiko & Peringatan** | Merah Koral (Segitiga) | `#B4232C` / `#FEF2F2` | `#FB7185` / `rgba(244,63,94,0.15)` | Analitik Risiko, Risk Surveillance, Quality Validation |
| **Sintesis AI Terverifikasi** | Magenta Plum (Bintang) | `#9D174D` / `#FDF2F8` | `#F472B6` / `rgba(236,72,153,0.15)` | Riset & AI, Daily Brief, Asisten Riset Otonom, Debat Tesis |

---

## 4. Palet Seri Grafik Finansial (`--wt-chart-1` s.d. `--wt-chart-8`)
- Light: `#0B5ED7`, `#157347`, `#7C3AED`, `#0891B2`, `#D97706`, `#C1272D`, `#DB2777`, `#475569`
- Dark: `#58B4FF`, `#2DD4A0`, `#A78BFA`, `#22D3EE`, `#FBBF24`, `#FB7185`, `#F472B6`, `#94A3B8`
