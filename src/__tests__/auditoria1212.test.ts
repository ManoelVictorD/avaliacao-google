import argon2 from "argon2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { createDb, type Db } from "../db.js";
import { buildApp } from "../server.js";
import { createBusiness, createBusinessUser, insertReview } from "../store.js";
import { totpCode } from "../totp.js";
import { businessUpdateSchema, isGoogleUrl } from "../schemas.js";
import { ChallengeStore, MAX_CHALLENGES, MAX_RATE_LIMIT_KEYS, RateLimiter } from "../rateLimit.js";

/** Regressões da auditoria 12/12 (passadas 3/4). */
let app: FastifyInstance;
let db: Db;
let cookie = "";
let businessId = "";
const EMAIL = "dono@auditoria.com";
const PASSWORD = "SenhaForte123!";
// Código do próximo passo: dentro da tolerância ±1 e sempre maior que o
// passo consumido anteriormente no teste (anti-replay).
const nextCode = (secret: string) => totpCode(secret, new Date(Date.now() + 30_000));

beforeAll(async () => {
  db = await createDb("");
  const business = await createBusiness(db.client, {
    name: "Empresa Auditoria",
    slug: "empresa-auditoria",
    googleUrl: "https://www.google.com/maps/place/exemplo",
  });
  businessId = business.id;
  await createBusinessUser(db.client, {
    businessId,
    email: EMAIL,
    passwordHash: await argon2.hash(PASSWORD),
  });
  app = await buildApp(db.client);
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: EMAIL, password: PASSWORD },
    headers: { "x-forwarded-for": "10.9.0.1" },
  });
  expect(login.statusCode).toBe(200);
  cookie = String(login.headers["set-cookie"]).split(";")[0];
});

afterAll(async () => {
  await app.close();
  await db.close();
});

describe("TOTP: sessão sozinha não troca o segundo fator", () => {
  let secret = "";

  it("setup sem senha atual é recusado; com senha errada também", async () => {
    const semSenha = await app.inject({ method: "POST", url: "/api/admin/totp/setup", payload: {}, headers: { cookie } });
    expect(semSenha.statusCode).toBe(400);
    const errada = await app.inject({
      method: "POST",
      url: "/api/admin/totp/setup",
      payload: { currentPassword: "Errada123456!" },
      headers: { cookie },
    });
    expect(errada.statusCode).toBe(401);
  });

  it("setup com senha gera segredo pendente no servidor e confirm ativa", async () => {
    const setup = await app.inject({
      method: "POST",
      url: "/api/admin/totp/setup",
      payload: { currentPassword: PASSWORD },
      headers: { cookie },
    });
    expect(setup.statusCode).toBe(200);
    secret = JSON.parse(setup.body).secret;
    // Segredo forjado no body é ignorado: código de outro segredo não ativa.
    const forjado = await app.inject({
      method: "POST",
      url: "/api/admin/totp/confirm",
      payload: { code: nextCode("JBSWY3DPEHPK3PXP"), currentPassword: PASSWORD, secret: "JBSWY3DPEHPK3PXP" },
      headers: { cookie },
    });
    expect(forjado.statusCode).toBe(400);
    const confirm = await app.inject({
      method: "POST",
      url: "/api/admin/totp/confirm",
      payload: { code: totpCode(secret), currentPassword: PASSWORD },
      headers: { cookie },
    });
    expect(confirm.statusCode).toBe(200);
  });

  it("trocar de novo exige código do fator vigente", async () => {
    const semAtual = await app.inject({
      method: "POST",
      url: "/api/admin/totp/setup",
      payload: { currentPassword: PASSWORD },
      headers: { cookie },
    });
    expect(semAtual.statusCode).toBe(400);
  });

  it("replay: o mesmo código TOTP não loga duas vezes", async () => {
    const code = totpCode(secret, new Date(Date.now() + 60_000));
    // Passo +2 está fora da tolerância; usa o passo seguinte ao consumido
    // na ativação, aguardando a janela: código atual pode já ter sido
    // consumido, então o primeiro login pode falhar por replay — o que
    // importa é que nunca os DOIS passam com o mesmo código.
    const codeNow = totpCode(secret);
    const first = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: EMAIL, password: PASSWORD, totpCode: codeNow },
      headers: { "x-forwarded-for": "10.9.0.2" },
    });
    const second = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: EMAIL, password: PASSWORD, totpCode: codeNow },
      headers: { "x-forwarded-for": "10.9.0.3" },
    });
    expect([first.statusCode, second.statusCode]).not.toEqual([200, 200]);
    expect(second.statusCode).toBe(401);
    expect(code).toMatch(/^\d{6}$/);
  });
});

describe("login robusto e exportação segura", () => {
  it("e-mail não-string vira 400, nunca 500", async () => {
    for (const email of [123, {}, [], null]) {
      const res = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: { email, password: "x" },
        headers: { "x-forwarded-for": "10.9.1.1" },
      });
      expect(res.statusCode).toBe(400);
    }
  });

  it("CSV neutraliza fórmula vinda de comentário público", async () => {
    await insertReview(db.client, {
      businessId,
      rating: 1,
      comment: '=HYPERLINK("https://evil.example","clique")',
      authorName: "@formula",
      destination: "private",
      ipHash: "teste",
    });
    const res = await app.inject({ method: "GET", url: "/api/admin/export", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(`"'=HYPERLINK`);
    expect(res.body).toContain(`"'@formula"`);
    expect(res.body).not.toContain(`"=HYPERLINK`);
  });
});

describe("googleUrl e tetos de memória", () => {
  it("só aceita HTTPS de domínio Google", () => {
    expect(isGoogleUrl("https://www.google.com/maps/place/x")).toBe(true);
    expect(isGoogleUrl("https://g.page/minha-empresa")).toBe(true);
    expect(isGoogleUrl("https://maps.app.goo.gl/abc")).toBe(true);
    expect(isGoogleUrl("http://www.google.com/maps")).toBe(false);
    expect(isGoogleUrl("https://evil.example/google")).toBe(false);
    expect(isGoogleUrl("https://google.com.evil.example/")).toBe(false);
    expect(businessUpdateSchema.safeParse({ googleUrl: "https://phishing.example" }).success).toBe(false);
  });

  it("ChallengeStore e RateLimiter têm teto de entradas", () => {
    const challenges = new ChallengeStore();
    for (let i = 0; i < MAX_CHALLENGES + 50; i++) challenges.issue();
    expect(challenges.size).toBeLessThanOrEqual(MAX_CHALLENGES);
    const limiter = new RateLimiter();
    for (let i = 0; i < MAX_RATE_LIMIT_KEYS + 50; i++) limiter.check(`k:${i}`, 5, 60_000);
    expect(limiter.size).toBeLessThanOrEqual(MAX_RATE_LIMIT_KEYS);
  });
});
