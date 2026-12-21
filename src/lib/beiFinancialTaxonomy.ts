/**
 * Canonical BEI (Bursa Efek Indonesia) 3-Statement Financial Taxonomy,
 * Completeness Audit Matrix, Accounting Validation Gate & Deterministic CSV/JSON Parser.
 *
 * Shared between server importer and client preview/audit UI so every WealthRio
 * deep-analysis engine (DCF, 3-Statement Forecast, Piotroski F-Score, Altman Z-Score,
 * Beneish M-Score, Sloan Accrual, DuPont 5-Factor, Working Capital CCC) uses one contract.
 */

export type CanonicalStatementType = 'INCOME' | 'BALANCE' | 'CASHFLOW';

export type FinancialProvenanceTag =
  | 'IDX_OFFICIAL'
  | 'YAHOO_FUNDAMENTALS'
  | 'PDF_AI_EXTRACTION'
  | 'AI_WEB_GROUNDED'
  | 'CSV_IMPORT'
  | 'MANUAL_ENTRY'
  | 'DERIVED_IDENTITY';

export interface CanonicalLineSpec {
  code: string;
  labelId: string;
  statementType: CanonicalStatementType;
  displayOrder: number;
  requiredForCore: boolean;
  requiredForBank: boolean;
  modelsUsing: string[];
  aliases: string[];
}

