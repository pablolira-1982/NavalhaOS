import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AppointmentStatus,
  formatCurrency,
  formatShortDate,
  getTodayIso,
  STATUS_LABELS,
} from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface ScheduleViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
}

export function ScheduleView({
  externalOpenCreate,
  onCloseExternalCreate,
}: ScheduleViewProps) {
  const {
    activeTenant,
    barbers,
    services,
    clients,
    appointments,
    createAppointment,
    updateAppointmentStatus,
    deleteAppointment,
  } = useApp();

  const today = getTodayIso();
  const [dateFilter, setDateFilter] = useState<string>('');
  const [barberFilter, setBarberFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [barberId, setBarberId] = useState('');
  const [clientId, setClientId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(today);
  const [startTime, setStartTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const activeBarbers = useMemo(() => barbers.filter((b) => b.active), [barbers]);
  const activeServices = useMemo(() => services.filter((s) => s.active), [services]);

  const openCreateModal = () => {
    setBarberId(activeBarbers[0]?.id || '');
    setClientId(clients[0]?.id || '');
    setServiceId(activeServices[0]?.id || '');
    setScheduledDate(dateFilter || today);
    setStartTime('10:00');
    setNotes('');
    setError(null);
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (externalOpenCreate) {
      openCreateModal();
      onCloseExternalCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalOpenCreate]);

  const filtered = useMemo(() => {
    return appointments
      .filter((a) => {
        if (dateFilter && a.scheduledDate !== dateFilter) return false;
        if (barberFilter !== 'all' && a.barberId !== barberFilter) return false;
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const cmpDate = b.scheduledDate.localeCompare(a.scheduledDate);
        if (cmpDate !== 0) return cmpDate;
        return a.startTime.localeCompare(b.startTime);
      });
  }, [appointments, dateFilter, barberFilter, statusFilter]);

  const selectedBarber = barbers.find((b) => b.id === barberId);
  const selectedService = services.find((s) => s.id === serviceId);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const b = barbers.find((x) => x.id === barberId);
    const c = clients.find((x) => x.id === clientId);
    const s = services.find((x) => x.id === serviceId);

    if (!b || !c || !s) {
      setError('Selecione cliente, profissional e serviço válidos antes de agendar.');
      return;
    }

    setSaving(true);
    try {
      await createAppointment({
        barberId: b.id,
        barberName: b.name,
        clientId: c.id,
        clientName: c.name,
        serviceId: s.id,
        serviceName: s.name,
        scheduledDate,
        startTime,
        durationMinutes: s.durationMinutes,
        priceCents: s.priceCents,
        status: 'scheduled',
        notes,
      });
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a marcação.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Selecione ou crie uma barbearia para gerir a agenda de marcações.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Agenda de Marcações
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Controlo de horários por profissional com deteção de conflitos em{' '}
            <span className="font-medium text-slate-900">{activeTenant.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                dateFilter === ''
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas as datas
            </button>
            <button
              type="button"
              onClick={() => setDateFilter(today)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                dateFilter === today
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hoje
            </button>
          </div>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filtrar por data"
            className="px-3 py-1.5 text-sm font-mono bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
          />

          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            aria-label="Filtrar por profissional"
            className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 cursor-pointer"
          >
            <option value="all">Todos os barbeiros</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            aria-label="Filtrar por estado"
            className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 cursor-pointer"
          >
            <option value="all">Todos os estados</option>
            <option value="scheduled">Agendada</option>
            <option value="confirmed">Confirmada</option>
            <option value="completed">Concluída</option>
            <option value="cancelled">Cancelada</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              Nenhuma marcação encontrada para os filtros selecionados.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Marcação</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Data & Hora</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Profissional</th>
                  <th className="py-3 px-4">Serviço</th>
                  <th className="py-3 px-4 text-right">Valor</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-mono tabular-nums whitespace-nowrap">
                      <span className="font-medium text-slate-900">{apt.startTime}</span>
                      <span className="text-xs text-slate-500 ml-2">
                        {formatShortDate(apt.scheduledDate)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{apt.clientName}</p>
                      {apt.notes && (
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">{apt.notes}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {apt.barberName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <span>{apt.serviceName}</span>
                      <span className="text-xs font-mono text-slate-400 ml-1.5">
                        ({apt.durationMinutes}m)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatCurrency(apt.priceCents)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          apt.status === 'completed'
                            ? 'text-emerald-700'
                            : apt.status === 'cancelled'
                            ? 'text-red-600'
                            : apt.status === 'confirmed'
                            ? 'text-slate-900'
                            : 'text-amber-700'
                        }
                      >
                        {STATUS_LABELS[apt.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5">
                        {apt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => void updateAppointmentStatus(apt.id, 'confirmed')}
                            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
                          >
                            Confirmar
                          </button>
                        )}
                        {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                          <>
                            <button
                              type="button"
                              onClick={() => void updateAppointmentStatus(apt.id, 'completed')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Concluir</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void updateAppointmentStatus(apt.id, 'cancelled')}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Cancelar marcação"
                              aria-label="Cancelar marcação"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteAppointment(apt.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Eliminar marcação"
                          aria-label="Eliminar marcação"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Appointment Drawer */}
      <ModalDrawer
        open={drawerOpen}
        title="Nova Marcação"
        subtitle={`Agenda de ${activeTenant.name}`}
        onClose={() => setDrawerOpen(false)}
      >
        {activeBarbers.length === 0 || activeServices.length === 0 || clients.length === 0 ? (
          <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900 space-y-2">
            <p className="font-medium">Pré-requisitos para agendar:</p>
            <p className="text-xs leading-relaxed">
              Certifique-se de que esta barbearia possui pelo menos 1 profissional ativo, 1 serviço
              ativo e 1 cliente cadastrado antes de criar uma marcação.
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-5">
            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Cliente *</label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Profissional *</label>
              <select
                required
                value={barberId}
                onChange={(e) => setBarberId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              >
                {activeBarbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} — {b.experienceLevel}
                  </option>
                ))}
              </select>
              {selectedBarber && (
                <p className="text-xs text-slate-500">
                  Especialidades: {selectedBarber.specialties.join(' · ')}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Serviço *</label>
              <select
                required
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              >
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {formatCurrency(s.priceCents)} ({s.durationMinutes} min)
                  </option>
                ))}
              </select>
              {selectedService && (
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  Especialidade recomendada: {selectedService.specialtyTag} ·{' '}
                  {selectedService.durationMinutes} min ·{' '}
                  {formatCurrency(selectedService.priceCents)}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Data *</label>
                <input
                  type="date"
                  required
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Hora de Início *</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Observações (opcional)
              </label>
              <textarea
                rows={2}
                maxLength={300}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferências de corte ou produtos..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'A agendar...' : 'Confirmar Marcação'}
              </button>
            </div>
          </form>
        )}
      </ModalDrawer>
    </div>
  );
}
