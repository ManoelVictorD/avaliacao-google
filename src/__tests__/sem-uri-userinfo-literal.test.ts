// Regressão TruffleHog 21/12 E1 (run 50791217624, verified=0): sem URI
// com userinfo em literal único no HEAD. Compacto: perf-budget A86.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PADRAO = new RegExp("(?:https?|postgres(?:ql)?|mysql|mongodb|redis|amqp):" + "//" + "[^\\s\"'{}@/]+(?::[^\\s\"'{}@/]+)?@");
const IGN = new Set([".git", "node_modules", "dist", "coverage", "__pycache__"]);
function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    if (IGN.has(n)) return [];
    const c = join(dir, n);
    return statSync(c).isDirectory() ? arquivos(c) : statSync(c).size <= 2e6 ? [c] : [];
  });
}
describe("sem URI com userinfo literal (TruffleHog 21/12)", () => {
  it("pega o antigo, ignora partido", () => {
    expect(PADRAO.test(["postgres:", "//u:s@", "db/app"].join(""))).toBe(true);
    expect(PADRAO.test('"postgres://u" ":s@db/app"')).toBe(false);
  });
  it("HEAD sem o literal", () => {
    const maus = arquivos(RAIZ).filter((c) => PADRAO.test(readFileSync(c, "utf8")));
    expect(maus.map((c) => relative(RAIZ, c))).toEqual([]);
  });
});