export const CANONICAL_BEI_LINES: CanonicalLineSpec[] = [
  // INCOME STATEMENT (13 lines)
  {
    code: 'REVENUE',
    labelId: 'Pendapatan Usaha / NII',
    statementType: 'INCOME',
    displayOrder: 1,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['DCF', '3-Stmt', 'Piotroski', 'Beneish', 'DuPont', 'CCC', 'Altman'],
    aliases: ['TOTAL_REVENUE', 'NET_INTEREST_INCOME', 'PENDAPATAN', 'PENDAPATAN_USAHA', 'PENJUALAN', 'REVENUES'],
  },
  {
    code: 'COGS',
    labelId: 'Beban Pokok Pendapatan (COGS)',
    statementType: 'INCOME',
    displayOrder: 2,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['CCC', 'Margin', 'Beneish'],
    aliases: ['COST_OF_REVENUE', 'COST_OF_GOODS_SOLD', 'HPP', 'BEBAN_POKOK', 'BEBAN_POKOK_PENJUALAN'],
  },
  {
    code: 'GROSS_PROFIT',
    labelId: 'Laba Bruto',
    statementType: 'INCOME',
    displayOrder: 3,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['Piotroski', 'Beneish', 'Margin'],
    aliases: ['LABA_BRUTO', 'LABA_KOTOR'],
  },
  {
    code: 'SGA',
    labelId: 'Beban Usaha / Penjualan & Umum (SG&A)',
    statementType: 'INCOME',
    displayOrder: 4,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['Beneish', 'Efisiensi'],
    aliases: ['OPERATING_EXPENSES', 'OPEX', 'SELLING_GENERAL_ADMIN', 'BEBAN_USAHA', 'BEBAN_OPERASIONAL'],
  },
  {
    code: 'OPERATING_PROFIT',
    labelId: 'Laba Usaha (EBIT)',
    statementType: 'INCOME',
    displayOrder: 5,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Altman', 'DuPont', 'ROIC', 'Solvensi', 'DCF'],
    aliases: ['EBIT', 'OPERATING_INCOME', 'LABA_USAHA', 'LABA_OPERASI'],
  },
  {
    code: 'EBITDA',
    labelId: 'EBITDA',
    statementType: 'INCOME',
    displayOrder: 6,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['EV/EBITDA', 'NetDebt/EBITDA', 'Valuasi'],
    aliases: ['NORMALIZED_EBITDA'],
  },
  {
    code: 'DEPRECIATION',
    labelId: 'Penyusutan & Amortisasi (D&A)',
    statementType: 'INCOME',
    displayOrder: 7,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['Beneish', 'EBITDA', '3-Stmt'],
    aliases: ['DA', 'DEPRECIATION_AMORTIZATION', 'RECONCILED_DEPRECIATION', 'PENYUSUTAN', 'AMORTISASI'],
  },
  {
    code: 'INTEREST_EXPENSE',
    labelId: 'Beban Bunga / Keuangan',
    statementType: 'INCOME',
    displayOrder: 8,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['InterestCoverage', 'Solvensi', 'WACC'],
    aliases: ['FINANCE_COST', 'BEBAN_BUNGA', 'BEBAN_KEUANGAN'],
  },
  {
    code: 'PRETAX_INCOME',
    labelId: 'Laba Sebelum Pajak (EBT)',
    statementType: 'INCOME',
    displayOrder: 9,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['DuPont', 'TaxBurden'],
    aliases: ['EBT', 'LABA_SEBELUM_PAJAK'],
  },
  {
    code: 'TAX_EXPENSE',
    labelId: 'Beban Pajak Penghasilan',
    statementType: 'INCOME',
    displayOrder: 10,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['EffectiveTax', 'ROIC', '3-Stmt'],
    aliases: ['TAX_PROVISION', 'INCOME_TAX', 'BEBAN_PAJAK'],
  },
  {
    code: 'NET_INCOME',
    labelId: 'Laba Bersih Tahun Berjalan',
    statementType: 'INCOME',
    displayOrder: 11,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Piotroski', 'Sloan', 'DuPont', 'PER', 'ROE', 'ROA'],
    aliases: ['PROFIT_FOR_YEAR', 'NET_PROFIT', 'LABA_BERSIH', 'LABA_TAHUN_BERJALAN'],
  },
  {
    code: 'EPS_BASIC',
    labelId: 'Laba per Saham Dasar (EPS, IDR)',
    statementType: 'INCOME',
    displayOrder: 12,
    requiredForCore: false,
    requiredForBank: true,
    modelsUsing: ['PER', 'PEG', 'Payout'],
    aliases: ['BASIC_EPS', 'EPS', 'LABA_PER_SAHAM'],
  },
  {
    code: 'DILUTED_SHARES',
    labelId: 'Jumlah Saham Dilusian (Lembar)',
    statementType: 'INCOME',
    displayOrder: 13,
    requiredForCore: false,
    requiredForBank: true,
    modelsUsing: ['DCF', 'BVPS', 'MarketCap'],
    aliases: ['SHARES_OUTSTANDING', 'WEIGHTED_AVERAGE_SHARES', 'SAHAM_BEREDAR'],
  },

  // BALANCE SHEET (16 lines)
  {
    code: 'CASH',
    labelId: 'Kas & Setara Kas',
    statementType: 'BALANCE',
    displayOrder: 1,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['DCF', 'NetDebt', 'CashRatio', 'EV'],
    aliases: ['CASH_AND_EQUIVALENTS', 'KAS', 'KAS_DAN_SETARA_KAS'],
  },
  {
    code: 'ACCOUNTS_RECEIVABLE',
    labelId: 'Piutang Usaha',
    statementType: 'BALANCE',
    displayOrder: 2,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['Beneish', 'CCC', 'DSO'],
    aliases: ['RECEIVABLES', 'TRADE_RECEIVABLES', 'PIUTANG', 'PIUTANG_USAHA'],
  },
  {
    code: 'INVENTORY',
    labelId: 'Persediaan',
    statementType: 'BALANCE',
    displayOrder: 3,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['CCC', 'DIO', 'QuickRatio'],
    aliases: ['INVENTORIES', 'PERSEDIAAN'],
  },
  {
    code: 'CURRENT_ASSETS',
    labelId: 'Total Aset Lancar',
    statementType: 'BALANCE',
    displayOrder: 4,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['CurrentRatio', 'QuickRatio', 'Altman', 'Beneish', 'Piotroski', 'NWC'],
    aliases: ['ASET_LANCAR', 'TOTAL_ASET_LANCAR'],
  },
  {
    code: 'PPE',
    labelId: 'Aset Tetap Bersih (Net PPE)',
    statementType: 'BALANCE',
    displayOrder: 5,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Beneish', '3-Stmt', 'AssetTurnover'],
    aliases: ['NET_PPE', 'FIXED_ASSETS', 'ASET_TETAP', 'ASET_TETAP_BERSIH'],
  },
  {
    code: 'INTANGIBLES',
    labelId: 'Aset Tak Berwujud & Goodwill',
    statementType: 'BALANCE',
    displayOrder: 6,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['TangibleBook', 'Moat'],
    aliases: ['GOODWILL_AND_INTANGIBLES', 'ASET_TAK_BERWUJUD'],
  },
  {
    code: 'TOTAL_ASSETS',
    labelId: 'Total Aset',
    statementType: 'BALANCE',
    displayOrder: 7,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Piotroski', 'Altman', 'Beneish', 'Sloan', 'DuPont', 'ROA', 'A=L+E'],
    aliases: ['ASSETS', 'TOTAL_ASET'],
  },
  {
    code: 'ACCOUNTS_PAYABLE',
    labelId: 'Utang Usaha',
    statementType: 'BALANCE',
    displayOrder: 8,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['CCC', 'DPO'],
    aliases: ['PAYABLES', 'TRADE_PAYABLES', 'UTANG_USAHA'],
  },
  {
    code: 'SHORT_TERM_DEBT',
    labelId: 'Utang Jangka Pendek Berbunga',
    statementType: 'BALANCE',
    displayOrder: 9,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['TotalDebt', 'RefinancingRisk'],
    aliases: ['CURRENT_DEBT', 'UTANG_JANGKA_PENDEK'],
  },
  {
    code: 'CURRENT_LIABILITIES',
    labelId: 'Total Liabilitas Jangka Pendek',
    statementType: 'BALANCE',
    displayOrder: 10,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['CurrentRatio', 'QuickRatio', 'CashRatio', 'Altman', 'Piotroski', 'NWC', 'OCF/CL'],
    aliases: ['LIABILITAS_JANGKA_PENDEK', 'TOTAL_LIABILITAS_LANCAR'],
  },
  {
    code: 'LONG_TERM_DEBT',
    labelId: 'Utang Jangka Panjang Berbunga',
    statementType: 'BALANCE',
    displayOrder: 11,
    requiredForCore: true,
    requiredForBank: false,
    modelsUsing: ['Piotroski', 'TotalDebt', 'Solvensi'],
    aliases: ['LT_DEBT', 'UTANG_JANGKA_PANJANG'],
  },
  {
    code: 'TOTAL_DEBT',
    labelId: 'Total Utang Berbunga',
    statementType: 'BALANCE',
    displayOrder: 12,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['DER', 'NetDebt', 'DCF', 'ROIC', 'Beneish'],
    aliases: ['DEBT', 'TOTAL_UTANG_BERBUNGA'],
  },
  {
    code: 'TOTAL_LIABILITIES',
    labelId: 'Total Liabilitas',
    statementType: 'BALANCE',
    displayOrder: 13,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Altman', 'A=L+E', 'Solvensi'],
    aliases: ['LIABILITIES', 'TOTAL_LIABILITAS', 'TOTAL_KEWAJIBAN'],
  },
  {
    code: 'MINORITY_INTEREST',
    labelId: 'Kepentingan Non-Pengendali (Minoritas)',
    statementType: 'BALANCE',
    displayOrder: 14,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['EV', 'A=L+E'],
    aliases: ['NON_CONTROLLING_INTEREST', 'KEPENTINGAN_NON_PENGENDALI'],
  },
  {
    code: 'RETAINED_EARNINGS',
    labelId: 'Saldo Laba (Retained Earnings)',
    statementType: 'BALANCE',
    displayOrder: 15,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Altman'],
    aliases: ['SALDO_LABA', 'LABA_DITAHAN'],
  },
  {
    code: 'TOTAL_EQUITY',
    labelId: 'Total Ekuitas',
    statementType: 'BALANCE',
    displayOrder: 16,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['ROE', 'PBV', 'DER', 'DuPont', 'Altman', 'A=L+E', 'ROIC'],
    aliases: ['EQUITY', 'STOCKHOLDERS_EQUITY', 'TOTAL_EKUITAS', 'EKUITAS'],
  },

  // CASH FLOW STATEMENT (10 lines)
  {
    code: 'CFO',
    labelId: 'Arus Kas Operasi (CFO)',
    statementType: 'CASHFLOW',
    displayOrder: 1,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['Piotroski', 'Sloan', 'Beneish', 'FCF', 'OCF/CL'],
    aliases: ['OCF', 'OPERATING_CASH_FLOW', 'ARUS_KAS_OPERASI'],
  },
  {
    code: 'CAPEX',
    labelId: 'Belanja Modal (CapEx)',
    statementType: 'CASHFLOW',
    displayOrder: 2,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['FCF', 'DCF', '3-Stmt'],
    aliases: ['CAPITAL_EXPENDITURE', 'BELANJA_MODAL'],
  },
  {
    code: 'FCF',
    labelId: 'Arus Kas Bebas (Free Cash Flow)',
    statementType: 'CASHFLOW',
    displayOrder: 3,
    requiredForCore: true,
    requiredForBank: true,
    modelsUsing: ['DCF', 'OwnerEarnings', 'APV'],
    aliases: ['FREE_CASH_FLOW'],
  },
  {
    code: 'CFI',
    labelId: 'Arus Kas Investasi (CFI)',
    statementType: 'CASHFLOW',
    displayOrder: 4,
    requiredForCore: false,
    requiredForBank: true,
    modelsUsing: ['CashFlowBridge'],
    aliases: ['INVESTING_CASH_FLOW', 'ARUS_KAS_INVESTASI'],
  },
  {
    code: 'DIVIDENDS_PAID',
    labelId: 'Dividen Tunai Dibayarkan',
    statementType: 'CASHFLOW',
    displayOrder: 5,
    requiredForCore: false,
    requiredForBank: true,
    modelsUsing: ['DDM', 'Payout', 'DividendYield'],
    aliases: ['CASH_DIVIDENDS_PAID', 'DIVIDEN_DIBAYARKAN'],
  },
  {
    code: 'DEBT_ISSUANCE',
    labelId: 'Penerimaan Utang / Obligasi',
    statementType: 'CASHFLOW',
    displayOrder: 6,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['CapitalAllocation'],
    aliases: ['ISSUANCE_OF_DEBT'],
  },
  {
    code: 'DEBT_REPAYMENT',
    labelId: 'Pembayaran Pokok Utang',
    statementType: 'CASHFLOW',
    displayOrder: 7,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['CapitalAllocation'],
    aliases: ['REPAYMENT_OF_DEBT'],
  },
  {
    code: 'SHARE_BUYBACK',
    labelId: 'Pembelian Kembali Saham (Buyback)',
    statementType: 'CASHFLOW',
    displayOrder: 8,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['ShareholderYield'],
    aliases: ['REPURCHASE_OF_CAPITAL_STOCK', 'BUYBACK'],
  },
  {
    code: 'CFF',
    labelId: 'Arus Kas Pendanaan (CFF)',
    statementType: 'CASHFLOW',
    displayOrder: 9,
    requiredForCore: false,
    requiredForBank: true,
    modelsUsing: ['CashFlowBridge'],
    aliases: ['FINANCING_CASH_FLOW', 'ARUS_KAS_PENDANAAN'],
  },
  {
    code: 'NET_CHANGE_CASH',
    labelId: 'Perubahan Bersih Kas & Setara Kas',
    statementType: 'CASHFLOW',
    displayOrder: 10,
    requiredForCore: false,
    requiredForBank: false,
    modelsUsing: ['CashFlowBridge'],
    aliases: ['CHANGES_IN_CASH', 'PERUBAHAN_KAS'],
  },
];

