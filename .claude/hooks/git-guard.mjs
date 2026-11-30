// PreToolUse(Bash): aplica Git-Flow. exit 2 = bloquea; JSON "ask" = pide confirmación al usuario.
import { readFileSync } from 'node:fs';
import {
  BRANCH_HELP, COMMIT_HELP, COMMIT_RE, MAIN_BRANCHES, PROTECTED, RC_TAG_RE, STABLE_TAG_RE,
  currentBranch, hasCommits, inMerge, isProtected, isValidBranch, requiredBase,
} from '../../scripts/git/policy.mjs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8')); } catch { process.exit(0); }
if (input.tool_name !== 'Bash') process.exit(0);
const cwd = input.cwd || process.cwd();
const cmd = input.tool_input?.command ?? '';
if (!/\bgit\b/.test(cmd)) process.exit(0);

const deny = (m) => { process.stderr.write(`⛔ git-guard: ${m}\n`); process.exit(2); };
const asks = [];
const ask = (m) => asks.push(m);
const unq = (s) => s.replace(/^(["'])(.*)\1$/s, '$2');

if (/--no-verify|\bHUSKY=0\b|core\.hooksPath|filter-branch|filter-repo/.test(cmd))
  deny('prohibido saltar hooks (--no-verify, HUSKY=0, core.hooksPath) o reescribir todo el historial. Corrige la causa del fallo.');

// Solo git-flow-manager modifica el repo. Claude Code envía `agent_type` en el input del hook cuando la llamada
// viene de un subagente; si falta, es la sesión principal (orquestador), que tampoco hace commits.
const GIT_OWNER = 'git-flow-manager';
const isGitOwner = input.agent_type === GIT_OWNER;
const READ_ONLY = new Set([
  'status', 'diff', 'log', 'show', 'fetch', 'describe', 'rev-parse', 'ls-files', 'ls-remote', 'blame', 'config',
  'grep', 'shortlog', 'cat-file', 'reflog', 'for-each-ref', 'show-ref', 'name-rev', 'merge-base', 'rev-list',
  'version', 'help', 'check-ignore', 'whatchanged',
]);
const isReadOnly = (sub, args, positional) => {
  if (READ_ONLY.has(sub) || sub.startsWith('-')) return true; // git --version, git --help
  const listing = args.some((a) => ['-l', '--list', '--contains', '--merged', '--no-merged', '--show-current'].includes(a));
  if (sub === 'branch') return !args.some((a) => /^-[dDmMcCf]$|^--(delete|move|copy|force)$/.test(a)) && (positional.length === 0 || listing);
  if (sub === 'tag') return positional.length === 0 || listing;
  if (sub === 'stash') return ['list', 'show'].includes(positional[0]);
  if (sub === 'remote') return !['add', 'remove', 'rm', 'rename', 'set-url', 'set-head', 'prune'].includes(positional[0]);
  return false;
};

const segments = cmd.split(/&&|\|\||;|\n|\|/);
for (const seg of segments) {
  const m = seg.trim().match(/^(?:\w+=\S+\s+)*git\s+(?:(?:-C|-c)\s+\S+\s+)*([a-z-]+)\s*(.*)$/s);
  if (!m) continue;
  const sub = m[1];
  const args = (m[2].match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map(unq);
  const positional = args.filter((a) => !a.startsWith('-'));
  const has = (...f) => args.some((a) => f.includes(a));
  if (!isGitOwner && !isReadOnly(sub, args, positional))
    deny(`'git ${sub}' modifica el repo y solo lo ejecuta ${GIT_OWNER} (llamada desde: ${input.agent_type ?? 'sesión principal'}). Delega la operación en el agente ${GIT_OWNER}.`);
  const branch = currentBranch(cwd);
  const protectedNow = isProtected(branch);

  switch (sub) {
    case 'commit': {
      if (hasCommits(cwd) && protectedNow && !inMerge(cwd))
        deny(`no se hace commit en '${branch}'. Crea una rama de trabajo con git-flow-manager. ${BRANCH_HELP}`);
      if (args.some((a) => /^-[a-zA-Z]*n[a-zA-Z]*$/.test(a))) deny('commit -n equivale a --no-verify: prohibido.');
      const i = args.findIndex((a) => a === '-m' || a === '--message');
      const msg = i >= 0 ? args[i + 1] : undefined;
      if (msg && !msg.includes('$(') && !COMMIT_RE.test(msg.split('\n')[0]))
        deny(`mensaje de commit inválido: "${msg.split('\n')[0]}". ${COMMIT_HELP}`);
      break;
    }
    case 'push': {
      const force = args.some((a) => a === '--force' || /^-[a-zA-Z]*f[a-zA-Z]*$/.test(a) || /^\+/.test(a));
      const lease = args.some((a) => a.startsWith('--force-with-lease') || a === '--force-if-includes');
      const refspecs = positional.slice(1);
      const targets = refspecs.map((r) => r.split(':').pop().replace('refs/heads/', ''));
      const toProtected = targets.some((t) => PROTECTED.includes(t)) ||
        (refspecs.length === 0 && protectedNow) || (refspecs.includes('HEAD') && protectedNow);
      if (has('--all', '--mirror')) deny('push --all/--mirror prohibido.');
      if (force) deny('push --force prohibido. En una rama propia no publicada usa --force-with-lease.');
      if (lease && toProtected) deny('--force-with-lease no se permite sobre ramas protegidas.');
      if (has('--delete', '-d') && toProtected) deny('no se borran ramas protegidas.');
      if (refspecs.some((r) => r.startsWith(':') && PROTECTED.includes(r.slice(1)))) deny('no se borran ramas protegidas.');
      if (has('--tags') || refspecs.some((r) => /^v\d/.test(r) || r.startsWith('refs/tags'))) ask('push de tags de versión.');
      if (toProtected) ask('push a rama protegida (solo al cerrar feature/release/hotfix). Requiere GITFLOW_PUSH_PROTECTED=1.');
      break;
    }
    case 'merge': {
      if (has('--abort', '--continue', '--quit')) break;
      if (!protectedNow) break;
      const source = positional[positional.length - 1] ?? '';
      if (!has('--no-ff')) deny(`en '${branch}' los merges son siempre con --no-ff (conserva la historia de la rama).`);
      if (has('--squash')) deny('--squash no se permite en ramas protegidas.');
      if (MAIN_BRANCHES.includes(branch)) {
        if (!/^(release|hotfix)\//.test(source)) deny(`main solo recibe release/* o hotfix/* (recibió '${source}').`);
        ask(`merge de '${source}' en ${branch}: cierre de versión, requiere tu aprobación.`);
      } else {
        if (!/^(feature|bugfix|chore|docs|refactor|test|release|hotfix)\//.test(source))
          deny(`develop solo recibe ramas de trabajo, release/* o hotfix/* (recibió '${source}').`);
        ask(`merge de '${source}' en develop.`);
      }
      break;
    }
    case 'rebase':
      if (protectedNow) deny(`no se hace rebase sobre '${branch}'.`);
      if (has('-i', '--interactive')) deny('rebase interactivo no soportado en modo no interactivo.');
      ask('rebase reescribe historial; solo en ramas locales no publicadas.');
      break;
    case 'cherry-pick': case 'revert': case 'am':
      if (hasCommits(cwd) && protectedNow) deny(`'${sub}' no se permite directamente sobre '${branch}'.`);
      break;
    case 'reset':
      if (has('--hard')) protectedNow ? deny(`reset --hard prohibido en '${branch}'.`) : ask('reset --hard descarta cambios.');
      break;
    case 'clean':
      if (args.some((a) => /^-[a-zA-Z]*f/.test(a))) ask('git clean borra archivos sin seguimiento.');
      break;
    case 'update-ref': case 'symbolic-ref':
      deny(`'${sub}' manipula refs directamente: no permitido.`);
      break;
    case 'branch': {
      if (has('-d', '-D', '--delete') && positional.some((p) => PROTECTED.includes(p))) deny('no se borran ramas protegidas.');
      if (has('-m', '-M', '--move', '-f', '--force') && positional.some((p) => PROTECTED.includes(p))) deny('no se renombran/fuerzan ramas protegidas.');
      if (args.every((a) => !a.startsWith('-')) && positional.length >= 1) {
        const name = positional[0];
        if (!isValidBranch(name)) deny(`nombre de rama inválido '${name}'. ${BRANCH_HELP}`);
        if (hasCommits(cwd) && !PROTECTED.includes(name)) {
          const base = (positional[1] ?? branch).replace(/^origin\//, '');
          if (!requiredBase(name).includes(base)) deny(`'${name}' debe nacer de ${requiredBase(name).join(' o ')} (base actual: '${base}').`);
        }
      }
      break;
    }
    case 'checkout': case 'switch': case 'restore': {
      const j = args.findIndex((a) => ['-b', '-B', '-c', '-C'].includes(a));
      if (j >= 0 && args[j + 1]) {
        const name = args[j + 1];
        if (!isValidBranch(name)) deny(`nombre de rama inválido '${name}'. ${BRANCH_HELP}`);
        if (hasCommits(cwd) && !PROTECTED.includes(name)) {
          const sp = args[j + 2] && !args[j + 2].startsWith('-') ? args[j + 2] : null;
          const base = (sp ?? branch).replace(/^origin\//, '');
          if (!requiredBase(name).includes(base)) deny(`'${name}' debe nacer de ${requiredBase(name).join(' o ')} (base actual: '${base}'). Haz 'git switch develop' primero.`);
        }
      } else if ((sub === 'restore' && (positional.includes('.') && !has('--staged'))) || (sub === 'checkout' && has('--') && positional.includes('.'))) {
        ask('esto descarta cambios locales.');
      }
      break;
    }
    case 'tag': {
      if (has('-l', '--list') || positional.length === 0) break;
      if (has('-d', '--delete')) { ask('borrar un tag de versión.'); break; }
      if (has('-f', '--force')) deny('tag --force prohibido.');
      const t = positional[0];
      if (STABLE_TAG_RE.test(t)) {
        if (!MAIN_BRANCHES.includes(branch)) deny(`el tag estable ${t} solo se crea en main tras el merge de release/hotfix.`);
      } else if (RC_TAG_RE.test(t)) {
        if (!branch.startsWith('release/')) deny(`el tag ${t} (rc) solo se crea en una rama release/*.`);
      } else deny(`tag inválido '${t}'. Usa vX.Y.Z o vX.Y.Z-rc.N (SemVer).`);
      ask(`crear el tag de versión ${t}.`);
      break;
    }
    default:
      break;
  }
}

if (asks.length) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'ask',
      permissionDecisionReason: `git-guard: ${asks.join(' ')}`,
    },
  }));
}
process.exit(0);
