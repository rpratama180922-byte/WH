import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  analyzeStockSignalService,
  batchDecidePaperProposalsService,
  createPaperProposalService,
  decidePaperProposalService,
  getAlgoOverviewService,
  registerStrategyVersionService,
  reconcilePaperAccountService,
  resetPaperAccountService,
  runIntegratedIntelligenceReviewService,
  runAlgoAiResearchService,
  runBacktestService,
  runPaperSignalCycleService,
  runScreeningService,
  simulatePaperBracketsService,
  toggleKillSwitchService,
  updateModuleConfigService,
  updateRiskMandateService,
} from '../services/algoTradingService.ts';

export const algoTradingRouter = Router();

function getActorName(req: AuthRequest): string {
  return req.dbUser?.displayName || req.dbUser?.email || 'Investor Utama';
}

const screeningSchema = z.object({
  minAvgDailyValueIdr: z.coerce.number().min(0).max(1e15).optional(),
  minAvgVolumeShares: z.coerce.number().min(0).max(1e12).optional(),
  maxAnnualizedVolatilityPct: z.coerce.number().min(5).max(300).optional(),
  minPriceIdr: z.coerce.number().min(1).max(1_000_000).optional(),
  minBarsRequired: z.coerce.number().int().min(30).max(500).optional(),
  timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D']).optional(),
  horizon: z.enum(['intraday', 'swing', 'position']).optional(),
  sectorFilter: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(10).max(120).optional(),
});

const signalSchema = z.object({
  ticker: z.string().trim().min(1).max(20),
  strategyId: z.string().trim().max(64).optional(),
});

const intelligenceReviewSchema = z.object({
  ticker: z.string().trim().min(1).max(20),
  strategyId: z.string().trim().max(64).optional(),
});

const backtestSchema = z.object({
  ticker: z.string().trim().min(1).max(20),
  strategyId: z.string().trim().min(1).max(64),
  simulationMode: z.enum(['EVENT_DRIVEN', 'VECTORIZED']).optional(),
  inSampleRatio: z.coerce.number().min(0.5).max(0.8).optional(),
  embargoDays: z.coerce.number().int().min(0).max(20).optional(),
  paramOverrides: z.record(z.string(), z.coerce.number().finite()).optional(),
});

const registerStrategySchema = z.object({
  name: z.string().trim().min(3).max(120),
  family: z.enum(['TREND_FOLLOWING', 'MOMENTUM', 'MEAN_REVERSION', 'BREAKOUT', 'RELATIVE_STRENGTH_ROTATION']),
  version: z.string().trim().min(1).max(24),
  hypothesis: z.string().trim().min(10).max(1000),
  timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D']).default('1D'),
  horizon: z.enum(['intraday', 'swing', 'position']).default('swing'),
  parameters: z.record(z.string(), z.coerce.number().finite()).default({ atrStopMult: 2.0, atrTargetMult: 3.5 }),
  entryRules: z.array(z.string().trim().min(2).max(300)).min(1).max(8),
  exitRules: z.array(z.string().trim().min(2).max(300)).min(1).max(8),
  invalidationCriteria: z.array(z.string().trim().min(2).max(300)).min(1).max(6),
});

const mandateSchema = z.object({
  ownerConfirmed: z.boolean().optional(),
  capitalIdr: z.coerce.number().min(1_000_000).max(1e14).optional(),
  maxRiskPerTradePct: z.coerce.number().min(0.1).max(5).optional(),
  maxTotalExposurePct: z.coerce.number().min(5).max(100).optional(),
  maxSingleStockExposurePct: z.coerce.number().min(1).max(50).optional(),
  maxSectorExposurePct: z.coerce.number().min(5).max(80).optional(),
  maxDailyDrawdownPct: z.coerce.number().min(0.5).max(15).optional(),
  maxWeeklyDrawdownPct: z.coerce.number().min(1).max(25).optional(),
  maxTotalDrawdownPct: z.coerce.number().min(2).max(50).optional(),
  minDailyLiquidityIdr: z.coerce.number().min(100_000_000).max(1e13).optional(),
  maxSpreadBps: z.coerce.number().min(5).max(300).optional(),
  maxSlippageBps: z.coerce.number().min(5).max(200).optional(),
  maxOpenOrders: z.coerce.number().int().min(1).max(25).optional(),
  buyFeePct: z.coerce.number().min(0).max(2).optional(),
  sellFeeTaxPct: z.coerce.number().min(0).max(2).optional(),
});

const configSchema = z.object({
  tradingHorizon: z.enum(['intraday', 'swing', 'position']).optional(),
  timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D']).optional(),
  executionMode: z.enum(['RESEARCH_ONLY', 'PAPER_TRADING']).optional(),
  paperTradingEnabled: z.boolean().optional(),
});

const killSwitchSchema = z.object({
  active: z.boolean(),
  reason: z.string().trim().max(300).default('Penghentian manual oleh owner'),
});

