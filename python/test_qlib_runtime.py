import importlib.util
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import ModuleType, SimpleNamespace
from unittest.mock import patch

import qlib_bei_engine as engine


def _has_qlib_tracking_runtime():
    try:
        return all(importlib.util.find_spec(name) is not None for name in ("qlib", "lightgbm", "mlflow"))
    except (ImportError, ValueError):
        return False


@unittest.skipUnless(_has_qlib_tracking_runtime(), "Qlib tracking runtime is not installed")
class QlibMlflowTrackingTests(unittest.TestCase):
    def test_lgb_model_fit_migrates_legacy_runs_and_uses_sqlite(self):
        script = r"""
import json
import os
from pathlib import Path
import mlflow

legacy_store = Path.cwd() / 'mlruns'
os.environ['MLFLOW_ALLOW_FILE_STORE'] = 'true'
mlflow.set_tracking_uri('file:' + str(legacy_store.resolve()))
legacy_experiment_id = mlflow.create_experiment('legacy-fixture')
with mlflow.start_run(experiment_id=legacy_experiment_id) as legacy_run:
    mlflow.log_param('fixture_param', 'preserve-me')
    mlflow.log_metric('fixture_metric', 3.25, step=1)
    artifact = Path.cwd() / 'fixture.txt'
    artifact.write_text('artifact-preserved', encoding='utf-8')
    mlflow.log_artifact(str(artifact))
    legacy_run_id = legacy_run.info.run_id
Path('manifest.json').write_text(
    json.dumps({'experiment_id': legacy_experiment_id, 'run_id': legacy_run_id}),
    encoding='utf-8',
)
os.environ.pop('MLFLOW_ALLOW_FILE_STORE', None)
os.environ.pop('MLFLOW_TRACKING_URI', None)

import numpy as np
import pandas as pd
import qlib
import qlib_bei_engine as engine
from qlib.constant import REG_CN
from qlib.contrib.model.gbdt import LGBModel
from qlib.workflow import R

engine._init_qlib(qlib, provider_uri='.', region=REG_CN)
columns = pd.MultiIndex.from_tuples([('feature', 'x1'), ('feature', 'x2'), ('label', 'label')])
values = np.arange(40, dtype=float)
frame = pd.DataFrame(np.column_stack((values, values % 7, values * 0.1)), columns=columns)

class TinyDataset:
    segments = {'train': None, 'valid': None}

    def prepare(self, segment, **kwargs):
        return frame.iloc[:30] if segment == 'train' else frame.iloc[30:]

model = LGBModel(num_boost_round=2, early_stopping_rounds=1, verbosity=-1)
model.fit(TinyDataset(), num_boost_round=2, early_stopping_rounds=1, verbose_eval=0)

from mlflow.tracking import MlflowClient
manifest = json.loads(Path('manifest.json').read_text(encoding='utf-8'))
client = MlflowClient(tracking_uri=R.get_uri())
legacy_experiment = client.get_experiment(manifest['experiment_id'])
legacy_run = client.get_run(manifest['run_id'])
assert R.get_uri().startswith('sqlite:///')
assert (Path(os.environ['WEALTHRIO_DATA_DIR']) / 'mlflow.db').is_file()
assert legacy_experiment.name == 'legacy-fixture'
assert legacy_run.data.params.get('fixture_param') == 'preserve-me'
assert legacy_run.data.metrics.get('fixture_metric') == 3.25
assert (legacy_store / manifest['experiment_id'] / manifest['run_id'] / 'artifacts' / 'fixture.txt').is_file()
assert engine._ensure_mlflow_tracking_uri() == R.get_uri()
"""
        with tempfile.TemporaryDirectory() as work_dir:
            env = os.environ.copy()
            for name in (
                "MLFLOW_TRACKING_URI",
                "MLFLOW_TRACKING_USERNAME",
                "MLFLOW_TRACKING_PASSWORD",
                "MLFLOW_TRACKING_TOKEN",
                "MLFLOW_ALLOW_FILE_STORE",
            ):
                env.pop(name, None)
            env["MLFLOW_DISABLE_AGENT_HINT"] = "1"
            env["WEALTHRIO_DATA_DIR"] = str(Path(work_dir) / "user-data")
            python_dir = str(Path(engine.__file__).resolve().parent)
            env["PYTHONPATH"] = os.pathsep.join(
                item for item in (python_dir, env.get("PYTHONPATH", "")) if item
            )
            result = subprocess.run(
                [sys.executable, "-c", script],
                cwd=work_dir,
                env=env,
                capture_output=True,
                check=False,
                text=True,
                timeout=240,
            )

        output = result.stdout + result.stderr
        self.assertNotIn("filesystem tracking backend", output)
        self.assertEqual(result.returncode, 0, output)


class QlibTrackingSetupTests(unittest.TestCase):
    def test_first_run_uses_the_user_data_directory(self):
        with tempfile.TemporaryDirectory() as root:
            working_dir = Path(root) / "runtime"
            data_dir = Path(root) / "user-data"
            working_dir.mkdir()
            with (
                patch.dict(engine.os.environ, {"WEALTHRIO_DATA_DIR": str(data_dir)}),
                patch.object(engine.Path, "cwd", return_value=working_dir),
            ):
                tracking_uri = engine._ensure_mlflow_tracking_uri()

            self.assertEqual(tracking_uri, f"sqlite:///{(data_dir / 'mlflow.db').resolve().as_posix()}")
            self.assertTrue(data_dir.is_dir())
            self.assertFalse((data_dir / "mlflow.db").exists())

    def test_refuses_to_overwrite_an_unmigrated_store(self):
        with tempfile.TemporaryDirectory() as root:
            working_dir = Path(root) / "runtime"
            data_dir = Path(root) / "user-data"
            legacy_store = working_dir / "mlruns"
            db_path = data_dir / "mlflow.db"
            legacy_store.mkdir(parents=True)
            data_dir.mkdir()
            db_path.write_bytes(b"existing tracking database")

            with (
                patch.dict(engine.os.environ, {"WEALTHRIO_DATA_DIR": str(data_dir)}),
                patch.object(engine.Path, "cwd", return_value=working_dir),
                self.assertRaisesRegex(RuntimeError, "Both legacy MLflow file-store data"),
            ):
                engine._ensure_mlflow_tracking_uri()

            self.assertEqual(db_path.read_bytes(), b"existing tracking database")
            self.assertTrue(legacy_store.is_dir())

    def test_migration_failure_keeps_the_legacy_store_and_removes_staging_db(self):
        with tempfile.TemporaryDirectory() as root:
            working_dir = Path(root) / "runtime"
            data_dir = Path(root) / "user-data"
            legacy_store = working_dir / "mlruns"
            legacy_store.mkdir(parents=True)
            (legacy_store / "fixture.txt").write_text("unchanged", encoding="utf-8")
            failure = subprocess.CalledProcessError(1, ["mlflow"], stderr="migration failed")

            with (
                patch.dict(engine.os.environ, {"WEALTHRIO_DATA_DIR": str(data_dir)}),
                patch.object(engine.Path, "cwd", return_value=working_dir),
                patch.object(engine.subprocess, "run", side_effect=failure),
                self.assertRaisesRegex(RuntimeError, "original tracking data was left unchanged"),
            ):
                engine._ensure_mlflow_tracking_uri()

            self.assertEqual((legacy_store / "fixture.txt").read_text(encoding="utf-8"), "unchanged")
            self.assertFalse((data_dir / "mlflow.db").exists())
            self.assertEqual(list(data_dir.glob(".mlflow-migration-*.db")), [])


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
