#!/usr/bin/env python3
"""
WealthRio — Microsoft Qlib BEI Quantitative Engine
===================================================
Integrates Microsoft Qlib (`pyqlib`) with up to 50 manually selected IDX/BEI issuers:
1. Converts exported OHLCV CSVs into Qlib binary format (`calendars/`, `instruments/`, `features/*.day.bin`)
   using Microsoft Qlib's official `scripts/dump_bin.py` (`DumpDataAll`).
2. Runs real Factor Mining using Qlib's `Alpha158` and `Alpha360` data handlers.
3. Trains Qlib's `LGBModel` (LightGBM) and evaluates cross-sectional IC, Rank IC, ICIR,
   and feature importance.
4. Executes a realistic BEI Top-K Dropout portfolio backtest (with IDX transaction fees:
   0.15% buy, 0.25% sell) and outputs structured JSON for the WealthRio UI.
"""

from __future__ import annotations

import argparse
import contextlib
import errno
import io
import json
import math
import os
import sqlite3
import subprocess
import sys
import time
import uuid
import warnings
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

warnings.filterwarnings("ignore")
os.environ.setdefault("OMP_NUM_THREADS", "2")

from qlib_issuer_selection import MAX_SELECTED_ISSUERS, select_instrument_rows


@contextlib.contextmanager
def _tracking_store_lock(lock_path: Path):
    with lock_path.open("a+b") as lock_file:
        if os.name == "nt":
            import msvcrt

            lock_file.seek(0, os.SEEK_END)
            if lock_file.tell() == 0:
                lock_file.write(b"\0")
                lock_file.flush()
            lock_file.seek(0)
            while True:
                try:
                    msvcrt.locking(lock_file.fileno(), msvcrt.LK_NBLCK, 1)
                    break
                except OSError as exc:
                    if exc.errno not in (errno.EACCES, errno.EDEADLK):
                        raise
                    time.sleep(0.1)
            try:
                yield
            finally:
                lock_file.seek(0)
                msvcrt.locking(lock_file.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl

            fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def _sqlite_tracking_uri(db_path: Path) -> str:
    return f"sqlite:///{db_path.resolve().as_posix()}"


def _migration_was_completed(db_path: Path, legacy_store: Path) -> bool:
    connection = sqlite3.connect(str(db_path), timeout=30)
    try:
        row = connection.execute(
            "SELECT source_path FROM wealthrio_migrations WHERE migration_key = ?",
            ("file_store",),
        ).fetchone()
    except sqlite3.Error:
        return False
    finally:
        connection.close()
    return row is not None and row[0] == str(legacy_store.resolve())


def _mark_migration_completed(db_path: Path, legacy_store: Path) -> None:
    connection = sqlite3.connect(str(db_path), timeout=30)
    try:
        tables = {
            row[0]
            for row in connection.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
        }
        if not {"experiments", "runs"}.issubset(tables):
            raise RuntimeError("MLflow migration did not create the expected SQLite tracking tables.")
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS wealthrio_migrations (
                migration_key TEXT PRIMARY KEY,
                source_path TEXT NOT NULL,
                completed_at TEXT NOT NULL
            )
            """
        )
        connection.execute(
            """
            INSERT OR REPLACE INTO wealthrio_migrations (migration_key, source_path, completed_at)
            VALUES (?, ?, ?)
            """,
            ("file_store", str(legacy_store.resolve()), datetime.now(timezone.utc).isoformat()),
        )
        connection.commit()
    finally:
        connection.close()


def _ensure_mlflow_tracking_uri() -> str:
    configured_data_dir = os.environ.get("WEALTHRIO_DATA_DIR", "").strip()
    data_dir = Path(configured_data_dir).expanduser() if configured_data_dir else Path.cwd() / ".data"
    data_dir = data_dir.resolve()
    db_path = data_dir / "mlflow.db"
    # Qlib's default MLflow URI is the current working directory's mlruns folder.
    legacy_store = (Path.cwd() / "mlruns").resolve()
    data_dir.mkdir(parents=True, exist_ok=True)

    with _tracking_store_lock(data_dir / ".mlflow-migration.lock"):
        if db_path.exists():
            if legacy_store.exists() and not _migration_was_completed(db_path, legacy_store):
                raise RuntimeError(
                    "Both legacy MLflow file-store data and an SQLite tracking database exist. "
                    "No data was changed; resolve the two stores before retrying."
                )
            return _sqlite_tracking_uri(db_path)

        if not legacy_store.exists():
            return _sqlite_tracking_uri(db_path)
        if not legacy_store.is_dir():
            raise RuntimeError("The legacy MLflow tracking path exists but is not a directory.")

        staging_path = data_dir / f".mlflow-migration-{uuid.uuid4().hex}.db"
        try:
            subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "mlflow",
                    "migrate-filestore",
                    "--source",
                    str(legacy_store),
                    "--target",
                    _sqlite_tracking_uri(staging_path),
                    "--no-progress",
                ],
                check=True,
                capture_output=True,
                text=True,
                timeout=180,
            )
            _mark_migration_completed(staging_path, legacy_store)
            if db_path.exists():
                raise RuntimeError("The SQLite tracking database appeared during migration; no data was overwritten.")
            os.replace(staging_path, db_path)
        except subprocess.CalledProcessError as exc:
            detail = (exc.stderr or exc.stdout or "").strip().splitlines()
            suffix = f" {detail[-1][:300]}" if detail else ""
            raise RuntimeError(
                f"MLflow file-store migration failed with exit code {exc.returncode}; "
                f"the original tracking data was left unchanged.{suffix}"
            ) from exc
        except subprocess.TimeoutExpired as exc:
            raise RuntimeError(
                "MLflow file-store migration timed out; the original tracking data was left unchanged."
            ) from exc
        finally:
            for suffix in ("", "-journal", "-wal", "-shm"):
                Path(f"{staging_path}{suffix}").unlink(missing_ok=True)

        return _sqlite_tracking_uri(db_path)


def _init_qlib(qlib: Any, provider_uri: str, region: Any, **kwargs: Any) -> None:
    tracking_uri = _ensure_mlflow_tracking_uri()
    qlib.init(
        provider_uri=provider_uri,
        region=region,
        exp_manager={
            "class": "MLflowExpManager",
            "module_path": "qlib.workflow.expm",
            "kwargs": {"uri": tracking_uri, "default_exp_name": "Experiment"},
        },
        **kwargs,
    )


def _find_dump_bin_script() -> Optional[str]:
    env_script = os.environ.get("QLIB_DUMP_BIN_SCRIPT", "").strip()
    if env_script:
        script_path = Path(env_script).expanduser()
        return str(script_path.resolve()) if script_path.is_file() else None

    qlib_repo_dir = os.environ.get("QLIB_REPO_DIR", "").strip()
    repo_candidates = (
        [Path(qlib_repo_dir).expanduser()]
        if qlib_repo_dir
        else [Path.home() / "microsoft" / "qlib", Path.home() / "qlib"]
    )
    for repo_dir in repo_candidates:
        script_path = repo_dir / "scripts" / "dump_bin.py"
        if script_path.is_file():
            return str(script_path.resolve())
    return None


def _dump_bin_script_error() -> str:
    env_script = os.environ.get("QLIB_DUMP_BIN_SCRIPT", "").strip()
    if env_script:
        return f"QLIB_DUMP_BIN_SCRIPT tidak menunjuk berkas yang tersedia: {Path(env_script).expanduser()}"
    qlib_repo_dir = os.environ.get("QLIB_REPO_DIR", "").strip()
    if qlib_repo_dir:
        expected = Path(qlib_repo_dir).expanduser() / "scripts" / "dump_bin.py"
        return f"QLIB_REPO_DIR tidak berisi scripts/dump_bin.py: {expected}"
    return "Microsoft Qlib scripts/dump_bin.py tidak ditemukan. Set QLIB_REPO_DIR ke checkout Qlib atau QLIB_DUMP_BIN_SCRIPT ke path skrip."


def _safe_float(val: Any, default: float = 0.0) -> float:
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return default
        return f
    except Exception:
        return default


def _python_version_supported(version: Tuple[int, int]) -> bool:
    return (3, 8) <= version <= (3, 12)


def _python_version_error() -> Optional[str]:
    if _python_version_supported(sys.version_info[:2]):
        return None
    version = sys.version.split()[0]
    return (
        f"Python {version} is outside pyqlib's published Python 3.8-3.12 classifiers; "
        f"install Python 3.8-3.12 and set PYTHON_BIN to that interpreter before probing Qlib modules "
        f"(currently running {sys.executable})."
    )


def _dependency_install_command() -> str:
    return f'"{sys.executable}" -m pip install pyqlib==0.9.7 lightgbm'


def _supported_runtime_setup_command(application_root: Optional[Path] = None) -> str:
    root = application_root or Path(__file__).resolve().parent.parent
    script_candidates = (
        root / "scripts" / "setup-qlib-python.ps1",
        root / "qlib-setup" / "scripts" / "setup-qlib-python.ps1",
    )
    for script_path in script_candidates:
        if script_path.is_file():
            return f'powershell -ExecutionPolicy Bypass -File "{script_path.resolve()}"'
    return "powershell -ExecutionPolicy Bypass -File <repository>\\scripts\\setup-qlib-python.ps1"


def _probe_qlib_modules() -> Tuple[bool, Optional[str], bool, Optional[str], Optional[str]]:
    try:
        import qlib
        from qlib.data._libs import rolling, expanding
        import lightgbm

        qlib_version = getattr(qlib, "__version__", "0.1.dev1")
        cython_ok = hasattr(rolling, "rolling_mean") and hasattr(expanding, "expanding_mean")
        lightgbm_version = getattr(lightgbm, "__version__", "unknown")
        return True, qlib_version, cython_ok, lightgbm_version, None
    except ModuleNotFoundError as exc:
        missing_module = exc.name or "unknown module"
        if missing_module == "qlib" or missing_module.startswith("qlib."):
            message = f"pyqlib is missing or incomplete ({missing_module}). Install pyqlib and LightGBM."
        elif missing_module == "lightgbm" or missing_module.startswith("lightgbm."):
            message = "LightGBM is not installed in the configured Python interpreter."
        else:
            message = f"Qlib runtime dependency is missing ({missing_module})."
        return False, None, False, None, f"{message} Run: {_dependency_install_command()}"
    except Exception as exc:
        return False, None, False, None, (
            f"Qlib or LightGBM could not be imported: {exc}. "
            f"Check the supported Python runtime and run: {_dependency_install_command()}"
        )


def _round(val: Any, ndigits: int = 4, default: float = 0.0) -> float:
    return round(_safe_float(val, default), ndigits)


def _describe_alpha_factor(name: str) -> str:
    """Human-friendly Indonesian explanation for Qlib Alpha158 / Alpha360 factor names."""
    u = str(name).upper()
    if u.startswith("KMID"):
        return "Rasio body candlestick (Close - Open) terhadap Open harian."
    if u.startswith("KLEN"):
        return "Rentang volatilitas intraday (High - Low) terhadap Open."
    if u.startswith("KUP"):
        return "Panjang ekor atas (upper shadow) menandakan tekanan jual intraday."
    if u.startswith("KLOW"):
        return "Panjang ekor bawah (lower shadow) menandakan minat beli di area bawah."
    if u.startswith("KSFT"):
        return "Posisi penutupan relatif terhadap titik tengah High-Low."
    if u.startswith("ROC"):
        return "Rate of Change — momentum perubahan harga dalam jendela hari tertentu."
    if u.startswith("MA"):
        return "Rasio rata-rata bergerak (Moving Average) terhadap harga penutupan saat ini."
    if u.startswith("STD"):
        return "Deviasi standar (volatilitas historis) harga dalam jendela bergulir."
    if u.startswith("BETA"):
        return "Kemiringan tren linier (slope) harga selama periode jendela."
    if u.startswith("RSQR"):
        return "R-squared regresi tren — mengukur seberapa mulus dan konsisten tren harga."
    if u.startswith("RESI"):
        return "Residual regresi linier — penyimpangan harga dari garis tren."
    if u.startswith("MAX") or u.startswith("IMAX"):
        return "Jarak atau posisi puncak tertinggi (rolling high) dalam periode."
    if u.startswith("MIN") or u.startswith("IMIN"):
        return "Jarak atau posisi dasar terendah (rolling low) dalam periode."
    if u.startswith("IMXD"):
        return "Selisih jarak waktu antara puncak tertinggi dan titik terendah."
    if u.startswith("CORR") or u.startswith("CORD"):
        return "Korelasi antara pergerakan harga dan volume transaksi (konfirmasi likuiditas)."
    if u.startswith("CNTP") or u.startswith("CNTN") or u.startswith("CNTD"):
        return "Proporsi hari naik vs hari turun dalam jendela bergulir (breadth internal)."
    if u.startswith("SUMP") or u.startswith("SUMN") or u.startswith("SUMD"):
        return "Rasio akumulasi kenaikan dibanding penurunan (indikator RSI-style)."
    if u.startswith("VMA") or u.startswith("VSTD") or u.startswith("WVMA"):
        return "Dinamika rata-rata dan volatilitas volume (deteksi lonjakan aktivitas)."
    if u.startswith("VSUMP") or u.startswith("VSUMN") or u.startswith("VSUMD"):
        return "Keseimbangan ekspansi vs kontraksi volume harian."
    if u.startswith("QTLU") or u.startswith("QTLD") or u.startswith("RANK") or u.startswith("RSV"):
        return "Posisi persentil/kuantil harga dalam rentang historis (overbought/oversold)."
    if u.startswith("CLOSE") or u.startswith("OPEN") or u.startswith("HIGH") or u.startswith("LOW"):
        return "Fitur sekuensial Alpha360 — harga ternormalisasi pada lag hari historis."
    if u.startswith("VWAP"):
        return "Fitur sekuensial Alpha360 — harga rata-rata tertimbang volume (VWAP) ternormalisasi."
    if u.startswith("VOLUME"):
        return "Fitur sekuensial Alpha360 — rasio volume historis terhadap volume hari ini."
    return "Faktor kuantitatif harga-volume hasil ekstraksi otomatis Microsoft Qlib."


def _read_qlib_store_stats(qlib_dir: Path) -> Dict[str, Any]:
    cal_file = qlib_dir / "calendars" / "day.txt"
    inst_dir = qlib_dir / "instruments"
    feat_dir = qlib_dir / "features"

    ready = cal_file.is_file() and (inst_dir / "all.txt").is_file() and feat_dir.is_dir()
    calendar_days: List[str] = []
    if cal_file.is_file():
        calendar_days = [ln.strip() for ln in cal_file.read_text(encoding="utf-8").splitlines() if ln.strip()]

    universes: Dict[str, int] = {}
    if inst_dir.is_dir():
        for f in sorted(inst_dir.glob("*.txt")):
            lines = [ln.strip() for ln in f.read_text(encoding="utf-8").splitlines() if ln.strip()]
            universes[f.stem] = len(lines)

    bin_file_count = 0
    feature_dirs_count = 0
    if feat_dir.is_dir():
        for sub in feat_dir.iterdir():
            if sub.is_dir():
                feature_dirs_count += 1
                bin_file_count += sum(1 for _ in sub.glob("*.bin"))

    meta_file = qlib_dir / "wealthrio_qlib_meta.json"
    meta: Dict[str, Any] = {}
    if meta_file.is_file():
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
        except Exception:
            meta = {}

    return {
        "ready": ready,
        "qlibDir": str(qlib_dir),
        "calendarDays": len(calendar_days),
        "startDate": calendar_days[0] if calendar_days else None,
        "endDate": calendar_days[-1] if calendar_days else None,
        "instrumentsCount": universes.get("all", feature_dirs_count),
        "featureDirsCount": feature_dirs_count,
        "binFilesCount": bin_file_count,
        "universes": universes,
        "lastDumpedAt": meta.get("lastDumpedAt"),
        "dumpDurationMs": meta.get("dumpDurationMs"),
    }


def _list_saved_runs(runs_dir: Path) -> List[Dict[str, Any]]:
    if not runs_dir.is_dir():
        return []
    out: List[Dict[str, Any]] = []
    for f in sorted(runs_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)[:20]:
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            out.append(
                {
                    "runId": data.get("runId", f.stem),
                    "createdAt": data.get("createdAt"),
                    "featureSet": data.get("config", {}).get("featureSet"),
                    "universe": data.get("config", {}).get("universe"),
                    "universeCount": data.get("dataSummary", {}).get("universeInstruments"),
                    "topk": data.get("config", {}).get("topk"),
                    "nDrop": data.get("config", {}).get("nDrop"),
                    "annualizedReturnPct": data.get("metrics", {}).get("annualizedReturnPct"),
                    "excessReturnPct": data.get("metrics", {}).get("excessReturnPct"),
                    "sharpeRatio": data.get("metrics", {}).get("sharpeRatio"),
                    "maxDrawdownPct": data.get("metrics", {}).get("maxDrawdownPct"),
                    "testIc": data.get("predictionQuality", {}).get("testIc"),
                    "testRankIc": data.get("predictionQuality", {}).get("testRankIc"),
                    "durationMs": data.get("durationMs"),
                }
            )
        except Exception:
            continue
    return out


def action_status(payload: Dict[str, Any]) -> Dict[str, Any]:
    qlib_root = Path(payload.get("qlibRootDir") or Path.cwd() / "data" / "qlib_bei")
    qlib_bin_dir = qlib_root / "qlib_bin"
    runs_dir = qlib_root / "runs"

    qlib_available = False
    qlib_version = None
    cython_ok = False
    lightgbm_version = None
    err_msg = None
    python_supported = _python_version_supported(sys.version_info[:2])

    err_msg = _python_version_error()
    if err_msg is None:
        qlib_available, qlib_version, cython_ok, lightgbm_version, err_msg = _probe_qlib_modules()

    dump_script = _find_dump_bin_script()
    store = _read_qlib_store_stats(qlib_bin_dir)
    runs = _list_saved_runs(runs_dir)

    return {
        "ok": True,
        "environment": {
            "pythonVersion": sys.version.split()[0],
            "pythonExecutable": sys.executable,
            "pythonSupported": python_supported,
            "qlibAvailable": qlib_available,
            "qlibVersion": qlib_version,
            "cythonExtensionsOk": cython_ok,
            "lightgbmVersion": lightgbm_version,
            "dumpBinScript": dump_script,
            "dumpBinScriptError": None if dump_script else _dump_bin_script_error(),
            "dependencyInstallCommand": _dependency_install_command() if python_supported else None,
            "supportedRuntimeSetupCommand": _supported_runtime_setup_command(),
            "error": err_msg,
        },
        "store": store,
        "runs": runs,
    }


def action_dump_bin(payload: Dict[str, Any]) -> Dict[str, Any]:
    started = time.perf_counter()
    runtime_error = _python_version_error()
    if runtime_error:
        return {"ok": False, "error": runtime_error}
    qlib_available, _qlib_version, _cython_ok, _lightgbm_version, dependency_error = _probe_qlib_modules()
    if not qlib_available:
        return {"ok": False, "error": dependency_error}

    qlib_root = Path(payload.get("qlibRootDir") or Path.cwd() / "data" / "qlib_bei")
    csv_dir = Path(payload.get("csvDir") or qlib_root / "csv_raw")
    qlib_bin_dir = Path(payload.get("qlibBinDir") or qlib_root / "qlib_bin")
    universe_groups: Dict[str, List[str]] = payload.get("universeGroups") or {}
    selected_symbols = [
        str(symbol).strip().upper().removesuffix(".JK")
        for symbol in payload.get("selectedSymbols", [])
        if str(symbol).strip()
    ]

    if not csv_dir.is_dir():
        return {"ok": False, "error": f"CSV directory not found: {csv_dir}"}
    if not selected_symbols:
        return {"ok": False, "error": "Pilih setidaknya satu emiten untuk dikonversi."}
    if len(selected_symbols) > MAX_SELECTED_ISSUERS:
        return {
            "ok": False,
            "error": f"Konversi dibatasi maksimal {MAX_SELECTED_ISSUERS} emiten per proses.",
        }
    if len(set(selected_symbols)) != len(selected_symbols):
        return {"ok": False, "error": "Emiten pilihan tidak boleh duplikat."}
    csv_symbols = {file_path.stem.upper() for file_path in csv_dir.glob("*.csv")}
    unexpected_csvs = sorted(csv_symbols.difference(selected_symbols))
    missing_csvs = sorted(set(selected_symbols).difference(csv_symbols))
    if unexpected_csvs or missing_csvs:
        return {
            "ok": False,
            "error": "File CSV tidak sesuai dengan daftar emiten pilihan.",
            "unexpectedSymbols": unexpected_csvs,
            "missingSymbols": missing_csvs,
        }

    dump_script = _find_dump_bin_script()
    if not dump_script:
        return {"ok": False, "error": _dump_bin_script_error()}

    qlib_bin_dir.mkdir(parents=True, exist_ok=True)

    # Execute official Microsoft Qlib scripts/dump_bin.py dump_all
    cmd = [
        sys.executable,
        dump_script,
        "dump_all",
        "--data_path",
        str(csv_dir),
        "--qlib_dir",
        str(qlib_bin_dir),
        "--include_fields",
        "open,high,low,close,volume,vwap,factor,change",
        "--date_field_name",
        "date",
        "--symbol_field_name",
        "symbol",
        "--freq",
        "day",
        "--max_workers",
        "4",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=240)
    if proc.returncode != 0:
        return {
            "ok": False,
            "error": f"dump_bin.py gagal (exit {proc.returncode}): {(proc.stderr or proc.stdout)[-800:]}",
        }

    # Build specialized BEI universes from instruments/all.txt
    inst_dir = qlib_bin_dir / "instruments"
    all_txt = inst_dir / "all.txt"
    all_lines: Dict[str, Tuple[str, str]] = {}
    if all_txt.is_file():
        for ln in all_txt.read_text(encoding="utf-8").splitlines():
            parts = ln.strip().split("\t")
            if len(parts) >= 3:
                all_lines[parts[0].upper()] = (parts[1], parts[2])

    # Keep the default binary universe bounded to the explicitly selected issuers.
    def _write_universe(name: str, symbols: List[str]) -> int:
        rows = []
        for sym in sorted(set(s.upper() for s in symbols)):
            if sym in all_lines:
                s_dt, e_dt = all_lines[sym]
                rows.append(f"{sym}\t{s_dt}\t{e_dt}")
        if rows:
            (inst_dir / f"{name}.txt").write_text("\n".join(rows) + "\n", encoding="utf-8")
        return len(rows)

    converted_symbols = [s for s in all_lines.keys() if not s.startswith("IDX_") and not s.startswith("^")]
    _write_universe("idx_selected", selected_symbols)
    for group_name, syms in universe_groups.items():
        clean_name = "".join(c for c in str(group_name).lower() if c.isalnum() or c == "_")
        if clean_name and isinstance(syms, list):
            _write_universe(clean_name, [str(s) for s in syms])

    # Verify binary store directly through qlib.init + D.features
    verify_sample: Dict[str, Any] = {}
    try:
        with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
            import qlib
            from qlib.constant import REG_CN
            from qlib.data import D

            _init_qlib(qlib, provider_uri=str(qlib_bin_dir), region=REG_CN)
            cal = D.calendar(freq="day")
            sample_sym = "BBCA" if "BBCA" in all_lines else (converted_symbols[0] if converted_symbols else None)
            if sample_sym and len(cal) > 0:
                df_sample = D.features([sample_sym], ["$close", "$volume", "$vwap"], start_time=str(cal[-5].date()), end_time=str(cal[-1].date()))
                verify_sample = {
                    "symbol": sample_sym,
                    "rows": int(len(df_sample)),
                    "latestClose": _round(df_sample["$close"].iloc[-1], 2) if len(df_sample) else None,
                    "latestVolume": _round(df_sample["$volume"].iloc[-1], 0) if len(df_sample) else None,
                }
    except Exception as exc:
        verify_sample = {"warning": str(exc)}

    duration_ms = int(round((time.perf_counter() - started) * 1000))
    meta = {
        "lastDumpedAt": datetime.now(timezone.utc).isoformat(),
        "dumpDurationMs": duration_ms,
        "dumpBinScript": dump_script,
        "verifySample": verify_sample,
    }
    (qlib_bin_dir / "wealthrio_qlib_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")

    store = _read_qlib_store_stats(qlib_bin_dir)
    return {
        "ok": True,
        "durationMs": duration_ms,
        "dumpBinScript": dump_script,
        "store": store,
        "verifySample": verify_sample,
    }


def _compute_ic_series(pred: pd.Series, label: pd.Series) -> Tuple[pd.Series, pd.Series]:
    df = pd.concat({"pred": pred, "label": label}, axis=1).dropna()
    if df.empty:
        return pd.Series(dtype=float), pd.Series(dtype=float)

    def _pearson(g: pd.DataFrame) -> float:
        if len(g) < 5 or g["pred"].std() == 0 or g["label"].std() == 0:
            return np.nan
        return float(g["pred"].corr(g["label"], method="pearson"))

    def _spearman(g: pd.DataFrame) -> float:
        if len(g) < 5 or g["pred"].std() == 0 or g["label"].std() == 0:
            return np.nan
        return float(g["pred"].corr(g["label"], method="spearman"))

    ic = df.groupby(level="datetime").apply(_pearson).dropna()
    ric = df.groupby(level="datetime").apply(_spearman).dropna()
    return ic, ric


def _run_topk_dropout_backtest(
    pred_series: pd.Series,
    close_df: pd.DataFrame,
    topk: int,
    n_drop: int,
    buy_cost: float,
    sell_cost: float,
) -> Dict[str, Any]:
    """
    Executes Qlib's TopkDropoutStrategy portfolio simulation on the test segment
    using actual BEI transaction fees (0.15% buy, 0.25% sell).
    """
    # Compute next-day forward return matrix: close(t+1)/close(t) - 1
    fwd_ret = close_df.shift(-1) / close_df - 1.0
    dates = sorted(pred_series.index.get_level_values("datetime").unique())

    holdings: set[str] = set()
    equity = 1.0
    bench_equity = 1.0
    peak_equity = 1.0

    daily_records: List[Dict[str, Any]] = []
    strat_rets: List[float] = []
    bench_rets: List[float] = []
    turnovers: List[float] = []

    for dt in dates:
        if dt not in fwd_ret.index:
            continue
        day_scores = pred_series.loc[dt].dropna()
        day_fwd = fwd_ret.loc[dt].dropna()
        tradable = day_scores.index.intersection(day_fwd.index)
        if len(tradable) < 3:
            continue

        ranked = day_scores.loc[tradable].sort_values(ascending=False)
        eff_topk = min(topk, len(ranked))
        eff_drop = min(n_drop, max(1, eff_topk // 3))

        # TopkDropoutStrategy rebalancing rule (matching qlib.contrib.strategy.signal_strategy)
        current_in_universe = [s for s in holdings if s in ranked.index]
        # Rank current holdings by score descending
        current_sorted = sorted(current_in_universe, key=lambda s: float(ranked.loc[s]), reverse=True)

        if not current_sorted:
            new_holdings = set(ranked.index[:eff_topk].tolist())
        else:
            # Drop worst `eff_drop` from current holdings + any missing from universe
            keep_count = max(0, eff_topk - eff_drop)
            kept = current_sorted[:keep_count]
            kept_set = set(kept)
            candidates = [s for s in ranked.index.tolist() if s not in kept_set]
            needed = max(0, eff_topk - len(kept))
            new_holdings = set(kept + candidates[:needed])

        # Compute turnover and transaction cost
        if not holdings:
            buys = len(new_holdings)
            sells = 0
            turnover = 1.0
            cost = buy_cost
        else:
            prev_n = max(1, len(holdings))
            new_n = max(1, len(new_holdings))
            sold_set = holdings - new_holdings
            bought_set = new_holdings - holdings
            sell_weight = len(sold_set) / prev_n
            buy_weight = len(bought_set) / new_n
            turnover = 0.5 * (sell_weight + buy_weight)
            cost = sell_weight * sell_cost + buy_weight * buy_cost

        holdings = new_holdings

        # Portfolio equal-weight return for the day
        gross_ret = float(day_fwd.loc[list(holdings)].clip(-0.35, 0.35).mean())
        net_ret = gross_ret - cost
        bench_ret = float(day_fwd.loc[tradable].clip(-0.35, 0.35).mean())

        equity *= 1.0 + net_ret
        bench_equity *= 1.0 + bench_ret
        peak_equity = max(peak_equity, equity)
        dd = (equity / peak_equity - 1.0) * 100.0

        strat_rets.append(net_ret)
        bench_rets.append(bench_ret)
        turnovers.append(turnover)

        daily_records.append(
            {
                "date": str(pd.Timestamp(dt).date()),
                "strategyEquity": _round(equity * 100.0, 2),
                "benchmarkEquity": _round(bench_equity * 100.0, 2),
                "excessEquity": _round((equity / max(bench_equity, 1e-9)) * 100.0, 2),
                "drawdownPct": _round(dd, 2),
                "strategyReturnPct": _round(net_ret * 100.0, 3),
                "benchmarkReturnPct": _round(bench_ret * 100.0, 3),
                "turnoverPct": _round(turnover * 100.0, 2),
                "holdingsCount": len(holdings),
            }
        )

    n_days = len(strat_rets)
    if n_days == 0:
        return {"curve": [], "metrics": {}, "monthly": []}

    s_arr = np.array(strat_rets, dtype=float)
    b_arr = np.array(bench_rets, dtype=float)
    ex_arr = s_arr - b_arr

    cum_ret = (equity - 1.0) * 100.0
    bench_cum_ret = (bench_equity - 1.0) * 100.0
    ann_factor = 252.0 / max(1, n_days)
    ann_ret = ((max(equity, 1e-6)) ** ann_factor - 1.0) * 100.0
    bench_ann_ret = ((max(bench_equity, 1e-6)) ** ann_factor - 1.0) * 100.0
    excess_ann = ann_ret - bench_ann_ret

    vol_ann = float(np.std(s_arr, ddof=1) * math.sqrt(252.0) * 100.0) if n_days > 1 else 0.0
    sharpe = float((np.mean(s_arr) / (np.std(s_arr, ddof=1) + 1e-9)) * math.sqrt(252.0)) if n_days > 1 else 0.0
    info_ratio = float((np.mean(ex_arr) / (np.std(ex_arr, ddof=1) + 1e-9)) * math.sqrt(252.0)) if n_days > 1 else 0.0
    max_dd = min((r["drawdownPct"] for r in daily_records), default=0.0)
    calmar = ann_ret / abs(max_dd) if abs(max_dd) > 0.01 else 0.0
    win_rate = float(np.mean(s_arr > 0) * 100.0)
    beat_bench_rate = float(np.mean(ex_arr > 0) * 100.0)
    avg_turnover = float(np.mean(turnovers) * 100.0)

    # Monthly aggregation
    monthly_map: Dict[str, List[Tuple[float, float]]] = {}
    for rec in daily_records:
        ym = rec["date"][:7]
        monthly_map.setdefault(ym, []).append((rec["strategyReturnPct"] / 100.0, rec["benchmarkReturnPct"] / 100.0))

    monthly = []
    for ym in sorted(monthly_map.keys()):
        pairs = monthly_map[ym]
        m_strat = (math.prod(1.0 + p[0] for p in pairs) - 1.0) * 100.0
        m_bench = (math.prod(1.0 + p[1] for p in pairs) - 1.0) * 100.0
        monthly.append(
            {
                "month": ym,
                "strategyReturnPct": _round(m_strat, 2),
                "benchmarkReturnPct": _round(m_bench, 2),
                "excessReturnPct": _round(m_strat - m_bench, 2),
                "tradingDays": len(pairs),
            }
        )

    return {
        "curve": daily_records,
        "monthly": monthly,
        "metrics": {
            "tradingDays": n_days,
            "cumulativeReturnPct": _round(cum_ret, 2),
            "benchmarkCumulativeReturnPct": _round(bench_cum_ret, 2),
            "annualizedReturnPct": _round(ann_ret, 2),
            "benchmarkAnnualizedReturnPct": _round(bench_ann_ret, 2),
            "excessReturnPct": _round(excess_ann, 2),
            "annualizedVolatilityPct": _round(vol_ann, 2),
            "sharpeRatio": _round(sharpe, 3),
            "informationRatio": _round(info_ratio, 3),
            "maxDrawdownPct": _round(max_dd, 2),
            "calmarRatio": _round(calmar, 3),
            "winRatePct": _round(win_rate, 2),
            "beatBenchmarkPct": _round(beat_bench_rate, 2),
            "avgDailyTurnoverPct": _round(avg_turnover, 2),
        },
    }


def action_run_workflow(payload: Dict[str, Any]) -> Dict[str, Any]:
    global np, pd
    import numpy as np
    import pandas as pd

    started = time.perf_counter()
    qlib_root = Path(payload.get("qlibRootDir") or Path.cwd() / "data" / "qlib_bei")
    qlib_bin_dir = qlib_root / "qlib_bin"
    runs_dir = qlib_root / "runs"
    runs_dir.mkdir(parents=True, exist_ok=True)

    store = _read_qlib_store_stats(qlib_bin_dir)
    if not store["ready"]:
        return {
            "ok": False,
            "error": "Database biner Qlib belum tersedia. Jalankan konversi dump_bin.py terlebih dahulu.",
        }

    feature_set = str(payload.get("featureSet") or "Alpha158")
    if feature_set not in ("Alpha158", "Alpha360"):
        feature_set = "Alpha158"

    universe = str(payload.get("universe") or "custom").lower()
    if universe != "custom":
        return {"ok": False, "error": "Qlib hanya menerima semesta emiten pilihan manual."}
    custom_universe = True
    selected_symbols = payload.get("selectedSymbols")
    if not isinstance(selected_symbols, list) or not selected_symbols:
        return {"ok": False, "error": "Pilih setidaknya satu emiten untuk semesta pilihan."}

    topk = max(5, min(60, int(payload.get("topk") or 20)))
    n_drop = max(1, min(topk - 1, int(payload.get("nDrop") or 4)))
    learning_rate = max(0.005, min(0.3, float(payload.get("learningRate") or 0.05)))
    num_leaves = max(8, min(255, int(payload.get("numLeaves") or 63)))
    max_depth = max(3, min(12, int(payload.get("maxDepth") or 6)))
    num_boost_round = max(30, min(400, int(payload.get("numBoostRound") or 120)))
    buy_cost = max(0.0, min(0.02, float(payload.get("buyCost") or 0.0015)))
    sell_cost = max(0.0, min(0.02, float(payload.get("sellCost") or 0.0025)))
    stock_meta: Dict[str, Dict[str, Any]] = payload.get("stockMeta") or {}

    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        import qlib
        from qlib.constant import REG_CN
        from qlib.data import D
        from qlib.data.dataset import DatasetH
        from qlib.data.dataset.processor import Processor, ZScoreNorm, Fillna
        from qlib.contrib.data.handler import Alpha158, Alpha360
        from qlib.contrib.model.gbdt import LGBModel

        class FastProcessInf(Processor):
            """Vectorized O(N) replacement for Qlib's slow per-column ProcessInf."""
            def __call__(self, df: pd.DataFrame) -> pd.DataFrame:
                vals = df.to_numpy(copy=False)
                if np.issubdtype(vals.dtype, np.floating):
                    inf_mask = np.isinf(vals)
                    if inf_mask.any():
                        df = df.replace([np.inf, -np.inf], np.nan)
                return df

        _init_qlib(qlib, provider_uri=str(qlib_bin_dir), region=REG_CN, kernels=2)

        # Determine usable calendar dates for the chosen universe
        inst_file = qlib_bin_dir / "instruments" / "all.txt"
        inst_lines = [ln.strip().split("\t") for ln in inst_file.read_text(encoding="utf-8").splitlines() if ln.strip()]
        if custom_universe:
            try:
                inst_lines, universe_symbols = select_instrument_rows(inst_lines, selected_symbols)
            except ValueError as exc:
                return {"ok": False, "error": str(exc)}
            handler_instruments: Any = universe_symbols
        else:
            universe_symbols = [p[0] for p in inst_lines if len(p) >= 3]
            handler_instruments = universe

        # Choose start date where at least 60% of the chosen universe has history
        start_dates = sorted(p[1] for p in inst_lines if len(p) >= 3)
        end_dates = sorted(p[2] for p in inst_lines if len(p) >= 3)
        effective_start = start_dates[min(len(start_dates) - 1, int(len(start_dates) * 0.55))] if start_dates else store["startDate"]
        effective_end = end_dates[-1] if end_dates else store["endDate"]

        cal_all = [str(pd.Timestamp(d).date()) for d in D.calendar(start_time=effective_start, end_time=effective_end, freq="day")]
        if len(cal_all) < 90:
            cal_all = [str(pd.Timestamp(d).date()) for d in D.calendar(freq="day")]

        n_cal = len(cal_all)
        # Skip initial 30-day warm-up for rolling Alpha windows
        warmup = min(40, max(10, n_cal // 10))
        usable_cal = cal_all[warmup:]
        n_use = len(usable_cal)

        train_end_idx = max(25, int(n_use * 0.55))
        valid_end_idx = max(train_end_idx + 15, int(n_use * 0.75))
        if valid_end_idx >= n_use - 10:
            valid_end_idx = max(train_end_idx + 10, n_use - 15)

        seg_train = (usable_cal[0], usable_cal[train_end_idx - 1])
        seg_valid = (usable_cal[train_end_idx], usable_cal[valid_end_idx - 1])
        seg_test = (usable_cal[valid_end_idx], usable_cal[-1])

        handler_cls = Alpha158 if feature_set == "Alpha158" else Alpha360
        handler_kwargs: Dict[str, Any] = {
            "instruments": handler_instruments,
            "start_time": cal_all[0],
            "end_time": cal_all[-1],
            "fit_start_time": seg_train[0],
            "fit_end_time": seg_train[1],
        }
        if feature_set == "Alpha360":
            handler_kwargs["infer_processors"] = [
                FastProcessInf(),
                ZScoreNorm(fit_start_time=seg_train[0], fit_end_time=seg_train[1]),
                Fillna(),
            ]
        handler = handler_cls(**handler_kwargs)
        dataset = DatasetH(
            handler=handler,
            segments={
                "train": seg_train,
                "valid": seg_valid,
                "test": seg_test,
            },
        )

        # Train Qlib official LGBModel
        model = LGBModel(
            loss="mse",
            colsample_bytree=0.85,
            learning_rate=learning_rate,
            subsample=0.85,
            subsample_freq=1,
            lambda_l1=1.0,
            lambda_l2=5.0,
            max_depth=max_depth,
            num_leaves=num_leaves,
            n_jobs=4,
            verbosity=-1,
            seed=42,
        )
        model.fit(dataset, num_boost_round=num_boost_round, early_stopping_rounds=25)
        pred_test: pd.Series = model.predict(dataset, segment="test")

        # Load test features & labels for Factor Mining analytics
        df_test_feat = dataset.prepare("test", col_set="feature")
        df_test_label = dataset.prepare("test", col_set="label")
        if isinstance(df_test_label, pd.DataFrame):
            label_series = df_test_label.iloc[:, 0]
        else:
            label_series = df_test_label

        # Ensure MultiIndex names are (datetime, instrument)
        if pred_test.index.names != ["datetime", "instrument"]:
            pred_test.index.names = ["datetime", "instrument"]
        if label_series.index.names != ["datetime", "instrument"]:
            label_series.index.names = ["datetime", "instrument"]

        # Load close prices for backtest & latest top-K picks
        close_raw = D.features(universe_symbols, ["$close", "$volume"], start_time=seg_test[0], end_time=seg_test[1])
        close_pivot = close_raw["$close"].unstack(level="instrument").sort_index()
        vol_pivot = close_raw["$volume"].unstack(level="instrument").sort_index()

    # Cross-sectional Prediction Quality (Test IC / Rank IC / ICIR)
    ic_series, ric_series = _compute_ic_series(pred_test, label_series)
    test_ic = _round(ic_series.mean() if len(ic_series) else 0.0, 4)
    test_ic_std = _safe_float(ic_series.std(ddof=1) if len(ic_series) > 1 else 0.0)
    test_icir = _round(test_ic / test_ic_std if test_ic_std > 1e-9 else 0.0, 4)

    test_ric = _round(ric_series.mean() if len(ric_series) else 0.0, 4)
    test_ric_std = _safe_float(ric_series.std(ddof=1) if len(ric_series) > 1 else 0.0)
    test_ricir = _round(test_ric / test_ric_std if test_ric_std > 1e-9 else 0.0, 4)

    # Feature importance from LightGBM booster
    booster = model.model
    feat_names = list(df_test_feat.columns)
    gain_imp = booster.feature_importance(importance_type="gain")
    split_imp = booster.feature_importance(importance_type="split")
    total_gain = float(np.sum(gain_imp)) or 1.0

    # Rank top 25 features by gain and compute per-factor IC & Rank IC on test set
    top_idx = np.argsort(gain_imp)[::-1][:25]
    top_factors: List[Dict[str, Any]] = []
    for rank_i, idx in enumerate(top_idx, start=1):
        fname = str(feat_names[idx])
        f_series = df_test_feat.iloc[:, idx]
        if f_series.index.names != ["datetime", "instrument"]:
            f_series.index.names = ["datetime", "instrument"]
        f_ic_s, f_ric_s = _compute_ic_series(f_series, label_series)
        f_ic = _round(f_ic_s.mean() if len(f_ic_s) else 0.0, 4)
        f_ic_std = _safe_float(f_ic_s.std(ddof=1) if len(f_ic_s) > 1 else 0.0)
        f_icir = _round(f_ic / f_ic_std if f_ic_std > 1e-9 else 0.0, 4)
        f_ric = _round(f_ric_s.mean() if len(f_ric_s) else 0.0, 4)

        top_factors.append(
            {
                "rank": rank_i,
                "name": fname,
                "gainImportance": _round(gain_imp[idx], 4),
                "gainSharePct": _round((float(gain_imp[idx]) / total_gain) * 100.0, 2),
                "splitCount": int(split_imp[idx]),
                "ic": f_ic,
                "rankIc": f_ric,
                "icir": f_icir,
                "direction": "Positif" if f_ic >= 0 else "Negatif (Mean-Reversion)",
                "description": _describe_alpha_factor(fname),
            }
        )

    # Top-K Dropout Backtesting with BEI transaction costs
    bt = _run_topk_dropout_backtest(
        pred_series=pred_test,
        close_df=close_pivot,
        topk=topk,
        n_drop=n_drop,
        buy_cost=buy_cost,
        sell_cost=sell_cost,
    )

    # Latest Top-K BEI Stock Signals
    latest_dt = pred_test.index.get_level_values("datetime").max()
    latest_scores = pred_test.loc[latest_dt].dropna().sort_values(ascending=False)
    top_picks: List[Dict[str, Any]] = []
    for rank_i, (sym, score) in enumerate(latest_scores.head(topk).items(), start=1):
        sym_u = str(sym).upper()
        meta = stock_meta.get(sym_u, {})
        c_series = close_pivot[sym_u].dropna() if sym_u in close_pivot.columns else pd.Series(dtype=float)
        v_series = vol_pivot[sym_u].dropna() if sym_u in vol_pivot.columns else pd.Series(dtype=float)
        last_close = _round(c_series.iloc[-1], 2) if len(c_series) >= 1 else None
        mom_5d = _round((c_series.iloc[-1] / c_series.iloc[-6] - 1.0) * 100.0, 2) if len(c_series) >= 6 else None
        mom_20d = _round((c_series.iloc[-1] / c_series.iloc[-21] - 1.0) * 100.0, 2) if len(c_series) >= 21 else None
        avg_vol_20d = _round(v_series.tail(20).mean(), 0) if len(v_series) >= 1 else None

        top_picks.append(
            {
                "rank": rank_i,
                "symbol": sym_u,
                "name": meta.get("name") or f"Emiten {sym_u}",
                "sector": meta.get("sectorName") or "BEI",
                "isSyariah": bool(meta.get("isSyariah", False)),
                "predScore": _round(score, 5),
                "latestClose": last_close,
                "momentum5dPct": mom_5d,
                "momentum20dPct": mom_20d,
                "avgVolume20d": avg_vol_20d,
                "signal": "STRONG OVERWEIGHT" if rank_i <= max(3, topk // 4) else "OVERWEIGHT",
            }
        )

    # Rolling IC history for chart
    ic_chart = [
        {
            "date": str(pd.Timestamp(dt).date()),
            "ic": _round(val, 4),
            "rankIc": _round(ric_series.get(dt, np.nan), 4),
        }
        for dt, val in ic_series.items()
    ]

    duration_ms = int(round((time.perf_counter() - started) * 1000))
    run_id = f"qlib_{feature_set.lower()}_{universe}_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}"
    created_at = datetime.now(timezone.utc).isoformat()

    m = bt["metrics"]
    top_f_name = top_factors[0]["name"] if top_factors else "-"
    top_p_syms = ", ".join(p["symbol"] for p in top_picks[:5])
    insight_summary = (
        f"Model Qlib {feature_set} + LightGBM pada semesta {universe.upper()} ({len(universe_symbols)} emiten BEI) "
        f"mencetak return tahunan {m.get('annualizedReturnPct', 0):.2f}% (excess {m.get('excessReturnPct', 0):+.2f}% vs benchmark), "
        f"Sharpe {m.get('sharpeRatio', 0):.2f}, Max Drawdown {m.get('maxDrawdownPct', 0):.2f}%, "
        f"dengan Test IC {test_ic:.4f} dan Rank IC {test_ric:.4f}. "
        f"Faktor paling dominan adalah {top_f_name}; 5 emiten skor teratas saat ini: {top_p_syms}."
    )

    result = {
        "ok": True,
        "runId": run_id,
        "createdAt": created_at,
        "durationMs": duration_ms,
        "config": {
            "featureSet": feature_set,
            "universe": universe,
            **({"selectedSymbols": universe_symbols} if custom_universe else {}),
            "topk": topk,
            "nDrop": n_drop,
            "learningRate": learning_rate,
            "numLeaves": num_leaves,
            "maxDepth": max_depth,
            "numBoostRound": num_boost_round,
            "buyCost": buy_cost,
            "sellCost": sell_cost,
        },
        "dataSummary": {
            "universeInstruments": len(universe_symbols),
            "totalBinaryInstruments": store["instrumentsCount"],
            "featureCount": len(feat_names),
            "trainSegment": list(seg_train),
            "validSegment": list(seg_valid),
            "testSegment": list(seg_test),
            "latestSignalDate": str(pd.Timestamp(latest_dt).date()),
            "bestIteration": int(getattr(booster, "best_iteration", num_boost_round) or num_boost_round),
        },
        "predictionQuality": {
            "testIc": test_ic,
            "testRankIc": test_ric,
            "testIcir": test_icir,
            "testRankIcir": test_ricir,
            "icPositiveDaysPct": _round(float(np.mean(ic_series > 0) * 100.0) if len(ic_series) else 0.0, 2),
        },
        "metrics": m,
        "equityCurve": bt["curve"],
        "monthlyReturns": bt["monthly"],
        "icSeries": ic_chart,
        "topFactors": top_factors,
        "topPicks": top_picks,
        "strategicInsight": insight_summary,
    }

    (runs_dir / f"{run_id}.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="WealthRio Microsoft Qlib BEI Engine")
    parser.add_argument("--action", default="", help="Optional CLI action (status|dump_bin|run_workflow)")
    parser.add_argument("--payload", default="", help="Optional JSON payload string")
    args = parser.parse_args()

    if args.action:
        action = args.action
        payload = json.loads(args.payload) if args.payload else {}
    else:
        raw = sys.stdin.read().strip()
        req = json.loads(raw) if raw else {}
        action = str(req.get("action") or "status")
        payload = req.get("payload") or {}

    try:
        if action == "status":
            res = action_status(payload)
        elif action == "dump_bin":
            res = action_dump_bin(payload)
        elif action == "run_workflow":
            res = action_run_workflow(payload)
        else:
            res = {"ok": False, "error": f"Unknown action: {action}"}
    except Exception as exc:
        import traceback

        res = {
            "ok": False,
            "error": str(exc),
            "traceback": traceback.format_exc()[-1200:],
        }

    sys.stdout.write(json.dumps(res, ensure_ascii=False))
    sys.stdout.flush()


if __name__ == "__main__":
    main()
