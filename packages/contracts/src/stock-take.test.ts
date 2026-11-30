import { describe, expect, it } from 'vitest';
import { StockTakeSchema } from './stock-take';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const line = { variantId: id(2), productId: id(3), systemQtyMilli: 10000, countedQtyMilli: 9000 };
const take = {
  id: id(1),
  scope: 'ALL',
  startedAt: 1,
  completedAt: 2,
  startedBy: id(5),
  approvedBy: id(6),
  lines: [line],
};

describe('StockTakeSchema', () => {
  it('válido (ALL)', () => expect(StockTakeSchema.safeParse(take).success).toBe(true));
  it('CATEGORY con categoryId válido', () => {
    expect(
      StockTakeSchema.safeParse({ ...take, scope: 'CATEGORY', categoryId: id(7) }).success,
    ).toBe(true);
  });
  it('CATEGORY sin categoryId inválido', () => {
    expect(StockTakeSchema.safeParse({ ...take, scope: 'CATEGORY' }).success).toBe(false);
  });
  it('el id debe ser uuid v7 (se crea en el cliente); las referencias aceptan cualquier uuid', () => {
    const v4 = '550e8400-e29b-41d4-a716-446655440000';
    expect(StockTakeSchema.safeParse({ ...take, id: v4 }).success).toBe(false);
    expect(StockTakeSchema.safeParse({ ...take, startedBy: v4, approvedBy: v4 }).success).toBe(
      true,
    );
  });
  it('scope desconocido inválido', () => {
    expect(StockTakeSchema.safeParse({ ...take, scope: 'ZONE' }).success).toBe(false);
  });
  it('lines >= 1', () =>
    expect(StockTakeSchema.safeParse({ ...take, lines: [] }).success).toBe(false));
  it('systemQtyMilli puede ser negativo (stock negativo permitido)', () => {
    expect(
      StockTakeSchema.safeParse({ ...take, lines: [{ ...line, systemQtyMilli: -500 }] }).success,
    ).toBe(true);
  });
  it('countedQtyMilli >= 0 (0 válido, negativo no)', () => {
    expect(
      StockTakeSchema.safeParse({ ...take, lines: [{ ...line, countedQtyMilli: 0 }] }).success,
    ).toBe(true);
    expect(
      StockTakeSchema.safeParse({ ...take, lines: [{ ...line, countedQtyMilli: -1 }] }).success,
    ).toBe(false);
  });
  it('cantidades no enteras inválidas', () => {
    expect(
      StockTakeSchema.safeParse({ ...take, lines: [{ ...line, countedQtyMilli: 1.5 }] }).success,
    ).toBe(false);
  });
  it('requiere aprobación (approvedBy)', () => {
    const { approvedBy, ...rest } = take;
    expect(StockTakeSchema.safeParse(rest).success).toBe(false);
  });
});
