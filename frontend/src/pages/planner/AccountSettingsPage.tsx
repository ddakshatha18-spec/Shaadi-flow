import React, { useState } from 'react';
import { Server } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { API_BASE_URL } from '../../api/client';
import { DataSourcePill } from '../../components/DataSourcePill';

export function AccountSettingsPage() {
  const { user, updateProfile, backendOnline } = useAppState();
  const [name, setName] = useState(user?.name || 'Priya Sharma');
  const [email, setEmail] = useState(user?.email || 'priya@utsavweddings.in');
  const [phone, setPhone] = useState(user?.phone || '+91 98480 41290');
  const [companyName, setCompanyName] = useState(user?.companyName || 'Utsav Weddings & Events');
  const [defaultTableCap, setDefaultTableCap] = useState('10');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, email, phone, companyName });
  };

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Account <em>Settings</em>
          </h1>
          <p className="sf-page-subtitle">
            Planner profile, company details and workspace preferences.
          </p>
        </div>
      </header>

      <div className="sf-grid-main-side">
        <form className="sf-card" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ fontSize: 21, color: 'var(--plum)' }}>Planner profile</h2>
          <div className="sf-grid-2" style={{ gap: 14 }}>
            <div className="sf-field">
              <label className="sf-label" htmlFor="set-name">Full name</label>
              <input id="set-name" className="sf-input" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="sf-field">
              <label className="sf-label" htmlFor="set-company">Company name</label>
              <input id="set-company" className="sf-input" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </div>
          </div>
          <div className="sf-grid-2" style={{ gap: 14 }}>
            <div className="sf-field">
              <label className="sf-label" htmlFor="set-email">Email</label>
              <input id="set-email" type="email" className="sf-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="sf-field">
              <label className="sf-label" htmlFor="set-phone">Phone</label>
              <input id="set-phone" className="sf-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>

          <h3 style={{ fontSize: 17, color: 'var(--plum)', marginTop: 8 }}>Preferences</h3>
          <div className="sf-field" style={{ maxWidth: 260 }}>
            <label className="sf-label" htmlFor="set-cap">Default seats per table</label>
            <select id="set-cap" className="sf-select" value={defaultTableCap} onChange={(e) => setDefaultTableCap(e.target.value)}>
              <option value="8">8 guests</option>
              <option value="10">10 guests</option>
              <option value="12">12 guests</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
            <button type="submit" className="sf-btn sf-btn--primary">
              Save changes
            </button>
          </div>
        </form>

        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ fontSize: 20, color: 'var(--plum)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Server size={17} color="#781D3B" />
            Backend connection
          </h2>
          <DataSourcePill showRefresh />
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
            <div>
              <strong>VITE_API_BASE_URL:</strong>{' '}
              <code style={{ background: 'var(--ivory)', padding: '2px 6px', borderRadius: 6 }}>
                {API_BASE_URL}
              </code>
            </div>
            <div style={{ marginTop: 8 }}>
              Status: <strong>{backendOnline ? 'Reachable' : 'Not reachable (preview mode active)'}</strong>
            </div>
            <div style={{ marginTop: 8 }}>
              Connected routes: <code>GET /guests</code>, <code>GET /guests/:id</code>,{' '}
              <code>PATCH /guests/:id</code>, <code>POST /guests/:id/rsvp?status=...</code>,{' '}
              <code>POST /guests/:id/checkin</code>, <code>GET /seating</code>,{' '}
              <code>GET /seating/stats</code>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
