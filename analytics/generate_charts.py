#!/usr/bin/env python3
"""Monochrome Apple-minimalist Matplotlib chart renderer for People Ops HR Analytics."""

from __future__ import annotations

import argparse
import io
import json
import sys
from pathlib import Path
from typing import Any

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as ticker
import numpy as np

# Pure Black, White, and Zinc Grayscale design tokens
PALETTE = {
    "bg": "#FFFFFF",
    "surface": "#FAFAFA",
    "border": "#E4E4E7",
    "grid": "#ECECF0",
    "ink": "#09090B",
    "charcoal": "#27272A",
    "slate": "#52525B",
    "muted": "#71717A",
    "silver": "#A1A1AA",
    "pale": "#E4E4E7",
}

CHART_KEYS = (
    "department-headcount",
    "attendance-trend",
    "leave-status",
    "leave-utilization",
)


def configure_style() -> None:
    plt.rcParams.update(
        {
            "figure.facecolor": PALETTE["bg"],
            "axes.facecolor": PALETTE["bg"],
            "axes.edgecolor": PALETTE["border"],
            "axes.linewidth": 0.9,
            "axes.titlesize": 12.5,
            "axes.titleweight": "bold",
            "axes.titlepad": 14,
            "axes.labelsize": 9.5,
            "axes.labelcolor": PALETTE["slate"],
            "xtick.color": PALETTE["slate"],
            "ytick.color": PALETTE["ink"],
            "xtick.labelsize": 8.5,
            "ytick.labelsize": 9,
            "font.family": "sans-serif",
            "font.sans-serif": ["Inter", "Segoe UI", "DejaVu Sans", "Arial"],
            "text.color": PALETTE["ink"],
            "legend.frameon": False,
            "legend.fontsize": 8.5,
            "savefig.facecolor": PALETTE["bg"],
            "savefig.edgecolor": PALETTE["bg"],
        }
    )


def style_axes(ax: plt.Axes, grid_axis: str = "x") -> None:
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    if grid_axis in ("x", "both"):
        ax.xaxis.grid(True, color=PALETTE["grid"], linestyle="-", linewidth=0.8)
    if grid_axis in ("y", "both"):
        ax.yaxis.grid(True, color=PALETTE["grid"], linestyle="-", linewidth=0.8)
    ax.set_axisbelow(True)
    ax.tick_params(length=0, pad=7)


def render_empty(ax: plt.Axes, title: str, message: str) -> None:
    ax.set_axis_off()
    ax.set_title(title, loc="left")
    ax.text(
        0.5,
        0.5,
        message,
        ha="center",
        va="center",
        fontsize=10,
        color=PALETTE["muted"],
        transform=ax.transAxes,
    )


def plot_department_headcount(ax: plt.Axes, data: dict[str, Any]) -> None:
    rows = data.get("departmentBreakdown") or []
    rows = sorted(rows, key=lambda r: (r.get("activeCount", 0) + r.get("inactiveCount", 0)))

    if not rows:
        render_empty(ax, "Headcount by Department", "No departments available.")
        return

    labels = [f"{r.get('departmentName', '')} ({r.get('departmentCode', '')})" for r in rows]
    active = np.array([int(r.get("activeCount", 0)) for r in rows])
    inactive = np.array([int(r.get("inactiveCount", 0)) for r in rows])
    y = np.arange(len(labels))
    bar_h = 0.54

    ax.barh(y, active, height=bar_h, color=PALETTE["ink"], label="Active")
    if inactive.sum() > 0:
        ax.barh(
            y,
            inactive,
            left=active,
            height=bar_h,
            color=PALETTE["pale"],
            edgecolor=PALETTE["slate"],
            linewidth=0.8,
            hatch="///",
            label="Inactive",
        )

    totals = active + inactive
    max_total = max(int(totals.max()), 1)
    ax.set_xlim(0, max_total * 1.28)
    ax.xaxis.set_major_locator(ticker.MaxNLocator(integer=True))
    ax.set_yticks(y, labels)
    ax.set_xlabel("Employees")
    ax.set_title("Headcount by Department", loc="left", pad=26)
    style_axes(ax, grid_axis="x")

    for idx, (act, inact, tot) in enumerate(zip(active, inactive, totals)):
        caption = f"{tot}" if inact == 0 else f"{act} active / {tot} total"
        ax.text(
            tot + max_total * 0.025,
            idx,
            caption,
            va="center",
            ha="left",
            fontsize=8.5,
            fontweight="semibold",
            color=PALETTE["ink"],
        )

    ax.legend(loc="lower left", bbox_to_anchor=(0.0, 1.01), ncol=2, frameon=False)


