import math
import random
import time

from .informed import astar_search


def _order_id(order) -> str:
    return order["id"] if isinstance(order, dict) else order.id


def _order_pos(order) -> tuple[int, int]:
    pos = order["target_pos"] if isinstance(order, dict) else order.target_pos
    return (int(pos[0]), int(pos[1]))


def _robot_id(robot) -> str:
    return robot["id"] if isinstance(robot, dict) else robot.id


def _robot_pos(robot) -> tuple[int, int]:
    pos = robot["pos"] if isinstance(robot, dict) else robot.pos
    return (int(pos[0]), int(pos[1]))


def _robot_battery(robot) -> float:
    return float(robot["battery"] if isinstance(robot, dict) else robot.battery)


class _RouteEvaluator:
    def __init__(self, campus_map, start_pos: tuple[int, int], orders: list, dynamic_blocks=None):
        self.campus_map = campus_map
        self.start_pos = tuple(start_pos)
        self.orders = list(orders)
        self.dynamic_blocks = dynamic_blocks
        self.cache: dict[tuple[tuple[int, int], tuple[int, int]], tuple[int, float, list[tuple[int, int]]]] = {}

    def segment(self, a: tuple[int, int], b: tuple[int, int]) -> tuple[int, float, list[tuple[int, int]]]:
        key = (a, b)
        if key in self.cache:
            return self.cache[key]
        if a == b:
            val = (0, 0.0, [a])
            self.cache[key] = val
            return val
        res = astar_search(self.campus_map, a, b, dynamic_blocks=self.dynamic_blocks)
        if res["found"]:
            val = (int(res["total_cost"]), float(res["battery_used"]), res["path"])
        else:
            val = (10**6, 10**6, [])
        self.cache[key] = val
        return val

    def evaluate_cost(self, perm: list[int]) -> int:
        if not perm:
            return 0
        total = 0
        cur = self.start_pos
        for idx in perm:
            nxt = _order_pos(self.orders[idx])
            cost, _, _ = self.segment(cur, nxt)
            total += cost
            cur = nxt
        return total

    def build_route_details(self, perm: list[int]) -> tuple[int, float, list[list[int]], list[list[int]]]:
        waypoints = [[self.start_pos[0], self.start_pos[1]]]
        full_path: list[list[int]] = [[self.start_pos[0], self.start_pos[1]]]
        total_cost = 0
        total_battery = 0.0
        cur = self.start_pos
        for idx in perm:
            nxt = _order_pos(self.orders[idx])
            waypoints.append([nxt[0], nxt[1]])
            cost, batt, seg_path = self.segment(cur, nxt)
            total_cost += cost
            total_battery += batt
            if len(seg_path) > 1:
                for px, py in seg_path[1:]:
                    full_path.append([px, py])
            cur = nxt
        return total_cost, round(total_battery, 2), waypoints, full_path


def _swap_neighbors(perm: list[int]) -> list[list[int]]:
    n = len(perm)
    neighbors = []
    for i in range(n):
        for j in range(i + 1, n):
            cand = list(perm)
            cand[i], cand[j] = cand[j], cand[i]
            neighbors.append(cand)
    return neighbors


def _finalize_local_result(
    method_name: str,
    evaluator: _RouteEvaluator,
    initial_perm: list[int],
    best_perm: list[int],
    battery: float,
    iterations: int,
    history: list[int],
    start_time: float,
) -> dict:
    initial_cost = evaluator.evaluate_cost(initial_perm)
    optimized_cost, battery_used, waypoints, full_path = evaluator.build_route_details(best_perm)
    initial_order = [_order_id(evaluator.orders[i]) for i in initial_perm]
    optimized_order = [_order_id(evaluator.orders[i]) for i in best_perm]
    saved_percent = round(((initial_cost - optimized_cost) / initial_cost) * 100.0, 2) if initial_cost > 0 else 0.0
    needs_charging = battery_used > (battery - 5.0)
    last_pos = (waypoints[-1][0], waypoints[-1][1]) if waypoints else evaluator.start_pos
    charger_pos = list(evaluator.campus_map.nearest_charger(last_pos)) if needs_charging else None
    elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 3)

    return {
        "method": method_name,
        "initial_order": initial_order,
        "optimized_order": optimized_order,
        "waypoints": waypoints,
        "full_path": full_path,
        "initial_cost": initial_cost,
        "optimized_cost": optimized_cost,
        "saved_percent": saved_percent,
        "battery_used": battery_used,
        "needs_charging": needs_charging,
        "charger_pos": charger_pos,
        "iterations": iterations,
        "history": history,
        "time_ms": elapsed_ms,
    }


