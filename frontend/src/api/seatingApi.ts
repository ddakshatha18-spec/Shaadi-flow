import { apiRequest } from './client';
import type {
  AccessibilityNeed,
  BackendLateRsvpRequest,
  BackendOptimizeResponse,
  BackendSeatingItem,
  BackendSeatingStats,
  BackendTableIn,
  OptimizerResult,
  OptimizerStatus,
  SeatingAssignment,
  Table,
} from '../types';

export function formatTableId(tableId: number | string): string {
  const s = String(tableId).trim();
  if (/^T\d+/i.test(s)) return s.toUpperCase();
  if (/^\d+$/.test(s)) return `T${s.padStart(2, '0')}`;
  return s;
}

/** Map frontend venue tables into FastAPI /optimizer TableIn schema */
export function mapVenueTablesToBackend(tables: Table[]): BackendTableIn[] {
  return tables.map((t) => {
    const zones: string[] = [];
    const zoneLower = t.zone.toLowerCase();
    if (zoneLower.includes('front') || zoneLower.includes('stage') || t.nearStage) {
      zones.push('front');
    } else if (zoneLower.includes('back') || zoneLower.includes('garden') || zoneLower.includes('terrace')) {
      zones.push('back');
    } else {
      zones.push('middle');
    }
    if (t.warmArea) zones.push('warm');
    if (t.wheelchairAccessible) zones.push('aisle');

    return {
      id: t.id,
      capacity: t.capacity,
      wheelchair_accessible: t.wheelchairAccessible,
      hearing_accessible: t.hearingAccessible,
      vision_accessible: t.visionAccessible,
      comfortable: t.comfortable,
      zones: Array.from(new Set(zones)),
      draughty: t.draughty,
    };
  });
}

function normalizeOptimizeResponse(res: BackendOptimizeResponse): OptimizerResult {
  const validStatuses: OptimizerStatus[] = [
    'OPTIMAL',
    'FEASIBLE',
    'INFEASIBLE',
    'INVALID',
    'NO_CONFIRMED_GUESTS',
  ];
  const status: OptimizerStatus = validStatuses.includes(res.status as OptimizerStatus)
    ? (res.status as OptimizerStatus)
    : 'INVALID';

  return {
    status,
    assignments: res.assignments.map((a) => ({
      guestId: a.guest_id,
      guest_id: a.guest_id,
      tableId: a.table_id,
      table_id: a.table_id,
      seatNumber: a.seat_number,
      seat_number: a.seat_number,
      optimization_run: a.optimization_run,
    })),
    optimization_run: res.optimization_run,
    objective_score: res.objective_score,
    changes: res.changes ?? [],
    diagnostics: res.diagnostics ?? [],
    excluded_guest_ids: res.excluded_guest_ids ?? [],
    wall_time_seconds: res.wall_time_seconds ?? 0,
    message: res.message,
  };
}

/** Direct FastAPI endpoint: GET / */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    await apiRequest<{ message: string }>('/');
    return true;
  } catch {
    return false;
  }
}

/** Direct FastAPI endpoint: GET /seating */
export async function fetchSeatingAssignments(): Promise<SeatingAssignment[]> {
  const items = await apiRequest<BackendSeatingItem[]>('/seating');
  return items.map((item) => {
    const accessibility: AccessibilityNeed =
      item.accessibility === 'wheelchair' ||
      item.accessibility === 'hearing' ||
      item.accessibility === 'vision'
        ? item.accessibility
        : 'none';
    return {
      guestId: item.guest_id,
      tableId: formatTableId(item.table_id),
      seatNumber: item.seat_number ?? 1,
      guestName: item.name,
      familyId: item.family_id,
      accessibility,
    };
  });
}

/** Direct FastAPI endpoint: GET /seating/stats */
export async function fetchSeatingStats(): Promise<BackendSeatingStats> {
  return apiRequest<BackendSeatingStats>('/seating/stats');
}

