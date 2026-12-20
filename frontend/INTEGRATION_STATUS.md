# ShaadiFlow Frontend — Integration Status

| Feature | Real endpoint or Mock | Owner | What is still missing |
|---|---|---|---|
| Guest listing & filtering | **Real** — `GET /guests` (raw array pagination) | Person 3 | Total count envelope / server-side search |
| Guest details | **Real** — `GET /guests/{guest_id}` | Person 3 | — |
| Guest notes / seat update / undo check-in | **Real** — `PATCH /guests/{guest_id}` | Person 3 | Editing profile fields (`name`, `email`, `accessibility`, `dietary`, `age_group`) |
| RSVP update (single & bulk confirm) | **Real** — `POST /guests/{guest_id}/rsvp?status=…` | Person 3 | Batch RSVP endpoint (currently called per guest) |
| Guest check-in (Greeter & list) | **Real** — `POST /guests/{guest_id}/checkin` | Person 3 | Undo endpoint (currently uses `PATCH` with `checked_in: false`) |
| Current seating view & stats | **Real** — `GET /seating`, `GET /seating/stats` | Person 3 | Seeded 400-guest `seating.db` (currently empty) |
| Auto-arrange seating | **Real** — `POST /optimize` (live mode) / **Mock** (`mockOptimizerService.ts` in Demo data mode only) | Person 2 + Person 3 | Optional `time_limit_seconds` field on `OptimizeRequest` |
| Late RSVP ("A family just RSVP'd") | **Real** — `POST /guests/late-rsvp` (sequential per member) / **Mock** in Demo data mode | Person 2 + Person 3 | Batch multi-member late-RSVP endpoint so a whole family is seated in one call |
| Guest separation (`must_separate`) | **Mock** (demo data only); live mode displays `Needs guest relationship data` | Person 2 + Person 3 | Relationship columns / table on backend `Guest` model |
| 3D Venue visualization | **Mock** (`VenueFloorPlan2D` rendered inside `Venue3D.tsx` placeholder) | Person 1 | Real interactive 3D `<Venue3D venue assignments selectedTableId onTableSelect />` component + confirmed `venueData` JSON shape |
| Venue & table CRUD / floor-plan upload | **Mock** (`INITIAL_VENUES` + React state) | Person 3 | Backend venue/table tables & endpoints with suitability fields |
| Wedding CRUD | **Mock** (`INITIAL_WEDDINGS` + React state) | Person 3 | Multi-wedding backend models & endpoints |
| CSV guest import | **Mock** (client-side mapping, validation & device staging) | Person 3 | Backend bulk guest import endpoint + `POST /guests` |
| Add single guest / walk-in guest | **Mock** (React state) | Person 3 | `POST /guests` endpoint |
| Team management | **Mock** (`INITIAL_TEAM` + React state) | Person 3 | Team member / RBAC endpoints |
| Authentication | **Real (frontend)** — Amazon Cognito OIDC (`oidc-client-ts` + `react-oidc-context`) + optional local demo preview | Person 3 | Backend JWT verification middleware & role enforcement |
| Caterer sheet, Table cards, Entrance chart, CSV export | **Real** client-side generation from loaded guest store | Person 4 | — |
| WhatsApp reminders & portal share | **Real** `wa.me` deep links | Person 4 | — |
