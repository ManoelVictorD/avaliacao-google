import argon2 from "argon2";
import { FastifyInstance } from "fastify";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { config } from "./config.js";
import { createDb, type Db } from "./db.js";
import { buildApp } from "./server.js";
import { createBusiness, createBusinessUser, getBusinessBySlug, getUserByEmail } from "./store.js";
import { audit } from "./audit.js";
import cron from "node-cron";
import { runAlertJob } from "./jobs/alertJob.js";

export type AppContext = { app: FastifyInstance; db: Db };

/** Seed da conta da empresa (primeira subida): cria a empresa demo + usuário admin. */
async function seed(db: Db): Promise<void> {
  const existing = await getBusinessBySlug(db.client, "salao-exemplo");
  if (existing) return;
  if (!config.adminPasswordHash) {
    // Em dev/demo sem hash configurado, o servidor gera uma senha efêmera
    // e a imprime no log — nunca usa senha padrão fixa.
    // Senha efêmera de admin: 24 bytes de CSPRNG (192 bits) — nunca
    // gerador não-criptográfico (previsível, ~41 bits no formato antigo). A69: regressão
    // em src/__tests__/seed-credential.test.ts.
    const ephemeral = `avaliabem-${randomBytes(24).toString("base64url")}`;
    const hash = await argon2.hash(ephemeral);
    const business = await createBusiness(db.client, {
      name: "Salão Exemplo",
      slug: "salao-exemplo",
      googleUrl: "https://www.google.com/maps/search/?api=1&query=Sal%C3%A3o+Exemplo",
    });
    await createBusinessUser(db.client, { businessId: business.id, email: config.adminEmail, passwordHash: hash });
    // A11 — a senha efêmera NUNCA vai para o log: ela é gravada em
    // `data/.avaliabem-temp-password` (modo 0600, só o operador lê) e o
    // log informa apenas o caminho. `data/` está no .gitignore.
    const passwordFile = join(process.cwd(), "data", ".avaliabem-temp-password");
    mkdirSync(join(process.cwd(), "data"), { recursive: true });
    writeFileSync(passwordFile, `${config.adminEmail}:${ephemeral}\n`, { mode: 0o600 });
    process.stdout.write(
      `\n[AvaliaBem] Conta demo criada — e-mail: ${config.adminEmail}\n` +
        `[AvaliaBem] Senha temporária gravada em: ${passwordFile} (apague o arquivo após o primeiro acesso).\n` +
        `[AvaliaBem] Troque a senha no painel e ative o segundo fator (TOTP).\n\n`,
    );
    return;
  }
  const business = await createBusiness(db.client, {
    name: "Salão Exemplo",
    slug: "salao-exemplo",
    googleUrl: "https://www.google.com/maps/search/?api=1&query=Sal%C3%A3o+Exemplo",
  });
  const user = await getUserByEmail(db.client, config.adminEmail);
  if (!user) {
    await createBusinessUser(db.client, {
      businessId: business.id,
      email: config.adminEmail,
      passwordHash: config.adminPasswordHash,
    });
  }
  await audit(db.client, { businessId: business.id, actor: "system", action: "seed.business", resource: `business:${business.id}` });
}

export async function createApp(): Promise<AppContext> {  const db = await createDb(config.databaseUrl);
  await seed(db);
  const app = await buildApp(db.client);
  // Job diário de alertas — 09:00 (America/Sao_Paulo).
  cron.schedule(
    "0 9 * * *",
    async () => {
      const result = await runAlertJob(db.client, config.alertWebhookUrl);
      process.stdout.write(`[AvaliaBem] Job de alertas: ${JSON.stringify(result)}\n`);
    },
    { timezone: "America/Sao_Paulo" },
  );
  return { app, db };
}

// Ponto de entrada (tsx watch / node dist/index.js).
const ctx = await createApp();
await ctx.app.listen({ port: config.port, host: "0.0.0.0" });
process.stdout.write(
  `[AvaliaBem] Servidor no ar em http://localhost:${config.port} ` +
    `(banco: ${ctx.db.mode === "postgres" ? "Postgres" : "em memória — demo"})\n`,
);
