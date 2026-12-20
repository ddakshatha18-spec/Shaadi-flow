# Seating optimizer

Install backend dependencies with `python -m pip install -r requirements.txt`. If your environment sets `PIP_NO_INDEX=1`, override it for the install process first. Run all optimizer and AWS adapter tests from `backend` with `python -m unittest -v`.

`optimize_seating(guests, tables, existing_assignments=None, time_limit_seconds=60, weights=None)` accepts Person 3 guest dictionaries with `id`, `name`, `email`, `phone`, `family_id`, `age_group`, `accessibility`, `comfort_pref`, `dietary`, `rsvp_status`, `checked_in`, `table_id`, and `seat_number`. Only `rsvp_status == "confirmed"` guests are seated. Optional optimizer-only relationship fields include `friends`, `preferred_companions`, `must_separate`, `require_comfortable`, `avoid_zones`, `avoid_draughts`, mandatory/allowed table IDs, and preferred table IDs. Tables use `id` (or `tableId`), integer `capacity`, and suitability fields `wheelchair_accessible`, `hearing_accessible`, `vision_accessible`, `comfortable`, `zones`, and `draughty`. The legacy `accessible` table field remains a wheelchair fallback only. Hearing and vision support require their explicit matching fields. Venue geometry and coordinates are intentionally outside this module; Person 1 must provide real suitability data. Existing assignment entries accept either camelCase or snake_case IDs.

The result contains `assignments` with `guestId`, `tableId`, `seatNumber` (and snake_case aliases for the existing API), and `optimization_run`; the run defaults to one more than the maximum run number in the previous assignments, or 1 when no history is supplied. It also returns status (`OPTIMAL`, `FEASIBLE`, `INFEASIBLE`, `INVALID`, or `NO_CONFIRMED_GUESTS`), objective score, changes from existing assignments, diagnostics, excluded guest IDs, model construction time, solver time, and total wall time. A feasible result is not described as optimal unless CP-SAT proves optimality. Prior seat numbers are retained whenever the old table assignment remains and the seat is still valid and available; remaining seats are filled uniquely. Change entries use `from: null` for new guests and `to: null` for guests removed from a plan; an initial optimization with no previous plan reports no changes.

The CP-SAT model assigns each confirmed guest to exactly one table, enforces table capacity, separation and suitability restrictions, then rewards family cohesion, companions, comfort and preferred zones while penalizing unsuitable/draughty zones. Existing table retention is lexicographically prioritized over soft preferences. `add_rsvp` invokes the same model with a confirmed RSVP guest included. The module calculates and returns an `optimization_run` value but does not write the backend's `seating_assignments` history; Person 3 must persist each assignment row using that value as part of API integration.

## Shared-repository integration status (checked 2026-12-20)

The current `origin/feature/backend-person3` branch adds `TableIn`, `/optimize`, `/guests/late-rsvp`, assignment history and an `optimizer_bridge.py`. The frontend branch posts tables at both endpoints. The JSON table shape matches this optimizer: `id`, `capacity`, `wheelchair_accessible`, `hearing_accessible`, `vision_accessible`, `comfortable`, `zones`, and `draughty`. Frontend tables also carry geometry and presentation fields; its API mapper sends suitability fields and maps warm/front/back/aisle tags to zones. Coordinates are not optimizer inputs. Guest dictionaries in the API bridge match Person 3's guest model and the exact Person 3 guest schema; only confirmed guests are assigned.

Person 3's bridge loads `solver.py` first and calls its `optimize_seating()` / `add_rsvp()` methods when present. Those lazy compatibility entry points now delegate to `optimizer.py`; the optimizer's `from solver import build_model` resolves to the already loaded model module, avoiding an import-time cycle. Regression tests execute the same `spec_from_file_location("solver", ...)` loading pattern in a fresh Python process and verify real `OPTIMAL` and `INFEASIBLE` results. The bridge therefore reaches the real optimizer with this Person 2 branch present. Its legacy placeholder fallback remains reachable only if the solver module cannot load or does not expose the public methods; the current checked-in Person 2 `solver.py` does expose both.

The current late-RSVP route adds the new guest to the database, queries all confirmed guests (including that new guest), then calls `add_rsvp(new_guest, guests_payload, ...)`. Person 2's `add_rsvp` appends `new_guest`; this duplicates its ID and returns `INVALID` (never a false successful plan). Pass only the *other* confirmed guests to `add_rsvp`, or pass the full confirmed list to `optimize_seating` directly with previous assignments. The route currently queries the newest 500 history rows across all runs; it must select exactly the latest successful `optimization_run` and one latest row per guest before reseating. This is necessary for accurate retention and change reporting.

The API must persist and return only successful `OPTIMAL`/`FEASIBLE` results. The current route persists even non-success results (though it adds no rows) and returns `objective_score=0` for `None`; it should preserve the last good plan, return diagnostics, and use a non-success HTTP status where appropriate. `OptimizeResponse` on the current branch omits the frontend-declared `optimization_run` and `wall_time_seconds` fields. Add both as nullable fields and populate from the optimizer result. Persist assignments and current `Guest.table_id`/`seat_number` in one transaction, with a uniqueness guard on `(optimization_run, guest_id)` and stale-run protection for concurrent optimization. Ensure persistence failure rolls back the guest insertion as well as plan writes for late RSVP.

The current Person 3 branch has a request-supplied venue table contract, so a venue CRUD API/model is not required for this integration. Person 1's source-of-truth venue data still needs to populate the submitted table suitability fields correctly. The frontend's demo venue supplies explicit per-table properties; live backend venue CRUD remains marked mock in the frontend integration status.

The intended request contract is:

```json
{
  "tables": [{"id":"T01", "capacity":8, "wheelchair_accessible":true,
    "hearing_accessible":true, "vision_accessible":true, "comfortable":true,
    "zones":["front"], "draughty":false}],
  "force_reoptimize": false
}
```

The `/optimize` endpoint should query confirmed `Guest` rows and the latest successful `SeatingAssignment` run, serialize their fields to dictionaries, and call:

```python
result = optimize_seating(guest_dicts, table_dicts, previous_assignment_dicts)
```

For `OPTIMAL` or `FEASIBLE`, persist every returned assignment in one transaction with its `optimization_run`, and update the current guest table/seat fields in that same transaction if those fields remain the current-plan source. Add a uniqueness guard for `(optimization_run, guest_id)` and reject a stale concurrent update when the previous run changed during optimization. For `INFEASIBLE`, `INVALID`, or `NO_CONFIRMED_GUESTS`, return the status and diagnostics without changing the last successful plan. The current `/optimize` response schema also needs fields for `objective_score`, `changes`, `diagnostics`, and `optimization_run`; map assignment fields to `guest_id`, `table_id`, `seat_number`, and `optimization_run`. Convert unexpected optimizer/database errors to a non-success HTTP response and roll back the transaction.

Person 1 must supply real capacities and suitability fields. Entrances, exits, walkways, zone geometry, draught maps, and coordinates do not affect this optimizer. Person 4 and Person 1 can consume returned IDs and seat numbers; the Person 1 venue visualization remains outside this module. Frontend live requests use a 90-second timeout, while the optimizer's default solve limit is 60 seconds.
