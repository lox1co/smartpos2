# 0003. Build del backend con esbuild y swc

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 0 (cimientos, backend)

## Contexto

`packages/core` y `packages/contracts` se consumen como TypeScript directo, sin paso de build. El backend, en cambio, necesita producir un artefacto ejecutable (Docker con Node 26) que incluya esos paquetes. NestJS depende de los metadatos de decoradores (`emitDecoratorMetadata`), que esbuild no emite.

## Decisión

- **esbuild** empaqueta el backend en `dist/main.js`, incluyendo `packages/core` y `packages/contracts`.
- **swc** se usa solo para generar la metadata de decoradores que esbuild no produce.

## Consecuencias

- El Dockerfile copia `dist/` y dependencias de producción; no se ejecuta TypeScript en runtime.
- Los paquetes compartidos siguen siendo TS directo para el móvil y los tests; el bundle solo existe en el backend.
- Optimizar el tamaño de la imagen (actualmente ~870 MB) queda para la Fase 2 (`pnpm deploy --prod` / `turbo prune`).
