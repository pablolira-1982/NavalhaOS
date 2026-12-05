import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  clampString,
  db,
  googleProvider,
  handleFirestoreError,
  isSafeId,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  createInitialDemoPlans,
  createInitialDemoState,
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_UID,
  DemoDatabaseState,
} from '../data/demoSeed';
import {
  ALL_PAYMENT_METHODS,
  Appointment,
  AppointmentStatus,
  AppUser,
  Barber,
  Client,
  generateDocId,
  getTodayIso,
  PaymentMethod,
  SaasPlan,
  ServiceItem,
  slugifyTenantId,
  Tenant,
  timeToMinutes,
  ToastMessage,
} from '../types/barber';

export type TenantInput = Omit<Tenant, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
export type BarberInput = Omit<Barber, 'id' | 'tenantId' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
export type ServiceInput = Omit<ServiceItem, 'id' | 'tenantId' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
export type ClientInput = Omit<Client, 'id' | 'tenantId' | 'ownerUid' | 'createdAt' | 'updatedAt'>;
export type AppointmentInput = Omit<
  Appointment,
  'id' | 'tenantId' | 'ownerUid' | 'createdAt' | 'updatedAt'
>;
export type PlanInput = Omit<SaasPlan, 'id' | 'planId' | 'ownerUid' | 'createdAt' | 'updatedAt'> & {
  planId?: string;
};

