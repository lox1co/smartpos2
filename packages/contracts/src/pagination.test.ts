import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { CursorQuerySchema, type Page, pageSchema } from './pagination';
import { type PullResponse, pullResponseSchema } from './sync';

describe('CursorQuerySchema', () => {
  it('default limit 500 y cursor opcional', () => {
    expect(CursorQuerySchema.parse({})).toEqual({ limit: 500 });
  });
  it('coerciona limit desde string', () => {
    expect(CursorQuerySchema.parse({ limit: '50', cursor: 'abc' })).toEqual({
      limit: 50,
      cursor: 'abc',
    });
  });
  it('rechaza limit fuera de 1..500', () => {
    expect(CursorQuerySchema.safeParse({ limit: '600' }).success).toBe(false);
    expect(CursorQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(CursorQuerySchema.safeParse({ limit: 1.5 }).success).toBe(false);
  });
  it('cursor máximo 512', () => {
    expect(CursorQuerySchema.safeParse({ cursor: 'x'.repeat(512) }).success).toBe(true);
    expect(CursorQuerySchema.safeParse({ cursor: 'x'.repeat(513) }).success).toBe(false);
  });
});

describe('pageSchema', () => {
  const schema = pageSchema(z.object({ n: z.number() }));
  it('acepta items y nextCursor string o null', () => {
    expect(schema.safeParse({ items: [{ n: 1 }], nextCursor: 'c' }).success).toBe(true);
    expect(schema.safeParse({ items: [], nextCursor: null }).success).toBe(true);
  });
  it('rechaza items inválidos o nextCursor ausente', () => {
    expect(schema.safeParse({ items: [{ n: 'x' }], nextCursor: null }).success).toBe(false);
    expect(schema.safeParse({ items: [] }).success).toBe(false);
  });
  it('PullResponse<T> = Page<T> & { serverTime: number } (solo lo comprueba tsc)', () => {
    type Row = { n: number };
    expectTypeOf<PullResponse<Row>>().toEqualTypeOf<Page<Row> & { serverTime: number }>();
    expectTypeOf<PullResponse<Row>>().toExtend<Page<Row>>();
    const schema = pullResponseSchema(z.object({ n: z.number() }));
    expectTypeOf<z.infer<typeof schema>>().toExtend<Page<Row>>();
    expect(schema.safeParse({ items: [{ n: 1 }], nextCursor: null, serverTime: 1 }).success).toBe(
      true,
    );
  });
  it('pullResponseSchema extiende pageSchema: mismas claves de página + serverTime', () => {
    const page = pageSchema(z.object({ n: z.number() }));
    const pull = pullResponseSchema(z.object({ n: z.number() }));
    expect(Object.keys(pull.shape).sort()).toEqual(
      [...Object.keys(page.shape), 'serverTime'].sort(),
    );
  });
  it('el tipo Page<T>', () => {
    expectTypeOf<Page<{ n: number }>>().toEqualTypeOf<{
      items: { n: number }[];
      nextCursor: string | null;
    }>();
  });
});
