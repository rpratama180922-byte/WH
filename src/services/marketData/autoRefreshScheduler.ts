import { spawn } from 'node:child_process';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  assets,
  fxRates,
  marketPrices,
  marketStatistics,
  dataSyncJobs,
  dataSyncLogs,
} from '../../db/schema.ts';
import {
  DataSynchronizationService,
  ensureMarketMasterSeeded,
} from './syncService.ts';
import { DataValidationService } from './validation.ts';
import { domainEventBus } from '../../server/services/domainEventBus.ts';

export interface AutoRefreshRunRecord {
  runId: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  trigger: 'STARTUP' | 'SCHEDULED' | 'MANUAL';
  engine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK';
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  requestedSymbols: number;
  updatedSymbols: number;
  usdIdr: number | null;
  sources: string[];
  message: string;
}

export interface AutoRefreshStatus {
  enabled: boolean;
  intervalMinutes: number;
  running: boolean;
  selectedSymbolsCount: number;
  lastRunAt: string | null;
  lastSuccessfulSyncAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number | null;
  lastEngine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' | null;
  lastUpdatedSymbols: number;
  totalCatalogSymbols: number;
  fxRates: Record<string, number>;
  sources: Array<{ name: string; status: 'ACTIVE' | 'STANDBY' | 'DEGRADED' }>;
  recentRuns: AutoRefreshRunRecord[];
}

export interface PythonCollectorPayload {
  collectedAt?: string;
  durationMs?: number;
  sources?: string[];
  stats?: {
    requestedSymbols?: number;
    quotesOk?: number;
    quotesFailed?: number;
    fundamentalsOk?: number;
  };
  fx?: {
    usdIdr?: number;
    rates?: Record<string, number>;
    crossSourceSpreadPct?: number;
  };
  quotes?: Record<
    string,
    {
      ok: boolean;
      symbol: string;
      price?: number;
      prevClose?: number;
      high52w?: number;
      low52w?: number;
      avgVolume30d?: number;
      latestVolume?: number;
      latestDate?: string;
      bars?: Array<{
        date: string;
        open: number;
        high: number;
        low: number;
        close: number;
        adjClose: number;
        volume: number;
      }>;
    }
  >;
}

function normalizeRequestedSymbols(symbols: unknown): string[] {
  if (!Array.isArray(symbols)) return [];
  return [...new Set(
    symbols
      .filter((symbol): symbol is string => typeof symbol === 'string')
      .map((symbol) => symbol.trim().toUpperCase().replace(/\.JK$/i, ''))
      .filter((symbol) => /^[A-Z0-9]+$/.test(symbol))
  )].slice(0, 51);
}

export class MarketAutoRefreshScheduler {
  constructor(
    private readonly pythonCollector?: (
      symbols: string[],
      range: string
    ) => Promise<PythonCollectorPayload>
  ) {}

  private enabled = false;
  private intervalMinutes = 15;
  private selectedSymbols: string[] = [];
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastRunAt: string | null = null;
  private nextRunAt: string | null = null;
  private lastDurationMs: number | null = null;
  private lastEngine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' | null = null;
  private lastUpdatedSymbols = 0;
  private lastSuccessfulSyncAt: string | null = null;
  private totalCatalogSymbols = 0;
  private latestFxRates: Record<string, number> = {};
  private activeSources: Array<{ name: string; status: 'ACTIVE' | 'STANDBY' | 'DEGRADED' }> = [
    { name: 'Emiten pilihan (maksimal 50)', status: 'STANDBY' },
    { name: 'Yahoo Finance IDX (.JK)', status: 'STANDBY' },
    { name: 'Yahoo Finance Fundamentals', status: 'STANDBY' },
    { name: 'Frankfurter ECB FX', status: 'STANDBY' },
    { name: 'Open ExchangeRate API', status: 'STANDBY' },
  ];
  private recentRuns: AutoRefreshRunRecord[] = [];

  start(intervalMinutes = 15, symbols: string[] = []) {
    this.intervalMinutes = Math.max(5, Math.min(240, Math.round(intervalMinutes)));
    this.selectedSymbols = normalizeRequestedSymbols(symbols);
    this.enabled = this.selectedSymbols.length > 0;
    this.scheduleTimer();
  }

  stop() {
    this.enabled = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.nextRunAt = null;
  }

