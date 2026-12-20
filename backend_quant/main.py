"""
WealthTerminal Quantitative Lab â€” Standalone FastAPI Microservice Wrapper
Delegates to shared pure-Python core engines (/python) and supports async job dispatch
when deployed alongside Redis/PostgreSQL workers.
"""

import os
import sys
import uuid
from typing import Any, Dict, List, Tuple

from fastapi import BackgroundTasks, FastAPI, HTTPException

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PY_DIR = os.path.join(ROOT_DIR, "python")
if PY_DIR not in sys.path:
    sys.path.insert(0, PY_DIR)

from analytics_v2 import run_monte_carlo_analysis, run_optimization, run_walk_forward_analysis
from dsl_evaluator import validate_dsl_strategy
from engine_v2 import run_advanced_backtest
from indicators import INDICATOR_DEFINITIONS, compute_indicator
from schemas import BacktestV1Request, MonteCarloRequest, OptimizationRequest, StrategyDslSchema, WalkForwardRequest

app = FastAPI(title="WealthTerminal Quantitative Backtesting API", version="2.0.0")
_JOB_STORE: Dict[str, Dict[str, Any]] = {}


def _execute_backtest_job(run_id: str, payload: Dict[str, Any]):
    try:
        _JOB_STORE[run_id]["status"] = "RUNNING"
        result = run_advanced_backtest(payload)
        _JOB_STORE[run_id] = {"runId": run_id, "status": "COMPLETED", "result": result}
    except Exception as exc:
        _JOB_STORE[run_id] = {"runId": run_id, "status": "FAILED", "error": str(exc)}


@app.get("/api/v1/health")
@app.get("/api/health")
def health():
    return {"status": "ok", "engine": "py-quant-2.0.0", "deckApi": ["/api/deck/jobs", "/api/deck/render"]}


@app.get("/api/v1/indicators/catalog")
def indicators_catalog():
    return {"indicators": INDICATOR_DEFINITIONS}


@app.post("/api/v1/indicators/compute")
def indicators_compute(body: Dict[str, Any]):
    try:
        bars = body.get("bars") or []
        req_inds = body.get("indicators") or []
        return {
            "symbol": body.get("symbol", ""),
            "indicators": [compute_indicator(bars, item["code"], item.get("params")) for item in req_inds],
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/strategies/validate")
def validate_strategy(body: StrategyDslSchema):
    return validate_dsl_strategy(body.model_dump())


@app.post("/api/v1/backtest/run")
def run_backtest_v1(body: BacktestV1Request, background_tasks: BackgroundTasks, async_mode: bool = False):
    payload = body.model_dump()
    if async_mode:
        run_id = str(uuid.uuid4())
        _JOB_STORE[run_id] = {"runId": run_id, "status": "QUEUED"}
        background_tasks.add_task(_execute_backtest_job, run_id, payload)
        return {"runId": run_id, "status": "QUEUED"}
    try:
        return run_advanced_backtest(payload)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/v1/backtest/{run_id}")
def get_backtest_v1(run_id: str):
    if run_id not in _JOB_STORE:
        raise HTTPException(status_code=404, detail="Backtest run not found")
    return _JOB_STORE[run_id]


@app.post("/api/v1/optimization/run")
def run_opt_v1(body: OptimizationRequest):
    try:
        return run_optimization(body.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/walk-forward/run")
def run_wf_v1(body: WalkForwardRequest):
    try:
        return run_walk_forward_analysis(body.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v1/monte-carlo/run")
def run_mc_v1(body: MonteCarloRequest):
    try:
        return run_monte_carlo_analysis(body.model_dump())
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# ---------------------------------------------------------------------------
# Universal Deck Intelligence Engine (hire-your-mck integration)
# ---------------------------------------------------------------------------
import datetime as _dt
import json as _json
import subprocess as _subprocess
import tempfile as _tempfile
from pathlib import Path as _Path
from fastapi.responses import FileResponse as _FileResponse, JSONResponse as _JSONResponse, Response as _Response

_BACKEND_DIR = _Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))
from deck_convert import convert_wealthrio_spec, parse_check_output

_DECK_JOB_STORE: Dict[str, Dict[str, Any]] = {}
_DECK_DIR = _Path(os.getenv("WEALTHRIO_DECK_DIR", str(_Path.cwd() / "release" / "deck-jobs")))
_DECK_DIR.mkdir(parents=True, exist_ok=True)
_DECK_PPTX_MEDIA = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
_DECK_XLSX_MEDIA = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _safe_name(name: str) -> str:
    return "".join(ch for ch in str(name or "wealthrio-deck") if ch.isalnum() or ch in ("-", "_", ".")).strip("._") or "wealthrio-deck"


def _run_hire_cli(args: List[str], timeout: int) -> _subprocess.CompletedProcess:
    """Run the installed hire-your-mck CLI in the same interpreter as this backend."""
    cmd = [sys.executable, "-m", "hire_your_mck.cli", *args]
    return _subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)


