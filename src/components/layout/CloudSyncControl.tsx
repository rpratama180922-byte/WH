import React, { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, CloudUpload, LogIn, LogOut, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';

export function CloudSyncControl() {
  const {
    cloudUser,
    cloudAuthReady,
    cloudSyncEnabled,
    cloudSyncStatus,
    cloudSyncError,
    cloudLastSyncedAt,
    signInToCloud,
    signOutFromCloud,
    importLocalToCloud,
    refreshCloudData,
    portfolios,
    watchlists,
    theses,
    notes,
    portfolioAlertRules,
    screeners,
  } = useTerminal();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'login' | 'import' | 'refresh' | 'logout' | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const syncedTime = cloudLastSyncedAt
    ? new Date(cloudLastSyncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
    : null;

  const isSyncing = cloudSyncStatus === 'syncing' || busy === 'refresh' || busy === 'import';
  const hasError = cloudSyncStatus === 'error' && Boolean(cloudSyncError);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        data-testid="cloud-sync-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={cloudSyncEnabled ? 'Status Firestore Cloud Sync' : 'Masuk Google untuk Cloud Sync'}
        title={
          cloudSyncEnabled
            ? `Firestore Cloud Sync aktif (${cloudUser?.email ?? 'Google'})`
            : 'Aktifkan sinkronisasi cloud Firestore untuk portofolio, watchlist, dan jurnal'
        }
        className={`wt-btn-secondary !h-11 sm:!h-8 sm:!min-h-0 !px-2 sm:!px-2.5 gap-1.5 ${
          cloudSyncEnabled
            ? hasError
              ? '!border-[var(--wt-negative)]/40 text-[var(--wt-negative)]'
              : '!border-[var(--wt-positive)]/35 text-[var(--wt-positive)]'
            : ''
        }`}
      >
        {isSyncing ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : cloudSyncEnabled ? (
          hasError ? (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 shrink-0" />
          )
        ) : (
          <CloudOff className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
        )}
        <span className="hidden md:inline text-[11px] font-medium whitespace-nowrap">
          {cloudSyncEnabled ? (isSyncing ? 'Sync...' : 'Firestore') : 'Cloud Sync'}
        </span>
      </button>

      {open && (
        <div
          data-testid="cloud-sync-popover"
          className="absolute right-0 mt-2 w-[300px] sm:w-[320px] rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xl z-50 p-3 space-y-3 text-xs"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--wt-border)]">
            <div className="min-w-0">
              <div className="font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                {cloudSyncEnabled ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                )}
                <span>{cloudSyncEnabled ? 'Firestore Cloud Sync' : 'Sinkronisasi Cloud (Opsional)'}</span>
              </div>
              <p className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-relaxed">
                {cloudSyncEnabled
                  ? `Tersimpan privat di akun Google Anda${syncedTime ? ` · terakhir ${syncedTime}` : ''}.`
                  : 'Masuk dengan Google untuk menyimpan portofolio, watchlist, aturan alert, screener, jurnal, dan pengaturan ke Firestore.'}
              </p>
            </div>
          </div>

          {!cloudAuthReady ? (
            <div className="flex items-center gap-2 text-[11px] text-[var(--wt-muted)] py-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Memeriksa sesi Google...
            </div>
          ) : cloudSyncEnabled && cloudUser ? (
            <>
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 p-2.5 space-y-1.5">
                <div className="font-medium text-[var(--wt-text)] truncate">
                  {cloudUser.displayName || 'Akun Google'}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--wt-muted)] truncate">
                  {cloudUser.email}
                </div>
                <div className="grid grid-cols-3 gap-1.5 pt-1.5 border-t border-[var(--wt-border)] text-center font-mono tabular-nums">
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">{portfolios.length}</div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Portofolio</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">
                      {watchlists.reduce((sum, w) => sum + w.items.length, 0)}
                    </div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Watchlist</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">{portfolioAlertRules.length}</div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Alert Rule</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">{screeners.length}</div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Screener</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">{theses.length}</div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Tesis</div>
                  </div>
                  <div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)]">{notes.length}</div>
                    <div className="text-[9.5px] text-[var(--wt-muted)]">Catatan</div>
                  </div>
                </div>
              </div>

              {hasError && (
                <div className="rounded-lg border border-[var(--wt-negative)]/35 bg-[var(--wt-negative)]/10 p-2 text-[11px] text-[var(--wt-negative)] leading-snug">
                  {cloudSyncError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={async () => {
                    setBusy('refresh');
                    try {
                      await refreshCloudData();
                    } finally {
                      setBusy(null);
                    }
                  }}
                  className="wt-btn-secondary !h-8 text-[11px] justify-center"
                >
                  <RefreshCw className={`w-3 h-3 ${busy === 'refresh' ? 'animate-spin' : ''}`} />
                  Muat Ulang
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={async () => {
                    setBusy('import');
                    try {
                      await importLocalToCloud();
                    } finally {
                      setBusy(null);
                    }
                  }}
                  className="wt-btn-secondary !h-8 text-[11px] justify-center"
                >
                  <CloudUpload className="w-3 h-3" />
                  {busy === 'import' ? 'Mengimpor...' : 'Impor Lokal'}
                </button>
              </div>

              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy('logout');
                  try {
                    await signOutFromCloud();
                    setOpen(false);
                  } finally {
                    setBusy(null);
                  }
                }}
                className="w-full wt-btn-secondary !h-8 text-[11px] justify-center text-[var(--wt-muted)] hover:text-[var(--wt-negative)]"
              >
                <LogOut className="w-3 h-3" />
                Keluar &amp; Kembali ke Mode Lokal
              </button>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 p-2.5 text-[11px] text-[var(--wt-muted)] leading-relaxed">
                Saat ini portofolio, watchlist, aturan alert, screener, jurnal, dan pengaturan menggunakan mode <strong className="text-[var(--wt-text)]">In-Memory lokal</strong>. Masuk Google untuk mengaktifkan persistensi Firestore lintas sesi.
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy('login');
                  try {
                    await signInToCloud();
                    setOpen(false);
                  } finally {
                    setBusy(null);
                  }
                }}
                className="w-full wt-btn-primary !h-9 text-xs justify-center"
              >
                <LogIn className="w-3.5 h-3.5" />
                {busy === 'login' ? 'Membuka Google...' : 'Masuk dengan Google'}
              </button>
              <p className="text-[10px] text-[var(--wt-muted)] text-center leading-snug">
                Portofolio, watchlist, aturan alert, screener, jurnal, dan pengaturan disinkronkan ke Firestore (backtest tetap lokal).
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
