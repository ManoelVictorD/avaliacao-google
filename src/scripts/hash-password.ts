import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Gera um hash Argon2 para ADMIN_PASSWORD_HASH.
 * Uso: npm run hash-password -- 'SuaSenhaForte123!'
 * A senha é passada como argumento (não fica no histórico do shell do
 * repositório) e o hash é impresso para colar no .env.
 */
const password = process.argv[2];
if (!password || password.length < 12) {
  process.stderr.write("Uso: npm run hash-password -- 'SenhaCom12OuMais'\n");
  process.exit(1);
}
const argon2 = (await import("argon2")).default;
const hash = await argon2.hash(password);
process.stdout.write(`\nADMIN_PASSWORD_HASH=${hash}\n\n`);

const here = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(here, "../../.env");
try {
  const env = readFileSync(envPath, "utf8");
  if (/^ADMIN_PASSWORD_HASH=/m.test(env)) {
    writeFileSync(envPath, env.replace(/^ADMIN_PASSWORD_HASH=.*$/m, `ADMIN_PASSWORD_HASH=${hash}`));
  } else {
    writeFileSync(envPath, `${env.replace(/\n?$/, "\n")}ADMIN_PASSWORD_HASH=${hash}\n`);
  }
  process.stdout.write("Hash gravado no .env (se o arquivo existia).\n");
} catch {
  process.stdout.write("Arquivo .env não encontrado — cole o hash manualmente.\n");
}
