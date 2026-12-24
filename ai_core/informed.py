from heapq import heappop, heappush
from itertools import count
import time

from .uninformed import _compute_path_metrics, _make_result, _normalize_blocks, _reconstruct_path


def manhattan_heuristic(a, b) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def terrain_heuristic(campus_map, a, b) -> float:
    ax, ay = int(a[0]), int(a[1])
    bx, by = int(b[0]), int(b[1])
    if (ax, ay) == (bx, by):
        return 0.0
    base = float(manhattan_heuristic((ax, ay), (bx, by)))
    extra = 2.0 if campus_map.cell_type(bx, by) == "CROWDED" else 0.0
    if base >= 2.0:
        nbrs = campus_map.neighbors((ax, ay))
        if nbrs and all(campus_map.cell_type(nx, ny) == "CROWDED" for nx, ny in nbrs):
            extra += 2.0
    return base + extra


def greedy_best_first_search(campus_map, start, goal, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("Greedy", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("Greedy", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    order = count()
    frontier: list[tuple[int, int, tuple[int, int]]] = [(manhattan_heuristic(start_pos, goal_pos), next(order), start_pos)]
    visited = {start_pos}
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start_pos: None}
    explored_cells: list[tuple[int, int]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        _, _, current = heappop(frontier)
        explored_cells.append(current)

        if current == goal_pos:
            path = _reconstruct_path(parent, goal_pos)
            return _make_result("Greedy", True, path, explored_cells, campus_map, len(explored_cells), max_frontier, t0)

        for nxt in campus_map.neighbors(current, blocks):
            if nxt in visited:
                continue
            visited.add(nxt)
            parent[nxt] = current
            h_val = manhattan_heuristic(nxt, goal_pos)
            heappush(frontier, (h_val, next(order), nxt))

    return _make_result("Greedy", False, [], explored_cells, campus_map, len(explored_cells), max_frontier, t0)


def astar_search(
    campus_map,
    start,
    goal,
    dynamic_blocks=None,
    heuristic_mode: str = "manhattan",
) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("A*", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("A*", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    def heuristic(pos: tuple[int, int]) -> float:
        if heuristic_mode == "terrain":
            return terrain_heuristic(campus_map, pos, goal_pos)
        return float(manhattan_heuristic(pos, goal_pos))

    order = count()
    f0 = heuristic(start_pos)
    frontier: list[tuple[float, int, int, tuple[int, int]]] = [(f0, next(order), 0, start_pos)]
    best_g: dict[tuple[int, int], int] = {start_pos: 0}
    parent: dict[tuple[int, int], tuple[int, int] | None] = {start_pos: None}
    explored_set: set[tuple[int, int]] = set()
    explored_logged: set[tuple[int, int]] = set()
    explored_cells: list[tuple[int, int]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        _, _, g_val, current = heappop(frontier)
        if current in explored_set:
            continue
        explored_set.add(current)
        if current not in explored_logged:
            explored_logged.add(current)
            explored_cells.append(current)

        if current == goal_pos:
            path = _reconstruct_path(parent, goal_pos)
            return _make_result("A*", True, path, explored_cells, campus_map, len(explored_cells), max_frontier, t0)

        for nxt in campus_map.neighbors(current, blocks):
            new_g = g_val + campus_map.step_cost(nxt[0], nxt[1])
            if new_g < best_g.get(nxt, 10**9):
                if nxt in explored_set:
                    explored_set.remove(nxt)
                best_g[nxt] = new_g
                parent[nxt] = current
                new_f = new_g + heuristic(nxt)
                heappush(frontier, (new_f, next(order), new_g, nxt))

    return _make_result("A*", False, [], explored_cells, campus_map, len(explored_cells), max_frontier, t0)


def rbfs_search(campus_map, start, goal, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    start_pos = tuple(start)
    goal_pos = tuple(goal)
    blocks = _normalize_blocks(dynamic_blocks)

    if not campus_map.is_passable(start_pos[0], start_pos[1], blocks) or not campus_map.is_passable(goal_pos[0], goal_pos[1], blocks):
        return _make_result("RBFS", False, [], [], campus_map, 0, 0, t0)

    if start_pos == goal_pos:
        return _make_result("RBFS", True, [start_pos], [start_pos], campus_map, 0, 1, t0)

    explored_cells: list[tuple[int, int]] = []
    explored_seen: set[tuple[int, int]] = set()
    nodes_expanded = 0
    max_frontier = 1
    inf = 10**9
    max_expansions = 15000

    def recurse(
        node: tuple[int, int],
        g_val: int,
        f_val: float,
        f_limit: float,
        path: list[tuple[int, int]],
        on_path: set[tuple[int, int]],
    ) -> tuple[list[tuple[int, int]] | None, float]:
        nonlocal nodes_expanded, max_frontier
        if node not in explored_seen:
            explored_seen.add(node)
            explored_cells.append(node)
        nodes_expanded += 1

        if node == goal_pos:
            return list(path), f_val
        if nodes_expanded >= max_expansions:
            return None, inf

        successors = []
        for nxt in campus_map.neighbors(node, blocks):
            if nxt in on_path:
                continue
            nxt_g = g_val + campus_map.step_cost(nxt[0], nxt[1])
            nxt_h = manhattan_heuristic(nxt, goal_pos)
            nxt_f = max(float(nxt_g + nxt_h), f_val)
            successors.append([nxt_f, nxt_g, nxt])

        if not successors:
            return None, inf

        max_frontier = max(max_frontier, len(path) + len(successors))

        while True:
            successors.sort(key=lambda item: (item[0], item[1]))
            best = successors[0]
            if best[0] > f_limit:
                return None, best[0]
            alternative = successors[1][0] if len(successors) > 1 else inf
            nxt_node = best[2]
            on_path.add(nxt_node)
            path.append(nxt_node)
            result_path, best_f = recurse(
                nxt_node,
                best[1],
                best[0],
                min(f_limit, alternative),
                path,
                on_path,
            )
            path.pop()
            on_path.remove(nxt_node)
            best[0] = best_f
            if result_path is not None:
                return result_path, best_f
            if nodes_expanded >= max_expansions:
                return None, inf

    h0 = float(manhattan_heuristic(start_pos, goal_pos))
    result_path, _ = recurse(start_pos, 0, h0, float(inf), [start_pos], {start_pos})
    if result_path is not None:
        return _make_result("RBFS", True, result_path, explored_cells, campus_map, nodes_expanded, max_frontier, t0)
    return _make_result("RBFS", False, [], explored_cells, campus_map, nodes_expanded, max_frontier, t0)
