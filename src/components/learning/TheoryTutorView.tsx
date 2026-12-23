import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Building2,
  Cloud,
  HardDrive,
  MessageSquarePlus,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { InvestmentTheory } from '../../lib/investmentTheoriesTypes.ts';
import { extractIdxTickerFromTheory } from '../../lib/theoryPracticeAndCases.ts';
import {
  removeTutorThread,
  sanitizeTutorId,
  upsertTutorThread,
  type TheoryTutorMessage,
  type TheoryTutorThread,
} from '../../lib/theoryTutorStore.ts';

export type TutorFocusMode = 'deep_dive' | 'idx_case' | 'compare' | 'risk_stress';

export interface VerifiedBeiStockSnapshot {
  latestMarketDate: string | null;
  symbol: string;
  name: string;
  sector: string;
  board?: string | null;
  isSyariah?: boolean;
  price: {
    closeIDR: number;
    change1DPct: number;
    marketCapIDR: number | null;
  };
  fundamentals: {
    fiscalYear: number | null;
    per: number | null;
    pbv: number | null;
    evEbitda: number | null;
    roePct: number | null;
    der: number | null;
    dividendYieldPct: number | null;
    netMarginPct: number | null;
    eps: number | null;
    bvps: number | null;
  } | null;
}

interface StockOptionItem {
  symbol: string;
  name: string;
  sector: string;
  board: string;
  isSyariah: boolean;
}

export interface TheoryTutorViewProps {
  activeTheory: InvestmentTheory;
  availableTheories: InvestmentTheory[];
  initialSymbol?: string | null;
  threads: TheoryTutorThread[];
  cloudSyncEnabled: boolean;
  onSelectTheory: (theoryId: string) => void;
  onOpenTheoryInReader: (theoryId: string) => void;
  onThreadsChange: (nextThreads: TheoryTutorThread[]) => void;
  onPersistCloudThread?: (thread: TheoryTutorThread) => void;
  onDeleteCloudThread?: (threadId: string) => void;
}

const QUICK_FEATURED_SYMBOLS = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ADRO', 'ICBP', 'UNTR'];

const FOCUS_MODES: Array<{ id: TutorFocusMode; label: string }> = [
  { id: 'deep_dive', label: 'Intuisi Rumus' },
  { id: 'idx_case', label: 'Bedah Emiten BEI' },
  { id: 'compare', label: 'Bandingkan Teori' },
  { id: 'risk_stress', label: 'Uji Asumsi & Risiko' },
];

function formatIdrPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatMarketCapTrillion(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  const t = val / 1_000_000_000_000;
  return `Rp${t.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} T`;
}

function formatRatio(val: number | null | undefined, suffix = 'x'): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return `${val.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${suffix}`;
}

function renderInlineFormatted(
  text: string,
  onOpenTheoryInReader: (theoryId: string) => void
): React.ReactNode[] {
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[?(theory-\d{4})\]?)/gi;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }
    const token = match[0];
    if (match[2]) {
      const theoryId = match[2].toLowerCase();
      nodes.push(
        <button
          key={`cit-${keyIdx++}`}
          type="button"
          onClick={() => onOpenTheoryInReader(theoryId)}
          className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 rounded border border-[var(--wt-blue)]/35 bg-[var(--wt-blue)]/8 text-[11.5px] font-mono font-medium text-[var(--wt-blue)] hover:underline"
        >
          <BookOpen className="w-3 h-3 shrink-0" />
          <span>{theoryId}</span>
        </button>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`b-${keyIdx++}`} className="font-semibold text-[var(--wt-text)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1 py-0.5 rounded bg-[var(--wt-elevated)] font-mono text-[12px] text-[var(--wt-text)]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }
  return nodes;
}

function renderTutorMarkdown(
  content: string,
  onOpenTheoryInReader: (theoryId: string) => void
) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keySeed: number) => {
    if (listItems.length === 0) return;
    elements.push(
      <ul key={`ul-${keySeed}`} className="space-y-1.5 pl-4 list-disc text-[13px] leading-relaxed text-[var(--wt-text)]">
        {listItems.map((item, idx) => (
          <li key={idx}>{renderInlineFormatted(item, onOpenTheoryInReader)}</li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith('### ') || line.startsWith('## ')) {
      flushList(idx);
      const headingText = line.replace(/^#{2,3}\s+/, '');
      elements.push(
        <h5
          key={`h-${idx}`}
          className="text-[13px] font-semibold text-[var(--wt-blue)] pt-2 first:pt-0"
        >
          {headingText}
        </h5>
      );
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, '').trim());
      return;
    }
    flushList(idx);
    elements.push(
      <p key={`p-${idx}`} className="text-[13px] leading-relaxed text-[var(--wt-text)]">
        {renderInlineFormatted(line, onOpenTheoryInReader)}
      </p>
    );
  });

  flushList(lines.length + 1);
  return elements;
}

