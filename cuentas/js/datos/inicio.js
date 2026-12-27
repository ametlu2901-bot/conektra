// Enlaza Cuentas — datos: parte «inicio» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { cuentaDeGasto } from '../contabilidad.js?v=4d2ad3a8';
import { banco, trabaDeCuadre } from './banco.js?v=1ff82016';
import { bandeja } from './bandeja.js?v=1ff82016';
import { D, centavos, enSupabase, escribir, guardar, negocio, nid, rol, sb, uuid, version } from './base.js?v=1ff82016';
import { CATEGORIAS, FECHA, FECHA_ANTIGUA, FECHA_HECHA, anotar, historial, marcarAnulado } from './catalogo.js?v=1ff82016';
import { clientes, cobranzas } from './clientes.js?v=1ff82016';
import { extracto, guardarExtracto } from './conciliacion.js?v=1ff82016';
import { activos, anularActivo } from './impuestos.js?v=1ff82016';
import { conteos } from './inventario.js?v=1ff82016';
import { agregarAsiento, asientosManuales, equipo } from './libros.js?v=1ff82016';
import { planillas } from './planilla.js?v=1ff82016';
import { anularGasto, anularVenta, limpiarGasto, limpiarVenta, mesCerrado } from './movimientos.js?v=1ff82016';
import { notas } from './notas.js?v=1ff82016';
import { pagos, proveedores } from './proveedores.js?v=1ff82016';
// ------------------------------------------------------------------ descargar todo (los datos son del negocio)
/** Copia completa de los datos del negocio (todo lo que Enlaza Cuentas tiene de él), para guardarla o llevarla a otro sistema. */
export function copiaCompleta() {
  const { equipo: _e, ...todo } = D ?? {};
  return { negocio: D?.negocio ?? null, generado: new Date().toISOString(), version: 1, ...todo, historial: historial() };
}

// ------------------------------------------------------------------ categorías de gasto propias
/** Las categorías: las de siempre más las propias del negocio (activas). */
export const categorias = () => [...CATEGORIAS.filter(c => !(D?.categorias ?? []).some(x => x.nombre === c && x.activa === false)), ...(D?.categorias ?? []).filter(c => c.activa !== false && !CATEGORIAS.includes(c.nombre)).map(c => c.nombre)];
/** A qué cuenta va cada categoría (la propia si se cambió; si no, la de siempre). */
export const cuentaDeCategoria = nombre => (D?.categorias ?? []).find(c => c.nombre === nombre && c.activa !== false)?.cuenta ?? cuentaDeGasto(nombre);
export function guardarCategoria({ nombre, cuenta }) {
  nombre = String(nombre ?? '').trim().slice(0, 60);
  if (!nombre) return { error: 'Ponle un nombre a la categoría.' };
  if (!/^[15]\d{3}(-\d{2})?$/.test(cuenta ?? '')) return { error: 'Elige una cuenta de gasto (5…) o de activo (1…).' };
  D.categorias ??= [];
  const ya = D.categorias.find(c => c.nombre.toLowerCase() === nombre.toLowerCase());
  if (ya) nombre = ya.nombre;   // «luz» y «Luz» son la misma
  const antes = ya ? { ...ya } : null;
  if (ya) Object.assign(ya, { cuenta, activa: true }); else D.categorias.push({ nombre, cuenta, activa: true });
  anotar('categorias_gasto', nombre, ya ? 'cambiar' : 'crear', antes, { nombre, cuenta });
  enSupabase(escribir('categorias_gasto').upsert({ negocio_id: nid(), nombre, cuenta, activa: true }));
  guardar(); return { ok: true };
}

