# Rendimiento (criterio de aceptación de cada fase)

Presupuestos iniciales (a calibrar en un equipo Android de gama media-baja REAL, no en el emulador):
| Métrica | Objetivo | Cómo se mide |
|---|---|---|
| Arranque en frío hasta pantalla de venta usable | ≤ 2.0 s | Maestro/trace + `expo-observe`/Perfetto |
| Toque en producto → carrito actualizado | ≤ 100 ms | Marca de rendimiento en el handler |
| Búsqueda/escaneo en 50 000 productos | ≤ 100 ms | Benchmark SQLite (FTS5 o índice) |
| Cobro completo offline (transacción venta+stock+outbox) | ≤ 300 ms | Benchmark de integración |
| Scroll de lista de 50 000 ítems | 60 fps, < 1 % frames perdidos | Perfetto / Flashlight |
| Primera sincronización de 50 000 productos | UI siempre fluida; reanudable | Prueba con `tools/seed` (50k) |
| Memoria en uso normal | ≤ 250 MB | Android Studio Profiler |
| Tamaño de instalación (AAB→APK) | monitorizar, no crecer sin motivo | EAS build |

## Reglas
1. Nunca bloquear el hilo de JS: trabajo pesado en lotes (≤ 20–50 filas/tick), `InteractionManager`, o módulo nativo.
2. SQLite: índices en columnas de búsqueda; búsqueda por texto con **FTS5** (confirmado: `expo-sqlite` 58.x compila en Android con `SQLITE_ENABLE_FTS5` por defecto; no desactivar `enableFTS` en el config plugin) + índice por código de barras/SKU; consultas paginadas por clave (keyset), nunca `OFFSET` grande; escrituras en transacciones por lote; WAL activado.
3. Listas: FlashList con `estimatedItemSize`, `keyExtractor` estable, items memoizados; nada de `ScrollView` con listas.
4. Render: selectores finos en Zustand, `memo`, sin crear objetos/funciones nuevas en cada render en listas; evaluar React Compiler (verifica soporte en el SDK vigente).
5. Imágenes: tamaños pequeños, `expo-image` con caché, miniaturas; el catálogo funciona sin imágenes.
6. Animaciones solo con Reanimated en el hilo de UI; nada de animar layout costoso en listas.
7. Red: lotes pequeños, compresión, reintentos con backoff; sync en segundo plano sin bloquear la UI.
8. Arranque: inicialización diferida (impresora, sync, analítica después de la primera pantalla); sin trabajo síncrono en el import de módulos.
9. Cada fase termina con una **medición**: el `performance-reviewer` ejecuta los benchmarks relevantes con datasets de `tools/seed` (10k y 50k) y reporta contra la tabla.
10. Una regresión sobre el presupuesto es un BLOCKER, igual que un test rojo.

## Datasets
`node tools/seed/generate.mjs --products=10000 --days=60` y `--products=50000 --days=30` (ver `tools/seed/README.md`).
