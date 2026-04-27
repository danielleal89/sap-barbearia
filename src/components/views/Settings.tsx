import React, { useState, useCallback } from 'react';
import { Settings as SettingsIcon, CheckSquare, Square, Users, Trash2, X, ChevronDown, ChevronRight, Scissors, Briefcase, Building2, Image as ImageIcon, Clock, ZoomOut, ZoomIn } from 'lucide-react';
import { useSettings } from '../../SettingsContext';
import { useData } from '../../DataContext';
import Cropper from 'react-easy-crop';
import { getCroppedImg } from '../../lib/cropImage';

export default function Settings() {
  const { 
    employeeFields, setEmployeeFields, 
    clientFields, setClientFields, 
    serviceFields, setServiceFields,
    allowDuplicateServiceNames, setAllowDuplicateServiceNames,
    logoUrl, setLogoUrl,
    businessHours, setBusinessHours,
    companyName, setCompanyName,
    saveCompanyData,
    saveBusinessHours,
    saveEmployeeFields,
    saveClientFields,
    saveServiceFields,
    isSettingsLoading
  } = useSettings();
  
  const { employees } = useData();
  const [showDeletedEmployees, setShowDeletedEmployees] = useState(false);
  const [openSection, setOpenSection] = useState<string | null>(null);
  
  const [savedSections, setSavedSections] = useState<Record<string, boolean>>({});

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
        setLogoUrl(croppedImage);
        setIsCropModalOpen(false);
        setCropImageSrc(null);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSaveSection = async (section: string, saveFn: () => Promise<void>) => {
    try {
      await saveFn();
      setSavedSections(prev => ({ ...prev, [section]: true }));
      setTimeout(() => {
        setSavedSections(prev => ({ ...prev, [section]: false }));
      }, 3000);
    } catch(err) {
      console.error(err);
      alert('Erro ao salvar configuração.');
    }
  };

  const inactiveEmployees = employees.filter(e => e.active === false);

  const timeSlots = Array.from({ length: 48 }, (_, i) => {
    const hour = Math.floor(i / 2);
    const minutes = i % 2 === 0 ? '00' : '30';
    return `${hour.toString().padStart(2, '0')}:${minutes}`;
  });

  const toggleSection = (section: string) => {
    setOpenSection(openSection === section ? null : section);
  };

  const toggleEmployeeField = (id: string, key: 'enabled' | 'showInList') => {
    if (id === 'name' && key === 'enabled') return; // Cannot disable 'name' from registration

    setEmployeeFields(employeeFields.map(f => {
      if (f.id === id) {
        return { ...f, [key]: !f[key] };
      }
      return f;
    }));
  };

  const toggleClientField = (id: string, key: 'enabled' | 'showInList') => {
    if (id === 'name' && key === 'enabled') return; // Cannot disable 'name' from registration

    setClientFields(clientFields.map(f => {
      if (f.id === id) {
        return { ...f, [key]: !f[key] };
      }
      return f;
    }));
  };

  const toggleServiceField = (id: string, key: 'enabled' | 'showInList') => {
    if ((id === 'name' || id === 'duration') && key === 'enabled') return;
    if (id === 'duration') return;

    setServiceFields(serviceFields.map(f => {
      if (f.id === id) {
        return { ...f, [key]: !f[key] };
      }
      return f;
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        setCropImageSrc(reader.result?.toString() || null);
        setIsCropModalOpen(true);
      });
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  if (isSettingsLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Configurações</h2>
          <p className="text-slate-500">Ajustes do sistema e preferências</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Empresa Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button 
            onClick={() => toggleSection('empresa')}
            className="w-full flex items-center justify-between py-3 px-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-1.5 rounded-lg">
                <Building2 className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Dados da Empresa</h3>
            </div>
            {openSection === 'empresa' ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {openSection === 'empresa' && (
            <div className="p-4 pt-0 border-t border-slate-100">
              <div className="flex flex-col md:flex-row gap-6 items-start mt-4">
                {/* Logo Upload (Hidden file input) */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-500">Logo da Barbearia</label>
                  <div className="relative group w-24 h-24 rounded-2xl border-2 border-dashed border-slate-200 overflow-hidden bg-slate-50 flex items-center justify-center hover:border-blue-500 hover:bg-blue-50 transition-colors cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="absolute inset-0 opacity-0 cursor-pointer z-10"
                      onChange={handleLogoUpload}
                    />
                    {logoUrl ? (
                      <img src={logoUrl} alt="Logo" className="max-w-full max-h-full object-contain p-2 relative z-0" />
                    ) : (
                      <div className="flex flex-col items-center text-slate-400 group-hover:text-blue-500 p-4 text-center">
                        <ImageIcon className="w-6 h-6 mb-1" />
                        <span className="text-[10px] font-medium leading-tight">Enviar<br/>Logo</span>
                      </div>
                    )}
                  </div>
                  {logoUrl && (
                    <button 
                      onClick={() => setLogoUrl('')}
                      className="text-xs text-red-500 hover:text-red-700 font-medium flex items-center justify-center w-full gap-1 pt-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remover
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => handleSaveSection('empresa', saveCompanyData)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                    savedSections['empresa']
                      ? 'bg-green-500 text-white' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {savedSections['empresa'] ? <CheckSquare className="w-4 h-4" /> : null}
                  {savedSections['empresa'] ? 'Salvo!' : 'Salvar Empresa'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Horário de Funcionamento Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button 
            onClick={() => toggleSection('horarios')}
            className="w-full flex items-center justify-between py-3 px-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-1.5 rounded-lg">
                <Clock className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Horário de Funcionamento</h3>
            </div>
            {openSection === 'horarios' ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {openSection === 'horarios' && (
            <div className="p-4 pt-0 border-t border-slate-100">
              <div className="mt-4 space-y-5">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-600">Abertura</span>
                  <select
                    value={businessHours.openTime}
                    onChange={(e) => setBusinessHours({ ...businessHours, openTime: e.target.value })}
                    className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  >
                    {timeSlots.map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-600">Fechamento</span>
                  <select
                    value={businessHours.closeTime}
                    onChange={(e) => setBusinessHours({ ...businessHours, closeTime: e.target.value })}
                    className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                  >
                    {timeSlots.map(time => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <label className="flex items-center gap-2 cursor-pointer group mb-3">
                  <button 
                    onClick={() => setBusinessHours({ ...businessHours, hasInterval: !businessHours.hasInterval })}
                    className="text-blue-600 focus:outline-none"
                  >
                    {businessHours.hasInterval ? (
                      <CheckSquare className="w-5 h-5" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300 group-hover:text-slate-400" />
                    )}
                  </button>
                  <span className="text-sm font-medium text-slate-700 select-none">
                    Possui intervalo (Almoço/Descanso)?
                  </span>
                </label>

                {businessHours.hasInterval && (
                  <div className="pl-7 space-y-4">
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-600">Início</span>
                        <select
                          value={businessHours.intervalStart}
                          onChange={(e) => setBusinessHours({ ...businessHours, intervalStart: e.target.value })}
                          className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        >
                          {timeSlots.map(time => (
                            <option key={time} value={time}>{time}</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-600">Fim</span>
                        <select
                          value={businessHours.intervalEnd}
                          onChange={(e) => setBusinessHours({ ...businessHours, intervalEnd: e.target.value })}
                          className="w-24 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm"
                        >
                          {timeSlots.map(time => (
                            <option key={time} value={time}>{time}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    
                    <div className="pt-1">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <button 
                          onClick={() => setBusinessHours({ ...businessHours, allowAppointmentsDuringInterval: !businessHours.allowAppointmentsDuringInterval })}
                          className="text-blue-600 focus:outline-none"
                        >
                          {businessHours.allowAppointmentsDuringInterval ? (
                            <CheckSquare className="w-5 h-5" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </button>
                        <span className="text-sm font-medium text-slate-700 select-none">
                          Permitir agendamentos neste intervalo
                        </span>
                      </label>
                      <p className="text-xs text-slate-500 pl-7 mt-0.5">Se marcado, o intervalo será apenas visual na agenda (cinza), mas não bloqueará a marcação de horários.</p>
                    </div>
                  </div>
                )}
              </div>
              </div>
              
              <div className="mt-6 flex justify-end pb-2">
                <button
                  onClick={() => handleSaveSection('horarios', saveBusinessHours)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                    savedSections['horarios']
                      ? 'bg-green-500 text-white' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {savedSections['horarios'] ? <CheckSquare className="w-4 h-4" /> : null}
                  {savedSections['horarios'] ? 'Salvo!' : 'Salvar Horários'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Employees Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button 
            onClick={() => toggleSection('employees')}
            className="w-full flex items-center justify-between py-3 px-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-1.5 rounded-lg">
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Funcionários</h3>
            </div>
            {openSection === 'employees' ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {openSection === 'employees' && (
            <div className="p-4 pt-0 border-t border-slate-100">
              <p className="text-sm text-slate-500 mb-4 mt-4">
                Escolha quais campos pedir no cadastro e quais mostrar na listagem.
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-12 gap-4 pb-2 border-b border-slate-100 text-xs font-medium text-slate-400 uppercase">
                  <div className="col-span-6">Campo</div>
                  <div className="col-span-3 text-center">Cadastro</div>
                  <div className="col-span-3 text-center">Mostrar</div>
                </div>

                {employeeFields.map(field => (
                  <div key={field.id} className="grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-6 font-medium text-slate-700 text-sm">
                      {field.label}
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button 
                        onClick={() => toggleEmployeeField(field.id, 'enabled')} 
                        className={field.id === 'name' ? 'text-blue-300 cursor-not-allowed' : 'text-blue-600'}
                        disabled={field.id === 'name'}
                      >
                        {field.enabled ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button onClick={() => toggleEmployeeField(field.id, 'showInList')} className="text-blue-600">
                        {field.showInList ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100 mb-4">
                  <div>
                    <h4 className="font-medium text-slate-900 text-sm">Funcionários Inativos</h4>
                    <p className="text-xs text-slate-500">Visualize os funcionários inativados.</p>
                  </div>
                  <button 
                    onClick={() => setShowDeletedEmployees(true)}
                    className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium text-xs whitespace-nowrap"
                  >
                    Ver ({inactiveEmployees.length})
                  </button>
                </div>
                <div className="flex justify-end pb-2">
                  <button
                    onClick={() => handleSaveSection('employees', saveEmployeeFields)}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                      savedSections['employees']
                        ? 'bg-green-500 text-white' 
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {savedSections['employees'] ? <CheckSquare className="w-4 h-4" /> : null}
                    {savedSections['employees'] ? 'Salvo!' : 'Salvar Funcionários'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clients Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button 
            onClick={() => toggleSection('clients')}
            className="w-full flex items-center justify-between py-3 px-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-1.5 rounded-lg">
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Clientes</h3>
            </div>
            {openSection === 'clients' ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {openSection === 'clients' && (
            <div className="p-4 pt-0 border-t border-slate-100">
              <p className="text-sm text-slate-500 mb-4 mt-4">
                Escolha quais campos pedir no cadastro e quais mostrar na listagem.
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-12 gap-4 pb-2 border-b border-slate-100 text-xs font-medium text-slate-400 uppercase">
                  <div className="col-span-6">Campo</div>
                  <div className="col-span-3 text-center">Cadastro</div>
                  <div className="col-span-3 text-center">Mostrar</div>
                </div>

                {clientFields.map(field => (
                  <div key={field.id} className="grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-6 font-medium text-slate-700 text-sm">
                      {field.label}
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button 
                        onClick={() => toggleClientField(field.id, 'enabled')} 
                        className={field.id === 'name' ? 'text-blue-300 cursor-not-allowed' : 'text-blue-600'}
                        disabled={field.id === 'name'}
                      >
                        {field.enabled ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button onClick={() => toggleClientField(field.id, 'showInList')} className="text-blue-600">
                        {field.showInList ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 flex justify-end pb-2">
                <button
                  onClick={() => handleSaveSection('clients', saveClientFields)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                    savedSections['clients']
                      ? 'bg-green-500 text-white' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {savedSections['clients'] ? <CheckSquare className="w-4 h-4" /> : null}
                  {savedSections['clients'] ? 'Salvo!' : 'Salvar Clientes'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Services Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <button 
            onClick={() => toggleSection('services')}
            className="w-full flex items-center justify-between py-3 px-4 hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-1.5 rounded-lg">
                <Briefcase className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Serviços</h3>
            </div>
            {openSection === 'services' ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {openSection === 'services' && (
            <div className="p-4 pt-0 border-t border-slate-100">
              <p className="text-sm text-slate-500 mb-4 mt-4">
                Escolha quais campos pedir no cadastro e quais mostrar na listagem.
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-12 gap-4 pb-2 border-b border-slate-100 text-xs font-medium text-slate-400 uppercase">
                  <div className="col-span-6">Campo</div>
                  <div className="col-span-3 text-center">Cadastro</div>
                  <div className="col-span-3 text-center">Mostrar</div>
                </div>

                {serviceFields.map(field => (
                  <div key={field.id} className="grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-6 font-medium text-slate-700 text-sm">
                      {field.label}
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button 
                        onClick={() => toggleServiceField(field.id, 'enabled')} 
                        className={field.id === 'name' || field.id === 'duration' ? 'text-blue-300 cursor-not-allowed' : 'text-blue-600'}
                        disabled={field.id === 'name' || field.id === 'duration'}
                      >
                        {field.enabled ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                    <div className="col-span-3 flex justify-center">
                      <button 
                        onClick={() => toggleServiceField(field.id, 'showInList')} 
                        className={field.id === 'duration' ? 'text-blue-300 cursor-not-allowed' : 'text-blue-600'}
                        disabled={field.id === 'duration'}
                      >
                        {field.showInList ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-300" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              
              <div className="pt-4 mt-4 border-t border-slate-100">
                <label className="flex items-start gap-2 cursor-pointer group">
                  <button 
                    onClick={() => setAllowDuplicateServiceNames(!allowDuplicateServiceNames)}
                    className="text-blue-600 focus:outline-none mt-0.5"
                  >
                    {allowDuplicateServiceNames ? (
                      <CheckSquare className="w-5 h-5 flex-shrink-0" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300 group-hover:text-slate-400 flex-shrink-0" />
                    )}
                  </button>
                  <div>
                    <span className="text-sm font-medium text-slate-700 select-none block leading-tight">
                      Permitir serviços com o mesmo nome
                    </span>
                    <span className="text-xs text-slate-500 mt-1 block">
                      Se desmarcado, não será possível salvar um serviço novo com um nome que já existe.
                    </span>
                  </div>
                </label>
              </div>
              
              <div className="mt-6 flex justify-end pb-2">
                <button
                  onClick={() => handleSaveSection('services', saveServiceFields)}
                  className={`px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                    savedSections['services']
                      ? 'bg-green-500 text-white' 
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {savedSections['services'] ? <CheckSquare className="w-4 h-4" /> : null}
                  {savedSections['services'] ? 'Salvo!' : 'Salvar Serviços'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Funcionários Deletados */}
      {showDeletedEmployees && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">Funcionários Inativos</h3>
              <button 
                onClick={() => setShowDeletedEmployees(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              {inactiveEmployees.length === 0 ? (
                <p className="text-center text-slate-500 py-8 text-sm">Nenhum funcionário inativo encontrado.</p>
              ) : (
                <div className="space-y-3">
                  {inactiveEmployees.map(employee => (
                    <div key={employee.id} className="flex items-center gap-3 p-3 border border-slate-100 rounded-xl bg-slate-50">
                      {employee.avatar ? (
                        <img src={employee.avatar} alt={employee.name} className="w-10 h-10 rounded-full grayscale" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center grayscale shrink-0">
                          <Users className="w-5 h-5 text-slate-400" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h4 className="font-medium text-slate-900 text-sm truncate">{employee.name}</h4>
                        <p className="text-xs text-slate-500 truncate">{employee.email || employee.phone || 'Sem contato'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isCropModalOpen && cropImageSrc && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-[70]">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[400px] overflow-hidden flex flex-col">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Ajustar Logo</h3>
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
                  cropShape="rect"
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
                Salvar Logo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
