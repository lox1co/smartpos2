// SessionStart: inyecta el estado Git al contexto de Claude.
import { readFileSync } from 'node:fs';
import { PROTECTED, currentBranch, git, hasCommits, isRepo } from '../../scripts/git/policy.mjs';

let cwd = process.cwd();
try { cwd = JSON.parse(readFileSync(0, 'utf8')).cwd || cwd; } catch {}

if (!isRepo(cwd)) {
  console.log('[git] Este directorio NO es un repositorio. Pide a git-flow-manager que lo inicialice (main + develop, commit inicial) antes de escribir código.');
  process.exit(0);
}
if (!hasCommits(cwd)) {
  console.log('[git] Repo sin commits: bootstrap pendiente. git-flow-manager debe crear el commit inicial en main, la rama develop y luego una rama feature/chore.');
  process.exit(0);
}
const branch = currentBranch(cwd);
const lines = [
  `[git] Rama actual: ${branch}${PROTECTED.includes(branch) ? '  ⚠ PROTEGIDA: no edites ni hagas commit aquí; crea una rama con git-flow-manager.' : ''}`,
  `[git] Último tag: ${git(cwd, 'describe', '--tags', '--abbrev=0') ?? '(ninguno)'}`,
  `[git] Cambios sin commit: ${(git(cwd, 'status', '--short') || '').split('\n').filter(Boolean).length}`,
  `[git] Últimos commits:\n${git(cwd, 'log', '--oneline', '-5') ?? ''}`,
  '[git] Flujo: feature/* desde develop → PR/merge --no-ff a develop → release/X.Y.Z → main + tag vX.Y.Z → back-merge a develop. Commits convencionales.',
];
console.log(lines.join('\n'));
process.exit(0);
