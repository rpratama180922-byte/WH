import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { UnifiedModuleSpec } from '../../lib/core/platformArchitecture.ts';
import { KnowledgeDrawerModal } from './KnowledgeDrawerModal.tsx';

export function ModuleWorkspaceShell({
  module,
  activeTab,
  onSelectTab,
  tabBadges,
  rightToolbar,
  children,
}: {
  module: UnifiedModuleSpec;
  activeTab: string;
  onSelectTab: (tabId: string) => void;
  tabBadges?: Record<string, string | number>;
  rightToolbar?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);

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
              onClick={() => setKnowledgeOpen(true)}
              className="wt-btn-secondary"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
              <span>Knowledge &amp; Metodologi</span>
            </button>
          </div>
        </div>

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
    </div>
  );
}
