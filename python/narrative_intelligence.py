"""Cross-module narrative intelligence over already-computed WealthRio results."""

from __future__ import annotations

import hashlib
import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

SCHEMA_VERSION = "narrative-intelligence.v1"
QUALITY_STATUSES = {"VERIFIED", "PARTIAL", "PROXY", "STALE", "UNAVAILABLE", "INVALID"}
MODES = {"SINGLE_MODULE_ANALYSIS", "MULTI_MODULE_ANALYSIS", "FULL_COMPANY_INTELLIGENCE"}
MODULES = (
    "EQUITY_RESEARCH",
    "FINANCIAL_STATEMENTS",
    "EARNINGS_QUALITY",
    "VALUATION",
    "QUANTITATIVE_RESEARCH",
    "SMART_MONEY",
    "MARKET_OPPORTUNITY",
    "PORTFOLIO_RISK",
    "MACRO_INTELLIGENCE",
)


def _stable_id(prefix: str, *parts: str) -> str:
    value = "|".join(parts)
    digest = hashlib.sha256(value.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}_{digest}"


def _string(value: Any) -> Optional[str]:
    if not isinstance(value, str) or not value.strip():
        return None
    return value.strip()


def _period(value: Any) -> Optional[Dict[str, str]]:
    if not isinstance(value, dict):
        return None
    start = _string(value.get("start"))
    end = _string(value.get("end"))
    if not start or not end or start > end:
        return None
    return {"start": start, "end": end}


def _normalize_finding(raw: Any, index: int) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        return {
            "id": f"invalid_{index}",
            "quality": "INVALID",
            "limitations": ["Finding must be an object."],
        }

    module = _string(raw.get("sourceModule"))
    metric = _string(raw.get("metric"))
    unit = _string(raw.get("unit"))
    period = _period(raw.get("period"))
    source = raw.get("source")
    if not isinstance(source, dict):
        source = {}
    record_id = _string(source.get("recordId"))
    analysis_id = _string(source.get("analysisId"))
    timestamp = _string(source.get("timestamp"))
    method = _string(source.get("method"))
    quality = _string(source.get("quality"))
    limitations: List[str] = []
    value = raw.get("value")
    text = _string(raw.get("text"))

    if module not in MODULES:
        limitations.append("Unknown or missing source module.")
    if not metric:
        limitations.append("Metric is missing.")
    if not unit:
        limitations.append("Unit is missing.")
    if not period:
        limitations.append("Period is missing or invalid.")
    if not record_id and not analysis_id:
        limitations.append("Source recordId or analysisId is missing.")
    if not timestamp:
        limitations.append("Upstream source timestamp is unavailable.")
        if quality == "VERIFIED":
            quality = "PARTIAL"
    if not method:
        limitations.append("Calculation or source methodology is missing.")
    if quality not in QUALITY_STATUSES:
        limitations.append("Source quality status is missing or invalid.")
        quality = "INVALID"
    if any(
        limitation in limitations
        for limitation in (
            "Unknown or missing source module.",
            "Metric is missing.",
            "Unit is missing.",
            "Period is missing or invalid.",
            "Source recordId or analysisId is missing.",
            "Calculation or source methodology is missing.",
        )
    ):
        quality = "INVALID"

    if value is not None and (isinstance(value, bool) or not isinstance(value, (int, float))):
        limitations.append("Metric value must be numeric or null; values are never coerced.")
        value = None
        quality = "INVALID"
    elif isinstance(value, (int, float)) and not math.isfinite(float(value)):
        limitations.append("Metric value must be finite.")
        value = None
        quality = "INVALID"
    if value is None and not text and quality not in {"UNAVAILABLE", "INVALID"}:
        limitations.append("Metric value is unavailable.")
        if quality != "INVALID":
            quality = "PARTIAL"

    calculation = raw.get("calculation")
    if calculation is not None and not isinstance(calculation, dict):
        limitations.append("Calculation metadata must be an object.")
        quality = "INVALID"

    finding_id = _string(raw.get("id")) or _stable_id(
        "finding", module or "", metric or "", record_id or analysis_id or "", str(period)
    )
    return {
        "id": finding_id,
        "sourceModule": module if module in MODULES else None,
        "metric": metric,
        "value": value,
        "text": text,
        "unit": unit,
        "currency": _string(raw.get("currency")),
        "period": period,
        "source": {
            "recordId": record_id,
            "analysisId": analysis_id,
            "timestamp": timestamp,
            "method": method,
            "quality": quality,
            "label": _string(source.get("label"))
            or f"{_MODULE_TITLES.get(module, 'Sumber analisis')} · {_period_label({'period': period})}",
        },
        "calculation": calculation,
        "quality": quality,
        "limitations": limitations,
    }


