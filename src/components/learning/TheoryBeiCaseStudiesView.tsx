import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  Landmark,
  Layers,
  Square,
  Users,
} from 'lucide-react';
import {
  BEI_CASE_STUDIES,
  type BeiCaseInvestorPlaybook,
} from '../../lib/theoryPracticeAndCases.ts';
import { BEI_DECISION_SCENARIOS } from '../../lib/theoryDecisionScenarios.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

const SCENARIO_BY_CASE_ID = new Map(
  BEI_DECISION_SCENARIOS.map((s) => [s.pairedCaseId, s.id])
);

export interface TheoryBeiCaseStudiesViewProps {
  searchQuery?: string;
  focusedCaseId?: string | null;
  onOpenTheory: (theoryId: string) => void;
  onStartScenario?: (scenarioId: string) => void;
}

const VERDICT_META: Record<
  BeiCaseInvestorPlaybook['verdict'],
  { label: string; borderClass: string; bgClass: string; textClass: string }
> = {
  berhasil: {
    label: 'Berhasil',
    borderClass: 'border-emerald-500/30',
    bgClass: 'bg-emerald-500/5',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  gagal: {
    label: 'Terjebak Rugi',
    borderClass: 'border-rose-500/30',
    bgClass: 'bg-rose-500/5',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  campuran: {
    label: 'Moderat / Terkendali',
    borderClass: 'border-amber-500/30',
    bgClass: 'bg-amber-500/5',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
};

export function TheoryBeiCaseStudiesView({
  searchQuery = '',
  focusedCaseId = null,
  onOpenTheory,
  onStartScenario,
}: TheoryBeiCaseStudiesViewProps) {
  const sectors = useMemo(
    () => Array.from(new Set(BEI_CASE_STUDIES.map((c) => c.sectorTag))),
    []
  );
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [expandedIds, setExpandedIds] = useState<string[]>(() =>
    BEI_CASE_STUDIES.length > 0 ? [BEI_CASE_STUDIES[0].id] : []
  );
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [, setPartsLoadedTick] = useState(0);

  useEffect(() => {
    if (!focusedCaseId) return;
    setSelectedSector('ALL');
    setExpandedIds((prev) => (prev.includes(focusedCaseId) ? prev : [focusedCaseId, ...prev]));
  }, [focusedCaseId]);

  const allRelatedTheoryIds = useMemo(() => {
    const set = new Set<string>();
    for (const cs of BEI_CASE_STUDIES) {
      for (const tid of cs.relatedTheoryIds) set.add(tid);
      for (const link of cs.theoryDeepLinks) set.add(link.theoryId);
    }
    return Array.from(set);
  }, []);

  useEffect(() => {
    let active = true;
    loadPartsForIds(allRelatedTheoryIds)
      .then(() => {
        if (active) setPartsLoadedTick((n) => n + 1);
      })
      .catch(() => {
        // Fallback labels remain visible if a chunk fails to preload
      });
    return () => {
      active = false;
    };
  }, [allRelatedTheoryIds]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BEI_CASE_STUDIES.filter((cs) => {
      if (selectedSector !== 'ALL' && cs.sectorTag !== selectedSector) return false;
      if (!q) return true;
      const hay = [
        cs.period,
        cs.sectorTag,
        cs.title,
        cs.subtitle,
        cs.tickers.join(' '),
        cs.chronology,
        cs.timelinePhases.map((p) => `${p.phase} ${p.detail} ${p.marketSignal}`).join(' '),
        cs.whatWorked.join(' '),
        cs.mistakeLessons.join(' '),
        cs.theoryDeepLinks.map((d) => `${d.roleTag} ${d.applicationNote}`).join(' '),
        cs.verificationChecklist.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [selectedSector, searchQuery]);

  const hasSearch = searchQuery.trim().length > 0;

  const isExpanded = (caseId: string) => hasSearch || expandedIds.includes(caseId);

  const toggleExpand = (caseId: string) => {
    setExpandedIds((prev) =>
      prev.includes(caseId) ? prev.filter((id) => id !== caseId) : [...prev, caseId]
    );
  };

  const expandAllFiltered = () => {
    setExpandedIds(filteredCases.map((c) => c.id));
  };

  const collapseAll = () => {
    setExpandedIds([]);
  };

  const toggleChecklistItem = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalDeepLinks = useMemo(
    () => BEI_CASE_STUDIES.reduce((acc, cs) => acc + cs.theoryDeepLinks.length, 0),
    []
  );

  return (
    <section
      className="space-y-4"
      data-testid="theory-bei-cases-view"
      aria-label="Studi kasus historis pasar modal Indonesia"
    >
      {/* Header & Sector Filter */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
              <h2 className="text-[16px] font-semibold text-[var(--wt-text)]">
                Studi Kasus Historis Pasar Modal Indonesia (BEI)
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              Bedah komprehensif peristiwa nyata di IHSG &amp; emiten BEI: kronologi empat fase, matriks data sebelum–ekstrem–normalisasi, perbandingan keputusan investor, peta teori terpakai, serta daftar uji pra-eksekusi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11.5px] tabular-nums">
            <span className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 text-[var(--wt-text)] font-medium">
              {BEI_CASE_STUDIES.length} Episode Nyata
            </span>
            <span className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 text-[var(--wt-text)] font-medium">
              {totalDeepLinks} Tautan Teori
            </span>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={expandAllFiltered}
                className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                Buka Semua
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                Ringkas
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--wt-border)]">
          <button
            type="button"
            onClick={() => setSelectedSector('ALL')}
            className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              selectedSector === 'ALL'
                ? 'bg-[var(--wt-blue-fill)] text-white'
                : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
            }`}
          >
            Semua Episode ({BEI_CASE_STUDIES.length})
          </button>
          {sectors.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSelectedSector(sec)}
              className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                selectedSector === sec
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {filteredCases.length === 0 ? (
        <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-8 text-center text-[13px] text-[var(--wt-muted)]">
          Tidak ada studi kasus yang cocok dengan pencarian atau filter sektor Anda.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCases.map((cs) => {
            const expanded = isExpanded(cs.id);
            const accent = cs.accentHex ?? '#0f766e';
            const checkedCount = cs.verificationChecklist.filter(
              (_, idx) => checkedItems[`${cs.id}:${idx}`]
            ).length;

            return (
              <article
                key={cs.id}
                data-testid={`bei-case-card-${cs.id}`}
                style={{ '--card-accent': accent } as React.CSSProperties}
                className="wt-library-card rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)]"
              >
                <div
                  className="wt-library-spine w-full"
                  style={{ backgroundColor: accent }}
                />

                <div className="p-5 sm:p-6 space-y-4">
                  {/* Top Header & Bridge Actions */}
                  <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-3">
                    <div className="min-w-0 space-y-1 max-w-3xl">
                      <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                        <span
                          className="font-mono font-semibold"
                          style={{ color: accent }}
                        >
                          Periode {cs.period}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{cs.sectorTag}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono text-[var(--wt-text)]">
                          Emiten: {cs.tickers.join(', ')}
                        </span>
                      </div>
                      <h3 className="text-[17px] font-semibold tracking-tight text-[var(--wt-text)]">
                        {cs.title}
                      </h3>
                      <p className="text-[13px] text-[var(--wt-muted)] leading-relaxed">
                        {cs.subtitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                      {(() => {
                        const pairedScenarioId = SCENARIO_BY_CASE_ID.get(cs.id);
                        if (!onStartScenario || !pairedScenarioId) return null;
                        return (
                          <button
                            type="button"
                            data-testid={`bei-case-sim-${cs.id}`}
                            onClick={() => onStartScenario(pairedScenarioId)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-blue)]/40 bg-[var(--wt-blue)]/10 text-[var(--wt-blue)] text-[12px] font-semibold hover:bg-[var(--wt-blue)]/15 transition-colors whitespace-nowrap"
                          >
                            <Compass className="w-3.5 h-3.5 shrink-0" />
                            <span>Latih di Simulasi</span>
                          </button>
                        );
                      })()}
                      <Link
                        to={cs.bridgeRoute.to}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
                      >
                        {cs.bridgeRoute.label}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                      {cs.secondaryBridge && (
                        <Link
                          to={cs.secondaryBridge.to}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-[var(--wt-text)] text-[12px] font-medium hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                        >
                          {cs.secondaryBridge.label}
                          <ArrowUpRight className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
                        </Link>
                      )}
                      {!hasSearch && (
                        <button
                          type="button"
                          data-testid={`bei-case-toggle-${cs.id}`}
                          onClick={() => toggleExpand(cs.id)}
                          aria-expanded={expanded}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                        >
                          <span>{expanded ? 'Ringkas' : 'Bedah Kasus'}</span>
                          {expanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Key Metrics Strip (always visible) */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {cs.marketMetrics.map((m) => (
                      <div
                        key={m.label}
                        className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/70 px-3 py-2"
                      >
                        <div className="text-[10.5px] text-[var(--wt-muted)]">{m.label}</div>
                        <div className="text-[12.5px] font-semibold text-[var(--wt-text)] tabular-nums mt-0.5">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Deep Dossier Body */}
                  {expanded && (
                    <div
                      className="space-y-5 pt-2 border-t border-[var(--wt-border)]"
                      data-testid={`bei-case-dossier-${cs.id}`}
                    >
                      {/* 1. Chronology Narrative */}
                      <div className="space-y-1.5">
                        <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">
                          Ringkasan Peristiwa &amp; Mekanisme Pasar
                        </div>
                        <p className="text-[13px] leading-[1.75] text-[var(--wt-text)] max-w-[85ch]">
                          {cs.chronology}
                        </p>
                      </div>

                      {/* 2. Timeline Phases */}
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                          <Clock className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                          <span>Linimasa Perkembangan Episode ({cs.timelinePhases.length} Fase)</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                          {cs.timelinePhases.map((tp) => (
                            <div
                              key={tp.phase}
                              className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3 flex flex-col justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div
                                  className="text-[10.5px] font-mono font-semibold tabular-nums"
                                  style={{ color: accent }}
                                >
                                  {tp.dateLabel}
                                </div>
                                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug">
                                  {tp.phase}
                                </div>
                                <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                                  {tp.detail}
                                </p>
                              </div>
                              <div className="pt-2 border-t border-[var(--wt-border)] text-[11px] text-[var(--wt-text)] leading-snug">
                                <span className="font-semibold text-[var(--wt-muted)]">Sinyal: </span>
                                {tp.marketSignal}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 3. Quantitative Before / Peak-or-Trough / Aftermath Matrix */}
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                          <Layers className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                          <span>Matriks Komparasi Indikator: Sebelum · Titik Ekstrem · Pasca-Peristiwa</span>
                        </div>
                        <div className="overflow-x-auto rounded-lg border border-[var(--wt-border)]">
                          <table className="w-full text-left border-collapse text-[12px]">
                            <thead>
                              <tr className="border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-[11px] font-semibold text-[var(--wt-muted)]">
                                <th className="py-2 px-3">Indikator Pasar / Fundamental</th>
                                <th className="py-2 px-3">Sebelum Episode</th>
                                <th className="py-2 px-3">Titik Ekstrem (Puncak / Dasar)</th>
                                <th className="py-2 px-3">Normalisasi / Pasca-Peristiwa</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--wt-border)] tabular-nums">
                              {cs.prePostMatrix.map((row) => (
                                <tr key={row.metric} className="hover:bg-[var(--wt-elevated)]/25">
                                  <td className="py-2.5 px-3 font-medium text-[var(--wt-text)]">
                                    {row.metric}
                                  </td>
                                  <td className="py-2.5 px-3 text-[var(--wt-muted)]">
                                    {row.beforeCrisis}
                                  </td>
                                  <td className="py-2.5 px-3 font-semibold text-[var(--wt-text)]">
                                    {row.peakOrTrough}
                                  </td>
                                  <td className="py-2.5 px-3 text-[var(--wt-text)]">
                                    {row.recoveryOrAftermath}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* 4. Contrasting Investor Playbooks */}
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                          <Users className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                          <span>Perbandingan Pendekatan Pelaku Pasar</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {cs.investorPlaybooks.map((pb) => {
                            const meta = VERDICT_META[pb.verdict];
                            return (
                              <div
                                key={pb.persona}
                                className={`rounded-lg border ${meta.borderClass} ${meta.bgClass} p-3.5 flex flex-col justify-between gap-2.5`}
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug">
                                      {pb.persona}
                                    </span>
                                    <span
                                      className={`text-[10.5px] font-semibold shrink-0 ${meta.textClass}`}
                                    >
                                      {meta.label}
                                    </span>
                                  </div>
                                  <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                                    {pb.approach}
                                  </p>
                                </div>
                                <div className="pt-2 border-t border-[var(--wt-border)]/70 text-[12px] text-[var(--wt-text)] leading-snug">
                                  <span className="font-semibold">Hasil: </span>
                                  {pb.outcome}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 5. Two-Column Lessons */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3.5 space-y-2">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Pendekatan yang Terbukti Bekerja
                          </div>
                          <ul className="space-y-1.5 text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                            {cs.whatWorked.map((point, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                                  {idx + 1}.
                                </span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-lg border border-rose-500/25 bg-rose-500/5 p-3.5 space-y-2">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-rose-700 dark:text-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            Pelajaran Kesalahan Umum Investor
                          </div>
                          <ul className="space-y-1.5 text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                            {cs.mistakeLessons.map((point, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="font-mono text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                                  {idx + 1}.
                                </span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* 6. Deep-Linked Theories Grid */}
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                          <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                          <span>Peta Teori Relevan &amp; Cara Menerapkannya</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {cs.theoryDeepLinks.map((link) => {
                            const loaded = getLoadedTheoryById(link.theoryId);
                            return (
                              <div
                                key={link.theoryId}
                                className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 flex flex-col justify-between gap-2"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)]">
                                    <span className="font-semibold text-[var(--wt-blue)]">
                                      {link.roleTag}
                                    </span>
                                    <span className="font-mono tabular-nums">
                                      {loaded ? `#${String(loaded.index).padStart(4, '0')} · ${loaded.code}` : link.theoryId}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    data-testid={`case-theory-link-${cs.id}-${link.theoryId}`}
                                    onClick={() => onOpenTheory(link.theoryId)}
                                    className="text-left text-[13px] font-semibold text-[var(--wt-text)] hover:text-[var(--wt-blue)] transition-colors leading-snug"
                                  >
                                    {loaded ? loaded.title : `Buka Teori ${link.theoryId}`} →
                                  </button>
                                  <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                                    {link.applicationNote}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* 7. Interactive Pre-Entry Audit Checklist */}
                      <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/25 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                            <ClipboardCheck className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                            <span>Checklist Uji Tuntas Sebelum Menghadapi Setup Serupa</span>
                          </div>
                          <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                            {checkedCount}/{cs.verificationChecklist.length} diperiksa
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {cs.verificationChecklist.map((rule, idx) => {
                            const key = `${cs.id}:${idx}`;
                            const isChecked = Boolean(checkedItems[key]);
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => toggleChecklistItem(key)}
                                className={`text-left flex items-start gap-2 rounded-md border px-2.5 py-2 text-[12px] transition-colors ${
                                  isChecked
                                    ? 'border-emerald-500/35 bg-emerald-500/5 text-[var(--wt-text)]'
                                    : 'border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                                }`}
                              >
                                {isChecked ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0 mt-0.5" />
                                )}
                                <span className="leading-snug">{rule}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Collapsed Footer Preview of Linked Theories */}
                  {!expanded && (
                    <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--wt-muted)]">
                        <span>{cs.timelinePhases.length} fase · {cs.prePostMatrix.length} metrik · {cs.theoryDeepLinks.length} teori:</span>
                        {cs.relatedTheoryIds.slice(0, 3).map((tid) => {
                          const loaded = getLoadedTheoryById(tid);
                          return (
                            <button
                              key={tid}
                              type="button"
                              data-testid={`case-theory-link-${cs.id}-${tid}`}
                              onClick={() => onOpenTheory(tid)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-[11px] font-medium text-[var(--wt-text)] hover:border-[var(--wt-blue)] hover:text-[var(--wt-blue)] transition-colors"
                            >
                              <BookOpen className="w-3 h-3 text-[var(--wt-blue)] shrink-0" />
                              <span>{loaded ? loaded.title : tid}</span>
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleExpand(cs.id)}
                        className="text-[12px] font-semibold text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                      >
                        Buka Bedah Kasus Lengkap →
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
