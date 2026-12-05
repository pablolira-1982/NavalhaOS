-- ============================================================================
-- NavalhaOS — Dados Iniciais de Demonstração (Conta demo@barber.com)
-- Execute após database/schema.sql
-- ============================================================================

BEGIN;

-- 1. Conta administrativa demo@barber.com
INSERT INTO users (firebase_uid, email, full_name, role)
VALUES ('demo_admin_barber', 'demo@barber.com', 'Administrador Demo', 'super_admin')
ON CONFLICT (email) DO NOTHING;

-- 2. Dois Tenants (Barbearias) de demonstração
INSERT INTO tenants (
  tenant_id, owner_user_id, name,
  address_street, address_complement, address_city, address_postal_code, address_country,
  phone, email, status
)
SELECT
  'tn_atelier_lisboa', id, 'Atelier Navalha — Chiado',
  'Rua Garrett, 84', '1.º Esquerdo, Chiado', 'Lisboa', '1200-204', 'Portugal',
  '+351 213 460 892', 'chiado@ateliernavalha.pt', 'active'
FROM users WHERE email = 'demo@barber.com'
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO tenants (
  tenant_id, owner_user_id, name,
  address_street, address_complement, address_city, address_postal_code, address_country,
  phone, email, status
)
SELECT
  'tn_oficina_porto', id, 'Oficina Corte Fino — Cedofeita',
  'Rua de Cedofeita, 312', 'Loja B, Galeria Norte', 'Porto', '4050-174', 'Portugal',
  '+351 222 084 510', 'porto@oficinacortefino.pt', 'active'
FROM users WHERE email = 'demo@barber.com'
ON CONFLICT (tenant_id) DO NOTHING;

-- 3. Vínculos de acesso do administrador aos tenants
INSERT INTO tenant_memberships (tenant_id, user_id, role)
SELECT t.tenant_id, u.id, 'owner'
FROM tenants t
JOIN users u ON u.email = 'demo@barber.com'
WHERE t.tenant_id IN ('tn_atelier_lisboa', 'tn_oficina_porto')
ON CONFLICT (tenant_id, user_id) DO NOTHING;

-- 4. Profissionais e Especialidades (Tenant Lisboa)
SET LOCAL app.current_tenant_id = 'tn_atelier_lisboa';

INSERT INTO barbers (tenant_id, name, email, phone, bio, commission_rate, experience_level)
VALUES
  ('tn_atelier_lisboa', 'Ricardo Mendes', 'ricardo@ateliernavalha.pt', '+351 912 340 118',
   '14 anos de experiência em barbearia clássica europeia e rituais de toalha quente.', 50.00, 'Master'),
  ('tn_atelier_lisboa', 'Diogo Ferreira', 'diogo@ateliernavalha.pt', '+351 916 802 441',
   'Especialista em transições de alta precisão, skin fade e desenho geométrico de barba.', 45.00, 'Sénior'),
  ('tn_atelier_lisboa', 'Tiago Vasconcelos', 'tiago@ateliernavalha.pt', '+351 934 219 770',
   'Focado em cortes executivos, camuflagem subtil de grisalhos e tratamento capilar.', 45.00, 'Especialista')
ON CONFLICT (tenant_id, email) DO NOTHING;

INSERT INTO barber_specialties (tenant_id, barber_id, specialty_name)
SELECT 'tn_atelier_lisboa', b.id, s.specialty_name
FROM barbers b
JOIN (
  VALUES
    ('ricardo@ateliernavalha.pt', 'Degradê Navalhado'),
    ('ricardo@ateliernavalha.pt', 'Barboterapia com Toalha Quente'),
    ('ricardo@ateliernavalha.pt', 'Corte Clássico à Tesoura'),
    ('diogo@ateliernavalha.pt', 'Skin Fade'),
    ('diogo@ateliernavalha.pt', 'Design de Barba'),
    ('diogo@ateliernavalha.pt', 'Acabamento Geométrico'),
    ('tiago@ateliernavalha.pt', 'Corte Executivo'),
    ('tiago@ateliernavalha.pt', 'Camuflagem de Grisalhos'),
    ('tiago@ateliernavalha.pt', 'Barba Tradicional')
) AS s(email, specialty_name) ON b.email = s.email
WHERE b.tenant_id = 'tn_atelier_lisboa'
ON CONFLICT (tenant_id, barber_id, specialty_name) DO NOTHING;

