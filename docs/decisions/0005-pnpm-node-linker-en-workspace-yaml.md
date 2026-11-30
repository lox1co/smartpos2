# 0005. `nodeLinker: hoisted` en `pnpm-workspace.yaml`, no en `.npmrc`

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 0 (cimientos, móvil)

## Contexto

Metro necesita `node-linker=hoisted`. El PLAN preveía configurarlo en `.npmrc`. Con pnpm 12.23.0 la opción `node-linker` en `.npmrc` se ignora.

## Decisión

Configurar `nodeLinker: hoisted` en `pnpm-workspace.yaml`. El `.npmrc` conserva lo demás (incluido `engine-strict`).

## Consecuencias

- Desviación respecto al texto del PLAN (que decía `.npmrc`); la intención (Metro con node_modules planos) se mantiene.
- Quien toque la configuración de pnpm debe mirar `pnpm-workspace.yaml`, no solo `.npmrc`.
- Si una versión futura de pnpm vuelve a leer `.npmrc`, valorar unificar.
