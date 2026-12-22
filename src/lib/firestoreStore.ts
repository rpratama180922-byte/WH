import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth } from './firebase.ts';
import type { CostBasisMethod, LedgerTransaction, TxType } from './finance.ts';
import type { AlertRuleDirection, AlertRuleMetric, PortfolioAlertRule } from './portfolioAlerts.ts';
import {
  normalizeUiPreferences,
  type ChartIndicatorPreset,
  type TerminalUiPreferences,
} from './uiPreferences.ts';

const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Quota exceeded')) {
    return 'Kuota harian Firestore tercapai. Kuota akan direset besok (tengah malam Pacific).';
  }
  if (raw.includes('Missing or insufficient permissions')) {
    return 'Akses Firestore ditolak. Pastikan Anda masuk dengan akun Google terverifikasi.';
  }
  if (raw.includes('the client is offline')) {
    return 'Firestore tidak terjangkau (offline). Periksa koneksi internet Anda.';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // not JSON
  }
  return raw;
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// ------------------------------------------------------------------
// Validation & sanitization helpers synchronized with firebase-blueprint.json
// ------------------------------------------------------------------
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const SYMBOL_PATTERN = /^[A-Za-z0-9._-]+$/;

function toSafeId(raw: string | undefined | null, fallbackPrefix = 'id'): string {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  if (cleaned && ID_PATTERN.test(cleaned)) return cleaned;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${fallbackPrefix}_${rand}`.slice(0, 128);
}

function clipStr(value: string | undefined | null, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function optStr(value: string | undefined | null, maxLen: number): string | undefined {
  const s = clipStr(value, maxLen);
  return s.length > 0 ? s : undefined;
}

function clampNum(value: unknown, min: number, max: number, fallback = 0): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function optNum(value: unknown, min: number, max: number): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  if (!Number.isFinite(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

function sanitizeSymbol(sym: string | undefined | null, fallback = 'UNKNOWN'): string {
  const clean = String(sym ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Za-z0-9._-]/g, '')
    .slice(0, 24);
  return clean && SYMBOL_PATTERN.test(clean) ? clean : fallback;
}

function timestampToIso(val: unknown): string {
  if (val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

// ------------------------------------------------------------------
// Domain data types stored in Firestore
// ------------------------------------------------------------------
export interface RawCloudBrokerAccount {
  id: string;
  portfolioId: string;
  brokerName: string;
  accountCode: string | null;
  rdnBank: string | null;
  buyFeePct: string;
  sellFeePct: string;
}

export interface RawCloudPortfolio {
  id: string;
  name: string;
  description: string | null;
  strategyType: string;
  baseCurrency: string;
  costBasisMethod: CostBasisMethod;
  benchmarkSymbol: string;
  isDefault: boolean;
  notes: string | null;
  accounts: RawCloudBrokerAccount[];
  targets: Array<{ symbol: string; targetWeightPct: number }>;
  transactions: LedgerTransaction[];
}

export interface CloudWatchlistItem {
  id: string;
  symbol: string;
  name: string;
  targetBuyPrice: number | null;
  targetSellPrice: number | null;
  note: string | null;
}

export interface CloudWatchlist {
  id: string;
  name: string;
  description: string | null;
  items: CloudWatchlistItem[];
}

export interface CloudPriceAlert {
  id: string;
  symbol: string;
  conditionType: string;
  thresholdValue: number;
  isActive: boolean;
}

export interface CloudThesis {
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

export interface CloudNote {
  id: string;
  symbol: string | null;
  portfolioId: string | null;
  title: string;
  category: string;
  content: string;
  tags: string[];
  createdAt: string;
}

export interface CloudScreenerCondition {
  id: string;
  field: string;
  op: '<=' | '>=' | '<' | '>';
  value: number;
}

export interface CloudScreener {
  id: string;
  name: string;
  description: string | null;
  logicOperator: 'AND' | 'OR';
  conditions: CloudScreenerCondition[];
  customFormula: string | null;
  createdAt: string;
}

export interface CloudUserSettings {
  costBasisMethod: CostBasisMethod;
  allowShortPositions: boolean;
  defaultBuyFeePct: number;
  defaultSellFeePct: number;
  dividendTaxPct: number;
  riskMaxVolatilityPct: number;
  riskMaxSingleStockPct: number;
  riskMaxSectorPct: number;
  riskMaxDrawdownPct: number;
  theme: 'dark' | 'light';
  uiPreferences?: TerminalUiPreferences;
}

// ------------------------------------------------------------------
// Portfolios CRUD
// ------------------------------------------------------------------
export async function fetchCloudPortfolios(uid: string): Promise<RawCloudPortfolio[]> {
  const basePath = `users/${uid}/portfolios`;
  try {
    const portSnap = await getDocs(
      query(collection(db, basePath), where('ownerId', '==', uid), limit(30))
    );

    const results: RawCloudPortfolio[] = [];
    for (const pDoc of portSnap.docs) {
      const d = pDoc.data();
      const pid = pDoc.id;

      const [accSnap, tgtSnap, txSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, `${basePath}/${pid}/accounts`),
            where('ownerId', '==', uid),
            limit(30)
          )
        ),
        getDocs(
          query(
            collection(db, `${basePath}/${pid}/targets`),
            where('ownerId', '==', uid),
            limit(100)
          )
        ),
        getDocs(
          query(
            collection(db, `${basePath}/${pid}/transactions`),
            where('ownerId', '==', uid),
            limit(500)
          )
        ),
      ]);

      const accounts: RawCloudBrokerAccount[] = accSnap.docs.map((a) => {
        const ad = a.data();
        return {
          id: a.id,
          portfolioId: pid,
          brokerName: String(ad.brokerName ?? ''),
          accountCode: typeof ad.accountCode === 'string' ? ad.accountCode : null,
          rdnBank: typeof ad.rdnBank === 'string' ? ad.rdnBank : null,
          buyFeePct: String(ad.buyFeePct ?? '0.0015'),
          sellFeePct: String(ad.sellFeePct ?? '0.0025'),
        };
      });

      const targets = tgtSnap.docs
        .map((t) => {
          const td = t.data();
          return {
            symbol: String(td.symbol ?? ''),
            targetWeightPct: Number(td.targetWeightPct ?? 0),
          };
        })
        .filter((t) => Boolean(t.symbol));

      const transactions: LedgerTransaction[] = txSnap.docs
        .map((tx) => {
          const td = tx.data();
          return {
            id: tx.id,
            symbol: typeof td.symbol === 'string' ? td.symbol : null,
            assetName: typeof td.assetName === 'string' ? td.assetName : null,
            sectorName: typeof td.sectorName === 'string' ? td.sectorName : null,
            txType: String(td.txType ?? 'BUY') as TxType,
            txDate: String(td.txDate ?? new Date().toISOString()),
            units: Number(td.units ?? 0),
            price: Number(td.price ?? 0),
            feeAmount: Number(td.feeAmount ?? 0),
            taxAmount: Number(td.taxAmount ?? 0),
            splitRatio: typeof td.splitRatio === 'number' ? td.splitRatio : null,
            notes: typeof td.notes === 'string' ? td.notes : null,
          };
        })
        .sort((a, b) => new Date(a.txDate).getTime() - new Date(b.txDate).getTime());

      results.push({
        id: pid,
        name: String(d.name ?? 'Portofolio'),
        description: typeof d.description === 'string' ? d.description : null,
        strategyType: String(d.strategyType ?? 'CORE'),
        baseCurrency: String(d.baseCurrency ?? 'IDR'),
        costBasisMethod: (d.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST') as CostBasisMethod,
        benchmarkSymbol: String(d.benchmarkSymbol ?? '^JKSE'),
        isDefault: Boolean(d.isDefault),
        notes: typeof d.notes === 'string' ? d.notes : null,
        accounts,
        targets,
        transactions,
      });
    }

    return results.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, basePath);
  }
}

export async function createCloudPortfolio(
  uid: string,
  input: {
    id?: string;
    name: string;
    description?: string | null;
    strategyType: string;
    costBasisMethod: CostBasisMethod;
    benchmarkSymbol?: string;
    baseCurrency?: string;
    isDefault?: boolean;
    notes?: string | null;
    initialCash?: number;
  }
): Promise<string> {
  const pid = toSafeId(input.id, 'port');
  const portPath = `users/${uid}/portfolios/${pid}`;
  try {
    const cleanName = clipStr(input.name, 100);
    if (cleanName.length < 2) {
      throw new Error('Nama portofolio minimal 2 karakter.');
    }
    await setDoc(
      doc(db, portPath),
      stripUndefined({
        id: pid,
        ownerId: uid,
        name: cleanName,
        description: optStr(input.description, 500),
        strategyType: clipStr(input.strategyType || 'CORE', 60) || 'CORE',
        baseCurrency: clipStr(input.baseCurrency || 'IDR', 10) || 'IDR',
        costBasisMethod: input.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
        benchmarkSymbol: sanitizeSymbol(input.benchmarkSymbol || '^JKSE', 'JKSE'),
        isDefault: Boolean(input.isDefault),
        notes: optStr(input.notes, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    if (input.initialCash && Number.isFinite(input.initialCash) && input.initialCash > 0) {
      await addCloudTransaction(uid, {
        portfolioId: pid,
        txType: 'DEPOSIT',
        txDate: new Date().toISOString(),
        units: 0,
        price: input.initialCash,
        feeAmount: 0,
        taxAmount: 0,
        notes: 'Saldo kas awal RDN',
      });
    }
    return pid;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, portPath);
  }
}

export async function updateCloudPortfolio(
  uid: string,
  portfolioId: string,
  patch: {
    name?: string;
    description?: string | null;
    strategyType?: string;
    costBasisMethod?: CostBasisMethod;
    benchmarkSymbol?: string;
    isDefault?: boolean;
    notes?: string | null;
  }
): Promise<void> {
  const pid = toSafeId(portfolioId, 'port');
  const portPath = `users/${uid}/portfolios/${pid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.name !== undefined) {
      const cleanName = clipStr(patch.name, 100);
      if (cleanName.length < 2) throw new Error('Nama portofolio minimal 2 karakter.');
      updateData.name = cleanName;
    }
    if (patch.description !== undefined) {
      const d = optStr(patch.description, 500);
      updateData.description = d !== undefined ? d : deleteField();
    }
    if (patch.strategyType !== undefined) {
      updateData.strategyType = clipStr(patch.strategyType || 'CORE', 60) || 'CORE';
    }
    if (patch.costBasisMethod !== undefined) {
      updateData.costBasisMethod = patch.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST';
    }
    if (patch.benchmarkSymbol !== undefined) {
      updateData.benchmarkSymbol = sanitizeSymbol(patch.benchmarkSymbol || '^JKSE', 'JKSE');
    }
    if (patch.isDefault !== undefined) {
      updateData.isDefault = Boolean(patch.isDefault);
    }
    if (patch.notes !== undefined) {
      const n = optStr(patch.notes, 1000);
      updateData.notes = n !== undefined ? n : deleteField();
    }
    await updateDoc(doc(db, portPath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, portPath);
  }
}

