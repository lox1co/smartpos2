# Políticas y reglas de negocio (retail / bodega)

Fuente de verdad del comportamiento. Si el código contradice esto, el código está mal (o se actualiza este documento con una decisión).

## 1. Roles y permisos
| Acción | Cajero | Gerente | Admin/Dueño |
|---|---|---|---|
| Vender, cobrar (registrar), ventas en espera | ✔ | ✔ | ✔ |
| Descuento de línea/venta hasta el límite del cajero (`discountLimitCashierBp`, def. 500 = 5 %) | ✔ | ✔ | ✔ |
| Descuento mayor / cambiar precio en venta | PIN de gerente | ✔ | ✔ |
| Anular venta (misma jornada) | PIN de gerente | ✔ | ✔ |
| Devolución dentro del plazo (def. 7 días, con ticket) | ✔ hasta límite | ✔ | ✔ |
| Devolución fuera de plazo / sin ticket | ✘ | ✔ | ✔ |
| Abrir/cerrar su turno | ✔ | ✔ | ✔ |
| Ingresos/egresos de caja | ✘ (solo con PIN) | ✔ | ✔ |
| Ajuste de inventario / conteo físico | ✘ | ✔ (hasta umbral) | ✔ |
| Crear/editar productos, precios, importar CSV | ✘ | ✔ | ✔ |
| Usuarios, ajustes de tienda, medios de pago, impuestos | ✘ | ✘ | ✔ |
| Ver reportes de costo y margen | ✘ | ✔ | ✔ |
El PIN de gerente se verifica **localmente** (hash en el dispositivo) para funcionar offline. Cada aprobación queda auditada.
El hash del PIN es lento y con sal, con bloqueo temporal tras intentos fallidos; solo se descargan los hashes de usuarios de esa tienda.

**Sesión**: todo login (usuario/clave) **requiere red** y dispara la sincronización. Una vez iniciada, la sesión sigue activa **sin internet**:
el vencimiento del token de acceso offline no cierra la sesión; se renueva al reconectar. Si el servidor revoca la sesión o el dispositivo,
se cierra al reconectar, **después** de enviar el outbox pendiente. Cerrar sesión nunca borra eventos sin sincronizar.

## 2. Ventas
- Precio de lista por producto; **precio incluye o no impuesto** según `Store.pricesIncludeTax`. El ticket muestra base, impuesto y total.
- Cantidades como **enteros en milésimas** (`qtyMilli`); productos por peso aceptan fracciones (ej. 0.250 kg = 250).
- Descuentos: por línea (monto o %) y global; siempre con motivo (texto libre, 1..200 caracteres). El global se **prorratea entre líneas** antes de calcular impuesto, con método de mayor residuo sobre `precio de lista − descuento de línea` (empates → la línea de menor índice en la venta). Descuento en % expresado en puntos básicos (500 = 5 %).
- Redondeo general de todos los cálculos monetarios: **half-up alejado de cero** al céntimo entero (decisión D1).
- Venta en espera: se guarda localmente (no se sincroniza hasta completarse); caduca al cerrar el turno.
- Redondeo en efectivo: configurable (`cashRoundingMinor`: 0 = ninguno, 5, 10…) y modo `cashRoundingMode` (decisión D2):
  - `NEAREST`: al múltiplo más cercano (empate hacia arriba).
  - `DOWN`: hacia abajo. **Por defecto en Perú.**
  Solo si **toda** la venta se paga en efectivo; la diferencia se registra como `roundingAdjustment` (con signo).
  - **Nunca lleva un total positivo a 0**: si el redondeo lo dejaría en 0, no se aplica (ajuste 0). Ejemplos (incremento 10): DOWN 7 → 7 (0); NEAREST 4 → 4 (0); NEAREST 5 → 10 (+5); DOWN 10 → 10 (0). Un total 0 queda en 0.
