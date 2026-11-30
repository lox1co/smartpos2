import { describe, expect, it } from 'vitest';
import {
  BpSchema,
  ClientIdSchema,
  CountrySchema,
  CurrencySchema,
  EpochMsSchema,
  IdSchema,
  LocaleSchema,
  MinorSchema,
  QtyMilliSchema,
  RateBpSchema,
  ReasonTextSchema,
  ReferenceSchema,
  SignedMinorSchema,
  SignedQtyMilliSchema,
  SyncMetaSchema,
  TimezoneSchema,
} from './primitives';

const V7 = '01890a5d-ac96-774b-bcce-b302099a8057';
const V4 = '550e8400-e29b-41d4-a716-446655440000';

describe('ids', () => {
  it('IdSchema acepta uuid', () => {
    expect(IdSchema.safeParse(V4).success).toBe(true);
    expect(IdSchema.safeParse(V7).success).toBe(true);
    expect(IdSchema.safeParse('no-uuid').success).toBe(false);
  });
  it('ClientIdSchema solo uuid v7', () => {
    expect(ClientIdSchema.safeParse(V7).success).toBe(true);
    expect(ClientIdSchema.safeParse(V4).success).toBe(false);
  });
});

describe('importes y cantidades', () => {
  it('MinorSchema: entero >= 0', () => {
    expect(MinorSchema.safeParse(0).success).toBe(true);
    expect(MinorSchema.safeParse(1500).success).toBe(true);
    expect(MinorSchema.safeParse(1.5).success).toBe(false);
    expect(MinorSchema.safeParse(-1).success).toBe(false);
  });
  it('SignedMinorSchema: entero con signo', () => {
    expect(SignedMinorSchema.safeParse(-7).success).toBe(true);
    expect(SignedMinorSchema.safeParse(1.5).success).toBe(false);
  });
  it('QtyMilliSchema: entero positivo', () => {
    expect(QtyMilliSchema.safeParse(250).success).toBe(true);
    expect(QtyMilliSchema.safeParse(0).success).toBe(false);
    expect(QtyMilliSchema.safeParse(0.5).success).toBe(false);
  });
  it('SignedQtyMilliSchema: entero distinto de cero', () => {
    expect(SignedQtyMilliSchema.safeParse(-5).success).toBe(true);
    expect(SignedQtyMilliSchema.safeParse(5).success).toBe(true);
    expect(SignedQtyMilliSchema.safeParse(0).success).toBe(false);
  });
  it('RateBpSchema / BpSchema: 0..10000', () => {
    for (const s of [RateBpSchema, BpSchema]) {
      expect(s.safeParse(0).success).toBe(true);
      expect(s.safeParse(10000).success).toBe(true);
      expect(s.safeParse(10001).success).toBe(false);
      expect(s.safeParse(-1).success).toBe(false);
    }
  });
  it('EpochMsSchema: entero no negativo', () => {
    expect(EpochMsSchema.safeParse(1764374400000).success).toBe(true);
    expect(EpochMsSchema.safeParse(1.5).success).toBe(false);
    expect(EpochMsSchema.safeParse('2026-01-01').success).toBe(false);
  });
});

describe('texto regional', () => {
  it('CurrencySchema / CountrySchema', () => {
    expect(CurrencySchema.safeParse('PEN').success).toBe(true);
    expect(CurrencySchema.safeParse('pen').success).toBe(false);
    expect(CurrencySchema.safeParse('PE').success).toBe(false);
    expect(CountrySchema.safeParse('PE').success).toBe(true);
    expect(CountrySchema.safeParse('PER').success).toBe(false);
  });
  it('LocaleSchema: 2..35 caracteres', () => {
    expect(LocaleSchema.safeParse('es-PE').success).toBe(true);
    expect(LocaleSchema.safeParse('e').success).toBe(false);
    expect(LocaleSchema.safeParse('x'.repeat(36)).success).toBe(false);
  });
  it('TimezoneSchema', () => {
    expect(TimezoneSchema.safeParse('America/Lima').success).toBe(true);
    expect(TimezoneSchema.safeParse('').success).toBe(false);
  });
  it('ReasonTextSchema: trim, 1..200', () => {
    expect(ReasonTextSchema.parse('  roto  ')).toBe('roto');
    expect(ReasonTextSchema.safeParse('   ').success).toBe(false);
    expect(ReasonTextSchema.safeParse('x'.repeat(200)).success).toBe(true);
    expect(ReasonTextSchema.safeParse('x'.repeat(201)).success).toBe(false);
  });
});

describe('ReferenceSchema (D10)', () => {
  it('acepta un n.º de operación que no pasa Luhn', () => {
    expect(ReferenceSchema.safeParse('4111111111111112').success).toBe(true);
    expect(ReferenceSchema.safeParse('123456').success).toBe(true);
    expect(ReferenceSchema.safeParse('OP-2026-0001').success).toBe(true);
  });
  it('rechaza un posible PAN (13-19 dígitos que pasan Luhn)', () => {
    expect(ReferenceSchema.safeParse('4111111111111111').success).toBe(false);
    expect(ReferenceSchema.safeParse('5500005555555559').success).toBe(false);
  });
  it('acepta secuencias cortas aunque pasen Luhn', () => {
    expect(ReferenceSchema.safeParse('79927398713').success).toBe(true);
  });
  it('máximo 64 caracteres', () => {
    expect(ReferenceSchema.safeParse('A'.repeat(64)).success).toBe(true);
    expect(ReferenceSchema.safeParse('A'.repeat(65)).success).toBe(false);
  });
});

describe('SyncMetaSchema', () => {
  it('updatedAt y deletedAt nullable', () => {
    expect(SyncMetaSchema.safeParse({ updatedAt: 1, deletedAt: null }).success).toBe(true);
    expect(SyncMetaSchema.safeParse({ updatedAt: 1, deletedAt: 2 }).success).toBe(true);
    expect(SyncMetaSchema.safeParse({ deletedAt: null }).success).toBe(false);
  });
});
