import test from 'node:test';
import assert from 'node:assert/strict';
import type { PortfolioRecord, StockSummary } from '../context/TerminalContext.tsx';
import {
  scoreStockSignal,
  evaluatePortfolioSignalAlignment,
} from './portfolioSignalAlignment.ts';
import { buildMultiPortfolioBenchmarkComparison } from '../components/portfolio/PortfolioBenchmarkComparisonPanel.tsx';
import {
  SheetsAuthExpiredError,
  buildPortfolioSheetData,
  createPortfolioGoogleSpreadsheet,
  extractSpreadsheetId,
  inspectGoogleSpreadsheet,
  syncPortfolioToExistingSheet,
} from './googleSheetsSync.ts';

function makeMockStock(overrides: Partial<StockSummary> & { symbol: string }): StockSummary {
  return {
    id: `asset-${overrides.symbol}`,
    symbol: overrides.symbol,
    yahooSymbol: `${overrides.symbol}.JK`,
    name: overrides.name ?? `${overrides.symbol} Tbk`,
    board: 'Utama',
    listingDate: '2003-05-31',
    listingStatus: 'ACTIVE',
    isSyariah: false,
    indicesMembership: ['LQ45', 'IDX30'],
    sectorCode: 'FIN',
    sectorName: overrides.sectorName ?? 'Keuangan',
    industryName: 'Perbankan',
    sharesOutstanding: 100_000_000_000,
    close: overrides.close ?? 9500,
    prevClose: 9400,
    changePct: 1.06,
    volume: 50_000_000,
    tradingValue: 475_000_000_000,
    marketCap: 950_000_000_000_000,
    priceDate: '2026-12-20',
    sourceProvider: 'YAHOO_IDX',
    high52w: 10500,
    low52w: 8200,
    beta1y: 1.02,
    ratios: {
      asOfDate: '2026-09-30',
      per: 18.5,
      pbv: 3.8,
      peg: 1.2,
      evEbitda: null,
      roePct: 21.4,
      roaPct: 3.2,
      roicPct: 16.0,
      der: 4.5,
      currentRatio: 1.2,
      grossMarginPct: 68,
      operatingMarginPct: 52,
      netMarginPct: 40,
      revenueGrowthPct: 9.5,
      epsGrowthPct: 11.2,
      netIncomeGrowthPct: 11.4,
      dividendYieldPct: 2.9,
      payoutRatioPct: 55,
      eps: 513,
      bvps: 2500,
      freeCashFlow: 42_000_000_000_000,
    },
    technicals: {
      rsi14: 58,
      sma20: 9300,
      sma50: 9100,
      sma200: 8900,
      macd: 42,
      macdSignal: 30,
      goldenCross: true,
      deathCross: false,
      volumeBreakout: true,
      momentum20dPct: 6.4,
      ...(overrides.technicals ?? {}),
    },
  };
}

