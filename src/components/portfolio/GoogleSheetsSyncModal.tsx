import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Copy,
  Check,
  Download,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
  Plus,
  AlertTriangle,
  Eye,
  LogOut,
  X,
  ArrowDownUp,
  Clock,
  Upload,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import {
  clearCachedDriveAccessToken,
  getCachedDriveAccessToken,
  googleDriveSignIn,
  initGoogleDriveAuth,
} from '../../lib/firebase.ts';
import {
  SheetsAuthExpiredError,
  buildPortfolioSheetData,
  createPortfolioGoogleSpreadsheet,
  extractSpreadsheetId,
  inspectGoogleSpreadsheet,
  parsePortfolioTransactionsFromSheetRows,
  readGoogleSheetRowsForImport,
  readGoogleSheetTabPreview,
  syncAllPortfolioTabsToSheet,
  syncPortfolioToExistingSheet,
  type SheetTransactionParseResult,
  type SpreadsheetInspection,
} from '../../lib/googleSheetsSync.ts';
import {
  readGoogleSheetsAutoSyncConfig,
  writeGoogleSheetsAutoSyncConfig,
  type GoogleSheetsAutoSyncConfig,
  type GoogleSheetsAutoSyncDirection,
  type GoogleSheetsAutoSyncInterval,
} from '../../lib/googleSheetsAutoSync.ts';

interface GoogleSheetsSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHEET_URL_STORAGE_KEY = 'wt_google_sheet_url_v1';

