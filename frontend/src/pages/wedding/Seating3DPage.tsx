import React, { useMemo, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Accessibility,
  Clock,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Wind,
} from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { Venue3D } from '../../components/Venue3D';
import { ConstraintScorecard } from '../../components/seating/ConstraintScorecard';
import { LateRsvpModal } from '../../components/seating/LateRsvpModal';
import { DataSourcePill } from '../../components/DataSourcePill';
import { callBackendOptimizeStub } from '../../api/seatingApi';
import type { Wedding } from '../../types';

export function Seating3DPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const [searchParams] = useSearchParams();
  const {
    venues,
    guests,
    assignments,
    backendOnline,
    optimizerResult,
    publishWeddingSeating,
    pushToast,
  } = useAppState();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  const [selectedTableId, setSelectedTableId] = useState<string | null>(
    searchParams.get('table') || null
  );
  const [selectedGuestId, setSelectedGuestId] = useState<number | null>(null);
  const [queueTab, setQueueTab] = useState<'unseated' | 'pending' | 'conflicts'>('unseated');
  const [guestSearch, setGuestSearch] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [checkingStub, setCheckingStub] = useState(false);
  const [showLateRsvp, setShowLateRsvp] = useState(false);

  const selectedTable = selectedTableId
    ? venue.tables.find((t) => t.id === selectedTableId) ?? null
    : null;

  const isRealBackendData = guests.length > 0 && guests[0].source === 'backend';

  const unseatedGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guests.filter((g) => {
      if (g.rsvpStatus !== 'confirmed' || g.tableId !== null) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q)
      );
    });
  }, [guests, guestSearch]);

  const pendingGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guests.filter((g) => {
      if (g.rsvpStatus !== 'pending') return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q)
      );
    });
  }, [guests, guestSearch]);

  // Conflicts are populated ONLY from real optimizer diagnostics when available
  const conflictGuestIds = useMemo(() => {
    if (!optimizerResult) return new Set<number>();
    const ids = new Set<number>();
    (optimizerResult.excluded_guest_ids ?? []).forEach((id) => {
      if (typeof id === 'number') ids.add(id);
    });
    return ids;
  }, [optimizerResult]);

  const conflictGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return guests.filter((g) => {
      if (!conflictGuestIds.has(g.id)) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.familyId ?? '').toLowerCase().includes(q)
      );
    });
  }, [guests, conflictGuestIds, guestSearch]);

  const queueList =
    queueTab === 'unseated'
      ? unseatedGuests
      : queueTab === 'pending'
      ? pendingGuests
      : conflictGuests;

  const assignedAtSelected = useMemo(() => {
    if (!selectedTableId) return [];
    const tableAssignments = assignments.filter((a) => a.tableId === selectedTableId);
    const byId = new Map(guests.map((g) => [g.id, g]));
    return tableAssignments
      .map((a) => ({
        assignment: a,
        guest: byId.get(a.guestId) ?? null,
      }))
      .sort((a, b) => a.assignment.seatNumber - b.assignment.seatNumber);
  }, [assignments, guests, selectedTableId]);

  const handleCheckOptimizeEndpoint = async () => {
    setCheckingStub(true);
    try {
      if (!backendOnline) {
        setStatusNotice(
          'Backend API is offline. POST /optimize is currently a placeholder stub awaiting Person 2’s OR-Tools integration by Person 3.'
        );
        return;
      }
      const res = await callBackendOptimizeStub(false);
      setStatusNotice(
        `Backend /optimize status: "${res.message}" (${res.assignments.length} assignments returned — solver integration still pending).`
      );
      pushToast('Checked /optimize endpoint status');
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Could not reach POST /optimize endpoint.'
      );
    } finally {
      setCheckingStub(false);
    }
  };

  const handleGuestClick = (guestId: number, tableId: number | null) => {
    setSelectedGuestId(guestId);
    if (tableId !== null) {
      setSelectedTableId(`T${String(tableId).padStart(2, '0')}`);
    } else {
      setSelectedTableId(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <header className="sf-page-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 className="sf-page-title">
            3D <em>Seating</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.coupleNames} · {venue.name} ({venue.hallName}) ·{' '}
            {isRealBackendData ? 'Live guest records loaded' : 'Awaiting seeded backend records'}
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => setShowLateRsvp(true)}
          >
            <UserPlus size={14} />
            <span>Late RSVP</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => void handleCheckOptimizeEndpoint()}
            disabled={checkingStub}
          >
            <Clock size={14} />
            <span>Check optimizer status</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--accent sf-btn--sm"
            disabled
            title="Awaiting Person 3 integration of Person 2's OR-Tools optimizer into POST /optimize"
          >
            <Sparkles size={14} />
            <span>Generate seating (pending backend)</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--primary sf-btn--sm"
            disabled={!optimizerResult}
            title={
              optimizerResult
                ? 'Publish reviewed seating plan to the family portal'
                : 'Available once a real seating plan is returned by the backend'
            }
            onClick={() => publishWeddingSeating(wedding.id)}
          >
            <Send size={14} />
            <span>Publish</span>
          </button>
        </div>
      </header>

      {/* Honest integration status strip */}
      <div
        style={{
          marginBottom: 18,
          padding: '11px 16px',
          borderRadius: 12,
          background: 'var(--white)',
          border: '1px solid var(--border-strong)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          fontSize: 12.5,
          color: 'var(--text-muted)',
        }}
      >
        <span>
          <strong style={{ color: 'var(--plum)' }}>Integration status:</strong>{' '}
          {statusNotice ||
            'Awaiting Person 1’s Venue3D component and Person 3’s integration of Person 2’s OR-Tools optimizer into POST /optimize. Simulated seating preview has been removed.'}
        </span>
        {optimizerResult && (
          <span className="sf-badge sf-badge--burgundy">
            Run #{optimizerResult.optimization_run ?? '—'} · {optimizerResult.status}
          </span>
        )}
      </div>

      {/* Three-Panel Seating Workspace */}
      <div className="sf-seating-grid">
        {/* LEFT PANEL — Guest Queue */}
        <section className="sf-card sf-card--flush" aria-label="Guest queue">
          <div style={{ padding: '18px 18px 12px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 10 }}>Guest queue</h2>

            <div style={{ position: 'relative', marginBottom: 10 }}>
              <Search
                size={14}
                color="#9A8B8E"
                style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="sf-input"
                style={{ paddingLeft: 32, paddingBlock: 8, fontSize: 12.5 }}
                placeholder="Search guest or family..."
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
              />
            </div>

            <div className="sf-tabs" style={{ gap: 14 }}>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'unseated' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 12, padding: '7px 0' }}
                onClick={() => setQueueTab('unseated')}
              >
                Unseated ({unseatedGuests.length})
              </button>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'pending' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 12, padding: '7px 0' }}
                onClick={() => setQueueTab('pending')}
              >
                Pending ({pendingGuests.length})
              </button>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'conflicts' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 12, padding: '7px 0' }}
                onClick={() => setQueueTab('conflicts')}
              >
                Conflicts ({conflictGuests.length})
              </button>
            </div>
          </div>

          <div
            style={{
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              maxHeight: 540,
              overflowY: 'auto',
            }}
          >
            {queueTab === 'conflicts' && !optimizerResult ? (
              <div className="sf-empty" style={{ padding: '28px 12px', fontSize: 12.5 }}>
                Conflict alerts appear here once real diagnostics are returned by the optimizer.
              </div>
            ) : queueList.length === 0 ? (
              <div className="sf-empty" style={{ padding: '28px 12px', fontSize: 12.5 }}>
                {queueTab === 'unseated'
                  ? 'No unseated confirmed guests in the current list.'
                  : 'No pending RSVP guests match your search.'}
              </div>
            ) : (
              queueList.slice(0, 40).map((g) => {
                const isSelected = selectedGuestId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleGuestClick(g.id, g.tableId)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 11,
                      border: isSelected
                        ? '1.5px solid var(--burgundy)'
                        : '1px solid var(--border)',
                      background: isSelected ? '#FCF4E7' : 'var(--ivory)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                        {g.name}
                      </span>
                      <span className={`sf-badge sf-badge--${g.rsvpStatus}`}>
                        {g.rsvpStatus}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {g.familyId || 'No family ID'} · {g.dietary}
                      {g.accessibility !== 'none' ? ` · ${g.accessibility}` : ''}
                    </div>
                    {g.tableId !== null && (
                      <div style={{ fontSize: 11, color: 'var(--burgundy)', fontWeight: 600 }}>
                        Assigned: Table {g.tableId}
                        {g.seatNumber ? ` · Seat ${g.seatNumber}` : ''}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* CENTER PANEL — Venue3D Integration Slot */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Venue view">
          <div className="sf-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Venue3D
              venue={venue}
              assignments={assignments}
              selectedTableId={selectedTableId}
              onTableSelect={(tid) => setSelectedTableId(tid)}
            />

            {/* State Legend for Person 1's Venue3D component */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--border)',
                fontSize: 11.5,
                color: 'var(--text-muted)',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#E5CFA0' }} />
                  Available
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#D6A33D' }} />
                  Occupied
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#FF9015' }} />
                  Selected
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#781D3B' }} />
                  Accessible
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#A62626' }} />
                  Capacity alert
                </span>
              </div>
              <span>Legend reflects states supported by Venue3D</span>
            </div>
          </div>

          {/* Typed Optimizer Result Summary Slot */}
          <div className="sf-card" style={{ padding: '16px 20px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <h3 style={{ fontSize: 16, color: 'var(--plum)' }}>Optimization summary</h3>
              <span className="sf-badge sf-badge--neutral">
                {optimizerResult ? optimizerResult.status : 'Awaiting optimizer run'}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: 12,
                fontSize: 12,
              }}
            >
              <div>
                <div className="sf-subtle">Optimization run</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>
                  {optimizerResult?.optimization_run ?? '—'}
                </div>
              </div>
              <div>
                <div className="sf-subtle">Objective score</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>
                  {optimizerResult?.objective_score ?? '—'}
                </div>
              </div>
              <div>
                <div className="sf-subtle">Changes</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>
                  {optimizerResult ? optimizerResult.changes.length : '—'}
                </div>
              </div>
              <div>
                <div className="sf-subtle">Solver time</div>
                <div style={{ fontWeight: 700, marginTop: 2 }}>
                  {optimizerResult ? `${optimizerResult.wall_time_seconds.toFixed(2)}s` : '—'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL — Table Inspector & Grouped Constraint Scorecard */}
        <section
          className="sf-seating-inspector"
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          aria-label="Table inspector and constraints"
        >
          <div className="sf-card">
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 12 }}>
              Table inspector
            </h2>

            {selectedTable ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: 21, fontWeight: 700, color: 'var(--plum)' }}>
                      {selectedTable.label}
                    </div>
                    <div className="sf-muted" style={{ fontSize: 12 }}>
                      {selectedTable.zone} · ID {selectedTable.id}
                    </div>
                  </div>
                  <span className="sf-badge sf-badge--neutral">
                    {assignedAtSelected.length}/{selectedTable.capacity} seated
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedTable.wheelchairAccessible && (
                    <span className="sf-badge sf-badge--burgundy">
                      <Accessibility size={11} /> Wheelchair
                    </span>
                  )}
                  {selectedTable.comfortable && (
                    <span className="sf-badge sf-badge--gold">Comfort zone</span>
                  )}
                  {selectedTable.draughty && (
                    <span className="sf-badge sf-badge--orange">
                      <Wind size={11} /> Draught prone
                    </span>
                  )}
                </div>

                <div>
                  <div className="sf-eyebrow" style={{ marginBottom: 8 }}>
                    Assigned guests
                  </div>
                  {assignedAtSelected.length === 0 ? (
                    <div className="sf-muted" style={{ fontSize: 12.5 }}>
                      No backend seating assignments for this table yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {assignedAtSelected.map(({ assignment, guest }) => (
                        <div
                          key={`${assignment.guestId}-${assignment.seatNumber}`}
                          style={{
                            padding: '8px 10px',
                            borderRadius: 10,
                            background: 'var(--ivory)',
                            border: '1px solid var(--border)',
                            fontSize: 12.5,
                          }}
                        >
                          <strong>S{assignment.seatNumber}</strong> ·{' '}
                          {guest?.name || assignment.guestName || `Guest #${assignment.guestId}`}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="sf-empty" style={{ padding: '18px 8px', fontSize: 12.5 }}>
                Select a table inside the 3D venue (once connected) or choose a seated guest from
                the queue to inspect capacity, accessibility, comfort notes and assigned guests.
              </div>
            )}
          </div>

          <div className="sf-card">
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 12 }}>
              Constraint scorecard
            </h2>
            <ConstraintScorecard compact />
          </div>
        </section>
      </div>

      <LateRsvpModal open={showLateRsvp} onClose={() => setShowLateRsvp(false)} />
    </div>
  );
}
