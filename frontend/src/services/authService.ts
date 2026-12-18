import type { AuthUser, UserRole } from '../types';

const STORAGE_KEY = 'shaadiflow_mock_session_v1';

/**
 * Modular authentication layer (MOCK ONLY — backend auth is not implemented yet).
 * Swap these functions with real API calls once auth endpoints exist.
 */
export const authService = {
  getSession(): AuthUser | null {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  },

  login(params: { email: string; role: UserRole; weddingCode?: string }): AuthUser {
    const user: AuthUser =
      params.role === 'planner'
        ? {
            id: 'planner-priya',
            name: 'Priya Sharma',
            email: params.email || 'priya@utsavweddings.in',
            phone: '+91 98480 41290',
            role: 'planner',
            companyName: 'Utsav Weddings & Events',
          }
        : {
            id: 'family-mehra',
            name: 'Mehra Family',
            email: params.email || 'family@mehra.in',
            phone: '+91 98111 45201',
            role: 'family',
            familyName: 'Mehra family',
            weddingCode: params.weddingCode?.trim().toUpperCase() || 'AM-27DEC-400',
          };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    return user;
  },

  register(params: {
    name: string;
    email: string;
    phone?: string;
    role: UserRole;
    companyName?: string;
    weddingCode?: string;
  }): AuthUser {
    const user: AuthUser = {
      id: `${params.role}-${Date.now()}`,
      name: params.name.trim() || (params.role === 'planner' ? 'Priya Sharma' : 'Mehra Family'),
      email: params.email.trim(),
      phone: params.phone?.trim(),
      role: params.role,
      companyName: params.role === 'planner' ? params.companyName?.trim() || 'Utsav Weddings & Events' : undefined,
      familyName: params.role === 'family' ? params.name.trim() || 'Mehra family' : undefined,
      weddingCode: params.role === 'family' ? params.weddingCode?.trim().toUpperCase() || 'AM-27DEC-400' : undefined,
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    return user;
  },

  updateProfile(patch: Partial<AuthUser>): AuthUser | null {
    const current = this.getSession();
    if (!current) return null;
    const updated = { ...current, ...patch };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  },

  logout(): void {
    window.localStorage.removeItem(STORAGE_KEY);
  },
};
