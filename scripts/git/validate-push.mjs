// Usado por .husky/pre-push. Lee de stdin: <local_ref> <local_sha> <remote_ref> <remote_sha>
import { readFileSync } from 'node:fs';
import { BRANCH_HELP, isProtected, isValidBranch } from './policy.mjs';

const lines = readFileSync(0, 'utf8').split('\n').filter(Boolean);
for (const l of lines) {
  const [, , remoteRef] = l.split(' ');
  if (!remoteRef?.startsWith('refs/heads/')) continue;        // tags: se validan en Claude/CI
  const name = remoteRef.replace('refs/heads/', '');
  if (isProtected(name) && process.env.GITFLOW_PUSH_PROTECTED !== '1') {
    console.error(`⛔ Push directo a '${name}' no permitido. Usa un PR o cierra release/hotfix con git-flow-manager (GITFLOW_PUSH_PROTECTED=1 tras aprobación).`);
    process.exit(1);
  }
  if (!isValidBranch(name)) {
    console.error(`⛔ Nombre de rama inválido '${name}'. ${BRANCH_HELP}`);
    process.exit(1);
  }
}
