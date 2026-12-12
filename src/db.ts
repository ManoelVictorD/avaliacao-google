import { randomUUID } from "node:crypto";
import { DataType, newDb } from "pg-mem";
import pg from "pg";

export type DbClient = {
  query: (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[]; rowCount: number }>;
};

export type Db = {
  client: DbClient;
  /** "postgres" em produção (DATABASE_URL) ou "memory" na demo. */
  mode: "postgres" | "memory";
  close: () => Promise<void>;
};

const MIGRATION_SQL = `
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
  totp_pending_secret TEXT,
  totp_pending_expires_at TIMESTAMPTZ,
  totp_last_step BIGINT,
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

ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_pending_secret TEXT;
ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_pending_expires_at TIMESTAMPTZ;
ALTER TABLE business_users ADD COLUMN IF NOT EXISTS totp_last_step BIGINT;

CREATE INDEX IF NOT EXISTS idx_reviews_business_created
  ON reviews (business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_business_destination
  ON reviews (business_id, destination);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
  ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_audit_business_created
  ON audit_log (business_id, created_at DESC);
`;

/** Gera um id opaco (UUID v4) — nunca sequencial, nunca adivinhável. */
export function newId(): string {
  return randomUUID();
}

export async function createDb(databaseUrl: string): Promise<Db> {
  if (databaseUrl) {
    const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
    const client: DbClient = {
      query: async (text, params) => {
        const res = await pool.query(text, (params as unknown[]) ?? []);
        return { rows: res.rows as Record<string, unknown>[], rowCount: res.rowCount ?? 0 };
      },
    };
    await client.query(MIGRATION_SQL);
    return {
      client,
      mode: "postgres",
      close: async () => {
        await pool.end();
      },
    };
  }

  // Demonstração: Postgres em memória (pg-mem), mesmo SQL, sem Docker.
  const mem = newDb({ autoCreateForeignKeyIndices: true });
  mem.public.registerFunction({
    name: "now",
    returns: DataType.timestamp,
    implementation: () => new Date(),
  });
  const { Pool } = mem.adapters.createPg();
  const pool = new Pool();
  const client: DbClient = {
    query: async (text, params) => {
      const res = await pool.query(text, (params as unknown[]) ?? []);
      return { rows: res.rows as Record<string, unknown>[], rowCount: res.rowCount ?? 0 };
    },
  };
  await client.query(MIGRATION_SQL);
  return {
    client,
    mode: "memory",
    close: async () => {
      await pool.end();
    },
  };
}
