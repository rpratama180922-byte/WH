export interface DcfPortfolioAllocationAdvice {
  stance: 'STRONG OVERWEIGHT' | 'MODERATE OVERWEIGHT' | 'EQUAL WEIGHT' | 'MODERATE UNDERWEIGHT' | 'STRONG UNDERWEIGHT';
  tone: 'emerald' | 'blue' | 'amber' | 'rose';
  deltaWeightPct: number;
  deltaWeightRange: string;
  mosPct: number;
  winProbabilityPct: number;
  recommendedAction: string;
  rationale: string;
  stopLossPrice: number;
  targetTakeProfitPrice: number;
  kellyFractionPct: number;
}

export function computePortfolioMosAllocation(
  expectedPrice: number | null,
  marketPrice: number,
  bullPrice: number | null,
  bearPrice: number | null,
  weights: { bull: number; base: number; bear: number }
): DcfPortfolioAllocationAdvice {
  const ep = expectedPrice ?? marketPrice;
  const mp = marketPrice > 0 ? marketPrice : 1;
  const mos = ((ep - mp) / mp) * 100;

  // Approximate win probability based on scenario weights and prices relative to market price
  let probAbove = 0;
  if (bullPrice && bullPrice > mp) probAbove += weights.bull;
  if (ep > mp) probAbove += weights.base * 0.7;
  if (bearPrice && bearPrice > mp) probAbove += weights.bear;
  const winProb = Math.min(95, Math.max(5, probAbove || (mos > 0 ? 65 : 35)));

  // Simplified Half-Kelly sizing: f* = (p * b - q) / b
  const upsideFrac = Math.max(0.05, Math.abs(mos) / 100);
  const p = winProb / 100;
  const q = 1 - p;
  const rawKelly = Math.max(0, (p * upsideFrac - q * 0.5) / upsideFrac);
  const kellyPct = Number((rawKelly * 100 * 0.5).toFixed(1)); // Half-Kelly for risk safety

  const stopLoss = Math.round(bearPrice ? bearPrice * 0.95 : mp * 0.9);
  const takeProfit = Math.round(bullPrice ? bullPrice * 0.95 : ep * 1.15);

  if (mos >= 25) {
    return {
      stance: 'STRONG OVERWEIGHT',
      tone: 'emerald',
      deltaWeightPct: 4.0,
      deltaWeightRange: '+3.0% s/d +5.0%',
      mosPct: Number(mos.toFixed(1)),
      winProbabilityPct: Math.round(winProb),
      recommendedAction: 'Akumulasi agresif. Tingkatkan bobot alokasi portofolio ke batas atas batas risiko.',
      rationale: `Margin of Safety lebar (+${mos.toFixed(1)}%) memberikan perlindungan penurunan nilai modal yang kokoh dengan profil asimetris risiko-imbal hasil yang sangat menarik.`,
      stopLossPrice: stopLoss,
      targetTakeProfitPrice: takeProfit,
      kellyFractionPct: Math.min(10, Math.max(2, kellyPct)),
    };
  }

  if (mos >= 10) {
    return {
      stance: 'MODERATE OVERWEIGHT',
      tone: 'blue',
      deltaWeightPct: 2.0,
      deltaWeightRange: '+1.5% s/d +3.0%',
      mosPct: Number(mos.toFixed(1)),
      winProbabilityPct: Math.round(winProb),
      recommendedAction: 'Akumulasi bertahap. Tambah posisi saat terjadi pelemahan teknikal harga jangka pendek.',
      rationale: `Valuasi wajar terdiskon (+${mos.toFixed(1)}%) terhadap estimasi ekspektasi arus kas fundamental, memberikan ruang pertumbuhan yang sehat.`,
      stopLossPrice: stopLoss,
      targetTakeProfitPrice: Math.round(ep),
      kellyFractionPct: Math.min(8, Math.max(1.5, kellyPct)),
    };
  }

  if (mos >= -5) {
    return {
      stance: 'EQUAL WEIGHT',
      tone: 'amber',
      deltaWeightPct: 0.0,
      deltaWeightRange: '0.0% (Netral)',
      mosPct: Number(mos.toFixed(1)),
      winProbabilityPct: Math.round(winProb),
      recommendedAction: 'Pertahankan alokasi dasar (Hold). Evaluasi katalis pertumbuhan laba dan dividen emiten.',
      rationale: `Harga pasar saat ini berada dalam rentang wajar fundamental (${mos >= 0 ? '+' : ''}${mos.toFixed(1)}% dari E[V]). Tidak disarankan menambah eksposur agresif.`,
      stopLossPrice: Math.round(mp * 0.92),
      targetTakeProfitPrice: Math.round(bullPrice || ep * 1.1),
      kellyFractionPct: 0,
    };
  }

  if (mos >= -15) {
    return {
      stance: 'MODERATE UNDERWEIGHT',
      tone: 'rose',
      deltaWeightPct: -2.0,
      deltaWeightRange: '-1.5% s/d -3.0%',
      mosPct: Number(mos.toFixed(1)),
      winProbabilityPct: Math.round(winProb),
      recommendedAction: 'Kurangi porsi bertahap atau pasang trailing stop ketat untuk mengamankan keuntungan.',
      rationale: `Valuasi saham diperdagangkan dengan premi di atas nilai intrinsik (${mos.toFixed(1)}%), mempersempit margin perlindungan modal investor.`,
      stopLossPrice: Math.round(mp * 0.95),
      targetTakeProfitPrice: Math.round(mp * 1.05),
      kellyFractionPct: 0,
    };
  }

  return {
    stance: 'STRONG UNDERWEIGHT',
    tone: 'rose',
    deltaWeightPct: -4.0,
    deltaWeightRange: '-3.0% s/d -5.0%',
    mosPct: Number(mos.toFixed(1)),
    winProbabilityPct: Math.round(winProb),
    recommendedAction: 'Realisasikan keuntungan penuh (Take Profit). Alihkan modal ke aset lain yang ber-MOS positif.',
    rationale: `Valuasi berada di zona jenuh beli ekstrem (${mos.toFixed(1)}% di atas nilai wajar ekspektasi). Risiko koreksi harga sangat tinggi.`,
    stopLossPrice: Math.round(mp * 0.97),
    targetTakeProfitPrice: Math.round(mp),
    kellyFractionPct: 0,
  };
}
