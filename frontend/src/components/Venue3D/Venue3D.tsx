import React from 'react';
import { VenueFloorPlan2D } from './VenueFloorPlan2D';
import type { Venue3DProps } from '../../types';

/**
 * PLACEHOLDER SLOT for Person 1's real interactive 3D Venue component.
 * --------------------------------------------------------------------
 * AGREED PROP CONTRACT (DO NOT CHANGE):
 *
 *   <Venue3D
 *     venue={venueData}
 *     assignments={seatingAssignments}
 *     selectedTableId={selectedTableId}
 *     onTableSelect={handleTableSelect}
 *   />
 *
 * Renders the separate VenueFloorPlan2D component until Person 1 delivers
 * the real 3D module. When replacing this file, VenueFloorPlan2D stays intact.
 */
interface Venue3DInternalProps extends Venue3DProps {
  compact?: boolean;
  highlightedTableId?: string | null;
  movedTableIds?: string[];
  /** Kept optional for compatibility with existing calls */
  hint?: string;
}

export function Venue3D({
  venue,
  assignments,
  selectedTableId,
  onTableSelect,
  compact = false,
  highlightedTableId = null,
  movedTableIds = [],
}: Venue3DInternalProps) {
  return (
    <VenueFloorPlan2D
      venue={venue}
      assignments={assignments}
      selectedTableId={selectedTableId}
      onTableSelect={onTableSelect}
      compact={compact}
      highlightedTableId={highlightedTableId}
      movedTableIds={movedTableIds}
    />
  );
}
