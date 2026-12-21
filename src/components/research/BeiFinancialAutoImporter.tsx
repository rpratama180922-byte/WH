import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { fetchJson } from '../../lib/apiClient.ts';
import { formatCompactIDR } from '../../lib/finance.ts';
import {
  CANONICAL_BEI_LINES,
  type CanonicalStatementType,
  type FinancialCompletenessAudit,
  type NormalizedBeiPeriodBundle,
} from '../../lib/beiFinancialTaxonomy.ts';

interface IdxFilingItem {
  kodeEmiten: string;
  namaEmiten: string;
  reportYear: number;
  reportPeriod: string;
  fileModified: string;
  attachments: Array<{
    fileName: string;
    filePath: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
  }>;
}

interface DerivedRatioRow {
  fiscalYear: number;
  periodLabel: string;
  per: number | null;
  pbv: number | null;
  roePct: number | null;
  roaPct: number | null;
  roicPct: number | null;
  der: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  grossMarginPct: number | null;
  operatingMarginPct: number | null;
  netMarginPct: number | null;
  interestCoverage: number | null;
  netDebtToEbitda: number | null;
  cfoToNi: number | null;
  dso: number | null;
  dio: number | null;
  dpo: number | null;
  ccc: number | null;
  freeCashFlow: number | null;
}

interface AuditPayload {
  symbol: string;
  companyName: string;
  sectorName: string;
  isFinancialSector: boolean;
  periods: NormalizedBeiPeriodBundle[];
  audit: FinancialCompletenessAudit;
  derivedRatiosPreview: DerivedRatioRow[];
  idxFilings: IdxFilingItem[];
  idxFeedStatus: 'LIVE_OK' | 'BLOCKED_OR_UNAVAILABLE';
  idxFeedNote: string;
}

interface AutoImportPayload extends AuditPayload {
  ok: boolean;
  reportedCurrency: string;
  fxUsdIdrUsed: number;
  sourcesUsed: string[];
  citations: Array<{ title?: string; url: string }>;
  aiMessage?: string;
  committed: boolean;
  periodsUpdated: number;
  warnings: string[];
}

interface BatchImportResult {
  total: number;
  succeeded: number;
  failed: number;
  results: Array<{
    symbol: string;
    ok: boolean;
    periodsUpdated: number;
    completenessPct: number;
    sources: string[];
    error?: string;
  }>;
}

function sourceBadgeLabel(code: string): string {
  switch (code) {
    case 'IDX_OFFICIAL':
      return 'DATA BEI RESMI';
    case 'YAHOO_FUNDAMENTALS':
      return 'WEB FUNDAMENTALS';
    case 'PDF_AI_EXTRACTION':
      return 'EKSTRAKSI PDF AI';
    case 'AI_WEB_GROUNDED':
      return 'AI GROUNDING';
    case 'CSV_IMPORT':
      return 'IMPOR CSV/JSON';
    case 'DERIVED_IDENTITY':
      return 'DERIVASI AKUNTANSI';
    default:
      return code || 'DB LOKAL';
  }
}

export interface BeiFinancialAutoImporterProps {
  symbol: string;
  onImported?: () => void;
  asModal?: boolean;
  isOpen?: boolean;
  onClose?: () => void;
}

