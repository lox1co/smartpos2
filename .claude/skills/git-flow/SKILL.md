---
name: git-flow
description: Flujo Git-Flow del proyecto — ramas, nombres, base de cada rama, merges, releases, hotfixes, tags y versionado SemVer de la app (móvil + backend). Úsalo en cualquier operación de ramas o versiones.
---
# Git-Flow

## Ramas
| Rama | Nace de | Se fusiona en | Notas |
|---|---|---|---|
| `main` | — | — | Producción. Solo merges de release/hotfix. Cada merge = tag `vX.Y.Z` |
| `develop` | main | — | Integración. Solo merges `--no-ff` |
| `feature/<kebab>` (+ `bugfix|chore|docs|refactor|test`) | develop | develop | Un tema por rama. Corta vida |
| `release/X.Y.Z` | develop | main **y** develop | Solo estabilización: bump de versión, changelog, fixes |
| `hotfix/X.Y.Z` | main | main **y** develop | Urgencias en producción |

Nombres: `feature/sync-outbox`, `bugfix/igv-redondeo`, `release/1.2.0`, `hotfix/1.2.1`. Minúsculas y guiones.
Los hooks (`.claude/hooks/git-guard.mjs`, `.husky/*`) hacen cumplir esto; no los evadas.

## Ciclo de una tarea
1. `git switch develop && git pull --ff-only` → `git switch -c feature/<tema>`
2. Commits atómicos convencionales (skill `conventional-commits`). Orden por capa: contracts → core → db → backend → mobile → ui → docs.
3. `pnpm typecheck && pnpm lint && pnpm test` en verde → push → PR a develop (o merge `--no-ff` local con aprobación).
4. Borrar la rama fusionada.

## Versionado (SemVer, una versión para toda la app)
- Fuente de verdad: `version` del `package.json` raíz. Se refleja en `apps/mobile/app.json` (`expo.version`) y `apps/backend/package.json`.
- Antes de producción: `0.x.y`. Primera versión estable: `1.0.0`.
- Incremento según commits desde el último tag: `BREAKING CHANGE`/`!` → major · `feat` → minor · `fix`/`perf` → patch (en 0.x: breaking → minor).
- `versionCode` de Android: lo autoincrementa EAS (remoto); no se edita a mano. Verifica `eas.json` en la Fase 0.
- Pre-releases en la rama release: tags `vX.Y.Z-rc.N` (builds de prueba EAS/Play interno).
- Estable: tag `vX.Y.Z` en main → build de producción. EAS Update (OTA) solo para cambios JS compatibles con el `runtimeVersion`.
- Changelog: `CHANGELOG.md` formato Keep a Changelog, generado desde `git log <último-tag>..HEAD` agrupado por tipo (Added=feat, Fixed=fix, Changed=refactor/perf, Security).

## Release (resumen; ver skill `release`)
`release/X.Y.Z` desde develop → bump + changelog → qa → rc tags → merge `--no-ff` a main (aprobación) → tag `vX.Y.Z` → back-merge a develop → push (aprobación) → borrar release.

## Hotfix (resumen; ver skill `hotfix`)
`hotfix/X.Y.Z` desde main → fix + test + bump patch → qa → merge a main (aprobación) + tag → merge a develop (o a la release abierta) → borrar.

## Recuperación
- Commit en la rama equivocada: `git switch -c <rama-correcta>` (mantiene los commits) y vuelve la rama protegida a su estado con aprobación del usuario; nunca `reset --hard` en protegidas.
- Conflictos: resuelve en la rama de trabajo (merge `develop` en ella), no en develop/main.
