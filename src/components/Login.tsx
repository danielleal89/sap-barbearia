import React, { useState } from 'react';
import { Scissors } from 'lucide-react';
import { motion } from 'motion/react';
import { supabase } from '../lib/supabase';

export default function Login() {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (isRegistering) {
        // Fluxo de Cadastro:
        // 1. Cria usuário no Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
        });

        if (authError) throw authError;

        if (authData.user) {
          // 2. Cria Barbearia
          const { data: empresa, error: empresaError } = await supabase
            .from('empresas')
            .insert({ nome_fantasia: companyName })
            .select()
            .single();
            
          if (empresaError) throw empresaError;

          // 3. Cria Perfil Admin
          const { data: perfil, error: perfilError } = await supabase
            .from('perfil')
            .insert({ 
              empresa_id: empresa.id, 
              nome: 'Administrador',
              permissoes: ['agenda', 'servicos', 'financeiro', 'estoque', 'clientes', 'barbeiros', 'relatorios', 'configuracoes', 'clube', 'funcionarios']
            })
            .select()
            .single();

          if (perfilError) throw perfilError;

          // 4. Cria Funcionário Admin logado
          const { error: funcError } = await supabase
            .from('funcionarios')
            .insert({
              auth_user_id: authData.user.id,
              empresa_id: empresa.id,
              perfil_id: perfil.id,
              nome: 'Admin',
              email: authData.user.email,
              barbeiro: false,
              ativo: true
            });

          if (funcError) throw funcError;
          
          // 5. Configurações padrão e funcionamento (Opcional por enquanto)
          await supabase.from('configuracoes').insert({ empresa_id: empresa.id });
          await supabase.from('funcionamento').insert({ 
            empresa_id: empresa.id, 
            abertura: '09:00', 
            fechamento: '19:00' 
          });
        }
      } else {
        // Fluxo de Login normal
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        
        if (loginError) throw loginError;
      }
    } catch (err: any) {
      console.error(err);
      let errorMessage = err.message || 'Ocorreu um erro.';
      if (errorMessage === 'Invalid login credentials') {
        errorMessage = 'E-mail ou senha incorretos.';
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-blue-900 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="bg-blue-600 p-4 rounded-full mb-4">
            <Scissors className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">BarberPro</h1>
          <p className="text-slate-500 text-sm mt-1">Gerenciamento inteligente</p>
        </div>

        {error && (
          <div className="mb-4 bg-red-50 text-red-600 p-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {isRegistering && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Nome da Barbearia</label>
              <input 
                type="text" 
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
                placeholder="Ex: Barbearia do João"
                required={isRegistering}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
              placeholder="admin@barberpro.com"
              required
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Senha</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:ring-2 focus:ring-blue-600 focus:border-transparent outline-none transition-all"
              placeholder="••••••••"
              required
            />
          </div>

          <button 
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-medium py-3 rounded-lg transition-colors shadow-lg shadow-blue-600/30"
          >
            {loading ? 'Aguarde...' : (isRegistering ? 'Criar Barbearia' : 'Entrar')}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <p className="text-slate-600">
            {isRegistering ? 'Já tem uma conta?' : 'Ainda não tem uma barbearia cadastrada?'}
            <button 
              onClick={() => setIsRegistering(!isRegistering)} 
              className="ml-2 text-blue-600 font-medium hover:underline focus:outline-none"
            >
              {isRegistering ? 'Fazer login' : 'Criar minha conta agora'}
            </button>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
