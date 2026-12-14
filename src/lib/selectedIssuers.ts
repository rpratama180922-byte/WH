export const MAX_SELECTED_ISSUERS = 50;
export const SELECTED_ISSUERS_STORAGE_KEY = 'wt_selected_issuers_v1';

export function normalizeSelectedIssuerSymbols(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const symbols: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const symbol = item.trim().toUpperCase().replace(/\.JK$/i, '');
    if (!/^[A-Z0-9]+$/.test(symbol) || seen.has(symbol)) continue;
    seen.add(symbol);
    symbols.push(symbol);
    if (symbols.length === MAX_SELECTED_ISSUERS) break;
  }
  return symbols;
}

export function readSelectedIssuerSymbols(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return normalizeSelectedIssuerSymbols(
      JSON.parse(window.localStorage.getItem(SELECTED_ISSUERS_STORAGE_KEY) ?? '[]')
    );
  } catch {
    return [];
  }
}

export function saveSelectedIssuerSymbols(value: unknown): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    SELECTED_ISSUERS_STORAGE_KEY,
    JSON.stringify(normalizeSelectedIssuerSymbols(value))
  );
}
