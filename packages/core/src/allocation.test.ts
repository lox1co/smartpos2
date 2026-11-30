import { describe, expect, it } from 'vitest';
import { allocateProportional } from './allocation';

describe('allocateProportional', () => {
  it.each([
    [100, [100, 100, 100], [34, 33, 33]],
    [100, [500, 300, 200], [50, 30, 20]],
    [10, [3333, 3333, 3334], [3, 3, 4]],
    [5, [0, 10, 10], [0, 3, 2]],
    [0, [5, 5], [0, 0]],
    [1e12, [1e12 - 1, 1], [999999999999, 1]],
  ])('allocateProportional(%i,%j)', (total, weights, expected) => {
    expect(allocateProportional(total, weights)).toEqual(expected);
  });

  it('empate de residuo: gana el índice menor', () => {
    expect(allocateProportional(1, [1, 1])).toEqual([1, 0]);
  });

  it('lanza RangeError si total > suma de pesos', () => {
    expect(() => allocateProportional(11, [5, 5])).toThrow(RangeError);
  });
  it('lanza RangeError con pesos en cero y total > 0', () => {
    expect(() => allocateProportional(1, [0, 0])).toThrow(RangeError);
  });
  it('lanza RangeError con pesos negativos', () => {
    expect(() => allocateProportional(1, [-1, 2])).toThrow(RangeError);
  });
  it('lanza RangeError con no enteros', () => {
    expect(() => allocateProportional(1.5, [5, 5])).toThrow(RangeError);
  });
});