def _same_observation(left: Dict[str, Any], right: Dict[str, Any]) -> bool:
    return (
        left.get("period") == right.get("period")
        and left.get("unit") == right.get("unit")
        and left.get("currency") == right.get("currency")
        and left.get("value") is not None
        and right.get("value") is not None
        and left.get("quality") in {"VERIFIED", "PARTIAL"}
        and right.get("quality") in {"VERIFIED", "PARTIAL"}
    )


def _make_relationship(
    kind: str,
    left: Dict[str, Any],
    right: Dict[str, Any],
    method: str,
    interpretation: str,
    implication: str,
    metrics: Optional[Dict[str, Any]] = None,
    limitations: Optional[List[str]] = None,
) -> Dict[str, Any]:
    evidence_refs = [left["id"], right["id"]]
    return {
        "id": _stable_id("relation", kind, *sorted(evidence_refs)),
        "kind": kind,
        "primaryFindingId": left["id"],
        "supportingFindingIds": [right["id"]],
        "sourceModules": sorted({left.get("sourceModule"), right.get("sourceModule")}),
        "metrics": metrics or {
            left.get("metric", "unknown"): left.get("value"),
            right.get("metric", "unknown"): right.get("value"),
        },
        "method": method,
        "evidenceRefs": evidence_refs,
        "interpretation": interpretation,
        "implication": implication,
        "confidence": "MEDIUM",
        "limitations": limitations or [],
    }


def _make_series_relationship(
    kind: str,
    pairs: List[Tuple[Dict[str, Any], Dict[str, Any]]],
    method: str,
    label: str,
    implication: str,
    ratio_key: str,
    ratio_label: str,
) -> Dict[str, Any]:
    latest_left, latest_right = pairs[-1]
    observations = []
    evidence_refs: List[str] = []
    ratios = []
    for left, right in pairs:
        ratio = right["value"] / left["value"] if left["value"] else None
        if ratio is not None:
            ratios.append(ratio)
        observations.append(
            {
                "period": left["period"]["end"],
                "primary": left["value"],
                "supporting": right["value"],
                ratio_key: ratio,
            }
        )
        evidence_refs.extend([left["id"], right["id"]])
    return {
        "id": _stable_id("relation", kind, *sorted(evidence_refs)),
        "kind": kind,
        "primaryFindingId": latest_left["id"],
        "supportingFindingIds": [right["id"] for _, right in pairs],
        "sourceModules": sorted({left["sourceModule"] for left, _ in pairs} | {right["sourceModule"] for _, right in pairs}),
        "metrics": {
            "observations": observations,
            "latestPeriod": latest_left["period"]["end"],
            ratio_key: ratios[-1] if ratios else None,
        },
        "method": method,
        "evidenceRefs": list(dict.fromkeys(evidence_refs)),
        "interpretation": (
            f"{label} dibandingkan pada {len(pairs)} periode yang sebanding; "
            f"rasio {ratio_label} terakhir {ratios[-1]:.2f}." if ratios else
            f"{label} dibandingkan pada {len(pairs)} periode yang sebanding."
        ),
        "implication": implication,
        "confidence": "MEDIUM",
        "limitations": [
            "Perbandingan deskriptif; tidak menunjukkan hubungan sebab-akibat.",
            "Hanya periode dengan unit, mata uang, dan periode yang sebanding yang disertakan.",
        ],
    }


