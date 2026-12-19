import { Router } from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export const deckRouter = Router();

deckRouter.post('/render', async (req, res) => {
  const spec = req.body?.spec;
  const filenameBase = String(req.body?.filenameBase || 'wealthrio-deck').replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!spec || typeof spec !== 'object') {
    res.status(400).json({ error: 'spec object is required' });
    return;
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-deck-'));
  try {
    const specPath = path.join(tmp, `${filenameBase}.json`);
    const outDir = path.join(tmp, 'out');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), 'utf-8');

    const check = spawnSync('python', ['-m', 'hire_your_mck', 'check', specPath], { encoding: 'utf-8' });
    const render = spawnSync('python', ['-m', 'hire_your_mck', 'render', specPath, '--out', outDir, '--theme', String(spec?.presentation?.theme || 'navy')], { encoding: 'utf-8' });
    const pptx = fs.existsSync(outDir) ? fs.readdirSync(outDir).find((f) => f.endsWith('.pptx')) : undefined;
    if (!pptx) {
      res.status(500).json({ error: 'Render failed', check: (check.stdout + check.stderr).slice(-4000), render: (render.stdout + render.stderr).slice(-4000) });
      return;
    }
    const filePath = path.join(outDir, pptx);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.pptx"`);
    res.send(fs.readFileSync(filePath));
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? 'Deck render failed' });
  } finally {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ignore */ }
  }
});
