#!/usr/bin/env node
// Generador determinista de datos de prueba (sin dependencias).
//   node tools/seed/generate.mjs --profile=bodega --products=5000 --customers=300 --days=30 --seed=42 --out=tools/seed/out/dataset.json
// Opciones: --profile=bodega|retail  --end=YYYY-MM-DD  --currency=PEN  --rateBp=1800  --pricesIncludeTax=true|false
// SOLO para desarrollo/pruebas. Nunca cargar en producción. Documentos/teléfonos son ficticios (isFake: true).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const A = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v = 'true'] = a.replace(/^--/, '').split('='); return [k, v]; }));
const cfg = {
  profile: A.profile ?? 'bodega', products: +(A.products ?? 2000), customers: +(A.customers ?? 200), days: +(A.days ?? 30),
  seed: +(A.seed ?? 42), out: A.out ?? 'tools/seed/out/dataset.json', currency: A.currency ?? 'PEN', rateBp: +(A.rateBp ?? 1800),
  pricesIncludeTax: (A.pricesIncludeTax ?? 'true') === 'true', end: A.end ?? new Date().toISOString().slice(0, 10),
};

// ---------- utilidades ----------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const r = mulberry32(cfg.seed);
const int = (a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (arr) => arr[Math.floor(r() * arr.length)];
const weighted = (pairs) => { let x = r() * pairs.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pairs) { if ((x -= w) < 0) return v; } return pairs[0][0]; };
const hex = (n) => Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join('');
const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[int(0, 3)]}${hex(3)}-${hex(12)}`; // determinista (la app real usa UUID v7)
const ean13 = (n) => { const d = ('775' + String(n).padStart(9, '0')).slice(0, 12).split('').map(Number); const s = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0); return d.join('') + ((10 - (s % 10)) % 10); };
const money = (soles) => Math.round(soles * 100);

// Misma fórmula que packages/core (copiada para no depender de la compilación). qtyMilli: enteros en milésimas.
function calcLine({ unitPrice, qtyMilli, lineDiscount = 0, rateBp, pricesIncludeTax }) {
  const base = Math.round((unitPrice * qtyMilli) / 1000) - lineDiscount;
  if (pricesIncludeTax) { const net = Math.round((base * 10000) / (10000 + rateBp)); return { net, tax: base - net, gross: base }; }
  const tax = Math.round((base * rateBp) / 10000); return { net: base, tax, gross: base + tax };
}

// ---------- catálogo base: [categoría, nombre, unidad, precio mín (S/), precio máx (S/)] ----------
const BASES = {
  bodega: [
    ['Abarrotes', 'Arroz', 'UND', 4.5, 6.5], ['Abarrotes', 'Azúcar', 'UND', 3.5, 4.8], ['Abarrotes', 'Aceite vegetal', 'UND', 8, 14], ['Abarrotes', 'Fideos spaghetti', 'UND', 2.5, 4],
    ['Abarrotes', 'Lentejas', 'UND', 4, 7], ['Abarrotes', 'Atún en lata', 'UND', 4.5, 7], ['Abarrotes', 'Sal de mesa', 'UND', 1.5, 2.5], ['Abarrotes', 'Harina preparada', 'UND', 3, 5],
    ['Bebidas', 'Gaseosa 500 ml', 'UND', 2, 3.5], ['Bebidas', 'Gaseosa 2 L', 'UND', 7, 10], ['Bebidas', 'Agua mineral 625 ml', 'UND', 1.5, 2.5], ['Bebidas', 'Jugo de frutas 1 L', 'UND', 4, 6.5], ['Bebidas', 'Bebida rehidratante', 'UND', 3, 4.5],
    ['Lácteos', 'Leche evaporada', 'UND', 3.5, 5], ['Lácteos', 'Yogurt 1 L', 'UND', 6, 9.5], ['Lácteos', 'Queso fresco', 'KG', 22, 32], ['Lácteos', 'Mantequilla', 'UND', 4, 7],
    ['Snacks y golosinas', 'Galletas', 'UND', 0.8, 2.5], ['Snacks y golosinas', 'Papas fritas', 'UND', 1.5, 4], ['Snacks y golosinas', 'Chocolate barra', 'UND', 1.5, 4.5], ['Snacks y golosinas', 'Caramelos bolsa', 'UND', 2, 6],
    ['Limpieza', 'Detergente 800 g', 'UND', 9, 15], ['Limpieza', 'Lejía 1 L', 'UND', 3, 5], ['Limpieza', 'Lavavajillas', 'UND', 3.5, 7], ['Limpieza', 'Papel higiénico x4', 'UND', 4, 8],
    ['Cuidado personal', 'Jabón de tocador', 'UND', 1.5, 3.5], ['Cuidado personal', 'Shampoo', 'UND', 6, 16], ['Cuidado personal', 'Pasta dental', 'UND', 3, 8], ['Cuidado personal', 'Desodorante', 'UND', 6, 14],
    ['Panadería', 'Pan francés', 'KG', 9, 12], ['Panadería', 'Pan de molde', 'UND', 6, 9.5],
    ['Carnes y embutidos', 'Pollo entero', 'KG', 9, 12.5], ['Carnes y embutidos', 'Jamón', 'KG', 22, 38], ['Carnes y embutidos', 'Hot dog', 'UND', 7, 12],
    ['Frutas y verduras', 'Papa', 'KG', 2, 3.8], ['Frutas y verduras', 'Cebolla', 'KG', 2, 3.5], ['Frutas y verduras', 'Tomate', 'KG', 2.5, 4.5], ['Frutas y verduras', 'Plátano', 'KG', 2.5, 4], ['Frutas y verduras', 'Limón', 'KG', 4, 9],
    ['Licores', 'Cerveza 620 ml', 'UND', 5, 8], ['Licores', 'Pisco 500 ml', 'UND', 22, 45], ['Mascotas', 'Alimento para perro', 'KG', 6, 10],
  ],
  retail: [
    ['Bazar', 'Taza', 'UND', 6, 18], ['Bazar', 'Termo', 'UND', 25, 70], ['Bazar', 'Set de cubiertos', 'UND', 18, 55], ['Bazar', 'Organizador', 'UND', 12, 40],
    ['Útiles', 'Cuaderno', 'UND', 3, 12], ['Útiles', 'Lapicero', 'UND', 0.8, 3], ['Útiles', 'Mochila', 'UND', 40, 120], ['Útiles', 'Tijeras', 'UND', 3, 9],
    ['Accesorios celular', 'Cargador', 'UND', 20, 60], ['Accesorios celular', 'Funda', 'UND', 10, 35], ['Accesorios celular', 'Audífonos', 'UND', 15, 90], ['Accesorios celular', 'Cable USB-C', 'UND', 8, 25], ['Accesorios celular', 'Protector de pantalla', 'UND', 6, 20],
    ['Ropa', 'Polo', 'UND', 25, 70], ['Ropa', 'Pantalón', 'UND', 60, 160], ['Ropa', 'Casaca', 'UND', 90, 260], ['Ropa', 'Medias', 'UND', 5, 18],
    ['Calzado', 'Zapatillas', 'UND', 90, 280], ['Calzado', 'Sandalias', 'UND', 35, 110],
    ['Juguetes', 'Muñeca', 'UND', 25, 80], ['Juguetes', 'Auto a control remoto', 'UND', 45, 140], ['Juguetes', 'Rompecabezas', 'UND', 15, 55],
    ['Hogar', 'Juego de sábanas', 'UND', 55, 160], ['Hogar', 'Toalla', 'UND', 18, 60], ['Hogar', 'Lámpara', 'UND', 25, 90],
  ],
};
const BRANDS = ['Don Pepe', 'La Chacra', 'Andino', 'Costa Sol', 'Inti', 'Kuntur', 'Pachamama', 'Valle Verde', 'Tambo', 'Sol Norte'];
const VARIANTS = cfg.profile === 'retail' ? ['', 'Negro', 'Azul', 'Rojo', 'M', 'L'] : ['', 'Grande', 'Familiar', 'Económico', 'Premium', 'Light'];
const NAMES = ['Luis', 'María', 'José', 'Carmen', 'Juan', 'Rosa', 'Carlos', 'Ana', 'Pedro', 'Lucía', 'Miguel', 'Elena', 'Jorge', 'Sofía', 'Diego', 'Paola'];
const LASTS = ['Quispe', 'Flores', 'Rojas', 'Mamani', 'Huamán', 'Chávez', 'Torres', 'Vargas', 'Castro', 'Ramos', 'Salazar', 'Mendoza', 'Paredes', 'Cruz'];
const REASONS_RET = ['DEFECTIVE', 'WRONG_ITEM', 'CUSTOMER_CHANGED_MIND', 'EXPIRED'];
const REASONS_ADJ = ['ADJ_DAMAGE', 'ADJ_EXPIRED', 'ADJ_LOSS', 'ADJ_INTERNAL_USE', 'ADJ_ERROR'];

if (!BASES[cfg.profile]) { console.error(`Perfil desconocido: ${cfg.profile}`); process.exit(1); }
const bases = BASES[cfg.profile];

// ---------- entidades maestras ----------
const store = { id: uuid(), name: cfg.profile === 'retail' ? 'Tienda Demo Retail' : 'Bodega Demo', country: 'PE', currency: cfg.currency, locale: 'es-PE', timezone: 'America/Lima', pricesIncludeTax: cfg.pricesIncludeTax, taxLabel: 'IGV', cashRoundingMinor: 0, allowNegativeStock: true, receiptWidth: 80 };
const taxRates = [{ id: uuid(), name: 'IGV 18%', rateBp: cfg.rateBp, exempt: false }, { id: uuid(), name: 'Exonerado', rateBp: 0, exempt: true }];
const paymentMethods = [['CASH', 'Efectivo', false], ['YAPE', 'Yape', true], ['PLIN', 'Plin', true], ['CARD_DEBIT', 'Tarjeta débito', true], ['CARD_CREDIT', 'Tarjeta crédito', true], ['TRANSFER', 'Transferencia', true], ['STORE_CREDIT', 'Crédito (fiado)', false], ['OTHER', 'Otro', false]]
  .map(([kind, label, requiresReference], i) => ({ id: uuid(), kind, label, requiresReference, enabled: true, sortOrder: i }));
const pm = Object.fromEntries(paymentMethods.map((m) => [m.kind, m]));
const categories = [...new Set(bases.map((b) => b[0]))].map((name) => ({ id: uuid(), name }));
const catId = Object.fromEntries(categories.map((c) => [c.name, c.id]));
const users = [['OWNER', 'Dueño Demo', 'owner@demo.test'], ['MANAGER', 'Gerente Demo', 'manager@demo.test'], ['CASHIER', 'Cajero Uno', 'cajero1@demo.test'], ['CASHIER', 'Cajero Dos', 'cajero2@demo.test']]
  .map(([role, name, email]) => ({ id: uuid(), role, name, email, password: 'demo1234', pin: '1234', isFake: true }));
const registers = [{ id: uuid(), name: 'Caja 1', series: 'C1' }, { id: uuid(), name: 'Caja 2', series: 'C2' }];

const products = [];
let combo = 0;
for (let i = 0; i < cfg.products; i++) {
  const b = bases[i % bases.length];
  const k = Math.floor(i / bases.length);
  const brand = BRANDS[k % BRANDS.length], variant = VARIANTS[Math.floor(k / BRANDS.length) % VARIANTS.length];
  const lap = Math.floor(k / (BRANDS.length * VARIANTS.length));
  const price = Math.round(money(b[3] + r() * (b[4] - b[3])) / 10) * 10 || 10;
  const weighed = b[2] === 'KG';
  products.push({
    id: uuid(), categoryId: catId[b[0]], taxRateId: taxRates[0].id, sku: `SKU-${String(i + 1).padStart(6, '0')}`, barcode: weighed ? null : ean13(i + 1),
    name: [b[1], brand, variant, lap ? `#${lap + 1}` : ''].filter(Boolean).join(' '), unit: b[2], isWeighed: weighed,
    price, cost: Math.round(price * (0.6 + r() * 0.25)), trackStock: true, minStock: int(5, 30) * 1000, active: true,
  });
  combo++;
}