  updateConfig(opts: { enabled?: boolean; intervalMinutes?: number; symbols?: string[] }) {
    if (typeof opts.intervalMinutes === 'number' && Number.isFinite(opts.intervalMinutes)) {
      this.intervalMinutes = Math.max(5, Math.min(240, Math.round(opts.intervalMinutes)));
    }
    if (opts.symbols) {
      this.selectedSymbols = normalizeRequestedSymbols(opts.symbols);
      if (this.selectedSymbols.length === 0) {
        this.enabled = false;
      }
    }
    if (typeof opts.enabled === 'boolean') {
      if (opts.enabled && this.selectedSymbols.length === 0) {
        throw new Error('Pilih 1–50 emiten sebelum mengaktifkan jadwal pembaruan.');
      }
      this.enabled = opts.enabled;
    }
    if (this.enabled) {
      this.scheduleTimer();
    } else {
      this.stop();
    }
    return this.getStatus();
  }

  private scheduleTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (!this.enabled) {
      this.nextRunAt = null;
      return;
    }
    const ms = this.intervalMinutes * 60_000;
    this.nextRunAt = new Date(Date.now() + ms).toISOString();
    this.timer = setInterval(() => {
      this.nextRunAt = new Date(Date.now() + ms).toISOString();
      void this.triggerRefresh('SCHEDULED');
    }, ms);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  async getStatus(): Promise<AutoRefreshStatus> {
    const [lastSuccessfulJob] = await db
      .select({ finishedAt: dataSyncJobs.finishedAt })
      .from(dataSyncJobs)
      .where(eq(dataSyncJobs.status, 'SUCCESS'))
      .orderBy(sql`${dataSyncJobs.finishedAt} DESC`)
      .limit(1);
    this.lastSuccessfulSyncAt = lastSuccessfulJob?.finishedAt?.toISOString() ?? null;

    if (this.totalCatalogSymbols === 0) {
      try {
        await ensureMarketMasterSeeded();
        const rows = await db.select({ id: assets.id }).from(assets);
        this.totalCatalogSymbols = rows.length;
      } catch {
        // ignore
      }
    }
    return {
      enabled: this.enabled,
      intervalMinutes: this.intervalMinutes,
      running: this.running,
      lastRunAt: this.lastRunAt,
      lastSuccessfulSyncAt: this.lastSuccessfulSyncAt,
      nextRunAt: this.enabled ? this.nextRunAt : null,
      lastDurationMs: this.lastDurationMs,
      lastEngine: this.lastEngine,
      lastUpdatedSymbols: this.lastUpdatedSymbols,
      totalCatalogSymbols: this.totalCatalogSymbols,
      selectedSymbolsCount: this.selectedSymbols.length,
      fxRates: this.latestFxRates,
      sources: this.activeSources,
      recentRuns: this.recentRuns.slice(0, 10),
    };
  }