export const CANONICAL_LINE_MAP = new Map<string, CanonicalLineSpec>(
  CANONICAL_BEI_LINES.map((l) => [l.code, l])
);

export function resolveCanonicalLineCode(rawKey: string): string | null {
  const norm = rawKey
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!norm) return null;
  if (CANONICAL_LINE_MAP.has(norm)) return norm;
  for (const spec of CANONICAL_BEI_LINES) {
    if (spec.aliases.includes(norm)) return spec.code;
  }
  return null;
}

export interface NormalizedBeiPeriodBundle {
  fiscalYear: number;
  fiscalQuarter: number; // 0 = ANNUAL, 1..4 = QUARTERLY
  periodType: 'ANNUAL' | 'QUARTERLY';
  periodLabel: string;
  asOfDate: string; // YYYY-MM-DD
  publicationDate: string; // YYYY-MM-DD
  currency: 'IDR';
  reportedCurrency: string;
  isAudited: boolean;
  sourceProvider: FinancialProvenanceTag | string;
  values: Record<string, number | null>;
  derivedKeys: string[];
  notes?: string;
}

export interface DeepModelReadiness {
  modelId: string;
  modelName: string;
  ready: boolean;
  coveragePct: number;
  missingFields: string[];
  note: string;
}

export interface FinancialValidationCheck {
  code: string;
  label: string;
  status: 'PASS' | 'WARN' | 'FAIL' | 'INFO';
  detail: string;
}

