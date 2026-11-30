import { assertSafeInt, mulDivFloor, mulMod, sumInts } from './int';

/**
 * Reparte `total` en proporción a `weights` (mayor residuo / Hamilton).
 * Empate de residuo: gana el índice menor. Σ resultado === total.
 */
export function allocateProportional(total: number, weights: readonly number[]): number[] {
  assertSafeInt('total', total, { min: 0 });
  for (const w of weights) assertSafeInt('weight', w, { min: 0 });
  const sum = sumInts('weights', weights);
  if (total > sum) throw new RangeError('total excede la suma de pesos');
  if (total === 0) return weights.map(() => 0);

  const parts = weights.map((w) => mulDivFloor(total, w, sum));
  const remainders = weights.map((w, i) => ({ i, r: mulMod(total, w, sum) }));
  let left = total - sumInts('parts', parts);
  remainders.sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i, r } of remainders) {
    if (left === 0 || r === 0) break;
    parts[i] = (parts[i] as number) + 1;
    left -= 1;
  }
  return parts;
}
