import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  corporateEvents,
  corporateIntelligenceRuns,
  corporateRelationships,
  managementNarratives,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../../middleware/auth.ts';
import { execPythonJsonScript } from '../services/pythonQuantRunner.ts';
import { enrichCorporateIntelligenceForUser } from '../services/module2EnrichmentService.ts';

export const corporateIntelligenceRouter = Router();
corporateIntelligenceRouter.use(requireAuth);

const RELATION_TYPES = [
  'OWNS', 'AFFILIATED_WITH', 'DIRECTOR_OF', 'COMMISSIONER_OF', 'HAS_CONTRACT_WITH',
  'SUPPLIES_TO', 'PURCHASES_FROM', 'PARTICIPATES_IN_PROJECT', 'LOCATED_NEAR',
  'RELATED_PARTY_TRANSACTION', 'FORMERLY_CONNECTED_TO',
] as const;
const EVENT_KINDS = [
  'Expansion', 'New Project', 'Procurement', 'Hiring', 'Licensing', 'Production Capacity',
  'Export / Import', 'Operational Disruption', 'Acquisition', 'Contract Announcement',
  'Facility Development', 'Regulatory Change', 'Other Corporate Event',
] as const;

const evidenceSchema = z.object({
  id: z.string().trim().max(120).optional(),
  label: z.string().trim().max(500).optional(),
  source: z.string().trim().max(300).optional(),
  tier: z.number().int().min(1).max(4).optional(),
  url: z.string().trim().max(500).optional().nullable(),
  publishedAt: z.string().max(40).optional().nullable(),
  excerpt: z.string().max(1000).optional().nullable(),
  explicit: z.boolean().optional(),
}).passthrough();

const relationshipCreateSchema = z.object({
  sourceKey: z.string().trim().min(1).max(120),
  targetKey: z.string().trim().min(1).max(120),
  targetName: z.string().trim().max(300).optional().nullable(),
  targetType: z.string().trim().max(60).optional().nullable(),
  relationType: z.enum(RELATION_TYPES),
  classification: z.enum(['VERIFIED', 'INDICATED', 'HYPOTHESIS']).default('HYPOTHESIS'),
  confidence: z.number().min(0).max(1).nullable().optional(),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  evidence: z.array(evidenceSchema).max(20).optional(),
});

const eventCreateSchema = z.object({
  entityKey: z.string().trim().min(1).max(120),
  title: z.string().trim().min(3).max(500),
  kind: z.enum(EVENT_KINDS),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  publicationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  sourceName: z.string().trim().max(300).optional(),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
  excerpt: z.string().trim().max(2000).default(''),
  confidence: z.number().min(0).max(1).nullable().optional(),
  verificationStatus: z.enum(['VERIFIED', 'PENDING', 'DISPUTED']).default('PENDING'),
  financialImplication: z.string().trim().max(500).optional().nullable(),
  projectTag: z.string().trim().max(120).optional().nullable(),
  polarity: z.enum(['POSITIVE', 'NEGATIVE', 'MIXED', 'UNKNOWN']).default('UNKNOWN'),
  dataMode: z.enum(['REAL', 'SIMULATED']).default('REAL'),
});

const narrativeCreateSchema = z.object({
  entityKey: z.string().trim().min(1).max(120),
  statement: z.string().trim().min(5).max(2000),
  category: z.string().trim().max(120).default('Business Outlook'),
  speaker: z.string().trim().max(200).optional().nullable(),
  publicationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reportingPeriod: z.string().trim().max(60).optional().nullable(),
  sourceDocument: z.string().trim().min(2).max(300),
  sourceUrl: z.string().trim().max(500).optional().nullable(),
});

const runCreateSchema = z.object({
  mode: z.enum(['REAL', 'SIMULATED']).default('REAL'),
  engineVersion: z.string().trim().max(60).default('CITM-CORE-v1.0.0'),
  inputRef: z.record(z.string(), z.unknown()).optional(),
  output: z.record(z.string(), z.unknown()),
  confidence: z.enum(['HIGH', 'MEDIUM', 'LOW']).default('LOW'),
  limitations: z.array(z.string().max(500)).max(30).optional(),
});