export async function deleteCloudPortfolio(uid: string, portfolioId: string): Promise<void> {
  const pid = toSafeId(portfolioId, 'port');
  const portPath = `users/${uid}/portfolios/${pid}`;
  try {
    // Delete child subcollections first to avoid orphaned docs
    const [accSnap, tgtSnap, txSnap] = await Promise.all([
      getDocs(query(collection(db, `${portPath}/accounts`), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, `${portPath}/targets`), where('ownerId', '==', uid), limit(100))),
      getDocs(query(collection(db, `${portPath}/transactions`), where('ownerId', '==', uid), limit(500))),
    ]);
    const refs = [
      ...accSnap.docs.map((d) => d.ref),
      ...tgtSnap.docs.map((d) => d.ref),
      ...txSnap.docs.map((d) => d.ref),
    ];
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, portPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, portPath);
  }
}

export async function addCloudTransaction(
  uid: string,
  input: {
    id?: string;
    portfolioId: string;
    accountId?: string | null;
    symbol?: string | null;
    assetName?: string | null;
    sectorName?: string | null;
    txType: TxType;
    txDate: string;
    units: number;
    price: number;
    feeAmount: number;
    taxAmount: number;
    splitRatio?: number | null;
    notes?: string | null;
  }
): Promise<string> {
  const pid = toSafeId(input.portfolioId, 'port');
  const txId = toSafeId(input.id, 'tx');
  const txPath = `users/${uid}/portfolios/${pid}/transactions/${txId}`;
  try {
    await setDoc(
      doc(db, txPath),
      stripUndefined({
        id: txId,
        ownerId: uid,
        portfolioId: pid,
        accountId: optStr(input.accountId, 128),
        symbol: input.symbol ? sanitizeSymbol(input.symbol) : undefined,
        assetName: optStr(input.assetName, 120),
        sectorName: optStr(input.sectorName, 80),
        txType: input.txType,
        txDate: clipStr(input.txDate || new Date().toISOString(), 40),
        units: clampNum(input.units, 0, 1e12, 0),
        price: clampNum(input.price, 0, 1e15, 0),
        feeAmount: clampNum(input.feeAmount, 0, 1e12, 0),
        taxAmount: clampNum(input.taxAmount, 0, 1e12, 0),
        splitRatio: optNum(input.splitRatio, 0.0001, 10000),
        notes: optStr(input.notes, 500),
        createdAt: serverTimestamp(),
      })
    );
    return txId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, txPath);
  }
}