def _render_bundle(spec: Dict[str, Any], filename_base: str, out_dir: _Path, save_dir: _Path) -> Dict[str, Any]:
    """Convert -> save -> check -> render -> return artifact paths + QA report. Raises on hard failure."""
    hire_spec, notes = convert_wealthrio_spec(spec)
    out_dir.mkdir(parents=True, exist_ok=True)
    save_dir.mkdir(parents=True, exist_ok=True)
    hire_path = save_dir / f"{filename_base}.storyline.json"
    orig_path = save_dir / f"{filename_base}.wealthrio.json"
    hire_path.write_text(_json.dumps(hire_spec, ensure_ascii=False, indent=2), encoding="utf-8")
    orig_path.write_text(_json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")

    check = _run_hire_cli(["check", str(hire_path)], timeout=120)
    check_log = (check.stdout or "") + ("\n" + check.stderr if check.stderr else "")
    qa = parse_check_output(check.stdout or "")
    qa["returnCode"] = check.returncode
    qa["notes"] = notes

    result: Dict[str, Any] = {
        "specPath": str(hire_path),
        "originalSpecPath": str(orig_path),
        "qa": qa,
        "check": check_log[-4000:],
        "pptxPath": None,
        "xlsxPath": None,
        "renderLog": "",
    }
    if not qa.get("schemaValid", True):
        result["blocked"] = "hire-your-mck schema validation failed; render blocked."
        return result

    theme = str((hire_spec.get("meta") or {}).get("theme") or "navy")
    render = _run_hire_cli(["render", str(hire_path), "--out", str(out_dir), "--theme", theme], timeout=300)
    render_log = (render.stdout or "") + ("\n" + render.stderr if render.stderr else "")
    result["renderLog"] = render_log[-4000:]
    result["renderReturnCode"] = render.returncode
    pptx_files = sorted(out_dir.glob("*.pptx"))
    xlsx_files = sorted(out_dir.glob("*.xlsx"))
    if render.returncode == 0 and pptx_files:
        result["pptxPath"] = str(pptx_files[0])
        result["xlsxPath"] = str(xlsx_files[0]) if xlsx_files else None
    else:
        result["error"] = render_log[-2000:] or "hire-your-mck render produced no PPTX"
    return result


def _run_deck_job(job_id: str, spec: Dict[str, Any], filename_base: str, strict_qa: bool) -> None:
    job = _DECK_JOB_STORE[job_id]
    job["status"] = "rendering"
    try:
        job_dir = _DECK_DIR / job_id
        bundle = _render_bundle(spec, filename_base, job_dir / "out", job_dir)
        job.update({k: v for k, v in bundle.items() if k != "error"})
        if bundle.get("blocked"):
            job["status"] = "failed"
            job["error"] = bundle["blocked"]
            return
        if strict_qa and (bundle.get("qa") or {}).get("failCount"):
            job["status"] = "failed"
            job["error"] = f"QA gate failed ({bundle['qa']['failCount']} check failure(s)); render skipped because strictQa=true."
            return
        if bundle.get("error") or not bundle.get("pptxPath"):
            job["status"] = "failed"
            job["error"] = bundle.get("error") or "Deck render failed"
            return
        job["status"] = "completed"
        job["message"] = "Deck rendered" + ("" if (bundle.get("qa") or {}).get("passed") else " (QA warnings/failures reported)")
    except Exception as exc:
        job["status"] = "failed"
        job["error"] = str(exc)[-4000:]


@app.post("/api/deck/jobs")
def create_deck_job(body: Dict[str, Any], background_tasks: BackgroundTasks):
    spec = body.get("spec")
    if not isinstance(spec, dict):
        raise HTTPException(status_code=400, detail="spec object is required")
    filename_base = _safe_name(body.get("filenameBase") or "wealthrio-deck")
    strict_qa = bool(body.get("strictQa", False))
    job_id = str(uuid.uuid4())
    _DECK_JOB_STORE[job_id] = {
        "jobId": job_id,
        "status": "queued",
        "filenameBase": filename_base,
        "strictQa": strict_qa,
        "createdAt": _dt.datetime.now().isoformat(),
    }
    background_tasks.add_task(_run_deck_job, job_id, spec, filename_base, strict_qa)
    return {"jobId": job_id, "status": "queued"}


@app.get("/api/deck/jobs/{job_id}")
def get_deck_job(job_id: str):
    job = _DECK_JOB_STORE.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Deck job not found")
    return job


@app.get("/api/deck/jobs/{job_id}/download")
def download_deck_job(job_id: str, type: str = "pptx"):
    job = _DECK_JOB_STORE.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Deck job not found")
    type = (type or "pptx").lower()
    if type == "qa":
        return _JSONResponse(content={
            "jobId": job_id,
            "status": job.get("status"),
            "qa": job.get("qa"),
            "check": job.get("check"),
            "renderLog": job.get("renderLog"),
        })
    if job.get("status") != "completed":
        raise HTTPException(status_code=409, detail=f"Job status is {job.get('status')}")
    path_key = {"pptx": "pptxPath", "xlsx": "xlsxPath", "json": "specPath", "original": "originalSpecPath"}.get(type)
    if not path_key:
        raise HTTPException(status_code=400, detail="type must be pptx, xlsx, json, original or qa")
    file_path = job.get(path_key)
    if not file_path or not _Path(file_path).exists():
        raise HTTPException(status_code=404, detail=f"{type} not available")
    media = _DECK_PPTX_MEDIA if type == "pptx" else _DECK_XLSX_MEDIA if type == "xlsx" else "application/json"
    return _FileResponse(file_path, media_type=media, filename=_Path(file_path).name)


@app.post("/api/deck/render")
def render_deck(body: Dict[str, Any]):
    spec = body.get("spec")
    if not isinstance(spec, dict):
        raise HTTPException(status_code=400, detail="spec object is required")
    filename_base = _safe_name(body.get("filenameBase") or "wealthrio-deck")
    with _tempfile.TemporaryDirectory(prefix="wealthrio-deck-") as td:
        td_path = _Path(td)
        bundle = _render_bundle(spec, filename_base, td_path / "out", td_path)
        if bundle.get("blocked"):
            raise HTTPException(status_code=422, detail={"message": bundle["blocked"], "qa": bundle.get("qa"), "check": bundle.get("check")})
        pptx_path = bundle.get("pptxPath")
        if not pptx_path:
            raise HTTPException(status_code=500, detail={"message": "Render failed", "qa": bundle.get("qa"), "check": bundle.get("check"), "render": bundle.get("renderLog")})
        data = _Path(pptx_path).read_bytes()
    qa_status = str((bundle.get("qa") or {}).get("status") or "unknown")
    return _Response(
        content=data,
        media_type=_DECK_PPTX_MEDIA,
        headers={
            "Content-Disposition": f'attachment; filename="{filename_base}.pptx"',
            "X-Deck-QA-Status": qa_status,
        },
    )
