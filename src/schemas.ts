import { z } from "zod";

// Baseline A9: toda entrada externa é validada com schema (Zod) ANTES de usar.

/**
 * googleUrl só pode apontar para o Google (auditoria 12/12): o link é
 * exibido como "Avaliar no Google" — domínio arbitrário viraria phishing
 * com a marca. HTTPS obrigatório + host Google (google.*, g.page,
 * maps.app.goo.gl).
 */
export function isGoogleUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  return (
    host === "g.page" ||
    host === "maps.app.goo.gl" ||
    /(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host)
  );
}

const googleUrlSchema = z
  .string()
  .trim()
  .url()
  .max(500)
  .refine(isGoogleUrl, "googleUrl tem que ser um link HTTPS do Google (google.com, g.page)");

export const slugSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug deve ser minúsculo, com letras, números e hífens");

export const businessCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  googleUrl: googleUrlSchema,
  email: z.string().trim().email().max(160).toLowerCase(),
  password: z.string().min(12).max(128),
});

export const businessUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  googleUrl: googleUrlSchema.optional(),
  thankYouMessage: z.string().trim().min(1).max(280).optional(),
});

export const reviewSubmitSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(1).max(1000),
  authorName: z.string().trim().max(80).optional().default(""),
  // Honeypot anti-bot: campo invisível que humano deixa vazio.
  website: z.string().max(0).optional().default(""),
  challengeId: z.string().min(1).max(80),
  challengeAnswer: z.string().trim().min(1).max(10),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(160).toLowerCase(),
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/)
    .optional(),
});

const totpCodeSchema = z.string().trim().regex(/^\d{6}$/);

/** Setup do TOTP exige a senha atual (sessão roubada não troca o 2º fator). */
export const totpSetupSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  currentCode: totpCodeSchema.optional(),
});

export const totpConfirmSchema = z.object({
  code: totpCodeSchema,
  currentPassword: z.string().min(1).max(128),
  currentCode: totpCodeSchema.optional(),
});

export const totpDisableSchema = z.object({
  code: totpCodeSchema,
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});
