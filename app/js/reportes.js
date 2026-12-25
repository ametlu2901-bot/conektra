// Las cuentas de Reportes: cuánto se vendió, qué se escapó y cómo se atendió. Todo sale de lo que el negocio registró.
// Sin pantalla ni red, para probarlo solo; app.js las dibuja. D = { cobros, cotizaciones, contactos, conversaciones }.
const DIA = 864e5;
export const DIAS_SIN_VOLVER = 60, DIAS_SIN_RESPUESTA = 2;

const suma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const iso = d => d.toISOString();
const entre = (fecha, desde, hasta) => !!fecha && fecha >= desde && (!hasta || fecha < hasta);
const delCliente = m => m.dir === 'in' && m.origen !== 'sistema';
const pagado = cb => cb.estado === 'pagado' && !!cb.pagado_el;
const limpio = v => String(v ?? '').trim();

/** Desde cuándo va el periodo y el tramo de antes con el que se compara (hasta el mismo día, para que sea justo). */
export function rangos(periodo, ahora = new Date()) {
  const y = ahora.getFullYear(), m = ahora.getMonth(), d = ahora.getDate();
  const mes = x => x.toLocaleDateString('es-PA', { month: 'long' });
  if (periodo === 'mes' || periodo === '3m') {
    const n = periodo === 'mes' ? 1 : 3, desde = new Date(y, m - (n - 1), 1), antes = new Date(y, m - (2 * n - 1), 1);
    const hasta = new Date(Math.min(new Date(y, m - n, d + 1), desde));
    return { desde: iso(desde), antes: [iso(antes), iso(hasta)], contra: n === 1 ? `que en ${mes(antes)}` : 'que los 3 meses de antes' };
  }
  if (periodo === 'anio') {
    const desde = new Date(y, 0, 1);
    return { desde: iso(desde), antes: [iso(new Date(y - 1, 0, 1)), iso(new Date(Math.min(new Date(y - 1, m, d + 1), desde)))], contra: 'que el año pasado a esta fecha' };
  }
  return { desde: iso(new Date(0)), antes: null, contra: '' };
}

export const cobrado = (D, desde, hasta) => suma(D.cobros.filter(cb => pagado(cb) && entre(cb.pagado_el, desde, hasta)), cb => cb.monto);

/** Quién escribió en el periodo y, de esos mismos, a cuántos se les cotizó y cuántos compraron. */
export function camino(D, desde, hasta) {
  const escribieron = new Set(D.conversaciones.filter(c => c.mensajes.some(m => delCliente(m) && entre(m.fecha, desde, hasta))).map(c => c.contacto_id));
  const cotizados = new Set(D.cotizaciones.filter(q => [q.creada, q.ultimo_contacto, q.ganada_el].some(f => entre(f, desde, hasta))).map(q => q.contacto_id));
  const compraron = new Set([
    ...D.cobros.filter(cb => pagado(cb) && entre(cb.pagado_el, desde, hasta)).map(cb => cb.contacto_id),
    ...D.cotizaciones.filter(q => q.etapa === 'ganado' && entre(q.ganada_el, desde, hasta)).map(q => q.contacto_id),
  ]);
  const de = otros => [...escribieron].filter(id => otros.has(id)).length;
  return { escribieron: escribieron.size, cotizados: de(cotizados), compraron: de(compraron), cobrado: cobrado(D, desde, hasta) };
}

/** Lo que más dinero dejó: las ventas ganadas por servicio; sin ventas registradas, los cobros pagados por concepto. */
export function masVendido(D, desde, cuantos = 4) {
  let filas = D.cotizaciones.filter(q => q.etapa === 'ganado' && q.monto > 0 && entre(q.ganada_el, desde)).map(q => [q.servicio, q.monto]);
  if (!filas.length) filas = D.cobros.filter(cb => pagado(cb) && entre(cb.pagado_el, desde)).map(cb => [cb.concepto, cb.monto]);
  const g = new Map();
  for (const [nombre, monto] of filas) {
    const n = limpio(nombre) || 'Sin nombre', k = n.toLowerCase(), x = g.get(k) ?? { nombre: n, total: 0, veces: 0 };
    x.total += monto; x.veces++; g.set(k, x);
  }
  const todos = [...g.values()].sort((a, b) => b.total - a.total);
  if (todos.length <= cuantos + 1) return todos;
  const resto = todos.slice(cuantos);
  return [...todos.slice(0, cuantos), { nombre: 'Otros', total: suma(resto, x => x.total), veces: suma(resto, x => x.veces), otros: true }];
}

