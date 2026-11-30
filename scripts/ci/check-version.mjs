// CI: el tag vX.Y.Z(-rc.N) debe coincidir con la versión de package.json, app.json y backend.
// Uso: node scripts/ci/check-version.mjs v1.2.0
import { existsSync, readFileSync } from 'node:fs';

const tag = (process.argv[2] ?? '').replace(/^refs\/tags\//, '');
const m = tag.match(/^v(\d+\.\d+\.\d+)(?:-rc\.\d+)?$/);
if (!m) { console.error(`Tag inválido: '${tag}' (esperado vX.Y.Z o vX.Y.Z-rc.N)`); process.exit(1); }
const want = m[1];
const checks = [['package.json', (j) => j.version], ['apps/mobile/app.json', (j) => j.expo?.version], ['apps/backend/package.json', (j) => j.version]];
let bad = 0;
for (const [f, get] of checks) {
  if (!existsSync(f)) continue;
  const got = get(JSON.parse(readFileSync(f, 'utf8')));
  const ok = got === want; if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${f}: ${got} (esperado ${want})`);
}
process.exit(bad ? 1 : 0);
