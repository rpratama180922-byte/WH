import React, { useEffect, useState } from 'react';
import { BookOpen, Database, Presentation, Wifi, WifiOff } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import type { UnifiedModuleSpec } from '../../lib/core/platformArchitecture.ts';
import { KnowledgeDrawerModal } from './KnowledgeDrawerModal.tsx';
import { DeckGeneratorModal } from './DeckGeneratorModal.tsx';

export type DeckContext = {
  moduleId: string;
  moduleTitle: string;
  activeTab?: string;
  activeTabLabel?: string;
  subject?: string;
  summary?: string;
  metrics?: Array<{ label: string; value: string; source?: string; period?: string }>;
  findings?: string[];
  risks?: string[];
  recommendations?: string[];
  evidence?: Array<{ label: string; value: string; source: string; period?: string; url?: string }>;
};

export function ModuleWorkspaceShell({
  module,
  activeTab,
  onSelectTab,
  tabBadges,
  rightToolbar,
  deckContext,
  children,
}: {
  module: UnifiedModuleSpec;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  tabBadges?: Record<string, string | number>;
  rightToolbar?: React.ReactNode;
  deckContext?: Partial<DeckContext>;
  children: React.ReactNode;
}) {
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [deviceOnline, setDeviceOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const { overview } = useTerminal();

  const resolvedDeckContext: DeckContext = {
    moduleId: module.id,
    moduleTitle: module.title,
    activeTab,
    activeTabLabel: module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab,
    subject: deckContext?.subject || module.subTabs.find((t) => t.id === activeTab)?.label || module.title,
    summary: deckContext?.summary || module.description,
    metrics: deckContext?.metrics ?? [
      { label: 'Module', value: `${module.code} — ${module.title}`, source: 'WealthRio platform architecture' },
      { label: 'Active tab', value: module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab, source: 'Current workspace' },
      { label: 'Market snapshot date', value: overview?.freshness?.latestDate ?? 'INSUFFICIENT DATA', source: 'Local market snapshot' },
    ],
    findings: deckContext?.findings,
    risks: deckContext?.risks ?? module.onlineOnlyActions.map((x) => `Keterbatasan: ${x}`),
    recommendations: deckContext?.recommendations,
    evidence: deckContext?.evidence,
    ...deckContext,
  };

  useEffect(() => {
    const updateDeviceNetworkStatus = () => setDeviceOnline(navigator.onLine);
    window.addEventListener('online', updateDeviceNetworkStatus);
    window.addEventListener('offline', updateDeviceNetworkStatus);
    return () => {
      window.removeEventListener('online', updateDeviceNetworkStatus);
      window.removeEventListener('offline', updateDeviceNetworkStatus);
    };
  }, []);

  const marketFreshness = overview?.freshness;

  return (
    <div className="space-y-4 min-w-0">
      <div className="wt-glass overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--wt-border)]">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--wt-blue-text)]">
                Modul {module.code}
              </span>
              <span className="text-[var(--wt-border-strong)]" aria-hidden="true">·</span>
              <h1 className="font-heading text-[18px] sm:text-[21px] lg:text-[23px] font-bold tracking-[-0.025em] text-[var(--wt-text)]">
                {module.title}
              </h1>
            </div>
            <p className="text-xs text-[var(--wt-muted)] leading-snug max-w-4xl">{module.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {rightToolbar}
            <button
              type="button"
              onClick={() => setDeckOpen(true)}
              className="wt-btn-secondary"
              data-testid="generate-deck-button"
            >
              <Presentation className="w-3.5 h-3.5 text-[var(--wt-gold-500)]" />
              <span>Generate Investment Research Deck</span>
            </button>
            <button
              type="button"
              onClick={() => setKnowledgeOpen(true)}
              className="wt-btn-secondary"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
              <span>Knowledge &amp; Metodologi</span>
            </button>
          </div>
        </div>

        <section
          aria-label={`Ketersediaan offline dan status data ${module.title}`}
          className="px-4 sm:px-5 py-2.5 border-b border-[var(--wt-border)] bg-[var(--wt-surface)]/35 space-y-1.5 text-[11px]"
        >
          <div className="flex items-start gap-2 text-[var(--wt-muted)]">
            <Database className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--wt-positive)]" />
            <span>
              <strong className="text-[var(--wt-text)]">Tersedia offline:</strong>{' '}
              {module.offlineCapabilities.join(' · ')}
            </span>
          </div>
          <div className="flex items-start gap-2 text-[var(--wt-muted)]">
            {deviceOnline ? (
              <Wifi className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--wt-blue-text)]" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--wt-warning)]" />
            )}
            <span>
              <strong className="text-[var(--wt-text)]">
                {deviceOnline ? 'Perlu koneksi/provider:' : 'Offline — tidak tersedia:'}
              </strong>{' '}
              {module.onlineOnlyActions.join(' · ')}
              {deviceOnline && <span> (indikator jaringan perangkat tidak menjamin provider tersedia)</span>}
            </span>
          </div>
          <div className="pl-5 text-[var(--wt-muted)]" role="status" aria-live="polite">
            {marketFreshness?.latestDate
              ? `Snapshot pasar lokal sampai ${marketFreshness.latestDate}${marketFreshness.isStale ? ` · stale ${marketFreshness.daysOld} hari` : ''}`
              : 'Snapshot pasar lokal belum tersedia'}
            {marketFreshness?.lastSyncedAt ? ` · sinkron terakhir ${marketFreshness.lastSyncedAt}` : ''}
          </div>
        </section>

        {module.subTabs.length > 1 && (
          <nav
            aria-label={`Sub-modul ${module.title}`}
            className="px-3.5 sm:px-5 py-2 bg-[var(--wt-elevated)]/45 flex items-center gap-1.5 overflow-x-auto wt-no-scrollbar"
          >
            {module.subTabs.map((t) => {
              const active = t.id === activeTab;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={t.description}
                  onClick={() => onSelectTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--wt-blue-fill)] text-white shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]'
                  }`}
                >
                  {t.label}
                  {tabBadges?.[t.id] !== undefined && (
                    <span className="ml-1 font-mono text-[10px] font-bold text-[var(--wt-warning)]">
                      ({tabBadges[t.id]})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="min-w-0">{children}</div>

      <KnowledgeDrawerModal
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        activeModuleId={module.id}
      />
      <DeckGeneratorModal
        open={deckOpen}
        onClose={() => setDeckOpen(false)}
        module={module}
        activeTab={activeTab}
        deckContext={resolvedDeckContext}
      />
    </div>
  );
}
