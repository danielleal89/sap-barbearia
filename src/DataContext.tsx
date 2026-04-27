import React, { createContext, useContext, useState, useEffect } from 'react';
import { Client, Appointment, BlockedSlot, Service, SubscriptionPlan, Employee, Role } from './types';
import { mockBarbers, mockClients, mockAppointments } from './mockData';
import { supabase } from './lib/supabase';
import { useAuth } from './contexts/AuthContext';

interface DataContextType {
  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  appointments: Appointment[];
  setAppointments: React.Dispatch<React.SetStateAction<Appointment[]>>;
  blockedSlots: BlockedSlot[];
  setBlockedSlots: React.Dispatch<React.SetStateAction<BlockedSlot[]>>;
  services: Service[];
  setServices: React.Dispatch<React.SetStateAction<Service[]>>;
  subscriptionPlans: SubscriptionPlan[];
  setSubscriptionPlans: React.Dispatch<React.SetStateAction<SubscriptionPlan[]>>;
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  roles: Role[];
  setRoles: React.Dispatch<React.SetStateAction<Role[]>>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { empresaId, isLoading: authLoading } = useAuth();
  
  const [clients, setClients] = useState<Client[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<BlockedSlot[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  useEffect(() => {
    async function fetchData() {
      if (!empresaId) return;

      try {
        // Fetch Perfis
        const { data: dbRoles } = await supabase.from('perfil').select('*').eq('empresa_id', empresaId);
        if (dbRoles) {
          setRoles(dbRoles.map(r => {
            let permsArray: string[] = [];
            if (Array.isArray(r.permissoes)) {
              permsArray = r.permissoes;
            } else if (typeof r.permissoes === 'object' && r.permissoes !== null) {
              permsArray = Object.keys(r.permissoes).filter(k => r.permissoes[k]);
            }
            return {
              id: r.id,
              name: r.nome,
              permissions: permsArray
            };
          }));
        }

        // Fetch Funcionarios
        const { data: dbEmployees } = await supabase.from('funcionarios').select('*').eq('empresa_id', empresaId);
        if (dbEmployees) {
          setEmployees(dbEmployees.map(e => ({
            id: e.id,
            name: e.nome,
            email: e.email,
            phone: e.telefone || '',
            roleId: e.perfil_id,
            active: e.ativo,
            isBarber: e.barbeiro,
            avatar: e.foto,
            birthday: e.data_nascimento
          })));
        }

        // Fetch Clientes
        const { data: dbClients } = await supabase.from('clientes').select('*').eq('empresa_id', empresaId);
        if (dbClients) {
          setClients(dbClients.map(c => {
            let birthdayStr = '';
            if (c.aniversario) {
              const dateObj = new Date(c.aniversario);
              const day = String(dateObj.getUTCDate()).padStart(2, '0');
              const month = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
              birthdayStr = `${day}/${month}`;
            }
            return {
              id: c.id,
              name: c.nome,
              email: c.email || '',
              phone: c.telefone || '',
              birthday: birthdayStr,
              favoriteBarberId: c.barbeiro_favorito_id || '',
              active: c.ativo,
              lastVisit: '', // we might need to compute this from agenda
            };
          }));
        }

        // Fetch Servicos
        const { data: dbServices } = await supabase.from('servicos').select('*').eq('empresa_id', empresaId);
        if (dbServices) {
          setServices(dbServices.map(s => ({
            id: s.id,
            name: s.nome,
            price: s.valor,
            duration: s.duracao,
            description: s.descricao || '',
            active: s.ativo
          })));
        }

        // Fetch Agendamentos
        const { data: dbAppointments } = await supabase.from('agendamentos').select('*').eq('empresa_id', empresaId);
        if (dbAppointments) {
          setAppointments(dbAppointments.map(a => {
            let translatedStatus = 'scheduled';
            if (a.status === 'concluido' || a.status === 'realizado') translatedStatus = 'completed';
            if (a.status === 'cancelado') translatedStatus = 'cancelled';
            if (a.status === 'ausente' || a.status === 'faltou') translatedStatus = 'no_show';
            return {
              id: a.id,
              barberId: a.barbeiro_id,
              clientId: a.cliente_id,
              date: a.data,
              time: a.hora_inicio.substring(0, 5), // 'HH:MM:SS' to 'HH:MM'
              service: a.servico_id, // Important: keeping service as ID now, previously was name
              status: translatedStatus as 'scheduled' | 'completed' | 'cancelled' | 'no_show',
              price: a.valor
            };
          }));
        }

        // Fetch Bloqueios
        const { data: dbBlocks } = await supabase.from('bloqueios_agenda').select('*').eq('empresa_id', empresaId);
        if (dbBlocks) {
          setBlockedSlots(dbBlocks.map(b => ({
            id: b.id,
            barberId: b.barbeiro_id,
            date: b.data,
            startTime: b.hora_inicio ? b.hora_inicio.substring(0, 5) : undefined,
            endTime: b.hora_fim ? b.hora_fim.substring(0, 5) : undefined,
            reason: b.motivo
          })));
        }

      } catch (err) {
        console.error("Failed to load initial data from Supabase", err);
      }
    }

    if (!authLoading) {
      fetchData();
    }
  }, [empresaId, authLoading]);

  return (
    <DataContext.Provider value={{ 
      clients, setClients, 
      appointments, setAppointments, 
      blockedSlots, setBlockedSlots, 
      services, setServices, 
      subscriptionPlans, setSubscriptionPlans,
      employees, setEmployees,
      roles, setRoles
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}

