import React, { useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Accessibility,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { useDevMode } from '../../utils/devMode';
import { DataSourcePill } from '../../components/DataSourcePill';
import { evaluateSeatingPlan } from '../../services/planChecker';
import { downloadCsv } from '../../services/simulatorService';
import type {
  AccessibilityNeed,
  AgeGroup,
  DietaryPref,
  Guest,
  GuestCategory,
  RsvpStatus,
  Wedding,
} from '../../types';

type QuickFilter = 'pending' | 'unseated' | 'wheelchair' | 'senior' | 'jain_vegan' | 'attention';

interface CsvMapping {
  name: number;
  email: number;
  phone: number;
  familyId: number;
  rsvp: number;
  accessibility: number;
  dietary: number;
}

function formatFamilyLabel(familyId: string | null): string {
  if (!familyId) return 'Individual guests';
  const parts = familyId.split('-').filter((p) => !['BRD', 'GRM', 'FRD', 'COL', 'VIP'].includes(p) && !/^\d+$/.test(p));
  const raw = parts[0] || familyId;
  const titled = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  return `${titled} family`;
}

export function GuestsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const [searchParams] = useSearchParams();
  const isDev = useDevMode();

  const {
    guests,
    venues,
    assignments,
    dataSource,
    optimizerResult,
    updateGuestRsvp,
    bulkConfirmGuests,
    checkInGuest,
    updateGuestNotes,
    assignGuestTable,
    addMockGuest,
    importMockGuests,
    pushToast,
  } = useAppState();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  const { conflictGuestIds } = useMemo(
    () =>
      evaluateSeatingPlan(venue, guests, assignments, dataSource === 'mock', optimizerResult),
    [venue, guests, assignments, dataSource, optimizerResult]
  );

  const [query, setQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter | null>(null);
  const [groupByFamily, setGroupByFamily] = useState(true);
  const [expandedFamilies, setExpandedFamilies] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const [selectedGuestId, setSelectedGuestId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [tableDraft, setTableDraft] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(searchParams.get('import') === '1');

  // Add Guest form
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

  // Enhanced CSV import (template + column mapping + row-level validation)
  const [csvFileName, setCsvFileName] = useState('');
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRawRows, setCsvRawRows] = useState<string[][]>([]);
  const [csvMapping, setCsvMapping] = useState<CsvMapping>({
    name: 0,
    email: 1,
    phone: 2,
    familyId: 3,
    rsvp: 4,
    accessibility: 5,
    dietary: 6,
  });

  const selectedGuest = guests.find((g) => g.id === selectedGuestId) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests.filter((g) => {
      if (quickFilter === 'pending' && g.rsvpStatus !== 'pending') return false;
      if (quickFilter === 'unseated' && !(g.rsvpStatus === 'confirmed' && g.tableId === null)) return false;
      if (quickFilter === 'wheelchair' && g.accessibility !== 'wheelchair') return false;
      if (quickFilter === 'senior' && g.ageGroup !== 'senior') return false;
      if (quickFilter === 'jain_vegan' && !['jain', 'vegan'].includes(g.dietary)) return false;
      if (quickFilter === 'attention' && !conflictGuestIds.has(g.id)) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    });
  }, [guests, query, quickFilter, conflictGuestIds]);

  const familyGroups = useMemo(() => {
    const map = new Map<string, Guest[]>();
    filtered.forEach((g) => {
      const key = g.familyId || 'INDIVIDUAL';
      const list = map.get(key) ?? [];
      list.push(g);
      map.set(key, list);
    });
    return Array.from(map.entries()).map(([key, members]) => ({
      key,
      label: formatFamilyLabel(key === 'INDIVIDUAL' ? null : key),
      members,
    }));
  }, [filtered]);

  const toggleFamily = (key: string) => {
    setExpandedFamilies((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openDrawer = (guest: Guest) => {
    setSelectedGuestId(guest.id);
    setNoteDraft(guest.notes ?? '');
    setTableDraft(guest.tableId ? String(guest.tableId) : '');
  };

  const handleBulkConfirm = async () => {
    await bulkConfirmGuests(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const handleDownloadTemplate = () => {
    downloadCsv(
      'shaadiflow-guest-template.csv',
      ['name', 'email', 'phone', 'family_id', 'rsvp_status', 'accessibility', 'dietary'],
      [
        ['Sunita Kapoor', 'sunita@example.in', '+91 98111 22334', 'BRD-KAPOOR', 'confirmed', 'wheelchair', 'jain'],
        ['Rajesh Kapoor', 'rajesh@example.in', '+91 98111 22335', 'BRD-KAPOOR', 'pending', 'none', 'veg'],
      ]
    );
    pushToast('Downloaded CSV template');
  };

  const handleCsvFile = (file: File) => {
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        pushToast('CSV must contain a header row and at least one guest.', 'error');
        return;
      }
      const split = (line: string) =>
        line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const headers = split(lines[0]);
      const rows = lines.slice(1).map(split);
      setCsvHeaders(headers);
      setCsvRawRows(rows);
      const findIdx = (names: string[], fallback: number) => {
        const hit = headers.findIndex((h) => names.some((n) => h.toLowerCase().includes(n)));
        return hit >= 0 ? hit : Math.min(fallback, Math.max(0, headers.length - 1));
      };
      setCsvMapping({
        name: findIdx(['name'], 0),
        email: findIdx(['email', 'mail'], 1),
        phone: findIdx(['phone', 'mobile'], 2),
        familyId: findIdx(['family', 'group'], 3),
        rsvp: findIdx(['rsvp', 'status'], 4),
        accessibility: findIdx(['access', 'wheelchair'], 5),
        dietary: findIdx(['diet', 'food', 'meal'], 6),
      });
    };
    reader.readAsText(file);
  };

  const validatedCsv = useMemo(() => {
    const valid: Array<Omit<Guest, 'id' | 'createdAt' | 'source'>> = [];
    const errors: Array<{ row: number; reason: string }> = [];
    const seenEmails = new Set<string>();

    csvRawRows.forEach((cols, idx) => {
      const rowNum = idx + 2;
      const name = (cols[csvMapping.name] || '').trim();
      const email = (cols[csvMapping.email] || '').trim();
      if (!name) {
        errors.push({ row: rowNum, reason: 'Missing guest name' });
        return;
      }
      if (email && !email.includes('@')) {
        errors.push({ row: rowNum, reason: `Invalid email "${email}"` });
        return;
      }
      const safeEmail = email || `${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}.${rowNum}@import.in`;
      if (seenEmails.has(safeEmail.toLowerCase())) {
        errors.push({ row: rowNum, reason: `Duplicate email "${safeEmail}"` });
        return;
      }
      seenEmails.add(safeEmail.toLowerCase());

      const rsvpRaw = (cols[csvMapping.rsvp] || 'pending').toLowerCase();
      const rsvpStatus: RsvpStatus =
        rsvpRaw === 'confirmed' || rsvpRaw === 'declined' ? rsvpRaw : 'pending';
      const accRaw = (cols[csvMapping.accessibility] || 'none').toLowerCase();
      const accessibility: AccessibilityNeed =
        accRaw === 'wheelchair' || accRaw === 'hearing' || accRaw === 'vision' ? accRaw : 'none';
      const dietRaw = (cols[csvMapping.dietary] || 'veg').toLowerCase();
      const dietary: DietaryPref =
        dietRaw === 'veg' || dietRaw === 'non-veg' || dietRaw === 'jain' || dietRaw === 'vegan'
          ? dietRaw
          : 'veg';

      valid.push({
        name,
        email: safeEmail,
        phone: cols[csvMapping.phone] || null,
        familyId: cols[csvMapping.familyId] || 'IMPORTED',
        category: "Bride's family",
        ageGroup: 'adult',
        accessibility,
        comfortPref: 'any',
        dietary,
        rsvpStatus,
        checkedIn: false,
        tableId: null,
        seatNumber: null,
        notes: 'Staged from CSV import',
      });
    });

    return { valid, errors };
  }, [csvRawRows, csvMapping]);

  const whatsappRsvpUrl = useMemo(() => {
    const msg = `Namaste! Friendly reminder to please confirm your RSVP for ${wedding.coupleNames}'s wedding on ${wedding.dateLabel} at ${wedding.venueName}, ${wedding.city}.`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }, [wedding]);

  const chips: Array<{ id: QuickFilter; label: string; count: number }> = [
    { id: 'pending', label: 'Pending RSVP', count: guests.filter((g) => g.rsvpStatus === 'pending').length },
    { id: 'unseated', label: 'Unseated', count: guests.filter((g) => g.rsvpStatus === 'confirmed' && g.tableId === null).length },
    { id: 'wheelchair', label: 'Wheelchair', count: guests.filter((g) => g.accessibility === 'wheelchair').length },
    { id: 'senior', label: 'Senior', count: guests.filter((g) => g.ageGroup === 'senior').length },
    { id: 'jain_vegan', label: 'Jain / Vegan', count: guests.filter((g) => ['jain', 'vegan'].includes(g.dietary)).length },
    { id: 'attention', label: 'Needs attention', count: conflictGuestIds.size },
  ];

  const renderGuestRow = (g: Guest) => (
    <tr key={g.id} style={{ cursor: 'pointer' }} onClick={() => openDrawer(g)}>
      <td onClick={(e) => e.stopPropagation()} style={{ width: 40 }}>
        <input
          type="checkbox"
          aria-label={`Select ${g.name}`}
          checked={selectedIds.has(g.id)}
          onChange={() => toggleSelect(g.id)}
          style={{ width: 16, height: 16, accentColor: 'var(--burgundy)' }}
        />
      </td>
      <td>
        <div style={{ fontWeight: 600 }}>{g.name}</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {g.email}
          {isDev && g.source === 'mock' && (
            <span style={{ marginLeft: 6, fontSize: 10.5, color: '#B45C00' }}>• demo</span>
          )}
        </div>
      </td>
      <td>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {g.dietary !== 'none' && (
            <span className="sf-badge sf-badge--neutral">{g.dietary}</span>
          )}
          {g.ageGroup === 'senior' && <span className="sf-badge sf-badge--gold">Senior</span>}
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
          aria-label={`RSVP for ${g.name}`}
          style={{ padding: '5px 8px', fontSize: 12, minWidth: 112 }}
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
            Table {g.tableId}
            {g.seatNumber ? ` · S${g.seatNumber}` : ''}
          </span>
        ) : (
          <span className="sf-subtle">—</span>
        )}
      </td>
      <td onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`sf-btn sf-btn--sm ${g.checkedIn ? 'sf-btn--primary' : 'sf-btn--secondary'}`}
          onClick={() => void checkInGuest(g.id, !g.checkedIn)}
        >
          {g.checkedIn && <Check size={13} />}
          <span>{g.checkedIn ? 'Arrived' : 'Check in'}</span>
        </button>
      </td>
    </tr>
  );

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Guest <em>List</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.coupleNames} · {guests.length} guests across {familyGroups.length} families
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <a
            href={whatsappRsvpUrl}
            target="_blank"
            rel="noreferrer"
            className="sf-btn sf-btn--secondary sf-btn--sm"
          >
            <MessageCircle size={14} />
            <span>Share on WhatsApp</span>
          </a>
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => setShowImportModal(true)}
          >
            <Upload size={14} />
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

      {/* Search + Quick Filter Chips */}
      <div className="sf-card" style={{ marginBottom: 16, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search
              size={15}
              color="#9A8B8E"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              className="sf-input"
              style={{ paddingLeft: 36 }}
              placeholder="Search guest name, email or family..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button
            type="button"
            className={`sf-chip ${groupByFamily ? 'sf-chip--active' : ''}`}
            onClick={() => setGroupByFamily((v) => !v)}
          >
            Group by family
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {chips.map((c) => {
            const active = quickFilter === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`sf-chip ${active ? 'sf-chip--active' : ''}`}
                onClick={() => setQuickFilter(active ? null : c.id)}
              >
                <span>{c.label}</span>
                <span style={{ opacity: 0.78 }}>{c.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div
          style={{
            marginBottom: 14,
            padding: '10px 18px',
            borderRadius: 12,
            background: 'var(--plum)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            {selectedIds.size} guest{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="sf-btn sf-btn--accent sf-btn--sm" onClick={() => void handleBulkConfirm()}>
              Mark confirmed
            </button>
            <button type="button" className="sf-btn sf-btn--ghost-light sf-btn--sm" onClick={() => setSelectedIds(new Set())}>
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Family-Grouped View OR Flat View */}
      {filtered.length === 0 ? (
        <div className="sf-card sf-empty">
          No guests match these filters yet. Clear a filter or import your guest list.
        </div>
      ) : groupByFamily ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {familyGroups.slice(0, 40).map((group) => {
            const isOpen = expandedFamilies.has(group.key) || familyGroups.length <= 5;
            const confirmedInFam = group.members.filter((m) => m.rsvpStatus === 'confirmed').length;
            return (
              <div key={group.key} className="sf-card sf-card--flush">
                <button
                  type="button"
                  onClick={() => toggleFamily(group.key)}
                  style={{
                    width: '100%',
                    padding: '14px 20px',
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    textAlign: 'left',
                    minHeight: 52,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {isOpen ? <ChevronDown size={16} color="#781D3B" /> : <ChevronRight size={16} color="#76666A" />}
                    <span style={{ fontFamily: 'var(--font-serif)', fontSize: 17, fontWeight: 700, color: 'var(--plum)' }}>
                      {group.label} · {group.members.length}
                    </span>
                    <span className="sf-badge sf-badge--neutral">
                      {group.members[0]?.category}
                    </span>
                  </div>
                  <span className="sf-muted" style={{ fontSize: 12 }}>
                    {confirmedInFam}/{group.members.length} confirmed
                  </span>
                </button>

                {isOpen && (
                  <div className="sf-table-wrap" style={{ borderTop: '1px solid var(--border)' }}>
                    <table className="sf-table">
                      <thead>
                        <tr>
                          <th />
                          <th>Guest</th>
                          <th>Needs</th>
                          <th>RSVP</th>
                          <th>Table</th>
                          <th>Check-in</th>
                        </tr>
                      </thead>
                      <tbody>{group.members.map(renderGuestRow)}</tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="sf-card sf-card--flush">
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th />
                  <th>Guest</th>
                  <th>Needs</th>
                  <th>RSVP</th>
                  <th>Table</th>
                  <th>Check-in</th>
                </tr>
              </thead>
              <tbody>{filtered.slice(0, 60).map(renderGuestRow)}</tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guest Details Drawer */}
      {selectedGuest && (
        <div className="sf-drawer-backdrop" onClick={() => setSelectedGuestId(null)}>
          <div className="sf-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: 26, color: 'var(--plum)' }}>{selectedGuest.name}</h2>
                <div className="sf-muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {formatFamilyLabel(selectedGuest.familyId)} · {selectedGuest.category}
                </div>
              </div>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setSelectedGuestId(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="sf-card sf-card--warm" style={{ padding: 16, fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div><strong>Email:</strong> {selectedGuest.email}</div>
              <div><strong>Phone:</strong> {selectedGuest.phone || '—'}</div>
              <div><strong>Age group:</strong> {selectedGuest.ageGroup}</div>
              <div><strong>Accessibility:</strong> {selectedGuest.accessibility}</div>
              <div><strong>Dietary:</strong> {selectedGuest.dietary}</div>
            </div>

            <div className="sf-field">
              <label className="sf-label">Assigned table</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="sf-select" value={tableDraft} onChange={(e) => setTableDraft(e.target.value)}>
                  <option value="">Unassigned</option>
                  {venue.tables.map((t) => (
                    <option key={t.id} value={t.number}>
                      {t.label} — {t.zone}
                      {t.wheelchairAccessible ? ' (Accessible)' : ''}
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
              <label className="sf-label">Planner notes</label>
              <textarea
                className="sf-textarea"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Comfort notes, arrival times, family requests..."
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

      {/* Add Guest Modal */}
      {showAddModal && (
        <div className="sf-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <h2 className="sf-modal__title">Add guest</h2>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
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
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Full name</label>
                  <input className="sf-input" required value={newName} onChange={(e) => setNewName(e.target.value)} />
                </div>
                <div className="sf-field">
                  <label className="sf-label">Family name / code</label>
                  <input className="sf-input" value={newFamily} onChange={(e) => setNewFamily(e.target.value)} />
                </div>
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Email</label>
                  <input type="email" className="sf-input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
                </div>
                <div className="sf-field">
                  <label className="sf-label">Phone</label>
                  <input className="sf-input" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
                </div>
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label">Side / group</label>
                  <select className="sf-select" value={newCategory} onChange={(e) => setNewCategory(e.target.value as GuestCategory)}>
                    <option value="Bride's family">Bride&apos;s family</option>
                    <option value="Groom's family">Groom&apos;s family</option>
                    <option value="Friends">Friends</option>
                    <option value="Colleagues">Colleagues</option>
                    <option value="VIP guests">VIP guests</option>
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
                <select className="sf-select" value={newAge} onChange={(e) => setNewAge(e.target.value as AgeGroup)}>
                  <option value="adult">Adult</option>
                  <option value="senior">Senior</option>
                  <option value="child">Child</option>
                </select>
                <select className="sf-select" value={newAccess} onChange={(e) => setNewAccess(e.target.value as AccessibilityNeed)}>
                  <option value="none">No access need</option>
                  <option value="wheelchair">Wheelchair</option>
                  <option value="hearing">Hearing</option>
                  <option value="vision">Vision</option>
                </select>
                <select className="sf-select" value={newDietary} onChange={(e) => setNewDietary(e.target.value as DietaryPref)}>
                  <option value="veg">Veg</option>
                  <option value="jain">Jain</option>
                  <option value="non-veg">Non-veg</option>
                  <option value="vegan">Vegan</option>
                </select>
              </div>
              <input className="sf-input" placeholder="Special notes" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--primary">Add guest</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enhanced CSV Import Modal */}
      {showImportModal && (
        <div className="sf-backdrop" onClick={() => setShowImportModal(false)}>
          <div className="sf-modal sf-modal--lg" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Import guest list (CSV)</h2>
                <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Staged on this device until the backend import is ready.
                </p>
              </div>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowImportModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 10 }}>
              <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" onClick={handleDownloadTemplate}>
                <Download size={13} /> Download CSV template
              </button>
            </div>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                border: '2px dashed var(--border-strong)',
                borderRadius: 16,
                padding: '24px 18px',
                background: 'var(--ivory)',
                cursor: 'pointer',
              }}
            >
              <FileSpreadsheet size={28} color="#781D3B" />
              <span style={{ fontWeight: 600 }}>{csvFileName || 'Choose a CSV file'}</span>
              <input
                type="file"
                accept=".csv,text/csv"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleCsvFile(f);
                }}
              />
            </label>

            {csvHeaders.length > 0 && (
              <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--plum)' }}>
                  Step 2: Map columns
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
                  {(
                    [
                      ['name', 'Guest name'],
                      ['email', 'Email'],
                      ['phone', 'Phone'],
                      ['familyId', 'Family ID'],
                      ['rsvp', 'RSVP'],
                      ['accessibility', 'Accessibility'],
                      ['dietary', 'Dietary'],
                    ] as Array<[keyof CsvMapping, string]>
                  ).map(([key, label]) => (
                    <div className="sf-field" key={key}>
                      <label className="sf-label" style={{ fontSize: 11 }}>{label}</label>
                      <select
                        className="sf-select"
                        style={{ padding: '6px 8px', fontSize: 12 }}
                        value={csvMapping[key]}
                        onChange={(e) =>
                          setCsvMapping((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                        }
                      >
                        {csvHeaders.map((h, i) => (
                          <option key={i} value={i}>{h}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 12.5, display: 'flex', gap: 12 }}>
                  <span className="sf-badge sf-badge--confirmed">{validatedCsv.valid.length} valid</span>
                  {validatedCsv.errors.length > 0 && (
                    <span className="sf-badge sf-badge--declined">{validatedCsv.errors.length} errors</span>
                  )}
                </div>

                {validatedCsv.errors.length > 0 && (
                  <div className="sf-alert-item" style={{ background: '#FEF6F5', borderColor: '#EDCACA', maxHeight: 110, overflowY: 'auto' }}>
                    {validatedCsv.errors.map((err, i) => (
                      <div key={i} style={{ fontSize: 12 }}>
                        Row {err.row}: {err.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button
                type="button"
                className="sf-btn sf-btn--secondary"
                onClick={() => {
                  setCsvHeaders([]);
                  setCsvRawRows([]);
                  setCsvFileName('');
                  setShowImportModal(false);
                }}
              >
                Close
              </button>
              <button
                type="button"
                className="sf-btn sf-btn--primary"
                disabled={validatedCsv.valid.length === 0}
                onClick={() => {
                  importMockGuests(validatedCsv.valid);
                  setCsvHeaders([]);
                  setCsvRawRows([]);
                  setCsvFileName('');
                  setShowImportModal(false);
                }}
              >
                Stage {validatedCsv.valid.length || ''} guests
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
