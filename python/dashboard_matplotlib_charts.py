#!/usr/bin/env python3
"""
WealthRio — Python Matplotlib Executive Dashboard Chart Engine
===============================================================
Generates high-DPI (150 DPI) institutional financial charts using Matplotlib
styled with the Mercury (awesome-design-md) color tokens (Light & Dark modes).
"""

from __future__ import annotations

import base64
import io
import json
import sys
import warnings
from typing import Any, Dict, List

warnings.filterwarnings("ignore")

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np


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
