import { z } from 'zod';
import {
  CategorySchema,
  ProductSchema,
  ProductVariantSchema,
  TaxRateSchema,
  UnitSchema,
} from './catalog';
import { CustomerSchema } from './customer';
import { PurchaseSchema, StockAdjustmentSchema } from './inventory';
import { CursorQuerySchema, type Page, pageSchema } from './pagination';
import { PaymentKindSchema, PaymentMethodSchema } from './payment';
import {
  ClientIdSchema,
  EpochMsSchema,
  IdSchema,
  PositiveMinorSchema,
  ReasonTextSchema,
  ReferenceSchema,
} from './primitives';
import { ReturnSchema } from './return';
import { SaleSchema } from './sale';
import { StoreSchema, StoreSettingsSchema } from './settings';
import { CashMovementSchema, ShiftClosedSchema, ShiftOpenedSchema } from './shift';
import { StockTakeSchema } from './stock-take';
import { UserSummarySchema } from './user';

export const SyncEventTypeSchema = z.enum([
  'SALE_CREATED',
  'SALE_VOIDED',
  'RETURN_CREATED',
  'SHIFT_OPENED',
  'SHIFT_CLOSED',
  'CASH_MOVEMENT_RECORDED',
  'STOCK_ADJUSTED',
  'STOCK_TAKE_COMPLETED',
  'PURCHASE_RECEIVED',
  'CUSTOMER_PAYMENT_RECORDED',
  'PRODUCT_UPSERTED',
  'CUSTOMER_UPSERTED',
  'SETTINGS_UPDATED',
]);
export type SyncEventType = z.infer<typeof SyncEventTypeSchema>;

export const SaleVoidedSchema = z.object({
  saleId: IdSchema,
  reason: ReasonTextSchema,
  voidedBy: IdSchema,
  approvedBy: IdSchema.optional(),
  voidedAt: EpochMsSchema,
});

export const CustomerPaymentRecordedSchema = z
  .object({
    id: ClientIdSchema,
    customerId: IdSchema,
    amount: PositiveMinorSchema,
    methodId: IdSchema,
    kind: PaymentKindSchema,
    reference: ReferenceSchema.optional(),
    shiftId: IdSchema.optional(),
    at: EpochMsSchema,
  })
  // Un abono al fiado no se paga con fiado.
  .refine((p) => p.kind !== 'STORE_CREDIT', {
    message: 'Un abono no puede ser STORE_CREDIT',
    path: ['kind'],
  });

export const ProductUpsertedSchema = z
  .object({
    product: ProductSchema,
    variants: z.array(ProductVariantSchema).min(1).max(500),
  })
  .superRefine((p, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', message, path: ['variants'] });
    if (p.variants.filter((v) => v.isDefault).length !== 1) {
      issue('Debe haber exactamente una variante por defecto');
    }
    if (p.variants.some((v) => v.productId !== p.product.id)) {
      issue('Las variantes deben pertenecer al producto');
    }
    if (new Set(p.variants.map((v) => v.id)).size !== p.variants.length) {
      issue('Ids de variante repetidos');
    }
  });

// Sin tenantId/storeId: salen del token de autenticación.
function envelope<T extends SyncEventType, P extends z.ZodType>(type: T, payload: P) {
  return z.object({
    id: ClientIdSchema,
    type: z.literal(type),
    occurredAt: EpochMsSchema,
    deviceId: IdSchema,
    userId: IdSchema,
    schemaVersion: z.literal(1),
    payload,
  });
}

export const SyncEventSchema = z.discriminatedUnion('type', [
  envelope('SALE_CREATED', SaleSchema),
  envelope('SALE_VOIDED', SaleVoidedSchema),
  envelope('RETURN_CREATED', ReturnSchema),
  envelope('SHIFT_OPENED', ShiftOpenedSchema),
  envelope('SHIFT_CLOSED', ShiftClosedSchema),
  envelope('CASH_MOVEMENT_RECORDED', CashMovementSchema),
  envelope('STOCK_ADJUSTED', StockAdjustmentSchema),
  envelope('STOCK_TAKE_COMPLETED', StockTakeSchema),
  envelope('PURCHASE_RECEIVED', PurchaseSchema),
  envelope('CUSTOMER_PAYMENT_RECORDED', CustomerPaymentRecordedSchema),
  envelope('PRODUCT_UPSERTED', ProductUpsertedSchema),
  envelope('CUSTOMER_UPSERTED', CustomerSchema),
  envelope('SETTINGS_UPDATED', StoreSettingsSchema),
]);
export type SyncEvent = z.infer<typeof SyncEventSchema>;

export const PushRequestSchema = z.object({
  events: z.array(SyncEventSchema).min(1).max(20),
});
export type PushRequest = z.infer<typeof PushRequestSchema>;

export const PushResultSchema = z.object({
  eventId: IdSchema,
  status: z.enum(['ok', 'duplicate', 'error']),
  code: z.string().min(1).max(64).optional(),
  message: z.string().max(500).optional(),
});
export type PushResult = z.infer<typeof PushResultSchema>;

export const PushResponseSchema = z.object({
  results: z.array(PushResultSchema),
  serverTime: EpochMsSchema,
});
export type PushResponse = z.infer<typeof PushResponseSchema>;

export const PullCollectionSchema = z.enum([
  'store',
  'taxRates',
  'paymentMethods',
  'units',
  'categories',
  'products',
  'productVariants',
  'customers',
  'users',
]);
export type PullCollection = z.infer<typeof PullCollectionSchema>;

export const PULL_ITEM_SCHEMAS = {
  store: StoreSchema,
  taxRates: TaxRateSchema,
  paymentMethods: PaymentMethodSchema,
  units: UnitSchema,
  categories: CategorySchema,
  products: ProductSchema,
  productVariants: ProductVariantSchema,
  customers: CustomerSchema,
  users: UserSummarySchema,
} as const satisfies Record<PullCollection, z.ZodType>;

export const PullQuerySchema = CursorQuerySchema.extend({
  collection: PullCollectionSchema,
});
export type PullQuery = z.infer<typeof PullQuerySchema>;

export function pullResponseSchema<T extends z.ZodType>(item: T) {
  return pageSchema(item).extend({ serverTime: EpochMsSchema });
}
export type PullResponse<T> = Page<T> & { serverTime: number };
