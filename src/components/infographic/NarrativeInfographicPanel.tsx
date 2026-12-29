import React, { useMemo, useRef, useState } from 'react';
import { Copy, Download, FileText, ImageDown, Maximize, RefreshCcw } from 'lucide-react';
import { Panel } from '../ui/TerminalPrimitives.tsx';
import { downloadDataUrl, downloadSvgString } from '../../lib/chartEngine.ts';
import { formatMetricDisplay, specToSyntax } from '../../lib/wnie/adapter.ts';
import { fmtSignedPct } from '../../lib/wnie/metricEngine.ts';
import { WNIE_TEMPLATES, templateByKind } from '../../lib/wnie/templates.ts';
import type { InfographicKind, WnieSpec } from '../../lib/wnie/types.ts';
import { InfographicCanvas, type InfographicHandle } from './InfographicCanvas.tsx';
import { loadJsPdf } from '../../lib/pdfLoader.ts';
import { NarrativeMetricChart } from './NarrativeMetricChart.tsx';

function kindAvailable(kind: InfographicKind, spec: WnieSpec): boolean {
  const usable = spec.metrics.filter((m) => m.value !== null);
  switch (kind) {
    case 'kpi-strip':
      return usable.length >= 1;
    case 'comparison':
      return usable.some((m) => m.comparison && m.comparison.value !== null);
    case 'driver-chain':
      return usable.length >= 2;
    case 'trend':
      return (spec.series?.length ?? 0) >= 2;
    case 'composition': {
      const positives = (spec.series ?? []).filter((p) => p.value >= 0);
      return positives.length >= 2;
    }
    case 'hierarchy':
      return Boolean(spec.hierarchyRoot);
    case 'swot':
      return spec.findings.length >= 1;
  }
}

/**
 * WNIE narrative workspace (§11): metric selection (left), live infographic
 * canvas + WHAT/WHY/SO WHAT/NOW WHAT narrative (center), template + text
 * editing and export (right). Every control performs a real action.
 */
