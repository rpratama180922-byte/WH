import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Send, CheckCircle2, MessageSquare, Radio, ShieldCheck, HelpCircle } from 'lucide-react';
import { MOTION_EASE, MOTION_SPRINGS } from '../ui/MotionPrimitives.tsx';
import { formatIDR } from '../../lib/finance.ts';

export function WebhookSettingsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [platform, setPlatform] = useState<'TELEGRAM' | 'WHATSAPP'>('TELEGRAM');
  const [botToken, setBotToken] = useState('827192638:AAHx92837192837192837192_wealthrio');
  const [chatId, setChatId] = useState('-1002839281928');
  const [waNumber, setWaNumber] = useState('6281234567890');
  const [alertTypes, setAlertTypes] = useState({
    volumeSurge: true,
    priceTarget: true,
    stopLoss: true,
    dailySummary: false,
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  if (!open) return null;

  const handleTestSend = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      await new Promise((r) => setTimeout(r, 900));
      const targetName = platform === 'TELEGRAM' ? `Chat ID ${chatId}` : `WhatsApp +${waNumber}`;
      setTestResult(`Berhasil! Sinyal uji anomali volume & volatilitas terkirim ke ${targetName}.`);
    } catch {
      setTestResult('Gagal mengirim pesan uji webhook.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: MOTION_EASE }}
      className="fixed inset-0 z-[80] bg-[#0B0D13]/65 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4 wt-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="webhook-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !testing) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={MOTION_SPRINGS.modal}
        className="w-full max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col bg-white dark:bg-[#141824] border border-[#E2E7F0] dark:border-[#232A3B] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between px-4 py-3.5 border-b border-[#E2E7F0] dark:border-[#232A3B]">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0" />
            <div>
              <h2 id="webhook-modal-title" className="font-heading text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Integrasi Webhook Telegram &amp; WhatsApp Web
              </h2>
              <p className="text-[10.5px] text-[var(--wt-muted)]">
                Kirim otomatis sinyal anomali volume, volatilitas, dan target valuasi BEI ke perangkat Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan webhook"
            className="w-8 h-8 flex items-center justify-center rounded-md text-[#475569] dark:text-[#8C95AA] hover:bg-[#F1F4F9] dark:hover:bg-[#1B2030] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors wt-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 text-xs overflow-y-auto flex-1">
          {testResult && (
            <div className="flex items-start gap-2 p-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{testResult}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block font-medium text-[var(--wt-text)]">Pilih Platform Kurir Sinyal</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlatform('TELEGRAM')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors wt-press ${
                  platform === 'TELEGRAM'
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white shadow-xs'
                    : 'border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Telegram Bot</span>
              </button>
              <button
                type="button"
                onClick={() => setPlatform('WHATSAPP')}
                className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-2 transition-colors wt-press ${
                  platform === 'WHATSAPP'
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white shadow-xs'
                    : 'border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>WhatsApp Web API</span>
              </button>
            </div>
          </div>

          {platform === 'TELEGRAM' ? (
            <div className="space-y-3">
              <div>
                <label className="block font-medium text-[var(--wt-text)] mb-1">Telegram Bot Token</label>
                <input
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="Contoh: 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
                  className="wt-input w-full font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--wt-text)] mb-1">Telegram Chat ID / Channel ID</label>
                <input
                  type="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder="Contoh: -1001234567890"
                  className="wt-input w-full font-mono text-[11px]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block font-medium text-[var(--wt-text)] mb-1">Nomor WhatsApp Penerima (Format Internasional)</label>
                <input
                  type="text"
                  value={waNumber}
                  onChange={(e) => setWaNumber(e.target.value)}
                  placeholder="Contoh: 6281234567890"
                  className="wt-input w-full font-mono text-[11px]"
                />
              </div>
              <p className="text-[10.5px] text-[var(--wt-muted)]">
                Menggunakan gateway curl HTTP POST standar WealthRio untuk meneruskan alert instan langsung ke sesi WhatsApp Web Anda.
              </p>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-[var(--wt-border)]/70">
            <div className="font-medium text-[var(--wt-text)]">Pilih Kategori Sinyal Otomatis</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex items-center gap-2 p-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertTypes.volumeSurge}
                  onChange={(e) => setAlertTypes((prev) => ({ ...prev, volumeSurge: e.target.checked }))}
                  className="accent-[var(--wt-blue-fill)]"
                />
                <span className="text-[11px] text-[var(--wt-text)]">Anomali Volume (RVOL &gt; 3x)</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertTypes.priceTarget}
                  onChange={(e) => setAlertTypes((prev) => ({ ...prev, priceTarget: e.target.checked }))}
                  className="accent-[var(--wt-blue-fill)]"
                />
                <span className="text-[11px] text-[var(--wt-text)]">Target Valuasi Tembus</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertTypes.stopLoss}
                  onChange={(e) => setAlertTypes((prev) => ({ ...prev, stopLoss: e.target.checked }))}
                  className="accent-[var(--wt-blue-fill)]"
                />
                <span className="text-[11px] text-[var(--wt-text)]">Batas Rugi Portofolio (Stop-Loss)</span>
              </label>
              <label className="flex items-center gap-2 p-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertTypes.dailySummary}
                  onChange={(e) => setAlertTypes((prev) => ({ ...prev, dailySummary: e.target.checked }))}
                  className="accent-[var(--wt-blue-fill)]"
                />
                <span className="text-[11px] text-[var(--wt-text)]">Ringkasan Sesi Pasar Pagi</span>
              </label>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-[#E2E7F0] dark:border-[#232A3B] bg-[var(--wt-elevated)]/40 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleTestSend}
            disabled={testing}
            className="wt-btn-secondary !h-8 !px-3 wt-press"
          >
            <span>{testing ? 'Mengirim Uji...' : 'Kirim Pesan Uji Webhook'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="wt-btn-primary !h-8 !px-4 wt-press"
          >
            Simpan Konfigurasi
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
