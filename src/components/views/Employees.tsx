import React, { useState, useCallback } from 'react';
import { Plus, Search, Edit2, Trash2, X, Shield, CheckSquare, Square, Mail, Upload, ZoomIn, ZoomOut, Lock } from 'lucide-react';
import { useData } from '../../DataContext';
import { Employee, Role } from '../../types';
import { useSettings } from '../../SettingsContext';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Cropper from 'react-easy-crop';
import { getCroppedImg } from '../../lib/cropImage';

const AVAILABLE_PERMISSIONS = [
  { id: 'agenda', label: 'Agenda' },
  { id: 'servicos', label: 'Serviços' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'estoque', label: 'Estoque' },
  { id: 'clientes', label: 'Clientes' },
  { id: 'relatorios', label: 'Relatórios' },
  { id: 'configuracoes', label: 'Configurações' },
  { id: 'clube', label: 'Clube de Assinatura' },
  { id: 'funcionarios', label: 'Funcionários' },
];

export default function Employees() {
  const { empresaId, user } = useAuth();
  const { employeeFields } = useSettings();
  const { employees, setEmployees, roles, setRoles } = useData();
  const [activeTab, setActiveTab] = useState<'employees' | 'roles'>('employees');
  
  // Employee State
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [employeeFormData, setEmployeeFormData] = useState<Partial<Employee>>({});
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  // Role State
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [roleFormData, setRoleFormData] = useState<Partial<Role>>({ permissions: [] });
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  const activeEmployees = employees.filter(e => e.active !== false);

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

  const getInitials = (name: string) => {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  // Employee Handlers
  const openNewEmployeeModal = () => {
    setEditingEmployeeId(null);
    setEmployeeFormData({ name: '', email: '', phone: '', roleId: roles[0]?.id || '', isBarber: false, specialties: [] });
    setIsEmployeeModalOpen(true);
  };

  const openEditEmployeeModal = (employee: Employee) => {
    setEditingEmployeeId(employee.id);
    setEmployeeFormData(employee);
    setIsEmployeeModalOpen(true);
  };

  const deleteEmployee = (employee: Employee) => {
    setDeletingEmployee(employee);
  };

  const confirmDeleteEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) return;

    if (deletingEmployee) {
      try {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: deletePassword,
        });

        if (signInError) {
          setDeleteError('Senha incorreta.');
          return;
        }

        const { error } = await supabase.from('funcionarios').update({ ativo: false }).eq('id', deletingEmployee.id);
        if (error) throw error;
        setEmployees(prev => prev.map(emp => emp.id === deletingEmployee.id ? { ...emp, active: false } : emp));
        
        setDeletingEmployee(null);
        setDeletePassword('');
        setDeleteError('');
      } catch (err) {
        console.error('Error inactivating employee', err);
        setDeleteError('Erro ao inativar funcionário no banco de dados.');
      }
    }
  };

  const [isEmailConfirmModalOpen, setIsEmailConfirmModalOpen] = useState(false);
  const [employeeToResetEmail, setEmployeeToResetEmail] = useState<Employee | null>(null);

  const confirmSendResetEmail = async () => {
    if (!employeeToResetEmail?.email) return;
    
    try {
      const res = await fetch('/api/invite-employee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: employeeToResetEmail.email, name: employeeToResetEmail.name })
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error && (data.error.includes('already registered') || data.error.includes('already been registered'))) {
           await supabase.auth.resetPasswordForEmail(employeeToResetEmail.email, {
             redirectTo: window.location.origin
           });
           alert('E-mail de redefinição enviado com sucesso!');
        } else {
           throw new Error(data.error || 'Erro desconhecido');
        }
      } else {
        alert('Convite enviado com sucesso!');
      }
    } catch(e: any) {
      alert('Erro ao enviar e-mail: ' + e.message);
      console.error(e);
    } finally {
      setEmployeeToResetEmail(null);
    }
  };
  
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);

  const onCropComplete = useCallback((_croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleCropSave = async () => {
    if (cropImageSrc && croppedAreaPixels) {
      try {
        const croppedImage = await getCroppedImg(cropImageSrc, croppedAreaPixels);
        setEmployeeFormData({ ...employeeFormData, avatar: croppedImage });
        setIsCropModalOpen(false);
        setCropImageSrc(null);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const saveEmployee = async (sendEmail: boolean) => {
    try {
      if (editingEmployeeId) {
        const { error } = await supabase.from('funcionarios').update({
          nome: employeeFormData.name,
          telefone: employeeFormData.phone,
          perfil_id: employeeFormData.roleId,
          barbeiro: employeeFormData.isBarber,
          foto: employeeFormData.avatar,
          data_nascimento: employeeFormData.birthday
        }).eq('id', editingEmployeeId);

        if (error) throw error;
        setEmployees(prev => prev.map(emp => emp.id === editingEmployeeId ? { ...emp, ...employeeFormData } as Employee : emp));
      } else {
        const { data: insertedData, error } = await supabase.from('funcionarios').insert({
          empresa_id: empresaId,
          nome: employeeFormData.name,
          email: employeeFormData.email,
          telefone: employeeFormData.phone,
          perfil_id: employeeFormData.roleId,
          barbeiro: employeeFormData.isBarber,
          ativo: true,
          foto: employeeFormData.avatar,
          data_nascimento: employeeFormData.birthday
        }).select().single();

        if (error) throw error;
        
        const newEmployee: Employee = {
          id: insertedData.id,
          name: insertedData.nome,
          email: insertedData.email,
          phone: insertedData.telefone || '',
          roleId: insertedData.perfil_id || roles[0]?.id || '',
          active: true,
          isBarber: insertedData.barbeiro,
          specialties: [],
          birthday: insertedData.data_nascimento || '',
          avatar: insertedData.foto || '',
        };
        setEmployees([...employees, newEmployee]);

        if (sendEmail && employeeFormData.email) {
          try {
            const res = await fetch('/api/invite-employee', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: employeeFormData.email, name: employeeFormData.name })
            });
            const data = await res.json();
            if (!res.ok) {
              if (data.error && (data.error.includes('already registered') || data.error.includes('already been registered'))) {
                await supabase.auth.resetPasswordForEmail(employeeFormData.email, {
                  redirectTo: window.location.origin
                });
              } else {
                throw new Error(data.error || 'Erro desconhecido');
              }
            }
          } catch(e: any) {
            console.error('Erro ao enviar convite:', e);
            alert('Atenção: Funcionário salvo, mas falha ao enviar email. ' + e.message);
          }
        }
      }
      setIsEmployeeModalOpen(false);
      setIsEmailConfirmModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar funcionário', err);
      alert('Erro ao salvar funcionário.');
    }
  }

  const handleEmployeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresaId) return;

    if (!editingEmployeeId && employeeFormData.email) {
      setIsEmailConfirmModalOpen(true);
    } else {
      await saveEmployee(false);
    }
  };

  // Role Handlers
  const openNewRoleModal = () => {
    setEditingRoleId(null);
    setRoleFormData({ name: '', permissions: [] });
    setIsRoleModalOpen(true);
  };

  const openEditRoleModal = (role: Role) => {
    setEditingRoleId(role.id);
    setRoleFormData(role);
    setIsRoleModalOpen(true);
  };

  const deleteRole = async (id: string) => {
    if (employees.some(e => e.roleId === id && e.active !== false)) {
      alert('Não é possível excluir um perfil que está em uso por funcionários ativos.');
      return;
    }
    if (window.confirm('Tem certeza que deseja excluir este perfil?')) {
      try {
        const { error } = await supabase.from('perfil').delete().eq('id', id);
        if (error) throw error;
        setRoles(prev => prev.filter(r => r.id !== id));
      } catch (err) {
        console.error('Error deleting role', err);
        alert('Erro ao deletar perfil. Talvez ainda existam registros vinculados a ele.');
      }
    }
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresaId) return;

    try {
      // Build JSON object
      const permissionsObj: Record<string, boolean> = {};
      const activePerms = roleFormData.permissions || [];
      AVAILABLE_PERMISSIONS.forEach(p => {
         permissionsObj[p.id] = activePerms.includes(p.id);
      });

      if (editingRoleId) {
        const { error } = await supabase.from('perfil').update({
          nome: roleFormData.name,
          permissoes: permissionsObj
        }).eq('id', editingRoleId);
        
        if (error) throw error;
        setRoles(prev => prev.map(r => r.id === editingRoleId ? { ...r, ...roleFormData } as Role : r));
      } else {
        const { data: insertedData, error } = await supabase.from('perfil').insert({
          empresa_id: empresaId,
          nome: roleFormData.name,
          permissoes: permissionsObj
        }).select().single();

        if (error) throw error;

        const newRole: Role = {
          id: insertedData.id,
          name: insertedData.nome,
          permissions: roleFormData.permissions || [],
        };
        setRoles([...roles, newRole]);
      }
      setIsRoleModalOpen(false);
    } catch(err) {
      console.error('Error saving role', err);
      alert('Erro ao salvar perfil no banco de dados.');
    }
  };

  const togglePermission = (permissionId: string) => {
    setRoleFormData(prev => {
      const currentPerms = prev.permissions || [];
      if (currentPerms.includes(permissionId)) {
        return { ...prev, permissions: currentPerms.filter(p => p !== permissionId) };
      } else {
        return { ...prev, permissions: [...currentPerms, permissionId] };
      }
    });
  };

  const isFieldEnabled = (id: string) => employeeFields.find(f => f.id === id)?.enabled;
  const isFieldShown = (id: string) => employeeFields.find(f => f.id === id)?.showInList;

  const filteredEmployees = activeEmployees.filter(emp => 
    emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    emp.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Funcionários e Perfis</h2>
          <p className="text-slate-500">Gerencie a equipe e seus acessos</p>
        </div>
      </div>

      <div className="flex gap-4 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('employees')}
          className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${activeTab === 'employees' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          Funcionários
        </button>
        <button
          onClick={() => setActiveTab('roles')}
          className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${activeTab === 'roles' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          Perfis de Acesso
        </button>
      </div>

      {activeTab === 'employees' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input 
                type="text" 
                placeholder="Buscar funcionário..." 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none w-64"
              />
            </div>
            <button 
              onClick={openNewEmployeeModal}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Novo Funcionário
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Nome</th>
                  {isFieldShown('email') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">E-mail</th>}
                  {isFieldShown('phone') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Telefone</th>}
                  {isFieldShown('roleId') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Perfil</th>}
                  {isFieldShown('isBarber') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Barbeiro?</th>}
                  {isFieldShown('specialties') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Especialidades</th>}
                  {isFieldShown('birthday') && <th className="py-3 px-4 text-sm font-medium text-slate-500 border-r border-slate-100">Data de Nascimento</th>}
                  <th className="py-3 px-4 text-sm font-medium text-slate-500 text-center w-24">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.map(employee => {
                  const role = roles.find(r => r.id === employee.roleId);
                  return (
                    <tr key={employee.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2 px-4 border-r border-slate-100">
                        <div className="flex items-center gap-3">
                          {isFieldShown('avatar') && (
                            employee.avatar ? (
                              <img src={employee.avatar} alt={employee.name} className="w-8 h-8 rounded-full object-cover" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                                <span className="text-sm font-medium text-slate-400">{getInitials(employee.name)}</span>
                              </div>
                            )
                          )}
                          <p className="text-sm font-medium text-slate-900">{employee.name}</p>
                        </div>
                      </td>
                      {isFieldShown('email') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          {employee.email}
                        </td>
                      )}
                      {isFieldShown('phone') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          {employee.phone}
                        </td>
                      )}
                      {isFieldShown('roleId') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          <span className="inline-flex items-center px-2 py-1 rounded-md bg-blue-50 text-blue-700 text-xs font-medium">
                            {role?.name || 'Sem perfil'}
                          </span>
                        </td>
                      )}
                      {isFieldShown('isBarber') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          {employee.isBarber ? 'Sim' : 'Não'}
                        </td>
                      )}
                      {isFieldShown('specialties') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          {employee.specialties?.join(', ') || '-'}
                        </td>
                      )}
                      {isFieldShown('birthday') && (
                        <td className="py-2 px-4 text-sm text-slate-600 border-r border-slate-100">
                          {employee.birthday ? (employee.birthday.includes('-') ? new Date(employee.birthday).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }) : employee.birthday) : '-'}
                        </td>
                      )}
                      <td className="py-2 px-4 text-center">
                        <div className="flex justify-center gap-1">
                          {employee.email && (
                            <button 
                              onClick={() => setEmployeeToResetEmail(employee)}
                              className="p-1.5 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Enviar e-mail para redefinição de senha"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                          )}
                          <button 
                            onClick={() => openEditEmployeeModal(employee)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => deleteEmployee(employee)}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 text-sm">
                      Nenhum funcionário encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex justify-end">
            <button 
              onClick={openNewRoleModal}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Novo Perfil
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {roles.map(role => (
              <div key={role.id} className="border border-slate-200 rounded-xl p-4 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <Shield className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="font-bold text-slate-900">{role.name}</h3>
                  </div>
                  <div className="flex gap-1">
                    <button 
                      onClick={() => openEditRoleModal(role)}
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => deleteRole(role.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                
                <div className="flex-1">
                  <p className="text-xs font-medium text-slate-500 mb-2 uppercase">Permissões ({role.permissions.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {role.permissions.map(permId => {
                      const perm = AVAILABLE_PERMISSIONS.find(p => p.id === permId);
                      return perm ? (
                        <span key={permId} className="px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded-md">
                          {perm.label}
                        </span>
                      ) : null;
                    })}
                    {role.permissions.length === 0 && (
                      <span className="text-sm text-slate-400 italic">Nenhuma permissão</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Employee Modal */}
      {isEmployeeModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[400px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingEmployeeId ? 'Editar Funcionário' : 'Novo Funcionário'}</h3>
              <button 
                onClick={() => setIsEmployeeModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEmployeeSubmit} className="p-4 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome *</label>
                <input 
                  type="text" 
                  required
                  value={employeeFormData.name || ''}
                  onChange={(e) => setEmployeeFormData({...employeeFormData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>
              
              {isFieldEnabled('email') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">E-mail *</label>
                  <input 
                    type="email" 
                    required
                    value={employeeFormData.email || ''}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, email: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              {isFieldEnabled('phone') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                  <input 
                    type="tel" 
                    value={employeeFormData.phone || ''}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, phone: formatPhone(e.target.value)})}
                    maxLength={15}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              {isFieldEnabled('roleId') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Perfil de Acesso *</label>
                  <select
                    required
                    value={employeeFormData.roleId || ''}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, roleId: e.target.value})}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="" disabled>Selecione um perfil</option>
                    {roles.map(role => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {isFieldEnabled('isBarber') && (
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isBarber"
                    checked={employeeFormData.isBarber || false}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, isBarber: e.target.checked})}
                    className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-600"
                  />
                  <label htmlFor="isBarber" className="text-sm font-medium text-slate-700">
                    É Barbeiro? (Aparecerá na agenda)
                  </label>
                </div>
              )}

              {isFieldEnabled('specialties') && employeeFormData.isBarber && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Especialidades (separadas por vírgula)</label>
                  <input 
                    type="text" 
                    value={employeeFormData.specialties?.join(', ') || ''}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, specialties: e.target.value.split(',').map(s => s.trim()).filter(Boolean)})}
                    placeholder="Ex: Corte Clássico, Barba, Degradê"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              {isFieldEnabled('birthday') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data de Nascimento</label>
                  <input 
                    type="text" 
                    value={employeeFormData.birthday || ''}
                    onChange={(e) => setEmployeeFormData({...employeeFormData, birthday: formatBirthday(e.target.value)})}
                    placeholder="DD/MM"
                    maxLength={5}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              {isFieldEnabled('avatar') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Foto</label>
                  <div className="flex items-center gap-3 mt-1">
                    {employeeFormData.avatar ? (
                      <img src={employeeFormData.avatar} alt="Preview" className="w-12 h-12 rounded-full object-cover border border-slate-200" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
                        <Upload className="w-5 h-5 text-slate-400" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => document.getElementById('employee-avatar-upload')?.click()}
                      className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-medium hover:bg-slate-200 transition-colors"
                    >
                      Fazer Upload
                    </button>
                  </div>
                  <input 
                    id="employee-avatar-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        const file = e.target.files[0];
                        const reader = new FileReader();
                        reader.addEventListener('load', () => {
                          setCropImageSrc(reader.result?.toString() || null);
                          setIsCropModalOpen(true);
                        });
                        reader.readAsDataURL(file);
                        // reset the input so if they pick the same file again it still triggers onChange
                        e.target.value = '';
                      }
                    }}
                  />
                </div>
              )}

              <div className="pt-4 flex gap-2 border-t border-slate-100 mt-6">
                <button 
                  type="button"
                  onClick={() => setIsEmployeeModalOpen(false)}
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  {editingEmployeeId ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Employee Modal */}
      {deletingEmployee && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[360px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-red-600">Excluir Funcionário</h3>
              <button 
                onClick={() => {
                  setDeletingEmployee(null);
                  setDeletePassword('');
                  setDeleteError('');
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={confirmDeleteEmployee} className="p-4 space-y-3">
              <p className="text-sm text-slate-600 mb-4">
                Tem certeza que deseja excluir o funcionário <strong>{deletingEmployee.name}</strong>?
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
                    setDeletingEmployee(null);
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

      {isEmailConfirmModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[360px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Enviar E-mail</h3>
              <button 
                onClick={() => setIsEmailConfirmModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-slate-600">
                Deseja enviar um e-mail para que o funcionário possa definir sua senha?
              </p>
              
              <div className="pt-2 flex gap-2">
                <button 
                  onClick={() => saveEmployee(false)}
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  Não, apenas criar
                </button>
                <button 
                  onClick={() => saveEmployee(true)}
                  className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  Sim, enviar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {employeeToResetEmail && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[360px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Enviar Redefinição de Senha</h3>
              <button 
                onClick={() => setEmployeeToResetEmail(null)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <p className="text-sm text-slate-600">
                Deseja enviar um e-mail com o link para redefinição de senha para este funcionário?
              </p>
              
              <div className="pt-2 flex gap-2">
                <button 
                  onClick={() => setEmployeeToResetEmail(null)}
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmSendResetEmail}
                  className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
                >
                  Enviar E-mail
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Role Modal */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[400px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingRoleId ? 'Editar Perfil' : 'Novo Perfil'}</h3>
              <button 
                onClick={() => setIsRoleModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRoleSubmit} className="p-4 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome do Perfil *</label>
                <input 
                  type="text" 
                  required
                  value={roleFormData.name || ''}
                  onChange={(e) => setRoleFormData({...roleFormData, name: e.target.value})}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  placeholder="Ex: Gerente"
                />
              </div>
              
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">Permissões de Acesso</label>
                <div className="space-y-2 border border-slate-100 rounded-xl p-3 bg-slate-50">
                  {AVAILABLE_PERMISSIONS.map(perm => {
                    const isChecked = roleFormData.permissions?.includes(perm.id);
                    return (
                      <label key={perm.id} className="flex items-center gap-3 p-2 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors">
                        <button
                          type="button"
                          onClick={() => togglePermission(perm.id)}
                          className={isChecked ? 'text-blue-600' : 'text-slate-300'}
                        >
                          {isChecked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                        </button>
                        <span className="text-sm text-slate-700 font-medium select-none">{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 flex gap-2 border-t border-slate-100 mt-6">
                <button 
                  type="button"
                  onClick={() => setIsRoleModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {isCropModalOpen && cropImageSrc && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[70]">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[400px] overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Ajustar Foto</h3>
              <button 
                onClick={() => {
                  setIsCropModalOpen(false);
                  setCropImageSrc(null);
                }}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <div className="relative w-full h-64 bg-slate-100 rounded-lg overflow-hidden">
                <Cropper
                  image={cropImageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                />
              </div>
              <div className="pt-4 flex items-center gap-3">
                <button 
                  onClick={() => setZoom(Math.max(1, zoom - 0.2))} 
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <ZoomOut className="w-5 h-5" />
                </button>
                <input
                  type="range"
                  value={zoom}
                  min={1}
                  max={3}
                  step={0.1}
                  aria-labelledby="Zoom"
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                />
                <button 
                  onClick={() => setZoom(Math.min(3, zoom + 0.2))} 
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <ZoomIn className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4 border-t border-slate-100 flex gap-2">
              <button 
                onClick={() => {
                  setIsCropModalOpen(false);
                  setCropImageSrc(null);
                }}
                className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                Cancelar
              </button>
              <button 
                onClick={handleCropSave}
                className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Salvar Foto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
