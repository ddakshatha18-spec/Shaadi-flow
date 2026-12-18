"""Input validation and CP-SAT constraint construction for seating."""
from ortools.sat.python import cp_model


class SeatingInputError(ValueError):
    pass


def validate_inputs(guests, tables):
    if not isinstance(guests, list) or not isinstance(tables, list):
        raise SeatingInputError("guests and tables must be lists")
    ids = [g.get("id", g.get("guestId")) for g in guests if isinstance(g, dict)]
    if len(ids) != len(guests) or any(i is None for i in ids):
        raise SeatingInputError("each guest must be an object with id or guestId")
    try:
        duplicate_guest_ids = len(set(ids)) != len(ids)
    except TypeError as exc:
        raise SeatingInputError("guest IDs must be strings or integers") from exc
    if duplicate_guest_ids:
        raise SeatingInputError("duplicate guest IDs")
    tids = [t.get("id", t.get("tableId")) for t in tables if isinstance(t, dict)]
    if len(tids) != len(tables) or any(i is None for i in tids):
        raise SeatingInputError("each table must be an object with id or tableId")
    try:
        duplicate_table_ids = len(set(tids)) != len(tids)
    except TypeError as exc:
        raise SeatingInputError("table IDs must be strings or integers") from exc
    if duplicate_table_ids:
        raise SeatingInputError("duplicate table IDs")
    for t in tables:
        cap = t.get("capacity")
        if not isinstance(cap, int) or isinstance(cap, bool) or cap < 0:
            raise SeatingInputError(f"table {t.get('id', t.get('tableId'))} capacity must be a nonnegative integer")
    for guest in guests:
        if guest.get("accessibility", "none") not in (None, "", "none", "wheelchair", "hearing", "vision"):
            raise SeatingInputError(f"guest {guest.get('id', guest.get('guestId'))} has unsupported accessibility requirement")
    return ids, tids


def add_hard_constraints(model, guests, tables, x, guest_ids, table_ids):
    by_guest = {g.get("id", g.get("guestId")): g for g in guests}
    by_table = {t.get("id", t.get("tableId")): t for t in tables}
    for gid in guest_ids:
        model.Add(sum(x[gid, tid] for tid in table_ids) == 1)
        guest = by_guest[gid]
        mandatory = guest.get("mandatory_table_id", guest.get("mandatoryTableId"))
        allowed = guest.get("allowed_table_ids", guest.get("allowedTableIds"))
        for tid in table_ids:
            if mandatory is not None and tid != mandatory:
                model.Add(x[gid, tid] == 0)
            if allowed is not None and tid not in allowed:
                model.Add(x[gid, tid] == 0)
            table = by_table[tid]
            accessibility = guest.get("accessibility", "none")
            suitable_key = {"wheelchair": "wheelchair_accessible", "hearing": "hearing_accessible", "vision": "vision_accessible"}.get(accessibility)
            if suitable_key:
                # Legacy `accessible` is only a wheelchair fallback; hearing and vision
                # requirements need explicit venue suitability metadata.
                suitable = table.get(suitable_key, table.get("accessible", False) if accessibility == "wheelchair" else False)
                if not suitable:
                    model.Add(x[gid, tid] == 0)
            if (guest.get("age_group") == "senior" or guest.get("elderly")) and guest.get("require_comfortable", False) and not table.get("comfortable", False):
                model.Add(x[gid, tid] == 0)
    for tid in table_ids:
        model.Add(sum(x[gid, tid] for gid in guest_ids) <= by_table[tid]["capacity"])
    for g in guests:
        gid = g.get("id", g.get("guestId"))
        for other in g.get("must_separate", g.get("mustSeparate", [])):
            if other not in by_guest:
                raise SeatingInputError(f"guest {gid} must_separate references unknown guest {other}")
            for tid in table_ids:
                model.Add(x[gid, tid] + x[other, tid] <= 1)
    return by_guest, by_table
