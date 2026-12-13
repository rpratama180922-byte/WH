import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Filter, Layers, Palette } from 'lucide-react';
import { PageHeader, Panel, SectionHeader } from '../components/ui/TerminalPrimitives.tsx';
import {
  LegendShapeMarker,
  SemanticLegendBadge,
} from '../components/ui/SemanticLegend.tsx';
import {
  SEMANTIC_LEGEND_LIST,
  SEMANTIC_LEGEND_TOKENS,
  type SemanticLegendKey,
} from '../lib/designTokens.ts';

interface RelevantModuleLegendSpec {
  route: string;
  name: string;
  group: string;
  legends: SemanticLegendKey[];
  summary: string;
}

const RELEVANT_MODULES_MAP: RelevantModuleLegendSpec[] = [
  {
    route: '/dashboard',
    name: 'Dasbor Eksekutif & Analitik Keuangan',
    group: 'Ringkasan & Portofolio',
    legends: ['live', 'quant', 'benchmark', 'risk', 'ai'],
    summary:
      'Membedakan nilai portofolio aktual (hijau), skor faktor dan efisiensi risiko (teal), pembanding indeks IHSG (amber), peringatan konsentrasi (merah), dan ringkasan eksekutif AI (magenta).',
  },
  {
    route: '/markets',
    name: 'Pasar BEI & Makro Global',
    group: 'Pasar & Emiten BEI',
    legends: ['live', 'benchmark', 'quant'],
    summary:
      'Menampilkan harga perdagangan bursa aktual, indeks acuan IHSG/LQ45/IDX30, serta indikator luas pasar dan rotasi sektor.',
  },
  {
    route: '/stocks',
    name: 'Daftar Perusahaan Terbuka (Emiten Tbk BEI)',
    group: 'Pasar & Emiten BEI',
    legends: ['live', 'quant', 'benchmark'],
    summary:
      'Menandai harga saham terkini hasil pembaruan otomatis Python multi-sumber, rasio fundamental terhitung, dan keanggotaan indeks acuan.',
  },
  {
    route: '/valuation',
    name: 'Lab Valuasi Multi-Model (DCF, DDM, APV)',
    group: 'Riset & Kuantitatif',
    legends: ['live', 'assumption', 'simulation'],
    summary:
      'Memisahkan angka laporan keuangan historis (hijau) secara tegas dari parameter asumsi analis seperti WACC dan pertumbuhan terminal (biru) serta sensitivitas skenario (ungu).',
  },
  {
    route: '/smart-money-lab',
    name: 'Smart Money Lab & Aliran Volume',
    group: 'Riset & Kuantitatif',
    legends: ['live', 'assumption', 'quant'],
    summary:
      'Menggantikan label teknis mentah dengan penanda warna bersih: data harga aktual (hijau), estimasi aliran akumulasi berbasis OHLCV (biru), dan sinyal divergensi volume (teal).',
  },
  {
    route: '/research-workbench/overview',
    name: 'Institutional Research Workbench (20 Submodul)',
    group: 'Riset Institusional',
    legends: ['live', 'assumption', 'quant', 'ai'],
    summary:
      'Membedakan fakta laporan terverifikasi (hijau), asumsi proyeksi tiga laporan dan tesis (biru), skor kualitas laba (teal), serta sintesis debat Bull vs Bear (magenta).',
  },
  {
    route: '/risk',
    name: 'Analitik Risiko, VaR & Optimasi Portofolio',
    group: 'Riset & Kuantitatif',
    legends: ['live', 'simulation', 'risk', 'benchmark'],
    summary:
      'Menyoroti eksposur Value at Risk dan batas drawdown kritis (merah), hasil uji stres skenario (ungu), dan kepatuhan batas kebijakan investasi (amber).',
  },
  {
    route: '/quant-lab',
    name: 'Lab Ekonometrika & Stokastik',
    group: 'Riset & Kuantitatif',
    legends: ['live', 'quant', 'simulation', 'assumption'],
    summary:
      'Menandai data return historis (hijau), uji stasioneritas/GARCH/PCA (teal), jalur simulasi SDE dan Monte Carlo (ungu), serta prior asumsi model (biru).',
  },
  {
    route: '/quant-lab/physics-surge',
    name: 'Quantitative Lab & Physics Surge Engine',
    group: 'Quantitative Lab',
    legends: ['live', 'assumption', 'quant', 'simulation'],
    summary:
      'Membedakan bar harga BEI aktual (hijau), estimasi tekanan likuiditas OHLCV (biru), indikator ekonofisika Hurst/entropi/Hawkes (teal), dan hasil backtest walk-forward (ungu).',
  },
  {
    route: '/derivatives-bonds',
    name: 'Obligasi SBN & Derivatif',
    group: 'Riset & Kuantitatif',
    legends: ['benchmark', 'assumption', 'quant'],
    summary:
      'Memisahkan kurva imbal hasil acuan SBN (amber), asumsi volatilitas tersirat dan suku bunga bebas risiko (biru), serta metrik durasi DV01 dan Greeks (teal).',
  },
  {
    route: '/portfolio-simulation',
    name: 'Simulasi Portofolio Multi-Industri',
    group: 'Ringkasan & Portofolio',
    legends: ['assumption', 'simulation', 'benchmark'],
    summary:
      'Menandai bobot alokasi pilihan pengguna (biru), kurva ekuitas hasil simulasi (ungu), dan perbandingan terhadap IHSG (amber).',
  },
  {
    route: '/decision-hub',
    name: 'Intelijen Keputusan, Digital Twin & Surveillance',
    group: 'Intelijen Keputusan',
    legends: ['live', 'assumption', 'simulation', 'risk', 'ai'],
    summary:
      'Menyatukan jejak keputusan aktual, asumsi skenario Digital Twin, proyeksi stres, peringatan dini pengawasan risiko, dan sintesis asisten riset.',
  },
  {
    route: '/data-intelligence/overview',
    name: 'Institutional Data Intelligence Center (17 Submodul)',
    group: 'Tata Kelola Data',
    legends: ['live', 'benchmark', 'risk'],
    summary:
      'Menampilkan status kesegaran dataset live (hijau), ambang rekonsiliasi antar penyedia (amber), dan karantina anomali kualitas data (merah).',
  },
];

