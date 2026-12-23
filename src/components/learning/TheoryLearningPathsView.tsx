import React, { useEffect, useState } from 'react';
import {
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Play,
} from 'lucide-react';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';
import {
  CURATED_LEARNING_PATHS,
  computeLearningPathProgress,
  type LearningPathSpec,
  type TheoryCertificateRecord,
} from '../../lib/theoryLearningPaths.ts';
import { exportTheoryCertificatePdf } from '../../lib/theoryCertificatePdf.ts';

export interface TheoryLearningPathsViewProps {
  masteredSet: Set<string>;
  bookmarkedSet?: Set<string>;
  activePathId: string | null;
  certificates: TheoryCertificateRecord[];
  onStartPathStep: (pathId: string, theoryId: string) => void;
  onToggleBookmark?: (theoryId: string, theoryTitle?: string) => void;
  onStartExam: (scopeType: 'path', scopeId: string) => void;
}

const LEVEL_LABEL: Record<LearningPathSpec['level'], string> = {
  PEMULA: 'Pemula',
  MENENGAH: 'Menengah',
  LANJUTAN: 'Lanjutan',
  CAMPURAN: 'Pemula–Menengah',
};

export function TheoryLearningPathsView({
  masteredSet,
  bookmarkedSet,
  activePathId,
  certificates,
  onStartPathStep,
  onToggleBookmark,
  onStartExam,
}: TheoryLearningPathsViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    activePathId ?? CURATED_LEARNING_PATHS[0]?.id ?? null
  );
  const [, setCacheTick] = useState(0);

  useEffect(() => {
    if (!expandedId) return;
    const path = CURATED_LEARNING_PATHS.find((p) => p.id === expandedId);
    if (!path) return;
    let cancelled = false;
    loadPartsForIds(path.theoryIds)
      .then(() => {
        if (!cancelled) setCacheTick((n) => n + 1);
      })
      .catch(() => {
        // Ignore transient chunk load errors; user can retry by toggling
      });
    return () => {
      cancelled = true;
    };
  }, [expandedId]);

  const bestCertByPath = new Map<string, TheoryCertificateRecord>();
  for (const cert of certificates) {
    if (cert.scopeType !== 'path') continue;
    const prev = bestCertByPath.get(cert.scopeId);
    if (!prev || cert.scorePct > prev.scorePct) {
      bestCertByPath.set(cert.scopeId, cert);
    }
  }

  return (
    <div className="space-y-6" data-testid="theory-learning-paths-view">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <div>
          <h2 className="text-[17px] font-semibold text-[var(--wt-text)]">
            Jalur Belajar Terkurasi Bertahap
          </h2>
          <p className="text-[12.5px] text-[var(--wt-muted)]">
            Ikuti urutan bacaan inti yang sudah dikurasi per profil investor, lalu uji pemahaman dengan ujian bersertifikat progres.
          </p>
        </div>
        <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
          {CURATED_LEARNING_PATHS.length} jalur · {bestCertByPath.size} sertifikat diraih
        </span>
      </div>

      <div className="space-y-3.5">
        {CURATED_LEARNING_PATHS.map((path) => {
          const stats = computeLearningPathProgress(path, masteredSet);
          const isExpanded = expandedId === path.id;
          const cert = bestCertByPath.get(path.id);
          const nextId = stats.nextTheoryId ?? path.theoryIds[0];

          return (
            <article
              key={path.id}
              data-testid={`learning-path-card-${path.id}`}
              style={{ '--card-accent': path.accentHex } as React.CSSProperties}
              className="wt-library-card group rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)]"
            >
              <div
                className="wt-library-spine w-full"
                style={{ backgroundColor: path.accentHex }}
              />
              <div className="p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="min-w-0 space-y-1.5 max-w-3xl">
                    <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                      <span className="font-semibold text-[var(--wt-text)]">
                        Jalur {String(path.order).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{LEVEL_LABEL[path.level]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{stats.totalCount} bacaan inti</span>
                      <span aria-hidden="true"> · </span>
                      <span>~{path.estimatedMinutes} menit</span>
                      {cert && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Lulus ujian ({cert.scorePct}%)
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="text-[17px] font-semibold tracking-tight text-[var(--wt-text)]">
                      {path.title}
                    </h3>
                    <p className="text-[13px] leading-relaxed text-[var(--wt-muted)]">
                      {path.subtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => nextId && onStartPathStep(path.id, nextId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {stats.completedCount === 0
                        ? 'Mulai Jalur'
                        : stats.completedCount >= stats.totalCount
                          ? 'Baca Ulang'
                          : 'Lanjutkan'}
                    </button>
                    <button
                      type="button"
                      data-testid={`path-exam-btn-${path.id}`}
                      onClick={() => onStartExam('path', path.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Award className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                      Ujian Sertifikat
                    </button>
                  </div>
                </div>

                {/* Progress Strip */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                    <span>
                      Progres: <strong className="text-[var(--wt-text)]">{stats.completedCount}/{stats.totalCount}</strong> selesai ({stats.pct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : path.id)}
                      className="inline-flex items-center gap-1 font-medium text-[var(--wt-text)] hover:text-[var(--wt-blue)] transition-colors"
                    >
                      {isExpanded ? 'Tutup silabus' : 'Lihat silabus bertahap'}
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                    <div
                      className="wt-library-progress-bar h-full"
                      style={{
                        width: `${stats.completedCount === 0 ? 0 : Math.max(4, stats.pct)}%`,
                        backgroundColor: path.accentHex,
                      }}
                    />
                  </div>
                </div>

                {/* Ordered Step Syllabus */}
                {isExpanded && (
                  <div className="pt-2 border-t border-[var(--wt-border)] space-y-1">
                    <p className="text-[12px] text-[var(--wt-muted)] pb-2">
                      Capaian belajar: {path.outcome}
                    </p>
                    <ol className="divide-y divide-[var(--wt-border)]">
                      {path.theoryIds.map((tid, idx) => {
                        const theory = getLoadedTheoryById(tid);
                        if (!theory) {
                          return (
                            <li key={tid} className="flex items-center gap-3 py-2.5 px-2.5 text-[12px] text-[var(--wt-muted)]">
                              <span className="font-mono text-[11.5px] tabular-nums w-6 shrink-0">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span>Memuat materi {tid}…</span>
                            </li>
                          );
                        }
                        const done = masteredSet.has(tid);
                        const isNext = tid === stats.nextTheoryId;
                        const isBookmarked = bookmarkedSet?.has(tid) ?? false;
                        return (
                          <li key={tid} className="flex items-center gap-1.5 py-1">
                            <button
                              type="button"
                              onClick={() => onStartPathStep(path.id, tid)}
                              className="flex-1 min-w-0 text-left py-1.5 px-2.5 -ml-2.5 rounded-lg hover:bg-[var(--wt-elevated)]/60 hover:translate-x-1 transition-all duration-200 flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="font-mono text-[11.5px] text-[var(--wt-muted)] tabular-nums w-6 shrink-0">
                                  {String(idx + 1).padStart(2, '0')}.
                                </span>
                                <div className="min-w-0">
                                  <div className="text-[13px] font-medium text-[var(--wt-text)] truncate">
                                    {theory.title}
                                  </div>
                                  <div className="text-[11.5px] text-[var(--wt-muted)] truncate">
                                    {theory.domainLabel} · {theory.author} ({theory.year})
                                  </div>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1.5 text-[11.5px] shrink-0 whitespace-nowrap">
                                {done ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                      Selesai
                                    </span>
                                  </>
                                ) : isNext ? (
                                  <>
                                    <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                                    <span className="text-[var(--wt-blue)] font-medium">
                                      Lanjutkan
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[var(--wt-muted)]">Buka</span>
                                )}
                              </span>
                            </button>
                            {onToggleBookmark && (
                              <button
                                type="button"
                                data-testid={`path-bookmark-${tid}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleBookmark(tid, theory.title);
                                }}
                                aria-label={
                                  isBookmarked
                                    ? `Hapus ${theory.title} dari favorit`
                                    : `Simpan ${theory.title} ke favorit`
                                }
                                title={isBookmarked ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                                className={`p-1.5 rounded-lg border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wt-blue)] ${
                                  isBookmarked
                                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                                    : 'border-transparent text-[var(--wt-muted)] hover:border-[var(--wt-border)] hover:bg-[var(--wt-elevated)] hover:text-[var(--wt-text)]'
                                }`}
                              >
                                <Bookmark
                                  className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-amber-500' : ''}`}
                                />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Earned Certificates Archive */}
      {certificates.length > 0 && (
        <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--wt-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[14px] font-semibold text-[var(--wt-text)]">
              <Award className="w-4 h-4 text-[var(--wt-blue)]" />
              <span>Sertifikat Progres Anda</span>
            </div>
            <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              {certificates.length} sertifikat
            </span>
          </div>
          <div className="divide-y divide-[var(--wt-border)]">
            {certificates.slice(0, 10).map((cert) => (
              <div
                key={cert.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[13.5px] font-semibold text-[var(--wt-text)] truncate">
                    {cert.scopeTitle}
                  </div>
                  <div className="text-[12px] text-[var(--wt-muted)] tabular-nums">
                    {cert.learnerName} · Skor {cert.scorePct}% ({cert.correctCount}/{cert.totalQuestions}) ·{' '}
                    {new Date(cert.issuedAtIso).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    · <span className="font-mono">{cert.certificateCode}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void exportTheoryCertificatePdf(cert)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh PDF
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
