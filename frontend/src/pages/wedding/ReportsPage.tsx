import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { downloadCsv } from '../../services/simulatorService';
import type { Wedding } from '../../types';

export function ReportsPage() {
  const { wedding } = useOutletContext<{ wedding: Wedding }>();
  const { guests, venues, pushToast } = useAppState();
  const venue = venues.find((v) => v.id === wedding.venueId) ?? venues[0];
  const [activeTab, setActiveTab] = useState<'caterer' | 'cards' | 'entrance' | 'rsvp'>('caterer');

  const confirmed = useMemo(() => guests.filter((g) => g.rsvpStatus === 'confirmed'), [guests]);

  const dietTotals = useMemo(() => {
    const counts = { veg: 0, 'non-veg': 0, jain: 0, vegan: 0 };
    confirmed.forEach((g) => {
      if (g.dietary === 'veg') counts.veg++;
      else if (g.dietary === 'non-veg') counts['non-veg']++;
      else if (g.dietary === 'jain') counts.jain++;
      else if (g.dietary === 'vegan') counts.vegan++;
    });
    return counts;
  }, [confirmed]);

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
      ['Name', 'Family', 'Group', 'RSVP', 'Checked In', 'Table', 'Seat', 'Dietary', 'Accessibility', 'Notes'],
      guests.map((g) => [
        g.name,
        g.familyId,
        g.category,
        g.rsvpStatus,
        g.checkedIn ? 'Yes' : 'No',
        g.tableId ? `Table ${g.tableId}` : 'Unassigned',
        g.seatNumber ?? '',
        g.dietary,
        g.accessibility,
        g.notes ?? '',
      ])
    );
    pushToast('Downloaded seating chart CSV');
  };

  const exportCatererCsv = () => {
    downloadCsv(
      `${wedding.code}-caterer-sheet.csv`,
      ['Table', 'Total Seated', 'Veg', 'Non-veg', 'Jain', 'Vegan'],
      tableGroups.map(([num, list]) => [
        `Table ${num}`,
        list.length,
        list.filter((g) => g.dietary === 'veg').length,
        list.filter((g) => g.dietary === 'non-veg').length,
        list.filter((g) => g.dietary === 'jain').length,
        list.filter((g) => g.dietary === 'vegan').length,
      ])
    );
    pushToast('Downloaded caterer sheet CSV');
  };

  return (
    <div>
      <header className="sf-page-header sf-no-print">
        <div>
          <h1 className="sf-page-title">
            Reports &amp; <em>Exports</em>
          </h1>
          <p className="sf-page-subtitle">
            Caterer counts, printable table cards, entrance chart and CSV downloads for{' '}
            {wedding.coupleNames}.
          </p>
        </div>

        <div className="sf-page-actions">
          <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" onClick={() => window.print()}>
            <Printer size={14} /> Print / Save PDF
          </button>
          <button type="button" className="sf-btn sf-btn--primary sf-btn--sm" onClick={exportFullSeating}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </header>

      {/* Dietary Totals */}
      <section className="sf-kpi-grid" style={{ marginBottom: 20 }}>
        <div className="sf-card">
          <div className="sf-kpi-label">Vegetarian</div>
          <div className="sf-kpi-value">{dietTotals.veg}</div>
          <div className="sf-kpi-meta">Confirmed guests</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Non-veg</div>
          <div className="sf-kpi-value">{dietTotals['non-veg']}</div>
          <div className="sf-kpi-meta">Confirmed guests</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Jain</div>
          <div className="sf-kpi-value">{dietTotals.jain}</div>
          <div className="sf-kpi-meta">No onion / garlic</div>
        </div>
        <div className="sf-card">
          <div className="sf-kpi-label">Vegan</div>
          <div className="sf-kpi-value">{dietTotals.vegan}</div>
          <div className="sf-kpi-meta">Plant-based</div>
        </div>
      </section>

      <div className="sf-card sf-card--flush">
        <div className="sf-no-print" style={{ padding: '14px 20px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div className="sf-tabs">
            <button type="button" className={`sf-tab ${activeTab === 'caterer' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('caterer')}>
              Caterer sheet
            </button>
            <button type="button" className={`sf-tab ${activeTab === 'cards' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('cards')}>
              Table cards
            </button>
            <button type="button" className={`sf-tab ${activeTab === 'entrance' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('entrance')}>
              Entrance chart
            </button>
            <button type="button" className={`sf-tab ${activeTab === 'rsvp' ? 'sf-tab--active' : ''}`} onClick={() => setActiveTab('rsvp')}>
              RSVP report
            </button>
          </div>
          {activeTab === 'caterer' && (
            <button type="button" className="sf-btn sf-btn--secondary sf-btn--sm" style={{ marginBottom: 8 }} onClick={exportCatererCsv}>
              <Download size={13} /> Caterer CSV
            </button>
          )}
        </div>

        {/* Caterer Sheet */}
        {activeTab === 'caterer' && (
          <div className="sf-table-wrap">
            <table className="sf-table">
              <thead>
                <tr>
                  <th>Table</th>
                  <th>Seated</th>
                  <th>Veg</th>
                  <th>Non-veg</th>
                  <th>Jain</th>
                  <th>Vegan</th>
                </tr>
              </thead>
              <tbody>
                {tableGroups.map(([num, list]) => (
                  <tr key={num}>
                    <td style={{ fontWeight: 600 }}>Table {num}</td>
                    <td>{list.length}</td>
                    <td>{list.filter((g) => g.dietary === 'veg').length}</td>
                    <td>{list.filter((g) => g.dietary === 'non-veg').length}</td>
                    <td>{list.filter((g) => g.dietary === 'jain').length}</td>
                    <td>{list.filter((g) => g.dietary === 'vegan').length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Printable Table Cards */}
        {activeTab === 'cards' && (
          <div style={{ padding: 20, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 14 }}>
            {tableGroups.map(([num, list]) => {
              const t = venue.tables.find((x) => x.number === num);
              return (
                <div
                  key={num}
                  className="sf-table-card-print"
                  style={{
                    border: '1.5px solid var(--border-strong)',
                    borderRadius: 14,
                    padding: '16px 18px',
                    background: 'var(--ivory)',
                  }}
                >
                  <div style={{ textAlign: 'center', borderBottom: '1px solid var(--border-strong)', paddingBottom: 8, marginBottom: 10 }}>
                    <div style={{ fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                      {wedding.coupleNames}
                    </div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 700, color: 'var(--burgundy)' }}>
                      Table {num}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{t?.zone}</div>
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

        {/* Printable Alphabetical Entrance Seating Chart */}
        {activeTab === 'entrance' && (
          <div style={{ padding: 24 }}>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <h2 style={{ fontSize: 28, color: 'var(--burgundy)' }}>{wedding.coupleNames}</h2>
              <p className="sf-muted" style={{ fontSize: 13 }}>
                Find your seat · {wedding.venueName}, {wedding.city}
              </p>
            </div>
            <div style={{ columnCount: 3, columnGap: 24, fontSize: 12.5 }}>
              {[...confirmed]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((g) => (
                  <div
                    key={g.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '4px 0',
                      borderBottom: '1px dotted #E2D5BE',
                      breakInside: 'avoid',
                    }}
                  >
                    <span>{g.name}</span>
                    <strong style={{ color: 'var(--plum)' }}>
                      {g.tableId ? `T${String(g.tableId).padStart(2, '0')}` : '—'}
                    </strong>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* RSVP Report */}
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
                {guests.slice(0, 60).map((g) => (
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
      </div>
    </div>
  );
}
