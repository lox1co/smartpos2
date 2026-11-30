import { z } from 'zod';
import {
  ClientIdSchema,
  EpochMsSchema,
  IdSchema,
  MinorSchema,
  plainText,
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

/** Signo estricto por tipo (Q2a). El resto (ADJ_COUNT, ADJ_ERROR, ADJ_OTHER) admite cualquier signo != 0. */
const NEGATIVE_TYPES: readonly string[] = [
  'SALE',
  'RETURN_SUPPLIER',
  'ADJ_DAMAGE',
  'ADJ_EXPIRED',
  'ADJ_LOSS',
  'ADJ_INTERNAL_USE',
];
const POSITIVE_TYPES: readonly string[] = ['OPENING', 'PURCHASE', 'SALE_VOID', 'RETURN_CUSTOMER'];

function signMatchesType(type: string, qtyMilli: number): boolean {
  if (NEGATIVE_TYPES.includes(type)) return qtyMilli < 0;
  if (POSITIVE_TYPES.includes(type)) return qtyMilli > 0;
  return qtyMilli !== 0;
}

const SIGN_ISSUE = {
  message: 'El signo de la cantidad no corresponde al tipo',
  path: ['qtyMilli'],
};

export const StockMovementSchema = z
  .object({
    id: IdSchema,
    variantId: IdSchema,
    productId: IdSchema,
    type: StockMovementTypeSchema,
    qtyMilli: SignedQtyMilliSchema,
    unitCost: MinorSchema.optional(),
    refId: IdSchema.optional(),
    at: EpochMsSchema,
  })
  .refine((m) => signMatchesType(m.type, m.qtyMilli), SIGN_ISSUE);
export type StockMovement = z.infer<typeof StockMovementSchema>;

export const StockAdjustmentSchema = z
  .object({
    id: ClientIdSchema,
    variantId: IdSchema,
    productId: IdSchema,
    type: AdjustmentTypeSchema,
    qtyMilli: SignedQtyMilliSchema,
    note: ReasonTextSchema,
    userId: IdSchema,
    approvedBy: IdSchema.optional(),
    at: EpochMsSchema,
  })
  .refine((a) => signMatchesType(a.type, a.qtyMilli), SIGN_ISSUE);
export type StockAdjustment = z.infer<typeof StockAdjustmentSchema>;

export const SupplierSchema = z
  .object({
    id: IdSchema,
    name: plainText(1, 120),
    phone: plainText(1, 32).optional(),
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
  id: ClientIdSchema,
  supplierId: IdSchema.optional(),
  documentRef: plainText(1, 60).optional(),
  items: z.array(PurchaseItemSchema).min(1).max(500),
  receivedBy: IdSchema,
  receivedAt: EpochMsSchema,
});
export type Purchase = z.infer<typeof PurchaseSchema>;
