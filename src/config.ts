import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  return value;
}

/**
 * Configuração central. Regra fail-closed (baseline A30/A10): sem
 * SERVER_SECRET em produção o servidor não sobe — nunca usa padrão inseguro.
 */
export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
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
  serverSecret: (() => {
    const raw = process.env.SERVER_SECRET?.trim() ?? "";
    if (raw.length >= 16) return raw;
    // Vazio/curto em produção NÃO passa (o `??` antigo aceitava "").
    if (process.env.NODE_ENV === "production") {
      if (!raw) return required("SERVER_SECRET");
      throw new Error("SERVER_SECRET precisa ter ao menos 16 caracteres em produção");
    }
    return raw || "dev-only-secret-troque-em-producao";
  })(),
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
