import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  XCircle,
  Lock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Copy,
  Check,
  Send,
  FileText,
} from 'lucide-react';
import { MermaidDiagramCanvas } from '../../components/architecture/MermaidDiagramCanvas.tsx';
import {
  FinancialTable,
  MetricStrip,
  Panel,
  SectionHeader,
  StatusTextBadge,
  type FinancialColumn,
} from '../../components/ui/TerminalPrimitives.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import type {
  AlgoAuditLogEntry,
  AlgoPaperPosition,
  AlgoPaperProposal,
  AlgoPaperReconciliationSnapshot,
} from '../../lib/algoTradingTypes.ts';
import {
  ALGO_MERMAID_DIAGRAMS,
  ROADMAP_PHASES,
  type AlgoAiResearchResponse,
  type AlgoOverviewResponse,
} from './algoUiTypes.ts';

// ============================================================================
// Paper Trading & Human Approval Gate View
// ============================================================================

export function PaperTradingApprovalView({
  overview,
  ticker,
  strategyId,
  busyProposalId,
  onCreateProposal,
  onDecideProposal,
  onResetPaper,
  onReconcilePaper,
}: {
  overview: AlgoOverviewResponse;
  ticker: string;
  strategyId: string;
  busyProposalId: string | null;
  onCreateProposal: (ticker: string, strategyId: string, side: 'BUY' | 'SELL') => Promise<void>;
  onDecideProposal: (proposalId: string, decision: 'APPROVE' | 'REJECT', note?: string) => Promise<void>;
  onResetPaper: () => Promise<void>;
  onReconcilePaper: () => Promise<void>;
}) {
  const pt = overview.paperTrading;
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const pendingProposals = pt.proposals.filter((p) => p.status === 'PENDING_APPROVAL');

  const positionCols: FinancialColumn<AlgoPaperPosition>[] = [
    {
      key: 'ticker',
      label: 'Saham',
      sortValue: (r) => r.ticker,
      exportValue: (r) => r.ticker,
      render: (r) => (
        <div>
          <span className="font-mono font-bold text-[var(--wt-blue)]">{r.ticker}</span>
          <div className="text-[10px] text-[var(--wt-muted)]">{r.sector} · {r.strategyId}</div>
        </div>
      ),
    },
    {
      key: 'lots',
      label: 'Lot / Lembar',
      align: 'right',
      sortValue: (r) => r.lots,
      exportValue: (r) => r.lots,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div>{r.lots} lot</div>
          <div className="text-[10px] text-[var(--wt-muted)]">{r.shares.toLocaleString('id-ID')} lbr</div>
        </div>
      ),
    },
    {
      key: 'avgEntryPrice',
      label: 'Avg Entry / Last',
      align: 'right',
      sortValue: (r) => r.currentPrice,
      exportValue: (r) => `${r.avgEntryPrice} / ${r.currentPrice}`,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div>{formatIDR(r.avgEntryPrice)}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">Last {formatIDR(r.currentPrice)}</div>
        </div>
      ),
    },
    {
      key: 'stopTarget',
      label: 'Stop / Target',
      align: 'right',
      render: (r) => (
        <div className="font-mono tabular-nums text-[10.5px]">
          <div className="text-[var(--wt-negative)]">SL {r.stopLoss ? formatIDR(r.stopLoss) : '—'}</div>
          <div className="text-[var(--wt-positive)]">TP {r.targetPrice ? formatIDR(r.targetPrice) : '—'}</div>
        </div>
      ),
    },
    {
      key: 'marketValueIdr',
      label: 'Nilai Pasar',
      align: 'right',
      sortValue: (r) => r.marketValueIdr,
      exportValue: (r) => r.marketValueIdr,
      render: (r) => <span className="font-mono tabular-nums">{formatCompactIDR(r.marketValueIdr)}</span>,
    },
    {
      key: 'unrealizedPnlIdr',
      label: 'Unrealized P&L',
      align: 'right',
      sortValue: (r) => r.unrealizedPnlIdr,
      exportValue: (r) => r.unrealizedPnlIdr,
      render: (r) => (
        <div className={`font-mono tabular-nums font-semibold ${r.unrealizedPnlIdr >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>
          <div>{formatIDR(r.unrealizedPnlIdr, true)}</div>
          <div className="text-[10px]">{formatPct(r.unrealizedPnlPct)}</div>
        </div>
      ),
    },
    {
      key: 'sellAction',
      label: 'Aksi',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          disabled={creating || overview.config.killSwitchActive}
          onClick={async () => {
            setCreating(true);
            try {
              await onCreateProposal(r.ticker, r.strategyId, 'SELL');
            } finally {
              setCreating(false);
            }
          }}
          className="wt-btn-secondary !h-7 !px-2 text-[11px] whitespace-nowrap shrink-0"
        >
          Ajukan Exit (SELL)
        </button>
      ),
    },
  ];

  const orderHistoryCols: FinancialColumn<AlgoPaperProposal>[] = [
    {
      key: 'proposalId',
      label: 'Proposal & Idempotency',
      sortValue: (r) => r.createdAt,
      exportValue: (r) => `${r.proposalId} (${r.idempotencyKey})`,
      render: (r) => (
        <div className="font-mono text-[10.5px]">
          <div className="font-semibold text-[var(--wt-text)]">{r.proposalId}</div>
          <div className="text-[9.5px] text-[var(--wt-muted)] truncate max-w-[180px]" title={r.idempotencyKey}>
            {r.idempotencyKey}
          </div>
        </div>
      ),
    },
    {
      key: 'ticker',
      label: 'Order',
      sortValue: (r) => r.ticker,
      exportValue: (r) => `${r.side} ${r.quantityLots} lot ${r.ticker}`,
      render: (r) => (
        <div className="font-mono text-[11px]">
          <span className={r.side === 'BUY' ? 'text-[var(--wt-positive)] font-bold' : 'text-[var(--wt-negative)] font-bold'}>
            {r.side}
          </span>{' '}
          <span className="font-bold text-[var(--wt-text)]">{r.ticker}</span> · {r.quantityLots} lot
        </div>
      ),
    },
    {
      key: 'fillPrice',
      label: 'Limit / Fill (SIMULASI)',
      align: 'right',
      sortValue: (r) => r.fillPrice ?? r.limitPrice,
      exportValue: (r) => r.fillPrice ?? r.limitPrice,
      render: (r) => (
        <div className="font-mono tabular-nums text-[11px]">
          <div>Limit {formatIDR(r.limitPrice)}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">
            {r.fillPrice ? `Fill ${formatIDR(r.fillPrice)} (${r.actualSlippageBps ?? 0} bps)` : 'Belum dieksekusi'}
          </div>
        </div>
      ),
    },
    {
      key: 'feesIdr',
      label: 'Biaya',
      align: 'right',
      render: (r) => (
        <span className="font-mono tabular-nums text-[var(--wt-muted)]">
          {formatCompactIDR(r.feesIdr ?? r.estimatedCostIdr)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status Gate',
      sortValue: (r) => r.status,
      exportValue: (r) => r.status,
      render: (r) => (
        <StatusTextBadge
          label={r.status}
          tone={
            r.status === 'APPROVED_EXECUTED'
              ? 'positive'
              : r.status === 'PENDING_APPROVAL'
                ? 'warning'
                : 'negative'
          }
        />
      ),
    },
    {
      key: 'decidedBy',
      label: 'Otorisasi',
      render: (r) => (
        <div className="text-[10.5px] text-[var(--wt-muted)]">
          <div>{r.decidedBy ?? 'Menunggu Owner'}</div>
          {r.decisionNote && <div className="truncate max-w-[180px]" title={r.decisionNote}>{r.decisionNote}</div>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <MetricStrip
        columns={6}
        items={[
          {
            label: 'Ekuitas Paper (SIMULASI)',
            value: formatCompactIDR(pt.totalEquityIdr),
            subValue: `Peak ${formatCompactIDR(pt.peakEquityIdr)}`,
          },
          {
            label: 'Kas Paper Tersedia',
            value: formatCompactIDR(pt.paperCashIdr),
            subValue: `Nilai Posisi ${formatCompactIDR(pt.positionsValueIdr)}`,
          },
          {
            label: 'Total Exposure Paper',
            value: `${pt.totalExposurePct.toFixed(1)}%`,
            subValue: `Batas Mandat ${overview.mandate.maxTotalExposurePct}%`,
            tone: pt.totalExposurePct > overview.mandate.maxTotalExposurePct ? 'negative' : 'neutral',
          },
          {
            label: 'Drawdown & Realized P&L',
            value: formatPct(pt.drawdownPct),
            subValue: `Realized ${formatCompactIDR(pt.realizedPnlIdr)}`,
            tone: pt.drawdownPct < -5 ? 'warning' : 'neutral',
          },
          {
            label: 'Proposal Menunggu Approval',
            value: String(pendingProposals.length),
            subValue: `Slippage Avg ${overview.kpi.execution.avgActualSlippageBps !== null ? `${overview.kpi.execution.avgActualSlippageBps} bps` : '—'}`,
            tone: pendingProposals.length > 0 ? 'warning' : 'neutral',
          },
          {
            label: 'Broker Live Adapter',
            value: 'DISABLED',
            subValue: 'Terisolasi — Paper Only',
            tone: 'positive',
          },
        ]}
      />

      {/* Broker Isolation Banner */}
      <Panel>
        <div className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 max-w-3xl">
            <Lock className="w-4 h-4 text-[var(--wt-blue)] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-[var(--wt-text)]">
                Mode Sandbox Paper Trading Terpisah (Live Broker Integration: DISABLED)
              </div>
              <p className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-relaxed">
                Seluruh posisi di halaman ini adalah SIMULASI tanpa uang nyata dan terisolasi dari portofolio utama Anda. Setiap sinyal wajib melalui Risk Gate dan persetujuan manusia eksplisit (Human Approval Gate) dengan idempotency key anti-duplikasi.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={creating || overview.config.killSwitchActive}
              onClick={async () => {
                setCreating(true);
                try {
                  await onCreateProposal(ticker, strategyId, 'BUY');
                } finally {
                  setCreating(false);
                }
              }}
              className="wt-btn-primary whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Buat Proposal BUY {ticker}</span>
            </button>
            <button
              type="button"
              onClick={() => void onResetPaper()}
              className="wt-btn-secondary whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Akun Paper</span>
            </button>
            <button
              type="button"
              onClick={() => void onReconcilePaper()}
              className="wt-btn-secondary whitespace-nowrap shrink-0"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Rekonsiliasi Harian</span>
            </button>
          </div>
        </div>
      </Panel>

      {/* Human Approval Gate Queue */}
      <Panel emphasis={pendingProposals.length > 0 ? 'warning' : undefined}>
        <SectionHeader
          title="Human Approval Gate — Antrean Trade Proposal"
          subtitle="AI dan Signal Engine tidak dapat mengeksekusi order sendiri. Owner wajib meninjau tesis, stop loss, dan biaya lalu menyetujui atau menolak."
          meta={[`${pendingProposals.length} menunggu persetujuan`]}
        />
        {pendingProposals.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--wt-muted)]">
            Tidak ada Trade Proposal yang menunggu persetujuan saat ini. Evaluasi sinyal saham atau klik <strong>Buat Proposal BUY</strong> untuk menguji alur Human Approval Gate.
          </div>
        ) : (
          <div className="divide-y divide-[var(--wt-border)]">
            {pendingProposals.map((p) => (
              <div key={p.proposalId} className="p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusTextBadge label={p.side} tone={p.side === 'BUY' ? 'positive' : 'negative'} />
                    <span className="font-mono font-bold text-sm text-[var(--wt-text)]">{p.ticker}</span>
                    <span className="font-mono tabular-nums text-[var(--wt-text)]">
                      {p.quantityLots} lot ({p.quantityShares.toLocaleString('id-ID')} lbr) @ {formatIDR(p.limitPrice)}
                    </span>
                    <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                      {p.strategyId} v{p.strategyVersion} · SL {p.stopLoss ? formatIDR(p.stopLoss) : '—'} · TP {p.targetPrice ? formatIDR(p.targetPrice) : '—'}
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                    Risiko {formatCompactIDR(p.riskAmountIdr)} · Est. Fee {formatCompactIDR(p.estimatedCostIdr)}
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--wt-muted)]">{p.thesis}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={decisionNotes[p.proposalId] ?? ''}
                    onChange={(e) =>
                      setDecisionNotes((prev) => ({ ...prev, [p.proposalId]: e.target.value }))
                    }
                    placeholder="Catatan audit keputusan owner (opsional)..."
                    className="wt-input flex-1 min-w-[220px]"
                  />
                  <button
                    type="button"
                    disabled={busyProposalId === p.proposalId}
                    onClick={() => void onDecideProposal(p.proposalId, 'APPROVE', decisionNotes[p.proposalId])}
                    className="wt-btn-primary whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Setujui & Eksekusi Paper</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyProposalId === p.proposalId}
                    onClick={() => void onDecideProposal(p.proposalId, 'REJECT', decisionNotes[p.proposalId])}
                    className="wt-btn-secondary whitespace-nowrap shrink-0 text-[var(--wt-negative)]"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Tolak</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Active Paper Positions */}
      <Panel>
        <SectionHeader
          title="Posisi Aktif Paper Trading (SIMULASI)"
          subtitle="Rekonsiliasi nilai pasar harian terhadap harga terakhir BEI tanpa mempengaruhi portofolio nyata."
          meta={[`${pt.positions.length} posisi terbuka`]}
        />
        <FinancialTable
          rows={pt.positions}
          columns={positionCols}
          rowKey={(r) => r.ticker}
          exportFileName="AlgoTrading_Paper_Positions"
          emptyTitle="Belum ada posisi Paper Trading aktif"
          emptyDescription="Setujui sebuah Trade Proposal BUY pada Human Approval Gate di atas untuk memulai simulasi posisi."
        />
      </Panel>

      {/* Persisted Reconciliation Ledger */}
      <Panel>
        <SectionHeader
          title="Ledger Rekonsiliasi Harian (SIMULASI)"
          subtitle="Snapshot mark-to-market yang tersimpan dari setiap rekonsiliasi manual, bukan eksekusi broker."
          meta={[`${pt.reconciliationHistory.length} snapshot tercatat`]}
        />
        <FinancialTable
          rows={pt.reconciliationHistory}
          columns={[
            {
              key: 'asOf',
              label: 'Waktu',
              sortValue: (r) => r.asOf,
              exportValue: (r) => r.asOf,
              render: (r) => (
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
                  {new Date(r.asOf).toLocaleString('id-ID')}
                </span>
              ),
            },
            {
              key: 'totalEquityIdr',
              label: 'Ekuitas',
              align: 'right',
              sortValue: (r) => r.totalEquityIdr,
              exportValue: (r) => r.totalEquityIdr,
              render: (r) => <span className="font-mono tabular-nums">{formatIDR(r.totalEquityIdr)}</span>,
            },
            {
              key: 'positionsValueIdr',
              label: 'Nilai Posisi',
              align: 'right',
              sortValue: (r) => r.positionsValueIdr,
              exportValue: (r) => r.positionsValueIdr,
              render: (r) => <span className="font-mono tabular-nums">{formatCompactIDR(r.positionsValueIdr)}</span>,
            },
            {
              key: 'drawdownPct',
              label: 'Drawdown',
              align: 'right',
              sortValue: (r) => r.drawdownPct,
              exportValue: (r) => r.drawdownPct,
              render: (r) => <span className="font-mono tabular-nums">{formatPct(r.drawdownPct)}</span>,
            },
            {
              key: 'totalExposurePct',
              label: 'Exposure',
              align: 'right',
              sortValue: (r) => r.totalExposurePct,
              exportValue: (r) => r.totalExposurePct,
              render: (r) => <span className="font-mono tabular-nums">{r.totalExposurePct.toFixed(2)}%</span>,
            },
            {
              key: 'positionCount',
              label: 'Posisi',
              align: 'right',
              sortValue: (r) => r.positionCount,
              exportValue: (r) => r.positionCount,
              render: (r) => <span className="font-mono tabular-nums">{r.positionCount}</span>,
            },
          ] satisfies FinancialColumn<AlgoPaperReconciliationSnapshot>[]}
          rowKey={(r) => r.asOf}
          exportFileName="AlgoTrading_Paper_Reconciliation"
          emptyTitle="Belum ada snapshot rekonsiliasi"
          emptyDescription="Gunakan Rekonsiliasi Harian untuk menyimpan snapshot mark-to-market."
        />
      </Panel>

      {/* Order & Fill Ledger */}
      <Panel>
        <SectionHeader
          title="Order, Fill & Slippage Monitor (SIMULASI)"
          subtitle="Riwayat proposal, keputusan persetujuan, harga fill simulasi, slippage aktual vs asumsi, dan idempotency key."
        />
        <FinancialTable
          rows={pt.proposals}
          columns={orderHistoryCols}
          rowKey={(r) => r.proposalId}
          exportFileName="AlgoTrading_Paper_Orders"
          emptyTitle="Belum ada riwayat order paper trading"
          emptyDescription="Seluruh proposal yang dibuat, disetujui, ditolak, atau dibatalkan oleh Kill Switch akan muncul di sini."
        />
      </Panel>
    </div>
  );
}

// ============================================================================
// AI Quant Research Analyst View (Section 10, 16, 17)
// ============================================================================

export function AiQuantAnalystView({
  overview,
  ticker,
  strategyId,
  aiResult,
  loading,
  error,
  onRunAiResearch,
}: {
  overview: AlgoOverviewResponse;
  ticker: string;
  strategyId: string;
  aiResult: AlgoAiResearchResponse | null;
  loading: boolean;
  error: string | null;
  onRunAiResearch: (params: {
    mode: 'STOCK_SCREENING' | 'BACKTESTING_AUDIT' | 'SINGLE_STOCK_ANALYSIS' | 'STRATEGY_EVALUATION';
    ticker: string;
    strategyId: string;
    customQuestion?: string;
  }) => Promise<void>;
}) {
  const [mode, setMode] = useState<'STOCK_SCREENING' | 'BACKTESTING_AUDIT' | 'SINGLE_STOCK_ANALYSIS' | 'STRATEGY_EVALUATION'>(
    'SINGLE_STOCK_ANALYSIS'
  );
  const [targetTicker, setTargetTicker] = useState(ticker);
  const [targetStrat, setTargetStrat] = useState(strategyId);
  const [question, setQuestion] = useState('');
  const [showMasterPrompt, setShowMasterPrompt] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  React.useEffect(() => {
    setTargetTicker(ticker);
  }, [ticker]);

  React.useEffect(() => {
    setTargetStrat(strategyId);
  }, [strategyId]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(overview.prompts.masterSystemPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      setCopiedPrompt(false);
    }
  };

  return (
    <div className="space-y-4">
      <Panel>
        <SectionHeader
          title="AI Algorithmic Trading Intelligence Workbench (§10, §16 & §17)"
          subtitle="Menggabungkan 7 peran riset kuantitatif dengan protokol Data Before Opinion, anti-fabrikasi, dan pemisahan fakta vs asumsi."
          actions={
            <button
              type="button"
              onClick={() => setShowMasterPrompt((v) => !v)}
              className="wt-btn-secondary whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showMasterPrompt ? 'Tutup Master Prompt' : 'Lihat Master Prompt (§16)'}</span>
            </button>
          }
        />

        {showMasterPrompt && (
          <div className="p-4 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--wt-text)]">
                Master System Prompt — ALGORITHMIC TRADING INTELLIGENCE (§16)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPrompt()}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5 text-[var(--wt-positive)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPrompt ? 'Tersalin' : 'Salin Prompt'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] font-mono text-[var(--wt-text)] whitespace-pre-wrap max-h-[260px] overflow-y-auto leading-relaxed">
              {overview.prompts.masterSystemPrompt}
            </pre>
          </div>
        )}

        <div className="p-4 space-y-3 text-xs">
          {/* 4 Section 17 Operational Modes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                { id: 'SINGLE_STOCK_ANALYSIS', title: '17.3 Analisis Satu Saham', desc: 'Format lengkap A–N + Ringkasan Keputusan & Skenario.' },
                { id: 'STOCK_SCREENING', title: '17.1 Audit Screening', desc: 'Klasifikasi 6 kategori + alasan eksklusi tanpa BUY prematur.' },
                { id: 'BACKTESTING_AUDIT', title: '17.2 Audit Backtesting', desc: 'Evaluasi IS vs OOS, drawdown, biaya, slippage & overfitting.' },
                { id: 'STRATEGY_EVALUATION', title: '17.4 Evaluasi Strategi', desc: 'Keputusan PASS FOR PAPER / REVISE / REJECT / PAUSE.' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  mode === opt.id
                    ? 'border-[var(--wt-blue)] bg-[var(--wt-blue-soft)]/70'
                    : 'border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 hover:bg-[var(--wt-elevated)]'
                }`}
              >
                <div className="font-semibold text-[var(--wt-text)]">{opt.title}</div>
                <div className="text-[11px] text-[var(--wt-muted)] mt-0.5 leading-snug">{opt.desc}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--wt-muted)]">Ticker Saham BEI</span>
              <input
                type="text"
                value={targetTicker}
                onChange={(e) => setTargetTicker(e.target.value.toUpperCase())}
                placeholder="BBCA, BMRI, TLKM..."
                className="wt-input w-full font-mono uppercase"
              />
            </label>
            <label className="space-y-1 md:col-span-2">
              <span className="text-[11px] text-[var(--wt-muted)]">Strategi Acuan</span>
              <select
                value={targetStrat}
                onChange={(e) => setTargetStrat(e.target.value)}
                className="wt-select w-full"
              >
                {overview.strategies.map((s) => (
                  <option key={s.strategyId} value={s.strategyId}>
                    {s.strategyId} v{s.version} — {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] text-[var(--wt-muted)]">
              Fokus Pertanyaan Riset Tambahan (Opsional — tetap dibatasi hanya pada instrumen saham BEI)
            </span>
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Contoh: Apakah jarak stop loss saat ini terlalu sempit dibanding volatilitas ATR 14 hari?"
              className="wt-input w-full"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--wt-muted)]">
              Seluruh angka diambil langsung dari database BEI & mesin kuantitatif server-side tanpa fabrikasi.
            </span>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void onRunAiResearch({
                  mode,
                  ticker: targetTicker.trim().toUpperCase() || 'BBCA',
                  strategyId: targetStrat,
                  customQuestion: question.trim() || undefined,
                })
              }
              className="wt-btn-primary whitespace-nowrap shrink-0"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{loading ? 'Menyusun Laporan Riset...' : 'Jalankan Analisis AI'}</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-[var(--wt-negative)]/40 bg-[var(--wt-negative)]/8 text-xs text-[var(--wt-negative)]">
              {error}
            </div>
          )}
        </div>
      </Panel>

      {aiResult && (
        <Panel>
          <SectionHeader
            title={`Laporan Riset Kuantitatif — ${aiResult.mode.replace(/_/g, ' ')}`}
            meta={[
              `Mesin: ${aiResult.provider}`,
              `Model: ${aiResult.model}`,
              `Waktu: ${new Date(aiResult.generatedAt).toLocaleString('id-ID')}`,
            ]}
          />
          <div className="p-4 sm:p-5 space-y-2 text-[12.5px] leading-relaxed text-[var(--wt-text)] whitespace-pre-wrap font-sans">
            {aiResult.markdown}
          </div>
        </Panel>
      )}
    </div>
  );
}

