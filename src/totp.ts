import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * TOTP (RFC 6238) — MFA do painel da empresa (baseline B1).
 * Implementação própria, sem dependência externa: HMAC-SHA1, janela de
 * 30 s, tolerância de ±1 passo. O segredo é base32 (RFC 4648).
 */

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function generateTotpSecret(bytes = 20): string {
  const buf = randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function encodeBase32(data: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function decodeBase32(input: string): Buffer {
  const clean = input.replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error("Segredo TOTP inválido (base32).");
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function hotp(secret: Buffer, counter: bigint): string {
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(counter);
  const hmac = createHmac("sha1", secret).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

export function totpCode(secretBase32: string, at: Date = new Date()): string {
  const secret = decodeBase32(secretBase32);
  const counter = BigInt(Math.floor(at.getTime() / 1000 / 30));
  return hotp(secret, counter);
}

/**
 * Verifica o código aceitando o passo atual e ±1 e devolve O PASSO aceito
 * (null = inválido). Guardar o último passo aceito por usuário é o que
 * impede replay do mesmo código dentro da janela de ~90 s (auditoria 12/12).
 */
export function verifyTotpStep(secretBase32: string, code: string, at: Date = new Date()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  let secret: Buffer;
  try {
    secret = decodeBase32(secretBase32);
  } catch {
    return null;
  }
  const now = Math.floor(at.getTime() / 1000 / 30);
  const codeBuf = Buffer.from(code);
  for (const step of [-1, 0, 1]) {
    const expected = Buffer.from(hotp(secret, BigInt(now + step)));
    if (expected.length === codeBuf.length && timingSafeEqual(expected, codeBuf)) return now + step;
  }
  return null;
}

/** Verifica o código aceitando o passo atual e ±1 (tolerância de relógio). */
export function verifyTotp(secretBase32: string, code: string, at: Date = new Date()): boolean {
  return verifyTotpStep(secretBase32, code, at) !== null;
}

export function buildOtpAuthUrl(secret: string, account: string, issuer = "AvaliaBem"): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
