# PRD — POS móvil multi-país

## Producto
Aplicación **Android** (celular primero, tablet adaptada) para **tiendas retail y bodegas**, con backend propio.
**Una sola app**: todo se administra desde ella (catálogo, usuarios, ajustes, inventario, reportes). No hay panel web.
Mercado inicial: Perú (IGV 18 % incluido en el precio). Debe poder usarse en cualquier país (moneda, impuesto, idioma y tema configurables).

## Decisiones cerradas
| Tema | Decisión |
|---|---|
| Facturación electrónica / SUNAT | **Fuera de alcance.** La app emite un **ticket interno no fiscal**. |
| Pagos | La app **no procesa pagos**: solo **registra** cómo pagó el cliente. Nunca guarda números de tarjeta. |
| Medios de pago | Efectivo, tarjeta (débito/crédito), crédito de tienda (fiado), transferencia, Yape, Plin, otras billeteras, otros, y **pago mixto** (varios medios en una venta). Configurables por tienda. |
| Negocio | Retail y bodega: venta por unidad y por peso/fracción, código de barras, ajustes y conteos de inventario, compras, devoluciones, fiado. Sin mesas/comandas (restaurante). |
| Hardware | Impresoras térmicas ESC/POS de **58 mm y 80 mm**, escáner (Bluetooth/USB en modo teclado) y cámara; gaveta de dinero vía impresora (opcional). |
| Plataforma | Android (mínimo que exija el Expo SDK vigente). iOS no es objetivo por ahora. |
| UI | Claude propone el diseño; se itera con feedback. Debe ser **intuitiva y bonita** (ver `docs/UX.md`). |
| Rendimiento | **Primordial** (ver `docs/PERFORMANCE.md`). Es criterio de aceptación de cada fase. |
| Identidad | Nombre `smartpos`, Android `com.loxico.smartpos`, repo `lox1co/smartpos2`. |
| Alta del negocio | Tenant, tienda(s), cajas y primer admin se crean con un **script del backend**; no hay registro público en la app. |
| Sesión | **Todo login requiere red** (y dispara la sync). Con la sesión ya activa, la app funciona **sin internet** indefinidamente. |
| Variantes | Variantes de producto (talla, color…) en el MVP, **activables por tienda** (`variantsEnabled`); desactivadas, el catálogo es plano. |
| Totales | Si el servidor recalcula un total distinto, **acepta la venta y la marca** (`TOTAL_MISMATCH`); nunca la rechaza. |
| Cola de sync | Un evento `failed` **no bloquea** la cola: los siguientes siguen sincronizándose. |
| Base local | SQLite **sin cifrar** (decisión cerrada). |
| Backend | En la PC local durante el desarrollo; luego VPS con **Coolify** (imagen Docker de `build.yml`). |

## Personas
- **Dueño/Admin**: configura tienda, usuarios, precios, ve todo.
- **Gerente**: aprueba anulaciones, ajustes, descuentos altos; cierra caja; ve reportes.
- **Cajero**: vende, cobra (registra), abre/cierra su turno, hace devoluciones dentro de política.

## Alcance (MVP)
Login y roles · Catálogo (categorías, productos, variantes opcionales, unidades, código de barras, importación masiva CSV) · Clientes ·
Venta (carrito, descuentos, ventas en espera, pago mixto, vuelto, redondeo en efectivo) · Tickets 58/80 mm ·
Caja (turnos, ingresos/egresos, arqueo) · Inventario (kardex, ajustes con motivo, conteo físico, compras/ingreso, stock mínimo, costo promedio) ·
Devoluciones · Crédito/fiado y abonos · Reportes dentro de la app (+ exportar CSV/PDF) · Sincronización offline-first · Temas, idiomas, moneda, impuesto.

## Fuera de alcance
SUNAT/comprobantes electrónicos · pasarelas o terminales integrados · panel web · restaurante · e-commerce · multi-almacén avanzado/transferencias · iOS.

## Éxito
Una venta típica (3 ítems, escaneo, efectivo) en ≤ 15 s y ≤ 6 toques; app fluida con 50 000 productos; cero ventas perdidas tras cortes de red; cierre de caja que cuadra.
