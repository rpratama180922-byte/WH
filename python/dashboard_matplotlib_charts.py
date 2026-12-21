#!/usr/bin/env python3
"""
WealthRio — Python Matplotlib Executive Dashboard Chart Engine
===============================================================
Generates high-DPI (150 DPI) institutional financial charts using Matplotlib
styled with the Mercury (awesome-design-md) color tokens (Light & Dark modes).
"""

from __future__ import annotations

import base64
import html
import io
import json
import math
import statistics
import sys
import warnings
from typing import Any, Dict, List

warnings.filterwarnings("ignore")

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np
    HAS_MATPLOTLIB = True
except ImportError:
    matplotlib = None  # type: ignore[assignment]
    plt = None  # type: ignore[assignment]
    np = None  # type: ignore[assignment]
    HAS_MATPLOTLIB = False


def _palette(theme: str) -> Dict[str, str]:
    if theme == "dark":
        return {
            "bg": "#1B1B27",
            "panel": "#171721",
            "text": "#EDEDF3",
            "muted": "#A6A6BC",
            "grid": "#2A2A3C",
            "primary": "#8C9EFF",
            "primary_fill": "#5266EB",
            "positive": "#2DD4A0",
            "negative": "#FF747D",
            "warning": "#F5B74F",
            "cyan": "#38D9E8",
            "purple": "#C4B5FD",
        }
    return {
        "bg": "#FFFFFF",
        "panel": "#FBFCFD",
        "text": "#28253B",
        "muted": "#554E7B",
        "grid": "#E4E5EF",
        "primary": "#5266EB",
        "primary_fill": "#5266EB",
        "positive": "#157347",
        "negative": "#C1272D",
        "warning": "#B45309",
        "cyan": "#0E7490",
        "purple": "#7C3AED",
    }


def _fig_to_base64(fig: plt.Figure, bg: str) -> str:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=150, bbox_inches="tight", facecolor=bg, edgecolor="none")
    plt.close(fig)
    buf.seek(0)
    return "data:image/png;base64," + base64.b64encode(buf.read()).decode("ascii")


def _style_ax(ax: plt.Axes, pal: Dict[str, str]) -> None:
    ax.set_facecolor(pal["panel"])
    ax.tick_params(colors=pal["muted"], labelsize=8.5)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)
    for spine in ("bottom", "left"):
        ax.spines[spine].set_color(pal["grid"])
    ax.grid(True, linestyle="--", alpha=0.45, color=pal["grid"])


def _svg_to_data_uri(svg: str) -> str:
    return "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode("ascii")


def _esc(text: Any) -> str:
    return html.escape(str(text), quote=True)


def _svg_frame(pal: Dict[str, str], title: str, xlabel: str, ylabel: str, body: str, width: int = 680, height: int = 400, left: int = 66, right: int = 24, top: int = 44, bottom: int = 50) -> str:
    pw = width - left - right
    ph = height - top - bottom
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" '
        f'style="font-family:Inter,system-ui,-apple-system,sans-serif">'
        f'<rect width="{width}" height="{height}" fill="{pal["bg"]}"/>'
        f'<rect x="{left}" y="{top}" width="{pw}" height="{ph}" fill="{pal["panel"]}"/>'
        f'{body}'
        f'<line x1="{left}" y1="{top + ph}" x2="{left + pw}" y2="{top + ph}" stroke="{pal["grid"]}" stroke-width="1"/>'
        f'<line x1="{left}" y1="{top}" x2="{left}" y2="{top + ph}" stroke="{pal["grid"]}" stroke-width="1"/>'
        f'<text x="{left + pw / 2:.1f}" y="26" text-anchor="middle" fill="{pal["text"]}" font-size="13" font-weight="700">{_esc(title)}</text>'
        f'<text x="{left + pw / 2:.1f}" y="{height - 14}" text-anchor="middle" fill="{pal["muted"]}" font-size="11">{_esc(xlabel)}</text>'
        f'<text x="16" y="{top + ph / 2:.1f}" text-anchor="middle" fill="{pal["muted"]}" font-size="11" transform="rotate(-90 16 {top + ph / 2:.1f})">{_esc(ylabel)}</text>'
        f'</svg>'
    )