/**
 * Direct FastAPI endpoint: POST /optimize
 * Runs Person 2's OR-Tools CP-SAT optimizer via Person 3's FastAPI backend.
 */
export async function runBackendOptimize(
  tables: Table[],
  forceReoptimize = false,
  timeLimitSeconds = 20
): Promise<OptimizerResult> {
  const res = await apiRequest<BackendOptimizeResponse>('/optimize', {
    method: 'POST',
    timeoutMs: 90000,
    body: JSON.stringify({
      tables: mapVenueTablesToBackend(tables),
      force_reoptimize: forceReoptimize,
      time_limit_seconds: timeLimitSeconds,
    }),
  });
  return normalizeOptimizeResponse(res);
}

/**
 * Direct FastAPI endpoint: POST /guests/late-rsvp
 * Creates the late guest as confirmed and calls Person 2's add_rsvp optimizer.
 */
export async function submitBackendLateRsvp(
  payload: Omit<BackendLateRsvpRequest, 'tables'>,
  tables: Table[],
  timeLimitSeconds = 20
): Promise<OptimizerResult> {
  const res = await apiRequest<BackendOptimizeResponse>('/guests/late-rsvp', {
    method: 'POST',
    timeoutMs: 90000,
    body: JSON.stringify({
      ...payload,
      tables: mapVenueTablesToBackend(tables),
      time_limit_seconds: timeLimitSeconds,
    }),
  });
  return normalizeOptimizeResponse(res);
}

export interface BackendPublishedSeatingResponse {
  wedding_code: string;
  published: boolean;
  published_at: string | null;
  planner_name: string | null;
  optimization_run: number | null;
  assignments: BackendSeatingItem[];
}

/** Direct FastAPI endpoint: POST /seating/publish (requires planner Bearer token) */
export async function publishSeatingPlan(params: {
  weddingCode: string;
  plannerName?: string;
  optimizationRun?: number | null;
  assignments: SeatingAssignment[];
}): Promise<BackendPublishedSeatingResponse> {
  return apiRequest<BackendPublishedSeatingResponse>('/seating/publish', {
    method: 'POST',
    body: JSON.stringify({
      wedding_code: params.weddingCode,
      planner_name: params.plannerName ?? null,
      optimization_run: params.optimizationRun ?? null,
      assignments: params.assignments.map((a) => ({
        guest_id: a.guestId,
        name: a.guestName ?? null,
        table_id: a.tableId,
        seat_number: a.seatNumber,
        family_id: a.familyId ?? null,
        accessibility: a.accessibility ?? 'none',
      })),
    }),
  });
}

/**
 * Direct FastAPI endpoint: GET /seating/published?wedding_code=...
 * Public/wedding-code read-only endpoint so Family Portal never hits 403 Forbidden.
 */
export async function fetchPublishedSeating(
  weddingCode: string
): Promise<{
  weddingCode: string;
  published: boolean;
  publishedAt: string | null;
  plannerName: string | null;
  optimizationRun: number | null;
  assignments: SeatingAssignment[];
}> {
  const qs = new URLSearchParams({ wedding_code: weddingCode });
  const res = await apiRequest<BackendPublishedSeatingResponse>(
    `/seating/published?${qs.toString()}`
  );
  return {
    weddingCode: res.wedding_code,
    published: res.published,
    publishedAt: res.published_at,
    plannerName: res.planner_name,
    optimizationRun: res.optimization_run,
    assignments: res.assignments.map((item) => {
      const accessibility: AccessibilityNeed =
        item.accessibility === 'wheelchair' ||
        item.accessibility === 'hearing' ||
        item.accessibility === 'vision'
          ? item.accessibility
          : 'none';
      return {
        guestId: item.guest_id,
        tableId: formatTableId(item.table_id),
        seatNumber: item.seat_number ?? 1,
        guestName: item.name,
        familyId: item.family_id,
        accessibility,
      };
    }),
  };
}
