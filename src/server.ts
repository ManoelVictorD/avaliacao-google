import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import helmet from "@fastify/helmet";
import cookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "./config.js";
import type { DbClient } from "./db.js";
import { publicRoutes } from "./routes/public.js";
import { authRoutes } from "./routes/auth.js";
import { adminRoutes } from "./routes/admin.js";
import { ChallengeStore, RateLimiter } from "./rateLimit.js";

/**
 * Monta o servidor Fastify.
 *
 * Segurança (baseline A7/A20): helmet com CSP restritiva (sem
 * unsafe-inline/unsafe-eval), HSTS, nosniff; limite de body; timeout de
 * conexão; erro genérico sem vazar detalhe interno (A8).
 */
export async function buildApp(db: DbClient): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    bodyLimit: config.bodyLimitBytes,
    connectionTimeout: 30_000,
    // O app roda atrás de proxy reverso (Caddy/nginx/Docker) que define o
    // X-Forwarded-For real; o rate limit usa esse IP. Sem proxy na frente,
    // um cliente pode forjar o XFF e driblar o limite — limitação registrada
    // no THREAT-MODEL (nunca exponha o app direto sem proxy em produção).
    trustProxy: true,
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: "same-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  });
  await app.register(cookie);

  // Erro genérico: nunca vazar stack trace, caminho interno ou SQL (A8).
  app.setErrorHandler((error: FastifyError, _req, reply) => {
    const status = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    const message =
      status >= 500
        ? "Erro interno. Tente novamente."
        : error.message || "Requisição inválida.";
    reply.code(status).send({ error: message });
  });

  const rateLimiter = new RateLimiter();
  const challenges = new ChallengeStore();

  // ---- rate limit da API: tudo sob /api, 120/min por IP (baseline B8) --
  // Antes só /api/auth/login e o envio público de avaliação tinham limite
  // próprio; as rotas do painel (/api/admin/*) faziam autorização de sessão
  // sem nenhum limite (CodeQL js/missing-rate-limiting). O hook cobre toda
  // a API — os limites mais estritos por endpoint (login 5/15min, envio
  // público 5/hora) continuam valendo por cima. /health fica fora.
  app.addHook("onRequest", async (req, reply) => {
    // Permissions-Policy (A7): o helmet 8 não tem mais o middleware de
    // Permissions-Policy — o header é fixado manualmente em toda resposta
    // (antes do early return, para cobrir também o /health).
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (!req.url.startsWith("/api/")) return;
    const ip = req.ip ?? "unknown";
    const limit = rateLimiter.check(
      `api:${ip}`,
      config.apiRateLimitMaxPerMinute,
      config.apiRateLimitWindowMs,
    );
    if (!limit.allowed) {
      reply.header("Retry-After", String(limit.retryAfterSeconds));
      reply.code(429).send({ error: "Muitas requisições. Aguarde e tente novamente." });
    }
  });

  app.get("/health", async () => ({ ok: true, service: "avaliacao-google", version: "1.0.0" }));

  // Rotas públicas e de auth num contexto; rotas do painel em outro —
  // o preHandler de sessão do admin só se aplica ao contexto dele.
  await app.register(async (api) => {
    await publicRoutes(api, { db, rateLimiter, challenges });
    await authRoutes(api, { db, rateLimiter });
  });
  await app.register(async (api) => {
    await adminRoutes(api, { db, rateLimiter });
  });

  // Front-end (build do Vite) servido pelo próprio servidor em produção.
  // Um único setNotFoundHandler: o Fastify lança erro se ele for definido
  // duas vezes — o bug era: sem web/dist o servidor subia, com web/dist
  // (build de produção) ele quebrava na subida. API desconhecida → 404
  // JSON; demais rotas → SPA (index.html) quando há front buildado.
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const webDist = path.resolve(__dirname, "../web/dist");
  const hasWeb = existsSync(webDist);
  if (hasWeb) {
    await app.register(fastifyStatic, { root: webDist, prefix: "/" });
  }
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/api/") || !hasWeb) {
      reply.code(404).send({ error: "Não encontrado." });
    } else {
      reply.sendFile("index.html");
    }
  });

  return app;
}
