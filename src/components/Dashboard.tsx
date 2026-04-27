import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import { ViewState } from '../types';
import Agenda from './views/Agenda';
import Services from './views/Services';
import Clients from './views/Clients';
import Finance from './views/Finance';
import Inventory from './views/Inventory';
import Reports from './views/Reports';
import Settings from './views/Settings';
import SubscriptionClub from './views/SubscriptionClub';
import Employees from './views/Employees';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../DataContext';

export default function Dashboard() {
  const [currentView, setCurrentView] = useState<ViewState>('agenda');
  const [isMinimized, setIsMinimized] = useState(false);
  const { signOut, funcionarioId } = useAuth();
  const { employees, roles } = useData();

  // Redirect if current view is not allowed
  useEffect(() => {
    const currentEmployee = employees.find(e => e.id === funcionarioId);
    const currentRole = roles.find(r => r.id === currentEmployee?.roleId);
    const userPermissions = currentRole?.permissions || [];
    
    const checkPermission = (perm: string) => {
      if (userPermissions.includes('full_access')) return true;
      return userPermissions.includes(perm);
    };

    if (userPermissions.length > 0 && !checkPermission(currentView)) {
      // Find the first available permission and switch to it
      const menuItems = ['agenda', 'funcionarios', 'clientes', 'servicos', 'estoque', 'financeiro', 'relatorios', 'clube', 'configuracoes'];
      const firstAllowed = menuItems.find(item => checkPermission(item));
      if (firstAllowed) {
        setCurrentView(firstAllowed as ViewState);
      }
    }
  }, [funcionarioId, employees, roles, currentView]);

  const renderView = () => {
    switch (currentView) {
      case 'agenda': return <Agenda />;
      case 'servicos': return <Services />;
      case 'clientes': return <Clients />;
      case 'financeiro': return <Finance />;
      case 'estoque': return <Inventory />;
      case 'relatorios': return <Reports />;
      case 'configuracoes': return <Settings />;
      case 'clube': return <SubscriptionClub />;
      case 'funcionarios': return <Employees />;
      default: return <Agenda />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar 
        currentView={currentView} 
        onViewChange={setCurrentView} 
        onLogout={signOut} 
        isMinimized={isMinimized}
        onToggleMinimize={() => setIsMinimized(!isMinimized)}
      />
      <main className={`flex-1 transition-all duration-300 ${isMinimized ? 'ml-16' : 'ml-56'} p-8`}>
        <div className="max-w-7xl mx-auto">
          {renderView()}
        </div>
      </main>
    </div>
  );
}
