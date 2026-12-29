import { GoogleGenAI } from '@google/genai';
import { Router } from 'express';
import { desc, sql } from 'drizzle-orm';
import { db, getDatabaseRuntimeStatus, pool } from '../../db/index.ts';
import { dataProviders, dataSyncJobs } from '../../db/schema.ts';
import { resolveGeminiPrimaryModel, resolveGeminiThinkingLevel } from '../services/geminiModel.ts';
import { generateTextWithActiveAI, getPublicAiStatus } from '../services/aiProviderService.ts';
import { YahooFinanceIDXProvider, EconomicDataProvider } from '../../services/marketData/providers.ts';
import { getRealtimeClientCount } from '../services/portfolioAlertEngine.ts';
import { checkPythonQuantHealth, execPythonJsonScript, getCachedPythonQuantHealth } from '../services/pythonQuantRunner.ts';

export const healthRouter = Router();

const SYSTEM_HEALTH_CACHE_TTL_MS = 5_000;
let cachedSystemHealth: { payload: Record<string, unknown>; expiresAt: number } | null = null;

async function getPythonStatusBounded(timeoutMs = 2_500) {
  const cached = getCachedPythonQuantHealth();
  if (cached && cached.available && cached.modulesAvailable) {
    return cached;
  }
  const probePromise = checkPythonQuantHealth().catch(() => null);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
    timer.unref?.();
  });
  try {
    const result = await Promise.race([probePromise, timeoutPromise]);
    if (result) return result;
    return (
      cached ?? {
        available: false,
        version: null,
        executable: 'python3',
        modulesAvailable: false,
      }
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getValidGeminiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

async function probeGeminiLive(apiKey: string): Promise<{ reachable: boolean; model: string; error: string | null }> {
  const modelName = resolveGeminiPrimaryModel();
  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 12_000,
        headers: { 'User-Agent': 'WealthRio-Web/1.7.17' },
      },
    });
    const resp = await ai.models.generateContent({
      model: modelName,
      contents: 'Reply with OK',
      config: {
        thinkingConfig: {
          thinkingLevel: resolveGeminiThinkingLevel(modelName),
        },
      },
    });
    return { reachable: Boolean(resp.text?.trim()), model: modelName, error: null };
  } catch (err) {
    return {
      reachable: false,
      model: modelName,
      error: err instanceof Error ? err.message : 'Gemini probe failed',
    };
  }
}

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'WealthRio',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/health/db', async (_req, res) => {
  const startedAt = performance.now();
  try {
    const status = await getDatabaseRuntimeStatus();
    await pool.query('SELECT 1 AS ok');
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    res.json({
      connected: true,
      mode: status.mode,
      isMock: status.isMock,
      engine: status.engineLabel,
      fallbackReason: status.fallbackReason,
      latencyMs,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Database connectivity check failed:', err instanceof Error ? err.message : err);
    res.status(503).json({
      success: false,
      connected: false,
      mode: 'OFFLINE',
      isMock: false,
      engine: 'Database Offline',
      error: 'DATABASE_UNAVAILABLE',
      message: 'Koneksi database tidak tersedia.',
      errorDetail: { code: 'DATABASE_UNAVAILABLE', message: 'Koneksi database tidak tersedia.', details: null },
      checkedAt: new Date().toISOString(),
    });
  }
});

