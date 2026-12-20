import type { Table, Venue } from '../types';

const COLS = [-11.6, -7.6, -3.6, 3.6, 7.6, 11.6];
const ROWS = [-12, -8, -4, 0, 4, 8, 12];

function buildHall3Tables(): Table[] {
  const tables: Table[] = [];
  let number = 1;
  for (let r = 0; r < ROWS.length; r++) {
    for (let c = 0; c < COLS.length; c++) {
      if (r === 6 && (c === 2 || c === 3)) continue;
      const draughty = r >= 5 && (c <= 1 || c >= 4);
      const nearStage = r <= 1;
      tables.push({
        id: `T${String(number).padStart(2, '0')}`,
        number,
        label: `Table ${String(number).padStart(2, '0')}`,
        capacity: 10,
        zone: 'dining',
        position: { x: COLS[c], y: 0, z: ROWS[r] },
        shape: 'round',
        wheelchairAccessible: r >= 1 && r <= 4 && (c === 2 || c === 3),
        draughty,
        comfortable: !draughty,
        warmArea: r <= 3 && !draughty,
        nearStage,
        hearingAccessible: nearStage,
        visionAccessible: nearStage,
      });
      number++;
    }
  }
  return tables;
}

export const HICC_HALL3: Venue = {
  id: 'venue-hicc-hall-3',
  name: 'Hyderabad International Convention Centre (HICC)',
  hallName: 'Hall-3',
  city: 'Hyderabad',
  address: 'Hyderabad, Telangana, India',
  totalCapacity: 400,
  tableCount: 40,
  defaultTableCapacity: 10,
  accessibleTableCount: 8,
  dimensions: { width: 33, depth: 58, height: 8 },
  floorPlanFileName: 'HICC-Ground-Floor.pdf',
  environmentalNotes: [
    'AC vent areas are assumed draught zones and must be confirmed on site.',
  ],
  accessibilityFeatures: [
    'Wheelchair accessible tables follow the supplied Hall-3 row and column rules.',
  ],
  zones: [
    { id: 'hicc-stage', name: 'Stage', type: 'stage', description: 'Hall-3 stage platform', position: { x: 0, y: 0, z: -25.5 }, size: { width: 14, depth: 7 } },
    { id: 'hicc-dancefloor', name: 'Dancefloor', type: 'dancefloor', description: 'Dancefloor', position: { x: 0, y: 0, z: -19 }, size: { width: 12, depth: 5 } },
    { id: 'hicc-entry', name: 'Entry', type: 'entry', description: 'Hall entry', position: { x: 0, y: 0, z: 29 }, size: { width: 6, depth: 1 } },
    { id: 'hicc-buffet-west', name: 'Buffet', type: 'buffet', description: 'Buffet counter', position: { x: -9, y: 0, z: 19 }, size: { width: 6, depth: 2 } },
    { id: 'hicc-buffet-east', name: 'Buffet', type: 'buffet', description: 'Buffet counter', position: { x: 9, y: 0, z: 19 }, size: { width: 6, depth: 2 } },
    // AC vent positions and their draught effect are assumptions; confirm on site.
    { id: 'hicc-ac-west', name: 'AC vent (confirm on site)', type: 'ac_vent', description: 'Assumed draught zone; confirm vent location on site.', position: { x: -9.6, y: 6, z: 10 }, size: { width: 8, depth: 8 } },
    { id: 'hicc-ac-east', name: 'AC vent (confirm on site)', type: 'ac_vent', description: 'Assumed draught zone; confirm vent location on site.', position: { x: 9.6, y: 6, z: 10 }, size: { width: 8, depth: 8 } },
  ],
  tables: buildHall3Tables(),
};
