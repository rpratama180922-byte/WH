import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { userSettings } from '../../db/schema.ts';
import { optionalAuth, type AuthRequest } from '../../middleware/auth.ts';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  UNIFIED_MODULES,
  SHARED_CORE_SERVICES,
  QUANT_ENGINE_ADAPTERS,
  CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  buildStockOpportunityCandidates,
  evaluateDataEligibilityGate,
  evaluatePortfolioSuitability,
  evaluateStrategyDeploymentGate,
  type OpportunityPerspective,
  type PortfolioHoldingSlice,
} from '../../lib/core/index.ts';
import { getCachedMarketStocks } from './market.ts';
import { loadUserPortfolioBundle } from './portfolio.ts';

export const unifiedCoreRouter = Router();

const perspectiveSchema = z.enum([
  'MARKET_OPPORTUNITY',
  'EQUITY_RESEARCH',
  'QUANT_STRATEGY',
  'SMART_MONEY',
  'PORTFOLIO_SUITABILITY',
  'DECISION_CONVICTION',
]);

async function loadPortfolioContextForUser(userId: string | undefined, portfolioId?: string) {
  if (!userId) return undefined;
  try {
    const [bundle, [settingsRow]] = await Promise.all([
      loadUserPortfolioBundle(userId),
      db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    ]);

    const targetPortfolio = portfolioId
      ? bundle.portfolios.find((p) => p.id === portfolioId) ?? bundle.portfolios[0]
      : bundle.portfolios[0];

    if (!targetPortfolio) return undefined;

    const holdings: PortfolioHoldingSlice[] = targetPortfolio.summary.holdings.map((h) => ({
      symbol: h.symbol,
      sectorName: h.sectorName || 'Lainnya',
      weightPct: h.weightPct ?? 0,
      marketValue: h.marketValue ?? 0,
    }));

    return {
      portfolioId: targetPortfolio.id,
      portfolioName: targetPortfolio.name,
      totalValue: targetPortfolio.summary.totalValue,
      holdings,
      settings: {
        riskMaxPositionPct: settingsRow ? Number(settingsRow.riskMaxSingleStockPct) : 25,
        riskMaxVolatilityPct: settingsRow ? Number(settingsRow.riskMaxVolatilityPct) : 25,
        riskMinCashPct: 5,
      },
    };
  } catch (err) {
    console.warn('Non-fatal loadPortfolioContextForUser error:', err);
    return undefined;
  }
}

unifiedCoreRouter.get('/architecture', async (_req, res) => {
  try {
    res.json({
      success: true,
      platformName: 'WealthRio Unified Investment Intelligence Architecture',
      moduleCount: UNIFIED_MODULES.length,
      sharedCoreServiceCount: SHARED_CORE_SERVICES.length,
      quantEngineCount: QUANT_ENGINE_ADAPTERS.length,
      modules: UNIFIED_MODULES,
      sharedCoreServices: SHARED_CORE_SERVICES,
      quantEngineAdapters: QUANT_ENGINE_ADAPTERS,
      canonicalExecutionAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/core/architecture:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat arsitektur inti WealthRio.' });
  }
});

unifiedCoreRouter.get('/opportunities', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rawPerspective = typeof req.query.perspective === 'string' ? req.query.perspective : 'MARKET_OPPORTUNITY';
    const parsedPerspective = perspectiveSchema.safeParse(rawPerspective);
    if (!parsedPerspective.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Parameter perspective tidak valid.',
      });
    }

    const perspective: OpportunityPerspective = parsedPerspective.data;
    const sectorFilter = typeof req.query.sector === 'string' ? req.query.sector : 'ALL';
    const limitRaw = Number(req.query.limit ?? 15);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(1, Math.round(limitRaw)), 100) : 15;
    const portfolioId = typeof req.query.portfolioId === 'string' ? req.query.portfolioId : undefined;

    const marketPayload = await getCachedMarketStocks();
    const stocks = (Array.isArray(marketPayload.stocks) ? marketPayload.stocks : []) as StockSummary[];

    const portfolioContext = await loadPortfolioContextForUser(req.dbUser?.id, portfolioId);
    const candidates = buildStockOpportunityCandidates({
      stocks,
      perspective,
      portfolioContext,
      sectorFilter,
      limit,
    });

    const gates = stocks.map((s) => evaluateDataEligibilityGate(s));
    const verifiedEligibleCount = gates.filter((g) => g.status === 'VERIFIED_ELIGIBLE').length;
    const partialCautionCount = gates.filter((g) => g.status === 'PARTIAL_CAUTION').length;
    const blockedCount = gates.filter((g) => g.status === 'BLOCKED_BY_GOVERNANCE').length;

    const avgChange =
      stocks.length > 0 ? stocks.reduce((sum, s) => sum + (Number.isFinite(s.changePct) ? s.changePct : 0), 0) / stocks.length : 0;
    const advancers = stocks.filter((s) => s.changePct > 0).length;
    const decliners = stocks.filter((s) => s.changePct < 0).length;
    const marketRegime =
      avgChange >= 0.45 ? 'RISK_ON_EXPANSION' : avgChange <= -0.45 ? 'DEFENSIVE_CONTRACTION' : 'SELECTIVE_ROTATION';

    res.json({
      success: true,
      perspective,
      latestDate: marketPayload.latestDate ?? null,
      freshness: marketPayload.freshness ?? null,
      marketCondition: {
        regime: marketRegime,
        universeCount: stocks.length,
        avgChangePct: Number(avgChange.toFixed(2)),
        advancers,
        decliners,
      },
      dataEligibilitySummary: {
        verifiedEligibleCount,
        partialCautionCount,
        blockedCount,
        governanceDirectiveNote:
          'Module 07 (Data Governance) menyediakan status kelayakan data dan tidak pernah menerbitkan sinyal BELI/JUAL.',
      },
      portfolioContextSummary: portfolioContext
        ? {
            portfolioId: portfolioContext.portfolioId,
            portfolioName: portfolioContext.portfolioName,
            totalValue: portfolioContext.totalValue,
            holdingsCount: portfolioContext.holdings.length,
          }
        : null,
      candidates,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/core/opportunities:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menghitung kandidat peluang saham BEI.' });
  }
});

