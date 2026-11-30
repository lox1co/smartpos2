---
name: pos-performance
description: Usa este skill al escribir o revisar código sensible al rendimiento — listas, búsqueda, consultas SQLite, sincronización, arranque, animaciones o cualquier ruta crítica de venta (rendimiento es prioridad del proyecto).
---
# Rendimiento

Presupuestos y reglas: `docs/PERFORMANCE.md`. Resumen operativo:
1. **Antes de escribir**: ¿es ruta caliente (agregar al carrito, buscar, cobrar, scroll de catálogo, sync)? Si sí, diseña para 50 000 productos.
2. **SQLite**: índices, FTS5 para texto (verifica soporte), paginación keyset, transacciones por lote, `EXPLAIN QUERY PLAN` en consultas nuevas; sin `SELECT *` en listas.
3. **React Native**: FlashList + items memoizados, selectores finos de Zustand, sin funciones/objetos nuevos por render dentro de listas, Reanimated para animar, nada de trabajo pesado en el hilo de JS.
4. **Sync**: lotes pequeños, páginas aplicadas en una transacción, reanudable; la UI nunca espera.
5. **Arranque**: difiere impresora, sync y analítica hasta después de la primera pantalla.
6. **Medir, no suponer**: crea/ejecuta el benchmark de la tarea con `tools/seed` (10k/50k) y compáralo con la tabla; reporta cifras reales o di que no pudiste medir.
7. Una regresión sobre el presupuesto es BLOCKER.
