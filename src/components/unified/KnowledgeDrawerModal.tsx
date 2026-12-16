import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, BookOpen, FlaskConical, ShieldCheck, Layers, ArrowUpRight, Cpu } from 'lucide-react';
import { UNIFIED_MODULES, SHARED_CORE_SERVICES } from '../../lib/core/platformArchitecture.ts';
import { SEMANTIC_LEGEND_LIST } from '../../lib/designTokens.ts';
import { LegendShapeMarker } from '../ui/SemanticLegend.tsx';

type DrawerTab = 'architecture' | 'provenance' | 'learning';

export function KnowledgeDrawerModal({
  open,
  onClose,
  activeModuleId,
}: {
  open: boolean;
  onClose: () => void;
  activeModuleId?: string;
}) {
  const [tab, setTab] = useState<DrawerTab>('architecture');

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Pengetahuan dan Metodologi WealthRio"
    >
      <div className="wt-glass border border-[var(--wt-border)] rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[var(--wt-border)] bg-[var(--wt-surface)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--wt-blue-text)]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Knowledge &amp; Methodology Center</span>
            </div>
            <h2 className="font-heading text-base sm:text-lg font-semibold text-[var(--wt-text)] truncate">
              Arsitektur {UNIFIED_MODULES.length} Modul, 12 Layanan Inti &amp; Standar Provenance Data
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
            aria-label="Tutup panel pengetahuan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 sm:px-6 py-2.5 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/50 overflow-x-auto no-scrollbar">
          {[
            { id: 'architecture' as const, label: `${UNIFIED_MODULES.length} Modul & 12 Core Services`, icon: Layers },
            { id: 'provenance' as const, label: 'Legenda Provenance & Simbol', icon: ShieldCheck },
            { id: 'learning' as const, label: 'Buku Ajar & Lab Akademik', icon: FlaskConical },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--wt-blue-fill)] text-white shadow-sm'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {tab === 'architecture' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {UNIFIED_MODULES.map((m) => {
                  const isCurrent = m.id === activeModuleId;
                  return (
                    <Link
                      key={m.id}
                      to={m.basePath}
                      onClick={onClose}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col gap-1.5 ${
                        isCurrent
                          ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10'
                          : 'border-[var(--wt-border)] bg-[var(--wt-surface)] hover:border-[var(--wt-blue-text)]/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[var(--wt-elevated)] text-[var(--wt-blue-text)]">
                          MODUL {m.code}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
                      </div>
                      <div className="font-semibold text-sm text-[var(--wt-text)]">{m.title}</div>
                      <p className="text-xs text-[var(--wt-muted)] leading-relaxed">{m.description}</p>
                    </Link>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--wt-text)] mb-3">
                  <Cpu className="w-4 h-4 text-[var(--wt-blue-text)]" />
                  <span>12 Shared Core Services (Kontrak Tunggal Lintas Modul)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {SHARED_CORE_SERVICES.map((svc) => (
                    <div
                      key={svc.id}
                      className="p-2.5 rounded-lg border border-[var(--wt-border)]/70 bg-[var(--wt-elevated)]/40 text-xs"
                    >
                      <div className="font-medium text-[var(--wt-text)]">{svc.name}</div>
                      <div className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-snug">{svc.responsibility}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'provenance' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] text-xs text-[var(--wt-muted)] leading-relaxed">
                WealthRio memisahkan secara ketat <strong className="text-[var(--wt-text)]">VERIFIED DATA</strong>,{' '}
                <strong className="text-[var(--wt-text)]">PROXY</strong>,{' '}
                <strong className="text-[var(--wt-text)]">POTENTIAL</strong>,{' '}
                <strong className="text-[var(--wt-text)]">HYPOTHESIS</strong>, dan{' '}
                <strong className="text-[var(--wt-text)]">DATA NOT AVAILABLE</strong>. Sinyal kuantitatif, proksi
                mikrostruktur OHLCV, maupun sintesis AI tidak pernah disajikan sebagai fakta bursa yang tidak tersedia.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {SEMANTIC_LEGEND_LIST.map((tok) => (
                  <div
                    key={tok.key}
                    className="p-3.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <LegendShapeMarker type={tok.key} size={12} />
                      <span className="font-semibold text-xs text-[var(--wt-text)]">{tok.label}</span>
                      <span className="text-[10px] font-mono text-[var(--wt-muted)]">({tok.colorName})</span>
                    </div>
                    <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">{tok.description}</p>
                    <p className="text-[11px] text-[var(--wt-text)]/80 leading-snug">
                      <span className="font-medium">Pemakaian:</span> {tok.usageGuidance}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'learning' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  title: 'Buku Ajar Sistem WealthRio',
                  desc: 'Panduan lengkap alur kerja riset, ledger transaksi FIFO/AVG, valuasi, dan manajemen risiko.',
                  to: '/governance-center/knowledge?sub=learning',
                },
                {
                  title: 'Lab Akademik & Rumus Interaktif',
                  desc: 'Eksperimen formula DCF, CAPM, Black-Scholes, VaR, Hurst, dan ekonometrika langsung.',
                  to: '/governance-center/knowledge?sub=academy',
                },
                {
                  title: 'Legenda Visual & Provenance',
                  desc: 'Katalog standar kode warna, bentuk geometris WCAG, dan audit provenance setiap metrik.',
                  to: '/governance-center/knowledge?sub=visual-legend',
                },
              ].map((card) => (
                <Link
                  key={card.title}
                  to={card.to}
                  onClick={onClose}
                  className="p-4 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:border-[var(--wt-blue-fill)] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-[var(--wt-text)] mb-1">{card.title}</div>
                    <p className="text-xs text-[var(--wt-muted)] leading-relaxed">{card.desc}</p>
                  </div>
                  <div className="inline-flex items-center gap-1 text-xs font-medium text-[var(--wt-blue-text)]">
                    <span>Buka Halaman Penuh</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
