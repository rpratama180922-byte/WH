import { Router } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { toHireYourMckSpec, parseHireCheckOutput } from '../../lib/deckIntelligence/hireSpec.ts';
import { getPythonDir, resolvePythonExecutable } from '../services/pythonQuantRunner.ts';
import { renderBuiltinDeckFiles } from '../services/builtinDeckRenderer.ts';

export const deckRouter = Router();

type HireQa = ReturnType<typeof parseHireCheckOutput> & {
  returnCode?: number | null;
  notes?: string[];
  renderWarnings?: string[];
};

type DeckJobStatus = 'queued' | 'rendering' | 'completed' | 'failed';

interface DeckJob {
  jobId: string;
  status: DeckJobStatus;
  filenameBase: string;
  strictQa: boolean;
  createdAt: string;
  updatedAt: string;
  message?: string;
  error?: string;
  blocked?: string;
  qa?: HireQa;
  check?: string;
  renderLog?: string;
  specPath?: string;
  originalSpecPath?: string;
  pptxPath?: string;
  xlsxPath?: string;
}

const PPTX_MEDIA = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const XLSX_MEDIA = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const deckJobs = new Map<string, DeckJob>();
const MAX_JOBS = 60;

function getDeckRoot(): string {
  const configured = process.env.WEALTHRIO_DECK_DIR?.trim();
  const root = configured ? path.resolve(configured) : path.join(os.tmpdir(), 'wealthrio-deck-jobs');
  fs.mkdirSync(root, { recursive: true });
  return root;
}

function safeName(raw: string): string {
  return (
    String(raw || 'wealthrio-deck')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/^[._]+|[._]+$/g, '')
      .slice(0, 90) || 'wealthrio-deck'
  );
}

function touch(job: DeckJob): void {
  job.updatedAt = new Date().toISOString();
}

function pruneJobs(): void {
  if (deckJobs.size <= MAX_JOBS) return;
  const removable = [...deckJobs.values()]
    .filter((j) => j.status === 'completed' || j.status === 'failed')
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
  while (deckJobs.size > MAX_JOBS && removable.length > 0) {
    const oldest = removable.shift();
    if (oldest) deckJobs.delete(oldest.jobId);
  }
}

type DeckPythonSource = 'env' | 'bundled' | 'system' | 'system-provisioned';

export interface DeckPython {
  executable: string | null;
  source?: DeckPythonSource;
  env: NodeJS.ProcessEnv;
  error?: string;
}

const DECK_PY_IMPORT_PROBE = "import hire_your_mck.cli, pptx, openpyxl, jsonschema; print('DECK_PY_OK')";
let cachedDeckPython: { key: string; py: DeckPython } | null = null;

/** User-writable folder used when a system Python has no hire-your-mck yet. */
function getDeckDepTarget(): string {
  const configured = process.env.WEALTHRIO_DATA_DIR?.trim();
  const base = configured ? path.resolve(configured) : path.join(os.homedir(), '.wealthrio');
  return path.join(base, 'python-deck-deps');
}

/**
 * Environment for running the deck CLI.
 * - bundled: hermetic embedded runtime; ignore host Python env/user site.
 * - system: keep user site enabled so pip --user / normal installs are found.
 */
function deckPythonEnv(kind: 'bundled' | 'system', extraPaths: string[] = []): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', PYTHONUNBUFFERED: '1' };
  if (kind === 'bundled') {
    delete env.PYTHONPATH;
    delete env.PYTHONHOME;
    delete env.PYTHONSTARTUP;
    env.PYTHONNOUSERSITE = '1';
    return env;
  }
  const parts = extraPaths.filter(Boolean);
  if (env.PYTHONPATH) parts.push(env.PYTHONPATH);
  try {
    parts.push(getPythonDir());
  } catch {
    /* ignore */
  }
  if (parts.length) env.PYTHONPATH = parts.join(path.delimiter);
  return env;
}

function runQuick(
  exe: string,
  args: string[],
  timeoutMs: number,
  env: NodeJS.ProcessEnv
): Promise<{ ok: boolean; stdout: string; stderr: string; error?: string }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(exe, args, { cwd: process.cwd(), env, windowsHide: true, shell: false });
    } catch (err) {
      resolve({ ok: false, stdout: '', stderr: '', error: err instanceof Error ? err.message : String(err) });
      return;
    }
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        /* already gone */
      }
      resolve({ ok: false, stdout, stderr, error: `timeout ${Math.round(timeoutMs / 1000)}s` });
    }, timeoutMs);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr?.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok: false, stdout, stderr, error: err.message });
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ok: code === 0, stdout, stderr, error: code === 0 ? undefined : `exit ${code ?? 'null'}` });
    });
  });
}

