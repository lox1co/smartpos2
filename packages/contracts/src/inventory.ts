import { z } from 'zod';
import {
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  QtyMilliSchema,
  ReasonTextSchema,
  SignedQtyMilliSchema,
  SyncMetaSchema,
} from './primitives';

export const AdjustmentTypeSchema = z.enum([
  'ADJ_DAMAGE',
  'ADJ_EXPIRED',
  'ADJ_LOSS',
  'ADJ_INTERNAL_USE',
  'ADJ_ERROR',
  'ADJ_OTHER',
]);
export type AdjustmentType = z.infer<typeof AdjustmentTypeSchema>;

/** Stock = suma de movimientos. ADJ_COUNT solo lo genera un conteo aprobado. */
export const StockMovementTypeSchema = z.enum([
  'OPENING',
  'PURCHASE',
  'SALE',
  'SALE_VOID',
  'RETURN_CUSTOMER',
  'RETURN_SUPPLIER',
  'ADJ_COUNT',
  ...AdjustmentTypeSchema.options,
]);
export type StockMovementType = z.infer<typeof StockMovementTypeSchema>;

export const StockMovementSchema = z.object({
  id: IdSchema,
  variantId: IdSchema,
  productId: IdSchema,
  type: StockMovementTypeSchema,
  qtyMilli: SignedQtyMilliSchema,
  unitCost: MinorSchema.optional(),
  refId: IdSchema.optional(),
  at: EpochMsSchema,
});
export type StockMovement = z.infer<typeof StockMovementSchema>;

export const StockAdjustmentSchema = z.object({
  id: IdSchema,
  variantId: IdSchema,
  productId: IdSchema,
  type: AdjustmentTypeSchema,
  qtyMilli: SignedQtyMilliSchema,
  note: ReasonTextSchema,
  userId: IdSchema,
  approvedBy: IdSchema.optional(),
  at: EpochMsSchema,
});
export type StockAdjustment = z.infer<typeof StockAdjustmentSchema>;

export const SupplierSchema = z
  .object({
    id: IdSchema,
    name: z.string().trim().min(1).max(120),
    phone: z.string().min(1).max(32).optional(),
  })
  .extend(SyncMetaSchema.shape);
export type Supplier = z.infer<typeof SupplierSchema>;

export const PurchaseItemSchema = z.object({
  variantId: IdSchema,
  productId: IdSchema,
  qtyMilli: QtyMilliSchema,
  /** Costo neto (sin impuesto) en unidades menores. */
  unitCost: MinorSchema,
});
export type PurchaseItem = z.infer<typeof PurchaseItemSchema>;

export const PurchaseSchema = z.object({
  id: IdSchema,
  supplierId: IdSchema.optional(),
  documentRef: z.string().min(1).max(60).optional(),
  items: z.array(PurchaseItemSchema).min(1).max(500),
  receivedBy: IdSchema,
  receivedAt: EpochMsSchema,
});
export type Purchase = z.infer<typeof PurchaseSchema>;
