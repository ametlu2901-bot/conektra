// Enlaza Cuentas — datos: parte «libros» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { asientoValido, asientos as calcularAsientos, catalogoCompleto, cuentasPropias, numerar } from '../contabilidad.js?v=4d2ad3a8';
import { ajustesInventario } from '../inventario.js?v=6fc3b604';
import { asientoPlanilla } from '../planilla.js?v=23f845ea';
import { cobraItbms, mes } from './ajustes.js?v=1120f625';
import { banco, cuadrar, soltarCuadres, trabaDeCuadre } from './banco.js?v=1120f625';
import { D, ROLES, centavos, cliente, dineroTexto, enSupabase, escribir, guardar, hoyPanama, memo, modo, nid, rol, sb, usuario, uuid } from './base.js?v=1120f625';
import { FECHA_HECHA, ITBMS, anotar, marcarAnulado } from './catalogo.js?v=1120f625';
import { anularApertura, apertura } from './inicio.js?v=1120f625';
import { ejercicios, recurrentes } from './cierre.js?v=1120f625';
import { cobranzas } from './clientes.js?v=1120f625';
import { cobrosEnLibros, cuentaContableDe, cuentasBancarias, cuentasDeLosDocumentos } from './conciliacion.js?v=1120f625';
import { activos, compras43, itbms430 } from './impuestos.js?v=1120f625';
import { conteos, inventarioInicial, productos } from './inventario.js?v=1120f625';
import { cierres, cobrosCanales, fotoDeCierre, gastos, mesCerrado, ventas } from './movimientos.js?v=1120f625';
import { facturaDe, notas } from './notas.js?v=1120f625';
import { planillas } from './planilla.js?v=1120f625';
import { fijos, pagos } from './proveedores.js?v=1120f625';
// ------------------------------------------------------------------ contabilidad: asientos, cierre y contador
export const asientosManuales = () => (D?.asientos ?? []).filter(a => !a.anulado_el);
/** Todos los asientos (los de ventas, cobros, gastos y los de ajuste), para los libros y los estados. */
/** El catálogo completo: el base, las cuentas bancarias y las cuentas que agregó el contador. */
export function catalogo() { refrescarCuentas(); return catalogoCompleto(); }
function refrescarCuentas() {
  cuentasPropias([...cuentasBancarias().map(c => [c.cuenta_contable, `Banco · ${c.nombre}`, 'activo']), ...(D?.cuentasContables ?? []).filter(c => c.activa !== false).map(c => [c.codigo, c.nombre, c.tipo])]);
}
export function libro() { return memo('libro', libroSinMemo); }
function libroSinMemo() {
  refrescarCuentas();
  const enBanco = cuentasDeLosDocumentos();
  return numerar(calcularAsientos({
    ventas: ventas(), gastos: gastos(), manuales: asientosManuales(),
    banco: banco().filter(m => m.cuadra_tipo === 'varios' || (m.cuadra_tipo === 'otro' && m.contra_cuenta)).map(m => ({ id: m.id, fecha: m.fecha, descripcion: m.descripcion, monto: m.monto, cuenta: cuentaContableDe(m), contra: m.contra_cuenta, partes: m.partes })),
    cuentaPorRef: enBanco.cuentas, despues: enBanco.despues, activos: activos(), hasta: hoyPanama(), recurrentes: D?.recurrentes ?? [], ejercicios: ejercicios(),
    otros: [...planillas().filter(p => p.estado === 'aprobada').map(asientoPlanilla), ...ajustesInventario(conteos(), inventarioInicial()).asientos], cuentaCategoria: new Map((D?.categorias ?? []).filter(c => c.activa !== false).map(c => [c.nombre, c.cuenta])),
    fotos: cierres().filter(m => D.fotos?.[m]).map(m => ({ mes: m, ...D.fotos[m] })), isr: D?.isrAnios ?? {},
    notas: notas().map(n => { const f = facturaDe(n), compra = n.tipo === 'compra' && f;
      return { ...n, nombre: f ? (n.tipo === 'venta' ? f.cliente : f.proveedor) : '', categoria: compra ? f.categoria : '', fechaFactura: compra ? f.fecha : '', sinRuc: !!compra && !String(f.proveedor_ruc || '').trim() }; }),
    cobranzas: cobranzas().map(c => { const v = (D.ventas ?? []).find(x => x.id === c.venta_id); return { ...c, cliente: v?.cliente || '', factura: v ? `venta del ${v.fecha}` : '' }; }),
    pagos: pagos().map(p => { const g = (D.gastos ?? []).find(x => x.id === p.gasto_id); return { ...p, proveedor: g?.proveedor || '', factura: g ? `factura del ${g.fecha}` : '' }; }),
    cobros: cobrosEnLibros().map(c => ({ id: c.id, fecha: c.pagado_el, cliente: c.cliente, referencia: `#${String(c.numero ?? '').padStart(4, '0')}`, monto: c.monto, itbms: (fotoDeCierre(c.pagado_el)?.itbms_canales ?? cobraItbms()) ? centavos(c.monto * ITBMS / (1 + ITBMS)) : 0 })),
  }));
}
export function agregarAsiento({ fecha, descripcion, lineas }) {
  if (!FECHA_HECHA.test(fecha ?? '')) return { error: 'Pon una fecha válida.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado. Reábrelo primero.' };
  const v = asientoValido(lineas ?? []); if (!v.ok) return { error: v.error };   // también lo exige la base (migración 035)
  const a = { id: uuid(), fecha, descripcion: String(descripcion ?? '').trim().slice(0, 200), lineas: lineas.map(l => ({ cuenta: String(l.cuenta), debe: centavos(l.debe), haber: centavos(l.haber) })).filter(l => l.debe || l.haber) };
  D.asientos.push(a);
  enSupabase(escribir('asientos').insert({ ...a, negocio_id: nid(), creado_por: usuario?.id ?? null }));
  anotar('asientos', a.id, 'crear', null, a);
  guardar(); return { asiento: a };
}
export function anularAsiento(aid, motivo) {
  if (apertura()?.id === aid) return anularApertura(motivo);   // los saldos iniciales se anulan con sus facturas y activos
  const traba = trabaDeCuadre(`m-${aid}`); if (traba) return { error: traba };
  const r = marcarAnulado(D?.asientos ?? [], 'asientos', aid, motivo); if (!r.error) { soltarCuadres(`m-${aid}`); guardar(); } return r;
}
/** Los meses (AAAA-MM) que tienen algo en los libros (sin lo anulado ni las facturas de los saldos iniciales), en orden. */
export function mesesConDatos() {
  const s = new Set(), pon = f => { if (f) s.add(String(f).slice(0, 7)); };
  // los saldos iniciales no son un mes de trabajo: cerrar el primer mes con movimientos ya los deja cerrados
  const propios = asientosManuales().filter(a => !String(a.descripcion ?? '').startsWith('Saldos iniciales al '));
  for (const x of [...(D?.ventas ?? []), ...(D?.gastos ?? []), ...banco(), ...propios, ...pagos(), ...cobranzas(), ...notas(),
    ...planillas().filter(p => p.estado === 'aprobada'), ...conteos().filter(c => c.estado === 'aprobado')]) if (!x.anulado_el && !x.apertura) pon(x.fecha);
  for (const c of cobrosCanales()) pon(c.pagado_el);
  for (const a of activos()) { if (!a.apertura) pon(a.fecha); pon(a.baja_el); }
  const hoy = hoyPanama().slice(0, 7);
  for (const r of recurrentes()) for (let m = r.desde; m <= hoy && (!r.hasta || m <= r.hasta); m = mesSiguiente(m)) s.add(m);
  return [...s].sort();
}
const mesSiguiente = m => { const [a, mm] = m.split('-').map(Number); return new Date(Date.UTC(a, mm, 1)).toISOString().slice(0, 7); };
const nombreMesCorto = m => { const [a, mm] = m.split('-'); return `${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+mm - 1]} de ${a}`; };
/** El mes anterior a `m` que tiene algo registrado y sigue abierto (hay que cerrarlo primero), o undefined. */
export const mesPendienteAntes = m => mesesConDatos().find(x => x < m && !mesCerrado(x));
/** Lo que se guarda al cerrar un mes: a qué cuenta iba cada categoría, para que cambiarla después no reescriba lo cerrado. */
export const fotoDeHoy = () => ({ categorias: Object.fromEntries((D.categorias ?? []).filter(c => c.activa !== false).map(c => [c.nombre, c.cuenta])), itbms_canales: cobraItbms() });
/** Por qué un mes todavía no se puede cerrar (no ha terminado), o ''. */
export const sinTerminarAun = m => m < hoyPanama().slice(0, 7) ? '' : `${mayuscula(nombreMesCorto(m))} todavía no termina: se puede cerrar desde el 1 de ${nombreMesCorto(mesSiguiente(m))}.`;
const mayuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
/** Cierra un mes que ya terminó. Los meses se cierran en orden: antes tienen que estar cerrados los anteriores que tengan algo. */
export function cerrarMes(m) {
  if (!/^\d{4}-\d{2}$/.test(String(m ?? ''))) return { error: 'Ese mes no es válido.' };
  if (mesCerrado(m)) return { ok: true };
  const falta = sinTerminarAun(m); if (falta) return { error: falta };
  const abierto = mesPendienteAntes(m);
  if (abierto) return { error: `Primero cierra ${nombreMesCorto(abierto)}: los meses se cierran en orden.` };
  D.cierres.push(m); (D.fotos ??= {})[m] = fotoDeHoy(); anotar('cierres', m, 'cerrar');
  enSupabase(escribir('cierres').insert({ negocio_id: nid(), mes: m, cerrado_por: usuario?.id ?? null })); guardar(); return { ok: true };
}
/** Reabre un mes (del último cerrado hacia atrás: no se reabre uno con otro posterior cerrado). */
export function reabrirMes(m) {
  if (ejercicios().includes(+m.slice(0, 4))) return { error: `El año ${m.slice(0, 4)} está cerrado: reábrelo primero.` };
  const posterior = cierres().filter(x => x > m).sort()[0];
  if (posterior) return { error: `Primero reabre ${nombreMesCorto(posterior)}: los meses se reabren del último hacia atrás.` };
  D.cierres = cierres().filter(x => x !== m); delete D.fotos?.[m]; anotar('cierres', m, 'reabrir');
  enSupabase(escribir('cierres').delete().eq('negocio_id', nid()).eq('mes', m)); guardar(); return { ok: true };
}
/** Lo que conviene revisar antes de cerrar el mes (lista de cierre). */
export function listaDeCierre(m) {
  const R = mes(m);
  return [
    { id: 'banco', ok: R.banco.length > 0, texto: 'Subiste el extracto del banco del mes', ayuda: 'Sin extracto no se puede saber si falta algo.' },
    { id: 'cuadre', ok: R.banco.length > 0 && R.sinCuadrar === 0, texto: 'Todo el banco está cuadrado', ayuda: R.banco.length ? `${plural2(R.sinCuadrar, 'movimiento')} sin cuadrar.` : 'Primero sube el extracto.' },
    { id: 'gastos', ok: R.gastos.length > 0, texto: 'Hay gastos registrados', ayuda: 'Un mes sin gastos suele ser un mes con facturas sin subir.' },
    ...(productos().length ? [{ id: 'inventario', ok: conteos().some(c => c.estado === 'aprobado' && c.fecha.startsWith(m)), texto: 'Contaste el inventario del mes', ayuda: 'Sin el conteo, el costo de ventas queda igual a las compras del mes.' }] : []),
    { id: 'ruc', ok: R.gastos.every(g => g.proveedor_ruc || g.monto < 50), texto: 'Las facturas grandes tienen el RUC del proveedor', ayuda: `Lo pide el informe de compras de la DGI. Falta en: ${algunos(R.gastos.filter(g => !g.proveedor_ruc && g.monto >= 50).map(g => g.proveedor || g.concepto))}.` },
    ...(() => { const F = fijos(m).filter(f => f.estado !== 'llego'); return F.length || fijos(m).length ? [{ id: 'fijos', ok: !F.length, texto: 'Llegaron las facturas fijas del mes', ayuda: `Faltan: ${F.map(f => `${f.proveedor} (${dineroTexto(f.monto)})`).join(', ')}.` }] : []; })(),
    ...(planillas().some(p => p.estado === 'borrador' && p.fecha.startsWith(m)) ? [{ id: 'planilla', ok: false, texto: 'Hay una planilla del mes sin aprobar', ayuda: 'Apruébala o bórrala antes de cerrar: después ya no se podrá.' }] : []),
    (() => { const I = itbms430(m); return { id: 'itbms', ok: !I.facturasSinRuc.length, texto: `${I.aPagar ? `ITBMS del mes: ${dineroTexto(I.aPagar)} por pagar` : `ITBMS del mes: ${dineroTexto(I.saldoSiguiente)} a favor`}${I.facturasSinRuc.length ? ` · ${plural2(I.facturasSinRuc.length, 'factura')} con ITBMS sin RUC del proveedor (${dineroTexto(I.creditoSinRuc)} que no cuentan como crédito)` : ''}`, ayuda: 'Formulario 430, en o antes del 15 del mes siguiente. Agrega el RUC de esas facturas en Gastos.' }; })(),
    (() => { const F = compras43(m).filter(f => f.falta); return { id: 'compras43', ok: !F.length, texto: 'El informe de compras tiene RUC y número de factura', ayuda: `${plural2(F.length, 'compra')} sin RUC o sin número de factura: ${algunos(F.map(f => f.concepto?.startsWith('Nota de crédito') ? `nota de crédito de ${f.nombre}` : f.nombre || f.concepto))}.` }; })(),
  ];
}
export const plural2 = (n, p) => `${n} ${n === 1 ? p : p + 's'}`;
/** «A, B, C y 4 más»: los primeros nombres de una lista, sin repetir. */
const algunos = lista => { const u = [...new Set(lista.filter(Boolean))]; return u.length > 3 ? `${u.slice(0, 3).join(', ')} y ${u.length - 3} más` : u.join(', ') || 'un gasto sin nombre'; };
// el contador: el dueño lo invita por correo; al entrar con ese correo, queda con acceso solo a Enlaza Cuentas
export const equipo = () => D?.equipo ?? { invitaciones: [], contadores: [] };
export async function cargarEquipo() {
  if (modo !== 'real') return equipo();
  const [inv, con] = await Promise.all([
    sb.from('invitaciones_contador').select('*').eq('negocio_id', nid()).order('creado'),
    sb.from('contadores').select('user_id, correo, desde, rol').eq('negocio_id', nid()),
  ]);
  D.equipo = { invitaciones: inv.error ? [] : inv.data, contadores: con.error ? [] : con.data };
  return D.equipo;
}
export async function cambiarRol(userId, nuevo) {
  if (!ROLES.some(([r]) => r === nuevo)) return false;
  if (modo === 'real') { const { error } = await sb.from('contadores').update({ rol: nuevo }).eq('negocio_id', nid()).eq('user_id', userId); if (error) return false; }
  const c = equipo().contadores.find(x => x.user_id === userId); if (c) c.rol = nuevo;
  anotar('contadores', userId, 'cambiar', null, { rol: nuevo, correo: c?.correo ?? '' }); guardar(); return true;
}
export async function invitarContador(correo, rolNuevo = 'contador') {
  if (!ROLES.some(([r]) => r === rolNuevo)) rolNuevo = 'contador';
  correo = String(correo ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Escribe un correo válido.' };
  if (equipo().invitaciones.some(i => i.correo === correo)) return { error: 'Ya invitaste a ese correo.' };
  const x = { id: uuid(), correo, rol: rolNuevo, creado: new Date().toISOString(), aceptada_el: null };
  if (modo === 'real') {
    const { error } = await sb.from('invitaciones_contador').insert({ id: x.id, negocio_id: nid(), correo, ...(rolNuevo !== 'contador' ? { rol: rolNuevo } : {}) });
    if (error) return { error: 'No se pudo enviar la invitación. Inténtalo otra vez.' };
  }
  D.equipo.invitaciones.push(x); guardar(); return { invitacion: x };
}
export async function quitarInvitacion(id) {
  if (modo === 'real') { const { error } = await sb.from('invitaciones_contador').delete().eq('id', id); if (error) return false; }
  D.equipo.invitaciones = equipo().invitaciones.filter(x => x.id !== id); guardar(); return true;
}
export async function quitarContador(userId) {
  if (modo === 'real') { const { error } = await sb.from('contadores').delete().eq('negocio_id', nid()).eq('user_id', userId); if (error) return false; }
  const quitado = equipo().contadores.find(x => x.user_id === userId)?.correo?.toLowerCase();
  D.equipo.invitaciones = equipo().invitaciones.filter(i => i.correo !== quitado);
  D.equipo.contadores = equipo().contadores.filter(x => x.user_id !== userId); guardar(); return true;
}
