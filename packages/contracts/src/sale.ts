import { z } from 'zod';
import { PaymentSchema } from './payment';
import {
  ClientIdSchema,
  CurrencySchema,
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  QtyMilliSchema,
  RateBpSchema,
  ReasonTextSchema,
  SignedMinorSchema,
} from './primitives';
import { CashRoundingModeSchema } from './settings';

export const SaleStatusSchema = z.enum(['COMPLETED', 'VOIDED']);
export type SaleStatus = z.infer<typeof SaleStatusSchema>;

/** Banderas que pone el servidor al ingerir (aceptar y marcar, nunca rechazar por aritmética). */
export const SaleFlagSchema = z.enum(['TOTAL_MISMATCH', 'PAYMENT_MISMATCH']);
export type SaleFlag = z.infer<typeof SaleFlagSchema>;

export const TicketNumberSchema = z.string().regex(/^[A-Z0-9]{1,8}-\d{6,}$/);

export const SaleItemSchema = z
  .object({
    id: IdSchema,
    productId: IdSchema,
    variantId: IdSchema,
    name: z.string().trim().min(1).max(200),
    unitPrice: MinorSchema,
    unitCost: MinorSchema,
    qtyMilli: QtyMilliSchema,
    lineDiscount: MinorSchema,
    lineDiscountReason: ReasonTextSchema.optional(),
    globalDiscountShare: MinorSchema,
    taxRateBp: RateBpSchema,
    net: MinorSchema,
    tax: MinorSchema,
    gross: MinorSchema,
  })
  .refine((i) => i.lineDiscount === 0 || i.lineDiscountReason !== undefined, {
    message: 'El descuento de línea requiere motivo',
    path: ['lineDiscountReason'],
  });
export type SaleItem = z.infer<typeof SaleItemSchema>;

export const SaleApprovalSchema = z.object({
  action: z.enum(['DISCOUNT_OVER_LIMIT', 'PRICE_OVERRIDE', 'CREDIT_OVER_LIMIT']),
  managerId: IdSchema,
  at: EpochMsSchema,
});
export type SaleApproval = z.infer<typeof SaleApprovalSchema>;

/**
 * Venta tal como la envía el cliente. Valida forma y rangos, NUNCA la aritmética de totales
 * ni la suma de pagos: el servidor recalcula y marca TOTAL_MISMATCH / PAYMENT_MISMATCH.
 */
export const SaleSchema = z
  .object({
    id: ClientIdSchema,
    number: TicketNumberSchema,
    registerId: IdSchema,
    shiftId: IdSchema,
    userId: IdSchema,
    customerId: IdSchema.optional(),
    status: z.literal('COMPLETED'),
    currency: CurrencySchema,
    pricesIncludeTax: z.boolean(),
    cashRoundingMinor: MinorSchema,
    cashRoundingMode: CashRoundingModeSchema,
    coreVersion: z.string().min(1).max(32),
    globalDiscount: MinorSchema,
    globalDiscountReason: ReasonTextSchema.optional(),
    subtotal: MinorSchema,
    taxTotal: MinorSchema,
    discountTotal: MinorSchema,
    roundingAdjustment: SignedMinorSchema,
    total: MinorSchema,
    createdAt: EpochMsSchema,
    items: z.array(SaleItemSchema).min(1).max(500),
    payments: z.array(PaymentSchema).min(1).max(10),
    approvals: z.array(SaleApprovalSchema).default([]),
  })
  .refine((s) => s.customerId !== undefined || !s.payments.some((p) => p.kind === 'STORE_CREDIT'), {
    message: 'El crédito de tienda requiere cliente',
    path: ['customerId'],
  });
export type Sale = z.infer<typeof SaleSchema>;

export const SaleReviewSchema = z.object({
  saleId: IdSchema,
  number: TicketNumberSchema,
  flags: z.array(SaleFlagSchema).min(1),
  clientTotal: MinorSchema,
  serverTotal: MinorSchema,
  coreVersion: z.string().min(1).max(32),
  createdAt: EpochMsSchema,
});
export type SaleReview = z.infer<typeof SaleReviewSchema>;
