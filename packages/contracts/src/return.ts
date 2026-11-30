import { z } from 'zod';
import { RefundSchema } from './payment';
import {
  ClientIdSchema,
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  QtyMilliSchema,
  RateBpSchema,
  ReasonTextSchema,
  SignedMinorSchema,
} from './primitives';
import { TicketNumberSchema } from './sale';

export const ReturnReasonSchema = z.enum([
  'DEFECTIVE',
  'WRONG_ITEM',
  'CUSTOMER_CHANGED_MIND',
  'EXPIRED',
  'OTHER',
]);
export type ReturnReason = z.infer<typeof ReturnReasonSchema>;

export const ReturnDestinationSchema = z.enum(['RESTOCK', 'SHRINK']);
export type ReturnDestination = z.infer<typeof ReturnDestinationSchema>;

/**
 * Con ticket: `saleItemId` y nada de `unitCost`/`taxRateBp` (se heredan de la venta).
 * Sin ticket: sin `saleItemId`, con `unitCost` y `taxRateBp` propios (lo valida ReturnSchema).
 */
export const ReturnItemSchema = z.object({
  id: ClientIdSchema,
  saleItemId: IdSchema.optional(),
  productId: IdSchema,
  variantId: IdSchema,
  qtyMilli: QtyMilliSchema,
  destination: ReturnDestinationSchema,
  unitCost: MinorSchema.optional(),
  taxRateBp: RateBpSchema.optional(),
  net: MinorSchema,
  tax: MinorSchema,
  gross: MinorSchema,
});
export type ReturnItem = z.infer<typeof ReturnItemSchema>;

export const ReturnSchema = z
  .object({
    id: ClientIdSchema,
    number: TicketNumberSchema,
    /** Ausente: devolución sin ticket, autorizada por un gerente (`approvedBy`). */
    saleId: IdSchema.optional(),
    shiftId: IdSchema,
    userId: IdSchema,
    reason: ReturnReasonSchema,
    note: ReasonTextSchema.optional(),
    items: z.array(ReturnItemSchema).min(1).max(500),
    refunds: z.array(RefundSchema).min(1).max(10),
    refundTotal: MinorSchema,
    roundingAdjustment: SignedMinorSchema,
    approvedBy: IdSchema.optional(),
    createdAt: EpochMsSchema,
  })
  .superRefine((r, ctx) => {
    const issue = (message: string, path: (string | number)[]) =>
      ctx.addIssue({ code: 'custom', message, path });
    if (r.saleId !== undefined) {
      r.items.forEach((item, i) => {
        if (item.saleItemId === undefined) issue('Falta saleItemId', ['items', i, 'saleItemId']);
        if (item.unitCost !== undefined || item.taxRateBp !== undefined) {
          issue('unitCost/taxRateBp se heredan de la venta', ['items', i]);
        }
      });
      return;
    }
    // Sin ticket: autorizada por gerente, sin redondeo ni crédito de tienda.
    if (r.approvedBy === undefined) issue('Falta approvedBy', ['approvedBy']);
    if (r.roundingAdjustment !== 0) issue('roundingAdjustment debe ser 0', ['roundingAdjustment']);
    if (r.refunds.some((f) => f.kind === 'STORE_CREDIT')) {
      issue('No se reembolsa a crédito de tienda sin ticket', ['refunds']);
    }
    r.items.forEach((item, i) => {
      if (item.saleItemId !== undefined) issue('saleItemId no aplica sin ticket', ['items', i]);
      if (item.unitCost === undefined || item.taxRateBp === undefined) {
        issue('Faltan unitCost y taxRateBp', ['items', i]);
      }
    });
  });
export type Return = z.infer<typeof ReturnSchema>;