const manualTicketSchema = z.object({
  orderType: z.enum(['MARKET', 'LIMIT']),
  lots: z.coerce.number().int().min(1).max(1_000_000),
  limitPrice: z.coerce.number().min(50).max(5_000_000).optional(),
  stopLoss: z.coerce.number().min(50).max(5_000_000).nullable().optional(),
  targetPrice: z.coerce.number().min(50).max(5_000_000).nullable().optional(),
  note: z.string().trim().max(300).optional(),
});

const createProposalSchema = z.object({
  ticker: z.string().trim().min(1).max(20),
  strategyId: z.string().trim().min(1).max(64),
  side: z.enum(['BUY', 'SELL']),
  idempotencyKey: z.string().trim().max(120).optional(),
  manualTicket: manualTicketSchema.optional(),
});

const paperCycleSchema = z.object({
  maxCandidates: z.coerce.number().int().min(1).max(30).default(15),
});

const decideProposalSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(400).optional(),
});

const batchDecideSchema = z.object({
  proposalIds: z.array(z.string().trim().min(1)).optional(),
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(400).optional(),
});

const simulateBracketsSchema = z.object({
  priceOverrides: z.record(z.string(), z.coerce.number().positive()).optional(),
});

const aiResearchSchema = z.object({
  mode: z.enum(['STOCK_SCREENING', 'BACKTESTING_AUDIT', 'SINGLE_STOCK_ANALYSIS', 'STRATEGY_EVALUATION']),
  ticker: z.string().trim().max(20).optional(),
  strategyId: z.string().trim().max(64).optional(),
  customQuestion: z.string().trim().max(600).optional(),
});

algoTradingRouter.get('/overview', optionalAuth, async (_req, res) => {
  try {
    const data = await getAlgoOverviewService();
    return res.json(data);
  } catch (err) {
    console.error('Error in GET /api/algo-trading/overview:', err);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat ringkasan Algorithmic Trading.' });
  }
});

algoTradingRouter.post('/screen', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = screeningSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter screening tidak valid.', details: parsed.error.flatten() });
  }
  try {
    const { limit, ...cfg } = parsed.data;
    const data = await runScreeningService(cfg, limit ?? 60, getActorName(req));
    return res.json(data);
  } catch (err) {
    console.error('Error in POST /api/algo-trading/screen:', err);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menjalankan stock screening.' });
  }
});

algoTradingRouter.post('/signal', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = signalSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Ticker atau strategi tidak valid.' });
  }
  try {
    const data = await analyzeStockSignalService({
      ticker: parsed.data.ticker,
      strategyId: parsed.data.strategyId,
      actor: getActorName(req),
    });
    if (!data.found) {
      return res.status(404).json({ error: 'NOT_FOUND', message: data.error });
    }
    return res.json(data);
  } catch (err) {
    console.error('Error in POST /api/algo-trading/signal:', err);
    return res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menghasilkan evaluasi sinyal saham.' });
  }
});

algoTradingRouter.post('/intelligence/review', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = intelligenceReviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Ticker atau strategi untuk integrated intelligence review tidak valid.',
      details: parsed.error.flatten(),
    });
  }
  try {
    const review = await runIntegratedIntelligenceReviewService({
      ticker: parsed.data.ticker,
      strategyId: parsed.data.strategyId,
      actor: getActorName(req),
    });
    if (!review) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: `Emiten ${parsed.data.ticker.toUpperCase()} tidak ditemukan pada semesta saham BEI terdaftar.`,
      });
    }
    return res.json(review);
  } catch (err) {
    console.error('Error in POST /api/algo-trading/intelligence/review:', err);
    return res.status(500).json({
      error: 'INTELLIGENCE_REVIEW_ERROR',
      message: err instanceof Error ? err.message : 'Gagal menjalankan integrated intelligence review.',
    });
  }
});

algoTradingRouter.post('/backtest', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = backtestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter backtest tidak valid.', details: parsed.error.flatten() });
  }
  try {
    const result = await runBacktestService({
      ...parsed.data,
      actor: getActorName(req),
    });
    return res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menjalankan backtest strategi.';
    return res.status(400).json({ error: 'BACKTEST_ERROR', message: msg });
  }
});

algoTradingRouter.post('/strategies', requireAuth, (req: AuthRequest, res) => {
  const parsed = registerStrategySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Definisi strategi tidak lengkap.', details: parsed.error.flatten() });
  }
  try {
    const created = registerStrategyVersionService({
      ...parsed.data,
      actor: getActorName(req),
    });
    return res.status(201).json(created);
  } catch (err) {
    return res.status(400).json({
      error: 'STRATEGY_ERROR',
      message: err instanceof Error ? err.message : 'Gagal mendaftarkan strategi.',
    });
  }
});

