import React, { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  Search,
  Shuffle,
} from 'lucide-react';
import {
  ALL_INVESTMENT_THEORIES,
  THEORY_DOMAINS,
  filterTheories,
  getTheoryById,
  loadTheoryProgress,
  markTheoryViewed,
  recordTheoryQuizResult,
  saveTheoryProgress,
  toggleTheoryBookmark,
  toggleTheoryMastered,
} from '../lib/investmentTheoriesCatalog.ts';
import { CHART_LABELS } from '../lib/investmentTheoriesPresets.ts';
import type {
  TheoryChartKind,
  TheoryDifficulty,
  TheoryDomainId,
  TheoryProgressState,
  TheoryReferenceType,
} from '../lib/investmentTheoriesTypes.ts';
import { TheoryInteractiveChart } from '../components/learning/TheoryInteractiveChart.tsx';
import { DcfInteractiveWidget } from '../components/learning/DcfInteractiveWidget.tsx';

type DetailTab = 'intuition' | 'assumptions' | 'references' | 'quiz';
type StatusFilter = 'all' | 'mastered' | 'unmastered' | 'bookmarked';

const PAGE_SIZE = 25;

const REF_TYPE_LABEL: Record<TheoryReferenceType, string> = {
  paper: 'Jurnal Akademik',
  book: 'Buku Rujukan',
  regulation: 'Regulasi / Fatwa',
  standard: 'Standar Industri',
};

const DIFF_LABEL: Record<TheoryDifficulty, string> = {
  PEMULA: 'Pemula',
  MENENGAH: 'Menengah',
  LANJUTAN: 'Lanjutan',
};

