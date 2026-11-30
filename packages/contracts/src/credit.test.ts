import { describe, expect, it } from 'vitest';
import { CreditEntrySchema, CreditEntryTypeSchema } from './credit';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const entry = {
  id: id(1),
  customerId: id(2),
  type: 'CHARGE',
  amount: 2150,
  refId: id(3),
  at: 1764374400000,
};

describe('CreditEntryTypeSchema', () => {
  it('tres tipos', () =>
    expect(CreditEntryTypeSchema.options).toEqual(['CHARGE', 'PAYMENT', 'ADJUSTMENT']));
});

describe('CreditEntrySchema', () => {
  it('CHARGE positivo válido', () => expect(CreditEntrySchema.safeParse(entry).success).toBe(true));
  it('CHARGE negativo o cero inválido', () => {
    expect(CreditEntrySchema.safeParse({ ...entry, amount: -1 }).success).toBe(false);
    expect(CreditEntrySchema.safeParse({ ...entry, amount: 0 }).success).toBe(false);
  });
  it('PAYMENT negativo (abono) válido con medio de pago', () => {
    expect(
      CreditEntrySchema.safeParse({ ...entry, type: 'PAYMENT', amount: -500, methodId: id(4) })
        .success,
    ).toBe(true);
  });
  it('PAYMENT positivo inválido', () => {
    expect(CreditEntrySchema.safeParse({ ...entry, type: 'PAYMENT', amount: 500 }).success).toBe(
      false,
    );
  });
  it('ADJUSTMENT con cualquier signo salvo 0', () => {
    expect(
      CreditEntrySchema.safeParse({ ...entry, type: 'ADJUSTMENT', amount: -300 }).success,
    ).toBe(true);
    expect(CreditEntrySchema.safeParse({ ...entry, type: 'ADJUSTMENT', amount: 300 }).success).toBe(
      true,
    );
    expect(CreditEntrySchema.safeParse({ ...entry, type: 'ADJUSTMENT', amount: 0 }).success).toBe(
      false,
    );
  });
  it('monto no entero inválido', () => {
    expect(CreditEntrySchema.safeParse({ ...entry, amount: 10.5 }).success).toBe(false);
  });
  it('el id de la entrada debe ser uuid v7 (se crea en el cliente)', () => {
    expect(
      CreditEntrySchema.safeParse({ ...entry, id: '550e8400-e29b-41d4-a716-446655440000' }).success,
    ).toBe(false);
  });
  it('referencias (customerId, refId, methodId) aceptan cualquier uuid', () => {
    const v4 = '550e8400-e29b-41d4-a716-446655440000';
    expect(
      CreditEntrySchema.safeParse({ ...entry, customerId: v4, refId: v4, methodId: v4 }).success,
    ).toBe(true);
  });
  it('refId y methodId opcionales', () => {
    const { refId, ...rest } = entry;
    expect(CreditEntrySchema.safeParse(rest).success).toBe(true);
  });
});
