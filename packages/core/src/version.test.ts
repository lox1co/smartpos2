import { expect, it } from 'vitest';
import pkg from '../package.json';
import { CORE_VERSION } from './version';

it('CORE_VERSION coincide con la versión de package.json', () => {
  expect(CORE_VERSION).toBe(pkg.version);
});
