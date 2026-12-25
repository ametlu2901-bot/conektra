// Enlaza Cuentas — datos: parte «movimientos» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { normal } from '../revision.js?v=21894e52';
import { claveCliente, cobradoPorVenta, venceSugerido as venceCliente } from '../clientes.js?v=1871bd85';
import { tasaDe } from '../impuestos.js?v=08520527';
import { pagadoPorFactura, venceSugerido } from '../proveedores.js?v=199aeabe';
import { mismoProveedor } from '../revision.js?v=21894e52';
import { soltarCuadres, trabaDeCuadre } from './banco.js?v=cae875ac';
import { D, centavos, cliente, dineroTexto, enSupabase, guardar, hoyPanama, nid, sb, uuid } from './base.js?v=cae875ac';
import { FECHA, anotar, diferencia, fechaRara, formaGasto, formaValida, marcarAnulado } from './catalogo.js?v=cae875ac';
import { cobranzas } from './clientes.js?v=cae875ac';
import { activos } from './impuestos.js?v=cae875ac';
import { categorias } from './inicio.js?v=cae875ac';
import { notas } from './notas.js?v=cae875ac';
import { detalleProveedor, pagos } from './proveedores.js?v=cae875ac';
// ------------------------------------------------------------------ ventas (lo que entra)
export const ventas = () => (D?.ventas ?? []).filter(v => !v.anulado_el && !v.apertura);
/** También las facturas por cobrar de los saldos iniciales (no son ventas del período, pero se cobran). */
export const ventasConApertura = () => (D?.ventas ?? []).filter(v => !v.anulado_el);
// la fecha del cobro es la de Panamá: la base guarda la hora en UTC y un cobro del 31 a las 8 p. m. no es del mes siguiente
const DIA_PANAMA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Panama', year: 'numeric', month: '2-digit', day: '2-digit' });
const enPanama = f => String(f).length > 10 ? DIA_PANAMA.format(new Date(f)) : String(f);
export const cobrosCanales = () => (D?.cobros ?? []).map(c => ({ ...c, pagado_el: enPanama(c.pagado_el) }));
/** La ficha que tiene ese nombre, para cuando se anota sin RUC a alguien que se guardó con RUC. */
export const fichaPorNombre = (fichas, nombre) => { const n = normal(nombre); return n ? Object.values(fichas ?? {}).find(f => normal(f.nombre) === n) ?? null : null; };
export function limpiarVenta(v) {
  const monto = Math.max(0, centavos(v?.monto));
  const x = { fecha: FECHA.test(v?.fecha ?? '') ? v.fecha : hoyPanama(), cliente: String(v?.cliente ?? '').trim().slice(0, 80), cliente_ruc: String(v?.cliente_ruc ?? '').trim().slice(0, 40), concepto: String(v?.concepto ?? '').trim().slice(0, 160),
    sucursal: String(v?.sucursal ?? '').trim().slice(0, 60), monto, itbms: Math.min(Math.abs(centavos(v?.itbms)), monto), forma: v?.forma === 'credito' ? 'credito' : formaValida(v?.forma), vence: null, numero_factura: String(v?.numero_factura ?? '').trim().slice(0, 40), tasa_itbms: undefined };
  x.tasa_itbms = [7, 10, 15].includes(+v?.tasa_itbms) || (+v?.tasa_itbms === 0 && v?.tasa_itbms !== '' && v?.tasa_itbms != null && !x.itbms) ? +v.tasa_itbms : tasaDe(x);   // tasa 0 con ITBMS: se deduce
  if (x.forma === 'credito') x.vence = FECHA.test(v?.vence ?? '') && v.vence >= x.fecha ? v.vence : venceCliente(x.fecha, (D?.clientes?.[claveCliente(x)] ?? fichaPorNombre(D?.clientes, x.cliente))?.dias_credito);
  return x;
}
export const cierres = () => D?.cierres ?? [];
/** El último mes cerrado. De ahí para atrás no se toca nada: registrar en un mes anterior que quedó abierto también
    cambiaría los saldos de los meses ya cerrados. La base exige lo mismo (migración 043). */
