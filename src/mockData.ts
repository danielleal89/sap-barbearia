import { Employee, Client, Appointment } from './types';

export const mockBarbers: Employee[] = [
  {
    id: 'b1',
    name: 'Carlos Silva',
    email: 'carlos@barberpro.com',
    phone: '(11) 98765-4321',
    avatar: 'https://i.pravatar.cc/150?u=carlos',
    specialties: ['Corte Clássico', 'Barba', 'Degradê'],
    roleId: 'r3',
    isBarber: true,
    active: true,
  },
  {
    id: 'b2',
    name: 'Rafael Mendes',
    email: 'rafael@barberpro.com',
    phone: '(11) 91234-5678',
    avatar: 'https://i.pravatar.cc/150?u=rafael',
    specialties: ['Platinado', 'Sobrancelha', 'Corte Moderno'],
    roleId: 'r3',
    isBarber: true,
    active: true,
  },
  {
    id: 'b3',
    name: 'Bruno Costa',
    email: 'bruno@barberpro.com',
    phone: '(11) 99999-8888',
    avatar: 'https://i.pravatar.cc/150?u=bruno',
    specialties: ['Barba Terapia', 'Corte Infantil'],
    roleId: 'r3',
    isBarber: true,
    active: true,
  }
];

export const mockClients: Client[] = [
  {
    id: 'c1',
    name: 'João Pedro',
    email: 'joao@email.com',
    phone: '(11) 97777-6666',
    avatar: 'https://i.pravatar.cc/150?u=joao',
    lastVisit: '2023-10-15',
  },
  {
    id: 'c2',
    name: 'Marcos Paulo',
    email: 'marcos@email.com',
    phone: '(11) 95555-4444',
    avatar: 'https://i.pravatar.cc/150?u=marcos',
    lastVisit: '2023-10-20',
  },
  {
    id: 'c3',
    name: 'Lucas Almeida',
    email: 'lucas@email.com',
    phone: '(11) 93333-2222',
    avatar: 'https://i.pravatar.cc/150?u=lucas',
    lastVisit: '2023-10-25',
  }
];

export const mockAppointments: Appointment[] = [
  {
    id: 'a1',
    barberId: 'b1',
    clientId: 'c1',
    date: new Date().toISOString().split('T')[0],
    time: '09:00',
    service: 'Corte + Barba',
    status: 'scheduled',
    price: 70,
  },
  {
    id: 'a2',
    barberId: 'b2',
    clientId: 'c2',
    date: new Date().toISOString().split('T')[0],
    time: '10:30',
    service: 'Degradê',
    status: 'scheduled',
    price: 45,
  },
  {
    id: 'a3',
    barberId: 'b1',
    clientId: 'c3',
    date: new Date().toISOString().split('T')[0],
    time: '14:00',
    service: 'Corte Clássico',
    status: 'scheduled',
    price: 50,
  }
];
