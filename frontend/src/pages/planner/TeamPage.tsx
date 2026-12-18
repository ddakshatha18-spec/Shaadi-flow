import React, { useState } from 'react';
import { Mail, Phone, Plus, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import type { TeamMember } from '../../types';

export function TeamPage() {
  const { team, addTeamMember } = useAppState();
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<TeamMember['role']>('Coordinator');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    addTeamMember({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || '+91 98000 00000',
      role,
      status: 'Invited',
      assignedWeddings: 1,
    });
    setShowInvite(false);
    setName('');
    setEmail('');
    setPhone('');
  };

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Team &amp; <em>Access</em>
          </h1>
          <p className="sf-page-subtitle">
            Manage planners, coordinators and check-in desk staff. (Mock data until backend auth is
            added.)
          </p>
        </div>

        <button type="button" className="sf-btn sf-btn--accent" onClick={() => setShowInvite(true)}>
          <Plus size={16} />
          <span>Invite member</span>
        </button>
      </header>

      <div className="sf-card sf-card--flush">
        <div className="sf-table-wrap">
          <table className="sf-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Contact</th>
                <th>Weddings</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {team.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{m.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.email}</div>
                  </td>
                  <td>
                    <span className="sf-badge sf-badge--burgundy">{m.role}</span>
                  </td>
                  <td>
                    <div style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Phone size={12} color="#76666A" /> {m.phone}
                    </div>
                  </td>
                  <td>{m.assignedWeddings}</td>
                  <td>
                    <span
                      className={`sf-badge ${
                        m.status === 'Active' ? 'sf-badge--confirmed' : 'sf-badge--pending'
                      }`}
                    >
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showInvite && (
        <div className="sf-backdrop" onClick={() => setShowInvite(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <h2 className="sf-modal__title">Invite team member</h2>
              <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={() => setShowInvite(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleInvite} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="sf-field">
                <label className="sf-label" htmlFor="tm-name">Full name</label>
                <input id="tm-name" className="sf-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Meera Iyer" />
              </div>
              <div className="sf-field">
                <label className="sf-label" htmlFor="tm-email">Email</label>
                <input id="tm-email" type="email" className="sf-input" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="meera@utsavweddings.in" />
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="tm-phone">Phone</label>
                  <input id="tm-phone" className="sf-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98xxx xxxxx" />
                </div>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="tm-role">Role</label>
                  <select id="tm-role" className="sf-select" value={role} onChange={(e) => setRole(e.target.value as TeamMember['role'])}>
                    <option value="Lead Planner">Lead Planner</option>
                    <option value="Coordinator">Coordinator</option>
                    <option value="Seating Analyst">Seating Analyst</option>
                    <option value="Check-in Desk">Check-in Desk</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowInvite(false)}>Cancel</button>
                <button type="submit" className="sf-btn sf-btn--primary">
                  <Mail size={14} /> Send invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
