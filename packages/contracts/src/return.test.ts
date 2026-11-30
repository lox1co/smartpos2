import { describe, expect, it } from 'vitest';
import {
  ReturnDestinationSchema,
  ReturnItemSchema,
  ReturnReasonSchema,
  ReturnSchema,
} from './return';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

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

const ret = {
  id: id(100),
  number: 'A01-000007',
  saleId: id(101),
  shiftId: id(4),
  userId: id(5),
  reason: 'DEFECTIVE',
  items: [item],
  refunds: [{ id: id(30), methodId: id(31), kind: 'CASH', amount: 1000 }],
  refundTotal: 1000,
  roundingAdjustment: 0,
  createdAt: 1764374400000,
};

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
  it('válido', () => expect(ReturnItemSchema.safeParse(item).success).toBe(true));
  it('SHRINK válido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, destination: 'SHRINK' }).success).toBe(true));
  it('destino inválido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, destination: 'X' }).success).toBe(false));
  it('qtyMilli 0 inválido', () =>
    expect(ReturnItemSchema.safeParse({ ...item, qtyMilli: 0 }).success).toBe(false));
  it('importes no enteros inválidos', () =>
    expect(ReturnItemSchema.safeParse({ ...item, gross: 10.5 }).success).toBe(false));
});

describe('ReturnSchema', () => {
  it('válida', () => expect(ReturnSchema.safeParse(ret).success).toBe(true));
  it('sin saleId (autorizada por gerente) es válida', () => {
    const { saleId, ...rest } = ret;
    expect(ReturnSchema.safeParse({ ...rest, approvedBy: id(9) }).success).toBe(true);
  });
  it('motivo obligatorio y válido', () => {
    const { reason, ...rest } = ret;
    expect(ReturnSchema.safeParse(rest).success).toBe(false);
    expect(ReturnSchema.safeParse({ ...ret, reason: 'X' }).success).toBe(false);
  });
  it('items >= 1', () => expect(ReturnSchema.safeParse({ ...ret, items: [] }).success).toBe(false));
  it('roundingAdjustment con signo (devolución total en efectivo)', () => {
    expect(ReturnSchema.safeParse({ ...ret, roundingAdjustment: -7 }).success).toBe(true);
  });
  it('id debe ser uuid v7', () => {
    expect(
      ReturnSchema.safeParse({ ...ret, id: '550e8400-e29b-41d4-a716-446655440000' }).success,
    ).toBe(false);
  });
  it('refunds con referencia tipo PAN inválido', () => {
    const refunds = [
      {
        id: id(30),
        methodId: id(31),
        kind: 'CARD_DEBIT',
        amount: 1000,
        reference: '4111111111111111',
      },
    ];
    expect(ReturnSchema.safeParse({ ...ret, refunds }).success).toBe(false);
  });
});
