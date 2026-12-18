import { apiRequest } from './client';
import type {
  AccessibilityNeed,
  BackendOptimizeResponse,
  BackendSeatingItem,
  BackendSeatingStats,
  SeatingAssignment,
} from '../types';

export function formatTableId(tableId: number | string): string {
  if (typeof tableId === 'string') {
    return tableId.startsWith('T') ? tableId : `T${String(tableId).padStart(2, '0')}`;
  }
  return `T${String(tableId).padStart(2, '0')}`;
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
 * NOTE: Currently a placeholder stub on the backend returning assignments: [].
 */
export async function callBackendOptimizeStub(
  forceReoptimize = false
): Promise<BackendOptimizeResponse> {
  return apiRequest<BackendOptimizeResponse>('/optimize', {
    method: 'POST',
    body: JSON.stringify({ force_reoptimize: forceReoptimize }),
  });
}
