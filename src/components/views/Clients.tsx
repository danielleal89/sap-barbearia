import React, { useState } from 'react';
import { Plus, Search, Edit2, Trash2, Calendar, X, Lock, ArrowUpDown, ArrowUp, ArrowDown, Star, History } from 'lucide-react';
import { useSettings } from '../../SettingsContext';
import { useData } from '../../DataContext';
import { useAuth } from '../../contexts/AuthContext';
import { Client } from '../../types';
import { supabase } from '../../lib/supabase';

export default function Clients() {
  const { clientFields } = useSettings();
  const { clients, setClients, employees, appointments, services } = useData();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Client>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [birthdayError, setBirthdayError] = useState('');

  const [deletingClient, setDeletingClient] = useState<Client | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const [historyClient, setHistoryClient] = useState<Client | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const activeBarbers = employees.filter(e => e.isBarber && e.active !== false);

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length === 0) return '';
    if (numbers.length <= 2) return `(${numbers}`;
    if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
  };

  const formatBirthday = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length === 0) return '';
    if (numbers.length <= 2) return numbers;
    return `${numbers.slice(0, 2)}/${numbers.slice(2, 4)}`;
  };

  const handleInputChange = (field: string, value: string) => {
    if (field === 'phone') {
      setFormData(prev => ({ ...prev, [field]: formatPhone(value) }));
    } else if (field === 'birthday') {
      setFormData(prev => ({ ...prev, [field]: formatBirthday(value) }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const validateBirthday = (birthday: string) => {
    if (!birthday) return true;
    const numbers = birthday.replace(/\D/g, '');
    if (numbers.length !== 4) return false;
    const day = parseInt(numbers.slice(0, 2), 10);
    const month = parseInt(numbers.slice(2, 4), 10);
    if (day < 1 || day > 31) return false;
    if (month < 1 || month > 12) return false;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.birthday && !validateBirthday(formData.birthday)) {
      setBirthdayError('Data inválida. O dia deve ser de 01 a 31 e o mês de 01 a 12.');
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Extract parts to convert DD/MM into YYYY-MM-DD
      let dbBirthday = null;
      if (formData.birthday) {
         const parts = formData.birthday.split('/');
         if (parts.length === 2) {
           dbBirthday = `2000-${parts[1]}-${parts[0]}`; // Using year 2000 as placeholder for birthday
         }
      }

      if (editingId) {
        const { error } = await supabase.from('clientes').update({
          nome: formData.name,
          email: formData.email,
          telefone: formData.phone,
          aniversario: dbBirthday,
          barbeiro_favorito_id: formData.favoriteBarberId || null,
        }).eq('id', editingId);

        if (error) throw error;
        
        setClients(clients.map(c => c.id === editingId ? { ...c, ...formData } as Client : c));
      } else {
        const { data: { user } } = await supabase.auth.getUser();
        
        // Get empresa_id
        const { data: employeeData } = await supabase
          .from('funcionarios')
          .select('empresa_id')
          .eq('auth_user_id', user?.id)
          .single();

        if (employeeData) {
          const { data: insertedData, error } = await supabase.from('clientes').insert({
            empresa_id: employeeData.empresa_id,
            nome: formData.name || '',
            email: formData.email || null,
            telefone: formData.phone || null,
            aniversario: dbBirthday,
            barbeiro_favorito_id: formData.favoriteBarberId || null,
          }).select().single();

          if (error) throw error;

          const newClient: Client = {
            id: insertedData.id,
            name: insertedData.nome,
            email: insertedData.email || '',
            phone: insertedData.telefone || '',
            birthday: formData.birthday || '',
            favoriteBarberId: insertedData.barbeiro_favorito_id || '',
          };
          setClients([...clients, newClient]);
        }
      }
      setIsModalOpen(false);
      setFormData({});
      setEditingId(null);
    } catch (err) {
      console.error("Error saving client:", err);
      // fallback to old logic if offline or error? No, just alert
      alert("Erro ao salvar cliente no banco de dados.");
    }
  };

  const confirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    if (deletingClient) {
      try {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: deletePassword,
        });

        if (signInError) {
          setDeleteError('Senha incorreta.');
          return;
        }

        const { error } = await supabase.from('clientes').delete().eq('id', deletingClient.id);
        if (error) throw error;
        
        setClients(clients.filter(c => c.id !== deletingClient.id));
        setDeletingClient(null);
        setDeletePassword('');
        setDeleteError('');
      } catch (err) {
        console.error("Error deleting client:", err);
        setDeleteError('Erro ao deletar cliente no banco de dados.');
      }
    }
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormData({ name: '', email: '', phone: '', birthday: '', favoriteBarberId: '' });
    setBirthdayError('');
    setIsModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingId(client.id);
    let formattedBirthday = client.birthday || '';
    if (formattedBirthday.includes('-')) {
      const parts = formattedBirthday.split('-');
      if (parts.length === 3) {
        formattedBirthday = `${parts[2]}/${parts[1]}`;
      }
    }
    setFormData({ ...client, birthday: formattedBirthday });
    setBirthdayError('');
    setIsModalOpen(true);
  };

  const isFieldEnabled = (id: string) => clientFields.find(f => f.id === id)?.enabled;
  const isFieldShown = (id: string) => clientFields.find(f => f.id === id)?.showInList;

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key: string) => {
    if (sortConfig?.key !== key) return <ArrowUpDown className="w-3 h-3 ml-1 opacity-40" />;
    return sortConfig.direction === 'asc' ? <ArrowUp className="w-3 h-3 ml-1" /> : <ArrowDown className="w-3 h-3 ml-1" />;
  };

  const filteredClients = clients.filter(client => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase().trim();
    const nameMatch = client.name?.toLowerCase().includes(query) || false;
    const emailMatch = client.email?.toLowerCase().includes(query) || false;
    const phoneMatch = client.phone?.includes(query) || false;
    return nameMatch || emailMatch || phoneMatch;
  });

  const sortedClients = [...filteredClients].sort((a, b) => {
    if (!sortConfig) return 0;
    
    let aValue: any = a[sortConfig.key as keyof Client];
    let bValue: any = b[sortConfig.key as keyof Client];

    if (sortConfig.key === 'favoriteBarberId') {
       aValue = a.favoriteBarberId ? employees.find(barber => barber.id === a.favoriteBarberId)?.name || '' : '';
       bValue = b.favoriteBarberId ? employees.find(barber => barber.id === b.favoriteBarberId)?.name || '' : '';
    }

    if (aValue === bValue) return 0;
    
    if (!aValue) return sortConfig.direction === 'asc' ? 1 : -1;
    if (!bValue) return sortConfig.direction === 'asc' ? -1 : 1;

    if (aValue < bValue) {
      return sortConfig.direction === 'asc' ? -1 : 1;
    }
    if (aValue > bValue) {
      return sortConfig.direction === 'asc' ? 1 : -1;
    }
    return 0;
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Clientes</h2>
          <p className="text-slate-500">Gerencie o cadastro de clientes</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Buscar cliente..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none w-48"
            />
          </div>
          <button 
            onClick={openNewModal}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Novo Cliente
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {isFieldShown('name') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('name')}>
                    <div className="flex items-center justify-between">Cliente {getSortIcon('name')}</div>
                  </th>
                )}
                {isFieldShown('email') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('email')}>
                    <div className="flex items-center justify-between">E-mail {getSortIcon('email')}</div>
                  </th>
                )}
                {isFieldShown('phone') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('phone')}>
                    <div className="flex items-center justify-between">Telefone {getSortIcon('phone')}</div>
                  </th>
                )}
                {isFieldShown('birthday') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors w-24" onClick={() => handleSort('birthday')}>
                    <div className="flex items-center justify-between">Aniver. {getSortIcon('birthday')}</div>
                  </th>
                )}
                {isFieldShown('favoriteBarberId') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('favoriteBarberId')}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5" /> Barbeiro
                      </div>
                      {getSortIcon('favoriteBarberId')}
                    </div>
                  </th>
                )}
                {isFieldShown('history') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 text-center w-24 border-r border-slate-100">Histórico</th>
                )}
                <th className="py-3 px-4 text-sm font-medium text-slate-500 text-center w-24">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedClients.map(client => (
                <tr key={client.id} className="hover:bg-slate-50/50 transition-colors">
                  {isFieldShown('name') && (
                    <td className="py-2 px-4 border-r border-slate-100">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{client.name}</p>
                      </div>
                    </td>
                  )}
                  {isFieldShown('email') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {client.email || '-'}
                    </td>
                  )}
                  {isFieldShown('phone') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {client.phone}
                    </td>
                  )}
                  {isFieldShown('birthday') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {client.birthday ? (client.birthday.includes('-') ? new Date(client.birthday).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }) : client.birthday) : '-'}
                    </td>
                  )}
                  {isFieldShown('favoriteBarberId') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {client.favoriteBarberId ? employees.find(b => b.id === client.favoriteBarberId)?.name || '-' : '-'}
                    </td>
                  )}
                  {isFieldShown('history') && (
                    <td className="py-2 px-4 text-center border-r border-slate-100">
                      <button 
                        onClick={() => setHistoryClient(client)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors inline-flex justify-center"
                        title="Ver Histórico"
                      >
                        <History className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                  <td className="py-2 px-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button 
                        onClick={() => openEditModal(client)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setDeletingClient(client)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Novo/Editar Cliente */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingId ? 'Editar Cliente' : 'Novo Cliente'}</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
              {isFieldEnabled('name') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nome *</label>
                  <input 
                    type="text" 
                    required
                    value={formData.name || ''}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}
              {isFieldEnabled('email') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
                  <input 
                    type="email" 
                    value={formData.email || ''}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {isFieldEnabled('phone') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                    <input 
                      type="tel" 
                      value={formData.phone || ''}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      placeholder="(XX) XXXXX-XXXX"
                      maxLength={15}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                )}
                {isFieldEnabled('birthday') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Aniversário</label>
                    <input 
                      type="text" 
                      value={formData.birthday || ''}
                      onChange={(e) => {
                        handleInputChange('birthday', e.target.value);
                        setBirthdayError('');
                      }}
                      placeholder="DD/MM"
                      maxLength={5}
                      className={`w-full px-2 py-1.5 border ${birthdayError ? 'border-red-500 focus:ring-red-600' : 'border-slate-200 focus:ring-blue-600'} rounded-lg text-sm focus:ring-2 outline-none`}
                    />
                    {birthdayError && <p className="text-red-500 text-xs mt-1">{birthdayError}</p>}
                  </div>
                )}
              </div>
              
              {isFieldEnabled('favoriteBarberId') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Barbeiro Favorito (Opcional)</label>
                  <select
                    value={formData.favoriteBarberId || ''}
                    onChange={(e) => handleInputChange('favoriteBarberId', e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="">Nenhum</option>
                    {activeBarbers.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-2 flex gap-2">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Excluir Cliente */}
      {deletingClient && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-red-600">Excluir Cliente</h3>
              <button 
                onClick={() => {
                  setDeletingClient(null);
                  setDeletePassword('');
                  setDeleteError('');
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={confirmDelete} className="p-4 space-y-3">
              <p className="text-sm text-slate-600 mb-4">
                Tem certeza que deseja excluir o cliente <strong>{deletingClient.name}</strong>?
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Confirme sua senha</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input 
                    type="password" 
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Sua senha de login"
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-red-600 outline-none"
                  />
                </div>
                {deleteError && <p className="text-red-500 text-xs mt-1">{deleteError}</p>}
              </div>
              <div className="pt-2 flex gap-2">
                <button 
                  type="button"
                  onClick={() => {
                    setDeletingClient(null);
                    setDeletePassword('');
                    setDeleteError('');
                  }}
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                >
                  Excluir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Histórico do Cliente */}
      {historyClient && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[480px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Histórico de Agendamentos - {historyClient.name}</h3>
              <button 
                onClick={() => setHistoryClient(null)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              {appointments.filter(a => a.clientId === historyClient.id).length === 0 ? (
                <p className="text-center text-slate-500 py-4">Nenhum agendamento encontrado.</p>
              ) : (
                <div className="space-y-3">
                  {appointments.filter(a => a.clientId === historyClient.id).sort((a, b) => new Date(b.date + 'T' + b.time).getTime() - new Date(a.date + 'T' + a.time).getTime()).map(appt => {
                    const barber = employees.find(e => e.id === appt.barberId);
                    const service = services.find(s => s.id === appt.service);
                    return (
                      <div key={appt.id} className="border border-slate-100 rounded-lg p-3 flex justify-between items-center bg-slate-50">
                        <div>
                           <p className="text-sm font-semibold text-slate-900">{new Date(appt.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} às {appt.time}</p>
                           <p className="text-xs text-slate-500 mt-0.5">Barbeiro: {barber?.name || '-'}</p>
                           <p className="text-xs text-slate-500">Serviço: {service?.name || appt.service}</p>
                        </div>
                        <div className="text-right">
                           <p className="text-sm font-medium text-slate-900 border border-slate-200 px-2 py-1 rounded bg-white mt-1 w-fit ml-auto">R$ {appt.price.toFixed(2).replace('.', ',')}</p>
                           <span className={`text-[10px] font-bold uppercase mt-2 inline-block px-2 py-0.5 rounded-full ${
                             appt.status === 'completed' ? 'bg-green-100 text-green-700' :
                             appt.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                             appt.status === 'no_show' ? 'bg-orange-100 text-orange-700' :
                             'bg-blue-100 text-blue-700'
                           }`}>
                             {appt.status === 'completed' ? 'Realizado' :
                              appt.status === 'cancelled' ? 'Cancelado' :
                              appt.status === 'no_show' ? 'Não Compareceu' : 'Agendado'}
                           </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-100 shrink-0">
               <button 
                  onClick={() => setHistoryClient(null)}
                  className="w-full px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Fechar
                </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
