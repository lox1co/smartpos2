import { describe, expect, it } from 'vitest';
import { calcSale } from './sale';

const lines = (rateC = 1800) => [
  { unitPrice: 1000, qtyMilli: 1000, lineDiscount: 0, rateBp: 1800 }, // A: 1000
  { unitPrice: 500, qtyMilli: 2000, lineDiscount: 0, rateBp: 1800 }, // B: 1000
  { unitPrice: 250, qtyMilli: 1000, lineDiscount: 0, rateBp: rateC }, // C: 250
];

describe('calcSale', () => {
  it('descuento global prorrateado, precios con impuesto incluido', () => {
    const r = calcSale({ lines: lines(), globalDiscount: 100, pricesIncludeTax: true });
    expect(r.lines.map((l) => l.globalDiscountShare)).toEqual([45, 44, 11]);
    expect(r.lines.map((l) => l.base)).toEqual([955, 956, 239]);
    expect(r.lines.map((l) => l.net)).toEqual([809, 810, 203]);
    expect(r.lines.map((l) => l.tax)).toEqual([146, 146, 36]);
    expect(r.totals).toMatchObject({
      subtotal: 1822,
      taxTotal: 328,
      grossTotal: 2150,
      listTotal: 2250,
      discountTotal: 100,
      lineDiscountTotal: 0,
      globalDiscount: 100,
    });
  });

  it('impuesto no incluido', () => {
    const r = calcSale({ lines: lines(), globalDiscount: 100, pricesIncludeTax: false });
    expect(r.lines.map((l) => l.tax)).toEqual([172, 172, 43]);
    expect(r.lines.map((l) => l.gross)).toEqual([1127, 1128, 282]);
    expect(r.totals).toMatchObject({ subtotal: 2150, taxTotal: 387, grossTotal: 2537 });
  });

  it('línea exenta (tasa 0) con incluido: dos tasas en el desglose', () => {
    const r = calcSale({ lines: lines(0), globalDiscount: 100, pricesIncludeTax: true });
    const c = r.lines[2];
    expect(c).toMatchObject({ net: 239, tax: 0 });
    expect(r.totals.taxTotal).toBe(292);
    expect(r.totals.subtotal).toBe(1858);
    expect(r.totals.taxBreakdown.map((b) => b.rateBp)).toEqual([1800, 0]);
  });

  it('descuento global igual al total de lista de las líneas', () => {
    const r = calcSale({ lines: lines(), globalDiscount: 225, pricesIncludeTax: true });
    expect(r.lines.map((l) => l.globalDiscountShare)).toEqual([100, 100, 25]);
  });

  it('descuento de línea + global: los pesos son lista - descuento de línea', () => {
    const ls = lines();
    ls[0] = { unitPrice: 1000, qtyMilli: 1000, lineDiscount: 100, rateBp: 1800 };
    const r = calcSale({ lines: ls, globalDiscount: 215, pricesIncludeTax: true });
    expect(r.lines.map((l) => l.globalDiscountShare)).toEqual([90, 100, 25]);
    expect(r.lines[0]?.lineDiscount).toBe(100);
    expect(r.totals.lineDiscountTotal).toBe(100);
    expect(r.totals.globalDiscount).toBe(215);
  });

  it('sin descuento global: shares en cero', () => {
    const r = calcSale({ lines: lines(), globalDiscount: 0, pricesIncludeTax: true });
    expect(r.lines.map((l) => l.globalDiscountShare)).toEqual([0, 0, 0]);
    expect(r.totals.grossTotal).toBe(2250);
  });

  it('descuento global mayor que la base lanza RangeError', () => {
    expect(() =>
      calcSale({ lines: lines(), globalDiscount: 2251, pricesIncludeTax: true }),
    ).toThrow(RangeError);
  });

  it('descuento de línea mayor que su importe: error claro ANTES de prorratear', () => {
    const ls = lines();
    ls[1] = { unitPrice: 500, qtyMilli: 2000, lineDiscount: 1001, rateBp: 1800 }; // lista 1000
    // Con global > 0 el prorrateo vería un peso negativo; debe fallar antes, con el mensaje de línea.
    for (const globalDiscount of [0, 100]) {
      expect(() => calcSale({ lines: ls, globalDiscount, pricesIncludeTax: true })).toThrow(
        RangeError,
      );
      expect(() => calcSale({ lines: ls, globalDiscount, pricesIncludeTax: true })).toThrow(
        /línea \d+: el descuento excede/,
      );
    }
  });

  it('descuento de línea igual al importe es válido (peso 0)', () => {
    const ls = lines();
    ls[1] = { unitPrice: 500, qtyMilli: 2000, lineDiscount: 1000, rateBp: 1800 };
    const r = calcSale({ lines: ls, globalDiscount: 50, pricesIncludeTax: true });
    expect(r.lines[1]?.globalDiscountShare).toBe(0);
    expect(r.lines[1]?.base).toBe(0);
  });

  it('invariante: Σ shares = globalDiscount', () => {
    const r = calcSale({ lines: lines(), globalDiscount: 777, pricesIncludeTax: false });
    expect(r.lines.reduce((s, l) => s + l.globalDiscountShare, 0)).toBe(777);
  });
});
