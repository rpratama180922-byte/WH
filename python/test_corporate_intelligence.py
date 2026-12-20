import unittest

from corporate_intelligence import (
    build_graph,
    classify_evidence,
    evaluate_corporate_graph,
    propagate_event,
    resolve_entity,
)

ENTITIES = [
    {"key": "ARN", "name": "PT Aruna Mineral Tbk", "aliases": ["Aruna Mineral"], "type": "LISTED_COMPANY", "ticker": "ARN"},
    {"key": "BORN", "name": "PT Borneo Kontraktor", "type": "CONTRACTOR"},
    {"key": "PROCMIN", "name": "PT Proses Mineral", "type": "CUSTOMER"},
    {"key": "TRANS", "name": "PT TransLog Nusantara", "type": "SUPPLIER"},
]

RELATIONSHIPS = [
    {"sourceKey": "BORN", "targetKey": "ARN", "relationType": "HAS_CONTRACT_WITH", "classification": "VERIFIED", "confidence": 0.9,
     "evidence": [{"source": "Simulasi disclosure", "tier": 1, "explicit": True}]},
    {"sourceKey": "ARN", "targetKey": "PROCMIN", "relationType": "SUPPLIES_TO", "classification": "VERIFIED", "confidence": 0.9,
     "evidence": [{"source": "Simulasi offtake", "tier": 1, "explicit": True}]},
    {"sourceKey": "TRANS", "targetKey": "ARN", "relationType": "SUPPLIES_TO", "classification": "INDICATED", "confidence": 0.55,
     "evidence": [{"source": "Simulasi lapangan", "tier": 3, "explicit": False}]},
]


class TestCorporateGraphPython(unittest.TestCase):
    def test_entity_resolution_alias_and_ambiguity(self):
        self.assertEqual(resolve_entity("PT Aruna Mineral Tbk", ENTITIES), "ARN")
        self.assertEqual(resolve_entity("Aruna Mineral", ENTITIES), "ARN")
        self.assertIsNone(resolve_entity("Mineral", ENTITIES))

    def test_evidence_classification_tiers(self):
        self.assertEqual(classify_evidence([{"tier": 1, "explicit": True}])["classification"], "VERIFIED")
        self.assertEqual(classify_evidence([{"tier": 3, "explicit": False}])["classification"], "HYPOTHESIS")
        self.assertEqual(classify_evidence([{"tier": 3, "explicit": False}, {"tier": 3, "explicit": False}])["classification"], "INDICATED")

    def test_bfs_depth_and_candidate_hypothesis(self):
        g1 = build_graph(ENTITIES, RELATIONSHIPS, "ARN", max_depth=1)
        self.assertEqual(len(g1["nodes"]), 4)
        cand = [c for c in g1["candidateLinks"] if {c["a"], c["b"]} == {"BORN", "PROCMIN"}]
        self.assertEqual(len(cand), 1)
        self.assertIn("HYPOTHESIS", cand[0]["basis"])

    def test_propagation_decay_and_uncertain(self):
        event = {"id": "X1", "entityKey": "ARN", "polarity": "NEGATIVE", "confidence": 0.9}
        tx = propagate_event(event, ENTITIES, RELATIONSHIPS, max_hops=2)
        procmin = [t for t in tx if t["entityKey"] == "PROCMIN"][0]
        self.assertIn("Export Exposure", procmin["channels"])
        self.assertEqual(procmin["direction"], "Negative Potential")
        self.assertLessEqual(procmin["confidence"], 0.9)

        unknown = propagate_event({**event, "polarity": "UNKNOWN"}, ENTITIES, RELATIONSHIPS, max_hops=1)
        self.assertTrue(all(t["direction"] == "Uncertain" for t in unknown))

    def test_evaluate_full(self):
        out = evaluate_corporate_graph({
            "entities": ENTITIES, "relationships": RELATIONSHIPS, "rootKey": "ARN", "maxDepth": 2,
            "event": {"id": "X1", "entityKey": "ARN", "polarity": "POSITIVE", "confidence": 0.8},
        })
        self.assertEqual(out["engine"], "python")
        self.assertEqual(out["methodologyVersion"], "CITM-CORE-v1.0.0")
        self.assertGreaterEqual(len(out["transmissions"]), 3)


if __name__ == "__main__":
    unittest.main()
