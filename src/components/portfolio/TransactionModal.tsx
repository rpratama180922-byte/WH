import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { X, AlertCircle, ShieldCheck, AlertTriangle, TrendingUp, Target, Link2 } from 'lucide-react';
import { MOTION_EASE, MOTION_SPRINGS } from '../ui/MotionPrimitives.tsx';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR, formatPct, type TxType } from '../../lib/finance.ts';
import {
  computeFactorBreakdown,
  evaluateDataEligibilityGate,
  evaluatePortfolioSuitability,
  type PortfolioHoldingSlice,
} from '../../lib/core/recommendationIntelligence.ts';
import { NominalInput } from '../ui/NominalInput.tsx';

const TX_TYPE_OPTIONS: Array<{ value: TxType; label: string }> = [
  { value: 'BUY', label: 'BUY — Beli Saham' },
  { value: 'SELL', label: 'SELL — Jual Saham' },
  { value: 'DEPOSIT', label: 'DEPOSIT — Setor Dana RDN' },
  { value: 'WITHDRAWAL', label: 'WITHDRAWAL — Tarik Dana RDN' },
  { value: 'DIVIDEND', label: 'DIVIDEND — Dividen Tunai' },
  { value: 'INTEREST', label: 'INTEREST — Bunga RDN' },
  { value: 'FEE', label: 'FEE — Biaya Tambahan' },
  { value: 'TAX', label: 'TAX — Pajak' },
  { value: 'STOCK_SPLIT', label: 'STOCK_SPLIT — Pemecahan Saham' },
  { value: 'REVERSE_SPLIT', label: 'REVERSE_SPLIT — Penggabungan Saham' },
  { value: 'RIGHTS_ISSUE', label: 'RIGHTS_ISSUE — HMETD / Rights Issue' },
  { value: 'BONUS_SHARES', label: 'BONUS_SHARES — Saham Bonus' },
  { value: 'TRANSFER_IN', label: 'TRANSFER_IN — Transfer Saham Masuk' },
  { value: 'TRANSFER_OUT', label: 'TRANSFER_OUT — Transfer Saham Keluar' },
];

