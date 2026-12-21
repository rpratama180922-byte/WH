import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Loader2, Presentation, X } from 'lucide-react';
import type { UnifiedModuleSpec } from '../../lib/core/platformArchitecture.ts';
import { buildStorylineSpec, downloadJson, specFilename, type DeckContextInput, type DeckMode } from '../../lib/deckIntelligence.ts';

type QaItem = { rule: string; detail: string };
type QaReport = { status?: string; passed?: boolean; schemaValid?: boolean; failCount?: number; warnCount?: number; passCount?: number; summary?: string; fails?: QaItem[]; warns?: QaItem[]; notes?: string[] };
type JobState = { jobId?: string; status?: string; check?: string; error?: string; pptxReady?: boolean; xlsxReady?: boolean; qa?: QaReport };
type DeckEngineStatus = { engine?: 'hire-your-mck' | 'builtin-ooxml'; pythonAvailable?: boolean; fallbackActive?: boolean; message?: string };

export function DeckGeneratorModal({ open, onClose, module, activeTab, deckContext }: { open: boolean; onClose: () => void; module: UnifiedModuleSpec; activeTab: string; deckContext?: Partial<DeckContextInput>; }) {
  const activeTabLabel = module.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
  const [mode, setMode] = useState<DeckMode>('standard');
  const [audience, setAudience] = useState('Investment Committee / Management');
  const [theme, setTheme] = useState('navy');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [job, setJob] = useState<JobState>({});
  const [engineInfo, setEngineInfo] = useState<DeckEngineStatus | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/deck/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && typeof d === 'object') setEngineInfo(d as DeckEngineStatus);
      })
      .catch(() => {
        if (!cancelled) setEngineInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const engineLabel = engineInfo?.engine === 'hire-your-mck' ? 'hire-your-mck (Python)' : 'Built-in OOXML';
  const qaTitle = engineInfo?.engine === 'hire-your-mck' ? 'hire-your-mck QA' : 'Built-in OOXML QA';

  const context: DeckContextInput = useMemo(() => ({
    moduleId: module.id, moduleTitle: module.title, activeTab, activeTabLabel,
    subject: deckContext?.subject || activeTabLabel || module.title,
    summary: deckContext?.summary || module.description,
    metrics: deckContext?.metrics ?? [
      { label: 'Module', value: `${module.code} — ${module.title}`, source: 'WealthRio platform architecture' },
      { label: 'Active workspace', value: activeTabLabel, source: 'Current module navigation' },
    ],
    findings: deckContext?.findings ?? [`${activeTabLabel} pada ${module.title} perlu diringkas menjadi keputusan berbasis bukti.`, module.description],
    risks: deckContext?.risks ?? module.onlineOnlyActions.map((x) => `Keterbatasan: ${x}`),
    recommendations: deckContext?.recommendations ?? ['Validasi data sumber sebelum keputusan.', 'Gunakan appendix evidence register untuk audit angka.'],
    evidence: deckContext?.evidence ?? [],
    ...deckContext,
  }), [module, activeTab, activeTabLabel, deckContext]);

  const spec = useMemo(() => buildStorylineSpec({ module, context, mode, audience, theme, title }), [module, context, mode, audience, theme, title]);
  if (!open) return null;
  const filenameBase = specFilename(module.code, context.subject || module.title).replace(/\.storyline\.json$/, '');

  const downloadSpec = () => { downloadJson(`${filenameBase}.storyline.json`, spec); setStatus('Storyline spec JSON downloaded.'); };
  const downloadQa = async () => {
    if (job.jobId && job.qa) {
      const r = await fetch(`/api/deck/jobs/${encodeURIComponent(job.jobId)}/download?type=qa`);
      if (r.ok) {
        const data = await r.json();
        downloadJson(`${filenameBase}.qa.json`, { generatedAt: new Date().toISOString(), module: module.code, quality: spec.quality, jobId: job.jobId, status: data?.status, qa: data?.qa, check: data?.check, renderLog: data?.renderLog });
        setStatus(`QA JSON (${engineLabel} report) downloaded.`);
        return;
      }
    }
    downloadJson(`${filenameBase}.qa.json`, { generatedAt: new Date().toISOString(), module: module.code, quality: spec.quality, job, notes: [`${engineLabel} check/render log is included when backend job completes.`] });
    setStatus('QA JSON downloaded (local quality only; run Render to include full QA check).');
  };

  const downloadJobFile = async (type: 'pptx' | 'xlsx' | 'json' | 'original') => {
    if (!job.jobId) return;
    const r = await fetch(`/api/deck/jobs/${encodeURIComponent(job.jobId)}/download?type=${type}`);
    if (!r.ok) { setStatus(`Download ${type} gagal (${r.status}).`); return; }
    const blob = await r.blob();
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url;
    const suffix = type === 'xlsx' ? 'sources.xlsx' : type === 'json' ? 'storyline.json' : type === 'original' ? 'wealthrio.json' : 'pptx';
    a.download = `${filenameBase}.${suffix}`; a.click(); URL.revokeObjectURL(url);
  };

  const renderViaBackend = async () => {
    setBusy(true); setStatus(null); setJob({});
    try {
      const jobRes = await fetch('/api/deck/jobs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec, filenameBase }) });
      if (jobRes.ok) {
        const j = await jobRes.json(); const jobId = j.jobId || j.id;
        if (jobId) {
          setJob({ jobId, status: 'queued' });
          for (let i = 0; i < 90; i++) {
            await new Promise((r) => setTimeout(r, 1500));
            const s = await fetch(`/api/deck/jobs/${encodeURIComponent(jobId)}`);
            if (!s.ok) break;
            const js = await s.json();
            setJob({ jobId, status: js.status, check: js.check, error: js.error, pptxReady: js.pptxReady ?? !!js.pptxPath, xlsxReady: js.xlsxReady ?? !!js.xlsxPath, qa: js.qa });
            setStatus(`Job ${jobId}: ${js.status || 'running'}`);
            if (js.status === 'completed') { await downloadJobFile('pptx'); setStatus(`Deck rendered (${jobId}). PPTX downloaded; XLSX/JSON also available.`); return; }
            if (js.status === 'failed') throw new Error(js.error || 'Render failed');
          }
          throw new Error('Timed out waiting for render job');
        }
      }
      const res = await fetch('/api/deck/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ spec, filenameBase }) });
      if (!res.ok) throw new Error((await res.text()) || `HTTP ${res.status}`);
      const blob = await res.blob(); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${filenameBase}.pptx`; a.click(); URL.revokeObjectURL(url);
      setStatus('PPTX rendered and downloaded (sync fallback).');
    } catch (e: any) {
      setStatus(`Backend render unavailable (${e?.message ?? 'error'}). Spec JSON / QA JSON tetap bisa diunduh.`);
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-5xl max-h-[90vh] overflow-auto rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-surface)] shadow-2xl">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--wt-border)]">
          <div><div className="flex items-center gap-2 text-sm font-semibold text-[var(--wt-text)]"><Presentation className="w-4 h-4 text-[var(--wt-gold-500)]" />Generate Investment Research Deck</div><div className="text-[11px] text-[var(--wt-muted)]">WealthRio Universal Deck Intelligence Engine • {module.code} — {module.title}</div></div>
          <button type="button" onClick={onClose} className="wt-btn-secondary !px-2 !py-2"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
          <div className="space-y-3">
            <label className="block text-[11px] text-[var(--wt-muted)]">Presentation title<input className="wt-input mt-1 w-full" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${module.title} — ${activeTabLabel}`} /></label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Mode<select className="wt-input mt-1 w-full" value={mode} onChange={(e) => setMode(e.target.value as DeckMode)}><option value="executive">Executive Briefing</option><option value="standard">Standard Research Deck</option><option value="deep">Deep Research Deck</option><option value="single">Single-Slide Insight</option><option value="storyline">Storyline Preview</option></select></label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Audience<input className="wt-input mt-1 w-full" value={audience} onChange={(e) => setAudience(e.target.value)} /></label>
            <label className="block text-[11px] text-[var(--wt-muted)]">Theme<select className="wt-input mt-1 w-full" value={theme} onChange={(e) => setTheme(e.target.value)}><option value="navy">Navy</option><option value="crimson">Crimson</option><option value="forest">Forest</option><option value="mono">Mono</option><option value="vivid">Vivid</option><option value="slate">Slate</option><option value="terracotta">Terracotta</option></select></label>
            <div className="rounded-xl border border-[var(--wt-border)] p-3 text-[11px] text-[var(--wt-muted)] space-y-1">
              <div><span className="text-[var(--wt-text)]">Module:</span> {module.code} — {module.title}</div>
              <div><span className="text-[var(--wt-text)]">Active tab:</span> {activeTabLabel}</div>
              <div><span className="text-[var(--wt-text)]">Evidence points:</span> {spec.data_points.length} ({spec.quality.missing_count} missing)</div>
              <div><span className="text-[var(--wt-text)]">No fabricated numbers:</span> Yes</div>
              <div className="pt-1 border-t border-[var(--wt-border)]/60 flex items-center justify-between gap-2">
                <span className="text-[var(--wt-text)]">Engine:</span>
                <span className={`font-mono text-[10px] font-semibold ${engineInfo?.fallbackActive ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {engineInfo ? engineLabel : 'Checking...'}
                </span>
              </div>
              {engineInfo?.fallbackActive && (
                <div className="text-[10px] text-amber-700/90 dark:text-amber-300/90 leading-snug">
                  Mode fallback aktif: Python hire-your-mck tidak tersedia; PPTX &amp; XLSX dibuat langsung oleh renderer OOXML bawaan.
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={downloadSpec} className="wt-btn-secondary justify-center"><FileJson className="w-4 h-4" />Download Spec JSON</button>
              <button type="button" onClick={downloadQa} className="wt-btn-secondary justify-center"><FileSpreadsheet className="w-4 h-4" />Download QA JSON</button>
              <button type="button" onClick={renderViaBackend} disabled={busy} className="wt-btn-primary justify-center disabled:opacity-60">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}Render / Download PPTX</button>
              {job.jobId && job.status === 'completed' && (
                <div className="grid grid-cols-3 gap-1.5">
                  <button type="button" onClick={() => void downloadJobFile('xlsx')} className="wt-btn-secondary justify-center text-[10.5px] !px-1.5">XLSX</button>
                  <button type="button" onClick={() => void downloadJobFile('json')} className="wt-btn-secondary justify-center text-[10.5px] !px-1.5">Storyline</button>
                  <button type="button" onClick={() => void downloadJobFile('original')} className="wt-btn-secondary justify-center text-[10.5px] !px-1.5">Raw Spec</button>
                </div>
              )}
            </div>
            {status && <div className="text-[11px] text-[var(--wt-muted)] rounded-lg border border-[var(--wt-border)] p-2">{status}</div>}
            {job.qa && <div className="text-[11px] rounded-lg border border-[var(--wt-border)] p-2 space-y-1">
              <div className="flex items-center justify-between gap-2"><span className="font-semibold text-[var(--wt-text)]">{qaTitle}</span><span className={job.qa.status === 'pass' ? 'text-emerald-400' : job.qa.status === 'warn' ? 'text-amber-400' : 'text-red-400'}>{String(job.qa.status || 'unknown').toUpperCase()}</span></div>
              <div className="text-[var(--wt-muted)]">Schema: {job.qa.schemaValid ? 'valid' : 'INVALID'} · fail {job.qa.failCount ?? 0} · warn {job.qa.warnCount ?? 0}</div>
              {job.qa.summary && <div className="text-[10px] text-[var(--wt-muted)]">{job.qa.summary}</div>}
              {!!job.qa.fails?.length && <details className="text-[10px] text-red-400"><summary className="cursor-pointer">{job.qa.fails.length} failure(s)</summary><ul className="mt-1 space-y-0.5">{job.qa.fails.slice(0, 12).map((f, i) => <li key={i}><span className="font-mono">{f.rule}</span> {f.detail}</li>)}</ul></details>}
              {!!job.qa.warns?.length && <details className="text-[10px] text-amber-400/90"><summary className="cursor-pointer">{job.qa.warns.length} warning(s)</summary><ul className="mt-1 space-y-0.5">{job.qa.warns.slice(0, 12).map((w, i) => <li key={i}><span className="font-mono">{w.rule}</span> {w.detail}</li>)}</ul></details>}
              {!!job.qa.notes?.length && <ul className="text-[10px] text-[var(--wt-muted)] list-disc pl-4">{job.qa.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
            </div>}
            {job.check && <details className="text-[10px] text-[var(--wt-muted)] rounded-lg border border-[var(--wt-border)] p-2"><summary className="cursor-pointer">{engineLabel} QA log</summary><pre className="mt-2 whitespace-pre-wrap">{job.check.slice(-2000)}</pre></details>}
            {job.error && <div className="text-[11px] text-red-400 rounded-lg border border-red-500/30 p-2">{job.error.slice(-1000)}</div>}
          </div>
          <div className="space-y-3 min-w-0">
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Governing thought</div><div className="text-[12px] text-[var(--wt-muted)]">{spec.presentation.governing_thought}</div></div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Storyline preview</div><ol className="space-y-1 text-[11px] text-[var(--wt-muted)] list-decimal pl-4">{spec.storyline.executive_summary.map((s: string, i: number) => <li key={i}>{s}</li>)}</ol></div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Slide plan</div><div className="space-y-1">{spec.slides.map((s: any, i: number) => (<div key={s.id} className="text-[11px] text-[var(--wt-muted)] flex gap-2"><span className="font-mono text-[var(--wt-text)] w-5 shrink-0">{i + 1}.</span><span><span className="text-[var(--wt-text)]">{s.title}</span> <span className="opacity-70">[{s.type}]</span></span></div>))}</div></div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Evidence register (preview)</div><div className="overflow-auto max-h-48"><table className="w-full text-[10px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-1 text-left">ID</th><th className="p-1 text-left">Label</th><th className="p-1 text-left">Value</th><th className="p-1 text-left">Source</th><th className="p-1 text-left">Status</th></tr></thead><tbody>{spec.data_points.map((d: any) => <tr key={d.id} className="border-b border-[var(--wt-border)]/50"><td className="p-1 font-mono">{d.id}</td><td className="p-1">{d.label}</td><td className="p-1 font-mono">{String(d.value)}</td><td className="p-1">{d.source}</td><td className="p-1">{d.status}</td></tr>)}</tbody></table></div></div>
          </div>
        </div>
      </div>
    </div>
  );
}
