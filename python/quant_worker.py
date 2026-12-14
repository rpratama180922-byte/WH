#!/usr/bin/env python3
"""
WealthRio Quant Worker — persistent, pre-warmed Python engine for the Node/Express bridge.

Why this exists
---------------
Before this worker, every `/api/quant|lphysics|smart-money` request spawned a brand new
Python interpreter and re-imported the whole quant stack (``quant_cli`` pulls in
``engine_v2``, ``analytics_v2``, ``indicators``, ``physics_surge_engine``,
``smart_money_lab``, ``backtester`` ...). Interpreter start-up + imports alone cost
~0.3–1.0 s per call on Windows, dwarfing the actual analysis time.

This module keeps one interpreter alive, imports the engines once, and serves many
requests over a JSON-lines protocol (one JSON object per line, UTF-8):

    stdin  <- {"id": 1, "entry": "quant_cli", "action": "indicators_catalog", "payload": {}}
    stdout -> {"id": 1, "ok": true, "result": {...}}
    stdout -> {"id": 1, "ok": false, "error": "...", "errorType": "ValueError"}

Supported entries
-----------------
- ``quant_cli``  : same contract as ``quant_cli.py`` (``action`` + ``payload``).
- ``backtester`` : same contract as ``backtester.py`` (payload is the backtest request).

Built-in actions (any entry)
----------------------------
- ``__ping__``           -> ``{"pong": true, "pid": ..., "uptimeMs": ...}``
- ``__probe_modules__``  -> ``{"missing": [...]}`` for ``payload.modules``

The process is intentionally single-threaded: Node keeps a small pool of workers instead
of relying on intra-process concurrency. All writes to stdout are protocol-only; anything
printed by the engines is redirected to stderr so the frame cannot be corrupted.
"""

from __future__ import annotations

import importlib
import json
import os
import sys
import time
import traceback
from typing import Any, Callable, Dict, List

STARTED_AT = time.monotonic()

_PRELOAD = ("quant_cli",)
_ENTRY_CACHE: Dict[str, Any] = {}
_VALID_ENTRIES = ("quant_cli", "backtester")

_protocol_out = sys.stdout.buffer


def _write_frame(payload: Dict[str, Any]) -> None:
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    _protocol_out.write(data + b"\n")
    _protocol_out.flush()


def _load_entry(entry: str) -> Any:
    cached = _ENTRY_CACHE.get(entry)
    if cached is not None:
        return cached
    if entry == "quant_cli":
        module = importlib.import_module("quant_cli")
    elif entry == "backtester":
        module = importlib.import_module("backtester")
    else:
        raise ValueError(f"Unknown worker entry: {entry}")
    _ENTRY_CACHE[entry] = module
    return module


def _run_entry(entry: str, action: str, payload: Dict[str, Any]) -> Any:
    module = _load_entry(entry)
    if entry == "quant_cli":
        return module.dispatch(action, payload)
    if entry == "backtester":
        runner: Callable[[Dict[str, Any]], Any] = module.run_backtest
        return runner(payload)
    raise ValueError(f"Unknown worker entry: {entry}")


def _probe_modules(modules: List[str]) -> Dict[str, Any]:
    missing: List[str] = []
    for name in modules:
        try:
            importlib.import_module(name)
        except Exception as exc:  # noqa: BLE001 - surfaced to the Node health check
            missing.append(f"{name}: {exc}")
    return {"missing": missing}


def _handle(request: Dict[str, Any]) -> Dict[str, Any]:
    action = str(request.get("action") or "").strip()
    payload = request.get("payload")
    if not isinstance(payload, dict):
        payload = {} if payload is None else {"value": payload}

    if action == "__ping__":
        return {
            "pong": True,
            "pid": os.getpid(),
            "uptimeMs": round((time.monotonic() - STARTED_AT) * 1000),
        }
    if action == "__probe_modules__":
        modules = payload.get("modules")
        names = [str(m) for m in modules] if isinstance(modules, list) else []
        return _probe_modules(names)

    entry = str(request.get("entry") or "quant_cli").strip().lower()
    if entry not in _VALID_ENTRIES:
        raise ValueError(f"Unknown worker entry: {entry}")
    if entry == "quant_cli" and not action:
        raise ValueError("Worker request is missing an action.")
    return _run_entry(entry, action, payload)


def main() -> None:
    # Warm the shared engine stack once; the first real request then costs compute only.
    preload_ms = 0.0
    preload_error = None
    started = time.monotonic()
    try:
        for name in _PRELOAD:
            _load_entry(name)
    except Exception as exc:  # noqa: BLE001 - reported to Node, which may fall back
        preload_error = f"{type(exc).__name__}: {exc}"
    preload_ms = round((time.monotonic() - started) * 1000, 1)

    _write_frame(
        {
            "ready": True,
            "pid": os.getpid(),
            "pythonVersion": sys.version.split()[0],
            "preloadMs": preload_ms,
            "preloadError": preload_error,
        }
    )

    stdin = sys.stdin.buffer
    while True:
        raw = stdin.readline()
        if not raw:
            break
        line = raw.decode("utf-8", errors="replace").strip()
        if not line:
            continue

        request: Dict[str, Any] = {}
        request_id = None
        try:
            request = json.loads(line)
            if not isinstance(request, dict):
                raise ValueError("Worker request must be a JSON object.")
            request_id = request.get("id")
            # Keep the protocol channel clean even if an engine prints debugging output.
            original_stdout = sys.stdout
            sys.stdout = sys.stderr
            try:
                result = _handle(request)
            finally:
                sys.stdout = original_stdout
            _write_frame({"id": request_id, "ok": True, "result": result})
        except Exception as exc:  # noqa: BLE001 - every failure is a structured frame
            _write_frame(
                {
                    "id": request_id,
                    "ok": False,
                    "error": str(exc) or type(exc).__name__,
                    "errorType": type(exc).__name__,
                    "traceback": traceback.format_exc()[-1200:],
                }
            )


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