export interface FinancialCompletenessAudit {
  symbol: string;
  isFinancialSector: boolean;
  overallScorePct: number;
  totalTrackedFields: number;
  presentFieldsCount: number;
  derivedFieldsCount: number;
  periodsCount: number;
  yearsCovered: number[];
  latestFiscalYear: number | null;
  missingCoreFields: Array<{ code: string; labelId: string; statementType: CanonicalStatementType }>;
  modelReadiness: DeepModelReadiness[];
  checks: FinancialValidationCheck[];
}

export function isBankOrFinancialSector(sectorName: string): boolean {
  const lower = (sectorName || '').toLowerCase();
  return lower.includes('keuangan') || lower.includes('bank') || lower.includes('financial') || lower.includes('asuransi');
}

function isNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Derives ONLY mathematically exact accounting identities when missing,
 * recording each derived key in `derivedKeys` for full transparency.
 */
export function reconcileBeiPeriodValues(
  period: NormalizedBeiPeriodBundle,
  isBank: boolean
): NormalizedBeiPeriodBundle {
  const v: Record<string, number | null> = { ...period.values };
  const derived = new Set<string>(period.derivedKeys || []);

  const setDerived = (key: string, val: number) => {
    if (!isNum(v[key]) && Number.isFinite(val)) {
      v[key] = key === 'EPS_BASIC' ? Number(val.toFixed(4)) : Math.round(val);
      derived.add(key);
    }
  };

  // Income Statement exact identities
  if (!isBank) {
    if (!isNum(v.GROSS_PROFIT) && isNum(v.REVENUE) && isNum(v.COGS)) {
      setDerived('GROSS_PROFIT', v.REVENUE - Math.abs(v.COGS));
    }
    if (!isNum(v.COGS) && isNum(v.REVENUE) && isNum(v.GROSS_PROFIT)) {
      setDerived('COGS', Math.max(0, v.REVENUE - v.GROSS_PROFIT));
    }
    if (!isNum(v.SGA) && isNum(v.GROSS_PROFIT) && isNum(v.OPERATING_PROFIT)) {
      const sgaImplied = v.GROSS_PROFIT - v.OPERATING_PROFIT;
      if (sgaImplied >= 0) setDerived('SGA', sgaImplied);
    }
  }
  if (!isNum(v.EBITDA) && isNum(v.OPERATING_PROFIT) && isNum(v.DEPRECIATION)) {
    setDerived('EBITDA', v.OPERATING_PROFIT + Math.abs(v.DEPRECIATION));
  }
  if (!isNum(v.OPERATING_PROFIT) && isNum(v.EBITDA) && isNum(v.DEPRECIATION)) {
    setDerived('OPERATING_PROFIT', v.EBITDA - Math.abs(v.DEPRECIATION));
  }
  if (!isNum(v.TAX_EXPENSE) && isNum(v.PRETAX_INCOME) && isNum(v.NET_INCOME)) {
    setDerived('TAX_EXPENSE', v.PRETAX_INCOME - v.NET_INCOME);
  }
  if (!isNum(v.EPS_BASIC) && isNum(v.NET_INCOME) && isNum(v.DILUTED_SHARES) && v.DILUTED_SHARES > 0) {
    setDerived('EPS_BASIC', v.NET_INCOME / v.DILUTED_SHARES);
  }

  // Balance Sheet exact identities
  if (!isNum(v.TOTAL_DEBT) && (isNum(v.SHORT_TERM_DEBT) || isNum(v.LONG_TERM_DEBT))) {
    setDerived('TOTAL_DEBT', Math.max(0, v.SHORT_TERM_DEBT ?? 0) + Math.max(0, v.LONG_TERM_DEBT ?? 0));
  }
  if (!isNum(v.SHORT_TERM_DEBT) && isNum(v.TOTAL_DEBT) && isNum(v.LONG_TERM_DEBT)) {
    const std = v.TOTAL_DEBT - v.LONG_TERM_DEBT;
    if (std >= 0) setDerived('SHORT_TERM_DEBT', std);
  }
  if (!isNum(v.LONG_TERM_DEBT) && isNum(v.TOTAL_DEBT) && isNum(v.SHORT_TERM_DEBT)) {
    const ltd = v.TOTAL_DEBT - v.SHORT_TERM_DEBT;
    if (ltd >= 0) setDerived('LONG_TERM_DEBT', ltd);
  }
  if (!isNum(v.TOTAL_LIABILITIES) && isNum(v.TOTAL_ASSETS) && isNum(v.TOTAL_EQUITY)) {
    const minInt = isNum(v.MINORITY_INTEREST) ? v.MINORITY_INTEREST : 0;
    const liab = v.TOTAL_ASSETS - v.TOTAL_EQUITY - minInt;
    if (liab >= 0) setDerived('TOTAL_LIABILITIES', liab);
  }
  if (!isNum(v.TOTAL_EQUITY) && isNum(v.TOTAL_ASSETS) && isNum(v.TOTAL_LIABILITIES)) {
    const minInt = isNum(v.MINORITY_INTEREST) ? v.MINORITY_INTEREST : 0;
    setDerived('TOTAL_EQUITY', v.TOTAL_ASSETS - v.TOTAL_LIABILITIES - minInt);
  }

  // Cash Flow exact identities
  if (isNum(v.CAPEX) && v.CAPEX > 0) {
    // Canonical sign convention in WealthRio: CAPEX is negative cash outflow
    v.CAPEX = -Math.abs(v.CAPEX);
  }
  if (isNum(v.DIVIDENDS_PAID) && v.DIVIDENDS_PAID > 0) {
    v.DIVIDENDS_PAID = -Math.abs(v.DIVIDENDS_PAID);
  }
  if (!isNum(v.FCF) && isNum(v.CFO) && isNum(v.CAPEX)) {
    setDerived('FCF', v.CFO - Math.abs(v.CAPEX));
  }
  if (!isNum(v.CFO) && isNum(v.FCF) && isNum(v.CAPEX)) {
    setDerived('CFO', v.FCF + Math.abs(v.CAPEX));
  }
  if (!isNum(v.NET_CHANGE_CASH) && isNum(v.CFO) && isNum(v.CFI) && isNum(v.CFF)) {
    setDerived('NET_CHANGE_CASH', v.CFO + v.CFI + v.CFF);
  }

  return {
    ...period,
    values: v,
    derivedKeys: Array.from(derived),
  };
}

