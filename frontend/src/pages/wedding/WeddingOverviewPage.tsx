import React, { useMemo } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, Upload } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { Venue3D } from '../../components/Venue3D';
import { ConstraintScorecard } from '../../components/seating/ConstraintScorecard';
import { DataSourcePill } from '../../components/DataSourcePill';
import type { Wedding } from '../../types';

export function WeddingOverviewPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const { guests, assignments, venues, activities } = useAppState();
  const navigate = useNavigate();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];

  const stats = useMemo(() => {
    const total = guests.length;
    const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
    const pending = guests.filter((g) => g.rsvpStatus === 'pending').length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    const seated = guests.filter((g) => g.tableId !== null).length;
    const unassigned = Math.max(0, confirmed - seated);
    return { total, confirmed, pending, checkedIn, seated, unassigned };
  }, [guests]);

  const base = `/planner/weddings/${wedding.id}`;

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            {wedding.coupleNames.split('&')[0]} &amp;{' '}
            <em>{wedding.coupleNames.split('&')[1]?.trim() || ''}</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.venueName}, {wedding.city} · {wedding.dateLabel} · {wedding.guestCount} planned
            guests
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--accent"
            onClick={() => navigate(`${base}/guests?import=1`)}
          >
            <Upload size={15} />
            <span>Upload guest list</span>
          </button>
        </div>
      </header>

      {/* 4 KPI cards */}
      <section className="sf-kpi-grid" style={{ marginBottom: 22 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Total guests</div>
          <div className="sf-kpi-value">{stats.total}</div>
          <div className="sf-kpi-meta">Target {wedding.guestCount} invited</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">RSVP confirmed</div>
          <div className="sf-kpi-value">{stats.confirmed}</div>
          <div className="sf-kpi-meta">{stats.pending} pending</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Checked in</div>
          <div className="sf-kpi-value">{stats.checkedIn}</div>
          <div className="sf-kpi-meta">of {stats.confirmed} expected</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Seated</div>
          <div className="sf-kpi-value">{stats.seated}</div>
          <div className="sf-kpi-meta">{stats.unassigned} unassigned</div>
        </div>
      </section>

      {/* Venue placeholder + Constraint Scorecard */}
      <div className="sf-grid-main-side" style={{ marginBottom: 22 }}>
        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 style={{ fontSize: 22, color: 'var(--plum)' }}>
              Seating · {venue.hallName}
            </h2>
            <button
              type="button"
              className="sf-btn sf-btn--ghost sf-btn--sm"
              onClick={() => navigate(`${base}/seating`)}
            >
              Open 3D studio <ArrowRight size={14} />
            </button>
          </div>

          <Venue3D
            venue={venue}
            assignments={assignments}
            selectedTableId={null}
            onTableSelect={() => navigate(`${base}/seating`)}
            compact
            hint="Awaiting Person 1’s Venue3D component. Open the 3D Seating workspace to inspect queues, constraints and integration status."
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <span className="sf-muted" style={{ fontSize: 12.5 }}>
              {venue.name} · {venue.city}
            </span>
            <button
              type="button"
              className="sf-btn sf-btn--primary sf-btn--sm"
              onClick={() => navigate(`${base}/seating`)}
            >
              Open 3D Seating
            </button>
          </div>
        </div>

        <div className="sf-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 style={{ fontSize: 20, color: 'var(--plum)' }}>Constraint scorecard</h2>
            <span className="sf-badge sf-badge--neutral">Pending</span>
          </div>

          <ConstraintScorecard compact />
        </div>
      </div>

      {/* Recent guests + Recent activity */}
      <div className="sf-grid-main-side">
        <div className="sf-card sf-card--flush">
          <div
            style={{
              padding: '20px 24px 10px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <h2 style={{ fontSize: 20, color: 'var(--plum)' }}>Recent guests</h2>
            <button
              type="button"
              className="sf-btn sf-btn--ghost sf-btn--sm"
              onClick={() => navigate(`${base}/guests`)}
            >
              All guests <ArrowRight size={14} />
            </button>
          </div>

          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Group</th>
                  <th>RSVP</th>
                  <th>Table</th>
                </tr>
              </thead>
              <tbody>
                {guests.slice(0, 5).map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontWeight: 500 }}>{g.name}</td>
                    <td className="sf-muted">{g.category}</td>
                    <td>
                      <span className={`sf-badge sf-badge--${g.rsvpStatus}`}>
                        {g.rsvpStatus.charAt(0).toUpperCase() + g.rsvpStatus.slice(1)}
                      </span>
                    </td>
                    <td>{g.tableId ? g.tableId : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="sf-card">
          <h2 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 14 }}>Recent activity</h2>
          <div>
            {activities.slice(0, 5).map((act, idx) => (
              <div
                key={act.id}
                style={{
                  padding: '11px 0',
                  borderBottom: idx === 4 ? 'none' : '1px solid #F3EBDC',
                }}
              >
                <div style={{ fontSize: 13 }}>{act.text}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-subtle)', marginTop: 2 }}>
                  {act.timeAgo}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
