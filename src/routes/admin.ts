import argon2 from "argon2";
import QRCode from "qrcode";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { SessionUser } from "../auth.js";
import { config } from "../config.js";
import type { DbClient } from "../db.js";
import { computeStats } from "../routing.js";
import {
  businessUpdateSchema,
  passwordChangeSchema,
  totpConfirmSchema,
} from "../schemas.js";
import {
  acknowledgeAlert,
  countPendingAlerts,
  deleteReview,
  dailyEvolution,
  getBusinessById,
  listAudit,
  listPendingAlerts,
  listReviews,
  setUserPasswordHash,
  setUserTotpSecret,
  updateBusiness,
} from "../store.js";
import { audit } from "../audit.js";
import {
  SESSION_COOKIE,
  destroyAllUserSessions,
  destroySession,
  getSessionUser,
  readSessionToken,
} from "../auth.js";
import { buildOtpAuthUrl, generateTotpSecret, verifyTotp } from "../totp.js";
import type { RateLimiter } from "../rateLimit.js";
import { rateLimitHook } from "../rateLimit.js";
import { z } from "zod";

type Deps = { db: DbClient; rateLimiter: RateLimiter };

const filterSchema = z.enum(["all", "google", "private"]).default("all");

/**
 * Painel da empresa — tudo aqui exige sessão válida (baseline B9: a
 * autorização é verificada no servidor, nunca só no cliente; cada
 * consulta é filtrada pelo business_id da sessão — nunca pelo body).
 */
