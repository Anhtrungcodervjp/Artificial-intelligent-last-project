import heapq

DIRECTIONS = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def _to_pos(p):
    return (int(p[0]), int(p[1]))


def _to_block_set(blocks):
    if not blocks:
        return set()
    return {_to_pos(b) for b in blocks}


def _map_dims(campus_map):
    return getattr(campus_map, "width", 24), getattr(campus_map, "height", 16)


def _cell_type(campus_map, x, y):
    grid = getattr(campus_map, "grid", None)
    if grid is not None and 0 <= y < len(grid) and 0 <= x < len(grid[y]):
        cell = grid[y][x]
        if isinstance(cell, dict):
            return cell.get("type", "ROAD")
        if hasattr(cell, "type"):
            return cell.type
        return str(cell)
    return "ROAD"


def _is_passable(campus_map, x, y, blocks_set):
    w, h = _map_dims(campus_map)
    if not (0 <= x < w and 0 <= y < h):
        return False
    if (x, y) in blocks_set:
        return False
    ctype = _cell_type(campus_map, x, y)
    if ctype in ("BUILDING", "RESTRICTED"):
        return False
    return True


def _cell_cost(campus_map, x, y):
    ctype = _cell_type(campus_map, x, y)
    if ctype == "CROWDED":
        return 3, 2.0
    return 1, 1.0


def _astar_local(campus_map, start, goal, blocks_set):
    s = _to_pos(start)
    g = _to_pos(goal)
    if s == g:
        return [list(s)], [list(s)], 0
    if not _is_passable(campus_map, g[0], g[1], blocks_set):
        return [], [], 0
    open_heap = []
    heapq.heappush(open_heap, (abs(s[0] - g[0]) + abs(s[1] - g[1]), 0, s))
    came_from = {}
    g_score = {s: 0}
    explored = []
    closed = set()
    while open_heap:
        _, cur_g, cur = heapq.heappop(open_heap)
        if cur in closed:
            continue
        closed.add(cur)
        explored.append(list(cur))
        if cur == g:
            path = []
            node = cur
            while node in came_from:
                path.append(list(node))
                node = came_from[node]
            path.append(list(s))
            path.reverse()
            return path, explored, cur_g
        for dx, dy in DIRECTIONS:
            nx, ny = cur[0] + dx, cur[1] + dy
            nxt = (nx, ny)
            if not _is_passable(campus_map, nx, ny, blocks_set):
                continue
            step_c, _ = _cell_cost(campus_map, nx, ny)
            tentative_g = cur_g + step_c
            if tentative_g < g_score.get(nxt, 10**9):
                g_score[nxt] = tentative_g
                came_from[nxt] = cur
                f_val = tentative_g + abs(nx - g[0]) + abs(ny - g[1])
                heapq.heappush(open_heap, (f_val, tentative_g, nxt))
    return [], explored, 0


def sense_environment(campus_map, robot_pos, actual_blocks, known_blocks, radius=3):
    rx, ry = _to_pos(robot_pos)
    w, h = _map_dims(campus_map)
    actual_set = _to_block_set(actual_blocks)
    known_set = _to_block_set(known_blocks)
    sensed_cells = []
    newly_detected = []
    cleared = []
    for y in range(max(0, ry - radius), min(h, ry + radius + 1)):
        for x in range(max(0, rx - radius), min(w, rx + radius + 1)):
            if (x - rx) * (x - rx) + (y - ry) * (y - ry) <= radius * radius:
                sensed_cells.append([x, y])
                pos = (x, y)
                if pos in actual_set and pos not in known_set:
                    known_set.add(pos)
                    newly_detected.append([x, y])
                elif pos not in actual_set and pos in known_set:
                    known_set.remove(pos)
                    cleared.append([x, y])
    return {
        "robot_pos": [rx, ry],
        "radius": radius,
        "sensed_cells": sensed_cells,
        "newly_detected": newly_detected,
        "cleared_blocks": cleared,
        "known_blocks": sorted([list(p) for p in known_set]),
    }