// ------------------------------------------------------------------ saldos iniciales (apertura)
export const apertura = () => asientosManuales().find(a => String(a.descripcion).startsWith('Saldos iniciales al ')) ?? null;
/** El primer día con algo registrado (sin los saldos iniciales): los saldos iniciales van antes de ese día. */
export function primerRegistro() {
  const L = [...(D?.ventas ?? []), ...(D?.gastos ?? []), ...banco(), ...asientosManuales(), ...pagos(), ...cobranzas(), ...notas(),
    ...planillas().filter(p => p.estado === 'aprobada'), ...conteos().filter(c => c.estado === 'aprobado'), ...(D?.activos ?? [])];
  return L.filter(x => !x.anulado_el && !x.apertura && x.fecha).map(x => x.fecha).sort()[0] ?? '';
}
export const diaAntes = f => new Date(Date.parse(`${f}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);
const enPalabras = f => new Date(`${f}T12:00:00Z`).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Las cuentas que se cargan con una sola cifra: [campo, cuenta, de qué lado]. El ITBMS va aparte (puede ser a favor). */
export const CUENTAS_APERTURA = [['itbmsRetenidoClientes', '1105', 'debe'], ['adelantos', '1106', 'debe'], ['css', '2103', 'haber'], ['prestamos', '2104', 'haber'], ['isr', '2105', 'haber'],
  ['itbmsRetenido', '2106', 'haber'], ['isrEmpleados', '2107', 'haber'], ['prestaciones', '2108', 'haber'], ['salarios', '2109', 'haber'], ['capital', '3101', 'haber']];
/**
 * Carga los saldos con que el negocio empieza en Enlaza Cuentas: un asiento de apertura (lo que falta para cuadrar va a
 * Utilidades retenidas) y, para poder cobrarlas o pagarlas, las facturas pendientes y los activos que ya tenía.
 * datos = { fecha, bancos: { [cuenta]: saldo }, caja, clientes: [{ cliente, cliente_ruc, monto, fecha, vence }],
 *           proveedores: [{ proveedor, proveedor_ruc, monto, fecha, vence }], activos: [{ nombre, fecha, costo, vida_total, depreciado }],
 *           itbms (+ por pagar, − a favor) y las de CUENTAS_APERTURA (prestamos, capital, css, salarios…) }
 */
export function cargarApertura(datos) {
  if (apertura()) return { error: 'Los saldos iniciales ya se cargaron. Para cambiarlos, anula el asiento de apertura en Libros.' };
  const f = datos.fecha;
  if (!FECHA_HECHA.test(f ?? '')) return { error: 'Pon la fecha de los saldos (el día antes de empezar con Enlaza Cuentas).' };
  if (mesCerrado(f)) return { error: 'Ese mes está cerrado.' };
  const primero = primerRegistro();
  if (primero && f >= primero) return { error: `Ya hay cosas registradas desde el ${enPalabras(primero)}. Los saldos iniciales van con una fecha anterior: a más tardar el ${enPalabras(diaAntes(primero))}.` };
  const n = v => Math.abs(centavos(+v || 0));
  const lineas = [], debe = (cuenta, m) => { if (n(m)) lineas.push({ cuenta, debe: n(m), haber: 0 }); }, haber = (cuenta, m) => { if (n(m)) lineas.push({ cuenta, debe: 0, haber: n(m) }); };
  for (const [cuenta, saldo] of Object.entries(datos.bancos ?? {})) { const v = centavos(+saldo || 0); if (v > 0) debe(cuenta, v); else if (v < 0) haber(cuenta, v); }
  debe('1101', datos.caja);
  debe('1107', datos.inventario);
  const cli = (datos.clientes ?? []).filter(x => String(x.cliente ?? '').trim() && n(x.monto)), prv = (datos.proveedores ?? []).filter(x => String(x.proveedor ?? '').trim() && n(x.monto));
  const act = (datos.activos ?? []).filter(x => String(x.nombre ?? '').trim() && n(x.costo));
  debe('1103', cli.reduce((s, x) => s + n(x.monto), 0));
  debe('1201', act.reduce((s, x) => s + n(x.costo), 0));
  haber('1202', act.reduce((s, x) => s + n(x.depreciado), 0));
  haber('2101', prv.reduce((s, x) => s + n(x.monto), 0));
  for (const [campo, cuenta, lado] of CUENTAS_APERTURA) (lado === 'debe' ? debe : haber)(cuenta, datos[campo]);
  const itb = centavos(+datos.itbms || 0); if (itb > 0) haber('2102', itb); else if (itb < 0) debe('1104', itb);
  const d = centavos(lineas.reduce((s, l) => s + l.debe - l.haber, 0));
  if (d > 0) haber('3102', d); else if (d < 0) debe('3102', d);   // lo que falta para cuadrar: utilidades (o pérdidas) acumuladas
  if (lineas.length < 2) return { error: 'Escribe al menos un saldo.' };
  for (const x of act) if (!(+x.vida_total > 0) || n(x.depreciado) >= n(x.costo)) return { error: `Revisa la vida útil y lo depreciado de «${x.nombre}».` };
  const r = agregarAsiento({ fecha: f, descripcion: `Saldos iniciales al ${f}`, lineas }); if (r.error) return r;
  // facturas pendientes de ese día (no son ventas ni gastos del período)
  const vs = cli.map(x => ({ id: uuid(), ...limpiarVenta({ ...x, forma: 'credito', fecha: FECHA.test(x.fecha ?? '') && x.fecha <= f ? x.fecha : f, vence: x.vence, concepto: 'Saldo inicial' }), itbms: 0, origen: 'apertura', referencia: '', apertura: true }));
  const gs = prv.map(x => ({ id: uuid(), ...limpiarGasto({ ...x, forma: 'credito', fecha: FECHA.test(x.fecha ?? '') && x.fecha <= f ? x.fecha : f, vence: x.vence, concepto: 'Saldo inicial', categoria: 'Otros' }), itbms: 0, apertura: true }));
  for (const v of vs) if (v.vence < v.fecha) v.vence = v.fecha;
  for (const g of gs) if (g.vence < g.fecha) g.vence = g.fecha;
  if (vs.length) { D.ventas.push(...vs); enSupabase(escribir('ventas').insert(vs.map(v => ({ ...v, negocio_id: nid() })))); }
  if (gs.length) { D.gastos.push(...gs); enSupabase(escribir('gastos').insert(gs.map(g => ({ ...g, negocio_id: nid() })))); }
  // activos que ya tenía: siguen depreciándose desde la apertura con los meses que les faltan
  const meses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
  const as = act.map(x => {
    const usados = FECHA_ANTIGUA.test(x.fecha ?? '') ? Math.max(0, meses(x.fecha, f)) : 0;
    return { id: uuid(), nombre: String(x.nombre).trim().slice(0, 80), fecha: f, costo: n(x.costo), vida_meses: Math.max(1, Math.round(+x.vida_total) - usados), valor_residual: 0, cuenta_activo: '1201', pagado_con: '3102', gasto_id: null, baja_el: null, nota: `Comprado el ${x.fecha || 'antes de la apertura'}`, apertura: true, depreciacion_inicial: n(x.depreciado) };
  });
  if (as.length) { (D.activos ??= []).push(...as); enSupabase(escribir('activos_fijos').insert(as.map(a => ({ ...a, negocio_id: nid() })))); }
  // si los saldos son de un fin de mes, el extracto del mes siguiente empieza con ese saldo
  const [a0, m0] = f.slice(0, 7).split('-').map(Number);
  if (new Date(Date.UTC(a0, m0, 0)).toISOString().slice(0, 10) === f) {
    const sig = new Date(Date.UTC(a0, m0, 1)).toISOString().slice(0, 7);
    for (const [cuenta, saldo] of Object.entries(datos.bancos ?? {})) if (String(saldo ?? '').trim() !== '') guardarExtracto(cuenta, sig, { saldo_inicial: +saldo, saldo_final: extracto(cuenta, sig).saldo_final ?? null });
  }
  guardar(); return { asiento: r.asiento, clientes: vs.length, proveedores: gs.length, activos: as.length };
}

/** Anula los saldos iniciales completos: el asiento y las facturas pendientes y los activos que nacieron con él. Así se
    pueden volver a cargar sin que nada quede duplicado. Si una de esas facturas ya tiene cobros o pagos, primero hay que anularlos. */
export function anularApertura(motivo) {
  const a = apertura(); if (!a) return { error: 'No hay saldos iniciales cargados.' };
  motivo = String(motivo ?? '').trim(); if (motivo.length < 3) return { error: 'Escribe por qué se anulan.' };
  if (mesCerrado(a.fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const vs = (D.ventas ?? []).filter(v => v.apertura && !v.anulado_el), gs = (D.gastos ?? []).filter(g => g.apertura && !g.anulado_el), as = (D.activos ?? []).filter(x => x.apertura && !x.anulado_el);
  for (const v of vs) if (cobranzas().some(c => c.venta_id === v.id) || notas().some(n => n.ref_id === v.id)) return { error: `La factura de ${v.cliente} ya tiene cobros o notas de crédito: anúlalos primero.` };
  for (const g of gs) if (pagos().some(p => p.gasto_id === g.id) || notas().some(n => n.ref_id === g.id)) return { error: `La factura de ${g.proveedor} ya tiene pagos o notas de crédito: anúlalos primero.` };
  // antes de anular nada: que ninguno quede a medias por estar cuadrado con el banco
  for (const id of [...vs.map(v => v.id), ...gs.map(g => g.id), ...as.map(x => `af-${x.id}`)]) { const traba = trabaDeCuadre(id); if (traba) return { error: traba }; }
  for (const v of vs) { const r = anularVenta(v.id, motivo); if (r.error) return r; }
  for (const g of gs) { const r = anularGasto(g.id, motivo); if (r.error) return r; }
  for (const x of as) { const r = anularActivo(x.id, motivo); if (r.error) return r; }
  const r = marcarAnulado(D.asientos ?? [], 'asientos', a.id, motivo); if (r.error) return r;
  guardar(); return { ok: true, ventas: vs.length, gastos: gs.length, activos: as.length };
}

// ------------------------------------------------------------------ guía de inicio
/** Lo que conviene hacer al empezar, con lo que ya está hecho. */
export function guiaDeInicio() {
  let fiscal = false; try { fiscal = localStorage.getItem(`cuadre-fiscal-${D?.negocio?.id}`) === '1'; } catch (_) {}
  return [
    { id: 'fiscal', ok: fiscal || !!D?.negocio?.cobra_itbms, texto: 'Confirma tu configuración fiscal', ayuda: 'Si tus precios incluyen ITBMS y si eres persona natural o jurídica.', accion: 'fiscal' },
    { id: 'apertura', ok: !!apertura(), texto: 'Carga tus saldos iniciales', ayuda: 'Lo que tenías el día antes de empezar: banco, caja, lo que te deben y lo que debes.', accion: 'apertura' },
    { id: 'cuentas', ok: (D?.cuentas ?? []).length > 0, texto: 'Agrega tus cuentas bancarias', ayuda: 'Corriente, ahorros, Yappy…: cada una con sus movimientos.', ir: '#/banco' },
    { id: 'documentos', ok: bandeja().length > 0, texto: 'Importa tus primeros documentos', ayuda: 'Súbelos o conecta tu correo de facturas: la IA los lee y tú los revisas.', ir: '#/bandeja' },
    { id: 'extracto', ok: banco().length > 0, texto: 'Sube el extracto del banco', ayuda: 'Excel o CSV: cada movimiento se cuadra con tus ventas y gastos.', ir: '#/banco' },
    { id: 'contador', ok: rol() === 'contador' || equipo().contadores.length > 0 || equipo().invitaciones.length > 0, texto: 'Invita a tu contador (si tienes)', ayuda: 'Ve tus libros y estados, sin ver tus chats.', ir: '#/contador' },
  ];
}
