import { Router } from 'express';
import crypto from 'node:crypto';
import { eq, and, asc, desc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import { db } from '../../db/index.ts';
import {
  assets,
  sectors,
  shareholders,
  companyProfiles,
  financialPeriods,
  financialStatements,
  financialStatementItems,
  financialRatios,
  marketPrices,
  marketIndices,
  indexPrices,
  fxRates,
  dividends,
  corporateActions,
  portfolios,
  transactions,
  watchlists,
  watchlistItems,
  investmentTheses,
  auditLogs,
} from '../../db/schema.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { ensureMarketMasterSeeded, getLatestPricesMap } from '../../services/marketData/syncService.ts';
import { getResolvedMacroSnapshot } from '../services/internetMacroAndBenchmarkService.ts';
import { reconcilePortfolioLedger, type CostBasisMethod, type LedgerTransaction, type TxType } from '../../lib/finance.ts';
import { buildIndonesianEconomicCalendar } from '../../lib/economicCalendar.ts';
import {
  MODEL_RISK_INVENTORY,
  computeEarningsQualityAndWorkingCapital,
  computeEventStudyCAR,
  evaluateDecisionAttribution,
  buildFinancialKnowledgeGraph,
  buildTwelveRoleCommitteeMatrix,
  type DecisionAttributionInput,
  type StatementPeriodSnapshot,
} from '../../lib/sharedContracts.ts';
import {
  computeStatementDiagnostics,
  evaluateCompanyMoatAndFiveForces,
  evaluateMacroRegimeAndScenarios,
  classifyUnifiedEvents,
} from '../../lib/phase1Intelligence.ts';
import { domainEventBus } from '../services/domainEventBus.ts';
import { getDatasetGovernanceMeta } from '../services/dataGovernance/governedDataService.ts';

export const intelligenceRouter = Router();

// 1. Part V + Innovation 08: Shared Data Contracts & Model Risk Inventory
intelligenceRouter.get('/contracts', (_req, res) => {
  res.json({
    contractVersion: 'wealthrio-contracts-1.0.0',
    sharedDataContracts: {
      financialDataPointRequiredFields: [
        'entity_id',
        'metric_id',
        'value',
        'unit',
        'currency',
        'period_start',
        'period_end',
        'fiscal_period',
        'publication_date',
        'effective_date',
        'retrieved_at',
        'source_id',
        'source_type',
        'adjustment_status',
        'data_quality_status',
        'version',
        'methodology',
      ],
      marketDataPointRequiredFields: [
        'instrument_id',
        'timestamp',
        'open',
        'high',
        'low',
        'close',
        'adjusted_close',
        'volume',
        'currency',
        'venue',
        'adjustment_status',
        'source_id',
        'data_status',
      ],
    },
    modelCount: MODEL_RISK_INVENTORY.length,
    models: MODEL_RISK_INVENTORY,
    securityBoundary: {
      strictAuthEnvVar: 'REQUIRE_STRICT_AUTH',
      strictAuthActive: process.env.REQUIRE_STRICT_AUTH === 'true',
      note:
        process.env.REQUIRE_STRICT_AUTH === 'true'
          ? 'Mode strict aktif: hanya Firebase ID Token Bearer terverifikasi yang diterima.'
          : 'Mode workspace lokal aktif (header X-Workspace-User). Aktifkan REQUIRE_STRICT_AUTH=true di produksi multi-tenant.',
    },
  });
});

// 2. Part V §5.4: Domain Event Bus Stream
intelligenceRouter.get('/events', async (req, res) => {
  try {
    const limit = Math.max(5, Math.min(100, Number(req.query.limit) || 35));
    const memoryEvents = domainEventBus.getRecentEvents(limit);
    let dbAuditEvents: Array<{
      id: string;
      action: string;
      entityType: string;
      entityId: string | null;
      metadata: Record<string, unknown> | null;
      createdAt: string;
    }> = [];

    try {
      const rows = await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit);
      dbAuditEvents = rows.map((r) => ({
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        metadata: r.metadata ?? {},
        createdAt: r.createdAt.toISOString(),
      }));
    } catch {
      // Ignore if audit log table unavailable
    }

    res.json({
      inMemoryEvents: memoryEvents,
      persistedAuditLogs: dbAuditEvents,
      totalInMemory: memoryEvents.length,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/events:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat aliran domain events.' });
  }
});

// 3. Module 02 (§2.6, §2.9, §2.10): Earnings Quality (Beneish M, Sloan Accrual), 5-Factor DuPont & CCC
intelligenceRouter.get('/earnings-quality/:symbol', async (req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const symbol = String(req.params.symbol || '').trim().toUpperCase();
    if (!symbol) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Kode saham wajib diisi.' });
    }

    const [asset] = await db.select().from(assets).where(eq(assets.symbol, symbol)).limit(1);
    if (!asset) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Emiten ${symbol} tidak ditemukan.` });
    }

    const [sectorRow] = asset.sectorId
      ? await db.select().from(sectors).where(eq(sectors.id, asset.sectorId)).limit(1)
      : [];
    const sectorName = sectorRow?.nameId ?? 'Lainnya';

    const stmts = await db
      .select()
      .from(financialStatements)
      .where(eq(financialStatements.assetId, asset.id));

    const periods = await db.select().from(financialPeriods);
    const periodMap = new Map(periods.map((p) => [p.id, p]));

    const stmtIds = stmts.map((s) => s.id);
    const itemsRows =
      stmtIds.length > 0
        ? await db.select().from(financialStatementItems).where(inArray(financialStatementItems.statementId, stmtIds))
        : [];

    const byYear = new Map<number, StatementPeriodSnapshot>();
    let sourceProvider = 'POSTGRES_FUNDAMENTALS';
    for (const st of stmts) {
      const p = periodMap.get(st.periodId);
      if (!p) continue;
      if (st.sourceProvider) sourceProvider = st.sourceProvider;
      const existing = byYear.get(p.fiscalYear) ?? {
        fiscalYear: p.fiscalYear,
        publicationDate: st.publicationDate,
        items: {},
      };
      const stItems = itemsRows.filter((i) => i.statementId === st.id);
      for (const it of stItems) {
        existing.items[it.lineCode] = Number(it.amount);
      }
      byYear.set(p.fiscalYear, existing);
    }

    // Also enrich with financialRatios FCF/NetMargin if any item missing
    const ratioRows = await db.select().from(financialRatios).where(eq(financialRatios.assetId, asset.id));
    for (const r of ratioRows) {
      const p = periodMap.get(r.periodId);
      if (!p) continue;
      const snap = byYear.get(p.fiscalYear);
      if (snap && snap.items['CFO'] === undefined && r.freeCashFlow !== null) {
        snap.items['FCF_RATIO'] = Number(r.freeCashFlow);
      }
    }

    const [result, governance] = await Promise.all([
      Promise.resolve(
        computeEarningsQualityAndWorkingCapital({
          symbol: asset.symbol,
          sectorName,
          periods: Array.from(byYear.values()),
          sourceProvider,
        })
      ),
      getDatasetGovernanceMeta('DS_FINANCIAL_STATEMENTS').catch(() => null),
    ]);

    res.json({
      ...result,
      ...(governance ? { governance } : {}),
    });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/earnings-quality/:symbol:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menganalisis kualitas laba emiten.' });
  }
});

// 4. Module 09 (§9.5): Event Study AR / CAR OLS Market Model
const eventStudySchema = z.object({
  symbol: z.string().trim().min(2).max(12),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  benchmarkSymbol: z.string().default('^JKSE'),
  preDays: z.number().int().min(1).max(20).default(5),
  postDays: z.number().int().min(1).max(30).default(10),
  estimationWindowDays: z.number().int().min(20).max(120).default(60),
});

intelligenceRouter.post('/event-study', async (req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const parsed = eventStudySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Parameter event study tidak valid.',
      });
    }

    const { symbol, eventDate, benchmarkSymbol, preDays, postDays, estimationWindowDays } = parsed.data;
    const cleanSym = symbol.toUpperCase();
    const [asset] = await db.select().from(assets).where(eq(assets.symbol, cleanSym)).limit(1);
    if (!asset) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Emiten ${cleanSym} tidak ditemukan.` });
    }

    const [benchIdx] = await db.select().from(marketIndices).where(eq(marketIndices.symbol, benchmarkSymbol)).limit(1);
    if (!benchIdx) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Benchmark ${benchmarkSymbol} tidak ditemukan.` });
    }

    const [assetBarsRows, benchBarsRows] = await Promise.all([
      db
        .select({ priceDate: marketPrices.priceDate, close: marketPrices.close })
        .from(marketPrices)
        .where(eq(marketPrices.assetId, asset.id))
        .orderBy(asc(marketPrices.priceDate)),
      db
        .select({ priceDate: indexPrices.priceDate, close: indexPrices.close })
        .from(indexPrices)
        .where(eq(indexPrices.indexId, benchIdx.id))
        .orderBy(asc(indexPrices.priceDate)),
    ]);

    const result = computeEventStudyCAR({
      symbol: cleanSym,
      benchmarkSymbol,
      eventDate,
      assetBars: assetBarsRows.map((b) => ({ date: b.priceDate, close: Number(b.close) })),
      benchmarkBars: benchBarsRows.map((b) => ({ date: b.priceDate, close: Number(b.close) })),
      preDays,
      postDays,
      estimationWindowDays,
    });

    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/v1/intelligence/event-study:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menjalankan Event Study AR/CAR.' });
  }
});

// 5. Innovation 02: Financial Knowledge Graph
intelligenceRouter.get('/knowledge-graph', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMarketMasterSeeded();
    const [{ prices }, assetRows, sectorRows, shRows] = await Promise.all([
      getLatestPricesMap(),
      db.select().from(assets),
      db.select().from(sectors),
      db.select().from(shareholders),
    ]);

    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const assetById = new Map(assetRows.map((a) => [a.id, a]));

    let portfolioName = 'Portofolio Sampel Terminal';
    let holdings: Array<{ symbol: string; name: string; sectorName: string; weightPct: number; marketValue: number }> = [];
    let thesesList: Array<{ id: string; symbol: string | null; title: string; conviction: string; status: string }> = [];

    if (req.dbUser) {
      const userPorts = await db
        .select()
        .from(portfolios)
        .where(eq(portfolios.userId, req.dbUser.id))
        .orderBy(desc(portfolios.isDefault), asc(portfolios.createdAt));

      const targetPort = userPorts[0];
      if (targetPort) {
        portfolioName = targetPort.name;
        const txRows = await db
          .select({ tx: transactions, symbol: assets.symbol, assetName: assets.name, sectorId: assets.sectorId })
          .from(transactions)
          .leftJoin(assets, eq(transactions.assetId, assets.id))
          .where(eq(transactions.portfolioId, targetPort.id))
          .orderBy(asc(transactions.txDate), asc(transactions.createdAt));

        const priceMap: Record<string, number> = {};
        for (const [sym, info] of Object.entries(prices)) {
          priceMap[sym] = info.close;
        }

        const ledgerTxs: LedgerTransaction[] = txRows.map((r) => ({
          id: r.tx.id,
          symbol: r.symbol,
          assetName: r.assetName,
          sectorName: r.sectorId ? secMap.get(r.sectorId) ?? 'Lainnya' : 'Lainnya',
          txType: r.tx.txType as TxType,
          txDate: r.tx.txDate.toISOString(),
          units: Number(r.tx.units),
          price: Number(r.tx.price),
          feeAmount: Number(r.tx.feeAmount),
          taxAmount: Number(r.tx.taxAmount),
          splitRatio: r.tx.splitRatio ? Number(r.tx.splitRatio) : null,
          notes: r.tx.notes,
        }));

        const reconciled = reconcilePortfolioLedger(
          ledgerTxs,
          priceMap,
          (targetPort.costBasisMethod as CostBasisMethod) || 'AVG_COST',
          false
        );

        holdings = reconciled.holdings.map((h) => ({
          symbol: h.symbol,
          name: h.assetName,
          sectorName: h.sectorName,
          weightPct: h.weightPct ?? 0,
          marketValue: h.marketValue ?? 0,
        }));
      }

      const thRows = await db
        .select()
        .from(investmentTheses)
        .where(eq(investmentTheses.userId, req.dbUser.id))
        .orderBy(desc(investmentTheses.updatedAt));

      thesesList = thRows.map((t) => ({
        id: t.id,
        symbol: t.assetId ? assetById.get(t.assetId)?.symbol ?? null : null,
        title: t.title,
        conviction: t.conviction,
        status: t.status,
      }));
    }

    const universeStocks = assetRows
      .map((a) => {
        const p = prices[a.symbol];
        const chg = p && p.prevClose > 0 ? ((p.close - p.prevClose) / p.prevClose) * 100 : 0;
        return {
          symbol: a.symbol,
          name: a.name,
          sectorName: a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya',
          changePct: chg,
          tv: p ? p.close * p.volume : 0,
        };
      })
      .sort((a, b) => b.tv - a.tv);

    const shMapped = shRows
      .map((s) => {
        const sym = assetById.get(s.assetId)?.symbol;
        if (!sym) return null;
        return {
          symbol: sym,
          holderName: s.holderName,
          holderType: s.holderType,
          ownershipPct: Number(s.ownershipPct),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const graph = buildFinancialKnowledgeGraph({
      portfolioName,
      holdings,
      universeStocks,
      shareholders: shMapped,
      theses: thesesList,
    });

    res.json(graph);
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/knowledge-graph:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyusun Financial Knowledge Graph.' });
  }
});

// 6. Module 10 + Innovation 06: 12-Role IC Matrix & Decision Attribution
intelligenceRouter.get('/decisions', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMarketMasterSeeded();
    const [{ prices }, assetRows, sectorRows, ratioRows] = await Promise.all([
      getLatestPricesMap(),
      db.select().from(assets),
      db.select().from(sectors),
      db.select().from(financialRatios),
    ]);

    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const assetById = new Map(assetRows.map((a) => [a.id, a]));
    const assetBySym = new Map(assetRows.map((a) => [a.symbol, a]));

    // Selected symbol for 12-Role IC preview
    const focusSym = String(req.query.symbol || 'BBCA').trim().toUpperCase();
    const focusAsset = assetBySym.get(focusSym) ?? assetRows[0];
    const focusRatios = ratioRows.filter((r) => r.assetId === focusAsset?.id);
    const latestRatio = focusRatios[focusRatios.length - 1];

    const committeeMatrix = focusAsset
      ? buildTwelveRoleCommitteeMatrix({
          symbol: focusAsset.symbol,
          sectorName: focusAsset.sectorId ? secMap.get(focusAsset.sectorId) ?? 'Lainnya' : 'Lainnya',
          per: latestRatio?.per ? Number(latestRatio.per) : null,
          pbv: latestRatio?.pbv ? Number(latestRatio.pbv) : null,
          roePct: latestRatio?.roePct ? Number(latestRatio.roePct) : null,
          der: latestRatio?.der ? Number(latestRatio.der) : null,
          dividendYieldPct: latestRatio?.dividendYieldPct ? Number(latestRatio.dividendYieldPct) : null,
          weightInPortfolioPct: 12,
        })
      : [];

    let decisions: ReturnType<typeof evaluateDecisionAttribution>[] = [];
    if (req.dbUser) {
      const [thesesRows, decisionAudits] = await Promise.all([
        db
          .select()
          .from(investmentTheses)
          .where(eq(investmentTheses.userId, req.dbUser.id))
          .orderBy(desc(investmentTheses.createdAt)),
        db
          .select()
          .from(auditLogs)
          .where(and(eq(auditLogs.userId, req.dbUser.id), eq(auditLogs.entityType, 'investment_decision')))
          .orderBy(desc(auditLogs.createdAt))
          .limit(30),
      ]);

      const storedMetaByThesis = new Map<string, Record<string, unknown>>();
      for (const a of decisionAudits) {
        if (a.entityId && !storedMetaByThesis.has(a.entityId)) {
          storedMetaByThesis.set(a.entityId, a.metadata ?? {});
        }
      }

      decisions = thesesRows.map((th) => {
        const sym = th.assetId ? assetById.get(th.assetId)?.symbol ?? 'IHSG' : 'IHSG';
        const curPrice = prices[sym]?.close ?? null;
        const meta = storedMetaByThesis.get(th.id) ?? {};
        const entryPrice = typeof meta.entryPrice === 'number' ? meta.entryPrice : curPrice;
        const benchRet = typeof meta.benchmarkReturnPct === 'number' ? meta.benchmarkReturnPct : 4.2;
        const realized =
          typeof meta.realizedReturnPct === 'number'
            ? meta.realizedReturnPct
            : entryPrice && curPrice && entryPrice > 0
              ? Number((((curPrice - entryPrice) / entryPrice) * 100).toFixed(2))
              : null;
        const expected =
          typeof meta.expectedReturnPct === 'number'
            ? meta.expectedReturnPct
            : th.targetPrice && entryPrice && entryPrice > 0
              ? Number((((Number(th.targetPrice) - entryPrice) / entryPrice) * 100).toFixed(2))
              : 15;
        const processScore = typeof meta.processScore === 'number' ? meta.processScore : 78;

        const input: DecisionAttributionInput = {
          decisionId: th.id,
          symbol: sym,
          action: (String(meta.action || 'BUY') as DecisionAttributionInput['action']),
          processScore,
          expectedReturnPct: expected,
          realizedReturnPct: realized,
          benchmarkReturnPct: benchRet,
          decisionDate: th.createdAt.toISOString().slice(0, 10),
          horizonLabel: th.horizon,
          conviction: (th.conviction as DecisionAttributionInput['conviction']) || 'MEDIUM',
          entryPrice,
          currentPrice: curPrice,
          rationale: th.entryRationale,
          riskFactors: th.riskFactors,
          evidenceSources: Array.isArray(meta.evidenceSources)
            ? meta.evidenceSources.map(String)
            : ['DB Fundamentals', 'Valuation Model', 'IC 12-Role Review'],
        };
        return evaluateDecisionAttribution(input);
      });
    }

    res.json({
      focusSymbol: focusAsset?.symbol ?? focusSym,
      committeeMatrix,
      decisions,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/decisions:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat data komite & atribusi keputusan.' });
  }
});

const createDecisionSchema = z.object({
  symbol: z.string().trim().min(2).max(12),
  action: z.enum(['BUY', 'HOLD', 'TRIM', 'SELL', 'WATCH']).default('BUY'),
  conviction: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('MEDIUM'),
  horizon: z.string().trim().min(2).max(40).default('1-3 Tahun'),
  targetPrice: z.number().positive(),
  entryPrice: z.number().positive().optional(),
  processScore: z.number().min(0).max(100).default(75),
  expectedReturnPct: z.number().min(-90).max(500).default(15),
  realizedReturnPct: z.number().min(-95).max(500).nullable().optional(),
  benchmarkReturnPct: z.number().min(-90).max(200).nullable().optional(),
  rationale: z.string().trim().min(8).max(1000),
  riskFactors: z.string().trim().min(5).max(800),
});

intelligenceRouter.post('/decisions', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMarketMasterSeeded();
    const parsed = createDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Input keputusan investasi tidak valid.',
      });
    }
    const d = parsed.data;
    const cleanSym = d.symbol.toUpperCase();
    const [asset] = await db.select().from(assets).where(eq(assets.symbol, cleanSym)).limit(1);
    if (!asset) {
      return res.status(400).json({ error: 'INVALID_SYMBOL', message: `Emiten ${cleanSym} tidak ditemukan di katalog BEI.` });
    }

    const { prices } = await getLatestPricesMap();
    const marketPrice = prices[cleanSym]?.close ?? d.entryPrice ?? d.targetPrice;
    const entryPrice = d.entryPrice ?? marketPrice;

    const [createdThesis] = await db
      .insert(investmentTheses)
      .values({
        userId: req.dbUser!.id,
        assetId: asset.id,
        title: `Keputusan IC ${d.action} ${cleanSym} (${d.conviction})`,
        conviction: d.conviction,
        horizon: d.horizon,
        targetPrice: d.targetPrice.toFixed(4),
        entryRationale: d.rationale,
        riskFactors: d.riskFactors,
        status: d.realizedReturnPct !== null && d.realizedReturnPct !== undefined ? 'CLOSED' : 'ACTIVE',
      })
      .returning();

    await db.insert(auditLogs).values({
      userId: req.dbUser!.id,
      action: 'CREATE_INVESTMENT_DECISION',
      entityType: 'investment_decision',
      entityId: createdThesis.id,
      metadata: {
        symbol: cleanSym,
        action: d.action,
        entryPrice,
        processScore: d.processScore,
        expectedReturnPct: d.expectedReturnPct,
        realizedReturnPct: d.realizedReturnPct ?? null,
        benchmarkReturnPct: d.benchmarkReturnPct ?? 4.0,
        evidenceSources: ['DB Market Price', 'Financial Statements', 'IC 12-Role Scorecard'],
      },
    });

    await domainEventBus.publish({
      eventName: 'InvestmentDecisionApproved',
      idempotencyKey: `decision:${createdThesis.id}:${crypto.createHash('sha1').update(d.rationale).digest('hex').slice(0, 8)}`,
      actorId: req.dbUser!.id,
      entityType: 'investment_decision',
      entityId: createdThesis.id,
      sourceModule: 'M10_INVESTMENT_COMMITTEE',
      payload: {
        symbol: cleanSym,
        action: d.action,
        conviction: d.conviction,
        processScore: d.processScore,
        targetPrice: d.targetPrice,
      },
    });

    res.status(201).json({
      decisionId: createdThesis.id,
      symbol: cleanSym,
      status: createdThesis.status,
    });
  } catch (error) {
    console.error('Error in POST /api/v1/intelligence/decisions:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan keputusan komite investasi.' });
  }
});

// 7. Phase 1 Unified Research Context (Company + Statement Diagnostics + Moat + Earnings Quality + Macro + Events + PIT)
intelligenceRouter.get('/research-context/:symbol', async (req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const symbol = String(req.params.symbol || '').trim().toUpperCase();
    if (!symbol) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Kode saham wajib diisi.' });
    }
    const asOfDate = typeof req.query.asOfDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.asOfDate)
      ? req.query.asOfDate
      : undefined;

    const [asset] = await db.select().from(assets).where(eq(assets.symbol, symbol)).limit(1);
    if (!asset) {
      return res.status(404).json({ error: 'NOT_FOUND', message: `Emiten ${symbol} tidak ditemukan.` });
    }

    const [{ prices, latestDate }, sectorRows, profileRows, periods, stmts, ratioRows, divRows, caRows, fxRows] =
      await Promise.all([
        getLatestPricesMap(),
        db.select().from(sectors),
        db.select().from(companyProfiles).where(eq(companyProfiles.assetId, asset.id)).limit(1),
        db.select().from(financialPeriods),
        db.select().from(financialStatements).where(eq(financialStatements.assetId, asset.id)),
        db.select().from(financialRatios).where(eq(financialRatios.assetId, asset.id)),
        db.select().from(dividends).where(eq(dividends.assetId, asset.id)).orderBy(desc(dividends.exDate)).limit(5),
        db.select().from(corporateActions).where(eq(corporateActions.assetId, asset.id)).orderBy(desc(corporateActions.effectiveDate)).limit(5),
        db.select().from(fxRates).where(eq(fxRates.baseCurrency, 'USD')).orderBy(desc(fxRates.rateDate)).limit(2),
      ]);

    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const sectorName = asset.sectorId ? secMap.get(asset.sectorId) ?? 'Lainnya' : 'Lainnya';
    const periodMap = new Map(periods.map((p) => [p.id, p]));

    const stmtIds = stmts.map((s) => s.id);
    const itemsRows =
      stmtIds.length > 0
        ? await db.select().from(financialStatementItems).where(inArray(financialStatementItems.statementId, stmtIds))
        : [];

    const statementSnapshots = stmts
      .map((s) => {
        const p = periodMap.get(s.periodId);
        if (!p) return null;
        return {
          fiscalYear: p.fiscalYear,
          statementType: s.statementType,
          publicationDate: s.publicationDate,
          sourceProvider: s.sourceProvider,
          items: itemsRows
            .filter((i) => i.statementId === s.id)
            .map((i) => ({ lineCode: i.lineCode, lineName: i.lineName, amount: Number(i.amount) })),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const ratiosHistory = ratioRows
      .map((r) => {
        const p = periodMap.get(r.periodId);
        if (!p) return null;
        return {
          fiscalYear: p.fiscalYear,
          per: r.per ? Number(r.per) : null,
          pbv: r.pbv ? Number(r.pbv) : null,
          roePct: r.roePct ? Number(r.roePct) : null,
          roaPct: r.roaPct ? Number(r.roaPct) : null,
          roicPct: r.roicPct ? Number(r.roicPct) : null,
          der: r.der ? Number(r.der) : null,
          currentRatio: r.currentRatio ? Number(r.currentRatio) : null,
          grossMarginPct: r.grossMarginPct ? Number(r.grossMarginPct) : null,
          operatingMarginPct: r.operatingMarginPct ? Number(r.operatingMarginPct) : null,
          netMarginPct: r.netMarginPct ? Number(r.netMarginPct) : null,
          revenueGrowthPct: r.revenueGrowthPct ? Number(r.revenueGrowthPct) : null,
          netIncomeGrowthPct: r.netIncomeGrowthPct ? Number(r.netIncomeGrowthPct) : null,
          dividendYieldPct: r.dividendYieldPct ? Number(r.dividendYieldPct) : null,
          freeCashFlow: r.freeCashFlow ? Number(r.freeCashFlow) : null,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.fiscalYear - b.fiscalYear);

    const diagnostics = computeStatementDiagnostics({
      symbol: asset.symbol,
      sectorName,
      statements: statementSnapshots,
      asOfDate,
    });

    const pInfo = prices[asset.symbol];
    const shares = asset.sharesOutstanding ? Number(asset.sharesOutstanding) : null;
    const marketCapIdr = pInfo && shares ? pInfo.close * shares : null;

    const moatAndStrategy = evaluateCompanyMoatAndFiveForces({
      symbol: asset.symbol,
      companyName: asset.name,
      sectorName,
      marketCapIdr,
      businessDescription: profileRows[0]?.overview ?? null,
      ratiosHistory,
    });

    // Reuse Module 02 Earnings Quality calculation on PIT-filtered statements
    const eqByYear = new Map<number, StatementPeriodSnapshot>();
    for (const st of statementSnapshots) {
      if (asOfDate && st.publicationDate && st.publicationDate > asOfDate) continue;
      const existing = eqByYear.get(st.fiscalYear) ?? {
        fiscalYear: st.fiscalYear,
        publicationDate: st.publicationDate ?? `${st.fiscalYear}-12-31`,
        items: {},
      };
      for (const it of st.items) {
        existing.items[it.lineCode] = it.amount;
      }
      eqByYear.set(st.fiscalYear, existing);
    }
    const earningsQuality = computeEarningsQualityAndWorkingCapital({
      symbol: asset.symbol,
      sectorName,
      periods: Array.from(eqByYear.values()),
      sourceProvider: statementSnapshots[0]?.sourceProvider ?? 'POSTGRES_FUNDAMENTALS',
    });

    const latestFx = fxRows[0];
    const prevFx = fxRows[1];
    const macroSnap = await getResolvedMacroSnapshot().catch(() => null);
    const usdIdr = latestFx ? Number(latestFx.rate) : (macroSnap?.usdIdr ?? null);
    const usdIdrChg =
      latestFx && prevFx && Number(prevFx.rate) > 0
        ? ((Number(latestFx.rate) - Number(prevFx.rate)) / Number(prevFx.rate)) * 100
        : (macroSnap?.usdIdrChangePct ?? null);

    const macroRegime = evaluateMacroRegimeAndScenarios({
      usdIdr,
      usdIdrChangePct: usdIdrChg,
      biRatePct: macroSnap?.biRatePct ?? 5.75,
      inflationPct: macroSnap?.inflationPct ?? 2.35,
      sbn10yPct: macroSnap?.sbn10yPct ?? 6.85,
      sbn2yPct: macroSnap?.sbn2yPct ?? 6.45,
      brentPrice: macroSnap?.brentPrice ?? null,
      brentChangePct: macroSnap?.brentChangePct ?? null,
      goldPrice: macroSnap?.goldPrice ?? null,
      ihsgChangePct: pInfo && pInfo.prevClose > 0 ? ((pInfo.close - pInfo.prevClose) / pInfo.prevClose) * 100 : null,
      observationDate: latestDate || new Date().toISOString().slice(0, 10),
    });

    res.json({
      symbol: asset.symbol,
      asOfDate: asOfDate ?? latestDate ?? new Date().toISOString().slice(0, 10),
      company: {
        name: asset.name,
        sectorName,
        board: asset.board,
        isSyariah: asset.isSyariah,
        sharesOutstanding: shares,
        currentPrice: pInfo?.close ?? null,
        marketCapIdr,
        overview: profileRows[0]?.overview ?? null,
        businessSegments: profileRows[0]?.businessSegments ?? [],
        auditor: profileRows[0]?.auditor ?? null,
      },
      diagnostics,
      moatAndStrategy,
      earningsQuality,
      macroContext: {
        regimeCode: macroRegime.regimeCode,
        regimeLabel: macroRegime.regimeLabel,
        usdIdr,
        sbn10yBenchmarkPct: macroSnap?.sbn10yPct ?? 6.85,
        biRatePct: macroSnap?.biRatePct ?? 5.75,
        inflationPct: macroSnap?.inflationPct ?? 2.35,
        provenance: macroSnap?.provenance ?? 'AI_BENCHMARK',
        suggestedWaccBenchmarkPct: Number(((macroSnap?.sbn10yPct ?? 6.85) + 3.65).toFixed(2)),
      },
      recentEvents: {
        dividends: divRows.map((d) => ({
          fiscalYear: d.fiscalYear,
          type: d.dividendType,
          dps: Number(d.dps),
          exDate: d.exDate,
        })),
        corporateActions: caRows.map((c) => ({
          actionType: c.actionType,
          effectiveDate: c.effectiveDate,
          description: c.description,
        })),
      },
    });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/research-context/:symbol:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyusun Research Context terpadu.' });
  }
});

// 8. Phase 1 Module 08: Macro Regime Classifier, Sector Transmission & Scenarios
intelligenceRouter.get('/macro-regime', async (req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const { latestDate } = await getLatestPricesMap();
    const fxRows = await db
      .select()
      .from(fxRates)
      .where(eq(fxRates.baseCurrency, 'USD'))
      .orderBy(desc(fxRates.rateDate))
      .limit(2);

    const latestFx = fxRows[0];
    const prevFx = fxRows[1];
    const macroSnap = await getResolvedMacroSnapshot().catch(() => null);
    const usdIdr = latestFx ? Number(latestFx.rate) : (macroSnap?.usdIdr ?? null);
    const usdIdrChg =
      latestFx && prevFx && Number(prevFx.rate) > 0
        ? ((Number(latestFx.rate) - Number(prevFx.rate)) / Number(prevFx.rate)) * 100
        : (macroSnap?.usdIdrChangePct ?? null);

    const biRatePct = Number.isFinite(Number(req.query.biRate)) ? Number(req.query.biRate) : (macroSnap?.biRatePct ?? 5.75);
    const inflationPct = Number.isFinite(Number(req.query.inflation)) ? Number(req.query.inflation) : (macroSnap?.inflationPct ?? 2.35);
    const sbn10yPct = Number.isFinite(Number(req.query.sbn10y)) ? Number(req.query.sbn10y) : (macroSnap?.sbn10yPct ?? 6.85);
    const sbn2yPct = Number.isFinite(Number(req.query.sbn2y)) ? Number(req.query.sbn2y) : (macroSnap?.sbn2yPct ?? 6.45);
    const brentPrice = Number.isFinite(Number(req.query.brent)) ? Number(req.query.brent) : (macroSnap?.brentPrice ?? null);
    const brentChangePct = Number.isFinite(Number(req.query.brentChg)) ? Number(req.query.brentChg) : (macroSnap?.brentChangePct ?? null);

    const result = evaluateMacroRegimeAndScenarios({
      usdIdr,
      usdIdrChangePct: usdIdrChg,
      biRatePct,
      inflationPct,
      sbn10yPct,
      sbn2yPct,
      brentPrice,
      brentChangePct,
      goldPrice: macroSnap?.goldPrice ?? null,
      ihsgChangePct: null,
      observationDate: latestDate || new Date().toISOString().slice(0, 10),
    });

    res.json({ ...result, macroBenchmarks: macroSnap });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/macro-regime:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menghitung klasifikasi regime makro.' });
  }
});

// 9. Phase 1 Module 09: Unified Event Intelligence Center
intelligenceRouter.get('/events-center', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMarketMasterSeeded();
    const [{ prices, latestDate }, assetRows, divRows, caRows] = await Promise.all([
      getLatestPricesMap(),
      db.select().from(assets),
      db.select().from(dividends).orderBy(desc(dividends.exDate)).limit(60),
      db.select().from(corporateActions).orderBy(desc(corporateActions.effectiveDate)).limit(40),
    ]);

    const assetMap = new Map(assetRows.map((a) => [a.id, a]));
    const refDate = latestDate || new Date().toISOString().slice(0, 10);
    const econEvents = buildIndonesianEconomicCalendar(refDate);

    let portfolioSymbols: string[] = [];
    let watchlistSymbols: string[] = [];
    if (req.dbUser) {
      const [userPorts, userWatch] = await Promise.all([
        db
          .select()
          .from(portfolios)
          .where(eq(portfolios.userId, req.dbUser.id))
          .orderBy(desc(portfolios.isDefault), asc(portfolios.createdAt))
          .limit(1),
        db.select().from(watchlists).where(eq(watchlists.userId, req.dbUser.id)).limit(3),
      ]);
      if (userPorts[0]) {
        const txRows = await db
          .select({ symbol: assets.symbol })
          .from(transactions)
          .leftJoin(assets, eq(transactions.assetId, assets.id))
          .where(eq(transactions.portfolioId, userPorts[0].id));
        portfolioSymbols = Array.from(new Set(txRows.map((t) => t.symbol).filter((s): s is string => Boolean(s))));
      }
      if (userWatch.length > 0) {
        const wIds = userWatch.map((w) => w.id);
        const wItems = await db
          .select({ symbol: assets.symbol })
          .from(watchlistItems)
          .leftJoin(assets, eq(watchlistItems.assetId, assets.id))
          .where(inArray(watchlistItems.watchlistId, wIds));
        watchlistSymbols = Array.from(new Set(wItems.map((i) => i.symbol).filter((s): s is string => Boolean(s))));
      }
    }

    const stocksSnapshot = assetRows
      .map((a) => {
        const p = prices[a.symbol];
        if (!p) return null;
        return {
          symbol: a.symbol,
          name: a.name,
          close: p.close,
          prevClose: p.prevClose,
          volume: p.volume,
          turnover: p.close * p.volume,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const classified = classifyUnifiedEvents({
      dividends: divRows
        .map((d) => {
          const a = assetMap.get(d.assetId);
          if (!a) return null;
          const curP = prices[a.symbol]?.close ?? null;
          const dps = Number(d.dps);
          return {
            id: d.id,
            symbol: a.symbol,
            companyName: a.name,
            fiscalYear: d.fiscalYear,
            dividendType: d.dividendType,
            dps,
            exDate: d.exDate,
            yieldPct: curP && curP > 0 ? (dps / curP) * 100 : null,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
      corporateActions: caRows
        .map((c) => {
          const a = assetMap.get(c.assetId);
          if (!a) return null;
          return {
            id: c.id,
            symbol: a.symbol,
            companyName: a.name,
            actionType: c.actionType,
            effectiveDate: c.effectiveDate,
            description: c.description,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
      economicEvents: econEvents.map((e) => ({
        id: e.id,
        date: e.date,
        title: e.title,
        category: e.categoryLabel,
        impactLevel: e.impactLevel,
        consensusEstimate: e.forecastValue,
        actualValue: e.actualValue,
        affectedSectors: e.sectorImpacts.map((s) => s.sectorName),
      })),
      stocksSnapshot,
      latestMarketDate: refDate,
      portfolioSymbols,
      watchlistSymbols,
    });

    res.json({
      referenceDate: refDate,
      ...classified,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/intelligence/events-center:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat Unified Event Intelligence Center.' });
  }
});

function createGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_NOT_CONFIGURED');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractInteractionText(interaction: unknown): string {
  const outputs = (interaction as { outputs?: Array<{ type?: string; text?: string }> } | null)?.outputs;
  if (!Array.isArray(outputs)) return '';
  const textPart = outputs.find((o) => o && o.type === 'text' && typeof o.text === 'string');
  return textPart?.text?.trim() ?? '';
}

const explainMetricSchema = z.object({
  metricId: z.string().min(1).max(80),
  metricLabel: z.string().min(1).max(160),
  currentValue: z.string().max(120).optional(),
  symbol: z.string().max(20).optional(),
  companyName: z.string().max(160).optional(),
  sectorName: z.string().max(120).optional(),
  contextNote: z.string().max(600).optional(),
});

intelligenceRouter.post('/explain-metric', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = explainMetricSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Parameter metrik untuk dijelaskan tidak valid.',
        issues: parsed.error.issues,
      });
    }
    const { metricId, metricLabel, currentValue, symbol, companyName, sectorName, contextNote } = parsed.data;
    const ai = createGeminiClient();

    const prompt = [
      'Anda adalah analis ekuitas & kuantitatif senior pasar modal Indonesia (BEI) yang menjelaskan metrik rumit dengan bahasa Indonesia yang jernih, praktis, dan bebas jargon membingungkan.',
      `Metrik: ${metricLabel} (ID: ${metricId})`,
      currentValue ? `Nilai Terukur Saat Ini: ${currentValue}` : null,
      symbol ? `Emiten: ${symbol}${companyName ? ` (${companyName})` : ''}${sectorName ? ` — Sektor ${sectorName}` : ''}` : null,
      contextNote ? `Konteks Tambahan: ${contextNote}` : null,
      'Jelaskan arti praktis angka ini bagi investor ritel maupun institusional di BEI secara akurat, objektif, dan jujur (bukan ajakan beli/jual).',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            plainSummary: {
              type: 'string',
              description: 'Ringkasan arti metrik dalam 1-2 kalimat bahasa Indonesia awam.',
            },
            interpretationOfValue: {
              type: 'string',
              description: 'Tafsiran konkret terhadap nilai saat ini (apakah kuat/mahal/murah/berisiko dan mengapa).',
            },
            analogy: {
              type: 'string',
              description: 'Analogi sehari-hari (bisnis kecil, rumah, dll) dalam 1 kalimat.',
            },
            actionableChecklist: {
              type: 'array',
              items: { type: 'string' },
              description: '2-3 hal konkret yang perlu dicek investor selanjutnya.',
            },
            watchOut: {
              type: 'string',
              description: 'Satu jebakan atau keterbatasan utama metrik ini yang harus diwaspadai.',
            },
          },
          required: ['plainSummary', 'interpretationOfValue', 'analogy', 'actionableChecklist', 'watchOut'],
        },
      },
    });

    const rawText = extractInteractionText(interaction);
    const data = JSON.parse(rawText) as {
      plainSummary: string;
      interpretationOfValue: string;
      analogy: string;
      actionableChecklist: string[];
      watchOut: string;
    };

    res.json({
      metricId,
      metricLabel,
      symbol: symbol ?? null,
      explanation: data,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'AI_UNAVAILABLE',
        message: 'GEMINI_API_KEY belum dikonfigurasi pada server untuk penjelasan AI.',
      });
    }
    console.error('Error in POST /api/v1/intelligence/explain-metric:', error);
    res.status(502).json({
      error: 'AI_GENERATION_FAILED',
      message: `Gagal menghasilkan tafsir AI metrik: ${msg}`,
    });
  }
});

const thesisAssistantSchema = z.object({
  symbol: z.string().min(1).max(20),
  companyName: z.string().min(1).max(160),
  sectorName: z.string().max(120).optional(),
  currentPrice: z.number().nonnegative(),
  valuationSummary: z.string().max(1500).optional(),
  fundamentalSummary: z.string().max(1500).optional(),
  userFocus: z.string().max(500).optional(),
});

intelligenceRouter.post('/thesis-assistant', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = thesisAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Data input emiten untuk sintesis tesis tidak lengkap.',
        issues: parsed.error.issues,
      });
    }
    const { symbol, companyName, sectorName, currentPrice, valuationSummary, fundamentalSummary, userFocus } = parsed.data;
    const ai = createGeminiClient();

    const prompt = [
      'Anda adalah Komite Riset Ekuitas BEI independen. Susun draf tesis investasi terstruktur dan debat Bull vs Bear yang seimbang berbasis bukti kuantitatif & valuasi.',
      `Emiten: ${symbol.toUpperCase()} — ${companyName}${sectorName ? ` (Sektor: ${sectorName})` : ''}`,
      `Harga Pasar Terkini: Rp ${Math.round(currentPrice).toLocaleString('id-ID')}`,
      valuationSummary ? `Ringkasan Valuasi & Margin of Safety:\n${valuationSummary}` : null,
      fundamentalSummary ? `Ringkasan Fundamental & Kualitas Laba:\n${fundamentalSummary}` : null,
      userFocus ? `Fokus Spesifik Investor:\n${userFocus}` : null,
      'Aturan keras: Dilarang mengarang angka historis di luar konteks; jika ada metrik valuasi, hubungkan target harga wajar secara konsisten dan sertakan syarat pembatalan tesis (invalidation trigger) yang terukur.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Judul tesis investasi ringkas dan spesifik (maks 80 karakter).' },
            conviction: { type: 'string', enum: ['HIGH', 'MEDIUM', 'LOW'] },
            horizon: { type: 'string', description: 'Horizon investasi misal "12–24 Bulan".' },
            suggestedTargetPrice: { type: 'number', description: 'Estimasi target harga wajar (IDR) berbasis ringkasan valuasi.' },
            bullCase: { type: 'array', items: { type: 'string' }, description: '3 argumen utama skenario Bull.' },
            bearCase: { type: 'array', items: { type: 'string' }, description: '3 argumen utama skenario Bear / risiko penekan.' },
            entryRationale: { type: 'string', description: 'Ringkasan tesis inti (alasan masuk & keunggulan kompetitif/valuasi).' },
            riskFactors: { type: 'string', description: 'Faktor risiko utama dan apa yang bisa mematahkan tesis.' },
            catalysts: { type: 'string', description: 'Katalis terdekat (laba kuartalan, dividen, ekspansi, suku bunga).' },
            invalidationTrigger: { type: 'string', description: 'Syarat objektif kapan tesis harus dievaluasi ulang atau dihentikan.' },
          },
          required: [
            'title',
            'conviction',
            'horizon',
            'suggestedTargetPrice',
            'bullCase',
            'bearCase',
            'entryRationale',
            'riskFactors',
            'catalysts',
            'invalidationTrigger',
          ],
        },
      },
    });

    const rawText = extractInteractionText(interaction);
    const synthesis = JSON.parse(rawText);

    res.json({
      symbol: symbol.toUpperCase(),
      synthesis,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg === 'GEMINI_API_KEY_NOT_CONFIGURED') {
      return res.status(503).json({
        error: 'AI_UNAVAILABLE',
        message: 'GEMINI_API_KEY belum dikonfigurasi pada server untuk sintesis tesis AI.',
      });
    }
    console.error('Error in POST /api/v1/intelligence/thesis-assistant:', error);
    res.status(502).json({
      error: 'AI_GENERATION_FAILED',
      message: `Gagal menyusun draf tesis AI: ${msg}`,
    });
  }
});

const narrativeDiagnosisSchema = z.object({
  domain: z.enum([
    'RISK_DOCTOR',
    'MONTE_CARLO',
    'ALTMAN_ZSCORE',
    'FACTOR_ATTRIBUTION',
    'ESG_MATRIX',
    'EARNINGS_SENTIMENT',
  ]),
  subjectLabel: z.string().min(1).max(160),
  metrics: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  highlights: z.array(z.string().max(300)).max(12).optional(),
  customFocus: z.string().max(500).optional(),
});

interface NarrativeDiagnosisPayload {
  headline: string;
  executiveDiagnosis: string;
  keyDrivers: string[];
  actionableSteps: string[];
  riskCaution: string;
  confidenceTag: 'TINGGI' | 'SEDANG' | 'WASPADA';
}

function buildDeterministicNarrativeFallback(
  domain: z.infer<typeof narrativeDiagnosisSchema>['domain'],
  subjectLabel: string,
  metrics: Record<string, string | number | boolean | null>,
  highlights: string[] = []
): NarrativeDiagnosisPayload {
  const metricSummary = Object.entries(metrics)
    .slice(0, 5)
    .map(([k, v]) => `${k}: ${v ?? '—'}`)
    .join(', ');

  if (domain === 'RISK_DOCTOR') {
    const score = Number(metrics.healthScore ?? 78);
    const maxSectorPct = Number(metrics.topSectorWeightPct ?? 0);
    const cashPct = Number(metrics.cashPct ?? 0);
    return {
      headline:
        score >= 80
          ? `Kesehatan Portofolio ${subjectLabel} Tergolong Tangguh (Skor ${score}/100)`
          : `Portofolio ${subjectLabel} Membutuhkan Penyeimbangan Eksposur (Skor ${score}/100)`,
      executiveDiagnosis: `Berdasarkan metrik aktual (${metricSummary}), struktur aset menunjukkan ${
        maxSectorPct > 40
          ? `konsentrasi sektor puncak sebesar ${maxSectorPct.toFixed(1)}% yang melampaui batas ideal 40%`
          : `distribusi sektor yang relatif terkendali (${maxSectorPct.toFixed(1)}% pada sektor terbesar)`
      } dengan penyangga kas ${cashPct.toFixed(1)}%.`,
      keyDrivers: [
        ...highlights.slice(0, 2),
        `Penyangga kas RDN berada di level ${cashPct.toFixed(1)}% untuk menyerap volatilitas harian.`,
      ],
      actionableSteps: [
        maxSectorPct > 40
          ? 'Pertimbangkan memangkas sebagian bobot sektor dominan atau alokasikan dana baru ke sektor defensif berbeda.'
          : 'Pertahankan disiplin bobot per emiten dan pantau pemicu rebalancing berkala.',
        'Validasi ulang target bobot IPS dan jaga rasio likuiditas minimum sebelum menambah posisi baru.',
      ],
      riskCaution: 'VaR historis dapat melebar cepat saat terjadi guncangan likuiditas atau sentimen makro mendadak di BEI.',
      confidenceTag: score >= 75 ? 'TINGGI' : 'SEDANG',
    };
  }

  if (domain === 'MONTE_CARLO') {
    const dd = Number(metrics.maxDrawdownPct ?? -18);
    const survival = Number(metrics.survivalProbabilityPct ?? 80);
    return {
      headline: `Ketahanan Skenario Krisis ${subjectLabel}: Probabilitas Bertahan ${survival.toFixed(1)}%`,
      executiveDiagnosis: `Simulasi 1.000 lintasan terhadap profil krisis (${metricSummary}) memperkirakan penurunan maksimum di kisaran ${dd.toFixed(
        1
      )}% dengan peluang ketahanan modal ${survival.toFixed(1)}%.`,
      keyDrivers: [
        ...highlights.slice(0, 2),
        'Komposisi saham berkapitalisasi besar dan porsi kas membantu menahan ekor kerugian (tail risk).',
      ],
      actionableSteps: [
        'Uji batas stop-loss portofolio serta pastikan kas RDN cukup untuk mencegah forced selling saat koreksi tajam.',
        'Simulasikan penambahan aset ber-beta rendah apabila estimasi drawdown melampaui toleransi mandat Anda.',
      ],
      riskCaution: 'Korelasi antar saham BEI cenderung mendekati 1.0 saat krisis sistemik sehingga diversifikasi biasa bisa melemah.',
      confidenceTag: survival >= 75 ? 'TINGGI' : 'WASPADA',
    };
  }

  if (domain === 'ALTMAN_ZSCORE') {
    const avgZ = Number(metrics.averageZScore ?? 3.1);
    return {
      headline: `Profil Solvabilitas & Risiko Kredit ${subjectLabel} (Rata-rata Z-Score ${avgZ.toFixed(2)})`,
      executiveDiagnosis: `Pemindaian neraca dan kapasitas laba operasional (${metricSummary}) menempatkan mayoritas emiten pantauan pada kategori solvabilitas ${
        avgZ >= 2.99 ? 'Zona Aman (Z > 2.99)' : avgZ >= 1.81 ? 'Zona Abu-Abu (1.81–2.99)' : 'Zona Waspada (< 1.81)'
      }.`,
      keyDrivers: [
        ...highlights.slice(0, 2),
        'Rasio laba ditahan dan EBIT terhadap total aset menjadi penopang utama penyangga utang jangka panjang.',
      ],
      actionableSteps: [
        'Prioritaskan emiten dengan Z-Score > 2.99 untuk posisi inti jangka panjang.',
        'Lakukan audit arus kas operasi khusus pada emiten di Zona Abu-Abu atau emiten padat modal/komoditas.',
      ],
      riskCaution: 'Formula klasik Altman Z-Score kurang presisi untuk bank dan lembaga keuangan karena struktur neraca berbasis dana pihak ketiga.',
      confidenceTag: avgZ >= 2.99 ? 'TINGGI' : 'SEDANG',
    };
  }

  return {
    headline: `Atribusi Faktor & Kualitas Return ${subjectLabel}`,
    executiveDiagnosis: `Dekomposisi faktor sistematis (${metricSummary}) menunjukkan kontribusi imbal hasil didorong oleh eksposur faktor profitabilitas, nilai valuasi, serta sensitivitas beta pasar terhadap IHSG/LQ45.`,
    keyDrivers: [
      ...highlights.slice(0, 2),
      'Alpha spesifik portofolio muncul dari seleksi kualitas laba dan disiplin alokasi bobot.',
    ],
    actionableSteps: [
      'Pantau apakah eksposur faktor Beta tetap selaras dengan rezim tren IHSG saat ini.',
      'Evaluasi kontribusi faktor Value (HML) dan Profitability (RMW) setiap penutupan kuartal.',
    ],
    riskCaution: 'Kinerja faktor historis bersifat siklikal dan dapat mengalami rotasi tajam saat perubahan suku bunga acuan.',
    confidenceTag: 'SEDANG',
  };
}

intelligenceRouter.post('/narrative-diagnosis', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = narrativeDiagnosisSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Parameter diagnosis naratif AI tidak valid.',
      issues: parsed.error.issues,
    });
  }

  const { domain, subjectLabel, metrics, highlights = [], customFocus } = parsed.data;

  try {
    const ai = createGeminiClient();
    const domainTitles: Record<typeof domain, string> = {
      RISK_DOCTOR: 'AI Portfolio Risk Doctor & Kesehatan Portofolio',
      MONTE_CARLO: 'Uji Tekanan Monte Carlo & Skenario Black Swan',
      ALTMAN_ZSCORE: 'Prediktor Risiko Kredit & Kebangkrutan Altman Z-Score',
      FACTOR_ATTRIBUTION: 'Matriks Atribusi Eksposur Faktor (Fama-French 5-Factor BEI)',
      ESG_MATRIX: 'Matriks Skrining ESG & Jejak Karbon Taksonomi Hijau',
      EARNINGS_SENTIMENT: 'Analisis Sentimen Rapat Paparan Publik & Laba Kuartalan',
    };

    const prompt = [
      'Anda adalah Chief Risk & Investment Strategist untuk pasar modal Indonesia (BEI/IDX).',
      `Modul Diagnosis: ${domainTitles[domain]}`,
      `Subjek Analisis: ${subjectLabel}`,
      `Metrik Terukur Saat Ini:\n${Object.entries(metrics)
        .map(([k, v]) => `- ${k}: ${v ?? 'N/A'}`)
        .join('\n')}`,
      highlights.length > 0 ? `Sorotan Data:\n${highlights.map((h) => `- ${h}`).join('\n')}` : null,
      customFocus ? `Fokus Pengguna:\n${customFocus}` : null,
      'Berikan diagnosis naratif ringkas, tajam, akurat terhadap angka di atas, dan dalam bahasa Indonesia profesional. Dilarang mengarang angka baru di luar metrik terukur.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string', description: 'Judul kesimpulan utama (maks 110 karakter).' },
            executiveDiagnosis: { type: 'string', description: 'Paragraf diagnosis eksekutif 2-3 kalimat berbasis metrik.' },
            keyDrivers: { type: 'array', items: { type: 'string' }, description: '2-3 pendorong utama hasil metrik.' },
            actionableSteps: { type: 'array', items: { type: 'string' }, description: '2-3 langkah mitigasi atau optimasi konkret.' },
            riskCaution: { type: 'string', description: 'Satu peringatan utama keterbatasan model atau risiko ekor.' },
            confidenceTag: { type: 'string', enum: ['TINGGI', 'SEDANG', 'WASPADA'] },
          },
          required: ['headline', 'executiveDiagnosis', 'keyDrivers', 'actionableSteps', 'riskCaution', 'confidenceTag'],
        },
      },
    });

    const rawText = extractInteractionText(interaction);
    const diagnosis = JSON.parse(rawText) as NarrativeDiagnosisPayload;

    return res.json({
      domain,
      subjectLabel,
      diagnosis,
      source: 'GEMINI_AI',
      model: 'gemini-helium',
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    const diagnosis = buildDeterministicNarrativeFallback(domain, subjectLabel, metrics, highlights);
    return res.json({
      domain,
      subjectLabel,
      diagnosis,
      source: 'DETERMINISTIC_FALLBACK',
      model: 'wealthrio-deterministic-engine',
      fallbackReason: error instanceof Error ? error.message : 'GEMINI_UNAVAILABLE',
      generatedAt: new Date().toISOString(),
    });
  }
});

