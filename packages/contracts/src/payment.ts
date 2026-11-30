import { z } from 'zod';
import {
  IdSchema,
  MinorSchema,
  PositiveMinorSchema,
  ReferenceSchema,
  SyncMetaSchema,
} from './primitives';

export const PaymentKindSchema = z.enum([
  'CASH',
  'CARD_DEBIT',
  'CARD_CREDIT',
  'TRANSFER',
  'YAPE',
  'PLIN',
  'WALLET',
  'STORE_CREDIT',
  'OTHER',
]);
export type PaymentKind = z.infer<typeof PaymentKindSchema>;

export const PaymentMethodSchema = z
  .object({
    id: IdSchema,
    kind: PaymentKindSchema,
    label: z.string().trim().min(1).max(60),
    enabled: z.boolean(),
    requiresReference: z.boolean(),
    sortOrder: z.int().nonnegative(),
  })
  .extend(SyncMetaSchema.shape);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

/** Registro de un pago (la app nunca procesa pagos ni guarda datos de tarjeta). */
export const PaymentBaseSchema = z.object({
  id: IdSchema,
  methodId: IdSchema,
  kind: PaymentKindSchema,
  amount: PositiveMinorSchema,
  tendered: PositiveMinorSchema.optional(),
  change: MinorSchema.optional(),
  reference: ReferenceSchema.optional(),
});

export const PaymentSchema = PaymentBaseSchema.superRefine((p, ctx) => {
  const hasTendered = p.tendered !== undefined;
  const hasChange = p.change !== undefined;
  if (p.kind !== 'CASH') {
    if (hasTendered || hasChange) {
      ctx.addIssue({ code: 'custom', message: 'tendered/change solo aplican a CASH' });
    }
    return;
  }
  if (hasTendered !== hasChange) {
    ctx.addIssue({ code: 'custom', message: 'tendered y change van juntos' });
    return;
  }
  if (hasTendered && p.tendered !== undefined && p.change !== undefined) {
    if (p.tendered - p.change !== p.amount) {
      ctx.addIssue({ code: 'custom', message: 'tendered - change debe ser igual a amount' });
    }
  }
});
export type Payment = z.infer<typeof PaymentSchema>;

/** Reembolso registrado: un pago sin entregado/vuelto. */
export const RefundSchema = PaymentBaseSchema.omit({ tendered: true, change: true });
export type Refund = z.infer<typeof RefundSchema>;
