import type {
  ChartSimulationOutput,
  ChartSimulationPoint,
  TheoryChartKind,
} from './investmentTheoriesTypes.ts';

function safeNum(v: number, fallback = 0): number {
  return Number.isFinite(v) ? Number(v.toFixed(2)) : fallback;
}

function getParam(params: Record<string, number>, key: string, fallback: number): number {
  const v = params[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p =
    d *
    t *
    (0.3193815 +
      t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}

function blackScholesCall(s: number, k: number, t: number, r: number, sigma: number): number {
  const T = Math.max(0.01, t);
  const sig = Math.max(0.05, sigma);
  const d1 = (Math.log(s / k) + (r + 0.5 * sig * sig) * T) / (sig * Math.sqrt(T));
  const d2 = d1 - sig * Math.sqrt(T);
  return s * normCdf(d1) - k * Math.exp(-r * T) * normCdf(d2);
}

export function simulateTheoryChart(
  kind: TheoryChartKind,
  params: Record<string, number>,
  phase: number
): ChartSimulationOutput {
  const p = ((phase % 1) + 1) % 1;
  const wave = Math.sin(p * Math.PI * 2);

  switch (kind) {
    case 'efficient_frontier': {
      const corr = clamp(getParam(params, 'corr', 0.25), -0.9, 0.95);
      const rf = getParam(params, 'rf', 6.25);
      const volSpread = getParam(params, 'volSpread', 18);
      const s1 = Math.max(6, volSpread * 0.6);
      const s2 = Math.max(10, volSpread * 1.35);
      const r1 = rf + 2.8;
      const r2 = rf + 9.2;

      const points: ChartSimulationPoint[] = [];
      let bestSharpe = -Infinity;
      let bestVol = s1;
      let bestRet = r1;

      for (let i = 0; i <= 20; i++) {
        const w = i / 20;
        const ret = w * r2 + (1 - w) * r1;
        const varP =
          w * w * s2 * s2 +
          (1 - w) * (1 - w) * s1 * s1 +
          2 * w * (1 - w) * s1 * s2 * corr;
        const vol = Math.sqrt(Math.max(1, varP));
        const sharpe = (ret - rf) / vol;
        if (sharpe > bestSharpe) {
          bestSharpe = sharpe;
          bestVol = vol;
          bestRet = ret;
        }
        points.push({
          x: safeNum(vol),
          label: `${safeNum(vol, 1)}%`,
          primary: safeNum(ret),
          secondary: safeNum(rf + Math.max(0.25, bestSharpe) * vol),
          tertiary: safeNum(rf + w * (r2 - rf) * (0.85 + 0.1 * wave)),
        });
      }

      const activeIdx = Math.min(20, Math.floor(p * 21));
      points[activeIdx].marker = points[activeIdx].primary;

      return {
        points,
        xLabel: 'Volatilitas Portofolio (%)',
        yLabel: 'Ekspektasi Return (%)',
        primaryLabel: 'Efficient Frontier',
        secondaryLabel: 'Capital Market Line (CML)',
        tertiaryLabel: 'Lintasan Uji Animasi',
        referenceNote: `Korelasi ρ=${corr.toFixed(2)} menggeser kelengkungan kurva diversifikasi.`,
        readouts: [
          { label: 'Sharpe Maksimum', value: `${safeNum(bestSharpe)}x`, tone: 'positive' },
          { label: 'Return Optimal', value: `${safeNum(bestRet)}%`, tone: 'accent' },
          { label: 'Volatilitas Optimal', value: `${safeNum(bestVol)}%`, tone: 'neutral' },
          { label: 'Bobot Aktif', value: `${activeIdx * 5}%`, tone: 'neutral' },
        ],
      };
    }

    case 'capm_sml': {
      const rf = getParam(params, 'rf', 6.5);
      const erp = getParam(params, 'erp', 6.0);
      const beta = getParam(params, 'beta', 1.15);
      const alphaPulse = wave * 1.4;
      const points: ChartSimulationPoint[] = [];

      for (let i = 0; i <= 16; i++) {
        const b = i * 0.15;
        const sml = rf + b * erp;
        const actual = sml + alphaPulse * Math.sin(b * 2.1);
        const isFocus = Math.abs(b - beta) < 0.08;
        points.push({
          x: safeNum(b),
          label: `${b.toFixed(2)}`,
          primary: safeNum(sml),
          secondary: safeNum(actual),
          tertiary: safeNum(rf),
          marker: isFocus ? safeNum(sml) : undefined,
        });
      }

      const reqReturn = rf + beta * erp;
      return {
        points,
        xLabel: 'Beta Sistematis (β)',
        yLabel: 'Return Tahunan (%)',
        primaryLabel: 'Security Market Line',
        secondaryLabel: 'Estimasi Realisasi',
        tertiaryLabel: 'Bebas Risiko (Rf)',
        referenceNote: 'Aset di atas garis SML menandakan Jensen Alpha positif.',
        readouts: [
          { label: 'Cost of Equity', value: `${safeNum(reqReturn)}%`, tone: 'accent' },
          { label: 'Beta Fokus', value: `${beta.toFixed(2)}β`, tone: 'neutral' },
          { label: 'Alpha Sesaat', value: `${alphaPulse >= 0 ? '+' : ''}${safeNum(alphaPulse)}%`, tone: alphaPulse >= 0 ? 'positive' : 'negative' },
          { label: 'Risk-Free (Rf)', value: `${safeNum(rf)}%`, tone: 'neutral' },
        ],
      };
    }

    case 'dcf_compounding': {
      const g = getParam(params, 'growth', 11) / 100;
      const d = getParam(params, 'discount', 10.5) / 100;
      const mos = getParam(params, 'mos', 25) / 100;
      const points: ChartSimulationPoint[] = [];
      let pvSum = 0;
      let cf = 100;
      const revealYear = 1 + Math.floor(p * 10);

      for (let yr = 1; yr <= 10; yr++) {
        cf = cf * (1 + g);
        const pv = cf / Math.pow(1 + d, yr);
        pvSum += pv;
        const mosLine = pvSum * (1 - mos);
        points.push({
          x: yr,
          label: `Th-${yr}`,
          primary: safeNum(cf),
          secondary: safeNum(pvSum),
          tertiary: safeNum(mosLine),
          marker: yr === revealYear ? safeNum(pvSum) : undefined,
        });
      }

      const buyZone = pvSum * (1 - mos);
      const upside = buyZone > 0 ? ((pvSum - buyZone) / buyZone) * 100 : 0;

      return {
        points,
        xLabel: 'Horizon Proyeksi (Tahun)',
        yLabel: 'Nilai Indeks (Basis 100)',
        primaryLabel: 'Arus Kas Majemuk',
        secondaryLabel: 'Akumulasi PV',
        tertiaryLabel: 'Batas Beli MoS',
        referenceNote: `Harga beli maksimum setelah diskon Margin of Safety ${(mos * 100).toFixed(0)}%.`,
        readouts: [
          { label: 'Nilai Intrinsik PV', value: `${safeNum(pvSum, 0)}`, tone: 'accent' },
          { label: 'Harga Beli MoS', value: `${safeNum(buyZone, 0)}`, tone: 'positive' },
          { label: 'Spread Keamanan', value: `+${safeNum(upside, 1)}%`, tone: 'positive' },
          { label: 'Tahun Sorotan', value: `Th-${revealYear}`, tone: 'neutral' },
        ],
      };
    }

    case 'candlestick_indicator': {
      const period = Math.round(getParam(params, 'period', 14));
      const vol = getParam(params, 'vol', 2.5);
      const trend = getParam(params, 'trend', 1.6);
      const points: ChartSimulationPoint[] = [];
      let price = 100;
      const prices: number[] = [];
      const activeIdx = Math.floor(p * 30);

      for (let i = 0; i < 30; i++) {
        const drift = trend * 0.35;
        const osc = Math.sin((i + p * 8) * 0.52) * vol + Math.cos(i * 0.27) * (vol * 0.4);
        price = Math.max(40, price + drift + osc * 0.55);
        prices.push(price);

        const slice = prices.slice(Math.max(0, i - Math.max(3, Math.round(period / 2)) + 1));
        const sma = slice.reduce((a, b) => a + b, 0) / slice.length;
        const upperBand = sma + vol * 1.8;
        points.push({
          x: i + 1,
          label: `H${i + 1}`,
          primary: safeNum(price),
          secondary: safeNum(sma),
          tertiary: safeNum(upperBand),
          marker: i === activeIdx ? safeNum(price) : undefined,
        });
      }

      const last = points[points.length - 1];
      const deltaPct = ((last.primary - 100) / 100) * 100;
      const aboveMa = last.primary >= (last.secondary ?? last.primary);

      return {
        points,
        xLabel: 'Sesi Perdagangan',
        yLabel: 'Harga Indeks',
        primaryLabel: 'Harga Penutupan',
        secondaryLabel: `Rata-rata (${Math.max(3, Math.round(period / 2))} bar)`,
        tertiaryLabel: 'Pita Volatilitas Atas',
        referenceNote: 'Animasi menggeser fase gelombang harga terhadap garis tren dinamis.',
        readouts: [
          { label: 'Harga Terakhir', value: `${safeNum(last.primary)}`, tone: aboveMa ? 'positive' : 'negative' },
          { label: 'Perubahan', value: `${deltaPct >= 0 ? '+' : ''}${safeNum(deltaPct)}%`, tone: deltaPct >= 0 ? 'positive' : 'negative' },
          { label: 'Posisi vs MA', value: aboveMa ? 'Di Atas' : 'Di Bawah', tone: aboveMa ? 'positive' : 'negative' },
          { label: 'Lookback', value: `${period} bar`, tone: 'neutral' },
        ],
      };
    }

    case 'option_payoff': {
      const k = getParam(params, 'strike', 100);
      const iv = getParam(params, 'iv', 30) / 100;
      const prem = getParam(params, 'premium', 7);
      const tRemain = Math.max(0.03, 0.55 * (1 - p * 0.85));
      const points: ChartSimulationPoint[] = [];

      for (let i = 0; i <= 24; i++) {
        const s = 60 + i * 3.5;
        const expiryPayoff = Math.max(0, s - k) - prem;
        const bsValue = blackScholesCall(s, k, tRemain, 0.06, iv) - prem;
        const putPayoff = Math.max(0, k - s) - prem;
        points.push({
          x: s,
          label: `${safeNum(s, 0)}`,
          primary: safeNum(expiryPayoff),
          secondary: safeNum(bsValue),
          tertiary: safeNum(putPayoff),
          marker: Math.abs(s - k) < 2 ? safeNum(expiryPayoff) : undefined,
        });
      }

      const bep = k + prem;
      return {
        points,
        xLabel: 'Harga Aset Acuan (S)',
        yLabel: 'Laba / Rugi Bersih',
        primaryLabel: 'Call saat Jatuh Tempo',
        secondaryLabel: `Call Pra-Expiry (${Math.round(tRemain * 365)}h)`,
        tertiaryLabel: 'Put saat Jatuh Tempo',
        referenceNote: 'Seiring waktu animasi berkurang, kurva Black-Scholes mendekati garis payoff.',
        readouts: [
          { label: 'Break-Even Call', value: `${safeNum(bep, 1)}`, tone: 'accent' },
          { label: 'Rugi Maksimal', value: `-${safeNum(prem, 1)}`, tone: 'negative' },
          { label: 'Sisa Waktu', value: `${Math.round(tRemain * 365)} hr`, tone: 'neutral' },
          { label: 'Volatilitas (σ)', value: `${(iv * 100).toFixed(0)}%`, tone: 'neutral' },
        ],
      };
    }

    case 'bond_yield_duration': {
      const y = getParam(params, 'yield', 6.75) / 100;
      const c = getParam(params, 'coupon', 6.5) / 100;
      const n = Math.max(1, Math.round(getParam(params, 'maturity', 10)));
      const shockBps = Math.round(wave * 150);

      const priceForYield = (ytm: number): number => {
        const yy = Math.max(0.005, ytm);
        const pmt = c * 100;
        const pvC = pmt * ((1 - Math.pow(1 + yy, -n)) / yy);
        const pvF = 100 / Math.pow(1 + yy, n);
        return pvC + pvF;
      };

      const basePrice = priceForYield(y);
      const bump = 0.0025;
      const pUp = priceForYield(y + bump);
      const pDn = priceForYield(y - bump);
      const modDur = (pDn - pUp) / (2 * basePrice * bump);
      const conv = (pDn + pUp - 2 * basePrice) / (basePrice * bump * bump);

      const points: ChartSimulationPoint[] = [];
      for (let i = 0; i <= 18; i++) {
        const dy = -0.045 + i * 0.005;
        const curY = y + dy;
        const exact = priceForYield(curY);
        const linearApprox = basePrice * (1 - modDur * dy);
        const focusMatch = Math.abs(dy * 10000 - shockBps) < 28;
        points.push({
          x: safeNum(curY * 100),
          label: `${safeNum(curY * 100, 1)}%`,
          primary: safeNum(exact),
          secondary: safeNum(linearApprox),
          marker: focusMatch ? safeNum(exact) : undefined,
        });
      }

      return {
        points,
        xLabel: 'Yield to Maturity (%)',
        yLabel: 'Harga Obligasi (Par = 100)',
        primaryLabel: 'Harga Aktual (Konveks)',
        secondaryLabel: 'Aproksimasi Durasi Linear',
        referenceNote: 'Selisih antara kurva aktual dan garis linear adalah manfaat konveksitas positif.',
        readouts: [
          { label: 'Harga Wajar', value: `${safeNum(basePrice)}`, tone: 'accent' },
          { label: 'Modified Duration', value: `${safeNum(modDur)} th`, tone: 'neutral' },
          { label: 'Konveksitas', value: `${safeNum(conv, 1)}`, tone: 'positive' },
          { label: 'Uji Shock Yield', value: `${shockBps >= 0 ? '+' : ''}${shockBps} bps`, tone: shockBps <= 0 ? 'positive' : 'negative' },
        ],
      };
    }

    case 'prospect_utility': {
      const lam = getParam(params, 'lossAversion', 2.25);
      const alpha = clamp(getParam(params, 'alpha', 0.88), 0.4, 1.0);
      const shock = getParam(params, 'shock', -15);
      const animX = Math.round(shock + wave * 12);
      const points: ChartSimulationPoint[] = [];

      const prospectVal = (x: number): number =>
        x >= 0 ? Math.pow(x, alpha) : -lam * Math.pow(-x, alpha);

      for (let x = -40; x <= 40; x += 4) {
        points.push({
          x,
          label: `${x > 0 ? '+' : ''}${x}%`,
          primary: safeNum(prospectVal(x)),
          secondary: safeNum(x * 0.65),
          marker: Math.abs(x - animX) <= 2 ? safeNum(prospectVal(x)) : undefined,
        });
      }

      const painVal = prospectVal(-Math.abs(shock || 15));
      const gainVal = prospectVal(Math.abs(shock || 15));
      const ratio = gainVal !== 0 ? Math.abs(painVal / gainVal) : lam;

      return {
        points,
        xLabel: 'Hasil Portofolio (%)',
        yLabel: 'Nilai Psikologis Subjektif',
        primaryLabel: 'Kurva Prospect Theory',
        secondaryLabel: 'Utilitas Linear Rasional',
        referenceNote: 'Kurva jauh lebih curam di sisi kerugian dibanding sisi keuntungan.',
        readouts: [
          { label: 'Loss Aversion (λ)', value: `${lam.toFixed(2)}x`, tone: 'negative' },
          { label: 'Rasio Sakit/Untung', value: `${safeNum(ratio)}x`, tone: 'negative' },
          { label: 'Titik Animasi', value: `${animX > 0 ? '+' : ''}${animX}%`, tone: animX >= 0 ? 'positive' : 'negative' },
          { label: 'Alpha (α)', value: `${alpha.toFixed(2)}`, tone: 'neutral' },
        ],
      };
    }

    case 'macro_cycle': {
      const rate = getParam(params, 'rate', 6.0);
      const infl = getParam(params, 'inflation', 3.0);
      const growth = getParam(params, 'growth', 5.1);
      const activeIdx = Math.floor(p * 24);
      const points: ChartSimulationPoint[] = [];

      for (let i = 0; i < 24; i++) {
        const theta = (i / 24) * Math.PI * 2 + p * Math.PI * 2;
        const gdpWave = growth + Math.sin(theta) * 1.4;
        const inflWave = infl + Math.sin(theta - 0.8) * 1.25;
        const taylorRate = Math.max(1, inflWave + 0.5 * (gdpWave - 5.0) + 0.5 * (inflWave - 2.5) + (rate - 5.0) * 0.4);
        points.push({
          x: i + 1,
          label: `K${i + 1}`,
          primary: safeNum(gdpWave),
          secondary: safeNum(inflWave),
          tertiary: safeNum(taylorRate),
          marker: i === activeIdx ? safeNum(gdpWave) : undefined,
        });
      }

      const realRate = rate - infl;
      const regime =
        realRate > 3.0 ? 'Ketat / Disinflasi' : growth > 5.0 ? 'Ekspansi Sehat' : 'Perlambatan';

      return {
        points,
        xLabel: 'Kuartal Siklus Ekonomi',
        yLabel: 'Tingkat Tahunan (%)',
        primaryLabel: 'Pertumbuhan PDB',
        secondaryLabel: 'Inflasi Tahunan',
        tertiaryLabel: 'Acuan Taylor Rate',
        referenceNote: 'Suku bunga kebijakan biasanya mengikuti siklus inflasi dengan jeda waktu.',
        readouts: [
          { label: 'Suku Bunga Riil', value: `${safeNum(realRate)}%`, tone: realRate >= 0 ? 'positive' : 'negative' },
          { label: 'Rezim Makro', value: regime, tone: 'accent' },
          { label: 'PDB Riil', value: `${safeNum(growth)}%`, tone: 'positive' },
          { label: 'Inflasi', value: `${safeNum(infl)}%`, tone: 'neutral' },
        ],
      };
    }

    case 'kelly_growth': {
      const winRate = clamp(getParam(params, 'winRate', 55) / 100, 0.05, 0.95);
      const b = Math.max(0.2, getParam(params, 'payoff', 1.6));
      const ddLimit = getParam(params, 'drawdown', 20);
      const q = 1 - winRate;
      const fullKelly = Math.max(0, winRate - q / b);
      const halfKelly = fullKelly * 0.5;
      const pulseF = clamp(fullKelly * (0.6 + 0.55 * (0.5 + 0.5 * wave)), 0, 0.95);

      const points: ChartSimulationPoint[] = [];
      for (let i = 0; i <= 20; i++) {
        const f = i * 0.045;
        const g1 = 1 + f * b;
        const g2 = Math.max(0.01, 1 - f);
        const logGrowth = (winRate * Math.log(g1) + q * Math.log(g2)) * 100;
        const ddRisk = clamp((f * 100) / Math.max(0.25, b * 0.55), 0, 100);
        points.push({
          x: safeNum(f * 100, 1),
          label: `${safeNum(f * 100, 0)}%`,
          primary: safeNum(logGrowth),
          secondary: safeNum(Math.min(ddLimit, ddRisk)),
          marker: Math.abs(f - pulseF) < 0.025 ? safeNum(logGrowth) : undefined,
        });
      }

      return {
        points,
        xLabel: 'Ukuran Posisi per Trade (%)',
        yLabel: 'Skor Pertumbuhan / Risiko (%)',
        primaryLabel: 'Pertumbuhan Geometrik',
        secondaryLabel: 'Profil Drawdown Relatif',
        referenceNote: 'Melebihi Full Kelly menurunkan pertumbuhan majemuk dan melipatgandakan volatilitas.',
        readouts: [
          { label: 'Full Kelly (f*)', value: `${safeNum(fullKelly * 100, 1)}%`, tone: 'accent' },
          { label: 'Half Kelly Aman', value: `${safeNum(halfKelly * 100, 1)}%`, tone: 'positive' },
          { label: 'Batas Drawdown', value: `${safeNum(ddLimit, 0)}%`, tone: 'negative' },
          { label: 'Edge Ekspektasi', value: `${safeNum((winRate * b - q) * 100, 1)}%`, tone: winRate * b - q > 0 ? 'positive' : 'negative' },
        ],
      };
    }

    case 'orderflow_micro': {
      const impact = getParam(params, 'impact', 1.5);
      const imbalance = getParam(params, 'imbalance', 25);
      const liq = Math.max(15, getParam(params, 'liquidity', 60));
      const activeIdx = Math.floor(p * 24);
      const points: ChartSimulationPoint[] = [];
      let cumFlow = 0;

      for (let i = 0; i < 24; i++) {
        const flow = (imbalance / 10) + Math.sin(i * 0.65 + p * Math.PI * 2) * 3.5;
        cumFlow += flow;
        const priceImpact = (cumFlow * impact * 10) / liq;
        points.push({
          x: i + 1,
          label: `T${i + 1}`,
          primary: safeNum(cumFlow),
          secondary: safeNum(priceImpact),
          tertiary: safeNum(flow * 2),
          marker: i === activeIdx ? safeNum(priceImpact) : undefined,
        });
      }

      const finalImpact = points[points.length - 1].secondary ?? 0;
      return {
        points,
        xLabel: 'Interval Transaksi Intraday',
        yLabel: 'Aliran Kumulatif / Dampak (bps)',
        primaryLabel: 'Akumulasi Order Flow',
        secondaryLabel: 'Dampak Harga (Kyle λ)',
        tertiaryLabel: 'Ketidakseimbangan Sesi',
        referenceNote: 'Likuiditas tebal meredam pergeseran harga meski order flow agresif.',
        readouts: [
          { label: 'Dampak Harga', value: `${finalImpact >= 0 ? '+' : ''}${safeNum(finalImpact)} bps`, tone: finalImpact >= 0 ? 'positive' : 'negative' },
          { label: 'Kedalaman Pasar', value: `${safeNum(liq, 0)}%`, tone: 'accent' },
          { label: 'Koefisien λ', value: `${impact.toFixed(1)}x`, tone: 'neutral' },
          { label: 'Net Flow', value: `${imbalance >= 0 ? '+' : ''}${safeNum(imbalance, 0)}%`, tone: imbalance >= 0 ? 'positive' : 'negative' },
        ],
      };
    }

    case 'stochastic_fan': {
      const drift = getParam(params, 'drift', 8) / 100;
      const vol = getParam(params, 'vol', 18) / 100;
      const theta = getParam(params, 'meanRev', 0.3);
      const points: ChartSimulationPoint[] = [];
      let path = 100;
      const eq = 100 * (1 + drift);
      const revealStep = 1 + Math.floor(p * 20);

      for (let t = 0; t <= 20; t++) {
        const dt = 0.1;
        const mean = 100 + (eq - 100) * (1 - Math.exp(-theta * t * 0.4));
        const band = 100 * vol * Math.sqrt(t * dt + 0.01) * (1 - theta * 0.35);
        const shock = Math.sin(t * 0.9 + p * Math.PI * 2) * (vol * 16) * (0.5 + 0.5 * Math.cos(t * 0.3));
        path = path + theta * (mean - path) * 0.25 + shock * 0.12;
        points.push({
          x: t,
          label: `t${t}`,
          primary: safeNum(path),
          secondary: safeNum(mean + band),
          tertiary: safeNum(Math.max(40, mean - band)),
          marker: t === revealStep ? safeNum(path) : undefined,
        });
      }

      const halfLife = theta > 0.01 ? Math.log(2) / theta : Infinity;
      return {
        points,
        xLabel: 'Langkah Waktu (t)',
        yLabel: 'Nilai / Spread (Basis 100)',
        primaryLabel: 'Lintasan Simulasi',
        secondaryLabel: 'Pita Atas (+1σ)',
        tertiaryLabel: 'Pita Bawah (-1σ)',
        referenceNote: 'Gaya reversi (θ) menarik lintasan kembali ke nilai ekuilibrium jangka panjang.',
        readouts: [
          { label: 'Target Ekuilibrium', value: `${safeNum(eq, 1)}`, tone: 'accent' },
          { label: 'Half-Life OU', value: Number.isFinite(halfLife) ? `${safeNum(halfLife)} pr` : '∞ (Acak)', tone: 'neutral' },
          { label: 'Volatilitas (σ)', value: `${(vol * 100).toFixed(0)}%`, tone: 'neutral' },
          { label: 'Langkah Aktif', value: `t${revealStep}`, tone: 'positive' },
        ],
      };
    }

    case 'esg_sharia_matrix': {
      const env = getParam(params, 'env', 78);
      const soc = getParam(params, 'soc', 72);
      const gov = getParam(params, 'gov', 82);
      const pulse = wave * 4;
      const composite = env * 0.35 + soc * 0.3 + gov * 0.35;

      const points: ChartSimulationPoint[] = [
        { x: 1, label: 'Kualitas / E', primary: safeNum(env), secondary: 70, tertiary: safeNum(env + pulse * 0.5) },
        { x: 2, label: 'Sosial / Kas', primary: safeNum(soc), secondary: 65, tertiary: safeNum(soc - pulse * 0.4) },
        { x: 3, label: 'Tata Kelola', primary: safeNum(gov), secondary: 72, tertiary: safeNum(gov + pulse * 0.3) },
        { x: 4, label: 'Efisiensi Utang', primary: safeNum(clamp((env + gov) / 2, 10, 100)), secondary: 68, tertiary: safeNum(clamp((env + gov) / 2 + pulse * 0.4, 10, 100)) },
        { x: 5, label: 'Transparansi', primary: safeNum(clamp((soc + gov) / 2, 10, 100)), secondary: 66, tertiary: safeNum(clamp((soc + gov) / 2 - pulse * 0.3, 10, 100)) },
        { x: 6, label: 'Skor Komposit', primary: safeNum(composite), secondary: 70, tertiary: safeNum(clamp(composite + pulse * 0.4, 10, 100)) },
      ];

      const passed = composite >= 70;
      return {
        points,
        xLabel: 'Dimensi Screening / Pilar',
        yLabel: 'Skor Kepatuhan (0–100)',
        primaryLabel: 'Skor Emiten',
        secondaryLabel: 'Ambang Kelayakan',
        tertiaryLabel: 'Sensitivitas Kuartal',
        referenceNote: 'Pilar terukur mengevaluasi kekuatan fundamental, ESG, atau kriteria syariah IDX.',
        readouts: [
          { label: 'Skor Komposit', value: `${safeNum(composite, 1)}/100`, tone: passed ? 'positive' : 'negative' },
          { label: 'Status Filter', value: passed ? 'Lulus' : 'Perlu Review', tone: passed ? 'positive' : 'negative' },
          { label: 'Pilar Terkuat', value: gov >= env && gov >= soc ? 'Tata Kelola' : env >= soc ? 'Kualitas / E' : 'Sosial / Kas', tone: 'accent' },
          { label: 'Selisih Ambang', value: `${composite - 70 >= 0 ? '+' : ''}${safeNum(composite - 70, 1)}`, tone: passed ? 'positive' : 'negative' },
        ],
      };
    }
  }
}
