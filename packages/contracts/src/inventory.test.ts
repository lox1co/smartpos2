import { describe, expect, it } from 'vitest';
import {
  AdjustmentTypeSchema,
  PurchaseItemSchema,
  PurchaseSchema,
  StockAdjustmentSchema,
  StockMovementSchema,
  StockMovementTypeSchema,
} from './inventory';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const V4 = '550e8400-e29b-41d4-a716-446655440000';

const MOVEMENTS = [
  'OPENING',
  'PURCHASE',
  'SALE',
  'SALE_VOID',
  'RETURN_CUSTOMER',
  'RETURN_SUPPLIER',
  'ADJ_COUNT',
  'ADJ_DAMAGE',
  'ADJ_EXPIRED',
  'ADJ_LOSS',
  'ADJ_INTERNAL_USE',
  'ADJ_ERROR',
  'ADJ_OTHER',
];

/** Q2(a): signo estricto por tipo. */
const NEGATIVE = [
  'SALE',
  'RETURN_SUPPLIER',
  'ADJ_DAMAGE',
  'ADJ_EXPIRED',
  'ADJ_LOSS',
  'ADJ_INTERNAL_USE',
];
const POSITIVE = ['OPENING', 'PURCHASE', 'SALE_VOID', 'RETURN_CUSTOMER'];
const EITHER = ['ADJ_COUNT', 'ADJ_ERROR', 'ADJ_OTHER'];

describe('tipos', () => {
  it('StockMovementTypeSchema: los 13 de POLICIES', () => {
    expect([...StockMovementTypeSchema.options].sort()).toEqual([...MOVEMENTS].sort());
  });
  it('AdjustmentTypeSchema: ADJ_* sin ADJ_COUNT', () => {
    expect([...AdjustmentTypeSchema.options].sort()).toEqual(
      MOVEMENTS.filter((m) => m.startsWith('ADJ_') && m !== 'ADJ_COUNT').sort(),
    );
    expect(AdjustmentTypeSchema.safeParse('ADJ_COUNT').success).toBe(false);
  });
  it('la tabla de signos cubre los 13 tipos', () => {
    expect([...NEGATIVE, ...POSITIVE, ...EITHER].sort()).toEqual([...MOVEMENTS].sort());
  });
});

describe('StockMovementSchema', () => {
  const mv = {
    id: id(1),
    variantId: id(2),
    productId: id(3),
    type: 'SALE',
    qtyMilli: -1000,
    unitCost: 700,
    refId: id(4),
    at: 1,
  };
  it('salida negativa válida', () => expect(StockMovementSchema.safeParse(mv).success).toBe(true));
  it('entrada positiva válida', () => {
    expect(StockMovementSchema.safeParse({ ...mv, type: 'PURCHASE', qtyMilli: 5000 }).success).toBe(
      true,
    );
  });
  it('qtyMilli 0 inválido (en todos los tipos)', () => {
    for (const type of MOVEMENTS) {
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: 0 }).success).toBe(false);
    }
  });
  it('tipo inválido', () =>
    expect(StockMovementSchema.safeParse({ ...mv, type: 'X' }).success).toBe(false));
  it('exige variantId (D12)', () => {
    const { variantId, ...rest } = mv;
    expect(StockMovementSchema.safeParse(rest).success).toBe(false);
  });
  it('el id del movimiento acepta cualquier uuid (lo genera el servidor)', () => {
    expect(StockMovementSchema.safeParse({ ...mv, id: V4 }).success).toBe(true);
  });

  describe('signo estricto por tipo (Q2a)', () => {
    it.each(NEGATIVE)('%s: solo negativo', (type) => {
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: -1000 }).success).toBe(true);
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: 1000 }).success).toBe(false);
    });
    it.each(POSITIVE)('%s: solo positivo', (type) => {
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: 1000 }).success).toBe(true);
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: -1000 }).success).toBe(false);
    });
    it.each(EITHER)('%s: cualquier signo distinto de 0', (type) => {
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: 1000 }).success).toBe(true);
      expect(StockMovementSchema.safeParse({ ...mv, type, qtyMilli: -1000 }).success).toBe(true);
    });
  });
});

