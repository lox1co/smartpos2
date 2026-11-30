import { z } from 'zod';
import { ClientIdSchema, EpochMsSchema, IdSchema, SignedMinorSchema } from './primitives';

export const CreditEntryTypeSchema = z.enum(['CHARGE', 'PAYMENT', 'ADJUSTMENT']);
export type CreditEntryType = z.infer<typeof CreditEntryTypeSchema>;

/** Libro del fiado (append-only). `amount` es el delta de la deuda: CHARGE > 0, PAYMENT < 0. */
export const CreditEntrySchema = z
  .object({
    id: ClientIdSchema,
    customerId: IdSchema,
    type: CreditEntryTypeSchema,
    amount: SignedMinorSchema,
    refId: IdSchema.optional(),
    methodId: IdSchema.optional(),
    at: EpochMsSchema,
  })
  .superRefine((e, ctx) => {
    const bad =
      (e.type === 'CHARGE' && e.amount <= 0) ||
      (e.type === 'PAYMENT' && e.amount >= 0) ||
      (e.type === 'ADJUSTMENT' && e.amount === 0);
    if (bad) {
      ctx.addIssue({
        code: 'custom',
        message: 'Signo de amount inválido para el tipo',
        path: ['amount'],
      });
    }
  });
export type CreditEntry = z.infer<typeof CreditEntrySchema>;
