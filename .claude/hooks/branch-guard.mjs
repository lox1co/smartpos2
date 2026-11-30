// PreToolUse(Edit|Write|MultiEdit|NotebookEdit): no se edita código en main/master/develop.
import { readFileSync } from 'node:fs';
import { BRANCH_HELP, currentBranch, hasCommits, inMerge, isProtected, isRepo } from '../../scripts/git/policy.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { process.exit(0); }
const cwd = input.cwd || process.cwd();

if (!isRepo(cwd) || !hasCommits(cwd)) process.exit(0);   // bootstrap: aún no hay historia
if (inMerge(cwd)) process.exit(0);                       // resolviendo conflictos de un merge
const branch = currentBranch(cwd);
if (isProtected(branch)) {
  process.stderr.write(
    `⛔ branch-guard: '${branch}' es una rama protegida; no se editan archivos aquí.\n` +
    `Pide al agente git-flow-manager que cree una rama (p. ej. feature/<tema>) desde develop y vuelve a intentarlo.\n${BRANCH_HELP}\n`,
  );
  process.exit(2);
}
process.exit(0);
