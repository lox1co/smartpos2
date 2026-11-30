import { describe, expect, it } from 'vitest';
import { prorateReturnLine } from './returns';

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

describe('prorateReturnLine (propiedades, mulberry32 semilla 42)', () => {
  it('2000 líneas en devoluciones sucesivas: 0 <= tax <= gross y sumas exactas', () => {
    const rnd = mulberry32(42);
    const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
    for (let c = 0; c < 2000; c++) {
      const sold = int(1, 20000);
      const gross = rnd() < 0.1 ? int(0, 6) : int(0, 100000);
      const net = rnd() < 0.2 ? gross : int(0, gross);
      let returned = 0;
      let sumGross = 0;
      let sumNet = 0;
      let sumTax = 0;
      while (returned < sold) {
        const remaining = sold - returned;
        const q = rnd() < 0.3 ? remaining : int(1, remaining);
        const r = prorateReturnLine({
          soldQtyMilli: sold,
          returnedBeforeMilli: returned,
          qtyMilli: q,
          net,
          gross,
        });
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const { net: n, tax: t, gross: g } = r.value;
        expect(t).toBeGreaterThanOrEqual(0);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(g);
        expect(n + t).toBe(g);
        sumGross += g;
        sumNet += n;
        sumTax += t;
        returned += q;
      }
      expect(sumGross).toBe(gross);
      expect(sumNet).toBe(net);
      expect(sumTax).toBe(gross - net);
    }
  });
});
