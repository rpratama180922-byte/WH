import fs from 'node:fs';
import path from 'node:path';
import type { AlgoCrossSectionalAlphaEvidence, AlgoDataStatus } from '../../lib/algoTradingTypes.ts';

export interface QlibSourceCoverage {
  sourceProviders: string[];
  firstDate: string | null;
  lastDate: string | null;
  bars: number;
  baselineBars: number;
}

export interface QlibSourceProvenance {
  schemaVersion: 'qlib-source-provenance.v1';
  dumpedAt: string;
  selectedSymbols: string[];
  coverageBySymbol: Record<string, QlibSourceCoverage>;
}

export interface QlibSourceRow {
  symbol: string;
  date: string;
  sourceProvider: string;
}

interface QlibTopPick {
  rank?: unknown;
  symbol?: unknown;
  predScore?: unknown;
  signal?: unknown;
}

function normalizeSymbol(value: unknown): string {
  return String(value ?? '').trim().toUpperCase().replace(/\.JK$/i, '');
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readJsonFile(filePath: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function getQlibRootDir(): string {
  if (process.env.WEALTHRIO_QLIB_DIR?.trim()) {
    return path.resolve(process.env.WEALTHRIO_QLIB_DIR.trim());
  }
  return path.resolve(process.cwd(), 'data', 'qlib_bei');
}

export function writeQlibSourceProvenance(
  qlibBinDir: string,
  provenance: QlibSourceProvenance
): void {
  const resolvedDir = path.resolve(qlibBinDir);
  const target = path.join(resolvedDir, 'wealthrio_source_provenance.json');
  const temp = `${target}.tmp`;
  fs.mkdirSync(resolvedDir, { recursive: true });
  fs.writeFileSync(temp, JSON.stringify(provenance, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temp, target);
}

export function createQlibSourceProvenance(
  selectedSymbols: string[],
  rows: QlibSourceRow[],
  dumpedAt = new Date().toISOString()
): QlibSourceProvenance {
  const coverageBySymbol: Record<string, QlibSourceCoverage> = {};
  for (const rawSymbol of selectedSymbols) {
    const symbol = normalizeSymbol(rawSymbol);
    const symbolRows = rows.filter((row) => normalizeSymbol(row.symbol) === symbol);
    const dates = symbolRows.map((row) => row.date).filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date));
    const sortedDates = [...dates].sort();
    const sourceProviders = [...new Set(symbolRows.map((row) => row.sourceProvider).filter(Boolean))].sort();
    coverageBySymbol[symbol] = {
      sourceProviders,
      firstDate: sortedDates[0] ?? null,
      lastDate: sortedDates.at(-1) ?? null,
      bars: symbolRows.length,
      baselineBars: symbolRows.filter((row) => row.sourceProvider === 'IDX_REFERENCE_BASELINE').length,
    };
  }
  return {
    schemaVersion: 'qlib-source-provenance.v1',
    dumpedAt,
    selectedSymbols: [...new Set(selectedSymbols.map(normalizeSymbol))],
    coverageBySymbol,
  };
}

export function parseQlibSourceProvenance(value: unknown): QlibSourceProvenance | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const parsed = value as Record<string, unknown>;
  if (
    parsed.schemaVersion !== 'qlib-source-provenance.v1' ||
    typeof parsed.dumpedAt !== 'string' ||
    !Array.isArray(parsed.selectedSymbols) ||
    parsed.selectedSymbols.some((symbol) => typeof symbol !== 'string') ||
    parsed.coverageBySymbol === null ||
    typeof parsed.coverageBySymbol !== 'object' ||
    Array.isArray(parsed.coverageBySymbol)
  ) {
    return null;
  }

  const coverageBySymbol: Record<string, QlibSourceCoverage> = {};
  for (const [rawSymbol, rawCoverage] of Object.entries(parsed.coverageBySymbol)) {
    if (rawCoverage === null || typeof rawCoverage !== 'object' || Array.isArray(rawCoverage)) continue;
    const coverage = rawCoverage as Record<string, unknown>;
    if (
      !Array.isArray(coverage.sourceProviders) ||
      coverage.sourceProviders.some((source) => typeof source !== 'string') ||
      typeof coverage.bars !== 'number' ||
      !Number.isInteger(coverage.bars) ||
      typeof coverage.baselineBars !== 'number' ||
      !Number.isInteger(coverage.baselineBars)
    ) {
      continue;
    }
    coverageBySymbol[normalizeSymbol(rawSymbol)] = {
      sourceProviders: coverage.sourceProviders as string[],
      firstDate: typeof coverage.firstDate === 'string' ? coverage.firstDate : null,
      lastDate: typeof coverage.lastDate === 'string' ? coverage.lastDate : null,
      bars: coverage.bars,
      baselineBars: coverage.baselineBars,
    };
  }
  return {
    schemaVersion: 'qlib-source-provenance.v1',
    dumpedAt: parsed.dumpedAt,
    selectedSymbols: [...new Set((parsed.selectedSymbols as string[]).map(normalizeSymbol))],
    coverageBySymbol,
  };
}

