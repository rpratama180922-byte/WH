"""WealthRio Financial DNA & Economic Reality — Python deterministic core.

Mirrors FDNA-CORE-v1.0.0 (src/lib/financialDnaIntelligence.ts) for the numeric
contracts: DNA feature engineering, robust-z deviation vs expanding baseline
(with the documented 10%-of-median scale floor), and hidden capital
consumption classification. Stdlib only.

Honesty rules identical to TS:
- features whose inputs are absent are skipped (UNAVAILABLE), never invented;
- deviation needs >=3 computable features with >=3 baseline observations;
- maintenance capex is always an ESTIMATED range, never an actual.
"""

from __future__ import annotations

from statistics import median
from typing import Any, Dict, List, Optional

METHODOLOGY_VERSION = "FDNA-CORE-v1.0.0"


def _num(v: Any) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _clamp(v: float, lo: float, hi: float) -> float:
    return min(hi, max(lo, v))


def _round1(v: Optional[float]) -> Optional[float]:
    return None if v is None else round(v * 10) / 10


def _mean(xs: List[float]) -> Optional[float]:
    return (sum(xs) / len(xs)) if xs else None


def _pct_change(cur: Optional[float], prev: Optional[float]) -> Optional[float]:
    if cur is None or prev is None or prev == 0:
        return None
    return (cur - prev) / abs(prev) * 100


def _ratio(a: Optional[float], b: Optional[float]) -> Optional[float]:
    if a is None or b is None or b == 0:
        return None
    return (a / b) * 100


ALIASES = {
    "revenue": ["REVENUE", "TOTAL_REVENUE", "NET_REVENUE"],
    "grossProfit": ["GROSS_PROFIT"],
    "operatingProfit": ["OPERATING_PROFIT", "OPERATING_INCOME", "EBIT"],
    "netIncome": ["NET_INCOME", "NET_PROFIT"],
    "cfo": ["CFO", "OPERATING_CASH_FLOW"],
    "capex": ["CAPEX", "CAPITAL_EXPENDITURE"],
    "totalAssets": ["TOTAL_ASSETS", "ASSETS"],
    "receivables": ["RECEIVABLES", "ACCOUNTS_RECEIVABLE", "TRADE_RECEIVABLES"],
    "inventory": ["INVENTORY"],
    "payables": ["PAYABLES", "ACCOUNTS_PAYABLE", "TRADE_PAYABLES"],
    "depreciation": ["DEPRECIATION", "DEPRECIATION_AMORTIZATION"],
}


def build_year_financials(statements: List[Dict[str, Any]],
                          ratios: Optional[List[Dict[str, Any]]] = None) -> List[Dict[str, Any]]:
    years = sorted({int(s["fiscalYear"]) for s in statements if s.get("fiscalYear")})
    ratio_by_year = {int(r.get("fiscalYear", 0)): r for r in (ratios or [])}

    def get(stmt_type: str, year: int, codes: List[str]) -> Optional[float]:
        stmt = next((s for s in statements if s.get("statementType") == stmt_type and int(s.get("fiscalYear", 0)) == year), None)
        if not stmt:
            return None
        items = {str(i.get("lineCode")): _num(i.get("amount")) for i in (stmt.get("items") or [])}
        for code in codes:
            if items.get(code) is not None:
                return items[code]
        return None

    def line(key: str, stmt_type: str, year: int) -> Optional[float]:
        return get(stmt_type, year, ALIASES[key])

    out: List[Dict[str, Any]] = []
    for year in years:
        r = ratio_by_year.get(year, {})
        revenue = line("revenue", "INCOME", year)
        gross = line("grossProfit", "INCOME", year)
        operating = line("operatingProfit", "INCOME", year)
        net = line("netIncome", "INCOME", year)
        capex_raw = line("capex", "CASHFLOW", year)
        dep = line("depreciation", "CASHFLOW", year)
        if dep is None:
            dep = line("depreciation", "INCOME", year)
        out.append({
            "year": year,
            "revenue": revenue,
            "grossProfit": gross,
            "operatingProfit": operating,
            "netIncome": net,
            "cfo": line("cfo", "CASHFLOW", year),
            "capex": abs(capex_raw) if capex_raw is not None else None,
            "totalAssets": line("totalAssets", "BALANCE", year),
            "receivables": line("receivables", "BALANCE", year),
            "inventory": line("inventory", "BALANCE", year),
            "payables": line("payables", "BALANCE", year),
            "depreciation": abs(dep) if dep is not None else None,
            "grossMarginPct": _ratio(gross, revenue) if gross is not None and revenue else _num(r.get("grossMarginPct")),
            "operatingMarginPct": _ratio(operating, revenue) if operating is not None and revenue else _num(r.get("operatingMarginPct")),
            "netMarginPct": _ratio(net, revenue) if net is not None and revenue else _num(r.get("netMarginPct")),
        })
    return out


