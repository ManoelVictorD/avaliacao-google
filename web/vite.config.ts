import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // O plugin do Tailwind v4 é obrigatório: sem ele o `@import "tailwindcss"`
  // gera só o preflight e nenhum utilitário (o painel nasce sem estilo).
  plugins: [react(), tailwindcss()],
  server: { proxy: { "/api": "http://localhost:3000" } },
});
