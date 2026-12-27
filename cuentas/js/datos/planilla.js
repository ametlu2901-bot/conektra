// Enlaza Cuentas — datos: parte «planilla» de js/datos.js (partido en módulos el 2026-12-17; la API pública sigue en js/datos.js).
import { calcularDecimo, calcularLinea, calcularLiquidacion, cuotaPatronalLey, decimoAcumulado, diasDelPeriodo, nombrePeriodo, periodoDecimo, prestaciones as calcularPrestaciones, tasasCon, tasasParaFecha, totales as totalesPlanilla } from '../planilla.js?v=23f845ea';
import { D, centavos, dineroTexto, enSupabase, escribir, guardar, hoyPanama, nid, sb, uuid, guardarAjustes } from './base.js?v=1ff82016';
import { FECHA_ANTIGUA, FECHA_HECHA, anotar, diferencia, marcarAnulado } from './catalogo.js?v=1ff82016';
import { activos } from './impuestos.js?v=1ff82016';
import { mesCerrado } from './movimientos.js?v=1ff82016';
// ------------------------------------------------------------------ planilla
/** Una fecha de salida a más de un año es un error de dedo. */
const muyLejos = f => Date.parse(f) - Date.parse(hoyPanama()) > 366 * 864e5;
export const empleados = () => D?.empleados ?? [];
export const tasasPlanilla = () => tasasCon(D?.negocio?.tasas_planilla ?? {});
/** La cuota patronal de la CSS de hoy según la ley (para mostrarla). */
export const cuotaPatronalHoy = () => cuotaPatronalLey(hoyPanama());
/** ¿El negocio ya puso su tarifa de riesgos profesionales? (si no, se usa el ejemplo de 0,98 %) */
export const riesgosPuestos = () => D?.negocio?.tasas_planilla?.riesgos !== undefined;
export function guardarTasasPlanilla(t) {
  const x = { ...(D.negocio.tasas_planilla ?? {}), ...t };
  D.negocio.tasas_planilla = x; anotar('negocios', nid(), 'cambiar', null, { tasas_planilla: x });
  guardarAjustes({ tasas_planilla: x }); guardar(); return tasasPlanilla();
}
export function guardarEmpleado(datos, id = null) {
  const x = { nombre: String(datos.nombre ?? '').trim().slice(0, 100), cedula: String(datos.cedula ?? '').trim().slice(0, 30), cargo: String(datos.cargo ?? '').trim().slice(0, 80),
    salario: centavos(+datos.salario), pago: datos.pago === 'mensual' ? 'mensual' : 'quincenal', ingreso: datos.ingreso, nota: String(datos.nota ?? '').trim().slice(0, 300) };
  if (!x.nombre) return { error: 'Escribe el nombre.' };
  if (!(x.salario > 0)) return { error: 'Escribe el salario mensual.' };
  if (!FECHA_ANTIGUA.test(x.ingreso ?? '')) return { error: 'Pon la fecha de ingreso.' };
  D.empleados ??= [];
  let e = id ? D.empleados.find(y => y.id === id) : null;
  x.cedula = x.cedula.replace(/\s*-\s*/g, '-');
  if (x.cedula && x.cedula !== e?.cedula && !(/^[A-Z0-9]+(-[A-Z0-9]+)*$/i.test(x.cedula) && (x.cedula.match(/\d/g) ?? []).length >= 3)) return { error: 'Revisa la cédula: por ejemplo 8-123-456, E-8-12345 o el número de pasaporte.' };
  if (x.cedula !== e?.cedula || x.nombre !== e?.nombre) {
    const activos = D.empleados.filter(y => y.id !== id && !y.salida);
    if (x.cedula && activos.some(y => String(y.cedula ?? '').toLowerCase() === x.cedula.toLowerCase())) return { error: 'Ya tienes un empleado con esa cédula.' };
    if (activos.some(y => y.nombre.toLowerCase() === x.nombre.toLowerCase() && (!x.cedula || !y.cedula))) return { error: 'Ya tienes un empleado con ese nombre. Si es otra persona, pon la cédula de los dos.' };
  }
  if (e) { const dif = diferencia(e, { ...e, ...x }); Object.assign(e, x); if (dif) anotar('empleados', id, 'cambiar', dif.antes, { ...dif.despues, nombre: e.nombre }); enSupabase(escribir('empleados').update(x).eq('id', id)); }
  else { e = { id: uuid(), ...x, salida: null }; D.empleados.push(e); anotar('empleados', e.id, 'crear', null, { nombre: e.nombre }); enSupabase(escribir('empleados').insert({ ...e, negocio_id: nid() })); }
  guardar(); return { empleado: e };
}
export function darDeBajaEmpleado(id, fecha) {
  const e = empleados().find(x => x.id === id); if (!e) return { error: 'No se encontró.' };
  if (!FECHA_HECHA.test(fecha ?? '') || fecha < e.ingreso || muyLejos(fecha)) return { error: 'Pon una fecha de salida válida.' };
  e.salida = fecha; anotar('empleados', id, 'cambiar', { salida: null }, { salida: fecha, nombre: e.nombre });
  enSupabase(escribir('empleados').update({ salida: fecha }).eq('id', id)); guardar(); return { ok: true };
}
export const planillas = () => (D?.planillas ?? []).filter(p => !p.anulado_el);
export const nombrePlanilla = p => p.tipo === 'liquidacion' ? `Liquidación de ${p.lineas?.[0]?.nombre ?? 'empleado'}` : nombrePeriodo(p.periodo);
/** La liquidación de un empleado que sale: una planilla en borrador con lo que se le debe (lo acumulado en las planillas
    aprobadas) más lo que se agregue (indemnización, otros pagos, descuentos). Se revisa, se aprueba y va a los libros. */
