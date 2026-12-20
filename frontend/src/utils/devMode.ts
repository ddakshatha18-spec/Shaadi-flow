import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Developer diagnostics (endpoint paths, placeholder notes, integration contracts)
 * are hidden in normal planner view and shown only when the URL contains `?dev=1`.
 */
export function useDevMode(): boolean {
  const { search } = useLocation();
  return useMemo(() => {
    try {
      return new URLSearchParams(search).get('dev') === '1';
    } catch {
      return false;
    }
  }, [search]);
}

/** Friendly display name — avoids greeting with raw email usernames */
export function getFriendlyDisplayName(name?: string | null, companyName?: string | null): string {
  const clean = (name || '').trim();
  if (!clean || clean.includes('@') || /[_.]/.test(clean) && !clean.includes(' ')) {
    if (companyName && companyName.trim()) {
      return companyName.trim().split(' ')[0];
    }
    return 'Priya';
  }
  return clean.split(/\s+/)[0];
}
