import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { assets, sectors } from '../../db/schema.ts';
import { ensureMarketMasterSeeded } from '../../services/marketData/syncService.ts';
import { optionalAuth, type AuthRequest } from '../../middleware/auth.ts';
import { loadVerifiedStockSnapshotForAI } from './quant.ts';

export const theoryTutorRouter = Router();

const PRIMARY_TUTOR_MODEL = 'gemini-4-hydrogen';
const FALLBACK_TUTOR_MODEL = 'gemini-helium';

const FEATURED_BEI_SYMBOLS = [
  'BBCA',
  'BBRI',
  'BMRI',
  'BBNI',
  'TLKM',
  'ASII',
  'ADRO',
  'PTBA',
  'ITMG',
  'ICBP',
  'INDF',
  'UNTR',
  'ANTM',
  'BRIS',
  'GOTO',
  'AMRT',
];

const theoryContextSchema = z.object({
  id: z.string().min(1).max(40),
  code: z.string().min(1).max(32),
  title: z.string().min(1).max(240),
  englishTitle: z.string().max(240).optional().default(''),
  domainLabel: z.string().min(1).max(120),
  subtopic: z.string().max(120).optional().default(''),
  difficulty: z.string().max(32).optional().default('MENENGAH'),
  author: z.string().max(160).optional().default(''),
  year: z.number().int().min(1600).max(2100).optional().default(2000),
  formula: z.string().max(400).optional().default(''),
  summary: z.string().max(1500).optional().default(''),
  intuition: z.string().max(2000).optional().default(''),
  idxExample: z.string().max(1500).optional().default(''),
  assumptions: z.array(z.string().max(400)).max(8).optional().default([]),
  limitations: z.array(z.string().max(400)).max(8).optional().default([]),
});

const tutorStreamSchema = z.object({
  theory: theoryContextSchema,
  symbol: z.string().trim().max(16).optional(),
  question: z.string().trim().min(3).max(1000),
  focusMode: z
    .enum(['deep_dive', 'idx_case', 'compare', 'risk_stress'])
    .optional()
    .default('deep_dive'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      })
    )
    .max(16)
    .optional()
    .default([]),
});

function writeSseEvent(
  res: { write: (chunk: string) => boolean },
  eventName: string,
  payload: unknown
): void {
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

function formatGeminiErrorMessage(err: unknown): { code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/403|PERMISSION_DENIED/i.test(raw)) {
    return {
      code: 'GEMINI_PERMISSION_DENIED',
      message: 'Akses Gemini API ditolak (403). Periksa kunci API pada panel Settings > Secrets.',
    };
  }
  if (/400|API_KEY_INVALID/i.test(raw)) {
    return {
      code: 'GEMINI_API_KEY_INVALID',
      message: 'Kunci API Gemini tidak valid. Perbarui kunci API pada panel Settings > Secrets.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED/i.test(raw)) {
    return {
      code: 'GEMINI_QUOTA_EXCEEDED',
      message: 'Batas kuota Gemini API sementara tercapai (429). Coba lagi beberapa saat lagi.',
    };
  }
  return {
    code: 'GEMINI_STREAM_ERROR',
    message: 'Gagal mengalirkan analisis dari Tutor AI. Coba kirim ulang pertanyaan Anda.',
  };
}

theoryTutorRouter.get('/ai/theory-tutor/stocks', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMarketMasterSeeded();
    const q = String(req.query.q ?? '').trim().toUpperCase();
    const [assetRows, sectorRows] = await Promise.all([
      db.select().from(assets),
      db.select().from(sectors),
    ]);
    const sectorMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const featuredRank = new Map(FEATURED_BEI_SYMBOLS.map((sym, idx) => [sym, idx]));

    const filtered = assetRows
      .filter((a) => {
        if (!q) return true;
        return (
          a.symbol.toUpperCase().includes(q) ||
          a.name.toUpperCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ra = featuredRank.get(a.symbol) ?? 999;
        const rb = featuredRank.get(b.symbol) ?? 999;
        if (ra !== rb) return ra - rb;
        return a.symbol.localeCompare(b.symbol);
      })
      .slice(0, 28)
      .map((a) => ({
        symbol: a.symbol,
        name: a.name,
        sector: (a.sectorId ? sectorMap.get(a.sectorId) : null) ?? 'Lainnya',
        board: a.board ?? 'MAIN',
        isSyariah: Boolean(a.isSyariah),
      }));

    return res.json({ stocks: filtered, totalCount: assetRows.length });
  } catch (error) {
    console.error('Error in GET /api/ai/theory-tutor/stocks:', error);
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: 'Gagal memuat daftar emiten BEI untuk Tutor AI.',
    });
  }
});

