import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, MessageSquare, Plus, Search, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import type {
  AccessibilityNeed,
  AgeGroup,
  DietaryPref,
  GuestCategory,
  RsvpStatus,
  Wedding,
} from '../../types';

export function FamilyPortalPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const {
    guests,
    venues,
    assignments,
    familyTodos,
    toggleFamilyTodo,
    addMockGuest,
    getPublishedPlan,
    loadPublishedPlan,
    pushToast,
  } = useAppState();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  useEffect(() => {
    void loadPublishedPlan(wedding.code);
  }, [loadPublishedPlan, wedding.code]);

  const publishedPlan = getPublishedPlan(wedding.code);
  const isPublished = wedding.seatingPublished || Boolean(publishedPlan);
  const publishedAssignments = publishedPlan?.assignments ?? assignments;
  const publishedTableByGuestId = useMemo(() => {
    const map = new Map<number, string>();
    publishedAssignments.forEach((a) => map.set(a.guestId, a.tableId));
    return map;
  }, [publishedAssignments]);

  const [lookupQuery, setLookupQuery] = useState('');
  const [tableQuery, setTableQuery] = useState('');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showMsg, setShowMsg] = useState(false);
  const [msgText, setMsgText] = useState('');

  // Group published assignments by table for the family directory
  const publishedTables = useMemo(() => {
    const guestById = new Map(guests.map((g) => [g.id, g]));
    const venueTableById = new Map(venue.tables.map((t) => [t.id, t]));
    const grouped = new Map<
      string,
      Array<{ guestId: number; name: string; seatNumber: number; familyId?: string | null; accessibility?: string }>
    >();

    publishedAssignments.forEach((a) => {
      const g = guestById.get(a.guestId);
      const list = grouped.get(a.tableId) ?? [];
      list.push({
        guestId: a.guestId,
        name: a.guestName || g?.name || `Guest #${a.guestId}`,
        seatNumber: a.seatNumber,
        familyId: a.familyId ?? g?.familyId,
        accessibility: a.accessibility ?? g?.accessibility,
      });
      grouped.set(a.tableId, list);
    });

    const parseNum = (tid: string) => parseInt(tid.replace(/\D/g, ''), 10) || 0;
    const q = tableQuery.trim().toLowerCase();

    return Array.from(grouped.entries())
      .sort((a, b) => parseNum(a[0]) - parseNum(b[0]))
      .map(([tableId, members]) => {
        const meta = venueTableById.get(tableId);
        return {
          tableId,
          label: meta?.label || `Table ${parseNum(tableId) || tableId}`,
          zone: meta?.zone || '',
          capacity: meta?.capacity ?? 10,
          members: [...members].sort((x, y) => x.seatNumber - y.seatNumber),
        };
      })
      .filter((t) => {
        if (selectedTableId && t.tableId !== selectedTableId) return false;
        if (!q) return true;
        return (
          t.label.toLowerCase().includes(q) ||
          t.tableId.toLowerCase().includes(q) ||
          t.members.some(
            (m) =>
              m.name.toLowerCase().includes(q) ||
              (m.familyId ?? '').toLowerCase().includes(q)
          )
        );
      });
  }, [guests, publishedAssignments, selectedTableId, tableQuery, venue.tables]);

  // Add guest form
  const [gName, setGName] = useState('');
  const [gSide, setGSide] = useState<GuestCategory>("Groom's family");
  const [gRsvp, setGRsvp] = useState<RsvpStatus>('pending');
  const [gDiet, setGDiet] = useState<DietaryPref>('veg');
  const [gAge, setGAge] = useState<AgeGroup>('adult');
  const [gAccess, setGAccess] = useState<AccessibilityNeed>('none');
  const [gNotes, setGNotes] = useState('');

  const rsvpStats = useMemo(() => {
    const total = guests.length || 1;
    const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
    const pending = guests.filter((g) => g.rsvpStatus === 'pending').length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    const pct = Math.round((confirmed / total) * 100);
    return { total: guests.length, confirmed, pending, checkedIn, pct };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = lookupQuery.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
    );
  }, [guests, lookupQuery]);

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    addMockGuest({
      name: gName.trim(),
      email: `${gName.toLowerCase().replace(/\s+/g, '.')}@family.in`,
      phone: null,
      familyId: gSide === "Bride's family" ? 'BRD-FAMILY' : 'GRM-FAMILY',
      category: gSide,
      ageGroup: gAge,
      accessibility: gAccess,
      comfortPref: gAge === 'senior' ? 'front' : 'any',
      dietary: gDiet,
      rsvpStatus: gRsvp,
      checkedIn: false,
      tableId: null,
      seatNumber: null,
      notes: gNotes.trim() || 'Added by hosting family',
    });
    setGName('');
    setGNotes('');
    setShowAdd(false);
  };

  // Ring geometry
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - rsvpStats.pct / 100);

  return (
    <div>
      {/* Signature Family Hero Banner (matches reference image 2) */}
      <section className="sf-atmosphere" style={{ color: '#FFFFFF', padding: '44px 32px 48px' }}>
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 28,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ maxWidth: 640 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.78)',
                marginBottom: 12,
              }}
            >
              {wedding.venueName}, {wedding.city} · {wedding.dateLabel}
            </div>
            <h1
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 'clamp(36px, 5vw, 60px)',
                fontWeight: 700,
                lineHeight: 1.04,
                color: '#FFFFFF',
                marginBottom: 14,
              }}
            >
              {wedding.coupleNames},
              <br />
              <em style={{ fontStyle: 'italic', fontWeight: 500 }}>
                {wedding.daysUntil} days to go.
              </em>
            </h1>
            <p style={{ fontSize: 14.5, color: 'rgba(255,255,255,0.84)' }}>
              Your planner {wedding.plannerName.split(' ')[0]} is managing seating. You manage the
              guests.
            </p>
          </div>

          <div
            style={{
              width: 144,
              height: 144,
              borderRadius: '50%',
              background: 'var(--orange)',
              color: 'var(--plum)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 16px 40px rgba(38,13,22,0.32)',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 52,
                fontWeight: 700,
                lineHeight: 1,
              }}
            >
              {wedding.daysUntil}
            </span>
            <span style={{ fontSize: 13.5, fontWeight: 600, marginTop: 4 }}>days</span>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div style={{ maxWidth: 1180, margin: '0 auto', padding: '32px 28px 56px' }}>
        {/* Row 1: RSVP Progress / Your to-do / Your planner */}
        <div className="sf-grid-3" style={{ marginBottom: 22 }}>
          <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, color: 'var(--plum)', alignSelf: 'flex-start', marginBottom: 14 }}>
              RSVP progress
            </h2>
            <svg width="136" height="136" viewBox="0 0 136 136" aria-label={`RSVP confirmed ${rsvpStats.pct}%`}>
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="#EBE0CC"
                strokeWidth="12"
              />
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="#781D3B"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 68 68)"
                style={{ transition: 'stroke-dashoffset 500ms ease' }}
              />
              <text
                x="68"
                y="76"
                textAnchor="middle"
                style={{
                  fontFamily: 'Playfair Display, serif',
                  fontSize: '28px',
                  fontWeight: 700,
                  fill: '#781D3B',
                }}
              >
                {rsvpStats.pct}%
              </text>
            </svg>
            <div className="sf-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
              {rsvpStats.confirmed} of {rsvpStats.total} replied · {rsvpStats.pending} pending
            </div>
          </div>

          <div className="sf-card">
            <h2 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 14 }}>Your to-do</h2>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {familyTodos.map((todo, idx) => (
                <button
                  key={todo.id}
                  type="button"
                  onClick={() => toggleFamilyTodo(todo.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 0',
                    border: 'none',
                    borderBottom: idx === familyTodos.length - 1 ? 'none' : '1px solid #F3EBDC',
                    background: 'none',
                    textAlign: 'left',
                    fontSize: 13.5,
                    color: todo.completed ? 'var(--text-muted)' : 'var(--text)',
                    textDecoration: todo.completed ? 'line-through' : 'none',
                  }}
                >
                  <span
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: 5,
                      background: todo.completed ? 'var(--gold-deep)' : 'transparent',
                      border: todo.completed ? '1.5px solid var(--gold-deep)' : '1.5px solid var(--gold)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: '#FFFFFF',
                    }}
                  >
                    {todo.completed && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span>{todo.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sf-card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h2 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 12 }}>Your planner</h2>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 700, color: 'var(--plum)' }}>
              {wedding.plannerName}
            </div>
            <div className="sf-muted" style={{ fontSize: 13, marginTop: 2 }}>
              {wedding.companyName}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 10 }}>
              {wedding.plannerEmail}
              <br />
              {wedding.plannerPhone}
            </div>
            <button
              type="button"
              className="sf-btn sf-btn--primary sf-btn--block"
              style={{ marginTop: 'auto' }}
              onClick={() => setShowMsg(true)}
            >
              <MessageSquare size={15} />
              <span>Message {wedding.plannerName.split(' ')[0]}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Guests Lookup */}
        <div className="sf-card">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <div>
                <h2 style={{ fontSize: 21, color: 'var(--plum)' }}>Guests</h2>
                <p className="sf-muted" style={{ fontSize: 12, marginTop: 2 }}>
                  Wedding-day arrivals: {rsvpStats.checkedIn} of {rsvpStats.confirmed} checked in
                </p>
              </div>
              <button type="button" className="sf-btn sf-btn--accent sf-btn--sm" onClick={() => setShowAdd(true)}>
                <Plus size={14} /> Add guest
              </button>
            </div>

            <div style={{ position: 'relative', marginBottom: 12 }}>
              <Search
                size={14}
                color="#9A8B8E"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="sf-input"
                style={{ paddingLeft: 34, fontSize: 13 }}
                placeholder="Look up a guest or find their table..."
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
              />
            </div>

            <div className="sf-table-wrap">
              <table className="sf-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Side</th>
                    <th>RSVP</th>
                    <th>Table</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredGuests.slice(0, 8).map((g) => (
                    <tr key={g.id}>
                      <td style={{ fontWeight: 500 }}>{g.name}</td>
                      <td className="sf-muted">
                        {g.category === "Bride's family"
                          ? 'Bride'
                          : g.category === "Groom's family"
                          ? 'Groom'
                          : g.category}
                      </td>
                      <td>
                        <span className={`sf-badge sf-badge--${g.rsvpStatus}`}>
                          {g.rsvpStatus}
                        </span>
                      </td>
                      <td>
                        {isPublished
                          ? publishedTableByGuestId.get(g.id) || (g.tableId ? `Table ${g.tableId}` : '—')
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        {/* Row 3: Table-by-table published seating directory */}
        {isPublished ? (
          <div className="sf-card" style={{ marginTop: 22 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 16,
              }}
            >
              <div>
                <h2 style={{ fontSize: 22, color: 'var(--plum)' }}>Who is seated where</h2>
                <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                  {publishedAssignments.length} guests assigned across tables
                  {selectedTableId ? ` · Filtered to ${selectedTableId}` : ''}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {selectedTableId && (
                  <button
                    type="button"
                    className="sf-btn sf-btn--secondary sf-btn--sm"
                    onClick={() => setSelectedTableId(null)}
                  >
                    Show all tables
                  </button>
                )}
                <div style={{ position: 'relative', minWidth: 220 }}>
                  <Search
                    size={14}
                    color="#9A8B8E"
                    style={{
                      position: 'absolute',
                      left: 11,
                      top: '50%',
                      transform: 'translateY(-50%)',
                    }}
                  />
                  <input
                    className="sf-input"
                    style={{ paddingLeft: 32, paddingBlock: 7, fontSize: 12.5 }}
                    placeholder="Filter by table or guest..."
                    value={tableQuery}
                    onChange={(e) => setTableQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {publishedTables.length === 0 ? (
              <div className="sf-empty" style={{ padding: '24px 12px', fontSize: 13 }}>
                No tables match your filter.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: 14,
                }}
              >
                {publishedTables.map((tbl) => (
                  <div
                    key={tbl.tableId}
                    onClick={() =>
                      setSelectedTableId((curr) => (curr === tbl.tableId ? null : tbl.tableId))
                    }
                    style={{
                      background:
                        selectedTableId === tbl.tableId ? '#FDF4E3' : 'var(--ivory)',
                      border:
                        selectedTableId === tbl.tableId
                          ? '1.5px solid var(--orange)'
                          : '1px solid var(--border)',
                      borderRadius: 14,
                      padding: '14px 16px',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingBottom: 8,
                        borderBottom: '1px solid var(--border-strong)',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontFamily: 'var(--font-serif)',
                            fontSize: 17,
                            fontWeight: 700,
                            color: 'var(--burgundy)',
                          }}
                        >
                          {tbl.label}
                        </div>
                        {tbl.zone && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {tbl.zone}
                          </div>
                        )}
                      </div>
                      <span className="sf-badge sf-badge--neutral">
                        {tbl.members.length}/{tbl.capacity}
                      </span>
                    </div>

                    <ul
                      style={{
                        listStyle: 'none',
                        margin: 0,
                        padding: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                        fontSize: 12.5,
                      }}
                    >
                      {tbl.members.map((m) => (
                        <li
                          key={`${tbl.tableId}-${m.guestId}-${m.seatNumber}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span>
                            <strong style={{ color: 'var(--plum)', fontSize: 11.5 }}>
                              S{m.seatNumber}
                            </strong>{' '}
                            {m.name}
                          </span>
                          {m.accessibility && m.accessibility !== 'none' && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 600,
                                color: 'var(--burgundy)',
                              }}
                            >
                              {m.accessibility}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="sf-card" style={{ marginTop: 22 }}>
            <h2 style={{ fontSize: 21, color: 'var(--plum)', marginBottom: 10 }}>Seating chart</h2>
            <div className="sf-empty" style={{ padding: '30px 16px', background: 'var(--ivory)', borderRadius: 14 }}>
              Your planner has not published the seating chart yet. Once published, every table and
              guest assignment will appear here.
            </div>
          </div>
        )}
      </div>

      {/* Add Guest Modal */}
      {showAdd && (
        <div className="sf-backdrop" onClick={() => setShowAdd(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Add a guest</h2>
                <p className="sf-muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Shared with {wedding.plannerName.split(' ')[0]} (local preview mode).
                </p>
              </div>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowAdd(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddGuest} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="sf-field">
                <label className="sf-label">Full name</label>
                <input className="sf-input" required value={gName} onChange={(e) => setGName(e.target.value)} placeholder="e.g. Sanjay Mehra" />
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Side / group</label>
                  <select className="sf-select" value={gSide} onChange={(e) => setGSide(e.target.value as GuestCategory)}>
                    <option value="Groom's family">Groom&apos;s family</option>
                    <option value="Bride's family">Bride&apos;s family</option>
                    <option value="Friends">Friends</option>
                    <option value="Colleagues">Colleagues</option>
                    <option value="VIP guests">VIP guests</option>
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">RSVP</label>
                  <select className="sf-select" value={gRsvp} onChange={(e) => setGRsvp(e.target.value as RsvpStatus)}>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>
              </div>
              <div className="sf-grid-3" style={{ gap: 10 }}>
                <div className="sf-field">
                  <label className="sf-label">Dietary</label>
                  <select className="sf-select" value={gDiet} onChange={(e) => setGDiet(e.target.value as DietaryPref)}>
                    <option value="veg">Veg</option>
                    <option value="jain">Jain</option>
                    <option value="non-veg">Non-veg</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">Age</label>
                  <select className="sf-select" value={gAge} onChange={(e) => setGAge(e.target.value as AgeGroup)}>
                    <option value="adult">Adult</option>
                    <option value="senior">Senior</option>
                    <option value="child">Child</option>
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">Accessibility</label>
                  <select className="sf-select" value={gAccess} onChange={(e) => setGAccess(e.target.value as AccessibilityNeed)}>
                    <option value="none">None</option>
                    <option value="wheelchair">Wheelchair</option>
                    <option value="hearing">Hearing</option>
                    <option value="vision">Vision</option>
                  </select>
                </div>
              </div>
              <div className="sf-field">
                <label className="sf-label">Special seating requirements</label>
                <input className="sf-input" value={gNotes} onChange={(e) => setGNotes(e.target.value)} placeholder="Warm area, near grandparents, avoid AC vents..." />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--accent">Submit guest</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Message Planner Modal */}
      {showMsg && (
        <div className="sf-backdrop" onClick={() => setShowMsg(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <h2 className="sf-modal__title">Message {wedding.plannerName.split(' ')[0]}</h2>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowMsg(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                pushToast(`Note sent to ${wedding.plannerName} (demo preview)`);
                setMsgText('');
                setShowMsg(false);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <textarea
                className="sf-textarea"
                required
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Share a dietary update, arrival note, or seating request..."
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowMsg(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--primary">Send message</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
