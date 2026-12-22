import type { TheoryChartKind } from './investmentTheoriesTypes.ts';

export interface DiagramScenarioPreset {
  id: string;
  label: string;
  values: Record<string, number>;
}

export interface LiveEquationToken {
  text: string;
  tone?: 'default' | 'primary' | 'positive' | 'negative' | 'accent';
}

export interface LiveEquationLine {
  symbol: string;
  tokens: LiveEquationToken[];
  insight: string;
}

export const CHART_SCENARIOS: Record<TheoryChartKind, DiagramScenarioPreset[]> = {
  efficient_frontier: [
    { id: 'balanced', label: 'Diversifikasi Ideal', values: { corr: -0.2, rf: 6.25, volSpread: 16 } },
    { id: 'normal', label: 'Pasar Normal', values: { corr: 0.25, rf: 6.25, volSpread: 18 } },
    { id: 'crisis', label: 'Krisis (ρ→0.9)', values: { corr: 0.85, rf: 7.5, volSpread: 28 } },
  ],
  capm_sml: [
    { id: 'defensive', label: 'Defensif (β=0.6)', values: { rf: 6.25, erp: 5.5, beta: 0.6 } },
    { id: 'market', label: 'Indeks Pasar (β=1)', values: { rf: 6.5, erp: 6.0, beta: 1.0 } },
    { id: 'aggressive', label: 'Agresif (β=1.7)', values: { rf: 6.5, erp: 7.0, beta: 1.7 } },
  ],
  dcf_compounding: [
    { id: 'conservative', label: 'Konservatif', values: { growth: 6, discount: 11, mos: 30 } },
    { id: 'base', label: 'Kasus Dasar', values: { growth: 11, discount: 10.5, mos: 25 } },
    { id: 'compounder', label: 'High Compounder', values: { growth: 18, discount: 10, mos: 20 } },
  ],
  candlestick_indicator: [
    { id: 'uptrend', label: 'Tren Naik', values: { period: 14, vol: 2.0, trend: 3.2 } },
    { id: 'sideways', label: 'Sideways', values: { period: 14, vol: 3.0, trend: 0.0 } },
    { id: 'selloff', label: 'Tekanan Jual', values: { period: 10, vol: 4.5, trend: -2.2 } },
  ],
  option_payoff: [
    { id: 'lowiv', label: 'IV Tenang (16%)', values: { strike: 100, iv: 16, premium: 4.5 } },
    { id: 'normal', label: 'Standar (30%)', values: { strike: 100, iv: 30, premium: 7.5 } },
    { id: 'highiv', label: 'Gejolak Tinggi (58%)', values: { strike: 104, iv: 58, premium: 14 } },
  ],
  bond_yield_duration: [
    { id: 'short', label: 'Tenor Pendek (3th)', values: { yield: 6.25, coupon: 6.5, maturity: 3 } },
    { id: 'mid', label: 'FR 10 Tahun', values: { yield: 6.75, coupon: 6.5, maturity: 10 } },
    { id: 'long', label: 'Ultra-Panjang (25th)', values: { yield: 7.25, coupon: 6.75, maturity: 25 } },
  ],
  prospect_utility: [
    { id: 'rational', label: 'Rasional (λ=1)', values: { lossAversion: 1.0, alpha: 1.0, shock: -15 } },
    { id: 'kahneman', label: 'Kahneman (λ=2.25)', values: { lossAversion: 2.25, alpha: 0.88, shock: -18 } },
    { id: 'panic', label: 'Panik Ekstrem (λ=3.2)', values: { lossAversion: 3.2, alpha: 0.78, shock: -24 } },
  ],
  macro_cycle: [
    { id: 'goldilocks', label: 'Goldilocks', values: { rate: 5.0, inflation: 2.2, growth: 5.4 } },
    { id: 'hawkish', label: 'Ketat / Hawkish', values: { rate: 7.5, inflation: 4.5, growth: 4.6 } },
    { id: 'easing', label: 'Pelonggaran', values: { rate: 4.0, inflation: 1.8, growth: 3.8 } },
  ],
  kelly_growth: [
    { id: 'edge_low', label: 'Edge Tipis', values: { winRate: 51, payoff: 1.15, drawdown: 15 } },
    { id: 'balanced', label: 'Edge Solid', values: { winRate: 56, payoff: 1.6, drawdown: 20 } },
    { id: 'asymmetric', label: 'Payoff Asimetris', values: { winRate: 44, payoff: 2.8, drawdown: 25 } },
  ],
  orderflow_micro: [
    { id: 'liquid', label: 'LQ45 Likuid', values: { impact: 0.8, imbalance: 20, liquidity: 88 } },
    { id: 'normal', label: 'Menengah', values: { impact: 1.5, imbalance: 25, liquidity: 58 } },
    { id: 'thin', label: 'Buku Tipis', values: { impact: 2.6, imbalance: 40, liquidity: 25 } },
  ],
  stochastic_fan: [
    { id: 'meanrev', label: 'Reversi Kuat (θ=0.8)', values: { drift: 6, vol: 14, meanRev: 0.8 } },
    { id: 'moderate', label: 'Seimbang', values: { drift: 8, vol: 20, meanRev: 0.3 } },
    { id: 'randomwalk', label: 'Acak / Liar (θ=0)', values: { drift: 10, vol: 36, meanRev: 0 } },
  ],
  esg_sharia_matrix: [
    { id: 'strong', label: 'Unggulan (Lulus)', values: { env: 86, soc: 80, gov: 90 } },
    { id: 'border', label: 'Batas Ambang', values: { env: 70, soc: 66, gov: 72 } },
    { id: 'weak', label: 'Perlu Review', values: { env: 48, soc: 52, gov: 42 } },
  ],
};