def compute_dna_features(years: List[Dict[str, Any]]) -> Dict[str, List[Optional[float]]]:
    n = len(years)

    def series(fn) -> List[Optional[float]]:
        return [fn(years[i], years[i - 1] if i > 0 else None) for i in range(n)]

    def cogs(y: Dict[str, Any]) -> Optional[float]:
        if y.get("revenue") is None or y.get("grossProfit") is None:
            return None
        return y["revenue"] - y["grossProfit"]

    feats: Dict[str, List[Optional[float]]] = {}
    feats["revenueGrowth"] = series(lambda c, p: _pct_change(c.get("revenue"), p.get("revenue") if p else None))
    feats["revenueCashConversion"] = series(lambda c, p: _ratio(c.get("cfo"), c.get("revenue")))
    feats["receivablesVsRevenueGap"] = series(lambda c, p: (
        lambda rg, vg: (rg - vg) if rg is not None and vg is not None else None
    )(_pct_change(c.get("receivables"), p.get("receivables") if p else None),
      _pct_change(c.get("revenue"), p.get("revenue") if p else None)))
    feats["netIncomeCashConversion"] = series(lambda c, p: _ratio(c.get("cfo"), c.get("netIncome")))
    feats["accrualIntensity"] = series(lambda c, p: _ratio(c["netIncome"] - c["cfo"], c.get("totalAssets"))
                                       if c.get("netIncome") is not None and c.get("cfo") is not None else None)
    feats["grossMargin"] = series(lambda c, p: c.get("grossMarginPct"))
    feats["operatingMargin"] = series(lambda c, p: c.get("operatingMarginPct"))
    feats["netMargin"] = series(lambda c, p: c.get("netMarginPct"))
    feats["assetIntensity"] = series(lambda c, p: _ratio(c.get("totalAssets"), c.get("revenue")))
    feats["receivablesDays"] = series(lambda c, p: (c["receivables"] / c["revenue"] * 365) if c.get("receivables") is not None and c.get("revenue") else None)
    feats["inventoryDays"] = series(lambda c, p: (c["inventory"] / cogs(c) * 365) if c.get("inventory") is not None and cogs(c) else None)
    feats["payablesDays"] = series(lambda c, p: (c["payables"] / cogs(c) * 365) if c.get("payables") is not None and cogs(c) else None)
    feats["cashConversionCycle"] = [
        (feats["receivablesDays"][i] + feats["inventoryDays"][i] - feats["payablesDays"][i])
        if None not in (feats["receivablesDays"][i], feats["inventoryDays"][i], feats["payablesDays"][i]) else None
        for i in range(n)
    ]
    feats["wcIntensity"] = series(lambda c, p: _ratio(c["receivables"] + c["inventory"] - c["payables"], c.get("revenue"))
                                  if None not in (c.get("receivables"), c.get("inventory"), c.get("payables")) else None)
    feats["capexIntensity"] = series(lambda c, p: _ratio(c.get("capex"), c.get("revenue")))
    feats["depreciationRate"] = series(lambda c, p: _ratio(c.get("depreciation"), c.get("totalAssets")))
    return feats


def _robust_z(value: float, baseline: List[float]) -> Optional[float]:
    if len(baseline) < 3:
        return None
    med = median(baseline)
    mad = median([abs(x - med) for x in baseline])
    scaled = max(1.4826 * mad, abs(med) * 0.1)
    if scaled == 0:
        return 0.0 if value == med else None
    return (value - med) / scaled


