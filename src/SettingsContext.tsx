import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { useAuth } from './contexts/AuthContext';

export interface FieldConfig {
  id: string;
  label: string;
  showInList: boolean;
  enabled: boolean;
}

export const defaultEmployeeFields: FieldConfig[] = [
  { id: 'name', label: 'Nome', showInList: true, enabled: true },
  { id: 'email', label: 'E-mail', showInList: true, enabled: true },
  { id: 'phone', label: 'Telefone', showInList: true, enabled: true },
  { id: 'roleId', label: 'Perfil', showInList: true, enabled: true },
  { id: 'isBarber', label: 'É Barbeiro?', showInList: true, enabled: true },
  { id: 'specialties', label: 'Especialidades', showInList: true, enabled: true },
  { id: 'birthday', label: 'Data de Nascimento', showInList: false, enabled: true },
  { id: 'avatar', label: 'Foto', showInList: true, enabled: true },
];

export const defaultClientFields: FieldConfig[] = [
  { id: 'name', label: 'Nome', showInList: true, enabled: true },
  { id: 'email', label: 'E-mail', showInList: false, enabled: false },
  { id: 'phone', label: 'Telefone', showInList: true, enabled: true },
  { id: 'birthday', label: 'Aniversário', showInList: true, enabled: true },
  { id: 'favoriteBarberId', label: 'Barbeiro Favorito', showInList: true, enabled: true },
  { id: 'history', label: 'Histórico', showInList: true, enabled: true },
];

export const defaultServiceFields: FieldConfig[] = [
  { id: 'name', label: 'Nome', showInList: true, enabled: true },
  { id: 'price', label: 'Preço', showInList: true, enabled: true },
  { id: 'duration', label: 'Duração', showInList: false, enabled: false }, // Disabled duration field
  { id: 'description', label: 'Descrição', showInList: true, enabled: true },
];

export interface BusinessHours {
  openTime: string;
  closeTime: string;
  hasInterval: boolean;
  intervalStart: string;
  intervalEnd: string;
  allowAppointmentsDuringInterval: boolean;
}

export const defaultBusinessHours: BusinessHours = {
  openTime: '09:00',
  closeTime: '19:00',
  hasInterval: true,
  intervalStart: '12:00',
  intervalEnd: '13:00',
  allowAppointmentsDuringInterval: false
};

interface SettingsContextType {
  companyName: string;
  setCompanyName: (name: string) => void;
  logoUrl: string;
  setLogoUrl: (url: string) => void;
  businessHours: BusinessHours;
  setBusinessHours: (hours: BusinessHours) => void;
  employeeFields: FieldConfig[];
  setEmployeeFields: (fields: FieldConfig[]) => void;
  clientFields: FieldConfig[];
  setClientFields: (fields: FieldConfig[]) => void;
  serviceFields: FieldConfig[];
  setServiceFields: (fields: FieldConfig[]) => void;
  allowDuplicateServiceNames: boolean;
  setAllowDuplicateServiceNames: (allow: boolean) => void;
  // Helpers to push to DB
  saveCompanyData: () => Promise<void>;
  saveBusinessHours: () => Promise<void>;
  saveEmployeeFields: () => Promise<void>;
  saveClientFields: () => Promise<void>;
  saveServiceFields: () => Promise<void>;
  isSettingsLoading: boolean;
}

