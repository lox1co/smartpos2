import { describe, expect, it } from 'vitest';
import { calcLine } from './tax';

// Oráculo: copia literal de la fórmula de calcLine de tools/seed/generate.mjs.
function seedCalcLine({
  unitPrice,
  qtyMilli,
  lineDiscount = 0,
  rateBp,
  pricesIncludeTax,
}: {
  unitPrice: number;
  qtyMilli: number;
  lineDiscount?: number;
  rateBp: number;
  pricesIncludeTax: boolean;
}) {
  const base = Math.round((unitPrice * qtyMilli) / 1000) - lineDiscount;
  if (pricesIncludeTax) {
    const net = Math.round((base * 10000) / (10000 + rateBp));
    return { net, tax: base - net, gross: base };
  }
  const tax = Math.round((base * rateBp) / 10000);
  return { net: base, tax, gross: base + tax };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('paridad calcLine (core) vs fórmula del seed', () => {
  it('2000 casos aleatorios coinciden', () => {
    const rnd = mulberry32(2024);
    const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
    const rates = [0, 500, 1000, 1800, 1900, 2500, 10000];
    for (let i = 0; i < 2000; i++) {
      const unitPrice = int(0, 200000);
      const qtyMilli = int(1, 50000);
      const list = Math.round((unitPrice * qtyMilli) / 1000);
      const lineDiscount = rnd() < 0.3 ? int(0, list) : 0;
      const rateBp = rates[int(0, rates.length - 1)] as number;
      const pricesIncludeTax = rnd() < 0.5;
      const input = { unitPrice, qtyMilli, lineDiscount, rateBp, pricesIncludeTax };
      const got = calcLine(input);
      const exp = seedCalcLine(input);
      expect({ net: got.net, tax: got.tax, gross: got.gross }).toEqual(exp);
    }
  });
});