def online_replan_step(campus_map, robot_state, goal, current_path, known_blocks, actual_blocks):
    if isinstance(robot_state, dict):
        cur_pos = _to_pos(robot_state.get("pos", (0, 0)))
        radius = int(robot_state.get("sensor_radius", 3))
        battery = float(robot_state.get("battery", 100.0))
    else:
        cur_pos = _to_pos(getattr(robot_state, "pos", (0, 0)))
        radius = int(getattr(robot_state, "sensor_radius", 3))
        battery = float(getattr(robot_state, "battery", 100.0))
    goal_pos = _to_pos(goal)
    sense_res = sense_environment(campus_map, cur_pos, actual_blocks, known_blocks, radius=radius)
    updated_known = _to_block_set(sense_res["known_blocks"])
    path_tuples = [_to_pos(p) for p in (current_path or [])]
    need_replan = False
    if not path_tuples or path_tuples[0] != cur_pos:
        need_replan = True
    else:
        for p in path_tuples[1:]:
            if not _is_passable(campus_map, p[0], p[1], updated_known):
                need_replan = True
                break
    explored = []
    if cur_pos == goal_pos:
        return {
            "pos": list(cur_pos),
            "next_pos": list(cur_pos),
            "replanned": False,
            "newly_detected": sense_res["newly_detected"],
            "known_blocks": sense_res["known_blocks"],
            "sensed_cells": sense_res["sensed_cells"],
            "new_path": [list(cur_pos)],
            "explored_cells": [],
            "reached_goal": True,
            "battery": round(battery, 2),
            "step_cost": 0,
            "status": "arrived",
        }
    if need_replan:
        new_path_list, explored, _ = _astar_local(campus_map, cur_pos, goal_pos, updated_known)
        path_tuples = [_to_pos(p) for p in new_path_list]
    if len(path_tuples) <= 1:
        return {
            "pos": list(cur_pos),
            "next_pos": list(cur_pos),
            "replanned": need_replan,
            "newly_detected": sense_res["newly_detected"],
            "known_blocks": sense_res["known_blocks"],
            "sensed_cells": sense_res["sensed_cells"],
            "new_path": [list(p) for p in path_tuples],
            "explored_cells": explored,
            "reached_goal": False,
            "battery": round(battery, 2),
            "step_cost": 0,
            "status": "blocked",
        }
    nxt = path_tuples[1]
    step_c, bat_c = _cell_cost(campus_map, nxt[0], nxt[1])
    new_battery = max(0.0, battery - bat_c)
    remaining_path = [list(p) for p in path_tuples[1:]]
    reached = nxt == goal_pos
    return {
        "pos": list(nxt),
        "next_pos": list(nxt),
        "replanned": need_replan,
        "newly_detected": sense_res["newly_detected"],
        "known_blocks": sense_res["known_blocks"],
        "sensed_cells": sense_res["sensed_cells"],
        "new_path": remaining_path,
        "explored_cells": explored,
        "reached_goal": reached,
        "battery": round(new_battery, 2),
        "step_cost": step_c,
        "status": "arrived" if reached else ("replanned" if need_replan else "moving"),
    }


def step_dynamic_obstacles(campus_map, obstacles, robot_positions, actual_blocks=None):
    blocked_set = _to_block_set(actual_blocks)
    occupied = {_to_pos(rp) for rp in (robot_positions or [])}
    normalized = []
    for idx, obs in enumerate(obstacles or []):
        if isinstance(obs, dict):
            oid = obs.get("id", f"OBS-{idx + 1}")
            kind = obs.get("kind", "pedestrian")
            name = obs.get("name", oid)
            pos = _to_pos(obs.get("pos", (0, 0)))
            direction = _to_pos(obs.get("direction", (1, 0)))
        else:
            oid = getattr(obs, "id", f"OBS-{idx + 1}")
            kind = getattr(obs, "kind", "pedestrian")
            name = getattr(obs, "name", oid)
            pos = _to_pos(getattr(obs, "pos", (0, 0)))
            direction = _to_pos(getattr(obs, "direction", (1, 0)))
        occupied.add(pos)
        normalized.append(
            {
                "orig_idx": idx,
                "id": oid,
                "kind": kind,
                "name": name,
                "pos": pos,
                "direction": direction,
            }
        )
    order_indices = sorted(
        range(len(normalized)),
        key=lambda i: (0 if normalized[i]["kind"] == "pedestrian" else 1, i),
    )
    results = [None] * len(normalized)
    for i in order_indices:
        item = normalized[i]
        cur_x, cur_y = item["pos"]
        dx, dy = item["direction"]
        if (dx, dy) == (0, 0):
            dx, dy = (1, 0)
        nx, ny = cur_x + dx, cur_y + dy
        intended = (nx, ny)
        new_pos = item["pos"]
        new_dir = (dx, dy)
        if _is_passable(campus_map, nx, ny, blocked_set):
            if intended not in occupied:
                new_pos = intended
                occupied.add(new_pos)
        else:
            turn_dirs = [(-dy, dx), (dy, -dx), (-dx, -dy)]
            for tdx, tdy in turn_dirs:
                tx, ty = cur_x + tdx, cur_y + tdy
                cand = (tx, ty)
                if _is_passable(campus_map, tx, ty, blocked_set) and cand not in occupied:
                    new_pos = cand
                    new_dir = (tdx, tdy)
                    occupied.add(new_pos)
                    break
        results[item["orig_idx"]] = {
            "id": item["id"],
            "kind": item["kind"],
            "name": item["name"],
            "pos": [new_pos[0], new_pos[1]],
            "direction": [new_dir[0], new_dir[1]],
        }
    return results
