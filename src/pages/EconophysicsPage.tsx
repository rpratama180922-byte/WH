import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Atom, RefreshCw } from 'lucide-react';
import { PageHeader } from '../components/ui/TerminalPrimitives.tsx';
import { useTerminal } from '../context/TerminalContext.tsx';
import type {
  EconoAbmParams,
  EconoAbmResult,
  EconoCorrMethod,
  EconoCorrelationRmtNetworkResult,
  EconoReturnType,
  EconoSingleStockReport,
} from '../lib/econophysicsTypes.ts';
import {
  ECONO_TABS,
  type EconoAiResearchResponse,
  type EconoObiResult,
  type EconoOverviewResponse,
  type EconoPromptMode,
  type EconoRiskHandoffPayload,
  type EconoTabId,
} from '../modules/econophysics/econoUiTypes.ts';
import { OverviewAndDistributionView } from '../modules/econophysics/OverviewAndDistributionView.tsx';
import { ScalingAndComplexityView } from '../modules/econophysics/ScalingAndComplexityView.tsx';
import { CorrelationRmtNetworkView } from '../modules/econophysics/CorrelationRmtNetworkView.tsx';
import {
  MicrostructureAndAbmView,
  RegimeAndInstabilityView,
} from '../modules/econophysics/RegimeMicrostructureAbmView.tsx';
import {
  ArchitectureGovernanceView,
  ReportAndAiResearchView,
} from '../modules/econophysics/ResearchAiAndGovernanceView.tsx';

const FALLBACK_ABM_PARAMS: EconoAbmParams = {
  steps: 240,
  seed: 42,
  initialPrice: 5000,
  fundamentalValue: 5000,
  fundamentalistWeight: 0.25,
  chartistWeight: 0.22,
  noiseTraderWeight: 0.2,
  liquidityProviderWeight: 0.13,
  institutionalWeight: 0.1,
  marketMakerWeight: 0.1,
  transactionCostBps: 18,
  liquidityDepth: 1.2,
  informationShockStd: 0.008,
  herdingIntensity: 0.45,
};

function isValidTab(raw?: string): raw is EconoTabId {
  return ECONO_TABS.some((t) => t.id === raw);
}

