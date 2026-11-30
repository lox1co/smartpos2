import { describe, expect, it } from 'vitest';
import {
  ReturnDestinationSchema,
  ReturnItemSchema,
  ReturnReasonSchema,
  ReturnSchema,
} from './return';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const V4 = '550e8400-e29b-41d4-a716-446655440000';

/** Ítem de una devolución con ticket: referencia la línea vendida (hereda costo y tasa). */
const item = {
  id: id(20),
  saleItemId: id(21),
  productId: id(1),
  variantId: id(2),
  qtyMilli: 1000,
  destination: 'RESTOCK',
  net: 847,
  tax: 153,
  gross: 1000,
};

/** Ítem de una devolución sin ticket: lleva su propio costo y tasa, sin saleItemId. */
const looseItem = (() => {
  const { saleItemId, ...rest } = item;
  return { ...rest, unitCost: 700, taxRateBp: 1800 };
})();

const refund = { id: id(30), methodId: id(31), kind: 'CASH', amount: 1000 };

const ret = {
  id: id(100),
  number: 'A01-000007',
  saleId: id(101),
  shiftId: id(4),
  userId: id(5),
  reason: 'DEFECTIVE',
  items: [item],
  refunds: [refund],
  refundTotal: 1000,
  roundingAdjustment: 0,
  createdAt: 1764374400000,
};

const noTicket = (() => {
  const { saleId, ...rest } = ret;
  return { ...rest, items: [looseItem], approvedBy: id(9) };
})();

describe('enums', () => {
  it('ReturnReasonSchema (5)', () => {
    expect(ReturnReasonSchema.options).toHaveLength(5);
    for (const r of ['DEFECTIVE', 'WRONG_ITEM', 'CUSTOMER_CHANGED_MIND', 'EXPIRED', 'OTHER']) {
      expect(ReturnReasonSchema.safeParse(r).success).toBe(true);
    }
  });
  it('ReturnDestinationSchema', () => {
    expect(ReturnDestinationSchema.options).toEqual(['RESTOCK', 'SHRINK']);
  });
});

describe('ReturnItemSchema', () => {
  it('válido (con ticket)', () => expect(ReturnItemSchema.safeParse(item).success).toBe(true));
  it('válido (sin ticket)', () => expect(ReturnItemSchema.safeParse(looseItem).success).toBe(true));
  it('SHRINK válido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, destination: 'SHRINK' }).success).toBe(true));
  it('destino inválido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, destination: 'X' }).success).toBe(false));
  it('qtyMilli 0 inválido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, qtyMilli: 0 }).success).toBe(false));
  it('importes no enteros inválidos', () =>
    expect(ReturnItemSchema.safeParse({ ...item, gross: 10.5 }).success).toBe(false));
  it('el id debe ser uuid v7 (se crea en el cliente)', () => {
    expect(ReturnItemSchema.safeParse({ ...item, id: V4 }).success).toBe(false);
  });
  it('unitCost y taxRateBp con rangos', () => {
    expect(ReturnItemSchema.safeParse({ ...looseItem, taxRateBp: 10001 }).success).toBe(false);
    expect(ReturnItemSchema.safeParse({ ...looseItem, unitCost: -1 }).success).toBe(false);
  });
});

describe('ReturnSchema con ticket (saleId)', () => {
  it('válida', () => expect(ReturnSchema.safeParse(ret).success).toBe(true));
  it('todos los ítems deben llevar saleItemId', () => {
    const { saleItemId, ...loose } = item;
    expect(ReturnSchema.safeParse({ ...ret, items: [loose] }).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...ret, items: [item, loose] }).success).toBe(false);
  });
  it('ningún ítem puede llevar unitCost ni taxRateBp (se heredan de la venta)', () => {
    expect(ReturnSchema.safeParse({ ...ret, items: [{ ...item, unitCost: 700 }] }).success).toBe(
      false,
    );
    expect(ReturnSchema.safeParse({ ...ret, items: [{ ...item, taxRateBp: 1800 }] }).success).toBe(
      false,
    );
  });
  it('no exige approvedBy', () => {
    expect(ReturnSchema.safeParse(ret).success).toBe(true);
  });
  it('roundingAdjustment con signo (devolución total en efectivo)', () => {
    expect(ReturnSchema.safeParse({ ...ret, roundingAdjustment: -7 }).success).toBe(true);
  });
  it('reembolso a crédito de tienda permitido', () => {
    const refunds = [{ ...refund, kind: 'STORE_CREDIT' }];
    expect(ReturnSchema.safeParse({ ...ret, refunds }).success).toBe(true);
  });
});

describe('ReturnSchema sin ticket (sin saleId, autorizada por gerente)', () => {
  it('válida', () => expect(ReturnSchema.safeParse(noTicket).success).toBe(true));
  it('exige approvedBy', () => {
    const { approvedBy, ...rest } = noTicket;
    expect(ReturnSchema.safeParse(rest).success).toBe(false);
  });
  it('ningún ítem puede llevar saleItemId', () => {
    expect(
      ReturnSchema.safeParse({ ...noTicket, items: [{ ...looseItem, saleItemId: id(21) }] })
        .success,
    ).toBe(false);
  });
  it('todos los ítems deben llevar unitCost y taxRateBp', () => {
    const { unitCost, ...noCost } = looseItem;
    const { taxRateBp, ...noRate } = looseItem;
    expect(ReturnSchema.safeParse({ ...noTicket, items: [noCost] }).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...noTicket, items: [noRate] }).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...noTicket, items: [looseItem, noCost] }).success).toBe(false);
  });
  it('roundingAdjustment debe ser 0 (el redondeo es solo de devolución total con ticket)', () => {
    expect(ReturnSchema.safeParse({ ...noTicket, roundingAdjustment: -7 }).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...noTicket, roundingAdjustment: 5 }).success).toBe(false);
  });
  it('ningún reembolso a crédito de tienda', () => {
    const refunds = [{ ...refund, kind: 'STORE_CREDIT' }];
    expect(ReturnSchema.safeParse({ ...noTicket, refunds }).success).toBe(false);
    const mixed = [refund, { ...refund, id: id(32), kind: 'STORE_CREDIT' }];
    expect(ReturnSchema.safeParse({ ...noTicket, refunds: mixed }).success).toBe(false);
  });
});