export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
/** [desde, hasta, etiqueta, en palabras] */
export const FRANJAS = [[0, 6, 'Noche', 'de madrugada'], [6, 9, '6', 'entre 6 y 9 a. m.'], [9, 12, '9', 'entre 9 a. m. y 12'], [12, 15, '12', 'entre 12 y 3 p. m.'],
  [15, 18, '3', 'entre 3 y 6 p. m.'], [18, 21, '6', 'entre 6 y 9 p. m.'], [21, 24, '9', 'después de las 9 p. m.']];
/** Mensajes de clientes por día de la semana y franja del día. */
export function cuando(D, desde) {
  const rejilla = DIAS_SEMANA.map(() => FRANJAS.map(() => 0));
  let total = 0, max = 0, pico = null;
  for (const c of D.conversaciones) for (const m of c.mensajes) {
    if (!delCliente(m) || !entre(m.fecha, desde)) continue;
    const f = new Date(m.fecha), dia = (f.getDay() + 6) % 7, k = FRANJAS.findIndex(([a, b]) => f.getHours() >= a && f.getHours() < b);
    const n = ++rejilla[dia][k]; total++;
    if (n > max) { max = n; pico = [dia, k]; }
  }
  return { rejilla, total, max, pico };
}

/** De las ventas cobradas en el periodo, cuántas fueron de alguien que ya había comprado antes. */
export function repiten(D, desde) {
  const ventas = D.cobros.filter(cb => pagado(cb) && entre(cb.pagado_el, desde));
  const antes = cb => D.cobros.some(o => o !== cb && pagado(o) && o.contacto_id === cb.contacto_id && o.pagado_el < cb.pagado_el)
    || D.cotizaciones.some(q => q.contacto_id === cb.contacto_id && q.etapa === 'ganado' && q.ganada_el && new Date(cb.pagado_el) - new Date(q.ganada_el) > 7 * DIA);
  return { ventas: ventas.length, repetidas: ventas.filter(antes).length };
}

const diasDesde = (fecha, ahora) => Math.floor((ahora - new Date(fecha)) / DIA);
/** Días que lleva vencido un cobro (negativo o 0: todavía no vence). */
const atraso = (cb, ahora) => Math.round((new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()) - new Date(cb.vence + 'T00:00')) / DIA);

/** Ventas que se enfrían, quién debe y desde cuándo, y clientes que no han vuelto. */
export function escapo(D, desde, ahora = new Date()) {
  const perdidas = D.cotizaciones.filter(q => q.etapa === 'perdido' && entre(q.perdida_el || q.ultimo_contacto, desde));
  const calladas = D.cotizaciones.filter(q => ['contactado', 'cotizado'].includes(q.etapa) && diasDesde(q.ultimo_contacto, ahora) >= DIAS_SIN_RESPUESTA);
  const enfrian = [
    ...calladas.map(q => ({ q, perdida: false, dias: diasDesde(q.ultimo_contacto, ahora) })).sort((a, b) => b.q.monto - a.q.monto),
    ...perdidas.map(q => ({ q, perdida: true, dias: diasDesde(q.perdida_el || q.ultimo_contacto, ahora) })).sort((a, b) => b.q.monto - a.q.monto),
  ];
  // lo que el cliente dice que ya pagó no cuenta como vencido (falta revisarlo)
  const pendientes = D.cobros.filter(cb => cb.estado !== 'pagado');
  const tramos = [['Aún no vence', -Infinity, 0], ['1 a 7 días', 1, 7], ['8 a 30 días', 8, 30], ['Más de 30 días', 31, Infinity]].map(([nombre, a, b]) => {
    const suyos = pendientes.filter(cb => { const d = cb.estado === 'por_confirmar' ? 0 : atraso(cb, ahora); return d >= a && d <= b; });
    return { nombre, monto: suma(suyos, cb => cb.monto), n: suyos.length, vencido: a > 0 };
  });
  const vencidos = pendientes.filter(cb => cb.estado !== 'por_confirmar' && atraso(cb, ahora) > 0)
    .map(cb => ({ cb, dias: atraso(cb, ahora) })).sort((a, b) => b.dias - a.dias);
  // no han vuelto: compraron alguna vez y llevan DIAS_SIN_VOLVER sin comprar, escribir ni tener algo abierto
  const compras = new Map();
  const anotar = (id, fecha, monto) => { const x = compras.get(id) ?? { total: 0, ultima: '' }; x.total += monto; if (fecha > x.ultima) x.ultima = fecha; compras.set(id, x); };
  for (const cb of D.cobros) if (pagado(cb)) anotar(cb.contacto_id, cb.pagado_el, cb.monto);
  for (const q of D.cotizaciones) if (q.etapa === 'ganado' && q.ganada_el) anotar(q.contacto_id, q.ganada_el, 0);
  const activo = id => D.cotizaciones.some(q => q.contacto_id === id && !['ganado', 'perdido'].includes(q.etapa))
    || D.conversaciones.some(c => c.contacto_id === id && c.mensajes.some(m => delCliente(m) && diasDesde(m.fecha, ahora) < DIAS_SIN_VOLVER));
  const noVuelven = [...compras].filter(([id, x]) => diasDesde(x.ultima, ahora) >= DIAS_SIN_VOLVER && !activo(id))
    .map(([id, x]) => ({ contacto_id: id, total: x.total, dias: diasDesde(x.ultima, ahora) })).sort((a, b) => b.total - a.total);
  return {
    perdidas: { n: perdidas.length, monto: suma(perdidas, q => q.monto) },
    calladas: { n: calladas.length, monto: suma(calladas, q => q.monto) },
    vencido: { n: vencidos.length, monto: suma(vencidos, v => v.cb.monto) },
    enfrian, tramos, vencidos, noVuelven,
  };
}

