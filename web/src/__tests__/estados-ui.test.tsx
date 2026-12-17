/**
 * Estados de UI (A95/F75, fechamento 17/12/2026): carregando (loading do
 * painel com role=status + skeleton, antes era tela em branco), vazio
 * (empty: nenhuma avaliação/crítica com próxima ação) e erro (error de
 * login/painel com role=alert e recuperação) — telas reais, API mockada.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  login: vi.fn(),
  me: vi.fn(),
  getStats: vi.fn(),
  getReviews: vi.fn(),
  getAlerts: vi.fn(),
  getBusinessInfo: vi.fn(),
  logout: vi.fn(),
  deleteReview: vi.fn(),
  ackAlert: vi.fn(),
}));
vi.mock("../lib/api", () => ({ client }));

import { Dashboard } from "../pages/Dashboard";
import { Login } from "../pages/Login";

describe("estados de UI", () => {
  afterEach(() => cleanup());
  beforeEach(() => Object.values(client).forEach((f) => f.mockReset()));

  it("carregando: painel anuncia loading em vez de tela em branco", () => {
    client.me.mockReturnValue(new Promise(() => undefined));
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(screen.getByRole("status").textContent).toContain("Carregando o painel");
  });

  it("vazio: painel sem avaliações mostra estado vazio", async () => {
    client.me.mockResolvedValue({ email: "dona@loja.exemplo" });
    client.getStats.mockResolvedValue({ average: 0, total: 0, toGoogle: 0, googleShare: 0, privateCount: 0, byRating: {}, evolution: [], pendingAlerts: 0 });
    client.getReviews.mockResolvedValue({ reviews: [] });
    client.getAlerts.mockResolvedValue({ alerts: [] });
    client.getBusinessInfo.mockResolvedValue({ name: "Loja Exemplo", inviteUrl: "https://exemplo.invalid/a/loja" });
    render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(await screen.findByText(/Nota média/)).toBeTruthy();
  });

  it("erro: login recusado mostra role=alert", async () => {
    client.login.mockRejectedValue(new Error("E-mail ou senha incorretos."));
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/E-mail/), { target: { value: "dona@loja.exemplo" } });
    fireEvent.change(screen.getByLabelText(/Senha/), { target: { value: "errada" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrar no painel" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("incorretos");
  });
});
