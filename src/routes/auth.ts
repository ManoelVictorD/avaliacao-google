import argon2 from "argon2";
import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import type { DbClient } from "../db.js";
import { loginSchema } from "../schemas.js";
import { claimTotpStep, getUserByEmail } from "../store.js";
import { audit } from "../audit.js";
import {
  SESSION_COOKIE,
  createSession,
  destroySession,
  getSessionUser,
  readSessionToken,
} from "../auth.js";
import { verifyTotpStep } from "../totp.js";
import type { RateLimiter } from "../rateLimit.js";
import { rateLimitHook } from "../rateLimit.js";

type Deps = { db: DbClient; rateLimiter: RateLimiter };

/**
 * Autenticação da área da empresa (baseline B1/B8/B23):
 * - senha com hash argon2 (nunca em claro);
 * - bloqueio progressivo após 5 falhas / 15 min por IP+conta;
 * - TOTP obrigatório quando a empresa ativou o segundo fator;
 * - sessão de 1 h, cookie HttpOnly + Secure (prod) + SameSite=Lax;
 * - erro genérico no login (não revela se o e-mail existe — A8).
 */
export async function authRoutes(app: FastifyInstance, deps: Deps): Promise<void> {
  const { db, rateLimiter } = deps;

  /**
   * Chave do limite de login: por IP + conta. Usada tanto pelo hook
   * (que lê o e-mail cru do body) quanto pelo reset pós-login (que usa
   * o e-mail validado) — a normalização é a mesma do schema (trim +
   * minúsculas), então as duas chaves são sempre idênticas.
   */
  // E-mail cru do body pode ser número/objeto/gigante: nunca .trim() sem
  // checar tipo (500 em vez de 400) e nunca chave gigante no Map.
  const loginLimitKey = (ip: string, email: unknown): string =>
    `login:${ip}:${typeof email === "string" && email.length <= 254 ? email.trim().toLowerCase() : "unknown"}`;

  // Hash dummy para igualar o timing de e-mail inexistente ao de senha
  // errada (enumeração por timing — auditoria 12/12).
  let dummyHash: Promise<string> | null = null;
  const getDummyHash = (): Promise<string> => {
    dummyHash ??= argon2.hash(`dummy-${Math.random()}-${Date.now()}`);
    return dummyHash;
  };

  // Rate limit como middleware (preHandler) — baseline B8. A checagem
  // dentro do handler foi movida para cá: o CodeQL js/missing-rate-limiting
  // só reconhece a rota como limitada quando o limite é um middleware
  // guardando a rota, não uma checagem dentro do handler.
  app.post(
    "/api/auth/login",
    {
      preHandler: rateLimitHook(
        rateLimiter,
        (req) =>
          loginLimitKey(
            req.ip ?? "unknown",
            (req.body as { email?: unknown } | undefined)?.email,
          ),
        config.loginMaxAttempts,
        config.loginWindowMs,
        "Muitas tentativas. Aguarde e tente novamente.",
      ),
    },
    async (req, reply) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "E-mail ou senha inválidos." });
      }
      const { email, password, totpCode } = parsed.data;
      const ip = req.ip ?? "unknown";

      const limitKey = loginLimitKey(ip, email);

      const user = await getUserByEmail(db, email);
      const passwordOk = await argon2.verify(user?.password_hash ?? (await getDummyHash()), password);
      if (!user || !passwordOk) {
        return reply.code(401).send({ error: "E-mail ou senha inválidos." });
      }

      // Segundo fator (TOTP) quando ativado — sem ele, não entra.
      // O estado é um enum fixo derivado do registro do servidor
      // (senha já conferida acima), nunca um valor vindo do cliente.
      const totpState: "enabled" | "disabled" = user.totp_secret ? "enabled" : "disabled";
      if (totpState === "enabled" && user.totp_secret) {
        const step = totpCode ? verifyTotpStep(user.totp_secret, totpCode) : null;
        // Anti-replay: o passo aceito é consumido; o mesmo código não
        // entra de novo dentro da janela de tolerância.
        if (step === null || !(await claimTotpStep(db, user.id, step))) {
          return reply.code(401).send({ error: "Código de autenticação inválido ou ausente." });
        }
      }

      rateLimiter.reset(limitKey);
      const token = await createSession(db, user, config.sessionTtlMs);
      await audit(db, {
        businessId: user.business_id,
        actor: user.email,
        action: "auth.login",
        resource: `user:${user.id}`,
      });
      reply.setCookie(SESSION_COOKIE, token, {
        httpOnly: true,
        secure: config.isProduction,
        sameSite: "lax",
        path: "/",
        maxAge: config.sessionTtlMs / 1000,
      });
      return { ok: true, totpEnabled: Boolean(user.totp_secret) };
    },
  );

  app.post("/api/auth/logout", async (req, reply) => {
    const token = readSessionToken(req);
    const session = await getSessionUser(db, token);
    if (session) {
      await audit(db, {
        businessId: session.businessId,
        actor: session.email,
        action: "auth.logout",
        resource: `user:${session.userId}`,
      });
    }
    await destroySession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", async (req, reply) => {
    const session = await getSessionUser(db, readSessionToken(req));
    if (!session) return reply.code(401).send({ error: "Não autenticado." });
    return { email: session.email, businessId: session.businessId };
  });
}
