import { describe, expect, it } from 'vitest';
import { discountFromBp, exceedsDiscountLimit } from './discount';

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
