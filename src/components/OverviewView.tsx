import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatFullAddress,
  formatShortDate,
  getTodayIso,
  NavSection,
  STATUS_LABELS,
} from '../types/barber';

interface OverviewViewProps {
  onNavigate: (section: NavSection) => void;
  onOpenNewTenant: () => void;
  onOpenNewAppointment: () => void;
}

export function OverviewView({
  onNavigate,
  onOpenNewTenant,
  onOpenNewAppointment,
}: OverviewViewProps) {
  const {
    user,
    activeTenant,
    barbers,
    services,
    clients,
    appointments,
    loadingData,
    seedingSample,
    seedStarterTenantForFirebase,
    updateAppointmentStatus,
  } = useApp();

  const today = getTodayIso();

  const metrics = useMemo(() => {
    const completed = appointments.filter((a) => a.status === 'completed');
    const revenueCents = completed.reduce((acc, a) => acc + a.priceCents, 0);
    const todayAppointments = appointments
      .filter((a) => a.scheduledDate === today && a.status !== 'cancelled')
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const uniqueSpecialties = new Set<string>();
    barbers.forEach((b) => b.specialties.forEach((s) => uniqueSpecialties.add(s)));

    return {
      revenueCents,
      completedCount: completed.length,
      todayAppointments,
      activeBarbersCount: barbers.filter((b) => b.active).length,
      specialtyCount: uniqueSpecialties.size,
      activeServicesCount: services.filter((s) => s.active).length,
      clientsCount: clients.length,
    };
  }, [appointments, barbers, services, clients, today]);

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 max-w-2xl mx-auto text-center space-y-5">
        <div className="mx-auto w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
          <Building2 className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-slate-900">
            Configure a sua primeira barbearia (Tenant)
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Cada unidade possui um Tenant ID exclusivo com morada completa, profissionais,
            especialidades, catálogo de serviços, agenda e base de clientes isolados.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenNewTenant}
            className="px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cadastrar Barbearia
          </button>
          {user?.mode === 'firebase' && (
            <button
              type="button"
              onClick={() => void seedStarterTenantForFirebase()}
              disabled={seedingSample}
              className="px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              {seedingSample ? 'A criar unidade inicial...' : 'Carregar Unidade de Exemplo'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Active Tenant Identity Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
            <span className="font-mono text-slate-700">Tenant ID: {activeTenant.tenantId}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                activeTenant.status === 'active'
                  ? 'text-emerald-700 font-medium'
                  : 'text-slate-500 font-medium'
              }
            >
              {activeTenant.status === 'active' ? 'Unidade Ativa' : 'Unidade Inativa'}
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {activeTenant.name}
          </h1>
          <p className="text-sm text-slate-600">
            {formatFullAddress(activeTenant)}
            <span className="mx-2 text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-xs text-slate-700">{activeTenant.phone}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              /
            </span>
            <span>{activeTenant.email}</span>
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tenants')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Gerir Barbearias
          </button>
        </div>
      </section>

      {/* 4-Column Flat KPI Strip separated by Hairlines */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Receita Concluída</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {loadingData ? '—' : formatCurrency(metrics.revenueCents)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.completedCount} atendimentos finalizados
          </p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Agenda de Hoje ({formatShortDate(today)})</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {loadingData ? '—' : metrics.todayAppointments.length}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.todayAppointments.filter((a) => a.status === 'confirmed').length} confirmadas
          </p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Profissionais Ativos</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {loadingData ? '—' : metrics.activeBarbersCount}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.specialtyCount} especialidades técnicas mapeadas
          </p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Clientes & Catálogo</p>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {loadingData ? '—' : metrics.clientsCount}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {metrics.activeServicesCount} serviços ativos no menu
          </p>
        </div>
      </section>

      {/* Main Split: Today's Schedule + Barbers Specialties Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Appointments Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Marcações de Hoje</h2>
              <p className="text-xs text-slate-500">
                Acompanhe horários e atualize estados diretamente
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap cursor-pointer"
            >
              <span>Ver agenda completa</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {metrics.todayAppointments.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Sem marcações agendadas para hoje nesta barbearia.
              </p>
              <button
                type="button"
                onClick={onOpenNewAppointment}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Criar marcação para hoje
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/60">
                    <th className="py-2.5 px-6">Hora</th>
                    <th className="py-2.5 px-4">Cliente & Serviço</th>
                    <th className="py-2.5 px-4">Profissional</th>
                    <th className="py-2.5 px-4">Estado</th>
                    <th className="py-2.5 px-6 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {metrics.todayAppointments.map((apt) => (
                    <tr key={apt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-6 font-mono tabular-nums text-slate-900 font-medium whitespace-nowrap">
                        {apt.startTime}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <p className="font-medium text-slate-900 truncate">{apt.clientName}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {apt.serviceName} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatCurrency(apt.priceCents)}
                          </span>
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {apt.barberName}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            apt.status === 'completed'
                              ? 'text-emerald-700'
                              : apt.status === 'confirmed'
                              ? 'text-slate-900'
                              : 'text-amber-700'
                          }
                        >
                          {STATUS_LABELS[apt.status]}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {apt.status === 'scheduled' && (
                          <button
                            type="button"
                            onClick={() => void updateAppointmentStatus(apt.id, 'confirmed')}
                            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 cursor-pointer"
                          >
                            Confirmar
                          </button>
                        )}
                        {apt.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => void updateAppointmentStatus(apt.id, 'completed')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Concluir</span>
                          </button>
                        )}
                        {apt.status === 'completed' && (
                          <span className="text-xs text-slate-400">Finalizada</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Team & Specialties Summary */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Equipa & Especialidades</h2>
              <p className="text-xs text-slate-500">Profissionais vinculados ao tenant ativo</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('barbers')}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800 whitespace-nowrap cursor-pointer"
            >
              <span>Gerir equipa</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {barbers.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Nenhum profissional registado nesta barbearia ainda.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('barbers')}
                className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Adicionar primeiro profissional
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {barbers.map((barber) => (
                <li key={barber.id} className="px-6 py-4 flex items-start gap-3.5">
                  {barber.avatarUrl ? (
                    <img
                      src={barber.avatarUrl}
                      alt={barber.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center justify-center shrink-0">
                      {barber.name
                        .split(' ')
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">{barber.name}</p>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {barber.experienceLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {barber.specialties.join(' · ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Quick Module Links */}
          <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-200 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('services')}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
              <span>Serviços</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('clients')}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>Clientes</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-amber-700 cursor-pointer"
            >
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <span>Agenda</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
