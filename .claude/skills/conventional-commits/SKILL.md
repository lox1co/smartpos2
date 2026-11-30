---
name: conventional-commits
description: Convención de commits (Conventional Commits) del proyecto — tipos, scopes por carpeta, cómo dividir cambios en commits atómicos y plantillas de mensaje. Úsalo al preparar cualquier commit.
---
# Conventional Commits

Formato: `tipo(scope): descripción` — descripción en español, minúscula, imperativo, ≤ 72 caracteres, sin punto final.
```
tipo(scope)!: descripción

Por qué (cuerpo opcional, ajustado a 100 columnas).

BREAKING CHANGE: qué rompe y cómo migrar
Refs: fase 5
```
Tipos: `feat` `fix` `docs` `style` `refactor` `perf` `test` `build` `ci` `chore` `revert`.
Scopes (commitlint los valida): mobile, backend, core, contracts, db, sync, sales, checkout, catalog, inventory, cash-register, auth, settings, printing, ui, theme, i18n, reports, deps, ci, release, repo, docs.

## Ruta → scope
`packages/core`→core · `packages/contracts`→contracts · `apps/backend/src/db`, migraciones, `apps/mobile/src/db`→db ·
`**/modules/sync`→sync · `**/modules/<x>`→ese módulo · `apps/mobile/src/ui`→ui · temas→theme · locales→i18n ·
`.github`, hooks→ci · `package.json`/lockfile→deps · docs/→docs · raíz/tooling→repo.

## Atomicidad
- Un commit = un cambio lógico, compila y pasa tests. Tests y su implementación van juntos.
- No mezcles: refactor + feature, formato + lógica, capas sin relación. Si el mensaje necesita "y", son dos commits.
- Orden por capa: contracts → core → db → backend → mobile → ui → docs.
- Migraciones: en el mismo commit que el código que las necesita.
- `refactor` no cambia comportamiento; `fix` lleva test que reproduce el bug.

## Ejemplos
- `feat(contracts): agrega esquema zod de evento SALE_CREATED`
- `feat(core): calcula igv incluido y no incluido por línea`
- `fix(sync): evita duplicar ventas al reenviar el lote`
- `refactor(checkout): extrae caso de uso create-sale a la capa application`
- `feat(theme)!: tokens de color pasan a objeto anidado` + `BREAKING CHANGE:`
- `chore(release): version 1.2.0`
