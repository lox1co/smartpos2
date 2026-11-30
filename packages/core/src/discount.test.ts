import { describe, expect, it } from 'vitest';
import { discountFromBp, exceedsDiscountLimit } from './discount';
import { BP_SCALE, percentOfBp } from './index';

describe('BP_SCALE', () => {
  it('es 10000 (1800 bps = 18 %) y se exporta desde el barrel', () => {
    expect(BP_SCALE).toBe(10000);
  });
});

describe('discountFromBp = percentOfBp (misma operación)', () => {
  it('coincide en una malla de importes y tasas', () => {
    for (const amount of [0, 1, 5, 25, 999, 1999, 123456, 99999999]) {
      for (const bp of [0, 1, 500, 1800, 5000, 9999, 10000]) {
        expect(discountFromBp(amount, bp)).toBe(percentOfBp(amount, bp));
      }
    }
  });
  it('half-up exacto: 25 al 18 % = 4.5 -> 5', () => {
    expect(discountFromBp(25, 1800)).toBe(5);
  });
});

describe('discountFromBp', () => {
  it('calcula el descuento en bps con half-up', () => {
    expect(discountFromBp(1999, 500)).toBe(100);
    expect(discountFromBp(1000, 1000)).toBe(100);
    expect(discountFromBp(1000, 0)).toBe(0);
  });
});

describe('exceedsDiscountLimit', () => {
  it.each([
    [{ listAmount: 1000, discount: 50, limitBp: 500 }, false],
    [{ listAmount: 1000, discount: 51, limitBp: 500 }, true],
    [{ listAmount: 0, discount: 0, limitBp: 500 }, false],
    [{ listAmount: 999, discount: 50, limitBp: 500 }, true],
  ])('%j -> %s', (input, expected) => {
    expect(exceedsDiscountLimit(input)).toBe(expected);
  });
});
