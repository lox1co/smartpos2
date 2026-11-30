// node scripts/git/selftest.mjs  → prueba los hooks de Claude Code en un repo temporal.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execSync, spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '../..');
const repo = mkdtempSync(join(tmpdir(), 'gitflow-'));
const sh = (c) => execSync(c, { cwd: repo, stdio: 'ignore' });
sh('git init -q -b main && git config user.email t@t && git config user.name t');

const run = (hook, tool_name, tool_input, agent_type) => {
  const payload = { tool_name, tool_input, cwd: repo, ...(agent_type ? { agent_type, agent_id: 'test' } : {}) };
  const r = spawnSync('node', [join(root, '.claude/hooks', hook)], { input: JSON.stringify(payload), encoding: 'utf8' });
  return r.status === 2 ? 'deny' : r.stdout.includes('"ask"') ? 'ask' : 'allow';
};
// Por defecto las pruebas simulan al agente git-flow-manager (único autorizado a modificar el repo).
const bash = (command, agent = 'git-flow-manager') => run('git-guard.mjs', 'Bash', { command }, agent);
const edit = () => run('branch-guard.mjs', 'Edit', { file_path: 'x.ts' });

let fails = 0;
const t = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log(`${ok ? '✓' : '✗'} ${name} → ${got}${ok ? '' : ` (esperado ${want})`}`); };

// Bootstrap (sin commits)
t('edit sin commits', edit(), 'allow');
t('commit inicial en main', bash('git commit -m "chore(repo): commit inicial"'), 'allow');
sh('git commit --allow-empty -q -m "chore(repo): commit inicial" && git branch develop');

// En main
t('edit en main', edit(), 'deny');
t('commit en main', bash('git commit -m "feat(sync): x"'), 'deny');
t('push origin main', bash('git push origin main'), 'ask');
t('push --force', bash('git push --force origin feature/x'), 'deny');
t('--no-verify', bash('git commit --no-verify -m "feat(sync): x"'), 'deny');
t('HUSKY=0', bash('HUSKY=0 git commit -m "feat(sync): x"'), 'deny');
t('borrar develop', bash('git branch -D develop'), 'deny');
t('rama desde main (feature)', bash('git switch -c feature/sync-outbox'), 'deny');
t('hotfix desde main', bash('git switch -c hotfix/1.0.1'), 'allow');
t('nombre inválido', bash('git switch -c miRama'), 'deny');
t('reset --hard en main', bash('git reset --hard HEAD~1'), 'deny');
t('tag estable en main', bash('git tag v1.0.0'), 'ask');
t('tag inválido', bash('git tag 1.0'), 'deny');

// En develop
sh('git switch -q develop');
t('feature desde develop', bash('git switch -c feature/sync-outbox'), 'allow');
t('edit en develop', edit(), 'deny');
t('merge sin --no-ff en develop', bash('git merge feature/sync-outbox'), 'deny');
t('merge --no-ff feature en develop', bash('git merge --no-ff feature/sync-outbox'), 'ask');
t('merge de rama rara en develop', bash('git merge --no-ff foo'), 'deny');
t('tag estable en develop', bash('git tag v1.0.0'), 'deny');

// En feature
sh('git switch -q -c feature/demo');
t('edit en feature', edit(), 'allow');
t('commit válido', bash('git commit -m "feat(sync): agrega cola outbox"'), 'allow');
t('commit inválido', bash('git commit -m "wip cosas"'), 'deny');
t('commit con heredoc', bash('git commit -m "$(cat <<\'EOF\'\nfeat(sync): x\nEOF\n)"'), 'allow');
t('push feature', bash('git push -u origin feature/demo'), 'allow');
t('compuesto: add && commit malo', bash('git add . && git commit -m "arreglos"'), 'deny');
t('comando no-git', bash('pnpm test'), 'allow');

// Solo git-flow-manager modifica el repo
t('commit desde la sesión principal', bash('git commit -m "feat(sync): x"', null), 'deny');
t('commit desde ui-engineer', bash('git commit -m "feat(ui): x"', 'ui-engineer'), 'deny');
t('add desde backend-engineer', bash('git add apps/backend', 'backend-engineer'), 'deny');
t('crear rama desde la sesión principal', bash('git switch -c feature/otra', null), 'deny');
t('status desde la sesión principal', bash('git status --short', null), 'allow');
t('diff desde solid-reviewer', bash('git diff develop...HEAD', 'solid-reviewer'), 'allow');
t('listar ramas desde la sesión principal', bash('git branch -a', null), 'allow');
t('log desde qa-verifier', bash('git log --oneline -5', 'qa-verifier'), 'allow');
t('git --version desde la sesión principal', bash('git --version', null), 'allow');

sh('git switch -q develop && git switch -q -c release/1.0.0');
t('tag rc en release', bash('git tag v1.0.0-rc.1'), 'ask');
t('tag estable en release', bash('git tag v1.0.0'), 'deny');

console.log(fails ? `\n${fails} fallo(s)` : '\nTodo OK');
process.exit(fails ? 1 : 0);
