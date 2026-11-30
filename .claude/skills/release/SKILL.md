---
name: release
description: Prepara y cierra una versión de la app con Git-Flow (rama release, versionado, changelog, tags, merge a main y develop). Invócalo con /release <X.Y.Z>.
disable-model-invocation: true
---
Versión objetivo: `$ARGUMENTS` (si está vacía, propón la siguiente según los commits desde el último tag y pide confirmación).
Delega TODO en el agente `git-flow-manager`; el resto de agentes solo ejecutan lo que él pida.

1. Precondiciones: árbol limpio, `develop` al día, `qa-verifier` en APPROVE sobre develop.
2. `git switch develop` → `git switch -c release/X.Y.Z`.
3. Bump de versión en `package.json` raíz, `apps/mobile/app.json` (`expo.version`) y `apps/backend/package.json` → commit `chore(release): version X.Y.Z`.
4. Genera/actualiza `CHANGELOG.md` desde `git log <último-tag>..HEAD` → commit `docs(release): changelog X.Y.Z`.
5. Invoca `qa-verifier` y `security-reviewer` + `data-integrity-guardian`. Solo fixes en esta rama (`fix(...)`).
6. Tag de prueba `vX.Y.Z-rc.N` en la rama release → build de prueba (EAS preview). Espera la validación del usuario.
7. Con aprobación explícita: `git switch main` → `git merge --no-ff release/X.Y.Z` → `git tag vX.Y.Z`.
8. `git switch develop` → `git merge --no-ff release/X.Y.Z` (back-merge).
9. Con aprobación: `GITFLOW_PUSH_PROTECTED=1 git push origin main develop` y `git push origin vX.Y.Z`. Borra `release/X.Y.Z`.
10. Informa: versión, tags, commits incluidos y siguientes pasos (build de producción EAS, Play Console).
