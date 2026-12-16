import fs from 'node:fs';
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
  errors?: string[];
  companyDataUpdated?: number;
}

export interface AutoRefreshStatus {
  configured: boolean;
  enabled: boolean;
  intervalMinutes: number;
  running: boolean;
  selectedSymbolsCount: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number | null;
  lastEngine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' | null;
  lastUpdatedSymbols: number;
  totalCatalogSymbols: number;
  fxRates: Record<string, number>;
  sources: Array<{ name: string; status: 'ACTIVE' | 'STANDBY' | 'DEGRADED' }>;
  recentRuns: AutoRefreshRunRecord[];
}

interface PythonCollectorPayload {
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

interface PersistedAutoRefreshConfig {
  enabled: boolean;
  intervalMinutes: number;
  symbols: string[];
  lastScheduledAt: string | null;
  recentRuns: AutoRefreshRunRecord[];
}

const DAILY_INTERVAL_MINUTES = 24 * 60;
const MAX_INTERVAL_MINUTES = DAILY_INTERVAL_MINUTES;
const AUTO_REFRESH_CONFIG_PATH = process.env.WEALTHRIO_DATA_DIR
  ? path.resolve(process.env.WEALTHRIO_DATA_DIR, 'market-auto-refresh.json')
  : path.resolve(process.cwd(), '.data', 'market-auto-refresh.json');

function normalizeRequestedSymbols(symbols: unknown): string[] {
  if (!Array.isArray(symbols)) return [];
  return [...new Set(
    symbols
      .filter((symbol): symbol is string => typeof symbol === 'string')
      .map((symbol) => symbol.trim().toUpperCase().replace(/\.JK$/i, ''))
      .filter((symbol) => /^[A-Z0-9]+$/.test(symbol))
  )].slice(0, 51);
}

async function isMarketFeedReachable(timeoutMs = 1500): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/%5EJKSE?range=5d&interval=1d',
      {
        headers: { Accept: 'application/json', 'User-Agent': 'WealthRio Desktop' },
        signal: controller.signal,
      }
    );
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export class MarketAutoRefreshScheduler {
  private enabled = false;
  private intervalMinutes = DAILY_INTERVAL_MINUTES;
  private selectedSymbols: string[] = [];
  private running = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  private initialized = false;
  private configured = false;
  private lastScheduledAt: string | null = null;
  private lastRunAt: string | null = null;
  private nextRunAt: string | null = null;
  private lastDurationMs: number | null = null;
  private lastEngine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' | null = null;
  private lastUpdatedSymbols = 0;
  private totalCatalogSymbols = 0;
  private latestFxRates: Record<string, number> = {};
  private activeSources: Array<{ name: string; status: 'ACTIVE' | 'STANDBY' | 'DEGRADED' }> = [
    { name: 'Emiten terpilih (maksimal 50)', status: 'STANDBY' },
    { name: 'Yahoo Finance IDX (.JK)', status: 'STANDBY' },
    { name: 'Yahoo Finance Fundamentals', status: 'STANDBY' },
    { name: 'Kurs valuta asing', status: 'STANDBY' },
  ];
  private recentRuns: AutoRefreshRunRecord[] = [];

  constructor(
    private readonly configPath = AUTO_REFRESH_CONFIG_PATH,
    private readonly marketFeedReachable = isMarketFeedReachable
  ) {}

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    let raw: string;
    try {
      raw = await fs.promises.readFile(this.configPath, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
      this.initialized = false;
      throw err;
    }

    const stored = JSON.parse(raw) as Partial<PersistedAutoRefreshConfig>;
    if (
      typeof stored.enabled !== 'boolean' ||
      typeof stored.intervalMinutes !== 'number' ||
      !Number.isFinite(stored.intervalMinutes)
    ) {
      this.initialized = false;
      throw new Error('Konfigurasi pembaruan pasar lokal tidak valid.');
    }
    this.configured = true;
    this.intervalMinutes = Math.max(5, Math.min(MAX_INTERVAL_MINUTES, Math.round(stored.intervalMinutes)));
    this.selectedSymbols = normalizeRequestedSymbols(stored.symbols);
    this.enabled = stored.enabled && this.selectedSymbols.length > 0;
    this.lastScheduledAt = typeof stored.lastScheduledAt === 'string' ? stored.lastScheduledAt : null;
    this.recentRuns = Array.isArray(stored.recentRuns)
      ? stored.recentRuns.filter((run): run is AutoRefreshRunRecord => this.isRunRecord(run)).slice(0, 15)
      : [];
    const lastRun = this.recentRuns[0];
    this.lastRunAt = lastRun?.finishedAt ?? null;
    this.lastDurationMs = lastRun?.durationMs ?? null;
    this.lastEngine = lastRun?.engine ?? null;
    this.lastUpdatedSymbols = lastRun?.updatedSymbols ?? 0;
    if (this.enabled) {
      this.scheduleTimer();
      const lastScheduledMs = this.lastScheduledAt ? Date.parse(this.lastScheduledAt) : 0;
      if (!Number.isFinite(lastScheduledMs) || Date.now() - lastScheduledMs >= this.intervalMinutes * 60_000) {
        this.lastScheduledAt = new Date().toISOString();
        await this.persistConfig();
        void this.triggerRefresh('STARTUP');
      }
    }
  }

  start(intervalMinutes = DAILY_INTERVAL_MINUTES, symbols: string[] = []) {
    this.configured = true;
    this.intervalMinutes = Math.max(5, Math.min(MAX_INTERVAL_MINUTES, Math.round(intervalMinutes)));
    this.selectedSymbols = normalizeRequestedSymbols(symbols);
    this.enabled = this.selectedSymbols.length > 0;
    void this.persistConfig().catch((err) => {
      console.error('Gagal menyimpan konfigurasi pembaruan pasar:', err instanceof Error ? err.message : err);
    });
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

  dispose() {
    this.stop();
  }

  async updateConfig(opts: { enabled?: boolean; intervalMinutes?: number; symbols?: string[] }) {
    const previous = {
      enabled: this.enabled,
      intervalMinutes: this.intervalMinutes,
      selectedSymbols: this.selectedSymbols,
      configured: this.configured,
    };
    if (typeof opts.intervalMinutes === 'number' && Number.isFinite(opts.intervalMinutes)) {
      this.intervalMinutes = Math.max(5, Math.min(MAX_INTERVAL_MINUTES, Math.round(opts.intervalMinutes)));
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
    this.configured = true;
    try {
      await this.persistConfig();
    } catch (err) {
      this.enabled = previous.enabled;
      this.intervalMinutes = previous.intervalMinutes;
      this.selectedSymbols = previous.selectedSymbols;
      this.configured = previous.configured;
      throw err;
    }
    if (this.enabled) {
      this.scheduleTimer();
    } else {
      this.stop();
    }
    return this.getStatus();
  }

  private isRunRecord(value: unknown): value is AutoRefreshRunRecord {
    if (!value || typeof value !== 'object') return false;
    const run = value as Partial<AutoRefreshRunRecord>;
    return (
      typeof run.runId === 'string' &&
      typeof run.startedAt === 'string' &&
      typeof run.finishedAt === 'string' &&
      typeof run.durationMs === 'number' &&
      (run.trigger === 'STARTUP' || run.trigger === 'SCHEDULED' || run.trigger === 'MANUAL') &&
      (run.engine === 'PYTHON_MULTI_SOURCE' || run.engine === 'TS_PROVIDER_FALLBACK') &&
      (run.status === 'SUCCESS' || run.status === 'PARTIAL' || run.status === 'FAILED') &&
      typeof run.requestedSymbols === 'number' &&
      typeof run.updatedSymbols === 'number' &&
      Array.isArray(run.sources) &&
      typeof run.message === 'string'
    );
  }

  private async persistConfig(): Promise<void> {
    const payload: PersistedAutoRefreshConfig = {
      enabled: this.enabled,
      intervalMinutes: this.intervalMinutes,
      symbols: this.selectedSymbols,
      lastScheduledAt: this.lastScheduledAt,
      recentRuns: this.recentRuns.slice(0, 15),
    };
    await fs.promises.mkdir(path.dirname(this.configPath), { recursive: true });
    const tmp = `${this.configPath}.${process.pid}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(payload), 'utf8');
    await fs.promises.rename(tmp, this.configPath);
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
      configured: this.configured,
      enabled: this.enabled,
      intervalMinutes: this.intervalMinutes,
      running: this.running,
      lastRunAt: this.lastRunAt,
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
    if (!this.configured) {
      this.configured = true;
      this.enabled = true;
      this.intervalMinutes = DAILY_INTERVAL_MINUTES;
    }
    await this.persistConfig();
    if (this.enabled) this.scheduleTimer();

    this.running = true;
    const startedAt = new Date().toISOString();
    const startMs = Date.now();
    const runId = `autorefresh-${startMs}`;
    const errors: string[] = [];

    try {
      if (trigger !== 'MANUAL') {
        this.lastScheduledAt = startedAt;
        await this.persistConfig();
      }
      if (!(await this.marketFeedReachable())) {
        const message = 'Tidak ada koneksi ke sumber pasar; cache lokal terakhir dipertahankan tanpa perubahan.';
        const record: AutoRefreshRunRecord = {
          runId,
          startedAt,
          finishedAt: new Date().toISOString(),
          durationMs: Date.now() - startMs,
          trigger,
          engine: 'PYTHON_MULTI_SOURCE',
          status: 'FAILED',
          requestedSymbols: requestedSymbols.length,
          updatedSymbols: 0,
          usdIdr: this.latestFxRates.USD_IDR ?? null,
          sources: [],
          errors: [message],
          message,
        };
        this.activeSources = [
          { name: 'Cache lokal BEI (read-only)', status: 'ACTIVE' },
          { name: 'Yahoo Finance IDX (.JK)', status: 'DEGRADED' },
          { name: 'Yahoo Finance Fundamentals', status: 'DEGRADED' },
        ];
        this.lastRunAt = record.finishedAt;
        this.lastDurationMs = record.durationMs;
        this.lastEngine = record.engine;
        this.lastUpdatedSymbols = 0;
        this.recentRuns = [record, ...this.recentRuns].slice(0, 15);
        await this.persistConfig();
        return record;
      }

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
      let companyDataUpdated = 0;
      let usdIdr: number | null = null;
      let engine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' = 'PYTHON_MULTI_SOURCE';
      let sourcesUsed: string[] = [];

      try {
        const pyPayload = await this.runPythonCollector(targetSymbols, opts?.range ?? '1mo');
        if (typeof pyPayload.stats?.quotesFailed === 'number' && pyPayload.stats.quotesFailed > 0) {
          errors.push(`${pyPayload.stats.quotesFailed} emiten gagal mengambil harga.`);
        }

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

          const bars = q.bars ?? [];
          if (bars.length > 0) {
            for (const b of bars.slice(-30)) {
              batchedPriceRows.push({
                assetId: asset.id,
                priceDate: b.date,
                open: b.open.toFixed(4),
                high: b.high.toFixed(4),
                low: b.low.toFixed(4),
                close: b.close.toFixed(4),
                adjClose: b.adjClose.toFixed(4),
                volume: String(Math.round(b.volume)),
                tradingValue: (b.close * b.volume).toFixed(2),
                sourceProvider: 'YAHOO_IDX',
              });
            }
          }

          if (q.price && q.price > 0) {
            const shares = Number(asset.sharesOutstanding ?? 0);
            const statDate = q.latestDate ?? new Date().toISOString().slice(0, 10);
            batchedStatRows.push({
              assetId: asset.id,
              statDate,
              marketCap: shares > 0 ? (q.price * shares).toFixed(2) : null,
              avgVolume30d: String(Math.round(q.avgVolume30d ?? q.latestVolume ?? 0)),
              high52w: q.high52w ? q.high52w.toFixed(4) : null,
              low52w: q.low52w ? q.low52w.toFixed(4) : null,
              sourceProvider: 'YAHOO_IDX',
            });
          }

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

        if (updatedCount > 0) sourcesUsed.push('Yahoo Finance IDX (.JK) OHLCV');
        if (usdIdr) sourcesUsed.push('FX rate from multi-source collector');
      } catch (pyErr) {
        // Fallback to native TypeScript DataSynchronizationService
        engine = 'TS_PROVIDER_FALLBACK';
        errors.push(`Python collector: ${pyErr instanceof Error ? pyErr.message : String(pyErr)}`);
        const svc = new DataSynchronizationService();
        const tsRes = await svc.syncLivePrices(targetSymbols, { syncFinancials: false });
        const updatedSet = new Set(tsRes.updatedSymbols);
        updatedCount = targetSymbols.filter((symbol) => updatedSet.has(symbol)).length;
        errors.push(...tsRes.errors);
        if (updatedCount > 0) sourcesUsed.push('Yahoo Finance IDX (.JK) OHLCV');
        console.warn('Python collector fallback:', pyErr instanceof Error ? pyErr.message : pyErr);
      }

      const financialSync = await new DataSynchronizationService().syncCatalogFinancials(targetSymbols, {
        force: true,
      });
      companyDataUpdated = financialSync.updated;
      errors.push(...financialSync.errors);
      if (companyDataUpdated > 0 || financialSync.failed > 0) {
        sourcesUsed.push('Yahoo Finance annual fundamentals');
      }
      this.activeSources = [
        {
          name: `Harga emiten terpilih (${updatedCount}/${targetSymbols.length})`,
          status: updatedCount > 0 ? 'ACTIVE' : 'DEGRADED',
        },
        {
          name: 'Yahoo Finance Fundamentals',
          status: companyDataUpdated > 0 ? 'ACTIVE' : financialSync.failed > 0 ? 'DEGRADED' : 'STANDBY',
        },
        { name: 'Kurs USD/IDR', status: usdIdr ? 'ACTIVE' : 'STANDBY' },
      ];

      const finishedAt = new Date().toISOString();
      const durationMs = Date.now() - startMs;
      const status: 'SUCCESS' | 'PARTIAL' | 'FAILED' =
        updatedCount >= Math.max(1, Math.floor(targetSymbols.length * 0.6)) && errors.length === 0
          ? 'SUCCESS'
          : updatedCount > 0 || companyDataUpdated > 0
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
        errors,
        companyDataUpdated,
        message:
          updatedCount > 0 || companyDataUpdated > 0
            ? `${updatedCount}/${targetSymbols.length} emiten BEI diperbarui; ${companyDataUpdated} laporan fundamental perusahaan diperbarui (${(durationMs / 1000).toFixed(1)} dtk).${errors.length > 0 ? ` ${errors.length} sumber/record gagal; data terakhir tetap dipertahankan.` : ''}`
            : `Pembaruan gagal; cache lokal terakhir dipertahankan.${errors.length > 0 ? ` ${errors.length} sumber/record gagal.` : ''}`,
      };

      this.lastRunAt = finishedAt;
      this.lastDurationMs = durationMs;
      this.lastEngine = engine;
      this.lastUpdatedSymbols = updatedCount;
      this.recentRuns = [record, ...this.recentRuns].slice(0, 15);
      await this.persistConfig();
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
