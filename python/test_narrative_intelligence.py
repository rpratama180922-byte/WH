import unittest

from narrative_intelligence import analyze_narrative_intelligence, validate_narrative_output
from quant_cli import dispatch


def finding(module, metric, value, period_start="2024-01-01", period_end="2024-12-31", unit="IDR bn"):
    return {
        "sourceModule": module,
        "metric": metric,
        "value": value,
        "unit": unit,
        "currency": "IDR",
        "period": {"start": period_start, "end": period_end},
        "source": {
            "recordId": f"record-{module.lower()}-{metric}-{period_end}",
            "timestamp": f"{period_end}T00:00:00Z",
            "method": "Existing WealthRio calculation",
            "quality": "VERIFIED",
        },
    }


class NarrativeIntelligenceTests(unittest.TestCase):
    def request(self, mode, modules, findings):
        return {
            "issuer": {"symbol": "bbca", "name": "Bank Central Asia"},
            "mode": mode,
            "selectedModules": modules,
            "period": {"start": "2023-01-01", "end": "2024-12-31"},
            "findings": findings,
        }

    def test_single_module_keeps_scope_explicit(self):
        result = analyze_narrative_intelligence(
            self.request(
                "SINGLE_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS"],
                [finding("FINANCIAL_STATEMENTS", "revenue", 100)],
            )
        )

        self.assertEqual(result["status"], "COMPLETED")
        self.assertEqual(result["metadata"]["selectedModules"], ["FINANCIAL_STATEMENTS"])
        self.assertEqual(len(result["sections"]), 1)
        self.assertEqual(result["sections"][0]["evidenceRefs"], [result["evidence"][0]["id"]])
        self.assertTrue(validate_narrative_output(result))

    def test_multi_module_integrates_matching_revenue_and_cash_flow(self):
        result = analyze_narrative_intelligence(
            self.request(
                "MULTI_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS", "EARNINGS_QUALITY"],
                [
                    finding("FINANCIAL_STATEMENTS", "revenue", 100),
                    finding("EARNINGS_QUALITY", "operating_cash_flow", 12),
                ],
            )
        )

        relationship = next(r for r in result["relationships"] if r["kind"] == "REVENUE_CASH_FLOW")
        self.assertEqual(relationship["metrics"]["ocfToRevenue"], 0.12)
        self.assertEqual(set(relationship["evidenceRefs"]), {f["id"] for f in result["evidence"]})

    def test_longitudinal_cash_flow_relationship_is_one_readable_story_insight(self):
        observations = []
        for year, revenue, cash_flow in [
            (2021, 80, 8),
            (2022, 90, 9),
            (2023, 100, 11),
            (2024, 110, 12),
        ]:
            observations.extend(
                [
                    finding("FINANCIAL_STATEMENTS", "revenue", revenue, f"{year}-01-01", f"{year}-12-31"),
                    finding("EARNINGS_QUALITY", "operating_cash_flow", cash_flow, f"{year}-01-01", f"{year}-12-31"),
                ]
            )
        result = analyze_narrative_intelligence(
            self.request(
                "MULTI_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS", "EARNINGS_QUALITY"],
                observations,
            )
        )

        relations = [item for item in result["relationships"] if item["kind"] == "REVENUE_CASH_FLOW"]
        self.assertEqual(len(relations), 1)
        self.assertEqual(len(relations[0]["metrics"]["observations"]), 4)
        self.assertEqual(len(relations[0]["evidenceRefs"]), 8)
        self.assertIn("4 periode", relations[0]["interpretation"])
        financial_chapter = next(
            chapter for chapter in result["story"]["chapters"]
            if chapter["module"] == "FINANCIAL_STATEMENTS"
        )
        self.assertEqual(len(financial_chapter["what"]), 1)
        self.assertEqual(len(financial_chapter["what"][0]["evidenceRefs"]), 4)
        self.assertIn("Rp 80 miliar pada FY2021", financial_chapter["what"][0]["text"])
        self.assertIn("Rp 110 miliar pada FY2024", financial_chapter["what"][0]["text"])
        self.assertEqual(financial_chapter["assumptions"], [])

    def test_deterministic_story_uses_what_why_so_what_and_readable_values(self):
        result = analyze_narrative_intelligence(
            self.request(
                "SINGLE_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS"],
                [finding("FINANCIAL_STATEMENTS", "revenue", 1234.5, unit="IDR bn")],
            )
        )

        story = result["story"]
        self.assertEqual(story["framework"], "WHAT_WHY_SO_WHAT")
        overview = story["executiveOverview"]
        self.assertIn("Pendapatan: Rp 1.234,5 miliar (FY2024).", overview["what"][0]["text"])
        self.assertTrue(overview["what"][0]["evidenceRefs"])
        self.assertTrue(overview["why"][0]["text"])
        self.assertTrue(overview["soWhat"][0]["text"])
        self.assertTrue(validate_narrative_output(result))

        invalid_story = {
            **result,
            "story": {
                **story,
                "executiveOverview": {
                    **overview,
                    "what": [{**overview["what"][0], "evidenceRefs": ["missing-evidence"]}],
                },
            },
        }
        self.assertFalse(validate_narrative_output(invalid_story))

    def test_full_company_with_unavailable_modules_is_partial(self):
        result = analyze_narrative_intelligence(
            self.request(
                "FULL_COMPANY_INTELLIGENCE",
                [],
                [finding("FINANCIAL_STATEMENTS", "revenue", 100)],
            )
        )

        self.assertEqual(result["status"], "PARTIAL")
        self.assertEqual(result["metadata"]["selectedModules"], ["FINANCIAL_STATEMENTS"])
        self.assertIn("VALUATION", result["missingModules"])
        self.assertEqual(
            next(m for m in result["metadata"]["moduleCoverage"] if m["module"] == "VALUATION")["status"],
            "UNAVAILABLE",
        )

    def test_conflicting_units_are_not_compared(self):
        result = analyze_narrative_intelligence(
            self.request(
                "MULTI_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS", "EARNINGS_QUALITY"],
                [
                    finding("FINANCIAL_STATEMENTS", "revenue", 100, unit="IDR bn"),
                    finding("EARNINGS_QUALITY", "operating_cash_flow", 12, unit="USD bn"),
                ],
            )
        )

        self.assertFalse(any(r["kind"] == "REVENUE_CASH_FLOW" for r in result["relationships"]))

    def test_missing_metric_is_not_replaced_with_zero_and_invalid_evidence_is_flagged(self):
        item = finding("FINANCIAL_STATEMENTS", "revenue", None)
        item["source"]["recordId"] = None
        item["source"]["analysisId"] = None
        result = analyze_narrative_intelligence(
            self.request("SINGLE_MODULE_ANALYSIS", ["FINANCIAL_STATEMENTS"], [item])
        )

        self.assertIsNone(result["evidence"][0]["value"])
        self.assertEqual(result["evidence"][0]["quality"], "INVALID")
        self.assertFalse(result["validation"]["valid"])
        self.assertEqual(result["status"], "PARTIAL")

    def test_opposing_trends_are_reported_without_causal_claims(self):
        results = [
            finding("FINANCIAL_STATEMENTS", "revenue", 100, "2023-01-01", "2023-12-31"),
            finding("FINANCIAL_STATEMENTS", "revenue", 90, "2024-01-01", "2024-12-31"),
            finding("EARNINGS_QUALITY", "net_income", 8, "2023-01-01", "2023-12-31"),
            finding("EARNINGS_QUALITY", "net_income", 9, "2024-01-01", "2024-12-31"),
        ]
        result = analyze_narrative_intelligence(
            self.request(
                "MULTI_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS", "EARNINGS_QUALITY"],
                results,
            )
        )

        contradiction = next(c for c in result["contradictions"] if c["kind"] == "CONTRARY_TREND")
        self.assertEqual(len(contradiction["evidenceRefs"]), 2)
        self.assertIn("not causal evidence", contradiction["implication"])

    def test_text_profile_fact_retains_evidence_without_becoming_a_metric(self):
        profile = finding("EQUITY_RESEARCH", "business_model", None, unit="text")
        profile["text"] = "Banking services for retail and corporate customers."
        result = analyze_narrative_intelligence(
            self.request("SINGLE_MODULE_ANALYSIS", ["EQUITY_RESEARCH"], [profile])
        )

        self.assertEqual(result["evidence"][0]["quality"], "VERIFIED")
        self.assertIsNone(result["evidence"][0]["value"])
        self.assertEqual(
            result["sections"][0]["keyFindings"][0]["claim"],
            profile["text"],
        )
        self.assertTrue(result["validation"]["allClaimsHaveEvidence"])

    def test_quant_cli_routes_narrative_action_to_python_engine(self):
        result = dispatch(
            "narrative_intelligence",
            self.request(
                "SINGLE_MODULE_ANALYSIS",
                ["FINANCIAL_STATEMENTS"],
                [finding("FINANCIAL_STATEMENTS", "revenue", 100)],
            ),
        )

        self.assertEqual(result["schemaVersion"], "narrative-intelligence.v1")


if __name__ == "__main__":
    unittest.main()