export default function EconophysicsPage() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { apiFetch, notify } = useTerminal();

  const activeTab: EconoTabId = isValidTab(tab) ? tab : 'overview-distribution';

  const [overview, setOverview] = useState<EconoOverviewResponse | null>(null);
  const [selectedTicker, setSelectedTicker] = useState<string>('BBCA');
  const [customTickerInput, setCustomTickerInput] = useState<string>('BBCA');
  const [returnType, setReturnType] = useState<EconoReturnType>('LOG');

  const [stockReport, setStockReport] = useState<EconoSingleStockReport | null>(null);
  const [stockLoading, setStockLoading] = useState<boolean>(false);

  const [universeSize, setUniverseSize] = useState<number>(14);
  const [corrMethod, setCorrMethod] = useState<EconoCorrMethod>('PEARSON');
  const [edgeThreshold, setEdgeThreshold] = useState<number>(0.35);
  const [rollingWindow, setRollingWindow] = useState<number>(45);
  const [networkResult, setNetworkResult] = useState<EconoCorrelationRmtNetworkResult | null>(null);
  const [networkLoading, setNetworkLoading] = useState<boolean>(false);

  const [abmParams, setAbmParams] = useState<EconoAbmParams>(FALLBACK_ABM_PARAMS);
  const [abmResult, setAbmResult] = useState<EconoAbmResult | null>(null);
  const [abmLoading, setAbmLoading] = useState<boolean>(false);

  const [handoff, setHandoff] = useState<EconoRiskHandoffPayload | null>(null);
  const [aiResult, setAiResult] = useState<EconoAiResearchResponse | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiFetch<EconoOverviewResponse>('/api/econophysics/overview');
      setOverview(data);
      if (data.defaultAbmParams) {
        setAbmParams((prev) => (prev === FALLBACK_ABM_PARAMS ? data.defaultAbmParams : prev));
      }
      return data;
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat ringkasan Econophysics.');
      return null;
    }
  }, [apiFetch, notify]);

  const runStockAnalysis = useCallback(
    async (ticker: string, retType: EconoReturnType) => {
      const clean = ticker.trim().toUpperCase().replace(/\.JK$/i, '');
      if (!clean) return;
      setStockLoading(true);
      try {
        const res = await apiFetch<EconoSingleStockReport>('/api/econophysics/analyze-stock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker: clean, returnType: retType }),
        });
        setStockReport(res);
        setSelectedTicker(res.audit.ticker);
        setCustomTickerInput(res.audit.ticker);
        setHandoff(null);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal menganalisis saham.');
      } finally {
        setStockLoading(false);
      }
    },
    [apiFetch, notify]
  );

  const runNetworkRmt = useCallback(async () => {
    setNetworkLoading(true);
    try {
      const res = await apiFetch<EconoCorrelationRmtNetworkResult>('/api/econophysics/network-rmt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universeSize,
          corrMethod,
          edgeThreshold,
          rollingWindow,
          returnType,
        }),
      });
      setNetworkResult(res);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menjalankan analisis RMT & jaringan.');
    } finally {
      setNetworkLoading(false);
    }
  }, [apiFetch, notify, universeSize, corrMethod, edgeThreshold, rollingWindow, returnType]);

  const runAbm = useCallback(async () => {
    setAbmLoading(true);
    try {
      const res = await apiFetch<EconoAbmResult>('/api/econophysics/abm-simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(abmParams),
      });
      setAbmResult(res);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menjalankan simulasi ABM.');
    } finally {
      setAbmLoading(false);
    }
  }, [apiFetch, notify, abmParams]);

  const evaluateObi = useCallback(
    async (bidDepth: number, askDepth: number): Promise<EconoObiResult | null> => {
      try {
        return await apiFetch<EconoObiResult>('/api/econophysics/obi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bidDepth, askDepth }),
        });
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal menghitung OBI.');
        return null;
      }
    },
    [apiFetch, notify]
  );

  const fetchHandoff = useCallback(async () => {
    if (!selectedTicker) return;
    try {
      const res = await apiFetch<EconoRiskHandoffPayload>(
        `/api/econophysics/handoff/${encodeURIComponent(selectedTicker)}`
      );
      setHandoff(res);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat payload handoff.');
    }
  }, [apiFetch, notify, selectedTicker]);

  const runAiResearch = useCallback(
    async (mode: EconoPromptMode, customQuestion: string) => {
      if (!selectedTicker) return;
      setAiLoading(true);
      try {
        const res = await apiFetch<EconoAiResearchResponse>('/api/econophysics/ai-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            ticker: selectedTicker,
            customQuestion: customQuestion.trim() || undefined,
          }),
        });
        setAiResult(res);
        void loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal menjalankan AI Econophysics Analyst.');
      } finally {
        setAiLoading(false);
      }
    },
    [apiFetch, notify, selectedTicker, loadOverview]
  );

  const registerExperiment = useCallback(
    async (payload: {
      hypothesis: string;
      tickerUniverse: string[];
      method: string;
      dateRange: string;
      parameterSet: Record<string, string | number | boolean>;
      resultMetrics: Record<string, string | number | boolean | null>;
      limitations: string[];
      randomSeed: number | null;
      datasetVersion?: string;
      status: 'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE';
    }): Promise<boolean> => {
      try {
        await apiFetch('/api/econophysics/experiments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        notify('success', 'Eksperimen riset berhasil diregistrasikan dengan metadata reproduksibilitas.');
        await loadOverview();
        return true;
      } catch (err) {
        notify(
          'error',
          err instanceof Error
            ? err.message
            : 'Gagal mendaftarkan eksperimen (pastikan Anda sudah masuk sesi akun).'
        );
        return false;
      }
    },
    [apiFetch, notify, loadOverview]
  );

  // Initial load: overview + default liquid stock
  useEffect(() => {
    let active = true;
    void (async () => {
      const ov = await loadOverview();
      if (!active) return;
      const defaultTicker = ov?.topLiquidTickers?.[0]?.ticker || 'BBCA';
      await runStockAnalysis(defaultTicker, 'LOG');
    })();
    return () => {
      active = false;
    };
  }, [loadOverview, runStockAnalysis]);

  // Auto-load RMT/Network when switching to network or regime tabs if not yet loaded
  useEffect(() => {
    if (
      (activeTab === 'correlation-network' || activeTab === 'regime-instability') &&
      !networkResult &&
      !networkLoading
    ) {
      void runNetworkRmt();
    }
  }, [activeTab, networkResult, networkLoading, runNetworkRmt]);

  // Auto-load ABM once when entering microstructure-abm tab
  useEffect(() => {
    if (activeTab === 'microstructure-abm' && !abmResult && !abmLoading) {
      void runAbm();
    }
  }, [activeTab, abmResult, abmLoading, runAbm]);

  const handleSelectTab = (nextTab: EconoTabId) => {
    navigate(`/econophysics/${nextTab}`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Econophysics Intelligence — Laboratorium Kompleksitas Saham BEI"
        subtitle="Modul riset khusus saham tercatat bursa (BEI) · Mode RESEARCH_ONLY · Pemisahan penuh dari Algorithmic Trading (tanpa sinyal BUY/SELL otomatis)."
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Pilih saham BEI likuid"
              value={selectedTicker}
              onChange={(e) => {
                const tk = e.target.value;
                setSelectedTicker(tk);
                setCustomTickerInput(tk);
                void runStockAnalysis(tk, returnType);
              }}
              className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] font-mono font-semibold"
            >
              {(overview?.topLiquidTickers ?? []).map((s) => (
                <option key={s.ticker} value={s.ticker}>
                  {s.ticker} — {s.name.slice(0, 22)}
                </option>
              ))}
              {(!overview || overview.topLiquidTickers.length === 0) && (
                <option value="BBCA">BBCA</option>
              )}
            </select>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runStockAnalysis(customTickerInput, returnType);
              }}
              className="flex items-center gap-1"
            >
              <input
                type="text"
                value={customTickerInput}
                onChange={(e) => setCustomTickerInput(e.target.value.toUpperCase())}
                placeholder="Ticker BEI"
                aria-label="Input ticker saham BEI"
                className="w-24 h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono uppercase"
              />
              <select
                aria-label="Tipe Return"
                value={returnType}
                onChange={(e) => {
                  const next = e.target.value as EconoReturnType;
                  setReturnType(next);
                  void runStockAnalysis(selectedTicker, next);
                }}
                className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] font-mono"
              >
                <option value="LOG">Log Return</option>
                <option value="SIMPLE">Simple Return</option>
              </select>
              <button
                type="submit"
                disabled={stockLoading}
                className="wt-btn-primary !h-8 !px-3 text-xs disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${stockLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{stockLoading ? 'Analisis...' : 'Analisis'}</span>
              </button>
            </form>
          </div>
        }
      />

      {/* Scientific Metadata & Boundary Strip (Zero-pill inline metadata) */}
      <div className="px-3 py-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--wt-muted)]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-[var(--wt-text)] font-semibold">
            <Atom className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#38BDF8]" aria-hidden="true" />
            <span>RESEARCH_ONLY</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>Cakupan: Saham BEI (Tolak Kripto/Forex/Komoditas)</span>
          <span aria-hidden="true">·</span>
          <span>Auto BUY/SELL: DISABLED</span>
          <span aria-hidden="true">·</span>
          <span>Order Book L2: NOT AVAILABLE</span>
        </div>
        {stockReport && (
          <div className="tabular-nums">
            {stockReport.audit.ticker} · {stockReport.audit.dataStatus} · {stockReport.datasetVersion}
          </div>
        )}
      </div>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--wt-border)] pb-2">
        {ECONO_TABS.map((t) => {
          const isActive = t.id === activeTab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelectTab(t.id)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                isActive
                  ? 'bg-[#0284C7] text-white'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Active View */}
      {activeTab === 'overview-distribution' && (
        <OverviewAndDistributionView
          overview={overview}
          report={stockReport}
          loading={stockLoading}
        />
      )}

      {activeTab === 'scaling-complexity' && (
        <ScalingAndComplexityView report={stockReport} />
      )}

      {activeTab === 'correlation-network' && (
        <CorrelationRmtNetworkView
          result={networkResult}
          loading={networkLoading}
          universeSize={universeSize}
          corrMethod={corrMethod}
          edgeThreshold={edgeThreshold}
          rollingWindow={rollingWindow}
          onChangeParams={(next) => {
            if (next.universeSize !== undefined) setUniverseSize(next.universeSize);
            if (next.corrMethod !== undefined) setCorrMethod(next.corrMethod);
            if (next.edgeThreshold !== undefined) setEdgeThreshold(next.edgeThreshold);
            if (next.rollingWindow !== undefined) setRollingWindow(next.rollingWindow);
          }}
          onRun={() => void runNetworkRmt()}
        />
      )}

      {activeTab === 'regime-instability' && (
        <RegimeAndInstabilityView
          report={stockReport}
          networkResult={networkResult}
          onRunNetwork={() => void runNetworkRmt()}
          networkLoading={networkLoading}
        />
      )}

      {activeTab === 'microstructure-abm' && (
        <MicrostructureAndAbmView
          report={stockReport}
          abmParams={abmParams}
          abmResult={abmResult}
          abmLoading={abmLoading}
          onChangeAbmParams={(next) => setAbmParams((prev) => ({ ...prev, ...next }))}
          onRunAbm={() => void runAbm()}
          onEvaluateObi={evaluateObi}
        />
      )}

      {activeTab === 'report-ai' && (
        <ReportAndAiResearchView
          overview={overview}
          report={stockReport}
          handoff={handoff}
          aiResult={aiResult}
          aiLoading={aiLoading}
          onRunAi={(mode, q) => void runAiResearch(mode, q)}
          onFetchHandoff={() => void fetchHandoff()}
        />
      )}

      {activeTab === 'governance-architecture' && (
        <ArchitectureGovernanceView
          overview={overview}
          report={stockReport}
          onRegisterExperiment={registerExperiment}
        />
      )}
    </div>
  );
}
