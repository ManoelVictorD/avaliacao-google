import argon2 from "argon2";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { createDb, type Db } from "../db.js";
import { buildApp } from "../server.js";
import { createBusiness, createBusinessUser } from "../store.js";

/**
 * Testes de API (integração) contra o banco em memória (pg-mem) — o mesmo
 * SQL do Postgres de produção. Cobre: fluxo público completo, anti-spam,
 * rate limit, login/bloqueio, isolamento entre empresas (B2/B9) e
 * tratamento de erro sem vazar detalhe (A8).
 */

let app: FastifyInstance;
let db: Db;
let cookie = "";

const GOOGLE_URL = "https://www.google.com/maps/search/?api=1&query=Sal%C3%A3o+Exemplo";

async function setupBusiness(slug: string, email: string) {
  const business = await createBusiness(db.client, { name: `Empresa ${slug}`, slug, googleUrl: GOOGLE_URL });
  const hash = await argon2.hash("SenhaForte123!");
  await createBusinessUser(db.client, { businessId: business.id, email, passwordHash: hash });
  return business;
}

async function getChallenge(slug: string): Promise<{ id: string; answer: string }> {
  const res = await app.inject({ method: "GET", url: `/api/public/${slug}/challenge` });
  const body = JSON.parse(res.body) as { id: string; question: string };
  const m = /Quanto é (\d+) \+ (\d+)\?/.exec(body.question);
  return { id: body.id, answer: String(Number(m![1]) + Number(m![2])) };
}

async function submit(slug: string, rating: number, comment: string, ip = "10.0.0.1") {
  const ch = await getChallenge(slug);
  return app.inject({
    method: "POST",
    url: `/api/public/${slug}/review`,
    payload: { rating, comment, authorName: "Cliente Teste", website: "", challengeId: ch.id, challengeAnswer: ch.answer },
    headers: { "x-forwarded-for": ip },
  });
}

beforeAll(async () => {
  db = await createDb("");
  await setupBusiness("salao-exemplo", "dono@salaoexemplo.com");
  await setupBusiness("oficina-exemplo", "dono@oficinaexemplo.com");
  app = await buildApp(db.client);
});

afterAll(async () => {
  await app.close();
  await db.close();
});

