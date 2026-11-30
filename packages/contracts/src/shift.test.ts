import { describe, expect, it } from 'vitest';
import { CashMovementSchema, ShiftClosedSchema, ShiftOpenedSchema } from './shift';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

// NOTA: el handoff no fija los campos de apertura/cierre de turno; estos nombres son la
// propuesta del test-engineer y deben confirmarse con el architect.
const opened = { id: id(1), registerId: id(2), userId: id(3), openingAmount: 20000, openedAt: 1 };
const closed = {
  shiftId: id(1),
  closedBy: id(3),
  closedAt: 2,
  expectedCash: 50000,
  countedCash: 50000,
  difference: 0,
};

describe('ShiftOpenedSchema', () => {
  it('válido', () => expect(ShiftOpenedSchema.safeParse(opened).success).toBe(true));
  it('fondo inicial negativo o no entero inválido', () => {
    expect(ShiftOpenedSchema.safeParse({ ...opened, openingAmount: -1 }).success).toBe(false);
    expect(ShiftOpenedSchema.safeParse({ ...opened, openingAmount: 1.5 }).success).toBe(false);
  });
});

describe('ShiftClosedSchema', () => {
  it('cierre sin diferencia no exige nota', () => {
    expect(ShiftClosedSchema.safeParse(closed).success).toBe(true);
  });
  it('diferencia distinta de 0 sin nota inválida', () => {
    expect(
      ShiftClosedSchema.safeParse({ ...closed, countedCash: 49500, difference: -500 }).success,
    ).toBe(false);
  });
  it('diferencia negativa con nota válida', () => {
    expect(
      ShiftClosedSchema.safeParse({
        ...closed,
        countedCash: 49500,
        difference: -500,
        note: 'Faltó vuelto',
      }).success,
    ).toBe(true);
  });
  it('diferencia positiva con nota y aprobación válida', () => {
    expect(
      ShiftClosedSchema.safeParse({
        ...closed,
        countedCash: 51000,
        difference: 1000,
        note: 'Sobrante',
        approvedBy: id(9),
      }).success,
    ).toBe(true);
  });
  it('no valida aritmética (difference != counted - expected pasa)', () => {
    expect(ShiftClosedSchema.safeParse({ ...closed, difference: 0, countedCash: 1 }).success).toBe(
      true,
    );
  });
});

describe('CashMovementSchema', () => {
  const mv = {
    id: id(10),
    shiftId: id(1),
    direction: 'OUT',
    reason: 'SUPPLIER_PAYMENT',
    amount: 3000,
    userId: id(3),
    at: 1,
  };
  it('válido', () => expect(CashMovementSchema.safeParse(mv).success).toBe(true));
  it.each(['SUPPLIER_PAYMENT', 'EXPENSE', 'WITHDRAWAL', 'DEPOSIT', 'OTHER'])(
    'motivo %s',
    (reason) => {
      expect(CashMovementSchema.safeParse({ ...mv, reason }).success).toBe(true);
    },
  );
  it('IN válido', () =>
    expect(
      CashMovementSchema.safeParse({ ...mv, direction: 'IN', reason: 'DEPOSIT' }).success,
    ).toBe(true));
  it('dirección o motivo inválidos', () => {
    expect(CashMovementSchema.safeParse({ ...mv, direction: 'SIDEWAYS' }).success).toBe(false);
    expect(CashMovementSchema.safeParse({ ...mv, reason: 'X' }).success).toBe(false);
  });
  it('monto 0 o no entero inválido', () => {
    expect(CashMovementSchema.safeParse({ ...mv, amount: 0 }).success).toBe(false);
    expect(CashMovementSchema.safeParse({ ...mv, amount: 1.5 }).success).toBe(false);
  });
  it('nota y approvedBy opcionales', () => {
    expect(
      CashMovementSchema.safeParse({ ...mv, note: 'Gaseosas', approvedBy: id(9) }).success,
    ).toBe(true);
  });
});
