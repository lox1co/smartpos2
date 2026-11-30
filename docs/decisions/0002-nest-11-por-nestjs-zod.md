# 0002. NestJS 11 (11.2.12) por compatibilidad con nestjs-zod

- Estado: aceptada
- Fecha: 2026-11-29
- Fase: 0 (cimientos, backend)

## Contexto

El stack exige NestJS con nestjs-zod para validar con Zod. nestjs-zod 5.6.0 (la versión que usamos) no soporta NestJS 12.

## Decisión

Usar **NestJS 11.2.12**. No migrar a Nest 12 hasta que nestjs-zod lo soporte.

## Consecuencias

- Se mantiene la validación con Zod compartida con `packages/contracts` sin adaptadores propios.
- Hay que volver a evaluar al salir soporte de nestjs-zod para Nest 12 (no es una regla de CLAUDE.md, es una restricción de dependencias).
