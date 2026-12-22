/* Liquidaciones de las plataformas (delivery, vales…): los estados de cuenta que manda cada plataforma se leen en el
   navegador (el zip que baja su portal, o los PDF sueltos) y cada depósito se cuadra con su período. Sin librerías: el zip
   se abre con su directorio central y los PDF guardan el texto comprimido (Flate) y entre paréntesis.
   Cada plataforma tiene su lector (LECTORES): hoy PedidosYa. Para sumar otra basta escribir su lector, que devuelva el
   mismo resumen ({ plataforma, desde, hasta, ventas, servicios, cargos, publicidad, reintegros, ajustes, impuestos, total, pago });
   el cuadre y la pantalla son los mismos para todas.
   El cuadre: el depósito = las ventas que reporta la plataforma − lo que retuvo. Esas ventas se cubren con las ventas de la
   caja de ese período; lo retenido va a comisiones (5107) y el impuesto en comisiones al crédito fiscal (1104), con los
   montos exactos del estado. Si en la caja hay menos ventas que las que reporta la plataforma, el período no se cuadra:
   se avisa. Lo que la caja tiene de más (pedidos rechazados) queda sin cuadrar. */
import { nombrePlataforma, plataformaDe } from './banco.js?v=c7cfe077';

// ------------------------------------------------------------------ zip y PDF
async function inflar(bytes, formato) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(formato));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/** Los archivos de un zip: [{ nombre, bytes }] (solo guardados o comprimidos con deflate, que es lo normal). */
export async function abrirZip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), salida = [];
  let fin = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('Ese archivo no es un zip.');
  let p = dv.getUint32(fin + 16, true);
  const total = dv.getUint16(fin + 10, true), dec = new TextDecoder();
  for (let k = 0; k < total && dv.getUint32(p, true) === 0x02014b50; k++) {
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true), ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    const nombre = dec.decode(bytes.subarray(p + 46, p + 46 + ln));
    const ini = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true), datos = bytes.subarray(ini, ini + tam);
    if (!nombre.endsWith('/')) salida.push({ nombre, bytes: metodo === 0 ? datos : metodo === 8 ? await inflar(datos, 'deflate-raw') : null });
    p += 46 + ln + le + lc;
  }
  return salida.filter(a => a.bytes);
}
const latin1 = new TextDecoder('latin1');
/** Los textos de un PDF en orden (lo que va en «( … ) Tj»), con los escapes de PDF resueltos. */
export async function textosPdf(bytes) {
  const crudo = latin1.decode(bytes), textos = [];
  const re = /stream\r?\n/g; let m;
  while ((m = re.exec(crudo))) {
    const ini = m.index + m[0].length, fin = crudo.indexOf('endstream', ini);
    if (fin < 0) break;
    let hasta = fin; while (hasta > ini && (bytes[hasta - 1] === 10 || bytes[hasta - 1] === 13)) hasta--;   // sin el salto antes de «endstream»
    let contenido;
    try { contenido = latin1.decode(await inflar(bytes.subarray(ini, hasta), 'deflate')); } catch (_) { continue; }
    for (const t of contenido.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)) textos.push(t[1].replace(/\\([0-7]{1,3}|.)/g, (_, x) => /^[0-7]+$/.test(x) ? String.fromCharCode(parseInt(x, 8)) : ({ n: '\n', r: '\r', t: '\t' }[x] ?? x)).trim());
    re.lastIndex = fin;
  }
  return textos;
}

