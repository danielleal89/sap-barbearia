import React, { useState, useEffect, useRef } from 'react';
import { Calendar as CalendarIcon, Clock, User, Scissors, Plus, Search, ChevronLeft, ChevronRight, X, Lock, Unlock, AlertCircle } from 'lucide-react';
import { useData } from '../../DataContext';
import { useSettings } from '../../SettingsContext';
import { BlockedSlot, Appointment, Employee } from '../../types';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function Agenda() {
  const { employees, clients, setClients, appointments, setAppointments, blockedSlots, setBlockedSlots, services } = useData();
  const { businessHours } = useSettings();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Filters and Search
  const [clientSearch, setClientSearch] = useState('');
  const [selectedBarberId, setSelectedBarberId] = useState<string>('');
  const [visibleColumnsCount, setVisibleColumnsCount] = useState(3);
  const [currentColumnIndex, setCurrentColumnIndex] = useState(0);

  // Blocking Modal
  const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
  const [blockingBarber, setBlockingBarber] = useState<Employee | null>(null);
  const [blockType, setBlockType] = useState<'day' | 'time'>('day');
  const [blockStartTime, setBlockStartTime] = useState('');
  const [blockEndTime, setBlockEndTime] = useState('');

  // Unblock Modal
  const [unblockTarget, setUnblockTarget] = useState<{block: BlockedSlot, time: string} | null>(null);

  // New/Edit Appointment Modal
  const [isApptModalOpen, setIsApptModalOpen] = useState(false);
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  const [apptClientSearch, setApptClientSearch] = useState('');
  const [apptClientId, setApptClientId] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [apptBarberId, setApptBarberId] = useState('');
  const [apptDate, setApptDate] = useState(selectedDate);
  const [apptTime, setApptTime] = useState('');
  const [apptService, setApptService] = useState('');
  const [apptPrice, setApptPrice] = useState('0,00');

  // Viewing Appointment
  const [viewingAppointment, setViewingAppointment] = useState<Appointment | null>(null);

  const searchResults = clientSearch.trim() === '' ? [] : appointments.filter(appt => {
    const client = clients.find(c => c.id === appt.clientId);
    return client && client.name.toLowerCase().includes(clientSearch.toLowerCase());
  }).sort((a, b) => {
    if (a.date !== b.date) return a.date > b.date ? -1 : 1;
    return a.time > b.time ? -1 : 1;
  }).slice(0, 10);

  // Time Line
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const [lineTop, setLineTop] = useState(-1);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const isToday = selectedDate === new Date().toISOString().split('T')[0];
    if (!isToday || !tbodyRef.current) {
      setLineTop(-1);
      return;
    }

    const hours = currentTime.getHours();
    const minutes = currentTime.getMinutes();
    const totalMinutes = hours * 60 + minutes;
    
    // Convert open time and close time from businessHours
    const parseTimeStr = (tStr: string) => {
      const [h, m] = tStr.split(':').map(Number);
      return (h * 60) + m;
    };
    const startMinutes = parseTimeStr(businessHours.openTime);
    const endMinutes = parseTimeStr(businessHours.closeTime);

    if (totalMinutes >= startMinutes && totalMinutes <= endMinutes) {
      const percentage = (totalMinutes - startMinutes) / (endMinutes - startMinutes);
      const tbodyHeight = tbodyRef.current.clientHeight;
      const tbodyTop = tbodyRef.current.offsetTop;
      setLineTop(tbodyTop + tbodyHeight * percentage);
    } else {
      setLineTop(-1);
    }
  }, [currentTime, selectedDate, visibleColumnsCount, selectedBarberId, appointments, blockedSlots, businessHours]);

  const activeBarbers = employees.filter(e => e.isBarber && e.active !== false).sort((a, b) => a.name.localeCompare(b.name));
  const filteredBarbers = activeBarbers.filter(b => selectedBarberId === '' || b.id === selectedBarberId);
  const visibleBarbers = filteredBarbers.slice(currentColumnIndex, currentColumnIndex + visibleColumnsCount);

  const generateTimeSlots = () => {
    const parseTime = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const startMins = parseTime(businessHours.openTime);
    const endMins = parseTime(businessHours.closeTime);
    const slots = [];
    for(let m = startMins; m < endMins; m += 30) {
      const h = Math.floor(m / 60);
      const min = m % 60;
      slots.push(`${h.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}`);
    }
    return slots;
  };
  const timeSlots = generateTimeSlots();

  // Time slots strictly available for new appointments (respecting the interval if scheduling is not allowed)
  const availableTimeSlots = timeSlots.filter(time => {
    if (businessHours.hasInterval && !businessHours.allowAppointmentsDuringInterval) {
      return time < businessHours.intervalStart || time >= businessHours.intervalEnd;
    }
    return true;
  });

  // Find outlier appointments (outside business hours)
  const parseTimeMins = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const startMins = parseTimeMins(businessHours.openTime);
  const endMins = parseTimeMins(businessHours.closeTime);

  const dayAppointments = appointments.filter(appt => appt.date === selectedDate);
  const outlierAppointments = dayAppointments.filter(appt => {
    const apptMins = parseTimeMins(appt.time);
    return apptMins < startMins || apptMins >= endMins;
  });

  const openBlockModal = (barber: Employee) => {
    setBlockingBarber(barber);
    setBlockType('day');
    setBlockStartTime('');
    setBlockEndTime('');
    setIsBlockModalOpen(true);
  };

  const { empresaId, funcionarioId } = useAuth();
  
  const handleBlock = async () => {
    if (blockingBarber && empresaId) {
      try {
        const { data: insertedData, error } = await supabase.from('bloqueios_agenda').insert({
          empresa_id: empresaId,
          barbeiro_id: blockingBarber.id,
          data: selectedDate,
          hora_inicio: blockType === 'time' && blockStartTime ? blockStartTime + ':00' : null,
          hora_fim: blockType === 'time' && blockEndTime ? blockEndTime + ':00' : null,
        }).select().single();

        if (error) throw error;

        const newBlock: BlockedSlot = {
          id: insertedData.id,
          barberId: insertedData.barbeiro_id,
          date: insertedData.data,
          startTime: insertedData.hora_inicio ? insertedData.hora_inicio.substring(0, 5) : undefined,
          endTime: insertedData.hora_fim ? insertedData.hora_fim.substring(0, 5) : undefined,
        };
        setBlockedSlots([...blockedSlots, newBlock]);
      } catch(err) {
        console.error("Error creating block", err);
        alert("Erro ao criar bloqueio.");
      }
    }
    setIsBlockModalOpen(false);
  };

  const handleUnblock = async (block: BlockedSlot, timeToUnblock: string) => {
    if ((block.startTime === timeToUnblock && !block.endTime)) {
      try {
        const { error } = await supabase.from('bloqueios_agenda').delete().eq('id', block.id);
        if (error) throw error;
        setBlockedSlots(blockedSlots.filter(b => b.id !== block.id));
      } catch (err) {
        console.error("Error unblocking", err);
      }
    } else {
      let timesInBlock: string[] = [];
      if (!block.startTime && !block.endTime) {
        timesInBlock = timeSlots;
      } else if (block.startTime && block.endTime) {
        timesInBlock = timeSlots.filter(t => t >= block.startTime! && t <= block.endTime!);
      } else if (block.startTime && !block.endTime) {
        timesInBlock = [block.startTime];
      }

      const remainingTimes = timesInBlock.filter(t => t !== timeToUnblock);
      
      try {
        // delete original slot
        const { error } = await supabase.from('bloqueios_agenda').delete().eq('id', block.id);
        if (error) throw error;
        
        let newBlocks: BlockedSlot[] = [];
        let currentGroup: string[] = [];
        
        const processGroup = async (group: string[]) => {
           if (group.length === 0) return;
           const start = group[0];
           const end = group.length > 1 ? group[group.length - 1] : undefined;
           
           const { data: insertedData, error: insErr } = await supabase.from('bloqueios_agenda').insert({
             empresa_id: empresaId,
             barbeiro_id: block.barberId,
             data: block.date,
             hora_inicio: start + ':00',
             hora_fim: end ? end + ':00' : null,
           }).select().single();
           
           if (!insErr && insertedData) {
             newBlocks.push({
               id: insertedData.id,
               barberId: insertedData.barbeiro_id,
               date: insertedData.data,
               startTime: start,
               endTime: end
             });
           }
        };

        for (let i = 0; i < remainingTimes.length; i++) {
          const t = remainingTimes[i];
          if (currentGroup.length === 0) {
            currentGroup.push(t);
          } else {
             const lastTime = currentGroup[currentGroup.length - 1];
             const lastIndex = timeSlots.indexOf(lastTime);
             const currentIndex = timeSlots.indexOf(t);
             if (currentIndex === lastIndex + 1) {
                currentGroup.push(t);
             } else {
                await processGroup(currentGroup);
                currentGroup = [t];
             }
          }
        }
        await processGroup(currentGroup);

        setBlockedSlots([...blockedSlots.filter(b => b.id !== block.id), ...newBlocks]);

      } catch (err) {
        console.error("Erro unblocking subset", err);
      }
    }
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length === 0) return '';
    if (numbers.length <= 2) return `(${numbers}`;
    if (numbers.length <= 7) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
  };

  const getInitials = (name: string) => {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const openNewApptModal = (barberId?: string, time?: string) => {
    setEditingApptId(null);
    setApptClientSearch('');
    setApptClientId('');
    setNewClientPhone('');
    setApptBarberId(barberId || '');
    setApptDate(selectedDate);
    setApptTime(time || '');
    setApptService('');
    setApptPrice('0,00');
    setIsApptModalOpen(true);
  };

  const handleCreateAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empresaId) return;
    
    let clientId = apptClientId;
    
    try {
      if (!clientId && apptClientSearch) {
        const { data: newClientData, error: clientError } = await supabase.from('clientes').insert({
          empresa_id: empresaId,
          nome: apptClientSearch,
          telefone: newClientPhone || null,
        }).select().single();

        if (clientError) throw clientError;

        const newClient = {
          id: newClientData.id,
          name: newClientData.nome,
          phone: newClientData.telefone || '',
          email: '',
          birthday: '',
          lastVisit: apptDate,
        };
        setClients([...clients, newClient]);
        clientId = newClient.id;
      }

      if (!clientId || !apptBarberId || !apptDate || !apptTime || !apptService) {
        return;
      }

      // Compute endTime based on service duration (default to 30 mins if not found)
      let durationMins = 30;
      const selectedSvc = services.find(s => s.id === apptService); // Note: frontend uses serviceId for service
      if (selectedSvc && selectedSvc.duration) {
        durationMins = selectedSvc.duration;
      }
      
      const parts = apptTime.split(':');
      let h = parseInt(parts[0], 10);
      let m = parseInt(parts[1], 10);
      m += durationMins;
      h += Math.floor(m / 60);
      m = m % 60;
      const endTimeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:00`;

      if (editingApptId) {
        const { error } = await supabase.from('agendamentos').update({
          barbeiro_id: apptBarberId,
          cliente_id: clientId,
          data: apptDate,
          hora_inicio: apptTime + ':00',
          hora_fim: endTimeStr,
          servico_id: apptService,
          valor: Number(apptPrice.replace(',', '.')) || 0,
        }).eq('id', editingApptId);

        if (error) throw error;

        setAppointments(appointments.map(a => a.id === editingApptId ? {
          ...a,
          barberId: apptBarberId,
          clientId: clientId,
          date: apptDate,
          time: apptTime,
          service: apptService,
          price: Number(apptPrice.replace(',', '.')) || 0,
        } : a));
      } else {
        const { data: insertedData, error } = await supabase.from('agendamentos').insert({
          empresa_id: empresaId,
          barbeiro_id: apptBarberId,
          cliente_id: clientId,
          data: apptDate,
          hora_inicio: apptTime + ':00',
          hora_fim: endTimeStr,
          servico_id: apptService,
          valor: Number(apptPrice.replace(',', '.')) || 0,
          status: 'agendado'
        }).select().single();

        if (error) {
           if (error.code === '23505') { // Postgres constraint violation
             alert("Este barbeiro já possui um agendamento ou bloqueio neste horário exato.");
           }
           throw error;
        }

        const newAppt: Appointment = {
          id: insertedData.id,
          barberId: insertedData.barbeiro_id,
          clientId: insertedData.cliente_id,
          date: insertedData.data,
          time: insertedData.hora_inicio.substring(0, 5),
          service: insertedData.servico_id,
          price: insertedData.valor,
          status: 'scheduled'
        };
        setAppointments([...appointments, newAppt]);
      }

      setIsApptModalOpen(false);
    } catch(err) {
      console.error("Error creating appointment:", err);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: 'scheduled' | 'completed' | 'cancelled' | 'no_show') => {
    try {
      let dbStatus = 'agendado';
      if (newStatus === 'completed') dbStatus = 'concluido';
      if (newStatus === 'cancelled') dbStatus = 'cancelado';
      if (newStatus === 'no_show') dbStatus = 'faltou';

      const { error } = await supabase.from('agendamentos').update({ status: dbStatus }).eq('id', id);
      if (error) throw error;
      
      setAppointments(appointments.map(a => a.id === id ? { ...a, status: newStatus } : a));
      
      if (viewingAppointment?.id === id) {
         setViewingAppointment({ ...viewingAppointment, status: newStatus });
      }
    } catch (err) {
      console.error('Error updating status', err);
      alert('Erro ao atualizar status.');
    }
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Agenda</h2>
          <p className="text-slate-500">Gerencie os horários e agendamentos</p>
        </div>
        <div className="flex flex-col gap-3 md:items-end w-full md:w-auto">
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:flex-none">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input 
                type="text" 
                placeholder="Agendamento..." 
                value={clientSearch}
                onChange={e => setClientSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none md:w-48"
              />
              {clientSearch.trim() !== '' && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-60 overflow-y-auto">
                  {searchResults.length > 0 ? (
                    searchResults.map(appt => {
                      const client = clients.find(c => c.id === appt.clientId);
                      const barber = employees.find(e => e.id === appt.barberId);
                      return (
                        <div 
                          key={appt.id}
                          onClick={() => {
                            setViewingAppointment(appt);
                            setClientSearch('');
                          }}
                          className="p-2 border-b border-slate-100 last:border-b-0 hover:bg-slate-50 cursor-pointer"
                        >
                          <p className="text-sm font-medium text-slate-900">{client?.name}</p>
                          <p className="text-xs text-slate-500">{new Date(appt.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })} às {appt.time} - {barber?.name}</p>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-3 text-sm text-slate-500 text-center">Nenhum agendamento encontrado</div>
                  )}
                </div>
              )}
            </div>
            <button 
              onClick={() => openNewApptModal()}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-lg text-sm flex items-center justify-center gap-2 transition-colors shadow-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Novo
            </button>
          </div>

          <div className="flex flex-wrap gap-3 items-center md:justify-end w-full md:w-auto">
            <input 
              type="date" 
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none flex-1 md:flex-none w-full md:w-[130px]"
            />

            <select 
              value={visibleColumnsCount}
              onChange={e => {
                setVisibleColumnsCount(Number(e.target.value));
                setCurrentColumnIndex(0);
              }}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none flex-1 md:flex-none"
            >
              <option value={1}>1 Coluna</option>
              <option value={2}>2 Colunas</option>
              <option value={3}>3 Colunas</option>
              <option value={4}>4 Colunas</option>
              <option value={5}>5 Colunas</option>
            </select>

            <select
              value={selectedBarberId}
              onChange={e => {
                setSelectedBarberId(e.target.value);
                setCurrentColumnIndex(0);
              }}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none flex-1 md:flex-none"
            >
              <option value="">Barbeiros</option>
              {activeBarbers.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {outlierAppointments.length > 0 && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-2xl flex items-start gap-3 shrink-0">
          <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-semibold text-sm text-red-800">Agendamentos fora do horário de funcionamento</h3>
            <p className="text-sm mt-1 text-red-600">
              Existem {outlierAppointments.length} agendamento(s) fora do horário configurado ({businessHours.openTime} às {businessHours.closeTime}). Eles não estão visíveis na grade abaixo. Clique para ajustar:
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {outlierAppointments.map(appt => {
                const client = clients.find(c => c.id === appt.clientId);
                return (
                  <button 
                    key={appt.id}
                    onClick={() => {
                        setEditingApptId(appt.id);
                        setApptClientId(appt.clientId);
                        setApptBarberId(appt.barberId);
                        setApptDate(appt.date);
                        setApptTime(appt.time);
                        setApptService(appt.service);
                        setApptPrice(appt.price.toString().replace('.', ','));
                        setIsApptModalOpen(true);
                    }}
                    className="flex items-center gap-2 bg-white border border-red-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors shadow-sm"
                  >
                    <span>{appt.time} - {client?.name || 'Sem nome'}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col flex-1 min-h-0">
        <div className="overflow-auto relative flex-1">
          <div className="min-w-[600px] relative">
            {lineTop >= 0 && (
              <div 
                className="absolute left-0 right-0 h-[2px] bg-blue-500 z-20 pointer-events-none flex items-center"
                style={{ top: `${lineTop}px` }}
              >
                <div className="w-2 h-2 rounded-full bg-blue-500 absolute -left-1"></div>
              </div>
            )}
            <table className="w-full table-fixed">
              <thead className="sticky top-0 z-30 bg-slate-50 shadow-sm">
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="py-2 px-4 text-center text-sm font-medium text-slate-500 w-24 border-r border-slate-100 bg-slate-50">Horário</th>
                  {visibleBarbers.map((barber, index) => (
                    <th 
                      key={barber.id} 
                      className="py-2 px-4 text-center border-r border-slate-100 last:border-r-0 cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors group relative select-none"
                      onClick={() => openBlockModal(barber)}
                      title="Clique para bloquear horário"
                    >
                      {index === 0 && filteredBarbers.length > visibleColumnsCount && (
                        <button 
                          onClick={(e) => { e.stopPropagation(); setCurrentColumnIndex(Math.max(0, currentColumnIndex - 1)); }}
                          disabled={currentColumnIndex === 0}
                          className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors z-10 shadow-sm"
                        >
                          <ChevronLeft className="w-4 h-4 text-slate-600" />
                        </button>
                      )}

                      <div className="flex flex-col items-center justify-center gap-2">
                        {barber.avatar ? (
                          <img src={barber.avatar} alt={barber.name} className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center border-2 border-white shadow-sm shrink-0">
                            <span className="text-sm font-medium text-slate-400">{getInitials(barber.name)}</span>
                          </div>
                        )}
                        <p className="text-sm font-semibold text-slate-900">{barber.name}</p>
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-900/5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Lock className="w-5 h-5 text-slate-600" />
                      </div>

                      {index === visibleBarbers.length - 1 && filteredBarbers.length > visibleColumnsCount && (
                        <button 
                          onClick={(e) => { e.stopPropagation(); setCurrentColumnIndex(Math.min(filteredBarbers.length - visibleColumnsCount, currentColumnIndex + 1)); }}
                          disabled={currentColumnIndex >= filteredBarbers.length - visibleColumnsCount}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors z-10 shadow-sm"
                        >
                          <ChevronRight className="w-4 h-4 text-slate-600" />
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody ref={tbodyRef} className="divide-y divide-slate-100">
              {timeSlots.map(time => {
                const isIntervalTime = businessHours.hasInterval && time >= businessHours.intervalStart && time < businessHours.intervalEnd;
                return (
                  <tr key={time} className="hover:bg-slate-50/50 transition-colors">
                    <td className={`py-3 px-4 text-center text-sm font-medium border-r border-slate-100 ${isIntervalTime ? 'bg-slate-200/50 text-slate-400' : 'bg-slate-50/50 text-slate-500'}`}>
                      {time}
                    </td>
                    {visibleBarbers.map(barber => {
                      const appointment = appointments.find(
                        a => a.barberId === barber.id && a.time === time && a.date === selectedDate
                      );
                      const client = appointment ? clients.find(c => c.id === appointment.clientId) : null;
                      
                      const dayBlock = blockedSlots.find(b => b.barberId === barber.id && b.date === selectedDate && !b.startTime && !b.endTime);
                      const timeBlock = blockedSlots.find(b => {
                        if (b.barberId !== barber.id || b.date !== selectedDate) return false;
                        if (!b.startTime) return false;
                        if (!b.endTime) return b.startTime === time;
                        return time >= b.startTime && time <= b.endTime;
                      });
                      
                      const activeBlock = dayBlock || timeBlock;
                      const isBlocked = !!activeBlock;

                      const matchesSearch = clientSearch === '' || (client && client.name.toLowerCase().includes(clientSearch.toLowerCase()));

                      return (
                        <td key={`${barber.id}-${time}`} className={`py-2 px-3 border-r border-slate-100 last:border-r-0 relative ${isIntervalTime ? 'bg-slate-100/50' : ''}`}>
                          {isBlocked ? (
                            <div 
                              onClick={() => setUnblockTarget({ block: activeBlock, time })}
                              className="h-full w-full min-h-[64px] bg-slate-50 rounded-lg flex flex-col items-center justify-center border border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors group"
                              title="Clique para desbloquear"
                            >
                              <Lock className="w-4 h-4 text-slate-400 mb-1 group-hover:text-slate-600 transition-colors" />
                              <span className="text-xs text-slate-500 font-medium group-hover:text-slate-700 transition-colors">
                                {dayBlock ? 'Dia Bloqueado' : 'Bloqueado'}
                              </span>
                            </div>
                          ) : appointment && client ? (
                            <div 
                              onClick={() => setViewingAppointment(appointment)}
                              className={`
                                rounded-lg py-1.5 px-3 cursor-pointer transition-colors border
                                ${!matchesSearch ? 'opacity-30' : ''}
                                ${appointment.status === 'completed' ? 'bg-green-50 border-green-200 hover:bg-green-100' :
                                  appointment.status === 'cancelled' ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 opacity-70 grayscale' :
                                  appointment.status === 'no_show' ? 'bg-orange-50 border-orange-200 hover:bg-orange-100 opacity-80 grayscale-[50%]' :
                                  'bg-blue-50 border-blue-100 hover:bg-blue-100'
                                }
                              `}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded truncate max-w-[60%]
                                  ${appointment.status === 'completed' ? 'bg-green-200/50 text-green-700' :
                                    appointment.status === 'cancelled' ? 'bg-slate-200/50 text-slate-600' :
                                    appointment.status === 'no_show' ? 'bg-orange-200/50 text-orange-700' :
                                    'bg-blue-200/50 text-blue-700'
                                  }
                                `}>
                                  {services.find(s => s.id === appointment.service)?.name || appointment.service}
                                </span>
                                <span className={`text-sm font-medium
                                  ${appointment.status === 'completed' ? 'text-green-600' :
                                    appointment.status === 'cancelled' ? 'text-slate-500' :
                                    appointment.status === 'no_show' ? 'text-orange-600' :
                                    'text-blue-600'
                                  }
                                `}>
                                  R$ {appointment.price}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 overflow-hidden">
                                <User className={`w-4 h-4 shrink-0
                                  ${appointment.status === 'completed' ? 'text-green-600' :
                                    appointment.status === 'cancelled' ? 'text-slate-400' :
                                    appointment.status === 'no_show' ? 'text-orange-500' :
                                    'text-blue-600'
                                  }
                                `} />
                                <span className={`text-sm font-medium w-full text-left
                                   ${appointment.status === 'cancelled' ? 'text-slate-500 italic line-through' : 'text-slate-900'}
                                `}>
                                  {client.name}
                                </span>
                              </div>
                            </div>
                          ) : isIntervalTime && !businessHours.allowAppointmentsDuringInterval ? (
                            <div className="h-full w-full min-h-[64px] rounded-lg border border-dashed border-slate-200/50 flex flex-col items-center justify-center opacity-60">
                               <span className="text-xs font-medium text-slate-400">Intervalo</span>
                            </div>
                          ) : (
                            <div 
                              onClick={() => openNewApptModal(barber.id, time)}
                              className="h-full w-full min-h-[64px] rounded-lg border-2 border-dashed border-transparent hover:border-slate-200 cursor-pointer transition-colors flex items-center justify-center group relative overflow-hidden"
                            >
                              {isIntervalTime && (
                                <span className="absolute inset-0 flex items-center justify-center text-xs font-medium text-slate-400 opacity-60 group-hover:opacity-0 transition-opacity pointer-events-none">
                                  Intervalo
                                </span>
                              )}
                              <Plus className="w-5 h-5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity relative z-10" />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {/* Block Modal */}
      {isBlockModalOpen && blockingBarber && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Bloquear Horário</h3>
              <button onClick={() => setIsBlockModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-3">
                {blockingBarber.avatar ? (
                  <img src={blockingBarber.avatar} alt={blockingBarber.name} className="w-10 h-10 rounded-full object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                    <span className="text-sm font-medium text-slate-400">{getInitials(blockingBarber.name)}</span>
                  </div>
                )}
                <div>
                  <p className="text-sm font-medium text-slate-900">{blockingBarber.name}</p>
                  <p className="text-xs text-slate-500">{new Date(selectedDate).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tipo de Bloqueio</label>
                <select 
                  value={blockType} 
                  onChange={e => setBlockType(e.target.value as 'day' | 'time')} 
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                >
                  <option value="day">Dia Todo</option>
                  <option value="time">Horário Específico</option>
                </select>
              </div>
              
              {blockType === 'time' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Início</label>
                    <select 
                      value={blockStartTime} 
                      onChange={e => setBlockStartTime(e.target.value)} 
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    >
                      <option value="">Selecione</option>
                      {availableTimeSlots.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Fim (Opcional)</label>
                    <select 
                      value={blockEndTime} 
                      onChange={e => setBlockEndTime(e.target.value)} 
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                    >
                      <option value="">Selecione</option>
                      {availableTimeSlots.filter(t => !blockStartTime || t >= blockStartTime).map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
              )}
              
              <div className="pt-2 flex gap-2">
                <button 
                  onClick={() => setIsBlockModalOpen(false)} 
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleBlock} 
                  disabled={blockType === 'time' && !blockStartTime}
                  className="flex-1 px-3 py-1.5 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Bloquear
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unblock Modal */}
      {unblockTarget && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden p-5 text-center">
            <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <Unlock className="w-6 h-6 text-red-500" />
            </div>
            
            <p className="text-sm text-slate-500 mb-5">
              Deseja liberar este horário para novos agendamentos?
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => setUnblockTarget(null)}
                className="flex-1 px-3 py-2 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={() => {
                  handleUnblock(unblockTarget.block, unblockTarget.time);
                  setUnblockTarget(null);
                }}
                className="flex-1 px-3 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors"
              >
                Desbloquear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Appointment Modal */}
      {viewingAppointment && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Detalhes do Agendamento</h3>
              <button onClick={() => setViewingAppointment(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              {(() => {
                const client = clients.find(c => c.id === viewingAppointment.clientId);
                const barber = employees.find(e => e.id === viewingAppointment.barberId);
                return (
                  <>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Cliente</p>
                      <p className="text-sm font-medium text-slate-900">{client?.name}</p>
                      {client?.phone && <p className="text-xs text-slate-500">{client.phone}</p>}
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 mb-1">Barbeiro</p>
                      <p className="text-sm font-medium text-slate-900">{barber?.name}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Data</p>
                        <p className="text-sm font-medium text-slate-900">{new Date(viewingAppointment.date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Horário</p>
                        <p className="text-sm font-medium text-slate-900">{viewingAppointment.time}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Serviço</p>
                        <p className="text-sm font-medium text-slate-900">{services.find(s => s.id === viewingAppointment.service)?.name || viewingAppointment.service}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 mb-1">Valor</p>
                        <p className="text-sm font-medium text-slate-900">R$ {viewingAppointment.price.toFixed(2)}</p>
                      </div>
                    </div>
                  </>
                );
              })()}
              
              <div className="pt-2 border-t border-slate-100">
                 <p className="text-xs text-slate-500 mb-2">Status do Agendamento</p>
                 {viewingAppointment.status === 'scheduled' ? (
                   <div className="flex gap-2">
                     <button
                       onClick={() => handleUpdateStatus(viewingAppointment.id, 'completed')}
                       className="flex-1 px-3 py-1.5 bg-green-50 text-green-700 rounded-lg text-xs font-semibold hover:bg-green-100 transition-colors"
                     >
                       Realizado
                     </button>
                     <button
                       onClick={() => handleUpdateStatus(viewingAppointment.id, 'no_show')}
                       className="flex-1 px-3 py-1.5 bg-orange-50 text-orange-700 rounded-lg text-xs font-semibold hover:bg-orange-100 transition-colors"
                     >
                       Faltou
                     </button>
                     <button
                       onClick={() => handleUpdateStatus(viewingAppointment.id, 'cancelled')}
                       className="flex-1 px-3 py-1.5 bg-red-50 text-red-700 rounded-lg text-xs font-semibold hover:bg-red-100 transition-colors"
                     >
                       Cancelado
                     </button>
                   </div>
                 ) : (
                   <div className="flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-100">
                      <span className={`text-xs font-bold ${
                         viewingAppointment.status === 'completed' ? 'text-green-600' :
                         viewingAppointment.status === 'no_show' ? 'text-orange-600' : 'text-red-600'
                      }`}>
                         {viewingAppointment.status === 'completed' ? 'Realizado' :
                          viewingAppointment.status === 'no_show' ? 'Faltou' : 'Cancelado'}
                      </span>
                      <button
                        onClick={() => handleUpdateStatus(viewingAppointment.id, 'scheduled')}
                        className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                      >
                        Reverter para Agendado
                      </button>
                   </div>
                 )}
              </div>
              
              <div className="pt-2 flex gap-2 border-t border-slate-100 mt-2">
                <button 
                  onClick={() => setViewingAppointment(null)} 
                  className="flex-1 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition-colors"
                >
                  Fechar
                </button>
                <button 
                  onClick={() => {
                    const client = clients.find(c => c.id === viewingAppointment.clientId);
                    setApptClientSearch(client ? client.name : '');
                    setApptClientId(viewingAppointment.clientId);
                    setApptBarberId(viewingAppointment.barberId);
                    setApptDate(viewingAppointment.date);
                    setApptTime(viewingAppointment.time);
                    setApptService(viewingAppointment.service);
                    setApptPrice(viewingAppointment.price.toFixed(2).replace('.', ','));
                    setEditingApptId(viewingAppointment.id);
                    setViewingAppointment(null);
                    setIsApptModalOpen(true);
                  }} 
                  className="flex-1 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors"
                >
                  Editar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New/Edit Appointment Modal */}
      {isApptModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-[320px] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex justify-between items-center p-4 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-bold text-slate-900">{editingApptId ? 'Editar Agendamento' : 'Novo Agendamento'}</h3>
              <button onClick={() => setIsApptModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAppointment} className="p-4 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cliente *</label>
                <input 
                  list="clients-list"
                  required
                  value={apptClientSearch}
                  onChange={e => {
                    setApptClientSearch(e.target.value);
                    const found = clients.find(c => c.name.toLowerCase() === e.target.value.toLowerCase());
                    if (found) {
                      setApptClientId(found.id);
                      setNewClientPhone(found.phone || '');
                    } else {
                      setApptClientId('');
                    }
                  }}
                  placeholder="Nome do cliente..."
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                />
                <datalist id="clients-list">
                  {clients.map(c => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
              
              {!apptClientId && apptClientSearch && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Telefone (Novo Cliente)</label>
                  <input 
                    type="tel" 
                    value={newClientPhone}
                    onChange={e => setNewClientPhone(formatPhone(e.target.value))}
                    placeholder="(XX) XXXXX-XXXX"
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Barbeiro *</label>
                <select 
                  required
                  value={apptBarberId}
                  onChange={e => setApptBarberId(e.target.value)}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                >
                  <option value="">Selecione</option>
                  {activeBarbers.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Data *</label>
                  <input 
                    type="date" 
                    required
                    value={apptDate}
                    onChange={e => setApptDate(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Horário *</label>
                  <select 
                    required
                    value={apptTime}
                    onChange={e => setApptTime(e.target.value)}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="">Selecione</option>
                    {availableTimeSlots.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Serviço *</label>
                  <select 
                    required
                    value={apptService}
                    onChange={e => {
                      const selectedServiceId = e.target.value;
                      setApptService(selectedServiceId);
                      const selectedService = services.find(s => s.id === selectedServiceId);
                      if (selectedService) {
                        setApptPrice(selectedService.price.toFixed(2).replace('.', ','));
                      }
                    }}
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  >
                    <option value="">Selecione</option>
                    {services.filter(s => s.active !== false).map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Valor (R$) *</label>
                  <input 
                    type="text" 
                    required
                    value={apptPrice}
                    onChange={e => {
                      const numbers = e.target.value.replace(/\D/g, '');
                      if (!numbers) {
                        setApptPrice('0,00');
                        return;
                      }
                      const amount = (parseInt(numbers, 10) / 100).toFixed(2);
                      setApptPrice(amount.replace('.', ','));
                    }}
                    placeholder="0,00"
                    className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button 
                  type="button"
                  onClick={() => setIsApptModalOpen(false)}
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
    </div>
  );
}