/** Quién contestó (el bot o una persona) y cuánto escriben fuera de horario (de 6 p. m. a 8 a. m. y domingos). */
export function atencion(D, desde) {
  let soloBot = 0, conPersona = 0, sinContestar = 0, recibidos = 0, fuera = 0, delBot = 0, dePersonas = 0;
  for (const c of D.conversaciones) {
    const ms = c.mensajes.filter(m => entre(m.fecha, desde));
    const suyos = ms.filter(delCliente);
    if (!suyos.length) continue;
    recibidos += suyos.length;
    fuera += suyos.filter(m => { const f = new Date(m.fecha); return f.getDay() === 0 || f.getHours() >= 18 || f.getHours() < 8; }).length;
    const salidas = ms.filter(m => m.dir === 'out');
    const bot = salidas.filter(m => m.origen === 'bot' || m.origen === 'automatizacion').length;
    delBot += bot; dePersonas += salidas.length - bot;
    if (salidas.length > bot) conPersona++; else if (bot) soloBot++; else sinContestar++;
  }
  return { chats: soloBot + conPersona + sinContestar, soloBot, conPersona, sinContestar, recibidos, fuera, delBot, dePersonas };
}

/** Un CSV que Excel abre bien. Lo que empieza como fórmula se escribe como texto (los nombres los ponen los clientes). */
export function csv(filas) {
  const celda = v => {
    let t = String(v ?? '');
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '﻿' + filas.map(f => f.map(celda).join(',')).join('\r\n');
}

const plata = n => Math.round(n * 100) / 100;
/** Las filas de la descarga de cada pregunta. */
export function filasDeVista(vista, D, periodo, ahora = new Date()) {
  const { desde } = rangos(periodo, ahora);
  const nombre = id => D.contactos.find(x => x.id === id)?.nombre ?? '';
  if (vista === 'escapo') {
    const E = escapo(D, desde, ahora);
    return [['Qué pasa', 'Cliente', 'Detalle', 'Monto (USD)', 'Días'],
      ...E.enfrian.map(x => [x.perdida ? 'Venta perdida' : 'Sin respuesta', nombre(x.q.contacto_id), x.q.servicio, plata(x.q.monto), x.dias]),
      ...E.vencidos.map(x => ['Cobro vencido', nombre(x.cb.contacto_id), x.cb.concepto, plata(x.cb.monto), x.dias]),
      ...E.noVuelven.map(x => ['No ha vuelto', nombre(x.contacto_id), 'Total que ha comprado', plata(x.total), x.dias])];
  }
  if (vista === 'atencion') {
    const A = atencion(D, desde);
    return [['Dato', 'Cantidad'], ['Chats que escribieron', A.chats], ['Los contestó solo el bot', A.soloBot], ['Entró una persona', A.conPersona],
      ['Sin contestar', A.sinContestar], ['Mensajes recibidos', A.recibidos], ['Recibidos fuera de horario', A.fuera],
      ['Respuestas del bot', A.delBot], ['Respuestas de personas', A.dePersonas]];
  }
  return [['Fecha', 'Cliente', 'Concepto', 'Cobrado (USD)'],
    ...D.cobros.filter(cb => pagado(cb) && entre(cb.pagado_el, desde)).sort((a, b) => a.pagado_el.localeCompare(b.pagado_el))
      .map(cb => [new Date(cb.pagado_el).toLocaleDateString('es-PA'), nombre(cb.contacto_id), cb.concepto, plata(cb.monto)])];
}
