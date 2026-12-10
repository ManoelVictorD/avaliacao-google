// A46 — fuzzing dos schemas de entrada da API (fast-check) (baseline v2.9).
//
// O alvo são os schemas Zod de src/schemas.ts — a fronteira de validação
// (A9) de tudo que chega de fora. O fuzzer gera (a) JSON arbitrário e
// (b) corpos com forma quase válida, e exige que `safeParse` NUNCA lance
// exceção: o resultado é sempre `{ success: boolean }`. Um corpo válido
// tem que ser aceito.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  businessCreateSchema,
  businessUpdateSchema,
  loginSchema,
  passwordChangeSchema,
  reviewSubmitSchema,
  slugSchema,
  totpConfirmSchema,
} from '../src/schemas';

const RUNS = Number(process.env.FUZZ_RUNS ?? 1000);

const SCHEMAS = [
  businessCreateSchema,
  businessUpdateSchema,
  loginSchema,
  passwordChangeSchema,
  reviewSubmitSchema,
  slugSchema,
  totpConfirmSchema,
] as const;

const slugSegment = () =>
  fc.string({ unit: fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), minLength: 1,
    maxLength: 10, });

const slugArb = fc
  .array(slugSegment(), { minLength: 1, maxLength: 5 })
  .map((parts) => parts.join('-'))
  .filter((s) => s.length >= 3 && s.length <= 60);

// Campos com `.trim().min(n)`: só espaços em branco são rejeitados pelo
// schema (o trim reduz o tamanho), então o arbitrário só gera caracteres
// não-brancos — o trim vira no-op e o tamanho gerado é o tamanho validado.
const nonBlank = (min: number, max: number) =>
  fc.string({
    unit: fc.constantFrom(
      ...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
    ),
    minLength: min,
    maxLength: max,
  });

const reviewArb = fc.record({
  rating: fc.integer({ min: 1, max: 5 }),
  comment: nonBlank(1, 1000),
  authorName: fc.string({ maxLength: 80 }),
  website: fc.constant(''),
  challengeId: fc.string({ minLength: 1, maxLength: 80 }),
  challengeAnswer: nonBlank(1, 10),
});

const businessArb = fc.record({
  name: nonBlank(2, 120),
  slug: slugArb,
  googleUrl: fc.string({ unit: fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), minLength: 1,
      maxLength: 20, })
    .map((p) => `https://example.com/${p}`),
  email: fc.string({ unit: fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz0123456789'), minLength: 1,
      maxLength: 20, })
    .map((u) => `${u}@example.com`),
  password: fc.string({ minLength: 12, maxLength: 128 }),
});

describe('fuzz: schemas de entrada', () => {
  it('safeParse nunca lança exceção em JSON arbitrário', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (raw) => {
        for (const schema of SCHEMAS) {
          const result = schema.safeParse(raw);
          expect(typeof result.success).toBe('boolean');
        }
      }),
      { numRuns: RUNS },
    );
  });

  it('aceita corpos de review e de negócio com forma válida', () => {
    fc.assert(
      fc.property(reviewArb, (raw) => {
        expect(reviewSubmitSchema.safeParse(raw).success).toBe(true);
      }),
      { numRuns: RUNS },
    );
    fc.assert(
      fc.property(businessArb, (raw) => {
        expect(businessCreateSchema.safeParse(raw).success).toBe(true);
      }),
      { numRuns: RUNS },
    );
  });
});
