import { describe, expect, it, vi } from 'vitest';
import { currencyDigits, formatMoney, parseMoney, percentOfBp } from './money';

const norm = (s: string) => s.replace(/[  ]/g, ' ');

describe('currencyDigits', () => {
  it.each([
    ['PEN', 2],
    ['USD', 2],
    ['CLP', 0],
    ['JPY', 0],
    ['KWD', 3],
  ])('%s -> %i', (c, d) => {
    expect(currencyDigits(c)).toBe(d);
  });
  it('lanza RangeError con moneda inválida', () => {
    expect(() => currencyDigits('XXXX')).toThrow(RangeError);
  });
});

describe('formatMoney', () => {
  it.each([
    [123456, 'PEN', 'es-PE', 'S/ 1,234.56'],
    [3980, 'CLP', 'es-CL', '$3.980'],
    [1234567, 'KWD', 'en-US', 'KWD 1,234.567'],
    [123456, 'EUR', 'de-DE', '1.234,56 €'],
    [0, 'PEN', 'es-PE', 'S/ 0.00'],
  ])('formatMoney(%i,%s,%s)', (minor, cur, loc, expected) => {
    expect(norm(formatMoney(minor, cur, loc))).toBe(expected);
  });
  it('formatea negativos', () => {
    const s = norm(formatMoney(-350, 'PEN', 'es-PE'));
    expect(s).toContain('-');
    expect(s).toContain('3.50');
  });
  it('cachea el Intl.NumberFormat por locale|currency', () => {
    const spy = vi.spyOn(Intl, 'NumberFormat');
    try {
      formatMoney(100, 'GBP', 'en-GB');
      formatMoney(200, 'GBP', 'en-GB');
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });
  it('lanza con montos no enteros', () => {
    expect(() => formatMoney(1.5, 'PEN', 'es-PE')).toThrow(RangeError);
  });
});

describe('parseMoney', () => {
  it.each([
    ['12.50', 'PEN', 'es-PE', 1250],
    ['12,5', 'EUR', 'es-ES', 1250],
    ['1.234,56', 'EUR', 'de-DE', 123456],
    ['3.980', 'CLP', 'es-CL', 3980],
    ['1,234.567', 'KWD', 'en-US', 1234567],
    ['0', 'PEN', 'es-PE', 0],
  ])('parseMoney(%s,%s,%s)=%i', (input, cur, loc, expected) => {
    expect(parseMoney(input, cur, loc)).toBe(expected);
  });
  it.each([
    ['', 'PEN', 'es-PE'],
    ['abc', 'PEN', 'es-PE'],
    ['-5', 'PEN', 'es-PE'],
    ['12.345', 'PEN', 'es-PE'],
    ['1e3', 'PEN', 'es-PE'],
    ['12.', 'PEN', 'es-PE'],
    ['12,', 'EUR', 'es-ES'],
    ['3.', 'CLP', 'es-CL'],
  ])('devuelve null con %j', (input, cur, loc) => {
    expect(parseMoney(input, cur, loc)).toBeNull();
  });
});

describe('percentOfBp', () => {
  it('calcula porcentaje en bps', () => {
    expect(percentOfBp(1999, 500)).toBe(100);
    expect(percentOfBp(1000, 0)).toBe(0);
    expect(percentOfBp(1000, 10000)).toBe(1000);
  });
});
