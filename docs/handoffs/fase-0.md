# Fase 0 — Cimientos del repo (handoff)

Pipeline reducido (`.claude/rules/orchestration.md`). Rama de trabajo: `chore/repo-setup` (desde `develop`).

## Objetivo / Listo cuando
`pnpm typecheck && pnpm lint && pnpm arch && pnpm test` pasan, CI en verde y la app abre en un emulador Android (`Medium_Phone_API_37.0`).

## Decisiones del usuario (2026-11-29)
- Repo `github.com/lox1co/smartpos2` **público** → se activa protección de `main` y `develop` (PR obligatorio, checks de CI, sin force-push ni borrado).
- **EAS / `build.yml` / `EXPO_TOKEN`: pendientes.** No ejecutar `eas init` ni configurar el secreto; copiar `templates/eas.json` sí. No bloquea el cierre de la Fase 0.
- Autoría git: la configuración global existente (`user.name` = Loxico). No reescribir.
- `.gitattributes` con `* text=auto eol=lf` incluido en el commit inicial (Windows).
- Docker disponible: `docker compose up -d` levanta PostgreSQL 16 en la Fase 0; el smoke test del backend puede comprobar la conexión.
- `core`/`contracts` siguen en TS directo; el backend se compila con un bundler (tsup/esbuild) que los incluye (también para el Dockerfile).
- Cierre: push de la rama y **PR a `develop` con `gh`**.

## Entorno verificado
Node 26.13.0 · pnpm 12.23.0 · git 2.56 · gh 2.106 (lox1co) · Docker 29.9.3 · JDK 17 · Android SDK + AVD `Medium_Phone_API_37.0`.
Expo SDK estable más nuevo: **58** (`expo@58.1.0`, RN 0.88, React 19.3.0, compileSdk 37 / targetSdk 36). SDK 59 solo canary.

## Log
