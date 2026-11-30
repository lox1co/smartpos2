import { describe, expect, it } from 'vitest';
import { settlementIssues, settlePayments } from './payments';

describe('settlePayments: casos nuevos', () => {
  it('no-cash exactamente el total + línea de efectivo: CASH_NOT_NEEDED', () => {
    expect(
      settlePayments(2150, [
        { cash: false, amount: 2150 },
        { cash: true, amount: 500 },
      ]),
    ).toMatchObject({ ok: false, error: 'CASH_NOT_NEEDED' });
  });

  it('NON_CASH_OVERPAY queda solo para no-efectivo mayor al total (con o sin efectivo)', () => {
    expect(
      settlePayments(2150, [
        { cash: false, amount: 2200 },
        { cash: true, amount: 500 },
      ]),
    ).toMatchObject({ ok: false, error: 'NON_CASH_OVERPAY' });
  });

  describe('total 0 (Q1 = A)', () => {
    it('total 0 sin pagos es válido', () => {
      const r = settlePayments(0, []);
      expect(r).toMatchObject({ ok: true });
      if (!r.ok) return;
      expect(r.value).toEqual({ payments: [], change: 0 });
    });
    it('total 0 con algún pago: NOTHING_DUE', () => {
      expect(settlePayments(0, [{ cash: true, amount: 100 }])).toMatchObject({
        ok: false,
        error: 'NOTHING_DUE',
      });
      expect(settlePayments(0, [{ cash: false, amount: 100 }])).toMatchObject({
        ok: false,
        error: 'NOTHING_DUE',
      });
    });
    it('total > 0 sin pagos sigue siendo EMPTY', () => {
      expect(settlePayments(1, [])).toMatchObject({ ok: false, error: 'EMPTY' });
    });
  });
});

describe('settlementIssues', () => {
  const cash = (amount: number, tendered?: number, change?: number) => ({
    cash: true,
    amount,
    ...(tendered === undefined ? {} : { tendered }),
    ...(change === undefined ? {} : { change }),
  });
  const other = (amount: number) => ({ cash: false, amount });

  it('efectivo correcto con vuelto: sin incidencias', () => {
    expect(settlementIssues(2150, [cash(2150, 5000, 2850)])).toEqual([]);
  });
  it('mixto correcto: sin incidencias', () => {
    expect(settlementIssues(2150, [other(1000), cash(1150, 2000, 850)])).toEqual([]);
  });
  it('vuelto incorrecto: CHANGE_MISMATCH', () => {
    expect(settlementIssues(2150, [cash(2150, 5000, 2800)])).toEqual(['CHANGE_MISMATCH']);
  });
  it('no-efectivo que no cubre el total: SUM_MISMATCH', () => {
    expect(settlementIssues(2150, [other(2000)])).toEqual(['SUM_MISMATCH']);
  });
  it('no-efectivo sobre el total: SUM_MISMATCH y NON_CASH_OVERPAY (en ese orden)', () => {
    expect(settlementIssues(2150, [other(3000)])).toEqual(['SUM_MISMATCH', 'NON_CASH_OVERPAY']);
  });
  it('dos líneas de efectivo: MULTIPLE_CASH', () => {
    expect(settlementIssues(2150, [cash(1075, 1075, 0), cash(1075, 1075, 0)])).toEqual([
      'MULTIPLE_CASH',
    ]);
  });
  it('total > 0 sin pagos: SUM_MISMATCH (la regla vive en core, no en el esquema)', () => {
    expect(settlementIssues(2150, [])).toEqual(['SUM_MISMATCH']);
  });
  it('[CARD 2150, efectivo 500] con total 2150: SUM_MISMATCH', () => {
    expect(settlementIssues(2150, [other(2150), cash(500)])).toEqual(['SUM_MISMATCH']);
  });
  it('valida sus entradas: total o amount no enteros lanzan RangeError', () => {
    expect(() => settlementIssues(1.5, [])).toThrow(RangeError);
    expect(() => settlementIssues(1.5, [other(1)])).toThrow(RangeError);
    expect(() => settlementIssues(2150, [other(10.5)])).toThrow(RangeError);
    expect(() => settlementIssues(2150, [cash(10.5)])).toThrow(RangeError);
    expect(() => settlementIssues(2150, [cash(2150, 5000.5, 2850)])).toThrow(RangeError);
    expect(() => settlementIssues(Number.NaN, [])).toThrow(RangeError);
  });
  it('total 0 sin pagos: sin incidencias', () => {
    expect(settlementIssues(0, [])).toEqual([]);
  });
  it('efectivo sin tendered/change no genera CHANGE_MISMATCH', () => {
    expect(settlementIssues(2150, [cash(2150)])).toEqual([]);
  });
  it('varias incidencias respetan el orden fijo', () => {
    expect(settlementIssues(2150, [other(3000), cash(100, 100, 5), cash(100, 100, 0)])).toEqual([
      'SUM_MISMATCH',
      'NON_CASH_OVERPAY',
      'MULTIPLE_CASH',
      'CHANGE_MISMATCH',
    ]);
  });
});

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
