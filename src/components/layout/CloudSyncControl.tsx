import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  CloudUpload,
  LogIn,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Unlock,
  KeyRound,
  Download,
  Upload,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import type { VaultBackupInspection } from '../../lib/offlineStorage.ts';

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
    offlineVault,
    offlineSyncing,
    syncOfflineVaultNow,
    downloadEncryptedOfflineBackup,
    setOfflineVaultPassphrase,
    unlockOfflineVaultPassphrase,
    inspectOfflineVaultBackup,
    restoreOfflineVaultFromFile,
    notify,
  } = useTerminal();

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'login' | 'import' | 'refresh' | 'logout' | 'vault' | 'pass' | 'restore' | null>(null);
  const [showPassEditor, setShowPassEditor] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [pendingRestoreRaw, setPendingRestoreRaw] = useState<string | null>(null);
  const [pendingRestoreInfo, setPendingRestoreInfo] = useState<VaultBackupInspection | null>(null);
  const [restorePassInput, setRestorePassInput] = useState('');
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
  const vaultSyncedTime = offlineVault.lastSyncedAt
    ? new Date(offlineVault.lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const isSyncing =
    cloudSyncStatus === 'syncing' || busy === 'refresh' || busy === 'import' || busy === 'restore' || offlineSyncing;
  const hasError = cloudSyncStatus === 'error' && Boolean(cloudSyncError);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError(null);
    try {
      const text = await file.text();
      const info = inspectOfflineVaultBackup(text);
      if (!info.valid) {
        notify('error', 'File yang dipilih bukan cadangan .wtvault.json WealthRio yang valid.');
        return;
      }
      if (info.keyDerivation === 'PBKDF2') {
        setPendingRestoreRaw(text);
        setPendingRestoreInfo(info);
        setRestorePassInput('');
        return;
      }
      setBusy('restore');
      try {
        await restoreOfflineVaultFromFile(text);
        setPendingRestoreRaw(null);
        setPendingRestoreInfo(null);
      } finally {
        setBusy(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file .wtvault.json.';
      setRestoreError(msg);
      notify('error', msg);
    }
  };

  const handleConfirmPassphraseRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRestoreRaw) return;
    setRestoreError(null);
    setBusy('restore');
    try {
      await restoreOfflineVaultFromFile(pendingRestoreRaw, restorePassInput);
      setPendingRestoreRaw(null);
      setPendingRestoreInfo(null);
      setRestorePassInput('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kata sandi salah atau gagal memulihkan file vault.';
      setRestoreError(msg);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        data-testid="cloud-sync-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={cloudSyncEnabled ? 'Status Cloud & Vault Terenkripsi' : 'Status Sinkronisasi & Brankas Offline'}
        title={
          cloudSyncEnabled
            ? `Firestore Cloud Sync & Vault Offline ${offlineVault.algorithm} aktif (${cloudUser?.email ?? 'Google'})`
            : `Brankas Offline ${offlineVault.algorithm}${offlineVault.passphraseProtected ? ' (PBKDF2)' : ''} aktif otomatis · Klik untuk sinkronisasi cloud`
        }
        className={`wt-btn-secondary !h-9 sm:!h-7 sm:!min-h-0 !px-2 gap-1 ${
          cloudSyncEnabled
            ? hasError
              ? '!border-[var(--wt-negative)]/40 text-[var(--wt-negative)]'
              : '!border-[var(--wt-positive)]/35 text-[var(--wt-positive)]'
            : offlineVault.awaitingPassphraseUnlock
              ? '!border-[var(--wt-warning)]/45 text-[var(--wt-warning)]'
              : offlineVault.lastSyncedAt
                ? '!border-[var(--wt-blue-text)]/35'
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
        <span className="hidden xl:inline text-[10.5px] font-medium whitespace-nowrap">
          {cloudSyncEnabled
            ? isSyncing
              ? 'Sync...'
              : 'Firestore'
            : offlineVault.awaitingPassphraseUnlock
              ? 'Vault Terkunci'
              : offlineVault.lastSyncedAt
                ? offlineVault.passphraseProtected
                  ? 'Vault PBKDF2'
                  : 'Vault AES'
                : 'Cloud'}
        </span>
      </button>

      {open && (
        <div
          data-testid="cloud-sync-popover"
          className="absolute right-0 mt-2 w-[325px] sm:w-[360px] rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-xl z-50 p-3 space-y-3 text-xs"
        >
          <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--wt-border)]">
            <div className="min-w-0">
              <div className="font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
                {cloudSyncEnabled ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-[var(--wt-blue-text)] shrink-0" />
                )}
                <span>{cloudSyncEnabled ? 'Firestore Cloud Sync' : 'Sinkronisasi Cloud & Offline'}</span>
              </div>
              <p className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-relaxed">
                {cloudSyncEnabled
                  ? `Tersimpan privat di akun Google Anda${syncedTime ? ` · terakhir ${syncedTime}` : ''}.`
                  : 'Masuk Google untuk sinkronisasi awan lintas perangkat, sementara brankas offline terenkripsi aktif otomatis.'}
              </p>
            </div>
          </div>

          <div
            data-testid="offline-vault-card"
            className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 p-2.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <Lock className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0" />
                <span>Brankas Offline Terenkripsi</span>
              </div>
              <span className="px-1.5 py-0.5 rounded font-mono text-[9.5px] bg-[var(--wt-positive)]/15 text-[var(--wt-positive)] border border-[var(--wt-positive)]/30">
                {offlineVault.passphraseProtected ? 'PBKDF2 · AES-256' : offlineVault.algorithm}
              </span>
            </div>

            <div className="text-[10.5px] text-[var(--wt-muted)] leading-snug">
              {offlineVault.awaitingPassphraseUnlock ? (
                <span className="text-[var(--wt-warning)]">
                  Brankas terlindungi sandi. Masukkan sandi sesi ini untuk melanjutkan sinkronisasi otomatis.
                </span>
              ) : offlineVault.lastSyncedAt ? (
                <>
                  Auto-sync aktif ·{' '}
                  <span className="font-mono text-[var(--wt-text)]">{vaultSyncedTime}</span> ·{' '}
                  <span className="font-mono tabular-nums">
                    {offlineVault.portfolioCount} portofolio · {offlineVault.transactionCount} trx ·{' '}
                    {(offlineVault.payloadBytes / 1024).toFixed(1)} KB
                  </span>
                </>
              ) : (
                'Menunggu sinkronisasi otomatis pertama seluruh portofolio...'
              )}
            </div>

            {offlineVault.awaitingPassphraseUnlock && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy('pass');
                  try {
                    const ok = await unlockOfflineVaultPassphrase(unlockInput);
                    if (ok) setUnlockInput('');
                  } finally {
                    setBusy(null);
                  }
                }}
                className="flex items-center gap-1.5 pt-0.5"
              >
                <input
                  type="password"
                  value={unlockInput}
                  onChange={(e) => setUnlockInput(e.target.value)}
                  placeholder="Kata sandi vault..."
                  className="wt-input !h-7 !text-[11px] flex-1 min-w-0"
                  aria-label="Masukkan kata sandi brankas offline"
                />
                <button
                  type="submit"
                  disabled={busy !== null || !unlockInput.trim()}
                  className="wt-btn-primary !h-7 !px-2 !text-[10.5px] shrink-0"
                >
                  <Unlock className="w-3 h-3" />
                  <span>Buka</span>
                </button>
              </form>
            )}

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={busy !== null || offlineSyncing || offlineVault.awaitingPassphraseUnlock}
                onClick={async () => {
                  setBusy('vault');
                  try {
                    await syncOfflineVaultNow();
                  } finally {
                    setBusy(null);
                  }
                }}
                className="wt-btn-secondary !h-7 !px-1.5 !text-[10px] justify-center disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 shrink-0 ${busy === 'vault' || offlineSyncing ? 'animate-spin' : ''}`} />
                <span className="truncate">Sync</span>
              </button>
              <button
                type="button"
                disabled={!offlineVault.lastSyncedAt}
                onClick={downloadEncryptedOfflineBackup}
                className="wt-btn-secondary !h-7 !px-1.5 !text-[10px] justify-center disabled:opacity-50"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span className="truncate">Unduh</span>
              </button>
              <button
                type="button"
                disabled={busy !== null}
                data-testid="restore-vault-file-trigger"
                onClick={() => fileInputRef.current?.click()}
                className="wt-btn-secondary !h-7 !px-1.5 !text-[10px] justify-center disabled:opacity-50"
              >
                <Upload className="w-3 h-3 shrink-0" />
                <span className="truncate">Pulihkan</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.wtvault,.wtvault.json"
                className="hidden"
                onChange={handleFilePicked}
              />
            </div>

            {pendingRestoreRaw && pendingRestoreInfo && (
              <form
                onSubmit={handleConfirmPassphraseRestore}
                data-testid="vault-restore-passphrase-form"
                className="rounded-lg border border-[var(--wt-blue-text)]/35 bg-[var(--wt-surface)] p-2 space-y-1.5"
              >
                <div className="text-[10.5px] font-medium text-[var(--wt-text)]">
                  Pulihkan Vault Terkunci ({pendingRestoreInfo.portfolioCount} portofolio · {pendingRestoreInfo.transactionCount} trx)
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="password"
                    value={restorePassInput}
                    onChange={(e) => setRestorePassInput(e.target.value)}
                    placeholder="Masukkan sandi file .wtvault..."
                    className="wt-input !h-7 !text-[11px] flex-1 min-w-0"
                    autoFocus
                  />
                  <button
                    type="submit"
                    disabled={busy !== null || !restorePassInput.trim()}
                    className="wt-btn-primary !h-7 !px-2 !text-[10.5px] shrink-0"
                  >
                    {busy === 'restore' ? 'Memulihkan...' : 'Pulihkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingRestoreRaw(null);
                      setPendingRestoreInfo(null);
                      setRestoreError(null);
                    }}
                    className="wt-btn-secondary !h-7 !px-2 !text-[10.5px]"
                  >
                    Batal
                  </button>
                </div>
                {restoreError && <div className="text-[10px] text-[var(--wt-negative)]">{restoreError}</div>}
              </form>
            )}

            <div className="pt-1 border-t border-[var(--wt-border)]/70">
              {!showPassEditor ? (
                <button
                  type="button"
                  data-testid="vault-passphrase-toggle"
                  onClick={() => setShowPassEditor(true)}
                  className="w-full flex items-center justify-between text-[10.5px] text-[var(--wt-muted)] hover:text-[var(--wt-text)] py-0.5"
                >
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="w-3 h-3 text-[var(--wt-blue-text)]" />
                    <span>
                      {offlineVault.passphraseProtected
                        ? 'Ubah / Hapus Sandi Vault (PBKDF2)'
                        : 'Tambahkan Sandi Enkripsi Vault'}
                    </span>
                  </span>
                  <span className="font-mono text-[9.5px] text-[var(--wt-blue-text)]">Atur</span>
                </button>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setBusy('pass');
                    try {
                      await setOfflineVaultPassphrase(passInput);
                      setPassInput('');
                      setShowPassEditor(false);
                    } finally {
                      setBusy(null);
                    }
                  }}
                  className="space-y-1.5 pt-0.5"
                >
                  <input
                    type="password"
                    value={passInput}
                    onChange={(e) => setPassInput(e.target.value)}
                    placeholder="Sandi baru min. 6 karakter..."
                    className="wt-input !h-7 !text-[11px] w-full"
                    aria-label="Sandi enkripsi vault baru"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="submit"
                      disabled={busy !== null || passInput.trim().length < 6}
                      className="wt-btn-primary !h-7 !px-2 !text-[10.5px] flex-1 justify-center disabled:opacity-50"
                    >
                      Simpan Sandi
                    </button>
                    {offlineVault.passphraseProtected && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={async () => {
                          setBusy('pass');
                          try {
                            await setOfflineVaultPassphrase(null);
                            setPassInput('');
                            setShowPassEditor(false);
                          } finally {
                            setBusy(null);
                          }
                        }}
                        className="wt-btn-secondary !h-7 !px-2 !text-[10.5px] text-[var(--wt-negative)]"
                      >
                        Hapus Sandi
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowPassEditor(false);
                        setPassInput('');
                      }}
                      className="wt-btn-secondary !h-7 !px-2 !text-[10.5px]"
                    >
                      Tutup
                    </button>
                  </div>
                </form>
              )}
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
            <div className="space-y-2">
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
                {busy === 'login' ? 'Membuka Google...' : 'Masuk Google Cloud Sync'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
