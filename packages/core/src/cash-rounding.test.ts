import { describe, expect, it } from 'vitest';
import type { CashRoundingMode } from './cash-rounding';
import { applyCashRounding, cashRoundingApplies, finalizeTotal } from './cash-rounding';

describe('applyCashRounding', () => {
  it.each<[number, number, CashRoundingMode, number, number]>([
    [1537, 10, 'NEAREST', 1540, 3],
    [1534, 10, 'NEAREST', 1530, -4],
    [1535, 10, 'NEAREST', 1540, 5],
    [1537, 5, 'NEAREST', 1535, -2],
    [1538, 5, 'NEAREST', 1540, 2],
    [1537, 10, 'DOWN', 1530, -7],
    [1530, 10, 'DOWN', 1530, 0],
    [3985, 10, 'NEAREST', 3990, 5],
  ])('(%i, %i, %s) -> %i (%i)', (total, inc, mode, expTotal, expAdj) => {
    expect(applyCashRounding(total, inc, mode)).toEqual({
      total: expTotal,
      roundingAdjustment: expAdj,
    });
  });

  describe('un total positivo nunca baja a 0', () => {
    it.each<[number, number, CashRoundingMode, number, number]>([
      [7, 10, 'DOWN', 7, 0],
      [4, 10, 'NEAREST', 4, 0],
      [5, 10, 'NEAREST', 10, 5],
      [10, 10, 'DOWN', 10, 0],
      [1, 5, 'DOWN', 1, 0],
      [2, 5, 'NEAREST', 2, 0],
      [3, 5, 'NEAREST', 5, 2],
    ])('(%i, %i, %s) -> %i (%i)', (total, inc, mode, expTotal, expAdj) => {
      expect(applyCashRounding(total, inc, mode)).toEqual({
        total: expTotal,
        roundingAdjustment: expAdj,
      });
    });
  });

  it.each<CashRoundingMode>(['NEAREST', 'DOWN'])('total 0 se queda en 0 (%s)', (mode) => {
    expect(applyCashRounding(0, 10, mode)).toEqual({ total: 0, roundingAdjustment: 0 });
  });

  it.each<CashRoundingMode>(['NEAREST', 'DOWN'])('incremento 0 no ajusta (%s)', (mode) => {
    expect(applyCashRounding(1537, 0, mode)).toEqual({ total: 1537, roundingAdjustment: 0 });
  });
});

describe('cashRoundingApplies', () => {
  it('solo si hay pagos y todos son efectivo', () => {
    expect(cashRoundingApplies([{ cash: true }])).toBe(true);
    expect(cashRoundingApplies([{ cash: true }, { cash: false }])).toBe(false);
    expect(cashRoundingApplies([{ cash: false }])).toBe(false);
    expect(cashRoundingApplies([])).toBe(false);
  });
});

describe('finalizeTotal', () => {
  it('allCash=true aplica el redondeo', () => {
    expect(finalizeTotal(1537, { incrementMinor: 10, mode: 'DOWN', allCash: true })).toEqual({
      total: 1530,
      roundingAdjustment: -7,
    });
  });
  it('allCash=true con total pequeño no baja a 0', () => {
    expect(finalizeTotal(7, { incrementMinor: 10, mode: 'DOWN', allCash: true })).toEqual({
      total: 7,
      roundingAdjustment: 0,
    });
  });
  it('allCash=false no redondea', () => {
    expect(finalizeTotal(1537, { incrementMinor: 10, mode: 'NEAREST', allCash: false })).toEqual({
      total: 1537,
      roundingAdjustment: 0,
    });
  });
});