def _find_relations(findings: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    usable = [finding for finding in findings if finding.get("value") is not None]
    relations: List[Dict[str, Any]] = []
    by_metric: Dict[str, List[Dict[str, Any]]] = {}
    for finding in usable:
        by_metric.setdefault(str(finding.get("metric", "")).lower(), []).append(finding)

    def matching_pairs(
        primary_metric: str, supporting_metric: str
    ) -> List[Tuple[Dict[str, Any], Dict[str, Any]]]:
        supporting_by_period = {
            item["period"]["end"]: item
            for item in by_metric.get(supporting_metric, [])
            if item.get("currency") and item.get("period")
        }
        pairs = []
        for primary in by_metric.get(primary_metric, []):
            supporting = supporting_by_period.get(primary.get("period", {}).get("end"))
            if supporting and _same_observation(primary, supporting) and primary.get("currency"):
                if primary.get("value") != 0:
                    pairs.append((primary, supporting))
        return sorted(pairs, key=lambda pair: pair[0]["period"]["end"])

    revenue_cash_pairs = matching_pairs("revenue", "operating_cash_flow")
    if revenue_cash_pairs:
        relations.append(
            _make_series_relationship(
                "REVENUE_CASH_FLOW",
                revenue_cash_pairs,
                "Operating cash flow divided by revenue for each matched period; source currency and units must match.",
                "Pendapatan dan arus kas operasi",
                "Gunakan konversi kas sebagai konteks kualitas pendapatan; rasio historis bukan proyeksi.",
                "ocfToRevenue",
                "arus kas operasi terhadap pendapatan",
            )
        )

    earnings_cash_pairs = matching_pairs("net_income", "operating_cash_flow")
    if earnings_cash_pairs:
        relations.append(
            _make_series_relationship(
                "EARNINGS_CASH_CONVERSION",
                earnings_cash_pairs,
                "Operating cash flow divided by net income for each matched period; source currency and units must match.",
                "Laba bersih dan arus kas operasi",
                "Evaluasi bersama akrual, item non-berulang, dan tren beberapa periode; rasio saja tidak mengukur keberlanjutan laba.",
                "ocfToNetIncome",
                "arus kas operasi terhadap laba bersih",
            )
        )

    for price in by_metric.get("current_price", []):
        for fair_value in by_metric.get("intrinsic_value_per_share", []):
            if not _same_observation(price, fair_value):
                continue
            if price["value"] == 0:
                continue
            relations.append(
                _make_relationship(
                    "PRICE_VALUATION",
                    price,
                    fair_value,
                    "Compares existing market price and supplied intrinsic value; no valuation model is rerun.",
                    "The supplied valuation output differs from the observed market price.",
                    "Review model assumptions, valuation date, and sensitivity before drawing an investment conclusion.",
                    {"marketPrice": price["value"], "intrinsicValuePerShare": fair_value["value"]},
                    ["This engine reuses supplied valuation results and does not validate the underlying model."],
                )
            )

    # Compare directional changes only where both metrics contain two comparable observations.
    for first, second in (
        ("revenue", "net_income"),
        ("revenue", "operating_cash_flow"),
    ):
        left_rows = sorted(by_metric.get(first, []), key=lambda row: row["period"]["end"])
        right_rows = sorted(by_metric.get(second, []), key=lambda row: row["period"]["end"])
        if len(left_rows) < 2 or len(right_rows) < 2:
            continue
        left_prior, left_latest = left_rows[-2:]
        right_prior, right_latest = right_rows[-2:]
        if not (
            left_prior.get("unit") == left_latest.get("unit")
            and right_prior.get("unit") == right_latest.get("unit")
            and left_prior.get("currency") == left_latest.get("currency")
            and right_prior.get("currency") == right_latest.get("currency")
            and left_prior["period"]["end"] == right_prior["period"]["end"]
            and left_latest["period"]["end"] == right_latest["period"]["end"]
        ):
            continue
        left_delta = left_latest["value"] - left_prior["value"]
        right_delta = right_latest["value"] - right_prior["value"]
        if left_delta * right_delta < 0:
            relations.append(
                _make_relationship(
                    "CONTRARY_TREND",
                    left_latest,
                    right_latest,
                    "Compares absolute changes across the two latest matching periods.",
                    f"{first} and {second} moved in opposite directions over comparable periods.",
                    "Investigate the difference in the underlying records and accounting drivers; direction alone is not causal evidence.",
                    {first: left_delta, second: right_delta},
                    ["Only the two latest matched periods are compared.", "Absolute changes may differ in economic scale."],
                )
            )
    return relations


def _validate_request(payload: Any) -> Tuple[Dict[str, Any], List[str]]:
    if not isinstance(payload, dict):
        raise ValueError("Narrative request must be a JSON object.")
    issuer = payload.get("issuer")
    if not isinstance(issuer, dict):
        raise ValueError("Narrative request requires an issuer object.")
    symbol = _string(issuer.get("symbol"))
    name = _string(issuer.get("name"))
    if not symbol or not name:
        raise ValueError("Issuer symbol and name are required.")
    mode = _string(payload.get("mode"))
    if mode not in MODES:
        raise ValueError(f"Unsupported narrative mode: {mode or 'missing'}.")
    selected = payload.get("selectedModules")
    if not isinstance(selected, list) or not all(item in MODULES for item in selected):
        raise ValueError("selectedModules must contain known source module names.")
    if mode == "SINGLE_MODULE_ANALYSIS" and len(selected) != 1:
        raise ValueError("Single-module analysis requires exactly one selected module.")
    if mode == "MULTI_MODULE_ANALYSIS" and len(selected) < 2:
        raise ValueError("Multi-module analysis requires at least two selected modules.")
    if mode == "FULL_COMPANY_INTELLIGENCE" and selected:
        raise ValueError("Full-company mode discovers relevant modules from available findings.")
    raw_findings = payload.get("findings")
    if not isinstance(raw_findings, list):
        raise ValueError("Narrative request requires a findings array.")
    findings = [_normalize_finding(item, index) for index, item in enumerate(raw_findings)]
    invalids = [f["id"] for f in findings if f.get("quality") == "INVALID"]
    return {
        "issuer": {"symbol": symbol.upper(), "name": name},
        "mode": mode,
        "selectedModules": selected,
        "period": _period(payload.get("period")),
        "findings": findings,
    }, invalids


_MODULE_TITLES = {
    "EQUITY_RESEARCH": "Profil & bisnis",
    "FINANCIAL_STATEMENTS": "Kinerja keuangan",
    "EARNINGS_QUALITY": "Kualitas laba",
    "VALUATION": "Perspektif valuasi",
    "QUANTITATIVE_RESEARCH": "Sinyal kuantitatif",
    "SMART_MONEY": "Aktivitas pelaku pasar",
    "MARKET_OPPORTUNITY": "Peluang pasar",
    "PORTFOLIO_RISK": "Risiko portofolio",
    "MACRO_INTELLIGENCE": "Konteks makro",
}

_METRIC_TITLES = {
    "revenue": "Pendapatan",
    "net_income": "Laba bersih",
    "operating_cash_flow": "Arus kas operasi",
    "current_price": "Harga pasar",
    "intrinsic_value_per_share": "Nilai intrinsik per saham",
    "margin_of_safety_pct": "Margin of safety",
    "roe_pct": "ROE",
    "issuer_portfolio_weight_pct": "Bobot emiten dalam portofolio",
    "beneish_m_score_verdict": "Beneish M-Score",
    "sloan_accrual_verdict": "Sloan Accrual",
    "issuer_profile": "Profil emiten",
    "business_model": "Model bisnis",
}


def _format_number(value: float) -> str:
    rendered = f"{value:,.2f}".rstrip("0").rstrip(".")
    return rendered.replace(",", "\0").replace(".", ",").replace("\0", ".")


def _period_label(finding: Dict[str, Any]) -> str:
    period = finding.get("period") or {}
    start = period.get("start", "")
    end = period.get("end", "")
    if start[:4] == end[:4] and start[:4]:
        return f"FY{end[:4]}"
    if start and end:
        return f"periode {start}–{end}"
    return "periode tidak tercatat"


def _finding_sentence(finding: Dict[str, Any]) -> str:
    metric = finding.get("metric") or "Indikator"
    title = _METRIC_TITLES.get(metric, metric.replace("_", " ").capitalize())
    if finding.get("text"):
        return f"{title}: {finding['text']}"
    value = finding.get("value")
    if value is None:
        return f"{title}: data belum tersedia."
    number = _format_number(float(value))
    unit = finding.get("unit") or ""
    if unit == "reported_IDR_amount":
        rendered_value = f"Rp {number} (satuan sumber; skala pelaporan tidak tersedia)"
    elif unit == "IDR bn":
        rendered_value = f"Rp {number} miliar"
    elif unit in {"percent", "%"}:
        rendered_value = f"{number}%"
    elif unit == "IDR/share":
        rendered_value = f"Rp {number} per saham"
    elif unit == "text":
        rendered_value = number
    else:
        rendered_value = f"{number} {unit}".strip()
    return f"{title}: {rendered_value} ({_period_label(finding)})."


def _finding_series_sentence(findings: List[Dict[str, Any]]) -> str:
    ordered = sorted(findings, key=lambda item: (item.get("period") or {}).get("end", ""))
    first, latest = ordered[0], ordered[-1]
    distinct_periods = {
        (item.get("period") or {}).get("end")
        for item in ordered
    }
    if len(distinct_periods) < 2:
        return _finding_sentence(latest)
    title = _METRIC_TITLES.get(
        latest.get("metric") or "",
        (latest.get("metric") or "Indikator").replace("_", " ").capitalize(),
    )
    first_sentence = _finding_sentence(first).removesuffix(".")
    latest_sentence = _finding_sentence(latest).removesuffix(".")
    first_value = first_sentence.split(": ", 1)[-1].rsplit(" (", 1)[0]
    latest_value = latest_sentence.split(": ", 1)[-1].rsplit(" (", 1)[0]
    first_period = _period_label(first)
    latest_period = _period_label(latest)
    return (
        f"{title} tercatat {first_value} pada {first_period} dan "
        f"{latest_value} pada {latest_period}; data mencakup "
        f"{len(distinct_periods)} periode laporan."
    )


def _story_claim(text: str, refs: List[str], quality: str = "PARTIAL") -> Dict[str, Any]:
    return {"text": text, "evidenceRefs": list(dict.fromkeys(refs)), "quality": quality}


def _build_story(
    issuer: Dict[str, str],
    findings: List[Dict[str, Any]],
    relations: List[Dict[str, Any]],
    missing_modules: List[str],
) -> Dict[str, Any]:
    by_module: Dict[str, List[Dict[str, Any]]] = {}
    for finding in findings:
        module = finding.get("sourceModule")
        if module:
            by_module.setdefault(module, []).append(finding)

    chapters = []
    overview_facts: List[Dict[str, Any]] = []
    for module, module_findings in by_module.items():
        module_findings = sorted(
            module_findings,
            key=lambda item: (
                (item.get("period") or {}).get("end", ""),
                item.get("metric") or "",
            ),
        )
        findings_by_metric: Dict[Tuple[str, str, str], List[Dict[str, Any]]] = {}
        for item in module_findings:
            if item.get("value") is not None or item.get("text"):
                group_key = (
                    item.get("metric") or "unknown",
                    item.get("unit") or "",
                    item.get("currency") or "",
                )
                findings_by_metric.setdefault(group_key, []).append(item)
        fact_claims = []
        for metric_findings in sorted(
            findings_by_metric.values(),
            key=lambda items: max((item.get("period") or {}).get("end", "") for item in items),
            reverse=True,
        )[:3]:
            ordered_findings = sorted(
                metric_findings,
                key=lambda item: (item.get("period") or {}).get("end", ""),
            )
            fact_claims.append(
                _story_claim(
                    _finding_series_sentence(ordered_findings),
                    [item["id"] for item in ordered_findings],
                    "VERIFIED" if all(item["quality"] == "VERIFIED" for item in ordered_findings) else "PARTIAL",
                )
            )
        if len(overview_facts) < 3:
            overview_facts.extend(fact_claims[: 3 - len(overview_facts)])
        related = [
            relation for relation in relations if module in relation.get("sourceModules", [])
        ]
        related_refs = [ref for relation in related for ref in relation.get("evidenceRefs", [])]
        chapter_why = [
            _story_claim(relation["interpretation"], relation["evidenceRefs"], "PARTIAL")
            for relation in related
        ]
        chapter_implications = [
            _story_claim(relation["implication"], relation["evidenceRefs"], "PARTIAL")
            for relation in related
        ]
        chapters.append(
            {
                "module": module,
                "title": _MODULE_TITLES.get(module, module.replace("_", " ").title()),
                "what": fact_claims,
                "why": chapter_why or [_story_claim("Belum ada relasi terukur yang dapat menjelaskan temuan ini.", [], "PARTIAL")],
                "soWhat": chapter_implications or [_story_claim("Gunakan temuan ini dalam cakupan modulnya saja; data saat ini belum mendukung implikasi lintas-modul.", [], "PARTIAL")],
                "assumptions": [],
                "evidenceRefs": list(dict.fromkeys([ref for claim in fact_claims for ref in claim["evidenceRefs"]] + related_refs)),
                "limitations": list(dict.fromkeys(limitation for item in module_findings for limitation in item["limitations"])),
            }
        )

    why_claims = [
        _story_claim(relation["interpretation"], relation["evidenceRefs"], "PARTIAL")
        for relation in relations[:3]
    ]
    so_what_claims = [
        _story_claim(relation["implication"], relation["evidenceRefs"], "PARTIAL")
        for relation in relations[:3]
    ]
    if missing_modules:
        unavailable_text = (
            "Analisis belum mencakup sumber yang tidak tersedia: "
            + ", ".join(_MODULE_TITLES.get(module, module) for module in missing_modules)
            + ". Kesimpulan dibatasi pada data yang ada."
        )
        so_what_claims.append(_story_claim(unavailable_text, [], "PARTIAL"))
    if not overview_facts:
        overview_facts.append(
            _story_claim(
                "Belum ada fakta terukur yang memenuhi syarat untuk dirangkai menjadi cerita investasi.",
                [],
                "UNAVAILABLE",
            )
        )
    if not why_claims:
        why_claims.append(
            _story_claim("Belum tersedia relasi antarindikator yang lolos pemeriksaan periode, satuan, dan kualitas.", [], "UNAVAILABLE")
        )
    if not so_what_claims:
        so_what_claims.append(
            _story_claim("Tidak ada proyeksi atau rekomendasi transaksi yang disimpulkan dari bukti terbatas ini.", [], "PARTIAL")
        )
    return {
        "framework": "WHAT_WHY_SO_WHAT",
        "executiveOverview": {
            "what": overview_facts,
            "why": why_claims,
            "soWhat": so_what_claims,
        },
        "chapters": chapters,
    }


def analyze_narrative_intelligence(payload: Any) -> Dict[str, Any]:
    """Validate, analyze, and build a traceable context from supplied analysis results."""
    request, invalid_ids = _validate_request(payload)
    available_modules = sorted(
        {
            finding["sourceModule"]
            for finding in request["findings"]
            if finding.get("sourceModule") in MODULES
            and finding.get("quality") not in {"UNAVAILABLE", "INVALID"}
        }
    )
    if request["mode"] == "FULL_COMPANY_INTELLIGENCE":
        chosen_modules = available_modules
        scope_modules = list(MODULES)
    else:
        chosen_modules = request["selectedModules"]
        scope_modules = chosen_modules

    chosen_findings = [
        finding for finding in request["findings"] if finding.get("sourceModule") in chosen_modules
    ]
    relations = _find_relations(chosen_findings)
    contradictions = [item for item in relations if item["kind"] == "CONTRARY_TREND"]
    covered = {
        finding["sourceModule"]
        for finding in chosen_findings
        if finding.get("quality") not in {"UNAVAILABLE", "INVALID"}
    }
    missing_modules = [module for module in scope_modules if module not in covered]
    story = _build_story(request["issuer"], chosen_findings, relations, missing_modules)
    degraded_quality = any(
        finding.get("quality") in {"PARTIAL", "PROXY", "STALE", "UNAVAILABLE", "INVALID"}
        for finding in chosen_findings
    )
    status = "COMPLETED" if not missing_modules and not invalid_ids and not degraded_quality else "PARTIAL"
    if request["mode"] == "FULL_COMPANY_INTELLIGENCE" and not covered:
        status = "PARTIAL"

    sections = []
    for module in chosen_modules:
        module_findings = [f for f in chosen_findings if f.get("sourceModule") == module]
        if not module_findings:
            continue
        sections.append(
            {
                "id": _stable_id("section", request["issuer"]["symbol"], module),
                "title": module.replace("_", " ").title(),
                "executiveNarrative": "",
                "detailedNarrative": "",
                "keyFindings": [
                    {
                        "id": finding["id"],
                            "type": (
                                "PROXY_ESTIMATE"
                                if finding["quality"] == "PROXY"
                                else "STALE_FACT"
                                if finding["quality"] == "STALE"
                                else "OBSERVED_FACT"
                            ),
                            "claim": (
                                finding["text"]
                                if finding["text"]
                                else f"{finding['metric']} = {finding['value']} {finding['unit']}"
                                if finding["value"] is not None
                                else f"{finding['metric']} is unavailable"
                            ),
                        "evidenceRefs": [finding["id"]],
                        "quality": finding["quality"],
                    }
                    for finding in module_findings
                ],
                "metrics": module_findings,
                "charts": [],
                "relatedModules": sorted(
                    {
                        module_name
                        for relation in relations
                        if module in relation["sourceModules"]
                        for module_name in relation["sourceModules"]
                        if module_name != module
                    }
                ),
                "evidenceRefs": [finding["id"] for finding in module_findings],
                "implications": [],
                "risks": [],
                "assumptions": [],
                "limitations": [limitation for f in module_findings for limitation in f["limitations"]],
                "confidence": "MEDIUM" if all(f["quality"] == "VERIFIED" for f in module_findings) else "LOW",
            }
        )

    timestamp = _string(payload.get("generatedAt")) or datetime.now(timezone.utc).isoformat()
    context_lines = [
        "Use only these observed facts and analytical relationships; do not infer missing data.",
        f"Issuer: {request['issuer']['symbol']} — {request['issuer']['name']}",
        f"Analysis mode: {request['mode']}",
    ]
    for finding in chosen_findings:
        if finding.get("value") is not None or finding.get("text"):
            fact_value = finding["text"] if finding["text"] else f"{finding['value']} {finding['unit']}"
            context_lines.append(
                f"FACT [{finding['id']}] {finding['sourceModule']}.{finding['metric']}="
                f"{fact_value} "
                f"period={finding['period']} quality={finding['quality']} source={finding['source']}"
            )
    for relation in relations:
        context_lines.append(
            f"INTERPRETATION [{relation['id']}] {relation['interpretation']} "
            f"implication={relation['implication']} evidence={relation['evidenceRefs']} "
            f"limitations={relation['limitations']}"
        )

    return {
        "schemaVersion": SCHEMA_VERSION,
        "metadata": {
            **request["issuer"],
            "ticker": request["issuer"]["symbol"],
            "mode": request["mode"],
            "selectedModules": chosen_modules,
            "period": request["period"],
            "generatedAt": timestamp,
            "sourceTimestamp": max(
                (f["source"]["timestamp"] for f in chosen_findings if f.get("source", {}).get("timestamp")),
                default=None,
            ),
            "moduleCoverage": [
                {
                    "module": module,
                    "status": "AVAILABLE" if module in covered else "UNAVAILABLE",
                    "findingCount": sum(1 for f in chosen_findings if f.get("sourceModule") == module),
                }
                for module in scope_modules
            ],
            "dataQualitySummary": {
                "verified": sum(1 for f in chosen_findings if f["quality"] == "VERIFIED"),
                "partial": sum(1 for f in chosen_findings if f["quality"] == "PARTIAL"),
                "proxy": sum(1 for f in chosen_findings if f["quality"] == "PROXY"),
                "stale": sum(1 for f in chosen_findings if f["quality"] == "STALE"),
                "unavailable": sum(1 for f in chosen_findings if f["quality"] == "UNAVAILABLE"),
                "invalid": len(invalid_ids),
            },
            "narrativeVersion": SCHEMA_VERSION,
        },
        "status": status,
        "sections": sections,
        "relationships": relations,
        "contradictions": contradictions,
        "story": story,
        "evidence": chosen_findings,
        "missingModules": missing_modules,
        "narrativeContext": "\n".join(context_lines),
        "validation": {
            "valid": not invalid_ids,
            "invalidFindingIds": invalid_ids,
            "allClaimsHaveEvidence": all(
                bool(finding.get("source", {}).get("recordId") or finding.get("source", {}).get("analysisId"))
                for finding in chosen_findings
                if finding.get("value") is not None or finding.get("text")
            ),
        },
    }


def validate_narrative_output(result: Any) -> bool:
    """Return whether the required output contract and evidence links are present."""
    if not isinstance(result, dict) or result.get("schemaVersion") != SCHEMA_VERSION:
        return False
    if not isinstance(result.get("metadata"), dict) or not isinstance(result.get("sections"), list):
        return False
    evidence_ids = {
        item.get("id") for item in result.get("evidence", []) if isinstance(item, dict)
    }
    story = result.get("story")
    overview = story.get("executiveOverview") if isinstance(story, dict) else None
    if not isinstance(overview, dict) or not isinstance(story.get("chapters"), list):
        return False

    def claims_are_traceable(claims: Any) -> bool:
        return isinstance(claims, list) and all(
            isinstance(claim, dict)
            and isinstance(claim.get("text"), str)
            and isinstance(claim.get("evidenceRefs"), list)
            and all(ref in evidence_ids for ref in claim["evidenceRefs"])
            for claim in claims
        )

    if any(not claims_are_traceable(overview.get(stage)) for stage in ("what", "why", "soWhat")):
        return False
    for chapter in story["chapters"]:
        if not isinstance(chapter, dict):
            return False
        if any(not claims_are_traceable(chapter.get(stage)) for stage in ("what", "why", "soWhat")):
            return False
        if not isinstance(chapter.get("assumptions"), list) or not isinstance(chapter.get("limitations"), list):
            return False
    for section in result["sections"]:
        if not isinstance(section, dict):
            return False
        if not isinstance(section.get("evidenceRefs"), list):
            return False
        if any(ref not in evidence_ids for ref in section["evidenceRefs"]):
            return False
    return isinstance(result.get("relationships"), list) and isinstance(result.get("contradictions"), list)
