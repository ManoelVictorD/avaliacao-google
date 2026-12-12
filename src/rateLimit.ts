import { createHash, randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

/**
 * Rate limiting em memória por chave (IP + rota) — baseline B8.
 * Janela deslizante simples: conta os hits na janela e recusa com 429
 * quando passa do limite. Em produção multi-instância, trocar por Redis
 * (a interface é a mesma: `check(key, limit, windowMs)`).
 */
export const MAX_RATE_LIMIT_KEYS = 10_000;
export const MAX_CHALLENGES = 10_000;

export class RateLimiter {
  private hits = new Map<string, { times: number[]; windowMs: number }>();

  /** Poda chaves cuja janela já expirou (memória limitada — auditoria 12/12). */
  private prune(now: number): void {
    for (const [key, entry] of this.hits) {
      const last = entry.times[entry.times.length - 1] ?? 0;
      if (now - last >= entry.windowMs) this.hits.delete(key);
    }
  }

  check(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const safeKey = key.slice(0, 256);
    if (!this.hits.has(safeKey) && this.hits.size >= MAX_RATE_LIMIT_KEYS) this.prune(now);
    if (!this.hits.has(safeKey) && this.hits.size >= MAX_RATE_LIMIT_KEYS) {
      return { allowed: false, retryAfterSeconds: 60 };
    }
    const list = (this.hits.get(safeKey)?.times ?? []).filter((t) => now - t < windowMs);
    if (list.length >= limit) {
      const oldest = list[0] ?? now;
      this.hits.set(safeKey, { times: list, windowMs });
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    list.push(now);
    this.hits.set(safeKey, { times: list, windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset(key: string): void {
    this.hits.delete(key.slice(0, 256));
  }

  /** Nº de chaves vivas (testes/observabilidade). */
  get size(): number {
    return this.hits.size;
  }
}

/**
 * Fábrica de middleware de rate limit (hook `preHandler` do Fastify).
 *
 * O limite é aplicado ANTES do handler, como middleware da rota — é a
 * forma que o CodeQL `js/missing-rate-limiting` reconhece: a checagem
 * feita dentro do handler não conta para a query (ela exige a rota
 * guardada por um middleware de rate limiting). O comportamento é o
 * mesmo da checagem que existia dentro dos handlers: mesma chave,
 * mesmo limite, mesma janela, 429 com `Retry-After`.
 *
 * Uso na definição da rota:
 * `{ preHandler: rateLimitHook(rateLimiter, keyFn, limit, windowMs, mensagem) }`
 * A chave é derivada da requisição (IP e, quando houver, o identificador
 * da operação — e-mail no login, usuário da sessão no painel).
 */
export function rateLimitHook(
  rateLimiter: RateLimiter,
  keyFn: (req: FastifyRequest) => string,
  limit: number,
  windowMs: number,
  message: string,
): (req: FastifyRequest, reply: FastifyReply) => Promise<void> {
  return async (req, reply) => {
    const result = rateLimiter.check(keyFn(req), limit, windowMs);
    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSeconds));
      reply.code(429).send({ error: message });
    }
  };
}

/** Hash do IP para registro (LGPD: nunca guardar o IP em claro). */
export function hashIp(ip: string, secret: string): string {
  return createHash("sha256").update(`${secret}:${ip}`).digest("hex").slice(0, 32);
}

/**
 * Desafio anti-spam simples (soma de dois números) — baseline B21.
 * O servidor guarda a resposta por 5 min; o cliente resolve e devolve.
 * Junto com o honeypot e o rate limit por IP, barra bots triviais sem
 * exigir conta externa de CAPTCHA. Evolução: Turnstile/hCaptcha.
 */
export class ChallengeStore {
  private challenges = new Map<string, { answer: number; expiresAt: number }>();

  issue(): { id: string; question: string } {
    const now = Date.now();
    // Poda expirados e teto de entradas: GET em loop não cresce o Map
    // sem limite (auditoria 12/12).
    for (const [id, entry] of this.challenges) {
      if (now > entry.expiresAt) this.challenges.delete(id);
    }
    while (this.challenges.size >= MAX_CHALLENGES) {
      const oldest = this.challenges.keys().next().value as string;
      this.challenges.delete(oldest);
    }
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const id = randomBytes(16).toString("hex");
    this.challenges.set(id, { answer: a + b, expiresAt: now + 5 * 60 * 1000 });
    return { id, question: `Quanto é ${a} + ${b}?` };
  }

  /** Nº de desafios vivos (testes/observabilidade). */
  get size(): number {
    return this.challenges.size;
  }

  /** Consome o desafio (uso único) e diz se a resposta está certa. */
  verify(id: string, answerRaw: string): boolean {
    const entry = this.challenges.get(id);
    this.challenges.delete(id);
    if (!entry || Date.now() > entry.expiresAt) return false;
    const answer = Number(answerRaw);
    return Number.isInteger(answer) && answer === entry.answer;
  }
}