function numOrNull(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

corporateIntelligenceRouter.get('/workspace/:symbol', async (req: AuthRequest, res) => {
  try {
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    let [relationships, events, narratives, runs] = await Promise.all([
      db.select().from(corporateRelationships)
        .where(and(eq(corporateRelationships.userId, userId), eq(corporateRelationships.symbol, symbol)))
        .orderBy(desc(corporateRelationships.createdAt)).limit(300),
      db.select().from(corporateEvents)
        .where(and(eq(corporateEvents.userId, userId), eq(corporateEvents.symbol, symbol)))
        .orderBy(desc(corporateEvents.eventDate)).limit(300),
      db.select().from(managementNarratives)
        .where(and(eq(managementNarratives.userId, userId), eq(managementNarratives.symbol, symbol)))
        .orderBy(desc(managementNarratives.publicationDate)).limit(200),
      db.select().from(corporateIntelligenceRuns)
        .where(and(eq(corporateIntelligenceRuns.userId, userId), eq(corporateIntelligenceRuns.symbol, symbol)))
        .orderBy(desc(corporateIntelligenceRuns.createdAt)).limit(20),
    ]);
    if (relationships.length === 0 && events.length === 0 && narratives.length === 0) {
      await enrichCorporateIntelligenceForUser(userId, [symbol]);
      [relationships, events, narratives, runs] = await Promise.all([
        db.select().from(corporateRelationships)
          .where(and(eq(corporateRelationships.userId, userId), eq(corporateRelationships.symbol, symbol)))
          .orderBy(desc(corporateRelationships.createdAt)).limit(300),
        db.select().from(corporateEvents)
          .where(and(eq(corporateEvents.userId, userId), eq(corporateEvents.symbol, symbol)))
          .orderBy(desc(corporateEvents.eventDate)).limit(300),
        db.select().from(managementNarratives)
          .where(and(eq(managementNarratives.userId, userId), eq(managementNarratives.symbol, symbol)))
          .orderBy(desc(managementNarratives.publicationDate)).limit(200),
        db.select().from(corporateIntelligenceRuns)
          .where(and(eq(corporateIntelligenceRuns.userId, userId), eq(corporateIntelligenceRuns.symbol, symbol)))
          .orderBy(desc(corporateIntelligenceRuns.createdAt)).limit(20),
      ]);
    }
    res.json({
      symbol,
      relationships: relationships.map((r) => ({ ...r, confidence: numOrNull(r.confidence) })),
      events: events.map((e) => ({ ...e, confidence: numOrNull(e.confidence) })),
      narratives,
      runs,
    });
  } catch (error) {
    console.error('Error in GET /api/v1/corporate-intelligence/workspace:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal memuat corporate intelligence workspace.' });
  }
});

corporateIntelligenceRouter.post('/relationships/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = relationshipCreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Relasi tidak valid.' });
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db.insert(corporateRelationships).values({
      userId,
      symbol,
      sourceKey: d.sourceKey,
      targetKey: d.targetKey,
      targetName: d.targetName ?? null,
      targetType: d.targetType ?? null,
      relationType: d.relationType,
      classification: d.classification,
      confidence: d.confidence != null ? String(d.confidence) : null,
      validFrom: d.validFrom ?? null,
      validUntil: d.validUntil ?? null,
      evidenceJson: (d.evidence ?? []) as Array<Record<string, unknown>>,
    }).returning();
    res.status(201).json({ relationship: { ...created, confidence: numOrNull(created.confidence) } });
  } catch (error) {
    console.error('Error in POST /api/v1/corporate-intelligence/relationships:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan relasi.' });
  }
});

