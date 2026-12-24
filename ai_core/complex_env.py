import time
from collections import deque

DIRECTIONS = [(0, -1), (1, 0), (0, 1), (-1, 0)]
ACTION_NAMES = {
    (0, -1): "UP",
    (1, 0): "RIGHT",
    (0, 1): "DOWN",
    (-1, 0): "LEFT",
}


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


def _apply_deterministic_move(campus_map, state, direction, blocks_set):
    nx, ny = state[0] + direction[0], state[1] + direction[1]
    if _is_passable(campus_map, nx, ny, blocks_set):
        return (nx, ny)
    return state


def _percept(campus_map, state, blocks_set):
    ctype = _cell_type(campus_map, state[0], state[1])
    walls = tuple(
        1 if _is_passable(campus_map, state[0] + dx, state[1] + dy, blocks_set) else 0
        for dx, dy in DIRECTIONS
    )
    return (ctype, walls)


def _format_percept(obs):
    ctype, walls = obs
    names = ["U", "R", "D", "L"]
    open_dirs = "".join(n for n, flag in zip(names, walls) if flag == 1) or "NONE"
    return f"{ctype}|open:{open_dirs}"


def and_or_slippery_search(campus_map, start, goal, slippery_cells):
    t0 = time.perf_counter()
    s = _to_pos(start)
    g = _to_pos(goal)
    slippery_set = _to_block_set(slippery_cells)
    nodes_expanded = 0
    max_nodes = 1500
    contingency_branches = 0

    def results(state, action):
        nonlocal contingency_branches
        dx, dy = action
        intended = (state[0] + dx, state[1] + dy)
        if not _is_passable(campus_map, intended[0], intended[1], set()):
            return []
        outcomes = [intended]
        if state in slippery_set or intended in slippery_set:
            side = (state[0] - dy, state[1] + dx)
            if _is_passable(campus_map, side[0], side[1], set()) and side != intended:
                outcomes.append(side)
                contingency_branches += 1
            elif state not in outcomes:
                outcomes.append(state)
                contingency_branches += 1
        return outcomes

    def or_search(state, path_set, depth):
        nonlocal nodes_expanded
        if state == g:
            return {"type": "GOAL", "pos": list(state)}
        if state in path_set or depth > 40 or nodes_expanded >= max_nodes:
            return None
        nodes_expanded += 1
        new_path = path_set | {state}
        ordered_dirs = sorted(
            DIRECTIONS,
            key=lambda d: abs(state[0] + d[0] - g[0]) + abs(state[1] + d[1] - g[1]),
        )
        for d in ordered_dirs:
            res_states = results(state, d)
            if not res_states:
                continue
            plan = and_search(res_states, new_path, depth + 1)
            if plan is not None:
                return {
                    "type": "OR",
                    "pos": list(state),
                    "action": ACTION_NAMES[d],
                    "next": plan,
                }
        return None

    def and_search(states, path_set, depth):
        if len(states) == 1:
            sub = or_search(states[0], path_set, depth)
            if sub is None:
                return None
            return {"type": "AND", "outcomes": [sub]}
        branches = []
        for st in states:
            sub = or_search(st, path_set, depth)
            if sub is None:
                return None
            branches.append(sub)
        return {"type": "AND", "outcomes": branches}

    plan_tree = or_search(s, frozenset(), 0)
    nominal_path = []
    cur = plan_tree
    while cur is not None:
        if cur["type"] == "GOAL":
            nominal_path.append(cur["pos"])
            break
        if cur["type"] == "OR":
            nominal_path.append(cur["pos"])
            cur = cur["next"]
        elif cur["type"] == "AND":
            cur = cur["outcomes"][0] if cur["outcomes"] else None
        else:
            break
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "algo": "and_or_search",
        "found": plan_tree is not None,
        "start": list(s),
        "goal": list(g),
        "slippery_cells": [list(c) for c in sorted(slippery_set)],
        "plan_tree": plan_tree if plan_tree is not None else {},
        "nominal_path": nominal_path,
        "contingency_branches": contingency_branches,
        "nodes_expanded": nodes_expanded,
        "time_ms": round(elapsed_ms, 3),
    }


