DIRECTIONS = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def _to_pos(p):
    return (int(p[0]), int(p[1]))


def _manhattan(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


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


def _is_passable(campus_map, x, y, blocked_set):
    w, h = _map_dims(campus_map)
    if not (0 <= x < w and 0 <= y < h):
        return False
    if (x, y) in blocked_set:
        return False
    ctype = _cell_type(campus_map, x, y)
    if ctype in ("BUILDING", "RESTRICTED"):
        return False
    return True


def _normalize_obstacles(obstacles):
    res = []
    if not obstacles:
        return res
    for obs in obstacles:
        if isinstance(obs, dict):
            pos = tuple(obs.get("pos", (0, 0)))
            direction = tuple(obs.get("direction", (1, 0)))
            res.append((pos, direction))
        elif hasattr(obs, "pos"):
            pos = tuple(getattr(obs, "pos", (0, 0)))
            direction = tuple(getattr(obs, "direction", (1, 0)))
            res.append((pos, direction))
        elif isinstance(obs, (list, tuple)) and len(obs) >= 2:
            res.append(((int(obs[0]), int(obs[1])), (1, 0)))
    return res


def _primary_direction(robot_pos, goal):
    dx = goal[0] - robot_pos[0]
    dy = goal[1] - robot_pos[1]
    if abs(dx) >= abs(dy):
        if dx > 0:
            return (1, 0)
        if dx < 0:
            return (-1, 0)
    if dy > 0:
        return (0, 1)
    if dy < 0:
        return (0, -1)
    return (0, -1)


def _robot_actions(campus_map, robot_pos, goal, blocked_set):
    px, py = _primary_direction(robot_pos, goal)
    raw = [
        ("straight", "Đi thẳng", (px, py)),
        ("right", "Lách phải", (-py, px)),
        ("left", "Lách trái", (py, -px)),
        ("wait", "Dừng chờ", (0, 0)),
    ]
    actions = []
    for key, label, (dx, dy) in raw:
        nx, ny = robot_pos[0] + dx, robot_pos[1] + dy
        valid = True if key == "wait" else _is_passable(campus_map, nx, ny, blocked_set)
        actions.append((key, label, (nx, ny), valid))
    return actions


def _evaluate_state(
    start_pos,
    robot_pos,
    goal,
    obs_positions,
    collided,
    waited_steps,
    d_left=0,
    step_terrain_penalty=0.0,
):
    dist_reduction = _manhattan(start_pos, goal) - _manhattan(robot_pos, goal)
    goal_bonus = 25.0 * d_left if robot_pos == goal else 0.0
    collision_penalty = 1000.0 if collided else 0.0
    if not collided and obs_positions:
        min_obs_dist = min(_manhattan(robot_pos, op) for op in obs_positions)
        if min_obs_dist == 0:
            collision_penalty = 1000.0
        elif min_obs_dist == 1:
            collision_penalty = 200.0
    wait_penalty = 10.0 * waited_steps
    terrain_cost = 4.0 * step_terrain_penalty
    return float(100.0 * dist_reduction + goal_bonus - collision_penalty - wait_penalty - terrain_cost)


def _obstacle_moves(campus_map, obs_list, robot_pos, blocked_set):
    if not obs_list:
        return [(None, None, [])]
    nearest_idx = 0
    best_d = 10**9
    for idx, (pos, _) in enumerate(obs_list):
        d = _manhattan(pos, robot_pos)
        if d < best_d:
            best_d = d
            nearest_idx = idx
    pos, dvec = obs_list[nearest_idx]
    candidates = []
    for dx, dy in [dvec, (0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]:
        nx, ny = pos[0] + dx, pos[1] + dy
        if (dx == 0 and dy == 0) or _is_passable(campus_map, nx, ny, blocked_set):
            if (nx, ny) not in [c[0] for c in candidates]:
                candidates.append(((nx, ny), (dx, dy) if (dx, dy) != (0, 0) else dvec))
        if len(candidates) >= 3:
            break
    if not candidates:
        candidates = [(pos, dvec)]
    outcomes = []
    for new_pos, new_dir in candidates:
        new_obs = list(obs_list)
        new_obs[nearest_idx] = (new_pos, new_dir)
        outcomes.append((pos, new_pos, new_obs))
    return outcomes


def _obstacle_chance_outcomes(campus_map, obs_list, robot_pos, blocked_set):
    if not obs_list:
        return [(1.0, None, None, [])]
    nearest_idx = 0
    best_d = 10**9
    for idx, (pos, _) in enumerate(obs_list):
        d = _manhattan(pos, robot_pos)
        if d < best_d:
            best_d = d
            nearest_idx = idx
    pos, dvec = obs_list[nearest_idx]
    fx, fy = pos[0] + dvec[0], pos[1] + dvec[1]
    forward_ok = _is_passable(campus_map, fx, fy, blocked_set)
    perp = (-dvec[1], dvec[0])
    sx, sy = pos[0] + perp[0], pos[1] + perp[1]
    side_ok = _is_passable(campus_map, sx, sy, blocked_set)
    moves = []
    if forward_ok:
        moves.append((0.5, (fx, fy), dvec))
    moves.append((0.25 if forward_ok else 0.6, pos, dvec))
    if side_ok:
        moves.append((0.25 if forward_ok else 0.4, (sx, sy), perp))
    total_p = sum(m[0] for m in moves)
    outcomes = []
    for p, new_pos, new_dir in moves:
        new_obs = list(obs_list)
        new_obs[nearest_idx] = (new_pos, new_dir)
        outcomes.append((p / total_p, pos, new_pos, new_obs))
    return outcomes


def minimax_decision(campus_map, robot_pos, goal, obstacles, blocked, depth=3):
    start = _to_pos(robot_pos)
    g = _to_pos(goal)
    blocked_set = {_to_pos(b) for b in (blocked or [])}
    obs_init = _normalize_obstacles(obstacles)
    nodes_evaluated = 0

    def max_val(rpos, obs_list, d_left, waited, t_pen, edge_collided):
        nonlocal nodes_evaluated
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if edge_collided or rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0 or rpos == g:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        best = -1e18
        for key, _, nxt, valid in _robot_actions(campus_map, rpos, g, blocked_set):
            if not valid:
                continue
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            val = min_val(nxt, rpos, obs_list, d_left - 1, waited + w_inc, t_pen + t_inc)
            if val > best:
                best = val
        return best

    def min_val(rpos, prev_rpos, obs_list, d_left, waited, t_pen):
        nonlocal nodes_evaluated
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        best = 1e18
        for prev_obs, new_obs, nxt_obs in _obstacle_moves(campus_map, obs_list, rpos, blocked_set):
            edge_collided = (
                prev_obs is not None
                and ((rpos == new_obs) or (rpos == prev_obs and new_obs == prev_rpos))
            )
            val = max_val(rpos, nxt_obs, d_left - 1, waited, t_pen, edge_collided)
            if val < best:
                best = val
        return best

    candidates = []
    best_cand = None
    for key, label, nxt, valid in _robot_actions(campus_map, start, g, blocked_set):
        if not valid:
            score = -1000.0
        else:
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            score = min_val(nxt, start, obs_init, max(0, depth - 1), w_inc, t_inc)
        cand = {
            "action": key,
            "label": label,
            "next_pos": list(nxt),
            "score": round(score, 2),
            "valid": valid,
        }
        candidates.append(cand)
        if best_cand is None or cand["score"] > best_cand["score"]:
            best_cand = cand
    return {
        "algo": "minimax",
        "depth": depth,
        "chosen_action": best_cand["action"],
        "chosen_label": best_cand["label"],
        "next_pos": best_cand["next_pos"],
        "best_score": best_cand["score"],
        "nodes_evaluated": nodes_evaluated,
        "pruned_branches": 0,
        "candidates": candidates,
    }


def alphabeta_decision(campus_map, robot_pos, goal, obstacles, blocked, depth=3):
    start = _to_pos(robot_pos)
    g = _to_pos(goal)
    blocked_set = {_to_pos(b) for b in (blocked or [])}
    obs_init = _normalize_obstacles(obstacles)
    nodes_evaluated = 0
    pruned_branches = 0

    def max_val(rpos, obs_list, d_left, waited, t_pen, edge_collided, alpha, beta):
        nonlocal nodes_evaluated, pruned_branches
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if edge_collided or rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0 or rpos == g:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        v = -1e18
        actions = [a for a in _robot_actions(campus_map, rpos, g, blocked_set) if a[3]]
        for idx, (key, _, nxt, _) in enumerate(actions):
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            v = max(v, min_val(nxt, rpos, obs_list, d_left - 1, waited + w_inc, t_pen + t_inc, alpha, beta))
            if v >= beta:
                pruned_branches += len(actions) - idx - 1
                return v
            alpha = max(alpha, v)
        return v

    def min_val(rpos, prev_rpos, obs_list, d_left, waited, t_pen, alpha, beta):
        nonlocal nodes_evaluated, pruned_branches
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        v = 1e18
        moves = _obstacle_moves(campus_map, obs_list, rpos, blocked_set)
        for idx, (prev_obs, new_obs, nxt_obs) in enumerate(moves):
            edge_collided = (
                prev_obs is not None
                and ((rpos == new_obs) or (rpos == prev_obs and new_obs == prev_rpos))
            )
            v = min(v, max_val(rpos, nxt_obs, d_left - 1, waited, t_pen, edge_collided, alpha, beta))
            if v <= alpha:
                pruned_branches += len(moves) - idx - 1
                return v
            beta = min(beta, v)
        return v

    candidates = []
    best_cand = None
    alpha = -1e18
    beta = 1e18
    for key, label, nxt, valid in _robot_actions(campus_map, start, g, blocked_set):
        if not valid:
            score = -1000.0
        else:
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            score = min_val(nxt, start, obs_init, max(0, depth - 1), w_inc, t_inc, alpha, beta)
            alpha = max(alpha, score)
        cand = {
            "action": key,
            "label": label,
            "next_pos": list(nxt),
            "score": round(score, 2),
            "valid": valid,
        }
        candidates.append(cand)
        if best_cand is None or cand["score"] > best_cand["score"]:
            best_cand = cand
    return {
        "algo": "alphabeta",
        "depth": depth,
        "chosen_action": best_cand["action"],
        "chosen_label": best_cand["label"],
        "next_pos": best_cand["next_pos"],
        "best_score": best_cand["score"],
        "nodes_evaluated": nodes_evaluated,
        "pruned_branches": pruned_branches,
        "candidates": candidates,
    }


def expectimax_decision(campus_map, robot_pos, goal, obstacles, blocked, depth=3):
    start = _to_pos(robot_pos)
    g = _to_pos(goal)
    blocked_set = {_to_pos(b) for b in (blocked or [])}
    obs_init = _normalize_obstacles(obstacles)
    nodes_evaluated = 0

    def max_val(rpos, obs_list, d_left, waited, t_pen, edge_collided):
        nonlocal nodes_evaluated
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if edge_collided or rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0 or rpos == g:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        best = -1e18
        for key, _, nxt, valid in _robot_actions(campus_map, rpos, g, blocked_set):
            if not valid:
                continue
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            val = chance_val(nxt, rpos, obs_list, d_left - 1, waited + w_inc, t_pen + t_inc)
            if val > best:
                best = val
        return best

    def chance_val(rpos, prev_rpos, obs_list, d_left, waited, t_pen):
        nonlocal nodes_evaluated
        nodes_evaluated += 1
        obs_positions = [o[0] for o in obs_list]
        if rpos in obs_positions:
            return _evaluate_state(start, rpos, g, obs_positions, True, waited, d_left, t_pen)
        if d_left <= 0:
            return _evaluate_state(start, rpos, g, obs_positions, False, waited, d_left, t_pen)
        expected = 0.0
        for prob, prev_obs, new_obs, nxt_obs in _obstacle_chance_outcomes(campus_map, obs_list, rpos, blocked_set):
            edge_collided = (
                prev_obs is not None
                and ((rpos == new_obs) or (rpos == prev_obs and new_obs == prev_rpos))
            )
            expected += prob * max_val(rpos, nxt_obs, d_left - 1, waited, t_pen, edge_collided)
        return expected

    candidates = []
    best_cand = None
    for key, label, nxt, valid in _robot_actions(campus_map, start, g, blocked_set):
        if not valid:
            score = -1000.0
        else:
            w_inc = 1 if key == "wait" else 0
            t_inc = 2.0 if (key != "wait" and _cell_type(campus_map, nxt[0], nxt[1]) == "CROWDED") else 0.0
            score = chance_val(nxt, start, obs_init, max(0, depth - 1), w_inc, t_inc)
        cand = {
            "action": key,
            "label": label,
            "next_pos": list(nxt),
            "score": round(score, 2),
            "valid": valid,
        }
        candidates.append(cand)
        if best_cand is None or cand["score"] > best_cand["score"]:
            best_cand = cand
    return {
        "algo": "expectimax",
        "depth": depth,
        "chosen_action": best_cand["action"],
        "chosen_label": best_cand["label"],
        "next_pos": best_cand["next_pos"],
        "best_score": best_cand["score"],
        "nodes_evaluated": nodes_evaluated,
        "pruned_branches": 0,
        "candidates": candidates,
    }
