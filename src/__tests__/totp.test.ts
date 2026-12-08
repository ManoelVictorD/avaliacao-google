import { describe, expect, it } from "vitest";
import { decodeBase32, generateTotpSecret, totpCode, verifyTotp } from "../totp.js";

/**
 * Vetores de teste do RFC 6238 (Apêndice B): segredo ASCII
 * "12345678901234567890" (base32: GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ),
 * instante 59 s → TOTP 287082.
 */
describe("TOTP (RFC 6238)", () => {
  // nosemgrep: generic.secrets.security.detected-generic-secret — vetor
  // PÚBLICO do RFC 6238 (Apêndice B), não é credencial real (ver .gitleaks.toml).
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // nosemgrep

  it("decodifica base32 para os 20 bytes do RFC", () => {
    expect(decodeBase32(secret).toString("ascii")).toBe("12345678901234567890");
  });

  it("gera o código do vetor RFC 6238 (t=59 → 287082)", () => {
    expect(totpCode(secret, new Date(59_000))).toBe("287082");
  });

  it("verifica o código correto e rejeita o errado", () => {
    expect(verifyTotp(secret, "287082", new Date(59_000))).toBe(true);
    expect(verifyTotp(secret, "000000", new Date(59_000))).toBe(false);
  });

  it("aceita o passo vizinho (±1, tolerância de relógio)", () => {
    const code = totpCode(secret, new Date(59_000));
    expect(verifyTotp(secret, code, new Date(89_000))).toBe(true);
  });

  it("rejeita código fora da janela", () => {
    const code = totpCode(secret, new Date(59_000));
    expect(verifyTotp(secret, code, new Date(59_000 + 120_000))).toBe(false);
  });

  it("gera segredos base32 válidos e distintos", () => {
    const a = generateTotpSecret();
    const b = generateTotpSecret();
    expect(a).not.toBe(b);
    expect(/^[A-Z2-7]+$/.test(a)).toBe(true);
    expect(decodeBase32(a).length).toBe(20);
  });
});