const suitabilityBodySchema = z.object({
  symbol: z.string().trim().min(2).max(12),
  proposedAllocationIdr: z.number().positive().max(1_000_000_000_000).optional(),
  portfolioId: z.string().trim().optional(),
  portfolioTotalValue: z.number().positive().optional(),
});

unifiedCoreRouter.post('/portfolio-suitability', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = suitabilityBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Payload evaluasi suitability tidak valid.',
      });
    }

    const symbol = parsed.data.symbol.toUpperCase().replace(/\.JK$/i, '');
    const marketPayload = await getCachedMarketStocks();
    const stocks = (Array.isArray(marketPayload.stocks) ? marketPayload.stocks : []) as StockSummary[];
    const stock = stocks.find((s) => s.symbol === symbol);
    if (!stock) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: `Emiten ${symbol} tidak ditemukan di katalog pasar BEI.`,
      });
    }

    const portfolioContext = await loadPortfolioContextForUser(req.dbUser?.id, parsed.data.portfolioId);
    const totalValue = portfolioContext?.totalValue ?? parsed.data.portfolioTotalValue ?? 100_000_000;
    const holdings = portfolioContext?.holdings ?? [];

    const suitability = evaluatePortfolioSuitability({
      stock,
      portfolioTotalValue: totalValue,
      holdings,
      proposedAllocationIdr: parsed.data.proposedAllocationIdr,
      settings: portfolioContext?.settings,
    });

    const [standalone] = buildStockOpportunityCandidates({
      stocks: [stock],
      perspective: 'EQUITY_RESEARCH',
      portfolioContext: { totalValue, holdings, settings: portfolioContext?.settings },
      limit: 1,
    });

    res.json({
      success: true,
      symbol: stock.symbol,
      name: stock.name,
      sectorName: stock.sectorName,
      portfolioName: portfolioContext?.portfolioName ?? 'Simulasi Portofolio Standar (Rp100 Jt)',
      standaloneAttractiveness: {
        compositeScore: standalone?.compositeScore ?? 50,
        standaloneRating: standalone?.standaloneRating ?? 'NEUTRAL_MONITOR',
        eligibilityStatus: standalone?.eligibilityStatus ?? 'PARTIAL_CAUTION',
        provenanceTag: standalone?.provenanceTag ?? 'PROXY',
        factors: standalone?.factors ?? null,
      },
      portfolioFit: suitability,
    });
  } catch (error) {
    console.error('Error in POST /api/v1/core/portfolio-suitability:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal mengevaluasi kesesuaian portofolio.' });
  }
});

const validateGateSchema = z.object({
  adapterId: z.enum([
    'LEGACY_PYTHON_BACKTESTER',
    'QUANT_ENGINE_V2',
    'QLIB_BEI_LGBM',
    'PHYSICS_SURGE_ENGINE',
    'ECONOPHYSICS_ABM',
    'ALGO_TRADING_DESK',
  ]),
  strategyName: z.string().trim().min(2).max(120),
  universe: z.string().trim().min(2).max(80).default('IDX_LQ45'),
  totalReturnPct: z.number(),
  cagrPct: z.number(),
  sharpeRatio: z.number(),
  sortinoRatio: z.number(),
  maxDrawdownPct: z.number(),
  winRatePct: z.number().min(0).max(100),
  numTrades: z.number().int().min(0),
  outOfSampleSharpe: z.number().nullable().optional(),
  walkForwardEfficiencyPct: z.number().nullable().optional(),
  monteCarloRuinProbPct: z.number().min(0).max(100).nullable().optional(),
  assumptions: z
    .object({
      lotSize: z.number().int().positive().default(100),
      buyFeePct: z.number().min(0).max(0.05).default(0.0015),
      sellFeePct: z.number().min(0).max(0.05).default(0.0025),
      slippagePct: z.number().min(0).max(0.05).default(0.001),
      settlementCycle: z.literal('T+2').default('T+2'),
      corporateActionAdjusted: z.boolean().default(true),
      lookaheadGuardEnforced: z.boolean().default(true),
    })
    .default(CANONICAL_IDX_EXECUTION_ASSUMPTIONS),
});

unifiedCoreRouter.post('/quant/validate-gate', (req, res) => {
  try {
    const parsed = validateGateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message || 'Metrik validasi strategi kuantitatif tidak valid.',
      });
    }

    const result = evaluateStrategyDeploymentGate(parsed.data);
    res.json({
      success: true,
      adapter: QUANT_ENGINE_ADAPTERS.find((a) => a.id === parsed.data.adapterId) ?? null,
      strategyName: parsed.data.strategyName,
      universe: parsed.data.universe,
      gateResult: result,
    });
  } catch (error) {
    console.error('Error in POST /api/v1/core/quant/validate-gate:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menjalankan gerbang validasi strategi kuantitatif.' });
  }
});
