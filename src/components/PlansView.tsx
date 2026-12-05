import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { PlanInput, useApp } from '../context/AppContext';
import {
  ALL_PAYMENT_METHODS,
  BILLING_CYCLE_INFO,
  BillingCycle,
  formatCurrency,
  formatLimitLabel,
  getPlanCyclePriceCents,
  getPlanCycleSavingsPct,
  getPlanMonthlyEquivalentCents,
  PAYMENT_METHOD_INFO,
  PaymentMethod,
  SaasPlan,
} from '../types/barber';
import { ModalDrawer } from './ModalDrawer';

interface PlansViewProps {
  externalOpenCreate: boolean;
  onCloseExternalCreate: () => void;
  onPreviewLanding: () => void;
}

interface PlanFormState {
  name: string;
  targetAudience: string;
  description: string;
  monthlyEuros: string;
  quarterlyEuros: string;
  annualEuros: string;
  unlimitedAppointments: boolean;
  maxAppointmentsPerMonth: number;
  unlimitedStaff: boolean;
  maxStaff: number;
  paymentMethods: PaymentMethod[];
  features: string[];
  highlighted: boolean;
  active: boolean;
  sortOrder: number;
}

const DEFAULT_FORM: PlanFormState = {
  name: '',
  targetAudience: '',
  description: '',
  monthlyEuros: '39.00',
  quarterlyEuros: '105.00',
  annualEuros: '390.00',
  unlimitedAppointments: false,
  maxAppointmentsPerMonth: 500,
  unlimitedStaff: false,
  maxStaff: 5,
  paymentMethods: ['stripe', 'paypal', 'eupago'],
  features: [
    'Isolamento por Tenant ID dedicado',
    'Gestão de especialidades por profissional',
    'Relatórios de receita e comissões em €',
  ],
  highlighted: false,
  active: true,
  sortOrder: 4,
};

const QUICK_FEATURE_SUGGESTIONS = [
  'Agenda por barbeiro com deteção de conflitos',
  'Base de clientes com histórico completo',
  'Lembretes automáticos por e-mail',
  'Gestão multi-unidade no mesmo painel',
  'Relatórios de comissões e faturação diária',
  'Suporte prioritário dedicado',
];

function parseEurosToCents(val: string): number {
  const num = Number(val.replace(',', '.'));
  if (Number.isNaN(num) || num < 0) return -1;
  return Math.round(num * 100);
}

