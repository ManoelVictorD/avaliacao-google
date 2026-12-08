-- AvaliaBem — migration 001 (Postgres 16)
-- Aplicada automaticamente pelo servidor na subida (src/db.ts) e também
-- disponível aqui para revisão/auditoria. O mesmo SQL roda no banco em
-- memória (pg-mem) usado na demo e nos testes.
CREATE TABLE IF NOT EXISTS businesses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  google_url TEXT NOT NULL,
  thank_you_message TEXT NOT NULL DEFAULT 'Obrigado pela sua avaliação!',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS business_users (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  totp_secret TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL,
  author_name TEXT,
  destination TEXT NOT NULL CHECK (destination IN ('google', 'private')),
  ip_hash TEXT NOT NULL,
  alert_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  business_user_id TEXT NOT NULL REFERENCES business_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  business_id TEXT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reviews_business_created
  ON reviews (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_business_destination
  ON reviews (business_id, destination);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
  ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_audit_business_created
  ON audit_log (business_id, created_at DESC);
