import React, { useState } from 'react';
import { ArrowRight, Loader2, Plus, Trash2, Undo2, UserPlus, X } from 'lucide-react';
import type {
  AccessibilityNeed,
  AgeGroup,
  ComfortPref,
  DietaryPref,
  LateRsvpMemberDraft,
  Venue,
} from '../../types';
import { useAppState, type LateRsvpBatchSummary } from '../../hooks/useAppState';
import { LATE_RSVP_DEMO_FAMILY } from '../../data/mockData';

interface LateRsvpModalProps {
  open: boolean;
  venue: Venue;
  onClose: () => void;
  onCompleted?: (movedTableIds: string[]) => void;
}

function makeBlankMember(index: number): LateRsvpMemberDraft {
  return {
    id: `m-${Date.now()}-${index}`,
    name: '',
    email: '',
    phone: '',
    ageGroup: 'adult',
    accessibility: 'none',
    comfortPref: 'front',
    dietary: 'veg',
    notes: '',
  };
}

export function LateRsvpModal({ open, venue, onClose, onCompleted }: LateRsvpModalProps) {
  const { submitLateRsvpBatch, undoLastPlanChange, canUndoPlan, optimizing, dataSource, guests } =
    useAppState();

  const [familyName, setFamilyName] = useState('');
  const [members, setMembers] = useState<LateRsvpMemberDraft[]>([makeBlankMember(1)]);
  const [progress, setProgress] = useState<{ current: number; total: number; name: string } | null>(
    null
  );
  const [summary, setSummary] = useState<LateRsvpBatchSummary | null>(null);

  if (!open) return null;

  const updateMember = (id: string, patch: Partial<LateRsvpMemberDraft>) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeMember = (id: string) => {
    setMembers((prev) => (prev.length > 1 ? prev.filter((m) => m.id !== id) : prev));
  };

  const loadDemoFamily = () => {
    setFamilyName(LATE_RSVP_DEMO_FAMILY.familyName);
    setMembers(
      LATE_RSVP_DEMO_FAMILY.members.map((m, idx) => ({
        ...m,
        id: `demo-${Date.now()}-${idx}`,
      }))
    );
    setSummary(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validMembers = members.filter((m) => m.name.trim());
    if (!familyName.trim() || validMembers.length === 0) return;

    setSummary(null);
    const res = await submitLateRsvpBatch(
      familyName.trim(),
      validMembers,
      venue,
      (current, total, name) => setProgress({ current, total, name })
    );
    setProgress(null);
    if (res) {
      setSummary(res);
      onCompleted?.(res.movedTableIds);
    }
  };

  const guestNameById = new Map(guests.map((g) => [String(g.id), g.name]));

  return (
    <div className="sf-backdrop" onClick={onClose}>
      <div className="sf-modal sf-modal--lg" onClick={(e) => e.stopPropagation()}>
        <div className="sf-modal__header">
          <div>
            <h2 className="sf-modal__title">A family just RSVP&apos;d</h2>
            <p className="sf-muted" style={{ fontSize: 13, marginTop: 4 }}>
              Add each family member and we&apos;ll seat them while keeping as many existing seats
              unchanged as possible.
            </p>
          </div>
          <button
            type="button"
            className="sf-btn sf-btn--ghost sf-btn--sm"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="sf-field" style={{ flex: 1, minWidth: 220 }}>
              <label className="sf-label" htmlFor="lr-fam-name">
                Family name
              </label>
              <input
                id="lr-fam-name"
                className="sf-input"
                required
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                placeholder="e.g. Sharma Family"
              />
            </div>

            {dataSource === 'mock' && (
              <button
                type="button"
                className="sf-btn sf-btn--secondary sf-btn--sm"
                onClick={loadDemoFamily}
                disabled={optimizing}
              >
                Load sample family (4)
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 300, overflowY: 'auto', paddingRight: 4 }}>
            {members.map((member, index) => (
              <div
                key={member.id}
                style={{
                  background: 'var(--ivory)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--plum)' }}>
                    Member {index + 1}
                  </span>
                  {members.length > 1 && (
                    <button
                      type="button"
                      className="sf-btn sf-btn--ghost sf-btn--sm"
                      style={{ padding: 4, minHeight: 28 }}
                      aria-label={`Remove member ${index + 1}`}
                      onClick={() => removeMember(member.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="sf-grid-2" style={{ gap: 10 }}>
                  <input
                    className="sf-input"
                    required
                    placeholder="Full name"
                    value={member.name}
                    onChange={(e) => updateMember(member.id, { name: e.target.value })}
                  />
                  <input
                    className="sf-input"
                    type="email"
                    placeholder="Email (optional in demo)"
                    value={member.email}
                    onChange={(e) => updateMember(member.id, { email: e.target.value })}
                  />
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: 8,
                  }}
                >
                  <select
                    className="sf-select"
                    aria-label="Age group"
                    value={member.ageGroup}
                    onChange={(e) =>
                      updateMember(member.id, { ageGroup: e.target.value as AgeGroup })
                    }
                  >
                    <option value="adult">Adult</option>
                    <option value="senior">Senior</option>
                    <option value="child">Child</option>
                  </select>
                  <select
                    className="sf-select"
                    aria-label="Accessibility"
                    value={member.accessibility}
                    onChange={(e) =>
                      updateMember(member.id, {
                        accessibility: e.target.value as AccessibilityNeed,
                      })
                    }
                  >
                    <option value="none">No access need</option>
                    <option value="wheelchair">Wheelchair</option>
                    <option value="hearing">Hearing</option>
                    <option value="vision">Vision</option>
                  </select>
                  <select
                    className="sf-select"
                    aria-label="Comfort preference"
                    value={member.comfortPref}
                    onChange={(e) =>
                      updateMember(member.id, { comfortPref: e.target.value as ComfortPref })
                    }
                  >
                    <option value="front">Near stage</option>
                    <option value="middle">Middle</option>
                    <option value="back">Back</option>
                    <option value="aisle">Aisle / warm</option>
                    <option value="any">Any area</option>
                  </select>
                  <select
                    className="sf-select"
                    aria-label="Dietary preference"
                    value={member.dietary}
                    onChange={(e) =>
                      updateMember(member.id, { dietary: e.target.value as DietaryPref })
                    }
                  >
                    <option value="veg">Veg</option>
                    <option value="jain">Jain</option>
                    <option value="non-veg">Non-veg</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="sf-btn sf-btn--secondary sf-btn--sm"
              disabled={optimizing}
              onClick={() => setMembers((prev) => [...prev, makeBlankMember(prev.length + 1)])}
            >
              <Plus size={14} /> Add another member
            </button>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {progress && (
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--burgundy)' }}>
                  Seating member {progress.current} of {progress.total}…
                </span>
              )}
              <button
                type="submit"
                className="sf-btn sf-btn--primary"
                disabled={optimizing}
              >
                {optimizing ? <Loader2 size={15} className="sf-spin" /> : <UserPlus size={15} />}
                <span>
                  {optimizing
                    ? 'Finding seats...'
                    : `Seat ${members.length} guest${members.length === 1 ? '' : 's'}`}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* Before / After summary */}
        {summary && (
          <div
            style={{
              marginTop: 20,
              paddingTop: 18,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h3 style={{ fontSize: 18, color: 'var(--plum)' }}>
                What changed for {summary.familyName}
              </h3>
              {canUndoPlan && (
                <button
                  type="button"
                  className="sf-btn sf-btn--secondary sf-btn--sm"
                  onClick={() => {
                    undoLastPlanChange();
                    setSummary(null);
                  }}
                >
                  <Undo2 size={13} /> Undo
                </button>
              )}
            </div>

            <div className="sf-grid-2" style={{ gap: 10 }}>
              <div className="sf-alert-item">
                <div className="sf-alert-item__title">
                  Newly seated ({summary.addedGuests.length})
                </div>
                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
                  {summary.addedGuests.map((a, i) => (
                    <div key={i}>
                      <strong>{a.name}</strong> →{' '}
                      {a.tableId ? `${a.tableId}, Seat ${a.seatNumber ?? 1}` : 'Needs manual seat'}
                    </div>
                  ))}
                </div>
              </div>

              <div className="sf-alert-item">
                <div className="sf-alert-item__title">
                  Existing guests moved ({summary.changes.length})
                </div>
                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
                  {summary.changes.length === 0 ? (
                    <div className="sf-muted">
                      Everyone else kept their original seat!
                    </div>
                  ) : (
                    summary.changes.map((c, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <strong>
                          {guestNameById.get(String(c.guestId)) || `Guest ${c.guestId}`}
                        </strong>
                        <span>
                          {String(c.from.tableId)} S{c.from.seatNumber ?? '—'}
                        </span>
                        <ArrowRight size={12} />
                        <span>
                          {String(c.to.tableId)} S{c.to.seatNumber ?? '—'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {summary.diagnostics.length > 0 && (
              <div className="sf-alert-item" style={{ background: '#FEF6F5', borderColor: '#EDCACA' }}>
                <div className="sf-alert-item__title">Notes</div>
                <div className="sf-alert-item__detail">{summary.diagnostics.join(' · ')}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
