import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { assets, marketPrices, sectors } from '../../db/schema.ts';
import { ensureMarketMasterSeeded } from '../../services/marketData/syncService.ts';
import { execPythonJsonScript } from '../services/pythonQuantRunner.ts';

export const qlibRouter = Router();

function getQlibRootDir(): string {
  if (process.env.WEALTHRIO_QLIB_DIR?.trim()) {
    return path.resolve(process.env.WEALTHRIO_QLIB_DIR.trim());
  }
  return path.resolve(process.cwd(), 'data', 'qlib_bei');
}

function normalizeSymbol(sym: string): string {
  return String(sym || '').toUpperCase().replace(/\.JK$/i, '').trim();
}

function runQlibPython(
  action: string,
  payload: Record<string, unknown>,
  timeoutMs = 240_000
): Promise<Record<string, unknown>> {
  return execPythonJsonScript({
    scriptRelativePath: 'python/qlib_bei_engine.py',
    stdinPayload: { action, payload },
    timeoutMs,
    label: `qlib:${action}`,
  });
}

const runWorkflowSchema = z.object({
  featureSet: z.enum(['Alpha158', 'Alpha360']).default('Alpha158'),
  universe: z.enum(['idx_top150', 'idx_lq45', 'idx_syariah', 'idx_all844', 'all', 'custom']).default('idx_top150'),
  selectedSymbols: z.array(z.string().trim().regex(/^[A-Za-z0-9]+(?:\.JK)?$/i)).max(844).optional(),
  topk: z.coerce.number().int().min(5).max(60).default(20),
  nDrop: z.coerce.number().int().min(1).max(30).default(4),
  learningRate: z.coerce.number().min(0.005).max(0.3).default(0.05),
  numLeaves: z.coerce.number().int().min(8).max(255).default(63),
  maxDepth: z.coerce.number().int().min(3).max(12).default(6),
  numBoostRound: z.coerce.number().int().min(30).max(400).default(120),
  buyCost: z.coerce.number().min(0).max(0.02).default(0.0015),
  sellCost: z.coerce.number().min(0).max(0.02).default(0.0025),
}).superRefine((data, ctx) => {
  if (data.universe === 'custom' && !data.selectedSymbols?.length) {
    ctx.addIssue({
      code: 'custom',
      message: 'Pilih setidaknya satu emiten untuk semesta pilihan.',
      path: ['selectedSymbols'],
    });
  }
});

const ENV_CACHE_TTL_MS = 10 * 60_000;
let cachedQlibEnv: { env: Record<string, unknown>; expiresAt: number } | null = null;
let qlibEnvInFlight: Promise<Record<string, unknown>> | null = null;

function readQlibStoreFast(qlibBinDir: string) {
  const calFile = path.join(qlibBinDir, 'calendars', 'day.txt');
  const instDir = path.join(qlibBinDir, 'instruments');
  const featDir = path.join(qlibBinDir, 'features');
  const ready = fs.existsSync(calFile) && fs.existsSync(path.join(instDir, 'all.txt')) && fs.existsSync(featDir);

  let calendarDays = 0;
  let startDate: string | null = null;
  let endDate: string | null = null;
  if (fs.existsSync(calFile)) {
    const lines = fs.readFileSync(calFile, 'utf-8').split(/\r?\n/).filter((l) => l.trim().length > 0);
    calendarDays = lines.length;
    if (lines.length > 0) {
      startDate = lines[0].trim();
      endDate = lines[lines.length - 1].trim();
    }
  }

  const universes: Record<string, number> = {};
  if (fs.existsSync(instDir)) {
    for (const fname of fs.readdirSync(instDir).sort()) {
      if (!fname.endsWith('.txt')) continue;
      const lines = fs
        .readFileSync(path.join(instDir, fname), 'utf-8')
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0);
      universes[fname.slice(0, -4)] = lines.length;
    }
  }

  let featureDirsCount = 0;
  let binFilesCount = 0;
  if (fs.existsSync(featDir)) {
    const entries = fs.readdirSync(featDir, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      featureDirsCount++;
      const files = fs.readdirSync(path.join(featDir, ent.name));
      for (const f of files) {
        if (f.endsWith('.bin')) binFilesCount++;
      }
    }
  }

  let meta: Record<string, unknown> = {};
  const metaFile = path.join(qlibBinDir, 'wealthrio_qlib_meta.json');
  if (fs.existsSync(metaFile)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaFile, 'utf-8'));
    } catch {
      meta = {};
    }
  }

  return {
    ready,
    qlibDir: qlibBinDir,
    calendarDays,
    startDate,
    endDate,
    instrumentsCount: universes.all ?? featureDirsCount,
    featureDirsCount,
    binFilesCount,
    universes,
    lastDumpedAt: (meta.lastDumpedAt as string | null) ?? null,
    dumpDurationMs: (meta.dumpDurationMs as number | null) ?? null,
  };
}

