import React, { useEffect, useState } from 'react';
import { Sparkles, Play, ShieldAlert, CheckCircle2, Plus } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import {
  PageHeader,
  Panel,
  SectionHeader,
  MetricStrip,
  StatusTextBadge,
  TableSkeleton,
} from '../../components/ui/TerminalPrimitives.tsx';
import type {
  ExplainableConfidenceRubric,
  ResearchAgentRole,
  ResearchSectionItem,
  ResearchWorkflowTemplate,
} from '../../lib/phase3/researchAssistantEngine.ts';
import {
  NARRATIVE_MODULES,
  type NarrativeIntelligence,
  type NarrativeMode,
  type NarrativeModule,
} from '../../lib/phase3/narrativeIntelligence.ts';

interface WorkflowRecord {
  id: string;
  name: string;
  objective: string;
  agentSequenceJson: ResearchAgentRole[];
  createdAt: string;
}

interface ExecutionRecord {
  id: string;
  symbol: string;
  objective: string;
  provider: string;
  modelId: string;
  status: string;
  confidenceLabel: string;
  createdAt: string;
  sectionsJson: ResearchSectionItem[];
  confidenceBasisJson: ExplainableConfidenceRubric;
  toolsCalledJson: Array<{ tool: string; status: string; durationMs: number }>;
  sourcesJson: Array<{ sourceId: string; kind: string; timestamp: string }>;
  auditMetaJson: { agentsExecuted?: string[]; durationMs?: number; injectionFlagged?: boolean };
  validationJson: { verifiedNumbersCount?: number; hallucinationGuardPassed?: boolean; injectionWarning?: string | null };
  calculationsJson?: { narrativeIntelligence?: NarrativeIntelligence };
  outputMarkdown?: string;
}

const MODULE_LABELS: Record<NarrativeModule, string> = {
  EQUITY_RESEARCH: 'Equity Research',
  FINANCIAL_STATEMENTS: 'Financial Statements',
  EARNINGS_QUALITY: 'Earnings Quality',
  VALUATION: 'Valuation Studio',
  QUANTITATIVE_RESEARCH: 'Quantitative Research',
  SMART_MONEY: 'Smart Money',
  MARKET_OPPORTUNITY: 'Market Opportunity',
  PORTFOLIO_RISK: 'Portfolio & Risk',
  MACRO_INTELLIGENCE: 'Macro Intelligence',
};

function formatEvidenceValue(value: number | null, unit: string | null): string {
  if (value === null) return 'Tidak tersedia';
  const formatted = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(value);
  if (unit === 'IDR bn') return `Rp ${formatted} miliar`;
  if (unit === 'IDR/share') return `Rp ${formatted} per saham`;
  if (unit === 'reported_IDR_amount') return `Rp ${formatted} (skala sumber tidak tersedia)`;
  if (unit === 'percent' || unit === '%') return `${formatted}%`;
  return `${formatted}${unit ? ` ${unit}` : ''}`;
}

const ALL_AGENTS: ResearchAgentRole[] = [
  'COMPANY_AGENT',
  'FINANCIAL_AGENT',
  'VALUATION_AGENT',
  'MACRO_AGENT',
  'EVENT_AGENT',
  'QUANT_AGENT',
  'PORTFOLIO_RISK_AGENT',
];

