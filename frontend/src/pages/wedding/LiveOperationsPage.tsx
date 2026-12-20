import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Check, MessageCircle, Plus, QrCode, RefreshCw, Search, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { useDevMode } from '../../utils/devMode';
import { DataSourcePill } from '../../components/DataSourcePill';
import type { Guest, Wedding } from '../../types';

export function LiveOperationsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const isDev = useDevMode();
  const { guests, checkInGuest, addMockGuest, refreshFromBackend } = useAppState();

  const [mode, setMode] = useState<'greeter' | 'queue'>('greeter');
  const [greeterQuery, setGreeterQuery] = useState('');
  const [selectedGuest, setSelectedGuest] = useState<Guest | null>(null);
  const [tab, setTab] = useState<'pending' | 'checked_in' | 'unassigned'>('pending');
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInFamily, setWalkInFamily] = useState('WALK-IN');

  const confirmed = useMemo(() => guests.filter((g) => g.rsvpStatus === 'confirmed'), [guests]);
  const checkedInCount = confirmed.filter((g) => g.checkedIn).length;
  const yetToArrive = confirmed.filter((g) => !g.checkedIn).length;
  const unassigned = confirmed.filter((g) => g.tableId === null);

  const greeterMatches = useMemo(() => {
    const q = greeterQuery.trim().toLowerCase();
    if (!q) return [];
    return confirmed
      .filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          (g.familyId ?? '').toLowerCase().includes(q) ||
          String(g.id) === q
      )
      .slice(0, 8);
  }, [confirmed, greeterQuery]);

  const queueList = useMemo(() => {
    return confirmed.filter((g) => {
      if (tab === 'pending' && g.checkedIn) return false;
      if (tab === 'checked_in' && !g.checkedIn) return false;
      if (tab === 'unassigned' && g.tableId !== null) return false;
      return true;
    });
  }, [confirmed, tab]);

  const activeGuest = selectedGuest
    ? guests.find((g) => g.id === selectedGuest.id) ?? selectedGuest
    : null;

  const familyPortalShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Namaste! View guest updates and seating for ${wedding.coupleNames}'s wedding using wedding code ${wedding.code}: ${window.location.origin}/auth?role=family`
  )}`;

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Live <em>Operations</em>
          </h1>
          <p className="sf-page-subtitle">
            Wedding-day welcome desk for {wedding.coupleNames}
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill />
          <a
            href={familyPortalShareUrl}
            target="_blank"
            rel="noreferrer"
            className="sf-btn sf-btn--secondary sf-btn--sm"
          >
            <MessageCircle size={14} /> Share on WhatsApp
          </a>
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

      <section className="sf-kpi-grid" style={{ marginBottom: 20 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Checked in</div>
          <div className="sf-kpi-value">{checkedInCount}</div>
          <div className="sf-kpi-meta">of {confirmed.length} confirmed</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Yet to arrive</div>
          <div className="sf-kpi-value">{yetToArrive}</div>
          <div className="sf-kpi-meta">Expected today</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Seated</div>
          <div className="sf-kpi-value">{confirmed.length - unassigned.length}</div>
          <div className="sf-kpi-meta">Assigned to tables</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Unassigned</div>
          <div className="sf-kpi-value">{unassigned.length}</div>
          <div className="sf-kpi-meta">Need a seat</div>
        </div>
      </section>

      <div className="sf-segment" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className={`sf-segment__btn ${mode === 'greeter' ? 'sf-segment__btn--active' : ''}`}
          onClick={() => setMode('greeter')}
        >
          Greeter mode
        </button>
        <button
          type="button"
          className={`sf-segment__btn ${mode === 'queue' ? 'sf-segment__btn--active' : ''}`}
          onClick={() => setMode('queue')}
        >
          Full arrival list
        </button>
      </div>

      {mode === 'greeter' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 780 }}>
          <div className="sf-card" style={{ padding: 24 }}>
            <label className="sf-label" htmlFor="greeter-search" style={{ fontSize: 14, marginBottom: 10, display: 'block' }}>
              Search arriving guest
            </label>
            <div style={{ position: 'relative' }}>
              <Search
                size={20}
                color="#9A8B8E"
                style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                id="greeter-search"
                className="sf-input"
                style={{ paddingLeft: 48, paddingBlock: 16, fontSize: 18, borderRadius: 16 }}
                placeholder="Type guest name or family..."
                value={greeterQuery}
                onChange={(e) => {
                  setGreeterQuery(e.target.value);
                  setSelectedGuest(null);
                }}
              />
            </div>

            {greeterMatches.length > 0 && !activeGuest && (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {greeterMatches.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGuest(g)}
                    className="sf-alert-item"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      cursor: 'pointer',
                      minHeight: 54,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>{g.name}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        {g.familyId || g.category}
                      </div>
                    </div>
                    <span className="sf-badge sf-badge--burgundy">
                      {g.tableId ? `Table ${g.tableId}` : 'Unassigned'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeGuest && (
            <div
              className="sf-card"
              style={{
                padding: 32,
                textAlign: 'center',
                border: '2px solid var(--burgundy)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div className="sf-eyebrow">{activeGuest.familyId || activeGuest.category}</div>
              <h2 style={{ fontSize: 34, color: 'var(--plum)' }}>{activeGuest.name}</h2>
              <div
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 44,
                  fontWeight: 700,
                  color: 'var(--burgundy)',
                  margin: '4px 0',
                }}
              >
                {activeGuest.tableId
                  ? `Table ${activeGuest.tableId} · Seat ${activeGuest.seatNumber ?? 1}`
                  : 'Needs table assignment'}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                <span className="sf-badge sf-badge--neutral">{activeGuest.dietary}</span>
                {activeGuest.accessibility !== 'none' && (
                  <span className="sf-badge sf-badge--burgundy">{activeGuest.accessibility}</span>
                )}
              </div>

              <button
                type="button"
                className={`sf-btn sf-btn--lg ${activeGuest.checkedIn ? 'sf-btn--secondary' : 'sf-btn--accent'}`}
                style={{ marginTop: 12, minWidth: 220, minHeight: 52, fontSize: 16 }}
                onClick={() => void checkInGuest(activeGuest.id, !activeGuest.checkedIn)}
              >
                {activeGuest.checkedIn ? (
                  <>
                    <Check size={18} /> Checked in (Undo)
                  </>
                ) : (
                  'Check in guest'
                )}
              </button>
            </div>
          )}

          {isDev && (
            <div className="sf-card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <QrCode size={28} color="#781D3B" />
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                <strong>Dev mode (`?dev=1`):</strong> QR camera scanner placeholder slot.
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="sf-card sf-card--flush">
          <div style={{ padding: '14px 20px 0' }}>
            <div className="sf-tabs">
              <button type="button" className={`sf-tab ${tab === 'pending' ? 'sf-tab--active' : ''}`} onClick={() => setTab('pending')}>
                Yet to arrive ({yetToArrive})
              </button>
              <button type="button" className={`sf-tab ${tab === 'checked_in' ? 'sf-tab--active' : ''}`} onClick={() => setTab('checked_in')}>
                Checked in ({checkedInCount})
              </button>
              <button type="button" className={`sf-tab ${tab === 'unassigned' ? 'sf-tab--active' : ''}`} onClick={() => setTab('unassigned')}>
                Unassigned ({unassigned.length})
              </button>
            </div>
          </div>

          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Table</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {queueList.slice(0, 40).map((g) => (
                  <tr key={g.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{g.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{g.familyId || g.category}</div>
                    </td>
                    <td>{g.tableId ? `Table ${g.tableId} · S${g.seatNumber ?? 1}` : 'Unassigned'}</td>
                    <td>
                      <button
                        type="button"
                        className={`sf-btn sf-btn--sm ${g.checkedIn ? 'sf-btn--secondary' : 'sf-btn--primary'}`}
                        onClick={() => void checkInGuest(g.id, !g.checkedIn)}
                      >
                        {g.checkedIn ? 'Undo' : 'Check in'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showWalkIn && (
        <div className="sf-backdrop" onClick={() => setShowWalkIn(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <h2 className="sf-modal__title">Add walk-in guest</h2>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowWalkIn(false)}>
                <X size={18} />
              </button>
            </div>
            <form
              onSubmit={(e) => {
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
                  notes: 'Walk-in guest',
                });
                setWalkInName('');
                setShowWalkIn(false);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <input className="sf-input" required placeholder="Guest name" value={walkInName} onChange={(e) => setWalkInName(e.target.value)} />
              <input className="sf-input" placeholder="Family / group" value={walkInFamily} onChange={(e) => setWalkInFamily(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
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