function listQlibRunsFast(runsDir: string) {
  if (!fs.existsSync(runsDir)) return [];
  const files = fs
    .readdirSync(runsDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const full = path.join(runsDir, f);
      return { f, full, mtime: fs.statSync(full).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, 20);

  const out: Array<Record<string, unknown>> = [];
  for (const item of files) {
    try {
      const data = JSON.parse(fs.readFileSync(item.full, 'utf-8'));
      out.push({
        runId: data.runId ?? item.f.slice(0, -5),
        createdAt: data.createdAt,
        featureSet: data.config?.featureSet,
        universe: data.config?.universe,
        universeCount: data.dataSummary?.universeInstruments,
        topk: data.config?.topk,
        nDrop: data.config?.nDrop,
        annualizedReturnPct: data.metrics?.annualizedReturnPct,
        excessReturnPct: data.metrics?.excessReturnPct,
        sharpeRatio: data.metrics?.sharpeRatio,
        maxDrawdownPct: data.metrics?.maxDrawdownPct,
        testIc: data.predictionQuality?.testIc,
        testRankIc: data.predictionQuality?.testRankIc,
        durationMs: data.durationMs,
      });
    } catch {
      continue;
    }
  }
  return out;
}

async function getCachedQlibEnvironment(qlibRootDir: string): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (cachedQlibEnv && now < cachedQlibEnv.expiresAt) {
    return cachedQlibEnv.env;
  }
  if (!qlibEnvInFlight) {
    qlibEnvInFlight = runQlibPython('status', { qlibRootDir }, 180_000)
      .then((res) => {
        const env = (res.environment as Record<string, unknown>) ?? { qlibAvailable: false };
        if (env.qlibAvailable) {
          cachedQlibEnv = { env, expiresAt: Date.now() + ENV_CACHE_TTL_MS };
        }
        return env;
      })
      .finally(() => {
        qlibEnvInFlight = null;
      });
  }
  return qlibEnvInFlight;
}

/**
 * GET /api/qlib/status
 * Returns Microsoft Qlib runtime status, binary store stats, available BEI universes, and saved run list.
 */
