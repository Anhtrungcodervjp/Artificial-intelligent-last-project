from collections import deque
from heapq import heappop, heappush
from itertools import count
import time


def _normalize_blocks(dynamic_blocks) -> set[tuple[int, int]]:
    if not dynamic_blocks:
        return set()
    return {tuple(p) for p in dynamic_blocks}


def _reconstruct_path(
    parent: dict[tuple[int, int], tuple[int, int] | None],
    goal: tuple[int, int],
) -> list[tuple[int, int]]:
    path = []
    cur: tuple[int, int] | None = goal
    while cur is not None:
        path.append(cur)
        cur = parent.get(cur)
    path.reverse()
    return path


def _compute_path_metrics(campus_map, path: list[tuple[int, int]]) -> tuple[int, float]:
    if len(path) <= 1:
        return 0, 0.0
    total_cost = 0
    battery_used = 0.0
    for x, y in path[1:]:
        total_cost += campus_map.step_cost(x, y)
        battery_used += campus_map.battery_cost(x, y)
    return total_cost, round(battery_used, 2)


def _make_result(
    algo: str,
    found: bool,
    path: list[tuple[int, int]],
    explored_cells: list[tuple[int, int]],
    campus_map,
    nodes_expanded: int,
    max_frontier: int,
    start_time: float,
) -> dict:
    total_cost, battery_used = _compute_path_metrics(campus_map, path) if found else (0, 0.0)
    elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 3)
    return {
        "algo": algo,
        "found": found,
        "path": path,
        "explored_cells": explored_cells,
        "total_cost": total_cost,
        "battery_used": battery_used,
        "nodes_expanded": nodes_expanded,
        "max_frontier": max_frontier,
        "time_ms": elapsed_ms,
    }


def bfs_search(campus_map, start, goal, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("BFS", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("BFS", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    frontier = deque([start_pos])
    visited = {start_pos}
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start_pos: None}
    explored_cells: list[tuple[int, int]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        current = frontier.popleft()
        explored_cells.append(current)

        for nxt in campus_map.neighbors(current, blocks):
            if nxt in visited:
                continue
            visited.add(nxt)
            parent[nxt] = current
            if nxt == goal_pos:
                path = _reconstruct_path(parent, goal_pos)
                return _make_result("BFS", True, path, explored_cells, campus_map, len(explored_cells), max_frontier, t0)
            frontier.append(nxt)

    return _make_result("BFS", False, [], explored_cells, campus_map, len(explored_cells), max_frontier, t0)


def dfs_search(campus_map, start, goal, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("DFS", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("DFS", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    stack = [start_pos]
    visited = {start_pos}
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start_pos: None}
    explored_cells: list[tuple[int, int]] = []
    max_frontier = 1

    while stack:
        max_frontier = max(max_frontier, len(stack))
        current = stack.pop()
        explored_cells.append(current)

        if current == goal_pos:
            path = _reconstruct_path(parent, goal_pos)
            return _make_result("DFS", True, path, explored_cells, campus_map, len(explored_cells), max_frontier, t0)

        for nxt in reversed(campus_map.neighbors(current, blocks)):
            if nxt in visited:
                continue
            visited.add(nxt)
            parent[nxt] = current
            stack.append(nxt)

    return _make_result("DFS", False, [], explored_cells, campus_map, len(explored_cells), max_frontier, t0)


def ucs_search(campus_map, start, goal, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("UCS", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("UCS", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    order = count()
    frontier: list[tuple[int, int, tuple[int, int]]] = [(0, next(order), start_pos)]
    best_cost: dict[tuple[int, int], int] = {start_pos: 0}
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start_pos: None}
    explored_set: set[tuple[int, int]] = set()
    explored_cells: list[tuple[int, int]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        g_val, _, current = heappop(frontier)
        if current in explored_set:
            continue
        explored_set.add(current)
        explored_cells.append(current)

        if current == goal_pos:
            path = _reconstruct_path(parent, goal_pos)
            return _make_result("UCS", True, path, explored_cells, campus_map, len(explored_cells), max_frontier, t0)

        for nxt in campus_map.neighbors(current, blocks):
            if nxt in explored_set:
                continue
            new_g = g_val + campus_map.step_cost(nxt[0], nxt[1])
            if new_g < best_cost.get(nxt, 10**9):
                best_cost[nxt] = new_g
                parent[nxt] = current
                heappush(frontier, (new_g, next(order), nxt))

    return _make_result("UCS", False, [], explored_cells, campus_map, len(explored_cells), max_frontier, t0)
