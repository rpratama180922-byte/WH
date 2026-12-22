import type { PortfolioRecord, StockSummary } from '../context/TerminalContext.tsx';
import {
  evaluatePortfolioSuitability,
  type PortfolioFitAssessment,
  type PortfolioHoldingSlice,
} from './core/recommendationIntelligence.ts';

export type SignalBias = 'ACCUMULATION' | 'NEUTRAL' | 'DISTRIBUTION';

export interface HoldingSignalAlignment {
  symbol: string;
  assetName: string;
  sectorName: string;
  weightPct: number;
  lots: number;
  marketValue: number;
  unrealizedPnlPct: number;
  signalScore: number;
  bias: SignalBias;
  rsi14: number | null;
  momentum20dPct: number | null;
  goldenCross: boolean;
  volumeBreakout: boolean;
  actionHint: string;
}

export interface ActiveSymbolPortfolioContext {
  symbol: string;
  isHeld: boolean;
  heldWeightPct: number;
  heldLots: number;
  heldUnrealizedPnlPct: number | null;
  signalScore: number;
  bias: SignalBias;
  suitability: PortfolioFitAssessment | null;
}

export interface PortfolioSignalAlignmentSummary {
  portfolioId: string;
  portfolioName: string;
  weightedSignalScore: number;
  bullishWeightPct: number;
  cautionWeightPct: number;
  holdingsCount: number;
  rows: HoldingSignalAlignment[];
  activeSymbolContext: ActiveSymbolPortfolioContext | null;
}

export function scoreStockSignal(stock: StockSummary): {
  score: number;
  bias: SignalBias;
  reasons: string[];
} {
  let score = 50;
  const reasons: string[] = [];
  const tech = stock.technicals;

  if (tech.goldenCross) {
    score += 14;
    reasons.push('Golden Cross');
  }
  if (tech.deathCross) {
    score -= 14;
    reasons.push('Death Cross');
  }
  if (tech.volumeBreakout) {
    score += 12;
    reasons.push('Lonjakan Volume');
  }
  if (typeof tech.sma20 === 'number' && stock.close > tech.sma20) {
    score += 6;
  } else if (typeof tech.sma20 === 'number' && stock.close < tech.sma20) {
    score -= 5;
  }
  if (typeof tech.sma50 === 'number' && stock.close > tech.sma50) {
    score += 6;
  }
  if (typeof tech.rsi14 === 'number') {
    if (tech.rsi14 >= 50 && tech.rsi14 <= 68) {
      score += 8;
      reasons.push(`RSI sehat (${tech.rsi14.toFixed(0)})`);
    } else if (tech.rsi14 > 75) {
      score -= 8;
      reasons.push(`Overbought (${tech.rsi14.toFixed(0)})`);
    } else if (tech.rsi14 < 32) {
      score -= 6;
      reasons.push(`Oversold (${tech.rsi14.toFixed(0)})`);
    }
  }
  if (typeof tech.momentum20dPct === 'number') {
    if (tech.momentum20dPct > 4) score += 8;
    else if (tech.momentum20dPct < -5) score -= 8;
  }

  const bounded = Math.max(5, Math.min(98, Math.round(score)));
  const bias: SignalBias =
    bounded >= 62 ? 'ACCUMULATION' : bounded <= 42 ? 'DISTRIBUTION' : 'NEUTRAL';

  return { score: bounded, bias, reasons };
}

