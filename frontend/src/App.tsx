import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { AppProvider, useAppState } from './hooks/useAppState';
import { ToastHost } from './components/ToastHost';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { PlannerLayout } from './layouts/PlannerLayout';
import { WeddingLayout } from './layouts/WeddingLayout';
import { FamilyLayout } from './layouts/FamilyLayout';
import { PlannerOverviewPage } from './pages/planner/PlannerOverviewPage';
import { MyWeddingsPage } from './pages/planner/MyWeddingsPage';
import { VenuesPage } from './pages/planner/VenuesPage';
import { TeamPage } from './pages/planner/TeamPage';
import { AccountSettingsPage } from './pages/planner/AccountSettingsPage';
import { WeddingOverviewPage } from './pages/wedding/WeddingOverviewPage';
import { GuestsPage } from './pages/wedding/GuestsPage';
import { Seating3DPage } from './pages/wedding/Seating3DPage';
import { LiveOperationsPage } from './pages/wedding/LiveOperationsPage';
import { ReportsPage } from './pages/wedding/ReportsPage';
import { FamilyPortalPage } from './pages/family/FamilyPortalPage';

/**
 * Handles redirect after OIDC authorization code callback completes on `/`
 */
function LandingOrCallback() {
  const oidcAuth = useAuth();
  const { user } = useAppState();
  const navigate = useNavigate();

  useEffect(() => {
    if (oidcAuth.isAuthenticated && user) {
      navigate(user.role === 'family' ? '/family' : '/planner', { replace: true });
    }
  }, [oidcAuth.isAuthenticated, user, navigate]);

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

  return <LandingPage />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingOrCallback />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Level 1: Planner Workspace */}
          <Route
            path="/planner"
            element={
              <ProtectedRoute requiredRole="planner">
                <PlannerLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<PlannerOverviewPage />} />
            <Route path="weddings" element={<MyWeddingsPage />} />
            <Route path="venues" element={<VenuesPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="settings" element={<AccountSettingsPage />} />
          </Route>

          {/* Level 2: Individual Wedding Workspace */}
          <Route
            path="/planner/weddings/:weddingId"
            element={
              <ProtectedRoute requiredRole="planner">
                <WeddingLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<WeddingOverviewPage />} />
            <Route path="guests" element={<GuestsPage />} />
            <Route path="seating" element={<Seating3DPage />} />
            <Route path="live" element={<LiveOperationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>

          {/* Restricted Family Portal */}
          <Route
            path="/family"
            element={
              <ProtectedRoute requiredRole="family">
                <FamilyLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<FamilyPortalPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastHost />
    </AppProvider>
  );
}
