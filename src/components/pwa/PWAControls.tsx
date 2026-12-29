import React, { useState } from 'react';
import { Download, Share, PlusSquare, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall.ts';
import { useOnlineStatus } from '../../hooks/useOnlineStatus.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        data-testid="pwa-install-button"
        onClick={() => void install()}
        aria-label="Instal aplikasi web WealthRio"
        title="Instal WealthRio sebagai Aplikasi Web (PWA)"
        className="wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-auto sm:!px-2 sm:!min-h-0 gap-1 border-[var(--wt-blue)]/40 text-[var(--wt-blue-text)] hover:border-[var(--wt-blue)]"
      >
        <Download className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
        <span className="hidden xl:inline text-[11px] font-medium whitespace-nowrap">
          Instal App
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          data-testid="pwa-ios-install-button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Cara instal WealthRio di iPhone atau iPad"
          title="Tambahkan ke Layar Utama (iOS)"
          className="wt-btn-secondary !h-9 !w-9 sm:!h-7 sm:!w-auto sm:!px-2 sm:!min-h-0 gap-1"
        >
          <Download className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
          <span className="hidden xl:inline text-[11px] font-medium whitespace-nowrap">
            Instal iOS
          </span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-ios-guide-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-xl wt-glass-strong border border-[var(--wt-border-strong)] p-5 shadow-2xl space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3
                    id="pwa-ios-guide-title"
                    className="font-heading text-sm font-semibold text-[var(--wt-text)]"
                  >
                    Instal WealthRio di iPhone / iPad
                  </h3>
                  <p className="text-[11px] text-[var(--wt-muted)] mt-0.5">
                    Pasang langsung di Layar Utama Safari untuk mode layar penuh &amp; akses offline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan instalasi"
                  className="text-[var(--wt-muted)] hover:text-[var(--wt-text)] p-1 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-2 text-[11.5px] text-[var(--wt-text)] bg-[var(--wt-elevated)]/70 rounded-lg p-3 border border-[var(--wt-border)]">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                  <span>
                    1. Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <PlusSquare className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                  <span>
                    2. Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="wt-btn-primary w-full justify-center !h-8 text-xs"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-offline-indicator"
      className="print:hidden fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] lg:bottom-4 left-2 sm:left-4 z-50 flex items-center gap-2 rounded-lg border border-[var(--wt-warning)]/40 bg-[var(--wt-surface)]/95 backdrop-blur-md px-3 py-1.5 text-[11px] font-medium text-[var(--wt-text)] shadow-xl"
    >
      <WifiOff className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0" />
      <span>Mode Offline — Data &amp; aset tersimpan tetap aktif</span>
    </div>
  );
};
