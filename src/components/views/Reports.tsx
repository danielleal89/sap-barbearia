import React from 'react';
import { BarChart2 } from 'lucide-react';

export default function Reports() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Relatórios</h2>
        <p className="text-slate-500">Métricas e análises da barbearia</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-8 flex flex-col items-center justify-center min-h-[400px]">
        <BarChart2 className="w-16 h-16 text-slate-200 mb-4" />
        <p className="text-slate-500 font-medium">Módulo de relatórios em desenvolvimento.</p>
      </div>
    </div>
  );
}
