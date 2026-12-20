"""CP-SAT seating model assembly and assignment extraction."""
from ortools.sat.python import cp_model
from constraints import SeatingInputError, add_hard_constraints, validate_inputs


def build_model(guests, tables, existing_assignments=None, weights=None):
    guest_ids, table_ids = validate_inputs(guests, tables)
    weights = {"family": 10, "friend": 8, "preferred": 12, "comfort": 6, "avoid_zone": 6, **(weights or {})}
    if set(weights) - {"family", "friend", "preferred", "comfort", "avoid_zone"}:
        raise SeatingInputError("weights may contain family, friend, preferred, comfort, and avoid_zone only")
    if any(not isinstance(v, int) or isinstance(v, bool) or v < 0 for v in weights.values()):
        raise SeatingInputError("soft preference weights must be nonnegative integers")

    model = cp_model.CpModel()
    x = {(gid, tid): model.NewBoolVar(f"g{gi}_t{ti}")
         for gi, gid in enumerate(guest_ids) for ti, tid in enumerate(table_ids)}
    by_guest, by_table = add_hard_constraints(model, guests, tables, x, guest_ids, table_ids)
    guest_index = {gid: i for i, gid in enumerate(guest_ids)}
    pairs = set()
    families = {}
    for i, guest in enumerate(guests):
        gid = guest.get("id", guest.get("guestId"))
        if guest.get("family_id"):
            families.setdefault(guest["family_id"], []).append(gid)
        for field, kind in (("friends", "friend"), ("preferred_companions", "preferred"), ("preferredCompanions", "preferred")):
            for oid in guest.get(field, []):
                if oid in guest_index and oid != gid:
                    if guest_index[gid] < guest_index[oid]:
                        pairs.add((gid, oid, kind))
                    else:
                        pairs.add((oid, gid, kind))

    terms = []
    family_cohesion_bound = 0
    family_presence_vars = []
    for family_index, members in enumerate(families.values()):
        if len(members) < 2:
            continue
        family_cohesion_bound += len(members) - 1
        for table_index, tid in enumerate(table_ids):
            present = model.NewBoolVar(f"family_present_{family_index}_{table_index}")
            family_presence_vars.append((present, members, tid))
            for gid in members:
                model.Add(x[gid, tid] <= present)
            model.Add(present <= sum(x[gid, tid] for gid in members))
            # Reward each family member sharing a table beyond the first occupant.
            terms.append(weights["family"] * (sum(x[gid, tid] for gid in members) - present))
    for a, b, kind in pairs:
        same_table_vars = []
        for tid in table_ids:
            same = model.NewBoolVar(f"same_{len(terms)}_{len(same_table_vars)}")
            model.Add(same <= x[a, tid])
            model.Add(same <= x[b, tid])
            model.Add(same >= x[a, tid] + x[b, tid] - 1)
            same_table_vars.append(same)
        terms.extend(weights[kind] * same for same in same_table_vars)

    for gid, guest in by_guest.items():
        prefs = set(guest.get("preferred_table_ids", guest.get("preferredTableIds", [])))
        comfort = guest.get("comfort_pref", "any")
        if comfort and comfort != "any":
            prefs.update(t.get("id", t.get("tableId")) for t in tables if comfort in t.get("zones", []))
        if guest.get("age_group") == "senior" or guest.get("elderly"):
            prefs.update(t.get("id", t.get("tableId")) for t in tables if t.get("comfortable", False))
        for tid in prefs & set(table_ids):
            terms.append(weights["comfort"] * x[gid, tid])
        avoid_zones = set(guest.get("avoid_zones", guest.get("avoidZones", [])))
        avoid_draughts = guest.get("avoid_draughts", guest.get("avoidDraughts", False))
        for table in tables:
            tid = table.get("id", table.get("tableId"))
            unsuitable = bool(avoid_zones.intersection(table.get("zones", []))) or (avoid_draughts and table.get("draughty", False))
            if unsuitable:
                terms.append(-weights["avoid_zone"] * x[gid, tid])

    # Existing placements are a lexicographic priority: preserve the maximum number
    # of guests at their former tables before optimizing any soft preference.
    previous = existing_assignments or []
    old = {a.get("guestId", a.get("guest_id")): a.get("tableId", a.get("table_id")) for a in previous}
    retention = [(gid, tid) for gid, tid in old.items() if gid in by_guest and tid in by_table]
    max_soft_score = weights["family"] * family_cohesion_bound
    max_soft_score += sum(weights[kind] for _, _, kind in pairs)
    for guest in by_guest.values():
        prefs = set(guest.get("preferred_table_ids", guest.get("preferredTableIds", [])))
        comfort = guest.get("comfort_pref", "any")
        if comfort and comfort != "any":
            prefs.update(t.get("id", t.get("tableId")) for t in tables if comfort in t.get("zones", []))
        if guest.get("age_group") == "senior" or guest.get("elderly"):
            prefs.update(t.get("id", t.get("tableId")) for t in tables if t.get("comfortable", False))
        max_soft_score += weights["comfort"] * len(prefs & set(table_ids))
        max_soft_score += weights["avoid_zone"] * sum(
            bool(set(guest.get("avoid_zones", guest.get("avoidZones", []))).intersection(t.get("zones", []))) or
            bool(guest.get("avoid_draughts", guest.get("avoidDraughts", False)) and t.get("draughty", False))
            for t in tables)
    retention_weight = max_soft_score + 1
    terms.extend(retention_weight * x[gid, tid] for gid, tid in retention)
    model.Maximize(sum(terms))

    # Seed CP-SAT with a hard-constraint-aware greedy plan. This does not dictate
    # the answer, but gives the solver a feasible incumbent quickly at 400 guests.
    selected = {}
    placed_at = {tid: [] for tid in table_ids}
    remaining = {tid: by_table[tid]["capacity"] for tid in table_ids}
    conflicts = {gid: set(by_guest[gid].get("must_separate", by_guest[gid].get("mustSeparate", []))) for gid in guest_ids}
    for guest in guests:
        gid = guest.get("id", guest.get("guestId"))
        for other in conflicts[gid]:
            conflicts.setdefault(other, set()).add(gid)

    def candidate_tables(gid):
        guest = by_guest[gid]
        mandatory = guest.get("mandatory_table_id", guest.get("mandatoryTableId"))
        allowed = guest.get("allowed_table_ids", guest.get("allowedTableIds"))
        result = []
        for tid in table_ids:
            table = by_table[tid]
            if mandatory is not None and tid != mandatory: continue
            if allowed is not None and tid not in allowed: continue
            access = guest.get("accessibility", "none")
            key = {"wheelchair":"wheelchair_accessible", "hearing":"hearing_accessible", "vision":"vision_accessible"}.get(access)
            if key and not table.get(key, table.get("accessible", False) if access == "wheelchair" else False): continue
            if (guest.get("age_group") == "senior" or guest.get("elderly")) and guest.get("require_comfortable", False) and not table.get("comfortable", False): continue
            result.append(tid)
        return result

    domains = {gid: candidate_tables(gid) for gid in guest_ids}
    order = sorted(guest_ids, key=lambda gid: (len(domains[gid]), -len(conflicts[gid]), guest_index[gid]))
    hint_ok = True
    for gid in order:
        guest = by_guest[gid]
        candidates = [tid for tid in domains[gid] if remaining[tid] > 0 and
                      not any(other in conflicts[gid] for other in placed_at[tid])]
        previous_table = old.get(gid)
        if previous_table in candidates:
            candidates.sort(key=lambda tid: (tid != previous_table, str(tid)))
        else:
            family = guest.get("family_id")
            candidates.sort(key=lambda tid: (-sum(1 for other in placed_at[tid] if family and by_guest[other].get("family_id") == family),
                                              len(placed_at[tid]), str(tid)))
        if not candidates:
            hint_ok = False
            break
        chosen = candidates[0]
        selected[gid] = chosen
        placed_at[chosen].append(gid)
        remaining[chosen] -= 1
    if hint_ok:
        for gid in guest_ids:
            for tid in table_ids:
                model.AddHint(x[gid, tid], int(selected[gid] == tid))
        for present, members, tid in family_presence_vars:
            model.AddHint(present, int(any(selected.get(gid) == tid for gid in members)))
    return model, x, guest_ids, table_ids


def optimize_seating(guests, tables, existing_assignments=None, time_limit_seconds=60,
                     weights=None, num_workers=8, optimization_run=None):
    """Lazily delegate the public API to Person 2's independent optimizer.

    Person 3's bridge imports this module as ``solver``. Deferring the import
    until invocation lets ``optimizer`` import ``build_model`` from this module
    without creating an import-time cycle.
    """
    from optimizer import optimize_seating as _optimize_seating
    return _optimize_seating(
        guests, tables, existing_assignments, time_limit_seconds, weights,
        num_workers, optimization_run,
    )


def add_rsvp(new_guest, guests, tables, existing_assignments, **kwargs):
    """Lazily delegate late-RSVP reseating to the public optimizer API."""
    from optimizer import add_rsvp as _add_rsvp
    return _add_rsvp(new_guest, guests, tables, existing_assignments, **kwargs)
