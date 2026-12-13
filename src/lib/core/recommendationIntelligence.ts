import type { StockSummary } from '../../context/TerminalContext.tsx';

export interface SuitabilitySettingsInput {
  riskMaxPositionPct?: number;
  riskMaxVolatilityPct?: number;
  riskMinCashPct?: number;
}

/**
 * Shared Core Service 04 & 08:
 * Recommendation Intelligence Service, Data Eligibility Gate & Portfolio Suitability Evaluator.
 */

export type OpportunityPerspective =
  | 'MARKET_OPPORTUNITY'
  | 'EQUITY_RESEARCH'
  | 'QUANT_STRATEGY'
  | 'SMART_MONEY'
  | 'PORTFOLIO_SUITABILITY'
  | 'DECISION_CONVICTION';

export type DataEligibilityStatus = 'VERIFIED_ELIGIBLE' | 'PARTIAL_CAUTION' | 'BLOCKED_BY_GOVERNANCE';

export type PortfolioSuitabilityVerdict =
  | 'FIT_OPTIMAL'
  | 'FIT_CONDITIONAL'
  | 'UNSUITABLE_CONCENTRATION'
  | 'UNSUITABLE_LIQUIDITY'
  | 'UNSUITABLE_MANDATE';

export interface OpportunityFactorBreakdown {
  momentumScore: number;
  liquidityScore: number;
  valuationScore: number;
  qualityScore: number;
  relativeStrengthScore: number;
  riskControlScore: number;
}

export interface PortfolioFitAssessment {
  suitabilityScore: number;
  verdict: PortfolioSuitabilityVerdict;
  existingWeightPct: number;
  proposedWeightPct: number;
  postTradeWeightPct: number;
  postTradeSectorWeightPct: number;
  estimatedDaysToExit: number | null;
  sectorCorrelationProxy: number;
  marginalVolImpactPct: number;
  drawdownRiskFlag: boolean;
  mandateCompliant: boolean;
  reasons: string[];
}

export interface StockOpportunityCandidate {
  symbol: string;
  name: string;
  sectorName: string;
  close: number;
  changePct: number;
  marketCap: number | null;
  tradingValue: number | null;
  isSyariah: boolean;
  perspective: OpportunityPerspective;
  compositeScore: number;
  standaloneRating: 'STRONG_CANDIDATE' | 'WATCHLIST_CANDIDATE' | 'NEUTRAL_MONITOR' | 'GOVERNANCE_HOLD';
  eligibilityStatus: DataEligibilityStatus;
  eligibilityReasons: string[];
  provenanceTag: 'VERIFIED DATA' | 'PROXY' | 'DATA NOT AVAILABLE';
  factors: OpportunityFactorBreakdown;
  keyMetrics: {
    per: number | null;
    pbv: number | null;
    roePct: number | null;
    der: number | null;
    dividendYieldPct: number | null;
    rsi14: number | null;
    momentum20dPct: number | null;
    beta1y: number | null;
  };
  rationaleSummary: string;
  portfolioFit?: PortfolioFitAssessment;
}

export interface PortfolioHoldingSlice {
  symbol: string;
  sectorName: string;
  weightPct: number;
  marketValue: number;
}

