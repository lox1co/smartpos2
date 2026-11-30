import { describe, expect, it } from 'vitest';
import { formatQty, lineAmount, parseQtyMilli, QTY_SCALE } from './quantity';

describe('quantity', () => {
  it('QTY_SCALE es 1000', () => {
    expect(QTY_SCALE).toBe(1000);
  });

  it.each([
    [1290, 250, 323],
    [333, 1500, 500],
    [1000, 333, 333],
    [1000, 1000, 1000],
    [0, 5000, 0],
  ])('lineAmount(%i,%i)=%i', (price, qty, expected) => {
    expect(lineAmount(price, qty)).toBe(expected);
  });

  it('lineAmount lanza con no enteros', () => {
    expect(() => lineAmount(1.5, 1000)).toThrow(RangeError);
    expect(() => lineAmount(100, 0.5)).toThrow(RangeError);
  });

  it.each([
    ['0,250', 'es-ES', 250],
    ['0.25', 'es-PE', 250],
    ['1', 'es-PE', 1000],
  ])('parseQtyMilli(%s,%s)=%i', (input, loc, expected) => {
    expect(parseQtyMilli(input, loc)).toBe(expected);
  });

  it.each([['1.2345'], ['-1'], [''], ['abc'], ['1.'], ['0.']])(
    'parseQtyMilli(%j) = null',
    (input) => {
      expect(parseQtyMilli(input, 'es-PE')).toBeNull();
    },
  );

  it('formatQty', () => {
    expect(formatQty(250, 'es-PE')).toBe('0.25');
    expect(formatQty(250, 'es-PE', { minFractionDigits: 3 })).toBe('0.250');
    expect(formatQty(1500, 'es-ES')).toBe('1,5');
    expect(formatQty(3000, 'es-PE')).toBe('3');
  });
});
