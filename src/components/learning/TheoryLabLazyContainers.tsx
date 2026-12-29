import React, { Suspense, useEffect, useState } from 'react';

export interface LazyLabCommonProps {
  searchQuery: string;
  onOpenTheory: (theoryId: string) => void;
  onCreditQuiz: (theoryId: string, isOptimalOrPrudent: boolean) => void;
}

export interface LazyConceptMapProps {
  masteredSet: Set<string>;
  searchQuery: string;
  onOpenTheory: (theoryId: string) => void;
  onToggleTheoryMastered: (theoryId: string) => void;
  onLaunchTutor: (theoryId: string) => void;
  onOpenCaseStudy: (caseId: string) => void;
}

function LabLoadingFallback({ label }: { label: string }) {
  return (
    <div
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-6 space-y-2"
      role="status"
      aria-live="polite"
    >
      <div className="h-3.5 w-44 rounded bg-[var(--wt-elevated)] animate-pulse" />
      <p className="text-[12.5px] text-[var(--wt-muted)]">
        Memuat {label} secara bertahap…
      </p>
    </div>
  );
}

export function withLabSuspense(
  label: string,
  node: React.ReactNode
): React.ReactElement {
  return <Suspense fallback={<LabLoadingFallback label={label} />}>{node}</Suspense>;
}

// 1. Lab Fenomena Pasar
export const LazyPhenomenonLab = React.lazy(async () => {
  const [{ TheoryPhenomenonLabView }, lib] = await Promise.all([
    import('./TheoryPhenomenonLabView.tsx'),
    import('../../lib/theoryPhenomenonLab.ts'),
  ]);
  function PhenomenonLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadPhenomenonLabState());
    return (
      <TheoryPhenomenonLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.savePhenomenonLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => {
            const exp = prev.experiments[scenarioId];
            if (!exp) return prev;
            const next = {
              ...prev,
              experiments: {
                ...prev.experiments,
                [scenarioId]: { ...exp, playheadIndex, updatedAtIso: new Date().toISOString() },
              },
              updatedAtIso: new Date().toISOString(),
            };
            lib.savePhenomenonLabState(next);
            return next;
          })
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimal) => {
          setState((prev) => lib.recordPhenomenonDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimal);
        }}
        onUpdateSandboxParams={(scenarioId, patch) =>
          setState((prev) => lib.updatePhenomenonSandboxParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updatePhenomenonReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetPhenomenonScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: PhenomenonLabContainer };
});

// 2. Lab Pola & Bias
export const LazyPatternBiasLab = React.lazy(async () => {
  const [{ TheoryPatternBiasLabView }, lib] = await Promise.all([
    import('./TheoryPatternBiasLabView.tsx'),
    import('../../lib/theoryPatternBiasLab.ts'),
  ]);
  function PatternBiasLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadPatternLabState());
    return (
      <TheoryPatternBiasLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectCase={(caseId) =>
          setState((prev) => {
            const next = { ...prev, activeCaseId: caseId, updatedAtIso: new Date().toISOString() };
            lib.savePatternLabState(next);
            return next;
          })
        }
        onSubmitGuess={(caseId, optionId, theoryId, isCorrect) => {
          setState((prev) => lib.recordPatternGuess(prev, caseId, optionId));
          onCreditQuiz(theoryId, isCorrect);
        }}
        onToggleReveal={(caseId, revealed) =>
          setState((prev) => lib.togglePatternRevealOnly(prev, caseId, revealed))
        }
        onChangeSliders={(caseId, patch) =>
          setState((prev) => lib.updatePatternSliderParams(prev, caseId, patch))
        }
        onChangeReflection={(caseId, note) =>
          setState((prev) => lib.updatePatternReflection(prev, caseId, note))
        }
        onResetCase={(caseId) => setState((prev) => lib.resetPatternCase(prev, caseId))}
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: PatternBiasLabContainer };
});

// 3. Lab Siklus Bubble & Euforia
export const LazyBubbleCycleLab = React.lazy(async () => {
  const [{ TheoryBubbleCycleLabView }, lib] = await Promise.all([
    import('./TheoryBubbleCycleLabView.tsx'),
    import('../../lib/theoryBubbleCycleLab.ts'),
  ]);
  function BubbleCycleLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadBubbleLabState());
    return (
      <TheoryBubbleCycleLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveBubbleLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.updateBubblePlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimal) => {
          setState((prev) => lib.recordBubbleDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimal);
        }}
        onUpdateSandboxParams={(scenarioId, patch) =>
          setState((prev) => lib.updateBubbleSandboxParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateBubbleReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetBubbleScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: BubbleCycleLabContainer };
});

