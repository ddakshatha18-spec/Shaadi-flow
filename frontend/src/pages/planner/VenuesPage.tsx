import React, { useState } from 'react';
import { Accessibility, Building2, MapPin, Plus, Upload, Wind, X } from 'lucide-react';
import { useAppState } from '../../hooks/useAppState';
import { Venue3D } from '../../components/Venue3D';
import type { Venue } from '../../types';

export function VenuesPage() {
  const { venues, addVenue, pushToast } = useAppState();
  const [selectedVenueId, setSelectedVenueId] = useState(venues[0]?.id || '');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [hallName, setHallName] = useState('');
  const [city, setCity] = useState('');
  const [tableCount, setTableCount] = useState(25);
  const [tableCap, setTableCap] = useState(10);
  const [floorPlanFile, setFloorPlanFile] = useState<string | null>(null);

  const activeVenue = venues.find((v) => v.id === selectedVenueId) ?? venues[0];

  const handleAddVenue = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Math.max(4, Math.min(80, Number(tableCount) || 20));
    const cap = Math.max(4, Math.min(16, Number(tableCap) || 10));
    const cols = Math.min(8, Math.ceil(Math.sqrt(count * 1.4)));
    const tables = Array.from({ length: count }, (_, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const num = i + 1;
      return {
        id: `T${String(num).padStart(2, '0')}`,
        number: num,
        label: `Table ${num}`,
        capacity: cap,
        zone: r === 0 ? 'Stage Front' : 'Main Hall',
        position: { x: -16 + c * 4.8, y: 0, z: -8 + r * 4.8 },
        shape: 'round' as const,
        wheelchairAccessible: num <= 4,
        hearingAccessible: num <= 6,
        visionAccessible: num <= 2,
        comfortable: r <= 1,
        draughty: c === cols - 1,
        warmArea: r <= 1,
        nearStage: r === 0,
      };
    });

    const created: Venue = {
      id: `venue-${Date.now()}`,
      name: name.trim() || 'ITC Kohenur',
      hallName: hallName.trim() || 'Deccan Ballroom',
      city: city.trim() || 'Hyderabad',
      address: `${city.trim() || 'Hyderabad'}, India`,
      totalCapacity: count * cap,
      tableCount: count,
      defaultTableCapacity: cap,
      accessibleTableCount: Math.min(4, count),
      dimensions: { width: 40, depth: 28, height: 8 },
      floorPlanFileName: floorPlanFile || undefined,
      environmentalNotes: ['Add AC vent and warm-zone notes manually after walkthrough.'],
      accessibilityFeatures: ['Step-free ramp access (confirm during venue inspection)'],
      zones: [
        {
          id: `z-stage-${Date.now()}`,
          name: 'Main Stage',
          type: 'stage',
          description: 'Focal wedding stage',
          position: { x: 0, y: 0.8, z: -12 },
          size: { width: 16, depth: 4 },
        },
      ],
      tables,
    };

    addVenue(created);
    setSelectedVenueId(created.id);
    setShowAdd(false);
    setName('');
    setHallName('');
    setCity('');
    setFloorPlanFile(null);
  };

  return (
    <div>
      <header className="sf-page-header">
        <div>
          <h1 className="sf-page-title">
            Venue <em>Library</em>
          </h1>
          <p className="sf-page-subtitle">
            Saved palace halls, floor plans, accessibility traits and environmental notes reusable
            across weddings.
          </p>
        </div>

        <button type="button" className="sf-btn sf-btn--accent" onClick={() => setShowAdd(true)}>
          <Plus size={16} />
          <span>Add venue</span>
        </button>
      </header>

      <div className="sf-grid-3" style={{ marginBottom: 24 }}>
        {venues.map((v) => {
          const isActive = v.id === activeVenue.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setSelectedVenueId(v.id);
                setSelectedTableId(null);
              }}
              className="sf-card sf-card--interactive"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                borderColor: isActive ? 'var(--burgundy)' : 'var(--border)',
                boxShadow: isActive ? '0 0 0 2px rgba(120,29,59,0.16)' : undefined,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span className="sf-badge sf-badge--burgundy">
                  <Building2 size={12} />
                  {v.city}
                </span>
                <span className="sf-muted" style={{ fontSize: 12 }}>
                  {v.tableCount} tables
                </span>
              </div>
              <h3 style={{ fontSize: 20, color: 'var(--plum)', marginBottom: 3 }}>{v.name}</h3>
              <p className="sf-muted" style={{ fontSize: 13, marginBottom: 12 }}>
                {v.hallName}
              </p>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Capacity {v.totalCapacity} · {v.defaultTableCapacity}/table · {v.accessibleTableCount} accessible
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Venue Details + Preview */}
      <div className="sf-grid-main-side">
        <div className="sf-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: 24, color: 'var(--plum)' }}>
                {activeVenue.name} · <em>{activeVenue.hallName}</em>
              </h2>
              <p className="sf-muted" style={{ fontSize: 13, marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <MapPin size={14} />
                {activeVenue.address}
              </p>
            </div>

            <label className="sf-btn sf-btn--secondary sf-btn--sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} />
              <span>Upload floor plan</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.svg"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    pushToast(`Floor plan "${file.name}" attached in local preview`);
                  }
                }}
              />
            </label>
          </div>

          <Venue3D
            venue={activeVenue}
            assignments={[]}
            selectedTableId={selectedTableId}
            onTableSelect={setSelectedTableId}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="sf-card">
            <h3 style={{ fontSize: 18, color: 'var(--plum)', marginBottom: 12 }}>
              Zones &amp; layout
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {activeVenue.zones.map((z) => (
                <div key={z.id} className="sf-alert-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div className="sf-alert-item__title">{z.name}</div>
                    {z.temperatureNote && (
                      <span className="sf-badge sf-badge--gold">{z.temperatureNote}</span>
                    )}
                  </div>
                  <div className="sf-alert-item__detail">{z.description}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="sf-card">
            <h3
              style={{
                fontSize: 18,
                color: 'var(--plum)',
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Accessibility size={17} color="#781D3B" />
              Accessibility
            </h3>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              {activeVenue.accessibilityFeatures.map((feat, i) => (
                <li key={i}>{feat}</li>
              ))}
            </ul>
          </div>

          <div className="sf-card">
            <h3
              style={{
                fontSize: 18,
                color: 'var(--plum)',
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Wind size={17} color="#B5620A" />
              Environmental notes
            </h3>
            <p style={{ fontSize: 11.5, color: 'var(--text-subtle)', marginBottom: 10 }}>
              Manually documented by the planner / venue team (not auto-detected).
            </p>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: 'var(--text-muted)' }}>
              {activeVenue.environmentalNotes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {showAdd && (
        <div className="sf-backdrop" onClick={() => setShowAdd(false)}>
          <div className="sf-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sf-modal__header">
              <div>
                <h2 className="sf-modal__title">Add saved venue</h2>
                <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
                  Stored locally in preview state until venue APIs are built.
                </p>
              </div>
              <button
                type="button"
                className="sf-btn sf-btn--ghost sf-btn--sm"
                onClick={() => setShowAdd(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddVenue} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="sf-field">
                <label className="sf-label" htmlFor="v-name">Venue name</label>
                <input id="v-name" className="sf-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rambagh Palace" />
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="v-hall">Hall / Lawn</label>
                  <input id="v-hall" className="sf-input" required value={hallName} onChange={(e) => setHallName(e.target.value)} placeholder="Jaipur Lawns" />
                </div>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="v-city">City</label>
                  <input id="v-city" className="sf-input" required value={city} onChange={(e) => setCity(e.target.value)} placeholder="Jaipur" />
                </div>
              </div>
              <div className="sf-grid-2" style={{ gap: 12 }}>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="v-tables">Tables</label>
                  <input id="v-tables" type="number" className="sf-input" min={4} max={80} value={tableCount} onChange={(e) => setTableCount(Number(e.target.value))} />
                </div>
                <div className="sf-field">
                  <label className="sf-label" htmlFor="v-cap">Seats per table</label>
                  <input id="v-cap" type="number" className="sf-input" min={4} max={16} value={tableCap} onChange={(e) => setTableCap(Number(e.target.value))} />
                </div>
              </div>
              <div className="sf-field">
                <label className="sf-label">Floor plan (optional preview)</label>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  className="sf-input"
                  onChange={(e) => setFloorPlanFile(e.target.files?.[0]?.name ?? null)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button type="button" className="sf-btn sf-btn--secondary" onClick={() => setShowAdd(false)}>
                  Cancel
                </button>
                <button type="submit" className="sf-btn sf-btn--primary">
                  Save venue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
