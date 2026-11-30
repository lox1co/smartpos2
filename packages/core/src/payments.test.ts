import { describe, expect, it } from 'vitest';
import { settlePayments } from './payments';

describe('settlePayments', () => {
  it('efectivo con vuelto', () => {
    const r = settlePayments(2150, [{ cash: true, amount: 5000 }]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.change).toBe(2850);
    expect(r.value.payments).toEqual([{ cash: true, amount: 2150, tendered: 5000, change: 2850 }]);
  });

  it('pago mixto: no-cash primero, el efectivo cubre el resto', () => {
    const r = settlePayments(2150, [
      { cash: false, amount: 1000 },
      { cash: true, amount: 2000 },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.change).toBe(850);
    expect(r.value.payments[0]).toMatchObject({ cash: false, amount: 1000 });
    expect(r.value.payments[0]?.tendered).toBeUndefined();
    expect(r.value.payments[1]).toMatchObject({
      cash: true,
      amount: 1150,
      tendered: 2000,
      change: 850,
    });
    expect(r.value.payments.reduce((s, p) => s + p.amount, 0)).toBe(2150);
  });

  it('dos medios no efectivo que suman el total: vuelto 0', () => {
    const r = settlePayments(2150, [
      { cash: false, amount: 1000 },
      { cash: false, amount: 1150 },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.change).toBe(0);
  });

  it('crédito de tienda por el total', () => {
    expect(settlePayments(2150, [{ cash: false, amount: 2150 }]).ok).toBe(true);
  });

  it('no-cash por encima del total: NON_CASH_OVERPAY', () => {
    expect(settlePayments(2150, [{ cash: false, amount: 3000 }])).toMatchObject({
      ok: false,
      error: 'NON_CASH_OVERPAY',
    });
  });

  it('efectivo insuficiente: INSUFFICIENT con missing', () => {
    expect(
      settlePayments(2150, [
        { cash: false, amount: 1000 },
        { cash: true, amount: 1000 },
      ]),
    ).toMatchObject({ ok: false, error: 'INSUFFICIENT', detail: { missing: 150 } });
  });

  it('no-cash insuficiente sin efectivo: INSUFFICIENT', () => {
    expect(settlePayments(2150, [{ cash: false, amount: 1000 }])).toMatchObject({
      ok: false,
      error: 'INSUFFICIENT',
      detail: { missing: 1150 },
    });
  });

  it('dos líneas de efectivo: MULTIPLE_CASH (D9)', () => {
    expect(
      settlePayments(2150, [
        { cash: true, amount: 1000 },
        { cash: true, amount: 2000 },
      ]),
    ).toMatchObject({ ok: false, error: 'MULTIPLE_CASH' });
  });

  it('sin pagos: EMPTY', () => {
    expect(settlePayments(2150, [])).toMatchObject({ ok: false, error: 'EMPTY' });
  });

  it('lanza con montos no enteros', () => {
    expect(() => settlePayments(2150, [{ cash: true, amount: 10.5 }])).toThrow(RangeError);
  });
});