export function readQlibSourceProvenance(qlibBinDir: string): QlibSourceProvenance | null {
  const file = path.join(path.resolve(qlibBinDir), 'wealthrio_source_provenance.json');
  const parsed = readJsonFile(file);
  return parseQlibSourceProvenance(parsed);
}

function emptyAlpha(reason: string): AlgoCrossSectionalAlphaEvidence {
  return {
    status: 'UNAVAILABLE',
    runId: null,
    createdAt: null,
    latestSignalDate: null,
    featureSet: null,
    universeCount: null,
    topk: null,
    rank: null,
    predScore: null,
    signal: null,
    testIc: null,
    testRankIc: null,
    sourceRef: null,
    unavailableReason: reason,
  };
}

export function loadLatestQlibAlphaEvidence(
  symbol: string,
  currentPriceDate: string | null,
  qlibRootDir = getQlibRootDir(),
  currentDataStatus: AlgoDataStatus = 'DELAYED'
): AlgoCrossSectionalAlphaEvidence {
  if (currentDataStatus === 'HISTORICAL' || currentDataStatus === 'INCOMPLETE') {
    return {
      ...emptyAlpha(
        `Data lokal berstatus ${currentDataStatus}; alpha lintas saham tidak menggunakan input basi atau tidak lengkap.`
      ),
      status: 'BLOCKED',
    };
  }
  const cleanSymbol = normalizeSymbol(symbol);
  const runsDir = path.join(path.resolve(qlibRootDir), 'runs');
  if (!fs.existsSync(runsDir)) return emptyAlpha('Belum ada hasil Qlib tersimpan di perangkat ini.');

  const files = fs
    .readdirSync(runsDir)
    .filter((name) => /^[A-Za-z0-9_-]{4,120}\.json$/.test(name))
    .map((name) => {
      const fullPath = path.join(runsDir, name);
      try {
        return { name, fullPath, mtime: fs.statSync(fullPath).mtimeMs };
      } catch {
        return null;
      }
    })
    .filter((file): file is { name: string; fullPath: string; mtime: number } => file !== null)
    .sort((left, right) => right.mtime - left.mtime);

  let relevantRunWithoutProvenance = false;
  for (const file of files) {
    const run = readJsonFile(file.fullPath);
    if (!run || run.ok !== true) continue;
    const config =
      run.config !== null && typeof run.config === 'object' && !Array.isArray(run.config)
        ? (run.config as Record<string, unknown>)
        : {};
    const selectedSymbols = Array.isArray(config.selectedSymbols)
      ? config.selectedSymbols.map(normalizeSymbol)
      : [];
    if (!selectedSymbols.includes(cleanSymbol)) continue;

    const runId = typeof run.runId === 'string' ? run.runId : file.name.slice(0, -5);
    const provenance = parseQlibSourceProvenance(run.sourceProvenance);
    if (!provenance) {
      relevantRunWithoutProvenance = true;
      continue;
    }

    const hasCompleteCoverage = selectedSymbols.every((selected) => {
      const coverage = provenance.coverageBySymbol[selected];
      return (
        provenance.selectedSymbols.includes(selected) &&
        coverage !== undefined &&
        coverage.bars > 0 &&
        coverage.baselineBars === 0 &&
        coverage.sourceProviders.length > 0 &&
        coverage.sourceProviders.every(
          (source) =>
            source !== 'IDX_REFERENCE_BASELINE' &&
            source !== 'UNKNOWN_SOURCE' &&
            !source.startsWith('TEST_')
        )
      );
    });
    if (!hasCompleteCoverage) {
      return {
        ...emptyAlpha('Run Qlib memakai cakupan sumber yang tidak lengkap atau memuat data baseline; alpha tidak digunakan.'),
        status: 'BLOCKED',
        runId,
        createdAt: typeof run.createdAt === 'string' ? run.createdAt : null,
        latestSignalDate:
          typeof (run.dataSummary as Record<string, unknown> | undefined)?.latestSignalDate === 'string'
            ? String((run.dataSummary as Record<string, unknown>).latestSignalDate)
            : null,
        sourceRef: `QlibRun:${runId}`,
      };
    }

    const dataSummary =
      run.dataSummary !== null && typeof run.dataSummary === 'object' && !Array.isArray(run.dataSummary)
        ? (run.dataSummary as Record<string, unknown>)
        : {};
    const predictionQuality =
      run.predictionQuality !== null &&
      typeof run.predictionQuality === 'object' &&
      !Array.isArray(run.predictionQuality)
        ? (run.predictionQuality as Record<string, unknown>)
        : {};
    const latestSignalDate =
      typeof dataSummary.latestSignalDate === 'string' ? dataSummary.latestSignalDate : null;
    if (!currentPriceDate || !latestSignalDate || latestSignalDate !== currentPriceDate) {
      return {
        ...emptyAlpha(
          !currentPriceDate || !latestSignalDate
            ? 'Tanggal data Qlib atau harga lokal tidak tersedia untuk memeriksa freshness.'
            : `Run Qlib tertinggal dari data lokal (${latestSignalDate} vs ${currentPriceDate}).`
        ),
        status: 'BLOCKED',
        runId,
        createdAt: typeof run.createdAt === 'string' ? run.createdAt : null,
        latestSignalDate,
        featureSet: typeof config.featureSet === 'string' ? config.featureSet : null,
        universeCount: finiteNumber(dataSummary.universeInstruments),
        topk: finiteNumber(config.topk),
        testIc: finiteNumber(predictionQuality.testIc),
        testRankIc: finiteNumber(predictionQuality.testRankIc),
        sourceRef: `QlibRun:${runId}`,
      };
    }
    if (provenance.coverageBySymbol[cleanSymbol]?.lastDate !== latestSignalDate) {
      return {
        ...emptyAlpha('Tanggal harga Qlib untuk emiten ini tidak cocok dengan tanggal sinyal run.'),
        status: 'BLOCKED',
        runId,
        createdAt: typeof run.createdAt === 'string' ? run.createdAt : null,
        latestSignalDate,
        featureSet: typeof config.featureSet === 'string' ? config.featureSet : null,
        universeCount: finiteNumber(dataSummary.universeInstruments),
        topk: finiteNumber(config.topk),
        testIc: finiteNumber(predictionQuality.testIc),
        testRankIc: finiteNumber(predictionQuality.testRankIc),
        sourceRef: `QlibRun:${runId}`,
      };
    }

    const topPicks = Array.isArray(run.topPicks) ? (run.topPicks as QlibTopPick[]) : [];
    const pick = topPicks.find((candidate) => normalizeSymbol(candidate.symbol) === cleanSymbol);
    const rank = finiteNumber(pick?.rank);
    const predScore = finiteNumber(pick?.predScore);
    const signal = typeof pick?.signal === 'string' ? pick.signal : pick ? null : 'NOT_IN_TOP_K';

    return {
      status: 'COMPLETED',
      runId,
      createdAt: typeof run.createdAt === 'string' ? run.createdAt : null,
      latestSignalDate,
      featureSet: typeof config.featureSet === 'string' ? config.featureSet : null,
      universeCount: finiteNumber(dataSummary.universeInstruments),
      topk: finiteNumber(config.topk),
      rank,
      predScore,
      signal,
      testIc: finiteNumber(predictionQuality.testIc),
      testRankIc: finiteNumber(predictionQuality.testRankIc),
      sourceRef: `QlibRun:${runId}`,
      unavailableReason: null,
    };
  }

  return emptyAlpha(
    relevantRunWithoutProvenance
      ? 'Run Qlib terbaru untuk emiten ini belum menyimpan provenance sumber data.'
      : 'Tidak ada run Qlib tersimpan yang mencakup emiten ini.'
  );
}
