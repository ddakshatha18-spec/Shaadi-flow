import type {
  ConstraintScorecardItem,
  Guest,
  OptimizerResult,
  SeatingAssignment,
  Venue,
} from '../types';

export interface PlanIssue {
  id: string;
  ruleKey: ConstraintScorecardItem['key'];
  title: string;
  detail: string;
  tableId: string;
  guestIds: number[];
}

/**
 * Checks a real or demo seating plan from (guests + venue + assignments).
 * - Live mode: Guest separation explicitly reports "Needs guest relationship data"
 *   rather than faking a pass.
 * - Demo mode: checks demo `mustSeparateFrom` pairs too.
 */
export function evaluateSeatingPlan(
  venue: Venue,
  guests: Guest[],
  assignments: SeatingAssignment[],
  isDemoMode: boolean,
  optimizerResult: OptimizerResult | null = null
): {
  scorecard: ConstraintScorecardItem[];
  issues: PlanIssue[];
  conflictGuestIds: Set<number>;
} {
  const tableById = new Map(venue.tables.map((t) => [t.id, t]));
  const guestById = new Map(guests.map((g) => [g.id, g]));
  const byTable = new Map<string, SeatingAssignment[]>();

  assignments.forEach((a) => {
    const arr = byTable.get(a.tableId) ?? [];
    arr.push(a);
    byTable.set(a.tableId, arr);
  });

  const issues: PlanIssue[] = [];
  const conflictGuestIds = new Set<number>();

  // 1. Draught and comfort (seniors at draughty tables)
  const draughtTables = new Set<string>();
  const draughtNames: string[] = [];
  assignments.forEach((a) => {
    const g = guestById.get(a.guestId);
    const t = tableById.get(a.tableId);
    if (!g || !t) return;
    if ((g.ageGroup === 'senior' || g.prefersWarmArea) && t.draughty) {
      draughtTables.add(t.id);
      draughtNames.push(g.name);
      conflictGuestIds.add(g.id);
      issues.push({
        id: `draught-${g.id}`,
        ruleKey: 'draught_comfort',
        title: `Senior near AC vent (${t.label})`,
        detail: `${g.name} prefers a warm table away from draughts.`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
  });

  // 2. Accessibility (wheelchair / hearing / vision)
  const accessTables = new Set<string>();
  const accessNames: string[] = [];
  assignments.forEach((a) => {
    const g = guestById.get(a.guestId);
    const t = tableById.get(a.tableId);
    if (!g || !t || g.accessibility === 'none') return;
    const ok =
      (g.accessibility === 'wheelchair' && t.wheelchairAccessible) ||
      (g.accessibility === 'hearing' && t.hearingAccessible) ||
      (g.accessibility === 'vision' && t.visionAccessible);
    if (!ok) {
      accessTables.add(t.id);
      accessNames.push(g.name);
      conflictGuestIds.add(g.id);
      issues.push({
        id: `access-${g.id}`,
        ruleKey: 'accessibility',
        title: `${g.accessibility} seat needed (${t.label})`,
        detail: `${g.name} is at a table without ${g.accessibility} access.`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
  });

  // 3. Guest separation (verifies real DB constraints when loaded, or demo pairs)
  const sepTables = new Set<string>();
  const sepNames: string[] = [];
  const seenPairs = new Set<string>();
  const hasRelationshipData =
    isDemoMode || guests.some((g) => Array.isArray(g.mustSeparateFrom));
  if (hasRelationshipData) {
    guests.forEach((g) => {
      (g.mustSeparateFrom ?? []).forEach((otherId) => {
        const other = guestById.get(otherId);
        if (!other || !g.tableId || g.tableId !== other.tableId) return;
        const key = `${Math.min(g.id, otherId)}-${Math.max(g.id, otherId)}`;
        if (seenPairs.has(key)) return;
        seenPairs.add(key);
        const tid = `T${String(g.tableId).padStart(2, '0')}`;
        sepTables.add(tid);
        sepNames.push(`${g.name} & ${other.name}`);
        conflictGuestIds.add(g.id);
        conflictGuestIds.add(otherId);
        issues.push({
          id: `sep-${key}`,
          ruleKey: 'separation',
          title: `Keep apart (${tid})`,
          detail: `${g.name} and ${other.name} should sit at different tables.`,
          tableId: tid,
          guestIds: [g.id, otherId],
        });
      });
    });
  }

  // 4. Table capacity
  const capTables = new Set<string>();
  let overSeats = 0;
  const overNames: string[] = [];
  byTable.forEach((list, tid) => {
    const t = tableById.get(tid);
    if (!t || list.length <= t.capacity) return;
    capTables.add(tid);
    overSeats += list.length - t.capacity;
    list.forEach((a) => conflictGuestIds.add(a.guestId));
    overNames.push(`${t.label} (${list.length}/${t.capacity})`);
    issues.push({
      id: `cap-${tid}`,
      ruleKey: 'capacity',
      title: `${t.label} over capacity`,
      detail: `${list.length} guests seated, only ${t.capacity} seats available.`,
      tableId: tid,
      guestIds: list.map((x) => x.guestId),
    });
  });

  // 5. Family cohesion
  const famTables = new Map<string, Set<string>>();
  assignments.forEach((a) => {
    const g = guestById.get(a.guestId);
    const fid = g?.familyId;
    if (!fid) return;
    const set = famTables.get(fid) ?? new Set<string>();
    set.add(a.tableId);
    famTables.set(fid, set);
  });

  let familiesSeated = 0;
  let familiesTogether = 0;
  famTables.forEach((set) => {
    familiesSeated++;
    if (set.size === 1) familiesTogether++;
  });
  const familiesSplit = familiesSeated - familiesTogether;

  const hasPlan = assignments.length > 0;
  const scorecard: ConstraintScorecardItem[] = [
    {
      key: 'draught_comfort',
      title: 'Draught and comfort',
      status: !hasPlan ? 'awaiting' : draughtNames.length === 0 ? 'pass' : 'fail',
      guestCount: hasPlan ? draughtNames.length : null,
      sourceLabel: hasPlan ? 'Checked from the plan' : undefined,
      explanation: !hasPlan
        ? 'No seating plan has been arranged yet.'
        : draughtNames.length === 0
        ? 'All senior guests are seated away from AC-vent draught tables.'
        : `${draughtNames.length} senior guest(s) are currently near AC vents.`,
      suggestedAction: draughtNames.length > 0 ? 'Move to warm inner zone' : undefined,
      affectedTableIds: Array.from(draughtTables),
      affectedGuestNames: draughtNames.slice(0, 4),
    },
    {
      key: 'accessibility',
      title: 'Accessibility',
      status: !hasPlan ? 'awaiting' : accessNames.length === 0 ? 'pass' : 'fail',
      guestCount: hasPlan ? accessNames.length : null,
      sourceLabel: hasPlan ? 'Checked from the plan' : undefined,
      explanation: !hasPlan
        ? 'No seating plan has been arranged yet.'
        : accessNames.length === 0
        ? 'Every guest with accessibility needs is at a suitable table.'
        : `${accessNames.length} guest(s) need accessible tables closer to the entrance or stage.`,
      suggestedAction: accessNames.length > 0 ? 'Move to accessible table' : undefined,
      affectedTableIds: Array.from(accessTables),
      affectedGuestNames: accessNames.slice(0, 4),
    },
    {
      key: 'separation',
      title: 'Guest separation',
      status: !hasRelationshipData
        ? 'awaiting'
        : !hasPlan
        ? 'awaiting'
        : sepNames.length === 0
        ? 'pass'
        : 'fail',
      guestCount: hasRelationshipData && hasPlan ? sepNames.length * 2 : null,
      sourceLabel: !hasRelationshipData
        ? 'Needs guest relationship data'
        : hasPlan
        ? 'Checked from the plan'
        : undefined,
      explanation: !hasRelationshipData
        ? 'Needs guest relationship data to verify keep-apart pairs on live records.'
        : !hasPlan
        ? 'No seating plan has been arranged yet.'
        : sepNames.length === 0
        ? 'All keep-apart guests are seated at different tables.'
        : `${sepNames.join(', ')} are currently sharing a table.`,
      suggestedAction: sepNames.length > 0 ? 'Run Auto-arrange seating' : undefined,
      affectedTableIds: Array.from(sepTables),
      affectedGuestNames: sepNames,
    },
    {
      key: 'capacity',
      title: 'Table capacity',
      status: !hasPlan ? 'awaiting' : capTables.size === 0 ? 'pass' : 'fail',
      guestCount: hasPlan ? overSeats : null,
      sourceLabel: hasPlan ? 'Checked from the plan' : undefined,
      explanation: !hasPlan
        ? 'No seating plan has been arranged yet.'
        : capTables.size === 0
        ? 'Every table is within its seat capacity.'
        : `${overNames.join(', ')} — ${overSeats} guest(s) over capacity.`,
      suggestedAction: capTables.size > 0 ? 'Rebalance table seats' : undefined,
      affectedTableIds: Array.from(capTables),
      affectedGuestNames: overNames,
    },
    {
      key: 'family_preferences',
      title: 'Family together',
      status: !hasPlan ? 'awaiting' : familiesSplit === 0 ? 'pass' : 'fail',
      guestCount: hasPlan ? familiesSplit : null,
      sourceLabel: optimizerResult ? 'From auto-arrange' : hasPlan ? 'Checked from the plan' : undefined,
      explanation: !hasPlan
        ? 'No seating plan has been arranged yet.'
        : familiesSeated === 0
        ? 'No family group assignments found.'
        : `${familiesTogether} of ${familiesSeated} families seated together${
            familiesSplit > 0 ? ` (${familiesSplit} split across tables)` : ''
          }.`,
    },
  ];

  return { scorecard, issues, conflictGuestIds };
}