export const SettingsContext = createContext<SettingsContextType>({
  companyName: 'BarberPro',
  setCompanyName: () => {},
  logoUrl: '',
  setLogoUrl: () => {},
  businessHours: defaultBusinessHours,
  setBusinessHours: () => {},
  employeeFields: defaultEmployeeFields,
  setEmployeeFields: () => {},
  clientFields: defaultClientFields,
  setClientFields: () => {},
  serviceFields: defaultServiceFields,
  setServiceFields: () => {},
  allowDuplicateServiceNames: false,
  setAllowDuplicateServiceNames: () => {},
  saveCompanyData: async () => {},
  saveBusinessHours: async () => {},
  saveEmployeeFields: async () => {},
  saveClientFields: async () => {},
  saveServiceFields: async () => {},
  isSettingsLoading: true,
});

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { empresaId, isLoading: authLoading } = useAuth();
  
  const [companyName, setCompanyName] = useState<string>('BarberPro');
  const [logoUrl, setLogoUrl] = useState<string>('');
  const [businessHours, setBusinessHours] = useState<BusinessHours>(defaultBusinessHours);
  const [employeeFields, setEmployeeFields] = useState<FieldConfig[]>(defaultEmployeeFields);
  const [clientFields, setClientFields] = useState<FieldConfig[]>(defaultClientFields);
  const [serviceFields, setServiceFields] = useState<FieldConfig[]>(defaultServiceFields);
  const [allowDuplicateServiceNames, setAllowDuplicateServiceNames] = useState<boolean>(false);
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);

  // helper to convert array of fields to object mapping: { fieldId: [enabled, showInList] }
  const toBooleanMap = (fields: FieldConfig[]) => {
    return fields.reduce((acc, field) => ({ ...acc, [field.id]: [field.enabled, field.showInList] }), {});
  };

  const fromBooleanMap = (defaultFields: FieldConfig[], map: Record<string, any>) => {
    if (!map) return defaultFields;
    return defaultFields.map(f => {
      const val = map[f.id];
      if (Array.isArray(val)) {
        return { ...f, enabled: val[0] !== undefined ? val[0] : f.enabled, showInList: val[1] !== undefined ? val[1] : f.showInList };
      } else if (typeof val === 'boolean') {
        return { ...f, enabled: val };
      }
      return f;
    });
  };

  // Load from Supabase on mount/empresaId change
  useEffect(() => {
    async function loadSettings() {
      if (!empresaId) return;
      try {
        // Fetch company
        const { data: empresa } = await supabase.from('empresas').select('*').eq('id', empresaId).single();
        if (empresa) {
          setCompanyName(empresa.nome_fantasia || 'BarberPro');
          setLogoUrl(empresa.logo || '');
        }

        // Fetch funcionamento
        const { data: funcData } = await supabase.from('funcionamento').select('*').eq('empresa_id', empresaId).single();
        if (funcData) {
           setBusinessHours({
             openTime: funcData.abertura ? funcData.abertura.slice(0, 5) : '09:00',
             closeTime: funcData.fechamento ? funcData.fechamento.slice(0, 5) : '19:00',
             hasInterval: funcData.intervalo || false,
             intervalStart: funcData.intervalo_inicio ? funcData.intervalo_inicio.slice(0, 5) : '12:00',
             intervalEnd: funcData.intervalo_fim ? funcData.intervalo_fim.slice(0, 5) : '13:00',
             allowAppointmentsDuringInterval: funcData.agendamento_intervalo || false
           });
        }

        // Fetch user preferences JSON
        let prefs = {};
        const { data: configs } = await supabase.from('configuracoes').select('*').eq('empresa_id', empresaId).single();
        if (configs && configs.preferencias_json) {
           prefs = configs.preferencias_json;
        } else {
           // Insert blank configuration row if none exists
           await supabase.from('configuracoes').insert({ empresa_id: empresaId, preferencias_json: {} });
        }

        if ((prefs as any).funcionarios) {
          setEmployeeFields(fromBooleanMap(defaultEmployeeFields, (prefs as any).funcionarios));
        } else if (Array.isArray((prefs as any).employeeFields)) {
          const oldArray = (prefs as any).employeeFields;
          setEmployeeFields(defaultEmployeeFields.map(df => {
             const found = oldArray.find((o: any) => o.id === df.id);
             return found ? { ...df, enabled: found.enabled } : df;
          }));
        }

        if ((prefs as any).clientes) {
          setClientFields(fromBooleanMap(defaultClientFields, (prefs as any).clientes));
        } else if (Array.isArray((prefs as any).clientFields)) {
          const oldArray = (prefs as any).clientFields;
          setClientFields(defaultClientFields.map(df => {
             const found = oldArray.find((o: any) => o.id === df.id);
             return found ? { ...df, enabled: found.enabled } : df;
          }));
        }

        if ((prefs as any).servicos) {
          setServiceFields(fromBooleanMap(defaultServiceFields, (prefs as any).servicos));
        } else if (Array.isArray((prefs as any).serviceFields)) {
          const oldArray = (prefs as any).serviceFields;
          setServiceFields(defaultServiceFields.map(df => {
             const found = oldArray.find((o: any) => o.id === df.id);
             return found ? { ...df, enabled: found.enabled } : df;
          }));
        }

        if ((prefs as any).allowDuplicateServiceNames !== undefined) setAllowDuplicateServiceNames((prefs as any).allowDuplicateServiceNames);

      } catch (err) {
        console.error('Error loading settings:', err);
      } finally {
        setIsSettingsLoading(false);
      }
    }

    if (!authLoading) {
      loadSettings();
    }
  }, [empresaId, authLoading]);

  // Save helpers
  const saveCompanyData = async () => {
    if (!empresaId) return;
    await supabase.from('empresas').update({
      nome_fantasia: companyName,
      logo: logoUrl
    }).eq('id', empresaId);
  };

  const updateConfigJSONMultiple = async (updates: Record<string, any>) => {
    if (!empresaId) return;
    try {
      const { data: currentConfigs } = await supabase.from('configuracoes').select('preferencias_json').eq('empresa_id', empresaId).single();
      const currentJSON = currentConfigs?.preferencias_json || {};
      const newJSON = { ...currentJSON, ...updates };
      
      await supabase.from('configuracoes').update({
        preferencias_json: newJSON
      }).eq('empresa_id', empresaId);
    } catch(err) {
      console.error('Error updating config', err);
    }
  };

  const updateConfigJSON = async (key: string, value: any) => {
    return updateConfigJSONMultiple({ [key]: value });
  };

  const saveBusinessHours = async () => {
    if (!empresaId) return;
    const { data: funcData } = await supabase.from('funcionamento').select('empresa_id').eq('empresa_id', empresaId).single();
    
    if (funcData) {
      await supabase.from('funcionamento').update({
        abertura: businessHours.openTime,
        fechamento: businessHours.closeTime,
        intervalo: businessHours.hasInterval,
        intervalo_inicio: businessHours.hasInterval ? businessHours.intervalStart : null,
        intervalo_fim: businessHours.hasInterval ? businessHours.intervalEnd : null,
        agendamento_intervalo: businessHours.allowAppointmentsDuringInterval
      }).eq('empresa_id', empresaId);
    } else {
      await supabase.from('funcionamento').insert({
        empresa_id: empresaId,
        abertura: businessHours.openTime,
        fechamento: businessHours.closeTime,
        intervalo: businessHours.hasInterval,
        intervalo_inicio: businessHours.hasInterval ? businessHours.intervalStart : null,
        intervalo_fim: businessHours.hasInterval ? businessHours.intervalEnd : null,
        agendamento_intervalo: businessHours.allowAppointmentsDuringInterval
      });
    }
  };
  const saveEmployeeFields = () => updateConfigJSON('funcionarios', toBooleanMap(employeeFields));
  const saveClientFields = () => updateConfigJSON('clientes', toBooleanMap(clientFields));
  const saveServiceFields = () => updateConfigJSONMultiple({ servicos: toBooleanMap(serviceFields), allowDuplicateServiceNames });

  return (
    <SettingsContext.Provider value={{ 
      companyName, setCompanyName,
      logoUrl, setLogoUrl,
      businessHours, setBusinessHours,
      employeeFields, setEmployeeFields, 
      clientFields, setClientFields, 
      serviceFields, setServiceFields,
      allowDuplicateServiceNames, setAllowDuplicateServiceNames,
      saveCompanyData,
      saveBusinessHours,
      saveEmployeeFields,
      saveClientFields,
      saveServiceFields,
      isSettingsLoading
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => useContext(SettingsContext);
