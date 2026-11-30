import { describe, expect, it } from 'vitest';
import { PaymentKindSchema, PaymentMethodSchema, PaymentSchema, RefundSchema } from './payment';

const id = (n: number) => `01890a5d-ac96-774b-bcce-${n.toString(16).padStart(12, '0')}`;
const V4 = '550e8400-e29b-41d4-a716-446655440000';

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
  it('acepta id v4 (entidad LWW del servidor)', () => {
    expect(PaymentMethodSchema.safeParse({ ...method, id: V4 }).success).toBe(true);
  });
  it('label con caracteres de control inválido', () => {
    expect(PaymentMethodSchema.safeParse({ ...method, label: 'Ya\npe' }).success).toBe(false);
    expect(PaymentMethodSchema.safeParse({ ...method, label: 'Ya\u0000pe' }).success).toBe(false);
  });
});

describe('PaymentSchema (solo forma: la aritmética la valida core/servidor)', () => {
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
  it('efectivo sin tendered ni change', () => {
    const { tendered, change, ...rest } = cash;
    expect(PaymentSchema.safeParse(rest).success).toBe(true);
  });
  it('un vuelto aritméticamente incorrecto SE ACEPTA (el servidor marca PAYMENT_MISMATCH)', () => {
    expect(PaymentSchema.safeParse({ ...cash, change: 100 }).success).toBe(true);
    expect(PaymentSchema.safeParse({ ...cash, tendered: 100, change: 2850 }).success).toBe(true);
  });
  it('tendered sin change (o al revés) inválido', () => {
    const { change, ...onlyTendered } = cash;
    const { tendered, ...onlyChange } = cash;
    expect(PaymentSchema.safeParse(onlyTendered).success).toBe(false);
    expect(PaymentSchema.safeParse(onlyChange).success).toBe(false);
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
  it('referencia que parece un PAN inválida', () => {
    expect(PaymentSchema.safeParse({ ...yape, reference: '4111111111111111' }).success).toBe(false);
  });
  it('el id del pago debe ser uuid v7 (se crea en el cliente)', () => {
    expect(PaymentSchema.safeParse({ ...yape, id: V4 }).success).toBe(false);
  });
});

describe('RefundSchema', () => {
  const refund = { id: id(5), methodId: id(1), kind: 'CASH', amount: 1000 };
  it('válido', () => expect(RefundSchema.safeParse(refund).success).toBe(true));
  it('el id debe ser uuid v7', () => {
    expect(RefundSchema.safeParse({ ...refund, id: V4 }).success).toBe(false);
  });
  it('descarta tendered y change', () => {
    const parsed = RefundSchema.parse({ ...refund, tendered: 2000, change: 1000 });
    expect(parsed).not.toHaveProperty('tendered');
    expect(parsed).not.toHaveProperty('change');
  });
});
