# Datos de prueba

Genera datasets **deterministas** (misma semilla = mismos datos) para backend, app y benchmarks. Sin dependencias.

```bash
node tools/seed/generate.mjs                                   # bodega, 2 000 productos, 30 días
node tools/seed/generate.mjs --profile=retail --products=5000 --days=60
node tools/seed/generate.mjs --products=50000 --days=30 --out=tools/seed/out/50k.json   # benchmark
node tools/seed/generate.mjs --end=2026-11-01 --seed=7          # reproducible
```
Atajos (se añaden en Fase 0): `pnpm seed:test` (500 productos, 3 días), `pnpm seed:demo`, `pnpm seed:perf` (50 000).

Contiene: tienda, impuestos (IGV 18 %), medios de pago (Efectivo, Yape, Plin, tarjetas, transferencia, fiado), usuarios (PIN 1234, clave `demo1234`),
cajas, categorías, productos (EAN-13 válidos, pesables sin código), clientes con límite de crédito, turnos con arqueo, movimientos de caja,
ventas (pagos mixtos, descuentos, fiado), devoluciones, kardex completo (apertura, ventas, compras, mermas) y libro de crédito.
El generador se **valida a sí mismo** (totales, pagos ≥ total, base+impuesto = bruto, tickets únicos).

## Dónde se usa
- **Backend** (Fase 2): `pnpm --filter backend db:seed -- --dataset tools/seed/out/dataset.json`.
- **App** (Fase 3): pantalla "Cargar datos de prueba", **solo en builds dev/staging** (`__DEV__` o canal `preview`); nunca en producción.
- **Tests y benchmarks**: `performance-reviewer` usa los datasets de 10k y 50k; los E2E usan el pequeño.

## Reglas
- Datos 100 % ficticios (`isFake: true`); nada de datos reales de clientes.
- Si cambia el modelo (`docs/DOMAIN.md`), actualiza el generador y vuelve a validar.
- La fórmula de impuestos del generador debe coincidir con `packages/core` (test de paridad en la Fase 1).
