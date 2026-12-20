import type {
  ActivityItem,
  FamilyTodo,
  Guest,
  GuestCategory,
  LateRsvpMemberDraft,
  SeatingAssignment,
  SeatingConstraint,
  Table,
  TeamMember,
  Venue,
  Wedding,
} from '../types';

/* ----------------------------------------------------------------
   PLACEHOLDER / DEMO SEED DATA (no faker dependency)
   Used ONLY when the FastAPI backend is unreachable or seating.db
   has 0 guests. Single deterministic source of truth across pages.
   ---------------------------------------------------------------- */

/* --------------------------------------------
   Taj Falaknuma Palace: 40 tables × 10 seats = 400 seats
   X/Z floor plane, Y height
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
      const isEastAcVent = c >= 6 && r >= 2; // T23, T24, T31, T32, T39, T40
      const isWarmZone = r <= 1 && c <= 5; // T01-T06, T09-T14
      const isWheelchairAccessible =
        num === 1 ||
        num === 2 ||
        num === 3 ||
        num === 4 ||
        num === 5 ||
        num === 6 ||
        num === 9 ||
        num === 10 ||
        num === 11 ||
        num === 12;

      tables.push({
        id,
        number: num,
        label: `Table ${num}`,
        capacity: 10,
        zone: isFrontRow
          ? 'VIP & Stage Front'
          : isEastAcVent
          ? 'East AC Vent Wing'
          : isWarmZone
          ? 'Warm Inner Ballroom'
          : r <= 2
          ? 'Center Ballroom'
          : 'Garden Courtyard Side',
        position: {
          x: -17.5 + c * 5,
          y: 0,
          z: -8 + r * 5,
        },
        shape: 'round',
        wheelchairAccessible: isWheelchairAccessible,
        hearingAccessible: isFrontRow || num === 9 || num === 10,
        visionAccessible: isFrontRow,
        comfortable: isWarmZone,
        draughty: isEastAcVent,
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
      wheelchairAccessible: num <= 6,
      hearingAccessible: num <= 8,
      visionAccessible: num <= 4,
      comfortable: r <= 1,
      draughty: c === cols - 1 && r >= 1,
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
    accessibleTableCount: 10,
    dimensions: { width: 44, depth: 30, height: 8 },
    floorPlanFileName: 'falaknuma-grand-ballroom-v3.pdf',
    environmentalNotes: [
      'East wing (Tables 23, 24, 31, 32, 39, 40) sits under overhead AC vents — cooler with noticeable draught.',
      'Front & West inner zones (Tables 1–6, 9–14) remain comfortably warm for senior guests.',
      'Central chandelier aisle runs vertically between columns 4 and 5.',
    ],
    accessibilityFeatures: [
      'Step-free ramp at main ballroom entrance (South-West)',
      'Wide 2.1m perimeter aisles for wheelchair access',
      'Reserved accessible restrooms adjacent to Tables 1–6',
      'Hearing-loop coverage in front row (Tables 1–8)',
    ],
    zones: [
      { id: 'z-stage', name: 'Mandap & Stage', type: 'stage', description: 'Raised main stage', position: { x: 0, y: 0.9, z: -13 }, size: { width: 18, depth: 4 } },
      { id: 'z-vip', name: 'Warm Senior & Family Zone', type: 'vip', description: 'Close to stage, warm area', temperatureNote: 'Warm · 24°C', position: { x: -5, y: 0, z: -5.5 }, size: { width: 28, depth: 10 } },
      { id: 'z-dining', name: 'Center Ballroom', type: 'dining', description: 'Main guest seating', temperatureNote: 'Mild · 22°C', position: { x: 0, y: 0, z: 2 }, size: { width: 38, depth: 12 } },
      { id: 'z-ac', name: 'East AC Vent Wing', type: 'ac_vent', description: 'Overhead vents — draught prone', temperatureNote: 'Cool · 19°C', position: { x: 15, y: 0, z: 6 }, size: { width: 10, depth: 14 } },
      { id: 'z-entry', name: 'Grand Entrance', type: 'entry', description: 'Welcome desk & step-free ramp', position: { x: -12, y: 0, z: 14 }, size: { width: 10, depth: 3 } },
      { id: 'z-buffet', name: 'Royal Buffet Pavilion', type: 'buffet', description: 'Veg, Jain, Vegan & Live counters', position: { x: 10, y: 0, z: 14 }, size: { width: 16, depth: 3 } },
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
    accessibleTableCount: 6,
    dimensions: { width: 42, depth: 28, height: 9 },
    floorPlanFileName: 'leela-pichola-terrace-v2.pdf',
    environmentalNotes: [
      'Lake-facing edge experiences cool evening breeze.',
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

/* Aarav & Meera starts UNSOLVED & UNPUBLISHED with 0 check-ins (8 days before wedding) */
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
    confirmedCount: 360,
    pendingCount: 40,
    declinedCount: 0,
    seatedCount: 344,
    checkedInCount: 0,
    status: 'Finalizing',
    themeColor: 'burgundy',
    plannerName: 'Priya Sharma',
    companyName: 'Utsav Weddings & Events',
    plannerEmail: 'priya@utsavweddings.in',
    plannerPhone: '+91 98480 41290',
    seatingPublished: false,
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
    status: 'Planning',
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