def sensorless_search(
    campus_map,
    initial_belief,
    goal_states,
    dynamic_blocks=None,
    max_expansions=2000,
):
    t0 = time.perf_counter()
    blocks_set = _to_block_set(dynamic_blocks)
    start_belief = frozenset(
        _to_pos(p)
        for p in (initial_belief or [])
        if _is_passable(campus_map, _to_pos(p)[0], _to_pos(p)[1], blocks_set)
    )
    if isinstance(goal_states, (list, tuple)) and len(goal_states) == 2 and isinstance(goal_states[0], int):
        goal_set = {_to_pos(goal_states)}
    else:
        goal_set = {_to_pos(p) for p in (goal_states or [])}

    if not start_belief or not goal_set:
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return {
            "algo": "sensorless_search",
            "found": False,
            "initial_belief": [list(p) for p in sorted(start_belief)],
            "goal_states": [list(p) for p in sorted(goal_set)],
            "final_belief": [list(p) for p in sorted(start_belief)],
            "plan_actions": [],
            "belief_trace": [],
            "path": [],
            "nodes_expanded": 0,
            "max_frontier": 0,
            "time_ms": round(elapsed_ms, 3),
        }

    def is_goal_belief(belief):
        return len(belief) > 0 and all(st in goal_set for st in belief)

    parent = {start_belief: (None, None)}
    frontier = deque([start_belief])
    explored = {start_belief}
    nodes_expanded = 0
    max_frontier = 1
    found_belief = None

    while frontier and nodes_expanded < max_expansions:
        max_frontier = max(max_frontier, len(frontier))
        belief = frontier.popleft()
        nodes_expanded += 1
        if is_goal_belief(belief):
            found_belief = belief
            break
        for d in DIRECTIONS:
            nxt_belief = frozenset(
                _apply_deterministic_move(campus_map, st, d, blocks_set)
                for st in belief
            )
            if nxt_belief not in explored:
                explored.add(nxt_belief)
                parent[nxt_belief] = (belief, ACTION_NAMES[d])
                frontier.append(nxt_belief)

    plan_actions = []
    belief_trace = []
    rep_path = []
    if found_belief is not None:
        chain = []
        cur = found_belief
        while cur is not None:
            prev_b, act = parent[cur]
            chain.append((cur, act))
            cur = prev_b
        chain.reverse()
        for step_idx, (b, act) in enumerate(chain):
            if act is not None:
                plan_actions.append(act)
            belief_trace.append(
                {
                    "step": step_idx,
                    "action": act if act is not None else "INIT",
                    "belief": [list(p) for p in sorted(b)],
                    "belief_size": len(b),
                }
            )
        rep = sorted(start_belief)[0]
        rep_path.append(list(rep))
        name_to_dir = {v: k for k, v in ACTION_NAMES.items()}
        for act in plan_actions:
            rep = _apply_deterministic_move(campus_map, rep, name_to_dir[act], blocks_set)
            rep_path.append(list(rep))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "algo": "sensorless_search",
        "found": found_belief is not None,
        "initial_belief": [list(p) for p in sorted(start_belief)],
        "goal_states": [list(p) for p in sorted(goal_set)],
        "final_belief": [list(p) for p in sorted(found_belief)] if found_belief is not None else [],
        "plan_actions": plan_actions,
        "belief_trace": belief_trace,
        "path": rep_path,
        "nodes_expanded": nodes_expanded,
        "max_frontier": max_frontier,
        "time_ms": round(elapsed_ms, 3),
    }