export function auditFinancialCompleteness(
  symbol: string,
  sectorName: string,
  periods: NormalizedBeiPeriodBundle[]
): FinancialCompletenessAudit {
  const isBank = isBankOrFinancialSector(sectorName);
  const annuals = periods
    .filter((p) => p.periodType === 'ANNUAL')
    .sort((a, b) => a.fiscalYear - b.fiscalYear);
  const yearsCovered = annuals.map((p) => p.fiscalYear);
  const latest = annuals[annuals.length - 1] ?? null;
  const prev = annuals.length >= 2 ? annuals[annuals.length - 2] : null;

  const requiredLines = CANONICAL_BEI_LINES.filter((l) => (isBank ? l.requiredForBank : l.requiredForCore));
  const missingCoreFields: FinancialCompletenessAudit['missingCoreFields'] = [];
  let presentFieldsCount = 0;

  if (latest) {
    for (const line of requiredLines) {
      if (isNum(latest.values[line.code])) {
        presentFieldsCount++;
      } else {
        missingCoreFields.push({
          code: line.code,
          labelId: line.labelId,
          statementType: line.statementType,
        });
      }
    }
  } else {
    for (const line of requiredLines) {
      missingCoreFields.push({
        code: line.code,
        labelId: line.labelId,
        statementType: line.statementType,
      });
    }
  }

  const overallScorePct =
    requiredLines.length > 0 ? Math.round((presentFieldsCount / requiredLines.length) * 100) : 0;

  const evalModel = (
    modelId: string,
    modelName: string,
    requiredCodes: string[],
    needsPriorYear: boolean,
    bankSkipNote?: string
  ): DeepModelReadiness => {
    if (isBank && bankSkipNote) {
      return {
        modelId,
        modelName,
        ready: true,
        coveragePct: 100,
        missingFields: [],
        note: bankSkipNote,
      };
    }
    if (!latest) {
      return {
        modelId,
        modelName,
        ready: false,
        coveragePct: 0,
        missingFields: requiredCodes,
        note: 'Belum ada laporan tahunan tersimpan.',
      };
    }
    const missing = requiredCodes.filter((c) => !isNum(latest.values[c]));
    if (needsPriorYear && !prev) {
      missing.push('PRIOR_YEAR_DATA');
    }
    const totalChecks = requiredCodes.length + (needsPriorYear ? 1 : 0);
    const pct = Math.round(((totalChecks - missing.length) / Math.max(1, totalChecks)) * 100);
    return {
      modelId,
      modelName,
      ready: missing.length === 0,
      coveragePct: pct,
      missingFields: missing,
      note:
        missing.length === 0
          ? 'Seluruh input laporan lengkap & tervalidasi.'
          : `Kurang ${missing.length} input untuk perhitungan presisi penuh.`,
    };
  };

  const modelReadiness: DeepModelReadiness[] = [
    evalModel('DCF_3STMT', 'DCF FCFF & Proyeksi 3-Statement', ['REVENUE', 'NET_INCOME', 'CASH', 'TOTAL_DEBT', 'TOTAL_EQUITY', 'CFO', 'CAPEX', 'FCF'], true),
    evalModel('PIOTROSKI', 'Piotroski F-Score (9 Sinyal)', ['REVENUE', 'NET_INCOME', 'TOTAL_ASSETS', 'CFO', 'TOTAL_DEBT', 'CURRENT_ASSETS', 'CURRENT_LIABILITIES', 'GROSS_PROFIT'], true, isBank ? 'Bank dinilai dengan varian profitabilitas/ROE/efisiensi.' : undefined),
    evalModel('ALTMAN_Z', 'Altman Z-Score (Distres)', ['REVENUE', 'OPERATING_PROFIT', 'TOTAL_ASSETS', 'TOTAL_LIABILITIES', 'CURRENT_ASSETS', 'CURRENT_LIABILITIES', 'RETAINED_EARNINGS', 'TOTAL_EQUITY'], false, isBank ? 'Tidak berlaku standar untuk Bank (gunakan CAR/NPL).' : undefined),
    evalModel('BENEISH_M', 'Beneish M-Score (Forensik Laba)', ['REVENUE', 'GROSS_PROFIT', 'SGA', 'DEPRECIATION', 'NET_INCOME', 'CFO', 'TOTAL_ASSETS', 'CURRENT_ASSETS', 'ACCOUNTS_RECEIVABLE', 'PPE', 'TOTAL_DEBT'], true, isBank ? 'Tidak berlaku standar untuk Bank (gunakan kualitas aset/CKPN).' : undefined),
    evalModel('DUPONT_5F', 'DuPont 5-Faktor & Kualitas Akrual', ['REVENUE', 'OPERATING_PROFIT', 'PRETAX_INCOME', 'NET_INCOME', 'TOTAL_ASSETS', 'TOTAL_EQUITY', 'CFO'], true),
    evalModel('WC_CCC', 'Siklus Konversi Kas (DSO/DIO/DPO)', ['REVENUE', 'COGS', 'ACCOUNTS_RECEIVABLE', 'INVENTORY', 'ACCOUNTS_PAYABLE'], false, isBank ? 'Tidak berlaku untuk jasa keuangan/perbankan.' : undefined),
  ];

  // Validation Checks
  const checks: FinancialValidationCheck[] = [];
  if (annuals.length === 0) {
    checks.push({
      code: 'PERIODS',
      label: 'Cakupan Periode Fiskal',
      status: 'FAIL',
      detail: 'Belum ada laporan tahunan yang tersedia.',
    });
  } else {
    checks.push({
      code: 'PERIODS',
      label: 'Cakupan Periode Fiskal',
      status: annuals.length >= 3 ? 'PASS' : 'WARN',
      detail: `${annuals.length} tahun fiskal tersedia (${yearsCovered[0]}–${yearsCovered[yearsCovered.length - 1]}).`,
    });
  }

  if (latest) {
    const ta = latest.values.TOTAL_ASSETS;
    const tl = latest.values.TOTAL_LIABILITIES;
    const eq = latest.values.TOTAL_EQUITY;
    const mi = latest.values.MINORITY_INTEREST ?? 0;
    if (isNum(ta) && ta > 0 && isNum(tl) && isNum(eq)) {
      const rhs = tl + eq + (isNum(mi) ? mi : 0);
      const diffPct = (Math.abs(ta - rhs) / ta) * 100;
      checks.push({
        code: 'BS_IDENTITY',
        label: 'Identitas Neraca (A = L + E + Non-Pengendali)',
        status: diffPct <= 0.5 ? 'PASS' : diffPct <= 2.5 ? 'WARN' : 'FAIL',
        detail:
          diffPct <= 0.5
            ? `Seimbang sempurna (selisih ${diffPct.toFixed(3)}% dari Total Aset).`
            : `Selisih ${diffPct.toFixed(2)}% dari Total Aset — periksa pos minoritas atau pembulatan.`,
      });
    } else {
      checks.push({
        code: 'BS_IDENTITY',
        label: 'Identitas Neraca (A = L + E)',
        status: 'WARN',
        detail: 'Total Aset / Liabilitas / Ekuitas belum lengkap untuk rekonsiliasi.',
      });
    }

    const cfo = latest.values.CFO;
    const capex = latest.values.CAPEX;
    const fcf = latest.values.FCF;
    if (isNum(cfo) && isNum(capex) && isNum(fcf)) {
      const expectedFcf = cfo - Math.abs(capex);
      const base = Math.max(Math.abs(cfo), Math.abs(fcf), 1);
      const errPct = (Math.abs(fcf - expectedFcf) / base) * 100;
      checks.push({
        code: 'CF_FCF',
        label: 'Rekonsiliasi FCF (CFO − CapEx)',
        status: errPct <= 2.0 ? 'PASS' : 'WARN',
        detail:
          errPct <= 2.0
            ? 'Free Cash Flow konsisten dengan CFO − Belanja Modal.'
            : `Selisih ${errPct.toFixed(1)}% antara FCF terlapor dan CFO − |CapEx|.`,
      });
    }

    if (isNum(latest.values.REVENUE)) {
      checks.push({
        code: 'REV_SIGN',
        label: 'Validitas Pendapatan Usaha',
        status: latest.values.REVENUE > 0 ? 'PASS' : 'WARN',
        detail:
          latest.values.REVENUE > 0
            ? `Pendapatan FY${latest.fiscalYear} positif dan valid.`
            : `Pendapatan FY${latest.fiscalYear} bernilai <= 0.`,
      });
    }
  }

  return {
    symbol,
    isFinancialSector: isBank,
    overallScorePct,
    totalTrackedFields: requiredLines.length,
    presentFieldsCount,
    derivedFieldsCount: latest?.derivedKeys?.length ?? 0,
    periodsCount: periods.length,
    yearsCovered,
    latestFiscalYear: latest?.fiscalYear ?? null,
    missingCoreFields,
    modelReadiness,
    checks,
  };
}