export const ultimoCierre = () => cierres().reduce((a, m) => m > a ? m : a, '');
export const mesCerrado = f => { const m = String(f || '').slice(0, 7); return !!m && m <= ultimoCierre(); };
/** La foto que se guardó al cerrar el mes que bloquea esa fecha (categorías → cuenta, ITBMS de canales), o null si está abierta. */
export const fotoDeCierre = f => { const m = String(f || '').slice(0, 7); const c = cierres().filter(x => x >= m).sort()[0]; return c ? D?.fotos?.[c] ?? null : null; };
const huellaVenta = v => [v.fecha, normal(v.cliente), centavos(v.monto), normal(v.concepto), normal(v.sucursal)].join('|');
/** Con evitarRepetidos (al importar un archivo) deja fuera las que ya están, y lo dice en nuevas.repetidas. */
export function agregarVentas(lista, origen = 'manual', { evitarRepetidos = false } = {}) {
  let nuevas = lista.filter(v => !fechaRara(v?.fecha)).map(v => ({ id: uuid(), ...limpiarVenta(v), origen, referencia: String(v?.referencia ?? '').slice(0, 60) })).filter(v => v.monto > 0 && !mesCerrado(v.fecha));
  let repetidas = 0;
  if (evitarRepetidos) {
    // con referencia manda la referencia; sin ella, se descarta solo lo que ya había: dos ventas iguales en un mismo archivo son dos
    const referencias = new Set(), hay = new Map();
    for (const v of ventas()) { if (v.referencia && v.origen === origen) referencias.add(v.referencia); hay.set(huellaVenta(v), (hay.get(huellaVenta(v)) ?? 0) + 1); }
    nuevas = nuevas.filter(v => {
      const k = huellaVenta(v), queda = hay.get(k) ?? 0, esta = v.referencia ? referencias.has(v.referencia) : queda > 0;
      if (!v.referencia && queda) hay.set(k, queda - 1);
      if (esta) repetidas++;
      return !esta;
    });
  }
  nuevas.repetidas = repetidas;
  if (!nuevas.length) return nuevas;
  D.ventas.push(...nuevas);
  enSupabase(sb?.from('ventas').insert(nuevas.map(v => ({ ...v, negocio_id: nid() }))));
  for (const v of nuevas) anotar('ventas', v.id, 'crear', null, v);
  guardar(); return nuevas;
}
/** ¿El cambio mueve dinero distinto del que el banco cuadró? (otro total, o ya no pasa por el banco) */
const cambiaElDinero = (x, c) => (c?.monto !== undefined && Math.abs(centavos(c.monto)) !== x.monto) || (['credito', 'efectivo'].includes(c?.forma) && c.forma !== x.forma);
export function editarVenta(vid, cambios) {
  const v = ventas().find(x => x.id === vid); if (!v || !['manual', 'archivo', 'correo'].includes(v.origen) || mesCerrado(v.fecha) || mesCerrado(cambios?.fecha)) return null;
  if (fechaRara(cambios?.fecha)) return { error: fechaRara(cambios.fecha) };
  const ya = cobradoPorVenta(cobranzas()).get(vid) ?? 0;
  if (ya && ((cambios?.forma ?? v.forma) !== 'credito' || Math.abs(centavos(cambios?.monto ?? v.monto)) < ya)) return { error: `Esta venta ya tiene cobros (${dineroTexto(ya)}): sigue a crédito y el total no puede ser menor.` };
  const suelta = cambiaElDinero(v, cambios), traba = suelta && trabaDeCuadre(vid);
  if (traba) return { error: traba };
  const antes = { ...v };
  Object.assign(v, limpiarVenta({ ...v, ...cambios }));
  const dif = diferencia(antes, v); if (dif) anotar('ventas', vid, 'cambiar', dif.antes, dif.despues);
  const { id: _i, origen: _o, referencia: _r, anulado_el: _a, anulado_por: _ap, motivo_anulacion: _m, ...datos } = v;
  enSupabase(sb?.from('ventas').update(datos).eq('id', vid)); guardar(); if (suelta) soltarCuadres(vid); return v;
}
/** Anular una venta (no se borra: queda en la historia con su motivo). */
export function anularVenta(vid, motivo) {
  if (cobranzas().some(c => c.venta_id === vid)) return { error: 'Esta venta tiene cobros: anula primero los cobros.' };
  if (notas().some(n => n.ref_id === vid)) return { error: 'Esta venta tiene notas de crédito: anúlalas primero.' };
  const traba = trabaDeCuadre(vid); if (traba) return { error: traba };
  const r = marcarAnulado(D?.ventas ?? [], 'ventas', vid, motivo); if (r.error) return r;
  soltarCuadres(vid);
  guardar(); return r;
}

