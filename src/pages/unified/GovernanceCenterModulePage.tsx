import React, { Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { lazyWithRetry } from '../../lib/lazyWithRetry.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { DataEligibilityGateBanner } from '../../components/unified/StockOpportunityPanel.tsx';
import { TableSkeleton } from '../../components/ui/TerminalPrimitives.tsx';

const DataIntelligenceCenterPage = lazyWithRetry(() =>
  import('../DataIntelligenceCenterPage.tsx').then((m) => ({ default: m.DataIntelligenceCenterPage }))
);
const DataCenterPage = lazyWithRetry(() =>
  import('../WorkspaceToolsPages.tsx').then((m) => ({ default: m.DataCenterPage }))
);
const SettingsPage = lazyWithRetry(() =>
  import('../WorkspaceToolsPages.tsx').then((m) => ({ default: m.SettingsPage }))
);
const ModelRegistryPage = lazyWithRetry(() =>
  import('../phase3/ModelRegistryPage.tsx').then((m) => ({ default: m.ModelRegistryPage }))
);
const SystemAuditEnginePage = lazyWithRetry(() =>
  import('../SystemAuditEnginePage.tsx').then((m) => ({ default: m.SystemAuditEnginePage }))
);
const SystemAtlasPage = lazyWithRetry(() =>
  import('../SystemAtlasPage.tsx').then((m) => ({ default: m.SystemAtlasPage }))
);
const ArchitectureAndWorkflowsPage = lazyWithRetry(() =>
  import('../ArchitectureAndWorkflowsPage.tsx').then((m) => ({ default: m.ArchitectureAndWorkflowsPage }))
);
const LearningHubPage = lazyWithRetry(() =>
  import('../LearningHubPage.tsx').then((m) => ({ default: m.LearningHubPage }))
);
const AcademicResearchLabPage = lazyWithRetry(() =>
  import('../AcademicResearchLabPage.tsx').then((m) => ({ default: m.AcademicResearchLabPage }))
);
const VisualLegendCenterPage = lazyWithRetry(() =>
  import('../VisualLegendCenterPage.tsx').then((m) => ({ default: m.VisualLegendCenterPage }))
);
const TheoryLearningHubPage = lazyWithRetry(() =>
  import('../TheoryLearningHubPage.tsx').then((m) => ({ default: m.TheoryLearningHubPage }))
);

const MODULE_07 = UNIFIED_MODULES[6];

type KnowledgeSubTab = 'learning' | 'academy' | 'visual-legend' | 'theories';

export function GovernanceCenterModulePage({
  initialTab,
  initialKnowledgeSub,
}: {
  initialTab?: string;
  initialKnowledgeSub?: KnowledgeSubTab;
} = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<string>(initialTab || paramTab || 'data-intelligence');
  const urlSub = searchParams.get('sub') as KnowledgeSubTab | null;
  const [knowledgeSub, setKnowledgeSub] = useState<KnowledgeSubTab>(
    initialKnowledgeSub || urlSub || 'learning'
  );

  useEffect(() => {
    if (initialTab || paramTab) {
      setActiveTab(initialTab || paramTab || 'data-intelligence');
    }
  }, [initialTab, paramTab]);

  useEffect(() => {
    if (initialKnowledgeSub) {
      setKnowledgeSub(initialKnowledgeSub);
    } else if (urlSub && ['learning', 'academy', 'visual-legend', 'theories'].includes(urlSub)) {
      setKnowledgeSub(urlSub);
    }
  }, [initialKnowledgeSub, urlSub]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    navigate(nextTab === 'data-intelligence' ? '/governance-center' : `/governance-center/${nextTab}`);
  };

  return (
    <ModuleWorkspaceShell module={MODULE_07} activeTab={activeTab} onSelectTab={handleTabChange}>
      <Suspense fallback={<TableSkeleton rows={6} cols={4} />}>
        {activeTab === 'data-intelligence' && (
          <div className="space-y-3">
            <DataEligibilityGateBanner />
            <DataIntelligenceCenterPage />
          </div>
        )}

        {activeTab === 'data-ops' && (
          <div className="space-y-3">
            <DataEligibilityGateBanner />
            <DataCenterPage />
          </div>
        )}

        {activeTab === 'model-registry' && <ModelRegistryPage />}
        {activeTab === 'system-audit' && <SystemAuditEnginePage />}
        {activeTab === 'system-atlas' && <SystemAtlasPage />}
        {activeTab === 'architecture' && <ArchitectureAndWorkflowsPage />}

        {activeTab === 'knowledge' && (
          <div className="space-y-3">
            <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-3 py-2 flex flex-wrap items-center gap-1.5">
              {[
                { id: 'theories' as const, label: 'Ensiklopedia 4.000 Teori' },
                { id: 'learning' as const, label: 'Buku Ajar Sistem WealthRio' },
                { id: 'academy' as const, label: 'Lab Akademik & Rumus Interaktif' },
                { id: 'visual-legend' as const, label: 'Legenda Visual & Provenance' },
              ].map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKnowledgeSub(k.id)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors ${
                    knowledgeSub === k.id
                      ? 'bg-[var(--wt-blue-fill)] text-white'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <Suspense fallback={<TableSkeleton rows={6} cols={4} />}>
              {knowledgeSub === 'theories' && <TheoryLearningHubPage embedded />}
              {knowledgeSub === 'learning' && <LearningHubPage />}
              {knowledgeSub === 'academy' && <AcademicResearchLabPage />}
              {knowledgeSub === 'visual-legend' && <VisualLegendCenterPage />}
            </Suspense>
          </div>
        )}

        {activeTab === 'settings' && <SettingsPage />}
      </Suspense>
    </ModuleWorkspaceShell>
  );
}