INSERT INTO services (tenant_id, name, specialty_tag, duration_minutes, price_cents)
VALUES
  ('tn_atelier_lisboa', 'Corte Assinatura & Lavagem', 'Corte Clássico à Tesoura', 45, 2800),
  ('tn_atelier_lisboa', 'Degradê Navalhado de Precisão', 'Degradê Navalhado', 45, 3000),
  ('tn_atelier_lisboa', 'Ritual Barboterapia Toalha Quente', 'Barboterapia com Toalha Quente', 35, 2400),
  ('tn_atelier_lisboa', 'Combo Corte + Barba Completa', 'Design de Barba', 75, 4600);

INSERT INTO clients (tenant_id, name, phone, email, notes)
VALUES
  ('tn_atelier_lisboa', 'Henrique Almeida', '+351 914 220 819', 'henrique.almeida@email.pt', 'Prefere degradê médio com acabamento à navalha.'),
  ('tn_atelier_lisboa', 'Duarte Silveira', '+351 936 781 204', 'duarte.silveira@email.pt', 'Pele sensível — usar bálsamo calmante sem álcool.');

-- 5. Profissionais e Especialidades (Tenant Porto)
SET LOCAL app.current_tenant_id = 'tn_oficina_porto';

INSERT INTO barbers (tenant_id, name, email, phone, bio, commission_rate, experience_level)
VALUES
  ('tn_oficina_porto', 'André Nogueira', 'andre@oficinacortefino.pt', '+351 918 552 310',
   'Especialista em tesoura clássica e modelação de barbas longas.', 50.00, 'Master'),
  ('tn_oficina_porto', 'Miguel Azevedo', 'miguel@oficinacortefino.pt', '+351 925 610 902',
   'Referência em degradê navalhado e acabamentos contemporâneos.', 45.00, 'Sénior')
ON CONFLICT (tenant_id, email) DO NOTHING;

INSERT INTO barber_specialties (tenant_id, barber_id, specialty_name)
SELECT 'tn_oficina_porto', b.id, s.specialty_name
FROM barbers b
JOIN (
  VALUES
    ('andre@oficinacortefino.pt', 'Corte Clássico à Tesoura'),
    ('andre@oficinacortefino.pt', 'Barba Tradicional'),
    ('miguel@oficinacortefino.pt', 'Degradê Navalhado'),
    ('miguel@oficinacortefino.pt', 'Skin Fade')
) AS s(email, specialty_name) ON b.email = s.email
WHERE b.tenant_id = 'tn_oficina_porto'
ON CONFLICT (tenant_id, barber_id, specialty_name) DO NOTHING;

-- 6. Planos SaaS Dinâmicos em Euros (€)
INSERT INTO saas_plans (
  slug, name, target_audience, description, currency,
  price_monthly_cents, price_quarterly_cents, price_annual_cents,
  max_appointments_per_month, max_staff, payment_methods, features,
  highlighted, active, sort_order
)
VALUES
  (
    'essencial', 'Essencial', 'Para barbearias independentes',
    'Tudo o que precisa para organizar agenda, clientes e especialidades da equipa numa unidade.',
    'EUR', 2900, 7900, 29000, 300, 3,
    ARRAY['stripe', 'eupago'],
    ARRAY[
      '1 unidade com Tenant ID dedicado',
      'Cadastro completo de morada e contactos',
      'Especialidades técnicas por profissional',
      'Base de clientes com histórico de visitas'
    ],
    FALSE, TRUE, 1
  ),
  (
    'profissional', 'Profissional', 'Para barbearias em crescimento',
    'Automação completa de agenda, relatórios de comissões e cobrança multicanal europeia.',
    'EUR', 5900, 15900, 59000, 1500, 10,
    ARRAY['stripe', 'paypal', 'eupago'],
    ARRAY[
      'Até 3 unidades com isolamento multi-tenant',
      'Agenda por barbeiro com deteção de conflitos',
      'Relatórios de receita e cálculo de comissões',
      'Integração Stripe, PayPal e EuPago (MB WAY / Multibanco)',
      'Suporte prioritário por e-mail'
    ],
    TRUE, TRUE, 2
  ),
  (
    'rede-franquias', 'Rede & Franquias', 'Para grupos multi-unidade',
    'Controlo centralizado sem limites de agendamentos ou colaboradores com gestão de múltiplos tenants.',
    'EUR', 11900, 31900, 119000, 0, 0,
    ARRAY['stripe', 'paypal', 'eupago'],
    ARRAY[
      'Unidades e Tenants ilimitados no painel central',
      'Agendamentos e colaboradores sem limite',
      'Consolidação financeira por barbearia e barbeiro',
      'Todos os métodos de pagamento (Stripe, PayPal e EuPago)',
      'Onboarding assistido e SLA dedicado'
    ],
    FALSE, TRUE, 3
  )
ON CONFLICT (slug) DO NOTHING;

COMMIT;

