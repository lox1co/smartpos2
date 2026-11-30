import { describe, expect, it } from 'vitest';
import { ProductSchema } from './catalog';
import {
  PULL_ITEM_SCHEMAS,
  PullCollectionSchema,
  PullQuerySchema,
  PushRequestSchema,
  PushResponseSchema,
  PushResultSchema,
  pullResponseSchema,
  SyncEventSchema,
  SyncEventTypeSchema,
} from './sync';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

const EVENT_TYPES = [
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
];
const COLLECTIONS = [
  'store',
  'taxRates',
  'paymentMethods',
  'units',
  'categories',
  'products',
  'productVariants',
  'customers',
  'users',
];

const sale = {
  id: id(100),
  number: 'A01-000123',
  registerId: id(3),
  shiftId: id(4),
  userId: id(5),
  status: 'COMPLETED',
  currency: 'PEN',
  pricesIncludeTax: true,
  cashRoundingMinor: 10,
  cashRoundingMode: 'DOWN',
  coreVersion: '0.0.0',
  globalDiscount: 0,
  subtotal: 847,
  taxTotal: 153,
  discountTotal: 0,
  roundingAdjustment: 0,
  total: 1000,
  createdAt: 1764374400000,
  items: [
    {
      id: id(20),
      lineNo: 1,
      productId: id(1),
      variantId: id(2),
      name: 'Arroz',
      unitPrice: 1000,
      unitCost: 700,
      qtyMilli: 1000,
      lineDiscount: 0,
      globalDiscountShare: 0,
      taxRateBp: 1800,
      net: 847,
      tax: 153,
      gross: 1000,
    },
  ],
  payments: [
    { id: id(30), methodId: id(31), kind: 'CASH', amount: 1000, tendered: 1000, change: 0 },
  ],
};

const envelope = (type: string, payload: unknown, n = 1) => ({
  id: id(500 + n),
  type,
  occurredAt: 1764374400000,
  deviceId: id(900),
  userId: id(5),
  schemaVersion: 1,
  payload,
});

const product = {
  id: id(1),
  name: 'Arroz',
  unitId: id(3),
  isWeighed: false,
  taxRateId: id(4),
  price: 1000,
  cost: 700,
  minStock: 0,
  trackStock: true,
  active: true,
  updatedAt: 1,
  deletedAt: null,
};
const variant = {
  id: id(2),
  productId: id(1),
  attributes: {},
  barcode: '775',
  sku: 'A',
  price: null,
  cost: 700,
  minStock: 0,
  isDefault: true,
  active: true,
  updatedAt: 1,
  deletedAt: null,
};

describe('SyncEventTypeSchema', () => {
  it('los 13 tipos de DOMAIN', () => {
    expect([...SyncEventTypeSchema.options].sort()).toEqual([...EVENT_TYPES].sort());
  });
});

