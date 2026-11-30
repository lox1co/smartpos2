import { describe, expect, it } from 'vitest';
import {
  CategorySchema,
  ProductSchema,
  ProductVariantSchema,
  TaxRateSchema,
  UnitSchema,
} from './catalog';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const V4 = '550e8400-e29b-41d4-a716-446655440000';
const meta = { updatedAt: 1764374400000, deletedAt: null };

const product = {
  id: id(1),
  name: 'Arroz 1 kg',
  categoryId: id(2),
  unitId: id(3),
  isWeighed: false,
  taxRateId: id(4),
  barcode: '7750001000012',
  sku: 'ARR-001',
  price: 590,
  cost: 410,
  minStock: 5000,
  trackStock: true,
  active: true,
  ...meta,
};

const variant = {
  id: id(10),
  productId: id(1),
  attributes: { Talla: 'M', Color: 'Azul' },
  barcode: '7750001000029',
  sku: 'ARR-001-M',
  price: null,
  cost: 410,
  minStock: 0,
  isDefault: false,
  active: true,
  ...meta,
};

describe('UnitSchema', () => {
  const unit = { id: id(3), code: 'KG', name: 'Kilogramo', allowsFraction: true, ...meta };
  it('válido', () => expect(UnitSchema.safeParse(unit).success).toBe(true));
  it('code en mayúsculas 1..6', () => {
    expect(UnitSchema.safeParse({ ...unit, code: 'kg' }).success).toBe(false);
    expect(UnitSchema.safeParse({ ...unit, code: 'ABCDEFG' }).success).toBe(false);
  });
  it('conserva SyncMeta (los borrados llegan al cliente)', () => {
    const parsed = UnitSchema.parse({ ...unit, updatedAt: 7, deletedAt: 9 });
    expect(parsed).toMatchObject({ updatedAt: 7, deletedAt: 9 });
  });
  it('sin SyncMeta es inválido', () => {
    const { updatedAt, deletedAt, ...rest } = unit;
    expect(UnitSchema.safeParse(rest).success).toBe(false);
  });
});

describe('CategorySchema', () => {
  it('válido', () => {
    expect(CategorySchema.safeParse({ id: id(2), name: 'Abarrotes', ...meta }).success).toBe(true);
  });
  it('requiere nombre', () => {
    expect(CategorySchema.safeParse({ id: id(2), ...meta }).success).toBe(false);
  });
  it('conserva SyncMeta', () => {
    const parsed = CategorySchema.parse({
      id: id(2),
      name: 'Abarrotes',
      updatedAt: 3,
      deletedAt: 4,
    });
    expect(parsed).toMatchObject({ updatedAt: 3, deletedAt: 4 });
  });
  it('nombre con caracteres de control inválido', () => {
    expect(CategorySchema.safeParse({ id: id(2), name: 'Aba\u0000rrotes', ...meta }).success).toBe(
      false,
    );
  });
});

describe('TaxRateSchema', () => {
  const rate = { id: id(4), name: 'IGV', rateBp: 1800, exempt: false, ...meta };
  it('válido', () => expect(TaxRateSchema.safeParse(rate).success).toBe(true));
  it('rateBp 10001 inválido', () => {
    expect(TaxRateSchema.safeParse({ ...rate, rateBp: 10001 }).success).toBe(false);
  });
  it('exento con rateBp > 0 inválido', () => {
    expect(TaxRateSchema.safeParse({ ...rate, exempt: true, rateBp: 1800 }).success).toBe(false);
  });
  it('exento con rateBp 0 válido', () => {
    expect(TaxRateSchema.safeParse({ ...rate, exempt: true, rateBp: 0 }).success).toBe(true);
  });
  it('conserva SyncMeta aunque tenga refine', () => {
    const parsed = TaxRateSchema.parse({ ...rate, updatedAt: 5, deletedAt: 6 });
    expect(parsed).toMatchObject({ updatedAt: 5, deletedAt: 6 });
  });
  it('sin SyncMeta es inválido', () => {
    const { updatedAt, deletedAt, ...rest } = rate;
    expect(TaxRateSchema.safeParse(rest).success).toBe(false);
  });
});

