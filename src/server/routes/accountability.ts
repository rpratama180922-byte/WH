import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { accountabilitySnapshots, intelligenceAuditLogs, managementCommitments } from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { execPythonJsonScript } from '../services/pythonQuantRunner.ts';
import { generateTextWithActiveAI } from '../services/aiProviderService.ts';

export const accountabilityRouter = Router();
accountabilityRouter.use(requireAuth);

const CATEGORIES = [
  'REVENUE_GROWTH_TARGET', 'PROFITABILITY_TARGET', 'MARGIN_IMPROVEMENT', 'CAPEX_COMMITMENT',
  'PRODUCTION_EXPANSION', 'CAPACITY_EXPANSION', 'MARKET_EXPANSION', 'EXPORT_TARGET',
  'DEBT_REDUCTION', 'DIVIDEND_COMMITMENT', 'OPERATIONAL_EFFICIENCY', 'NEW_PRODUCT_LAUNCH',
  'ACQUISITION_OR_PARTNERSHIP', 'SUSTAINABILITY_COMMITMENT', 'OTHER_STRATEGIC',
] as const;
const COMMITMENT_TYPES = ['EXPLICIT', 'GUIDANCE', 'STRATEGIC_INTENTION', 'CONDITIONAL', 'ASPIRATIONAL'] as const;

const commitmentCreateSchema = z.object({
  symbol: z.string().trim().min(1).max(16),
  companyName: z.string().trim().max(200).optional().nullable(),
  statement: z.string().trim().min(5).max(2000),
  sourceDocument: z.string().trim().min(2).max(300),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  publicationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  statementDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  speaker: z.string().trim().max(200).optional().nullable(),
  category: z.enum(CATEGORIES).default('OTHER_STRATEGIC'),
  commitmentType: z.enum(COMMITMENT_TYPES).default('GUIDANCE'),
  targetMetric: z.string().trim().max(60).optional().nullable(),
  baselineValue: z.number().nullable().optional(),
  targetValue: z.number().nullable().optional(),
  targetUnit: z.string().trim().max(30).optional().nullable(),
  targetDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  confidenceLanguage: z.string().trim().max(200).optional().nullable(),
  verificationMethod: z.string().trim().max(300).optional().nullable(),
  expectedImpact: z.string().trim().max(500).optional().nullable(),
  revisionCount: z.number().int().min(0).max(100).optional(),
  sourceType: z.enum(['MANUAL', 'AI_EXTRACTED_DRAFT', 'WORKBENCH_EVIDENCE']).default('MANUAL'),
  rawExtractJson: z.record(z.string(), z.unknown()).optional(),
});

function numOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function mapCommitment(row: any) {
  return {
    id: row.id,
    symbol: row.symbol,
    companyName: row.companyName ?? undefined,
    statement: row.statement,
    sourceDocument: row.sourceDocument,
    sourceUrl: row.sourceUrl ?? null,
    publicationDate: row.publicationDate instanceof Date ? row.publicationDate.toISOString().slice(0, 10) : String(row.publicationDate),
    statementDate: row.statementDate ? String(row.statementDate).slice(0, 10) : null,
    speaker: row.speaker ?? null,
    category: row.category,
    commitmentType: row.commitmentType,
    targetMetric: row.targetMetric ?? null,
    baselineValue: numOrNull(row.baselineValue),
    targetValue: numOrNull(row.targetValue),
    targetUnit: row.targetUnit ?? null,
    targetDeadline: row.targetDeadline ? String(row.targetDeadline).slice(0, 10) : null,
    confidenceLanguage: row.confidenceLanguage ?? null,
    verificationMethod: row.verificationMethod ?? null,
    expectedImpact: row.expectedImpact ?? null,
    revisionCount: row.revisionCount ?? 0,
    status: row.status,
    fulfillmentPct: numOrNull(row.fulfillmentPct),
    evidenceStatus: row.evidenceStatus,
    sourceType: row.sourceType,
    needsReview: row.needsReview,
    reviewStatus: row.reviewStatus,
    dataClassification: 'UNVERIFIED',
    createdAt: row.createdAt,
  };
}

async function writeAudit(userId: string, symbol: string, action: string, entityType: string, entityId: string | null, detail: Record<string, unknown>) {
  try {
    await db.insert(intelligenceAuditLogs).values({
      userId,
      symbol: symbol.toUpperCase(),
      action,
      entityType,
      entityId,
      detailJson: detail,
    });
  } catch {
    /* audit must never break the primary mutation */
  }
}

