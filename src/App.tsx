import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import { BarbersView } from './components/BarbersView';
import { ClientsView } from './components/ClientsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import { PlansView } from './components/PlansView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { ServicesView } from './components/ServicesView';
import { TenantsView } from './components/TenantsView';
import { AppProvider, useApp } from './context/AppContext';
import { NavSection } from './types/barber';

type AppSurface = 'landing' | 'login' | 'dashboard';

function DashboardRouter() {
  const { user, authReady, activeTenant } = useApp();
  const [surface, setSurface] = useState<AppSurface>('landing');
  const [section, setSection] = useState<NavSection>('overview');
  const prevUserUidRef = useRef<string | null>(null);

  const [triggerCreateTenant, setTriggerCreateTenant] = useState(false);
  const [triggerCreateBarber, setTriggerCreateBarber] = useState(false);
  const [triggerCreateService, setTriggerCreateService] = useState(false);
  const [triggerCreateClient, setTriggerCreateClient] = useState(false);
  const [triggerCreateAppointment, setTriggerCreateAppointment] = useState(false);
  const [triggerCreatePlan, setTriggerCreatePlan] = useState(false);

  useEffect(() => {
    const currentUid = user?.uid ?? null;
    if (currentUid && prevUserUidRef.current !== currentUid) {
      setSurface('dashboard');
    } else if (!currentUid && prevUserUidRef.current) {
      setSurface('landing');
    }
    prevUserUidRef.current = currentUid;
  }, [user]);

  const primaryAction = useMemo(() => {
    switch (section) {
      case 'overview':
        return activeTenant
          ? {
              label: 'Nova Marcação',
              onClick: () => {
                setSection('schedule');
                setTriggerCreateAppointment(true);
              },
            }
          : {
              label: 'Nova Barbearia',
              onClick: () => {
                setSection('tenants');
                setTriggerCreateTenant(true);
              },
            };
      case 'tenants':
        return {
          label: 'Nova Barbearia',
          onClick: () => setTriggerCreateTenant(true),
        };
      case 'barbers':
        return activeTenant
          ? {
              label: 'Novo Profissional',
              onClick: () => setTriggerCreateBarber(true),
            }
          : undefined;
      case 'services':
        return activeTenant
          ? {
              label: 'Novo Serviço',
              onClick: () => setTriggerCreateService(true),
            }
          : undefined;
      case 'schedule':
        return activeTenant
          ? {
              label: 'Nova Marcação',
              onClick: () => setTriggerCreateAppointment(true),
            }
          : undefined;
      case 'clients':
        return activeTenant
          ? {
              label: 'Novo Cliente',
              onClick: () => setTriggerCreateClient(true),
            }
          : undefined;
      case 'reports':
        return undefined;
      case 'plans':
        return {
          label: 'Novo Plano',
          onClick: () => setTriggerCreatePlan(true),
        };
    }
  }, [section, activeTenant]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="space-y-2 text-center">
          <p className="font-display text-lg font-semibold text-slate-900">NavalhaOS</p>
          <p className="text-xs text-slate-500">A preparar ambiente...</p>
        </div>
      </div>
    );
  }

  if (surface === 'landing') {
    return (
      <LandingPage
        onOpenLogin={() => setSurface('login')}
        onOpenDashboard={() => setSurface(user ? 'dashboard' : 'login')}
      />
    );
  }

  if (!user || surface === 'login') {
    return <LoginScreen onBackToLanding={() => setSurface('landing')} />;
  }

  return (
    <AppShell
      activeSection={section}
      onNavigate={setSection}
      onOpenLanding={() => setSurface('landing')}
      primaryAction={primaryAction}
    >
      {section === 'overview' && (
        <OverviewView
          onNavigate={setSection}
          onOpenNewTenant={() => {
            setSection('tenants');
            setTriggerCreateTenant(true);
          }}
          onOpenNewAppointment={() => {
            setSection('schedule');
            setTriggerCreateAppointment(true);
          }}
        />
      )}
      {section === 'tenants' && (
        <TenantsView
          externalOpenCreate={triggerCreateTenant}
          onCloseExternalCreate={() => setTriggerCreateTenant(false)}
        />
      )}
      {section === 'barbers' && (
        <BarbersView
          externalOpenCreate={triggerCreateBarber}
          onCloseExternalCreate={() => setTriggerCreateBarber(false)}
        />
      )}
      {section === 'services' && (
        <ServicesView
          externalOpenCreate={triggerCreateService}
          onCloseExternalCreate={() => setTriggerCreateService(false)}
        />
      )}
      {section === 'schedule' && (
        <ScheduleView
          externalOpenCreate={triggerCreateAppointment}
          onCloseExternalCreate={() => setTriggerCreateAppointment(false)}
        />
      )}
      {section === 'clients' && (
        <ClientsView
          externalOpenCreate={triggerCreateClient}
          onCloseExternalCreate={() => setTriggerCreateClient(false)}
        />
      )}
      {section === 'reports' && <ReportsView />}
      {section === 'plans' && (
        <PlansView
          externalOpenCreate={triggerCreatePlan}
          onCloseExternalCreate={() => setTriggerCreatePlan(false)}
          onPreviewLanding={() => setSurface('landing')}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <DashboardRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
