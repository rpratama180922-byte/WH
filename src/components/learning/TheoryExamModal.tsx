import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {
  EXAM_PASS_THRESHOLD_PCT,
  buildTheoryExamQuestionsAsync,
  generateCertificateCode,
  getScopeTitle,
  scoreTheoryExam,
  type TheoryCertificateRecord,
  type TheoryCertificateScope,
  type TheoryExamQuestion,
} from '../../lib/theoryLearningPaths.ts';
import { exportTheoryCertificatePdf } from '../../lib/theoryCertificatePdf.ts';

export interface TheoryExamModalProps {
  open: boolean;
  scopeType: TheoryCertificateScope;
  scopeId: string;
  defaultLearnerName?: string;
  onClose: () => void;
  onCertificateEarned: (cert: TheoryCertificateRecord) => void;
}

type ExamPhase = 'intro' | 'active' | 'result';

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TheoryExamModal({
  open,
  scopeType,
  scopeId,
  defaultLearnerName = '',
  onClose,
  onCertificateEarned,
}: TheoryExamModalProps) {
  const [phase, setPhase] = useState<ExamPhase>('intro');
  const [questionCount, setQuestionCount] = useState<5 | 8 | 10>(8);
  const [learnerName, setLearnerName] = useState(defaultLearnerName);
  const [questions, setQuestions] = useState<TheoryExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [earnedCert, setEarnedCert] = useState<TheoryCertificateRecord | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);

  const scopeTitle = useMemo(() => getScopeTitle(scopeType, scopeId), [scopeType, scopeId]);

  useEffect(() => {
    if (open) {
      setPhase('intro');
      setQuestions([]);
      setAnswers({});
      setCurrentIdx(0);
      setEarnedCert(null);
      if (defaultLearnerName && !learnerName) {
        setLearnerName(defaultLearnerName);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, scopeType, scopeId]);

  useEffect(() => {
    if (!open || phase !== 'active' || remainingSec <= 0) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, phase, remainingSec]);

  const finishExam = (qs: TheoryExamQuestion[], ans: Record<number, number>) => {
    const scored = scoreTheoryExam(qs, ans);
    if (scored.passed) {
      const now = Date.now();
      const cert: TheoryCertificateRecord = {
        id: `cert-${scopeType}-${scopeId.replace(/[^a-zA-Z0-9_-]/g, '')}-${now}`,
        scopeType,
        scopeId,
        scopeTitle,
        learnerName: learnerName.trim() || 'Pembelajar WealthRio',
        scorePct: scored.scorePct,
        correctCount: scored.correctCount,
        totalQuestions: scored.totalQuestions,
        certificateCode: generateCertificateCode(scopeId, now),
        issuedAtIso: new Date(now).toISOString(),
      };
      setEarnedCert(cert);
      onCertificateEarned(cert);
    } else {
      setEarnedCert(null);
    }
    setPhase('result');
  };

  useEffect(() => {
    if (open && phase === 'active' && remainingSec === 0 && questions.length > 0) {
      finishExam(questions, answers);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSec, phase, open]);

  if (!open) return null;

  const handleStart = async () => {
    setIsPreparing(true);
    setPrepError(null);
    try {
      const qs = await buildTheoryExamQuestionsAsync({
        scopeType,
        scopeId,
        count: questionCount,
        seed: Date.now(),
      });
      if (qs.length === 0) {
        setPrepError('Soal untuk cakupan ini belum tersedia. Silakan coba lagi.');
        return;
      }
      setQuestions(qs);
      setAnswers({});
      setCurrentIdx(0);
      setEarnedCert(null);
      setRemainingSec(qs.length * 60);
      setPhase('active');
    } catch {
      setPrepError('Gagal memuat bank soal. Periksa koneksi lalu coba lagi.');
    } finally {
      setIsPreparing(false);
    }
  };

  const handleDownloadCert = async () => {
    if (!earnedCert) return;
    setIsExporting(true);
    try {
      await exportTheoryCertificatePdf({
        ...earnedCert,
        learnerName: learnerName.trim() || earnedCert.learnerName,
      });
    } catch (err) {
      console.error('Failed to export certificate PDF:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const activeQuestion = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const resultSummary = scoreTheoryExam(questions, answers);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      data-testid="theory-exam-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Ujian progres: ${scopeTitle}`}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--wt-border)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--wt-blue)]">
              Ujian Progres &amp; Sertifikat
            </div>
            <h2 className="text-[16px] font-semibold text-[var(--wt-text)] truncate">
              {scopeTitle}
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {phase === 'active' && (
              <span className="inline-flex items-center gap-1.5 text-[12px] font-mono tabular-nums text-[var(--wt-muted)]">
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(remainingSec)}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela ujian"
              className="p-1.5 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {phase === 'intro' && (
            <div className="space-y-5">
              <p className="text-[13.5px] leading-relaxed text-[var(--wt-muted)]">
                Jawab rangkaian soal konseptual dari bacaan terkait. Raih skor minimal{' '}
                <strong className="text-[var(--wt-text)]">{EXAM_PASS_THRESHOLD_PCT}%</strong> untuk
                mendapatkan sertifikat progres belajar berformat PDF.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="exam-learner-name"
                    className="block text-[12px] font-medium text-[var(--wt-text)]"
                  >
                    Nama di sertifikat
                  </label>
                  <input
                    id="exam-learner-name"
                    type="text"
                    value={learnerName}
                    onChange={(e) => setLearnerName(e.target.value)}
                    placeholder="Contoh: Rio Pratama"
                    maxLength={80}
                    className="w-full h-9 px-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[13px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[var(--wt-text)]">
                    Jumlah soal
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] w-full">
                    {([5, 8, 10] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuestionCount(n)}
                        className={`flex-1 py-1.5 rounded-md text-[12px] font-medium tabular-nums transition-colors ${
                          questionCount === n
                            ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                            : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                        }`}
                      >
                        {n} soal
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--wt-border)] flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--wt-muted)] tabular-nums">
                <span>Durasi: {questionCount} menit</span>
                <span aria-hidden="true">·</span>
                <span>Batas lulus: {EXAM_PASS_THRESHOLD_PCT}%</span>
                <span aria-hidden="true">·</span>
                <span>Format: Pilihan ganda</span>
              </div>
              {prepError && (
                <p className="text-[12px] text-rose-600 dark:text-rose-400" role="alert">
                  {prepError}
                </p>
              )}
            </div>
          )}

          {phase === 'active' && activeQuestion && (
            <div className="space-y-5">
              {/* Question progress bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[12px] text-[var(--wt-muted)] tabular-nums">
                  <span>
                    Soal <strong className="text-[var(--wt-text)]">{currentIdx + 1}</strong> dari{' '}
                    {questions.length}
                  </span>
                  <span>{answeredCount} terjawab</span>
                </div>
                <div className="flex items-center gap-1">
                  {questions.map((_, i) => {
                    const isCurrent = i === currentIdx;
                    const isAnswered = answers[i] !== undefined;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCurrentIdx(i)}
                        aria-label={`Ke soal ${i + 1}`}
                        className={`h-1.5 flex-1 rounded-full transition-colors ${
                          isCurrent
                            ? 'bg-[var(--wt-blue-fill)]'
                            : isAnswered
                              ? 'bg-[var(--wt-blue)]/60'
                              : 'bg-[var(--wt-elevated)]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                  {activeQuestion.theoryCode} · {activeQuestion.theoryTitle}
                </div>
                <p className="text-[15.5px] font-medium leading-snug text-[var(--wt-text)]">
                  {activeQuestion.question}
                </p>
              </div>

              <div className="space-y-2">
                {activeQuestion.options.map((opt, optIdx) => {
                  const selected = answers[currentIdx] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      data-testid={`exam-option-${optIdx}`}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentIdx]: optIdx }))
                      }
                      className={`w-full text-left px-4 py-3 rounded-lg border text-[13px] transition-colors ${
                        selected
                          ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10 text-[var(--wt-text)] font-medium'
                          : 'border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/60'
                      }`}
                    >
                      <span className="font-semibold mr-2 tabular-nums">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {phase === 'result' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3">
                  {resultSummary.passed ? (
                    <Award className="w-7 h-7 text-[var(--wt-blue)] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-7 h-7 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <div className="text-[16px] font-semibold text-[var(--wt-text)]">
                      {resultSummary.passed
                        ? 'Selamat, Anda lulus ujian progres'
                        : 'Belum mencapai batas lulus'}
                    </div>
                    <p className="text-[12.5px] text-[var(--wt-muted)] tabular-nums">
                      Skor akhir {resultSummary.scorePct}% ({resultSummary.correctCount} benar dari{' '}
                      {resultSummary.totalQuestions} soal) · Batas lulus {EXAM_PASS_THRESHOLD_PCT}%
                    </p>
                    {earnedCert && (
                      <p className="text-[11.5px] text-[var(--wt-muted)] font-mono tabular-nums">
                        Kode sertifikat: {earnedCert.certificateCode}
                      </p>
                    )}
                  </div>
                </div>

                {earnedCert && (
                  <button
                    type="button"
                    data-testid="exam-download-cert-btn"
                    onClick={handleDownloadCert}
                    disabled={isExporting}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12.5px] font-medium hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    {isExporting ? 'Membuat PDF...' : 'Unduh Sertifikat PDF'}
                  </button>
                )}
              </div>

              {resultSummary.passed && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="exam-cert-name-edit"
                    className="block text-[11.5px] font-medium text-[var(--wt-muted)]"
                  >
                    Sesuaikan nama pada sertifikat sebelum mengunduh
                  </label>
                  <input
                    id="exam-cert-name-edit"
                    type="text"
                    value={learnerName}
                    onChange={(e) => setLearnerName(e.target.value)}
                    placeholder="Pembelajar WealthRio"
                    maxLength={80}
                    className="w-full max-w-sm h-9 px-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12.5px] text-[var(--wt-text)]"
                  />
                </div>
              )}

              {/* Answer Review */}
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-semibold text-[var(--wt-text)]">
                  Pembahasan Jawaban
                </h3>
                <div className="divide-y divide-[var(--wt-border)] border-t border-[var(--wt-border)]">
                  {questions.map((q, idx) => {
                    const userChoice = answers[idx];
                    const isCorrect = userChoice === q.answerIndex;
                    return (
                      <div key={idx} className="py-3 space-y-1 text-[12.5px]">
                        <div className="flex items-start gap-2">
                          {isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 text-rose-500 mt-0.5 shrink-0" />
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-medium text-[var(--wt-text)]">
                              {idx + 1}. {q.question}
                            </div>
                            <div className="text-[12px] text-[var(--wt-muted)]">
                              Jawaban benar:{' '}
                              <strong className="text-[var(--wt-text)]">
                                {String.fromCharCode(65 + q.answerIndex)}. {q.options[q.answerIndex]}
                              </strong>
                            </div>
                            <div className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                              {q.explanation}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--wt-border)] flex items-center justify-between gap-2 bg-[var(--wt-elevated)]/20">
          {phase === 'intro' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
              >
                Batal
              </button>
              <button
                type="button"
                data-testid="exam-start-btn"
                disabled={isPreparing}
                onClick={() => void handleStart()}
                className="px-4 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
              >
                {isPreparing ? 'Menyiapkan Soal…' : 'Mulai Ujian'}
              </button>
            </>
          )}

          {phase === 'active' && (
            <>
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>
              <div className="flex items-center gap-2">
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95"
                  >
                    Berikutnya
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="exam-submit-btn"
                    onClick={() => finishExam(questions, answers)}
                    className="px-4 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95"
                  >
                    Kumpulkan Jawaban ({answeredCount}/{questions.length})
                  </button>
                )}
              </div>
            </>
          )}

          {phase === 'result' && (
            <>
              <button
                type="button"
                disabled={isPreparing}
                onClick={() => void handleStart()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isPreparing ? 'Menyiapkan…' : 'Ulangi Ujian'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95"
              >
                Selesai
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
