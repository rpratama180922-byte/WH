import { DOMAINS_PART_1 } from './investmentTheoriesPart1.ts';
import { DOMAINS_PART_2 } from './investmentTheoriesPart2.ts';
import { DOMAINS_PART_3 } from './investmentTheoriesPart3.ts';
import { DOMAINS_PART_4 } from './investmentTheoriesPart4.ts';
import { DOMAINS_PART_5 } from './investmentTheoriesPart5.ts';
import { DOMAINS_PART_6 } from './investmentTheoriesPart6.ts';
import { DOMAINS_PART_7 } from './investmentTheoriesPart7.ts';
import { DOMAINS_PART_8 } from './investmentTheoriesPart8.ts';
import { buildTheoryCatalogForDomains } from './investmentTheoriesCore.ts';
import type { CompactDomain } from './investmentTheoriesPresets.ts';
import type { InvestmentTheory, TheoryDomainMeta } from './investmentTheoriesTypes.ts';

export {
  DEFAULT_THEORY_PROGRESS,
  filterTheories,
  loadTheoryProgress,
  markTheoryViewed,
  recordTheoryQuizResult,
  saveTheoryProgress,
  toggleTheoryBookmark,
  toggleTheoryMastered,
  type TheoryFilterOptions,
} from './investmentTheoriesCore.ts';

const RAW_DOMAINS: CompactDomain[] = [
  ...DOMAINS_PART_1,
  ...DOMAINS_PART_2,
  ...DOMAINS_PART_3,
  ...DOMAINS_PART_4,
  ...DOMAINS_PART_5,
  ...DOMAINS_PART_6,
  ...DOMAINS_PART_7,
  ...DOMAINS_PART_8,
];

const CATALOG = buildTheoryCatalogForDomains(RAW_DOMAINS, 1);

export const THEORY_DOMAINS: TheoryDomainMeta[] = CATALOG.domains;
export const ALL_INVESTMENT_THEORIES: InvestmentTheory[] = CATALOG.theories;

const THEORY_BY_ID = new Map<string, InvestmentTheory>(
  ALL_INVESTMENT_THEORIES.map((t) => [t.id, t])
);

export function getTheoryById(id: string | null | undefined): InvestmentTheory | undefined {
  if (!id) return undefined;
  return THEORY_BY_ID.get(id);
}
