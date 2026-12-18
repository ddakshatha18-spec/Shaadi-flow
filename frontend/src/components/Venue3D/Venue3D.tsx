import React from 'react';
import { Box, Compass, Layers } from 'lucide-react';
import type { Venue3DProps } from '../../types';

/**
 * INTEGRATION PLACEHOLDER for Person 1's interactive 3D Venue component.
 * ----------------------------------------------------------------------
 * AGREED COMPONENT CONTRACT (DO NOT CHANGE):
 *
 *   <Venue3D
 *     venue={venueData}
 *     assignments={seatingAssignments}
 *     selectedTableId={selectedTableId}
 *     onTableSelect={handleTableSelect}
 *   />
 *
 * Coordinate system: X/Z = floor plane, Y = height.
 * SeatingAssignment shape: { guestId, tableId, seatNumber }.
 *
 * Fake 2D circular table visualization has been removed so no fabricated
 * table coordinates, occupancy, or constraint states are displayed.
 * Replace this file's implementation once Person 1 delivers the 3D module.
 */
interface Venue3DWrapperProps extends Venue3DProps {
  /** Compact variant for overview and read-only preview cards */
  compact?: boolean;
  /** Optional subtitle context */
  hint?: string;
}

export function Venue3D({
  venue,
  assignments,
  selectedTableId,
  compact = false,
  hint,
}: Venue3DWrapperProps) {
  return (
    <div
      style={{
        background: 'linear-gradient(160deg, #FBF3E5 0%, #F2E6D2 100%)',
        border: '1.5px dashed var(--border-strong)',
        borderRadius: compact ? '14px' : '18px',
        padding: compact ? '26px 20px' : '48px 32px',
        minHeight: compact ? 190 : 420,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: compact ? 10 : 14,
      }}
      role="region"
      aria-label={`3D venue placeholder for ${venue.name}`}
      data-venue-id={venue.id}
      data-assignment-count={assignments.length}
      data-selected-table={selectedTableId ?? ''}
    >
      <div
        style={{
          width: compact ? 44 : 60,
          height: compact ? 44 : 60,
          borderRadius: compact ? 12 : 16,
          background: 'var(--plum)',
          color: 'var(--orange)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 8px 20px rgba(38, 13, 22, 0.14)',
        }}
      >
        <Box size={compact ? 22 : 28} strokeWidth={1.7} />
      </div>

      <div>
        <div
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: compact ? 18 : 24,
            fontWeight: 700,
            color: 'var(--plum)',
            marginBottom: 4,
          }}
        >
          Interactive 3D Venue
        </div>
        <p
          style={{
            fontSize: compact ? 12 : 13.5,
            color: 'var(--text-muted)',
            maxWidth: 440,
            lineHeight: 1.55,
          }}
        >
          {hint ||
            `Awaiting Person 1’s Venue3D component for ${venue.name} (${venue.hallName}). No simulated table layout or fake seating coordinates are rendered here.`}
        </p>
      </div>

      {!compact && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginTop: 6,
            }}
          >
            <span className="sf-badge sf-badge--neutral">
              <Compass size={12} />
              X / Z floor · Y height
            </span>
            <span className="sf-badge sf-badge--neutral">
              <Layers size={12} />
              {assignments.length} backend assignment{assignments.length === 1 ? '' : 's'} passed
            </span>
            {selectedTableId && (
              <span className="sf-badge sf-badge--orange">
                Selected: {selectedTableId}
              </span>
            )}
          </div>

          <div
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(255, 255, 255, 0.72)',
              border: '1px solid var(--border)',
              fontSize: 11.5,
              color: 'var(--text-muted)',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              maxWidth: '100%',
              overflowX: 'auto',
            }}
          >
            {
              '<Venue3D venue={venueData} assignments={seatingAssignments} selectedTableId={selectedTableId} onTableSelect={handleTableSelect} />'
            }
          </div>
        </>
      )}
    </div>
  );
}
