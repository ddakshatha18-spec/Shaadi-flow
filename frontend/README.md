# ShaadiFlow Frontend

React + TypeScript + Vite frontend for **ShaadiFlow**, built cleanly inside `frontend/` without modifying any existing backend or teammate files.

## Quick start

```bash
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env` to point at your running FastAPI server:

```env
VITE_API_BASE_URL=http://localhost:8000
```

If the backend is offline (or `seating.db` is empty), the UI automatically displays clearly labelled **Sample preview** data so every screen can be reviewed independently.

## Existing backend endpoints used

- `GET /` — health check
- `GET /guests` — paginated raw-array listing with `skip`, `limit`, `rsvp_status`, `family_id`
- `GET /guests/{guest_id}` — guest details
- `PATCH /guests/{guest_id}` — `notes`, `checked_in`, `table_id`, `seat_number`, `rsvp_status`
- `POST /guests/{guest_id}/rsvp?status={status}` — query parameter contract (not JSON body)
- `POST /guests/{guest_id}/checkin` — check-in guest
- `GET /seating` — current seating assignments
- `GET /seating/stats` — aggregate stats
- `POST /optimize` — checked as a placeholder stub only (does not fabricate backend results)

## Temporary mock adapters (backend APIs pending)

- Authentication (Event manager & Hosting family login/register) — `src/services/authService.ts`
- Wedding CRUD, venue library CRUD, team management, family to-dos — `src/hooks/useAppState.tsx`
- Add single guest, walk-in guest & CSV import staging — `src/hooks/useAppState.tsx`
- Seating optimizer results & `add_rsvp` re-optimization — disabled/awaiting Person 3 backend integration of Person 2's OR-Tools solver (no fake simulated seating preview)

## Teammate's 3D Venue Integration Contract

Replace the placeholder inside `src/components/Venue3D/Venue3D.tsx` when ready. Keep this exact prop interface:

```tsx
<Venue3D
  venue={venueData}
  assignments={seatingAssignments}
  selectedTableId={selectedTableId}
  onTableSelect={handleTableSelect}
/>
```

- Coordinate system: **X / Z** floor plane, **Y** height.
- `assignments` entries: `{ guestId, tableId, seatNumber }`.
- Table IDs are unique and stable (e.g., `"T01"`–`"T40"`).
