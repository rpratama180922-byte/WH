import { buildTheoriesForDomain } from './investmentTheoriesCore.ts';
import {
  THEORY_DOMAIN_SUMMARIES,
  TOTAL_THEORY_COUNT,
  TOTAL_THEORY_PARTS,
  getDomainSummaryById,
} from './investmentTheoriesMeta.ts';
import type { CompactDomain } from './investmentTheoriesPresets.ts';
import type { InvestmentTheory, TheoryDomainId } from './investmentTheoriesTypes.ts';

export {
  THEORY_DOMAIN_SUMMARIES,
  TOTAL_THEORY_COUNT,
  TOTAL_THEORY_PARTS,
  getDomainSummaryById,
};

type PartImporter = () => Promise<CompactDomain[]>;

const PART_IMPORTERS: Record<number, PartImporter> = {
  1: () => import('./investmentTheoriesPart1.ts').then((m) => m.DOMAINS_PART_1),
  2: () => import('./investmentTheoriesPart2.ts').then((m) => m.DOMAINS_PART_2),
  3: () => import('./investmentTheoriesPart3.ts').then((m) => m.DOMAINS_PART_3),
  4: () => import('./investmentTheoriesPart4.ts').then((m) => m.DOMAINS_PART_4),
  5: () => import('./investmentTheoriesPart5.ts').then((m) => m.DOMAINS_PART_5),
  6: () => import('./investmentTheoriesPart6.ts').then((m) => m.DOMAINS_PART_6),
  7: () => import('./investmentTheoriesPart7.ts').then((m) => m.DOMAINS_PART_7),
  8: () => import('./investmentTheoriesPart8.ts').then((m) => m.DOMAINS_PART_8),
};

const partCache = new Map<number, InvestmentTheory[]>();
const partInFlight = new Map<number, Promise<InvestmentTheory[]>>();
const theoryByIdCache = new Map<string, InvestmentTheory>();

let cachedAllSorted: InvestmentTheory[] | null = null;
let cachedVersion = 0;
let allLoadingPromise: Promise<InvestmentTheory[]> | null = null;

function rebuildSnapshot(): InvestmentTheory[] {
  const list = Array.from(theoryByIdCache.values()).sort((a, b) => a.index - b.index);
  cachedAllSorted = list;
  return list;
}

export function getTheoryCacheVersion(): number {
  return cachedVersion;
}

export function getLoadedTheoriesCount(): number {
  return theoryByIdCache.size;
}

export function getLoadedPartsCount(): number {
  return partCache.size;
}

export function getLoadedTheoriesSnapshot(): InvestmentTheory[] {
  if (!cachedAllSorted) {
    return rebuildSnapshot();
  }
  return cachedAllSorted;
}

export function getLoadedTheoryById(id: string | null | undefined): InvestmentTheory | undefined {
  if (!id) return undefined;
  return theoryByIdCache.get(id);
}

export function isValidTheoryIdFormat(id: string | null | undefined): boolean {
  if (!id) return false;
  const match = /^theory-(\d{4,})$/.exec(id);
  if (!match) return false;
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1 && num <= TOTAL_THEORY_COUNT;
}

export function getPartNumberForTheoryId(id: string | null | undefined): number {
  if (!id) return 1;
  const match = /^theory-(\d{4,})$/.exec(id);
  if (!match) return 1;
  const num = Number(match[1]);
  if (!Number.isInteger(num) || num < 1) return 1;

  for (const meta of THEORY_DOMAIN_SUMMARIES) {
    if (num >= meta.startIndex && num < meta.startIndex + meta.theoryCount) {
      return meta.partNumber;
    }
  }
  return 1;
}

