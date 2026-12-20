"""Public seating optimizer API, independent of AWS and persistence."""
import math
import time
from ortools.sat.python import cp_model
from constraints import SeatingInputError, validate_inputs
from solver import build_model


def optimize_seating(guests, tables, existing_assignments=None, time_limit_seconds=60, weights=None,
                     num_workers=8, optimization_run=None):
    started = time.perf_counter()
    try:
        if not isinstance(time_limit_seconds, (int, float)) or not math.isfinite(time_limit_seconds) or time_limit_seconds <= 0:
            raise SeatingInputError("time_limit_seconds must be a positive finite number")
        if not isinstance(num_workers, int) or num_workers < 1:
            raise SeatingInputError("num_workers must be a positive integer")
        validate_inputs(guests, tables)
        previous_runs = [a.get("optimization_run", 0) for a in (existing_assignments or [])]
        if optimization_run is None:
            optimization_run = max(previous_runs, default=0) + 1
        if not isinstance(optimization_run, int) or isinstance(optimization_run, bool) or optimization_run < 1:
            raise SeatingInputError("optimization_run must be a positive integer")
        excluded_guest_ids = [g.get("id", g.get("guestId")) for g in guests if g.get("rsvp_status") != "confirmed"]
        guests = [g for g in guests if g.get("rsvp_status") == "confirmed"]
        if not guests:
            return {"status": "NO_CONFIRMED_GUESTS", "assignments": [], "objective_score": 0,
                    "changes": [], "diagnostics": ["There are no confirmed guests to seat."],
                    "wall_time_seconds": time.perf_counter()-started, "excluded_guest_ids": excluded_guest_ids,
                    "optimization_run": optimization_run, "model_construction_seconds": 0.0,
                    "solver_execution_seconds": 0.0}
        model_started = time.perf_counter()
        model, x, guest_ids, table_ids = build_model(guests, tables, existing_assignments, weights)
        model_construction_seconds = time.perf_counter() - model_started
    except (SeatingInputError, TypeError, AttributeError) as exc:
        return {"status": "INVALID", "assignments": [], "objective_score": None,
                "changes": [], "diagnostics": [str(exc)], "wall_time_seconds": time.perf_counter()-started}
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = float(time_limit_seconds)
    solver.parameters.num_search_workers = num_workers
    solver_started = time.perf_counter()
    status = solver.Solve(model)
    solver_execution_seconds = time.perf_counter() - solver_started
    status_name = solver.StatusName(status)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        capacity = sum(t.get("capacity", 0) for t in tables)
        return {"status": status_name, "assignments": [], "objective_score": None,
                "changes": [], "diagnostics": ["No feasible seating plan found."] + ([f"Total capacity {capacity} is less than {len(guests)} confirmed guests."] if capacity < len(guests) else []),
                "wall_time_seconds": time.perf_counter()-started, "optimization_run": optimization_run,
                "model_construction_seconds": model_construction_seconds,
                "solver_execution_seconds": solver_execution_seconds}

    old = {a.get("guestId", a.get("guest_id")): (a.get("tableId", a.get("table_id")), a.get("seatNumber", a.get("seat_number")))
           for a in (existing_assignments or [])}
    chosen = {gid: next(tid for tid in table_ids if solver.Value(x[gid, tid])) for gid in guest_ids}
    capacities = {t.get("id", t.get("tableId")): t["capacity"] for t in tables}
    occupied = {tid: set() for tid in table_ids}
    seat_by_guest = {}
    # Keep existing seat numbers whenever the guest remains at that table and that
    # seat is valid/free; then fill remaining seats deterministically.
    for gid in guest_ids:
        if gid in old:
            tid, seat = old[gid]
            if tid == chosen[gid] and isinstance(seat, int) and 1 <= seat <= capacities[tid] and seat not in occupied[tid]:
                occupied[tid].add(seat)
                seat_by_guest[gid] = seat
    for gid in guest_ids:
        if gid in seat_by_guest:
            continue
        tid = chosen[gid]
        seat = next(n for n in range(1, capacities[tid] + 1) if n not in occupied[tid])
        occupied[tid].add(seat)
        seat_by_guest[gid] = seat
    assignments = [{"guestId": gid, "guest_id": gid, "tableId": chosen[gid], "table_id": chosen[gid],
                    "seatNumber": seat_by_guest[gid], "seat_number": seat_by_guest[gid],
                    "optimization_run": optimization_run} for gid in guest_ids]
    current = {a["guestId"]: (a["tableId"], a["seatNumber"]) for a in assignments}
    changes = []
    if existing_assignments is not None:
        for gid in dict.fromkeys([*guest_ids, *old.keys()]):
            previous_assignment = old.get(gid)
            current_assignment = current.get(gid)
            if previous_assignment != current_assignment:
                changes.append({"guestId": gid,
                    "from": ({"tableId": previous_assignment[0], "seatNumber": previous_assignment[1]} if previous_assignment else None),
                    "to": ({"tableId": current_assignment[0], "seatNumber": current_assignment[1]} if current_assignment else None)})
    return {"status": status_name, "assignments": assignments, "objective_score": solver.ObjectiveValue(),
            "changes": changes, "diagnostics": [], "wall_time_seconds": time.perf_counter()-started,
            "excluded_guest_ids": excluded_guest_ids, "optimization_run": optimization_run,
            "model_construction_seconds": model_construction_seconds,
            "solver_execution_seconds": solver_execution_seconds}


def add_rsvp(new_guest, guests, tables, existing_assignments, **kwargs):
    """Re-optimize with an RSVP added, prioritizing maximum retention of old seats."""
    if new_guest.get("rsvp_status") != "confirmed":
        return optimize_seating(guests + [new_guest], tables, existing_assignments, **kwargs)
    return optimize_seating(guests + [new_guest], tables, existing_assignments, **kwargs)
