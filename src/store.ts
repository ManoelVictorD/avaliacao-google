import type { DbClient } from "./db.js";
import { newId } from "./db.js";

/** LIMIT sempre inteiro clampado — NaN/negativo nunca vira erro SQL. */
export function clampLimit(limit: number, max = 10_000): number {
  if (!Number.isFinite(limit)) return 100;
  return Math.min(Math.max(Math.floor(limit), 1), max);
}

export type Business = {
  id: string;
  slug: string;
  name: string;
  google_url: string;
  thank_you_message: string;
  created_at: string;
};

export type BusinessUser = {
  id: string;
  business_id: string;
  email: string;
  password_hash: string;
  totp_secret: string | null;
};

export type ReviewRow = {
  id: string;
  business_id: string;
  rating: number;
  comment: string;
  author_name: string | null;
  destination: "google" | "private";
  alert_acknowledged: boolean;
  created_at: string;
};

export type AlertRow = {
  id: string;
  rating: number;
  comment: string;
  author_name: string | null;
  created_at: string;
};

export async function getBusinessBySlug(db: DbClient, slug: string): Promise<Business | null> {
  const { rows } = await db.query(`SELECT * FROM businesses WHERE slug = $1`, [slug]);
  return (rows[0] as Business | undefined) ?? null;
}

export async function getBusinessById(db: DbClient, id: string): Promise<Business | null> {
  const { rows } = await db.query(`SELECT * FROM businesses WHERE id = $1`, [id]);
  return (rows[0] as Business | undefined) ?? null;
}

export async function createBusiness(
  db: DbClient,
  input: { name: string; slug: string; googleUrl: string },
): Promise<Business> {
  const id = newId();
  const { rows } = await db.query(
    `INSERT INTO businesses (id, slug, name, google_url)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [id, input.slug, input.name, input.googleUrl],
  );
  return rows[0] as Business;
}

export async function updateBusiness(
  db: DbClient,
  id: string,
  patch: { name?: string; googleUrl?: string; thankYouMessage?: string },
): Promise<Business | null> {
  const current = await getBusinessById(db, id);
  if (!current) return null;
  const name = patch.name ?? current.name;
  const googleUrl = patch.googleUrl ?? current.google_url;
  const thankYou = patch.thankYouMessage ?? current.thank_you_message;
  const { rows } = await db.query(
    `UPDATE businesses SET name = $1, google_url = $2, thank_you_message = $3,
       updated_at = now() WHERE id = $4 RETURNING *`,
    [name, googleUrl, thankYou, id],
  );
  return rows[0] as Business;
}

export async function getUserByEmail(db: DbClient, email: string): Promise<BusinessUser | null> {
  const { rows } = await db.query(`SELECT * FROM business_users WHERE email = $1`, [email]);
  return (rows[0] as BusinessUser | undefined) ?? null;
}

export async function createBusinessUser(
  db: DbClient,
  input: { businessId: string; email: string; passwordHash: string },
): Promise<BusinessUser> {
  const id = newId();
  const { rows } = await db.query(
    `INSERT INTO business_users (id, business_id, email, password_hash)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [id, input.businessId, input.email, input.passwordHash],
  );
  return rows[0] as BusinessUser;
}

export async function setUserTotpSecret(db: DbClient, userId: string, secret: string | null): Promise<void> {
  await db.query(`UPDATE business_users SET totp_secret = $1 WHERE id = $2`, [secret, userId]);
}

export type TotpState = {
  passwordHash: string;
  totpSecret: string | null;
  pendingSecret: string | null;
  pendingExpiresAt: string | null;
  lastStep: number | null;
};

export async function getUserTotpState(db: DbClient, userId: string): Promise<TotpState | null> {
  const { rows } = await db.query(
    `SELECT password_hash, totp_secret, totp_pending_secret, totp_pending_expires_at, totp_last_step
     FROM business_users WHERE id = $1`,
    [userId],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    passwordHash: String(r.password_hash),
    totpSecret: (r.totp_secret as string | null) ?? null,
    pendingSecret: (r.totp_pending_secret as string | null) ?? null,
    pendingExpiresAt: r.totp_pending_expires_at ? String(r.totp_pending_expires_at) : null,
    lastStep: r.totp_last_step === null || r.totp_last_step === undefined ? null : Number(r.totp_last_step),
  };
}

export async function setPendingTotpSecret(db: DbClient, userId: string, secret: string, expiresAt: string): Promise<void> {
  await db.query(
    `UPDATE business_users SET totp_pending_secret = $1, totp_pending_expires_at = $2 WHERE id = $3`,
    [secret, expiresAt, userId],
  );
}

/** Ativa o segredo pendente e registra o passo aceito (anti-replay). */
export async function activateTotpSecret(db: DbClient, userId: string, secret: string, step: number): Promise<void> {
  await db.query(
    `UPDATE business_users
     SET totp_secret = $1, totp_pending_secret = NULL, totp_pending_expires_at = NULL, totp_last_step = $2
     WHERE id = $3`,
    [secret, step, userId],
  );
}

/**
 * Consome um passo TOTP: só aceita passo maior que o último aceito.
 * UPDATE condicional = atômico mesmo com logins concorrentes.
 */
