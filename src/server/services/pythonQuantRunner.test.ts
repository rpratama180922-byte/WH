import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  checkPythonQuantHealth,
  execPythonJsonScript,
  getConfiguredPythonBin,
  shutdownPythonQuantWorkers,
  warmPythonQuantWorker,
} from './pythonQuantRunner.ts';

const originalPythonBin = process.env.PYTHON_BIN;
const originalWorkerSetting = process.env.WEALTHRIO_PYTHON_WORKER;

afterEach(() => {
  shutdownPythonQuantWorkers();
  if (originalPythonBin === undefined) delete process.env.PYTHON_BIN;
  else process.env.PYTHON_BIN = originalPythonBin;
  if (originalWorkerSetting === undefined) delete process.env.WEALTHRIO_PYTHON_WORKER;
  else process.env.WEALTHRIO_PYTHON_WORKER = originalWorkerSetting;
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

test('cold Python import and warm worker probes are measured separately', async () => {
  process.env.WEALTHRIO_PYTHON_WORKER = '0';
  const cold = await checkPythonQuantHealth(true);
  assert.equal(cold.probeMode, 'SUBPROCESS');
  assert.equal(cold.startupLatencyMs, cold.latencyMs);

  if (originalWorkerSetting === undefined) delete process.env.WEALTHRIO_PYTHON_WORKER;
  else process.env.WEALTHRIO_PYTHON_WORKER = originalWorkerSetting;
  await warmPythonQuantWorker();
  const warm = await checkPythonQuantHealth(true);

  assert.equal(warm.probeMode, 'WARM_WORKER');
  assert.equal(warm.probeDeferred, false);
  assert.ok(warm.latencyMs < 500, `warm Python probe took ${warm.latencyMs} ms`);
  assert.equal(warm.startupLatencyMs, cold.startupLatencyMs);
});
