import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, CheckCircle2, Plus } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { DataSourcePill } from '../../components/DataSourcePill';

export function PlannerOverviewPage() {
  const { user, weddings, venues, activities } = useAppState();
  const navigate = useNavigate();

  const firstName = (user?.name || 'Priya Sharma').split(' ')[0];
  const totalGuestsAcrossWeddings = weddings.reduce((acc, w) => acc + w.guestCount, 0);
  const activeCount = weddings.filter((w) => w.status === 'Active' || w.status === 'Published').length;
  const upcomingSorted = [...weddings].sort((a, b) => a.daysUntil - b.daysUntil);

  const pendingTasks = [
    {
      id: 'task-1',
      title: 'Resolve Table 14 over-capacity alert',
      detail: 'Aarav & Meera · 12 guests assigned, 10 seats',
      target: '/planner/weddings/wed-aarav-meera/seating',
    },
    {
      id: 'task-2',
      title: 'Chase 41 pending RSVPs',
      detail: 'Aarav & Meera · Deadline before final print on 22 Dec',
      target: '/planner/weddings/wed-aarav-meera/guests',
    },
    {
      id: 'task-3',
      title: 'Publish seating draft to family',
      detail: 'Rohan & Ishita · City Palace, Jaipur',
      target: '/planner/weddings/wed-rohan-ishita',
    },
  ];

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Good evening, <em>{firstName}</em>
          </h1>
          <p className="sf-page-subtitle">
            Saturday, 19 December · {weddings.length} weddings in progress ·{' '}
            {user?.companyName || 'Utsav Weddings & Events'}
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

      {/* Focused Business KPIs */}
      <section className="sf-kpi-grid" style={{ marginBottom: 28 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Weddings managed</div>
          <div className="sf-kpi-value">{weddings.length}</div>
          <div className="sf-kpi-meta">{activeCount} active or published</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Total guests</div>
          <div className="sf-kpi-value">{totalGuestsAcrossWeddings}</div>
          <div className="sf-kpi-meta">Across {weddings.length} celebrations</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Saved venues</div>
          <div className="sf-kpi-value">{venues.length}</div>
          <div className="sf-kpi-meta">Reusable layouts &amp; specs</div>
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

      {/* Your Weddings — signature burgundy / gold / plum cards */}
      <section style={{ marginBottom: 28 }}>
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
            const pct =
              wedding.guestCount > 0
                ? Math.round((wedding.confirmedCount / wedding.guestCount) * 100)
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
                <div className="sf-progress">
                  <div className="sf-progress__bar" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Lower Row: Pending Tasks + Upcoming Dates & Recent Activity */}
      <div className="sf-grid-main-side">
        <div className="sf-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <h2 style={{ fontSize: 20, color: 'var(--plum)' }}>Pending tasks</h2>
            <span className="sf-badge sf-badge--orange">{pendingTasks.length} open</span>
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

          <div style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
            <h3 style={{ fontSize: 16, color: 'var(--plum)', marginBottom: 12 }}>
              Upcoming event dates
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
          <h2 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 16 }}>Recent activity</h2>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {activities.slice(0, 6).map((item, idx) => (
              <div
                key={item.id}
                style={{
                  padding: '12px 0',
                  borderBottom: idx === Math.min(activities.length, 6) - 1 ? 'none' : '1px solid #F3EBDC',
                }}
              >
                <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.45 }}>
                  {item.text}
                </div>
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
