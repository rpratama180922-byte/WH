import type { LedgerTransaction, TxType } from './finance.ts';

export type BrokerCsvPresetId =
  | 'AUTO'
  | 'STOCKBIT'
  | 'MIRAE_HOTS'
  | 'IPOT'
  | 'MANDIRI_MOST'
  | 'AJAIB'
  | 'BCA_SEKURITAS'
  | 'GENERIC';

export type CsvColumnField =
  | 'date'
  | 'txType'
  | 'symbol'
  | 'quantity'
  | 'price'
  | 'fee'
  | 'tax'
  | 'netAmount'
  | 'notes';

export type ColumnMapping = Partial<Record<CsvColumnField, number>>;

export interface ParsedCsvDocument {
  delimiter: ',' | ';' | '\t';
  headerRowIndex: number;
  headers: string[];
  rawRows: string[][];
  detectedBroker: BrokerCsvPresetId;
  detectedUnitIsLot: boolean;
  suggestedMapping: ColumnMapping;
}

export interface BrokerParsedTransactionRow {
  rowNumber: number;
  txDate: string | null;
  txType: TxType | null;
  symbol: string | null;
  rawQuantity: number;
  units: number; // always in shares (lembar)
  price: number;
  feeAmount: number;
  taxAmount: number;
  notes: string | null;
  isDuplicate: boolean;
  status: 'VALID' | 'DUPLICATE' | 'UNKNOWN_SYMBOL' | 'INVALID_ROW';
  errorReason?: string;
}

export const BROKER_PRESET_LABELS: Record<BrokerCsvPresetId, string> = {
  AUTO: 'Deteksi Otomatis',
  STOCKBIT: 'Stockbit Sekuritas',
  MIRAE_HOTS: 'Mirae Asset (HOTS / Neo HOTS)',
  IPOT: 'Indo Premier (IPOT)',
  MANDIRI_MOST: 'Mandiri Sekuritas (MOST)',
  AJAIB: 'Ajaib Sekuritas',
  BCA_SEKURITAS: 'BCA Sekuritas (BEST)',
  GENERIC: 'Format CSV Umum',
};

export const BROKER_SAMPLE_CSVS: Record<'STOCKBIT' | 'MIRAE_HOTS' | 'IPOT' | 'MANDIRI_MOST', string> = {
  STOCKBIT: [
    'Date,Action,Stock,Lot,Price,Fee,Tax,Notes',
    '2025-02-03,DEPOSIT,,0,25000000,0,0,Top Up RDN BCA',
    '2025-02-05,BUY,BBCA,10,9450,14175,0,Akumulasi pembukaan posisi',
    '2025-02-12,BUY,BMRI,15,5850,13163,0,Tambah posisi perbankan',
    '2025-03-18,DIVIDEND,BBCA,10,250,0,0,Dividen Final',
  ].join('\n'),
  MIRAE_HOTS: [
    'PT Mirae Asset Sekuritas Indonesia - Trade Confirmation',
    'Trade Date;B/S;Stock Code;Vol (Lot);Match Price;Commission;Levy/VAT;Net Amount',
    '03/02/2025;B;BBRI;20;4.150;12.450;3.569;83.016.019',
    '10/02/2025;B;TLKM;30;2.620;11.790;3.380;78.615.170',
    '24/02/2025;S;BBRI;5;4.320;5.400;2.160;21.592.440',
  ].join('\n'),
  IPOT: [
    'Tanggal,Jenis,Kode Saham,Jumlah (Lembar),Harga,Biaya Broker,Pajak,Keterangan',
    '2025-02-04,BELI,ASII,2000,4850,14550,0,Eksekusi reguler IPOT',
    '2025-02-14,BELI,BBCA,500,9500,7125,0,Averaging',
    '2025-02-20,JUAL,ASII,1000,5050,12625,5050,Take profit sebagian',
  ].join('\n'),
  MANDIRI_MOST: [
    'Transaction Date,Side,Ticker,Qty(Lot),Price,Fee,Tax,Remark',
    '05-02-2025,BUY,BMRI,12,5900,10620,0,MOST Mobile',
    '19-02-2025,BUY,ICBP,5,11200,8400,0,Defensive consumer',
  ].join('\n'),
};

function stripBom(text: string): string {
  return text.replace(/^\uFEFF/, '');
}