def hill_climbing_route(campus_map, start_pos, orders, battery=100.0, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    evaluator = _RouteEvaluator(campus_map, tuple(start_pos), orders, dynamic_blocks)
    n = len(orders)
    initial_perm = list(range(n))
    if n <= 1:
        cost = evaluator.evaluate_cost(initial_perm)
        return _finalize_local_result("hc", evaluator, initial_perm, initial_perm, battery, 0, [cost], t0)

    current = list(initial_perm)
    current_cost = evaluator.evaluate_cost(current)
    history = [current_cost]
    iterations = 0

    while iterations < 200:
        best_neighbor = None
        best_cost = current_cost
        for cand in _swap_neighbors(current):
            c_cost = evaluator.evaluate_cost(cand)
            if c_cost < best_cost:
                best_cost = c_cost
                best_neighbor = cand
        if best_neighbor is None:
            break
        current = best_neighbor
        current_cost = best_cost
        iterations += 1
        history.append(current_cost)

    return _finalize_local_result("hc", evaluator, initial_perm, current, battery, iterations, history, t0)


def local_beam_route(campus_map, start_pos, orders, beam_width=3, battery=100.0, dynamic_blocks=None) -> dict:
    t0 = time.perf_counter()
    evaluator = _RouteEvaluator(campus_map, tuple(start_pos), orders, dynamic_blocks)
    n = len(orders)
    initial_perm = list(range(n))
    if n <= 1:
        cost = evaluator.evaluate_cost(initial_perm)
        return _finalize_local_result("beam", evaluator, initial_perm, initial_perm, battery, 0, [cost], t0)

    rng = random.Random(42)
    beam: list[tuple[int, list[int]]] = [(evaluator.evaluate_cost(initial_perm), list(initial_perm))]
    for _ in range(max(1, beam_width - 1)):
        shuffled = list(initial_perm)
        rng.shuffle(shuffled)
        beam.append((evaluator.evaluate_cost(shuffled), shuffled))

    beam.sort(key=lambda item: item[0])
    best_cost, best_perm = beam[0][0], list(beam[0][1])
    history = [best_cost]
    iterations = 0

    for _ in range(80):
        iterations += 1
        pool_map: dict[tuple[int, ...], int] = {}
        for _, state in beam:
            for cand in _swap_neighbors(state):
                key = tuple(cand)
                if key not in pool_map:
                    pool_map[key] = evaluator.evaluate_cost(cand)
        if not pool_map:
            break
        candidates = sorted((cost, list(state)) for state, cost in pool_map.items())
        next_beam = candidates[:beam_width]
        prev_states = {tuple(state) for _, state in beam}
        next_states = {tuple(state) for _, state in next_beam}
        if next_beam[0][0] < best_cost:
            best_cost = next_beam[0][0]
            best_perm = list(next_beam[0][1])
        if next_states == prev_states:
            history.append(best_cost)
            break
        beam = next_beam
        history.append(best_cost)

    return _finalize_local_result("beam", evaluator, initial_perm, best_perm, battery, iterations, history, t0)


def simulated_annealing_route(
    campus_map,
    start_pos,
    orders,
    battery=100.0,
    dynamic_blocks=None,
    seed=42,
) -> dict:
    t0 = time.perf_counter()
    evaluator = _RouteEvaluator(campus_map, tuple(start_pos), orders, dynamic_blocks)
    n = len(orders)
    initial_perm = list(range(n))
    if n <= 1:
        cost = evaluator.evaluate_cost(initial_perm)
        return _finalize_local_result("sa", evaluator, initial_perm, initial_perm, battery, 0, [cost], t0)

    rng = random.Random(seed)
    current = list(initial_perm)
    current_cost = evaluator.evaluate_cost(current)
    best_perm = list(current)
    best_cost = current_cost
    history = [best_cost]

    temperature = 25.0
    cooling_rate = 0.96
    iterations = 0

    while temperature > 0.1 and iterations < 300:
        iterations += 1
        i, j = rng.sample(range(n), 2)
        cand = list(current)
        cand[i], cand[j] = cand[j], cand[i]
        cand_cost = evaluator.evaluate_cost(cand)
        delta = cand_cost - current_cost
        if delta <= 0 or rng.random() < math.exp(-delta / temperature):
            current = cand
            current_cost = cand_cost
            if current_cost < best_cost:
                best_cost = current_cost
                best_perm = list(current)
        history.append(best_cost)
        temperature *= cooling_rate

    return _finalize_local_result("sa", evaluator, initial_perm, best_perm, battery, iterations, history, t0)


def optimize_delivery_sequence(
    campus_map,
    robot,
    orders,
    method: str = "sa",
    dynamic_blocks=None,
) -> dict:
    start_pos = _robot_pos(robot)
    battery = _robot_battery(robot)
    method_key = method.lower().strip()

    if method_key in ("hc", "hill_climbing"):
        result = hill_climbing_route(campus_map, start_pos, orders, battery=battery, dynamic_blocks=dynamic_blocks)
    elif method_key in ("beam", "local_beam"):
        result = local_beam_route(campus_map, start_pos, orders, beam_width=3, battery=battery, dynamic_blocks=dynamic_blocks)
    else:
        result = simulated_annealing_route(campus_map, start_pos, orders, battery=battery, dynamic_blocks=dynamic_blocks)

    return {
        "robot_id": _robot_id(robot),
        "method": result["method"],
        "initial_order": result["initial_order"],
        "optimized_order": result["optimized_order"],
        "waypoints": result["waypoints"],
        "full_path": result["full_path"],
        "initial_cost": result["initial_cost"],
        "optimized_cost": result["optimized_cost"],
        "saved_percent": result["saved_percent"],
        "needs_charging": result["needs_charging"],
        "charger_pos": result["charger_pos"],
        "iterations": result["iterations"],
        "history": result["history"],
        "time_ms": result["time_ms"],
    }
