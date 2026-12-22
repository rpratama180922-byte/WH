import React, { useMemo, useState } from 'react';
import { Scale, ShoppingCart, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Panel, SectionHeader } from '../ui/TerminalPrimitives.tsx';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { computeIntelligentRebalancing } from '../../lib/institutionalAnalytics.ts';
import { formatCompactIDR, formatIDR } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';

export function RebalancingTaxEstimatorCard() {
  const { activePortfolio, stocks, settings } = useTerminal();
  const [thresholdPct, setThresholdPct] = useState<number>(3);
  const [customTargets, setCustomTargets] = useState<Record<string, number>>({});

  const primaryAccount = activePortfolio?.accounts[0];
  const buyFeePct = primaryAccount ? Number(primaryAccount.buyFeePct) : settings.defaultBuyFeePct;
  const sellFeePct = primaryAccount ? Number(primaryAccount.sellFeePct) : settings.defaultSellFeePct;

  const holdings = activePortfolio?.summary.holdings ?? [];

  const resolvedTargets = useMemo(() => {
    const map: Record<string, number> = {};
    if (!activePortfolio) return map;
    for (const t of activePortfolio.targets ?? []) {
      map[t.symbol] = t.targetWeightPct;
    }
    const hasSavedTargets = Object.values(map).some((v) => v > 0);
    if (!hasSavedTargets && holdings.length > 0) {
      const equalWeight = Number((90 / holdings.length).toFixed(1));
      for (const h of holdings) {
        map[h.symbol] = equalWeight;
      }
    }
    for (const [sym, val] of Object.entries(customTargets)) {
      map[sym] = val;
    }
    return map;
  }, [activePortfolio, holdings, customTargets]);

  const rebalance = useMemo(() => {
    if (!activePortfolio || activePortfolio.summary.totalValue <= 0) return null;
    const symbols = Array.from(
      new Set([...holdings.map((h) => h.symbol), ...Object.keys(resolvedTargets)])
    );
    if (symbols.length === 0) return null;

    return computeIntelligentRebalancing({
      totalPortfolioValue: activePortfolio.summary.totalValue,
      cashBalance: activePortfolio.summary.cashBalance,
      positions: symbols.map((sym) => {
        const h = holdings.find((x) => x.symbol === sym);
        const st = stocks.find((x) => x.symbol === sym);
        return {
          symbol: sym,
          currentUnits: h?.units ?? 0,
          avgCost: h?.avgCost ?? 0,
          marketPrice: h?.marketPrice ?? st?.close ?? 0,
          targetWeightPct: Number(resolvedTargets[sym]) || 0,
        };
      }),
      thresholdPct,
      buyFeePct,
      sellFeePct,
      lotSize: 100,
    });
  }, [activePortfolio, holdings, resolvedTargets, stocks, thresholdPct, buyFeePct, sellFeePct]);

  if (!activePortfolio || !rebalance) return null;

  return (
    <Panel testId="rebalancing-tax-estimator-card">
      <SectionHeader
        title="Rekomendasi Alokasi Ulang & Simulasi Pajak Beli-Jual"
        subtitle="Hitung otomatis jumlah lot BEI (100 lembar), biaya broker, dan estimasi PPh Final penjualan 0,1% sebelum mengeksekusi transaksi."
        meta={[
          `Beli ${(buyFeePct * 100).toFixed(2)}%`,
          `Jual+PPh ${(sellFeePct * 100).toFixed(2)}%`,
          `${rebalance.actionableOrdersCount} order disarankan`,
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--wt-muted)]">
              <span>Ambang Drift</span>
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={thresholdPct}
                onChange={(e) => setThresholdPct(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                className="wt-input !h-7 !w-16 !px-2 font-mono tabular-nums text-[11px]"
              />
              <span>%</span>
            </label>
            <button
              type="button"
              onClick={() => {
                if (holdings.length === 0) return;
                const eq = Number((90 / holdings.length).toFixed(1));
                const next: Record<string, number> = {};
                for (const h of holdings) next[h.symbol] = eq;
                setCustomTargets(next);
              }}
              className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] whitespace-nowrap shrink-0"
            >
              <Scale className="w-3 h-3" />
              <span>Ratakan 90% Ekuitas</span>
            </button>
          </div>
        }
      />

      <div className="p-3.5 space-y-3 text-xs">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          <div className="wt-bento-tile p-2.5 border border-[var(--wt-border)]">
            <div className="text-[10.5px] text-[var(--wt-muted)]">Est. Beli / Jual Bruto</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
              {formatCompactIDR(rebalance.grossBuyIdr)} / {formatCompactIDR(rebalance.grossSellIdr)}
            </div>
          </div>
          <div className="wt-bento-tile p-2.5 border border-[var(--wt-border)]">
            <div className="text-[10.5px] text-[var(--wt-muted)]">Biaya Broker</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
              {formatIDR(rebalance.totalEstimatedBrokerFeeIdr)}
            </div>
          </div>
          <div className="wt-bento-tile p-2.5 border border-[var(--wt-border)]">
            <div className="text-[10.5px] text-[var(--wt-muted)]">Est. PPh Final Jual</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-warning)] mt-0.5">
              {formatIDR(rebalance.totalEstimatedSellTaxIdr)}
            </div>
          </div>
          <div className="wt-bento-tile p-2.5 border border-[var(--wt-border)]">
            <div className="text-[10.5px] text-[var(--wt-muted)]">Total Friksi Transaksi</div>
            <div className="font-mono tabular-nums font-semibold text-[var(--wt-negative)] mt-0.5">
              {formatIDR(rebalance.totalEstimatedFrictionIdr)}
            </div>
          </div>
          <div className="wt-bento-tile p-2.5 border border-[var(--wt-border)]">
            <div className="text-[10.5px] text-[var(--wt-muted)]">Kas Pasca-Rebalance</div>
            <div
              className={`font-mono tabular-nums font-semibold mt-0.5 inline-flex items-center gap-1 ${
                rebalance.isCashSufficient ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
              }`}
            >
              {rebalance.isCashSufficient ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{formatCompactIDR(rebalance.postRebalanceCashBalance)}</span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-[var(--wt-border)] rounded-lg">
          <table className="w-full text-xs">
            <thead>
              <tr className="wt-table-head">
                <th className="text-left px-3 py-2 font-medium">Emiten</th>
                <th className="text-right px-2.5 py-2 font-medium">Bobot Saat Ini</th>
                <th className="text-right px-2.5 py-2 font-medium">Target (%)</th>
                <th className="text-right px-2.5 py-2 font-medium">Drift</th>
                <th className="text-center px-2.5 py-2 font-medium">Rekomendasi</th>
                <th className="text-right px-2.5 py-2 font-medium">Est. Biaya &amp; Pajak</th>
                <th className="text-right px-3 py-2 font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rebalance.rows.map((row) => (
                <tr key={row.symbol} className="wt-table-row">
                  <td className="px-3 py-2 font-mono font-bold text-[var(--wt-blue)]">{row.symbol}</td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {row.currentWeightPct.toFixed(1)}%
                  </td>
                  <td className="px-2.5 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      aria-label={`Target bobot ${row.symbol}`}
                      value={resolvedTargets[row.symbol] ?? 0}
                      onChange={(e) =>
                        setCustomTargets((prev) => ({
                          ...prev,
                          [row.symbol]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                        }))
                      }
                      className="wt-input !h-6.5 !w-16 !px-1.5 text-right font-mono tabular-nums text-[11px]"
                    />
                  </td>
                  <td
                    className={`px-2.5 py-2 text-right font-mono tabular-nums ${
                      row.withinThreshold
                        ? 'text-[var(--wt-muted)]'
                        : row.driftPct > 0
                          ? 'text-[var(--wt-negative)] font-semibold'
                          : 'text-[var(--wt-positive)] font-semibold'
                    }`}
                  >
                    {row.driftPct >= 0 ? '+' : ''}
                    {row.driftPct.toFixed(1)}%
                  </td>
                  <td className="px-2.5 py-2 text-center font-mono text-[11px]">
                    {row.intelligentAction === 'HOLD' ? (
                      <span className="text-[var(--wt-muted)]">HOLD (Dalam Band)</span>
                    ) : (
                      <span
                        className={`font-bold ${
                          row.intelligentAction === 'BUY'
                            ? 'text-[var(--wt-positive)]'
                            : 'text-[var(--wt-negative)]'
                        }`}
                      >
                        {row.intelligentAction} {row.intelligentLots} lot
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-[var(--wt-muted)]">
                    {row.intelligentAction === 'HOLD'
                      ? '—'
                      : formatIDR(row.estimatedBrokerFeeIdr + row.estimatedSellTaxIdr)}
                  </td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {row.intelligentAction !== 'HOLD' && row.intelligentLots > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          openQuickTrade({
                            symbol: row.symbol,
                            type: row.intelligentAction === 'BUY' ? 'BUY' : 'SELL',
                            lots: row.intelligentLots,
                            notes: `Rebalancing target ${resolvedTargets[row.symbol] ?? 0}% (drift ${row.driftPct.toFixed(1)}%)`,
                            sourceLabel: 'Simulator Rebalancing & Pajak',
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue)] hover:underline"
                      >
                        <ShoppingCart className="w-3 h-3" />
                        <span>Eksekusi</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--wt-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}