// 4. Lab Anatomi Fenomena
export const LazyAnatomyLab = React.lazy(async () => {
  const [{ TheoryAnatomyLabView }, lib] = await Promise.all([
    import('./TheoryAnatomyLabView.tsx'),
    import('../../lib/theoryAnatomyLab.ts'),
  ]);
  function AnatomyLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadAnatomyLabState());
    return (
      <TheoryAnatomyLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectCase={(caseId) =>
          setState((prev) => {
            const next = { ...prev, activeCaseId: caseId, updatedAtIso: new Date().toISOString() };
            lib.saveAnatomyLabState(next);
            return next;
          })
        }
        onSelectCausalStep={(caseId, stepOrder) =>
          setState((prev) => lib.setAnatomyActiveCausalStep(prev, caseId, stepOrder))
        }
        onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordAnatomyActionChoice(prev, caseId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeImpactParams={(caseId, patch) =>
          setState((prev) => lib.updateAnatomyImpactParams(prev, caseId, patch))
        }
        onTogglePlaybookItem={(caseId, itemId) =>
          setState((prev) => lib.toggleAnatomyPlaybookItem(prev, caseId, itemId))
        }
        onChangeReflection={(caseId, note) =>
          setState((prev) => lib.updateAnatomyReflection(prev, caseId, note))
        }
        onResetCase={(caseId) => setState((prev) => lib.resetAnatomyCase(prev, caseId))}
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: AnatomyLabContainer };
});

// 5. Lab Anomali Laba
export const LazyEarningsAnomalyLab = React.lazy(async () => {
  const [{ TheoryEarningsAnomalyLabView }, lib] = await Promise.all([
    import('./TheoryEarningsAnomalyLabView.tsx'),
    import('../../lib/theoryEarningsAnomalyLab.ts'),
  ]);
  function EarningsAnomalyLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadEarningsLabState());
    return (
      <TheoryEarningsAnomalyLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectCase={(caseId) =>
          setState((prev) => {
            const next = { ...prev, activeCaseId: caseId, updatedAtIso: new Date().toISOString() };
            lib.saveEarningsLabState(next);
            return next;
          })
        }
        onChangePlayhead={(caseId, playheadIndex) =>
          setState((prev) => lib.updateEarningsPlayhead(prev, caseId, playheadIndex))
        }
        onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordEarningsActionChoice(prev, caseId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(caseId, patch) =>
          setState((prev) => lib.updateEarningsParams(prev, caseId, patch))
        }
        onChangeReflection={(caseId, note) =>
          setState((prev) => lib.updateEarningsReflection(prev, caseId, note))
        }
        onResetCase={(caseId) => setState((prev) => lib.resetEarningsCase(prev, caseId))}
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: EarningsAnomalyLabContainer };
});

// 6. Lab Rotasi Sektor
export const LazySectorRotationLab = React.lazy(async () => {
  const [{ TheorySectorRotationLabView }, lib] = await Promise.all([
    import('./TheorySectorRotationLabView.tsx'),
    import('../../lib/theorySectorRotationLab.ts'),
  ]);
  function SectorRotationLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadSectorRotationLabState());
    return (
      <TheorySectorRotationLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveSectorRotationLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.updateRotationPlayhead(prev, scenarioId, playheadIndex))
        }
        onFocusSector={(scenarioId, sectorId) =>
          setState((prev) => lib.updateRotationFocusedSector(prev, scenarioId, sectorId))
        }
        onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordRotationActionChoice(prev, scenarioId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateRotationParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateRotationReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetRotationScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: SectorRotationLabContainer };
});

