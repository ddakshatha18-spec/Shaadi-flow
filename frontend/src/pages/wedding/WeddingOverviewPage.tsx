import React, { useMemo } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Lock, Upload } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { DataSourcePill } from '../../components/DataSourcePill';
import { evaluateSeatingPlan } from '../../services/planChecker';
import type { Wedding } from '../../types';

type StepState = 'done' | 'next' | 'blocked';

interface ChecklistStep {
  id: string;
  title: string;
  detail: string;
  state: StepState;
  actionLabel: string;
  to: string;
}

export function WeddingOverviewPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const { guests, assignments, venues, activities, dataSource, optimizerResult } = useAppState();
  const navigate = useNavigate();

  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];
  const base = `/planner/weddings/${wedding.id}`;
  const isDemoMode = dataSource === 'mock';

  const stats = useMemo(() => {
    const total = guests.length;
    const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
    const pending = guests.filter((g) => g.rsvpStatus === 'pending').length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;
    const seated = guests.filter((g) => g.tableId !== null).length;
    const unseated = Math.max(0, confirmed - seated);
    return { total, confirmed, pending, checkedIn, seated, unseated };
  }, [guests]);

  const { issues } = useMemo(
    () => evaluateSeatingPlan(venue, guests, assignments, isDemoMode, optimizerResult),
    [venue, guests, assignments, isDemoMode, optimizerResult]
  );

  // 6-step guided checklist computed strictly from real data
  const steps = useMemo<ChecklistStep[]>(() => {
    const hasGuests = stats.total > 0;
    const hasConfirmed = stats.confirmed > 0;
    const rsvpsMostlyIn = hasConfirmed && stats.pending <= Math.ceil(stats.total * 0.15);
    const hasVenue = Boolean(venue && venue.tables.length > 0);
    const arranged =
      assignments.length > 0 &&
      issues.filter((i) => i.ruleKey !== 'family_preferences').length === 0;
    const reviewed = arranged && (Boolean(optimizerResult) || wedding.seatingPublished);
    const published = wedding.seatingPublished && arranged;

    const raw: Array<Omit<ChecklistStep, 'state'>> = [
      {
        id: 'import',
        title: 'Import guests',
        detail: hasGuests ? `${stats.total} guests added` : 'Upload your guest list to begin',
        actionLabel: 'Open guests',
        to: `${base}/guests?import=1`,
      },
      {
        id: 'rsvps',
        title: 'Collect RSVPs',
        detail: hasGuests
          ? `${stats.confirmed} confirmed · ${stats.pending} pending`
          : 'Waiting for guest list',
        actionLabel: 'Review RSVPs',
        to: `${base}/guests`,
      },
      {
        id: 'venue',
        title: 'Set up venue',
        detail: hasVenue
          ? `${venue.hallName} · ${venue.tableCount} tables (${venue.totalCapacity} seats)`
          : 'Choose a venue layout',
        actionLabel: 'View venue',
        to: '/planner/venues',
      },
      {
        id: 'arrange',
        title: 'Auto-arrange seating',
        detail: arranged
          ? 'All seating rules satisfied'
          : `${issues.length} item(s) need attention · ${stats.unseated} unseated`,
        actionLabel: 'Auto-arrange seating',
        to: `${base}/seating`,
      },
      {
        id: 'review',
        title: 'Review seating',
        detail: reviewed
          ? 'Ready to share with the family'
          : 'Inspect tables & warm/accessible placements',
        actionLabel: 'Review plan',
        to: `${base}/seating`,
      },
      {
        id: 'publish',
        title: 'Publish to family',
        detail: published ? 'Shared with hosting family' : 'Final step before wedding day',
        actionLabel: 'Publish plan',
        to: `${base}/seating`,
      },
    ];

    const doneFlags = [hasGuests, rsvpsMostlyIn, hasVenue, arranged, reviewed, published];
    const firstOpenIdx = doneFlags.findIndex((f) => !f);

    return raw.map((item, idx) => ({
      ...item,
      state: doneFlags[idx]
        ? 'done'
        : idx === firstOpenIdx
        ? 'next'
        : 'blocked',
    }));
  }, [assignments.length, base, issues, optimizerResult, stats, venue, wedding.seatingPublished]);

  const nextStep = steps.find((s) => s.state === 'next') ?? steps[steps.length - 1];
  const completedSteps = steps.filter((s) => s.state === 'done').length;

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            {wedding.coupleNames.split('&')[0]} &amp;{' '}
            <em>{wedding.coupleNames.split('&')[1]?.trim() || ''}</em>
          </h1>
          <p className="sf-page-subtitle">
            {wedding.venueName}, {wedding.city} · {wedding.dateLabel} · {stats.total} guests
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--accent"
            onClick={() => navigate(nextStep.to)}
          >
            <span>Next step: {nextStep.actionLabel}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </header>

      {/* 4 consistent KPI cards derived from the same guest store */}
      <section className="sf-kpi-grid" style={{ marginBottom: 22 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Total guests</div>
          <div className="sf-kpi-value">{stats.total}</div>
          <div className="sf-kpi-meta">{stats.confirmed} confirmed</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Pending RSVP</div>
          <div className="sf-kpi-value">{stats.pending}</div>
          <div className="sf-kpi-meta">of {stats.total} invited</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Seated</div>
          <div className="sf-kpi-value">{stats.seated}</div>
          <div className="sf-kpi-meta">{stats.unseated} confirmed unseated</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Checked in</div>
          <div className="sf-kpi-value">{stats.checkedIn}</div>
          <div className="sf-kpi-meta">
            {stats.checkedIn === 0 ? `${wedding.daysUntil} days to go` : `of ${stats.confirmed} expected`}
          </div>
        </div>
      </section>

      {/* Guided 6-step checklist + Needs attention */}
      <div className="sf-grid-main-side" style={{ marginBottom: 22 }}>
        <div className="sf-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ fontSize: 22, color: 'var(--plum)' }}>Wedding checklist</h2>
              <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                {completedSteps} of {steps.length} steps complete
              </p>
            </div>
            <button
              type="button"
              className="sf-btn sf-btn--secondary sf-btn--sm"
              onClick={() => navigate(`${base}/guests?import=1`)}
            >
              <Upload size={14} /> Import CSV
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {steps.map((step) => {
              const isNext = step.state === 'next';
              const isDone = step.state === 'done';
              return (
                <div
                  key={step.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: isNext ? '#FDF4E3' : 'var(--ivory)',
                    border: isNext ? '1.5px solid var(--orange)' : '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    {isDone ? (
                      <CheckCircle2 size={18} color="#256B45" style={{ flexShrink: 0 }} />
                    ) : isNext ? (
                      <Circle size={18} color="#FF9015" strokeWidth={2.5} style={{ flexShrink: 0 }} />
                    ) : (
                      <Lock size={16} color="#9A8B8E" style={{ flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--plum)' }}>
                        {step.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {step.detail}
                      </div>
                    </div>
                  </div>

                  {isNext ? (
                    <button
                      type="button"
                      className="sf-btn sf-btn--primary sf-btn--sm"
                      onClick={() => navigate(step.to)}
                    >
                      {step.actionLabel}
                    </button>
                  ) : isDone ? (
                    <span className="sf-badge sf-badge--confirmed">Done</span>
                  ) : (
                    <span className="sf-badge sf-badge--neutral">Later</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="sf-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h2 style={{ fontSize: 20, color: 'var(--plum)' }}>Needs attention</h2>
              <span className={`sf-badge ${issues.length > 0 ? 'sf-badge--orange' : 'sf-badge--confirmed'}`}>
                {issues.length}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
              {issues.length === 0 ? (
                <div className="sf-muted" style={{ fontSize: 13 }}>
                  Everything looks clear right now.
                </div>
              ) : (
                issues.slice(0, 6).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="sf-alert-item"
                    style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                    onClick={() => navigate(`${base}/seating?table=${item.tableId}`)}
                  >
                    <div className="sf-alert-item__title">{item.title}</div>
                    <div className="sf-alert-item__detail">{item.detail}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="sf-card">
            <h2 style={{ fontSize: 19, color: 'var(--plum)', marginBottom: 10 }}>Recent activity</h2>
            {activities.slice(0, 4).map((act, idx) => (
              <div
                key={act.id}
                style={{
                  padding: '9px 0',
                  borderBottom: idx === 3 ? 'none' : '1px solid #F3EBDC',
                }}
              >
                <div style={{ fontSize: 12.5 }}>{act.text}</div>
                <div style={{ fontSize: 11, color: 'var(--text-subtle)', marginTop: 2 }}>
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