accountabilityRouter.get('/commitments/:symbol', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const rows = await db
      .select()
      .from(managementCommitments)
      .where(and(eq(managementCommitments.userId, userId), eq(managementCommitments.symbol, symbol)))
      .orderBy(desc(managementCommitments.createdAt))
      .limit(200);
    res.json({ symbol, commitments: rows.map(mapCommitment) });
  } catch (error) {
    console.error('Error in GET /api/v1/accountability/commitments:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat management commitments.' });
  }
});

accountabilityRouter.post('/commitments/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = commitmentCreateSchema.safeParse({ ...req.body, symbol: req.params.symbol });
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Commitment tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const needsReview = d.sourceType === 'AI_EXTRACTED_DRAFT';
    const [created] = await db
      .insert(managementCommitments)
      .values({
        userId,
        symbol,
        companyName: d.companyName ?? null,
        statement: d.statement,
        sourceDocument: d.sourceDocument,
        sourceUrl: d.sourceUrl ?? null,
        publicationDate: d.publicationDate,
        statementDate: d.statementDate ?? null,
        speaker: d.speaker ?? null,
        category: d.category,
        commitmentType: d.commitmentType,
        targetMetric: d.targetMetric ?? null,
        baselineValue: d.baselineValue != null ? String(d.baselineValue) : null,
        targetValue: d.targetValue != null ? String(d.targetValue) : null,
        targetUnit: d.targetUnit ?? null,
        targetDeadline: d.targetDeadline ?? null,
        confidenceLanguage: d.confidenceLanguage ?? null,
        verificationMethod: d.verificationMethod ?? null,
        expectedImpact: d.expectedImpact ?? null,
        revisionCount: d.revisionCount ?? 0,
        status: 'NEEDS_REVIEW',
        evidenceStatus: 'MISSING',
        sourceType: d.sourceType,
        needsReview,
        reviewStatus: needsReview ? 'PENDING' : 'CONFIRMED',
        rawExtractJson: d.rawExtractJson ?? {},
      })
      .returning();
    await writeAudit(userId, symbol, 'COMMITMENT_CREATED', 'MANAGEMENT_COMMITMENT', created.id, {
      sourceType: d.sourceType,
      category: d.category,
      targetMetric: d.targetMetric ?? null,
    });
    res.status(201).json({ commitment: mapCommitment(created) });
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/commitments:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan commitment.' });
  }
});

const reviewSchema = z.object({
  action: z.enum(['CONFIRM', 'REJECT', 'CORRECT']),
  note: z.string().trim().max(500).optional(),
  patch: z.object({
    statement: z.string().trim().min(5).max(2000).optional(),
    category: z.enum(CATEGORIES).optional(),
    commitmentType: z.enum(COMMITMENT_TYPES).optional(),
    targetMetric: z.string().trim().max(60).nullable().optional(),
    baselineValue: z.number().nullable().optional(),
    targetValue: z.number().nullable().optional(),
    targetUnit: z.string().trim().max(30).nullable().optional(),
    targetDeadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    speaker: z.string().trim().max(200).nullable().optional(),
    sourceUrl: z.string().trim().max(500).nullable().optional(),
  }).optional(),
});

accountabilityRouter.post('/commitments/:symbol/:id/review', async (req: AuthRequest, res) => {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Aksi review tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const patch: Record<string, unknown> = {
      reviewStatus: parsed.data.action === 'CONFIRM' ? 'CONFIRMED' : parsed.data.action === 'REJECT' ? 'REJECTED' : 'CORRECTED',
      needsReview: false,
      updatedAt: new Date(),
    };
    if (parsed.data.action === 'CONFIRM') patch.status = 'NOT_YET_DUE';
    if (parsed.data.action === 'REJECT') patch.status = 'CANCELLED';
    const p = parsed.data.patch ?? {};
    if (p.statement !== undefined) patch.statement = p.statement;
    if (p.category !== undefined) patch.category = p.category;
    if (p.commitmentType !== undefined) patch.commitmentType = p.commitmentType;
    if (p.targetMetric !== undefined) patch.targetMetric = p.targetMetric;
    if (p.baselineValue !== undefined) patch.baselineValue = p.baselineValue != null ? String(p.baselineValue) : null;
    if (p.targetValue !== undefined) patch.targetValue = p.targetValue != null ? String(p.targetValue) : null;
    if (p.targetUnit !== undefined) patch.targetUnit = p.targetUnit;
    if (p.targetDeadline !== undefined) patch.targetDeadline = p.targetDeadline;
    if (p.speaker !== undefined) patch.speaker = p.speaker;
    if (p.sourceUrl !== undefined) patch.sourceUrl = p.sourceUrl;

    const [updated] = await db
      .update(managementCommitments)
      .set(patch)
      .where(and(eq(managementCommitments.id, req.params.id), eq(managementCommitments.userId, userId)))
      .returning();
    if (!updated) return res.status(404).json({ error: 'NOT_FOUND', message: 'Commitment tidak ditemukan.' });
    await writeAudit(userId, symbol, 'COMMITMENT_REVIEWED', 'MANAGEMENT_COMMITMENT', updated.id, {
      action: parsed.data.action,
      note: parsed.data.note ?? null,
    });
    res.json({ commitment: mapCommitment(updated) });
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/commitments/review:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menerapkan review.' });
  }
});

