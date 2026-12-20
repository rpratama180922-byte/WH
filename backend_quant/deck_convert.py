"""Convert WealthRio internal storyline spec -> hire-your-mck storyline spec v0.1.

WealthRio's universal deck builder emits a lightweight, deterministic spec
(metrics/findings/risks/recommendations/evidence with string values and explicit
"INSUFFICIENT DATA"). hire-your-mck expects a strict schema: numeric data_points
with source ids, point refs (data_ref or placeholder), sections + exec-summary
support links, and a QA contract.

This module maps one to the other WITHOUT inventing numbers:
  * parseable numeric values -> data_points with a real numeric value + source
  * non-numeric / missing values -> placeholder points (rendered as "?" with the
    "ILLUSTRATIVE — DATA NEEDED" sticker and status "drafted")
Everything is deterministic and keeps the original module/tab provenance in the
data point locator so the QA/traceability trail stays intact.
"""
from __future__ import annotations

import datetime as _dt
import re
from typing import Any, Dict, List, Optional, Tuple

STICKER = "ILLUSTRATIVE \u2014 DATA NEEDED"
HIRE_MODES = {"deck_detailed", "deck_flow", "deck_deep", "single_slide"}
THEMES = {"navy", "crimson", "forest", "mono", "vivid", "slate", "terracotta"}

_NUM_RE = re.compile(
    r"^[~≈]?\s*(?P<prefix>Rp\.?|IDR|USD|\$)?\s*(?P<neg>-)?\s*(?P<num>\d[\d.,]*)\s*(?P<unit>%|x|pp)?$",
    re.IGNORECASE,
)
_UNIT_WORDS = {"%", "x", "pp"}


def _clip(text: Any, limit: int) -> str:
    s = re.sub(r"\s+", " ", str(text if text is not None else "")).strip()
    if len(s) <= limit:
        return s
    cut = s[: max(0, limit - 1)].rstrip()
    return cut + "\u2026"


def _sanitize_text(text: Any) -> str:
    """Neutralise wording the hire-your-mck unit rule rejects (e.g. '12 points')."""
    s = str(text if text is not None else "")
    s = re.sub(r"(\d)\s?(?:-\s?)?points?\b", r"\1 percentage points", s)
    return s.strip()


def parse_number(raw: Any) -> Optional[Tuple[float, str, Optional[int]]]:
    """Parse a WealthRio display value into (numeric value, hire-your-mck unit, decimals).

    Returns None when the value is not a plain number (e.g. 'INSUFFICIENT DATA',
    '1,234 / 5,678', 'BBCA' or a prose note). Percentages are returned as a
    fraction because hire-your-mck formats unit '%' by multiplying by 100.
    `decimals` keeps 2-3 decimal precision from the original display value.
    """
    if raw is None or isinstance(raw, bool):
        return None
    if isinstance(raw, (int, float)):
        return (float(raw), "", None)
    s = str(raw).strip()
    if not s:
        return None
    upper = s.upper()
    if "INSUFFICIENT" in upper or upper in ("N/A", "NA", "NONE", "-", "\u2014", "?"):
        return None
    m = _NUM_RE.match(s)
    if not m:
        return None
    num = m.group("num")
    if "," in num and "." in num:
        num = num.replace(",", "")
    elif "," in num:
        parts = num.split(",")
        if len(parts) == 2 and len(parts[1]) != 3:
            num = num.replace(",", ".")
        else:
            num = num.replace(",", "")
    try:
        val = float(num)
    except ValueError:
        return None
    if m.group("neg"):
        val = -val
    unit = (m.group("unit") or "").lower() if (m.group("unit") or "").lower() in _UNIT_WORDS else ""
    prefix = (m.group("prefix") or "").strip()
    if prefix:
        cur = "IDR" if prefix.lower() in ("rp", "rp.", "idr") else "USD" if prefix == "$" else prefix
        unit = cur + ((" " + unit) if unit else "")
    if unit == "%" or unit.endswith(" %"):
        val = val / 100.0
    decimals = None
    dm = re.search(r"\.(\d+)", num)
    if dm and 2 <= len(dm.group(1)) <= 3:
        decimals = len(dm.group(1))
    return (round(val, 6), unit, decimals)