export function PlansView({
  externalOpenCreate,
  onCloseExternalCreate,
  onPreviewLanding,
}: PlansViewProps) {
  const {
    user,
    plans,
    seedingSample,
    seedDefaultPlansForFirebase,
    createPlan,
    updatePlan,
    deletePlan,
  } = useApp();

  const [previewCycle, setPreviewCycle] = useState<BillingCycle>('monthly');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<SaasPlan | null>(null);
  const [form, setForm] = useState<PlanFormState>(DEFAULT_FORM);
  const [newFeatureText, setNewFeatureText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...DEFAULT_FORM, sortOrder: plans.length + 1 });
    setNewFeatureText('');
    setError(null);
    setDrawerOpen(true);
  };

  useEffect(() => {
    if (externalOpenCreate) {
      openCreate();
      onCloseExternalCreate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalOpenCreate]);

  const openEdit = (plan: SaasPlan) => {
    setEditing(plan);
    setForm({
      name: plan.name,
      targetAudience: plan.targetAudience,
      description: plan.description || '',
      monthlyEuros: (plan.priceMonthlyCents / 100).toFixed(2),
      quarterlyEuros: (plan.priceQuarterlyCents / 100).toFixed(2),
      annualEuros: (plan.priceAnnualCents / 100).toFixed(2),
      unlimitedAppointments: plan.maxAppointmentsPerMonth <= 0,
      maxAppointmentsPerMonth: plan.maxAppointmentsPerMonth > 0 ? plan.maxAppointmentsPerMonth : 500,
      unlimitedStaff: plan.maxStaff <= 0,
      maxStaff: plan.maxStaff > 0 ? plan.maxStaff : 5,
      paymentMethods: [...plan.paymentMethods],
      features: [...plan.features],
      highlighted: plan.highlighted,
      active: plan.active,
      sortOrder: plan.sortOrder,
    });
    setNewFeatureText('');
    setError(null);
    setDrawerOpen(true);
  };

  const togglePaymentMethod = (method: PaymentMethod) => {
    setForm((prev) => {
      const exists = prev.paymentMethods.includes(method);
      if (exists) {
        return { ...prev, paymentMethods: prev.paymentMethods.filter((m) => m !== method) };
      }
      return { ...prev, paymentMethods: [...prev.paymentMethods, method] };
    });
  };

  const addFeature = (text?: string) => {
    const clean = (text ?? newFeatureText).trim().slice(0, 140);
    if (clean.length < 2) return;
    if (!form.features.includes(clean) && form.features.length < 12) {
      setForm((prev) => ({ ...prev, features: [...prev.features, clean] }));
    }
    if (!text) setNewFeatureText('');
  };

  const removeFeature = (feat: string) => {
    setForm((prev) => ({ ...prev, features: prev.features.filter((f) => f !== feat) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const mCents = parseEurosToCents(form.monthlyEuros);
    const qCents = parseEurosToCents(form.quarterlyEuros);
    const aCents = parseEurosToCents(form.annualEuros);

    if (form.name.trim().length < 2) {
      setError('Informe o nome do plano (mínimo 2 caracteres).');
      return;
    }
    if (form.targetAudience.trim().length < 2) {
      setError('Informe o público-alvo do plano (ex.: Para barbearias independentes).');
      return;
    }
    if (mCents < 0 || qCents < 0 || aCents < 0) {
      setError('Informe valores válidos em Euros para Mensal, Trimestral e Anual.');
      return;
    }
    if (form.paymentMethods.length === 0) {
      setError('Selecione pelo menos um método de pagamento (Stripe, PayPal ou EuPago).');
      return;
    }
    if (form.features.length === 0) {
      setError('Adicione pelo menos uma funcionalidade (feature) ao plano.');
      return;
    }

    const payload: PlanInput = {
      name: form.name.trim(),
      targetAudience: form.targetAudience.trim(),
      description: form.description.trim(),
      priceMonthlyCents: mCents,
      priceQuarterlyCents: qCents,
      priceAnnualCents: aCents,
      maxAppointmentsPerMonth: form.unlimitedAppointments
        ? 0
        : Math.max(1, Math.round(Number(form.maxAppointmentsPerMonth) || 100)),
      maxStaff: form.unlimitedStaff ? 0 : Math.max(1, Math.round(Number(form.maxStaff) || 1)),
      paymentMethods: form.paymentMethods,
      features: form.features,
      highlighted: form.highlighted,
      active: form.active,
      sortOrder: Math.max(1, Math.round(Number(form.sortOrder) || 1)),
    };

    setSaving(true);
    try {
      if (editing) {
        await updatePlan(editing.planId, payload);
      } else {
        await createPlan(payload);
      }
      setDrawerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao guardar plano SaaS.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Planos SaaS & Faturação em Euros (€)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Todos os planos publicados aqui são apresentados automaticamente na Landing Page de
            vendas com ciclos Mensal, Trimestral e Anual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['monthly', 'quarterly', 'annual'] as const).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setPreviewCycle(cycle)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  previewCycle === cycle
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {BILLING_CYCLE_INFO[cycle].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onPreviewLanding}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 text-amber-600" />
            <span>Ver Landing Page</span>
          </button>
        </div>
      </div>

      {/* Plans Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {plans.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <p className="text-sm text-slate-600">
              Nenhum plano SaaS cadastrado ainda. Crie planos para exibi-los na Landing Page de
              vendas.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Criar Primeiro Plano</span>
              </button>
              {user?.mode === 'firebase' && (
                <button
                  type="button"
                  onClick={() => void seedDefaultPlansForFirebase()}
                  disabled={seedingSample}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                >
                  {seedingSample ? 'A carregar planos...' : 'Carregar 3 Planos Padrão (€)'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-6">Plano & Público-alvo</th>
                  <th className="py-3 px-4 text-right">
                    Valor ({BILLING_CYCLE_INFO[previewCycle].label})
                  </th>
                  <th className="py-3 px-4">Quotas (Agendamentos · Equipa)</th>
                  <th className="py-3 px-4">Pagamentos</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-6 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {plans.map((plan) => {
                  const cycleCents = getPlanCyclePriceCents(plan, previewCycle);
                  const equivMonthly = getPlanMonthlyEquivalentCents(plan, previewCycle);
                  const savings = getPlanCycleSavingsPct(plan, previewCycle);
                  return (
                    <tr
                      key={plan.planId}
                      className={
                        plan.highlighted ? 'bg-amber-50/35 hover:bg-amber-50/60' : 'hover:bg-slate-50/70'
                      }
                    >
                      <td className="py-4 px-6 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{plan.name}</span>
                          {plan.highlighted && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                              <Star className="w-3 h-3 fill-amber-600 text-amber-600" />
                              <span>Destaque</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{plan.targetAudience}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {plan.features.length} funcionalidades configuradas
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                        <p className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatCurrency(cycleCents)}
                          <span className="text-xs font-normal text-slate-500">
                            {BILLING_CYCLE_INFO[previewCycle].suffix}
                          </span>
                        </p>
                        {previewCycle !== 'monthly' && (
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {formatCurrency(equivMonthly)}/mês
                            {savings > 0 ? ` · -${savings}%` : ''}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4 align-top text-xs text-slate-700 space-y-1">
                        <p className="font-mono tabular-nums">
                          {formatLimitLabel(plan.maxAppointmentsPerMonth, 'agendamentos/mês')}
                        </p>
                        <p className="font-mono tabular-nums text-slate-500">
                          {formatLimitLabel(plan.maxStaff, 'colaboradores')}
                        </p>
                      </td>
                      <td className="py-4 px-4 align-top text-xs text-slate-700 whitespace-nowrap">
                        {plan.paymentMethods.map((m) => PAYMENT_METHOD_INFO[m].label).join(' · ')}
                      </td>
                      <td className="py-4 px-4 align-top whitespace-nowrap text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => void updatePlan(plan.planId, { active: !plan.active })}
                          className={`underline underline-offset-4 cursor-pointer ${
                            plan.active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {plan.active ? 'Publicado' : 'Rascunho'}
                        </button>
                      </td>
                      <td className="py-4 px-6 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(plan)}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                            aria-label={`Editar plano ${plan.name}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePlan(plan.planId)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label={`Remover plano ${plan.name}`}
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

      {/* Configured Payment Gateways Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Métodos de Pagamento Disponíveis na Plataforma
            </h2>
            <p className="text-xs text-slate-500">
              Credenciais configuráveis no ficheiro <span className="font-mono">.env</span> e
              ativáveis por plano SaaS
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-t border-slate-200 pt-4">
          {ALL_PAYMENT_METHODS.map((gateway, idx) => (
            <div
              key={gateway}
              className={`${idx > 0 ? 'pt-4 md:pt-0 md:pl-6' : ''} ${
                idx < 2 ? 'pb-4 md:pb-0 md:pr-6' : ''
              } space-y-1`}
            >
              <p className="text-sm font-semibold text-slate-900">
                {PAYMENT_METHOD_INFO[gateway].label}
              </p>
              <p className="text-xs text-slate-600">{PAYMENT_METHOD_INFO[gateway].subtitle}</p>
              <p className="text-xs text-slate-500">{PAYMENT_METHOD_INFO[gateway].methods}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Create / Edit Plan Drawer */}
      <ModalDrawer
        open={drawerOpen}
        title={editing ? `Editar Plano — ${editing.name}` : 'Criar Novo Plano SaaS'}
        subtitle="Os planos publicados aparecem imediatamente na Landing Page de vendas."
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Nome do Plano *</label>
              <input
                type="text"
                required
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: Profissional"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Ordem</label>
              <input
                type="number"
                min={1}
                max={999}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Público-alvo *</label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.targetAudience}
              onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
              placeholder="Ex.: Para equipas em crescimento"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-slate-700">Descrição Curta</label>
            <textarea
              rows={2}
              maxLength={320}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Resumo do valor entregue por este plano..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
            />
          </div>

          {/* Euro Prices per Cycle */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-900">
              Valores em Euros (€) por Periodicidade *
            </p>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Mensal (€)</label>
                <input
                  type="text"
                  required
                  value={form.monthlyEuros}
                  onChange={(e) => setForm({ ...form, monthlyEuros: e.target.value })}
                  placeholder="29.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Trimestral (€)</label>
                <input
                  type="text"
                  required
                  value={form.quarterlyEuros}
                  onChange={(e) => setForm({ ...form, quarterlyEuros: e.target.value })}
                  placeholder="79.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Anual (€)</label>
                <input
                  type="text"
                  required
                  value={form.annualEuros}
                  onChange={(e) => setForm({ ...form, annualEuros: e.target.value })}
                  placeholder="290.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
              </div>
            </div>
          </div>

          {/* Quotas: Appointments & Staff */}
          <div className="pt-2 border-t border-slate-200 space-y-4">
            <p className="text-xs font-semibold text-slate-900">
              Limites Operacionais do Plano
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Agendamentos / Mês
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  disabled={form.unlimitedAppointments}
                  value={form.maxAppointmentsPerMonth}
                  onChange={(e) =>
                    setForm({ ...form, maxAppointmentsPerMonth: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.unlimitedAppointments}
                    onChange={(e) =>
                      setForm({ ...form, unlimitedAppointments: e.target.checked })
                    }
                    className="rounded border-slate-300 text-amber-600"
                  />
                  <span>Agendamentos ilimitados</span>
                </label>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Quantidade de Colaboradores
                </label>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  disabled={form.unlimitedStaff}
                  value={form.maxStaff}
                  onChange={(e) => setForm({ ...form, maxStaff: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                />
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.unlimitedStaff}
                    onChange={(e) => setForm({ ...form, unlimitedStaff: e.target.checked })}
                    className="rounded border-slate-300 text-amber-600"
                  />
                  <span>Colaboradores ilimitados</span>
                </label>
              </div>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <p className="text-xs font-semibold text-slate-900">
              Métodos de Pagamento Aceites *
            </p>
            <div className="grid grid-cols-1 gap-2">
              {ALL_PAYMENT_METHODS.map((gateway) => {
                const selected = form.paymentMethods.includes(gateway);
                return (
                  <button
                    key={gateway}
                    type="button"
                    onClick={() => togglePaymentMethod(gateway)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-amber-600 bg-amber-50/60 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {PAYMENT_METHOD_INFO[gateway].label}
                      </p>
                      <p className="text-xs text-slate-500">
                        {PAYMENT_METHOD_INFO[gateway].methods}
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-amber-600 border-amber-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Features Builder */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-slate-900">
              Features do Plano * ({form.features.length}/12)
            </p>

            {form.features.length > 0 && (
              <ul className="divide-y divide-slate-200 border border-slate-200 rounded-lg bg-slate-50/70">
                {form.features.map((feat) => (
                  <li
                    key={feat}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs text-slate-800"
                  >
                    <span>{feat}</span>
                    <button
                      type="button"
                      onClick={() => removeFeature(feat)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                      aria-label={`Remover ${feat}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={140}
                value={newFeatureText}
                onChange={(e) => setNewFeatureText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFeature();
                  }
                }}
                placeholder="Adicionar nova funcionalidade..."
                className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
              />
              <button
                type="button"
                onClick={() => addFeature()}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Adicionar
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {QUICK_FEATURE_SUGGESTIONS.filter((s) => !form.features.includes(s)).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => addFeature(sug)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] text-slate-600 hover:border-amber-600 hover:text-amber-800 cursor-pointer"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Visibility Toggles */}
          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.highlighted}
                onChange={(e) => setForm({ ...form, highlighted: e.target.checked })}
                className="rounded border-slate-300 text-amber-600"
              />
              <span>Destacar como plano recomendado na Landing Page</span>
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="rounded border-slate-300 text-amber-600"
              />
              <span>Publicado e visível na página de vendas</span>
            </label>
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
              {saving ? 'A guardar...' : editing ? 'Guardar Alterações' : 'Publicar Plano'}
            </button>
          </div>
        </form>
      </ModalDrawer>
    </div>
  );
}
