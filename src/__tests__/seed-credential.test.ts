// A69 — regressão do achado bloqueante da auditoria quíntupla 14/12/2026:
// a senha efêmera de admin do seed era gerada com Math.random (~8 chars
// base36, previsível) com o servidor escutando 0.0.0.0. Credencial só pode
// nascer de CSPRNG (node:crypto randomBytes, >= 24 bytes).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const src = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexTs = readFileSync(join(src, "index.ts"), "utf8");
const authTs = readFileSync(join(src, "routes", "auth.ts"), "utf8");

describe("seed de credencial admin (regressão A69)", () => {
  it("senha efêmera usa randomBytes(24) de node:crypto, nunca Math.random", () => {
    expect(indexTs).toContain('from "node:crypto"');
    expect(indexTs).toMatch(/randomBytes\((2[4-9]|[3-9]\d|\d{3,})\)/);
    expect(indexTs).not.toMatch(/Math\.random\s*\(/);
  });

  it("hash dummy anti-timing também não usa Math.random", () => {
    expect(authTs).not.toMatch(/Math\.random\s*\(/);
    expect(authTs).toContain("randomBytes(24)");
  });
});
