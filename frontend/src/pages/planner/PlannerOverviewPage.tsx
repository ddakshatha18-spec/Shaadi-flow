import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2, Plus } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { DataSourcePill } from '../../components/DataSourcePill';
import { getFriendlyDisplayName } from '../../utils/devMode';
import { evaluateSeatingPlan } from '../../services/planChecker';

export function PlannerOverviewPage() {
  const { user, weddings, venues, guests, assignments, activities, dataSource, optimizerResult } =
    useAppState();
  const navigate = useNavigate();

  const firstName = getFriendlyDisplayName(user?.name, user?.companyName);
  const totalGuestsAcrossWeddings = weddings.reduce((acc, w) => acc + w.guestCount, 0);
  const activeCount = weddings.filter((w) => w.status === 'Active' || w.status === 'Published' || w.status === 'Finalizing').length;
  const upcomingSorted = [...weddings].sort((a, b) => a.daysUntil - b.daysUntil);

  const primaryWedding = weddings[0];
  const primaryVenue = venues.find((v) => v.id === primaryWedding.venueId) ?? venues[0];
  const { issues } = useMemo(
    () =>
      evaluateSeatingPlan(
        primaryVenue,
        guests,
        assignments,
        dataSource === 'mock',
        optimizerResult
      ),
    [primaryVenue, guests, assignments, dataSource, optimizerResult]
  );

  const pendingTasks = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; target: string }> = [];
    if (issues.length > 0) {
      const cap = issues.find((i) => i.ruleKey === 'capacity');
      items.push({
        id: 'task-seating',
        title: cap ? cap.title : `${issues.length} seating rule(s) need attention`,
        detail: `${primaryWedding.coupleNames} · ${issues.length} total items to resolve`,
        target: `/planner/weddings/${primaryWedding.id}/seating`,
      });
    }
    if (primaryWedding.pendingCount > 0) {
      items.push({
        id: 'task-rsvps',
        title: `Follow up ${primaryWedding.pendingCount} pending RSVPs`,
        detail: `${primaryWedding.coupleNames} · Confirm before publishing seating`,
        target: `/planner/weddings/${primaryWedding.id}/guests`,
      });
    }
    items.push({
      id: 'task-rohan',
      title: 'Finalize courtyard layout',
      detail: 'Rohan & Ishita · City Palace, Jaipur',
      target: '/planner/weddings/wed-rohan-ishita',
    });
    return items;
  }, [issues, primaryWedding]);

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Good evening, <em>{firstName}</em>
          </h1>
          <p className="sf-page-subtitle">
            {weddings.length} weddings in progress · {user?.companyName || 'Utsav Weddings & Events'}
          </p>
        </div>

        <div className="sf-page-actions">
          <DataSourcePill showRefresh />
          <button
            type="button"
            className="sf-btn sf-btn--accent"
            onClick={() => navigate('/planner/weddings')}
          >
            <Plus size={16} />
            <span>Manage weddings</span>
          </button>
        </div>
      </header>

      <section className="sf-kpi-grid" style={{ marginBottom: 26 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Weddings managed</div>
          <div className="sf-kpi-value">{weddings.length}</div>
          <div className="sf-kpi-meta">{activeCount} active</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Total guests</div>
          <div className="sf-kpi-value">{totalGuestsAcrossWeddings}</div>
          <div className="sf-kpi-meta">Across {weddings.length} celebrations</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Saved venues</div>
          <div className="sf-kpi-value">{venues.length}</div>
          <div className="sf-kpi-meta">Reusable floor plans</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Next event</div>
          <div className="sf-kpi-value">{upcomingSorted[0]?.daysUntil ?? '—'}d</div>
          <div className="sf-kpi-meta">
            {upcomingSorted[0]
              ? `${upcomingSorted[0].coupleNames} · ${upcomingSorted[0].dateLabel}`
              : 'No upcoming dates'}
          </div>
        </div>
      </section>

      <section style={{ marginBottom: 26 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
          }}
        >
          <h2 style={{ fontSize: 22, color: 'var(--plum)' }}>Your weddings</h2>
          <button
            type="button"
            className="sf-btn sf-btn--ghost sf-btn--sm"
            onClick={() => navigate('/planner/weddings')}
          >
            <span>View all</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="sf-wedding-cards">
          {weddings.slice(0, 3).map((wedding) => {
            const seatingPct =
              wedding.confirmedCount > 0
                ? Math.min(100, Math.round((wedding.seatedCount / wedding.confirmedCount) * 100))
                : 0;
            return (
              <button
                key={wedding.id}
                type="button"
                className={`sf-wedding-card sf-wedding-card--${wedding.themeColor}`}
                onClick={() => navigate(`/planner/weddings/${wedding.id}`)}
              >
                <div className="sf-wedding-card__title">{wedding.coupleNames}</div>
                <div className="sf-wedding-card__meta">
                  {wedding.venueName}, {wedding.city} · {wedding.dateLabel}
                </div>
                <div className="sf-wedding-card__count">
                  {wedding.guestCount} guests · {wedding.status}
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.82)',
                    marginBottom: 4,
                  }}
                >
                  <span>Seating</span>
                  <span>{seatingPct}%</span>
                </div>
                <div className="sf-progress">
                  <div className="sf-progress__bar" style={{ width: `${seatingPct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="sf-grid-main-side">
        <div className="sf-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
            }}
          >
            <h2 style={{ fontSize: 20, color: 'var(--plum)' }}>Needs attention</h2>
            <span className="sf-badge sf-badge--orange">{pendingTasks.length}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pendingTasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => navigate(task.target)}
                className="sf-alert-item"
                style={{
                  width: '100%',
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <CheckCircle2 size={16} color="#B5620A" style={{ marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div className="sf-alert-item__title">{task.title}</div>
                    <div className="sf-alert-item__detail">{task.detail}</div>
                  </div>
                </div>
                <ArrowRight size={15} color="#76666A" />
              </button>
            ))}
          </div>

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <h3 style={{ fontSize: 16, color: 'var(--plum)', marginBottom: 10 }}>
              Upcoming event dates
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {upcomingSorted.map((w) => (
                <div
                  key={w.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: 13.5,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <CalendarDays size={15} color="#781D3B" />
                    <span style={{ fontWeight: 600 }}>{w.coupleNames}</span>
                    <span className="sf-muted">· {w.city}</span>
                  </div>
                  <span className="sf-badge sf-badge--neutral">{w.dateLabel}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sf-card">
          <h2 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 14 }}>Recent activity</h2>
          <div>
            {activities.slice(0, 5).map((item, idx) => (
              <div
                key={item.id}
                style={{
                  padding: '11px 0',
                  borderBottom: idx === Math.min(activities.length, 5) - 1 ? 'none' : '1px solid #F3EBDC',
                }}
              >
                <div style={{ fontSize: 13 }}>{item.text}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-subtle)', marginTop: 3 }}>
                  {item.actor} · {item.timeAgo}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
