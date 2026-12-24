import csv
import json
import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from ai_core.adversarial import (
    alphabeta_decision,
    expectimax_decision,
    minimax_decision,
)
from ai_core.complex_env import (
    and_or_slippery_search,
    partially_observable_search,
    sensorless_search,
)
from ai_core.csp import solve_order_assignment
from ai_core.informed import astar_search, greedy_best_first_search, rbfs_search
from ai_core.local_search import optimize_delivery_sequence
from ai_core.models import CampusMap, SCENARIOS
from ai_core.uninformed import bfs_search, dfs_search, ucs_search


def run_all_benchmarks():
    results_dir = ROOT_DIR / "benchmark" / "results"
    charts_dir = results_dir / "charts"
    results_dir.mkdir(parents=True, exist_ok=True)
    charts_dir.mkdir(parents=True, exist_ok=True)

    campus_default = CampusMap()
    search_start = (11, 3)
    search_goal = (5, 8)
    search_algos = [
        ("BFS", bfs_search(campus_default, search_start, search_goal)),
        ("DFS", dfs_search(campus_default, search_start, search_goal)),
        ("UCS", ucs_search(campus_default, search_start, search_goal)),
        ("Greedy", greedy_best_first_search(campus_default, search_start, search_goal)),
        ("A*", astar_search(campus_default, search_start, search_goal, heuristic_mode="manhattan")),
        ("RBFS", rbfs_search(campus_default, search_start, search_goal)),
    ]
    search_comparison = []
    for label, res in search_algos:
        search_comparison.append(
            {
                "algo": label,
                "found": res["found"],
                "path_length": len(res["path"]),
                "total_cost": res["total_cost"],
                "battery_used": res["battery_used"],
                "nodes_expanded": res["nodes_expanded"],
                "max_frontier": res["max_frontier"],
                "time_ms": res["time_ms"],
            }
        )

    scenario_benchmarks = {}
    local_search_rows = []
    csp_rows = []

    for sc_id, sc in SCENARIOS.items():
        sc_map = CampusMap(extra_crowded=sc.get("extra_crowded", []))
        blocks = sc.get("blocked_cells", [])
        robots = sc["robots"]
        orders = sc["orders"]

        csp_modes = {}
        for mode in ("ac3", "bt_fc", "min_conflicts"):
            csp_res = solve_order_assignment(sc_map, robots, orders, mode=mode, dynamic_blocks=blocks)
            csp_modes[mode] = {
                "valid": csp_res["valid"],
                "steps": csp_res["steps"],
                "nodes_visited": csp_res["nodes_visited"],
                "time_ms": csp_res["time_ms"],
                "assignments": csp_res["assignments"],
            }
            csp_rows.append(
                {
                    "scenario": sc_id,
                    "mode": mode,
                    "valid": csp_res["valid"],
                    "steps": csp_res["steps"],
                    "nodes_visited": csp_res["nodes_visited"],
                    "time_ms": csp_res["time_ms"],
                }
            )

        ls_modes = {}
        sample_orders = orders[:4]
        for method in ("hc", "beam", "sa"):
            ls_res = optimize_delivery_sequence(sc_map, robots[0], sample_orders, method=method, dynamic_blocks=blocks)
            ls_modes[method] = {
                "initial_cost": ls_res["initial_cost"],
                "optimized_cost": ls_res["optimized_cost"],
                "saved_percent": ls_res["saved_percent"],
                "iterations": ls_res["iterations"],
                "time_ms": ls_res["time_ms"],
            }
            local_search_rows.append(
                {
                    "scenario": sc_id,
                    "method": method,
                    "initial_cost": ls_res["initial_cost"],
                    "optimized_cost": ls_res["optimized_cost"],
                    "saved_percent": ls_res["saved_percent"],
                    "iterations": ls_res["iterations"],
                    "time_ms": ls_res["time_ms"],
                }
            )

        scenario_benchmarks[sc_id] = {
            "name": sc["name"],
            "csp": csp_modes,
            "local_search": ls_modes,
        }

    sc3 = SCENARIOS["scenario_3"]
    sc3_map = CampusMap(extra_crowded=sc3.get("extra_crowded", []))
    adv_results = []
    for name, fn in (
        ("Minimax", minimax_decision),
        ("Alpha-Beta", alphabeta_decision),
        ("Expectimax", expectimax_decision),
    ):
        res = fn(sc3_map, (11, 3), (11, 5), sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
        adv_results.append(
            {
                "algo": name,
                "chosen_label": res["chosen_label"],
                "best_score": res["best_score"],
                "nodes_evaluated": res["nodes_evaluated"],
                "pruned_branches": res["pruned_branches"],
            }
        )

    and_or_demo = and_or_slippery_search(sc3_map, (11, 3), (11, 5), [(11, 4), (8, 5)])
    sensorless_demo = sensorless_search(sc3_map, [(5, 5), (6, 5), (8, 5)], (5, 4))
    po_demo = partially_observable_search(sc3_map, [(10, 5), (11, 5), (12, 5)], (11, 3))

    payload = {
        "total_algorithms": 18,
        "groups": 6,
        "algorithms_per_group": 3,
        "search_route": {"start": list(search_start), "goal": list(search_goal)},
        "search_comparison": search_comparison,
        "scenarios": scenario_benchmarks,
        "adversarial_comparison": adv_results,
        "complex_env": {
            "and_or": {
                "found": and_or_demo["found"],
                "nodes_expanded": and_or_demo["nodes_expanded"],
                "contingency_branches": and_or_demo["contingency_branches"],
                "time_ms": and_or_demo["time_ms"],
            },
            "sensorless": {
                "found": sensorless_demo["found"],
                "nodes_expanded": sensorless_demo["nodes_expanded"],
                "plan_actions": sensorless_demo["plan_actions"],
                "final_belief": sensorless_demo["final_belief"],
                "time_ms": sensorless_demo["time_ms"],
            },
            "partially_observable": {
                "found": po_demo["found"],
                "nodes_expanded": po_demo["nodes_expanded"],
                "belief_states_count": po_demo["belief_states_count"],
                "time_ms": po_demo["time_ms"],
            },
        },
    }

    json_path = results_dir / "benchmark_results.json"
    with json_path.open("w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    csv_path = results_dir / "benchmark_summary.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["Group", "Scenario", "Algorithm", "PrimaryMetric", "SecondaryMetric", "TimeMs"])
        for row in search_comparison:
            writer.writerow(["Search", "scenario_1", row["algo"], row["nodes_expanded"], row["total_cost"], row["time_ms"]])
        for row in local_search_rows:
            writer.writerow(["LocalSearch", row["scenario"], row["method"], row["optimized_cost"], row["saved_percent"], row["time_ms"]])
        for row in csp_rows:
            writer.writerow(["CSP", row["scenario"], row["mode"], row["nodes_visited"], row["steps"], row["time_ms"]])
        for row in adv_results:
            writer.writerow(["Adversarial", "scenario_3", row["algo"], row["nodes_evaluated"], row["pruned_branches"], 0.0])
        writer.writerow(["ComplexEnv", "scenario_3", "AND-OR", and_or_demo["nodes_expanded"], and_or_demo["contingency_branches"], and_or_demo["time_ms"]])
        writer.writerow(["ComplexEnv", "scenario_3", "Sensorless", sensorless_demo["nodes_expanded"], len(sensorless_demo["plan_actions"]), sensorless_demo["time_ms"]])
        writer.writerow(["ComplexEnv", "scenario_3", "PartiallyObservable", po_demo["nodes_expanded"], po_demo["belief_states_count"], po_demo["time_ms"]])

    _generate_charts(charts_dir, search_comparison, local_search_rows, csp_rows, adv_results)
    return payload


def _generate_charts(charts_dir, search_comparison, local_search_rows, csp_rows, adv_results):
    plt.rcParams["font.sans-serif"] = ["DejaVu Sans", "Arial"]
    plt.rcParams["axes.unicode_minus"] = False

    algos = [r["algo"] for r in search_comparison]
    nodes = [r["nodes_expanded"] for r in search_comparison]
    costs = [r["total_cost"] for r in search_comparison]

    fig, ax1 = plt.subplots(figsize=(9.6, 5.0), dpi=180)
    x = list(range(len(algos)))
    width = 0.36
    bars1 = ax1.bar([i - width / 2 for i in x], nodes, width, label="Số nút mở rộng", color="#38BDF8")
    ax1.set_ylabel("Số nút mở rộng (nodes)", color="#0284C7", fontsize=11, fontweight="bold")
    ax1.set_xticks(x)
    ax1.set_xticklabels(algos, fontsize=10, fontweight="bold")
    ax1.grid(axis="y", linestyle="--", alpha=0.35)

    ax2 = ax1.twinx()
    bars2 = ax2.bar([i + width / 2 for i in x], costs, width, label="Tổng chi phí đường đi", color="#22C55E")
    ax2.set_ylabel("Tổng chi phí đường đi (cost)", color="#16A34A", fontsize=11, fontweight="bold")

    for b in bars1:
        h = b.get_height()
        ax1.annotate(f"{int(h)}", xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=8.5)
    for b in bars2:
        h = b.get_height()
        ax2.annotate(f"{int(h)}", xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=8.5)

    plt.title("So sánh 3 Uninformed (BFS, DFS, UCS) & 3 Informed (Greedy, A*, RBFS)", fontsize=12, fontweight="bold", pad=12)
    lines1, labels1 = ax1.get_legend_handles_labels()
    lines2, labels2 = ax2.get_legend_handles_labels()
    ax1.legend(lines1 + lines2, labels1 + labels2, loc="upper right", frameon=True)
    fig.tight_layout()
    fig.savefig(charts_dir / "search_nodes_cost.png", dpi=180)
    plt.close(fig)

    sc1_ls = [r for r in local_search_rows if r["scenario"] == "scenario_1"]
    methods = [r["method"].upper() for r in sc1_ls]
    init_c = [r["initial_cost"] for r in sc1_ls]
    opt_c = [r["optimized_cost"] for r in sc1_ls]
    saved = [r["saved_percent"] for r in sc1_ls]

    fig, ax = plt.subplots(figsize=(8.8, 5.0), dpi=180)
    xm = list(range(len(methods)))
    w = 0.34
    b1 = ax.bar([i - w / 2 for i in xm], init_c, w, label="Chi phí ban đầu", color="#94A3B8")
    b2 = ax.bar([i + w / 2 for i in xm], opt_c, w, label="Chi phí sau tối ưu", color="#10B981")
    for idx, b in enumerate(b1):
        h = b.get_height()
        ax.annotate(f"{int(h)}", xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9)
    for idx, b in enumerate(b2):
        h = b.get_height()
        ax.annotate(f"{int(h)} (-{saved[idx]}%)", xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9, fontweight="bold", color="#047857")
    ax.set_xticks(xm)
    ax.set_xticklabels(methods, fontsize=10.5, fontweight="bold")
    ax.set_ylabel("Tổng chi phí tuyến giao hàng", fontsize=11, fontweight="bold")
    ax.set_title("Hiệu quả Tối ưu Thứ tự Giao hàng (Tìm kiếm Cục bộ - Kịch bản 1)", fontsize=12.5, fontweight="bold", pad=12)
    ax.grid(axis="y", linestyle="--", alpha=0.35)
    ax.legend(loc="upper right")
    fig.tight_layout()
    fig.savefig(charts_dir / "local_search_saving.png", dpi=180)
    plt.close(fig)

    sc2_csp = [r for r in csp_rows if r["scenario"] == "scenario_2"]
    fig, (ax_left, ax_right) = plt.subplots(1, 2, figsize=(11.2, 4.8), dpi=180)

    csp_labels = [r["mode"].upper() for r in sc2_csp]
    csp_nodes = [r["nodes_visited"] for r in sc2_csp]
    csp_bars = ax_left.bar(csp_labels, csp_nodes, color=["#22C55E", "#38BDF8", "#F59E0B"], width=0.5)
    for b in csp_bars:
        h = b.get_height()
        ax_left.annotate(f"{int(h)}", xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9.5, fontweight="bold")
    ax_left.set_title("CSP Phân công Đơn (Kịch bản 2 - Pin yếu)", fontsize=11, fontweight="bold")
    ax_left.set_ylabel("Số nút duyệt (nodes visited)", fontsize=10)
    ax_left.grid(axis="y", linestyle="--", alpha=0.35)

    adv_labels = [r["algo"] for r in adv_results]
    adv_nodes = [r["nodes_evaluated"] for r in adv_results]
    adv_pruned = [r["pruned_branches"] for r in adv_results]
    adv_bars = ax_right.bar(adv_labels, adv_nodes, color=["#EF4444", "#10B981", "#6366F1"], width=0.5)
    for idx, b in enumerate(adv_bars):
        h = b.get_height()
        note = f"{int(h)} (cắt {adv_pruned[idx]})" if adv_pruned[idx] > 0 else f"{int(h)}"
        ax_right.annotate(note, xy=(b.get_x() + b.get_width() / 2, h), xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9, fontweight="bold")
    ax_right.set_title("Tìm kiếm Đối kháng tại Giao lộ (Depth = 3)", fontsize=11, fontweight="bold")
    ax_right.set_ylabel("Số nút đánh giá (nodes evaluated)", fontsize=10)
    ax_right.grid(axis="y", linestyle="--", alpha=0.35)

    fig.suptitle("Hiệu năng Phân công CSP & Tìm kiếm Đối kháng", fontsize=12.5, fontweight="bold")
    fig.tight_layout()
    fig.savefig(charts_dir / "csp_adversarial_perf.png", dpi=180)
    plt.close(fig)


if __name__ == "__main__":
    run_all_benchmarks()
