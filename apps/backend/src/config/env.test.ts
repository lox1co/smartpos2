import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

describe('loadEnv', () => {
  it('aplica valores por defecto', () => {
    expect(loadEnv({})).toMatchObject({ NODE_ENV: 'development', PORT: 3000, HOST: '0.0.0.0' });
  });
  it('rechaza un puerto inválido', () => {
    expect(() => loadEnv({ PORT: 'abc' })).toThrow(/Configuración de entorno inválida/);
  });
});
