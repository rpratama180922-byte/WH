import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { financialDnaRuns } from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { execPythonJsonScript } from '../services/pythonQuantRunner.ts';
import { enrichFinancialDnaForUser } from '../services/module2EnrichmentService.ts';

export const financialDnaRouter = Router();
financialDnaRouter.use(requireAuth);

const runCreateSchema = z.object({
  periodLabel: z.string().trim().max(120).default('latest'),
  engineVersion: z.string().trim().max(60).default('FDNA-CORE-v1.0.0'),
  modelVersion: z.string().trim().max(60).default('FDNA-CORE-v1.0.0'),
  inputRef: z.record(z.string(), z.unknown()).optional(),
  output: z.record(z.string(), z.unknown()),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('LOW'),
  limitations: z.array(z.string().max(500)).max(30).optional(),
});

financialDnaRouter.post('/runs/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = runCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Run tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db
      .insert(financialDnaRuns)
      .values({
        userId,
        symbol,
        periodLabel: d.periodLabel,
        engineVersion: d.engineVersion,
        modelVersion: d.modelVersion,
        inputRefJson: d.inputRef ?? {},
        outputJson: d.output,
        confidence: d.confidence,
        limitationsJson: d.limitations ?? [],
      })
      .returning();
    res.status(201).json({ run: created });
  } catch (error) {
    console.error('Error in POST /api/v1/financial-dna/runs:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan analysis run.' });
  }
});

financialDnaRouter.get('/runs/:symbol', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20) || 20));
    let rows = await db
      .select()
      .from(financialDnaRuns)
      .where(and(eq(financialDnaRuns.userId, userId), eq(financialDnaRuns.symbol, symbol)))
      .orderBy(desc(financialDnaRuns.createdAt))
      .limit(limit);
    if (rows.length === 0) {
      await enrichFinancialDnaForUser(userId, [symbol]);
      rows = await db
        .select()
        .from(financialDnaRuns)
        .where(and(eq(financialDnaRuns.userId, userId), eq(financialDnaRuns.symbol, symbol)))
        .orderBy(desc(financialDnaRuns.createdAt))
        .limit(limit);
    }
    res.json({ symbol, runs: rows });
  } catch (error) {
    console.error('Error in GET /api/v1/financial-dna/runs:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat analysis runs.' });
  }
});

financialDnaRouter.get('/runs/:symbol/:id', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const [row] = await db
      .select()
      .from(financialDnaRuns)
      .where(and(eq(financialDnaRuns.id, req.params.id), eq(financialDnaRuns.userId, userId)))
      .limit(1);
    if (!row) return res.status(404).json({ error: 'NOT_FOUND', message: 'Analysis run tidak ditemukan.' });
    res.json({ run: row });
  } catch (error) {
    console.error('Error in GET /api/v1/financial-dna/runs/:id:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat analysis run.' });
  }
});

financialDnaRouter.post('/evaluate-python', async (req: AuthRequest, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const statements = Array.isArray(body.statements) ? body.statements : [];
    const ratios = Array.isArray(body.ratios) ? body.ratios : [];
    if (statements.length > 500) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Payload pernyataan terlalu besar.' });
    }
    const result = await execPythonJsonScript({
      scriptRelativePath: 'python/quant_cli.py',
      stdinPayload: {
        action: 'financial_dna_evaluate',
        payload: { symbol: typeof body.symbol === 'string' ? body.symbol : '', statements, ratios },
      },
      timeoutMs: 60_000,
      label: 'financial_dna_evaluate',
    });
    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/v1/financial-dna/evaluate-python:', error);
    res.status(502).json({
      error: 'PYTHON_EVALUATION_FAILED',
      message: `Evaluasi Python tidak tersedia: ${error instanceof Error ? error.message : String(error)}. UI tetap memakai perhitungan TypeScript deterministik.`,
    });
  }
});