/* ----------------------------------------------------------------
   Deterministic 400-guest seed (EXACTLY 360 confirmed + 40 pending)
   0 checked in (wedding is 8 days away)
   Initial UNSOLVED problems deliberately included:
     - Table 14 over-capacity: 12 seated / 10 seats
     - Two uncles with mustSeparateFrom BOTH seated at Table 14
     - 8 wheelchair guests: 4 placed at non-accessible tables (T22, T26, T29, T33)
     - 8 seniors needing warm area: 4 placed at draughty AC tables (T24, T31, T32, T39)
     - 16 confirmed guests left unseated (plus 40 pending RSVPs)
   ---------------------------------------------------------------- */
const FAMILY_BLUEPRINTS: Array<{
  familyId: string;
  surname: string;
  category: GuestCategory;
  members: string[];
}> = [
  { familyId: 'BRD-KAPOOR', surname: 'Kapoor', category: "Bride's family", members: ['Neha', 'Rajesh', 'Sunita', 'Rohan'] },
  { familyId: 'GRM-MEHRA', surname: 'Mehra', category: "Groom's family", members: ['Vikram', 'Kavita', 'Arjun', 'Anjali'] },
  { familyId: 'VIP-RAO', surname: 'Rao', category: 'VIP guests', members: ['Dr. Srinivas', 'Lakshmi', 'Karthik', 'Divya'] },
  { familyId: 'BRD-GUPTA', surname: 'Gupta', category: "Bride's family", members: ['Ramesh', 'Mahesh', 'Savita', 'Deepak'] },
  { familyId: 'GRM-VERMA', surname: 'Verma', category: "Groom's family", members: ['Karan', 'Meera', 'Suresh', 'Rekha'] },
  { familyId: 'BRD-IYER', surname: 'Iyer', category: "Bride's family", members: ['Meenakshi', 'Subramanian', 'Vidya', 'Pranav'] },
  { familyId: 'VIP-JOSHI', surname: 'Joshi', category: 'VIP guests', members: ['Harshvardhan', 'Nandini', 'Aditya', 'Ritu'] },
  { familyId: 'FRD-NAIR', surname: 'Nair', category: 'Friends', members: ['Siddharth', 'Shreya', 'Vivek', 'Pooja'] },
  { familyId: 'COL-MALHOTRA', surname: 'Malhotra', category: 'Colleagues', members: ['Devika', 'Nikhil', 'Sonal', 'Gaurav'] },
  { familyId: 'BRD-REDDY', surname: 'Reddy', category: "Bride's family", members: ['Anita', 'Sagar', 'Swati', 'Mohit'] },
];

const EXTRA_FIRST = [
  'Aarohi', 'Akhil', 'Alka', 'Amit', 'Ananya', 'Aarti', 'Bhavna', 'Chetan', 'Dinesh', 'Esha',
  'Farhan', 'Geeta', 'Harish', 'Ishan', 'Jaya', 'Komal', 'Kunal', 'Madhav', 'Manish', 'Maya',
  'Naveen', 'Pallavi', 'Parth', 'Payal', 'Radhika', 'Rahul', 'Rajiv', 'Riya', 'Rohit', 'Sanjay',
  'Shalini', 'Shivani', 'Sneha', 'Tanvi', 'Tarun', 'Uday', 'Varun', 'Vishal', 'Yash', 'Zoya',
];

const EXTRA_SURNAMES = [
  'Agarwal', 'Bansal', 'Bhat', 'Bhatia', 'Chatterjee', 'Chawla', 'Choudhary', 'Deshmukh',
  'Dixit', 'Garg', 'Hegde', 'Jain', 'Khanna', 'Kulkarni', 'Menon', 'Mishra', 'Mukherjee',
  'Nambiar', 'Patel', 'Pillai', 'Rathore', 'Saxena', 'Sen', 'Shetty', 'Singhania', 'Sood',
  'Tiwari', 'Trivedi', 'Vyas', 'Walia',
];