function gp(params: Record<string, number>, key: string, fallback: number): number {
  const v = params[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function normCdfEcon(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p =
    d *
    t *
    (0.3193815 +
      t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

export function blackScholesCallEcon(
  s: number,
  k: number,
  t: number,
  r: number,
  sigma: number
): number {
  const T = Math.max(0.01, t);
  const sig = Math.max(0.05, sigma);
  const d1 = (Math.log(s / k) + (r + 0.5 * sig * sig) * T) / (sig * Math.sqrt(T));
  const d2 = d1 - sig * Math.sqrt(T);
  return s * normCdfEcon(d1) - k * Math.exp(-r * T) * normCdfEcon(d2);
}

export function buildLiveEquation(
  kind: TheoryChartKind,
  params: Record<string, number>,
  phase: number
): LiveEquationLine {
  const wave = Math.sin((((phase % 1) + 1) % 1) * Math.PI * 2);

  switch (kind) {
    case 'efficient_frontier': {
      const corr = gp(params, 'corr', 0.25);
      const rf = gp(params, 'rf', 6.25);
      const vol = gp(params, 'volSpread', 18);
      const s1 = Math.max(6, vol * 0.6);
      const s2 = Math.max(10, vol * 1.35);
      const r1 = rf + 2.8;
      const r2 = rf + 9.2;
      let bestSharpe = 0;
      for (let i = 0; i <= 40; i++) {
        const w = i / 40;
        const rp = w * r2 + (1 - w) * r1;
        const vp = Math.sqrt(Math.max(1, w * w * s2 * s2 + (1 - w) * (1 - w) * s1 * s1 + 2 * w * (1 - w) * s1 * s2 * corr));
        bestSharpe = Math.max(bestSharpe, (rp - rf) / vp);
      }
      return {
        symbol: 'σ_p(ρ)',
        tokens: [
          { text: 'Sharpe* = ' },
          { text: `${bestSharpe.toFixed(2)}`, tone: 'positive' },
          { text: '  ←  ρ = ' },
          { text: `${corr.toFixed(2)}`, tone: corr < 0 ? 'positive' : corr > 0.6 ? 'negative' : 'accent' },
          { text: `,  Rf = ${rf.toFixed(2)}%` },
        ],
        insight:
          corr < 0.1
            ? 'Korelasi rendah/negatif melengkungkan frontier jauh ke kiri — manfaat diversifikasi kuat.'
            : corr > 0.6
              ? 'Korelasi tinggi meluruskan frontier — diversifikasi menyempit seperti saat krisis.'
              : 'Geser titik pada kurva atau ubah ρ untuk melihat pergeseran titik singgung CML.',
      };
    }

    case 'capm_sml': {
      const rf = gp(params, 'rf', 6.5);
      const erp = gp(params, 'erp', 6.0);
      const beta = gp(params, 'beta', 1.15);
      const er = rf + beta * erp;
      return {
        symbol: 'E[R]',
        tokens: [
          { text: `${rf.toFixed(2)}%`, tone: 'accent' },
          { text: ' + ' },
          { text: `${beta.toFixed(2)}`, tone: 'primary' },
          { text: ' × ' },
          { text: `${erp.toFixed(2)}%` },
          { text: ' = ' },
          { text: `${er.toFixed(2)}%`, tone: 'positive' },
        ],
        insight: 'Aset di atas garis SML menghasilkan Jensen Alpha positif (undervalued); di bawah garis = overvalued.',
      };
    }

    case 'dcf_compounding': {
      const g = gp(params, 'growth', 11) / 100;
      const d = gp(params, 'discount', 10.5) / 100;
      const mos = gp(params, 'mos', 25) / 100;
      let pv = 0;
      let cf = 100;
      for (let yr = 1; yr <= 10; yr++) {
        cf *= 1 + g;
        pv += cf / Math.pow(1 + d, yr);
      }
      const buy = pv * (1 - mos);
      return {
        symbol: 'V_MoS',
        tokens: [
          { text: `PV(g=${(g * 100).toFixed(1)}%, r=${(d * 100).toFixed(1)}%) = ` },
          { text: `${pv.toFixed(0)}`, tone: 'accent' },
          { text: ` × (1 − ${(mos * 100).toFixed(0)}%) = ` },
          { text: `${buy.toFixed(0)}`, tone: 'positive' },
        ],
        insight: 'Area hijau antara kurva Nilai Intrinsik dan Batas Beli adalah bantal keamanan (Margin of Safety).',
      };
    }

    case 'option_payoff': {
      const k = gp(params, 'strike', 100);
      const iv = gp(params, 'iv', 30);
      const prem = gp(params, 'premium', 7);
      const bep = k + prem;
      return {
        symbol: 'BEP',
        tokens: [
          { text: 'K + Premi = ' },
          { text: `${k.toFixed(0)}`, tone: 'accent' },
          { text: ' + ' },
          { text: `${prem.toFixed(1)}`, tone: 'negative' },
          { text: ' = ' },
          { text: `${bep.toFixed(1)}`, tone: 'positive' },
          { text: `  (IV=${iv.toFixed(0)}%)` },
        ],
        insight: 'Kurva putus-putus Black-Scholes meluruh mendekati garis kaku expiry seiring waktu berjalan (theta decay).',
      };
    }

    case 'bond_yield_duration': {
      const y = gp(params, 'yield', 6.75) / 100;
      const c = gp(params, 'coupon', 6.5) / 100;
      const n = Math.max(1, Math.round(gp(params, 'maturity', 10)));
      const priceFn = (ytm: number) =>
        c * 100 * ((1 - Math.pow(1 + Math.max(0.005, ytm), -n)) / Math.max(0.005, ytm)) +
        100 / Math.pow(1 + Math.max(0.005, ytm), n);
      const p0 = priceFn(y);
      const dur = (priceFn(y - 0.0025) - priceFn(y + 0.0025)) / (2 * p0 * 0.0025);
      return {
        symbol: 'P(y)',
        tokens: [
          { text: `Harga(y=${(y * 100).toFixed(2)}%) = ` },
          { text: `${p0.toFixed(2)}`, tone: 'accent' },
          { text: '  ·  ModDur = ' },
          { text: `${dur.toFixed(2)} th`, tone: 'primary' },
        ],
        insight: 'Garis singgung oranye adalah aproksimasi durasi linear; celah hijau di atasnya adalah bonus konveksitas positif.',
      };
    }

    case 'prospect_utility': {
      const lam = gp(params, 'lossAversion', 2.25);
      const alpha = gp(params, 'alpha', 0.88);
      const shock = Math.abs(gp(params, 'shock', -15)) || 15;
      const pain = lam * Math.pow(shock, alpha);
      const joy = Math.pow(shock, alpha);
      return {
        symbol: 'v(x)',
        tokens: [
          { text: `|v(−${shock.toFixed(0)}%)| = ` },
          { text: `${pain.toFixed(1)}`, tone: 'negative' },
          { text: `  vs  v(+${shock.toFixed(0)}%) = ` },
          { text: `${joy.toFixed(1)}`, tone: 'positive' },
          { text: `  (λ=${lam.toFixed(2)}×)` },
        ],
        insight: 'Semakin curam sisi kiri kurva-S, semakin kuat dorongan emosional untuk menahan rugi (disposition effect).',
      };
    }

    case 'macro_cycle': {
      const rate = gp(params, 'rate', 6.0);
      const infl = gp(params, 'inflation', 3.0);
      const growth = gp(params, 'growth', 5.1);
      const taylor = Math.max(0.5, infl + 0.5 * (growth - 5.0) + 0.5 * (infl - 2.5) + 2.0);
      const gap = rate - taylor;
      return {
        symbol: 'i*',
        tokens: [
          { text: 'Taylor = ' },
          { text: `${taylor.toFixed(2)}%`, tone: 'accent' },
          { text: `  vs  BI-Rate = ` },
          { text: `${rate.toFixed(2)}%`, tone: gap > 0.3 ? 'negative' : gap < -0.3 ? 'positive' : 'primary' },
          { text: `  (r = ${(rate - infl).toFixed(2)}%)` },
        ],
        insight: gap > 0.4 ? 'Kebijakan relatif ketat — suku bunga di atas rekomendasi Taylor.' : gap < -0.4 ? 'Kebijakan akomodatif — mendukung ekspansi kredit & saham.' : 'Suku bunga berada dekat titik ekuilibrium Taylor Rule.',
      };
    }

    case 'kelly_growth': {
      const p = gp(params, 'winRate', 55) / 100;
      const b = Math.max(0.2, gp(params, 'payoff', 1.6));
      const fStar = Math.max(0, p - (1 - p) / b);
      return {
        symbol: 'f*',
        tokens: [
          { text: 'p − q/b = ' },
          { text: `${(fStar * 100).toFixed(1)}%`, tone: 'accent' },
          { text: '  ·  Half Kelly = ' },
          { text: `${(fStar * 50).toFixed(1)}%`, tone: 'positive' },
        ],
        insight: 'Zona hijau (≤ Half Kelly) memanen ~75% pertumbuhan maksimum dengan separuh volatilitas; zona merah = overbetting.',
      };
    }

    case 'orderflow_micro': {
      const lam = gp(params, 'impact', 1.5);
      const imb = gp(params, 'imbalance', 25);
      const liq = Math.max(15, gp(params, 'liquidity', 60));
      const dP = (imb * lam * 1.4) / (liq / 20);
      return {
        symbol: 'ΔP',
        tokens: [
          { text: 'λ·(Q/L) = ' },
          { text: `${lam.toFixed(1)}`, tone: 'accent' },
          { text: ` × (${imb.toFixed(0)}/${liq.toFixed(0)}) = ` },
          { text: `${dP >= 0 ? '+' : ''}${dP.toFixed(1)} bps`, tone: dP >= 0 ? 'positive' : 'negative' },
        ],
        insight: 'Kurva harga bergeser tajam saat order flow menabrak buku order yang dangkal (likuiditas rendah).',
      };
    }

    case 'stochastic_fan': {
      const drift = gp(params, 'drift', 8);
      const vol = gp(params, 'vol', 18);
      const theta = gp(params, 'meanRev', 0.3);
      const hl = theta > 0.01 ? (Math.log(2) / theta).toFixed(2) : '∞';
      return {
        symbol: 'dX_t',
        tokens: [
          { text: `θ=${theta.toFixed(2)}`, tone: 'accent' },
          { text: `(μ−X)dt + ` },
          { text: `σ=${vol.toFixed(0)}%`, tone: 'primary' },
          { text: `dW_t  ·  Half-life = ${hl}` },
        ],
        insight: `Reversi θ menarik lintasan kembali ke target μ=${(100 + drift).toFixed(0)} meski ada guncangan σ.`,
      };
    }

    case 'candlestick_indicator': {
      const period = Math.round(gp(params, 'period', 14));
      const vol = gp(params, 'vol', 2.5);
      const trend = gp(params, 'trend', 1.6);
      return {
        symbol: 'BB±',
        tokens: [
          { text: `SMA(${period}) ± 2σ  ·  σ=` },
          { text: `${vol.toFixed(2)}%`, tone: 'accent' },
          { text: `  ·  Slope=` },
          { text: `${trend >= 0 ? '+' : ''}${trend.toFixed(2)}%`, tone: trend >= 0 ? 'positive' : 'negative' },
        ],
        insight: `Pita volatilitas mengembang saat σ naik; sinyal tren paling jernih saat kemiringan jauh dari nol (fase ${Math.round((0.5 + 0.5 * wave) * 100)}%).`,
      };
    }

    case 'esg_sharia_matrix': {
      const env = gp(params, 'env', 78);
      const soc = gp(params, 'soc', 72);
      const gov = gp(params, 'gov', 82);
      const comp = env * 0.35 + soc * 0.3 + gov * 0.35;
      return {
        symbol: 'S_tot',
        tokens: [
          { text: `0.35(${env}) + 0.30(${soc}) + 0.35(${gov}) = ` },
          { text: `${comp.toFixed(1)}/100`, tone: comp >= 70 ? 'positive' : 'negative' },
        ],
        insight: comp >= 70 ? 'Poligon emiten menembus batas kelayakan 70 — lolos screening multi-pilar.' : 'Terdapat pilar di bawah ambang 70 — geser titik pada diagram untuk simulasi perbaikan.',
      };
    }
  }
}
