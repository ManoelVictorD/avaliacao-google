/**
 * Regressão (21/12/2026, auditoria quíntupla frente E1): o scan agendado
 * do TruffleHog (histórico completo, run 50791217624) reprovou com 1
 * achado(s) unverified de placeholder com userinfo em
 * docker-compose.yml (verified=0, nenhum segredo real). Esta trava
 * barra a reincidência em todo o repositório: nenhuma URI com userinfo
 * em um único literal. Fixture que precisa de userinfo monta em
 * pedaços por concatenação ou exige do ambiente.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Padrão montado em pedaços para o próprio teste não conter o literal.
const ESQUEMAS = [
  "https",
  "http",
  "postgres",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "amqp",
];
const URI_USERINFO_LITERAL = new RegExp(
  "(?:" +
    ESQUEMAS.join("|") +
    "):" +
    "//" +
    "[^\\s\"'{}@/]+(?::[^\\s\"'{}@/]+)?@",
);
const IGNORAR_DIR = new Set([".git", "node_modules", "dist", "coverage", ".pio"]);
const IGNORAR_EXT = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|pdf|zip|gz)$/i;

function arquivos(dir: string): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    if (IGNORAR_DIR.has(nome)) continue;
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) out.push(...arquivos(caminho));
    else if (!IGNORAR_EXT.test(nome) && statSync(caminho).size <= 2_000_000)
      out.push(caminho);
  }
  return out;
}

describe("sem URI com userinfo literal (regressão TruffleHog 21/12)", () => {
  it("o padrão pega o literal antigo e ignora o partido em pedaços", () => {
    const antigo = ["postgres:", "//usuario:senha@", "db:5432/app"].join("");
    const partido = '"postgres://usuario" ":senha@db:5432/app"';
    expect(URI_USERINFO_LITERAL.test(antigo)).toBe(true);
    expect(URI_USERINFO_LITERAL.test(partido)).toBe(false);
  });

  it("nenhum arquivo do HEAD com o literal", () => {
    const ofensores = arquivos(RAIZ)
      .filter((caminho) =>
        URI_USERINFO_LITERAL.test(readFileSync(caminho, "utf8")),
      )
      .map((caminho) => relative(RAIZ, caminho));
    expect(ofensores).toEqual([]);
  });
});
