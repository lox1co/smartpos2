import { describe, expect, it } from 'vitest';
import {
  SaleFlagSchema,
  SaleItemSchema,
  SaleReviewSchema,
  SaleSchema,
  SaleStatusSchema,
  TicketNumberSchema,
} from './sale';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

const item = {
  id: id(20),
  productId: id(1),
  variantId: id(2),
  name: 'Arroz 1 kg',
  unitPrice: 1000,
  unitCost: 700,
  qtyMilli: 1000,
  lineDiscount: 0,
  globalDiscountShare: 0,
  taxRateBp: 1800,
  net: 847,
  tax: 153,
  gross: 1000,
};

const cash = {
  id: id(30),
  methodId: id(31),
  kind: 'CASH',
  amount: 1000,
  tendered: 2000,
  change: 1000,
};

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
  items: [item],
  payments: [cash],
};

describe('enums', () => {
  it('SaleStatusSchema', () => {
    expect(SaleStatusSchema.options).toEqual(['COMPLETED', 'VOIDED']);
  });
  it('SaleFlagSchema acepta TOTAL_MISMATCH y PAYMENT_MISMATCH (D8)', () => {
    expect(SaleFlagSchema.safeParse('TOTAL_MISMATCH').success).toBe(true);
    expect(SaleFlagSchema.safeParse('PAYMENT_MISMATCH').success).toBe(true);
    expect(SaleFlagSchema.safeParse('OTRO').success).toBe(false);
  });
});

describe('TicketNumberSchema', () => {
  it.each(['A01-000123', 'CAJA1-1234567', 'Z-000001'])('acepta %s', (n) => {
    expect(TicketNumberSchema.safeParse(n).success).toBe(true);
  });
  it.each(['a01-000123', 'A01-123', 'A01000123', 'ABCDEFGHI-000001', ''])('rechaza %j', (n) => {
    expect(TicketNumberSchema.safeParse(n).success).toBe(false);
  });
});

describe('SaleItemSchema', () => {
  it('válido', () => expect(SaleItemSchema.safeParse(item).success).toBe(true));
  it('descuento de línea sin motivo inválido', () => {
    expect(SaleItemSchema.safeParse({ ...item, lineDiscount: 100 }).success).toBe(false);
  });
  it('descuento de línea con motivo válido', () => {
    expect(
      SaleItemSchema.safeParse({
        ...item,
        lineDiscount: 100,
        lineDiscountReason: 'Cliente frecuente',
      }).success,
    ).toBe(true);
  });
  it('qtyMilli 0 inválido', () => {
    expect(SaleItemSchema.safeParse({ ...item, qtyMilli: 0 }).success).toBe(false);
  });
  it('unitPrice no entero inválido', () => {
    expect(SaleItemSchema.safeParse({ ...item, unitPrice: 10.5 }).success).toBe(false);
  });
  it('taxRateBp 10001 inválido', () => {
    expect(SaleItemSchema.safeParse({ ...item, taxRateBp: 10001 }).success).toBe(false);
  });
  it('exige variantId (D12)', () => {
    const { variantId, ...rest } = item;
    expect(SaleItemSchema.safeParse(rest).success).toBe(false);
  });
});

describe('SaleSchema', () => {
  it('válida', () => expect(SaleSchema.safeParse(sale).success).toBe(true));

  it('approvals por defecto []', () => {
    expect(SaleSchema.parse(sale).approvals).toEqual([]);
  });
  it('approvals con acciones válidas', () => {
    const approvals = [{ action: 'DISCOUNT_OVER_LIMIT', managerId: id(9), at: 1764374400000 }];
    expect(SaleSchema.safeParse({ ...sale, approvals }).success).toBe(true);
    expect(
      SaleSchema.safeParse({ ...sale, approvals: [{ action: 'X', managerId: id(9), at: 1 }] })
        .success,
    ).toBe(false);
  });

  it('una venta cuyo total NO cuadra PASA el schema (lo marca el servidor)', () => {
    expect(SaleSchema.safeParse({ ...sale, total: 999999 }).success).toBe(true);
    expect(SaleSchema.safeParse({ ...sale, subtotal: 1, taxTotal: 1 }).success).toBe(true);
  });
  it('pagos que no suman el total PASAN (PAYMENT_MISMATCH lo marca el servidor)', () => {
    expect(
      SaleSchema.safeParse({
        ...sale,
        payments: [{ ...cash, amount: 500, tendered: 500, change: 0 }],
      }).success,
    ).toBe(true);
  });

  it('id debe ser uuid v7', () => {
    expect(
      SaleSchema.safeParse({ ...sale, id: '550e8400-e29b-41d4-a716-446655440000' }).success,
    ).toBe(false);
  });
  it('status solo COMPLETED al crear', () => {
    expect(SaleSchema.safeParse({ ...sale, status: 'VOIDED' }).success).toBe(false);
  });
  it('STORE_CREDIT sin customerId inválida', () => {
    const credit = { id: id(32), methodId: id(33), kind: 'STORE_CREDIT', amount: 1000 };
    expect(SaleSchema.safeParse({ ...sale, payments: [credit] }).success).toBe(false);
    expect(SaleSchema.safeParse({ ...sale, customerId: id(7), payments: [credit] }).success).toBe(
      true,
    );
  });
  it('roundingAdjustment admite negativos', () => {
    expect(SaleSchema.safeParse({ ...sale, roundingAdjustment: -7 }).success).toBe(true);
  });
  it('cashRoundingMode inválido', () => {
    expect(SaleSchema.safeParse({ ...sale, cashRoundingMode: 'UP' }).success).toBe(false);
  });
  it('items 1..500', () => {
    expect(SaleSchema.safeParse({ ...sale, items: [] }).success).toBe(false);
    expect(
      SaleSchema.safeParse({ ...sale, items: Array.from({ length: 500 }, () => item) }).success,
    ).toBe(true);
    expect(
      SaleSchema.safeParse({ ...sale, items: Array.from({ length: 501 }, () => item) }).success,
    ).toBe(false);
  });
  it('payments 1..10', () => {
    expect(SaleSchema.safeParse({ ...sale, payments: [] }).success).toBe(false);
    const yape = { id: id(40), methodId: id(41), kind: 'YAPE', amount: 100 };
    expect(
      SaleSchema.safeParse({ ...sale, payments: Array.from({ length: 11 }, () => yape) }).success,
    ).toBe(false);
  });
  it('requiere coreVersion y moneda', () => {
    const { coreVersion, ...a } = sale;
    const { currency, ...b } = sale;
    expect(SaleSchema.safeParse(a).success).toBe(false);
    expect(SaleSchema.safeParse(b).success).toBe(false);
  });
  it('número de ticket inválido', () => {
    expect(SaleSchema.safeParse({ ...sale, number: '123' }).success).toBe(false);
  });
});

describe('SaleReviewSchema', () => {
  it('válido', () => {
    const review = {
      saleId: id(100),
      number: 'A01-000123',
      flags: ['TOTAL_MISMATCH', 'PAYMENT_MISMATCH'],
      clientTotal: 1000,
      serverTotal: 1010,
      coreVersion: '0.0.0',
      createdAt: 1764374400000,
    };
    expect(SaleReviewSchema.safeParse(review).success).toBe(true);
    expect(SaleReviewSchema.safeParse({ ...review, flags: ['X'] }).success).toBe(false);
  });
});