const snapshotSchema = z.object({
  credibilityScore: z.number().nullable().optional(),
  credibilityStatus: z.enum(['OK', 'INSUFFICIENT_EVIDENCE']),
  components: z.array(z.record(z.string(), z.unknown())).optional(),
  kpis: z.record(z.string(), z.unknown()).optional(),
  engineSummary: z.record(z.string(), z.unknown()).optional(),
  methodologyVersion: z.string().trim().max(60).default('IAC-CORE-v1.0.0'),
  dataClassification: z.string().trim().max(30).default('UNVERIFIED'),
  verifiableCount: z.number().int().min(0).optional(),
});

accountabilityRouter.post('/snapshots/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = snapshotSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Snapshot tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db
      .insert(accountabilitySnapshots)
      .values({
        userId,
        symbol,
        credibilityScore: d.credibilityScore != null ? String(d.credibilityScore) : null,
        credibilityStatus: d.credibilityStatus,
        componentsJson: d.components ?? [],
        kpisJson: d.kpis ?? {},
        engineSummaryJson: d.engineSummary ?? {},
        methodologyVersion: d.methodologyVersion,
        dataClassification: d.dataClassification,
        verifiableCount: d.verifiableCount ?? 0,
      })
      .returning();
    await writeAudit(userId, symbol, 'SNAPSHOT_SAVED', 'ACCOUNTABILITY_SNAPSHOT', created.id, {
      credibilityScore: d.credibilityScore ?? null,
      credibilityStatus: d.credibilityStatus,
    });
    res.status(201).json({ snapshot: created });
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/snapshots:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan snapshot.' });
  }
});

accountabilityRouter.get('/snapshots/:symbol', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30) || 30));
    const rows = await db
      .select()
      .from(accountabilitySnapshots)
      .where(and(eq(accountabilitySnapshots.userId, userId), eq(accountabilitySnapshots.symbol, symbol)))
      .orderBy(desc(accountabilitySnapshots.calculatedAt))
      .limit(limit);
    res.json({
      symbol,
      snapshots: rows.map((r) => ({
        ...r,
        credibilityScore: numOrNull(r.credibilityScore),
      })),
    });
  } catch (error) {
    console.error('Error in GET /api/v1/accountability/snapshots:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat snapshot.' });
  }
});

accountabilityRouter.get('/audit/:symbol', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30) || 30));
    const rows = await db
      .select()
      .from(intelligenceAuditLogs)
      .where(and(eq(intelligenceAuditLogs.userId, userId), eq(intelligenceAuditLogs.symbol, symbol)))
      .orderBy(desc(intelligenceAuditLogs.createdAt))
      .limit(limit);
    res.json({ symbol, audit: rows });
  } catch (error) {
    console.error('Error in GET /api/v1/accountability/audit:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat audit trail.' });
  }
});

const auditCreateSchema = z.object({
  action: z.string().trim().min(2).max(60).default('ANALYST_NOTE'),
  entityType: z.string().trim().max(60).default('GENERAL'),
  entityId: z.string().trim().max(120).optional().nullable(),
  detail: z.record(z.string(), z.unknown()).optional(),
});

accountabilityRouter.post('/audit/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = auditCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Audit entry tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const [created] = await db
      .insert(intelligenceAuditLogs)
      .values({
        userId,
        symbol,
        action: parsed.data.action,
        entityType: parsed.data.entityType,
        entityId: parsed.data.entityId ?? null,
        detailJson: parsed.data.detail ?? {},
      })
      .returning();
    res.status(201).json({ audit: created });
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/audit:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan audit entry.' });
  }
});

/* ---------------- AI extraction pipeline (drafts only) ---------------- */

interface ExtractDocument {
  title: string;
  url?: string | null;
  publishedAt?: string | null;
  text: string;
}

const extractSchema = z.object({
  symbol: z.string().trim().min(1).max(16),
  documents: z.array(z.object({
    title: z.string().trim().min(1).max(300),
    url: z.string().trim().max(500).optional().nullable(),
    publishedAt: z.string().max(40).optional().nullable(),
    text: z.string().min(20).max(60000),
  })).min(1).max(5),
});