export function TheoryLearningHubPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { theoryId: routeTheoryId } = useParams<{ theoryId?: string }>();

  const [progress, setProgress] = useState<TheoryProgressState>(() => loadTheoryProgress());
  const [query, setQuery] = useState('');
  const [domainId, setDomainId] = useState<TheoryDomainId | 'ALL'>('ALL');
  const [difficulty, setDifficulty] = useState<TheoryDifficulty | 'ALL'>('ALL');
  const [chartKind, setChartKind] = useState<TheoryChartKind | 'ALL'>('ALL');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (routeTheoryId && getTheoryById(routeTheoryId)) return routeTheoryId;
    const saved = loadTheoryProgress().lastViewedId;
    if (saved && getTheoryById(saved)) return saved;
    return ALL_INVESTMENT_THEORIES[0].id;
  });

  const [detailTab, setDetailTab] = useState<DetailTab>('intuition');
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [showDcfOverride, setShowDcfOverride] = useState<boolean | null>(null);

  useEffect(() => {
    if (routeTheoryId && getTheoryById(routeTheoryId)) {
      setSelectedId(routeTheoryId);
    }
  }, [routeTheoryId]);

  useEffect(() => {
    saveTheoryProgress(progress);
  }, [progress]);

  useEffect(() => {
    setQuizChoice(null);
    setProgress((prev) => (prev.lastViewedId === selectedId ? prev : markTheoryViewed(prev, selectedId)));
  }, [selectedId]);

  const filtered = useMemo(
    () =>
      filterTheories(ALL_INVESTMENT_THEORIES, {
        query,
        domainId,
        difficulty,
        chartKind,
        status,
        progress,
      }),
    [query, domainId, difficulty, chartKind, status, progress]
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
    () => getTheoryById(selectedId) ?? filtered[0] ?? ALL_INVESTMENT_THEORIES[0],
    [selectedId, filtered]
  );

  const selectedDomainMeta = useMemo(
    () => THEORY_DOMAINS.find((d) => d.id === selectedTheory.domainId),
    [selectedTheory.domainId]
  );

  const masteredSet = useMemo(() => new Set(progress.masteredIds), [progress.masteredIds]);
  const bookmarkedSet = useMemo(() => new Set(progress.bookmarkedIds), [progress.bookmarkedIds]);

  const isMastered = masteredSet.has(selectedTheory.id);
  const isBookmarked = bookmarkedSet.has(selectedTheory.id);
  const masteryPct = ((progress.masteredIds.length / ALL_INVESTMENT_THEORIES.length) * 100).toFixed(1);

  const currentFilteredIdx = useMemo(
    () => filtered.findIndex((t) => t.id === selectedTheory.id),
    [filtered, selectedTheory.id]
  );

  const handleRandom = () => {
    const pool = filtered.length > 0 ? filtered : ALL_INVESTMENT_THEORIES;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) setSelectedId(next.id);
  };

  const handlePrevNext = (delta: -1 | 1) => {
    if (filtered.length === 0) return;
    const base = currentFilteredIdx >= 0 ? currentFilteredIdx : 0;
    const nextIdx = (base + delta + filtered.length) % filtered.length;
    setSelectedId(filtered[nextIdx].id);
    const targetPage = Math.floor(nextIdx / PAGE_SIZE) + 1;
    setPage(targetPage);
  };

  const handleQuizSelect = (idx: number) => {
    if (quizChoice !== null) return;
    setQuizChoice(idx);
    const correct = idx === selectedTheory.quiz.answerIndex;
    setProgress((prev) => recordTheoryQuizResult(prev, selectedTheory.id, correct));
  };

  return (
    <div
      className={embedded ? 'space-y-3' : 'space-y-3 pb-6'}
      data-testid="theory-learning-hub"
    >
      {/* Header & Mastery Strip */}
      <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h1 className="text-[17px] font-semibold tracking-tight text-[var(--wt-text)]">
              Hub Pembelajaran 2.000 Teori Investasi
            </h1>
            <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              20 Domain · 200 Pilar Inti · 10 Lensa Analitis · 12 Simulator Grafik
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
            <span>
              Dikuasai:{' '}
              <strong className="text-[var(--wt-text)]">
                {progress.masteredIds.length}/2.000
              </strong>{' '}
              ({masteryPct}%)
            </span>
            <span>·</span>
            <span>
              Favorit: <strong className="text-[var(--wt-text)]">{progress.bookmarkedIds.length}</strong>
            </span>
            <span>·</span>
            <span>
              Kuis Benar: <strong className="text-[var(--wt-text)]">{progress.quizCorrectIds.length}</strong>
            </span>
            <span>·</span>
            <span>
              Streak: <strong className="text-[var(--wt-text)]">{progress.streakDays} hr</strong>
            </span>
          </div>
          <div className="h-1.5 w-full max-w-md rounded-full bg-[var(--wt-elevated)] overflow-hidden">
            <div
              className="h-full bg-[var(--wt-blue-fill)] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0.5, Number(masteryPct)))}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="theory-random-btn"
            onClick={handleRandom}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Acak Teori
          </button>
          <button
            type="button"
            onClick={() => setStatus((s) => (s === 'bookmarked' ? 'all' : 'bookmarked'))}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap ${
              status === 'bookmarked'
                ? 'bg-[var(--wt-blue-fill)] text-white border-transparent'
                : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Favorit ({progress.bookmarkedIds.length})
          </button>
        </div>
      </div>

      {/* Filter Toolbar & 20-Domain Strip */}
      <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
          <div className="relative md:col-span-5">
            <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              data-testid="theory-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari teori, kode, penulis, atau contoh BEI (mis. Markowitz, Kelly, Sharpe)..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue-fill)]"
            />
          </div>

          <select
            aria-label="Filter tingkat kesulitan"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as TheoryDifficulty | 'ALL')}
            className="md:col-span-2 px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[12px] text-[var(--wt-text)]"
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
            className="md:col-span-2 px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[12px] text-[var(--wt-text)]"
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
            className="md:col-span-3 px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[12px] text-[var(--wt-text)]"
          >
            <option value="ALL">Semua Simulator Grafik (12)</option>
            {(Object.keys(CHART_LABELS) as TheoryChartKind[]).map((kind) => (
              <option key={kind} value={kind}>
                {CHART_LABELS[kind]}
              </option>
            ))}
          </select>
        </div>

        {/* Horizontal scrollable domain strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setDomainId('ALL')}
            className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums ${
              domainId === 'ALL'
                ? 'bg-[var(--wt-blue-fill)] text-white'
                : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
            }`}
          >
            Semua ({ALL_INVESTMENT_THEORIES.length})
          </button>
          {THEORY_DOMAINS.map((d) => (
            <button
              key={d.id}
              type="button"
              data-testid={`domain-filter-${d.id}`}
              onClick={() => setDomainId(d.id)}
              className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap tabular-nums ${
                domainId === d.id
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              {d.shortLabel} ({d.theoryCount})
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace: Catalog Rail + Interactive Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Catalog Rail */}
        <aside className="lg:col-span-4 xl:col-span-3 wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--wt-border)] flex items-center justify-between text-[11px] text-[var(--wt-muted)] tabular-nums">
            <span data-testid="theory-filtered-count">
              Menampilkan {filtered.length.toLocaleString('id-ID')} teori
            </span>
            <span>
              Hal {safePage}/{totalPages}
            </span>
          </div>

          {pageItems.length === 0 ? (
            <div className="p-6 text-center text-[12px] text-[var(--wt-muted)] space-y-2">
              <p>Tidak ada teori yang sesuai filter pencarian.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setDomainId('ALL');
                  setDifficulty('ALL');
                  setChartKind('ALL');
                  setStatus('all');
                }}
                className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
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
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`theory-item-${item.id}`}
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-3 py-2.5 transition-colors block ${
                      active
                        ? 'bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                        : 'hover:bg-[var(--wt-elevated)]/60 text-[var(--wt-text)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                      <span className="truncate font-medium">
                        #{String(item.index).padStart(4, '0')} · {item.code}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        {itemBookmarked && (
                          <Bookmark className="w-3 h-3 text-amber-500 fill-amber-500" />
                        )}
                        {itemMastered && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        )}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[12px] font-medium leading-snug line-clamp-2">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[var(--wt-muted)] truncate">
                      {item.domainLabel} · {DIFF_LABEL[item.difficulty]}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Pagination Footer */}
          <div className="px-3 py-2 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-elevated)]/25">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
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
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)]"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>

        {/* Right Interactive Stage */}
        <section className="lg:col-span-8 xl:col-span-9 space-y-3 min-w-0">
          {/* Selected Theory Header */}
          <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-4 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] text-[var(--wt-muted)] tabular-nums truncate">
                #{String(selectedTheory.index).padStart(4, '0')} · {selectedTheory.code} ·{' '}
                {selectedTheory.domainLabel} · {selectedTheory.subtopic} ·{' '}
                {DIFF_LABEL[selectedTheory.difficulty]}
              </div>
              <h2
                className="text-[17px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug"
                data-testid="selected-theory-title"
              >
                {selectedTheory.title}
              </h2>
              <div className="text-[11.5px] text-[var(--wt-muted)]">
                {selectedTheory.englishTitle} · {selectedTheory.author} ({selectedTheory.year})
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Teori sebelumnya"
                onClick={() => handlePrevNext(-1)}
                className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Teori berikutnya"
                onClick={() => handlePrevNext(1)}
                className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="theory-bookmark-btn"
                onClick={() =>
                  setProgress((prev) => toggleTheoryBookmark(prev, selectedTheory.id))
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap ${
                  isBookmarked
                    ? 'border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400'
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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                  isMastered
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[var(--wt-blue-fill)] text-white hover:opacity-95'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isMastered ? 'Sudah Dikuasai' : 'Tandai Dikuasai'}
              </button>
            </div>
          </div>

          {/* Interactive Animated Chart Engine */}
          <TheoryInteractiveChart
            theory={selectedTheory}
            accentHex={selectedDomainMeta?.accentHex || '#0284c7'}
          />

          {/* Dedicated Real-Time DCF (WACC & Terminal Growth) Widget */}
          {(() => {
            const isDcfRelevant =
              selectedTheory.chartKind === 'dcf_compounding' ||
              selectedTheory.domainId === 'value-fundamental' ||
              selectedTheory.domainId === 'corporate-valuation';
            const expanded = showDcfOverride ?? isDcfRelevant;
            if (!expanded) {
              return (
                <div className="flex justify-end">
                  <button
                    type="button"
                    data-testid="toggle-dcf-widget"
                    onClick={() => setShowDcfOverride(true)}
                    className="px-3 py-1.5 rounded-md border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
                  >
                    + Buka Simulasi DCF (WACC &amp; Terminal Growth)
                  </button>
                </div>
              );
            }
            return (
              <div className="space-y-1.5">
                {!isDcfRelevant && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowDcfOverride(false)}
                      className="text-[11px] text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
                    >
                      Sembunyikan Model DCF
                    </button>
                  </div>
                )}
                <DcfInteractiveWidget />
              </div>
            );
          })()}

          {/* Tabbed Concept Deck */}
          <div className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden">
            <div className="px-3 pt-2 border-b border-[var(--wt-border)] flex flex-wrap items-center gap-1">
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
                  data-testid={`detail-tab-${t.id}`}
                  onClick={() => setDetailTab(t.id)}
                  className={`px-3 py-2 text-[12px] font-medium border-b-2 transition-colors whitespace-nowrap ${
                    detailTab === t.id
                      ? 'border-[var(--wt-blue-fill)] text-[var(--wt-text)]'
                      : 'border-transparent text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="p-4 text-[13px] leading-relaxed text-[var(--wt-text)]">
              {detailTab === 'intuition' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                        Ringkasan Konsep
                      </div>
                      <p className="text-[13px]">{selectedTheory.summary}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                        Intuisi Cepat
                      </div>
                      <p className="text-[13px]">{selectedTheory.intuition}</p>
                    </div>
                  </div>

                  <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-3 space-y-1">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                      Formula Matematis
                    </div>
                    <div className="font-mono text-[13.5px] font-medium text-[var(--wt-text)] break-words">
                      {selectedTheory.formula}
                    </div>
                    <div className="text-[11.5px] text-[var(--wt-muted)]">
                      {selectedTheory.variablesNote}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                      Contoh Penerapan di Pasar Modal Indonesia (BEI / IHSG)
                    </div>
                    <p className="text-[13px]">{selectedTheory.idxExample}</p>
                  </div>
                </div>
              )}

              {detailTab === 'assumptions' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                      Asumsi Utama Model
                    </div>
                    <ul className="space-y-1.5 list-disc pl-4 text-[12.5px]">
                      {selectedTheory.assumptions.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                      Batasan & Risiko Penerapan
                    </div>
                    <ul className="space-y-1.5 list-disc pl-4 text-[12.5px]">
                      {selectedTheory.limitations.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {detailTab === 'references' && (
                <div className="space-y-2.5" data-testid="theory-references-list">
                  <div className="text-[11.5px] text-[var(--wt-muted)] flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    Sumber akademik, buku kanonik, standar CFA Institute, regulasi OJK, dan fatwa DSN-MUI.
                  </div>
                  <div className="divide-y divide-[var(--wt-border)] rounded-lg border border-[var(--wt-border)]">
                    {selectedTheory.references.map((ref) => (
                      <div
                        key={ref.id}
                        className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[12.5px] font-medium text-[var(--wt-text)]">
                            {ref.title}
                          </div>
                          <div className="text-[11.5px] text-[var(--wt-muted)]">
                            {ref.author} ({ref.year}) · {ref.publication} ·{' '}
                            {REF_TYPE_LABEL[ref.type]}
                          </div>
                        </div>
                        {ref.url && (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-blue)] hover:bg-[var(--wt-elevated)] shrink-0 whitespace-nowrap"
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
                <div className="space-y-3" data-testid="theory-quiz-panel">
                  <div className="flex items-start gap-2">
                    <HelpCircle className="w-4 h-4 text-[var(--wt-blue)] mt-0.5 shrink-0" />
                    <p className="text-[13.5px] font-medium text-[var(--wt-text)]">
                      {selectedTheory.quiz.question}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {selectedTheory.quiz.options.map((opt, idx) => {
                      const picked = quizChoice === idx;
                      const isCorrect = idx === selectedTheory.quiz.answerIndex;
                      let stateStyle =
                        'border-[var(--wt-border)] hover:bg-[var(--wt-elevated)] text-[var(--wt-text)]';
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
                          data-testid={`quiz-option-${idx}`}
                          onClick={() => handleQuizSelect(idx)}
                          className={`w-full text-left px-3 py-2 rounded-lg border text-[12.5px] transition-colors ${stateStyle}`}
                        >
                          <span className="font-semibold mr-2">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {quizChoice !== null && (
                    <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-3 text-[12px] space-y-1">
                      <div className="font-semibold text-[var(--wt-text)]">
                        {quizChoice === selectedTheory.quiz.answerIndex
                          ? 'Jawaban Tepat — pemahaman Anda tercatat.'
                          : 'Belum tepat — simak penjelasan berikut.'}
                      </div>
                      <p className="text-[var(--wt-muted)]">
                        {selectedTheory.quiz.explanation}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
