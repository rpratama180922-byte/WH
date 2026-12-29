import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { User } from 'firebase/auth';
import { fetchJson, isTransientProxyError, resolveWsUrl, type FetchJsonOptions } from '../lib/apiClient.ts';
import { readSelectedIssuerSymbols } from '../lib/selectedIssuers.ts';
import { useSecurity } from './SecurityContext.tsx';
import {
  reconcilePortfolioLedger,
  type CostBasisMethod,
  type LedgerTransaction,
  type LedgerReconciliationResult,
} from '../lib/finance.ts';
import {
  googleCloudSignIn,
  googleIdentitySignOut,
  subscribeToGoogleIdentity,
} from '../lib/firebase.ts';
import type {
  CloudScreener,
  CloudScreenerCondition,
  RawCloudPortfolio,
} from '../lib/firestoreStore.ts';
import {
  saveEncryptedOfflineVault,
  readOfflineVaultMetadata,
  exportEncryptedVaultEnvelope,
  decryptOfflineVaultFile,
  parseVaultEnvelopeInspection,
  setSessionVaultPassphrase,
  verifyStoredVaultPassphrase,
  type OfflineVaultMetadata,
  type VaultBackupInspection,
} from '../lib/offlineStorage.ts';

let fsStorePromise: Promise<typeof import('../lib/firestoreStore.ts')> | null = null;
function getFirestoreStore() {
  if (!fsStorePromise) {
    fsStorePromise = import('../lib/firestoreStore.ts');
  }
  return fsStorePromise;
}

async function formatCloudErr(err: unknown): Promise<string> {
  try {
    const mod = await getFirestoreStore();
    return mod.formatFriendlyFirestoreError(err);
  } catch {
    return err instanceof Error ? err.message : String(err);
  }
}
import type {
  AlertRuleDirection,
  AlertRuleMetric,
  NotificationCategory,
  NotificationPriority,
  PortfolioAlertRule,
  PortfolioNotificationEvent,
} from '../lib/portfolioAlerts.ts';
import {
  evaluatePortfolioAlertRules,
  evaluateSmartTerminalSignals,
  inferNotificationCategory,
  type HoldingAlertSnapshot,
} from '../lib/portfolioAlerts.ts';
import {
  DEFAULT_UI_PREFERENCES,
  applyDashboardPreset,
  isWithinQuietHours,
  normalizeUiPreferences,
  type DashboardPresetId,
  type TerminalUiPreferences,
} from '../lib/uiPreferences.ts';
import {
  WORKSPACE_USERS_STORAGE_KEY,
  ACTIVE_WORKSPACE_USER_STORAGE_KEY,
  WORKSPACE_ID_REGEX,
  type WorkspaceUser,
  normalizeWorkspaceUsersList,
  generateWorkspaceUserId,
  sanitizeWorkspaceUserId,
  sanitizeWorkspaceUserName,
} from '../lib/workspaceUsers.ts';

function playNotificationChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch {
    // ignore Web Audio autoplay blocks
  }
}

async function triggerBrowserNotification(title: string, body: string, route?: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, {
          body,
          tag: `wt-${title.slice(0, 24)}`,
          data: { route: route || '/dashboard' },
        });
        return;
      }
    }
    const n = new Notification(title, { body });
    if (route) {
      n.onclick = () => {
        window.focus();
        n.close();
      };
    }
  } catch {
    // ignore browser notification restrictions
  }
}

export type { WorkspaceUser };

export interface StockSummary {
  id: string;
  symbol: string;
  yahooSymbol: string;
  name: string;
  board: string;
  listingDate: string | null;
  listingStatus: string;
  isSyariah: boolean;
  indicesMembership: string[];
  sectorCode: string;
  sectorName: string;
  industryName: string;
  sharesOutstanding: number;
  close: number;
  prevClose: number;
  changePct: number;
  volume: number;
  tradingValue: number;
  marketCap: number | null;
  priceDate: string | null;
  sourceProvider: string;
  high52w: number | null;
  low52w: number | null;
  beta1y: number | null;
  ratios: {
    asOfDate: string;
    per: number | null;
    pbv: number | null;
    peg: number | null;
    evEbitda: number | null;
    roePct: number | null;
    roaPct: number | null;
    roicPct: number | null;
    der: number | null;
    currentRatio: number | null;
    grossMarginPct: number | null;
    operatingMarginPct: number | null;
    netMarginPct: number | null;
    revenueGrowthPct: number | null;
    epsGrowthPct: number | null;
    netIncomeGrowthPct: number | null;
    dividendYieldPct: number | null;
    payoutRatioPct: number | null;
    eps: number | null;
    bvps: number | null;
    freeCashFlow: number | null;
  } | null;
  technicals: {
    rsi14: number | null;
    sma20: number | null;
    sma50: number | null;
    sma200: number | null;
    macd: number | null;
    macdSignal: number | null;
    goldenCross: boolean;
    deathCross: boolean;
    volumeBreakout: boolean;
    momentum20dPct: number | null;
  };
}

export interface BrokerAccount {
  id: string;
  portfolioId: string;
  brokerName: string;
  accountCode: string | null;
  rdnBank: string | null;
  buyFeePct: string;
  sellFeePct: string;
}

export interface PortfolioRecord {
  id: string;
  name: string;
  description: string | null;
  strategyType: string;
  baseCurrency: string;
  costBasisMethod: CostBasisMethod;
  benchmarkSymbol: string;
  isDefault: boolean;
  notes: string | null;
  accounts: BrokerAccount[];
  targets: Array<{ symbol: string; targetWeightPct: number }>;
  transactions: LedgerTransaction[];
  summary: LedgerReconciliationResult;
}

export interface MarketOverview {
  indices: Array<{
    symbol: string;
    name: string;
    description: string | null;
    close: number;
    prevClose: number;
    change: number;
    changePct: number;
    priceDate: string | null;
    sourceProvider: string;
    sparkline: Array<{ date: string; close: number }>;
  }>;
  usdIdr: { rate: number; date: string; sourceProvider: string } | null;
  topGainers: Array<{ symbol: string; name: string; sector: string; close: number; changePct: number; tradingValue: number }>;
  topLosers: Array<{ symbol: string; name: string; sector: string; close: number; changePct: number; tradingValue: number }>;
  mostActive: Array<{ symbol: string; name: string; sector: string; close: number; changePct: number; tradingValue: number }>;
  freshness: { latestDate: string | null; isStale: boolean; daysOld: number; lastSyncedAt?: string | null };
}

export interface WatchlistRecord {
  id: string;
  name: string;
  description: string | null;
  items: Array<{
    id: string;
    symbol: string;
    name: string;
    targetBuyPrice: number | null;
    targetSellPrice: number | null;
    note: string | null;
  }>;
}

export interface ThesisRecord {
  id: string;
  symbol: string | null;
  portfolioId: string | null;
  title: string;
  conviction: 'HIGH' | 'MEDIUM' | 'LOW';
  horizon: string;
  targetPrice: number | null;
  entryRationale: string;
  exitRationale: string | null;
  riskFactors: string;
  catalysts: string | null;
  status: string;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  symbol: string | null;
  portfolioId: string | null;
  title: string;
  category: string;
  content: string;
  tags: string[];
  createdAt: string;
}

export interface UserSettingsData {
  costBasisMethod: CostBasisMethod;
  allowShortPositions: boolean;
  defaultBuyFeePct: number;
  defaultSellFeePct: number;
  dividendTaxPct: number;
  riskMaxVolatilityPct: number;
  riskMaxSingleStockPct: number;
  riskMaxSectorPct: number;
  riskMaxDrawdownPct: number;
}

export interface SavedScreenerRecord {
  id: string;
  name: string;
  description?: string | null;
  logicOperator: 'AND' | 'OR';
  conditions: CloudScreenerCondition[];
  customFormula?: string | null;
  createdAt?: string;
}

interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'error';
  text: string;
}