const CATEGORIES: GuestCategory[] = [
  "Bride's family",
  "Groom's family",
  'Friends',
  'Colleagues',
  'VIP guests',
];

export const LATE_RSVP_DEMO_FAMILY: {
  familyName: string;
  members: LateRsvpMemberDraft[];
} = {
  familyName: 'Sharma Family (Late RSVP)',
  members: [
    {
      id: 'demo-lr-1',
      name: 'Raghav Sharma',
      email: 'raghav.sharma.late@example.in',
      phone: '+91 98110 44201',
      ageGroup: 'adult',
      accessibility: 'none',
      comfortPref: 'front',
      dietary: 'veg',
      notes: 'Arriving from Delhi on wedding morning',
    },
    {
      id: 'demo-lr-2',
      name: 'Priya Sharma (Guest)',
      email: 'priya.sharma.late@example.in',
      phone: '+91 98110 44202',
      ageGroup: 'adult',
      accessibility: 'none',
      comfortPref: 'front',
      dietary: 'jain',
      notes: 'Keep with Sharma family',
    },
    {
      id: 'demo-lr-3',
      name: 'Om Prakash Sharma',
      email: 'om.sharma.late@example.in',
      phone: '+91 98110 44203',
      ageGroup: 'senior',
      accessibility: 'wheelchair',
      comfortPref: 'front',
      dietary: 'jain',
      notes: 'Needs accessible warm table away from AC vents',
    },
    {
      id: 'demo-lr-4',
      name: 'Kabir Sharma',
      email: 'kabir.sharma.late@example.in',
      phone: '+91 98110 44204',
      ageGroup: 'child',
      accessibility: 'none',
      comfortPref: 'front',
      dietary: 'veg',
      notes: 'High chair not needed',
    },
  ],
};

