/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User } from './types/index.ts';
import { InstitutionalHeader } from './components/common/InstitutionalHeader.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { HODDashboard } from './components/hod/HODDashboard.tsx';
import { FacultyDashboard } from './components/faculty/FacultyDashboard.tsx';
import { StudentDashboard } from './components/student/StudentDashboard.tsx';
import { AuthPage } from './components/auth/AuthPage.tsx';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Always start cleanly on the login page when the app or deployed URL loads
  useEffect(() => {
    let active = true;
    async function initAuth() {
      try {
        try {
          localStorage.removeItem('papergen_auth_user');
          sessionStorage.removeItem('papergen_auth_user');
        } catch {
          // Ignore storage errors
        }
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
        if (active) {
          setCurrentUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }
    initAuth();
    return () => {
      active = false;
    };
  }, []);

  const handleLoginSuccess = (user: User) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem('papergen_auth_user');
      sessionStorage.removeItem('papergen_auth_user');
    } catch {
      // Ignore storage errors
    }
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-3 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs uppercase tracking-wider text-slate-300 font-mono">
            Loading PaperGenAI Academic Portal...
          </p>
        </div>
      </div>
    );
  }

  // If no user is authenticated, render the dedicated Student / Staff Authentication Page
  if (!currentUser) {
    return (
      <AuthPage
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-100 flex flex-col font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Official Institutional Header */}
      <InstitutionalHeader
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Viewport Container */}
      <main className="flex-1 max-w-7xl w-full min-w-0 mx-auto p-3 sm:p-6 lg:p-8">
        {currentUser.role === 'ADMIN' && (
          <AdminDashboard currentUser={currentUser} />
        )}

        {currentUser.role === 'HOD' && (
          <HODDashboard currentUser={currentUser} />
        )}

        {currentUser.role === 'FACULTY' && (
          <FacultyDashboard currentUser={currentUser} />
        )}

        {currentUser.role === 'STUDENT' && (
          <StudentDashboard
            currentUser={currentUser}
            onUpdateCurrentUser={handleLoginSuccess}
          />
        )}
      </main>

      {/* Institutional Footer (Hidden in Print) */}
      <footer className="no-print border-t border-slate-300 bg-white py-6 px-4 text-center text-xs text-slate-500 space-y-1">
        <p className="font-semibold text-slate-800">
          SJB INSTITUTE OF TECHNOLOGY (SJBIT), BENGALURU
        </p>
        <p className="text-[11px] text-slate-500">
          PaperGenAI – AI-Assisted Syllabus-Based Question Paper Generation System for MCA Department
        </p>
        <p className="text-[10px] text-slate-400 font-mono pt-1">
          Accredited by NAAC with 'A+' Grade · NBA Accredited · Affiliated to VTU Belagavi · Approved by AICTE · All Rights Reserved © 2026–2027
        </p>
      </footer>
    </div>
  );
}