const KEYWORD_CATEGORY: Array<[RegExp, string, string, string]> = [
  [/pendapatan|revenue|penjualan/i, 'REVENUE_GROWTH_TARGET', 'REVENUE_GROWTH', '%'],
  [/margin/i, 'MARGIN_IMPROVEMENT', 'OPERATING_MARGIN', '%'],
  [/capex|belanja modal|investasi/i, 'CAPEX_COMMITMENT', 'CAPEX', 'IDR'],
  [/kapasitas|capacity|ekspansi|fasilitas|smelter/i, 'CAPACITY_EXPANSION', 'CAPEX', 'IDR'],
  [/utang|debt|pinjaman/i, 'DEBT_REDUCTION', 'TOTAL_DEBT', 'IDR'],
  [/dividen|dividend|payout/i, 'DIVIDEND_COMMITMENT', 'PAYOUT_RATIO', '%'],
  [/laba|profit|net income/i, 'PROFITABILITY_TARGET', 'NET_INCOME_GROWTH', '%'],
  [/produksi|production|output/i, 'PRODUCTION_EXPANSION', 'REVENUE', 'IDR'],
];

export function heuristicExtract(documents: ExtractDocument[]): Array<Record<string, unknown>> {
  const drafts: Array<Record<string, unknown>> = [];
  for (const doc of documents) {
    const sentences = doc.text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 25);
    for (const sentence of sentences) {
      const hit = KEYWORD_CATEGORY.find(([re]) => re.test(sentence));
      const hasNumber = /\d/.test(sentence);
      const hasIntent = /target|sasaran|berkomitmen|menargetkan|memperkirakan|direncanakan|berencana|expect|aim|plan/i.test(sentence);
      if (!hit || !hasNumber || !hasIntent) continue;
      const pct = sentence.match(/([\d]+(?:[.,]\d+)?)\s*%/);
      const year = sentence.match(/\b(20\d{2})\b/);
      const idr = sentence.match(/(?:rp|idr)\s*([\d.,]+)\s*(triliun|miliar|juta|t)?/i);
      let targetValue: number | null = null;
      let targetUnit: string | null = hit[3];
      if (pct) {
        targetValue = Number(pct[1].replace(',', '.'));
        targetUnit = '%';
      } else if (idr) {
        let v = Number(idr[1].replace(/\./g, '').replace(',', '.'));
        const mult = idr[2]?.toLowerCase();
        if (mult === 'triliun') v *= 1e12;
        else if (mult === 'miliar') v *= 1e9;
        else if (mult === 'juta') v *= 1e6;
        if (Number.isFinite(v)) targetValue = v;
      }
      const aspirational = /beraspirasi|ingin menjadi|berkomitmen menjadi pemimpin/i.test(sentence);
      drafts.push({
        statement: sentence.slice(0, 500),
        sourceDocument: doc.title,
        sourceUrl: doc.url ?? null,
        publicationDate: doc.publishedAt ?? '',
        category: hit[1],
        commitmentType: aspirational ? 'ASPIRATIONAL' : /target|menargetkan/i.test(sentence) ? 'EXPLICIT' : 'GUIDANCE',
        targetMetric: targetValue != null ? hit[2] : null,
        baselineValue: null,
        targetValue,
        targetUnit: targetValue != null ? targetUnit : null,
        targetDeadline: year ? `${year[1]}-12-31` : null,
        confidenceLanguage: /memperkirakan|diperkirakan|expect/i.test(sentence) ? 'proyeksi' : /berkomitmen|menargetkan/i.test(sentence) ? 'komitmen eksplisit' : null,
        extractionMethod: 'HEURISTIC',
        extractionConfidence: targetValue != null ? 0.65 : 0.4,
        needsReview: true,
        reviewStatus: 'PENDING',
        note: 'Draft hasil ekstraksi — wajib review manusia sebelum dihitung sebagai komitmen.',
      });
      if (drafts.length >= 12) return drafts;
    }
  }
  return drafts;
}

