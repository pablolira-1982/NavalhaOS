-- ============================================================================
-- NavalhaOS — Schema PostgreSQL Multi-Tenant (Isolamento por tenant_id)
-- Compatível com PostgreSQL 15+
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Função auxiliar para atualizar automaticamente a coluna updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 1. Utilizadores (Firebase OAuth 2.0 + Conta Administrativa demo@barber.com)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid  VARCHAR(128) NOT NULL UNIQUE,
  email         VARCHAR(160) NOT NULL UNIQUE,
  full_name     VARCHAR(120) NOT NULL,
  role          VARCHAR(24)  NOT NULL DEFAULT 'owner'
                CHECK (role IN ('super_admin', 'admin', 'owner', 'staff')),
  avatar_url    VARCHAR(300),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Barbearias (Tenants) — Morada completa, contactos e tenant_id único
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenants (
  tenant_id           VARCHAR(64)  PRIMARY KEY
                      CHECK (tenant_id ~ '^[a-zA-Z0-9_\-]+$' AND char_length(tenant_id) >= 3),
  owner_user_id       UUID         NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name                VARCHAR(120) NOT NULL,
  address_street      VARCHAR(160) NOT NULL,
  address_complement  VARCHAR(100),
  address_city        VARCHAR(80)  NOT NULL,
  address_postal_code VARCHAR(24)  NOT NULL,
  address_country     VARCHAR(60)  NOT NULL DEFAULT 'Portugal',
  phone               VARCHAR(32)  NOT NULL,
  email               VARCHAR(160) NOT NULL,
  status              VARCHAR(16)  NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active', 'inactive')),
  created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenants_owner ON tenants (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON tenants (status);

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Vínculos de Acesso Multi-Tenant (RBAC por Barbearia)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenant_memberships (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   VARCHAR(64) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        VARCHAR(24) NOT NULL DEFAULT 'manager'
              CHECK (role IN ('owner', 'admin', 'manager', 'barber')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_memberships_user ON tenant_memberships (user_id);

-- ----------------------------------------------------------------------------
-- 4. Profissionais (Barbeiros) vinculados a um tenant_id
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS barbers (
  id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        VARCHAR(64)  NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  name             VARCHAR(100) NOT NULL,
  email            VARCHAR(160) NOT NULL,
  phone            VARCHAR(32)  NOT NULL,
  bio              VARCHAR(320),
  commission_rate  NUMERIC(5,2) NOT NULL DEFAULT 45.00
                   CHECK (commission_rate >= 0 AND commission_rate <= 100),
  experience_level VARCHAR(24)  NOT NULL DEFAULT 'Especialista'
                   CHECK (experience_level IN ('Especialista', 'Sénior', 'Master')),
  avatar_url       VARCHAR(300),
  active           BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, email)
);

CREATE INDEX IF NOT EXISTS idx_barbers_tenant ON barbers (tenant_id, active);

CREATE TRIGGER trg_barbers_updated_at
  BEFORE UPDATE ON barbers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Especialidades de cada Profissional (Normalizadas por tenant_id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS barber_specialties (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       VARCHAR(64) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  barber_id       UUID        NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  specialty_name  VARCHAR(60) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, barber_id, specialty_name)
);

CREATE INDEX IF NOT EXISTS idx_barber_specialties_tenant_name
  ON barber_specialties (tenant_id, specialty_name);
CREATE INDEX IF NOT EXISTS idx_barber_specialties_barber
  ON barber_specialties (barber_id);

-- ----------------------------------------------------------------------------
-- 6. Catálogo de Serviços, Preços e Durações
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS services (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         VARCHAR(64)  NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  name              VARCHAR(100) NOT NULL,
  specialty_tag     VARCHAR(60)  NOT NULL,
  duration_minutes  INTEGER      NOT NULL CHECK (duration_minutes >= 5 AND duration_minutes <= 360),
  price_cents       INTEGER      NOT NULL CHECK (price_cents >= 0 AND price_cents <= 1000000),
  active            BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_services_tenant ON services (tenant_id, active);

CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON services
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Base de Clientes (Isolada por tenant_id)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clients (
  id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   VARCHAR(64)  NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(32)  NOT NULL,
  email       VARCHAR(160),
  notes       VARCHAR(400),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_tenant_name ON clients (tenant_id, name);
CREATE INDEX IF NOT EXISTS idx_clients_tenant_phone ON clients (tenant_id, phone);

CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Agenda de Marcações por Profissional
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         VARCHAR(64)  NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  barber_id         UUID         NOT NULL REFERENCES barbers(id) ON DELETE RESTRICT,
  client_id         UUID         NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
  service_id        UUID         NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  scheduled_date    DATE         NOT NULL,
  start_time        TIME         NOT NULL,
  duration_minutes  INTEGER      NOT NULL CHECK (duration_minutes >= 5 AND duration_minutes <= 360),
  price_cents       INTEGER      NOT NULL CHECK (price_cents >= 0 AND price_cents <= 1000000),
  status            VARCHAR(16)  NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled')),
  notes             VARCHAR(300),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_tenant_date
  ON appointments (tenant_id, scheduled_date, start_time);
CREATE INDEX IF NOT EXISTS idx_appointments_barber_schedule
  ON appointments (tenant_id, barber_id, scheduled_date, status);
CREATE INDEX IF NOT EXISTS idx_appointments_client_history
  ON appointments (tenant_id, client_id, scheduled_date DESC);

CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. Row-Level Security (RLS) Multi-Tenant por Sessão (app.current_tenant_id)
-- No backend, execute por transação: SET LOCAL app.current_tenant_id = 'tn_...';
-- ----------------------------------------------------------------------------
ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE barber_specialties ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_barbers ON barbers
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_barber_specialties ON barber_specialties
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_services ON services
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_clients ON clients
  USING (tenant_id = current_setting('app.current_tenant_id', true));

CREATE POLICY tenant_isolation_appointments ON appointments
  USING (tenant_id = current_setting('app.current_tenant_id', true));

-- ----------------------------------------------------------------------------
-- 10. Planos SaaS Dinâmicos (Mensal, Trimestral e Anual em Euros €)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS saas_plans (
  id                         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                       VARCHAR(64)  NOT NULL UNIQUE
                             CHECK (slug ~ '^[a-zA-Z0-9_\-]+$'),
  name                       VARCHAR(80)  NOT NULL,
  target_audience            VARCHAR(120) NOT NULL,
  description                VARCHAR(320),
  currency                   CHAR(3)      NOT NULL DEFAULT 'EUR',
  price_monthly_cents        INTEGER      NOT NULL CHECK (price_monthly_cents >= 0),
  price_quarterly_cents      INTEGER      NOT NULL CHECK (price_quarterly_cents >= 0),
  price_annual_cents         INTEGER      NOT NULL CHECK (price_annual_cents >= 0),
  max_appointments_per_month INTEGER      NOT NULL DEFAULT 0
                             CHECK (max_appointments_per_month >= 0), -- 0 = Ilimitado
  max_staff                  INTEGER      NOT NULL DEFAULT 0
                             CHECK (max_staff >= 0), -- 0 = Ilimitado
  payment_methods            TEXT[]       NOT NULL DEFAULT ARRAY['stripe', 'paypal', 'eupago']
                             CHECK (payment_methods <@ ARRAY['stripe', 'paypal', 'eupago']::TEXT[] AND cardinality(payment_methods) >= 1),
  features                   TEXT[]       NOT NULL DEFAULT ARRAY[]::TEXT[]
                             CHECK (cardinality(features) <= 12),
  highlighted                BOOLEAN      NOT NULL DEFAULT FALSE,
  active                     BOOLEAN      NOT NULL DEFAULT TRUE,
  sort_order                 INTEGER      NOT NULL DEFAULT 1,
  created_at                 TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at                 TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saas_plans_active_order ON saas_plans (active, sort_order);

CREATE TRIGGER trg_saas_plans_updated_at
  BEFORE UPDATE ON saas_plans
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. Subscrições de Tenants (Vínculo ao Plano + Gateway de Pagamento)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenant_subscriptions (
  id                       UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                VARCHAR(64) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  plan_id                  UUID        NOT NULL REFERENCES saas_plans(id) ON DELETE RESTRICT,
  billing_cycle            VARCHAR(16) NOT NULL CHECK (billing_cycle IN ('monthly', 'quarterly', 'annual')),
  payment_gateway          VARCHAR(16) NOT NULL CHECK (payment_gateway IN ('stripe', 'paypal', 'eupago')),
  external_subscription_id VARCHAR(160),
  status                   VARCHAR(20) NOT NULL DEFAULT 'active'
                           CHECK (status IN ('trialing', 'active', 'past_due', 'cancelled')),
  current_period_start     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end       TIMESTAMPTZ NOT NULL,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id)
);

CREATE TRIGGER trg_tenant_subscriptions_updated_at
  BEFORE UPDATE ON tenant_subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE tenant_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_subscriptions ON tenant_subscriptions
  USING (tenant_id = current_setting('app.current_tenant_id', true));