export function TheoryTutorView({
  activeTheory,
  availableTheories,
  initialSymbol = null,
  threads,
  cloudSyncEnabled,
  onSelectTheory,
  onOpenTheoryInReader,
  onThreadsChange,
  onPersistCloudThread,
  onDeleteCloudThread,
}: TheoryTutorViewProps) {
  const [selectedSymbol, setSelectedSymbol] = useState<string>(() => {
    const candidate = (initialSymbol ?? extractIdxTickerFromTheory(activeTheory) ?? 'BBCA').trim().toUpperCase();
    return candidate || 'BBCA';
  });
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [draftMessages, setDraftMessages] = useState<TheoryTutorMessage[]>([]);
  const [focusMode, setFocusMode] = useState<TutorFocusMode>('deep_dive');
  const [questionInput, setQuestionInput] = useState('');

  // Theory quick picker
  const [theoryPickerQuery, setTheoryPickerQuery] = useState('');
  const [showTheoryPicker, setShowTheoryPicker] = useState(false);

  // Stock search & verified snapshot
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [stockOptions, setStockOptions] = useState<StockOptionItem[]>([]);
  const [showStockDropdown, setShowStockDropdown] = useState(false);
  const [snapshot, setSnapshot] = useState<VerifiedBeiStockSnapshot | null>(null);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  // Streaming state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [activeModelLabel, setActiveModelLabel] = useState<string>('gemini-4-hydrogen');

  const abortRef = useRef<AbortController | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo(
    () => (activeThreadId ? threads.find((t) => t.id === activeThreadId) ?? null : null),
    [activeThreadId, threads]
  );

  const visibleMessages = activeThread ? activeThread.messages : draftMessages;

  // Keep symbol in sync when initialSymbol explicitly changes from Reading Room
  useEffect(() => {
    if (initialSymbol && initialSymbol.trim()) {
      setSelectedSymbol(initialSymbol.trim().toUpperCase());
    }
  }, [initialSymbol]);

  // Abort open SSE stream on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // Scroll transcript bottom during streaming
  useEffect(() => {
    if (isStreaming) {
      transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [visibleMessages, isStreaming]);

  // Fetch matching BEI stocks for picker
  useEffect(() => {
    if (!showStockDropdown) return;
    let active = true;
    const timer = window.setTimeout(() => {
      fetch(`/api/ai/theory-tutor/stocks?q=${encodeURIComponent(stockSearchQuery.trim())}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Gagal memuat emiten'))))
        .then((data: { stocks?: StockOptionItem[] }) => {
          if (active && Array.isArray(data.stocks)) {
            setStockOptions(data.stocks);
          }
        })
        .catch(() => {
          if (active) setStockOptions([]);
        });
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [stockSearchQuery, showStockDropdown]);

  // Fetch verified BEI fundamental snapshot whenever selectedSymbol changes
  useEffect(() => {
    if (!selectedSymbol) {
      setSnapshot(null);
      setSnapshotError(null);
      return;
    }
    let active = true;
    setSnapshotLoading(true);
    setSnapshotError(null);

    fetch(`/api/ai/theory-tutor/stock-context?symbol=${encodeURIComponent(selectedSymbol)}`)
      .then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          snapshot?: VerifiedBeiStockSnapshot;
          message?: string;
        };
        if (!res.ok || !body.ok || !body.snapshot) {
          throw new Error(body.message || `Data ${selectedSymbol} tidak tersedia.`);
        }
        return body.snapshot;
      })
      .then((snap) => {
        if (active) {
          setSnapshot(snap);
          setSnapshotLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setSnapshot(null);
          setSnapshotError(err instanceof Error ? err.message : 'Gagal memuat snapshot emiten BEI.');
          setSnapshotLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedSymbol]);

  const matchedTheories = useMemo(() => {
    const q = theoryPickerQuery.trim().toLowerCase();
    if (!q) return availableTheories.slice(0, 12);
    return availableTheories
      .filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          t.domainLabel.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [availableTheories, theoryPickerQuery]);

  const startNewThread = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamError(null);
    setLastFailedQuestion(null);
    setActiveThreadId(null);
    setDraftMessages([]);
  }, []);

  const handleSelectThread = (thread: TheoryTutorThread) => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setStreamError(null);
    setLastFailedQuestion(null);
    setActiveThreadId(thread.id);
    setDraftMessages([]);
    onSelectTheory(thread.theoryId);
    setSelectedSymbol(thread.symbol || '');
  };

  const handleDeleteThread = (threadId: string) => {
    const next = removeTutorThread(threads, threadId);
    onThreadsChange(next);
    onDeleteCloudThread?.(threadId);
    if (activeThreadId === threadId) {
      setActiveThreadId(null);
      setDraftMessages([]);
    }
  };

  const sendQuestion = async (rawText: string) => {
    const question = rawText.trim();
    if (question.length < 3 || isStreaming) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStreamError(null);
    setLastFailedQuestion(null);
    setQuestionInput('');
    setIsStreaming(true);

    const priorMessages = activeThread ? activeThread.messages : draftMessages;
    const threadId = activeThread?.id ?? sanitizeTutorId(`tutor-${activeTheory.id}-${Date.now()}`);
    const nowIso = new Date().toISOString();

    const userMsg: TheoryTutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      createdAtIso: nowIso,
    };
    const assistantMsgId = `a-${Date.now() + 1}`;
    const assistantPlaceholder: TheoryTutorMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAtIso: nowIso,
      model: activeModelLabel,
    };

    const nextMessagesWithPlaceholder = [...priorMessages, userMsg, assistantPlaceholder];
    const threadTitle =
      activeThread?.title ||
      `${activeTheory.code}${selectedSymbol ? ` · ${selectedSymbol}` : ''} — ${question.slice(0, 48)}`;

    let workingThread: TheoryTutorThread = {
      id: threadId,
      theoryId: activeTheory.id,
      theoryCode: activeTheory.code,
      theoryTitle: activeTheory.title,
      symbol: selectedSymbol,
      title: threadTitle,
      messages: nextMessagesWithPlaceholder,
      updatedAtIso: nowIso,
    };

    setActiveThreadId(threadId);
    setDraftMessages([]);
    let latestThreads = upsertTutorThread(threads, workingThread);
    onThreadsChange(latestThreads);

    let streamedText = '';
    let resolvedModel = activeModelLabel;

    try {
      const res = await fetch('/api/ai/theory-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          theory: {
            id: activeTheory.id,
            code: activeTheory.code,
            title: activeTheory.title,
            englishTitle: activeTheory.englishTitle,
            domainLabel: activeTheory.domainLabel,
            subtopic: activeTheory.subtopic,
            difficulty: activeTheory.difficulty,
            author: activeTheory.author,
            year: activeTheory.year,
            formula: activeTheory.formula,
            summary: activeTheory.summary,
            intuition: activeTheory.intuition,
            idxExample: activeTheory.idxExample,
            assumptions: activeTheory.assumptions,
            limitations: activeTheory.limitations,
          },
          symbol: selectedSymbol || undefined,
          question,
          focusMode,
          history: priorMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('text/event-stream')) {
        const errPayload = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errPayload.message || `Gagal menghubungi Tutor AI (HTTP ${res.status}).`);
      }

      if (!res.body) {
        throw new Error('Aliran respons server tidak tersedia.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      const applyAssistantText = (text: string, modelName?: string) => {
        const updatedMsgs = workingThread.messages.map((m) =>
          m.id === assistantMsgId
            ? { ...m, content: text, model: modelName || m.model }
            : m
        );
        workingThread = {
          ...workingThread,
          messages: updatedMsgs,
          updatedAtIso: new Date().toISOString(),
        };
        latestThreads = upsertTutorThread(latestThreads, workingThread);
        onThreadsChange(latestThreads);
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundaryIdx = buffer.indexOf('\n\n');
        while (boundaryIdx !== -1) {
          const rawBlock = buffer.slice(0, boundaryIdx);
          buffer = buffer.slice(boundaryIdx + 2);

          let eventName = 'message';
          const dataLines: string[] = [];
          for (const line of rawBlock.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (dataLines.length > 0) {
            const payloadStr = dataLines.join('\n');
            const parsed = JSON.parse(payloadStr) as Record<string, unknown>;
            if (eventName === 'meta') {
              if (typeof parsed.model === 'string' && parsed.model) {
                resolvedModel = parsed.model;
                setActiveModelLabel(parsed.model);
              }
              if (parsed.stockSnapshot && typeof parsed.stockSnapshot === 'object') {
                setSnapshot(parsed.stockSnapshot as VerifiedBeiStockSnapshot);
              }
            } else if (eventName === 'delta') {
              const chunk = typeof parsed.text === 'string' ? parsed.text : '';
              if (chunk) {
                streamedText += chunk;
                applyAssistantText(streamedText, resolvedModel);
              }
            } else if (eventName === 'done') {
              if (typeof parsed.model === 'string' && parsed.model) {
                resolvedModel = parsed.model;
                setActiveModelLabel(parsed.model);
              }
              applyAssistantText(
                streamedText || 'Tutor AI selesai memproses pertanyaan Anda.',
                resolvedModel
              );
            } else if (eventName === 'error') {
              throw new Error(
                typeof parsed.message === 'string'
                  ? parsed.message
                  : 'Terjadi gangguan saat mengalirkan analisis AI.'
              );
            }
          }
          boundaryIdx = buffer.indexOf('\n\n');
        }
      }

      if (streamedText.trim().length > 0) {
        onPersistCloudThread?.(workingThread);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        // User stopped stream manually; keep partial text if non-empty
        if (!streamedText.trim()) {
          const cleanedMsgs = workingThread.messages.filter((m) => m.id !== assistantMsgId);
          workingThread = { ...workingThread, messages: cleanedMsgs };
          onThreadsChange(upsertTutorThread(latestThreads, workingThread));
        }
      } else {
        const message =
          err instanceof Error ? err.message : 'Gagal terhubung ke layanan Tutor AI.';
        setStreamError(message);
        setLastFailedQuestion(question);
        // Remove empty assistant placeholder on error
        if (!streamedText.trim()) {
          const cleanedMsgs = workingThread.messages.filter(
            (m) => m.id !== assistantMsgId && m.id !== userMsg.id
          );
          if (cleanedMsgs.length === 0) {
            onThreadsChange(removeTutorThread(latestThreads, workingThread.id));
            setActiveThreadId(null);
          } else {
            onThreadsChange(
              upsertTutorThread(latestThreads, { ...workingThread, messages: cleanedMsgs })
            );
          }
        }
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const quickPrompts = [
    {
      label: 'Intuisi & Variabel Rumus',
      mode: 'deep_dive' as const,
      prompt: `Jelaskan intuisi ekonomi di balik "${activeTheory.title}" (${activeTheory.code}), arti tiap variabel pada rumusnya, dan contoh hitungan angka sederhana dalam Rupiah.`,
    },
    {
      label: selectedSymbol
        ? `Bedah ${selectedSymbol} dengan Teori Ini`
        : 'Penerapan di Emiten BEI',
      mode: 'idx_case' as const,
      prompt: selectedSymbol
        ? `Terapkan teori "${activeTheory.title}" langsung pada data terbaru ${selectedSymbol} di snapshot. Apakah metrik valuasi dan fundamentalnya mendukung atau justru memberi sinyal kehati-hatian?`
        : `Bagaimana cara menerapkan teori "${activeTheory.title}" secara praktis untuk menyaring saham di Bursa Efek Indonesia?`,
    },
    {
      label: 'Jebakan & Kegagalan Asumsi',
      mode: 'risk_stress' as const,
      prompt: `Dalam kondisi apa asumsi "${activeTheory.title}" paling sering gagal atau menjebak investor ritel di IHSG (misal saat BI-Rate naik, likuiditas menipis, atau puncak siklus)?`,
    },
    {
      label: 'Bandingkan Pendekatan Lain',
      mode: 'compare' as const,
      prompt: `Bandingkan kekuatan dan kelemahan "${activeTheory.title}" dengan metode analisis alternatif yang lazim dipakai analis pasar modal Indonesia.`,
    },
  ];

  return (
    <section
      className="space-y-4"
      data-testid="theory-tutor-view"
      aria-label="Tutor AI bedah teori dan emiten BEI"
    >
      {/* Top Header Strip */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
            <h2 className="text-[16px] font-semibold text-[var(--wt-text)]">
              Tutor AI Bedah Teori &amp; Emiten BEI
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
            Diskusikan rumus investasi secara interaktif dengan asisten Gemini yang membaca langsung cuplikan harga, rasio keuangan, dan dividen emiten BEI terverifikasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11.5px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 text-[var(--wt-text)]">
            {cloudSyncEnabled ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Lokal + Sinkron Cloud</span>
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
                <span>Tersimpan Lokal</span>
              </>
            )}
          </span>
          <button
            type="button"
            data-testid="tutor-new-thread-btn"
            onClick={startNewThread}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
            <span>Sesi Baru</span>
          </button>
        </div>
      </div>

      {/* Two-Zone Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (5 cols): Theory Context, IDX Stock Grounding, History */}
        <aside className="lg:col-span-5 space-y-4">
          {/* 1. Active Theory Selector */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold text-[var(--wt-muted)]">
                Teori Aktif yang Dibedah
              </span>
              <button
                type="button"
                onClick={() => setShowTheoryPicker((v) => !v)}
                className="text-[11.5px] font-semibold text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
              >
                {showTheoryPicker ? 'Tutup Pemilih' : 'Ganti Teori'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-mono text-[var(--wt-blue)] tabular-nums">
                #{String(activeTheory.index).padStart(4, '0')} · {activeTheory.code} · {activeTheory.domainLabel}
              </div>
              <div className="text-[14.5px] font-semibold text-[var(--wt-text)] leading-snug">
                {activeTheory.title}
              </div>
              <div className="text-[11.5px] font-mono text-[var(--wt-muted)] bg-[var(--wt-bg)]/60 border border-[var(--wt-border)] rounded-md px-2.5 py-1.5 overflow-x-auto">
                {activeTheory.formula}
              </div>
            </div>

            {showTheoryPicker && (
              <div className="space-y-2 pt-2 border-t border-[var(--wt-border)]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={theoryPickerQuery}
                    onChange={(e) => setTheoryPickerQuery(e.target.value)}
                    placeholder="Cari kode atau judul teori..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {matchedTheories.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onSelectTheory(t.id);
                        setShowTheoryPicker(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-[11.5px] transition-colors ${
                        t.id === activeTheory.id
                          ? 'bg-[var(--wt-blue)]/10 text-[var(--wt-blue)] font-semibold'
                          : 'hover:bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                      }`}
                    >
                      <span className="font-mono text-[10.5px] mr-1.5">{t.code}</span>
                      <span>{t.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenTheoryInReader(activeTheory.id)}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Buka Materi Lengkap di Ruang Baca →</span>
            </button>
          </div>

          {/* 2. Grounded BEI Emiten Picker & Snapshot */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                <Building2 className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                <span>Konteks Emiten BEI Terverifikasi</span>
              </div>
              {selectedSymbol && (
                <button
                  type="button"
                  onClick={() => setSelectedSymbol('')}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
                >
                  <X className="w-3 h-3" />
                  Lepas Emiten
                </button>
              )}
            </div>

            {/* Quick Ticker Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_FEATURED_SYMBOLS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  data-testid={`tutor-symbol-${sym}`}
                  onClick={() => {
                    setSelectedSymbol(sym);
                    setShowStockDropdown(false);
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-mono font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedSymbol === sym
                      ? 'bg-[var(--wt-blue-fill)] text-white'
                      : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                  }`}
                >
                  {sym}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowStockDropdown((v) => !v)}
                className="px-2 py-1 rounded-md text-[11px] border border-[var(--wt-border)] text-[var(--wt-blue)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                {showStockDropdown ? 'Tutup Cari' : 'Cari Emiten Lain'}
              </button>
            </div>

            {showStockDropdown && (
              <div className="space-y-2 pt-2 border-t border-[var(--wt-border)]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--wt-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={stockSearchQuery}
                    onChange={(e) => setStockSearchQuery(e.target.value)}
                    placeholder="Ketik kode atau nama emiten (mis. PTBA, AMRT)..."
                    className="w-full h-8 pl-8 pr-2.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[12px] text-[var(--wt-text)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {stockOptions.map((st) => (
                    <button
                      key={st.symbol}
                      type="button"
                      onClick={() => {
                        setSelectedSymbol(st.symbol);
                        setShowStockDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md text-[11.5px] hover:bg-[var(--wt-elevated)] flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-[var(--wt-text)]">
                        <strong className="font-mono mr-1.5">{st.symbol}</strong>
                        {st.name}
                      </span>
                      <span className="text-[10.5px] text-[var(--wt-muted)] shrink-0">
                        {st.sector}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Verified Fundamental Readout */}
            {!selectedSymbol ? (
              <p className="text-[12px] text-[var(--wt-muted)]">
                Pilih satu emiten BEI di atas agar Tutor AI membedah teori memakai data harga, PER, PBV, ROE, dan dividen aktualnya.
              </p>
            ) : snapshotLoading ? (
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 text-[12px] text-[var(--wt-muted)]">
                Memuat cuplikan fundamental {selectedSymbol} dari database BEI...
              </div>
            ) : snapshotError ? (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/8 p-3 text-[12px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{snapshotError}</span>
              </div>
            ) : snapshot ? (
              <div
                data-testid="tutor-stock-snapshot"
                className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-[var(--wt-text)] truncate">
                      {snapshot.symbol} · {snapshot.name}
                    </div>
                    <div className="text-[11px] text-[var(--wt-muted)]">
                      {snapshot.sector}
                      {snapshot.latestMarketDate ? ` · Data ${snapshot.latestMarketDate}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums font-mono">
                    <div className="text-[13px] font-semibold text-[var(--wt-text)]">
                      {formatIdrPrice(snapshot.price.closeIDR)}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        snapshot.price.change1DPct >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {snapshot.price.change1DPct >= 0 ? '+' : ''}
                      {snapshot.price.change1DPct.toFixed(2)}%
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--wt-border)]/70 text-[11px] tabular-nums">
                  <div>
                    <div className="text-[var(--wt-muted)]">PER / PBV</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)]">
                      {formatRatio(snapshot.fundamentals?.per)} / {formatRatio(snapshot.fundamentals?.pbv)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--wt-muted)]">ROE / DER</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)]">
                      {formatRatio(snapshot.fundamentals?.roePct, '%')} / {formatRatio(snapshot.fundamentals?.der)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--wt-muted)]">Div Yield / MCap</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)]">
                      {formatRatio(snapshot.fundamentals?.dividendYieldPct, '%')} · {formatMarketCapTrillion(snapshot.price.marketCapIDR)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    to={`/equity-research/valuation?symbol=${encodeURIComponent(snapshot.symbol)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
                  >
                    <span>Kalkulator DCF {snapshot.symbol}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                  <Link
                    to={`/equity-research/company/${encodeURIComponent(snapshot.symbol)}`}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] whitespace-nowrap"
                  >
                    <span>Riset Emiten {snapshot.symbol}</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ) : null}
          </div>

          {/* 3. Saved Sessions History */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--wt-text)]">Riwayat Diskusi</span>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {threads.length} sesi
              </span>
            </div>

            {threads.length === 0 ? (
              <p className="text-[12px] text-[var(--wt-muted)]">
                Belum ada riwayat sesi tersimpan. Kirim pertanyaan pertama Anda di panel kanan.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-1.5">
                {threads.map((th) => {
                  const isCurrent = th.id === activeThreadId;
                  return (
                    <div
                      key={th.id}
                      className={`rounded-lg border px-2.5 py-2 flex items-start justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'border-[var(--wt-blue)] bg-[var(--wt-blue)]/8'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/50 hover:bg-[var(--wt-elevated)]/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectThread(th)}
                        className="text-left min-w-0 flex-1 space-y-0.5"
                      >
                        <div className="text-[12px] font-medium text-[var(--wt-text)] truncate">
                          {th.title}
                        </div>
                        <div className="text-[10.5px] text-[var(--wt-muted)] font-mono tabular-nums">
                          {th.theoryCode}
                          {th.symbol ? ` · ${th.symbol}` : ''}
                          {' · '}
                          {th.messages.length} pesan
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus sesi ${th.title}`}
                        onClick={() => handleDeleteThread(th.id)}
                        className="p-1 rounded text-[var(--wt-muted)] hover:text-rose-600 dark:hover:text-rose-400 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT ZONE (7 cols): Live Streaming AI Tutor Canvas */}
        <div className="lg:col-span-7 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] flex flex-col min-h-[560px]">
          {/* Focus Mode Toolbar */}
          <div className="px-4 py-3 border-b border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 bg-[var(--wt-elevated)] p-1 rounded-lg">
              {FOCUS_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFocusMode(m.id)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    focusMode === m.id
                      ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {isStreaming && (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/40 bg-rose-500/10 text-[11.5px] font-medium text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Hentikan Aliran</span>
              </button>
            )}
          </div>

          {/* Quick Prompt Triggers */}
          <div className="px-4 py-2.5 border-b border-[var(--wt-border)] flex flex-wrap items-center gap-1.5 bg-[var(--wt-bg)]/35">
            {quickPrompts.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={isStreaming}
                data-testid={`tutor-quick-prompt-${qp.mode}`}
                onClick={() => {
                  setFocusMode(qp.mode);
                  void sendQuestion(qp.prompt);
                }}
                className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11.5px] font-medium text-[var(--wt-text)] hover:border-[var(--wt-blue)] hover:text-[var(--wt-blue)] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Messages Stream Area */}
          <div className="flex-1 p-4 sm:p-5 space-y-4 overflow-y-auto max-h-[540px]">
            {visibleMessages.length === 0 ? (
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-4 space-y-2.5">
                <div className="text-[13px] font-semibold text-[var(--wt-text)]">
                  Siap membedah {activeTheory.title}
                  {selectedSymbol ? ` pada emiten ${selectedSymbol}` : ''}
                </div>
                <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
                  {activeTheory.summary}
                </p>
                <p className="text-[12px] text-[var(--wt-muted)]">
                  Pilih salah satu pemicu cepat di atas atau ajukan pertanyaan spesifik Anda di bawah (misalnya uji kelayakan valuasi, sensitivitas terhadap BI-Rate, atau batas asumsi di BEI).
                </p>
              </div>
            ) : (
              visibleMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isCurrentlyStreamingMsg =
                  isStreaming &&
                  !isUser &&
                  msg.id === visibleMessages[visibleMessages.length - 1]?.id;

                return (
                  <div
                    key={msg.id}
                    className={`rounded-lg border p-3.5 space-y-2 ${
                      isUser
                        ? 'border-[var(--wt-blue)]/35 bg-[var(--wt-blue)]/8 ml-6'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/55 mr-2'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)]">
                      <span className="font-semibold text-[var(--wt-text)]">
                        {isUser ? 'Pertanyaan Anda' : 'Tutor Riset WealthRio'}
                      </span>
                      <span className="font-mono tabular-nums">
                        {isCurrentlyStreamingMsg
                          ? 'Mengalirkan analisis...'
                          : msg.model || activeModelLabel}
                      </span>
                    </div>

                    {isUser ? (
                      <p className="text-[13px] text-[var(--wt-text)] leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    ) : msg.content ? (
                      <div className="space-y-2">
                        {renderTutorMarkdown(msg.content, onOpenTheoryInReader)}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[var(--wt-muted)]">
                        Menyusun penjelasan teori dan mencocokkan data emiten BEI...
                      </p>
                    )}
                  </div>
                );
              })
            )}

            {streamError && (
              <div
                data-testid="tutor-stream-error"
                className="rounded-lg border border-rose-500/40 bg-rose-500/8 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-[12.5px] text-rose-700 dark:text-rose-300"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{streamError}</span>
                </div>
                {lastFailedQuestion && (
                  <button
                    type="button"
                    onClick={() => void sendQuestion(lastFailedQuestion)}
                    className="px-3 py-1 rounded-md border border-rose-500/40 bg-[var(--wt-surface)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
                  >
                    Coba Lagi
                  </button>
                )}
              </div>
            )}

            <div ref={transcriptEndRef} />
          </div>

          {/* Composer Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(questionInput);
            }}
            className="p-3.5 border-t border-[var(--wt-border)] flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5"
          >
            <textarea
              data-testid="tutor-question-input"
              rows={2}
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendQuestion(questionInput);
                }
              }}
              placeholder={
                selectedSymbol
                  ? `Tanya cara menerapkan ${activeTheory.code} pada ${selectedSymbol} atau emiten BEI lainnya...`
                  : `Tanya intuisi rumus, batasan asumsi, atau contoh BEI untuk ${activeTheory.code}...`
              }
              maxLength={1000}
              className="flex-1 px-3 py-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[13px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
            />
            <button
              type="submit"
              data-testid="tutor-send-btn"
              disabled={isStreaming || questionInput.trim().length < 3}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12.5px] font-medium hover:opacity-95 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>{isStreaming ? 'Mengalir...' : 'Kirim'}</span>
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
