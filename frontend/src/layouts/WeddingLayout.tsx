import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Box,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useAppState } from '../hooks/useAppState';

export function WeddingLayout() {
  const { weddingId } = useParams();
  const { weddings } = useAppState();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const wedding = weddings.find((w) => w.id === weddingId) ?? weddings[0];
  const basePath = `/planner/weddings/${wedding.id}`;
  const isSeatingRoute = location.pathname.includes('/seating');

  const navItems = [
    { to: basePath, label: 'Wedding Overview', icon: LayoutDashboard, end: true },
    { to: `${basePath}/guests`, label: 'Guests', icon: Users },
    { to: `${basePath}/seating`, label: '3D Seating', icon: Box },
    { to: `${basePath}/live`, label: 'Live Operations', icon: Activity },
    { to: `${basePath}/reports`, label: 'Reports & Exports', icon: FileSpreadsheet },
  ];

  return (
    <div className="sf-shell">
      <header className="sf-mobile-bar">
        <BrandMark size={19} />
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
          style={{ background: 'none', border: 'none', color: '#fff', display: 'inline-flex' }}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {mobileOpen && (
        <div className="sf-sidebar-overlay" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`sf-sidebar ${mobileOpen ? 'sf-sidebar--open' : ''}`}>
        <div className="sf-sidebar__brand">
          <NavLink to="/planner" onClick={() => setMobileOpen(false)}>
            <BrandMark size={22} />
          </NavLink>
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            navigate('/planner/weddings');
          }}
          className="sf-sidebar__back"
          style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}
        >
          <ArrowLeft size={14} />
          <span>Back to My Weddings</span>
        </button>

        <div className="sf-sidebar__context">
          <div className="sf-sidebar__context-title">{wedding.coupleNames}</div>
          <div className="sf-sidebar__context-meta">
            {wedding.venueName}, {wedding.city}
            <br />
            {wedding.dateLabel} · {wedding.guestCount} guests
          </div>
          <div
            style={{
              marginTop: 10,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 10.5,
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: wedding.seatingPublished ? '#F7C96B' : 'rgba(255,255,255,0.65)',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: wedding.seatingPublished ? '#FF9015' : 'rgba(255,255,255,0.45)',
              }}
            />
            {wedding.seatingPublished ? 'Published to family' : 'Draft workspace'}
          </div>
        </div>

        <nav className="sf-nav" aria-label="Wedding workspace navigation">
          <div className="sf-nav__section-label">Wedding Workspace</div>
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `sf-nav__item ${isActive ? 'sf-nav__item--active' : ''}`
              }
            >
              <Icon size={17} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sf-sidebar__footer">
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', padding: '0 8px' }}>
            Wedding code
            <div
              style={{
                color: '#FFFFFF',
                fontWeight: 600,
                fontSize: 12.5,
                marginTop: 2,
                letterSpacing: '0.06em',
              }}
            >
              {wedding.code}
            </div>
          </div>
        </div>
      </aside>

      <main className={`sf-main ${isSeatingRoute ? 'sf-main--wide' : ''}`}>
        <Outlet context={{ wedding }} />
      </main>
    </div>
  );
}
