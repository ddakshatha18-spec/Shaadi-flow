import type {
  Guest,
  OptimizerAssignment,
  OptimizerChange,
  OptimizerResult,
  SeatingAssignment,
  Table,
  Venue,
} from '../types';

/**
 * PLACEHOLDER DEMO SOLVER (Demo-data mode ONLY).
 * ----------------------------------------------------------------
 * Used ONLY when the database is empty or API is unreachable so the
 * full planner flow can be demonstrated before seeding the backend.
 * Returns the exact same OptimizerResult shape as POST /optimize.
 * In live mode, the frontend ALWAYS calls the real FastAPI endpoints.
 */
export async function mockAutoArrangeSeating(
  guests: Guest[],
  venue: Venue,
  existingAssignments: SeatingAssignment[],
  optimizationRun = 1,
  delayMs = 950
): Promise<OptimizerResult> {
  const started = performance.now();
  await new Promise((resolve) => window.setTimeout(resolve, delayMs));

  const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed');
  const excludedIds = guests
    .filter((g) => g.rsvpStatus !== 'confirmed')
    .map((g) => String(g.id));

  if (confirmed.length === 0) {
    return {
      status: 'NO_CONFIRMED_GUESTS',
      assignments: [],
      optimization_run: null,
      objective_score: 0,
      changes: [],
      diagnostics: ['No confirmed guests are ready to be seated yet.'],
      excluded_guest_ids: excludedIds,
      wall_time_seconds: (performance.now() - started) / 1000,
      message: 'No confirmed guests to seat',
    };
  }

  const totalCapacity = venue.tables.reduce((sum, t) => sum + t.capacity, 0);
  if (totalCapacity < confirmed.length) {
    return {
      status: 'INFEASIBLE',
      assignments: [],
      optimization_run: null,
      objective_score: null,
      changes: [],
      diagnostics: [
        `Total hall capacity (${totalCapacity} seats) is less than ${confirmed.length} confirmed guests.`,
      ],
      excluded_guest_ids: excludedIds,
      wall_time_seconds: (performance.now() - started) / 1000,
      message: 'Hall capacity is insufficient for confirmed guests',
    };
  }

  const tables = [...venue.tables].sort((a, b) => a.number - b.number);
  const occupied = new Map<string, Set<number>>();
  const seatedGuestIdsAtTable = new Map<string, Set<number>>();
  const seatByGuest = new Map<number, { tableId: string; seatNumber: number }>();

  tables.forEach((t) => {
    occupied.set(t.id, new Set());
    seatedGuestIdsAtTable.set(t.id, new Set());
  });

  const canPlace = (guest: Guest, table: Table, strictComfort: boolean): boolean => {
    const used = occupied.get(table.id)?.size ?? 0;
    if (used >= table.capacity) return false;
    if (guest.accessibility === 'wheelchair' && !table.wheelchairAccessible) return false;
    if (guest.accessibility === 'hearing' && !table.hearingAccessible) return false;
    if (guest.accessibility === 'vision' && !table.visionAccessible) return false;
    if (strictComfort && (guest.ageGroup === 'senior' || guest.prefersWarmArea) && table.draughty) {
      return false;
    }
    const seatedHere = seatedGuestIdsAtTable.get(table.id);
    if (seatedHere && guest.mustSeparateFrom) {
      for (const otherId of guest.mustSeparateFrom) {
        if (seatedHere.has(otherId)) return false;
      }
    }
    // Also check reverse separation
    for (const other of confirmed) {
      if (
        other.mustSeparateFrom?.includes(guest.id) &&
        seatedHere?.has(other.id)
      ) {
        return false;
      }
    }
    return true;
  };

  const assign = (guest: Guest, table: Table) => {
    const seats = occupied.get(table.id)!;
    let seat = 1;
    while (seats.has(seat) && seat <= table.capacity) seat++;
    seats.add(seat);
    seatedGuestIdsAtTable.get(table.id)!.add(guest.id);
    seatByGuest.set(guest.id, { tableId: table.id, seatNumber: seat });
  };

  // Group by family so families sit together whenever feasible
  const byFamily = new Map<string, Guest[]>();
  confirmed.forEach((g) => {
    const key = g.familyId || `SOLO-${g.id}`;
    const arr = byFamily.get(key) ?? [];
    arr.push(g);
    byFamily.set(key, arr);
  });

  // Sort families so wheelchair & senior families get priority front/warm accessible tables
  const sortedFamilies = Array.from(byFamily.values()).sort((a, b) => {
    const score = (list: Guest[]) =>
      list.some((g) => g.accessibility === 'wheelchair')
        ? 0
        : list.some((g) => g.accessibility === 'hearing' || g.accessibility === 'vision')
        ? 1
        : list.some((g) => g.ageGroup === 'senior' || g.prefersWarmArea)
        ? 2
        : 3;
    return score(a) - score(b);
  });

  // Track preferred table for each family
  for (const family of sortedFamilies) {
    // Check if family has any must_separate pair inside itself — if so, place separately
    const hasInternalConflict = family.some((g) =>
      (g.mustSeparateFrom ?? []).some((id) => family.some((o) => o.id === id))
    );

    if (!hasInternalConflict) {
      const fitsAll = tables.find(
        (t) =>
          tableHasRoom(t, occupied, family.length) &&
          family.every((g) => canPlace(g, t, true))
      );
      if (fitsAll) {
        family.forEach((g) => assign(g, fitsAll));
        continue;
      }
    }

    // Place members individually (prioritizing wheelchair/seniors first)
    const ordered = [...family].sort((a, b) => {
      const rank = (g: Guest) =>
        g.accessibility === 'wheelchair' ? 0 : g.ageGroup === 'senior' ? 1 : 2;
      return rank(a) - rank(b);
    });

    for (const member of ordered) {
      const target =
        tables.find((t) => canPlace(member, t, true)) ??
        tables.find((t) => canPlace(member, t, false));
      if (target) {
        assign(member, target);
      }
    }
  }

  // Fallback for anyone unplaced due to tight constraints
  const unplaced = confirmed.filter((g) => !seatByGuest.has(g.id));
  if (unplaced.length > 0) {
    return {
      status: 'INFEASIBLE',
      assignments: [],
      optimization_run: null,
      objective_score: null,
      changes: [],
      diagnostics: [
        `Could not place ${unplaced.length} guest(s) without violating accessibility or capacity rules.`,
      ],
      excluded_guest_ids: excludedIds,
      wall_time_seconds: (performance.now() - started) / 1000,
      message: 'No plan satisfies all rules',
    };
  }

  const prevMap = new Map(
    existingAssignments.map((a) => [String(a.guestId), { tableId: a.tableId, seatNumber: a.seatNumber }])
  );

  const assignments: OptimizerAssignment[] = [];
  const changes: OptimizerChange[] = [];

  confirmed.forEach((g) => {
    const placed = seatByGuest.get(g.id)!;
    assignments.push({
      guestId: String(g.id),
      guest_id: String(g.id),
      tableId: placed.tableId,
      table_id: placed.tableId,
      seatNumber: placed.seatNumber,
      seat_number: placed.seatNumber,
      optimization_run: optimizationRun,
    });

    const prev = prevMap.get(String(g.id));
    if (prev && (prev.tableId !== placed.tableId || prev.seatNumber !== placed.seatNumber)) {
      changes.push({
        guestId: String(g.id),
        from: { tableId: prev.tableId, seatNumber: prev.seatNumber },
        to: { tableId: placed.tableId, seatNumber: placed.seatNumber },
      });
    }
  });

  // Simple deterministic cohesion score
  let togetherPairs = 0;
  byFamily.forEach((members) => {
    if (members.length < 2) return;
    const tset = new Set(members.map((m) => seatByGuest.get(m.id)?.tableId));
    if (tset.size === 1) togetherPairs += members.length;
  });

  return {
    status: 'OPTIMAL',
    assignments,
    optimization_run: optimizationRun,
    objective_score: togetherPairs * 10 + confirmed.length,
    changes,
    diagnostics: [],
    excluded_guest_ids: excludedIds,
    wall_time_seconds: (performance.now() - started) / 1000,
    message: 'Seating plan arranged successfully (demo mode)',
  };
}

