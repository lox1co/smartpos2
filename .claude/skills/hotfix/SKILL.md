---
name: hotfix
description: Corrige un error urgente en producción con Git-Flow (rama hotfix desde main, bump de parche, tag, merge a main y develop). Invócalo con /hotfix <descripción>.
disable-model-invocation: true
---
Problema: `$ARGUMENTS`. Delega las operaciones git en `git-flow-manager`.

1. Determina la versión de parche: último tag estable `vX.Y.Z` → `X.Y.(Z+1)`; confirma con el usuario.
2. `git switch main && git pull --ff-only` → `git switch -c hotfix/X.Y.Z`.
3. Reproduce el bug con un test que falle (`test-engineer`), corrige lo mínimo (`backend-engineer`/`ui-engineer`), commits `fix(scope): …`.
4. Bump de versión (mismos 3 archivos) → `chore(release): version X.Y.Z`; entrada en `CHANGELOG.md`.
5. `qa-verifier` + `data-integrity-guardian` (+ `security-reviewer` si toca auth/datos) en APPROVE.
6. Con aprobación: merge `--no-ff` a main → tag `vX.Y.Z` → merge `--no-ff` a `develop` (si hay `release/*` abierta, a esa rama en lugar de develop).
7. Con aprobación: push de main/develop y del tag; borra `hotfix/X.Y.Z`. Publica build de producción / EAS Update si el cambio es solo JS.
