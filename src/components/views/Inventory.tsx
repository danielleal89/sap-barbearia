import React from 'react';
import { Package, Plus } from 'lucide-react';

export default function Inventory() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Estoque</h2>
          <p className="text-slate-500">Controle de produtos e insumos</p>
        </div>
        <button className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-sm">
          <Plus className="w-4 h-4" />
          Novo Produto
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 flex flex-col items-center justify-center min-h-[400px]">
        <Package className="w-16 h-16 text-slate-200 mb-4" />
        <p className="text-slate-500 font-medium">Nenhum produto cadastrado no estoque.</p>
        <p className="text-sm text-slate-400 mt-1">Adicione produtos para começar a gerenciar.</p>
      </div>
    </div>
  );
}
