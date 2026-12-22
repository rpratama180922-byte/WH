import type { PortfolioRecord } from '../context/TerminalContext.tsx';
import { formatIDR, formatPct, type TxType } from './finance.ts';

export class SheetsAuthExpiredError extends Error {
  constructor(message = 'Sesi izin Google Sheets telah berakhir. Silakan hubungkan kembali akun Google Anda.') {
    super(message);
    this.name = 'SheetsAuthExpiredError';
  }
}

export interface SpreadsheetInspection {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheets: Array<{ sheetId: number; title: string }>;
}

export interface SpreadsheetCreateResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheetNames: string[];
  updatedCells: number;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function buildPortfolioSheetData(portfolio: PortfolioRecord) {
  const nowStr = new Date().toLocaleString('id-ID');
  const holdings = portfolio.summary.holdings ?? [];
  const txs = portfolio.transactions ?? [];

  const summaryRows: Array<Array<string | number>> = [
    ['Metrik Portofolio WealthRio', 'Nilai'],
    ['Nama Portofolio', portfolio.name],
    ['Mata Uang Dasar', portfolio.baseCurrency || 'IDR'],
    ['Metode Cost Basis', portfolio.costBasisMethod],
    ['Total Nilai Portofolio (IDR)', Math.round(portfolio.summary.totalValue ?? 0)],
    ['Nilai Ekuitas Saham (IDR)', Math.round(portfolio.summary.equityValue ?? 0)],
    ['Saldo Kas RDN (IDR)', Math.round(portfolio.summary.cashBalance ?? 0)],
    ['Modal Disetor Bersih (IDR)', Math.round(portfolio.summary.netExternalCashflow ?? 0)],
    ['Unrealized P/L (IDR)', Math.round(portfolio.summary.unrealizedPnl ?? 0)],
    ['Realized P/L (IDR)', Math.round(portfolio.summary.realizedPnl ?? 0)],
    ['Pendapatan Dividen Bersih (IDR)', Math.round(portfolio.summary.dividendIncome ?? 0)],
    ['Total Return (%)', Number((portfolio.summary.totalReturnPct ?? 0).toFixed(2))],
    ['Terakhir Disinkronkan', nowStr],
  ];

  const holdingHeader: Array<string | number> = [
    'Emiten',
    'Nama Perusahaan',
    'Sektor',
    'Lot',
    'Lembar',
    'Harga Rata-Rata (IDR)',
    'Harga Pasar (IDR)',
    'Nilai Pasar (IDR)',
    'Bobot (%)',
    'Unrealized P/L (IDR)',
    'Return (%)',
    'Dividen Diterima (IDR)',
  ];

  const holdingRows: Array<Array<string | number>> = [
    holdingHeader,
    ...holdings.map((h) => [
      h.symbol,
      h.assetName || h.symbol,
      h.sectorName || 'Lainnya',
      Math.round((h.units ?? 0) / 100),
      Math.round(h.units ?? 0),
      Math.round(h.avgCost ?? 0),
      Math.round(h.marketPrice ?? 0),
      Math.round(h.marketValue ?? 0),
      Number((h.weightPct ?? 0).toFixed(2)),
      Math.round(h.unrealizedPnl ?? 0),
      Number((h.unrealizedPnlPct ?? 0).toFixed(2)),
      Math.round(h.dividendReceived ?? 0),
    ]),
  ];

  const txHeader: Array<string | number> = [
    'Tanggal',
    'Tipe',
    'Emiten',
    'Unit (Lembar)',
    'Harga/Nominal (IDR)',
    'Biaya Broker (IDR)',
    'Pajak (IDR)',
    'Catatan',
  ];

  const txRows: Array<Array<string | number>> = [
    txHeader,
    ...txs.slice(0, 250).map((t) => [
      String(t.txDate).slice(0, 10),
      t.txType,
      t.symbol ?? '-',
      Number(t.units ?? 0),
      Math.round(Number(t.price ?? 0)),
      Math.round(Number(t.feeAmount ?? 0)),
      Math.round(Number(t.taxAmount ?? 0)),
      t.notes ?? '',
    ]),
  ];

  return {
    summaryRows,
    holdingRows,
    txRows,
    previewSummary: {
      totalValueFormatted: formatIDR(portfolio.summary.totalValue ?? 0),
      totalReturnFormatted: formatPct(portfolio.summary.totalReturnPct ?? 0),
      holdingsCount: holdings.length,
      txCount: txs.length,
    },
  };
}

