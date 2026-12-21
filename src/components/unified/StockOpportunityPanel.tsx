import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  ShieldCheck,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  CheckCircle2,
  Ban,
  ShoppingCart,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR, formatPct } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';
import {
  buildStockOpportunityCandidates,
  evaluateDataEligibilityGate,
  type OpportunityPerspective,
  type StockOpportunityCandidate,
} from '../../lib/core/recommendationIntelligence.ts';

interface ApiOpportunitiesResponse {
  success?: boolean;
  candidates?: StockOpportunityCandidate[];
  marketCondition?: {
    regime: string;
    universeCount: number;
    avgChangePct: number;
    advancers: number;
    decliners: number;
  };
}

const PERSPECTIVE_LABELS: Record<OpportunityPerspective, { title: string; subtitle: string; ctaLabel: string }> = {
  MARKET_OPPORTUNITY: {
    title: 'Ringkasan Peluang Saham (BEI)',
    subtitle: 'Peringkat kandidat saham berdasarkan momentum, likuiditas ADV, kekuatan relatif, valuasi & kualitas.',
    ctaLabel: 'Buka Riset',
  },
  EQUITY_RESEARCH: {
    title: 'Prioritas Riset Fundamental & Valuasi',
    subtitle: 'Kandidat berbobot tinggi pada kualitas ROE, disiplin utang, serta margin valuasi PER/PBV.',
    ctaLabel: 'Buka Ruang Riset',
  },
  QUANT_STRATEGY: {
    title: 'Kandidat Sinyal Kuantitatif Terverifikasi',
    subtitle: 'Saham berlikuiditas sehat dengan karakteristik momentum, tren dan volatilitas yang layak uji backtest.',
    ctaLabel: 'Uji di Lab Kuantitatif',
  },
  SMART_MONEY: {
    title: 'Radar Anomali Volume & Likuiditas (Proksi OHLCV)',
    subtitle: 'Emiten berlikuiditas & kekuatan relatif menonjol untuk inspeksi aliran institusional di Lab Smart Money.',
    ctaLabel: 'Inspeksi Aliran Dana',
  },
  PORTFOLIO_SUITABILITY: {
    title: 'Kandidat Optimal Berdasarkan Kecocokan Portofolio',
    subtitle: 'Menggabungkan daya tarik emiten dengan uji batas konsentrasi IPS, korelasi sektor & kapasitas likuidasi.',
    ctaLabel: 'Cek Kecocokan',
  },
  DECISION_CONVICTION: {
    title: 'Kandidat Siap Komite Investasi (Keyakinan & Kecocokan)',
    subtitle: 'Daftar pendek terkurasi dengan kepatuhan tata kelola data dan keselarasan mandat portofolio aktif.',
    ctaLabel: 'Bawa ke Keputusan',
  },
};

