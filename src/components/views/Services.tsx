import React, { useState } from 'react';
import { Plus, Search, Edit2, Trash2, X, Lock, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useSettings } from '../../SettingsContext';
import { useData } from '../../DataContext';
import { Service } from '../../types';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function Services() {
  const { serviceFields, allowDuplicateServiceNames } = useSettings();
  const { services, setServices } = useData();
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<Partial<Service>>({});
  const [editingId, setEditingId] = useState<string | null>(null);

  const [deletingService, setDeletingService] = useState<Service | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>(null);

  const [serviceError, setServiceError] = useState('');

  const activeServices = services.filter(s => s.active !== false);

  const isFieldEnabled = (id: string) => serviceFields.find(f => f.id === id)?.enabled;
  const isFieldShown = (id: string) => serviceFields.find(f => f.id === id)?.showInList;

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setServiceError('');
  };

  const handlePriceChange = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    const price = numbers ? parseInt(numbers, 10) / 100 : 0;
    handleInputChange('price', price);
  };

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const formatValue = (val: number | undefined) => {
    if (val === undefined) return 'R$ 0,00';
    const numStr = Math.round(val * 100).toString().padStart(3, '0');
    const integerPart = numStr.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const decimalPart = numStr.slice(-2);
    return `R$ ${integerPart},${decimalPart}`;
  };

  const { empresaId } = useAuth();
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresaId) return;

    if (!allowDuplicateServiceNames && formData.name) {
      const isDuplicate = services.some(s => 
        s.active !== false && 
        s.id !== editingId && 
        s.name.toLowerCase() === formData.name?.toLowerCase()
      );
      if (isDuplicate) {
        setServiceError('Já existe um serviço ativo com este nome.');
        return;
      }
    }

    try {
      if (editingId) {
        const { error } = await supabase.from('servicos').update({
          nome: formData.name,
          valor: formData.price,
          duracao: formData.duration,
          descricao: formData.description,
          ativo: formData.active !== undefined ? formData.active : true,
        }).eq('id', editingId);

        if (error) throw error;
        setServices(services.map(s => s.id === editingId ? { ...s, ...formData } as Service : s));
      } else {
        const { data: insertedData, error } = await supabase.from('servicos').insert({
          empresa_id: empresaId,
          nome: formData.name || '',
          valor: formData.price || 0,
          duracao: formData.duration || 30, // default if not provided
          descricao: formData.description || '',
          ativo: true
        }).select().single();

        if (error) throw error;

        const newService: Service = {
          id: insertedData.id,
          name: insertedData.nome,
          price: insertedData.valor,
          duration: insertedData.duracao,
          description: insertedData.descricao,
          active: insertedData.ativo,
        };
        setServices([...services, newService]);
      }
      setIsModalOpen(false);
      setFormData({});
      setEditingId(null);
    } catch (err) {
      console.error("Error saving service:", err);
      alert("Erro ao salvar serviço no banco de dados.");
    }
  };

  const confirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    if (deletingService) {
      try {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: deletePassword,
        });

        if (signInError) {
          setDeleteError('Senha incorreta.');
          return;
        }

        const { error } = await supabase.from('servicos').update({ ativo: false }).eq('id', deletingService.id);
        if (error) throw error;
        
        setServices(services.map(s => s.id === deletingService.id ? { ...s, active: false } : s));
      } catch (err) {
        console.error("Error deleting service:", err);
        setDeleteError('Erro ao deletar serviço.');
        return;
      }
    }
    setDeletingService(null);
    setDeletePassword('');
    setDeleteError('');
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormData({ name: '', price: 0, duration: 30, description: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (service: Service) => {
    setEditingId(service.id);
    setFormData(service);
    setIsModalOpen(true);
  };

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

  const filteredServices = activeServices.filter(service => {
    const query = searchQuery.toLowerCase();
    return (
      service.name.toLowerCase().includes(query) ||
      (service.description && service.description.toLowerCase().includes(query))
    );
  });

  const sortedServices = [...filteredServices].sort((a, b) => {
    if (!sortConfig) return 0;
    
    const aValue = a[sortConfig.key as keyof Service];
    const bValue = b[sortConfig.key as keyof Service];

    if (aValue === bValue) return 0;
    
    if (aValue === undefined || aValue === null) return sortConfig.direction === 'asc' ? 1 : -1;
    if (bValue === undefined || bValue === null) return sortConfig.direction === 'asc' ? -1 : 1;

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
          <h2 className="text-2xl font-bold text-slate-900">Serviços</h2>
          <p className="text-slate-500">Gerencie os serviços oferecidos</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex justify-between items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Buscar serviço..." 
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
            Novo Serviço
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {isFieldShown('name') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('name')}>
                    <div className="flex items-center justify-between">Serviço {getSortIcon('name')}</div>
                  </th>
                )}
                {isFieldShown('price') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('price')}>
                    <div className="flex items-center justify-between">Preço {getSortIcon('price')}</div>
                  </th>
                )}
                {isFieldShown('duration') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('duration')}>
                    <div className="flex items-center justify-between">Duração {getSortIcon('duration')}</div>
                  </th>
                )}
                {isFieldShown('description') && (
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100 cursor-pointer hover:bg-slate-100 transition-colors" onClick={() => handleSort('description')}>
                    <div className="flex items-center justify-between">Descrição {getSortIcon('description')}</div>
                  </th>
                )}
                <th className="py-3 px-4 text-sm font-medium text-slate-500 text-center w-24">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedServices.map(service => (
                <tr key={service.id} className="hover:bg-slate-50/50 transition-colors">
                  {isFieldShown('name') && (
                    <td className="py-2 px-4 border-r border-slate-100">
                      <p className="text-sm font-medium text-slate-900">{service.name}</p>
                    </td>
                  )}
                  {isFieldShown('price') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {formatCurrency(service.price)}
                    </td>
                  )}
                  {isFieldShown('duration') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {service.duration ? `${service.duration} min` : '-'}
                    </td>
                  )}
                  {isFieldShown('description') && (
                    <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                      {service.description || '-'}
                    </td>
                  )}
                  <td className="py-2 px-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button 
                        onClick={() => openEditModal(service)}
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => setDeletingService(service)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {sortedServices.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 text-sm">
                    Nenhum serviço encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Novo/Editar Serviço */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingId ? 'Editar Serviço' : 'Novo Serviço'}</h3>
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nome do Serviço *</label>
                  <input 
                    type="text" 
                    required
                    value={formData.name || ''}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="Ex: Corte de Cabelo"
                    className={`w-full px-2 py-1.5 border rounded-lg text-sm focus:ring-2 outline-none ${serviceError ? 'border-red-500 focus:ring-red-600' : 'border-slate-200 focus:ring-blue-600'}`}
                  />
                  {serviceError && <p className="text-red-500 text-xs mt-1 font-medium">{serviceError}</p>}
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-2">
                {isFieldEnabled('price') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Preço *</label>
                    <input 
                      type="text" 
                      required
                      value={formatValue(formData.price)}
                      onChange={(e) => handlePriceChange(e.target.value)}
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                )}
                {isFieldEnabled('duration') && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Duração (min)</label>
                    <input 
                      type="number" 
                      min="5"
                      step="5"
                      value={formData.duration || ''}
                      onChange={(e) => handleInputChange('duration', parseInt(e.target.value))}
                      placeholder="Ex: 30"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    />
                  </div>
                )}
              </div>

              {isFieldEnabled('description') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Descrição (Opcional)</label>
                  <textarea 
                    value={formData.description || ''}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Detalhes do serviço..."
                    rows={3}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none resize-none"
                  />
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

      {/* Modal Excluir Serviço */}
      {deletingService && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-red-600">Excluir Serviço</h3>
              <button 
                onClick={() => {
                  setDeletingService(null);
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
                Tem certeza que deseja excluir o serviço <strong>{deletingService.name}</strong>?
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
                    setDeletingService(null);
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
    </div>
  );
}