// 7. Lab Value Trap
export const LazyValueTrapLab = React.lazy(async () => {
  const [{ TheoryValueTrapLabView }, lib] = await Promise.all([
    import('./TheoryValueTrapLabView.tsx'),
    import('../../lib/theoryValueTrapLab.ts'),
  ]);
  function ValueTrapLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadValueTrapLabState());
    return (
      <TheoryValueTrapLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectCase={(caseId) =>
          setState((prev) => {
            const next = { ...prev, activeCaseId: caseId, updatedAtIso: new Date().toISOString() };
            lib.saveValueTrapLabState(next);
            return next;
          })
        }
        onSelectCausalStep={(caseId, stepOrder) =>
          setState((prev) => lib.setValueTrapCausalStep(prev, caseId, stepOrder))
        }
        onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordValueTrapActionChoice(prev, caseId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(caseId, patch) =>
          setState((prev) => lib.updateValueTrapParams(prev, caseId, patch))
        }
        onChangeReflection={(caseId, note) =>
          setState((prev) => lib.updateValueTrapReflection(prev, caseId, note))
        }
        onResetCase={(caseId) => setState((prev) => lib.resetValueTrapCase(prev, caseId))}
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: ValueTrapLabContainer };
});

// 8. Lab Korelasi Krisis
export const LazyCorrelationCrisisLab = React.lazy(async () => {
  const [{ TheoryCorrelationCrisisLabView }, lib] = await Promise.all([
    import('./TheoryCorrelationCrisisLabView.tsx'),
    import('../../lib/theoryCorrelationCrisisLab.ts'),
  ]);
  function CorrelationCrisisLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadCorrelationCrisisLabState());
    return (
      <TheoryCorrelationCrisisLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveCorrelationCrisisLabState(next);
            return next;
          })
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setCorrelationTransmissionStep(prev, scenarioId, stepOrder))
        }
        onChangeMatrixMode={(scenarioId, mode) =>
          setState((prev) => lib.setCorrelationMatrixMode(prev, scenarioId, mode))
        }
        onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordCorrelationActionChoice(prev, scenarioId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateCorrelationParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateCorrelationReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetCorrelationScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: CorrelationCrisisLabContainer };
});

// 9. Lab Aksi Korporasi
export const LazyCorporateActionLab = React.lazy(async () => {
  const [{ TheoryCorporateActionLabView }, lib] = await Promise.all([
    import('./TheoryCorporateActionLabView.tsx'),
    import('../../lib/theoryCorporateActionLab.ts'),
  ]);
  function CorporateActionLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadCorporateActionLabState());
    return (
      <TheoryCorporateActionLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveCorporateActionLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.updateCorporateActionPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordCorporateActionDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateCorporateActionParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateCorporateActionReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetCorporateActionScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: CorporateActionLabContainer };
});

// 10. Lab Overtrading
export const LazyOvertradingLab = React.lazy(async () => {
  const [{ TheoryOvertradingLabView }, lib] = await Promise.all([
    import('./TheoryOvertradingLabView.tsx'),
    import('../../lib/theoryOvertradingLab.ts'),
  ]);
  function OvertradingLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadOvertradingLabState());
    return (
      <TheoryOvertradingLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveOvertradingLabState(next);
            return next;
          })
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setOvertradingCascadeStep(prev, scenarioId, stepOrder))
        }
        onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordOvertradingActionChoice(prev, scenarioId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateOvertradingParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateOvertradingReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetOvertradingScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: OvertradingLabContainer };
});

// 11. Lab Orderbook
export const LazyOrderbookLab = React.lazy(async () => {
  const [{ TheoryOrderbookLabView }, lib] = await Promise.all([
    import('./TheoryOrderbookLabView.tsx'),
    import('../../lib/theoryOrderbookLab.ts'),
  ]);
  function OrderbookLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadOrderbookLabState());
    return (
      <TheoryOrderbookLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveOrderbookLabState(next);
            return next;
          })
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setOrderbookCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordOrderbookActionChoice(prev, scenarioId, actionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateOrderbookParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateOrderbookReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetOrderbookScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: OrderbookLabContainer };
});

// 12. Lab Sentimen Media & Bandar
export const LazySentimentBandarLab = React.lazy(async () => {
  const [{ TheorySentimentBandarLabView }, lib] = await Promise.all([
    import('./TheorySentimentBandarLabView.tsx'),
    import('../../lib/theorySentimentBandarLab.ts'),
  ]);
  function SentimentBandarLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadSentimentBandarLabState());
    return (
      <TheorySentimentBandarLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveSentimentBandarLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setSentimentBandarPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setSentimentBandarCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordSentimentBandarDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateSentimentBandarParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateSentimentBandarReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetSentimentBandarScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: SentimentBandarLabContainer };
});

