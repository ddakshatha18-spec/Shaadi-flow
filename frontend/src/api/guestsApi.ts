import { apiRequest } from './client';
import type {
  AccessibilityNeed,
  AgeGroup,
  BackendGuest,
  BackendGuestUpdate,
  ComfortPref,
  DietaryPref,
  Guest,
  GuestCategory,
  RsvpStatus,
} from '../types';

function inferCategory(familyId: string | null, index = 0): GuestCategory {
  if (!familyId) return 'Friends';
  const upper = familyId.toUpperCase();
  if (upper.startsWith('BRD') || upper.endsWith('1') || upper.endsWith('4')) return "Bride's family";
  if (upper.startsWith('GRM') || upper.endsWith('2') || upper.endsWith('5')) return "Groom's family";
  if (upper.startsWith('VIP') || upper.endsWith('0')) return 'VIP guests';
  if (upper.startsWith('COL') || upper.endsWith('7')) return 'Colleagues';
  if (upper.startsWith('FRD')) return 'Friends';
  const cats: GuestCategory[] = ["Bride's family", "Groom's family", 'Friends', 'Colleagues', 'VIP guests'];
  return cats[index % cats.length];
}

function parseTableNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function mapBackendGuest(g: BackendGuest, index = 0): Guest {
  const rsvp: RsvpStatus =
    g.rsvp_status === 'confirmed' || g.rsvp_status === 'declined' ? g.rsvp_status : 'pending';
  const age: AgeGroup =
    g.age_group === 'child' || g.age_group === 'senior' ? g.age_group : 'adult';
  const accessibility: AccessibilityNeed =
    g.accessibility === 'wheelchair' || g.accessibility === 'hearing' || g.accessibility === 'vision'
      ? g.accessibility
      : 'none';
  const comfort: ComfortPref =
    g.comfort_pref === 'front' ||
    g.comfort_pref === 'middle' ||
    g.comfort_pref === 'back' ||
    g.comfort_pref === 'aisle'
      ? g.comfort_pref
      : 'any';
  const dietary: DietaryPref =
    g.dietary === 'veg' || g.dietary === 'non-veg' || g.dietary === 'jain' || g.dietary === 'vegan'
      ? g.dietary
      : 'none';

  return {
    id: g.id,
    name: g.name,
    email: g.email,
    phone: g.phone,
    familyId: g.family_id,
    category: inferCategory(g.family_id, index),
    ageGroup: age,
    accessibility,
    comfortPref: comfort,
    dietary,
    rsvpStatus: rsvp,
    checkedIn: Boolean(g.checked_in),
    tableId: parseTableNumber(g.table_id),
    seatNumber: g.seat_number,
    notes: g.notes,
    prefersWarmArea: age === 'senior',
    createdAt: g.created_at,
    source: 'backend',
  };
}

export interface FetchGuestsParams {
  skip?: number;
  limit?: number;
  rsvp_status?: RsvpStatus;
  family_id?: string;
}

/**
 * Direct FastAPI endpoint: GET /guests
 * Backend returns a raw array (no total count envelope), default limit=100.
 */
export async function fetchGuests(params: FetchGuestsParams = {}): Promise<Guest[]> {
  const qs = new URLSearchParams();
  if (typeof params.skip === 'number') qs.set('skip', String(params.skip));
  if (typeof params.limit === 'number') qs.set('limit', String(params.limit));
  if (params.rsvp_status) qs.set('rsvp_status', params.rsvp_status);
  if (params.family_id) qs.set('family_id', params.family_id);

  const query = qs.toString();
  const raw = await apiRequest<BackendGuest[]>(`/guests${query ? `?${query}` : ''}`);
  return raw.map((g, idx) => mapBackendGuest(g, idx));
}

/**
 * Fetch all guests by paginating through raw-array GET /guests responses.
 */
export async function fetchAllGuests(pageSize = 200): Promise<Guest[]> {
  const all: Guest[] = [];
  let skip = 0;

  while (true) {
    const batch = await fetchGuests({ skip, limit: pageSize });
    all.push(...batch);
    if (batch.length < pageSize) break;
    skip += pageSize;
    if (skip > 2000) break; // safety guard
  }
  return all;
}

/** Direct FastAPI endpoint: GET /guests/{guest_id} */
export async function fetchGuestById(guestId: number): Promise<Guest> {
  const raw = await apiRequest<BackendGuest>(`/guests/${guestId}`);
  return mapBackendGuest(raw);
}

/** Direct FastAPI endpoint: PATCH /guests/{guest_id} */
export async function patchGuest(guestId: number, payload: BackendGuestUpdate): Promise<Guest> {
  const raw = await apiRequest<BackendGuest>(`/guests/${guestId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return mapBackendGuest(raw);
}

/**
 * Direct FastAPI endpoint: POST /guests/{guest_id}/rsvp?status={status}
 * NOTE: Existing backend expects `status` as a QUERY parameter, NOT a JSON body.
 */
export async function updateGuestRsvp(
  guestId: number,
  status: RsvpStatus
): Promise<{ message: string; guest_id: number }> {
  const qs = new URLSearchParams({ status });
  return apiRequest<{ message: string; guest_id: number }>(
    `/guests/${guestId}/rsvp?${qs.toString()}`,
    { method: 'POST' }
  );
}

/** Direct FastAPI endpoint: POST /guests/{guest_id}/checkin */
export async function checkInGuest(
  guestId: number
): Promise<{ message: string; guest_id: number; name: string }> {
  return apiRequest<{ message: string; guest_id: number; name: string }>(
    `/guests/${guestId}/checkin`,
    { method: 'POST' }
  );
}

export interface BackendGuestConstraint {
  id: number;
  guest_id: number;
  target_guest_id: number;
  type: string;
}

/** Direct FastAPI endpoint: GET /guests/constraints */
export async function fetchGuestConstraints(): Promise<BackendGuestConstraint[]> {
  return apiRequest<BackendGuestConstraint[]>('/guests/constraints');
}
