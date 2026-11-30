import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { CursorQuerySchema, type Page, pageSchema } from './pagination';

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
  it('el tipo Page<T>', () => {
    expectTypeOf<Page<{ n: number }>>().toEqualTypeOf<{
      items: { n: number }[];
      nextCursor: string | null;
    }>();
  });
});
