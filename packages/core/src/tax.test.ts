import { describe, expect, it } from 'vitest';
import { calcLine, sumLines } from './tax';

const base = { lineDiscount: 0 };

describe('calcLine', () => {
  it('PEN 18 % incluido: 1000 x 1', () => {
    const r = calcLine({
      ...base,
      unitPrice: 1000,
      qtyMilli: 1000,
      rateBp: 1800,
      pricesIncludeTax: true,
    });
    expect(r).toMatchObject({
      listAmount: 1000,
      discount: 0,
      base: 1000,
      net: 847,
      tax: 153,
      gross: 1000,
      rateBp: 1800,
    });
  });
  it('PEN 18 % no incluido: 1000 x 1', () => {
    const r = calcLine({
      ...base,
      unitPrice: 1000,
      qtyMilli: 1000,
      rateBp: 1800,
      pricesIncludeTax: false,
    });
    expect(r).toMatchObject({ base: 1000, net: 1000, tax: 180, gross: 1180 });
  });
  it('no incluido: redondeo del impuesto (25 x 1)', () => {
    const r = calcLine({
      ...base,
      unitPrice: 25,
      qtyMilli: 1000,
      rateBp: 1800,
      pricesIncludeTax: false,
    });
    expect(r.tax).toBe(5);
    expect(r.gross).toBe(30);
  });
  it('incluido: .5 se redondea hacia arriba (5 x 1 al 100 %)', () => {
    const r = calcLine({
      ...base,
      unitPrice: 5,
      qtyMilli: 1000,
      rateBp: 10000,
      pricesIncludeTax: true,
    });
    expect(r).toMatchObject({ net: 3, tax: 2, gross: 5 });
  });
  it('pesable incluido: 1290 x 0.250 kg', () => {
    const r = calcLine({
      ...base,
      unitPrice: 1290,
      qtyMilli: 250,
      rateBp: 1800,
      pricesIncludeTax: true,
    });
    expect(r).toMatchObject({ listAmount: 323, net: 274, tax: 49, gross: 323 });
  });
  it('pesable no incluido: 1290 x 0.250 kg', () => {
    const r = calcLine({
      ...base,
      unitPrice: 1290,
      qtyMilli: 250,
      rateBp: 1800,
      pricesIncludeTax: false,
    });
    expect(r).toMatchObject({ listAmount: 323, net: 323, tax: 58, gross: 381 });
  });
  it('CLP 19 % incluido, sin decimales', () => {
    const r = calcLine({
      ...base,
      unitPrice: 1990,
      qtyMilli: 2000,
      rateBp: 1900,
      pricesIncludeTax: true,
    });
    expect(r).toMatchObject({ base: 3980, net: 3345, tax: 635, gross: 3980 });
  });
  it.each([true, false])('tasa 0 (incluido=%s)', (inc) => {
    const r = calcLine({
      ...base,
      unitPrice: 550,
      qtyMilli: 3000,
      rateBp: 0,
      pricesIncludeTax: inc,
    });
    expect(r).toMatchObject({ net: 1650, tax: 0, gross: 1650 });
  });
  it('descuento de línea incluido', () => {
    const r = calcLine({
      unitPrice: 1000,
      qtyMilli: 2000,
      lineDiscount: 200,
      rateBp: 1800,
      pricesIncludeTax: true,
    });
    expect(r).toMatchObject({
      listAmount: 2000,
      discount: 200,
      base: 1800,
      net: 1525,
      tax: 275,
      gross: 1800,
    });
  });
  it('invariante: net + tax = gross', () => {
    for (const inc of [true, false]) {
      const r = calcLine({
        ...base,
        unitPrice: 777,
        qtyMilli: 1333,
        rateBp: 1800,
        pricesIncludeTax: inc,
      });
      expect(r.net + r.tax).toBe(r.gross);
    }
  });

  describe('errores', () => {
    const ok = {
      unitPrice: 1000,
      qtyMilli: 1000,
      lineDiscount: 0,
      rateBp: 1800,
      pricesIncludeTax: true,
    };
    it('descuento mayor que el importe de lista', () => {
      expect(() => calcLine({ ...ok, lineDiscount: 1001 })).toThrow(RangeError);
    });
    it('cantidad negativa', () => {
      expect(() => calcLine({ ...ok, qtyMilli: -1 })).toThrow(RangeError);
    });
    it('precio no entero', () => {
      expect(() => calcLine({ ...ok, unitPrice: 10.5 })).toThrow(RangeError);
    });
    it('rateBp fuera de rango', () => {
      expect(() => calcLine({ ...ok, rateBp: 10001 })).toThrow(RangeError);
      expect(() => calcLine({ ...ok, rateBp: -1 })).toThrow(RangeError);
    });
  });
});

describe('sumLines', () => {
  it('suma líneas con dos tasas y agrupa por tasa (rateBp desc)', () => {
    const a = calcLine({
      unitPrice: 1000,
      qtyMilli: 1000,
      lineDiscount: 0,
      rateBp: 1800,
      pricesIncludeTax: true,
    });
    const b = calcLine({
      unitPrice: 500,
      qtyMilli: 1000,
      lineDiscount: 0,
      rateBp: 0,
      pricesIncludeTax: true,
    });
    const s = sumLines([b, a, a]);
    expect(s.subtotal).toBe(2194);
    expect(s.taxTotal).toBe(306);
    expect(s.grossTotal).toBe(2500);
    expect(s.discountTotal).toBe(0);
    expect(s.taxBreakdown).toEqual([
      { rateBp: 1800, net: 1694, tax: 306, gross: 2000 },
      { rateBp: 0, net: 500, tax: 0, gross: 500 },
    ]);
  });
  it('lista vacía: todo en cero', () => {
    const s = sumLines([]);
    expect(s).toMatchObject({
      subtotal: 0,
      taxTotal: 0,
      grossTotal: 0,
      discountTotal: 0,
      taxBreakdown: [],
    });
  });
  it('suma los descuentos', () => {
    const a = calcLine({
      unitPrice: 1000,
      qtyMilli: 2000,
      lineDiscount: 200,
      rateBp: 1800,
      pricesIncludeTax: true,
    });
    expect(sumLines([a]).discountTotal).toBe(200);
  });
});
