import type { AuthProviderProps } from 'react-oidc-context';
import type { UserRole } from '../types';

const PENDING_ROLE_KEY = 'shaadiflow_oidc_pending_role';
const PENDING_CODE_KEY = 'shaadiflow_oidc_pending_wedding_code';
const ACTIVE_ROLE_KEY = 'shaadiflow_oidc_active_role';
const ACTIVE_CODE_KEY = 'shaadiflow_oidc_active_wedding_code';

export const COGNITO_CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID?.trim() || '';

export const COGNITO_AUTHORITY = import.meta.env.VITE_COGNITO_AUTHORITY?.trim() || '';

export const COGNITO_REDIRECT_URI =
  import.meta.env.VITE_COGNITO_REDIRECT_URI?.trim() ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');

export const COGNITO_LOGOUT_URI =
  import.meta.env.VITE_COGNITO_LOGOUT_URI?.trim() ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173');

export const COGNITO_DOMAIN = (import.meta.env.VITE_COGNITO_DOMAIN?.trim() || '').replace(
  /\/+$/,
  ''
);

export const COGNITO_SCOPE =
  import.meta.env.VITE_COGNITO_SCOPE?.trim() || 'openid email';

export const isCognitoConfigured = Boolean(COGNITO_AUTHORITY && COGNITO_CLIENT_ID);

export const cognitoAuthConfig: AuthProviderProps = {
  authority: COGNITO_AUTHORITY,
  client_id: COGNITO_CLIENT_ID,
  redirect_uri: COGNITO_REDIRECT_URI,
  response_type: 'code',
  scope: COGNITO_SCOPE,
  onSigninCallback: () => {
    // Strip ?code=...&state=... from the URL after OIDC code exchange completes
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  },
};

export function buildCognitoLogoutUrl(): string | null {
  if (!COGNITO_DOMAIN) return null;
  const domain = COGNITO_DOMAIN.startsWith('http')
    ? COGNITO_DOMAIN
    : `https://${COGNITO_DOMAIN}`;
  return `${domain}/logout?client_id=${encodeURIComponent(
    COGNITO_CLIENT_ID
  )}&logout_uri=${encodeURIComponent(COGNITO_LOGOUT_URI)}`;
}

export function savePendingOidcSelection(role: UserRole, weddingCode?: string): void {
  try {
    window.sessionStorage.setItem(PENDING_ROLE_KEY, role);
    if (weddingCode) {
      window.sessionStorage.setItem(PENDING_CODE_KEY, weddingCode.trim().toUpperCase());
    } else {
      window.sessionStorage.removeItem(PENDING_CODE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingOidcSelection(): { role: UserRole; weddingCode?: string } | null {
  try {
    const rawRole = window.sessionStorage.getItem(PENDING_ROLE_KEY);
    if (!rawRole) return null;
    const role: UserRole = rawRole === 'family' ? 'family' : 'planner';
    const weddingCode = window.sessionStorage.getItem(PENDING_CODE_KEY) || undefined;
    window.sessionStorage.removeItem(PENDING_ROLE_KEY);
    window.sessionStorage.removeItem(PENDING_CODE_KEY);
    window.localStorage.setItem(ACTIVE_ROLE_KEY, role);
    if (weddingCode) {
      window.localStorage.setItem(ACTIVE_CODE_KEY, weddingCode);
    } else {
      window.localStorage.removeItem(ACTIVE_CODE_KEY);
    }
    return { role, weddingCode };
  } catch {
    return null;
  }
}

export function getActiveOidcSelection(): { role: UserRole; weddingCode?: string } {
  try {
    const rawRole = window.localStorage.getItem(ACTIVE_ROLE_KEY);
    const role: UserRole = rawRole === 'family' ? 'family' : 'planner';
    const weddingCode = window.localStorage.getItem(ACTIVE_CODE_KEY) || undefined;
    return { role, weddingCode };
  } catch {
    return { role: 'planner' };
  }
}

export function clearOidcSelection(): void {
  try {
    window.sessionStorage.removeItem(PENDING_ROLE_KEY);
    window.sessionStorage.removeItem(PENDING_CODE_KEY);
    window.localStorage.removeItem(ACTIVE_ROLE_KEY);
    window.localStorage.removeItem(ACTIVE_CODE_KEY);
  } catch {
    // Ignore storage errors
  }
}
