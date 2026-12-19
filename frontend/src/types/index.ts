/* ============================================
   ShaadiFlow Domain & API Type Definitions
   ============================================ */

export type UserRole = 'planner' | 'family';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  companyName?: string;
  weddingCode?: string;
  familyName?: string;
}

export type RsvpStatus = 'confirmed' | 'pending' | 'declined';
export type AgeGroup = 'child' | 'adult' | 'senior';
export type AccessibilityNeed = 'none' | 'wheelchair' | 'hearing' | 'vision';
export type ComfortPref = 'any' | 'front' | 'middle' | 'back' | 'aisle';
export type DietaryPref = 'none' | 'veg' | 'non-veg' | 'jain' | 'vegan';
export type GuestCategory =
  | "Bride's family"
  | "Groom's family"
  | 'Friends'
  | 'Colleagues'
  | 'VIP guests';

/** Matches FastAPI backend GuestOut response shape (snake_case preserved) */
export interface BackendGuest {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  family_id: string | null;
  age_group: string | null;
  accessibility: string | null;
  comfort_pref: string | null;
  dietary: string | null;
  rsvp_status: string;
  checked_in: boolean;
  table_id: string | number | null;
  seat_number: number | null;
  notes: string | null;
  created_at: string;
}

/** Matches FastAPI backend GuestUpdate request shape */
export interface BackendGuestUpdate {
  rsvp_status?: RsvpStatus;
  checked_in?: boolean;
  table_id?: string | number | null;
  seat_number?: number | null;
  notes?: string | null;
}

/** Matches FastAPI backend GET /seating item */
export interface BackendSeatingItem {
  guest_id: number;
  name: string;
  table_id: string | number;
  seat_number: number | null;
  family_id: string | null;
  accessibility: string | null;
}

/** Matches FastAPI backend GET /seating/stats */
export interface BackendSeatingStats {
  total_guests: number;
  confirmed: number;
  checked_in: number;
  seated: number;
  pending_rsvp: number;
}

/** Matches FastAPI backend TableIn */
export interface BackendTableIn {
  id: string;
  capacity: number;
  wheelchair_accessible: boolean;
  hearing_accessible: boolean;
  vision_accessible: boolean;
  comfortable: boolean;
  zones: string[];
  draughty: boolean;
}

/** Matches FastAPI backend POST /optimize request */
export interface BackendOptimizeRequest {
  tables: BackendTableIn[];
  force_reoptimize?: boolean;
}

/** Matches FastAPI backend POST /guests/late-rsvp request */
export interface BackendLateRsvpRequest {
  name: string;
  email: string;
  phone?: string | null;
  family_id?: string | null;
  age_group: AgeGroup;
  accessibility: AccessibilityNeed;
  comfort_pref: ComfortPref;
  dietary: DietaryPref;
  notes?: string | null;
  tables: BackendTableIn[];
}

/** Matches FastAPI backend POST /optimize and /guests/late-rsvp response */
export interface BackendOptimizeResponse {
  status: string;
  assignments: Array<{
    guest_id: string;
    table_id: string;
    seat_number: number;
    optimization_run: number;
  }>;
  objective_score: number | null;
  changes: OptimizerChange[];
  diagnostics: string[];
  excluded_guest_ids: string[];
  optimization_run: number | null;
  wall_time_seconds: number | null;
  message?: string | null;
}

/** Unified frontend Guest model */
export interface Guest {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  familyId: string | null;
  category: GuestCategory;
  ageGroup: AgeGroup;
  accessibility: AccessibilityNeed;
  comfortPref: ComfortPref;
  dietary: DietaryPref;
  rsvpStatus: RsvpStatus;
  checkedIn: boolean;
  tableId: number | null;
  seatNumber: number | null;
  notes: string | null;
  mustSeparateFrom?: number[];
  prefersWarmArea?: boolean;
  createdAt: string;
  source: 'backend' | 'mock';
}

/** Agreed SeatingAssignment structure for <Venue3D /> contract */
export interface SeatingAssignment {
  guestId: number;
  tableId: string;
  seatNumber: number;
  guestName?: string;
  familyId?: string | null;
  accessibility?: AccessibilityNeed;
}

/** 3D coordinate system: X/Z = floor plane, Y = height */
export interface TablePosition {
  x: number;
  y: number;
  z: number;
}

export interface Table {
  id: string; // Unique and stable tableId (e.g., "T01")
  number: number;
  label: string;
  capacity: number;
  zone: string;
  position: TablePosition;
  shape: 'round' | 'rectangular';
  wheelchairAccessible: boolean;
  hearingAccessible: boolean;
  visionAccessible: boolean;
  comfortable: boolean;
  draughty: boolean;
  warmArea: boolean;
  nearStage: boolean;
}

