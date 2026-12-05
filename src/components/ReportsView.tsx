import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatShortDate,
  getTodayIso,
  shiftIsoDate,
} from '../types/barber';

type PeriodFilter = '7d' | '30d' | 'all';

export function ReportsView() {
  const { activeTenant, barbers, appointments } = useApp();
  const [period, setPeriod] = useState<PeriodFilter>('30d');

  const today = getTodayIso();

  const scopedAppointments = useMemo(() => {
    if (period === 'all') return appointments;
    const days = period === '7d' ? -7 : -30;
    const cutoff = shiftIsoDate(today, days);
    return appointments.filter((a) => a.scheduledDate >= cutoff);
  }, [appointments, period, today]);

  const analytics = useMemo(() => {
    const completed = scopedAppointments.filter((a) => a.status === 'completed');
    const upcoming = scopedAppointments.filter(
      (a) => a.status === 'scheduled' || a.status === 'confirmed'
    );
    const nonCancelled = scopedAppointments.filter((a) => a.status !== 'cancelled');

    const revenueCents = completed.reduce((acc, a) => acc + a.priceCents, 0);
    const projectedCents = upcoming.reduce((acc, a) => acc + a.priceCents, 0);
    const avgTicketCents =
      completed.length > 0 ? Math.round(revenueCents / completed.length) : 0;
    const completionRate =
      nonCancelled.length > 0
        ? Math.round((completed.length / nonCancelled.length) * 100)
        : 0;

    // Daily chart data
    const byDay = new Map<string, { date: string; receita: number; atendimentos: number }>();
    completed.forEach((a) => {
      const cur = byDay.get(a.scheduledDate) || {
        date: a.scheduledDate,
        receita: 0,
        atendimentos: 0,
      };
      cur.receita += a.priceCents / 100;
      cur.atendimentos += 1;
      byDay.set(a.scheduledDate, cur);
    });
    const dailySeries = Array.from(byDay.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        ...item,
        label: formatShortDate(item.date).slice(0, 5),
      }));

    // Barber performance
    const barberStats = barbers
      .map((b) => {
        const bCompleted = completed.filter((a) => a.barberId === b.id);
        const rev = bCompleted.reduce((acc, a) => acc + a.priceCents, 0);
        const commission = Math.round((rev * b.commissionRate) / 100);
        return {
          barber: b,
          completedCount: bCompleted.length,
          revenueCents: rev,
          commissionCents: commission,
        };
      })
      .sort((a, b) => b.revenueCents - a.revenueCents);

    // Top services
    const serviceMap = new Map<string, { name: string; count: number; revenueCents: number }>();
    completed.forEach((a) => {
      const cur = serviceMap.get(a.serviceName) || {
        name: a.serviceName,
        count: 0,
        revenueCents: 0,
      };
      cur.count += 1;
      cur.revenueCents += a.priceCents;
      serviceMap.set(a.serviceName, cur);
    });
    const topServices = Array.from(serviceMap.values()).sort(
      (a, b) => b.revenueCents - a.revenueCents
    );

    return {
      revenueCents,
      projectedCents,
      avgTicketCents,
      completionRate,
      completedCount: completed.length,
      upcomingCount: upcoming.length,
      dailySeries,
      barberStats,
      topServices,
    };
  }, [scopedAppointments, barbers]);

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Selecione ou crie uma barbearia para visualizar os relatórios financeiros e operacionais.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Relatórios & Métricas
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Indicadores isolados da unidade{' '}
            <span className="font-medium text-slate-900">{activeTenant.name}</span> (
            <span className="font-mono text-xs">{activeTenant.tenantId}</span>).
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {([
            ['7d', 'Últimos 7 dias'],
            ['30d', 'Últimos 30 dias'],
            ['all', 'Todo o período'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                period === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column Flat KPI Strip */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Receita Concluída</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCurrency(analytics.revenueCents)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {analytics.completedCount} atendimentos concluídos
          </p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Ticket Médio</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCurrency(analytics.avgTicketCents)}
          </p>
          <p className="text-xs text-slate-500">Valor médio por atendimento</p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Receita Prevista</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {formatCurrency(analytics.projectedCents)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {analytics.upcomingCount} marcações agendadas/confirmadas
          </p>
        </div>

        <div className="p-6 space-y-1">
          <p className="text-xs font-medium text-slate-500">Taxa de Conclusão</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {analytics.completionRate}%
          </p>
          <p className="text-xs text-slate-500">Sobre marcações não canceladas</p>
        </div>
      </section>

      {/* Daily Revenue Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Evolução da Receita Concluída (€)
          </h2>
          <p className="text-xs text-slate-500">
            Soma diária de atendimentos marcados como concluídos no período selecionado
          </p>
        </div>

        {analytics.dailySeries.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
            Sem atendimentos concluídos neste período para gerar o gráfico.
          </div>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dailySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#64748b', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}€`}
                />
                <Tooltip
                  formatter={(value) => [`${Number(value).toFixed(2)} €`, 'Receita']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="receita" fill="#d97706" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Split: Performance by Barber + Top Services */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Desempenho por Profissional</h2>
            <p className="text-xs text-slate-500">
              Produção e comissão estimada com base nos serviços concluídos
            </p>
          </div>
          {analytics.barberStats.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Sem profissionais cadastrados nesta unidade.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-6">Profissional</th>
                    <th className="py-3 px-4 text-right">Concluídos</th>
                    <th className="py-3 px-4 text-right">Receita</th>
                    <th className="py-3 px-6 text-right">Comissão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {analytics.barberStats.map(({ barber, completedCount, revenueCents, commissionCents }) => (
                    <tr key={barber.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-slate-900">{barber.name}</p>
                        <p className="text-xs text-slate-500 truncate max-w-xs">
                          {barber.specialties[0]} · {barber.commissionRate}%
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {completedCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(revenueCents)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(commissionCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Serviços Mais Procurados</h2>
            <p className="text-xs text-slate-500">Ranking por receita concluída</p>
          </div>
          {analytics.topServices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Nenhum serviço concluído neste período.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-6">Serviço</th>
                    <th className="py-3 px-4 text-right">Qtd.</th>
                    <th className="py-3 px-6 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {analytics.topServices.map((srv) => (
                    <tr key={srv.name} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-medium text-slate-900">{srv.name}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {srv.count}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(srv.revenueCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
