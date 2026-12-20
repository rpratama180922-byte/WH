import { Router } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { toHireYourMckSpec, parseHireCheckOutput } from '../../lib/deckIntelligence/hireSpec.ts';
import { resolvePythonExecutable } from '../services/pythonQuantRunner.ts';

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

function runHireCli(
  python: string,
  args: string[],
  timeoutMs: number
): Promise<{ code: number | null; stdout: string; stderr: string; timedOut: boolean; spawnError?: string }> {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(python, ['-m', 'hire_your_mck.cli', ...args], {
        cwd: process.cwd(),
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1', PYTHONUNBUFFERED: '1' },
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
    return 'hire-your-mck belum terpasang pada Python runtime yang dipakai WealthRio. Jalankan: pip install "hire-your-mck" lalu coba lagi.';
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
  python: string;
}): Promise<DeckBundle> {
  const { wealthrioSpec, filenameBase, saveDir, outDir, python } = options;
  const { hireSpec, notes } = toHireYourMckSpec(wealthrioSpec);
  fs.mkdirSync(saveDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const hirePath = path.join(saveDir, `${filenameBase}.storyline.json`);
  const origPath = path.join(saveDir, `${filenameBase}.wealthrio.json`);
  fs.writeFileSync(hirePath, JSON.stringify(hireSpec, null, 2), 'utf8');
  fs.writeFileSync(origPath, JSON.stringify(wealthrioSpec, null, 2), 'utf8');

  const checkRun = await runHireCli(python, ['check', hirePath], 120_000);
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
    bundle.error = friendlyHireError(checkRun.stderr) || `Gagal menjalankan Python (${python}): ${checkRun.spawnError}`;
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
  const renderRun = await runHireCli(python, ['render', hirePath, '--out', outDir, '--theme', theme], 300_000);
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
    const py = await resolvePythonExecutable();
    if (!py.version) {
      job.status = 'failed';
      job.error = `Python runtime tidak tersedia: ${py.error || 'tidak ditemukan'}. Deck engine memerlukan Python + hire-your-mck.`;
      touch(job);
      return;
    }
    const jobDir = path.join(getDeckRoot(), job.jobId);
    const bundle = await renderDeckBundle({
      wealthrioSpec,
      filenameBase: job.filenameBase,
      saveDir: jobDir,
      outDir: path.join(jobDir, 'out'),
      python: py.executable,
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
    const py = await resolvePythonExecutable();
    if (!py.version) {
      res.status(503).json({ error: `Python runtime tidak tersedia: ${py.error || 'tidak ditemukan'}.` });
      return;
    }
    const bundle = await renderDeckBundle({
      wealthrioSpec: spec as Record<string, any>,
      filenameBase,
      saveDir: tmp,
      outDir: path.join(tmp, 'out'),
      python: py.executable,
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
