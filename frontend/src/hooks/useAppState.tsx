import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActivityItem,
  AuthUser,
  BackendSeatingStats,
  FamilyTodo,
  Guest,
  OptimizerResult,
  RsvpStatus,
  SeatingAssignment,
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
import {
  checkInGuest as apiCheckInGuest,
  fetchAllGuests,
  patchGuest as apiPatchGuest,
  updateGuestRsvp as apiUpdateRsvp,
} from '../api/guestsApi';
import { checkBackendHealth, fetchSeatingAssignments, fetchSeatingStats } from '../api/seatingApi';
import { authService } from '../services/authService';

export interface ToastItem {
  id: string;
  message: string;
  kind: 'info' | 'error';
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
  refreshFromBackend: () => Promise<void>;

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
  checkInGuest: (guestId: number, checkedIn?: boolean) => Promise<void>;
  updateGuestNotes: (guestId: number, notes: string) => Promise<void>;
  assignGuestTable: (guestId: number, tableId: number | null, seatNumber: number | null) => Promise<void>;
  addMockGuest: (guest: Omit<Guest, 'id' | 'createdAt' | 'source'>) => void;
  importMockGuests: (rows: Array<Omit<Guest, 'id' | 'createdAt' | 'source'>>) => void;
  publishWeddingSeating: (weddingId: string) => void;
  toggleFamilyTodo: (todoId: string) => void;
  addFamilyTodo: (label: string) => void;
  addTeamMember: (member: Omit<TeamMember, 'id'>) => void;
  logActivity: (text: string, weddingId?: string) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, kind?: 'info' | 'error') => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => authService.getSession());
  const [backendOnline, setBackendOnline] = useState(false);
  const [backendLoading, setBackendLoading] = useState(true);
  const [dataSource, setDataSource] = useState<'backend' | 'mock'>('mock');
  const [backendStats, setBackendStats] = useState<BackendSeatingStats | null>(null);
  const [optimizerResult] = useState<OptimizerResult | null>(null);

  const [weddings, setWeddings] = useState<Wedding[]>(INITIAL_WEDDINGS);
  const [venues, setVenues] = useState<Venue[]>(INITIAL_VENUES);
  const [guests, setGuests] = useState<Guest[]>(MOCK_GUESTS_SEED);
  const [customAssignments, setCustomAssignments] = useState<SeatingAssignment[] | null>(null);
  const [activities, setActivities] = useState<ActivityItem[]>(INITIAL_ACTIVITIES);
  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [familyTodos, setFamilyTodos] = useState<FamilyTodo[]>(INITIAL_FAMILY_TODOS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((message: string, kind: 'info' | 'error' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const logActivity = useCallback(
    (text: string, weddingId?: string) => {
      const actor = user?.name || 'Priya Sharma';
      setActivities((prev) => [
        {
          id: `act-${Date.now()}`,
          weddingId,
          text,
          timeAgo: 'Just now',
          actor,
        },
        ...prev,
      ]);
    },
    [user?.name]
  );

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
        setGuests(remoteGuests);
        setDataSource('backend');
        try {
          const remoteSeating = await fetchSeatingAssignments();
          if (remoteSeating.length > 0) {
            setCustomAssignments(remoteSeating);
          } else {
            setCustomAssignments(null);
          }
        } catch {
          setCustomAssignments(null);
        }
      } else {
        // Backend is online, but seating.db currently has 0 guests
        setDataSource('mock');
      }
    } catch {
      setBackendOnline(false);
      setDataSource('mock');
    } finally {
      setBackendLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshFromBackend();
  }, [refreshFromBackend]);

  const assignments = useMemo(() => {
    if (customAssignments) return customAssignments;
    return deriveAssignmentsFromGuests(guests);
  }, [customAssignments, guests]);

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

  const updateProfile = useCallback((patch: Partial<AuthUser>) => {
    const updated = authService.updateProfile(patch);
    if (updated) {
      setUser(updated);
      pushToast('Profile updated locally');
    }
  }, [pushToast]);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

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
      setWeddings((prev) => [created, ...prev]);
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
      pushToast(`Saved ${venue.name} to venue library`);
    },
    [logActivity, pushToast]
  );

  const updateGuestRsvp = useCallback(
    async (guestId: number, status: RsvpStatus) => {
      const target = guests.find((g) => g.id === guestId);
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, rsvpStatus: status } : g))
      );

      if (target?.source === 'backend' && backendOnline) {
        try {
          await apiUpdateRsvp(guestId, status);
          pushToast(`${target.name} RSVP updated to ${status} (backend)`);
          logActivity(`Updated ${target.name} RSVP to ${status}`);
          return;
        } catch (err) {
          pushToast(
            err instanceof Error ? err.message : 'Failed to sync RSVP with backend',
            'error'
          );
          void refreshFromBackend();
          return;
        }
      }
      pushToast(`${target?.name ?? 'Guest'} RSVP marked ${status} (mock)`);
      logActivity(`Marked ${target?.name ?? 'Guest'} RSVP as ${status}`);
    },
    [backendOnline, guests, logActivity, pushToast, refreshFromBackend]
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
          pushToast(
            checkedIn
              ? `${target.name} checked in (backend)`
              : `${target.name} check-in cleared (backend)`
          );
          logActivity(
            checkedIn ? `Checked in ${target.name}` : `Cleared check-in for ${target.name}`
          );
          return;
        } catch (err) {
          pushToast(
            err instanceof Error ? err.message : 'Check-in request failed',
            'error'
          );
          void refreshFromBackend();
          return;
        }
      }
      pushToast(
        checkedIn
          ? `${target?.name ?? 'Guest'} checked in (mock)`
          : `${target?.name ?? 'Guest'} check-in cleared (mock)`
      );
      logActivity(
        checkedIn ? `Checked in ${target?.name ?? 'Guest'}` : `Cleared check-in for ${target?.name ?? 'Guest'}`
      );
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
          pushToast('Guest notes saved (backend)');
          return;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Failed to save notes', 'error');
          return;
        }
      }
      pushToast('Guest notes saved (mock)');
    },
    [backendOnline, guests, pushToast]
  );

  const assignGuestTable = useCallback(
    async (guestId: number, tableId: number | null, seatNumber: number | null) => {
      const target = guests.find((g) => g.id === guestId);
      setCustomAssignments(null);
      setGuests((prev) =>
        prev.map((g) => (g.id === guestId ? { ...g, tableId, seatNumber } : g))
      );
      if (target?.source === 'backend' && backendOnline) {
        try {
          await apiPatchGuest(guestId, { table_id: tableId, seat_number: seatNumber });
          pushToast(
            tableId
              ? `${target.name} moved to Table ${tableId} (backend)`
              : `${target.name} unassigned (backend)`
          );
          logActivity(
            tableId
              ? `Moved ${target.name} to Table ${tableId}`
              : `Unassigned ${target.name}`
          );
          return;
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Failed to update seat', 'error');
          return;
        }
      }
      pushToast(
        tableId
          ? `${target?.name ?? 'Guest'} moved to Table ${tableId}`
          : `${target?.name ?? 'Guest'} unassigned`
      );
      logActivity(
        tableId
          ? `Moved ${target?.name ?? 'Guest'} to Table ${tableId}`
          : `Unassigned ${target?.name ?? 'Guest'}`
      );
    },
    [backendOnline, guests, logActivity, pushToast]
  );

  const addMockGuest = useCallback(
    (guest: Omit<Guest, 'id' | 'createdAt' | 'source'>) => {
      setGuests((prev) => {
        const maxId = prev.reduce((m, g) => Math.max(m, g.id), 0);
        const created: Guest = {
          ...guest,
          id: maxId + 1,
          createdAt: new Date().toISOString(),
          source: 'mock',
        };
        return [created, ...prev];
      });
      setCustomAssignments(null);
      logActivity(`Added guest ${guest.name} (local mock adapter)`);
      pushToast(`${guest.name} added (local preview — backend create API pending)`);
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
      logActivity(`CSV import preview: ${rows.length} guests added locally`);
      pushToast(`Imported ${rows.length} guests into local preview`);
    },
    [logActivity, pushToast]
  );

  const publishWeddingSeating = useCallback(
    (weddingId: string) => {
      setWeddings((prev) =>
        prev.map((w) =>
          w.id === weddingId
            ? { ...w, seatingPublished: true, publishedAt: 'Today', status: 'Published' }
            : w
        )
      );
      logActivity('Published seating plan to family portal', weddingId);
      pushToast('Seating plan published to the family portal');
    },
    [logActivity, pushToast]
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
      pushToast(`Invited ${member.name} to the team (mock)`);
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
    refreshFromBackend,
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
    checkInGuest,
    updateGuestNotes,
    assignGuestTable,
    addMockGuest,
    importMockGuests,
    publishWeddingSeating,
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