describe('ProductSchema', () => {
  it('válido', () => expect(ProductSchema.safeParse(product).success).toBe(true));
  it('acepta id v4 (entidad LWW del servidor)', () => {
    expect(ProductSchema.safeParse({ ...product, id: V4 }).success).toBe(true);
  });
  it('pesable con minStock en milésimas', () => {
    expect(ProductSchema.safeParse({ ...product, isWeighed: true, minStock: 2500 }).success).toBe(
      true,
    );
  });
  it('categoría, barcode y sku son opcionales', () => {
    const { categoryId, barcode, sku, ...rest } = product;
    expect(ProductSchema.safeParse(rest).success).toBe(true);
  });
  it('precio no entero inválido', () => {
    expect(ProductSchema.safeParse({ ...product, price: 5.9 }).success).toBe(false);
  });
  it('precio o costo negativos inválidos', () => {
    expect(ProductSchema.safeParse({ ...product, price: -1 }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, cost: -1 }).success).toBe(false);
  });
  it('barcode 1..48', () => {
    expect(ProductSchema.safeParse({ ...product, barcode: '' }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, barcode: '1'.repeat(49) }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, barcode: '1'.repeat(48) }).success).toBe(true);
  });
  it('nombre vacío inválido', () => {
    expect(ProductSchema.safeParse({ ...product, name: '' }).success).toBe(false);
  });
  it('nombre con caracteres de control inválido (NUL, salto de línea, ESC)', () => {
    for (const bad of ['Arroz\u0000', 'Arroz\n1 kg', '\u001bArroz']) {
      expect(ProductSchema.safeParse({ ...product, name: bad }).success).toBe(false);
    }
  });
  it.each([
    ['con espacio', '7751 234'],
    ['con ESC', '775\x1B1234'],
    ['con á', '775á1234'],
    ['con salto de línea', '775\n1234'],
  ])('barcode %s inválido', (_n, barcode) => {
    expect(ProductSchema.safeParse({ ...product, barcode }).success).toBe(false);
    expect(ProductVariantSchema.safeParse({ ...variant, barcode }).success).toBe(false);
  });
  it.each([
    ['con espacio', 'SKU 01'],
    ['con ESC', 'SKU\x1B01'],
    ['con á', 'SKUá01'],
  ])('sku %s inválido', (_n, sku) => {
    expect(ProductSchema.safeParse({ ...product, sku }).success).toBe(false);
    expect(ProductVariantSchema.safeParse({ ...variant, sku }).success).toBe(false);
  });
  it.each(['7751234567890', 'SKU-01_A', 'A/B.1#2'])(
    'barcode y sku ASCII imprimible %s válidos',
    (v) => {
      expect(ProductSchema.safeParse({ ...product, barcode: v, sku: v }).success).toBe(true);
      expect(ProductVariantSchema.safeParse({ ...variant, barcode: v, sku: v }).success).toBe(true);
    },
  );
  it('recorta espacios del nombre', () => {
    expect(ProductSchema.parse({ ...product, name: '  Arroz  ' }).name).toBe('Arroz');
  });
});

describe('ProductVariantSchema', () => {
  it('válido; price null hereda del producto', () => {
    expect(ProductVariantSchema.safeParse(variant).success).toBe(true);
  });
  it('price propio válido', () => {
    expect(ProductVariantSchema.safeParse({ ...variant, price: 650 }).success).toBe(true);
  });
  it('variante por defecto sin atributos', () => {
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: {}, isDefault: true }).success,
    ).toBe(true);
  });
  it('máximo 5 atributos', () => {
    const attrs = { a: '1', b: '2', c: '3', d: '4', e: '5', f: '6' };
    expect(ProductVariantSchema.safeParse({ ...variant, attributes: attrs }).success).toBe(false);
  });
  it('clave de atributo > 30 o valor > 60 inválidos', () => {
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: { ['k'.repeat(31)]: 'x' } }).success,
    ).toBe(false);
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: { k: 'v'.repeat(61) } }).success,
    ).toBe(false);
    expect(
      ProductVariantSchema.safeParse({
        ...variant,
        attributes: { ['k'.repeat(30)]: 'v'.repeat(60) },
      }).success,
    ).toBe(true);
  });
  it('clave o valor de atributo con ESC (u otro control) inválido', () => {
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: { 'Ta\x1Blla': 'M' } }).success,
    ).toBe(false);
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: { Talla: 'M\x1B' } }).success,
    ).toBe(false);
    expect(
      ProductVariantSchema.safeParse({ ...variant, attributes: { Talla: 'M\nL' } }).success,
    ).toBe(false);
  });
  it('clave o valor de atributo vacíos inválidos', () => {
    expect(ProductVariantSchema.safeParse({ ...variant, attributes: { '': 'M' } }).success).toBe(
      false,
    );
    expect(ProductVariantSchema.safeParse({ ...variant, attributes: { Talla: '' } }).success).toBe(
      false,
    );
  });
  it('requiere productId', () => {
    const { productId, ...rest } = variant;
    expect(ProductVariantSchema.safeParse(rest).success).toBe(false);
  });
});
