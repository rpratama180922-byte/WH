import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
} from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { formatPct } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';
import { evaluatePortfolioSignalAlignment } from '../../lib/portfolioSignalAlignment.ts';

interface ActivePortfolioSignalBridgeProps {
  mode: 'SMART_MONEY' | 'QUANT_STRATEGY';
}

export const ActivePortfolioSignalBridge: React.FC<ActivePortfolioSignalBridgeProps> = ({
  mode,
}) => {
  const {
    portfolios,
    activePortfolio,
    activePortfolioId,
    setActivePortfolioId,
    stocks,
    settings,
  } = useTerminal();
  const { activeSymbol, setActiveSymbol } = useQuantLab();

  const alignment = useMemo(
    () =>
      evaluatePortfolioSignalAlignment({
        portfolio: activePortfolio,
        stocks,
        activeSymbol,
        riskMaxSingleStockPct: settings.riskMaxSingleStockPct,
        riskMaxVolatilityPct: settings.riskMaxVolatilityPct,
      }),
    [activePortfolio, stocks, activeSymbol, settings]
  );

  if (!alignment) {
    return (
      <div
        data-testid="active-portfolio-signal-bridge"
        className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2 text-[var(--wt-muted)]">
          <Briefcase className="w-4 h-4 text-[var(--wt-blue-text)]" />
          <span>Belum ada portofolio aktif untuk dipetakan ke sinyal {mode === 'SMART_MONEY' ? 'Smart Money' : 'Kuantitatif'}.</span>
        </div>
        <Link to="/portfolio-office/portfolios" className="wt-btn-secondary !h-7 !px-2.5 !text-[11px]">
          Buat / Pilih Portofolio
        </Link>
      </div>
    );
  }

  const ctx = alignment.activeSymbolContext;
  const biasStyle = (bias: 'ACCUMULATION' | 'NEUTRAL' | 'DISTRIBUTION') =>
    bias === 'ACCUMULATION'
      ? 'text-[var(--wt-positive)] bg-[var(--wt-positive)]/12 border-[var(--wt-positive)]/35'
      : bias === 'DISTRIBUTION'
        ? 'text-[var(--wt-negative)] bg-[var(--wt-negative)]/12 border-[var(--wt-negative)]/35'
        : 'text-[var(--wt-muted)] bg-[var(--wt-elevated)] border-[var(--wt-border)]';

  const biasLabel = (bias: 'ACCUMULATION' | 'NEUTRAL' | 'DISTRIBUTION') =>
    bias === 'ACCUMULATION' ? 'Akumulasi / Kuat' : bias === 'DISTRIBUTION' ? 'Distribusi / Hati-hati' : 'Netral';

  return (
    <div
      data-testid="active-portfolio-signal-bridge"
      className="wt-glass rounded-xl border border-[var(--wt-border)] p-3.5 space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-cyan)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)]">
              Penyelarasan Sinyal {mode === 'SMART_MONEY' ? 'Smart Money' : 'Strategi Quant'} dengan Portofolio Aktif
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Membandingkan eksposur kepemilikan riil di <strong className="text-[var(--wt-text)]">{alignment.portfolioName}</strong> terhadap skor sinyal teknikal &amp; arus modal terbaru.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {portfolios.length > 1 && (
            <select
              value={activePortfolioId}
              onChange={(e) => setActivePortfolioId(e.target.value)}
              className="wt-input !h-7 !py-0 !px-2 !text-[11px] min-w-[140px]"
              aria-label="Pilih portofolio aktif untuk penyelarasan sinyal"
            >
              {portfolios.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <Link
            to="/portfolio-office"
            className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] flex items-center gap-1"
          >
            <span>Buka Portofolio</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>
      </div>

      {/* KPI Strip + Active Symbol Context */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5">
        <div className="xl:col-span-5 grid grid-cols-3 gap-2">
          <div className="wt-bento-tile p-2.5">
            <div className="text-[10px] text-[var(--wt-muted)]">Skor Sinyal Portofolio</div>
            <div className="font-mono text-base font-bold text-[var(--wt-text)] tabular-nums mt-0.5">
              {alignment.weightedSignalScore}/100
            </div>
            <div className="text-[10px] text-[var(--wt-muted)]">Tertimbang bobot</div>
          </div>
          <div className="wt-bento-tile p-2.5">
            <div className="text-[10px] text-[var(--wt-muted)]">Bobot Akumulasi</div>
            <div className="font-mono text-base font-bold text-[var(--wt-positive)] tabular-nums mt-0.5">
              {alignment.bullishWeightPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-[var(--wt-muted)]">Selaras momentum</div>
          </div>
          <div className="wt-bento-tile p-2.5">
            <div className="text-[10px] text-[var(--wt-muted)]">Bobot Waspada</div>
            <div className="font-mono text-base font-bold text-[var(--wt-negative)] tabular-nums mt-0.5">
              {alignment.cautionWeightPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-[var(--wt-muted)]">Perlu review risiko</div>
          </div>
        </div>

        {ctx && (
          <div className="xl:col-span-7 wt-bento-tile p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[var(--wt-text)]">{ctx.symbol}</span>
                <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${biasStyle(ctx.bias)}`}>
                  {biasLabel(ctx.bias)} ({ctx.signalScore}/100)
                </span>
                {ctx.isHeld ? (
                  <span className="text-[11px] font-mono text-[var(--wt-blue-text)]">
                    Dimiliki: {ctx.heldLots} lot ({ctx.heldWeightPct.toFixed(1)}%) · P/L {formatPct(ctx.heldUnrealizedPnlPct)}
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--wt-muted)]">
                    Kandidat baru (belum ada di portofolio)
                  </span>
                )}
              </div>
              {ctx.suitability && (
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--wt-muted)]">
                  {ctx.suitability.mandateCompliant ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0" />
                  )}
                  <span className="truncate">
                    Kecocokan Mandat IPS: <strong className="text-[var(--wt-text)]">{ctx.suitability.verdict}</strong> · Skor {ctx.suitability.suitabilityScore}/100 · Pasca-beli {ctx.suitability.postTradeWeightPct.toFixed(1)}%
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                openQuickTrade({
                  symbol: ctx.symbol,
                  type: ctx.bias === 'DISTRIBUTION' && ctx.isHeld ? 'SELL' : 'BUY',
                  notes: `${mode === 'SMART_MONEY' ? 'Smart Money' : 'Quant Studio'} alignment (${ctx.signalScore}/100) — ${alignment.portfolioName}`,
                  sourceLabel: mode === 'SMART_MONEY' ? 'Smart Money · Portofolio' : 'Quant Studio · Portofolio',
                })
              }
              className="wt-btn-primary !h-7 !px-2.5 !text-[11px] shrink-0"
            >
              <ShoppingCart className="w-3 h-3" />
              <span>{ctx.bias === 'DISTRIBUTION' && ctx.isHeld ? `Kurangi ${ctx.symbol}` : `Order ${ctx.symbol}`}</span>
            </button>
          </div>
        )}
      </div>

      {/* Holdings Alignment Table */}
      {alignment.rows.length > 0 && (
        <div className="overflow-x-auto border border-[var(--wt-border)] rounded-lg">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="wt-table-head">
                <th className="px-2.5 py-1.5 text-left">Emiten</th>
                <th className="px-2.5 py-1.5 text-right">Bobot</th>
                <th className="px-2.5 py-1.5 text-right">P/L</th>
                <th className="px-2.5 py-1.5 text-right">Skor Sinyal</th>
                <th className="px-2.5 py-1.5 text-left">Status</th>
                <th className="px-2.5 py-1.5 text-left">Tindak Lanjut Portofolio</th>
                <th className="px-2.5 py-1.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {alignment.rows.slice(0, 8).map((row) => (
                <tr key={row.symbol} className="wt-table-row">
                  <td className="px-2.5 py-1.5 font-mono font-semibold text-[var(--wt-text)]">
                    {row.symbol}
                    <span className="ml-1.5 font-sans font-normal text-[10px] text-[var(--wt-muted)]">
                      {row.lots} lot
                    </span>
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                    {row.weightPct.toFixed(1)}%
                  </td>
                  <td
                    className={`px-2.5 py-1.5 text-right font-mono tabular-nums ${
                      row.unrealizedPnlPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                    }`}
                  >
                    {formatPct(row.unrealizedPnlPct)}
                  </td>
                  <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold">
                    {row.signalScore}/100
                  </td>
                  <td className="px-2.5 py-1.5">
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${biasStyle(row.bias)}`}>
                      {biasLabel(row.bias)}
                    </span>
                  </td>
                  <td className="px-2.5 py-1.5 text-[var(--wt-muted)]">{row.actionHint}</td>
                  <td className="px-2.5 py-1.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setActiveSymbol(row.symbol)}
                      className="text-[10.5px] font-medium text-[var(--wt-blue-text)] hover:underline mr-2"
                    >
                      Fokus
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openQuickTrade({
                          symbol: row.symbol,
                          type: row.bias === 'DISTRIBUTION' ? 'SELL' : 'BUY',
                          notes: `Penyelarasan ${mode === 'SMART_MONEY' ? 'Smart Money' : 'Quant'} (${row.signalScore}/100)`,
                          sourceLabel: `Penyelarasan ${row.symbol}`,
                        })
                      }
                      className="text-[10.5px] font-medium text-[var(--wt-text)] hover:text-[var(--wt-blue-text)]"
                    >
                      Trade
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
