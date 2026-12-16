import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { AlgoTradingPage } from '../AlgoTradingPage.tsx';

const MODULE_08 = UNIFIED_MODULES[7];
const DEFAULT_TAB = MODULE_08.subTabs[0].id;

export function AutonomousTradingModulePage({ basePath }: { basePath?: string } = {}) {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const [pendingProposalsCount, setPendingProposalsCount] = useState(0);
  const routeBase = basePath ?? MODULE_08.basePath;
  const activeTab = MODULE_08.subTabs.find((item) => item.id === tab)?.id ?? DEFAULT_TAB;

  const handleTabChange = useCallback(
    (nextTab: string) => {
      navigate(nextTab === DEFAULT_TAB ? routeBase : `${routeBase}/${nextTab}`);
    },
    [navigate, routeBase]
  );

  return (
    <ModuleWorkspaceShell
      module={MODULE_08}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      tabBadges={
        pendingProposalsCount > 0 ? { 'paper-approval': pendingProposalsCount } : undefined
      }
    >
      <AlgoTradingPage
        basePath={routeBase}
        activeTabOverride={activeTab}
        showTabNavigation={false}
        onPendingProposalsCountChange={setPendingProposalsCount}
      />
    </ModuleWorkspaceShell>
  );
}