describe('ReturnSchema: reembolsos (solo forma, sin aritmética)', () => {
  it('devolución de una línea gratis ({0,0,0}) con refunds [] y refundTotal 0 PASA', () => {
    const free = { ...item, net: 0, tax: 0, gross: 0 };
    expect(
      ReturnSchema.safeParse({ ...ret, items: [free], refunds: [], refundTotal: 0 }).success,
    ).toBe(true);
  });
  it('refunds [] con refundTotal > 0 también PASA (el servidor marca la diferencia)', () => {
    expect(ReturnSchema.safeParse({ ...ret, refunds: [], refundTotal: 1000 }).success).toBe(true);
  });
  it('refundTotal distinto de la suma de refunds PASA', () => {
    expect(ReturnSchema.safeParse({ ...ret, refundTotal: 1 }).success).toBe(true);
  });
  it('refunds máximo 10', () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ ...refund, id: id(200 + i), amount: 100 }));
    expect(ReturnSchema.safeParse({ ...ret, refunds: many(10) }).success).toBe(true);
    expect(ReturnSchema.safeParse({ ...ret, refunds: many(11) }).success).toBe(false);
  });
});

describe('ReturnSchema (común)', () => {
  it('motivo obligatorio y válido', () => {
    const { reason, ...rest } = ret;
    expect(ReturnSchema.safeParse(rest).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...ret, reason: 'X' }).success).toBe(false);
  });
  it('items >= 1', () => expect(ReturnSchema.safeParse({ ...ret, items: [] }).success).toBe(false));
  it('id debe ser uuid v7', () => {
    expect(ReturnSchema.safeParse({ ...ret, id: V4 }).success).toBe(false);
  });
  it('refunds con referencia tipo PAN inválido', () => {
    const refunds = [{ ...refund, kind: 'CARD_DEBIT', reference: '4111111111111111' }];
    expect(ReturnSchema.safeParse({ ...ret, refunds }).success).toBe(false);
  });
  it('nota con caracteres de control inválida', () => {
    expect(ReturnSchema.safeParse({ ...ret, note: 'a\u0000b' }).success).toBe(false);
  });
});
