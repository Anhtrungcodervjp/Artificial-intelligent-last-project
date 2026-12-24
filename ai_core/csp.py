import random
import time
from collections import deque

from .informed import astar_search


def _get_attr(obj, name, default=None):
    if isinstance(obj, dict):
        return obj.get(name, default)
    return getattr(obj, name, default)


def _manhattan(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def _astar_distance(campus_map, a, b, dynamic_blocks=None, dist_cache=None):
    pa = (int(a[0]), int(a[1]))
    pb = (int(b[0]), int(b[1]))
    if pa == pb:
        return 0, 0.0
    if campus_map is None:
        d = _manhattan(pa, pb)
        return d, float(d)
    key = (pa, pb)
    if dist_cache is not None and key in dist_cache:
        return dist_cache[key]
    res = astar_search(campus_map, pa, pb, dynamic_blocks=dynamic_blocks)
    if res["found"]:
        val = (len(res["path"]) - 1, float(res["battery_used"]))
    else:
        d = _manhattan(pa, pb)
        val = (d, float(d))
    if dist_cache is not None:
        dist_cache[key] = val
    return val


def _estimate_battery_and_steps(campus_map, robot, order_seq, dynamic_blocks=None, dist_cache=None):
    if not order_seq:
        return 0.0, 0
    pos = tuple(_get_attr(robot, "pos", (0, 0)))
    total_steps = 0
    total_bat = 0.0
    for order in order_seq:
        target = tuple(_get_attr(order, "target_pos", (0, 0)))
        steps, bat = _astar_distance(campus_map, pos, target, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
        total_steps += steps
        total_bat += bat
        pos = target
    battery_needed = total_bat + 8.0
    return battery_needed, total_steps


def _single_order_feasible(campus_map, robot, order, dynamic_blocks=None, dist_cache=None):
    allowed_zones = set(_get_attr(robot, "allowed_zones", []))
    target_zone = _get_attr(order, "target_zone", "")
    if "ALL" not in allowed_zones and target_zone not in allowed_zones:
        return False, "zone_mismatch"
    current_load = float(_get_attr(robot, "current_load", 0.0))
    max_load = float(_get_attr(robot, "max_load", 0.0))
    weight = float(_get_attr(order, "weight", 0.0))
    if current_load + weight > max_load + 1e-9:
        return False, "overload"
    battery = float(_get_attr(robot, "battery", 0.0))
    battery_needed, steps = _estimate_battery_and_steps(
        campus_map, robot, [order], dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
    )
    if battery_needed > battery + 1e-9:
        return False, "low_battery"
    deadline = float(_get_attr(order, "deadline", 9999))
    if steps > deadline:
        return False, "deadline_miss"
    return True, "ok"


def _pair_feasible(campus_map, robot, o1, o2, dynamic_blocks=None, dist_cache=None):
    current_load = float(_get_attr(robot, "current_load", 0.0))
    max_load = float(_get_attr(robot, "max_load", 0.0))
    w1 = float(_get_attr(o1, "weight", 0.0))
    w2 = float(_get_attr(o2, "weight", 0.0))
    if current_load + w1 + w2 > max_load + 1e-9:
        return False
    battery = float(_get_attr(robot, "battery", 0.0))
    b1, _ = _estimate_battery_and_steps(campus_map, robot, [o1, o2], dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    b2, _ = _estimate_battery_and_steps(campus_map, robot, [o2, o1], dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    d1 = float(_get_attr(o1, "deadline", 9999))
    d2 = float(_get_attr(o2, "deadline", 9999))
    pos = tuple(_get_attr(robot, "pos", (0, 0)))
    t1 = tuple(_get_attr(o1, "target_pos", (0, 0)))
    t2 = tuple(_get_attr(o2, "target_pos", (0, 0)))
    s_p1, _ = _astar_distance(campus_map, pos, t1, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    s_12, _ = _astar_distance(campus_map, t1, t2, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    s_p2, _ = _astar_distance(campus_map, pos, t2, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    s_21, _ = _astar_distance(campus_map, t2, t1, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    ok_seq_1 = (b1 <= battery + 1e-9) and (s_p1 <= d1) and (s_p1 + s_12 <= d2)
    ok_seq_2 = (b2 <= battery + 1e-9) and (s_p2 <= d2) and (s_p2 + s_21 <= d1)
    return ok_seq_1 or ok_seq_2


def _robot_sequence_feasible(campus_map, robot, assigned_orders, dynamic_blocks=None, dist_cache=None):
    if not assigned_orders:
        return True
    current_load = float(_get_attr(robot, "current_load", 0.0))
    max_load = float(_get_attr(robot, "max_load", 0.0))
    total_w = sum(float(_get_attr(o, "weight", 0.0)) for o in assigned_orders)
    if current_load + total_w > max_load + 1e-9:
        return False
    allowed_zones = set(_get_attr(robot, "allowed_zones", []))
    for o in assigned_orders:
        tz = _get_attr(o, "target_zone", "")
        if "ALL" not in allowed_zones and tz not in allowed_zones:
            return False
    pos = tuple(_get_attr(robot, "pos", (0, 0)))
    remaining = list(assigned_orders)
    ordered = []
    cur = pos
    while remaining:
        best_idx = 0
        best_score = (1e18, 1e18)
        for idx, o in enumerate(remaining):
            d, _ = _astar_distance(
                campus_map, cur, tuple(_get_attr(o, "target_pos", (0, 0))), dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
            )
            dl = float(_get_attr(o, "deadline", 9999))
            score = (dl, d)
            if score < best_score:
                best_score = score
                best_idx = idx
        chosen = remaining.pop(best_idx)
        ordered.append(chosen)
        cur = tuple(_get_attr(chosen, "target_pos", (0, 0)))
    battery = float(_get_attr(robot, "battery", 0.0))
    elapsed = 0
    bat_total = 0.0
    cur = pos
    for o in ordered:
        t = tuple(_get_attr(o, "target_pos", (0, 0)))
        steps, bat = _astar_distance(campus_map, cur, t, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
        elapsed += steps
        bat_total += bat
        if elapsed > float(_get_attr(o, "deadline", 9999)):
            return False
        cur = t
    if bat_total + 8.0 > battery + 1e-9:
        return False
    return True


def ac3_prune(campus_map, robots, orders, dynamic_blocks=None, dist_cache=None):
    if dist_cache is None:
        dist_cache = {}
    robot_map = {_get_attr(r, "id"): r for r in robots}
    order_map = {_get_attr(o, "id"): o for o in orders}
    robot_ids = list(robot_map.keys())
    order_ids = list(order_map.keys())
    initial_domains = {oid: list(robot_ids) for oid in order_ids}
    domains = {}
    explanation = []
    for oid in order_ids:
        o = order_map[oid]
        valid_r = []
        for rid in robot_ids:
            ok, reason = _single_order_feasible(
                campus_map, robot_map[rid], o, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
            )
            if ok:
                valid_r.append(rid)
            else:
                explanation.append(f"AC-3 loại {rid} khỏi {oid} ({reason})")
        domains[oid] = valid_r
    queue = deque()
    for i in range(len(order_ids)):
        for j in range(len(order_ids)):
            if i != j:
                queue.append((order_ids[i], order_ids[j]))
    steps = 0
    while queue:
        oi, oj = queue.popleft()
        steps += 1
        revised = False
        new_dom = []
        for ri in domains[oi]:
            supported = False
            for rj in domains[oj]:
                if ri != rj:
                    supported = True
                    break
                if _pair_feasible(
                    campus_map,
                    robot_map[ri],
                    order_map[oi],
                    order_map[oj],
                    dynamic_blocks=dynamic_blocks,
                    dist_cache=dist_cache,
                ):
                    supported = True
                    break
            if supported:
                new_dom.append(ri)
            else:
                revised = True
                explanation.append(f"AC-3 cung ({oi}, {oj}) loại {ri} khỏi {oi}")
        if revised:
            domains[oi] = new_dom
            for ok_id in order_ids:
                if ok_id != oi and ok_id != oj:
                    queue.append((ok_id, oi))
    return {
        "initial_domains": initial_domains,
        "pruned_domains": domains,
        "steps": steps,
        "explanation": explanation,
    }


def backtracking_fc_assign(campus_map, robots, orders, use_ac3=False, dynamic_blocks=None):
    t0 = time.perf_counter()
    dist_cache = {}
    robot_map = {_get_attr(r, "id"): r for r in robots}
    order_map = {_get_attr(o, "id"): o for o in orders}
    robot_ids = list(robot_map.keys())
    order_ids = list(order_map.keys())
    initial_domains = {oid: list(robot_ids) for oid in order_ids}
    explanation = []
    steps = 0
    if use_ac3:
        ac3_res = ac3_prune(campus_map, robots, orders, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
        domains = {k: list(v) for k, v in ac3_res["pruned_domains"].items()}
        steps += ac3_res["steps"]
        explanation.extend(ac3_res["explanation"])
    else:
        domains = {}
        for oid in order_ids:
            o = order_map[oid]
            domains[oid] = [
                rid
                for rid in robot_ids
                if _single_order_feasible(
                    campus_map, robot_map[rid], o, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
                )[0]
            ]
    pruned_domains = {k: list(v) for k, v in domains.items()}
    assignment = {}
    robot_orders_obj = {rid: [] for rid in robot_ids}
    nodes_visited = 0

    def select_unassigned(cur_domains):
        unassigned = [oid for oid in order_ids if oid not in assignment]
        unassigned.sort(key=lambda oid: (len(cur_domains[oid]), -float(_get_attr(order_map[oid], "priority", 1))))
        return unassigned[0]

    def order_values(oid, cur_domains):
        o = order_map[oid]
        tpos = tuple(_get_attr(o, "target_pos", (0, 0)))

        def val_key(rid):
            r = robot_map[rid]
            rpos = tuple(_get_attr(r, "pos", (0, 0)))
            dist, _ = _astar_distance(campus_map, rpos, tpos, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
            load_ratio = (float(_get_attr(r, "current_load", 0.0)) + sum(float(_get_attr(x, "weight", 0.0)) for x in robot_orders_obj[rid])) / max(1e-6, float(_get_attr(r, "max_load", 1.0)))
            return (len(robot_orders_obj[rid]), load_ratio, dist)

        return sorted(cur_domains[oid], key=val_key)

    def backtrack(cur_domains):
        nonlocal nodes_visited, steps
        if len(assignment) == len(order_ids):
            return True
        oid = select_unassigned(cur_domains)
        if not cur_domains[oid]:
            return False
        for rid in order_values(oid, cur_domains):
            nodes_visited += 1
            steps += 1
            candidate_orders = robot_orders_obj[rid] + [order_map[oid]]
            if not _robot_sequence_feasible(
                campus_map, robot_map[rid], candidate_orders, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
            ):
                continue
            assignment[oid] = rid
            robot_orders_obj[rid].append(order_map[oid])
            next_domains = {k: list(v) for k, v in cur_domains.items()}
            next_domains[oid] = [rid]
            consistent = True
            for other_oid in order_ids:
                if other_oid not in assignment and rid in next_domains[other_oid]:
                    if not _robot_sequence_feasible(
                        campus_map,
                        robot_map[rid],
                        robot_orders_obj[rid] + [order_map[other_oid]],
                        dynamic_blocks=dynamic_blocks,
                        dist_cache=dist_cache,
                    ):
                        next_domains[other_oid] = [x for x in next_domains[other_oid] if x != rid]
                        if not next_domains[other_oid]:
                            consistent = False
                            break
            if consistent and backtrack(next_domains):
                return True
            del assignment[oid]
            robot_orders_obj[rid].pop()
        return False

    found = backtrack(domains)
    robot_orders = {rid: [] for rid in robot_ids}
    for oid in order_ids:
        if oid in assignment:
            robot_orders[assignment[oid]].append(oid)
    if found:
        explanation.append(f"Phân công thành công {len(assignment)}/{len(order_ids)} đơn hàng")
    else:
        explanation.append("Không tìm thấy phân công thỏa mãn toàn bộ ràng buộc")
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "mode": "ac3_fc" if use_ac3 else "bt_fc",
        "valid": found,
        "assignments": assignment,
        "robot_orders": robot_orders,
        "initial_domains": initial_domains,
        "pruned_domains": pruned_domains,
        "steps": steps,
        "nodes_visited": nodes_visited,
        "time_ms": round(elapsed_ms, 3),
        "explanation": explanation,
    }


def _count_total_conflicts(campus_map, robot_map, order_map, assignment, dynamic_blocks=None, dist_cache=None):
    robot_orders = {rid: [] for rid in robot_map}
    for oid, rid in assignment.items():
        if rid in robot_orders:
            robot_orders[rid].append(order_map[oid])
    conflicted_orders = set()
    conflicts = 0
    for rid, assigned in robot_orders.items():
        r = robot_map[rid]
        allowed_zones = set(_get_attr(r, "allowed_zones", []))
        current_load = float(_get_attr(r, "current_load", 0.0))
        max_load = float(_get_attr(r, "max_load", 0.0))
        total_w = current_load + sum(float(_get_attr(o, "weight", 0.0)) for o in assigned)
        if total_w > max_load + 1e-9:
            conflicts += len(assigned)
            for o in assigned:
                conflicted_orders.add(_get_attr(o, "id"))
        for o in assigned:
            tz = _get_attr(o, "target_zone", "")
            if "ALL" not in allowed_zones and tz not in allowed_zones:
                conflicts += 1
                conflicted_orders.add(_get_attr(o, "id"))
        if assigned and not _robot_sequence_feasible(
            campus_map, r, assigned, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
        ):
            conflicts += 1
            for o in assigned:
                conflicted_orders.add(_get_attr(o, "id"))
    return conflicts, list(conflicted_orders)


def min_conflicts_reassign(campus_map, robots, orders, current_assignments=None, max_steps=120, dynamic_blocks=None, seed=42):
    t0 = time.perf_counter()
    dist_cache = {}
    rng = random.Random(seed)
    robot_map = {_get_attr(r, "id"): r for r in robots}
    order_map = {_get_attr(o, "id"): o for o in orders}
    robot_ids = list(robot_map.keys())
    order_ids = list(order_map.keys())
    initial_domains = {oid: list(robot_ids) for oid in order_ids}
    pruned_domains = {
        oid: [
            rid
            for rid in robot_ids
            if _single_order_feasible(
                campus_map, robot_map[rid], order_map[oid], dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
            )[0]
        ]
        for oid in order_ids
    }
    assignment = dict(current_assignments) if current_assignments else {}
    for oid in order_ids:
        if oid not in assignment or assignment[oid] not in robot_map:
            candidates = pruned_domains[oid] if pruned_domains[oid] else robot_ids
            assignment[oid] = candidates[0] if candidates else ""
    explanation = []
    steps = 0
    nodes_visited = 0
    valid = False
    for step in range(max_steps):
        steps += 1
        conflicts, conflicted_orders = _count_total_conflicts(
            campus_map, robot_map, order_map, assignment, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
        )
        if conflicts == 0:
            valid = True
            explanation.append(f"Min-Conflicts hội tụ tại bước {step} (0 xung đột)")
            break
        target_oid = rng.choice(conflicted_orders)
        best_rid = assignment[target_oid]
        best_score = (1e18, 1e18)
        for rid in robot_ids:
            nodes_visited += 1
            assignment[target_oid] = rid
            c_count, _ = _count_total_conflicts(
                campus_map, robot_map, order_map, assignment, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
            )
            r_load = sum(1 for o_id, r_id in assignment.items() if r_id == rid)
            dist, _ = _astar_distance(
                campus_map,
                tuple(_get_attr(robot_map[rid], "pos", (0, 0))),
                tuple(_get_attr(order_map[target_oid], "target_pos", (0, 0))),
                dynamic_blocks=dynamic_blocks,
                dist_cache=dist_cache,
            )
            score = (c_count, r_load * 10 + dist)
            if score < best_score:
                best_score = score
                best_rid = rid
        assignment[target_oid] = best_rid
    if not valid:
        final_c, _ = _count_total_conflicts(
            campus_map, robot_map, order_map, assignment, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache
        )
        valid = final_c == 0
        if not valid:
            explanation.append(f"Min-Conflicts dừng sau {max_steps} bước, còn {final_c} xung đột")
    robot_orders = {rid: [] for rid in robot_ids}
    for oid in order_ids:
        rid = assignment.get(oid)
        if rid in robot_orders:
            robot_orders[rid].append(oid)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "mode": "min_conflicts",
        "valid": valid,
        "assignments": assignment,
        "robot_orders": robot_orders,
        "initial_domains": initial_domains,
        "pruned_domains": pruned_domains,
        "steps": steps,
        "nodes_visited": nodes_visited,
        "time_ms": round(elapsed_ms, 3),
        "explanation": explanation,
    }


def ac3_assign(campus_map, robots, orders, dynamic_blocks=None):
    t0 = time.perf_counter()
    dist_cache = {}
    robot_map = {_get_attr(r, "id"): r for r in robots}
    order_map = {_get_attr(o, "id"): o for o in orders}
    robot_ids = list(robot_map.keys())
    order_ids = list(order_map.keys())
    ac3_res = ac3_prune(campus_map, robots, orders, dynamic_blocks=dynamic_blocks, dist_cache=dist_cache)
    pruned_domains = {k: list(v) for k, v in ac3_res["pruned_domains"].items()}
    explanation = list(ac3_res["explanation"])
    assignment = {}
    robot_orders_obj = {rid: [] for rid in robot_ids}
    nodes_visited = 0
    ordered_oids = sorted(order_ids, key=lambda oid: (len(pruned_domains[oid]), -float(_get_attr(order_map[oid], "priority", 1))))
    for oid in ordered_oids:
        o = order_map[oid]
        tpos = tuple(_get_attr(o, "target_pos", (0, 0)))
        candidates = sorted(
            pruned_domains[oid],
            key=lambda rid: (
                len(robot_orders_obj[rid]),
                _astar_distance(
                    campus_map,
                    tuple(_get_attr(robot_map[rid], "pos", (0, 0))),
                    tpos,
                    dynamic_blocks=dynamic_blocks,
                    dist_cache=dist_cache,
                )[0],
            ),
        )
        chosen = None
        for rid in candidates:
            nodes_visited += 1
            if _robot_sequence_feasible(
                campus_map,
                robot_map[rid],
                robot_orders_obj[rid] + [o],
                dynamic_blocks=dynamic_blocks,
                dist_cache=dist_cache,
            ):
                chosen = rid
                break
        if chosen is not None:
            assignment[oid] = chosen
            robot_orders_obj[chosen].append(o)
    robot_orders = {rid: [] for rid in robot_ids}
    for oid in order_ids:
        if oid in assignment:
            robot_orders[assignment[oid]].append(oid)
    valid = len(assignment) == len(order_ids)
    if valid:
        explanation.append(f"AC-3 lọc miền và gán hợp lệ {len(assignment)}/{len(order_ids)} đơn hàng")
    else:
        explanation.append(f"AC-3 lọc miền hoàn tất, còn {len(order_ids) - len(assignment)} đơn chưa gán được")
    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return {
        "mode": "ac3",
        "valid": valid,
        "assignments": assignment,
        "robot_orders": robot_orders,
        "initial_domains": ac3_res["initial_domains"],
        "pruned_domains": pruned_domains,
        "steps": ac3_res["steps"],
        "nodes_visited": nodes_visited,
        "time_ms": round(elapsed_ms, 3),
        "explanation": explanation,
    }


def solve_order_assignment(campus_map, robots, orders, mode="ac3", current_assignments=None, dynamic_blocks=None):
    norm_mode = (mode or "ac3").strip().lower()
    if norm_mode in ("ac3", "ac-3"):
        return ac3_assign(campus_map, robots, orders, dynamic_blocks=dynamic_blocks)
    if norm_mode in ("bt_fc", "backtracking", "bt"):
        return backtracking_fc_assign(campus_map, robots, orders, use_ac3=False, dynamic_blocks=dynamic_blocks)
    if norm_mode in ("min_conflicts", "min-conflicts", "minconflicts"):
        return min_conflicts_reassign(campus_map, robots, orders, current_assignments=current_assignments, dynamic_blocks=dynamic_blocks)
    return ac3_assign(campus_map, robots, orders, dynamic_blocks=dynamic_blocks)
