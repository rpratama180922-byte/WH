"""WealthRio Investment Intelligence & Accountability — Python deterministic core.

Mirrors src/lib/investmentAccountability.ts (IAC-CORE-v1.0.0) for the numeric
contracts: commitment verification, management credibility scoring, and
thesis survival evaluation. Stdlib only; no ML, no network, no AI.

Honesty rules (identical to the TypeScript core):
- credibility score is null (INSUFFICIENT_EVIDENCE) below 3 verifiable
  commitments, and capped at 74 with fewer than 6 measurable commitments;
- non-quantitative/aspirational commitments are UNVERIFIABLE, never fulfilled;
- a target not yet due is never marked MISSED.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Dict, List, Optional

METHODOLOGY_VERSION = "IAC-CORE-v1.0.0"

CREDIBILITY_WEIGHTS = {
    "guidanceAccuracy": 0.25,
    "commitmentFulfillment": 0.25,
    "targetConsistency": 0.15,
    "executionTimeliness": 0.15,
    "disclosureTransparency": 0.10,
    "revisionFrequency": 0.10,
}
CREDIBILITY_MIN_VERIFIABLE = 3


def _num(v: Any) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _clamp(v: float, lo: float, hi: float) -> float:
    return min(hi, max(lo, v))


def _round1(v: Optional[float]) -> Optional[float]:
    return None if v is None else round(v * 10) / 10


def _mean(xs: List[float]) -> Optional[float]:
    return (sum(xs) / len(xs)) if xs else None


def _today(now: Optional[str]) -> str:
    if now:
        return str(now)[:10]
    return date.today().isoformat()


def achievement_ratio(actual: float, target: float, baseline: Optional[float] = None,
                      direction: str = "UP") -> Optional[float]:
    if baseline is not None and target != baseline:
        return _clamp((actual - baseline) / (target - baseline), 0.0, 1.25)
    if target == 0:
        return None
    if direction == "DOWN" and actual != 0:
        # Proximity only when no baseline is known; explicitly not progress.
        return _clamp(target / actual, 0.0, 1.25)
    return _clamp(actual / target, 0.0, 1.25)


def verify_commitments(commitments: List[Dict[str, Any]],
                       reality: Dict[str, Any],
                       now: Optional[str] = None) -> List[Dict[str, Any]]:
    today = _today(now)
    verdicts: List[Dict[str, Any]] = []
    for c in commitments or []:
        cid = str(c.get("id") or "")
        metric_code = c.get("targetMetric")
        actual = _num(reality.get(metric_code)) if metric_code else None
        target = _num(c.get("targetValue"))
        deadline = c.get("targetDeadline")
        due = (today >= str(deadline)[:10]) if deadline else None

        def verdict(status: str, ratio: Optional[float], explanation: str, evidence: str) -> Dict[str, Any]:
            return {
                "commitmentId": cid,
                "status": status,
                "achievementRatio": _round1(ratio),
                "actualValue": actual,
                "targetValue": target,
                "due": due,
                "explanation": explanation,
                "evidenceStatus": evidence,
            }

        if c.get("cancelled"):
            verdicts.append(verdict("CANCELLED", None, "Komitmen dibatalkan menurut catatan.", "UNVERIFIABLE"))
            continue
        if not str(c.get("statement") or "").strip() or not str(c.get("sourceDocument") or "").strip():
            verdicts.append(verdict("NEEDS_REVIEW", None, "Pernyataan atau sumber dokumen kosong — perlu review manual.", "MISSING"))
            continue
        if target is None or not metric_code:
            verdicts.append(verdict(
                "UNVERIFIABLE", None,
                "Komitmen non-kuantitatif/tanpa target numerik: verifikasi milestone berbasis bukti tidak tersedia otomatis.",
                "UNVERIFIABLE",
            ))
            continue
        if actual is None:
            verdicts.append(verdict(
                "UNVERIFIABLE" if due else "NOT_YET_DUE", None,
                f"Metrik realita {metric_code} tidak tersedia.",
                "MISSING",
            ))
            continue

        direction = "DOWN" if c.get("category") == "DEBT_REDUCTION" else "UP"
        ratio = achievement_ratio(actual, target, _num(c.get("baselineValue")), direction)
        if ratio is None:
            verdicts.append(verdict("UNVERIFIABLE", None, "Target/baseline tidak memungkinkan perhitungan achievement yang bermakna.", "UNVERIFIABLE"))
            continue

        if c.get("revised"):
            status = "REVISED"
        elif c.get("delayed") and ratio < 0.95:
            status = "DELAYED"
        elif due is False:
            status = "ON_TRACK" if ratio >= 0.85 else "NOT_YET_DUE"
        elif due is True:
            status = "FULFILLED" if ratio >= 0.95 else ("PARTIALLY_FULFILLED" if ratio >= 0.6 else "MISSED")
        else:
            status = "FULFILLED" if ratio >= 0.95 else ("PARTIALLY_FULFILLED" if ratio >= 0.6 else "ON_TRACK")
        verdicts.append(verdict(
            status, ratio,
            f"Aktual {actual} vs target {target} → achievement {round(ratio * 100)}%.",
            "VERIFIED",
        ))
    return verdicts


def compute_credibility(commitments: List[Dict[str, Any]],
                        verdicts: List[Dict[str, Any]],
                        weights: Optional[Dict[str, float]] = None) -> Dict[str, Any]:
    by_id = {v["commitmentId"]: v for v in verdicts}
    measurable = [c for c in (commitments or []) if by_id.get(str(c.get("id") or ""), {}).get("achievementRatio") is not None]
    due = [c for c in measurable if by_id[str(c.get("id"))].get("due") is True]

    guidance = _mean([_clamp(by_id[str(c["id"])]["achievementRatio"], 0, 1) * 100 for c in measurable])
    fulfillment = _mean([
        100.0 if by_id[str(c["id"])]["status"] == "FULFILLED"
        else _clamp(by_id[str(c["id"])]["achievementRatio"] or 0, 0, 1) * 100
        for c in due
    ])

    rev_known = [c for c in (commitments or []) if _num(c.get("revisionCount")) is not None]
    if rev_known:
        revised_share = sum(1 for c in rev_known if (_num(c.get("revisionCount")) or 0) > 0 or c.get("revised")) / len(rev_known)
        consistency = (1 - revised_share) * 100
        avg_rev = sum(_num(c.get("revisionCount")) or 0 for c in rev_known) / len(rev_known)
        revision_freq = _clamp(100 - avg_rev * 50, 0, 100)
    else:
        consistency = None
        revision_freq = None

    timeliness_base = [
        c for c in measurable
        if by_id[str(c["id"])].get("due") is True or by_id[str(c["id"])]["status"] in ("ON_TRACK", "DELAYED")
    ]
    timeliness = (
        sum(1 for c in timeliness_base if by_id[str(c["id"])]["status"] in ("FULFILLED", "ON_TRACK")) / len(timeliness_base) * 100
        if timeliness_base else None
    )
    transparency = (
        sum(1 for c in (commitments or []) if str(c.get("sourceDocument") or "").strip() and (c.get("sourceUrl") or c.get("publicationDate"))) / len(commitments) * 100
        if commitments else None
    )

    raw = {
        "guidanceAccuracy": guidance,
        "commitmentFulfillment": fulfillment,
        "targetConsistency": consistency,
        "executionTimeliness": timeliness,
        "disclosureTransparency": transparency,
        "revisionFrequency": revision_freq,
    }
    eff = {**CREDIBILITY_WEIGHTS, **(weights or {})}
    components = [
        {"key": k, "score": _round1(raw[k]), "weight": eff[k]}
        for k in CREDIBILITY_WEIGHTS
    ]

    if len(measurable) < CREDIBILITY_MIN_VERIFIABLE:
        return {
            "score": None,
            "status": "INSUFFICIENT_EVIDENCE",
            "confidence": "LOW",
            "components": components,
            "verifiableCount": len(measurable),
            "totalCommitments": len(commitments or []),
            "smallSampleCapApplied": False,
            "notes": [f"Komitmen terverifikasi kuantitatif hanya {len(measurable)} (minimum {CREDIBILITY_MIN_VERIFIABLE})."],
        }

    available = [c for c in components if c["score"] is not None]
    w_sum = sum(c["weight"] for c in available)
    score = sum(c["score"] * c["weight"] for c in available) / w_sum if w_sum else None
    capped = False
    if score is not None and len(measurable) < 6 and score > 74:
        score = 74.0
        capped = True
    return {
        "score": _round1(score),
        "status": "OK" if score is not None else "INSUFFICIENT_EVIDENCE",
        "confidence": "HIGH" if len(measurable) >= 12 else ("MEDIUM" if len(measurable) >= 6 else "LOW"),
        "components": components,
        "verifiableCount": len(measurable),
        "totalCommitments": len(commitments or []),
        "smallSampleCapApplied": capped,
        "notes": ["Skor bukan probabilitas."] + (["Sampel kecil (<6): skor dibatasi maksimum 74."] if capped else []),
    }


def _driver_support(driver: Dict[str, Any], value: Any = "__current__") -> Optional[float]:
    current = _num(driver.get("currentValue")) if value == "__current__" else _num(value)
    if current is None:
        return None
    target = _num(driver.get("targetValue"))
    if target is None:
        target = _num(driver.get("threshold"))
    if target is None:
        return None
    ratio = achievement_ratio(current, target, _num(driver.get("baselineValue")),
                              str(driver.get("expectedDirection") or "UP"))
    return None if ratio is None else _clamp(ratio, 0, 1) * 100


def evaluate_thesis(thesis: Dict[str, Any]) -> Dict[str, Any]:
    drivers = thesis.get("drivers") or []
    measurable = [d for d in drivers if _driver_support(d) is not None]
    categories: Dict[str, List[float]] = {}
    for d in measurable:
        cat = str(d.get("category") or "FINANCIAL")
        w = _clamp(_num(d.get("sensitivity")) or 0.5, 0.05, 1.0)
        categories.setdefault(cat, []).append((_driver_support(d) or 0) * w)
        categories.setdefault(f"__w__{cat}", []).append(w)  # type: ignore[arg-type]
    category_scores = []
    for cat in sorted({str(d.get("category") or "FINANCIAL") for d in drivers}):
        vals = categories.get(cat) or []
        ws = categories.get(f"__w__{cat}") or []
        score = (sum(vals) / sum(ws)) if ws else None
        category_scores.append({"category": cat, "score": _round1(score)})

    avail = [c["score"] for c in category_scores if c["score"] is not None]
    strength = _round1(_mean(avail)) if avail and len(measurable) >= 2 else None

    improving = 0
    improving_cats: set = set()
    prev_supports: List[float] = []
    for d in drivers:
        cur = _driver_support(d)
        prev = _driver_support(d, d.get("previousValue"))
        if prev is not None:
            prev_supports.append(prev)
        if cur is not None and prev is not None and cur > prev + 2:
            improving += 1
            improving_cats.add(str(d.get("category") or "FINANCIAL"))

    prev_score = _num(thesis.get("previousScore"))
    if prev_score is None and len(prev_supports) >= 2:
        prev_score = _mean(prev_supports)
    prev_status = thesis.get("previousStatus")

    if strength is None:
        status = "INSUFFICIENT DATA"
    elif prev_status == "INVALIDATED" and strength >= 65 and improving >= 3:
        status = "RESURRECTED"
    elif (prev_status in ("WEAKENING", "AT_RISK", "INVALIDATED") and strength >= 55
          and len(improving_cats) >= 2 and (prev_score is None or strength - prev_score >= 8)):
        status = "POTENTIAL_RESURRECTION"
    elif strength >= 75:
        status = "STRENGTHENING"
    elif strength >= 60:
        status = "VALID"
    elif strength >= 45:
        status = "STABLE"
    elif strength >= 35:
        status = "WEAKENING"
    elif strength >= 20:
        status = "AT_RISK"
    else:
        status = "INVALIDATED"

    alerts = []
    for d in drivers:
        s = _driver_support(d)
        if s is None or s >= 35:
            continue
        sens = _num(d.get("sensitivity")) or 0.5
        alerts.append({
            "driverId": str(d.get("id") or d.get("name") or ""),
            "name": str(d.get("name") or ""),
            "severity": "HIGH" if sens >= 0.7 else ("MEDIUM" if sens >= 0.4 else "LOW"),
            "trigger": f"Driver support {round(s)}/100 (di bawah 35).",
            "supportingEvidence": str(d.get("source") or ""),
        })

    return {
        "thesisId": str(thesis.get("id") or ""),
        "status": status,
        "previousStatus": prev_status,
        "strengthScore": strength,
        "confidence": "HIGH" if len(measurable) >= 6 else ("MEDIUM" if len(measurable) >= 3 else "LOW"),
        "categoryScores": category_scores,
        "driverAlerts": alerts,
        "improvingDrivers": improving,
        "measurableDrivers": len(measurable),
        "methodologyVersion": METHODOLOGY_VERSION,
    }


def evaluate_accountability(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Single-entry deterministic evaluation used by the Node bridge."""
    commitments = payload.get("commitments") or []
    reality_raw = payload.get("reality") or {}
    if isinstance(reality_raw, list):
        reality = {
            str(m.get("code")): _num(m.get("value"))
            for m in reality_raw
            if isinstance(m, dict) and m.get("code")
        }
    else:
        reality = {str(k): _num(v) for k, v in dict(reality_raw).items()}
    now = payload.get("now")
    verdicts = verify_commitments(commitments, reality, now)
    credibility = compute_credibility(commitments, verdicts, payload.get("credibilityWeights"))
    evaluations = [evaluate_thesis(t) for t in (payload.get("theses") or []) if isinstance(t, dict)]
    return {
        "engine": "python",
        "methodologyVersion": METHODOLOGY_VERSION,
        "generatedAt": datetime.now().isoformat(),
        "verdicts": verdicts,
        "credibility": credibility,
        "thesisEvaluations": evaluations,
        "parityNote": "Python mirrors IAC-CORE-v1.0.0; TypeScript UI remains the display source.",
    }
