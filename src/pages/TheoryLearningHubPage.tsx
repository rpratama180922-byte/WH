import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BarChart2,
  BookOpen,
  Bookmark,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Compass,
  ExternalLink,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Gauge,
  GitBranch,
  Grid,
  HelpCircle,
  Landmark,
  Layers,
  LayoutGrid,
  Library,
  List,
  Maximize2,
  Minimize2,
  Network,
  Newspaper,
  Radar,
  RefreshCw,
  Repeat,
  Rocket,
  RotateCcw,
  Route,
  Scale,
  Search,
  ShieldAlert,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import {
  filterTheories,
  loadTheoryProgress,
  markTheoryViewed,
  recordTheoryQuizResult,
  saveTheoryProgress,
  toggleTheoryBookmark,
  toggleTheoryMastered,
} from '../lib/investmentTheoriesCore.ts';
import {
  THEORY_DOMAIN_SUMMARIES,
  TOTAL_THEORY_COUNT,
  TOTAL_THEORY_PARTS,
  ensureDomainLoaded,
  ensureTheoryLoaded,
  getLoadedPartsCount,
  getLoadedTheoriesSnapshot,
  getLoadedTheoryById,
  isValidTheoryIdFormat,
  loadAllTheoryParts,
} from '../lib/investmentTheoriesLoader.ts';
import { CHART_LABELS } from '../lib/investmentTheoriesPresets.ts';
import type {
  InvestmentTheory,
  TheoryChartKind,
  TheoryDifficulty,
  TheoryDomainId,
  TheoryProgressState,
  TheoryReferenceType,
} from '../lib/investmentTheoriesTypes.ts';
import {
  CURATED_LEARNING_PATHS,
  computeLearningPathProgress,
  getLearningPathById,
  loadLocalCertificates,
  mergeCertificates,
  saveLocalCertificates,
  type TheoryCertificateRecord,
  type TheoryCertificateScope,
} from '../lib/theoryLearningPaths.ts';
import {
  fetchCloudCertificates,
  fetchCloudClinicState,
  fetchCloudTheoryProgress,
  fetchCloudTutorThreads,
  mergeTheoryProgress,
  saveCloudCertificate,
  saveCloudClinicState,
  saveCloudTheoryProgress,
  saveCloudTutorThread,
  deleteCloudTutorThread,
} from '../lib/theoryCloudSync.ts';
import { googleCloudSignIn, subscribeToGoogleIdentity } from '../lib/firebase.ts';
import { TheoryInteractiveChart } from '../components/learning/TheoryInteractiveChart.tsx';
import { DcfInteractiveWidget } from '../components/learning/DcfInteractiveWidget.tsx';
import { TheoryLearningPathsView } from '../components/learning/TheoryLearningPathsView.tsx';
import { TheoryExamModal } from '../components/learning/TheoryExamModal.tsx';
import { TheoryPracticeBridgeBar } from '../components/learning/TheoryPracticeBridgeBar.tsx';
import { TheoryFormulaCheatSheetView } from '../components/learning/TheoryFormulaCheatSheetView.tsx';
import { TheoryBeiCaseStudiesView } from '../components/learning/TheoryBeiCaseStudiesView.tsx';
import { TheoryDecisionSimulatorView } from '../components/learning/TheoryDecisionSimulatorView.tsx';
import { TheoryTutorView } from '../components/learning/TheoryTutorView.tsx';
import { TheoryPortfolioClinicView } from '../components/learning/TheoryPortfolioClinicView.tsx';
import { TheoryConceptMapView } from '../components/learning/TheoryConceptMapView.tsx';
import { TheoryPhenomenonLabView } from '../components/learning/TheoryPhenomenonLabView.tsx';
import { TheoryPatternBiasLabView } from '../components/learning/TheoryPatternBiasLabView.tsx';
import { TheoryBubbleCycleLabView } from '../components/learning/TheoryBubbleCycleLabView.tsx';
import { TheoryAnatomyLabView } from '../components/learning/TheoryAnatomyLabView.tsx';
import { TheoryEarningsAnomalyLabView } from '../components/learning/TheoryEarningsAnomalyLabView.tsx';
import { TheorySectorRotationLabView } from '../components/learning/TheorySectorRotationLabView.tsx';
import { TheoryValueTrapLabView } from '../components/learning/TheoryValueTrapLabView.tsx';
import { TheoryCorrelationCrisisLabView } from '../components/learning/TheoryCorrelationCrisisLabView.tsx';
import { TheoryCorporateActionLabView } from '../components/learning/TheoryCorporateActionLabView.tsx';
import { TheoryOvertradingLabView } from '../components/learning/TheoryOvertradingLabView.tsx';
import { TheoryOrderbookLabView } from '../components/learning/TheoryOrderbookLabView.tsx';
import { TheorySentimentBandarLabView } from '../components/learning/TheorySentimentBandarLabView.tsx';
import { TheoryArbitrageLabView } from '../components/learning/TheoryArbitrageLabView.tsx';
import { TheoryAccumulationLabView } from '../components/learning/TheoryAccumulationLabView.tsx';
import { TheoryIpoLockupLabView } from '../components/learning/TheoryIpoLockupLabView.tsx';
import { TheoryCyclicalValuationLabView } from '../components/learning/TheoryCyclicalValuationLabView.tsx';
import { TheoryMarginCallLabView } from '../components/learning/TheoryMarginCallLabView.tsx';
import { TheoryCrossLiquidityLabView } from '../components/learning/TheoryCrossLiquidityLabView.tsx';
import { BEI_DECISION_SCENARIOS } from '../lib/theoryDecisionScenarios.ts';
import { extractIdxTickerFromTheory } from '../lib/theoryPracticeAndCases.ts';
import {
  loadLocalTutorThreads,
  mergeTutorThreads,
  saveLocalTutorThreads,
  type TheoryTutorThread,
} from '../lib/theoryTutorStore.ts';
import {
  evaluatePortfolioClinic,
  loadLocalClinicState,
  mergeTheoryClinicStates,
  saveLocalClinicState,
  updateClinicEntry,
  type TheoryClinicState,
} from '../lib/theoryPortfolioClinic.ts';
import {
  CONCEPT_ANCHOR_CATALOG,
  createDefaultConceptMapState,
  loadLocalConceptMapState,
  saveLocalConceptMapState,
  togglePinnedConceptEdge,
  updateConceptSynthesisNote,
  type ConceptMapLocalState,
} from '../lib/theoryConceptMap.ts';
import {
  loadPhenomenonLabState,
  recordPhenomenonDecision,
  resetPhenomenonScenario,
  savePhenomenonLabState,
  updatePhenomenonReflection,
  updatePhenomenonSandboxParams,
  type PhenomenonLabLocalState,
} from '../lib/theoryPhenomenonLab.ts';
import {
  loadPatternLabState,
  recordPatternGuess,
  resetPatternCase,
  savePatternLabState,
  togglePatternRevealOnly,
  updatePatternReflection,
  updatePatternSliderParams,
  type PatternLabLocalState,
} from '../lib/theoryPatternBiasLab.ts';
import {
  loadBubbleLabState,
  recordBubbleDecision,
  resetBubbleScenario,
  saveBubbleLabState,
  updateBubblePlayhead,
  updateBubbleReflection,
  updateBubbleSandboxParams,
  type BubbleCycleLabLocalState,
} from '../lib/theoryBubbleCycleLab.ts';
import {
  loadAnatomyLabState,
  recordAnatomyActionChoice,
  resetAnatomyCase,
  saveAnatomyLabState,
  setAnatomyActiveCausalStep,
  toggleAnatomyPlaybookItem,
  updateAnatomyImpactParams,
  updateAnatomyReflection,
  type AnatomyLabLocalState,
} from '../lib/theoryAnatomyLab.ts';
import {
  loadEarningsLabState,
  recordEarningsActionChoice,
  resetEarningsCase,
  saveEarningsLabState,
  updateEarningsParams,
  updateEarningsPlayhead,
  updateEarningsReflection,
  type EarningsAnomalyLabLocalState,
} from '../lib/theoryEarningsAnomalyLab.ts';
import {
  loadSectorRotationLabState,
  recordRotationActionChoice,
  resetRotationScenario,
  saveSectorRotationLabState,
  updateRotationFocusedSector,
  updateRotationParams,
  updateRotationPlayhead,
  updateRotationReflection,
  type SectorRotationLabLocalState,
} from '../lib/theorySectorRotationLab.ts';
import {
  loadValueTrapLabState,
  recordValueTrapActionChoice,
  resetValueTrapCase,
  saveValueTrapLabState,
  setValueTrapCausalStep,
  updateValueTrapParams,
  updateValueTrapReflection,
  type ValueTrapLabLocalState,
} from '../lib/theoryValueTrapLab.ts';
import {
  loadCorrelationCrisisLabState,
  recordCorrelationActionChoice,
  resetCorrelationScenario,
  saveCorrelationCrisisLabState,
  setCorrelationMatrixMode,
  setCorrelationTransmissionStep,
  updateCorrelationParams,
  updateCorrelationReflection,
  type CorrelationCrisisLabLocalState,
} from '../lib/theoryCorrelationCrisisLab.ts';
import {
  loadCorporateActionLabState,
  recordCorporateActionDecision,
  resetCorporateActionScenario,
  saveCorporateActionLabState,
  updateCorporateActionParams,
  updateCorporateActionPlayhead,
  updateCorporateActionReflection,
  type CorporateActionLabLocalState,
} from '../lib/theoryCorporateActionLab.ts';
import {
  loadOvertradingLabState,
  recordOvertradingActionChoice,
  resetOvertradingScenario,
  saveOvertradingLabState,
  setOvertradingCascadeStep,
  updateOvertradingParams,
  updateOvertradingReflection,
  type OvertradingLabLocalState,
} from '../lib/theoryOvertradingLab.ts';
import {
  loadOrderbookLabState,
  recordOrderbookActionChoice,
  resetOrderbookScenario,
  saveOrderbookLabState,
  setOrderbookCausalStep,
  updateOrderbookParams,
  updateOrderbookReflection,
  type OrderbookLabLocalState,
} from '../lib/theoryOrderbookLab.ts';
import {
  loadSentimentBandarLabState,
  recordSentimentBandarDecision,
  resetSentimentBandarScenario,
  saveSentimentBandarLabState,
  setSentimentBandarCausalStep,
  setSentimentBandarPlayhead,
  updateSentimentBandarParams,
  updateSentimentBandarReflection,
  type SentimentBandarLabLocalState,
} from '../lib/theorySentimentBandarLab.ts';
import {
  loadArbitrageLabState,
  recordArbitrageDecision,
  resetArbitrageScenario,
  saveArbitrageLabState,
  setArbitrageCausalStep,
  setArbitragePlayhead,
  updateArbitrageParams,
  updateArbitrageReflection,
  type ArbitrageLabLocalState,
} from '../lib/theoryArbitrageLab.ts';
import {
  loadAccumulationLabState,
  recordAccumulationDecision,
  resetAccumulationScenario,
  saveAccumulationLabState,
  setAccumulationCausalStep,
  setAccumulationPlayhead,
  updateAccumulationParams,
  updateAccumulationReflection,
  type AccumulationLabLocalState,
} from '../lib/theoryAccumulationLab.ts';
import {
  loadIpoLockupLabState,
  recordIpoLockupDecision,
  resetIpoLockupScenario,
  saveIpoLockupLabState,
  setIpoLockupCausalStep,
  setIpoLockupPlayhead,
  updateIpoLockupParams,
  updateIpoLockupReflection,
  type IpoLockupLabLocalState,
} from '../lib/theoryIpoLockupLab.ts';
import {
  loadCyclicalValuationLabState,
  recordCyclicalDecision,
  resetCyclicalScenario,
  saveCyclicalValuationLabState,
  setCyclicalCausalStep,
  setCyclicalPlayhead,
  updateCyclicalParams,
  updateCyclicalReflection,
  type CyclicalValuationLabLocalState,
} from '../lib/theoryCyclicalValuationLab.ts';
import {
  loadMarginCallLabState,
  recordMarginDecision,
  resetMarginScenario,
  saveMarginCallLabState,
  setMarginCausalStep,
  setMarginPlayhead,
  updateMarginParams,
  updateMarginReflection,
  type MarginCallLabLocalState,
} from '../lib/theoryMarginCallLab.ts';
import {
  loadCrossLiquidityLabState,
  recordCrossLiquidityDecision,
  resetCrossLiquidityScenario,
  saveCrossLiquidityLabState,
  setCrossLiquidityCausalStep,
  setCrossLiquidityPlayhead,
  updateCrossLiquidityParams,
  updateCrossLiquidityReflection,
  type CrossLiquidityLabLocalState,
} from '../lib/theoryCrossLiquidityLab.ts';