export function liquidarEmpleado(empleadoId, { fecha, indemnizacion = 0, otros = 0, descuentos = 0 } = {}) {
  const e = empleados().find(x => x.id === empleadoId); if (!e) return { error: 'No se encontró el empleado.' };
  if (!FECHA_HECHA.test(fecha ?? '') || fecha < e.ingreso || muyLejos(fecha)) return { error: 'Pon la fecha de salida.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado.' };
  if (planillas().some(p => p.tipo === 'liquidacion' && p.lineas.some(l => l.empleado_id === empleadoId))) return { error: 'Ese empleado ya tiene su liquidación.' };
  const acum = calcularPrestaciones(planillas(), [e])[0], T = tasasParaFecha(tasasPlanilla(), fecha);
  const linea = calcularLiquidacion(e, acum, { indemnizacion, otros, descuentos }, T);
  if (!(linea.bruto > 0)) return { error: 'No hay nada que liquidar: no tiene prestaciones acumuladas ni montos agregados.' };
  if (e.salida !== fecha) { e.salida = fecha; anotar('empleados', e.id, 'cambiar', { salida: null }, { salida: fecha, nombre: e.nombre }); enSupabase(escribir('empleados').update({ salida: fecha }).eq('id', e.id)); }
  const p = { id: uuid(), tipo: 'liquidacion', periodo: `liquidacion-${fecha}-${e.id.slice(0, 8)}`, fecha, estado: 'borrador', lineas: [linea], tasas: T };
  (D.planillas ??= []).push(p); anotar('planillas', p.id, 'crear', null, { periodo: p.periodo, tipo: 'liquidacion', nombre: e.nombre });
  enSupabase(escribir('planillas').insert({ ...p, negocio_id: nid() })); guardar(); return { planilla: p };
}
/** Una planilla nueva en borrador con los empleados que corresponden (quincena: los de pago quincenal; mes: los mensuales). */
/** Las líneas de una planilla regular de ese período: quien entró o salió en medio cobra solo sus días. */
function lineasDe(periodo, T) {
  const pago = periodo.length > 7 ? 'quincenal' : 'mensual', [a, m] = periodo.slice(0, 7).split('-').map(Number);
  const ini = periodo.endsWith('-2') ? `${periodo.slice(0, 7)}-16` : `${periodo.slice(0, 7)}-01`, fin = periodo.endsWith('-1') ? `${periodo.slice(0, 7)}-15` : new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  return empleados().filter(e => e.pago === pago && e.ingreso <= fin && (!e.salida || e.salida >= ini)).map(e => {
    const dias = diasDelPeriodo(periodo, e.ingreso, e.salida), ajustes = dias < (pago === 'quincenal' ? 15 : 30) ? { dias } : {};
    return { ...calcularLinea(e, pago, ajustes, T), ajustes };
  });
}
/** Cómo saldría la planilla de un período, sin guardar nada. */
export const previaPlanilla = (periodo, fecha) => lineasDe(periodo, tasasParaFecha(tasasPlanilla(), fecha));
export function nuevaPlanilla({ tipo = 'regular', periodo, fecha }) {
  if (!FECHA_HECHA.test(fecha ?? '')) return { error: 'Pon la fecha de pago.' };
  if (mesCerrado(fecha)) return { error: 'Ese mes está cerrado.' };
  if (planillas().some(p => p.periodo === periodo)) return { error: 'Ya hay una planilla de ese período.' };
  const T = tasasParaFecha(tasasPlanilla(), fecha);   // la cuota patronal de la CSS que toca en la fecha de pago
  let lineas = [];
  if (tipo === 'decimo') {
    const [, anio, n] = /^decimo-(\d{4})-([123])$/.exec(periodo) ?? [];
    if (!anio) return { error: 'Elige la partida del décimo.' };
    const { desde, hasta } = periodoDecimo(+anio, +n, T), acum = decimoAcumulado(planillas(), desde, hasta);
    // no más de lo que todavía se le debe: lo ya pagado en una liquidación o en otra partida no se paga otra vez
    const debe = new Map(prestacionesActuales().map(x => [x.empleado.id, x.decimo]));
    lineas = empleados().map(e => [e, centavos(Math.min(acum.get(e.id) || 0, debe.get(e.id) || 0))]).filter(([, monto]) => monto > 0).map(([e, monto]) => calcularDecimo(e, monto, T));
    if (!lineas.length) return { error: `No hay décimo acumulado entre el ${desde} y el ${hasta} (sale de las planillas aprobadas de esas fechas).` };
  } else {
    if (!/^\d{4}-(0[1-9]|1[0-2])(-[12])?$/.test(periodo ?? '')) return { error: 'Elige el período.' };
    lineas = lineasDe(periodo, T);
    if (!lineas.length) return { error: `No hay empleados con pago ${periodo.length > 7 ? 'quincenal' : 'mensual'} activos en ese período.` };
  }
  const p = { id: uuid(), tipo, periodo, fecha, estado: 'borrador', lineas, tasas: T };
  (D.planillas ??= []).push(p); anotar('planillas', p.id, 'crear', null, { periodo, tipo });
  enSupabase(escribir('planillas').insert({ ...p, negocio_id: nid() })); guardar(); return { planilla: p };
}
/** Cambiar los ajustes de un empleado en una planilla en borrador (horas extra, vacaciones, ausencias, descuentos). */
export function ajustarLinea(pid, empleadoId, ajustes) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador' || p.tipo !== 'regular') return { error: 'Solo se cambia una planilla en borrador.' };
  const e = empleados().find(x => x.id === empleadoId); if (!e) return { error: 'No se encontró el empleado.' };
  const pago = p.periodo.length > 7 ? 'quincenal' : 'mensual', i = p.lineas.findIndex(l => l.empleado_id === empleadoId);
  if (i < 0) return { error: 'Ese empleado no está en esta planilla (entra en la siguiente que se calcule).' };
  const dias = ajustes.dias === undefined || ajustes.dias === '' ? diasDelPeriodo(p.periodo, e.ingreso, e.salida) : +ajustes.dias || 0;
  const a = { extras: +ajustes.extras || 0, vacaciones: +ajustes.vacaciones || 0, ausencias: +ajustes.ausencias || 0, descuentos: +ajustes.descuentos || 0, ...(dias < (pago === 'quincenal' ? 15 : 30) ? { dias } : {}) };
  const tope = calcularLinea(e, pago, { ...a, ausencias: 0 }, p.tasas).salario;
  if (a.ausencias > tope) return { error: `Las ausencias son en dólares y no pueden pasar del salario de este período (${dineroTexto(tope)}).` };
  p.lineas[i] = { ...calcularLinea(e, pago, a, p.tasas), ajustes: a };
  enSupabase(escribir('planillas').update({ lineas: p.lineas }).eq('id', pid)); guardar(); return { linea: p.lineas[i] };
}
export function aprobarPlanilla(pid) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador') return { error: 'Esa planilla ya está aprobada.' };
  if (mesCerrado(p.fecha)) return { error: 'Ese mes está cerrado.' };
  const mal = p.lineas.find(l => l.neto < 0);
  if (mal) return { error: `El neto de ${mal.nombre} queda en ${dineroTexto(mal.neto)}: baja los descuentos antes de aprobar.` };
  const yaPagado = yaSePago(p);
  if (yaPagado) return { error: `A ${yaPagado.nombre} ya se le pagó parte de esto en otra planilla: borra este borrador y vuélvelo a calcular.` };
  p.estado = 'aprobada'; p.aprobada_el = new Date().toISOString(); anotar('planillas', pid, 'cambiar', { estado: 'borrador' }, { estado: 'aprobada', periodo: p.periodo });
  enSupabase(escribir('planillas').update({ estado: 'aprobada' }).eq('id', pid)); guardar(); return { ok: true };
}
/** La línea de un décimo o una liquidación que pagaría más de lo que todavía se le debe al empleado (o null). */
function yaSePago(p) {
  if (p.tipo !== 'decimo' && p.tipo !== 'liquidacion') return null;
  const debe = new Map(prestacionesActuales().map(x => [x.empleado.id, x]));
  const pasa = (monto, saldo) => (monto || 0) > (saldo || 0) + 0.005;
  return p.lineas.find(l => { const d = debe.get(l.empleado_id) ?? {};
    return p.tipo === 'decimo' ? pasa(l.bruto, d.decimo) : pasa(l.decimoPagado, d.decimo) || pasa(l.vacaciones, d.vacaciones) || pasa(l.primaPagada, d.prima); }) ?? null;
}
export function borrarBorrador(pid) {
  const p = planillas().find(x => x.id === pid); if (!p || p.estado !== 'borrador') return { error: 'Solo se borra un borrador.' };
  D.planillas = (D.planillas ?? []).filter(x => x.id !== pid); anotar('planillas', pid, 'borrar', { periodo: p.periodo }, null);
  enSupabase(escribir('planillas').delete().eq('id', pid)); guardar(); return { ok: true };
}
export const anularPlanilla = (pid, motivo) => { const r = marcarAnulado(D?.planillas ?? [], 'planillas', pid, motivo); if (!r.error) guardar(); return r; };
export const totalesDe = p => totalesPlanilla(p.lineas);
export const prestacionesActuales = () => calcularPrestaciones(planillas(), empleados());
export const prestacionesAl = f => calcularPrestaciones(planillas().filter(p => p.fecha <= f), empleados());
