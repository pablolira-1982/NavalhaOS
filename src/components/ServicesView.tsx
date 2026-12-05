import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ServiceInput, useApp } from '../context/AppContext';
import { COMMON_SPECIALTIES, formatCurrency, ServiceItem } from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface ServicesViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
}

interface ServiceFormState {
  name: string;
  specialtyTag: string;
  durationMinutes: number;
  priceEuros: string;
  active: boolean;
}

const EMPTY_FORM: ServiceFormState = {
  name: '',
  specialtyTag: COMMON_SPECIALTIES[0],
  durationMinutes: 45,
  priceEuros: '28.00',
  active: true,
};

export function ServicesView({
  externalOpenCreate,
  onCloseExternalCreate,
}: ServicesViewProps) {
  const { activeTenant, services, createService, updateService, deleteService } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceItem | null>(null);
  const [form, setForm] = useState<ServiceFormState>(EMPTY_FORM);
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (statusFilter === 'active' && !s.active) return false;
      if (statusFilter === 'inactive' && s.active) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) || s.specialtyTag.toLowerCase().includes(q)
      );
    });
  }, [services, search, statusFilter]);

  const openEdit = (service: ServiceItem) => {
    setEditing(service);
    setForm({
      name: service.name,
      specialtyTag: service.specialtyTag,
      durationMinutes: service.durationMinutes,
      priceEuros: (service.priceCents / 100).toFixed(2),
      active: service.active,
    });
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(form.priceEuros.replace(',', '.'));
    if (form.name.trim().length < 2) {
      setError('Informe o nome do serviço.');
      return;
    }
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Informe um preço válido.');
      return;
    }

    const payload: ServiceInput = {
      name: form.name.trim(),
      specialtyTag: form.specialtyTag.trim() || COMMON_SPECIALTIES[0],
      durationMinutes: Number(form.durationMinutes) || 30,
      priceCents: Math.round(parsedPrice * 100),
      active: form.active,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateService(editing.id, payload);
      } else {
        await createService(payload);
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar serviço.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Selecione ou crie uma barbearia para gerir o catálogo de serviços.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Catálogo de Serviços
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Preços, durações e especialidades recomendadas para{' '}
            <span className="font-medium text-slate-900">{activeTenant.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar serviço..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 w-56"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'active', 'inactive'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {key === 'all' ? 'Todos' : key === 'active' ? 'Ativos' : 'Inativos'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {services.length === 0
                ? 'Nenhum serviço cadastrado no menu desta barbearia.'
                : 'Nenhum serviço encontrado para o filtro selecionado.'}
            </p>
            {services.length === 0 && (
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
                <span>Criar Serviço</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Serviço</th>
                  <th className="py-3 px-4">Especialidade Associada</th>
                  <th className="py-3 px-4 text-right">Duração</th>
                  <th className="py-3 px-4 text-right">Preço</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((srv) => (
                  <tr key={srv.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-medium text-slate-900">{srv.name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{srv.specialtyTag}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {srv.durationMinutes} min
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                      {formatCurrency(srv.priceCents)}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                      <span className={srv.active ? 'text-emerald-700' : 'text-slate-400'}>
                        {srv.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(srv)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          aria-label={`Editar ${srv.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteService(srv.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          aria-label={`Remover ${srv.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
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

      <ModalDrawer
        open={drawerOpen}
        title={editing ? 'Editar Serviço' : 'Novo Serviço'}
        subtitle={`Catálogo da unidade ${activeTenant.name}`}
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Nome do Serviço *</label>
            <input
              type="text"
              required
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Degradê Navalhado de Precisão"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Especialidade Recomendada *
            </label>
            <input
              type="text"
              required
              list="specialties-suggestions"
              maxLength={60}
              value={form.specialtyTag}
              onChange={(e) => setForm({ ...form, specialtyTag: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
            <datalist id="specialties-suggestions">
              {COMMON_SPECIALTIES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Duração (min) *</label>
              <input
                type="number"
                required
                min={5}
                max={360}
                step={5}
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Preço (€) *</label>
              <input
                type="text"
                required
                value={form.priceEuros}
                onChange={(e) => setForm({ ...form, priceEuros: e.target.value })}
                placeholder="28.00"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-600"
            />
            <span>Serviço disponível para marcação</span>
          </label>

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
              {saving ? 'A guardar...' : editing ? 'Guardar Alterações' : 'Criar Serviço'}
            </button>
          </div>
        </form>
      </ModalDrawer>
    </div>
  );
}
