/**
 * Build a small, self-contained Python runtime for the deck engine.
 *
 * The desktop app's "Generate Investment Research Deck" uses the
 * `hire-your-mck` CLI (python module). End users cannot be expected to have
 * Python + that package installed, so we stage a portable runtime from the
 * build python (the one that has `hire-your-mck` installed) into
 * `build/python-deck`. electron-builder copies that folder to
 * `resources/python-deck` as extraResources, and electron/main.js points
 * WEALTHRIO_DECK_PYTHON at it.
 *
 * Usage:
 *   node scripts/prepare-deck-python.mjs [--python <path>]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const outDir = path.join(projectRoot, 'build', 'python-deck');

function parseArgs() {
  const args = process.argv.slice(2);
  let python = process.env.WEALTHRIO_BUILD_PYTHON || process.env.PYTHON_BIN || '';
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--python' && args[i + 1]) {
      python = args[i + 1];
      i += 1;
    }
  }
  return { python: python || (process.platform === 'win32' ? 'python' : 'python3') };
}

function run(cmd, args, options = {}) {
  const res = spawnSync(cmd, args, {
    encoding: 'utf8',
    timeout: options.timeout ?? 120_000,
    cwd: options.cwd ?? projectRoot,
    env: options.env ?? process.env,
  });
  return res;
}

function probeSourcePython(python) {
  const code = [
    'import json, sys, sysconfig',
    'paths = sysconfig.get_paths()',
    'info = {"prefix": sys.base_prefix, "version": list(sys.version_info[:3]), "purelib": paths.get("purelib"), "platlib": paths.get("platlib"), "executable": sys.executable}',
    'have = True',
    'try:',
    '    import hire_your_mck.cli, pptx, openpyxl, jsonschema',
    'except Exception as exc:',
    '    have = False',
    '    info["error"] = repr(exc)',
    'info["have_deck"] = have',
    'print(json.dumps(info))',
  ].join('\n');
  const res = run(python, ['-c', code], { timeout: 30_000 });
  if (res.error || res.status !== 0) {
    throw new Error(
      `Tidak dapat menjalankan Python build "${python}": ${res.error?.message || res.stderr || res.stdout || 'unknown error'}`
    );
  }
  return JSON.parse(String(res.stdout).trim().split(/\r?\n/).pop());
}

function copyDirFiltered(src, dest, skipDirNames, skipFileExts = []) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (skipDirNames.has(entry.name.toLowerCase())) continue;
      copyDirFiltered(s, d, skipDirNames, skipFileExts);
    } else if (entry.isFile()) {
      const low = entry.name.toLowerCase();
      if (low.endsWith('.pyc') || low.endsWith('.pyo')) continue;
      if (skipFileExts.some((ext) => low.endsWith(ext))) continue;
      fs.copyFileSync(s, d);
    }
  }
}

function dirSizeBytes(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSizeBytes(p) : fs.statSync(p).size;
  }
  return total;
}

function verifyRuntime(pythonExe) {
  const code = [
    'import sys',
    'import importlib.metadata as md',
    'bad = [p for p in sys.path if p and "pythoncore" in p.lower()]',
    'import hire_your_mck.cli, pptx, openpyxl, jsonschema, PIL, lxml',
    'assert md.version("hire-your-mck")',
    'print("PREFIX=" + sys.prefix)',
    'print("BAD=" + ";".join(bad))',
    'print("DECK_OK")',
  ].join('\n');
  const env = { ...process.env };
  delete env.PYTHONPATH;
  delete env.PYTHONHOME;
  env.PYTHONNOUSERSITE = '1';
  const res = run(pythonExe, ['-c', code], { cwd: path.dirname(pythonExe), env, timeout: 60_000 });
  const out = `${res.stdout || ''}${res.stderr || ''}`;
  if (res.status !== 0 || !out.includes('DECK_OK') || !out.includes(path.resolve(path.dirname(pythonExe)))) {
    throw new Error(`Runtime deck tidak valid:\n${out.slice(-2000)}`);
  }
}

function main() {
  if (process.platform !== 'win32') {
    throw new Error('Runtime Python deck bawaan saat ini hanya disiapkan untuk Windows (win32).');
  }
  const { python } = parseArgs();
  const info = probeSourcePython(python);
  if (!info.have_deck) {
    throw new Error(
      `Python build "${python}" belum memiliki hire-your-mck (${info.error || 'import gagal'}). Jalankan: "${python}" -m pip install hire-your-mck`
    );
  }
  const prefix = path.resolve(info.prefix);
  const versionTag = `${info.version[0]}${info.version[1]}`;

  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const topFiles = [
    'python.exe',
    'pythonw.exe',
    'python3.dll',
    `python${versionTag}.dll`,
    'vcruntime140.dll',
    'vcruntime140_1.dll',
    'LICENSE.txt',
  ];
  for (const name of topFiles) {
    const src = path.join(prefix, name);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(outDir, name));
  }

  const dllsSrc = path.join(prefix, 'DLLs');
  if (fs.existsSync(dllsSrc)) {
    copyDirFiltered(
      dllsSrc,
      path.join(outDir, 'DLLs'),
      new Set(['__pycache__']),
      ['_tkinter.pyd', 'tcl90.dll', 'tcl9tk90.dll', 'tk90.dll', 'tcl8', 'tk8']
    );
  }

  // Full stdlib minus UI/dev/test extras; site-packages handled separately.
  const libSkip = new Set([
    'site-packages',
    '__pycache__',
    'test',
    'tests',
    'idlelib',
    'tkinter',
    'turtledemo',
    'ensurepip',
    'lib2to3',
    'pydoc_data',
    'venv',
  ]);
  copyDirFiltered(path.join(prefix, 'Lib'), path.join(outDir, 'Lib'), libSkip);

  // Copy the deck dependency closure from site-packages (pure python + wheels matching this runtime).
  const siteSrc = path.resolve(info.platlib || info.purelib);
  const siteDest = path.join(outDir, 'Lib', 'site-packages');
  fs.mkdirSync(siteDest, { recursive: true });
  const packages = [
    'hire_your_mck',
    'lxml',
    'PIL',
    'pptx',
    'openpyxl',
    'et_xmlfile',
    'xlsxwriter',
    'jsonschema',
    'jsonschema_specifications',
    'referencing',
    'rpds',
    'attr',
    'attrs',
    'typing_extensions.py',
  ];
  for (const pkg of packages) {
    const src = path.join(siteSrc, pkg);
    if (!fs.existsSync(src)) throw new Error(`Paket dependency deck tidak ditemukan: ${src}`);
    const stat = fs.statSync(src);
    const dest = path.join(siteDest, pkg);
    if (stat.isDirectory()) {
      copyDirFiltered(src, dest, new Set(['__pycache__']), ['.pxi', '.h', '.c']);
    } else {
      fs.copyFileSync(src, dest);
    }
  }
  // Distribution metadata (dist-info) uses wheel-normalised names that do not
  // always match the import package name (e.g. PIL -> pillow, pptx -> python-pptx).
  const distNames = new Set(
    [
      'hire-your-mck',
      'lxml',
      'pillow',
      'python-pptx',
      'openpyxl',
      'et-xmlfile',
      'xlsxwriter',
      'jsonschema',
      'jsonschema-specifications',
      'referencing',
      'rpds-py',
      'attrs',
      'typing-extensions',
    ].map((name) => name.toLowerCase())
  );
  for (const entry of fs.readdirSync(siteSrc, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.endsWith('.dist-info')) continue;
    const distName = entry.name.split('-')[0].toLowerCase().replace(/[_.]+/g, '-');
    if (distNames.has(distName)) {
      copyDirFiltered(path.join(siteSrc, entry.name), path.join(siteDest, entry.name), new Set(['__pycache__']));
    }
  }

  const pythonExe = path.join(outDir, 'python.exe');
  if (!fs.existsSync(pythonExe)) throw new Error(`python.exe tidak ditemukan di ${outDir}`);
  verifyRuntime(pythonExe);
  const mb = (dirSizeBytes(outDir) / (1024 * 1024)).toFixed(1);
  console.log(`[prepare-deck-python] Bundled Python ${info.version.join('.')} runtime siap: ${outDir} (${mb} MB)`);
}

try {
  main();
} catch (err) {
  console.error(`[prepare-deck-python] GAGAL: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