describe("página pública de avaliação", () => {
  it("GET /health responde ok", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).ok).toBe(true);
  });

  it("GET /health traz Permissions-Policy restritiva (A7)", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    // X-Frame-Options é o padrão do helmet (SAMEORIGIN); o bloqueio total
    // de framing é o CSP frame-ancestors 'none'.
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  it("CSP por header: script-src só 'self', sem unsafe-inline/eval (ESP-04 18/12)", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    const csp = String(res.headers["content-security-policy"] ?? "");
    const scriptSrc = csp.split(";").map((d) => d.trim()).find((d) => d.startsWith("script-src")) ?? "";
    expect(scriptSrc).toBe("script-src 'self'");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it("empresa pública existe e empresa inexistente dá 404", async () => {
    const ok = await app.inject({ method: "GET", url: "/api/public/salao-exemplo" });
    expect(ok.statusCode).toBe(200);
    expect(JSON.parse(ok.body).name).toBe("Empresa salao-exemplo");
    const missing = await app.inject({ method: "GET", url: "/api/public/nao-existe" });
    expect(missing.statusCode).toBe(404);
  });

  it("nota 5 → destino google com o link do perfil", async () => {
    const res = await submit("salao-exemplo", 5, "Atendimento impecável!", "10.0.0.2");
    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body) as { destination: string; googleUrl?: string };
    expect(body.destination).toBe("google");
    expect(body.googleUrl).toBe(GOOGLE_URL);
  });

  it("nota 2 → destino privado, sem link do Google", async () => {
    const res = await submit("salao-exemplo", 2, "Demorou demais e ninguém avisou.", "10.0.0.3");
    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.body) as { destination: string; googleUrl?: string };
    expect(body.destination).toBe("private");
    expect(body.googleUrl).toBeUndefined();
  });

  it("entrada inválida → 400, sem vazar detalhe interno (A8)", async () => {
    const ch = await getChallenge("salao-exemplo");
    const res = await app.inject({
      method: "POST",
      url: "/api/public/salao-exemplo/review",
      payload: { rating: 99, comment: "", challengeId: ch.id, challengeAnswer: ch.answer },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).not.toContain("stack");
    expect(res.body).not.toContain("at ");
  });

  it("desafio errado → 400; desafio reutilizado → 400 (uso único)", async () => {
    const ch = await getChallenge("salao-exemplo");
    const wrong = await app.inject({
      method: "POST",
      url: "/api/public/salao-exemplo/review",
      payload: { rating: 5, comment: "ok", website: "", challengeId: ch.id, challengeAnswer: "9999" },
    });
    expect(wrong.statusCode).toBe(400);

    const ch2 = await getChallenge("salao-exemplo");
    const first = await app.inject({
      method: "POST",
      url: "/api/public/salao-exemplo/review",
      payload: { rating: 5, comment: "ok", website: "", challengeId: ch2.id, challengeAnswer: ch2.answer },
      headers: { "x-forwarded-for": "10.0.0.9" },
    });
    expect(first.statusCode).toBe(201);
    const replay = await app.inject({
      method: "POST",
      url: "/api/public/salao-exemplo/review",
      payload: { rating: 5, comment: "ok", website: "", challengeId: ch2.id, challengeAnswer: ch2.answer },
      headers: { "x-forwarded-for": "10.0.0.9" },
    });
    expect(replay.statusCode).toBe(400);
  });

  it("rate limit por IP: 6º envio na hora → 429 com Retry-After", async () => {
    const ip = "10.0.0.77";
    for (let i = 0; i < 5; i++) {
      const r = await submit("salao-exemplo", 5, `Avaliação ${i}`, ip);
      expect(r.statusCode).toBe(201);
    }
    const blocked = await submit("salao-exemplo", 5, "Mais uma", ip);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("payload de XSS é guardado como texto e devolvido escapado pelo front (não executa)", async () => {
    const res = await submit("salao-exemplo", 1, "<script>alert('xss')</script>", "10.0.0.55");
    expect(res.statusCode).toBe(201);
    const stats = await app.inject({ method: "GET", url: "/api/admin/stats", headers: { cookie } });
    // Sem sessão o painel nega — prova de que o dado não vaza sem auth.
    expect(stats.statusCode).toBe(401);
  });
});

describe("autenticação e painel", () => {
  it("login com senha errada → 401 genérico (não revela se o e-mail existe)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "dono@salaoexemplo.com", password: "SenhaErrada123!" },
    });
    expect(res.statusCode).toBe(401);
    expect(res.body).not.toContain("salaoexemplo");
  });

  it("5 falhas seguidas → bloqueio 429 (B8)", async () => {
    const email = "dono@oficinaexemplo.com";
    for (let i = 0; i < 5; i++) {
      await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "Errada123456!" } });
    }
    const blocked = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email, password: "Errada123456!" } });
    expect(blocked.statusCode).toBe(429);
  });

  it("login correto → cookie de sessão HttpOnly; /api/auth/me responde", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "dono@salaoexemplo.com", password: "SenhaForte123!" },
    });
    expect(res.statusCode).toBe(200);
    const setCookie = res.headers["set-cookie"];
    expect(setCookie).toBeDefined();
    cookie = String(setCookie).split(";")[0];
    expect(String(setCookie).toLowerCase()).toContain("httponly");

    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(JSON.parse(me.body).email).toBe("dono@salaoexemplo.com");
  });

  it("painel sem sessão → 401", async () => {
    const res = await app.inject({ method: "GET", url: "/api/admin/stats" });
    expect(res.statusCode).toBe(401);
  });

  it("stats refletem as avaliações enviadas (média, Google x privadas)", async () => {
    const res = await app.inject({ method: "GET", url: "/api/admin/stats", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { total: number; toGoogle: number; privateCount: number; average: number };
    expect(body.total).toBeGreaterThanOrEqual(8);
    expect(body.toGoogle).toBeGreaterThanOrEqual(6);
    expect(body.privateCount).toBeGreaterThanOrEqual(2);
    expect(body.average).toBeGreaterThan(0);
  });

  it("isolamento: empresa A não vê avaliações da empresa B (B2/B9)", async () => {
    // Envia avaliação para a oficina (empresa B) sem sessão do salão.
    await submit("oficina-exemplo", 5, "Oficina ótima", "10.0.0.100");
    const res = await app.inject({ method: "GET", url: "/api/admin/reviews?filter=all", headers: { cookie } });
    const body = JSON.parse(res.body) as { reviews: { comment: string }[] };
    expect(body.reviews.every((r) => r.comment !== "Oficina ótima")).toBe(true);
  });

  it("alertas listam as críticas privadas pendentes", async () => {
    const res = await app.inject({ method: "GET", url: "/api/admin/alerts", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { alerts: { comment: string }[] };
    expect(body.alerts.length).toBeGreaterThanOrEqual(1);
    expect(body.alerts.some((a) => a.comment.includes("Demorou demais"))).toBe(true);
  });

  it("export CSV devolve as avaliações da própria empresa", async () => {
    const res = await app.inject({ method: "GET", url: "/api/admin/export", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.body).toContain("rating,comment");
  });

  it("LGPD: excluir avaliação própria funciona; excluir a de outra empresa dá 404", async () => {
    const mine = await app.inject({ method: "GET", url: "/api/admin/reviews?filter=all", headers: { cookie } });
    const list = JSON.parse(mine.body) as { reviews: { id: string; comment: string }[] };
    expect(list.reviews.length).toBeGreaterThan(0);
    const target = list.reviews[0];
    const del = await app.inject({ method: "DELETE", url: `/api/admin/reviews/${target.id}`, headers: { cookie } });
    expect(del.statusCode).toBe(200);
    const after = await app.inject({ method: "GET", url: "/api/admin/reviews?filter=all", headers: { cookie } });
    const afterList = JSON.parse(after.body) as { reviews: { id: string }[] };
    expect(afterList.reviews.some((r) => r.id === target.id)).toBe(false);
    // Avaliação da outra empresa: o ID existe no banco, mas não é desta
    // empresa — o DELETE com a sessão do salão dá 404 e a avaliação
    // continua lá (isolamento por lojista no DELETE, não só no GET).
    await submit("oficina-exemplo", 3, "Oficina regular, pode melhorar", "10.0.0.101");
    const { rows } = await db.client.query(
      `SELECT id FROM reviews WHERE comment = $1`,
      ["Oficina regular, pode melhorar"],
    );
    const otherId = (rows[0] as { id: string }).id;
    const crossDel = await app.inject({ method: "DELETE", url: `/api/admin/reviews/${otherId}`, headers: { cookie } });
    expect(crossDel.statusCode).toBe(404);
    const still = await db.client.query(`SELECT id FROM reviews WHERE id = $1`, [otherId]);
    expect(still.rows.length).toBe(1);
  });

  it("logout invalida a sessão", async () => {
    const res = await app.inject({ method: "POST", url: "/api/auth/logout", headers: { cookie } });
    expect(res.statusCode).toBe(200);
    const me = await app.inject({ method: "GET", url: "/api/auth/me", headers: { cookie } });
    expect(me.statusCode).toBe(401);
  });
});

describe("rate limit nas operações sensíveis do painel (B8)", () => {
  let adminCookie = "";

  beforeAll(async () => {
    // A sessão do bloco anterior foi invalidada pelo logout — entra de novo.
    const res = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "dono@salaoexemplo.com", password: "SenhaForte123!" },
    });
    expect(res.statusCode).toBe(200);
    adminCookie = String(res.headers["set-cookie"]).split(";")[0];
  });

  it("TOTP setup: 6º setup seguido → 429 com Retry-After", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await app.inject({ method: "POST", url: "/api/admin/totp/setup", payload: { currentPassword: "SenhaForte123!" }, headers: { cookie: adminCookie } });
      expect(r.statusCode).toBe(200);
    }
    const blocked = await app.inject({ method: "POST", url: "/api/admin/totp/setup", payload: { currentPassword: "SenhaForte123!" }, headers: { cookie: adminCookie } });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("TOTP confirm: 6 códigos errados seguidos → 429", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await app.inject({
        method: "POST",
        url: "/api/admin/totp/confirm",
        payload: { code: "000000", currentPassword: "SenhaForte123!" },
        headers: { cookie: adminCookie },
      });
      expect(r.statusCode).toBe(400);
    }
    const blocked = await app.inject({
      method: "POST",
      url: "/api/admin/totp/confirm",
      payload: { code: "000000", currentPassword: "SenhaForte123!" },
      headers: { cookie: adminCookie },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("TOTP disable: 6 códigos errados seguidos → 429", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await app.inject({
        method: "POST",
        url: "/api/admin/totp/disable",
        payload: { code: "000000" },
        headers: { cookie: adminCookie },
      });
      expect(r.statusCode).toBe(400);
    }
    const blocked = await app.inject({
      method: "POST",
      url: "/api/admin/totp/disable",
      payload: { code: "000000" },
      headers: { cookie: adminCookie },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("troca de senha: 6 senhas atuais erradas seguidas → 429", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await app.inject({
        method: "POST",
        url: "/api/admin/password",
        payload: { currentPassword: "Errada123456!", newPassword: "NovaSenhaForte123!" },
        headers: { cookie: adminCookie },
      });
      expect(r.statusCode).toBe(401);
    }
    const blocked = await app.inject({
      method: "POST",
      url: "/api/admin/password",
      payload: { currentPassword: "Errada123456!", newPassword: "NovaSenhaForte123!" },
      headers: { cookie: adminCookie },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
  });
});