export const GoogleSheetsSyncModal: React.FC<GoogleSheetsSyncModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { activePortfolio, addTransaction, notify } = useTerminal();
  const [sheetUrl, setSheetUrl] = useState(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(SHEET_URL_STORAGE_KEY) || '';
  });
  const [copied, setCopied] = useState(false);

  // Google Sheets OAuth & API state (token held strictly in memory)
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(() => getCachedDriveAccessToken());
  const [workspaceEmail, setWorkspaceEmail] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [busyAction, setBusyAction] = useState<
    'create' | 'inspect' | 'preview' | 'update' | 'pullPreview' | 'importTx' | 'pushAll' | null
  >(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<SpreadsheetInspection | null>(null);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [previewRows, setPreviewRows] = useState<string[][] | null>(null);
  const [pullDiff, setPullDiff] = useState<SheetTransactionParseResult | null>(null);
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);
  const [autoSyncConfig, setAutoSyncConfig] = useState<GoogleSheetsAutoSyncConfig>(() =>
    readGoogleSheetsAutoSyncConfig()
  );

  useEffect(() => {
    if (!isOpen) return;
    const unsub = initGoogleDriveAuth(
      (user, token) => {
        setWorkspaceEmail(user.email || user.displayName || 'Akun Google');
        setWorkspaceToken(token);
      },
      (user) => {
        setWorkspaceEmail(user ? user.email || user.displayName || null : null);
        setWorkspaceToken(null);
      }
    );
    return unsub;
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmOverwriteOpen) setConfirmOverwriteOpen(false);
        else onClose();
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose, confirmOverwriteOpen]);

  const sheetData = useMemo(() => {
    if (!activePortfolio) return null;
    return buildPortfolioSheetData(activePortfolio);
  }, [activePortfolio]);

  const tsvText = useMemo(() => {
    if (!sheetData) return '';
    return sheetData.holdingRows.map((r) => r.join('\t')).join('\n');
  }, [sheetData]);

  const csvText = useMemo(() => {
    if (!sheetData) return '';
    return sheetData.holdingRows
      .map((r) => r.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
      .join('\n');
  }, [sheetData]);

  const handleSaveSheetUrl = (val: string) => {
    setSheetUrl(val);
    setInspection(null);
    setPreviewRows(null);
    setPullDiff(null);
    setConfirmOverwriteOpen(false);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SHEET_URL_STORAGE_KEY, val);
    }
    const sid = extractSpreadsheetId(val);
    if (sid) {
      setAutoSyncConfig(writeGoogleSheetsAutoSyncConfig({ spreadsheetId: sid }));
    }
  };

  const updateAutoSync = (patch: Partial<GoogleSheetsAutoSyncConfig>) => {
    setAutoSyncConfig(writeGoogleSheetsAutoSyncConfig(patch));
  };

  const handleGoogleSheetsSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleDriveSignIn();
      setWorkspaceToken(res.accessToken);
      setWorkspaceEmail(res.user.email || res.user.displayName || 'Akun Google');
      notify('success', 'Google Sheets API terhubung dengan izin pengguna.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan Google Sheets.';
      setAuthError(msg);
      notify('error', msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleApiError = (err: unknown, fallback: string) => {
    if (err instanceof SheetsAuthExpiredError) {
      clearCachedDriveAccessToken();
      setWorkspaceToken(null);
      setAuthError(err.message);
      notify('error', err.message);
      return;
    }
    const msg = err instanceof Error ? err.message : fallback;
    setAuthError(msg);
    notify('error', msg);
  };

  const handleCreateSpreadsheet = async () => {
    if (!workspaceToken || !activePortfolio) return;
    setBusyAction('create');
    setAuthError(null);
    try {
      const created = await createPortfolioGoogleSpreadsheet(workspaceToken, activePortfolio);
      handleSaveSheetUrl(created.spreadsheetUrl);
      const inspected = await inspectGoogleSpreadsheet(workspaceToken, created.spreadsheetId);
      setInspection(inspected);
      const txTab = inspected.sheets.find((s) => s.title.toLowerCase().includes('transak'))?.title;
      setSelectedTab(txTab ?? inspected.sheets[0]?.title ?? 'Ringkasan');
      updateAutoSync({
        spreadsheetId: inspected.spreadsheetId,
        spreadsheetTitle: inspected.title,
        pullTabTitle: txTab ?? 'Transaksi',
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedCells: created.updatedCells,
        lastError: null,
      });
      notify(
        'success',
        `Spreadsheet "${created.title}" berhasil dibuat & disinkronkan (${created.updatedCells} sel).`
      );
    } catch (err) {
      handleApiError(err, 'Gagal membuat Google Spreadsheet baru.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleInspectSheet = async () => {
    if (!workspaceToken) return;
    const spreadsheetId = extractSpreadsheetId(sheetUrl);
    if (!spreadsheetId) {
      setAuthError('Masukkan URL atau ID Google Spreadsheet yang valid terlebih dahulu.');
      return;
    }
    setBusyAction('inspect');
    setAuthError(null);
    setPreviewRows(null);
    setPullDiff(null);
    try {
      const meta = await inspectGoogleSpreadsheet(workspaceToken, spreadsheetId);
      setInspection(meta);
      const txTab = meta.sheets.find((s) => s.title.toLowerCase().includes('transak'))?.title;
      setSelectedTab(txTab ?? meta.sheets[0]?.title ?? '');
      updateAutoSync({
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
        pullTabTitle: txTab ?? meta.sheets[0]?.title ?? 'Transaksi',
      });
      notify('success', `Ditemukan ${meta.sheets.length} tab pada "${meta.title}".`);
    } catch (err) {
      handleApiError(err, 'Gagal membaca metadata Google Spreadsheet.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePreviewTab = async () => {
    if (!workspaceToken || !inspection || !selectedTab) return;
    setBusyAction('preview');
    setAuthError(null);
    try {
      const values = await readGoogleSheetTabPreview(workspaceToken, inspection.spreadsheetId, selectedTab);
      setPreviewRows(values);
    } catch (err) {
      handleApiError(err, 'Gagal membaca isi tab Google Sheets.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePreviewPullTransactions = async () => {
    if (!workspaceToken || !inspection || !selectedTab || !activePortfolio) return;
    setBusyAction('pullPreview');
    setAuthError(null);
    try {
      const rows = await readGoogleSheetRowsForImport(workspaceToken, inspection.spreadsheetId, selectedTab);
      const parsed = parsePortfolioTransactionsFromSheetRows(rows, activePortfolio.transactions);
      setPullDiff(parsed);
      setPreviewRows(rows.slice(0, 10));
      notify(
        'info',
        `Ditemukan ${parsed.newTransactions.length} transaksi baru dan ${parsed.duplicateCount} duplikat pada tab "${selectedTab}".`
      );
    } catch (err) {
      handleApiError(err, 'Gagal menganalisis baris transaksi dari Google Sheets.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmImportPull = async () => {
    if (!pullDiff || pullDiff.newTransactions.length === 0 || !activePortfolio) return;
    setBusyAction('importTx');
    setAuthError(null);
    let imported = 0;
    try {
      for (const tx of pullDiff.newTransactions) {
        await addTransaction({
          portfolioId: activePortfolio.id,
          symbol: tx.symbol,
          txType: tx.txType,
          txDate: tx.txDate,
          units: tx.units,
          price: tx.price,
          feeAmount: tx.feeAmount,
          taxAmount: tx.taxAmount,
          notes: tx.notes,
        });
        imported++;
      }
      updateAutoSync({
        lastSyncedAt: new Date().toISOString(),
        lastPullImportedCount: imported,
        lastError: null,
      });
      setPullDiff(null);
      notify('success', `${imported} transaksi baru berhasil ditarik dari Google Sheets ke portofolio.`);
    } catch (err) {
      handleApiError(err, `Baru ${imported} transaksi tersimpan sebelum terjadi galat.`);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushAllTabs = async () => {
    if (!workspaceToken || !inspection || !activePortfolio) return;
    setBusyAction('pushAll');
    setAuthError(null);
    try {
      const res = await syncAllPortfolioTabsToSheet(workspaceToken, inspection.spreadsheetId, activePortfolio);
      updateAutoSync({
        spreadsheetId: inspection.spreadsheetId,
        spreadsheetTitle: inspection.title,
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedCells: res.updatedCells,
        lastError: null,
      });
      notify('success', `3 tab (Ringkasan, Kepemilikan, Transaksi) disinkronkan (${res.updatedCells} sel).`);
    } catch (err) {
      handleApiError(err, 'Gagal menyinkronkan seluruh tab portofolio.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmedSyncToTab = async () => {
    if (!workspaceToken || !inspection || !selectedTab || !activePortfolio) return;
    setBusyAction('update');
    setAuthError(null);
    try {
      const result = await syncPortfolioToExistingSheet(
        workspaceToken,
        inspection.spreadsheetId,
        selectedTab,
        activePortfolio
      );
      setConfirmOverwriteOpen(false);
      updateAutoSync({
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedCells: result.updatedCells,
        lastError: null,
      });
      notify(
        'success',
        `Tab "${selectedTab}" pada "${inspection.title}" diperbarui (${result.updatedCells} sel).`
      );
      const values = await readGoogleSheetTabPreview(workspaceToken, inspection.spreadsheetId, selectedTab);
      setPreviewRows(values);
    } catch (err) {
      handleApiError(err, 'Gagal memperbarui tab Google Sheets.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(tsvText);
      setCopied(true);
      notify('success', 'Tabel portofolio disalin (TSV). Tempel langsung (Ctrl+V) ke Google Sheets.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      notify('error', 'Tidak dapat mengakses clipboard browser.');
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = (activePortfolio?.name || 'portofolio').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    a.download = `wealthrio-${safeName}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('success', 'File CSV portofolio berhasil diunduh untuk diimpor ke Google Sheets.');
  };

  if (!isOpen) return null;

  const targetHref = sheetUrl.trim().startsWith('https://') ? sheetUrl.trim() : 'https://sheets.new';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div
        data-testid="google-sheets-sync-modal"
        className="wt-glass rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
          aria-label="Tutup modal ekspor Google Sheets"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3 pr-8">
          <div className="w-10 h-10 rounded-xl bg-[var(--wt-positive)]/12 border border-[var(--wt-positive)]/35 flex items-center justify-center text-[var(--wt-positive)] shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-heading text-sm sm:text-base font-semibold text-[var(--wt-text)]">
              Sinkronisasi Langsung Google Sheets (OAuth)
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Buat spreadsheet baru, baca tab aktif, atau perbarui data portofolio langsung via Google Sheets API.
            </p>
          </div>
        </div>

        <div className="wt-bento-tile p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div>
            <div className="text-[10px] text-[var(--wt-muted)]">Portofolio Sumber</div>
            <div className="font-semibold text-[var(--wt-text)] truncate">{activePortfolio?.name ?? '—'}</div>
          </div>
          <div>
            <div className="text-[10px] text-[var(--wt-muted)]">Total Nilai</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)]">
              {formatIDR(activePortfolio?.summary.totalValue ?? 0)}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[var(--wt-muted)]">Posisi Saham</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)]">
              {sheetData?.previewSummary.holdingsCount ?? 0} emiten
            </div>
          </div>
          <div>
            <div className="text-[10px] text-[var(--wt-muted)]">Transaksi Tercatat</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)]">
              {sheetData?.previewSummary.txCount ?? 0} baris
            </div>
          </div>
        </div>

        {!workspaceToken ? (
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 p-4 space-y-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[var(--wt-text)]">
                Hubungkan Akun Google untuk Sinkronisasi Spreadsheet Langsung
              </div>
              <p className="text-[11px] text-[var(--wt-muted)] leading-relaxed">
                Dengan izin Anda, WealthRio dapat membuat workbook Google Sheets berisi tab Ringkasan, Kepemilikan, dan Transaksi, serta membaca atau memperbarui tab pilihan Anda langsung dari browser (token hanya disimpan di memori sesi).
              </p>
            </div>

            {authError && (
              <div className="rounded-lg border border-[var(--wt-negative)]/35 bg-[var(--wt-negative)]/10 p-2.5 text-[11px] text-[var(--wt-negative)]">
                {authError}
              </div>
            )}

            <button
              type="button"
              data-testid="google-sheets-signin-button"
              disabled={signingIn}
              onClick={() => void handleGoogleSheetsSignIn()}
              className="gsi-material-button inline-flex items-center gap-2.5 px-4 h-10 rounded-lg border border-[var(--wt-border)] bg-white text-slate-800 hover:bg-slate-50 font-medium text-xs shadow-sm transition-colors disabled:opacity-60"
            >
              <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{signingIn ? 'Menghubungkan Google Sheets...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--wt-positive)]/35 bg-[var(--wt-elevated)]/55 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <ShieldCheck className="w-4 h-4 text-[var(--wt-positive)] shrink-0" />
                <span className="font-semibold text-[var(--wt-text)]">
                  Terhubung: {workspaceEmail || 'Google Workspace'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyAction !== null || !activePortfolio}
                  onClick={() => void handleCreateSpreadsheet()}
                  className="wt-btn-primary !h-7 !px-2.5 !text-[11px]"
                >
                  {busyAction === 'create' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  <span>Buat Spreadsheet Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearCachedDriveAccessToken();
                    setWorkspaceToken(null);
                  }}
                  className="wt-btn-secondary !h-7 !px-2 !text-[10.5px]"
                  title="Putuskan sesi token Google Sheets"
                >
                  <LogOut className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[var(--wt-muted)]">
                Tautan atau ID Google Spreadsheet Target
              </label>
              <div className="flex flex-col sm:flex-row gap-1.5">
                <input
                  type="url"
                  value={sheetUrl}
                  onChange={(e) => handleSaveSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="wt-input !h-8 !px-2.5 !text-xs font-mono flex-1"
                />
                <button
                  type="button"
                  disabled={busyAction !== null || !extractSpreadsheetId(sheetUrl)}
                  onClick={() => void handleInspectSheet()}
                  className="wt-btn-secondary !h-8 !px-3 !text-[11px] shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${busyAction === 'inspect' ? 'animate-spin' : ''}`} />
                  <span>Muat Tab Sheet</span>
                </button>
              </div>
            </div>

            {authError && (
              <div className="rounded-lg border border-[var(--wt-negative)]/35 bg-[var(--wt-negative)]/10 p-2 text-[11px] text-[var(--wt-negative)]">
                {authError}
              </div>
            )}

            {inspection && (
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] p-2.5 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[var(--wt-text)]">{inspection.title}</div>
                    <div className="font-mono text-[10px] text-[var(--wt-muted)]">
                      {inspection.sheets.length} tab terdeteksi · ID {inspection.spreadsheetId.slice(0, 14)}…
                    </div>
                  </div>
                  <a
                    href={inspection.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] text-[var(--wt-blue-text)] hover:underline inline-flex items-center gap-1"
                  >
                    <span>Buka di Sheets</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={selectedTab}
                    onChange={(e) => {
                      setSelectedTab(e.target.value);
                      setPreviewRows(null);
                      setPullDiff(null);
                      setConfirmOverwriteOpen(false);
                    }}
                    className="wt-input !h-7 !py-0 !px-2 !text-[11px] min-w-[140px]"
                    aria-label="Pilih tab Google Sheets"
                  >
                    {inspection.sheets.map((s) => (
                      <option key={s.sheetId} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busyAction !== null || !selectedTab}
                    onClick={() => void handlePreviewTab()}
                    className="wt-btn-secondary !h-7 !px-2.5 !text-[11px]"
                  >
                    <Eye className="w-3 h-3" />
                    <span>{busyAction === 'preview' ? 'Membaca...' : 'Baca Isi Tab'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null || !selectedTab || !activePortfolio}
                    onClick={() => void handlePreviewPullTransactions()}
                    className="wt-btn-secondary !h-7 !px-2.5 !text-[11px]"
                  >
                    <ArrowDownUp className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>{busyAction === 'pullPreview' ? 'Memeriksa...' : 'Pratinjau Tarik Transaksi'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null || !selectedTab || !activePortfolio}
                    onClick={() => setConfirmOverwriteOpen(true)}
                    className="wt-btn-secondary !h-7 !px-2.5 !text-[11px]"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Perbarui Tab Ini</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null || !activePortfolio}
                    onClick={() => void handlePushAllTabs()}
                    className="wt-btn-primary !h-7 !px-2.5 !text-[11px]"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{busyAction === 'pushAll' ? 'Mengirim...' : 'Sinkronkan 3 Tab'}</span>
                  </button>
                </div>

                {pullDiff && (
                  <div className="rounded-lg border border-[var(--wt-blue)]/40 bg-[var(--wt-blue-soft)]/50 p-2.5 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <strong className="text-[var(--wt-text)]">
                          Pratinjau Tarik Dua Arah ({selectedTab}):
                        </strong>{' '}
                        <span className="font-mono font-semibold text-[var(--wt-positive)]">
                          {pullDiff.newTransactions.length} baru
                        </span>{' '}
                        · {pullDiff.duplicateCount} duplikat · {pullDiff.skippedCount} dilewati
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPullDiff(null)}
                          className="wt-btn-secondary !h-6.5 !px-2 !text-[10.5px]"
                        >
                          Tutup
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null || pullDiff.newTransactions.length === 0}
                          onClick={() => void handleConfirmImportPull()}
                          className="wt-btn-primary !h-6.5 !px-2.5 !text-[10.5px] disabled:opacity-45"
                        >
                          {busyAction === 'importTx'
                            ? 'Mengimpor...'
                            : `Impor ${pullDiff.newTransactions.length} Transaksi Baru`}
                        </button>
                      </div>
                    </div>
                    {pullDiff.errors.length > 0 && (
                      <div className="text-[10.5px] text-[var(--wt-warning)]">
                        Catatan baris dilewati: {pullDiff.errors.slice(0, 2).join(' ')}
                      </div>
                    )}
                  </div>
                )}

                {confirmOverwriteOpen && (
                  <div
                    role="alertdialog"
                    aria-label="Konfirmasi pembaruan Google Sheets"
                    className="rounded-lg border border-[var(--wt-warning)]/45 bg-[var(--wt-warning)]/10 p-2.5 space-y-2"
                  >
                    <div className="flex items-start gap-2 text-[11px] text-[var(--wt-text)]">
                      <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                      <div>
                        <strong>Konfirmasi Timpa Data Tab:</strong> Seluruh sel di tab{' '}
                        <span className="font-mono font-semibold">{selectedTab}</span> pada spreadsheet{' '}
                        <span className="font-semibold">{inspection.title}</span> akan diganti dengan snapshot terbaru portofolio{' '}
                        <span className="font-semibold">{activePortfolio?.name}</span>.
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmOverwriteOpen(false)}
                        className="wt-btn-secondary !h-7 !px-2.5 !text-[11px]"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleConfirmedSyncToTab()}
                        className="wt-btn-primary !h-7 !px-3 !text-[11px]"
                      >
                        {busyAction === 'update' ? 'Memperbarui...' : 'Konfirmasi Perbarui'}
                      </button>
                    </div>
                  </div>
                )}

                {previewRows !== null && (
                  <div className="overflow-x-auto max-h-40 border border-[var(--wt-border)] rounded-lg">
                    {previewRows.length === 0 ? (
                      <div className="p-3 text-[11px] text-[var(--wt-muted)] text-center">
                        Tab "{selectedTab}" saat ini kosong (tidak ada baris data).
                      </div>
                    ) : (
                      <table className="w-full text-[10.5px] font-mono tabular-nums border-collapse">
                        <tbody>
                          {previewRows.slice(0, 8).map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={rIdx === 0 ? 'bg-[var(--wt-elevated)] font-semibold' : 'border-t border-[var(--wt-border)]/60'}
                            >
                              {row.slice(0, 6).map((cell, cIdx) => (
                                <td key={cIdx} className="px-2 py-1 truncate max-w-[140px]">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Two-Way Scheduled Auto-Sync Settings (never stores OAuth tokens) */}
        <div
          data-testid="google-sheets-autosync-panel"
          className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-3 space-y-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
              <div>
                <div className="font-semibold text-[var(--wt-text)]">
                  Jadwal Sinkronisasi Otomatis (Dua Arah)
                </div>
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  Menarik transaksi baru dari tab &ldquo;{autoSyncConfig.pullTabTitle}&rdquo; lalu memperbarui 3 tab portofolio saat sesi Google aktif.
                </div>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-medium text-[var(--wt-text)]">
              <input
                type="checkbox"
                data-testid="sheets-autosync-toggle"
                checked={autoSyncConfig.enabled}
                onChange={(e) => updateAutoSync({ enabled: e.target.checked })}
              />
              <span>{autoSyncConfig.enabled ? 'Aktif' : 'Nonaktif'}</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10.5px] text-[var(--wt-muted)]">Interval Jadwal</span>
              <select
                value={autoSyncConfig.intervalMinutes}
                onChange={(e) =>
                  updateAutoSync({
                    intervalMinutes: Number(e.target.value) as GoogleSheetsAutoSyncInterval,
                  })
                }
                className="wt-select w-full !h-7.5 !text-[11px]"
              >
                <option value={5}>Setiap 5 Menit</option>
                <option value={15}>Setiap 15 Menit</option>
                <option value={30}>Setiap 30 Menit</option>
                <option value={60}>Setiap 60 Menit</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10.5px] text-[var(--wt-muted)]">Arah Sinkronisasi</span>
              <select
                value={autoSyncConfig.direction}
                onChange={(e) =>
                  updateAutoSync({
                    direction: e.target.value as GoogleSheetsAutoSyncDirection,
                  })
                }
                className="wt-select w-full !h-7.5 !text-[11px]"
              >
                <option value="TWO_WAY">Dua Arah (Tarik Transaksi + Push)</option>
                <option value="PUSH_ALL">Satu Arah (Push 3 Tab Saja)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10.5px] text-[var(--wt-muted)]">Tab Sumber Transaksi</span>
              <input
                type="text"
                value={autoSyncConfig.pullTabTitle}
                onChange={(e) => updateAutoSync({ pullTabTitle: e.target.value })}
                placeholder="Transaksi"
                className="wt-input w-full !h-7.5 !text-[11px]"
              />
            </label>
          </div>

          <div className="text-[10.5px] text-[var(--wt-muted)] flex flex-wrap items-center justify-between gap-2">
            <span>
              {autoSyncConfig.lastSyncedAt
                ? `Terakhir sinkron: ${new Date(autoSyncConfig.lastSyncedAt).toLocaleString('id-ID')} (${autoSyncConfig.lastPullImportedCount} ditarik, ${autoSyncConfig.lastUpdatedCells} sel)`
                : 'Belum ada sinkronisasi terjadwal pada sesi ini.'}
            </span>
            {autoSyncConfig.lastError && (
              <span className="text-[var(--wt-negative)]">{autoSyncConfig.lastError}</span>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--wt-border)] space-y-2">
          <div className="text-[11px] font-medium text-[var(--wt-muted)]">
            Ekspor Manual Cepat (Clipboard / CSV Offline)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void handleCopyTsv()}
              className="wt-btn-secondary !h-8 !text-xs justify-center"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin TSV' : 'Salin ke Clipboard'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="wt-btn-secondary !h-8 !text-xs justify-center"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>

            <a
              href={targetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="wt-btn-secondary !h-8 !text-xs justify-center flex items-center gap-1.5"
            >
              <span>Buka Sheets</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
