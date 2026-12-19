import React from 'react';
import {
  Accessibility,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  Table2,
  Users,
  Wind,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { ConstraintCategoryKey, ConstraintScorecardItem } from '../../types';

const CATEGORY_ICONS: Record<ConstraintCategoryKey, LucideIcon> = {
  draught_comfort: Wind,
  accessibility: Accessibility,
  separation: ShieldAlert,
  capacity: Table2,
  family_preferences: Users,
};

interface ConstraintScorecardProps {
  items: ConstraintScorecardItem[];
  onShowOnMap?: (tableId: string) => void;
  compact?: boolean;
}

export function ConstraintScorecard({
  items,
  onShowOnMap,
  compact = false,
}: ConstraintScorecardProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 10 }}>
      {items.map((item) => {
        const Icon = CATEGORY_ICONS[item.key];
        const statusMeta =
          item.status === 'pass'
            ? { label: 'All good', badge: 'sf-badge--confirmed', StatusIcon: CheckCircle2 }
            : item.status === 'fail'
            ? { label: 'Needs attention', badge: 'sf-badge--declined', StatusIcon: XCircle }
            : {
                label: item.sourceLabel === 'Needs guest relationship data' ? 'Unavailable' : 'Not yet',
                badge: 'sf-badge--neutral',
                StatusIcon: Clock,
              };
        const StatusIcon = statusMeta.StatusIcon;
        const firstTable = item.affectedTableIds?.[0];

        return (
          <div
            key={item.key}
            style={{
              background: item.status === 'fail' ? '#FEF6F5' : 'var(--ivory)',
              border: item.status === 'fail' ? '1px solid #EDCACA' : '1px solid var(--border)',
              borderRadius: 12,
              padding: compact ? '10px 12px' : '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--plum)',
                }}
              >
                <Icon size={14} />
                <span>{item.title}</span>
              </div>

              <span className={`sf-badge ${statusMeta.badge}`}>
                <StatusIcon size={11} />
                {statusMeta.label}
              </span>
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              {item.explanation}
            </div>

            {(item.sourceLabel || (item.status === 'fail' && firstTable && onShowOnMap)) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingTop: 5,
                  borderTop: '1px dashed var(--border-strong)',
                  fontSize: 11,
                  color: 'var(--text-subtle)',
                  flexWrap: 'wrap',
                }}
              >
                <span>{item.sourceLabel || ''}</span>
                {item.status === 'fail' && firstTable && onShowOnMap && (
                  <button
                    type="button"
                    className="sf-btn sf-btn--secondary sf-btn--sm"
                    style={{ minHeight: 28, padding: '3px 10px', fontSize: 11 }}
                    onClick={() => onShowOnMap(firstTable)}
                  >
                    <MapPin size={11} />
                    <span>Show on map ({firstTable})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
