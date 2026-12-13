import React, { useMemo, useState } from 'react';
import {
  Play,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  FlaskConical,
  X,
} from 'lucide-react';
import {
  EChartBox,
  FinancialTable,
  MetricStrip,
  Panel,
  SectionHeader,
  SegmentedControl,
  StatusTextBadge,
  type FinancialColumn,
} from '../../components/ui/TerminalPrimitives.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import type {
  AlgoBacktestResult,
  AlgoBacktestTrade,
  AlgoStrategyDefinition,
  AlgoStrategyFamily,
} from '../../lib/algoTradingTypes.ts';
import { verdictTone, type AlgoOverviewResponse } from './algoUiTypes.ts';

export function StrategyBacktestView({
  overview,
  ticker,
  strategyId,
  backtestResult,
  running,
  error,
  onChangeTicker,
  onChangeStrategy,
  onRunBacktest,
  onRegisterStrategy,
}: {
  overview: AlgoOverviewResponse;
  ticker: string;
  strategyId: string;
  backtestResult: AlgoBacktestResult | null;
  running: boolean;
  error: string | null;
  onChangeTicker: (t: string) => void;
  onChangeStrategy: (id: string) => void;
  onRunBacktest: (params: {
    ticker: string;
    strategyId: string;
    simulationMode: 'EVENT_DRIVEN' | 'VECTORIZED';
    inSampleRatio: number;
    embargoDays: number;
  }) => void;
  onRegisterStrategy: (payload: {
    name: string;
    family: AlgoStrategyFamily;
    version: string;
    hypothesis: string;
    timeframe: '1D' | '1H' | '4H' | '15m';
    horizon: 'intraday' | 'swing' | 'position';
    entryRules: string[];
    exitRules: string[];
    invalidationCriteria: string[];
  }) => Promise<void>;
}) {
  const [tickerInput, setTickerInput] = useState(ticker);
  const [simMode, setSimMode] = useState<'EVENT_DRIVEN' | 'VECTORIZED'>('EVENT_DRIVEN');
  const [inSampleRatio, setInSampleRatio] = useState(0.7);
  const [embargoDays, setEmbargoDays] = useState(5);
  const [showRegister, setShowRegister] = useState(false);
  const [newName, setNewName] = useState('');
  const [newVersion, setNewVersion] = useState('1.0.0');
  const [newFamily, setNewFamily] = useState<AlgoStrategyFamily>('TREND_FOLLOWING');
  const [newHypothesis, setNewHypothesis] = useState('');
  const [newEntry, setNewEntry] = useState('');
  const [newExit, setNewExit] = useState('');
  const [newInvalidation, setNewInvalidation] = useState('');
  const [registering, setRegistering] = useState(false);

  React.useEffect(() => {
    setTickerInput(ticker);
  }, [ticker]);

  const activeStrategy = useMemo(
    () => overview.strategies.find((s) => s.strategyId === strategyId) ?? overview.strategies[0],
    [overview.strategies, strategyId]
  );

  const equityChartOption = useMemo(() => {
    if (!backtestResult || backtestResult.equityCurve.length === 0) return {};
    const dates = backtestResult.equityCurve.map((p) => p.date);
    const stratEq = backtestResult.equityCurve.map((p) => p.equity);
    const benchEq = backtestResult.equityCurve.map((p) => p.benchmarkEquity);
    const dd = backtestResult.equityCurve.map((p) => p.drawdownPct);
    const oosIdx = backtestResult.equityCurve.findIndex((p) => p.segment === 'OUT_OF_SAMPLE');

    return {
      tooltip: { trigger: 'axis' },
      legend: { top: 4, left: 8, textStyle: { fontSize: 11 } },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [
        { left: 68, right: 24, top: 38, height: '54%' },
        { left: 68, right: 24, top: '70%', height: '22%' },
      ],
      xAxis: [
        { type: 'category', data: dates, boundaryGap: false, axisLabel: { show: false } },
        { type: 'category', gridIndex: 1, data: dates, boundaryGap: false },
      ],
      yAxis: [
        {
          type: 'value',
          scale: true,
          axisLabel: {
            formatter: (v: number) => `${(v / 1e6).toFixed(0)}Jt`,
          },
          splitLine: { lineStyle: { opacity: 0.14 } },
        },
        {
          type: 'value',
          gridIndex: 1,
          max: 0,
          axisLabel: { formatter: '{value}%' },
          splitLine: { lineStyle: { opacity: 0.14 } },
        },
      ],
      series: [
        {
          name: 'Ekuitas Strategi (SIMULASI)',
          type: 'line',
          data: stratEq,
          showSymbol: false,
          lineStyle: { width: 2, color: '#5266EB' },
          markArea:
            oosIdx >= 0
              ? {
                  silent: true,
                  itemStyle: { color: 'rgba(21, 115, 71, 0.08)' },
                  data: [[{ name: 'Out-of-Sample', xAxis: dates[oosIdx] }, { xAxis: dates[dates.length - 1] }]],
                }
              : undefined,
        },
        {
          name: 'Benchmark IHSG (^JKSE)',
          type: 'line',
          data: benchEq,
          showSymbol: false,
          lineStyle: { width: 1.5, type: 'dashed', color: '#D97706' },
        },
        {
          name: 'Drawdown (%)',
          type: 'line',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: dd,
          showSymbol: false,
          lineStyle: { width: 1.2, color: '#DC2626' },
          areaStyle: { color: 'rgba(220, 38, 38, 0.16)' },
        },
      ],
    };
  }, [backtestResult]);

  const tradeColumns: FinancialColumn<AlgoBacktestTrade>[] = [
    {
      key: 'tradeId',
      label: '#',
      sortValue: (r) => r.tradeId,
      exportValue: (r) => r.tradeId,
      render: (r) => <span className="font-mono tabular-nums text-[var(--wt-muted)]">#{r.tradeId}</span>,
    },
    {
      key: 'segment',
      label: 'Segmen',
      sortValue: (r) => r.segment,
      exportValue: (r) => r.segment,
      render: (r) => (
        <StatusTextBadge
          label={r.segment === 'OUT_OF_SAMPLE' ? 'OOS' : 'IS'}
          tone={r.segment === 'OUT_OF_SAMPLE' ? 'positive' : 'info'}
        />
      ),
    },
    {
      key: 'dates',
      label: 'Entry → Exit',
      sortValue: (r) => r.entryDate,
      exportValue: (r) => `${r.entryDate} -> ${r.exitDate}`,
      render: (r) => (
        <span className="font-mono tabular-nums text-[11px]">
          {r.entryDate} → {r.exitDate} ({r.holdingDays}h)
        </span>
      ),
    },
    {
      key: 'prices',
      label: 'Harga Fill',
      align: 'right',
      sortValue: (r) => r.entryPrice,
      exportValue: (r) => `${r.entryPrice} -> ${r.exitPrice}`,
      render: (r) => (
        <span className="font-mono tabular-nums text-[11px]">
          {formatIDR(r.entryPrice)} → {formatIDR(r.exitPrice)}
        </span>
      ),
    },
    {
      key: 'lots',
      label: 'Lot',
      align: 'right',
      sortValue: (r) => r.lots,
      exportValue: (r) => r.lots,
      render: (r) => <span className="font-mono tabular-nums">{r.lots} lot</span>,
    },
    {
      key: 'costs',
      label: 'Fee & Slippage',
      align: 'right',
      sortValue: (r) => r.feesIdr + r.slippageIdr,
      exportValue: (r) => r.feesIdr + r.slippageIdr,
      render: (r) => (
        <span className="font-mono tabular-nums text-[var(--wt-muted)]">
          {formatCompactIDR(r.feesIdr + r.slippageIdr)}
        </span>
      ),
    },
    {
      key: 'netPnlIdr',
      label: 'Net P&L',
      align: 'right',
      sortValue: (r) => r.netPnlIdr,
      exportValue: (r) => r.netPnlIdr,
      render: (r) => (
        <div className={`font-mono tabular-nums font-semibold ${r.netPnlIdr >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>
          <div>{formatIDR(r.netPnlIdr, true)}</div>
          <div className="text-[10px]">{formatPct(r.returnPct)}</div>
        </div>
      ),
    },
    {
      key: 'exitReason',
      label: 'Alasan Exit',
      exportValue: (r) => r.exitReason,
      render: (r) => <span className="text-[11px] text-[var(--wt-muted)]">{r.exitReason}</span>,
    },
  ];

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newHypothesis.trim()) return;
    setRegistering(true);
    try {
      await onRegisterStrategy({
        name: newName,
        family: newFamily,
        version: newVersion || '1.0.0',
        hypothesis: newHypothesis,
        timeframe: '1D',
        horizon: 'swing',
        entryRules: newEntry.split('\n').map((s) => s.trim()).filter(Boolean),
        exitRules: newExit.split('\n').map((s) => s.trim()).filter(Boolean),
        invalidationCriteria: newInvalidation.split('\n').map((s) => s.trim()).filter(Boolean),
      });
      setShowRegister(false);
      setNewName('');
      setNewHypothesis('');
      setNewEntry('');
      setNewExit('');
      setNewInvalidation('');
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Section 5: Strategy Library & Registry */}
      <Panel>
        <SectionHeader
          title="Strategy Registry Berversi (Strategi Algoritmik Saham §5)"
          subtitle="Strategi adalah hipotesis yang wajib diuji Out-of-Sample & Walk-Forward sebelum Paper Trading — bukan resep profit."
          meta={[`${overview.strategies.length} strategi terdaftar`, `${overview.experimentsCount} eksperimen tercatat`]}
          actions={
            <button
              type="button"
              onClick={() => setShowRegister((v) => !v)}
              className="wt-btn-secondary whitespace-nowrap shrink-0"
            >
              {showRegister ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showRegister ? 'Tutup Form' : 'Daftar Versi Strategi Baru'}</span>
            </button>
          }
        />

        {showRegister && (
          <form
            onSubmit={(e) => void handleRegisterSubmit(e)}
            className="p-4 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 space-y-3 text-xs"
          >
            <div className="font-heading font-semibold text-[var(--wt-text)]">
              Registrasi Hipotesis & Strategi Baru (Status Awal: UNVALIDATED)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Nama Strategi</span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Misal: Swing Breakout LQ45 + ATR"
                  className="wt-input w-full"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Keluarga Strategi</span>
                <select
                  value={newFamily}
                  onChange={(e) => setNewFamily(e.target.value as AlgoStrategyFamily)}
                  className="wt-select w-full"
                >
                  <option value="TREND_FOLLOWING">Trend Following</option>
                  <option value="MOMENTUM">Momentum</option>
                  <option value="MEAN_REVERSION">Mean Reversion</option>
                  <option value="BREAKOUT">Breakout</option>
                  <option value="RELATIVE_STRENGTH_ROTATION">Relative Strength & Sector Rotation</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Versi</span>
                <input
                  required
                  value={newVersion}
                  onChange={(e) => setNewVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="wt-input w-full font-mono"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] text-[var(--wt-muted)]">Hipotesis Riset (Wajib ditulis sebelum backtest)</span>
              <textarea
                required
                rows={2}
                value={newHypothesis}
                onChange={(e) => setNewHypothesis(e.target.value)}
                placeholder="Jelaskan mekanisme pasar yang diuji dan kondisi apa yang membuatnya gagal..."
                className="wt-input w-full !h-auto py-2"
              />
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Aturan Entry (1 aturan per baris)</span>
                <textarea
                  required
                  rows={2}
                  value={newEntry}
                  onChange={(e) => setNewEntry(e.target.value)}
                  placeholder="Close > MA20 dan MA20 > MA50"
                  className="wt-input w-full !h-auto py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Aturan Exit (1 aturan per baris)</span>
                <textarea
                  required
                  rows={2}
                  value={newExit}
                  onChange={(e) => setNewExit(e.target.value)}
                  placeholder="Close < MA20 atau Stop Loss 2x ATR"
                  className="wt-input w-full !h-auto py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Kriteria Invalidasi</span>
                <textarea
                  required
                  rows={2}
                  value={newInvalidation}
                  onChange={(e) => setNewInvalidation(e.target.value)}
                  placeholder="Volume menyusut tajam atau suspensi"
                  className="wt-input w-full !h-auto py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRegister(false)} className="wt-btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={registering} className="wt-btn-primary">
                {registering ? 'Menyimpan...' : 'Simpan ke Strategy Registry'}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[var(--wt-border)]">
          {overview.strategies.map((s: AlgoStrategyDefinition) => {
            const isSelected = s.strategyId === strategyId;
            return (
              <div
                key={s.strategyId}
                onClick={() => onChangeStrategy(s.strategyId)}
                className={`px-4 py-3 cursor-pointer transition-colors ${
                  isSelected ? 'bg-[var(--wt-blue-soft)]/50' : 'hover:bg-[var(--wt-elevated)]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-[var(--wt-blue)]">
                      {s.strategyId}
                    </span>
                    <span className="text-xs font-semibold text-[var(--wt-text)]">{s.name}</span>
                    <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                      v{s.version} · {s.timeframe} · {s.horizon}
                    </span>
                  </div>
                  <StatusTextBadge label={s.status} tone={verdictTone(s.status)} />
                </div>
                <p className="text-[11.5px] text-[var(--wt-muted)] mt-1 leading-relaxed">{s.hypothesis}</p>
                {isSelected && (
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--wt-border)] grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                    <div>
                      <div className="font-semibold text-[var(--wt-text)] mb-1">Entry Rules</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-[var(--wt-muted)]">
                        {s.entryRules.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--wt-text)] mb-1">Exit & Invalidation</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-[var(--wt-muted)]">
                        {s.exitRules.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--wt-text)] mb-1">Risiko & Biaya Asumsi</div>
                      <div className="font-mono text-[10.5px] text-[var(--wt-text)] mb-1">
                        Fee Beli {s.costAssumptions.buyFeePct}% · Jual+Pajak {s.costAssumptions.sellFeeTaxPct}% · Slip {s.costAssumptions.slippageBps} bps
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5 text-[var(--wt-muted)]">
                        {s.knownRisks.slice(0, 3).map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Backtesting & Validation Runner (Section 6 & 7) */}
      <Panel>
        <SectionHeader
          title="Backtesting & Out-of-Sample Validation Engine"
          subtitle="Memisahkan In-Sample dan Out-of-Sample dengan jeda Purge/Embargo, biaya broker BEI, pajak, spread, slippage, dan lot 100 lembar."
          meta={[
            activeStrategy ? `Strategi: ${activeStrategy.strategyId} v${activeStrategy.version}` : '',
            'Label Output: SIMULASI BACKTEST',
          ].filter(Boolean)}
        />
        <div className="p-4 flex flex-wrap items-end gap-3 text-xs">
          <label className="space-y-1 min-w-[120px]">
            <span className="text-[11px] text-[var(--wt-muted)]">Ticker Saham BEI</span>
            <input
              type="text"
              value={tickerInput}
              onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
              className="wt-input w-full font-mono uppercase"
            />
          </label>
          <div className="space-y-1">
            <span className="block text-[11px] text-[var(--wt-muted)]">Mode Simulasi</span>
            <SegmentedControl
              ariaLabel="Mode simulasi backtest"
              value={simMode}
              onChange={setSimMode}
              options={[
                { value: 'EVENT_DRIVEN', label: 'Event-Driven (Realistis)' },
                { value: 'VECTORIZED', label: 'Vectorized (Riset Awal)' },
              ]}
            />
          </div>
          <label className="space-y-1 w-[130px]">
            <span className="text-[11px] text-[var(--wt-muted)]">Porsi In-Sample (%)</span>
            <input
              type="number"
              min={50}
              max={80}
              value={Math.round(inSampleRatio * 100)}
              onChange={(e) => setInSampleRatio(Math.max(0.5, Math.min(0.8, Number(e.target.value) / 100)))}
              className="wt-input w-full font-mono tabular-nums"
            />
          </label>
          <label className="space-y-1 w-[130px]">
            <span className="text-[11px] text-[var(--wt-muted)]">Embargo Gap (Hari)</span>
            <input
              type="number"
              min={0}
              max={20}
              value={embargoDays}
              onChange={(e) => setEmbargoDays(Math.max(0, Math.min(20, Number(e.target.value))))}
              className="wt-input w-full font-mono tabular-nums"
            />
          </label>
          <button
            type="button"
            disabled={running}
            onClick={() => {
              const clean = tickerInput.trim().toUpperCase();
              if (!clean) return;
              onChangeTicker(clean);
              onRunBacktest({
                ticker: clean,
                strategyId,
                simulationMode: simMode,
                inSampleRatio,
                embargoDays,
              });
            }}
            className="wt-btn-primary whitespace-nowrap shrink-0"
          >
            {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{running ? 'Menjalankan Validasi...' : 'Jalankan Backtest & Validasi'}</span>
          </button>
        </div>
        {error && (
          <div className="mx-4 mb-4 p-3 rounded-lg border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/8 text-xs text-[var(--wt-negative)]">
            {error}
          </div>
        )}
      </Panel>

      {/* Backtest Results */}
      {backtestResult && (
        <>
          <Panel>
            <div className="p-4 border-b border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[var(--wt-blue)]" />
                  <h3 className="font-heading text-sm font-bold text-[var(--wt-text)]">
                    Hasil Simulasi Backtest: {backtestResult.ticker} · {backtestResult.strategyName}
                  </h3>
                  <StatusTextBadge label={backtestResult.verdict} tone={verdictTone(backtestResult.verdict)} />
                  <StatusTextBadge
                    label={`OVERFITTING: ${backtestResult.overfittingRisk.level} (PBO ${backtestResult.overfittingRisk.pboProxyScore})`}
                    tone={
                      backtestResult.overfittingRisk.level === 'LOW'
                        ? 'positive'
                        : backtestResult.overfittingRisk.level === 'MODERATE'
                          ? 'warning'
                          : 'negative'
                    }
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] font-mono text-[var(--wt-muted)]">
                  <span>{backtestResult.experimentId}</span>
                  <span>·</span>
                  <span>Hash: {backtestResult.reproducibilityHash}</span>
                  <span>·</span>
                  <span>Mode: {backtestResult.simulationMode}</span>
                  <span>·</span>
                  <span>Periode: {backtestResult.periodStart} s/d {backtestResult.periodEnd}</span>
                  <span>·</span>
                  <span>SIMULASI (Bukan Jaminan Masa Depan)</span>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <MetricStrip
                columns={6}
                items={[
                  {
                    label: 'Out-of-Sample Return',
                    value: formatPct(backtestResult.outOfSampleMetrics.netReturnPct),
                    subValue: `IS: ${formatPct(backtestResult.inSampleMetrics.netReturnPct)} · ${backtestResult.outOfSampleMetrics.totalTrades} OOS trade`,
                    tone: backtestResult.outOfSampleMetrics.netReturnPct >= 0 ? 'positive' : 'negative',
                  },
                  {
                    label: 'Net Return / CAGR',
                    value: formatPct(backtestResult.overallMetrics.netReturnPct),
                    subValue: `CAGR ${formatPct(backtestResult.overallMetrics.cagrPct)} vs IHSG ${formatPct(backtestResult.overallMetrics.benchmarkReturnPct)}`,
                    tone: backtestResult.overallMetrics.netReturnPct >= 0 ? 'positive' : 'negative',
                  },
                  {
                    label: 'Max Drawdown',
                    value: formatPct(backtestResult.overallMetrics.maxDrawdownPct),
                    subValue: `Tail CVaR95: ${formatPct(backtestResult.overallMetrics.tailLossCvar95Pct)}`,
                    tone: Math.abs(backtestResult.overallMetrics.maxDrawdownPct) > overview.mandate.maxTotalDrawdownPct ? 'negative' : 'warning',
                  },
                  {
                    label: 'Sharpe / Sortino',
                    value: `${backtestResult.overallMetrics.sharpeRatio.toFixed(2)} / ${backtestResult.overallMetrics.sortinoRatio.toFixed(2)}`,
                    subValue: `Calmar ${backtestResult.overallMetrics.calmarRatio.toFixed(2)}`,
                    tone: backtestResult.overallMetrics.sharpeRatio >= 0.8 ? 'positive' : 'neutral',
                  },
                  {
                    label: 'Profit Factor & Win Rate',
                    value: `${backtestResult.overallMetrics.profitFactor.toFixed(2)}x`,
                    subValue: `Win ${backtestResult.overallMetrics.winRatePct}% · Exp ${formatCompactIDR(backtestResult.overallMetrics.expectancyIdr)}`,
                    tone: backtestResult.overallMetrics.profitFactor >= 1.15 ? 'positive' : 'warning',
                  },
                  {
                    label: 'Total Biaya & Slippage',
                    value: formatCompactIDR(backtestResult.overallMetrics.totalFeesIdr + backtestResult.overallMetrics.totalSlippageIdr),
                    subValue: `Exposure ${backtestResult.overallMetrics.exposurePct}% · Avg ${backtestResult.overallMetrics.avgHoldingDays}h`,
                  },
                ]}
              />

              {/* Equity & Drawdown Chart */}
              <div className="pt-2">
                <EChartBox
                  option={equityChartOption}
                  height={360}
                  empty={backtestResult.equityCurve.length === 0}
                  emptyMessage="Data ekuitas backtest tidak tersedia karena sampel historis belum mencukupi."
                  exportFilename={`AlgoBacktest_${backtestResult.ticker}_${backtestResult.strategyId}`}
                  fullscreenTitle={`Kurva Ekuitas & Drawdown (SIMULASI) — ${backtestResult.ticker}`}
                />
              </div>

              {/* Verdict Reasons */}
              <div className="p-3 rounded-lg bg-[var(--wt-elevated)]/60 border border-[var(--wt-border)] text-xs space-y-1">
                <div className="font-semibold text-[var(--wt-text)]">Alasan Keputusan Governance ({backtestResult.verdict})</div>
                {backtestResult.verdictReasons.map((r, i) => (
                  <p key={i} className="text-[var(--wt-muted)] leading-relaxed">{r}</p>
                ))}
                <p className="text-[11px] text-[var(--wt-muted)] italic pt-1">
                  {backtestResult.overfittingRisk.summary}
                </p>
              </div>
            </div>
          </Panel>

          {/* Walk-Forward + Sensitivity + Stress Tests + Bias Audit */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            <Panel>
              <SectionHeader
                title="Walk-Forward Analysis & Stress Testing"
                subtitle="Evaluasi stabilitas lintas jendela waktu serta shock biaya 2.5x–3x slippage."
              />
              <div className="p-4 space-y-4 text-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="wt-table-head">
                        <th className="px-2 py-1.5 text-left">Jendela</th>
                        <th className="px-2 py-1.5 text-left">Test OOS</th>
                        <th className="px-2 py-1.5 text-right">IS Ret</th>
                        <th className="px-2 py-1.5 text-right">OOS Ret</th>
                        <th className="px-2 py-1.5 text-right">OOS MDD</th>
                        <th className="px-2 py-1.5 text-right">Trades</th>
                      </tr>
                    </thead>
                    <tbody>
                      {backtestResult.walkForward.map((w) => (
                        <tr key={w.windowIndex} className="wt-table-row">
                          <td className="px-2 py-1.5 font-mono">W{w.windowIndex}</td>
                          <td className="px-2 py-1.5 font-mono text-[10px] text-[var(--wt-muted)]">
                            {w.testStart} → {w.testEnd}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                            {formatPct(w.inSampleReturnPct)}
                          </td>
                          <td
                            className={`px-2 py-1.5 text-right font-mono tabular-nums font-semibold ${
                              w.outOfSampleReturnPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                            }`}
                          >
                            {formatPct(w.outOfSampleReturnPct)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[var(--wt-negative)]">
                            {formatPct(w.oosMaxDrawdownPct)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">{w.oosTrades}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-[var(--wt-text)]">Stress Tests (Shock Eksekusi)</div>
                  {backtestResult.stressTests.map((st) => (
                    <div
                      key={st.name}
                      className="p-2.5 rounded-lg border border-[var(--wt-border)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--wt-text)]">{st.name}</div>
                        <div className="text-[11px] text-[var(--wt-muted)]">{st.description}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className={st.netReturnPct >= 0 ? 'text-[var(--wt-positive)] font-bold' : 'text-[var(--wt-negative)] font-bold'}>
                          {formatPct(st.netReturnPct)}
                        </div>
                        <div className="text-[10px] text-[var(--wt-muted)]">MDD {formatPct(st.maxDrawdownPct)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel>
              <SectionHeader
                title="Audit Pencegahan Bias & Sensitivitas Parameter (§6.2)"
                subtitle="Memeriksa look-ahead, purge/embargo, biaya transaksi, survivorship disclosure, dan ketahanan parameter."
              />
              <div className="p-4 space-y-4 text-xs">
                <div className="divide-y divide-[var(--wt-border)] border border-[var(--wt-border)] rounded-lg overflow-hidden">
                  {backtestResult.biasAudit.map((b) => (
                    <div key={b.check} className="px-3 py-2 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        {b.status === 'PASS' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                        ) : b.status === 'WARNING' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-[var(--wt-negative)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--wt-text)]">{b.check}</div>
                          <div className="text-[11px] text-[var(--wt-muted)]">{b.detail}</div>
                        </div>
                      </div>
                      <StatusTextBadge
                        label={b.status}
                        tone={b.status === 'PASS' ? 'positive' : b.status === 'WARNING' ? 'warning' : 'negative'}
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <div className="font-semibold text-[var(--wt-text)] mb-1.5">
                    Sensitivitas Parameter (Perturbasi Stop Loss ATR)
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 font-mono tabular-nums text-[10.5px]">
                    {backtestResult.sensitivity.map((pt) => (
                      <div
                        key={pt.paramLabel}
                        className="p-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-center"
                      >
                        <div className="text-[10px] text-[var(--wt-muted)]">{pt.paramValue.toFixed(1)}x</div>
                        <div
                          className={`font-bold mt-0.5 ${
                            pt.netReturnPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                          }`}
                        >
                          {formatPct(pt.netReturnPct)}
                        </div>
                        <div className="text-[9.5px] text-[var(--wt-muted)]">Sh {pt.sharpeRatio.toFixed(2)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          {/* Trade-by-Trade Ledger */}
          <Panel>
            <SectionHeader
              title="Trade-by-Trade Ledger (SIMULASI BACKTEST)"
              subtitle="Setiap transaksi mencatat segmen IS/OOS, harga fill, lot BEI, biaya broker, slippage, dan alasan exit."
              meta={[`${backtestResult.trades.length} transaksi`, `Order ditolak (likuiditas/lot): ${backtestResult.executionAssumptions.rejectedOrdersCount}`]}
            />
            <FinancialTable
              rows={backtestResult.trades}
              columns={tradeColumns}
              rowKey={(r) => `${r.segment}-${r.tradeId}-${r.entryDate}`}
              exportFileName={`AlgoBacktest_Trades_${backtestResult.ticker}`}
              searchPlaceholder="Filter tanggal atau alasan exit..."
              emptyTitle="Belum ada transaksi tereksekusi pada periode uji"
              emptyDescription="Aturan strategi tidak memicu sinyal entry yang memenuhi syarat likuiditas/sizing pada rentang historis ini."
            />
          </Panel>
        </>
      )}
    </div>
  );
}
