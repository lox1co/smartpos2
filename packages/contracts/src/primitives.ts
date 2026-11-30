import { z } from 'zod';

/** Identificador UUID (cualquier versión): entidades del servidor y del cliente. */
export const IdSchema = z.uuid();
export type Id = z.infer<typeof IdSchema>;

/** UUID v7 generado en el cliente (ventas, devoluciones, eventos). */
export const ClientIdSchema = z.uuid({ version: 'v7' });
export type ClientId = z.infer<typeof ClientIdSchema>;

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

/** Motivo / nota libre obligatoria (1..200, recortada). */
export const ReasonTextSchema = z.string().trim().min(1).max(200);

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = (digits.charCodeAt(i) - 48) as number;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Heurística de PAN: secuencia de 13..19 dígitos (con espacios o guiones) que pasa Luhn. */
export function looksLikePan(value: string): boolean {
  const stripped = value.replace(/[\s-]/g, '');
  const runs = stripped.match(/\d{13,19}/g) ?? [];
  return runs.some(passesLuhn);
}

/** Referencia de operación de un pago (D10): máx. 64 y nunca un posible PAN. */
export const ReferenceSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((v) => !looksLikePan(v), 'La referencia parece un número de tarjeta');

/** Metadatos de sincronización de entidades sincronizadas por pull. */
export const SyncMetaSchema = z.object({
  updatedAt: EpochMsSchema,
  deletedAt: EpochMsSchema.nullable(),
});
export type SyncMeta = z.infer<typeof SyncMetaSchema>;