- Numeración de tickets: `<serie de caja>-<correlativo>` por caja, generada **offline** (formato `^[A-Z0-9]{1,8}-\d{6,}$`). Es un número interno, **no fiscal**.
- Total que no cuadra en el servidor: la venta **se acepta y se marca** `TOTAL_MISMATCH` (se guardan total del cliente y recalculado); el gerente la ve en una lista de revisión. Nunca se rechaza una venta ya realizada.
- Pagos que no suman el total en el servidor (Σ pagos ≠ total): igual se **acepta y se marca** `PAYMENT_MISMATCH` (decisión D8), en la misma lista de revisión del gerente.
- **Venta con total 0** (p. ej. 100 % de descuento): es válida **sin pagos** (decisión Q1 = A, 2026-11-30). Un cobro con total > 0 sin pagos no se puede registrar. Si una venta llega con total 0 y algún pago, Σ pagos ≠ total y el servidor la marca `PAYMENT_MISMATCH` (D8).
- Anulación: la venta **no se borra**; pasa a `VOIDED` con motivo, repone stock y revierte crédito/caja. Solo en la misma jornada o con gerente.

## 3. Pagos (solo registro)
- La app **no cobra**: registra método, monto, referencia (n.º de operación/voucher, opcional u obligatoria por método) y, en efectivo, `tendered` y `change` (vuelto).
- **Prohibido** guardar número de tarjeta, CVV o datos sensibles. Solo referencia de operación.
- **Protección de PAN** (D10, vuelta 1): `reference` tiene máximo 64 caracteres. `reference` y cualquier nota (`ReasonText`: motivos, notas de turno, ajuste y devolución) pasan por la detección de PAN, que **rechaza** el texto si parece un número de tarjeta. Algoritmo:
  1. Normalizar con NFKC y quitar los caracteres de formato (`\p{Cf}`, p. ej. espacio de ancho cero).
  2. Rechazar dígitos `\p{Nd}` que no sean ASCII (0–9).
  3. Agrupar dígitos ASCII consecutivos. Dos grupos se unen si entre ellos hay un tramo de hasta 3 caracteres que no son letra ni número (espacio, guion, `.`, `_`, ` / `). Una letra corta el grupo.
  4. En cada grupo de 13 o más dígitos, probar Luhn sobre los prefijos y los sufijos de longitud 13 a min(19, longitud del grupo). Si alguno pasa, se rechaza.
  - Rechazados: `4111111111111111`, `4111 1111 1111 1111`, `4111.1111.1111.1111`, `x4111111111111111`, `41111111111111110` (prefijo válido), `04111111111111111` (sufijo válido), con espacio de ancho cero intercalado, en ancho completo o con dígitos arábigos.
  - Aceptados: `OP-12345678`, `Yape 123456` y un número de 16 dígitos que no pase Luhn ni en prefijos ni en sufijos.
  - Es una red de seguridad: la app no debe capturar datos de tarjeta (sección 3, primer punto). La detección se valida en contratos (cliente) y en servidor.
- **Texto libre sin caracteres de control**: los campos de texto (nombres, `label`, `taxLabel`, `ReasonText`, `receiptFooter`, `documentRef`, `phone`, `document*`) se recortan y **rechazan** cualquier carácter de control (`\p{Cc}`, incluidos saltos de línea y tabulaciones). Solo `receiptFooter` admite saltos de línea (`\n`). Evita caracteres que alteren el ticket o la impresora (ESC/POS, Fase 10).
- Pago mixto: Σ de pagos = total. Los medios no efectivo no pueden superar el total; la línea en efectivo cubre el resto (`cash = total − Σ no efectivo`). Solo el efectivo admite excedente: `tendered` (lo entregado) ≥ `amount`, y `change = tendered − amount`.
- **Una sola línea de efectivo** por venta (D9). `tendered` y `change` solo existen en pagos `CASH`.
- **Validación de pagos**: el cable valida solo forma (número de líneas, `tendered`/`change` solo en `CASH`). La aritmética de pagos la evalúa core (`settlementIssues`). Si hay problemas (`SUM_MISMATCH`, `NON_CASH_OVERPAY`, `MULTIPLE_CASH`, `CHANGE_MISMATCH`), el servidor **acepta** la venta y marca `PAYMENT_MISMATCH` (D8); no la rechaza.
- En la app, `settlePayments` rechaza el cobro con `CASH_NOT_NEEDED` (no efectivo = total exacto y hay línea `CASH`) y con `NON_CASH_OVERPAY` (no efectivo > total). `NON_CASH_OVERPAY` queda solo para el no efectivo mayor que el total.
- Medios habilitables por tienda: CASH, CARD_DEBIT, CARD_CREDIT, TRANSFER, YAPE, PLIN, WALLET, STORE_CREDIT (fiado), OTHER. Cada tienda define etiqueta, orden y si pide referencia.
- Efectivo esperado en caja = solo pagos CASH (neto de vuelto) + ingresos − egresos. Los demás medios se concilian por total registrado.