type DetailTab = 'intuition' | 'assumptions' | 'references' | 'quiz';
type StatusFilter = 'all' | 'mastered' | 'unmastered' | 'bookmarked';
type LibraryView =
  | 'reader'
  | 'favorites'
  | 'formulas'
  | 'cases'
  | 'simulator'
  | 'phenomenon-lab'
  | 'pattern-lab'
  | 'bubble-lab'
  | 'anatomy-lab'
  | 'earnings-lab'
  | 'rotation-lab'
  | 'value-trap-lab'
  | 'correlation-lab'
  | 'corporate-lab'
  | 'overtrading-lab'
  | 'orderbook-lab'
  | 'sentiment-bandar-lab'
  | 'arbitrage-lab'
  | 'accumulation-lab'
  | 'ipo-lockup-lab'
  | 'cyclical-valuation-lab'
  | 'margin-call-lab'
  | 'cross-liquidity-lab'
  | 'tutor'
  | 'clinic'
  | 'concept-map'
  | 'paths'
  | 'shelves'
  | 'catalog';
type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';
type FontScale = 'sm' | 'md' | 'lg';

const PAGE_SIZE = 25;

const REF_TYPE_LABEL: Record<TheoryReferenceType, string> = {
  paper: 'Jurnal Akademik',
  book: 'Buku Rujukan',
  regulation: 'Regulasi & Fatwa',
  standard: 'Standar Industri',
};

const DIFF_LABEL: Record<TheoryDifficulty, string> = {
  PEMULA: 'Pemula',
  MENENGAH: 'Menengah',
  LANJUTAN: 'Lanjutan',
};

const FONT_SCALE_CLASS: Record<FontScale, string> = {
  sm: 'text-[13.5px] leading-[1.7]',
  md: 'text-[15px] leading-[1.8]',
  lg: 'text-[16.5px] leading-[1.85]',
};