def dna_deviation(years: List[Dict[str, Any]], feats: Dict[str, List[Optional[float]]]) -> Dict[str, Any]:
    if not years:
        return {"score": None, "status": "INSUFFICIENT DATA", "computableFeatures": 0, "anomalies": []}
    t = len(years) - 1
    zs: List[float] = []
    anomalies: List[Dict[str, Any]] = []
    for key, series_vals in feats.items():
        cur = series_vals[t] if t < len(series_vals) else None
        if cur is None:
            continue
        baseline = [v for v in series_vals[:t] if v is not None]
        z = _robust_z(cur, baseline)
        if z is None:
            continue
        zs.append(abs(z))
        if abs(z) >= 2.5:
            anomalies.append({"feature": key, "robustZ": _round1(z), "latestValue": _round1(cur)})
    score = _round1(_clamp((_mean(zs) or 0) / 4.5 * 100, 0, 100)) if len(zs) >= 3 else None
    return {
        "score": score,
        "status": "OK" if score is not None else "INSUFFICIENT DATA",
        "computableFeatures": len(zs),
        "anomalies": sorted(anomalies, key=lambda a: -abs(a["robustZ"] or 0)),
    }


def _ebitda(y: Dict[str, Any]) -> Optional[float]:
    if y.get("operatingProfit") is None or y.get("depreciation") is None:
        return None
    return y["operatingProfit"] + y["depreciation"]


def _wc(y: Dict[str, Any]) -> Optional[float]:
    if None in (y.get("receivables"), y.get("inventory"), y.get("payables")):
        return None
    return y["receivables"] + y["inventory"] - y["payables"]


