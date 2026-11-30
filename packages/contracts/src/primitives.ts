import { z } from 'zod';

/** Identificador UUID (cualquier versión): entidades del servidor y referencias. */
export const IdSchema = z.uuid();
export type Id = z.infer<typeof IdSchema>;

/** UUID v7 generado en el cliente (ventas, devoluciones, eventos y demás entidades creadas offline). */
export const ClientIdSchema = z.uuid({ version: 'v7' });
export type ClientId = z.infer<typeof ClientIdSchema>;

/** Versión de `@smartpos/core` en el snapshot de la venta (semver). */
export const CoreVersionSchema = z
  .string()
  .regex(/^\d{1,4}\.\d{1,4}\.\d{1,6}(-[0-9A-Za-z.-]{1,32})?$/);

/** Dinero en unidades menores, >= 0. */
export const MinorSchema = z.int().nonnegative();
/** Dinero en unidades menores, estrictamente positivo. */
export const PositiveMinorSchema = z.int().positive();
/** Dinero en unidades menores, con signo (ajustes, diferencias). */
export const SignedMinorSchema = z.int();

/** Cantidad en milésimas, > 0. */
export const QtyMilliSchema = z.int().positive();
/** Cantidad en milésimas con signo y distinta de cero (movimientos). */
export const SignedQtyMilliSchema = z.int().refine((n) => n !== 0, 'La cantidad no puede ser 0');
/** Cantidad en milésimas, >= 0 (stock mínimo, conteos). */
export const NonNegQtyMilliSchema = z.int().nonnegative();

/** Puntos básicos 0..10000 (1800 = 18 %). */
export const BpSchema = z.int().min(0).max(10000);
export const RateBpSchema = BpSchema;

/** Fecha en el cable: epoch en milisegundos. */
export const EpochMsSchema = z.int().nonnegative();

export const CurrencySchema = z.string().regex(/^[A-Z]{3}$/);
export const CountrySchema = z.string().regex(/^[A-Z]{2}$/);
export const LocaleSchema = z.string().min(2).max(35);
export const TimezoneSchema = z.string().min(1).max(64);

const CONTROL = /\p{Cc}/u;
const CONTROL_EXCEPT_NEWLINE = /(?!\n)\p{Cc}/u;

/**
 * Texto plano: recortado, con longitud acotada y sin caracteres de control (NUL, ESC, tabuladores…),
 * que podrían inyectar secuencias ESC/POS o ANSI. Solo `multiline` admite saltos de línea.
 */
export function plainText(min: number, max: number, opts?: { multiline?: boolean }) {
  const forbidden = opts?.multiline ? CONTROL_EXCEPT_NEWLINE : CONTROL;
  return z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((v) => !forbidden.test(v), 'No se admiten caracteres de control');
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

const NON_ASCII_DIGIT = /(?![0-9])\p{Nd}/u;
const FORMAT_CHARS = /\p{Cf}/gu;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

/** Grupos de dígitos ASCII separados por tramos de hasta 3 caracteres que no son letra ni número. */
function digitGroups(text: string): string[] {
  const groups: string[] = [];
  let current = '';
  let prevEnd = -1;
  for (const m of text.matchAll(/[0-9]+/g)) {
    const gap = text.slice(prevEnd, m.index);
    const joins = current !== '' && gap.length <= 3 && !LETTER_OR_NUMBER.test(gap);
    if (!joins && current !== '') groups.push(current);
    current = (joins ? current : '') + m[0];
    prevEnd = m.index + m[0].length;
  }
  if (current !== '') groups.push(current);
  return groups;
}

/**
 * Heurística de PAN (privada): normaliza (NFKC), quita caracteres de formato, rechaza dígitos
 * no ASCII y prueba Luhn en prefijos y sufijos de 13..19 dígitos de cada grupo de dígitos.
 */
function looksLikePan(value: string): boolean {
  const text = value.normalize('NFKC').replace(FORMAT_CHARS, '');
  if (NON_ASCII_DIGIT.test(text)) return true;
  return digitGroups(text).some((digits) => {
    const max = Math.min(19, digits.length);
    for (let len = 13; len <= max; len++) {
      if (passesLuhn(digits.slice(0, len)) || passesLuhn(digits.slice(digits.length - len))) {
        return true;
      }
    }
    return false;
  });
}

const noPan = (v: string) => !looksLikePan(v);
const PAN_MESSAGE = 'El texto parece un número de tarjeta';

/** Motivo / nota libre obligatoria (1..200, texto plano, sin posibles PAN). */
export const ReasonTextSchema = plainText(1, 200).refine(noPan, PAN_MESSAGE);

/** Referencia de operación de un pago (D10): máx. 64 y nunca un posible PAN. */
export const ReferenceSchema = plainText(1, 64).refine(noPan, PAN_MESSAGE);

/** Metadatos de sincronización de entidades sincronizadas por pull. */
export const SyncMetaSchema = z.object({
  updatedAt: EpochMsSchema,
  deletedAt: EpochMsSchema.nullable(),
});
export type SyncMeta = z.infer<typeof SyncMetaSchema>;
