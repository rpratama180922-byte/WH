import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Filter,
  GitFork,
  Grid3X3,
  HardDrive,
  Landmark,
  Layers,
  Network,
  Pin,
  PinOff,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  THEORY_DOMAIN_SUMMARIES,
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';
import type { TheoryDomainId } from '../../lib/investmentTheoriesTypes.ts';
import { extractIdxTickerFromTheory } from '../../lib/theoryPracticeAndCases.ts';
import {
  CONCEPT_ANCHOR_CATALOG,
  CONCEPT_RELATION_EDGES,
  FINANCE_FAMILY_CATALOG,
  buildDomainMatrixData,
  classifyCorrelation,
  formatConceptSynthesisMarkdown,
  getConceptAnchorList,
  getConceptAnchorPreset,
  getConceptNeighborhood,
  getDomainFinanceFamily,
  matchesConceptFilters,
  type ConceptMapLocalState,
  type ConceptMatrixFilterOptions,
  type ConceptRelationEdge,
  type ConceptRelationFilter,
  type ConceptRelationType,
  type CorrelationFilterPreset,
  type FinanceFamilyFilter,
  type MatrixFamilyScope,
} from '../../lib/theoryConceptMap.ts';

export interface TheoryConceptMapViewProps {
  localState: ConceptMapLocalState;
  masteredSet: Set<string>;
  searchQuery?: string;
  onChangeCenterTheory: (theoryId: string) => void;
  onTogglePinEdge: (edgeId: string) => void;
  onChangeNote: (edgeId: string, note: string) => void;
  onResetLocalNotes: () => void;
  onOpenTheory: (theoryId: string) => void;
  onToggleTheoryMastered: (theoryId: string) => void;
  onLaunchTutor: (theoryId: string, symbol?: string | null) => void;
  onOpenCaseStudy: (caseId: string) => void;
}

type CanvasMode = 'constellation' | 'matrix';

const RELATION_META: Record<
  ConceptRelationType,
  {
    label: string;
    shortLabel: string;
    strokeHex: string;
    strokeDasharray?: string;
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  prerequisite: {
    label: 'Prasyarat Dasar',
    shortLabel: 'Prasyarat',
    strokeHex: '#2563EB',
    badgeClass:
      'border-blue-500/35 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    Icon: ArrowRight,
  },
  complement: {
    label: 'Pelengkap Praktis',
    shortLabel: 'Pelengkap',
    strokeHex: '#059669',
    badgeClass:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    Icon: Layers,
  },
  contrast: {
    label: 'Kontras Asumsi',
    shortLabel: 'Kontras',
    strokeHex: '#D97706',
    strokeDasharray: '6 4',
    badgeClass:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: Scale,
  },
  bei_application: {
    label: 'Aplikasi BEI',
    shortLabel: 'Aplikasi BEI',
    strokeHex: '#E11D48',
    strokeDasharray: '8 3 2 3',
    badgeClass:
      'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    Icon: Landmark,
  },
};

const CORRELATION_PRESETS: Array<{
  id: CorrelationFilterPreset;
  label: string;
  hint: string;
}> = [
  { id: 'all', label: 'Semua |r|', hint: 'Seluruh koefisien' },
  { id: 'strong', label: 'Kuat (|r| ≥ 0.75)', hint: 'Hubungan sangat erat' },
  { id: 'moderate', label: 'Sedang (0.45–0.74)', hint: 'Hubungan moderat' },
  { id: 'inverse', label: 'Berlawanan (r < 0)', hint: 'Sensitivitas / asumsi kontra' },
];

function getDomainAccent(domainId: TheoryDomainId): string {
  return THEORY_DOMAIN_SUMMARIES.find((d) => d.id === domainId)?.accentHex ?? '#8A6526';
}

function getDomainShortLabel(domainId: TheoryDomainId): string {
  return THEORY_DOMAIN_SUMMARIES.find((d) => d.id === domainId)?.shortLabel ?? domainId;
}