describe('SyncEventSchema', () => {
  it('SALE_CREATED válido', () => {
    expect(SyncEventSchema.safeParse(envelope('SALE_CREATED', sale)).success).toBe(true);
  });
  it('SALE_CREATED con total que no cuadra PASA (el servidor lo marca)', () => {
    expect(
      SyncEventSchema.safeParse(envelope('SALE_CREATED', { ...sale, total: 123456 })).success,
    ).toBe(true);
  });
  it('SALE_CREATED con payload inválido falla', () => {
    expect(
      SyncEventSchema.safeParse(envelope('SALE_CREATED', { ...sale, items: [] })).success,
    ).toBe(false);
  });
  it('SALE_VOIDED', () => {
    const payload = { saleId: id(100), reason: 'Error de cobro', voidedBy: id(5), voidedAt: 1 };
    expect(SyncEventSchema.safeParse(envelope('SALE_VOIDED', payload)).success).toBe(true);
    expect(
      SyncEventSchema.safeParse(envelope('SALE_VOIDED', { ...payload, reason: '' })).success,
    ).toBe(false);
    expect(
      SyncEventSchema.safeParse(envelope('SALE_VOIDED', { ...payload, approvedBy: id(9) })).success,
    ).toBe(true);
  });
  it('CUSTOMER_PAYMENT_RECORDED', () => {
    const payload = {
      id: id(60),
      customerId: id(7),
      amount: 500,
      methodId: id(31),
      kind: 'CASH',
      at: 1,
    };
    expect(SyncEventSchema.safeParse(envelope('CUSTOMER_PAYMENT_RECORDED', payload)).success).toBe(
      true,
    );
    expect(
      SyncEventSchema.safeParse(envelope('CUSTOMER_PAYMENT_RECORDED', { ...payload, amount: 0 }))
        .success,
    ).toBe(false);
    expect(
      SyncEventSchema.safeParse(
        envelope('CUSTOMER_PAYMENT_RECORDED', { ...payload, reference: '4111111111111111' }),
      ).success,
    ).toBe(false);
  });
  it('CUSTOMER_PAYMENT_RECORDED: id v7 y nunca STORE_CREDIT (un abono no se paga con fiado)', () => {
    const payload = {
      id: id(60),
      customerId: id(7),
      amount: 500,
      methodId: id(31),
      kind: 'CASH',
      at: 1,
    };
    expect(
      SyncEventSchema.safeParse(
        envelope('CUSTOMER_PAYMENT_RECORDED', {
          ...payload,
          id: '550e8400-e29b-41d4-a716-446655440000',
        }),
      ).success,
    ).toBe(false);
    expect(
      SyncEventSchema.safeParse(
        envelope('CUSTOMER_PAYMENT_RECORDED', { ...payload, kind: 'STORE_CREDIT' }),
      ).success,
    ).toBe(false);
    for (const kind of ['YAPE', 'PLIN', 'TRANSFER', 'CARD_DEBIT', 'OTHER']) {
      expect(
        SyncEventSchema.safeParse(envelope('CUSTOMER_PAYMENT_RECORDED', { ...payload, kind }))
          .success,
      ).toBe(true);
    }
  });
  describe('PRODUCT_UPSERTED: coherencia producto/variantes', () => {
    const upsert = (variants: unknown[], p: unknown = product) =>
      SyncEventSchema.safeParse(envelope('PRODUCT_UPSERTED', { product: p, variants })).success;
    const v2 = { ...variant, id: id(3), isDefault: false };

    it('exactamente una variante por defecto: válido', () => {
      expect(upsert([variant, v2])).toBe(true);
    });
    it('ninguna variante por defecto: inválido', () => {
      expect(upsert([{ ...variant, isDefault: false }])).toBe(false);
      expect(upsert([{ ...variant, isDefault: false }, v2])).toBe(false);
    });
    it('dos variantes por defecto: inválido', () => {
      expect(upsert([variant, { ...v2, isDefault: true }])).toBe(false);
    });
    it('variante de otro producto: inválido', () => {
      expect(upsert([variant, { ...v2, productId: id(99) }])).toBe(false);
    });
    it('ids de variante repetidos: inválido', () => {
      expect(upsert([variant, { ...v2, id: variant.id }])).toBe(false);
    });
    it('sin variantes: inválido', () => {
      expect(upsert([])).toBe(false);
    });
  });
  it('PRODUCT_UPSERTED con producto y variantes', () => {
    expect(
      SyncEventSchema.safeParse(envelope('PRODUCT_UPSERTED', { product, variants: [variant] }))
        .success,
    ).toBe(true);
    expect(SyncEventSchema.safeParse(envelope('PRODUCT_UPSERTED', { product })).success).toBe(
      false,
    );
  });
  it('tipo desconocido falla', () => {
    expect(SyncEventSchema.safeParse(envelope('NOPE', {})).success).toBe(false);
  });
  it('schemaVersion distinta de 1 falla', () => {
    expect(
      SyncEventSchema.safeParse({ ...envelope('SALE_CREATED', sale), schemaVersion: 2 }).success,
    ).toBe(false);
  });
  it('el id del evento debe ser uuid v7', () => {
    expect(
      SyncEventSchema.safeParse({
        ...envelope('SALE_CREATED', sale),
        id: '550e8400-e29b-41d4-a716-446655440000',
      }).success,
    ).toBe(false);
  });
  it('no lleva tenantId ni storeId (salen del token)', () => {
    const parsed = SyncEventSchema.parse({
      ...envelope('SALE_CREATED', sale),
      tenantId: id(1),
      storeId: id(2),
    });
    expect(parsed).not.toHaveProperty('tenantId');
    expect(parsed).not.toHaveProperty('storeId');
  });
});

describe('PushRequestSchema', () => {
  const ev = (n: number) => envelope('SALE_CREATED', sale, n);
  it('1..20 eventos', () => {
    expect(PushRequestSchema.safeParse({ events: [ev(1)] }).success).toBe(true);
    expect(
      PushRequestSchema.safeParse({ events: Array.from({ length: 20 }, (_, i) => ev(i)) }).success,
    ).toBe(true);
  });
  it('0 o 21 eventos fallan', () => {
    expect(PushRequestSchema.safeParse({ events: [] }).success).toBe(false);
    expect(
      PushRequestSchema.safeParse({ events: Array.from({ length: 21 }, (_, i) => ev(i)) }).success,
    ).toBe(false);
  });
});

