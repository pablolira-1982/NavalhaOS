import React, { useEffect, useMemo, useState } from 'react';
import { History, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ClientInput, useApp } from '../context/AppContext';
import {
  Client,
  formatCurrency,
  formatShortDate,
  STATUS_LABELS,
} from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface ClientsViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
}

const EMPTY_FORM: ClientInput = {
  name: '',
  phone: '',
  email: '',
  notes: '',
};

export function ClientsView({
  externalOpenCreate,
  onCloseExternalCreate,
}: ClientsViewProps) {
  const { activeTenant, clients, appointments, createClient, updateClient, deleteClient } =
    useApp();
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [historyClient, setHistoryClient] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (externalOpenCreate) {
      setEditing(null);
      setForm(EMPTY_FORM);
      setError(null);
      setDrawerOpen(true);
      onCloseExternalCreate();
    }
  }, [externalOpenCreate, onCloseExternalCreate]);

  const clientStats = useMemo(() => {
    const map = new Map<string, { visits: number; spentCents: number; lastDate: string }>();
    appointments.forEach((a) => {
      if (a.status === 'cancelled') return;
      const cur = map.get(a.clientId) || { visits: 0, spentCents: 0, lastDate: '' };
      cur.visits += 1;
      if (a.status === 'completed') {
        cur.spentCents += a.priceCents;
      }
      if (!cur.lastDate || a.scheduledDate > cur.lastDate) {
        cur.lastDate = a.scheduledDate;
      }
      map.set(a.clientId, cur);
    });
    return map;
  }, [appointments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
      );
    });
  }, [clients, search]);

  const historyAppointments = useMemo(() => {
    if (!historyClient) return [];
    return appointments
      .filter((a) => a.clientId === historyClient.id)
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
  }, [appointments, historyClient]);

  const openEdit = (client: Client) => {
    setEditing(client);
    setForm({
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      notes: client.notes || '',
    });
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.name.trim().length < 2) {
      setError('Informe o nome do cliente.');
      return;
    }
    if (form.phone.trim().length < 6) {
      setError('Informe um telefone válido.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateClient(editing.id, form);
      } else {
        await createClient(form);
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar cliente.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Selecione ou crie uma barbearia para consultar a base de clientes.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Base de Clientes & Histórico
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Registo de preferências e histórico de visitas em{' '}
            <span className="font-medium text-slate-900">{activeTenant.name}</span>.
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar cliente, telefone ou e-mail..."
            className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 w-64"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {clients.length === 0
                ? 'Nenhum cliente cadastrado nesta barbearia ainda.'
                : 'Nenhum cliente corresponde à pesquisa.'}
            </p>
            {clients.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(EMPTY_FORM);
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Novo Cliente</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Cliente</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4 text-right">Visitas</th>
                  <th className="py-3 px-4 text-right">Total Faturado</th>
                  <th className="py-3 px-4">Última Visita</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((client) => {
                  const st = clientStats.get(client.id) || {
                    visits: 0,
                    spentCents: 0,
                    lastDate: '',
                  };
                  return (
                    <tr key={client.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 align-top">
                        <p className="font-semibold text-slate-900">{client.name}</p>
                        {client.notes && (
                          <p className="text-xs text-slate-500 mt-0.5 max-w-xs truncate">
                            {client.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-900">{client.phone}</p>
                        {client.email && (
                          <p className="text-xs text-slate-500 mt-0.5">{client.email}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-slate-800">
                        {st.visits}
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatCurrency(st.spentCents)}
                      </td>
                      <td className="py-3.5 px-4 align-top font-mono text-xs text-slate-600 whitespace-nowrap">
                        {st.lastDate ? formatShortDate(st.lastDate) : '—'}
                      </td>
                      <td className="py-3.5 px-6 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setHistoryClient(client)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <History className="w-3.5 h-3.5 text-slate-400" />
                            <span>Histórico</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(client)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            aria-label={`Editar ${client.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteClient(client.id)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label={`Remover ${client.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Client Drawer */}
      <ModalDrawer
        open={drawerOpen}
        title={editing ? 'Editar Cliente' : 'Novo Cliente'}
        subtitle={`Base de clientes de ${activeTenant.name}`}
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Nome Completo *</label>
            <input
              type="text"
              required
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Henrique Almeida"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Telefone *</label>
              <input
                type="tel"
                required
                maxLength={32}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+351 914 220 819"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">E-mail (opcional)</label>
              <input
                type="email"
                maxLength={160}
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="cliente@email.pt"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Preferências & Observações
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={form.notes || ''}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Estilo preferido, sensibilidade de pele, produtos recomendados..."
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
              {saving ? 'A guardar...' : editing ? 'Guardar Alterações' : 'Registar Cliente'}
            </button>
          </div>
        </form>
      </ModalDrawer>

      {/* Client History Drawer */}
      <ModalDrawer
        open={Boolean(historyClient)}
        title={historyClient?.name || 'Histórico do Cliente'}
        subtitle={
          historyClient
            ? `${historyClient.phone}${historyClient.email ? ` · ${historyClient.email}` : ''}`
            : undefined
        }
        onClose={() => setHistoryClient(null)}
      >
        {historyClient && (
          <div className="space-y-6">
            {historyClient.notes && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <p className="text-xs font-medium text-slate-500">Preferências registadas</p>
                <p className="text-sm text-slate-800 leading-relaxed">{historyClient.notes}</p>
              </div>
            )}

            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-900">
                Histórico de Atendimentos ({historyAppointments.length})
              </h3>
              {historyAppointments.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Este cliente ainda não possui marcações registadas nesta barbearia.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {historyAppointments.map((apt) => (
                    <li key={apt.id} className="py-3.5 flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {apt.serviceName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatShortDate(apt.scheduledDate)} às{' '}
                          <span className="font-mono">{apt.startTime}</span> · {apt.barberName}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-mono tabular-nums font-medium text-slate-900">
                          {formatCurrency(apt.priceCents)}
                        </p>
                        <p className="text-xs text-slate-500">{STATUS_LABELS[apt.status]}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </ModalDrawer>
    </div>
  );
}