  private runPythonCollector(symbols: string[], range = '1mo'): Promise<PythonCollectorPayload> {
    if (this.pythonCollector) {
      return this.pythonCollector(symbols, range);
    }

    return new Promise((resolve, reject) => {
      if (symbols.length === 0 || symbols.length > 50) {
        reject(new Error('Kolektor multi-sumber hanya menerima 1–50 emiten pilihan.'));
        return;
      }
      const pyDir = process.env.WEALTHRIO_PYTHON_DIR
        ? path.resolve(process.env.WEALTHRIO_PYTHON_DIR)
        : path.resolve(process.cwd(), 'python');
      const scriptPath = path.join(pyDir, 'idx_multi_source_fetcher.py');
      const pyBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
      const args = [scriptPath];
      args.push('--symbols', symbols.join(','));
      args.push('--range', range, '--bars', '--workers', '10');
      const child = spawn(pyBin, args, {
        cwd: process.cwd(),
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error('Python multi-source collector timeout (45s)'));
      }, 45_000);

      child.stdout.on('data', (chunk: Buffer) => {
        stdout += chunk.toString('utf-8');
      });
      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString('utf-8');
      });
      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          reject(new Error(`Python collector exited with code ${code}: ${stderr.slice(0, 200)}`));
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim()) as PythonCollectorPayload;
          resolve(parsed);
        } catch (err) {
          reject(
            new Error(
              `Gagal mengurai output JSON kolektor Python: ${err instanceof Error ? err.message : String(err)}`
            )
          );
        }
      });
    });
  }

  async triggerRefresh(
    trigger: 'STARTUP' | 'SCHEDULED' | 'MANUAL' = 'MANUAL',
    opts?: { symbols?: string[]; range?: string }
  ): Promise<AutoRefreshRunRecord> {
    if (this.running) {
      return (
        this.recentRuns[0] ?? {
          runId: `run-${Date.now()}`,
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
          durationMs: 0,
          trigger,
          engine: this.lastEngine ?? 'PYTHON_MULTI_SOURCE',
          status: 'PARTIAL',
          requestedSymbols: 0,
          updatedSymbols: 0,
          usdIdr: this.latestFxRates.USD_IDR ?? null,
          sources: [],
          message: 'Pembaruan otomatis sedang berjalan.',
        }
      );
    }

    const requestedSymbols = normalizeRequestedSymbols(opts?.symbols ?? this.selectedSymbols);
    if (requestedSymbols.length === 0 || requestedSymbols.length > 50) {
      const now = new Date().toISOString();
      const record: AutoRefreshRunRecord = {
        runId: `autorefresh-${Date.now()}`,
        startedAt: now,
        finishedAt: now,
        durationMs: 0,
        trigger,
        engine: this.lastEngine ?? 'PYTHON_MULTI_SOURCE',
        status: 'FAILED',
        requestedSymbols: requestedSymbols.length,
        updatedSymbols: 0,
        usdIdr: this.latestFxRates.USD_IDR ?? null,
        sources: [],
        message: 'Pilih 1–50 emiten secara manual sebelum menjalankan pembaruan.',
      };
      this.lastRunAt = now;
      this.lastDurationMs = 0;
      this.recentRuns.unshift(record);
      this.recentRuns = this.recentRuns.slice(0, 20);
      return record;
    }
    this.selectedSymbols = requestedSymbols;

    this.running = true;
    const startedAt = new Date().toISOString();
    const startMs = Date.now();
    const runId = `autorefresh-${startMs}`;

    try {
      await ensureMarketMasterSeeded();
      const allAssets = await db.select().from(assets);
      this.totalCatalogSymbols = allAssets.length;
      const assetBySymbol = new Map(allAssets.map((a) => [a.symbol, a]));

      const targetSymbols = requestedSymbols
        .map((symbol) => symbol.replace(/\.JK$/i, ''))
        .filter((symbol) => assetBySymbol.has(symbol));
      if (targetSymbols.length !== requestedSymbols.length) {
        throw new Error('Sebagian emiten pilihan tidak ditemukan di katalog BEI.');
      }

      let updatedCount = 0;
      let usdIdr: number | null = null;
      let engine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' = 'PYTHON_MULTI_SOURCE';
      let sourcesUsed: string[] = [];

      try {
        const pyPayload = await this.runPythonCollector(targetSymbols, opts?.range ?? '1mo');
        sourcesUsed = pyPayload.sources ?? ['Yahoo Finance IDX (.JK)', 'Frankfurter ECB FX'];

        // 1. Upsert multi-source FX rates
        if (pyPayload.fx?.usdIdr && pyPayload.fx.usdIdr > 1000) {
          usdIdr = pyPayload.fx.usdIdr;
          this.latestFxRates = pyPayload.fx.rates ?? { USD_IDR: usdIdr };
          const today = new Date().toISOString().slice(0, 10);
          await db
            .insert(fxRates)
            .values({
              baseCurrency: 'USD',
              quoteCurrency: 'IDR',
              rateDate: today,
              rate: usdIdr.toFixed(6),
              sourceProvider: 'PYTHON_MULTI_SOURCE',
            })
            .onConflictDoUpdate({
              target: [fxRates.baseCurrency, fxRates.quoteCurrency, fxRates.rateDate],
              set: {
                rate: sql`excluded.rate`,
                sourceProvider: sql`excluded.source_provider`,
              },
            });
        }

        // 2. Batch upsert prices and 52-week statistics for the selected issuers.
        const quotes = pyPayload.quotes ?? {};
        const batchedPriceRows: Array<{
          assetId: string;
          priceDate: string;
          open: string;
          high: string;
          low: string;
          close: string;
          adjClose: string;
          volume: string;
          tradingValue: string;
          sourceProvider: string;
        }> = [];
        const batchedStatRows: Array<{
          assetId: string;
          statDate: string;
          marketCap: string | null;
          avgVolume30d: string;
          high52w: string | null;
          low52w: string | null;
          sourceProvider: string;
        }> = [];

        for (const [sym, q] of Object.entries(quotes)) {
          if (!q?.ok) continue;
          const asset = assetBySymbol.get(sym);
          if (!asset) continue;

          const validation = DataValidationService.validateBars(
            (q.bars ?? []).map((bar) => ({
              symbol: sym,
              priceDate: bar.date,
              open: bar.open,
              high: bar.high,
              low: bar.low,
              close: bar.close,
              adjClose: bar.adjClose,
              volume: bar.volume,
              tradingValue: bar.close * bar.volume,
              sourceProvider: 'YAHOO_IDX',
            }))
          );
          if (validation.validBars.length === 0) continue;

          const validBars = validation.validBars.slice(-30);
          for (const bar of validBars) {
            batchedPriceRows.push({
              assetId: asset.id,
              priceDate: bar.priceDate,
              open: bar.open.toFixed(4),
              high: bar.high.toFixed(4),
              low: bar.low.toFixed(4),
              close: bar.close.toFixed(4),
              adjClose: bar.adjClose.toFixed(4),
              volume: String(Math.round(bar.volume)),
              tradingValue: bar.tradingValue.toFixed(2),
              sourceProvider: 'YAHOO_IDX',
            });
          }

          const latestBar = validBars[validBars.length - 1];
          const currentPrice =
            typeof q.price === 'number' && Number.isFinite(q.price) && q.price > 0
              ? q.price
              : latestBar.close;
          const shares = Number(asset.sharesOutstanding ?? 0);
          const recent30 = validation.validBars.slice(-30);
          const high52w = Math.max(...validation.validBars.slice(-252).map((bar) => bar.high));
          const low52w = Math.min(...validation.validBars.slice(-252).map((bar) => bar.low));
          const averageVolume =
            typeof q.avgVolume30d === 'number' && Number.isFinite(q.avgVolume30d) && q.avgVolume30d >= 0
              ? q.avgVolume30d
              : recent30.reduce((sum, bar) => sum + bar.volume, 0) / recent30.length;
          batchedStatRows.push({
            assetId: asset.id,
            statDate: latestBar.priceDate,
            marketCap: shares > 0 ? (currentPrice * shares).toFixed(2) : null,
            avgVolume30d: String(Math.round(averageVolume)),
            high52w:
              typeof q.high52w === 'number' && Number.isFinite(q.high52w) && q.high52w > 0
                ? q.high52w.toFixed(4)
                : high52w.toFixed(4),
            low52w:
              typeof q.low52w === 'number' && Number.isFinite(q.low52w) && q.low52w > 0
                ? q.low52w.toFixed(4)
                : low52w.toFixed(4),
            sourceProvider: 'YAHOO_IDX',
          });

          updatedCount++;
        }

        if (batchedPriceRows.length > 0) {
          await db
            .insert(marketPrices)
            .values(batchedPriceRows)
            .onConflictDoUpdate({
              target: [marketPrices.assetId, marketPrices.priceDate],
              set: {
                open: sql`excluded.open`,
                high: sql`excluded.high`,
                low: sql`excluded.low`,
                close: sql`excluded.close`,
                adjClose: sql`excluded.adj_close`,
                volume: sql`excluded.volume`,
                tradingValue: sql`excluded.trading_value`,
                sourceProvider: sql`excluded.source_provider`,
                fetchedAt: new Date(),
              },
            });
        }

        if (batchedStatRows.length > 0) {
          await db
            .insert(marketStatistics)
            .values(batchedStatRows)
            .onConflictDoUpdate({
              target: [marketStatistics.assetId, marketStatistics.statDate],
              set: {
                marketCap: sql`excluded.market_cap`,
                avgVolume30d: sql`excluded.avg_volume_30d`,
                high52w: sql`excluded.high_52w`,
                low52w: sql`excluded.low_52w`,
                sourceProvider: sql`excluded.source_provider`,
              },
            });
        }

        this.activeSources = [
          { name: `Emiten pilihan (${targetSymbols.length}/50)`, status: updatedCount > 0 ? 'ACTIVE' : 'STANDBY' },
          { name: 'Yahoo Finance IDX (.JK)', status: updatedCount > 0 ? 'ACTIVE' : 'DEGRADED' },
          { name: 'Yahoo Finance Fundamentals', status: 'ACTIVE' },
          { name: 'Frankfurter ECB FX', status: usdIdr ? 'ACTIVE' : 'STANDBY' },
          { name: 'Open ExchangeRate API', status: usdIdr ? 'ACTIVE' : 'STANDBY' },
        ];
      } catch (pyErr) {
        // Fallback to native TypeScript DataSynchronizationService
        engine = 'TS_PROVIDER_FALLBACK';
        sourcesUsed = ['Yahoo Finance IDX Feed (Node Fallback)'];
        const svc = new DataSynchronizationService();
        const tsRes = await svc.syncLivePrices(targetSymbols);
        updatedCount = tsRes.updatedSymbols.length;
        this.activeSources = [
          { name: 'Yahoo Finance IDX (.JK)', status: updatedCount > 0 ? 'ACTIVE' : 'DEGRADED' },
          { name: 'Kolektor Python Multi-Sumber', status: 'STANDBY' },
        ];
        console.warn('Python collector fallback:', pyErr instanceof Error ? pyErr.message : pyErr);
      }

      const finishedAt = new Date().toISOString();
      const durationMs = Date.now() - startMs;
      const status: 'SUCCESS' | 'PARTIAL' | 'FAILED' =
        updatedCount >= Math.max(1, Math.floor(targetSymbols.length * 0.6))
          ? 'SUCCESS'
          : updatedCount > 0
            ? 'PARTIAL'
            : 'FAILED';

      const record: AutoRefreshRunRecord = {
        runId,
        startedAt,
        finishedAt,
        durationMs,
        trigger,
        engine,
        status,
        requestedSymbols: targetSymbols.length,
        updatedSymbols: updatedCount,
        usdIdr,
        sources: sourcesUsed,
        message:
          updatedCount > 0
            ? `${updatedCount} dari ${targetSymbols.length} emiten BEI berhasil diperbarui (${(durationMs / 1000).toFixed(1)} dtk).`
            : 'Pembaruan berjalan dengan data cadangan karena sumber eksternal tidak merespons.',
      };

      this.lastRunAt = finishedAt;
      if (status === 'SUCCESS') {
        this.lastSuccessfulSyncAt = finishedAt;
      }
      this.lastDurationMs = durationMs;
      this.lastEngine = engine;
      this.lastUpdatedSymbols = updatedCount;
      this.recentRuns = [record, ...this.recentRuns].slice(0, 15);
      if (this.enabled) {
        this.nextRunAt = new Date(Date.now() + this.intervalMinutes * 60_000).toISOString();
      }

      // Log into dataSyncJobs / dataSyncLogs for Data Intelligence Center traceability
      try {
        const [job] = await db
          .insert(dataSyncJobs)
          .values({
            providerCode: engine === 'PYTHON_MULTI_SOURCE' ? 'PYTHON_MULTI_SOURCE' : 'YAHOO_IDX',
            jobType: `AUTO_REFRESH_${trigger}`,
            status,
            recordsProcessed: updatedCount,
            recordsRejected: Math.max(0, targetSymbols.length - updatedCount),
            errorSummary: status === 'SUCCESS' ? null : record.message,
            finishedAt: new Date(finishedAt),
          })
          .returning();
        if (job) {
          await db.insert(dataSyncLogs).values({
            jobId: job.id,
            level: status === 'FAILED' ? 'WARN' : 'INFO',
            symbol: null,
            message: `[${engine}] ${record.message}`,
          });
        }
      } catch {
        // non-blocking telemetry
      }

      void domainEventBus.publish({
        eventName: 'MarketPriceUpdated',
        entityType: 'MARKET_CATALOG',
        entityId: runId,
        sourceModule: 'autoRefreshScheduler',
        payload: {
          source: engine,
          updatedSymbols: updatedCount,
          usdIdr,
          syncedAt: finishedAt,
        },
        persistAudit: false,
      });

      return record;
    } finally {
      this.running = false;
    }
  }
}

export const marketAutoRefreshScheduler = new MarketAutoRefreshScheduler();
