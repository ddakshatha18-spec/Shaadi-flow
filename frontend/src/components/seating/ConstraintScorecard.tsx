import React from 'react';
import {
  Accessibility,
  CheckCircle2,
  Clock,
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

export const DEFAULT_CONSTRAINT_SCORECARD: ConstraintScorecardItem[] = [
  {
    key: 'draught_comfort',
    title: 'Draught and comfort',
    status: 'awaiting',
    guestCount: null,
    explanation: 'Awaiting optimizer results from the backend to verify warm-zone and AC-vent comfort rules.',
  },
  {
    key: 'accessibility',
    title: 'Accessibility',
    status: 'awaiting',
    guestCount: null,
    explanation: 'Awaiting optimizer results and venue suitability metadata (wheelchair, hearing, vision).',
  },
  {
    key: 'separation',
    title: 'Guest separation',
    status: 'awaiting',
    guestCount: null,
    explanation: 'Awaiting optimizer results and backend relationship fields for separation constraints.',
  },
  {
    key: 'capacity',
    title: 'Table capacity',
    status: 'awaiting',
    guestCount: null,
    explanation: 'Awaiting optimizer output to confirm every table stays within its seat capacity.',
  },
  {
    key: 'family_preferences',
    title: 'Family cohesion and preferences',
    status: 'awaiting',
    guestCount: null,
    explanation: 'Awaiting optimizer score and diagnostics for family grouping and seating preferences.',
  },
];

interface ConstraintScorecardProps {
  items?: ConstraintScorecardItem[];
  compact?: boolean;
}

export function ConstraintScorecard({
  items = DEFAULT_CONSTRAINT_SCORECARD,
  compact = false,
}: ConstraintScorecardProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 8 : 10 }}>
      {items.map((item) => {
        const Icon = CATEGORY_ICONS[item.key];
        const statusMeta =
          item.status === 'pass'
            ? { label: 'Pass', badge: 'sf-badge--confirmed', StatusIcon: CheckCircle2 }
            : item.status === 'fail'
            ? { label: 'Needs review', badge: 'sf-badge--declined', StatusIcon: XCircle }
            : { label: 'Awaiting results', badge: 'sf-badge--neutral', StatusIcon: Clock };
        const StatusIcon = statusMeta.StatusIcon;

        return (
          <div
            key={item.key}
            style={{
              background: 'var(--ivory)',
              border: '1px solid var(--border)',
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
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--plum)',
                }}
              >
                <Icon size={15} />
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

            {(item.guestCount !== null || item.suggestedAction) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  fontSize: 11.5,
                  color: 'var(--text-subtle)',
                  paddingTop: 4,
                  borderTop: '1px dashed var(--border-strong)',
                }}
              >
                <span>
                  {item.guestCount !== null
                    ? `${item.guestCount} guest${item.guestCount === 1 ? '' : 's'} involved`
                    : ''}
                </span>
                {item.suggestedAction && (
                  <span style={{ color: 'var(--burgundy)', fontWeight: 600 }}>
                    {item.suggestedAction}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
