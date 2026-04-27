import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Faltam as chaves do Supabase! Por favor, defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas configurações.'
  );
}

export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '');
