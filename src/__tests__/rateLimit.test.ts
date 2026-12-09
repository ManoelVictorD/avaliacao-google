import { describe, expect, it } from "vitest";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ChallengeStore, RateLimiter, hashIp, rateLimitHook } from "../rateLimit.js";

describe("RateLimiter (B8)", () => {
  it("permite até o limite e bloqueia depois", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 5; i++) expect(rl.check("ip:1", 5, 60_000).allowed).toBe(true);
    const blocked = rl.check("ip:1", 5, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("chaves diferentes têm contadores independentes", () => {
    const rl = new RateLimiter();
    for (let i = 0; i < 5; i++) rl.check("ip:a", 5, 60_000);
    expect(rl.check("ip:b", 5, 60_000).allowed).toBe(true);
  });
});

describe("rateLimitHook (middleware preHandler)", () => {
  /** Reply mínimo para exercitar o hook sem subir o servidor. */
  function fakeReply() {
    const headers: Record<string, string> = {};
    const calls: { status: number; body: unknown }[] = [];
    const reply = {
      header: (k: string, v: string) => {
        headers[k] = v;
        return reply;
      },
      code: (status: number) => ({
        send: (body: unknown) => {
          calls.push({ status, body });
          return reply;
        },
      }),
    } as unknown as FastifyReply;
    return { reply, headers, calls };
  }

  it("não responde nada até o limite e devolve 429 com Retry-After depois", async () => {
    const rl = new RateLimiter();
    const hook = rateLimitHook(rl, () => "k", 2, 60_000, "Muitas tentativas.");
    const req = {} as unknown as FastifyRequest;
    const { reply, headers, calls } = fakeReply();
    await hook(req, reply);
    await hook(req, reply);
    expect(calls).toHaveLength(0);
    await hook(req, reply);
    expect(calls).toHaveLength(1);
    expect(calls[0].status).toBe(429);
    expect(calls[0].body).toEqual({ error: "Muitas tentativas." });
    expect(headers["Retry-After"]).toBeDefined();
    expect(Number(headers["Retry-After"])).toBeGreaterThan(0);
  });

  it("a chave vem da requisição — chaves diferentes não se bloqueiam", async () => {
    const rl = new RateLimiter();
    const hook = rateLimitHook(rl, (req) => `op:${(req as unknown as { id: string }).id}`, 1, 60_000, "x");
    const { reply, calls } = fakeReply();
    await hook({ id: "a" } as unknown as FastifyRequest, reply);
    await hook({ id: "b" } as unknown as FastifyRequest, reply);
    expect(calls).toHaveLength(0);
    await hook({ id: "a" } as unknown as FastifyRequest, reply);
    expect(calls).toHaveLength(1);
  });
});

describe("hashIp (LGPD — IP nunca em claro)", () => {
  it("é determinístico com o mesmo segredo e muda com segredo diferente", () => {
    expect(hashIp("1.2.3.4", "s1")).toBe(hashIp("1.2.3.4", "s1"));
    expect(hashIp("1.2.3.4", "s1")).not.toBe(hashIp("1.2.3.4", "s2"));
    expect(hashIp("1.2.3.4", "s1")).not.toContain("1.2.3.4");
  });
});

describe("ChallengeStore (anti-spam)", () => {
  it("emite pergunta, aceita a resposta certa e é de uso único", () => {
    const store = new ChallengeStore();
    const c = store.issue();
    const match = /Quanto é (\d+) \+ (\d+)\?/.exec(c.question);
    expect(match).not.toBeNull();
    const answer = String(Number(match![1]) + Number(match![2]));
    expect(store.verify(c.id, answer)).toBe(true);
    expect(store.verify(c.id, answer)).toBe(false); // uso único
  });

  it("rejeita resposta errada e id desconhecido", () => {
    const store = new ChallengeStore();
    const c = store.issue();
    expect(store.verify(c.id, "9999")).toBe(false);
    expect(store.verify("id-inexistente", "5")).toBe(false);
  });
});
