import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { assets, marketPrices, sectors } from '../../db/schema.ts';
import { ensureMarketMasterSeeded } from '../../services/marketData/syncService.ts';
import { execPythonJsonScript, getConfiguredPythonBin } from '../services/pythonQuantRunner.ts';
import {
  createQlibSourceProvenance,
  readQlibSourceProvenance,
  writeQlibSourceProvenance,
} from '../services/qlibEvidenceService.ts';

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
    pythonBin: getConfiguredPythonBin(),
  });
}

const runWorkflowSchema = z.object({
  featureSet: z.enum(['Alpha158', 'Alpha360']).default('Alpha158'),
  universe: z.literal('custom').default('custom'),
  selectedSymbols: z.array(z.string().trim().regex(/^[A-Za-z0-9]+(?:\.JK)?$/i)).min(1).max(50),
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
const ENV_FAILURE_CACHE_TTL_MS = 15_000;
let cachedQlibEnv: { env: Record<string, unknown>; expiresAt: number; pythonBin: string } | null = null;
let qlibEnvInFlight: { pythonBin: string; promise: Promise<Record<string, unknown>> } | null = null;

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

async function getCachedQlibEnvironment(qlibRootDir: string, pythonBin: string): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (cachedQlibEnv && cachedQlibEnv.pythonBin === pythonBin && now < cachedQlibEnv.expiresAt) {
    return cachedQlibEnv.env;
  }
  if (!qlibEnvInFlight || qlibEnvInFlight.pythonBin !== pythonBin) {
    const promise = runQlibPython('status', { qlibRootDir }, 180_000)
      .then((res) => {
        const env = (res.environment as Record<string, unknown>) ?? { qlibAvailable: false };
        const ttlMs = env.qlibAvailable ? ENV_CACHE_TTL_MS : ENV_FAILURE_CACHE_TTL_MS;
        cachedQlibEnv = { env, expiresAt: Date.now() + ttlMs, pythonBin };
        return env;
      })
      .finally(() => {
        if (qlibEnvInFlight?.promise === promise) qlibEnvInFlight = null;
      });
    qlibEnvInFlight = { pythonBin, promise };
  }
  return qlibEnvInFlight.promise;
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
      getCachedQlibEnvironment(qlibRootDir, getConfiguredPythonBin()),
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
 * Exports OHLCV only for the 1–50 explicitly selected issuers and converts that
 * temporary CSV set into Qlib binary format via Microsoft Qlib's dump_bin.py.
 */
qlibRouter.post('/dump-bin', async (req, res) => {
  let csvDir: string | null = null;
  try {
    const parsed = z.object({
      selectedSymbols: z.array(z.string().trim().regex(/^[A-Za-z0-9]+(?:\.JK)?$/i)).min(1).max(50),
    }).safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: 'Pilih 1–50 emiten sebelum konversi.',
        details: parsed.error.flatten(),
      });
    }
    const selectedSymbols = parsed.data.selectedSymbols.map(normalizeSymbol);
    if (new Set(selectedSymbols).size !== selectedSymbols.length) {
      return res.status(400).json({ ok: false, error: 'Emiten pilihan tidak boleh duplikat.' });
    }

    const startedAt = performance.now();
    await ensureMarketMasterSeeded();

    const qlibRootDir = getQlibRootDir();
    const qlibBinDir = path.join(qlibRootDir, 'qlib_bin');
    fs.mkdirSync(qlibRootDir, { recursive: true });
    fs.mkdirSync(qlibBinDir, { recursive: true });
    csvDir = fs.mkdtempSync(path.join(qlibRootDir, 'csv_selected-'));

    const allAssetRows = await db.select().from(assets);
    const assetsBySymbol = new Map(allAssetRows.map((asset) => [normalizeSymbol(asset.symbol), asset]));
    const selectedAssets = selectedSymbols.map((symbol) => assetsBySymbol.get(symbol));
    const missingSymbols = selectedSymbols.filter((_symbol, index) => !selectedAssets[index]);
    if (missingSymbols.length > 0) {
      return res.status(400).json({ ok: false, error: `Emiten tidak dikenal: ${missingSymbols.join(', ')}.` });
    }
    const selectedAssetRows = selectedAssets.filter(
      (asset): asset is (typeof allAssetRows)[number] => asset !== undefined
    );
    const selectedAssetIds = selectedAssetRows.map((asset) => asset.id);
    const priceRows = selectedAssetIds.length
      ? await db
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
          sourceProvider: marketPrices.sourceProvider,
        })
        .from(marketPrices)
        .where(inArray(marketPrices.assetId, selectedAssetIds))
      : [];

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
        sourceProvider: string;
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
        sourceProvider: pr.sourceProvider || 'UNKNOWN_SOURCE',
      });
      pricesByAsset.set(pr.assetId, arr);
    }

    const barCountBySym: Array<{ symbol: string; bars: number }> = [];
    const sourceRows: Array<{ symbol: string; date: string; sourceProvider: string }> = [];
    let exportedFiles = 0;
    let totalRowsExported = 0;

    for (const a of selectedAssetRows) {
      const sym = normalizeSymbol(a.symbol);
      const bars = pricesByAsset.get(a.id);
      if (!sym || !bars || bars.length < 20) continue;

      bars.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
      const lines = ['symbol,date,open,high,low,close,volume,vwap,factor,change'];
      let prevClose: number | null = null;

      for (const b of bars) {
        if (!Number.isFinite(b.close) || b.close <= 0) continue;
        sourceRows.push({ symbol: sym, date: b.date, sourceProvider: b.sourceProvider });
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

      }
    }

    const exportedSymbols = new Set(barCountBySym.map((entry) => entry.symbol));
    const missingPriceSymbols = selectedSymbols.filter((symbol) => !exportedSymbols.has(symbol));
    if (missingPriceSymbols.length > 0) {
      return res.status(400).json({
        ok: false,
        error: `Data OHLCV minimal 20 bar tidak tersedia untuk: ${missingPriceSymbols.join(', ')}.`,
      });
    }

    barCountBySym.sort((a, b) => b.bars - a.bars || a.symbol.localeCompare(b.symbol));

    const csvExportMs = Math.round(performance.now() - startedAt);
    fs.rmSync(path.join(qlibBinDir, 'wealthrio_source_provenance.json'), { force: true });
    const dumpRes = await runQlibPython(
      'dump_bin',
      {
        qlibRootDir,
        csvDir,
        qlibBinDir,
        selectedSymbols,
        universeGroups: { idx_selected: selectedSymbols },
      },
      240_000
    );

    if (!dumpRes.ok) {
      return res.status(500).json(dumpRes);
    }

    const sourceProvenance = createQlibSourceProvenance(selectedSymbols, sourceRows);
    writeQlibSourceProvenance(qlibBinDir, sourceProvenance);
    return res.json({
      ...dumpRes,
      sourceProvenance,
      csvExportMs,
      exportedCsvFiles: exportedFiles,
      totalRowsExported,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjalankan konversi dump_bin.py.';
    return res.status(500).json({ ok: false, error: message });
  } finally {
    if (csvDir) {
      try {
        fs.rmSync(csvDir, { recursive: true, force: true });
      } catch (err) {
        console.warn(`[qlib] Gagal membersihkan direktori CSV sementara ${csvDir}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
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

    const selectedSymbols = parsed.data.selectedSymbols.map(normalizeSymbol);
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

    const qlibRootDir = getQlibRootDir();
    const result = await runQlibPython(
      'run_workflow',
      {
        qlibRootDir,
        ...parsed.data,
        selectedSymbols,
        stockMeta,
      },
      240_000
    );

    if (!result.ok) {
      return res.status(400).json(result);
    }

    const sourceProvenance = readQlibSourceProvenance(path.join(qlibRootDir, 'qlib_bin'));
    const resultSymbols = Array.isArray(parsed.data.selectedSymbols)
      ? parsed.data.selectedSymbols.map(normalizeSymbol)
      : [];
    const provenanceMatches =
      sourceProvenance !== null &&
      resultSymbols.length === sourceProvenance.selectedSymbols.length &&
      resultSymbols.every((symbol) => sourceProvenance.selectedSymbols.includes(symbol));
    const resultWithProvenance = {
      ...result,
      sourceProvenance: provenanceMatches ? sourceProvenance : null,
    };
    const runId = typeof result.runId === 'string' ? result.runId : '';
    if (/^[A-Za-z0-9_-]{4,120}$/.test(runId)) {
      const runsDir = path.join(qlibRootDir, 'runs');
      const runPath = path.join(runsDir, `${runId}.json`);
      if (fs.existsSync(runPath)) {
        const runFile = JSON.parse(fs.readFileSync(runPath, 'utf8')) as Record<string, unknown>;
        const tempPath = `${runPath}.tmp`;
        fs.writeFileSync(tempPath, JSON.stringify({ ...runFile, sourceProvenance: resultWithProvenance.sourceProvenance }, null, 2), {
          encoding: 'utf8',
          mode: 0o600,
        });
        fs.renameSync(tempPath, runPath);
      }
    }

    return res.json(resultWithProvenance);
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