def analyze_capital(years: List[Dict[str, Any]]) -> Dict[str, Any]:
    series: List[Dict[str, Any]] = []
    for i in range(1, len(years)):
        c, p = years[i], years[i - 1]
        d_rev = (c["revenue"] - p["revenue"]) if c.get("revenue") is not None and p.get("revenue") is not None else None
        d_ebitda = (_ebitda(c) - _ebitda(p)) if _ebitda(c) is not None and _ebitda(p) is not None else None
        d_cfo = (c["cfo"] - p["cfo"]) if c.get("cfo") is not None and p.get("cfo") is not None else None
        inc_capex = (c["capex"] - p["capex"]) if c.get("capex") is not None and p.get("capex") is not None else None
        wc_c, wc_p = _wc(c), _wc(p)
        inc_wc = (wc_c - wc_p) if wc_c is not None and wc_p is not None else None
        inc_cap = (inc_capex + (inc_wc or 0)) if inc_capex is not None else None
        series.append({
            "year": c["year"],
            "deltaRevenue": _round1(d_rev),
            "deltaEbitdaProxy": _round1(d_ebitda),
            "deltaCfo": _round1(d_cfo),
            "incrementalCapex": _round1(inc_capex),
            "incrementalWc": _round1(inc_wc),
            "incrementalCapital": _round1(inc_cap),
            "growthCapitalIntensity": _round1(inc_cap / d_rev) if d_rev and d_rev > 0 and inc_cap is not None else None,
            "cashConversionOfGrowth": _round1(d_cfo / d_ebitda) if d_ebitda and d_ebitda > 0 and d_cfo is not None else None,
            "growthCapitalEfficiency": _round1(d_ebitda / inc_cap) if d_ebitda is not None and inc_cap and inc_cap > 0 else None,
            "fcfAfterInvestment": _round1(c["cfo"] - c["capex"]) if c.get("cfo") is not None and c.get("capex") is not None else None,
            "capitalReinvestmentRatio": _round1(c["capex"] / c["depreciation"]) if c.get("capex") is not None and c.get("depreciation") else None,
        })

    latest = series[-1] if series else None
    intensities = [s["growthCapitalIntensity"] for s in series[:-1] if s["growthCapitalIntensity"] is not None]
    median_intensity = median(intensities) if intensities else None
    intensity_rising = bool(
        latest and latest["growthCapitalIntensity"] is not None and median_intensity
        and latest["growthCapitalIntensity"] > median_intensity * 1.2
    )
    gces = [s["growthCapitalEfficiency"] for s in series[:-1] if s["growthCapitalEfficiency"] is not None]
    median_gce = median(gces) if gces else None
    gce_deteriorating = bool(
        latest and latest["growthCapitalEfficiency"] is not None and median_gce
        and latest["growthCapitalEfficiency"] < median_gce * 0.8
    )

    if not latest or latest["deltaRevenue"] is None or len(years) < 3:
        classification = "Insufficient Evidence"
        reason = f"Butuh >=3 tahun dan delta revenue terukur; tersedia {len(years)} tahun."
    elif (latest["deltaRevenue"] > 0 and latest["fcfAfterInvestment"] is not None
          and latest["fcfAfterInvestment"] < 0
          and (latest["cashConversionOfGrowth"] is None or latest["cashConversionOfGrowth"] < 0.5)):
        classification = "Cash-Consuming Growth"
        reason = "Revenue bertambah tetapi FCF setelah capex negatif dan cash conversion of growth lemah."
    elif gce_deteriorating or (intensity_rising and (latest["cashConversionOfGrowth"] is None or latest["cashConversionOfGrowth"] < 0.7)):
        classification = "Deteriorating Capital Efficiency"
        reason = "Efisiensi modal melemah vs median historis atau intensitas modal naik dengan cash conversion < 0.7."
    elif latest["fcfAfterInvestment"] is not None and latest["fcfAfterInvestment"] >= 0 and intensity_rising:
        classification = "Sustainable but Capital Intensive"
        reason = "FCF positif tetapi growth capital intensity naik di atas 1.2x median historis."
    elif (latest["fcfAfterInvestment"] is not None and latest["fcfAfterInvestment"] > 0
          and latest["cashConversionOfGrowth"] is not None and latest["cashConversionOfGrowth"] >= 0.7
          and not intensity_rising):
        classification = "Capital Efficient Growth"
        reason = "FCF positif, cash conversion of growth >= 0.7, intensitas modal tidak menanjak."
    elif latest["fcfAfterInvestment"] is not None and latest["fcfAfterInvestment"] < 0:
        classification = "Deteriorating Capital Efficiency"
        reason = "FCF setelah capex negatif pada tahun berjalan."
    else:
        classification = "Sustainable but Capital Intensive"
        reason = "Pertumbuhan berlanjut dengan konsumsi modal terukur; kriteria efisiensi penuh tidak terpenuhi."

    burden: Optional[float] = None
    if latest and len(years) >= 2:
        capex_g = _pct_change(years[-1].get("capex"), years[-2].get("capex"))
        rev_g = _pct_change(years[-1].get("revenue"), years[-2].get("revenue"))
        if capex_g is not None and rev_g is not None:
            gap_component = _clamp(max(0.0, capex_g - rev_g) / 50, 0, 1) * 40
            conv = latest["cashConversionOfGrowth"]
            conv_component = 15 if conv is None else _clamp(1 - conv, 0, 1) * 35
            fcf_component = 25 if (latest["fcfAfterInvestment"] is not None and latest["fcfAfterInvestment"] < 0) else 0
            burden = _round1(_clamp(gap_component + conv_component + fcf_component, 0, 100))

    capex_hist = [y["capex"] for y in years if y.get("capex") is not None]
    dep_hist = [y["depreciation"] for y in years if y.get("depreciation") is not None]
    if len(capex_hist) >= 2:
        if len(dep_hist) >= 2:
            base = median(dep_hist[-3:])
            maintenance = {"status": "ESTIMATED", "low": _round1(base * 0.8), "base": _round1(base), "high": _round1(base * 1.2)}
        else:
            recent = capex_hist[-3:]
            maintenance = {"status": "ESTIMATED", "low": _round1(min(recent)), "base": _round1(median(recent)), "high": _round1(max(recent))}
    else:
        maintenance = {"status": "UNAVAILABLE", "low": None, "base": None, "high": None}

    return {
        "series": series,
        "latest": latest,
        "classification": classification,
        "classificationReason": reason,
        "burdenScore": burden,
        "maintenanceEstimate": maintenance,
    }


def evaluate_financial_dna(payload: Dict[str, Any]) -> Dict[str, Any]:
    years = build_year_financials(payload.get("statements") or [], payload.get("ratios") or [])
    feats = compute_dna_features(years)
    deviation = dna_deviation(years, feats)
    capital = analyze_capital(years)
    return {
        "engine": "python",
        "methodologyVersion": METHODOLOGY_VERSION,
        "symbol": str(payload.get("symbol") or "").upper(),
        "years": [y["year"] for y in years],
        "dnaDeviation": deviation,
        "capital": capital,
        "parityNote": "Python mirrors FDNA-CORE-v1.0.0; TypeScript UI remains the display source.",
    }
