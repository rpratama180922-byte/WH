import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import zlib from 'node:zlib';

const COMPRESSIBLE_CT_RE = /^(text\/|application\/(json|javascript|xml|xhtml\+xml)|image\/svg\+xml)/i;

function compressionMiddleware(): express.RequestHandler {
  return (req, res, next) => {
    const accept = String(req.headers['accept-encoding'] || '');
    const isProd = process.env.NODE_ENV === 'production';
    const useBr = isProd && accept.includes('br');
    const useGzip = !useBr && accept.includes('gzip');
    if ((!useBr && !useGzip) || req.method === 'HEAD') return next();

    const origSend = res.send.bind(res);

    const sendCompressed = (rawBuf: Buffer, contentType?: string) => {
      if (res.headersSent || rawBuf.length < 1024) {
        if (contentType && !res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', contentType);
        }
        return origSend(rawBuf);
      }
      const ct = String(res.getHeader('Content-Type') || contentType || '');
      if (ct && !COMPRESSIBLE_CT_RE.test(ct)) {
        return origSend(rawBuf);
      }
      const finish = (err: Error | null, compressed: Buffer) => {
        if (err || res.headersSent) {
          if (!res.headersSent) origSend(rawBuf);
          return;
        }
        res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.removeHeader('Content-Length');
        if (contentType && !res.getHeader('Content-Type')) {
          res.setHeader('Content-Type', contentType);
        }
        origSend(compressed);
      };
      if (useBr) {
        zlib.brotliCompress(
          rawBuf,
          { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 1 } },
          finish
        );
      } else {
        zlib.gzip(rawBuf, { level: 4 }, finish);
      }
      return res;
    };

    res.json = ((body: unknown) => {
      const jsonStr = typeof body === 'string' ? body : JSON.stringify(body);
      return sendCompressed(Buffer.from(jsonStr, 'utf-8'), 'application/json; charset=utf-8');
    }) as typeof res.json;

    res.send = ((body?: unknown) => {
      if (typeof body === 'string') {
        return sendCompressed(Buffer.from(body, 'utf-8'));
      }
      if (Buffer.isBuffer(body)) {
        return sendCompressed(body);
      }
      return origSend(body);
    }) as typeof res.send;

    return next();
  };
}

type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