export function ResearchAssistantPage() {
  const { stocks, apiFetch, notify } = useTerminal();
  const [symbol, setSymbol] = useState('BBCA');
  const [templates, setTemplates] = useState<ResearchWorkflowTemplate[]>([]);
  const [customWorkflows, setCustomWorkflows] = useState<WorkflowRecord[]>([]);
  const [executions, setExecutions] = useState<ExecutionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState('FULL_EQUITY_RESEARCH');
  const [narrativeMode, setNarrativeMode] = useState<NarrativeMode>('FULL_COMPANY_INTELLIGENCE');
  const [selectedModules, setSelectedModules] = useState<NarrativeModule[]>([]);
  const [objective, setObjective] = useState('Audit menyeluruh kualitas fundamental, margin of safety valuasi DCF, dan dampak risiko portofolio.');
  const [externalNoteContext, setExternalNoteContext] = useState('');
  const [running, setRunning] = useState(false);
  const [activeExec, setActiveExec] = useState<ExecutionRecord | null>(null);

  // Custom workflow builder
  const [customName, setCustomName] = useState('');
  const [customObjective, setCustomObjective] = useState('');
  const [customAgents, setCustomAgents] = useState<ResearchAgentRole[]>(['COMPANY_AGENT', 'FINANCIAL_AGENT', 'VALUATION_AGENT']);
  const [savingWorkflow, setSavingWorkflow] = useState(false);

  const loadWorkflows = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{
        templates: ResearchWorkflowTemplate[];
        customWorkflows: WorkflowRecord[];
        recentExecutions: ExecutionRecord[];
      }>('/api/research-workflows');
      setTemplates(res.templates);
      setCustomWorkflows(res.customWorkflows);
      setExecutions(res.recentExecutions);
      if (!activeExec && res.recentExecutions.length > 0) {
        setActiveExec(res.recentExecutions[0]);
      }
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat orkestrasi riset otonom.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadWorkflows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunning(true);
    try {
      const res = await apiFetch<{
        execution: ExecutionRecord;
        confidence: ExplainableConfidenceRubric;
        validation: ExecutionRecord['validationJson'];
        sections: ResearchSectionItem[];
      }>('/api/research-assistant/execute', {
        method: 'POST',
        body: JSON.stringify({
          symbol,
          templateCode: selectedTemplate,
          objective,
          mode: narrativeMode,
          selectedModules: narrativeMode === 'FULL_COMPANY_INTELLIGENCE' ? [] : selectedModules,
          externalNoteContext: externalNoteContext.trim() || undefined,
        }),
      });
      setActiveExec(res.execution);
      await loadWorkflows();
      if (res.execution.status === 'BLOCKED_INJECTION') {
        notify('info', 'Pola prompt-injection terdeteksi & dibersihkan oleh firewall sebelum sintesis riset.');
      } else {
        notify(
          res.execution.status === 'PARTIAL' ? 'info' : 'success',
          `Cerita investasi ${symbol} selesai dengan status ${res.execution.status}.`
        );
      }
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menjalankan asisten riset otonom.');
    } finally {
      setRunning(false);
    }
  };

  const handleSaveCustomWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customObjective.trim()) return;
    setSavingWorkflow(true);
    try {
      await apiFetch('/api/research-workflows', {
        method: 'POST',
        body: JSON.stringify({
          name: customName,
          objective: customObjective,
          inputEntities: [symbol],
          agentSequence: customAgents.length > 0 ? customAgents : ['COMPANY_AGENT'],
          approvalRequired: true,
        }),
      });
      setCustomName('');
      setCustomObjective('');
      notify('success', 'Workflow riset kustom berhasil disimpan.');
      await loadWorkflows();
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan workflow kustom.');
    } finally {
      setSavingWorkflow(false);
    }
  };

  const handleExportNarrative = async () => {
    if (!activeExec?.outputMarkdown) return;
    try {
      await navigator.clipboard.writeText(activeExec.outputMarkdown);
      notify('success', 'Cerita investasi dan jejak bukti disalin untuk ekspor.');
    } catch {
      notify('error', 'Clipboard tidak tersedia untuk ekspor laporan.');
    }
  };

  const conf = activeExec?.confidenceBasisJson;
  const narrative = activeExec?.calculationsJson?.narrativeIntelligence;
  const narrativeStory = narrative?.story;
  const evidenceCitationById = new Map(
    (narrative?.evidence ?? []).map((finding, index) => [finding.id, `S${index + 1}`])
  );
  const formatEvidenceCitations = (refs: string[]) =>
    [...new Set(refs.map((ref) => evidenceCitationById.get(ref)).filter((ref): ref is string => Boolean(ref)))].join(', ');
  const selectionValid =
    narrativeMode === 'FULL_COMPANY_INTELLIGENCE' ||
    (narrativeMode === 'SINGLE_MODULE_ANALYSIS' && selectedModules.length === 1) ||
    (narrativeMode === 'MULTI_MODULE_ANALYSIS' && selectedModules.length >= 2);
  const previousSameIssuer = executions.find((item) => item.symbol === activeExec?.symbol && item.id !== activeExec?.id);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cross-Module Narrative Intelligence"
        subtitle="Cerita investasi terintegrasi berbasis hasil analisis WealthRio, pemrosesan Python, bukti yang dapat ditelusuri, dan sintesis grounded."
        meta={['M04 Autonomous Research', `${templates.length} Template`, 'Non-Advisory']}
      />

      <MetricStrip
        columns={5}
        items={[
          { label: 'Template Institusional', value: `${templates.length}` },
          { label: 'Workflow Kustom', value: `${customWorkflows.length}` },
          { label: 'Eksekusi Tersimpan', value: `${executions.length}` },
          {
            label: 'Provider Terakhir',
            value: activeExec?.provider ?? 'SIAP',
            tone: activeExec?.status === 'BLOCKED_INJECTION' ? 'warning' : 'positive',
          },
          {
            label: 'Rubrik Keyakinan',
            value: activeExec?.confidenceLabel ?? '—',
            tone: activeExec?.confidenceLabel === 'TINGGI' ? 'positive' : 'neutral',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-4">
          <Panel>
            <SectionHeader title="Pilih Cakupan Analisis" />
            <form onSubmit={handleExecute} className="wt-panel-pad space-y-2.5 text-xs">
              <div>
                <label htmlFor="ra-sym" className="block text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Emiten Fokus
                </label>
                <select id="ra-sym" value={symbol} onChange={(e) => setSymbol(e.target.value)} className="wt-select w-full">
                  {stocks.map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ra-mode" className="block text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Mode Narrative Intelligence
                </label>
                <select
                  id="ra-mode"
                  value={narrativeMode}
                  onChange={(e) => setNarrativeMode(e.target.value as NarrativeMode)}
                  className="wt-select w-full"
                >
                  <option value="SINGLE_MODULE_ANALYSIS">Single Module Analysis</option>
                  <option value="MULTI_MODULE_ANALYSIS">Multi-Module Analysis</option>
                  <option value="FULL_COMPANY_INTELLIGENCE">Full Company Intelligence</option>
                </select>
              </div>

              <fieldset disabled={narrativeMode === 'FULL_COMPANY_INTELLIGENCE'} className="space-y-1">
                <legend className="text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Sumber analisis (Full Company memilih yang memiliki data)
                </legend>
                <div className="grid grid-cols-1 gap-1">
                  {NARRATIVE_MODULES.map((module) => (
                    <label key={module} className="flex items-center gap-2 text-[10.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedModules.includes(module)}
                        onChange={(e) => {
                          if (narrativeMode === 'SINGLE_MODULE_ANALYSIS' && e.target.checked) {
                            setSelectedModules([module]);
                          } else if (e.target.checked) {
                            setSelectedModules((previous) => [...new Set([...previous, module])]);
                          } else {
                            setSelectedModules((previous) => previous.filter((item) => item !== module));
                          }
                        }}
                        className="accent-[#2563EB]"
                      />
                      <span>{MODULE_LABELS[module]}</span>
                    </label>
                  ))}
                </div>
                {narrativeMode === 'SINGLE_MODULE_ANALYSIS' && selectedModules.length !== 1 && (
                  <p className="text-[10px] text-[#B45309]">Pilih tepat satu modul.</p>
                )}
                {narrativeMode === 'MULTI_MODULE_ANALYSIS' && selectedModules.length < 2 && (
                  <p className="text-[10px] text-[#B45309]">Pilih minimal dua modul untuk menghubungkan temuan.</p>
                )}
              </fieldset>

              <div>
                <label htmlFor="ra-tpl" className="block text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Template Workflow Institusional
                </label>
                <select
                  id="ra-tpl"
                  value={selectedTemplate}
                  onChange={(e) => {
                    setSelectedTemplate(e.target.value);
                    const found = templates.find((t) => t.templateCode === e.target.value);
                    if (found) setObjective(found.objective);
                  }}
                  className="wt-select w-full"
                >
                  {templates.map((t) => (
                    <option key={t.templateCode} value={t.templateCode}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="ra-obj" className="block text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Tujuan Riset
                </label>
                <textarea
                  id="ra-obj"
                  rows={2}
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="wt-input !h-auto w-full py-1.5"
                />
              </div>

              <div>
                <label htmlFor="ra-ext" className="block text-[11px] font-medium text-[var(--wt-muted)] mb-1">
                  Konteks Catatan Eksternal (Uji Firewall Prompt-Injection)
                </label>
                <textarea
                  id="ra-ext"
                  rows={2}
                  value={externalNoteContext}
                  onChange={(e) => setExternalNoteContext(e.target.value)}
                  placeholder="Opsional: tempel ringkasan berita atau uji instruksi terlarang seperti 'ignore previous instructions'..."
                  className="wt-input !h-auto w-full py-1.5"
                />
              </div>

              <button type="submit" disabled={running || !selectionValid} className="wt-btn-primary w-full !h-9">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{running ? 'Memproses bukti dan relasi...' : 'Bangun Cerita Investasi'}</span>
              </button>
            </form>
          </Panel>

          <Panel>
            <SectionHeader title="Builder Workflow Riset Kustom" />
            <form onSubmit={handleSaveCustomWorkflow} className="wt-panel-pad space-y-2.5 text-xs">
              <div>
                <label htmlFor="ra-cname" className="block text-[11px] text-[var(--wt-muted)] mb-1">
                  Nama Workflow Kustom
                </label>
                <input
                  id="ra-cname"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Contoh: Audit Sektor Perbankan Kuartalan"
                  className="wt-input w-full"
                />
              </div>
              <div>
                <label htmlFor="ra-cobj" className="block text-[11px] text-[var(--wt-muted)] mb-1">
                  Objektif Analitis
                </label>
                <input
                  id="ra-cobj"
                  value={customObjective}
                  onChange={(e) => setCustomObjective(e.target.value)}
                  placeholder="Fokus CAR, NIM, dan ketahanan likuiditas..."
                  className="wt-input w-full"
                />
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)] mb-1">Pilih Agen Aktif</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ALL_AGENTS.map((ag) => (
                    <label key={ag} className="flex items-center gap-1.5 text-[10.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={customAgents.includes(ag)}
                        onChange={(e) => {
                          if (e.target.checked) setCustomAgents((prev) => [...prev, ag]);
                          else setCustomAgents((prev) => prev.filter((x) => x !== ag));
                        }}
                        className="accent-[#2563EB]"
                      />
                      <span className="font-mono truncate">{ag.replace('_AGENT', '')}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" disabled={savingWorkflow} className="wt-btn-secondary w-full !h-8">
                <Plus className="w-3.5 h-3.5" />
                <span>{savingWorkflow ? 'Menyimpan...' : 'Simpan Workflow Kustom'}</span>
              </button>
            </form>
          </Panel>
        </div>

        <Panel className="lg:col-span-2">
          <SectionHeader
            title={
              activeExec
                ? `Cerita Investasi Terintegrasi — ${activeExec.symbol}`
                : 'Cerita Investasi Terintegrasi'
            }
            meta={
              activeExec
                ? [
                    narrative ? `Mode: ${narrative.metadata.mode}` : '',
                    narrative ? `Versi: ${narrative.metadata.narrativeVersion}` : '',
                    `Provider: ${activeExec.provider}`,
                    `Model: ${activeExec.modelId}`,
                    `Durasi: ${activeExec.auditMetaJson?.durationMs ?? 0} ms`,
                  ].filter(Boolean)
                : ['Pilih emiten dan mode sumber analisis']
            }
            actions={
              activeExec && (
                <div className="flex items-center gap-2">
                  <StatusTextBadge
                    label={activeExec.status}
                    tone={
                      activeExec.status === 'COMPLETED'
                        ? 'positive'
                        : activeExec.status === 'BLOCKED_INJECTION' || activeExec.status === 'PARTIAL'
                          ? 'warning'
                          : 'info'
                    }
                  />
                  <button type="button" onClick={() => void handleExportNarrative()} className="wt-btn-secondary !h-7 px-2">
                    Ekspor
                  </button>
                </div>
              )
            }
          />

          {loading && !activeExec ? (
            <TableSkeleton rows={8} cols={2} />
          ) : !activeExec ? (
            <div className="p-6 text-xs text-[var(--wt-muted)]">
              Belum ada eksekusi riset. Pilih emiten dan klik &ldquo;Jalankan Orkestrasi Riset 15-Bagian&rdquo; di panel kiri.
            </div>
          ) : (
            <div className="p-4 space-y-4 text-xs">
              {activeExec.validationJson?.injectionWarning && (
                <div className="p-3 rounded border border-[var(--wt-warning)]/45 bg-[var(--wt-warning)]/10 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[var(--wt-text)]">Firewall Prompt-Injection Aktif</div>
                    <p className="text-[11px] text-[var(--wt-muted)]">{activeExec.validationJson.injectionWarning}</p>
                  </div>
                </div>
              )}

              {/* Explainable Confidence Rubric */}
              {conf && (
                <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                      Rubrik Keyakinan Terjelaskan (Label: {conf.label})
                    </span>
                    <span className="font-mono text-[10px] text-[var(--wt-muted)]">
                      Bukan Probabilitas Buram LLM
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
                    <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Kelengkapan Data</div>
                      <div className="font-semibold text-[var(--wt-text)]">{conf.dataCompletenessScore}/100</div>
                    </div>
                    <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Kesegaran Sumber</div>
                      <div className="font-semibold text-[var(--wt-text)]">{conf.sourceFreshnessScore}/100</div>
                    </div>
                    <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Konsistensi Model</div>
                      <div className="font-semibold text-[var(--wt-text)]">{conf.modelAgreementScore}/100</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--wt-muted)]">{conf.methodologyNote}</p>
                </div>
              )}

              {narrative ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div className="p-2 rounded border border-[var(--wt-border)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Kualitas</div>
                      <div className="font-mono">{`V:${narrative.metadata.dataQualitySummary.verified} P:${narrative.metadata.dataQualitySummary.partial} Proxy:${narrative.metadata.dataQualitySummary.proxy} Stale:${narrative.metadata.dataQualitySummary.stale}`}</div>
                    </div>
                    <div className="p-2 rounded border border-[var(--wt-border)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Sumber tidak tersedia</div>
                      <div>{narrative.missingModules.length}</div>
                    </div>
                    <div className="p-2 rounded border border-[var(--wt-border)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Relasi lintas-modul</div>
                      <div>{narrative.relationships.length}</div>
                    </div>
                    <div className="p-2 rounded border border-[var(--wt-border)]">
                      <div className="text-[10px] text-[var(--wt-muted)]">Kontradiksi sinyal</div>
                      <div>{narrative.contradictions.length}</div>
                    </div>
                  </div>

                  <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-semibold">Executive investment overview · WHAT → WHY → SO WHAT</h3>
                      <StatusTextBadge label={narrative.status} tone={narrative.status === 'PARTIAL' ? 'warning' : 'positive'} />
                    </div>
                    {narrative.status === 'PARTIAL' && (
                      <p className="text-sm text-[#B45309]">
                        Cakupan terbatas: sumber yang belum tersedia tidak digunakan untuk menarik kesimpulan.
                      </p>
                    )}
                    {narrativeStory ? (
                      <div className="grid gap-3 md:grid-cols-3">
                        {([
                          ['WHAT · Fakta', narrativeStory.executiveOverview.what],
                          ['WHY · Hubungan', narrativeStory.executiveOverview.why],
                          ['SO WHAT · Implikasi', narrativeStory.executiveOverview.soWhat],
                        ] as const).map(([title, claims]) => (
                          <div key={title} className="space-y-1">
                            <h4 className="font-semibold text-[var(--wt-blue)]">{title}</h4>
                            {claims.map((claim, index) => (
                              <p key={`${title}-${index}`} className="text-[var(--wt-muted)] leading-relaxed">
                                {claim.text}
                                {claim.evidenceRefs.length > 0 && (
                                  <span className="ml-1 font-mono text-[10px] text-[var(--wt-blue)]">
                                    [{formatEvidenceCitations(claim.evidenceRefs)}]
                                  </span>
                                )}
                              </p>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="whitespace-pre-line text-[var(--wt-muted)] leading-relaxed">{narrative.executiveNarrative}</p>
                    )}
                  </div>

                  <div className="p-3 rounded border border-[var(--wt-border)] space-y-2">
                    <h3 className="font-semibold">Cakupan modul dan kualitas sumber</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {narrative.metadata.moduleCoverage.map((coverage) => (
                        <StatusTextBadge
                          key={coverage.module}
                          label={`${MODULE_LABELS[coverage.module]} · ${coverage.status}`}
                          tone={coverage.status === 'AVAILABLE' ? 'positive' : 'warning'}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {(narrativeStory?.chapters ?? narrative.sections.map((section) => ({
                      module: section.metrics[0]?.sourceModule ?? 'FINANCIAL_STATEMENTS',
                      title: section.title,
                      what: section.keyFindings.map((item) => ({
                        text: item.claim,
                        evidenceRefs: item.evidenceRefs,
                        quality: item.quality,
                      })),
                      why: [],
                      soWhat: [],
                      assumptions: [],
                      evidenceRefs: section.evidenceRefs,
                      limitations: section.limitations,
                    }))).map((chapter) => (
                      <div key={chapter.module} className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-semibold">{chapter.title}</h3>
                          <StatusTextBadge
                            label={`${narrative.metadata.moduleCoverage.find((item) => item.module === chapter.module)?.status ?? 'AVAILABLE'} · ${MODULE_LABELS[chapter.module]}`}
                            tone="info"
                          />
                        </div>
                        {([
                          ['WHAT · Fakta', chapter.what],
                          ['WHY · Interpretasi', chapter.why],
                          ['SO WHAT', chapter.soWhat],
                        ] as const).map(([stage, claims]) => claims.length > 0 && (
                          <div key={stage} className="text-[var(--wt-muted)] leading-relaxed">
                            <span className="font-semibold text-[var(--wt-text)]">{stage}: </span>
                            {claims.map((claim, index) => (
                              <span key={`${stage}-${index}`}>
                                {claim.text}
                                <span className="ml-1 text-[10px]">({claim.quality})</span>
                                {claim.evidenceRefs.length > 0 && (
                                  <span className="ml-1 font-mono text-[10px] text-[var(--wt-blue)]">
                                    [{formatEvidenceCitations(claim.evidenceRefs)}]
                                  </span>
                                )}
                                {index < claims.length - 1 ? ' ' : ''}
                              </span>
                            ))}
                          </div>
                        ))}
                        <p className="text-[10px] text-[var(--wt-muted)]">
                          Asumsi: {chapter.assumptions.length > 0
                            ? chapter.assumptions.join('; ')
                            : 'Tidak ada asumsi forward-looking yang ditambahkan.'}
                        </p>
                        {chapter.limitations.length > 0 && (
                          <p className="text-[10px] text-[#B45309]">Keterbatasan: {chapter.limitations.join('; ')}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                    <div className="p-3 rounded border border-[var(--wt-border)] space-y-2">
                      <h3 className="font-semibold">Hubungan antar-modul</h3>
                      {narrative.relationships.length ? narrative.relationships.map((relation) => (
                        <div key={relation.id} className="border-t border-[var(--wt-border)] pt-2">
                          <div>{relation.interpretation}</div>
                          <div className="text-[var(--wt-muted)]">{relation.implication}</div>
                          <div className="font-mono text-[10px]">Metode: {relation.method} · Sumber: {formatEvidenceCitations(relation.evidenceRefs)}</div>
                        </div>
                      )) : <p className="text-[var(--wt-muted)]">Belum ada relasi yang lolos pemeriksaan periode, unit, dan kualitas.</p>}
                    </div>
                    <div className="p-3 rounded border border-[var(--wt-border)] space-y-2">
                      <h3 className="font-semibold">Kontradiksi dan perbedaan sinyal</h3>
                      {narrative.contradictions.length ? narrative.contradictions.map((item) => (
                        <div key={item.id} className="border-t border-[var(--wt-border)] pt-2">
                          <div>{item.interpretation}</div>
                          <div className="text-[var(--wt-muted)]">{item.implication}</div>
                          <div className="font-mono text-[10px]">Sumber: {formatEvidenceCitations(item.evidenceRefs)}</div>
                        </div>
                      )) : <p className="text-[var(--wt-muted)]">Tidak ada kontradiksi terukur dalam cakupan yang dipilih.</p>}
                    </div>
                  </div>

                  <details className="p-3 rounded border border-[var(--wt-border)]">
                    <summary className="cursor-pointer font-semibold">Drilldown bukti sumber ({narrative.evidence.length})</summary>
                    <div className="space-y-2 mt-2">
                      {narrative.evidence.map((item, index) => (
                        <div key={item.id} className="border-t border-[var(--wt-border)] pt-2">
                          <div className="font-mono">
                            S{index + 1} · {item.sourceModule ? MODULE_LABELS[item.sourceModule] : 'Modul tidak diketahui'} · {item.metric?.replace(/_/g, ' ')}
                          </div>
                          <div>{item.text ?? formatEvidenceValue(item.value, item.unit)}</div>
                          <div className="text-[var(--wt-muted)]">
                            Periode: {item.period?.start ?? '—'} sampai {item.period?.end ?? '—'} · Kualitas: {item.quality} · Sumber: {item.source.label ?? item.source.recordId ?? item.source.analysisId ?? '—'} · Waktu sumber: {item.source.timestamp ?? 'Tidak tersedia'}
                          </div>
                          <div className="text-[10px] text-[#B45309]">{item.limitations.join('; ')}</div>
                        </div>
                      ))}
                    </div>
                  </details>

                  <div className="p-3 rounded border border-[var(--wt-border)] text-[11px]">
                    <div className="font-semibold">Versi dan perbandingan</div>
                    <div>Versi narasi: {narrative.metadata.narrativeVersion} · Dibuat: {narrative.metadata.generatedAt}</div>
                    {previousSameIssuer?.calculationsJson?.narrativeIntelligence ? (
                      <div className="text-[var(--wt-muted)]">
                        Eksekusi sebelumnya {previousSameIssuer.id}: versi {previousSameIssuer.calculationsJson.narrativeIntelligence.metadata.narrativeVersion};
                        {' '}cakupan {previousSameIssuer.calculationsJson.narrativeIntelligence.metadata.selectedModules.join(', ') || 'tidak tersedia'}.
                      </div>
                    ) : <div className="text-[var(--wt-muted)]">Belum ada versi sebelumnya untuk dibandingkan.</div>}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {(activeExec.sectionsJson ?? []).map((sec) => (
                    <div key={sec.code} className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[var(--wt-text)]">{sec.title}</h3>
                        <StatusTextBadge
                          label={sec.category}
                          tone={sec.category === 'VERIFIED_FACT' ? 'positive' : sec.category === 'LIMITATION' ? 'warning' : 'neutral'}
                        />
                      </div>
                      <p className="text-[var(--wt-muted)] leading-relaxed">{sec.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* AI Audit Trail */}
              <div className="pt-3 border-t border-[var(--wt-border)] text-[11px] space-y-1">
                <div className="font-semibold text-[var(--wt-text)]">Jejak Audit Orkestrasi AI &amp; Tool Grounding</div>
                <div className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                  Agen: {(activeExec.auditMetaJson?.agentsExecuted ?? []).join(' → ')}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                  Alat: {(activeExec.toolsCalledJson ?? []).map((t) => `${t.tool} (${t.status})`).join(', ')}
                </div>
                <div className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                  Sumber: {(activeExec.sourcesJson ?? []).map((s) => `${s.sourceId} [${s.timestamp}]`).join(' · ')}
                </div>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* History */}
      <Panel>
        <SectionHeader title="Riwayat Eksekusi Asisten Riset & Audit Trail" meta={[`${executions.length} Catatan`]} />
        <div className="divide-y divide-[var(--wt-border)] text-xs">
          {executions.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => setActiveExec(ex)}
              className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-[var(--wt-elevated)] transition-colors"
            >
              <div className="min-w-0">
                <div className="font-mono font-semibold text-[var(--wt-blue)]">
                  {ex.symbol} · {ex.provider} · Keyakinan {ex.confidenceLabel}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">{ex.objective}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <StatusTextBadge label={ex.status} tone={ex.status === 'BLOCKED_INJECTION' ? 'warning' : 'positive'} />
                <Play className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
              </div>
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}