algoTradingRouter.put('/mandate', requireAuth, (req: AuthRequest, res) => {
  const parsed = mandateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Nilai mandat risiko di luar rentang aman.', details: parsed.error.flatten() });
  }
  const updated = updateRiskMandateService(parsed.data, getActorName(req));
  return res.json(updated);
});

algoTradingRouter.put('/config', requireAuth, (req: AuthRequest, res) => {
  const parsed = configSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Konfigurasi modul tidak valid.' });
  }
  const updated = updateModuleConfigService(parsed.data, getActorName(req));
  return res.json(updated);
});

algoTradingRouter.post('/kill-switch', requireAuth, (req: AuthRequest, res) => {
  const parsed = killSwitchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Payload kill switch tidak valid.' });
  }
  const result = toggleKillSwitchService({
    active: parsed.data.active,
    reason: parsed.data.reason,
    actor: getActorName(req),
  });
  return res.json(result);
});

algoTradingRouter.post('/paper/proposals', requireAuth, async (req: AuthRequest, res) => {
  const parsed = createProposalSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter proposal paper trading tidak valid.' });
  }
  try {
    const proposal = await createPaperProposalService({
      ...parsed.data,
      actor: getActorName(req),
    });
    return res.status(201).json(proposal);
  } catch (err) {
    return res.status(400).json({
      error: 'PROPOSAL_BLOCKED',
      message: err instanceof Error ? err.message : 'Gagal membuat trade proposal.',
    });
  }
});

algoTradingRouter.post('/paper/proposals/:proposalId/decide', requireAuth, async (req: AuthRequest, res) => {
  const parsed = decideProposalSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Keputusan persetujuan tidak valid.' });
  }
  try {
    const proposalId = String(req.params.proposalId || '').trim();
    const updated = await decidePaperProposalService({
      proposalId,
      decision: parsed.data.decision,
      note: parsed.data.note,
      actor: getActorName(req),
    });
    return res.json(updated);
  } catch (err) {
    return res.status(400).json({
      error: 'APPROVAL_ERROR',
      message: err instanceof Error ? err.message : 'Gagal memproses keputusan proposal.',
    });
  }
});

algoTradingRouter.post('/paper/proposals/batch-decide', requireAuth, async (req: AuthRequest, res) => {
  const parsed = batchDecideSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter persetujuan massal tidak valid.' });
  }
  try {
    const result = await batchDecidePaperProposalsService({
      proposalIds: parsed.data.proposalIds,
      decision: parsed.data.decision,
      note: parsed.data.note,
      actor: getActorName(req),
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      error: 'BATCH_APPROVAL_ERROR',
      message: err instanceof Error ? err.message : 'Gagal memproses keputusan proposal massal.',
    });
  }
});

algoTradingRouter.post('/paper/simulate-brackets', requireAuth, async (req: AuthRequest, res) => {
  const parsed = simulateBracketsSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Parameter simulasi bracket SL/TP tidak valid.' });
  }
  try {
    const result = await simulatePaperBracketsService({
      actor: getActorName(req),
      priceOverrides: parsed.data.priceOverrides,
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      error: 'BRACKET_SIMULATION_ERROR',
      message: err instanceof Error ? err.message : 'Gagal menjalankan pengecekan bracket SL/TP.',
    });
  }
});

algoTradingRouter.post('/paper/reset', requireAuth, (req: AuthRequest, res) => {
  const result = resetPaperAccountService(getActorName(req));
  return res.json(result);
});

algoTradingRouter.post('/paper/reconcile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const result = await reconcilePaperAccountService(getActorName(req));
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      error: 'PAPER_RECONCILIATION_ERROR',
      message: err instanceof Error ? err.message : 'Gagal merekonsiliasi akun Paper Trading.',
    });
  }
});

algoTradingRouter.post('/paper/cycle', requireAuth, async (req: AuthRequest, res) => {
  const parsed = paperCycleSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Batas kandidat siklus Paper Trading tidak valid.',
      details: parsed.error.flatten(),
    });
  }
  try {
    const cycle = await runPaperSignalCycleService({
      maxCandidates: parsed.data.maxCandidates,
      actor: getActorName(req),
    });
    return res.json(cycle);
  } catch (err) {
    return res.status(400).json({
      error: 'PAPER_CYCLE_ERROR',
      message: err instanceof Error ? err.message : 'Gagal menjalankan siklus sinyal Paper Trading.',
    });
  }
});

algoTradingRouter.post('/ai-research', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = aiResearchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Permintaan riset AI tidak valid.' });
  }
  try {
    const result = await runAlgoAiResearchService({
      ...parsed.data,
      actor: getActorName(req),
    });
    return res.json(result);
  } catch (err) {
    console.error('Error in POST /api/algo-trading/ai-research:', err);
    return res.status(502).json({
      error: 'AI_RESEARCH_ERROR',
      message:
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan analisis AI Algorithmic Trading. Periksa konfigurasi kunci API di Settings > Secrets.',
    });
  }
});
