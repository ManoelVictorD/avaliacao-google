import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import type { DbClient } from "../db.js";
import { routeReview } from "../routing.js";
import { reviewSubmitSchema } from "../schemas.js";
import { getBusinessBySlug, insertReview } from "../store.js";
import { audit } from "../audit.js";
import { ChallengeStore, hashIp, rateLimitHook } from "../rateLimit.js";
import type { RateLimiter as RateLimiterType } from "../rateLimit.js";

type Deps = {
  db: DbClient;
  rateLimiter: RateLimiterType;
  challenges: ChallengeStore;
};

/**
 * Rotas públicas — a página de avaliação que o cliente do negócio local abre.
 * Sem autenticação (é o ponto do produto), mas com 3 camadas anti-abuso:
 * rate limit por IP, desafio anti-spam (uso único) e honeypot.
 * O comentário é escapado na exibição (React) e nunca interpretado como HTML.
 */
export async function publicRoutes(app: FastifyInstance, deps: Deps): Promise<void> {
  const { db, rateLimiter, challenges } = deps;

  // Dados públicos da empresa para montar a página (sem dado sensível).
  app.get("/api/public/:slug", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const business = await getBusinessBySlug(db, slug);
    if (!business) return reply.code(404).send({ error: "Empresa não encontrada." });
    return {
      name: business.name,
      slug: business.slug,
      thankYouMessage: business.thank_you_message,
    };
  });

  // Desafio anti-spam (soma simples, uso único, 5 min).
  app.get("/api/public/:slug/challenge", async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const business = await getBusinessBySlug(db, slug);
    if (!business) return reply.code(404).send({ error: "Empresa não encontrada." });
    return challenges.issue();
  });

  // Rate limit por IP: 5 envios/hora (baseline B8) — como middleware
  // (preHandler), não dentro do handler: o CodeQL js/missing-rate-limiting
  // só reconhece a rota como limitada quando o limite é um middleware
  // guardando a rota. O limite continua contando antes de qualquer
  // validação, como antes.
  app.post(
    "/api/public/:slug/review",
    {
      preHandler: rateLimitHook(
        rateLimiter,
        (req) => `review:${req.ip ?? "unknown"}`,
        config.publicSubmitMaxPerHour,
        60 * 60 * 1000,
        "Muitas avaliações em pouco tempo. Tente novamente mais tarde.",
      ),
    },
    async (req, reply) => {
      const { slug } = req.params as { slug: string };
      const ip = req.ip ?? "unknown";

      const parsed = reviewSubmitSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "Dados inválidos. Confira a nota e o comentário." });
      }
      const body = parsed.data;

      // Honeypot: bot preenche o campo invisível — descarta em silêncio.
      if (body.website) return reply.code(200).send({ ok: true, destination: "google" });

      // Desafio anti-spam (uso único).
      if (!challenges.verify(body.challengeId, body.challengeAnswer)) {
        return reply.code(400).send({ error: "Verificação anti-spam inválida ou expirada. Recarregue a página." });
      }

      const business = await getBusinessBySlug(db, slug);
      if (!business) return reply.code(404).send({ error: "Empresa não encontrada." });

      const destination = routeReview(body.rating);
      const review = await insertReview(db, {
        businessId: business.id,
        rating: body.rating,
        comment: body.comment,
        authorName: body.authorName || null,
        destination,
        ipHash: hashIp(ip, config.serverSecret),
      });
      await audit(db, {
        businessId: business.id,
        actor: "public",
        action: "review.submitted",
        resource: `review:${review.id}:${destination}`,
      });

      // A resposta NÃO revela se a avaliação foi para o Google ou para o
      // privado antes da hora — o front decide o que mostrar pela nota.
      // (O destino é retornado porque o front precisa saber para onde
      // direcionar o cliente feliz; o comentário privado nunca é exposto.)
      return reply.code(201).send({
        ok: true,
        destination,
        googleUrl: destination === "google" ? business.google_url : undefined,
        thankYouMessage: business.thank_you_message,
      });
    },
  );
}
