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

/** ASCII imprimible sin espacios. */
const PRINTABLE_ASCII = /^[\x21-\x7E]+$/;
export const BarcodeSchema = z.string().max(48).regex(PRINTABLE_ASCII);
export const SkuSchema = z.string().max(48).regex(PRINTABLE_ASCII);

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
  .record(plainText(1, 30), plainText(1, 60))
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