export function BeiFinancialAutoImporter({
  symbol,
  onImported,
  asModal = false,
  isOpen = true,
  onClose,
}: BeiFinancialAutoImporterProps) {
  const { activePortfolio, stocks, notify } = useTerminal();
  const cleanSym = symbol.trim().toUpperCase().replace(/\.JK$/i, '');

  const [tab, setTab] = useState<'auto' | 'upload' | 'matrix'>('auto');
  const [matrixGroup, setMatrixGroup] = useState<CanonicalStatementType | 'RATIOS'>('INCOME');
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [importing, setImporting] = useState(false);
  const [useAiGrounding, setUseAiGrounding] = useState(false);
  const [checkingIdx, setCheckingIdx] = useState(false);

  const [auditData, setAuditData] = useState<AuditPayload | null>(null);
  const [lastSources, setLastSources] = useState<string[]>([]);
  const [lastCitations, setLastCitations] = useState<Array<{ title?: string; url: string }>>([]);
  const [lastWarnings, setLastWarnings] = useState<string[]>([]);
  const [lastAiMsg, setLastAiMsg] = useState<string | null>(null);

  // Batch state
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchImportResult | null>(null);

  // Document Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; type: string; size: number; base64?: string; text?: string } | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [unitMultiplier, setUnitMultiplier] = useState<number>(1_000_000);
  const [extracting, setExtracting] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [previewPeriods, setPreviewPeriods] = useState<NormalizedBeiPeriodBundle[] | null>(null);
  const [previewAudit, setPreviewAudit] = useState<FinancialCompletenessAudit | null>(null);
  const [previewMsg, setPreviewMsg] = useState<string | null>(null);
  const [previewUnmatched, setPreviewUnmatched] = useState<string[]>([]);
  const [previewStmtFilter, setPreviewStmtFilter] = useState<CanonicalStatementType>('INCOME');

  const loadAudit = useCallback(
    async (checkIdx = false) => {
      if (!cleanSym) return;
      if (checkIdx) setCheckingIdx(true);
      else setLoadingAudit(true);
      try {
        const res = await fetchJson<AuditPayload>(
          `/api/market/stocks/${encodeURIComponent(cleanSym)}/financials/audit${checkIdx ? '?checkIdx=true' : ''}`
        );
        setAuditData(res);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : `Gagal memuat audit laporan ${cleanSym}.`);
      } finally {
        setLoadingAudit(false);
        setCheckingIdx(false);
      }
    },
    [cleanSym, notify]
  );

  useEffect(() => {
    if (!isOpen) return;
    setPreviewPeriods(null);
    setPreviewAudit(null);
    setPreviewMsg(null);
    setLastWarnings([]);
    setLastCitations([]);
    setLastAiMsg(null);
    void loadAudit(false);
  }, [cleanSym, isOpen, loadAudit]);

  const handleAutoImport = async () => {
    setImporting(true);
    setLastWarnings([]);
    setLastAiMsg(null);
    try {
      const res = await fetchJson<AutoImportPayload>(
        `/api/market/stocks/${encodeURIComponent(cleanSym)}/financials/auto-import`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ useAiGrounding, previewOnly: false }),
        }
      );
      setAuditData({
        symbol: res.symbol,
        companyName: res.companyName,
        sectorName: res.sectorName,
        isFinancialSector: res.audit.isFinancialSector,
        periods: res.periods,
        audit: res.audit,
        derivedRatiosPreview: res.derivedRatiosPreview,
        idxFilings: res.idxFilings,
        idxFeedStatus: res.idxFeedStatus,
        idxFeedNote: res.idxFeedNote,
      });
      setLastSources(res.sourcesUsed || []);
      setLastCitations(res.citations || []);
      setLastWarnings(res.warnings || []);
      setLastAiMsg(res.aiMessage || null);
      notify(
        'success',
        `Impor lengkap ${cleanSym} selesai (${res.periodsUpdated} periode · Kelengkapan ${res.audit.overallScorePct}%).`
      );
      onImported?.();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : `Impor otomatis ${cleanSym} gagal.`);
    } finally {
      setImporting(false);
    }
  };

  const handleBatchImport = async (mode: 'PORTFOLIO' | 'TOP_LQ45') => {
    const symbols =
      mode === 'PORTFOLIO'
        ? (activePortfolio?.summary?.holdings ?? []).map((h) => h.symbol).slice(0, 15)
        : ['BBCA', 'BBRI', 'BMRI', 'BBNI', 'TLKM', 'ASII', 'ICBP', 'UNTR', 'ADRO', 'ANTM'];
    if (symbols.length === 0) {
      notify('info', 'Portofolio aktif belum memiliki saham holding. Gunakan preset LQ45 Inti.');
      return;
    }
    setBatchRunning(true);
    setBatchResult(null);
    try {
      const res = await fetchJson<BatchImportResult>('/api/market/financials/batch-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });
      setBatchResult(res);
      notify('success', `Batch impor BEI selesai: ${res.succeeded}/${res.total} emiten berhasil diperbarui.`);
      if (symbols.includes(cleanSym)) {
        await loadAudit(false);
      }
      onImported?.();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Batch impor BEI gagal.');
    } finally {
      setBatchRunning(false);
    }
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (file.size > 8_500_000) {
      notify('error', 'Ukuran berkas melebihi 8 MB. Unggah hanya bagian Laporan Keuangan (Neraca, Laba Rugi, Arus Kas).');
      return;
    }
    const lower = file.name.toLowerCase();
    const isText = lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.json') || lower.endsWith('.txt');
    const reader = new FileReader();
    reader.onload = () => {
      if (isText) {
        setSelectedFile({
          name: file.name,
          type: file.type || (lower.endsWith('.json') ? 'application/json' : 'text/csv'),
          size: file.size,
          text: String(reader.result || ''),
        });
      } else {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setSelectedFile({
          name: file.name,
          type: file.type || 'application/pdf',
          size: file.size,
          base64,
        });
      }
    };
    if (isText) reader.readAsText(file, 'utf-8');
    else reader.readAsDataURL(file);
  };

  const handleExtractDocument = async () => {
    if (!selectedFile && !pastedText.trim()) {
      notify('info', 'Pilih berkas PDF/CSV/JSON atau tempel teks tabel laporan keuangan terlebih dahulu.');
      return;
    }
    setExtracting(true);
    setPreviewMsg(null);
    setPreviewUnmatched([]);
    try {
      const payload = selectedFile
        ? {
            fileName: selectedFile.name,
            mimeType: selectedFile.type,
            base64Data: selectedFile.base64,
            rawText: selectedFile.text,
            unitMultiplier,
            autoCommit: false,
          }
        : {
            fileName: 'pasted-statement.csv',
            mimeType: pastedText.trim().startsWith('{') || pastedText.trim().startsWith('[') ? 'application/json' : 'text/csv',
            rawText: pastedText.trim(),
            unitMultiplier,
            autoCommit: false,
          };

      const res = await fetchJson<{
        ok: boolean;
        periods: NormalizedBeiPeriodBundle[];
        audit: FinancialCompletenessAudit;
        unmatchedRows?: string[];
        message: string;
      }>(`/api/market/stocks/${encodeURIComponent(cleanSym)}/financials/import-document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setPreviewPeriods(res.periods);
      setPreviewAudit(res.audit);
      setPreviewMsg(res.message);
      setPreviewUnmatched(res.unmatchedRows || []);
      notify('success', `Berhasil mengekstrak ${res.periods.length} periode. Periksa lalu klik Simpan ke Database.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengekstrak dokumen laporan keuangan.');
    } finally {
      setExtracting(false);
    }
  };

  const handlePreviewCellEdit = (periodIdx: number, lineCode: string, rawVal: string) => {
    setPreviewPeriods((prev) => {
      if (!prev) return prev;
      const next = prev.map((p, i) => {
        if (i !== periodIdx) return p;
        const cleaned = rawVal.trim();
        const num = cleaned === '' ? null : Number(cleaned.replace(/,/g, ''));
        return {
          ...p,
          values: {
            ...p.values,
            [lineCode]: num !== null && Number.isFinite(num) ? num : null,
          },
        };
      });
      return next;
    });
  };

  const handleCommitPreview = async () => {
    if (!previewPeriods || previewPeriods.length === 0) return;
    setCommitting(true);
    try {
      await fetchJson(`/api/market/stocks/${encodeURIComponent(cleanSym)}/financials/commit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periods: previewPeriods,
          revisionReason: `Impor dokumen ${selectedFile?.name || 'tabel manual'} (${cleanSym})`,
        }),
      });
      notify('success', `Laporan keuangan lengkap ${cleanSym} berhasil disimpan & rasio analitik diperbarui.`);
      setPreviewPeriods(null);
      setPreviewAudit(null);
      setSelectedFile(null);
      setPastedText('');
      await loadAudit(false);
      setTab('matrix');
      onImported?.();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan laporan keuangan.');
    } finally {
      setCommitting(false);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const header = 'line_code,FY2023,FY2024,FY2025';
    const rows = CANONICAL_BEI_LINES.map((l) => `${l.code},,`);
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template_laporan_bei_${cleanSym}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const annualPeriods = useMemo(
    () => (auditData?.periods ?? []).filter((p) => p.periodType === 'ANNUAL').sort((a, b) => a.fiscalYear - b.fiscalYear),
    [auditData]
  );

  const stockName = auditData?.companyName || stocks.find((s) => s.symbol === cleanSym)?.name || cleanSym;
  const audit = auditData?.audit;

  if (asModal && !isOpen) return null;

  const content = (
    <div
      data-testid="bei-financial-auto-importer"
      className={`${
        asModal
          ? 'bg-[var(--wt-surface)] border border-[var(--wt-border)] rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden'
          : 'wt-panel overflow-hidden'
      }`}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--wt-border)] bg-[var(--wt-panel-header)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-[12.5px] font-semibold text-[var(--wt-text)] truncate">
              Impor Otomatis Laporan Keuangan &amp; Tahunan BEI — <span className="font-mono">{cleanSym}</span>
            </h3>
            <p className="text-[10.5px] text-[var(--wt-muted)] truncate">
              {stockName} · 39 pos kanonik 3-statement (Laba Rugi, Neraca, Arus Kas) + Rasio &amp; Audit Analisa Mendalam
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {audit && (
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10.5px] font-semibold border ${
                audit.overallScorePct >= 85
                  ? 'border-[var(--wt-green)]/40 bg-[var(--wt-green)]/10 text-[var(--wt-green)]'
                  : audit.overallScorePct >= 55
                    ? 'border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 text-[var(--wt-warning)]'
                    : 'border-[var(--wt-red)]/40 bg-[var(--wt-red)]/10 text-[var(--wt-red)]'
              }`}
            >
              Kelengkapan {audit.overallScorePct}%
            </span>
          )}
          {asModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-[var(--wt-surface-hover)] text-[var(--wt-muted)]"
              aria-label="Tutup modal impor BEI"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="px-3.5 py-1.5 border-b border-[var(--wt-border)] bg-[var(--wt-surface-alt)]/50 flex flex-wrap items-center gap-1.5">
        {[
          { id: 'auto' as const, label: 'Impor Otomatis & Audit', icon: RefreshCw },
          { id: 'upload' as const, label: 'Unggah PDF Tahunan / CSV', icon: FileUp },
          { id: 'matrix' as const, label: 'Matriks 3-Laporan Lengkap', icon: FileSpreadsheet },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors border ${
                active
                  ? 'border-[var(--wt-blue-text)]/50 bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]'
                  : 'border-transparent text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto flex-1 space-y-3 text-xs">
        {loadingAudit && !auditData ? (
          <div className="py-10 text-center text-[var(--wt-muted)] font-mono text-[11px]">
            Memeriksa kelengkapan laporan keuangan {cleanSym}...
          </div>
        ) : null}

        {/* TAB 1: AUTO IMPORT & COMPLETENESS AUDIT */}
        {tab === 'auto' && auditData && audit && (
          <div className="space-y-3">
            {/* Action Bar */}
            <div className="p-3 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface-alt)]/40 flex flex-wrap items-center justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--wt-text)]">
                    Pipeline Otomatis: BEI (idx.co.id) + Web Fundamentals (45+ Pos)
                  </span>
                  {audit.isFinancialSector && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono text-[9.5px] font-semibold">
                      SEKTOR KEUANGAN / BANK
                    </span>
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--wt-muted)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={useAiGrounding}
                    onChange={(e) => setUseAiGrounding(e.target.checked)}
                    className="rounded border-[var(--wt-border)]"
                  />
                  <Sparkles className="w-3 h-3 text-[var(--wt-blue-text)]" />
                  <span>Lengkapi pos yang masih kosong memakai AI Web Grounding (memerlukan GEMINI_API_KEY server)</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadAudit(true)}
                  disabled={checkingIdx}
                  className="wt-btn-secondary !h-8 !px-2.5 text-[11px]"
                >
                  <ShieldCheck className={`w-3.5 h-3.5 ${checkingIdx ? 'animate-pulse' : ''}`} />
                  <span>{checkingIdx ? 'Memindai BEI...' : 'Cek Dokumen BEI'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoImport}
                  disabled={importing}
                  data-testid="bei-auto-import-btn"
                  className="wt-btn-primary !h-8 !px-3 text-[11px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${importing ? 'animate-spin' : ''}`} />
                  <span>{importing ? 'Mengimpor Data Lengkap...' : 'Impor Lengkap Otomatis'}</span>
                </button>
              </div>
            </div>

            {/* Source feedback / AI message / Warnings */}
            {(lastSources.length > 0 || lastAiMsg || lastWarnings.length > 0) && (
              <div className="space-y-1.5">
                {lastSources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="text-[var(--wt-muted)]">Sumber dipakai:</span>
                    {lastSources.map((s) => (
                      <span key={s} className="px-1.5 py-0.5 rounded font-mono border border-[var(--wt-blue-text)]/30 bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]">
                        {sourceBadgeLabel(s)}
                      </span>
                    ))}
                  </div>
                )}
                {lastAiMsg && (
                  <div className="px-2.5 py-1.5 rounded border border-[var(--wt-blue-text)]/30 bg-[var(--wt-blue-soft)]/50 text-[11px] text-[var(--wt-text)]">
                    {lastAiMsg}
                  </div>
                )}
                {lastCitations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                    <span className="text-[var(--wt-muted)]">Sitasi:</span>
                    {lastCitations.map((c) => (
                      <a
                        key={c.url}
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--wt-blue-text)] hover:underline"
                      >
                        <span className="max-w-[180px] truncate">{c.title || c.url}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                )}
                {lastWarnings.length > 0 && (
                  <div className="px-2.5 py-1.5 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 text-[10.5px] text-[var(--wt-text)] space-y-0.5">
                    {lastWarnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3 h-3 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Completeness Meter + KPI */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--wt-muted)] font-medium">Skor Kelengkapan Pos Inti</span>
                  <span className="font-mono font-bold text-[var(--wt-text)]">
                    {audit.presentFieldsCount}/{audit.totalTrackedFields} ({audit.overallScorePct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--wt-border)] overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      audit.overallScorePct >= 85
                        ? 'bg-[var(--wt-green)]'
                        : audit.overallScorePct >= 55
                          ? 'bg-[var(--wt-warning)]'
                          : 'bg-[var(--wt-red)]'
                    }`}
                    style={{ width: `${audit.overallScorePct}%` }}
                  />
                </div>
                <div className="text-[10px] text-[var(--wt-muted)] font-mono">
                  {audit.derivedFieldsCount} pos dihitung otomatis via identitas akuntansi
                </div>
              </div>

              <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="text-[10.5px] text-[var(--wt-muted)] font-medium mb-1">Cakupan Tahun Fiskal</div>
                <div className="font-mono text-sm font-bold text-[var(--wt-text)]">
                  {audit.yearsCovered.length > 0
                    ? `${audit.yearsCovered[0]} – ${audit.yearsCovered[audit.yearsCovered.length - 1]}`
                    : 'Belum Ada'}
                </div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5 font-mono">
                  {audit.periodsCount} periode tersimpan di database
                </div>
              </div>

              <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="text-[10.5px] text-[var(--wt-muted)] font-medium mb-1">Pos Inti Belum Terisi</div>
                <div className={`font-mono text-sm font-bold ${audit.missingCoreFields.length === 0 ? 'text-[var(--wt-green)]' : 'text-[var(--wt-warning)]'}`}>
                  {audit.missingCoreFields.length === 0 ? 'Lengkap 100%' : `${audit.missingCoreFields.length} pos kurang`}
                </div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5 truncate">
                  {audit.missingCoreFields.length > 0
                    ? audit.missingCoreFields.slice(0, 4).map((m) => m.code).join(', ')
                    : 'Siap untuk semua model valuasi & forensik.'}
                </div>
              </div>
            </div>

            {/* Deep Analysis Model Readiness */}
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
              <div className="text-[11px] font-semibold text-[var(--wt-text)] mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
                <span>Kesiapan 6 Mesin Analisa Mendalam</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {audit.modelReadiness.map((m) => (
                  <div
                    key={m.modelId}
                    className={`p-2 rounded border text-[11px] ${
                      m.ready
                        ? 'border-[var(--wt-green)]/35 bg-[var(--wt-green)]/5'
                        : 'border-[var(--wt-warning)]/35 bg-[var(--wt-warning)]/5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-medium text-[var(--wt-text)]">
                      <span className="truncate">{m.modelName}</span>
                      <span className={`font-mono text-[10px] shrink-0 ${m.ready ? 'text-[var(--wt-green)]' : 'text-[var(--wt-warning)]'}`}>
                        {m.coveragePct}%
                      </span>
                    </div>
                    <p className="text-[10px] text-[var(--wt-muted)] mt-0.5 leading-snug">{m.note}</p>
                    {m.missingFields.length > 0 && (
                      <div className="text-[9.5px] font-mono text-[var(--wt-warning)] mt-0.5 truncate">
                        Kurang: {m.missingFields.join(', ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Accounting Validation Checks */}
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--wt-text)]">Validasi Integritas Akuntansi</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {audit.checks.map((ck) => (
                  <div key={ck.code} className="flex items-start gap-2 text-[10.5px] px-2 py-1.5 rounded bg-[var(--wt-surface-alt)]/50 border border-[var(--wt-border)]/70">
                    {ck.status === 'PASS' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-green)] shrink-0 mt-0.5" />
                    ) : ck.status === 'FAIL' ? (
                      <XCircle className="w-3.5 h-3.5 text-[var(--wt-red)] shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--wt-text)]">{ck.label}</div>
                      <div className="text-[10px] text-[var(--wt-muted)]">{ck.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* IDX Official Disclosures */}
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--wt-text)]">
                  Keterbukaan Laporan Keuangan Resmi BEI (idx.co.id)
                </span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                    auditData.idxFeedStatus === 'LIVE_OK'
                      ? 'border-[var(--wt-green)]/40 text-[var(--wt-green)] bg-[var(--wt-green)]/10'
                      : 'border-[var(--wt-border)] text-[var(--wt-muted)]'
                  }`}
                >
                  {auditData.idxFeedStatus === 'LIVE_OK' ? 'TERHUBUNG' : 'INFO AKSES'}
                </span>
              </div>
              <p className="text-[10.5px] text-[var(--wt-muted)]">{auditData.idxFeedNote}</p>
              {auditData.idxFilings.length > 0 && (
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {auditData.idxFilings.map((f, idx) => (
                    <div key={idx} className="px-2 py-1.5 rounded border border-[var(--wt-border)]/70 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                      <div>
                        <span className="font-mono font-semibold text-[var(--wt-text)]">
                          FY{f.reportYear} ({f.reportPeriod.toUpperCase()})
                        </span>
                        <span className="text-[var(--wt-muted)] ml-2">Update: {f.fileModified || '—'}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {f.attachments.slice(0, 4).map((att, ai) => (
                          <a
                            key={ai}
                            href={att.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-[var(--wt-blue-text)]/35 bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)] font-mono text-[9.5px] hover:opacity-85"
                          >
                            <span>{att.fileType}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="text-[10px] text-[var(--wt-muted)]">
                Tip: Bila server tidak dapat menjangkau PDF idx.co.id langsung, unduh PDF Laporan Keuangan dari situs BEI lalu unggah di tab{' '}
                <button type="button" onClick={() => setTab('upload')} className="text-[var(--wt-blue-text)] hover:underline font-medium">
                  Unggah PDF Tahunan / CSV
                </button>{' '}
                untuk diekstrak otomatis ke seluruh 39 pos kanonik.
              </div>
            </div>

            {/* Batch Importer */}
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface-alt)]/30 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-[var(--wt-text)]">Impor Batch Otomatis (Multi-Emiten BEI)</div>
                  <div className="text-[10px] text-[var(--wt-muted)]">Perbarui laporan keuangan lengkap sekaligus untuk seluruh holding portofolio atau LQ45 inti.</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => void handleBatchImport('PORTFOLIO')}
                    className="wt-btn-secondary !h-7 !px-2 text-[10.5px]"
                  >
                    {batchRunning ? 'Memproses...' : 'Impor Holding Portofolio'}
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => void handleBatchImport('TOP_LQ45')}
                    className="wt-btn-secondary !h-7 !px-2 text-[10.5px]"
                  >
                    {batchRunning ? 'Memproses...' : 'Impor 10 LQ45 Inti'}
                  </button>
                </div>
              </div>
              {batchResult && (
                <div className="overflow-x-auto border border-[var(--wt-border)] rounded">
                  <table className="w-full text-[10.5px]">
                    <thead>
                      <tr className="wt-table-head">
                        <th className="text-left px-2 py-1">Emiten</th>
                        <th className="text-left px-2 py-1">Status</th>
                        <th className="text-right px-2 py-1">Periode</th>
                        <th className="text-right px-2 py-1">Kelengkapan</th>
                        <th className="text-left px-2 py-1">Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchResult.results.map((r) => (
                        <tr key={r.symbol} className="wt-table-row">
                          <td className="px-2 py-1 font-mono font-semibold">{r.symbol}</td>
                          <td className={`px-2 py-1 font-mono ${r.ok ? 'text-[var(--wt-green)]' : 'text-[var(--wt-red)]'}`}>
                            {r.ok ? 'BERHASIL' : 'GAGAL'}
                          </td>
                          <td className="px-2 py-1 text-right font-mono">{r.periodsUpdated}</td>
                          <td className="px-2 py-1 text-right font-mono">{r.completenessPct}%</td>
                          <td className="px-2 py-1 text-[var(--wt-muted)] truncate max-w-[240px]">
                            {r.ok ? r.sources.map(sourceBadgeLabel).join(', ') : r.error}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PDF / CSV / JSON UPLOAD & EXTRACTION */}
        {tab === 'upload' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded border border-dashed border-[var(--wt-blue-text)]/45 bg-[var(--wt-blue-soft)]/25 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-[var(--wt-text)] text-[11.5px]">
                    Unggah Dokumen BEI (.PDF / .CSV / .TSV / .JSON)
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadCsvTemplate}
                    className="inline-flex items-center gap-1 text-[10px] text-[var(--wt-blue-text)] hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    <span>Template CSV</span>
                  </button>
                </div>
                <p className="text-[10.5px] text-[var(--wt-muted)] leading-snug">
                  PDF Laporan Keuangan / Laporan Tahunan BEI (maks ~8 MB) diekstrak otomatis oleh AI server-side menjadi 39 pos kanonik IDR penuh. Berkas CSV/JSON diproses deterministik secara instan.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.csv,.tsv,.json,.txt"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="wt-btn-secondary !h-8 !px-3 text-[11px]"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Pilih Berkas Laporan</span>
                  </button>
                  {selectedFile && (
                    <span className="text-[10.5px] font-mono text-[var(--wt-text)] truncate max-w-[230px]">
                      {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="bei-unit-mul" className="text-[11px] font-semibold text-[var(--wt-text)]">
                    Satuan Tabel CSV / Teks Tempel
                  </label>
                  <select
                    id="bei-unit-mul"
                    value={unitMultiplier}
                    onChange={(e) => setUnitMultiplier(Number(e.target.value))}
                    className="wt-select !h-7 !text-[10.5px] font-mono"
                  >
                    <option value={1}>Rupiah Penuh (×1)</option>
                    <option value={1_000}>Ribuan Rupiah (×1.000)</option>
                    <option value={1_000_000}>Jutaan Rupiah (×1.000.000)</option>
                    <option value={1_000_000_000}>Miliar Rupiah (×1.000.000.000)</option>
                  </select>
                </div>
                <textarea
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={'Atau tempel tabel CSV/Excel di sini, contoh:\nline_code,FY2023,FY2024\nREVENUE,99500000,108200000\nNET_INCOME,48600000,54800000'}
                  className="wt-input !h-auto w-full py-1.5 font-mono text-[10.5px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleExtractDocument}
                disabled={extracting || (!selectedFile && !pastedText.trim())}
                className="wt-btn-primary !h-8 !px-3 text-[11px]"
              >
                <Sparkles className={`w-3.5 h-3.5 ${extracting ? 'animate-spin' : ''}`} />
                <span>{extracting ? 'Mengekstrak Laporan...' : 'Ekstrak & Validasi Pratinjau'}</span>
              </button>
            </div>

            {previewMsg && (
              <div className="px-3 py-2 rounded border border-[var(--wt-blue-text)]/35 bg-[var(--wt-blue-soft)]/50 text-[11px] text-[var(--wt-text)]">
                {previewMsg}
                {previewUnmatched.length > 0 && (
                  <div className="text-[10px] text-[var(--wt-muted)] mt-1 font-mono">
                    Baris tidak dikenal (dilewati): {previewUnmatched.slice(0, 8).join(', ')}
                  </div>
                )}
              </div>
            )}

            {/* Preview & Inline Edit */}
            {previewPeriods && previewPeriods.length > 0 && (
              <div className="space-y-2.5 border border-[var(--wt-border)] rounded-md p-3 bg-[var(--wt-surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[var(--wt-text)] text-[11.5px]">
                      Pratinjau &amp; Verifikasi Sebelum Simpan ({previewPeriods.length} Periode)
                    </span>
                    {previewAudit && (
                      <span className="px-1.5 py-0.5 rounded font-mono text-[10px] border border-[var(--wt-green)]/35 bg-[var(--wt-green)]/10 text-[var(--wt-green)]">
                        Kelengkapan {previewAudit.overallScorePct}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {(['INCOME', 'BALANCE', 'CASHFLOW'] as CanonicalStatementType[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPreviewStmtFilter(st)}
                        className={`px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                          previewStmtFilter === st
                            ? 'border-[var(--wt-blue-text)]/50 bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]'
                            : 'border-[var(--wt-border)] text-[var(--wt-muted)]'
                        }`}
                      >
                        {st === 'INCOME' ? 'Laba Rugi' : st === 'BALANCE' ? 'Neraca' : 'Arus Kas'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto max-h-72 overflow-y-auto border border-[var(--wt-border)] rounded">
                  <table className="w-full text-[10.5px]">
                    <thead className="sticky top-0 z-10">
                      <tr className="wt-table-head">
                        <th className="text-left px-2 py-1.5">Pos Akun (IDR Penuh)</th>
                        {previewPeriods.map((p) => (
                          <th key={p.periodLabel} className="text-right px-2 py-1.5 font-mono">
                            {p.periodLabel}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CANONICAL_BEI_LINES.filter((l) => l.statementType === previewStmtFilter).map((line) => (
                        <tr key={line.code} className="wt-table-row">
                          <td className="px-2 py-1 font-medium text-[var(--wt-text)] whitespace-nowrap">
                            {line.labelId}
                            <span className="text-[9.5px] font-mono text-[var(--wt-muted)] ml-1.5">({line.code})</span>
                          </td>
                          {previewPeriods.map((p, pi) => (
                            <td key={p.periodLabel} className="px-2 py-1 text-right">
                              <input
                                type="text"
                                value={p.values[line.code] ?? ''}
                                onChange={(e) => handlePreviewCellEdit(pi, line.code, e.target.value)}
                                placeholder="—"
                                className="wt-input !h-6 !px-1.5 text-right font-mono text-[10.5px] w-36"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewPeriods(null);
                      setPreviewAudit(null);
                    }}
                    className="wt-btn-secondary !h-8 !px-3 text-[11px]"
                  >
                    Batalkan Pratinjau
                  </button>
                  <button
                    type="button"
                    disabled={committing}
                    onClick={handleCommitPreview}
                    className="wt-btn-primary !h-8 !px-3 text-[11px]"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{committing ? 'Menyimpan...' : 'Simpan ke Database & Analisa'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: COMPLETE 3-STATEMENT & DERIVED RATIOS AUDIT MATRIX */}
        {tab === 'matrix' && auditData && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {[
                  { id: 'INCOME' as const, label: 'Laba Rugi (13)' },
                  { id: 'BALANCE' as const, label: 'Neraca (16)' },
                  { id: 'CASHFLOW' as const, label: 'Arus Kas (10)' },
                  { id: 'RATIOS' as const, label: 'Rasio Analisa Mendalam' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMatrixGroup(opt.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium border ${
                      matrixGroup === opt.id
                        ? 'border-[var(--wt-blue-text)]/50 bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]'
                        : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-[10px] font-mono text-[var(--wt-muted)]">
                Sel kosong = belum dilaporkan / tidak berlaku · [D] = derivasi identitas akuntansi
              </span>
            </div>

            {annualPeriods.length === 0 ? (
              <div className="p-6 text-center text-[var(--wt-muted)] border border-[var(--wt-border)] rounded">
                Belum ada laporan tahunan tersimpan. Klik tab <strong>Impor Otomatis &amp; Audit</strong> untuk mengimpor otomatis.
              </div>
            ) : matrixGroup !== 'RATIOS' ? (
              <div className="overflow-x-auto border border-[var(--wt-border)] rounded">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="wt-table-head">
                      <th className="text-left px-2.5 py-2 wt-sticky-col">Pos Akun</th>
                      {annualPeriods.map((p) => (
                        <th key={p.periodLabel} className="text-right px-2.5 py-2 font-mono whitespace-nowrap">
                          {p.periodLabel}
                          <div className="text-[9px] font-normal text-[var(--wt-muted)]">
                            {sourceBadgeLabel(String(p.sourceProvider))}
                          </div>
                        </th>
                      ))}
                      <th className="text-right px-2.5 py-2 font-mono whitespace-nowrap">YoY %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CANONICAL_BEI_LINES.filter((l) => l.statementType === matrixGroup).map((line) => {
                      const lastP = annualPeriods[annualPeriods.length - 1];
                      const prevP = annualPeriods.length >= 2 ? annualPeriods[annualPeriods.length - 2] : null;
                      const lastV = lastP?.values[line.code] ?? null;
                      const prevV = prevP?.values[line.code] ?? null;
                      const yoy =
                        lastV !== null && prevV !== null && Math.abs(prevV) > 0
                          ? ((lastV - prevV) / Math.abs(prevV)) * 100
                          : null;
                      return (
                        <tr key={line.code} className="wt-table-row">
                          <td className="px-2.5 py-1.5 font-medium wt-sticky-col whitespace-nowrap">
                            {line.labelId}
                            {line.requiredForCore && !auditData.isFinancialSector && (
                              <span className="ml-1 text-[9px] text-[var(--wt-blue-text)] font-mono">*</span>
                            )}
                          </td>
                          {annualPeriods.map((p) => {
                            const val = p.values[line.code] ?? null;
                            const isDerived = p.derivedKeys?.includes(line.code);
                            return (
                              <td
                                key={p.periodLabel}
                                className={`px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap ${
                                  val === null ? 'text-[var(--wt-muted)]/60 bg-[var(--wt-warning)]/5' : ''
                                }`}
                              >
                                {val === null
                                  ? '—'
                                  : line.code === 'EPS_BASIC'
                                    ? `Rp ${val.toFixed(1)}`
                                    : line.code === 'DILUTED_SHARES'
                                      ? `${(val / 1e9).toFixed(2)} M`
                                      : formatCompactIDR(val)}
                                {isDerived && val !== null && (
                                  <span className="ml-1 text-[8.5px] px-1 rounded bg-[var(--wt-blue-soft)] text-[var(--wt-blue-text)]" title="Dihitung otomatis via identitas akuntansi">
                                    D
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td
                            className={`px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap ${
                              yoy === null
                                ? 'text-[var(--wt-muted)]'
                                : yoy >= 0
                                  ? 'text-[var(--wt-green)]'
                                  : 'text-[var(--wt-red)]'
                            }`}
                          >
                            {yoy === null ? '—' : `${yoy > 0 ? '+' : ''}${yoy.toFixed(1)}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--wt-border)] rounded">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="wt-table-head">
                      <th className="text-left px-2.5 py-2 wt-sticky-col">Rasio &amp; Metrik Turunan</th>
                      {auditData.derivedRatiosPreview.map((r) => (
                        <th key={r.periodLabel} className="text-right px-2.5 py-2 font-mono whitespace-nowrap">
                          {r.periodLabel}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: 'PER (x)', fn: (r: DerivedRatioRow) => (r.per !== null ? `${r.per.toFixed(2)}x` : '—') },
                      { label: 'PBV (x)', fn: (r: DerivedRatioRow) => (r.pbv !== null ? `${r.pbv.toFixed(2)}x` : '—') },
                      { label: 'ROE (%)', fn: (r: DerivedRatioRow) => (r.roePct !== null ? `${r.roePct.toFixed(2)}%` : '—') },
                      { label: 'ROA (%)', fn: (r: DerivedRatioRow) => (r.roaPct !== null ? `${r.roaPct.toFixed(2)}%` : '—') },
                      { label: 'ROIC (%)', fn: (r: DerivedRatioRow) => (r.roicPct !== null ? `${r.roicPct.toFixed(2)}%` : '—') },
                      { label: 'Gross Margin (%)', fn: (r: DerivedRatioRow) => (r.grossMarginPct !== null ? `${r.grossMarginPct.toFixed(2)}%` : '—') },
                      { label: 'Operating Margin (%)', fn: (r: DerivedRatioRow) => (r.operatingMarginPct !== null ? `${r.operatingMarginPct.toFixed(2)}%` : '—') },
                      { label: 'Net Margin (%)', fn: (r: DerivedRatioRow) => (r.netMarginPct !== null ? `${r.netMarginPct.toFixed(2)}%` : '—') },
                      { label: 'DER (x)', fn: (r: DerivedRatioRow) => (r.der !== null ? `${r.der.toFixed(2)}x` : '—') },
                      { label: 'Current Ratio (x)', fn: (r: DerivedRatioRow) => (r.currentRatio !== null ? `${r.currentRatio.toFixed(2)}x` : '—') },
                      { label: 'Quick Ratio (x)', fn: (r: DerivedRatioRow) => (r.quickRatio !== null ? `${r.quickRatio.toFixed(2)}x` : '—') },
                      { label: 'Interest Coverage (x)', fn: (r: DerivedRatioRow) => (r.interestCoverage !== null ? `${r.interestCoverage.toFixed(2)}x` : '—') },
                      { label: 'Net Debt / EBITDA (x)', fn: (r: DerivedRatioRow) => (r.netDebtToEbitda !== null ? `${r.netDebtToEbitda.toFixed(2)}x` : '—') },
                      { label: 'Kualitas Laba CFO / NI (x)', fn: (r: DerivedRatioRow) => (r.cfoToNi !== null ? `${r.cfoToNi.toFixed(2)}x` : '—') },
                      { label: 'DSO — Hari Piutang', fn: (r: DerivedRatioRow) => (r.dso !== null ? `${r.dso.toFixed(0)} hr` : '—') },
                      { label: 'DIO — Hari Persediaan', fn: (r: DerivedRatioRow) => (r.dio !== null ? `${r.dio.toFixed(0)} hr` : '—') },
                      { label: 'DPO — Hari Utang Usaha', fn: (r: DerivedRatioRow) => (r.dpo !== null ? `${r.dpo.toFixed(0)} hr` : '—') },
                      { label: 'CCC — Siklus Konversi Kas', fn: (r: DerivedRatioRow) => (r.ccc !== null ? `${r.ccc.toFixed(0)} hr` : '—') },
                      { label: 'Free Cash Flow (IDR)', fn: (r: DerivedRatioRow) => (r.freeCashFlow !== null ? formatCompactIDR(r.freeCashFlow) : '—') },
                    ].map((row) => (
                      <tr key={row.label} className="wt-table-row">
                        <td className="px-2.5 py-1.5 font-medium wt-sticky-col whitespace-nowrap">{row.label}</td>
                        {auditData.derivedRatiosPreview.map((r) => (
                          <td key={r.periodLabel} className="px-2.5 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {row.fn(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (asModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-3">
        {content}
      </div>
    );
  }

  return content;
}
