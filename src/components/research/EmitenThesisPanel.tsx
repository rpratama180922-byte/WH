import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileText,
  Target,
  BellRing,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { Panel, SectionHeader, StatusTextBadge } from '../ui/TerminalPrimitives.tsx';
import { MethodologyPopover } from '../ui/MethodologyPopover.tsx';
import { formatIDR, formatPct } from '../../lib/finance.ts';

export interface ValuationAnchorSnapshot {
  dcfBase?: number | null;
  dcfBull?: number | null;
  dcfBear?: number | null;
  ddm?: number | null;
  twoStageDdm?: number | null;
  ownerEarnings?: number | null;
  residualIncome?: number | null;
  grahamNumber?: number | null;
  reverseDcfImpliedGrowthPct?: number | null;
}

interface AiThesisSynthesis {
  title: string;
  conviction: 'HIGH' | 'MEDIUM' | 'LOW';
  horizon: string;
  suggestedTargetPrice: number;
  bullCase: string[];
  bearCase: string[];
  entryRationale: string;
  riskFactors: string;
  catalysts: string;
  invalidationTrigger: string;
}

const THESIS_STATUS_LABELS: Record<string, { label: string; tone: 'positive' | 'warning' | 'neutral' | 'negative' }> = {
  ACTIVE: { label: 'AKTIF', tone: 'positive' },
  UNDER_REVIEW: { label: 'TINJAU ULANG', tone: 'warning' },
  CLOSED: { label: 'SELESAI', tone: 'neutral' },
  INVALIDATED: { label: 'BATAL / INVALID', tone: 'negative' },
};