interface AppContextValue {
  user: AppUser | null;
  authReady: boolean;
  loadingData: boolean;
  signingIn: boolean;
  seedingSample: boolean;
  tenants: Tenant[];
  activeTenantId: string | null;
  activeTenant: Tenant | null;
  barbers: Barber[];
  services: ServiceItem[];
  clients: Client[];
  appointments: Appointment[];
  plans: SaasPlan[];
  publishedPlans: SaasPlan[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], text: string) => void;
  loginWithGoogle: () => Promise<void>;
  loginAsDemoAdmin: () => void;
  logout: () => Promise<void>;
  selectTenant: (tenantId: string) => void;
  seedStarterTenantForFirebase: () => Promise<void>;
  seedDefaultPlansForFirebase: () => Promise<void>;
  resetDemoSandbox: () => void;
  createTenant: (input: TenantInput) => Promise<Tenant>;
  updateTenant: (tenantId: string, patch: Partial<TenantInput>) => Promise<void>;
  createBarber: (input: BarberInput) => Promise<Barber>;
  updateBarber: (barberId: string, patch: Partial<BarberInput>) => Promise<void>;
  deleteBarber: (barberId: string) => Promise<void>;
  createService: (input: ServiceInput) => Promise<ServiceItem>;
  updateService: (serviceId: string, patch: Partial<ServiceInput>) => Promise<void>;
  deleteService: (serviceId: string) => Promise<void>;
  createClient: (input: ClientInput) => Promise<Client>;
  updateClient: (clientId: string, patch: Partial<ClientInput>) => Promise<void>;
  deleteClient: (clientId: string) => Promise<void>;
  createAppointment: (input: AppointmentInput) => Promise<Appointment>;
  updateAppointmentStatus: (appointmentId: string, status: AppointmentStatus) => Promise<void>;
  deleteAppointment: (appointmentId: string) => Promise<void>;
  createPlan: (input: PlanInput) => Promise<SaasPlan>;
  updatePlan: (planId: string, patch: Partial<PlanInput>) => Promise<void>;
  deletePlan: (planId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isBootstrappedAdmin(email?: string | null): boolean {
  return (email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seedingSample, setSeedingSample] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Demo state (in-memory multi-tenant sandbox for demo@barber.com)
  const [demoDb, setDemoDb] = useState<DemoDatabaseState>(() => createInitialDemoState());

  // Firebase-backed live state
  const [fbTenants, setFbTenants] = useState<Tenant[]>([]);
  const [fbBarbers, setFbBarbers] = useState<Barber[]>([]);
  const [fbServices, setFbServices] = useState<ServiceItem[]>([]);
  const [fbClients, setFbClients] = useState<Client[]>([]);
  const [fbAppointments, setFbAppointments] = useState<Appointment[]>([]);
  const [fbPlans, setFbPlans] = useState<SaasPlan[]>([]);

  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = generateDocId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Load Firebase tenants for authenticated user
  const loadFirebaseTenants = useCallback(async (currentUser: AppUser) => {
    setLoadingData(true);
    const tenantsPath = 'tenants';
    try {
      const q =
        currentUser.role === 'admin'
          ? query(collection(db, tenantsPath), limit(50))
          : query(
              collection(db, tenantsPath),
              where('ownerUid', '==', currentUser.uid),
              limit(50)
            );
      const snap = await getDocs(q);
      const list: Tenant[] = snap.docs.map((d) => {
        const data = d.data() as Omit<Tenant, 'id'>;
        return { ...data, id: d.id };
      });
      setFbTenants(list);
      setActiveTenantId((prev) => {
        if (prev && list.some((t) => t.tenantId === prev)) return prev;
        return list[0]?.tenantId ?? null;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, tenantsPath);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Load Firebase SaaS plans (public active plans when anonymous; all owned/admin plans when signed in)
  const loadFirebasePlans = useCallback(async (currentUser: AppUser | null) => {
    const plansPath = 'saas_plans';
    try {
      const q =
        currentUser?.mode === 'firebase'
          ? currentUser.role === 'admin'
            ? query(collection(db, plansPath), limit(50))
            : query(
                collection(db, plansPath),
                where('ownerUid', '==', currentUser.uid),
                limit(50)
              )
          : query(collection(db, plansPath), where('active', '==', true), limit(25));
      const snap = await getDocs(q);
      const list: SaasPlan[] = snap.docs
        .map((d) => ({ ...(d.data() as Omit<SaasPlan, 'id'>), id: d.id }))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      setFbPlans(list);
    } catch (error) {
      console.error('Failed to load SaaS plans from Firestore:', error);
    }
  }, []);

  // Load tenant-scoped subcollections for Firebase mode
  const loadFirebaseTenantResources = useCallback(
    async (tenantId: string, currentUser: AppUser) => {
      setLoadingData(true);
      try {
        const subFilter =
          currentUser.role === 'admin'
            ? [limit(100)]
            : [where('ownerUid', '==', currentUser.uid), limit(100)];

        const barbersPath = `tenants/${tenantId}/barbers`;
        const servicesPath = `tenants/${tenantId}/services`;
        const clientsPath = `tenants/${tenantId}/clients`;
        const appointmentsPath = `tenants/${tenantId}/appointments`;

        const [barbersSnap, servicesSnap, clientsSnap, apptsSnap] = await Promise.all([
          getDocs(query(collection(db, barbersPath), ...subFilter)).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, barbersPath)
          ),
          getDocs(query(collection(db, servicesPath), ...subFilter)).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, servicesPath)
          ),
          getDocs(query(collection(db, clientsPath), ...subFilter)).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, clientsPath)
          ),
          getDocs(query(collection(db, appointmentsPath), ...subFilter)).catch((e) =>
            handleFirestoreError(e, OperationType.LIST, appointmentsPath)
          ),
        ]);

        setFbBarbers(
          barbersSnap.docs.map((d) => ({ ...(d.data() as Omit<Barber, 'id'>), id: d.id }))
        );
        setFbServices(
          servicesSnap.docs.map((d) => ({ ...(d.data() as Omit<ServiceItem, 'id'>), id: d.id }))
        );
        setFbClients(
          clientsSnap.docs.map((d) => ({ ...(d.data() as Omit<Client, 'id'>), id: d.id }))
        );
        setFbAppointments(
          apptsSnap.docs.map((d) => ({ ...(d.data() as Omit<Appointment, 'id'>), id: d.id }))
        );
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  // Sync Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        const isAdm = isBootstrappedAdmin(fbUser.email);
        const appUser: AppUser = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email || 'Administrador',
          role: isAdm ? 'admin' : 'owner',
          mode: 'firebase',
          photoURL: fbUser.photoURL || undefined,
        };
        setUser(appUser);
        setAuthReady(true);

        // Sync user profile in Firestore safely
        const userDocPath = `users/${fbUser.uid}`;
        try {
          const ref = doc(db, 'users', fbUser.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid: fbUser.uid,
              email: clampString(appUser.email || 'user@navalhaos.app', 160),
              displayName: clampString(appUser.displayName, 100),
              role: 'owner',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(ref, {
              displayName: clampString(appUser.displayName, 100),
              email: clampString(appUser.email || 'user@navalhaos.app', 160),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.error('User profile sync error:', err);
        }

        try {
          await Promise.all([loadFirebaseTenants(appUser), loadFirebasePlans(appUser)]);
        } catch (err) {
          console.error('Failed to load tenants/plans:', err);
        }
      } else {
        setUser((prev) => (prev?.mode === 'demo' ? prev : null));
        setAuthReady(true);
        void loadFirebasePlans(null);
      }
    });
    return unsubscribe;
  }, [loadFirebaseTenants, loadFirebasePlans]);

  // Reload tenant subcollections when activeTenantId changes in Firebase mode
  useEffect(() => {
    if (user?.mode === 'firebase' && activeTenantId) {
      void loadFirebaseTenantResources(activeTenantId, user).catch((err) => {
        console.error('Failed loading tenant resources:', err);
        notify('error', 'Não foi possível carregar os dados desta barbearia.');
      });
    } else if (user?.mode === 'firebase' && !activeTenantId) {
      setFbBarbers([]);
      setFbServices([]);
      setFbClients([]);
      setFbAppointments([]);
    }
  }, [user, activeTenantId, loadFirebaseTenantResources, notify]);

  const loginWithGoogle = useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      notify('success', 'Sessão iniciada com Google (Firebase OAuth 2.0).');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Falha na autenticação Google.';
      if (!msg.includes('popup-closed-by-user')) {
        notify('error', 'Não foi possível autenticar com Google. Tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  }, [notify]);

  const loginAsDemoAdmin = useCallback(() => {
    const demoUser: AppUser = {
      uid: DEMO_ADMIN_UID,
      email: DEMO_ADMIN_EMAIL,
      displayName: 'Administrador Demo',
      role: 'admin',
      mode: 'demo',
    };
    setUser(demoUser);
    setActiveTenantId((prev) => prev || demoDb.tenants[0]?.tenantId || null);
    notify('success', 'Sessão administrativa demo@barber.com ativada.');
  }, [demoDb.tenants, notify]);

  const logout = useCallback(async () => {
    if (user?.mode === 'firebase') {
      await signOut(auth);
    }
    setUser(null);
    setActiveTenantId(null);
    setFbTenants([]);
    setFbBarbers([]);
    setFbServices([]);
    setFbClients([]);
    setFbAppointments([]);
    notify('info', 'Sessão terminada.');
  }, [user?.mode, notify]);

  const selectTenant = useCallback((tenantId: string) => {
    setActiveTenantId(tenantId);
  }, []);

  const resetDemoSandbox = useCallback(() => {
    const fresh = createInitialDemoState();
    setDemoDb(fresh);
    setActiveTenantId(fresh.tenants[0]?.tenantId ?? null);
    notify('info', 'Dados de demonstração restaurados para o estado inicial.');
  }, [notify]);

  // Explicit 1-click starter data seeding for Firebase users (<= 10 docs)
  const seedStarterTenantForFirebase = useCallback(async () => {
    if (!user || user.mode !== 'firebase') return;
    setSeedingSample(true);
    const tenantId = slugifyTenantId('Atelier Navalha');
    const tenantPath = `tenants/${tenantId}`;
    try {
      // 1. Tenant doc (1)
      await setDoc(doc(db, 'tenants', tenantId), {
        tenantId,
        ownerUid: user.uid,
        name: 'Atelier Navalha — Unidade Principal',
        addressStreet: 'Avenida da Liberdade, 142',
        addressComplement: 'R/C Direito',
        addressCity: 'Lisboa',
        addressPostalCode: '1250-146',
        addressCountry: 'Portugal',
        phone: '+351 213 400 120',
        email: 'contato@ateliernavalha.pt',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Barbers (2), Services (2), Clients (2) — 6 docs
      const barber1Id = generateDocId('brb');
      const barber2Id = generateDocId('brb');
      const service1Id = generateDocId('srv');
      const service2Id = generateDocId('srv');
      const client1Id = generateDocId('cli');
      const client2Id = generateDocId('cli');

      await Promise.all([
        setDoc(doc(db, 'tenants', tenantId, 'barbers', barber1Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Ricardo Mendes',
          email: 'ricardo@ateliernavalha.pt',
          phone: '+351 912 340 118',
          bio: 'Especialista em corte clássico e barboterapia.',
          commissionRate: 50,
          specialties: ['Degradê Navalhado', 'Barboterapia com Toalha Quente'],
          experienceLevel: 'Master',
          avatarUrl: '/src/assets/images/barber_avatar_ricardo_1796495439790.jpg',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'barbers', barber2Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Diogo Ferreira',
          email: 'diogo@ateliernavalha.pt',
          phone: '+351 916 802 441',
          bio: 'Especialista em skin fade e design de barba.',
          commissionRate: 45,
          specialties: ['Skin Fade', 'Design de Barba'],
          experienceLevel: 'Sénior',
          avatarUrl: '/src/assets/images/barber_avatar_diogo_1796495439454.jpg',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'services', service1Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Degradê Navalhado de Precisão',
          specialtyTag: 'Degradê Navalhado',
          durationMinutes: 45,
          priceCents: 3000,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'services', service2Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Combo Corte + Barba Completa',
          specialtyTag: 'Barboterapia com Toalha Quente',
          durationMinutes: 75,
          priceCents: 4600,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'clients', client1Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Henrique Almeida',
          phone: '+351 914 220 819',
          email: 'henrique@email.pt',
          notes: 'Degradê médio e óleo de cedro.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'clients', client2Id), {
          tenantId,
          ownerUid: user.uid,
          name: 'Duarte Silveira',
          phone: '+351 936 781 204',
          email: 'duarte@email.pt',
          notes: 'Pele sensível — usar bálsamo calmante.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      ]);

      // 3. Appointments (2 docs; total = 9 docs <= 10)
      const today = getTodayIso();
      await Promise.all([
        setDoc(doc(db, 'tenants', tenantId, 'appointments', generateDocId('apt')), {
          tenantId,
          ownerUid: user.uid,
          barberId: barber1Id,
          barberName: 'Ricardo Mendes',
          clientId: client1Id,
          clientName: 'Henrique Almeida',
          serviceId: service2Id,
          serviceName: 'Combo Corte + Barba Completa',
          scheduledDate: today,
          startTime: '10:00',
          durationMinutes: 75,
          priceCents: 4600,
          status: 'completed',
          notes: 'Atendimento inicial de demonstração.',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
        setDoc(doc(db, 'tenants', tenantId, 'appointments', generateDocId('apt')), {
          tenantId,
          ownerUid: user.uid,
          barberId: barber2Id,
          barberName: 'Diogo Ferreira',
          clientId: client2Id,
          clientName: 'Duarte Silveira',
          serviceId: service1Id,
          serviceName: 'Degradê Navalhado de Precisão',
          scheduledDate: today,
          startTime: '14:30',
          durationMinutes: 45,
          priceCents: 3000,
          status: 'confirmed',
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      ]);

      await loadFirebaseTenants(user);
      setActiveTenantId(tenantId);
      notify('success', 'Unidade inicial criada no Firestore com equipa e agenda de exemplo.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, tenantPath);
    } finally {
      setSeedingSample(false);
    }
  }, [user, loadFirebaseTenants, notify]);

  const seedDefaultPlansForFirebase = useCallback(async () => {
    if (!user || user.mode !== 'firebase') return;
    setSeedingSample(true);
    const defaults = createInitialDemoPlans(user.uid);
    try {
      await Promise.all(
        defaults.map((p) => {
          const planId = generateDocId('plan');
          return setDoc(doc(db, 'saas_plans', planId), {
            planId,
            ownerUid: user.uid,
            name: p.name,
            targetAudience: p.targetAudience,
            description: p.description || '',
            priceMonthlyCents: p.priceMonthlyCents,
            priceQuarterlyCents: p.priceQuarterlyCents,
            priceAnnualCents: p.priceAnnualCents,
            maxAppointmentsPerMonth: p.maxAppointmentsPerMonth,
            maxStaff: p.maxStaff,
            paymentMethods: p.paymentMethods,
            features: p.features,
            highlighted: p.highlighted,
            active: p.active,
            sortOrder: p.sortOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        })
      );
      await loadFirebasePlans(user);
      notify('success', '3 planos padrão criados no Firestore e publicados na Landing Page.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'saas_plans');
    } finally {
      setSeedingSample(false);
    }
  }, [user, loadFirebasePlans, notify]);

  // Derived active collections
  const tenants = user?.mode === 'demo' ? demoDb.tenants : fbTenants;
  const activeTenant = useMemo(
    () => tenants.find((t) => t.tenantId === activeTenantId) ?? null,
    [tenants, activeTenantId]
  );

  const barbers = useMemo(() => {
    if (!activeTenantId) return [];
    return user?.mode === 'demo' ? demoDb.barbersByTenant[activeTenantId] ?? [] : fbBarbers;
  }, [user?.mode, activeTenantId, demoDb.barbersByTenant, fbBarbers]);

  const services = useMemo(() => {
    if (!activeTenantId) return [];
    return user?.mode === 'demo' ? demoDb.servicesByTenant[activeTenantId] ?? [] : fbServices;
  }, [user?.mode, activeTenantId, demoDb.servicesByTenant, fbServices]);

  const clients = useMemo(() => {
    if (!activeTenantId) return [];
    return user?.mode === 'demo' ? demoDb.clientsByTenant[activeTenantId] ?? [] : fbClients;
  }, [user?.mode, activeTenantId, demoDb.clientsByTenant, fbClients]);

  const appointments = useMemo(() => {
    if (!activeTenantId) return [];
    return user?.mode === 'demo'
      ? demoDb.appointmentsByTenant[activeTenantId] ?? []
      : fbAppointments;
  }, [user?.mode, activeTenantId, demoDb.appointmentsByTenant, fbAppointments]);

  const plans = useMemo(() => {
    const source =
      user?.mode === 'firebase'
        ? fbPlans
        : user?.mode === 'demo'
        ? demoDb.plans
        : fbPlans.length > 0
        ? fbPlans
        : demoDb.plans;
    return [...source].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [user?.mode, fbPlans, demoDb.plans]);

  const publishedPlans = useMemo(() => plans.filter((p) => p.active), [plans]);

  // --- CRUD: Tenants ---
  const createTenant = useCallback(
    async (input: TenantInput): Promise<Tenant> => {
      if (!user) throw new Error('Sessão inválida.');
      const normalizedId = isSafeId(input.tenantId.trim())
        ? input.tenantId.trim().slice(0, 64)
        : slugifyTenantId(input.name);

      if (tenants.some((t) => t.tenantId === normalizedId)) {
        throw new Error(`O Tenant ID "${normalizedId}" já está em uso.`);
      }

      const payload: Tenant = {
        id: normalizedId,
        tenantId: normalizedId,
        ownerUid: user.uid,
        name: clampString(input.name, 120),
        addressStreet: clampString(input.addressStreet, 160),
        addressComplement: clampString(input.addressComplement || '', 100),
        addressCity: clampString(input.addressCity, 80),
        addressPostalCode: clampString(input.addressPostalCode, 24),
        addressCountry: clampString(input.addressCountry, 60),
        phone: clampString(input.phone, 32),
        email: clampString(input.email, 160),
        status: input.status,
        createdAt: getTodayIso(),
        updatedAt: getTodayIso(),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          tenants: [...prev.tenants, payload],
          barbersByTenant: { ...prev.barbersByTenant, [normalizedId]: [] },
          servicesByTenant: { ...prev.servicesByTenant, [normalizedId]: [] },
          clientsByTenant: { ...prev.clientsByTenant, [normalizedId]: [] },
          appointmentsByTenant: { ...prev.appointmentsByTenant, [normalizedId]: [] },
        }));
        setActiveTenantId(normalizedId);
        notify('success', `Barbearia "${payload.name}" criada (${normalizedId}).`);
        return payload;
      }

      const path = `tenants/${normalizedId}`;
      try {
        await setDoc(doc(db, 'tenants', normalizedId), {
          tenantId: payload.tenantId,
          ownerUid: payload.ownerUid,
          name: payload.name,
          addressStreet: payload.addressStreet,
          addressComplement: payload.addressComplement,
          addressCity: payload.addressCity,
          addressPostalCode: payload.addressPostalCode,
          addressCountry: payload.addressCountry,
          phone: payload.phone,
          email: payload.email,
          status: payload.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbTenants((prev) => [...prev, payload]);
        setActiveTenantId(normalizedId);
        notify('success', `Barbearia "${payload.name}" registada no Firestore.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, tenants, notify]
  );

  const updateTenant = useCallback(
    async (tenantId: string, patch: Partial<TenantInput>) => {
      if (!user) return;
      const sanitized: Partial<TenantInput> = {
        ...(patch.name !== undefined ? { name: clampString(patch.name, 120) } : {}),
        ...(patch.addressStreet !== undefined
          ? { addressStreet: clampString(patch.addressStreet, 160) }
          : {}),
        ...(patch.addressComplement !== undefined
          ? { addressComplement: clampString(patch.addressComplement, 100) }
          : {}),
        ...(patch.addressCity !== undefined
          ? { addressCity: clampString(patch.addressCity, 80) }
          : {}),
        ...(patch.addressPostalCode !== undefined
          ? { addressPostalCode: clampString(patch.addressPostalCode, 24) }
          : {}),
        ...(patch.addressCountry !== undefined
          ? { addressCountry: clampString(patch.addressCountry, 60) }
          : {}),
        ...(patch.phone !== undefined ? { phone: clampString(patch.phone, 32) } : {}),
        ...(patch.email !== undefined ? { email: clampString(patch.email, 160) } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          tenants: prev.tenants.map((t) =>
            t.tenantId === tenantId ? { ...t, ...sanitized, updatedAt: getTodayIso() } : t
          ),
        }));
        notify('success', 'Dados da barbearia atualizados.');
        return;
      }

      const path = `tenants/${tenantId}`;
      try {
        await updateDoc(doc(db, 'tenants', tenantId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setFbTenants((prev) =>
          prev.map((t) => (t.tenantId === tenantId ? { ...t, ...sanitized } : t))
        );
        notify('success', 'Dados da barbearia atualizados.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, notify]
  );

  // --- CRUD: Barbers ---
  const createBarber = useCallback(
    async (input: BarberInput): Promise<Barber> => {
      if (!user || !activeTenant) throw new Error('Selecione uma barbearia primeiro.');
      const id = generateDocId('brb');
      const cleanSpecialties = Array.from(
        new Set(input.specialties.map((s) => clampString(s, 60)).filter((s) => s.length >= 2))
      ).slice(0, 12);

      if (cleanSpecialties.length === 0) {
        throw new Error('Adicione pelo menos uma especialidade para o profissional.');
      }

      const payload: Barber = {
        id,
        tenantId: activeTenant.tenantId,
        ownerUid: activeTenant.ownerUid,
        name: clampString(input.name, 100),
        email: clampString(input.email, 160),
        phone: clampString(input.phone, 32),
        bio: clampString(input.bio || '', 320),
        commissionRate: Math.min(100, Math.max(0, Number(input.commissionRate) || 0)),
        specialties: cleanSpecialties,
        experienceLevel: input.experienceLevel,
        avatarUrl: clampString(input.avatarUrl || '', 300),
        active: input.active,
        createdAt: getTodayIso(),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          barbersByTenant: {
            ...prev.barbersByTenant,
            [activeTenant.tenantId]: [...(prev.barbersByTenant[activeTenant.tenantId] ?? []), payload],
          },
        }));
        notify('success', `Profissional ${payload.name} adicionado.`);
        return payload;
      }

      const path = `tenants/${activeTenant.tenantId}/barbers/${id}`;
      try {
        await setDoc(doc(db, 'tenants', activeTenant.tenantId, 'barbers', id), {
          tenantId: payload.tenantId,
          ownerUid: payload.ownerUid,
          name: payload.name,
          email: payload.email,
          phone: payload.phone,
          bio: payload.bio,
          commissionRate: payload.commissionRate,
          specialties: payload.specialties,
          experienceLevel: payload.experienceLevel,
          avatarUrl: payload.avatarUrl,
          active: payload.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbBarbers((prev) => [...prev, payload]);
        notify('success', `Profissional ${payload.name} adicionado.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const updateBarber = useCallback(
    async (barberId: string, patch: Partial<BarberInput>) => {
      if (!user || !activeTenant) return;
      const sanitized: Partial<BarberInput> = {
        ...(patch.name !== undefined ? { name: clampString(patch.name, 100) } : {}),
        ...(patch.email !== undefined ? { email: clampString(patch.email, 160) } : {}),
        ...(patch.phone !== undefined ? { phone: clampString(patch.phone, 32) } : {}),
        ...(patch.bio !== undefined ? { bio: clampString(patch.bio, 320) } : {}),
        ...(patch.avatarUrl !== undefined ? { avatarUrl: clampString(patch.avatarUrl, 300) } : {}),
        ...(patch.commissionRate !== undefined
          ? { commissionRate: Math.min(100, Math.max(0, Number(patch.commissionRate) || 0)) }
          : {}),
        ...(patch.specialties !== undefined
          ? {
              specialties: Array.from(
                new Set(
                  patch.specialties.map((s) => clampString(s, 60)).filter((s) => s.length >= 2)
                )
              ).slice(0, 12),
            }
          : {}),
        ...(patch.experienceLevel !== undefined ? { experienceLevel: patch.experienceLevel } : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          barbersByTenant: {
            ...prev.barbersByTenant,
            [activeTenant.tenantId]: (prev.barbersByTenant[activeTenant.tenantId] ?? []).map((b) =>
              b.id === barberId ? { ...b, ...sanitized } : b
            ),
          },
        }));
        notify('success', 'Profissional atualizado.');
        return;
      }

      const path = `tenants/${activeTenant.tenantId}/barbers/${barberId}`;
      try {
        await updateDoc(doc(db, 'tenants', activeTenant.tenantId, 'barbers', barberId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setFbBarbers((prev) => prev.map((b) => (b.id === barberId ? { ...b, ...sanitized } : b)));
        notify('success', 'Profissional atualizado.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const deleteBarber = useCallback(
    async (barberId: string) => {
      if (!user || !activeTenant) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          barbersByTenant: {
            ...prev.barbersByTenant,
            [activeTenant.tenantId]: (prev.barbersByTenant[activeTenant.tenantId] ?? []).filter(
              (b) => b.id !== barberId
            ),
          },
        }));
        notify('info', 'Profissional removido da unidade.');
        return;
      }
      const path = `tenants/${activeTenant.tenantId}/barbers/${barberId}`;
      try {
        await deleteDoc(doc(db, 'tenants', activeTenant.tenantId, 'barbers', barberId));
        setFbBarbers((prev) => prev.filter((b) => b.id !== barberId));
        notify('info', 'Profissional removido da unidade.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeTenant, notify]
  );

  // --- CRUD: Services ---
  const createService = useCallback(
    async (input: ServiceInput): Promise<ServiceItem> => {
      if (!user || !activeTenant) throw new Error('Selecione uma barbearia primeiro.');
      const id = generateDocId('srv');
      const payload: ServiceItem = {
        id,
        tenantId: activeTenant.tenantId,
        ownerUid: activeTenant.ownerUid,
        name: clampString(input.name, 100),
        specialtyTag: clampString(input.specialtyTag, 60),
        durationMinutes: Math.min(360, Math.max(5, Math.round(Number(input.durationMinutes) || 30))),
        priceCents: Math.min(1000000, Math.max(0, Math.round(Number(input.priceCents) || 0))),
        active: input.active,
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          servicesByTenant: {
            ...prev.servicesByTenant,
            [activeTenant.tenantId]: [
              ...(prev.servicesByTenant[activeTenant.tenantId] ?? []),
              payload,
            ],
          },
        }));
        notify('success', `Serviço "${payload.name}" adicionado ao catálogo.`);
        return payload;
      }

      const path = `tenants/${activeTenant.tenantId}/services/${id}`;
      try {
        await setDoc(doc(db, 'tenants', activeTenant.tenantId, 'services', id), {
          tenantId: payload.tenantId,
          ownerUid: payload.ownerUid,
          name: payload.name,
          specialtyTag: payload.specialtyTag,
          durationMinutes: payload.durationMinutes,
          priceCents: payload.priceCents,
          active: payload.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbServices((prev) => [...prev, payload]);
        notify('success', `Serviço "${payload.name}" adicionado ao catálogo.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const updateService = useCallback(
    async (serviceId: string, patch: Partial<ServiceInput>) => {
      if (!user || !activeTenant) return;
      const sanitized: Partial<ServiceInput> = {
        ...(patch.name !== undefined ? { name: clampString(patch.name, 100) } : {}),
        ...(patch.specialtyTag !== undefined
          ? { specialtyTag: clampString(patch.specialtyTag, 60) }
          : {}),
        ...(patch.durationMinutes !== undefined
          ? { durationMinutes: Math.min(360, Math.max(5, Math.round(patch.durationMinutes))) }
          : {}),
        ...(patch.priceCents !== undefined
          ? { priceCents: Math.min(1000000, Math.max(0, Math.round(patch.priceCents))) }
          : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          servicesByTenant: {
            ...prev.servicesByTenant,
            [activeTenant.tenantId]: (prev.servicesByTenant[activeTenant.tenantId] ?? []).map((s) =>
              s.id === serviceId ? { ...s, ...sanitized } : s
            ),
          },
        }));
        notify('success', 'Serviço atualizado.');
        return;
      }

      const path = `tenants/${activeTenant.tenantId}/services/${serviceId}`;
      try {
        await updateDoc(doc(db, 'tenants', activeTenant.tenantId, 'services', serviceId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setFbServices((prev) => prev.map((s) => (s.id === serviceId ? { ...s, ...sanitized } : s)));
        notify('success', 'Serviço atualizado.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const deleteService = useCallback(
    async (serviceId: string) => {
      if (!user || !activeTenant) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          servicesByTenant: {
            ...prev.servicesByTenant,
            [activeTenant.tenantId]: (prev.servicesByTenant[activeTenant.tenantId] ?? []).filter(
              (s) => s.id !== serviceId
            ),
          },
        }));
        notify('info', 'Serviço removido do catálogo.');
        return;
      }
      const path = `tenants/${activeTenant.tenantId}/services/${serviceId}`;
      try {
        await deleteDoc(doc(db, 'tenants', activeTenant.tenantId, 'services', serviceId));
        setFbServices((prev) => prev.filter((s) => s.id !== serviceId));
        notify('info', 'Serviço removido do catálogo.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeTenant, notify]
  );

  // --- CRUD: Clients ---
  const createClient = useCallback(
    async (input: ClientInput): Promise<Client> => {
      if (!user || !activeTenant) throw new Error('Selecione uma barbearia primeiro.');
      const id = generateDocId('cli');
      const payload: Client = {
        id,
        tenantId: activeTenant.tenantId,
        ownerUid: activeTenant.ownerUid,
        name: clampString(input.name, 100),
        phone: clampString(input.phone, 32),
        email: clampString(input.email || '', 160),
        notes: clampString(input.notes || '', 400),
        createdAt: getTodayIso(),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          clientsByTenant: {
            ...prev.clientsByTenant,
            [activeTenant.tenantId]: [
              ...(prev.clientsByTenant[activeTenant.tenantId] ?? []),
              payload,
            ],
          },
        }));
        notify('success', `Cliente ${payload.name} registado.`);
        return payload;
      }

      const path = `tenants/${activeTenant.tenantId}/clients/${id}`;
      try {
        await setDoc(doc(db, 'tenants', activeTenant.tenantId, 'clients', id), {
          tenantId: payload.tenantId,
          ownerUid: payload.ownerUid,
          name: payload.name,
          phone: payload.phone,
          email: payload.email,
          notes: payload.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbClients((prev) => [...prev, payload]);
        notify('success', `Cliente ${payload.name} registado.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const updateClient = useCallback(
    async (clientId: string, patch: Partial<ClientInput>) => {
      if (!user || !activeTenant) return;
      const sanitized: Partial<ClientInput> = {
        ...(patch.name !== undefined ? { name: clampString(patch.name, 100) } : {}),
        ...(patch.phone !== undefined ? { phone: clampString(patch.phone, 32) } : {}),
        ...(patch.email !== undefined ? { email: clampString(patch.email, 160) } : {}),
        ...(patch.notes !== undefined ? { notes: clampString(patch.notes, 400) } : {}),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          clientsByTenant: {
            ...prev.clientsByTenant,
            [activeTenant.tenantId]: (prev.clientsByTenant[activeTenant.tenantId] ?? []).map((c) =>
              c.id === clientId ? { ...c, ...sanitized } : c
            ),
          },
        }));
        notify('success', 'Ficha do cliente atualizada.');
        return;
      }

      const path = `tenants/${activeTenant.tenantId}/clients/${clientId}`;
      try {
        await updateDoc(doc(db, 'tenants', activeTenant.tenantId, 'clients', clientId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setFbClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, ...sanitized } : c)));
        notify('success', 'Ficha do cliente atualizada.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const deleteClient = useCallback(
    async (clientId: string) => {
      if (!user || !activeTenant) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          clientsByTenant: {
            ...prev.clientsByTenant,
            [activeTenant.tenantId]: (prev.clientsByTenant[activeTenant.tenantId] ?? []).filter(
              (c) => c.id !== clientId
            ),
          },
        }));
        notify('info', 'Cliente removido.');
        return;
      }
      const path = `tenants/${activeTenant.tenantId}/clients/${clientId}`;
      try {
        await deleteDoc(doc(db, 'tenants', activeTenant.tenantId, 'clients', clientId));
        setFbClients((prev) => prev.filter((c) => c.id !== clientId));
        notify('info', 'Cliente removido.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeTenant, notify]
  );

  // --- CRUD: Appointments ---
  const createAppointment = useCallback(
    async (input: AppointmentInput): Promise<Appointment> => {
      if (!user || !activeTenant) throw new Error('Selecione uma barbearia primeiro.');

      // Conflict detection per barber on the same day
      const newStart = timeToMinutes(input.startTime);
      const newEnd = newStart + input.durationMinutes;
      const conflict = appointments.find((a) => {
        if (a.status === 'cancelled') return false;
        if (a.barberId !== input.barberId || a.scheduledDate !== input.scheduledDate) return false;
        const exStart = timeToMinutes(a.startTime);
        const exEnd = exStart + a.durationMinutes;
        return newStart < exEnd && newEnd > exStart;
      });
      if (conflict) {
        throw new Error(
          `Conflito de horário: ${conflict.barberName} já possui marcação às ${conflict.startTime} (${conflict.clientName}).`
        );
      }

      const id = generateDocId('apt');
      const payload: Appointment = {
        id,
        tenantId: activeTenant.tenantId,
        ownerUid: activeTenant.ownerUid,
        barberId: input.barberId,
        barberName: clampString(input.barberName, 100),
        clientId: input.clientId,
        clientName: clampString(input.clientName, 100),
        serviceId: input.serviceId,
        serviceName: clampString(input.serviceName, 100),
        scheduledDate: input.scheduledDate,
        startTime: input.startTime,
        durationMinutes: input.durationMinutes,
        priceCents: input.priceCents,
        status: input.status,
        notes: clampString(input.notes || '', 300),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          appointmentsByTenant: {
            ...prev.appointmentsByTenant,
            [activeTenant.tenantId]: [
              ...(prev.appointmentsByTenant[activeTenant.tenantId] ?? []),
              payload,
            ],
          },
        }));
        notify('success', `Marcação criada para ${payload.clientName} às ${payload.startTime}.`);
        return payload;
      }

      const path = `tenants/${activeTenant.tenantId}/appointments/${id}`;
      try {
        await setDoc(doc(db, 'tenants', activeTenant.tenantId, 'appointments', id), {
          tenantId: payload.tenantId,
          ownerUid: payload.ownerUid,
          barberId: payload.barberId,
          barberName: payload.barberName,
          clientId: payload.clientId,
          clientName: payload.clientName,
          serviceId: payload.serviceId,
          serviceName: payload.serviceName,
          scheduledDate: payload.scheduledDate,
          startTime: payload.startTime,
          durationMinutes: payload.durationMinutes,
          priceCents: payload.priceCents,
          status: payload.status,
          notes: payload.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbAppointments((prev) => [...prev, payload]);
        notify('success', `Marcação criada para ${payload.clientName} às ${payload.startTime}.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, activeTenant, appointments, notify]
  );

  const updateAppointmentStatus = useCallback(
    async (appointmentId: string, status: AppointmentStatus) => {
      if (!user || !activeTenant) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          appointmentsByTenant: {
            ...prev.appointmentsByTenant,
            [activeTenant.tenantId]: (
              prev.appointmentsByTenant[activeTenant.tenantId] ?? []
            ).map((a) => (a.id === appointmentId ? { ...a, status } : a)),
          },
        }));
        notify('success', 'Estado da marcação atualizado.');
        return;
      }

      const path = `tenants/${activeTenant.tenantId}/appointments/${appointmentId}`;
      try {
        await updateDoc(doc(db, 'tenants', activeTenant.tenantId, 'appointments', appointmentId), {
          status,
          updatedAt: serverTimestamp(),
        });
        setFbAppointments((prev) =>
          prev.map((a) => (a.id === appointmentId ? { ...a, status } : a))
        );
        notify('success', 'Estado da marcação atualizado.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, activeTenant, notify]
  );

  const deleteAppointment = useCallback(
    async (appointmentId: string) => {
      if (!user || !activeTenant) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          appointmentsByTenant: {
            ...prev.appointmentsByTenant,
            [activeTenant.tenantId]: (
              prev.appointmentsByTenant[activeTenant.tenantId] ?? []
            ).filter((a) => a.id !== appointmentId),
          },
        }));
        notify('info', 'Marcação eliminada.');
        return;
      }
      const path = `tenants/${activeTenant.tenantId}/appointments/${appointmentId}`;
      try {
        await deleteDoc(doc(db, 'tenants', activeTenant.tenantId, 'appointments', appointmentId));
        setFbAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
        notify('info', 'Marcação eliminada.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, activeTenant, notify]
  );

  // --- CRUD: SaaS Plans ---
  const createPlan = useCallback(
    async (input: PlanInput): Promise<SaasPlan> => {
      if (!user) throw new Error('Inicie sessão para gerir planos SaaS.');
      const cleanMethods = Array.from(
        new Set(input.paymentMethods.filter((m): m is PaymentMethod => ALL_PAYMENT_METHODS.includes(m)))
      );
      if (cleanMethods.length === 0) {
        throw new Error('Selecione pelo menos um método de pagamento (Stripe, PayPal ou EuPago).');
      }
      const cleanFeatures = Array.from(
        new Set(input.features.map((f) => clampString(f, 140)).filter((f) => f.length >= 2))
      ).slice(0, 12);
      if (cleanFeatures.length === 0) {
        throw new Error('Adicione pelo menos uma funcionalidade (feature) ao plano.');
      }

      const planId =
        input.planId && isSafeId(input.planId.trim())
          ? input.planId.trim().slice(0, 64)
          : generateDocId('plan');

      const payload: SaasPlan = {
        id: planId,
        planId,
        ownerUid: user.uid,
        name: clampString(input.name, 80),
        targetAudience: clampString(input.targetAudience, 120),
        description: clampString(input.description || '', 320),
        priceMonthlyCents: Math.min(10000000, Math.max(0, Math.round(input.priceMonthlyCents))),
        priceQuarterlyCents: Math.min(30000000, Math.max(0, Math.round(input.priceQuarterlyCents))),
        priceAnnualCents: Math.min(120000000, Math.max(0, Math.round(input.priceAnnualCents))),
        maxAppointmentsPerMonth: Math.min(
          1000000,
          Math.max(0, Math.round(input.maxAppointmentsPerMonth))
        ),
        maxStaff: Math.min(10000, Math.max(0, Math.round(input.maxStaff))),
        paymentMethods: cleanMethods,
        features: cleanFeatures,
        highlighted: Boolean(input.highlighted),
        active: Boolean(input.active),
        sortOrder: Math.min(999, Math.max(0, Math.round(input.sortOrder || plans.length + 1))),
        createdAt: getTodayIso(),
        updatedAt: getTodayIso(),
      };

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          plans: [...prev.plans, payload],
        }));
        notify('success', `Plano "${payload.name}" criado e disponível na Landing Page.`);
        return payload;
      }

      const path = `saas_plans/${planId}`;
      try {
        await setDoc(doc(db, 'saas_plans', planId), {
          planId: payload.planId,
          ownerUid: payload.ownerUid,
          name: payload.name,
          targetAudience: payload.targetAudience,
          description: payload.description,
          priceMonthlyCents: payload.priceMonthlyCents,
          priceQuarterlyCents: payload.priceQuarterlyCents,
          priceAnnualCents: payload.priceAnnualCents,
          maxAppointmentsPerMonth: payload.maxAppointmentsPerMonth,
          maxStaff: payload.maxStaff,
          paymentMethods: payload.paymentMethods,
          features: payload.features,
          highlighted: payload.highlighted,
          active: payload.active,
          sortOrder: payload.sortOrder,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setFbPlans((prev) => [...prev, payload].sort((a, b) => a.sortOrder - b.sortOrder));
        notify('success', `Plano "${payload.name}" guardado no Firestore e publicado.`);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user, plans.length, notify]
  );

  const updatePlan = useCallback(
    async (planId: string, patch: Partial<PlanInput>) => {
      if (!user) return;
      const sanitized: Record<string, unknown> = {};
      if (patch.name !== undefined) sanitized.name = clampString(patch.name, 80);
      if (patch.targetAudience !== undefined)
        sanitized.targetAudience = clampString(patch.targetAudience, 120);
      if (patch.description !== undefined)
        sanitized.description = clampString(patch.description, 320);
      if (patch.priceMonthlyCents !== undefined)
        sanitized.priceMonthlyCents = Math.min(
          10000000,
          Math.max(0, Math.round(patch.priceMonthlyCents))
        );
      if (patch.priceQuarterlyCents !== undefined)
        sanitized.priceQuarterlyCents = Math.min(
          30000000,
          Math.max(0, Math.round(patch.priceQuarterlyCents))
        );
      if (patch.priceAnnualCents !== undefined)
        sanitized.priceAnnualCents = Math.min(
          120000000,
          Math.max(0, Math.round(patch.priceAnnualCents))
        );
      if (patch.maxAppointmentsPerMonth !== undefined)
        sanitized.maxAppointmentsPerMonth = Math.min(
          1000000,
          Math.max(0, Math.round(patch.maxAppointmentsPerMonth))
        );
      if (patch.maxStaff !== undefined)
        sanitized.maxStaff = Math.min(10000, Math.max(0, Math.round(patch.maxStaff)));
      if (patch.paymentMethods !== undefined) {
        sanitized.paymentMethods = Array.from(
          new Set(
            patch.paymentMethods.filter((m): m is PaymentMethod => ALL_PAYMENT_METHODS.includes(m))
          )
        );
      }
      if (patch.features !== undefined) {
        sanitized.features = Array.from(
          new Set(patch.features.map((f) => clampString(f, 140)).filter((f) => f.length >= 2))
        ).slice(0, 12);
      }
      if (patch.highlighted !== undefined) sanitized.highlighted = Boolean(patch.highlighted);
      if (patch.active !== undefined) sanitized.active = Boolean(patch.active);
      if (patch.sortOrder !== undefined)
        sanitized.sortOrder = Math.min(999, Math.max(0, Math.round(patch.sortOrder)));

      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          plans: prev.plans.map((p) =>
            p.planId === planId ? { ...p, ...sanitized, updatedAt: getTodayIso() } : p
          ),
        }));
        notify('success', 'Plano SaaS atualizado.');
        return;
      }

      const path = `saas_plans/${planId}`;
      try {
        await updateDoc(doc(db, 'saas_plans', planId), {
          ...sanitized,
          updatedAt: serverTimestamp(),
        });
        setFbPlans((prev) =>
          prev
            .map((p) => (p.planId === planId ? { ...p, ...sanitized } : p))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        notify('success', 'Plano SaaS atualizado no Firestore.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, notify]
  );

  const deletePlan = useCallback(
    async (planId: string) => {
      if (!user) return;
      if (user.mode === 'demo') {
        setDemoDb((prev) => ({
          ...prev,
          plans: prev.plans.filter((p) => p.planId !== planId),
        }));
        notify('info', 'Plano removido.');
        return;
      }
      const path = `saas_plans/${planId}`;
      try {
        await deleteDoc(doc(db, 'saas_plans', planId));
        setFbPlans((prev) => prev.filter((p) => p.planId !== planId));
        notify('info', 'Plano removido.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, notify]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authReady,
      loadingData,
      signingIn,
      seedingSample,
      tenants,
      activeTenantId,
      activeTenant,
      barbers,
      services,
      clients,
      appointments,
      plans,
      publishedPlans,
      toasts,
      dismissToast,
      notify,
      loginWithGoogle,
      loginAsDemoAdmin,
      logout,
      selectTenant,
      seedStarterTenantForFirebase,
      seedDefaultPlansForFirebase,
      resetDemoSandbox,
      createTenant,
      updateTenant,
      createBarber,
      updateBarber,
      deleteBarber,
      createService,
      updateService,
      deleteService,
      createClient,
      updateClient,
      deleteClient,
      createAppointment,
      updateAppointmentStatus,
      deleteAppointment,
      createPlan,
      updatePlan,
      deletePlan,
    }),
    [
      user,
      authReady,
      loadingData,
      signingIn,
      seedingSample,
      tenants,
      activeTenantId,
      activeTenant,
      barbers,
      services,
      clients,
      appointments,
      plans,
      publishedPlans,
      toasts,
      dismissToast,
      notify,
      loginWithGoogle,
      loginAsDemoAdmin,
      logout,
      selectTenant,
      seedStarterTenantForFirebase,
      seedDefaultPlansForFirebase,
      resetDemoSandbox,
      createTenant,
      updateTenant,
      createBarber,
      updateBarber,
      deleteBarber,
      createService,
      updateService,
      deleteService,
      createClient,
      updateClient,
      deleteClient,
      createAppointment,
      updateAppointmentStatus,
      deleteAppointment,
      createPlan,
      updatePlan,
      deletePlan,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
