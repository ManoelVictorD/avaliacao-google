import { z } from "zod";

// Baseline A9: toda entrada externa é validada com schema (Zod) ANTES de usar.

export const slugSchema = z
  .string()
  .min(3)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug deve ser minúsculo, com letras, números e hífens");

export const businessCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  googleUrl: z.string().trim().url().max(500),
  email: z.string().trim().email().max(160).toLowerCase(),
  password: z.string().min(12).max(128),
});

export const businessUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  googleUrl: z.string().trim().url().max(500).optional(),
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

export const totpConfirmSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(12).max(128),
});
