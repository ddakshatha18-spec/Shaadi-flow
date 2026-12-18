import React, { useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Accessibility,
  Check,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { DataSourcePill } from '../../components/DataSourcePill';
import type {
  AccessibilityNeed,
  AgeGroup,
  DietaryPref,
  Guest,
  GuestCategory,
  RsvpStatus,
  Wedding,
} from '../../types';

const CATEGORIES: Array<'all' | GuestCategory> = [
  'all',
  "Bride's family",
  "Groom's family",
  'Friends',
  'Colleagues',
  'VIP guests',
];

export function GuestsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const [searchParams] = useSearchParams();
  const {
    guests,
    venues,
    updateGuestRsvp,
    checkInGuest,
    updateGuestNotes,
    assignGuestTable,
    addMockGuest,
    importMockGuests,
    pushToast,
  } = useAppState();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  const [query, setQuery] = useState('');
  const [rsvpFilter, setRsvpFilter] = useState<'all' | RsvpStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GuestCategory>('all');
  const [familyFilter, setFamilyFilter] = useState('all');
  const [selectedGuestId, setSelectedGuestId] = useState<number | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(searchParams.get('import') === '1');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Draft note / table in drawer
  const selectedGuest = guests.find((g) => g.id === selectedGuestId) ?? null;
  const [noteDraft, setNoteDraft] = useState('');
  const [tableDraft, setTableDraft] = useState<string>('');

  // Add Guest modal state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newFamily, setNewFamily] = useState('BRD-NEW');
  const [newCategory, setNewCategory] = useState<GuestCategory>("Bride's family");
  const [newAge, setNewAge] = useState<AgeGroup>('adult');
  const [newAccess, setNewAccess] = useState<AccessibilityNeed>('none');
  const [newDietary, setNewDietary] = useState<DietaryPref>('veg');
  const [newRsvp, setNewRsvp] = useState<RsvpStatus>('confirmed');
  const [newNotes, setNewNotes] = useState('');

  // CSV preview state
  const [csvPreview, setCsvPreview] = useState<Array<Omit<Guest, 'id' | 'createdAt' | 'source'>>>([]);
  const [csvFileName, setCsvFileName] = useState('');

  const families = useMemo(() => {
    const set = new Set<string>();
    guests.forEach((g) => {
      if (g.familyId) set.add(g.familyId);
    });
    return ['all', ...Array.from(set).sort()];
  }, [guests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests.filter((g) => {
      if (rsvpFilter !== 'all' && g.rsvpStatus !== rsvpFilter) return false;
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (familyFilter !== 'all' && g.familyId !== familyFilter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q) ||
        (g.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [guests, query, rsvpFilter, categoryFilter, familyFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const openDrawer = (guest: Guest) => {
    setSelectedGuestId(guest.id);
    setNoteDraft(guest.notes ?? '');
    setTableDraft(guest.tableId ? String(guest.tableId) : '');
  };

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    addMockGuest({
      name: newName.trim(),
      email: newEmail.trim() || `${newName.toLowerCase().replace(/\s+/g, '.')}@example.in`,
      phone: newPhone.trim() || null,
      familyId: newFamily.trim() || null,
      category: newCategory,
      ageGroup: newAge,
      accessibility: newAccess,
      comfortPref: newAge === 'senior' ? 'front' : 'any',
      dietary: newDietary,
      rsvpStatus: newRsvp,
      checkedIn: false,
      tableId: null,
      seatNumber: null,
      notes: newNotes.trim() || null,
      prefersWarmArea: newAge === 'senior',
    });
    setShowAddModal(false);
    setNewName('');
    setNewEmail('');
    setNewPhone('');
    setNewNotes('');
  };

  const handleCsvFile = (file: File) => {
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        pushToast('CSV needs a header row and at least one guest row', 'error');
        return;
      }
      const rows: Array<Omit<Guest, 'id' | 'createdAt' | 'source'>> = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (!cols[0]) continue;
        const rsvpRaw = (cols[4] || 'pending').toLowerCase();
        const rsvpStatus: RsvpStatus =
          rsvpRaw === 'confirmed' || rsvpRaw === 'declined' ? rsvpRaw : 'pending';
        rows.push({
          name: cols[0],
          email: cols[1] || `${cols[0].toLowerCase().replace(/\s+/g, '.')}@import.in`,
          phone: cols[2] || null,
          familyId: cols[3] || 'IMP-FAM',
          category: "Bride's family",
          ageGroup: 'adult',
          accessibility: (cols[5]?.toLowerCase() === 'wheelchair' ? 'wheelchair' : 'none') as AccessibilityNeed,
          comfortPref: 'any',
          dietary: (['veg', 'non-veg', 'jain', 'vegan'].includes((cols[6] || '').toLowerCase())
            ? (cols[6] || 'veg').toLowerCase()
            : 'veg') as DietaryPref,
          rsvpStatus,
          checkedIn: false,
          tableId: null,
          seatNumber: null,
          notes: cols[7] || 'Imported via CSV preview',
        });
      }
      setCsvPreview(rows);
    };
    reader.readAsText(file);
  };

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Guest <em>List</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.coupleNames} · {guests.length} guests loaded · RSVP uses{' '}
            <code>POST /guests/:id/rsvp?status=…</code>
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--secondary"
            onClick={() => setShowImportModal(true)}
          >
            <Upload size={15} />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--accent"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={15} />
            <span>Add guest</span>
          </button>
        </div>
      </header>

      {/* Filters toolbar */}
      <div className="sf-card" style={{ marginBottom: 18, padding: '16px 20px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(220px, 1.8fr) repeat(3, minmax(140px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              color="#9A8B8E"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="sf-input"
              style={{ paddingLeft: 36 }}
              placeholder="Search name, email, family, notes..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="sf-select"
            value={rsvpFilter}
            onChange={(e) => {
              setRsvpFilter(e.target.value as 'all' | RsvpStatus);
              setPage(1);
            }}
          >
            <option value="all">All RSVPs</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="declined">Declined</option>
          </select>

          <select
            className="sf-select"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as 'all' | GuestCategory);
              setPage(1);
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All groups' : c}
              </option>
            ))}
          </select>

          <select
            className="sf-select"
            value={familyFilter}
            onChange={(e) => {
              setFamilyFilter(e.target.value);
              setPage(1);
            }}
          >
            {families.map((f) => (
              <option key={f} value={f}>
                {f === 'all' ? 'All families' : f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Guest table */}
      <div className="sf-card sf-card--flush">
        <div className="sf-table-wrap">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Guest</th>
                <th>Group / Family</th>
                <th>Requirements</th>
                <th>RSVP</th>
                <th>Table</th>
                <th>Check-in</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((g) => (
                <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => openDrawer(g)}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{g.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {g.email}
                      {g.source === 'mock' && (
                        <span style={{ marginLeft: 6, fontSize: 10.5, color: '#B45C00' }}>
                          • Preview
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{g.category}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                      {g.familyId || '—'}
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {g.dietary !== 'none' && (
                        <span className="sf-badge sf-badge--neutral">{g.dietary}</span>
                      )}
                      {g.ageGroup === 'senior' && (
                        <span className="sf-badge sf-badge--gold">Senior</span>
                      )}
                      {g.accessibility !== 'none' && (
                        <span className="sf-badge sf-badge--burgundy">
                          <Accessibility size={11} />
                          {g.accessibility}
                        </span>
                      )}
                    </div>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select
                      className="sf-select"
                      style={{ padding: '5px 8px', fontSize: 12, minWidth: 110 }}
                      value={g.rsvpStatus}
                      onChange={(e) => void updateGuestRsvp(g.id, e.target.value as RsvpStatus)}
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="pending">Pending</option>
                      <option value="declined">Declined</option>
                    </select>
                  </td>
                  <td>
                    {g.tableId ? (
                      <span className="sf-badge sf-badge--neutral">
                        T{String(g.tableId).padStart(2, '0')}
                        {g.seatNumber ? ` · S${g.seatNumber}` : ''}
                      </span>
                    ) : (
                      <span className="sf-subtle">—</span>
                    )}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`sf-btn sf-btn--sm ${
                        g.checkedIn ? 'sf-btn--primary' : 'sf-btn--secondary'
                      }`}
                      onClick={() => void checkInGuest(g.id, !g.checkedIn)}
                    >
                      {g.checkedIn && <Check size={13} />}
                      <span>{g.checkedIn ? 'Checked in' : 'Check in'}</span>
                    </button>
                  </td>
                </tr>
              ))}
              {paged.length === 0 && (
                <tr>
                  <td colSpan={6} className="sf-empty">
                    No guests match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12.5,
            color: 'var(--text-muted)',
          }}
        >
          <span>
            Showing {paged.length} of {filtered.length} matching guests
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="sf-btn sf-btn--secondary sf-btn--sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Prev
            </button>
            <span>
              Page {page} / {totalPages}
            </span>
            <button
              type="button"
              className="sf-btn sf-btn--secondary sf-btn--sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Guest Details Drawer */}
      {selectedGuest && (
        <div className="sf-drawer-backdrop" onClick={() => setSelectedGuestId(null)}>
          <div className="sf-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: 26, color: 'var(--plum)' }}>{selectedGuest.name}</h2>
                <div className="sf-muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {selectedGuest.category} · {selectedGuest.familyId || 'No family ID'}
                </div>
              </div>
              <button
                type="button"
                className="sf-btn sf-btn--ghost sf-btn--sm"
                onClick={() => setSelectedGuestId(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="sf-card sf-card--warm" style={{ padding: 16, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div><strong>Email:</strong> {selectedGuest.email}</div>
              <div><strong>Phone:</strong> {selectedGuest.phone || '—'}</div>
              <div><strong>Age group:</strong> {selectedGuest.ageGroup}</div>
              <div><strong>Accessibility:</strong> {selectedGuest.accessibility}</div>
              <div><strong>Dietary:</strong> {selectedGuest.dietary}</div>
              <div><strong>Comfort pref:</strong> {selectedGuest.comfortPref}</div>
            </div>

            <div className="sf-field">
              <label className="sf-label">Assign / change table (PATCH /guests/:id)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select
                  className="sf-select"
                  value={tableDraft}
                  onChange={(e) => setTableDraft(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {venue.tables.map((t) => (
                    <option key={t.id} value={t.number}>
                      {t.label} ({t.id}) — {t.zone}
                      {t.wheelchairAccessible ? ' · Accessible' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="sf-btn sf-btn--primary sf-btn--sm"
                  onClick={() =>
                    void assignGuestTable(
                      selectedGuest.id,
                      tableDraft ? Number(tableDraft) : null,
                      tableDraft ? selectedGuest.seatNumber ?? 1 : null
                    )
                  }
                >
                  Save
                </button>
              </div>
            </div>

            <div className="sf-field">
              <label className="sf-label">Planner notes (PATCH /guests/:id)</label>
              <textarea
                className="sf-textarea"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Special seating needs, elderly comfort, arrival timing..."
              />
              <button
                type="button"
                className="sf-btn sf-btn--secondary sf-btn--sm"
                style={{ alignSelf: 'flex-end', marginTop: 6 }}
                onClick={() => void updateGuestNotes(selectedGuest.id, noteDraft)}
              >
                Save notes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Guest Modal (Mock Adapter) */}
      {showAddModal && (
        <div className="sf-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Add guest</h2>
                <p className="sf-muted" style={{ fontSize: 12, marginTop: 4 }}>
                  Temporary mock adapter — existing FastAPI backend does not expose{' '}
                  <code>POST /guests</code> yet.
                </p>
              </div>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddGuest} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Full name</label>
                  <input className="sf-input" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Asha Kulkarni" />
                </div>
                <div className="sf-field">
                  <label className="sf-label">Family ID</label>
                  <input className="sf-input" value={newFamily} onChange={(e) => setNewFamily(e.target.value)} />
                </div>
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Email</label>
                  <input type="email" className="sf-input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="asha@example.in" />
                </div>
                <div className="sf-field">
                  <label className="sf-label">Phone</label>
                  <input className="sf-input" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+91 98xxx xxxxx" />
                </div>
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Category</label>
                  <select className="sf-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value as GuestCategory)}>
                    {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">RSVP</label>
                  <select className="sf-select" value={newRsvp} onChange={(e) => setNewRsvp(e.target.value as RsvpStatus)}>
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="declined">Declined</option>
                  </select>
                </div>
              </div>
              <div className="sf-grid-3" style={{ gap: 10 }}>
                <div className="sf-field">
                  <label className="sf-label">Age</label>
                  <select className="sf-select" value={newAge} onChange={(e) => setNewAge(e.target.value as AgeGroup)}>
                    <option value="adult">Adult</option>
                    <option value="senior">Senior</option>
                    <option value="child">Child</option>
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">Access</label>
                  <select className="sf-select" value={newAccess} onChange={(e) => setNewAccess(e.target.value as AccessibilityNeed)}>
                    <option value="none">None</option>
                    <option value="wheelchair">Wheelchair</option>
                    <option value="hearing">Hearing</option>
                    <option value="vision">Vision</option>
                  </select>
                </div>
                <div className="sf-field">
                  <label className="sf-label">Dietary</label>
                  <select className="sf-select" value={newDietary} onChange={(e) => setNewDietary(e.target.value as DietaryPref)}>
                    <option value="veg">Veg</option>
                    <option value="jain">Jain</option>
                    <option value="non-veg">Non-veg</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
              </div>
              <div className="sf-field">
                <label className="sf-label">Notes</label>
                <input className="sf-input" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Prefer warm area near family" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--primary">Add to preview</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal (Mock Adapter) */}
      {showImportModal && (
        <div className="sf-backdrop" onClick={() => setShowImportModal(false)}>
          <div className="sf-modal sf-modal--lg" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Import guest list (CSV)</h2>
                <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Temporary client-side import adapter — backend CSV import endpoint is pending.
                </p>
              </div>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowImportModal(false)}>
                <X size={18} />
              </button>
            </div>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                border: '2px dashed var(--border-strong)',
                borderRadius: 16,
                padding: '32px 20px',
                background: 'var(--ivory)',
                cursor: 'pointer',
              }}
            >
              <FileSpreadsheet size={30} color="#781D3B" />
              <div style={{ fontWeight: 600 }}>
                {csvFileName || 'Drop a CSV file here, or click to browse'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Expected columns: name, email, phone, family_id, rsvp_status, accessibility, dietary, notes
              </div>
              <input
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleCsvFile(file);
                }}
              />
            </label>

            {csvPreview.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                  Ready to stage {csvPreview.length} guests:
                </div>
                <div className="sf-card sf-card--flush" style={{ maxHeight: 200, overflowY: 'auto' }}>
                  <table className="sf-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Family</th>
                        <th>RSVP</th>
                        <th>Dietary</th>
                      </tr>
                    </thead>
                    <tbody>
                      {csvPreview.slice(0, 8).map((r, i) => (
                        <tr key={i}>
                          <td>{r.name}</td>
                          <td>{r.familyId}</td>
                          <td>{r.rsvpStatus}</td>
                          <td>{r.dietary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
              <button
                type="button"
                className="sf-btn sf-btn--secondary"
                onClick={() => {
                  setCsvPreview([]);
                  setCsvFileName('');
                  setShowImportModal(false);
                }}
              >
                Close
              </button>
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                disabled={csvPreview.length === 0}
                onClick={() => {
                  importMockGuests(csvPreview);
                  setCsvPreview([]);
                  setCsvFileName('');
                  setShowImportModal(false);
                }}
              >
                Stage {csvPreview.length || ''} guests in preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
