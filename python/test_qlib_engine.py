import json
import subprocess
import sys
import unittest
from pathlib import Path


QLIB_ENGINE = Path(__file__).with_name("qlib_bei_engine.py")


class QlibEngineStatusTests(unittest.TestCase):
    def test_status_reports_missing_optional_runtime_without_crashing(self):
        result = subprocess.run(
            [sys.executable, "-S", str(QLIB_ENGINE)],
            input=json.dumps({"action": "status", "payload": {}}),
            capture_output=True,
            check=True,
            text=True,
        )

        response = json.loads(result.stdout)
        self.assertTrue(response["ok"])
        self.assertIn("qlibAvailable", response["environment"])
        self.assertFalse(response["environment"]["qlibAvailable"])
        self.assertTrue(response["environment"]["error"])


if __name__ == "__main__":
    unittest.main()
