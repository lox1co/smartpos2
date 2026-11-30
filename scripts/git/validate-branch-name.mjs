// CI: valida el nombre de la rama del PR. Uso: BRANCH=<nombre> node scripts/git/validate-branch-name.mjs
import { BRANCH_HELP, isValidBranch } from './policy.mjs';

const b = process.env.BRANCH ?? '';
if (!b) { console.error('Falta BRANCH'); process.exit(1); }
if (b.startsWith('dependabot/')) process.exit(0);
if (!isValidBranch(b)) { console.error(`Nombre de rama inválido: '${b}'. ${BRANCH_HELP}`); process.exit(1); }
console.log(`Rama válida: ${b}`);
