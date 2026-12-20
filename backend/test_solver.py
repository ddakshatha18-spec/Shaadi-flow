import unittest
import subprocess
import sys
from pathlib import Path
from optimizer import add_rsvp, optimize_seating
import solver as solver_api


def guests(n):
    return [{"id": i + 1, "name": f"Guest {i+1}", "email": f"g{i+1}@example.test", "phone": None,
             "family_id": f"F{i//4}", "age_group": "adult", "accessibility": "none",
             "comfort_pref": "any", "dietary": "none", "rsvp_status": "confirmed",
             "checked_in": False, "table_id": None, "seat_number": None} for i in range(n)]


def tables(n, cap=8):
    return [{"id": f"T{i:02}", "capacity": cap, "wheelchair_accessible": True,
             "hearing_accessible": True, "vision_accessible": True,
             "comfortable": True, "zones": ["front", "middle", "back", "aisle"]} for i in range(n)]


def scale_fixture(n):
    guest_rows, table_rows = guests(n), tables((n + 7)//8)
    if n == 400:
        for i, guest in enumerate(guest_rows):
            guest["age_group"] = "senior" if i % 5 == 0 else "adult"
            guest["comfort_pref"] = ("front", "middle", "aisle")[i % 3]
            if guest["age_group"] == "senior": guest["require_comfortable"] = True
            if i < 4: guest["accessibility"] = "wheelchair"
            elif i < 8: guest["accessibility"] = "hearing"
            elif i < 12: guest["accessibility"] = "vision"
            if i >= 396: guest["avoid_draughts"] = True
        for i, table in enumerate(table_rows):
            table["wheelchair_accessible"] = i < 5
            table["hearing_accessible"] = i < 10
            table["vision_accessible"] = i < 10
            table["comfortable"] = i < 25
            table["zones"] = [("front", "middle", "aisle")[i % 3]]
            table["draughty"] = i == len(table_rows) - 1
    return guest_rows, table_rows


class SeatingOptimizerTests(unittest.TestCase):
    def test_solver_lazy_bridge_api_delegates_real_results(self):
        gs, ts = guests(2), tables(1, 2)
        normal = solver_api.optimize_seating(gs, ts, time_limit_seconds=2, num_workers=1)
        self.assertEqual(normal["status"], "OPTIMAL")
        self.assertEqual(len(normal["assignments"]), 2)

        late = dict(guests(1)[0], id=3)
        rsvp = solver_api.add_rsvp(late, gs, ts, normal["assignments"],
                                   time_limit_seconds=2, num_workers=1)
        self.assertEqual(rsvp["status"], "INFEASIBLE")
        self.assertEqual(rsvp["assignments"], [])

    def test_solver_lazy_bridge_import_is_cycle_free_in_fresh_process(self):
        script = r'''import importlib.util, json, sys
from pathlib import Path
backend = Path.cwd()
spec = importlib.util.spec_from_file_location("solver", backend / "solver.py")
module = importlib.util.module_from_spec(spec)
sys.modules["solver"] = module
spec.loader.exec_module(module)
guests = [{"id": 1, "rsvp_status": "confirmed"}]
tables = [{"id": "T1", "capacity": 1}]
result = module.optimize_seating(guests, tables, time_limit_seconds=2, num_workers=1)
late = {"id": 2, "rsvp_status": "confirmed"}
impossible = module.add_rsvp(late, guests, tables, result["assignments"], time_limit_seconds=2, num_workers=1)
print(json.dumps({"normal": result["status"], "normal_count": len(result["assignments"]),
                  "late": impossible["status"], "late_count": len(impossible["assignments"])}))
'''
        completed = subprocess.run(
            [sys.executable, "-c", script], cwd=Path(__file__).parent,
            check=True, capture_output=True, text=True, timeout=20,
        )
        import json
        result = json.loads(completed.stdout.strip().splitlines()[-1])
        self.assertEqual(result, {"normal": "OPTIMAL", "normal_count": 1,
                                  "late": "INFEASIBLE", "late_count": 0})

    def check_plan(self, result, expected_guests, venue):
        self.assertIn(result["status"], ("OPTIMAL", "FEASIBLE"), result["diagnostics"])
        actual = result["assignments"]
        self.assertEqual(len(actual), len(expected_guests))
        self.assertEqual({a["guestId"] for a in actual}, {g["id"] for g in expected_guests})
        self.assertEqual(len({(a["tableId"], a["seatNumber"]) for a in actual}), len(actual))
        capacity = {t["id"]: t["capacity"] for t in venue}
        table_counts = {}
        for a in actual:
            table_counts[a["tableId"]] = table_counts.get(a["tableId"], 0) + 1
            self.assertLessEqual(a["seatNumber"], capacity[a["tableId"]])
        self.assertTrue(all(n <= capacity[t] for t, n in table_counts.items()))

    def test_scale_10_20_100_400(self):
        for n in (10, 20, 100, 400):
            with self.subTest(guests=n):
                gs, ts = scale_fixture(n)
                result = optimize_seating(gs, ts, time_limit_seconds=60 if n == 400 else 20)
                self.check_plan(result, gs, ts)
                if n == 400:
                    venue_by_id = {t["id"]:t for t in ts}
                    guest_by_id = {g["id"]:g for g in gs}
                    for assignment in result["assignments"]:
                        guest = guest_by_id[assignment["guestId"]]
                        table = venue_by_id[assignment["tableId"]]
                        if guest["accessibility"] != "none":
                            self.assertTrue(table[f"{guest['accessibility']}_accessible"])
                        if guest.get("require_comfortable"):
                            self.assertTrue(table["comfortable"])
                print(f"BENCHMARK guests={n} tables={len(ts)} status={result['status']} model_s={result.get('model_construction_seconds', 0):.4f} solver_s={result.get('solver_execution_seconds', 0):.4f} total_s={result['wall_time_seconds']:.4f} changed={len(result['changes'])} objective={result['objective_score']}")

    def test_only_confirmed_guests(self):
        gs, ts = guests(3), tables(1, 3)
        gs[1]["rsvp_status"] = "pending"
        gs[2]["rsvp_status"] = "declined"
        result = optimize_seating(gs, ts)
        self.check_plan(result, [gs[0]], ts)
        self.assertEqual(set(result["excluded_guest_ids"]), {gs[1]["id"], gs[2]["id"]})

    def test_capacity_and_infeasible(self):
        result = optimize_seating(guests(3), tables(1, 2))
        self.assertEqual(result["status"], "INFEASIBLE")
        self.assertEqual(result["assignments"], [])

    def test_guests_must_separate(self):
        gs = guests(2); gs[0]["must_separate"] = [gs[1]["id"]]
        result = optimize_seating(gs, tables(1, 2))
        self.assertEqual(result["status"], "INFEASIBLE")
        ts = tables(2, 2); result = optimize_seating(gs, ts)
        self.check_plan(result, gs, ts)
        self.assertNotEqual(result["assignments"][0]["tableId"], result["assignments"][1]["tableId"])

    def test_mandatory_and_allowed_table_restrictions(self):
        gs, ts = guests(2), tables(3, 2)
        gs[0]["mandatory_table_id"] = "T01"
        gs[1]["allowed_table_ids"] = ["T02"]
        result = optimize_seating(gs, ts)
        self.check_plan(result, gs, ts)
        by_id = {a["guestId"]:a["tableId"] for a in result["assignments"]}
        self.assertEqual(by_id[gs[0]["id"]], "T01")
        self.assertEqual(by_id[gs[1]["id"]], "T02")

    def test_family_preference(self):
        gs = guests(4)
        for guest in gs: guest["family_id"] = "F1"
        ts = tables(2, 4); result = optimize_seating(gs, ts)
        self.check_plan(result, gs, ts)
        self.assertEqual(len({a["tableId"] for a in result["assignments"]}), 1)

    def test_wheelchair_hearing_vision_require_separate_suitability(self):
        for requirement, key in (("wheelchair", "wheelchair_accessible"),
                                 ("hearing", "hearing_accessible"), ("vision", "vision_accessible")):
            with self.subTest(accessibility=requirement):
                gs = guests(1); gs[0]["accessibility"] = requirement
                ts = [{"id":"unsuitable", "capacity":1}, {"id":"suitable", "capacity":1, key:True}]
                result = optimize_seating(gs, ts)
                self.assertEqual(result["status"], "OPTIMAL")
                self.assertEqual(result["assignments"][0]["tableId"], "suitable")

    def test_accessibility_infeasible_when_no_suitable_table(self):
        gs = guests(1); gs[0]["accessibility"] = "hearing"
        result = optimize_seating(gs, [{"id":"T0", "capacity":1, "wheelchair_accessible":True}])
        self.assertEqual(result["status"], "INFEASIBLE")

    def test_elderly_comfort_requirement_is_hard(self):
        gs = guests(1); gs[0].update(age_group="senior", require_comfortable=True)
        ts = [{"id":"plain", "capacity":1}, {"id":"comfortable", "capacity":1, "comfortable":True}]
        result = optimize_seating(gs, ts)
        self.assertEqual(result["assignments"][0]["tableId"], "comfortable")

    def test_comfort_preference_scoring(self):
        gs = guests(1); gs[0]["comfort_pref"] = "front"
        ts = [{"id":"back", "capacity":1, "zones":["back"]}, {"id":"front", "capacity":1, "zones":["front"]}]
        result = optimize_seating(gs, ts)
        self.assertEqual(result["assignments"][0]["tableId"], "front")

    def test_avoid_draught_and_senior_comfort_scoring(self):
        gs = guests(2)
        gs[0]["avoid_draughts"] = True
        gs[1]["age_group"] = "senior"
        ts = [{"id":"draughty", "capacity":2, "draughty":True},
              {"id":"comfortable", "capacity":2, "comfortable":True}]
        result = optimize_seating(gs, ts)
        by_guest = {a["guestId"]:a["tableId"] for a in result["assignments"]}
        self.assertEqual(by_guest[gs[0]["id"]], "comfortable")
        self.assertEqual(by_guest[gs[1]["id"]], "comfortable")

    def test_companion_preference_scoring(self):
        gs, ts = guests(2), tables(2, 2)
        gs[0]["preferred_companions"] = [gs[1]["id"]]
        result = optimize_seating(gs, ts)
        self.assertEqual(result["assignments"][0]["tableId"], result["assignments"][1]["tableId"])

    def test_invalid_and_duplicate_guest_or_table_ids(self):
        self.assertEqual(optimize_seating([guests(1)[0], guests(1)[0]], tables(1))["status"], "INVALID")
        self.assertEqual(optimize_seating([{}], tables(1))["status"], "INVALID")
        duplicate_tables = tables(2); duplicate_tables[1]["id"] = duplicate_tables[0]["id"]
        self.assertEqual(optimize_seating(guests(1), duplicate_tables)["status"], "INVALID")

    def test_existing_assignments_and_seat_numbers_preserved_when_feasible(self):
        gs, ts = guests(3), tables(1, 4)
        old = [{"guestId":g["id"], "tableId":"T00", "seatNumber":n} for g, n in zip(gs, (4, 2, 3))]
        result = add_rsvp({**guests(1)[0], "id":99}, gs, ts, old)
        self.check_plan(result, gs + [{"id":99}], ts)
        self.assertEqual([change["guestId"] for change in result["changes"]], [99])
        self.assertIsNone(result["changes"][0]["from"])
        self.assertEqual(result["changes"][0]["to"], {"tableId":"T00", "seatNumber":1})
        self.assertEqual({a["guestId"]:a["seatNumber"] for a in result["assignments"][:3]}, {1:4, 2:2, 3:3})

    def test_optimization_run_increments_from_history(self):
        gs, ts = guests(1), tables(1)
        old = [{"guestId":1, "tableId":"T00", "seatNumber":1, "optimization_run":7}]
        result = optimize_seating(gs, ts, old)
        self.assertEqual(result["assignments"][0]["optimization_run"], 8)

    def test_minimum_disruption_when_capacity_requires_move(self):
        gs, ts = guests(2), tables(3, 1)
        old = [{"guestId":g["id"], "tableId":f"T{i:02}", "seatNumber":1} for i, g in enumerate(gs)]
        new_guest = {**guests(1)[0], "id":99, "mandatory_table_id":"T00"}
        result = add_rsvp(new_guest, gs, ts, old)
        self.check_plan(result, gs + [new_guest], ts)
        self.assertEqual(len(result["changes"]), 2)
        self.assertEqual(sum(change["from"] is None for change in result["changes"]), 1)
        self.assertEqual(sum(change["from"] is not None for change in result["changes"]), 1)

    def test_cancellation_is_reported_as_removed_assignment(self):
        gs, ts = guests(2), tables(1, 2)
        old = [{"guestId":g["id"], "tableId":"T00", "seatNumber":i+1} for i,g in enumerate(gs)]
        gs[1]["rsvp_status"] = "declined"
        result = optimize_seating(gs, ts, old)
        self.check_plan(result, [gs[0]], ts)
        self.assertEqual(result["changes"], [{"guestId":2,
            "from":{"tableId":"T00", "seatNumber":2}, "to":None}])

    def test_changed_accessibility_and_comfort_requirements_are_respected(self):
        gs, ts = guests(1), [{"id":"T00", "capacity":1, "comfortable":True},
                            {"id":"T01", "capacity":1, "wheelchair_accessible":True, "zones":["aisle"]}]
        old = [{"guestId":1, "tableId":"T00", "seatNumber":1}]
        gs[0].update(accessibility="wheelchair", age_group="senior", require_comfortable=False, comfort_pref="aisle")
        result = optimize_seating(gs, ts, old)
        self.assertEqual(result["assignments"][0]["tableId"], "T01")
        self.assertEqual(result["changes"][0]["from"], {"tableId":"T00", "seatNumber":1})

    def test_infeasible_rsvp_returns_no_assignments_and_keeps_prior_input_unchanged(self):
        gs, ts = guests(1), tables(1, 1)
        old = [{"guestId":1, "tableId":"T00", "seatNumber":1}]
        result = add_rsvp({**guests(1)[0], "id":2, "mandatory_table_id":"missing"}, gs, ts, old)
        self.assertEqual(result["status"], "INFEASIBLE")
        self.assertEqual(result["assignments"], [])
        self.assertEqual(old, [{"guestId":1, "tableId":"T00", "seatNumber":1}])

    def test_entire_family_can_confirm_late(self):
        gs, ts = guests(1), tables(2, 4)
        old = optimize_seating(gs, ts)["assignments"]
        late = [{**guests(1)[0], "id":i, "family_id":"F0"} for i in (2,3,4)]
        result = optimize_seating(gs + late, ts, old)
        self.check_plan(result, gs + late, ts)
        self.assertEqual(len({a["tableId"] for a in result["assignments"]}), 1)

    def test_independent_concurrent_optimizer_calls(self):
        from concurrent.futures import ThreadPoolExecutor
        gs, ts = guests(8), tables(2, 4)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: optimize_seating(gs, ts, time_limit_seconds=3, num_workers=1), range(2)))
        for result in results:
            self.check_plan(result, gs, ts)

    def test_no_confirmed_guest_and_invalid_accessibility(self):
        gs, ts = guests(1), tables(1)
        gs[0]["rsvp_status"] = "pending"
        self.assertEqual(optimize_seating(gs, ts)["status"], "NO_CONFIRMED_GUESTS")
        gs[0].update(rsvp_status="confirmed", accessibility="unknown")
        self.assertEqual(optimize_seating(gs, ts)["status"], "INVALID")


if __name__ == "__main__":
    unittest.main(verbosity=2)