export async function loadTheoryPart(partNum: number): Promise<InvestmentTheory[]> {
  const safePart = Math.max(1, Math.min(TOTAL_THEORY_PARTS, Math.floor(partNum)));
  const existing = partCache.get(safePart);
  if (existing) return existing;

  const inflight = partInFlight.get(safePart);
  if (inflight) return inflight;

  const importer = PART_IMPORTERS[safePart];
  if (!importer) return [];

  const promise = importer()
    .then((rawDomains) => {
      const partDomainsMeta = THEORY_DOMAIN_SUMMARIES.filter((d) => d.partNumber === safePart);
      const startCursor = partDomainsMeta[0]?.startIndex ?? 1;
      let cursor = startCursor;
      const expanded: InvestmentTheory[] = [];

      for (const domain of rawDomains) {
        const metaMatch = partDomainsMeta.find((m) => m.id === domain.id);
        const startIdx = metaMatch ? metaMatch.startIndex : cursor;
        const built = buildTheoriesForDomain(domain, startIdx);
        for (const item of built.theories) {
          theoryByIdCache.set(item.id, item);
          expanded.push(item);
        }
        cursor = startIdx + built.theories.length;
      }

      partCache.set(safePart, expanded);
      cachedVersion += 1;
      rebuildSnapshot();
      partInFlight.delete(safePart);
      return expanded;
    })
    .catch((err) => {
      partInFlight.delete(safePart);
      throw err;
    });

  partInFlight.set(safePart, promise);
  return promise;
}

export async function ensureTheoryLoaded(id: string | null | undefined): Promise<InvestmentTheory | undefined> {
  if (!id) return undefined;
  const cached = theoryByIdCache.get(id);
  if (cached) return cached;
  await loadTheoryPart(getPartNumberForTheoryId(id));
  return theoryByIdCache.get(id);
}

export async function ensureDomainLoaded(domainId: TheoryDomainId): Promise<InvestmentTheory[]> {
  const meta = getDomainSummaryById(domainId);
  if (!meta) return [];
  const partTheories = await loadTheoryPart(meta.partNumber);
  return partTheories.filter((t) => t.domainId === domainId);
}

export async function loadPartsForIds(ids: string[]): Promise<InvestmentTheory[]> {
  const partNums = new Set<number>();
  for (const id of ids) {
    if (isValidTheoryIdFormat(id) && !theoryByIdCache.has(id)) {
      partNums.add(getPartNumberForTheoryId(id));
    }
  }
  if (partNums.size > 0) {
    await Promise.all(Array.from(partNums).map((p) => loadTheoryPart(p)));
  }
  return ids
    .map((id) => theoryByIdCache.get(id))
    .filter((t): t is InvestmentTheory => Boolean(t));
}

function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(resolve, 16);
    } else {
      resolve();
    }
  });
}

export async function loadAllTheoryParts(
  onProgress?: (loadedParts: number, totalParts: number, theories: InvestmentTheory[]) => void
): Promise<InvestmentTheory[]> {
  if (partCache.size >= TOTAL_THEORY_PARTS) {
    const snap = getLoadedTheoriesSnapshot();
    onProgress?.(TOTAL_THEORY_PARTS, TOTAL_THEORY_PARTS, snap);
    return snap;
  }

  if (allLoadingPromise && !onProgress) {
    return allLoadingPromise;
  }

  const run = async (): Promise<InvestmentTheory[]> => {
    const remaining: number[] = [];
    for (let p = 1; p <= TOTAL_THEORY_PARTS; p += 1) {
      if (!partCache.has(p)) remaining.push(p);
    }

    // Load in batches of 2 so the main thread stays responsive and UI updates progressively
    for (let i = 0; i < remaining.length; i += 2) {
      const batch = remaining.slice(i, i + 2);
      await Promise.all(batch.map((p) => loadTheoryPart(p)));
      onProgress?.(partCache.size, TOTAL_THEORY_PARTS, getLoadedTheoriesSnapshot());
      if (i + 2 < remaining.length) {
        await yieldToBrowser();
      }
    }
    return getLoadedTheoriesSnapshot();
  };

  const p = run().finally(() => {
    if (allLoadingPromise === p) {
      allLoadingPromise = null;
    }
  });
  allLoadingPromise = p;
  return p;
}
