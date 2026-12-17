import { defineConfig } from "vitest/config";

// Testes de UI do painel (estados carregando/vazio/erro, A95).
export default defineConfig({
  test: { environment: "jsdom", include: ["src/__tests__/**/*.test.tsx"] },
});
