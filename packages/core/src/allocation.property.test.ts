import { describe, expect, it } from 'vitest';
import { allocateProportional } from './allocation';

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

describe('allocateProportional (propiedades, mulberry32 semilla 42)', () => {
  it('1000 casos: suma exacta, 0 <= parte <= peso, error < 1', () => {
    const rnd = mulberry32(42);
    const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
    for (let c = 0; c < 1000; c++) {
      const n = int(1, 10);
      const weights: number[] = Array.from({ length: n }, () =>
        rnd() < 0.15 ? 0 : int(0, 100000),
      );
      if (Math.max(...weights) === 0) weights[0] = int(1, 100000);
      const W = weights.reduce((s, w) => s + w, 0);
      const total = int(0, W);
      const parts = allocateProportional(total, weights);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((s, p) => s + p, 0)).toBe(total);
      parts.forEach((p, i) => {
        const w = weights[i] as number;
        expect(Number.isInteger(p)).toBe(true);
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(w);
        // |p - total*w/W| < 1  <=>  |p*W - total*w| < W (enteros seguros)
        expect(Math.abs(p * W - total * w)).toBeLessThan(W);
      });
    }
  });
});
