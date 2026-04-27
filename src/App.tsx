/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import SetPassword from './components/SetPassword';
import { SettingsProvider } from './SettingsContext';
import { DataProvider } from './DataContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { supabase } from './lib/supabase';

function AppContent() {
  const { session, isLoading } = useAuth();
  const [isRecovery, setIsRecovery] = useState(false);

  useEffect(() => {
    // Escuta o evento PASSWORD_RECOVERY
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
      }
    });

    // Também checa imediatamente se na URL já existe o hash
    if (window.location.hash.includes('type=invite') || window.location.hash.includes('type=recovery')) {
      setIsRecovery(true);
    }

    return () => subscription.unsubscribe();
  }, []);

  if (isLoading && !isRecovery) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50"><p>Carregando...</p></div>;
  }

  if (isRecovery) {
    return <SetPassword onComplete={() => {
      setIsRecovery(false);
      window.location.hash = ''; // Clear hash
    }} />;
  }

  if (!session) {
    return <Login />;
  }

  return (
    <SettingsProvider>
      <DataProvider>
        <Dashboard />
      </DataProvider>
    </SettingsProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