function detectDelimiter(lines: string[]): ',' | ';' | '\t' {
  const sample = lines.slice(0, Math.min(8, lines.length));
  const counts = { ',': 0, ';': 0, '\t': 0 };
  for (const line of sample) {
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (!inQuotes && (ch === ',' || ch === ';' || ch === '\t')) {
        counts[ch]++;
      }
    }
  }
  if (counts[';'] > counts[','] && counts[';'] >= counts['\t']) return ';';
  if (counts['\t'] > counts[','] && counts['\t'] >= counts[';']) return '\t';
  return ',';
}

function splitDelimitedLine(line: string, delimiter: ',' | ';' | '\t'): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\[\]()]/g, ' ')
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim();
}

const FIELD_HEADER_PATTERNS: Record<CsvColumnField, RegExp[]> = {
  date: [/^date$/, /trade date/, /tx date/, /transaction date/, /tgl/, /tanggal/, /settlement/],
  txType: [/^action$/, /^side$/, /^type$/, /^b\/s$/, /^bs$/, /jenis/, /tipe/, /transaksi/, /direction/],
  symbol: [/^stock$/, /stock code/, /^ticker$/, /^symbol$/, /kode saham/, /^kode$/, /^emiten$/, /^sec code$/],
  quantity: [/^lot$/, /vol lot/, /qty lot/, /jumlah lot/, /^qty$/, /^vol$/, /^volume$/, /jumlah/, /shares/, /lembar/, /unit/],
  price: [/match price/, /^price$/, /^harga$/, /exec price/, /avg price/, /^nominal$/],
  fee: [/^fee$/, /commission/, /komisi/, /broker fee/, /biaya broker/, /^biaya$/],
  tax: [/^tax$/, /levy/, /vat/, /^pajak$/, /pph/],
  netAmount: [/net amount/, /total/, /nilai bersih/, /^amount$/],
  notes: [/^notes?$/, /^remark$/, /^keterangan$/, /^memo$/, /catatan/, /desc/],
};

function scoreHeaderRow(cells: string[]): number {
  let score = 0;
  const nonEmpty = cells.filter((c) => c.trim().length > 0);
  if (nonEmpty.length < 3) return 0;

  const normalized = cells.map(normalizeHeader);
  for (const h of normalized) {
    if (!h) continue;
    for (const patterns of Object.values(FIELD_HEADER_PATTERNS)) {
      if (patterns.some((p) => p.test(h))) {
        score += 1;
        break;
      }
    }
  }
  return score;
}

function detectBrokerPreset(fullText: string, headers: string[]): BrokerCsvPresetId {
  const joined = `${fullText.slice(0, 600).toLowerCase()} ${headers.join(' ').toLowerCase()}`;
  if (joined.includes('mirae') || joined.includes('hots') || joined.includes('match price')) {
    return 'MIRAE_HOTS';
  }
  if (joined.includes('indo premier') || joined.includes('ipot') || joined.includes('kode saham')) {
    return 'IPOT';
  }
  if (joined.includes('mandiri') || joined.includes('most') || joined.includes('qty(lot)')) {
    return 'MANDIRI_MOST';
  }
  if (joined.includes('stockbit') || (joined.includes('action') && joined.includes('stock') && joined.includes('lot'))) {
    return 'STOCKBIT';
  }
  if (joined.includes('ajaib')) return 'AJAIB';
  if (joined.includes('bca sekuritas') || joined.includes('best')) return 'BCA_SEKURITAS';
  return 'GENERIC';
}

export function suggestColumnMapping(headers: string[]): { mapping: ColumnMapping; detectedUnitIsLot: boolean } {
  const mapping: ColumnMapping = {};
  const normalized = headers.map(normalizeHeader);
  const usedCols = new Set<number>();

  const fieldsOrder: CsvColumnField[] = [
    'date',
    'txType',
    'symbol',
    'quantity',
    'price',
    'fee',
    'tax',
    'netAmount',
    'notes',
  ];

  for (const field of fieldsOrder) {
    const patterns = FIELD_HEADER_PATTERNS[field];
    const matchIdx = normalized.findIndex((h, idx) => !usedCols.has(idx) && h && patterns.some((p) => p.test(h)));
    if (matchIdx >= 0) {
      mapping[field] = matchIdx;
      usedCols.add(matchIdx);
    }
  }

  let detectedUnitIsLot = true;
  if (mapping.quantity !== undefined) {
    const qHead = normalized[mapping.quantity] ?? '';
    if (qHead.includes('lembar') || qHead.includes('share') || qHead.includes('unit')) {
      detectedUnitIsLot = false;
    } else if (qHead.includes('lot')) {
      detectedUnitIsLot = true;
    }
  }

  return { mapping, detectedUnitIsLot };
}

