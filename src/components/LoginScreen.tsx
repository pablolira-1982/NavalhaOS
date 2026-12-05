import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Scissors, ShieldCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_ADMIN_EMAIL, LOGIN_HERO_IMAGE } from '../data/demoSeed';

interface LoginScreenProps {
  onBackToLanding?: () => void;
}

export function LoginScreen({ onBackToLanding }: LoginScreenProps) {
  const { loginWithGoogle, loginAsDemoAdmin, signingIn } = useApp();
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Editorial Panel */}
      <section className="relative lg:w-[54%] bg-slate-900 text-white flex flex-col justify-between p-8 sm:p-12 lg:p-16 overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-600 text-white">
              <Scissors className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
              NavalhaOS
            </span>
          </div>
          <span className="text-xs text-slate-300 font-mono">Multi-Tenant SaaS</span>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-6 max-w-xl">
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.15] tracking-tight text-white">
            Gestão multi-tenant para redes e barbearias de assinatura.
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-lg">
            Centralize unidades por Tenant ID, registe moradas completas e especialidades técnicas de
            cada barbeiro, organize a agenda diária e acompanhe métricas reais de faturação.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <p className="text-xs text-amber-300 font-medium">Isolamento por Tenant</p>
              <p className="mt-1 text-sm text-slate-100">
                Cada barbearia opera com Tenant ID próprio e dados segregados.
              </p>
            </div>
            <div>
              <p className="text-xs text-amber-300 font-medium">Equipa & Especialidades</p>
              <p className="mt-1 text-sm text-slate-100">
                Mapeie competências, comissões e serviços por profissional.
              </p>
            </div>
            <div>
              <p className="text-xs text-amber-300 font-medium">Firebase OAuth 2.0</p>
              <p className="mt-1 text-sm text-slate-100">
                Acesso seguro com Google ou conta administrativa de testes.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-300 flex items-center gap-4">
          <span>Lisboa · Porto · Multi-Unidade</span>
        </div>

        {/* Architectural Background Photography with Measured Scrim & Resilient Fallback */}
        {!imgError ? (
          <img
            src={LOGIN_HERO_IMAGE}
            alt="Interior minimalista de barbearia com pedra ardósia e detalhes em latão"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity pointer-events-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-900/75 to-slate-900/60 pointer-events-none"
        />
      </section>

      {/* Right Authentication Panel */}
      <section className="flex-1 flex items-center justify-center p-6 sm:p-12 lg:p-16 bg-white">
        <div className="w-full max-w-md space-y-8">
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar à página de planos</span>
            </button>
          )}
          <div className="space-y-2">
            <p className="text-xs font-medium text-amber-700">Acesso ao Painel Administrativo</p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Inicie sessão na plataforma
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Autentique-se com a sua conta Google (Firebase OAuth 2.0) para persistir na nuvem ou
              explore imediatamente o ambiente multi-tenant com a conta de demonstração.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#ffffff"
                  d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.97 3v2.49h3.18c1.86-1.71 2.93-4.24 2.93-7.24 0-.4-.04-.79-.23-1.17Z"
                />
                <path
                  fill="#e2e8f0"
                  d="M12.17 22c2.65 0 4.88-.88 6.51-2.39l-3.18-2.49c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.38v2.56C5 19.79 8.33 22 12.17 22Z"
                />
                <path
                  fill="#cbd5e1"
                  d="M6.66 14.01a5.9 5.9 0 0 1 0-3.77V7.68H3.38a9.82 9.82 0 0 0 0 8.89l3.28-2.56Z"
                />
                <path
                  fill="#f8fafc"
                  d="M12.17 6.19c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.04 3.24 14.81 2.25 12.17 2.25 8.33 2.25 5 4.46 3.38 7.68l3.28 2.56c.78-2.32 2.95-4.05 5.51-4.05Z"
                />
              </svg>
              <span className="whitespace-nowrap">
                {signingIn ? 'A autenticar com Google...' : 'Entrar com Google (Firebase OAuth 2.0)'}
              </span>
            </button>

            <div className="relative py-2 flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="px-3 text-xs text-slate-500 whitespace-nowrap">
                ou ambiente de testes administrativo
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={loginAsDemoAdmin}
              className="w-full flex items-center justify-between px-4 py-3 rounded-lg border border-amber-600/40 bg-amber-50/70 text-slate-900 hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 text-left">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-amber-600 text-white shrink-0">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    Acesso Rápido Demo Administrativo
                  </p>
                  <p className="text-xs text-slate-600 font-mono truncate">{DEMO_ADMIN_EMAIL}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-amber-700 shrink-0 ml-2" />
            </button>
          </div>

          <div className="pt-6 border-t border-slate-200 space-y-3 text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <p>
                A conta <span className="font-mono text-slate-900">{DEMO_ADMIN_EMAIL}</span> inclui
                2 barbearias pré-configuradas (<span className="font-mono">tn_atelier_lisboa</span>{' '}
                e <span className="font-mono">tn_oficina_porto</span>) para testar alternância de
                tenants, profissionais, especialidades, agenda e relatórios.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <p>
                Com Google OAuth 2.0, todas as barbearias e registos ficam guardados na sua base de
                dados Firebase com regras de isolamento por Tenant ID.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