export async function claimTotpStep(db: DbClient, userId: string, step: number): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE business_users SET totp_last_step = $1
     WHERE id = $2 AND (totp_last_step IS NULL OR totp_last_step < $1)`,
    [step, userId],
  );
  return rowCount > 0;
}

export async function setUserPasswordHash(db: DbClient, userId: string, hash: string): Promise<void> {
  await db.query(`UPDATE business_users SET password_hash = $1 WHERE id = $2`, [hash, userId]);
}

export async function insertReview(
  db: DbClient,
  input: {
    businessId: string;
    rating: number;
    comment: string;
    authorName: string | null;
    destination: "google" | "private";
    ipHash: string;
  },
): Promise<ReviewRow> {
  const id = newId();
  const { rows } = await db.query(
    `INSERT INTO reviews (id, business_id, rating, comment, author_name, destination, ip_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [id, input.businessId, input.rating, input.comment, input.authorName, input.destination, input.ipHash],
  );
  return rows[0] as ReviewRow;
}

export async function listReviews(
  db: DbClient,
  businessId: string,
  filter: "all" | "google" | "private",
  limit = 100,
): Promise<ReviewRow[]> {
  const where = filter === "all" ? "" : `AND destination = $2`;
  const params: unknown[] = [businessId];
  if (filter !== "all") params.push(filter);
  const { rows } = await db.query(
    `SELECT id, business_id, rating, comment, author_name, destination,
            alert_acknowledged, created_at
     FROM reviews WHERE business_id = $1 ${where}
     ORDER BY created_at DESC LIMIT ${clampLimit(limit)}`,
    params,
  );
  return rows as ReviewRow[];
}

export async function countReviewsByDestination(db: DbClient, businessId: string): Promise<{ destination: string; n: string }[]> {
  const { rows } = await db.query(
    `SELECT destination, COUNT(*)::text AS n FROM reviews
     WHERE business_id = $1 GROUP BY destination`,
    [businessId],
  );
  return rows as { destination: string; n: string }[];
}

/** Evolução diária (últimos N dias) — série para o gráfico do painel. */
export async function dailyEvolution(
  db: DbClient,
  businessId: string,
  days = 30,
): Promise<{ day: string; total: number; toGoogle: number; privateCount: number }[]> {
  const { rows } = await db.query(
    `SELECT CAST(created_at AS DATE) AS day, destination, COUNT(*)::text AS n
     FROM reviews
     WHERE business_id = $1 AND created_at >= now() - ($2 || ' days')::interval
     GROUP BY day, destination ORDER BY day`,
    [businessId, String(days)],
  );
  const byDay = new Map<string, { total: number; toGoogle: number; privateCount: number }>();
  for (const r of rows as { day: string | Date; destination: string; n: string }[]) {
    // pg devolve DATE como Date; pg-mem como string — normalizar para YYYY-MM-DD.
    const day = r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10);
    const entry = byDay.get(day) ?? { total: 0, toGoogle: 0, privateCount: 0 };
    const n = Number(r.n);
    entry.total += n;
    if (r.destination === "google") entry.toGoogle += n;
    else entry.privateCount += n;
    byDay.set(day, entry);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, v]) => ({ day, ...v }));
}

export async function listPendingAlerts(db: DbClient, businessId: string): Promise<AlertRow[]> {
  const { rows } = await db.query(
    `SELECT id, rating, comment, author_name, created_at FROM reviews
     WHERE business_id = $1 AND destination = 'private' AND alert_acknowledged = FALSE
     ORDER BY created_at DESC LIMIT 50`,
    [businessId],
  );
  return rows as AlertRow[];
}

export async function acknowledgeAlert(db: DbClient, businessId: string, reviewId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE reviews SET alert_acknowledged = TRUE
     WHERE id = $1 AND business_id = $2 AND destination = 'private'`,
    [reviewId, businessId],
  );
  return rowCount > 0;
}

/**
 * LGPD (art. 18, VI — eliminação): apaga uma avaliação da própria empresa.
 * O filtro por business_id garante que uma empresa nunca apague a avaliação
 * de outra — 0 linhas afetadas = 404, não erro.
 */
export async function deleteReview(db: DbClient, businessId: string, reviewId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `DELETE FROM reviews WHERE id = $1 AND business_id = $2`,
    [reviewId, businessId],
  );
  return rowCount > 0;
}

export async function countPendingAlerts(db: DbClient, businessId: string): Promise<number> {
  const { rows } = await db.query(
    `SELECT COUNT(*)::text AS n FROM reviews
     WHERE business_id = $1 AND destination = 'private' AND alert_acknowledged = FALSE`,
    [businessId],
  );
  return Number((rows[0] as { n: string } | undefined)?.n ?? 0);
}

export async function listAudit(db: DbClient, businessId: string, limit = 50): Promise<Record<string, unknown>[]> {
  const { rows } = await db.query(
    `SELECT actor, action, resource, created_at FROM audit_log
     WHERE business_id = $1 ORDER BY created_at DESC LIMIT ${clampLimit(limit)}`,
    [businessId],
  );
  return rows;
}

/** Agregado de estatísticas no banco (sem carregar 10 000 linhas). */
export async function reviewStatsAggregate(
  db: DbClient,
  businessId: string,
): Promise<{ rating: number; destination: "google" | "private"; n: number }[]> {
  const { rows } = await db.query(
    `SELECT rating, destination, COUNT(*)::text AS n FROM reviews
     WHERE business_id = $1 GROUP BY rating, destination`,
    [businessId],
  );
  return (rows as { rating: number; destination: "google" | "private"; n: string }[]).map((r) => ({
    rating: Number(r.rating),
    destination: r.destination,
    n: Number(r.n),
  }));
}