function makeMockPortfolio(input: {
  id: string;
  name: string;
  cashBalance: number;
  holdings: Array<{
    symbol: string;
    sectorName: string;
    units: number;
    avgCost: number;
    marketPrice: number;
    weightPct: number;
    unrealizedPnlPct: number;
  }>;
}): PortfolioRecord {
  const equityValue = input.holdings.reduce((s, h) => s + h.units * h.marketPrice, 0);
  const totalValue = equityValue + input.cashBalance;
  return {
    id: input.id,
    name: input.name,
    description: null,
    strategyType: 'CORE_VALUE',
    baseCurrency: 'IDR',
    costBasisMethod: 'AVG_COST',
    benchmarkSymbol: '^JKSE',
    isDefault: input.id === 'p1',
    notes: null,
    accounts: [],
    targets: [],
    transactions: [
      {
        id: `tx-${input.id}-1`,
        symbol: input.holdings[0]?.symbol ?? null,
        txType: 'BUY',
        txDate: '2026-06-01',
        units: input.holdings[0]?.units ?? 100,
        price: input.holdings[0]?.avgCost ?? 9000,
        feeAmount: 0,
        taxAmount: 0,
        notes: 'Test transaction',
      },
    ],
    summary: {
      costBasisMethod: 'AVG_COST',
      cashBalance: input.cashBalance,
      netExternalCashflow: totalValue * 0.9,
      investedCostBasis: equityValue * 0.9,
      equityValue,
      totalValue,
      realizedPnl: 0,
      unrealizedPnl: equityValue * 0.1,
      dividendIncome: 500_000,
      interestIncome: 0,
      totalFeesAndTaxes: 25_000,
      totalReturnAmount: totalValue * 0.1,
      totalReturnPct: 10.5,
      hasMissingPrices: false,
      holdings: input.holdings.map((h) => ({
        symbol: h.symbol,
        assetName: `${h.symbol} Tbk`,
        sectorName: h.sectorName,
        units: h.units,
        lots: Math.round(h.units / 100),
        avgCost: h.avgCost,
        costBasisTotal: h.units * h.avgCost,
        marketPrice: h.marketPrice,
        marketValue: h.units * h.marketPrice,
        unrealizedPnl: h.units * (h.marketPrice - h.avgCost),
        unrealizedPnlPct: h.unrealizedPnlPct,
        realizedPnl: 0,
        dividendReceived: 250_000,
        yieldOnCostPct: 3.1,
        weightPct: h.weightPct,
        fifoLots: [],
      })),
    },
  };
}

test('Smart Money & Quant Signal Alignment bridges active portfolio holdings and candidate suitability', () => {
  const bbca = makeMockStock({
    symbol: 'BBCA',
    close: 9800,
    technicals: {
      rsi14: 60,
      sma20: 9500,
      sma50: 9200,
      sma200: 9000,
      macd: 50,
      macdSignal: 35,
      goldenCross: true,
      deathCross: false,
      volumeBreakout: true,
      momentum20dPct: 7.5,
    },
  });
  const adro = makeMockStock({
    symbol: 'ADRO',
    sectorName: 'Energi',
    close: 2100,
    technicals: {
      rsi14: 78,
      sma20: 2200,
      sma50: 2300,
      sma200: 2400,
      macd: -20,
      macdSignal: -5,
      goldenCross: false,
      deathCross: true,
      volumeBreakout: false,
      momentum20dPct: -8.5,
    },
  });
  const tlkm = makeMockStock({ symbol: 'TLKM', sectorName: 'Infrastruktur', close: 3150 });

  const bbcaScore = scoreStockSignal(bbca);
  const adroScore = scoreStockSignal(adro);
  assert.equal(bbcaScore.bias, 'ACCUMULATION');
  assert.equal(adroScore.bias, 'DISTRIBUTION');
  assert.ok(bbcaScore.score > adroScore.score);

  const portfolio = makeMockPortfolio({
    id: 'p1',
    name: 'Mandat Dividen Utama',
    cashBalance: 20_000_000,
    holdings: [
      {
        symbol: 'BBCA',
        sectorName: 'Keuangan',
        units: 5000,
        avgCost: 9000,
        marketPrice: 9800,
        weightPct: 70,
        unrealizedPnlPct: 8.89,
      },
      {
        symbol: 'ADRO',
        sectorName: 'Energi',
        units: 10000,
        avgCost: 2300,
        marketPrice: 2100,
        weightPct: 30,
        unrealizedPnlPct: -8.7,
      },
    ],
  });

  // Held symbol context (BBCA)
  const alignmentHeld = evaluatePortfolioSignalAlignment({
    portfolio,
    stocks: [bbca, adro, tlkm],
    activeSymbol: 'BBCA',
  });
  assert.ok(alignmentHeld);
  assert.equal(alignmentHeld.holdingsCount, 2);
  assert.equal(alignmentHeld.bullishWeightPct, 70);
  assert.equal(alignmentHeld.cautionWeightPct, 30);
  assert.equal(alignmentHeld.activeSymbolContext?.isHeld, true);
  assert.equal(alignmentHeld.activeSymbolContext?.heldLots, 50);

  // Unheld candidate symbol context (TLKM)
  const alignmentCandidate = evaluatePortfolioSignalAlignment({
    portfolio,
    stocks: [bbca, adro, tlkm],
    activeSymbol: 'TLKM.JK',
  });
  assert.ok(alignmentCandidate?.activeSymbolContext);
  assert.equal(alignmentCandidate.activeSymbolContext.symbol, 'TLKM');
  assert.equal(alignmentCandidate.activeSymbolContext.isHeld, false);
  assert.ok(alignmentCandidate.activeSymbolContext.suitability);
});

