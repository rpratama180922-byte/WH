import unittest

from qlib_issuer_selection import select_instrument_rows


class TestQlibIssuerSelection(unittest.TestCase):
    def test_custom_selection_excludes_unselected_instruments(self):
        instruments = [
            ["BBCA", "2020-01-01", "2026-12-01"],
            ["BBRI", "2020-01-01", "2026-12-01"],
            ["BMRI", "2020-01-01", "2026-12-01"],
        ]

        rows, symbols = select_instrument_rows(instruments, ["BBRI", "BBCA"])

        self.assertEqual(symbols, ["BBRI", "BBCA"])
        self.assertEqual([row[0] for row in rows], ["BBRI", "BBCA"])
        self.assertNotIn("BMRI", symbols)

    def test_custom_selection_rejects_symbols_missing_from_binary_store(self):
        with self.assertRaisesRegex(ValueError, "TIDAKADA"):
            select_instrument_rows(
                [["BBCA", "2020-01-01", "2026-12-01"]],
                ["TIDAKADA"],
            )

    def test_custom_selection_rejects_more_than_fifty_issuers(self):
        instruments = [[f"STK{index:03}", "2020-01-01", "2026-12-01"] for index in range(51)]
        selected = [row[0] for row in instruments]

        with self.assertRaisesRegex(ValueError, "maksimal 50"):
            select_instrument_rows(instruments, selected)

    def test_custom_selection_rejects_duplicates(self):
        with self.assertRaisesRegex(ValueError, "duplikat"):
            select_instrument_rows(
                [["BBCA", "2020-01-01", "2026-12-01"]],
                ["BBCA", "BBCA.JK"],
            )


if __name__ == "__main__":
    unittest.main()