function buildDeterministic400Guests(): Guest[] {
  const guests: Guest[] = [];
  let id = 1;

  // 1. Seed named families (40 guests)
  for (const fam of FAMILY_BLUEPRINTS) {
    for (const first of fam.members) {
      const fullName = `${first} ${fam.surname}`;
      guests.push({
        id,
        name: fullName,
        email: `${first.toLowerCase().replace(/[^a-z]+/g, '')}.${fam.surname.toLowerCase()}.${id}@example.in`,
        phone: `+91 98${String(10000000 + id * 179423).slice(0, 8)}`,
        familyId: fam.familyId,
        category: fam.category,
        ageGroup: 'adult',
        accessibility: 'none',
        comfortPref: 'any',
        dietary: id % 4 === 0 ? 'jain' : id % 5 === 0 ? 'non-veg' : id % 15 === 0 ? 'vegan' : 'veg',
        rsvpStatus: 'confirmed',
        checkedIn: false, // wedding is 8 days away
        tableId: null,
        seatNumber: null,
        notes: null,
        createdAt: '2026-12-10T10:00:00Z',
        source: 'mock',
      });
      id++;
    }
  }

  // 2. Remaining 360 guests in clean 4-person families (90 families × 4 = 360 → total 400)
  for (let f = 0; f < 90; f++) {
    const surname = EXTRA_SURNAMES[f % EXTRA_SURNAMES.length];
    const category = CATEGORIES[f % CATEGORIES.length];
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
    const familyId = `${prefix}-${surname.toUpperCase()}-${String(f + 1).padStart(2, '0')}`;

    for (let m = 0; m < 4; m++) {
      const first = EXTRA_FIRST[(f * 4 + m) % EXTRA_FIRST.length];
      guests.push({
        id,
        name: `${first} ${surname}`,
        email: `${first.toLowerCase()}.${surname.toLowerCase()}.${id}@example.in`,
        phone: `+91 97${String(10000000 + id * 234569).slice(0, 8)}`,
        familyId,
        category,
        ageGroup: 'adult',
        accessibility: 'none',
        comfortPref: 'any',
        dietary: id % 6 === 0 ? 'jain' : id % 3 === 0 ? 'non-veg' : id % 14 === 0 ? 'vegan' : 'veg',
        rsvpStatus: 'confirmed',
        checkedIn: false,
        tableId: null,
        seatNumber: null,
        notes: null,
        createdAt: '2026-12-12T09:00:00Z',
        source: 'mock',
      });
      id++;
    }
  }

  // 3. Mark EXACTLY 40 pending RSVPs (IDs 37–40 Reddy family + IDs 365–400 last 9 families)
  const pendingIds = new Set<number>([37, 38, 39, 40]);
  for (let p = 365; p <= 400; p++) pendingIds.add(p);
  guests.forEach((g) => {
    if (pendingIds.has(g.id)) {
      g.rsvpStatus = 'pending';
      g.notes = 'Awaiting final RSVP confirmation';
    }
  });

  // 4. Special accessibility & comfort requirements
  // 8 Wheelchair guests
  const wheelchairIds = [3, 9, 19, 25, 41, 61, 81, 101]; // includes Sunita Kapoor (3) & Dr. Srinivas Rao (9)
  wheelchairIds.forEach((gid) => {
    const g = guests[gid - 1];
    g.accessibility = 'wheelchair';
    g.comfortPref = 'front';
    g.notes = 'Requires wheelchair-accessible table';
  });

  // 8 Seniors who need warm tables away from AC vents
  const seniorWarmIds = [2, 6, 17, 21, 51, 71, 91, 111]; // Rajesh Kapoor, Kavita Mehra, etc.
  seniorWarmIds.forEach((gid) => {
    const g = guests[gid - 1];
    g.ageGroup = 'senior';
    g.comfortPref = 'front';
    g.prefersWarmArea = true;
    g.notes = g.notes || 'Prefers warm area away from AC vents';
  });

  // 2 hearing-assisted seniors & a few children
  guests[5].accessibility = 'hearing';
  guests[110].accessibility = 'hearing';
  [44, 52, 68, 76, 88, 96].forEach((gid) => {
    guests[gid - 1].ageGroup = 'child';
  });

  // Two uncles who must NOT sit together (demo-data only — backend has no relationship field)
  // ID 13 = Ramesh Gupta, ID 14 = Mahesh Gupta
  guests[12].mustSeparateFrom = [14];
  guests[12].notes = 'Must be seated separately from Mahesh Gupta';
  guests[13].mustSeparateFrom = [13];
  guests[13].notes = 'Must be seated separately from Ramesh Gupta';

  // 5. Assign initial UNSOLVED draft seating (with deliberate, visible, consistent issues):
  // - 360 confirmed guests total
  // - Leave 16 confirmed guests UNSEATED (IDs 349..364)
  // - Seat remaining 344 confirmed guests across 40 tables
  const seatCounter = new Map<number, number>();
  const seatAt = (guest: Guest, tableNum: number) => {
    const next = (seatCounter.get(tableNum) ?? 0) + 1;
    seatCounter.set(tableNum, next);
    guest.tableId = tableNum;
    guest.seatNumber = next;
  };

  // Deliberate initial conflicts:
  // (a) Table 14 over capacity (12 guests / 10 seats) + BOTH separated uncles Ramesh (13) & Mahesh (14)
  const table14Ids = [13, 14, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46];
  table14Ids.forEach((gid) => seatAt(guests[gid - 1], 14));

  // (b) 4 wheelchair guests placed at NON-accessible tables (T22, T26, T29, T33)
  seatAt(guests[9 - 1], 22); // Dr. Srinivas Rao at non-accessible T22
  seatAt(guests[41 - 1], 26);
  seatAt(guests[61 - 1], 29);
  seatAt(guests[81 - 1], 33);

  // (c) 4 seniors placed at DRAUGHTY AC vent tables (T24, T31, T32, T39)
  seatAt(guests[51 - 1], 24);
  seatAt(guests[71 - 1], 31);
  seatAt(guests[91 - 1], 32);
  seatAt(guests[111 - 1], 39);

  // (d) 4 wheelchair guests on valid accessible front tables (T01, T02, T03, T04)
  seatAt(guests[3 - 1], 1);
  seatAt(guests[19 - 1], 2);
  seatAt(guests[25 - 1], 3);
  seatAt(guests[101 - 1], 4);

  // (e) Fill remaining confirmed seated guests evenly (skipping pending, skipping 349..364 unseated, skipping T14)
  const unseatedConfirmed = new Set<number>();
  for (let u = 349; u <= 364; u++) unseatedConfirmed.add(u);

  const fillableTables: number[] = [];
  for (let t = 1; t <= 40; t++) {
    if (t !== 14) fillableTables.push(t);
  }

  let tableCursor = 0;
  for (const g of guests) {
    if (g.rsvpStatus !== 'confirmed') continue;
    if (g.tableId !== null) continue;
    if (unseatedConfirmed.has(g.id)) continue;

    // Advance until we find a table with remaining capacity (<= 10)
    let placed = false;
    for (let tries = 0; tries < fillableTables.length; tries++) {
      const candidate = fillableTables[(tableCursor + tries) % fillableTables.length];
      if ((seatCounter.get(candidate) ?? 0) < 10) {
        seatAt(g, candidate);
        tableCursor = (tableCursor + tries) % fillableTables.length;
        // Move to next table every few guests so families cluster somewhat naturally
        if ((seatCounter.get(candidate) ?? 0) >= 9) {
          tableCursor = (tableCursor + 1) % fillableTables.length;
        }
        placed = true;
        break;
      }
    }
    if (!placed) break;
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

  byTable.forEach((list, tid) => {
    const table = tableMap.get(tid);
    if (table && list.length > table.capacity) {
      alerts.push({
        id: `cap-${tid}`,
        type: 'over_capacity',
        severity: 'high',
        title: `${table.label} over capacity`,
        detail: `${list.length} guests seated, ${table.capacity} seats available`,
        tableId: tid,
        guestIds: list.map((x) => x.guestId),
      });
    }
  });

  const guestById = new Map(guests.map((g) => [g.id, g]));
  assignments.forEach((a) => {
    const g = guestById.get(a.guestId);
    const t = tableMap.get(a.tableId);
    if (!g || !t) return;
    if (g.accessibility === 'wheelchair' && !t.wheelchairAccessible) {
      alerts.push({
        id: `acc-${g.id}`,
        type: 'accessibility',
        severity: 'high',
        title: 'Accessibility needed',
        detail: `${g.name} (wheelchair) at ${t.label}`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
    if (g.ageGroup === 'senior' && g.prefersWarmArea && t.draughty) {
      alerts.push({
        id: `dr-${g.id}`,
        type: 'draught',
        severity: 'medium',
        title: 'Senior near AC vent',
        detail: `${g.name} seated at draughty ${t.label}`,
        tableId: t.id,
        guestIds: [g.id],
      });
    }
  });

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
        title: 'Keep apart conflict',
        detail: `${g.name} & ${other.name} both at Table ${g.tableId}`,
        tableId: tid,
        guestIds: [g.id, otherId],
      });
    });
  });

  return alerts;
}

