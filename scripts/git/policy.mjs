// Política Git-Flow compartida por los hooks de Claude Code (.claude/hooks) y los hooks de Git (.husky).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const PROTECTED = ['main', 'master', 'develop'];
export const MAIN_BRANCHES = ['main', 'master'];
export const WORK_PREFIXES = ['feature', 'bugfix', 'chore', 'docs', 'refactor', 'test'];

const WORK_RE = new RegExp(`^(${WORK_PREFIXES.join('|')})/[a-z0-9][a-z0-9-]*$`);
const RELEASE_RE = /^release\/\d+\.\d+\.\d+$/;
const HOTFIX_RE = /^hotfix\/\d+\.\d+\.\d+$/;

export const BRANCH_HELP =
  'Ramas válidas: main, develop, feature|bugfix|chore|docs|refactor|test/<kebab-case> (desde develop), release/X.Y.Z (desde develop), hotfix/X.Y.Z (desde main).';

export const isProtected = (b) => PROTECTED.includes(b);
export const isValidBranch = (b) =>
  PROTECTED.includes(b) || WORK_RE.test(b) || RELEASE_RE.test(b) || HOTFIX_RE.test(b);

/** Ramas desde las que puede nacer una rama nueva. */
export const requiredBase = (name) => (HOTFIX_RE.test(name) ? MAIN_BRANCHES : ['develop']);

export const COMMIT_TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
export const COMMIT_RE = new RegExp(`^(${COMMIT_TYPES.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.{0,71}$`);
export const COMMIT_HELP =
  'Formato: <tipo>(<scope>): <descripción en minúscula, ≤72 car.>  Tipos: ' + COMMIT_TYPES.join(', ');

export const STABLE_TAG_RE = /^v\d+\.\d+\.\d+$/;
export const RC_TAG_RE = /^v\d+\.\d+\.\d+-rc\.\d+$/;

export function git(cwd, ...args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
}
export const isRepo = (cwd) => git(cwd, 'rev-parse', '--is-inside-work-tree') === 'true';
export const hasCommits = (cwd) => git(cwd, 'rev-parse', '--verify', 'HEAD') !== null;
export const currentBranch = (cwd) =>
  git(cwd, 'branch', '--show-current') || git(cwd, 'symbolic-ref', '--short', 'HEAD') || '';

export function gitDir(cwd) {
  const d = git(cwd, 'rev-parse', '--git-dir');
  return d ? resolve(cwd, d) : null;
}
export function inMerge(cwd) {
  const d = gitDir(cwd);
  return !!d && existsSync(join(d, 'MERGE_HEAD'));
}
export function mergeMessage(cwd) {
  const d = gitDir(cwd);
  const f = d && join(d, 'MERGE_MSG');
  return f && existsSync(f) ? readFileSync(f, 'utf8') : '';
}
