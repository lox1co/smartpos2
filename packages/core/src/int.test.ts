import { describe, expect, it } from 'vitest';
import { assertSafeInt, divRoundHalfUp, mulDivFloor, mulDivRound } from './int';

describe('assertSafeInt', () => {
  it('acepta enteros seguros', () => {
    expect(() => assertSafeInt('x', 0)).not.toThrow();
    expect(() => assertSafeInt('x', -5)).not.toThrow();
    expect(() => assertSafeInt('x', Number.MAX_SAFE_INTEGER)).not.toThrow();
  });
  it.each([1.5, Number.NaN, 2 ** 53, Number.POSITIVE_INFINITY])('lanza RangeError con %s', (v) => {
    expect(() => assertSafeInt('x', v)).toThrow(RangeError);
  });
  it('respeta min', () => {
    expect(() => assertSafeInt('x', -1, { min: 0 })).toThrow(RangeError);
    expect(() => assertSafeInt('x', 0, { min: 0 })).not.toThrow();
  });
  it('respeta max', () => {
    expect(() => assertSafeInt('rateBp', 10001, { max: 10000 })).toThrow(RangeError);
    expect(() => assertSafeInt('rateBp', 10000, { max: 10000 })).not.toThrow();
    expect(() => assertSafeInt('rateBp', 5, { min: 0, max: 10 })).not.toThrow();
    expect(() => assertSafeInt('rateBp', -1, { min: 0, max: 10 })).toThrow(/rateBp/);
    expect(() => assertSafeInt('rateBp', 11, { min: 0, max: 10 })).toThrow(/rateBp/);
  });
  it('incluye el nombre en el mensaje', () => {
    expect(() => assertSafeInt('unitPrice', 1.5)).toThrow(/unitPrice/);
  });
});

describe('mulDivRound', () => {
  it.each([
    [25, 1800, 10000, 5],
    [1290, 250, 1000, 323],
    [1499, 1, 2, 750],
    [-5, 1, 2, -3],
    [0, 5000, 1000, 0],
  ])('mulDivRound(%i,%i,%i)=%i', (a, b, d, e) => {
    expect(mulDivRound(a, b, d)).toBe(e);
  });
  it('es exacto con intermedios mayores a 2^53 (BigInt)', () => {
    expect(mulDivRound(1e12, 1e12 - 1, 1e12)).toBe(999999999999);
  });
  it('lanza con d = 0, d negativo o no enteros', () => {
    expect(() => mulDivRound(1, 1, 0)).toThrow(RangeError);
    expect(() => mulDivRound(1, 1, -1)).toThrow(RangeError);
    expect(() => mulDivRound(1.5, 1, 1)).toThrow(RangeError);
    expect(() => mulDivRound(1, Number.NaN, 1)).toThrow(RangeError);
  });
});

describe('mulDivFloor', () => {
  it('trunca hacia abajo', () => {
    expect(mulDivFloor(25, 1800, 10000)).toBe(4);
    expect(mulDivFloor(1290, 250, 1000)).toBe(322);
    expect(mulDivFloor(10, 1, 2)).toBe(5);
  });
  it('funciona por la ruta BigInt', () => {
    expect(mulDivFloor(1e12, 1e12 - 1, 1e12)).toBe(999999999999);
  });
  it('lanza con d = 0', () => {
    expect(() => mulDivFloor(1, 1, 0)).toThrow(RangeError);
  });
});

describe('divRoundHalfUp', () => {
  it('redondea half-up alejado de cero', () => {
    expect(divRoundHalfUp(5, 2)).toBe(3);
    expect(divRoundHalfUp(4, 3)).toBe(1);
    expect(divRoundHalfUp(-5, 2)).toBe(-3);
    expect(divRoundHalfUp(0, 7)).toBe(0);
  });
  it('lanza con d = 0', () => {
    expect(() => divRoundHalfUp(1, 0)).toThrow(RangeError);
  });
});
