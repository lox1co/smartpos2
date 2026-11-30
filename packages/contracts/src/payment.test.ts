import { describe, expect, it } from 'vitest';
import { PaymentKindSchema, PaymentMethodSchema, PaymentSchema } from './payment';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;

const KINDS = [
  'CASH',
  'CARD_DEBIT',
  'CARD_CREDIT',
  'TRANSFER',
  'YAPE',
  'PLIN',
  'WALLET',
  'STORE_CREDIT',
  'OTHER',
];

describe('PaymentKindSchema', () => {
  it.each(KINDS)('acepta %s', (k) => expect(PaymentKindSchema.safeParse(k).success).toBe(true));
  it('exactamente 9 tipos', () => expect(PaymentKindSchema.options).toHaveLength(9));
  it('rechaza desconocido', () =>
    expect(PaymentKindSchema.safeParse('BITCOIN').success).toBe(false));
});

describe('PaymentMethodSchema', () => {
  const method = {
    id: id(1),
    kind: 'YAPE',
    label: 'Yape',
    enabled: true,
    requiresReference: true,
    sortOrder: 2,
    updatedAt: 1,
    deletedAt: null,
  };
  it('válido', () => expect(PaymentMethodSchema.safeParse(method).success).toBe(true));
  it('kind inválido', () =>
    expect(PaymentMethodSchema.safeParse({ ...method, kind: 'X' }).success).toBe(false));
});

describe('PaymentSchema', () => {
  const cash = {
    id: id(2),
    methodId: id(1),
    kind: 'CASH',
    amount: 2150,
    tendered: 5000,
    change: 2850,
  };
  const yape = { id: id(3), methodId: id(4), kind: 'YAPE', amount: 1000, reference: '482910' };

  it('efectivo con tendered y change', () =>
    expect(PaymentSchema.safeParse(cash).success).toBe(true));
  it('efectivo exacto sin vuelto', () => {
    expect(PaymentSchema.safeParse({ ...cash, tendered: 2150, change: 0 }).success).toBe(true);
  });
  it('YAPE con referencia', () => expect(PaymentSchema.safeParse(yape).success).toBe(true));
  it('referencia opcional', () => {
    const { reference, ...rest } = yape;
    expect(PaymentSchema.safeParse(rest).success).toBe(true);
  });
  it('monto no entero inválido', () => {
    expect(PaymentSchema.safeParse({ ...yape, amount: 1.5 }).success).toBe(false);
  });
  it('monto 0 o negativo inválido', () => {
    expect(PaymentSchema.safeParse({ ...yape, amount: 0 }).success).toBe(false);
    expect(PaymentSchema.safeParse({ ...yape, amount: -5 }).success).toBe(false);
  });
  it('tendered en YAPE inválido', () => {
    expect(PaymentSchema.safeParse({ ...yape, tendered: 1000, change: 0 }).success).toBe(false);
  });
  it('change en no-efectivo inválido', () => {
    expect(PaymentSchema.safeParse({ ...yape, change: 10 }).success).toBe(false);
  });
  it('tendered - change debe ser igual a amount', () => {
    expect(PaymentSchema.safeParse({ ...cash, change: 100 }).success).toBe(false);
  });
  it('referencia que parece un PAN inválida', () => {
    expect(PaymentSchema.safeParse({ ...yape, reference: '4111111111111111' }).success).toBe(false);
  });
});
