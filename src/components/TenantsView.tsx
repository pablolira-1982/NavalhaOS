import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Search } from 'lucide-react';
import { useApp, TenantInput } from '../context/AppContext';
import { isSafeId, isValidEmail } from '../lib/firebase';
import { formatFullAddress, slugifyTenantId, Tenant } from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface TenantsViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
}

const EMPTY_FORM: TenantInput = {
  tenantId: '',
  name: '',
  addressStreet: '',
  addressComplement: '',
  addressCity: '',
  addressPostalCode: '',
  addressCountry: 'Portugal',
  phone: '',
  email: '',
  status: 'active',
};

export function TenantsView({
  externalOpenCreate,
  onCloseExternalCreate,
}: TenantsViewProps) {
  const { tenants, activeTenantId, selectTenant, createTenant, updateTenant } = useApp();
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [form, setForm] = useState<TenantInput>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (externalOpenCreate) {
      setEditingTenant(null);
      setForm(EMPTY_FORM);
      setError(null);
      setDrawerOpen(true);
      onCloseExternalCreate();
    }
  }, [externalOpenCreate, onCloseExternalCreate]);

  const openCreate = () => {
    setEditingTenant(null);
    setForm(EMPTY_FORM);
    setError(null);
    setDrawerOpen(true);
  };

  const openEdit = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setForm({
      tenantId: tenant.tenantId,
      name: tenant.name,
      addressStreet: tenant.addressStreet,
      addressComplement: tenant.addressComplement || '',
      addressCity: tenant.addressCity,
      addressPostalCode: tenant.addressPostalCode,
      addressCountry: tenant.addressCountry,
      phone: tenant.phone,
      email: tenant.email,
      status: tenant.status,
    });
    setError(null);
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.name.trim().length < 2) {
      setError('Informe o nome da barbearia (mínimo 2 caracteres).');
      return;
    }
    if (form.addressStreet.trim().length < 3 || form.addressCity.trim().length < 2 || form.addressPostalCode.trim().length < 3) {
      setError('Preencha a morada completa: rua e número, código postal e cidade.');
      return;
    }
    if (form.phone.trim().length < 6) {
      setError('Informe um telefone válido.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }
    if (!editingTenant && form.tenantId.trim() && !isSafeId(form.tenantId.trim())) {
      setError('O Tenant ID deve conter apenas letras, números, hífen (-) ou underscore (_).');
      return;
    }

    setSaving(true);
    try {
      if (editingTenant) {
        await updateTenant(editingTenant.tenantId, form);
      } else {
        await createTenant({
          ...form,
          tenantId: form.tenantId.trim() || slugifyTenantId(form.name),
        });
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar barbearia.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = tenants.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.tenantId.toLowerCase().includes(q) ||
      t.addressCity.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Barbearias & Gestão de Tenants
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Cada barbearia opera sob um Tenant ID exclusivo com morada completa, contactos e equipa
            isolados.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar nome, cidade ou Tenant ID..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600 w-64"
            />
          </div>
        </div>
      </div>

      {/* Tenants Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {tenants.length === 0
                ? 'Nenhuma barbearia cadastrada ainda.'
                : 'Nenhuma barbearia corresponde à pesquisa.'}
            </p>
            {tenants.length === 0 && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Nova Barbearia</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Barbearia & Tenant ID</th>
                  <th className="py-3 px-4">Morada Completa</th>
                  <th className="py-3 px-4">Contacto</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((t) => {
                  const isCurrent = t.tenantId === activeTenantId;
                  return (
                    <tr
                      key={t.tenantId}
                      className={isCurrent ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-4 px-6 align-top">
                        <p className="font-semibold text-slate-900">{t.name}</p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">{t.tenantId}</p>
                      </td>
                      <td className="py-4 px-4 align-top text-slate-700 max-w-xs leading-relaxed">
                        {formatFullAddress(t)}
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap">
                        <p className="font-mono text-xs text-slate-900">{t.phone}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{t.email}</p>
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            t.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                          }
                        >
                          {t.status === 'active' ? 'Ativa' : 'Inativa'}
                        </span>
                      </td>
                      <td className="py-4 px-6 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-800">
                              <Check className="w-3.5 h-3.5" />
                              <span>Em uso</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => selectTenant(t.tenantId)}
                              className="text-xs font-medium text-slate-700 hover:text-amber-700 underline underline-offset-4 cursor-pointer"
                            >
                              Selecionar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            title="Editar barbearia"
                            aria-label={`Editar ${t.name}`}
                          >
                            <Pencil className="w-4 h-4" />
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

      {/* Create / Edit Barbershop Drawer */}
      <ModalDrawer
        open={drawerOpen}
        title={editingTenant ? 'Editar Barbearia' : 'Cadastrar Nova Barbearia'}
        subtitle={
          editingTenant
            ? `Tenant ID imutável: ${editingTenant.tenantId}`
            : 'Os dados operacionais desta unidade serão isolados pelo Tenant ID.'
        }
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">
              Nome da Barbearia *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex.: Atelier Navalha — Avenida"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          {!editingTenant && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Tenant ID (opcional — gerado automaticamente se vazio)
              </label>
              <input
                type="text"
                maxLength={64}
                value={form.tenantId}
                onChange={(e) => setForm({ ...form, tenantId: e.target.value })}
                placeholder="Ex.: tn_barbearia_lisboa"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 space-y-4">
            <p className="text-xs font-semibold text-slate-900">Morada Completa</p>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Rua e Número *</label>
              <input
                type="text"
                required
                maxLength={160}
                value={form.addressStreet}
                onChange={(e) => setForm({ ...form, addressStreet: e.target.value })}
                placeholder="Ex.: Rua Garrett, 84"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Complemento / Bairro / Andar
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.addressComplement || ''}
                onChange={(e) => setForm({ ...form, addressComplement: e.target.value })}
                placeholder="Ex.: 1.º Esquerdo, Chiado"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Código Postal *</label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={form.addressPostalCode}
                  onChange={(e) => setForm({ ...form, addressPostalCode: e.target.value })}
                  placeholder="1200-204"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Cidade *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={form.addressCity}
                  onChange={(e) => setForm({ ...form, addressCity: e.target.value })}
                  placeholder="Lisboa"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">País *</label>
              <input
                type="text"
                required
                maxLength={60}
                value={form.addressCountry}
                onChange={(e) => setForm({ ...form, addressCountry: e.target.value })}
                placeholder="Portugal"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-4">
            <p className="text-xs font-semibold text-slate-900">Contactos & Estado</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">Telefone *</label>
                <input
                  type="tel"
                  required
                  maxLength={32}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+351 213 460 892"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">E-mail *</label>
                <input
                  type="email"
                  required
                  maxLength={160}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="contato@barbearia.pt"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Estado da Unidade</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as 'active' | 'inactive' })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              >
                <option value="active">Ativa</option>
                <option value="inactive">Inativa</option>
              </select>
            </div>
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
              {saving ? 'A guardar...' : editingTenant ? 'Guardar Alterações' : 'Criar Barbearia'}
            </button>
          </div>
        </form>
      </ModalDrawer>
    </div>
  );
}
