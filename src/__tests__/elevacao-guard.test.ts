// Elevação onda 12 (16/12/2026, piso A88/A89): guarda anti-innerHTML
// dinâmico e anti-monolito de UI (>800 linhas). Nenhum arquivo de
// interface alterado nesta onda (não-visual); a guarda trava a premissa.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
const DIRS = ["src", "web/src"];
function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (/\.(js|mjs|ts|tsx|jsx|html)$/.test(nome) && !/\.test\./.test(nome)) out.push(caminho);
  }
  return out;
}
describe("elevação onda 12 — innerHTML seguro e monolito de UI", () => {
  it("nenhum innerHTML/outerHTML/document.write/dangerouslySetInnerHTML em src/web", () => {
    for (const dir of DIRS) {
      for (const arquivo of arquivos(join(process.cwd(), dir))) {
        const codigo = readFileSync(arquivo, "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/^\s*\/\/.*$/gm, "");
        expect(codigo, arquivo).not.toMatch(/\.(innerHTML|outerHTML)\s*\+?=/);
        expect(codigo, arquivo).not.toMatch(/document\.write\s*\(/);
        expect(codigo, arquivo).not.toContain("dangerouslySetInnerHTML");
      }
    }
  });
  it("nenhum arquivo de código de UI acima de 800 linhas", () => {
    for (const dir of DIRS) {
      for (const arquivo of arquivos(join(process.cwd(), dir))) {
        const linhas = readFileSync(arquivo, "utf8").split("\n").length;
        expect(linhas, arquivo).toBeLessThanOrEqual(800);
      }
    }
  });
});

import { vi } from "vitest";
import { ChallengeStore } from "../rateLimit.js";
describe("elevação onda 12 — mutante morto (expiração do desafio)", () => {
  it("desafio anti-spam expira em 5 minutos", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
      const store = new ChallengeStore();
      const { id, question } = store.issue();
      const nums = question.match(/\d+/g)?.map(Number) ?? [];
      const answer = String((nums[0] ?? 0) + (nums[1] ?? 0));
      vi.setSystemTime(new Date("2026-12-16T12:06:00Z"));
      expect(store.verify(id, answer)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("auditoria especializada 17/12/2026 — regressões reais", () => {
  it("vite.config registra o plugin do Tailwind v4 (painel nascia sem estilo)", () => {
    const cfg = readFileSync(join(process.cwd(), "web/vite.config.ts"), "utf8");
    expect(cfg).toContain("@tailwindcss/vite");
    expect(cfg).toContain("tailwindcss()");
  });
  it("login tem landmark main (axe landmark-one-main)", () => {
    const login = readFileSync(join(process.cwd(), "web/src/pages/Login.tsx"), "utf8");
    expect(login).toContain("<main");
  });
});