accountabilityRouter.post('/extract', async (req: AuthRequest, res) => {
  try {
    const parsed = extractSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Input ekstraksi tidak valid.' });
    }
    const userId = req.dbUser!.id;
    const symbol = parsed.data.symbol.trim().toUpperCase();
    const documents = parsed.data.documents as ExtractDocument[];
    const heuristic = heuristicExtract(documents);

    const systemInstruction =
      'Anda adalah ekstraktor komitmen manajemen emiten IDX. Kembalikan HANYA JSON array. Setiap item: statement (kutipan VERBATIM dari teks, jangan parafrase), category, commitmentType, targetMetric, targetValue (number|null), targetUnit, targetDeadline (YYYY-MM-DD|null), speaker, confidenceLanguage. DILARANG mengarang angka atau pernyataan yang tidak ada di teks. Jika tidak yakin, abaikan kalimat tersebut.';
    const prompt = `Simbol: ${symbol}\nDokumen:\n${documents.map((d, i) => `--- Dokumen ${i + 1}: ${d.title} (${d.publishedAt ?? 'tanggal tidak diketahui'}) ---\n${d.text.slice(0, 12000)}`).join('\n\n')}`;

    let drafts: Array<Record<string, unknown>> = heuristic;
    let engine: 'ai' | 'heuristic' = 'heuristic';
    let model = 'deterministic-heuristic';
    try {
      const ai = await generateTextWithActiveAI({
        systemInstruction,
        prompt,
        fallbackText: () => JSON.stringify(heuristic.map((d) => ({
          statement: d.statement, category: d.category, commitmentType: d.commitmentType,
          targetMetric: d.targetMetric, targetValue: d.targetValue, targetUnit: d.targetUnit,
          targetDeadline: d.targetDeadline, speaker: null, confidenceLanguage: d.confidenceLanguage,
        }))),
        timeoutMs: 30_000,
      });
      model = ai.model;
      if (!ai.usedFallback) {
        const m = ai.text.match(/\[[\s\S]*\]/);
        if (m) {
          const arr = JSON.parse(m[0]);
          if (Array.isArray(arr) && arr.length) {
            const firstDoc = documents[0];
            const isInternalModel = /wealthrio/i.test(model);
            drafts = arr.slice(0, 12).map((it: any) => ({
              statement: String(it.statement ?? '').slice(0, 500),
              sourceDocument: firstDoc.title,
              sourceUrl: firstDoc.url ?? null,
              publicationDate: it.publicationDate ?? firstDoc.publishedAt ?? '',
              category: CATEGORIES.includes(it.category) ? it.category : 'OTHER_STRATEGIC',
              commitmentType: COMMITMENT_TYPES.includes(it.commitmentType) ? it.commitmentType : 'GUIDANCE',
              targetMetric: it.targetMetric ?? null,
              baselineValue: numOrNull(it.baselineValue),
              targetValue: numOrNull(it.targetValue),
              targetUnit: it.targetUnit ?? null,
              targetDeadline: it.targetDeadline ?? null,
              speaker: it.speaker ?? null,
              confidenceLanguage: it.confidenceLanguage ?? null,
              extractionMethod: isInternalModel ? 'HEURISTIC' : 'AI',
              extractionConfidence: 0.7,
              needsReview: true,
              reviewStatus: 'PENDING',
              note: 'Draft hasil ekstraksi AI — wajib review manusia; AI bukan sumber kebenaran.',
            })).filter((d) => d.statement.length >= 10);
            if (drafts.length) engine = isInternalModel ? 'heuristic' : 'ai';
          }
        }
      }
    } catch {
      drafts = heuristic;
    }

    await writeAudit(userId, symbol, 'EXTRACTION_RUN', 'EXTRACTION', null, {
      engine,
      model,
      documentCount: documents.length,
      draftCount: drafts.length,
    });
    res.json({ symbol, engine, model, drafts, methodologyVersion: 'IAC-EXTRACT-v1.0.0' });
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/extract:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Pipeline ekstraksi gagal.' });
  }
});

/* ---------------- Python deterministic evaluation ---------------- */

accountabilityRouter.post('/evaluate-python', async (req: AuthRequest, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const commitments = Array.isArray(body.commitments) ? body.commitments : [];
    const reality = body.reality ?? {};
    const theses = Array.isArray(body.theses) ? body.theses : [];
    if (commitments.length > 500 || theses.length > 100) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Payload evaluasi terlalu besar.' });
    }
    const result = await execPythonJsonScript({
      scriptRelativePath: 'python/quant_cli.py',
      stdinPayload: {
        action: 'accountability_evaluate',
        payload: { commitments, reality, theses, now: typeof body.now === 'string' ? body.now : undefined },
      },
      timeoutMs: 60_000,
      label: 'accountability_evaluate',
    });
    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/v1/accountability/evaluate-python:', error);
    res.status(502).json({
      error: 'PYTHON_EVALUATION_FAILED',
      message: `Evaluasi Python tidak tersedia: ${error instanceof Error ? error.message : String(error)}. UI tetap memakai perhitungan TypeScript deterministik.`,
    });
  }
});