describe('PushResultSchema / PushResponseSchema', () => {
  it.each(['ok', 'duplicate', 'error'])('status %s', (status) => {
    expect(PushResultSchema.safeParse({ eventId: id(1), status }).success).toBe(true);
  });
  it('error con code y message', () => {
    expect(
      PushResultSchema.safeParse({ eventId: id(1), status: 'error', code: 'INVALID', message: 'x' })
        .success,
    ).toBe(true);
  });
  it('status inválido', () => {
    expect(PushResultSchema.safeParse({ eventId: id(1), status: 'meh' }).success).toBe(false);
  });
  it('respuesta con serverTime', () => {
    expect(
      PushResponseSchema.safeParse({ results: [{ eventId: id(1), status: 'ok' }], serverTime: 1 })
        .success,
    ).toBe(true);
    expect(PushResponseSchema.safeParse({ results: [] }).success).toBe(false);
  });
});

describe('pull', () => {
  it('PullCollectionSchema: las 9 colecciones', () => {
    expect([...PullCollectionSchema.options].sort()).toEqual([...COLLECTIONS].sort());
    expect(PullCollectionSchema.safeParse('sales').success).toBe(false);
  });
  it('PULL_ITEM_SCHEMAS tiene un schema por colección', () => {
    expect(Object.keys(PULL_ITEM_SCHEMAS).sort()).toEqual([...COLLECTIONS].sort());
  });
  describe('cada esquema de PULL_ITEM_SCHEMAS conserva updatedAt y deletedAt', () => {
    const gone = { updatedAt: 7, deletedAt: 9 };
    const fixtures: Record<string, unknown> = {
      store: {
        id: id(2),
        name: 'Bodega Central',
        country: 'PE',
        currency: 'PEN',
        locale: 'es-PE',
        timezone: 'America/Lima',
        pricesIncludeTax: true,
        taxLabel: 'IGV',
        defaultTaxRateId: id(4),
        cashRoundingMinor: 10,
        cashRoundingMode: 'DOWN',
        allowNegativeStock: false,
        variantsEnabled: false,
        discountLimitCashierBp: 500,
        returnWindowDays: 7,
        adjustmentApprovalThreshold: 10000,
        cashDifferenceThreshold: 500,
        receiptFooter: '',
        receiptWidth: 80,
        ...gone,
      },
      taxRates: { id: id(4), name: 'IGV', rateBp: 1800, exempt: false, ...gone },
      paymentMethods: {
        id: id(31),
        kind: 'YAPE',
        label: 'Yape',
        enabled: true,
        requiresReference: true,
        sortOrder: 1,
        ...gone,
      },
      units: { id: id(3), code: 'KG', name: 'Kilogramo', allowsFraction: true, ...gone },
      categories: { id: id(8), name: 'Abarrotes', ...gone },
      products: { ...product, ...gone },
      productVariants: { ...variant, ...gone },
      customers: {
        id: id(7),
        name: 'María',
        creditLimit: 0,
        active: true,
        ...gone,
      },
      users: { id: id(5), name: 'Ana', role: 'CASHIER', active: true, ...gone },
    };

    it.each(COLLECTIONS)('%s', (collection) => {
      const schema = PULL_ITEM_SCHEMAS[collection as keyof typeof PULL_ITEM_SCHEMAS];
      const parsed = schema.safeParse(fixtures[collection]);
      expect(parsed.success).toBe(true);
      if (!parsed.success) return;
      expect(parsed.data).toMatchObject({ updatedAt: 7, deletedAt: 9 });
    });
  });
  it('PullQuerySchema: colección + cursor + limit con default 500', () => {
    expect(PullQuerySchema.parse({ collection: 'products' })).toMatchObject({
      collection: 'products',
      limit: 500,
    });
    expect(PullQuerySchema.safeParse({ collection: 'products', limit: '600' }).success).toBe(false);
    expect(PullQuerySchema.safeParse({ collection: 'nope' }).success).toBe(false);
  });
  it('pullResponseSchema(ProductSchema) acepta nextCursor null y serverTime', () => {
    const schema = pullResponseSchema(ProductSchema);
    expect(
      schema.safeParse({ items: [product], nextCursor: null, serverTime: 1764374400000 }).success,
    ).toBe(true);
    expect(schema.safeParse({ items: [product], nextCursor: 'abc', serverTime: 1 }).success).toBe(
      true,
    );
  });
  it('pullResponseSchema exige serverTime e items válidos', () => {
    const schema = pullResponseSchema(ProductSchema);
    expect(schema.safeParse({ items: [], nextCursor: null }).success).toBe(false);
    expect(
      schema.safeParse({ items: [{ id: 'x' }], nextCursor: null, serverTime: 1 }).success,
    ).toBe(false);
  });
});
