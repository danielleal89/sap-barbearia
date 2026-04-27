export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  lastVisit?: string;
  birthday?: string;
  favoriteBarberId?: string;
}

export interface Appointment {
  id: string;
  barberId: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  service: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  price: number;
}

export interface BlockedSlot {
  id: string;
  barberId: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
}

export interface Service {
  id: string;
  name: string;
  price: number;
  duration?: number;
  description?: string;
  active?: boolean;
}

export interface SubscriptionPlanItem {
  serviceId: string;
  quantity: number;
}

export interface SubscriptionPlanCustomPerk {
  description: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  type: 'monthly' | 'one-time';
  items: SubscriptionPlanItem[];
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  customPerks: SubscriptionPlanCustomPerk[];
  active?: boolean;
}

export interface Role {
  id: string;
  name: string;
  permissions: string[];
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  phone: string;
  roleId: string;
  active?: boolean;
  isBarber?: boolean;
  avatar?: string;
  specialties?: string[];
  birthday?: string;
}

export type ViewState = 'agenda' | 'servicos' | 'financeiro' | 'estoque' | 'clientes' | 'barbeiros' | 'relatorios' | 'configuracoes' | 'clube' | 'funcionarios';