export async function deleteCloudTransaction(
  uid: string,
  portfolioId: string,
  txId: string
): Promise<void> {
  const pid = toSafeId(portfolioId, 'port');
  const tid = toSafeId(txId, 'tx');
  const txPath = `users/${uid}/portfolios/${pid}/transactions/${tid}`;
  try {
    await deleteDoc(doc(db, txPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, txPath);
  }
}

export async function createCloudBrokerAccount(
  uid: string,
  input: {
    id?: string;
    portfolioId: string;
    brokerName: string;
    accountCode?: string | null;
    rdnBank?: string | null;
    buyFeePct: number | string;
    sellFeePct: number | string;
  }
): Promise<string> {
  const pid = toSafeId(input.portfolioId, 'port');
  const accId = toSafeId(input.id, 'acc');
  const accPath = `users/${uid}/portfolios/${pid}/accounts/${accId}`;
  try {
    await setDoc(
      doc(db, accPath),
      stripUndefined({
        id: accId,
        ownerId: uid,
        portfolioId: pid,
        brokerName: clipStr(input.brokerName || 'Sekuritas', 80) || 'Sekuritas',
        accountCode: optStr(input.accountCode, 60),
        rdnBank: optStr(input.rdnBank, 60),
        buyFeePct: clipStr(String(input.buyFeePct ?? '0.0015'), 20) || '0.0015',
        sellFeePct: clipStr(String(input.sellFeePct ?? '0.0025'), 20) || '0.0025',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return accId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, accPath);
  }
}

export async function saveCloudPortfolioTargets(
  uid: string,
  portfolioId: string,
  targets: Array<{ symbol: string; targetWeightPct: number }>
): Promise<void> {
  const pid = toSafeId(portfolioId, 'port');
  const targetsPath = `users/${uid}/portfolios/${pid}/targets`;
  try {
    const existingSnap = await getDocs(
      query(collection(db, targetsPath), where('ownerId', '==', uid), limit(100))
    );
    const desired = new Map<string, number>();
    for (const t of targets) {
      const sym = sanitizeSymbol(t.symbol, '');
      if (!sym) continue;
      desired.set(sym, clampNum(t.targetWeightPct, 0, 100, 0));
    }

    const batch = writeBatch(db);
    for (const existingDoc of existingSnap.docs) {
      const sym = String(existingDoc.data().symbol ?? '');
      if (!desired.has(sym)) {
        batch.delete(existingDoc.ref);
      }
    }
    for (const [sym, weight] of desired.entries()) {
      const tid = toSafeId(sym, 'tgt');
      batch.set(doc(db, `${targetsPath}/${tid}`), {
        ownerId: uid,
        portfolioId: pid,
        symbol: sym,
        targetWeightPct: weight,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, targetsPath);
  }
}

// ------------------------------------------------------------------
// Watchlists & Price Alerts CRUD
// ------------------------------------------------------------------
export async function fetchCloudWatchlistsAndAlerts(
  uid: string
): Promise<{ watchlists: CloudWatchlist[]; alerts: CloudPriceAlert[] }> {
  const wlPath = `users/${uid}/watchlists`;
  const alertPath = `users/${uid}/alerts`;
  try {
    const [wlSnap, alertSnap] = await Promise.all([
      getDocs(query(collection(db, wlPath), where('ownerId', '==', uid), limit(30))),
      getDocs(query(collection(db, alertPath), where('ownerId', '==', uid), limit(100))),
    ]);

    const watchlists: CloudWatchlist[] = [];
    for (const wDoc of wlSnap.docs) {
      const wd = wDoc.data();
      const wid = wDoc.id;
      const itemsSnap = await getDocs(
        query(collection(db, `${wlPath}/${wid}/items`), where('ownerId', '==', uid), limit(200))
      );
      const items: CloudWatchlistItem[] = itemsSnap.docs.map((iDoc) => {
        const id = iDoc.data();
        return {
          id: iDoc.id,
          symbol: String(id.symbol ?? ''),
          name: String(id.name ?? id.symbol ?? ''),
          targetBuyPrice: typeof id.targetBuyPrice === 'number' ? id.targetBuyPrice : null,
          targetSellPrice: typeof id.targetSellPrice === 'number' ? id.targetSellPrice : null,
          note: typeof id.note === 'string' ? id.note : null,
        };
      });
      watchlists.push({
        id: wid,
        name: String(wd.name ?? 'Daftar Pantauan Utama'),
        description: typeof wd.description === 'string' ? wd.description : null,
        items,
      });
    }

    const alerts: CloudPriceAlert[] = alertSnap.docs.map((aDoc) => {
      const ad = aDoc.data();
      return {
        id: aDoc.id,
        symbol: String(ad.symbol ?? ''),
        conditionType: String(ad.conditionType ?? 'PRICE_BELOW'),
        thresholdValue: Number(ad.thresholdValue ?? 0),
        isActive: Boolean(ad.isActive),
      };
    });

    return { watchlists, alerts };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, wlPath);
  }
}

export async function createCloudWatchlist(
  uid: string,
  input: { id?: string; name: string; description?: string | null }
): Promise<string> {
  const wid = toSafeId(input.id, 'wl');
  const wlPath = `users/${uid}/watchlists/${wid}`;
  try {
    await setDoc(
      doc(db, wlPath),
      stripUndefined({
        id: wid,
        ownerId: uid,
        name: clipStr(input.name || 'Daftar Pantauan Utama', 100) || 'Daftar Pantauan Utama',
        description: optStr(input.description, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return wid;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, wlPath);
  }
}

export async function addCloudWatchlistItem(
  uid: string,
  watchlistId: string,
  input: {
    id?: string;
    symbol: string;
    name?: string | null;
    targetBuyPrice?: number | null;
    targetSellPrice?: number | null;
    note?: string | null;
  }
): Promise<string> {
  const wid = toSafeId(watchlistId, 'wl');
  const sym = sanitizeSymbol(input.symbol);
  const itemId = toSafeId(input.id ?? sym, 'wli');
  const itemPath = `users/${uid}/watchlists/${wid}/items/${itemId}`;
  try {
    await setDoc(
      doc(db, itemPath),
      stripUndefined({
        id: itemId,
        ownerId: uid,
        watchlistId: wid,
        symbol: sym,
        name: optStr(input.name || sym, 120),
        targetBuyPrice: optNum(input.targetBuyPrice, 0, 1e9),
        targetSellPrice: optNum(input.targetSellPrice, 0, 1e9),
        note: optStr(input.note, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return itemId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, itemPath);
  }
}

export async function updateCloudWatchlistItem(
  uid: string,
  watchlistId: string,
  itemId: string,
  patch: {
    name?: string | null;
    targetBuyPrice?: number | null;
    targetSellPrice?: number | null;
    note?: string | null;
  }
): Promise<void> {
  const wid = toSafeId(watchlistId, 'wl');
  const iid = toSafeId(itemId, 'wli');
  const itemPath = `users/${uid}/watchlists/${wid}/items/${iid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.name !== undefined) {
      const n = optStr(patch.name, 120);
      updateData.name = n !== undefined ? n : deleteField();
    }
    if (patch.targetBuyPrice !== undefined) {
      const num = optNum(patch.targetBuyPrice, 0, 1e9);
      updateData.targetBuyPrice = num !== undefined ? num : deleteField();
    }
    if (patch.targetSellPrice !== undefined) {
      const num = optNum(patch.targetSellPrice, 0, 1e9);
      updateData.targetSellPrice = num !== undefined ? num : deleteField();
    }
    if (patch.note !== undefined) {
      const n = optStr(patch.note, 500);
      updateData.note = n !== undefined ? n : deleteField();
    }
    await updateDoc(doc(db, itemPath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, itemPath);
  }
}

export async function removeCloudWatchlistItem(
  uid: string,
  watchlistId: string,
  itemId: string
): Promise<void> {
  const wid = toSafeId(watchlistId, 'wl');
  const iid = toSafeId(itemId, 'wli');
  const itemPath = `users/${uid}/watchlists/${wid}/items/${iid}`;
  try {
    await deleteDoc(doc(db, itemPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, itemPath);
  }
}

export async function createCloudAlert(
  uid: string,
  input: { id?: string; symbol: string; conditionType: string; thresholdValue: number; isActive?: boolean }
): Promise<string> {
  const aid = toSafeId(input.id, 'alrt');
  const alertPath = `users/${uid}/alerts/${aid}`;
  try {
    await setDoc(doc(db, alertPath), {
      id: aid,
      ownerId: uid,
      symbol: sanitizeSymbol(input.symbol),
      conditionType: clipStr(input.conditionType || 'PRICE_BELOW', 40) || 'PRICE_BELOW',
      thresholdValue: clampNum(input.thresholdValue, 0, 1e12, 0),
      isActive: input.isActive !== false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return aid;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, alertPath);
  }
}

export async function updateCloudAlert(
  uid: string,
  alertId: string,
  patch: {
    conditionType?: string;
    thresholdValue?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const aid = toSafeId(alertId, 'alrt');
  const alertPath = `users/${uid}/alerts/${aid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.conditionType !== undefined) {
      updateData.conditionType = clipStr(patch.conditionType || 'PRICE_BELOW', 40) || 'PRICE_BELOW';
    }
    if (patch.thresholdValue !== undefined) {
      updateData.thresholdValue = clampNum(patch.thresholdValue, 0, 1e12, 0);
    }
    if (patch.isActive !== undefined) {
      updateData.isActive = Boolean(patch.isActive);
    }
    await updateDoc(doc(db, alertPath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, alertPath);
  }
}

export async function deleteCloudAlert(uid: string, alertId: string): Promise<void> {
  const aid = toSafeId(alertId, 'alrt');
  const alertPath = `users/${uid}/alerts/${aid}`;
  try {
    await deleteDoc(doc(db, alertPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, alertPath);
  }
}

// ------------------------------------------------------------------
// Investment Journal (Theses & Notes) CRUD
// ------------------------------------------------------------------
export async function fetchCloudJournal(
  uid: string
): Promise<{ theses: CloudThesis[]; notes: CloudNote[] }> {
  const thesisPath = `users/${uid}/theses`;
  const notePath = `users/${uid}/notes`;
  try {
    const [tSnap, nSnap] = await Promise.all([
      getDocs(
        query(collection(db, thesisPath), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(100))
      ),
      getDocs(
        query(collection(db, notePath), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(150))
      ),
    ]);

    const theses: CloudThesis[] = tSnap.docs.map((d) => {
      const td = d.data();
      return {
        id: d.id,
        symbol: typeof td.symbol === 'string' ? td.symbol : null,
        portfolioId: typeof td.portfolioId === 'string' ? td.portfolioId : null,
        title: String(td.title ?? ''),
        conviction: (['HIGH', 'MEDIUM', 'LOW'].includes(td.conviction) ? td.conviction : 'MEDIUM') as
          | 'HIGH'
          | 'MEDIUM'
          | 'LOW',
        horizon: String(td.horizon ?? '1-3 Tahun'),
        targetPrice: typeof td.targetPrice === 'number' ? td.targetPrice : null,
        entryRationale: String(td.entryRationale ?? ''),
        exitRationale: typeof td.exitRationale === 'string' ? td.exitRationale : null,
        riskFactors: String(td.riskFactors ?? ''),
        catalysts: typeof td.catalysts === 'string' ? td.catalysts : null,
        status: String(td.status ?? 'ACTIVE'),
        createdAt: timestampToIso(td.createdAt),
      };
    });

    const notes: CloudNote[] = nSnap.docs.map((d) => {
      const nd = d.data();
      return {
        id: d.id,
        symbol: typeof nd.symbol === 'string' ? nd.symbol : null,
        portfolioId: typeof nd.portfolioId === 'string' ? nd.portfolioId : null,
        title: String(nd.title ?? ''),
        category: String(nd.category ?? 'RESEARCH'),
        content: String(nd.content ?? ''),
        tags: Array.isArray(nd.tags) ? nd.tags.map((t) => String(t)).slice(0, 20) : [],
        createdAt: timestampToIso(nd.createdAt),
      };
    });

    return { theses, notes };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, thesisPath);
  }
}

export async function createCloudThesis(
  uid: string,
  input: {
    id?: string;
    symbol?: string | null;
    portfolioId?: string | null;
    title: string;
    conviction: 'HIGH' | 'MEDIUM' | 'LOW';
    horizon: string;
    targetPrice?: number | null;
    entryRationale: string;
    exitRationale?: string | null;
    riskFactors: string;
    catalysts?: string | null;
    status?: 'ACTIVE' | 'UNDER_REVIEW' | 'CLOSED' | 'INVALIDATED';
  }
): Promise<string> {
  const tid = toSafeId(input.id, 'th');
  const thesisPath = `users/${uid}/theses/${tid}`;
  try {
    await setDoc(
      doc(db, thesisPath),
      stripUndefined({
        id: tid,
        ownerId: uid,
        symbol: input.symbol ? sanitizeSymbol(input.symbol) : undefined,
        portfolioId: input.portfolioId ? toSafeId(input.portfolioId, 'port') : undefined,
        title: clipStr(input.title, 200) || 'Tesis Investasi',
        conviction: ['HIGH', 'MEDIUM', 'LOW'].includes(input.conviction) ? input.conviction : 'MEDIUM',
        horizon: clipStr(input.horizon || '1-3 Tahun', 60) || '1-3 Tahun',
        targetPrice: optNum(input.targetPrice, 0, 1e9),
        entryRationale: clipStr(input.entryRationale, 2000) || '-',
        exitRationale: optStr(input.exitRationale, 2000),
        riskFactors: clipStr(input.riskFactors || 'Risiko pasar dan eksekusi.', 1500) || 'Risiko pasar.',
        catalysts: optStr(input.catalysts, 1500),
        status: input.status && ['ACTIVE', 'UNDER_REVIEW', 'CLOSED', 'INVALIDATED'].includes(input.status)
          ? input.status
          : 'ACTIVE',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return tid;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, thesisPath);
  }
}

export async function updateCloudThesis(
  uid: string,
  thesisId: string,
  patch: {
    title?: string;
    conviction?: 'HIGH' | 'MEDIUM' | 'LOW';
    horizon?: string;
    targetPrice?: number | null;
    entryRationale?: string;
    exitRationale?: string | null;
    riskFactors?: string;
    catalysts?: string | null;
    status?: 'ACTIVE' | 'UNDER_REVIEW' | 'CLOSED' | 'INVALIDATED';
  }
): Promise<void> {
  const tid = toSafeId(thesisId, 'th');
  const thesisPath = `users/${uid}/theses/${tid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.title !== undefined) {
      updateData.title = clipStr(patch.title, 200) || 'Tesis Investasi';
    }
    if (patch.conviction !== undefined && ['HIGH', 'MEDIUM', 'LOW'].includes(patch.conviction)) {
      updateData.conviction = patch.conviction;
    }
    if (patch.horizon !== undefined) {
      updateData.horizon = clipStr(patch.horizon || '1-3 Tahun', 60) || '1-3 Tahun';
    }
    if (patch.targetPrice !== undefined) {
      const num = optNum(patch.targetPrice, 0, 1e9);
      updateData.targetPrice = num !== undefined ? num : deleteField();
    }
    if (patch.entryRationale !== undefined) {
      updateData.entryRationale = clipStr(patch.entryRationale, 2000) || '-';
    }
    if (patch.exitRationale !== undefined) {
      const s = optStr(patch.exitRationale, 2000);
      updateData.exitRationale = s !== undefined ? s : deleteField();
    }
    if (patch.riskFactors !== undefined) {
      updateData.riskFactors = clipStr(patch.riskFactors, 1500) || 'Risiko pasar.';
    }
    if (patch.catalysts !== undefined) {
      const s = optStr(patch.catalysts, 1500);
      updateData.catalysts = s !== undefined ? s : deleteField();
    }
    if (
      patch.status !== undefined &&
      ['ACTIVE', 'UNDER_REVIEW', 'CLOSED', 'INVALIDATED'].includes(patch.status)
    ) {
      updateData.status = patch.status;
    }
    await updateDoc(doc(db, thesisPath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, thesisPath);
  }
}

export async function deleteCloudThesis(uid: string, thesisId: string): Promise<void> {
  const tid = toSafeId(thesisId, 'th');
  const thesisPath = `users/${uid}/theses/${tid}`;
  try {
    await deleteDoc(doc(db, thesisPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, thesisPath);
  }
}

export async function createCloudNote(
  uid: string,
  input: {
    id?: string;
    symbol?: string | null;
    portfolioId?: string | null;
    title: string;
    category: string;
    content: string;
    tags: string[];
  }
): Promise<string> {
  const nid = toSafeId(input.id, 'note');
  const notePath = `users/${uid}/notes/${nid}`;
  const cleanTags = (Array.isArray(input.tags) ? input.tags : [])
    .map((t) => clipStr(t, 60))
    .filter(Boolean)
    .slice(0, 20);
  try {
    await setDoc(
      doc(db, notePath),
      stripUndefined({
        id: nid,
        ownerId: uid,
        symbol: input.symbol ? sanitizeSymbol(input.symbol) : undefined,
        portfolioId: input.portfolioId ? toSafeId(input.portfolioId, 'port') : undefined,
        title: clipStr(input.title, 200) || 'Catatan Riset',
        category: clipStr(input.category || 'RESEARCH', 40) || 'RESEARCH',
        content: clipStr(input.content, 8000) || '-',
        tags: cleanTags,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return nid;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, notePath);
  }
}

export async function updateCloudNote(
  uid: string,
  noteId: string,
  patch: {
    title?: string;
    category?: string;
    content?: string;
    tags?: string[];
  }
): Promise<void> {
  const nid = toSafeId(noteId, 'note');
  const notePath = `users/${uid}/notes/${nid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.title !== undefined) {
      updateData.title = clipStr(patch.title, 200) || 'Catatan Riset';
    }
    if (patch.category !== undefined) {
      updateData.category = clipStr(patch.category || 'RESEARCH', 40) || 'RESEARCH';
    }
    if (patch.content !== undefined) {
      updateData.content = clipStr(patch.content, 8000) || '-';
    }
    if (patch.tags !== undefined) {
      updateData.tags = (Array.isArray(patch.tags) ? patch.tags : [])
        .map((t) => clipStr(t, 60))
        .filter(Boolean)
        .slice(0, 20);
    }
    await updateDoc(doc(db, notePath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, notePath);
  }
}

export async function deleteCloudNote(uid: string, noteId: string): Promise<void> {
  const nid = toSafeId(noteId, 'note');
  const notePath = `users/${uid}/notes/${nid}`;
  try {
    await deleteDoc(doc(db, notePath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, notePath);
  }
}

// ------------------------------------------------------------------
// Portfolio Holding Alert Rules CRUD (users/{uid}/portfolioAlertRules)
// ------------------------------------------------------------------
function clampCooldownMinutes(val: unknown, fallback = 60): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(10080, Math.max(0, Math.round(n)));
}

export async function fetchCloudPortfolioAlertRules(uid: string): Promise<PortfolioAlertRule[]> {
  const rulesPath = `users/${uid}/portfolioAlertRules`;
  try {
    const snap = await getDocs(
      query(collection(db, rulesPath), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(100))
    );
    return snap.docs.map((d) => {
      const r = d.data();
      return {
        id: d.id,
        portfolioId: String(r.portfolioId ?? ''),
        symbol: String(r.symbol ?? ''),
        direction: (r.direction === 'TARGET_PROFIT_ABOVE' ? 'TARGET_PROFIT_ABOVE' : 'DROP_BELOW') as AlertRuleDirection,
        metric: (r.metric === 'PNL_PCT' ? 'PNL_PCT' : 'PRICE') as AlertRuleMetric,
        thresholdValue: Number(r.thresholdValue ?? 0),
        cooldownMinutes: clampCooldownMinutes(r.cooldownMinutes, 60),
        isActive: r.isActive !== false,
        lastTriggeredAt: typeof r.lastTriggeredAt === 'string' ? r.lastTriggeredAt : null,
        lastEvaluatedAt: typeof r.lastEvaluatedAt === 'string' ? r.lastEvaluatedAt : null,
        note: typeof r.note === 'string' ? r.note : null,
        createdAt: timestampToIso(r.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, rulesPath);
  }
}

export async function createCloudPortfolioAlertRule(
  uid: string,
  input: {
    id?: string;
    portfolioId: string;
    symbol: string;
    direction: AlertRuleDirection;
    metric: AlertRuleMetric;
    thresholdValue: number;
    cooldownMinutes?: number;
    isActive?: boolean;
    note?: string | null;
    lastTriggeredAt?: string | null;
    lastEvaluatedAt?: string | null;
  }
): Promise<PortfolioAlertRule> {
  const rid = toSafeId(input.id, 'par');
  const pid = toSafeId(input.portfolioId, 'port');
  const sym = sanitizeSymbol(input.symbol);
  const direction: AlertRuleDirection = input.direction === 'TARGET_PROFIT_ABOVE' ? 'TARGET_PROFIT_ABOVE' : 'DROP_BELOW';
  const metric: AlertRuleMetric = input.metric === 'PNL_PCT' ? 'PNL_PCT' : 'PRICE';
  const thresholdValue = clampNum(input.thresholdValue, -100, 1e12, 0);
  const cooldownMinutes = clampCooldownMinutes(input.cooldownMinutes, 60);
  const isActive = input.isActive !== false;
  const note = optStr(input.note, 240);
  const lastTriggeredAt = optStr(input.lastTriggeredAt, 40);
  const lastEvaluatedAt = optStr(input.lastEvaluatedAt, 40);
  const rulePath = `users/${uid}/portfolioAlertRules/${rid}`;
  try {
    await setDoc(
      doc(db, rulePath),
      stripUndefined({
        id: rid,
        ownerId: uid,
        portfolioId: pid,
        symbol: sym,
        direction,
        metric,
        thresholdValue,
        cooldownMinutes,
        isActive,
        lastTriggeredAt,
        lastEvaluatedAt,
        note,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return {
      id: rid,
      portfolioId: pid,
      symbol: sym,
      direction,
      metric,
      thresholdValue,
      cooldownMinutes,
      isActive,
      lastTriggeredAt: lastTriggeredAt ?? null,
      lastEvaluatedAt: lastEvaluatedAt ?? null,
      note: note ?? null,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, rulePath);
  }
}

export async function updateCloudPortfolioAlertRule(
  uid: string,
  ruleId: string,
  patch: {
    isActive?: boolean;
    thresholdValue?: number;
    cooldownMinutes?: number;
    note?: string | null;
    resetTrigger?: boolean;
    lastTriggeredAt?: string | null;
    lastEvaluatedAt?: string | null;
  }
): Promise<void> {
  const rid = toSafeId(ruleId, 'par');
  const rulePath = `users/${uid}/portfolioAlertRules/${rid}`;
  try {
    const updateData: Record<string, unknown | FieldValue> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.isActive !== undefined) {
      updateData.isActive = Boolean(patch.isActive);
    }
    if (patch.thresholdValue !== undefined) {
      updateData.thresholdValue = clampNum(patch.thresholdValue, -100, 1e12, 0);
    }
    if (patch.cooldownMinutes !== undefined) {
      updateData.cooldownMinutes = clampCooldownMinutes(patch.cooldownMinutes, 60);
    }
    if (patch.note !== undefined) {
      const n = optStr(patch.note, 240);
      updateData.note = n !== undefined ? n : deleteField();
    }
    if (patch.resetTrigger === true) {
      updateData.lastTriggeredAt = deleteField();
    } else if (patch.lastTriggeredAt !== undefined) {
      const lt = optStr(patch.lastTriggeredAt, 40);
      updateData.lastTriggeredAt = lt !== undefined ? lt : deleteField();
    }
    if (patch.lastEvaluatedAt !== undefined) {
      const le = optStr(patch.lastEvaluatedAt, 40);
      updateData.lastEvaluatedAt = le !== undefined ? le : deleteField();
    }
    await updateDoc(doc(db, rulePath), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, rulePath);
  }
}

export async function deleteCloudPortfolioAlertRule(uid: string, ruleId: string): Promise<void> {
  const rid = toSafeId(ruleId, 'par');
  const rulePath = `users/${uid}/portfolioAlertRules/${rid}`;
  try {
    await deleteDoc(doc(db, rulePath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, rulePath);
  }
}

export async function markCloudPortfolioAlertRulesTriggered(
  uid: string,
  ruleIds: string[],
  timestampIso: string
): Promise<void> {
  if (ruleIds.length === 0) return;
  const ts = clipStr(timestampIso || new Date().toISOString(), 40);
  const basePath = `users/${uid}/portfolioAlertRules`;
  try {
    const batch = writeBatch(db);
    for (const rawId of ruleIds.slice(0, 100)) {
      const rid = toSafeId(rawId, 'par');
      batch.update(doc(db, `${basePath}/${rid}`), {
        lastTriggeredAt: ts,
        lastEvaluatedAt: ts,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, basePath);
  }
}

// ------------------------------------------------------------------
// Custom Screeners CRUD (users/{uid}/screeners)
// ------------------------------------------------------------------
function sanitizeScreenerConditions(raw: unknown): CloudScreenerCondition[] {
  if (!Array.isArray(raw)) return [];
  const out: CloudScreenerCondition[] = [];
  for (let i = 0; i < raw.length && out.length < 30; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const field = clipStr(typeof r.field === 'string' ? r.field : '', 40);
    if (!field) continue;
    const rawOp = typeof r.op === 'string' ? r.op : '<=';
    const op: '<=' | '>=' | '<' | '>' =
      rawOp === '<=' || rawOp === '>=' || rawOp === '<' || rawOp === '>' ? rawOp : '<=';
    const id = clipStr(typeof r.id === 'string' && r.id.trim() ? r.id : `c-${i + 1}`, 64) || `c-${i + 1}`;
    const value = clampNum(r.value, -1e9, 1e9, 0);
    out.push({ id, field, op, value });
  }
  return out;
}

export async function fetchCloudScreeners(uid: string): Promise<CloudScreener[]> {
  const screenerPath = `users/${uid}/screeners`;
  try {
    const snap = await getDocs(
      query(collection(db, screenerPath), where('ownerId', '==', uid), orderBy('createdAt', 'desc'), limit(50))
    );
    return snap.docs.map((d) => {
      const s = d.data();
      return {
        id: d.id,
        name: String(s.name ?? 'Screener Kustom'),
        description: typeof s.description === 'string' ? s.description : null,
        logicOperator: s.logicOperator === 'OR' ? 'OR' : 'AND',
        conditions: sanitizeScreenerConditions(s.conditions),
        customFormula: typeof s.customFormula === 'string' ? s.customFormula : null,
        createdAt: timestampToIso(s.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, screenerPath);
  }
}

export async function createCloudScreener(
  uid: string,
  input: {
    id?: string;
    name: string;
    description?: string | null;
    logicOperator?: 'AND' | 'OR';
    conditions: unknown[];
    customFormula?: string | null;
  }
): Promise<CloudScreener> {
  const sid = toSafeId(input.id, 'scr');
  const screenerPath = `users/${uid}/screeners/${sid}`;
  const cleanName = clipStr(input.name, 100) || 'Screener Kustom';
  const description = optStr(input.description, 300);
  const logicOperator: 'AND' | 'OR' = input.logicOperator === 'OR' ? 'OR' : 'AND';
  const conditions = sanitizeScreenerConditions(input.conditions);
  const customFormula = optStr(input.customFormula, 300);
  try {
    await setDoc(
      doc(db, screenerPath),
      stripUndefined({
        id: sid,
        ownerId: uid,
        name: cleanName,
        description,
        logicOperator,
        conditions,
        customFormula,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return {
      id: sid,
      name: cleanName,
      description: description ?? null,
      logicOperator,
      conditions,
      customFormula: customFormula ?? null,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, screenerPath);
  }
}

export async function deleteCloudScreener(uid: string, screenerId: string): Promise<void> {
  const sid = toSafeId(screenerId, 'scr');
  const screenerPath = `users/${uid}/screeners/${sid}`;
  try {
    await deleteDoc(doc(db, screenerPath));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, screenerPath);
  }
}

// ------------------------------------------------------------------
// User Settings & UI Preferences (users/{uid}/settings/default)
// ------------------------------------------------------------------
function sanitizeUiPreferencesForFirestore(prefs: TerminalUiPreferences) {
  const norm = normalizeUiPreferences(prefs);
  const sanitizedWidgets = norm.dashboard.widgets.slice(0, 20).map((w, idx) =>
    stripUndefined({
      id: clipStr(w.id, 40) || `w-${idx}`,
      label: optStr(w.label, 120),
      description: optStr(w.description, 300),
      visible: Boolean(w.visible),
      colSpan: ([4, 6, 8, 12].includes(w.colSpan) ? w.colSpan : 6) as 4 | 6 | 8 | 12,
      order: Math.min(30, Math.max(0, Math.round(Number(w.order ?? idx)))),
    })
  );
  const sanitizedPresets = norm.charts.savedPresets.slice(0, 12).map((p: ChartIndicatorPreset, idx: number) => ({
    id: clipStr(p.id || `preset-${idx + 1}`, 64) || `preset-${idx + 1}`,
    name: clipStr(p.name || `Preset ${idx + 1}`, 80) || `Preset ${idx + 1}`,
    indicators: (Array.isArray(p.indicators) ? p.indicators : [])
      .map((x) => clipStr(x, 40))
      .filter(Boolean)
      .slice(0, 20),
    chartType: (['candlestick', 'ohlc', 'line', 'area'].includes(p.chartType) ? p.chartType : 'candlestick') as
      | 'candlestick'
      | 'ohlc'
      | 'line'
      | 'area',
    showVwap: Boolean(p.showVwap),
    showVolume: Boolean(p.showVolume),
  }));

  return {
    uiInterface: {
      density: norm.interface.density,
      fontScale: norm.interface.fontScale,
      sidebarCollapsed: Boolean(norm.interface.sidebarCollapsed),
      stickyHeader: Boolean(norm.interface.stickyHeader),
      reducedMotion: Boolean(norm.interface.reducedMotion),
      showSecondaryInfo: Boolean(norm.interface.showSecondaryInfo),
      showEmptyWidgets: Boolean(norm.interface.showEmptyWidgets),
      surfaceStyle: norm.interface.surfaceStyle,
    },
    uiDashboard: {
      showMarketOverview: Boolean(norm.dashboard.showMarketOverview),
      showPortfolioKpis: Boolean(norm.dashboard.showPortfolioKpis),
      showWatchlist: Boolean(norm.dashboard.showWatchlist),
      showMarketBreadth: Boolean(norm.dashboard.showMarketBreadth),
      showTopGainersLosers: Boolean(norm.dashboard.showTopGainersLosers),
      showPortfolioAllocation: Boolean(norm.dashboard.showPortfolioAllocation),
      showRecentTransactions: Boolean(norm.dashboard.showRecentTransactions),
      showAiInsights: Boolean(norm.dashboard.showAiInsights),
      showRiskSummary: Boolean(norm.dashboard.showRiskSummary),
      activePreset: clipStr(norm.dashboard.activePreset, 40) || 'PORTFOLIO_MONITOR',
      widgets: sanitizedWidgets,
    },
    uiCharts: {
      showVolume: Boolean(norm.charts.showVolume),
      showGrid: Boolean(norm.charts.showGrid),
      showCrosshair: Boolean(norm.charts.showCrosshair),
      showIndicators: Boolean(norm.charts.showIndicators),
      autoScale: Boolean(norm.charts.autoScale),
      syncCrosshair: Boolean(norm.charts.syncCrosshair),
      savedPresets: sanitizedPresets,
    },
    uiNotifications: {
      enabled: Boolean(norm.notifications.enabled),
      sound: Boolean(norm.notifications.sound),
      desktop: Boolean(norm.notifications.desktop),
      priceAlerts: Boolean(norm.notifications.priceAlerts),
      portfolioAlerts: Boolean(norm.notifications.portfolioAlerts),
      technicalAlerts: Boolean(norm.notifications.technicalAlerts),
      fundamentalAlerts: Boolean(norm.notifications.fundamentalAlerts),
      dividendAlerts: Boolean(norm.notifications.dividendAlerts),
      backtestAlerts: Boolean(norm.notifications.backtestAlerts),
      systemAlerts: Boolean(norm.notifications.systemAlerts),
      quietHoursEnabled: Boolean(norm.notifications.quietHoursEnabled),
      quietHoursStart: clipStr(norm.notifications.quietHoursStart || '22:00', 10) || '22:00',
      quietHoursEnd: clipStr(norm.notifications.quietHoursEnd || '07:00', 10) || '07:00',
    },
  };
}

function buildSettingsBasePayload(uid: string, input: CloudUserSettings) {
  const uiMaps = input.uiPreferences ? sanitizeUiPreferencesForFirestore(input.uiPreferences) : {};
  return {
    id: 'default',
    ownerId: uid,
    costBasisMethod: input.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
    allowShortPositions: Boolean(input.allowShortPositions),
    defaultBuyFeePct: clampNum(input.defaultBuyFeePct, 0, 0.05, 0.0015),
    defaultSellFeePct: clampNum(input.defaultSellFeePct, 0, 0.05, 0.0025),
    dividendTaxPct: clampNum(input.dividendTaxPct, 0, 0.3, 0.1),
    riskMaxVolatilityPct: clampNum(input.riskMaxVolatilityPct, 1, 100, 25),
    riskMaxSingleStockPct: clampNum(input.riskMaxSingleStockPct, 5, 100, 25),
    riskMaxSectorPct: clampNum(input.riskMaxSectorPct, 10, 100, 40),
    riskMaxDrawdownPct: clampNum(input.riskMaxDrawdownPct, 5, 90, 20),
    theme: input.theme === 'light' ? 'light' : 'dark',
    ...uiMaps,
  };
}

export async function fetchCloudUserSettings(uid: string): Promise<CloudUserSettings | null> {
  const settingsPath = `users/${uid}/settings/default`;
  try {
    const snap = await getDoc(doc(db, settingsPath));
    if (!snap.exists()) return null;
    const d = snap.data();
    const hasUi = d.uiInterface || d.uiDashboard || d.uiCharts || d.uiNotifications;
    return {
      costBasisMethod: d.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
      allowShortPositions: Boolean(d.allowShortPositions),
      defaultBuyFeePct: clampNum(d.defaultBuyFeePct, 0, 0.05, 0.0015),
      defaultSellFeePct: clampNum(d.defaultSellFeePct, 0, 0.05, 0.0025),
      dividendTaxPct: clampNum(d.dividendTaxPct, 0, 0.3, 0.1),
      riskMaxVolatilityPct: clampNum(d.riskMaxVolatilityPct, 1, 100, 25),
      riskMaxSingleStockPct: clampNum(d.riskMaxSingleStockPct, 5, 100, 25),
      riskMaxSectorPct: clampNum(d.riskMaxSectorPct, 10, 100, 40),
      riskMaxDrawdownPct: clampNum(d.riskMaxDrawdownPct, 5, 90, 20),
      theme: d.theme === 'light' ? 'light' : 'dark',
      uiPreferences: hasUi
        ? normalizeUiPreferences({
            interface: d.uiInterface,
            dashboard: d.uiDashboard,
            charts: d.uiCharts,
            notifications: d.uiNotifications,
          })
        : undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, settingsPath);
  }
}

export async function saveCloudUserSettings(uid: string, input: CloudUserSettings): Promise<void> {
  const settingsPath = `users/${uid}/settings/default`;
  const ref = doc(db, settingsPath);
  try {
    const existing = await getDoc(ref);
    const base = buildSettingsBasePayload(uid, input);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...base,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...base,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, settingsPath);
  }
}

// ------------------------------------------------------------------
// Two-phase explicit import (parent docs committed before subcollections
// so `ownsParentPortfolio` / `ownsParentWatchlist` rules pass cleanly)
// ------------------------------------------------------------------
export async function importLocalWorkspaceToCloud(
  uid: string,
  payload: {
    portfolios: RawCloudPortfolio[];
    watchlists: CloudWatchlist[];
    alerts: CloudPriceAlert[];
    theses: CloudThesis[];
    notes: CloudNote[];
    portfolioAlertRules?: PortfolioAlertRule[];
    screeners?: Array<{
      id: string;
      name: string;
      description?: string | null;
      logicOperator: 'AND' | 'OR';
      conditions: unknown[];
      customFormula?: string | null;
    }>;
    userSettings?: CloudUserSettings;
  }
): Promise<{
  portfolios: number;
  transactions: number;
  watchlists: number;
  alerts: number;
  alertRules: number;
  theses: number;
  notes: number;
  screeners: number;
  settingsSynced: boolean;
}> {
  const counts = {
    portfolios: 0,
    transactions: 0,
    watchlists: 0,
    alerts: 0,
    alertRules: 0,
    theses: 0,
    notes: 0,
    screeners: 0,
    settingsSynced: false,
  };
  try {
    // Phase 1: root documents (portfolios, watchlists, alerts, theses, notes, screeners)
    const phase1Ops: Array<() => void> = [];
    const batch1 = writeBatch(db);
    const portfolioIdMap = new Map<string, string>();
    const watchlistIdMap = new Map<string, string>();

    for (const p of payload.portfolios.slice(0, 20)) {
      const pid = toSafeId(p.id, 'port');
      portfolioIdMap.set(p.id, pid);
      phase1Ops.push(() =>
        batch1.set(
          doc(db, `users/${uid}/portfolios/${pid}`),
          stripUndefined({
            id: pid,
            ownerId: uid,
            name: clipStr(p.name, 100) || 'Portofolio',
            description: optStr(p.description, 500),
            strategyType: clipStr(p.strategyType || 'CORE', 60) || 'CORE',
            baseCurrency: clipStr(p.baseCurrency || 'IDR', 10) || 'IDR',
            costBasisMethod: p.costBasisMethod === 'FIFO' ? 'FIFO' : 'AVG_COST',
            benchmarkSymbol: sanitizeSymbol(p.benchmarkSymbol || '^JKSE', 'JKSE'),
            isDefault: Boolean(p.isDefault),
            notes: optStr(p.notes, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      counts.portfolios += 1;
    }

    for (const w of payload.watchlists.slice(0, 15)) {
      const wid = toSafeId(w.id, 'wl');
      watchlistIdMap.set(w.id, wid);
      phase1Ops.push(() =>
        batch1.set(
          doc(db, `users/${uid}/watchlists/${wid}`),
          stripUndefined({
            id: wid,
            ownerId: uid,
            name: clipStr(w.name || 'Daftar Pantauan', 100) || 'Daftar Pantauan',
            description: optStr(w.description, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      counts.watchlists += 1;
    }

    for (const a of payload.alerts.slice(0, 50)) {
      const aid = toSafeId(a.id, 'alrt');
      phase1Ops.push(() =>
        batch1.set(doc(db, `users/${uid}/alerts/${aid}`), {
          id: aid,
          ownerId: uid,
          symbol: sanitizeSymbol(a.symbol),
          conditionType: clipStr(a.conditionType || 'PRICE_BELOW', 40) || 'PRICE_BELOW',
          thresholdValue: clampNum(a.thresholdValue, 0, 1e12, 0),
          isActive: Boolean(a.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      counts.alerts += 1;
    }

    for (const t of payload.theses.slice(0, 50)) {
      const tid = toSafeId(t.id, 'th');
      phase1Ops.push(() =>
        batch1.set(
          doc(db, `users/${uid}/theses/${tid}`),
          stripUndefined({
            id: tid,
            ownerId: uid,
            symbol: t.symbol ? sanitizeSymbol(t.symbol) : undefined,
            portfolioId: t.portfolioId ? portfolioIdMap.get(t.portfolioId) ?? toSafeId(t.portfolioId, 'port') : undefined,
            title: clipStr(t.title, 200) || 'Tesis Investasi',
            conviction: ['HIGH', 'MEDIUM', 'LOW'].includes(t.conviction) ? t.conviction : 'MEDIUM',
            horizon: clipStr(t.horizon || '1-3 Tahun', 60) || '1-3 Tahun',
            targetPrice: optNum(t.targetPrice, 0, 1e9),
            entryRationale: clipStr(t.entryRationale, 2000) || '-',
            exitRationale: optStr(t.exitRationale, 2000),
            riskFactors: clipStr(t.riskFactors || 'Risiko pasar dan eksekusi.', 1500) || 'Risiko pasar.',
            catalysts: optStr(t.catalysts, 1500),
            status: ['ACTIVE', 'UNDER_REVIEW', 'CLOSED', 'INVALIDATED'].includes(t.status) ? t.status : 'ACTIVE',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      counts.theses += 1;
    }

    for (const n of payload.notes.slice(0, 50)) {
      const nid = toSafeId(n.id, 'note');
      const cleanTags = (Array.isArray(n.tags) ? n.tags : [])
        .map((tag) => clipStr(tag, 60))
        .filter(Boolean)
        .slice(0, 20);
      phase1Ops.push(() =>
        batch1.set(
          doc(db, `users/${uid}/notes/${nid}`),
          stripUndefined({
            id: nid,
            ownerId: uid,
            symbol: n.symbol ? sanitizeSymbol(n.symbol) : undefined,
            portfolioId: n.portfolioId ? portfolioIdMap.get(n.portfolioId) ?? toSafeId(n.portfolioId, 'port') : undefined,
            title: clipStr(n.title, 200) || 'Catatan Riset',
            category: clipStr(n.category || 'RESEARCH', 40) || 'RESEARCH',
            content: clipStr(n.content, 8000) || '-',
            tags: cleanTags,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      counts.notes += 1;
    }

    for (const sc of (payload.screeners ?? []).slice(0, 30)) {
      const sid = toSafeId(sc.id, 'scr');
      phase1Ops.push(() =>
        batch1.set(
          doc(db, `users/${uid}/screeners/${sid}`),
          stripUndefined({
            id: sid,
            ownerId: uid,
            name: clipStr(sc.name, 100) || 'Screener Kustom',
            description: optStr(sc.description, 300),
            logicOperator: sc.logicOperator === 'OR' ? 'OR' : 'AND',
            conditions: sanitizeScreenerConditions(sc.conditions),
            customFormula: optStr(sc.customFormula, 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        )
      );
      counts.screeners += 1;
    }

    if (phase1Ops.length > 0) {
      phase1Ops.forEach((fn) => fn());
      await batch1.commit();
    }

    if (payload.userSettings) {
      await saveCloudUserSettings(uid, payload.userSettings);
      counts.settingsSynced = true;
    }

    // Phase 2: subcollections & portfolio-dependent rules
    const subWrites: Array<{ path: string; data: Record<string, unknown> }> = [];
    for (const p of payload.portfolios.slice(0, 20)) {
      const pid = portfolioIdMap.get(p.id);
      if (!pid) continue;
      for (const acc of p.accounts.slice(0, 20)) {
        const aid = toSafeId(acc.id, 'acc');
        subWrites.push({
          path: `users/${uid}/portfolios/${pid}/accounts/${aid}`,
          data: stripUndefined({
            id: aid,
            ownerId: uid,
            portfolioId: pid,
            brokerName: clipStr(acc.brokerName || 'Sekuritas', 80) || 'Sekuritas',
            accountCode: optStr(acc.accountCode, 60),
            rdnBank: optStr(acc.rdnBank, 60),
            buyFeePct: clipStr(acc.buyFeePct || '0.0015', 20) || '0.0015',
            sellFeePct: clipStr(acc.sellFeePct || '0.0025', 20) || '0.0025',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        });
      }
      for (const tgt of p.targets.slice(0, 50)) {
        const sym = sanitizeSymbol(tgt.symbol, '');
        if (!sym) continue;
        const tid = toSafeId(sym, 'tgt');
        subWrites.push({
          path: `users/${uid}/portfolios/${pid}/targets/${tid}`,
          data: {
            ownerId: uid,
            portfolioId: pid,
            symbol: sym,
            targetWeightPct: clampNum(tgt.targetWeightPct, 0, 100, 0),
            updatedAt: serverTimestamp(),
          },
        });
      }
      for (const tx of p.transactions.slice(0, 250)) {
        const txId = toSafeId(tx.id, 'tx');
        subWrites.push({
          path: `users/${uid}/portfolios/${pid}/transactions/${txId}`,
          data: stripUndefined({
            id: txId,
            ownerId: uid,
            portfolioId: pid,
            symbol: tx.symbol ? sanitizeSymbol(tx.symbol) : undefined,
            assetName: optStr(tx.assetName, 120),
            sectorName: optStr(tx.sectorName, 80),
            txType: tx.txType,
            txDate: clipStr(tx.txDate || new Date().toISOString(), 40),
            units: clampNum(tx.units, 0, 1e12, 0),
            price: clampNum(tx.price, 0, 1e15, 0),
            feeAmount: clampNum(tx.feeAmount, 0, 1e12, 0),
            taxAmount: clampNum(tx.taxAmount, 0, 1e12, 0),
            splitRatio: optNum(tx.splitRatio, 0.0001, 10000),
            notes: optStr(tx.notes, 500),
            createdAt: serverTimestamp(),
          }),
        });
        counts.transactions += 1;
      }
    }

    for (const w of payload.watchlists.slice(0, 15)) {
      const wid = watchlistIdMap.get(w.id);
      if (!wid) continue;
      for (const it of w.items.slice(0, 100)) {
        const sym = sanitizeSymbol(it.symbol);
        const iid = toSafeId(it.id || sym, 'wli');
        subWrites.push({
          path: `users/${uid}/watchlists/${wid}/items/${iid}`,
          data: stripUndefined({
            id: iid,
            ownerId: uid,
            watchlistId: wid,
            symbol: sym,
            name: optStr(it.name || sym, 120),
            targetBuyPrice: optNum(it.targetBuyPrice, 0, 1e9),
            targetSellPrice: optNum(it.targetSellPrice, 0, 1e9),
            note: optStr(it.note, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        });
      }
    }

    for (const rule of (payload.portfolioAlertRules ?? []).slice(0, 100)) {
      const pid = portfolioIdMap.get(rule.portfolioId);
      if (!pid) continue;
      const rid = toSafeId(rule.id, 'par');
      subWrites.push({
        path: `users/${uid}/portfolioAlertRules/${rid}`,
        data: stripUndefined({
          id: rid,
          ownerId: uid,
          portfolioId: pid,
          symbol: sanitizeSymbol(rule.symbol),
          direction: rule.direction === 'TARGET_PROFIT_ABOVE' ? 'TARGET_PROFIT_ABOVE' : 'DROP_BELOW',
          metric: rule.metric === 'PNL_PCT' ? 'PNL_PCT' : 'PRICE',
          thresholdValue: clampNum(rule.thresholdValue, -100, 1e12, 0),
          cooldownMinutes: clampCooldownMinutes(rule.cooldownMinutes, 60),
          isActive: rule.isActive !== false,
          lastTriggeredAt: optStr(rule.lastTriggeredAt, 40),
          lastEvaluatedAt: optStr(rule.lastEvaluatedAt, 40),
          note: optStr(rule.note, 240),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      });
      counts.alertRules += 1;
    }

    for (let i = 0; i < subWrites.length; i += 350) {
      const batch2 = writeBatch(db);
      for (const w of subWrites.slice(i, i + 350)) {
        batch2.set(doc(db, w.path), w.data);
      }
      await batch2.commit();
    }

    return counts;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}
