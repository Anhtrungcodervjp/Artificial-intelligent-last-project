import sys
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi.testclient import TestClient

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
from ai_core.csp import (
    ac3_assign,
    ac3_prune,
    backtracking_fc_assign,
    min_conflicts_reassign,
    solve_order_assignment,
)
from ai_core.informed import (
    astar_search,
    greedy_best_first_search,
    manhattan_heuristic,
    rbfs_search,
    terrain_heuristic,
)
from ai_core.local_search import (
    hill_climbing_route,
    local_beam_route,
    optimize_delivery_sequence,
    simulated_annealing_route,
)
from ai_core.models import CampusMap, Order, SCENARIOS
from ai_core.simulation import (
    online_replan_step,
    sense_environment,
    step_dynamic_obstacles,
)
from ai_core.uninformed import bfs_search, dfs_search, ucs_search
from server import app


class TestAICore(unittest.TestCase):
    def setUp(self):
        self.campus_map = CampusMap()
        self.client = TestClient(app)

    def test_uninformed_search_algorithms(self):
        start = (11, 3)
        goal = (5, 8)
        bfs_res = bfs_search(self.campus_map, start, goal)
        dfs_res = dfs_search(self.campus_map, start, goal)
        ucs_res = ucs_search(self.campus_map, start, goal)
        for res in (bfs_res, dfs_res, ucs_res):
            self.assertTrue(res["found"])
            self.assertEqual(tuple(res["path"][0]), start)
            self.assertEqual(tuple(res["path"][-1]), goal)
        self.assertLessEqual(ucs_res["total_cost"], bfs_res["total_cost"])
        self.assertLessEqual(len(bfs_res["path"]), len(dfs_res["path"]))

    def test_informed_search_algorithms(self):
        start = (11, 3)
        goal = (5, 8)
        self.assertEqual(manhattan_heuristic(start, goal), 11)
        self.assertGreaterEqual(terrain_heuristic(self.campus_map, start, goal), 11)
        ucs_res = ucs_search(self.campus_map, start, goal)
        astar_res = astar_search(self.campus_map, start, goal, heuristic_mode="manhattan")
        astar_t = astar_search(self.campus_map, start, goal, heuristic_mode="terrain")
        greedy_res = greedy_best_first_search(self.campus_map, start, goal)
        rbfs_res = rbfs_search(self.campus_map, start, goal)
        for res in (astar_res, astar_t, greedy_res, rbfs_res):
            self.assertTrue(res["found"])
        self.assertEqual(astar_res["total_cost"], ucs_res["total_cost"])
        self.assertLess(astar_res["nodes_expanded"], ucs_res["nodes_expanded"])

    def test_local_search_route_optimization(self):
        sc1 = SCENARIOS["scenario_1"]
        robot = sc1["robots"][0]
        orders = sc1["orders"][:4]
        hc_res = hill_climbing_route(self.campus_map, robot.pos, orders, battery=robot.battery)
        beam_res = local_beam_route(self.campus_map, robot.pos, orders, battery=robot.battery)
        sa_res = simulated_annealing_route(self.campus_map, robot.pos, orders, battery=robot.battery)
        opt_res = optimize_delivery_sequence(self.campus_map, robot, orders, method="sa")
        for res in (hc_res, beam_res, sa_res, opt_res):
            self.assertLessEqual(res["optimized_cost"], res["initial_cost"])
            self.assertEqual(len(res["optimized_order"]), len(orders))
            self.assertTrue(len(res["full_path"]) >= 1)

    def test_csp_three_algorithms(self):
        for sc_id in ("scenario_1", "scenario_2", "scenario_3"):
            sc = SCENARIOS[sc_id]
            prune_res = ac3_prune(self.campus_map, sc["robots"], sc["orders"])
            self.assertIn("pruned_domains", prune_res)
            res_ac3 = ac3_assign(self.campus_map, sc["robots"], sc["orders"])
            res_bt = backtracking_fc_assign(self.campus_map, sc["robots"], sc["orders"], use_ac3=False)
            self.assertTrue(res_ac3["valid"])
            self.assertTrue(res_bt["valid"])
            self.assertEqual(res_ac3["mode"], "ac3")
            self.assertEqual(res_bt["mode"], "bt_fc")
            self.assertEqual(len(res_ac3["assignments"]), len(sc["orders"]))
            self.assertEqual(len(res_bt["assignments"]), len(sc["orders"]))
            new_orders = list(sc["orders"]) + [
                Order("ORD-NEW", "Đơn khẩn cấp", "LAB_AI", (11, 5), "CENTER", 0.5, 20, 1)
            ]
            mc_res = min_conflicts_reassign(
                self.campus_map,
                sc["robots"],
                new_orders,
                current_assignments=res_ac3["assignments"],
            )
            self.assertIn("ORD-NEW", mc_res["assignments"])
            api_res = solve_order_assignment(self.campus_map, sc["robots"], sc["orders"], mode="ac3")
            self.assertTrue(api_res["valid"])

    def test_complex_env_three_algorithms(self):
        and_or_res = and_or_slippery_search(self.campus_map, (11, 3), (11, 5), [(11, 4), (8, 5)])
        self.assertTrue(and_or_res["found"])
        self.assertTrue(len(and_or_res["nominal_path"]) >= 2)
        self.assertIn("plan_tree", and_or_res)

        sl_res = sensorless_search(self.campus_map, [(5, 5), (6, 5), (8, 5)], (5, 4))
        self.assertTrue(sl_res["found"])
        self.assertEqual(sl_res["final_belief"], [[5, 4]])
        self.assertTrue(len(sl_res["plan_actions"]) >= 1)
        self.assertEqual(sl_res["belief_trace"][-1]["belief"], [[5, 4]])

        po_res = partially_observable_search(self.campus_map, [(10, 5), (11, 5), (12, 5)], (11, 3))
        self.assertTrue(po_res["found"])
        self.assertTrue(po_res["belief_states_count"] >= 2)
        self.assertEqual(po_res["belief_trace"][-1]["belief"], [[11, 3]])
        self.assertEqual(po_res["plan_tree"]["type"], "OR")

    def test_simulation_helpers(self):
        sense_res = sense_environment(self.campus_map, (11, 3), [(11, 4), (20, 10)], [], radius=3)
        self.assertIn([11, 4], sense_res["newly_detected"])
        self.assertNotIn([20, 10], sense_res["newly_detected"])
        replan_res = online_replan_step(
            self.campus_map,
            {"pos": [11, 3], "battery": 80.0, "sensor_radius": 3},
            [11, 5],
            [[11, 3], [11, 4], [11, 5]],
            [],
            [[11, 4]],
        )
        self.assertTrue(replan_res["replanned"])
        self.assertEqual(replan_res["status"], "replanned")

    def test_adversarial_search(self):
        sc3 = SCENARIOS["scenario_3"]
        mm = minimax_decision(self.campus_map, (11, 3), (11, 5), sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
        ab = alphabeta_decision(self.campus_map, (11, 3), (11, 5), sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
        ex = expectimax_decision(self.campus_map, (11, 3), (11, 5), sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
        valid_labels = {"Đi thẳng", "Lách phải", "Lách trái", "Dừng chờ"}
        for res in (mm, ab, ex):
            self.assertIn(res["chosen_label"], valid_labels)
            self.assertEqual(len(res["candidates"]), 4)
        self.assertLessEqual(ab["nodes_evaluated"], mm["nodes_evaluated"])

    def test_fastapi_endpoints(self):
        r1 = self.client.get("/api/campus-init")
        self.assertEqual(r1.status_code, 200)
        self.assertIn("map", r1.json())
        self.assertIn("scenarios", r1.json())

        for mode in ("ac3", "bt_fc", "min_conflicts"):
            r2 = self.client.post("/api/assign-csp", json={"scenario_id": "scenario_2", "mode": mode})
            self.assertEqual(r2.status_code, 200)
            self.assertTrue(r2.json()["valid"])

        r3 = self.client.post("/api/optimize-route", json={"scenario_id": "scenario_1", "robot_id": "R1", "method": "sa"})
        self.assertEqual(r3.status_code, 200)
        self.assertIn("optimized_order", r3.json())

        for algo in ("bfs", "dfs", "ucs", "greedy", "astar", "rbfs"):
            r4 = self.client.post("/api/pathfind", json={"scenario_id": "scenario_1", "start": [11, 3], "goal": [5, 8], "algo": algo})
            self.assertEqual(r4.status_code, 200)
            self.assertTrue(r4.json()["found"])

        r4_bad = self.client.post("/api/pathfind", json={"scenario_id": "scenario_1", "start": [11, 3], "goal": [5, 8], "algo": "ids"})
        self.assertEqual(r4_bad.status_code, 400)

        r5 = self.client.post(
            "/api/step-dynamic",
            json={
                "scenario_id": "scenario_3",
                "robot_state": {"pos": [11, 3], "battery": 82.0, "sensor_radius": 3},
                "goal": [11, 5],
                "current_path": [[11, 3], [11, 4], [11, 5]],
                "known_blocks": [],
                "actual_blocks": [[11, 4]],
                "obstacles": [{"pos": [14, 5], "direction": [0, 1]}],
                "adversarial_algo": "alphabeta",
                "depth": 3,
            },
        )
        self.assertEqual(r5.status_code, 200)
        self.assertIn("replan", r5.json())
        self.assertIn("adversarial", r5.json())
        self.assertIn("obstacles", r5.json())

        for dtype in ("and_or", "sensorless", "partially_observable", "all"):
            r6 = self.client.post("/api/complex-demo", json={"demo_type": dtype})
            self.assertEqual(r6.status_code, 200)
        r6_all = self.client.post("/api/complex-demo", json={"demo_type": "all"}).json()
        self.assertTrue(r6_all["and_or"]["found"])
        self.assertTrue(r6_all["sensorless"]["found"])
        self.assertTrue(r6_all["partially_observable"]["found"])

        r7 = self.client.get("/api/benchmark")
        self.assertEqual(r7.status_code, 200)

    def test_terrain_heuristic_admissibility_all_cells(self):
        goals = [
            self.campus_map.buildings["LAB_AI"]["gate"],
            self.campus_map.buildings["LIB"]["gate"],
            self.campus_map.buildings["MULTI"]["gate"],
            self.campus_map.buildings["OFFICE"]["gate"],
        ]
        for goal in goals:
            for y in range(self.campus_map.height):
                for x in range(self.campus_map.width):
                    if not self.campus_map.is_passable(x, y):
                        continue
                    h_val = terrain_heuristic(self.campus_map, (x, y), goal)
                    res = astar_search(self.campus_map, (x, y), goal, heuristic_mode="manhattan")
                    if res["found"]:
                        self.assertLessEqual(h_val, res["total_cost"] + 1e-9)

    def test_search_optimality_and_completeness_10_pairs(self):
        pairs = [
            ((11, 3), (5, 4)),
            ((11, 3), (11, 5)),
            ((11, 3), (5, 8)),
            ((11, 3), (18, 4)),
            ((11, 3), (11, 10)),
            ((11, 3), (17, 10)),
            ((11, 3), (20, 8)),
            ((5, 4), (20, 8)),
            ((5, 8), (18, 4)),
            ((11, 10), (15, 3)),
        ]
        for start, goal in pairs:
            ucs_res = ucs_search(self.campus_map, start, goal)
            am_res = astar_search(self.campus_map, start, goal, heuristic_mode="manhattan")
            at_res = astar_search(self.campus_map, start, goal, heuristic_mode="terrain")
            rbfs_res = rbfs_search(self.campus_map, start, goal)
            self.assertEqual(ucs_res["total_cost"], am_res["total_cost"])
            self.assertEqual(ucs_res["total_cost"], at_res["total_cost"])
            self.assertEqual(ucs_res["total_cost"], rbfs_res["total_cost"])

    def test_minimax_alphabeta_equivalence_10_states(self):
        sc3 = SCENARIOS["scenario_3"]
        sc3_map = CampusMap(extra_crowded=sc3["extra_crowded"])
        test_states = [
            ((11, 3), (11, 5)),
            ((14, 4), (14, 8)),
            ((8, 4), (8, 8)),
            ((14, 5), (17, 5)),
            ((8, 8), (11, 8)),
            ((14, 8), (11, 10)),
            ((17, 8), (20, 8)),
            ((11, 5), (5, 4)),
            ((5, 8), (11, 10)),
            ((17, 10), (14, 5)),
        ]
        for rpos, goal in test_states:
            mm = minimax_decision(sc3_map, rpos, goal, sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
            ab = alphabeta_decision(sc3_map, rpos, goal, sc3["dynamic_obstacles"], sc3["blocked_cells"], depth=3)
            self.assertEqual(ab["best_score"], mm["best_score"])
            self.assertLessEqual(ab["nodes_evaluated"], mm["nodes_evaluated"])

    def test_step_dynamic_obstacles_60_ticks_no_collisions(self):
        sc3 = SCENARIOS["scenario_3"]
        sc3_map = CampusMap(extra_crowded=sc3["extra_crowded"])
        blocked = [list(b) for b in sc3["blocked_cells"]]
        blocked_set = {tuple(b) for b in blocked}
        robot_positions = [list(r.pos) for r in sc3["robots"]]
        robot_set = {tuple(rp) for rp in robot_positions}
        obstacles = [ob.to_dict() for ob in sc3["dynamic_obstacles"]]
        for _ in range(60):
            prev_positions = {ob["id"]: tuple(ob["pos"]) for ob in obstacles}
            obstacles = step_dynamic_obstacles(sc3_map, obstacles, robot_positions, blocked)
            cur_positions = {ob["id"]: tuple(ob["pos"]) for ob in obstacles}
            pos_list = list(cur_positions.values())
            self.assertEqual(len(pos_list), len(set(pos_list)))
            for p in pos_list:
                self.assertNotIn(p, robot_set)
                self.assertNotIn(p, blocked_set)
                self.assertTrue(sc3_map.is_passable(p[0], p[1], blocked_set))
            for oid_a, prev_a in prev_positions.items():
                cur_a = cur_positions[oid_a]
                for oid_b, prev_b in prev_positions.items():
                    if oid_a == oid_b:
                        continue
                    cur_b = cur_positions[oid_b]
                    self.assertFalse(cur_a == prev_b and cur_b == prev_a)

    def test_step_dynamic_obstacles_yields_when_robot_blocks(self):
        obstacles = [
            {
                "id": "OBS-YIELD",
                "kind": "pedestrian",
                "name": "Sinh viên tránh xe",
                "pos": [8, 5],
                "direction": [1, 0],
            }
        ]
        robot_positions = [[9, 5]]
        updated = step_dynamic_obstacles(self.campus_map, obstacles, robot_positions, [])
        self.assertEqual(len(updated), 1)
        new_pos = tuple(updated[0]["pos"])
        self.assertNotEqual(new_pos, (8, 5))
        self.assertNotEqual(new_pos, (9, 5))
        self.assertTrue(self.campus_map.is_passable(new_pos[0], new_pos[1]))


if __name__ == "__main__":
    unittest.main()