## 4. Crédito de tienda (fiado)
- Solo a clientes registrados con **límite de crédito** (def. 0 = no permitido). Bloquear si saldo + venta > límite (gerente puede autorizar).
- Libro de movimientos por cliente (append-only): `CHARGE` (venta), `PAYMENT` (abono, con medio de pago), `ADJUSTMENT`. **El saldo se calcula del libro**, no se edita.
- Abono parcial permitido; se aplica al saldo, y puede registrar medio de pago (efectivo suma a caja).
- Devolver una venta a crédito reduce el saldo del cliente (movimiento `ADJUSTMENT` vinculado).

## 5. Devoluciones
- Siempre vinculadas a una venta original (por ticket) salvo gerente. Parciales por línea y cantidad; no se puede devolver más de lo vendido menos lo ya devuelto.
- Motivo obligatorio (`DEFECTIVE`, `WRONG_ITEM`, `CUSTOMER_CHANGED_MIND`, `EXPIRED`, `OTHER`).
- Destino del stock: **reponer** (vuelve a inventario) o **merma** (sale como ajuste por daño/vencido).
- Reembolso: se **registra** el medio por el que se devuelve el dinero (efectivo sale de caja; otros solo se anotan; si fue fiado, reduce deuda). Se genera un **ticket de devolución interno** (no fiscal).
- Precio devuelto = el de la venta original (con su descuento prorrateado), no el precio actual.
- **Devoluciones parciales** (D7, corregida en la vuelta 1): se calculan con **método acumulado** de gross e impuesto sobre la venta original. Para la línea con `G` = gross, `N` = net, `T = G − N`, cantidad vendida `S`, `prev` ya devuelta y `q` nueva:
  - `Gc(x) = round(G·x/S)` (gross acumulado hasta `x`).
  - `Tc(x) = 0` si `G = 0`; si no, `round(T·Gc(x)/G)` (impuesto acumulado, proporcional al gross).
  - `gross_k = Gc(prev+q) − Gc(prev)`, `tax_k = Tc(prev+q) − Tc(prev)`, `net_k = gross_k − tax_k`.
  Así las devoluciones parciales suman exactamente la línea original y el impuesto de cada devolución nunca es negativo (`0 ≤ tax_k ≤ gross_k`). `net > gross` no es válido.
- **Redondeo en devoluciones** (D7): solo la devolución **total** reembolsa `sale.total`, incluido el `roundingAdjustment` del efectivo (`Return.roundingAdjustment`). Las devoluciones parciales no redondean.
- **Devolución sin ticket** (solo gerente/admin): exige `approvedBy`. Cada línea trae `unitCost` (snapshot neto, D5) y `taxRateBp`, y no tiene `saleItemId`. Sin ticket no hay redondeo (`roundingAdjustment = 0`) ni reembolso `STORE_CREDIT`. El precio de estas líneas se define en la Fase 9; con ticket, el precio sigue siendo el de la venta original.
- **Devolución con reembolso 0 o sin líneas de reembolso** (vuelta 2): es válida. Ocurre con la línea `{0,0,0}` por D7 o al devolver una venta de total 0 (Q1). El contrato solo valida la forma (`refunds` de 0 a 10 líneas, sin mínimo). El servidor compara Σ de `refunds` con `refundTotal`; si no cuadran, **acepta** la devolución y marca la diferencia sin rechazarla (igual que D8). El flag concreto (p. ej. `RETURN_MISMATCH`) se define en las Fases 6/9.

## 6. Inventario
- El stock es la **suma de movimientos** (kardex), por tienda. `Product.stock` local es solo caché derivado.
- Movimientos y motivos: `OPENING`, `PURCHASE`, `SALE`, `SALE_VOID`, `RETURN_CUSTOMER`, `RETURN_SUPPLIER`, `ADJ_COUNT`, `ADJ_DAMAGE`, `ADJ_EXPIRED`, `ADJ_LOSS`, `ADJ_INTERNAL_USE`, `ADJ_ERROR`, `ADJ_OTHER`.
- **Signo de la cantidad por tipo** (Q2 = a, estricto; lo valida el contrato de ajuste y de movimiento):
  - Entrada (> 0): `OPENING`, `PURCHASE`, `SALE_VOID`, `RETURN_CUSTOMER`.
  - Salida (< 0): `SALE`, `RETURN_SUPPLIER`, `ADJ_DAMAGE`, `ADJ_EXPIRED`, `ADJ_LOSS`, `ADJ_INTERNAL_USE`.
  - Cualquier signo, distinto de 0: `ADJ_ERROR`, `ADJ_OTHER`, `ADJ_COUNT`.