export function EmitenThesisPanel({
  symbol,
  companyName,
  sectorName,
  currentPrice,
  valuationAnchor,
  fundamentalSummary,
  compact = false,
}: {
  symbol: string;
  companyName?: string;
  sectorName?: string;
  currentPrice?: number;
  valuationAnchor?: ValuationAnchorSnapshot;
  fundamentalSummary?: string;
  compact?: boolean;
}) {
  const cleanSym = symbol.toUpperCase().replace(/\.JK$/i, '');
  const {
    stocks,
    theses,
    activePortfolio,
    createThesis,
    updateThesis,
    deleteThesis,
    createPortfolioAlertRule,
    apiFetch,
    notify,
  } = useTerminal();

  const stockMeta = stocks.find((s) => s.symbol.toUpperCase() === cleanSym);
  const resolvedName = companyName ?? stockMeta?.name ?? cleanSym;
  const resolvedSector = sectorName ?? stockMeta?.sectorName ?? 'BEI';
  const resolvedPrice = typeof currentPrice === 'number' && currentPrice > 0 ? currentPrice : stockMeta?.close ?? 0;

  const anchorCandidates = useMemo(() => {
    const list: Array<{ label: string; value: number }> = [];
    if (valuationAnchor?.dcfBase && valuationAnchor.dcfBase > 0) {
      list.push({ label: 'DCF Base', value: Math.round(valuationAnchor.dcfBase) });
    }
    if (valuationAnchor?.twoStageDdm && valuationAnchor.twoStageDdm > 0) {
      list.push({ label: '2-Stage DDM', value: Math.round(valuationAnchor.twoStageDdm) });
    } else if (valuationAnchor?.ddm && valuationAnchor.ddm > 0) {
      list.push({ label: 'DDM', value: Math.round(valuationAnchor.ddm) });
    }
    if (valuationAnchor?.residualIncome && valuationAnchor.residualIncome > 0) {
      list.push({ label: 'Residual Income', value: Math.round(valuationAnchor.residualIncome) });
    }
    if (valuationAnchor?.ownerEarnings && valuationAnchor.ownerEarnings > 0) {
      list.push({ label: 'Owner Earnings', value: Math.round(valuationAnchor.ownerEarnings) });
    }
    if (valuationAnchor?.grahamNumber && valuationAnchor.grahamNumber > 0) {
      list.push({ label: 'Graham', value: Math.round(valuationAnchor.grahamNumber) });
    }
    return list;
  }, [valuationAnchor]);

  const consensusAnchorPrice = useMemo(() => {
    if (anchorCandidates.length === 0) return null;
    const sum = anchorCandidates.reduce((acc, item) => acc + item.value, 0);
    return Math.round(sum / anchorCandidates.length);
  }, [anchorCandidates]);

  const tickerTheses = useMemo(
    () => theses.filter((t) => (t.symbol ?? '').toUpperCase() === cleanSym),
    [theses, cleanSym]
  );

  const [showForm, setShowForm] = useState(tickerTheses.length === 0);
  const [title, setTitle] = useState(`Tesis Investasi ${cleanSym}`);
  const [conviction, setConviction] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('MEDIUM');
  const [horizon, setHorizon] = useState('12–24 Bulan');
  const [targetPrice, setTargetPrice] = useState<string>(
    consensusAnchorPrice ? String(consensusAnchorPrice) : ''
  );
  const [entryRationale, setEntryRationale] = useState('');
  const [catalysts, setCatalysts] = useState('');
  const [riskFactors, setRiskFactors] = useState('');
  const [exitRationale, setExitRationale] = useState('');
  const [saving, setSaving] = useState(false);

  const [userFocus, setUserFocus] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSynthesis, setAiSynthesis] = useState<AiThesisSynthesis | null>(null);

  const buildValuationContextText = () => {
    const parts: string[] = [];
    if (consensusAnchorPrice) {
      const mos = resolvedPrice > 0 ? ((consensusAnchorPrice - resolvedPrice) / consensusAnchorPrice) * 100 : null;
      parts.push(
        `Rata-rata Nilai Wajar Multi-Model: Rp ${consensusAnchorPrice.toLocaleString('id-ID')}${mos !== null ? ` (MoS ~${mos.toFixed(1)}%)` : ''}`
      );
    }
    anchorCandidates.forEach((c) => {
      parts.push(`${c.label}: Rp ${c.value.toLocaleString('id-ID')}`);
    });
    if (valuationAnchor?.reverseDcfImpliedGrowthPct !== null && valuationAnchor?.reverseDcfImpliedGrowthPct !== undefined) {
      parts.push(`Reverse DCF Implied Growth: ${valuationAnchor.reverseDcfImpliedGrowthPct.toFixed(1)}%/thn`);
    }
    if (stockMeta?.ratios) {
      const r = stockMeta.ratios;
      parts.push(
        `Rasio: PER ${r.per?.toFixed(1) ?? '—'}x, PBV ${r.pbv?.toFixed(2) ?? '—'}x, ROE ${r.roePct?.toFixed(1) ?? '—'}%, DER ${r.der?.toFixed(2) ?? '—'}x, Div Yield ${r.dividendYieldPct?.toFixed(2) ?? '—'}%`
      );
    }
    return parts.join(' | ');
  };

  const handleSynthesizeAi = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<{ synthesis: AiThesisSynthesis }>('/api/v1/intelligence/thesis-assistant', {
        method: 'POST',
        body: JSON.stringify({
          symbol: cleanSym,
          companyName: resolvedName,
          sectorName: resolvedSector,
          currentPrice: resolvedPrice,
          valuationSummary: buildValuationContextText(),
          fundamentalSummary:
            fundamentalSummary ??
            (stockMeta?.ratios
              ? `ROE ${stockMeta.ratios.roePct?.toFixed(1) ?? '—'}%, Margin Laba ${stockMeta.ratios.netMarginPct?.toFixed(1) ?? '—'}%, Pertumbuhan Pendapatan ${stockMeta.ratios.revenueGrowthPct?.toFixed(1) ?? '—'}%, FCF Rp ${Math.round(stockMeta.ratios.freeCashFlow ?? 0).toLocaleString('id-ID')}`
              : undefined),
          userFocus: userFocus.trim() || undefined,
        }),
      });
      setAiSynthesis(res.synthesis);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menyusun sintesis tesis AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiToForm = () => {
    if (!aiSynthesis) return;
    setTitle(aiSynthesis.title);
    setConviction(aiSynthesis.conviction);
    setHorizon(aiSynthesis.horizon);
    if (Number.isFinite(aiSynthesis.suggestedTargetPrice) && aiSynthesis.suggestedTargetPrice > 0) {
      setTargetPrice(String(Math.round(aiSynthesis.suggestedTargetPrice)));
    }
    setEntryRationale(aiSynthesis.entryRationale);
    setCatalysts(aiSynthesis.catalysts);
    setRiskFactors(aiSynthesis.riskFactors);
    setExitRationale(aiSynthesis.invalidationTrigger);
    setShowForm(true);
    notify('info', `Draf AI untuk ${cleanSym} disalin ke formulir tesis.`);
  };

  const handleCreateThesis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !entryRationale.trim() || !riskFactors.trim()) {
      notify('error', 'Judul tesis, alasan masuk, dan faktor risiko wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const parsedTarget = Number(targetPrice);
      await createThesis({
        symbol: cleanSym,
        portfolioId: activePortfolio?.id ?? null,
        title: title.trim(),
        conviction,
        horizon: horizon.trim() || '12 Bulan',
        targetPrice: Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null,
        entryRationale: entryRationale.trim(),
        exitRationale: exitRationale.trim() || null,
        riskFactors: riskFactors.trim(),
        catalysts: catalysts.trim() || null,
      });
      setTitle(`Tesis ${cleanSym} (${new Date().toISOString().slice(0, 7)})`);
      setEntryRationale('');
      setCatalysts('');
      setRiskFactors('');
      setExitRationale('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const [creatingAlertFor, setCreatingAlertFor] = useState<string | null>(null);

  const handleCreateValuationAlert = async (targetPx: number, sourceLabel: string, keyId: string) => {
    if (!activePortfolio) {
      notify('error', 'Pilih portofolio aktif terlebih dahulu untuk memasang alert.');
      return;
    }
    if (!Number.isFinite(targetPx) || targetPx <= 0) {
      notify('error', 'Target harga belum valid untuk dibuatkan alert.');
      return;
    }
    setCreatingAlertFor(keyId);
    try {
      const direction = resolvedPrice > 0 && targetPx < resolvedPrice ? 'DROP_BELOW' : 'TARGET_PROFIT_ABOVE';
      await createPortfolioAlertRule({
        portfolioId: activePortfolio.id,
        symbol: cleanSym,
        direction,
        metric: 'PRICE',
        thresholdValue: Math.round(targetPx),
        cooldownMinutes: 60,
        note: `${sourceLabel} (${cleanSym})`,
      });
    } finally {
      setCreatingAlertFor(null);
    }
  };

  const parsedTargetNum = Number(targetPrice);
  const formUpsidePct =
    resolvedPrice > 0 && Number.isFinite(parsedTargetNum) && parsedTargetNum > 0
      ? ((parsedTargetNum - resolvedPrice) / resolvedPrice) * 100
      : null;

  return (
    <Panel testId="emiten-thesis-panel" emphasis="blue">
      <SectionHeader
        title={`Meja Tesis & Valuasi Terpadu — ${cleanSym}`}
        subtitle={`${resolvedName} · Harga Terkini ${formatIDR(resolvedPrice)} · Hubungkan jangkar harga wajar langsung dengan tesis & syarat batal`}
        meta={[
          `${tickerTheses.length} Tesis Tercatat`,
          consensusAnchorPrice ? `Jangkar Wajar: ${formatIDR(consensusAnchorPrice)}` : 'Belum ada jangkar model',
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <MethodologyPopover
              metricId="dcf_intrinsic"
              label="Panduan Valuasi"
              currentValue={consensusAnchorPrice ? formatIDR(consensusAnchorPrice) : formatIDR(resolvedPrice)}
              symbol={cleanSym}
              companyName={resolvedName}
              sectorName={resolvedSector}
            />
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="wt-btn-primary !h-7 !px-2.5 text-[11px] inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showForm ? 'Tutup Form Tesis' : 'Tulis Tesis Baru'}</span>
            </button>
          </div>
        }
      />

      <div className={`${compact ? 'p-2.5 space-y-2.5' : 'p-3 space-y-3'} text-xs`}>
        {/* Valuation Anchor Strip + 1-click Target Price Pills */}
        {(anchorCandidates.length > 0 || stockMeta?.ratios) && (
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--wt-muted)] inline-flex items-center gap-1">
                <Target className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Jangkar Harga Wajar:
              </span>
              {anchorCandidates.map((cand) => {
                const diffPct = resolvedPrice > 0 ? ((cand.value - resolvedPrice) / resolvedPrice) * 100 : null;
                return (
                  <button
                    key={cand.label}
                    type="button"
                    onClick={() => {
                      setTargetPrice(String(cand.value));
                      setShowForm(true);
                    }}
                    title="Klik untuk jadikan Target Harga Tesis"
                    className="px-2 py-0.5 rounded border border-[var(--wt-border-strong)] bg-[var(--wt-surface)] hover:border-[var(--wt-blue)] text-[10.5px] font-mono tabular-nums inline-flex items-center gap-1 transition-colors"
                  >
                    <span className="text-[var(--wt-muted)]">{cand.label}:</span>
                    <span className="font-semibold text-[var(--wt-text)]">{formatIDR(cand.value)}</span>
                    {diffPct !== null && (
                      <span className={diffPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}>
                        ({diffPct >= 0 ? '+' : ''}
                        {diffPct.toFixed(0)}%)
                      </span>
                    )}
                  </button>
                );
              })}
              {anchorCandidates.length === 0 && stockMeta?.ratios && (
                <span className="font-mono text-[11px] text-[var(--wt-muted)]">
                  PER {stockMeta.ratios.per?.toFixed(1) ?? '—'}x · PBV {stockMeta.ratios.pbv?.toFixed(2) ?? '—'}x · ROE{' '}
                  {stockMeta.ratios.roePct?.toFixed(1) ?? '—'}% · Div Yield{' '}
                  {stockMeta.ratios.dividendYieldPct?.toFixed(2) ?? '—'}%
                </span>
              )}
            </div>
            {consensusAnchorPrice && (
              <span className="text-[10px] text-[var(--wt-muted)]">
                Klik nilai model di atas untuk mengisi target harga otomatis
              </span>
            )}
          </div>
        )}

        {/* AI Bull / Bear Debate & Thesis Synthesis Box */}
        <div className="rounded-lg border border-[var(--wt-blue)]/25 bg-[var(--wt-blue)]/[0.04] p-2.5 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
              <span className="font-heading font-semibold text-[11.5px] text-[var(--wt-text)]">
                Asisten Sintesis Tesis &amp; Debat Bull/Bear AI ({cleanSym})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 flex-1 sm:max-w-lg justify-end">
              <input
                type="text"
                value={userFocus}
                onChange={(e) => setUserFocus(e.target.value)}
                placeholder="Fokus opsional (mis. margin kredit, capex ekspansi, dividen)..."
                aria-label="Fokus analisis tesis AI"
                className="wt-input !h-7 flex-1 min-w-[180px] text-[11px]"
              />
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleSynthesizeAi()}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] inline-flex items-center gap-1 shrink-0"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Menyusun...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>{aiSynthesis ? 'Perbarui Draf AI' : 'Buat Draf Bull/Bear'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {aiError && (
            <div className="rounded border border-[var(--wt-negative)]/30 bg-[var(--wt-negative)]/5 px-2.5 py-1.5 text-[11px] text-[var(--wt-negative)]">
              {aiError}
            </div>
          )}

          {aiSynthesis && (
            <div className="space-y-2 pt-1 border-t border-[var(--wt-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--wt-text)]">{aiSynthesis.title}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--wt-elevated)] font-mono text-[10px]">
                    Keyakinan: {aiSynthesis.conviction} · {aiSynthesis.horizon}
                  </span>
                  {aiSynthesis.suggestedTargetPrice > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--wt-blue)]/10 text-[var(--wt-blue)] font-mono text-[10px] font-semibold">
                      Saran Target: {formatIDR(aiSynthesis.suggestedTargetPrice)}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={applyAiToForm}
                  className="wt-btn-primary !h-6 !px-2.5 text-[10.5px] inline-flex items-center gap-1"
                >
                  <FileText className="w-3 h-3" />
                  <span>Salin ke Form Tesis</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div className="rounded border border-[var(--wt-positive)]/25 bg-[var(--wt-positive)]/5 p-2 space-y-1">
                  <div className="text-[10.5px] font-semibold text-[var(--wt-positive)] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Skenario Bull (Pendorong Nilai)
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--wt-text)]">
                    {aiSynthesis.bullCase.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded border border-[var(--wt-negative)]/25 bg-[var(--wt-negative)]/5 p-2 space-y-1">
                  <div className="text-[10.5px] font-semibold text-[var(--wt-negative)] inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Skenario Bear (Risiko &amp; Penguji Tesis)
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--wt-text)]">
                    {aiSynthesis.bearCase.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)]">
                <strong className="text-[var(--wt-text)]">Syarat Batal / Evaluasi Ulang:</strong>{' '}
                {aiSynthesis.invalidationTrigger}
              </div>
            </div>
          )}
        </div>

        {/* Structured Thesis Form */}
        {showForm && (
          <form
            onSubmit={handleCreateThesis}
            className="rounded-lg border border-[var(--wt-border-strong)] bg-[var(--wt-surface)]/80 p-3 space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="sm:col-span-2">
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Judul Tesis ({cleanSym}) *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="wt-input w-full"
                  placeholder="Contoh: Akumulasi valuasi diskon pasca normalisasi NIM"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Keyakinan &amp; Horizon
                </label>
                <div className="flex gap-1">
                  <select
                    value={conviction}
                    onChange={(e) => setConviction(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')}
                    className="wt-select w-24 text-[11px]"
                  >
                    <option value="HIGH">HIGH</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="LOW">LOW</option>
                  </select>
                  <input
                    type="text"
                    value={horizon}
                    onChange={(e) => setHorizon(e.target.value)}
                    className="wt-input flex-1 min-w-0 text-[11px]"
                    placeholder="12–24 Bln"
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-0.5 gap-1">
                  <label className="block text-[10.5px] font-medium text-[var(--wt-muted)]">
                    Target Harga (IDR) {formUpsidePct !== null && `(${formatPct(formUpsidePct)})`}
                  </label>
                  {Number.isFinite(parsedTargetNum) && parsedTargetNum > 0 && activePortfolio && (
                    <button
                      type="button"
                      disabled={creatingAlertFor === 'form'}
                      onClick={() => void handleCreateValuationAlert(parsedTargetNum, 'Target Valuasi Form Tesis', 'form')}
                      className="text-[10px] font-medium text-[var(--wt-blue)] hover:underline inline-flex items-center gap-0.5"
                    >
                      <BellRing className="w-2.5 h-2.5" />
                      <span>{creatingAlertFor === 'form' ? 'Memasang...' : 'Pasang Alert'}</span>
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  className="wt-input w-full font-mono"
                  placeholder="Misal 11200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Alasan Masuk &amp; Keunggulan Bisnis (Entry Rationale) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={entryRationale}
                  onChange={(e) => setEntryRationale(e.target.value)}
                  className="wt-input !h-auto w-full py-1.5"
                  placeholder="Mengapa emiten ini menarik dibanding kompetitor dan harga pasar sekarang?"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Faktor Risiko Utama (Risk Factors) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={riskFactors}
                  onChange={(e) => setRiskFactors(e.target.value)}
                  className="wt-input !h-auto w-full py-1.5"
                  placeholder="Apa yang bisa menekan laba, margin, atau valuasi emiten ini?"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Katalis Terdekat (Catalysts)
                </label>
                <input
                  type="text"
                  value={catalysts}
                  onChange={(e) => setCatalysts(e.target.value)}
                  className="wt-input w-full"
                  placeholder="Rilis kinerja kuartalan, dividen tahunan, penurunan BI Rate..."
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-medium text-[var(--wt-muted)] mb-0.5">
                  Syarat Batal / Keluar (Invalidation Trigger)
                </label>
                <input
                  type="text"
                  value={exitRationale}
                  onChange={(e) => setExitRationale(e.target.value)}
                  className="wt-input w-full"
                  placeholder="Misal: ROE turun di bawah 12% dua kuartal beruntun atau harga capai target"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="wt-btn-secondary !h-7 !px-3"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="wt-btn-primary !h-7 !px-3"
              >
                {saving ? 'Menyimpan...' : `Simpan Tesis ${cleanSym}`}
              </button>
            </div>
          </form>
        )}

        {/* Saved Theses List for Ticker */}
        {tickerTheses.length > 0 ? (
          <div className="space-y-2">
            {tickerTheses.map((t) => {
              const stMeta = THESIS_STATUS_LABELS[t.status] ?? { label: t.status, tone: 'neutral' as const };
              const tUpside =
                resolvedPrice > 0 && t.targetPrice && t.targetPrice > 0
                  ? ((t.targetPrice - resolvedPrice) / resolvedPrice) * 100
                  : null;
              return (
                <div
                  key={t.id}
                  className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/70 p-2.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-heading font-semibold text-xs text-[var(--wt-text)]">
                          {t.title}
                        </span>
                        <StatusTextBadge label={stMeta.label} tone={stMeta.tone} />
                        <span className="px-1.5 py-0.5 rounded bg-[var(--wt-elevated)] font-mono text-[10px] text-[var(--wt-muted)]">
                          {t.conviction} · {t.horizon}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-mono text-[var(--wt-muted)] flex flex-wrap items-center gap-2">
                        {t.targetPrice ? (
                          <span className="inline-flex items-center gap-1 text-[var(--wt-text)]">
                            Target: <strong>{formatIDR(t.targetPrice)}</strong>
                            {tUpside !== null && (
                              <span
                                className={`inline-flex items-center font-semibold ${
                                  tUpside >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                                }`}
                              >
                                {tUpside >= 0 ? (
                                  <ArrowUpRight className="w-3 h-3" />
                                ) : (
                                  <ArrowDownRight className="w-3 h-3" />
                                )}
                                {formatPct(tUpside)}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span>Belum ada target harga</span>
                        )}
                        <span>· Dibuat {t.createdAt.slice(0, 10)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {t.targetPrice && t.targetPrice > 0 && activePortfolio && (
                        <button
                          type="button"
                          disabled={creatingAlertFor === t.id}
                          onClick={() =>
                            void handleCreateValuationAlert(
                              t.targetPrice!,
                              `Target Tesis: ${t.title.slice(0, 45)}`,
                              t.id
                            )
                          }
                          title={`Pasang alert harga ${formatIDR(t.targetPrice)} untuk ${cleanSym}`}
                          className="wt-btn-secondary !h-6 !px-2 text-[10.5px] inline-flex items-center gap-1 text-[var(--wt-blue)]"
                        >
                          <BellRing className="w-3 h-3" />
                          <span>{creatingAlertFor === t.id ? '...' : 'Pasang Alert'}</span>
                        </button>
                      )}
                      <select
                        aria-label={`Ubah status tesis ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          void updateThesis(t.id, {
                            status: e.target.value as 'ACTIVE' | 'UNDER_REVIEW' | 'CLOSED' | 'INVALIDATED',
                          })
                        }
                        className="wt-select !h-6 !py-0 !px-1.5 text-[10.5px] font-mono"
                      >
                        <option value="ACTIVE">AKTIF</option>
                        <option value="UNDER_REVIEW">TINJAU ULANG</option>
                        <option value="CLOSED">SELESAI</option>
                        <option value="INVALIDATED">BATAL</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void deleteThesis(t.id)}
                        title="Hapus tesis"
                        aria-label={`Hapus tesis ${t.title}`}
                        className="p-1 rounded text-[var(--wt-muted)] hover:text-[var(--wt-negative)] hover:bg-[var(--wt-negative)]/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] pt-1">
                    <div>
                      <span className="font-semibold text-[var(--wt-text)]">Alasan Masuk: </span>
                      <span className="text-[var(--wt-muted)]">{t.entryRationale}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--wt-negative)]">Risiko: </span>
                      <span className="text-[var(--wt-muted)]">{t.riskFactors}</span>
                    </div>
                    {t.catalysts && (
                      <div>
                        <span className="font-semibold text-[var(--wt-blue)]">Katalis: </span>
                        <span className="text-[var(--wt-muted)]">{t.catalysts}</span>
                      </div>
                    )}
                    {t.exitRationale && (
                      <div>
                        <span className="font-semibold text-[var(--wt-warning)]">Syarat Batal / Keluar: </span>
                        <span className="text-[var(--wt-muted)]">{t.exitRationale}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          !showForm && (
            <div className="rounded border border-dashed border-[var(--wt-border)] px-3 py-2 text-[11px] text-[var(--wt-muted)] flex items-center justify-between gap-2">
              <span>Belum ada tesis tercatat untuk {cleanSym}. Klik nilai wajar di atas atau "Tulis Tesis Baru" untuk mendokumentasikan keyakinan Anda.</span>
            </div>
          )
        )}
      </div>
    </Panel>
  );
}
