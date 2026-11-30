# UX — intuitiva y bonita

Claude diseña primero; el usuario itera ("mejora X", "se vería mejor Y"). Cada cambio de UI pasa por `ux-reviewer`.

## Principios
1. **Vender rápido**: ≤ 3 toques para agregar y cobrar un caso típico. Escaneo continuo sin salir de la pantalla de venta.
2. **Una mano, celular primero**: acciones principales en la mitad inferior; botones ≥ 48 dp; teclado numérico propio y grande.
3. **Cero ambigüedad**: un solo botón primario por pantalla; lenguaje simple ("Cobrar", no "Procesar transacción").
4. **Feedback inmediato**: háptica, animación breve (≤ 200 ms) al agregar, sonido opcional de escaneo; nunca pantalla congelada.
5. **Errores humanos, no técnicos** y con la salida clara ("Sin stock: ¿vender igual?").
6. **Estados completos**: cargando (skeleton), vacío (con acción), error (con reintento), sin conexión (visible pero discreto).
7. **Bonita**: espaciado consistente (escala de 4), tipografía clara, jerarquía fuerte, esquinas redondeadas, iconografía coherente, temas con buen contraste (≥ 4.5:1). Sin saturar de información.
8. **Adaptativa**: celular = flujo en pila con carrito inferior colapsable; tablet = dos/tres paneles (catálogo · carrito · acciones).

## Pantallas (propuesta inicial)
Login/PIN · Venta (búsqueda+escáner, favoritos, carrito, cobrar) · Cobro (medios, mixto, vuelto sugerido: exacto/10/20/50/100) · Ventas en espera · Historial de ventas · Detalle/devolución ·
Caja (abrir/cerrar, movimientos, arqueo) · Productos (lista, detalle, importar CSV) · Inventario (kardex, ajuste, conteo, compras) · Clientes (fiado, abonos) · Reportes · Ajustes (tienda, moneda, impuesto, medios de pago, impresoras, idioma, tema, usuarios) · Estado de sincronización.

## Interacciones clave
- Escaneo → el producto se agrega con animación y el total se actualiza; cantidad rápida con +/− y teclado numérico.
- Producto por peso → teclado de peso con precio calculado en vivo.
- Cobro: montos rápidos, vuelto en grande, confirmación háptica, "Imprimir" y "Nueva venta" en un toque.
- Acciones con PIN de gerente: hoja inferior con teclado, sin cambiar de pantalla.

## Protocolo de iteración
El usuario describe el cambio → `ui-engineer` implementa → `ux-reviewer` valida (intuición, belleza, accesibilidad, rendimiento visual) → se muestran capturas/video del flujo. Los cambios de tokens de diseño se hacen en `themes.ts`, no en pantallas.