healthRouter.get('/runtime/health', async (req, res) => {
  const startedAt = performance.now();
  const shouldProbeGemini = req.query.probe === '1' || req.query.probe === 'true';
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

  try {
    const measure = async <T>(run: () => Promise<T>): Promise<{ value: T; durationMs: number }> => {
      const start = performance.now();
      const value = await run();
      return { value, durationMs: performance.now() - start };
    };
    const [dbCheck, pythonCheck] = await Promise.all([
      measure(() => getDatabaseRuntimeStatus()),
      measure(() => checkPythonQuantHealth(forceRefresh)),
    ]);
    const dbStatus = dbCheck.value;
    const pythonStatus = pythonCheck.value;

    let dbReachable = true;
    const dbPingStartedAt = performance.now();
    try {
      await pool.query('SELECT 1 AS ok');
    } catch {
      dbReachable = false;
    }
    const dbPingDurationMs = performance.now() - dbPingStartedAt;

    const geminiKey = getValidGeminiKey();
    const geminiCredentialsConfigured = Boolean(geminiKey);
    const geminiProbe = shouldProbeGemini && geminiKey ? await probeGeminiLive(geminiKey) : null;
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    res.setHeader(
      'Server-Timing',
      `python;dur=${pythonCheck.durationMs.toFixed(1)}, db;dur=${(dbCheck.durationMs + dbPingDurationMs).toFixed(1)}, app;dur=${latencyMs}`
    );

    const healthy = dbReachable && pythonStatus.available && pythonStatus.modulesAvailable;
    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      checkedAt: new Date().toISOString(),
      latencyMs,
      environment: process.env.NODE_ENV || 'development',
      processRunning: true,
      uptimeSec: Math.round(process.uptime()),
      pythonRuntimeAvailable: pythonStatus.available,
      pythonConfiguredBin: pythonStatus.configuredBin,
      pythonExecutable: pythonStatus.executable,
      pythonVersion: pythonStatus.version,
      pythonLatencyMs: pythonStatus.latencyMs,
      pythonStartupLatencyMs: pythonStatus.startupLatencyMs,
      pythonProbeMode: pythonStatus.probeMode,
      pythonProbeDeferred: pythonStatus.probeDeferred,
      pythonCheckRequestMs: Math.max(1, Math.round(pythonCheck.durationMs)),
      pythonError: pythonStatus.error,
      quantEngineModulesAvailable: pythonStatus.modulesAvailable,
      physicsEngineReady: pythonStatus.physicsReady,
      quantCheckedModules: pythonStatus.checkedModules,
      quantMissingModules: pythonStatus.missingModules,
      geminiCredentialsConfigured,
      geminiLiveReachable: geminiProbe ? geminiProbe.reachable : null,
      geminiModel: resolveGeminiPrimaryModel(),
      geminiProbeError: geminiProbe?.error ?? null,
      databaseReachable: dbReachable,
      databaseMode: dbStatus.mode,
      databasePersistent: !dbStatus.isMock,
      databaseFallbackReason: dbStatus.fallbackReason,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      status: 'error',
      error: 'RUNTIME_HEALTH_ERROR',
      message: 'Gagal memeriksa runtime health.',
      errorDetail: {
        code: 'RUNTIME_HEALTH_ERROR',
        message: err instanceof Error ? err.message : 'Gagal memeriksa runtime health.',
        details: null,
      },
      checkedAt: new Date().toISOString(),
    });
  }
});

healthRouter.get('/quant/health', async (req, res) => {
  const startedAt = performance.now();
  const runSmoke = req.query.smoke !== '0';
  try {
    const pythonStatus = await checkPythonQuantHealth(true);
    let cliRoundTripOk = false;
    let indicatorCount = 0;
    let cliError: string | null = null;

    if (pythonStatus.available && pythonStatus.modulesAvailable && runSmoke) {
      try {
        const cat = await execPythonJsonScript({
          scriptRelativePath: 'python/quant_cli.py',
          stdinPayload: { action: 'indicators_catalog', payload: {} },
          timeoutMs: 8000,
          label: 'health_probe',
        });
        const list = Array.isArray(cat.indicators) ? cat.indicators : [];
        indicatorCount = list.length;
        cliRoundTripOk = indicatorCount > 0;
      } catch (err) {
        cliError = err instanceof Error ? err.message : String(err);
      }
    }

    const ok = pythonStatus.available && pythonStatus.modulesAvailable && (!runSmoke || cliRoundTripOk);
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'unavailable',
      checkedAt: new Date().toISOString(),
      latencyMs,
      pythonRuntimeAvailable: pythonStatus.available,
      pythonExecutable: pythonStatus.executable,
      pythonVersion: pythonStatus.version,
      quantEngineModulesAvailable: pythonStatus.modulesAvailable,
      checkedModules: pythonStatus.checkedModules,
      missingModules: pythonStatus.missingModules,
      cliRoundTripOk,
      indicatorCatalogCount: indicatorCount,
      error: cliError || pythonStatus.error,
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      status: 'unavailable',
      error: 'QUANT_ENGINE_UNAVAILABLE',
      message: 'Quant Engine is currently unavailable.',
      errorDetail: {
        code: 'QUANT_ENGINE_UNAVAILABLE',
        message: 'Quant Engine is currently unavailable.',
        details: err instanceof Error ? err.message : null,
      },
    });
  }
});

