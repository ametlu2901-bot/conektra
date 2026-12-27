// El asistente con IA (el panel flotante).
import * as db from '../datos.js?v=1111e5bc';
import * as C from '../contabilidad.js?v=4d2ad3a8';
import { I } from '../iconos.js?v=08f49dad';
import { aHtml, asistenteDeEjemplo, conversacion, herramientas as herramientasAsistente, propuesta } from '../asistente.js?v=dcdc6a3f';
import { antesDeCambiarDeNegocio, alCambiarDeNegocio, $, $$, RUTAS, asistenteAbierto, esc, fijar, mes, render, rutaActual } from './comun.js?v=52ecca18';

let preguntasPedidas = false;
let preguntasIA = null;
let pendiente = null;
let borrador = '';
let charlaDe = '';
let charla = null;
// también con una propuesta sin contestar: es de este negocio
antesDeCambiarDeNegocio(() => pendiente ? 'El asistente te está esperando: contesta «Sí, hazlo» o «No» antes de cambiar de negocio.' : !!charla?.ocupado);
alCambiarDeNegocio(() => { pendiente = null; borrador = ''; preguntasPedidas = false; preguntasIA = null; charla = null; charlaDe = ''; });
// ------------------------------------------------------------------ el asistente con IA
export const SUGERENCIAS = ['¿Cómo voy este mes?', '¿Qué me falta para cerrar el mes?', '¿Cuánto ITBMS me toca pagar?', '¿Quién me debe?'];
const POR_SECCION = {
  resumen: ['¿Cómo va mi negocio este mes?', '¿Qué pagos tengo pendientes?', '¿Qué gastos aumentaron?', '¿Qué necesito para cerrar el mes?'],
  banco: ['¿Por qué hay movimientos pendientes en el banco?', '¿Con qué facturas podrían coincidir?', '¿Qué necesito para cerrar el mes?'],
  gastos: ['¿En qué estoy gastando más?', '¿Hay gastos que parecen repetidos?', '¿Qué pagos tengo pendientes?'],
};
// la demostración no tiene IA: solo se ofrece lo que sabe contestar
const SIN_EJEMPLO = /aumentaron|repetidos/;
const PARA_REGISTRAR = ['¿Qué me falta por revisar?', 'Registra un gasto de ENSA por $107'];
const sugerencias = () => (db.permisos().ver ? POR_SECCION[rutaActual()] ?? SUGERENCIAS : PARA_REGISTRAR).filter(t => db.enModoReal() || !SIN_EJEMPLO.test(t));
export function laCharla() {
  const clave = `cuadre-asistente-${db.idNegocio()}`;
  if (charla && charlaDe === clave) return charla;
  let guardado = []; try { guardado = JSON.parse(sessionStorage.getItem(clave) || '[]'); } catch (_) {}
  const correr = herramientasAsistente(db, C, { mesActual: () => mes, ir: r => { location.hash = `#/${r}`; } });
  const ejemplo = asistenteDeEjemplo(correr);
  charlaDe = clave;
  charla = conversacion({
    guardado, correr,
    pedir: async m => { const r = await db.pedirAsistente(m, ''); if (r?.preguntas) preguntasIA = r.preguntas; return r.demo ? ejemplo(m) : r; },
    confirmar: (nombre, input) => new Promise(ok => { pendiente = { nombre, input, ok }; render(); }),
    alCambiar: () => { try { sessionStorage.setItem(clave, JSON.stringify(charla?.mensajes ?? [])); } catch (_) {} if (asistenteAbierto) render(); },
  });
  return charla;
}
/** Lo que el asistente sabe de la pantalla (datos, no instrucciones). */
export function contextoAsistente() {
  const R = db.mes(mes), L = db.permisos().ver ? C.resultados(db.libro(), `${mes}-01`, `${mes}-31`) : null;
  return [`Pantalla: ${RUTAS.find(x => x[0] === rutaActual())?.[1] ?? rutaActual()}. Mes que está mirando: ${mes}${db.mesCerrado(mes) ? ' (cerrado)' : ''}.`,
    `Rol: ${db.rol()}. Por revisar en la Bandeja: ${db.porRevisar().length}. Categorías de gasto: ${db.categorias().join(', ')}.`,
    db.permisos().ver ? `Este mes: ventas ${R.entro.toFixed(2)} y gastos ${R.salio.toFixed(2)} (con ITBMS, sin planilla); según los libros (sin ITBMS y con planilla): ingresos ${L.totalIngresos.toFixed(2)}, gastos ${L.totalGastos.toFixed(2)}, resultado ${L.utilidad.toFixed(2)}; banco sin cuadrar: ${R.sinCuadrar}.` : '',
    db.permisos().dueno && db.guiaDeInicio().some(x => !x.ok) ? `Guía de inicio sin terminar: ${db.guiaDeInicio().filter(x => !x.ok).map(x => x.texto).join('; ')}.` : ''].filter(Boolean).join('\n');
}
export function panelAsistente() {
  const boton = `<div class="cu-asis-lanzador${asistenteAbierto ? ' abierto' : ''}"><button type="button" class="cu-asis-boton" id="abrir-asistente" aria-expanded="${asistenteAbierto}" aria-controls="panel-asistente" aria-label="Abrir el asistente con IA"><i class="cu-asis-boton__ic">${I.estrella}</i><span>Asistente <b>IA</b></span></button></div>`;
  if (!asistenteAbierto) return boton;
  if (!db.asistenteActivo()) return boton + `<aside class="cu-asis" id="panel-asistente" aria-label="Asistente"><header><b>${I.estrella} Asistente</b><button type="button" class="icono-btn" id="cerrar-asistente" aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="cu-asis__vacio"><p><b>Un asistente que conoce tu contabilidad.</b> Le preguntas cómo vas, qué te falta o cuánto ITBMS pagas, y te responde con tus números; registra gastos y ventas contigo y te guía por Enlaza Cuentas.</p><p class="tenue">Viene en el plan más completo de Enlaza Cuentas. Escríbenos para activarlo.</p></div></aside>`;
  const ch = laCharla(), B = ch.burbujas();
  const burbuja = b => `<div class="cu-asis__msg cu-asis__msg--${b.de}${b.error ? ' cu-asis__msg--error' : ''}">${b.de === 'asistente' ? aHtml(b.texto, esc) : `<p>${esc(b.texto)}</p>`}</div>`;
  const P = pendiente ? propuesta(pendiente.nombre, pendiente.input) : null;
  const tarjeta = P ? `<div class="cu-asis__ok" role="group" aria-label="${esc(P.titulo)}"><b>${esc(P.titulo)}</b>${P.lineas.filter(Boolean).map(l => `<span>${esc(l)}</span>`).join('')}<div><button type="button" class="btn btn--tinta btn--mini" id="asis-si">${I.check} Sí, hazlo</button><button type="button" class="btn btn--suave btn--mini" id="asis-no">No</button></div></div>` : '';
  const bienvenida = !B.length ? `<div class="cu-asis__hola"><p><b>Hola, soy tu asistente de Enlaza Cuentas.</b> Pregúntame cómo va tu negocio, qué te falta por hacer o cómo se hace algo. También registro gastos y ventas contigo (siempre te pregunto antes).</p>${db.enModoReal() ? '' : db.asistenteLocal ? '<p class="tenue">Prueba local: responde Claude de verdad, con los datos de ejemplo.</p>' : '<p class="tenue">En la demostración responde un asistente de ejemplo que entiende pocas preguntas.</p>'}</div>` : '';
  if (!preguntasPedidas && db.enModoReal()) { preguntasPedidas = true; db.preguntasUsadas().then(u => { if (u) { const [tm, td] = db.preguntasDelPlan(); preguntasIA = { ...u, tope_mes: tm, tope_dia: td }; if (asistenteAbierto) render(); } }); }
  const quedan = preguntasIA ? Math.max(0, preguntasIA.tope_mes - preguntasIA.mes) : null;
  const cuota = quedan === null ? '' : `<span class="cu-asis__cuota${quedan <= 10 ? ' cu-asis__cuota--poco' : ''}" title="Tu plan trae ${preguntasIA.tope_mes} preguntas al mes y hasta ${preguntasIA.tope_dia} al día. El 1 de cada mes se renuevan.">${quedan === 0 ? 'Sin preguntas este mes' : `Te quedan ${quedan} preguntas este mes`}</span>`;
  return boton + `<aside class="cu-asis" id="panel-asistente" aria-label="Asistente"><header><b>${I.estrella} Asistente <span class="cu-asis__nivel">${esc(db.nivelIA())}</span>${cuota}</b>${B.length ? '<button type="button" class="cu-enlace" id="asis-nueva">Nueva conversación</button>' : ''}<button type="button" class="icono-btn" id="cerrar-asistente" aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="cu-asis__lista" id="asis-lista" aria-live="polite">${bienvenida}${B.map(burbuja).join('')}${ch.ocupado && !pendiente ? '<div class="cu-asis__msg cu-asis__msg--asistente cu-asis__pensando"><i></i><i></i><i></i></div>' : ''}${tarjeta}</div>
    ${!B.length ? `<div class="cu-asis__sug">${sugerencias().map(t => `<button type="button" class="cu-asis__chip" data-sugerencia="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <form class="cu-asis__form" id="asis-form"><textarea id="asis-texto" rows="1" maxlength="4000" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta"${ch.ocupado ? ' disabled' : ''}>${esc(borrador)}</textarea><button class="btn btn--tinta" ${ch.ocupado ? 'disabled' : ''} aria-label="Enviar">${I.arriba}</button></form></aside>`;
}
export function enlazarAsistente() {
  $('#abrir-asistente')?.addEventListener('click', () => { fijar.asistenteAbierto(!asistenteAbierto); render(); if (asistenteAbierto) $('#asis-texto')?.focus(); });
  $('#cerrar-asistente')?.addEventListener('click', () => { fijar.asistenteAbierto(false); render(); $('#abrir-asistente')?.focus(); });
  const lista = $('#asis-lista'); if (lista) lista.scrollTop = lista.scrollHeight;
  const t = $('#asis-texto');
  if (t) { t.addEventListener('input', () => { borrador = t.value; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; });
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#asis-form').requestSubmit(); } }); }
  const enviar = texto => { borrador = ''; laCharla().enviar(texto, contextoAsistente()).then(() => $('#asis-texto')?.focus()); };
  $('#asis-form')?.addEventListener('submit', e => { e.preventDefault(); const x = ($('#asis-texto')?.value ?? '').trim(); if (x) enviar(x); });
  $$('[data-sugerencia]').forEach(b => b.addEventListener('click', () => enviar(b.dataset.sugerencia)));
  $('#asis-si')?.addEventListener('click', () => { const p = pendiente; pendiente = null; p?.ok(true); });
  $('#asis-no')?.addEventListener('click', () => { const p = pendiente; pendiente = null; p?.ok(false); });
  $('#asis-nueva')?.addEventListener('click', () => { if (laCharla().ocupado) return; try { sessionStorage.removeItem(charlaDe); } catch (_) {} charla = null; pendiente = null; render(); });
}