export function VisualLegendCenterPage() {
  const [selectedKey, setSelectedKey] = useState<'ALL' | SemanticLegendKey>('ALL');

  const filteredModules = useMemo(() => {
    if (selectedKey === 'ALL') return RELEVANT_MODULES_MAP;
    return RELEVANT_MODULES_MAP.filter((m) => m.legends.includes(selectedKey));
  }, [selectedKey]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Modul Legenda Visual & Standar Semantik WealthRio"
        subtitle="Sistem penanda warna dan bentuk yang seragam di seluruh modul analitik relevan — menggantikan penanda teknis mentah agar pembaca dapat langsung membedakan data aktual, asumsi model, simulasi, acuan, risiko, dan sintesis AI."
        meta={[
          `${SEMANTIC_LEGEND_LIST.length} Kategori Semantik`,
          `${RELEVANT_MODULES_MAP.length} Modul Relevan Terhubung`,
          'Standar WCAG 1.4.1 (Warna + Bentuk)',
        ]}
        actions={
          <Link to="/learning" className="wt-btn-primary">
            Buka Buku Ajar Lengkap →
          </Link>
        }
      />

      {/* Interactive Filter Strip */}
      <Panel className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--wt-text)] mr-1">
            <Filter className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            <span>Saring Kategori Legenda:</span>
          </span>
          <button
            type="button"
            onClick={() => setSelectedKey('ALL')}
            className={`wt-legend-chip border transition-colors ${
              selectedKey === 'ALL'
                ? 'bg-[var(--wt-blue-fill)] text-white border-[var(--wt-blue-fill)]'
                : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] border-[var(--wt-border)] hover:text-[var(--wt-text)]'
            }`}
          >
            Semua ({SEMANTIC_LEGEND_LIST.length})
          </button>
          {SEMANTIC_LEGEND_LIST.map((tok) => {
            const active = selectedKey === tok.key;
            return (
              <button
                key={tok.key}
                type="button"
                onClick={() => setSelectedKey(active ? 'ALL' : tok.key)}
                className={`wt-legend-chip transition-all ${active ? 'ring-2 ring-[var(--wt-blue)] ring-offset-1 ring-offset-[var(--wt-surface)]' : 'opacity-90 hover:opacity-100'}`}
                style={{
                  color: tok.cssFgVar,
                  backgroundColor: tok.cssBgVar,
                  borderColor: tok.cssBorderVar,
                }}
              >
                <LegendShapeMarker type={tok.key} size={10} />
                <span>{tok.label}</span>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* 7 Semantic Legend Token Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {SEMANTIC_LEGEND_LIST.filter((t) => selectedKey === 'ALL' || t.key === selectedKey).map((tok) => (
          <Panel key={tok.key} className="p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <SemanticLegendBadge type={tok.key} />
                <span className="text-[11px] font-medium text-[var(--wt-muted)]">{tok.colorName}</span>
              </div>

              <p className="text-xs text-[var(--wt-text)] leading-relaxed">{tok.description}</p>

              <div className="rounded-lg bg-[var(--wt-elevated)]/70 border border-[var(--wt-border)] p-2.5 space-y-1">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--wt-muted)]">
                  Contoh Penerapan di WealthRio
                </div>
                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">{tok.usageGuidance}</p>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--wt-border)] flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block w-4 h-4 rounded border border-[var(--wt-border)]"
                  style={{ backgroundColor: tok.light.dot }}
                  title={`Token Terang: ${tok.light.fg}`}
                />
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                  {tok.light.fg} / {tok.dark.fg}
                </span>
              </div>
              <span className="text-[10.5px] font-medium text-[var(--wt-muted)]">
                Bentuk: <strong className="text-[var(--wt-text)] capitalize">{tok.shape}</strong>
              </span>
            </div>
          </Panel>
        ))}
      </div>

      {/* Mapping to Relevant Modules ONLY */}
      <Panel>
        <SectionHeader
          title="Peta Penerapan Legenda pada Modul Relevan"
          subtitle="Legenda visual hanya ditampilkan pada modul analitik, keuangan, valuasi, risiko, kuantitatif, dan tata kelola data yang relevan agar antarmuka tetap bersih."
          meta={[`${filteredModules.length} Modul Ditampilkan`]}
        />
        <div className="divide-y divide-[var(--wt-border)]">
          {filteredModules.map((mod) => (
            <div
              key={mod.route}
              className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[var(--wt-elevated)]/45 transition-colors"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                  <Link
                    to={mod.route}
                    className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)] hover:text-[var(--wt-blue)] transition-colors"
                  >
                    {mod.name}
                  </Link>
                  <span className="text-[10.5px] px-2 py-0.5 rounded-full bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-muted)]">
                    {mod.group}
                  </span>
                </div>
                <p className="text-xs text-[var(--wt-muted)] leading-relaxed">{mod.summary}</p>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {mod.legends.map((k) => (
                    <SemanticLegendBadge key={k} type={k} compact />
                  ))}
                </div>
              </div>

              <Link
                to={mod.route}
                className="wt-btn-secondary !h-8 text-xs shrink-0 self-start lg:self-center"
              >
                <span>Buka Modul</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </Panel>

      {/* Design Token Governance Note */}
      <Panel className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Palette className="w-4 h-4 text-[var(--wt-blue)] mt-0.5 shrink-0" />
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[var(--wt-text)] flex items-center gap-1.5">
              <span>Standar Token Desain WealthRio Meridian v3.0</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)]" />
            </div>
            <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">
              Setiap warna legenda memenuhi rasio kontras teks minimal 4,5:1 (WCAG AA) pada tema Terang maupun Gelap, dilengkapi ikon geometris pembeda agar ramah bagi pengguna dengan keterbatasan penglihatan warna serta mendukung mode kontras tinggi sistem operasi.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {(['live', 'assumption', 'simulation', 'risk'] as SemanticLegendKey[]).map((k) => (
            <span
              key={k}
              className="w-3 h-3 rounded-full border border-[var(--wt-border)]"
              style={{ backgroundColor: SEMANTIC_LEGEND_TOKENS[k].cssDotVar }}
              title={SEMANTIC_LEGEND_TOKENS[k].label}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}
