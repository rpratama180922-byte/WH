import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCatalystTimeline,
  buildFairValueTornado,
  buildIssuerMacroProfile,
  buildMacroMarketTransmission,
  buildMacroScenarioFan,
} from './macroMarketTransmission.ts';

test('buildMacroMarketTransmission returns 4 engine sections with honest guards', () => {
  const out = buildMacroMarketTransmission({
    now: '2026-05-18T00:00:00.000Z',
    overview: { indices: [{ changePct: 0.3 }], usdIdr: { rate: 16000 } },
    stocks: [{ symbol:'BBCA', sectorName:'Financials', changePct:1.1, tradingValue:1000, ratios:{ per: 20 } } as any],
  });
  assert.ok(out.macroTransmission.length > 0);
  assert.ok(out.dislocations.length > 0);
  assert.ok(out.liquidity.length > 0);
  assert.ok(out.integrated.length > 0);
  assert.match(out.guards.join(' '), /ACTUAL MARKET DEPTH DATA NOT AVAILABLE/);
});

const FIN = { operatingMarginPct: 20, cashConversion: 0.8, netDebt: 2e12, netIncome: 4e12, ebitProxyFactor: 1 };

test('scenario fan: zero shock is zero impact and bands widen with coefficient range', () => {
  const fan = buildMacroScenarioFan({ variableId: 'RATES', sector: 'Perindustrian', financials: FIN });
  assert.ok(fan);
  const at0 = fan!.atShock(0);
  assert.equal(at0.ebitdaPct, 0);
  assert.equal(at0.fairValuePct, 0);
  const at1 = fan!.atShock(1);
  // cost coeff manufaktur 0.4 per pp: dEbitdaPp = 0 - 0.4*0.8 = -0.32; /20*100 = -1.6%
  assert.equal(at1.ebitdaPct, -1.6);
  assert.ok((at1.fairValuePct ?? 0) < -5, 'WACC beta should dominate fair value on rate hike');
  const pt = fan!.points.find((p) => Math.abs(p.shock - 1) < 0.01);
  assert.ok(pt && pt.ebitdaLowPct != null && pt.ebitdaHighPct != null && pt.ebitdaLowPct <= (pt.ebitdaPct as number) && (pt.ebitdaPct as number) <= pt.ebitdaHighPct);
  assert.ok(fan!.methodology.includes('HIPOTESIS'));
});

test('scenario fan returns null without a sector coefficient', () => {
  const fan = buildMacroScenarioFan({ variableId: 'COMMODITY', commodityId: 'CPO', sector: 'Energi', financials: FIN });
  assert.equal(fan, null);
});

test('catalyst timeline has six stages and never claims measured lag from a snapshot', () => {
  const fan = buildMacroScenarioFan({ variableId: 'USDIDR', sector: 'Energi', financials: FIN })!;
  const stages = buildCatalystTimeline({
    eventTitle: 'Pelemahan rupiah sesi berjalan',
    eventDate: '2026-11-20',
    variableLabel: 'USD/IDR',
    observedChangePct: 0.8,
    sector: 'Energi',
    sectorAvgChangePct: 1.4,
    issuerSymbol: 'ADRO',
    issuerChangePct: 2.1,
    impactAtObserved: fan.atShock(0.8),
    basis: fan.coeff?.basis ?? '',
  });
  assert.equal(stages.length, 6);
  assert.equal(stages[0].stage, 'Macro Catalyst');
  assert.equal(stages[5].stage, 'Potential Market Reaction');
  assert.ok(stages[5].detail.includes('TIDAK dibuktikan disebabkan'));
  assert.ok(stages[1].lagNote.includes('INSUFFICIENT DATA'));
});

test('fair value tornado reuses DCF and refuses when FCF unavailable', () => {
  const ok = buildFairValueTornado({
    freeCashFlow: 1e12, sharesOutstanding: 1e10, netDebt: 2e12, growthRate: 0.1, sector: 'Energi', industry: 'Batu Bara', commodityId: 'COAL',
  });
  assert.equal(ok.status, 'VALID');
  assert.ok(ok.baseFV != null && ok.baseFV > 0);
  const waccRow = ok.rows.find((r) => r.parameter === 'WACC')!;
  assert.ok(waccRow.downsideFV != null && waccRow.upsideFV != null && waccRow.downsideFV < ok.baseFV! && waccRow.upsideFV > ok.baseFV!);
  assert.ok(ok.rows.length >= 6);

  const missing = buildFairValueTornado({ freeCashFlow: null, sharesOutstanding: 1e10, netDebt: 0, growthRate: 0.1, sector: 'Energi' });
  assert.equal(missing.status, 'INSUFFICIENT_DATA');
  assert.equal(missing.rows.length, 0);
});

test('issuer macro profile ranks dominant observed driver and sums net effect', () => {
  const p = buildIssuerMacroProfile({
    sector: 'Energi', industry: 'Batu Bara',
    financials: FIN,
    observedShocks: [
      { variableId: 'USDIDR', label: 'USD/IDR', shock: 1.2, basis: 'quote' },
      { variableId: 'COMMODITY', label: 'Komoditas (batu bara hipotesis)', shock: null, basis: 'tidak tersedia' },
      { variableId: 'RATES', label: 'Suku bunga', shock: null, basis: 'tidak tersedia' },
    ],
  });
  assert.ok(p.dominantDriver && p.dominantDriver.includes('USD/IDR'));
  assert.ok(p.netTransmissionEffectPct != null);
  assert.ok(p.invalidationTrigger.length > 0);
});
