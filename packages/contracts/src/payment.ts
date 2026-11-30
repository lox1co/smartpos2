import { z } from 'zod';
import {
  ClientIdSchema,
  IdSchema,
  MinorSchema,
  PositiveMinorSchema,
  plainText,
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
    label: plainText(1, 60),
    enabled: z.boolean(),
    requiresReference: z.boolean(),
    sortOrder: z.int().nonnegative(),
  })
  .extend(SyncMetaSchema.shape);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

/** Registro de un pago (la app nunca procesa pagos ni guarda datos de tarjeta). */
export const PaymentBaseSchema = z.object({
  id: ClientIdSchema,
  methodId: IdSchema,
  kind: PaymentKindSchema,
  amount: PositiveMinorSchema,
  tendered: PositiveMinorSchema.optional(),
  change: MinorSchema.optional(),
  reference: ReferenceSchema.optional(),
});

/**
 * Solo forma: `tendered` y `change` van juntos y solo en CASH. La aritmética (vuelto, suma de
 * pagos) la comprueba `settlementIssues` de core y el servidor marca PAYMENT_MISMATCH.
 */
export const PaymentSchema = PaymentBaseSchema.superRefine((p, ctx) => {
  const hasTendered = p.tendered !== undefined;
  const hasChange = p.change !== undefined;
  if (p.kind !== 'CASH' && (hasTendered || hasChange)) {
    ctx.addIssue({ code: 'custom', message: 'tendered/change solo aplican a CASH' });
  } else if (hasTendered !== hasChange) {
    ctx.addIssue({ code: 'custom', message: 'tendered y change van juntos' });
  }
});
export type Payment = z.infer<typeof PaymentSchema>;

/** Reembolso registrado: un pago sin entregado/vuelto. */
export const RefundSchema = PaymentBaseSchema.omit({ tendered: true, change: true });
export type Refund = z.infer<typeof RefundSchema>;
