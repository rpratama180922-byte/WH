import type { DeckAdapter, DeckContextInput } from '../types.ts';

const generic: DeckAdapter = (ctx) => ctx;

const byModule: Record<string, DeckAdapter> = {
  MOD_01_MARKET_OPPORTUNITY: (ctx) => ({
    findings: ctx.findings?.length ? ctx.findings : [
      'Peluang pasar harus diprioritaskan berdasarkan bukti transmisi, valuasi relatif, dan kualitas data.',
      'Sinyal yang belum memiliki feed/data pendukung ditandai sebagai INSUFFICIENT DATA.',
    ],
    risks: ctx.risks?.length ? ctx.risks : ['Ketergantungan pada proxy snapshot; feed makro/komoditas/konsensus mungkin belum tersedia.'],
    recommendations: ctx.recommendations?.length ? ctx.recommendations : ['Validasi kandidat top dengan data fundamental dan katalis terverifikasi.', 'Tolak sinyal tanpa bukti sumber/periode.'],
    ...ctx,
  }),
  MOD_02_EQUITY_RESEARCH: (ctx) => ({
    findings: ctx.findings?.length ? ctx.findings : ['Kualitas bisnis dinilai dari profitabilitas, cash quality, leverage, valuasi, dan bukti laporan keuangan.'],
    risks: ctx.risks?.length ? ctx.risks : ['Data disclosure/laporan multi-periode dapat membatasi kesimpulan.'],
    recommendations: ctx.recommendations?.length ? ctx.recommendations : ['Konfirmasi dengan laporan keuangan, earnings quality engine, dan valuasi.'],
    ...ctx,
  }),
  MOD_03_QUANT_STRATEGY: (ctx) => ({
    findings: ctx.findings?.length ? ctx.findings : ['Hasil kuantitatif harus dipisahkan antara backtest, out-of-sample, dan hasil live; tidak ada jaminan kinerja masa depan.'],
    risks: ctx.risks?.length ? ctx.risks : ['Overfitting, data leakage, dan degradasi model.'],
    recommendations: ctx.recommendations?.length ? ctx.recommendations : ['Gunakan walk-forward/OOS dan risk gate sebelum deployment.'],
    ...ctx,
  }),
  MOD_05_PORTFOLIO_RISK: (ctx) => ({
    findings: ctx.findings?.length ? ctx.findings : ['Keputusan portofolio harus menggabungkan return, risiko, konsentrasi, dan mandat IPS.'],
    risks: ctx.risks?.length ? ctx.risks : ['Konsentrasi, drawdown, dan mismatch mandat.'],
    recommendations: ctx.recommendations?.length ? ctx.recommendations : ['Tinjau VaR/CVaR, exposure, dan suitability sebelum rebalance.'],
    ...ctx,
  }),
  MOD_06_DECISION_AI: (ctx) => ({
    findings: ctx.findings?.length ? ctx.findings : ['Keputusan investasi harus memiliki evidence chain, risk review, dan audit trail.'],
    risks: ctx.risks?.length ? ctx.risks : ['Bias keputusan dan bukti yang tidak lengkap.'],
    recommendations: ctx.recommendations?.length ? ctx.recommendations : ['Simpan rationale, confidence, invalidation trigger, dan post-mortem.'],
    ...ctx,
  }),
};

export function applyDeckAdapter(moduleId: string, ctx: Partial<DeckContextInput>) {
  return (byModule[moduleId] ?? generic)({ ...ctx });
}
