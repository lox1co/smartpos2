import { expect, it } from 'vitest';
import { CORE_VERSION } from './index';

it('exporta la versión', () => {
  expect(CORE_VERSION).toBe('0.0.0');
});