/**
 * Parses Indonesian / international numeric strings into plain numbers.
 * Supports "(1.234,56)", "1,234,567", "-450.25", "Rp 1.500", "—" -> null.
 */
export function parseFinancialNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  if (!s || s === '-' || s === '—' || s.toUpperCase() === 'N/A' || s.toUpperCase() === 'NA') return null;
  let neg = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    neg = true;
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/rp\.?|idr|usd|\s/gi, '');
  if (s.startsWith('-')) {
    neg = true;
    s = s.slice(1);
  }
  const hasComma = s.includes(',');
  const hasDot = s.includes('.');
  if (hasComma && hasDot) {
    // Check which is decimal separator (last one wins)
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = s.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3)) {
      s = s.replace(/\./g, '');
    }
  }
  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return neg ? -num : num;
}

/**
 * Deterministic CSV / TSV / JSON parser for user-uploaded or pasted financial statement tables.
 * Expects either:
 *  - JSON array/object mapping line codes to year values
 *  - CSV/TSV with header: `line_code` (or `akun`) + year columns (`2022`, `FY2023`, `FY 2024`, etc.)
 */
export function parseFinancialCsvOrJson(
  rawText: string,
  opts?: { unitMultiplier?: number; symbol?: string; defaultProvider?: FinancialProvenanceTag }
): { periods: NormalizedBeiPeriodBundle[]; unmatchedRows: string[]; errors: string[] } {
  const text = rawText.trim();
  const multiplier = opts?.unitMultiplier && opts.unitMultiplier > 0 ? opts.unitMultiplier : 1;
  const provider = opts?.defaultProvider ?? 'CSV_IMPORT';
  const unmatchedRows: string[] = [];
  const errors: string[] = [];

  if (!text) return { periods: [], unmatchedRows, errors: ['Isi berkas atau teks tabel kosong.'] };

  // JSON format
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const rawPeriods: Array<Record<string, unknown>> = Array.isArray(parsed)
        ? (parsed as Array<Record<string, unknown>>)
        : Array.isArray((parsed as { periods?: unknown[] }).periods)
          ? ((parsed as { periods: Array<Record<string, unknown>> }).periods)
          : [];
      const periods: NormalizedBeiPeriodBundle[] = [];
      for (const rp of rawPeriods) {
        const fy = Number(rp.fiscalYear ?? rp.year);
        if (!Number.isInteger(fy) || fy < 2000 || fy > 2035) continue;
        const rawVals = (rp.values ?? rp.items ?? rp) as Record<string, unknown>;
        const values: Record<string, number | null> = {};
        for (const [k, val] of Object.entries(rawVals)) {
          if (['fiscalYear', 'year', 'fiscalQuarter', 'periodType', 'periodLabel', 'asOfDate', 'publicationDate', 'currency'].includes(k)) continue;
          const code = resolveCanonicalLineCode(k);
          if (!code) {
            unmatchedRows.push(k);
            continue;
          }
          const num = parseFinancialNumber(val);
          if (num !== null) {
            const scale = code === 'EPS_BASIC' || code === 'DILUTED_SHARES' ? 1 : multiplier;
            values[code] = code === 'EPS_BASIC' ? Number((num * scale).toFixed(4)) : Math.round(num * scale);
          }
        }
        periods.push({
          fiscalYear: fy,
          fiscalQuarter: Number(rp.fiscalQuarter ?? 0) || 0,
          periodType: rp.periodType === 'QUARTERLY' ? 'QUARTERLY' : 'ANNUAL',
          periodLabel: typeof rp.periodLabel === 'string' ? rp.periodLabel : `FY ${fy}`,
          asOfDate: typeof rp.asOfDate === 'string' ? rp.asOfDate : `${fy}-12-31`,
          publicationDate: typeof rp.publicationDate === 'string' ? rp.publicationDate : `${fy + 1}-03-31`,
          currency: 'IDR',
          reportedCurrency: typeof rp.reportedCurrency === 'string' ? rp.reportedCurrency : 'IDR',
          isAudited: rp.periodType !== 'QUARTERLY',
          sourceProvider: provider,
          values,
          derivedKeys: [],
        });
      }
      if (periods.length === 0) errors.push('Format JSON tidak memiliki array `periods` dengan `fiscalYear` valid.');
      return { periods, unmatchedRows: Array.from(new Set(unmatchedRows)), errors };
    } catch (e) {
      errors.push(`Gagal membaca JSON: ${e instanceof Error ? e.message : String(e)}`);
      return { periods: [], unmatchedRows, errors };
    }
  }

  // CSV / TSV format
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { periods: [], unmatchedRows, errors: ['Minimal diperlukan 1 baris header tahun dan 1 baris akun keuangan.'] };
  }
  const delim = lines[0].includes('\t') ? '\t' : lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQ = !inQ;
      } else if (ch === delim && !inQ) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]);
  const yearCols: Array<{ colIdx: number; year: number; quarter: number }> = [];
  for (let i = 1; i < headers.length; i++) {
    const h = headers[i].toUpperCase();
    const yrMatch = h.match(/(20\d{2})/);
    if (!yrMatch) continue;
    const yr = Number(yrMatch[1]);
    const qMatch = h.match(/Q([1-4])/);
    yearCols.push({ colIdx: i, year: yr, quarter: qMatch ? Number(qMatch[1]) : 0 });
  }
  if (yearCols.length === 0) {
    return {
      periods: [],
      unmatchedRows,
      errors: ['Header CSV/TSV tidak menemukan kolom tahun (contoh: FY2022, FY2023, FY2024, 2025).'],
    };
  }

  const periodMap = new Map<string, NormalizedBeiPeriodBundle>();
  for (const yc of yearCols) {
    const key = `${yc.year}-Q${yc.quarter}`;
    periodMap.set(key, {
      fiscalYear: yc.year,
      fiscalQuarter: yc.quarter,
      periodType: yc.quarter > 0 ? 'QUARTERLY' : 'ANNUAL',
      periodLabel: yc.quarter > 0 ? `Q${yc.quarter} ${yc.year}` : `FY ${yc.year}`,
      asOfDate: yc.quarter > 0 ? `${yc.year}-${String(yc.quarter * 3).padStart(2, '0')}-30` : `${yc.year}-12-31`,
      publicationDate: `${yc.year + (yc.quarter === 0 || yc.quarter === 4 ? 1 : 0)}-03-31`,
      currency: 'IDR',
      reportedCurrency: 'IDR',
      isAudited: yc.quarter === 0,
      sourceProvider: provider,
      values: {},
      derivedKeys: [],
    });
  }

  for (let r = 1; r < lines.length; r++) {
    const cols = splitRow(lines[r]);
    const rawLabel = cols[0] ?? '';
    const code = resolveCanonicalLineCode(rawLabel);
    if (!code) {
      if (rawLabel) unmatchedRows.push(rawLabel);
      continue;
    }
    const scale = code === 'EPS_BASIC' || code === 'DILUTED_SHARES' ? 1 : multiplier;
    for (const yc of yearCols) {
      const val = parseFinancialNumber(cols[yc.colIdx]);
      if (val === null) continue;
      const p = periodMap.get(`${yc.year}-Q${yc.quarter}`)!;
      p.values[code] = code === 'EPS_BASIC' ? Number((val * scale).toFixed(4)) : Math.round(val * scale);
    }
  }

  return {
    periods: Array.from(periodMap.values()).sort((a, b) => a.fiscalYear - b.fiscalYear || a.fiscalQuarter - b.fiscalQuarter),
    unmatchedRows: Array.from(new Set(unmatchedRows)),
    errors,
  };
}