qlibRouter.get('/status', async (_req, res) => {
  try {
    await ensureMarketMasterSeeded();
    const qlibRootDir = getQlibRootDir();
    const [assetRows, environment] = await Promise.all([
      db.select({ symbol: assets.symbol, name: assets.name }).from(assets),
      getCachedQlibEnvironment(qlibRootDir),
    ]);
    const store = readQlibStoreFast(path.join(qlibRootDir, 'qlib_bin'));
    const runs = listQlibRunsFast(path.join(qlibRootDir, 'runs'));
    res.setHeader('Cache-Control', 'private, max-age=10, stale-while-revalidate=30');
    return res.json({
      ok: true,
      environment,
      store,
      runs,
      wealthrioUniverseCount: assetRows.length,
      issuers: assetRows
        .map((asset) => ({ symbol: normalizeSymbol(asset.symbol), name: asset.name }))
        .filter((asset) => /^[A-Z0-9]+$/.test(asset.symbol))
        .sort((a, b) => a.symbol.localeCompare(b.symbol)),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memeriksa status Qlib.';
    return res.status(500).json({ ok: false, error: message });
  }
});

/**
 * POST /api/qlib/dump-bin
 * Exports historical OHLCV for all 844 BEI companies from WealthRio DB into CSVs
 * and converts them into Qlib binary format via Microsoft Qlib's scripts/dump_bin.py.
 */
qlibRouter.post('/dump-bin', async (_req, res) => {
  try {
    const startedAt = performance.now();
    await ensureMarketMasterSeeded();

    const qlibRootDir = getQlibRootDir();
    const csvDir = path.join(qlibRootDir, 'csv_raw');
    const qlibBinDir = path.join(qlibRootDir, 'qlib_bin');
    fs.mkdirSync(csvDir, { recursive: true });
    fs.mkdirSync(qlibBinDir, { recursive: true });

    const [assetRows, priceRows] = await Promise.all([
      db.select().from(assets),
      db
        .select({
          assetId: marketPrices.assetId,
          priceDate: marketPrices.priceDate,
          open: marketPrices.open,
          high: marketPrices.high,
          low: marketPrices.low,
          close: marketPrices.close,
          adjClose: marketPrices.adjClose,
          volume: marketPrices.volume,
          tradingValue: marketPrices.tradingValue,
        })
        .from(marketPrices),
    ]);

    const pricesByAsset = new Map<
      string,
      Array<{
        date: string;
        open: number;
        high: number;
        low: number;
        close: number;
        adjClose: number;
        volume: number;
        tradingValue: number;
      }>
    >();

    for (const pr of priceRows) {
      const arr = pricesByAsset.get(pr.assetId) ?? [];
      arr.push({
        date: pr.priceDate,
        open: Number(pr.open),
        high: Number(pr.high),
        low: Number(pr.low),
        close: Number(pr.close),
        adjClose: Number(pr.adjClose ?? pr.close),
        volume: Number(pr.volume),
        tradingValue: Number(pr.tradingValue ?? 0),
      });
      pricesByAsset.set(pr.assetId, arr);
    }

    const lq45Symbols: string[] = [];
    const syariahSymbols: string[] = [];
    const barCountBySym: Array<{ symbol: string; bars: number }> = [];
    let exportedFiles = 0;
    let totalRowsExported = 0;

    for (const a of assetRows) {
      const sym = normalizeSymbol(a.symbol);
      const bars = pricesByAsset.get(a.id);
      if (!sym || !bars || bars.length < 20) continue;

      bars.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
      const lines = ['symbol,date,open,high,low,close,volume,vwap,factor,change'];
      let prevClose: number | null = null;

      for (const b of bars) {
        if (!Number.isFinite(b.close) || b.close <= 0) continue;
        const vol = Number.isFinite(b.volume) && b.volume >= 0 ? b.volume : 0;
        const vwap =
          vol > 0 && Number.isFinite(b.tradingValue) && b.tradingValue > 0
            ? b.tradingValue / vol
            : (b.high + b.low + b.close) / 3;
        const factor = b.close > 0 && Number.isFinite(b.adjClose) && b.adjClose > 0 ? b.adjClose / b.close : 1.0;
        const chg = prevClose && prevClose > 0 ? (b.close - prevClose) / prevClose : 0.0;
        prevClose = b.close;

        lines.push(
          `${sym},${b.date},${b.open.toFixed(4)},${b.high.toFixed(4)},${b.low.toFixed(4)},${b.close.toFixed(4)},${Math.round(vol)},${vwap.toFixed(4)},${factor.toFixed(6)},${chg.toFixed(6)}`
        );
        totalRowsExported++;
      }

      if (lines.length > 20) {
        fs.writeFileSync(path.join(csvDir, `${sym}.csv`), lines.join('\n') + '\n', 'utf-8');
        exportedFiles++;
        barCountBySym.push({ symbol: sym, bars: lines.length - 1 });

        const idxList = Array.isArray(a.indicesMembership)
          ? a.indicesMembership.map((x) => String(x).toUpperCase())
          : [];
        if (idxList.includes('LQ45')) lq45Symbols.push(sym);
        if (a.isSyariah) syariahSymbols.push(sym);
      }
    }

    barCountBySym.sort((a, b) => b.bars - a.bars || a.symbol.localeCompare(b.symbol));
    const top150Symbols = barCountBySym.slice(0, 150).map((x) => x.symbol);

    const csvExportMs = Math.round(performance.now() - startedAt);
    const dumpRes = await runQlibPython(
      'dump_bin',
      {
        qlibRootDir,
        csvDir,
        qlibBinDir,
        universeGroups: {
          idx_top150: top150Symbols,
          idx_lq45: lq45Symbols,
          idx_syariah: syariahSymbols,
        },
      },
      240_000
    );

    if (!dumpRes.ok) {
      return res.status(500).json(dumpRes);
    }

    return res.json({
      ...dumpRes,
      csvExportMs,
      exportedCsvFiles: exportedFiles,
      totalRowsExported,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan konversi dump_bin.py.';
    return res.status(500).json({ ok: false, error: message });
  }
});

/**
 * POST /api/qlib/run
 * Executes Factor Mining (Alpha158 / Alpha360) + LightGBM training + Top-K Dropout BEI Backtest.
 */
qlibRouter.post('/run', async (req, res) => {
  try {
    const parsed = runWorkflowSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: 'Parameter Qlib workflow tidak valid.',
        details: parsed.error.flatten(),
      });
    }

    await ensureMarketMasterSeeded();
    const [assetRows, sectorRows] = await Promise.all([db.select().from(assets), db.select().from(sectors)]);
    const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
    const stockMeta: Record<string, { name: string; sectorName: string; isSyariah: boolean }> = {};
    for (const a of assetRows) {
      const sym = normalizeSymbol(a.symbol);
      stockMeta[sym] = {
        name: a.name,
        sectorName: secMap.get(a.sectorId ?? '') || 'BEI',
        isSyariah: Boolean(a.isSyariah),
      };
    }

    const selectedSymbols = (parsed.data.selectedSymbols ?? []).map(normalizeSymbol);
    if (parsed.data.universe === 'custom') {
      if (new Set(selectedSymbols).size !== selectedSymbols.length) {
        return res.status(400).json({ ok: false, error: 'Emiten pilihan tidak boleh duplikat.' });
      }
      const unknownSymbols = selectedSymbols.filter((symbol) => !stockMeta[symbol]);
      if (unknownSymbols.length > 0) {
        return res.status(400).json({
          ok: false,
          error: `Emiten tidak dikenal: ${unknownSymbols.join(', ')}.`,
        });
      }
    }

    const qlibRootDir = getQlibRootDir();
    const result = await runQlibPython(
      'run_workflow',
      {
        qlibRootDir,
        ...parsed.data,
        ...(parsed.data.universe === 'custom' ? { selectedSymbols } : {}),
        stockMeta,
      },
      240_000
    );

    if (!result.ok) {
      return res.status(400).json(result);
    }

    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan Qlib Factor Mining & Backtest.';
    return res.status(500).json({ ok: false, error: message });
  }
});

/**
 * GET /api/qlib/runs/:runId
 * Loads a previously persisted Qlib run result JSON.
 */
qlibRouter.get('/runs/:runId', (req, res) => {
  const runId = String(req.params.runId || '');
  if (!/^[a-zA-Z0-9_-]{4,120}$/.test(runId)) {
    return res.status(400).json({ ok: false, error: 'Format runId tidak valid.' });
  }
  const filePath = path.join(getQlibRootDir(), 'runs', `${runId}.json`);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ ok: false, error: 'Riwayat eksperimen Qlib tidak ditemukan.' });
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return res.json(JSON.parse(raw));
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Gagal membaca file eksperimen Qlib.' });
  }
});
