---
name: pos-test-data
description: Usa este skill para generar, cargar o ampliar datos de prueba (catálogo, clientes, ventas, devoluciones, kardex, fiado) para desarrollo, tests y benchmarks del POS.
---
# Datos de prueba

Generador: `tools/seed/generate.mjs` (determinista, sin dependencias). Guía: `tools/seed/README.md`.
- Pequeño (tests/E2E): `--products=500 --days=3`. Demo: `--products=2000 --days=30`. Rendimiento: `--products=10000|50000`.
- Perfiles: `bodega` (pesables, fiado, abarrotes) y `retail` (ropa, accesorios, bazar).
- Backend: carga con el script de seed de la Fase 2. App: pantalla "Cargar datos de prueba" **solo en dev/staging**.
- Si cambia `docs/DOMAIN.md`: actualiza el generador, mantén la auto-validación y la paridad de la fórmula de impuestos con `packages/core`.
- Nunca datos reales de personas; todo ficticio (`isFake`). Nunca cargar datasets en producción.