interface TerminalContextValue {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  workspaceUser: WorkspaceUser;
  workspaceUsers: WorkspaceUser[];
  switchWorkspaceUser: (userId: string) => void;
  createWorkspaceUser: (
    name: string,
    customId?: string,
    opts?: { portfolioName?: string; initialCash?: number }
  ) => Promise<WorkspaceUser>;
  renameWorkspaceUser: (userId: string, newName: string) => Promise<void>;
  deleteWorkspaceUser: (userId: string) => void;
  isAuthenticated: boolean;
  authLoading: boolean;
  cloudUser: User | null;
  cloudAuthReady: boolean;
  cloudSyncEnabled: boolean;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  cloudSyncError: string | null;
  cloudLastSyncedAt: string | null;
  signInToCloud: () => Promise<void>;
  signOutFromCloud: () => Promise<void>;
  importLocalToCloud: () => Promise<void>;
  refreshCloudData: () => Promise<void>;
  apiFetch: <T = unknown>(url: string, init?: RequestInit, options?: FetchJsonOptions) => Promise<T>;
  stocks: StockSummary[];
  overview: MarketOverview | null;
  marketLoading: boolean;
  syncingLive: boolean;
  lastSyncedAt: string | null;
  refreshMarket: (opts?: { silent?: boolean }) => Promise<void>;
  syncLiveMarket: () => Promise<void>;
  portfolios: PortfolioRecord[];
  activePortfolioId: string;
  setActivePortfolioId: (id: string) => void;
  activePortfolio: PortfolioRecord | null;
  refreshPortfolios: (opts?: { throwOnError?: boolean }) => Promise<void>;
  addTransaction: (input: {
    portfolioId: string;
    accountId?: string | null;
    symbol?: string | null;
    txType: LedgerTransaction['txType'];
    txDate: string;
    units: number;
    price: number;
    feeAmount: number;
    taxAmount: number;
    splitRatio?: number | null;
    notes?: string | null;
  }) => Promise<void>;
  deleteTransaction: (txId: string) => Promise<void>;
  createPortfolio: (input: {
    name: string;
    description?: string;
    strategyType: string;
    costBasisMethod: CostBasisMethod;
    initialCash?: number;
  }) => Promise<void>;
  updatePortfolio: (
    portfolioId: string,
    patch: {
      name?: string;
      description?: string | null;
      strategyType?: string;
      costBasisMethod?: CostBasisMethod;
      notes?: string | null;
    }
  ) => Promise<void>;
  deletePortfolio: (portfolioId: string) => Promise<void>;
  createBrokerAccount: (input: {
    portfolioId: string;
    brokerName: string;
    accountCode?: string;
    rdnBank?: string;
    buyFeePct: number;
    sellFeePct: number;
  }) => Promise<void>;
  savePortfolioTargets: (portfolioId: string, targets: Array<{ symbol: string; targetWeightPct: number }>) => Promise<void>;
  watchlists: WatchlistRecord[];
  alerts: Array<{ id: string; symbol: string; conditionType: string; thresholdValue: number; isActive: boolean }>;
  refreshWatchlists: () => Promise<void>;
  addWatchlistItem: (watchlistId: string, symbol: string, targetBuyPrice?: number, note?: string) => Promise<void>;
  updateWatchlistItem: (
    watchlistId: string,
    itemId: string,
    patch: { targetBuyPrice?: number | null; targetSellPrice?: number | null; note?: string | null }
  ) => Promise<void>;
  removeWatchlistItem: (watchlistId: string, itemId: string) => Promise<void>;
  createAlert: (symbol: string, conditionType: string, thresholdValue: number) => Promise<void>;
  updateAlert: (
    alertId: string,
    patch: { conditionType?: string; thresholdValue?: number; isActive?: boolean }
  ) => Promise<void>;
  toggleAlert: (alertId: string, isActive: boolean) => Promise<void>;
  deleteAlert: (alertId: string) => Promise<void>;
  theses: ThesisRecord[];
  notes: NoteRecord[];
  refreshJournal: () => Promise<void>;
  createThesis: (input: Omit<ThesisRecord, 'id' | 'status' | 'createdAt'>) => Promise<void>;
  updateThesis: (
    thesisId: string,
    patch: Partial<{
      title: string;
      conviction: 'HIGH' | 'MEDIUM' | 'LOW';
      horizon: string;
      targetPrice: number | null;
      entryRationale: string;
      exitRationale: string | null;
      riskFactors: string;
      catalysts: string | null;
      status: 'ACTIVE' | 'UNDER_REVIEW' | 'CLOSED' | 'INVALIDATED';
    }>
  ) => Promise<void>;
  deleteThesis: (thesisId: string) => Promise<void>;
  createNote: (input: { symbol?: string | null; title: string; category: string; content: string; tags: string[] }) => Promise<void>;
  updateNote: (
    noteId: string,
    patch: Partial<{ title: string; category: string; content: string; tags: string[] }>
  ) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  settings: UserSettingsData;
  updateSettings: (patch: Partial<UserSettingsData>) => Promise<void>;
  refreshWorkspaceSettingsAndState: () => Promise<void>;
  uiPreferences: TerminalUiPreferences;
  updateUiPreferences: (
    updater:
      | Partial<TerminalUiPreferences>
      | ((prev: TerminalUiPreferences) => TerminalUiPreferences)
  ) => Promise<void>;
  applyDashboardWorkspacePreset: (presetId: DashboardPresetId) => Promise<void>;
  resetUiPreferences: () => Promise<void>;
  screeners: SavedScreenerRecord[];
  refreshScreeners: () => Promise<void>;
  createScreener: (input: {
    name: string;
    description?: string | null;
    logicOperator: 'AND' | 'OR';
    conditions: CloudScreenerCondition[];
    customFormula?: string | null;
  }) => Promise<SavedScreenerRecord>;
  deleteScreener: (screenerId: string) => Promise<void>;
  lastBacktestResult: Record<string, unknown> | null;
  setLastBacktestResult: (res: Record<string, unknown> | null) => void;
  portfolioAlertRules: PortfolioAlertRule[];
  portfolioNotifications: PortfolioNotificationEvent[];
  unreadNotificationCount: number;
  realtimeConnected: boolean;
  refreshPortfolioAlerts: () => Promise<void>;
  createPortfolioAlertRule: (input: {
    portfolioId: string;
    symbol: string;
    direction: AlertRuleDirection;
    metric: AlertRuleMetric;
    thresholdValue: number;
    cooldownMinutes?: number;
    note?: string;
  }) => Promise<PortfolioAlertRule>;
  updatePortfolioAlertRule: (
    ruleId: string,
    patch: { isActive?: boolean; thresholdValue?: number; cooldownMinutes?: number; resetTrigger?: boolean }
  ) => Promise<void>;
  deletePortfolioAlertRule: (ruleId: string) => Promise<void>;
  evaluatePortfolioAlertsNow: (portfolioId?: string) => Promise<number>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: (portfolioId?: string) => Promise<void>;
  deletePortfolioNotification: (notificationId: string) => Promise<void>;
  pushSystemNotification: (input: {
    category: NotificationCategory;
    priority?: NotificationPriority;
    severity?: 'warning' | 'positive';
    symbol?: string;
    title: string;
    message: string;
    actionRoute?: string;
  }) => void;
  notify: (type: 'info' | 'success' | 'error', text: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  offlineVault: OfflineVaultMetadata;
  offlineSyncing: boolean;
  syncOfflineVaultNow: (opts?: { silent?: boolean }) => Promise<void>;
  downloadEncryptedOfflineBackup: () => void;
  setOfflineVaultPassphrase: (passphrase: string | null) => Promise<void>;
  unlockOfflineVaultPassphrase: (passphrase: string) => Promise<boolean>;
  inspectOfflineVaultBackup: (rawJson: string) => VaultBackupInspection;
  restoreOfflineVaultFromFile: (
    rawJson: string,
    passphrase?: string
  ) => Promise<{
    portfoliosRestored: number;
    transactionsRestored: number;
    watchlistsRestored: number;
    thesesRestored: number;
    notesRestored: number;
  }>;
}

const DEFAULT_SETTINGS: UserSettingsData = {
  costBasisMethod: 'AVG_COST',
  allowShortPositions: false,
  defaultBuyFeePct: 0.0015,
  defaultSellFeePct: 0.0025,
  dividendTaxPct: 0.1,
  riskMaxVolatilityPct: 25,
  riskMaxSingleStockPct: 25,
  riskMaxSectorPct: 40,
  riskMaxDrawdownPct: 20,
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function initWorkspaceUsers(): { users: WorkspaceUser[]; activeId: string } {
  const rawUsers = readStorage<unknown>(WORKSPACE_USERS_STORAGE_KEY, null);
  const rawActiveId = readStorage<unknown>(ACTIVE_WORKSPACE_USER_STORAGE_KEY, null);
  const { users, activeUser } = normalizeWorkspaceUsersList(rawUsers, rawActiveId);
  writeStorage(WORKSPACE_USERS_STORAGE_KEY, users);
  writeStorage(ACTIVE_WORKSPACE_USER_STORAGE_KEY, activeUser.id);
  return { users, activeId: activeUser.id };
}

const TerminalContext = createContext<TerminalContextValue | null>(null);

export function TerminalProvider({ children }: { children: React.ReactNode }) {
  const { loading: securityLoading, isLocked, needsInitialSetup } = useSecurity();
  const canLoadWorkspaceData = !securityLoading && !isLocked && !needsInitialSetup;
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readStorage('wt_theme_v1', 'dark'));

  const initialWorkspace = useMemo(() => initWorkspaceUsers(), []);
  const [workspaceUsers, setWorkspaceUsers] = useState<WorkspaceUser[]>(initialWorkspace.users);
  const [activeWorkspaceUserId, setActiveWorkspaceUserId] = useState<string>(initialWorkspace.activeId);

  const workspaceUser = useMemo(
    () => workspaceUsers.find((u) => u.id === activeWorkspaceUserId) ?? workspaceUsers[0],
    [workspaceUsers, activeWorkspaceUserId]
  );

  const activeUserRef = useRef<WorkspaceUser>(workspaceUser);
  activeUserRef.current = workspaceUser;

  const [authLoading, setAuthLoading] = useState(true);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<string | null>(null);
  const [rawCloudPortfolios, setRawCloudPortfolios] = useState<RawCloudPortfolio[]>([]);
  const cloudSyncEnabled = Boolean(cloudUser && cloudUser.emailVerified);
  const cloudUidRef = useRef<string | null>(null);
  cloudUidRef.current = cloudSyncEnabled ? cloudUser!.uid : null;

  const [stocks, setStocks] = useState<StockSummary[]>([]);
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [marketLoading, setMarketLoading] = useState(true);
  const [syncingLive, setSyncingLive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [dbPortfolios, setDbPortfolios] = useState<PortfolioRecord[]>([]);
  const [activePortfolioId, setActivePortfolioId] = useState<string>(() =>
    readStorage(`wt_active_portfolio_${initialWorkspace.activeId}`, '')
  );
  const [watchlists, setWatchlists] = useState<WatchlistRecord[]>([]);
  const [alerts, setAlerts] = useState<Array<{ id: string; symbol: string; conditionType: string; thresholdValue: number; isActive: boolean }>>([]);
  const [theses, setTheses] = useState<ThesisRecord[]>([]);
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [settings, setSettings] = useState<UserSettingsData>(DEFAULT_SETTINGS);
  const [screeners, setScreeners] = useState<SavedScreenerRecord[]>([]);
  const [uiPreferences, setUiPreferences] = useState<TerminalUiPreferences>(() =>
    normalizeUiPreferences(readStorage(`wt_ui_prefs_${initialWorkspace.activeId}`, null))
  );
  const [lastBacktestResult, setLastBacktestResult] = useState<Record<string, unknown> | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [offlineVault, setOfflineVault] = useState<OfflineVaultMetadata>(() =>
    readOfflineVaultMetadata(initialWorkspace.activeId)
  );
  const [offlineSyncing, setOfflineSyncing] = useState(false);
  const offlineSyncTimerRef = useRef<number | null>(null);

  const [dbPortfolioAlertRules, setDbPortfolioAlertRules] = useState<PortfolioAlertRule[]>([]);
  const [dbPortfolioNotifications, setDbPortfolioNotifications] = useState<PortfolioNotificationEvent[]>([]);
  const [localSystemNotifications, setLocalSystemNotifications] = useState<PortfolioNotificationEvent[]>(() =>
    readStorage<PortfolioNotificationEvent[]>(`wt_local_notifs_${initialWorkspace.activeId}`, [])
  );
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const uiPrefsRef = useRef<TerminalUiPreferences>(uiPreferences);
  uiPrefsRef.current = uiPreferences;
  const settingsRef = useRef<UserSettingsData>(settings);
  settingsRef.current = settings;
  const themeRef = useRef<'dark' | 'light'>(theme);
  themeRef.current = theme;
  const rawCloudPortfoliosRef = useRef<RawCloudPortfolio[]>(rawCloudPortfolios);
  rawCloudPortfoliosRef.current = rawCloudPortfolios;
  const stocksRef = useRef<StockSummary[]>(stocks);
  stocksRef.current = stocks;
  const alertRulesRef = useRef<PortfolioAlertRule[]>(dbPortfolioAlertRules);
  alertRulesRef.current = dbPortfolioAlertRules;
  const uiPrefSyncTimerRef = useRef<number | null>(null);

  const notify = useCallback((type: 'info' | 'success' | 'error', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    writeStorage('wt_theme_v1', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-density', uiPreferences.interface.density);
    root.setAttribute('data-font-scale', uiPreferences.interface.fontScale);
    root.setAttribute('data-surface', uiPreferences.interface.surfaceStyle);
    root.setAttribute('data-motion', uiPreferences.interface.reducedMotion ? 'reduced' : 'normal');
    writeStorage(`wt_ui_prefs_${workspaceUser.id}`, uiPreferences);
  }, [uiPreferences, workspaceUser.id]);

  useEffect(() => {
    writeStorage(`wt_local_notifs_${workspaceUser.id}`, localSystemNotifications.slice(0, 80));
  }, [localSystemNotifications, workspaceUser.id]);

  useEffect(() => {
    writeStorage(WORKSPACE_USERS_STORAGE_KEY, workspaceUsers);
  }, [workspaceUsers]);

  useEffect(() => {
    writeStorage(ACTIVE_WORKSPACE_USER_STORAGE_KEY, workspaceUser.id);
  }, [workspaceUser.id]);

  useEffect(() => {
    if (activePortfolioId) {
      writeStorage(`wt_active_portfolio_${workspaceUser.id}`, activePortfolioId);
    }
  }, [activePortfolioId, workspaceUser.id]);

  useEffect(() => {
    return () => {
      if (uiPrefSyncTimerRef.current !== null) {
        window.clearTimeout(uiPrefSyncTimerRef.current);
      }
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const nextTheme: 'dark' | 'light' = themeRef.current === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    const uid = cloudUidRef.current;
    if (uid) {
      void getFirestoreStore()
        .then((fsStore) =>
          fsStore.saveCloudUserSettings(uid, {
            ...settingsRef.current,
            theme: nextTheme,
            uiPreferences: uiPrefsRef.current,
          })
        )
        .catch(() => {
          // keep local theme active if transient network error
        });
    }
  }, []);

  const apiFetch = useCallback(
    async <T = unknown>(
      url: string,
      init: RequestInit = {},
      options: FetchJsonOptions = {}
    ): Promise<T> => {
      const headers = new Headers(init.headers);
      if (!headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      const current = activeUserRef.current;
      headers.set('X-Workspace-User', current.id);
      headers.set('X-Workspace-Name', encodeURIComponent(current.name));
      return fetchJson<T>(url, { ...init, headers }, options);
    },
    []
  );

  const marketRecoveryTimerRef = useRef<number | null>(null);
  const marketRecoveryAttemptsRef = useRef<number>(0);

  const refreshMarket = useCallback(async (opts?: { silent?: boolean }) => {
    if (marketRecoveryTimerRef.current !== null) {
      window.clearTimeout(marketRecoveryTimerRef.current);
      marketRecoveryTimerRef.current = null;
    }
    if (!opts?.silent) setMarketLoading(true);
    try {
      const marketFetchOpts = { retries: 8, retryDelayMs: 900 };
      const [ov, st] = await Promise.all([
        fetchJson<MarketOverview>('/api/market/overview', {}, marketFetchOpts),
        fetchJson<{ stocks: StockSummary[]; freshness?: { lastSyncedAt?: string | null } }>(
          '/api/market/stocks',
          {},
          marketFetchOpts
        ),
      ]);
      if (ov && ov.indices) setOverview(ov);
      if (st && st.stocks) setStocks(st.stocks);
      const syncedAt = ov?.freshness?.lastSyncedAt ?? st?.freshness?.lastSyncedAt ?? null;
      if (syncedAt) setLastSyncedAt(syncedAt);
      marketRecoveryAttemptsRef.current = 0;
    } catch (err) {
      if (isTransientProxyError(err)) {
        marketRecoveryAttemptsRef.current += 1;
        const delayMs = Math.min(15_000, 3000 * marketRecoveryAttemptsRef.current);
        console.warn('Market API sedang warming up, mencoba ulang otomatis...');
        marketRecoveryTimerRef.current = window.setTimeout(() => {
          marketRecoveryTimerRef.current = null;
          void refreshMarket({ silent: true });
        }, delayMs);
      } else {
        console.error('Failed loading market data:', err);
      }
    } finally {
      if (!opts?.silent) setMarketLoading(false);
    }
  }, []);

  const syncLiveMarket = useCallback(async () => {
    const symbols = readSelectedIssuerSymbols();
    if (symbols.length === 0) {
      notify('error', 'Pilih 1–50 emiten pada modul Qlib BEI sebelum menyinkronkan data.');
      return;
    }
    setSyncingLive(true);
    try {
      const res = await fetchJson<{ status?: string; updatedSymbols?: string[] }>('/api/market/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols }),
      });
      await refreshMarket({ silent: true });
      const count = Array.isArray(res?.updatedSymbols) ? res.updatedSymbols.length : 0;
      notify('success', `Data live BEI tersinkronisasi (${res?.status ?? 'OK'}): ${count} instrumen diperbarui.`);
    } catch {
      notify('error', 'Gagal menyinkronkan data live BEI.');
    } finally {
      setSyncingLive(false);
    }
  }, [refreshMarket, notify]);

  useEffect(() => {
    if (!canLoadWorkspaceData) return;
    refreshMarket();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshMarket({ silent: true });
      }
    }, 60_000);
    return () => {
      window.clearInterval(timer);
      if (marketRecoveryTimerRef.current !== null) {
        window.clearTimeout(marketRecoveryTimerRef.current);
        marketRecoveryTimerRef.current = null;
      }
    };
  }, [canLoadWorkspaceData, refreshMarket]);

  // Auth subscription & deferred Firestore connectivity probe (keeps initial chunk lean)
  useEffect(() => {
    const unsub = subscribeToGoogleIdentity((user) => {
      setCloudUser(user);
      setCloudAuthReady(true);
      if (user) {
        void getFirestoreStore().then((m) => m.testFirestoreConnection());
      } else {
        setRawCloudPortfolios([]);
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        setCloudLastSyncedAt(null);
      }
    });
    const probeTimer = window.setTimeout(() => {
      void getFirestoreStore()
        .then((m) => m.testFirestoreConnection())
        .catch(() => {});
    }, 1800);
    return () => {
      window.clearTimeout(probeTimer);
      unsub();
    };
  }, []);

  const refreshPortfolios = useCallback(
    async (opts?: { throwOnError?: boolean }) => {
      const uid = cloudUidRef.current;
      if (uid) {
        setCloudSyncStatus('syncing');
        try {
          const fsStore = await getFirestoreStore();
          const list = await fsStore.fetchCloudPortfolios(uid);
          setRawCloudPortfolios(list);
          setCloudSyncStatus('synced');
          setCloudSyncError(null);
          setCloudLastSyncedAt(new Date().toISOString());
          if (list.length > 0) {
            setActivePortfolioId((prev) =>
              list.some((p) => p.id === prev) ? prev : list[0].id
            );
          }
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          setCloudSyncStatus('error');
          setCloudSyncError(msg);
          if (opts?.throwOnError) throw err;
          notify('error', msg);
          return;
        }
      }
      try {
        const data = await apiFetch<{ portfolios: PortfolioRecord[] }>('/api/portfolios');
        setDbPortfolios(data.portfolios);
        if (data.portfolios.length > 0) {
          setActivePortfolioId((prev) =>
            data.portfolios.some((p) => p.id === prev) ? prev : data.portfolios[0].id
          );
        }
      } catch (err) {
        if (isTransientProxyError(err)) {
          console.warn('Portfolio API sedang warming up, menunggu koneksi siap...');
          if (opts?.throwOnError) throw err;
          return;
        }
        console.error('Failed loading portfolios:', err);
        if (opts?.throwOnError) throw err;
        notify('error', err instanceof Error ? err.message : 'Gagal memuat portofolio.');
      }
    },
    [apiFetch, notify]
  );

  const refreshWatchlists = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (uid) {
      try {
        const fsStore = await getFirestoreStore();
        const data = await fsStore.fetchCloudWatchlistsAndAlerts(uid);
        setWatchlists(data.watchlists);
        setAlerts(data.alerts);
        setCloudLastSyncedAt(new Date().toISOString());
        return;
      } catch (err) {
        const msg = await formatCloudErr(err);
        setCloudSyncStatus('error');
        setCloudSyncError(msg);
        notify('error', msg);
        return;
      }
    }
    try {
      const data = await apiFetch<{ watchlists: WatchlistRecord[]; alerts: typeof alerts }>('/api/watchlists');
      setWatchlists(data.watchlists);
      setAlerts(data.alerts);
    } catch (err) {
      if (isTransientProxyError(err)) {
        console.warn('Watchlists API sedang warming up...');
        return;
      }
      console.error('Failed loading watchlists:', err);
    }
  }, [apiFetch, notify]);

  const refreshJournal = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (uid) {
      try {
        const fsStore = await getFirestoreStore();
        const data = await fsStore.fetchCloudJournal(uid);
        setTheses(data.theses);
        setNotes(data.notes);
        setCloudLastSyncedAt(new Date().toISOString());
        return;
      } catch (err) {
        const msg = await formatCloudErr(err);
        setCloudSyncStatus('error');
        setCloudSyncError(msg);
        notify('error', msg);
        return;
      }
    }
    try {
      const data = await apiFetch<{ theses: ThesisRecord[]; notes: NoteRecord[] }>('/api/journal');
      setTheses(data.theses);
      setNotes(data.notes);
    } catch (err) {
      if (isTransientProxyError(err)) {
        console.warn('Journal API sedang warming up...');
        return;
      }
      console.error('Failed loading journal:', err);
    }
  }, [apiFetch, notify]);

  const refreshPortfolioAlerts = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (uid) {
      try {
        const fsStore = await getFirestoreStore();
        const rules = await fsStore.fetchCloudPortfolioAlertRules(uid);
        setDbPortfolioAlertRules(rules);
        return;
      } catch (err) {
        const msg = await formatCloudErr(err);
        setCloudSyncStatus('error');
        setCloudSyncError(msg);
        notify('error', msg);
        return;
      }
    }
    try {
      const data = await apiFetch<{
        rules: PortfolioAlertRule[];
        notifications: PortfolioNotificationEvent[];
      }>('/api/portfolio-alerts');
      setDbPortfolioAlertRules(data.rules ?? []);
      setDbPortfolioNotifications(data.notifications ?? []);
      for (const n of data.notifications ?? []) {
        seenNotifIdsRef.current.add(n.id);
      }
    } catch (err) {
      if (isTransientProxyError(err)) {
        console.warn('Portfolio alerts API sedang warming up...');
        return;
      }
      console.error('Failed loading portfolio alerts:', err);
    }
  }, [apiFetch, notify]);

  const refreshScreeners = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (uid) {
      try {
        const fsStore = await getFirestoreStore();
        const list: CloudScreener[] = await fsStore.fetchCloudScreeners(uid);
        setScreeners(
          list.map((s) => ({
            id: s.id,
            name: s.name,
            description: s.description,
            logicOperator: s.logicOperator,
            conditions: s.conditions,
            customFormula: s.customFormula,
            createdAt: s.createdAt,
          }))
        );
        return;
      } catch (err) {
        const msg = await formatCloudErr(err);
        setCloudSyncStatus('error');
        setCloudSyncError(msg);
        notify('error', msg);
        return;
      }
    }
    try {
      const res = await apiFetch<{ screeners?: SavedScreenerRecord[] }>('/api/screeners');
      setScreeners(Array.isArray(res.screeners) ? res.screeners : []);
    } catch (err) {
      if (isTransientProxyError(err)) {
        console.warn('Screeners API sedang warming up...');
        return;
      }
      console.error('Failed loading screeners:', err);
    }
  }, [apiFetch, notify]);

  // Load isolated workspace data (Firestore when signed in, local API otherwise)
  useEffect(() => {
    if (!canLoadWorkspaceData || !cloudAuthReady) {
      setAuthLoading(false);
      return;
    }
    let active = true;
    setAuthLoading(true);
    setDbPortfolios([]);
    setRawCloudPortfolios([]);
    setWatchlists([]);
    setAlerts([]);
    setTheses([]);
    setNotes([]);
    setScreeners([]);
    setDbPortfolioAlertRules([]);
    setDbPortfolioNotifications([]);
    setLastBacktestResult(null);
    seenNotifIdsRef.current.clear();

    const savedPortId = readStorage<string>(`wt_active_portfolio_${workspaceUser.id}`, '');
    setActivePortfolioId(savedPortId);
    setUiPreferences(normalizeUiPreferences(readStorage(`wt_ui_prefs_${workspaceUser.id}`, null)));
    setLocalSystemNotifications(
      readStorage<PortfolioNotificationEvent[]>(`wt_local_notifs_${workspaceUser.id}`, [])
    );

    const activeUid = cloudUidRef.current;
    const loadSettingsPromise = activeUid
      ? getFirestoreStore()
          .then((fsStore) => fsStore.fetchCloudUserSettings(activeUid))
          .then((cloudCfg) => {
            if (!active || !cloudCfg) return;
            setSettings({
              costBasisMethod: cloudCfg.costBasisMethod,
              allowShortPositions: cloudCfg.allowShortPositions,
              defaultBuyFeePct: cloudCfg.defaultBuyFeePct,
              defaultSellFeePct: cloudCfg.defaultSellFeePct,
              dividendTaxPct: cloudCfg.dividendTaxPct,
              riskMaxVolatilityPct: cloudCfg.riskMaxVolatilityPct,
              riskMaxSingleStockPct: cloudCfg.riskMaxSingleStockPct,
              riskMaxSectorPct: cloudCfg.riskMaxSectorPct,
              riskMaxDrawdownPct: cloudCfg.riskMaxDrawdownPct,
            });
            setTheme(cloudCfg.theme);
            if (cloudCfg.uiPreferences) {
              setUiPreferences(normalizeUiPreferences(cloudCfg.uiPreferences));
            }
          })
          .catch(() => {})
      : apiFetch<{
          settings?: Record<string, unknown>;
          preferences?: {
            theme?: 'dark' | 'light';
            dashboardLayout?: Record<string, unknown>;
            technicalConfigs?: Record<string, unknown>;
          };
        }>('/api/settings').then((res) => {
          if (!active) return;
          if (res.settings) {
            setSettings({
              costBasisMethod: (res.settings.costBasisMethod as CostBasisMethod) || 'AVG_COST',
              allowShortPositions: Boolean(res.settings.allowShortPositions),
              defaultBuyFeePct: Number(res.settings.defaultBuyFeePct ?? 0.0015),
              defaultSellFeePct: Number(res.settings.defaultSellFeePct ?? 0.0025),
              dividendTaxPct: Number(res.settings.dividendTaxPct ?? 0.1),
              riskMaxVolatilityPct: Number(res.settings.riskMaxVolatilityPct ?? 25),
              riskMaxSingleStockPct: Number(res.settings.riskMaxSingleStockPct ?? 25),
              riskMaxSectorPct: Number(res.settings.riskMaxSectorPct ?? 40),
              riskMaxDrawdownPct: Number(res.settings.riskMaxDrawdownPct ?? 20),
            });
          } else {
            setSettings(DEFAULT_SETTINGS);
          }
          if (res.preferences?.dashboardLayout || res.preferences?.technicalConfigs) {
            const layout = res.preferences.dashboardLayout ?? {};
            const tech = res.preferences.technicalConfigs ?? {};
            if (Object.keys(layout).length > 0 || Object.keys(tech).length > 0) {
              setUiPreferences(
                normalizeUiPreferences({
                  ...layout,
                  ...(tech.charts ? { charts: tech.charts } : {}),
                })
              );
            }
          }
        });

    Promise.allSettled([
      refreshPortfolios(),
      refreshWatchlists(),
      refreshJournal(),
      refreshPortfolioAlerts(),
      refreshScreeners(),
      loadSettingsPromise,
    ]).finally(() => {
      if (active) setAuthLoading(false);
    });

    return () => {
      active = false;
    };
  }, [
    canLoadWorkspaceData,
    cloudAuthReady,
    cloudSyncEnabled,
    cloudUser?.uid,
    workspaceUser.id,
    refreshPortfolios,
    refreshWatchlists,
    refreshJournal,
    refreshPortfolioAlerts,
    refreshScreeners,
    apiFetch,
  ]);

  const stockPriceMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of stocks) {
      map[s.symbol] = s.close;
    }
    return map;
  }, [stocks]);

  const cloudPortfolios = useMemo<PortfolioRecord[]>(() => {
    if (!cloudSyncEnabled) return [];
    return rawCloudPortfolios.map((p) => ({
      ...p,
      summary: reconcilePortfolioLedger(
        p.transactions,
        stockPriceMap,
        p.costBasisMethod,
        settings.allowShortPositions
      ),
    }));
  }, [cloudSyncEnabled, rawCloudPortfolios, stockPriceMap, settings.allowShortPositions]);

  const portfolios = cloudSyncEnabled ? cloudPortfolios : dbPortfolios;

  useEffect(() => {
    if (portfolios.length > 0 && !portfolios.some((p) => p.id === activePortfolioId)) {
      setActivePortfolioId(portfolios[0].id);
    }
  }, [portfolios, activePortfolioId]);

  const activePortfolio = useMemo(
    () => portfolios.find((p) => p.id === activePortfolioId) ?? portfolios[0] ?? null,
    [portfolios, activePortfolioId]
  );

  const isCategoryAllowed = useCallback((cat: NotificationCategory, prefs: TerminalUiPreferences): boolean => {
    if (!prefs.notifications.enabled) return false;
    if (
      prefs.notifications.quietHoursEnabled &&
      isWithinQuietHours(prefs.notifications.quietHoursStart, prefs.notifications.quietHoursEnd)
    ) {
      return false;
    }
    switch (cat) {
      case 'MARKET':
        return prefs.notifications.priceAlerts;
      case 'PORTFOLIO':
        return prefs.notifications.portfolioAlerts;
      case 'TECHNICAL':
        return prefs.notifications.technicalAlerts;
      case 'FUNDAMENTAL':
        return prefs.notifications.fundamentalAlerts;
      case 'DIVIDEND':
        return prefs.notifications.dividendAlerts;
      case 'BACKTEST':
        return prefs.notifications.backtestAlerts;
      case 'SYSTEM':
        return prefs.notifications.systemAlerts;
      default:
        return true;
    }
  }, []);

  const ingestTriggeredNotifications = useCallback(
    (incoming: PortfolioNotificationEvent[], updatedRules?: PortfolioAlertRule[]) => {
      if (incoming.length > 0) {
        setDbPortfolioNotifications((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const fresh = incoming.filter((n) => !existingIds.has(n.id));
          if (fresh.length === 0) return prev;
          return [...fresh, ...prev].slice(0, 120);
        });
        const prefs = uiPrefsRef.current;
        let playedSound = false;
        for (const n of incoming) {
          if (!seenNotifIdsRef.current.has(n.id)) {
            seenNotifIdsRef.current.add(n.id);
            const cat = inferNotificationCategory(n);
            if (!isCategoryAllowed(cat, prefs)) continue;
            notify(n.severity === 'positive' ? 'success' : 'error', `${n.title}: ${n.message}`);
            if (prefs.notifications.sound && !playedSound) {
              playedSound = true;
              playNotificationChime();
            }
            if (prefs.notifications.desktop) {
              void triggerBrowserNotification(n.title, n.message, n.actionRoute);
            }
          }
        }
      }
      if (updatedRules && updatedRules.length > 0) {
        const mapById = new Map(updatedRules.map((r) => [r.id, r]));
        setDbPortfolioAlertRules((prev) => prev.map((r) => mapById.get(r.id) ?? r));
      }
    },
    [notify, isCategoryAllowed]
  );

  const ingestRef = useRef(ingestTriggeredNotifications);
  const refreshMarketRef = useRef(refreshMarket);
  const refreshPortfolioAlertsRef = useRef(refreshPortfolioAlerts);

  useEffect(() => {
    ingestRef.current = ingestTriggeredNotifications;
  }, [ingestTriggeredNotifications]);
  useEffect(() => {
    refreshMarketRef.current = refreshMarket;
  }, [refreshMarket]);
  useEffect(() => {
    refreshPortfolioAlertsRef.current = refreshPortfolioAlerts;
  }, [refreshPortfolioAlerts]);

  useEffect(() => {
    if (!canLoadWorkspaceData) return;
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const connect = () => {
      if (cancelled) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setRealtimeConnected(false);
        return;
      }
      if (
        wsRef.current &&
        (wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }
      clearReconnectTimer();
      const ws = new WebSocket(resolveWsUrl('/ws/notifications'));
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setRealtimeConnected(true);
        const cur = activeUserRef.current;
        ws.send(
          JSON.stringify({
            type: 'auth:workspace',
            userId: cur.id,
            displayName: cur.name,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          if (msg.type === 'notification:triggered' && Array.isArray(msg.notifications)) {
            ingestRef.current(
              msg.notifications as PortfolioNotificationEvent[],
              Array.isArray(msg.updatedRules) ? (msg.updatedRules as PortfolioAlertRule[]) : undefined
            );
          } else if (msg.type === 'market:synced') {
            refreshMarketRef.current({ silent: true });
            refreshPortfolioAlertsRef.current();
          } else if (msg.type === 'auth:ok') {
            refreshPortfolioAlertsRef.current();
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setRealtimeConnected(false);
        if (wsRef.current === ws) wsRef.current = null;
        if (!cancelled && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          const delay = Math.min(15_000, 1000 * Math.pow(2, attempt));
          attempt++;
          clearReconnectTimer();
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        // close handler schedules reconnect
      };
    };

    const onOnline = () => {
      attempt = 0;
      connect();
    };

    const onOffline = () => {
      clearReconnectTimer();
      setRealtimeConnected(false);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !wsRef.current) {
        attempt = 0;
        connect();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisibilityChange);
    connect();

    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setRealtimeConnected(false);
    };
  }, [canLoadWorkspaceData]);

  useEffect(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(
      JSON.stringify({
        type: 'auth:workspace',
        userId: workspaceUser.id,
        displayName: workspaceUser.name,
      })
    );
  }, [workspaceUser.id, workspaceUser.name]);

  const switchWorkspaceUser = useCallback(
    (userId: string) => {
      const target = workspaceUsers.find((u) => u.id === userId);
      if (!target || target.id === activeUserRef.current.id) return;
      activeUserRef.current = target;
      setActiveWorkspaceUserId(target.id);
      notify('info', `Beralih ke workspace user "${target.name}".`);
    },
    [workspaceUsers, notify]
  );

  const createWorkspaceUser = useCallback(
    async (
      name: string,
      customId?: string,
      opts?: { portfolioName?: string; initialCash?: number }
    ): Promise<WorkspaceUser> => {
      const cleanName = sanitizeWorkspaceUserName(name, 'User Baru');
      let id = customId ? sanitizeWorkspaceUserId(customId) : '';
      if (!id || !WORKSPACE_ID_REGEX.test(id)) {
        id = generateWorkspaceUserId();
      }
      const existing = workspaceUsers.find((u) => u.id === id);
      if (existing) {
        activeUserRef.current = existing;
        setActiveWorkspaceUserId(existing.id);
        notify('info', `Workspace "${existing.name}" (${existing.id}) diaktifkan.`);
        return existing;
      }

      const portfolioName = opts?.portfolioName?.trim() || undefined;
      const initialCash =
        opts?.initialCash && Number.isFinite(opts.initialCash) && opts.initialCash > 0
          ? opts.initialCash
          : undefined;

      try {
        const res = await fetchJson<{ portfolios?: PortfolioRecord[] }>('/api/workspace/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspaceId: id,
            displayName: cleanName,
            portfolioName,
            initialCash,
          }),
        });
        const newUser: WorkspaceUser = {
          id,
          name: cleanName,
          createdAt: new Date().toISOString(),
        };
        if (Array.isArray(res.portfolios) && res.portfolios[0]?.id) {
          writeStorage(`wt_active_portfolio_${newUser.id}`, res.portfolios[0].id);
        }
        activeUserRef.current = newUser;
        setWorkspaceUsers((prev) => [...prev, newUser]);
        setActiveWorkspaceUserId(newUser.id);
        const portLabel = res.portfolios?.[0]?.name ?? portfolioName ?? `Portofolio ${newUser.name}`;
        notify('success', `User "${newUser.name}" & "${portLabel}" siap digunakan.`);
        return newUser;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat workspace user & portofolio baru.';
        notify('error', msg);
        throw err;
      }
    },
    [workspaceUsers, notify]
  );

  const renameWorkspaceUser = useCallback(
    async (userId: string, newName: string): Promise<void> => {
      const cleanName = sanitizeWorkspaceUserName(newName, '');
      if (!cleanName) return;
      const prevUser = workspaceUsers.find((u) => u.id === userId);
      const previousDisplayName = prevUser?.name;
      setWorkspaceUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, name: cleanName } : u))
      );
      if (activeUserRef.current.id === userId) {
        activeUserRef.current = { ...activeUserRef.current, name: cleanName };
      }
      try {
        await fetchJson('/api/workspace/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Workspace-User': userId,
            'X-Workspace-Name': encodeURIComponent(cleanName),
          },
          body: JSON.stringify({
            displayName: cleanName,
            previousDisplayName,
          }),
        });
        if (activeUserRef.current.id === userId) {
          await refreshPortfolios();
        }
        notify('success', `Nama user & portofolio default diperbarui menjadi "${cleanName}".`);
      } catch (err: unknown) {
        notify('error', err instanceof Error ? err.message : 'Gagal menyimpan pembaruan nama user ke server.');
      }
    },
    [workspaceUsers, notify, refreshPortfolios]
  );

  const deleteWorkspaceUser = useCallback(
    (userId: string) => {
      if (workspaceUsers.length <= 1) {
        notify('error', 'Minimal harus ada 1 user aktif.');
        return;
      }
      const remaining = workspaceUsers.filter((u) => u.id !== userId);
      setWorkspaceUsers(remaining);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(`wt_active_portfolio_${userId}`);
        } catch {
          // ignore storage removal errors
        }
      }
      if (activeUserRef.current.id === userId) {
        activeUserRef.current = remaining[0];
        setActiveWorkspaceUserId(remaining[0].id);
      }
      notify('info', 'Profil user dihapus dari daftar perangkat ini.');
    },
    [workspaceUsers, notify]
  );

  const refreshCloudData = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (!uid) return;
    setCloudSyncStatus('syncing');
    await Promise.all([
      refreshPortfolios(),
      refreshWatchlists(),
      refreshJournal(),
      refreshPortfolioAlerts(),
      refreshScreeners(),
      getFirestoreStore()
        .then((fsStore) => fsStore.fetchCloudUserSettings(uid))
        .then((cloudCfg) => {
          if (!cloudCfg) return;
          setSettings({
            costBasisMethod: cloudCfg.costBasisMethod,
            allowShortPositions: cloudCfg.allowShortPositions,
            defaultBuyFeePct: cloudCfg.defaultBuyFeePct,
            defaultSellFeePct: cloudCfg.defaultSellFeePct,
            dividendTaxPct: cloudCfg.dividendTaxPct,
            riskMaxVolatilityPct: cloudCfg.riskMaxVolatilityPct,
            riskMaxSingleStockPct: cloudCfg.riskMaxSingleStockPct,
            riskMaxSectorPct: cloudCfg.riskMaxSectorPct,
            riskMaxDrawdownPct: cloudCfg.riskMaxDrawdownPct,
          });
          setTheme(cloudCfg.theme);
          if (cloudCfg.uiPreferences) {
            setUiPreferences(normalizeUiPreferences(cloudCfg.uiPreferences));
          }
        }),
    ]);
    setCloudSyncStatus('synced');
    setCloudLastSyncedAt(new Date().toISOString());
    notify('success', 'Data Firestore berhasil dimuat ulang.');
  }, [refreshPortfolios, refreshWatchlists, refreshJournal, refreshPortfolioAlerts, refreshScreeners, notify]);

  const signInToCloud = useCallback(async () => {
    try {
      const user = await googleCloudSignIn();
      if (!user.emailVerified) {
        notify('error', 'Email akun Google belum terverifikasi. Verifikasi email untuk mengaktifkan sinkronisasi Firestore.');
        return;
      }
      notify('success', `Firestore Cloud Sync aktif untuk ${user.email ?? 'akun Google Anda'}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    }
  }, [notify]);

  const signOutFromCloud = useCallback(async () => {
    if (uiPrefSyncTimerRef.current !== null) {
      window.clearTimeout(uiPrefSyncTimerRef.current);
      uiPrefSyncTimerRef.current = null;
    }
    await googleIdentitySignOut();
    setRawCloudPortfolios([]);
    setCloudSyncStatus('idle');
    setCloudSyncError(null);
    setCloudLastSyncedAt(null);
    notify('info', 'Keluar dari Firestore Cloud Sync. Kembali ke mode lokal.');
  }, [notify]);

  const importLocalToCloud = useCallback(async () => {
    const uid = cloudUidRef.current;
    if (!uid) {
      notify('error', 'Masuk dengan Google terlebih dahulu untuk mengimpor data ke Firestore.');
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      const [localPortsRes, localWlRes, localJournalRes, localAlertRulesRes, localScreenersRes, localSettingsRes] =
        await Promise.all([
          apiFetch<{ portfolios: PortfolioRecord[] }>('/api/portfolios'),
          apiFetch<{ watchlists: WatchlistRecord[]; alerts: typeof alerts }>('/api/watchlists'),
          apiFetch<{ theses: ThesisRecord[]; notes: NoteRecord[] }>('/api/journal'),
          apiFetch<{ rules?: PortfolioAlertRule[] }>('/api/portfolio-alerts').catch(() => ({ rules: [] })),
          apiFetch<{ screeners?: SavedScreenerRecord[] }>('/api/screeners').catch(() => ({ screeners: [] })),
          apiFetch<{
            settings?: Partial<UserSettingsData>;
            preferences?: { theme?: 'dark' | 'light'; dashboardLayout?: Record<string, unknown>; technicalConfigs?: Record<string, unknown> };
          }>('/api/settings').catch(
            (): {
              settings?: Partial<UserSettingsData>;
              preferences?: { theme?: 'dark' | 'light'; dashboardLayout?: Record<string, unknown>; technicalConfigs?: Record<string, unknown> };
            } => ({})
          ),
        ]);
      const localCfg = localSettingsRes?.settings;
      const localPrefsLayout = localSettingsRes?.preferences?.dashboardLayout ?? {};
      const localPrefsTech = localSettingsRes?.preferences?.technicalConfigs ?? {};
      const mergedLocalUiPrefs =
        Object.keys(localPrefsLayout).length > 0 || Object.keys(localPrefsTech).length > 0
          ? normalizeUiPreferences({
              ...localPrefsLayout,
              ...(localPrefsTech.charts ? { charts: localPrefsTech.charts } : {}),
            })
          : uiPrefsRef.current;

      const fsStore = await getFirestoreStore();
      const counts = await fsStore.importLocalWorkspaceToCloud(uid, {
        portfolios: (localPortsRes.portfolios ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description,
          strategyType: p.strategyType,
          baseCurrency: p.baseCurrency,
          costBasisMethod: p.costBasisMethod,
          benchmarkSymbol: p.benchmarkSymbol,
          isDefault: p.isDefault,
          notes: p.notes,
          accounts: p.accounts,
          targets: p.targets,
          transactions: p.transactions,
        })),
        watchlists: localWlRes.watchlists ?? [],
        alerts: localWlRes.alerts ?? [],
        theses: localJournalRes.theses ?? [],
        notes: localJournalRes.notes ?? [],
        portfolioAlertRules: localAlertRulesRes.rules ?? [],
        screeners: localScreenersRes.screeners ?? [],
        userSettings: {
          costBasisMethod: (localCfg?.costBasisMethod as CostBasisMethod) || settingsRef.current.costBasisMethod,
          allowShortPositions: localCfg?.allowShortPositions ?? settingsRef.current.allowShortPositions,
          defaultBuyFeePct: Number(localCfg?.defaultBuyFeePct ?? settingsRef.current.defaultBuyFeePct),
          defaultSellFeePct: Number(localCfg?.defaultSellFeePct ?? settingsRef.current.defaultSellFeePct),
          dividendTaxPct: Number(localCfg?.dividendTaxPct ?? settingsRef.current.dividendTaxPct),
          riskMaxVolatilityPct: Number(localCfg?.riskMaxVolatilityPct ?? settingsRef.current.riskMaxVolatilityPct),
          riskMaxSingleStockPct: Number(localCfg?.riskMaxSingleStockPct ?? settingsRef.current.riskMaxSingleStockPct),
          riskMaxSectorPct: Number(localCfg?.riskMaxSectorPct ?? settingsRef.current.riskMaxSectorPct),
          riskMaxDrawdownPct: Number(localCfg?.riskMaxDrawdownPct ?? settingsRef.current.riskMaxDrawdownPct),
          theme: localSettingsRes?.preferences?.theme ?? themeRef.current,
          uiPreferences: mergedLocalUiPrefs,
        },
      });
      await Promise.all([
        refreshPortfolios(),
        refreshWatchlists(),
        refreshJournal(),
        refreshPortfolioAlerts(),
        refreshScreeners(),
      ]);
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      setCloudLastSyncedAt(new Date().toISOString());
      notify(
        'success',
        `Impor selesai: ${counts.portfolios} portofolio (${counts.transactions} tx), ${counts.watchlists} watchlist, ${counts.alertRules} alert rule, ${counts.screeners} screener, ${counts.theses} tesis, ${counts.notes} catatan.`
      );
    } catch (err) {
      const msg = await formatCloudErr(err);
      setCloudSyncStatus('error');
      setCloudSyncError(msg);
      notify('error', msg);
    }
  }, [
    apiFetch,
    refreshPortfolios,
    refreshWatchlists,
    refreshJournal,
    refreshPortfolioAlerts,
    refreshScreeners,
    notify,
  ]);

  const addTransaction: TerminalContextValue['addTransaction'] = useCallback(
    async (input) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          const matchedStock = input.symbol ? stocks.find((s) => s.symbol === input.symbol?.toUpperCase()) : null;
          await fsStore.addCloudTransaction(uid, {
            ...input,
            assetName: matchedStock?.name ?? null,
            sectorName: matchedStock?.sectorName ?? null,
          });
          await refreshPortfolios();
          notify('success', `Transaksi ${input.txType} ${input.symbol ?? ''} disimpan ke Firestore.`);
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch('/api/transactions', { method: 'POST', body: JSON.stringify(input) });
      await refreshPortfolios();
      notify('success', `Transaksi ${input.txType} ${input.symbol ?? ''} berhasil disimpan.`);
    },
    [apiFetch, refreshPortfolios, notify, stocks]
  );

  const deleteTransaction = useCallback(
    async (txId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        const ownerPort = rawCloudPortfolios.find((p) => p.transactions.some((tx) => tx.id === txId));
        if (!ownerPort) return;
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudTransaction(uid, ownerPort.id, txId);
          await refreshPortfolios();
          notify('success', 'Transaksi dihapus dari Firestore dan posisi direkonsiliasi ulang.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/transactions/${txId}`, { method: 'DELETE' });
      await refreshPortfolios();
      notify('success', 'Transaksi dihapus dan posisi direkonsiliasi ulang.');
    },
    [apiFetch, refreshPortfolios, notify, rawCloudPortfolios]
  );

  const createPortfolio: TerminalContextValue['createPortfolio'] = useCallback(
    async (input) => {
      const cleanName = input.name.trim();
      if (cleanName.length < 2) {
        const err = new Error('Nama portofolio minimal 2 karakter.');
        notify('error', err.message);
        throw err;
      }
      const cleanDesc = input.description?.trim() || undefined;
      const initialCash =
        input.initialCash && Number.isFinite(input.initialCash) && input.initialCash > 0
          ? input.initialCash
          : 0;

      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          const pid = await fsStore.createCloudPortfolio(uid, {
            name: cleanName,
            description: cleanDesc,
            strategyType: input.strategyType,
            costBasisMethod: input.costBasisMethod,
            isDefault: rawCloudPortfolios.length === 0,
            initialCash: initialCash > 0 ? initialCash : undefined,
          });
          await refreshPortfolios({ throwOnError: true });
          setActivePortfolioId(pid);
          notify('success', `Portofolio "${cleanName}" berhasil dibuat di Firestore.`);
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }

      try {
        const created = await apiFetch<{ id: string }>('/api/portfolios', {
          method: 'POST',
          body: JSON.stringify({
            name: cleanName,
            description: cleanDesc,
            strategyType: input.strategyType,
            costBasisMethod: input.costBasisMethod,
            initialCash: initialCash > 0 ? initialCash : undefined,
          }),
        });
        await refreshPortfolios({ throwOnError: true });
        setActivePortfolioId(created.id);
        notify('success', `Portofolio "${cleanName}" berhasil dibuat.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal membuat portofolio baru.';
        notify('error', msg);
        throw err;
      }
    },
    [apiFetch, refreshPortfolios, notify, rawCloudPortfolios.length]
  );

  const updatePortfolio: TerminalContextValue['updatePortfolio'] = useCallback(
    async (portfolioId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.updateCloudPortfolio(uid, portfolioId, patch);
          await refreshPortfolios({ throwOnError: true });
          notify('success', 'Portofolio diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      try {
        await apiFetch(`/api/portfolios/${portfolioId}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        await refreshPortfolios({ throwOnError: true });
        notify('success', 'Portofolio berhasil diperbarui.');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal memperbarui portofolio.';
        notify('error', msg);
        throw err;
      }
    },
    [apiFetch, refreshPortfolios, notify]
  );

  const deletePortfolio = useCallback(
    async (portfolioId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudPortfolio(uid, portfolioId);
          await refreshPortfolios({ throwOnError: true });
          notify('info', 'Portofolio berhasil dihapus dari Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      try {
        await apiFetch(`/api/portfolios/${portfolioId}`, { method: 'DELETE' });
        await refreshPortfolios({ throwOnError: true });
        notify('info', 'Portofolio berhasil dihapus.');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal menghapus portofolio.';
        notify('error', msg);
        throw err;
      }
    },
    [apiFetch, refreshPortfolios, notify]
  );

  const createBrokerAccount: TerminalContextValue['createBrokerAccount'] = useCallback(
    async (input) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.createCloudBrokerAccount(uid, input);
          await refreshPortfolios();
          notify('success', `Akun sekuritas ${input.brokerName} disimpan ke Firestore.`);
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch('/api/accounts', { method: 'POST', body: JSON.stringify(input) });
      await refreshPortfolios();
      notify('success', `Akun sekuritas ${input.brokerName} ditambahkan.`);
    },
    [apiFetch, refreshPortfolios, notify]
  );

  const savePortfolioTargets = useCallback(
    async (portfolioId: string, targets: Array<{ symbol: string; targetWeightPct: number }>) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.saveCloudPortfolioTargets(uid, portfolioId, targets);
          await refreshPortfolios();
          notify('success', 'Target bobot rebalancing disimpan ke Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/portfolios/${portfolioId}/targets`, {
        method: 'PUT',
        body: JSON.stringify({ targets }),
      });
      await refreshPortfolios();
      notify('success', 'Target bobot rebalancing diperbarui.');
    },
    [apiFetch, refreshPortfolios, notify]
  );

  const addWatchlistItem = useCallback(
    async (watchlistId: string, symbol: string, targetBuyPrice?: number, note?: string) => {
      const sym = symbol.toUpperCase();
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          let targetWid = watchlistId;
          if (!targetWid || !watchlists.some((w) => w.id === targetWid)) {
            targetWid = await fsStore.createCloudWatchlist(uid, { name: 'Daftar Pantauan Utama' });
          }
          const st = stocks.find((s) => s.symbol === sym);
          await fsStore.addCloudWatchlistItem(uid, targetWid, {
            symbol: sym,
            name: st?.name ?? sym,
            targetBuyPrice,
            note,
          });
          await refreshWatchlists();
          notify('success', `${sym} ditambahkan ke watchlist Firestore.`);
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/watchlists/${watchlistId}/items`, {
        method: 'POST',
        body: JSON.stringify({ symbol: sym, targetBuyPrice, note }),
      });
      await refreshWatchlists();
      notify('success', `${sym} ditambahkan ke watchlist.`);
    },
    [apiFetch, refreshWatchlists, notify, watchlists, stocks]
  );

  const updateWatchlistItem: TerminalContextValue['updateWatchlistItem'] = useCallback(
    async (watchlistId, itemId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.updateCloudWatchlistItem(uid, watchlistId, itemId, patch);
          await refreshWatchlists();
          notify('success', 'Item watchlist diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch(`/api/watchlists/${watchlistId}/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshWatchlists();
      notify('success', 'Item watchlist diperbarui.');
    },
    [apiFetch, refreshWatchlists, notify]
  );

  const removeWatchlistItem = useCallback(
    async (watchlistId: string, itemId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.removeCloudWatchlistItem(uid, watchlistId, itemId);
          await refreshWatchlists();
          notify('info', 'Item dihapus dari watchlist Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/watchlists/${watchlistId}/items/${itemId}`, { method: 'DELETE' });
      await refreshWatchlists();
      notify('info', 'Item dihapus dari watchlist.');
    },
    [apiFetch, refreshWatchlists, notify]
  );

  const createAlert = useCallback(
    async (symbol: string, conditionType: string, thresholdValue: number) => {
      const sym = symbol.toUpperCase();
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.createCloudAlert(uid, { symbol: sym, conditionType, thresholdValue });
          await refreshWatchlists();
          notify('success', `Alert harga ${sym} disimpan ke Firestore.`);
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch('/api/alerts', {
        method: 'POST',
        body: JSON.stringify({ symbol: sym, conditionType, thresholdValue }),
      });
      await refreshWatchlists();
      notify('success', `Alert harga ${sym} dibuat.`);
    },
    [apiFetch, refreshWatchlists, notify]
  );

  const updateAlert: TerminalContextValue['updateAlert'] = useCallback(
    async (alertId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.updateCloudAlert(uid, alertId, patch);
          await refreshWatchlists();
          notify('success', 'Alert diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch(`/api/alerts/${alertId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshWatchlists();
      notify('success', 'Alert berhasil diperbarui.');
    },
    [apiFetch, refreshWatchlists, notify]
  );

  const toggleAlert = useCallback(
    async (alertId: string, isActive: boolean) => {
      await updateAlert(alertId, { isActive });
    },
    [updateAlert]
  );

  const deleteAlert = useCallback(
    async (alertId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudAlert(uid, alertId);
          await refreshWatchlists();
          notify('info', 'Alert dihapus dari Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/alerts/${alertId}`, { method: 'DELETE' });
      await refreshWatchlists();
      notify('info', 'Alert dihapus.');
    },
    [apiFetch, refreshWatchlists, notify]
  );

  const createThesis: TerminalContextValue['createThesis'] = useCallback(
    async (input) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.createCloudThesis(uid, input);
          await refreshJournal();
          notify('success', 'Tesis investasi disimpan ke Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch('/api/journal/theses', { method: 'POST', body: JSON.stringify(input) });
      await refreshJournal();
      notify('success', 'Tesis investasi disimpan.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const updateThesis: TerminalContextValue['updateThesis'] = useCallback(
    async (thesisId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.updateCloudThesis(uid, thesisId, patch);
          await refreshJournal();
          notify('success', 'Tesis investasi diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch(`/api/journal/theses/${thesisId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshJournal();
      notify('success', 'Tesis investasi berhasil diperbarui.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const deleteThesis = useCallback(
    async (thesisId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudThesis(uid, thesisId);
          await refreshJournal();
          notify('info', 'Tesis investasi dihapus dari Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/journal/theses/${thesisId}`, { method: 'DELETE' });
      await refreshJournal();
      notify('info', 'Tesis investasi dihapus.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const createNote: TerminalContextValue['createNote'] = useCallback(
    async (input) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.createCloudNote(uid, input);
          await refreshJournal();
          notify('success', 'Catatan riset disimpan ke Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch('/api/journal/notes', { method: 'POST', body: JSON.stringify(input) });
      await refreshJournal();
      notify('success', 'Catatan riset disimpan.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const updateNote: TerminalContextValue['updateNote'] = useCallback(
    async (noteId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.updateCloudNote(uid, noteId, patch);
          await refreshJournal();
          notify('success', 'Catatan riset diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch(`/api/journal/notes/${noteId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshJournal();
      notify('success', 'Catatan riset berhasil diperbarui.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudNote(uid, noteId);
          await refreshJournal();
          notify('info', 'Catatan riset dihapus dari Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/journal/notes/${noteId}`, { method: 'DELETE' });
      await refreshJournal();
      notify('info', 'Catatan riset dihapus.');
    },
    [apiFetch, refreshJournal, notify]
  );

  const updateSettings = useCallback(
    async (patch: Partial<UserSettingsData>) => {
      const nextSettings: UserSettingsData = { ...settingsRef.current, ...patch };
      setSettings(nextSettings);
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.saveCloudUserSettings(uid, {
            ...nextSettings,
            theme: themeRef.current,
            uiPreferences: uiPrefsRef.current,
          });
          notify('success', 'Pengaturan disimpan ke Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      await apiFetch('/api/settings', { method: 'PATCH', body: JSON.stringify(patch) });
      notify('success', 'Pengaturan diperbarui.');
    },
    [apiFetch, notify]
  );

  const refreshWorkspaceSettingsAndState = useCallback(async () => {
    const storedTheme = readStorage<'dark' | 'light'>('wt_theme_v1', theme);
    if (storedTheme === 'dark' || storedTheme === 'light') {
      setTheme(storedTheme);
    }
    const rawUsers = readStorage<unknown>(WORKSPACE_USERS_STORAGE_KEY, null);
    const rawActiveId = readStorage<unknown>(ACTIVE_WORKSPACE_USER_STORAGE_KEY, null);
    if (rawUsers) {
      const { users } = normalizeWorkspaceUsersList(rawUsers, rawActiveId);
      setWorkspaceUsers(users);
    }
    const currentUserId = activeUserRef.current.id;
    const savedPortId = readStorage<string>(`wt_active_portfolio_${currentUserId}`, '');
    if (savedPortId) setActivePortfolioId(savedPortId);
    setUiPreferences(normalizeUiPreferences(readStorage(`wt_ui_prefs_${currentUserId}`, null)));
    setLocalSystemNotifications(
      readStorage<PortfolioNotificationEvent[]>(`wt_local_notifs_${currentUserId}`, [])
    );

    const uid = cloudUidRef.current;
    if (uid) {
      try {
        const fsStore = await getFirestoreStore();
        const cloudCfg = await fsStore.fetchCloudUserSettings(uid);
        if (cloudCfg) {
          setSettings({
            costBasisMethod: cloudCfg.costBasisMethod,
            allowShortPositions: cloudCfg.allowShortPositions,
            defaultBuyFeePct: cloudCfg.defaultBuyFeePct,
            defaultSellFeePct: cloudCfg.defaultSellFeePct,
            dividendTaxPct: cloudCfg.dividendTaxPct,
            riskMaxVolatilityPct: cloudCfg.riskMaxVolatilityPct,
            riskMaxSingleStockPct: cloudCfg.riskMaxSingleStockPct,
            riskMaxSectorPct: cloudCfg.riskMaxSectorPct,
            riskMaxDrawdownPct: cloudCfg.riskMaxDrawdownPct,
          });
          setTheme(cloudCfg.theme);
          if (cloudCfg.uiPreferences) {
            setUiPreferences(normalizeUiPreferences(cloudCfg.uiPreferences));
          }
        }
      } catch {
        // ignore transient errors on settings refresh
      }
      return;
    }

    try {
      const res = await apiFetch<{
        settings?: Record<string, unknown>;
        preferences?: {
          theme?: 'dark' | 'light';
          dashboardLayout?: Record<string, unknown>;
          technicalConfigs?: Record<string, unknown>;
        };
      }>('/api/settings');
      if (res.settings) {
        setSettings({
          costBasisMethod: (res.settings.costBasisMethod as CostBasisMethod) || 'AVG_COST',
          allowShortPositions: Boolean(res.settings.allowShortPositions),
          defaultBuyFeePct: Number(res.settings.defaultBuyFeePct ?? 0.0015),
          defaultSellFeePct: Number(res.settings.defaultSellFeePct ?? 0.0025),
          dividendTaxPct: Number(res.settings.dividendTaxPct ?? 0.1),
          riskMaxVolatilityPct: Number(res.settings.riskMaxVolatilityPct ?? 25),
          riskMaxSingleStockPct: Number(res.settings.riskMaxSingleStockPct ?? 25),
          riskMaxSectorPct: Number(res.settings.riskMaxSectorPct ?? 40),
          riskMaxDrawdownPct: Number(res.settings.riskMaxDrawdownPct ?? 20),
        });
      }
      if (res.preferences?.theme === 'dark' || res.preferences?.theme === 'light') {
        setTheme(res.preferences.theme);
      }
      if (res.preferences?.dashboardLayout || res.preferences?.technicalConfigs) {
        const layout = res.preferences.dashboardLayout ?? {};
        const tech = res.preferences.technicalConfigs ?? {};
        if (Object.keys(layout).length > 0 || Object.keys(tech).length > 0) {
          setUiPreferences(
            normalizeUiPreferences({
              ...layout,
              ...(tech.charts ? { charts: tech.charts } : {}),
            })
          );
        }
      }
    } catch {
      // ignore settings refresh errors
    }
  }, [apiFetch, theme]);

  const dispatchCloudTriggeredAlerts = useCallback(
    (triggered: PortfolioNotificationEvent[]) => {
      if (triggered.length === 0) return;
      setLocalSystemNotifications((prev) => [...triggered, ...prev].slice(0, 80));
      const prefs = uiPrefsRef.current;
      let playedSound = false;
      for (const n of triggered) {
        if (!seenNotifIdsRef.current.has(n.id)) {
          seenNotifIdsRef.current.add(n.id);
          const cat = inferNotificationCategory(n);
          if (!isCategoryAllowed(cat, prefs)) continue;
          notify(n.severity === 'positive' ? 'success' : 'error', `${n.title}: ${n.message}`);
          if (prefs.notifications.sound && !playedSound) {
            playedSound = true;
            playNotificationChime();
          }
          if (prefs.notifications.desktop) {
            void triggerBrowserNotification(n.title, n.message, n.actionRoute);
          }
        }
      }
    },
    [notify, isCategoryAllowed]
  );

  const evaluateCloudRulesNow = useCallback(
    async (uid: string, rulesToEval: PortfolioAlertRule[], portfolioId?: string): Promise<PortfolioNotificationEvent[]> => {
      const priceMap: Record<string, number> = {};
      for (const s of stocksRef.current) {
        priceMap[s.symbol] = s.close;
      }
      const targetPorts = portfolioId
        ? rawCloudPortfoliosRef.current.filter((p) => p.id === portfolioId)
        : rawCloudPortfoliosRef.current;

      const allNotifs: PortfolioNotificationEvent[] = [];
      const allTriggeredIds: string[] = [];
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      for (const port of targetPorts) {
        const portRules = rulesToEval.filter((r) => r.portfolioId === port.id);
        if (portRules.length === 0) continue;
        const summary = reconcilePortfolioLedger(
          port.transactions,
          priceMap,
          port.costBasisMethod,
          settingsRef.current.allowShortPositions
        );
        const snapshots: HoldingAlertSnapshot[] = summary.holdings.map((h) => ({
          symbol: h.symbol,
          assetName: h.assetName,
          units: h.units,
          avgCost: h.avgCost,
          marketPrice: h.marketPrice,
          unrealizedPnl: h.unrealizedPnl,
          unrealizedPnlPct: h.unrealizedPnlPct,
        }));
        const res = evaluatePortfolioAlertRules(
          portRules,
          snapshots,
          nowMs,
          () => `local-par-${nowMs}-${Math.random().toString(36).slice(2, 7)}`
        );
        if (res.notifications.length > 0) {
          allNotifs.push(...res.notifications);
          allTriggeredIds.push(...res.triggeredRuleIds);
        }
      }

      if (allTriggeredIds.length > 0) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.markCloudPortfolioAlertRulesTriggered(uid, allTriggeredIds, nowIso);
        } catch {
          // still emit local notification even if timestamp mark encounters transient issue
        }
        const triggeredSet = new Set(allTriggeredIds);
        setDbPortfolioAlertRules((prev) =>
          prev.map((r) =>
            triggeredSet.has(r.id) ? { ...r, lastTriggeredAt: nowIso, lastEvaluatedAt: nowIso } : r
          )
        );
        dispatchCloudTriggeredAlerts(allNotifs);
      }

      return allNotifs;
    },
    [dispatchCloudTriggeredAlerts]
  );

  const createPortfolioAlertRule: TerminalContextValue['createPortfolioAlertRule'] = useCallback(
    async (input) => {
      const cleanSymbol = input.symbol.trim().toUpperCase();
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          const created = await fsStore.createCloudPortfolioAlertRule(uid, {
            ...input,
            symbol: cleanSymbol,
          });
          setDbPortfolioAlertRules((prev) => [created, ...prev]);
          const triggered = await evaluateCloudRulesNow(uid, [created], input.portfolioId);
          if (triggered.length === 0) {
            notify('success', `Aturan alert ${cleanSymbol} disimpan ke Firestore.`);
          }
          return created;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      const res = await apiFetch<{
        rule: PortfolioAlertRule;
        triggeredNotifications: PortfolioNotificationEvent[];
      }>('/api/portfolio-alerts', {
        method: 'POST',
        body: JSON.stringify({
          ...input,
          symbol: cleanSymbol,
        }),
      });
      await refreshPortfolioAlerts();
      if (res.triggeredNotifications?.length) {
        ingestTriggeredNotifications(res.triggeredNotifications);
      } else {
        notify('success', `Aturan alert ${cleanSymbol} diaktifkan.`);
      }
      return res.rule;
    },
    [apiFetch, refreshPortfolioAlerts, ingestTriggeredNotifications, evaluateCloudRulesNow, notify]
  );

  const updatePortfolioAlertRule: TerminalContextValue['updatePortfolioAlertRule'] = useCallback(
    async (ruleId, patch) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          const shouldResetTrigger =
            patch.resetTrigger === true || patch.thresholdValue !== undefined || patch.isActive === true;
          await fsStore.updateCloudPortfolioAlertRule(uid, ruleId, {
            ...patch,
            resetTrigger: shouldResetTrigger,
          });
          const refreshedRules = await fsStore.fetchCloudPortfolioAlertRules(uid);
          setDbPortfolioAlertRules(refreshedRules);
          const updatedRule = refreshedRules.find((r) => r.id === ruleId);
          if (updatedRule && updatedRule.isActive) {
            await evaluateCloudRulesNow(uid, [updatedRule], updatedRule.portfolioId);
          }
          notify('info', 'Status aturan alert diperbarui di Firestore.');
          return;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      const res = await apiFetch<{
        rule: PortfolioAlertRule;
        triggeredNotifications: PortfolioNotificationEvent[];
      }>(`/api/portfolio-alerts/${ruleId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshPortfolioAlerts();
      if (res.triggeredNotifications?.length) {
        ingestTriggeredNotifications(res.triggeredNotifications);
      }
      notify('info', 'Status aturan alert diperbarui.');
    },
    [apiFetch, refreshPortfolioAlerts, ingestTriggeredNotifications, evaluateCloudRulesNow, notify]
  );

  const deletePortfolioAlertRule = useCallback(
    async (ruleId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudPortfolioAlertRule(uid, ruleId);
          setDbPortfolioAlertRules((prev) => prev.filter((r) => r.id !== ruleId));
          notify('info', 'Aturan alert dihapus dari Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/portfolio-alerts/${ruleId}`, { method: 'DELETE' });
      await refreshPortfolioAlerts();
      notify('info', 'Aturan alert dihapus.');
    },
    [apiFetch, refreshPortfolioAlerts, notify]
  );

  const evaluatePortfolioAlertsNow = useCallback(
    async (portfolioId?: string): Promise<number> => {
      const uid = cloudUidRef.current;
      if (uid) {
        const triggered = await evaluateCloudRulesNow(uid, alertRulesRef.current, portfolioId);
        if (triggered.length === 0) {
          notify('info', 'Evaluasi selesai: belum ada posisi yang melewati ambang batas.');
        }
        return triggered.length;
      }
      const res = await apiFetch<{ notifications: PortfolioNotificationEvent[] }>('/api/portfolio-alerts/evaluate', {
        method: 'POST',
        body: JSON.stringify({ portfolioId }),
      });
      await refreshPortfolioAlerts();
      if (res.notifications?.length) {
        ingestTriggeredNotifications(res.notifications);
      } else {
        notify('info', 'Evaluasi selesai: belum ada posisi yang melewati ambang batas.');
      }
      return res.notifications?.length ?? 0;
    },
    [apiFetch, refreshPortfolioAlerts, ingestTriggeredNotifications, evaluateCloudRulesNow, notify]
  );

  const createScreener: TerminalContextValue['createScreener'] = useCallback(
    async (input) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          const created = await fsStore.createCloudScreener(uid, input);
          await refreshScreeners();
          notify('success', `Screener "${created.name}" disimpan ke Firestore.`);
          return created;
        } catch (err) {
          const msg = await formatCloudErr(err);
          notify('error', msg);
          throw new Error(msg);
        }
      }
      const created = await apiFetch<SavedScreenerRecord>('/api/screeners', {
        method: 'POST',
        body: JSON.stringify({
          name: input.name,
          description: input.description ?? undefined,
          logicOperator: input.logicOperator,
          conditions: input.conditions,
          customFormula: input.customFormula ?? undefined,
        }),
      });
      await refreshScreeners();
      notify('success', `Konfigurasi screener "${input.name}" disimpan.`);
      return created;
    },
    [apiFetch, refreshScreeners, notify]
  );

  const deleteScreener = useCallback(
    async (screenerId: string) => {
      const uid = cloudUidRef.current;
      if (uid) {
        try {
          const fsStore = await getFirestoreStore();
          await fsStore.deleteCloudScreener(uid, screenerId);
          setScreeners((prev) => prev.filter((s) => s.id !== screenerId));
          notify('info', 'Screener dihapus dari Firestore.');
          return;
        } catch (err) {
          notify('error', await formatCloudErr(err));
          return;
        }
      }
      await apiFetch(`/api/screeners/${screenerId}`, { method: 'DELETE' });
      setScreeners((prev) => prev.filter((s) => s.id !== screenerId));
      notify('info', 'Screener dihapus.');
    },
    [apiFetch, notify]
  );

  const updateUiPreferences = useCallback(
    async (
      updater:
        | Partial<TerminalUiPreferences>
        | ((prev: TerminalUiPreferences) => TerminalUiPreferences)
    ) => {
      let computed: TerminalUiPreferences = uiPrefsRef.current;
      setUiPreferences((prev) => {
        const nextRaw =
          typeof updater === 'function'
            ? updater(prev)
            : {
                ...prev,
                ...updater,
                interface: { ...prev.interface, ...(updater.interface ?? {}) },
                dashboard: { ...prev.dashboard, ...(updater.dashboard ?? {}) },
                charts: { ...prev.charts, ...(updater.charts ?? {}) },
                notifications: { ...prev.notifications, ...(updater.notifications ?? {}) },
              };
        computed = normalizeUiPreferences(nextRaw);
        uiPrefsRef.current = computed;
        return computed;
      });

      const uid = cloudUidRef.current;
      if (uid) {
        if (uiPrefSyncTimerRef.current !== null) {
          window.clearTimeout(uiPrefSyncTimerRef.current);
        }
        uiPrefSyncTimerRef.current = window.setTimeout(() => {
          uiPrefSyncTimerRef.current = null;
          void getFirestoreStore()
            .then((fsStore) =>
              fsStore.saveCloudUserSettings(uid, {
                ...settingsRef.current,
                theme: themeRef.current,
                uiPreferences: uiPrefsRef.current,
              })
            )
            .catch(() => {
              // Keep local preference active if transient network error
            });
        }, 550);
        return;
      }

      try {
        await apiFetch('/api/settings', {
          method: 'PATCH',
          body: JSON.stringify({
            dashboardLayout: {
              interface: computed.interface,
              dashboard: computed.dashboard,
              notifications: computed.notifications,
            },
            technicalConfigs: {
              charts: computed.charts,
            },
          }),
        });
      } catch {
        // Keep local preference active even if network sync temporarily fails
      }
    },
    [apiFetch]
  );

  const applyDashboardWorkspacePreset = useCallback(
    async (presetId: DashboardPresetId) => {
      await updateUiPreferences((prev) => applyDashboardPreset(prev, presetId));
    },
    [updateUiPreferences]
  );

  const resetUiPreferences = useCallback(async () => {
    await updateUiPreferences(() => normalizeUiPreferences(DEFAULT_UI_PREFERENCES));
    notify('info', 'Preferensi tampilan & tata letak dasbor dikembalikan ke standar.');
  }, [updateUiPreferences, notify]);

  const pushSystemNotification = useCallback(
    (input: {
      category: NotificationCategory;
      priority?: NotificationPriority;
      severity?: 'warning' | 'positive';
      symbol?: string;
      title: string;
      message: string;
      actionRoute?: string;
    }) => {
      const nowIso = new Date().toISOString();
      const evt: PortfolioNotificationEvent = {
        id: `local-${input.category.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        portfolioId: activePortfolioId || 'system',
        ruleId: `${input.category.toLowerCase()}-manual`,
        symbol: (input.symbol || 'SYSTEM').toUpperCase(),
        direction: input.severity === 'positive' ? 'TARGET_PROFIT_ABOVE' : 'DROP_BELOW',
        metric: 'PRICE',
        thresholdValue: 0,
        observedPrice: 0,
        observedPnlPct: null,
        severity: input.severity ?? 'positive',
        category: input.category,
        priority: input.priority ?? 'MEDIUM',
        actionRoute: input.actionRoute,
        title: input.title,
        message: input.message,
        isRead: false,
        readAt: null,
        triggeredAt: nowIso,
      };
      setLocalSystemNotifications((prev) => [evt, ...prev].slice(0, 80));
      const prefs = uiPrefsRef.current;
      if (isCategoryAllowed(input.category, prefs)) {
        if (prefs.notifications.sound) playNotificationChime();
        if (prefs.notifications.desktop) {
          void triggerBrowserNotification(evt.title, evt.message, evt.actionRoute);
        }
      }
    },
    [activePortfolioId, isCategoryAllowed]
  );

  // Smart market / technical / portfolio alert evaluation loop with cooldown deduplication
  useEffect(() => {
    if (authLoading || stocks.length === 0 || !activePortfolio) return;
    if (!uiPreferences.notifications.enabled) return;

    const cooldownStorageKey = `wt_smart_cooldown_${workspaceUser.id}`;
    const cooldownMemory = readStorage<Record<string, number>>(cooldownStorageKey, {});
    const watchlistSymbols = watchlists.flatMap((w) => w.items.map((it) => it.symbol));

    const { events, updatedCooldownMemory } = evaluateSmartTerminalSignals({
      portfolioId: activePortfolio.id,
      holdings: activePortfolio.summary.holdings.map((h) => ({
        symbol: h.symbol,
        weightPct: h.weightPct,
        marketPrice: h.marketPrice ?? 0,
        unrealizedPnlPct: h.unrealizedPnlPct,
      })),
      targets: activePortfolio.targets,
      riskMaxSingleStockPct: settings.riskMaxSingleStockPct,
      stocks,
      watchlistSymbols,
      cooldownMemory,
    });

    if (events.length > 0) {
      writeStorage(cooldownStorageKey, updatedCooldownMemory);
      const allowedEvents = events.filter((ev) =>
        isCategoryAllowed(ev.category ?? 'SYSTEM', uiPrefsRef.current)
      );
      if (allowedEvents.length > 0) {
        setLocalSystemNotifications((prev) => [...allowedEvents, ...prev].slice(0, 80));
        if (uiPrefsRef.current.notifications.sound) playNotificationChime();
        if (uiPrefsRef.current.notifications.desktop) {
          void triggerBrowserNotification(
            allowedEvents[0].title,
            allowedEvents[0].message,
            allowedEvents[0].actionRoute
          );
        }
      }
    }
  }, [
    authLoading,
    stocks,
    activePortfolio,
    watchlists,
    settings.riskMaxSingleStockPct,
    workspaceUser.id,
    uiPreferences.notifications.enabled,
    isCategoryAllowed,
  ]);

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      const readAt = new Date().toISOString();
      if (notificationId.startsWith('local-') || notificationId.startsWith('smart-')) {
        setLocalSystemNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, isRead: true, readAt } : n))
        );
        return;
      }
      setDbPortfolioNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true, readAt } : n))
      );
      await apiFetch(`/api/portfolio-notifications/${notificationId}/read`, { method: 'PATCH' });
    },
    [apiFetch]
  );

  const markAllNotificationsRead = useCallback(
    async (portfolioId?: string) => {
      const readAt = new Date().toISOString();
      setLocalSystemNotifications((prev) =>
        prev.map((n) => (!portfolioId || n.portfolioId === portfolioId ? { ...n, isRead: true, readAt } : n))
      );
      setDbPortfolioNotifications((prev) =>
        prev.map((n) => (!portfolioId || n.portfolioId === portfolioId ? { ...n, isRead: true, readAt } : n))
      );
      if (!cloudUidRef.current) {
        await apiFetch('/api/portfolio-notifications/read-all', {
          method: 'POST',
          body: JSON.stringify({ portfolioId }),
        });
      }
      notify('info', 'Semua notifikasi ditandai sudah dibaca.');
    },
    [apiFetch, notify]
  );

  const deletePortfolioNotification = useCallback(
    async (notificationId: string) => {
      if (notificationId.startsWith('local-') || notificationId.startsWith('smart-')) {
        setLocalSystemNotifications((prev) => prev.filter((n) => n.id !== notificationId));
        return;
      }
      setDbPortfolioNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      await apiFetch(`/api/portfolio-notifications/${notificationId}`, { method: 'DELETE' });
    },
    [apiFetch]
  );

  const portfolioAlertRules = dbPortfolioAlertRules;
  const portfolioNotifications = useMemo(
    () =>
      [...dbPortfolioNotifications, ...localSystemNotifications].sort(
        (a, b) => new Date(b.triggeredAt).getTime() - new Date(a.triggeredAt).getTime()
      ),
    [dbPortfolioNotifications, localSystemNotifications]
  );
  const unreadNotificationCount = useMemo(
    () => portfolioNotifications.filter((n) => !n.isRead).length,
    [portfolioNotifications]
  );

  useEffect(() => {
    setOfflineVault(readOfflineVaultMetadata(workspaceUser.id));
  }, [workspaceUser.id]);

  const syncOfflineVaultNow = useCallback(
    async (opts?: { silent?: boolean }) => {
      setOfflineSyncing(true);
      try {
        const meta = await saveEncryptedOfflineVault(workspaceUser.id, {
          activePortfolioId,
          portfolios,
          watchlists,
          alerts,
          theses,
          notes,
        });
        setOfflineVault(meta);
        if (!opts?.silent) {
          notify(
            'success',
            `Brankas offline terenkripsi (${meta.algorithm}) tersinkronisasi: ${meta.portfolioCount} portofolio, ${meta.transactionCount} transaksi.`
          );
        }
      } catch (err) {
        if (!opts?.silent) {
          notify(
            'error',
            err instanceof Error ? err.message : 'Gagal mengenkripsi brankas offline portofolio.'
          );
        }
      } finally {
        setOfflineSyncing(false);
      }
    },
    [workspaceUser.id, activePortfolioId, portfolios, watchlists, alerts, theses, notes, notify]
  );

  const downloadEncryptedOfflineBackup = useCallback(() => {
    const raw = exportEncryptedVaultEnvelope(workspaceUser.id);
    if (!raw) {
      notify('error', 'Brankas offline belum tersedia. Sinkronkan portofolio terlebih dahulu.');
      return;
    }
    try {
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `wealthrio-vault-${workspaceUser.id}-${dateStr}.wtvault.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('success', 'Cadangan brankas terenkripsi (.wtvault.json) berhasil diunduh.');
    } catch {
      notify('error', 'Gagal mengunduh file cadangan brankas offline.');
    }
  }, [workspaceUser.id, notify]);

  const setOfflineVaultPassphrase = useCallback(
    async (passphrase: string | null) => {
      const clean = passphrase?.trim() || null;
      if (clean && clean.length < 6) {
        const err = new Error('Kata sandi brankas minimal 6 karakter.');
        notify('error', err.message);
        throw err;
      }
      setSessionVaultPassphrase(workspaceUser.id, clean);
      setOfflineSyncing(true);
      try {
        const meta = await saveEncryptedOfflineVault(workspaceUser.id, {
          activePortfolioId,
          portfolios,
          watchlists,
          alerts,
          theses,
          notes,
        });
        setOfflineVault(meta);
        notify(
          'success',
          clean
            ? 'Sandi brankas PBKDF2-SHA256 aktif. Seluruh cadangan offline sekarang terkunci kata sandi.'
            : 'Kunci kata sandi dinonaktifkan; brankas kembali menggunakan kunci perangkat AES-GCM-256.'
        );
      } finally {
        setOfflineSyncing(false);
      }
    },
    [workspaceUser.id, activePortfolioId, portfolios, watchlists, alerts, theses, notes, notify]
  );

  const unlockOfflineVaultPassphrase = useCallback(
    async (passphrase: string): Promise<boolean> => {
      const clean = passphrase.trim();
      if (!clean) {
        notify('error', 'Masukkan kata sandi brankas offline.');
        return false;
      }
      const ok = await verifyStoredVaultPassphrase(workspaceUser.id, clean);
      if (!ok) {
        notify('error', 'Kata sandi brankas salah.');
        return false;
      }
      const meta = await saveEncryptedOfflineVault(workspaceUser.id, {
        activePortfolioId,
        portfolios,
        watchlists,
        alerts,
        theses,
        notes,
      });
      setOfflineVault(meta);
      notify('success', 'Brankas offline berhasil dibuka dan disinkronkan.');
      return true;
    },
    [workspaceUser.id, activePortfolioId, portfolios, watchlists, alerts, theses, notes, notify]
  );

  const inspectOfflineVaultBackup = useCallback(
    (rawJson: string): VaultBackupInspection => parseVaultEnvelopeInspection(rawJson),
    []
  );

  const restoreOfflineVaultFromFile = useCallback(
    async (rawJson: string, passphrase?: string) => {
      const snapshot = await decryptOfflineVaultFile(rawJson, passphrase);
      if (passphrase?.trim()) {
        setSessionVaultPassphrase(workspaceUser.id, passphrase.trim());
      }

      const uid = cloudUidRef.current;
      const fsStore = uid ? await getFirestoreStore() : null;

      let portfoliosRestored = 0;
      let transactionsRestored = 0;
      let watchlistsRestored = 0;
      let thesesRestored = 0;
      let notesRestored = 0;

      // 1. Restore portfolios & transactions idempotently
      const existingByName = new Map(portfolios.map((p) => [p.name.trim().toLowerCase(), p]));
      const backupPortfolios = Array.isArray(snapshot.portfolios)
        ? (snapshot.portfolios as Array<Partial<PortfolioRecord>>)
        : [];

      let lastRestoredPortfolioId: string | null = null;
      for (const bp of backupPortfolios) {
        const cleanName = String(bp?.name ?? '').trim();
        if (!cleanName) continue;

        const matched = existingByName.get(cleanName.toLowerCase());
        let targetPid = matched?.id ?? '';

        if (!targetPid) {
          if (uid && fsStore) {
            targetPid = await fsStore.createCloudPortfolio(uid, {
              name: cleanName,
              description: bp.description ?? undefined,
              strategyType: bp.strategyType || 'CORE_VALUE',
              costBasisMethod: bp.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
            });
          } else {
            const created = await apiFetch<{ id: string }>('/api/portfolios', {
              method: 'POST',
              body: JSON.stringify({
                name: cleanName,
                description: bp.description ?? undefined,
                strategyType: bp.strategyType || 'CORE_VALUE',
                costBasisMethod: bp.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
              }),
            });
            targetPid = created.id;
          }
          portfoliosRestored++;
        }

        lastRestoredPortfolioId = targetPid;

        const existingTxKeys = new Set(
          (matched?.transactions ?? []).map(
            (t) =>
              `${t.txType}|${(t.symbol ?? '').toUpperCase()}|${String(t.txDate).slice(0, 10)}|${Number(t.units)}|${Number(t.price)}`
          )
        );

        const sortedTxs = [...(Array.isArray(bp.transactions) ? bp.transactions : [])].sort((a, b) =>
          String(a.txDate).localeCompare(String(b.txDate))
        );

        for (const tx of sortedTxs) {
          const txKey = `${tx.txType}|${(tx.symbol ?? '').toUpperCase()}|${String(tx.txDate).slice(0, 10)}|${Number(tx.units)}|${Number(tx.price)}`;
          if (existingTxKeys.has(txKey)) continue;
          existingTxKeys.add(txKey);

          const sym = tx.symbol ? String(tx.symbol).toUpperCase() : null;
          if (uid && fsStore) {
            const matchedStock = sym ? stocks.find((s) => s.symbol === sym) : null;
            await fsStore.addCloudTransaction(uid, {
              portfolioId: targetPid,
              symbol: sym,
              txType: tx.txType,
              txDate: String(tx.txDate).slice(0, 10),
              units: Number(tx.units),
              price: Number(tx.price),
              feeAmount: Number(tx.feeAmount ?? 0),
              taxAmount: Number(tx.taxAmount ?? 0),
              splitRatio: tx.splitRatio ?? null,
              notes: tx.notes ?? null,
              assetName: tx.assetName ?? matchedStock?.name ?? null,
              sectorName: tx.sectorName ?? matchedStock?.sectorName ?? null,
            });
          } else {
            await apiFetch('/api/transactions', {
              method: 'POST',
              body: JSON.stringify({
                portfolioId: targetPid,
                symbol: sym,
                txType: tx.txType,
                txDate: String(tx.txDate).slice(0, 10),
                units: Number(tx.units),
                price: Number(tx.price),
                feeAmount: Number(tx.feeAmount ?? 0),
                taxAmount: Number(tx.taxAmount ?? 0),
                splitRatio: tx.splitRatio ?? null,
                notes: tx.notes ?? null,
              }),
            });
          }
          transactionsRestored++;
        }

        if (Array.isArray(bp.targets) && bp.targets.length > 0 && targetPid) {
          if (uid && fsStore) {
            await fsStore.saveCloudPortfolioTargets(uid, targetPid, bp.targets);
          } else {
            await apiFetch(`/api/portfolios/${targetPid}/targets`, {
              method: 'PUT',
              body: JSON.stringify({ targets: bp.targets }),
            });
          }
        }
      }

      // 2. Restore watchlist symbols
      const backupWatchlists = Array.isArray(snapshot.watchlists)
        ? (snapshot.watchlists as Array<{ name?: string; items?: Array<{ symbol?: string; targetBuyPrice?: number | null; note?: string | null }> }>)
        : [];
      const primaryWatchlist = watchlists[0];
      const existingWlSymbols = new Set(
        watchlists.flatMap((w) => w.items.map((it) => it.symbol.toUpperCase()))
      );
      let targetWatchlistId = primaryWatchlist?.id ?? '';

      for (const bw of backupWatchlists) {
        const items = Array.isArray(bw.items) ? bw.items : [];
        for (const item of items) {
          const sym = String(item.symbol ?? '').trim().toUpperCase();
          if (!sym || existingWlSymbols.has(sym)) continue;
          existingWlSymbols.add(sym);

          if (uid && fsStore) {
            if (!targetWatchlistId) {
              targetWatchlistId = await fsStore.createCloudWatchlist(uid, {
                name: bw.name || 'Daftar Pantauan Utama',
              });
            }
            const st = stocks.find((s) => s.symbol === sym);
            await fsStore.addCloudWatchlistItem(uid, targetWatchlistId, {
              symbol: sym,
              name: st?.name ?? sym,
              targetBuyPrice: item.targetBuyPrice ?? undefined,
              note: item.note ?? undefined,
            });
            watchlistsRestored++;
          } else if (targetWatchlistId) {
            await apiFetch(`/api/watchlists/${targetWatchlistId}/items`, {
              method: 'POST',
              body: JSON.stringify({
                symbol: sym,
                targetBuyPrice: item.targetBuyPrice ?? undefined,
                note: item.note ?? undefined,
              }),
            });
            watchlistsRestored++;
          }
        }
      }

      // 3. Restore investment theses
      const existingThesisKeys = new Set(
        theses.map((t) => `${(t.symbol ?? '').toUpperCase()}|${t.title.trim().toLowerCase()}`)
      );
      const backupTheses = Array.isArray(snapshot.theses)
        ? (snapshot.theses as Array<Omit<ThesisRecord, 'id' | 'status' | 'createdAt'>>)
        : [];
      for (const th of backupTheses) {
        if (!th?.title) continue;
        const tKey = `${(th.symbol ?? '').toUpperCase()}|${th.title.trim().toLowerCase()}`;
        if (existingThesisKeys.has(tKey)) continue;
        existingThesisKeys.add(tKey);
        if (uid && fsStore) {
          await fsStore.createCloudThesis(uid, th);
        } else {
          await apiFetch('/api/journal/theses', { method: 'POST', body: JSON.stringify(th) });
        }
        thesesRestored++;
      }

      // 4. Restore research notes
      const existingNoteKeys = new Set(
        notes.map((n) => `${(n.symbol ?? '').toUpperCase()}|${n.title.trim().toLowerCase()}`)
      );
      const backupNotes = Array.isArray(snapshot.notes)
        ? (snapshot.notes as Array<{ symbol?: string | null; title?: string; category?: string; content?: string; tags?: string[] }>)
        : [];
      for (const nt of backupNotes) {
        if (!nt?.title || !nt?.content) continue;
        const nKey = `${(nt.symbol ?? '').toUpperCase()}|${nt.title.trim().toLowerCase()}`;
        if (existingNoteKeys.has(nKey)) continue;
        existingNoteKeys.add(nKey);
        const payload = {
          symbol: nt.symbol ?? null,
          title: nt.title,
          category: nt.category || 'RISET',
          content: nt.content,
          tags: Array.isArray(nt.tags) ? nt.tags : [],
        };
        if (uid && fsStore) {
          await fsStore.createCloudNote(uid, payload);
        } else {
          await apiFetch('/api/journal/notes', { method: 'POST', body: JSON.stringify(payload) });
        }
        notesRestored++;
      }

      await Promise.all([refreshPortfolios(), refreshWatchlists(), refreshJournal()]);
      if (lastRestoredPortfolioId) {
        setActivePortfolioId(lastRestoredPortfolioId);
      }

      notify(
        'success',
        `Pemulihan vault selesai: ${portfoliosRestored} portofolio baru, ${transactionsRestored} transaksi, ${watchlistsRestored} watchlist, ${thesesRestored + notesRestored} riset.`
      );

      return {
        portfoliosRestored,
        transactionsRestored,
        watchlistsRestored,
        thesesRestored,
        notesRestored,
      };
    },
    [
      workspaceUser.id,
      portfolios,
      watchlists,
      theses,
      notes,
      stocks,
      apiFetch,
      refreshPortfolios,
      refreshWatchlists,
      refreshJournal,
      notify,
    ]
  );

  // Automatic debounced AES-GCM-256 encrypted offline sync whenever portfolio/workspace state updates
  useEffect(() => {
    if (!canLoadWorkspaceData || !cloudAuthReady || authLoading) return;
    const hasWorkspaceContent =
      portfolios.length > 0 ||
      watchlists.length > 0 ||
      theses.length > 0 ||
      notes.length > 0;
    const existingMeta = readOfflineVaultMetadata(workspaceUser.id);
    if (!hasWorkspaceContent && existingMeta.portfolioCount > 0) {
      return;
    }
    if (offlineSyncTimerRef.current !== null) {
      window.clearTimeout(offlineSyncTimerRef.current);
    }
    offlineSyncTimerRef.current = window.setTimeout(() => {
      offlineSyncTimerRef.current = null;
      void syncOfflineVaultNow({ silent: true });
    }, 650);

    return () => {
      if (offlineSyncTimerRef.current !== null) {
        window.clearTimeout(offlineSyncTimerRef.current);
        offlineSyncTimerRef.current = null;
      }
    };
  }, [
    canLoadWorkspaceData,
    cloudAuthReady,
    authLoading,
    workspaceUser.id,
    activePortfolioId,
    portfolios,
    watchlists,
    alerts,
    theses,
    notes,
    syncOfflineVaultNow,
  ]);

  return (
    <TerminalContext.Provider
      value={{
        theme,
        toggleTheme,
        workspaceUser,
        workspaceUsers,
        switchWorkspaceUser,
        createWorkspaceUser,
        renameWorkspaceUser,
        deleteWorkspaceUser,
        isAuthenticated: true,
        authLoading,
        cloudUser,
        cloudAuthReady,
        cloudSyncEnabled,
        cloudSyncStatus,
        cloudSyncError,
        cloudLastSyncedAt,
        signInToCloud,
        signOutFromCloud,
        importLocalToCloud,
        refreshCloudData,
        apiFetch,
        stocks,
        overview,
        marketLoading,
        syncingLive,
        lastSyncedAt,
        refreshMarket,
        syncLiveMarket,
        portfolios,
        activePortfolioId,
        setActivePortfolioId,
        activePortfolio,
        refreshPortfolios,
        addTransaction,
        deleteTransaction,
        createPortfolio,
        updatePortfolio,
        deletePortfolio,
        createBrokerAccount,
        savePortfolioTargets,
        watchlists,
        alerts,
        refreshWatchlists,
        addWatchlistItem,
        updateWatchlistItem,
        removeWatchlistItem,
        createAlert,
        updateAlert,
        toggleAlert,
        deleteAlert,
        theses,
        notes,
        refreshJournal,
        createThesis,
        updateThesis,
        deleteThesis,
        createNote,
        updateNote,
        deleteNote,
        settings,
        updateSettings,
        refreshWorkspaceSettingsAndState,
        uiPreferences,
        updateUiPreferences,
        applyDashboardWorkspacePreset,
        resetUiPreferences,
        screeners,
        refreshScreeners,
        createScreener,
        deleteScreener,
        lastBacktestResult,
        setLastBacktestResult,
        portfolioAlertRules,
        portfolioNotifications,
        unreadNotificationCount,
        realtimeConnected,
        refreshPortfolioAlerts,
        createPortfolioAlertRule,
        updatePortfolioAlertRule,
        deletePortfolioAlertRule,
        evaluatePortfolioAlertsNow,
        markNotificationRead,
        markAllNotificationsRead,
        deletePortfolioNotification,
        pushSystemNotification,
        notify,
        toasts,
        dismissToast,
        offlineVault,
        offlineSyncing,
        syncOfflineVaultNow,
        downloadEncryptedOfflineBackup,
        setOfflineVaultPassphrase,
        unlockOfflineVaultPassphrase,
        inspectOfflineVaultBackup,
        restoreOfflineVaultFromFile,
      }}
    >
      {children}
    </TerminalContext.Provider>
  );
}

export function useTerminal() {
  const ctx = useContext(TerminalContext);
  if (!ctx) throw new Error('useTerminal must be used within TerminalProvider');
  return ctx;
}
