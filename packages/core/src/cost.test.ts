import { describe, expect, it } from 'vitest';
import { weightedAverageCost } from './cost';

describe('weightedAverageCost', () => {
  it.each([
    [{ stockQtyMilli: 10000, avgCost: 500, inQtyMilli: 5000, inUnitCost: 800 }, 600],
    [{ stockQtyMilli: 10000, avgCost: 500, inQtyMilli: 20000, inUnitCost: 650 }, 600],
    [{ stockQtyMilli: 3000, avgCost: 100, inQtyMilli: 1000, inUnitCost: 101 }, 100],
    [{ stockQtyMilli: 3000, avgCost: 100, inQtyMilli: 1000, inUnitCost: 102 }, 101],
    [{ stockQtyMilli: 2500, avgCost: 1200, inQtyMilli: 750, inUnitCost: 1500 }, 1269],
  ])('%j -> %i', (input, expected) => {
    expect(weightedAverageCost(input)).toBe(expected);
  });

  it('stock 0 reinicia al costo de entrada (D6)', () => {
    expect(
      weightedAverageCost({ stockQtyMilli: 0, avgCost: 500, inQtyMilli: 1000, inUnitCost: 800 }),
    ).toBe(800);
  });
  it('stock negativo reinicia al costo de entrada (D6)', () => {
    expect(
      weightedAverageCost({
        stockQtyMilli: -2000,
        avgCost: 500,
        inQtyMilli: 1000,
        inUnitCost: 800,
      }),
    ).toBe(800);
  });
  it('intermedios mayores a 2^53 (BigInt)', () => {
    expect(
      weightedAverageCost({ stockQtyMilli: 1e9, avgCost: 1e7, inQtyMilli: 1e9, inUnitCost: 1e7 }),
    ).toBe(1e7);
  });
  it('inQty 0 lanza RangeError', () => {
    expect(() =>
      weightedAverageCost({ stockQtyMilli: 1000, avgCost: 500, inQtyMilli: 0, inUnitCost: 800 }),
    ).toThrow(RangeError);
  });
});