async function sheetsFetch<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new SheetsAuthExpiredError(
      res.status === 401
        ? 'Token akses Google Sheets kedaluwarsa. Silakan masuk ulang untuk melanjutkan.'
        : 'Izin akses Google Sheets ditolak atau belum disetujui untuk spreadsheet ini.'
    );
  }
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const msg = json?.error?.message || `Google Sheets API error (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}

export async function inspectGoogleSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetInspection> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    title: data.properties?.title || 'Google Spreadsheet',
    sheets: (data.sheets ?? [])
      .map((s) => ({
        sheetId: Number(s.properties?.sheetId ?? 0),
        title: String(s.properties?.title ?? ''),
      }))
      .filter((s) => s.title.length > 0),
  };
}

export async function readGoogleSheetTabPreview(
  accessToken: string,
  spreadsheetId: string,
  tabTitle: string
): Promise<string[][]> {
  const escapedTab = `'${tabTitle.replace(/'/g, "''")}'!A1:L20`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escapedTab)}`,
    accessToken
  );
  return Array.isArray(data.values) ? data.values : [];
}

export async function createPortfolioGoogleSpreadsheet(
  accessToken: string,
  portfolio: PortfolioRecord
): Promise<SpreadsheetCreateResult> {
  const title = `WealthRio — ${portfolio.name} (${new Date().toISOString().slice(0, 10)})`;
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title, locale: 'id_ID' },
      sheets: [
        { properties: { title: 'Ringkasan' } },
        { properties: { title: 'Kepemilikan' } },
        { properties: { title: 'Transaksi' } },
      ],
    }),
  });

  const { summaryRows, holdingRows, txRows } = buildPortfolioSheetData(portfolio);
  const batchRes = await sheetsFetch<{ totalUpdatedCells?: number }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: "'Ringkasan'!A1", values: summaryRows },
          { range: "'Kepemilikan'!A1", values: holdingRows },
          { range: "'Transaksi'!A1", values: txRows },
        ],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    title: created.properties?.title || title,
    sheetNames: ['Ringkasan', 'Kepemilikan', 'Transaksi'],
    updatedCells: Number(batchRes.totalUpdatedCells ?? 0),
  };
}