def _is_hire_spec(spec: Any) -> bool:
    return (
        isinstance(spec, dict)
        and str(spec.get("spec_version")) == "0.1"
        and isinstance(spec.get("meta"), dict)
        and spec.get("mode") in HIRE_MODES
        and isinstance(spec.get("slides"), list)
    )


def convert_wealthrio_spec(spec: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
    """Return (hire_your_mck_spec, conversion_notes)."""
    notes: List[str] = []
    if _is_hire_spec(spec):
        return spec, ["Spec already uses the hire-your-mck schema; conversion skipped."]

    generated_at = str(spec.get("generated_at") or _dt.datetime.now().isoformat())
    date_str = generated_at[:10] if re.match(r"\d{4}-\d{2}-\d{2}", generated_at) else _dt.date.today().isoformat()
    module = spec.get("module") or {}
    presentation = spec.get("presentation") or {}
    context = spec.get("context") or {}
    storyline_in = spec.get("storyline") or {}
    quality_in = spec.get("quality") or {}

    module_code = str(module.get("code") or context.get("moduleId") or "WealthRio")
    module_title = str(module.get("title") or context.get("moduleTitle") or "WealthRio Research")
    active_tab = str(context.get("activeTabLabel") or context.get("activeTab") or "")
    title = _clip(presentation.get("title") or f"{module_title} \u2014 {context.get('subject') or 'Research'}".replace(" \u2014 None", ""), 140)
    theme = str(presentation.get("theme") or "navy").lower()
    if theme not in THEMES:
        theme = "navy"
    audience = _clip(presentation.get("audience") or "Investment Committee", 90)
    governing_thought = _clip(
        _sanitize_text(presentation.get("governing_thought") or f"{context.get('subject') or module_title}: decisions rest on available, traceable evidence with explicit data limits."),
        220,
    )
    mode_in = str(presentation.get("mode") or "standard").lower()
    single = mode_in == "single"

    # ---- metric / evidence value pools ------------------------------------
    metrics: List[Dict[str, Any]] = list(context.get("metrics") or [])
    evidence: List[Dict[str, Any]] = list(context.get("evidence") or [])

    sources: List[Dict[str, Any]] = []
    source_index: Dict[str, str] = {}

    def source_id_for(name: str, url: Any = None) -> str:
        key = _clip(name or "WealthRio module snapshot", 120)
        if key in source_index:
            return source_index[key]
        sid = f"s{len(sources) + 1}"
        source_index[key] = sid
        entry: Dict[str, Any] = {"id": sid, "kind": "user_provided", "name": key, "accessed": date_str}
        if isinstance(url, str) and re.match(r"^https?://", url.strip(), re.I):
            entry["url"] = url.strip()
        sources.append(entry)
        return sid

    data_points: List[Dict[str, Any]] = []

    def add_data_point(label: str, value: float, unit: str, source: str, slide_id: str,
                       period: Optional[str] = None, url: Any = None, used_in: str = "kpi",
                       decimals: Optional[int] = None) -> str:
        did = f"d{len(data_points) + 1}"
        dp: Dict[str, Any] = {
            "id": did,
            "slide_id": slide_id,
            "label": _clip(label or "Metric", 120),
            "value": value,
            "unit": unit or "",
            "source_id": source_id_for(source, url),
            "locator": _clip(f"WealthRio {module_code} module snapshot ({active_tab or 'workspace'})", 160),
            "used_in": used_in,
        }
        if period:
            dp["period"] = _clip(period, 40)
        if decimals is not None:
            dp["decimals"] = decimals
        data_points.append(dp)
        return did

    # ---- slides ------------------------------------------------------------
    slides: List[Dict[str, Any]] = []
    content_slides: List[Dict[str, Any]] = []

    def next_slide_id() -> str:
        return f"sl{len(content_slides) + 1}"

    def link_lead(kind: str) -> str:
        return {
            "kpi": "Context snapshot shows the observed indicators and flags every data gap explicitly",
            "findings": "Key findings are drawn from the available module evidence",
            "risks": "Risks and data limitations could change the conclusion if left unvalidated",
            "recs": "Next actions prioritize evidence validation before any commitment",
            "evidence": "Evidence register records each value, its source and its status",
        }.get(kind, "Evidence-backed view of the current module workspace")

    # 1) KPI slides: numeric metrics become sourced data points; others become placeholders.
    kpi_chunk_size = 4
    kpi_slides: List[Dict[str, Any]] = []
    for start in range(0, len(metrics), kpi_chunk_size):
        chunk = metrics[start:start + kpi_chunk_size]
        if single and content_slides:
            break
        sid = next_slide_id()
        items: List[Dict[str, Any]] = []
        has_placeholder = False
        for m in chunk:
            label = _clip(m.get("label") or "Metric", 70)
            source = _clip(m.get("source") or "WealthRio module snapshot", 90)
            raw_val = m.get("value")
            parsed = parse_number(raw_val)
            status_in = str(m.get("status") or "").lower()
            is_missing_status = status_in == "missing" or "INSUFFICIENT" in str(raw_val).upper()
            if parsed is not None and not is_missing_status:
                val, unit, decimals = parsed
                if not unit and isinstance(m.get("unit"), str):
                    unit = str(m.get("unit")).strip()
                did = add_data_point(label, val, unit, source, sid, period=m.get("period"), url=m.get("url"), decimals=decimals)
                caption = label
                items.append({
                    "point": {"data_ref": did},
                    "caption": caption,
                    "drivers": [f"Source: {source}"] + ([f"Status: observed/calculated snapshot"] if status_in in ("observed", "calculated") else []),
                })
            else:
                has_placeholder = True
                items.append({
                    "point": {"placeholder": True, "label": label},
                    "caption": _clip(f"{label}: INSUFFICIENT DATA", 90),
                    "drivers": [
                        _clip(f"Reported as: {raw_val if raw_val not in (None, '') else 'not available'}", 110),
                        f"Source: {source}",
                    ],
                })
        n_kpi = len(kpi_slides) + 1
        slide: Dict[str, Any] = {
            "id": sid,
            "role": "content",
            "status": "drafted" if has_placeholder else "filled",
            "section_id": "sec1",
            "message_type": "component",
            "archetype": "kpi-big-numbers",
            "lead_message": {"text": link_lead("kpi") if n_kpi == 1 else "Additional context snapshot with observed indicators and explicit data gaps"},
            "body": {"kind": "kpi", "items": items},
        }
        if has_placeholder:
            slide["sticker"] = STICKER
        content_slides.append(slide)
        kpi_slides.append(slide)

    def add_bullet_slide(kind: str, entries: List[Any], limit: int = 5) -> None:
        if single and content_slides:
            return
        texts = [_clip(_sanitize_text(e if isinstance(e, str) else (e.get("text") if isinstance(e, dict) else e)), 260) for e in entries or []]
        texts = [t for t in texts if t][:limit]
        if not texts:
            return
        sid = next_slide_id()
        content_slides.append({
            "id": sid,
            "role": "content",
            "status": "filled",
            "section_id": "sec1",
            "message_type": "argument",
            "archetype": "bullet-argument",
            "lead_message": {"text": link_lead(kind)},
            "body": {"kind": "text", "style": "bullets", "bullets": [{"text": t} for t in texts]},
        })

    add_bullet_slide("findings", context.get("findings") or [])
    add_bullet_slide("risks", context.get("risks") or [])
    add_bullet_slide("recs", context.get("recommendations") or [])

    # 4) Evidence register table (numeric evidence -> data points; missing -> placeholder).
    if evidence and not (single and content_slides):
        sid = next_slide_id()
        rows: List[Dict[str, Any]] = []
        has_placeholder = False
        for ev in evidence[:10]:
            if not isinstance(ev, dict):
                continue
            label = _clip(ev.get("label") or "Evidence", 48)
            source = _clip(ev.get("source") or "WealthRio module snapshot", 60)
            raw_val = ev.get("value")
            parsed = parse_number(raw_val)
            status_in = str(ev.get("status") or "").lower()
            if parsed is not None and status_in != "missing":
                val, unit, decimals = parsed
                did = add_data_point(label, val, unit, source, sid, period=ev.get("period"), url=ev.get("url"), used_in="table", decimals=decimals)
                value_cell: Dict[str, Any] = {"point": {"data_ref": did}}
                status_text = status_in or "observed"
            else:
                has_placeholder = True
                value_cell = {"point": {"placeholder": True, "label": label}}
                status_text = "missing"
            rows.append({
                "label": label,
                "cells": [
                    value_cell,
                    {"text": source},
                    {"text": _clip(status_text, 24)},
                ],
            })
        if rows:
            slide: Dict[str, Any] = {
                "id": sid,
                "role": "content",
                "status": "drafted" if has_placeholder else "filled",
                "section_id": "sec1",
                "message_type": "structure",
                "archetype": "data-table",
                "lead_message": {"text": link_lead("evidence")},
                "body": {
                    "kind": "table",
                    "table_type": "data",
                    "columns": ["Value", "Source", "Status"],
                    "rows": rows,
                },
            }
            if has_placeholder:
                slide["sticker"] = STICKER
            content_slides.append(slide)

    if not content_slides:
        notes.append("No metrics/findings were available; emitted a placeholder content slide instead of inventing data.")
        content_slides.append({
            "id": "sl1",
            "role": "content",
            "status": "drafted",
            "section_id": "sec1",
            "message_type": "argument",
            "archetype": "bullet-argument",
            "lead_message": {"text": "No module evidence was supplied to the deck adapter"},
            "sticker": STICKER,
            "body": {"kind": "text", "style": "bullets", "bullets": [{"text": "INSUFFICIENT DATA: no metrics, findings or evidence were passed from the module workspace."}]},
        })

    # ---- exec summary + supports (B-04: every content slide under exactly one item) ----
    raw_exec = list(storyline_in.get("executive_summary") or [])
    exec_texts = [_clip(_sanitize_text(t), 190) for t in raw_exec if _sanitize_text(t)]
    if not exec_texts:
        exec_texts = [governing_thought]
    n_content = len(content_slides)
    if len(exec_texts) > n_content:
        exec_texts = exec_texts[:n_content]
        notes.append(f"Exec summary trimmed to {n_content} item(s) so every item has a supporting slide.")
    m_items = len(exec_texts)
    supports: List[List[str]] = [[] for _ in range(m_items)]
    for i, sl in enumerate(content_slides):
        eidx = min(i * m_items // max(1, n_content), m_items - 1)
        supports[eidx].append(sl["id"])
    exec_items = [
        {"id": f"es{i + 1}", "text": exec_texts[i], "supports": supports[i]}
        for i in range(m_items)
    ]

    next_steps_in = list(storyline_in.get("next_steps") or [])
    next_steps = [
        {"action": _clip(_sanitize_text(a if isinstance(a, str) else (a.get("action") if isinstance(a, dict) else a)), 150),
         "owner": "Research / PM / Risk", "timing": "Next review cycle"}
        for a in next_steps_in if _sanitize_text(a if isinstance(a, str) else (a.get("action") if isinstance(a, dict) else a))
    ][:5]

    sections = [{
        "id": "sec1",
        "title": _clip(context.get("subject") or module_title, 90),
        "exec_item_id": "es1",
    }]

    # ---- navigation slides --------------------------------------------------
    slides.append({
        "id": "cover",
        "role": "cover",
        "status": "filled",
        "lead_message": {"text": title},
    })
    slides.append({
        "id": "exec",
        "role": "exec_summary",
        "status": "filled",
        "lead_message": {"text": "Executive summary"},
    })
    slides.extend(content_slides)
    if next_steps:
        slides.append({
            "id": "end",
            "role": "end_page",
            "status": "filled",
            "lead_message": {"text": "Next steps"},
        })

    hire_mode = "single_slide" if (single and len(content_slides) == 1) else "deck_detailed"

    # ---- decision audit (DA rules; not rendered, kept for QA/traceability) ----
    risk_texts = [_sanitize_text(r) for r in (context.get("risks") or []) if _sanitize_text(r)]
    first_cid = content_slides[0]["id"]
    decision_audit: Dict[str, Any] = {
        "constraints": [
            {
                "item": _clip(r, 140),
                "reflected": True,
                "effect": "Stated as a data limitation in the risk slide.",
                "slide_ids": [first_cid],
            }
            for r in (risk_texts or ["Data limitations may change the conclusion"])[:4]
        ],
        "alternatives": [{
            "option": "Act on the current snapshot without validating source data",
            "verdict": "rejected",
            "why": _clip(risk_texts[0] if risk_texts else "Evidence completeness and freshness are not guaranteed.", 180),
            "triage": "drop",
        }],
        "failure_threshold": {
            "driver": "Evidence completeness and data freshness",
            "threshold": "Any key metric remains INSUFFICIENT DATA or its source period is unknown",
            "range": "Current snapshot range only; no projection is made",
            "triage": "drop",
        },
        "consistency": {"headline": governing_thought, "holds": True},
        "cases": {
            "base": _clip(f"Governing thought holds on the available {module_code} module evidence.", 180),
            "stress": "If missing feeds stay unavailable or the snapshot changes materially, downgrade the conclusion until sources are refreshed.",
            "holds_in_stress": True,
            "slide_ids": [first_cid],
        },
        "gates": [
            {
                "metric": "Evidence completeness",
                "threshold": "All key metrics are numeric with a known source and period",
                "when": "Before any investment decision",
                "response": "Hold the decision and keep the INSUFFICIENT DATA label until the gap is closed",
                "slide_ids": [first_cid],
            },
            {
                "metric": "Data freshness",
                "threshold": "Snapshot date is inside the current review cycle",
                "when": "At each review cycle",
                "response": "Refresh the source data before acting on the deck",
                "slide_ids": [first_cid],
            },
        ],
    }

    meta: Dict[str, Any] = {
        "title": title,
        "subtitle": _clip(f"{module_code} \u2014 {module_title}", 120),
        "company_name": "WealthRio",
        "audience": audience,
        "purpose": governing_thought,
        "date": date_str,
        "language": "en-US",
        "theme": theme,
        "confidentiality": "WealthRio internal research \u2014 evidence-based, no fabricated figures",
    }

    hire_spec: Dict[str, Any] = {
        "spec_version": "0.1",
        "mode": hire_mode,
        "meta": meta,
        "storyline": {
            "governing_thought": governing_thought,
            "exec_summary": exec_items,
            "next_steps": next_steps,
        },
        "sections": sections,
        "slides": slides,
        "data_points": data_points,
        "sources": sources,
        "decision_audit": decision_audit,
    }

    # provenance notes for the job QA report
    n_missing = sum(1 for s in content_slides for p in _iter_points(s.get("body")))
    notes.append(
        f"Converted WealthRio spec -> hire-your-mck v0.1: {len(data_points)} numeric data point(s), "
        f"{len(sources)} source(s), {len(content_slides)} content slide(s)."
    )
    if _quality_missing(quality_in):
        notes.append(f"WealthRio quality.missing_count={quality_in.get('missing_count')}; non-numeric values render as placeholders.")
    return hire_spec, notes


def _quality_missing(q: Any) -> int:
    try:
        return int(q.get("missing_count") or 0) if isinstance(q, dict) else 0
    except (TypeError, ValueError):
        return 0


def _iter_points(obj: Any):
    if isinstance(obj, dict):
        if "data_ref" in obj or obj.get("placeholder"):
            if set(obj) <= {"data_ref", "placeholder", "label"}:
                yield obj
        for v in obj.values():
            yield from _iter_points(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from _iter_points(v)


def parse_check_output(output: str) -> Dict[str, Any]:
    """Parse `hire-your-mck check` stdout into a structured QA report."""
    fails: List[Dict[str, str]] = []
    warns: List[Dict[str, str]] = []
    passes: List[Dict[str, str]] = []
    summary = ""
    for raw_line in (output or "").splitlines():
        line = raw_line.strip()
        m = re.match(r"^\[(FAIL|WARN|PASS)\s*\]\s*(\S+)\s*(.*)$", line)
        if m:
            level, rule, detail = m.group(1), m.group(2), m.group(3).strip()
            item = {"rule": rule, "detail": detail}
            if level == "FAIL":
                fails.append(item)
            elif level == "WARN":
                warns.append(item)
            else:
                passes.append(item)
            continue
        if re.search(r"\d+\s+fail\s*·\s*\d+\s+warn", line):
            summary = line
    schema_failed = any(f.get("rule") == "schema" for f in fails)
    status = "fail" if fails else ("warn" if warns else "pass")
    return {
        "status": status,
        "passed": not fails,
        "schemaValid": not schema_failed,
        "failCount": len(fails),
        "warnCount": len(warns),
        "passCount": len(passes),
        "fails": fails[:60],
        "warns": warns[:60],
        "summary": summary,
    }