export function NarrativeInfographicPanel({ spec }: { spec: WnieSpec }) {
  const [kind, setKind] = useState<InfographicKind>(spec.kind);
  const [titleOverride, setTitleOverride] = useState('');
  const [descOverride, setDescOverride] = useState('');
  const [interpretationOverride, setInterpretationOverride] = useState('');
  const [selectedMetricId, setSelectedMetricId] = useState<string | null>(null);
  const [handle, setHandle] = useState<InfographicHandle | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const availableKinds = useMemo(
    () => WNIE_TEMPLATES.filter((t) => kindAvailable(t.kind, spec)),
    [spec],
  );

  const effectiveSpec = useMemo<WnieSpec>(
    () => ({
      ...spec,
      kind,
      templateId: templateByKind(kind).antvTemplate,
      title: titleOverride.trim() || spec.title,
      subtitle: descOverride.trim() || spec.subtitle,
    }),
    [spec, kind, titleOverride, descOverride],
  );

  const syntax = useMemo(() => specToSyntax(effectiveSpec), [effectiveSpec]);
  const selectedMetric = spec.metrics.find((m) => m.id === selectedMetricId) ?? null;
  const soWhatText = interpretationOverride.trim() || spec.narrative.soWhat;

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 2600);
  };

  const handleExportSvg = () => {
    const svg = handle?.getSvgString();
    if (!svg) return flash('SVG belum siap — tunggu infografik selesai dirender.');
    downloadSvgString(svg, `WNIE_${spec.metrics[0] ? 'Infographic' : 'Infographic'}_${spec.periodLabel}`);
    flash('SVG terunduh.');
  };

  const handleExportPng = async () => {
    if (!handle) return flash('Renderer belum siap.');
    try {
      const url = await handle.toDataURL({ type: 'png', dpr: 2 });
      downloadDataUrl(url, `WNIE_Infographic_${spec.periodLabel}.png`);
      flash('PNG resolusi tinggi terunduh.');
    } catch {
      flash('Ekspor PNG gagal di browser ini.');
    }
  };

  const handleExportPdf = async () => {
    if (!handle) return flash('Renderer belum siap.');
    try {
      const { jsPDF } = await loadJsPdf();
      const pngUrl = await handle.toDataURL({ type: 'png', dpr: 2 });
      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.addImage(pngUrl, 'PNG', 10, 10, pageWidth - 20, pageHeight - 20);
      doc.save(`WNIE_Infographic_${spec.periodLabel}.pdf`);
      flash('PDF terunduh.');
    } catch {
      flash('Ekspor PDF gagal di browser ini.');
    }
  };

  const handleCopySyntax = async () => {
    try {
      await navigator.clipboard.writeText(syntax);
      flash('DSL infografik tersalin ke clipboard.');
    } catch {
      flash('Clipboard tidak tersedia di browser ini.');
    }
  };

  const handleFullscreen = async () => {
    try {
      await canvasWrapRef.current?.requestFullscreen();
    } catch {
      flash('Mode layar penuh tidak tersedia di browser ini.');
    }
  };

  const narrativeBlocks = [
    { label: 'WHAT — Yang Terjadi', text: spec.narrative.what },
    { label: 'WHY — Mengapa', text: spec.narrative.why },
    { label: 'SO WHAT — Implikasi', text: soWhatText },
    { label: 'NOW WHAT — Langkah Berikutnya', text: spec.narrative.nowWhat },
  ];

  return (
    <Panel
      title={`Infografik Naratif (WNIE) — ${spec.title}`}
      subtitle={`${spec.subtitle ?? ''} · Periode ${spec.periodLabel}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_280px] gap-4 p-4">
        {/* LEFT — data & metrics */}
        <div className="space-y-2 min-w-0">
          <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">Metrik Sumber</h4>
          <div className="space-y-1.5">
            {spec.metrics.map((m) => {
              const active = m.id === selectedMetricId;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedMetricId(active ? null : m.id)}
                  className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors ${
                    active
                      ? 'border-[var(--wt-gold-border)] bg-[var(--wt-gold)]/10'
                      : 'border-[var(--wt-border)] hover:border-[var(--wt-gold-border)]/60'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--wt-text)] truncate">{m.label}</span>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--wt-gold-text)] whitespace-nowrap">
                      {formatMetricDisplay(m)}
                    </span>
                  </span>
                  <span className="block text-[10px] text-[var(--wt-muted)] mt-0.5">
                    {m.periodLabel} · {m.quality}
                    {m.changePct !== null && m.changePct !== undefined ? ` · ${fmtSignedPct(m.changePct)}` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedMetric && (
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50 p-3 text-[11px] space-y-1 mt-3">
              <p className="font-semibold text-[var(--wt-text)]">{selectedMetric.label}</p>
              <p className="text-[var(--wt-muted)]">
                Nilai: <span className="font-mono tabular-nums text-[var(--wt-text)]">{formatMetricDisplay(selectedMetric)}</span>
                {' '}({selectedMetric.periodLabel})
              </p>
              {selectedMetric.comparison && (
                <p className="text-[var(--wt-muted)]">
                  Pembanding {selectedMetric.comparison.label}:{' '}
                  <span className="font-mono tabular-nums">
                    {selectedMetric.comparison.value !== null
                      ? formatMetricDisplay({ ...selectedMetric, value: selectedMetric.comparison.value })
                      : '—'}
                  </span>
                </p>
              )}
              {selectedMetric.method && <p className="text-[var(--wt-muted)]">Metode: {selectedMetric.method}</p>}
              <p className="text-[var(--wt-muted)]">Sumber: {selectedMetric.source}</p>
              <button
                type="button"
                onClick={() => setSelectedMetricId(null)}
                className="inline-flex items-center gap-1 text-[var(--wt-gold-text)] hover:underline mt-1"
              >
                <RefreshCcw className="w-3 h-3" /> Reset pilihan
              </button>
            </div>
          )}

          {spec.narrative.limitations.length > 0 && (
            <div className="rounded-lg border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 p-3 text-[11px] text-[var(--wt-muted)] space-y-1 mt-3">
              <p className="font-semibold text-[var(--wt-warning)]">Keterbatasan Data</p>
              {spec.narrative.limitations.map((item) => (
                <p key={item}>• {item}</p>
              ))}
            </div>
          )}
        </div>

        {/* CENTER — canvas + narrative */}
        <div className="space-y-3 min-w-0">
          <div ref={canvasWrapRef} className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] wt-aurum-glow-bg-2 p-2">
            <InfographicCanvas syntax={syntax} height={440} editable={false} onInstance={setHandle} testId="wnie-canvas" />
          </div>

          <NarrativeMetricChart spec={effectiveSpec} height={260} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {narrativeBlocks.map((block) => (
              <div key={block.label} className="rounded-lg border border-[var(--wt-border)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wt-gold-text)]">{block.label}</p>
                <p className="text-[11.5px] leading-relaxed text-[var(--wt-text)] mt-1">{block.text}</p>
              </div>
            ))}
          </div>

          {spec.narrative.evidence.length > 0 && (
            <div className="rounded-lg border border-[var(--wt-border)] p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--wt-muted)]">Bukti Pendukung</p>
              <ul className="mt-1.5 space-y-1">
                {spec.narrative.evidence.map((item) => (
                  <li key={item} className="text-[11.5px] text-[var(--wt-muted)]">• {item}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[10.5px] text-[var(--wt-muted)]">{spec.sourceNote}</p>
        </div>

        {/* RIGHT — template, narrative editing, export */}
        <div className="space-y-3 min-w-0">
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)] mb-1.5">Template Visual</h4>
            <div className="flex flex-wrap gap-1.5">
              {availableKinds.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={t.kind === kind}
                  onClick={() => setKind(t.kind)}
                  title={`${t.category} — ${t.description} (${t.dataRequirement})`}
                  className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] transition-colors ${
                    t.kind === kind
                      ? 'wt-aurum-active-bold border-transparent'
                      : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-medium text-[var(--wt-muted)]" htmlFor="wnie-title">
              Judul infografik
            </label>
            <input
              id="wnie-title"
              value={titleOverride}
              onChange={(e) => setTitleOverride(e.target.value)}
              placeholder={spec.title}
              className="wt-input w-full !h-9 text-xs"
            />
            <label className="block text-[11px] font-medium text-[var(--wt-muted)]" htmlFor="wnie-desc">
              Subjudul / konteks
            </label>
            <input
              id="wnie-desc"
              value={descOverride}
              onChange={(e) => setDescOverride(e.target.value)}
              placeholder={spec.subtitle ?? ''}
              className="wt-input w-full !h-9 text-xs"
            />
            <label className="block text-[11px] font-medium text-[var(--wt-muted)]" htmlFor="wnie-interp">
              Interpretasi (SO WHAT) — edit lokal
            </label>
            <textarea
              id="wnie-interp"
              value={interpretationOverride}
              onChange={(e) => setInterpretationOverride(e.target.value)}
              placeholder={spec.narrative.soWhat}
              rows={3}
              className="wt-input w-full text-xs resize-y"
            />
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--wt-muted)] mb-1.5">Ekspor & Aksi</h4>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={handleExportSvg} className="wt-btn-secondary !h-8 text-[11px] inline-flex items-center justify-center gap-1.5">
                <Download className="w-3.5 h-3.5" /> SVG
              </button>
              <button type="button" onClick={handleExportPng} className="wt-btn-secondary !h-8 text-[11px] inline-flex items-center justify-center gap-1.5">
                <ImageDown className="w-3.5 h-3.5" /> PNG
              </button>
              <button type="button" onClick={handleExportPdf} className="wt-btn-secondary !h-8 text-[11px] inline-flex items-center justify-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> PDF
              </button>
              <button type="button" onClick={handleCopySyntax} className="wt-btn-secondary !h-8 text-[11px] inline-flex items-center justify-center gap-1.5">
                <Copy className="w-3.5 h-3.5" /> Salin DSL
              </button>
              <button type="button" onClick={handleFullscreen} className="wt-btn-secondary !h-8 text-[11px] inline-flex items-center justify-center gap-1.5 col-span-2">
                <Maximize className="w-3.5 h-3.5" /> Layar Penuh
              </button>
            </div>
            {notice && <p role="status" className="text-[11px] text-[var(--wt-gold-text)] mt-2">{notice}</p>}
          </div>
        </div>
      </div>
    </Panel>
  );
}