- **Ajuste de inventario**: siempre con motivo + nota + usuario; entrada (+) o salida (−). Valorizado al costo vigente. Sobre el umbral de valor definido por tienda, requiere gerente/admin.
- **Conteo físico** (toma de inventario): se abre una sesión (total o por categoría), se cuenta, se calcula la **diferencia vs. sistema**, un gerente revisa y **aprueba**; al aprobar se generan movimientos `ADJ_COUNT`. Las ventas durante el conteo no se bloquean; se compara contra el stock a la hora del conteo.
- **Compras / ingreso de mercadería**: registro de proveedor, documento (referencia libre), ítems, cantidad y costo → genera `PURCHASE` y actualiza el **costo promedio ponderado**.
- Costo: promedio ponderado móvil (`round((stock·avg + inQty·inCost) / (stock + inQty))`), en **unidades menores** (D4) y **neto, sin impuesto** (D5). Cada línea de venta guarda `unitCost` (snapshot) para el margen; margen = Σ net − `unitCost` · cantidad.
- Costo con stock ≤ 0 (D6): la compra **reinicia** el costo promedio al costo de entrada (no se promedia con stock negativo).
- Stock negativo: permitido por defecto (la venta offline ya ocurrió) con alerta; configurable por tienda/producto para bloquear.
- Alertas: stock mínimo, productos sin movimiento, próximos a vencer (si se registra vencimiento).

## 7. Caja y turnos
- Un turno por caja y cajero: apertura con **fondo inicial**; solo un turno abierto por caja.
- Ingresos/egresos de efectivo con motivo (pago a proveedor, gasto, retiro, depósito).
- **Arqueo al cerrar**: efectivo contado vs. esperado; la diferencia (sobrante/faltante) exige nota; sobre umbral, aprobación de gerente.
- Reporte de cierre (tipo Z) por medio de pago, descuentos, anulaciones, devoluciones y movimientos. Turno cerrado = inmutable.

## 8. Auditoría
Registro append-only de: login, anulaciones, descuentos sobre límite, cambios de precio, ajustes, conteos, devoluciones, movimientos de caja, cambios de ajustes/usuarios. Con usuario, dispositivo, hora local y hora de servidor.

## 9. Productos y catálogo
- Código de barras (EAN-13/UPC/Code128), SKU, unidad de medida (UND, KG, G, L…), pesable sí/no, categoría, tasa de impuesto, costo, stock mínimo.
- **Variantes** (opcionales, `Store.variantsEnabled`): un producto puede tener variantes por atributos (talla, color…). Cada variante es lo que se vende:
  tiene su propio código de barras/SKU, precio (o hereda el del producto), costo y stock. Con la opción desactivada, cada producto es su única variante implícita.
  Todo producto tiene **siempre** ≥1 variante con `isDefault = true` y **id propio** (D12), también con variantes desactivadas. Ventas, devoluciones, compras, conteos y movimientos de stock referencian siempre `variantId` (con `productId` denormalizado).
- Un producto tiene un solo impuesto ad-valorem (tasa de impuesto única).
- Productos desactivados no se borran (soft delete) para conservar el historial.
- Importación masiva CSV: vista previa, validación fila a fila, errores descargables, modo "crear/actualizar por código".

## 10. Offline y conflictos
- Todo lo operativo (ventas, caja, ajustes, devoluciones, abonos) se crea offline y se sincroniza por eventos idempotentes.
- Catálogo/clientes/ajustes: último cambio gana (`updatedAt` del servidor); el cliente descarga por páginas.
- Si dos cajas venden lo mismo sin conexión, el stock puede quedar negativo al sincronizar: se genera alerta, no se rechaza la venta.
- Un evento que falla 5 veces pasa a `failed` (visible al gerente, reintentable a mano) y **la cola sigue** con los siguientes.

## 11. Datos personales
Mínimo necesario del cliente (nombre, documento opcional, teléfono opcional). Sin datos de tarjeta. Permitir anonimizar a un cliente a solicitud.