export async function syncPortfolioToExistingSheet(
  accessToken: string,
  spreadsheetId: string,
  targetTabTitle: string,
  portfolio: PortfolioRecord
): Promise<{ updatedCells: number; updatedRange: string }> {
  const { holdingRows, summaryRows } = buildPortfolioSheetData(portfolio);
  const rowsToWrite = targetTabTitle.toLowerCase().includes('ringkas') ? summaryRows : holdingRows;
  const clearRange = `'${targetTabTitle.replace(/'/g, "''")}'!A1:L500`;
  const writeRange = `'${targetTabTitle.replace(/'/g, "''")}'!A1`;

  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`,
    accessToken,
    { method: 'POST', body: JSON.stringify({}) }
  );

  const updated = await sheetsFetch<{ updatedCells?: number; updatedRange?: string }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: writeRange,
        majorDimension: 'ROWS',
        values: rowsToWrite,
      }),
    }
  );

  return {
    updatedCells: Number(updated.updatedCells ?? 0),
    updatedRange: updated.updatedRange || writeRange,
  };
}

export interface ParsedSheetTransaction {
  txType: TxType;
  txDate: string;
  symbol: string | null;
  units: number;
  price: number;
  feeAmount: number;
  taxAmount: number;
  notes: string | null;
}

export interface SheetTransactionParseResult {
  newTransactions: ParsedSheetTransaction[];
  duplicateCount: number;
  skippedCount: number;
  errors: string[];
}

const SHEET_TX_TYPE_MAP: Record<string, TxType> = {
  BUY: 'BUY',
  SELL: 'SELL',
  DEPOSIT: 'DEPOSIT',
  WITHDRAWAL: 'WITHDRAWAL',
  DIVIDEND: 'DIVIDEND',
  INTEREST: 'INTEREST',
  FEE: 'FEE',
  TAX: 'TAX',
  STOCK_SPLIT: 'STOCK_SPLIT',
  REVERSE_SPLIT: 'REVERSE_SPLIT',
  RIGHTS: 'RIGHTS_ISSUE',
  RIGHTS_ISSUE: 'RIGHTS_ISSUE',
  BONUS: 'BONUS_SHARES',
  BONUS_SHARES: 'BONUS_SHARES',
  TRANSFER_IN: 'TRANSFER_IN',
  TRANSFER_OUT: 'TRANSFER_OUT',
};

function normalizeSheetNumber(raw: string | undefined): number {
  const s = String(raw ?? '').trim().replace(/rp/gi, '').replace(/\s+/g, '');
  if (!s) return 0;
  // Handle Indonesian "1.250.000,50" vs US "1,250,000.50" or "9500"
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  let normalized = s;
  if (hasComma && hasDot) {
    normalized = s.lastIndexOf(',') > s.lastIndexOf('.')
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/,/g, '');
  } else if (hasComma) {
    const parts = s.split(',');
    normalized = parts[parts.length - 1].length === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (hasDot) {
    const dotParts = s.split('.');
    if (dotParts.length > 2 || (dotParts.length === 2 && dotParts[1].length === 3)) {
      normalized = s.replace(/\./g, '');
    }
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function normalizeSheetDate(raw: string | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const isoPrefix = s.match(/^(\d{4}-\d{2}-\d{2})[T\s]/);
  if (isoPrefix) return isoPrefix[1];
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    return `${dmy[3]}-${month}-${day}`;
  }
  return null;
}

export function txDedupeSignature(tx: {
  txDate: string;
  txType: string;
  symbol?: string | null;
  units: number;
  price: number;
}): string {
  const d = String(tx.txDate).slice(0, 10);
  const t = String(tx.txType).trim().toUpperCase();
  const sym = String(tx.symbol ?? '').trim().toUpperCase().replace(/^-$/, '');
  return `${d}|${t}|${sym}|${Math.round(Number(tx.units ?? 0))}|${Math.round(Number(tx.price ?? 0))}`;
}

export function parsePortfolioTransactionsFromSheetRows(
  rows: string[][],
  existingTransactions: Array<{
    txDate: string;
    txType: string;
    symbol?: string | null;
    units: number;
    price: number;
  }> = []
): SheetTransactionParseResult {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { newTransactions: [], duplicateCount: 0, skippedCount: 0, errors: [] };
  }

  const headerCells = rows[0].map((c) => String(c ?? '').trim().toLowerCase());
  const findCol = (keywords: string[], fallbackIdx: number) => {
    const idx = headerCells.findIndex((h) => keywords.some((kw) => h.includes(kw)));
    return idx >= 0 ? idx : fallbackIdx;
  };

  const hasRecognizedHeader = headerCells.some(
    (h) => h.includes('tanggal') || h.includes('date') || h.includes('tipe') || h.includes('type') || h.includes('emiten')
  );

  const colDate = hasRecognizedHeader ? findCol(['tanggal', 'date'], 0) : 0;
  const colType = hasRecognizedHeader ? findCol(['tipe', 'type', 'jenis'], 1) : 1;
  const colSymbol = hasRecognizedHeader ? findCol(['emiten', 'symbol', 'ticker', 'kode'], 2) : 2;
  const colUnits = hasRecognizedHeader ? findCol(['unit', 'lembar', 'shares', 'qty'], 3) : 3;
  const colPrice = hasRecognizedHeader ? findCol(['harga', 'price', 'nominal'], 4) : 4;
  const colFee = hasRecognizedHeader ? findCol(['biaya', 'fee'], 5) : 5;
  const colTax = hasRecognizedHeader ? findCol(['pajak', 'tax'], 6) : 6;
  const colNotes = hasRecognizedHeader ? findCol(['catatan', 'note', 'ket'], 7) : 7;

  const existingSigs = new Set(existingTransactions.map((t) => txDedupeSignature(t)));
  const seenInSheet = new Set<string>();
  const newTransactions: ParsedSheetTransaction[] = [];
  const errors: string[] = [];
  let duplicateCount = 0;
  let skippedCount = 0;

  const startRow = hasRecognizedHeader ? 1 : 0;
  for (let i = startRow; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !String(c ?? '').trim())) continue;

    const txDate = normalizeSheetDate(row[colDate]);
    const rawType = String(row[colType] ?? '').trim().toUpperCase();
    const txType = SHEET_TX_TYPE_MAP[rawType];
    if (!txDate || !txType) {
      skippedCount++;
      errors.push(`Baris ${i + 1}: tanggal atau tipe "${rawType || 'kosong'}" tidak dikenali.`);
      continue;
    }

    const rawSym = String(row[colSymbol] ?? '').trim().toUpperCase().replace(/\.JK$/i, '');
    const symbol = rawSym && rawSym !== '-' && rawSym !== 'NONE' ? rawSym : null;
    const isEquityTx =
      txType === 'BUY' || txType === 'SELL' || txType === 'RIGHTS_ISSUE' || txType === 'BONUS_SHARES';
    if (isEquityTx && !symbol) {
      skippedCount++;
      errors.push(`Baris ${i + 1}: transaksi ${txType} wajib mencantumkan kode emiten.`);
      continue;
    }

    const units = Math.abs(normalizeSheetNumber(row[colUnits]));
    const price = Math.abs(normalizeSheetNumber(row[colPrice]));
    const feeAmount = Math.max(0, Math.round(normalizeSheetNumber(row[colFee])));
    const taxAmount = Math.max(0, Math.round(normalizeSheetNumber(row[colTax])));
    const notes = String(row[colNotes] ?? '').trim() || null;

    if ((isEquityTx && (units <= 0 || price <= 0)) || (!isEquityTx && units <= 0 && price <= 0)) {
      skippedCount++;
      errors.push(`Baris ${i + 1}: unit atau harga tidak valid.`);
      continue;
    }

    const normalized: ParsedSheetTransaction = {
      txType,
      txDate,
      symbol,
      units: isEquityTx ? Math.round(units) : Math.max(1, Math.round(units || 1)),
      price: Math.round(price),
      feeAmount,
      taxAmount,
      notes,
    };

    const sig = txDedupeSignature(normalized);
    if (existingSigs.has(sig) || seenInSheet.has(sig)) {
      duplicateCount++;
      continue;
    }
    seenInSheet.add(sig);
    newTransactions.push(normalized);
  }

  return { newTransactions, duplicateCount, skippedCount, errors };
}

export async function readGoogleSheetRowsForImport(
  accessToken: string,
  spreadsheetId: string,
  tabTitle: string
): Promise<string[][]> {
  const escapedTab = `'${tabTitle.replace(/'/g, "''")}'!A1:L255`;
  const data = await sheetsFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(escapedTab)}`,
    accessToken
  );
  return Array.isArray(data.values) ? data.values : [];
}

export async function syncAllPortfolioTabsToSheet(
  accessToken: string,
  spreadsheetId: string,
  portfolio: PortfolioRecord
): Promise<{ updatedCells: number; updatedTabs: string[] }> {
  const meta = await inspectGoogleSpreadsheet(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheets.map((s) => s.title));
  const requiredTabs = ['Ringkasan', 'Kepemilikan', 'Transaksi'];
  const missingTabs = requiredTabs.filter((title) => !existingTitles.has(title));

  if (missingTabs.length > 0) {
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({ addSheet: { properties: { title } } })),
        }),
      }
    );
  }

  const { summaryRows, holdingRows, txRows } = buildPortfolioSheetData(portfolio);
  await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: ["'Ringkasan'!A1:L100", "'Kepemilikan'!A1:L500", "'Transaksi'!A1:L500"],
      }),
    }
  );

  const batchRes = await sheetsFetch<{ totalUpdatedCells?: number }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: "'Ringkasan'!A1", values: summaryRows },
          { range: "'Kepemilikan'!A1", values: holdingRows },
          { range: "'Transaksi'!A1", values: txRows },
        ],
      }),
    }
  );

  return {
    updatedCells: Number(batchRes.totalUpdatedCells ?? 0),
    updatedTabs: requiredTabs,
  };
}

