-- Najbair Postgres schema (migration target for the JSON-store MVP).
-- Money is integer minor units (kobo for NGN, halalas for SAR).
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
  phone TEXT, password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL, destination TEXT, start_date DATE, end_date DATE,
  status TEXT NOT NULL DEFAULT 'planning',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS quotes (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id),
  trip_id UUID REFERENCES trips(id), sku TEXT NOT NULL,
  service_type TEXT NOT NULL CHECK (service_type IN ('flight','hotel','transfer')),
  provider TEXT NOT NULL, title TEXT NOT NULL, quantity INT NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'NGN', sample BOOLEAN NOT NULL DEFAULT true,
  customer_amount_minor BIGINT NOT NULL, supplier_amount_minor BIGINT NOT NULL,
  payment_fee_minor BIGINT NOT NULL DEFAULT 0, margin_minor BIGINT NOT NULL,
  supplier_original JSONB, pricing_basis TEXT, ngn_per_sar NUMERIC,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','used','expired')),
  expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ, booking_id UUID,
  details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id),
  trip_id UUID REFERENCES trips(id), order_id UUID, quote_id UUID REFERENCES quotes(id), sku TEXT,
  service_type TEXT NOT NULL CHECK (service_type IN ('flight','hotel','transfer')),
  title TEXT NOT NULL, provider TEXT NOT NULL, provider_ref TEXT, provider_status TEXT,
  status TEXT NOT NULL, reference TEXT UNIQUE NOT NULL, details JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY, user_id UUID NOT NULL REFERENCES users(id),
  booking_id UUID NOT NULL REFERENCES bookings(id), quote_id UUID REFERENCES quotes(id), reference TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL, currency TEXT NOT NULL DEFAULT 'NGN',
  customer_amount_minor BIGINT NOT NULL, supplier_amount_minor BIGINT NOT NULL,
  payment_fee_minor BIGINT NOT NULL DEFAULT 0, margin_minor BIGINT NOT NULL,
  supplier_original JSONB, payment_provider_ref TEXT, paid_at TIMESTAMPTZ, refunded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ledger (
  id UUID PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(id),
  booking_id UUID NOT NULL REFERENCES bookings(id), user_id UUID NOT NULL REFERENCES users(id),
  type TEXT NOT NULL, direction TEXT NOT NULL CHECK (direction IN ('credit','debit')),
  amount_minor BIGINT NOT NULL, currency TEXT NOT NULL DEFAULT 'NGN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id UUID PRIMARY KEY, delivery_id TEXT UNIQUE NOT NULL, provider TEXT NOT NULL,
  event_type TEXT, booking_ref TEXT, provider_status TEXT, environment TEXT,
  matched_booking_id UUID, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS payment_events (
  id UUID PRIMARY KEY, event_id TEXT UNIQUE NOT NULL, type TEXT NOT NULL,
  order_id UUID NOT NULL REFERENCES orders(id), provider_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_provider_ref ON bookings(provider_ref);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_ledger_order ON ledger(order_id);
CREATE INDEX IF NOT EXISTS idx_quotes_user ON quotes(user_id);
