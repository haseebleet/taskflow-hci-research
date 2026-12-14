import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { AdaptationProvider } from './context/AdaptationContext.jsx';
import Navbar from './components/common/Navbar.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import WorkspacePage from './pages/WorkspacePage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import ExperimentPortalPage from './pages/ExperimentPortalPage.jsx';
import ResearcherDashboardPage from './pages/ResearcherDashboardPage.jsx';

function ProtectedRoute({ children, requireResearcher = false }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading TaskFlow...</div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (requireResearcher && user.role !== 'researcher') {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppShell() {
  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Navbar />
      <main className="mx-auto w-full max-w-screen-2xl px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/experiment" element={<ExperimentPortalPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <WorkspacePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/researcher"
            element={
              <ProtectedRoute requireResearcher>
                <ResearcherDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AdaptationProvider>
          <AppShell />
        </AdaptationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
