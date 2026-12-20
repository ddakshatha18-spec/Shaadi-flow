import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from 'react-oidc-context';
import type {
  ActivityItem,
  AuthUser,
  BackendSeatingStats,
  FamilyTodo,
  Guest,
  LateRsvpMemberDraft,
  OptimizerChange,
  OptimizerResult,
  RsvpStatus,
  SeatingAssignment,
  SeatingSnapshot,
  TeamMember,
  UserRole,
  Venue,
  Wedding,
} from '../types';
import {
  INITIAL_ACTIVITIES,
  INITIAL_FAMILY_TODOS,
  INITIAL_TEAM,
  INITIAL_VENUES,
  INITIAL_WEDDINGS,
  MOCK_GUESTS_SEED,
  deriveAssignmentsFromGuests,
} from '../data/mockData';
import { setAccessTokenGetter } from '../api/client';
import {
  checkInGuest as apiCheckInGuest,
  fetchAllGuests,
  fetchGuestConstraints,
  patchGuest as apiPatchGuest,
  updateGuestRsvp as apiUpdateRsvp,
} from '../api/guestsApi';
import {
  checkBackendHealth,
  fetchPublishedSeating,
  fetchSeatingAssignments,
  fetchSeatingStats,
  formatTableId,
  publishSeatingPlan,
  runBackendOptimize,
  submitBackendLateRsvp,
} from '../api/seatingApi';
import { mockAddLateRsvpGuest, mockAutoArrangeSeating } from '../services/mockOptimizerService';
import { authService } from '../services/authService';
import {
  buildCognitoLogoutUrl,
  clearOidcSelection,
  consumePendingOidcSelection,
  getActiveOidcSelection,
} from '../config/cognito';

