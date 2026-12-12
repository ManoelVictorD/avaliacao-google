import { createHash, randomBytes } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { DbClient } from "./db.js";
import { newId } from "./db.js";

export const SESSION_COOKIE = "avaliabem_session";

export type SessionUser = { userId: string; businessId: string; email: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: DbClient,
  user: { id: string },
  ttlMs: number,
): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  await db.query(
    `INSERT INTO sessions (id, business_user_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [newId(), user.id, hashToken(token), expiresAt],
  );
  return token;
}

export async function getSessionUser(
  db: DbClient,
  token: string | undefined,
): Promise<SessionUser | null> {
  if (!token) return null;
  const { rows } = await db.query(
    `SELECT u.id AS user_id, u.business_id, u.email, s.expires_at
     FROM sessions s JOIN business_users u ON u.id = s.business_user_id
     WHERE s.token_hash = $1`,
    [hashToken(token)],
  );
  const row = rows[0] as { user_id: string; business_id: string; email: string; expires_at: string } | undefined;
  if (!row) return null;
  const expiresMs = new Date(row.expires_at).getTime();
  // expires_at inválido no banco nunca expirava (NaN <= now é falso).
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) return null;
  return { userId: row.user_id, businessId: row.business_id, email: row.email };
}

export async function destroySession(db: DbClient, token: string | undefined): Promise<void> {
  if (!token) return;
  await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)]);
}

export async function destroyAllUserSessions(db: DbClient, userId: string): Promise<void> {
  await db.query(`DELETE FROM sessions WHERE business_user_id = $1`, [userId]);
}

/** Lê o token da sessão do cookie (ou do header Authorization: Bearer). */
export function readSessionToken(req: FastifyRequest): string | undefined {
  const fromCookie = (req.cookies as Record<string, string> | undefined)?.[SESSION_COOKIE];
  if (fromCookie) return fromCookie;
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice("Bearer ".length);
  return undefined;
}
