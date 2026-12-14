import tempfile
import unittest
from pathlib import Path
from types import ModuleType, SimpleNamespace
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
        self.assertIn("PYTHON_BIN", status["environment"]["error"])
        self.assertIsNone(status["environment"]["dependencyInstallCommand"])
        self.assertIn("setup-qlib-python.ps1", status["environment"]["supportedRuntimeSetupCommand"])

    def test_supported_python_range_is_inclusive(self):
        self.assertTrue(engine._python_version_supported((3, 8)))
        self.assertTrue(engine._python_version_supported((3, 12)))
        self.assertFalse(engine._python_version_supported((3, 7)))
        self.assertFalse(engine._python_version_supported((3, 13)))

    def test_missing_qlib_dependency_reports_install_command(self):
        with tempfile.TemporaryDirectory() as qlib_root:
            with (
                patch.object(engine, "_python_version_supported", return_value=True),
                patch("builtins.__import__", side_effect=ModuleNotFoundError("No module named 'qlib'", name="qlib")),
            ):
                status = engine.action_status({"qlibRootDir": qlib_root})

        self.assertFalse(status["environment"]["qlibAvailable"])
        self.assertIn("pyqlib", status["environment"]["error"])
        self.assertIn("python", status["environment"]["dependencyInstallCommand"])

    def test_missing_lightgbm_diagnostic_names_the_dependency(self):
        qlib_module = ModuleType("qlib")
        qlib_module.__path__ = []
        qlib_data = ModuleType("qlib.data")
        qlib_data.__path__ = []
        qlib_libs = ModuleType("qlib.data._libs")
        qlib_libs.rolling = SimpleNamespace(rolling_mean=lambda: None)
        qlib_libs.expanding = SimpleNamespace(expanding_mean=lambda: None)
        qlib_data._libs = qlib_libs
        qlib_module.data = qlib_data
        real_import = __import__

        def import_without_lightgbm(name, *args, **kwargs):
            if name == "lightgbm":
                raise ModuleNotFoundError("No module named 'lightgbm'", name="lightgbm")
            return real_import(name, *args, **kwargs)

        with tempfile.TemporaryDirectory() as qlib_root:
            with (
                patch.object(engine, "_python_version_supported", return_value=True),
                patch.dict(
                    "sys.modules",
                    {
                        "qlib": qlib_module,
                        "qlib.data": qlib_data,
                        "qlib.data._libs": qlib_libs,
                    },
                ),
                patch("builtins.__import__", side_effect=import_without_lightgbm),
            ):
                status = engine.action_status({"qlibRootDir": qlib_root})

        self.assertIn("LightGBM is not installed", status["environment"]["error"])
        self.assertIn("pip install pyqlib==0.9.7 lightgbm", status["environment"]["error"])

    def test_conversion_stops_before_importing_unsupported_runtime(self):
        with (
            patch.object(engine, "_python_version_supported", return_value=False),
            patch("builtins.__import__", side_effect=AssertionError("unexpected Qlib import")),
        ):
            result = engine.action_dump_bin({})

        self.assertFalse(result["ok"])
        self.assertIn("outside pyqlib's published", result["error"])
        self.assertIn("PYTHON_BIN", result["error"])

    def test_dump_bin_script_uses_runtime_environment_configuration(self):
        with tempfile.TemporaryDirectory() as root:
            qlib_repo = Path(root) / "qlib"
            script = qlib_repo / "scripts" / "dump_bin.py"
            script.parent.mkdir(parents=True)
            script.write_text("# test script\n", encoding="utf-8")

            with patch.dict(engine.os.environ, {"QLIB_REPO_DIR": str(qlib_repo)}, clear=False):
                self.assertEqual(engine._find_dump_bin_script(), str(script.resolve()))

            with patch.dict(
                engine.os.environ,
                {"QLIB_DUMP_BIN_SCRIPT": str(script), "QLIB_REPO_DIR": ""},
                clear=False,
            ):
                self.assertEqual(engine._find_dump_bin_script(), str(script.resolve()))

    def test_invalid_explicit_dump_script_is_not_silently_ignored(self):
        with tempfile.TemporaryDirectory() as root:
            missing_script = str(Path(root) / "missing_dump_bin.py")
            with patch.dict(
                engine.os.environ,
                {"QLIB_DUMP_BIN_SCRIPT": missing_script, "QLIB_REPO_DIR": ""},
                clear=False,
            ):
                self.assertIsNone(engine._find_dump_bin_script())
                self.assertIn(missing_script, engine._dump_bin_script_error())

    def test_runtime_setup_command_resolves_source_and_packaged_resource_paths(self):
        with tempfile.TemporaryDirectory() as root:
            root_path = Path(root)
            source_script = root_path / "scripts" / "setup-qlib-python.ps1"
            source_script.parent.mkdir(parents=True)
            source_script.write_text("# source setup\n", encoding="utf-8")
            self.assertIn(str(source_script.resolve()), engine._supported_runtime_setup_command(root_path))

            source_script.unlink()
            packaged_script = root_path / "qlib-setup" / "scripts" / "setup-qlib-python.ps1"
            packaged_script.parent.mkdir(parents=True)
            packaged_script.write_text("# packaged setup\n", encoding="utf-8")
            self.assertIn(str(packaged_script.resolve()), engine._supported_runtime_setup_command(root_path))


if __name__ == "__main__":
    unittest.main()
