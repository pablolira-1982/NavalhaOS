import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Scissors,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ADMIN_EMAIL, LOGIN_HERO_IMAGE } from '../data/demoSeed';
import { isValidEmail } from '../lib/firebase';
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

interface LandingPageProps {
  onOpenLogin: () => void;
  onOpenDashboard: () => void;
}

export function LandingPage({ onOpenLogin, onOpenDashboard }: LandingPageProps) {
  const { user, publishedPlans, loginAsDemoAdmin, notify } = useApp();
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [imgError, setImgError] = useState(false);

  // Interactive Checkout / Plan Subscription Drawer state
  const [selectedPlan, setSelectedPlan] = useState<SaasPlan | null>(null);
  const [checkoutCycle, setCheckoutCycle] = useState<BillingCycle>('annual');
  const [checkoutGateway, setCheckoutGateway] = useState<PaymentMethod>('stripe');
  const [shopName, setShopName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutDone, setCheckoutDone] = useState(false);

  const openCheckout = (plan: SaasPlan) => {
    setSelectedPlan(plan);
    setCheckoutCycle(cycle);
    setCheckoutGateway(plan.paymentMethods[0] || 'stripe');
    setShopName('');
    setContactEmail(user?.email || '');
    setContactPhone('');
    setCheckoutError(null);
    setCheckoutDone(false);
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    if (shopName.trim().length < 2) {
      setCheckoutError('Informe o nome da sua barbearia.');
      return;
    }
    if (!isValidEmail(contactEmail)) {
      setCheckoutError('Informe um e-mail válido para ativação da subscrição.');
      return;
    }
    if (contactPhone.trim().length < 6) {
      setCheckoutError('Informe um telefone de contacto.');
      return;
    }
    setCheckoutDone(true);
    notify(
      'success',
      `Pré-subscrição do plano ${selectedPlan?.name} preparada via ${PAYMENT_METHOD_INFO[checkoutGateway].label}.`
    );
  };

  const handleEnterDemo = () => {
    if (!user) {
      loginAsDemoAdmin();
    }
    onOpenDashboard();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Exactly 3 zones (Wordmark — 4 Nav Links — 1 Primary Action) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#topo"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Scissors className="w-4 h-4 text-amber-600" />
            <span>NavalhaOS</span>
          </a>

          <nav
            aria-label="Navegação da página"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#funcionalidades"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Funcionalidades
            </a>
            <a
              href="#planos"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Planos
            </a>
            <a
              href="#pagamentos"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Pagamentos
            </a>
            <a
              href="#demonstracao"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Demonstração
            </a>
          </nav>

          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Voltar ao Painel
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Entrar no Painel
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section: Proposition + Architectural Visual */}
      <section id="topo" className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
              <p className="text-xs font-medium text-amber-700">
                Plataforma SaaS Multi-Tenant · Barbearias & Redes em Portugal e Europa
              </p>
              <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] font-semibold leading-[1.1] tracking-tight text-slate-900">
                Gestão multi-tenant construída para barbearias que crescem com precisão.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Centralize moradas completas, especialidades técnicas de cada barbeiro, agenda sem
                sobreposições, histórico de clientes e faturação em Euros com isolamento real por{' '}
                <span className="font-mono text-sm text-slate-900">tenant_id</span>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#planos"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors whitespace-nowrap"
                >
                  <span>Ver Planos em Euros</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={handleEnterDemo}
                  className="px-5 py-3 rounded-lg border border-slate-200 bg-white text-slate-900 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Testar Painel Demo ({DEMO_ADMIN_EMAIL})
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[340px] lg:min-h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!imgError ? (
                  <img
                    src={LOGIN_HERO_IMAGE}
                    alt="Interior minimalista de barbearia moderna em ardósia e madeira clara"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
                    <Scissors className="w-8 h-8 text-amber-600 mb-3" />
                    <p className="text-sm font-medium text-slate-800">NavalhaOS Studio</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Proof & Capability Strip below the Hero Split */}
          <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-1">
              <p className="font-mono text-sm font-semibold text-slate-900">Tenant ID isolado</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cada unidade opera em contexto segregado com troca instantânea no painel admin.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-sm font-semibold text-slate-900">Especialidades</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Mapeamento estruturado das competências e comissões de cada profissional.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-sm font-semibold text-slate-900">
                Stripe · PayPal · EuPago
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cobrança recorrente em Euros com Cartão, PayPal, MB WAY e Multibanco.
              </p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-sm font-semibold text-slate-900">Firebase OAuth 2.0</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Autenticação segura com Google e esquema PostgreSQL pronto para produção.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities: Asymmetric Editorial Bento */}
      <section id="funcionalidades" className="max-w-7xl mx-auto px-6 py-20 space-y-12">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-amber-700">Arquitetura Operacional</p>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            Cada detalhe da operação diária ligado a métricas reais.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sem folhas de cálculo dispersas: barbearias, profissionais, serviços, marcações e
            clientes funcionam num único fluxo auditável por unidade.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 space-y-3">
            <p className="text-xs font-mono text-amber-700">01. Multi-Tenant Estruturado</p>
            <h3 className="text-xl font-semibold text-slate-900">
              Registo completo de unidades e alternância instantânea
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Cadastre nome comercial, morada completa (rua, complemento, código postal, cidade e
              país), telefone e e-mail. Alterne entre unidades no painel administrativo sem misturar
              agendas, equipas ou faturação.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 space-y-3">
            <p className="text-xs font-mono text-amber-700">02. Equipa & Especialidades</p>
            <h3 className="text-xl font-semibold text-slate-900">
              Competências técnicas por profissional
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Associe degradê navalhado, barboterapia, tesoura clássica ou especialidades
              personalizadas a cada barbeiro, juntamente com o nível de senioridade e percentagem de
              comissão.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-8 space-y-3">
            <p className="text-xs font-mono text-amber-700">03. Agenda & Clientes</p>
            <h3 className="text-xl font-semibold text-slate-900">
              Marcações sem conflitos e ficha histórica
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Bloqueio automático de horários sobrepostos por profissional, transição de estado num
              clique e histórico completo de serviços e preferências de cada cliente.
            </p>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-8 space-y-3">
            <p className="text-xs font-mono text-amber-700">04. Receita & Planos Dinâmicos</p>
            <h3 className="text-xl font-semibold text-slate-900">
              Relatórios financeiros e gestão de subscrições SaaS
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Acompanhe receita concluída, ticket médio e comissões por barbeiro. Crie ou ajuste
              planos SaaS em Euros no painel administrativo e publique-os diretamente nesta página.
            </p>
          </div>
        </div>
      </section>

      {/* Dynamic SaaS Pricing Section */}
      <section id="planos" className="bg-white border-t border-b border-slate-200 py-20">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-medium text-amber-700">Planos & Preços em Euros (€)</p>
              <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
                Escolha o plano certo para o ritmo da sua barbearia.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Preços transparentes em Euros sem taxas ocultas. Todos os planos abaixo são
                sincronizados diretamente a partir do módulo Planos SaaS do painel administrativo.
              </p>
            </div>

            {/* Interactive Billing Cycle Segmented Control */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
              {(['monthly', 'quarterly', 'annual'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    cycle === c
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {BILLING_CYCLE_INFO[c].label}
                  {c === 'annual' ? ' (Melhor valor)' : ''}
                </button>
              ))}
            </div>
          </div>

          {publishedPlans.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-12 text-center space-y-3 bg-slate-50">
              <p className="text-sm text-slate-700 font-medium">
                Nenhum plano publicado de momento.
              </p>
              <p className="text-xs text-slate-500">
                Aceda ao painel administrativo em Planos SaaS para criar e publicar planos
                dinamicamente nesta página.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {publishedPlans.map((plan) => {
                const cyclePrice = getPlanCyclePriceCents(plan, cycle);
                const monthlyEquiv = getPlanMonthlyEquivalentCents(plan, cycle);
                const savings = getPlanCycleSavingsPct(plan, cycle);

                return (
                  <article
                    key={plan.planId}
                    className={`flex flex-col rounded-xl p-7 border bg-white ${
                      plan.highlighted
                        ? 'border-amber-600 ring-1 ring-amber-600/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-2 pb-6 border-b border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
                        {plan.highlighted && (
                          <span className="text-xs font-medium text-amber-700 whitespace-nowrap">
                            Recomendado
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-slate-500">{plan.targetAudience}</p>
                      {plan.description && (
                        <p className="text-sm text-slate-600 leading-relaxed pt-1">
                          {plan.description}
                        </p>
                      )}
                    </div>

                    {/* Euro Price Block */}
                    <div className="py-6 border-b border-slate-200 space-y-1.5">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-semibold font-mono tabular-nums tracking-tight text-slate-900">
                          {formatCurrency(cyclePrice)}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                          {BILLING_CYCLE_INFO[cycle].suffix}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {cycle === 'monthly'
                          ? `Trimestral ${formatCurrency(plan.priceQuarterlyCents)} · Anual ${formatCurrency(plan.priceAnnualCents)}`
                          : `Equivale a ${formatCurrency(monthlyEquiv)}/mês${
                              savings > 0 ? ` · Poupa ${savings}%` : ''
                            }`}
                      </p>
                    </div>

                    {/* Concrete Limits Matrix */}
                    <dl className="py-5 border-b border-slate-200 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Agendamentos</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-900 text-right">
                          {formatLimitLabel(plan.maxAppointmentsPerMonth, 'agendamentos/mês')}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Colaboradores</dt>
                        <dd className="font-mono tabular-nums font-medium text-slate-900 text-right">
                          {formatLimitLabel(plan.maxStaff, 'colaboradores')}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-500">Pagamentos</dt>
                        <dd className="font-medium text-slate-900 text-right">
                          {plan.paymentMethods
                            .map((m) => PAYMENT_METHOD_INFO[m].label)
                            .join(' · ')}
                        </dd>
                      </div>
                    </dl>

                    {/* Features Checklist */}
                    <ul className="py-6 space-y-2.5 flex-1">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <Check className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <span className="leading-snug">{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      onClick={() => openCheckout(plan)}
                      className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        plan.highlighted
                          ? 'bg-amber-600 text-white hover:bg-amber-700'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      Escolher {plan.name}
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Payment Methods Section */}
      <section id="pagamentos" className="max-w-7xl mx-auto px-6 py-20 space-y-10">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-medium text-amber-700">Pagamentos Europeus e Locais</p>
          <h2 className="text-3xl font-semibold tracking-tight text-slate-900">
            Subscrições em Euros via Stripe, PayPal e EuPago.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Configure quais gateways ficam ativos em cada plano do seu SaaS. Receba com cartões
            internacionais, contas PayPal ou métodos portugueses imediatos como MB WAY e Referência
            Multibanco.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ALL_PAYMENT_METHODS.map((gateway, idx) => (
            <div
              key={gateway}
              className="bg-white border border-slate-200 rounded-xl p-7 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-slate-400">0{idx + 1}.</span>
                <CreditCard className="w-4 h-4 text-amber-600" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900">
                {PAYMENT_METHOD_INFO[gateway].label}
              </h3>
              <p className="text-sm text-slate-600">{PAYMENT_METHOD_INFO[gateway].subtitle}</p>
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                {PAYMENT_METHOD_INFO[gateway].methods}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Demo & Conversion Banner */}
      <section id="demonstracao" className="max-w-7xl mx-auto px-6 pb-20">
        <div className="bg-slate-900 text-white rounded-xl p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl space-y-3">
            <p className="text-xs font-medium text-amber-300">Ambiente Administrativo Pronto</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Teste o painel completo com a conta {DEMO_ADMIN_EMAIL}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Adicione novos planos SaaS em Euros, edite quotas de agendamentos e colaboradores, e
              volte a esta página para ver as alterações refletidas em tempo real.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleEnterDemo}
              className="px-5 py-3 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              Abrir Painel Demo
            </button>
            <button
              type="button"
              onClick={user ? onOpenDashboard : onOpenLogin}
              className="px-5 py-3 rounded-lg border border-white/20 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              Entrar com Google OAuth 2.0
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 text-slate-900 font-display font-semibold">
            <Scissors className="w-3.5 h-3.5 text-amber-600" />
            <span>NavalhaOS</span>
          </div>
          <p>Plataforma SaaS Multi-Tenant de Barbearias · Faturação em Euros (€)</p>
          <div className="flex items-center gap-5">
            <a href="#planos" className="hover:text-slate-900">
              Planos
            </a>
            <button
              type="button"
              onClick={user ? onOpenDashboard : onOpenLogin}
              className="hover:text-slate-900 cursor-pointer"
            >
              Painel Administrativo
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive Subscription / Checkout Drawer */}
      <ModalDrawer
        open={Boolean(selectedPlan)}
        title={selectedPlan ? `Subscrever Plano ${selectedPlan.name}` : 'Subscrever Plano'}
        subtitle="Selecione a periodicidade em Euros e o método de pagamento preferido."
        onClose={() => setSelectedPlan(null)}
      >
        {selectedPlan && (
          <div className="space-y-6">
            {checkoutDone ? (
              <div className="space-y-5 py-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-slate-900">
                    Pedido de subscrição registado
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    A barbearia <span className="font-medium text-slate-900">{shopName}</span>{' '}
                    selecionou o plano <span className="font-medium text-slate-900">{selectedPlan.name}</span>{' '}
                    ({BILLING_CYCLE_INFO[checkoutCycle].label} —{' '}
                    <span className="font-mono">
                      {formatCurrency(getPlanCyclePriceCents(selectedPlan, checkoutCycle))}
                    </span>
                    ) via <span className="font-medium">{PAYMENT_METHOD_INFO[checkoutGateway].label}</span>.
                  </p>
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                  <p className="font-medium text-slate-900">Próximo passo</p>
                  <p>
                    Inicie sessão com Google OAuth 2.0 ou entre no painel Demo para configurar a
                    morada completa da unidade e a sua equipa de barbeiros.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(null);
                      if (user) {
                        onOpenDashboard();
                      } else {
                        onOpenLogin();
                      }
                    }}
                    className="px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 cursor-pointer"
                  >
                    {user ? 'Ir para o Painel' : 'Aceder ao Painel'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(null)}
                    className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCheckoutSubmit} className="space-y-5">
                {checkoutError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {checkoutError}
                  </div>
                )}

                {/* Cycle Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-900">
                    Periodicidade em Euros (€)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['monthly', 'quarterly', 'annual'] as const).map((c) => {
                      const price = getPlanCyclePriceCents(selectedPlan, c);
                      const activeBtn = checkoutCycle === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCheckoutCycle(c)}
                          className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            activeBtn
                              ? 'border-amber-600 bg-amber-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <p className="text-xs font-medium text-slate-700">
                            {BILLING_CYCLE_INFO[c].label}
                          </p>
                          <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                            {formatCurrency(price)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-900">
                    Método de Pagamento
                  </label>
                  <div className="space-y-2">
                    {selectedPlan.paymentMethods.map((method) => {
                      const activeMethod = checkoutGateway === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setCheckoutGateway(method)}
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between transition-colors cursor-pointer ${
                            activeMethod
                              ? 'border-amber-600 bg-amber-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {PAYMENT_METHOD_INFO[method].label}
                            </p>
                            <p className="text-xs text-slate-500">
                              {PAYMENT_METHOD_INFO[method].methods}
                            </p>
                          </div>
                          <span
                            className={`w-4 h-4 rounded-full border ${
                              activeMethod
                                ? 'border-4 border-amber-600 bg-white'
                                : 'border-slate-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Barbershop Info */}
                <div className="pt-2 border-t border-slate-200 space-y-3">
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Nome da Barbearia *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Ex.: Barbearia Central"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">E-mail *</label>
                      <input
                        type="email"
                        required
                        maxLength={160}
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="gestao@barbearia.pt"
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700">Telefone *</label>
                      <input
                        type="tel"
                        required
                        maxLength={32}
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+351 912 000 000"
                        className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600/30 focus:border-amber-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Total ({BILLING_CYCLE_INFO[checkoutCycle].label})</span>
                  </span>
                  <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                    {formatCurrency(getPlanCyclePriceCents(selectedPlan, checkoutCycle))}
                  </span>
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 cursor-pointer"
                  >
                    Confirmar Subscrição
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </ModalDrawer>
    </div>
  );
}