export interface VenueZone {
  id: string;
  name: string;
  type: 'stage' | 'dining' | 'vip' | 'entry' | 'buffet' | 'ac_vent' | 'dancefloor';
  description: string;
  temperatureNote?: string;
  position: TablePosition;
  size: { width: number; depth: number };
}

export interface Venue {
  id: string;
  name: string;
  hallName: string;
  city: string;
  address: string;
  totalCapacity: number;
  tableCount: number;
  defaultTableCapacity: number;
  accessibleTableCount: number;
  dimensions: { width: number; depth: number; height: number };
  floorPlanFileName?: string;
  environmentalNotes: string[];
  accessibilityFeatures: string[];
  zones: VenueZone[];
  tables: Table[];
}

export interface SeatingConstraint {
  id: string;
  type: 'over_capacity' | 'accessibility' | 'separation' | 'family_split' | 'late_rsvp' | 'draught';
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  tableId?: string;
  guestIds?: number[];
}

export interface CheckIn {
  id: string;
  guestId: number;
  guestName: string;
  tableId: string | null;
  checkedInAt: string;
  method: 'qr' | 'manual';
  note?: string;
}

export interface Wedding {
  id: string;
  code: string;
  coupleNames: string;
  venueId: string;
  venueName: string;
  hallName: string;
  city: string;
  dateLabel: string;
  isoDate: string;
  guestCount: number;
  confirmedCount: number;
  pendingCount: number;
  declinedCount: number;
  seatedCount: number;
  checkedInCount: number;
  status: 'Active' | 'Planning' | 'Finalizing' | 'Published' | 'Completed';
  themeColor: 'burgundy' | 'gold' | 'plum';
  plannerName: string;
  companyName: string;
  plannerEmail: string;
  plannerPhone: string;
  seatingPublished: boolean;
  publishedAt?: string;
  daysUntil: number;
}

export interface ActivityItem {
  id: string;
  weddingId?: string;
  text: string;
  timeAgo: string;
  actor: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'Lead Planner' | 'Coordinator' | 'Check-in Desk' | 'Seating Analyst';
  status: 'Active' | 'Invited';
  assignedWeddings: number;
  phone: string;
}

export interface FamilyTodo {
  id: string;
  label: string;
  completed: boolean;
}

/**
 * Person 2 CP-SAT optimizer return contract (backend/optimizer.py)
 * Used ONLY when real results are returned by Person 3's backend API.
 */
export type OptimizerStatus =
  | 'OPTIMAL'
  | 'FEASIBLE'
  | 'INFEASIBLE'
  | 'INVALID'
  | 'NO_CONFIRMED_GUESTS';

export interface OptimizerAssignment {
  guestId: number | string;
  guest_id: number | string;
  tableId: string | number;
  table_id: string | number;
  seatNumber: number;
  seat_number: number;
  optimization_run: number;
}

export interface OptimizerChange {
  guestId: number | string;
  from: { tableId: string | number; seatNumber: number | null };
  to: { tableId: string | number; seatNumber: number | null };
}

export interface OptimizerResult {
  status: OptimizerStatus;
  assignments: OptimizerAssignment[];
  optimization_run?: number | null;
  objective_score: number | null;
  changes: OptimizerChange[];
  diagnostics: string[];
  excluded_guest_ids?: Array<number | string>;
  wall_time_seconds: number;
  message?: string | null;
}

export type ConstraintCategoryKey =
  | 'draught_comfort'
  | 'accessibility'
  | 'separation'
  | 'capacity'
  | 'family_preferences';

export interface ConstraintScorecardItem {
  key: ConstraintCategoryKey;
  title: string;
  status: 'pass' | 'fail' | 'awaiting';
  guestCount: number | null;
  explanation: string;
  suggestedAction?: string;
  sourceLabel?: 'Checked from the plan' | 'From auto-arrange' | 'Needs guest relationship data';
  affectedTableIds?: string[];
  affectedGuestNames?: string[];
}

export interface LateRsvpMemberDraft {
  id: string;
  name: string;
  email: string;
  phone: string;
  ageGroup: AgeGroup;
  accessibility: AccessibilityNeed;
  comfortPref: ComfortPref;
  dietary: DietaryPref;
  notes: string;
}

export interface SeatingSnapshot {
  guests: Guest[];
  assignments: SeatingAssignment[];
  optimizerResult: OptimizerResult | null;
  movedTableIds: string[];
}

export interface LateRsvpDraft {
  familyName: string;
  guestCount: number;
  accessibility: AccessibilityNeed;
  comfortPref: ComfortPref;
  ageGroup: AgeGroup;
  notes: string;
}

/**
 * Agreed teammate integration contract for <Venue3D />
 * Do NOT change this prop interface.
 */
export interface Venue3DProps {
  venue: Venue;
  assignments: SeatingAssignment[];
  selectedTableId: string | null;
  onTableSelect: (tableId: string) => void;
}
