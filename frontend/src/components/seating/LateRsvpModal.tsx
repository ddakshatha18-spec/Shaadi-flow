import React, { useState } from 'react';
import { ArrowRight, Clock, UserPlus, X } from 'lucide-react';
import type { AccessibilityNeed, AgeGroup, ComfortPref, LateRsvpDraft } from '../../types';

interface LateRsvpModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Structure-only Late RSVP experience.
 * Person 2 provides `add_rsvp(...)` in backend/optimizer.py,
 * but Person 3 has not yet exposed a corresponding FastAPI endpoint.
 * Do NOT fake re-optimization results here.
 */
export function LateRsvpModal({ open, onClose }: LateRsvpModalProps) {
  const [draft, setDraft] = useState<LateRsvpDraft>({
    familyName: '',
    guestCount: 4,
    accessibility: 'none',
    comfortPref: 'any',
    ageGroup: 'adult',
    notes: '',
  });
  const [staged, setStaged] = useState<LateRsvpDraft | null>(null);

  if (!open) return null;

  const handleStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.familyName.trim()) return;
    setStaged({ ...draft });
  };

  return (
    <div className="sf-backdrop" onClick={onClose}>
      <div className="sf-modal sf-modal--lg" onClick={(e) => e.stopPropagation()}>
        <div className="sf-modal__header">
          <div>
            <h2 className="sf-modal__title">Late RSVP Request</h2>
            <p className="sf-muted" style={{ fontSize: 12.5, marginTop: 4 }}>
              Prepare late-arriving family details and review seating impact once the backend
              exposes Person 2&apos;s <code>add_rsvp</code> endpoint.
            </p>
          </div>
          <button type="button" className="sf-btn sf-btn--ghost sf-btn--sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            marginBottom: 18,
            padding: '10px 14px',
            borderRadius: 12,
            background: 'var(--warning-bg)',
            border: '1px solid #EBD1A0',
            fontSize: 12.5,
            color: '#6C4A10',
            display: 'flex',
            alignItems: 'flex-start',
            gap: 8,
            lineHeight: 1.45,
          }}
        >
          <Clock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            <strong>Awaiting backend endpoint:</strong> Re-optimization is disabled until Person 3
            wires Person 2&apos;s <code>add_rsvp</code> optimizer function into FastAPI. Submitting
            below previews the review layout without modifying backend seating.
          </span>
        </div>

        <form onSubmit={handleStage} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sf-grid-2" style={{ gap: 12 }}>
            <div className="sf-field">
              <label className="sf-label" htmlFor="lr-family">
                Family / group name
              </label>
              <input
                id="lr-family"
                className="sf-input"
                required
                value={draft.familyName}
                onChange={(e) => setDraft({ ...draft, familyName: e.target.value })}
                placeholder="e.g. Sharma Family"
              />
            </div>
            <div className="sf-field">
              <label className="sf-label" htmlFor="lr-count">
                Number of guests
              </label>
              <input
                id="lr-count"
                type="number"
                min={1}
                max={20}
                className="sf-input"
                value={draft.guestCount}
                onChange={(e) =>
                  setDraft({ ...draft, guestCount: Math.max(1, Number(e.target.value) || 1) })
                }
              />
            </div>
          </div>

          <div className="sf-grid-3" style={{ gap: 12 }}>
            <div className="sf-field">
              <label className="sf-label" htmlFor="lr-age">
                Primary age group
              </label>
              <select
                id="lr-age"
                className="sf-select"
                value={draft.ageGroup}
                onChange={(e) => setDraft({ ...draft, ageGroup: e.target.value as AgeGroup })}
              >
                <option value="adult">Adult</option>
                <option value="senior">Senior / elderly</option>
                <option value="child">Child</option>
              </select>
            </div>
            <div className="sf-field">
              <label className="sf-label" htmlFor="lr-access">
                Accessibility requirement
              </label>
              <select
                id="lr-access"
                className="sf-select"
                value={draft.accessibility}
                onChange={(e) =>
                  setDraft({ ...draft, accessibility: e.target.value as AccessibilityNeed })
                }
              >
                <option value="none">None</option>
                <option value="wheelchair">Wheelchair</option>
                <option value="hearing">Hearing</option>
                <option value="vision">Vision</option>
              </select>
            </div>
            <div className="sf-field">
              <label className="sf-label" htmlFor="lr-comfort">
                Comfort preference
              </label>
              <select
                id="lr-comfort"
                className="sf-select"
                value={draft.comfortPref}
                onChange={(e) =>
                  setDraft({ ...draft, comfortPref: e.target.value as ComfortPref })
                }
              >
                <option value="any">Any zone</option>
                <option value="front">Front / near stage</option>
                <option value="middle">Middle</option>
                <option value="back">Back</option>
                <option value="aisle">Aisle / warm area</option>
              </select>
            </div>
          </div>

          <div className="sf-field">
            <label className="sf-label" htmlFor="lr-notes">
              Special notes
            </label>
            <textarea
              id="lr-notes"
              className="sf-textarea"
              style={{ minHeight: 68 }}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              placeholder="Away from AC vents, keep together with relatives, dietary needs..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="submit" className="sf-btn sf-btn--secondary sf-btn--sm">
              <UserPlus size={14} />
              Preview impact layout
            </button>
            <button
              type="button"
              className="sf-btn sf-btn--primary sf-btn--sm"
              disabled
              title="Awaiting backend add_rsvp endpoint from Person 3"
            >
              Re-optimize seating (pending API)
            </button>
          </div>
        </form>

        {/* Impact review structure (awaiting real backend response) */}
        <div
          style={{
            marginTop: 22,
            paddingTop: 18,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: 17, color: 'var(--plum)' }}>Seating impact review</h3>
            <span className="sf-badge sf-badge--neutral">Awaiting backend result</span>
          </div>

          <div className="sf-grid-2" style={{ gap: 10 }}>
            <div className="sf-alert-item">
              <div className="sf-alert-item__title">Newly added guests</div>
              <div className="sf-alert-item__detail">
                {staged
                  ? `${staged.familyName} · ${staged.guestCount} guest(s) (${staged.accessibility}, ${staged.comfortPref}) — not submitted to backend.`
                  : 'Will list confirmed late-RSVP guests included in the run.'}
              </div>
            </div>
            <div className="sf-alert-item">
              <div className="sf-alert-item__title">Existing assignments preserved</div>
              <div className="sf-alert-item__detail">
                Will show retention status once the backend returns the optimizer&apos;s{' '}
                <code>changes</code> array.
              </div>
            </div>
            <div className="sf-alert-item">
              <div className="sf-alert-item__title">
                Guests who changed tables <ArrowRight size={11} style={{ display: 'inline' }} />
              </div>
              <div className="sf-alert-item__detail">
                Previous and new table/seat numbers will appear here from <code>changes</code>.
              </div>
            </div>
            <div className="sf-alert-item">
              <div className="sf-alert-item__title">Remaining constraints</div>
              <div className="sf-alert-item__detail">
                Will display <code>diagnostics</code> and <code>excluded_guest_ids</code> returned
                by the solver.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
