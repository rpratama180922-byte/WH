import React, { useMemo, useState } from 'react';
import { AlertTriangle, Brain, Cpu, Database, FlaskConical, LineChart, Network, ShieldCheck } from 'lucide-react';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';

type EngineStatus = 'UI_IMPLEMENTED' | 'BACKEND_NEEDED' | 'DATASET_NEEDED' | 'NOT_TRAINED' | 'AWAITING_VALIDATION';

const ENGINES = [
  { id:'tft', name:'Temporal Fusion Transformer (TFT)', priority:'Highest', method:'PyTorch Forecasting / PyTorch TFT', output:['Return forecast (1/5/20d)','Quantile fan','Feature importance','Temporal attention','Prediction interval'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'tcn', name:'Temporal Convolutional Network (TCN)', priority:'High', method:'Dilated causal conv + residual blocks', output:['Return/vol forecast','Direction','Error vs TFT/LSTM'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'gnn', name:'Graph Neural Network Alpha Engine', priority:'High', method:'GAT/GCN/Temporal GNN (reuse M06 relations)', output:['Alpha score','Cross-sectional ranking','Graph attention','Spillover signals'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'rl', name:'Offline Reinforcement Learning Research', priority:'Medium', method:'CQL / IQL (offline, no live trading)', output:['Policy','Risk-adjusted reward','Drawdown/turnover','OOD warning'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'ssl', name:'Self-Supervised Financial Representation', priority:'Medium', method:'Contrastive / temporal / masked TS', output:['Embeddings','Similarity','Clusters','Drift'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'conformal', name:'Conformal Prediction & Calibration', priority:'High', method:'Time-series conformal calibration', output:['Prediction interval','Empirical coverage','Calibration error'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'evt', name:'Extreme Value Theory & Tail Research', priority:'Medium', method:'GPD / POT / EVT', output:['Tail probability','Expected shortfall','Extreme quantile','Tail risk score'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'causal', name:'Causal Discovery & Counterfactual Lab', priority:'Medium', method:'PCMCI / DML / DoWhy-EconML', output:['Causal candidates','Treatment effect','Lag structure','Counterfactual'], status:'UI_IMPLEMENTED' as EngineStatus },
  { id:'robustness', name:'Adversarial Robustness & Stress Testing', priority:'High', method:'Perturbation / regime shift / missingness stress', output:['Robustness score','Degradation','Sensitivity','Failure conditions'], status:'UI_IMPLEMENTED' as EngineStatus },
];

function statusTone(s: EngineStatus) { return s === 'UI_IMPLEMENTED' ? 'warning' : 'neutral'; }
function statusLabel(s: EngineStatus) { return s.replace(/_/g,' '); }

export function AdvancedQuantitativeIntelligenceLabPage() {
  const [active, setActive] = useState(ENGINES[0].id);
  const [symbolUniverse, setSymbolUniverse] = useState('LQ45');
  const [horizon, setHorizon] = useState('20D');
  const engine = ENGINES.find(e=>e.id===active) ?? ENGINES[0];
  const [experiments] = useState<any[]>([]); // no fake experiments

  const checklist = [
    'Point-in-time data / no look-ahead',
    'Time-aware split + embargo/purged validation (when configured)',
    'Train-only normalization',
    'Dataset/model versioning & reproducibility',
    'Out-of-sample validation before "Production Ready"',
  ];

  return (
    <div className="space-y-4" data-testid="advanced-quant-intelligence-lab">
      <Panel title="Advanced Quantitative Intelligence Lab" subtitle="Pusat riset kuantitatif lanjutan (Modul 03) — workspace terpadu 9 capability. Hasil model hanya ditampilkan jika eksperimen nyata tervalidasi.">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Research Engines" value={String(ENGINES.length)} subValue="9 capability dalam 1 halaman" />
            <KpiMetric label="Experiments" value={String(experiments.length)} subValue={experiments.length ? 'Tersimpan' : 'No Experiment Yet'} tone={experiments.length ? 'positive' : 'warning'} />
            <KpiMetric label="Validated Models" value="0" subValue="Awaiting Validation" tone="warning" />
            <KpiMetric label="Data Status" value="INSUFFICIENT / PARTIAL" subValue="Tergantung dataset & pipeline" tone="warning" />
            <KpiMetric label="Governance" value="M07 Required" subValue="Model registry/lineage existing" />
          </div>
          <div className="rounded-xl border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 p-3 text-[11px] text-[var(--wt-muted)] flex gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
            <div><span className="font-semibold text-[var(--wt-warning)]">Status jujur:</span> UI/workspace terintegrasi tersedia. Engine ML berat (TFT/TCN/GNN/RL/SSL/Conformal/EVT/Causal/Robustness) butuh dependency Python + dataset + training pipeline + out-of-sample validation sebelum hasil dipakai. Tidak ada angka prediksi dummy.</div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4">
        <Panel title="Research Capabilities" subtitle="Pilih engine (internal workspace, bukan menu terpisah).">
          <div className="p-2 space-y-1">
            {ENGINES.map((e) => (
              <button key={e.id} type="button" onClick={()=>setActive(e.id)} className={`w-full text-left p-2.5 rounded-lg border ${active===e.id?'border-[var(--wt-gold-border)] bg-[var(--wt-elevated)]':'border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)]'}`}>
                <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[var(--wt-text)]">{e.name}</span></div>
                <div className="mt-1 flex items-center gap-2"><StatusTextBadge label={statusLabel(e.status)} tone={statusTone(e.status)} /><span className="text-[10px] text-[var(--wt-muted)]">{e.priority}</span></div>
              </button>
            ))}
          </div>
        </Panel>

        <Panel title={engine.name} subtitle={`Method: ${engine.method}`}>
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="text-[11px] text-[var(--wt-muted)]">Universe
                <select className="wt-input mt-1 w-full" value={symbolUniverse} onChange={(e)=>setSymbolUniverse(e.target.value)}><option>LQ45</option><option>IHSG</option><option>Sector</option><option>Custom</option></select>
              </label>
              <label className="text-[11px] text-[var(--wt-muted)]">Horizon
                <select className="wt-input mt-1 w-full" value={horizon} onChange={(e)=>setHorizon(e.target.value)}><option>1D</option><option>5D</option><option>20D</option><option>60D</option></select>
              </label>
              <label className="text-[11px] text-[var(--wt-muted)]">Dataset
                <select className="wt-input mt-1 w-full" defaultValue="ohlcv"><option value="ohlcv">OHLCV + Volume</option><option value="fundamental">+ Fundamental</option><option value="macro">+ Macro/Sector</option></select>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="flex items-center gap-2 mb-2"><FlaskConical className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Experiment Config (UI)</div></div>
                <div className="text-[11px] text-[var(--wt-muted)] space-y-1">
                  <div>Train/Validation/Test: <span className="text-[var(--wt-text)]">belum dikonfigurasi (No Experiment Yet)</span></div>
                  <div>Model params / seed / feature set: <span className="text-[var(--wt-text)]">dikelola saat backend engine tersedia</span></div>
                  <div>Status: <span className="text-[var(--wt-warning)]">Queued/Running/Completed butuh orchestrator backend</span></div>
                </div>
                <div className="mt-3 flex gap-2">
                  <button type="button" className="wt-btn-secondary text-[11px]" disabled title="Backend training orchestrator belum terhubung">Run Experiment</button>
                  <button type="button" className="wt-btn-secondary text-[11px]" disabled title="Belum ada hasil">Compare</button>
                  <button type="button" className="wt-btn-secondary text-[11px]" disabled title="Belum ada hasil tervalidasi">Publish Validated Output</button>
                </div>
              </div>
              <div className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="flex items-center gap-2 mb-2"><ShieldCheck className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Governance & Data Integrity</div></div>
                <ul className="text-[11px] text-[var(--wt-muted)] space-y-1">{checklist.map((c)=><li key={c}>• {c}</li>)}</ul>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex items-center gap-2 mb-2"><LineChart className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Expected Outputs</div></div>
              <div className="flex flex-wrap gap-2">{engine.output.map((o)=>(<span key={o} className="px-2 py-1 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)]">{o}</span>))}</div>
              <div className="mt-3 text-[11px] text-[var(--wt-muted)]">Hasil aktual: <span className="text-[var(--wt-warning)]">INSUFFICIENT DATA / NOT TRAINED</span>. Tidak ada angka prediksi palsu.</div>
            </div>

            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex items-center gap-2 mb-2"><Brain className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Advanced Alpha Intelligence (panel)</div></div>
              <div className="text-[11px] text-[var(--wt-muted)]">Stock Intelligence Card / Model Consensus / Ensemble akan muncul setelah eksperimen nyata tersimpan dan tervalidasi out-of-sample. Klasifikasi output: Strong/Moderate/Weak Evidence, Conflicting Signals, High Uncertainty, Fragile Model, Insufficient Data.</div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
