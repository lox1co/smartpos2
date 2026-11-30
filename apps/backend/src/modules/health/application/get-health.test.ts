import { HealthSchema } from '@smartpos/contracts';
import { describe, expect, it } from 'vitest';
import { GetHealth } from './get-health';

describe('GetHealth', () => {
  it('devuelve un Health válido', () => {
    expect(HealthSchema.parse(new GetHealth().execute())).toEqual({ status: 'ok' });
  });
});
