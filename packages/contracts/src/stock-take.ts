import { z } from 'zod';
import { ClientIdSchema, EpochMsSchema, IdSchema, NonNegQtyMilliSchema } from './primitives';

export const StockTakeScopeSchema = z.enum(['ALL', 'CATEGORY']);

export const StockTakeLineSchema = z.object({
  variantId: IdSchema,
  productId: IdSchema,
  /** Stock del sistema al contar; puede ser negativo si la tienda permite stock negativo. */
  systemQtyMilli: z.int(),
  countedQtyMilli: NonNegQtyMilliSchema,
});
export type StockTakeLine = z.infer<typeof StockTakeLineSchema>;

/** Conteo físico ya aprobado (genera movimientos ADJ_COUNT en el servidor). */
export const StockTakeSchema = z
  .object({
    id: ClientIdSchema,
    scope: StockTakeScopeSchema,
    categoryId: IdSchema.optional(),
    startedAt: EpochMsSchema,
    completedAt: EpochMsSchema,
    startedBy: IdSchema,
    approvedBy: IdSchema,
    lines: z.array(StockTakeLineSchema).min(1).max(50000),
  })
  .refine((t) => t.scope !== 'CATEGORY' || t.categoryId !== undefined, {
    message: 'El alcance CATEGORY requiere categoryId',
    path: ['categoryId'],
  });
export type StockTake = z.infer<typeof StockTakeSchema>;