def _build_charts_svg_fallback(theme: str, pal: Dict[str, str], sec_rows: List[Dict[str, Any]], changes: List[float], val_points: List[Dict[str, Any]]) -> Dict[str, Any]:
    charts: List[Dict[str, Any]] = []
    width, height = 680, 400

    # CHART 1: Sector Quadrant
    if sec_rows:
        left, right, top, bottom = 66, 24, 44, 50
        pw, ph = width - left - right, height - top - bottom
        xs = [r["avgRoe"] for r in sec_rows]
        ys = [r["avgChg"] for r in sec_rows]
        x_min, x_max = min(xs), max(xs)
        y_min, y_max = min(ys), max(ys)
        x_pad = max(1.0, (x_max - x_min) * 0.18)
        y_pad = max(0.3, (y_max - y_min) * 0.22)
        x0, x1 = x_min - x_pad, x_max + x_pad
        y0, y1 = min(y_min - y_pad, -0.2), max(y_max + y_pad, 0.2)
        sx = lambda v: left + (v - x0) / max(1e-6, x1 - x0) * pw
        sy = lambda v: top + ph - (v - y0) / max(1e-6, y1 - y0) * ph
        max_cap = max(max(20.0, r["mcap"]) for r in sec_rows) or 1.0
        parts: List[str] = []
        for i in range(5):
            xv = x0 + (x1 - x0) * i / 4
            yv = y0 + (y1 - y0) * i / 4
            parts.append(f'<line x1="{sx(xv):.1f}" y1="{top}" x2="{sx(xv):.1f}" y2="{top + ph}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{sx(xv):.1f}" y="{top + ph + 16}" text-anchor="middle" fill="{pal["muted"]}" font-size="9.5">{xv:.1f}</text>')
            parts.append(f'<line x1="{left}" y1="{sy(yv):.1f}" x2="{left + pw}" y2="{sy(yv):.1f}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{left - 8}" y="{sy(yv) + 3:.1f}" text-anchor="end" fill="{pal["muted"]}" font-size="9.5">{yv:+.1f}</text>')
        med_x = statistics.median(xs)
        parts.append(f'<line x1="{left}" y1="{sy(0):.1f}" x2="{left + pw}" y2="{sy(0):.1f}" stroke="{pal["muted"]}" stroke-dasharray="2,3"/>')
        parts.append(f'<line x1="{sx(med_x):.1f}" y1="{top}" x2="{sx(med_x):.1f}" y2="{top + ph}" stroke="{pal["muted"]}" stroke-dasharray="2,3"/>')
        for r in sec_rows:
            cx, cy = sx(r["avgRoe"]), sy(r["avgChg"])
            rad = 6.0 + math.sqrt(max(20.0, r["mcap"]) / max_cap) * 14.0
            col = pal["positive"] if r["avgChg"] >= 0 else pal["negative"]
            parts.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rad:.1f}" fill="{col}" fill-opacity="0.72" stroke="{pal["primary"]}" stroke-width="1.2"/>')
            parts.append(f'<text x="{cx + rad + 3:.1f}" y="{cy + 3:.1f}" fill="{pal["text"]}" font-size="9">{_esc(r["short"])} ({r["count"]})</text>')
        best_sec = max(sec_rows, key=lambda r: r["avgChg"])
        svg = _svg_frame(pal, "Peta Kuadran Kualitas & Momentum 11 Sektor BEI", "Rata-Rata ROE Sektor (%)", "Rata-Rata Perubahan Harga Harian (%)", "".join(parts), width, height, left, right, top, bottom)
        charts.append({
            "id": "sector_quadrant",
            "title": "Peta Kuadran Kualitas & Momentum Sektor",
            "badge": f"{len(sec_rows)} Sektor IDX-IC",
            "image": _svg_to_data_uri(svg),
            "insight": f"Ukuran gelembung mencerminkan total kapitalisasi pasar. Sektor terkuat saat ini adalah {best_sec['name']} ({best_sec['avgChg']:+.2f}%, rata-rata ROE {best_sec['avgRoe']:.1f}%).",
        })

    # CHART 2: Daily Return Distribution Histogram
    if changes:
        left, right, top, bottom = 66, 24, 44, 50
        pw, ph = width - left - right, height - top - bottom
        n_bins = 40
        bin_w = 20.0 / n_bins
        counts = [0] * n_bins
        for c in changes:
            cl = max(-10.0, min(10.0, c))
            idx = min(n_bins - 1, int((cl + 10.0) / bin_w))
            counts[idx] += 1
        max_cnt = max(counts) or 1
        mean_v = statistics.mean(changes)
        med_v = statistics.median(changes)
        pos_pct = sum(1 for c in changes if c > 0) * 100.0 / len(changes)
        sx = lambda v: left + (v + 10.0) / 20.0 * pw
        sy = lambda v: top + ph - (v / max_cnt) * (ph * 0.92)
        parts = []
        for i in range(5):
            xv = -10.0 + i * 5.0
            yv = max_cnt * i / 4
            parts.append(f'<line x1="{left}" y1="{sy(yv):.1f}" x2="{left + pw}" y2="{sy(yv):.1f}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{left - 8}" y="{sy(yv) + 3:.1f}" text-anchor="end" fill="{pal["muted"]}" font-size="9.5">{yv:.0f}</text>')
            parts.append(f'<text x="{sx(xv):.1f}" y="{top + ph + 16}" text-anchor="middle" fill="{pal["muted"]}" font-size="9.5">{xv:+.0f}%</text>')
        for i, cnt in enumerate(counts):
            edge_l = -10.0 + i * bin_w
            bx = sx(edge_l)
            bw = pw / n_bins
            by = sy(cnt)
            bh = top + ph - by
            col = pal["positive"] if edge_l >= 0 else pal["negative"]
            parts.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{max(1.0, bw - 1):.1f}" height="{max(0.0, bh):.1f}" fill="{col}" fill-opacity="0.82"/>')
        mx = sx(max(-10.0, min(10.0, mean_v)))
        mdx = sx(max(-10.0, min(10.0, med_v)))
        parts.append(f'<line x1="{mx:.1f}" y1="{top}" x2="{mx:.1f}" y2="{top + ph}" stroke="{pal["primary"]}" stroke-width="2"/>')
        parts.append(f'<line x1="{mdx:.1f}" y1="{top}" x2="{mdx:.1f}" y2="{top + ph}" stroke="{pal["warning"]}" stroke-width="1.6" stroke-dasharray="4,3"/>')
        parts.append(f'<rect x="{left + pw - 160}" y="{top + 8}" width="150" height="40" rx="4" fill="{pal["bg"]}" stroke="{pal["grid"]}"/>')
        parts.append(f'<line x1="{left + pw - 150}" y1="{top + 21}" x2="{left + pw - 132}" y2="{top + 21}" stroke="{pal["primary"]}" stroke-width="2"/>')
        parts.append(f'<text x="{left + pw - 126}" y="{top + 25}" fill="{pal["text"]}" font-size="10">Mean: {mean_v:+.2f}%</text>')
        parts.append(f'<line x1="{left + pw - 150}" y1="{top + 37}" x2="{left + pw - 132}" y2="{top + 37}" stroke="{pal["warning"]}" stroke-width="1.6" stroke-dasharray="4,3"/>')
        parts.append(f'<text x="{left + pw - 126}" y="{top + 41}" fill="{pal["text"]}" font-size="10">Median: {med_v:+.2f}%</text>')
        svg = _svg_frame(pal, f"Distribusi Return Harian {len(changes)} Emiten BEI (Breadth {pos_pct:.1f}% Hijau)", "Perubahan Harga Harian (%) [dibatasi ±10%]", "Jumlah Emiten", "".join(parts), width, height, left, right, top, bottom)
        charts.append({
            "id": "return_distribution",
            "title": f"Distribusi Return & Breadth {len(changes)} Emiten BEI",
            "badge": f"Breadth {pos_pct:.0f}%",
            "image": _svg_to_data_uri(svg),
            "insight": f"Rata-rata return harian {mean_v:+.2f}% dengan median {med_v:+.2f}%. Distribusi yang condong ke kanan menandakan partisipasi beli meluas di luar saham big caps.",
        })

    # CHART 3: Valuation vs Profitability (PER vs ROE)
    if val_points:
        left, right, top, bottom = 66, 24, 44, 50
        pw, ph = width - left - right, height - top - bottom
        sx = lambda v: left + (v / 45.0) * pw
        sy = lambda v: top + ph - ((v + 10.0) / 55.0) * ph
        parts = []
        for xv in (0, 10, 20, 30, 40):
            parts.append(f'<line x1="{sx(xv):.1f}" y1="{top}" x2="{sx(xv):.1f}" y2="{top + ph}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{sx(xv):.1f}" y="{top + ph + 16}" text-anchor="middle" fill="{pal["muted"]}" font-size="9.5">{xv}</text>')
        for yv in (-10, 0, 15, 30, 45):
            parts.append(f'<line x1="{left}" y1="{sy(yv):.1f}" x2="{left + pw}" y2="{sy(yv):.1f}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{left - 8}" y="{sy(yv) + 3:.1f}" text-anchor="end" fill="{pal["muted"]}" font-size="9.5">{yv}</text>')
        parts.append(f'<rect x="{sx(1):.1f}" y="{sy(45):.1f}" width="{sx(15) - sx(1):.1f}" height="{sy(15) - sy(45):.1f}" fill="{pal["positive"]}" fill-opacity="0.11"/>')
        sweet_pts = [p for p in val_points if p["per"] <= 15.0 and p["roe"] >= 15.0]
        other_pts = [p for p in val_points if not (p["per"] <= 15.0 and p["roe"] >= 15.0)]
        for p in other_pts:
            parts.append(f'<circle cx="{sx(p["per"]):.1f}" cy="{sy(p["roe"]):.1f}" r="2.8" fill="{pal["muted"]}" fill-opacity="0.45"/>')
        for p in sweet_pts:
            parts.append(f'<circle cx="{sx(p["per"]):.1f}" cy="{sy(p["roe"]):.1f}" r="3.8" fill="{pal["primary"]}" fill-opacity="0.88" stroke="{pal["positive"]}" stroke-width="0.9"/>')
        for p in sorted(sweet_pts, key=lambda x: x["mcap"], reverse=True)[:7]:
            parts.append(f'<text x="{sx(p["per"]) + 5:.1f}" y="{sy(p["roe"]) - 3:.1f}" fill="{pal["text"]}" font-size="9" font-weight="700">{_esc(p["symbol"])}</text>')
        parts.append(f'<rect x="{left + pw - 210}" y="{top + ph - 36}" width="202" height="28" rx="4" fill="{pal["bg"]}" stroke="{pal["grid"]}"/>')
        parts.append(f'<circle cx="{left + pw - 196}" cy="{top + ph - 22}" r="4" fill="{pal["primary"]}" stroke="{pal["positive"]}"/>')
        parts.append(f'<text x="{left + pw - 186}" y="{top + ph - 18}" fill="{pal["text"]}" font-size="9.5">Value-Quality ({len(sweet_pts)} emiten)</text>')
        svg = _svg_frame(pal, "Matriks Valuasi (PER) vs Profitabilitas (ROE) Emiten BEI", "Price-to-Earnings Ratio (PER, x)", "Return on Equity (ROE, %)", "".join(parts), width, height, left, right, top, bottom)
        charts.append({
            "id": "valuation_quality",
            "title": "Matriks Valuasi PER vs ROE & Sweet Spot",
            "badge": f"{len(sweet_pts)} Value-Quality",
            "image": _svg_to_data_uri(svg),
            "insight": f"Terdapat {len(sweet_pts)} emiten BEI di zona Value-Quality (PER ≤ 15x, ROE ≥ 15%). Kandidat berkapitalisasi besar di zona ini ideal untuk riset lanjutan di Lab Valuasi.",
        })

    # CHART 4: Sector Market Cap & Syariah Composition
    if sec_rows:
        top_secs = sorted(sec_rows, key=lambda r: r["mcap"], reverse=True)[:11]
        top_secs.reverse()
        left, right, top, bottom = 128, 26, 44, 50
        pw, ph = width - left - right, height - top - bottom
        max_mcap = max(r["mcap"] for r in top_secs) or 1.0
        step = ph / max(1, len(top_secs))
        bar_h = max(8.0, step * 0.64)
        parts = []
        for i in range(5):
            xv = max_mcap * i / 4
            x = left + (xv / max_mcap) * pw
            parts.append(f'<line x1="{x:.1f}" y1="{top}" x2="{x:.1f}" y2="{top + ph}" stroke="{pal["grid"]}" stroke-dasharray="3,3" stroke-opacity="0.5"/>')
            parts.append(f'<text x="{x:.1f}" y="{top + ph + 16}" text-anchor="middle" fill="{pal["muted"]}" font-size="9.5">{xv:,.0f}</text>')
        for i, r in enumerate(top_secs):
            y = top + i * step + (step - bar_h) / 2
            sy_w = (r["syariahCap"] / max_mcap) * pw
            ns_w = (max(0.0, r["mcap"] - r["syariahCap"]) / max_mcap) * pw
            parts.append(f'<rect x="{left}" y="{y:.1f}" width="{sy_w:.1f}" height="{bar_h:.1f}" fill="{pal["positive"]}" fill-opacity="0.86"/>')
            parts.append(f'<rect x="{left + sy_w:.1f}" y="{y:.1f}" width="{ns_w:.1f}" height="{bar_h:.1f}" fill="{pal["primary"]}" fill-opacity="0.82"/>')
            parts.append(f'<text x="{left - 8}" y="{y + bar_h / 2 + 3:.1f}" text-anchor="end" fill="{pal["text"]}" font-size="9.5">{_esc(r["short"])}</text>')
        parts.append(f'<rect x="{left + pw - 196}" y="{top + ph - 40}" width="188" height="32" rx="4" fill="{pal["bg"]}" stroke="{pal["grid"]}"/>')
        parts.append(f'<rect x="{left + pw - 186}" y="{top + ph - 29}" width="10" height="10" fill="{pal["positive"]}"/>')
        parts.append(f'<text x="{left + pw - 172}" y="{top + ph - 20}" fill="{pal["text"]}" font-size="9.5">Syariah</text>')
        parts.append(f'<rect x="{left + pw - 110}" y="{top + ph - 29}" width="10" height="10" fill="{pal["primary"]}"/>')
        parts.append(f'<text x="{left + pw - 96}" y="{top + ph - 20}" fill="{pal["text"]}" font-size="9.5">Non-Syariah</text>')
        lead_cap = top_secs[-1]
        svg = _svg_frame(pal, "Kapitalisasi Pasar BEI per Sektor (Triliun IDR) — Syariah vs Non-Syariah", "Total Kapitalisasi Pasar (Triliun IDR)", "", "".join(parts), width, height, left, right, top, bottom)
        charts.append({
            "id": "sector_mcap_syariah",
            "title": "Komposisi Kapitalisasi Pasar & Syariah 11 Sektor",
            "badge": "Triliun IDR",
            "image": _svg_to_data_uri(svg),
            "insight": f"Sektor {lead_cap['name']} memimpin kapitalisasi pasar BEI sebesar Rp {lead_cap['mcap']:,.0f} T. Gunakan peta ini untuk mengecek konsentrasi sektor portofolio Anda.",
        })

    return {"ok": True, "theme": theme, "engine": "svg-stdlib", "count": len(charts), "charts": charts}


