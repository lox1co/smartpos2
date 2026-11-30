import { describe, expect, it } from 'vitest';
import { GetHealth } from '../application/get-health';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('delega en el caso de uso', () => {
    expect(new HealthController(new GetHealth()).check()).toEqual({ status: 'ok' });
  });
});
