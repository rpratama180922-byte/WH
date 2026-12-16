import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  RefreshCw,
  Send,
  ShieldCheck,
  FileJson,
} from 'lucide-react';
import { FinancialCandlestickChart } from '../../components/charts/FinancialCandlestickChart.tsx';
import {
  MetricStrip,
  Panel,
  SectionHeader,
  StatusTextBadge,
} from '../../components/ui/TerminalPrimitives.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import type { AlgoStrategyDefinition } from '../../lib/algoTradingTypes.ts';
import {
  dataStatusTone,
  getDataQualityLabel,
  signalTone,
  type AlgoStockSignalResponse,
} from './algoUiTypes.ts';

export function StockSignalDetailView({
  ticker,
  strategyId,
  strategies,
  popularTickers,
  signalData,
  loading,
  error,
  onChangeTicker,
  onChangeStrategy,
  onEvaluate,
  onCreatePaperProposal,
  proposalSubmitting,
  onRunBacktestForCurrent,
}: {
  ticker: string;
  strategyId: string;
  strategies: AlgoStrategyDefinition[];
  popularTickers: string[];
  signalData: AlgoStockSignalResponse | null;
  loading: boolean;
  error: string | null;
  onChangeTicker: (t: string) => void;
  onChangeStrategy: (id: string) => void;
  onEvaluate: (t: string, stratId: string) => void;
  onCreatePaperProposal: (side: 'BUY' | 'SELL') => void;
  proposalSubmitting: boolean;
  onRunBacktestForCurrent: () => void;
}) {
  const [tickerInput, setTickerInput] = useState(ticker);
  const [copiedJson, setCopiedJson] = useState(false);

  React.useEffect(() => {
    setTickerInput(ticker);
  }, [ticker]);

  const horizontalLines = useMemo(() => {
    if (!signalData) return [];
    const lines: Array<{ price: number; label: string; color: string }> = [];
    const sig = signalData.signal;
    if (sig.entry_zone) {
      lines.push({ price: sig.entry_zone.low, label: `Entry Low (${sig.entry_zone.low.toLocaleString('id-ID')})`, color: '#5266EB' });
    }
    if (sig.stop_loss) {
      lines.push({ price: sig.stop_loss, label: `Stop Loss / Invalidation (${sig.stop_loss.toLocaleString('id-ID')})`, color: '#DC2626' });
    }
    sig.targets.forEach((t, idx) => {
      lines.push({
        price: t.price,
        label: `Target ${idx + 1} (${t.price.toLocaleString('id-ID')})`,
        color: idx === 0 ? '#157347' : '#0891B2',
      });
    });
    return lines;
  }, [signalData]);

  const signalJsonText = useMemo(
    () => (signalData ? JSON.stringify(signalData.signal, null, 2) : ''),
    [signalData]
  );

  const handleCopyJson = async () => {
    if (!signalJsonText) return;
    try {
      await navigator.clipboard.writeText(signalJsonText);
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setCopiedJson(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = tickerInput.trim().toUpperCase();
    if (!clean) return;
    onChangeTicker(clean);
    onEvaluate(clean, strategyId);
  };

  return (
    <div className="space-y-4">
      {/* Control Bar: Ticker + Strategy Selection */}
      <Panel>
        <div className="p-3 sm:p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2.5 flex-1">
            <label className="space-y-1 min-w-[140px]">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">Ticker Saham BEI</span>
              <input
                type="text"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value.toUpperCase())}
                placeholder="BBCA, BMRI, TLKM..."
                className="wt-input w-full font-mono uppercase"
              />
            </label>
            <label className="space-y-1 flex-1 min-w-[240px]">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">Strategi Terdaftar</span>
              <select
                value={strategyId}
                onChange={(e) => {
                  onChangeStrategy(e.target.value);
                  onEvaluate(tickerInput.trim().toUpperCase() || ticker, e.target.value);
                }}
                className="wt-select w-full"
              >
                {strategies.map((s) => (
                  <option key={s.strategyId} value={s.strategyId}>
                    {s.strategyId} v{s.version} — {s.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" disabled={loading} className="wt-btn-primary whitespace-nowrap shrink-0">
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{loading ? 'Mengevaluasi...' : 'Evaluasi Sinyal & Risk Gate'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {popularTickers.slice(0, 6).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTickerInput(t);
                  onChangeTicker(t);
                  onEvaluate(t, strategyId);
                }}
                className={`px-2 py-1 rounded-md font-mono text-[11px] border transition-colors whitespace-nowrap shrink-0 ${
                  t === ticker
                    ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] font-semibold'
                    : 'border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      {error && (
        <div className="p-3.5 rounded-xl border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/8 text-xs text-[var(--wt-negative)] flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {signalData && (
        <>
          {/* Decision Summary Strip */}
          <Panel>
            <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--wt-border)]">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-lg font-bold text-[var(--wt-text)]">
                    {signalData.stock.ticker}
                  </span>
                  <span className="text-sm text-[var(--wt-muted)] truncate">{signalData.stock.name}</span>
                  <StatusTextBadge
                    label={`SIGNAL: ${signalData.signal.signal}`}
                    tone={signalTone(signalData.signal.signal)}
                  />
                  <StatusTextBadge
                    label={`DATA: ${signalData.audit.dataStatus}`}
                    tone={dataStatusTone(signalData.audit.dataStatus)}
                  />
                  <StatusTextBadge
                    label={`KUALITAS DATA: ${signalData.audit.qualityScore}% · ${getDataQualityLabel(signalData.audit.qualityScore)}`}
                    tone={
                      signalData.audit.qualityScore >= 80
                        ? 'positive'
                        : signalData.audit.qualityScore >= 60
                          ? 'warning'
                          : 'negative'
                    }
                  />
                  <StatusTextBadge
                    label={`RISK GATE: ${signalData.signal.risk.risk_gate}`}
                    tone={
                      signalData.signal.risk.risk_gate === 'APPROVED_FOR_PROPOSAL'
                        ? 'positive'
                        : signalData.signal.risk.risk_gate === 'RISK_BLOCKED' ||
                            signalData.signal.risk.risk_gate === 'DATA_BLOCKED'
                          ? 'negative'
                          : 'neutral'
                    }
                  />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--wt-muted)] font-mono tabular-nums">
                  <span>{signalData.stock.exchange}</span>
                  <span aria-hidden="true">·</span>
                  <span>{signalData.stock.sector}</span>
                  <span aria-hidden="true">·</span>
                  <span>Sumber: {signalData.audit.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Bar Terakhir: {signalData.stock.priceDate ?? 'N/A'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Diambil: {new Date(signalData.audit.retrievedAt).toLocaleString('id-ID')}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onRunBacktestForCurrent}
                  className="wt-btn-secondary whitespace-nowrap shrink-0"
                >
                  <span>Uji Backtest OOS</span>
                </button>
                <button
                  type="button"
                  disabled={
                    proposalSubmitting ||
                    signalData.signal.risk.risk_gate !== 'APPROVED_FOR_PROPOSAL' ||
                    (signalData.signal.signal !== 'BUY' && signalData.signal.signal !== 'SELL')
                  }
                  onClick={() =>
                    onCreatePaperProposal(signalData.signal.signal === 'SELL' ? 'SELL' : 'BUY')
                  }
                  title={
                    signalData.signal.risk.risk_gate !== 'APPROVED_FOR_PROPOSAL'
                      ? 'Hanya sinyal BUY/SELL yang lolos Risk Gate yang dapat membuat Trade Proposal.'
                      : 'Kirim ke Human Approval Gate (Paper Trading)'
                  }
                  className="wt-btn-primary whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {proposalSubmitting ? 'Mengirim...' : 'Buat Proposal Paper Trade'}
                  </span>
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <p className="text-[var(--wt-text)] leading-relaxed">{signalData.signal.thesis}</p>
              <MetricStrip
                columns={6}
                items={[
                  {
                    label: 'Harga Terakhir (Aktual)',
                    value: formatIDR(signalData.stock.close),
                    subValue: formatPct(signalData.stock.changePct),
                    tone: signalData.stock.changePct >= 0 ? 'positive' : 'negative',
                  },
                  {
                    label: 'Entry Zone (Estimasi)',
                    value: signalData.signal.entry_zone
                      ? `${formatIDR(signalData.signal.entry_zone.low)} – ${formatIDR(signalData.signal.entry_zone.high)}`
                      : 'null',
                    subValue: `Horizon: ${signalData.signal.holding_horizon}`,
                  },
                  {
                    label: 'Stop Loss / Invalidation',
                    value: signalData.signal.stop_loss ? formatIDR(signalData.signal.stop_loss) : 'null',
                    subValue: `ATR14: ${signalData.indicators.atr14 ? formatIDR(Math.round(signalData.indicators.atr14)) : '—'}`,
                    tone: 'negative',
                  },
                  {
                    label: 'Target Skenario 1 / 2',
                    value:
                      signalData.signal.targets.length > 0
                        ? `${formatIDR(signalData.signal.targets[0].price)} / ${formatIDR(signalData.signal.targets[1]?.price ?? signalData.signal.targets[0].price)}`
                        : 'null',
                    subValue:
                      signalData.signal.targets.length > 0
                        ? `R:R ${signalData.signal.targets[0].rrRatio}x`
                        : 'Tidak aktif',
                    tone: 'positive',
                  },
                  {
                    label: 'Position Size (Lot BEI)',
                    value:
                      signalData.signal.risk.position_lots !== null
                        ? `${signalData.signal.risk.position_lots} lot`
                        : 'null',
                    subValue:
                      signalData.signal.risk.risk_per_trade !== null
                        ? `Risiko ${formatCompactIDR(signalData.signal.risk.risk_per_trade)} (${signalData.signal.risk.risk_per_trade_pct}%)`
                        : 'Diblokir / N/A',
                  },
                  {
                    label: 'Calibrated Confidence',
                    value:
                      signalData.signal.confidence.score !== null
                        ? `${Math.round(signalData.signal.confidence.score * 100)}%`
                        : 'null (Unvalidated)',
                    subValue: `Sampel OOS: ${signalData.signal.confidence.sample_size} trade`,
                    tone: signalData.signal.confidence.score !== null ? 'positive' : 'warning',
                  },
                ]}
              />
            </div>
          </Panel>

          {/* Candlestick + Volume + Overlays + Price Markers (Section 11.2) */}
          <Panel>
            <SectionHeader
              title={`Grafik Candlestick, Volume & Level Strategi — ${signalData.stock.ticker}`}
              subtitle="Data harga aktual historis dengan overlay SMA(20), SMA(50), Bollinger Bands(20,2) serta garis Entry, Stop Loss, dan Target."
              meta={[
                `DATA AKTUAL (${signalData.audit.dataStatus})`,
                `SMA20: ${signalData.indicators.ma20 ? Math.round(signalData.indicators.ma20).toLocaleString('id-ID') : '—'}`,
                `SMA50: ${signalData.indicators.ma50 ? Math.round(signalData.indicators.ma50).toLocaleString('id-ID') : '—'}`,
                `RSI14: ${signalData.indicators.rsi14 !== null ? signalData.indicators.rsi14.toFixed(1) : '—'}`,
                `ADX14: ${signalData.indicators.adx14 !== null ? signalData.indicators.adx14.toFixed(1) : '—'}`,
              ]}
            />
            <div className="p-3 sm:p-4">
              <FinancialCandlestickChart
                bars={signalData.chart.bars}
                height={390}
                defaultRange="6M"
                overlays={{
                  sma20: signalData.chart.overlays.sma20,
                  sma50: signalData.chart.overlays.sma50,
                  bbUpper: signalData.chart.overlays.bbUpper,
                  bbLower: signalData.chart.overlays.bbLower,
                }}
                horizontalLines={horizontalLines}
                exportFilename={`AlgoTrading_${signalData.stock.ticker}_Chart`}
              />
            </div>
          </Panel>

          {/* Two-Column Detail: 8-Step Risk Gate + Data Audit & Scenarios */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            {/* Sequential 8-Step Risk Gate */}
            <Panel>
              <SectionHeader
                title="Audit 8-Tahap Risk Gate (Section 8.2)"
                subtitle="Setiap sinyal wajib lulus seluruh kontrol kritis sebelum dapat membentuk Trade Proposal."
                meta={[`Keputusan: ${signalData.signal.decision}`]}
              />
              <div className="divide-y divide-[var(--wt-border)]">
                {signalData.signal.risk.gate_steps.map((step) => (
                  <div key={step.step} className="px-4 py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {step.severity === 'PASS' ? (
                        <CheckCircle2 className="w-4 h-4 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                      ) : step.severity === 'WARN' ? (
                        <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[var(--wt-negative)] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--wt-text)]">
                          {step.step}. {step.name}
                        </div>
                        <div className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-snug">
                          {step.detail}
                        </div>
                      </div>
                    </div>
                    <StatusTextBadge
                      label={step.severity}
                      tone={step.severity === 'PASS' ? 'positive' : step.severity === 'WARN' ? 'warning' : 'negative'}
                    />
                  </div>
                ))}
              </div>
            </Panel>

            {/* Data Quality Audit + Scenarios + Costs */}
            <Panel>
              <SectionHeader
                title="Validasi Kualitas Data, Biaya & Skenario"
                subtitle="Skor 0-100% menilai kelengkapan, validitas, dan kesegaran OHLCV (bagus >=80%, cukup 60-79%, lemah <60%); bukan probabilitas profit atau confidence model."
                meta={[
                  `Kualitas data: ${signalData.audit.qualityScore}% · ${getDataQualityLabel(signalData.audit.qualityScore)}`,
                  `${signalData.audit.totalBars} bar OHLCV`,
                ]}
              />
              <div className="p-4 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono tabular-nums text-[11px]">
                  <div className="p-2 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                    <div className="text-[10px] text-[var(--wt-muted)]">Missing Bars</div>
                    <div className="font-bold text-[var(--wt-text)]">{signalData.audit.missingBarsCount}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                    <div className="text-[10px] text-[var(--wt-muted)]">Duplicate Dates</div>
                    <div className="font-bold text-[var(--wt-text)]">{signalData.audit.duplicateDatesCount}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                    <div className="text-[10px] text-[var(--wt-muted)]">Invalid OHLC</div>
                    <div className="font-bold text-[var(--wt-text)]">{signalData.audit.invalidPriceBarsCount}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                    <div className="text-[10px] text-[var(--wt-muted)]">Corp. Actions</div>
                    <div className="font-bold text-[var(--wt-text)]">{signalData.audit.corporateActionsCount}</div>
                  </div>
                </div>

                {/* Scenarios */}
                <div className="space-y-2">
                  <div className="font-semibold text-[var(--wt-text)]">Skenario Probabilistik (Estimasi)</div>
                  <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                    <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40">
                      <span className="font-semibold text-[var(--wt-positive)]">Bullish: </span>
                      <span className="text-[var(--wt-text)]">{signalData.signal.scenarios.bullish}</span>
                    </div>
                    <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40">
                      <span className="font-semibold text-[var(--wt-muted)]">Neutral: </span>
                      <span className="text-[var(--wt-text)]">{signalData.signal.scenarios.neutral}</span>
                    </div>
                    <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40">
                      <span className="font-semibold text-[var(--wt-negative)]">Bearish / Invalidation: </span>
                      <span className="text-[var(--wt-text)]">{signalData.signal.scenarios.bearish}</span>
                    </div>
                  </div>
                </div>

                {/* Estimated Costs */}
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--wt-text)]">Estimasi Biaya & Slippage</div>
                  <p className="text-[11px] text-[var(--wt-muted)] leading-relaxed">
                    {signalData.signal.estimated_costs.note}
                  </p>
                </div>

                {/* Explicit Unavailable Data */}
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--wt-text)]">Data Tidak Tersedia & Keterbatasan</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--wt-muted)]">
                    {signalData.signal.confidence.limitations.map((lim, i) => (
                      <li key={i}>{lim}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Panel>
          </div>

          {/* Mandatory Signal JSON Output Viewer (Section 9.2) */}
          <Panel>
            <SectionHeader
              title="Output Sinyal Terstruktur Wajib (JSON Schema §9.2)"
              subtitle="Nilai yang tidak tersedia atau belum terkalibrasi secara eksplisit bernilai null — tanpa fabrikasi angka."
              actions={
                <button
                  type="button"
                  onClick={() => void handleCopyJson()}
                  className="wt-btn-secondary !h-7 !px-2.5 text-[11px] whitespace-nowrap shrink-0"
                >
                  {copiedJson ? <Check className="w-3.5 h-3.5 text-[var(--wt-positive)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedJson ? 'JSON Tersalin' : 'Salin JSON'}</span>
                </button>
              }
            />
            <div className="p-3 sm:p-4">
              <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[var(--wt-muted)] mb-2">
                <FileJson className="w-3.5 h-3.5" />
                <span>signal_id: {signalData.signal.signal_id}</span>
                <span>·</span>
                <span>{signalData.signal.disclaimer}</span>
              </div>
              <pre className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] font-mono text-[var(--wt-text)] overflow-x-auto max-h-[340px] leading-relaxed">
                {signalJsonText}
              </pre>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