// 13. Lab Arbitrase
export const LazyArbitrageLab = React.lazy(async () => {
  const [{ TheoryArbitrageLabView }, lib] = await Promise.all([
    import('./TheoryArbitrageLabView.tsx'),
    import('../../lib/theoryArbitrageLab.ts'),
  ]);
  function ArbitrageLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadArbitrageLabState());
    return (
      <TheoryArbitrageLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveArbitrageLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setArbitragePlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setArbitrageCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordArbitrageDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateArbitrageParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateArbitrageReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetArbitrageScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: ArbitrageLabContainer };
});

// 14. Lab Akumulasi Bandar
export const LazyAccumulationLab = React.lazy(async () => {
  const [{ TheoryAccumulationLabView }, lib] = await Promise.all([
    import('./TheoryAccumulationLabView.tsx'),
    import('../../lib/theoryAccumulationLab.ts'),
  ]);
  function AccumulationLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadAccumulationLabState());
    return (
      <TheoryAccumulationLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveAccumulationLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setAccumulationPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setAccumulationCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordAccumulationDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateAccumulationParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateAccumulationReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetAccumulationScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: AccumulationLabContainer };
});

// 15. Lab IPO & Lock-Up
export const LazyIpoLockupLab = React.lazy(async () => {
  const [{ TheoryIpoLockupLabView }, lib] = await Promise.all([
    import('./TheoryIpoLockupLabView.tsx'),
    import('../../lib/theoryIpoLockupLab.ts'),
  ]);
  function IpoLockupLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadIpoLockupLabState());
    return (
      <TheoryIpoLockupLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveIpoLockupLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setIpoLockupPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setIpoLockupCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordIpoLockupDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateIpoLockupParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateIpoLockupReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetIpoLockupScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: IpoLockupLabContainer };
});

// 16. Lab Valuasi Siklikal
export const LazyCyclicalValuationLab = React.lazy(async () => {
  const [{ TheoryCyclicalValuationLabView }, lib] = await Promise.all([
    import('./TheoryCyclicalValuationLabView.tsx'),
    import('../../lib/theoryCyclicalValuationLab.ts'),
  ]);
  function CyclicalValuationLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadCyclicalValuationLabState());
    return (
      <TheoryCyclicalValuationLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveCyclicalValuationLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setCyclicalPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setCyclicalCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordCyclicalDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateCyclicalParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateCyclicalReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetCyclicalScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: CyclicalValuationLabContainer };
});

// 17. Lab Margin Call
export const LazyMarginCallLab = React.lazy(async () => {
  const [{ TheoryMarginCallLabView }, lib] = await Promise.all([
    import('./TheoryMarginCallLabView.tsx'),
    import('../../lib/theoryMarginCallLab.ts'),
  ]);
  function MarginCallLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadMarginCallLabState());
    return (
      <TheoryMarginCallLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveMarginCallLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setMarginPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setMarginCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordMarginDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateMarginParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateMarginReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetMarginScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: MarginCallLabContainer };
});

// 18. Lab Likuiditas Silang
export const LazyCrossLiquidityLab = React.lazy(async () => {
  const [{ TheoryCrossLiquidityLabView }, lib] = await Promise.all([
    import('./TheoryCrossLiquidityLabView.tsx'),
    import('../../lib/theoryCrossLiquidityLab.ts'),
  ]);
  function CrossLiquidityLabContainer({ searchQuery, onOpenTheory, onCreditQuiz }: LazyLabCommonProps) {
    const [state, setState] = useState(() => lib.loadCrossLiquidityLabState());
    return (
      <TheoryCrossLiquidityLabView
        localState={state}
        searchQuery={searchQuery}
        onSelectScenario={(scenarioId) =>
          setState((prev) => {
            const next = { ...prev, activeScenarioId: scenarioId, updatedAtIso: new Date().toISOString() };
            lib.saveCrossLiquidityLabState(next);
            return next;
          })
        }
        onChangePlayhead={(scenarioId, playheadIndex) =>
          setState((prev) => lib.setCrossLiquidityPlayhead(prev, scenarioId, playheadIndex))
        }
        onSelectStep={(scenarioId, stepOrder) =>
          setState((prev) => lib.setCrossLiquidityCausalStep(prev, scenarioId, stepOrder))
        }
        onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
          setState((prev) => lib.recordCrossLiquidityDecision(prev, scenarioId, checkpointId, optionId));
          onCreditQuiz(theoryId, isOptimalOrPrudent);
        }}
        onChangeParams={(scenarioId, patch) =>
          setState((prev) => lib.updateCrossLiquidityParams(prev, scenarioId, patch))
        }
        onChangeReflection={(scenarioId, note) =>
          setState((prev) => lib.updateCrossLiquidityReflection(prev, scenarioId, note))
        }
        onResetScenario={(scenarioId) =>
          setState((prev) => lib.resetCrossLiquidityScenario(prev, scenarioId))
        }
        onOpenTheory={onOpenTheory}
      />
    );
  }
  return { default: CrossLiquidityLabContainer };
});