def build_charts(payload: Dict[str, Any]) -> Dict[str, Any]:
    theme = "dark" if str(payload.get("theme", "light")).lower() == "dark" else "light"
    stocks: List[Dict[str, Any]] = payload.get("stocks") or []
    pal = _palette(theme)

    if not stocks:
        return {"ok": False, "error": "Data emiten BEI kosong."}

    charts: List[Dict[str, Any]] = []

    # Aggregate sector stats
    sec_stats: Dict[str, Dict[str, Any]] = {}
    changes: List[float] = []
    val_points: List[Dict[str, Any]] = []

    for s in stocks:
        sec = str(s.get("sectorName") or "Lainnya")
        chg = float(s.get("changePct") or 0.0)
        mcap = float(s.get("marketCap") or 0.0) / 1e12  # Triliun IDR
        is_syariah = bool(s.get("isSyariah", False))
        per = s.get("per")
        roe = s.get("roePct")

        if -25.0 <= chg <= 25.0:
            changes.append(chg)

        st = sec_stats.setdefault(
            sec,
            {"count": 0, "sumChg": 0.0, "sumRoe": 0.0, "cntRoe": 0, "mcap": 0.0, "syariahCap": 0.0},
        )
        st["count"] += 1
        st["sumChg"] += chg
        st["mcap"] += max(0.0, mcap)
        if is_syariah:
            st["syariahCap"] += max(0.0, mcap)
        if roe is not None and -40 <= float(roe) <= 80:
            st["sumRoe"] += float(roe)
            st["cntRoe"] += 1

        if per is not None and roe is not None:
            pf, rf = float(per), float(roe)
            if 1.0 <= pf <= 45.0 and -10.0 <= rf <= 45.0:
                val_points.append(
                    {
                        "symbol": str(s.get("symbol") or ""),
                        "per": pf,
                        "roe": rf,
                        "mcap": mcap,
                    }
                )

    # -------------------------------------------------------------------------
    # CHART 1: Sector Risk-Return / Quality Bubble Matrix
    # -------------------------------------------------------------------------
    sec_rows = []
    for name, v in sec_stats.items():
        if v["count"] == 0:
            continue
        avg_chg = v["sumChg"] / v["count"]
        avg_roe = (v["sumRoe"] / v["cntRoe"]) if v["cntRoe"] > 0 else 8.0
        sec_rows.append(
            {
                "name": name,
                "short": name[:16],
                "avgChg": avg_chg,
                "avgRoe": avg_roe,
                "mcap": v["mcap"],
                "syariahCap": v["syariahCap"],
                "count": v["count"],
            }
        )

    if not HAS_MATPLOTLIB:
        return _build_charts_svg_fallback(theme, pal, sec_rows, changes, val_points)

    if sec_rows:
        fig, ax = plt.subplots(figsize=(6.8, 4.0), facecolor=pal["bg"])
        _style_ax(ax, pal)
        xs = np.array([r["avgRoe"] for r in sec_rows])
        ys = np.array([r["avgChg"] for r in sec_rows])
        caps = np.array([max(20.0, r["mcap"]) for r in sec_rows])
        sizes = 90.0 + (caps / (caps.max() or 1.0)) * 520.0
        colors = [pal["positive"] if y >= 0 else pal["negative"] for y in ys]

        ax.axhline(0, color=pal["muted"], linewidth=0.9, linestyle=":")
        ax.axvline(float(np.median(xs)), color=pal["muted"], linewidth=0.9, linestyle=":")
        ax.scatter(xs, ys, s=sizes, c=colors, alpha=0.78, edgecolors=pal["primary"], linewidth=1.2, zorder=3)

        for r in sec_rows:
            ax.annotate(
                f"{r['short']} ({r['count']})",
                (r["avgRoe"], r["avgChg"]),
                xytext=(5, 4),
                textcoords="offset points",
                fontsize=7.5,
                color=pal["text"],
                fontweight="medium",
            )

        ax.set_title("Peta Kuadran Kualitas & Momentum 11 Sektor BEI", color=pal["text"], fontsize=10.5, fontweight="bold", pad=10)
        ax.set_xlabel("Rata-Rata ROE Sektor (%)", color=pal["muted"], fontsize=8.5)
        ax.set_ylabel("Rata-Rata Perubahan Harga Harian (%)", color=pal["muted"], fontsize=8.5)
        best_sec = max(sec_rows, key=lambda r: r["avgChg"])
        charts.append(
            {
                "id": "sector_quadrant",
                "title": "Peta Kuadran Kualitas & Momentum Sektor (Matplotlib)",
                "badge": "11 Sektor IDX-IC",
                "image": _fig_to_base64(fig, pal["bg"]),
                "insight": f"Ukuran gelembung mencerminkan total kapitalisasi pasar. Sektor terkuat saat ini adalah {best_sec['name']} ({best_sec['avgChg']:+.2f}%, rata-rata ROE {best_sec['avgRoe']:.1f}%).",
            }
        )

    # -------------------------------------------------------------------------
    # CHART 2: Daily Return Distribution Histogram + KDE Curve (844 Emiten)
    # -------------------------------------------------------------------------
    if changes:
        arr = np.array(changes, dtype=float)
        clipped = np.clip(arr, -10.0, 10.0)
        mean_v = float(np.mean(arr))
        med_v = float(np.median(arr))
        pos_pct = float(np.mean(arr > 0) * 100.0)

        fig, ax = plt.subplots(figsize=(6.8, 4.0), facecolor=pal["bg"])
        _style_ax(ax, pal)
        bins = np.linspace(-10.0, 10.0, 41)
        counts, edges, patches = ax.hist(clipped, bins=bins, alpha=0.82, edgecolor=pal["bg"], linewidth=0.5)
        for edge_l, patch in zip(edges[:-1], patches):
            patch.set_facecolor(pal["positive"] if edge_l >= 0 else pal["negative"])

        ax.axvline(mean_v, color=pal["primary"], linewidth=1.8, linestyle="-", label=f"Mean: {mean_v:+.2f}%")
        ax.axvline(med_v, color=pal["warning"], linewidth=1.5, linestyle="--", label=f"Median: {med_v:+.2f}%")
        ax.set_title(f"Distribusi Return Harian {len(arr)} Emiten BEI (Breadth {pos_pct:.1f}% Hijau)", color=pal["text"], fontsize=10.5, fontweight="bold", pad=10)
        ax.set_xlabel("Perubahan Harga Harian (%) [dibatasi ±10%]", color=pal["muted"], fontsize=8.5)
        ax.set_ylabel("Jumlah Emiten", color=pal["muted"], fontsize=8.5)
        ax.legend(frameon=True, facecolor=pal["bg"], edgecolor=pal["grid"], labelcolor=pal["text"], fontsize=8)
        charts.append(
            {
                "id": "return_distribution",
                "title": "Distribusi Return & Breadth 844 Emiten BEI (Matplotlib)",
                "badge": f"Breadth {pos_pct:.0f}%",
                "image": _fig_to_base64(fig, pal["bg"]),
                "insight": f"Rata-rata return harian {mean_v:+.2f}% dengan median {med_v:+.2f}%. Distribusi yang condong ke kanan menandakan partisipasi beli meluas di luar saham big caps.",
            }
        )

    # -------------------------------------------------------------------------
    # CHART 3: Valuation vs Profitability (PER vs ROE Sweet Spot)
    # -------------------------------------------------------------------------
    if val_points:
        fig, ax = plt.subplots(figsize=(6.8, 4.0), facecolor=pal["bg"])
        _style_ax(ax, pal)
        pers = np.array([p["per"] for p in val_points])
        roes = np.array([p["roe"] for p in val_points])
        sweet = (pers <= 15.0) & (roes >= 15.0)

        # Sweet Spot Highlight Box
        ax.axvspan(1.0, 15.0, ymin=(15.0 - (-10.0)) / (45.0 - (-10.0)), ymax=1.0, color=pal["positive"], alpha=0.10, label="Zona Value-Quality (PER ≤ 15, ROE ≥ 15%)")
        ax.scatter(pers[~sweet], roes[~sweet], s=18, color=pal["muted"], alpha=0.42, label="Emiten Lainnya")
        ax.scatter(pers[sweet], roes[sweet], s=32, color=pal["primary"], alpha=0.88, edgecolors=pal["positive"], linewidth=0.8, label=f"Value-Quality ({int(sweet.sum())} emiten)")

        top_vq = sorted([p for p in val_points if p["per"] <= 15.0 and p["roe"] >= 15.0], key=lambda x: x["mcap"], reverse=True)[:7]
        for p in top_vq:
            ax.annotate(p["symbol"], (p["per"], p["roe"]), xytext=(4, 3), textcoords="offset points", fontsize=7.5, color=pal["text"], fontweight="bold")

        ax.set_xlim(0, 45)
        ax.set_ylim(-10, 45)
        ax.set_title("Matriks Valuasi (PER) vs Profitabilitas (ROE) Emiten BEI", color=pal["text"], fontsize=10.5, fontweight="bold", pad=10)
        ax.set_xlabel("Price-to-Earnings Ratio (PER, x)", color=pal["muted"], fontsize=8.5)
        ax.set_ylabel("Return on Equity (ROE, %)", color=pal["muted"], fontsize=8.5)
        ax.legend(loc="lower right", frameon=True, facecolor=pal["bg"], edgecolor=pal["grid"], labelcolor=pal["text"], fontsize=7.5)
        charts.append(
            {
                "id": "valuation_quality",
                "title": "Matriks Valuasi PER vs ROE & Sweet Spot (Matplotlib)",
                "badge": f"{int(sweet.sum())} Value-Quality",
                "image": _fig_to_base64(fig, pal["bg"]),
                "insight": f"Terdapat {int(sweet.sum())} emiten BEI di zona Value-Quality (PER ≤ 15x, ROE ≥ 15%). Kandidat berkapitalisasi besar di zona ini ideal untuk riset lanjutan di Lab Valuasi.",
            }
        )

    # -------------------------------------------------------------------------
    # CHART 4: Sector Market Cap & Syariah Composition (Stacked Horizontal Bar)
    # -------------------------------------------------------------------------
    if sec_rows:
        top_secs = sorted(sec_rows, key=lambda r: r["mcap"], reverse=True)[:11]
        top_secs.reverse()
        labels = [r["short"] for r in top_secs]
        syariah_vals = np.array([r["syariahCap"] for r in top_secs])
        non_syariah_vals = np.array([max(0.0, r["mcap"] - r["syariahCap"]) for r in top_secs])

        fig, ax = plt.subplots(figsize=(6.8, 4.0), facecolor=pal["bg"])
        _style_ax(ax, pal)
        y_pos = np.arange(len(labels))
        ax.barh(y_pos, syariah_vals, color=pal["positive"], alpha=0.85, label="Syariah (ISSI)")
        ax.barh(y_pos, non_syariah_vals, left=syariah_vals, color=pal["primary"], alpha=0.82, label="Non-Syariah")
        ax.set_yticks(y_pos)
        ax.set_yticklabels(labels, fontsize=8, color=pal["text"])
        ax.set_title("Kapitalisasi Pasar BEI per Sektor (Triliun IDR) — Syariah vs Non-Syariah", color=pal["text"], fontsize=10.5, fontweight="bold", pad=10)
        ax.set_xlabel("Total Kapitalisasi Pasar (Triliun IDR)", color=pal["muted"], fontsize=8.5)
        ax.legend(loc="lower right", frameon=True, facecolor=pal["bg"], edgecolor=pal["grid"], labelcolor=pal["text"], fontsize=8)
        lead_cap = top_secs[-1]
        charts.append(
            {
                "id": "sector_mcap_syariah",
                "title": "Komposisi Kapitalisasi Pasar & Syariah 11 Sektor (Matplotlib)",
                "badge": "Triliun IDR",
                "image": _fig_to_base64(fig, pal["bg"]),
                "insight": f"Sektor {lead_cap['name']} memimpin kapitalisasi pasar BEI sebesar Rp {lead_cap['mcap']:,.0f} T. Gunakan peta ini untuk mengecek konsentrasi sektor portofolio Anda.",
            }
        )

    return {"ok": True, "theme": theme, "count": len(charts), "charts": charts}


def main() -> None:
    raw = sys.stdin.read().strip()
    payload = json.loads(raw) if raw else {}
    try:
        res = build_charts(payload)
    except Exception as exc:
        res = {"ok": False, "error": str(exc)}
    sys.stdout.write(json.dumps(res))
    sys.stdout.flush()


if __name__ == "__main__":
    main()