export function TheoryLearningHubPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { theoryId: routeTheoryId } = useParams<{ theoryId?: string }>();
  const {
    activePortfolio,
    portfolios,
    activePortfolioId,
    setActivePortfolioId,
    stocks,
    settings,
  } = useTerminal();

  const [progress, setProgress] = useState<TheoryProgressState>(() => loadTheoryProgress());
  const [certificates, setCertificates] = useState<TheoryCertificateRecord[]>(() =>
    loadLocalCertificates()
  );
  const [libraryView, setLibraryView] = useState<LibraryView>('reader');
  const [activePathId, setActivePathId] = useState<string | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    BEI_DECISION_SCENARIOS[0].id
  );
  const [focusedCaseId, setFocusedCaseId] = useState<string | null>(null);
  const [tutorThreads, setTutorThreads] = useState<TheoryTutorThread[]>(() =>
    loadLocalTutorThreads()
  );
  const [tutorInitialSymbol, setTutorInitialSymbol] = useState<string | null>(null);
  const [clinicState, setClinicState] = useState<TheoryClinicState>(() => loadLocalClinicState());
  const [conceptMapState, setConceptMapState] = useState<ConceptMapLocalState>(() =>
    loadLocalConceptMapState()
  );
  const [phenomenonLabState, setPhenomenonLabState] = useState<PhenomenonLabLocalState>(() =>
    loadPhenomenonLabState()
  );
  const [patternLabState, setPatternLabState] = useState<PatternLabLocalState>(() =>
    loadPatternLabState()
  );
  const [bubbleLabState, setBubbleLabState] = useState<BubbleCycleLabLocalState>(() =>
    loadBubbleLabState()
  );
  const [anatomyLabState, setAnatomyLabState] = useState<AnatomyLabLocalState>(() =>
    loadAnatomyLabState()
  );
  const [earningsLabState, setEarningsLabState] = useState<EarningsAnomalyLabLocalState>(() =>
    loadEarningsLabState()
  );
  const [rotationLabState, setRotationLabState] = useState<SectorRotationLabLocalState>(() =>
    loadSectorRotationLabState()
  );
  const [valueTrapLabState, setValueTrapLabState] = useState<ValueTrapLabLocalState>(() =>
    loadValueTrapLabState()
  );
  const [correlationLabState, setCorrelationLabState] =
    useState<CorrelationCrisisLabLocalState>(() => loadCorrelationCrisisLabState());
  const [corporateLabState, setCorporateLabState] =
    useState<CorporateActionLabLocalState>(() => loadCorporateActionLabState());
  const [overtradingLabState, setOvertradingLabState] =
    useState<OvertradingLabLocalState>(() => loadOvertradingLabState());
  const [orderbookLabState, setOrderbookLabState] =
    useState<OrderbookLabLocalState>(() => loadOrderbookLabState());
  const [sentimentBandarLabState, setSentimentBandarLabState] =
    useState<SentimentBandarLabLocalState>(() => loadSentimentBandarLabState());
  const [arbitrageLabState, setArbitrageLabState] =
    useState<ArbitrageLabLocalState>(() => loadArbitrageLabState());
  const [accumulationLabState, setAccumulationLabState] =
    useState<AccumulationLabLocalState>(() => loadAccumulationLabState());
  const [ipoLockupLabState, setIpoLockupLabState] =
    useState<IpoLockupLabLocalState>(() => loadIpoLockupLabState());
  const [cyclicalValuationLabState, setCyclicalValuationLabState] =
    useState<CyclicalValuationLabLocalState>(() => loadCyclicalValuationLabState());
  const [marginCallLabState, setMarginCallLabState] =
    useState<MarginCallLabLocalState>(() => loadMarginCallLabState());
  const [crossLiquidityLabState, setCrossLiquidityLabState] =
    useState<CrossLiquidityLabLocalState>(() => loadCrossLiquidityLabState());
  const [focusMode, setFocusMode] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>('md');

  const [examState, setExamState] = useState<{
    open: boolean;
    scopeType: TheoryCertificateScope;
    scopeId: string;
  }>({ open: false, scopeType: 'library', scopeId: 'all' });

  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncNote, setSyncNote] = useState<string | null>(null);
  const cloudReadyRef = useRef(false);
  const lastSavedDigestRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);
  const lastSavedClinicDigestRef = useRef<string>('');
  const clinicSyncTimerRef = useRef<number | null>(null);

  const [query, setQuery] = useState('');
  const [domainId, setDomainId] = useState<TheoryDomainId | 'ALL'>('ALL');
  const [difficulty, setDifficulty] = useState<TheoryDifficulty | 'ALL'>('ALL');
  const [chartKind, setChartKind] = useState<TheoryChartKind | 'ALL'>('ALL');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (routeTheoryId && isValidTheoryIdFormat(routeTheoryId)) return routeTheoryId;
    const saved = loadTheoryProgress().lastViewedId;
    if (saved && isValidTheoryIdFormat(saved)) return saved;
    return 'theory-0001';
  });

  const [theories, setTheories] = useState<InvestmentTheory[]>(() => getLoadedTheoriesSnapshot());
  const [loadedPartsCount, setLoadedPartsCount] = useState<number>(() => getLoadedPartsCount());
  const [catalogLoadError, setCatalogLoadError] = useState<string | null>(null);

  const [detailTab, setDetailTab] = useState<DetailTab>('intuition');
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [showDcfOverride, setShowDcfOverride] = useState<boolean | null>(null);
  const [bookmarkToast, setBookmarkToast] = useState<{ text: string; added: boolean } | null>(null);
  const [confirmClearBookmarks, setConfirmClearBookmarks] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const dcfSectionRef = useRef<HTMLElement | null>(null);

  // Lazy-load the active theory's part first for instant display, then stream remaining parts in background
  useEffect(() => {
    let cancelled = false;
    setCatalogLoadError(null);

    ensureTheoryLoaded(selectedId)
      .then(() => {
        if (cancelled) return;
        setTheories(getLoadedTheoriesSnapshot());
        setLoadedPartsCount(getLoadedPartsCount());
        return loadAllTheoryParts((partsDone, _total, snapshot) => {
          if (cancelled) return;
          setLoadedPartsCount(partsDone);
          setTheories(snapshot);
        });
      })
      .catch(() => {
        if (cancelled) return;
        setCatalogLoadError('Gagal memuat sebagian data teori. Periksa koneksi lalu coba muat ulang.');
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  // Persist local progress immediately
  useEffect(() => {
    saveTheoryProgress(progress);
  }, [progress]);

  useEffect(() => {
    saveLocalCertificates(certificates);
  }, [certificates]);

  useEffect(() => {
    saveLocalTutorThreads(tutorThreads);
  }, [tutorThreads]);

  useEffect(() => {
    saveLocalClinicState(clinicState);
  }, [clinicState]);

  useEffect(() => {
    saveLocalConceptMapState(conceptMapState);
  }, [conceptMapState]);

  // Subscribe to Firebase Auth & hydrate merged cloud progress once per login
  useEffect(() => {
    const unsub = subscribeToGoogleIdentity((user) => {
      setCloudUser(user);
      if (!user) {
        cloudReadyRef.current = false;
        setSyncStatus('local');
        setSyncNote(null);
        return;
      }
      if (!user.emailVerified) {
        cloudReadyRef.current = false;
        setSyncStatus('local');
        setSyncNote('Email Google belum terverifikasi');
        return;
      }

      setSyncStatus('syncing');
      setSyncNote(null);
      Promise.all([
        fetchCloudTheoryProgress(user.uid),
        fetchCloudCertificates(user.uid),
        fetchCloudTutorThreads(user.uid).catch(() => [] as TheoryTutorThread[]),
        fetchCloudClinicState(user.uid).catch(() => null),
      ])
        .then(([cloudProgress, cloudCerts, cloudTutorThreads, cloudClinic]) => {
          setProgress((prev) => {
            const merged = mergeTheoryProgress(prev, cloudProgress);
            saveTheoryProgress(merged);
            lastSavedDigestRef.current = JSON.stringify({
              m: merged.masteredIds.length,
              b: merged.bookmarkedIds.length,
              q: merged.quizCorrectIds.length,
              l: merged.lastViewedId,
              s: merged.streakDays,
              d: merged.lastStudyDate,
              p: activePathId,
            });
            return merged;
          });
          setCertificates((prev) => {
            const merged = mergeCertificates(prev, cloudCerts);
            saveLocalCertificates(merged);
            return merged;
          });
          setTutorThreads((prev) => {
            const merged = mergeTutorThreads(prev, cloudTutorThreads);
            saveLocalTutorThreads(merged);
            return merged;
          });
          setClinicState((prev) => {
            const merged = mergeTheoryClinicStates(prev, cloudClinic);
            saveLocalClinicState(merged);
            lastSavedClinicDigestRef.current = JSON.stringify(merged);
            return merged;
          });
          cloudReadyRef.current = true;
          setSyncStatus('synced');
        })
        .catch(() => {
          cloudReadyRef.current = false;
          setSyncStatus('error');
          setSyncNote('Sinkron cloud tertunda (data lokal tetap aman)');
        });
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced Firestore write when signed in & progress changes
  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified || !cloudReadyRef.current) return;
    const digest = JSON.stringify({
      m: progress.masteredIds.length,
      b: progress.bookmarkedIds.length,
      q: progress.quizCorrectIds.length,
      l: progress.lastViewedId,
      s: progress.streakDays,
      d: progress.lastStudyDate,
      p: activePathId,
    });
    if (digest === lastSavedDigestRef.current) return;

    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    setSyncStatus('syncing');
    syncTimerRef.current = window.setTimeout(() => {
      saveCloudTheoryProgress(cloudUser.uid, progress, activePathId)
        .then(() => {
          lastSavedDigestRef.current = digest;
          setSyncStatus('synced');
          setSyncNote(null);
        })
        .catch(() => {
          setSyncStatus('error');
          setSyncNote('Gagal menyimpan ke cloud');
        });
    }, 1500);

    return () => {
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [cloudUser, progress, activePathId]);

  // Debounced Firestore write for Portfolio Clinic triage & reflection notes
  useEffect(() => {
    if (!cloudUser || !cloudUser.emailVerified || !cloudReadyRef.current) return;
    const digest = JSON.stringify(clinicState);
    if (digest === lastSavedClinicDigestRef.current) return;

    if (clinicSyncTimerRef.current) window.clearTimeout(clinicSyncTimerRef.current);
    setSyncStatus('syncing');
    clinicSyncTimerRef.current = window.setTimeout(() => {
      saveCloudClinicState(cloudUser.uid, clinicState)
        .then(() => {
          lastSavedClinicDigestRef.current = digest;
          setSyncStatus('synced');
          setSyncNote(null);
        })
        .catch(() => {
          setSyncStatus('error');
          setSyncNote('Catatan Klinik tersimpan lokal (cloud tertunda)');
        });
    }, 1200);

    return () => {
      if (clinicSyncTimerRef.current) window.clearTimeout(clinicSyncTimerRef.current);
    };
  }, [cloudUser, clinicState]);

  useEffect(() => {
    if (routeTheoryId && isValidTheoryIdFormat(routeTheoryId)) {
      setSelectedId(routeTheoryId);
      setLibraryView('reader');
    }
  }, [routeTheoryId]);

  useEffect(() => {
    setQuizChoice(null);
    setProgress((prev) =>
      prev.lastViewedId === selectedId ? prev : markTheoryViewed(prev, selectedId)
    );
  }, [selectedId]);

  const filtered = useMemo(
    () =>
      filterTheories(theories, {
        query,
        domainId,
        difficulty,
        chartKind,
        status,
        progress,
      }),
    [theories, query, domainId, difficulty, chartKind, status, progress]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [query, domainId, difficulty, chartKind, status]);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const selectedTheory = useMemo(
    () => getLoadedTheoryById(selectedId) ?? filtered[0] ?? theories[0] ?? null,
    [selectedId, filtered, theories]
  );

  const selectedDomainMeta = useMemo(
    () => (selectedTheory ? THEORY_DOMAIN_SUMMARIES.find((d) => d.id === selectedTheory.domainId) : undefined),
    [selectedTheory]
  );

  const activePath = useMemo(() => getLearningPathById(activePathId), [activePathId]);

  const masteredSet = useMemo(() => new Set(progress.masteredIds), [progress.masteredIds]);
  const bookmarkedSet = useMemo(() => new Set(progress.bookmarkedIds), [progress.bookmarkedIds]);

  const bookmarkedTheories = useMemo(() => {
    const orderedIds = [...progress.bookmarkedIds].reverse();
    const list = orderedIds
      .map((id) => getLoadedTheoryById(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    if (!query.trim() && domainId === 'ALL' && difficulty === 'ALL' && chartKind === 'ALL') {
      return list;
    }
    return filterTheories(list, {
      query,
      domainId,
      difficulty,
      chartKind,
      status: 'all',
      progress,
    });
  }, [progress, query, domainId, difficulty, chartKind, theories]);

  const handleToggleBookmarkWithFeedback = useCallback((theoryId: string, theoryTitle?: string) => {
    const willAdd = !bookmarkedSet.has(theoryId);
    setProgress((prev) => toggleTheoryBookmark(prev, theoryId));
    setConfirmClearBookmarks(false);
    const shortTitle = theoryTitle
      ? theoryTitle.length > 42
        ? `${theoryTitle.slice(0, 42)}…`
        : theoryTitle
      : 'Materi';
    setBookmarkToast({
      text: willAdd
        ? `"${shortTitle}" disimpan ke Favorit lokal.`
        : `"${shortTitle}" dihapus dari Favorit.`,
      added: willAdd,
    });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setBookmarkToast(null);
      toastTimerRef.current = null;
    }, 2600);
  }, [bookmarkedSet]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const activePathProgress = useMemo(
    () => (activePath ? computeLearningPathProgress(activePath, masteredSet) : null),
    [activePath, masteredSet]
  );

  const activePathIndex = useMemo(() => {
    if (!activePath || !selectedTheory) return -1;
    return activePath.theoryIds.indexOf(selectedTheory.id);
  }, [activePath, selectedTheory]);

  const domainStats = useMemo(() => {
    const masteredByDomain = new Map<TheoryDomainId, number>();
    const bookmarkedByDomain = new Map<TheoryDomainId, number>();
    const resolveDomainId = (id: string): TheoryDomainId | undefined => {
      const m = /^theory-(\d{4,})$/.exec(id);
      if (!m) return undefined;
      const num = Number(m[1]);
      return THEORY_DOMAIN_SUMMARIES.find(
        (d) => num >= d.startIndex && num < d.startIndex + d.theoryCount
      )?.id;
    };
    for (const id of masteredSet) {
      const domId = resolveDomainId(id);
      if (domId) {
        masteredByDomain.set(domId, (masteredByDomain.get(domId) ?? 0) + 1);
      }
    }
    for (const id of bookmarkedSet) {
      const domId = resolveDomainId(id);
      if (domId) {
        bookmarkedByDomain.set(domId, (bookmarkedByDomain.get(domId) ?? 0) + 1);
      }
    }
    return { masteredByDomain, bookmarkedByDomain };
  }, [masteredSet, bookmarkedSet]);

  const isMastered = selectedTheory ? masteredSet.has(selectedTheory.id) : false;
  const isBookmarked = selectedTheory ? bookmarkedSet.has(selectedTheory.id) : false;
  const masteryPct = ((progress.masteredIds.length / TOTAL_THEORY_COUNT) * 100).toFixed(1);

  const clinicEvaluation = useMemo(
    () =>
      evaluatePortfolioClinic({
        portfolio: activePortfolio,
        stocks,
        masteredIds: progress.masteredIds,
        clinicState,
        riskThresholds: {
          maxSingleStockPct: settings.riskMaxSingleStockPct,
          maxSectorPct: settings.riskMaxSectorPct,
          maxDrawdownPct: settings.riskMaxDrawdownPct,
        },
      }),
    [
      activePortfolio,
      stocks,
      progress.masteredIds,
      clinicState,
      settings.riskMaxSingleStockPct,
      settings.riskMaxSectorPct,
      settings.riskMaxDrawdownPct,
    ]
  );

  const hasActiveFilters =
    query.trim().length > 0 ||
    domainId !== 'ALL' ||
    difficulty !== 'ALL' ||
    chartKind !== 'ALL' ||
    status !== 'all';

  const currentFilteredIdx = useMemo(
    () => (selectedTheory ? filtered.findIndex((t) => t.id === selectedTheory.id) : -1),
    [filtered, selectedTheory]
  );

  const prevTheory = useMemo(() => {
    if (activePath && activePathIndex > 0) {
      return getLoadedTheoryById(activePath.theoryIds[activePathIndex - 1]) ?? null;
    }
    if (filtered.length < 2) return null;
    const base = currentFilteredIdx >= 0 ? currentFilteredIdx : 0;
    return filtered[(base - 1 + filtered.length) % filtered.length] ?? null;
  }, [activePath, activePathIndex, filtered, currentFilteredIdx]);

  const nextTheory = useMemo(() => {
    if (activePath && activePathIndex >= 0 && activePathIndex < activePath.theoryIds.length - 1) {
      return getLoadedTheoryById(activePath.theoryIds[activePathIndex + 1]) ?? null;
    }
    if (filtered.length < 2) return null;
    const base = currentFilteredIdx >= 0 ? currentFilteredIdx : 0;
    return filtered[(base + 1) % filtered.length] ?? null;
  }, [activePath, activePathIndex, filtered, currentFilteredIdx]);

  const handlePrevNext = useCallback(
    (delta: -1 | 1) => {
      if (activePath && activePathIndex >= 0) {
        const nextIdx = activePathIndex + delta;
        if (nextIdx >= 0 && nextIdx < activePath.theoryIds.length) {
          setSelectedId(activePath.theoryIds[nextIdx]);
          return;
        }
      }
      if (filtered.length === 0) return;
      const base = currentFilteredIdx >= 0 ? currentFilteredIdx : 0;
      const nextIdx = (base + delta + filtered.length) % filtered.length;
      setSelectedId(filtered[nextIdx].id);
      const targetPage = Math.floor(nextIdx / PAGE_SIZE) + 1;
      setPage(targetPage);
    },
    [activePath, activePathIndex, filtered, currentFilteredIdx]
  );

  // Keyboard shortcuts for Focus Mode and reading navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (examState.open) return;

      if (e.key === 'Escape' && focusMode) {
        setFocusMode(false);
      } else if ((e.key === 'f' || e.key === 'F') && libraryView === 'reader' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setFocusMode((v) => !v);
      } else if (
        (e.key === 'b' || e.key === 'B') &&
        libraryView === 'reader' &&
        selectedTheory &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        handleToggleBookmarkWithFeedback(selectedTheory.id, selectedTheory.title);
      } else if (e.key === 'ArrowLeft' && focusMode) {
        handlePrevNext(-1);
      } else if (e.key === 'ArrowRight' && focusMode) {
        handlePrevNext(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode, libraryView, examState.open, handlePrevNext, handleToggleBookmarkWithFeedback, selectedTheory]);

  const resetFilters = () => {
    setQuery('');
    setDomainId('ALL');
    setDifficulty('ALL');
    setChartKind('ALL');
    setStatus('all');
  };

  const handleOpenTheory = (id: string, switchToReader = false) => {
    setSelectedId(id);
    if (switchToReader) {
      setLibraryView('reader');
    }
  };

  const handleStartScenario = (scenarioId: string) => {
    setSelectedScenarioId(scenarioId);
    setLibraryView('simulator');
  };

  const handleLaunchTutorForTheory = (theoryId: string, suggestedSymbol?: string | null) => {
    setSelectedId(theoryId);
    if (suggestedSymbol) {
      setTutorInitialSymbol(suggestedSymbol);
    }
    setLibraryView('tutor');
  };

  const handleStartPathStep = (pathId: string, theoryId: string) => {
    setActivePathId(pathId);
    setSelectedId(theoryId);
    setLibraryView('reader');
    setDetailTab('intuition');
  };

  const handleOpenShelf = (id: TheoryDomainId) => {
    setActivePathId(null);
    setDomainId(id);
    const meta = THEORY_DOMAIN_SUMMARIES.find((d) => d.id === id);
    const firstLoaded = theories.find((t) => t.domainId === id);
    if (firstLoaded) {
      setSelectedId(firstLoaded.id);
    } else if (meta) {
      setSelectedId(`theory-${String(meta.startIndex).padStart(4, '0')}`);
      void ensureDomainLoaded(id).then(() => {
        setTheories(getLoadedTheoriesSnapshot());
        setLoadedPartsCount(getLoadedPartsCount());
      });
    }
    setPage(1);
    setLibraryView('reader');
  };

  const handleRandom = () => {
    setActivePathId(null);
    const pool = filtered.length > 0 ? filtered : theories;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) {
      setSelectedId(next.id);
      setLibraryView('reader');
    }
  };

  const handleQuizSelect = (idx: number) => {
    if (quizChoice !== null || !selectedTheory) return;
    setQuizChoice(idx);
    const correct = idx === selectedTheory.quiz.answerIndex;
    setProgress((prev) => recordTheoryQuizResult(prev, selectedTheory.id, correct));
  };

  const handleCloudSignIn = async () => {
    setSyncStatus('syncing');
    setSyncNote(null);
    try {
      await googleCloudSignIn();
    } catch (err) {
      setSyncStatus('error');
      setSyncNote(err instanceof Error ? err.message : 'Gagal masuk Google');
    }
  };

  const handleCertificateEarned = (cert: TheoryCertificateRecord) => {
    setCertificates((prev) => {
      const next = mergeCertificates(prev, [cert]);
      saveLocalCertificates(next);
      return next;
    });
    if (cloudUser && cloudUser.emailVerified) {
      saveCloudCertificate(cloudUser.uid, cert).catch(() => {
        setSyncNote('Sertifikat tersimpan lokal (cloud tertunda)');
      });
    }
  };

  const openExam = (scopeType: TheoryCertificateScope, scopeId: string) => {
    setExamState({ open: true, scopeType, scopeId });
  };

  if (!selectedTheory) {
    return (
      <div
        className={embedded ? 'space-y-4' : 'space-y-4 pb-10'}
        data-testid="theory-learning-hub"
      >
        <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-6 space-y-3">
          <p className="text-[11.5px] font-medium text-[var(--wt-blue)] tabular-nums">
            Pustaka Investasi WealthRio · {THEORY_DOMAIN_SUMMARIES.length} Bidang Ilmu · {TOTAL_THEORY_COUNT.toLocaleString('id-ID')} Bacaan
          </p>
          <h1 className="text-[22px] font-semibold text-[var(--wt-text)]">
            {catalogLoadError ? 'Gagal Memuat Pustaka Teori' : 'Menyiapkan Ruang Baca…'}
          </h1>
          <p className="text-[13px] text-[var(--wt-muted)]">
            {catalogLoadError ?? 'Memuat bagian materi aktif secara bertahap agar aplikasi tetap ringan.'}
          </p>
          {catalogLoadError && (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-3.5 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95"
            >
              Muat Ulang
            </button>
          )}
        </div>
      </div>
    );
  }

  const isDcfRelevant =
    selectedTheory.chartKind === 'dcf_compounding' ||
    selectedTheory.domainId === 'value-fundamental' ||
    selectedTheory.domainId === 'corporate-valuation';
  const dcfExpanded = showDcfOverride ?? isDcfRelevant;

  // Shared Reading Body (used both in normal split view and fullscreen Focus Mode)
  const renderReadingBody = (inFocus: boolean) => (
    <div className="space-y-4 min-w-0">
      {/* Active Learning Path Tracker Strip */}
      {activePath && activePathProgress && (
        <div
          className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          data-testid="active-path-tracker"
        >
          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-blue)]">
                Jalur {String(activePath.order).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[var(--wt-text)] truncate">{activePath.title}</span>
              <span aria-hidden="true">·</span>
              <span>
                Langkah {activePathIndex >= 0 ? activePathIndex + 1 : 1}/{activePath.theoryIds.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activePathProgress.pct}% selesai</span>
            </div>
            <div className="h-1 w-full max-w-md rounded-full bg-[var(--wt-elevated)] overflow-hidden">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${activePathProgress.completedCount === 0 ? 0 : Math.max(5, activePathProgress.pct)}%`,
                  backgroundColor: activePath.accentHex,
                }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openExam('path', activePath.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
              Ujian Jalur
            </button>
            <button
              type="button"
              onClick={() => setActivePathId(null)}
              aria-label="Keluar dari jalur belajar"
              title="Tutup bilah jalur belajar"
              className="p-1.5 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Book Chapter Titleplate + Tabbed Reading Deck */}
      <div
        key={selectedTheory.id}
        className="wt-library-chapter-enter rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden transition-shadow duration-300 hover:shadow-[var(--ui5-card-shadow-hover)]"
      >
        <div
          className="wt-library-spine w-full"
          style={{ backgroundColor: selectedDomainMeta?.accentHex || '#8A6526' }}
        />

        {/* Titleplate */}
        <div className="px-5 py-5 sm:px-7 sm:py-6 border-b border-[var(--wt-border)] flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
          <div className="min-w-0 space-y-1.5 max-w-3xl">
            <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-mono text-[var(--wt-blue)]">
                #{String(selectedTheory.index).padStart(4, '0')}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{selectedTheory.domainLabel}</span>
              <span aria-hidden="true"> · </span>
              <span>{selectedTheory.subtopic}</span>
              <span aria-hidden="true"> · </span>
              <span>{DIFF_LABEL[selectedTheory.difficulty]}</span>
            </div>
            <h2
              className={`${inFocus ? 'text-[24px] sm:text-[28px]' : 'text-[20px] sm:text-[23px]'} font-semibold tracking-tight text-[var(--wt-text)] leading-snug [text-wrap:balance]`}
              data-testid={inFocus ? undefined : 'selected-theory-title'}
            >
              {selectedTheory.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)]">
              {selectedTheory.englishTitle} — {selectedTheory.author} ({selectedTheory.year})
            </p>
          </div>

          {!inFocus && (
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Teori sebelumnya"
                onClick={() => handlePrevNext(-1)}
                className="p-2 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
                title="Bacaan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Teori berikutnya"
                onClick={() => handlePrevNext(1)}
                className="p-2 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
                title="Bacaan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="theory-open-tutor-btn"
                onClick={() =>
                  handleLaunchTutorForTheory(
                    selectedTheory.id,
                    extractIdxTickerFromTheory(selectedTheory)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--wt-blue)]/40 bg-[var(--wt-blue)]/10 text-[var(--wt-blue)] hover:bg-[var(--wt-blue)]/15 transition-colors whitespace-nowrap shrink-0"
                title="Bedah rumus dan penerapannya pada emiten BEI bersama Tutor AI"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Bedah dengan Tutor AI
              </button>
              <button
                type="button"
                data-testid="theory-focus-mode-btn"
                onClick={() => setFocusMode(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                title="Buka mode baca layar penuh (pintasan: F)"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Mode Fokus
              </button>
              <button
                type="button"
                data-testid="theory-bookmark-btn"
                onClick={() => handleToggleBookmarkWithFeedback(selectedTheory.id, selectedTheory.title)}
                title={isBookmarked ? 'Hapus dari favorit lokal (pintasan: B)' : 'Simpan ke favorit lokal (pintasan: B)'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-all whitespace-nowrap shrink-0 ${
                  isBookmarked
                    ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                />
                {isBookmarked ? 'Tersimpan' : 'Simpan'}
              </button>
              <button
                type="button"
                data-testid="theory-master-btn"
                onClick={() =>
                  setProgress((prev) => toggleTheoryMastered(prev, selectedTheory.id))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isMastered
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--wt-blue-fill)] text-white hover:opacity-95'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isMastered ? 'Sudah Dikuasai' : 'Tandai Dikuasai'}
              </button>
            </div>
          )}
        </div>

        {/* Chapter Reading Tabs */}
        <div className="px-5 sm:px-7 border-b border-[var(--wt-border)] flex items-center gap-5 overflow-x-auto">
          {[
            { id: 'intuition' as const, label: 'Intuisi & Rumus' },
            { id: 'assumptions' as const, label: 'Asumsi & Batasan' },
            {
              id: 'references' as const,
              label: `Referensi (${selectedTheory.references.length})`,
            },
            { id: 'quiz' as const, label: 'Uji Pemahaman' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={inFocus ? undefined : `detail-tab-${t.id}`}
              onClick={() => setDetailTab(t.id)}
              className={`py-3 text-[12.5px] font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                detailTab === t.id
                  ? 'border-[var(--wt-blue-fill)] text-[var(--wt-text)]'
                  : 'border-transparent text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Chapter Prose Body */}
        <div
          className={`px-5 py-6 sm:px-7 text-[var(--wt-text)] ${
            inFocus ? FONT_SCALE_CLASS[fontScale] : 'text-[14px] leading-[1.72]'
          }`}
        >
          {detailTab === 'intuition' && (
            <div className="space-y-6">
              <div className={`grid grid-cols-1 ${inFocus ? 'gap-6' : 'md:grid-cols-2 gap-6'}`}>
                <section className="space-y-1.5 max-w-[68ch]">
                  <h3 className="text-[12px] font-semibold text-[var(--wt-muted)]">
                    Ringkasan Konsep
                  </h3>
                  <p>{selectedTheory.summary}</p>
                </section>
                <section className="space-y-1.5 max-w-[68ch]">
                  <h3 className="text-[12px] font-semibold text-[var(--wt-muted)]">
                    Intuisi Cepat
                  </h3>
                  <p>{selectedTheory.intuition}</p>
                </section>
              </div>

              <div className="border-y border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 -mx-5 sm:-mx-7 px-5 sm:px-7 py-4 space-y-1.5">
                <div className="text-[11.5px] font-semibold text-[var(--wt-muted)]">
                  Formula Matematis
                </div>
                <div className="font-mono text-[14.5px] font-medium text-[var(--wt-text)] break-words tabular-nums">
                  {selectedTheory.formula}
                </div>
                <p className="text-[12.5px] text-[var(--wt-muted)] max-w-[75ch]">
                  {selectedTheory.variablesNote}
                </p>
              </div>

              <section className="space-y-1.5 max-w-[72ch]">
                <h3 className="text-[12px] font-semibold text-[var(--wt-muted)]">
                  Contoh Penerapan di Pasar Modal Indonesia (BEI / IHSG)
                </h3>
                <p>{selectedTheory.idxExample}</p>
              </section>
            </div>
          )}

          {detailTab === 'assumptions' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[var(--wt-text)] pb-2 border-b border-[var(--wt-border)]">
                  Asumsi Utama Model
                </h3>
                <ul className="space-y-2.5 text-[13.5px] leading-relaxed">
                  {selectedTheory.assumptions.map((item, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="font-mono text-[11.5px] text-[var(--wt-muted)] tabular-nums pt-0.5 shrink-0">
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-[var(--wt-text)] pb-2 border-b border-[var(--wt-border)]">
                  Batasan &amp; Risiko Penerapan
                </h3>
                <ul className="space-y-2.5 text-[13.5px] leading-relaxed">
                  {selectedTheory.limitations.map((item, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="font-mono text-[11.5px] text-[var(--wt-muted)] tabular-nums pt-0.5 shrink-0">
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {detailTab === 'references' && (
            <div className="space-y-3" data-testid={inFocus ? undefined : 'theory-references-list'}>
              <p className="text-[12.5px] text-[var(--wt-muted)] max-w-[70ch]">
                Daftar pustaka akademik, buku kanonik, standar CFA Institute, regulasi OJK, dan fatwa DSN-MUI yang mendasari bacaan ini.
              </p>
              <div className="divide-y divide-[var(--wt-border)] border-t border-[var(--wt-border)]">
                {selectedTheory.references.map((ref) => (
                  <div
                    key={ref.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[13.5px] font-medium text-[var(--wt-text)]">
                        {ref.title}
                      </div>
                      <div className="text-[12px] text-[var(--wt-muted)]">
                        {ref.author} ({ref.year}) · {ref.publication} · {REF_TYPE_LABEL[ref.type]}
                      </div>
                    </div>
                    {ref.url && (
                      <a
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-blue)] hover:bg-[var(--wt-elevated)] shrink-0 whitespace-nowrap transition-colors"
                      >
                        Buka Sumber
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {detailTab === 'quiz' && (
            <div className="space-y-4 max-w-3xl" data-testid={inFocus ? undefined : 'theory-quiz-panel'}>
              <div className="flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-[var(--wt-blue)] mt-1 shrink-0" />
                <p className="text-[14.5px] font-medium text-[var(--wt-text)] leading-snug">
                  {selectedTheory.quiz.question}
                </p>
              </div>

              <div className="space-y-2">
                {selectedTheory.quiz.options.map((opt, idx) => {
                  const picked = quizChoice === idx;
                  const isCorrect = idx === selectedTheory.quiz.answerIndex;
                  let stateStyle =
                    'border-[var(--wt-border)] hover:bg-[var(--wt-elevated)]/60 text-[var(--wt-text)]';
                  if (quizChoice !== null) {
                    if (isCorrect) {
                      stateStyle =
                        'border-emerald-500/70 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                    } else if (picked && !isCorrect) {
                      stateStyle =
                        'border-rose-500/70 bg-rose-500/10 text-rose-700 dark:text-rose-300';
                    } else {
                      stateStyle = 'border-[var(--wt-border)] opacity-60 text-[var(--wt-muted)]';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      data-testid={inFocus ? undefined : `quiz-option-${idx}`}
                      onClick={() => handleQuizSelect(idx)}
                      className={`w-full text-left px-4 py-2.5 rounded-lg border text-[13px] transition-colors ${stateStyle}`}
                    >
                      <span className="font-semibold mr-2 tabular-nums">
                        {String.fromCharCode(65 + idx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>

              {quizChoice !== null && (
                <div className="pt-3 border-t border-[var(--wt-border)] space-y-1 text-[13px]">
                  <div className="font-semibold text-[var(--wt-text)]">
                    {quizChoice === selectedTheory.quiz.answerIndex
                      ? 'Jawaban tepat — hasil kuis tersimpan.'
                      : 'Belum tepat — simak penjelasan berikut.'}
                  </div>
                  <p className="text-[var(--wt-muted)] leading-relaxed">
                    {selectedTheory.quiz.explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Simulation Lab */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
            Simulasi Visual Interaktif
          </h3>
          <span className="text-[11.5px] text-[var(--wt-muted)]">
            {CHART_LABELS[selectedTheory.chartKind]}
          </span>
        </div>
        <TheoryInteractiveChart
          theory={selectedTheory}
          accentHex={selectedDomainMeta?.accentHex || '#8A6526'}
        />
      </section>

      {/* Contextual Actionable Bridge to Terminal Modules */}
      {!inFocus && (
        <TheoryPracticeBridgeBar
          theory={selectedTheory}
          onOpenInlineDcf={() => {
            setShowDcfOverride(true);
            window.setTimeout(() => {
              dcfSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 60);
          }}
        />
      )}

      {/* Collapsible DCF Practice Workbench */}
      {!inFocus && (
        <section
          ref={dcfSectionRef}
          className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden"
        >
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-[var(--wt-text)]">
                  Praktikum Valuasi DCF (WACC &amp; Terminal Growth)
                </div>
                <div className="text-[11.5px] text-[var(--wt-muted)] truncate">
                  Tarik data emiten BEI, uji skenario Bull/Base/Bear, dan unduh memo riset 1 halaman.
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="toggle-dcf-widget"
              onClick={() => setShowDcfOverride(!dcfExpanded)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
            >
              {dcfExpanded ? (
                <>
                  Tutup Lab
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Buka Lab DCF
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
          {dcfExpanded && (
            <div className="border-t border-[var(--wt-border)] p-3 bg-[var(--wt-elevated)]/15">
              <DcfInteractiveWidget />
            </div>
          )}
        </section>
      )}

      {/* Previous / Next Chapter Navigation */}
      {(prevTheory || nextTheory) && (
        <nav
          aria-label="Navigasi antar bacaan"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1"
        >
          {prevTheory && (
            <button
              type="button"
              onClick={() => handlePrevNext(-1)}
              style={{ '--card-accent': selectedDomainMeta?.accentHex || '#8A6526' } as React.CSSProperties}
              className="wt-library-card group text-left rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] px-4 py-3 flex items-center gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]"
            >
              <ChevronLeft className="w-4 h-4 text-[var(--wt-muted)] group-hover:text-[var(--wt-blue)] group-hover:-translate-x-1 transition-all duration-200 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--wt-muted)]">Bacaan sebelumnya</div>
                <div className="text-[12.5px] font-medium text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors truncate">
                  {prevTheory.title}
                </div>
              </div>
            </button>
          )}
          {nextTheory && (
            <button
              type="button"
              onClick={() => handlePrevNext(1)}
              style={{ '--card-accent': selectedDomainMeta?.accentHex || '#8A6526' } as React.CSSProperties}
              className="wt-library-card group text-right rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] px-4 py-3 flex items-center justify-end gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--wt-muted)]">Bacaan berikutnya</div>
                <div className="text-[12.5px] font-medium text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors truncate">
                  {nextTheory.title}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--wt-muted)] group-hover:text-[var(--wt-blue)] group-hover:translate-x-1 transition-all duration-200 shrink-0" />
            </button>
          )}
        </nav>
      )}
    </div>
  );

  return (
    <div
      className={embedded ? 'space-y-4' : 'space-y-4 pb-10'}
      data-testid="theory-learning-hub"
    >
      {/* Library Masthead */}
      <header className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
          <div className="min-w-0 space-y-1.5 max-w-2xl">
            <p className="text-[11.5px] font-medium text-[var(--wt-blue)] tabular-nums">
              Pustaka Investasi WealthRio · {THEORY_DOMAIN_SUMMARIES.length} Bidang Ilmu · {TOTAL_THEORY_COUNT.toLocaleString('id-ID')} Bacaan · {CURATED_LEARNING_PATHS.length} Jalur Belajar
              {loadedPartsCount < TOTAL_THEORY_PARTS && (
                <span className="text-[var(--wt-muted)]"> · Memuat katalog {loadedPartsCount}/{TOTAL_THEORY_PARTS}…</span>
              )}
            </p>
            <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-tight leading-tight text-[var(--wt-text)] [text-wrap:balance]">
              Perpustakaan Teori Investasi
            </h1>
            <p className="text-[13px] leading-relaxed text-[var(--wt-muted)]">
              Ruang baca terstruktur dengan jalur belajar bertahap, simulasi interaktif, ujian bersertifikat progres, dan sinkronisasi cloud lintas perangkat.
            </p>
          </div>

          <div className="flex flex-col gap-3 lg:items-end shrink-0 lg:min-w-[330px]">
            <div className="w-full lg:max-w-[340px] space-y-1.5">
              <div className="flex items-center justify-between gap-4 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                <span>
                  Dikuasai{' '}
                  <strong className="font-semibold text-[var(--wt-text)]">
                    {progress.masteredIds.length}
                  </strong>{' '}
                  / {TOTAL_THEORY_COUNT.toLocaleString('id-ID')}
                </span>
                <span className="font-medium text-[var(--wt-text)]">{masteryPct}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                <div
                  className="h-full bg-[var(--wt-blue-fill)] transition-all duration-300"
                  style={{
                    width: `${
                      progress.masteredIds.length === 0
                        ? 0
                        : Math.min(100, Math.max(1.5, Number(masteryPct)))
                    }%`,
                  }}
                />
              </div>
              <div className="flex flex-wrap items-center lg:justify-end gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--wt-muted)] tabular-nums">
                <button
                  type="button"
                  onClick={() => setLibraryView('favorites')}
                  className="hover:text-[var(--wt-blue)] transition-colors underline-offset-2 hover:underline"
                  title="Buka daftar favorit lokal"
                >
                  {progress.bookmarkedIds.length} tersimpan
                </button>
                <span aria-hidden="true">·</span>
                <span>{progress.quizCorrectIds.length} kuis benar</span>
                <span aria-hidden="true">·</span>
                <span>{certificates.length} sertifikat</span>
                <span aria-hidden="true">·</span>
                <span>Streak {progress.streakDays} hr</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center lg:justify-end gap-2">
              <button
                type="button"
                data-testid="header-clinic-indicator"
                onClick={() => setLibraryView('clinic')}
                title="Buka Klinik Rekomendasi Teori dari Portofolio Aktif"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  clinicEvaluation.counts.highOpen > 0
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/15'
                    : clinicEvaluation.counts.open > 0
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                {clinicEvaluation.counts.open > 0
                  ? `Klinik: ${clinicEvaluation.counts.open} temuan${
                      clinicEvaluation.counts.highOpen > 0
                        ? ` (${clinicEvaluation.counts.highOpen} prioritas)`
                        : ''
                    }`
                  : 'Klinik: Portofolio Terjaga'}
              </button>
              {cloudUser ? (
                <span
                  className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--wt-muted)] pr-1"
                  title={syncNote ?? cloudUser.email ?? 'Akun Google tersambung'}
                >
                  <Cloud className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  {syncStatus === 'syncing'
                    ? 'Menyimpan...'
                    : syncStatus === 'error'
                      ? 'Sync tertunda'
                      : 'Tersinkron cloud'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleCloudSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                >
                  <Cloud className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  Sinkron Cloud
                </button>
              )}
              <button
                type="button"
                data-testid="theory-exam-btn"
                onClick={() =>
                  openExam(
                    domainId !== 'ALL' ? 'domain' : 'library',
                    domainId !== 'ALL' ? domainId : 'all'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                <Award className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Ujian Progres
              </button>
              <button
                type="button"
                data-testid="theory-random-btn"
                onClick={handleRandom}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Acak Bacaan
              </button>
            </div>
            {syncNote && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">{syncNote}</p>
            )}
          </div>
        </div>
      </header>

      {/* Library Navigation & Search Controls */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] px-4 py-3.5 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* Library View Switcher */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] self-start shrink-0 overflow-x-auto max-w-full"
            role="tablist"
            aria-label="Tampilan perpustakaan"
          >
            {[
              { id: 'reader' as const, label: 'Ruang Baca', icon: BookOpen },
              {
                id: 'favorites' as const,
                label: `Favorit (${progress.bookmarkedIds.length})`,
                icon: Bookmark,
              },
              { id: 'formulas' as const, label: 'Rumus Cepat', icon: Calculator },
              { id: 'cases' as const, label: 'Studi Kasus BEI', icon: Landmark },
              { id: 'simulator' as const, label: 'Simulasi BEI', icon: Compass },
              { id: 'phenomenon-lab' as const, label: 'Lab Fenomena', icon: Activity },
              { id: 'pattern-lab' as const, label: 'Lab Pola & Bias', icon: TrendingUp },
              { id: 'bubble-lab' as const, label: 'Lab Siklus Bubble', icon: Scale },
              { id: 'anatomy-lab' as const, label: 'Lab Anatomi', icon: GitBranch },
              { id: 'earnings-lab' as const, label: 'Lab Anomali Laba', icon: FileSpreadsheet },
              { id: 'rotation-lab' as const, label: 'Lab Rotasi Sektor', icon: RefreshCw },
              { id: 'value-trap-lab' as const, label: 'Lab Jebakan Valuasi', icon: ShieldAlert },
              { id: 'correlation-lab' as const, label: 'Lab Korelasi Krisis', icon: Grid },
              { id: 'corporate-lab' as const, label: 'Lab Aksi Korporasi', icon: Layers },
              { id: 'overtrading-lab' as const, label: 'Lab Overtrading', icon: Repeat },
              { id: 'orderbook-lab' as const, label: 'Lab Orderbook', icon: BarChart2 },
              { id: 'sentiment-bandar-lab' as const, label: 'Lab Sentimen & Bandar', icon: Newspaper },
              { id: 'arbitrage-lab' as const, label: 'Lab Arbitrase BEI', icon: ArrowLeftRight },
              { id: 'accumulation-lab' as const, label: 'Lab Akumulasi & Distribusi', icon: Radar },
              { id: 'ipo-lockup-lab' as const, label: 'Lab IPO & Lock-Up', icon: Rocket },
              { id: 'cyclical-valuation-lab' as const, label: 'Lab Siklikal PE vs PBV', icon: Gauge },
              { id: 'margin-call-lab' as const, label: 'Lab Margin Call', icon: Flame },
              { id: 'cross-liquidity-lab' as const, label: 'Lab Likuiditas Silang', icon: EyeOff },
              { id: 'tutor' as const, label: 'Tutor AI', icon: Sparkles },
              {
                id: 'clinic' as const,
                label:
                  clinicEvaluation.counts.open > 0
                    ? `Klinik Portofolio (${clinicEvaluation.counts.open})`
                    : 'Klinik Portofolio',
                icon: Stethoscope,
              },
              { id: 'concept-map' as const, label: 'Peta Konsep', icon: Network },
              { id: 'paths' as const, label: 'Jalur Belajar', icon: Route },
              { id: 'shelves' as const, label: 'Rak Bidang Ilmu', icon: LayoutGrid },
              { id: 'catalog' as const, label: 'Daftar Katalog', icon: List },
            ].map((view) => {
              const Icon = view.icon;
              const isActive = libraryView === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  role="tab"
                  data-testid={`library-tab-${view.id}`}
                  aria-selected={isActive}
                  onClick={() => setLibraryView(view.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {view.label}
                </button>
              );
            })}
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 flex-1 xl:max-w-4xl">
            <div className="relative sm:col-span-2 lg:col-span-5">
              <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                data-testid="theory-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari judul, penulis, kode, atau contoh BEI..."
                className="w-full h-9 pl-8.5 pr-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
              />
            </div>

            <select
              aria-label="Filter tingkat kesulitan"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as TheoryDifficulty | 'ALL')}
              className="lg:col-span-2 h-9 px-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
            >
              <option value="ALL">Semua Level</option>
              <option value="PEMULA">Pemula</option>
              <option value="MENENGAH">Menengah</option>
              <option value="LANJUTAN">Lanjutan</option>
            </select>

            <select
              aria-label="Filter status belajar"
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              className="lg:col-span-2 h-9 px-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
            >
              <option value="all">Semua Status</option>
              <option value="unmastered">Belum Dikuasai</option>
              <option value="mastered">Sudah Dikuasai</option>
              <option value="bookmarked">Favorit</option>
            </select>

            <select
              aria-label="Filter jenis simulator grafik"
              value={chartKind}
              onChange={(e) => setChartKind(e.target.value as TheoryChartKind | 'ALL')}
              className="lg:col-span-3 h-9 px-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
            >
              <option value="ALL">Semua Simulasi (12)</option>
              {(Object.keys(CHART_LABELS) as TheoryChartKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {CHART_LABELS[kind]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Horizontal Shelf Filter Tabs */}
        <div className="pt-2 border-t border-[var(--wt-border)] flex items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setDomainId('ALL')}
              className={`shrink-0 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                domainId === 'ALL'
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              Semua Rak ({TOTAL_THEORY_COUNT})
            </button>
            {THEORY_DOMAIN_SUMMARIES.map((d) => (
              <button
                key={d.id}
                type="button"
                data-testid={`domain-filter-${d.id}`}
                onClick={() => setDomainId(d.id)}
                className={`shrink-0 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                  domainId === d.id
                    ? 'bg-[var(--wt-blue-fill)] text-white'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {String(d.order).padStart(2, '0')}. {d.shortLabel} ({d.theoryCount})
              </button>
            ))}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
              title="Reset semua filter pencarian"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </section>

      {/* VIEW: Daftar Favorit Lokal */}
      {libraryView === 'favorites' && (
        <section className="space-y-4" data-testid="theory-favorites-view" aria-label="Daftar favorit lokal">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <div>
              <h2 className="text-[17px] font-semibold text-[var(--wt-text)]">
                Daftar Favorit Lokal
              </h2>
              <p className="text-[12.5px] text-[var(--wt-muted)]">
                Materi dan kartu teori yang Anda tandai tersimpan otomatis di peramban ini agar mudah dibuka kembali.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                {bookmarkedTheories.length} ditampilkan · {progress.bookmarkedIds.length} total tersimpan
              </span>
              {progress.bookmarkedIds.length > 0 && (
                confirmClearBookmarks ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="favorites-confirm-clear-btn"
                      onClick={() => {
                        setProgress((prev) => ({ ...prev, bookmarkedIds: [] }));
                        setConfirmClearBookmarks(false);
                        setBookmarkToast({ text: 'Semua favorit lokal telah dihapus.', added: false });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11.5px] font-medium hover:bg-rose-700 transition-colors whitespace-nowrap"
                    >
                      Ya, Hapus Semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearBookmarks(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="favorites-clear-btn"
                    onClick={() => setConfirmClearBookmarks(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-500/40 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Bersihkan
                  </button>
                )
              )}
            </div>
          </div>

          {progress.bookmarkedIds.length === 0 ? (
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-10 text-center space-y-3">
              <Bookmark className="w-7 h-7 text-[var(--wt-muted)] mx-auto opacity-70" />
              <div className="space-y-1">
                <h3 className="text-[15px] font-semibold text-[var(--wt-text)]">
                  Belum ada materi favorit tersimpan
                </h3>
                <p className="text-[12.5px] text-[var(--wt-muted)] max-w-md mx-auto">
                  Klik ikon bookmark di daftar isi Ruang Baca, kartu jalur belajar, katalog, atau tekan tombol <kbd className="px-1.5 py-0.5 rounded bg-[var(--wt-elevated)] font-mono text-[11px]">B</kbd> saat membaca untuk menyimpan materi penting.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLibraryView('reader')}
                  className="px-3.5 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity"
                >
                  Jelajahi Ruang Baca
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryView('shelves')}
                  className="px-3.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  Lihat Rak Bidang Ilmu
                </button>
              </div>
            </div>
          ) : bookmarkedTheories.length === 0 ? (
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-8 text-center space-y-2.5">
              <p className="text-[13px] text-[var(--wt-muted)]">
                Tidak ada materi favorit yang cocok dengan filter pencarian aktif saat ini.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {bookmarkedTheories.map((item) => {
                const domainMeta = THEORY_DOMAIN_SUMMARIES.find((d) => d.id === item.domainId);
                const itemMastered = masteredSet.has(item.id);
                return (
                  <article
                    key={item.id}
                    data-testid={`favorite-card-${item.id}`}
                    style={{ '--card-accent': domainMeta?.accentHex || '#8A6526' } as React.CSSProperties}
                    className="wt-library-card group rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] flex flex-col"
                  >
                    <div
                      className="wt-library-spine w-full"
                      style={{ backgroundColor: domainMeta?.accentHex || '#8A6526' }}
                    />
                    <div className="p-4 flex-1 flex flex-col gap-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 text-[11px] text-[var(--wt-muted)] tabular-nums truncate">
                          <span className="font-mono font-semibold text-[var(--wt-text)]">
                            #{String(item.index).padStart(4, '0')} · {item.code}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.domainLabel}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleBookmarkWithFeedback(item.id, item.title)}
                          aria-label={`Hapus ${item.title} dari favorit`}
                          title="Hapus dari favorit lokal"
                          className="p-1.5 -m-1 rounded-md text-amber-500 hover:bg-amber-500/10 transition-colors shrink-0"
                        >
                          <Bookmark className="w-4 h-4 fill-current" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleOpenTheory(item.id, true)}
                        className="text-left space-y-1.5 flex-1 flex flex-col focus-visible:outline-none"
                      >
                        <h3 className="text-[14.5px] font-semibold leading-snug text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors">
                          {item.title}
                        </h3>
                        <p className="text-[12px] leading-relaxed text-[var(--wt-muted)] line-clamp-2">
                          {item.summary}
                        </p>
                        <div className="mt-auto pt-2 text-[11px] text-[var(--wt-muted)]">
                          {item.author} ({item.year}) · {DIFF_LABEL[item.difficulty]}
                        </div>
                      </button>

                      <div className="pt-2.5 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 text-[11.5px]">
                        <span className="inline-flex items-center gap-1">
                          {itemMastered ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Dikuasai
                            </span>
                          ) : (
                            <span className="text-[var(--wt-muted)]">Siap dibaca</span>
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenTheory(item.id, true)}
                          className="font-medium text-[var(--wt-text)] hover:text-[var(--wt-blue)] transition-colors"
                        >
                          Buka di Ruang Baca →
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* VIEW: Glosarium & Kalkulator Rumus Cepat */}
      {libraryView === 'formulas' && (
        <TheoryFormulaCheatSheetView
          searchQuery={query}
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Studi Kasus Historis BEI */}
      {libraryView === 'cases' && (
        <TheoryBeiCaseStudiesView
          searchQuery={query}
          focusedCaseId={focusedCaseId}
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
          onStartScenario={handleStartScenario}
        />
      )}

      {/* VIEW: Mode Simulasi Keputusan Pasar BEI */}
      {libraryView === 'simulator' && (
        <TheoryDecisionSimulatorView
          searchQuery={query}
          selectedScenarioId={selectedScenarioId}
          onSelectScenario={setSelectedScenarioId}
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
          onCreditTheoryMastery={(theoryId, isOptimal) =>
            setProgress((prev) => recordTheoryQuizResult(prev, theoryId, isOptimal))
          }
        />
      )}

      {/* VIEW: Lab Fenomena Pasar (Regulasi BEI, Bandar & Arus Dana Asing) */}
      {libraryView === 'phenomenon-lab' && (
        <TheoryPhenomenonLabView
          localState={phenomenonLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setPhenomenonLabState((prev) => {
              const next: PhenomenonLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              savePhenomenonLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setPhenomenonLabState((prev) => {
              const exp = prev.experiments[scenarioId];
              if (!exp) return prev;
              const next: PhenomenonLabLocalState = {
                ...prev,
                experiments: {
                  ...prev.experiments,
                  [scenarioId]: {
                    ...exp,
                    playheadIndex,
                    updatedAtIso: new Date().toISOString(),
                  },
                },
                updatedAtIso: new Date().toISOString(),
              };
              savePhenomenonLabState(next);
              return next;
            })
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimal) => {
            setPhenomenonLabState((prev) =>
              recordPhenomenonDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) => recordTheoryQuizResult(prev, theoryId, isOptimal));
          }}
          onUpdateSandboxParams={(scenarioId, patch) =>
            setPhenomenonLabState((prev) =>
              updatePhenomenonSandboxParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setPhenomenonLabState((prev) =>
              updatePhenomenonReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setPhenomenonLabState((prev) => resetPhenomenonScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Pola & Bias (Tebak Pola Grafik & Simulasi Monte Carlo Perilaku) */}
      {libraryView === 'pattern-lab' && (
        <TheoryPatternBiasLabView
          localState={patternLabState}
          searchQuery={query}
          onSelectCase={(caseId) =>
            setPatternLabState((prev) => {
              const next: PatternLabLocalState = {
                ...prev,
                activeCaseId: caseId,
                updatedAtIso: new Date().toISOString(),
              };
              savePatternLabState(next);
              return next;
            })
          }
          onSubmitGuess={(caseId, optionId, theoryId, isCorrect) => {
            setPatternLabState((prev) => recordPatternGuess(prev, caseId, optionId));
            setProgress((prev) => recordTheoryQuizResult(prev, theoryId, isCorrect));
          }}
          onToggleReveal={(caseId, revealed) =>
            setPatternLabState((prev) => togglePatternRevealOnly(prev, caseId, revealed))
          }
          onChangeSliders={(caseId, patch) =>
            setPatternLabState((prev) => updatePatternSliderParams(prev, caseId, patch))
          }
          onChangeReflection={(caseId, note) =>
            setPatternLabState((prev) => updatePatternReflection(prev, caseId, note))
          }
          onResetCase={(caseId) =>
            setPatternLabState((prev) => resetPatternCase(prev, caseId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Siklus Bubble, Euforia & Panic Selling (Duel Kontrarian vs Ikut Arus) */}
      {libraryView === 'bubble-lab' && (
        <TheoryBubbleCycleLabView
          localState={bubbleLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setBubbleLabState((prev) => {
              const next: BubbleCycleLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveBubbleLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setBubbleLabState((prev) =>
              updateBubblePlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimal) => {
            setBubbleLabState((prev) =>
              recordBubbleDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) => recordTheoryQuizResult(prev, theoryId, isOptimal));
          }}
          onUpdateSandboxParams={(scenarioId, patch) =>
            setBubbleLabState((prev) =>
              updateBubbleSandboxParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setBubbleLabState((prev) =>
              updateBubbleReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setBubbleLabState((prev) => resetBubbleScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Anatomi Fenomena (Peta Sebab-Akibat, Dampak Pilihan Aksi & Playbook) */}
      {libraryView === 'anatomy-lab' && (
        <TheoryAnatomyLabView
          localState={anatomyLabState}
          searchQuery={query}
          onSelectCase={(caseId) =>
            setAnatomyLabState((prev) => {
              const next: AnatomyLabLocalState = {
                ...prev,
                activeCaseId: caseId,
                updatedAtIso: new Date().toISOString(),
              };
              saveAnatomyLabState(next);
              return next;
            })
          }
          onSelectCausalStep={(caseId, stepOrder) =>
            setAnatomyLabState((prev) =>
              setAnatomyActiveCausalStep(prev, caseId, stepOrder)
            )
          }
          onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
            setAnatomyLabState((prev) =>
              recordAnatomyActionChoice(prev, caseId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeImpactParams={(caseId, patch) =>
            setAnatomyLabState((prev) =>
              updateAnatomyImpactParams(prev, caseId, patch)
            )
          }
          onTogglePlaybookItem={(caseId, itemId) =>
            setAnatomyLabState((prev) =>
              toggleAnatomyPlaybookItem(prev, caseId, itemId)
            )
          }
          onChangeReflection={(caseId, note) =>
            setAnatomyLabState((prev) =>
              updateAnatomyReflection(prev, caseId, note)
            )
          }
          onResetCase={(caseId) =>
            setAnatomyLabState((prev) => resetAnatomyCase(prev, caseId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Anomali Laba (Sell on News, PEAD & Overreaksi Berita) */}
      {libraryView === 'earnings-lab' && (
        <TheoryEarningsAnomalyLabView
          localState={earningsLabState}
          searchQuery={query}
          onSelectCase={(caseId) =>
            setEarningsLabState((prev) => {
              const next: EarningsAnomalyLabLocalState = {
                ...prev,
                activeCaseId: caseId,
                updatedAtIso: new Date().toISOString(),
              };
              saveEarningsLabState(next);
              return next;
            })
          }
          onChangePlayhead={(caseId, playheadIndex) =>
            setEarningsLabState((prev) =>
              updateEarningsPlayhead(prev, caseId, playheadIndex)
            )
          }
          onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
            setEarningsLabState((prev) =>
              recordEarningsActionChoice(prev, caseId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(caseId, patch) =>
            setEarningsLabState((prev) =>
              updateEarningsParams(prev, caseId, patch)
            )
          }
          onChangeReflection={(caseId, note) =>
            setEarningsLabState((prev) =>
              updateEarningsReflection(prev, caseId, note)
            )
          }
          onResetCase={(caseId) =>
            setEarningsLabState((prev) => resetEarningsCase(prev, caseId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Rotasi Sektor & Arus Dana Asing vs Ritel */}
      {libraryView === 'rotation-lab' && (
        <TheorySectorRotationLabView
          localState={rotationLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setRotationLabState((prev) => {
              const next: SectorRotationLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveSectorRotationLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setRotationLabState((prev) =>
              updateRotationPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onFocusSector={(scenarioId, sectorId) =>
            setRotationLabState((prev) =>
              updateRotationFocusedSector(prev, scenarioId, sectorId)
            )
          }
          onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
            setRotationLabState((prev) =>
              recordRotationActionChoice(prev, scenarioId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setRotationLabState((prev) =>
              updateRotationParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setRotationLabState((prev) =>
              updateRotationReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setRotationLabState((prev) => resetRotationScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Jebakan Valuasi (Value Trap) vs Pertumbuhan Semu */}
      {libraryView === 'value-trap-lab' && (
        <TheoryValueTrapLabView
          localState={valueTrapLabState}
          searchQuery={query}
          onSelectCase={(caseId) =>
            setValueTrapLabState((prev) => {
              const next: ValueTrapLabLocalState = {
                ...prev,
                activeCaseId: caseId,
                updatedAtIso: new Date().toISOString(),
              };
              saveValueTrapLabState(next);
              return next;
            })
          }
          onSelectCausalStep={(caseId, stepOrder) =>
            setValueTrapLabState((prev) =>
              setValueTrapCausalStep(prev, caseId, stepOrder)
            )
          }
          onSelectAction={(caseId, actionId, theoryId, isOptimalOrPrudent) => {
            setValueTrapLabState((prev) =>
              recordValueTrapActionChoice(prev, caseId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(caseId, patch) =>
            setValueTrapLabState((prev) =>
              updateValueTrapParams(prev, caseId, patch)
            )
          }
          onChangeReflection={(caseId, note) =>
            setValueTrapLabState((prev) =>
              updateValueTrapReflection(prev, caseId, note)
            )
          }
          onResetCase={(caseId) =>
            setValueTrapLabState((prev) => resetValueTrapCase(prev, caseId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Ilusi Diversifikasi & Korelasi Saat Krisis */}
      {libraryView === 'correlation-lab' && (
        <TheoryCorrelationCrisisLabView
          localState={correlationLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setCorrelationLabState((prev) => {
              const next: CorrelationCrisisLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveCorrelationCrisisLabState(next);
              return next;
            })
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setCorrelationLabState((prev) =>
              setCorrelationTransmissionStep(prev, scenarioId, stepOrder)
            )
          }
          onChangeMatrixMode={(scenarioId, mode) =>
            setCorrelationLabState((prev) =>
              setCorrelationMatrixMode(prev, scenarioId, mode)
            )
          }
          onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
            setCorrelationLabState((prev) =>
              recordCorrelationActionChoice(prev, scenarioId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setCorrelationLabState((prev) =>
              updateCorrelationParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setCorrelationLabState((prev) =>
              updateCorrelationReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setCorrelationLabState((prev) => resetCorrelationScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Jebakan Aksi Korporasi & Likuiditas Tipis */}
      {libraryView === 'corporate-lab' && (
        <TheoryCorporateActionLabView
          localState={corporateLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setCorporateLabState((prev) => {
              const next: CorporateActionLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveCorporateActionLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setCorporateLabState((prev) =>
              updateCorporateActionPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setCorporateLabState((prev) =>
              recordCorporateActionDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setCorporateLabState((prev) =>
              updateCorporateActionParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setCorporateLabState((prev) =>
              updateCorporateActionReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setCorporateLabState((prev) => resetCorporateActionScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Erosi Overtrading & Bias Eksekusi Investor */}
      {libraryView === 'overtrading-lab' && (
        <TheoryOvertradingLabView
          localState={overtradingLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setOvertradingLabState((prev) => {
              const next: OvertradingLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveOvertradingLabState(next);
              return next;
            })
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setOvertradingLabState((prev) =>
              setOvertradingCascadeStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
            setOvertradingLabState((prev) =>
              recordOvertradingActionChoice(prev, scenarioId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setOvertradingLabState((prev) =>
              updateOvertradingParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setOvertradingLabState((prev) =>
              updateOvertradingReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setOvertradingLabState((prev) => resetOvertradingScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Manipulasi Orderbook & Fake Breakout */}
      {libraryView === 'orderbook-lab' && (
        <TheoryOrderbookLabView
          localState={orderbookLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setOrderbookLabState((prev) => {
              const next: OrderbookLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveOrderbookLabState(next);
              return next;
            })
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setOrderbookLabState((prev) =>
              setOrderbookCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectAction={(scenarioId, actionId, theoryId, isOptimalOrPrudent) => {
            setOrderbookLabState((prev) =>
              recordOrderbookActionChoice(prev, scenarioId, actionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setOrderbookLabState((prev) =>
              updateOrderbookParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setOrderbookLabState((prev) =>
              updateOrderbookReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setOrderbookLabState((prev) => resetOrderbookScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Sentimen Media & Akumulasi Bandar (Bandarmologi) */}
      {libraryView === 'sentiment-bandar-lab' && (
        <TheorySentimentBandarLabView
          localState={sentimentBandarLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setSentimentBandarLabState((prev) => {
              const next: SentimentBandarLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveSentimentBandarLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setSentimentBandarLabState((prev) =>
              setSentimentBandarPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setSentimentBandarLabState((prev) =>
              setSentimentBandarCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setSentimentBandarLabState((prev) =>
              recordSentimentBandarDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setSentimentBandarLabState((prev) =>
              updateSentimentBandarParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setSentimentBandarLabState((prev) =>
              updateSentimentBandarReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setSentimentBandarLabState((prev) =>
              resetSentimentBandarScenario(prev, scenarioId)
            )
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Arbitrase & Efisiensi Pasar BEI */}
      {libraryView === 'arbitrage-lab' && (
        <TheoryArbitrageLabView
          localState={arbitrageLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setArbitrageLabState((prev) => {
              const next: ArbitrageLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveArbitrageLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setArbitrageLabState((prev) =>
              setArbitragePlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setArbitrageLabState((prev) =>
              setArbitrageCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setArbitrageLabState((prev) =>
              recordArbitrageDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setArbitrageLabState((prev) =>
              updateArbitrageParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setArbitrageLabState((prev) =>
              updateArbitrageReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setArbitrageLabState((prev) => resetArbitrageScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Akumulasi Bandar & Distribusi Tersembunyi */}
      {libraryView === 'accumulation-lab' && (
        <TheoryAccumulationLabView
          localState={accumulationLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setAccumulationLabState((prev) => {
              const next: AccumulationLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveAccumulationLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setAccumulationLabState((prev) =>
              setAccumulationPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setAccumulationLabState((prev) =>
              setAccumulationCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setAccumulationLabState((prev) =>
              recordAccumulationDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setAccumulationLabState((prev) =>
              updateAccumulationParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setAccumulationLabState((prev) =>
              updateAccumulationReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setAccumulationLabState((prev) => resetAccumulationScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Jebakan IPO, Lock-Up & Hype Saham Baru */}
      {libraryView === 'ipo-lockup-lab' && (
        <TheoryIpoLockupLabView
          localState={ipoLockupLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setIpoLockupLabState((prev) => {
              const next: IpoLockupLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveIpoLockupLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setIpoLockupLabState((prev) =>
              setIpoLockupPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setIpoLockupLabState((prev) =>
              setIpoLockupCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setIpoLockupLabState((prev) =>
              recordIpoLockupDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setIpoLockupLabState((prev) =>
              updateIpoLockupParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setIpoLockupLabState((prev) =>
              updateIpoLockupReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setIpoLockupLabState((prev) => resetIpoLockupScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Valuasi Siklikal & Jebakan PE vs PBV Band */}
      {libraryView === 'cyclical-valuation-lab' && (
        <TheoryCyclicalValuationLabView
          localState={cyclicalValuationLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setCyclicalValuationLabState((prev) => {
              const next: CyclicalValuationLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveCyclicalValuationLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setCyclicalValuationLabState((prev) =>
              setCyclicalPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setCyclicalValuationLabState((prev) =>
              setCyclicalCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setCyclicalValuationLabState((prev) =>
              recordCyclicalDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setCyclicalValuationLabState((prev) =>
              updateCyclicalParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setCyclicalValuationLabState((prev) =>
              updateCyclicalReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setCyclicalValuationLabState((prev) => resetCyclicalScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Margin Call & Likuidasi Berantai */}
      {libraryView === 'margin-call-lab' && (
        <TheoryMarginCallLabView
          localState={marginCallLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setMarginCallLabState((prev) => {
              const next: MarginCallLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveMarginCallLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setMarginCallLabState((prev) =>
              setMarginPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setMarginCallLabState((prev) =>
              setMarginCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setMarginCallLabState((prev) =>
              recordMarginDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setMarginCallLabState((prev) =>
              updateMarginParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setMarginCallLabState((prev) =>
              updateMarginReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setMarginCallLabState((prev) => resetMarginScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Lab Likuiditas Silang & Penetrasi Blok Saham */}
      {libraryView === 'cross-liquidity-lab' && (
        <TheoryCrossLiquidityLabView
          localState={crossLiquidityLabState}
          searchQuery={query}
          onSelectScenario={(scenarioId) =>
            setCrossLiquidityLabState((prev) => {
              const next: CrossLiquidityLabLocalState = {
                ...prev,
                activeScenarioId: scenarioId,
                updatedAtIso: new Date().toISOString(),
              };
              saveCrossLiquidityLabState(next);
              return next;
            })
          }
          onChangePlayhead={(scenarioId, playheadIndex) =>
            setCrossLiquidityLabState((prev) =>
              setCrossLiquidityPlayhead(prev, scenarioId, playheadIndex)
            )
          }
          onSelectStep={(scenarioId, stepOrder) =>
            setCrossLiquidityLabState((prev) =>
              setCrossLiquidityCausalStep(prev, scenarioId, stepOrder)
            )
          }
          onSelectDecision={(scenarioId, checkpointId, optionId, theoryId, isOptimalOrPrudent) => {
            setCrossLiquidityLabState((prev) =>
              recordCrossLiquidityDecision(prev, scenarioId, checkpointId, optionId)
            );
            setProgress((prev) =>
              recordTheoryQuizResult(prev, theoryId, isOptimalOrPrudent)
            );
          }}
          onChangeParams={(scenarioId, patch) =>
            setCrossLiquidityLabState((prev) =>
              updateCrossLiquidityParams(prev, scenarioId, patch)
            )
          }
          onChangeReflection={(scenarioId, note) =>
            setCrossLiquidityLabState((prev) =>
              updateCrossLiquidityReflection(prev, scenarioId, note)
            )
          }
          onResetScenario={(scenarioId) =>
            setCrossLiquidityLabState((prev) => resetCrossLiquidityScenario(prev, scenarioId))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
        />
      )}

      {/* VIEW: Tutor AI Bedah Teori & Emiten BEI */}
      {libraryView === 'tutor' && (
        <TheoryTutorView
          activeTheory={selectedTheory}
          availableTheories={theories}
          initialSymbol={tutorInitialSymbol}
          threads={tutorThreads}
          cloudSyncEnabled={Boolean(cloudUser && cloudUser.emailVerified)}
          onSelectTheory={(tid) => setSelectedId(tid)}
          onOpenTheoryInReader={(tid) => handleOpenTheory(tid, true)}
          onThreadsChange={setTutorThreads}
          onPersistCloudThread={(thread) => {
            if (cloudUser && cloudUser.emailVerified) {
              saveCloudTutorThread(cloudUser.uid, thread).catch(() => {
                setSyncNote('Sesi Tutor AI tersimpan lokal (cloud tertunda)');
              });
            }
          }}
          onDeleteCloudThread={(threadId) => {
            if (cloudUser && cloudUser.emailVerified) {
              deleteCloudTutorThread(cloudUser.uid, threadId).catch(() => {
                // Local delete already applied
              });
            }
          }}
        />
      )}

      {/* VIEW: Klinik Rekomendasi Teori dari Portofolio Aktif */}
      {libraryView === 'clinic' && (
        <TheoryPortfolioClinicView
          evaluation={clinicEvaluation}
          portfolios={portfolios.map((p) => ({
            id: p.id,
            name: p.name,
            holdingsCount: p.summary.holdings.filter((h) => h.units > 0).length,
          }))}
          activePortfolioId={activePortfolioId}
          searchQuery={query}
          cloudSyncEnabled={Boolean(cloudUser && cloudUser.emailVerified)}
          syncStatus={syncStatus}
          onSelectPortfolio={setActivePortfolioId}
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
          onToggleTheoryMastered={(tid) =>
            setProgress((prev) => toggleTheoryMastered(prev, tid))
          }
          onLaunchTutor={handleLaunchTutorForTheory}
          onStartScenario={handleStartScenario}
          onOpenCaseStudy={(caseId) => {
            setFocusedCaseId(caseId);
            setLibraryView('cases');
          }}
          onSetTriageStatus={(ruleId, status) =>
            setClinicState((prev) => updateClinicEntry(prev, ruleId, { status }))
          }
          onChangeNote={(ruleId, note) =>
            setClinicState((prev) => updateClinicEntry(prev, ruleId, { note }))
          }
        />
      )}

      {/* VIEW: Matriks Keterkaitan & Peta Konsep Antar-Teori */}
      {libraryView === 'concept-map' && (
        <TheoryConceptMapView
          localState={conceptMapState}
          masteredSet={masteredSet}
          searchQuery={query}
          onChangeCenterTheory={(theoryId) => {
            if (theoryId in CONCEPT_ANCHOR_CATALOG) {
              setConceptMapState((prev) => ({
                ...prev,
                lastCenterTheoryId: theoryId,
                updatedAtIso: new Date().toISOString(),
              }));
            }
          }}
          onTogglePinEdge={(edgeId) =>
            setConceptMapState((prev) => togglePinnedConceptEdge(prev, edgeId))
          }
          onChangeNote={(edgeId, note) =>
            setConceptMapState((prev) => updateConceptSynthesisNote(prev, edgeId, note))
          }
          onResetLocalNotes={() =>
            setConceptMapState((prev) => ({
              ...createDefaultConceptMapState(),
              lastCenterTheoryId: prev.lastCenterTheoryId,
              updatedAtIso: new Date().toISOString(),
            }))
          }
          onOpenTheory={(tid) => handleOpenTheory(tid, true)}
          onToggleTheoryMastered={(tid) =>
            setProgress((prev) => toggleTheoryMastered(prev, tid))
          }
          onLaunchTutor={handleLaunchTutorForTheory}
          onOpenCaseStudy={(caseId) => {
            setFocusedCaseId(caseId);
            setLibraryView('cases');
          }}
        />
      )}

      {/* VIEW: Jalur Belajar Terkurasi Bertahap */}
      {libraryView === 'paths' && (
        <TheoryLearningPathsView
          masteredSet={masteredSet}
          bookmarkedSet={bookmarkedSet}
          activePathId={activePathId}
          certificates={certificates}
          onStartPathStep={handleStartPathStep}
          onToggleBookmark={handleToggleBookmarkWithFeedback}
          onStartExam={(scopeType, scopeId) => openExam(scopeType, scopeId)}
        />
      )}

      {/* VIEW: Rak Bidang Ilmu */}
      {libraryView === 'shelves' && (
        <section className="space-y-3" aria-label={`Rak ${THEORY_DOMAIN_SUMMARIES.length} bidang ilmu`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--wt-text)]">
                Rak Bidang Ilmu
              </h2>
              <p className="text-[12px] text-[var(--wt-muted)]">
                Pilih satu rak untuk langsung membaca di Ruang Baca, atau ikuti ujian sertifikat bidang tersebut.
              </p>
            </div>
            <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              {THEORY_DOMAIN_SUMMARIES.length} rak · {TOTAL_THEORY_COUNT.toLocaleString('id-ID')} bacaan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {THEORY_DOMAIN_SUMMARIES.map((d) => {
              const masteredCount = domainStats.masteredByDomain.get(d.id) ?? 0;
              const bookmarkedCount = domainStats.bookmarkedByDomain.get(d.id) ?? 0;
              const shelfPct = Math.round((masteredCount / d.theoryCount) * 100);
              const isSelectedShelf = domainId === d.id;
              return (
                <article
                  key={d.id}
                  style={{ '--card-accent': d.accentHex } as React.CSSProperties}
                  className={`wt-library-card group rounded-xl border bg-[var(--wt-surface)] flex flex-col ${
                    isSelectedShelf
                      ? 'border-[var(--wt-border-active)]'
                      : 'border-[var(--wt-border)]'
                  }`}
                >
                  <div
                    className="wt-library-spine w-full"
                    style={{ backgroundColor: d.accentHex }}
                  />
                  <div className="p-4 flex-1 flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenShelf(d.id)}
                      className="text-left space-y-2 flex-1 flex flex-col focus-visible:outline-none"
                    >
                      <div className="flex items-baseline justify-between gap-2 w-full text-[11px] text-[var(--wt-muted)] tabular-nums">
                        <span className="font-semibold text-[var(--wt-text)]">
                          {String(d.order).padStart(2, '0')}. {d.shortLabel}
                        </span>
                        <span>{d.theoryCount} bacaan</span>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-[14px] font-semibold leading-snug text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors duration-200">
                          {d.label}
                        </h3>
                        <p className="text-[12px] leading-relaxed text-[var(--wt-muted)] line-clamp-2">
                          {d.description}
                        </p>
                      </div>

                      <div className="mt-auto pt-2.5 w-full space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-[var(--wt-muted)] tabular-nums">
                          <span>
                            {masteredCount}/{d.theoryCount} dikuasai
                            {bookmarkedCount > 0 ? ` · ${bookmarkedCount} favorit` : ''}
                          </span>
                          <span>{shelfPct}%</span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                          <div
                            className="wt-library-progress-bar h-full"
                            style={{
                              width: `${masteredCount === 0 ? 0 : Math.max(4, shelfPct)}%`,
                              backgroundColor: d.accentHex,
                            }}
                          />
                        </div>
                      </div>
                    </button>

                    <div className="pt-2 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 text-[11.5px]">
                      <button
                        type="button"
                        onClick={() => handleOpenShelf(d.id)}
                        className="font-medium text-[var(--wt-text)] hover:text-[var(--wt-blue)] transition-colors"
                      >
                        Buka rak
                      </button>
                      <button
                        type="button"
                        onClick={() => openExam('domain', d.id)}
                        className="inline-flex items-center gap-1 text-[var(--wt-muted)] hover:text-[var(--wt-blue)] transition-colors"
                      >
                        <Award className="w-3 h-3" />
                        Ujian bidang
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* VIEW: Daftar Katalog (Scannable Book Catalog) */}
      {libraryView === 'catalog' && (
        <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--wt-text)]">
              <Library className="w-4 h-4 text-[var(--wt-blue)]" />
              <span>Katalog Bacaan</span>
              <span className="text-[12px] font-normal text-[var(--wt-muted)] tabular-nums">
                · {filtered.length.toLocaleString('id-ID')} entri ditemukan
              </span>
            </div>
            <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              Halaman {safePage} dari {totalPages}
            </span>
          </div>

          {pageItems.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-[13px] text-[var(--wt-muted)]">
                Tidak ada bacaan yang cocok dengan filter atau kata kunci pencarian saat ini.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 text-[11px] font-semibold text-[var(--wt-muted)]">
                    <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">Nomor</th>
                    <th className="py-2.5 px-3">Judul Bacaan &amp; Penulis</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Bidang Ilmu</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Tingkat</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wt-border)] text-[12.5px]">
                  {pageItems.map((item) => {
                    const itemMastered = masteredSet.has(item.id);
                    const itemBookmarked = bookmarkedSet.has(item.id);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[var(--wt-elevated)]/35 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-3 align-top text-[11.5px] font-mono tabular-nums text-[var(--wt-muted)] whitespace-nowrap">
                          #{String(item.index).padStart(4, '0')}
                        </td>
                        <td className="py-3 px-3 align-top min-w-[260px]">
                          <button
                            type="button"
                            onClick={() => handleOpenTheory(item.id, true)}
                            className="text-left group"
                          >
                            <div className="font-semibold text-[var(--wt-text)] group-hover:text-[var(--wt-blue)] transition-colors leading-snug">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-[var(--wt-muted)]">
                              {item.englishTitle} · {item.author} ({item.year})
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-3 align-top text-[12px] text-[var(--wt-muted)] whitespace-nowrap">
                          {item.domainLabel}
                        </td>
                        <td className="py-3 px-3 align-top text-[12px] text-[var(--wt-muted)] whitespace-nowrap">
                          {DIFF_LABEL[item.difficulty]}
                        </td>
                        <td className="py-3 px-3 align-top text-[11.5px] whitespace-nowrap">
                          {itemMastered ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Dikuasai
                            </span>
                          ) : itemBookmarked ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                              <Bookmark className="w-3.5 h-3.5 fill-current" />
                              Favorit
                            </span>
                          ) : (
                            <span className="text-[var(--wt-muted)]">Belum dibaca</span>
                          )}
                        </td>
                        <td className="py-3 pl-3 pr-5 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              data-testid={`catalog-bookmark-${item.id}`}
                              onClick={() => handleToggleBookmarkWithFeedback(item.id, item.title)}
                              aria-label={itemBookmarked ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`}
                              title={itemBookmarked ? 'Hapus dari favorit' : 'Simpan ke favorit lokal'}
                              className={`p-1.5 rounded-md border transition-colors ${
                                itemBookmarked
                                  ? 'border-amber-500/45 bg-amber-500/10 text-amber-500'
                                  : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-amber-500 hover:bg-[var(--wt-elevated)]'
                              }`}
                            >
                              <Bookmark className={`w-3.5 h-3.5 ${itemBookmarked ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenTheory(item.id, true)}
                              className="px-3 py-1 rounded-md border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                            >
                              Buka
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Catalog Pagination */}
          <div className="px-5 py-3 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-elevated)]/20">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--wt-border)] text-[12px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <span className="text-[12px] text-[var(--wt-muted)] tabular-nums">
              {filtered.length === 0
                ? '0 bacaan'
                : `Menampilkan ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                    filtered.length,
                    safePage * PAGE_SIZE
                  )} dari ${filtered.length.toLocaleString('id-ID')}`}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[var(--wt-border)] text-[12px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* VIEW: Ruang Baca (Primary Split Reading Room) */}
      {libraryView === 'reader' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Rail: Daftar Isi (Table of Contents) */}
          <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-4 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[var(--wt-border)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                  Daftar Isi
                </div>
                <div
                  className="text-[11px] text-[var(--wt-muted)] tabular-nums truncate"
                  data-testid="theory-filtered-count"
                >
                  Menampilkan {filtered.length.toLocaleString('id-ID')} teori
                </div>
              </div>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums shrink-0">
                Hal {safePage}/{totalPages}
              </span>
            </div>

            {pageItems.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-[var(--wt-muted)] space-y-2.5">
                <p>Tidak ada bacaan yang sesuai filter pencarian.</p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--wt-border)] max-h-[680px] overflow-y-auto">
                {pageItems.map((item) => {
                  const active = item.id === selectedTheory.id;
                  const itemMastered = masteredSet.has(item.id);
                  const itemBookmarked = bookmarkedSet.has(item.id);
                  return (
                    <div
                      key={item.id}
                      data-testid={`theory-item-${item.id}`}
                      data-active={active ? 'true' : 'false'}
                      className={`wt-library-toc-item group w-full px-4 py-3 flex items-start gap-2 ${
                        active
                          ? 'bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                          : 'hover:bg-[var(--wt-elevated)]/50 text-[var(--wt-text)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenTheory(item.id)}
                        className="flex-1 min-w-0 text-left focus-visible:outline-none"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                          <span
                            className={`truncate font-mono ${
                              active ? 'text-[var(--wt-blue)] font-semibold' : ''
                            }`}
                          >
                            #{String(item.index).padStart(4, '0')} · {item.code}
                          </span>
                          {itemMastered && (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <div
                          className={`mt-1 text-[12.5px] leading-snug line-clamp-2 ${
                            active ? 'font-semibold' : 'font-medium'
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="mt-1 text-[11px] text-[var(--wt-muted)] truncate">
                          {item.author} ({item.year}) · {DIFF_LABEL[item.difficulty]}
                        </div>
                      </button>
                      <button
                        type="button"
                        data-testid={`toc-bookmark-${item.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleBookmarkWithFeedback(item.id, item.title);
                        }}
                        aria-label={itemBookmarked ? `Hapus ${item.title} dari favorit` : `Simpan ${item.title} ke favorit`}
                        title={itemBookmarked ? 'Hapus dari favorit lokal' : 'Simpan ke favorit lokal'}
                        className={`mt-0.5 p-1.5 rounded-md transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)] ${
                          itemBookmarked
                            ? 'text-amber-500 bg-amber-500/10 opacity-100'
                            : 'text-[var(--wt-muted)] opacity-50 group-hover:opacity-100 hover:text-amber-500 hover:bg-amber-500/10'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${itemBookmarked ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Pagination Footer */}
            <div className="px-3.5 py-2.5 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-elevated)]/20">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {filtered.length === 0
                  ? '0'
                  : `${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                      filtered.length,
                      safePage * PAGE_SIZE
                    )}`}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] whitespace-nowrap"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </aside>

          {/* Right Reading Canvas */}
          <article className="lg:col-span-8 xl:col-span-9 min-w-0">
            {renderReadingBody(false)}
          </article>
        </div>
      )}

      {/* Fullscreen Distraction-Free Reading Mode (No Sidebar) */}
      {focusMode && (
        <div
          className="fixed inset-0 z-50 bg-[var(--wt-bg)] overflow-y-auto"
          data-testid="theory-focus-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Mode baca fokus: ${selectedTheory.title}`}
        >
          <div className="sticky top-0 z-20 border-b border-[var(--wt-border)] bg-[var(--wt-surface)]/95 backdrop-blur-xs">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  data-testid="theory-exit-focus-btn"
                  onClick={() => setFocusMode(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  Keluar Fokus
                </button>
                <span className="hidden sm:inline text-[12px] text-[var(--wt-muted)] truncate">
                  {selectedTheory.domainLabel} · #{String(selectedTheory.index).padStart(4, '0')}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Font scale control */}
                <div
                  className="hidden sm:inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--wt-elevated)]"
                  role="group"
                  aria-label="Ukuran teks bacaan"
                >
                  {(['sm', 'md', 'lg'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setFontScale(sz)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                        fontScale === sz
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {sz === 'sm' ? 'A−' : sz === 'md' ? 'A' : 'A+'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handlePrevNext(-1)}
                  aria-label="Bacaan sebelumnya"
                  className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handlePrevNext(1)}
                  aria-label="Bacaan berikutnya"
                  className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleBookmarkWithFeedback(selectedTheory.id, selectedTheory.title)}
                  aria-label="Simpan bacaan"
                  title={isBookmarked ? 'Hapus dari favorit lokal (B)' : 'Simpan ke favorit lokal (B)'}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    isBookmarked
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setProgress((prev) => toggleTheoryMastered(prev, selectedTheory.id))
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isMastered
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--wt-blue-fill)] text-white hover:opacity-95'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {isMastered ? 'Dikuasai' : 'Tandai Dikuasai'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
            {renderReadingBody(true)}
            <p className="text-center text-[11px] text-[var(--wt-muted)] pt-6">
              Pintasan keyboard: ← / → pindah bacaan · B simpan favorit · F atau Esc keluar Mode Fokus
            </p>
          </main>
        </div>
      )}

      {/* Subtle Local Bookmark Feedback Toast */}
      {bookmarkToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="theory-bookmark-toast"
          className="fixed bottom-5 right-5 z-50 rounded-xl border border-[var(--wt-border-active)]/60 bg-[var(--wt-surface)] shadow-lg px-4 py-2.5 flex items-center gap-3 text-[12px] text-[var(--wt-text)] wt-fade-up"
        >
          <Bookmark
            className={`w-3.5 h-3.5 shrink-0 ${
              bookmarkToast.added ? 'text-amber-500 fill-amber-500' : 'text-[var(--wt-muted)]'
            }`}
          />
          <span>{bookmarkToast.text}</span>
          {bookmarkToast.added && libraryView !== 'favorites' && (
            <button
              type="button"
              onClick={() => {
                setLibraryView('favorites');
                setBookmarkToast(null);
              }}
              className="font-semibold text-[var(--wt-blue)] hover:underline whitespace-nowrap"
            >
              Lihat Favorit
            </button>
          )}
        </div>
      )}

      {/* Short Exam & Certificate Modal */}
      <TheoryExamModal
        open={examState.open}
        scopeType={examState.scopeType}
        scopeId={examState.scopeId}
        defaultLearnerName={cloudUser?.displayName ?? ''}
        onClose={() => setExamState((prev) => ({ ...prev, open: false }))}
        onCertificateEarned={handleCertificateEarned}
      />
    </div>
  );
}
