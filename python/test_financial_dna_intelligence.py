import unittest

from financial_dna_intelligence import evaluate_financial_dna


def make_statements(rows):
    out = []
    for r in rows:
        y = r["year"]
        out.append({
            "statementType": "INCOME", "fiscalYear": y,
            "items": [
                {"lineCode": "REVENUE", "amount": r["revenue"]},
                {"lineCode": "GROSS_PROFIT", "amount": r["grossProfit"]},
                {"lineCode": "OPERATING_PROFIT", "amount": r["operatingProfit"]},
                {"lineCode": "NET_INCOME", "amount": r["netIncome"]},
            ],
        })
        out.append({
            "statementType": "BALANCE", "fiscalYear": y,
            "items": [
                {"lineCode": "TOTAL_ASSETS", "amount": r["totalAssets"]},
                {"lineCode": "RECEIVABLES", "amount": r["receivables"]},
                {"lineCode": "INVENTORY", "amount": r["inventory"]},
                {"lineCode": "PAYABLES", "amount": r["payables"]},
            ],
        })
        out.append({
            "statementType": "CASHFLOW", "fiscalYear": y,
            "items": [
                {"lineCode": "CFO", "amount": r["cfo"]},
                {"lineCode": "CAPEX", "amount": -r["capex"]},
                {"lineCode": "DEPRECIATION", "amount": r["depreciation"]},
            ],
        })
    return out


HEALTHY = [
    {"year": 2021, "revenue": 1000, "grossProfit": 320, "operatingProfit": 150, "netIncome": 105, "cfo": 120, "capex": 110, "totalAssets": 1500, "receivables": 140, "inventory": 160, "payables": 130, "depreciation": 100},
    {"year": 2022, "revenue": 1140, "grossProfit": 365, "operatingProfit": 183, "netIncome": 128, "cfo": 150, "capex": 125, "totalAssets": 1650, "receivables": 158, "inventory": 180, "payables": 145, "depreciation": 110},
    {"year": 2023, "revenue": 1300, "grossProfit": 420, "operatingProfit": 220, "netIncome": 154, "cfo": 185, "capex": 140, "totalAssets": 1820, "receivables": 178, "inventory": 200, "payables": 160, "depreciation": 122},
    {"year": 2024, "revenue": 1480, "grossProfit": 482, "operatingProfit": 260, "netIncome": 182, "cfo": 225, "capex": 158, "totalAssets": 2000, "receivables": 200, "inventory": 225, "payables": 180, "depreciation": 135},
    {"year": 2025, "revenue": 1680, "grossProfit": 552, "operatingProfit": 305, "netIncome": 214, "cfo": 270, "capex": 178, "totalAssets": 2200, "receivables": 225, "inventory": 250, "payables": 205, "depreciation": 150},
]

SHIFT = [
    {"year": 2021, "revenue": 1000, "grossProfit": 320, "operatingProfit": 150, "netIncome": 105, "cfo": 118, "capex": 105, "totalAssets": 1500, "receivables": 140, "inventory": 160, "payables": 130, "depreciation": 100},
    {"year": 2022, "revenue": 1080, "grossProfit": 345, "operatingProfit": 160, "netIncome": 112, "cfo": 122, "capex": 112, "totalAssets": 1620, "receivables": 152, "inventory": 175, "payables": 140, "depreciation": 108},
    {"year": 2023, "revenue": 1170, "grossProfit": 372, "operatingProfit": 178, "netIncome": 124, "cfo": 128, "capex": 120, "totalAssets": 1750, "receivables": 168, "inventory": 190, "payables": 152, "depreciation": 116},
    {"year": 2024, "revenue": 1420, "grossProfit": 440, "operatingProfit": 205, "netIncome": 138, "cfo": 112, "capex": 150, "totalAssets": 2050, "receivables": 285, "inventory": 260, "payables": 175, "depreciation": 124},
    {"year": 2025, "revenue": 1780, "grossProfit": 540, "operatingProfit": 245, "netIncome": 158, "cfo": 96, "capex": 175, "totalAssets": 2450, "receivables": 460, "inventory": 340, "payables": 195, "depreciation": 132},
]

CAPITAL_HEAVY = [
    {"year": 2021, "revenue": 1000, "grossProfit": 320, "operatingProfit": 150, "netIncome": 105, "cfo": 122, "capex": 110, "totalAssets": 1500, "receivables": 140, "inventory": 160, "payables": 130, "depreciation": 100},
    {"year": 2022, "revenue": 1120, "grossProfit": 358, "operatingProfit": 172, "netIncome": 120, "cfo": 130, "capex": 128, "totalAssets": 1660, "receivables": 160, "inventory": 185, "payables": 148, "depreciation": 110},
    {"year": 2023, "revenue": 1250, "grossProfit": 400, "operatingProfit": 198, "netIncome": 139, "cfo": 138, "capex": 155, "totalAssets": 1850, "receivables": 185, "inventory": 220, "payables": 165, "depreciation": 122},
    {"year": 2024, "revenue": 1420, "grossProfit": 452, "operatingProfit": 228, "netIncome": 156, "cfo": 132, "capex": 225, "totalAssets": 2200, "receivables": 240, "inventory": 300, "payables": 185, "depreciation": 138},
    {"year": 2025, "revenue": 1680, "grossProfit": 530, "operatingProfit": 272, "netIncome": 182, "cfo": 128, "capex": 320, "totalAssets": 2650, "receivables": 330, "inventory": 420, "payables": 205, "depreciation": 155},
]


class TestFinancialDnaPython(unittest.TestCase):
    def test_healthy_growth_is_capital_efficient(self):
        out = evaluate_financial_dna({"symbol": "SIM", "statements": make_statements(HEALTHY)})
        self.assertEqual(out["capital"]["classification"], "Capital Efficient Growth")
        self.assertLess(out["dnaDeviation"]["score"], 45)

    def test_accounting_shift_deviates(self):
        out = evaluate_financial_dna({"symbol": "SIM", "statements": make_statements(SHIFT)})
        self.assertGreaterEqual(out["dnaDeviation"]["score"], 55)
        feats = {a["feature"] for a in out["dnaDeviation"]["anomalies"]}
        self.assertTrue(feats & {"receivablesDays", "receivablesVsRevenueGap", "revenueCashConversion"})

    def test_hidden_capital_consumption(self):
        out = evaluate_financial_dna({"symbol": "SIM", "statements": make_statements(CAPITAL_HEAVY)})
        self.assertEqual(out["capital"]["classification"], "Cash-Consuming Growth")
        self.assertGreaterEqual(out["capital"]["burdenScore"], 60)
        self.assertEqual(out["capital"]["maintenanceEstimate"]["status"], "ESTIMATED")

    def test_insufficient_years_refuse_to_classify(self):
        out = evaluate_financial_dna({"symbol": "SIM", "statements": make_statements(HEALTHY[:2])})
        self.assertEqual(out["capital"]["classification"], "Insufficient Evidence")
        self.assertEqual(out["dnaDeviation"]["status"], "INSUFFICIENT DATA")


if __name__ == "__main__":
    unittest.main()
