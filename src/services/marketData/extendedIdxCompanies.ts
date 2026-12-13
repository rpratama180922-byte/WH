import type { IDXSeedCompany } from './seedCatalog.ts';

/**
 * Katalog Lanjutan 83 Perusahaan Terbuka (Emiten Tbk) Bursa Efek Indonesia
 * Diperkaya langsung dari kolektor Python multi-sumber (Yahoo Finance IDX .JK,
 * Yahoo Finance Fundamentals Timeseries, Frankfurter ECB FX, Open ExchangeRate API)
 * sehingga melengkapi total 116 Emiten Tbk lintas seluruh 11 sektor IDX-IC.
 */
export const EXTENDED_IDX_COMPANIES: IDXSeedCompany[] = [
  {
    "symbol": "BBTN",
    "name": "PT Bank Tabungan Negara (Persero) Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2009-12-17",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 14034444413,
    "basePrice": 950.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0282,
    "avgVolume": 19892627,
    "overview": "Bank BUMN spesialis pembiayaan perumahan rakyat (KPR subsidi dan non-subsidi) dengan pangsa pasar KPR terbesar di Indonesia.",
    "website": "https://www.btn.co.id",
    "headquarters": "Menara BTN, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Kredit Pemilikan Rumah (KPR)",
        "revenueSharePct": 72
      },
      {
        "name": "Kredit Korporasi & Konstruksi",
        "revenueSharePct": 18
      },
      {
        "name": "Tresuri & Jasa Perbankan",
        "revenueSharePct": 10
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Tabungan Negara (Persero) Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Negara Republik Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 60.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 40.0
      }
    ],
    "financials": {
      "revenueB": 21232.15,
      "grossProfitB": 8917.5,
      "operatingProfitB": 4621.52,
      "netIncomeB": 3501.15,
      "totalAssetsB": 527793.42,
      "totalLiabilitiesB": 491583.13,
      "totalEquityB": 36210.28,
      "totalDebtB": 47619.75,
      "cashB": 51396.57,
      "cfoB": 24324.93,
      "capexB": 1874.41,
      "revenueGrowthPct": 44.96,
      "netIncomeGrowthPct": 16.42,
      "dps": 53.57
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 50.36,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 53.57,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BDMN",
    "name": "PT Bank Danamon Indonesia Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1989-12-06",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 9773552870,
    "basePrice": 4790.0,
    "annualDrift": 0.0634,
    "dailyVol": 0.0343,
    "avgVolume": 1387370,
    "overview": "Bank swasta nasional terafiliasi grup finansial Jepang MUFG yang kuat pada segmen pembiayaan otomotif (melalui Adira), enterprise banking, dan konsumer.",
    "website": "https://www.danamon.co.id",
    "headquarters": "Menara Bank Danamon, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Enterprise & Korporasi",
        "revenueSharePct": 42
      },
      {
        "name": "Pembiayaan Konsumer & Otomotif",
        "revenueSharePct": 38
      },
      {
        "name": "UKM & Tresuri",
        "revenueSharePct": 20
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Danamon Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "MUFG Bank Ltd.",
        "holderType": "CONTROLLING",
        "ownershipPct": 92.47
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 7.53
      }
    ],
    "financials": {
      "revenueB": 22687.98,
      "grossProfitB": 9528.95,
      "operatingProfitB": 5241.34,
      "netIncomeB": 3970.71,
      "totalAssetsB": 275714.37,
      "totalLiabilitiesB": 217702.3,
      "totalEquityB": 54269.49,
      "totalDebtB": 19858.72,
      "cashB": 16025.51,
      "cfoB": 12342.92,
      "capexB": 637.1,
      "revenueGrowthPct": 5.34,
      "netIncomeGrowthPct": 14.01,
      "dps": 119.56
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 112.39,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 119.56,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BNGA",
    "name": "PT Bank CIMB Niaga Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1989-11-29",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 25140519043,
    "basePrice": 1590.0,
    "annualDrift": 0.0127,
    "dailyVol": 0.0174,
    "avgVolume": 3753110,
    "overview": "Salah satu bank swasta terbesar di Indonesia dengan jaringan syariah terdepan (CIMB Niaga Syariah), CASA solid, dan rekam jejak dividen tinggi.",
    "website": "https://www.cimbniaga.co.id",
    "headquarters": "Graha CIMB Niaga, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Perbankan Konsumer",
        "revenueSharePct": 39
      },
      {
        "name": "Perbankan Korporasi",
        "revenueSharePct": 34
      },
      {
        "name": "Perbankan Syariah & UKM",
        "revenueSharePct": 27
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank CIMB Niaga Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "CIMB Group Sdn Bhd",
        "holderType": "CONTROLLING",
        "ownershipPct": 91.48
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 8.52
      }
    ],
    "financials": {
      "revenueB": 19437.53,
      "grossProfitB": 8163.76,
      "operatingProfitB": 9077.03,
      "netIncomeB": 6876.54,
      "totalAssetsB": 372698.89,
      "totalLiabilitiesB": 314541.71,
      "totalEquityB": 57939.86,
      "totalDebtB": 12416.82,
      "cashB": 29196.46,
      "cfoB": 4150.2,
      "capexB": 848.72,
      "revenueGrowthPct": 2.61,
      "netIncomeGrowthPct": 0.74,
      "dps": 157.28
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 147.84,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 157.28,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BNII",
    "name": "PT Bank Maybank Indonesia Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1989-11-21",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 76215195821,
    "basePrice": 165.0,
    "annualDrift": 0.1676,
    "dailyVol": 0.017,
    "avgVolume": 1228883,
    "overview": "Bank swasta bagian dari grup perbankan regional Maybank Malaysia dengan layanan perbankan korporasi, ritel, pembiayaan kendaraan, dan syariah.",
    "website": "https://www.maybank.co.id",
    "headquarters": "Sentral Senayan III, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Community Financial Services",
        "revenueSharePct": 54
      },
      {
        "name": "Global Banking",
        "revenueSharePct": 31
      },
      {
        "name": "Unit Usaha Syariah",
        "revenueSharePct": 15
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Maybank Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Sorak Financial Holdings Pte Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 78.98
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 21.02
      }
    ],
    "financials": {
      "revenueB": 9338.39,
      "grossProfitB": 3922.12,
      "operatingProfitB": 2187.72,
      "netIncomeB": 1657.37,
      "totalAssetsB": 193717.63,
      "totalLiabilitiesB": 160634.15,
      "totalEquityB": 32453.31,
      "totalDebtB": 18573.69,
      "cashB": 15468.69,
      "cfoB": 2113.7,
      "capexB": 340.46,
      "revenueGrowthPct": 5.51,
      "netIncomeGrowthPct": 48.51,
      "dps": 5.86
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 5.51,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 5.86,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BNLI",
    "name": "PT Bank Permata Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1990-01-15",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 36181312782,
    "basePrice": 1475.0,
    "annualDrift": 0.0178,
    "dailyVol": 0.0391,
    "avgVolume": 248577,
    "overview": "Bank universal nasional di bawah kepemilikan Bangkok Bank Thailand yang menggabungkan layanan korporasi lintas ASEAN dan platform digital PermataME.",
    "website": "https://www.permatabank.com",
    "headquarters": "WTC II Sudirman, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Wholesale Banking",
        "revenueSharePct": 48
      },
      {
        "name": "Retail & Digital Banking",
        "revenueSharePct": 37
      },
      {
        "name": "Syariah & Tresuri",
        "revenueSharePct": 15
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Permata Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Bangkok Bank Public Company Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 98.71
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 5.0
      }
    ],
    "financials": {
      "revenueB": 12421.64,
      "grossProfitB": 5217.09,
      "operatingProfitB": 4735.55,
      "netIncomeB": 3587.53,
      "totalAssetsB": 268342.33,
      "totalLiabilitiesB": 222494.31,
      "totalEquityB": 45848.01,
      "totalDebtB": 11349.91,
      "cashB": 21588.33,
      "cfoB": 4431.85,
      "capexB": 497.05,
      "revenueGrowthPct": 4.02,
      "netIncomeGrowthPct": 0.59,
      "dps": 30.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 28.2,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 30.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "NISP",
    "name": "PT Bank OCBC NISP Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1994-10-20",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 22945296972,
    "basePrice": 1165.0,
    "annualDrift": 0.0516,
    "dailyVol": 0.0157,
    "avgVolume": 2901747,
    "overview": "Bank berperingkat kredit kuat bagian dari OCBC Singapura yang dikenal disiplin dalam kualitas aset (NPL rendah), pertumbuhan kredit UKM, dan wealth management.",
    "website": "https://www.ocbc.id",
    "headquarters": "OCBC Tower, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Business & Commercial Banking",
        "revenueSharePct": 52
      },
      {
        "name": "Retail & Wealth Management",
        "revenueSharePct": 34
      },
      {
        "name": "Tresuri & Pasar Modal",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank OCBC NISP Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "OCBC Overseas Investments Pte Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 85.08
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 14.92
      }
    ],
    "financials": {
      "revenueB": 13090.96,
      "grossProfitB": 5498.2,
      "operatingProfitB": 6675.86,
      "netIncomeB": 5057.47,
      "totalAssetsB": 308140.18,
      "totalLiabilitiesB": 264283.59,
      "totalEquityB": 43856.35,
      "totalDebtB": 1833.96,
      "cashB": 15956.39,
      "cfoB": 29435.12,
      "capexB": 271.32,
      "revenueGrowthPct": 9.97,
      "netIncomeGrowthPct": 3.92,
      "dps": 106.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 99.64,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 106.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MEGA",
    "name": "PT Bank Mega Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2000-04-17",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 23481846730,
    "basePrice": 1940.0,
    "annualDrift": 0.1358,
    "dailyVol": 0.0361,
    "avgVolume": 79700,
    "overview": "Bank swasta unggulan grup CT Corp dengan fokus kuat pada kartu kredit, pengelolaan dana tresuri, serta sinergi ekosistem ritel dan gaya hidup.",
    "website": "https://www.bankmega.com",
    "headquarters": "Menara Bank Mega, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Tresuri & Obligasi",
        "revenueSharePct": 46
      },
      {
        "name": "Kredit Korporasi & Komersial",
        "revenueSharePct": 34
      },
      {
        "name": "Kartu Kredit & Ritel",
        "revenueSharePct": 20
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Mega Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Mega Corpora",
        "holderType": "CONTROLLING",
        "ownershipPct": 58.02
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 41.98
      }
    ],
    "financials": {
      "revenueB": 7029.95,
      "grossProfitB": 2952.58,
      "operatingProfitB": 4441.45,
      "netIncomeB": 3364.74,
      "totalAssetsB": 140828.04,
      "totalLiabilitiesB": 115751.69,
      "totalEquityB": 25076.36,
      "totalDebtB": 3596.12,
      "cashB": 17599.8,
      "cfoB": 1002.1,
      "capexB": 135.15,
      "revenueGrowthPct": 13.04,
      "netIncomeGrowthPct": 27.89,
      "dps": 44.82
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 42.13,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 44.82,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "PNBN",
    "name": "PT Bank Pan Indonesia Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "1982-12-29",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 24071873098,
    "basePrice": 750.0,
    "annualDrift": 0.0062,
    "dailyVol": 0.0201,
    "avgVolume": 2224760,
    "overview": "Bank swasta perintis di BEI dengan rasio kecukupan modal (CAR) tinggi, fokus kredit komersial-UKM, dan anak usaha pembiayaan konsumen terdiversifikasi.",
    "website": "https://www.panin.co.id",
    "headquarters": "Gedung Bank Panin, Jakarta Pusat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Kredit Komersial & UKM",
        "revenueSharePct": 55
      },
      {
        "name": "Kredit Korporasi",
        "revenueSharePct": 28
      },
      {
        "name": "Konsumer & Anak Usaha",
        "revenueSharePct": 17
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Pan Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Panin Financial Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 46.04
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 53.96
      }
    ],
    "financials": {
      "revenueB": 10400.21,
      "grossProfitB": 4368.09,
      "operatingProfitB": 3630.06,
      "netIncomeB": 2750.04,
      "totalAssetsB": 237326.69,
      "totalLiabilitiesB": 178553.67,
      "totalEquityB": 54975.01,
      "totalDebtB": 9572.11,
      "cashB": 12081.85,
      "cfoB": -1881.74,
      "capexB": 434.45,
      "revenueGrowthPct": 1.23,
      "netIncomeGrowthPct": 0.43,
      "dps": 41.94
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 39.42,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 41.94,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BJBR",
    "name": "PT Bank Pembangunan Daerah Jawa Barat dan Banten Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2010-07-08",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 10521443686,
    "basePrice": 730.0,
    "annualDrift": 0.0203,
    "dailyVol": 0.0159,
    "avgVolume": 2066757,
    "overview": "Bank pembangunan daerah terbesar di Indonesia dengan basis kuat pada kredit konsumer aparatur sipil negara (ASN) dan pembayaran dividen konsisten.",
    "website": "https://www.bankbjb.co.id",
    "headquarters": "Menara Bank BJB, Bandung",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Kredit Konsumer ASN",
        "revenueSharePct": 64
      },
      {
        "name": "Kredit Komersial & Korporasi",
        "revenueSharePct": 24
      },
      {
        "name": "UMKM & KPR",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Pembangunan Daerah Jawa Barat dan Banten Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Pemerintah Provinsi Jawa Barat",
        "holderType": "CONTROLLING",
        "ownershipPct": 38.52
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 61.48
      }
    ],
    "financials": {
      "revenueB": 10976.65,
      "grossProfitB": 4610.19,
      "operatingProfitB": 1521.72,
      "netIncomeB": 1152.82,
      "totalAssetsB": 221347.29,
      "totalLiabilitiesB": 200526.54,
      "totalEquityB": 17032.67,
      "totalDebtB": 29948.33,
      "cashB": 24711.47,
      "cfoB": 8434.9,
      "capexB": 491.32,
      "revenueGrowthPct": 16.95,
      "netIncomeGrowthPct": -15.82,
      "dps": 85.25
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 80.13,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 85.25,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BJTM",
    "name": "PT Bank Pembangunan Daerah Jawa Timur Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2012-07-12",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 15015498082,
    "basePrice": 505.0,
    "annualDrift": 0.1692,
    "dailyVol": 0.0132,
    "avgVolume": 5455200,
    "overview": "Bank BPD unggulan Jawa Timur dengan margin bunga bersih (NIM) sehat, efisiensi dana daerah, dan imbal hasil dividen di atas rata-rata industri.",
    "website": "https://www.bankjatim.co.id",
    "headquarters": "Jl. Basuki Rahmat, Surabaya",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Kredit Konsumer",
        "revenueSharePct": 58
      },
      {
        "name": "Kredit Komersial & UMKM",
        "revenueSharePct": 29
      },
      {
        "name": "Tresuri & Syariah",
        "revenueSharePct": 13
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Pembangunan Daerah Jawa Timur Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Pemerintah Provinsi Jawa Timur",
        "holderType": "CONTROLLING",
        "ownershipPct": 51.13
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 48.87
      }
    ],
    "financials": {
      "revenueB": 8133.54,
      "grossProfitB": 3416.09,
      "operatingProfitB": 2040.08,
      "netIncomeB": 1545.52,
      "totalAssetsB": 168854.84,
      "totalLiabilitiesB": 146355.54,
      "totalEquityB": 13650.23,
      "totalDebtB": 7961.93,
      "cashB": 20195.49,
      "cfoB": -6070.27,
      "capexB": 106.73,
      "revenueGrowthPct": 26.86,
      "netIncomeGrowthPct": 20.58,
      "dps": 66.23
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 62.26,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 66.23,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ARTO",
    "name": "PT Bank Jago Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2016-01-12",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 13861330900,
    "basePrice": 520.0,
    "annualDrift": 0.18,
    "dailyVol": 0.04,
    "avgVolume": 13113497,
    "overview": "Bank berbasis teknologi terintegrasi ekosistem GoTo dan Bibit dengan fitur Kantong (Pockets) dan penyaluran kredit melalui skema partnership lending.",
    "website": "https://www.jago.com",
    "headquarters": "Menara BTPN, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Partnership & Ecosystem Lending",
        "revenueSharePct": 68
      },
      {
        "name": "Digital Retail & Syariah",
        "revenueSharePct": 22
      },
      {
        "name": "Tresuri",
        "revenueSharePct": 10
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank Jago Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Metamorfosis Ekosistem Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 29.81
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 70.19
      }
    ],
    "financials": {
      "revenueB": 2565.71,
      "grossProfitB": 1077.6,
      "operatingProfitB": 364.63,
      "netIncomeB": 276.23,
      "totalAssetsB": 36507.35,
      "totalLiabilitiesB": 27681.42,
      "totalEquityB": 8825.93,
      "totalDebtB": 50.97,
      "cashB": 5449.93,
      "cfoB": 1817.76,
      "capexB": 723.63,
      "revenueGrowthPct": 64.94,
      "netIncomeGrowthPct": 114.94,
      "dps": 6.38
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 6.0,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 6.38,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BTPS",
    "name": "PT Bank BTPN Syariah Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "BANK",
    "board": "MAIN",
    "listingDate": "2018-05-08",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 7703700000,
    "basePrice": 1095.0,
    "annualDrift": 0.0257,
    "dailyVol": 0.0217,
    "avgVolume": 6713000,
    "overview": "Bank umum syariah fokus pemberdayaan segmen inklusif ultra-mikro perempuan prasejahtera produktif melalui pembiayaan berkelompok.",
    "website": "https://www.btpnsyariah.com",
    "headquarters": "Menara BTPN, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Pembiayaan Produktif Ultra-Mikro",
        "revenueSharePct": 88
      },
      {
        "name": "Penempatan Syariah & Jasa",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bank BTPN Syariah Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Bank SMBC Indonesia Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 70.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 30.0
      }
    ],
    "financials": {
      "revenueB": 4735.83,
      "grossProfitB": 1989.05,
      "operatingProfitB": 1585.62,
      "netIncomeB": 1201.23,
      "totalAssetsB": 22751.08,
      "totalLiabilitiesB": 12789.56,
      "totalEquityB": 9959.0,
      "totalDebtB": 29.51,
      "cashB": 2379.61,
      "cfoB": 1787.97,
      "capexB": 127.31,
      "revenueGrowthPct": -3.47,
      "netIncomeGrowthPct": 13.19,
      "dps": 72.13
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 67.8,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 72.13,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "SRTG",
    "name": "PT Saratoga Investama Sedaya Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "FIN_SVC",
    "board": "MAIN",
    "listingDate": "2013-06-26",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 13549832900,
    "basePrice": 1695.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0298,
    "avgVolume": 2364927,
    "overview": "Perusahaan investasi aktif terkemuka di Indonesia dengan portofolio kepemilikan strategis di sumber daya alam, infrastruktur digital, kesehatan, dan konsumen.",
    "website": "https://www.saratoga-investama.com",
    "headquarters": "Menara Karya, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Sumber Daya Alam & Energi",
        "revenueSharePct": 48
      },
      {
        "name": "Infrastruktur & Digital",
        "revenueSharePct": 30
      },
      {
        "name": "Kesehatan & Konsumen",
        "revenueSharePct": 22
      }
    ],
    "management": [
      {
        "name": "Direksi PT Saratoga Investama Sedaya Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Unitras Pertama & Edwin Soeryadjaya",
        "holderType": "CONTROLLING",
        "ownershipPct": 67.5
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 32.5
      }
    ],
    "financials": {
      "revenueB": 7006.52,
      "grossProfitB": 6875.92,
      "operatingProfitB": 6773.96,
      "netIncomeB": 7318.8,
      "totalAssetsB": 62510.84,
      "totalLiabilitiesB": 3592.01,
      "totalEquityB": 58890.52,
      "totalDebtB": 1450.47,
      "cashB": 966.37,
      "cfoB": 8416.62,
      "capexB": 10.08,
      "revenueGrowthPct": 31.52,
      "netIncomeGrowthPct": 122.44,
      "dps": 14.75
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 13.86,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 14.75,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ADMF",
    "name": "PT Adira Dinamika Multi Finance Tbk",
    "sectorCode": "IDXFIN",
    "industryCode": "FIN_SVC",
    "board": "MAIN",
    "listingDate": "2004-03-31",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 1225986955,
    "basePrice": 7800.0,
    "annualDrift": -0.0279,
    "dailyVol": 0.0146,
    "avgVolume": 344180,
    "overview": "Perusahaan pembiayaan konsumen multinasional terdepan untuk kendaraan bermotor roda dua, roda empat, dan pembiayaan multiguna berimbal hasil dividen tinggi.",
    "website": "https://www.adira.co.id",
    "headquarters": "Millennium Centennial Center, Jakarta",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Pembiayaan Mobil",
        "revenueSharePct": 49
      },
      {
        "name": "Pembiayaan Sepeda Motor",
        "revenueSharePct": 36
      },
      {
        "name": "Multiguna & Syariah",
        "revenueSharePct": 15
      }
    ],
    "management": [
      {
        "name": "Direksi PT Adira Dinamika Multi Finance Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Bank Danamon Indonesia Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 92.07
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 7.93
      }
    ],
    "financials": {
      "revenueB": 9984.44,
      "grossProfitB": 5708.05,
      "operatingProfitB": 856.01,
      "netIncomeB": 1544.94,
      "totalAssetsB": 38529.19,
      "totalLiabilitiesB": 23498.76,
      "totalEquityB": 15030.44,
      "totalDebtB": 20234.51,
      "cashB": 820.92,
      "cfoB": 1776.68,
      "capexB": 250.86,
      "revenueGrowthPct": 4.04,
      "netIncomeGrowthPct": -14.68,
      "dps": 801.37
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 753.29,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 801.37,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "EXCL",
    "name": "PT XL Axiata Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "TELECOM",
    "board": "MAIN",
    "listingDate": "2005-09-29",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 18199862451,
    "basePrice": 1880.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0388,
    "avgVolume": 22986687,
    "overview": "Operator telekomunikasi seluler dan layanan konvergensi fixed-mobile broadband (XL Satu) terbesar ketiga di Indonesia dengan ekspansi fiber nasional.",
    "website": "https://www.xlaxiata.co.id",
    "headquarters": "XL Axiata Tower, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Layanan Data & Digital Seluler",
        "revenueSharePct": 82
      },
      {
        "name": "Fixed Broadband & Konvergensi",
        "revenueSharePct": 12
      },
      {
        "name": "Enterprise & Interkoneksi",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT XL Axiata Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Axiata Investments (Indonesia) Sdn Bhd",
        "holderType": "CONTROLLING",
        "ownershipPct": 66.25
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 33.75
      }
    ],
    "financials": {
      "revenueB": 42445.96,
      "grossProfitB": 25209.0,
      "operatingProfitB": -233.16,
      "netIncomeB": -4426.62,
      "totalAssetsB": 115318.44,
      "totalLiabilitiesB": 85309.73,
      "totalEquityB": 29834.21,
      "totalDebtB": 62827.02,
      "cashB": 2666.15,
      "cfoB": 3395.68,
      "capexB": 9303.59,
      "revenueGrowthPct": 23.42,
      "netIncomeGrowthPct": -90.0,
      "dps": 220.55
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 207.32,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 220.55,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TOWR",
    "name": "PT Sarana Menara Nusantara Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "TELECOM",
    "board": "MAIN",
    "listingDate": "2010-03-08",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 58211582377,
    "basePrice": 358.0,
    "annualDrift": 0.0494,
    "dailyVol": 0.0276,
    "avgVolume": 35072833,
    "overview": "Pemilik dan operator menara telekomunikasi independen terbesar di Indonesia (Protelindo) dengan jaringan fiber optik lebih dari 180 ribu kilometer.",
    "website": "https://www.ptsmn.co.id",
    "headquarters": "Menara BCA, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Sewa Menara Telekomunikasi",
        "revenueSharePct": 74
      },
      {
        "name": "Jaringan Fiber Optik (FTTT/FTTH)",
        "revenueSharePct": 21
      },
      {
        "name": "Konektivitas & VSAT",
        "revenueSharePct": 5
      }
    ],
    "management": [
      {
        "name": "Direksi PT Sarana Menara Nusantara Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Sapta Adhikari Investama (Grup Djarum)",
        "holderType": "CONTROLLING",
        "ownershipPct": 54.42
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 45.58
      }
    ],
    "financials": {
      "revenueB": 13327.91,
      "grossProfitB": 9139.53,
      "operatingProfitB": 7850.83,
      "netIncomeB": 3678.32,
      "totalAssetsB": 77269.69,
      "totalLiabilitiesB": 50186.39,
      "totalEquityB": 26972.42,
      "totalDebtB": 45219.44,
      "cashB": 647.54,
      "cfoB": 4230.07,
      "capexB": 3287.49,
      "revenueGrowthPct": 4.65,
      "netIncomeGrowthPct": 10.28,
      "dps": 20.48
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 19.25,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 20.48,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TBIG",
    "name": "PT Tower Bersama Infrastructure Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "TELECOM",
    "board": "MAIN",
    "listingDate": "2010-10-26",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 22607640845,
    "basePrice": 1455.0,
    "annualDrift": 0.0168,
    "dailyVol": 0.0302,
    "avgVolume": 454960,
    "overview": "Penyedia infrastruktur menara telekomunikasi independen dan jaringan fiber skala nasional dengan kontrak sewa jangka panjang dari seluruh operator besar.",
    "website": "https://www.tower-bersama.com",
    "headquarters": "The Convergence Indonesia, Jakarta",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Sewa Menara & Kolokasi",
        "revenueSharePct": 86
      },
      {
        "name": "Fiber Optik & Distributed Antenna",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT Tower Bersama Infrastructure Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Bersama Digital Infrastructure Asia",
        "holderType": "CONTROLLING",
        "ownershipPct": 80.52
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 19.48
      }
    ],
    "financials": {
      "revenueB": 6909.63,
      "grossProfitB": 4963.14,
      "operatingProfitB": 4349.47,
      "netIncomeB": 1426.84,
      "totalAssetsB": 46247.27,
      "totalLiabilitiesB": 33521.91,
      "totalEquityB": 12059.01,
      "totalDebtB": 30504.91,
      "cashB": 748.39,
      "cfoB": 1640.87,
      "capexB": 2412.16,
      "revenueGrowthPct": 0.61,
      "netIncomeGrowthPct": 4.79,
      "dps": 23.41
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 22.01,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 23.41,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MTEL",
    "name": "PT Dayamitra Telekomunikasi Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "TELECOM",
    "board": "MAIN",
    "listingDate": "2021-11-22",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2021-11-22",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2021-11-22",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2021-11-22",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2021-11-22",
        "to": null
      },
      {
        "index": "JII",
        "from": "2021-11-22",
        "to": null
      }
    ],
    "sharesOutstanding": 81399339744,
    "basePrice": 238.0,
    "annualDrift": 0.0114,
    "dailyVol": 0.0223,
    "avgVolume": 46687220,
    "overview": "Anak usaha Telkom Indonesia pemilik jumlah menara telekomunikasi terbanyak di Asia Tenggara dengan jangkauan kuat di luar Pulau Jawa.",
    "website": "https://www.mitratel.co.id",
    "headquarters": "Telkom Landmark Tower, Jakarta",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Sewa Menara Telekomunikasi",
        "revenueSharePct": 83
      },
      {
        "name": "Sewa Fiber & Power-as-a-Service",
        "revenueSharePct": 12
      },
      {
        "name": "Konstruksi & Jasa Terkelola",
        "revenueSharePct": 5
      }
    ],
    "management": [
      {
        "name": "Direksi PT Dayamitra Telekomunikasi Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Telkom Indonesia (Persero) Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 71.87
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 28.13
      }
    ],
    "financials": {
      "revenueB": 9534.08,
      "grossProfitB": 4806.13,
      "operatingProfitB": 4152.97,
      "netIncomeB": 2119.35,
      "totalAssetsB": 58350.13,
      "totalLiabilitiesB": 24998.93,
      "totalEquityB": 33351.2,
      "totalDebtB": 21478.04,
      "cashB": 608.67,
      "cfoB": 2437.25,
      "capexB": 2244.64,
      "revenueGrowthPct": 2.43,
      "netIncomeGrowthPct": 0.55,
      "dps": 25.38
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 23.86,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 25.38,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "PGEO",
    "name": "PT Pertamina Geothermal Energy Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2023-02-24",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2023-02-24",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2023-02-24",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2023-02-24",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2023-02-24",
        "to": null
      },
      {
        "index": "JII",
        "from": "2023-02-24",
        "to": null
      }
    ],
    "sharesOutstanding": 41815763396,
    "basePrice": 850.0,
    "annualDrift": -0.0174,
    "dailyVol": 0.0304,
    "avgVolume": 14574507,
    "overview": "Produsen energi panas bumi (geothermal) terkemuka di Indonesia yang mengelola kapasitas terpasang sendiri dan kontrak operasi bersama untuk transisi energi bersih.",
    "website": "https://www.pge.pertamina.com",
    "headquarters": "Grha Pertamina, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Penjualan Uap & Listrik Geothermal",
        "revenueSharePct": 94
      },
      {
        "name": "Kredit Karbon & Jasa Energi",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT Pertamina Geothermal Energy Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Pertamina Power Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 68.92
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 31.08
      }
    ],
    "financials": {
      "revenueB": 7958.13,
      "grossProfitB": 4286.21,
      "operatingProfitB": 3757.59,
      "netIncomeB": 2532.34,
      "totalAssetsB": 55805.68,
      "totalLiabilitiesB": 18186.34,
      "totalEquityB": 37627.54,
      "totalDebtB": 13845.95,
      "cashB": 13213.7,
      "cfoB": 53557231.02,
      "capexB": 1552.19,
      "revenueGrowthPct": 6.29,
      "netIncomeGrowthPct": -14.2,
      "dps": 59.99
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 56.39,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 59.99,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BREN",
    "name": "PT Barito Renewables Energy Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2023-10-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2023-10-09",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2023-10-09",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2023-10-09",
        "to": null
      }
    ],
    "sharesOutstanding": 133780220000,
    "basePrice": 2820.0,
    "annualDrift": 0.0304,
    "dailyVol": 0.0532,
    "avgVolume": 34331733,
    "overview": "Perusahaan energi terbarukan terbesar di BEI pemilik aset panas bumi Star Energy Geothermal (Wayang Windu, Salak, Darajat) serta pembangkit listrik tenaga bayu.",
    "website": "https://www.baritorenewables.co.id",
    "headquarters": "Wisma Barito Pacific, Jakarta Barat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Panas Bumi (Star Energy Geothermal)",
        "revenueSharePct": 92
      },
      {
        "name": "Tenaga Angin & Energi Terbarukan",
        "revenueSharePct": 8
      }
    ],
    "management": [
      {
        "name": "Direksi PT Barito Renewables Energy Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Barito Pacific Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 64.67
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 35.33
      }
    ],
    "financials": {
      "revenueB": 11129.81,
      "grossProfitB": 4674.52,
      "operatingProfitB": 7962.58,
      "netIncomeB": 2431.21,
      "totalAssetsB": 71124.38,
      "totalLiabilitiesB": 54875.84,
      "totalEquityB": 11712.45,
      "totalDebtB": 37966.13,
      "cashB": 2114.65,
      "cfoB": 51418401.81,
      "capexB": 2495.49,
      "revenueGrowthPct": 1.4,
      "netIncomeGrowthPct": 8.26,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "POWR",
    "name": "PT Cikarang Listrindo Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2016-06-14",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 15851499100,
    "basePrice": 880.0,
    "annualDrift": -0.0084,
    "dailyVol": 0.0215,
    "avgVolume": 4904600,
    "overview": "Penyedia listrik swasta (IPP) andal bagi lima kawasan industri utama di Cikarang dan PLN dengan arus kas stabil dan dividen rutin.",
    "website": "https://www.listrindo.com",
    "headquarters": "World Trade Centre 1, Jakarta",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pasokan Listrik Kawasan Industri",
        "revenueSharePct": 79
      },
      {
        "name": "Pasokan Listrik PLN",
        "revenueSharePct": 21
      }
    ],
    "management": [
      {
        "name": "Direksi PT Cikarang Listrindo Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Udinda Wahanatama & Grup",
        "holderType": "CONTROLLING",
        "ownershipPct": 83.2
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 16.8
      }
    ],
    "financials": {
      "revenueB": 10179.17,
      "grossProfitB": 4477.58,
      "operatingProfitB": 2015.17,
      "netIncomeB": 1325.17,
      "totalAssetsB": 21911.81,
      "totalLiabilitiesB": 8762.77,
      "totalEquityB": 13149.04,
      "totalDebtB": 6337.33,
      "cashB": 3203.28,
      "cfoB": 28026424.51,
      "capexB": 1165.02,
      "revenueGrowthPct": 1.18,
      "netIncomeGrowthPct": -4.36,
      "dps": 77.59
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 72.93,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 77.59,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "PTPP",
    "name": "PT PP (Persero) Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2010-02-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 6185341455,
    "basePrice": 161.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0265,
    "avgVolume": 4974000,
    "overview": "BUMN konstruksi dan investasi infrastruktur terintegrasi yang mengerjakan proyek jalan tol, bendungan, pelabuhan, gedung, dan EPC energi.",
    "website": "https://www.ptpp.co.id",
    "headquarters": "Plaza PP, Jakarta Timur",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Jasa Konstruksi Sipil & Gedung",
        "revenueSharePct": 74
      },
      {
        "name": "EPC & Energi",
        "revenueSharePct": 14
      },
      {
        "name": "Properti & Infrastruktur Investasi",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT PP (Persero) Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Negara Republik Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 51.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 49.0
      }
    ],
    "financials": {
      "revenueB": 16270.78,
      "grossProfitB": 1458.94,
      "operatingProfitB": 31.44,
      "netIncomeB": -6075.26,
      "totalAssetsB": 42984.45,
      "totalLiabilitiesB": 38679.04,
      "totalEquityB": 3149.55,
      "totalDebtB": 18186.2,
      "cashB": 2893.6,
      "cfoB": 1301.66,
      "capexB": 23.23,
      "revenueGrowthPct": -17.87,
      "netIncomeGrowthPct": -90.0,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "WIKA",
    "name": "PT Wijaya Karya (Persero) Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2007-10-29",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG"
    ],
    "historicalIndices": [],
    "sharesOutstanding": 39871963858,
    "basePrice": 204.0,
    "annualDrift": -0.08,
    "dailyVol": 0.009,
    "avgVolume": 19976800,
    "overview": "Perusahaan BUMN rekayasa konstruksi, beton pracetak (WTON), industri manufaktur baja, dan pembangunan infrastruktur strategis nasional.",
    "website": "https://www.wika.co.id",
    "headquarters": "WIKA Tower, Jakarta Timur",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Infrastruktur & Gedung",
        "revenueSharePct": 58
      },
      {
        "name": "Industri Beton & Manufaktur",
        "revenueSharePct": 26
      },
      {
        "name": "Energi & Industrial Plant",
        "revenueSharePct": 16
      }
    ],
    "management": [
      {
        "name": "Direksi PT Wijaya Karya (Persero) Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Negara Republik Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 91.02
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 8.98
      }
    ],
    "financials": {
      "revenueB": 13325.49,
      "grossProfitB": 1127.27,
      "operatingProfitB": -108.93,
      "netIncomeB": -9708.96,
      "totalAssetsB": 50147.09,
      "totalLiabilitiesB": 48461.77,
      "totalEquityB": 10.0,
      "totalDebtB": 33455.92,
      "cashB": 2754.96,
      "cfoB": 1066.04,
      "capexB": 72.31,
      "revenueGrowthPct": -30.75,
      "netIncomeGrowthPct": -90.0,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "ADHI",
    "name": "PT Adhi Karya (Persero) Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "2004-03-18",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 8407608979,
    "basePrice": 133.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0251,
    "avgVolume": 35346200,
    "overview": "BUMN konstruksi spesialis infrastruktur transportasi massal (LRT), jalan tol, pengelolaan air, serta pengembangan kawasan berbasis transit (TOD).",
    "website": "https://www.adhi.co.id",
    "headquarters": "Jl. Raya Pasar Minggu, Jakarta Selatan",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Teknik & Konstruksi",
        "revenueSharePct": 78
      },
      {
        "name": "Properti & TOD",
        "revenueSharePct": 12
      },
      {
        "name": "Manufaktur & Investasi",
        "revenueSharePct": 10
      }
    ],
    "management": [
      {
        "name": "Direksi PT Adhi Karya (Persero) Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Negara Republik Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 64.33
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 35.67
      }
    ],
    "financials": {
      "revenueB": 9666.05,
      "grossProfitB": 1049.55,
      "operatingProfitB": -1258.69,
      "netIncomeB": -5402.52,
      "totalAssetsB": 28793.94,
      "totalLiabilitiesB": 25496.6,
      "totalEquityB": 2865.52,
      "totalDebtB": 7960.32,
      "cashB": 1710.08,
      "cfoB": 773.28,
      "capexB": 63.45,
      "revenueGrowthPct": -27.6,
      "netIncomeGrowthPct": -90.0,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "CMNP",
    "name": "PT Citra Marga Nusaphala Persada Tbk",
    "sectorCode": "IDXINFRA",
    "industryCode": "UTILITY",
    "board": "MAIN",
    "listingDate": "1995-01-10",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 6696354391,
    "basePrice": 1215.0,
    "annualDrift": 0.1613,
    "dailyVol": 0.0264,
    "avgVolume": 261237,
    "overview": "Operator jalan tol swasta pelopor di Indonesia pengelola ruas Tol Dalam Kota Jakarta (Wiyoto Wiyono), Tol Cisumdawu, dan Tol Desari.",
    "website": "https://www.citramarga.com",
    "headquarters": "Gedung Citra Graha, Jakarta Utara",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Pendapatan Tol Ruas Utama",
        "revenueSharePct": 86
      },
      {
        "name": "Konstruksi & Jasa Terkait",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT Citra Marga Nusaphala Persada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "BP2S Singapore / Grup Jusuf Hamka",
        "holderType": "CONTROLLING",
        "ownershipPct": 58.9
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 41.1
      }
    ],
    "financials": {
      "revenueB": 5803.21,
      "grossProfitB": 1888.57,
      "operatingProfitB": 1631.84,
      "netIncomeB": 1037.49,
      "totalAssetsB": 26692.46,
      "totalLiabilitiesB": 10158.27,
      "totalEquityB": 14786.51,
      "totalDebtB": 6974.32,
      "cashB": 1144.64,
      "cfoB": 1193.11,
      "capexB": 2396.07,
      "revenueGrowthPct": 41.26,
      "netIncomeGrowthPct": -1.25,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "MEDC",
    "name": "PT Medco Energi Internasional Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "OIL_GAS",
    "board": "MAIN",
    "listingDate": "1994-10-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 24680621344,
    "basePrice": 1200.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0352,
    "avgVolume": 52650727,
    "overview": "Perusahaan energi terintegrasi terkemuka di Asia Tenggara dengan aset hulu minyak dan gas bumi, pembangkit listrik bersih (Medco Power), dan kepemilikan tambang tembaga AMMN.",
    "website": "https://www.medcoenergi.com",
    "headquarters": "The Energy Building SCBD, Jakarta",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Eksplorasi & Produksi Migas",
        "revenueSharePct": 81
      },
      {
        "name": "Ketenagalistrikan (Medco Power)",
        "revenueSharePct": 15
      },
      {
        "name": "Jasa & Lainnya",
        "revenueSharePct": 4
      }
    ],
    "management": [
      {
        "name": "Direksi PT Medco Energi Internasional Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Medco Daya Abadi Lestari",
        "holderType": "CONTROLLING",
        "ownershipPct": 51.63
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 48.37
      }
    ],
    "financials": {
      "revenueB": 44046.39,
      "grossProfitB": 17215.74,
      "operatingProfitB": 12769.39,
      "netIncomeB": 1856.06,
      "totalAssetsB": 153795.23,
      "totalLiabilitiesB": 110391.12,
      "totalEquityB": 39602.29,
      "totalDebtB": 71703.36,
      "cashB": 10466.27,
      "cfoB": 64803515.57,
      "capexB": 9475.77,
      "revenueGrowthPct": -0.17,
      "netIncomeGrowthPct": -72.53,
      "dps": 59.7
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 56.12,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 59.7,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "HRUM",
    "name": "PT Harum Energy Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2010-10-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 13148556400,
    "basePrice": 655.0,
    "annualDrift": -0.079,
    "dailyVol": 0.0351,
    "avgVolume": 10448300,
    "overview": "Produsen batu bara kalori tinggi Kalimantan Timur yang agresif bertransformasi ke hilirisasi smelter nikel (RKEF & HPAL) untuk rantai pasok baterai EV.",
    "website": "https://www.harumenergy.com",
    "headquarters": "Deutsche Bank Building, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pengolahan & Tambang Nikel",
        "revenueSharePct": 56
      },
      {
        "name": "Pertambangan Batu Bara",
        "revenueSharePct": 41
      },
      {
        "name": "Logistik & Tongkang",
        "revenueSharePct": 3
      }
    ],
    "management": [
      {
        "name": "Direksi PT Harum Energy Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Karunia Bara Perkasa",
        "holderType": "CONTROLLING",
        "ownershipPct": 79.79
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 20.21
      }
    ],
    "financials": {
      "revenueB": 24618.28,
      "grossProfitB": 3986.91,
      "operatingProfitB": 2318.59,
      "netIncomeB": 688.31,
      "totalAssetsB": 63213.76,
      "totalLiabilitiesB": 29752.07,
      "totalEquityB": 17036.09,
      "totalDebtB": 11354.94,
      "cashB": 2736.91,
      "cfoB": 36219792.16,
      "capexB": 19800.95,
      "revenueGrowthPct": 3.33,
      "netIncomeGrowthPct": -30.78,
      "dps": 0.05
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 0.05,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 0.05,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "INDY",
    "name": "PT Indika Energy Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2008-06-11",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 5202692000,
    "basePrice": 1525.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0505,
    "avgVolume": 21643450,
    "overview": "Perusahaan energi terdiversifikasi (Kideco Jaya Agung) yang aktif memperluas portofolio non-batu bara ke kendaraan listrik ALVA, tambang emas Awak Mas, dan tenaga surya.",
    "website": "https://www.indikaenergy.co.id",
    "headquarters": "Indy Bintaro Office Park, Tangerang Selatan",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Sumber Daya Energi (Batu Bara)",
        "revenueSharePct": 84
      },
      {
        "name": "Jasa Energi & Logistik",
        "revenueSharePct": 10
      },
      {
        "name": "Bisnis Hijau, EV & Mineral",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT Indika Energy Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Indika Inti Investindo",
        "holderType": "CONTROLLING",
        "ownershipPct": 37.79
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 62.21
      }
    ],
    "financials": {
      "revenueB": 37349.73,
      "grossProfitB": 4971.09,
      "operatingProfitB": 2041.42,
      "netIncomeB": 110.84,
      "totalAssetsB": 53945.59,
      "totalLiabilitiesB": 29209.08,
      "totalEquityB": 21972.41,
      "totalDebtB": 19803.5,
      "cashB": 8978.66,
      "cfoB": 54951014.36,
      "capexB": 1375.51,
      "revenueGrowthPct": -16.99,
      "netIncomeGrowthPct": -40.23,
      "dps": 17.82
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 16.75,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 17.82,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BUMI",
    "name": "PT Bumi Resources Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "1990-07-30",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 371335392068,
    "basePrice": 141.0,
    "annualDrift": 0.0793,
    "dailyVol": 0.0517,
    "avgVolume": 2698922820,
    "overview": "Produsen batu bara termal terbesar di Indonesia melalui kepemilikan saham mayoritas pada Kaltim Prima Coal (KPC) dan Arutmin Indonesia.",
    "website": "https://www.bumiresources.com",
    "headquarters": "Bakrie Tower, Jakarta Selatan",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Penjualan Batu Bara Ekspor",
        "revenueSharePct": 64
      },
      {
        "name": "Penjualan Batu Bara Domestik (DMO)",
        "revenueSharePct": 36
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bumi Resources Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Mach Energy (Hongkong) / Grup Salim-Bakrie",
        "holderType": "CONTROLLING",
        "ownershipPct": 45.78
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 54.22
      }
    ],
    "financials": {
      "revenueB": 26202.47,
      "grossProfitB": 4581.24,
      "operatingProfitB": 2434.41,
      "netIncomeB": 1489.86,
      "totalAssetsB": 77583.19,
      "totalLiabilitiesB": 24472.27,
      "totalEquityB": 29706.86,
      "totalDebtB": 7997.82,
      "cashB": 2180.99,
      "cfoB": 38550541.2,
      "capexB": 2296.22,
      "revenueGrowthPct": 4.79,
      "netIncomeGrowthPct": 20.06,
      "dps": 1.28
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 1.2,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 1.28,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BYAN",
    "name": "PT Bayan Resources Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2008-08-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 33333335000,
    "basePrice": 9350.0,
    "annualDrift": -0.0525,
    "dailyVol": 0.0414,
    "avgVolume": 9011500,
    "overview": "Produsen batu bara berbiaya produksi paling efisien di Indonesia dengan tambang raksasa Tabang di Kalimantan Timur dan infrastruktur logistik sungai terintegrasi.",
    "website": "https://www.bayan.com.sg",
    "headquarters": "Office 8 SCBD, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Pertambangan Batu Bara Tabang",
        "revenueSharePct": 89
      },
      {
        "name": "Tambang Lainnya & Jasa Pelabuhan",
        "revenueSharePct": 11
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bayan Resources Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Dato' Dr. Low Tuck Kwong",
        "holderType": "CONTROLLING",
        "ownershipPct": 60.98
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 39.02
      }
    ],
    "financials": {
      "revenueB": 63035.53,
      "grossProfitB": 20345.66,
      "operatingProfitB": 18434.37,
      "netIncomeB": 14122.5,
      "totalAssetsB": 62069.43,
      "totalLiabilitiesB": 12514.14,
      "totalEquityB": 47294.15,
      "totalDebtB": 4379.95,
      "cashB": 10566.67,
      "cfoB": 298681059.86,
      "capexB": 3143.59,
      "revenueGrowthPct": -0.54,
      "netIncomeGrowthPct": -16.77,
      "dps": 386.2
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 363.03,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 386.2,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ENRG",
    "name": "PT Energi Mega Persada Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "OIL_GAS",
    "board": "MAIN",
    "listingDate": "2004-06-07",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 35678907422,
    "basePrice": 625.0,
    "annualDrift": 0.0905,
    "dailyVol": 0.055,
    "avgVolume": 135745477,
    "overview": "Perusahaan hulu minyak dan gas bumi nasional yang mengelola blok produksi gas Bentu, Kangean, Malacca Strait, dan Sengkang dengan kontrak pasokan domestik stabil.",
    "website": "https://www.emp.id",
    "headquarters": "Bakrie Tower, Jakarta Selatan",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Produksi Gas Bumi",
        "revenueSharePct": 72
      },
      {
        "name": "Produksi Minyak Mentah",
        "revenueSharePct": 28
      }
    ],
    "management": [
      {
        "name": "Direksi PT Energi Mega Persada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Shima Global Kapital",
        "holderType": "CONTROLLING",
        "ownershipPct": 21.4
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 78.6
      }
    ],
    "financials": {
      "revenueB": 9160.9,
      "grossProfitB": 3337.58,
      "operatingProfitB": 2846.12,
      "netIncomeB": 1683.36,
      "totalAssetsB": 33513.76,
      "totalLiabilitiesB": 18382.99,
      "totalEquityB": 16472.72,
      "totalDebtB": 7855.46,
      "cashB": 1144.8,
      "cfoB": 35601894.06,
      "capexB": 5652.77,
      "revenueGrowthPct": 6.57,
      "netIncomeGrowthPct": 21.41,
      "dps": 15.1
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 14.19,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 15.1,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ELSA",
    "name": "PT Elnusa Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "OIL_GAS",
    "board": "MAIN",
    "listingDate": "2008-02-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 7298500000,
    "basePrice": 610.0,
    "annualDrift": 0.035,
    "dailyVol": 0.0371,
    "avgVolume": 14461123,
    "overview": "Perusahaan jasa energi terintegrasi anak usaha Pertamina yang melayani jasa hulu migas (seismik, pengeboran), distribusi & logistik BBM, serta jasa penunjang.",
    "website": "https://www.elnusa.co.id",
    "headquarters": "Graha Elnusa, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Distribusi & Logistik Energi",
        "revenueSharePct": 54
      },
      {
        "name": "Jasa Hulu Migas Terintegrasi",
        "revenueSharePct": 37
      },
      {
        "name": "Jasa Penunjang Migas",
        "revenueSharePct": 9
      }
    ],
    "management": [
      {
        "name": "Direksi PT Elnusa Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Pertamina Hulu Energi",
        "holderType": "CONTROLLING",
        "ownershipPct": 51.1
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 48.9
      }
    ],
    "financials": {
      "revenueB": 14498.14,
      "grossProfitB": 1447.13,
      "operatingProfitB": 869.68,
      "netIncomeB": 718.41,
      "totalAssetsB": 10961.04,
      "totalLiabilitiesB": 5646.88,
      "totalEquityB": 5312.56,
      "totalDebtB": 649.87,
      "cashB": 2698.5,
      "cfoB": 1159.85,
      "capexB": 449.21,
      "revenueGrowthPct": 8.25,
      "netIncomeGrowthPct": 0.66,
      "dps": 39.11
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 36.76,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 39.11,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "RAJA",
    "name": "PT Rukun Raharja Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "OIL_GAS",
    "board": "MAIN",
    "listingDate": "2006-04-19",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 21135412500,
    "basePrice": 448.0,
    "annualDrift": 0.039,
    "dailyVol": 0.055,
    "avgVolume": 156528613,
    "overview": "Penyedia infrastruktur energi terintegrasi yang berfokus pada jaringan pipa transmisi gas, kompresi CNG, perdagangan gas industri, serta hulu migas.",
    "website": "https://www.raja.co.id",
    "headquarters": "Office 8 SCBD, Jakarta Selatan",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Perdagangan & Distribusi Gas",
        "revenueSharePct": 62
      },
      {
        "name": "Transmisi Pipa & Infrastruktur",
        "revenueSharePct": 26
      },
      {
        "name": "Hulu Migas & Energi",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT Rukun Raharja Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Hapsoro Sukmonohadi",
        "holderType": "CONTROLLING",
        "ownershipPct": 32.8
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 67.2
      }
    ],
    "financials": {
      "revenueB": 4904.19,
      "grossProfitB": 1327.02,
      "operatingProfitB": 729.95,
      "netIncomeB": 500.96,
      "totalAssetsB": 8784.01,
      "totalLiabilitiesB": 4077.14,
      "totalEquityB": 3919.47,
      "totalDebtB": 2823.93,
      "cashB": 1671.13,
      "cfoB": 10594955.83,
      "capexB": 845.09,
      "revenueGrowthPct": 4.79,
      "netIncomeGrowthPct": 6.61,
      "dps": 13.07
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 12.29,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 13.07,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "DOID",
    "name": "PT Delta Dunia Makmur Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2001-06-15",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 7357169432,
    "basePrice": 189.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0471,
    "avgVolume": 326320700,
    "overview": "Induk kontraktor pertambangan kelas dunia (BUMA) yang beroperasi di Indonesia dan Australia dengan diversifikasi ke tambang batu bara metalurgi dan mineral kritis.",
    "website": "https://www.deltadunia.com",
    "headquarters": "South Quarter, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Kontraktor Tambang Indonesia (BUMA)",
        "revenueSharePct": 66
      },
      {
        "name": "Operasi Tambang Australia",
        "revenueSharePct": 31
      },
      {
        "name": "Diversifikasi Mineral & Jasa",
        "revenueSharePct": 3
      }
    ],
    "management": [
      {
        "name": "Direksi PT Delta Dunia Makmur Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Northstar Tambang Persada Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 37.86
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 62.14
      }
    ],
    "financials": {
      "revenueB": 27223.94,
      "grossProfitB": 765.1,
      "operatingProfitB": -1620.01,
      "netIncomeB": -2138.09,
      "totalAssetsB": 28093.07,
      "totalLiabilitiesB": 27194.25,
      "totalEquityB": 948.16,
      "totalDebtB": 20446.87,
      "cashB": 3866.88,
      "cfoB": 40053385.07,
      "capexB": 3266.46,
      "revenueGrowthPct": -15.71,
      "netIncomeGrowthPct": -89.56,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "ABMM",
    "name": "PT ABM Investama Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2011-12-06",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 2753165000,
    "basePrice": 2840.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0196,
    "avgVolume": 974543,
    "overview": "Perusahaan energi terintegrasi grup Trakindo yang mengoperasikan kontraktor tambang (CK), tambang batu bara (TIA/MIFA), logistik terpadu, dan kepemilikan di Golden Energy Mines.",
    "website": "https://www.abm-investama.com",
    "headquarters": "Gedung TMT, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Kontraktor Pertambangan & Tambang",
        "revenueSharePct": 79
      },
      {
        "name": "Logistik & Jasa Rekayasa",
        "revenueSharePct": 15
      },
      {
        "name": "Pembangkit & Lainnya",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT ABM Investama Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Tiara Marga Trakindo",
        "holderType": "CONTROLLING",
        "ownershipPct": 53.55
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 46.45
      }
    ],
    "financials": {
      "revenueB": 19092.68,
      "grossProfitB": 1906.73,
      "operatingProfitB": 784.45,
      "netIncomeB": 1298.68,
      "totalAssetsB": 37796.73,
      "totalLiabilitiesB": 21605.17,
      "totalEquityB": 16086.46,
      "totalDebtB": 17822.58,
      "cashB": 3669.48,
      "cfoB": 28090220.01,
      "capexB": 2511.72,
      "revenueGrowthPct": -13.5,
      "netIncomeGrowthPct": -49.33,
      "dps": 167.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 156.98,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 167.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TOBA",
    "name": "PT TBS Energi Utama Tbk",
    "sectorCode": "IDXENERGY",
    "industryCode": "COAL",
    "board": "MAIN",
    "listingDate": "2012-07-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 8249360331,
    "basePrice": 368.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0546,
    "avgVolume": 42975100,
    "overview": "Perusahaan energi terintegrasi yang menjalankan transisi hijau menuju motor listrik (Electrum), pengelolaan limbah medis regional (Asia Medical Enviro), dan energi terbarukan.",
    "website": "https://www.tbsenergi.com",
    "headquarters": "Treasury Tower SCBD, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pertambangan & Perdagangan Batu Bara",
        "revenueSharePct": 68
      },
      {
        "name": "Pembangkit Listrik & Energi Baru",
        "revenueSharePct": 20
      },
      {
        "name": "Pengelolaan Limbah & EV",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT TBS Energi Utama Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Highland Strategic Holdings Pte Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 61.91
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 38.09
      }
    ],
    "financials": {
      "revenueB": 6728.43,
      "grossProfitB": 546.01,
      "operatingProfitB": -531.44,
      "netIncomeB": -2965.44,
      "totalAssetsB": 14585.56,
      "totalLiabilitiesB": 10625.65,
      "totalEquityB": 3569.89,
      "totalDebtB": 7226.57,
      "cashB": 1574.48,
      "cfoB": 9899243.01,
      "capexB": 866.55,
      "revenueGrowthPct": -5.16,
      "netIncomeGrowthPct": -90.0,
      "dps": 20.85
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 19.6,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 20.85,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "INCO",
    "name": "PT Vale Indonesia Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "1990-05-16",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 10539784534,
    "basePrice": 3580.0,
    "annualDrift": 0.1118,
    "dailyVol": 0.0451,
    "avgVolume": 13750473,
    "overview": "Produsen nikel dalam matte rendah karbon kelas dunia di Sorowako Sulawesi Selatan dengan pembangkit listrik tenaga air sendiri dan proyek HPAL Pomalaa serta Bahodopi.",
    "website": "https://www.vale.com/indonesia",
    "headquarters": "Sequis Tower SCBD, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Penjualan Nikel dalam Matte",
        "revenueSharePct": 96
      },
      {
        "name": "Produk Sampingan & Proyek HPAL",
        "revenueSharePct": 4
      }
    ],
    "management": [
      {
        "name": "Direksi PT Vale Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "MIND ID (PT Mineral Industri Indonesia)",
        "holderType": "CONTROLLING",
        "ownershipPct": 34.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 66.0
      }
    ],
    "financials": {
      "revenueB": 18210.38,
      "grossProfitB": 2038.65,
      "operatingProfitB": 678.71,
      "netIncomeB": 1398.85,
      "totalAssetsB": 61532.47,
      "totalLiabilitiesB": 10496.88,
      "totalEquityB": 51035.59,
      "totalDebtB": 64.04,
      "cashB": 6921.51,
      "cfoB": 29584705.3,
      "capexB": 8935.82,
      "revenueGrowthPct": 4.19,
      "netIncomeGrowthPct": 31.69,
      "dps": 60.39
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 56.77,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 60.39,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TINS",
    "name": "PT Timah Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "1995-10-19",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 7447753454,
    "basePrice": 3140.0,
    "annualDrift": 0.0411,
    "dailyVol": 0.0452,
    "avgVolume": 43422120,
    "overview": "BUMN produsen logam timah terintegrasi terbesar di Indonesia dengan operasi penambangan lepas pantai, peleburan modern (Ausmelt), dan produk hilir timah kimia.",
    "website": "https://www.timah.com",
    "headquarters": "Jl. Jenderal Sudirman, Pangkalpinang",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Logam Timah & Solder",
        "revenueSharePct": 87
      },
      {
        "name": "Timah Kimia (Tin Chemical)",
        "revenueSharePct": 9
      },
      {
        "name": "Batu Bara & Jasa Galangan",
        "revenueSharePct": 4
      }
    ],
    "management": [
      {
        "name": "Direksi PT Timah Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Mineral Industri Indonesia (MIND ID)",
        "holderType": "CONTROLLING",
        "ownershipPct": 65.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 35.0
      }
    ],
    "financials": {
      "revenueB": 11552.73,
      "grossProfitB": 2763.95,
      "operatingProfitB": 1731.71,
      "netIncomeB": 1313.63,
      "totalAssetsB": 13643.4,
      "totalLiabilitiesB": 5234.66,
      "totalEquityB": 8408.38,
      "totalDebtB": 1626.36,
      "cashB": 1711.6,
      "cfoB": 1510.67,
      "capexB": 305.55,
      "revenueGrowthPct": 6.41,
      "netIncomeGrowthPct": 5.15,
      "dps": 63.72
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 59.9,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 63.72,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "NCKL",
    "name": "PT Trimegah Bangun Persada Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "2023-04-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2023-04-12",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2023-04-12",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2023-04-12",
        "to": null
      },
      {
        "index": "JII",
        "from": "2023-04-12",
        "to": null
      }
    ],
    "sharesOutstanding": 62987866700,
    "basePrice": 700.0,
    "annualDrift": 0.1605,
    "dailyVol": 0.0361,
    "avgVolume": 37038887,
    "overview": "Perusahaan pertambangan dan hilirisasi nikel terintegrasi (Harita Nickel) di Pulau Obi yang memproduksi feronikel, MHP, serta nikel sulfat untuk bahan baku baterai EV.",
    "website": "https://www.haritanickel.com",
    "headquarters": "Gedung Bank Panin, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pengolahan Nikel (Feronikel & MHP)",
        "revenueSharePct": 84
      },
      {
        "name": "Penambangan Bijih Nikel",
        "revenueSharePct": 16
      }
    ],
    "management": [
      {
        "name": "Direksi PT Trimegah Bangun Persada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Harita Jayaraya",
        "holderType": "CONTROLLING",
        "ownershipPct": 86.2
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 13.8
      }
    ],
    "financials": {
      "revenueB": 29632.8,
      "grossProfitB": 9691.4,
      "operatingProfitB": 8405.06,
      "netIncomeB": 8951.52,
      "totalAssetsB": 61770.1,
      "totalLiabilitiesB": 15014.24,
      "totalEquityB": 38649.55,
      "totalDebtB": 9380.49,
      "cashB": 6016.37,
      "cfoB": 10294.25,
      "capexB": 939.41,
      "revenueGrowthPct": 9.89,
      "netIncomeGrowthPct": 40.32,
      "dps": 30.39
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 28.57,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 30.39,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MBMA",
    "name": "PT Merdeka Battery Materials Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "2023-04-18",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2023-04-18",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2023-04-18",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2023-04-18",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2023-04-18",
        "to": null
      },
      {
        "index": "JII",
        "from": "2023-04-18",
        "to": null
      }
    ],
    "sharesOutstanding": 107995419900,
    "basePrice": 394.0,
    "annualDrift": 0.0004,
    "dailyVol": 0.0476,
    "avgVolume": 170833140,
    "overview": "Perusahaan rantai nilai material baterai kendaraan listrik terintegrasi dengan cadangan tambang nikel raksasa SCM, smelter RKEF, dan pabrik konversi nikel matte/HPAL.",
    "website": "https://www.merdekabattery.com",
    "headquarters": "Treasury Tower SCBD, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Nikel Pig Iron & Nickel Matte",
        "revenueSharePct": 78
      },
      {
        "name": "Penambangan Bijih Nikel & Asam Sulfat",
        "revenueSharePct": 22
      }
    ],
    "management": [
      {
        "name": "Direksi PT Merdeka Battery Materials Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Merdeka Copper Gold Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 50.04
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 49.96
      }
    ],
    "financials": {
      "revenueB": 26381.81,
      "grossProfitB": 3061.71,
      "operatingProfitB": 2408.21,
      "netIncomeB": 543.71,
      "totalAssetsB": 68695.41,
      "totalLiabilitiesB": 25513.05,
      "totalEquityB": 29124.0,
      "totalDebtB": 17378.13,
      "cashB": 3542.76,
      "cfoB": 38814396.25,
      "capexB": 3555.73,
      "revenueGrowthPct": -22.24,
      "netIncomeGrowthPct": 29.77,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "BRPT",
    "name": "PT Barito Pacific Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "1993-10-01",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 93711740929,
    "basePrice": 625.0,
    "annualDrift": 0.18,
    "dailyVol": 0.055,
    "avgVolume": 407295403,
    "overview": "Induk konglomerasi energi terbarukan dan petrokimia terintegrasi yang mengendalikan Barito Renewables Energy (BREN) dan Chandra Asri Pacific (TPIA).",
    "website": "https://www.barito-pacific.com",
    "headquarters": "Wisma Barito Pacific, Jakarta Barat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Petrokimia (Chandra Asri)",
        "revenueSharePct": 76
      },
      {
        "name": "Energi Terbarukan (Barito Renewables)",
        "revenueSharePct": 22
      },
      {
        "name": "Properti Industri & Lainnya",
        "revenueSharePct": 2
      }
    ],
    "management": [
      {
        "name": "Direksi PT Barito Pacific Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Prajogo Pangestu",
        "holderType": "CONTROLLING",
        "ownershipPct": 71.36
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 28.64
      }
    ],
    "financials": {
      "revenueB": 140333.22,
      "grossProfitB": 10076.34,
      "operatingProfitB": -3767.24,
      "netIncomeB": 9007.89,
      "totalAssetsB": 319137.7,
      "totalLiabilitiesB": 207954.29,
      "totalEquityB": 41257.99,
      "totalDebtB": 149118.95,
      "cashB": 55301.98,
      "cfoB": 206466091.92,
      "capexB": 16795.25,
      "revenueGrowthPct": 180.0,
      "netIncomeGrowthPct": 250.0,
      "dps": 11.8
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 11.09,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 11.8,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TPIA",
    "name": "PT Chandra Asri Pacific Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "2008-05-26",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 86503906092,
    "basePrice": 1195.0,
    "annualDrift": 0.18,
    "dailyVol": 0.055,
    "avgVolume": 120384613,
    "overview": "Produsen petrokimia terintegrasi terbesar di Indonesia (olefin, poliolefin, stirena, butadiena) yang berekspansi ke infrastruktur energi, air, dan pabrik klor-alkali.",
    "website": "https://www.chandra-asri.com",
    "headquarters": "Wisma Barito Pacific, Jakarta Barat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Poliolefin & Olefin",
        "revenueSharePct": 84
      },
      {
        "name": "Stirena Monomer & Butadiena",
        "revenueSharePct": 11
      },
      {
        "name": "Infrastruktur Utilitas & Pelabuhan",
        "revenueSharePct": 5
      }
    ],
    "management": [
      {
        "name": "Direksi PT Chandra Asri Pacific Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Barito Pacific Tbk & SCG Chemicals",
        "holderType": "CONTROLLING",
        "ownershipPct": 65.2
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 34.8
      }
    ],
    "financials": {
      "revenueB": 129102.84,
      "grossProfitB": 45185.99,
      "operatingProfitB": -10900.13,
      "netIncomeB": 20047.54,
      "totalAssetsB": 226623.52,
      "totalLiabilitiesB": 140979.59,
      "totalEquityB": 68590.8,
      "totalDebtB": 99571.48,
      "cashB": 50386.77,
      "cfoB": 423991537.96,
      "capexB": 13543.21,
      "revenueGrowthPct": 180.0,
      "netIncomeGrowthPct": 250.0,
      "dps": 10.63
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 9.99,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 10.63,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "INKP",
    "name": "PT Indah Kiat Pulp & Paper Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "CEMENT",
    "board": "MAIN",
    "listingDate": "1990-07-16",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 5470982941,
    "basePrice": 6075.0,
    "annualDrift": 0.0174,
    "dailyVol": 0.0336,
    "avgVolume": 3482620,
    "overview": "Salah satu produsen pulp, kertas budaya, dan kertas kemasan industri terintegrasi terbesar di Asia di bawah grup Asia Pulp & Paper (APP Sinar Mas).",
    "website": "https://www.app.co.id",
    "headquarters": "Sinar Mas Land Plaza, Jakarta Pusat",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Kertas Kemasan & Industri",
        "revenueSharePct": 48
      },
      {
        "name": "Pulp (Bubur Kertas)",
        "revenueSharePct": 31
      },
      {
        "name": "Kertas Budaya & Tisu",
        "revenueSharePct": 21
      }
    ],
    "management": [
      {
        "name": "Direksi PT Indah Kiat Pulp & Paper Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Purinusa Ekapersada (Sinar Mas)",
        "holderType": "CONTROLLING",
        "ownershipPct": 53.25
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 46.75
      }
    ],
    "financials": {
      "revenueB": 58321.99,
      "grossProfitB": 18790.42,
      "operatingProfitB": 12321.24,
      "netIncomeB": 8337.39,
      "totalAssetsB": 227077.44,
      "totalLiabilitiesB": 101215.22,
      "totalEquityB": 125854.16,
      "totalDebtB": 86819.79,
      "cashB": 25010.08,
      "cfoB": 176330004.01,
      "capexB": 14652.57,
      "revenueGrowthPct": -0.77,
      "netIncomeGrowthPct": 6.84,
      "dps": 56.39
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 53.01,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 56.39,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TKIM",
    "name": "PT Pabrik Kertas Tjiwi Kimia Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "CEMENT",
    "board": "MAIN",
    "listingDate": "1990-04-03",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 3113223570,
    "basePrice": 4950.0,
    "annualDrift": -0.0217,
    "dailyVol": 0.0391,
    "avgVolume": 1445700,
    "overview": "Produsen kertas cetak, kertas tulis, dan kertas kemasan berorientasi ekspor dengan kepemilikan strategis pada pabrik pulp raksasa OKI Pulp & Paper Mills.",
    "website": "https://www.app.co.id",
    "headquarters": "Sinar Mas Land Plaza, Jakarta Pusat",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Kertas Budaya & Alat Tulis",
        "revenueSharePct": 64
      },
      {
        "name": "Kertas Kemasan & Produk Turunan",
        "revenueSharePct": 36
      }
    ],
    "management": [
      {
        "name": "Direksi PT Pabrik Kertas Tjiwi Kimia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Purinusa Ekapersada (Sinar Mas)",
        "holderType": "CONTROLLING",
        "ownershipPct": 59.67
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 40.33
      }
    ],
    "financials": {
      "revenueB": 18109.82,
      "grossProfitB": 2776.08,
      "operatingProfitB": 1235.93,
      "netIncomeB": 5072.21,
      "totalAssetsB": 72128.01,
      "totalLiabilitiesB": 17875.69,
      "totalEquityB": 54252.33,
      "totalDebtB": 13164.71,
      "cashB": 2297.16,
      "cfoB": 107273716.31,
      "capexB": 1735.38,
      "revenueGrowthPct": -0.04,
      "netIncomeGrowthPct": -7.18,
      "dps": 28.31
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 26.61,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 28.31,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "INTP",
    "name": "PT Indocement Tunggal Prakarsa Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "CEMENT",
    "board": "MAIN",
    "listingDate": "1989-12-05",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 3305110399,
    "basePrice": 6225.0,
    "annualDrift": 0.0183,
    "dailyVol": 0.0238,
    "avgVolume": 1241767,
    "overview": "Produsen semen merek Tiga Roda dan Rajawali dengan neraca kas bersih sangat kuat, efisiensi energi alternatif tinggi, dan akuisisi Semen Grobogan.",
    "website": "https://www.indocement.co.id",
    "headquarters": "Wisma Indocement, Jakarta Selatan",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Semen Kantong & Curah",
        "revenueSharePct": 91
      },
      {
        "name": "Beton Siap Pakai (Readymix)",
        "revenueSharePct": 7
      },
      {
        "name": "Agregat & Lainnya",
        "revenueSharePct": 2
      }
    ],
    "management": [
      {
        "name": "Direksi PT Indocement Tunggal Prakarsa Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Birchwood Omnia Ltd (Heidelberg Materials)",
        "holderType": "CONTROLLING",
        "ownershipPct": 51.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 49.0
      }
    ],
    "financials": {
      "revenueB": 17731.19,
      "grossProfitB": 5769.87,
      "operatingProfitB": 2036.94,
      "netIncomeB": 2248.78,
      "totalAssetsB": 31725.34,
      "totalLiabilitiesB": 8522.24,
      "totalEquityB": 23203.1,
      "totalDebtB": 2743.49,
      "cashB": 5872.75,
      "cfoB": 2586.1,
      "capexB": 1011.71,
      "revenueGrowthPct": -4.41,
      "netIncomeGrowthPct": 11.99,
      "dps": 262.42
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 246.67,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 262.42,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ESSA",
    "name": "PT ESSA Industries Indonesia Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "2012-02-01",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 17226975700,
    "basePrice": 494.0,
    "annualDrift": -0.0409,
    "dailyVol": 0.0377,
    "avgVolume": 50237297,
    "overview": "Produsen amonia kelas dunia (Panca Amara Utama) dan kilang LPG domestik yang tengah mengembangkan proyek amonia biru beremisi karbon rendah.",
    "website": "https://www.essa.id",
    "headquarters": "DBS Bank Tower, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Amonia (PAU Banggai)",
        "revenueSharePct": 86
      },
      {
        "name": "LPG & Kondensat",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT ESSA Industries Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Trinugraha Akraya Sejahtera",
        "holderType": "CONTROLLING",
        "ownershipPct": 26.8
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 73.2
      }
    ],
    "financials": {
      "revenueB": 5425.53,
      "grossProfitB": 1818.19,
      "operatingProfitB": 1301.67,
      "netIncomeB": 740.98,
      "totalAssetsB": 11890.66,
      "totalLiabilitiesB": 1156.99,
      "totalEquityB": 8213.34,
      "totalDebtB": 3.3,
      "cashB": 2312.82,
      "cfoB": 15671212.02,
      "capexB": 145.49,
      "revenueGrowthPct": -2.12,
      "netIncomeGrowthPct": -10.82,
      "dps": 10.96
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 10.3,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 10.96,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BRMS",
    "name": "PT Bumi Resources Minerals Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "METALS",
    "board": "MAIN",
    "listingDate": "2010-12-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 141784040338,
    "basePrice": 272.0,
    "annualDrift": 0.18,
    "dailyVol": 0.055,
    "avgVolume": 940084847,
    "overview": "Perusahaan tambang emas dan mineral strategis (tembaga, seng, timah hitam) dengan aset tambang emas produksi aktif Poboya di Palu Sulawesi Tengah.",
    "website": "https://www.bumiresourcesminerals.com",
    "headquarters": "Bakrie Tower, Jakarta Selatan",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Produksi Emas & Perak (CPM Palu)",
        "revenueSharePct": 94
      },
      {
        "name": "Jasa Penasihat & Pengembangan Tambang",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bumi Resources Minerals Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Emirates Tarian Global Ventures / Grup Salim-Bakrie",
        "holderType": "CONTROLLING",
        "ownershipPct": 25.1
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 74.9
      }
    ],
    "financials": {
      "revenueB": 4585.8,
      "grossProfitB": 2578.82,
      "operatingProfitB": 1713.69,
      "netIncomeB": 919.71,
      "totalAssetsB": 24101.9,
      "totalLiabilitiesB": 4892.11,
      "totalEquityB": 23006.52,
      "totalDebtB": 3489.92,
      "cashB": 743.64,
      "cfoB": 19451227.3,
      "capexB": 1272.35,
      "revenueGrowthPct": 53.6,
      "netIncomeGrowthPct": 104.9,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "AVIA",
    "name": "PT Avia Avian Tbk",
    "sectorCode": "IDXBASIC",
    "industryCode": "CEMENT",
    "board": "MAIN",
    "listingDate": "2021-12-08",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2021-12-08",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2021-12-08",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2021-12-08",
        "to": null
      }
    ],
    "sharesOutstanding": 59312728400,
    "basePrice": 334.0,
    "annualDrift": 0.0499,
    "dailyVol": 0.0222,
    "avgVolume": 34163087,
    "overview": "Pemimpin pasar cat dekoratif nasional (Avitex, No Drop, Sunguard) dengan jaringan distribusi internal lebih dari 120 pusat distribusi di seluruh Indonesia.",
    "website": "https://www.avianbrands.com",
    "headquarters": "Avian Brands Tower, Surabaya",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Solusi Arsitektur (Cat & Pelapis)",
        "revenueSharePct": 81
      },
      {
        "name": "Barang Dagangan & Bahan Bangunan",
        "revenueSharePct": 19
      }
    ],
    "management": [
      {
        "name": "Direksi PT Avia Avian Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Tancorp Surya Sentosa",
        "holderType": "CONTROLLING",
        "ownershipPct": 36.6
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 63.4
      }
    ],
    "financials": {
      "revenueB": 8123.69,
      "grossProfitB": 3578.26,
      "operatingProfitB": 1923.43,
      "netIncomeB": 1747.46,
      "totalAssetsB": 11084.38,
      "totalLiabilitiesB": 1544.15,
      "totalEquityB": 9537.18,
      "totalDebtB": 86.21,
      "cashB": 1654.81,
      "cfoB": 2009.58,
      "capexB": 502.55,
      "revenueGrowthPct": 8.73,
      "netIncomeGrowthPct": 4.99,
      "dps": 22.26
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 20.92,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 22.26,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "AMRT",
    "name": "PT Sumber Alfaria Trijaya Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "2009-01-15",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX30",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX30",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 41378340400,
    "basePrice": 1040.0,
    "annualDrift": 0.0538,
    "dailyVol": 0.0335,
    "avgVolume": 48219477,
    "overview": "Operator jaringan minimarket Alfamart dan Alfamidi terbesar di Indonesia dan Filipina dengan lebih dari 22.000 gerai serta ekosistem omnichannel Alfagift.",
    "website": "https://www.alfamart.co.id",
    "headquarters": "Alfa Tower Alam Sutera, Tangerang",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Makanan & Minuman Kemasan",
        "revenueSharePct": 71
      },
      {
        "name": "Produk Rumah Tangga & Kebutuhan Harian",
        "revenueSharePct": 29
      }
    ],
    "management": [
      {
        "name": "Direksi PT Sumber Alfaria Trijaya Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Sigmantara Alfindo",
        "holderType": "CONTROLLING",
        "ownershipPct": 53.19
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 46.81
      }
    ],
    "financials": {
      "revenueB": 126737.25,
      "grossProfitB": 27756.25,
      "operatingProfitB": 3228.74,
      "netIncomeB": 3410.89,
      "totalAssetsB": 42579.1,
      "totalLiabilitiesB": 23196.2,
      "totalEquityB": 18021.33,
      "totalDebtB": 2710.43,
      "cashB": 4679.82,
      "cfoB": 10138.98,
      "capexB": 4994.73,
      "revenueGrowthPct": 7.2,
      "netIncomeGrowthPct": 8.35,
      "dps": 34.23
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 32.18,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 34.23,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "CPIN",
    "name": "PT Charoen Pokphand Indonesia Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1991-03-18",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX30",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX30",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 16398000000,
    "basePrice": 2250.0,
    "annualDrift": 0.1751,
    "dailyVol": 0.0273,
    "avgVolume": 17288143,
    "overview": "Perusahaan agribisnis perunggasan terintegrasi terbesar di Indonesia mencakup pakan ternak, pembibitan DOC, ayam pedaging, dan makanan olahan merek Fiesta.",
    "website": "https://www.cp.co.id",
    "headquarters": "Jl. Ancol VIII, Jakarta Utara",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pakan Ternak (Feed)",
        "revenueSharePct": 39
      },
      {
        "name": "Ayam Pedaging & DOC",
        "revenueSharePct": 46
      },
      {
        "name": "Makanan Olahan (Fiesta & Champ)",
        "revenueSharePct": 15
      }
    ],
    "management": [
      {
        "name": "Direksi PT Charoen Pokphand Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Charoen Pokphand Indonesia Group",
        "holderType": "CONTROLLING",
        "ownershipPct": 55.53
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 44.47
      }
    ],
    "financials": {
      "revenueB": 70704.99,
      "grossProfitB": 12420.46,
      "operatingProfitB": 8133.11,
      "netIncomeB": 5643.86,
      "totalAssetsB": 45857.96,
      "totalLiabilitiesB": 11706.87,
      "totalEquityB": 34136.37,
      "totalDebtB": 6662.14,
      "cashB": 4460.7,
      "cfoB": 6490.44,
      "capexB": 1771.34,
      "revenueGrowthPct": 4.78,
      "netIncomeGrowthPct": 52.01,
      "dps": 108.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 101.52,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 108.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "JPFA",
    "name": "PT Japfa Comfeed Indonesia Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1989-10-23",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 11627669901,
    "basePrice": 1345.0,
    "annualDrift": 0.1331,
    "dailyVol": 0.0305,
    "avgVolume": 30194020,
    "overview": "Perusahaan agri-food protein hewani terintegrasi terbesar kedua di Indonesia yang memproduksi pakan ternak, pembibitan unggas, akuakultur, dan olahan daging.",
    "website": "https://www.japfacomfeed.co.id",
    "headquarters": "Wisma Millenia, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Peternakan Komersial & Olahan",
        "revenueSharePct": 44
      },
      {
        "name": "Pakan Ternak",
        "revenueSharePct": 35
      },
      {
        "name": "Pembibitan & Akuakultur",
        "revenueSharePct": 21
      }
    ],
    "management": [
      {
        "name": "Direksi PT Japfa Comfeed Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Japfa Ltd (Singapura)",
        "holderType": "CONTROLLING",
        "ownershipPct": 55.43
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 44.57
      }
    ],
    "financials": {
      "revenueB": 60715.81,
      "grossProfitB": 13191.31,
      "operatingProfitB": 5926.7,
      "netIncomeB": 4004.0,
      "totalAssetsB": 40060.43,
      "totalLiabilitiesB": 20041.47,
      "totalEquityB": 18663.76,
      "totalDebtB": 11862.08,
      "cashB": 3550.01,
      "cfoB": 4857.26,
      "capexB": 2818.66,
      "revenueGrowthPct": 8.81,
      "netIncomeGrowthPct": 32.63,
      "dps": 74.15
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 69.7,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 74.15,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "GGRM",
    "name": "PT Gudang Garam Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1990-08-27",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 1924088000,
    "basePrice": 17100.0,
    "annualDrift": 0.1385,
    "dailyVol": 0.0296,
    "avgVolume": 923160,
    "overview": "Produsen rokok kretek nasional terkemuka asal Kediri dengan merek legendaris Surya dan International serta investasi infrastruktur bandara dan jalan tol Kediri.",
    "website": "https://www.gudanggaramtbk.com",
    "headquarters": "Jl. Semampir II, Kediri",
    "auditor": "KPMG",
    "businessSegments": [
      {
        "name": "Sigaret Kretek Mesin (SKM)",
        "revenueSharePct": 90
      },
      {
        "name": "Sigaret Kretek Tangan (SKT)",
        "revenueSharePct": 8
      },
      {
        "name": "Kertas Karton & Infrastruktur",
        "revenueSharePct": 2
      }
    ],
    "management": [
      {
        "name": "Direksi PT Gudang Garam Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Suryaduta Investama",
        "holderType": "CONTROLLING",
        "ownershipPct": 69.29
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 30.71
      }
    ],
    "financials": {
      "revenueB": 89369.76,
      "grossProfitB": 8984.47,
      "operatingProfitB": 2819.93,
      "netIncomeB": 1556.53,
      "totalAssetsB": 75251.65,
      "totalLiabilitiesB": 12680.82,
      "totalEquityB": 62567.71,
      "totalDebtB": 761.93,
      "cashB": 3613.29,
      "cfoB": 7149.58,
      "capexB": 2477.54,
      "revenueGrowthPct": -9.41,
      "netIncomeGrowthPct": 58.7,
      "dps": 500.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 470.0,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 500.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "HMSP",
    "name": "PT H.M. Sampoerna Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1990-08-15",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 116318076900,
    "basePrice": 710.0,
    "annualDrift": -0.021,
    "dailyVol": 0.0242,
    "avgVolume": 11418500,
    "overview": "Produsen rokok dan produk tembakau bebas asap (IQOS) terkemuka di Indonesia dengan merek A Mild, Dji Sam Soe, dan rasio pembagian dividen mendekati 100%.",
    "website": "https://www.sampoerna.com",
    "headquarters": "One Pacific Place SCBD, Jakarta",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Sigaret Kretek Mesin (A Mild)",
        "revenueSharePct": 62
      },
      {
        "name": "Sigaret Kretek Tangan (Dji Sam Soe)",
        "revenueSharePct": 29
      },
      {
        "name": "Sigaret Putih & Produk Bebas Asap",
        "revenueSharePct": 9
      }
    ],
    "management": [
      {
        "name": "Direksi PT H.M. Sampoerna Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Philip Morris Indonesia",
        "holderType": "CONTROLLING",
        "ownershipPct": 92.5
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 7.5
      }
    ],
    "financials": {
      "revenueB": 112171.99,
      "grossProfitB": 20617.51,
      "operatingProfitB": 9284.37,
      "netIncomeB": 6609.46,
      "totalAssetsB": 51562.51,
      "totalLiabilitiesB": 23211.75,
      "totalEquityB": 28350.76,
      "totalDebtB": 342.87,
      "cashB": 4774.65,
      "cfoB": 8973.76,
      "capexB": 755.39,
      "revenueGrowthPct": -4.84,
      "netIncomeGrowthPct": -0.55,
      "dps": 56.18
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 52.81,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 56.18,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "CMRY",
    "name": "PT Cisarua Mountain Dairy Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "2021-12-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2021-12-06",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2021-12-06",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2021-12-06",
        "to": null
      }
    ],
    "sharesOutstanding": 7934683000,
    "basePrice": 4350.0,
    "annualDrift": 0.1767,
    "dailyVol": 0.0249,
    "avgVolume": 2310617,
    "overview": "Produsen produk susu premium, yogurt (Cimory), dan makanan olahan daging siap saji (Kanzler) dengan pertumbuhan tinggi dan jaringan distribusi Miss Cimory.",
    "website": "https://www.cimory.com",
    "headquarters": "Rukan Taman Meruya, Jakarta Barat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Makanan Konsumsi (Kanzler)",
        "revenueSharePct": 55
      },
      {
        "name": "Produk Olahan Susu & Yogurt",
        "revenueSharePct": 45
      }
    ],
    "management": [
      {
        "name": "Direksi PT Cisarua Mountain Dairy Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Bambang Sutantio",
        "holderType": "CONTROLLING",
        "ownershipPct": 53.56
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 46.44
      }
    ],
    "financials": {
      "revenueB": 10724.0,
      "grossProfitB": 4854.11,
      "operatingProfitB": 5070.85,
      "netIncomeB": 2032.84,
      "totalAssetsB": 8741.15,
      "totalLiabilitiesB": 1956.4,
      "totalEquityB": 6784.56,
      "totalDebtB": 0.43,
      "cashB": 947.92,
      "cfoB": 2337.77,
      "capexB": 663.51,
      "revenueGrowthPct": 18.82,
      "netIncomeGrowthPct": 33.8,
      "dps": 250.02
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 235.02,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 250.02,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "LSIP",
    "name": "PT PP London Sumatra Indonesia Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1996-07-05",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 6819963965,
    "basePrice": 1490.0,
    "annualDrift": 0.1667,
    "dailyVol": 0.0248,
    "avgVolume": 6583840,
    "overview": "Perusahaan perkebunan kelapa sawit dan karet bebas utang bank (net cash besar) di bawah grup Indofood Agri dengan efisiensi agronomi dan benih unggul.",
    "website": "https://www.londonsumatra.com",
    "headquarters": "Ariobimo Sentral, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Produk Kelapa Sawit (CPO & PK)",
        "revenueSharePct": 89
      },
      {
        "name": "Karet & Benih Sawit",
        "revenueSharePct": 11
      }
    ],
    "management": [
      {
        "name": "Direksi PT PP London Sumatra Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Salim Ivomas Pratama Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 59.5
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 40.5
      }
    ],
    "financials": {
      "revenueB": 5511.71,
      "grossProfitB": 2261.34,
      "operatingProfitB": 1948.41,
      "netIncomeB": 1887.76,
      "totalAssetsB": 15540.08,
      "totalLiabilitiesB": 1543.96,
      "totalEquityB": 13999.95,
      "totalDebtB": 0.33,
      "cashB": 7597.47,
      "cfoB": 2170.92,
      "capexB": 433.31,
      "revenueGrowthPct": 20.8,
      "netIncomeGrowthPct": 27.82,
      "dps": 64.99
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 61.09,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 64.99,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "AALI",
    "name": "PT Astra Agro Lestari Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1997-12-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 1924688333,
    "basePrice": 9250.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0214,
    "avgVolume": 1699860,
    "overview": "Perusahaan agribisnis kelapa sawit grup Astra yang mengoperasikan ratusan ribu hektare perkebunan dan fasilitas penyulingan CPO di Sumatra, Kalimantan, dan Sulawesi.",
    "website": "https://www.astra-agro.co.id",
    "headquarters": "Kawasan Industri Pulogadung, Jakarta Timur",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Minyak Sawit Mentah (CPO) & Turunan",
        "revenueSharePct": 86
      },
      {
        "name": "Inti Sawit (Kernel) & Olahan",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT Astra Agro Lestari Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Astra International Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 79.68
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 20.32
      }
    ],
    "financials": {
      "revenueB": 28654.65,
      "grossProfitB": 4631.43,
      "operatingProfitB": 2599.77,
      "netIncomeB": 1471.71,
      "totalAssetsB": 27047.1,
      "totalLiabilitiesB": 2889.47,
      "totalEquityB": 23556.14,
      "totalDebtB": 1011.31,
      "cashB": 2755.72,
      "cfoB": 2292.37,
      "capexB": 781.98,
      "revenueGrowthPct": 31.35,
      "netIncomeGrowthPct": 28.25,
      "dps": 307.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 288.58,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 307.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TAPG",
    "name": "PT Triputra Agro Persada Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "2021-04-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2021-04-12",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2021-04-12",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2021-04-12",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2021-04-12",
        "to": null
      }
    ],
    "sharesOutstanding": 19852540000,
    "basePrice": 1650.0,
    "annualDrift": 0.1275,
    "dailyVol": 0.033,
    "avgVolume": 7547877,
    "overview": "Emiten perkebunan kelapa sawit dengan profil usia tanaman prima (prime age) yang menghasilkan produktivitas tandan buah segar dan imbal hasil dividen tinggi.",
    "website": "https://www.tap-agri.com",
    "headquarters": "The East Tower, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Minyak Kelapa Sawit (CPO)",
        "revenueSharePct": 88
      },
      {
        "name": "Inti Sawit & Karet",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT Triputra Agro Persada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Persada Capital Investama & Triputra",
        "holderType": "CONTROLLING",
        "ownershipPct": 64.2
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 35.8
      }
    ],
    "financials": {
      "revenueB": 11402.2,
      "grossProfitB": 4497.62,
      "operatingProfitB": 3663.99,
      "netIncomeB": 3702.27,
      "totalAssetsB": 14696.56,
      "totalLiabilitiesB": 3009.08,
      "totalEquityB": 11209.08,
      "totalDebtB": 1099.41,
      "cashB": 1651.43,
      "cfoB": 4257.61,
      "capexB": 622.69,
      "revenueGrowthPct": 17.9,
      "netIncomeGrowthPct": 18.65,
      "dps": 165.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 155.1,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 165.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ULTJ",
    "name": "PT Ultra Jaya Milk Industry & Trading Company Tbk",
    "sectorCode": "IDXNONCYC",
    "industryCode": "FOOD_BEV",
    "board": "MAIN",
    "listingDate": "1990-07-02",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 10398175200,
    "basePrice": 1995.0,
    "annualDrift": 0.0524,
    "dailyVol": 0.0229,
    "avgVolume": 6185637,
    "overview": "Pemimpin pasar minuman susu cair UHT (Ultra Milk) dan teh siap minum dalam kemasan aseptik (Teh Kotak) dengan posisi kas bersih sangat kuat.",
    "website": "https://www.ultrajaya.co.id",
    "headquarters": "Jl. Raya Cimareme, Bandung Barat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Minuman Susu UHT (Ultra Milk)",
        "revenueSharePct": 74
      },
      {
        "name": "Minuman Teh & Kesehatan (Teh Kotak)",
        "revenueSharePct": 26
      }
    ],
    "management": [
      {
        "name": "Direksi PT Ultra Jaya Milk Industry & Trading Company Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Prawirawidjaja Prakarsa",
        "holderType": "CONTROLLING",
        "ownershipPct": 21.4
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 78.6
      }
    ],
    "financials": {
      "revenueB": 8767.85,
      "grossProfitB": 2869.31,
      "operatingProfitB": 1576.5,
      "netIncomeB": 1353.3,
      "totalAssetsB": 9253.47,
      "totalLiabilitiesB": 937.01,
      "totalEquityB": 8220.58,
      "totalDebtB": 43.52,
      "cashB": 3163.37,
      "cfoB": 1556.29,
      "capexB": 432.21,
      "revenueGrowthPct": -1.2,
      "netIncomeGrowthPct": 19.06,
      "dps": 46.5
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 43.71,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 46.5,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ERAA",
    "name": "PT Erajaya Swasembada Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "RETAIL",
    "board": "MAIN",
    "listingDate": "2011-12-14",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 15783484900,
    "basePrice": 490.0,
    "annualDrift": 0.1169,
    "dailyVol": 0.0281,
    "avgVolume": 42626693,
    "overview": "Peritel dan distributor perangkat seluler, elektronik gaya hidup (iBox, Erafone), gaya hidup aktif (JD Sports), dan F&B dengan ribuan gerai lintas ASEAN.",
    "website": "https://www.erajaya.com",
    "headquarters": "Erajaya Plaza, Jakarta Barat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Telepon Seluler & Tablet (Erafone/iBox)",
        "revenueSharePct": 78
      },
      {
        "name": "Aksesori, IoT & Gaya Hidup",
        "revenueSharePct": 16
      },
      {
        "name": "Voucher & Produk F&B/Kesehatan",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT Erajaya Swasembada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Eralink International",
        "holderType": "CONTROLLING",
        "ownershipPct": 54.51
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 45.49
      }
    ],
    "financials": {
      "revenueB": 76606.9,
      "grossProfitB": 8351.31,
      "operatingProfitB": 1650.42,
      "netIncomeB": 1195.97,
      "totalAssetsB": 28856.53,
      "totalLiabilitiesB": 18679.24,
      "totalEquityB": 9141.62,
      "totalDebtB": 9399.74,
      "cashB": 2131.02,
      "cfoB": 6128.55,
      "capexB": 904.65,
      "revenueGrowthPct": 17.35,
      "netIncomeGrowthPct": 15.83,
      "dps": 19.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 17.86,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 19.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "LPPF",
    "name": "PT Matahari Department Store Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "RETAIL",
    "board": "MAIN",
    "listingDate": "1989-10-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 1170221600,
    "basePrice": 1635.0,
    "annualDrift": -0.0785,
    "dailyVol": 0.0169,
    "avgVolume": 2217600,
    "overview": "Jaringan department store ritel fesyen kelas menengah terbesar di Indonesia dengan model konsinyasi berarus kas kuat dan pembagian dividen tinggi.",
    "website": "https://www.matahari.com",
    "headquarters": "Menara Matahari Lippo Karawaci, Tangerang",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Penjualan Konsinyasi Fesyen",
        "revenueSharePct": 62
      },
      {
        "name": "Penjualan Beli Putus (Direct Purchase)",
        "revenueSharePct": 38
      }
    ],
    "management": [
      {
        "name": "Direksi PT Matahari Department Store Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Auric Digital Retail Pte Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 43.25
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 56.75
      }
    ],
    "financials": {
      "revenueB": 11034.51,
      "grossProfitB": 3812.25,
      "operatingProfitB": 1024.66,
      "netIncomeB": 725.38,
      "totalAssetsB": 5138.63,
      "totalLiabilitiesB": 4865.72,
      "totalEquityB": 272.9,
      "totalDebtB": 2569.94,
      "cashB": 448.27,
      "cfoB": 882.76,
      "capexB": 140.3,
      "revenueGrowthPct": -10.35,
      "netIncomeGrowthPct": -12.36,
      "dps": 89.92
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 84.52,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 89.92,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "RALS",
    "name": "PT Ramayana Lestari Sentosa Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "RETAIL",
    "board": "MAIN",
    "listingDate": "1996-07-24",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 5931263500,
    "basePrice": 368.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0175,
    "avgVolume": 1525900,
    "overview": "Peritel pakaian dan kebutuhan pokok segmen mass-market dengan neraca bebas utang bank dan cadangan kas tunai yang sangat konservatif.",
    "website": "https://www.ramayana.co.id",
    "headquarters": "Jl. K.H. Wahid Hasyim, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Beli Putus Fesyen",
        "revenueSharePct": 65
      },
      {
        "name": "Komisi Konsinyasi",
        "revenueSharePct": 35
      }
    ],
    "management": [
      {
        "name": "Direksi PT Ramayana Lestari Sentosa Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Ramayana Makmursentosa",
        "holderType": "CONTROLLING",
        "ownershipPct": 55.88
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 44.12
      }
    ],
    "financials": {
      "revenueB": 2365.34,
      "grossProfitB": 1239.06,
      "operatingProfitB": 82.21,
      "netIncomeB": 265.29,
      "totalAssetsB": 4766.97,
      "totalLiabilitiesB": 1274.95,
      "totalEquityB": 3492.01,
      "totalDebtB": 435.07,
      "cashB": 1465.4,
      "cfoB": 305.08,
      "capexB": 458.43,
      "revenueGrowthPct": -14.32,
      "netIncomeGrowthPct": -15.53,
      "dps": 60.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 56.4,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 60.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MNCN",
    "name": "PT Media Nusantara Citra Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "MEDIA",
    "board": "MAIN",
    "listingDate": "2007-06-22",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 13227161510,
    "basePrice": 78.0,
    "annualDrift": 0.0542,
    "dailyVol": 0.0321,
    "avgVolume": 43873880,
    "overview": "Grup media televisi free-to-air (RCTI, MNCTV, GTV, iNews), perpustakaan konten terbesar di Indonesia, dan platform digital RCTI+ serta Vision+.",
    "website": "https://www.mnc.co.id",
    "headquarters": "MNC Tower, Jakarta Pusat",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Iklan Televisi FTA & Non-Digital",
        "revenueSharePct": 62
      },
      {
        "name": "Iklan Digital & Platform OTT",
        "revenueSharePct": 28
      },
      {
        "name": "Lisensi Konten & Talent",
        "revenueSharePct": 10
      }
    ],
    "management": [
      {
        "name": "Direksi PT Media Nusantara Citra Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Global Mediacom Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 45.75
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 54.25
      }
    ],
    "financials": {
      "revenueB": 7652.72,
      "grossProfitB": 3425.57,
      "operatingProfitB": 1424.5,
      "netIncomeB": 1321.47,
      "totalAssetsB": 24885.63,
      "totalLiabilitiesB": 1867.33,
      "totalEquityB": 21837.3,
      "totalDebtB": 1435.7,
      "cashB": 1075.53,
      "cfoB": 1519.69,
      "capexB": 1384.18,
      "revenueGrowthPct": -3.79,
      "netIncomeGrowthPct": 23.13,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "AUTO",
    "name": "PT Astra Otoparts Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "RETAIL",
    "board": "MAIN",
    "listingDate": "1998-06-15",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 4819733000,
    "basePrice": 2830.0,
    "annualDrift": 0.0428,
    "dailyVol": 0.0184,
    "avgVolume": 1644997,
    "overview": "Produsen dan distributor komponen otomotif OEM dan aftermarket terbesar di Indonesia (GS Astra, Aspira, Shop&Drive) serta penyedia stasiun pengisian EV Astra Otopower.",
    "website": "https://www.astra-otoparts.com",
    "headquarters": "Jl. Raya Pegangsaan Dua, Jakarta Utara",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Manufaktur Komponen OEM",
        "revenueSharePct": 54
      },
      {
        "name": "Perdagangan & Aftermarket",
        "revenueSharePct": 46
      }
    ],
    "management": [
      {
        "name": "Direksi PT Astra Otoparts Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Astra International Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 80.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 20.0
      }
    ],
    "financials": {
      "revenueB": 19906.77,
      "grossProfitB": 3366.22,
      "operatingProfitB": 1265.93,
      "netIncomeB": 2205.02,
      "totalAssetsB": 22615.48,
      "totalLiabilitiesB": 5651.1,
      "totalEquityB": 15687.94,
      "totalDebtB": 597.49,
      "cashB": 4530.26,
      "cfoB": 2535.77,
      "capexB": 544.38,
      "revenueGrowthPct": 4.37,
      "netIncomeGrowthPct": 8.43,
      "dps": 192.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 180.48,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 192.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MAPA",
    "name": "PT Map Aktif Adiperkasa Tbk",
    "sectorCode": "IDXCYC",
    "industryCode": "RETAIL",
    "board": "MAIN",
    "listingDate": "2018-07-11",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 28504000000,
    "basePrice": 625.0,
    "annualDrift": 0.1301,
    "dailyVol": 0.0299,
    "avgVolume": 17628157,
    "overview": "Peritel olahraga, gaya hidup aktif, dan mainan anak terbesar di Asia Tenggara pemegang lisensi Nike, New Balance, Converse, Skechers, Foot Locker, dan Kidz Station.",
    "website": "https://www.mapactive.id",
    "headquarters": "Sahid Sudirman Center, Jakarta Pusat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Ritel Olahraga & Leisure",
        "revenueSharePct": 84
      },
      {
        "name": "Mainan Anak & Multi-Brand",
        "revenueSharePct": 16
      }
    ],
    "management": [
      {
        "name": "Direksi PT Map Aktif Adiperkasa Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Mitra Adiperkasa Tbk (MAPI)",
        "holderType": "CONTROLLING",
        "ownershipPct": 68.84
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 31.16
      }
    ],
    "financials": {
      "revenueB": 19279.92,
      "grossProfitB": 9088.89,
      "operatingProfitB": 2486.42,
      "netIncomeB": 1720.89,
      "totalAssetsB": 14179.48,
      "totalLiabilitiesB": 5336.09,
      "totalEquityB": 8715.1,
      "totalDebtB": 1877.95,
      "cashB": 1457.84,
      "cfoB": 1979.02,
      "capexB": 969.13,
      "revenueGrowthPct": 12.19,
      "netIncomeGrowthPct": 27.1,
      "dps": 4.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 3.76,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 4.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ASGR",
    "name": "PT Astra Graphia Tbk",
    "sectorCode": "IDXINDUST",
    "industryCode": "HOLDING_IND",
    "board": "MAIN",
    "listingDate": "1989-11-15",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 1348780500,
    "basePrice": 2280.0,
    "annualDrift": 0.1218,
    "dailyVol": 0.0346,
    "avgVolume": 3785567,
    "overview": "Penyedia solusi dokumen digital (mitra eksklusif Fujifilm Business Innovation), layanan teknologi informasi (AGIT), dan solusi perkantoran di bawah grup Astra.",
    "website": "https://www.astragraphia.co.id",
    "headquarters": "Jl. Kramat Raya, Jakarta Pusat",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Solusi Dokumen (Fujifilm)",
        "revenueSharePct": 62
      },
      {
        "name": "Solusi Teknologi Informasi (AGIT)",
        "revenueSharePct": 32
      },
      {
        "name": "Solusi Perkantoran",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT Astra Graphia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Astra International Tbk",
        "holderType": "CONTROLLING",
        "ownershipPct": 76.87
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 23.13
      }
    ],
    "financials": {
      "revenueB": 2990.79,
      "grossProfitB": 724.61,
      "operatingProfitB": 279.11,
      "netIncomeB": 270.62,
      "totalAssetsB": 3118.84,
      "totalLiabilitiesB": 1026.72,
      "totalEquityB": 2092.12,
      "totalDebtB": 24.18,
      "cashB": 1848.76,
      "cfoB": 311.21,
      "capexB": 18.33,
      "revenueGrowthPct": 6.27,
      "netIncomeGrowthPct": 32.23,
      "dps": 80.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 75.2,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 80.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "ARNA",
    "name": "PT Arwana Citramulia Tbk",
    "sectorCode": "IDXINDUST",
    "industryCode": "HOLDING_IND",
    "board": "MAIN",
    "listingDate": "2001-07-17",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 7029976876,
    "basePrice": 505.0,
    "annualDrift": 0.0249,
    "dailyVol": 0.0119,
    "avgVolume": 1692660,
    "overview": "Produsen ubin keramik dan porselen paling efisien di Indonesia dengan tingkat utilisasi pabrik tinggi, margin laba solid, dan kebijakan dividen konsisten.",
    "website": "https://www.arwanacitra.com",
    "headquarters": "Sentra Niaga Puri Indah, Jakarta Barat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Keramik Segmen Menengah-Bawah (Arwana)",
        "revenueSharePct": 64
      },
      {
        "name": "Keramik & Porselen Premium (Uno/Arna)",
        "revenueSharePct": 36
      }
    ],
    "management": [
      {
        "name": "Direksi PT Arwana Citramulia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Tandean Rustandy",
        "holderType": "CONTROLLING",
        "ownershipPct": 37.9
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 62.1
      }
    ],
    "financials": {
      "revenueB": 2914.33,
      "grossProfitB": 883.91,
      "operatingProfitB": 528.09,
      "netIncomeB": 400.48,
      "totalAssetsB": 2883.86,
      "totalLiabilitiesB": 949.19,
      "totalEquityB": 1896.8,
      "totalDebtB": 72.97,
      "cashB": 377.94,
      "cfoB": 460.55,
      "capexB": 305.53,
      "revenueGrowthPct": 10.71,
      "netIncomeGrowthPct": -5.99,
      "dps": 43.22
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 40.63,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 43.22,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "HEXA",
    "name": "PT Hexindo Adiperkasa Tbk",
    "sectorCode": "IDXINDUST",
    "industryCode": "HEAVY_EQ",
    "board": "MAIN",
    "listingDate": "1995-02-13",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 840000000,
    "basePrice": 2990.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0163,
    "avgVolume": 181067,
    "overview": "Distributor resmi alat berat Hitachi dan Bell Equipment untuk sektor pertambangan, perkebunan, konstruksi, dan kehutanan yang terkenal dengan dividend yield tinggi.",
    "website": "https://www.hexindo-tbk.co.id",
    "headquarters": "Kawasan Industri Pulogadung, Jakarta Timur",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Penjualan Unit Alat Berat",
        "revenueSharePct": 56
      },
      {
        "name": "Suku Cadang & Kontrak Pemeliharaan",
        "revenueSharePct": 44
      }
    ],
    "management": [
      {
        "name": "Direksi PT Hexindo Adiperkasa Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Hitachi Construction Machinery Co. Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 48.59
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 51.41
      }
    ],
    "financials": {
      "revenueB": 9478.99,
      "grossProfitB": 1470.86,
      "operatingProfitB": 478.42,
      "netIncomeB": 293.94,
      "totalAssetsB": 7485.61,
      "totalLiabilitiesB": 4451.14,
      "totalEquityB": 3034.47,
      "totalDebtB": 1722.94,
      "cashB": 272.24,
      "cfoB": 13946020.91,
      "capexB": 54.57,
      "revenueGrowthPct": -1.39,
      "netIncomeGrowthPct": -48.54,
      "dps": 476.04
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 447.48,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 476.04,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "IMPC",
    "name": "PT Impack Pratama Industri Tbk",
    "sectorCode": "IDXINDUST",
    "industryCode": "HOLDING_IND",
    "board": "MAIN",
    "listingDate": "2014-12-17",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 54907000000,
    "basePrice": 645.0,
    "annualDrift": 0.0854,
    "dailyVol": 0.0512,
    "avgVolume": 9506117,
    "overview": "Produsen bahan bangunan polimer dan atap modern terdepan (Alderon uPVC, Twinlite polikarbonat) dengan pabrik di Indonesia, Malaysia, Vietnam, dan Australia.",
    "website": "https://www.impack-pratama.com",
    "headquarters": "Altira Business Park, Jakarta Utara",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Produk Atap & Lembaran Polimer",
        "revenueSharePct": 78
      },
      {
        "name": "Distribusi Bahan Bangunan & Resin",
        "revenueSharePct": 22
      }
    ],
    "management": [
      {
        "name": "Direksi PT Impack Pratama Industri Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Harimas Tunggal Perkasa",
        "holderType": "CONTROLLING",
        "ownershipPct": 44.3
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 55.7
      }
    ],
    "financials": {
      "revenueB": 4271.46,
      "grossProfitB": 1688.9,
      "operatingProfitB": 847.58,
      "netIncomeB": 620.04,
      "totalAssetsB": 5309.67,
      "totalLiabilitiesB": 1911.66,
      "totalEquityB": 3141.75,
      "totalDebtB": 1049.54,
      "cashB": 711.33,
      "cfoB": 713.05,
      "capexB": 136.36,
      "revenueGrowthPct": 10.15,
      "netIncomeGrowthPct": 14.95,
      "dps": 0.05
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 0.05,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 0.05,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "SIDO",
    "name": "PT Industri Jamu dan Farmasi Sido Muncul Tbk",
    "sectorCode": "IDXHEALTH",
    "industryCode": "PHARMA",
    "board": "MAIN",
    "listingDate": "2013-12-18",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 29435200000,
    "basePrice": 344.0,
    "annualDrift": 0.0313,
    "dailyVol": 0.0179,
    "avgVolume": 16936483,
    "overview": "Produsen jamu modern dan obat herbal terstandar terbesar di Indonesia (Tolak Angin, Kuku Bima) dengan margin laba bersih superior, tanpa utang, dan dividen tinggi.",
    "website": "https://www.sidomuncul.co.id",
    "headquarters": "Menara Suara Merdeka, Semarang",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Jamu Herbal & Suplemen (Tolak Angin)",
        "revenueSharePct": 66
      },
      {
        "name": "Makanan & Minuman Kesehatan",
        "revenueSharePct": 30
      },
      {
        "name": "Farmasi",
        "revenueSharePct": 4
      }
    ],
    "management": [
      {
        "name": "Direksi PT Industri Jamu dan Farmasi Sido Muncul Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Hotel Candi Baru",
        "holderType": "CONTROLLING",
        "ownershipPct": 77.59
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 22.41
      }
    ],
    "financials": {
      "revenueB": 4079.66,
      "grossProfitB": 2365.09,
      "operatingProfitB": 1523.35,
      "netIncomeB": 1229.2,
      "totalAssetsB": 3681.88,
      "totalLiabilitiesB": 561.44,
      "totalEquityB": 3120.43,
      "totalDebtB": 4.11,
      "cashB": 462.59,
      "cfoB": 1413.58,
      "capexB": 58.54,
      "revenueGrowthPct": 4.1,
      "netIncomeGrowthPct": 4.97,
      "dps": 43.32
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 40.72,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 43.32,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "HEAL",
    "name": "PT Medikaloka Hermina Tbk",
    "sectorCode": "IDXHEALTH",
    "industryCode": "HOSPITAL",
    "board": "MAIN",
    "listingDate": "2018-05-16",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 15365950000,
    "basePrice": 486.0,
    "annualDrift": -0.0347,
    "dailyVol": 0.0285,
    "avgVolume": 9889207,
    "overview": "Jaringan rumah sakit swasta dengan jumlah cabang terbanyak di Indonesia (50+ rumah sakit) yang unggul dalam layanan ibu-anak, spesialistik, dan efisiensi pasien BPJS.",
    "website": "https://www.herminahospitals.com",
    "headquarters": "Hermina Tower Kemayoran, Jakarta Pusat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Layanan Rawat Inap",
        "revenueSharePct": 59
      },
      {
        "name": "Layanan Rawat Jalan & Penunjang",
        "revenueSharePct": 41
      }
    ],
    "management": [
      {
        "name": "Direksi PT Medikaloka Hermina Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Dokter Pendiri & Astra International",
        "holderType": "CONTROLLING",
        "ownershipPct": 42.1
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 57.9
      }
    ],
    "financials": {
      "revenueB": 7133.54,
      "grossProfitB": 2414.35,
      "operatingProfitB": 941.36,
      "netIncomeB": 429.55,
      "totalAssetsB": 11887.06,
      "totalLiabilitiesB": 4677.21,
      "totalEquityB": 5676.6,
      "totalDebtB": 3225.37,
      "cashB": 727.79,
      "cfoB": 570.68,
      "capexB": 1749.99,
      "revenueGrowthPct": 6.2,
      "netIncomeGrowthPct": -19.85,
      "dps": 10.12
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 9.51,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 10.12,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "SILO",
    "name": "PT Siloam International Hospitals Tbk",
    "sectorCode": "IDXHEALTH",
    "industryCode": "HOSPITAL",
    "board": "MAIN",
    "listingDate": "2013-09-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 12987503744,
    "basePrice": 1555.0,
    "annualDrift": 0.0909,
    "dailyVol": 0.0244,
    "avgVolume": 1626867,
    "overview": "Jaringan rumah sakit swasta berstandar internasional dengan pusat keunggulan kardiologi, onkologi, neurologi, dan kompleksitas tindakan medis bernilai tinggi.",
    "website": "https://www.siloamhospitals.com",
    "headquarters": "Siloam Hospitals Lippo Village, Tangerang",
    "auditor": "PwC",
    "businessSegments": [
      {
        "name": "Rawat Inap & Tindakan Kompleks",
        "revenueSharePct": 57
      },
      {
        "name": "Rawat Jalan & Diagnostik",
        "revenueSharePct": 43
      }
    ],
    "management": [
      {
        "name": "Direksi PT Siloam International Hospitals Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Sight Investment Company Pte Ltd",
        "holderType": "CONTROLLING",
        "ownershipPct": 55.4
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 44.6
      }
    ],
    "financials": {
      "revenueB": 12847.43,
      "grossProfitB": 4946.79,
      "operatingProfitB": 1751.0,
      "netIncomeB": 1112.66,
      "totalAssetsB": 14498.06,
      "totalLiabilitiesB": 4569.1,
      "totalEquityB": 9695.76,
      "totalDebtB": 1636.71,
      "cashB": 1159.89,
      "cfoB": 1279.56,
      "capexB": 1793.19,
      "revenueGrowthPct": 5.24,
      "netIncomeGrowthPct": 23.33,
      "dps": 27.41
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 25.77,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 27.41,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TSPC",
    "name": "PT Tempo Scan Pacific Tbk",
    "sectorCode": "IDXHEALTH",
    "industryCode": "PHARMA",
    "board": "MAIN",
    "listingDate": "1994-06-17",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 4509864300,
    "basePrice": 2250.0,
    "annualDrift": 0.0018,
    "dailyVol": 0.0135,
    "avgVolume": 652730,
    "overview": "Perusahaan farmasi, produk konsumen, dan distribusi kesehatan nasional pemilik merek Bodrex, Hemaviton, Oskadon, Marina, dan Vidoran.",
    "website": "https://www.temposcangroup.com",
    "headquarters": "Tempo Scan Tower, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Distribusi Farmasi & Konsumen",
        "revenueSharePct": 44
      },
      {
        "name": "Produk Konsumen & Kosmetika",
        "revenueSharePct": 31
      },
      {
        "name": "Farmasi & Nutrisi",
        "revenueSharePct": 25
      }
    ],
    "management": [
      {
        "name": "Direksi PT Tempo Scan Pacific Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Bogamulia Nagadi",
        "holderType": "CONTROLLING",
        "ownershipPct": 86.42
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 13.58
      }
    ],
    "financials": {
      "revenueB": 14005.03,
      "grossProfitB": 5324.53,
      "operatingProfitB": 1703.11,
      "netIncomeB": 1406.76,
      "totalAssetsB": 13085.25,
      "totalLiabilitiesB": 3425.12,
      "totalEquityB": 9191.91,
      "totalDebtB": 1060.82,
      "cashB": 4637.95,
      "cfoB": 156.83,
      "capexB": 551.21,
      "revenueGrowthPct": 2.57,
      "netIncomeGrowthPct": -2.83,
      "dps": 179.93
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 169.13,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 179.93,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "CTRA",
    "name": "PT Ciputra Development Tbk",
    "sectorCode": "IDXPROP",
    "industryCode": "REAL_ESTATE",
    "board": "MAIN",
    "listingDate": "1994-03-28",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI",
      "JII"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "JII",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 18535695255,
    "basePrice": 444.0,
    "annualDrift": 0.1268,
    "dailyVol": 0.0236,
    "avgVolume": 39346900,
    "overview": "Pengembang properti paling terdiversifikasi secara geografis di Indonesia (CitraLand, CitraGarden, Ciputra World) mencakup residensial, mal, perkantoran, dan rumah sakit.",
    "website": "https://www.ciputradevelopment.com",
    "headquarters": "Ciputra World 1, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pengembangan Residensial & Ruko",
        "revenueSharePct": 78
      },
      {
        "name": "Pendapatan Berulang (Mal, Hotel, RS)",
        "revenueSharePct": 22
      }
    ],
    "management": [
      {
        "name": "Direksi PT Ciputra Development Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Sang Pelopor",
        "holderType": "CONTROLLING",
        "ownershipPct": 52.85
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 47.15
      }
    ],
    "financials": {
      "revenueB": 12616.69,
      "grossProfitB": 5994.93,
      "operatingProfitB": 3833.77,
      "netIncomeB": 2663.1,
      "totalAssetsB": 47988.42,
      "totalLiabilitiesB": 21069.69,
      "totalEquityB": 24068.83,
      "totalDebtB": 9834.85,
      "cashB": 10362.35,
      "cfoB": 3062.56,
      "capexB": 721.39,
      "revenueGrowthPct": 12.77,
      "netIncomeGrowthPct": 25.25,
      "dps": 24.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 22.56,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 24.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "SMRA",
    "name": "PT Summarecon Agung Tbk",
    "sectorCode": "IDXPROP",
    "industryCode": "REAL_ESTATE",
    "board": "MAIN",
    "listingDate": "1990-05-07",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 16508568358,
    "basePrice": 258.0,
    "annualDrift": -0.08,
    "dailyVol": 0.026,
    "avgVolume": 18033573,
    "overview": "Pengembang kota mandiri premium (Kelapa Gading, Serpong, Bekasi, Bandung, Bogor, Crown Gading) yang didukung pusat perbelanjaan Summarecon Mall berokupansi tinggi.",
    "website": "https://www.summarecon.com",
    "headquarters": "Plaza Summarecon, Jakarta Timur",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Pengembangan Properti Kota Mandiri",
        "revenueSharePct": 67
      },
      {
        "name": "Investasi Properti (Summarecon Mall)",
        "revenueSharePct": 25
      },
      {
        "name": "Rekreasi, Hotel & Manajemen",
        "revenueSharePct": 8
      }
    ],
    "management": [
      {
        "name": "Direksi PT Summarecon Agung Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Semarop Agung",
        "holderType": "CONTROLLING",
        "ownershipPct": 33.83
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 66.17
      }
    ],
    "financials": {
      "revenueB": 8766.93,
      "grossProfitB": 4375.56,
      "operatingProfitB": 2581.54,
      "netIncomeB": 766.55,
      "totalAssetsB": 38342.51,
      "totalLiabilitiesB": 22337.63,
      "totalEquityB": 11654.54,
      "totalDebtB": 13329.5,
      "cashB": 3378.69,
      "cfoB": 881.53,
      "capexB": 158.13,
      "revenueGrowthPct": -17.47,
      "netIncomeGrowthPct": -44.19,
      "dps": 8.99
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 8.45,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 8.99,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "DMAS",
    "name": "PT Puradelta Lestari Tbk",
    "sectorCode": "IDXPROP",
    "industryCode": "REAL_ESTATE",
    "board": "MAIN",
    "listingDate": "2015-05-29",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI",
      "IDXHIDIV20"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "IDXHIDIV20",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 48198111100,
    "basePrice": 159.0,
    "annualDrift": -0.08,
    "dailyVol": 0.0275,
    "avgVolume": 105308513,
    "overview": "Pengembang kawasan industri modern Kota Deltamas yang menjadi magnet utama investasi data center hyperscale dan manufaktur otomotif dengan dividen sangat tinggi.",
    "website": "https://www.deltamas.co.id",
    "headquarters": "Kota Deltamas, Cikarang Pusat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Penjualan Lahan Industri & Data Center",
        "revenueSharePct": 88
      },
      {
        "name": "Komersial, Hunian & Sewa",
        "revenueSharePct": 12
      }
    ],
    "management": [
      {
        "name": "Direksi PT Puradelta Lestari Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Sumber Arusmulia (Sinar Mas) & Sojitz",
        "holderType": "CONTROLLING",
        "ownershipPct": 82.28
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 17.72
      }
    ],
    "financials": {
      "revenueB": 1309.09,
      "grossProfitB": 867.29,
      "operatingProfitB": 812.51,
      "netIncomeB": 800.31,
      "totalAssetsB": 7121.95,
      "totalLiabilitiesB": 508.54,
      "totalEquityB": 6609.85,
      "totalDebtB": 177.99,
      "cashB": 377.0,
      "cfoB": 920.36,
      "capexB": 53.43,
      "revenueGrowthPct": -35.6,
      "netIncomeGrowthPct": -39.99,
      "dps": 29.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 27.26,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 29.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "PANI",
    "name": "PT Pantai Indah Kapuk Dua Tbk",
    "sectorCode": "IDXPROP",
    "industryCode": "REAL_ESTATE",
    "board": "MAIN",
    "listingDate": "2018-09-18",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 18117025598,
    "basePrice": 2550.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0383,
    "avgVolume": 3961400,
    "overview": "Pengembang kawasan terpadu tepi pantai PIK 2 di utara Jakarta dengan cadangan lahan sangat luas untuk hunian mewah, CBD komersial, dan destinasi pariwisata.",
    "website": "https://www.pik2.com",
    "headquarters": "PIK 2, Tangerang Banten",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Penjualan Kaveling Komersial & Ruko",
        "revenueSharePct": 58
      },
      {
        "name": "Pengembangan Hunian Residensial",
        "revenueSharePct": 42
      }
    ],
    "management": [
      {
        "name": "Direksi PT Pantai Indah Kapuk Dua Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Multi Artha Pratama (Agung Sedayu & Salim)",
        "holderType": "CONTROLLING",
        "ownershipPct": 89.92
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 10.08
      }
    ],
    "financials": {
      "revenueB": 4316.01,
      "grossProfitB": 2593.32,
      "operatingProfitB": 2157.26,
      "netIncomeB": 1147.32,
      "totalAssetsB": 50584.51,
      "totalLiabilitiesB": 18920.03,
      "totalEquityB": 27155.06,
      "totalDebtB": 549.72,
      "cashB": 3844.8,
      "cfoB": 1319.42,
      "capexB": 197.58,
      "revenueGrowthPct": 52.37,
      "netIncomeGrowthPct": 83.89,
      "dps": 4.88
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 4.59,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 4.88,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "BUKA",
    "name": "PT Bukalapak.com Tbk",
    "sectorCode": "IDXTECH",
    "industryCode": "ECOMMERCE",
    "board": "MAIN",
    "listingDate": "2021-08-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "LQ45",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "LQ45",
        "from": "2021-08-06",
        "to": null
      },
      {
        "index": "IDX80",
        "from": "2021-08-06",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2021-08-06",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2021-08-06",
        "to": null
      }
    ],
    "sharesOutstanding": 92970828660,
    "basePrice": 100.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0286,
    "avgVolume": 57601493,
    "overview": "Perusahaan teknologi digital dengan jaringan kemitraan warung Mitra Bukalapak, produk virtual, gaming, ritel khusus, serta cadangan kas dan obligasi pemerintah besar.",
    "website": "https://www.bukalapak.com",
    "headquarters": "Metropolitan Tower, Jakarta Selatan",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Mitra Bukalapak & Produk Digital",
        "revenueSharePct": 56
      },
      {
        "name": "Marketplace & Gaming",
        "revenueSharePct": 44
      }
    ],
    "management": [
      {
        "name": "Direksi PT Bukalapak.com Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Kreatif Media Karya (EMTEK) & GIC",
        "holderType": "CONTROLLING",
        "ownershipPct": 34.1
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 65.9
      }
    ],
    "financials": {
      "revenueB": 6510.03,
      "grossProfitB": 519.28,
      "operatingProfitB": -175.12,
      "netIncomeB": 3142.05,
      "totalAssetsB": 26030.76,
      "totalLiabilitiesB": 717.3,
      "totalEquityB": 25301.15,
      "totalDebtB": 112.91,
      "cashB": 16211.04,
      "cfoB": 3613.36,
      "capexB": 31.2,
      "revenueGrowthPct": 45.96,
      "netIncomeGrowthPct": 250.0,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "EMTK",
    "name": "PT Elang Mahkota Teknologi Tbk",
    "sectorCode": "IDXTECH",
    "industryCode": "ECOMMERCE",
    "board": "MAIN",
    "listingDate": "2010-01-12",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 61182504933,
    "basePrice": 246.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0387,
    "avgVolume": 64955947,
    "overview": "Induk konglomerasi teknologi, media, kesehatan (EMC Healthcare), solusi pembayaran digital (DANA), dan layanan keuangan terkemuka di Indonesia.",
    "website": "https://www.emtek.co.id",
    "headquarters": "SCTV Tower Senayan City, Jakarta",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Media & Konten Digital (SCMA/Vidio)",
        "revenueSharePct": 52
      },
      {
        "name": "Solusi TI & Kesehatan (EMC)",
        "revenueSharePct": 34
      },
      {
        "name": "Investasi Teknologi & Fintech",
        "revenueSharePct": 14
      }
    ],
    "management": [
      {
        "name": "Direksi PT Elang Mahkota Teknologi Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Eddy Kusnadi Sariaatmadja",
        "holderType": "CONTROLLING",
        "ownershipPct": 24.9
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 75.1
      }
    ],
    "financials": {
      "revenueB": 19119.72,
      "grossProfitB": 5055.5,
      "operatingProfitB": 890.98,
      "netIncomeB": 6789.29,
      "totalAssetsB": 60770.08,
      "totalLiabilitiesB": 7378.6,
      "totalEquityB": 37837.36,
      "totalDebtB": 2140.95,
      "cashB": 22422.4,
      "cfoB": 7807.68,
      "capexB": 856.53,
      "revenueGrowthPct": 56.29,
      "netIncomeGrowthPct": 250.0,
      "dps": 47.19
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 44.36,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 47.19,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "MTDL",
    "name": "PT Metrodata Electronics Tbk",
    "sectorCode": "IDXTECH",
    "industryCode": "ECOMMERCE",
    "board": "MAIN",
    "listingDate": "1990-04-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 12276884585,
    "basePrice": 410.0,
    "annualDrift": 0.0624,
    "dailyVol": 0.0165,
    "avgVolume": 598070,
    "overview": "Distributor perangkat TIK dan penyedia solusi transformasi digital enterprise (cloud, keamanan siber, data AI, ERP) terbesar di Indonesia.",
    "website": "https://www.metrodata.co.id",
    "headquarters": "APL Tower Podomoro City, Jakarta Barat",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Distribusi Perangkat TIK",
        "revenueSharePct": 74
      },
      {
        "name": "Solusi & Konsultasi Digital (Cloud/AI)",
        "revenueSharePct": 26
      }
    ],
    "management": [
      {
        "name": "Direksi PT Metrodata Electronics Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Ciputra Corpora",
        "holderType": "CONTROLLING",
        "ownershipPct": 43.91
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 56.09
      }
    ],
    "financials": {
      "revenueB": 27177.76,
      "grossProfitB": 2232.54,
      "operatingProfitB": 1435.57,
      "netIncomeB": 813.99,
      "totalAssetsB": 13122.38,
      "totalLiabilitiesB": 6807.57,
      "totalEquityB": 4712.29,
      "totalDebtB": 1129.44,
      "cashB": 1298.89,
      "cfoB": 2174.22,
      "capexB": 36.16,
      "revenueGrowthPct": 8.07,
      "netIncomeGrowthPct": 10.03,
      "dps": 24.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 22.56,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 24.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "DCII",
    "name": "PT DCI Indonesia Tbk",
    "sectorCode": "IDXTECH",
    "industryCode": "ECOMMERCE",
    "board": "DEVELOPMENT",
    "listingDate": "2021-01-06",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "ISSI",
        "from": "2021-01-06",
        "to": null
      }
    ],
    "sharesOutstanding": 2383745900,
    "basePrice": 127000.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0244,
    "avgVolume": 50000,
    "overview": "Operator pusat data (data center) Tier-IV pertama di Asia Tenggara yang melayani penyedia cloud global, perbankan besar, dan infrastruktur AI Indonesia.",
    "website": "https://www.dci-indonesia.com",
    "headquarters": "Kawasan Industri MM2100, Cibitung Bekasi",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Layanan Kolokasi Data Center Tier-IV",
        "revenueSharePct": 94
      },
      {
        "name": "Interkoneksi & Layanan Terkelola",
        "revenueSharePct": 6
      }
    ],
    "management": [
      {
        "name": "Direksi PT DCI Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "Otto Toto Sugiri & Anthoni Salim",
        "holderType": "CONTROLLING",
        "ownershipPct": 41.0
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 59.0
      }
    ],
    "financials": {
      "revenueB": 2540.03,
      "grossProfitB": 1373.0,
      "operatingProfitB": 1240.73,
      "netIncomeB": 1001.33,
      "totalAssetsB": 6648.41,
      "totalLiabilitiesB": 2642.88,
      "totalEquityB": 3896.88,
      "totalDebtB": 1879.23,
      "cashB": 255.78,
      "cfoB": 1151.53,
      "capexB": 1733.75,
      "revenueGrowthPct": 40.14,
      "netIncomeGrowthPct": 25.72,
      "dps": 0.0
    },
    "dividends": []
  },
  {
    "symbol": "ASSA",
    "name": "PT Adi Sarana Armada Tbk",
    "sectorCode": "IDXTRANS",
    "industryCode": "LOGISTICS",
    "board": "MAIN",
    "listingDate": "2012-11-12",
    "isSyariah": false,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 3691137517,
    "basePrice": 470.0,
    "annualDrift": 0.18,
    "dailyVol": 0.0304,
    "avgVolume": 8016760,
    "overview": "Perusahaan mobilitas dan logistik terintegrasi penyedia sewa kendaraan korporasi (ASSA Rent), lelang otomotif (JBA), ekosistem mobil bekas (Autopedia), dan logistik (Anteraja).",
    "website": "https://www.assarent.co.id",
    "headquarters": "Graha Kirana, Jakarta Utara",
    "auditor": "EY",
    "businessSegments": [
      {
        "name": "Sewa Kendaraan Korporasi & Pengemudi",
        "revenueSharePct": 44
      },
      {
        "name": "Ekosistem Mobil Bekas & Lelang (ASLC)",
        "revenueSharePct": 31
      },
      {
        "name": "Logistik & Pengiriman (Anteraja)",
        "revenueSharePct": 25
      }
    ],
    "management": [
      {
        "name": "Direksi PT Adi Sarana Armada Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Daya Adicipta Mustika & Prodjo Sunarjanto",
        "holderType": "CONTROLLING",
        "ownershipPct": 31.8
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 68.2
      }
    ],
    "financials": {
      "revenueB": 5989.49,
      "grossProfitB": 1902.68,
      "operatingProfitB": 1021.85,
      "netIncomeB": 417.75,
      "totalAssetsB": 8473.09,
      "totalLiabilitiesB": 5279.49,
      "totalEquityB": 2192.78,
      "totalDebtB": 4281.71,
      "cashB": 1085.24,
      "cfoB": 480.41,
      "capexB": 176.2,
      "revenueGrowthPct": 20.86,
      "netIncomeGrowthPct": 71.39,
      "dps": 51.85
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 48.74,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 51.85,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "SMDR",
    "name": "PT Samudera Indonesia Tbk",
    "sectorCode": "IDXTRANS",
    "industryCode": "LOGISTICS",
    "board": "MAIN",
    "listingDate": "1999-07-05",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "IDX80",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "IDX80",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 16375600000,
    "basePrice": 310.0,
    "annualDrift": 0.0429,
    "dailyVol": 0.0326,
    "avgVolume": 11759503,
    "overview": "Perusahaan pelayaran peti kemas, tanker, pelabuhan, dan logistik rantai pasok terintegrasi terbesar di Indonesia dengan jaringan rute Asia dan Timur Tengah.",
    "website": "https://www.samudera.id",
    "headquarters": "Samudera Indonesia Building, Jakarta Barat",
    "auditor": "Deloitte",
    "businessSegments": [
      {
        "name": "Pelayaran Peti Kemas & Curah",
        "revenueSharePct": 76
      },
      {
        "name": "Jasa Pelabuhan & Terminal",
        "revenueSharePct": 14
      },
      {
        "name": "Logistik & Keagenan",
        "revenueSharePct": 10
      }
    ],
    "management": [
      {
        "name": "Direksi PT Samudera Indonesia Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Samudera Indonesia Tangguh",
        "holderType": "CONTROLLING",
        "ownershipPct": 57.98
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 42.02
      }
    ],
    "financials": {
      "revenueB": 14743.73,
      "grossProfitB": 2708.76,
      "operatingProfitB": 1685.17,
      "netIncomeB": 957.25,
      "totalAssetsB": 26230.73,
      "totalLiabilitiesB": 12005.73,
      "totalEquityB": 10047.28,
      "totalDebtB": 8927.88,
      "cashB": 5843.38,
      "cfoB": 21691801.22,
      "capexB": 1501.61,
      "revenueGrowthPct": 8.72,
      "netIncomeGrowthPct": 2.66,
      "dps": 12.47
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 11.72,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 12.47,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  },
  {
    "symbol": "TMAS",
    "name": "PT Temas Tbk",
    "sectorCode": "IDXTRANS",
    "industryCode": "LOGISTICS",
    "board": "MAIN",
    "listingDate": "2003-07-09",
    "isSyariah": true,
    "indicesMembership": [
      "IHSG",
      "KOMPAS100",
      "ISSI"
    ],
    "historicalIndices": [
      {
        "index": "KOMPAS100",
        "from": "2020-01-01",
        "to": null
      },
      {
        "index": "ISSI",
        "from": "2020-01-01",
        "to": null
      }
    ],
    "sharesOutstanding": 56868856000,
    "basePrice": 112.0,
    "annualDrift": -0.0772,
    "dailyVol": 0.0324,
    "avgVolume": 4585310,
    "overview": "Perusahaan pelayaran peti kemas domestik pelopor rute tol laut antar-pulau di seluruh Nusantara yang dilengkapi layanan bongkar muat (stevedoring) dan depo kontainer.",
    "website": "https://www.temas.id",
    "headquarters": "Jl. Yos Sudarso, Jakarta Utara",
    "auditor": "BDO",
    "businessSegments": [
      {
        "name": "Jasa Pelayaran Peti Kemas Domestik",
        "revenueSharePct": 79
      },
      {
        "name": "Bongkar Muat & Depo Kontainer",
        "revenueSharePct": 21
      }
    ],
    "management": [
      {
        "name": "Direksi PT Temas Tbk",
        "role": "Manajemen Eksekutif"
      }
    ],
    "shareholders": [
      {
        "holderName": "PT Temas Lestari",
        "holderType": "CONTROLLING",
        "ownershipPct": 80.74
      },
      {
        "holderName": "Masyarakat / Publik (<5%)",
        "holderType": "PUBLIC",
        "ownershipPct": 19.26
      }
    ],
    "financials": {
      "revenueB": 4348.39,
      "grossProfitB": 797.55,
      "operatingProfitB": 636.13,
      "netIncomeB": 499.24,
      "totalAssetsB": 5290.96,
      "totalLiabilitiesB": 2138.79,
      "totalEquityB": 3011.45,
      "totalDebtB": 1716.51,
      "cashB": 479.77,
      "cfoB": 574.13,
      "capexB": 1402.93,
      "revenueGrowthPct": 0.09,
      "netIncomeGrowthPct": -25.86,
      "dps": 4.0
    },
    "dividends": [
      {
        "fiscalYear": 2024,
        "dividendType": "FINAL",
        "dps": 3.76,
        "cumDate": "2025-05-15",
        "exDate": "2025-05-16",
        "recordingDate": "2025-05-19",
        "paymentDate": "2025-06-05"
      },
      {
        "fiscalYear": 2025,
        "dividendType": "FINAL",
        "dps": 4.0,
        "cumDate": "2026-05-14",
        "exDate": "2026-05-15",
        "recordingDate": "2026-05-18",
        "paymentDate": "2026-06-04"
      }
    ]
  }
];
