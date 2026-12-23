import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Cloud,
  Compass,
  EyeOff,
  FileText,
  HardDrive,
  Landmark,
  RotateCcw,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';
import type {
  ClinicFilterMode,
  ClinicSeverity,
  PortfolioClinicEvaluation,
  PortfolioTheoryPrescription,
} from '../../lib/theoryPortfolioClinic.ts';

export interface TheoryPortfolioClinicViewProps {
  evaluation: PortfolioClinicEvaluation;
  portfolios: Array<{ id: string; name: string; holdingsCount: number }>;
  activePortfolioId: string;
  searchQuery?: string;
  cloudSyncEnabled: boolean;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  onSelectPortfolio: (portfolioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
  onToggleTheoryMastered: (theoryId: string) => void;
  onLaunchTutor: (theoryId: string, symbol?: string | null) => void;
  onStartScenario: (scenarioId: string) => void;
  onOpenCaseStudy: (caseId: string) => void;
  onSetTriageStatus: (ruleId: string, status: 'open' | 'resolved' | 'dismissed') => void;
  onChangeNote: (ruleId: string, note: string) => void;
}

const SEVERITY_META: Record<
  ClinicSeverity,
  {
    label: string;
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  high: {
    label: 'Prioritas Tinggi',
    badgeClass:
      'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
    Icon: AlertOctagon,
  },
  medium: {
    label: 'Perlu Ditinjau',
    badgeClass:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  enrichment: {
    label: 'Pengayaan',
    badgeClass:
      'border-[var(--wt-blue)]/35 bg-[var(--wt-blue-fill)]/10 text-[var(--wt-blue)]',
    Icon: Compass,
  },
};

function formatCompactIdr(value: number): string {
  if (!Number.isFinite(value) || value === 0) return 'Rp0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    })} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} Jt`;
  }
  return `${sign}Rp${Math.round(abs).toLocaleString('id-ID')}`;
}

function formatPct(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export function TheoryPortfolioClinicView({
  evaluation,
  portfolios,
  activePortfolioId,
  searchQuery = '',
  cloudSyncEnabled,
  syncStatus,
  onSelectPortfolio,
  onOpenTheory,
  onToggleTheoryMastered,
  onLaunchTutor,
  onStartScenario,
  onOpenCaseStudy,
  onSetTriageStatus,
  onChangeNote,
}: TheoryPortfolioClinicViewProps) {
  const [filterMode, setFilterMode] = useState<ClinicFilterMode>('all');
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [, setLoadedTick] = useState(0);

  const { snapshot, prescriptions, counts } = evaluation;

  // Ensure all prescribed theory catalog parts are loaded so cards show real titles & domains
  const allPrescribedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of prescriptions) {
      for (const ref of p.recommendedTheories) {
        ids.add(ref.theoryId);
      }
    }
    return Array.from(ids);
  }, [prescriptions]);

  useEffect(() => {
    let active = true;
    if (allPrescribedIds.length === 0) return;
    loadPartsForIds(allPrescribedIds)
      .then(() => {
        if (active) setLoadedTick((v) => v + 1);
      })
      .catch(() => {
        // Fallback titles remain visible
      });
    return () => {
      active = false;
    };
  }, [allPrescribedIds]);

  const filteredPrescriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return prescriptions.filter((item) => {
      if (filterMode === 'open') {
        if (item.isCompleted || item.triageStatus === 'dismissed') return false;
      } else if (filterMode === 'completed') {
        if (!item.isCompleted || item.triageStatus === 'dismissed') return false;
      } else if (filterMode === 'dismissed') {
        if (item.triageStatus !== 'dismissed') return false;
      }

      if (!q) return true;
      const hay = [
        item.title,
        item.categoryLabel,
        item.evidenceSummary,
        item.whyItMatters,
        item.personalNote,
        ...item.affectedSymbols,
        ...item.recommendedTheories.map((r) => {
          const loaded = getLoadedTheoryById(r.theoryId);
          return `${r.fallbackTitle} ${loaded?.title ?? ''} ${loaded?.code ?? ''}`;
        }),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [prescriptions, filterMode, searchQuery]);

  const toggleNoteDrawer = (ruleId: string) => {
    setExpandedNotes((prev) => ({ ...prev, [ruleId]: !prev[ruleId] }));
  };

  return (
    <section
      className="space-y-4"
      data-testid="theory-portfolio-clinic-view"
      aria-label="Klinik Rekomendasi Teori dari Portofolio Aktif"
    >
      {/* Top Diagnostic Masthead & Portfolio Switcher */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-[var(--wt-blue)]">
              <Stethoscope className="w-4 h-4 shrink-0" />
              <span>Klinik Diagnostik Portofolio BEI</span>
              <span aria-hidden="true" className="text-[var(--wt-muted)]">·</span>
              <span className="inline-flex items-center gap-1 text-[var(--wt-muted)]">
                {cloudSyncEnabled ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                    {syncStatus === 'syncing'
                      ? 'Menyinkronkan catatan...'
                      : 'Tersinkron cloud & lokal'}
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5" />
                    Tersimpan lokal otomatis
                  </>
                )}
              </span>
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-semibold tracking-tight text-[var(--wt-text)]">
              Resep Teori Berdasarkan Kondisi Portofolio Aktif
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-muted)]">
              Menganalisis konsentrasi bobot, sektor, rasio fundamental, sinyal teknikal, dan riwayat aksi korporasi pada portofolio Anda untuk menyarankan teori yang paling relevan dipelajari sekarang.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {portfolios.length > 0 && (
              <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-2.5 h-9 text-[12px]">
                <Briefcase className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
                <span className="text-[var(--wt-muted)] whitespace-nowrap">Portofolio:</span>
                <select
                  aria-label="Pilih portofolio aktif untuk Klinik"
                  data-testid="clinic-portfolio-select"
                  value={activePortfolioId}
                  onChange={(e) => onSelectPortfolio(e.target.value)}
                  className="bg-transparent font-medium text-[var(--wt-text)] focus:outline-none max-w-[200px]"
                >
                  {portfolios.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.holdingsCount} emiten)
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Link
              to="/portfolio-office"
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
            >
              Kelola Portofolio
              <ArrowUpRight className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
            </Link>
          </div>
        </div>

        {/* 4-Column Telemetry Strip */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
          data-testid="clinic-telemetry-strip"
        >
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] text-[var(--wt-muted)]">Nilai Portofolio &amp; Porsi Kas</div>
            <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
              <span className="text-[15px] font-semibold text-[var(--wt-text)]">
                {formatCompactIdr(snapshot.totalValueIdr)}
              </span>
              <span className="text-[12px] text-[var(--wt-muted)]">
                Kas {formatPct(snapshot.cashWeightPct)}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] text-[var(--wt-muted)]">Konsentrasi Saham Terbesar</div>
            <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
              <span className="text-[15px] font-semibold text-[var(--wt-text)]">
                {snapshot.topHoldingSymbol ?? '—'}
              </span>
              <span
                className={`text-[12px] font-medium ${
                  snapshot.topHoldingWeightPct > 25
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-[var(--wt-muted)]'
                }`}
              >
                {snapshot.topHoldingSymbol ? formatPct(snapshot.topHoldingWeightPct) : '0 emiten'}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] text-[var(--wt-muted)]">Sektor Terbesar &amp; Sebaran</div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[14px] font-semibold text-[var(--wt-text)] truncate">
                {snapshot.topSectorName ?? 'Belum ada sektor'}
              </span>
              <span className="font-mono tabular-nums text-[12px] text-[var(--wt-muted)] shrink-0">
                {snapshot.topSectorName
                  ? `${formatPct(snapshot.topSectorWeightPct)} (${snapshot.distinctSectorsCount})`
                  : '—'}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] text-[var(--wt-muted)]">Tindak Lanjut Resep Klinik</div>
            <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
              <span className="text-[15px] font-semibold text-[var(--wt-text)]">
                {counts.completed}/{counts.total} selesai
              </span>
              <span className="text-[12px] text-[var(--wt-muted)]">
                {counts.open} perlu aksi
              </span>
            </div>
          </div>
        </div>

        {/* Empty Portfolio Onboarding Callout */}
        {snapshot.isEmptyPortfolio && (
          <div
            className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            data-testid="clinic-empty-portfolio-banner"
          >
            <div className="text-[12.5px] text-[var(--wt-text)]">
              <span className="font-semibold">Portofolio &ldquo;{snapshot.portfolioName}&rdquo; belum memiliki posisi saham terbuka.</span>{' '}
              <span className="text-[var(--wt-muted)]">
                Sambil menunggu transaksi pertama Anda, pelajari 3 paket pondasi risiko, valuasi, dan psikologi pasar BEI di bawah ini.
              </span>
            </div>
            <Link
              to="/portfolio-office"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              Catat Transaksi Pertama
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* Filter & Triage Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--wt-border)]">
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] overflow-x-auto max-w-full"
            role="group"
            aria-label="Filter status diagnosis Klinik"
          >
            {(
              [
                { id: 'all', label: `Semua (${counts.total})` },
                { id: 'open', label: `Perlu Aksi (${counts.open})` },
                { id: 'completed', label: `Selesai (${counts.completed})` },
                { id: 'dismissed', label: `Diabaikan (${counts.dismissed})` },
              ] as const
            ).map((tab) => {
              const active = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`clinic-filter-${tab.id}`}
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
            {counts.highOpen > 0 ? (
              <span className="font-medium text-rose-600 dark:text-rose-400">
                {counts.highOpen} prioritas tinggi aktif
              </span>
            ) : counts.open > 0 ? (
              <span>{counts.open} peninjauan siap dipelajari</span>
            ) : (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                Seluruh rekomendasi aktif telah dituntaskan
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Prescriptions Matrix / List */}
      {filteredPrescriptions.length === 0 ? (
        <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-8 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
          <h3 className="text-[15px] font-semibold text-[var(--wt-text)]">
            Tidak ada temuan pada filter ini
          </h3>
          <p className="text-[12.5px] text-[var(--wt-muted)] max-w-md mx-auto">
            {searchQuery.trim()
              ? 'Kata kunci pencarian belum cocok dengan resep portofolio saat ini.'
              : filterMode === 'dismissed'
                ? 'Belum ada rekomendasi yang Anda abaikan.'
                : 'Semua temuan di kategori ini sudah ditangani atau diselesaikan.'}
          </p>
          {filterMode !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="mt-1 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
            >
              Tampilkan Semua Temuan
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPrescriptions.map((item) => (
            <ClinicPrescriptionCard
              key={item.ruleId}
              item={item}
              noteOpen={Boolean(expandedNotes[item.ruleId] || item.personalNote.trim().length > 0)}
              onToggleNoteDrawer={() => toggleNoteDrawer(item.ruleId)}
              onOpenTheory={onOpenTheory}
              onToggleTheoryMastered={onToggleTheoryMastered}
              onLaunchTutor={onLaunchTutor}
              onStartScenario={onStartScenario}
              onOpenCaseStudy={onOpenCaseStudy}
              onSetTriageStatus={onSetTriageStatus}
              onChangeNote={onChangeNote}
            />
          ))}
        </div>
      )}
    </section>
  );
}

interface ClinicPrescriptionCardProps {
  item: PortfolioTheoryPrescription;
  noteOpen: boolean;
  onToggleNoteDrawer: () => void;
  onOpenTheory: (theoryId: string) => void;
  onToggleTheoryMastered: (theoryId: string) => void;
  onLaunchTutor: (theoryId: string, symbol?: string | null) => void;
  onStartScenario: (scenarioId: string) => void;
  onOpenCaseStudy: (caseId: string) => void;
  onSetTriageStatus: (ruleId: string, status: 'open' | 'resolved' | 'dismissed') => void;
  onChangeNote: (ruleId: string, note: string) => void;
}

function ClinicPrescriptionCard({
  item,
  noteOpen,
  onToggleNoteDrawer,
  onOpenTheory,
  onToggleTheoryMastered,
  onLaunchTutor,
  onStartScenario,
  onOpenCaseStudy,
  onSetTriageStatus,
  onChangeNote,
}: ClinicPrescriptionCardProps) {
  const sev = SEVERITY_META[item.severity];
  const SevIcon = sev.Icon;
  const primaryTheoryId = item.recommendedTheories[0]?.theoryId ?? 'theory-0001';

  return (
    <article
      data-testid={`clinic-card-${item.ruleId}`}
      className={`rounded-xl border bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4 transition-colors ${
        item.triageStatus === 'dismissed'
          ? 'border-[var(--wt-border)] opacity-75'
          : item.isCompleted
            ? 'border-emerald-500/35'
            : 'border-[var(--wt-border)]'
      }`}
    >
      {/* Card Header: Urgency + Category + Affected Tickers + Triage Actions */}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border font-medium whitespace-nowrap ${sev.badgeClass}`}
            >
              <SevIcon className="w-3.5 h-3.5 shrink-0" />
              {sev.label}
            </span>
            <span className="font-medium text-[var(--wt-muted)]">{item.categoryLabel}</span>
            {item.isCompleted && item.triageStatus !== 'dismissed' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {item.allTheoriesMastered ? 'Semua Teori Dikuasai' : 'Ditandai Selesai'}
              </span>
            )}
            {item.triageStatus === 'dismissed' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] font-medium whitespace-nowrap">
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
                Diabaikan
              </span>
            )}
            {item.affectedSymbols.length > 0 && (
              <span className="font-mono text-[11px] text-[var(--wt-text)] bg-[var(--wt-elevated)] px-2 py-0.5 rounded-md">
                {item.affectedSymbols.slice(0, 5).join(', ')}
                {item.affectedSymbols.length > 5 ? ` +${item.affectedSymbols.length - 5}` : ''}
              </span>
            )}
          </div>

          <h3 className="text-[16px] font-semibold text-[var(--wt-text)] leading-snug">
            {item.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {item.triageStatus === 'resolved' ? (
            <button
              type="button"
              data-testid={`clinic-reopen-${item.ruleId}`}
              onClick={() => onSetTriageStatus(item.ruleId, 'open')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Buka Lagi
            </button>
          ) : (
            <button
              type="button"
              data-testid={`clinic-resolve-${item.ruleId}`}
              onClick={() => onSetTriageStatus(item.ruleId, 'resolved')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tandai Selesai
            </button>
          )}

          {item.triageStatus === 'dismissed' ? (
            <button
              type="button"
              data-testid={`clinic-undismiss-${item.ruleId}`}
              onClick={() => onSetTriageStatus(item.ruleId, 'open')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Pulihkan
            </button>
          ) : (
            <button
              type="button"
              data-testid={`clinic-dismiss-${item.ruleId}`}
              onClick={() => onSetTriageStatus(item.ruleId, 'dismissed')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <EyeOff className="w-3.5 h-3.5" />
              Abaikan
            </button>
          )}
        </div>
      </div>

      {/* Diagnostic Evidence & Clinical Rationale */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-[12.5px]">
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 px-3.5 py-2.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
            Bukti Data Portofolio
          </div>
          <p className="text-[var(--wt-text)] leading-relaxed">{item.evidenceSummary}</p>
        </div>
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 px-3.5 py-2.5 space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
            Mengapa Teori Ini Mendesak
          </div>
          <p className="text-[var(--wt-muted)] leading-relaxed">{item.whyItMatters}</p>
        </div>
      </div>

      {/* Prescribed Theories List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--wt-muted)]">
          <span className="font-semibold text-[var(--wt-text)]">
            Resep Bacaan Utama ({item.masteredCount}/{item.recommendedTheories.length} dikuasai)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {item.recommendedTheories.map((ref) => {
            const loaded = getLoadedTheoryById(ref.theoryId);
            const title = loaded?.title ?? ref.fallbackTitle;
            const code = loaded?.code ?? ref.theoryId.toUpperCase();
            return (
              <div
                key={ref.theoryId}
                className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/40 p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)] font-mono tabular-nums">
                    <span>{code}</span>
                    {ref.isMastered && (
                      <span className="inline-flex items-center gap-1 font-sans font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" />
                        Dikuasai
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] font-semibold text-[var(--wt-text)] leading-snug">
                    {title}
                  </div>
                  <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">
                    {ref.relevanceNote}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--wt-border)]">
                  <button
                    type="button"
                    data-testid={`clinic-open-theory-${item.ruleId}-${ref.theoryId}`}
                    onClick={() => onOpenTheory(ref.theoryId)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Buka Ruang Baca
                  </button>
                  <button
                    type="button"
                    data-testid={`clinic-master-theory-${item.ruleId}-${ref.theoryId}`}
                    onClick={() => onToggleTheoryMastered(ref.theoryId)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      ref.isMastered
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                    }`}
                  >
                    {ref.isMastered ? 'Dikuasai ✓' : 'Tandai Paham'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cross-Module Practice Actions & Personal Reflection Note Toggle */}
      <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid={`clinic-tutor-${item.ruleId}`}
            onClick={() => onLaunchTutor(primaryTheoryId, item.suggestedTutorSymbol)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Bedah {item.suggestedTutorSymbol || 'Emiten'} di Tutor AI
          </button>

          {item.relatedScenarioId && (
            <button
              type="button"
              data-testid={`clinic-scenario-${item.ruleId}`}
              onClick={() => onStartScenario(item.relatedScenarioId!)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
              Uji Simulasi BEI
            </button>
          )}

          {item.relatedCaseId && (
            <button
              type="button"
              data-testid={`clinic-case-${item.ruleId}`}
              onClick={() => onOpenCaseStudy(item.relatedCaseId!)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
              Studi Kasus BEI
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid={`clinic-note-toggle-${item.ruleId}`}
          onClick={onToggleNoteDrawer}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
        >
          <FileText className="w-3.5 h-3.5" />
          {item.personalNote.trim() ? 'Edit Catatan Refleksi' : 'Tambah Catatan Refleksi'}
        </button>
      </div>

      {noteOpen && (
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)]">
            <label htmlFor={`clinic-note-${item.ruleId}`} className="font-medium text-[var(--wt-text)]">
              Catatan Peninjauan &amp; Rencana Tindakan Pribadi
            </label>
            <span className="font-mono tabular-nums">{item.personalNote.length}/400</span>
          </div>
          <textarea
            id={`clinic-note-${item.ruleId}`}
            data-testid={`clinic-note-input-${item.ruleId}`}
            rows={2}
            maxLength={400}
            value={item.personalNote}
            onChange={(e) => onChangeNote(item.ruleId, e.target.value)}
            placeholder="Catat keputusan Anda (mis. 'Batasi BBCA maksimal 25% setelah pembagian dividen atau alihkan dana baru ke sektor kesehatan')..."
            className="w-full rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-y"
          />
        </div>
      )}
    </article>
  );
}