def plot_attendance_trend(ax: plt.Axes, data: dict[str, Any]) -> None:
    rows = data.get("attendanceDailyTrend") or []
    year = data.get("year", "")
    month = data.get("month", "")
    title = f"Daily Attendance Breakdown ({year}-{int(month):02d})" if year and month else "Daily Attendance Breakdown"

    if not rows:
        render_empty(ax, title, "No attendance records logged in this period.")
        return

    dates = [str(r.get("date", ""))[-2:] for r in rows]
    present = np.array([int(r.get("present", 0)) for r in rows])
    late = np.array([int(r.get("late", 0)) for r in rows])
    half_day = np.array([int(r.get("halfDay", 0)) for r in rows])
    on_leave = np.array([int(r.get("onLeave", 0)) for r in rows])
    absent = np.array([int(r.get("absent", 0)) for r in rows])
    totals = present + late + half_day + on_leave + absent

    x = np.arange(len(dates))
    width = 0.58

    series = [
        ("Present", present, PALETTE["ink"], None, PALETTE["ink"]),
        ("Late", late, PALETTE["slate"], None, PALETTE["slate"]),
        ("Half Day", half_day, PALETTE["silver"], None, PALETTE["silver"]),
        ("On Leave", on_leave, "#FFFFFF", "///", PALETTE["charcoal"]),
        ("Absent", absent, PALETTE["pale"], "xxx", PALETTE["ink"]),
    ]

    bottom = np.zeros(len(dates))
    for label, values, color, hatch, edge in series:
        if values.sum() > 0:
            ax.bar(
                x,
                values,
                width=width,
                bottom=bottom,
                color=color,
                edgecolor=edge,
                linewidth=0.75,
                hatch=hatch,
                label=label,
            )
            bottom += values

    # Overlay total trend line for quick scan
    if len(x) > 1:
        ax.plot(
            x,
            totals,
            color=PALETTE["ink"],
            linewidth=1.4,
            marker="o",
            markersize=4,
            markerfacecolor="#FFFFFF",
            markeredgewidth=1.4,
            label="Total Marked",
        )

    max_y = max(int(totals.max()), 1)
    ax.set_ylim(0, max_y * 1.18)
    ax.yaxis.set_major_locator(ticker.MaxNLocator(integer=True))
    ax.set_xticks(x, dates)
    ax.set_xlabel("Day of Month")
    ax.set_ylabel("Employees Marked")
    ax.set_title(title, loc="left", pad=36)
    style_axes(ax, grid_axis="y")

    for xi, tot in zip(x, totals):
        ax.text(
            xi,
            tot + max_y * 0.03,
            str(int(tot)),
            ha="center",
            va="bottom",
            fontsize=8,
            fontweight="semibold",
            color=PALETTE["ink"],
        )

    ax.legend(loc="lower left", bbox_to_anchor=(0.0, 1.01), ncol=3, frameon=False)


