import { describe, expect, it } from "vitest";
import { ChallengeStore, RateLimiter, hashIp } from "../rateLimit.js";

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