// 19. Matriks Keterkaitan & Peta Konsep
export const LazyConceptMapContainer = React.lazy(async () => {
  const [{ TheoryConceptMapView }, lib] = await Promise.all([
    import('./TheoryConceptMapView.tsx'),
    import('../../lib/theoryConceptMap.ts'),
  ]);
  function ConceptMapContainer({
    masteredSet,
    searchQuery,
    onOpenTheory,
    onToggleTheoryMastered,
    onLaunchTutor,
    onOpenCaseStudy,
  }: LazyConceptMapProps) {
    const [state, setState] = useState(() => lib.loadLocalConceptMapState());
    useEffect(() => {
      lib.saveLocalConceptMapState(state);
    }, [state]);
    return (
      <TheoryConceptMapView
        localState={state}
        masteredSet={masteredSet}
        searchQuery={searchQuery}
        onChangeCenterTheory={(theoryId) => {
          if (theoryId in lib.CONCEPT_ANCHOR_CATALOG) {
            setState((prev) => ({
              ...prev,
              lastCenterTheoryId: theoryId,
              updatedAtIso: new Date().toISOString(),
            }));
          }
        }}
        onTogglePinEdge={(edgeId) =>
          setState((prev) => lib.togglePinnedConceptEdge(prev, edgeId))
        }
        onChangeNote={(edgeId, note) =>
          setState((prev) => lib.updateConceptSynthesisNote(prev, edgeId, note))
        }
        onResetLocalNotes={() =>
          setState((prev) => ({
            ...lib.createDefaultConceptMapState(),
            lastCenterTheoryId: prev.lastCenterTheoryId,
            updatedAtIso: new Date().toISOString(),
          }))
        }
        onOpenTheory={onOpenTheory}
        onToggleTheoryMastered={onToggleTheoryMastered}
        onLaunchTutor={onLaunchTutor}
        onOpenCaseStudy={onOpenCaseStudy}
      />
    );
  }
  return { default: ConceptMapContainer };
});

// Additional lazy views used in TheoryLearningHubPage
export const LazyDcfInteractiveWidget = React.lazy(() =>
  import('./DcfInteractiveWidget.tsx').then((m) => ({ default: m.DcfInteractiveWidget }))
);
export const LazyTheoryFormulaCheatSheetView = React.lazy(() =>
  import('./TheoryFormulaCheatSheetView.tsx').then((m) => ({ default: m.TheoryFormulaCheatSheetView }))
);
export const LazyTheoryBeiCaseStudiesView = React.lazy(() =>
  import('./TheoryBeiCaseStudiesView.tsx').then((m) => ({ default: m.TheoryBeiCaseStudiesView }))
);
export const LazyTheoryDecisionSimulatorView = React.lazy(() =>
  import('./TheoryDecisionSimulatorView.tsx').then((m) => ({ default: m.TheoryDecisionSimulatorView }))
);
export const LazyTheoryTutorView = React.lazy(() =>
  import('./TheoryTutorView.tsx').then((m) => ({ default: m.TheoryTutorView }))
);
export const LazyTheoryPortfolioClinicView = React.lazy(() =>
  import('./TheoryPortfolioClinicView.tsx').then((m) => ({ default: m.TheoryPortfolioClinicView }))
);
export const LazyTheoryLearningPathsView = React.lazy(() =>
  import('./TheoryLearningPathsView.tsx').then((m) => ({ default: m.TheoryLearningPathsView }))
);
export const LazyTheoryExamModal = React.lazy(() =>
  import('./TheoryExamModal.tsx').then((m) => ({ default: m.TheoryExamModal }))
);
