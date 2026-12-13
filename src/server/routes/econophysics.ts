import { Router } from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import {
  analyzeSingleStockEconophysicsService,
  analyzeUniverseNetworkRmtService,
  evaluateObiCalculatorService,
  getControlledRiskHandoffService,
  getEconophysicsOverviewService,
  registerExperimentService,
  runAbmSimulationService,
  runEconophysicsAiResearchService,
} from '../services/econophysicsService.ts';

export const econophysicsRouter = Router();

const singleStockSchema = z.object({
  ticker: z.string().min(1).max(16),
  returnType: z.enum(['LOG', 'SIMPLE']).optional(),
});

const networkRmtSchema = z.object({
  tickers: z.array(z.string().min(1).max(16)).min(3).max(28).optional(),
  universeSize: z.number().int().min(6).max(24).optional(),
  corrMethod: z.enum(['PEARSON', 'SPEARMAN', 'KENDALL']).optional(),
  edgeThreshold: z.number().min(0.1).max(0.9).optional(),
  rollingWindow: z.number().int().min(20).max(120).optional(),
  returnType: z.enum(['LOG', 'SIMPLE']).optional(),
});

const abmSchema = z.object({
  steps: z.number().int().min(60).max(600).optional(),
  seed: z.number().int().min(1).max(99999999).optional(),
  initialPrice: z.number().positive().max(1_000_000).optional(),
  fundamentalValue: z.number().positive().max(1_000_000).optional(),
  fundamentalistWeight: z.number().min(0).max(1).optional(),
  chartistWeight: z.number().min(0).max(1).optional(),
  noiseTraderWeight: z.number().min(0).max(1).optional(),
  liquidityProviderWeight: z.number().min(0).max(1).optional(),
  institutionalWeight: z.number().min(0).max(1).optional(),
  marketMakerWeight: z.number().min(0).max(1).optional(),
  transactionCostBps: z.number().min(0).max(200).optional(),
  liquidityDepth: z.number().min(0.25).max(5).optional(),
  informationShockStd: z.number().min(0.001).max(0.05).optional(),
  herdingIntensity: z.number().min(0).max(1).optional(),
});

const experimentSchema = z.object({
  hypothesis: z.string().min(8).max(400),
  tickerUniverse: z.array(z.string().min(1).max(16)).min(1).max(40),
  method: z.string().min(3).max(120),
  dateRange: z.string().min(3).max(80),
  parameterSet: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  resultMetrics: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  limitations: z.array(z.string().min(2).max(280)).min(1).max(12),
  randomSeed: z.number().int().nullable().optional(),
  datasetVersion: z.string().max(80).optional(),
  status: z.enum(['REGISTERED', 'COMPLETED', 'INCONCLUSIVE']).optional(),
});

const obiSchema = z.object({
  bidDepth: z.number().min(0),
  askDepth: z.number().min(0),
});

const aiResearchSchema = z.object({
  mode: z.enum(['SINGLE_STOCK', 'FULL_MARKET', 'REGIME_SHIFT', 'STOCK_NETWORK']),
  ticker: z.string().min(1).max(16),
  customQuestion: z.string().max(500).optional(),
});

function resolveActor(req: AuthRequest): string {
  return req.dbUser?.email || req.firebaseUser?.email || req.dbUser?.uid || req.firebaseUser?.uid || 'RESEARCHER';
}

econophysicsRouter.get('/overview', optionalAuth, async (_req, res) => {
  try {
    const data = await getEconophysicsOverviewService();
    res.json(data);
  } catch (err) {
    res.status(500).json({ message: err instanceof Error ? err.message : 'Gagal memuat ringkasan Econophysics.' });
  }
});

econophysicsRouter.post('/analyze-stock', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = singleStockSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Parameter analisis saham tidak valid.', details: parsed.error.flatten() });
    return;
  }
  try {
    const report = await analyzeSingleStockEconophysicsService({
      ticker: parsed.data.ticker,
      returnType: parsed.data.returnType,
      actor: resolveActor(req),
    });
    res.json(report);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal menganalisis ekonofisika saham.' });
  }
});

econophysicsRouter.post('/network-rmt', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = networkRmtSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Parameter analisis RMT & jaringan tidak valid.', details: parsed.error.flatten() });
    return;
  }
  try {
    const data = await analyzeUniverseNetworkRmtService({
      ...parsed.data,
      actor: resolveActor(req),
    });
    res.json(data);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal menjalankan analisis korelasi/RMT/jaringan.' });
  }
});

econophysicsRouter.post('/abm-simulate', optionalAuth, (req: AuthRequest, res) => {
  const parsed = abmSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ message: 'Parameter simulasi ABM tidak valid.', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = runAbmSimulationService(parsed.data, resolveActor(req));
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal menjalankan simulasi ABM.' });
  }
});

econophysicsRouter.post('/obi', optionalAuth, (req, res) => {
  const parsed = obiSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Input Bid/Ask depth tidak valid.' });
    return;
  }
  res.json(evaluateObiCalculatorService(parsed.data.bidDepth, parsed.data.askDepth));
});

econophysicsRouter.post('/experiments', requireAuth, (req: AuthRequest, res) => {
  const parsed = experimentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Metadata eksperimen tidak lengkap atau tidak valid.', details: parsed.error.flatten() });
    return;
  }
  try {
    const record = registerExperimentService({
      ...parsed.data,
      actor: resolveActor(req),
    });
    res.status(201).json(record);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal mendaftarkan eksperimen riset.' });
  }
});

econophysicsRouter.get('/handoff/:ticker', optionalAuth, async (req, res) => {
  const ticker = String(req.params.ticker || '').trim();
  if (!ticker || ticker.length > 16) {
    res.status(400).json({ message: 'Ticker tidak valid.' });
    return;
  }
  try {
    const payload = await getControlledRiskHandoffService(ticker);
    res.json(payload);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal menghasilkan payload handoff.' });
  }
});

econophysicsRouter.post('/ai-research', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = aiResearchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: 'Parameter riset AI Econophysics tidak valid.', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await runEconophysicsAiResearchService({
      ...parsed.data,
      actor: resolveActor(req),
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err instanceof Error ? err.message : 'Gagal menjalankan AI Econophysics Analyst.' });
  }
});
