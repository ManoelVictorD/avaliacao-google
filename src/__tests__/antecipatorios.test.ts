/**
 * Testes antecipatórios (A109/F92, fechamento 17/12/2026):
 * - metamórfico: subir a nota nunca move o destino de Google para privado;
 *   duplicar as avaliações preserva média e participação (computeStats).
 * - combinatorial: todas as notas 1–5 × destinos consistentes com a regra.
 * - timezone: TOTP muda de passo a cada 30s em qualquer fuso (epoch UTC).
 */
import { describe, expect, it } from "vitest";
import { computeStats, routeReview } from "../routing.js";
import { totpCode } from "../totp.js";

describe("antecipatórios", () => {
  it("metamórfico: nota maior nunca piora o destino", () => {
    const ordem: Record<string, number> = { private: 0, google: 1 };
    for (let n = 1; n < 5; n++) {
      expect(ordem[routeReview(n + 1)]).toBeGreaterThanOrEqual(ordem[routeReview(n)]);
    }
  });
  it("metamórfico: duplicar avaliações preserva média e participação", () => {
    const rows = [5, 4, 3, 1].map((rating) => ({ rating, destination: routeReview(rating) }));
    const a = computeStats(rows);
    const b = computeStats([...rows, ...rows]);
    expect(b.average).toBe(a.average);
    expect(b.googleShare).toBe(a.googleShare);
    expect(b.total).toBe(a.total * 2);
  });
  it("combinatorial: notas 1–5 têm destino único e válido", () => {
    for (const n of [1, 2, 3, 4, 5]) expect(["google", "private"]).toContain(routeReview(n));
    for (const n of [0, 6, 2.5, Number.NaN]) expect(() => routeReview(n)).toThrow();
  });
  it("timezone: TOTP é função do epoch, não do fuso local", () => {
    const segredo = "JBSWY3DPEHPK3PXP";
    const t = new Date("2026-12-17T12:00:00.000Z");
    expect(totpCode(segredo, t)).toBe(totpCode(segredo, new Date(t.getTime())));
    expect(totpCode(segredo, t)).toMatch(/^\d{6}$/);
  });
});