// ============================================================================
// Architecture, KPIs & 6-Phase Roadmap View (Section 2, 6, 8, 11.5, 14, 15)
// ============================================================================

export function ArchitectureAndKpiView({ overview }: { overview: AlgoOverviewResponse }) {
  const [selectedDiagramId, setSelectedDiagramId] = useState(ALGO_MERMAID_DIAGRAMS[0].id);
  const activeDiagram =
    ALGO_MERMAID_DIAGRAMS.find((d) => d.id === selectedDiagramId) ?? ALGO_MERMAID_DIAGRAMS[0];

  return (
    <div className="space-y-4">
      {/* Section 14 Module KPIs */}
      <MetricStrip
        columns={5}
        items={[
          {
            label: 'KPI Kualitas Data',
            value: `${overview.kpi.dataQuality.coveragePct}%`,
            subValue: `${overview.kpi.dataQuality.validEquities}/${overview.kpi.dataQuality.totalUniverse} saham · ${overview.kpi.dataQuality.freshnessStatus}`,
            tone: 'positive',
          },
          {
            label: 'KPI Riset & OOS Pass',
            value:
              overview.kpi.research.oosPassRatePct !== null
                ? `${overview.kpi.research.oosPassRatePct}%`
                : `${overview.kpi.research.totalExperiments} exp`,
            subValue: `${overview.kpi.research.passedOosCount} lolos OOS · ${overview.kpi.research.registeredStrategies} strategi`,
          },
          {
            label: 'KPI Eksekusi Paper',
            value: `${overview.kpi.execution.totalPaperOrders} fill`,
            subValue: `${overview.kpi.execution.pendingApproval} pending · ${overview.kpi.execution.rejectedProposals} ditolak`,
          },
          {
            label: 'KPI Keselamatan',
            value: overview.kpi.safety.killSwitchActive ? 'HALTED' : '0 Pelanggaran',
            subValue: `Unauthorized: ${overview.kpi.safety.unauthorizedOrderAttempts} · Broker: ${overview.kpi.safety.brokerIntegration}`,
            tone: overview.kpi.safety.killSwitchActive ? 'negative' : 'positive',
          },
          {
            label: 'Kelengkapan Audit Log',
            value: `${overview.kpi.safety.auditLogEntries} entri`,
            subValue: 'Append-only immutable trail',
          },
        ]}
      />

      {/* Interactive Mermaid Diagrams */}
      <Panel>
        <SectionHeader
          title="Diagram Arsitektur & Alur Kerja Modul (§2, §6, §8.2, §11.5)"
          subtitle="Visualisasi vektor interaktif dengan zoom, ekspor SVG/PNG, dan kode Mermaid asli."
        />
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {ALGO_MERMAID_DIAGRAMS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDiagramId(d.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  d.id === selectedDiagramId
                    ? 'bg-[var(--wt-blue-fill)] text-white'
                    : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                {d.title}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--wt-muted)]">{activeDiagram.description}</p>
          <MermaidDiagramCanvas
            diagramId={`algo_${activeDiagram.id}`}
            title={activeDiagram.title}
            code={activeDiagram.code}
            exportBaseName={`AlgoTrading_${activeDiagram.id}`}
          />
        </div>
      </Panel>

      {/* Section 15: 6-Phase Implementation Roadmap */}
      <Panel>
        <SectionHeader
          title="Roadmap Implementasi 6 Fase (§15 & §22)"
          subtitle="Urutan disiplin: Market Data → Stock Screening → Strategy Lab → Backtesting → Validation → Risk Engine → Paper Trading → Human Approval → Optional Live."
        />
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {ROADMAP_PHASES.map((ph) => (
            <div key={ph.phase} className="p-3.5 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading font-semibold text-[var(--wt-text)]">
                  {ph.phase} — {ph.title}
                </span>
                <StatusTextBadge
                  label={ph.status}
                  tone={ph.status === 'ACTIVE' ? 'positive' : ph.status === 'LOCKED_OPTIONAL' ? 'warning' : 'info'}
                />
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--wt-muted)]">
                {ph.items.map((it) => (
                  <li key={it}>{it}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ============================================================================
// Append-Only Audit Log View
// ============================================================================

export function AuditLogView({ logs }: { logs: AlgoAuditLogEntry[] }) {
  const columns: FinancialColumn<AlgoAuditLogEntry>[] = [
    {
      key: 'timestamp',
      label: 'Waktu (WIB)',
      sortValue: (r) => r.timestamp,
      exportValue: (r) => r.timestamp,
      render: (r) => (
        <span className="font-mono tabular-nums text-[10.5px] text-[var(--wt-muted)]">
          {new Date(r.timestamp).toLocaleString('id-ID')}
        </span>
      ),
    },
    {
      key: 'component',
      label: 'Komponen',
      sortValue: (r) => r.component,
      exportValue: (r) => r.component,
      render: (r) => <span className="font-mono text-[10.5px] font-semibold text-[var(--wt-blue)]">{r.component}</span>,
    },
    {
      key: 'action',
      label: 'Aksi',
      sortValue: (r) => r.action,
      exportValue: (r) => r.action,
      render: (r) => <span className="font-mono text-[11px] text-[var(--wt-text)]">{r.action}</span>,
    },
    {
      key: 'actor',
      label: 'Aktor',
      sortValue: (r) => r.actor,
      exportValue: (r) => r.actor,
      render: (r) => <span className="text-[11px] text-[var(--wt-text)]">{r.actor}</span>,
    },
    {
      key: 'ticker',
      label: 'Ticker / Verdict',
      exportValue: (r) => `${r.ticker ?? ''} ${r.verdict ?? ''}`.trim(),
      render: (r) => (
        <span className="font-mono text-[10.5px] text-[var(--wt-muted)]">
          {r.ticker ? `${r.ticker}` : '—'}
          {r.verdict ? ` · ${r.verdict}` : ''}
        </span>
      ),
    },
    {
      key: 'hash',
      label: 'Hash',
      exportValue: (r) => r.hash ?? '',
      render: (r) => <span className="font-mono text-[10px] text-[var(--wt-muted)]">{r.hash ?? '—'}</span>,
    },
    {
      key: 'detail',
      label: 'Rincian Audit',
      exportValue: (r) => r.detail,
      render: (r) => (
        <div className="max-w-[380px] whitespace-normal text-[11px] text-[var(--wt-text)] leading-snug">
          {r.detail}
        </div>
      ),
    },
  ];

  return (
    <Panel>
      <SectionHeader
        title="Audit Log Append-Only (§2.1 & §12.3)"
        subtitle="Merekam setiap screening, evaluasi sinyal, eksperimen backtest, perubahan mandat risiko, persetujuan manusia, eksekusi paper, dan aktivasi Kill Switch."
        meta={[`${logs.length} entri terekam`]}
      />
      <FinancialTable
        rows={logs}
        columns={columns}
        rowKey={(r) => r.id}
        searchPlaceholder="Filter komponen, ticker, aktor, atau rincian..."
        exportFileName="AlgoTrading_Audit_Log"
        initialSortKey="timestamp"
        initialSortDir="desc"
      />
    </Panel>
  );
}
