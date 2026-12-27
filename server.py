import json
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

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
from ai_core.models import CampusMap, Order, Robot, SCENARIOS
from ai_core.simulation import online_replan_step, step_dynamic_obstacles
from ai_core.uninformed import bfs_search, dfs_search, ucs_search

app = FastAPI(title="CampusDeliveryAI API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _build_map_for_scenario(scenario_id: str | None = None, extra_crowded: list[list[int]] | None = None) -> CampusMap:
    crowded = [tuple(c) for c in extra_crowded] if extra_crowded else []
    if scenario_id and scenario_id in SCENARIOS:
        sc_crowded = SCENARIOS[scenario_id].get("extra_crowded", [])
        if not crowded and sc_crowded:
            crowded = [tuple(c) for c in sc_crowded]
    return CampusMap(extra_crowded=crowded)


def _serialize_scenario(sc: dict) -> dict:
    return {
        "id": sc["id"],
        "name": sc["name"],
        "description": sc["description"],
        "robots": [r.to_dict() for r in sc["robots"]],
        "orders": [o.to_dict() for o in sc["orders"]],
        "dynamic_obstacles": [ob.to_dict() for ob in sc["dynamic_obstacles"]],
        "blocked_cells": [list(b) for b in sc["blocked_cells"]],
        "extra_crowded": [list(c) for c in sc["extra_crowded"]],
    }


def _to_robots(raw_robots: list[dict] | None, scenario_id: str) -> list[Robot]:
    if not raw_robots:
        return list(SCENARIOS.get(scenario_id, SCENARIOS["scenario_1"])["robots"])
    result = []
    for r in raw_robots:
        result.append(
            Robot(
                id=r["id"],
                name=r.get("name", r["id"]),
                color=r.get("color", "#22C55E"),
                pos=tuple(r["pos"]),
                battery=float(r["battery"]),
                max_load=float(r["max_load"]),
                current_load=float(r.get("current_load", 0.0)),
                allowed_zones=list(r.get("allowed_zones", ["NORTH", "WEST", "CENTER", "EAST", "SOUTH"])),
                sensor_radius=int(r.get("sensor_radius", 3)),
            )
        )
    return result


def _to_orders(raw_orders: list[dict] | None, scenario_id: str) -> list[Order]:
    if not raw_orders:
        return list(SCENARIOS.get(scenario_id, SCENARIOS["scenario_1"])["orders"])
    result = []
    for o in raw_orders:
        result.append(
            Order(
                id=o["id"],
                item_name=o.get("item_name", o["id"]),
                target_building=o.get("target_building", "LAB_AI"),
                target_pos=tuple(o["target_pos"]),
                target_zone=o.get("target_zone", "CENTER"),
                weight=float(o.get("weight", 1.0)),
                deadline=int(o.get("deadline", 40)),
                priority=int(o.get("priority", 1)),
            )
        )
    return result


class AssignCSPRequest(BaseModel):
    scenario_id: str = "scenario_1"
    mode: str = "ac3"
    robots: list[dict[str, Any]] | None = None
    orders: list[dict[str, Any]] | None = None
    current_assignments: dict[str, str] | None = None
    dynamic_blocks: list[list[int]] | None = None


class OptimizeRouteRequest(BaseModel):
    scenario_id: str = "scenario_1"
    robot_id: str = "R1"
    robot: dict[str, Any] | None = None
    orders: list[dict[str, Any]] | None = None
    order_ids: list[str] | None = None
    method: str = "sa"
    dynamic_blocks: list[list[int]] | None = None


class PathfindRequest(BaseModel):
    scenario_id: str = "scenario_1"
    start: list[int]
    goal: list[int]
    algo: str = "astar"
    heuristic_mode: str = "manhattan"
    dynamic_blocks: list[list[int]] | None = None
    extra_crowded: list[list[int]] | None = None


class StepDynamicRequest(BaseModel):
    scenario_id: str = "scenario_3"
    robot_state: dict[str, Any]
    goal: list[int]
    current_path: list[list[int]] = Field(default_factory=list)
    known_blocks: list[list[int]] = Field(default_factory=list)
    actual_blocks: list[list[int]] = Field(default_factory=list)
    obstacles: list[dict[str, Any]] = Field(default_factory=list)
    all_robot_positions: list[list[int]] = Field(default_factory=list)
    adversarial_algo: str = "alphabeta"
    depth: int = 3


class ComplexDemoRequest(BaseModel):
    scenario_id: str = "scenario_3"
    demo_type: str = "all"
    start: list[int] = Field(default_factory=lambda: [11, 3])
    goal: list[int] = Field(default_factory=lambda: [11, 5])
    slippery_cells: list[list[int]] = Field(default_factory=lambda: [[11, 4], [8, 5]])
    sensorless_belief: list[list[int]] = Field(default_factory=lambda: [[5, 5], [6, 5], [8, 5]])
    sensorless_goal: list[int] = Field(default_factory=lambda: [5, 4])
    po_belief: list[list[int]] = Field(default_factory=lambda: [[10, 5], [11, 5], [12, 5]])
    po_goal: list[int] = Field(default_factory=lambda: [11, 3])


@app.get("/api/campus-init")
def get_campus_init():
    campus_map = _build_map_for_scenario("scenario_1")
    scenarios_payload = {k: _serialize_scenario(v) for k, v in SCENARIOS.items()}
    return {
        "map": campus_map.to_dict(),
        "scenarios": scenarios_payload,
    }


@app.post("/api/assign-csp")
def post_assign_csp(req: AssignCSPRequest):
    campus_map = _build_map_for_scenario(req.scenario_id)
    robots = _to_robots(req.robots, req.scenario_id)
    orders = _to_orders(req.orders, req.scenario_id)
    blocks = [tuple(b) for b in (req.dynamic_blocks or [])]
    return solve_order_assignment(
        campus_map,
        robots,
        orders,
        mode=req.mode,
        current_assignments=req.current_assignments,
        dynamic_blocks=blocks,
    )


@app.post("/api/optimize-route")
def post_optimize_route(req: OptimizeRouteRequest):
    campus_map = _build_map_for_scenario(req.scenario_id)
    sc = SCENARIOS.get(req.scenario_id, SCENARIOS["scenario_1"])
    if req.robot:
        robot = _to_robots([req.robot], req.scenario_id)[0]
    else:
        matched = [r for r in sc["robots"] if r.id == req.robot_id]
        robot = matched[0] if matched else sc["robots"][0]
    if req.orders:
        orders = _to_orders(req.orders, req.scenario_id)
    elif req.order_ids:
        id_set = set(req.order_ids)
        orders = [o for o in sc["orders"] if o.id in id_set]
    else:
        orders = list(sc["orders"][:3])
    blocks = [tuple(b) for b in (req.dynamic_blocks or [])]
    return optimize_delivery_sequence(
        campus_map,
        robot,
        orders,
        method=req.method,
        dynamic_blocks=blocks,
    )


@app.post("/api/pathfind")
def post_pathfind(req: PathfindRequest):
    campus_map = _build_map_for_scenario(req.scenario_id, req.extra_crowded)
    blocks = [tuple(b) for b in (req.dynamic_blocks or [])]
    start = tuple(req.start)
    goal = tuple(req.goal)
    algo_key = req.algo.strip().lower()
    if algo_key == "bfs":
        res = bfs_search(campus_map, start, goal, dynamic_blocks=blocks)
    elif algo_key == "dfs":
        res = dfs_search(campus_map, start, goal, dynamic_blocks=blocks)
    elif algo_key == "ucs":
        res = ucs_search(campus_map, start, goal, dynamic_blocks=blocks)
    elif algo_key in ("greedy", "gbfs"):
        res = greedy_best_first_search(campus_map, start, goal, dynamic_blocks=blocks)
    elif algo_key in ("astar", "a*", "a_star"):
        res = astar_search(campus_map, start, goal, dynamic_blocks=blocks, heuristic_mode=req.heuristic_mode)
    elif algo_key == "rbfs":
        res = rbfs_search(campus_map, start, goal, dynamic_blocks=blocks)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported pathfinding algo: {req.algo}")
    return {
        "algo": res["algo"],
        "found": res["found"],
        "path": [list(p) for p in res["path"]],
        "explored_cells": [list(c) for c in res["explored_cells"]],
        "total_cost": res["total_cost"],
        "battery_used": res["battery_used"],
        "nodes_expanded": res["nodes_expanded"],
        "max_frontier": res["max_frontier"],
        "time_ms": res["time_ms"],
    }


@app.post("/api/step-dynamic")
def post_step_dynamic(req: StepDynamicRequest):
    campus_map = _build_map_for_scenario(req.scenario_id)
    replan_res = online_replan_step(
        campus_map,
        req.robot_state,
        req.goal,
        req.current_path,
        req.known_blocks,
        req.actual_blocks,
    )
    adv_key = req.adversarial_algo.strip().lower()
    pos_for_adv = req.robot_state.get("pos", [11, 3])
    if adv_key == "minimax":
        adv_res = minimax_decision(
            campus_map,
            pos_for_adv,
            req.goal,
            req.obstacles,
            req.known_blocks,
            depth=req.depth,
        )
    elif adv_key == "expectimax":
        adv_res = expectimax_decision(
            campus_map,
            pos_for_adv,
            req.goal,
            req.obstacles,
            req.known_blocks,
            depth=req.depth,
        )
    else:
        adv_res = alphabeta_decision(
            campus_map,
            pos_for_adv,
            req.goal,
            req.obstacles,
            req.known_blocks,
            depth=req.depth,
        )
    robot_positions = list(req.all_robot_positions) if req.all_robot_positions else [pos_for_adv]
    updated_obstacles = step_dynamic_obstacles(
        campus_map,
        req.obstacles,
        robot_positions,
        req.actual_blocks,
    )
    return {
        "replan": replan_res,
        "adversarial": adv_res,
        "obstacles": updated_obstacles,
    }


@app.post("/api/complex-demo")
def post_complex_demo(req: ComplexDemoRequest):
    campus_map = _build_map_for_scenario(req.scenario_id)
    dtype = req.demo_type.strip().lower()
    if dtype == "and_or":
        return and_or_slippery_search(
            campus_map,
            req.start,
            req.goal,
            req.slippery_cells,
        )
    if dtype == "sensorless":
        return sensorless_search(
            campus_map,
            req.sensorless_belief,
            req.sensorless_goal,
        )
    if dtype in ("partially_observable", "belief"):
        return partially_observable_search(
            campus_map,
            req.po_belief,
            req.po_goal,
        )
    return {
        "and_or": and_or_slippery_search(
            campus_map,
            req.start,
            req.goal,
            req.slippery_cells,
        ),
        "sensorless": sensorless_search(
            campus_map,
            req.sensorless_belief,
            req.sensorless_goal,
        ),
        "partially_observable": partially_observable_search(
            campus_map,
            req.po_belief,
            req.po_goal,
        ),
    }


@app.get("/api/benchmark")
def get_benchmark():
    results_path = Path(__file__).resolve().parent / "benchmark" / "results" / "benchmark_results.json"
    if results_path.exists():
        with results_path.open("r", encoding="utf-8") as f:
            return json.load(f)
    campus_map = _build_map_for_scenario("scenario_1")
    start = (11, 3)
    goal = (5, 8)
    algos = [
        ("BFS", bfs_search(campus_map, start, goal)),
        ("DFS", dfs_search(campus_map, start, goal)),
        ("UCS", ucs_search(campus_map, start, goal)),
        ("Greedy", greedy_best_first_search(campus_map, start, goal)),
        ("A*", astar_search(campus_map, start, goal, heuristic_mode="manhattan")),
        ("RBFS", rbfs_search(campus_map, start, goal)),
    ]
    return {
        "search_comparison": [
            {
                "algo": name,
                "found": res["found"],
                "total_cost": res["total_cost"],
                "nodes_expanded": res["nodes_expanded"],
                "max_frontier": res["max_frontier"],
                "time_ms": res["time_ms"],
            }
            for name, res in algos
        ]
    }


FRONTEND_DIST = Path(__file__).resolve().parent / "frontend" / "dist"
if FRONTEND_DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST), html=True), name="frontend")
