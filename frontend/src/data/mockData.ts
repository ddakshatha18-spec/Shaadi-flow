import type {
  ActivityItem,
  FamilyTodo,
  Guest,
  GuestCategory,
  SeatingAssignment,
  SeatingConstraint,
  Table,
  TeamMember,
  Venue,
  Wedding,
} from '../types';

/* --------------------------------------------
   Helper: build 40-table ballroom layout (X/Z floor, Y height)
   40 tables × 10 capacity = 400 guests
   -------------------------------------------- */
function buildFalaknumaTables(): Table[] {
  const tables: Table[] = [];
  const cols = 8;
  const rows = 5;
  let num = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `T${String(num).padStart(2, '0')}`;
      const isFrontRow = r === 0;
      const isRightWallAc = c >= 6 && r >= 2;
      const isWarmZone = r <= 1 && c <= 5;
      const isAccessible = num <= 6 || num === 14 || num === 22;

      tables.push({
        id,
        number: num,
        label: `Table ${num}`,
        capacity: 10,
        zone: isFrontRow ? 'VIP & Stage Front' : r <= 2 ? 'Center Ballroom' : 'Garden Courtyard Side',
        position: {
          x: -17.5 + c * 5,
          y: 0,
          z: -8 + r * 5,
        },
        shape: 'round',
        wheelchairAccessible: isAccessible,
        hearingAccessible: isFrontRow || num === 7 || num === 8,
        visionAccessible: isFrontRow,
        comfortable: isWarmZone,
        draughty: isRightWallAc,
        warmArea: isWarmZone,
        nearStage: isFrontRow,
      });
      num++;
    }
  }
  return tables;
}

function buildGenericTables(count: number, capacity: number, prefixZone: string): Table[] {
  const cols = Math.min(8, Math.ceil(Math.sqrt(count * 1.4)));
  const tables: Table[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const num = i + 1;
    tables.push({
      id: `T${String(num).padStart(2, '0')}`,
      number: num,
      label: `Table ${num}`,
      capacity,
      zone: r === 0 ? 'Stage Front' : prefixZone,
      position: { x: -16 + c * 4.8, y: 0, z: -8 + r * 4.8 },
      shape: 'round',
      wheelchairAccessible: num <= 4,
      hearingAccessible: num <= 6,
      visionAccessible: num <= 3,
      comfortable: r <= 1,
      draughty: c === cols - 1,
      warmArea: r <= 1,
      nearStage: r === 0,
    });
  }
  return tables;
}