export const INITIAL_ACTIVITIES: ActivityItem[] = [
  { id: 'act-1', weddingId: 'wed-aarav-meera', text: 'Imported 400 guests across 100 families', timeAgo: '2h', actor: 'Priya Sharma' },
  { id: 'act-2', weddingId: 'wed-aarav-meera', text: 'Marked Sunita Kapoor & Dr. Rao as wheelchair accessible', timeAgo: '4h', actor: 'Mehra family' },
  { id: 'act-3', weddingId: 'wed-aarav-meera', text: 'Noted East AC vent draught zone (Tables 23–24, 31–32, 39–40)', timeAgo: '1d', actor: 'Priya Sharma' },
  { id: 'act-4', weddingId: 'wed-rohan-ishita', text: 'Added City Palace Darbar Courtyard layout', timeAgo: '2d', actor: 'Ankit Joshi' },
  { id: 'act-5', weddingId: 'wed-kabir-anya', text: 'Shared family wedding code KA-22JAN-350', timeAgo: '3d', actor: 'Priya Sharma' },
];

export const INITIAL_TEAM: TeamMember[] = [
  { id: 'tm-1', name: 'Priya Sharma', email: 'priya@utsavweddings.in', role: 'Lead Planner', status: 'Active', assignedWeddings: 3, phone: '+91 98480 41290' },
  { id: 'tm-2', name: 'Ankit Joshi', email: 'ankit@utsavweddings.in', role: 'Coordinator', status: 'Active', assignedWeddings: 2, phone: '+91 98290 77812' },
  { id: 'tm-3', name: 'Roshni Menon', email: 'roshni@utsavweddings.in', role: 'Seating Analyst', status: 'Active', assignedWeddings: 2, phone: '+91 98450 22310' },
  { id: 'tm-4', name: 'Karan Mehta', email: 'karan@utsavweddings.in', role: 'Check-in Desk', status: 'Invited', assignedWeddings: 1, phone: '+91 98110 66540' },
];

export const INITIAL_FAMILY_TODOS: FamilyTodo[] = [
  { id: 'ft-1', label: 'Share guest list', completed: true },
  { id: 'ft-2', label: 'Confirm dietary & access needs', completed: true },
  { id: 'ft-3', label: 'Follow up pending RSVPs', completed: false },
  { id: 'ft-4', label: 'Review final seating with Priya', completed: false },
];

export const MOCK_GUESTS_SEED: Guest[] = buildDeterministic400Guests();
