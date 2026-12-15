import unittest
import sys
from pathlib import Path
from datetime import datetime, timedelta

sys.path.insert(0, str(Path(__file__).resolve().parent))

from stock_forecast import (
    _samples,
    _DirectLSTM,
    chronological_split,
    direct_horizons,
    normalize_and_validate_bars,
    residual_quantiles,
    walk_forward_split,
)
from quant_cli import dispatch


class StockForecastIntegrityTest(unittest.TestCase):
    def test_chronological_split_is_exact_and_preserves_holdout(self):
        train_end, validation_end = chronological_split(200)
        self.assertEqual(train_end, 140)
        self.assertEqual(validation_end, 170)
        self.assertLess(train_end, validation_end)
        self.assertLess(validation_end, 200)

    def test_duplicate_and_unordered_bars_are_removed_and_sorted(self):
        bars = [
            {"date": "2026-01-02", "close": 101},
            {"date": "2026-01-01", "close": 100},
            {"date": "2026-01-02", "close": 999},
            {"date": "2026-01-03", "close": 102},
        ]
        for i in range(4, 80):
            bars.append({"date": f"2025-{(i // 28) + 1:02d}-{(i % 28) + 1:02d}", "close": 100 + i})
        bars = normalize_and_validate_bars(bars)
        dates = [row["date"] for row in bars]
        self.assertEqual(len(dates), len(set(dates)))
        self.assertEqual(dates, sorted(dates))

    def test_direct_horizon_targets_future_rows_only(self):
        closes = [100.0, 101.0, 102.0, 103.0]
        self.assertEqual(direct_horizons(closes, 1), [101.0, 102.0, 103.0, 0.0])

    def test_walk_forward_windows_move_only_forward(self):
        windows = walk_forward_split(180, 3)
        self.assertGreaterEqual(len(windows), 2)
        for train_end, test_end in windows:
            self.assertLess(train_end, test_end)
            self.assertLessEqual(test_end, 180)
        for (_, previous_test), (next_train, _) in zip(windows, windows[1:]):
            self.assertGreaterEqual(next_train, previous_test)

    def test_residual_quantiles_are_ordered(self):
        p10, p50, p90 = residual_quantiles([-2.0, -1.0, 0.0, 1.0, 2.0])
        self.assertLessEqual(p10, p50)
        self.assertLessEqual(p50, p90)

    def test_training_samples_never_include_targets_after_train_boundary(self):
        closes = [100.0 + i for i in range(100)]
        features = [[float(i)] for i in range(100)]
        sequences, targets, origins = _samples(features, closes, 5, [1, 5], 4, 70)
        self.assertTrue(sequences)
        self.assertLess(max(origins) + 5, 70)
        self.assertLessEqual(max(target[1] for target in targets), closes[69])

    def test_lstm_fit_updates_trained_parameters(self):
        model = _DirectLSTM(1, 1)
        before = model.params[:]
        sequences = [[[float(i)] for i in range(5)] for _ in range(4)]
        targets = [[0.5] for _ in range(4)]
        model.fit(sequences, targets, epochs=1)
        self.assertNotEqual(before, model.params)

    def test_end_to_end_emits_holdout_metrics_benchmarks_and_persistable_artifact(self):
        start = datetime(2024, 1, 1)
        bars = [
            {
                "date": (start + timedelta(days=i)).strftime("%Y-%m-%d"),
                "close": 1000.0 + i * 1.2 + ((i % 7) - 3) * 0.8,
            }
            for i in range(240)
        ]
        result = dispatch("stock_forecast", {
            "symbol": "TEST",
            "bars": bars,
            "horizons": [1, 5],
            "lookback": 10,
            "epochs": 1,
        })
        self.assertEqual(result["model"], "DIRECT_MULTI_HORIZON_LSTM")
        self.assertEqual([row["horizonDays"] for row in result["horizons"]], [1, 5])
        self.assertEqual(len(result["evaluation"]), 2)
        self.assertEqual(set(result["benchmarks"]), {"NAIVE", "DRIFT", "MOVING_AVERAGE"})
        self.assertGreaterEqual(len(result["walkForward"]), 2)
        self.assertEqual(result["modelArtifact"]["format"], "WEALTHRIO_DIRECT_LSTM_V1")
        self.assertFalse(result["governance"]["futureLeakage"])


if __name__ == "__main__":
    unittest.main()
