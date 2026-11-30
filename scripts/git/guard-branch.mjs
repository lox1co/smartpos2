// Usado por .husky/pre-commit (modo "commit") y .husky/pre-merge-commit (modo "merge").
import {
  MAIN_BRANCHES, currentBranch, hasCommits, inMerge, isProtected, mergeMessage,
} from './policy.mjs';

const mode = process.argv[2] ?? 'commit';
const cwd = process.cwd();
const branch = currentBranch(cwd);
const fail = (m) => { console.error(`⛔ ${m}`); process.exit(1); };

if (mode === 'commit') {
  if (hasCommits(cwd) && isProtected(branch) && !inMerge(cwd))
    fail(`Commit directo en '${branch}' no permitido. Trabaja en feature/*, bugfix/*, release/X.Y.Z o hotfix/X.Y.Z.`);
}
if (mode === 'merge') {
  const msg = mergeMessage(cwd);
  if (MAIN_BRANCHES.includes(branch) && !/Merge branch '(release|hotfix)\//.test(msg))
    fail(`Solo release/* o hotfix/* pueden fusionarse en ${branch}.`);
  if (branch === 'develop' && !/Merge branch '(feature|bugfix|chore|docs|refactor|test|release|hotfix)\//.test(msg))
    fail('develop solo recibe ramas feature/bugfix/chore/docs/refactor/test, release/* o hotfix/*.');
}
