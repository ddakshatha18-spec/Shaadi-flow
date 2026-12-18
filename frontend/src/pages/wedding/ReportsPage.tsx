import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { downloadCsv } from '../../services/simulatorService';
import type { Wedding } from '../../types';

export function ReportsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const { guests, venues, pushToast } = useAppState();
  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];
  const [activeTab, setActiveTab] = useState<'tables' | 'rsvp' | 'attendance'>('tables');

  const tableGroups = useMemo(() => {
    const map = new Map<number, typeof guests>();
    guests.forEach((g) => {
      if (!g.tableId) return;
      const arr = map.get(g.tableId) ?? [];
      arr.push(g);
      map.set(g.tableId, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [guests]);

  const exportFullSeating = () => {
    downloadCsv(
      `${wedding.code}-seating-chart.csv`,
      ['Guest ID', 'Name', 'Family ID', 'Group', 'RSVP', 'Checked In', 'Table', 'Seat', 'Dietary', 'Accessibility', 'Notes'],
      guests.map((g) => [
        g.id,
        g.name,
        g.familyId,
        g.category,
        g.rsvpStatus,
        g.checkedIn ? 'Yes' : 'No',
        g.tableId ? `T${String(g.tableId).padStart(2, '0')}` : 'Unassigned',
        g.seatNumber ?? '',
        g.dietary,
        g.accessibility,
        g.notes ?? '',
      ])
    );
    pushToast('Exported seating chart CSV');
  };

  const exportRsvpReport = () => {
    downloadCsv(
      `${wedding.code}-rsvp-report.csv`,
      ['Name', 'Email', 'Phone', 'Family ID', 'RSVP Status', 'Dietary'],
      guests.map((g) => [g.name, g.email, g.phone ?? '', g.familyId ?? '', g.rsvpStatus, g.dietary])
    );
    pushToast('Exported RSVP report CSV');
  };

  const exportAttendanceReport = () => {
    const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed');
    downloadCsv(
      `${wedding.code}-attendance-report.csv`,
      ['Name', 'Family ID', 'Table', 'Checked In'],
      confirmed.map((g) => [
        g.name,
        g.familyId ?? '',
        g.tableId ? `T${String(g.tableId).padStart(2, '0')}` : 'Unassigned',
        g.checkedIn ? 'Arrived' : 'Pending',
      ])
    );
    pushToast('Exported attendance report CSV');
  };

  const confirmedCount = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
  const pendingCount = guests.filter((g) => g.rsvpStatus === 'pending').length;
  const declinedCount = guests.filter((g) => g.rsvpStatus === 'declined').length;
  const arrivedCount = guests.filter((g) => g.checkedIn).length;

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Reports &amp; <em>Exports</em>
          </h1>
          <p className="sf-page-subtitle">
            Download practical table sheets, RSVP lists and wedding-day attendance CSVs for{' '}
            {wedding.coupleNames}.
          </p>
        </div>

        <div className="sf-page-actions">
          <button type="button" className="sf-btn sf-btn--primary" onClick={exportFullSeating}>
            <Download size={15} />
            <span>Export full seating CSV</span>
          </button>
        </div>
      </header>

      <div className="sf-grid-3" style={{ marginBottom: 22 }}>
        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 19, color: 'var(--plum)' }}>Final seating chart</h3>
          <p className="sf-muted" style={{ fontSize: 12.5 }}>
            Table-by-table sheet with seat numbers, dietary and wheelchair notes.
          </p>
          <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={exportFullSeating}>
            <Download size={13} /> Download CSV
          </button>
        </div>

        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 19, color: 'var(--plum)' }}>RSVP summary</h3>
          <p className="sf-muted" style={{ fontSize: 12.5 }}>
            {confirmedCount} confirmed · {pendingCount} pending · {declinedCount} declined.
          </p>
          <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={exportRsvpReport}>
            <Download size={13} /> Download CSV
          </button>
        </div>

        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: 19, color: 'var(--plum)' }}>Attendance report</h3>
          <p className="sf-muted" style={{ fontSize: 12.5 }}>
            {arrivedCount} of {confirmedCount} confirmed guests checked in.
          </p>
          <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={exportAttendanceReport}>
            <Download size={13} /> Download CSV
          </button>
        </div>
      </div>

      <div className="sf-card sf-card--flush">
        <div style={{ padding: '14px 20px 0' }}>
          <div className="sf-tabs">
            <button type="button" className={`sf-tab ${activeTab === 'tables' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('tables')}>
              Table-wise guest list
            </button>
            <button type="button" className={`sf-tab ${activeTab === 'rsvp' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('rsvp')}>
              RSVP breakdown
            </button>
            <button type="button" className={`sf-tab ${activeTab === 'attendance' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('attendance')}>
              Attendance list
            </button>
          </div>
        </div>

        {activeTab === 'tables' && (
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
            {tableGroups.slice(0, 12).map(([num, list]) => {
              const tMeta = venue.tables.find((t) => t.number === num);
              return (
                <div key={num} className="sf-alert-item" style={{ background: 'var(--ivory)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong>Table {num}</strong>
                    <span className="sf-badge sf-badge--neutral">
                      {list.length}/{tMeta?.capacity ?? 10}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
                    {list.map((g) => (
                      <div key={g.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{g.name}</span>
                        <span className="sf-subtle">{g.dietary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'rsvp' && (
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Family</th>
                  <th>Dietary</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {guests.slice(0, 20).map((g) => (
                  <tr key={g.id}>
                    <td style={{ fontWeight: 500 }}>{g.name}</td>
                    <td>{g.familyId || '—'}</td>
                    <td>{g.dietary}</td>
                    <td><span className={`sf-badge sf-badge--${g.rsvpStatus}`}>{g.rsvpStatus}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Guest</th>
                  <th>Table</th>
                  <th>Arrival</th>
                </tr>
              </thead>
              <tbody>
                {guests
                  .filter((g) => g.rsvpStatus === 'confirmed')
                  .slice(0, 20)
                  .map((g) => (
                    <tr key={g.id}>
                      <td style={{ fontWeight: 500 }}>{g.name}</td>
                      <td>{g.tableId ? `T${String(g.tableId).padStart(2, '0')}` : 'Unassigned'}</td>
                      <td>
                        <span className={`sf-badge ${g.checkedIn ? 'sf-badge--confirmed' : 'sf-badge--pending'}`}>
                          {g.checkedIn ? 'Checked in' : 'Expected'}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
