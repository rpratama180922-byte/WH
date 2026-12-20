import unittest

from investment_intelligence import (
    achievement_ratio,
    compute_credibility,
    evaluate_accountability,
    evaluate_thesis,
    verify_commitments,
)

NOW = "2026-11-20"


def commitment(**kw):
    base = {
        "id": "C1",
        "statement": "Target tercapai pada akhir tahun.",
        "sourceDocument": "Public expose",
        "publicationDate": "2026-01-01",
        "category": "REVENUE_GROWTH_TARGET",
        "commitmentType": "EXPLICIT",
        "targetMetric": "REVENUE_GROWTH",
        "baselineValue": 0,
        "targetValue": 20,
        "targetUnit": "%",
        "targetDeadline": "2026-12-31",
        "revisionCount": 0,
    }
    base.update(kw)
    return base


class TestVerification(unittest.TestCase):
    def test_baseline_progress_ratio(self):
        self.assertEqual(achievement_ratio(15, 20, 0), 0.75)
        self.assertEqual(achievement_ratio(4.5e12, 4e12, 5e12, "DOWN"), 0.5)

    def test_not_yet_due_never_failed(self):
        v = verify_commitments([commitment()], {"REVENUE_GROWTH": 15}, NOW)[0]
        self.assertEqual(v["status"], "NOT_YET_DUE")
        self.assertEqual(v["achievementRatio"], 0.8)

    def test_due_fulfilled_and_missed(self):
        past = commitment(targetDeadline="2025-12-31")
        self.assertEqual(verify_commitments([past], {"REVENUE_GROWTH": 22}, NOW)[0]["status"], "FULFILLED")
        self.assertEqual(verify_commitments([past], {"REVENUE_GROWTH": 5}, NOW)[0]["status"], "MISSED")

    def test_aspirational_unverifiable(self):
        v = verify_commitments(
            [commitment(commitmentType="ASPIRATIONAL", targetMetric=None, targetValue=None)],
            {"REVENUE_GROWTH": 15}, NOW,
        )[0]
        self.assertEqual(v["status"], "UNVERIFIABLE")
        self.assertIsNone(v["achievementRatio"])

    def test_missing_reality_is_missing_evidence(self):
        v = verify_commitments([commitment()], {}, NOW)[0]
        self.assertEqual(v["evidenceStatus"], "MISSING")


class TestCredibility(unittest.TestCase):
    def test_insufficient_below_minimum_sample(self):
        cs = [commitment()]
        vs = verify_commitments(cs, {"REVENUE_GROWTH": 15}, NOW)
        cred = compute_credibility(cs, vs)
        self.assertEqual(cred["status"], "INSUFFICIENT_EVIDENCE")
        self.assertIsNone(cred["score"])

    def test_small_sample_cap(self):
        cs = [
            commitment(id="C1"),
            commitment(id="C2", targetMetric="OPERATING_MARGIN", baselineValue=8, targetValue=15, revisionCount=1, revised=True),
            commitment(id="C3", targetMetric="CAPEX", baselineValue=0, targetValue=200),
            commitment(id="C4", category="DEBT_REDUCTION", targetMetric="TOTAL_DEBT", baselineValue=500, targetValue=400),
        ]
        reality = {"REVENUE_GROWTH": 15, "OPERATING_MARGIN": 11.2, "CAPEX": 156, "TOTAL_DEBT": 450}
        vs = verify_commitments(cs, reality, NOW)
        cred = compute_credibility(cs, vs)
        self.assertEqual(cred["verifiableCount"], 4)
        self.assertEqual(cred["score"], 74.0)
        self.assertTrue(cred["smallSampleCapApplied"])


class TestThesis(unittest.TestCase):
    def test_potential_resurrection_requires_multi_category_improvement(self):
        thesis = {
            "id": "T1",
            "previousStatus": "WEAKENING",
            "previousScore": 38,
            "drivers": [
                {"id": "D1", "name": "Utilisasi", "category": "OPERATIONAL", "currentValue": 74, "previousValue": 61, "baselineValue": 0, "targetValue": 85, "expectedDirection": "UP", "sensitivity": 0.9, "source": "sim"},
                {"id": "D2", "name": "Harga nikel", "category": "COMMODITY", "currentValue": 16800, "previousValue": 15200, "baselineValue": 14000, "targetValue": 17500, "expectedDirection": "UP", "sensitivity": 0.85, "source": "sim"},
                {"id": "D3", "name": "Margin", "category": "FINANCIAL", "currentValue": 11.2, "previousValue": 9.6, "baselineValue": 5, "targetValue": 15, "expectedDirection": "UP", "sensitivity": 0.9, "source": "sim"},
                {"id": "D4", "name": "Utang", "category": "FINANCIAL", "currentValue": 3.4, "previousValue": 3.9, "baselineValue": 4.5, "targetValue": 2.5, "expectedDirection": "DOWN", "sensitivity": 0.7, "source": "sim"},
            ],
        }
        ev = evaluate_thesis(thesis)
        self.assertEqual(ev["status"], "POTENTIAL_RESURRECTION")
        self.assertGreater(ev["strengthScore"], 65)

    def test_insufficient_drivers(self):
        ev = evaluate_thesis({"id": "T0", "drivers": []})
        self.assertEqual(ev["status"], "INSUFFICIENT DATA")
        self.assertIsNone(ev["strengthScore"])


class TestEvaluateAccountability(unittest.TestCase):
    def test_full_payload(self):
        out = evaluate_accountability({
            "commitments": [commitment()],
            "reality": [{"code": "REVENUE_GROWTH", "value": 15}],
            "theses": [],
            "now": NOW,
        })
        self.assertEqual(out["engine"], "python")
        self.assertEqual(out["methodologyVersion"], "IAC-CORE-v1.0.0")
        self.assertEqual(len(out["verdicts"]), 1)


if __name__ == "__main__":
    unittest.main()
