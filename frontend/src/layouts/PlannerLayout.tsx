import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Building2,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useAppState } from '../hooks/useAppState';

const PLANNER_NAV = [
  { to: '/planner', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/planner/weddings', label: 'My Weddings', icon: Heart },
  { to: '/planner/venues', label: 'Venues', icon: Building2 },
  { to: '/planner/team', label: 'Team', icon: Users },
  { to: '/planner/settings', label: 'Account Settings', icon: Settings },
];

export function PlannerLayout() {
  const { user, logout } = useAppState();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.name || 'Priya Sharma')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/auth?mode=login&role=planner');
  };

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
          <NavLink to="/" onClick={() => setMobileOpen(false)}>
            <BrandMark size={22} />
          </NavLink>
        </div>

        <nav className="sf-nav" aria-label="Planner workspace navigation">
          {PLANNER_NAV.map(({ to, label, icon: Icon, end }) => (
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
          <div className="sf-user-chip">
            <span className="sf-avatar">{initials}</span>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#FFFFFF',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.name || 'Priya Sharma'}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'rgba(255,255,255,0.6)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user?.companyName || 'Utsav Weddings & Events'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="sf-nav__item"
            style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
          >
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="sf-main">
        <Outlet />
      </main>
    </div>
  );
}