healthRouter.get('/health/system', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  if (!forceRefresh && cachedSystemHealth && Date.now() < cachedSystemHealth.expiresAt) {
    res.json(cachedSystemHealth.payload);
    return;
  }
  const startedAt = performance.now();
  try {
    const [
      dbStatusRes,
      pythonStatusRes,
      latestDateRes,
      latestJobsRes,
      providersRes,
      dbPingRes,
    ] = await Promise.allSettled([
      getDatabaseRuntimeStatus(),
      getPythonStatusBounded(2_500),
      db.execute(sql`SELECT MAX(price_date) AS latest_date FROM market_prices`),
      db.select().from(dataSyncJobs).orderBy(desc(dataSyncJobs.startedAt)).limit(5),
      db.select().from(dataProviders),
      pool.query('SELECT 1 AS ok'),
    ]);

    const dbStatus =
      dbStatusRes.status === 'fulfilled'
        ? dbStatusRes.value
        : {
            mode: 'MOCK_MEMORY' as const,
            isMock: true,
            engineLabel: 'Fallback Sementara',
            fallbackReason: 'STATUS_UNAVAILABLE',
          };
    const pythonStatus =
      pythonStatusRes.status === 'fulfilled'
        ? pythonStatusRes.value
        : {
            available: false,
            version: null,
            executable: 'python3',
            modulesAvailable: false,
          };
    const dbConnected = dbPingRes.status === 'fulfilled';
    const rawLatestRow =
      latestDateRes.status === 'fulfilled'
        ? (latestDateRes.value as { rows?: Array<{ latest_date?: unknown }> })?.rows?.[0]
        : null;
    const rawLatestDate = rawLatestRow?.latest_date;
    const latestDate =
      typeof rawLatestDate === 'string' && rawLatestDate.trim()
        ? rawLatestDate.slice(0, 10)
        : rawLatestDate instanceof Date
          ? rawLatestDate.toISOString().slice(0, 10)
          : null;
    const latestJobs = latestJobsRes.status === 'fulfilled' ? latestJobsRes.value : [];
    const providers = providersRes.status === 'fulfilled' ? providersRes.value : [];

    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    const daysOld = latestDate
      ? Math.max(0, Math.floor((Date.now() - new Date(`${latestDate}T00:00:00Z`).getTime()) / 86_400_000))
      : 999;

    const latestJob = latestJobs[0] ?? null;
    const marketStatus: 'LIVE' | 'DELAYED' | 'STALE' | 'OFFLINE' | 'ERROR' =
      !latestDate
        ? 'OFFLINE'
        : latestJob?.status === 'FAILED'
          ? 'ERROR'
          : daysOld <= 2
            ? 'LIVE'
            : daysOld <= 5
              ? 'DELAYED'
              : 'STALE';

    const aiStatus = getPublicAiStatus();
    const wsClients = getRealtimeClientCount();

    const payload = {
      checkedAt: new Date().toISOString(),
      overallStatus: !dbConnected
        ? 'ERROR'
        : dbStatus.isMock
          ? 'MOCK'
          : marketStatus === 'STALE'
            ? 'DELAYED'
            : 'LIVE',
      backend: {
        status: 'LIVE',
        uptimeSec: Math.round(process.uptime()),
        latencyMs,
      },
      database: {
        status: !dbConnected ? 'OFFLINE' : dbStatus.isMock ? 'MOCK' : 'LIVE',
        mode: dbStatus.mode,
        isMock: dbStatus.isMock,
        engine: dbStatus.engineLabel,
        fallbackReason: dbStatus.fallbackReason,
        latencyMs,
      },
      marketData: {
        status: marketStatus,
        latestDate,
        daysOld,
        lastJob: latestJob
          ? {
              providerCode: latestJob.providerCode,
              jobType: latestJob.jobType,
              status: latestJob.status,
              recordsProcessed: latestJob.recordsProcessed,
              recordsRejected: latestJob.recordsRejected,
              startedAt: latestJob.startedAt,
              errorSummary: latestJob.errorSummary,
            }
          : null,
        providersCount: providers.length,
        providersHealthy: providers.filter((p) => p.healthStatus === 'HEALTHY').length,
      },
      websocket: {
        status: 'LIVE',
        connectedClients: wsClients,
      },
      ai: {
        status: aiStatus.provider === 'WEALTHRIO_QUANT_AI' ? 'LIVE' : 'DELAYED',
        configured: true,
        provider: aiStatus.provider,
        providerLabel: aiStatus.providerLabel,
        model: aiStatus.model,
      },
      pythonEngine: {
        status: pythonStatus.available && pythonStatus.modulesAvailable ? 'LIVE' : 'OFFLINE',
        version: pythonStatus.version,
        executable: pythonStatus.executable,
        modulesAvailable: pythonStatus.modulesAvailable,
      },
    };
    cachedSystemHealth = {
      payload,
      expiresAt: Date.now() + SYSTEM_HEALTH_CACHE_TTL_MS,
    };
    res.json(payload);
  } catch (err) {
    console.error('System health check failed:', err instanceof Error ? err.message : err);
    res.status(500).json({
      success: false,
      checkedAt: new Date().toISOString(),
      overallStatus: 'ERROR',
      error: 'HEALTH_CHECK_ERROR',
      message: 'Gagal memeriksa kesehatan sistem.',
      errorDetail: { code: 'HEALTH_CHECK_ERROR', message: 'Gagal memeriksa kesehatan sistem.', details: null },
    });
  }
});