describe('StockAdjustmentSchema', () => {
  const adj = {
    id: id(10),
    variantId: id(2),
    productId: id(3),
    type: 'ADJ_DAMAGE',
    qtyMilli: -2000,
    note: 'Latas golpeadas',
    userId: id(5),
    at: 1,
  };
  it('válido', () => expect(StockAdjustmentSchema.safeParse(adj).success).toBe(true));
  it('nota obligatoria', () => {
    const { note, ...rest } = adj;
    expect(StockAdjustmentSchema.safeParse(rest).success).toBe(false);
    expect(StockAdjustmentSchema.safeParse({ ...adj, note: '  ' }).success).toBe(false);
  });
  it('nota con caracteres de control o PAN inválida', () => {
    expect(StockAdjustmentSchema.safeParse({ ...adj, note: 'a\u0000b' }).success).toBe(false);
    expect(StockAdjustmentSchema.safeParse({ ...adj, note: '4111111111111111' }).success).toBe(
      false,
    );
  });
  it('ADJ_COUNT no permitido', () => {
    expect(StockAdjustmentSchema.safeParse({ ...adj, type: 'ADJ_COUNT' }).success).toBe(false);
  });
  it('approvedBy opcional', () => {
    expect(StockAdjustmentSchema.safeParse({ ...adj, approvedBy: id(9) }).success).toBe(true);
  });
  it('el id debe ser uuid v7 (se crea en el cliente)', () => {
    expect(StockAdjustmentSchema.safeParse({ ...adj, id: V4 }).success).toBe(false);
  });

  describe('signo estricto por tipo (Q2a)', () => {
    it.each(['ADJ_DAMAGE', 'ADJ_EXPIRED', 'ADJ_LOSS', 'ADJ_INTERNAL_USE'])(
      '%s: solo negativo',
      (type) => {
        expect(StockAdjustmentSchema.safeParse({ ...adj, type, qtyMilli: -500 }).success).toBe(
          true,
        );
        expect(StockAdjustmentSchema.safeParse({ ...adj, type, qtyMilli: 500 }).success).toBe(
          false,
        );
      },
    );
    it.each(['ADJ_ERROR', 'ADJ_OTHER'])('%s: cualquier signo distinto de 0', (type) => {
      expect(StockAdjustmentSchema.safeParse({ ...adj, type, qtyMilli: -500 }).success).toBe(true);
      expect(StockAdjustmentSchema.safeParse({ ...adj, type, qtyMilli: 500 }).success).toBe(true);
      expect(StockAdjustmentSchema.safeParse({ ...adj, type, qtyMilli: 0 }).success).toBe(false);
    });
  });
});

describe('PurchaseSchema', () => {
  const pitem = { variantId: id(2), productId: id(3), qtyMilli: 10000, unitCost: 450 };
  const purchase = {
    id: id(20),
    supplierId: id(21),
    documentRef: 'F001-123',
    items: [pitem],
    receivedBy: id(5),
    receivedAt: 1,
  };
  it('ítem válido', () => expect(PurchaseItemSchema.safeParse(pitem).success).toBe(true));
  it('ítem con cantidad 0 o costo no entero inválido', () => {
    expect(PurchaseItemSchema.safeParse({ ...pitem, qtyMilli: 0 }).success).toBe(false);
    expect(PurchaseItemSchema.safeParse({ ...pitem, unitCost: 4.5 }).success).toBe(false);
  });
  it('compra válida', () => expect(PurchaseSchema.safeParse(purchase).success).toBe(true));
  it('proveedor y documento opcionales', () => {
    const { supplierId, documentRef, ...rest } = purchase;
    expect(PurchaseSchema.safeParse(rest).success).toBe(true);
  });
  it('items >= 1', () =>
    expect(PurchaseSchema.safeParse({ ...purchase, items: [] }).success).toBe(false));
  it('documentRef <= 60', () => {
    expect(PurchaseSchema.safeParse({ ...purchase, documentRef: 'x'.repeat(61) }).success).toBe(
      false,
    );
  });
  it('documentRef con caracteres de control inválido', () => {
    expect(PurchaseSchema.safeParse({ ...purchase, documentRef: 'F001\u0000' }).success).toBe(
      false,
    );
    expect(PurchaseSchema.safeParse({ ...purchase, documentRef: 'F001\n123' }).success).toBe(false);
  });
  it('el id debe ser uuid v7 (se crea en el cliente)', () => {
    expect(PurchaseSchema.safeParse({ ...purchase, id: V4 }).success).toBe(false);
  });
  it('supplierId acepta cualquier uuid (referencia)', () => {
    expect(PurchaseSchema.safeParse({ ...purchase, supplierId: V4 }).success).toBe(true);
  });
});