export function evaluatePortfolioSignalAlignment(input: {
  portfolio: PortfolioRecord | null;
  stocks: StockSummary[];
  activeSymbol?: string;
  proposedAllocationIdr?: number;
  riskMaxSingleStockPct?: number;
  riskMaxVolatilityPct?: number;
}): PortfolioSignalAlignmentSummary | null {
  const { portfolio, stocks, activeSymbol } = input;
  if (!portfolio) return null;

  const stockMap = new Map(stocks.map((s) => [s.symbol.toUpperCase(), s]));
  const holdings = portfolio.summary.holdings ?? [];

  const rows: HoldingSignalAlignment[] = holdings
    .filter((h) => h.units > 0)
    .map((h) => {
      const sym = h.symbol.toUpperCase();
      const stock = stockMap.get(sym);
      const { score, bias } = stock
        ? scoreStockSignal(stock)
        : { score: 50, bias: 'NEUTRAL' as SignalBias };

      let actionHint = 'Tahan posisi sesuai bobot target';
      if (bias === 'ACCUMULATION') {
        actionHint = (h.weightPct ?? 0) < 15 ? 'Selaras · Ruang tambah bertahap' : 'Selaras · Pertahankan bobot inti';
      } else if (bias === 'DISTRIBUTION') {
        actionHint =
          (h.unrealizedPnlPct ?? 0) > 8
            ? 'Sinyal melemah · Pertimbangkan trailing profit'
            : 'Tekanan distribusi · Ketatkan batas risiko';
      }

      return {
        symbol: sym,
        assetName: h.assetName || stock?.name || sym,
        sectorName: h.sectorName || stock?.sectorName || 'Lainnya',
        weightPct: Number(h.weightPct ?? 0),
        lots: Math.round((h.units ?? 0) / 100),
        marketValue: Number(h.marketValue ?? 0),
        unrealizedPnlPct: Number(h.unrealizedPnlPct ?? 0),
        signalScore: score,
        bias,
        rsi14: stock?.technicals.rsi14 ?? null,
        momentum20dPct: stock?.technicals.momentum20dPct ?? null,
        goldenCross: Boolean(stock?.technicals.goldenCross),
        volumeBreakout: Boolean(stock?.technicals.volumeBreakout),
        actionHint,
      };
    })
    .sort((a, b) => b.weightPct - a.weightPct);

  const totalWeight = rows.reduce((s, r) => s + r.weightPct, 0);
  const weightedSignalScore =
    totalWeight > 0
      ? Math.round(rows.reduce((s, r) => s + r.signalScore * r.weightPct, 0) / totalWeight)
      : 50;
  const bullishWeightPct = Number(
    rows
      .filter((r) => r.bias === 'ACCUMULATION')
      .reduce((s, r) => s + r.weightPct, 0)
      .toFixed(1)
  );
  const cautionWeightPct = Number(
    rows
      .filter((r) => r.bias === 'DISTRIBUTION')
      .reduce((s, r) => s + r.weightPct, 0)
      .toFixed(1)
  );

  let activeSymbolContext: ActiveSymbolPortfolioContext | null = null;
  if (activeSymbol) {
    const cleanSym = activeSymbol.toUpperCase().replace(/\.JK$/i, '');
    const heldRow = rows.find((r) => r.symbol === cleanSym);
    const activeStock = stockMap.get(cleanSym);
    const sig = activeStock
      ? scoreStockSignal(activeStock)
      : { score: 50, bias: 'NEUTRAL' as SignalBias };

    const sliceHoldings: PortfolioHoldingSlice[] = holdings.map((h) => ({
      symbol: h.symbol,
      sectorName: h.sectorName || 'Lainnya',
      weightPct: h.weightPct ?? 0,
      marketValue: h.marketValue ?? 0,
    }));

    const suitability = activeStock
      ? evaluatePortfolioSuitability({
          stock: activeStock,
          portfolioTotalValue: portfolio.summary.totalValue || 100_000_000,
          holdings: sliceHoldings,
          proposedAllocationIdr: input.proposedAllocationIdr ?? 10_000_000,
          settings: {
            riskMaxPositionPct: input.riskMaxSingleStockPct ?? 25,
            riskMaxVolatilityPct: input.riskMaxVolatilityPct ?? 35,
            riskMinCashPct: 5,
          },
        })
      : null;

    activeSymbolContext = {
      symbol: cleanSym,
      isHeld: Boolean(heldRow),
      heldWeightPct: heldRow?.weightPct ?? 0,
      heldLots: heldRow?.lots ?? 0,
      heldUnrealizedPnlPct: heldRow ? heldRow.unrealizedPnlPct : null,
      signalScore: sig.score,
      bias: sig.bias,
      suitability,
    };
  }

  return {
    portfolioId: portfolio.id,
    portfolioName: portfolio.name,
    weightedSignalScore,
    bullishWeightPct,
    cautionWeightPct,
    holdingsCount: rows.length,
    rows,
    activeSymbolContext,
  };
}
