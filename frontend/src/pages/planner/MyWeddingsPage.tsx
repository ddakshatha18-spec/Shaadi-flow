import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, MapPin, Plus, Users, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import type { Wedding } from '../../types';

export function MyWeddingsPage() {
  const { weddings, venues, addWedding, user } = useAppState();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);

  const [coupleNames, setCoupleNames] = useState('');
  const [venueId, setVenueId] = useState(venues[0]?.id || '');
  const [isoDate, setIsoDate] = useState('2027-02-14');
  const [guestCount, setGuestCount] = useState(300);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const venue = venues.find((v) => v.id === venueId) ?? venues[0];
    const dateObj = new Date(isoDate);
    const dateLabel = dateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
    const palette: Wedding['themeColor'][] = ['burgundy', 'gold', 'plum'];

    const created = addWedding({
      coupleNames: coupleNames.trim() || 'Diya & Siddharth',
      venueId: venue.id,
      venueName: venue.name,
      hallName: venue.hallName,
      city: venue.city,
      dateLabel,
      isoDate,
      guestCount: Number(guestCount) || 250,
      confirmedCount: 0,
      pendingCount: Number(guestCount) || 250,
      declinedCount: 0,
      seatedCount: 0,
      checkedInCount: 0,
      status: 'Planning',
      themeColor: palette[weddings.length % palette.length],
      plannerName: user?.name || 'Priya Sharma',
      companyName: user?.companyName || 'Utsav Weddings & Events',
      plannerEmail: user?.email || 'priya@utsavweddings.in',
      plannerPhone: user?.phone || '+91 98480 41290',
      seatingPublished: false,
    });

    setShowCreate(false);
    setCoupleNames('');
    navigate(`/planner/weddings/${created.id}`);
  };

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            My <em>Weddings</em>
          </h1>
          <p className="sf-page-subtitle">
            Open a wedding to manage its guests, 3D seating plan, live check-ins and exports.
          </p>
        </div>

        <button
          type="button"
          className="sf-btn sf-btn--accent"
          onClick={() => setShowCreate(true)}
        >
          <Plus size={16} />
          <span>New wedding</span>
        </button>
      </header>

      <div className="sf-grid-3">
        {weddings.map((wedding) => {
          const confirmedPct =
            wedding.guestCount > 0
              ? Math.round((wedding.confirmedCount / wedding.guestCount) * 100)
              : 0;
          return (
            <div
              key={wedding.id}
              className="sf-card sf-card--flush sf-card--interactive"
              style={{ display: 'flex', flexDirection: 'column' }}
            >
              <div
                className={`sf-wedding-card sf-wedding-card--${wedding.themeColor}`}
                style={{ borderRadius: 0, cursor: 'pointer', padding: '24px 24px 20px' }}
                onClick={() => navigate(`/planner/weddings/${wedding.id}`)}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 14,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      padding: '4px 10px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.16)',
                      color: '#FFFFFF',
                    }}
                  >
                    {wedding.status}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)' }}>
                    {wedding.code}
                  </span>
                </div>

                <div className="sf-wedding-card__title" style={{ fontSize: 24 }}>
                  {wedding.coupleNames}
                </div>
                <div className="sf-wedding-card__meta" style={{ marginTop: 4 }}>
                  {wedding.venueName}, {wedding.city}
                </div>
              </div>

              <div
                style={{
                  padding: '18px 24px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  flex: 1,
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}>
                    <CalendarDays size={15} color="#781D3B" />
                    <span>{wedding.dateLabel}</span>
                    <span className="sf-muted">({wedding.daysUntil} days away)</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}>
                    <MapPin size={15} color="#781D3B" />
                    <span>{wedding.hallName}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}>
                    <Users size={15} color="#781D3B" />
                    <span>
                      {wedding.guestCount} guests · {wedding.confirmedCount} confirmed
                    </span>
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      marginBottom: 6,
                    }}
                  >
                    <span>RSVP confirmation</span>
                    <span>{confirmedPct}%</span>
                  </div>
                  <div className="sf-progress sf-progress--light">
                    <div className="sf-progress__bar" style={{ width: `${confirmedPct}%` }} />
                  </div>
                </div>

                <button
                  type="button"
                  className="sf-btn sf-btn--primary sf-btn--block"
                  style={{ marginTop: 'auto' }}
                  onClick={() => navigate(`/planner/weddings/${wedding.id}`)}
                >
                  <span>Open workspace</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div className="sf-backdrop" onClick={() => setShowCreate(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Create new wedding</h2>
                <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Stored locally in preview state until wedding CRUD APIs are implemented.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="sf-btn sf-btn--ghost sf-btn--sm"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="sf-field">
                <label className="sf-label" htmlFor="wed-couple">
                  Couple&apos;s names
                </label>
                <input
                  id="wed-couple"
                  className="sf-input"
                  required
                  value={coupleNames}
                  onChange={(e) => setCoupleNames(e.target.value)}
                  placeholder="e.g. Vikram & Aditi"
                />
              </div>

              <div className="sf-field">
                <label className="sf-label" htmlFor="wed-venue">
                  Select saved venue
                </label>
                <select
                  id="wed-venue"
                  className="sf-select"
                  value={venueId}
                  onChange={(e) => setVenueId(e.target.value)}
                >
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} — {v.hallName}, {v.city} (cap {v.totalCapacity})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="wed-date">
                    Wedding date
                  </label>
                  <input
                    id="wed-date"
                    type="date"
                    className="sf-input"
                    required
                    value={isoDate}
                    onChange={(e) => setIsoDate(e.target.value)}
                  />
                </div>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="wed-count">
                    Expected guests
                  </label>
                  <input
                    id="wed-count"
                    type="number"
                    min={20}
                    max={2000}
                    className="sf-input"
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  className="sf-btn sf-btn--secondary"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="sf-btn sf-btn--primary">
                  Create wedding
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