function tableHasRoom(
  table: Table,
  occupied: Map<string, Set<number>>,
  needed: number
): boolean {
  return table.capacity - (occupied.get(table.id)?.size ?? 0) >= needed;
}

/**
 * PLACEHOLDER DEMO LATE RSVP (Demo-data mode ONLY).
 * Adds ONE guest and retains as many existing table assignments as possible.
 */
export async function mockAddLateRsvpGuest(
  newGuest: Guest,
  existingGuests: Guest[],
  venue: Venue,
  existingAssignments: SeatingAssignment[],
  optimizationRun: number
): Promise<OptimizerResult> {
  const started = performance.now();
  await new Promise((resolve) => window.setTimeout(resolve, 420));

  const tables = [...venue.tables].sort((a, b) => a.number - b.number);
  const occupied = new Map<string, Set<number>>();
  tables.forEach((t) => occupied.set(t.id, new Set()));

  const retained = new Map<number, { tableId: string; seatNumber: number }>();
  existingAssignments.forEach((a) => {
    const seats = occupied.get(a.tableId);
    if (seats && a.seatNumber >= 1 && !seats.has(a.seatNumber)) {
      seats.add(a.seatNumber);
      retained.set(a.guestId, { tableId: a.tableId, seatNumber: a.seatNumber });
    }
  });

  const fits = (g: Guest, t: Table) => {
    if ((occupied.get(t.id)?.size ?? 0) >= t.capacity) return false;
    if (g.accessibility === 'wheelchair' && !t.wheelchairAccessible) return false;
    if (g.accessibility === 'hearing' && !t.hearingAccessible) return false;
    if ((g.ageGroup === 'senior' || g.prefersWarmArea) && t.draughty) return false;
    return true;
  };

  // Prefer a table where the same family already sits
  const familyTables = new Set<string>();
  existingGuests.forEach((g) => {
    if (g.familyId && g.familyId === newGuest.familyId) {
      const prev = retained.get(g.id);
      if (prev) familyTables.add(prev.tableId);
    }
  });

  let target =
    tables.find((t) => familyTables.has(t.id) && fits(newGuest, t)) ??
    tables.find((t) => fits(newGuest, t));

  const changes: OptimizerChange[] = [];

  // If no suitable table has an open seat, shift 1 flexible adult guest to make room
  if (!target) {
    const candidateTable = tables.find(
      (t) =>
        (newGuest.accessibility !== 'wheelchair' || t.wheelchairAccessible) &&
        (!newGuest.prefersWarmArea || !t.draughty)
    );
    const openTable = tables.find((t) => (occupied.get(t.id)?.size ?? 0) < t.capacity);
    if (candidateTable && openTable) {
      const movable = existingGuests.find((g) => {
        const seat = retained.get(g.id);
        return (
          seat?.tableId === candidateTable.id &&
          g.accessibility === 'none' &&
          g.ageGroup === 'adult'
        );
      });
      if (movable) {
        const oldSeat = retained.get(movable.id)!;
        occupied.get(oldSeat.tableId)?.delete(oldSeat.seatNumber);
        const newSeats = occupied.get(openTable.id)!;
        let ns = 1;
        while (newSeats.has(ns)) ns++;
        newSeats.add(ns);
        retained.set(movable.id, { tableId: openTable.id, seatNumber: ns });
        changes.push({
          guestId: String(movable.id),
          from: { tableId: oldSeat.tableId, seatNumber: oldSeat.seatNumber },
          to: { tableId: openTable.id, seatNumber: ns },
        });
        target = candidateTable;
      }
    }
  }

  if (!target) {
    return {
      status: 'INFEASIBLE',
      assignments: [],
      optimization_run: null,
      objective_score: null,
      changes: [],
      diagnostics: [`No available suitable seat found for ${newGuest.name}.`],
      excluded_guest_ids: [],
      wall_time_seconds: (performance.now() - started) / 1000,
      message: `No seat available for ${newGuest.name}`,
    };
  }

  const targetSeats = occupied.get(target.id)!;
  let newSeatNum = 1;
  while (targetSeats.has(newSeatNum)) newSeatNum++;
  targetSeats.add(newSeatNum);
  retained.set(newGuest.id, { tableId: target.id, seatNumber: newSeatNum });

  const allConfirmed = [...existingGuests.filter((g) => g.rsvpStatus === 'confirmed'), newGuest];
  const assignments: OptimizerAssignment[] = allConfirmed
    .filter((g) => retained.has(g.id))
    .map((g) => {
      const p = retained.get(g.id)!;
      return {
        guestId: String(g.id),
        guest_id: String(g.id),
        tableId: p.tableId,
        table_id: p.tableId,
        seatNumber: p.seatNumber,
        seat_number: p.seatNumber,
        optimization_run: optimizationRun,
      };
    });

  return {
    status: 'FEASIBLE',
    assignments,
    optimization_run: optimizationRun,
    objective_score: assignments.length * 10,
    changes,
    diagnostics: [],
    excluded_guest_ids: existingGuests
      .filter((g) => g.rsvpStatus !== 'confirmed')
      .map((g) => String(g.id)),
    wall_time_seconds: (performance.now() - started) / 1000,
    message: `Seated ${newGuest.name} at ${target.label}, Seat ${newSeatNum}`,
  };
}
