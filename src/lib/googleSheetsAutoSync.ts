export type GoogleSheetsAutoSyncDirection = 'PUSH_ALL' | 'TWO_WAY';
export type GoogleSheetsAutoSyncInterval = 5 | 15 | 30 | 60;

export interface GoogleSheetsAutoSyncConfig {
  enabled: boolean;
  intervalMinutes: GoogleSheetsAutoSyncInterval;
  direction: GoogleSheetsAutoSyncDirection;
  spreadsheetId: string;
  spreadsheetTitle: string;
  pullTabTitle: string;
  lastSyncedAt: string | null;
  lastPullImportedCount: number;
  lastUpdatedCells: number;
  lastError: string | null;
}

export const SHEETS_AUTOSYNC_STORAGE_KEY = 'wt_google_sheets_autosync_v1';
export const SHEETS_AUTOSYNC_UPDATED_EVENT = 'wealthrio:sheets-autosync-updated';

export const DEFAULT_SHEETS_AUTOSYNC_CONFIG: GoogleSheetsAutoSyncConfig = {
  enabled: false,
  intervalMinutes: 15,
  direction: 'TWO_WAY',
  spreadsheetId: '',
  spreadsheetTitle: '',
  pullTabTitle: 'Transaksi',
  lastSyncedAt: null,
  lastPullImportedCount: 0,
  lastUpdatedCells: 0,
  lastError: null,
};

export function readGoogleSheetsAutoSyncConfig(): GoogleSheetsAutoSyncConfig {
  if (typeof window === 'undefined') return DEFAULT_SHEETS_AUTOSYNC_CONFIG;
  try {
    const raw = window.localStorage.getItem(SHEETS_AUTOSYNC_STORAGE_KEY);
    if (!raw) return DEFAULT_SHEETS_AUTOSYNC_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GoogleSheetsAutoSyncConfig>;
    const interval = parsed.intervalMinutes;
    return {
      ...DEFAULT_SHEETS_AUTOSYNC_CONFIG,
      ...parsed,
      enabled: Boolean(parsed.enabled),
      intervalMinutes:
        interval === 5 || interval === 15 || interval === 30 || interval === 60 ? interval : 15,
      direction: parsed.direction === 'PUSH_ALL' ? 'PUSH_ALL' : 'TWO_WAY',
      spreadsheetId: String(parsed.spreadsheetId ?? ''),
      spreadsheetTitle: String(parsed.spreadsheetTitle ?? ''),
      pullTabTitle: String(parsed.pullTabTitle || 'Transaksi'),
      lastSyncedAt: parsed.lastSyncedAt ?? null,
      lastPullImportedCount: Number(parsed.lastPullImportedCount ?? 0),
      lastUpdatedCells: Number(parsed.lastUpdatedCells ?? 0),
      lastError: parsed.lastError ?? null,
    };
  } catch {
    return DEFAULT_SHEETS_AUTOSYNC_CONFIG;
  }
}

export function writeGoogleSheetsAutoSyncConfig(
  patch: Partial<GoogleSheetsAutoSyncConfig>
): GoogleSheetsAutoSyncConfig {
  const next: GoogleSheetsAutoSyncConfig = {
    ...readGoogleSheetsAutoSyncConfig(),
    ...patch,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SHEETS_AUTOSYNC_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(SHEETS_AUTOSYNC_UPDATED_EVENT, { detail: next }));
  }
  return next;
}