corporateIntelligenceRouter.post('/events/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = eventCreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Event tidak valid.' });
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db.insert(corporateEvents).values({
      userId,
      symbol,
      entityKey: d.entityKey,
      title: d.title,
      kind: d.kind,
      eventDate: d.eventDate ?? null,
      publicationDate: d.publicationDate ?? null,
      sourceName: d.sourceName ?? 'Input pengguna',
      sourceUrl: d.sourceUrl ?? null,
      excerpt: d.excerpt,
      confidence: d.confidence != null ? String(d.confidence) : null,
      verificationStatus: d.verificationStatus,
      financialImplication: d.financialImplication ?? null,
      projectTag: d.projectTag ?? null,
      polarity: d.polarity,
      dataMode: d.dataMode,
    }).returning();
    res.status(201).json({ event: { ...created, confidence: numOrNull(created.confidence) } });
  } catch (error) {
    console.error('Error in POST /api/v1/corporate-intelligence/events:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan event.' });
  }
});

corporateIntelligenceRouter.post('/narratives/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = narrativeCreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Narasi tidak valid.' });
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db.insert(managementNarratives).values({
      userId,
      symbol,
      entityKey: d.entityKey,
      statement: d.statement,
      category: d.category,
      speaker: d.speaker ?? null,
      publicationDate: d.publicationDate,
      reportingPeriod: d.reportingPeriod ?? null,
      sourceDocument: d.sourceDocument,
      sourceUrl: d.sourceUrl ?? null,
    }).returning();
    res.status(201).json({ narrative: created });
  } catch (error) {
    console.error('Error in POST /api/v1/corporate-intelligence/narratives:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan narasi manajemen.' });
  }
});

corporateIntelligenceRouter.post('/runs/:symbol', async (req: AuthRequest, res) => {
  try {
    const parsed = runCreateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Run tidak valid.' });
    const userId = req.dbUser!.id;
    const symbol = req.params.symbol.trim().toUpperCase();
    const d = parsed.data;
    const [created] = await db.insert(corporateIntelligenceRuns).values({
      userId,
      symbol,
      mode: d.mode,
      engineVersion: d.engineVersion,
      inputRefJson: d.inputRef ?? {},
      outputJson: d.output,
      confidence: d.confidence,
      limitationsJson: d.limitations ?? [],
    }).returning();
    res.status(201).json({ run: created });
  } catch (error) {
    console.error('Error in POST /api/v1/corporate-intelligence/runs:', error);
    res.status(500).json({ error: 'INTERNAL_ERROR', message: 'Gagal menyimpan run.' });
  }
});

corporateIntelligenceRouter.post('/evaluate-python', async (req: AuthRequest, res) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const entities = Array.isArray(body.entities) ? body.entities : [];
    const relationships = Array.isArray(body.relationships) ? body.relationships : [];
    if (entities.length > 1000 || relationships.length > 2000) {
      return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Payload graf terlalu besar.' });
    }
    const result = await execPythonJsonScript({
      scriptRelativePath: 'python/quant_cli.py',
      stdinPayload: {
        action: 'corporate_graph_evaluate',
        payload: {
          entities,
          relationships,
          rootKey: typeof body.rootKey === 'string' ? body.rootKey : typeof body.symbol === 'string' ? body.symbol : '',
          maxDepth: typeof body.maxDepth === 'number' ? body.maxDepth : 2,
          maxHops: typeof body.maxHops === 'number' ? body.maxHops : 2,
          event: body.event ?? {},
        },
      },
      timeoutMs: 60_000,
      label: 'corporate_graph_evaluate',
    });
    res.json(result);
  } catch (error) {
    console.error('Error in POST /api/v1/corporate-intelligence/evaluate-python:', error);
    res.status(502).json({
      error: 'PYTHON_EVALUATION_FAILED',
      message: `Evaluasi Python tidak tersedia: ${error instanceof Error ? error.message : String(error)}. UI tetap memakai perhitungan TypeScript deterministik.`,
    });
  }
});