async function hasDeckModule(exe: string, env: NodeJS.ProcessEnv, timeoutMs = 20_000): Promise<{ ok: boolean; detail: string }> {
  const res = await runQuick(exe, ['-c', DECK_PY_IMPORT_PROBE], timeoutMs, env);
  if (res.ok && res.stdout.includes('DECK_PY_OK')) return { ok: true, detail: '' };
  return { ok: false, detail: (res.stderr || res.error || res.stdout || 'import hire_your_mck gagal').trim().slice(-300) };
}

function bundledDeckPythonCandidates(): string[] {
  const exeName = process.platform === 'win32' ? 'python.exe' : 'python3';
  const out: string[] = [];
  const push = (p?: string | null) => {
    if (p && p.trim()) out.push(path.resolve(p.trim()));
  };
  push(process.env.WEALTHRIO_DECK_PYTHON);
  if (process.env.WEALTHRIO_RESOURCES_DIR?.trim()) {
    push(path.join(process.env.WEALTHRIO_RESOURCES_DIR.trim(), 'python-deck', exeName));
  }
  try {
    push(path.join(getPythonDir(), '..', 'python-deck', exeName));
  } catch {
    /* ignore */
  }
  if (process.env.WEALTHRIO_PYTHON_DIR?.trim()) {
    push(path.join(path.resolve(process.env.WEALTHRIO_PYTHON_DIR.trim()), '..', 'python-deck', exeName));
  }
  push(path.join(process.cwd(), 'build', 'python-deck', exeName));
  push(path.join(process.cwd(), 'python-deck', exeName));
  return [...new Set(out)];
}