export const INITIAL_VENUES: Venue[] = [
  {
    id: 'venue-falaknuma',
    name: 'Taj Falaknuma Palace',
    hallName: 'Grand Ballroom',
    city: 'Hyderabad',
    address: 'Engine Bowli, Falaknuma, Hyderabad, Telangana 500053',
    totalCapacity: 400,
    tableCount: 40,
    defaultTableCapacity: 10,
    accessibleTableCount: 8,
    dimensions: { width: 44, depth: 30, height: 8 },
    floorPlanFileName: 'falaknuma-grand-ballroom-v3.pdf',
    environmentalNotes: [
      'East wing (Tables 23–24, 31–32, 39–40) sits below overhead AC vents — cooler / light draught reported by venue manager.',
      'Front & West zones (Tables 1–14) remain comfortably warm, suitable for senior guests.',
      'Chandelier aisle runs centrally between columns 4 and 5 (X = 0).',
    ],
    accessibilityFeatures: [
      'Step-free ramp at main ballroom entrance (South-West)',
      'Wide 2.1m perimeter aisles for wheelchair access',
      'Reserved accessible restrooms adjacent to Tables 1–6',
      'Hearing-loop coverage in front row (Tables 1–8)',
    ],
    zones: [
      { id: 'z-stage', name: 'Mandap & Stage', type: 'stage', description: 'Raised main stage', position: { x: 0, y: 0.9, z: -13 }, size: { width: 18, depth: 4 } },
      { id: 'z-vip', name: 'VIP & Family Front', type: 'vip', description: 'Close to stage, warm area', temperatureNote: 'Warm · 24°C', position: { x: -5, y: 0, z: -8 }, size: { width: 28, depth: 5 } },
      { id: 'z-dining', name: 'Center Ballroom', type: 'dining', description: 'Main guest seating', temperatureNote: 'Mild · 22°C', position: { x: 0, y: 0, z: 0 }, size: { width: 38, depth: 12 } },
      { id: 'z-ac', name: 'East AC Vent Corridor', type: 'ac_vent', description: 'Overhead vents — draught prone', temperatureNote: 'Cool · 19°C', position: { x: 15, y: 0, z: 6 }, size: { width: 10, depth: 14 } },
      { id: 'z-entry', name: 'Grand Entry & Check-in', type: 'entry', description: 'QR desk & ramp', position: { x: -12, y: 0, z: 14 }, size: { width: 10, depth: 3 } },
      { id: 'z-buffet', name: 'Royal Buffet Pavilion', type: 'buffet', description: 'Veg, Jain & Live counters', position: { x: 10, y: 0, z: 14 }, size: { width: 16, depth: 3 } },
    ],
    tables: buildFalaknumaTables(),
  },
  {
    id: 'venue-city-palace',
    name: 'City Palace',
    hallName: 'Darbar Courtyard',
    city: 'Jaipur',
    address: 'Tulsi Marg, Gangori Bazaar, Jaipur, Rajasthan 302002',
    totalCapacity: 280,
    tableCount: 28,
    defaultTableCapacity: 10,
    accessibleTableCount: 6,
    dimensions: { width: 38, depth: 26, height: 10 },
    floorPlanFileName: 'city-palace-darbar-layout.png',
    environmentalNotes: [
      'Open-air heritage courtyard — evening breeze near North colonnade.',
      'Patio heaters available around Senior & VIP seating rows.',
    ],
    accessibilityFeatures: [
      'Portable heritage ramp at main gate',
      'Flat sandstone walkways across central seating',
    ],
    zones: [
      { id: 'cp-stage', name: 'Royal Stage', type: 'stage', description: 'Courtyard focal stage', position: { x: 0, y: 0.8, z: -11 }, size: { width: 14, depth: 4 } },
      { id: 'cp-dining', name: 'Central Courtyard', type: 'dining', description: 'Open-air dining tables', temperatureNote: 'Cool evening', position: { x: 0, y: 0, z: 1 }, size: { width: 32, depth: 16 } },
    ],
    tables: buildGenericTables(28, 10, 'Courtyard'),
  },
  {
    id: 'venue-leela-udaipur',
    name: 'The Leela Palace',
    hallName: 'Lake Pichola Terrace',
    city: 'Udaipur',
    address: 'Lake Pichola, PO Box 125, Udaipur, Rajasthan 313001',
    totalCapacity: 350,
    tableCount: 35,
    defaultTableCapacity: 10,
    accessibleTableCount: 7,
    dimensions: { width: 42, depth: 28, height: 9 },
    floorPlanFileName: 'leela-pichola-terrace-v2.pdf',
    environmentalNotes: [
      'Lake-facing edge (Tables 29–35) experiences cool evening breeze.',
      'Inner arcade tables are sheltered and warm.',
    ],
    accessibilityFeatures: [
      'Elevator access from lobby to terrace',
      'Buggy transfer for senior guests',
      'Accessible tables near sheltered arcade',
    ],
    zones: [
      { id: 'lp-stage', name: 'Lakeside Mandap', type: 'stage', description: 'Waterfront stage', position: { x: 0, y: 0.8, z: -12 }, size: { width: 16, depth: 4 } },
      { id: 'lp-dining', name: 'Terrace Seating', type: 'dining', description: 'Lake-view rounds', temperatureNote: 'Breezy · 20°C', position: { x: 0, y: 0, z: 1 }, size: { width: 36, depth: 18 } },
    ],
    tables: buildGenericTables(35, 10, 'Lake Terrace'),
  },
];