def plot_leave_status(ax: plt.Axes, data: dict[str, Any]) -> None:
    rows = data.get("leaveStatusBreakdown") or []
    if not rows or sum(int(r.get("requestCount", 0)) for r in rows) == 0:
        render_empty(ax, "Leave Requests by Status", "No leave requests recorded.")
        return

    order = {"APPROVED": 0, "PENDING": 1, "REJECTED": 2, "CANCELLED": 3}
    rows = sorted(rows, key=lambda r: order.get(str(r.get("status", "")).upper(), 99), reverse=True)

    labels = [str(r.get("status", "")).replace("_", " ").title() for r in rows]
    counts = np.array([int(r.get("requestCount", 0)) for r in rows])
    days = np.array([int(r.get("totalDays", 0)) for r in rows])

    fills = {
        "Approved": (PALETTE["ink"], None),
        "Pending": (PALETTE["slate"], None),
        "Rejected": (PALETTE["silver"], "///"),
        "Cancelled": (PALETTE["pale"], "..."),
    }

    y = np.arange(len(labels))
    max_c = max(int(counts.max()), 1)
    for idx, (label, cnt, day_cnt) in enumerate(zip(labels, counts, days)):
        color, hatch = fills.get(label, (PALETTE["charcoal"], None))
        ax.barh(
            idx,
            cnt,
            height=0.52,
            color=color,
            edgecolor=PALETTE["ink"],
            linewidth=0.8,
            hatch=hatch,
        )
        ax.text(
            cnt + max_c * 0.03,
            idx,
            f"{cnt} req · {day_cnt} d",
            va="center",
            ha="left",
            fontsize=8.5,
            fontweight="semibold",
            color=PALETTE["ink"],
        )

    ax.set_xlim(0, max_c * 1.42)
    ax.xaxis.set_major_locator(ticker.MaxNLocator(integer=True))
    ax.set_yticks(y, labels)
    ax.set_xlabel("Request Count")
    ax.set_title("Leave Requests by Status", loc="left")
    style_axes(ax, grid_axis="x")


def plot_leave_utilization(ax: plt.Axes, data: dict[str, Any]) -> None:
    rows = data.get("leaveTypeUtilization") or []
    if not rows:
        render_empty(ax, "Leave Type Days Requested vs. Annual Quota", "No leave types configured.")
        return

    rows = sorted(rows, key=lambda r: int(r.get("approvedDays", 0)) + int(r.get("pendingDays", 0)), reverse=True)
    labels = [f"{r.get('leaveName', '')}\n({r.get('leaveCode', '')})" for r in rows]
    approved = np.array([int(r.get("approvedDays", 0)) for r in rows])
    pending = np.array([int(r.get("pendingDays", 0)) for r in rows])
    quotas = np.array([int(r.get("annualQuotaPerEmployee", 0)) for r in rows])

    x = np.arange(len(labels))
    width = 0.28

    b1 = ax.bar(x - width / 2, approved, width=width, color=PALETTE["ink"], label="Approved Days")
    b2 = ax.bar(
        x - width / 2,
        pending,
        width=width,
        bottom=approved,
        color="#FFFFFF",
        edgecolor=PALETTE["ink"],
        linewidth=0.9,
        hatch="///",
        label="Pending Days",
    )
    b3 = ax.bar(
        x + width / 2,
        quotas,
        width=width,
        color=PALETTE["pale"],
        edgecolor=PALETTE["slate"],
        linewidth=0.8,
        label="Annual Quota / Emp",
    )

    max_v = max(int(max((approved + pending).max(), quotas.max())), 1)
    ax.set_ylim(0, max_v * 1.18)
    ax.yaxis.set_major_locator(ticker.MaxNLocator(integer=True))
    ax.set_xticks(x, labels)
    ax.set_ylabel("Days")
    ax.set_title("Leave Utilization vs. Annual Quota", loc="left", pad=26)
    style_axes(ax, grid_axis="y")

    for xi, app, pend, q in zip(x, approved, pending, quotas):
        used_total = int(app + pend)
        ax.text(
            xi - width / 2,
            used_total + max_v * 0.025,
            f"{used_total}d",
            ha="center",
            va="bottom",
            fontsize=8,
            fontweight="semibold",
            color=PALETTE["ink"],
        )
        ax.text(
            xi + width / 2,
            q + max_v * 0.025,
            f"{int(q)}d",
            ha="center",
            va="bottom",
            fontsize=8,
            color=PALETTE["slate"],
        )

    ax.legend(loc="lower left", bbox_to_anchor=(0.0, 1.01), ncol=3, frameon=False)


RENDERERS = {
    "department-headcount": plot_department_headcount,
    "attendance-trend": plot_attendance_trend,
    "leave-status": plot_leave_status,
    "leave-utilization": plot_leave_utilization,
}


