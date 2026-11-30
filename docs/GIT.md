# Git-Flow, versiones y hooks

Detalle operativo en `.claude/skills/git-flow`, `conventional-commits`, `release`, `hotfix`, `commit`. Agente dueño: `git-flow-manager`.

## Diagrama
```
main      ●────────────────●──────────────●   (tags v1.0.0, v1.0.1, v1.1.0)
           \              / ↑ merge        ↑
hotfix      \            /  └── hotfix/1.0.1
develop      ●──●────●──●────●──●────●──●────  (integración)
              \ ↗ ↗      \  ↗  release/1.1.0 → main + develop
feature/*      ●─●  ●─●─●
```

## Tres capas de protección
1. **Claude Code hooks** (`.claude/hooks`, registrados en `.claude/settings.json`): `git-guard` (Bash), `branch-guard` (Edit/Write), `session-start` (contexto), `post-format` (Biome). Se aplican también a los subagentes.
2. **Git hooks (Husky)** (`.husky/`): `pre-commit` (rama + lint-staged), `commit-msg` (commitlint), `pre-merge-commit` (qué se puede fusionar), `pre-push` (rama válida, sin push directo a protegidas, typecheck + tests).
3. **Servidor**: configura en GitHub/GitLab la protección de `main` y `develop` (PR obligatorio, checks de CI, sin force-push, sin borrado). Los hooks locales no sustituyen esto.

## Qué hace cada hook de Claude
| Hook | Bloquea (exit 2) | Pide confirmación |
|---|---|---|
| git-guard | cualquier git que modifique el repo fuera del agente `git-flow-manager` (usa `agent_type` del input del hook; la sesión principal y los demás agentes solo leen: status, diff, log…) · commit en main/develop · `--no-verify`/`HUSKY=0` · force push · mensaje no convencional · rama con nombre inválido o base incorrecta · merge sin `--no-ff` · tag fuera de lugar · borrar/renombrar ramas protegidas | push a protegidas · merge a main/develop · tags · rebase · `reset --hard` · `clean` |
| branch-guard | editar archivos en main/master/develop (salvo repo sin commits o resolviendo un merge) | — |

Prueba de los hooks (repo temporal, 39 casos): `node scripts/git/selftest.mjs`.

## GitHub Actions (`.github/`)
- `ci.yml`: nombre de rama + commitlint del PR, lint/arch/typecheck/tests, e2e del backend con PostgreSQL, autopruebas del generador de datos y de los hooks.
- `build.yml`: con tag `vX.Y.Z-rc.N` → EAS `preview`; `vX.Y.Z` → EAS `production` + imagen Docker (GHCR) + GitHub Release. Verifica que el tag coincida con las versiones del repo. Requiere el secreto `EXPO_TOKEN`.
- `issues.yml`: etiquetas automáticas (tipo, área, rendimiento, UX) y sugerencia de rama Git-Flow al marcar `status:ready`; `stale.yml`: limpieza semanal; plantillas de issue en `.github/ISSUE_TEMPLATE/`; `dependabot.yml` (Expo/React Native se actualizan con `npx expo install --fix`).

## Instalación (Fase 0)
```bash
pnpm add -Dw husky @commitlint/cli @commitlint/config-conventional lint-staged @biomejs/biome dependency-cruiser
# package.json raíz: "scripts": { "prepare": "husky", "arch": "depcruise apps packages --config .dependency-cruiser.cjs" }
pnpm install     # activa los hooks de Husky
```
Requiere **Node 26 LTS** (`.nvmrc`; los hooks son `.mjs`), pnpm instalado aparte (Node 26 ya no trae corepack) y `git` ≥ 2.30.

## Bootstrap del repositorio (lo hace git-flow-manager)
```bash
git init -b main
git add . && git commit -m "chore(repo): commit inicial con kit de Claude Code"
git branch develop
git switch develop && git switch -c chore/repo-setup
```

## Variables de entorno
`GITFLOW_PUSH_PROTECTED=1`: la usa git-flow-manager SOLO al empujar main/develop tras tu aprobación (cierre de feature/release/hotfix).