theoryTutorRouter.get('/ai/theory-tutor/stock-context', optionalAuth, async (req: AuthRequest, res) => {
  const symbol = String(req.query.symbol ?? '')
    .trim()
    .toUpperCase()
    .replace(/\.JK$/i, '');

  if (!symbol || !/^[A-Z0-9]{2,12}$/.test(symbol)) {
    return res.status(400).json({
      ok: false,
      error: 'INVALID_SYMBOL',
      message: 'Kode emiten BEI harus 2–12 karakter alfanumerik (misalnya BBCA atau ADRO).',
    });
  }

  try {
    const snapshot = await loadVerifiedStockSnapshotForAI(symbol);
    if (!snapshot) {
      return res.status(404).json({
        ok: false,
        error: 'STOCK_NOT_FOUND',
        message: `Data emiten ${symbol} tidak ditemukan di katalog BEI WealthRio.`,
      });
    }
    return res.json({ ok: true, snapshot });
  } catch (error) {
    console.error('Error in GET /api/ai/theory-tutor/stock-context:', error);
    return res.status(500).json({
      ok: false,
      error: 'INTERNAL_ERROR',
      message: 'Gagal mengambil cuplikan fundamental emiten BEI.',
    });
  }
});

theoryTutorRouter.post('/ai/theory-tutor', optionalAuth, async (req: AuthRequest, res) => {
  const parsed = tutorStreamSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Input teori atau pertanyaan tidak valid (pertanyaan minimal 3 dan maksimal 1000 karakter).',
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_KEY_MISSING',
      message: 'Kunci API Gemini belum terpasang di server. Periksa panel Settings > Secrets.',
    });
  }

  const { theory, symbol, question, focusMode, history } = parsed.data;
  const normalizedSymbol = symbol ? symbol.toUpperCase().replace(/\.JK$/i, '').trim() : '';

  let stockSnapshot: Awaited<ReturnType<typeof loadVerifiedStockSnapshotForAI>> = null;
  if (normalizedSymbol) {
    try {
      stockSnapshot = await loadVerifiedStockSnapshotForAI(normalizedSymbol);
      if (!stockSnapshot) {
        return res.status(404).json({
          error: 'STOCK_NOT_FOUND',
          message: `Emiten ${normalizedSymbol} tidak ditemukan pada basis data BEI.`,
        });
      }
    } catch (error) {
      console.error('Error loading stock snapshot for theory tutor:', error);
      return res.status(500).json({
        error: 'STOCK_SNAPSHOT_ERROR',
        message: 'Gagal mengambil data emiten BEI dari database.',
      });
    }
  }

  // Open SSE stream
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  writeSseEvent(res, 'meta', {
    model: PRIMARY_TUTOR_MODEL,
    theoryId: theory.id,
    symbol: stockSnapshot?.symbol ?? null,
    stockSnapshot,
  });

  const focusDirective: Record<typeof focusMode, string> = {
    deep_dive: 'Jelaskan intuisi matematis, makna tiap variabel rumus, dan logika ekonominya secara mendalam.',
    idx_case: 'Tekankan penerapan langsung teori ini pada emiten BEI yang dipilih atau karakter pasar modal Indonesia.',
    compare: 'Bandingkan kekuatan dan batas teori ini terhadap pendekatan alternatif yang sering dipakai analis BEI.',
    risk_stress: 'Bedah titik rapuh, jebakan asumsi, serta skenario ekstrem (suku bunga, likuiditas, siklus) di IHSG.',
  };

  const systemInstruction = `Anda adalah Tutor Riset Investasi & Analis Ekuitas Pasar Modal Indonesia (BEI/IHSG) di WealthRio.
Tugas Anda: membantu pengguna memahami teori investasi secara matematis dan membuktikan penerapannya menggunakan data laporan keuangan & pasar BEI yang tersedia.

Aturan ketat:
1. Kejujuran Data: Jika Snapshot Data Emiten BEI diberikan, hanya gunakan angka yang ada di dalam snapshot tersebut. Jangan pernah mengarang harga saham, PER, PBV, ROE, dividen, atau target harga fiktif. Jika suatu metrik bernilai null, katakan secara eksplisit bahwa angka tersebut belum tersedia di snapshot.
2. Konteks BEI Nyata: Kaitkan penjelasan dengan realitas perdagangan BEI (1 lot = 100 lembar, pajak jual final 0,1%, batas ARA/ARB, BI-Rate, siklus komoditas, tata kelola, atau kedalaman likuiditas).
3. Bahasa & Gaya: Gunakan bahasa Indonesia profesional yang jernih, langsung pada inti, dan mudah dicerna. Format angka Rupiah memakai Rp dengan titik ribuan dan koma desimal.
4. Struktur Jawaban: Gunakan 4 bagian singkat berikut dengan pemisah heading markdown ###:
### 1. Inti Konsep & Intuisi Matematika
### 2. ${stockSnapshot ? `Bedah Data ${stockSnapshot.symbol} dengan Lensa Teori` : 'Penerapan Nyata di Pasar BEI'}
### 3. Batasan Asumsi & Jebakan Umum
### 4. Uji Lanjut & Langkah Praktis`;

  const historyBlock =
    history.length > 0
      ? `\nRiwayat Percakapan Sebelumnya:\n${history
          .slice(-8)
          .map((turn) => `[${turn.role === 'user' ? 'Pengguna' : 'Tutor'}]: ${turn.content}`)
          .join('\n\n')}\n`
      : '';

  const promptInput = `Materi Teori Aktif:
- ID & Kode: ${theory.id} (${theory.code})
- Judul: ${theory.title}${theory.englishTitle ? ` (${theory.englishTitle})` : ''}
- Bidang Ilmu: ${theory.domainLabel}${theory.subtopic ? ` · ${theory.subtopic}` : ''}
- Tingkat & Pencetus: ${theory.difficulty} · ${theory.author || 'Literatur Investasi'} (${theory.year})
- Rumus Kunci: ${theory.formula || '-'}
- Ringkasan: ${theory.summary}
- Intuisi Utama: ${theory.intuition}
- Konteks BEI Bawaan: ${theory.idxExample}
- Asumsi Kunci: ${theory.assumptions.join('; ') || '-'}
- Batasan: ${theory.limitations.join('; ') || '-'}

Fokus Sesi: ${focusDirective[focusMode]}

Snapshot Data Emiten BEI Terverifikasi (${stockSnapshot ? stockSnapshot.symbol : 'Tidak ada emiten dipilih'}):
${stockSnapshot ? JSON.stringify(stockSnapshot, null, 2) : 'Pengguna belum memilih ticker emiten spesifik; berikan ilustrasi konseptual relevan untuk IHSG/BEI.'}
${historyBlock}
Pertanyaan Pengguna Saat Ini:
${question}`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });

  const runInteractionStream = async (modelName: string) => {
    const stream = await ai.interactions.create({
      model: modelName,
      input: promptInput,
      system_instruction: systemInstruction,
      generation_config: {
        thinking_level: 'low',
      },
      stream: true,
      store: false,
    });

    let streamedChars = 0;
    for await (const event of stream) {
      if (clientClosed) break;
      if (
        event.event_type === 'step.delta' &&
        event.delta?.type === 'text' &&
        event.delta.text
      ) {
        streamedChars += event.delta.text.length;
        writeSseEvent(res, 'delta', { text: event.delta.text });
      }
    }
    return streamedChars;
  };

  try {
    let usedModel = PRIMARY_TUTOR_MODEL;
    let totalChars = 0;
    try {
      totalChars = await runInteractionStream(PRIMARY_TUTOR_MODEL);
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const canFallback =
        !clientClosed && /404|NOT_FOUND|unsupported|model/i.test(msg);
      if (!canFallback) throw primaryErr;
      usedModel = FALLBACK_TUTOR_MODEL;
      totalChars = await runInteractionStream(FALLBACK_TUTOR_MODEL);
    }

    if (!clientClosed) {
      writeSseEvent(res, 'done', {
        ok: true,
        model: usedModel,
        chars: totalChars,
        completedAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.error('Error in POST /api/ai/theory-tutor stream:', err);
    if (!clientClosed) {
      const formatted = formatGeminiErrorMessage(err);
      writeSseEvent(res, 'error', formatted);
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});
