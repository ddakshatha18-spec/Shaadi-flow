import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, Plus, QrCode, RefreshCw, Search, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { DataSourcePill } from '../../components/DataSourcePill';
import type { Wedding } from '../../types';

export function LiveOperationsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const { guests, venues, assignments, checkInGuest, addMockGuest, refreshFromBackend } =
    useAppState();
  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  const [tab, setTab] = useState<'pending' | 'checked_in' | 'unassigned'>('pending');
  const [query, setQuery] = useState('');
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInFamily, setWalkInFamily] = useState('WALK-IN');
  const [qrInput, setQrInput] = useState('');

  const confirmed = useMemo(
    () => guests.filter((g) => g.rsvpStatus === 'confirmed'),
    [guests]
  );
  const checkedInCount = confirmed.filter((g) => g.checkedIn).length;
  const yetToArrive = confirmed.filter((g) => !g.checkedIn).length;
  const unassigned = confirmed.filter((g) => g.tableId === null);

  const displayList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return confirmed.filter((g) => {
      if (tab === 'pending' && g.checkedIn) return false;
      if (tab === 'checked_in' && !g.checkedIn) return false;
      if (tab === 'unassigned' && g.tableId !== null) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q) ||
        String(g.id) === q
      );
    });
  }, [confirmed, tab, query]);

  const handleQrSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = qrInput.trim().toLowerCase();
    if (!cleaned) return;
    const match = guests.find(
      (g) => String(g.id) === cleaned || g.name.toLowerCase().includes(cleaned)
    );
    if (match) {
      void checkInGuest(match.id, true);
      setQrInput('');
    }
  };

  const handleAddWalkIn = (e: React.FormEvent) => {
    e.preventDefault();
    addMockGuest({
      name: walkInName.trim(),
      email: `${walkInName.toLowerCase().replace(/\s+/g, '.')}@walkin.in`,
      phone: null,
      familyId: walkInFamily.trim() || 'WALK-IN',
      category: 'Friends',
      ageGroup: 'adult',
      accessibility: 'none',
      comfortPref: 'any',
      dietary: 'veg',
      rsvpStatus: 'confirmed',
      checkedIn: true,
      tableId: null,
      seatNumber: null,
      notes: 'Last-minute walk-in guest',
    });
    setWalkInName('');
    setShowWalkIn(false);
  };

  const occupiedTables = new Set(assignments.map((a) => a.tableId)).size;

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Live <em>Operations</em>
          </h1>
          <p className="sf-page-subtitle">
            Wedding-day arrival desk for {wedding.coupleNames} · Manual refresh / polling (no
            WebSocket yet).
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill />
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => void refreshFromBackend()}
          >
            <RefreshCw size={14} /> Refresh
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--accent sf-btn--sm"
            onClick={() => setShowWalkIn(true)}
          >
            <Plus size={14} /> Walk-in guest
          </button>
        </div>
      </header>

      <section className="sf-kpi-grid" style={{ marginBottom: 22 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Checked in</div>
          <div className="sf-kpi-value">{checkedInCount}</div>
          <div className="sf-kpi-meta">of {confirmed.length} confirmed</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Yet to arrive</div>
          <div className="sf-kpi-value">{yetToArrive}</div>
          <div className="sf-kpi-meta">Confirmed &amp; pending entry</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Tables active</div>
          <div className="sf-kpi-value">{occupiedTables}</div>
          <div className="sf-kpi-meta">of {venue.tableCount} ballroom tables</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Unassigned</div>
          <div className="sf-kpi-value">{unassigned.length}</div>
          <div className="sf-kpi-meta">Need immediate seat</div>
        </div>
      </section>

      <div className="sf-grid-main-side">
        <div className="sf-card sf-card--flush">
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <div className="sf-tabs" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`sf-tab ${tab === 'pending' ? 'sf-tab--active' : ''}`}
                onClick={() => setTab('pending')}
              >
                Yet to arrive ({yetToArrive})
              </button>
              <button
                type="button"
                className={`sf-tab ${tab === 'checked_in' ? 'sf-tab--active' : ''}`}
                onClick={() => setTab('checked_in')}
              >
                Checked in ({checkedInCount})
              </button>
              <button
                type="button"
                className={`sf-tab ${tab === 'unassigned' ? 'sf-tab--active' : ''}`}
                onClick={() => setTab('unassigned')}
              >
                Unassigned ({unassigned.length})
              </button>
            </div>

            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="#9A8B8E"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="sf-input"
                style={{ paddingLeft: 36 }}
                placeholder="Quick lookup by guest name, family ID or ID number..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Table</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayList.slice(0, 25).map((g) => (
                  <tr key={g.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{g.name}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {g.familyId || g.category}
                      </div>
                    </td>
                    <td>
                      {g.tableId ? (
                        <span className="sf-badge sf-badge--burgundy">
                          T{String(g.tableId).padStart(2, '0')}
                        </span>
                      ) : (
                        <span className="sf-badge sf-badge--orange">Unassigned</span>
                      )}
                    </td>
                    <td className="sf-muted" style={{ fontSize: 12 }}>
                      {g.notes || '—'}
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`sf-btn sf-btn--sm ${
                          g.checkedIn ? 'sf-btn--secondary' : 'sf-btn--primary'
                        }`}
                        onClick={() => void checkInGuest(g.id, !g.checkedIn)}
                      >
                        {g.checkedIn ? (
                          <>
                            <Check size={13} /> Undo
                          </>
                        ) : (
                          'Check in'
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
                {displayList.length === 0 && (
                  <tr>
                    <td colSpan={4} className="sf-empty">
                      No guests in this queue.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* QR Desk Placeholder */}
        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ fontSize: 21, color: 'var(--plum)' }}>QR Check-in Desk</h2>

          <div
            style={{
              border: '2px dashed var(--border-strong)',
              borderRadius: 16,
              padding: '32px 18px',
              background: 'var(--ivory)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 16,
                background: 'var(--plum)',
                color: 'var(--orange)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <QrCode size={34} />
            </div>
            <div style={{ fontWeight: 600, fontSize: 13.5 }}>Scanner placeholder</div>
            <p className="sf-muted" style={{ fontSize: 12, lineHeight: 1.5 }}>
              Camera QR scanning can connect here on event-day tablets. For now, enter a guest ID or
              name below to check in immediately.
            </p>
          </div>

          <form onSubmit={handleQrSubmit} style={{ display: 'flex', gap: 8 }}>
            <input
              className="sf-input"
              placeholder="Guest ID or name..."
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
            />
            <button type="submit" className="sf-btn sf-btn--primary sf-btn--sm">
              Go
            </button>
          </form>
        </div>
      </div>

      {showWalkIn && (
        <div className="sf-backdrop" onClick={() => setShowWalkIn(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <h2 className="sf-modal__title">Add last-minute guest</h2>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowWalkIn(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddWalkIn} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="sf-field">
                <label className="sf-label">Guest name</label>
                <input className="sf-input" required value={walkInName} onChange={(e) => setWalkInName(e.target.value)} placeholder="e.g. Rohan's cousin" />
              </div>
              <div className="sf-field">
                <label className="sf-label">Family / Group</label>
                <input className="sf-input" value={walkInFamily} onChange={(e) => setWalkInFamily(e.target.value)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowWalkIn(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--primary">Check in walk-in</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
