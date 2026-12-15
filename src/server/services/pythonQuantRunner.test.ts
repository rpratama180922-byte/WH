import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  execPythonJsonScript,
  getConfiguredPythonBin,
  shutdownPythonQuantWorkers,
} from './pythonQuantRunner.ts';

const originalPythonBin = process.env.PYTHON_BIN;

afterEach(() => {
  shutdownPythonQuantWorkers();
  if (originalPythonBin === undefined) delete process.env.PYTHON_BIN;
  else process.env.PYTHON_BIN = originalPythonBin;
});

test('configured Python executable is preserved exactly', () => {
  process.env.PYTHON_BIN = 'C:\\Tools\\Python312\\python.exe';
  assert.equal(getConfiguredPythonBin(), 'C:\\Tools\\Python312\\python.exe');
});

test('explicit Python executable does not silently fall back', async () => {
  await assert.rejects(
    execPythonJsonScript({
      scriptRelativePath: 'python/quant_cli.py',
      stdinPayload: { action: 'indicators_catalog', payload: {} },
      pythonBin: '__wealthrio_missing_python__',
      timeoutMs: 2000,
      label: 'strict_interpreter_probe',
    }),
    /Gagal menjalankan Python runtime \(__wealthrio_missing_python__\)/
  );
});

test('warm Python bridge dispatches the Narrative Intelligence action', async () => {
  const result = await execPythonJsonScript({
    scriptRelativePath: 'python/quant_cli.py',
    stdinPayload: {
      action: 'narrative_intelligence',
      payload: {
        issuer: { symbol: 'BBCA', name: 'Bank Central Asia' },
        mode: 'SINGLE_MODULE_ANALYSIS',
        selectedModules: ['FINANCIAL_STATEMENTS'],
        findings: [],
      },
    },
    timeoutMs: 15_000,
    label: 'narrative_intelligence_test',
  });

  assert.equal(result.schemaVersion, 'narrative-intelligence.v1');
  assert.equal(result.status, 'PARTIAL');
});
