# 0001. TypeScript 6.0.3 por compatibilidad con dependency-cruiser

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 0 (cimientos)

## Contexto

`pnpm arch` usa dependency-cruiser para validar las reglas de capas. La versión actual de dependency-cruiser (18.9) no soporta TypeScript 7: con TS 7 el análisis devolvía un falso verde (no detectaba violaciones).

## Decisión

Fijar TypeScript en **6.0.3** en el workspace. No usar TS 7 hasta que dependency-cruiser lo soporte.

## Consecuencias

- Un verde de `pnpm arch` es fiable porque el parser entiende el código.
- Hay que revisar la versión de TypeScript cuando salga soporte de dependency-cruiser para TS 7 (candidato a actualización).
- Se incumple "la versión más nueva" de forma deliberada; queda documentado aquí para no reabrirlo sin motivo.