/** Last-resort provisioning: install hire-your-mck into a per-user folder for a system Python. */
async function provisionSystemDeckDeps(python: string): Promise<{ ok: boolean; detail: string; target: string }> {
  const target = getDeckDepTarget();
  try {
    fs.mkdirSync(target, { recursive: true });
  } catch (err) {
    return { ok: false, target, detail: `tidak dapat membuat folder ${target}: ${err instanceof Error ? err.message : String(err)}` };
  }
  const pipEnv: NodeJS.ProcessEnv = { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', PYTHONUNBUFFERED: '1' };
  const install = await runQuick(
    python,
    ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', '--upgrade', '--target', target, 'hire-your-mck'],
    240_000,
    pipEnv
  );
  if (!install.ok) {
    return { ok: false, target, detail: (install.stderr || install.stdout || install.error || 'pip install gagal').trim().slice(-500) };
  }
  const probe = await hasDeckModule(python, deckPythonEnv('system', [target]));
  return { ok: probe.ok, target, detail: probe.detail };
}

/**
 * Resolve which Python runs the deck engine.
 *
 * Priority: bundled runtime (shipped in resources/python-deck, includes
 * hire-your-mck) -> WEALTHRIO_DECK_PYTHON -> system Python that already has
 * hire-your-mck -> system Python with automatic per-user pip install.
 */
export async function resolveDeckPython(forceRefresh = false): Promise<DeckPython> {
  const key = JSON.stringify([
    process.env.WEALTHRIO_DECK_PYTHON || '',
    process.env.WEALTHRIO_PYTHON_DIR || '',
    process.env.WEALTHRIO_RESOURCES_DIR || '',
    process.env.WEALTHRIO_DATA_DIR || '',
    process.env.PYTHONPATH || '',
    process.cwd(),
  ]);
  if (!forceRefresh && cachedDeckPython?.key === key) return cachedDeckPython.py;

  const failures: string[] = [];
  for (const candidate of bundledDeckPythonCandidates()) {
    if (!fs.existsSync(candidate)) continue;
    const env = deckPythonEnv('bundled');
    const probe = await hasDeckModule(candidate, env);
    if (probe.ok) {
      const py: DeckPython = { executable: candidate, source: 'bundled', env };
      cachedDeckPython = { key, py };
      return py;
    }
    failures.push(`runtime bawaan ${candidate}: ${probe.detail}`);
  }

  let system: { executable: string; version: string | null; error: string | null } | null = null;
  try {
    system = await resolvePythonExecutable();
  } catch (err) {
    failures.push(`deteksi Python sistem: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (system?.version) {
    const systemEnv = deckPythonEnv('system');
    const probe = await hasDeckModule(system.executable, systemEnv);
    if (probe.ok) {
      const py: DeckPython = { executable: system.executable, source: 'system', env: systemEnv };
      cachedDeckPython = { key, py };
      return py;
    }
    const provisioned = await provisionSystemDeckDeps(system.executable);
    if (provisioned.ok) {
      const py: DeckPython = {
        executable: system.executable,
        source: 'system-provisioned',
        env: deckPythonEnv('system', [provisioned.target]),
      };
      cachedDeckPython = { key, py };
      return py;
    }
    failures.push(`Python sistem ${system.executable}: ${probe.detail}; auto-install hire-your-mck gagal: ${provisioned.detail}`);
  } else {
    failures.push(`Python sistem tidak ditemukan${system?.error ? `: ${system.error}` : ''}`);
  }

  const unavailablePy: DeckPython = {
    executable: null,
    env: deckPythonEnv('system'),
    error:
      'Runtime Python untuk deck engine tidak tersedia. Runtime bawaan (resources/python-deck) tidak ditemukan/rusak dan penyiapan Python sistem gagal. ' +
      `Detail: ${failures.slice(0, 3).join(' | ').slice(0, 900)}`,
  };
  cachedDeckPython = { key, py: unavailablePy };
  return unavailablePy;
}

function runHireCli(
  python: string,
  args: string[],
  timeoutMs: number,
  env: NodeJS.ProcessEnv
): Promise<{ code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(python, ['-m', 'hire_your_mck.cli', ...args], {
        cwd: process.cwd(),
        env: { ...env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', PYTHONUNBUFFERED: '1' },
        windowsHide: true,
        shell: false,
      });
    } catch (err) {
      resolve({ code: null, stdout: '', stderr: '', timedOut: false, spawnError: err instanceof Error ? err.message : String(err) });
      return;
    }
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try {
        child.kill('SIGKILL');
      } catch {
        /* already gone */
      }
      resolve({ code: null, stdout, stderr: `${stderr}\nTimed out after ${Math.round(timeoutMs / 1000)}s`, timedOut: true });
    }, timeoutMs);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr?.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: null, stdout, stderr, timedOut: false, spawnError: err.message });
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code: typeof code === 'number' ? code : null, stdout, stderr, timedOut: false });
    });
  });
}

function friendlyHireError(stderr: string): string | null {
  if (/No module named ['"]?hire_your_mck/i.test(stderr)) {
    return 'hire-your-mck tidak dapat diimpor oleh runtime Python deck yang terdeteksi. Periksa instalasi aplikasi (resources/python-deck) lalu coba lagi.';
  }
  return null;
}

interface DeckBundle {
  blocked?: string;
  error?: string;
  qa: HireQa;
  check: string;
  renderLog: string;
  specPath: string;
  originalSpecPath: string;
  pptxPath?: string;
  xlsxPath?: string;
}

async function renderDeckBundle(options: {
  wealthrioSpec: Record<string, any>;
  filenameBase: string;
  saveDir: string;
  outDir: string;
  python: DeckPython;
}): Promise<DeckBundle> {
  const { wealthrioSpec, filenameBase, saveDir, outDir, python: deckPy } = options;
  const { hireSpec, notes } = toHireYourMckSpec(wealthrioSpec);
  fs.mkdirSync(saveDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const hirePath = path.join(saveDir, `${filenameBase}.storyline.json`);
  const origPath = path.join(saveDir, `${filenameBase}.wealthrio.json`);
  fs.writeFileSync(hirePath, JSON.stringify(hireSpec, null, 2), 'utf8');
  fs.writeFileSync(origPath, JSON.stringify(wealthrioSpec, null, 2), 'utf8');

  if (!deckPy.executable) {
    const builtin = renderBuiltinDeckFiles({
      hireSpec,
      filenameBase,
      outDir,
      notes,
    });
    const qa: HireQa = {
      ...builtin.qa,
      returnCode: 0,
      notes: builtin.notes,
    };
    const bundle: DeckBundle = {
      qa,
      check: builtin.check,
      renderLog: builtin.renderLog,
      specPath: hirePath,
      originalSpecPath: origPath,
      pptxPath: builtin.pptxPath,
      xlsxPath: builtin.xlsxPath,
    };
    if (!qa.schemaValid) {
      bundle.blocked = 'Built-in deck schema validation failed; render blocked.';
    }
    return bundle;
  }

  const pythonExe = deckPy.executable;
  const pythonEnv = deckPy.env;
  const checkRun = await runHireCli(pythonExe, ['check', hirePath], 120_000, pythonEnv);
  const checkLog = `${checkRun.stdout}${checkRun.stderr ? `\n${checkRun.stderr}` : ''}`.slice(-6000);
  const qa: HireQa = { ...parseHireCheckOutput(checkRun.stdout), returnCode: checkRun.code, notes };
  const bundle: DeckBundle = {
    qa,
    check: checkLog,
    renderLog: '',
    specPath: hirePath,
    originalSpecPath: origPath,
  };

  if (checkRun.spawnError) {
    bundle.error = friendlyHireError(checkRun.stderr) || `Gagal menjalankan Python deck (${pythonExe}): ${checkRun.spawnError}`;
    return bundle;
  }
  const missing = friendlyHireError(checkLog);
  if (missing && (checkRun.code !== 0 || /No module named/i.test(checkLog))) {
    bundle.error = missing;
    return bundle;
  }
  if (checkRun.timedOut) {
    bundle.error = 'hire-your-mck check melewati batas waktu (120 detik).';
    return bundle;
  }
  // Only a schema failure hard-blocks rendering; other QA failures are reported in job.qa
  // (and can hard-block when the caller passes strictQa=true).
  if (!qa.schemaValid) {
    bundle.blocked = 'hire-your-mck schema validation failed; render blocked.';
    return bundle;
  }

  const theme = String(hireSpec?.meta?.theme || 'navy');
  const renderRun = await runHireCli(pythonExe, ['render', hirePath, '--out', outDir, '--theme', theme], 300_000, pythonEnv);
  const renderLog = `${renderRun.stdout}${renderRun.stderr ? `\n${renderRun.stderr}` : ''}`;
  bundle.renderLog = renderLog.slice(-6000);
  qa.renderWarnings = renderLog
    .split(/\r?\n/)
    .filter((line) => /^warn:/i.test(line.trim()))
    .slice(0, 40);
  if (renderRun.code !== 0) {
    bundle.error = friendlyHireError(renderLog) || renderLog.trim().slice(-2000) || `hire-your-mck render gagal (exit ${renderRun.code ?? 'null'}).`;
    return bundle;
  }
  const outFiles = fs.readdirSync(outDir);
  const pptx = outFiles.find((f) => f.toLowerCase().endsWith('.pptx'));
  const xlsx = outFiles.find((f) => f.toLowerCase().endsWith('.xlsx'));
  if (!pptx) {
    bundle.error = renderLog.trim().slice(-2000) || 'hire-your-mck render tidak menghasilkan PPTX.';
    return bundle;
  }
  bundle.pptxPath = path.join(outDir, pptx);
  if (xlsx) bundle.xlsxPath = path.join(outDir, xlsx);
  return bundle;
}

function publicJob(job: DeckJob): Record<string, unknown> {
  return {
    jobId: job.jobId,
    status: job.status,
    filenameBase: job.filenameBase,
    strictQa: job.strictQa,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    message: job.message,
    error: job.error,
    blocked: job.blocked,
    qa: job.qa,
    check: job.check,
    renderLog: job.renderLog,
    pptxReady: Boolean(job.pptxPath),
    xlsxReady: Boolean(job.xlsxPath),
    specReady: Boolean(job.specPath),
  };
}

async function processDeckJob(job: DeckJob, wealthrioSpec: Record<string, any>): Promise<void> {
  job.status = 'rendering';
  touch(job);
  try {
    const py = await resolveDeckPython();
    const jobDir = path.join(getDeckRoot(), job.jobId);
    const bundle = await renderDeckBundle({
      wealthrioSpec,
      filenameBase: job.filenameBase,
      saveDir: jobDir,
      outDir: path.join(jobDir, 'out'),
      python: py,
    });
    job.qa = bundle.qa;
    job.check = bundle.check;
    job.renderLog = bundle.renderLog;
    job.specPath = bundle.specPath;
    job.originalSpecPath = bundle.originalSpecPath;
    job.pptxPath = bundle.pptxPath;
    job.xlsxPath = bundle.xlsxPath;
    if (bundle.blocked) {
      job.blocked = bundle.blocked;
      job.status = 'failed';
      job.error = bundle.blocked;
    } else if (job.strictQa && bundle.qa.failCount > 0) {
      job.status = 'failed';
      job.error = `QA gate failed (${bundle.qa.failCount} check failure(s)); render skipped because strictQa=true.`;
    } else if (bundle.error || !bundle.pptxPath) {
      job.status = 'failed';
      job.error = bundle.error || 'Deck render failed';
    } else {
      job.status = 'completed';
      job.message = bundle.qa.failCount > 0 ? 'Deck rendered (QA check reported failures; see qa.fails)' : 'Deck rendered';
    }
  } catch (err) {
    job.status = 'failed';
    job.error = err instanceof Error ? err.message : String(err);
  }
  touch(job);
  pruneJobs();
}

deckRouter.get('/status', async (_req, res) => {
  const py = await resolveDeckPython();
  res.json({
    ok: true,
    engine: py.executable ? 'hire-your-mck' : 'builtin-ooxml',
    pythonAvailable: Boolean(py.executable),
    pythonSource: py.source ?? null,
    pythonExecutable: py.executable,
    fallbackActive: !py.executable,
    message: py.executable
      ? `Deck engine Python (${py.source}) aktif.`
      : 'Runtime Python hire-your-mck tidak tersedia; engine OOXML bawaan (PPTX + XLSX) aktif otomatis.',
  });
});

deckRouter.post('/jobs', (req, res) => {
  const spec = req.body?.spec;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    res.status(400).json({ error: 'spec object is required' });
    return;
  }
  const filenameBase = safeName(String(req.body?.filenameBase || 'wealthrio-deck'));
  const strictQa = req.body?.strictQa === true;
  const now = new Date().toISOString();
  const job: DeckJob = {
    jobId: randomUUID(),
    status: 'queued',
    filenameBase,
    strictQa,
    createdAt: now,
    updatedAt: now,
  };
  deckJobs.set(job.jobId, job);
  void processDeckJob(job, spec as Record<string, any>);
  res.status(202).json({ jobId: job.jobId, status: job.status });
});

deckRouter.get('/jobs/:jobId', (req, res) => {
  const job = deckJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Deck job not found' });
    return;
  }
  res.json(publicJob(job));
});

deckRouter.get('/jobs/:jobId/download', (req, res) => {
  const job = deckJobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'Deck job not found' });
    return;
  }
  const type = String(req.query.type || 'pptx').toLowerCase();
  if (type === 'qa') {
    res.json({ jobId: job.jobId, status: job.status, qa: job.qa, check: job.check, renderLog: job.renderLog });
    return;
  }
  if (job.status !== 'completed') {
    res.status(409).json({ error: `Job status is ${job.status}` });
    return;
  }
  const map: Record<string, { file?: string; media: string; suffix: string }> = {
    pptx: { file: job.pptxPath, media: PPTX_MEDIA, suffix: '.pptx' },
    xlsx: { file: job.xlsxPath, media: XLSX_MEDIA, suffix: '-sources.xlsx' },
    json: { file: job.specPath, media: 'application/json', suffix: '.storyline.json' },
    original: { file: job.originalSpecPath, media: 'application/json', suffix: '.wealthrio.json' },
  };
  const entry = map[type];
  if (!entry) {
    res.status(400).json({ error: 'type must be pptx, xlsx, json, original or qa' });
    return;
  }
  if (!entry.file || !fs.existsSync(entry.file)) {
    res.status(404).json({ error: `${type} not available` });
    return;
  }
  res.setHeader('Content-Type', entry.media);
  res.setHeader('Content-Disposition', `attachment; filename="${job.filenameBase}${entry.suffix}"`);
  res.send(fs.readFileSync(entry.file));
});

deckRouter.post('/render', async (req, res) => {
  const spec = req.body?.spec;
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    res.status(400).json({ error: 'spec object is required' });
    return;
  }
  const filenameBase = safeName(String(req.body?.filenameBase || 'wealthrio-deck'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-deck-'));
  try {
    const py = await resolveDeckPython();
    const bundle = await renderDeckBundle({
      wealthrioSpec: spec as Record<string, any>,
      filenameBase,
      saveDir: tmp,
      outDir: path.join(tmp, 'out'),
      python: py,
    });
    if (bundle.blocked) {
      res.status(422).json({ error: bundle.blocked, qa: bundle.qa, check: bundle.check });
      return;
    }
    if (!bundle.pptxPath) {
      res.status(500).json({ error: bundle.error || 'Render failed', qa: bundle.qa, check: bundle.check, render: bundle.renderLog });
      return;
    }
    res.setHeader('Content-Type', PPTX_MEDIA);
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.pptx"`);
    res.setHeader('X-Deck-QA-Status', bundle.qa.status);
    res.send(fs.readFileSync(bundle.pptxPath));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Deck render failed' });
  } finally {
    try {
      fs.rmSync(tmp, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
});