export const INITIAL_WEDDINGS: Wedding[] = [
  {
    id: 'wed-aarav-meera',
    code: 'AM-27DEC-400',
    coupleNames: 'Aarav & Meera',
    venueId: 'venue-falaknuma',
    venueName: 'Taj Falaknuma Palace',
    hallName: 'Grand Ballroom',
    city: 'Hyderabad',
    dateLabel: '27 December',
    isoDate: '2026-12-27',
    guestCount: 400,
    confirmedCount: 338,
    pendingCount: 41,
    declinedCount: 21,
    seatedCount: 312,
    checkedInCount: 186,
    status: 'Active',
    themeColor: 'burgundy',
    plannerName: 'Priya Sharma',
    companyName: 'Utsav Weddings & Events',
    plannerEmail: 'priya@utsavweddings.in',
    plannerPhone: '+91 98480 41290',
    seatingPublished: true,
    publishedAt: '22 Dec',
    daysUntil: 8,
  },
  {
    id: 'wed-rohan-ishita',
    code: 'RI-09JAN-280',
    coupleNames: 'Rohan & Ishita',
    venueId: 'venue-city-palace',
    venueName: 'City Palace',
    hallName: 'Darbar Courtyard',
    city: 'Jaipur',
    dateLabel: '9 January',
    isoDate: '2027-01-09',
    guestCount: 280,
    confirmedCount: 212,
    pendingCount: 52,
    declinedCount: 16,
    seatedCount: 140,
    checkedInCount: 0,
    status: 'Finalizing',
    themeColor: 'gold',
    plannerName: 'Priya Sharma',
    companyName: 'Utsav Weddings & Events',
    plannerEmail: 'priya@utsavweddings.in',
    plannerPhone: '+91 98480 41290',
    seatingPublished: false,
    daysUntil: 21,
  },
  {
    id: 'wed-kabir-anya',
    code: 'KA-22JAN-350',
    coupleNames: 'Kabir & Anya',
    venueId: 'venue-leela-udaipur',
    venueName: 'The Leela Palace',
    hallName: 'Lake Pichola Terrace',
    city: 'Udaipur',
    dateLabel: '22 January',
    isoDate: '2027-01-22',
    guestCount: 350,
    confirmedCount: 194,
    pendingCount: 138,
    declinedCount: 18,
    seatedCount: 60,
    checkedInCount: 0,
    status: 'Planning',
    themeColor: 'plum',
    plannerName: 'Priya Sharma',
    companyName: 'Utsav Weddings & Events',
    plannerEmail: 'priya@utsavweddings.in',
    plannerPhone: '+91 98480 41290',
    seatingPublished: false,
    daysUntil: 34,
  },
];

/* --------------------------------------------
   Deterministic realistic Indian wedding guests (for fallback/mock preview)
   -------------------------------------------- */
