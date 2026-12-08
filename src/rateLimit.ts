import { createHash, randomBytes } from "node:crypto";

/**
 * Rate limiting em memória por chave (IP + rota) — baseline B8.
 * Janela deslizante simples: conta os hits na janela e recusa com 429
 * quando passa do limite. Em produção multi-instância, trocar por Redis
 * (a interface é a mesma: `check(key, limit, windowMs)`).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  check(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSeconds: number } {
    const now = Date.now();
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= limit) {
      const oldest = list[0] ?? now;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    list.push(now);
    this.hits.set(key, list);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  reset(key: string): void {
    this.hits.delete(key);
  }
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
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const id = randomBytes(16).toString("hex");
    this.challenges.set(id, { answer: a + b, expiresAt: Date.now() + 5 * 60 * 1000 });
    return { id, question: `Quanto é ${a} + ${b}?` };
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
