import { z } from 'zod';
import { RefundSchema } from './payment';
import {
  ClientIdSchema,
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  QtyMilliSchema,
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

export const ReturnItemSchema = z.object({
  id: IdSchema,
  saleItemId: IdSchema,
  productId: IdSchema,
  variantId: IdSchema,
  qtyMilli: QtyMilliSchema,
  destination: ReturnDestinationSchema,
  net: MinorSchema,
  tax: MinorSchema,
  gross: MinorSchema,
});
export type ReturnItem = z.infer<typeof ReturnItemSchema>;

export const ReturnSchema = z.object({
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
});
export type Return = z.infer<typeof ReturnSchema>;
