import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Info,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import {
  useActiveModuleInsightOverride,
  type StrategicInsightTone,
} from '../../context/ModuleInsightContext.tsx';
import { resolveModuleBrief } from '../../data/moduleBriefCatalog.ts';

const COLLAPSE_STORAGE_KEY = 'wealthrio_module_brief_collapsed';

function getToneClasses(tone: StrategicInsightTone) {
  switch (tone) {
    case 'positive':
      return {
        badge:
          'bg-[var(--wt-legend-live-bg)] text-[var(--wt-legend-live)] border-[var(--wt-legend-live-border)]',
        accent: 'border-l-[var(--wt-positive)]',
        icon: CheckCircle2,
      };
    case 'warning':
      return {
        badge:
          'bg-[var(--wt-legend-benchmark-bg)] text-[var(--wt-legend-benchmark)] border-[var(--wt-legend-benchmark-border)]',
        accent: 'border-l-[var(--wt-warning)]',
        icon: AlertTriangle,
      };
    case 'negative':
      return {
        badge:
          'bg-[var(--wt-legend-risk-bg)] text-[var(--wt-legend-risk)] border-[var(--wt-legend-risk-border)]',
        accent: 'border-l-[var(--wt-negative)]',
        icon: ShieldAlert,
      };
    default:
      return {
        badge:
          'bg-[var(--wt-legend-assumption-bg)] text-[var(--wt-legend-assumption)] border-[var(--wt-legend-assumption-border)]',
        accent: 'border-l-[var(--wt-blue)]',
        icon: Sparkles,
      };
  }
}

export const ModuleBriefAndInsightBar = React.memo(function ModuleBriefAndInsightBar() {
  const location = useLocation();
  const {
    stocks,
    overview,
    activePortfolio,
    portfolios,
    watchlists,
    alerts,
    theses,
    notes,
    settings,
  } = useTerminal();
  const overrideInsight = useActiveModuleInsightOverride();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const stored = window.localStorage.getItem(COLLAPSE_STORAGE_KEY);
      return stored === null ? true : stored === '1';
    } catch {
      return true;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const brief = useMemo(() => resolveModuleBrief(location.pathname), [location.pathname]);

  const computedInsight = useMemo(() => {
    if (overrideInsight) return overrideInsight;
    return brief.buildStrategicInsight({
      pathname: location.pathname,
      stocks,
      overview,
      activePortfolio,
      portfolios,
      watchlists,
      alertsCount: alerts.filter((a) => a.isActive).length,
      theses,
      notes,
      settings,
    });
  }, [
    overrideInsight,
    brief,
    location.pathname,
    stocks,
    overview,
    activePortfolio,
    portfolios,
    watchlists,
    alerts,
    theses,
    notes,
    settings,
  ]);

  const toneStyle = getToneClasses(computedInsight.tone);
  const ToneIcon = toneStyle.icon;

  return (
    <section
      aria-label={`Fungsi dan Strategic Insight ${brief.title}`}
      data-testid="module-brief-insight-bar"
      className="print:hidden wt-glass overflow-hidden"
    >
      {/* Compact Header Strip */}
      <div
        className={`px-3 py-1.5 bg-[var(--wt-elevated)]/40 flex flex-wrap items-center justify-between gap-1.5 ${
          !collapsed ? 'border-b border-[var(--wt-border)]/80' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--wt-text)]">
            <Info className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0" />
            <span className="truncate">{brief.title}</span>
          </span>
          <span className="text-[var(--wt-border-strong)]" aria-hidden="true">·</span>
          <span
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border text-[9.5px] font-semibold whitespace-nowrap ${toneStyle.badge}`}
          >
            <ToneIcon className="w-2.5 h-2.5 shrink-0" />
            <span>{computedInsight.verdictBadge}</span>
          </span>
          {collapsed && (
            <span className="hidden md:inline text-[11px] text-[var(--wt-muted)] truncate max-w-[540px]">
              · {computedInsight.headline}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-blue-text)] transition-colors shrink-0 whitespace-nowrap"
        >
          <span>{collapsed ? 'Panduan & Insight' : 'Ringkas'}</span>
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--wt-border)]/80">
          {/* Left: Fungsi Modul Ringkas & To The Point */}
          <div className="lg:col-span-5 p-2.5 lg:p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
              <Info className="w-3 h-3 text-[var(--wt-blue-text)] shrink-0" />
              <span>Fungsi Modul (Ringkas)</span>
            </div>
            <p className="text-[11.5px] text-[var(--wt-text)] leading-snug">{brief.fungsiSingkat}</p>
            <p className="text-[11px] text-[var(--wt-muted)] leading-snug">
              <strong className="text-[var(--wt-text)]">Kapan dipakai:</strong> {brief.cocokUntuk}
            </p>
            <details className="group pt-0.5">
              <summary className="cursor-pointer list-none inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue-text)] hover:underline select-none">
                <span>Cara pakai cepat (3 langkah)</span>
                <ChevronDown className="w-3 h-3 transition-transform group-open:rotate-180" />
              </summary>
              <ol className="mt-1 space-y-0.5 pl-4 list-decimal text-[10.5px] text-[var(--wt-muted)] leading-snug">
                {brief.langkahCepat.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </details>
          </div>

          {/* Right: Ringkasan, Strategic Insight & Rekomendasi Tindakan */}
          <div className="lg:col-span-7 p-2.5 lg:p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                <Lightbulb className="w-3 h-3 text-[var(--wt-warning)] shrink-0" />
                <span>Ringkasan, Kesimpulan &amp; Strategic Insight</span>
              </div>
              {computedInsight.actionLink && (
                <Link
                  to={computedInsight.actionLink.to}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] hover:opacity-90 transition-opacity"
                >
                  <span>{computedInsight.actionLink.label}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </div>

            <div className="text-xs font-semibold text-[var(--wt-text)] leading-snug">
              {computedInsight.headline}
            </div>
            <p className="text-[11px] text-[var(--wt-muted)] leading-snug">{computedInsight.summary}</p>

            {/* Rekomendasi Tindakan — Explicit Actionable Box on Every Module */}
            <div className="rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/65 p-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--wt-blue)]">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Rekomendasi Tindakan</span>
                </span>
                <span className="text-[10px] font-mono text-[var(--wt-muted)]">
                  {Math.max(1, computedInsight.actionPoints.length)} Langkah Prioritas
                </span>
              </div>
              <ol className="space-y-1">
                {(computedInsight.actionPoints.length > 0
                  ? computedInsight.actionPoints
                  : [brief.langkahCepat[0], brief.langkahCepat[1]]
                ).map((pt, i) => (
                  <li key={i} className="flex items-start gap-2 text-[11px] text-[var(--wt-text)] leading-snug">
                    <span
                      className="mt-0.5 inline-flex items-center justify-center w-3.5 h-3.5 rounded-full bg-[var(--wt-blue-fill)] text-white text-[9px] font-bold shrink-0"
                      aria-hidden="true"
                    >
                      {i + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </section>
  );
});