const SAMPLE_NAMED_GUESTS: Array<{
  name: string;
  familyId: string;
  category: GuestCategory;
  ageGroup: Guest['ageGroup'];
  accessibility: Guest['accessibility'];
  dietary: Guest['dietary'];
  rsvpStatus: Guest['rsvpStatus'];
  checkedIn: boolean;
  tableId: number | null;
  seatNumber: number | null;
  notes?: string;
  mustSeparateFrom?: number[];
}> = [
  { name: 'Neha Kapoor', familyId: 'BRD-KAPOOR', category: "Bride's family", ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 7, seatNumber: 1, notes: 'Bride sister — close to stage' },
  { name: 'Rajesh Kapoor', familyId: 'BRD-KAPOOR', category: "Bride's family", ageGroup: 'senior', accessibility: 'none', dietary: 'jain', rsvpStatus: 'confirmed', checkedIn: true, tableId: 7, seatNumber: 2, notes: 'Prefers warm area away from AC vents' },
  { name: 'Sunita Kapoor', familyId: 'BRD-KAPOOR', category: "Bride's family", ageGroup: 'senior', accessibility: 'wheelchair', dietary: 'jain', rsvpStatus: 'confirmed', checkedIn: true, tableId: 1, seatNumber: 1, notes: 'Wheelchair access required' },
  { name: 'Vikram Mehra', familyId: 'GRM-MEHRA', category: "Groom's family", ageGroup: 'adult', accessibility: 'none', dietary: 'non-veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 7, seatNumber: 3 },
  { name: 'Kavita Mehra', familyId: 'GRM-MEHRA', category: "Groom's family", ageGroup: 'senior', accessibility: 'hearing', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 2, seatNumber: 1, notes: 'Hearing loop preferred' },
  { name: 'Arjun Mehra', familyId: 'GRM-MEHRA', category: "Groom's family", ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: false, tableId: 7, seatNumber: 4 },
  { name: 'Anita Reddy', familyId: 'BRD-REDDY', category: "Bride's family", ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'pending', checkedIn: false, tableId: null, seatNumber: null, notes: 'Late RSVP follow-up' },
  { name: 'Dr. Srinivas Rao', familyId: 'VIP-RAO', category: 'VIP guests', ageGroup: 'senior', accessibility: 'wheelchair', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 22, seatNumber: 1, notes: 'Wheelchair — move closer to front stage' },
  { name: 'Meenakshi Iyer', familyId: 'BRD-IYER', category: "Bride's family", ageGroup: 'senior', accessibility: 'none', dietary: 'jain', rsvpStatus: 'confirmed', checkedIn: false, tableId: 3, seatNumber: 2, notes: 'Avoid draughts' },
  { name: 'Siddharth Nair', familyId: 'FRD-NAIR', category: 'Friends', ageGroup: 'adult', accessibility: 'none', dietary: 'non-veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 14, seatNumber: 1, mustSeparateFrom: [11] },
  { name: 'Devika Malhotra', familyId: 'COL-MALHOTRA', category: 'Colleagues', ageGroup: 'adult', accessibility: 'none', dietary: 'vegan', rsvpStatus: 'confirmed', checkedIn: true, tableId: 14, seatNumber: 2, notes: 'Requested separation from Siddharth Nair', mustSeparateFrom: [10] },
  { name: 'Karan Verma', familyId: 'GRM-VERMA', category: "Groom's family", ageGroup: 'adult', accessibility: 'none', dietary: 'non-veg', rsvpStatus: 'confirmed', checkedIn: false, tableId: 14, seatNumber: 3 },
  { name: 'Ananya Deshmukh', familyId: 'FRD-DESHMUKH', category: 'Friends', ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 14, seatNumber: 4 },
  { name: 'Harshvardhan Joshi', familyId: 'VIP-JOSHI', category: 'VIP guests', ageGroup: 'senior', accessibility: 'none', dietary: 'jain', rsvpStatus: 'confirmed', checkedIn: true, tableId: 4, seatNumber: 1, notes: 'Minister’s office — VIP aisle seat' },
  { name: 'Priyanka Kulkarni', familyId: 'COL-KULKARNI', category: 'Colleagues', ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'declined', checkedIn: false, tableId: null, seatNumber: null, notes: 'Out of station' },
  { name: 'Raghav Sharma', familyId: 'BRD-SHARMA', category: "Bride's family", ageGroup: 'adult', accessibility: 'none', dietary: 'veg', rsvpStatus: 'pending', checkedIn: false, tableId: null, seatNumber: null, notes: 'Confirming travel from Delhi (+4)' },
  { name: 'Pooja Bhatia', familyId: 'FRD-BHATIA', category: 'Friends', ageGroup: 'adult', accessibility: 'vision', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 5, seatNumber: 2, notes: 'Low vision — well-lit front area' },
  { name: 'Nikhil Bansal', familyId: 'COL-BANSAL', category: 'Colleagues', ageGroup: 'adult', accessibility: 'none', dietary: 'non-veg', rsvpStatus: 'confirmed', checkedIn: false, tableId: 14, seatNumber: 5 },
  { name: 'Aarti Choudhary', familyId: 'GRM-CHOUDHARY', category: "Groom's family", ageGroup: 'child', accessibility: 'none', dietary: 'veg', rsvpStatus: 'confirmed', checkedIn: true, tableId: 14, seatNumber: 6 },
  { name: 'Manish Tiwari', familyId: 'FRD-TIWARI', category: 'Friends', ageGroup: 'adult', accessibility: 'none', dietary: 'non-veg', rsvpStatus: 'confirmed', checkedIn: false, tableId: 14, seatNumber: 7 },
];

const FIRST_NAMES = [
  'Aarohi', 'Aditya', 'Akhil', 'Alka', 'Amit', 'Anjali', 'Deepak', 'Divya', 'Gaurav', 'Geeta',
  'Ishan', 'Jaya', 'Komal', 'Kunal', 'Lakshmi', 'Madhav', 'Maya', 'Mohit', 'Nandini', 'Naveen',
  'Pallavi', 'Pranav', 'Radhika', 'Rahul', 'Rekha', 'Ritu', 'Rohit', 'Sagar', 'Sanjay', 'Shalini',
  'Shreya', 'Sonal', 'Suresh', 'Swati', 'Tanvi', 'Uday', 'Varun', 'Vidya', 'Vivek', 'Yash',
];

const SURNAMES = [
  'Agarwal', 'Bhat', 'Chatterjee', 'Chawla', 'Dixit', 'Garg', 'Gupta', 'Hegde', 'Jain', 'Khanna',
  'Menon', 'Mishra', 'Mukherjee', 'Nambiar', 'Patel', 'Pillai', 'Rathore', 'Saxena', 'Sen', 'Shetty',
  'Singhania', 'Sood', 'Trivedi', 'Vyas',
];

const CATEGORIES: GuestCategory[] = [
  "Bride's family",
  "Groom's family",
  'Friends',
  'Colleagues',
  'VIP guests',
];

export function buildMockGuests(totalCount = 60): Guest[] {
  const guests: Guest[] = SAMPLE_NAMED_GUESTS.map((g, idx) => ({
    id: idx + 1,
    name: g.name,
    email: `${g.name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.in`,
    phone: `+91 98${String(10000000 + idx * 123457).slice(0, 8)}`,
    familyId: g.familyId,
    category: g.category,
    ageGroup: g.ageGroup,
    accessibility: g.accessibility,
    comfortPref: g.ageGroup === 'senior' ? 'front' : 'any',
    dietary: g.dietary,
    rsvpStatus: g.rsvpStatus,
    checkedIn: g.checkedIn,
    tableId: g.tableId,
    seatNumber: g.seatNumber,
    notes: g.notes ?? null,
    mustSeparateFrom: g.mustSeparateFrom,
    prefersWarmArea: g.ageGroup === 'senior',
    createdAt: '2026-12-10T10:00:00Z',
    source: 'mock',
  }));

  // Deliberately over-fill Table 14 to match the planner dashboard alert ("Table 14 over capacity")
  const tableOccupancy = new Map<number, number>();
  guests.forEach((g) => {
    if (g.tableId) {
      tableOccupancy.set(g.tableId, (tableOccupancy.get(g.tableId) ?? 0) + 1);
    }
  });

  for (let i = guests.length; i < totalCount; i++) {
    const id = i + 1;
    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const last = SURNAMES[(i * 3) % SURNAMES.length];
    const category = CATEGORIES[i % CATEGORIES.length];
    const prefix =
      category === "Bride's family"
        ? 'BRD'
        : category === "Groom's family"
        ? 'GRM'
        : category === 'Friends'
        ? 'FRD'
        : category === 'Colleagues'
        ? 'COL'
        : 'VIP';
    const familyId = `${prefix}-${last.toUpperCase()}`;

    const rsvpStatus: Guest['rsvpStatus'] =
      i % 13 === 0 ? 'declined' : i % 7 === 0 ? 'pending' : 'confirmed';

    let tableId: number | null = null;
    let seatNumber: number | null = null;
    if (rsvpStatus === 'confirmed') {
      if (i < 25) {
        tableId = 14; // intentionally push T14 to 12/10 for realistic demo alert
      } else {
        tableId = ((i - 20) % 38) + 1;
        if (tableId === 14) tableId = 15;
      }
      const nextSeat = (tableOccupancy.get(tableId) ?? 0) + 1;
      tableOccupancy.set(tableId, nextSeat);
      seatNumber = nextSeat;
    }

    const ageGroup: Guest['ageGroup'] =
      i % 6 === 0 ? 'senior' : i % 11 === 0 ? 'child' : 'adult';
    const accessibility: Guest['accessibility'] =
      i % 19 === 0 ? 'wheelchair' : i % 29 === 0 ? 'hearing' : 'none';
    const dietary: Guest['dietary'] =
      i % 4 === 0 ? 'jain' : i % 5 === 0 ? 'non-veg' : i % 12 === 0 ? 'vegan' : 'veg';

    guests.push({
      id,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${id}@example.in`,
      phone: `+91 97${String(10000000 + id * 314159).slice(0, 8)}`,
      familyId,
      category,
      ageGroup,
      accessibility,
      comfortPref: ageGroup === 'senior' ? 'front' : 'any',
      dietary,
      rsvpStatus,
      checkedIn: rsvpStatus === 'confirmed' && i % 2 === 0,
      tableId,
      seatNumber,
      notes:
        accessibility === 'wheelchair'
          ? 'Requires step-free accessible table'
          : ageGroup === 'senior'
          ? 'Prefers warmer area away from AC vents'
          : null,
      prefersWarmArea: ageGroup === 'senior',
      createdAt: '2026-12-12T08:30:00Z',
      source: 'mock',
    });
  }

  return guests;
}

export function deriveAssignmentsFromGuests(guests: Guest[]): SeatingAssignment[] {
  return guests
    .filter((g) => g.tableId !== null)
    .map((g) => ({
      guestId: g.id,
      tableId: `T${String(g.tableId).padStart(2, '0')}`,
      seatNumber: g.seatNumber ?? 1,
      guestName: g.name,
      familyId: g.familyId,
      accessibility: g.accessibility,
    }));
}

export function computeConstraints(
  venue: Venue,
  guests: Guest[],
  assignments: SeatingAssignment[]
): SeatingConstraint[] {
  const alerts: SeatingConstraint[] = [];
  const tableMap = new Map(venue.tables.map((t) => [t.id, t]));
  const byTable = new Map<string, SeatingAssignment[]>();

  assignments.forEach((a) => {
    const arr = byTable.get(a.tableId) ?? [];
    arr.push(a);
    byTable.set(a.tableId, arr);
  });

  // 1. Over capacity
  byTable.forEach((list, tid) => {
    const table = tableMap.get(tid);
    if (table && list.length > table.capacity) {
      alerts.push({
        id: `cap-${tid}`,
        type: 'over_capacity',
        severity: 'high',
        title: `${table.label} over capacity`,
        detail: `${list.length} guests assigned, ${table.capacity} seats available`,
        tableId: tid,
        guestIds: list.map((x) => x.guestId),
      });
    }
  });

  // 2. Accessibility & far from stage
  const guestById = new Map(guests.map((g) => [g.id, g]));
  assignments.forEach((a) => {
    const g = guestById.get(a.guestId);
    const t = tableMap.get(a.tableId);
    if (!g || !t) return;
    if (g.accessibility === 'wheelchair' && (!t.wheelchairAccessible || t.number >= 20)) {
      alerts.push({
        id: `acc-${g.id}`,
        type: 'accessibility',
        severity: 'high',
        title: 'Accessibility placement',
        detail: `${g.name} (wheelchair) at ${t.label} — move closer to front stage`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
    if (g.ageGroup === 'senior' && t.draughty) {
      alerts.push({
        id: `dr-${g.id}`,
        type: 'draught',
        severity: 'medium',
        title: 'AC vent draught alert',
        detail: `${g.name} (senior) seated near AC vent at ${t.label}`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
  });

  // 3. Separation conflicts
  const seenPairs = new Set<string>();
  guests.forEach((g) => {
    (g.mustSeparateFrom ?? []).forEach((otherId) => {
      const other = guestById.get(otherId);
      if (!other || !g.tableId || g.tableId !== other.tableId) return;
      const key = [Math.min(g.id, otherId), Math.max(g.id, otherId)].join('-');
      if (seenPairs.has(key)) return;
      seenPairs.add(key);
      const tid = `T${String(g.tableId).padStart(2, '0')}`;
      alerts.push({
        id: `sep-${key}`,
        type: 'separation',
        severity: 'high',
        title: 'Separation conflict',
        detail: `${g.name} and ${other.name} are both at Table ${g.tableId}`,
        tableId: tid,
        guestIds: [g.id, otherId],
      });
    });
  });

  // 4. Late / unassigned confirmed RSVPs
  const unassigned = guests.filter((g) => g.rsvpStatus === 'confirmed' && g.tableId === null);
  const pending = guests.filter((g) => g.rsvpStatus === 'pending');
  if (unassigned.length > 0 || pending.length > 0) {
    alerts.push({
      id: 'late-rsvps',
      type: 'late_rsvp',
      severity: 'low',
      title: `${pending.length} pending RSVPs`,
      detail: `${unassigned.length} confirmed guests still awaiting table assignment`,
    });
  }

  return alerts;
}

export const INITIAL_ACTIVITIES: ActivityItem[] = [
  { id: 'act-1', weddingId: 'wed-aarav-meera', text: 'Priya moved Mehra family to Table 7', timeAgo: '2m', actor: 'Priya Sharma' },
  { id: 'act-2', weddingId: 'wed-aarav-meera', text: 'CSV import preview: 38 guests staged', timeAgo: '14m', actor: 'Priya Sharma' },
  { id: 'act-3', weddingId: 'wed-aarav-meera', text: 'Marked Sunita Kapoor as wheelchair accessible', timeAgo: '42m', actor: 'Mehra family' },
  { id: 'act-4', weddingId: 'wed-rohan-ishita', text: 'Uploaded City Palace Darbar layout', timeAgo: '2h', actor: 'Ankit Joshi' },
  { id: 'act-5', weddingId: 'wed-aarav-meera', text: 'Rajesh Kapoor marked Jain dietary preference', timeAgo: '3h', actor: 'Priya Sharma' },
  { id: 'act-6', weddingId: 'wed-kabir-anya', text: 'Sent family invitation code KA-22JAN-350', timeAgo: '1d', actor: 'Priya Sharma' },
];

export const INITIAL_TEAM: TeamMember[] = [
  { id: 'tm-1', name: 'Priya Sharma', email: 'priya@utsavweddings.in', role: 'Lead Planner', status: 'Active', assignedWeddings: 3, phone: '+91 98480 41290' },
  { id: 'tm-2', name: 'Ankit Joshi', email: 'ankit@utsavweddings.in', role: 'Coordinator', status: 'Active', assignedWeddings: 2, phone: '+91 98290 77812' },
  { id: 'tm-3', name: 'Roshni Menon', email: 'roshni@utsavweddings.in', role: 'Seating Analyst', status: 'Active', assignedWeddings: 2, phone: '+91 98450 22310' },
  { id: 'tm-4', name: 'Karan Mehta', email: 'karan@utsavweddings.in', role: 'Check-in Desk', status: 'Invited', assignedWeddings: 1, phone: '+91 98110 66540' },
];

export const INITIAL_FAMILY_TODOS: FamilyTodo[] = [
  { id: 'ft-1', label: 'Share guest list', completed: true },
  { id: 'ft-2', label: 'Confirm dietary needs', completed: true },
  { id: 'ft-3', label: 'Chase 41 pending RSVPs', completed: false },
  { id: 'ft-4', label: 'Review seating with Priya', completed: false },
];

export const MOCK_GUESTS_SEED: Guest[] = buildMockGuests(64);
