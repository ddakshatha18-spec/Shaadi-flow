import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { useAppState } from '../hooks/useAppState';
import type { UserRole } from '../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: UserRole;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const oidcAuth = useAuth();
  const { user } = useAppState();

  if (oidcAuth.isLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--ivory)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-serif)',
          fontSize: 22,
          color: 'var(--plum)',
        }}
      >
        Signing you in...
      </div>
    );
  }

  if (!user && !oidcAuth.isAuthenticated) {
    const roleParam = requiredRole ? `?mode=login&role=${requiredRole}` : '?mode=login';
    return <Navigate to={`/auth${roleParam}`} replace />;
  }

  return <>{children}</>;
}
