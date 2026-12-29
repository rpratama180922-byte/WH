import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface PythonHealthStatus {
  available: boolean;
  configuredBin: string;
  executable: string;
  version: string | null;
  latencyMs: number;
  startupLatencyMs: number | null;
  probeMode: 'WARM_WORKER' | 'SUBPROCESS' | 'CACHED_BUSY';
  probeDeferred: boolean;
  modulesAvailable: boolean;
  physicsReady: boolean;
  checkedModules: string[];
  missingModules: string[];
  error: string | null;
}

let cachedHealth: { status: PythonHealthStatus; checkedAt: number } | null = null;
let cachedResolvedBin: { configuredValue: string; resolvedBin: string; version: string | null } | null = null;
let healthProbeInFlight: Promise<PythonHealthStatus> | null = null;

export function getConfiguredPythonBin(): string {
  const configured = process.env.PYTHON_BIN?.trim();
  if (
    configured &&
    !/^(0|1|true|false|yes|no)$/i.test(configured)
  ) {
    return configured;
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

export function getPythonDir(): string {
  return process.env.WEALTHRIO_PYTHON_DIR
    ? path.resolve(process.env.WEALTHRIO_PYTHON_DIR)
    : path.resolve(process.cwd(), 'python');
}

async function resolveWorkingPythonBin(forceRefresh = false): Promise<{
  executable: string;
  version: string | null;
  error: string | null;
}> {
  const configuredValue = process.env.PYTHON_BIN?.trim() ?? '';
  if (!forceRefresh && cachedResolvedBin && cachedResolvedBin.configuredValue === configuredValue) {
    return {
      executable: cachedResolvedBin.resolvedBin,
      version: cachedResolvedBin.version,
      error: null,
    };
  }

  const platformDefault = process.platform === 'win32' ? 'python' : 'python3';
  const candidates = Array.from(
    new Set([configuredValue, platformDefault, 'python3', 'python'].filter(Boolean))
  );

  let lastError: string | null = null;
  for (const candidate of candidates) {
    try {
      const { stdout, stderr } = await execFileAsync(candidate, ['--version'], {
        timeout: 3000,
        cwd: process.cwd(),
      });
      const version = (stdout || stderr || '').trim() || 'Python 3';
      if (configuredValue && candidate !== configuredValue) {
        console.warn(
          `[pythonQuantRunner] PYTHON_BIN="${configuredValue}" tidak dapat dijalankan; fallback otomatis ke "${candidate}" (${version}).`
        );
      }
      cachedResolvedBin = { configuredValue, resolvedBin: candidate, version };
      return { executable: candidate, version, error: null };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return {
    executable: configuredValue || platformDefault,
    version: null,
    error: lastError || 'Python runtime not found',
  };
}

/** Resolve a working Python executable (honours PYTHON_BIN, falls back to python/python3). */
export async function resolvePythonExecutable(): Promise<{
  executable: string;
  version: string | null;
  error: string | null;
}> {
  return resolveWorkingPythonBin();
}

/* ------------------------------------------------------------------------------------------------
 * Warm Python worker pool
 *
 * Interactive routes (quant_cli, backtester) used to spawn a fresh interpreter per request,
 * paying ~0.3–1.0 s of start-up + import cost every time. `python/quant_worker.py` keeps the
 * interpreter and its engine imports alive and serves many requests over a JSON-lines protocol,
 * so a request only pays for the analysis itself.
 *
 * Safety net: if the worker cannot start (missing script, unsupported runtime, crash at boot) the
 * request transparently falls back to the original one-shot subprocess path.
 * ---------------------------------------------------------------------------------------------- */

type WorkerEntry = 'quant_cli' | 'backtester';

const WORKER_SCRIPT_NAME = 'quant_worker.py';
const WORKER_ENTRY_BY_SCRIPT: Record<string, WorkerEntry> = {
  'quant_cli.py': 'quant_cli',
  'backtester.py': 'backtester',
};
const WORKER_READY_TIMEOUT_MS = 20_000;
const WORKER_COOLDOWN_MS = 60_000;
const DEFAULT_WORKER_POOL_SIZE = 1;

let workerCooldownUntil = 0;
let workerSeq = 0;

function isPythonWorkerDisabled(): boolean {
  const raw = (process.env.WEALTHRIO_PYTHON_WORKER ?? '').trim().toLowerCase();
  return raw === '0' || raw === 'false' || raw === 'off' || raw === 'no';
}

function getWorkerPoolSize(): number {
  const raw = Number(process.env.WEALTHRIO_PYTHON_WORKERS);
  if (Number.isFinite(raw) && raw >= 1) return Math.min(4, Math.floor(raw));
  return DEFAULT_WORKER_POOL_SIZE;
}

function getWorkerIdleShutdownMs(): number {
  const raw = Number(process.env.WEALTHRIO_PYTHON_WORKER_IDLE_MS);
  if (Number.isFinite(raw) && raw >= 0) return raw;
  return 2 * 60_000;
}

/** Error meaning "worker infrastructure is unusable" (safe to retry via one-shot spawn). */
class PythonWorkerFault extends Error {
  readonly workerFault = true;
  /** True when the request never started (start-up failure) and can be retried safely. */
  readonly retryable: boolean;

  constructor(message: string, retryable = true) {
    super(message);
    this.name = 'PythonWorkerFault';
    this.retryable = retryable;
  }
}

interface PendingRequest {
  id: number;
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

interface ReadyWaiter {
  resolve: () => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

class PythonWorker {
  readonly id = ++workerSeq;
  private child: ChildProcessWithoutNullStreams | null = null;
  private ready = false;
  private disposed = false;
  private starting: Promise<void> | null = null;
  private stdoutBuffer = '';
  private stderrTail = '';
  private pending: PendingRequest | null = null;
  private readyWaiter: ReadyWaiter | null = null;
  private idleTimer: NodeJS.Timeout | null = null;
  private tail: Promise<unknown> = Promise.resolve();
  private nextRequestId = 1;
  private pendingCount = 0;
  private requestsServed = 0;

  /** Queued + in-flight requests, used by the pool for least-loaded picks. */
  get load(): number {
    return this.pendingCount;
  }

  get usable(): boolean {
    return !this.disposed;
  }

  get servedCount(): number {
    return this.requestsServed;
  }

  async warm(): Promise<void> {
    this.clearIdleTimer();
    await this.ensureStarted();
  }

  exec(
    entry: WorkerEntry,
    action: string,
    payload: unknown,
    timeoutMs: number,
    label: string
  ): Promise<Record<string, unknown>> {
    this.clearIdleTimer();
    this.pendingCount += 1;
    const run = this.tail.then(() => this.runOnce(entry, action, payload, timeoutMs, label));
    this.tail = run.then(
      () => undefined,
      () => undefined
    );
    run
      .catch(() => undefined)
      .finally(() => {
        this.pendingCount = Math.max(0, this.pendingCount - 1);
        if (this.pendingCount === 0) this.scheduleIdleShutdown();
      });
    return run;
  }

  terminate(reason: string): void {
    if (this.disposed) return;
    this.disposed = true;
    this.ready = false;
    this.clearIdleTimer();
    const child = this.child;
    this.child = null;
    if (child && !child.killed) {
      try {
        child.kill('SIGKILL');
      } catch {
        /* already gone */
      }
    }
    const fault = new PythonWorkerFault(`Python worker dihentikan (${reason}).`);
    this.rejectPending(fault);
    this.rejectReady(fault);
  }

  private rejectPending(err: Error): void {
    const pending = this.pending;
    this.pending = null;
    if (pending) {
      clearTimeout(pending.timer);
      pending.reject(err);
    }
  }

  private rejectReady(err: Error): void {
    const waiter = this.readyWaiter;
    this.readyWaiter = null;
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.reject(err);
    }
  }

  private async ensureStarted(): Promise<void> {
    if (this.ready && this.child) return;
    if (this.disposed) throw new PythonWorkerFault('Python worker sudah dihentikan.');
    if (!this.starting) {
      this.starting = this.startWorker().finally(() => {
        this.starting = null;
      });
    }
    await this.starting;
  }

  private async startWorker(): Promise<void> {
    let resolved: { executable: string; version: string | null; error: string | null };
    try {
      resolved = await resolveWorkingPythonBin();
    } catch (err) {
      throw new PythonWorkerFault(
        `Resolusi Python runtime gagal: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    if (!resolved.version) {
      throw new PythonWorkerFault(
        `Python runtime tidak tersedia: ${resolved.error || 'tidak ditemukan'}`
      );
    }

    const pythonDir = getPythonDir();
    const workerScript = path.resolve(pythonDir, WORKER_SCRIPT_NAME);
    if (!fs.existsSync(workerScript)) {
      throw new PythonWorkerFault(`Berkas worker Python tidak ditemukan: ${workerScript}`);
    }

    const existingPyPath = process.env.PYTHONPATH
      ? `${pythonDir}${path.delimiter}${process.env.PYTHONPATH}`
      : pythonDir;

    const child = spawn(resolved.executable, ['-u', workerScript], {
      cwd: path.dirname(pythonDir),
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONPATH: existingPyPath,
        PYTHONUNBUFFERED: '1',
      },
    });

    this.child = child;
    this.ready = false;
    this.stdoutBuffer = '';
    this.stderrTail = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => this.onStdout(chunk));
    child.stderr.on('data', (chunk: string) => {
      this.stderrTail = (this.stderrTail + chunk).slice(-4000);
    });
    child.on('error', (err) => {
      this.handleExit(
        new PythonWorkerFault(
          `Gagal menjalankan Python worker (${resolved.executable}): ${err.message}`
        )
      );
    });
    child.on('close', (code, signal) => {
      if (this.disposed) return;
      const detail = this.stderrTail.trim().slice(-600);
      // The job may have partially run before the crash: never auto-retry it via one-shot.
      this.handleExit(
        new PythonWorkerFault(
          `Python worker berhenti tak terduga (code=${code ?? 'null'}, signal=${signal ?? 'null'})${detail ? `: ${detail}` : ''}`,
          false
        )
      );
    });

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.readyWaiter = null;
        reject(new PythonWorkerFault('Python worker tidak siap dalam batas waktu.'));
      }, WORKER_READY_TIMEOUT_MS);
      this.readyWaiter = { resolve, reject, timer };
    }).catch((err) => {
      this.terminate('startup failure');
      removeWorkerFromPool(this);
      throw err;
    });
  }

  private handleExit(fault: Error): void {
    if (this.disposed) return;
    this.disposed = true;
    this.ready = false;
    this.clearIdleTimer();
    this.child = null;
    this.rejectReady(fault);
    this.rejectPending(fault);
    removeWorkerFromPool(this);
  }

  private async runOnce(
    entry: WorkerEntry,
    action: string,
    payload: unknown,
    timeoutMs: number,
    label: string
  ): Promise<Record<string, unknown>> {
    await this.ensureStarted();
    const child = this.child;
    if (!child || !this.ready) {
      throw new PythonWorkerFault('Python worker tidak tersedia.');
    }

    const id = this.nextRequestId++;
    const frame = `${JSON.stringify({ id, entry, action, payload })}\n`;

    return new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending?.id === id) this.pending = null;
        reject(
          new Error(
            `Eksekusi Python Quant (${label}) melebihi batas waktu ${Math.round(timeoutMs / 1000)} detik.`
          )
        );
        // A wedged worker (e.g. an infinite loop) must be recycled, never reused.
        this.terminate('timeout');
      }, timeoutMs);

      this.pending = { id, resolve, reject, timer };
      this.clearIdleTimer();

      try {
        child.stdin.write(frame, 'utf8');
      } catch (err) {
        clearTimeout(timer);
        this.pending = null;
        reject(
          new PythonWorkerFault(
            `Gagal mengirim permintaan ke Python worker: ${err instanceof Error ? err.message : String(err)}`
          )
        );
        this.terminate('stdin failure');
      }
    });
  }

  private onStdout(chunk: string): void {
    this.stdoutBuffer += chunk;
    while (true) {
      const newlineIndex = this.stdoutBuffer.indexOf('\n');
      if (newlineIndex < 0) break;
      const line = this.stdoutBuffer.slice(0, newlineIndex).trim();
      this.stdoutBuffer = this.stdoutBuffer.slice(newlineIndex + 1);
      if (!line) continue;
      this.handleFrame(line);
    }
    // Guard against a runaway non-protocol line (e.g. an engine dumping huge output).
    if (this.stdoutBuffer.length > 4 * 1024 * 1024) {
      this.stdoutBuffer = this.stdoutBuffer.slice(-4096);
    }
  }

  private handleFrame(line: string): void {
    let frame: Record<string, unknown>;
    try {
      frame = JSON.parse(line) as Record<string, unknown>;
    } catch {
      console.warn(`[pythonQuantRunner] Frame worker tidak valid diabaikan: ${line.slice(0, 160)}`);
      return;
    }

    if (frame.ready === true) {
      this.ready = true;
      const waiter = this.readyWaiter;
      this.readyWaiter = null;
      if (waiter) {
        clearTimeout(waiter.timer);
        waiter.resolve();
      }
      return;
    }

    const pending = this.pending;
    if (!pending) return;
    if (frame.id !== pending.id) return;

    this.pending = null;
    clearTimeout(pending.timer);

    if (frame.ok === true) {
      this.requestsServed += 1;
      pending.resolve((frame.result ?? {}) as Record<string, unknown>);
      return;
    }

    const message =
      typeof frame.error === 'string' && frame.error.trim()
        ? frame.error
        : 'Python worker melaporkan kegagalan tanpa pesan.';
    pending.reject(new Error(message));
  }

  private scheduleIdleShutdown(): void {
    const idleMs = getWorkerIdleShutdownMs();
    if (idleMs <= 0 || this.disposed || this.pendingCount > 0 || this.pending) return;
    this.clearIdleTimer();
    this.idleTimer = setTimeout(() => {
      if (this.pending || this.pendingCount > 0) return;
      this.terminate('idle');
      removeWorkerFromPool(this);
    }, idleMs);
    this.idleTimer.unref?.();
  }

  private clearIdleTimer(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }
}

const workerPool: PythonWorker[] = [];

function removeWorkerFromPool(worker: PythonWorker): void {
  const index = workerPool.indexOf(worker);
  if (index >= 0) workerPool.splice(index, 1);
}

function pruneDeadWorkers(): void {
  for (let i = workerPool.length - 1; i >= 0; i -= 1) {
    if (!workerPool[i].usable) workerPool.splice(i, 1);
  }
}

/** Picks the least-loaded live worker, spawning one while the pool is below its size limit. */
function acquireWorker(): PythonWorker {
  pruneDeadWorkers();

  if (workerPool.length === 0) {
    const worker = new PythonWorker();
    workerPool.push(worker);
    return worker;
  }

  let least = workerPool[0];
  for (const worker of workerPool) {
    if (worker.load < least.load) least = worker;
  }

  if (workerPool.length < getWorkerPoolSize() && least.load > 0) {
    const worker = new PythonWorker();
    workerPool.push(worker);
    return worker;
  }

  return least;
}

/** True when `execPythonJsonScript` can be served by a warm worker for this script. */
function resolveWorkerEntry(scriptRelativePath: string): WorkerEntry | null {
  if (isPythonWorkerDisabled()) return null;
  if (Date.now() < workerCooldownUntil) return null;
  const base = path.basename(scriptRelativePath.replace(/\\/g, '/')).toLowerCase();
  return WORKER_ENTRY_BY_SCRIPT[base] ?? null;
}

function isWorkerFault(err: unknown): err is PythonWorkerFault {
  return Boolean(err && typeof err === 'object' && 'workerFault' in err);
}

/**
 * Boots one warm worker so the first interactive request does not pay interpreter start-up.
 * Never throws: failures are logged and requests fall back to one-shot subprocess execution.
 */
export async function warmPythonQuantWorker(): Promise<void> {
  if (isPythonWorkerDisabled()) return;
  const worker = acquireWorker();
  try {
    const startedAt = performance.now();
    await worker.warm();
    console.info(
      `[pythonQuantRunner] Warm Python worker #${worker.id} siap dalam ${Math.round(performance.now() - startedAt)} ms.`
    );
    await checkPythonQuantHealth(true);
  } catch (err) {
    removeWorkerFromPool(worker);
    worker.terminate('warmup failure');
    workerCooldownUntil = Date.now() + WORKER_COOLDOWN_MS;
    console.warn(
      `[pythonQuantRunner] Warm worker tidak dapat dimulai; memakai mode subprocess per-request. ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/** Stops every warm worker (called on graceful shutdown so no orphan Python processes remain). */
export function shutdownPythonQuantWorkers(): void {
  for (const worker of [...workerPool]) {
    removeWorkerFromPool(worker);
    worker.terminate('shutdown');
  }
}

export function getPythonWorkerStats(): { workers: number; busy: number; served: number } {
  return {
    workers: workerPool.length,
    busy: workerPool.filter((worker) => worker.load > 0).length,
    served: workerPool.reduce((sum, worker) => sum + worker.servedCount, 0),
  };
}

process.once('exit', () => {
  shutdownPythonQuantWorkers();
});

function getIdleWorker(): PythonWorker | null {
  pruneDeadWorkers();
  for (const worker of workerPool) {
    if (worker.load === 0) return worker;
  }
  return null;
}

async function probeModulesViaWorker(modules: string[]): Promise<string[] | null> {
  if (isPythonWorkerDisabled() || Date.now() < workerCooldownUntil) return null;
  // Never queue a health probe behind a long-running job: an idle warm worker answers in ~1 ms,
  // otherwise fall back to the cold subprocess probe.
  const worker = getIdleWorker();
  if (!worker) return null;
  try {
    const result = await worker.exec(
      'quant_cli',
      '__probe_modules__',
      { modules },
      8000,
      'health_probe'
    );
    const missing = result.missing;
    return Array.isArray(missing) ? missing.map((entry) => String(entry)) : [];
  } catch (err) {
    if (isWorkerFault(err)) return null;
    throw err;
  }
}

async function probeModulesViaSubprocess(
  executable: string,
  pythonDir: string,
  modules: string[]
): Promise<string[]> {
  const probeScript = [
    'import importlib, json, sys',
    `sys.path.insert(0, ${JSON.stringify(pythonDir)})`,
    `mods = ${JSON.stringify(modules)}`,
    'missing = []',
    'for m in mods:',
    '  try:',
    '    importlib.import_module(m)',
    '  except Exception as e:',
    '    missing.append(f"{m}: {e}")',
    'print(json.dumps({"missing": missing}))',
  ].join('\n');

  const { stdout } = await execFileAsync(executable, ['-c', probeScript], {
    timeout: 5000,
    cwd: process.cwd(),
    env: { ...process.env, PYTHONPATH: pythonDir },
  });
  const parsed = JSON.parse(stdout.trim() || '{}') as { missing?: string[] };
  return Array.isArray(parsed.missing) ? parsed.missing.map((entry) => String(entry)) : [];
}

export function getCachedPythonQuantHealth(): PythonHealthStatus | null {
  return cachedHealth?.status ?? null;
}

export function checkPythonQuantHealth(forceRefresh = false): Promise<PythonHealthStatus> {
  if (healthProbeInFlight) return healthProbeInFlight;
  const probe = checkPythonQuantHealthUncached(forceRefresh);
  const tracked = probe.finally(() => {
    if (healthProbeInFlight === tracked) healthProbeInFlight = null;
  });
  healthProbeInFlight = tracked;
  return tracked;
}

async function checkPythonQuantHealthUncached(forceRefresh: boolean): Promise<PythonHealthStatus> {
  const startedAt = performance.now();
  const now = Date.now();
  if (!forceRefresh && cachedHealth) {
    const ttlMs =
      cachedHealth.status.available && cachedHealth.status.modulesAvailable
        ? 5 * 60_000
        : 30_000;
    if (now - cachedHealth.checkedAt < ttlMs) {
      return cachedHealth.status;
    }
  }
  const previousStatus = cachedHealth?.status ?? null;
  const workerStats = getPythonWorkerStats();
  if (previousStatus && workerStats.workers > 0 && workerStats.busy > 0) {
    return {
      ...previousStatus,
      probeMode: 'CACHED_BUSY',
      probeDeferred: true,
    };
  }

  const configuredBin = getConfiguredPythonBin();
  const checkedModules = [
    'quant_cli',
    'engine_v2',
    'analytics_v2',
    'indicators',
    'data_pipeline',
    'dsl_evaluator',
    'quant_intelligence',
    'smart_money_lab',
    'physics_surge_engine',
    'backtester',
  ];

  const resolved = await resolveWorkingPythonBin();
  let executable = resolved.executable;
  let version = resolved.version;
  let resolveError = resolved.error;

  // A forced refresh invalidates the health snapshot, not the interpreter path (re-probing
  // `python --version` on every health poll added ~200 ms for no benefit). Only re-resolve when
  // the cached binary turns out to be unusable.
  if (!version && forceRefresh) {
    const forced = await resolveWorkingPythonBin(true);
    executable = forced.executable;
    version = forced.version;
    resolveError = forced.error;
  }

  if (!version) {
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const status: PythonHealthStatus = {
      available: false,
      configuredBin,
      executable,
      version: null,
      latencyMs,
      startupLatencyMs: previousStatus?.startupLatencyMs ?? latencyMs,
      probeMode: 'SUBPROCESS',
      probeDeferred: false,
      modulesAvailable: false,
      physicsReady: false,
      checkedModules,
      missingModules: checkedModules,
      error: resolveError || 'Python runtime unavailable',
    };
    cachedHealth = { status, checkedAt: now };
    return status;
  }

  const pythonDir = getPythonDir();

  try {
    // Warm-path probe: the worker already imported the stack, so module checks are dictionary
    // look-ups instead of a full interpreter boot.
    const workerMissing = await probeModulesViaWorker(checkedModules);
    const missing = workerMissing ?? (await probeModulesViaSubprocess(executable, pythonDir, checkedModules));
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const probeMode = workerMissing === null ? 'SUBPROCESS' : 'WARM_WORKER';
    const physicsMissing = missing.some((m) => m.startsWith('physics_surge_engine'));
    const status: PythonHealthStatus = {
      available: true,
      configuredBin,
      executable,
      version,
      latencyMs,
      startupLatencyMs:
        previousStatus?.startupLatencyMs ?? (probeMode === 'SUBPROCESS' ? latencyMs : null),
      probeMode,
      probeDeferred: false,
      modulesAvailable: missing.length === 0,
      physicsReady: !physicsMissing,
      checkedModules,
      missingModules: missing,
      error: missing.length > 0 ? `Module import issues: ${missing.join('; ')}` : null,
    };
    cachedHealth = { status, checkedAt: now };
    return status;
  } catch (err) {
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));
    const status: PythonHealthStatus = {
      available: true,
      configuredBin,
      executable,
      version,
      latencyMs,
      startupLatencyMs: previousStatus?.startupLatencyMs ?? latencyMs,
      probeMode: 'SUBPROCESS',
      probeDeferred: false,
      modulesAvailable: false,
      physicsReady: false,
      checkedModules,
      missingModules: checkedModules,
      error: err instanceof Error ? err.message : String(err),
    };
    cachedHealth = { status, checkedAt: now };
    return status;
  }
}

function resolvePythonScriptPath(scriptRelativePath: string): string {
  const pythonDir = getPythonDir();
  const normalizedRel = scriptRelativePath.replace(/\\/g, '/');
  return normalizedRel.startsWith('python/')
    ? path.resolve(pythonDir, normalizedRel.slice('python/'.length))
    : path.resolve(process.cwd(), scriptRelativePath);
}

async function runPythonScriptOnce(options: {
  scriptRelativePath: string;
  stdinPayload: unknown;
  timeoutMs: number;
  label: string;
  pythonBin?: string;
}): Promise<Record<string, unknown>> {
  const { executable } = options.pythonBin
    ? { executable: options.pythonBin }
    : await resolveWorkingPythonBin();
  const pythonDir = getPythonDir();
  const resolvedScript = resolvePythonScriptPath(options.scriptRelativePath);
  const { timeoutMs, label } = options;

  const existingPyPath = process.env.PYTHONPATH
    ? `${pythonDir}${path.delimiter}${process.env.PYTHONPATH}`
    : pythonDir;

  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const proc = spawn(executable, [resolvedScript], {
      cwd: path.dirname(pythonDir),
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
      env: {
        ...process.env,
        PYTHONPATH: existingPyPath,
        PYTHONUNBUFFERED: '1',
      },
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      proc.kill('SIGKILL');
      reject(
        new Error(
          `Eksekusi Python Quant (${label}) melebihi batas waktu ${Math.round(timeoutMs / 1000)} detik.`
        )
      );
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(
        new Error(
          `Gagal menjalankan Python runtime (${executable}) untuk ${label}: ${err.message}`
        )
      );
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        const cleanErr = stderr.trim() || `Python ${label} exited with code ${code}`;
        reject(new Error(cleanErr));
        return;
      }
      try {
        const parsed = JSON.parse(stdout) as Record<string, unknown>;
        resolve(parsed);
      } catch (e) {
        reject(
          new Error(
            `Output Python ${label} bukan JSON valid: ${e instanceof Error ? e.message : String(e)}`
          )
        );
      }
    });

    proc.stdin.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`Gagal menulis input ke Python ${label}: ${err.message}`));
    });

    proc.stdin.write(JSON.stringify(options.stdinPayload));
    proc.stdin.end();
  });
}

export async function execPythonJsonScript(options: {
  scriptRelativePath: string;
  stdinPayload: unknown;
  timeoutMs?: number;
  label?: string;
  pythonBin?: string;
}): Promise<Record<string, unknown>> {
  const timeoutMs = options.timeoutMs ?? 45_000;
  const label = options.label ?? path.basename(options.scriptRelativePath);
  const workerEntry = resolveWorkerEntry(options.scriptRelativePath);

  if (workerEntry && !options.pythonBin) {
    const request =
      options.stdinPayload && typeof options.stdinPayload === 'object' && !Array.isArray(options.stdinPayload)
        ? (options.stdinPayload as Record<string, unknown>)
        : {};
    const action = typeof request.action === 'string' ? request.action : '';
    // quant_cli receives { action, payload }; backtester receives the raw payload object.
    const payload =
      workerEntry === 'backtester'
        ? options.stdinPayload
        : request.payload !== undefined
          ? request.payload
          : action
            ? {}
            : request;

    try {
      const worker = acquireWorker();
      return await worker.exec(workerEntry, action, payload, timeoutMs, label);
    } catch (err) {
      if (!isWorkerFault(err) || !err.retryable) throw err;
      console.warn(
        `[pythonQuantRunner] Warm worker tidak tersedia untuk ${label}; fallback ke subprocess sekali jalan. ${err.message}`
      );
    }
  }

  return runPythonScriptOnce({
    scriptRelativePath: options.scriptRelativePath,
    stdinPayload: options.stdinPayload,
    timeoutMs,
    label,
    pythonBin: options.pythonBin,
  });
}
