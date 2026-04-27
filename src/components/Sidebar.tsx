import React from 'react';
import { 
  Calendar, 
  DollarSign, 
  Package, 
  Users, 
  Scissors, 
  BarChart2, 
  Settings, 
  Crown,
  LogOut,
  ChevronLeft,
  ChevronRight,
  List,
  UserCog
} from 'lucide-react';
import { ViewState } from '../types';
import { useSettings } from '../SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../DataContext';

interface SidebarProps {
  currentView: ViewState;
  onViewChange: (view: ViewState) => void;
  onLogout: () => void;
  isMinimized: boolean;
  onToggleMinimize: () => void;
}

export default function Sidebar({ currentView, onViewChange, onLogout, isMinimized, onToggleMinimize }: SidebarProps) {
  const { logoUrl, companyName } = useSettings();
  const { funcionarioId } = useAuth();
  const { employees, roles } = useData();

  // Find the currently logged-in employee and their role to determine permissions
  const currentEmployee = employees.find(e => e.id === funcionarioId);
  const currentRole = roles.find(r => r.id === currentEmployee?.roleId);
  
  // A role with 'full_access' can optionally bypass constraints or we just rely on permissions array.
  // We'll read the "permissions" array explicitly. 
  // If no role/employee is found, safe fallback is empty array.
  const userPermissions = currentRole?.permissions || [];

  const checkPermission = (perm: string) => {
    // Se o usuário logado tiver o role 'admin' e se 'full_access' for enviado pelo banco de dados na importação.
    // Como a configuração original permite habilitar flag pra cada item individualmente, validamos contra o array ou full_access.
    if (userPermissions.includes('full_access')) return true;
    return userPermissions.includes(perm);
  };

  const menuItems = [
    { id: 'agenda', label: 'Agenda', icon: Calendar },
    { id: 'funcionarios', label: 'Funcionários', icon: UserCog },
    { id: 'clientes', label: 'Clientes', icon: Users },
    { id: 'servicos', label: 'Serviços', icon: List },
    { id: 'estoque', label: 'Estoque', icon: Package },
    { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
    { id: 'relatorios', label: 'Relatórios', icon: BarChart2 },
    { id: 'clube', label: 'Clube de Assinatura', icon: Crown },
    { id: 'configuracoes', label: 'Configurações', icon: Settings },
  ] as const;

  // Filter items based on the permissions array
  const visibleMenuItems = menuItems.filter(item => checkPermission(item.id));

  return (
    <aside className={`${isMinimized ? 'w-16' : 'w-56'} transition-all duration-300 bg-blue-900 text-white flex flex-col h-screen fixed left-0 top-0 z-50`}>
      <div className={`p-6 flex items-center ${isMinimized ? 'justify-center' : 'gap-3'} border-b border-blue-800 relative min-h-[88px]`}>
  
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className={`object-contain transition-all duration-300 ${isMinimized ? 'w-8 h-8' : 'w-full max-h-12'}`} />
          ) : (
            <>
              <span className="text-2xl leading-none">💈</span>
      
              {!isMinimized && (
                <div className="overflow-hidden whitespace-nowrap">
                  <h1 className="font-bold text-xl tracking-tight">{companyName}</h1>
                  <p className="text-blue-300 text-xs">Painel Administrativo</p>
                </div>
              )}
            </>
          )}

        <button 
          onClick={onToggleMinimize}
          className="absolute -right-3 top-8 bg-blue-800 text-white p-1 rounded-full border border-blue-700 hover:bg-blue-700 transition-colors"
        >
          {isMinimized ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto overflow-x-hidden">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onViewChange(item.id as ViewState)}
              title={isMinimized ? item.label : undefined}
              className={`w-full flex items-center ${isMinimized ? 'justify-center' : 'gap-3'} px-3 py-3 rounded-xl transition-all ${
                isActive 
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' 
                  : 'text-blue-200 hover:bg-blue-800/50 hover:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-blue-300'}`} />
              {!isMinimized && <span className="font-medium whitespace-nowrap text-sm">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-blue-800">
        <button 
          onClick={onLogout}
          title={isMinimized ? 'Sair' : undefined}
          className={`w-full flex items-center ${isMinimized ? 'justify-center' : 'gap-3'} px-3 py-3 rounded-xl text-blue-200 hover:bg-red-500/10 hover:text-red-400 transition-all`}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!isMinimized && <span className="font-medium whitespace-nowrap text-sm">Sair</span>}
        </button>
      </div>
    </aside>
  );
}
