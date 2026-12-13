/**
 * WealthRio Human-Readable Display Label Sanitizer
 * Mengubah kode internal backend, snake_case, dan penanda teknis mentah
 * menjadi istilah Bahasa Indonesia yang bersih, konsisten, dan mudah dibaca.
 */

const EXACT_LABEL_MAP: Record<string, string> = {
  // Cost basis & portfolio
  AVG_COST: 'Biaya Rata-Rata',
  FIFO: 'FIFO',
  LIFO: 'LIFO',
  CORE_VALUE: 'Nilai Inti',
  CORE_VALUE_DIVIDEND: 'Nilai Inti & Dividen',
  GROWTH: 'Pertumbuhan',
  INCOME: 'Pendapatan Dividen',

  // Data providers & provenance
  YAHOO_IDX: 'Pasar BEI Live',
  YAHOO_FINANCE: 'Pasar Global Live',
  YAHOO_FUNDAMENTALS: 'Laporan Keuangan Emiten',
  IDX_REFERENCE: 'Referensi Bursa BEI',
  IDX_REFERENCE_BASELINE: 'Referensi Dasar BEI',
  BI_MACRO_FEED: 'Referensi Makro BI',
  FRANKFURTER_FX: 'Kurs Referensi ECB',
  OPEN_ER_API: 'Kurs Pasar Global',
  PYTHON_MULTI_SOURCE: 'Kolektor Python Multi-Sumber',
  POSTGRES_GOVERNED: 'Basis Data Terkelola',

  // Data & model provenance categories
  LIVE: 'Data Pasar Aktual',
  MODEL_BASED: 'Estimasi Model',
  SIMULATED: 'Simulasi Stokastik',
  REFERENCE_BENCHMARK: 'Indeks Acuan',
  EXPERIMENTAL_RESEARCH: 'Riset Lanjutan',
  VERIFIED_FACT: 'Fakta Terverifikasi',
  CALCULATED_METRIC: 'Metrik Terhitung',
  ANALYST_ASSUMPTION: 'Asumsi Analis',
  AI_INTERPRETATION: 'Sintesis AI',

  // Ratings & business styles
  STRONG_BUY: 'Beli Kuat',
  BUY: 'Beli',
  HOLD: 'Tahan',
  SELL: 'Jual',
  STRONG_SELL: 'Jual Kuat',
  DEFENSIVE_STABLE: 'Defensif Stabil',
  SECULAR_GROWTH: 'Pertumbuhan Sekuler',
  CYCLICAL_RATE_SENSITIVE: 'Siklikal Sensitif Suku Bunga',
  COMMODITY_CYCLICAL: 'Siklikal Komoditas',

  // Smart money & quant signals
  BANDARMOLOGY_PROXY: 'Aliran Volume Institusional',
  ACCUMULATION_PROXY: 'Akumulasi Volume',
  PROXY_ACCUM_SCORE: 'Skor Akumulasi Volume',
  STRONG_ACCUMULATION: 'Akumulasi Kuat',
  MODERATE_ACCUMULATION: 'Akumulasi Moderat',
  NEUTRAL: 'Netral',
  MODERATE_DISTRIBUTION: 'Distribusi Moderat',
  STRONG_DISTRIBUTION: 'Distribusi Kuat',
  HIGH_CONVICTION: 'Keyakinan Tinggi',
  CONFIRMED: 'Terkonfirmasi',
  PRE_SURGE: 'Pra-Lonjakan',
  WATCH: 'Pantau',
  INSUFFICIENT_DATA: 'Data Belum Memadai',
  DATA_NOT_AVAILABLE: 'Belum Tersedia',

  // Strategy categories & alerts
  ALL: 'Semua',
  TREND: 'Tren',
  MOMENTUM: 'Momentum',
  MEAN_REVERSION: 'Kembali ke Rerata',
  VOLATILITY: 'Volatilitas',
  VOLUME: 'Volume',
  MULTI_FACTOR: 'Multi-Faktor',
  PRICE_ABOVE: 'Harga di Atas',
  PRICE_BELOW: 'Harga di Bawah',
  RVOL_ABOVE: 'Volume Relatif di Atas',
  RSI_ABOVE: 'RSI di Atas',
  RSI_BELOW: 'RSI di Bawah',
  MAIN: 'Papan Utama',
  DEVELOPMENT: 'Papan Pengembangan',
  ACCELERATION: 'Papan Akselerasi',
  NEW_ECONOMY: 'Papan Ekonomi Baru',
};

export function formatEnumLabel(raw: string | null | undefined, fallback = '—'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  const upper = trimmed.toUpperCase();
  if (EXACT_LABEL_MAP[upper]) {
    return EXACT_LABEL_MAP[upper];
  }

  // Strip noisy markers and snake_case underscores cleanly
  return sanitizeUiLabel(trimmed);
}

export function sanitizeUiLabel(text: string | null | undefined): string {
  if (!text) return '';
  let out = text
    .replace(/\[PERINGATAN TRANSPARANSI PROXY\]/gi, 'Catatan Estimasi Model')
    .replace(/\[PROXY\]/gi, '')
    .replace(/\(PROXY\)/gi, '')
    .replace(/\[OHLCV\]/gi, '')
    .replace(/\(OHLCV Proxy\)/gi, '(Estimasi OHLCV)')
    .replace(/\bProxy\s+OHLCV\b/gi, 'Estimasi OHLCV')
    .replace(/\bBandarmology\s+Proxy\b/gi, 'Aliran Volume Institusional')
    .replace(/\bAkumulasi\s+Proxy\b/gi, 'Estimasi Akumulasi')
    .replace(/\bSkor\s+Proxy\b/gi, 'Skor Estimasi')
    .replace(/\bKlasifikasi\s+Proxy\b/gi, 'Klasifikasi Aliran')
    .replace(/\bAvg\s+Proxy\b/gi, 'Rerata Estimasi')
    .replace(/\bBandar\s+Proxy\b/gi, 'Estimasi Aliran')
    .replace(/\bCLV\s+Proxy\b/gi, 'Estimasi CLV')
    .replace(/\bAccum\s+Proxy\b/gi, 'Estimasi Akumulasi')
    .replace(/\bLiq\.\s*Pressure\s+Proxy\b/gi, 'Tekanan Likuiditas')
    .replace(/\bVSA\s+Proxy\b/gi, 'Estimasi VSA')
    .replace(/\bSmart\s+Money\s+Proxy\b/gi, 'Estimasi Smart Money')
    .replace(/\bDATA NOT AVAILABLE\b/gi, 'Data Belum Tersedia')
    .replace(/\bINSUFFICIENT_DATA\b/gi, 'Data Belum Memadai')
    .replace(/\bOBV_MA\b/g, 'OBV MA')
    .replace(/\b([A-Za-z0-9]+)_([A-Za-z0-9_]+)\b/g, (_m, a: string, b: string) => {
      const joined = `${a} ${b.replace(/_/g, ' ')}`;
      return joined
        .split(' ')
        .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join(' ');
    })
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();

  // Remove trailing empty parens left after removing Proxy
  out = out.replace(/\(\s*\)/g, '').replace(/\[\s*\]/g, '').trim();
  return out;
}

export function formatSourceProviderName(code: string | null | undefined): string {
  if (!code) return 'Referensi Bursa BEI';
  const upper = code.trim().toUpperCase();
  return EXACT_LABEL_MAP[upper] ?? sanitizeUiLabel(code);
}