export interface ToastItem {
  id: string;
  message: string;
  kind: 'info' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface LateRsvpBatchSummary {
  familyName: string;
  addedGuests: Array<{ name: string; tableId: string | null; seatNumber: number | null }>;
  changes: OptimizerChange[];
  diagnostics: string[];
  status: OptimizerResult['status'];
  movedTableIds: string[];
}

export interface PublishedPlanSnapshot {
  weddingCode: string;
  publishedAt: string;
  plannerName: string;
  optimizationRun: number | null;
  assignments: SeatingAssignment[];
}

const PUBLISHED_PLANS_KEY = 'shaadiflow_published_plans_v1';

function readStoredPublishedPlans(): Record<string, PublishedPlanSnapshot> {
  try {
    const raw = window.localStorage.getItem(PUBLISHED_PLANS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PublishedPlanSnapshot>) : {};
  } catch {
    return {};
  }
}

function writeStoredPublishedPlans(plans: Record<string, PublishedPlanSnapshot>): void {
  try {
    window.localStorage.setItem(PUBLISHED_PLANS_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota errors
  }
}

interface AppContextValue {
  // Auth
  user: AuthUser | null;
  login: (email: string, role: UserRole, weddingCode?: string) => AuthUser;
  register: (params: {
    name: string;
    email: string;
    phone?: string;
    role: UserRole;
    companyName?: string;
    weddingCode?: string;
  }) => AuthUser;
  updateProfile: (patch: Partial<AuthUser>) => void;
  logout: () => void;

  // Backend status & data source
  backendOnline: boolean;
  backendLoading: boolean;
  dataSource: 'backend' | 'mock';
  backendStats: BackendSeatingStats | null;
  optimizerResult: OptimizerResult | null;
  optimizing: boolean;
  movedTableIds: string[];
  canUndoPlan: boolean;
  refreshFromBackend: () => Promise<void>;
  runOptimization: (venue: Venue, forceReoptimize?: boolean) => Promise<OptimizerResult | null>;
  submitLateRsvpBatch: (
    familyName: string,
    members: LateRsvpMemberDraft[],
    venue: Venue,
    onProgress?: (current: number, total: number, memberName: string) => void
  ) => Promise<LateRsvpBatchSummary | null>;
  undoLastPlanChange: () => void;
  clearMovedTables: () => void;

  // Core entities
  weddings: Wedding[];
  venues: Venue[];
  guests: Guest[];
  assignments: SeatingAssignment[];
  activities: ActivityItem[];
  team: TeamMember[];
  familyTodos: FamilyTodo[];

  // Actions
  addWedding: (wedding: Omit<Wedding, 'id' | 'code' | 'daysUntil'>) => Wedding;
  addVenue: (venue: Venue) => void;
  updateGuestRsvp: (guestId: number, status: RsvpStatus) => Promise<void>;
  bulkConfirmGuests: (guestIds: number[]) => Promise<void>;
  checkInGuest: (guestId: number, checkedIn?: boolean) => Promise<void>;
  updateGuestNotes: (guestId: number, notes: string) => Promise<void>;
  assignGuestTable: (guestId: number, tableId: number | null, seatNumber: number | null) => Promise<void>;
  addMockGuest: (guest: Omit<Guest, 'id' | 'createdAt' | 'source'>) => void;
  importMockGuests: (rows: Array<Omit<Guest, 'id' | 'createdAt' | 'source'>>) => void;
  publishWeddingSeating: (weddingId: string) => void;
  getPublishedPlan: (weddingCode: string) => PublishedPlanSnapshot | null;
  loadPublishedPlan: (weddingCode: string) => Promise<PublishedPlanSnapshot | null>;
  toggleFamilyTodo: (todoId: string) => void;
  addFamilyTodo: (label: string) => void;
  addTeamMember: (member: Omit<TeamMember, 'id'>) => void;
  logActivity: (text: string, weddingId?: string) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (
    message: string,
    kind?: 'info' | 'error',
    action?: { label: string; onAction: () => void }
  ) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function parseTableNum(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const oidcAuth = useAuth();
  const [user, setUser] = useState<AuthUser | null>(() => authService.getSession());
  const [backendOnline, setBackendOnline] = useState(false);
  const [backendLoading, setBackendLoading] = useState(true);
  const [dataSource, setDataSource] = useState<'backend' | 'mock'>('mock');
  const [backendStats, setBackendStats] = useState<BackendSeatingStats | null>(null);
  const [optimizerResult, setOptimizerResult] = useState<OptimizerResult | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [movedTableIds, setMovedTableIds] = useState<string[]>([]);
  const [undoSnapshot, setUndoSnapshot] = useState<SeatingSnapshot | null>(null);

  const [rawWeddings, setRawWeddings] = useState<Wedding[]>(INITIAL_WEDDINGS);
  const [venues, setVenues] = useState<Venue[]>(INITIAL_VENUES);
  const [guests, setGuests] = useState<Guest[]>(MOCK_GUESTS_SEED);
  const [customAssignments, setCustomAssignments] = useState<SeatingAssignment[] | null>(null);
  const [publishedPlans, setPublishedPlans] = useState<Record<string, PublishedPlanSnapshot>>(
    () => readStoredPublishedPlans()
  );
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);
  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [familyTodos, setFamilyTodos] = useState<FamilyTodo[]>(INITIAL_FAMILY_TODOS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (
      message: string,
      kind: 'info' | 'error' = 'info',
      action?: { label: string; onAction: () => void }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, message, kind, actionLabel: action?.label, onAction: action?.onAction },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, action ? 6500 : 3800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logActivity = useCallback(
    (text: string, weddingId?: string) => {
      const actor = user?.name || 'Priya Sharma';
      setActivities((prev) => [
        { id: `act-${Date.now()}`, weddingId, text, timeAgo: 'Just now', actor },
        ...prev,
      ]);
    },
    [user?.name]
  );

  const flashMovedTables = useCallback((ids: string[]) => {
    const unique = Array.from(new Set(ids));
    setMovedTableIds(unique);
    if (unique.length > 0) {
      window.setTimeout(() => {
        setMovedTableIds((curr) => (curr === unique ? [] : curr));
      }, 6500);
    }
  }, []);

  const refreshFromBackend = useCallback(async () => {
    setBackendLoading(true);
    try {
      const healthy = await checkBackendHealth();
      setBackendOnline(healthy);
      if (!healthy) {
        setDataSource('mock');
        return;
      }

      const [remoteGuests, remoteStats] = await Promise.all([
        fetchAllGuests(200),
        fetchSeatingStats().catch(() => null),
      ]);

      setBackendStats(remoteStats);

      if (remoteGuests.length > 0) {
        let hydratedGuests = remoteGuests;
        try {
          const constraints = await fetchGuestConstraints();
          const sepMap = new Map<number, Set<number>>();
          constraints.forEach((c) => {
            if (c.type !== 'must_separate') return;
            const a = sepMap.get(c.guest_id) ?? new Set<number>();
            a.add(c.target_guest_id);
            sepMap.set(c.guest_id, a);
            const b = sepMap.get(c.target_guest_id) ?? new Set<number>();
            b.add(c.guest_id);
            sepMap.set(c.target_guest_id, b);
          });
          hydratedGuests = remoteGuests.map((g) => {
            const sep = sepMap.get(g.id);
            return sep ? { ...g, mustSeparateFrom: Array.from(sep) } : g;
          });
        } catch {
          // Leave mustSeparateFrom undefined if constraints endpoint fails
        }
        setGuests(hydratedGuests);
        setDataSource('backend');
        try {
          const remoteSeating = await fetchSeatingAssignments();
          setCustomAssignments(remoteSeating.length > 0 ? remoteSeating : null);
        } catch {
          setCustomAssignments(null);
        }
      } else {
        setDataSource('mock');
      }
    } catch {
      setBackendOnline(false);
      setDataSource('mock');
    } finally {
      setBackendLoading(false);
    }
  }, []);

  // Keep API client wired with the active Cognito access_token
  useEffect(() => {
    setAccessTokenGetter(() => oidcAuth.user?.access_token ?? null);
    return () => setAccessTokenGetter(() => null);
  }, [oidcAuth.user?.access_token]);

  useEffect(() => {
    void refreshFromBackend();
  }, [refreshFromBackend, oidcAuth.isAuthenticated, oidcAuth.user?.access_token]);

  // Sync authenticated Cognito profile
  useEffect(() => {
    if (!oidcAuth.isAuthenticated || !oidcAuth.user) return;
    const profile = oidcAuth.user.profile;
    const pending = consumePendingOidcSelection();
    const active = pending ?? getActiveOidcSelection();
    const email = typeof profile.email === 'string' ? profile.email : '';
    const displayName =
      typeof profile.name === 'string' && profile.name.trim()
        ? profile.name.trim()
        : active.role === 'planner'
        ? 'Priya Sharma'
        : 'Mehra family';
    const phone =
      typeof profile.phone_number === 'string' ? profile.phone_number : undefined;

    setUser({
      id: profile.sub || 'oidc-user',
      name: displayName,
      email,
      phone,
      role: active.role,
      companyName: active.role === 'planner' ? 'Utsav Weddings & Events' : undefined,
      familyName: active.role === 'family' ? displayName : undefined,
      weddingCode:
        active.role === 'family' ? active.weddingCode || 'AM-27DEC-400' : undefined,
    });
  }, [oidcAuth.isAuthenticated, oidcAuth.user]);

  const assignments = useMemo(() => {
    if (customAssignments) return customAssignments;
    return deriveAssignmentsFromGuests(guests);
  }, [customAssignments, guests]);

  // Keep primary wedding's KPIs strictly derived from the live guest store (no contradictions!)
  const weddings = useMemo(() => {
    const total = guests.length;
    const confirmed = guests.filter((g) => g.rsvpStatus === 'confirmed').length;
    const pending = guests.filter((g) => g.rsvpStatus === 'pending').length;
    const declined = guests.filter((g) => g.rsvpStatus === 'declined').length;
    const seated = guests.filter((g) => g.tableId !== null).length;
    const checkedIn = guests.filter((g) => g.checkedIn).length;

    return rawWeddings.map((w, idx) => {
      const pub = publishedPlans[w.code.toUpperCase()];
      const base =
        idx === 0
          ? {
              ...w,
              guestCount: total,
              confirmedCount: confirmed,
              pendingCount: pending,
              declinedCount: declined,
              seatedCount: seated,
              checkedInCount: checkedIn,
            }
          : w;
      if (!pub) return base;
      return {
        ...base,
        seatingPublished: true,
        publishedAt: pub.publishedAt,
        status: 'Published' as const,
      };
    });
  }, [rawWeddings, guests, publishedPlans]);

  const login = useCallback((email: string, role: UserRole, weddingCode?: string) => {
    const next = authService.login({ email, role, weddingCode });
    setUser(next);
    return next;
  }, []);

  const register = useCallback(
    (params: {
      name: string;
      email: string;
      phone?: string;
      role: UserRole;
      companyName?: string;
      weddingCode?: string;
    }) => {
      const next = authService.register(params);
      setUser(next);
      return next;
    },
    []
  );

  const updateProfile = useCallback(
    (patch: Partial<AuthUser>) => {
      const updated = authService.updateProfile(patch);
      if (updated) {
        setUser(updated);
        pushToast('Profile saved');
      }
    },
    [pushToast]
  );

  const logout = useCallback(() => {
    authService.logout();
    clearOidcSelection();
    setUser(null);

    if (oidcAuth.isAuthenticated) {
      void oidcAuth.removeUser().then(() => {
        const logoutUrl = buildCognitoLogoutUrl();
        if (logoutUrl) {
          window.location.href = logoutUrl;
        }
      });
    }
  }, [oidcAuth]);

  const addWedding = useCallback(
    (wedding: Omit<Wedding, 'id' | 'code' | 'daysUntil'>) => {
      const slug = wedding.coupleNames.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
      const initials = wedding.coupleNames
        .split('&')
        .map((p) => p.trim()[0]?.toUpperCase() || 'W')
        .join('');
      const created: Wedding = {
        ...wedding,
        id: `wed-${slug}-${Date.now()}`,
        code: `${initials}-${Math.floor(100 + Math.random() * 899)}`,
        daysUntil: Math.max(
          1,
          Math.ceil((new Date(wedding.isoDate).getTime() - Date.now()) / 86400000)
        ),
      };
      setRawWeddings((prev) => [created, ...prev]);
      logActivity(`Created wedding workspace for ${created.coupleNames}`, created.id);
      pushToast(`Created ${created.coupleNames}`);
      return created;
    },
    [logActivity, pushToast]
  );

  const addVenue = useCallback(
    (venue: Venue) => {
      setVenues((prev) => [venue, ...prev]);
      logActivity(`Added venue ${venue.name} (${venue.hallName})`);
      pushToast(`Saved ${venue.name} to your venue library`);
    },
    [logActivity, pushToast]
  );

  const updateGuestRsvp = useCallback(
    async (guestId: number, status: RsvpStatus) => {
      const target = guests.find((g) => g.id === guestId);
      const prevStatus = target?.rsvpStatus;
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, rsvpStatus: status } : g))
      );

      if (target?.source === 'backend' && backendOnline) {
        try {
          await apiUpdateRsvp(guestId, status);
          pushToast(`${target.name} marked ${status}`);
          logActivity(`Updated ${target.name} RSVP to ${status}`);
          return;
        } catch (err) {
          pushToast(
            err instanceof Error ? err.message : 'Could not save RSVP change',
            'error'
          );
          void refreshFromBackend();
          return;
        }
      }
      pushToast(
        `${target?.name ?? 'Guest'} marked ${status}`,
        'info',
        prevStatus && prevStatus !== status
          ? {
              label: 'Undo',
              onAction: () =>
                setGuests((prev) =>
                  prev.map((g) => (g.id === guestId ? { ...g, rsvpStatus: prevStatus } : g))
                ),
            }
          : undefined
      );
      logActivity(`Marked ${target?.name ?? 'Guest'} RSVP as ${status}`);
    },
    [backendOnline, guests, logActivity, pushToast, refreshFromBackend]
  );

  const bulkConfirmGuests = useCallback(
    async (guestIds: number[]) => {
      if (guestIds.length === 0) return;
      const idSet = new Set(guestIds);
      setGuests((prev) =>
        prev.map((g) => (idSet.has(g.id) ? { ...g, rsvpStatus: 'confirmed' } : g))
      );

      if (dataSource === 'backend' && backendOnline) {
        await Promise.allSettled(guestIds.map((id) => apiUpdateRsvp(id, 'confirmed')));
      }
      logActivity(`Marked ${guestIds.length} guest(s) as confirmed`);
      pushToast(`${guestIds.length} guest(s) marked confirmed`);
    },
    [backendOnline, dataSource, logActivity, pushToast]
  );

  const checkInGuest = useCallback(
    async (guestId: number, checkedIn = true) => {
      const target = guests.find((g) => g.id === guestId);
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, checkedIn } : g))
      );

      if (target?.source === 'backend' && backendOnline) {
        try {
          if (checkedIn) {
            await apiCheckInGuest(guestId);
          } else {
            await apiPatchGuest(guestId, { checked_in: false });
          }
          pushToast(checkedIn ? `${target.name} checked in` : `${target.name} check-in undone`);
          logActivity(checkedIn ? `Checked in ${target.name}` : `Undid check-in for ${target.name}`);
          return;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
          void refreshFromBackend();
          return;
        }
      }
      pushToast(
        checkedIn ? `${target?.name ?? 'Guest'} checked in` : `${target?.name ?? 'Guest'} check-in undone`
      );
      logActivity(checkedIn ? `Checked in ${target?.name ?? 'Guest'}` : `Undid check-in for ${target?.name ?? 'Guest'}`);
    },
    [backendOnline, guests, logActivity, pushToast, refreshFromBackend]
  );

  const updateGuestNotes = useCallback(
    async (guestId: number, notes: string) => {
      const target = guests.find((g) => g.id === guestId);
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, notes } : g))
      );
      if (target?.source === 'backend' && backendOnline) {
        try {
          await apiPatchGuest(guestId, { notes });
          pushToast('Notes saved');
          return;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Could not save notes', 'error');
          return;
        }
      }
      pushToast('Notes saved');
    },
    [backendOnline, guests, pushToast]
  );

  const assignGuestTable = useCallback(
    async (guestId: number, tableId: number | null, seatNumber: number | null) => {
      const target = guests.find((g) => g.id === guestId);
      const prevTable = target?.tableId ?? null;
      const prevSeat = target?.seatNumber ?? null;

      setCustomAssignments(null);
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, tableId, seatNumber } : g))
      );
      if (tableId !== null) {
        flashMovedTables([`T${String(tableId).padStart(2, '0')}`]);
      }

      if (target?.source === 'backend' && backendOnline) {
        try {
          await apiPatchGuest(guestId, {
            table_id: tableId !== null ? formatTableId(tableId) : null,
            seat_number: seatNumber,
          });
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Could not update seat', 'error');
          void refreshFromBackend();
          return;
        }
      }

      pushToast(
        tableId ? `${target?.name ?? 'Guest'} moved to Table ${tableId}` : `${target?.name ?? 'Guest'} unassigned`,
        'info',
        {
          label: 'Undo',
          onAction: () => {
            setCustomAssignments(null);
            setGuests((prev) =>
              prev.map((g) =>
                g.id === guestId ? { ...g, tableId: prevTable, seatNumber: prevSeat } : g
              )
            );
          },
        }
      );
      logActivity(
        tableId
          ? `Moved ${target?.name ?? 'Guest'} to Table ${tableId}`
          : `Unassigned ${target?.name ?? 'Guest'}`
      );
    },
    [backendOnline, flashMovedTables, guests, logActivity, pushToast, refreshFromBackend]
  );

  const applyOptimizerAssignmentsToGuests = useCallback(
    (res: OptimizerResult, baseGuests: Guest[]): { nextGuests: Guest[]; nextAssignments: SeatingAssignment[] } => {
      const map = new Map<number, { tableId: string; seatNumber: number }>();
      res.assignments.forEach((a) => {
        const gid = Number(a.guestId ?? a.guest_id);
        const tid = formatTableId(a.tableId ?? a.table_id);
        map.set(gid, { tableId: tid, seatNumber: a.seatNumber ?? a.seat_number });
      });

      const nextGuests = baseGuests.map((g) => {
        const hit = map.get(g.id);
        if (!hit) {
          return g.rsvpStatus !== 'confirmed' ? g : { ...g, tableId: null, seatNumber: null };
        }
        return {
          ...g,
          tableId: parseTableNum(hit.tableId),
          seatNumber: hit.seatNumber,
        };
      });

      const nextAssignments = deriveAssignmentsFromGuests(nextGuests);
      return { nextGuests, nextAssignments };
    },
    []
  );

  const runOptimization = useCallback(
    async (venue: Venue, forceReoptimize = false): Promise<OptimizerResult | null> => {
      setOptimizing(true);
      const snapshot: SeatingSnapshot = {
        guests,
        assignments,
        optimizerResult,
        movedTableIds,
      };

      try {
        let res: OptimizerResult;
        if (dataSource === 'backend' && backendOnline) {
          res = await runBackendOptimize(venue.tables, forceReoptimize);
        } else {
          const nextRun = (optimizerResult?.optimization_run ?? 0) + 1;
          res = await mockAutoArrangeSeating(
            guests,
            venue,
            forceReoptimize ? [] : assignments,
            nextRun
          );
        }

        setOptimizerResult(res);
        if (res.status === 'OPTIMAL' || res.status === 'FEASIBLE') {
          setUndoSnapshot(snapshot);
          if (dataSource === 'backend' && backendOnline) {
            await refreshFromBackend();
          } else {
            const { nextGuests, nextAssignments } = applyOptimizerAssignmentsToGuests(res, guests);
            setGuests(nextGuests);
            setCustomAssignments(nextAssignments);
          }

          const changedTables = Array.from(
            new Set(res.changes.map((c) => formatTableId(c.to.tableId)))
          );
          flashMovedTables(changedTables.slice(0, 10));

          logActivity(
            `Auto-arranged seating for ${res.assignments.length} confirmed guests`
          );
          pushToast(
            `Seating arranged · ${res.assignments.length} guests seated`,
            'info',
            { label: 'Undo', onAction: () => {
              setGuests(snapshot.guests);
              setCustomAssignments(snapshot.assignments);
              setOptimizerResult(snapshot.optimizerResult);
              setUndoSnapshot(null);
            }}
          );
        } else if (res.status === 'NO_CONFIRMED_GUESTS') {
          pushToast('No confirmed guests to seat yet.', 'error');
        } else {
          pushToast(res.diagnostics[0] || `Could not arrange seating (${res.status}).`, 'error');
        }
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to arrange seating right now.';
        pushToast(msg, 'error');
        return null;
      } finally {
        setOptimizing(false);
      }
    },
    [
      applyOptimizerAssignmentsToGuests,
      assignments,
      backendOnline,
      dataSource,
      flashMovedTables,
      guests,
      logActivity,
      movedTableIds,
      optimizerResult,
      pushToast,
      refreshFromBackend,
    ]
  );

  const submitLateRsvpBatch = useCallback(
    async (
      familyName: string,
      members: LateRsvpMemberDraft[],
      venue: Venue,
      onProgress?: (current: number, total: number, memberName: string) => void
    ): Promise<LateRsvpBatchSummary | null> => {
      if (members.length === 0) return null;
      setOptimizing(true);

      const snapshot: SeatingSnapshot = {
        guests,
        assignments,
        optimizerResult,
        movedTableIds,
      };
      setUndoSnapshot(snapshot);

      const familySlug = familyName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .slice(0, 14) || 'LATE-FAM';

      let workingGuests = [...guests];
      let workingAssignments = [...assignments];
      let latestResult: OptimizerResult | null = null;
      const allChanges: OptimizerChange[] = [];
      const addedGuests: LateRsvpBatchSummary['addedGuests'] = [];
      const movedTables = new Set<string>();
      const diagnostics: string[] = [];

      try {
        for (let i = 0; i < members.length; i++) {
          const member = members[i];
          onProgress?.(i + 1, members.length, member.name);

          if (dataSource === 'backend' && backendOnline) {
            const res = await submitBackendLateRsvp(
              {
                name: member.name.trim(),
                email:
                  member.email.trim() ||
                  `${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}.${Date.now() + i}@family.in`,
                phone: member.phone.trim() || null,
                family_id: familySlug,
                age_group: member.ageGroup,
                accessibility: member.accessibility,
                comfort_pref: member.comfortPref,
                dietary: member.dietary,
                notes: member.notes.trim() || `Late RSVP · ${familyName}`,
              },
              venue.tables
            );
            latestResult = res;
            diagnostics.push(...res.diagnostics);
            allChanges.push(...res.changes);
            res.changes.forEach((c) => {
              movedTables.add(formatTableId(c.from.tableId));
              movedTables.add(formatTableId(c.to.tableId));
            });
            const lastAdded = res.assignments[res.assignments.length - 1];
            addedGuests.push({
              name: member.name,
              tableId: lastAdded ? formatTableId(lastAdded.tableId) : null,
              seatNumber: lastAdded ? lastAdded.seatNumber : null,
            });
          } else {
            const nextId =
              workingGuests.reduce((max, g) => Math.max(max, g.id), 0) + 1;
            const newGuest: Guest = {
              id: nextId,
              name: member.name.trim(),
              email:
                member.email.trim() ||
                `${member.name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}.${nextId}@example.in`,
              phone: member.phone.trim() || null,
              familyId: familySlug,
              category: "Bride's family",
              ageGroup: member.ageGroup,
              accessibility: member.accessibility,
              comfortPref: member.comfortPref,
              dietary: member.dietary,
              rsvpStatus: 'confirmed',
              checkedIn: false,
              tableId: null,
              seatNumber: null,
              notes: member.notes.trim() || `Late RSVP · ${familyName}`,
              prefersWarmArea: member.ageGroup === 'senior',
              createdAt: new Date().toISOString(),
              source: 'mock',
            };
            const runNum = (latestResult?.optimization_run ?? optimizerResult?.optimization_run ?? 0) + 1;
            const res = await mockAddLateRsvpGuest(
              newGuest,
              workingGuests,
              venue,
              workingAssignments,
              runNum
            );
            latestResult = res;
            diagnostics.push(...res.diagnostics);
            if (res.status === 'OPTIMAL' || res.status === 'FEASIBLE') {
              const applied = applyOptimizerAssignmentsToGuests(res, [...workingGuests, newGuest]);
              workingGuests = applied.nextGuests;
              workingAssignments = applied.nextAssignments;
              const seatedNew = workingGuests.find((g) => g.id === newGuest.id);
              const tLabel = seatedNew?.tableId
                ? formatTableId(seatedNew.tableId)
                : null;
              if (tLabel) movedTables.add(tLabel);
              res.changes.forEach((c) => {
                movedTables.add(formatTableId(c.from.tableId));
                movedTables.add(formatTableId(c.to.tableId));
              });
              allChanges.push(...res.changes);
              addedGuests.push({
                name: newGuest.name,
                tableId: tLabel,
                seatNumber: seatedNew?.seatNumber ?? null,
              });
            } else {
              workingGuests = [...workingGuests, newGuest];
              addedGuests.push({ name: newGuest.name, tableId: null, seatNumber: null });
            }
          }
        }

        if (dataSource === 'backend' && backendOnline) {
          await refreshFromBackend();
        } else {
          setGuests(workingGuests);
          setCustomAssignments(workingAssignments);
        }

        if (latestResult) setOptimizerResult(latestResult);
        const movedArr = Array.from(movedTables);
        flashMovedTables(movedArr);

        logActivity(
          `Seated late RSVP: ${familyName} (${members.length} guest${members.length === 1 ? '' : 's'})`
        );
        pushToast(
          `${familyName} seated · ${allChanges.length} existing guest(s) adjusted`
        );

        return {
          familyName,
          addedGuests,
          changes: allChanges,
          diagnostics: Array.from(new Set(diagnostics)),
          status: latestResult?.status ?? 'INVALID',
          movedTableIds: movedArr,
        };
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Late RSVP could not be seated', 'error');
        return null;
      } finally {
        setOptimizing(false);
      }
    },
    [
      applyOptimizerAssignmentsToGuests,
      assignments,
      backendOnline,
      dataSource,
      flashMovedTables,
      guests,
      logActivity,
      movedTableIds,
      optimizerResult,
      pushToast,
      refreshFromBackend,
    ]
  );

  const undoLastPlanChange = useCallback(() => {
    if (!undoSnapshot) return;
    setGuests(undoSnapshot.guests);
    setCustomAssignments(undoSnapshot.assignments);
    setOptimizerResult(undoSnapshot.optimizerResult);
    setMovedTableIds(undoSnapshot.movedTableIds);
    setUndoSnapshot(null);
    pushToast('Reverted to the previous seating plan');
    logActivity('Reverted seating plan to previous version');
  }, [logActivity, pushToast, undoSnapshot]);

  const clearMovedTables = useCallback(() => setMovedTableIds([]), []);

  const addMockGuest = useCallback(
    (guest: Omit<Guest, 'id' | 'createdAt' | 'source'>) => {
      setGuests((prev) => {
        const maxId = prev.reduce((m, g) => Math.max(m, g.id), 0);
        return [
          { ...guest, id: maxId + 1, createdAt: new Date().toISOString(), source: 'mock' },
          ...prev,
        ];
      });
      setCustomAssignments(null);
      logActivity(`Added ${guest.name} to guest list`);
      pushToast(`${guest.name} added`);
    },
    [logActivity, pushToast]
  );

  const importMockGuests = useCallback(
    (rows: Array<Omit<Guest, 'id' | 'createdAt' | 'source'>>) => {
      if (rows.length === 0) return;
      setGuests((prev) => {
        let nextId = prev.reduce((m, g) => Math.max(m, g.id), 0) + 1;
        const additions: Guest[] = rows.map((r) => ({
          ...r,
          id: nextId++,
          createdAt: new Date().toISOString(),
          source: 'mock',
        }));
        return [...additions, ...prev];
      });
      setCustomAssignments(null);
      logActivity(`Staged ${rows.length} guests from CSV import`);
      pushToast(`Staged ${rows.length} guests on this device`);
    },
    [logActivity, pushToast]
  );

  const publishWeddingSeating = useCallback(
    (weddingId: string) => {
      const target = rawWeddings.find((w) => w.id === weddingId) ?? rawWeddings[0];
      const code = target.code.toUpperCase();
      const publishedAt = new Date().toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
      });
      const snapshot: PublishedPlanSnapshot = {
        weddingCode: code,
        publishedAt,
        plannerName: user?.name || target.plannerName,
        optimizationRun: optimizerResult?.optimization_run ?? null,
        assignments,
      };

      setPublishedPlans((prev) => {
        const next = { ...prev, [code]: snapshot };
        writeStoredPublishedPlans(next);
        return next;
      });
      setRawWeddings((prev) =>
        prev.map((w) =>
          w.id === weddingId
            ? { ...w, seatingPublished: true, publishedAt, status: 'Published' }
            : w
        )
      );

      if (backendOnline && oidcAuth.user?.access_token) {
        void publishSeatingPlan({
          weddingCode: code,
          plannerName: snapshot.plannerName,
          optimizationRun: snapshot.optimizationRun,
          assignments: snapshot.assignments,
        }).catch(() => {
          // Local snapshot already saved so Family Portal works seamlessly on this device
        });
      }

      logActivity('Published seating plan to the family portal', weddingId);
      pushToast('Seating plan published to the family');
    },
    [
      assignments,
      backendOnline,
      logActivity,
      oidcAuth.user?.access_token,
      optimizerResult?.optimization_run,
      pushToast,
      rawWeddings,
      user?.name,
    ]
  );

  const getPublishedPlan = useCallback(
    (weddingCode: string): PublishedPlanSnapshot | null => {
      return publishedPlans[weddingCode.toUpperCase()] ?? null;
    },
    [publishedPlans]
  );

  const loadPublishedPlan = useCallback(
    async (weddingCode: string): Promise<PublishedPlanSnapshot | null> => {
      const code = weddingCode.toUpperCase();
      if (backendOnline) {
        try {
          const res = await fetchPublishedSeating(code);
          if (res.published && res.assignments.length > 0) {
            const formattedDate = res.publishedAt
              ? new Date(res.publishedAt).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })
              : 'Today';
            const snap: PublishedPlanSnapshot = {
              weddingCode: code,
              publishedAt: formattedDate,
              plannerName: res.plannerName || 'Priya Sharma',
              optimizationRun: res.optimizationRun,
              assignments: res.assignments,
            };
            setPublishedPlans((prev) => {
              const next = { ...prev, [code]: snap };
              writeStoredPublishedPlans(next);
              return next;
            });
            return snap;
          }
        } catch {
          // Fall back cleanly to locally stored published snapshot
        }
      }
      return readStoredPublishedPlans()[code] ?? null;
    },
    [backendOnline]
  );

  const toggleFamilyTodo = useCallback((todoId: string) => {
    setFamilyTodos((prev) =>
      prev.map((t) => (t.id === todoId ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const addFamilyTodo = useCallback((label: string) => {
    const clean = label.trim();
    if (!clean) return;
    setFamilyTodos((prev) => [...prev, { id: `ft-${Date.now()}`, label: clean, completed: false }]);
  }, []);

  const addTeamMember = useCallback(
    (member: Omit<TeamMember, 'id'>) => {
      setTeam((prev) => [...prev, { ...member, id: `tm-${Date.now()}` }]);
      pushToast(`Invited ${member.name}`);
    },
    [pushToast]
  );

  const value: AppContextValue = {
    user,
    login,
    register,
    updateProfile,
    logout,
    backendOnline,
    backendLoading,
    dataSource,
    backendStats,
    optimizerResult,
    optimizing,
    movedTableIds,
    canUndoPlan: undoSnapshot !== null,
    refreshFromBackend,
    runOptimization,
    submitLateRsvpBatch,
    undoLastPlanChange,
    clearMovedTables,
    weddings,
    venues,
    guests,
    assignments,
    activities,
    team,
    familyTodos,
    addWedding,
    addVenue,
    updateGuestRsvp,
    bulkConfirmGuests,
    checkInGuest,
    updateGuestNotes,
    assignGuestTable,
    addMockGuest,
    importMockGuests,
    publishWeddingSeating,
    getPublishedPlan,
    loadPublishedPlan,
    toggleFamilyTodo,
    addFamilyTodo,
    addTeamMember,
    logActivity,
    toasts,
    pushToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppState must be used inside AppProvider');
  return ctx;
}