export function parseBrokerCsvText(rawText: string, presetOverride: BrokerCsvPresetId = 'AUTO'): ParsedCsvDocument {
  const clean = stripBom(rawText).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const nonEmptyLines = clean.split('\n').filter((line) => line.trim().length > 0);
  if (nonEmptyLines.length === 0) {
    return {
      delimiter: ',',
      headerRowIndex: 0,
      headers: [],
      rawRows: [],
      detectedBroker: 'GENERIC',
      detectedUnitIsLot: true,
      suggestedMapping: {},
    };
  }

  const delimiter = detectDelimiter(nonEmptyLines);
  const parsedLines = nonEmptyLines.map((line) => splitDelimitedLine(line, delimiter));

  let bestHeaderIdx = 0;
  let bestScore = -1;
  const scanLimit = Math.min(10, parsedLines.length);
  for (let i = 0; i < scanLimit; i++) {
    const s = scoreHeaderRow(parsedLines[i]);
    if (s > bestScore) {
      bestScore = s;
      bestHeaderIdx = i;
    }
  }

  const headers = parsedLines[bestHeaderIdx] ?? [];
  const rawRows = parsedLines.slice(bestHeaderIdx + 1).filter((r) => r.some((c) => c.trim().length > 0));
  const detectedBroker =
    presetOverride !== 'AUTO' ? presetOverride : detectBrokerPreset(clean, headers);
  const { mapping, detectedUnitIsLot } = suggestColumnMapping(headers);

  return {
    delimiter,
    headerRowIndex: bestHeaderIdx,
    headers,
    rawRows,
    detectedBroker,
    detectedUnitIsLot,
    suggestedMapping: mapping,
  };
}

