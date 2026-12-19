import React, { useMemo, useState } from 'react';
import { Accessibility, AlertTriangle, Eye, Flame, Wind } from 'lucide-react';
import type { SeatingAssignment, Venue } from '../../types';

interface VenueFloorPlan2DProps {
  venue: Venue;
  assignments: SeatingAssignment[];
  selectedTableId: string | null;
  onTableSelect: (tableId: string) => void;
  highlightedTableId?: string | null;
  movedTableIds?: string[];
  compact?: boolean;
}

/**
 * Interactive architectural 2D ballroom floor plan.
 * Rendered inside the Venue3D.tsx placeholder so replacing Venue3D.tsx
 * with Person 1's real 3D component later preserves this component intact.
 */
export function VenueFloorPlan2D({
  venue,
  assignments,
  selectedTableId,
  onTableSelect,
  highlightedTableId = null,
  movedTableIds = [],
  compact = false,
}: VenueFloorPlan2DProps) {
  const [showZones, setShowZones] = useState(true);

  const occupancyMap = useMemo(() => {
    const map = new Map<string, number>();
    assignments.forEach((a) => {
      map.set(a.tableId, (map.get(a.tableId) ?? 0) + 1);
    });
    return map;
  }, [assignments]);

  const movedSet = useMemo(() => new Set(movedTableIds), [movedTableIds]);

  const sortedTables = useMemo(() => {
    return [...venue.tables].sort((a, b) => {
      if (a.position.z !== b.position.z) return a.position.z - b.position.z;
      return a.position.x - b.position.x;
    });
  }, [venue.tables]);

  const cols = useMemo(() => {
    const xs = new Set(venue.tables.map((t) => Math.round(t.position.x)));
    return Math.max(4, Math.min(8, xs.size || 8));
  }, [venue.tables]);

  const stageZone = venue.zones.find((z) => z.type === 'stage');
  const entryZone = venue.zones.find((z) => z.type === 'entry');
  const buffetZone = venue.zones.find((z) => z.type === 'buffet');

  return (
    <div
      style={{
        background: '#FAF1E1',
        border: '1px solid var(--border-strong)',
        borderRadius: compact ? 14 : 18,
        padding: compact ? 14 : 18,
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 10 : 14,
      }}
    >
      {/* Header strip with "2D plan" badge & zone overlay toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="sf-badge sf-badge--plum">2D plan</span>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--plum)' }}>
            {venue.hallName}
          </span>
        </div>

        {!compact && (
          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--sm"
            onClick={() => setShowZones((v) => !v)}
            style={{ minHeight: 34, padding: '4px 12px', fontSize: 12 }}
          >
            <Eye size={13} />
            <span>{showZones ? 'Hide zones' : 'Show zones'}</span>
          </button>
        )}
      </div>

      {/* Stage landmark */}
      <div
        style={{
          margin: '0 auto',
          width: compact ? '70%' : '58%',
          minWidth: 160,
          padding: compact ? '5px 12px' : '8px 16px',
          borderRadius: 10,
          background: 'linear-gradient(90deg, #260D16 0%, #781D3B 50%, #260D16 100%)',
          color: '#FFFFFF',
          fontSize: compact ? 10 : 11,
          fontWeight: 600,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          textAlign: 'center',
        }}
      >
        {stageZone?.name || 'Mandap & Stage'}
      </div>

      {/* Table Floor Canvas with subtle Warm & AC Draught zone overlays */}
      <div
        style={{
          position: 'relative',
          borderRadius: 14,
          padding: compact ? 10 : 16,
          background: '#F4E8D2',
          border: '1px solid rgba(120, 29, 59, 0.08)',
          overflow: 'hidden',
        }}
      >
        {showZones && !compact && (
          <>
            {/* Warm Senior Zone Overlay (top-left/inner) */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 8,
                left: 8,
                width: '74%',
                height: '40%',
                borderRadius: 12,
                background: 'rgba(214, 163, 61, 0.14)',
                border: '1px dashed rgba(185, 129, 20, 0.45)',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                padding: '4px 8px',
              }}
            >
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#8C620E',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Flame size={10} /> Warm zone
              </span>
            </div>

            {/* AC Vent / Draught Zone Overlay (bottom-right) */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                bottom: 8,
                right: 8,
                width: '25%',
                height: '58%',
                borderRadius: 12,
                background: 'rgba(78, 107, 124, 0.14)',
                border: '1px dashed rgba(78, 107, 124, 0.5)',
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                padding: '4px 6px',
              }}
            >
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#3B5868',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
              >
                <Wind size={10} /> AC vents
              </span>
            </div>
          </>
        )}

        <div
          role="grid"
          aria-label={`${venue.name} floor plan with ${venue.tables.length} tables`}
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gap: compact ? 8 : 12,
            justifyItems: 'center',
            alignItems: 'center',
          }}
        >
          {sortedTables.map((table) => {
            const count = occupancyMap.get(table.id) ?? 0;
            const isOver = count > table.capacity;
            const isFull = count === table.capacity;
            const isSelected = selectedTableId === table.id;
            const isHighlighted = highlightedTableId === table.id;
            const isMoved = movedSet.has(table.id);

            let bg = '#EBD9B3';
            let fg = '#543E1A';
            let border = '1px solid rgba(38, 13, 22, 0.12)';
            let shadow = 'none';

            if (isOver) {
              bg = '#B42E2E';
              fg = '#FFFFFF';
              border = '2px solid #751919';
            } else if (isSelected || isHighlighted) {
              bg = '#FF9015';
              fg = '#260D16';
              border = '2px solid #260D16';
              shadow = '0 0 0 4px rgba(255, 144, 21, 0.34)';
            } else if (isFull) {
              bg = '#781D3B';
              fg = '#FFFFFF';
            } else if (count > 0) {
              bg = '#D9B86E';
              fg = '#34230B';
            }

            return (
              <button
                key={table.id}
                type="button"
                className={isMoved ? 'sf-table-pulse' : ''}
                onClick={() => onTableSelect(table.id)}
                title={`${table.label} · ${count}/${table.capacity} seated · ${table.zone}${
                  table.wheelchairAccessible ? ' · Accessible' : ''
                }${table.draughty ? ' · Near AC vent' : ''}`}
                aria-label={`${table.label}, ${count} of ${table.capacity} seats occupied${
                  table.wheelchairAccessible ? ', wheelchair accessible' : ''
                }${table.draughty ? ', near AC vent' : ''}${isOver ? ', over capacity' : ''}`}
                aria-pressed={isSelected}
                style={{
                  position: 'relative',
                  width: compact ? 30 : '100%',
                  maxWidth: compact ? 30 : 58,
                  minWidth: compact ? 28 : 44,
                  minHeight: compact ? 28 : 44,
                  aspectRatio: '1 / 1',
                  borderRadius: table.shape === 'round' ? '50%' : 10,
                  background: bg,
                  color: fg,
                  border,
                  boxShadow: shadow,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 2,
                  transition: 'transform 140ms ease, background-color 160ms ease, box-shadow 160ms ease',
                }}
              >
                {!compact && (
                  <>
                    <span style={{ fontSize: 10.5, fontWeight: 700, lineHeight: 1.05 }}>
                      {table.number}
                    </span>
                    <span style={{ fontSize: 9, fontWeight: 600, opacity: 0.9, marginTop: 1 }}>
                      {count}/{table.capacity}
                    </span>
                    {table.wheelchairAccessible && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: -4,
                          right: -4,
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          background: 'var(--plum)',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Accessibility size={9} />
                      </span>
                    )}
                    {table.draughty && !isOver && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          bottom: -4,
                          right: -4,
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          background: '#3B5868',
                          color: '#FFFFFF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Wind size={9} />
                      </span>
                    )}
                    {isOver && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: -4,
                          left: -4,
                          width: 15,
                          height: 15,
                          borderRadius: '50%',
                          background: '#260D16',
                          color: '#FF9015',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <AlertTriangle size={9} />
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom landmarks: Entrance & Buffet */}
      {!compact && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              background: '#FFFFFF',
              border: '1px solid var(--border-strong)',
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--plum)',
            }}
          >
            {entryZone?.name || 'Grand Entrance'} (Step-free ramp)
          </span>
          <span
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              background: '#FFFFFF',
              border: '1px solid var(--border-strong)',
              fontSize: 11,
              fontWeight: 600,
              color: 'var(--text-muted)',
            }}
          >
            {buffetZone?.name || 'Buffet Pavilion'}
          </span>
        </div>
      )}

      {/* Compact legend */}
      {!compact && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            paddingTop: 10,
            borderTop: '1px solid var(--border-strong)',
            fontSize: 11,
            color: 'var(--text-muted)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#EBD9B3' }} />
            Available
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#D9B86E' }} />
            Occupied
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#781D3B' }} />
            Full
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#FF9015' }} />
            Selected
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#B42E2E' }} />
            Over capacity
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Accessibility size={11} color="#260D16" /> Wheelchair
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Wind size={11} color="#3B5868" /> AC vent
          </span>
        </div>
      )}
    </div>
  );
}