export function StockOpportunityPanel({
  perspective,
  limit = 6,
  compact = false,
  onSelectSymbol,
  targetRouteBuilder,
}: {
  perspective: OpportunityPerspective;
  limit?: number;
  compact?: boolean;
  onSelectSymbol?: (symbol: string) => void;
  targetRouteBuilder?: (symbol: string) => string;
}) {
  const { stocks, activePortfolio, settings, apiFetch } = useTerminal();
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [serverCandidates, setServerCandidates] = useState<StockOpportunityCandidate[] | null>(null);
  const [marketCondition, setMarketCondition] = useState<ApiOpportunitiesResponse['marketCondition'] | null>(null);
  const [latestSignalBySymbol, setLatestSignalBySymbol] = useState<Record<string, { title: string; date: string; polarity: string }>>({});
  const [loading, setLoading] = useState(false);

  const sectors = useMemo(() => {
    const uniq = Array.from(new Set(stocks.map((s) => s.sectorName).filter(Boolean))).sort();
    return ['ALL', ...uniq];
  }, [stocks]);

  const localFallbackCandidates = useMemo(() => {
    const portfolioContext = activePortfolio
      ? {
          totalValue: activePortfolio.summary.totalValue,
          holdings: activePortfolio.summary.holdings.map((h) => ({
            symbol: h.symbol,
            sectorName: h.sectorName || 'Lainnya',
            weightPct: h.weightPct ?? 0,
            marketValue: h.marketValue ?? 0,
          })),
          settings: {
            riskMaxPositionPct: settings.riskMaxSingleStockPct,
            riskMaxVolatilityPct: settings.riskMaxVolatilityPct,
            riskMinCashPct: 5,
          },
        }
      : undefined;

    return buildStockOpportunityCandidates({
      stocks,
      perspective,
      portfolioContext,
      sectorFilter,
      limit,
    });
  }, [stocks, perspective, activePortfolio, settings, sectorFilter, limit]);

  const loadFromServer = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        perspective,
        sector: sectorFilter,
        limit: String(limit),
      });
      if (activePortfolio?.id) qs.set('portfolioId', activePortfolio.id);
      const data = await apiFetch<ApiOpportunitiesResponse>(`/api/v1/core/opportunities?${qs.toString()}`);
      if (Array.isArray(data.candidates) && data.candidates.length > 0) {
        setServerCandidates(data.candidates);
      } else {
        setServerCandidates(null);
      }
      if (data.marketCondition) {
        setMarketCondition(data.marketCondition);
      }
    } catch {
      setServerCandidates(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFromServer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perspective, sectorFilter, limit, activePortfolio?.id]);

  const displayCandidates =
    serverCandidates && serverCandidates.length > 0 ? serverCandidates : localFallbackCandidates;
  const meta = PERSPECTIVE_LABELS[perspective];

  const candidateSymbolsKey = displayCandidates.map((c) => c.symbol).sort().join(',');
  useEffect(() => {
    if (!candidateSymbolsKey) return;
    let cancelled = false;
    apiFetch<{ items?: Array<{ symbol: string; title: string; date: string; polarity: string }> }>(
      `/api/market/intelligence-feed?symbols=${encodeURIComponent(candidateSymbolsKey)}&limit=30`
    )
      .then((res) => {
        if (cancelled || !Array.isArray(res?.items)) return;
        const map: Record<string, { title: string; date: string; polarity: string }> = {};
        for (const item of res.items) {
          const sym = item.symbol.toUpperCase();
          if (!map[sym]) {
            map[sym] = { title: item.title, date: item.date, polarity: item.polarity };
          }
        }
        setLatestSignalBySymbol(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candidateSymbolsKey]);

  const defaultRoute = (symbol: string) => {
    if (targetRouteBuilder) return targetRouteBuilder(symbol);
    if (perspective === 'SMART_MONEY') return `/smart-money-lab/${symbol}`;
    if (perspective === 'QUANT_STRATEGY') return `/quant-studio/technical?symbol=${symbol}`;
    if (perspective === 'DECISION_CONVICTION') return `/decision-command/decision-hub?symbol=${symbol}`;
    if (perspective === 'PORTFOLIO_SUITABILITY') return `/portfolio-office/overview?symbol=${symbol}`;
    return `/equity-research/workspace?symbol=${symbol}`;
  };

  return (
    <div className="wt-glass overflow-hidden">
      <div className="px-3.5 lg:px-4 py-2.5 border-b border-[var(--wt-border)]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[var(--wt-elevated)]/30">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <Compass className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0 self-center" />
            <h3 className="font-heading text-[13px] font-semibold text-[var(--wt-text)]">{meta.title}</h3>
            {marketCondition && (
              <span className="text-[10.5px] font-mono text-[var(--wt-muted)]">
                · Rezim {marketCondition.regime.replaceAll('_', ' ')} ({marketCondition.advancers} naik / {marketCondition.decliners} turun)
              </span>
            )}
          </div>
          {!compact && <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">{meta.subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="wt-select lg:!h-7 max-w-[175px]"
            aria-label="Filter sektor kandidat"
          >
            {sectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec === 'ALL' ? 'Semua Sektor BEI' : sec}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadFromServer}
            disabled={loading}
            className="wt-btn-secondary lg:!h-7 lg:text-[11px]"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      {displayCandidates.length === 0 ? (
        <div className="p-4 text-center text-xs text-[var(--wt-muted)]">
          Belum ada kandidat yang memenuhi filter sektor atau gerbang kelayakan data saat ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 p-3">
          {displayCandidates.map((cand) => {
            const fit = cand.portfolioFit;
            return (
              <div
                key={cand.symbol}
                className="wt-bento-tile p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold text-sm text-[var(--wt-text)]">{cand.symbol}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-[6px] text-[9.5px] font-mono font-semibold border ${
                            cand.provenanceTag === 'VERIFIED DATA'
                              ? 'bg-[var(--wt-legend-live-bg)] text-[var(--wt-legend-live)] border-[var(--wt-legend-live-border)]'
                              : cand.provenanceTag === 'PROXY'
                                ? 'bg-[var(--wt-legend-benchmark-bg)] text-[var(--wt-legend-benchmark)] border-[var(--wt-legend-benchmark-border)]'
                                : 'bg-[var(--wt-legend-risk-bg)] text-[var(--wt-legend-risk)] border-[var(--wt-legend-risk-border)]'
                          }`}
                        >
                          {cand.provenanceTag}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--wt-muted)] truncate">{cand.name}</div>
                      <div className="text-[10px] text-[var(--wt-muted)]/80">{cand.sectorName}</div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm font-bold text-[var(--wt-blue-text)]">
                        {cand.compositeScore}
                        <span className="text-[10px] font-normal text-[var(--wt-muted)]">/100</span>
                      </div>
                      <div className="font-mono text-[11px] text-[var(--wt-text)]">{formatIDR(cand.close)}</div>
                      <div
                        className={`font-mono text-[10.5px] ${
                          cand.changePct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                        }`}
                      >
                        {formatPct(cand.changePct)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[10.5px] font-mono">
                    <div className="px-2 py-1 rounded bg-[var(--wt-elevated)]/60">
                      <div className="text-[var(--wt-muted)] text-[9.5px]">PER / PBV</div>
                      <div className="text-[var(--wt-text)]">
                        {cand.keyMetrics.per !== null ? cand.keyMetrics.per.toFixed(1) : '—'}x /{' '}
                        {cand.keyMetrics.pbv !== null ? cand.keyMetrics.pbv.toFixed(1) : '—'}x
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[var(--wt-elevated)]/60">
                      <div className="text-[var(--wt-muted)] text-[9.5px]">ROE</div>
                      <div className="text-[var(--wt-text)]">
                        {cand.keyMetrics.roePct !== null ? `${cand.keyMetrics.roePct.toFixed(1)}%` : '—'}
                      </div>
                    </div>
                    <div className="px-2 py-1 rounded bg-[var(--wt-elevated)]/60">
                      <div className="text-[var(--wt-muted)] text-[9.5px]">Mom / Val</div>
                      <div className="text-[var(--wt-text)]">
                        {cand.factors.momentumScore} / {cand.factors.valuationScore}
                      </div>
                    </div>
                  </div>

                  {fit && (
                    <div className="mt-2 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-[10.5px] flex items-center justify-between gap-2">
                      <span className="text-[var(--wt-muted)]">
                        Kecocokan Portofolio:{' '}
                        <strong
                          className={
                            fit.verdict === 'FIT_OPTIMAL'
                              ? 'text-[var(--wt-positive)]'
                              : fit.verdict === 'FIT_CONDITIONAL'
                                ? 'text-[var(--wt-warning)]'
                                : 'text-[var(--wt-negative)]'
                          }
                        >
                          {fit.verdict.replaceAll('_', ' ')} ({fit.suitabilityScore})
                        </strong>
                      </span>
                      <span className="font-mono text-[var(--wt-muted)]">Pasca-Beli: {fit.postTradeWeightPct.toFixed(1)}%</span>
                    </div>
                  )}

                  <p className="text-[11px] text-[var(--wt-muted)] mt-2 leading-snug">{cand.rationaleSummary}</p>

                  {latestSignalBySymbol[cand.symbol.toUpperCase()] && (
                    <div className="mt-1.5 px-2 py-1 rounded border border-[var(--wt-border)]/70 bg-[var(--wt-surface)]/70 text-[10px] text-[var(--wt-muted)] flex items-center gap-1.5 min-w-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          latestSignalBySymbol[cand.symbol.toUpperCase()].polarity === 'POSITIVE'
                            ? 'bg-[var(--wt-positive)]'
                            : latestSignalBySymbol[cand.symbol.toUpperCase()].polarity === 'NEGATIVE'
                              ? 'bg-[var(--wt-negative)]'
                              : 'bg-[var(--wt-muted)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate" title={latestSignalBySymbol[cand.symbol.toUpperCase()].title}>
                        {latestSignalBySymbol[cand.symbol.toUpperCase()].title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--wt-border)]/60">
                  <span className="text-[10px] font-mono text-[var(--wt-muted)]">
                    {cand.standaloneRating.replaceAll('_', ' ')}
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        openQuickTrade({
                          symbol: cand.symbol,
                          type: 'BUY',
                          notes: `[${meta.title}] Skor ${cand.compositeScore}/100 · ${cand.rationaleSummary}`,
                          sourceLabel: `${meta.title} · ${cand.symbol}`,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-positive)] hover:underline wt-press"
                    >
                      <ShoppingCart className="w-3 h-3" />
                      <span>Beli</span>
                    </button>
                    {onSelectSymbol ? (
                      <button
                        type="button"
                        onClick={() => onSelectSymbol(cand.symbol)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wt-blue-text)] hover:underline"
                      >
                        <span>{meta.ctaLabel}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <Link
                        to={defaultRoute(cand.symbol)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wt-blue-text)] hover:underline"
                      >
                        <span>{meta.ctaLabel}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DataEligibilityGateBanner() {
  const { stocks } = useTerminal();

  const summary = useMemo(() => {
    let verified = 0;
    let partial = 0;
    let blocked = 0;
    const blockedSymbols: string[] = [];

    for (const st of stocks) {
      const gate = evaluateDataEligibilityGate(st);
      if (gate.status === 'VERIFIED_ELIGIBLE') verified++;
      else if (gate.status === 'PARTIAL_CAUTION') partial++;
      else {
        blocked++;
        if (blockedSymbols.length < 8) blockedSymbols.push(st.symbol);
      }
    }
    return { total: stocks.length, verified, partial, blocked, blockedSymbols };
  }, [stocks]);

  return (
    <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0" />
          <div>
            <h3 className="font-heading text-[13px] font-semibold text-[var(--wt-text)]">
              Gerbang Kelayakan Data (Lintas Modul)
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Tata kelola menentukan kelayakan data masukan untuk Modul 01–06 dan tidak pernah menerbitkan sinyal BELI atau JUAL.
            </p>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-md text-[10.5px] font-mono bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-text)] shrink-0">
          Cakupan BEI: {summary.total} Emiten
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="px-3 py-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>TERVERIFIKASI LAYAK</span>
          </div>
          <span className="font-mono text-sm font-bold text-[var(--wt-text)]">{summary.verified}</span>
        </div>

        <div className="px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-medium text-amber-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>PARSIAL (PERHATIAN)</span>
          </div>
          <span className="font-mono text-sm font-bold text-[var(--wt-text)]">{summary.partial}</span>
        </div>

        <div className="px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-medium text-rose-400">
            <Ban className="w-3.5 h-3.5" />
            <span>TERBLOKIR TATA KELOLA</span>
          </div>
          <span className="font-mono text-sm font-bold text-[var(--wt-text)]">{summary.blocked}</span>
        </div>
      </div>

      {summary.blockedSymbols.length > 0 && (
        <div className="text-[10.5px] text-[var(--wt-muted)]">
          Contoh emiten tertahan di gerbang kelayakan (data harga/ADV tidak tersedia):{' '}
          <span className="font-mono text-[var(--wt-text)]">{summary.blockedSymbols.join(', ')}</span>
        </div>
      )}
    </div>
  );
}