test('Multi-Portfolio & IHSG Benchmark Comparison computes aligned Base=100 curves and Alpha vs IHSG', () => {
  const dates = Array.from({ length: 30 }, (_, i) => {
    const day = String((i % 28) + 1).padStart(2, '0');
    const month = i < 28 ? '10' : '11';
    return `2026-${month}-${day}`;
  });
  const ihsgBars = dates.map((date, i) => ({ date, close: 7200 + i * 10 }));
  const holdingPriceMap = {
    BBCA: dates.map((date, i) => ({ date, close: 9000 + i * 50 })), // stronger than IHSG
    TLKM: dates.map((date, i) => ({ date, close: 3200 - i * 8 })), // lagging IHSG
  };

  const p1 = makeMockPortfolio({
    id: 'p1',
    name: 'Core Growth',
    cashBalance: 10_000_000,
    holdings: [
      {
        symbol: 'BBCA',
        sectorName: 'Keuangan',
        units: 5000,
        avgCost: 9000,
        marketPrice: 10450,
        weightPct: 100,
        unrealizedPnlPct: 16.1,
      },
    ],
  });
  const p2 = makeMockPortfolio({
    id: 'p2',
    name: 'Defensive Telecom',
    cashBalance: 30_000_000,
    holdings: [
      {
        symbol: 'TLKM',
        sectorName: 'Infrastruktur',
        units: 10000,
        avgCost: 3200,
        marketPrice: 2968,
        weightPct: 100,
        unrealizedPnlPct: -7.25,
      },
    ],
  });

  const result = buildMultiPortfolioBenchmarkComparison({
    portfolios: [p1, p2],
    activePortfolioId: 'p1',
    ihsgBars,
    holdingPriceMap,
    period: '3M',
  });

  assert.equal(result.rows.length, 2);
  assert.ok(result.chartData.length >= 25);
  assert.ok(result.ihsgPeriodReturnPct !== null && result.ihsgPeriodReturnPct > 0);

  const row1 = result.rows.find((r) => r.id === 'p1')!;
  const row2 = result.rows.find((r) => r.id === 'p2')!;
  assert.equal(row1.isActive, true);
  assert.equal(row2.isActive, false);
  assert.ok((row1.alphaVsIhsgPct ?? -999) > 0);
  assert.ok((row2.alphaVsIhsgPct ?? 999) < 0);
});

