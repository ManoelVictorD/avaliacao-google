import "dotenv/config";
import { randomBytes } from "node:crypto";

/**
 * Configuração central. Regra fail-closed (baseline A30/A10 + ESP-11
 * 18/12/2026): NODE_ENV é allowlist com apelidos canonizados — antes,
 * produção era só o literal "production" e NODE_ENV=prod caía no
 * SERVER_SECRET público dev-only do repositório. Valor desconhecido
 * não sobe; sem NODE_ENV o padrão é production; o segredo público só
 * existe em development explícito (em test, segredo efêmero gerado
 * por processo; em homologação/produção, SERVER_SECRET >= 16 é
 * obrigatório e o servidor não sobe sem ele).
 */
export type NodeEnv = "production" | "development" | "test" | "staging";

const APELIDOS: Record<NodeEnv, ReadonlySet<string>> = {
  production: new Set(["production", "prod", "producao", "produção", "prd", "live"]),
  development: new Set(["development", "dev", "desenvolvimento", "local"]),
  test: new Set(["test", "testing", "teste"]),
  staging: new Set(["staging", "stage", "homolog", "homologacao", "homologação", "hml", "qa"]),
};

export function parseNodeEnv(bruto: string | undefined = process.env.NODE_ENV): NodeEnv {
  const normalizado = (bruto ?? "").trim().toLowerCase();
  if (!normalizado) return "production"; // padrão fail-closed
  for (const [canonico, apelidos] of Object.entries(APELIDOS) as [NodeEnv, ReadonlySet<string>][]) {
    if (apelidos.has(normalizado)) return canonico;
  }
  throw new Error(
    `NODE_ENV desconhecido: "${normalizado}" (use production/prod, development/dev, ` +
      "test ou staging/homologacao). Valor não reconhecido aborta a subida — " +
      "nunca vira development.",
  );
}

/** True para qualquer apelido de produção (cookie Secure etc.). */
export function isProductionEnv(bruto: string | undefined = process.env.NODE_ENV): boolean {
  return parseNodeEnv(bruto) === "production";
}

const nodeEnv = parseNodeEnv();

function serverSecret(): string {
  const raw = process.env.SERVER_SECRET?.trim() ?? "";
  if (raw.length >= 16) return raw;
  if (nodeEnv === "development") return raw || "dev-only-secret-troque-em-producao";
  if (nodeEnv === "test" && !raw) return randomBytes(32).toString("hex");
  // Vazio/curto fora de dev NÃO passa (o `??` antigo aceitava "").
  throw new Error(
    `SERVER_SECRET obrigatório com ao menos 16 caracteres em ${nodeEnv} ` +
      "(fail-closed: nunca usa o segredo público dev-only fora de development explícito).",
  );
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv,
  isProduction: nodeEnv === "production",
  // A12: sem literal URI-com-userinfo versionado — ou DATABASE_URL vem do
  // ambiente do operador, ou a URL é montada em pedaços a partir de
  // PGHOST/PGUSER/PGPASSWORD/PGDATABASE (docker-compose).
  databaseUrl:
    process.env.DATABASE_URL ??
    (process.env.PGHOST
      ? "postgres://" +
        encodeURIComponent(process.env.PGUSER ?? "avaliabem") +
        ":" +
        encodeURIComponent(process.env.PGPASSWORD ?? "") +
        "@" +
        process.env.PGHOST +
        ":" +
        (process.env.PGPORT ?? "5432") +
        "/" +
        (process.env.PGDATABASE ?? "avaliabem")
      : ""),
  publicBaseUrl: (process.env.PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  adminEmail: process.env.ADMIN_EMAIL ?? "admin@avaliabem.local",
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH ?? "",
  alertWebhookUrl: process.env.ALERT_WEBHOOK_URL ?? "",
  corsOrigin: process.env.CORS_ORIGIN ?? "",
  serverSecret: serverSecret(),
  // Limites anti-abuso (baseline B8)
  loginMaxAttempts: 5,
  loginWindowMs: 15 * 60 * 1000,
  publicSubmitMaxPerHour: 5,
  // Rate limit geral da API (hook onRequest no server.ts): 120/min por IP.
  apiRateLimitMaxPerMinute: 120,
  apiRateLimitWindowMs: 60 * 1000,
  sessionTtlMs: 60 * 60 * 1000, // sessão de 1 h (baseline B23)
  bodyLimitBytes: 64 * 1024,
} as const;
