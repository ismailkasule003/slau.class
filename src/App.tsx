import React from 'react';
import { AuthPortal } from './components/AuthPortal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FacultyAdminDashboard } from './components/FacultyAdminDashboard';
import { LecturerDashboard } from './components/LecturerDashboard';
import { RegNumberBindingModal } from './components/RegNumberBindingModal';
import { StudentDashboard } from './components/StudentDashboard';
import { AcademicProvider, useAcademic } from './context/AcademicContext';
import { ThemeProvider } from './context/ThemeContext';

function PortalRouter() {
  const { authReady, currentUser, profile, needsRegNumberBinding, isSuperAdmin, isFacultyOrAdmin } = useAcademic();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
        <div className="text-sm font-medium">Loading academic portal...</div>
      </div>
    );
  }

  if (!currentUser || !profile) {
    return <AuthPortal />;
  }

  return (
    <>
      {isSuperAdmin ? (
        <FacultyAdminDashboard />
      ) : isFacultyOrAdmin ? (
        <LecturerDashboard />
      ) : (
        <StudentDashboard />
      )}
      {!isFacultyOrAdmin && needsRegNumberBinding && <RegNumberBindingModal />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AcademicProvider>
          <PortalRouter />
        </AcademicProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
