import type { EconomicCalendarEvent, SectorImpactDirection } from './economicCalendar.ts';
import type { PortfolioRecord } from '../context/TerminalContext.tsx';

export interface AffectedPortfolioHolding {
  symbol: string;
  sectorName: string;
  weightPct: number;
  direction: SectorImpactDirection;
}

export interface PortfolioMacroImpactSummary {
  eventId: string;
  affectedHoldings: AffectedPortfolioHolding[];
  totalAffectedWeightPct: number;
  dominantDirection: SectorImpactDirection;
}

function normalizeSector(s: string | null | undefined): string {
  return String(s ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/\s+/g, ' ');
}

function sectorsMatch(holdingSector: string, impactSector: string): boolean {
  const a = normalizeSector(holdingSector);
  const b = normalizeSector(impactSector);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  // Common IDX-IC bilingual keywords
  const keywords = [
    ['keuangan', 'bank', 'financial'],
    ['energi', 'tambang', 'batubara', 'migas', 'energy'],
    ['konsumen', 'konsumsi', 'consumer', 'primer', 'non-primer'],
    ['teknologi', 'tech'],
    ['properti', 'real estat', 'property'],
    ['infrastruktur', 'telekomunikasi', 'infrastructure'],
    ['baku', 'material', 'basic'],
    ['industri', 'industrial'],
  ];
  return keywords.some(
    (group) => group.some((kw) => a.includes(kw)) && group.some((kw) => b.includes(kw))
  );
}

export function evaluatePortfolioEconomicImpacts(
  events: EconomicCalendarEvent[],
  portfolio: Pick<PortfolioRecord, 'summary'> | null | undefined
): Record<string, PortfolioMacroImpactSummary> {
  const holdings = (portfolio?.summary.holdings ?? []).filter((h) => h.units > 0);
  const map: Record<string, PortfolioMacroImpactSummary> = {};

  for (const ev of events) {
    const matchedMap = new Map<string, AffectedPortfolioHolding>();
    for (const si of ev.sectorImpacts) {
      for (const h of holdings) {
        const directTicker = si.exampleSymbols.includes(h.symbol);
        const sectorHit = sectorsMatch(h.sectorName, si.sectorName);
        if (directTicker || sectorHit) {
          if (!matchedMap.has(h.symbol)) {
            matchedMap.set(h.symbol, {
              symbol: h.symbol,
              sectorName: h.sectorName,
              weightPct: Number((h.weightPct ?? 0).toFixed(2)),
              direction: si.direction,
            });
          }
        }
      }
    }

    const affectedHoldings = Array.from(matchedMap.values()).sort(
      (a, b) => b.weightPct - a.weightPct
    );
    const totalAffectedWeightPct = Number(
      affectedHoldings.reduce((acc, item) => acc + item.weightPct, 0).toFixed(2)
    );

    let posWeight = 0;
    let warnWeight = 0;
    for (const item of affectedHoldings) {
      if (item.direction === 'POSITIF') posWeight += item.weightPct;
      else if (item.direction === 'WASPADA') warnWeight += item.weightPct;
    }

    const dominantDirection: SectorImpactDirection =
      warnWeight > posWeight && warnWeight > 0
        ? 'WASPADA'
        : posWeight > warnWeight && posWeight > 0
          ? 'POSITIF'
          : 'NETRAL';

    map[ev.id] = {
      eventId: ev.id,
      affectedHoldings,
      totalAffectedWeightPct,
      dominantDirection,
    };
  }

  return map;
}

export interface DividendRowInput {
  id: string;
  symbol: string;
  companyName: string;
  fiscalYear: number;
  dividendType: string;
  dps: number;
  cumDate: string | null;
  exDate: string;
  recordingDate: string | null;
  paymentDate: string | null;
  currentPrice: number | null;
  yieldPct: number | null;
}

export type DividendAlertUrgency =
  | 'CUM_URGENT'
  | 'EX_SOON'
  | 'PAYMENT_SOON'
  | 'UPCOMING_LATER'
  | 'HISTORICAL';

export interface DividendAlertItem extends DividendRowInput {
  heldUnits: number;
  heldAvgCost: number;
  inPortfolio: boolean;
  grossAmountIdr: number;
  netAmountIdr: number;
  yocPct: number | null;
  daysToCum: number | null;
  daysToEx: number;
  daysToPayment: number | null;
  urgency: DividendAlertUrgency;
  urgencyLabel: string;
}