// ------------------------------------------------------------------ gastos (lo que sale)
export const gastos = () => (D?.gastos ?? []).filter(g => !g.anulado_el && !g.apertura);
/** También las facturas por pagar de los saldos iniciales (no son gastos del período, pero se pagan). */
export const gastosConApertura = () => (D?.gastos ?? []).filter(g => !g.anulado_el);
export function limpiarGasto(g) {
  const monto = Math.max(0, centavos(g?.monto));
  const x = { fecha: FECHA.test(g?.fecha ?? '') ? g.fecha : hoyPanama(), proveedor: String(g?.proveedor ?? '').trim().slice(0, 80), proveedor_ruc: String(g?.proveedor_ruc ?? '').trim().slice(0, 40), concepto: String(g?.concepto ?? '').trim().slice(0, 160),
    categoria: categorias().includes(g?.categoria) ? g.categoria : 'Otros', monto, itbms: Math.min(Math.abs(centavos(g?.itbms)), monto), forma: formaGasto(g?.forma), vence: null, numero_factura: String(g?.numero_factura ?? '').trim().slice(0, 40), tasa_itbms: undefined };
  x.tasa_itbms = [7, 10, 15].includes(+g?.tasa_itbms) || (+g?.tasa_itbms === 0 && g?.tasa_itbms !== '' && g?.tasa_itbms != null && !x.itbms) ? +g.tasa_itbms : tasaDe(x);
  if (x.forma === 'credito') x.vence = FECHA.test(g?.vence ?? '') && g.vence >= x.fecha ? g.vence : venceSugerido(x.fecha, detalleProveedor(x)?.dias_credito);
  return x;
}
const numFactura = n => String(n ?? '').replace(/[^0-9a-z]/gi, '').toUpperCase().replace(/^0+/, '');
/** Las «huellas» de un gasto para saber si ya está: proveedor + número de factura, y proveedor + fecha + monto. */
const huellas = g => { const p = String(g.proveedor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(), n = numFactura(g.numero_factura); return { num: n ? `${p}|f:${n}` : '', dia: `${p}|${g.fecha}|${centavos(g.monto)}` }; };
/** El gasto ya registrado con ese proveedor y ese número de factura, si lo hay. */
export const facturaRepetida = g => { const n = numFactura(g?.numero_factura); return n ? gastos().find(x => numFactura(x.numero_factura) === n && mismoProveedor(x, g)) ?? null : null; };
/** Agrega gastos. Con evitarRepetidos (al importar un archivo) deja fuera los que ya están, y lo dice en nuevos.repetidos. */
export function agregarGastos(lista, { evitarRepetidos = false } = {}) {
  let nuevos = lista.filter(g => !fechaRara(g?.fecha)).map(g => ({ id: uuid(), ...limpiarGasto(g) })).filter(g => g.monto > 0 && !mesCerrado(g.fecha));
  let repetidos = 0;
  if (evitarRepetidos) {
    // con número manda el número; si a alguno de los dos le falta, se compara proveedor, fecha y monto
    const nums = new Set(), dias = new Set(), diasSinNum = new Set();
    const apuntar = g => { const k = huellas(g); dias.add(k.dia); if (k.num) nums.add(k.num); else diasSinNum.add(k.dia); };
    gastos().forEach(apuntar);
    nuevos = nuevos.filter(g => { const k = huellas(g); if (k.num ? nums.has(k.num) || diasSinNum.has(k.dia) : dias.has(k.dia)) { repetidos++; return false; } apuntar(g); return true; });
  }
  nuevos.repetidos = repetidos;
  if (!nuevos.length) return nuevos;
  D.gastos.push(...nuevos);
  enSupabase(sb?.from('gastos').insert(nuevos.map(g => ({ ...g, negocio_id: nid() }))));
  for (const g of nuevos) anotar('gastos', g.id, 'crear', null, g);
  guardar(); return nuevos;
}
export function editarGasto(gid, cambios) {
  const g = gastos().find(x => x.id === gid); if (!g || mesCerrado(g.fecha) || mesCerrado(cambios?.fecha)) return null;
  if (fechaRara(cambios?.fecha)) return { error: fechaRara(cambios.fecha) };
  const ya = pagadoPorFactura(pagos()).get(gid) ?? 0;
  if (ya && (formaGasto(cambios?.forma ?? g.forma) !== 'credito' || Math.abs(centavos(cambios?.monto ?? g.monto)) < ya)) return { error: `Esta factura ya tiene pagos (${dineroTexto(ya)}): sigue a crédito y el total no puede ser menor.` };
  const suelta = cambiaElDinero(g, cambios), traba = suelta && trabaDeCuadre(gid);
  if (traba) return { error: traba };
  const antes = { ...g };
  Object.assign(g, limpiarGasto({ ...g, ...cambios }));
  const dif = diferencia(antes, g); if (dif) anotar('gastos', gid, 'cambiar', dif.antes, dif.despues);
  const { id: _i, anulado_el: _a, anulado_por: _ap, motivo_anulacion: _m, ...datos } = g;
  enSupabase(sb?.from('gastos').update(datos).eq('id', gid)); guardar(); if (suelta) soltarCuadres(gid); return g;
}
/** Anular un gasto (no se borra: queda en la historia con su motivo). */
export function anularGasto(gid, motivo) {
  if (pagos().some(p => p.gasto_id === gid)) return { error: 'Esta factura tiene pagos: anula primero los pagos.' };
  if (notas().some(n => n.ref_id === gid)) return { error: 'Esta factura tiene notas de crédito: anúlalas primero.' };
  if (activos().some(a => a.gasto_id === gid)) return { error: 'Con este gasto se registró un activo fijo: anula primero el activo (Libros → Activos fijos).' };
  const traba = trabaDeCuadre(gid); if (traba) return { error: traba };
  const r = marcarAnulado(D?.gastos ?? [], 'gastos', gid, motivo); if (r.error) return r;
  soltarCuadres(gid);
  guardar(); return r;
}
