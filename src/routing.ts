/**
 * Regra de roteamento — o coração do produto (pura, testável).
 *
 * Nota 4–5: o cliente está feliz — vai para o Google (onde a avaliação
 * pública ajuda a empresa). Nota 1–3: o cliente está insatisfeito — vai
 * para o canal privado da empresa (onde a crítica chega sem virar
 * avaliação pública). Nada é escondido: a crítica privada fica registrada
 * no painel, com alerta para a empresa responder.
 */
export type Destination = "google" | "private";

export function routeReview(rating: number): Destination {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Nota inválida: deve ser um inteiro de 1 a 5.");
  }
  return rating >= 4 ? "google" : "private";
}

/** Resumo agregado das avaliações de uma empresa. */
export type ReviewStats = {
  total: number;
  average: number;
  toGoogle: number;
  privateCount: number;
  googleShare: number;
  byRating: Record<number, number>;
};

export function computeStats(
  rows: { rating: number; destination: Destination }[],
): ReviewStats {
  const total = rows.length;
  const byRating: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let toGoogle = 0;
  for (const r of rows) {
    byRating[r.rating] = (byRating[r.rating] ?? 0) + 1;
    sum += r.rating;
    if (r.destination === "google") toGoogle += 1;
  }
  return {
    total,
    average: total === 0 ? 0 : Math.round((sum / total) * 10) / 10,
    toGoogle,
    privateCount: total - toGoogle,
    googleShare: total === 0 ? 0 : Math.round((toGoogle / total) * 100),
    byRating,
  };
}