export async function adminRoutes(app: FastifyInstance, deps: Deps): Promise<void> {
  const { db, rateLimiter } = deps;

  /**
   * Rate limit das operações sensíveis do painel (baseline B8) como
   * middleware (preHandler) — o CodeQL js/missing-rate-limiting só
   * reconhece a rota como limitada quando o limite é um middleware
   * guardando a rota. Uma chave por operação (IP + usuário da sessão):
   * o bloqueio de uma operação (ex.: TOTP) não trava as outras.
   * Orçamento igual ao do login (5 tentativas / 15 min): o risco é o
   * mesmo — adivinhação de código TOTP de 6 dígitos ou da senha atual.
   * O hook de sessão deste contexto roda antes do preHandler da rota,
   * então `req.session` já está preenchido aqui; se não estiver, a
   * chave cai para o IP sozinho (a sessão é exigida de todo jeito).
   */
  const sensitiveLimit = (op: string) =>
    rateLimitHook(
      rateLimiter,
      (req) => {
        const session = (req as unknown as { session?: SessionUser }).session;
        return `${op}:${req.ip ?? "unknown"}:${session?.userId ?? "anon"}`;
      },
      config.loginMaxAttempts,
      config.loginWindowMs,
      "Muitas tentativas. Aguarde e tente novamente.",
    );

  app.addHook("preHandler", async (req, reply) => {
    const session = await getSessionUser(db, readSessionToken(req));
    if (!session) return reply.code(401).send({ error: "Não autenticado." });
    (req as unknown as { session: typeof session }).session = session;
  });

  const getSession = (req: FastifyRequest): SessionUser =>
    (req as unknown as { session: SessionUser }).session;

  app.get("/api/admin/business", async (req) => {
    const session = getSession(req);
    const business = await getBusinessById(db, session.businessId);
    if (!business) return { error: "Empresa não encontrada." };
    return {
      id: business.id,
      slug: business.slug,
      name: business.name,
      googleUrl: business.google_url,
      thankYouMessage: business.thank_you_message,
      inviteUrl: `${config.publicBaseUrl}/a/${business.slug}`,
    };
  });

  app.get("/api/admin/invite-qr", async (req, reply) => {
    const session = getSession(req);
    const business = await getBusinessById(db, session.businessId);
    if (!business) return reply.code(404).send({ error: "Empresa não encontrada." });
    const url = `${config.publicBaseUrl}/a/${business.slug}`;
    const svg = await QRCode.toString(url, { type: "svg", margin: 1, color: { dark: "#3730A3", light: "#F8FAFC" } });
    reply.header("Content-Type", "image/svg+xml");
    return svg;
  });

  app.patch("/api/admin/business", async (req, reply) => {
    const session = getSession(req);
    const parsed = businessUpdateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Dados inválidos." });
    const updated = await updateBusiness(db, session.businessId, {
      name: parsed.data.name,
      googleUrl: parsed.data.googleUrl,
      thankYouMessage: parsed.data.thankYouMessage,
    });
    if (!updated) return reply.code(404).send({ error: "Empresa não encontrada." });
    await audit(db, { businessId: session.businessId, actor: session.email, action: "business.update", resource: `business:${session.businessId}` });
    return { ok: true, name: updated.name, googleUrl: updated.google_url, thankYouMessage: updated.thank_you_message };
  });

  app.get("/api/admin/stats", async (req) => {
    const session = getSession(req);
    const reviews = await listReviews(db, session.businessId, "all", 10_000);
    const stats = computeStats(reviews.map((r) => ({ rating: r.rating, destination: r.destination })));
    const evolution = await dailyEvolution(db, session.businessId, 30);
    const pendingAlerts = await countPendingAlerts(db, session.businessId);
    return { ...stats, evolution, pendingAlerts };
  });

  app.get("/api/admin/reviews", async (req, reply) => {
    const session = getSession(req);
    const query = req.query as { filter?: string };
    const parsed = filterSchema.safeParse(query.filter ?? "all");
    if (!parsed.success) return reply.code(400).send({ error: "Filtro inválido." });
    const reviews = await listReviews(db, session.businessId, parsed.data, 100);
    return {
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment,
        authorName: r.author_name,
        destination: r.destination,
        alertAcknowledged: r.alert_acknowledged,
        createdAt: r.created_at,
      })),
    };
  });

  app.get("/api/admin/alerts", async (req) => {
    const session = getSession(req);
    return { alerts: await listPendingAlerts(db, session.businessId) };
  });

  app.post("/api/admin/alerts/:id/ack", async (req, reply) => {
    const session = getSession(req);
    const { id } = req.params as { id: string };
    const ok = await acknowledgeAlert(db, session.businessId, id);
    if (!ok) return reply.code(404).send({ error: "Alerta não encontrado." });
    await audit(db, { businessId: session.businessId, actor: session.email, action: "alert.acknowledge", resource: `review:${id}` });
    return { ok: true };
  });

  // --- LGPD: excluir uma avaliação (art. 18, VI — eliminação) ---
  // Só a própria empresa, só a própria avaliação: o DELETE é filtrado
  // pelo business_id da sessão; avaliação de outra empresa dá 404.
  app.delete("/api/admin/reviews/:id", async (req, reply) => {
    const session = getSession(req);
    const { id } = req.params as { id: string };
    const ok = await deleteReview(db, session.businessId, id);
    if (!ok) return reply.code(404).send({ error: "Avaliação não encontrada." });
    await audit(db, { businessId: session.businessId, actor: session.email, action: "review.deleted", resource: `review:${id}` });
    return { ok: true };
  });

  app.get("/api/admin/audit", async (req) => {
    const session = getSession(req);
    return { entries: await listAudit(db, session.businessId, 50) };
  });

  // --- Segundo fator (TOTP) ---
  app.post("/api/admin/totp/setup", { preHandler: sensitiveLimit("totp-setup") }, async (req) => {
    const session = getSession(req);
    const secret = generateTotpSecret();
    // Guarda o segredo pendente na sessão do servidor via cookie assinado
    // simples: devolve o segredo ao front APENAS nesta resposta; a
    // confirmação com o código é o que persiste. (O segredo pendente vive
    // no front até a confirmação — fluxo de setup, não de login.)
    return { secret, otpauthUrl: buildOtpAuthUrl(secret, session.email) };
  });

  app.post("/api/admin/totp/confirm", { preHandler: sensitiveLimit("totp-confirm") }, async (req, reply) => {
    const session = getSession(req);
    const parsed = totpConfirmSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Código inválido." });
    const body = req.body as { secret?: string };
    const secret = typeof body.secret === "string" ? body.secret : "";
    if (!/^[A-Z2-7]{16,64}$/.test(secret) || !verifyTotp(secret, parsed.data.code)) {
      return reply.code(400).send({ error: "Código incorreto. Confira o app autenticador e tente de novo." });
    }
    await setUserTotpSecret(db, session.userId, secret);
    await audit(db, { businessId: session.businessId, actor: session.email, action: "totp.enabled", resource: `user:${session.userId}` });
    return { ok: true };
  });

  app.post("/api/admin/totp/disable", { preHandler: sensitiveLimit("totp-disable") }, async (req, reply) => {
    const session = getSession(req);
    const parsed = totpConfirmSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Código inválido." });
    const { rows } = await db.query(`SELECT totp_secret FROM business_users WHERE id = $1`, [session.userId]);
    const current = (rows[0] as { totp_secret: string | null } | undefined)?.totp_secret;
    if (!current || !verifyTotp(current, parsed.data.code)) {
      return reply.code(400).send({ error: "Código incorreto." });
    }
    await setUserTotpSecret(db, session.userId, null);
    await audit(db, { businessId: session.businessId, actor: session.email, action: "totp.disabled", resource: `user:${session.userId}` });
    return { ok: true };
  });

  // --- Troca de senha (desloga as outras sessões — baseline B23) ---
  app.post("/api/admin/password", { preHandler: sensitiveLimit("password") }, async (req, reply) => {
    const session = getSession(req);
    const parsed = passwordChangeSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "A nova senha precisa ter ao menos 12 caracteres." });
    const { rows } = await db.query(`SELECT password_hash FROM business_users WHERE id = $1`, [session.userId]);
    const current = (rows[0] as { password_hash: string } | undefined)?.password_hash;
    if (!current || !(await argon2.verify(current, parsed.data.currentPassword))) {
      return reply.code(401).send({ error: "Senha atual incorreta." });
    }
    const hash = await argon2.hash(parsed.data.newPassword);
    await setUserPasswordHash(db, session.userId, hash);
    await destroyAllUserSessions(db, session.userId);
    await destroySession(db, readSessionToken(req));
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    await audit(db, { businessId: session.businessId, actor: session.email, action: "password.changed", resource: `user:${session.userId}` });
    return { ok: true };
  });

  // --- LGPD: exportar os próprios dados (art. 18) ---
  app.get("/api/admin/export", async (req, reply) => {
    const session = getSession(req);
    const reviews = await listReviews(db, session.businessId, "all", 10_000);
    const header = "id,rating,comment,author_name,destination,created_at\n";
    const esc = (v: string | null) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv =
      header +
      reviews
        .map((r) => [r.id, r.rating, esc(r.comment), esc(r.author_name), r.destination, r.created_at].join(","))
        .join("\n");
    reply.header("Content-Type", "text/csv; charset=utf-8");
    reply.header("Content-Disposition", `attachment; filename="avaliacoes-${session.businessId}.csv"`);
    return csv;
  });
}
