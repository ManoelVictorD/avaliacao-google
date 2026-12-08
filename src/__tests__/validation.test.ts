import { describe, expect, it } from "vitest";
import { businessCreateSchema, loginSchema, reviewSubmitSchema } from "../schemas.js";

describe("reviewSubmitSchema (A9 — validação de entrada)", () => {
  const base = {
    rating: 5,
    comment: "Ótimo atendimento!",
    authorName: "Maria",
    website: "",
    challengeId: "abc123",
    challengeAnswer: "7",
  };

  it("aceita envio válido", () => {
    expect(reviewSubmitSchema.safeParse(base).success).toBe(true);
  });

  it("rejeita nota 0 e 6", () => {
    expect(reviewSubmitSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    expect(reviewSubmitSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
  });

  it("rejeita nota não-inteira", () => {
    expect(reviewSubmitSchema.safeParse({ ...base, rating: 4.5 }).success).toBe(false);
  });

  it("rejeita comentário vazio e gigante", () => {
    expect(reviewSubmitSchema.safeParse({ ...base, comment: "   " }).success).toBe(false);
    expect(reviewSubmitSchema.safeParse({ ...base, comment: "x".repeat(1001) }).success).toBe(false);
  });

  it("aceita payload de XSS como texto (nunca executado — é escapado na exibição)", () => {
    const r = reviewSubmitSchema.safeParse({ ...base, comment: "<script>alert(1)</script>" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.comment).toBe("<script>alert(1)</script>");
  });

  it("rejeita honeypot preenchido (bot)", () => {
    expect(reviewSubmitSchema.safeParse({ ...base, website: "preenchido-por-bot" }).success).toBe(false);
  });

  it("rejeita desafio ausente", () => {
    const { challengeId: _c, ...rest } = base;
    void _c; // omitido de propósito: o teste é o desafio ausente
    expect(reviewSubmitSchema.safeParse(rest).success).toBe(false);
  });
});

describe("businessCreateSchema", () => {
  it("aceita cadastro válido", () => {
    const r = businessCreateSchema.safeParse({
      name: "Salão da Ana",
      slug: "salao-da-ana",
      googleUrl: "https://www.google.com/maps/place/exemplo",
      email: "ana@exemplo.com",
      password: "SenhaForte123!",
    });
    expect(r.success).toBe(true);
  });

  it("rejeita senha curta (mínimo 12)", () => {
    const r = businessCreateSchema.safeParse({
      name: "Salão da Ana",
      slug: "salao-da-ana",
      googleUrl: "https://www.google.com/maps/place/exemplo",
      email: "ana@exemplo.com",
      password: "curta",
    });
    expect(r.success).toBe(false);
  });

  it("rejeita slug com maiúscula/espaço e URL inválida", () => {
    const r = businessCreateSchema.safeParse({
      name: "Salão da Ana",
      slug: "Salão da Ana",
      googleUrl: "não-é-url",
      email: "ana@exemplo.com",
      password: "SenhaForte123!",
    });
    expect(r.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("rejeita e-mail inválido", () => {
    expect(loginSchema.safeParse({ email: "não-email", password: "x" }).success).toBe(false);
  });
  it("rejeita código TOTP com formato errado", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x", totpCode: "12345" }).success).toBe(false);
  });
});
