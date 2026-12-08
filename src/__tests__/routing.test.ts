import { describe, expect, it } from "vitest";
import { computeStats, routeReview } from "../routing.js";

describe("routeReview — o coração do produto", () => {
  it("nota 5 vai para o Google", () => expect(routeReview(5)).toBe("google"));
  it("nota 4 vai para o Google", () => expect(routeReview(4)).toBe("google"));
  it("nota 3 vai para o privado", () => expect(routeReview(3)).toBe("private"));
  it("nota 2 vai para o privado", () => expect(routeReview(2)).toBe("private"));
  it("nota 1 vai para o privado", () => expect(routeReview(1)).toBe("private"));
  it("nota 0 é rejeitada", () => expect(() => routeReview(0)).toThrow());
  it("nota 6 é rejeitada", () => expect(() => routeReview(6)).toThrow());
  it("nota fracionada é rejeitada", () => expect(() => routeReview(4.5)).toThrow());
});

describe("computeStats", () => {
  it("sem avaliações: zeros, sem divisão por zero", () => {
    const s = computeStats([]);
    expect(s).toEqual({ total: 0, average: 0, toGoogle: 0, privateCount: 0, googleShare: 0, byRating: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } });
  });

  it("média, destino e distribuição corretos", () => {
    const rows = [
      { rating: 5, destination: "google" as const },
      { rating: 4, destination: "google" as const },
      { rating: 2, destination: "private" as const },
      { rating: 1, destination: "private" as const },
    ];
    const s = computeStats(rows);
    expect(s.total).toBe(4);
    expect(s.average).toBe(3);
    expect(s.toGoogle).toBe(2);
    expect(s.privateCount).toBe(2);
    expect(s.googleShare).toBe(50);
    expect(s.byRating).toEqual({ 1: 1, 2: 1, 3: 0, 4: 1, 5: 1 });
  });
});
