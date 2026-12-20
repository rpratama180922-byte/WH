import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, test } from 'node:test';
import { resolveDeckPython } from './deck.ts';

const TRACKED_ENV = [
  'WEALTHRIO_DECK_PYTHON',
  'WEALTHRIO_RESOURCES_DIR',
  'WEALTHRIO_PYTHON_DIR',
  'WEALTHRIO_DATA_DIR',
  'PYTHON_BIN',
  'PATH',
] as const;

const originalEnv: Record<string, string | undefined> = {};
for (const key of TRACKED_ENV) originalEnv[key] = process.env[key];
const originalCwd = process.cwd();
const tempDirs: string[] = [];

function restoreEnv(): void {
  for (const key of TRACKED_ENV) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

function makeEmptyDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-deck-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  restoreEnv();
  process.chdir(originalCwd);
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }
});

test('resolveDeckPython prefers the prepared bundled runtime over system Python', async (t) => {
  if (process.platform !== 'win32') {
    t.skip('bundled deck runtime is currently prepared for Windows only');
    return;
  }
  const bundled = path.resolve(originalCwd, 'build', 'python-deck', 'python.exe');
  if (!fs.existsSync(bundled)) {
    t.skip('build/python-deck not prepared; run npm run prepare:deck-python');
    return;
  }

  restoreEnv();
  for (const key of TRACKED_ENV) delete process.env[key];
  process.env.WEALTHRIO_DECK_PYTHON = bundled;
  process.env.PYTHON_BIN = '__wealthrio_missing_system_python__';

  const py = await resolveDeckPython(true);
  assert.equal(py.executable, bundled);
  assert.equal(py.source, 'bundled');
  assert.equal(py.env.PYTHONNOUSERSITE, '1');
  assert.equal(py.env.PYTHONPATH, undefined);
});

test('resolveDeckPython returns an actionable error when no runtime is available', async () => {
  const isolatedCwd = makeEmptyDir();
  process.chdir(isolatedCwd);
  restoreEnv();
  for (const key of TRACKED_ENV) delete process.env[key];
  process.env.PYTHON_BIN = '__wealthrio_missing_system_python__';
  process.env.PATH = isolatedCwd;

  const py = await resolveDeckPython(true);
  assert.equal(py.executable, null);
  assert.match(py.error ?? '', /Runtime Python untuk deck engine tidak tersedia/);
  assert.match(py.error ?? '', /python-deck/);
});