// ------------------------------------------------------------------ el estado semanal
const numero = s => { const x = /\$\s*(-?[\d.]+,\d\d)/.exec(s ?? ''); return x ? Number(x[1].replace(/\./g, '').replace(',', '.')) : null; };
const iso = (d, m, a) => `${a}-${m}-${d}`;
/** PedidosYa: de los textos de un PDF, su estado de cuenta semanal (o null si no lo es). */
export function estadoPedidosYa(textos) {
  const per = textos.map(t => /Per.odo del (\d\d)\/(\d\d)\/(\d{4}) al (\d\d)\/(\d\d)\/(\d{4})/.exec(t)).find(Boolean);
  if (!per || !textos.some(t => /PedidosYa/i.test(t))) return null;
  const valor = (nombre, desde = 0) => { const i = textos.findIndex((t, k) => k >= desde && t === nombre); return i < 0 ? null : numero(textos[i + 1]); };
  const r = textos.indexOf('Resumen'), det = textos.findIndex(t => /^Detalle de liquidaci/.test(t));
  const e = {
    plataforma: 'PedidosYa', desde: iso(per[1], per[2], per[3]), hasta: iso(per[4], per[5], per[6]),
    ventas: valor('Ventas netas', r), servicios: valor('Servicios PedidosYa', r), cargos: valor('Cargos operativos', r),
    publicidad: valor(textos.find(t => /^Publicidad dentro/.test(t)), r), reintegros: valor('Reintegros', r),
    ajustes: valor(textos.find(t => /^Ajustes de liquidaci/.test(t)), r), impuestos: valor('Impuestos', r), total: valor('Total', r),
    en_app: valor(textos.find(t => /^Ventas netas con pago en la aplicaci/.test(t)), det), fuera_app: valor(textos.find(t => /^Ventas netas con pago por fuera de la aplicaci.n$/.test(t)), det),
  };
  const pago = textos.map(t => /El d.a (\d\d)\/(\d\d) procesaremos/.exec(t)).find(Boolean);
  if (pago) { const a = Number(e.hasta.slice(0, 4)) + (pago[2] < e.hasta.slice(5, 7) ? 1 : 0); e.pago = iso(pago[1], pago[2], a); } else e.pago = null;
  for (const k of ['ventas', 'servicios', 'cargos', 'publicidad', 'reintegros', 'ajustes', 'impuestos', 'total']) if (e[k] === null) e[k] = 0;
  const suma = e.ventas + e.servicios + e.cargos + e.publicidad + e.reintegros + e.ajustes + e.impuestos;
  if (!(e.ventas > 0) || Math.abs(suma - e.total) > 0.011) return null;   // si no suma, no se adivina
  return e;
}
/** Los lectores de estados de cuenta, uno por plataforma. */
export const LECTORES = [estadoPedidosYa];
export const PLATAFORMAS_CON_LECTOR = ['PedidosYa'];
const RETENIDO = ['servicios', 'cargos', 'publicidad', 'reintegros', 'ajustes', 'impuestos'];
/** Un resumen que viene de la IA: se vuelve a revisar aquí (fechas, signos y que sume); si no, null. */
export function revisarEstado(e) {
  if (!e) return null;
  const n = x => Math.round((Number(x) || 0) * 100) / 100, f = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x ?? '')) ? String(x) : '';
  const r = { plataforma: nombrePlataforma(String(e.plataforma ?? '')) || String(e.plataforma ?? '').trim().slice(0, 30), desde: f(e.desde), hasta: f(e.hasta), pago: f(e.pago) || null, ventas: n(e.ventas), total: n(e.total), en_app: null, fuera_app: null };
  for (const k of RETENIDO) r[k] = n(e[k]);
  const suma = r.ventas + RETENIDO.reduce((a, k) => a + r[k], 0);
  return r.plataforma.length >= 2 && r.desde && r.hasta >= r.desde && r.ventas > 0 && r.total > 0 && Math.abs(suma - r.total) <= 0.015 ? r : null;
}
const MAX_IA = 20;
/**
 * Lee lo que suba el negocio (zip del portal o PDF sueltos) y devuelve { estados, ignorados, conIA, sinLeer }.
 * conIA(pdf): para los PDF que ningún lector reconoce, la IA del servidor (hasta MAX_IA por vez); devuelve un resumen o null.
 */
export async function leerEstados(archivos, { conIA = null } = {}) {
  const estados = [], ignorados = []; let leidosIA = 0, sinLeer = 0;
  const pdfs = [];
  for (const a of archivos) {
    const bytes = new Uint8Array(await a.arrayBuffer()), nombre = a.name ?? '';
    if (/\.zip$/i.test(nombre)) pdfs.push(...(await abrirZip(bytes)).filter(x => /\.pdf$/i.test(x.nombre)));
    else if (/\.pdf$/i.test(nombre)) pdfs.push({ nombre, bytes });
    else ignorados.push(nombre);
  }
  for (const p of pdfs) {
    if (!/statement|estado|liquidaci/i.test(p.nombre) && /invoice|factura/i.test(p.nombre)) continue;   // las facturas de comisión van aparte
    const textos = await textosPdf(p.bytes).catch(() => []);
    let e = null; for (const leer of LECTORES) { e = leer(textos); if (e) break; }
    if (!e && conIA) {
      if (leidosIA >= MAX_IA) { sinLeer++; continue; }
      leidosIA++; e = revisarEstado(await conIA({ nombre: p.nombre.split('/').pop(), textos, bytes: p.bytes }).catch(() => null));
      if (e) e.ia = true;
    }
    if (e) estados.push({ ...e, archivo: p.nombre.split('/').pop() }); else ignorados.push(p.nombre);
  }
  const unicos = new Map(estados.map(e => [`${e.plataforma}|${e.desde}`, e]));
  return { estados: [...unicos.values()].sort((a, b) => a.desde.localeCompare(b.desde)), ignorados, conIA: leidosIA, sinLeer };
}

