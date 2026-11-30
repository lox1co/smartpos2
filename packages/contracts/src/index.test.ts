import { expect, it } from 'vitest';
import { HealthSchema } from './index';

it('valida el esquema trivial', () => {
  expect(HealthSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
  expect(HealthSchema.safeParse({ status: 'x' }).success).toBe(false);
});