healthRouter.get('/health/network', async (_req, res) => {
  const startedAt = performance.now();
  const yahoo = new YahooFinanceIDXProvider();
  const fx = new EconomicDataProvider();
  const aiStatus = getPublicAiStatus();

  const [yahooCheck, fxCheck, databaseCheck, pythonCheck] = await Promise.all([
    (async () => {
      const t0 = performance.now();
      try {
        const check = await yahoo.checkHealth();
        return {
          ...check,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        };
      } catch (err) {
        return {
          healthy: false,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          message: err instanceof Error ? err.message : 'Yahoo IDX tidak terjangkau',
        };
      }
    })(),
    (async () => {
      const t0 = performance.now();
      try {
        const fxRes = await fx.fetchUsdIdrRate();
        return {
          healthy: fxRes.ok,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          source: fxRes.source,
          rate: fxRes.rate,
          message: fxRes.ok
            ? `Kurs USD/IDR aktif melalui ${fxRes.source}`
            : fxRes.error || 'Feed kurs USD/IDR tidak terjangkau',
        };
      } catch (err) {
        return {
          healthy: false,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          source: 'UNAVAILABLE',
          rate: null,
          message: err instanceof Error ? err.message : 'Feed kurs USD/IDR tidak terjangkau',
        };
      }
    })(),
    (async () => {
      const t0 = performance.now();
      try {
        const databaseStatus = await getDatabaseRuntimeStatus();
        await pool.query('SELECT 1 AS ok');
        return {
          healthy: true,
          mode: databaseStatus.mode,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        };
      } catch {
        return {
          healthy: false,
          mode: 'OFFLINE',
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
        };
      }
    })(),
    (async () => {
      const t0 = performance.now();
      try {
        const status = await checkPythonQuantHealth();
        return {
          healthy: status.available && status.modulesAvailable,
          latencyMs: Math.max(1, status.latencyMs),
          runtimeAvailable: status.available,
          modulesAvailable: status.modulesAvailable,
          message: status.error,
        };
      } catch (err) {
        return {
          healthy: false,
          latencyMs: Math.max(1, Math.round(performance.now() - t0)),
          runtimeAvailable: false,
          modulesAvailable: false,
          message: err instanceof Error ? err.message : 'Runtime Python tidak terjangkau',
        };
      }
    })(),
  ]);

  const internetReachable = yahooCheck.healthy || fxCheck.healthy;
  const unavailableChecks = [
    !databaseCheck.healthy ? 'database' : null,
    !pythonCheck.healthy ? 'Python runtime' : null,
    !internetReachable ? 'feed internet' : null,
  ].filter((check): check is string => check !== null);
  const deterministicCategory =
    unavailableChecks.length === 0
      ? 'STABLE'
      : unavailableChecks.length === 3
        ? 'OUTAGE'
        : 'ATTENTION';
  const backendLatencyMs = Math.max(1, Math.round(performance.now() - startedAt));
  const fallbackSummary =
    deterministicCategory === 'STABLE'
      ? 'Semua pemeriksaan konektivitas yang diukur berjalan normal.'
      : deterministicCategory === 'OUTAGE'
        ? 'Koneksi database, runtime Python, dan feed internet tidak tersedia.'
        : `Perlu perhatian pada ${unavailableChecks.join(', ')}.`;
  const aiAssessment = await generateTextWithActiveAI({
    systemInstruction:
      'Klasifikasikan kondisi konektivitas aplikasi hanya dari bukti probe yang diberikan. Balas JSON saja dengan bentuk {"category":"STABLE|ATTENTION|OUTAGE","summary":"ringkasan Bahasa Indonesia maksimal 240 karakter"}. Pilih category yang sama persis dengan deterministicCategory; jangan menyimpulkan keamanan siber, kerentanan, atau keamanan data.',
    prompt: JSON.stringify({
      deterministicCategory,
      evidence: {
        database: databaseCheck.healthy,
        pythonRuntime: pythonCheck.healthy,
        yahooIdx: yahooCheck.healthy,
        fxUsdIdr: fxCheck.healthy,
        unavailableChecks,
      },
    }),
    fallbackText: () => JSON.stringify({ category: deterministicCategory, summary: fallbackSummary }),
    timeoutMs: 4_000,
  });
  let assessmentCategory = deterministicCategory;
  let assessmentSummary = fallbackSummary;
  let assessmentGeneratedBy: 'AI' | 'RULES' = 'RULES';
  if (aiAssessment.provider !== 'WEALTHRIO_QUANT_AI' && !aiAssessment.usedFallback) {
    try {
      const start = aiAssessment.text.indexOf('{');
      const end = aiAssessment.text.lastIndexOf('}');
      const parsed = JSON.parse(aiAssessment.text.slice(start, end + 1)) as {
        category?: unknown;
        summary?: unknown;
      };
      if (
        start >= 0 &&
        end > start &&
        parsed.category === deterministicCategory &&
        typeof parsed.summary === 'string' &&
        parsed.summary.trim().length > 0
      ) {
        assessmentSummary = parsed.summary.trim().slice(0, 240);
        assessmentGeneratedBy = 'AI';
      }
    } catch {
      // Invalid model output falls back to the deterministic probe assessment.
    }
  }
  res.json({
    checkedAt: new Date().toISOString(),
    totalLatencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    internetReachable,
    modeLabel: internetReachable ? 'Online Tersinkron' : 'Mode Lokal Tangguh (Offline Siap Pakai)',
    checks: {
      backendApi: {
        healthy: true,
        latencyMs: backendLatencyMs,
      },
      database: databaseCheck,
      pythonRuntime: pythonCheck,
      yahooIdx: yahooCheck,
      fxUsdIdr: fxCheck,
      aiEngine: {
        healthy:
          aiStatus.provider === 'WEALTHRIO_QUANT_AI' ||
          (!aiAssessment.usedFallback && aiAssessment.provider === aiStatus.provider),
        provider: aiStatus.provider,
        providerLabel: aiStatus.providerLabel,
        model: aiAssessment.usedFallback ? aiAssessment.model : aiStatus.model,
        message: aiAssessment.usedFallback
          ? `${aiStatus.providerLabel} tidak tersedia; penilaian konektivitas memakai aturan lokal.`
          : `${aiStatus.providerLabel} aktif dan siap digunakan`,
      },
      websocketClients: getRealtimeClientCount(),
    },
    assessment: {
      category: assessmentCategory,
      summary: assessmentSummary,
      generatedBy: assessmentGeneratedBy,
      model: assessmentGeneratedBy === 'AI' ? aiAssessment.model : null,
      scopeNote: 'Indikator konektivitas aplikasi; bukan audit keamanan siber.',
    },
  });
});