const customers = Array.from({ length: cfg.customers }, () => {
  const credit = r() < 0.3;
  return { id: uuid(), name: `${pick(NAMES)} ${pick(LASTS)} ${pick(LASTS)}`, documentType: 'DNI', documentNumber: String(int(10000000, 79999999)), phone: `9${String(int(10000000, 99999999))}`, creditLimit: credit ? money(int(2, 10) * 10) : 0, isFake: true };
});
const creditCustomers = customers.filter((c) => c.creditLimit > 0);

// ---------- movimientos ----------
const stock = new Map(); const movements = []; const sales = []; const returns = []; const shifts = []; const cashMovements = []; const creditEntries = [];
const stockOf = (id) => stock.get(id) ?? 0;
const addMove = (productId, type, qtyMilli, at, refId = null, unitCost = null) => { stock.set(productId, stockOf(productId) + qtyMilli); movements.push({ id: uuid(), productId, type, qtyMilli, at, refId, unitCost }); };
const startMs = new Date(`${cfg.end}T00:00:00-05:00`).getTime() - cfg.days * 86400000;
for (const p of products) addMove(p.id, 'OPENING', p.isWeighed ? int(20, 200) * 1000 : int(0, 300) * 1000, startMs, null, p.cost);

const owner = users[0], cashiers = users.filter((u) => u.role === 'CASHIER');
const perDay = cfg.profile === 'retail' ? [25, 60] : [70, 140];
const methodMix = [['CASH', 55], ['YAPE', 15], ['PLIN', 6], ['CARD_DEBIT', 8], ['CARD_CREDIT', 4], ['TRANSFER', 4], ['STORE_CREDIT', 5], ['MIXED', 3]];
const seqByRegister = Object.fromEntries(registers.map((x) => [x.id, 0]));
const at = (day, h, m) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00-05:00`).getTime();

for (let d = cfg.days; d >= 1; d--) {
  const dayStr = new Date(new Date(`${cfg.end}T12:00:00-05:00`).getTime() - d * 86400000).toISOString().slice(0, 10);
  const dow = new Date(`${dayStr}T12:00:00-05:00`).getDay();
  const count = Math.round(int(...perDay) * (dow === 0 || dow === 6 ? 1.3 : 1));
  const dayShifts = registers.map((reg, i) => ({ id: uuid(), registerId: reg.id, userId: cashiers[i % cashiers.length].id, openedAt: at(dayStr, 7, 55 + i), closedAt: at(dayStr, 22, 5 + i), openingCash: money(100), cashIn: 0, status: 'CLOSED' }));
  const cashSales = new Map(dayShifts.map((s) => [s.id, 0])); const cashOut = new Map(dayShifts.map((s) => [s.id, 0]));

  for (let n = 0; n < count; n++) {
    const shift = pick(dayShifts); const reg = registers.find((x) => x.id === shift.registerId);
    const ts = at(dayStr, int(8, 21), int(0, 59));
    const nLines = weighted([[1, 30], [2, 30], [3, 20], [4, 10], [5, 6], [6, 4]]);
    const used = new Set(); const items = [];
    for (let l = 0; l < nLines; l++) {
      const p = products[Math.floor(r() ** 2 * products.length)]; if (used.has(p.id)) continue; used.add(p.id);
      const qtyMilli = p.isWeighed ? int(2, 40) * 50 : (r() < 0.85 ? 1000 : int(2, 3) * 1000);
      const rate = taxRates.find((t) => t.id === p.taxRateId).rateBp;
      const lineDiscount = r() < 0.04 ? Math.round(Math.round((p.price * qtyMilli) / 1000) * 0.05) : 0;
      const c = calcLine({ unitPrice: p.price, qtyMilli, lineDiscount, rateBp: rate, pricesIncludeTax: cfg.pricesIncludeTax });
      items.push({ id: uuid(), productId: p.id, name: p.name, unitPrice: p.price, unitCost: p.cost, qtyMilli, lineDiscount, taxRateBp: rate, ...c });
    }
    const total = items.reduce((s, i) => s + i.gross, 0);
    const kind = weighted(methodMix); let payments = [];
    let customerId = null;
    if (kind === 'STORE_CREDIT') { const cu = pick(creditCustomers); if (cu) { customerId = cu.id; payments = [{ id: uuid(), methodId: pm.STORE_CREDIT.id, kind: 'STORE_CREDIT', amount: total }]; } }
    if (!payments.length && kind === 'MIXED') { const part = Math.round((total * (0.4 + r() * 0.3)) / 10) * 10; payments = [{ id: uuid(), methodId: pm.CASH.id, kind: 'CASH', amount: part, tendered: part, change: 0 }, { id: uuid(), methodId: pm.YAPE.id, kind: 'YAPE', amount: total - part, reference: String(int(100000, 999999)) }]; }
    if (!payments.length) {
      const k2 = ['MIXED', 'STORE_CREDIT'].includes(kind) ? 'CASH' : kind;
      if (k2 === 'CASH') { const tendered = Math.max(total, Math.ceil(total / 1000) * 1000 * (r() < 0.6 ? 1 : 2)); payments = [{ id: uuid(), methodId: pm.CASH.id, kind: 'CASH', amount: total, tendered, change: tendered - total }]; }
      else payments = [{ id: uuid(), methodId: pm[k2].id, kind: k2, amount: total, reference: pm[k2].requiresReference ? String(int(100000, 999999)) : undefined }];
    }
    const cashPaid = payments.filter((p) => p.kind === 'CASH').reduce((s, p) => s + p.amount, 0);
    cashSales.set(shift.id, cashSales.get(shift.id) + cashPaid);
    const sale = { id: uuid(), number: `${reg.series}-${String(++seqByRegister[reg.id]).padStart(6, '0')}`, registerId: reg.id, shiftId: shift.id, userId: shift.userId, customerId, status: 'COMPLETED', currency: cfg.currency, pricesIncludeTax: cfg.pricesIncludeTax, subtotal: items.reduce((s, i) => s + i.net, 0), taxTotal: items.reduce((s, i) => s + i.tax, 0), discount: items.reduce((s, i) => s + i.lineDiscount, 0), roundingAdjustment: 0, total, createdAt: ts, items, payments };
    sales.push(sale);
    for (const i of items) addMove(i.productId, 'SALE', -i.qtyMilli, ts, sale.id, i.unitCost);
    if (customerId) creditEntries.push({ id: uuid(), customerId, type: 'CHARGE', amount: total, refId: sale.id, at: ts });

    if (r() < 0.015) { // devolución parcial
      const it = pick(items); const qtyMilli = Math.min(it.qtyMilli, 1000); const restock = r() < 0.7;
      const refund = Math.round((it.gross * qtyMilli) / it.qtyMilli);
      returns.push({ id: uuid(), saleId: sale.id, at: ts + 3600000, reason: pick(REASONS_RET), restock, refundKind: customerId ? 'STORE_CREDIT' : 'CASH', refund, items: [{ saleItemId: it.id, productId: it.productId, qtyMilli }] });
      if (restock) addMove(it.productId, 'RETURN_CUSTOMER', qtyMilli, ts + 3600000, sale.id, it.unitCost);
      if (!customerId) cashOut.set(shift.id, cashOut.get(shift.id) + refund);
      else creditEntries.push({ id: uuid(), customerId, type: 'ADJUSTMENT', amount: -refund, refId: sale.id, at: ts + 3600000 });
    }
  }
  for (const s of dayShifts) { // caja: egreso y arqueo
    const egreso = r() < 0.7 ? money(int(5, 40)) : 0;
    if (egreso) cashMovements.push({ id: uuid(), shiftId: s.id, type: 'OUT', amount: egreso, reason: pick(['Pago a proveedor', 'Gasto menor', 'Retiro']), at: at(dayStr, 15, 0) });
    s.expectedCash = s.openingCash + cashSales.get(s.id) - cashOut.get(s.id) - egreso;
    s.countedCash = s.expectedCash + (r() < 0.8 ? 0 : pick([-300, -100, 100, 200]));
    shifts.push(s);
  }
  if (d % 7 === 0) for (const p of products) if (stockOf(p.id) < p.minStock) addMove(p.id, 'PURCHASE', int(50, 200) * 1000, at(dayStr, 9, 0), null, p.cost);
  for (let a = int(0, 3); a > 0; a--) { const p = pick(products); addMove(p.id, pick(REASONS_ADJ), -int(1, 3) * 1000, at(dayStr, 18, 30), null, p.cost); }
}
for (const c of creditCustomers.slice(0, Math.ceil(creditCustomers.length / 3))) creditEntries.push({ id: uuid(), customerId: c.id, type: 'PAYMENT', amount: -money(int(5, 30)), at: startMs + cfg.days * 86400000 - 1000, methodKind: 'CASH' });

// ---------- validación ----------
const err = [];
for (const s of sales) {
  if (s.items.reduce((a, i) => a + i.gross, 0) !== s.total) err.push(`total ${s.number}`);
  if (s.payments.reduce((a, p) => a + p.amount, 0) < s.total) err.push(`pagos ${s.number}`);
  if (s.items.some((i) => i.net + i.tax !== i.gross)) err.push(`impuesto ${s.number}`);
}
if (new Set(sales.map((s) => s.number)).size !== sales.length) err.push('tickets duplicados');
if (err.length) { console.error('Validación FALLÓ:', err.slice(0, 5)); process.exit(1); }

const dataset = { meta: { generator: 'tools/seed', profile: cfg.profile, seed: cfg.seed, end: cfg.end, days: cfg.days, note: 'Datos ficticios solo para pruebas' }, store, taxRates, paymentMethods, categories, users, registers, products, customers, shifts, cashMovements, sales, returns, stockMovements: movements, creditEntries };
mkdirSync(dirname(cfg.out), { recursive: true });
writeFileSync(cfg.out, JSON.stringify(dataset));
const payMix = {}; for (const s of sales) for (const p of s.payments) payMix[p.kind] = (payMix[p.kind] ?? 0) + 1;
console.log(`OK → ${cfg.out}\n  perfil=${cfg.profile} semilla=${cfg.seed} productos=${products.length} clientes=${customers.length} ventas=${sales.length} devoluciones=${returns.length} movimientos=${movements.length} turnos=${shifts.length}\n  pagos=${JSON.stringify(payMix)}\n  validación: totales, pagos, impuestos y tickets únicos ✔`);
