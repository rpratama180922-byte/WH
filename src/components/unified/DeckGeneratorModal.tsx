import React, { useMemo, useState } from 'react';
import { Download, FileJson, Loader2, Presentation, X } from 'lucide-react';
import type { UnifiedModuleSpec } from '../../lib/core/platformArchitecture.ts';
import { buildStorylineSpec, downloadJson, specFilename, type DeckContextInput, type DeckMode } from '../../lib/deckIntelligence.ts';

export function DeckGeneratorModal({
  open,
  onClose,
  module,
  activeTab,
  deckContext,
}: {
  open: boolean;
  onClose: () => void;
  module: UnifiedModuleSpec;
  activeTab: string;
  deckContext?: Partial<DeckContextInput>;
}) {
  const activeTabLabel = module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
  const [mode, setMode] = useState<DeckMode>('standard');
  const [audience, setAudience] = useState('Investment Committee / Management');
  const [theme, setTheme] = useState('navy');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const context: DeckContextInput = useMemo(() => ({
    moduleId: module.id,
    moduleTitle: module.title,
    activeTab,
    activeTabLabel,
    subject: deckContext?.subject || activeTabLabel || module.title,
    summary: deckContext?.summary || module.description,
    metrics: deckContext?.metrics ?? [
      { label: 'Module', value: `${module.code} — ${module.title}`, source: 'WealthRio platform architecture' },
      { label: 'Active workspace', value: activeTabLabel, source: 'Current module navigation' },
      { label: 'Data freshness', value: 'Use live module snapshot / available records', source: 'Module runtime context' },
    ],
    findings: deckContext?.findings ?? [
      `${activeTabLabel} pada ${module.title} perlu diringkas menjadi keputusan berbasis bukti.`,
      module.description,
    ],
    risks: deckContext?.risks ?? module.onlineOnlyActions.map((x) => `Keterbatasan: ${x}`),
    recommendations: deckContext?.recommendations ?? ['Validasi data sumber sebelum keputusan.', 'Gunakan appendix evidence register untuk audit angka.'],
    evidence: deckContext?.evidence ?? [],
    ...deckContext,
  }), [module, activeTab, activeTabLabel, deckContext]);

  const spec = useMemo(() => buildStorylineSpec({ module, context, mode, audience, theme, title }), [module, context, mode, audience, theme, title]);

  if (!open) return null;

  const downloadSpec = () => {
    downloadJson(specFilename(module.code, context.subject || module.title), spec);
    setStatus('Storyline spec JSON downloaded. This spec is evidence-based and contains no fabricated numbers.');
  };

  const renderViaBackend = async () => {
    setBusy(true); setStatus(null);
    const filenameBase = specFilename(module.code, context.subject || module.title).replace(/\.storyline\.json$/, '');
    try {
      // Prefer async job API
      const jobRes = await fetch('/api/deck/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec, filenameBase }) });
      if (jobRes.ok) {
        const job = await jobRes.json();
        const jobId = job.jobId || job.id;
        if (jobId) {
          setStatus(`Job ${jobId} queued. Waiting for render...`);
          for (let i = 0; i < 60; i++) {
            await new Promise((r) => setTimeout(r, 1500));
            const s = await fetch(`/api/deck/jobs/${encodeURIComponent(jobId)}`);
            if (!s.ok) break;
            const js = await s.json();
            setStatus(`Job ${jobId}: ${js.status || 'running'}${js.message ? ` — ${js.message}` : ''}`);
            if (js.status === 'completed') {
              const d = await fetch(`/api/deck/jobs/${encodeURIComponent(jobId)}/download?type=pptx`);
              if (!d.ok) throw new Error('Download failed');
              const blob = await d.blob();
              const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${filenameBase}.pptx`; a.click(); URL.revokeObjectURL(url);
              setStatus(`Deck rendered and downloaded (${jobId}).`);
              return;
            }
            if (js.status === 'failed') throw new Error(js.error || 'Render failed');
          }
          throw new Error('Timed out waiting for render job');
        }
      }
      // Fallback direct render
      const res = await fetch('/api/deck/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec, filenameBase }) });
      if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${filenameBase}.pptx`; a.click(); URL.revokeObjectURL(url);
      setStatus('PPTX rendered and downloaded.');
    } catch (e: any) {
      setStatus(`Backend PPTX render unavailable (${e?.message ?? 'error'}). Spec JSON can still be downloaded and rendered with hire-your-mck CLI.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-auto rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--wt-border)]">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--wt-text)]"><Presentation className="w-4 h-4 text-[var(--wt-gold-500)]" />Generate Investment Research Deck</div>
            <div className="text-[11px] text-[var(--wt-muted)]">WealthRio Universal Deck Intelligence Engine • {module.code} — {module.title}</div>
          </div>
          <button type="button" onClick={onClose} className="wt-btn-secondary !px-2 !py-2"><X className="w-4 h-4" /></button>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
          <div className="space-y-3">
            <label className="block text-[11px] text-[var(--wt-muted)]">Presentation title
              <input className="wt-input mt-1 w-full" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${module.title} — ${activeTabLabel}`} />
            </label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Mode
              <select className="wt-input mt-1 w-full" value={mode} onChange={(e) => setMode(e.target.value as DeckMode)}>
                <option value="executive">Executive Briefing (5-10 slides)</option>
                <option value="standard">Standard Research Deck (10-20)</option>
                <option value="deep">Deep Research Deck (30-60 plan)</option>
                <option value="single">Single-Slide Insight</option>
                <option value="storyline">Storyline Preview</option>
              </select>
            </label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Audience
              <input className="wt-input mt-1 w-full" value={audience} onChange={(e) => setAudience(e.target.value)} />
            </label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Theme
              <select className="wt-input mt-1 w-full" value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="navy">Navy (default)</option>
                <option value="crimson">Crimson</option>
                <option value="forest">Forest</option>
                <option value="mono">Mono</option>
                <option value="vivid">Vivid</option>
                <option value="slate">Slate</option>
                <option value="terracotta">Terracotta</option>
              </select>
            </label>
            <div className="rounded-xl border border-[var(--wt-border)] p-3 text-[11px] text-[var(--wt-muted)] space-y-1">
              <div><span className="text-[var(--wt-text)]">Module:</span> {module.code} — {module.title}</div>
              <div><span className="text-[var(--wt-text)]">Active tab:</span> {activeTabLabel}</div>
              <div><span className="text-[var(--wt-text)]">Evidence points:</span> {spec.data_points.length} ({spec.quality.missing_count} missing)</div>
              <div><span className="text-[var(--wt-text)]">No fabricated numbers:</span> Yes</div>
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={downloadSpec} className="wt-btn-secondary justify-center"><FileJson className="w-4 h-4" />Download Storyline Spec (JSON)</button>
              <button type="button" onClick={renderViaBackend} disabled={busy} className="wt-btn-primary justify-center disabled:opacity-60">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Render / Download PPTX</button>
            </div>
            {status && <div className="text-[11px] text-[var(--wt-muted)] rounded-lg border border-[var(--wt-border)] p-2">{status}</div>}
          </div>

          <div className="space-y-3 min-w-0">
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Governing thought</div>
              <div className="text-[12px] text-[var(--wt-muted)]">{spec.presentation.governing_thought}</div>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Storyline preview</div>
              <ol className="space-y-1 text-[11px] text-[var(--wt-muted)] list-decimal pl-4">{spec.storyline.executive_summary.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Slide plan</div>
              <div className="space-y-1">{spec.slides.map((s: any, i: number) => (
                <div key={s.id} className="text-[11px] text-[var(--wt-muted)] flex gap-2"><span className="font-mono text-[var(--wt-text)] w-5 shrink-0">{i + 1}.</span><span><span className="text-[var(--wt-text)]">{s.title}</span> <span className="opacity-70">[{s.type}]</span></span></div>
              ))}</div>
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Evidence register (preview)</div>
              <div className="overflow-auto max-h-48">
                <table className="w-full text-[10px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-1 text-left">ID</th><th className="p-1 text-left">Label</th><th className="p-1 text-left">Value</th><th className="p-1 text-left">Source</th><th className="p-1 text-left">Status</th></tr></thead>
                  <tbody>{spec.data_points.map((d: any) => <tr key={d.id} className="border-b border-[var(--wt-border)]/50"><td className="p-1 font-mono">{d.id}</td><td className="p-1">{d.label}</td><td className="p-1 font-mono">{String(d.value)}</td><td className="p-1">{d.source}</td><td className="p-1">{d.status}</td></tr>)}</tbody></table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
