import { z } from 'zod';
import {
  IdSchema,
  MinorSchema,
  NonNegQtyMilliSchema,
  plainText,
  RateBpSchema,
  SyncMetaSchema,
} from './primitives';

export const UnitSchema = z
  .object({
    id: IdSchema,
    code: z.string().regex(/^[A-Z]{1,6}$/),
    name: plainText(1, 60),
    allowsFraction: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type Unit = z.infer<typeof UnitSchema>;

export const CategorySchema = z
  .object({
    id: IdSchema,
    name: plainText(1, 120),
  })
  .extend(SyncMetaSchema.shape);
export type Category = z.infer<typeof CategorySchema>;

export const TaxRateSchema = z
  .object({
    id: IdSchema,
    name: plainText(1, 60),
    rateBp: RateBpSchema,
    exempt: z.boolean(),
  })
  .extend(SyncMetaSchema.shape)
  .refine((t) => !t.exempt || t.rateBp === 0, {
    message: 'Un impuesto exento debe tener tasa 0',
    path: ['rateBp'],
  });
export type TaxRate = z.infer<typeof TaxRateSchema>;

export const BarcodeSchema = z.string().min(1).max(48);
export const SkuSchema = z.string().min(1).max(48);

export const ProductSchema = z
  .object({
    id: IdSchema,
    name: plainText(1, 200),
    categoryId: IdSchema.optional(),
    unitId: IdSchema,
    isWeighed: z.boolean(),
    taxRateId: IdSchema,
    barcode: BarcodeSchema.optional(),
    sku: SkuSchema.optional(),
    price: MinorSchema,
    cost: MinorSchema,
    minStock: NonNegQtyMilliSchema,
    trackStock: z.boolean(),
    active: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type Product = z.infer<typeof ProductSchema>;

const AttributesSchema = z
  .record(z.string().min(1).max(30), z.string().min(1).max(60))
  .refine((a) => Object.keys(a).length <= 5, 'Máximo 5 atributos');

/** Todo producto tiene >= 1 variante con `isDefault = true` (D12). `price` null hereda del producto. */
export const ProductVariantSchema = z
  .object({
    id: IdSchema,
    productId: IdSchema,
    attributes: AttributesSchema,
    barcode: BarcodeSchema.optional(),
    sku: SkuSchema.optional(),
    price: MinorSchema.nullable(),
    cost: MinorSchema,
    minStock: NonNegQtyMilliSchema,
    isDefault: z.boolean(),
    active: z.boolean(),
  })
  .extend(SyncMetaSchema.shape);
export type ProductVariant = z.infer<typeof ProductVariantSchema>;