function logStructured(level: LogLevel, event: string, meta?: Record<string, unknown>) {
  if (level === 'DEBUG' && process.env.NODE_ENV === 'production') return;
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(meta ?? {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'ERROR') console.error(line);
  else if (level === 'WARN') console.warn(line);
  else console.log(line);
}

function buildErrorEnvelope(code: string, message: string, details: unknown = null) {
  return {
    success: false,
    error: code,
    message,
    errorDetail: {
      code,
      message,
      details: process.env.NODE_ENV === 'production' ? null : details,
    },
  };
}

function isOriginAllowed(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) return true;
  if (hostHeader) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const candidateHosts = hostHeader
        .split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean);
      if (candidateHosts.includes(originHost)) return true;
    } catch {
      return false;
    }
  }
  const normalizedOrigin = origin.trim().replace(/\/+$/, '');
  const allowList = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (allowList.includes(normalizedOrigin)) return true;
  return false;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  const parseValidPort = (raw?: string): number => {
    const n = Number(raw);
    return Number.isInteger(n) && n >= 1024 && n <= 65535 ? n : 0;
  };
  const envPort = parseValidPort(process.env.PORT);
  const nginxPort = parseValidPort(process.env.NGINX_PORT);
  const defaultAppPort = parseValidPort(process.env.DEFAULT_APP_PORT) || 3000;
  const appPort = parseValidPort(process.env.APP_PORT);
  const PORT =
    appPort ||
    (!isProd || (nginxPort > 0 && envPort === nginxPort)
      ? defaultAppPort
      : envPort || defaultAppPort);

  app.set('trust proxy', 1);
  app.use(compressionMiddleware());
  app.use(express.json({ limit: '15mb' }));
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in (err as object)) {
      return res.status(400).json(buildErrorEnvelope('INVALID_JSON', 'Payload JSON tidak valid.'));
    }
    return next(err);
  });

  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Vary', 'Origin, X-Workspace-User, Authorization');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

    const origin = req.headers.origin;
    const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
    if (origin && isOriginAllowed(origin, forwardedHost)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Workspace-User, X-Workspace-Name, X-Requested-With'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    } else if (origin) {
      logStructured('WARN', 'cors_origin_blocked', { origin, path: req.path });
      if (req.method === 'OPTIONS') {
        return res.status(403).json(buildErrorEnvelope('CORS_FORBIDDEN', 'Origin tidak diizinkan.'));
      }
    }

    if (req.method === 'OPTIONS') {
      return res.status(204).end();
    }

    const startMs = performance.now();
    res.on('finish', () => {
      const durationMs = Math.round(performance.now() - startMs);
      if (req.path === '/ping' && res.statusCode < 400) return;
      const lvl: LogLevel = res.statusCode >= 500 ? 'ERROR' : res.statusCode >= 400 ? 'WARN' : 'DEBUG';
      logStructured(lvl, 'api_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs,
      });
    });

    next();
  });

  app.get('/api/ping', (_req, res) => {
    res.json({ ok: true, ts: new Date().toISOString() });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'WealthRio',
      timestamp: new Date().toISOString(),
    });
  });

  const apiRouter = express.Router();
  let backendReadyPromise: Promise<void> | null = null;
  let loadedMarketScheduler: { initialize: () => Promise<void>; dispose: () => void } | null = null;
  let loadedShutdownPython: (() => void) | null = null;
  let loadedFlushMockDb: (() => Promise<boolean>) | null = null;

  const ensureBackendReady = (): Promise<void> => {
    if (backendReadyPromise) return backendReadyPromise;
    const initStartedAt = performance.now();
    backendReadyPromise = (async () => {
    const createLazyRouter = (
      label: string,
      loader: () => Promise<express.Router>
    ): express.RequestHandler => {
      let cachedPromise: Promise<express.Router> | null = null;
      return (req, res, next) => {
        if (!cachedPromise) {
          const startedAt = performance.now();
          cachedPromise = loader()
            .then((router) => {
              logStructured('INFO', 'lazy_router_loaded', {
                router: label,
                durationMs: Math.round(performance.now() - startedAt),
              });
              return router;
            })
            .catch((err) => {
              cachedPromise = null;
              throw err;
            });
        }
        cachedPromise
          .then((router) => router(req, res, next))
          .catch((err) => next(err));
      };
    };

    const createLazyPathRouter = (
      label: string,
      prefixes: readonly string[],
      loader: () => Promise<express.Router>
    ): express.RequestHandler => {
      const lazyHandler = createLazyRouter(label, loader);
      return (req, res, next) => {
        const reqPath = req.path;
        const matched = prefixes.some(
          (prefix) => reqPath === prefix || reqPath.startsWith(`${prefix}/`)
        );
        if (!matched) {
          return next();
        }
        return lazyHandler(req, res, next);
      };
    };

    const [
      { resolveDatabaseBackend, getDatabaseRuntimeStatus },
      { rateLimit },
      { healthRouter },
      { securityRouter },
      { marketRouter, warmMarketResponseCache },
      { portfolioRouter },
      { registerNotificationSocketServer },
      { checkPythonQuantHealth, shutdownPythonQuantWorkers, warmPythonQuantWorker },
      { marketAutoRefreshScheduler },
      { flushMockDbSnapshotNow },
    ] = await Promise.all([
      import('./src/db/index.ts'),
      import('./src/middleware/auth.ts'),
      import('./src/server/routes/health.ts'),
      import('./src/server/routes/security.ts'),
      import('./src/server/routes/market.ts'),
      import('./src/server/routes/portfolio.ts'),
      import('./src/server/services/portfolioAlertEngine.ts'),
      import('./src/server/services/pythonQuantRunner.ts'),
      import('./src/services/marketData/autoRefreshScheduler.ts'),
      import('./src/db/mockDb.ts'),
    ]);

    loadedMarketScheduler = marketAutoRefreshScheduler;
    loadedShutdownPython = shutdownPythonQuantWorkers;
    loadedFlushMockDb = flushMockDbSnapshotNow;

    await resolveDatabaseBackend();
    try {
      await marketAutoRefreshScheduler.initialize();
    } catch (err) {
      logStructured('WARN', 'market_sync_schedule_load_failed', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
    const dbStat = await getDatabaseRuntimeStatus();
    logStructured('INFO', 'backend_initialized', {
      env: process.env.NODE_ENV || 'development',
      dbMode: dbStat.mode,
      aiActive: true,
      lazyRouters: 23,
      durationMs: Math.round(performance.now() - initStartedAt),
    });

    // Share one module promise for phase2.ts (exports both phase2Router and experimentsRouter).
    let phase2ModulePromise: Promise<typeof import('./src/server/routes/phase2.ts')> | null = null;
    const loadPhase2Module = () => {
      if (!phase2ModulePromise) {
        phase2ModulePromise = import('./src/server/routes/phase2.ts').catch((err) => {
          phase2ModulePromise = null;
          throw err;
        });
      }
      return phase2ModulePromise;
    };

    // Core eager routers
    apiRouter.use('/', healthRouter);
    apiRouter.use('/security', securityRouter);
    apiRouter.use('/', rateLimit(360, 60_000));

    // Lazy-loaded prefix routers (loaded only on first hit to each module)
    apiRouter.use('/v1/core', createLazyRouter('unifiedCore', async () => (await import('./src/server/routes/unifiedCore.ts')).unifiedCoreRouter));
    apiRouter.use('/v1/intelligence', createLazyRouter('intelligence', async () => (await import('./src/server/routes/intelligence.ts')).intelligenceRouter));
    apiRouter.use('/v1/data-center', createLazyRouter('dataIntelligence', async () => (await import('./src/server/routes/dataIntelligence.ts')).dataIntelligenceRouter));
    apiRouter.use('/v1/research-workbench', createLazyRouter('researchWorkbench', async () => (await import('./src/server/routes/researchWorkbench.ts')).researchWorkbenchRouter));
    apiRouter.use('/v1/accountability', createLazyRouter('accountability', async () => (await import('./src/server/routes/accountability.ts')).accountabilityRouter));
    apiRouter.use('/v1/financial-dna', createLazyRouter('financialDna', async () => (await import('./src/server/routes/financialDna.ts')).financialDnaRouter));
    apiRouter.use('/v1/corporate-intelligence', createLazyRouter('corporateIntelligence', async () => (await import('./src/server/routes/corporateIntelligence.ts')).corporateIntelligenceRouter));
    apiRouter.use('/v1/phase2', createLazyRouter('phase2', async () => (await loadPhase2Module()).phase2Router));
    apiRouter.use('/v1/experiments', createLazyRouter('experiments', async () => (await loadPhase2Module()).experimentsRouter));
    apiRouter.use('/v1', createLazyRouter('quantV1', async () => (await import('./src/server/routes/quantV1.ts')).quantV1Router));
    apiRouter.use('/smart-money', createLazyRouter('smartMoney', async () => (await import('./src/server/routes/smartMoney.ts')).smartMoneyRouter));
    apiRouter.use('/physics', createLazyRouter('physics', async () => (await import('./src/server/routes/physics.ts')).physicsRouter));
    apiRouter.use('/qlib', createLazyRouter('qlib', async () => (await import('./src/server/routes/qlib.ts')).qlibRouter));
    apiRouter.use('/algo-trading', createLazyRouter('algoTrading', async () => (await import('./src/server/routes/algoTrading.ts')).algoTradingRouter));
    apiRouter.use('/econophysics', createLazyRouter('econophysics', async () => (await import('./src/server/routes/econophysics.ts')).econophysicsRouter));
    apiRouter.use('/audit', createLazyRouter('audit', async () => (await import('./src/server/routes/audit.ts')).auditRouter));
    apiRouter.use('/system-atlas', createLazyRouter('systemAtlas', async () => (await import('./src/server/routes/systemAtlas.ts')).systemAtlasRouter));
    apiRouter.use('/architecture', createLazyRouter('architecture', async () => (await import('./src/server/routes/architecture.ts')).architectureRouter));
    apiRouter.use('/market', marketRouter);
    apiRouter.use('/', portfolioRouter);
    apiRouter.use('/', createLazyPathRouter('simulation', ['/portfolio-simulation'], async () => (await import('./src/server/routes/simulation.ts')).simulationRouter));
    apiRouter.use('/', createLazyPathRouter('theoryTutor', ['/ai/theory-tutor'], async () => (await import('./src/server/routes/theoryTutor.ts')).theoryTutorRouter));
    apiRouter.use('/', createLazyPathRouter('quant', ['/backtest', '/backtests', '/ai'], async () => (await import('./src/server/routes/quant.ts')).quantRouter));
    apiRouter.use('/deck', createLazyRouter('deck', async () => (await import('./src/server/routes/deck.ts')).deckRouter));
    apiRouter.use('/', createLazyPathRouter('phase3', [
      '/digital-twin',
      '/knowledge-graph',
      '/research-workflows',
      '/research-assistant',
      '/decision-attribution',
      '/risk-surveillance',
      '/model-registry',
      '/institutional-reports',
      '/learning-feedback',
      '/intelligence/orchestrate',
    ], async () => (await import('./src/server/routes/phase3.ts')).phase3Router));

    // Structured JSON 404 for unknown API routes
    apiRouter.use((_req, res) => {
      res.status(404).json(buildErrorEnvelope('NOT_FOUND', 'Endpoint API tidak ditemukan.'));
    });

    // Ensure unexpected Express errors on /api/* always return JSON instead of default HTML
    apiRouter.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      logStructured('ERROR', 'unhandled_api_error', {
        method: req.method,
        path: req.path,
        message: err instanceof Error ? err.message : String(err),
      });
      if (res.headersSent) return;
      res
        .status(500)
        .json(
          buildErrorEnvelope(
            'INTERNAL_ERROR',
            isProd
              ? 'Terjadi kesalahan internal server.'
              : err instanceof Error
                ? err.message
                : 'Terjadi kesalahan internal server.',
            err instanceof Error ? err.stack : null
          )
        );
    });

    registerNotificationSocketServer(httpServer);

    // Eager startup warmups are opt-in so sandbox boot stays fast and avoids CPU/RAM spikes.
    if (process.env.WEALTHRIO_EAGER_STARTUP_WARMUP === 'true') {
      const warmupTimer = setTimeout(() => {
        void (async () => {
          try {
            const { ensureModule2DataEnriched } = await import('./src/server/services/module2EnrichmentService.ts');
            const summary = await ensureModule2DataEnriched();
            logStructured('INFO', 'module2_enrichment_ready', summary as unknown as Record<string, unknown>);
          } catch (err) {
            logStructured('WARN', 'module2_enrichment_failed', {
              message: err instanceof Error ? err.message : String(err),
            });
          }
          const { warmDailyBriefCache } = await import('./src/server/routes/quant.ts');
          await Promise.all([warmMarketResponseCache(), warmDailyBriefCache()]);
        })().catch((err) => {
          logStructured('WARN', 'initial_market_warmup_failed', {
            message: err instanceof Error ? err.message : String(err),
          });
        });
      }, 10_000);
      warmupTimer.unref?.();
    }

    // Probe Python quant runtime in the background so cold-start API/health routes never wait on subprocess boot.
    const pythonProbeTimer = setTimeout(() => {
      void checkPythonQuantHealth()
        .then((pyStat) => {
          logStructured('INFO', 'python_runtime_probed', {
            pythonAvailable: pyStat.available,
            pythonModulesOk: pyStat.modulesAvailable,
            version: pyStat.version,
            latencyMs: pyStat.latencyMs,
          });
          if (pyStat.available && process.env.WEALTHRIO_EAGER_PYTHON_WARMUP === 'true') {
            const pythonWarmupTimer = setTimeout(() => {
              void warmPythonQuantWorker();
            }, 5_000);
            pythonWarmupTimer.unref?.();
          }
        })
        .catch((err) => {
          logStructured('WARN', 'python_runtime_probe_failed', {
            message: err instanceof Error ? err.message : String(err),
          });
        });
    }, 800);
    pythonProbeTimer.unref?.();
    })().catch((err) => {
      backendReadyPromise = null;
      logStructured('ERROR', 'backend_init_failed', {
        message: err instanceof Error ? err.message : String(err),
      });
      throw err;
    });
    return backendReadyPromise;
  };

  app.use('/api', async (req, res, next) => {
    try {
      await ensureBackendReady();
      return apiRouter(req, res, next);
    } catch (err) {
      if (res.headersSent) return;
      return res
        .status(500)
        .json(
          buildErrorEnvelope(
            'INITIALIZATION_ERROR',
            isProd
              ? 'Backend gagal melakukan inisialisasi.'
              : err instanceof Error
                ? err.message
                : 'Backend gagal melakukan inisialisasi.'
          )
        );
    }
  });

  app.use('/api', (err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logStructured('ERROR', 'api_boundary_error', {
      method: req.method,
      path: req.path,
      message: err instanceof Error ? err.message : String(err),
    });
    if (res.headersSent) return;
    res
      .status(500)
      .json(
        buildErrorEnvelope(
          'INTERNAL_ERROR',
          isProd
            ? 'Terjadi kesalahan internal server.'
            : err instanceof Error
              ? err.message
              : 'Terjadi kesalahan internal server.'
        )
      );
  });

  const BROWSER_PYTHON_MODULES = new Set([
    'quant_cli.py',
    'engine_v2.py',
    'analytics_v2.py',
    'indicators.py',
    'data_pipeline.py',
    'dsl_evaluator.py',
    'quant_intelligence.py',
    'smart_money_lab.py',
    'physics_surge_engine.py',
    'backtester.py',
  ]);
  const pythonDirCandidates = [
    process.env.WEALTHRIO_PYTHON_DIR ? path.resolve(process.env.WEALTHRIO_PYTHON_DIR) : null,
    path.resolve(process.cwd(), 'python'),
    path.resolve(process.cwd(), 'dist', 'python-runtime'),
  ].filter((dir): dir is string => Boolean(dir));
  app.get('/python-runtime/:filename', (req, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!BROWSER_PYTHON_MODULES.has(filename)) {
      return res.status(404).send('Python module not found.');
    }
    const target = pythonDirCandidates
      .map((dir) => path.join(dir, filename))
      .find((candidate) => fs.existsSync(candidate));
    if (!target) {
      return res.status(404).send('Python module not found.');
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(target);
  });

  if (!isProd) {
    const isHmrDisabled =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.APPLET_ID || process.env.CONTROL_PLANE_PORT);
    const vitePromise = import('vite').then(({ createServer }) =>
      createServer({
        server: {
          middlewareMode: true,
          ...(isHmrDisabled ? { hmr: false, ws: false, watch: null } : {}),
        },
        appType: 'spa',
      })
    );
    if (isHmrDisabled) {
      const noHmrViteClientShim = `const sheetsMap = new Map();

export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function injectQuery(url) {
  return url;
}

export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}

export class ErrorOverlay {
  constructor() {}
}
`;
      app.use((req, res, next) => {
        if (req.path === '/@vite/client') {
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          return res.status(200).send(noHmrViteClientShim);
        }
        return next();
      });
    }
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    const distDir = process.env.WEALTHRIO_DIST_DIR
      ? path.resolve(process.env.WEALTHRIO_DIST_DIR)
      : path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        etag: true,
        maxAge: '1h',
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (
            filePath.endsWith('index.html') ||
            filePath.endsWith(`${path.sep}sw.js`) ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        return res.status(404).json(buildErrorEnvelope('NOT_FOUND', 'Endpoint API tidak ditemukan.'));
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.setHeader('Cache-Control', 'no-cache');
        return res.sendFile(indexHtml);
      }
      return res.status(404).send('Build artifacts not found.');
    });
  }

  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  const rawHost = process.env.APP_HOST?.trim() || '';
  const HOST =
    rawHost && (rawHost === 'localhost' || rawHost.includes('.') || rawHost.includes(':'))
      ? rawHost
      : '0.0.0.0';
  httpServer.on('error', (err) => {
    logStructured('ERROR', 'server_listen_error', {
      port: PORT,
      host: HOST,
      message: err instanceof Error ? err.message : String(err),
    });
  });
  httpServer.listen(PORT, HOST, () => {
    logStructured('INFO', 'server_listening', {
      port: PORT,
      host: HOST,
      mode: isProd ? 'production' : 'development',
    });
    const bootTimer = setTimeout(() => {
      void ensureBackendReady().catch(() => {});
    }, 1_500);
    bootTimer.unref?.();
  });

  const gracefulShutdown = (signal: string) => {
    logStructured('INFO', 'server_shutting_down', { signal });
    // Keep workers alive until in-flight requests finish, then stop them so no orphan Python
    // processes remain (the `exit` hook is a final safety net).
    httpServer.close(() => {
      const flushPromise = loadedFlushMockDb ? loadedFlushMockDb() : Promise.resolve(false);
      void flushPromise.finally(() => {
        loadedMarketScheduler?.dispose();
        loadedShutdownPython?.();
        process.exit(0);
      });
    });
    setTimeout(() => {
      loadedShutdownPython?.();
      process.exit(0);
    }, 3000).unref();
  };
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  logStructured('ERROR', 'server_startup_failed', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