function diffCalendarDays(targetIso: string | null, refIso: string): number | null {
  if (!targetIso) return null;
  const t = new Date(`${targetIso.slice(0, 10)}T00:00:00Z`).getTime();
  const r = new Date(`${refIso.slice(0, 10)}T00:00:00Z`).getTime();
  if (!Number.isFinite(t) || !Number.isFinite(r)) return null;
  return Math.round((t - r) / 86_400_000);
}

export function evaluateUpcomingDividendAlerts(
  dividends: DividendRowInput[],
  portfolio: Pick<PortfolioRecord, 'summary'> | null | undefined,
  dividendTaxPct = 0.1,
  referenceDateIso?: string
): DividendAlertItem[] {
  const ref =
    referenceDateIso && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso.slice(0, 10))
      ? referenceDateIso.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

  const heldMap = new Map<string, { units: number; avgCost: number }>();
  for (const h of portfolio?.summary.holdings ?? []) {
    if (h.units > 0) heldMap.set(h.symbol, { units: h.units, avgCost: h.avgCost });
  }

  const taxFactor = Math.max(0, 1 - Math.min(0.5, Math.max(0, dividendTaxPct)));

  const items: DividendAlertItem[] = dividends.map((d) => {
    const held = heldMap.get(d.symbol);
    const heldUnits = held?.units ?? 0;
    const heldAvgCost = held?.avgCost ?? 0;
    const inPortfolio = heldUnits > 0;

    const grossAmountIdr = Math.round(heldUnits * d.dps);
    const netAmountIdr = Math.round(grossAmountIdr * taxFactor);
    const yocPct = heldAvgCost > 0 ? Number(((d.dps / heldAvgCost) * 100).toFixed(2)) : null;

    const daysToCum = diffCalendarDays(d.cumDate, ref);
    const daysToEx = diffCalendarDays(d.exDate, ref) ?? -999;
    const daysToPayment = diffCalendarDays(d.paymentDate, ref);

    let urgency: DividendAlertUrgency = 'HISTORICAL';
    let urgencyLabel = 'Sudah Lewat';

    if (daysToCum !== null && daysToCum >= 0 && daysToCum <= 7) {
      urgency = 'CUM_URGENT';
      urgencyLabel = daysToCum === 0 ? 'Cum-Date Hari Ini' : `Cum-Date ${daysToCum} hari lagi`;
    } else if (daysToEx >= 0 && daysToEx <= 7) {
      urgency = 'EX_SOON';
      urgencyLabel = daysToEx === 0 ? 'Ex-Date Hari Ini' : `Ex-Date ${daysToEx} hari lagi`;
    } else if (daysToPayment !== null && daysToPayment >= 0 && daysToPayment <= 14) {
      urgency = 'PAYMENT_SOON';
      urgencyLabel = daysToPayment === 0 ? 'Cair Hari Ini' : `Cair ${daysToPayment} hari lagi`;
    } else if (daysToEx > 7 || (daysToCum !== null && daysToCum > 7)) {
      urgency = 'UPCOMING_LATER';
      urgencyLabel = `Mendatang (${daysToCum ?? daysToEx} hari)`;
    }

    return {
      ...d,
      heldUnits,
      heldAvgCost,
      inPortfolio,
      grossAmountIdr,
      netAmountIdr,
      yocPct,
      daysToCum,
      daysToEx,
      daysToPayment,
      urgency,
      urgencyLabel,
    };
  });

  const urgencyRank: Record<DividendAlertUrgency, number> = {
    CUM_URGENT: 0,
    EX_SOON: 1,
    PAYMENT_SOON: 2,
    UPCOMING_LATER: 3,
    HISTORICAL: 4,
  };

  return items.sort((a, b) => {
    const aScore = urgencyRank[a.urgency] - (a.inPortfolio ? 0.5 : 0);
    const bScore = urgencyRank[b.urgency] - (b.inPortfolio ? 0.5 : 0);
    if (aScore !== bScore) return aScore - bScore;
    return b.exDate.localeCompare(a.exDate);
  });
}
