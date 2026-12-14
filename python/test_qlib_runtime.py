import tempfile
import unittest
from unittest.mock import patch

import qlib_bei_engine as engine


class QlibRuntimeStatusTests(unittest.TestCase):
    def test_status_skips_import_probe_for_unsupported_python(self):
        with tempfile.TemporaryDirectory() as qlib_root:
            with (
                patch.object(engine, "_python_version_supported", return_value=False),
                patch("builtins.__import__", side_effect=AssertionError("unexpected Qlib import")),
            ):
                status = engine.action_status({"qlibRootDir": qlib_root})

        self.assertFalse(status["environment"]["pythonSupported"])
        self.assertFalse(status["environment"]["qlibAvailable"])
        self.assertIn("outside pyqlib's published", status["environment"]["error"])


if __name__ == "__main__":
    unittest.main()
