import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  Accessibility,
  Loader2,
  Search,
  Send,
  Sparkles,
  Undo2,
  UserMinus,
  UserPlus,
  Wind,
} from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { useDevMode } from '../../utils/devMode';
import { Venue3D } from '../../components/Venue3D';
import { ConstraintScorecard } from '../../components/seating/ConstraintScorecard';
import { LateRsvpModal } from '../../components/seating/LateRsvpModal';
import { DataSourcePill } from '../../components/DataSourcePill';
import { evaluateSeatingPlan } from '../../services/planChecker';
import type { Wedding } from '../../types';

export function Seating3DPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const [searchParams] = useSearchParams();
  const isDev = useDevMode();

  const {
    venues,
    guests,
    assignments,
    dataSource,
    optimizerResult,
    optimizing,
    movedTableIds,
    canUndoPlan,
    runOptimization,
    assignGuestTable,
    undoLastPlanChange,
    publishWeddingSeating,
  } = useAppState();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];
  const isDemoMode = dataSource === 'mock';

  const [selectedTableId, setSelectedTableId] = useState<string | null>(
    searchParams.get('table') || 'T14'
  );
  const [highlightedTableId, setHighlightedTableId] = useState<string | null>(null);
  const [selectedGuestId, setSelectedGuestId] = useState<number | null>(null);
  const [queueTab, setQueueTab] = useState<'unseated' | 'pending' | 'attention'>('attention');
  const [guestSearch, setGuestSearch] = useState('');
  const [showLateRsvp, setShowLateRsvp] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Live elapsed timer during auto-arrange
  useEffect(() => {
    if (!optimizing) {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [optimizing]);

  const { scorecard, conflictGuestIds } = useMemo(
    () => evaluateSeatingPlan(venue, guests, assignments, isDemoMode, optimizerResult),
    [venue, guests, assignments, isDemoMode, optimizerResult]
  );

  const selectedTable = selectedTableId
    ? venue.tables.find((t) => t.id === selectedTableId) ?? null
    : null;

  const matchesQuery = (g: (typeof guests)[number]) => {
    const q = guestSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      g.name.toLowerCase().includes(q) ||
      (g.familyId ?? '').toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q)
    );
  };

  const unseatedGuests = useMemo(
    () =>
      guests.filter(
        (g) => g.rsvpStatus === 'confirmed' && g.tableId === null && matchesQuery(g)
      ),
    [guests, guestSearch]
  );

  const pendingGuests = useMemo(
    () => guests.filter((g) => g.rsvpStatus === 'pending' && matchesQuery(g)),
    [guests, guestSearch]
  );

  const attentionGuests = useMemo(
    () => guests.filter((g) => conflictGuestIds.has(g.id) && matchesQuery(g)),
    [guests, conflictGuestIds, guestSearch]
  );

  const queueList =
    queueTab === 'unseated'
      ? unseatedGuests
      : queueTab === 'pending'
      ? pendingGuests
      : attentionGuests;

  const assignedAtSelected = useMemo(() => {
    if (!selectedTableId) return [];
    const byId = new Map(guests.map((g) => [g.id, g]));
    return assignments
      .filter((a) => a.tableId === selectedTableId)
      .map((a) => ({ assignment: a, guest: byId.get(a.guestId) ?? null }))
      .sort((a, b) => a.assignment.seatNumber - b.assignment.seatNumber);
  }, [assignments, guests, selectedTableId]);

  const handleGuestSelect = (guestId: number, tableId: number | null) => {
    setSelectedGuestId(guestId);
    if (tableId !== null) {
      const tid = `T${String(tableId).padStart(2, '0')}`;
      setSelectedTableId(tid);
      setHighlightedTableId(tid);
      window.setTimeout(() => setHighlightedTableId(null), 2600);
    }
  };

  const handleShowOnMap = (tableId: string) => {
    setSelectedTableId(tableId);
    setHighlightedTableId(tableId);
    window.setTimeout(() => setHighlightedTableId(null), 2600);
  };

  const hasFatalProblem =
    scorecard.some((s) => s.key !== 'family_preferences' && s.status === 'fail');
  const canPublish =
    assignments.length > 0 &&
    !hasFatalProblem &&
    (!optimizerResult ||
      optimizerResult.status === 'OPTIMAL' ||
      optimizerResult.status === 'FEASIBLE');

  const excludedCount =
    optimizerResult?.excluded_guest_ids?.length ??
    guests.filter((g) => g.rsvpStatus !== 'confirmed').length;

  const renderStatusBanner = () => {
    if (optimizing) {
      return (
        <div
          style={{
            marginBottom: 16,
            padding: '13px 18px',
            borderRadius: 12,
            background: '#FDF4E3',
            border: '1px solid #EBD1A0',
            color: '#5F410C',
            fontSize: 13.5,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Loader2 size={17} className="sf-spin" />
          <span>
            <strong>Finding a plan that works for everyone…</strong> ({elapsedSec}s elapsed)
          </span>
        </div>
      );
    }

    if (!optimizerResult) return null;

    if (optimizerResult.status === 'INFEASIBLE') {
      return (
        <div
          role="alert"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 12,
            background: 'var(--danger-bg)',
            border: '1px solid #E8B8B8',
            color: 'var(--danger)',
            fontSize: 13,
          }}
        >
          <strong>No seating plan satisfies all rules right now.</strong>{' '}
          {optimizerResult.diagnostics.join(' ') ||
            'Try increasing hall capacity or loosening a seating preference.'}
        </div>
      );
    }

    if (optimizerResult.status === 'INVALID') {
      return (
        <div
          role="alert"
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 12,
            background: 'var(--danger-bg)',
            border: '1px solid #E8B8B8',
            color: 'var(--danger)',
            fontSize: 13,
          }}
        >
          <strong>Some guest or table details need checking:</strong>{' '}
          {optimizerResult.diagnostics.join(' ') || 'Please review table capacities and guest fields.'}
        </div>
      );
    }

    if (optimizerResult.status === 'NO_CONFIRMED_GUESTS') {
      return (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 12,
            background: 'var(--warning-bg)',
            border: '1px solid #EBD1A0',
            color: '#6C4A10',
            fontSize: 13,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span>No confirmed guests are ready to seat yet. Confirm RSVPs first.</span>
          <Link to={`/planner/weddings/${wedding.id}/guests`} className="sf-btn sf-btn--secondary sf-btn--sm">
            Open Guests
          </Link>
        </div>
      );
    }

    return (
      <div
        style={{
          marginBottom: 16,
          padding: '12px 16px',
          borderRadius: 12,
          background: 'var(--success-bg)',
          border: '1px solid #B7DEC8',
          color: 'var(--success)',
          fontSize: 13,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <span>
          <strong>Plan ready!</strong> {optimizerResult.assignments.length} confirmed guests seated
          {optimizerResult.changes.length > 0
            ? ` · ${optimizerResult.changes.length} moved`
            : ''}
          {excludedCount > 0 ? ` · ${excludedCount} not seated yet (RSVP pending/declined)` : ''}
        </span>
        {canUndoPlan && (
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={undoLastPlanChange}
          >
            <Undo2 size={13} /> Undo
          </button>
        )}
      </div>
    );
  };

  return (
    <div>
      <header className="sf-page-header" style={{ marginBottom: 18 }}>
        <div>
          <h1 className="sf-page-title">
            Seating <em>Plan</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.coupleNames} · {venue.name} · {assignments.length} seated ·{' '}
            {unseatedGuests.length} unseated · {pendingGuests.length} pending RSVP
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => setShowLateRsvp(true)}
            disabled={optimizing}
          >
            <UserPlus size={14} />
            <span>A family just RSVP&apos;d</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--accent"
            disabled={optimizing}
            onClick={() => void runOptimization(venue, false)}
          >
            {optimizing ? <Loader2 size={15} className="sf-spin" /> : <Sparkles size={15} />}
            <span>{optimizing ? 'Arranging…' : 'Auto-arrange seating'}</span>
          </button>
          <button
            type="button"
            className="sf-btn sf-btn--primary sf-btn--sm"
            disabled={!canPublish}
            title={
              canPublish
                ? 'Share this seating plan with the hosting family'
                : 'Resolve items in Needs attention before publishing'
            }
            onClick={() => publishWeddingSeating(wedding.id)}
          >
            <Send size={14} />
            <span>{wedding.seatingPublished ? 'Published' : 'Publish to family'}</span>
          </button>
        </div>
      </header>

      {renderStatusBanner()}

      {/* Three-Panel Seating Workspace */}
      <div className="sf-seating-grid">
        {/* LEFT PANEL — Guest Queue */}
        <section className="sf-card sf-card--flush" aria-label="Guest queue">
          <div style={{ padding: '16px 16px 10px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 10 }}>Guests</h2>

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

            <div className="sf-tabs" style={{ gap: 12 }}>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'attention' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 11.5, padding: '7px 0' }}
                onClick={() => setQueueTab('attention')}
              >
                Needs attention ({attentionGuests.length})
              </button>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'unseated' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 11.5, padding: '7px 0' }}
                onClick={() => setQueueTab('unseated')}
              >
                Unseated ({unseatedGuests.length})
              </button>
              <button
                type="button"
                className={`sf-tab ${queueTab === 'pending' ? 'sf-tab--active' : ''}`}
                style={{ fontSize: 11.5, padding: '7px 0' }}
                onClick={() => setQueueTab('pending')}
              >
                Pending ({pendingGuests.length})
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
            {queueList.length === 0 ? (
              <div className="sf-empty" style={{ padding: '28px 12px', fontSize: 12.5 }}>
                {queueTab === 'attention'
                  ? 'No seating conflicts right now.'
                  : queueTab === 'unseated'
                  ? 'Every confirmed guest has a seat.'
                  : 'No pending RSVPs matching your search.'}
              </div>
            ) : (
              queueList.slice(0, 50).map((g) => {
                const isSelected = selectedGuestId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleGuestSelect(g.id, g.tableId)}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: 11,
                      minHeight: 44,
                      border: isSelected
                        ? '1.5px solid var(--burgundy)'
                        : '1px solid var(--border)',
                      background: isSelected ? '#FCF4E7' : 'var(--ivory)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{g.name}</span>
                      {g.tableId !== null ? (
                        <span className="sf-badge sf-badge--neutral">T{String(g.tableId).padStart(2, '0')}</span>
                      ) : (
                        <span className={`sf-badge sf-badge--${g.rsvpStatus}`}>
                          {g.rsvpStatus}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {g.familyId || g.category}
                      {g.accessibility !== 'none' ? ` · ${g.accessibility}` : ''}
                      {g.ageGroup === 'senior' ? ' · senior' : ''}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* CENTER PANEL — Venue */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Venue floor plan">
          <Venue3D
            venue={venue}
            assignments={assignments}
            selectedTableId={selectedTableId}
            onTableSelect={(tid) => setSelectedTableId(tid)}
            highlightedTableId={highlightedTableId}
            movedTableIds={movedTableIds}
          />

          {isDev && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--white)',
                border: '1px dashed var(--border-strong)',
                fontSize: 11.5,
                color: 'var(--text-muted)',
              }}
            >
              <strong>Dev mode (`?dev=1`):</strong> Rendering <code>VenueFloorPlan2D</code> inside{' '}
              <code>src/components/Venue3D/Venue3D.tsx</code> placeholder slot. Props contract:{' '}
              <code>{'<Venue3D venue assignments selectedTableId onTableSelect />'}</code>.
              {optimizerResult?.objective_score !== undefined &&
                ` · Objective score: ${optimizerResult?.objective_score ?? '—'}`}
            </div>
          )}
        </section>

        {/* RIGHT PANEL — Table Inspector & Seating Rules */}
        <section
          className="sf-seating-inspector"
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          aria-label="Table inspector and seating rules"
        >
          <div className="sf-card">
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 12 }}>
              Table details
            </h2>

            {selectedTable ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 700, color: 'var(--plum)' }}>
                      {selectedTable.label}
                    </div>
                    <div className="sf-muted" style={{ fontSize: 12 }}>
                      {selectedTable.zone}
                    </div>
                  </div>
                  <span
                    className={`sf-badge ${
                      assignedAtSelected.length > selectedTable.capacity
                        ? 'sf-badge--declined'
                        : assignedAtSelected.length === selectedTable.capacity
                        ? 'sf-badge--burgundy'
                        : 'sf-badge--confirmed'
                    }`}
                  >
                    {assignedAtSelected.length}/{selectedTable.capacity} seats
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedTable.wheelchairAccessible && (
                    <span className="sf-badge sf-badge--burgundy">
                      <Accessibility size={11} /> Wheelchair friendly
                    </span>
                  )}
                  {selectedTable.warmArea && (
                    <span className="sf-badge sf-badge--gold">Warm zone</span>
                  )}
                  {selectedTable.draughty && (
                    <span className="sf-badge sf-badge--orange">
                      <Wind size={11} /> Near AC vent
                    </span>
                  )}
                </div>

                <div>
                  <div className="sf-eyebrow" style={{ marginBottom: 8 }}>
                    Seated guests
                  </div>
                  {assignedAtSelected.length === 0 ? (
                    <div className="sf-muted" style={{ fontSize: 12.5 }}>
                      No guests assigned to this table yet.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 210, overflowY: 'auto' }}>
                      {assignedAtSelected.map(({ assignment, guest }) => (
                        <div
                          key={`${assignment.guestId}-${assignment.seatNumber}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            padding: '7px 10px',
                            borderRadius: 10,
                            background: 'var(--ivory)',
                            border: '1px solid var(--border)',
                            fontSize: 12.5,
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              S{assignment.seatNumber} · {guest?.name || assignment.guestName || `Guest ${assignment.guestId}`}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {guest?.dietary || '—'}
                              {guest?.accessibility && guest.accessibility !== 'none'
                                ? ` · ${guest.accessibility}`
                                : ''}
                            </div>
                          </div>
                          {guest && (
                            <button
                              type="button"
                              className="sf-btn sf-btn--ghost sf-btn--sm"
                              style={{ padding: 6, minHeight: 32 }}
                              title="Unassign guest"
                              aria-label={`Unassign ${guest.name}`}
                              onClick={() => void assignGuestTable(guest.id, null, null)}
                            >
                              <UserMinus size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="sf-empty" style={{ padding: '18px 8px', fontSize: 12.5 }}>
                Click any table on the floor plan to see who is seated there.
              </div>
            )}
          </div>

          <div className="sf-card">
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 12 }}>
              Seating rules
            </h2>
            <ConstraintScorecard
              items={scorecard}
              onShowOnMap={handleShowOnMap}
              compact
            />
          </div>
        </section>
      </div>

      <LateRsvpModal
        open={showLateRsvp}
        venue={venue}
        onClose={() => setShowLateRsvp(false)}
        onCompleted={(moved) => {
          if (moved[0]) handleShowOnMap(moved[0]);
        }}
      />
    </div>
  );
}
