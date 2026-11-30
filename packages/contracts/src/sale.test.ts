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
const V4 = '550e8400-e29b-41d4-a716-446655440000';

const item = {
  id: id(20),
  lineNo: 1,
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

const manyItems = (n: number) => Array.from({ length: n }, (_, i) => ({ ...item, lineNo: i + 1 }));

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
  it('máximo 32 caracteres', () => {
    expect(TicketNumberSchema.safeParse(`A-${'1'.repeat(30)}`).success).toBe(true); // 32
    expect(TicketNumberSchema.safeParse(`A-${'1'.repeat(31)}`).success).toBe(false); // 33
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
  it('lineNo: entero 1..500 y obligatorio', () => {
    expect(SaleItemSchema.safeParse({ ...item, lineNo: 500 }).success).toBe(true);
    expect(SaleItemSchema.safeParse({ ...item, lineNo: 0 }).success).toBe(false);
    expect(SaleItemSchema.safeParse({ ...item, lineNo: 501 }).success).toBe(false);
    expect(SaleItemSchema.safeParse({ ...item, lineNo: 1.5 }).success).toBe(false);
    const { lineNo, ...rest } = item;
    expect(SaleItemSchema.safeParse(rest).success).toBe(false);
  });
  it('el id de la línea debe ser uuid v7 (se crea en el cliente)', () => {
    expect(SaleItemSchema.safeParse({ ...item, id: V4 }).success).toBe(false);
  });
  it('nombre con caracteres de control inválido', () => {
    expect(SaleItemSchema.safeParse({ ...item, name: 'Arroz\u0000' }).success).toBe(false);
  });
  it('motivo de descuento con un posible PAN inválido', () => {
    expect(
      SaleItemSchema.safeParse({
        ...item,
        lineDiscount: 100,
        lineDiscountReason: '4111111111111111',
      }).success,
    ).toBe(false);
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
  it('approvals máximo 10', () => {
    const ap = { action: 'PRICE_OVERRIDE', managerId: id(9), at: 1 };
    expect(
      SaleSchema.safeParse({ ...sale, approvals: Array.from({ length: 10 }, () => ap) }).success,
    ).toBe(true);
    expect(
      SaleSchema.safeParse({ ...sale, approvals: Array.from({ length: 11 }, () => ap) }).success,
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
  it('vuelto incorrecto en un pago PASA (aritmética: core/servidor)', () => {
    expect(SaleSchema.safeParse({ ...sale, payments: [{ ...cash, change: 5 }] }).success).toBe(
      true,
    );
  });

  it('payments acepta de 0 a 10 líneas, sin regla aritmética', () => {
    // total > 0 con payments [] PASA: la regla vive en core (EMPTY / SUM_MISMATCH).
    expect(SaleSchema.safeParse({ ...sale, total: 1000, payments: [] }).success).toBe(true);
    // total 0 sin pagos (Q1 = A)
    expect(SaleSchema.safeParse({ ...sale, total: 0, payments: [] }).success).toBe(true);
    // total 0 con pagos también pasa en el cable; core marca NOTHING_DUE
    expect(SaleSchema.safeParse({ ...sale, total: 0 }).success).toBe(true);
  });
  it('payments máximo 10', () => {
    const yape = { id: id(40), methodId: id(41), kind: 'YAPE', amount: 100 };
    expect(
      SaleSchema.safeParse({ ...sale, payments: Array.from({ length: 10 }, () => yape) }).success,
    ).toBe(true);
    expect(
      SaleSchema.safeParse({ ...sale, payments: Array.from({ length: 11 }, () => yape) }).success,
    ).toBe(false);
  });

  it('id debe ser uuid v7', () => {
    expect(SaleSchema.safeParse({ ...sale, id: V4 }).success).toBe(false);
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
    expect(SaleSchema.safeParse({ ...sale, items: manyItems(500) }).success).toBe(true);
    expect(SaleSchema.safeParse({ ...sale, items: manyItems(501) }).success).toBe(false);
  });
  it('lineNo único dentro de la venta', () => {
    const dup = [item, { ...item, id: id(21) }]; // ambos lineNo 1
    expect(SaleSchema.safeParse({ ...sale, items: dup }).success).toBe(false);
    const uniq = [item, { ...item, id: id(21), lineNo: 2 }];
    expect(SaleSchema.safeParse({ ...sale, items: uniq }).success).toBe(true);
  });
  it('lineNo no tiene por qué ser consecutivo', () => {
    const gap = [item, { ...item, id: id(21), lineNo: 7 }];
    expect(SaleSchema.safeParse({ ...sale, items: gap }).success).toBe(true);
  });
  it.each(['0.0.0', '1.2.3-rc.1', '12.34.567890', '1.0.0-beta'])(
    'coreVersion semver %s válida',
    (v) => {
      expect(SaleSchema.safeParse({ ...sale, coreVersion: v }).success).toBe(true);
    },
  );
  it.each(['abc', '1.2', '1.2.3\x1B', '1.2.3 ', 'v1.2.3', '', '1.2.3-', '12345.0.0'])(
    'coreVersion %j inválida',
    (v) => {
      expect(SaleSchema.safeParse({ ...sale, coreVersion: v }).success).toBe(false);
    },
  );
  it('SaleReview.coreVersion usa la misma regla', () => {
    const review = {
      saleId: id(100),
      number: 'A01-000123',
      flags: ['TOTAL_MISMATCH'],
      clientTotal: 1,
      serverTotal: 2,
      coreVersion: '1.2.3\x1B',
      createdAt: 1,
    };
    expect(SaleReviewSchema.safeParse(review).success).toBe(false);
    expect(SaleReviewSchema.safeParse({ ...review, coreVersion: '1.2.3' }).success).toBe(true);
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
  it('motivo del descuento global con control chars inválido', () => {
    expect(
      SaleSchema.safeParse({ ...sale, globalDiscount: 50, globalDiscountReason: 'a\u0000b' })
        .success,
    ).toBe(false);
  });
});

describe('SaleReviewSchema', () => {
  const review = {
    saleId: id(100),
    number: 'A01-000123',
    flags: ['TOTAL_MISMATCH', 'PAYMENT_MISMATCH'],
    clientTotal: 1000,
    serverTotal: 1010,
    coreVersion: '0.0.0',
    createdAt: 1764374400000,
  };
  it('válido', () => {
    expect(SaleReviewSchema.safeParse(review).success).toBe(true);
    expect(SaleReviewSchema.safeParse({ ...review, flags: ['X'] }).success).toBe(false);
  });
  it('flags únicas', () => {
    expect(SaleReviewSchema.safeParse({ ...review, flags: ['TOTAL_MISMATCH'] }).success).toBe(true);
    expect(
      SaleReviewSchema.safeParse({ ...review, flags: ['TOTAL_MISMATCH', 'TOTAL_MISMATCH'] })
        .success,
    ).toBe(false);
  });
  it('flags máximo = nº de banderas posibles (2)', () => {
    expect(
      SaleReviewSchema.safeParse({
        ...review,
        flags: ['TOTAL_MISMATCH', 'PAYMENT_MISMATCH', 'TOTAL_MISMATCH'],
      }).success,
    ).toBe(false);
  });
});
