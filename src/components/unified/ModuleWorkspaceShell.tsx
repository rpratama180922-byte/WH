import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Database, Layers, Presentation, Sparkles, Wifi, WifiOff } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import type { UnifiedModuleSpec } from '../../lib/core/platformArchitecture.ts';
import { KnowledgeDrawerModal } from './KnowledgeDrawerModal.tsx';
import { DeckGeneratorModal } from './DeckGeneratorModal.tsx';
import { MOTION_EASE, MOTION_SPRINGS } from '../ui/MotionPrimitives.tsx';
import type { DeckContextInput } from '../../lib/deckIntelligence/types.ts';

export type DeckContext = Partial<DeckContextInput>;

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
  deckContext?: Partial<DeckContextInput>;
  children: React.ReactNode;
}) {
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [deviceOnline, setDeviceOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const { overview, uiPreferences, updateUiPreferences } = useTerminal();
  const workspaceMode = uiPreferences.interface.workspaceMode ?? 'ESSENTIAL';
  const isProMode = workspaceMode === 'PRO';

  const toggleWorkspaceMode = () => {
    void updateUiPreferences((prev) => ({
      ...prev,
      interface: {
        ...prev.interface,
        workspaceMode: prev.interface.workspaceMode === 'PRO' ? 'ESSENTIAL' : 'PRO',
      },
    }));
  };

  const proSubTabsCount = module.subTabs.filter((t) => t.tier === 'PRO').length;
  const visibleSubTabs = isProMode
    ? module.subTabs
    : module.subTabs.filter((t) => t.tier !== 'PRO' || t.id === activeTab);

  const resolvedDeckContext: DeckContextInput = {
    moduleId: module.id,
    moduleTitle: module.title,
    activeTab,
    activeTabLabel: module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab,
    subject: deckContext?.subject || module.subTabs.find((t) => t.id === activeTab)?.label || module.title,
    summary: deckContext?.summary || module.description,
    metrics: deckContext?.metrics ?? [
      { label: 'Modul', value: `${module.code} — ${module.title}`, source: 'Arsitektur platform WealthRio' },
      { label: 'Tab Aktif', value: module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab, source: 'Ruang kerja aktif' },
      { label: 'Tanggal Snapshot Pasar', value: overview?.freshness?.latestDate ?? 'DATA BELUM TERSEDIA', source: 'Snapshot pasar lokal' },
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
    <div className="space-y-2.5 lg:space-y-3 min-w-0">
      <div className="wt-glass overflow-hidden">
        <div className="px-3.5 lg:px-4 py-2 lg:py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-[var(--wt-border)]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--wt-blue-text)]">
                Modul {module.code}
              </span>
              <span className="text-[var(--wt-border-strong)]" aria-hidden="true">·</span>
              <h1 className="font-heading text-[16px] sm:text-[18px] lg:text-[18px] font-bold tracking-[-0.02em] text-[var(--wt-text)] leading-tight">
                {module.title}
              </h1>
              {marketFreshness?.latestDate && !isProMode && (
                <span className="hidden xl:inline-flex items-center gap-1 ml-1 px-1.5 py-0.5 rounded bg-[var(--wt-elevated)] font-mono tabular-nums text-[10px] text-[var(--wt-muted)]">
                  Snapshot {marketFreshness.latestDate}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--wt-muted)] leading-snug max-w-4xl">{module.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {rightToolbar}
            <button
              type="button"
              onClick={() => setDeckOpen(true)}
              className="wt-btn-secondary lg:!h-7 lg:!px-2.5 lg:text-[11px]"
              data-testid="generate-deck-button"
            >
              <Presentation className="w-3.5 h-3.5 text-[var(--wt-gold-500)]" />
              <span>Buat Dek Riset Investasi</span>
            </button>
            <button
              type="button"
              onClick={() => setKnowledgeOpen(true)}
              className="wt-btn-secondary lg:!h-7 lg:!px-2.5 lg:text-[11px]"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
              <span>Pengetahuan &amp; Metodologi</span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
        {isProMode && (
          <motion.section
            key="pro-offline-strip"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: MOTION_EASE }}
            aria-label={`Ketersediaan offline dan status data ${module.title}`}
            className="overflow-hidden border-b border-[var(--wt-border)] bg-[var(--wt-surface)]/35"
          >
            <div className="px-3.5 lg:px-4 py-1.5 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start xl:items-center gap-x-4 gap-y-1 text-[10.5px]">
            <div className="flex items-start gap-1.5 text-[var(--wt-muted)] min-w-0">
              <Database className="w-3 h-3 mt-0.5 shrink-0 text-[var(--wt-positive)]" />
              <span className="xl:truncate" title={`Tersedia offline: ${module.offlineCapabilities.join(' · ')}`}>
                <strong className="text-[var(--wt-text)]">Offline:</strong>{' '}
                {module.offlineCapabilities.join(' · ')}
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-[var(--wt-muted)] min-w-0">
              {deviceOnline ? (
                <Wifi className="w-3 h-3 mt-0.5 shrink-0 text-[var(--wt-blue-text)]" />
              ) : (
                <WifiOff className="w-3 h-3 mt-0.5 shrink-0 text-[var(--wt-warning)]" />
              )}
              <span
                className="xl:truncate"
                title={`${deviceOnline ? 'Perlu koneksi/provider:' : 'Offline — tidak tersedia:'} ${module.onlineOnlyActions.join(' · ')}`}
              >
                <strong className="text-[var(--wt-text)]">
                  {deviceOnline ? 'Perlu koneksi:' : 'Tidak tersedia:'}
                </strong>{' '}
                {module.onlineOnlyActions.join(' · ')}
              </span>
            </div>
            <div className="text-[var(--wt-muted)] font-mono tabular-nums whitespace-nowrap xl:text-right" role="status" aria-live="polite">
              {marketFreshness?.latestDate
                ? `Snapshot ${marketFreshness.latestDate}${marketFreshness.isStale ? ` · stale ${marketFreshness.daysOld}h` : ''}`
                : 'Snapshot belum tersedia'}
              {marketFreshness?.lastSyncedAt ? ` · sync ${marketFreshness.lastSyncedAt}` : ''}
            </div>
            </div>
          </motion.section>
        )}
        </AnimatePresence>

        {(module.subTabs.length > 1 || proSubTabsCount > 0) && (
          <nav
            aria-label={`Sub-modul ${module.title}`}
            className="px-3 lg:px-4 py-1.5 bg-[var(--wt-elevated)]/45 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1 overflow-x-auto wt-no-scrollbar min-w-0">
              {visibleSubTabs.map((t) => {
                const active = t.id === activeTab;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.description}
                    onClick={() => onSelectTab(t.id)}
                    className={`relative px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1 wt-press ${
                      active
                        ? 'text-white'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`module-subtab-pill-${module.id}`}
                        transition={MOTION_SPRINGS.tab}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-md bg-[var(--wt-blue-fill)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                    {t.tier === 'PRO' && (
                      <span
                        className={`relative z-10 text-[9px] font-mono px-1 rounded ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-[var(--wt-blue)]/10 text-[var(--wt-blue-text)]'
                        }`}
                      >
                        Pro
                      </span>
                    )}
                    {tabBadges?.[t.id] !== undefined && (
                      <span className="relative z-10 ml-0.5 font-mono text-[10px] font-bold text-[var(--wt-warning)]">
                        ({tabBadges[t.id]})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {proSubTabsCount > 0 && (
              <button
                type="button"
                data-testid="workspace-mode-subtab-toggle"
                onClick={toggleWorkspaceMode}
                title={
                  isProMode
                    ? 'Sederhanakan tab ke Mode Ringkas (hanya fitur utama harian)'
                    : `Tampilkan ${proSubTabsCount} tab kuantitatif & analitik lanjutan (Mode Lanjutan)`
                }
                className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-medium border transition-colors whitespace-nowrap ${
                  isProMode
                    ? 'border-[var(--wt-blue)]/45 bg-[var(--wt-blue)]/10 text-[var(--wt-blue-text)]'
                    : 'border-[var(--wt-border-strong)] bg-[var(--wt-surface)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:border-[var(--wt-blue)]'
                }`}
              >
                {isProMode ? (
                  <>
                    <Layers className="w-3 h-3" />
                    <span>Ringkaskan Tab</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>Mode Lanjutan (+{proSubTabsCount})</span>
                  </>
                )}
              </button>
            )}
          </nav>
        )}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${module.id}:${activeTab}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: MOTION_EASE }}
          className="min-w-0"
        >
          {children}
        </motion.div>
      </AnimatePresence>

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
