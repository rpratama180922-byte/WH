import React, { useState } from 'react';
import { Check, Copy, FlaskConical, Play, ShieldCheck } from 'lucide-react';
import { Panel } from '../../components/ui/TerminalPrimitives.tsx';
import { MermaidDiagramCanvas } from '../../components/architecture/MermaidDiagramCanvas.tsx';
import type { EconoSingleStockReport } from '../../lib/econophysicsTypes.ts';
import {
  ECONO_ACADEMIC_REFERENCES,
  ECONO_ACCEPTANCE_CHECKLIST,
  ECONO_MERMAID_DIAGRAMS,
  ECONO_ROADMAP_PHASES,
  ECONO_SEPARATION_TABLE,
  type EconoAiResearchResponse,
  type EconoOverviewResponse,
  type EconoPromptMode,
  type EconoRiskHandoffPayload,
} from './econoUiTypes.ts';

interface ReportAiProps {
  overview: EconoOverviewResponse | null;
  report: EconoSingleStockReport | null;
  handoff: EconoRiskHandoffPayload | null;
  aiResult: EconoAiResearchResponse | null;
  aiLoading: boolean;
  onRunAi: (mode: EconoPromptMode, customQuestion: string) => void;
  onFetchHandoff: () => void;
}

const PROMPT_MODE_META: Array<{ mode: EconoPromptMode; label: string; desc: string }> = [
  { mode: 'SINGLE_STOCK', label: '1. Analisis Saham Tunggal', desc: 'Distribusi, fat tails, Hurst, MF-DFA, entropi, rezim, dan Amihud.' },
  { mode: 'FULL_MARKET', label: '2. Analisis Pasar Menyeluruh', desc: 'RMT Marchenko-Pastur, mode pasar/sektor, jaringan, dan herding CSAD.' },
  { mode: 'REGIME_SHIFT', label: '3. Deteksi Perubahan Rezim', desc: 'Change-points, bubble-like dynamics, false-positive caveats, contagion.' },
  { mode: 'STOCK_NETWORK', label: '4. Analisis Jaringan Saham', desc: 'Eigenvector/betweenness centrality, komunitas, dan peringatan non-kausalitas.' },
];

