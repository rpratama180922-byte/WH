import unittest
from unittest.mock import patch

import idx_multi_source_fetcher as collector


class RunCollectionSelectionTests(unittest.TestCase):
    def test_explicit_fifty_symbols_do_not_use_full_market_scanner(self):
        symbols = [f"STK{index:02d}" for index in range(50)]
        bulk_scans = []

        def fake_chart(symbol, range_str="1y", include_bars=False):
            return {"ok": False, "symbol": symbol}

        with (
            patch.object(collector, "fetch_fx_multi_source", return_value={"usdIdr": 16000}),
            patch.object(collector, "fetch_symbol_chart", side_effect=fake_chart),
            patch.object(
                collector,
                "fetch_tradingview_bei_bulk",
                side_effect=lambda: bulk_scans.append(True) or {},
            ),
        ):
            payload = collector.run_collection(
                symbols=symbols,
                include_fundamentals=False,
                include_bars=False,
                workers=4,
                all_bei=False,
            )

        self.assertEqual(bulk_scans, [])
        self.assertEqual(payload["stats"]["requestedSymbols"], 50)
        self.assertEqual(set(payload["quotes"]), set(symbols))


if __name__ == "__main__":
    unittest.main()