test('Google Sheets OAuth sync helpers extract IDs, inspect dynamic tabs, create workbooks, and handle 401 expiry', async () => {
  assert.equal(
    extractSpreadsheetId('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'), '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms');
  assert.equal(extractSpreadsheetId('not-a-sheet'), null);

  const portfolio = makeMockPortfolio({
    id: 'p1',
    name: 'Portofolio Utama',
    cashBalance: 15_000_000,
    holdings: [
      {
        symbol: 'BBCA',
        sectorName: 'Keuangan',
        units: 2000,
        avgCost: 9200,
        marketPrice: 9600,
        weightPct: 100,
        unrealizedPnlPct: 4.35,
      },
    ],
  });

  const sheetData = buildPortfolioSheetData(portfolio);
  assert.ok(sheetData.summaryRows.length >= 10);
  assert.equal(sheetData.holdingRows[0][0], 'Emiten');
  assert.equal(sheetData.holdingRows[1][0], 'BBCA');
  assert.equal(sheetData.previewSummary.holdingsCount, 1);

  const originalFetch = globalThis.fetch;
  try {
    const calls: Array<{ url: string; method: string; auth: string }> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      const method = init?.method || 'GET';
      const headers = (init?.headers || {}) as Record<string, string>;
      calls.push({ url: u, method, auth: headers.Authorization || '' });

      if (u.includes('expired-token-sheet')) {
        return new Response(JSON.stringify({ error: { message: 'Invalid Credentials' } }), { status: 401 });
      }
      if (u.endsWith('/v4/spreadsheets') && method === 'POST') {
        return new Response(
          JSON.stringify({
            spreadsheetId: 'sheet-new-123',
            spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/sheet-new-123/edit',
            properties: { title: 'WealthRio — Portofolio Utama' },
          }),
          { status: 200 }
        );
      }
      if (u.includes('values:batchUpdate')) {
        return new Response(JSON.stringify({ totalUpdatedCells: 48 }), { status: 200 });
      }
      if (u.includes('/v4/spreadsheets/sheet-new-123?fields=')) {
        return new Response(
          JSON.stringify({
            spreadsheetId: 'sheet-new-123',
            spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/sheet-new-123/edit',
            properties: { title: 'WealthRio — Portofolio Utama' },
            sheets: [
              { properties: { sheetId: 11, title: 'Ringkasan' } },
              { properties: { sheetId: 22, title: 'Kepemilikan' } },
            ],
          }),
          { status: 200 }
        );
      }
      if (u.includes(':clear')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (method === 'PUT') {
        return new Response(JSON.stringify({ updatedCells: 24, updatedRange: "'Kepemilikan'!A1:L2" }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const created = await createPortfolioGoogleSpreadsheet('oauth-tok-xyz', portfolio);
    assert.equal(created.spreadsheetId, 'sheet-new-123');
    assert.equal(created.updatedCells, 48);

    const inspected = await inspectGoogleSpreadsheet('oauth-tok-xyz', 'sheet-new-123');
    assert.equal(inspected.sheets.length, 2);
    assert.equal(inspected.sheets[1].title, 'Kepemilikan');

    const synced = await syncPortfolioToExistingSheet('oauth-tok-xyz', 'sheet-new-123', 'Kepemilikan', portfolio);
    assert.equal(synced.updatedCells, 24);
    assert.ok(calls.every((c) => c.auth === 'Bearer oauth-tok-xyz'));

    await assert.rejects(
      () => inspectGoogleSpreadsheet('bad-tok', 'expired-token-sheet'),
      (err: unknown) => err instanceof SheetsAuthExpiredError
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Two-way Google Sheets parser deduplicates existing ledger rows and syncAllPortfolioTabsToSheet pushes 3 tabs', async () => {
  const { parsePortfolioTransactionsFromSheetRows, syncAllPortfolioTabsToSheet } = await import(
    './googleSheetsSync.ts'
  );

  const existingTx = [
    {
      txDate: '2026-06-01',
      txType: 'BUY',
      symbol: 'BBCA',
      units: 1000,
      price: 9000,
    },
  ];

  const sheetRows = [
    ['Tanggal', 'Tipe', 'Emiten', 'Unit (Lembar)', 'Harga/Nominal (IDR)', 'Biaya Broker (IDR)', 'Pajak (IDR)', 'Catatan'],
    ['2026-06-01', 'BUY', 'BBCA', '1000', '9000', '13500', '0', 'Sudah tercatat'],
    ['15/12/2026', 'BUY', 'BBRI.JK', '2.000', 'Rp 4.500', '6.750', '0', 'Impor dari Sheet'],
    ['2026-12-20', 'DIVIDEND', 'BBCA', '1000', '250000', '0', '25000', 'Dividen Tunai'],
    ['invalid-date', 'BUY', '', '100', '500', '0', '0', 'Baris rusak'],
  ];

  const parsed = parsePortfolioTransactionsFromSheetRows(sheetRows, existingTx);
  assert.equal(parsed.duplicateCount, 1);
  assert.equal(parsed.skippedCount, 1);
  assert.equal(parsed.newTransactions.length, 2);
  assert.equal(parsed.newTransactions[0].symbol, 'BBRI');
  assert.equal(parsed.newTransactions[0].txDate, '2026-12-15');
  assert.equal(parsed.newTransactions[0].units, 2000);
  assert.equal(parsed.newTransactions[0].price, 4500);
  assert.equal(parsed.newTransactions[1].txType, 'DIVIDEND');

  const portfolio = makeMockPortfolio({
    id: 'p1',
    name: 'Portofolio Dua Arah',
    cashBalance: 10_000_000,
    holdings: [
      {
        symbol: 'BBCA',
        sectorName: 'Keuangan',
        units: 1000,
        avgCost: 9000,
        marketPrice: 9500,
        weightPct: 100,
        unrealizedPnlPct: 5.56,
      },
    ],
  });

  const originalFetch = globalThis.fetch;
  try {
    let addedSheet = false;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      const body = typeof init?.body === 'string' ? init.body : '';
      if (u.includes('?fields=')) {
        return new Response(
          JSON.stringify({
            spreadsheetId: 's-2way',
            properties: { title: 'Test' },
            sheets: [{ properties: { sheetId: 1, title: 'Ringkasan' } }],
          }),
          { status: 200 }
        );
      }
      if (u.includes(':batchUpdate') && body.includes('addSheet')) {
        addedSheet = true;
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (u.includes('values:batchClear')) {
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (u.includes('values:batchUpdate')) {
        return new Response(JSON.stringify({ totalUpdatedCells: 66 }), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    }) as typeof fetch;

    const pushRes = await syncAllPortfolioTabsToSheet('tok-2way', 's-2way', portfolio);
    assert.equal(addedSheet, true);
    assert.equal(pushRes.updatedCells, 66);
    assert.deepEqual(pushRes.updatedTabs, ['Ringkasan', 'Kepemilikan', 'Transaksi']);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Macro economic portfolio impacts and automatic dividend alerts rank upcoming Cum-Date & held issuers', async () => {
  const { evaluatePortfolioEconomicImpacts, evaluateUpcomingDividendAlerts } = await import(
    './dividendAndMacroAlerts.ts'
  );
  const { buildIndonesianEconomicCalendar } = await import('./economicCalendar.ts');

  const portfolio = makeMockPortfolio({
    id: 'p1',
    name: 'Dividen Utama',
    cashBalance: 10_000_000,
    holdings: [
      {
        symbol: 'BBCA',
        sectorName: 'Keuangan',
        units: 5000,
        avgCost: 9000,
        marketPrice: 9500,
        weightPct: 65,
        unrealizedPnlPct: 5.5,
      },
    ],
  });

  const events = buildIndonesianEconomicCalendar('2026-12-20');
  const impacts = evaluatePortfolioEconomicImpacts(events, portfolio);
  const biEvent = events.find((e) => e.category === 'SUKU_BUNGA');
  assert.ok(biEvent);
  assert.ok(impacts[biEvent.id].totalAffectedWeightPct >= 65);
  assert.equal(impacts[biEvent.id].affectedHoldings[0].symbol, 'BBCA');

  const alerts = evaluateUpcomingDividendAlerts(
    [
      {
        id: 'd-old',
        symbol: 'TLKM',
        companyName: 'Telkom',
        fiscalYear: 2025,
        dividendType: 'FINAL',
        dps: 180,
        cumDate: '2026-05-01',
        exDate: '2026-05-02',
        recordingDate: '2026-05-04',
        paymentDate: '2026-05-20',
        currentPrice: 3100,
        yieldPct: 5.8,
      },
      {
        id: 'd-cum-soon',
        symbol: 'BBCA',
        companyName: 'Bank Central Asia',
        fiscalYear: 2026,
        dividendType: 'INTERIM',
        dps: 100,
        cumDate: '2026-12-23',
        exDate: '2026-12-24',
        recordingDate: '2026-12-27',
        paymentDate: '2027-01-10',
        currentPrice: 9500,
        yieldPct: 1.05,
      },
    ],
    portfolio,
    0.1,
    '2026-12-20'
  );

  assert.equal(alerts[0].symbol, 'BBCA');
  assert.equal(alerts[0].urgency, 'CUM_URGENT');
  assert.equal(alerts[0].grossAmountIdr, 500_000);
  assert.equal(alerts[0].netAmountIdr, 450_000);
});