// ------------------------------------------------------------------ el cuadre de una semana
const ct = n => Math.round(n * 100);
const masDias = (f, n) => new Date(Date.parse(f + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
// Cómo anota cada caja las ventas de una plataforma, además de su nombre: en Invu, lo de PedidosYa pagado en la app sale
// como «Pago Online» (y lo pagado fuera de la app, como «Pedidos Ya»).
const OTRAS_VENTAS = { PedidosYa: /PAGO ONLINE/i };
/** ¿Es una venta de esa plataforma en la caja? */
const simple = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const ventaDePlataforma = (v, p) => plataformaDe(v) === p || !!OTRAS_VENTAS[p]?.test(String(v.concepto ?? ''))
  || (!plataformaDe(v) && simple(p).length >= 4 && simple(`${v.cliente ?? ''} ${v.concepto ?? ''}`).includes(simple(p)));   // una plataforma que la app no conoce: por su nombre
export const depositoDePlataforma = (m, p) => m.monto > 0 && (nombrePlataforma(m.descripcion ?? '') === p || (!nombrePlataforma(m.descripcion ?? '') && simple(p).length >= 4 && simple(m.descripcion).includes(simple(p))));
/**
 * El cuadre de un período. depositos: los de la plataforma sin cuadrar · ventas: las de la plataforma sin cuadrar.
 * Devuelve { deposito, partes } o { motivo, ... } si no se puede (sin depósito, la caja tiene menos, o mucho más).
 */
export function cuadreSemana(e, depositos, ventas, { cuentaComision = '5107', cuentaItbms = '1104', margen = 0.06 } = {}) {
  const posibles = depositos.filter(m => Math.abs(m.monto - e.total) <= 5 && m.fecha > e.hasta && m.fecha <= masDias(e.hasta, 16))
    .sort((a, b) => Math.abs(a.monto - e.total) - Math.abs(b.monto - e.total) || Math.abs(Date.parse(a.fecha) - Date.parse(e.pago ?? a.fecha)) - Math.abs(Date.parse(b.fecha) - Date.parse(e.pago ?? b.fecha)));
  const deposito = posibles[0];
  if (!deposito) return { motivo: 'sin-deposito' };
  const semana = ventas.filter(v => v.fecha >= e.desde && v.fecha <= e.hasta).sort((a, b) => a.fecha.localeCompare(b.fecha) || b.monto - a.monto);
  const caja = semana.reduce((s, v) => s + ct(v.monto), 0), reporta = ct(e.ventas);
  if (caja < reporta) return { motivo: 'faltan-ventas', deposito, caja: caja / 100, reporta: e.ventas };
  if (caja > reporta * (1 + margen)) return { motivo: 'sobran-ventas', deposito, caja: caja / 100, reporta: e.ventas };
  const partes = []; let falta = reporta;
  for (const v of semana) { if (falta <= 0) break; const x = Math.min(falta, ct(v.monto)); partes.push({ tipo: 'venta', id: v.id, monto: x / 100 }); falta -= x; }
  const itbms = ct(e.impuestos), comision = ct(deposito.monto) - reporta - itbms;   // lo que retuvo la plataforma (incluye centavos que el banco movió)
  if (comision) partes.push({ tipo: 'cuenta', contra: cuentaComision, monto: comision / 100 });
  if (itbms) partes.push({ tipo: 'cuenta', contra: cuentaItbms, monto: itbms / 100 });
  return { deposito, partes, caja: caja / 100, reporta: e.ventas, sobra: (caja - reporta) / 100 };
}
