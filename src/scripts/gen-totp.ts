import { buildOtpAuthUrl, generateTotpSecret } from "../totp.js";

/**
 * Gera um segredo TOTP para o segundo fator do painel.
 * Uso: npm run gen-totp
 * Imprime o segredo + a URL otpauth:// — cadastre no app autenticador
 * (Google Authenticator, Authy, 1Password...) e confirme no painel
 * (Configurações → Segundo fator). Guarde o segredo fora do repositório.
 */
const secret = generateTotpSecret();
process.stdout.write(
  `\nSegredo TOTP: ${secret}\n` +
    `URL otpauth: ${buildOtpAuthUrl(secret, "admin@avaliabem.local")}\n\n` +
    `Depois de cadastrar no autenticador, confirme o código no painel\n` +
    `em Configurações → Segundo fator (TOTP).\n`,
);
