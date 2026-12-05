import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { BarberInput, useApp } from '../context/AppContext';
import { isValidEmail } from '../lib/firebase';
import {
  Barber,
  COMMON_SPECIALTIES,
  EXPERIENCE_LEVELS,
  ExperienceLevel,
} from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface BarbersViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
}

const EMPTY_FORM: BarberInput = {
  name: '',
  email: '',
  phone: '',
  bio: '',
  commissionRate: 45,
  specialties: ['Degradê Navalhado'],
  experienceLevel: 'Especialista',
  avatarUrl: '',
  active: true,
};

export function BarbersView({
  externalOpenCreate,
  onCloseExternalCreate,
}: BarbersViewProps) {
  const { activeTenant, barbers, createBarber, updateBarber, deleteBarber } = useApp();
  const [search, setSearch] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingBarber, setEditingBarber] = useState<Barber | null>(null);
  const [form, setForm] = useState<BarberInput>(EMPTY_FORM);
  const [customSpecialty, setCustomSpecialty] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (externalOpenCreate) {
      setEditingBarber(null);
      setForm(EMPTY_FORM);
      setCustomSpecialty('');
      setError(null);
      setDrawerOpen(true);
      onCloseExternalCreate();
    }
  }, [externalOpenCreate, onCloseExternalCreate]);

  const allSpecialties = useMemo(() => {
    const set = new Set<string>();
    barbers.forEach((b) => b.specialties.forEach((s) => set.add(s)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt'));
  }, [barbers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return barbers.filter((b) => {
      const matchesSpec =
        specialtyFilter === 'all' || b.specialties.includes(specialtyFilter);
      if (!matchesSpec) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.specialties.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [barbers, search, specialtyFilter]);

  const openCreate = () => {
    setEditingBarber(null);
    setForm(EMPTY_FORM);
    setCustomSpecialty('');
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (barber: Barber) => {
    setEditingBarber(barber);
    setForm({
      name: barber.name,
      email: barber.email,
      phone: barber.phone,
      bio: barber.bio || '',
      commissionRate: barber.commissionRate,
      specialties: [...barber.specialties],
      experienceLevel: barber.experienceLevel,
      avatarUrl: barber.avatarUrl || '',
      active: barber.active,
    });
    setCustomSpecialty('');
    setError(null);
    setDrawerOpen(true);
  };

  const toggleSpecialty = (spec: string) => {
    setForm((prev) => {
      const exists = prev.specialties.includes(spec);
      if (exists) {
        return { ...prev, specialties: prev.specialties.filter((s) => s !== spec) };
      }
      if (prev.specialties.length >= 12) return prev;
      return { ...prev, specialties: [...prev.specialties, spec] };
    });
  };

  const addCustomSpecialty = () => {
    const clean = customSpecialty.trim().slice(0, 60);
    if (clean.length < 2) return;
    if (!form.specialties.includes(clean) && form.specialties.length < 12) {
      setForm((prev) => ({ ...prev, specialties: [...prev.specialties, clean] }));
    }
    setCustomSpecialty('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.name.trim().length < 2) {
      setError('Informe o nome completo do profissional.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setError('Informe um e-mail válido para o profissional.');
      return;
    }
    if (form.phone.trim().length < 6) {
      setError('Informe um telefone válido.');
      return;
    }
    if (form.specialties.length === 0) {
      setError('Selecione ou adicione pelo menos uma especialidade técnica.');
      return;
    }

    setSaving(true);
    try {
      if (editingBarber) {
        await updateBarber(editingBarber.id, form);
      } else {
        await createBarber(form);
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar o profissional.');
    } finally {
      setSaving(false);
    }
  };

  if (!activeTenant) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Selecione ou crie uma barbearia no separador Barbearias para gerir profissionais e
        especialidades.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Profissionais & Especialidades
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gerencie os barbeiros de <span className="font-medium text-slate-900">{activeTenant.name}</span> e as especialidades técnicas de cada profissional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar nome ou especialidade..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 w-60"
            />
          </div>
          <select
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            aria-label="Filtrar por especialidade"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 cursor-pointer"
          >
            <option value="all">Todas as especialidades</option>
            {allSpecialties.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Barbers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {barbers.length === 0
                ? 'Nenhum profissional registado nesta unidade ainda.'
                : 'Nenhum profissional corresponde aos filtros atuais.'}
            </p>
            {barbers.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Profissional</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Profissional</th>
                  <th className="py-3 px-4">Especialidades</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4 text-right">Comissão</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((barber) => (
                  <tr key={barber.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-6 align-top">
                      <div className="flex items-start gap-3">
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
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">{barber.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {barber.experienceLevel}
                            {barber.bio ? ` · ${barber.bio}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top max-w-xs">
                      <p className="text-sm text-slate-800 leading-relaxed">
                        {barber.specialties.join(' · ')}
                      </p>
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap">
                      <p className="font-mono text-xs text-slate-900">{barber.phone}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{barber.email}</p>
                    </td>
                    <td className="py-4 px-4 align-top text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      {barber.commissionRate}%
                    </td>
                    <td className="py-4 px-4 align-top whitespace-nowrap text-xs font-medium">
                      <span className={barber.active ? 'text-emerald-700' : 'text-slate-400'}>
                        {barber.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="py-4 px-6 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(barber)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                          title="Editar profissional"
                          aria-label={`Editar ${barber.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteBarber(barber.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Remover profissional"
                          aria-label={`Remover ${barber.name}`}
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

      {/* Create / Edit Barber Drawer */}
      <ModalDrawer
        open={drawerOpen}
        title={editingBarber ? 'Editar Profissional' : 'Novo Profissional'}
        subtitle={`Unidade: ${activeTenant.name} (${activeTenant.tenantId})`}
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
              placeholder="Ex.: Ricardo Mendes"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">E-mail *</label>
              <input
                type="email"
                required
                maxLength={160}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="barbeiro@barbearia.pt"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Telefone *</label>
              <input
                type="tel"
                required
                maxLength={32}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+351 912 340 118"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Nível Técnico</label>
              <select
                value={form.experienceLevel}
                onChange={(e) =>
                  setForm({ ...form, experienceLevel: e.target.value as ExperienceLevel })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              >
                {EXPERIENCE_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Comissão (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={form.commissionRate}
                onChange={(e) =>
                  setForm({ ...form, commissionRate: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          {/* Interactive Specialties Selector */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-900">
                Especialidades do Profissional * ({form.specialties.length}/12)
              </label>
            </div>

            {form.specialties.length > 0 && (
              <div className="flex flex-wrap gap-1.5 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                {form.specialties.map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpecialty(spec)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 cursor-pointer"
                  >
                    <span>{spec}</span>
                    <X className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs text-slate-500">Sugestões rápidas:</p>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_SPECIALTIES.filter((s) => !form.specialties.includes(s)).map((spec) => (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => toggleSpecialty(spec)}
                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 hover:border-amber-600 hover:text-amber-800 transition-colors cursor-pointer"
                  >
                    + {spec}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={customSpecialty}
                onChange={(e) => setCustomSpecialty(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomSpecialty();
                  }
                }}
                placeholder="Adicionar especialidade personalizada..."
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
              <button
                type="button"
                onClick={addCustomSpecialty}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Adicionar
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Nota / Experiência (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={320}
              value={form.bio || ''}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              placeholder="Breve resumo da trajetória ou certificações..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-600"
            />
            <span>Profissional ativo para novas marcações</span>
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
              {saving ? 'A guardar...' : editingBarber ? 'Guardar Alterações' : 'Adicionar Profissional'}
            </button>
          </div>
        </form>
      </ModalDrawer>
    </div>
  );
}
