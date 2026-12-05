export type AuthMode = 'firebase' | 'demo';

export type ExperienceLevel = 'Especialista' | 'Sénior' | 'Master';

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export type NavSection =
  | 'overview'
  | 'tenants'
  | 'barbers'
  | 'services'
  | 'schedule'
  | 'clients'
  | 'reports'
  | 'plans';

export type BillingCycle = 'monthly' | 'quarterly' | 'annual';

export type PaymentMethod = 'stripe' | 'paypal' | 'eupago';

export interface SaasPlan {
  id: string;
  planId: string;
  ownerUid: string;
  name: string;
  targetAudience: string;
  description?: string;
  priceMonthlyCents: number;
  priceQuarterlyCents: number;
  priceAnnualCents: number;
  maxAppointmentsPerMonth: number; // 0 = Ilimitado
  maxStaff: number; // 0 = Ilimitado
  paymentMethods: PaymentMethod[];
  features: string[];
  highlighted: boolean;
  active: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export const PAYMENT_METHOD_INFO: Record<
  PaymentMethod,
  { label: string; subtitle: string; methods: string }
> = {
  stripe: {
    label: 'Stripe',
    subtitle: 'Cartões de Crédito, Débito & SEPA',
    methods: 'Visa · Mastercard · Apple Pay · Débito Direto SEPA',
  },
  paypal: {
    label: 'PayPal',
    subtitle: 'Subscrições Recorrentes & Conta PayPal',
    methods: 'Saldo PayPal · Cartões associados · Proteção ao comprador',
  },
  eupago: {
    label: 'EuPago',
    subtitle: 'Pagamentos Locais em Portugal',
    methods: 'MB WAY · Referência Multibanco · Payshop',
  },
};

export const ALL_PAYMENT_METHODS: PaymentMethod[] = ['stripe', 'paypal', 'eupago'];

export const BILLING_CYCLE_INFO: Record<
  BillingCycle,
  { label: string; suffix: string; months: number }
> = {
  monthly: { label: 'Mensal', suffix: '/mês', months: 1 },
  quarterly: { label: 'Trimestral', suffix: '/trimestre', months: 3 },
  annual: { label: 'Anual', suffix: '/ano', months: 12 },
};

export function getPlanCyclePriceCents(plan: SaasPlan, cycle: BillingCycle): number {
  if (cycle === 'quarterly') return plan.priceQuarterlyCents;
  if (cycle === 'annual') return plan.priceAnnualCents;
  return plan.priceMonthlyCents;
}

export function getPlanMonthlyEquivalentCents(plan: SaasPlan, cycle: BillingCycle): number {
  const total = getPlanCyclePriceCents(plan, cycle);
  const months = BILLING_CYCLE_INFO[cycle].months;
  return Math.round(total / months);
}

export function getPlanCycleSavingsPct(plan: SaasPlan, cycle: BillingCycle): number {
  if (cycle === 'monthly' || plan.priceMonthlyCents <= 0) return 0;
  const full = plan.priceMonthlyCents * BILLING_CYCLE_INFO[cycle].months;
  const discounted = getPlanCyclePriceCents(plan, cycle);
  if (discounted >= full) return 0;
  return Math.round(((full - discounted) / full) * 100);
}

export function formatLimitLabel(limitValue: number, unit: string): string {
  if (limitValue <= 0) return `${unit} ilimitados`;
  return `Até ${limitValue.toLocaleString('pt-PT')} ${unit}`;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'admin';
  mode: AuthMode;
  photoURL?: string;
}

export interface Tenant {
  id: string;
  tenantId: string;
  ownerUid: string;
  name: string;
  addressStreet: string;
  addressComplement?: string;
  addressCity: string;
  addressPostalCode: string;
  addressCountry: string;
  phone: string;
  email: string;
  status: 'active' | 'inactive';
  createdAt?: string;
  updatedAt?: string;
}

export interface Barber {
  id: string;
  tenantId: string;
  ownerUid: string;
  name: string;
  email: string;
  phone: string;
  bio?: string;
  commissionRate: number;
  specialties: string[];
  experienceLevel: ExperienceLevel;
  avatarUrl?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ServiceItem {
  id: string;
  tenantId: string;
  ownerUid: string;
  name: string;
  specialtyTag: string;
  durationMinutes: number;
  priceCents: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Client {
  id: string;
  tenantId: string;
  ownerUid: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Appointment {
  id: string;
  tenantId: string;
  ownerUid: string;
  barberId: string;
  barberName: string;
  clientId: string;
  clientName: string;
  serviceId: string;
  serviceName: string;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMinutes: number;
  priceCents: number;
  status: AppointmentStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export const COMMON_SPECIALTIES: string[] = [
  'Degradê Navalhado',
  'Skin Fade',
  'Barboterapia com Toalha Quente',
  'Corte Clássico à Tesoura',
  'Design de Barba',
  'Corte Executivo',
  'Camuflagem de Grisalhos',
  'Barba Tradicional',
  'Acabamento Geométrico',
  'Tratamento Capilar',
];

export const EXPERIENCE_LEVELS: ExperienceLevel[] = ['Especialista', 'Sénior', 'Master'];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  completed: 'Concluída',
  cancelled: 'Cancelada',
};

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('pt-PT', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100);
}

export function formatFullAddress(t: Tenant): string {
  const parts = [
    t.addressStreet,
    t.addressComplement?.trim() ? t.addressComplement : null,
    `${t.addressPostalCode} ${t.addressCity}`,
    t.addressCountry,
  ].filter(Boolean);
  return parts.join(', ');
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatShortDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function slugifyTenantId(name: string): string {
  const clean = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `tn_${clean || 'barbearia'}_${suffix}`;
}

export function generateDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36).slice(-5);
  return `${prefix}_${ts}_${rand}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}