def partially_observable_search(
    campus_map,
    initial_belief,
    goal_states,
    dynamic_blocks=None,
    max_expansions=1500,
    max_depth=16,
):
    t0 = time.perf_counter()
    blocks_set = _to_block_set(dynamic_blocks)
    start_belief = frozenset(
        _to_pos(p)
        for p in (initial_belief or [])
        if _is_passable(campus_map, _to_pos(p)[0], _to_pos(p)[1], blocks_set)
    )
    if isinstance(goal_states, (list, tuple)) and len(goal_states) == 2 and isinstance(goal_states[0], int):
        goal_set = {_to_pos(goal_states)}
    else:
        goal_set = {_to_pos(p) for p in (goal_states or [])}

    if not start_belief or not goal_set:
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return {
            "algo": "partially_observable_search",
            "found": False,
            "initial_belief": [list(p) for p in sorted(start_belief)],
            "goal_states": [list(p) for p in sorted(goal_set)],
            "plan_tree": {},
            "belief_trace": [],
            "path": [],
            "belief_states_count": 0,
            "nodes_expanded": 0,
            "time_ms": round(elapsed_ms, 3),
        }

    goal_anchor = sorted(goal_set)[0]
    nodes_expanded = 0
    visited_beliefs = set()

    def is_goal_belief(belief):
        return len(belief) > 0 and all(st in goal_set for st in belief)

    def belief_dist(belief):
        return sum(abs(st[0] - goal_anchor[0]) + abs(st[1] - goal_anchor[1]) for st in belief) / max(1, len(belief))

    def or_belief(belief, path_beliefs, depth):
        nonlocal nodes_expanded
        visited_beliefs.add(belief)
        if is_goal_belief(belief):
            return {
                "type": "GOAL",
                "belief": [list(p) for p in sorted(belief)],
            }
        if belief in path_beliefs or depth >= max_depth or nodes_expanded >= max_expansions:
            return None
        nodes_expanded += 1
        next_path = path_beliefs | {belief}
        action_candidates = []
        for d in DIRECTIONS:
            predicted = frozenset(
                _apply_deterministic_move(campus_map, st, d, blocks_set)
                for st in belief
            )
            if predicted == belief:
                continue
            groups = {}
            for st in predicted:
                obs = _percept(campus_map, st, blocks_set)
                groups.setdefault(obs, set()).add(st)
            sub_beliefs = [(obs, frozenset(sts)) for obs, sts in sorted(groups.items())]
            score = (
                max(len(sb) for _, sb in sub_beliefs),
                belief_dist(predicted),
                -len(sub_beliefs),
            )
            action_candidates.append((score, d, sub_beliefs))
        action_candidates.sort(key=lambda item: item[0])
        for _, d, sub_beliefs in action_candidates:
            branches = []
            all_ok = True
            for obs, sb in sub_beliefs:
                sub_plan = or_belief(sb, next_path, depth + 1)
                if sub_plan is None:
                    all_ok = False
                    break
                branches.append(
                    {
                        "percept": _format_percept(obs),
                        "belief": [list(p) for p in sorted(sb)],
                        "next": sub_plan,
                    }
                )
            if all_ok:
                return {
                    "type": "OR",
                    "action": ACTION_NAMES[d],
                    "belief": [list(p) for p in sorted(belief)],
                    "branches": branches,
                }
        return None

    plan_tree = or_belief(start_belief, frozenset(), 0)
    belief_trace = []
    rep_path = []
    if plan_tree is not None:
        cur = plan_tree
        step_idx = 0
        while cur is not None:
            if cur["type"] == "GOAL":
                belief_trace.append(
                    {
                        "step": step_idx,
                        "action": "GOAL",
                        "percept": "GOAL",
                        "belief": cur["belief"],
                        "belief_size": len(cur["belief"]),
                    }
                )
                if cur["belief"]:
                    rep_path.append(cur["belief"][0])
                break
            belief_trace.append(
                {
                    "step": step_idx,
                    "action": cur["action"],
                    "percept": "SPLIT" if len(cur["branches"]) > 1 else cur["branches"][0]["percept"],
                    "belief": cur["belief"],
                    "belief_size": len(cur["belief"]),
                }
            )
            if cur["belief"]:
                rep_path.append(cur["belief"][0])
            cur = cur["branches"][0]["next"]
            step_idx += 1

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "algo": "partially_observable_search",
        "found": plan_tree is not None,
        "initial_belief": [list(p) for p in sorted(start_belief)],
        "goal_states": [list(p) for p in sorted(goal_set)],
        "plan_tree": plan_tree if plan_tree is not None else {},
        "belief_trace": belief_trace,
        "path": rep_path,
        "belief_states_count": len(visited_beliefs),
        "nodes_expanded": nodes_expanded,
        "time_ms": round(elapsed_ms, 3),
    }
