/** Aritmética entera segura (interno: no se reexporta desde index). */

export function assertSafeInt(name: string, v: number, opts?: { min?: number }): void {
  if (!Number.isSafeInteger(v)) {
    throw new RangeError(`${name} debe ser un entero seguro (recibido ${String(v)})`);
  }
  if (opts?.min !== undefined && v < opts.min) {
    throw new RangeError(`${name} debe ser >= ${opts.min} (recibido ${v})`);
  }
}

function assertDivisor(d: number): void {
  assertSafeInt('d', d);
  if (d <= 0) throw new RangeError(`d debe ser > 0 (recibido ${d})`);
}

function toSafeNumber(v: bigint): number {
  const n = Number(v);
  assertSafeInt('resultado', n);
  return n;
}

/** n / d redondeado half-up alejado de cero, con BigInt, sin ramas de signo. d > 0. */
export function roundDivBig(n: bigint, d: bigint): number {
  const sign = BigInt(Math.sign(Number(n)));
  return toSafeNumber((2n * n + sign * d) / (2n * d));
}

/** n / d redondeado half-up alejado de cero (sin pasar por float). d > 0. */
export function divRoundHalfUp(n: number, d: number): number {
  assertSafeInt('n', n);
  assertDivisor(d);
  const r = n % d;
  let q = (n - r) / d;
  const abs = Math.abs(r);
  if (abs >= d - abs) q += n < 0 ? -1 : 1;
  return q + 0;
}

/** round(a*b/d), half-up alejado de cero, exacto. */
export function mulDivRound(a: number, b: number, d: number): number {
  assertSafeInt('a', a);
  assertSafeInt('b', b);
  assertDivisor(d);
  const p = a * b;
  if (Number.isSafeInteger(p)) return divRoundHalfUp(p, d);
  return roundDivBig(BigInt(a) * BigInt(b), BigInt(d));
}

/** floor(a*b/d), exacto. */
export function mulDivFloor(a: number, b: number, d: number): number {
  assertSafeInt('a', a);
  assertSafeInt('b', b);
  assertDivisor(d);
  const p = a * b;
  if (Number.isSafeInteger(p)) {
    const r = ((p % d) + d) % d;
    return (p - r) / d + 0;
  }
  const n = BigInt(a) * BigInt(b);
  const bd = BigInt(d);
  return toSafeNumber((n - (((n % bd) + bd) % bd)) / bd);
}

/** Resto de a*b módulo d (>= 0), exacto. a, b >= 0 y d > 0. */
export function mulMod(a: number, b: number, d: number): number {
  const p = a * b;
  if (Number.isSafeInteger(p)) return p % d;
  return Number((((BigInt(a) * BigInt(b)) % BigInt(d)) + BigInt(d)) % BigInt(d));
}

/** Suma enteros comprobando que el total sea un entero seguro. */
export function sumInts(name: string, values: readonly number[]): number {
  let total = 0;
  for (const v of values) total += v;
  assertSafeInt(name, total);
  return total;
}

/** Entero escalado a texto decimal exacto: (-350, 2) -> "-3.50". */
export function toDecimalString(n: number, digits: number): string {
  assertSafeInt('n', n);
  const sign = n < 0 ? '-' : '';
  const abs = String(Math.abs(n));
  if (digits === 0) return sign + abs;
  const padded = abs.padStart(digits + 1, '0');
  return `${sign}${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}