function clamp01to100(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function evaluateDataEligibilityGate(stock: StockSummary): {
  status: DataEligibilityStatus;
  reasons: string[];
  provenanceTag: 'VERIFIED DATA' | 'PROXY' | 'DATA NOT AVAILABLE';
} {
  const reasons: string[] = [];
  if (!Number.isFinite(stock.close) || stock.close <= 0) {
    reasons.push('Harga penutupan BEI tidak tersedia atau <= 0.');
  }
  const hasRatios = Boolean(stock.ratios);
  if (!hasRatios) {
    reasons.push('Rasio fundamental tahunan belum lengkap (perlu sinkronisasi data).');
  }
  const hasLiquidity = (stock.tradingValue ?? 0) > 0;
  if (!hasLiquidity) {
    reasons.push('Nilai transaksi harian (ADV) belum tersedia.');
  }
  if ((stock.tradingValue ?? 0) > 0 && (stock.tradingValue ?? 0) < 250_000_000) {
    reasons.push('Likuiditas harian sangat tipis (< Rp250 juta/hari).');
  }

  if (!Number.isFinite(stock.close) || stock.close <= 0) {
    return { status: 'BLOCKED_BY_GOVERNANCE', reasons, provenanceTag: 'DATA NOT AVAILABLE' };
  }
  if (!hasRatios || !hasLiquidity || reasons.length > 0) {
    return { status: 'PARTIAL_CAUTION', reasons, provenanceTag: 'PROXY' };
  }
  return { status: 'VERIFIED_ELIGIBLE', reasons: ['Data harga, rasio fundamental & likuiditas terverifikasi.'], provenanceTag: 'VERIFIED DATA' };
}

export function computeFactorBreakdown(stock: StockSummary): OpportunityFactorBreakdown {
  const mom20 = stock.technicals?.momentum20dPct ?? stock.changePct * 2;
  const rsi = stock.technicals?.rsi14 ?? 50;
  const adv = stock.tradingValue ?? 0;
  const per = stock.ratios?.per ?? null;
  const pbv = stock.ratios?.pbv ?? null;
  const roe = stock.ratios?.roePct ?? null;
  const der = stock.ratios?.der ?? null;
  const divYield = stock.ratios?.dividendYieldPct ?? null;
  const beta = stock.beta1y ?? 1.0;

  const rsiPenalty = rsi > 78 ? (rsi - 78) * 1.4 : rsi < 25 ? (25 - rsi) * 0.6 : 0;
  const momentumScore = clamp01to100(52 + mom20 * 1.9 - rsiPenalty);

  const relRaw = 50 + (stock.changePct ?? 0) * 5.5 + (mom20 ?? 0) * 1.2;
  const relativeStrengthScore = clamp01to100(relRaw);

  const liquidityScore =
    adv <= 0 ? 15 : clamp01to100(22 + Math.log10(Math.max(1e6, adv)) * 8.2 - 36);

  let valScore = 50;
  if (per !== null && per > 0) {
    valScore += per <= 10 ? 22 : per <= 16 ? 14 : per <= 24 ? 4 : -14;
  } else if (per !== null && per <= 0) {
    valScore -= 18;
  }
  if (pbv !== null && pbv > 0) {
    valScore += pbv <= 1.2 ? 14 : pbv <= 2.5 ? 7 : pbv > 5 ? -10 : 0;
  }
  if (divYield !== null && divYield > 0) {
    valScore += Math.min(14, divYield * 2.1);
  }
  const valuationScore = clamp01to100(valScore);

  let qualScore = 48;
  if (roe !== null) {
    qualScore += roe >= 20 ? 28 : roe >= 14 ? 18 : roe >= 8 ? 8 : roe < 0 ? -24 : -5;
  }
  const isBank = stock.sectorName.toLowerCase().includes('keuangan') || stock.sectorName.toLowerCase().includes('bank');
  if (der !== null && !isBank) {
    qualScore += der <= 0.6 ? 14 : der <= 1.2 ? 6 : der > 2.5 ? -16 : -4;
  } else if (isBank && roe !== null && roe >= 14) {
    qualScore += 8;
  }
  const qualityScore = clamp01to100(qualScore);

  const betaPenalty = Math.abs(beta - 0.95) * 18;
  const riskControlScore = clamp01to100(82 - betaPenalty - (adv > 0 && adv < 5e8 ? 22 : 0));

  return {
    momentumScore,
    liquidityScore,
    valuationScore,
    qualityScore,
    relativeStrengthScore,
    riskControlScore,
  };
}

export function evaluatePortfolioSuitability(input: {
  stock: StockSummary;
  portfolioTotalValue: number;
  holdings: PortfolioHoldingSlice[];
  proposedAllocationIdr?: number;
  settings?: SuitabilitySettingsInput;
}): PortfolioFitAssessment {
  const { stock, portfolioTotalValue, holdings, settings } = input;
  const maxPositionPct = settings?.riskMaxPositionPct ?? 25;
  const maxSectorPct = 40;
  const minCashPct = settings?.riskMinCashPct ?? 5;
  const totalVal = Math.max(portfolioTotalValue, 1);
  const proposedIdr = input.proposedAllocationIdr ?? Math.min(totalVal * 0.08, 25_000_000);
  const proposedWeightPct = Math.min(100, (proposedIdr / totalVal) * 100);

  const existing = holdings.find((h) => h.symbol === stock.symbol);
  const existingWeightPct = existing?.weightPct ?? 0;
  const postTradeWeightPct = existingWeightPct + proposedWeightPct;

  const currentSectorWeightPct = holdings
    .filter((h) => h.sectorName === stock.sectorName)
    .reduce((acc, h) => acc + h.weightPct, 0);
  const postTradeSectorWeightPct = currentSectorWeightPct + proposedWeightPct;

  const adv = stock.tradingValue ?? 0;
  const estDaysToExit =
    adv > 0 ? Number(((proposedIdr + (existing?.marketValue ?? 0)) / (0.1 * adv)).toFixed(3)) : null;

  const sameSectorCount = holdings.filter((h) => h.sectorName === stock.sectorName && h.symbol !== stock.symbol).length;
  const sectorCorrelationProxy = Number(Math.min(0.92, 0.35 + sameSectorCount * 0.16).toFixed(2));
  const beta = stock.beta1y ?? 1.0;
  const marginalVolImpactPct = Number(((proposedWeightPct / 100) * beta * 18).toFixed(2));
  const drawdownRiskFlag = beta > 1.35 || (stock.ratios?.der ?? 0) > 2.5;

  const reasons: string[] = [];
  let score = 88;
  let verdict: PortfolioSuitabilityVerdict = 'FIT_OPTIMAL';

  if (postTradeWeightPct > maxPositionPct) {
    score -= 38;
    verdict = 'UNSUITABLE_CONCENTRATION';
    reasons.push(
      `Bobot pasca-beli ${postTradeWeightPct.toFixed(1)}% melampaui batas IPS single-stock ${maxPositionPct}%.`
    );
  }
  if (postTradeSectorWeightPct > maxSectorPct) {
    score -= 26;
    if (verdict === 'FIT_OPTIMAL') verdict = 'UNSUITABLE_MANDATE';
    reasons.push(
      `Eksposur sektor ${stock.sectorName} naik ke ${postTradeSectorWeightPct.toFixed(1)}% (> plafon ${maxSectorPct}%).`
    );
  }
  if (estDaysToExit === null || estDaysToExit > 3.0) {
    score -= 28;
    if (verdict === 'FIT_OPTIMAL') verdict = 'UNSUITABLE_LIQUIDITY';
    reasons.push(
      estDaysToExit === null
        ? 'Likuiditas ADV harian tidak tersedia untuk menguji kapasitas eksekusi.'
        : `Estimasi waktu likuidasi ${estDaysToExit.toFixed(2)} hari bursa (> 3 hari pada 10% ADV).`
    );
  }
  if (sameSectorCount >= 2) {
    score -= 10;
    reasons.push(`Sudah ada ${sameSectorCount} emiten lain pada sektor ${stock.sectorName} (korelasi proksi ${sectorCorrelationProxy}).`);
  }
  if (drawdownRiskFlag) {
    score -= 10;
    reasons.push(`Beta ${beta.toFixed(2)} atau leverage berpotensi memperlebar drawdown portofolio.`);
  }
  if (100 - (holdings.reduce((s, h) => s + h.weightPct, 0) + proposedWeightPct) < minCashPct) {
    score -= 8;
    reasons.push(`Alokasi ini dapat menekan penyangga kas RDN di bawah target minimum ${minCashPct}%.`);
  }

  if (reasons.length === 0) {
    reasons.push(
      `Bobot pasca-beli ${postTradeWeightPct.toFixed(1)}% dan sektor ${postTradeSectorWeightPct.toFixed(1)}% patuh IPS dengan diversifikasi sehat.`
    );
  }
  const finalScore = clamp01to100(score);
  if (verdict === 'FIT_OPTIMAL' && finalScore < 72) {
    verdict = 'FIT_CONDITIONAL';
  }

  return {
    suitabilityScore: finalScore,
    verdict,
    existingWeightPct: Number(existingWeightPct.toFixed(2)),
    proposedWeightPct: Number(proposedWeightPct.toFixed(2)),
    postTradeWeightPct: Number(postTradeWeightPct.toFixed(2)),
    postTradeSectorWeightPct: Number(postTradeSectorWeightPct.toFixed(2)),
    estimatedDaysToExit: estDaysToExit,
    sectorCorrelationProxy,
    marginalVolImpactPct,
    drawdownRiskFlag,
    mandateCompliant: postTradeWeightPct <= maxPositionPct && postTradeSectorWeightPct <= maxSectorPct,
    reasons,
  };
}

function perspectiveWeighting(
  perspective: OpportunityPerspective,
  f: OpportunityFactorBreakdown,
  fitScore?: number
): number {
  switch (perspective) {
    case 'MARKET_OPPORTUNITY':
      return (
        f.momentumScore * 0.24 +
        f.liquidityScore * 0.20 +
        f.relativeStrengthScore * 0.20 +
        f.valuationScore * 0.18 +
        f.qualityScore * 0.10 +
        f.riskControlScore * 0.08
      );
    case 'EQUITY_RESEARCH':
      return (
        f.qualityScore * 0.34 +
        f.valuationScore * 0.34 +
        f.riskControlScore * 0.16 +
        f.liquidityScore * 0.10 +
        f.momentumScore * 0.06
      );
    case 'QUANT_STRATEGY':
      return (
        f.momentumScore * 0.28 +
        f.relativeStrengthScore * 0.24 +
        f.qualityScore * 0.18 +
        f.valuationScore * 0.15 +
        f.riskControlScore * 0.15
      );
    case 'SMART_MONEY':
      return (
        f.liquidityScore * 0.34 +
        f.relativeStrengthScore * 0.28 +
        f.momentumScore * 0.24 +
        f.riskControlScore * 0.14
      );
    case 'PORTFOLIO_SUITABILITY': {
      const standalone = f.qualityScore * 0.30 + f.valuationScore * 0.28 + f.riskControlScore * 0.24 + f.liquidityScore * 0.18;
      return fitScore !== undefined ? standalone * 0.45 + fitScore * 0.55 : standalone;
    }
    case 'DECISION_CONVICTION': {
      const base = f.qualityScore * 0.30 + f.valuationScore * 0.26 + f.riskControlScore * 0.24 + f.liquidityScore * 0.20;
      return fitScore !== undefined ? base * 0.65 + fitScore * 0.35 : base;
    }
  }
}

export function buildStockOpportunityCandidates(input: {
  stocks: StockSummary[];
  perspective: OpportunityPerspective;
  portfolioContext?: {
    totalValue: number;
    holdings: PortfolioHoldingSlice[];
    settings?: SuitabilitySettingsInput;
  };
  sectorFilter?: string;
  limit?: number;
}): StockOpportunityCandidate[] {
  const { stocks, perspective, portfolioContext, sectorFilter, limit = 15 } = input;

  const list = stocks
    .filter((s) => !sectorFilter || sectorFilter === 'ALL' || s.sectorName === sectorFilter)
    .map((stock): StockOpportunityCandidate => {
      const gate = evaluateDataEligibilityGate(stock);
      const factors = computeFactorBreakdown(stock);
      const portfolioFit = portfolioContext
        ? evaluatePortfolioSuitability({
            stock,
            portfolioTotalValue: portfolioContext.totalValue,
            holdings: portfolioContext.holdings,
            settings: portfolioContext.settings,
          })
        : undefined;

      let composite = Math.round(perspectiveWeighting(perspective, factors, portfolioFit?.suitabilityScore));
      if (gate.status === 'BLOCKED_BY_GOVERNANCE') {
        composite = Math.min(composite, 20);
      } else if (gate.status === 'PARTIAL_CAUTION') {
        composite = Math.min(composite, 72);
      }

      const standaloneRating: StockOpportunityCandidate['standaloneRating'] =
        gate.status === 'BLOCKED_BY_GOVERNANCE'
          ? 'GOVERNANCE_HOLD'
          : composite >= 74
            ? 'STRONG_CANDIDATE'
            : composite >= 58
              ? 'WATCHLIST_CANDIDATE'
              : 'NEUTRAL_MONITOR';

      const parts: string[] = [];
      if (factors.valuationScore >= 68) parts.push('valuasi atraktif');
      if (factors.qualityScore >= 70) parts.push('ROE solid');
      if (factors.momentumScore >= 68) parts.push('momentum positif');
      if (factors.liquidityScore >= 75) parts.push('likuiditas tinggi');
      if (gate.status !== 'VERIFIED_ELIGIBLE') parts.push('perlu verifikasi data');

      return {
        symbol: stock.symbol,
        name: stock.name,
        sectorName: stock.sectorName,
        close: stock.close,
        changePct: stock.changePct,
        marketCap: stock.marketCap,
        tradingValue: stock.tradingValue,
        isSyariah: stock.isSyariah,
        perspective,
        compositeScore: composite,
        standaloneRating,
        eligibilityStatus: gate.status,
        eligibilityReasons: gate.reasons,
        provenanceTag: gate.provenanceTag,
        factors,
        keyMetrics: {
          per: stock.ratios?.per ?? null,
          pbv: stock.ratios?.pbv ?? null,
          roePct: stock.ratios?.roePct ?? null,
          der: stock.ratios?.der ?? null,
          dividendYieldPct: stock.ratios?.dividendYieldPct ?? null,
          rsi14: stock.technicals?.rsi14 ?? null,
          momentum20dPct: stock.technicals?.momentum20dPct ?? null,
          beta1y: stock.beta1y ?? null,
        },
        rationaleSummary:
          parts.length > 0
            ? `${stock.symbol} menonjol pada ${parts.join(', ')} (${stock.sectorName}).`
            : `${stock.symbol} dipantau netral pada sektor ${stock.sectorName}.`,
        ...(portfolioFit ? { portfolioFit } : {}),
      };
    });

  return list
    .sort((a, b) => {
      if (a.eligibilityStatus === 'BLOCKED_BY_GOVERNANCE' && b.eligibilityStatus !== 'BLOCKED_BY_GOVERNANCE') return 1;
      if (b.eligibilityStatus === 'BLOCKED_BY_GOVERNANCE' && a.eligibilityStatus !== 'BLOCKED_BY_GOVERNANCE') return -1;
      return b.compositeScore - a.compositeScore;
    })
    .slice(0, Math.max(1, limit));
}
