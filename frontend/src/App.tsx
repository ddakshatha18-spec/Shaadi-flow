import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './hooks/useAppState';
import { ToastHost } from './components/ToastHost';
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

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Level 1: Planner Workspace */}
          <Route path="/planner" element={<PlannerLayout />}>
            <Route index element={<PlannerOverviewPage />} />
            <Route path="weddings" element={<MyWeddingsPage />} />
            <Route path="venues" element={<VenuesPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="settings" element={<AccountSettingsPage />} />
          </Route>

          {/* Level 2: Individual Wedding Workspace */}
          <Route path="/planner/weddings/:weddingId" element={<WeddingLayout />}>
            <Route index element={<WeddingOverviewPage />} />
            <Route path="guests" element={<GuestsPage />} />
            <Route path="seating" element={<Seating3DPage />} />
            <Route path="live" element={<LiveOperationsPage />} />
            <Route path="reports" element={<ReportsPage />} />
          </Route>

          {/* Restricted Family Portal */}
          <Route path="/family" element={<FamilyLayout />}>
            <Route index element={<FamilyPortalPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastHost />
    </AppProvider>
  );
}
