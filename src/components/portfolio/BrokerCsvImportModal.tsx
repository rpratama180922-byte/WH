import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertTriangle,
  CopyCheck,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import {
  BROKER_PRESET_LABELS,
  BROKER_SAMPLE_CSVS,
  buildBrokerImportPreview,
  parseBrokerCsvText,
  type BrokerCsvPresetId,
  type ColumnMapping,
  type CsvColumnField,
} from '../../lib/brokerCsvParser.ts';
import { formatIDR } from '../../lib/finance.ts';
import { StatusTextBadge } from '../ui/TerminalPrimitives.tsx';

const FIELD_LABELS: Array<{ key: CsvColumnField; label: string }> = [
  { key: 'date', label: 'Tanggal' },
  { key: 'txType', label: 'Tipe (B/S/Div/Dep)' },
  { key: 'symbol', label: 'Emiten' },
  { key: 'quantity', label: 'Jumlah (Qty)' },
  { key: 'price', label: 'Harga / Nominal' },
  { key: 'fee', label: 'Fee Broker' },
  { key: 'tax', label: 'Pajak' },
  { key: 'notes', label: 'Catatan' },
];

export function BrokerCsvImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { activePortfolio, stocks, apiFetch, refreshPortfolios, notify } = useTerminal();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [presetOverride, setPresetOverride] = useState<BrokerCsvPresetId>('AUTO');
  const [mappingOverride, setMappingOverride] = useState<ColumnMapping | null>(null);
  const [quantityIsLot, setQuantityIsLot] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [accountId, setAccountId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsedDoc = useMemo(
    () => parseBrokerCsvText(rawText, presetOverride),
    [rawText, presetOverride]
  );

  useEffect(() => {
    setMappingOverride(parsedDoc.suggestedMapping);
    setQuantityIsLot(parsedDoc.detectedUnitIsLot);
    setSubmitError(null);
  }, [rawText, presetOverride, parsedDoc.detectedUnitIsLot, parsedDoc.suggestedMapping]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const effectiveMapping = mappingOverride ?? parsedDoc.suggestedMapping;

  const knownSymbols = useMemo(
    () => new Set(stocks.map((s) => s.symbol.toUpperCase())),
    [stocks]
  );

  const previewRows = useMemo(() => {
    if (parsedDoc.rawRows.length === 0) return [];
    return buildBrokerImportPreview({
      doc: parsedDoc,
      mapping: effectiveMapping,
      quantityIsLot,
      knownSymbols,
      existingTransactions: activePortfolio?.transactions ?? [],
    });
  }, [parsedDoc, effectiveMapping, quantityIsLot, knownSymbols, activePortfolio]);

  const counts = useMemo(() => {
    let valid = 0;
    let dup = 0;
    let unknown = 0;
    let invalid = 0;
    for (const r of previewRows) {
      if (r.status === 'VALID') valid++;
      else if (r.status === 'DUPLICATE') dup++;
      else if (r.status === 'UNKNOWN_SYMBOL') unknown++;
      else invalid++;
    }
    return { total: previewRows.length, valid, dup, unknown, invalid };
  }, [previewRows]);

  const rowsReadyToImport = useMemo(() => {
    return previewRows.filter((r) => {
      if (r.status === 'VALID') return true;
      if (r.status === 'DUPLICATE' && !skipDuplicates) return true;
      return false;
    });
  }, [previewRows, skipDuplicates]);

  if (!open) return null;

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setRawText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleLoadSample = (brokerKey: keyof typeof BROKER_SAMPLE_CSVS) => {
    setFileName(`contoh_${brokerKey.toLowerCase()}.csv`);
    setPresetOverride('AUTO');
    setRawText(BROKER_SAMPLE_CSVS[brokerKey]);
  };

  const handleCommitImport = async () => {
    if (!activePortfolio) {
      setSubmitError('Pilih atau buat portofolio aktif terlebih dahulu.');
      return;
    }
    if (rowsReadyToImport.length === 0) {
      setSubmitError('Tidak ada baris transaksi valid yang siap diimpor.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        portfolioId: activePortfolio.id,
        accountId: accountId || null,
        brokerLabel: BROKER_PRESET_LABELS[parsedDoc.detectedBroker],
        rows: rowsReadyToImport.map((r) => ({
          symbol: r.symbol,
          txType: r.txType!,
          txDate: r.txDate!,
          units: r.units,
          price: r.price,
          feeAmount: r.feeAmount,
          taxAmount: r.taxAmount,
          notes: r.notes ?? `Impor CSV ${BROKER_PRESET_LABELS[parsedDoc.detectedBroker]}`,
        })),
      };

      const res = await apiFetch<{ importedCount: number }>('/api/transactions/bulk-import', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await refreshPortfolios({ throwOnError: true });
      notify(
        'success',
        `${res.importedCount} transaksi dari ${BROKER_PRESET_LABELS[parsedDoc.detectedBroker]} berhasil diimpor ke ledger.`
      );
      setRawText('');
      setFileName(null);
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Impor mutasi ditolak oleh validasi kronologis ledger.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Impor Mutasi CSV Sekuritas Indonesia"
    >
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl wt-glass-strong border border-[var(--wt-border-strong)] shadow-2xl overflow-hidden text-xs">
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-[var(--wt-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-heading text-sm font-semibold text-[var(--wt-text)] truncate">
                Impor Mutasi CSV Sekuritas Indonesia Otomatis
              </h2>
              <p className="text-[10.5px] text-[var(--wt-muted)] truncate">
                Mendukung Stockbit, Mirae Asset HOTS, Indo Premier IPOT, Mandiri MOST, Ajaib &amp; CSV/TSV umum dengan deteksi duplikat otomatis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal impor CSV"
            className="p-1 text-[var(--wt-muted)] hover:text-[var(--wt-text)] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* Upload / Paste / Samples */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt,.tsv"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileChange(e.dataTransfer.files?.[0]);
                }}
                className="w-full rounded-lg border-2 border-dashed border-[var(--wt-border-strong)] hover:border-[var(--wt-blue)] bg-[var(--wt-elevated)]/35 px-3 py-4 text-center transition-colors flex flex-col items-center justify-center gap-1.5"
              >
                <Upload className="w-5 h-5 text-[var(--wt-blue)]" />
                <div className="font-semibold text-[var(--wt-text)]">
                  {fileName ? `Berkas: ${fileName}` : 'Pilih atau Tarik Berkas CSV / TSV Sekuritas'}
                </div>
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  Format .csv, .tsv, .txt (pemisah koma, titik koma, atau tab otomatis terdeteksi)
                </div>
              </button>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wt-muted)] inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[var(--wt-blue)]" />
                  Coba Contoh:
                </span>
                {(
                  [
                    { id: 'STOCKBIT', label: 'Stockbit' },
                    { id: 'MIRAE_HOTS', label: 'Mirae HOTS' },
                    { id: 'IPOT', label: 'IPOT' },
                    { id: 'MANDIRI_MOST', label: 'Mandiri MOST' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleLoadSample(s.id)}
                    className="wt-btn-secondary !h-6 !px-2 text-[10.5px]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col">
              <label htmlFor="csv-paste-area" className="text-[10.5px] font-medium text-[var(--wt-muted)] mb-1">
                Atau tempel (paste) langsung isi mutasi CSV / Trade Confirmation di sini:
              </label>
              <textarea
                id="csv-paste-area"
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={'Date,Action,Stock,Lot,Price,Fee,Tax,Notes\n2025-02-05,BUY,BBCA,10,9450,14175,0,Akumulasi'}
                className="wt-input !h-auto w-full flex-1 py-2 font-mono text-[11px] leading-snug"
              />
            </div>
          </div>

          {/* Detection & Mapping Controls */}
          {parsedDoc.headers.length > 0 && (
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 p-2.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusTextBadge
                    label={`Terdeteksi: ${BROKER_PRESET_LABELS[parsedDoc.detectedBroker]}`}
                    tone="info"
                  />
                  <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                    Pemisah: <strong className="text-[var(--wt-text)]">{parsedDoc.delimiter === '\t' ? 'TAB' : `"${parsedDoc.delimiter}"`}</strong> · Header Baris #{parsedDoc.headerRowIndex + 1}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Preset format sekuritas"
                    value={presetOverride}
                    onChange={(e) => setPresetOverride(e.target.value as BrokerCsvPresetId)}
                    className="wt-select !h-7 text-[11px]"
                  >
                    {Object.entries(BROKER_PRESET_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>

                  {activePortfolio && activePortfolio.accounts.length > 0 && (
                    <select
                      aria-label="Akun sekuritas tujuan"
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="wt-select !h-7 text-[11px]"
                    >
                      <option value="">Semua / Default Rekening</option>
                      {activePortfolio.accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.brokerName} {acc.accountCode ? `(${acc.accountCode})` : ''}
                        </option>
                      ))}
                    </select>
                  )}

                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none px-2 py-1 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <input
                      type="checkbox"
                      checked={quantityIsLot}
                      onChange={(e) => setQuantityIsLot(e.target.checked)}
                    />
                    <span className="text-[11px] font-medium text-[var(--wt-text)]">
                      Qty adalah Lot (×100 lbr)
                    </span>
                  </label>

                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none px-2 py-1 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                    />
                    <span className="text-[11px] font-medium text-[var(--wt-text)]">
                      Lewati Duplikat
                    </span>
                  </label>
                </div>
              </div>

              {/* Column Mapping Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 pt-1 border-t border-[var(--wt-border)]">
                {FIELD_LABELS.map((f) => (
                  <div key={f.key}>
                    <label className="block text-[10px] font-medium text-[var(--wt-muted)] mb-0.5 truncate">
                      {f.label}
                    </label>
                    <select
                      value={effectiveMapping[f.key] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setMappingOverride((prev) => ({
                          ...(prev ?? effectiveMapping),
                          [f.key]: val === '' ? undefined : Number(val),
                        }));
                      }}
                      className="wt-select !h-6 !py-0 !px-1.5 w-full text-[10.5px]"
                    >
                      <option value="">— Abaikan —</option>
                      {parsedDoc.headers.map((h, idx) => (
                        <option key={`${idx}-${h}`} value={idx}>
                          {h || `Kolom ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preview Summary + Table */}
          {previewRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1 text-[var(--wt-positive)] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {counts.valid} Valid
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--wt-warning)]">
                    <CopyCheck className="w-3.5 h-3.5" />
                    {counts.dup} Duplikat
                  </span>
                  {(counts.unknown > 0 || counts.invalid > 0) && (
                    <span className="inline-flex items-center gap-1 text-[var(--wt-negative)]">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {counts.unknown + counts.invalid} Bermasalah (tidak diimpor)
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  Target Portofolio: <strong className="text-[var(--wt-text)]">{activePortfolio?.name ?? '—'}</strong>
                </div>
              </div>

              <div className="overflow-auto max-h-[260px] rounded-lg border border-[var(--wt-border)]">
                <table className="w-full text-[11px]">
                  <thead className="sticky top-0 z-10">
                    <tr className="wt-table-head">
                      <th className="px-2 py-1.5 text-left font-mono">#</th>
                      <th className="px-2 py-1.5 text-left">Status</th>
                      <th className="px-2 py-1.5 text-left">Tanggal</th>
                      <th className="px-2 py-1.5 text-left">Tipe</th>
                      <th className="px-2 py-1.5 text-left">Emiten</th>
                      <th className="px-2 py-1.5 text-right">Unit (Lembar)</th>
                      <th className="px-2 py-1.5 text-right">Harga / Nominal</th>
                      <th className="px-2 py-1.5 text-right">Fee + Pajak</th>
                      <th className="px-2 py-1.5 text-left">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((r) => {
                      const badgeTone =
                        r.status === 'VALID'
                          ? 'positive'
                          : r.status === 'DUPLICATE'
                            ? 'warning'
                            : 'negative';
                      const badgeLabel =
                        r.status === 'VALID'
                          ? 'VALID'
                          : r.status === 'DUPLICATE'
                            ? 'DUPLIKAT'
                            : r.status === 'UNKNOWN_SYMBOL'
                              ? 'SIMBOL ASING'
                              : 'ERROR';
                      return (
                        <tr key={r.rowNumber} className="wt-table-row">
                          <td className="px-2 py-1.5 font-mono text-[var(--wt-muted)]">{r.rowNumber}</td>
                          <td className="px-2 py-1.5">
                            <StatusTextBadge label={badgeLabel} tone={badgeTone} />
                          </td>
                          <td className="px-2 py-1.5 font-mono tabular-nums">{r.txDate ?? '—'}</td>
                          <td className="px-2 py-1.5 font-mono font-semibold">{r.txType ?? '—'}</td>
                          <td className="px-2 py-1.5 font-mono font-semibold text-[var(--wt-blue)]">
                            {r.symbol ?? 'KAS RDN'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                            {r.units > 0 ? r.units.toLocaleString('id-ID') : '—'}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                            {formatIDR(r.price)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums text-[var(--wt-muted)]">
                            {formatIDR(r.feeAmount + r.taxAmount)}
                          </td>
                          <td className="px-2 py-1.5 max-w-[200px] truncate text-[var(--wt-muted)]" title={r.errorReason ?? r.notes ?? ''}>
                            {r.errorReason ? (
                              <span className="text-[var(--wt-negative)]">{r.errorReason}</span>
                            ) : (
                              r.notes ?? '—'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {submitError && (
            <div className="rounded-lg border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/10 px-3 py-2 text-[11.5px] text-[var(--wt-negative)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[var(--wt-surface)]/80">
          <div className="text-[11px] text-[var(--wt-muted)]">
            Validasi kronologis ledger otomatis memastikan tidak ada overselling saham saat batch disimpan.
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="wt-btn-secondary !h-8 !px-3">
              Tutup
            </button>
            <button
              type="button"
              disabled={submitting || rowsReadyToImport.length === 0}
              onClick={() => void handleCommitImport()}
              className="wt-btn-primary !h-8 !px-3.5 inline-flex items-center gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Memvalidasi &amp; Menyimpan...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Impor {rowsReadyToImport.length} Transaksi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