def render_chart_bytes(chart_key: str, data: dict[str, Any], fmt: str = "png") -> bytes:
    if chart_key not in RENDERERS:
        raise ValueError(f"Unsupported chart '{chart_key}'. Expected one of: {', '.join(CHART_KEYS)}")

    configure_style()
    fig, ax = plt.subplots(figsize=(6.8, 4.1), dpi=150)
    try:
        RENDERERS[chart_key](ax, data)
        fig.tight_layout(pad=1.35)
        buf = io.BytesIO()
        fig.savefig(buf, format=fmt, dpi=150, bbox_inches="tight")
        return buf.getvalue()
    finally:
        plt.close(fig)
        plt.close("all")


def demo_payload() -> dict[str, Any]:
    return {
        "year": 2026,
        "month": 12,
        "departmentBreakdown": [
            {"departmentCode": "ENG", "departmentName": "Engineering", "activeCount": 2, "inactiveCount": 0},
            {"departmentCode": "FIN", "departmentName": "Finance", "activeCount": 1, "inactiveCount": 1},
            {"departmentCode": "HR", "departmentName": "Human Resources", "activeCount": 2, "inactiveCount": 0},
            {"departmentCode": "OPS", "departmentName": "Operations", "activeCount": 2, "inactiveCount": 0},
        ],
        "attendanceDailyTrend": [
            {"date": "2026-12-04", "present": 2, "late": 0, "halfDay": 0, "onLeave": 0, "absent": 0},
            {"date": "2026-12-05", "present": 1, "late": 1, "halfDay": 1, "onLeave": 1, "absent": 0},
            {"date": "2026-12-06", "present": 3, "late": 0, "halfDay": 0, "onLeave": 1, "absent": 0},
            {"date": "2026-12-07", "present": 4, "late": 1, "halfDay": 1, "onLeave": 0, "absent": 1},
        ],
        "leaveStatusBreakdown": [
            {"status": "APPROVED", "requestCount": 2, "totalDays": 5},
            {"status": "PENDING", "requestCount": 2, "totalDays": 4},
            {"status": "REJECTED", "requestCount": 1, "totalDays": 1},
            {"status": "CANCELLED", "requestCount": 1, "totalDays": 3},
        ],
        "leaveTypeUtilization": [
            {"leaveCode": "ANNUAL", "leaveName": "Annual Leave", "annualQuotaPerEmployee": 24, "approvedDays": 3, "pendingDays": 3},
            {"leaveCode": "SICK", "leaveName": "Sick Leave", "annualQuotaPerEmployee": 12, "approvedDays": 2, "pendingDays": 0},
            {"leaveCode": "PERSONAL", "leaveName": "Personal Leave", "annualQuotaPerEmployee": 6, "approvedDays": 0, "pendingDays": 1},
            {"leaveCode": "BEREAVE", "leaveName": "Bereavement", "annualQuotaPerEmployee": 5, "approvedDays": 0, "pendingDays": 0},
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate monochrome HR analytics charts using Matplotlib.")
    parser.add_argument("--chart", choices=CHART_KEYS, help="Chart key to render to stdout or --output.")
    parser.add_argument("--format", choices=("png", "svg"), default="png", help="Output image format.")
    parser.add_argument("--input", type=Path, help="Optional JSON file path (defaults to reading stdin).")
    parser.add_argument("--output", type=Path, help="Output file path (defaults to binary stdout when --chart is set).")
    parser.add_argument("--demo-dir", type=Path, help="Render all 4 demo charts into the given directory.")
    args = parser.parse_args()

    if args.demo_dir:
        args.demo_dir.mkdir(parents=True, exist_ok=True)
        payload = demo_payload()
        for key in CHART_KEYS:
            content = render_chart_bytes(key, payload, fmt=args.format)
            out_file = args.demo_dir / f"{key}.{args.format}"
            out_file.write_bytes(content)
            print(f"Generated {out_file}")
        return 0

    if not args.chart:
        parser.error("--chart is required unless --demo-dir is specified.")

    raw_json = args.input.read_text(encoding="utf-8") if args.input else sys.stdin.read()
    payload = json.loads(raw_json) if raw_json.strip() else demo_payload()
    rendered = render_chart_bytes(args.chart, payload, fmt=args.format)

    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(rendered)
    else:
        sys.stdout.buffer.write(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
