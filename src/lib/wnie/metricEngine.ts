/**
 * WNIE Financial Metric Engine — deterministic calculations only.
 *
 * Critical financial math lives here (never in AI generation): every helper
 * returns null when an input is missing or a denominator is zero, so callers
 * render an honest empty/unavailable state instead of a fabricated number.
 */

export function pctChange(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  return ((current / previous) - 1) * 100;
}

export function marginPct(part: number | null | undefined, total: number | null | undefined): number | null {
  if (part === null || part === undefined || total === null || total === undefined) return null;
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) return null;
  return (part / total) * 100;
}

export function ratio(part: number | null | undefined, total: number | null | undefined): number | null {
  if (part === null || part === undefined || total === null || total === undefined) return null;
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) return null;
  return part / total;
}

/** Format a percent with Indonesian decimal comma and explicit sign. */
export function fmtSignedPct(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '-' : '';
  return `${sign}${Math.abs(value).toFixed(decimals).replace('.', ',')}%`;
}

export function fmtPct(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(decimals).replace('.', ',')}%`;
}

export function fmtNum(value: number | null | undefined, decimals = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return value.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Compact display for large currency amounts (e.g. Rp25,4 T).
 * Input is assumed to already be in the display currency unit (IDR billions
 * from IDX statements are scaled by callers via `scale` when needed).
 */
export function fmtCompactIDR(valueInBillions: number | null | undefined): string {
  if (valueInBillions === null || valueInBillions === undefined || !Number.isFinite(valueInBillions)) return '—';
  const abs = Math.abs(valueInBillions);
  if (abs >= 1000) return `Rp${fmtNum(valueInBillions / 1000, 1)} T`;
  return `Rp${fmtNum(valueInBillions, 0)} M`;
}