export function parseLocalizedNumber(raw: string | undefined): number {
  if (!raw) return 0;
  let s = raw.trim();
  if (!s || s === '-' || s === '—') return 0;

  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  } else if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }

  s = s.replace(/rp\.?|idr|\s+/gi, '');

  const dots = (s.match(/\./g) ?? []).length;
  const commas = (s.match(/,/g) ?? []).length;

  if (dots > 0 && commas > 0) {
    // Whichever appears last is the decimal separator
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (dots > 1) {
    // Indonesian thousands e.g. 83.016.019
    s = s.replace(/\./g, '');
  } else if (commas > 1) {
    // US thousands e.g. 1,250,000
    s = s.replace(/,/g, '');
  } else if (dots === 1) {
    const [, dec = ''] = s.split('.');
    if (dec.length === 3) {
      // Ambiguous in Indonesia, e.g. 4.150 or 9.500 -> almost always IDR thousands on IDX stocks
      s = s.replace('.', '');
    }
  } else if (commas === 1) {
    const [, dec = ''] = s.split(',');
    if (dec.length === 3) {
      s = s.replace(',', '');
    } else {
      s = s.replace(',', '.');
    }
  }

  const parsed = Number.parseFloat(s.replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -parsed : parsed;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  mei: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  agu: '08',
  ags: '08',
  sep: '09',
  oct: '10',
  okt: '10',
  nov: '11',
  dec: '12',
  des: '12',
};

export function parseFlexibleDate(raw: string | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  // YYYY-MM-DD or YYYY/MM/DD (optionally with time)
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const [, a, b, y] = dmyMatch;
    const nA = Number(a);
    const nB = Number(b);
    // Indonesian brokers use DD/MM/YYYY; fall back to MM/DD/YYYY only if nB > 12
    const day = nB > 12 ? b : a;
    const month = nB > 12 ? a : b;
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${y}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    if (nA <= 12 && nB <= 31) {
      return `${y}-${a.padStart(2, '0')}-${b.padStart(2, '0')}`;
    }
  }

  // DD MMM YYYY (e.g. 05 Feb 2025 or 05-Mei-2025)
  const textMatch = s.match(/^(\d{1,2})[-\s]([a-zA-Z]{3,})[-\s](\d{4})/);
  if (textMatch) {
    const [, d, monRaw, y] = textMatch;
    const mon = MONTH_MAP[monRaw.slice(0, 3).toLowerCase()];
    if (mon) {
      return `${y}-${mon}-${d.padStart(2, '0')}`;
    }
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function normalizeBrokerTxType(raw: string | undefined): TxType | null {
  if (!raw) return null;
  const s = raw.trim().toUpperCase();
  if (!s) return null;

  if (s === 'B' || s === 'BUY' || s === 'BELI' || s.startsWith('BUY') || s.startsWith('B-') || s.includes('PURCHASE')) {
    return 'BUY';
  }
  if (s === 'S' || s === 'SELL' || s === 'JUAL' || s.startsWith('SELL') || s.startsWith('S-')) {
    return 'SELL';
  }
  if (s.includes('DIVID') || s === 'DIV') {
    return 'DIVIDEND';
  }
  if (s.includes('DEPOSIT') || s.includes('TOPUP') || s.includes('TOP UP') || s.includes('SETOR') || s === 'CASH IN') {
    return 'DEPOSIT';
  }
  if (s.includes('WITHDRAW') || s.includes('TARIK') || s === 'WD' || s === 'CASH OUT') {
    return 'WITHDRAWAL';
  }
  if (s.includes('INTEREST') || s.includes('BUNGA') || s.includes('JASA GIRO')) {
    return 'INTEREST';
  }
  if (s === 'FEE' || s.includes('ADMIN') || s.includes('MATERAI')) {
    return 'FEE';
  }
  if (s === 'TAX' || s.includes('PAJAK') || s.includes('PPH')) {
    return 'TAX';
  }
  if (s.includes('REVERSE') && s.includes('SPLIT')) {
    return 'REVERSE_SPLIT';
  }
  if (s.includes('SPLIT')) {
    return 'STOCK_SPLIT';
  }
  if (s.includes('RIGHT') || s.includes('HMETD')) {
    return 'RIGHTS_ISSUE';
  }
  if (s.includes('BONUS')) {
    return 'BONUS_SHARES';
  }
  if (s.includes('TRANSFER IN') || s.includes('MASUK EFEK')) {
    return 'TRANSFER_IN';
  }
  if (s.includes('TRANSFER OUT') || s.includes('KELUAR EFEK')) {
    return 'TRANSFER_OUT';
  }
  return null;
}

export function cleanIdxSymbol(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/\.JK$/i, '')
    .replace(/[^A-Z0-9]/g, '');
  if (!cleaned || cleaned === 'KAS' || cleaned === 'RDN' || cleaned === 'CASH') return null;
  // Standard BEI equities are 4 chars (or warrant/rights suffixes up to 8)
  return cleaned;
}

function buildTxDedupKey(tx: {
  txDate: string;
  txType: string;
  symbol: string | null;
  units: number;
  price: number;
}): string {
  return [
    tx.txDate.slice(0, 10),
    tx.txType,
    (tx.symbol ?? '').toUpperCase(),
    Math.round(tx.units),
    Math.round(tx.price),
  ].join('|');
}

export function buildBrokerImportPreview(params: {
  doc: ParsedCsvDocument;
  mapping: ColumnMapping;
  quantityIsLot: boolean;
  knownSymbols: Set<string>;
  existingTransactions: LedgerTransaction[];
}): BrokerParsedTransactionRow[] {
  const { doc, mapping, quantityIsLot, knownSymbols, existingTransactions } = params;

  const existingKeys = new Set(
    existingTransactions.map((t) =>
      buildTxDedupKey({
        txDate: t.txDate,
        txType: t.txType,
        symbol: t.symbol ?? null,
        units: t.units,
        price: t.price,
      })
    )
  );

  const seenImportKeys = new Set<string>();

  return doc.rawRows.map((row, idx): BrokerParsedTransactionRow => {
    const getCol = (field: CsvColumnField) => {
      const colIdx = mapping[field];
      return colIdx !== undefined ? row[colIdx] : undefined;
    };

    const txDate = parseFlexibleDate(getCol('date'));
    const txType = normalizeBrokerTxType(getCol('txType'));
    const symbol = cleanIdxSymbol(getCol('symbol'));
    const rawQty = Math.abs(parseLocalizedNumber(getCol('quantity')));
    const rawPrice = Math.abs(parseLocalizedNumber(getCol('price')));
    const rawNet = Math.abs(parseLocalizedNumber(getCol('netAmount')));
    const feeAmount = Math.abs(parseLocalizedNumber(getCol('fee')));
    const taxAmount = Math.abs(parseLocalizedNumber(getCol('tax')));
    const notes = getCol('notes')?.trim() || null;

    const isCashOnly =
      txType === 'DEPOSIT' ||
      txType === 'WITHDRAWAL' ||
      txType === 'INTEREST' ||
      txType === 'FEE' ||
      txType === 'TAX';

    const units = isCashOnly ? 0 : quantityIsLot ? rawQty * 100 : rawQty;
    let price = rawPrice;
    if (isCashOnly && price <= 0 && rawNet > 0) {
      price = rawNet;
    }

    if (!txDate || !txType) {
      return {
        rowNumber: doc.headerRowIndex + idx + 2,
        txDate,
        txType,
        symbol,
        rawQuantity: rawQty,
        units,
        price,
        feeAmount,
        taxAmount,
        notes,
        isDuplicate: false,
        status: 'INVALID_ROW',
        errorReason: !txDate ? 'Format tanggal tidak dikenali' : 'Tipe transaksi tidak dikenali',
      };
    }

    const requiresSymbol =
      txType === 'BUY' ||
      txType === 'SELL' ||
      txType === 'DIVIDEND' ||
      txType === 'STOCK_SPLIT' ||
      txType === 'REVERSE_SPLIT' ||
      txType === 'RIGHTS_ISSUE' ||
      txType === 'BONUS_SHARES' ||
      txType === 'TRANSFER_IN' ||
      txType === 'TRANSFER_OUT';

    if (requiresSymbol && !symbol) {
      return {
        rowNumber: doc.headerRowIndex + idx + 2,
        txDate,
        txType,
        symbol,
        rawQuantity: rawQty,
        units,
        price,
        feeAmount,
        taxAmount,
        notes,
        isDuplicate: false,
        status: 'INVALID_ROW',
        errorReason: 'Kode emiten wajib diisi untuk transaksi saham',
      };
    }

    if (!isCashOnly && (units <= 0 || price < 0)) {
      return {
        rowNumber: doc.headerRowIndex + idx + 2,
        txDate,
        txType,
        symbol,
        rawQuantity: rawQty,
        units,
        price,
        feeAmount,
        taxAmount,
        notes,
        isDuplicate: false,
        status: 'INVALID_ROW',
        errorReason: 'Jumlah unit harus lebih dari 0',
      };
    }

    if (isCashOnly && price <= 0) {
      return {
        rowNumber: doc.headerRowIndex + idx + 2,
        txDate,
        txType,
        symbol,
        rawQuantity: rawQty,
        units,
        price,
        feeAmount,
        taxAmount,
        notes,
        isDuplicate: false,
        status: 'INVALID_ROW',
        errorReason: 'Nominal kas harus lebih dari Rp 0',
      };
    }

    if (requiresSymbol && symbol && knownSymbols.size > 0 && !knownSymbols.has(symbol)) {
      return {
        rowNumber: doc.headerRowIndex + idx + 2,
        txDate,
        txType,
        symbol,
        rawQuantity: rawQty,
        units,
        price,
        feeAmount,
        taxAmount,
        notes,
        isDuplicate: false,
        status: 'UNKNOWN_SYMBOL',
        errorReason: `Emiten ${symbol} belum terdaftar di katalog BEI aplikasi`,
      };
    }

    const dedupKey = buildTxDedupKey({
      txDate,
      txType,
      symbol,
      units,
      price,
    });
    const isDup = existingKeys.has(dedupKey) || seenImportKeys.has(dedupKey);
    seenImportKeys.add(dedupKey);

    return {
      rowNumber: doc.headerRowIndex + idx + 2,
      txDate,
      txType,
      symbol,
      rawQuantity: rawQty,
      units,
      price,
      feeAmount,
      taxAmount,
      notes,
      isDuplicate: isDup,
      status: isDup ? 'DUPLICATE' : 'VALID',
    };
  });
}
