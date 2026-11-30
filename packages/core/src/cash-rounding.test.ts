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
  it('allCash=false no redondea', () => {
    expect(finalizeTotal(1537, { incrementMinor: 10, mode: 'NEAREST', allCash: false })).toEqual({
      total: 1537,
      roundingAdjustment: 0,
    });
  });
});