export function TheoryConceptMapView({
  localState,
  masteredSet,
  searchQuery = '',
  onChangeCenterTheory,
  onTogglePinEdge,
  onChangeNote,
  onResetLocalNotes,
  onOpenTheory,
  onToggleTheoryMastered,
  onLaunchTutor,
  onOpenCaseStudy,
}: TheoryConceptMapViewProps) {
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('constellation');
  const [relationFilter, setRelationFilter] = useState<ConceptRelationFilter>('all');
  const [correlationPreset, setCorrelationPreset] = useState<CorrelationFilterPreset>('all');
  const [minAbsCorrelation, setMinAbsCorrelation] = useState<number>(0);
  const [familyFilter, setFamilyFilter] = useState<FinanceFamilyFilter>('all');
  const [familyScope, setFamilyScope] = useState<MatrixFamilyScope>('connected');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>(
    () => CONCEPT_RELATION_EDGES[0].id
  );
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [selectedMatrixPair, setSelectedMatrixPair] = useState<{
    rowDomainId: TheoryDomainId;
    colDomainId: TheoryDomainId;
  } | null>(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [confirmClearNotes, setConfirmClearNotes] = useState(false);
  const [, setLoadedTick] = useState(0);

  const anchorList = useMemo(() => getConceptAnchorList(), []);
  const anchorIds = useMemo(() => Object.keys(CONCEPT_ANCHOR_CATALOG), []);

  // Load parts containing all 45 concept anchors so side-by-side comparison shows full formulas & assumptions
  useEffect(() => {
    let active = true;
    loadPartsForIds(anchorIds)
      .then(() => {
        if (active) setLoadedTick((v) => v + 1);
      })
      .catch(() => {
        // Fallback labels from CONCEPT_ANCHOR_CATALOG remain intact
      });
    return () => {
      active = false;
    };
  }, [anchorIds]);

  const centerTheoryId =
    localState.lastCenterTheoryId in CONCEPT_ANCHOR_CATALOG
      ? localState.lastCenterTheoryId
      : 'theory-0001';
  const centerPreset = getConceptAnchorPreset(centerTheoryId)!;
  const centerLoaded = getLoadedTheoryById(centerTheoryId);

  const pinnedSet = useMemo(() => new Set(localState.pinnedEdgeIds), [localState.pinnedEdgeIds]);
  const noteCount = useMemo(
    () => Object.values(localState.synthesisNotesByEdgeId).filter((v) => v.trim().length > 0).length,
    [localState.synthesisNotesByEdgeId]
  );

  const filterOptions: ConceptMatrixFilterOptions = useMemo(
    () => ({
      relationFilter,
      correlationPreset,
      minAbsCorrelation,
      familyFilter,
      familyScope,
      searchQuery,
    }),
    [relationFilter, correlationPreset, minAbsCorrelation, familyFilter, familyScope, searchQuery]
  );

  const hasInteractiveFilters =
    relationFilter !== 'all' ||
    correlationPreset !== 'all' ||
    minAbsCorrelation > 0 ||
    familyFilter !== 'all' ||
    pinnedOnly;

  const resetAllInteractiveFilters = () => {
    setRelationFilter('all');
    setCorrelationPreset('all');
    setMinAbsCorrelation(0);
    setFamilyFilter('all');
    setFamilyScope('connected');
    setPinnedOnly(false);
    setSelectedMatrixPair(null);
  };

  // Constellation neighborhood for active center theory under active quantitative/family filters
  const neighborhoodNodes = useMemo(() => {
    const raw = getConceptNeighborhood(centerTheoryId, filterOptions, getLoadedTheoryById);
    return pinnedOnly ? raw.filter((node) => pinnedSet.has(node.edge.id)) : raw;
  }, [centerTheoryId, filterOptions, pinnedOnly, pinnedSet]);

  // Global filtered edges (used in search jumps, pinned filter, and matrix mode)
  const filteredGlobalEdges = useMemo(() => {
    const base = CONCEPT_RELATION_EDGES.filter((edge) =>
      matchesConceptFilters(edge, filterOptions, getLoadedTheoryById)
    );
    return pinnedOnly ? base.filter((e) => pinnedSet.has(e.id)) : base;
  }, [filterOptions, pinnedOnly, pinnedSet]);

  const matrixData = useMemo(
    () => buildDomainMatrixData(filterOptions, getLoadedTheoryById),
    [filterOptions]
  );

  const matrixCellEdges = useMemo(() => {
    if (!selectedMatrixPair) return [];
    const cell = matrixData.cells.find(
      (c) =>
        c.rowDomainId === selectedMatrixPair.rowDomainId &&
        c.colDomainId === selectedMatrixPair.colDomainId
    );
    if (!cell) return [];
    return pinnedOnly ? cell.edges.filter((e) => pinnedSet.has(e.id)) : cell.edges;
  }, [selectedMatrixPair, matrixData, pinnedOnly, pinnedSet]);

  // Reset selected matrix pair if active filters remove either domain from the matrix
  useEffect(() => {
    if (!selectedMatrixPair) return;
    const stillVisible =
      matrixData.domains.some((d) => d.id === selectedMatrixPair.rowDomainId) &&
      matrixData.domains.some((d) => d.id === selectedMatrixPair.colDomainId);
    if (!stillVisible) {
      setSelectedMatrixPair(null);
    }
  }, [matrixData.domains, selectedMatrixPair]);

  // Keep selectedEdgeId synchronized cleanly with current neighborhood or matrix selection
  useEffect(() => {
    if (canvasMode === 'constellation') {
      if (
        neighborhoodNodes.length > 0 &&
        !neighborhoodNodes.some((n) => n.edge.id === selectedEdgeId)
      ) {
        setSelectedEdgeId(neighborhoodNodes[0].edge.id);
      }
    } else if (matrixCellEdges.length > 0) {
      if (!matrixCellEdges.some((e) => e.id === selectedEdgeId)) {
        setSelectedEdgeId(matrixCellEdges[0].id);
      }
    } else if (filteredGlobalEdges.length > 0) {
      if (!filteredGlobalEdges.some((e) => e.id === selectedEdgeId)) {
        setSelectedEdgeId(filteredGlobalEdges[0].id);
      }
    }
  }, [canvasMode, neighborhoodNodes, matrixCellEdges, filteredGlobalEdges, selectedEdgeId]);

  const activeEdge: ConceptRelationEdge = useMemo(() => {
    return (
      CONCEPT_RELATION_EDGES.find((e) => e.id === selectedEdgeId) ??
      neighborhoodNodes[0]?.edge ??
      filteredGlobalEdges[0] ??
      CONCEPT_RELATION_EDGES[0]
    );
  }, [selectedEdgeId, neighborhoodNodes, filteredGlobalEdges]);

  const sourceTheory = getLoadedTheoryById(activeEdge.sourceTheoryId);
  const targetTheory = getLoadedTheoryById(activeEdge.targetTheoryId);
  const sourcePreset = CONCEPT_ANCHOR_CATALOG[activeEdge.sourceTheoryId];
  const targetPreset = CONCEPT_ANCHOR_CATALOG[activeEdge.targetTheoryId];

  const activeNote = localState.synthesisNotesByEdgeId[activeEdge.id] ?? '';
  const isPinned = pinnedSet.has(activeEdge.id);
  const activeRelMeta = RELATION_META[activeEdge.relationType];
  const ActiveRelIcon = activeRelMeta.Icon;
  const activeCorrMeta = classifyCorrelation(activeEdge.correlationScore);

  const handleCopySynthesis = async () => {
    const md = formatConceptSynthesisMarkdown(localState, getLoadedTheoryById);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      window.setTimeout(() => setCopiedMarkdown(false), 2200);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  };

  const handleDownloadSynthesis = () => {
    const md = formatConceptSynthesisMarkdown(localState, getLoadedTheoryById);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `peta-konsep-hub-teori-${new Date().toISOString().slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // Compute SVG node coordinates around (340, 230)
  const svgLayout = useMemo(() => {
    const cx = 340;
    const cy = 230;
    const count = neighborhoodNodes.length;
    const rx = count >= 6 ? 235 : 215;
    const ry = count >= 6 ? 162 : 148;

    return neighborhoodNodes.map((node, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, count) - Math.PI / 2;
      const x = Math.round(cx + rx * Math.cos(angle));
      const y = Math.round(cy + ry * Math.sin(angle));
      return { node, x, y, angle };
    });
  }, [neighborhoodNodes]);

  return (
    <section
      className="space-y-4"
      data-testid="theory-concept-map-view"
      aria-label="Matriks Keterkaitan dan Peta Konsep Antar-Teori"
    >
      {/* Top Control Deck */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-[var(--wt-blue)]">
              <Network className="w-4 h-4 shrink-0" />
              <span>Arsitektur Keterkaitan Antar-Teori</span>
              <span aria-hidden="true" className="text-[var(--wt-muted)]">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--wt-muted)]">
                <HardDrive className="w-3.5 h-3.5 shrink-0" />
                Catatan &amp; pin tersimpan di browser ini saja
              </span>
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-tight text-[var(--wt-text)]">
              Matriks Keterkaitan &amp; Peta Konsep Antar-Teori
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-muted)]">
              Saring hubungan teori menurut tingkat korelasi kuantitatif (r), rumpun ilmu keuangan, dan jenis jembatan konsep untuk menguji koherensi strategi investasi Anda di BEI.
            </p>
          </div>

          {/* Sub-mode switcher + Local synthesis export */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)]"
              role="group"
              aria-label="Mode tampilan peta konsep"
            >
              <button
                type="button"
                data-testid="concept-mode-constellation"
                onClick={() => setCanvasMode('constellation')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  canvasMode === 'constellation'
                    ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <GitFork className="w-3.5 h-3.5" />
                Peta Konstelasi
              </button>
              <button
                type="button"
                data-testid="concept-mode-matrix"
                onClick={() => setCanvasMode('matrix')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  canvasMode === 'matrix'
                    ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
                Matriks Lintas-Domain
              </button>
            </div>

            <button
              type="button"
              data-testid="concept-copy-synthesis"
              onClick={handleCopySynthesis}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              title="Salin rangkuman koneksi disematkan & catatan sintesis lokal sebagai Markdown"
            >
              {copiedMarkdown ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
                  Salin Sintesis
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="concept-download-synthesis"
              onClick={handleDownloadSynthesis}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              title="Unduh rangkuman sintesis (.md)"
            >
              <Download className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
              Unduh .md
            </button>
          </div>
        </div>

        {/* Row 1: Center Anchor Selector + Pinned Filter + Relation Type Filter */}
        <div className="pt-3 border-t border-[var(--wt-border)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-2.5 h-9 text-[12px]">
              <span className="text-[var(--wt-muted)] whitespace-nowrap">Teori Pusat:</span>
              <select
                aria-label="Pilih teori pusat peta konsep"
                data-testid="concept-center-select"
                value={centerTheoryId}
                onChange={(e) => {
                  onChangeCenterTheory(e.target.value);
                  if (canvasMode === 'matrix') setCanvasMode('constellation');
                }}
                className="bg-transparent font-medium text-[var(--wt-text)] focus:outline-none max-w-[260px]"
              >
                {anchorList.map((anchor) => (
                  <option key={anchor.theoryId} value={anchor.theoryId}>
                    {anchor.fallbackCode} — {anchor.fallbackTitle}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              data-testid="concept-pinned-filter-btn"
              onClick={() => setPinnedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                pinnedOnly
                  ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/12 text-[var(--wt-blue)]'
                  : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              Disematkan ({localState.pinnedEdgeIds.length})
            </button>

            {hasInteractiveFilters && (
              <button
                type="button"
                data-testid="concept-reset-filters-btn"
                onClick={resetAllInteractiveFilters}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-blue)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Penyaring
              </button>
            )}

            {(localState.pinnedEdgeIds.length > 0 || noteCount > 0) && (
              confirmClearNotes ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="concept-confirm-clear-btn"
                    onClick={() => {
                      onResetLocalNotes();
                      setConfirmClearNotes(false);
                      setPinnedOnly(false);
                    }}
                    className="px-2.5 h-9 rounded-lg bg-rose-600 text-white text-[11.5px] font-medium hover:bg-rose-700 transition-colors whitespace-nowrap"
                  >
                    Ya, Bersihkan Lokal
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearNotes(false)}
                    className="px-2.5 h-9 rounded-lg border border-[var(--wt-border)] text-[11.5px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="concept-clear-local-btn"
                  onClick={() => setConfirmClearNotes(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap shrink-0"
                  title="Hapus semua pin dan catatan lokal di browser ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Reset Catatan ({noteCount})
                </button>
              )
            )}
          </div>

          {/* Relation Filters (with Icon + Text Label) */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] overflow-x-auto max-w-full"
            role="group"
            aria-label="Filter jenis hubungan antar-teori"
          >
            <button
              type="button"
              data-testid="concept-rel-filter-all"
              onClick={() => setRelationFilter('all')}
              className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                relationFilter === 'all'
                  ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              Semua Relasi ({CONCEPT_RELATION_EDGES.length})
            </button>
            {(Object.keys(RELATION_META) as ConceptRelationType[]).map((relType) => {
              const meta = RELATION_META[relType];
              const RelIcon = meta.Icon;
              const active = relationFilter === relType;
              return (
                <button
                  key={relType}
                  type="button"
                  data-testid={`concept-rel-filter-${relType}`}
                  onClick={() => setRelationFilter(relType)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  <RelIcon className="w-3 h-3 shrink-0" />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Row 2: Quantitative Correlation & Finance Discipline Family Filter Console */}
        <div
          className="pt-3 border-t border-[var(--wt-border)] grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start"
          data-testid="concept-quant-family-filters"
        >
          {/* Quantitative Correlation Controls */}
          <div className="xl:col-span-6 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <Activity className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                Tingkat Korelasi Kuantitatif (r)
              </span>
              <span className="font-mono tabular-nums text-[var(--wt-muted)]">
                {filteredGlobalEdges.length}/{CONCEPT_RELATION_EDGES.length} jembatan · rerata |r|{' '}
                {matrixData.avgAbsCorrelation.toFixed(2)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] overflow-x-auto max-w-full"
                role="group"
                aria-label="Filter kategori kekuatan korelasi kuantitatif"
              >
                {CORRELATION_PRESETS.map((preset) => {
                  const active = correlationPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`concept-corr-preset-${preset.id}`}
                      title={preset.hint}
                      onClick={() => setCorrelationPreset(preset.id)}
                      className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex items-center gap-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 h-9">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
                <label
                  htmlFor="concept-min-corr-slider"
                  className="text-[11.5px] text-[var(--wt-muted)] whitespace-nowrap"
                >
                  Ambang |r|:
                </label>
                <input
                  id="concept-min-corr-slider"
                  data-testid="concept-min-corr-slider"
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={minAbsCorrelation}
                  onChange={(e) => setMinAbsCorrelation(Number(e.target.value))}
                  aria-label="Ambang minimum nilai mutlak korelasi"
                  className="w-24 accent-[var(--wt-blue-fill)] cursor-pointer"
                />
                <span
                  data-testid="concept-min-corr-value"
                  className="font-mono tabular-nums text-[11.5px] font-semibold text-[var(--wt-text)] min-w-[3.4rem] text-right"
                >
                  ≥ {minAbsCorrelation.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Finance Discipline Family Controls */}
          <div className="xl:col-span-6 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <Filter className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                Bidang Rumpun Ilmu Keuangan
              </span>
              {familyFilter !== 'all' && (
                <div
                  className="inline-flex items-center gap-1 rounded-md bg-[var(--wt-elevated)] p-0.5"
                  role="group"
                  aria-label="Cakupan filter rumpun ilmu keuangan"
                >
                  <button
                    type="button"
                    data-testid="concept-family-scope-connected"
                    onClick={() => setFamilyScope('connected')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                      familyScope === 'connected'
                        ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    Lintas &amp; Dalam Rumpun
                  </button>
                  <button
                    type="button"
                    data-testid="concept-family-scope-internal"
                    onClick={() => setFamilyScope('internal')}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                      familyScope === 'internal'
                        ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    Khusus Internal Rumpun
                  </button>
                </div>
              )}
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Pilih rumpun ilmu keuangan"
            >
              <button
                type="button"
                data-testid="concept-family-all"
                onClick={() => setFamilyFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  familyFilter === 'all'
                    ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/12 text-[var(--wt-blue)]'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                Semua Rumpun (5)
              </button>
              {FINANCE_FAMILY_CATALOG.map((fam) => {
                const active = familyFilter === fam.id;
                return (
                  <button
                    key={fam.id}
                    type="button"
                    data-testid={`concept-family-${fam.id}`}
                    title={fam.description}
                    onClick={() => setFamilyFilter(fam.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/12 text-[var(--wt-blue)]'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: fam.accentHex }}
                    />
                    {fam.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Left Canvas (60%) + Right Side-by-Side Comparison & Local Synthesis (40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {canvasMode === 'constellation' ? (
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                    Konstelasi Tetangga Teori ·{' '}
                    <span className="font-mono text-[var(--wt-blue)]">
                      {centerLoaded?.code ?? centerPreset.fallbackCode}
                    </span>
                  </h3>
                  <p className="text-[11.5px] text-[var(--wt-muted)]">
                    Menampilkan jembatan yang lolos penyaring korelasi &amp; rumpun ilmu. Klik garis atau kartu simpul untuk komparasi.
                  </p>
                </div>
                <span className="text-[11.5px] font-mono tabular-nums text-[var(--wt-muted)]">
                  {neighborhoodNodes.length} koneksi tampil
                </span>
              </div>

              {neighborhoodNodes.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-6 sm:p-8 text-center space-y-3">
                  <p className="text-[13px] text-[var(--wt-muted)]">
                    Tidak ada koneksi pada teori pusat ini yang cocok dengan penyaring korelasi atau rumpun ilmu aktif.
                  </p>
                  {filteredGlobalEdges.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="text-[11.5px] font-medium text-[var(--wt-text)]">
                        Lompat cepat ke teori yang cocok dengan penyaring aktif ({filteredGlobalEdges.length} koneksi):
                      </div>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {Array.from(
                          new Set(filteredGlobalEdges.map((e) => e.sourceTheoryId))
                        )
                          .slice(0, 4)
                          .map((tid) => {
                            const preset = getConceptAnchorPreset(tid);
                            return (
                              <button
                                key={tid}
                                type="button"
                                onClick={() => onChangeCenterTheory(tid)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11.5px] font-medium text-[var(--wt-text)] hover:border-[var(--wt-blue)] transition-colors"
                              >
                                {preset?.fallbackCode} · {preset?.fallbackTitle}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {hasInteractiveFilters && (
                      <button
                        type="button"
                        onClick={resetAllInteractiveFilters}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset Semua Penyaring
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCanvasMode('matrix')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95"
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                      Buka Matriks Lintas-Domain
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Interactive SVG Radial Constellation */}
                  <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 overflow-hidden">
                    <svg
                      viewBox="0 0 680 460"
                      className="w-full h-auto block select-none"
                      role="img"
                      aria-label={`Diagram peta konsep berpusat pada ${centerLoaded?.title ?? centerPreset.fallbackTitle}`}
                    >
                      {/* Subtle orbit ring */}
                      <ellipse
                        cx={340}
                        cy={230}
                        rx={neighborhoodNodes.length >= 6 ? 235 : 215}
                        ry={neighborhoodNodes.length >= 6 ? 162 : 148}
                        fill="none"
                        stroke="var(--wt-border)"
                        strokeDasharray="3 5"
                        strokeWidth={1}
                      />

                      {/* Edges from center to neighbors */}
                      {svgLayout.map(({ node, x, y }) => {
                        const rel = RELATION_META[node.edge.relationType];
                        const corr = classifyCorrelation(node.edge.correlationScore);
                        const isSelected = activeEdge.id === node.edge.id;
                        const isHovered = hoveredEdgeId === node.edge.id;
                        const mx = Math.round((340 + x) / 2);
                        const my = Math.round((230 + y) / 2);
                        const strokeWidth = isSelected
                          ? 3.2
                          : isHovered
                            ? 2.6
                            : corr.absScore >= 0.75
                              ? 2.2
                              : 1.5;

                        return (
                          <g
                            key={node.edge.id}
                            className="cursor-pointer"
                            onClick={() => setSelectedEdgeId(node.edge.id)}
                            onMouseEnter={() => setHoveredEdgeId(node.edge.id)}
                            onMouseLeave={() => setHoveredEdgeId(null)}
                          >
                            <line
                              x1={340}
                              y1={230}
                              x2={x}
                              y2={y}
                              stroke="transparent"
                              strokeWidth={16}
                            />
                            <line
                              x1={node.isIncoming ? x : 340}
                              y1={node.isIncoming ? y : 230}
                              x2={node.isIncoming ? 340 : x}
                              y2={node.isIncoming ? 230 : y}
                              stroke={rel.strokeHex}
                              strokeWidth={strokeWidth}
                              strokeDasharray={rel.strokeDasharray}
                              strokeOpacity={isSelected || isHovered ? 0.95 : 0.65}
                            />
                            {/* Midpoint relation + correlation chip */}
                            <rect
                              x={mx - 48}
                              y={my - 10}
                              width={96}
                              height={20}
                              rx={5}
                              fill="var(--wt-surface)"
                              stroke={isSelected ? rel.strokeHex : 'var(--wt-border)'}
                              strokeWidth={isSelected ? 1.5 : 1}
                            />
                            <text
                              x={mx}
                              y={my + 3.5}
                              textAnchor="middle"
                              fontSize="9"
                              fontWeight={isSelected ? 700 : 600}
                              fill="var(--wt-text)"
                            >
                              {rel.shortLabel} · r{corr.formatted}
                            </text>
                          </g>
                        );
                      })}

                      {/* Neighbor Nodes */}
                      {svgLayout.map(({ node, x, y }) => {
                        const loaded = getLoadedTheoryById(node.theoryId);
                        const title = loaded?.title ?? node.fallbackTitle;
                        const code = loaded?.code ?? node.fallbackCode;
                        const accent = getDomainAccent(node.domainId);
                        const isSelected = activeEdge.id === node.edge.id;
                        const isHovered = hoveredEdgeId === node.edge.id;
                        const nodeMastered = masteredSet.has(node.theoryId);
                        const shortTitle =
                          title.length > 22 ? `${title.slice(0, 21)}…` : title;

                        return (
                          <g
                            key={node.theoryId}
                            transform={`translate(${x - 78}, ${y - 26})`}
                            className="cursor-pointer"
                            onClick={() => setSelectedEdgeId(node.edge.id)}
                            onDoubleClick={() => onChangeCenterTheory(node.theoryId)}
                            onMouseEnter={() => setHoveredEdgeId(node.edge.id)}
                            onMouseLeave={() => setHoveredEdgeId(null)}
                          >
                            <rect
                              width={156}
                              height={52}
                              rx={8}
                              fill="var(--wt-surface)"
                              stroke={
                                isSelected
                                  ? 'var(--wt-blue)'
                                  : isHovered
                                    ? accent
                                    : 'var(--wt-border)'
                              }
                              strokeWidth={isSelected ? 2 : 1.2}
                            />
                            <rect
                              x={0}
                              y={0}
                              width={156}
                              height={4}
                              rx={2}
                              fill={accent}
                            />
                            <text
                              x={10}
                              y={19}
                              fontSize="10"
                              fontFamily="monospace"
                              fontWeight={700}
                              fill="var(--wt-muted)"
                            >
                              {code}
                              {nodeMastered ? ' · ✓' : ''}
                            </text>
                            <text
                              x={10}
                              y={36}
                              fontSize="11"
                              fontWeight={600}
                              fill="var(--wt-text)"
                            >
                              {shortTitle}
                            </text>
                          </g>
                        );
                      })}

                      {/* Center Focus Node */}
                      <g transform="translate(248, 196)">
                        <rect
                          width={184}
                          height={68}
                          rx={10}
                          fill="var(--wt-surface)"
                          stroke="var(--wt-blue)"
                          strokeWidth={2.2}
                        />
                        <rect
                          x={0}
                          y={0}
                          width={184}
                          height={5}
                          rx={2}
                          fill={getDomainAccent(centerPreset.domainId)}
                        />
                        <text
                          x={12}
                          y={22}
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight={700}
                          fill="var(--wt-blue)"
                        >
                          PUSAT · {centerLoaded?.code ?? centerPreset.fallbackCode}
                        </text>
                        <text
                          x={12}
                          y={40}
                          fontSize="12"
                          fontWeight={700}
                          fill="var(--wt-text)"
                        >
                          {(centerLoaded?.title ?? centerPreset.fallbackTitle).slice(0, 24)}
                          {(centerLoaded?.title ?? centerPreset.fallbackTitle).length > 24 ? '…' : ''}
                        </text>
                        <text
                          x={12}
                          y={56}
                          fontSize="9.5"
                          fill="var(--wt-muted)"
                        >
                          {getDomainShortLabel(centerPreset.domainId)}
                        </text>
                      </g>
                    </svg>
                  </div>

                  {/* Stroke Pattern & Relation Legend */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-[var(--wt-muted)] px-1">
                    {(Object.keys(RELATION_META) as ConceptRelationType[]).map((relType) => {
                      const meta = RELATION_META[relType];
                      const RelIcon = meta.Icon;
                      return (
                        <span key={relType} className="inline-flex items-center gap-1.5">
                          <svg width="22" height="8" aria-hidden="true">
                            <line
                              x1="0"
                              y1="4"
                              x2="22"
                              y2="4"
                              stroke={meta.strokeHex}
                              strokeWidth="2.5"
                              strokeDasharray={meta.strokeDasharray}
                            />
                          </svg>
                          <RelIcon className="w-3 h-3 shrink-0" />
                          <span className="font-medium text-[var(--wt-text)]">{meta.label}</span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Accessible Keyboard-Navigable Connected Nodes Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {neighborhoodNodes.map((node) => {
                      const loaded = getLoadedTheoryById(node.theoryId);
                      const title = loaded?.title ?? node.fallbackTitle;
                      const code = loaded?.code ?? node.fallbackCode;
                      const rel = RELATION_META[node.edge.relationType];
                      const RelIcon = rel.Icon;
                      const corr = classifyCorrelation(node.edge.correlationScore);
                      const fam = getDomainFinanceFamily(node.domainId);
                      const selected = activeEdge.id === node.edge.id;
                      const nodeMastered = masteredSet.has(node.theoryId);

                      return (
                        <div
                          key={node.edge.id}
                          data-testid={`concept-neighbor-${node.theoryId}`}
                          className={`rounded-lg border p-3 flex flex-col justify-between gap-2 transition-colors ${
                            selected
                              ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/5'
                              : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/40 hover:bg-[var(--wt-elevated)]/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedEdgeId(node.edge.id)}
                            className="text-left space-y-1 focus-visible:outline-none"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium whitespace-nowrap ${rel.badgeClass}`}
                              >
                                <RelIcon className="w-3 h-3 shrink-0" />
                                {rel.label}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono font-semibold tabular-nums ${
                                  corr.isInverse
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {corr.isInverse ? (
                                  <TrendingDown className="w-3 h-3" />
                                ) : (
                                  <TrendingUp className="w-3 h-3" />
                                )}
                                r={corr.formatted}
                              </span>
                            </div>
                            <div className="text-[13px] font-semibold text-[var(--wt-text)] leading-snug">
                              {title}
                            </div>
                            <div className="text-[11px] text-[var(--wt-muted)]">
                              <span className="font-mono">{code}</span> · {fam.shortLabel}
                              {nodeMastered ? ' · Dikuasai' : ''}
                            </div>
                          </button>

                          <div className="pt-2 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setSelectedEdgeId(node.edge.id)}
                              className="font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                            >
                              Bandingkan →
                            </button>
                            <button
                              type="button"
                              data-testid={`concept-make-center-${node.theoryId}`}
                              onClick={() => onChangeCenterTheory(node.theoryId)}
                              className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                            >
                              Jadikan Pusat
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          ) : (
            /* MATRIX MODE: Cross-Domain Symmetrical Matrix with Quantitative Correlation & Finance Family Scope */
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <h3 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                    Matriks Keterkaitan Lintas-Domain ({matrixData.domains.length} ×{' '}
                    {matrixData.domains.length})
                  </h3>
                  <p className="text-[11.5px] text-[var(--wt-muted)]">
                    Menampilkan <span className="font-mono font-semibold text-[var(--wt-text)] tabular-nums">{matrixData.totalMatchingEdges}</span> jembatan · Rerata kekuatan <span className="font-mono font-semibold text-[var(--wt-text)] tabular-nums">|r| = {matrixData.avgAbsCorrelation.toFixed(2)}</span>. Klik sel untuk menelusuri pasangan teori.
                  </p>
                </div>
                {selectedMatrixPair && (
                  <button
                    type="button"
                    onClick={() => setSelectedMatrixPair(null)}
                    className="text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                  >
                    Tampilkan Semua Jembatan
                  </button>
                )}
              </div>

              {/* Matrix Polarity Legend (dual-coded with icon + text) */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Sel Hijau/Biru: Rerata korelasi searah (r &gt; 0)</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <TrendingDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  <span>Sel Merah/Amber: Rerata korelasi berlawanan (r &lt; 0)</span>
                </span>
              </div>

              {matrixData.domains.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-8 text-center space-y-2.5">
                  <p className="text-[13px] text-[var(--wt-muted)]">
                    Tidak ada jembatan domain yang memenuhi kombinasi ambang korelasi dan rumpun ilmu saat ini.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllInteractiveFilters}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Penyaring Matriks
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--wt-border)]">
                  <table
                    className="w-full border-collapse text-[11px]"
                    data-testid="concept-domain-matrix"
                  >
                    <thead>
                      <tr className="bg-[var(--wt-elevated)]/50 border-b border-[var(--wt-border)]">
                        <th className="p-2 text-left font-semibold text-[var(--wt-muted)] min-w-[130px] sticky left-0 bg-[var(--wt-surface)] z-10">
                          Bidang Ilmu
                        </th>
                        {matrixData.domains.map((col) => (
                          <th
                            key={col.id}
                            className="p-1.5 text-center font-medium text-[var(--wt-muted)] min-w-[54px]"
                            title={`${col.shortLabel} (${getDomainFinanceFamily(col.id).shortLabel})`}
                          >
                            <div className="flex flex-col items-center gap-0.5">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: col.accentHex }}
                              />
                              <span className="truncate max-w-[52px] text-[10px]">
                                {col.shortLabel.slice(0, 7)}
                              </span>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--wt-border)]">
                      {matrixData.domains.map((row) => (
                        <tr key={row.id}>
                          <th className="p-2 text-left font-medium text-[var(--wt-text)] sticky left-0 bg-[var(--wt-surface)] border-r border-[var(--wt-border)] whitespace-nowrap z-10">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: row.accentHex }}
                              />
                              <span>{row.shortLabel}</span>
                            </div>
                          </th>
                          {matrixData.domains.map((col) => {
                            const cell = matrixData.cells.find(
                              (c) => c.rowDomainId === row.id && c.colDomainId === col.id
                            );
                            const count = cell?.count ?? 0;
                            const isSelectedCell =
                              selectedMatrixPair?.rowDomainId === row.id &&
                              selectedMatrixPair?.colDomainId === col.id;
                            const isDiag = row.id === col.id;
                            const avgCorr = cell?.avgCorrelation ?? null;
                            const isNeg = avgCorr !== null && avgCorr < 0;

                            return (
                              <td key={col.id} className="p-1 text-center">
                                {count > 0 && cell ? (
                                  <button
                                    type="button"
                                    data-testid={`matrix-cell-${row.id}-${col.id}`}
                                    onClick={() => {
                                      setSelectedMatrixPair({
                                        rowDomainId: row.id,
                                        colDomainId: col.id,
                                      });
                                      if (cell.edges[0]) {
                                        setSelectedEdgeId(cell.edges[0].id);
                                      }
                                    }}
                                    title={`${row.shortLabel} ↔ ${col.shortLabel}: ${count} koneksi, rerata r = ${avgCorr !== null ? (avgCorr >= 0 ? `+${avgCorr.toFixed(2)}` : avgCorr.toFixed(2)) : '—'}`}
                                    className={`w-12 h-10 rounded-md font-mono tabular-nums transition-colors flex flex-col items-center justify-center leading-tight mx-auto ${
                                      isSelectedCell
                                        ? 'bg-[var(--wt-blue-fill)] text-white'
                                        : isNeg
                                          ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 hover:bg-rose-500/22'
                                          : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/22'
                                    }`}
                                  >
                                    <span className="text-[11.5px] font-bold">{count}</span>
                                    {avgCorr !== null && (
                                      <span className="text-[9px] opacity-90">
                                        {avgCorr >= 0 ? `+${avgCorr.toFixed(2)}` : avgCorr.toFixed(2)}
                                      </span>
                                    )}
                                  </button>
                                ) : (
                                  <span
                                    className={`inline-flex items-center justify-center w-12 h-10 rounded-md text-[var(--wt-muted)]/35 ${
                                      isDiag ? 'bg-[var(--wt-elevated)]/40' : ''
                                    }`}
                                  >
                                    ·
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Matching edges list below matrix */}
              <div className="space-y-2">
                <div className="text-[12px] font-semibold text-[var(--wt-text)]">
                  {selectedMatrixPair
                    ? `Jembatan: ${getDomainShortLabel(selectedMatrixPair.rowDomainId)} ↔ ${getDomainShortLabel(selectedMatrixPair.colDomainId)} (${matrixCellEdges.length})`
                    : `Daftar Jembatan Konsep Tersaring (${filteredGlobalEdges.length})`}
                </div>

                {(selectedMatrixPair ? matrixCellEdges : filteredGlobalEdges).length === 0 ? (
                  <p className="text-[12px] text-[var(--wt-muted)] py-3">
                    Tidak ada jembatan konsep yang cocok dengan filter aktif.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(selectedMatrixPair ? matrixCellEdges : filteredGlobalEdges).map((edge) => {
                      const src = CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId];
                      const tgt = CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId];
                      const rel = RELATION_META[edge.relationType];
                      const RelIcon = rel.Icon;
                      const corr = classifyCorrelation(edge.correlationScore);
                      const isSelected = activeEdge.id === edge.id;
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          data-testid={`matrix-edge-card-${edge.id}`}
                          onClick={() => setSelectedEdgeId(edge.id)}
                          className={`text-left rounded-lg border p-3 space-y-1.5 transition-colors ${
                            isSelected
                              ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/5'
                              : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/40 hover:bg-[var(--wt-elevated)]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10.5px]">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium whitespace-nowrap ${rel.badgeClass}`}
                            >
                              <RelIcon className="w-3 h-3 shrink-0" />
                              {rel.label}
                            </span>
                            <div className="inline-flex items-center gap-1.5 shrink-0">
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  corr.isInverse
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                r={corr.formatted}
                              </span>
                              {pinnedSet.has(edge.id) && (
                                <Pin className="w-3 h-3 text-[var(--wt-blue)] shrink-0" />
                              )}
                            </div>
                          </div>
                          <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug">
                            {src?.fallbackTitle ?? edge.sourceTheoryId}{' '}
                            <span className="text-[var(--wt-muted)] font-normal">↔</span>{' '}
                            {tgt?.fallbackTitle ?? edge.targetTheoryId}
                          </div>
                          <p className="text-[11px] text-[var(--wt-muted)] line-clamp-2">
                            {edge.bridgeSummary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Side-by-Side Head-to-Head Inspector + Browser-Local Synthesis Note */}
        <aside
          className="lg:col-span-5 space-y-4 min-w-0"
          data-testid="concept-edge-inspector"
        >
          {/* Bridge Summary Card */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium whitespace-nowrap ${activeRelMeta.badgeClass}`}
                  >
                    <ActiveRelIcon className="w-3 h-3 shrink-0" />
                    {activeRelMeta.label}
                  </span>
                  <span
                    data-testid="concept-inspector-correlation"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono font-semibold tabular-nums whitespace-nowrap ${
                      activeCorrMeta.isInverse
                        ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {activeCorrMeta.isInverse ? (
                      <TrendingDown className="w-3 h-3 shrink-0" />
                    ) : (
                      <TrendingUp className="w-3 h-3 shrink-0" />
                    )}
                    r = {activeCorrMeta.formatted} · {activeCorrMeta.label}
                  </span>
                </div>
                <div className="text-[11.5px] text-[var(--wt-muted)]">
                  {activeEdge.directionLabel}
                </div>
                <h3 className="text-[16px] font-semibold text-[var(--wt-text)] leading-snug">
                  {sourceTheory?.title ?? sourcePreset?.fallbackTitle} ↔{' '}
                  {targetTheory?.title ?? targetPreset?.fallbackTitle}
                </h3>
              </div>

              <button
                type="button"
                data-testid="concept-pin-edge-btn"
                onClick={() => onTogglePinEdge(activeEdge.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isPinned
                    ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-fill)]/10 text-[var(--wt-blue)]'
                    : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                {isPinned ? 'Lepas Pin' : 'Sematkan'}
              </button>
            </div>

            <div className="space-y-2.5 text-[12.5px]">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                  Dasar Korelasi Kuantitatif
                </div>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {activeEdge.correlationMethodNote}
                </p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                  Jembatan Logika &amp; Rumus
                </div>
                <p className="text-[var(--wt-text)] leading-relaxed">{activeEdge.bridgeSummary}</p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                  Kapan Memilih A vs B
                </div>
                <p className="text-[var(--wt-muted)] leading-relaxed">
                  {activeEdge.whenToChooseAOverB}
                </p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                  Contoh Kombinasi di BEI
                </div>
                <p className="text-[var(--wt-text)] leading-relaxed">{activeEdge.beiExamplePair}</p>
              </div>
            </div>

            {activeEdge.relatedCaseId && (
              <button
                type="button"
                data-testid="concept-open-case-btn"
                onClick={() => onOpenCaseStudy(activeEdge.relatedCaseId!)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                <Landmark className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Pelajari Studi Kasus BEI Terkait
              </button>
            )}
          </div>

          {/* Head-to-Head Side-by-Side Comparison */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--wt-text)]">
              <ArrowLeftRight className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
              <span>Komparasi Sisi-ke-Sisi</span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                {
                  slot: 'Teori A (Sumber)',
                  theoryId: activeEdge.sourceTheoryId,
                  loaded: sourceTheory,
                  preset: sourcePreset,
                },
                {
                  slot: 'Teori B (Tujuan)',
                  theoryId: activeEdge.targetTheoryId,
                  loaded: targetTheory,
                  preset: targetPreset,
                },
              ].map((entry) => {
                const isMastered = masteredSet.has(entry.theoryId);
                const domainId = entry.loaded?.domainId ?? entry.preset?.domainId ?? 'value-fundamental';
                const familyMeta = getDomainFinanceFamily(domainId);
                const title = entry.loaded?.title ?? entry.preset?.fallbackTitle ?? entry.theoryId;
                const code = entry.loaded?.code ?? entry.preset?.fallbackCode ?? entry.theoryId;
                const tutorSymbol = entry.loaded ? extractIdxTickerFromTheory(entry.loaded) : undefined;

                return (
                  <div
                    key={entry.theoryId}
                    data-testid={`concept-compare-${entry.theoryId}`}
                    className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/45 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--wt-muted)]">
                          <span className="font-mono font-semibold text-[var(--wt-blue)]">
                            {code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.slot}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getDomainShortLabel(domainId)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{familyMeta.shortLabel}</span>
                        </div>
                        <h4 className="text-[14px] font-semibold text-[var(--wt-text)] leading-snug">
                          {title}
                        </h4>
                        {entry.loaded && (
                          <p className="text-[11px] text-[var(--wt-muted)]">
                            {entry.loaded.author} ({entry.loaded.year})
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleTheoryMastered(entry.theoryId)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isMastered
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {isMastered ? 'Dikuasai' : 'Tandai Paham'}
                      </button>
                    </div>

                    {entry.loaded && (
                      <>
                        <div className="rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] px-2.5 py-2 font-mono text-[11.5px] text-[var(--wt-text)] break-words tabular-nums">
                          {entry.loaded.formula}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                          <div className="space-y-1">
                            <div className="font-semibold text-[var(--wt-text)]">Asumsi Kunci</div>
                            <ul className="space-y-1 text-[var(--wt-muted)] list-disc pl-4">
                              {entry.loaded.assumptions.slice(0, 2).map((a, idx) => (
                                <li key={idx}>{a}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="space-y-1">
                            <div className="font-semibold text-[var(--wt-text)]">Batasan Utama</div>
                            <ul className="space-y-1 text-[var(--wt-muted)] list-disc pl-4">
                              {entry.loaded.limitations.slice(0, 2).map((lim, idx) => (
                                <li key={idx}>{lim}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </>
                    )}

                    <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenTheory(entry.theoryId)}
                          className="inline-flex items-center gap-1 font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Ruang Baca
                        </button>
                        <button
                          type="button"
                          onClick={() => onLaunchTutor(entry.theoryId, tutorSymbol)}
                          className="inline-flex items-center gap-1 font-medium text-[var(--wt-text)] hover:text-[var(--wt-blue)] whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                          Tutor AI
                        </button>
                      </div>

                      {entry.theoryId !== centerTheoryId && (
                        <button
                          type="button"
                          onClick={() => onChangeCenterTheory(entry.theoryId)}
                          className="text-[11px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] whitespace-nowrap"
                        >
                          Jadikan Pusat Peta
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Local Browser-Only Synthesis Note */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <label
                htmlFor="concept-synthesis-note"
                className="font-semibold text-[var(--wt-text)] inline-flex items-center gap-1.5"
              >
                <HardDrive className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Catatan Sintesis Koneksi (Lokal Perangkat Ini)
              </label>
              <span className="font-mono tabular-nums text-[var(--wt-muted)]">
                {activeNote.length}/400
              </span>
            </div>
            <textarea
              id="concept-synthesis-note"
              data-testid="concept-synthesis-note-input"
              rows={3}
              maxLength={400}
              value={activeNote}
              onChange={(e) => onChangeNote(activeEdge.id, e.target.value)}
              placeholder="Tuliskan kesimpulan pribadi kapan menggabungkan kedua teori ini untuk analisis emiten BEI..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-y"
            />
          </div>
        </aside>
      </div>
    </section>
  );
}
