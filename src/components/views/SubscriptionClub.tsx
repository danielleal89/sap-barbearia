import React, { useState } from 'react';
import { Crown, Check, Plus, X, Trash2 } from 'lucide-react';
import { useData } from '../../DataContext';
import { SubscriptionPlan, SubscriptionPlanItem, SubscriptionPlanCustomPerk } from '../../types';

export default function SubscriptionClub() {
  const { subscriptionPlans, setSubscriptionPlans, services } = useData();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<Partial<SubscriptionPlan>>({
    name: '',
    price: 0,
    type: 'monthly',
    items: [],
    discountType: 'percentage',
    discountValue: 0,
    customPerks: []
  });

  const activePlans = subscriptionPlans.filter(p => p.active !== false);
  const activeServices = services.filter(s => s.active !== false);

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const handlePriceChange = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    const price = numbers ? parseInt(numbers, 10) / 100 : 0;
    setFormData(prev => ({ ...prev, price }));
  };

  const formatValue = (val: number | undefined) => {
    if (val === undefined) return 'R$ 0,00';
    const numStr = Math.round(val * 100).toString().padStart(3, '0');
    const integerPart = numStr.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const decimalPart = numStr.slice(-2);
    return `R$ ${integerPart},${decimalPart}`;
  };

  const openNewModal = () => {
    setEditingId(null);
    setFormData({
      name: '',
      price: 0,
      type: 'monthly',
      items: [],
      discountType: 'percentage',
      discountValue: 0,
      customPerks: []
    });
    setIsModalOpen(true);
  };

  const openEditModal = (plan: SubscriptionPlan) => {
    setEditingId(plan.id);
    setFormData(plan);
    setIsModalOpen(true);
  };

  const deletePlan = (id: string) => {
    if (window.confirm('Tem certeza que deseja excluir este plano?')) {
      setSubscriptionPlans(plans => plans.map(p => p.id === id ? { ...p, active: false } : p));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      setSubscriptionPlans(plans => plans.map(p => p.id === editingId ? { ...p, ...formData } as SubscriptionPlan : p));
    } else {
      const newPlan: SubscriptionPlan = {
        id: `p${Date.now()}`,
        name: formData.name || '',
        price: formData.price || 0,
        type: formData.type || 'monthly',
        items: formData.items || [],
        discountType: formData.discountType || 'percentage',
        discountValue: formData.discountValue || 0,
        customPerks: formData.customPerks || [],
        active: true,
      };
      setSubscriptionPlans([...subscriptionPlans, newPlan]);
    }
    setIsModalOpen(false);
  };

  const addItem = () => {
    if ((formData.items?.length || 0) >= 10) return;
    setFormData(prev => ({
      ...prev,
      items: [...(prev.items || []), { serviceId: '', quantity: 1 }]
    }));
  };

  const updateItem = (index: number, field: keyof SubscriptionPlanItem, value: any) => {
    setFormData(prev => {
      const newItems = [...(prev.items || [])];
      newItems[index] = { ...newItems[index], [field]: value };
      return { ...prev, items: newItems };
    });
  };

  const removeItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      items: (prev.items || []).filter((_, i) => i !== index)
    }));
  };

  const addPerk = () => {
    setFormData(prev => ({
      ...prev,
      customPerks: [...(prev.customPerks || []), { description: '' }]
    }));
  };

  const updatePerk = (index: number, value: string) => {
    setFormData(prev => {
      const newPerks = [...(prev.customPerks || [])];
      newPerks[index] = { description: value };
      return { ...prev, customPerks: newPerks };
    });
  };

  const removePerk = (index: number) => {
    setFormData(prev => ({
      ...prev,
      customPerks: (prev.customPerks || []).filter((_, i) => i !== index)
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Clube de Assinatura</h2>
          <p className="text-slate-500">Gerencie os planos e assinantes</p>
        </div>
        <button 
          onClick={openNewModal}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Novo Plano
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {activePlans.map((plan, index) => (
          <div key={plan.id} className={`rounded-2xl p-6 flex flex-col relative overflow-hidden ${index === 1 ? 'bg-blue-600 shadow-lg shadow-blue-600/20' : 'bg-white shadow-sm border border-slate-100'}`}>
            {index === 1 && (
              <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-900 text-xs font-bold px-3 py-1 rounded-bl-lg">
                MAIS POPULAR
              </div>
            )}
            {index === 1 && <Crown className="w-8 h-8 text-yellow-400 mb-4" />}
            
            <h3 className={`text-lg font-bold mb-2 ${index === 1 ? 'text-white' : 'text-slate-900'}`}>{plan.name}</h3>
            <p className={`text-3xl font-bold mb-6 ${index === 1 ? 'text-white' : 'text-blue-600'}`}>
              {formatCurrency(plan.price)}
              <span className={`text-sm font-normal ${index === 1 ? 'text-blue-200' : 'text-slate-500'}`}>
                {plan.type === 'monthly' ? '/mês' : ' (Única)'}
              </span>
            </p>
            
            <ul className="space-y-3 mb-8 flex-1">
              {plan.items.map((item, i) => {
                const service = services.find(s => s.id === item.serviceId);
                if (!service) return null;
                return (
                  <li key={i} className={`flex items-center gap-2 text-sm ${index === 1 ? 'text-blue-50' : 'text-slate-600'}`}>
                    <Check className={`w-4 h-4 ${index === 1 ? 'text-yellow-400' : 'text-green-500'}`} /> 
                    {item.quantity}x {service.name}
                  </li>
                );
              })}
              
              {plan.discountValue > 0 && (
                <li className={`flex items-center gap-2 text-sm ${index === 1 ? 'text-blue-50' : 'text-slate-600'}`}>
                  <Check className={`w-4 h-4 ${index === 1 ? 'text-yellow-400' : 'text-green-500'}`} /> 
                  {plan.discountType === 'percentage' ? `${plan.discountValue}% off` : `${formatCurrency(plan.discountValue)} off`} em produtos
                </li>
              )}

              {plan.customPerks.map((perk, i) => (
                <li key={`perk-${i}`} className={`flex items-center gap-2 text-sm ${index === 1 ? 'text-blue-50' : 'text-slate-600'}`}>
                  <Check className={`w-4 h-4 ${index === 1 ? 'text-yellow-400' : 'text-green-500'}`} /> 
                  {perk.description}
                </li>
              ))}
            </ul>
            
            <div className="flex gap-2 mt-auto">
              <button 
                onClick={() => openEditModal(plan)}
                className={`flex-1 py-2 font-medium rounded-lg transition-colors ${index === 1 ? 'bg-white text-blue-600 hover:bg-blue-50' : 'border-2 border-blue-600 text-blue-600 hover:bg-blue-50'}`}
              >
                Editar
              </button>
              <button 
                onClick={() => deletePlan(plan.id)}
                className={`p-2 rounded-lg transition-colors ${index === 1 ? 'bg-blue-700 text-blue-200 hover:bg-blue-800 hover:text-white' : 'border-2 border-red-100 text-red-500 hover:bg-red-50 hover:border-red-200'}`}
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[500px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingId ? 'Editar Plano' : 'Novo Plano'}</h3>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nome do Plano *</label>
                  <input 
                    type="text" 
                    required
                    value={formData.name || ''}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    placeholder="Ex: Plano VIP"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
                
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Valor *</label>
                  <input 
                    type="text" 
                    required
                    value={formatValue(formData.price)}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cobrança *</label>
                  <select
                    value={formData.type || 'monthly'}
                    onChange={(e) => setFormData({...formData, type: e.target.value as 'monthly' | 'one-time'})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="monthly">Mensal</option>
                    <option value="one-time">Única</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-medium text-slate-700">Serviços Inclusos (Max 10)</label>
                  <button 
                    type="button"
                    onClick={addItem}
                    disabled={(formData.items?.length || 0) >= 10}
                    className="text-xs text-blue-600 font-medium hover:text-blue-700 disabled:opacity-50 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Adicionar
                  </button>
                </div>
                
                <div className="space-y-2">
                  {formData.items?.map((item, index) => (
                    <div key={index} className="flex gap-2 items-center">
                      <select
                        required
                        value={item.serviceId}
                        onChange={(e) => updateItem(index, 'serviceId', e.target.value)}
                        className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                      >
                        <option value="">Selecione um serviço</option>
                        {activeServices.map(s => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                      <input 
                        type="number"
                        min="1"
                        required
                        value={item.quantity}
                        onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 1)}
                        className="w-20 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        placeholder="Qtd"
                      />
                      <button 
                        type="button"
                        onClick={() => removeItem(index)}
                        className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {(!formData.items || formData.items.length === 0) && (
                    <p className="text-xs text-slate-500 text-center py-2 bg-slate-50 rounded-lg border border-slate-100 border-dashed">
                      Nenhum serviço adicionado.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="block text-xs font-medium text-slate-700 mb-2">Desconto em Produtos</label>
                <div className="flex gap-2">
                  <select
                    value={formData.discountType || 'percentage'}
                    onChange={(e) => setFormData({...formData, discountType: e.target.value as 'percentage' | 'fixed'})}
                    className="w-1/3 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="percentage">Porcentagem (%)</option>
                    <option value="fixed">Valor Fixo (R$)</option>
                  </select>
                  <input 
                    type="number"
                    min="0"
                    value={formData.discountValue || 0}
                    onChange={(e) => setFormData({...formData, discountValue: parseFloat(e.target.value) || 0})}
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    placeholder="Valor do desconto"
                  />
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-medium text-slate-700">Benefícios Personalizados</label>
                  <button 
                    type="button"
                    onClick={addPerk}
                    className="text-xs text-blue-600 font-medium hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Adicionar
                  </button>
                </div>
                
                <div className="space-y-2">
                  {formData.customPerks?.map((perk, index) => (
                    <div key={index} className="flex gap-2 items-center">
                      <input 
                        type="text"
                        required
                        value={perk.description}
                        onChange={(e) => updatePerk(index, e.target.value)}
                        className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                        placeholder="Ex: Bebida cortesia"
                      />
                      <button 
                        type="button"
                        onClick={() => removePerk(index)}
                        className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex gap-2 border-t border-slate-100 mt-6">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  Salvar Plano
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
