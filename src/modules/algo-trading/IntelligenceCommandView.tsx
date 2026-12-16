import React, { useEffect, useState } from 'react';
import { Play, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  MetricStrip,
  Panel,
  SectionHeader,
  StatusTextBadge,
} from '../../components/ui/TerminalPrimitives.tsx';
import { formatIDR, formatPct } from '../../lib/finance.ts';
import type { AlgoIntelligenceReview } from '../../lib/algoTradingTypes.ts';

function statusTone(status: string): 'positive' | 'warning' | 'negative' | 'info' {
  if (status === 'COMPLETED' || status === 'PASS') return 'positive';
  if (status === 'BLOCKED' || status === 'UNAVAILABLE') return 'negative';
  return 'warning';
}

export function IntelligenceCommandView({
  ticker,
  strategyId,
  review,
  loading,
  error,
  onChangeTicker,
  onRunReview,
}: {
  ticker: string;
  strategyId: string;
  review: AlgoIntelligenceReview | null;
  loading: boolean;
  error: string | null;
  onChangeTicker: (ticker: string) => void;
  onRunReview: (ticker: string, strategyId: string) => void;
}) {
  const [tickerInput, setTickerInput] = useState(ticker);

  useEffect(() => setTickerInput(ticker), [ticker]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTicker = tickerInput.trim().toUpperCase();
    if (!cleanTicker) return;
    onChangeTicker(cleanTicker);
    onRunReview(cleanTicker, strategyId);
  };

  return (
    <div className="space-y-4">
      <Panel>
        <form onSubmit={submit} className="p-4 flex flex-wrap items-end gap-3">
          <label className="space-y-1 min-w-[180px]">
            <span className="text-[11px] font-medium text-[var(--wt-muted)]">Ticker saham BEI</span>
            <input
              value={tickerInput}
              onChange={(event) => setTickerInput(event.target.value.toUpperCase())}
              className="wt-input w-full font-mono uppercase"
              placeholder="BBCA"
              maxLength={20}
              aria-label="Ticker saham untuk integrated intelligence review"
            />
          </label>
          <button type="submit" disabled={loading || !tickerInput.trim()} className="wt-btn-primary">
            {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{loading ? 'Menjalankan review...' : 'Jalankan Integrated Review'}</span>
          </button>
          <p className="text-[11px] text-[var(--wt-muted)] max-w-2xl">
            Review hanya berjalan setelah tombol ditekan. Ia menggunakan data lokal yang tersedia,
            menjalankan Physics Surge dan forecast LSTM bila input memadai, lalu menerapkan hard Risk
            Gate. Tidak membuat order paper maupun live secara otomatis.
          </p>
        </form>
      </Panel>

      {error && (
        <Panel>
          <div className="p-3 text-xs text-[var(--wt-negative)]" role="alert">{error}</div>
        </Panel>
      )}

      {review && (
        <>
          <Panel>
            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SectionHeader
                  title={`Chief Intelligence · ${review.ticker}`}
                  subtitle={`Review ${review.reviewId} · ${new Date(review.createdAt).toLocaleString('id-ID')}`}
                />
                <StatusTextBadge
                  label={review.decision.replace(/_/g, ' ')}
                  tone={review.decision === 'PAPER_CANDIDATE' ? 'positive' : review.decision === 'BLOCKED' ? 'negative' : 'warning'}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <StatusTextBadge label={`Data ${review.dataQuality.status}`} tone={statusTone(review.dataQuality.status)} />
                <StatusTextBadge label={`Risk ${review.signal.riskGate}`} tone={review.hardRiskVeto ? 'negative' : 'positive'} />
                <StatusTextBadge label={`Signal ${review.signal.label}`} tone={review.signal.label === 'BUY' ? 'positive' : 'warning'} />
                {review.hardRiskVeto && (
                  <span className="inline-flex items-center gap-1 text-[var(--wt-negative)]">
                    <ShieldAlert className="w-3.5 h-3.5" /> Hard risk veto aktif
                  </span>
                )}
              </div>
              <MetricStrip
                columns={5}
                items={[
                  { label: 'Kualitas Data', value: `${review.dataQuality.score}/100`, subValue: `${review.dataQuality.bars} bar · ${review.dataQuality.priceDate ?? 'tanggal N/A'}`, tone: review.dataQuality.status === 'PASS' ? 'positive' : 'warning' },
                  { label: 'Physics Regime', value: review.physics.regime ?? 'Unavailable', subValue: review.physics.signal ?? review.physics.unavailableReason ?? '', tone: review.physics.status === 'COMPLETED' ? 'neutral' : 'warning' },
                  { label: 'Physics MCI / MSPI', value: `${review.physics.mci?.toFixed(1) ?? '—'} / ${review.physics.mspi?.toFixed(1) ?? '—'}`, subValue: `Trades ${review.physics.tier3Trades} · Order book ${review.physics.tier4OrderBook}`, tone: 'neutral' },
                  { label: 'Forecast', value: review.forecast.model ?? 'Unavailable', subValue: review.forecast.trainedThrough ? `Dilatih sampai ${review.forecast.trainedThrough}` : review.forecast.unavailableReason ?? '', tone: review.forecast.status === 'COMPLETED' ? 'neutral' : 'warning' },
                  { label: 'OOS Strategy', value: review.signal.strategyVerdict ?? 'Belum tervalidasi', subValue: review.signal.experimentId ?? 'Tidak ada eksperimen tersimpan', tone: review.signal.strategyVerdict === 'PASS FOR PAPER TRADING' ? 'positive' : 'warning' },
                ]}
              />
              <div className="space-y-1 text-xs">
                <div className="text-[var(--wt-text)] font-medium">Alasan keputusan</div>
                {review.rationale.map((reason) => <p key={reason} className="text-[var(--wt-muted)]">• {reason}</p>)}
              </div>
              {review.disagreements && review.disagreements.length > 0 && (
                <div className="space-y-1 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 p-2 text-xs">
                  <div className="font-medium text-[var(--wt-warning)]">Disagreement / evidence tension</div>
                  {review.disagreements.map((item) => <p key={item} className="text-[var(--wt-muted)]">• {item}</p>)}
                </div>
              )}
              <div className="text-[10px] text-[var(--wt-muted)]">
                Sumber {review.dataQuality.source} · Batas eksekusi: paper-only, persetujuan manusia wajib, live broker nonaktif.
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="grid gap-4 p-4 md:grid-cols-2">
              <div className="space-y-2">
                <SectionHeader title="Market Surveillance" subtitle="EWMA volatilitas IHSG dari indeks lokal terverifikasi." />
                <StatusTextBadge
                  label={review.marketSurveillance?.status ?? 'UNAVAILABLE'}
                  tone={statusTone(review.marketSurveillance?.status ?? 'UNAVAILABLE')}
                />
                {review.marketSurveillance?.anomaly ? (
                  <div className="space-y-1 text-xs text-[var(--wt-muted)]">
                    <p>{review.marketSurveillance.anomaly.interpretation}</p>
                    <p>{review.marketSurveillance.anomaly.method} · {review.marketSurveillance.anomaly.severity} · statistik {review.marketSurveillance.anomaly.statisticValue}</p>
                    <p>{review.marketSurveillance.benchmarkSymbol} · {review.marketSurveillance.asOfDate} · {review.marketSurveillance.source}</p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--wt-muted)]">{review.marketSurveillance?.unavailableReason ?? 'Evidence benchmark tidak tersimpan pada review ini.'}</p>
                )}
              </div>
              <div className="space-y-2">
                <SectionHeader title="Cross-Sectional Alpha" subtitle="Run Qlib tersimpan; bukan kalkulasi baru saat halaman dibuka." />
                <StatusTextBadge
                  label={review.crossSectionalAlpha?.status ?? 'UNAVAILABLE'}
                  tone={statusTone(review.crossSectionalAlpha?.status ?? 'UNAVAILABLE')}
                />
                {review.crossSectionalAlpha?.status === 'COMPLETED' ? (
                  <div className="space-y-1 text-xs text-[var(--wt-muted)]">
                    <p>{review.crossSectionalAlpha.rank === null ? `${review.ticker} tidak masuk top-${review.crossSectionalAlpha.topk ?? 'K'}.` : `Peringkat ${review.crossSectionalAlpha.rank} · score ${review.crossSectionalAlpha.predScore ?? 'N/A'} · ${review.crossSectionalAlpha.signal ?? 'signal N/A'}`}</p>
                    <p>Run {review.crossSectionalAlpha.runId} · {review.crossSectionalAlpha.featureSet ?? 'feature set N/A'} · tanggal {review.crossSectionalAlpha.latestSignalDate}</p>
                    <p>IC {review.crossSectionalAlpha.testIc ?? 'N/A'} · Rank IC {review.crossSectionalAlpha.testRankIc ?? 'N/A'} · source {review.crossSectionalAlpha.sourceRef}</p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--wt-muted)]">{review.crossSectionalAlpha?.unavailableReason ?? 'Belum ada provenance Qlib yang dapat diverifikasi.'}</p>
                )}
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="p-4 space-y-3">
              <SectionHeader title="Forecast LSTM · D+1 sampai D+10 BEI" subtitle="Median dan interval residual dari validasi temporal; bukan jaminan hasil." />
              {review.forecast.status === 'COMPLETED' ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-xs">
                    <thead className="text-left text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                      <tr>
                        <th className="py-2 pr-3">Horizon</th>
                        <th className="py-2 pr-3 text-right">Prediksi median</th>
                        <th className="py-2 pr-3 text-right">Return median</th>
                        <th className="py-2 pr-3 text-right">P10–P90</th>
                        <th className="py-2 pr-3 text-right">Holdout MAE</th>
                        <th className="py-2 text-right">Directional accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.forecast.horizons.map((horizon) => (
                        <tr key={horizon.horizonDays} className="border-b border-[var(--wt-border)]/60">
                          <td className="py-2 pr-3 font-mono">D+{horizon.horizonDays}</td>
                          <td className="py-2 pr-3 text-right font-mono">{formatIDR(horizon.predictedClose)}</td>
                          <td className={`py-2 pr-3 text-right font-mono ${horizon.predictedReturnPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>{formatPct(horizon.predictedReturnPct)}</td>
                          <td className="py-2 pr-3 text-right font-mono">{formatIDR(horizon.lowerP10)}–{formatIDR(horizon.upperP90)}</td>
                          <td className="py-2 pr-3 text-right font-mono">{horizon.holdoutMetrics.mae?.toFixed(2) ?? '—'}</td>
                          <td className="py-2 text-right font-mono">{horizon.holdoutMetrics.directionalAccuracyPct !== undefined ? `${horizon.holdoutMetrics.directionalAccuracyPct.toFixed(1)}%` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="pt-2 text-[10px] text-[var(--wt-muted)]">Holdout {review.forecast.holdoutBars ?? '—'} bar · walk-forward {review.forecast.walkForwardFolds} fold · timestamp data {review.forecast.trainedThrough ?? 'N/A'}.</p>
                </div>
              ) : (
                <p className="text-xs text-[var(--wt-muted)]">Forecast unavailable: {review.forecast.unavailableReason ?? 'data tidak cukup atau engine tidak tersedia.'}</p>
              )}
            </div>
          </Panel>

          <Panel>
            <div className="p-4 space-y-3">
              <SectionHeader title="Evidence matrix · 10 agent roles" subtitle="Status yang belum dijalankan tetap tampak; tidak dihitung sebagai persetujuan." />
              <div className="space-y-2">
                {review.agents.map((agent) => (
                  <div key={agent.agentId} className="grid gap-2 border-b border-[var(--wt-border)]/60 pb-2 text-xs md:grid-cols-[minmax(190px,1fr)_130px_1fr]">
                    <div className="font-medium text-[var(--wt-text)]">{String(agent.agentNumber).padStart(2, '0')} · {agent.name}</div>
                    <div><StatusTextBadge label={agent.status} tone={statusTone(agent.status)} />{agent.signal && <span className="ml-1 font-mono text-[var(--wt-muted)]">{agent.signal}</span>}</div>
                    <div className="space-y-1 text-[var(--wt-muted)]">
                      {agent.evidence.map((item) => <div key={item}>{item}</div>)}
                      {agent.limitation && <div>{agent.limitation}</div>}
                      {agent.executionRef && <div className="font-mono text-[10px]">Ref: {agent.executionRef}</div>}
                      {agent.executedAt && <div className="text-[10px]">Dijalankan: {new Date(agent.executedAt).toLocaleString('id-ID')}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
