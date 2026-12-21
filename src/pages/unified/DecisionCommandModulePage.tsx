import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { IssuerIntelligenceFeedPanel } from '../../components/unified/IssuerIntelligenceFeedPanel.tsx';
import { DecisionIntelligencePage } from '../DecisionIntelligencePage.tsx';
import { DecisionBehaviorAnalyticsPage } from '../DecisionBehaviorAnalyticsPage.tsx';
import { InvestmentIntelligenceIntegrationHubPage } from '../InvestmentIntelligenceIntegrationHubPage.tsx';
import { DigitalTwinPage } from '../phase3/DigitalTwinPage.tsx';
import { KnowledgeGraphPage } from '../phase3/KnowledgeGraphPage.tsx';
import { ResearchAssistantPage } from '../phase3/ResearchAssistantPage.tsx';
import { RiskSurveillancePage } from '../phase3/RiskSurveillancePage.tsx';
import { LearningAndOrchestrationPage } from '../phase3/LearningAndOrchestrationPage.tsx';
import { JournalPage, ReportsPage } from '../WorkspaceToolsPages.tsx';

const MODULE_06 = UNIFIED_MODULES[5];

export function DecisionCommandModulePage({ initialTab }: { initialTab?: string } = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<string>(initialTab || paramTab || 'decision-hub');

  useEffect(() => {
    if (initialTab || paramTab) {
      setActiveTab(initialTab || paramTab || 'decision-hub');
    }
  }, [initialTab, paramTab]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    navigate(nextTab === 'decision-hub' ? '/decision-command' : `/decision-command/${nextTab}`);
  };

  return (
    <ModuleWorkspaceShell module={MODULE_06} activeTab={activeTab} onSelectTab={handleTabChange}>
      {activeTab === 'decision-hub' && (
        <div className="space-y-3">
          <DecisionIntelligencePage />
          <StockOpportunityPanel perspective="DECISION_CONVICTION" limit={6} compact />
          <IssuerIntelligenceFeedPanel
            title="Katalis & Keterbukaan Emiten Pendukung Keputusan"
            subtitle="Sinyal berita, aksi korporasi, dan narasi manajemen untuk memvalidasi keputusan komite investasi."
            limit={6}
            compact
            sourceLabel="Komando Keputusan"
          />
        </div>
      )}

      {activeTab === 'integration-hub' && <InvestmentIntelligenceIntegrationHubPage />}
      {activeTab === 'behavioral-analytics' && <DecisionBehaviorAnalyticsPage />}
      {activeTab === 'digital-twin' && <DigitalTwinPage />}
      {activeTab === 'knowledge-graph' && <KnowledgeGraphPage />}

      {activeTab === 'research-assistant' && (
        <div className="space-y-3">
          <div className="wt-glass rounded-xl border border-[var(--wt-blue-fill)]/40 bg-[var(--wt-blue-fill)]/5 px-3.5 py-2.5 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0 mt-0.5" />
            <div className="text-[11.5px] text-[var(--wt-muted)] leading-snug">
              <strong className="text-[var(--wt-text)]">AI Governance Guardrail (Read-Only Orchestrator):</strong>{' '}
              Asisten Riset AI hanya bertugas menyintesis bukti, narasi fundamental, dan anomali yang ada di repositori.
              AI <strong>tidak dapat</strong> mengubah asumsi model valuasi secara diam-diam, mengeksekusi transaksi portofolio, maupun memberikan persetujuan keputusan otomatis.
            </div>
          </div>
          <ResearchAssistantPage />
        </div>
      )}

      {activeTab === 'risk-surveillance' && <RiskSurveillancePage />}
      {activeTab === 'learning-feedback' && <LearningAndOrchestrationPage />}
      {activeTab === 'journal' && <JournalPage />}
      {activeTab === 'reports' && <ReportsPage />}
    </ModuleWorkspaceShell>
  );
}