export function TransactionModal({
  open,
  onClose,
  defaultSymbol = '',
  defaultType = 'BUY',
  defaultLots,
  defaultNotes = '',
  sourceLabel = '',
}: {
  open: boolean;
  onClose: () => void;
  defaultSymbol?: string;
  defaultType?: TxType;
  defaultLots?: number;
  defaultNotes?: string;
  sourceLabel?: string;
}) {
  const { activePortfolio, portfolios, stocks, settings, theses, addTransaction, createNote } = useTerminal();

  const [portfolioId, setPortfolioId] = useState(activePortfolio?.id ?? '');
  const [accountId, setAccountId] = useState('');
  const [txType, setTxType] = useState<TxType>(defaultType);
  const [symbol, setSymbol] = useState(defaultSymbol || 'BBCA');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [inputMode, setInputMode] = useState<'LOTS' | 'SHARES'>('LOTS');
  const [qtyInput, setQtyInput] = useState('10');
  const [price, setPrice] = useState('');
  const [splitRatio, setSplitRatio] = useState('2');
  const [feeAmount, setFeeAmount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [saveToJournal, setSaveToJournal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setPortfolioId(activePortfolio?.id ?? portfolios[0]?.id ?? '');
      setTxType(defaultType);
      const sym = defaultSymbol || 'BBCA';
      setSymbol(sym);
      if (defaultLots && Number.isFinite(defaultLots) && defaultLots > 0) {
        setInputMode('LOTS');
        setQtyInput(String(Math.max(1, Math.floor(defaultLots))));
      }
      const equityDefault = ['BUY', 'SELL', 'RIGHTS_ISSUE', 'TRANSFER_IN', 'TRANSFER_OUT'].includes(defaultType);
      const st = stocks.find((s) => s.symbol === sym.toUpperCase());
      setPrice(equityDefault && st ? String(st.close) : '');
      setNotes(defaultNotes || '');
      setSaveToJournal(Boolean(sourceLabel || defaultNotes));
      setErrorMsg(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultSymbol, defaultType, defaultLots, defaultNotes, sourceLabel]);

  const selectedPortfolio = portfolios.find((p) => p.id === portfolioId) ?? activePortfolio;
  const selectedStock = stocks.find((s) => s.symbol === symbol.toUpperCase());

  const needsSymbol = ![
    'DEPOSIT',
    'WITHDRAWAL',
    'INTEREST',
    'FEE',
    'TAX',
  ].includes(txType);

  const isEquityTrade = ['BUY', 'SELL', 'RIGHTS_ISSUE', 'TRANSFER_IN', 'TRANSFER_OUT'].includes(txType);
  const isCashEvent = ['DEPOSIT', 'WITHDRAWAL', 'INTEREST', 'FEE', 'TAX'].includes(txType);
  const isSplitAction = ['STOCK_SPLIT', 'REVERSE_SPLIT', 'BONUS_SHARES'].includes(txType);

  // Sync market price if stocks finish loading while modal is open and price is empty
  useEffect(() => {
    if (open && selectedStock && isEquityTrade && !price) {
      setPrice(String(selectedStock.close));
    }
  }, [open, selectedStock, isEquityTrade, price]);

  // Auto-calculate IDX broker fee when qty/price changes
  useEffect(() => {
    const qtyNum = Number(qtyInput) || 0;
    const shares = inputMode === 'LOTS' ? qtyNum * 100 : qtyNum;
    const px = Number(price) || 0;
    const gross = shares * px;
    if (txType === 'BUY' || txType === 'RIGHTS_ISSUE') {
      setFeeAmount(String(Math.round(gross * settings.defaultBuyFeePct)));
      setTaxAmount('0');
    } else if (txType === 'SELL') {
      setFeeAmount(String(Math.round(gross * settings.defaultSellFeePct)));
      setTaxAmount('0');
    } else if (txType === 'DIVIDEND') {
      setFeeAmount('0');
      setTaxAmount(String(Math.round(gross * settings.dividendTaxPct)));
    }
  }, [qtyInput, inputMode, price, txType, settings.defaultBuyFeePct, settings.defaultSellFeePct, settings.dividendTaxPct]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const parsedQty = Number(qtyInput) || 0;
  const units = isEquityTrade || txType === 'DIVIDEND' ? (inputMode === 'LOTS' ? parsedQty * 100 : parsedQty) : 1;
  const numericPrice = Number(price) || 0;
  const numericFee = Number(feeAmount) || 0;
  const numericTax = Number(taxAmount) || 0;
  const grossEst = isCashEvent ? numericPrice : units * numericPrice;

  const preTradeImpact = useMemo(() => {
    if (!isEquityTrade || !selectedStock) return null;

    const totalVal = selectedPortfolio?.summary.totalValue ?? 0;
    const cashBefore = selectedPortfolio?.summary.cashBalance ?? 0;
    const holdingsRaw = selectedPortfolio?.summary.holdings ?? [];
    const stockSectorBySymbol = new Map(stocks.map((s) => [s.symbol.toUpperCase(), s.sectorName]));

    const holdingSlices: PortfolioHoldingSlice[] = holdingsRaw
      .filter((h) => h.units > 0)
      .map((h) => ({
        symbol: h.symbol,
        sectorName: h.sectorName || stockSectorBySymbol.get(h.symbol.toUpperCase()) || 'Lainnya',
        weightPct: h.weightPct ?? (totalVal > 0 && h.marketValue ? (h.marketValue / totalVal) * 100 : 0),
        marketValue: h.marketValue ?? 0,
      }));

    const existingHolding = holdingsRaw.find(
      (h) => h.symbol.toUpperCase() === selectedStock.symbol.toUpperCase()
    );
    const existingUnits = existingHolding?.units ?? 0;
    const existingWeightPct =
      existingHolding?.weightPct ??
      (totalVal > 0 && existingHolding?.marketValue ? (existingHolding.marketValue / totalVal) * 100 : 0);

    const gate = evaluateDataEligibilityGate(selectedStock);
    const factors = computeFactorBreakdown(selectedStock);
    const issuerScore = Math.round(
      factors.qualityScore * 0.34 +
        factors.valuationScore * 0.34 +
        factors.riskControlScore * 0.16 +
        factors.liquidityScore * 0.16
    );

    const activeThesis = theses.find(
      (t) => (t.symbol ?? '').toUpperCase() === selectedStock.symbol.toUpperCase() && t.status === 'ACTIVE'
    );
    const thesisUpsidePct =
      activeThesis?.targetPrice && activeThesis.targetPrice > 0 && selectedStock.close > 0
        ? ((activeThesis.targetPrice - selectedStock.close) / selectedStock.close) * 100
        : null;

    const isBuySide = txType === 'BUY' || txType === 'RIGHTS_ISSUE' || txType === 'TRANSFER_IN';
    const isCashOutflowBuy = txType === 'BUY' || txType === 'RIGHTS_ISSUE';
    const totalOutflow = grossEst + numericFee + numericTax;
    const netSellProceeds = Math.max(0, grossEst - numericFee - numericTax);

    if (isBuySide) {
      const effectiveTotalForFit = totalVal > 0 ? totalVal : Math.max(totalOutflow, 1);
      const fit = evaluatePortfolioSuitability({
        stock: selectedStock,
        portfolioTotalValue: effectiveTotalForFit,
        holdings: holdingSlices,
        proposedAllocationIdr: grossEst,
        settings,
      });
      const cashAfter = isCashOutflowBuy ? cashBefore - totalOutflow : cashBefore;
      const cashInsufficient = isCashOutflowBuy && totalOutflow > cashBefore;

      let badgeLabel = 'LAYAK & PATUH IPS';
      let badgeTone: 'positive' | 'warning' | 'negative' = 'positive';
      if (cashInsufficient) {
        badgeLabel = 'KAS RDN KURANG';
        badgeTone = 'negative';
      } else if (fit.verdict === 'UNSUITABLE_CONCENTRATION' || fit.verdict === 'UNSUITABLE_MANDATE') {
        badgeLabel = fit.verdict === 'UNSUITABLE_CONCENTRATION' ? 'OVER-KONSENTRASI' : 'PLAFON SEKTOR';
        badgeTone = 'negative';
      } else if (fit.verdict === 'UNSUITABLE_LIQUIDITY') {
        badgeLabel = 'LIKUIDITAS TIPIS';
        badgeTone = 'warning';
      } else if (fit.verdict === 'FIT_CONDITIONAL' || gate.status !== 'VERIFIED_ELIGIBLE') {
        badgeLabel = 'LAYAK BERSYARAT';
        badgeTone = 'warning';
      }

      const reasons = [...fit.reasons];
      if (cashInsufficient) {
        reasons.unshift(
          `Kebutuhan dana ${formatIDR(totalOutflow)} melebihi kas RDN tersedia (${formatIDR(cashBefore)}).`
        );
      }
      if (gate.status !== 'VERIFIED_ELIGIBLE' && gate.reasons[0]) {
        reasons.push(gate.reasons[0]);
      }

      return {
        side: 'BUY' as const,
        gate,
        issuerScore,
        factors,
        activeThesis,
        thesisUpsidePct,
        badgeLabel,
        badgeTone,
        existingUnits,
        existingWeightPct,
        postTradeWeightPct: fit.postTradeWeightPct,
        currentSectorWeightPct: holdingSlices
          .filter((h) => h.sectorName === selectedStock.sectorName)
          .reduce((s, h) => s + h.weightPct, 0),
        postTradeSectorWeightPct: fit.postTradeSectorWeightPct,
        cashBefore,
        cashAfter,
        cashInsufficient,
        estimatedDaysToExit: fit.estimatedDaysToExit,
        estRealizedPnl: null as number | null,
        oversellWarning: false,
        reasons: reasons.slice(0, 3),
      };
    }

    // SELL / TRANSFER_OUT
    const oversellWarning = !settings.allowShortPositions && units > existingUnits;
    const sellShareRatio = existingUnits > 0 ? Math.min(1, units / existingUnits) : 0;
    const postTradeWeightPct = Math.max(0, existingWeightPct * (1 - sellShareRatio));
    const currentSectorWeightPct = holdingSlices
      .filter((h) => h.sectorName === selectedStock.sectorName)
      .reduce((s, h) => s + h.weightPct, 0);
    const postTradeSectorWeightPct = Math.max(0, currentSectorWeightPct - (existingWeightPct - postTradeWeightPct));
    const cashAfter = txType === 'SELL' ? cashBefore + netSellProceeds : cashBefore;
    const estRealizedPnl =
      existingHolding && existingHolding.avgCost > 0
        ? (numericPrice - existingHolding.avgCost) * units - numericFee - numericTax
        : null;

    const reasons: string[] = [];
    if (oversellWarning) {
      reasons.push(
        `Kuantitas jual (${units.toLocaleString('id-ID')} lbr) melebihi posisi saat ini (${existingUnits.toLocaleString('id-ID')} lbr).`
      );
    } else if (existingUnits === 0) {
      reasons.push(`Belum ada posisi ${selectedStock.symbol} di portofolio ini.`);
    } else {
      reasons.push(
        `Menjual ${(sellShareRatio * 100).toFixed(0)}% posisi; bobot saham turun dari ${existingWeightPct.toFixed(1)}% ke ${postTradeWeightPct.toFixed(1)}%.`
      );
    }

    return {
      side: 'SELL' as const,
      gate,
      issuerScore,
      factors,
      activeThesis,
      thesisUpsidePct,
      badgeLabel: oversellWarning ? 'UNIT TIDAK CUKUP' : existingUnits === 0 ? 'TIDAK ADA POSISI' : 'SIAP EKSEKUSI JUAL',
      badgeTone: (oversellWarning || existingUnits === 0 ? 'negative' : 'positive') as 'positive' | 'warning' | 'negative',
      existingUnits,
      existingWeightPct,
      postTradeWeightPct,
      currentSectorWeightPct,
      postTradeSectorWeightPct,
      cashBefore,
      cashAfter,
      cashInsufficient: false,
      estimatedDaysToExit: null as number | null,
      estRealizedPnl,
      oversellWarning,
      reasons,
    };
  }, [
    isEquityTrade,
    selectedStock,
    selectedPortfolio,
    stocks,
    theses,
    txType,
    grossEst,
    numericFee,
    numericTax,
    numericPrice,
    units,
    settings,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await addTransaction({
        portfolioId,
        accountId: accountId || null,
        symbol: needsSymbol ? symbol.toUpperCase() : null,
        txType,
        txDate: new Date(`${txDate}T09:00:00Z`).toISOString(),
        units: isSplitAction ? 0 : units,
        price: isSplitAction ? 0 : numericPrice,
        feeAmount: numericFee,
        taxAmount: numericTax,
        splitRatio: isSplitAction ? Number(splitRatio) || 1 : null,
        notes: notes.trim() || null,
      });

      if (saveToJournal && needsSymbol && isEquityTrade) {
        const cleanSym = symbol.toUpperCase();
        const lotsCount = Math.round(units / 100);
        const category =
          txType === 'BUY'
            ? 'Keputusan Beli'
            : txType === 'SELL'
              ? 'Keputusan Jual'
              : 'Catatan Transaksi';
        const lines = [
          `Transaksi: ${txType} ${cleanSym} · ${lotsCount} lot (${units.toLocaleString('id-ID')} lembar) @ ${formatIDR(numericPrice)}`,
          `Tanggal: ${txDate} · Nilai kotor: ${formatIDR(grossEst)}`,
          sourceLabel ? `Sumber alur: ${sourceLabel}` : '',
          preTradeImpact ? `Status kecocokan pra-transaksi: ${preTradeImpact.badgeLabel}` : '',
          notes.trim() ? `\nAlasan / Catatan:\n${notes.trim()}` : '',
        ].filter(Boolean);
        void createNote({
          symbol: cleanSym,
          title: `${txType} ${cleanSym} (${lotsCount} lot @ ${formatIDR(numericPrice)})`,
          category,
          content: lines.join('\n'),
          tags: [cleanSym, txType.toLowerCase(), 'transaksi-terhubung'],
        }).catch(() => {});
      }

      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.16, ease: MOTION_EASE }}
      className="fixed inset-0 z-[75] bg-[#0B0D13]/65 backdrop-blur-[3px] flex items-center justify-center p-2 sm:p-4 wt-safe-bottom"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      data-testid="quick-trade-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={MOTION_SPRINGS.modal}
        className="w-full max-w-2xl max-h-[calc(100dvh-1.5rem)] flex flex-col bg-white dark:bg-[#141824] border border-[#E2E7F0] dark:border-[#232A3B] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-[#E2E7F0] dark:border-[#232A3B]">
          <div className="min-w-0">
            <h2 id="tx-modal-title" className="font-heading text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Catat Transaksi Portofolio (BEI / IDR)
            </h2>
            {sourceLabel && (
              <div className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-[var(--wt-blue-text)]">
                <Link2 className="w-3 h-3 shrink-0" />
                <span className="truncate">Terhubung dari: {sourceLabel}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal transaksi"
            className="w-9 h-9 flex items-center justify-center rounded-md text-[#475569] dark:text-[#8C95AA] hover:bg-[#F1F4F9] dark:hover:bg-[#1B2030] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors wt-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-3 sm:p-4 space-y-3 text-xs overflow-y-auto flex-1">
          {errorMsg && (
            <div className="flex items-start gap-2 p-2.5 rounded-md border border-[#D63C49]/50 dark:border-[#F05A66]/50 bg-[#F05A66]/10 text-[#B91C1C] dark:text-[#F05A66]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-portfolio" className="block font-medium mb-1">
                Portofolio
              </label>
              <select
                id="tx-portfolio"
                value={portfolioId}
                onChange={(e) => setPortfolioId(e.target.value)}
                className="wt-select w-full !h-9"
              >
                {portfolios.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-account" className="block font-medium mb-1">
                Akun Sekuritas / RDN (Opsional)
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="wt-select w-full !h-9"
              >
                <option value="">-- Akun Umum Portofolio --</option>
                {(selectedPortfolio?.accounts ?? []).map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.brokerName} ({acc.rdnBank ?? 'RDN'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-type" className="block font-medium mb-1">
                Tipe Transaksi
              </label>
              <select
                id="tx-type"
                value={txType}
                onChange={(e) => {
                  const nextType = e.target.value as TxType;
                  setTxType(nextType);
                  const nextIsEquity = ['BUY', 'SELL', 'RIGHTS_ISSUE', 'TRANSFER_IN', 'TRANSFER_OUT'].includes(nextType);
                  const nextIsCash = ['DEPOSIT', 'WITHDRAWAL', 'INTEREST', 'FEE', 'TAX'].includes(nextType);
                  if (nextIsCash) {
                    setPrice('');
                    setFeeAmount('0');
                    setTaxAmount('0');
                  } else if (nextIsEquity) {
                    setPrice(selectedStock ? String(selectedStock.close) : '');
                  } else {
                    setPrice('');
                  }
                }}
                className="wt-select w-full !h-9"
              >
                {TX_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-date" className="block font-medium mb-1">
                Tanggal Eksekusi
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="wt-input w-full !h-9 font-mono"
              />
            </div>
          </div>

          {needsSymbol && (
            <div>
              <label htmlFor="tx-symbol" className="block font-medium mb-1">
                Emiten BEI
              </label>
              <select
                id="tx-symbol"
                value={symbol}
                onChange={(e) => {
                  const sym = e.target.value;
                  setSymbol(sym);
                  const found = stocks.find((s) => s.symbol === sym);
                  if (found && isEquityTrade) {
                    setPrice(String(found.close));
                  }
                }}
                className="wt-select w-full !h-9"
              >
                {stocks.map((s) => (
                  <option key={s.symbol} value={s.symbol}>
                    {s.symbol} — {s.name} ({formatIDR(s.close)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {isSplitAction ? (
            <div>
              <label htmlFor="tx-split-ratio" className="block font-medium mb-1">
                Rasio Saham Baru / Saham Lama (contoh: 5 untuk 1:5 Split, 0.2 untuk 5:1 Reverse)
              </label>
              <input
                id="tx-split-ratio"
                type="number"
                step="0.0001"
                min="0.01"
                required
                value={splitRatio}
                onChange={(e) => setSplitRatio(e.target.value)}
                className="wt-input w-full !h-9 font-mono"
              />
            </div>
          ) : isCashEvent ? (
            <div>
              <label htmlFor="tx-cash-amount" className="block font-medium mb-1">
                Nominal Dana (IDR)
              </label>
              <NominalInput
                id="tx-cash-amount"
                min={1}
                required
                value={price}
                onValueChange={(_, raw) => setPrice(raw)}
                placeholder="10.000.000"
                className="wt-input w-full !h-9 font-mono"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="tx-qty" className="font-medium">
                    Kuantitas ({inputMode === 'LOTS' ? 'Lot' : 'Lembar'})
                  </label>
                  <button
                    type="button"
                    onClick={() => setInputMode((m) => (m === 'LOTS' ? 'SHARES' : 'LOTS'))}
                    className="text-[10px] text-[var(--wt-blue)] hover:underline"
                  >
                    Ubah ke {inputMode === 'LOTS' ? 'Lembar' : 'Lot'}
                  </button>
                </div>
                <NominalInput
                  id="tx-qty"
                  allowDecimal
                  min={0.01}
                  required
                  value={qtyInput}
                  onValueChange={(_, raw) => setQtyInput(raw)}
                  placeholder="10"
                  className="wt-input w-full !h-9 font-mono"
                />
                <div className="text-[10px] text-[#475569] dark:text-[#8C95AA] mt-0.5 font-mono">
                  = {units.toLocaleString('id-ID')} lembar
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="tx-price" className="block font-medium mb-1">
                  {txType === 'DIVIDEND' ? 'Dividen per Saham (DPS / IDR)' : 'Harga Eksekusi per Saham (IDR)'}
                </label>
                <NominalInput
                  id="tx-price"
                  allowDecimal={txType === 'DIVIDEND'}
                  min={0}
                  required
                  value={price}
                  onValueChange={(_, raw) => setPrice(raw)}
                  placeholder={txType === 'DIVIDEND' ? '250' : '9.350'}
                  className="wt-input w-full !h-9 font-mono"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-fee" className="block font-medium mb-1">
                Biaya Broker / Komisi (IDR)
              </label>
              <NominalInput
                id="tx-fee"
                allowDecimal={false}
                min={0}
                value={feeAmount}
                onValueChange={(_, raw) => setFeeAmount(raw || '0')}
                className="wt-input w-full !h-9 font-mono"
              />
            </div>
            <div>
              <label htmlFor="tx-tax" className="block font-medium mb-1">
                Pajak Final / PPh (IDR)
              </label>
              <NominalInput
                id="tx-tax"
                allowDecimal={false}
                min={0}
                value={taxAmount}
                onValueChange={(_, raw) => setTaxAmount(raw || '0')}
                className="wt-input w-full !h-9 font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tx-notes" className="block font-medium mb-1">
              Catatan Transaksi
            </label>
            <input
              id="tx-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Akumulasi kuartal IV"
              className="wt-input w-full !h-9"
            />
          </div>

          {!isSplitAction && (
            <div className="p-2.5 rounded-md bg-[#F1F4F9] dark:bg-[#0B0D13] border border-[#E2E7F0] dark:border-[#232A3B] flex items-center justify-between">
              <span className="text-[#475569] dark:text-[#8C95AA]">
                {txType === 'BUY' || txType === 'RIGHTS_ISSUE'
                  ? 'Total Kebutuhan Kas (Nilai + Biaya):'
                  : txType === 'SELL'
                    ? 'Estimasi Dana Bersih Diterima:'
                    : 'Estimasi Nilai Kotor:'}
              </span>
              <span className="font-mono tabular-nums font-semibold">
                {txType === 'BUY' || txType === 'RIGHTS_ISSUE'
                  ? formatIDR(grossEst + numericFee + numericTax)
                  : txType === 'SELL'
                    ? formatIDR(Math.max(0, grossEst - numericFee - numericTax))
                    : formatIDR(grossEst)}
              </span>
            </div>
          )}

          {preTradeImpact && selectedStock && (
            <div
              data-testid="pre-trade-suitability-card"
              className="rounded-md border border-[#E2E7F0] dark:border-[#232A3B] bg-[#F8FAFC] dark:bg-[#0F131E] p-2.5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {preTradeImpact.badgeTone === 'positive' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-[#047857] dark:text-[#1FD195]" />
                  ) : (
                    <AlertTriangle
                      className={`w-3.5 h-3.5 ${
                        preTradeImpact.badgeTone === 'negative'
                          ? 'text-[#B91C1C] dark:text-[#F05A66]'
                          : 'text-[#B45309] dark:text-[#FBBF24]'
                      }`}
                    />
                  )}
                  <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Kelayakan Emiten &amp; Dampak Portofolio ({selectedStock.symbol})
                  </span>
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                    preTradeImpact.badgeTone === 'positive'
                      ? 'bg-[#047857]/12 text-[#065F46] dark:text-[#1FD195]'
                      : preTradeImpact.badgeTone === 'negative'
                        ? 'bg-[#DC2626]/12 text-[#B91C1C] dark:text-[#F05A66]'
                        : 'bg-[#D97706]/12 text-[#92400E] dark:text-[#FBBF24]'
                  }`}
                >
                  {preTradeImpact.badgeLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                <div className="rounded border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] px-2 py-1.5">
                  <div className="text-[10px] font-sans text-[#475569] dark:text-[#8C95AA]">Skor Kelayakan</div>
                  <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-[var(--wt-blue)]" />
                    <span>{preTradeImpact.issuerScore}/100</span>
                  </div>
                </div>
                <div className="rounded border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] px-2 py-1.5">
                  <div className="text-[10px] font-sans text-[#475569] dark:text-[#8C95AA]">Bobot Saham</div>
                  <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {preTradeImpact.existingWeightPct.toFixed(1)}% →{' '}
                    <span
                      className={
                        preTradeImpact.postTradeWeightPct > (settings.riskMaxSingleStockPct ?? 25)
                          ? 'text-[#B91C1C] dark:text-[#F05A66]'
                          : 'text-[var(--wt-blue)]'
                      }
                    >
                      {preTradeImpact.postTradeWeightPct.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="rounded border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] px-2 py-1.5">
                  <div className="text-[10px] font-sans text-[#475569] dark:text-[#8C95AA]">Bobot Sektor</div>
                  <div className="font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {preTradeImpact.currentSectorWeightPct.toFixed(1)}% → {preTradeImpact.postTradeSectorWeightPct.toFixed(1)}%
                  </div>
                </div>
                <div className="rounded border border-[#E2E7F0] dark:border-[#232A3B] bg-white dark:bg-[#141824] px-2 py-1.5">
                  <div className="text-[10px] font-sans text-[#475569] dark:text-[#8C95AA]">
                    {preTradeImpact.side === 'BUY' ? 'Sisa Kas RDN' : 'Est. P/L Realisasi'}
                  </div>
                  <div
                    className={`font-bold ${
                      preTradeImpact.side === 'BUY'
                        ? preTradeImpact.cashInsufficient
                          ? 'text-[#B91C1C] dark:text-[#F05A66]'
                          : 'text-[#0F172A] dark:text-[#F1F5F9]'
                        : (preTradeImpact.estRealizedPnl ?? 0) >= 0
                          ? 'text-[#065F46] dark:text-[#1FD195]'
                          : 'text-[#B91C1C] dark:text-[#F05A66]'
                    }`}
                  >
                    {preTradeImpact.side === 'BUY'
                      ? formatIDR(preTradeImpact.cashAfter)
                      : preTradeImpact.estRealizedPnl !== null
                        ? formatIDR(preTradeImpact.estRealizedPnl)
                        : '—'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono tabular-nums text-[#475569] dark:text-[#8C95AA]">
                <span>PER: {selectedStock.ratios?.per?.toFixed(1) ?? '—'}x</span>
                <span>PBV: {selectedStock.ratios?.pbv?.toFixed(2) ?? '—'}x</span>
                <span>ROE: {selectedStock.ratios?.roePct?.toFixed(1) ?? '—'}%</span>
                <span>Yield: {selectedStock.ratios?.dividendYieldPct?.toFixed(2) ?? '—'}%</span>
                {preTradeImpact.estimatedDaysToExit !== null && (
                  <span>Keluar 10% ADV: {preTradeImpact.estimatedDaysToExit.toFixed(2)} hr</span>
                )}
                {preTradeImpact.activeThesis?.targetPrice && (
                  <span className="inline-flex items-center gap-1 text-[var(--wt-blue)] font-semibold">
                    <Target className="w-3 h-3" />
                    Target Tesis: {formatIDR(preTradeImpact.activeThesis.targetPrice)}
                    {preTradeImpact.thesisUpsidePct !== null && ` (${formatPct(preTradeImpact.thesisUpsidePct)})`}
                  </span>
                )}
              </div>

              <ul className="space-y-0.5 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                {preTradeImpact.reasons.map((r, idx) => (
                  <li key={idx}>• {r}</li>
                ))}
              </ul>
            </div>
          )}

          {isEquityTrade && needsSymbol && (
            <label className="flex items-start gap-2 px-2.5 py-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/45 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveToJournal}
                onChange={(e) => setSaveToJournal(e.target.checked)}
                className="mt-0.5 accent-[var(--wt-blue-fill)]"
              />
              <span className="text-[11px] leading-snug text-[var(--wt-muted)]">
                <strong className="text-[var(--wt-text)]">Catat alasan ke Jurnal Investasi</strong> — simpan otomatis ringkasan harga, lot, status kecocokan, dan catatan ini untuk evaluasi pasca-transaksi.
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="wt-btn-secondary !h-9 !px-4"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="wt-btn-primary !h-9 !px-4"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