export function ReportAndAiResearchView({
  overview,
  report,
  handoff,
  aiResult,
  aiLoading,
  onRunAi,
  onFetchHandoff,
}: ReportAiProps) {
  const [selectedMode, setSelectedMode] = useState<EconoPromptMode>('SINGLE_STOCK');
  const [customQuestion, setCustomQuestion] = useState<string>('');
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [showMasterPrompt, setShowMasterPrompt] = useState<boolean>(false);

  const handleCopyReport = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.structuredTextReport);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      setCopiedReport(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Section 16 & 17 AI Econophysics Research Lab */}
      <Panel
        title="AI Econophysics Research Analyst (Bagian 16 & 17 Blueprint)"
        subtitle="Sintesis ilmiah berbasis data empiris teraudit BEI. Dilarang mengarang angka, wajib mencantumkan NOT AVAILABLE bila data absen, dan dilarang mengeluarkan sinyal BUY/SELL otomatis."
        actions={
          <button
            type="button"
            onClick={() => setShowMasterPrompt((v) => !v)}
            className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
          >
            <span>{showMasterPrompt ? 'Sembunyikan Master Prompt' : 'Lihat Master System Prompt (Bag. 16)'}</span>
          </button>
        }
      >
        {showMasterPrompt && overview && (
          <pre className="mb-4 p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] font-mono whitespace-pre-wrap leading-relaxed max-h-[260px] overflow-y-auto">
            {overview.masterPrompt}
          </pre>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5 mb-3">
          {PROMPT_MODE_META.map((item) => {
            const active = selectedMode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => setSelectedMode(item.mode)}
                className={`text-left p-2.5 rounded border transition-colors ${
                  active
                    ? 'border-[#0284C7] bg-[#0284C7]/10 text-[var(--wt-text)]'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--wt-text)]">{item.label}</div>
                <div className="text-[11px] mt-0.5 leading-snug">{item.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder="Opsional: ajukan hipotesis atau pertanyaan riset spesifik (mis. uji stabilitas tail risk 60D)..."
            className="flex-1 h-9 px-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-xs"
          />
          <button
            type="button"
            onClick={() => onRunAi(selectedMode, customQuestion)}
            disabled={aiLoading || !report}
            className="wt-btn-primary !h-9 !px-4 text-xs disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{aiLoading ? 'Menyusun Sintesis Ilmiah...' : 'Jalankan AI Research Analyst'}</span>
          </button>
        </div>

        {aiResult && (
          <div className="mt-4 p-4 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] space-y-2">
            <div className="text-[11px] font-mono text-[var(--wt-muted)] flex flex-wrap gap-x-3 gap-y-1 border-b border-[var(--wt-border)] pb-2">
              <span>Mode: {aiResult.mode}</span>
              <span>·</span>
              <span>Ticker: {aiResult.ticker}</span>
              <span>·</span>
              <span>Provider: {aiResult.provider}</span>
              <span>·</span>
              <span>Model: {aiResult.model}</span>
              <span>·</span>
              <span>Experiment: {aiResult.experimentId}</span>
            </div>
            <pre className="text-xs font-sans whitespace-pre-wrap leading-relaxed text-[var(--wt-text)]">
              {aiResult.analysisMarkdown}
            </pre>
          </div>
        )}
      </Panel>

      {/* Section 12 Plain-Text Structured Report + Controlled Handoff API */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Panel
            title="Format Laporan Riset Saham Terstruktur (Bagian 12 Blueprint)"
            subtitle={report ? `${report.audit.ticker} · Experiment ${report.experimentId} · Dataset ${report.datasetVersion}` : 'Pilih saham'}
            actions={
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                disabled={!report}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] disabled:opacity-50"
              >
                {copiedReport ? <Check className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedReport ? 'Tersalin' : 'Salin Laporan'}</span>
              </button>
            }
          >
            {report ? (
              <pre className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11.5px] font-mono whitespace-pre-wrap leading-relaxed max-h-[420px] overflow-y-auto">
                {report.structuredTextReport}
              </pre>
            ) : (
              <p className="text-xs text-[var(--wt-muted)]">Laporan riset akan muncul setelah saham BEI dianalisis.</p>
            )}
          </Panel>
        </div>

        <div className="xl:col-span-5">
          <Panel
            title="Controlled Read-Only Risk Handoff API"
            subtitle="Endpoint /api/econophysics/handoff/:ticker — hanya mengekspor konteks risiko statistik, tradingSignalIncluded = false."
            actions={
              <button
                type="button"
                onClick={onFetchHandoff}
                disabled={!report}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Muat Payload Handoff</span>
              </button>
            }
          >
            {handoff ? (
              <div className="space-y-2.5">
                <div className="p-2 rounded border border-[#059669]/40 bg-[#059669]/5 text-[11px] font-mono">
                  tradingSignalIncluded: <strong>{String(handoff.tradingSignalIncluded)}</strong> · sourceModule: <strong>{handoff.sourceModule}</strong>
                </div>
                <pre className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] font-mono whitespace-pre-wrap max-h-[340px] overflow-y-auto">
                  {JSON.stringify(handoff, null, 2)}
                </pre>
              </div>
            ) : (
              <p className="text-xs text-[var(--wt-muted)]">
                Klik &ldquo;Muat Payload Handoff&rdquo; untuk menginspeksi kontrak JSON read-only yang aman dikonsumsi modul Risk/Quant tanpa menghasilkan sinyal transaksi.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

interface GovernanceProps {
  overview: EconoOverviewResponse | null;
  report: EconoSingleStockReport | null;
  onRegisterExperiment: (payload: {
    hypothesis: string;
    tickerUniverse: string[];
    method: string;
    dateRange: string;
    parameterSet: Record<string, string | number | boolean>;
    resultMetrics: Record<string, string | number | boolean | null>;
    limitations: string[];
    randomSeed: number | null;
    datasetVersion?: string;
    status: 'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE';
  }) => Promise<boolean>;
}

export function ArchitectureGovernanceView({
  overview,
  report,
  onRegisterExperiment,
}: GovernanceProps) {
  const [activeDiagramId, setActiveDiagramId] = useState<string>(ECONO_MERMAID_DIAGRAMS[0].id);
  const [hypothesis, setHypothesis] = useState<string>(
    'Uji apakah return harian saham BEI memiliki ekor berat (excess kurtosis > 3) dan klasterisasi volatilitas signifikan dibanding distribusi Gaussian.'
  );
  const [method, setMethod] = useState<string>('Distribution + DFA/MF-DFA + RMT Marchenko-Pastur');
  const [status, setStatus] = useState<'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE'>('COMPLETED');
  const [savingExp, setSavingExp] = useState<boolean>(false);

  const activeDiagram =
    ECONO_MERMAID_DIAGRAMS.find((d) => d.id === activeDiagramId) ?? ECONO_MERMAID_DIAGRAMS[0];

  const handleSaveExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hypothesis.trim() || !report) return;
    setSavingExp(true);
    try {
      await onRegisterExperiment({
        hypothesis: hypothesis.trim(),
        tickerUniverse: [report.audit.ticker],
        method: method.trim() || 'Econophysics Multi-Method',
        dateRange: `${report.audit.periodStart ?? 'N/A'}..${report.audit.periodEnd ?? 'N/A'}`,
        parameterSet: {
          returnType: report.distribution.returnType,
          totalBars: report.audit.totalBars,
          hurstConsensus: report.scaling.hurstConsensus ?? 0,
        },
        resultMetrics: {
          excessKurtosis: report.distribution.excessKurtosis,
          ksDistance: report.distribution.ksDistanceNormal,
          hurstConsensus: report.scaling.hurstConsensus,
          currentRegime: report.regime.currentRegime,
        },
        limitations: report.limitations.length > 0 ? report.limitations : ['Data EOD harian; Order Book L2 NOT AVAILABLE.'],
        randomSeed: 42,
        datasetVersion: report.datasetVersion,
        status,
      });
    } finally {
      setSavingExp(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mermaid Architecture Diagrams */}
      <Panel
        title="Diagram Arsitektur & Pipeline Riset Econophysics (Mermaid Live Vector)"
        subtitle="Pilih salah satu dari 3 diagram blueprint resmi untuk diperiksa, diperbesar, atau diekspor ke SVG/PNG."
      >
        <div className="flex flex-wrap gap-2 mb-3">
          {ECONO_MERMAID_DIAGRAMS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveDiagramId(d.id)}
              className={
                d.id === activeDiagram.id
                  ? 'wt-btn-primary !h-8 !px-3 text-xs'
                  : 'wt-btn-secondary !h-8 !px-3 text-xs'
              }
            >
              {d.title}
            </button>
          ))}
        </div>
        <p className="text-xs text-[var(--wt-muted)] mb-3">{activeDiagram.subtitle}</p>
        <MermaidDiagramCanvas
          diagramId={activeDiagram.id}
          title={activeDiagram.title}
          code={activeDiagram.code}
          exportBaseName={activeDiagram.id}
        />
      </Panel>

      {/* Experiment Registration Form & Registry */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5">
          <Panel
            title="Registrasi Eksperimen Reproducible (Bagian 14)"
            subtitle="Menyimpan hipotesis, parameter set, versi dataset, random seed, dan keterbatasan (memerlukan autentikasi sesi)."
          >
            <form onSubmit={(e) => void handleSaveExperiment(e)} className="space-y-3 text-xs">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Hipotesis Riset</span>
                <textarea
                  rows={3}
                  value={hypothesis}
                  onChange={(e) => setHypothesis(e.target.value)}
                  className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-xs"
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Metodologi</span>
                <input
                  type="text"
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-xs"
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-[var(--wt-muted)]">Status Eksperimen</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE')}
                  className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
                >
                  <option value="REGISTERED">REGISTERED (Pra-Registrasi)</option>
                  <option value="COMPLETED">COMPLETED (Selesai Teraudit)</option>
                  <option value="INCONCLUSIVE">INCONCLUSIVE (Bukti Belum Konklusif)</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={savingExp || !report}
                className="wt-btn-primary !h-8 !px-3.5 text-xs disabled:opacity-50"
              >
                <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingExp ? 'Menyimpan...' : `Catat Eksperimen (${report?.audit.ticker ?? '—'})`}</span>
              </button>
            </form>
          </Panel>
        </div>

        <div className="xl:col-span-7">
          <Panel
            title={`Experiment Registry (${overview?.experiments.length ?? 0} tercatat)`}
            subtitle="Rekam jejak eksperimen yang dapat direproduksi lengkap dengan dataset_version dan limitations."
          >
            {overview && overview.experiments.length > 0 ? (
              <div className="overflow-x-auto max-h-[300px]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                      <th className="py-1.5 pr-2">Experiment ID</th>
                      <th className="py-1.5 px-2">Universe</th>
                      <th className="py-1.5 px-2">Metode & Hipotesis</th>
                      <th className="py-1.5 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--wt-border)]">
                    {overview.experiments.map((exp) => (
                      <tr key={exp.experiment_id}>
                        <td className="py-2 pr-2 font-mono text-[11px] align-top">
                          <div className="font-semibold text-[var(--wt-text)]">{exp.experiment_id}</div>
                          <div className="text-[10px] text-[var(--wt-muted)]">{exp.dataset_version}</div>
                        </td>
                        <td className="py-2 px-2 font-mono align-top">{exp.ticker_universe.join(', ')}</td>
                        <td className="py-2 px-2 align-top">
                          <div className="font-medium text-[var(--wt-text)]">{exp.method}</div>
                          <div className="text-[11px] text-[var(--wt-muted)]">{exp.hypothesis}</div>
                        </td>
                        <td className="py-2 pl-2 text-right font-mono align-top">{exp.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-[var(--wt-muted)]">Belum ada eksperimen tersimpan di registry.</p>
            )}
          </Panel>
        </div>
      </div>

      {/* Section 22 Separation Matrix & Section 19 Roadmap */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Panel
            title="Matriks Pemisahan Modul (Bagian 22 — Anti-Campur Aduk)"
            subtitle="Batas tegas antara Econophysics Intelligence (laboratorium riset) dan Algorithmic Trading."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                    <th className="py-2 pr-2">Dimensi</th>
                    <th className="py-2 px-2">Econophysics Intelligence</th>
                    <th className="py-2 pl-2">Algorithmic Trading</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wt-border)]">
                  {ECONO_SEPARATION_TABLE.map((row) => (
                    <tr key={row.dimension}>
                      <td className="py-2 pr-2 font-semibold text-[var(--wt-text)] align-top">{row.dimension}</td>
                      <td className="py-2 px-2 text-[var(--wt-muted)] align-top">{row.econophysics}</td>
                      <td className="py-2 pl-2 text-[var(--wt-muted)] align-top">{row.algoTrading}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-5">
          <Panel
            title="Roadmap Implementasi 5 Fase (Bagian 19)"
            subtitle="Seluruh 5 fase blueprint telah aktif dalam modul laboratorium ini."
          >
            <div className="space-y-2.5 text-xs">
              {ECONO_ROADMAP_PHASES.map((ph) => (
                <div key={ph.phase} className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--wt-text)]">{ph.phase} — {ph.title}</span>
                    <span className="font-mono text-[10.5px] text-[#059669] dark:text-[#34D399]">{ph.status}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--wt-muted)]">
                    {ph.deliverables.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      {/* Section 18.3 Acceptance Checklist (17 items) & Academic References */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7">
          <Panel
            title="Checklist Acceptance Criteria Blueprint (Bagian 18.3 — 17 Kriteria)"
            subtitle="Verifikasi menyeluruh cakupan ilmiah, kejujuran data, dan batasan keamanan."
          >
            <div className="overflow-x-auto max-h-[340px]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[var(--wt-surface)]">
                  <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                    <th className="py-1.5 pr-2">Kode</th>
                    <th className="py-1.5 px-2">Kriteria Blueprint</th>
                    <th className="py-1.5 pl-2">Implementasi Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wt-border)]">
                  {ECONO_ACCEPTANCE_CHECKLIST.map((item) => (
                    <tr key={item.code}>
                      <td className="py-1.5 pr-2 font-mono font-semibold text-[#059669] dark:text-[#34D399] align-top">{item.code}</td>
                      <td className="py-1.5 px-2 text-[var(--wt-text)] align-top">{item.criterion}</td>
                      <td className="py-1.5 pl-2 text-[11px] text-[var(--wt-muted)] align-top">{item.verification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-5">
          <Panel
            title="Referensi Akademik Kunci (Bagian 21)"
            subtitle="Landasan literatur ekonofisika, statistical finance, RMT, MF-DFA, dan herding."
          >
            <div className="space-y-2.5 text-xs">
              {ECONO_ACADEMIC_REFERENCES.map((ref) => (
                <div key={ref.title} className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="font-semibold text-[var(--wt-text)]">
                    {ref.authors} ({ref.year})
                  </div>
                  <div className="italic text-[11px] text-[var(--wt-text)] mt-0.5">{ref.title}</div>
                  <div className="text-[11px] text-[var(--wt-muted)] mt-0.5">{ref.relevance}</div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      {/* Research Audit Log */}
      <Panel
        title={`Research Audit Log (${overview?.auditLog.length ?? 0} aktivitas terakhir)`}
        subtitle="Jejak audit otomatis setiap eksekusi analisis saham, RMT, simulasi ABM, AI Research, dan registrasi eksperimen."
      >
        {overview && overview.auditLog.length > 0 ? (
          <div className="overflow-x-auto max-h-[260px]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[var(--wt-surface)]">
                <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                  <th className="py-1.5 pr-2">Timestamp</th>
                  <th className="py-1.5 px-2">Service</th>
                  <th className="py-1.5 px-2">Aksi</th>
                  <th className="py-1.5 pl-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wt-border)]">
                {overview.auditLog.slice(0, 30).map((log) => (
                  <tr key={log.id}>
                    <td className="py-1.5 pr-2 font-mono text-[10.5px] text-[var(--wt-muted)] whitespace-nowrap">{log.timestamp.replace('T', ' ').slice(0, 19)}</td>
                    <td className="py-1.5 px-2 font-mono text-[10.5px] text-[var(--wt-text)] whitespace-nowrap">{log.service}</td>
                    <td className="py-1.5 px-2 font-mono text-[10.5px] whitespace-nowrap">{log.action}</td>
                    <td className="py-1.5 pl-2 text-[11px] text-[var(--wt-muted)]">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-[var(--wt-muted)]">Belum ada catatan audit log.</p>
        )}
      </Panel>
    </div>
  );
}
