import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEnumLabel, sanitizeUiLabel, formatSourceProviderName } from './displayLabels.ts';
import { SEMANTIC_LEGEND_TOKENS, SEMANTIC_LEGEND_LIST, getChartTokens } from './designTokens.ts';
import { IDX_COMPANIES } from '../services/marketData/seedCatalog.ts';
import { SYSTEM_WORKFLOW_TEXTBOOK } from '../data/systemWorkflowTextbook.ts';
import { resolveModuleBrief } from '../data/moduleBriefCatalog.ts';

test('displayLabels: strips raw proxy tags, brackets, and underscores cleanly', () => {
  assert.equal(formatEnumLabel('AVG_COST'), 'Biaya Rata-Rata');
  assert.equal(formatEnumLabel('EXPERIMENTAL_RESEARCH'), 'Riset Lanjutan');
  assert.equal(formatEnumLabel('REFERENCE_BENCHMARK'), 'Indeks Acuan');
  assert.equal(formatEnumLabel('DATA_NOT_AVAILABLE'), 'Belum Tersedia');
  assert.equal(formatEnumLabel('INSUFFICIENT_DATA'), 'Data Belum Memadai');
  assert.equal(formatEnumLabel('STRONG_BUY'), 'Beli Kuat');

  const cleaned = sanitizeUiLabel('Bandarmology Proxy [PROXY] OHLCV_FLOW (PROXY)');
  assert.ok(!cleaned.toLowerCase().includes('proxy'), `Expected proxy stripped, got: ${cleaned}`);
  assert.ok(!cleaned.includes('_'), `Expected underscore stripped, got: ${cleaned}`);

  assert.equal(formatSourceProviderName('PYTHON_MULTI_SOURCE'), 'Kolektor Python Multi-Sumber');
  assert.equal(formatSourceProviderName('YAHOO_IDX'), 'Pasar BEI Live');
});

test('designTokens: defines 7 semantic legend categories with distinct shapes and light/dark chart tokens', () => {
  assert.equal(SEMANTIC_LEGEND_LIST.length, 7);
  const shapes = new Set(SEMANTIC_LEGEND_LIST.map((t) => t.shape));
  assert.equal(shapes.size, 7, 'Each semantic legend category must have a unique geometric shape (WCAG 1.4.1)');
  assert.equal(SEMANTIC_LEGEND_TOKENS.assumption.key, 'assumption');
  assert.equal(SEMANTIC_LEGEND_TOKENS.live.key, 'live');

  const light = getChartTokens(false);
  const dark = getChartTokens(true);
  assert.ok(light.series.length >= 6);
  assert.ok(dark.series.length >= 6);
  assert.notEqual(light.text, dark.text);
});

test('IDX_COMPANIES catalog: contains 800+ public Indonesian BEI companies across all 11 IDX-IC sectors', () => {
  assert.ok(IDX_COMPANIES.length >= 800, `Expected 800+ BEI companies, got ${IDX_COMPANIES.length}`);
  const uniqueSymbols = new Set(IDX_COMPANIES.map((c) => c.symbol));
  assert.equal(uniqueSymbols.size, IDX_COMPANIES.length, 'All IDX symbols must be unique');

  const sectors = new Set(IDX_COMPANIES.map((c) => c.sectorCode));
  assert.ok(sectors.size >= 11, `Expected all 11 IDX-IC sectors, got ${sectors.size}: ${[...sectors].join(', ')}`);

  for (const company of IDX_COMPANIES) {
    assert.ok(company.basePrice > 0, `${company.symbol} must have positive basePrice`);
    assert.ok(company.sharesOutstanding > 0, `${company.symbol} must have positive sharesOutstanding`);
    assert.ok(Number.isFinite(company.financials.revenueB), `${company.symbol} must have finite revenueB`);
  }
});

test('System Workflow Textbook: covers 16 chapters with multi-thousand-word prose', () => {
  assert.ok(SYSTEM_WORKFLOW_TEXTBOOK.length >= 16, `Expected >=16 chapters, got ${SYSTEM_WORKFLOW_TEXTBOOK.length}`);
  const wordCount = SYSTEM_WORKFLOW_TEXTBOOK.reduce((sum, ch) => {
    const text = [
      ch.title,
      ch.subtitle,
      ch.leadQuote,
      ch.keyTakeaway,
      ...ch.sections.flatMap((s) => [
        s.heading,
        ...s.paragraphs,
        s.calloutBody ?? '',
        ...(s.workflowSteps?.map((w) => `${w.step} ${w.detail}`) ?? []),
      ]),
    ].join(' ');
    return sum + text.trim().split(/\s+/).length;
  }, 0);
  assert.ok(wordCount >= 10000, `Expected textbook >= 10,000 words, got ${wordCount}`);
});

test('moduleBriefCatalog: resolves concise Indonesian function info and dynamic Strategic Insight across all key routes', () => {
  const routes = [
    '/dashboard',
    '/portfolio',
    '/portfolio-simulation',
    '/holdings',
    '/transactions',
    '/markets',
    '/stocks',
    '/stocks/BBCA',
    '/screener',
    '/smart-money-lab',
    '/smart-money-lab/BBCA',
    '/research',
    '/research-workbench/overview',
    '/research-workbench/valuation',
    '/valuation',
    '/technical',
    '/dividends',
    '/sectors',
    '/risk',
    '/backtest',
    '/quant-lab',
    '/quant-lab/physics-surge',
    '/quant-lab/backtesting',
    '/quant-lab/strategy-builder',
    '/quant-lab/strategy-library',
    '/quant-lab/walk-forward',
    '/quant-lab/monte-carlo',
    '/derivatives-bonds',
    '/academy',
    '/decision-hub',
    '/digital-twin',
    '/knowledge-graph',
    '/research-assistant',
    '/risk-surveillance',
    '/model-registry',
    '/learning-feedback',
    '/learning',
    '/visual-legend',
    '/watchlists',
    '/journal',
    '/reports',
    '/data-center',
    '/data-intelligence/overview',
    '/data-intelligence/quality',
    '/architecture-workflows',
    '/system-atlas',
    '/system-audit',
    '/settings',
  ];

  const defaultSettings = {
    costBasisMethod: 'AVG_COST' as const,
    allowShortPositions: false,
    defaultBuyFeePct: 0.15,
    defaultSellFeePct: 0.25,
    dividendTaxPct: 10,
    riskMaxVolatilityPct: 22,
    riskMaxSingleStockPct: 25,
    riskMaxSectorPct: 40,
    riskMaxDrawdownPct: 20,
  };

  for (const r of routes) {
    const brief = resolveModuleBrief(r);
    assert.ok(brief.title.length >= 4, `Route ${r} missing title`);
    assert.ok(brief.fungsiSingkat.length >= 20, `Route ${r} missing concise function info`);
    assert.equal(brief.langkahCepat.length, 3, `Route ${r} should have 3 quick steps`);
    const insight = brief.buildStrategicInsight({
      pathname: r,
      stocks: [],
      overview: null,
      activePortfolio: null,
      portfolios: [],
      watchlists: [],
      alertsCount: 2,
      theses: [],
      notes: [],
      settings: defaultSettings,
    });
    assert.ok(insight.verdictBadge.length >= 3, `Route ${r} missing verdictBadge`);
    assert.ok(insight.headline.length >= 10, `Route ${r} missing insight headline`);
    assert.ok(insight.summary.length >= 20, `Route ${r} missing insight summary`);
    assert.ok(insight.actionPoints.length >= 1, `Route ${r} missing action points`);
  }
});
