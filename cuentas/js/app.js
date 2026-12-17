/* Enlaza Cuentas — interfaz. Sistema aparte del de canales: su propio menú, su propia dirección (/cuentas/),
   la misma cuenta de Enlaza. Rutas: #/resumen, #/ventas, #/gastos, #/banco, #/conexiones. */
import { I, LOGO, LOGO_CUENTAS } from './iconos.js?v=6';
import { libroEnlaza } from './excel.js?v=2';
import { iniciarRecorrido, recorridoAbierto } from './recorrido.js?v=2';
import { RUTAS as RUTA_DESTINO, NOMBRE_SECCION, DESTINOS, partesAviso } from './destino.js?v=5';
import { herramientas as herramientasAsistente, conversacion, propuesta, aHtml, asistenteDeEjemplo } from './asistente.js?v=6';
import * as db from './datos.js?v=66';
import { leerArchivoBot, ACEPTA, MAX_ARCHIVOS, SHEETJS } from './archivo.js?v=3';
import * as C from './contabilidad.js?v=10';
import { abrirImportador } from './importador.js?v=4';
import { proximoItbms, dineroLibre, comoVa } from './resumen.js?v=2';
import { CLASES, saldosDelMes, saldoCorrido, palabrasClave } from './banco.js?v=14';
import { antiguedad, recordatorio } from './clientes.js?v=3';
import { leerEstados, PLATAFORMAS_CON_LECTOR } from './plataformas.js?v=6';
import { leerLista } from './inventario.js?v=1';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const dinero = n => db.dineroTexto(n);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const fechaCorta = f => new Date(f.length === 10 ? f + 'T00:00' : f).toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
const hoyMes = () => db.hoyPanama().slice(0, 7);
const nombreMes = m => { const t = new Date(m + '-01T00:00').toLocaleDateString('es-PA', { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
const mesSolo = m => nombreMes(m).split(' ')[0].toLowerCase();   // «noviembre», para usar dentro de una frase
const moverMes = (m, d) => { const f = new Date(m + '-01T00:00'); f.setMonth(f.getMonth() + d); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`; };
const FORMA = Object.fromEntries(db.FORMAS);
const SISTEMA = Object.fromEntries(db.SISTEMAS);

// ------------------------------------------------------------------ campana: lo que llegó y dónde se puso
let campanaAbierta = false, menuAbierto = false;
const rutaDe = b => RUTA_DESTINO[b.estado === 'para_revisar' || b.estado === 'error' ? 'bandeja' : b.destino || DESTINOS[b.tipo || 'factura_compra']] || '#/bandeja';
function campana(fila = false) {
  const n = db.sinVer().length;
  return `<div class="cu-campana${fila ? ' cu-campana--fila' : ''}"><button type="button" class="${fila ? 'cu-avisos-btn' : 'icono-btn'}" data-campana aria-expanded="${campanaAbierta}" aria-controls="caja-avisos" aria-label="${n ? plural(n, 'aviso nuevo', 'avisos nuevos') : 'Avisos'}">${I.campana}${fila ? '<span>Avisos</span>' : ''}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}</button></div>`;
}
const ICONO_DOC = { factura_compra: 'recibo', extracto_banco: 'banco', factura_venta: 'factura', pago_cliente: 'pago', nota_credito: 'recibo', planilla: 'usuario', otro: 'info' };
function cajaCampana() {
  if (!campanaAbierta) return '';
  const n = db.sinVer().length, B = db.bandeja().slice(0, 20);
  const atencion = b => b.estado === 'para_revisar' || b.estado === 'error';
  const revisar = B.filter(atencion), listo = B.filter(b => !atencion(b)).slice(0, 10);
  const fila = b => { const x = partesAviso(b);
    return `<li class="cu-av2 cu-av2--${x.estado}${b.visto === false ? ' nuevo' : ''}"><i class="cu-av2__ic">${I[ICONO_DOC[b.tipo || 'factura_compra']] || I.info}</i>
      <div class="cu-av2__txt"><b>${esc(x.titulo)}${x.monto ? ` <span class="cu-av2__monto">${dinero(x.monto)}</span>` : ''}</b>
        <span class="cu-av2__estado"><em>${esc(x.estadoTxt)}</em>${x.detalle ? ` ${esc(x.detalle)}` : ''}</span>
        <small>${haceCuanto(b.recibido)}${b.origen === 'correo' ? ' · por correo' : ' · subido'}</small></div>
      <a class="btn btn--mini ${x.estado === 'revisar' ? 'btn--tinta' : 'btn--suave'}" href="${rutaDe(b)}" data-visto="${esc(b.id)}">${x.estado === 'revisar' ? 'Revisar' : x.estado === 'error' ? 'Abrir' : 'Ver'}</a></li>`; };
  const grupo = (t, l) => l.length ? `<h4>${t} <span>${l.length}</span></h4><ul>${l.map(fila).join('')}</ul>` : '';
  return `<div class="cu-campana__caja" id="caja-avisos" role="dialog" aria-label="Avisos" tabindex="-1"><header><b>Avisos</b>${n ? `<span class="cu-av2__nuevos">${plural(n, 'nuevo', 'nuevos')}</span><button type="button" class="cu-enlace" id="todo-visto">Marcar todo como visto</button>` : ''}</header>
      <div class="cu-campana__lista">${B.length ? grupo('Necesita tu ojo', revisar) + grupo('Ya quedó', listo) : `<p class="cu-av2__vacio">${I.check}<span>Todavía no ha llegado nada. Lo que llegue a tu correo de facturas aparece aquí.</span></p>`}</div>
      <a class="cu-campana__todo" href="#/bandeja">Ver todo en la Bandeja →</a></div>`;
}

// ------------------------------------------------------------------ el asistente con IA
let asistenteAbierto = false, charla = null, charlaDe = '', borrador = '', pendiente = null, preguntasIA = null, preguntasPedidas = false;
const SUGERENCIAS = ['¿Cómo voy este mes?', '¿Qué me falta para cerrar el mes?', '¿Cuánto ITBMS me toca pagar?', '¿Quién me debe?'];
function laCharla() {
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
function contextoAsistente() {
  const R = db.mes(mes);
  return [`Pantalla: ${RUTAS.find(x => x[0] === rutaActual())?.[1] ?? rutaActual()}. Mes que está mirando: ${mes}${db.mesCerrado(mes) ? ' (cerrado)' : ''}.`,
    `Rol: ${db.rol()}. Por revisar en la Bandeja: ${db.porRevisar().length}. Categorías de gasto: ${db.categorias().join(', ')}.`,
    db.permisos().ver ? `Este mes: entró ${R.entro.toFixed(2)}, salió ${R.salio.toFixed(2)}; banco sin cuadrar: ${R.sinCuadrar}.` : '',
    db.permisos().dueno && db.guiaDeInicio().some(x => !x.ok) ? `Guía de inicio sin terminar: ${db.guiaDeInicio().filter(x => !x.ok).map(x => x.texto).join('; ')}.` : ''].filter(Boolean).join('\n');
}
function panelAsistente() {
  // la primera vez (hasta que lo abre) el botón invita con una burbuja; después queda solo el botón
  let visto = true; try { visto = localStorage.getItem('cuadre-asistente-visto') === '1'; } catch (_) {}
  const boton = `<div class="cu-asis-lanzador${asistenteAbierto ? ' abierto' : ''}">${visto ? '' : '<span class="cu-asis-burbuja" aria-hidden="true">¿Dudas? Pregúntame cómo vas, qué te falta o regístralo conmigo</span>'}<button type="button" class="cu-asis-boton" id="abrir-asistente" aria-expanded="${asistenteAbierto}" aria-controls="panel-asistente" aria-label="Abrir el asistente con IA"><i class="cu-asis-boton__ic">${I.estrella}</i><span>Asistente <b>IA</b></span></button></div>`;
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
    ${!B.length ? `<div class="cu-asis__sug">${SUGERENCIAS.map(t => `<button type="button" class="cu-asis__chip" data-sugerencia="${esc(t)}">${esc(t)}</button>`).join('')}</div>` : ''}
    <form class="cu-asis__form" id="asis-form"><textarea id="asis-texto" rows="1" maxlength="4000" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta"${ch.ocupado ? ' disabled' : ''}>${esc(borrador)}</textarea><button class="btn btn--tinta" ${ch.ocupado ? 'disabled' : ''} aria-label="Enviar">${I.arriba}</button></form></aside>`;
}
function enlazarAsistente() {
  $('#abrir-asistente')?.addEventListener('click', () => { asistenteAbierto = !asistenteAbierto; try { localStorage.setItem('cuadre-asistente-visto', '1'); } catch (_) {} render(); if (asistenteAbierto) $('#asis-texto')?.focus(); });
  $('#cerrar-asistente')?.addEventListener('click', () => { asistenteAbierto = false; render(); $('#abrir-asistente')?.focus(); });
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

// ------------------------------------------------------------------ avisos, diálogos y campos
function aviso(texto, error = false) {
  $$('.aviso').forEach(v => v.remove());
  const t = document.createElement('div'); t.className = `aviso${error ? ' aviso--error' : ''}`; t.setAttribute('role', error ? 'alert' : 'status');
  t.innerHTML = `${error ? '<i class="aviso__error">!</i>' : I.check}<span>${esc(texto)}</span>`;
  document.body.append(t); requestAnimationFrame(() => t.classList.add('visible'));
  setTimeout(() => { t.classList.remove('visible'); setTimeout(() => t.remove(), 400); }, error ? 7000 : 4000);
}
db.cuandoFalle(t => aviso(t, true));
let numDialogo = 0;
// ------------------------------------------------------------------ conciliación por forma de pago
/** Por mes: lo vendido en cada forma de pago contra lo que llegó al banco por su canal (en el mes de la venta). */
function porFormaDePago(meses) {
  const R = db.conciliacionFormas(), F = [['tarjeta', 'Tarjeta (crédito)'], ['clave', 'Clave (débito)'], ['yappy', 'Yappy'], ['plataforma', 'Plataformas de delivery'], ['vales', 'Vales (Pluxee)'], ['efectivo', 'Efectivo']];
  const sumar = (f, campo) => meses.reduce((a, m) => a + (R[m]?.[f]?.[campo] ?? 0), 0);
  const fila = (nombre, v, l, nota = '') => { const pct = v ? l / v * 100 : null, d = l - v;
    return `<tr><td>${esc(nombre)}${nota ? `<small class="tenue">${esc(nota)}</small>` : ''}</td><td class="num">${dinero(v)}</td><td class="num">${dinero(l)}</td><td class="num ${Math.abs(d) > Math.max(1, v * 0.02) ? 'rojo' : ''}">${d >= 0 ? '+' : ''}${dinero(d)}</td><td class="num"><b>${pct === null ? '—' : pct.toFixed(1) + ' %'}</b></td></tr>`; };
  const filas = F.filter(([f]) => sumar(f, 'vendido') || sumar(f, 'llego')).map(([f, n]) => fila(n, sumar(f, 'vendido'), sumar(f, 'llego'),
    f === 'plataforma' ? 'Llega con la comisión de la plataforma descontada' : f === 'efectivo' ? 'Depósitos de caja; llegan con desfase' : ''));
  const tv = sumar('tarjeta', 'vendido') + sumar('clave', 'vendido'), tl = sumar('tarjeta', 'llego') + sumar('clave', 'llego') + sumar('enlinea', 'llego');
  if (!filas.length) return '';
  const presentes = F.filter(([f]) => sumar(f, 'vendido'));
  const pctDe = (m, f) => { const x = R[m]?.[f]; return x?.vendido ? `${(x.llego / x.vendido * 100).toFixed(1)} %` : '—'; };
  const pctTarj = m => { const v = (R[m]?.tarjeta?.vendido ?? 0) + (R[m]?.clave?.vendido ?? 0), l = (R[m]?.tarjeta?.llego ?? 0) + (R[m]?.clave?.llego ?? 0) + (R[m]?.enlinea?.llego ?? 0); return v ? `${(l / v * 100).toFixed(1)} %` : '—'; };
  const porMes = meses.length > 1 ? `<h4 class="cu-mini-t">Mes por mes (llegó ÷ vendido)</h4><div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th>${presentes.map(([, n]) => `<th class="num">${esc(n.split(' (')[0])}</th>`).join('')}<th class="num">Tarjetas en total</th></tr></thead>
    <tbody>${meses.filter(m => R[m]).map(m => `<tr><td>${esc(nombreMes(m))}</td>${presentes.map(([f]) => `<td class="num">${pctDe(m, f)}</td>`).join('')}<td class="num"><b>${pctTarj(m)}</b></td></tr>`).join('')}</tbody></table></div>` : '';
  return `<section class="caja cu-caja cu-por-forma"><h3>Por forma de pago${meses.length > 1 ? ' · todo el período' : ''}</h3>${R.hasta ? `<p class="nota">Con el extracto hasta el ${fechaCorta(R.hasta)}: lo vendido después todavía no tenía por qué llegar.</p>` : ''}
    <p class="tenue">Lo vendido en cada forma de pago contra lo que llegó al banco por ese canal, contando cada depósito en el día de su venta (tarjeta 2 días hábiles antes, Clave y Yappy 1). Lo que no cuadra depósito por depósito (el banco corta el lote a otra hora) se compensa en el mes.</p>
    <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Forma de pago</th><th class="num">Vendido</th><th class="num">Llegó al banco</th><th class="num">Diferencia</th><th class="num">%</th></tr></thead><tbody>${filas.join('')}
      ${tv ? `<tr class="cu-dl__total">${fila('Tarjetas en total', tv, tl, 'Crédito, Clave y pagos en línea juntos (en la caja a veces se anota una por otra)').slice(4)}` : ''}</tbody></table></div>${porMes}</section>`;
}

// ------------------------------------------------------------------ sugerencias del banco: qué hace cada una y revisarlas antes
const HECHO_SUG = { comision: 'Listo: registrado como comisión del banco', efectivo: 'Listo: depósito de efectivo (de la caja al banco)', lote: 'Listo: cuadrado con sus ventas', plataforma: 'Listo: cuadrado con sus ventas y la comisión separada', planilla: 'Listo: pago de planilla registrado', agrupado: 'Listo: facturas pagadas' };
/** Lo que hará una sugerencia, en una frase, para la ayuda al pasar el mouse. */
function queHaraSug(sg) { return `${db.GRUPOS_SUGERENCIA[sg.grupo]?.que ?? 'Cuadra el movimiento.'} Si te equivocas, lo deshaces eligiendo «Sin cuadrar».`; }
function revisarSugerencias() {
  const anio = mes.slice(0, 4), enPeriodo = f => periodoBanco === 'mes' ? f.startsWith(mes) : periodoBanco === 'anio' ? f.startsWith(anio) : true;
  const grupos = db.sugerenciasPorGrupo(db.movimientosDe(cuentaSel).filter(m => enPeriodo(m.fecha)));
  if (!grupos.length) return aviso(periodoBanco === 'mes' ? 'No hay sugerencias este mes.' : 'No hay sugerencias en este periodo.');
  const gastos = db.catalogo().filter(([, , t]) => t === 'gasto');
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--ancho cu-rs';
  d.setAttribute('aria-labelledby', 'rs-titulo');
  const ejemplo = ({ m, s }) => `<li><span class="tenue">${fechaCorta(m.fecha)}</span><span>${esc(m.descripcion)}</span><b class="${m.monto < 0 ? 'rojo' : ''}">${dinero(m.monto)}</b><small>${esc(s.texto)}</small></li>`;
  d.innerHTML = `<form method="dialog"><header><h3 id="rs-titulo">Revisar sugerencias de ${periodoBanco === 'mes' ? mesSolo(mes) : periodoBanco === 'anio' ? mes.slice(0, 4) : 'todo'}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos"><p class="tenue">Esto es lo que Enlaza Cuentas propone hacer con lo que está sin cuadrar. Quita lo que no quieras y elige la cuenta donde va cada cosa.</p>
    ${grupos.map(g => `<section class="cu-rs__grupo"><label class="cu-rs__cab"><input type="checkbox" name="g-${g.grupo}" checked><span><b>${esc(g.titulo)}</b><small>${plural(g.movimientos.length, 'movimiento', 'movimientos')} · ${dinero(g.total)}</small></span></label>
      <p class="cu-rs__que">${esc(g.que)}</p>
      ${g.cuenta ? `<label class="cu-rs__cuenta">Registrar en <select name="c-${g.grupo}">${gastos.map(([c, n]) => `<option value="${c}"${c === g.contra ? ' selected' : ''}>${esc(n)} (${c})</option>`).join('')}</select></label>` : ''}
      <details><summary>Ver ${g.movimientos.length > 5 ? 'ejemplos' : 'cuáles'}</summary><ul class="cu-rs__lista">${g.movimientos.slice(0, 5).map(ejemplo).join('')}</ul>${g.movimientos.length > 5 ? `<p class="tenue">…y ${g.movimientos.length - 5} más.</p>` : ''}</details></section>`).join('')}
    ${db.asistenteActivo() ? `<section class="cu-rs__asis"><label for="rs-instruccion"><b>¿Quieres que lo haga distinto?</b> Díselo al asistente con tus palabras.</label>
      <textarea id="rs-instruccion" rows="2" maxlength="600" placeholder="Por ejemplo: aplica todo menos las comisiones de Yappy, o explícame por qué este depósito va con PedidosYa"></textarea>
      <button type="button" class="btn btn--suave" id="rs-asistente">${I.estrella} Pedírselo al asistente</button></section>` : ''}
    </div><p class="dialogo__error" role="alert"></p>
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok" id="rs-aplicar">Aplicar las elegidas</button></footer></form>`;
  document.body.append(d); d.showModal();
  const elegidas = () => grupos.filter(g => $(`[name="g-${g.grupo}"]`, d)?.checked);
  const contar = () => { const n = elegidas().reduce((x, g) => x + g.movimientos.length, 0); const b = $('#rs-aplicar', d); b.textContent = n ? `Aplicar ${plural(n, 'sugerencia', 'sugerencias')}` : 'Elige al menos una'; b.disabled = !n; };
  $$('input[type=checkbox]', d).forEach(c => c.addEventListener('change', contar)); contar();
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  $('#rs-asistente', d)?.addEventListener('click', () => {
    const texto = ($('#rs-instruccion', d)?.value ?? '').trim();
    if (!texto) { $('.dialogo__error', d).textContent = 'Escribe qué quieres que haga o qué quieres saber.'; return; }
    d.close(); asistenteAbierto = true; render();
    laCharla().enviar(`Sobre las sugerencias del banco de ${mes}: ${texto}`, contextoAsistente()).then(() => $('#asis-texto')?.focus());
  });
  $('form', d).addEventListener('submit', () => {
    let n = 0, fallas = 0;
    for (const g of elegidas()) {
      const contra = g.cuenta ? $(`[name="c-${g.grupo}"]`, d)?.value : undefined;
      for (const { m } of g.movimientos) db.aplicarSugerencia(m.id, { contra }).error ? fallas++ : n++;
    }
    render(); aviso(`${plural(n, 'movimiento cuadrado', 'movimientos cuadrados')}${fallas ? ` · ${fallas} ya no tenían sugerencia (cambió algo al aplicar las otras)` : ''}`);
  });
}

// ------------------------------------------------------------------ ordenar el banco con IA y crear reglas de los filtros
/** «Ordenando»: barras que se acomodan solas y el avance (con brillo mientras la IA lee el bloque que va). */
function animacionOrdenando() {
  const { hecho = 0, de = 1 } = ordenando, pct = Math.round(hecho / de * 100);
  return `<span class="cu-ordenando" role="status" aria-live="polite"><i class="cu-ord" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></i>
    <span class="cu-ord__txt"><b>La IA está ordenando tu banco</b><small>${hecho} de ${plural(de, 'tipo de movimiento', 'tipos de movimiento')} · ${pct} %</small></span>
    <i class="cu-ord__barra" aria-hidden="true"><b style="width:${Math.max(4, pct)}%"></b></i></span>`;
}
/** Un texto del banco más corto: sin números de cuenta largos ni separadores («BANCA EN LINEA TRANSFERENCIA A 0301… ASAMBLEA… -| Gastos…» → «Transferencia a ASAMBLEA… · Gastos…»). */
const textoBanco = t => {
  if (!/^(BANCA EN L[IÍ]NEA|TRANSFERENCIA|ACH)\b/i.test(String(t ?? ''))) return String(t ?? '');   // depósitos y comisiones: tal cual (el número de comercio dice la sucursal)
  let x = String(t ?? '').replace(/^BANCA EN L[IÍ]NEA\s+/i, '').replace(/^TRANSFERENCIA A\s+/i, 'Transferencia a ').replace(/^([A-Z][A-Z ]{1,20}?) - BANK\s+/i, 'A ');
  x = x.replace(/\b\d{7,}\b/g, '').split(/\s*-\|\s*/).map(p => p.trim()).filter(p => p && !/^[\d\s]+$/.test(p));
  return [...new Set(x)].join(' · ').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/\s+·/g, ' ·').trim() || String(t ?? '');
};
/** Si el mes que se mira está vacío pero hay datos en otros meses: un botón para ir al más cercano (el último antes de
    este, o si no el primero después). Así nadie cree que se perdió lo que subió por estar mirando otro mes. */
function irAlMesConDatos(lista, uno, varios) {
  const por = new Map(); for (const x of lista) { const m = String(x.fecha ?? '').slice(0, 7); if (m) por.set(m, (por.get(m) ?? 0) + 1); }
  if (!por.size || por.has(mes)) return '';
  const meses = [...por.keys()].sort(), ir = meses.filter(m => m < mes).pop() ?? meses[0];
  const nom = nombreMes(ir).toLowerCase();
  return `<span class="cu-ir-mes">Tienes ${plural(por.get(ir), uno, varios)} en ${esc(nom)}. <button type="button" class="btn btn--mini btn--tinta" data-ir-mes="${ir}">Ver ${esc(nom)}</button></span>`;
}
const aBase64 = bytes => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.readAsDataURL(new Blob([bytes])); });
/** Las liquidaciones de las plataformas: se leen aquí mismo (zip o PDF), se reconoce de qué plataforma es cada una, se
    guardan y cada depósito se cuadra con su período. */
function subirLiquidaciones() {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.zip,.pdf', multiple: true });
  input.addEventListener('change', async () => {
    if (!input.files?.length) return;
    aviso('Leyendo las liquidaciones…');
    let r;
    // lo que la app no sabe leer sola (otra plataforma), lo lee la IA; en la demostración, no
    const conIA = db.enModoReal() ? async ({ nombre, textos, bytes }) => {
      const r = await db.leerConIA('liquidacion', textos.length ? { nombre, texto: textos.join('\n').slice(0, 30000) } : { nombre, pdf: await aBase64(bytes) });
      return r?.liquidacion ?? null;
    } : null;
    try { r = await leerEstados([...input.files], { conIA }); } catch (e) { console.error('[cuadre]', e); return aviso('No se pudieron leer esos archivos. Sube el zip tal como lo baja el portal de la plataforma, o los PDF de cada período.', true); }
    if (!r.estados.length) return aviso(conIA ? 'No encontré liquidaciones de plataformas en esos archivos.' : `No reconocí liquidaciones en esos archivos. En la demostración Enlaza Cuentas lee solo las de ${PLATAFORMAS_CON_LECTOR.join(', ')}.`, true);
    db.guardarEstados(r.estados);
    const { cuadradas, semanas } = db.cuadrarPlataformas();
    render();
    const ok = semanas.filter(x => x.partes), no = semanas.filter(x => x.motivo), suma = (l, f) => l.reduce((a, x) => a + f(x), 0);
    const comision = suma(ok, x => x.partes.filter(p => p.tipo === 'cuenta').reduce((a, p) => a + p.monto, 0));
    const porque = x => x.motivo === 'sin-deposito' ? `todavía no está en el extracto el depósito de ${dinero(x.estado.total)}`
      : x.motivo === 'faltan-ventas' ? `${esc(x.estado.plataforma)} reporta ${dinero(x.reporta)} en ventas y en la caja hay ${dinero(x.caja)}: faltan ${dinero(x.reporta - x.caja)} por anotar`
      : `${esc(x.estado.plataforma)} reporta ${dinero(x.reporta)} y en la caja hay ${dinero(x.caja)}: revisa ese período`;
    const plataformas = [...new Set(r.estados.map(e => e.plataforma))];
    const semana = e => `${plataformas.length > 1 ? `${esc(e.plataforma)}, ` : ''}${fechaCorta(e.desde)} al ${fechaCorta(e.hasta)}`;
    dialogo('Liquidaciones de plataformas', `<p>Leí <b>${plural(r.estados.length, 'liquidación', 'liquidaciones')}</b> de ${esc(plataformas.join(', '))} (del ${fechaCorta(r.estados[0].desde)} al ${fechaCorta(r.estados.at(-1).hasta)}).</p>
      <p>${cuadradas ? `<b>${plural(cuadradas, 'depósito cuadrado', 'depósitos cuadrados')}</b> con su período: ventas ${dinero(suma(ok, x => x.reporta))} y lo que retuvo la plataforma ${dinero(-comision)} (comisión y cargos como gasto; el ITBMS de la comisión, como crédito fiscal).` : 'No había depósitos nuevos para cuadrar.'}
      ${suma(ok, x => x.sobra) > 0.005 ? ` En la caja hay ${dinero(suma(ok, x => x.sobra))} más que lo que reporta la plataforma en esos períodos (pedidos rechazados o cancelados): quedan sin cuadrar para que los revises.` : ''}</p>
      ${no.length ? `<p class="cu-mini-t">Sin cuadrar</p><ul class="cu-conc__lista">${no.map(x => `<li><span>${semana(x.estado)}: ${porque(x)}</span></li>`).join('')}</ul>` : ''}
      ${r.conIA ? `<p class="nota">${plural(r.conIA, 'archivo lo leyó', 'archivos los leyó')} la IA (no son de una plataforma que Enlaza Cuentas lea sola); revisé que cada resumen sume.</p>` : ''}
      ${r.sinLeer ? `<p class="nota">${plural(r.sinLeer, 'archivo quedó', 'archivos quedaron')} sin leer: la IA lee hasta 20 por vez. Súbelos de nuevo.</p>` : ''}
      ${r.ignorados.length ? `<p class="nota">No reconocí como liquidación: ${esc(r.ignorados.slice(0, 5).join(', '))}${r.ignorados.length > 5 ? '…' : ''}</p>` : ''}`, () => {}, 'Listo');
  });
  input.click();
}
async function ordenarBanco() {
  ordenando = { hecho: 0, de: db.patronesSinOrdenar().length }; render();
  const r = await db.ordenarConIA((hecho, de) => { ordenando = { hecho, de }; render(); });
  ordenando = ''; render();
  if (r.error) return aviso(r.error, true);
  aviso(r.nuevos ? `Listo: ${plural(r.nuevos, 'tipo nuevo', 'tipos nuevos')}. Filtra arriba por proveedor, socio, impuestos…` : 'No había nada nuevo que ordenar.');
  if (db.reglasDeFiltros().length) crearReglasIA();
}
function crearReglasIA() {
  const L = db.reglasDeFiltros(); if (!L.length) return aviso('No hay reglas nuevas que crear.');
  const nombreCta = c => db.catalogo().find(([x]) => x === c)?.[1] ?? c;
  dialogo('Reglas para que el banco se clasifique solo', `<p class="tenue">Con lo que ordenó la IA, estas reglas clasifican solos los movimientos que se repiten, ahora y cuando subas el próximo extracto. Quita las que no quieras; puedes borrarlas después en Banco › Reglas.</p>
    <ul class="cu-rs__lista cu-reglas-ia">${L.map((r, i) => `<li><label><input type="checkbox" name="r${i}" checked> Si dice <b>«${esc(r.contiene)}»</b> y ${r.sentido === 'entra' ? 'entra' : 'sale'} dinero → <b>${esc(nombreCta(r.contra_cuenta))}</b></label><small>${esc(r.tipo)}${r.nombre && r.nombre !== r.tipo ? ` · ${esc(r.nombre)}` : ''} · ${plural(r.n, 'movimiento', 'movimientos')}</small></li>`).join('')}</ul>`,
    x => {
      let n = 0; L.forEach((r, i) => { if (x[`r${i}`]) { const g = db.guardarRegla(r); if (!g?.error) n++; } });
      if (!n) return 'Elige al menos una regla.';
      const c = db.aplicarReglas(); render(); aviso(`${plural(n, 'regla creada', 'reglas creadas')} · ${plural(c, 'movimiento clasificado', 'movimientos clasificados')}`);
    }, 'Crear las reglas');
}

function dialogo(titulo, campos, enviar, boton = 'Guardar') {
  const d = document.createElement('dialog'); d.className = 'dialogo';
  const tid = `dlg-${++numDialogo}`; d.setAttribute('aria-labelledby', tid);
  d.innerHTML = `<form method="dialog"><header><h3 id="${tid}">${esc(titulo)}</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos">${campos}</div><p class="dialogo__error" role="alert"></p>
    <footer><button type="button" class="btn btn--suave" data-cerrar>Cancelar</button><button class="btn btn--tinta" value="ok">${esc(boton)}</button></footer></form>`;
  document.body.append(d); d.showModal();
  $$('[data-cerrar]', d).forEach(b => b.addEventListener('click', () => d.close()));
  d.addEventListener('close', () => d.remove());
  $('form', d).addEventListener('submit', e => { const error = enviar(Object.fromEntries(new FormData(e.target))); if (error) { e.preventDefault(); $('.dialogo__error', d).textContent = error; } });
  $('input:not([type=hidden]):not([type=checkbox]), select, textarea', d)?.focus();
  return d;
}
let numCampo = 0;
const campo = (etq, html) => { const id = `c-${++numCampo}`; return `<label class="campo" for="${id}"><span>${etq}</span>${html.replace(/<(input|select|textarea)\b/, `<$1 id="${id}"`)}</label>`; };

// ------------------------------------------------------------------ guardado (modo real)
function textoGuardado() { const e = db.estadoGuardado(); return e.fallidos ? `${I.alerta} No se guardó todo` : e.guardando ? `${I.reloj} Guardando…` : `${I.check} Todo guardado`; }
db.cuandoGuarde(e => { const g = document.getElementById('guardado'); if (g) { g.innerHTML = textoGuardado(); g.classList.toggle('cu-guardado--mal', !!e.fallidos); } if (e.fallidos && !document.querySelector('.cu-no-guardado') && document.querySelector('.portal') && !document.querySelector('dialog[open]')) render(); });
addEventListener('beforeunload', e => { if (db.estadoGuardado().guardando) { e.preventDefault(); e.returnValue = ''; } });

// ------------------------------------------------------------------ estado de la pantalla
let mes = hoyMes();
let leyendo = '';
// Menú corto: el historial de cambios va dentro de Libros; tu contador, conexiones y seguridad, dentro de Ajustes.
const RUTAS = [['resumen', 'Resumen', 'grafica'], ['bandeja', 'Bandeja', 'correo'], ['ventas', 'Ventas', 'pago'], ['gastos', 'Gastos', 'recibo'], ['proveedores', 'Proveedores', 'tienda'], ['planilla', 'Planilla', 'usuario'], ['banco', 'Banco', 'banco'],
  ['libros', 'Libros', 'hoja'], ['estados', 'Estados financieros', 'factura'], ['cierre', 'Cierre del mes', 'check'], ['ajustes', 'Ajustes', 'ajustes'], ['despacho', 'Mis clientes', 'usuario']];
// el panel del contador aparece si lleva más de un negocio (en la demostración, siempre)
const conDespacho = () => !db.enModoReal() || db.negocios().filter(x => x.rol === 'dueno' || x.rol === 'contador').length > 1;
const GRUPOS = () => db.rol() === 'registra' ? [['Tu trabajo', ['bandeja', 'ventas', 'gastos']], ['Cuenta', ['ajustes']]]
  : [...(conDespacho() && db.rol() !== 'mira' ? [['Despacho', ['despacho']]] : []), ['Tu negocio', ['resumen', 'bandeja', 'ventas', 'gastos', 'proveedores', 'planilla', 'banco']], ['Contabilidad', ['libros', 'estados', 'cierre']], ['Cuenta', ['ajustes']]];
const rutasPermitidas = () => GRUPOS().flatMap(([, rs]) => rs);
const ROL_TXT = { registra: ['Registras ventas, gastos y facturas.', 'El banco, los libros y la planilla los ve el dueño o el contador.'], mira: ['Puedes mirar todo.', 'No puedes cambiar nada: es acceso de solo lectura.'] };
// las direcciones de antes siguen sirviendo (#/historial, #/contador, #/conexiones, #/seguridad)
const ALIAS = { clientes: ['ventas', () => { ventasTab = 'clientes'; }], historial: ['libros', () => { libroTab = 'historial'; }], contador: ['ajustes', () => { ajustesTab = 'contador'; }], conexiones: ['ajustes', () => { ajustesTab = 'conexiones'; }], seguridad: ['ajustes', () => { ajustesTab = 'seguridad'; }] };
let ajustesTab = '';

function marco(ruta, cuerpo) {
  const N = db.negocio(), R = db.mes(mes);
  const pend = db.porRevisar().length;
  const contador = r => r === 'banco' && ordenando ? '<i class="cu-ord cu-ord--mini" role="img" aria-label="La IA está ordenando el banco" title="La IA está ordenando el banco"><i></i><i></i><i></i><i></i><i></i></i>'
    : r === 'bandeja' && pend ? `<b title="${plural(pend, 'factura por revisar', 'facturas por revisar')}">${pend}</b>` : r === 'banco' && R.sinCuadrar ? `<b title="${plural(R.sinCuadrar, 'movimiento sin cuadrar', 'movimientos sin cuadrar')}">${R.sinCuadrar}</b>` : '';
  const candado = r => (r === 'planilla' || r === 'proveedores') && !db.permite(r) ? `<i class="cu-plan-tag" title="Viene en el plan ${PLAN_TXT[db.FUNCION_PLAN[r]]}">${PLAN_TXT[db.FUNCION_PLAN[r]]}</i>` : '';
  const enlace = r => { const [, t, ic] = RUTAS.find(x => x[0] === r); return `<a href="#/${r}" class="${r === ruta ? 'activo' : ''}"${r === ruta ? ' aria-current="page"' : ''}>${I[ic]}<span>${t}</span>${contador(r)}${candado(r)}</a>`; };
  const menu = GRUPOS().map(([g, rs]) => `<span class="lado__grupo">${g}</span>${rs.map(enlace).join('')}`).join('');
  const varios = db.negocios().length > 1 ? `<label class="cu-negocio"><span>Negocio</span><select id="cambiar-negocio">${db.negocios().map(x => `<option value="${esc(x.id)}"${x.id === N.id ? ' selected' : ''}>${esc(x.nombre)}${x.rol === 'contador' ? ' (contador)' : ''}</option>`).join('')}</select></label>` : '';
  return `<div class="portal${menuAbierto ? ' menu-abierto' : ''}">
    <button type="button" class="cu-saltar" id="saltar">Ir al contenido</button>
    <aside class="lado" id="lado">
      <div class="cu-marca-fila"><a class="cu-logo cu-logo--lado" href="#/resumen" aria-label="Enlaza Cuentas, ir al resumen">${LOGO_CUENTAS('cu-m')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a></div>
      ${varios}<nav class="lado__nav" aria-label="Enlaza Cuentas">${menu}</nav>
      <div class="lado__pie">
        ${campana(true)}
        <button type="button" class="cu-avisos-btn" id="ver-recorrido">${I.info}<span>Ver el recorrido</span></button>
        <a class="cu-otro cu-opinion" href="https://wa.me/${WA_ENLAZA}?text=${encodeURIComponent(`Hola, tengo un comentario sobre Enlaza Cuentas (pantalla ${RUTAS.find(x => x[0] === ruta)?.[1] ?? ruta}, plan ${PLAN_TXT[db.plan()]}): `)}" target="_blank" rel="noopener" title="Cuéntanos qué mejorar o qué no entendiste: te leemos nosotros">${I.estrella}<span>Danos tu opinión</span></a>
        <a class="cu-otro" href="/app/" title="El sistema de WhatsApp y otros canales">${I.chat}<span>Enlaza canales</span></a>
        <div class="lado__cuenta"><span class="mini-av">${esc((N.nombre || '?').slice(0, 2).toUpperCase())}</span><span><b>${esc(N.nombre)}</b><small>${db.enModoReal() ? `${esc(db.correoUsuario())}${db.rol() === 'contador' ? ' · contador' : ''}` : 'Demostración'}</small></span></div>
        ${db.enModoReal() ? `<span class="cu-guardado" id="guardado" aria-live="polite">${textoGuardado()}</span>` : ''}
        <button type="button" class="btn btn--suave btn--mini" id="salir">${I.salir} ${db.enModoReal() ? 'Salir' : 'Salir de la demostración'}</button>
      </div>
    </aside>
    ${menuAbierto ? '<div class="cu-velo" id="velo"></div>' : ''}
    <div class="cuerpo">
      <header class="cu-movil"><button type="button" class="icono-btn" id="abrir-menu" aria-controls="lado" aria-expanded="${menuAbierto}" aria-label="Menú">${I.menu}</button><a class="cu-logo cu-logo--movil" href="#/resumen" aria-label="Enlaza Cuentas">${LOGO_CUENTAS('cu-c')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a>${campana()}</header>
      ${db.enModoReal() ? '' : '<div class="demo-banda">' + I.info + '<span><b>Demostración con datos de ejemplo.</b> Nada de esto es de un negocio real. Lo que cambies se guarda solo en este navegador.</span><label class="cu-ver-como">Ver como <select id="ver-como">' + [['dueno', 'Dueño'], ...db.ROLES.map(([r, t]) => [r, t])].map(([r, t]) => `<option value="${r}"${db.rol() === r ? ' selected' : ''}>${t}</option>`).join('') + '</select></label><label class="cu-ver-como">Plan <select id="ver-plan">' + ['esencial', 'negocio', 'completo'].map(p => `<option value="${p}"${db.plan() === p ? ' selected' : ''}>${PLAN_TXT[p]}</option>`).join('') + '</select></label><span class="demo-banda__botones"><button type="button" class="btn btn--suave btn--mini" id="demo-salir">' + I.salir + ' Salir</button><button type="button" class="btn btn--tinta btn--mini" id="demo-crear">Crear mi cuenta</button></span></div>'}
      ${db.listo() ? '' : '<div class="caja cu-falta">Enlaza Cuentas todavía no está activado en tu cuenta. Escríbenos y lo activamos.</div>'}
      ${db.pruebaHasta() ? (() => { const h = Math.max(1, Math.round((new Date(db.pruebaHasta()) - Date.now()) / 36e5)); return `<div class="caja cu-prueba">${I.estrella}<span><b>Prueba gratis:</b> te ${h === 1 ? 'queda 1 hora' : h < 48 ? `quedan ${h} horas` : `quedan ${Math.round(h / 24)} días`} con el plan Negocio. Todo lo que registres se queda contigo.</span><a href="#/ajustes" class="btn btn--tinta btn--mini" data-ir-plan>Elegir mi plan</a></div>`; })() : ''}
      ${db.estadoGuardado().fallidos ? `<div class="caja cu-no-guardado" role="alert">${I.alerta}<span><b>${plural(db.estadoGuardado().fallidos, 'cambio no se guardó', 'cambios no se guardaron')}.</b> Recarga para ver lo que de verdad quedó guardado y vuelve a hacer lo que faltó.</span><button type="button" class="btn btn--tinta btn--mini" id="recargar-datos">Recargar</button></div>` : ''}
      ${ROL_TXT[db.rol()] ? `<div class="caja cu-rol">${I.info}<span><b>${ROL_TXT[db.rol()][0]}</b> ${ROL_TXT[db.rol()][1]}</span></div>` : ''}
      <main class="vista" id="vista" tabindex="-1">${cuerpo}</main>
    </div>${cajaCampana()}${panelAsistente()}</div>`;
}
const cerrado = () => db.mesCerrado(mes) ? `<div class="caja cu-cerrado">${I.check}<span><b>${esc(nombreMes(mes))} está cerrado.</b> No se puede agregar ni cambiar nada de este mes. ${db.rol() === 'contador' || db.rol() === 'dueno' ? '<a href="#/cierre">Reabrirlo</a>' : ''}</span></div>` : '';
const cabecera = (titulo, ayuda, extra = '') => `<div class="cab-vista"><div><h1>${titulo}</h1><p>${ayuda}</p></div><div class="cu-cab">${extra}
    <div class="cu-mes" aria-label="Mes"><button type="button" class="icono-btn" data-mes="-1" aria-label="Mes anterior">‹</button><b>${esc(nombreMes(mes))}</b><button type="button" class="icono-btn" data-mes="1" aria-label="Mes siguiente"${mes >= hoyMes() ? ' disabled' : ''}>›</button></div></div></div>`;

// ------------------------------------------------------------------ vistas
const V = {};
// Guía de inicio: lo que conviene hacer al empezar (se esconde cuando está todo, o si la persona la oculta).
const claveGuia = () => `cuadre-guia-oculta-${db.negocio().id}`;
function guia() {
  if (db.rol() === 'contador' || !db.enModoReal()) return '';   // la demostración ya viene con datos
  try { if (localStorage.getItem(claveGuia())) return ''; } catch (_) {}
  const G = db.guiaDeInicio(), hechos = G.filter(x => x.ok).length;
  if (hechos === G.length) return '';
  return `<section class="caja cu-caja cu-guia-inicio"><h3>Empieza aquí <span class="pill pill--info">${hechos} de ${G.length}</span><button type="button" class="enlace-btn cu-guia-ocultar" id="ocultar-guia">Ocultar</button></h3>
    <ol class="cu-pasos-inicio">${G.map(x => `<li class="${x.ok ? 'cu-ok' : ''}">${x.ok ? I.check : `<i>${G.indexOf(x) + 1}</i>`}<span><b>${esc(x.texto)}</b><small>${esc(x.ayuda)}</small></span>${x.ok ? '' : x.accion ? `<button type="button" class="btn btn--mini btn--tinta" data-guia-accion="${x.accion}">Hacerlo</button>` : `<a class="btn btn--mini btn--suave" href="${x.ir}">Ir</a>`}</li>`).join('')}</ol></section>`;
}

// Resumen: lo que hay que hacer, cuánto dinero queda libre y cómo va el mes contra el anterior. Los gráficos, abajo.
const pctTexto = (n, bueno = 'sube') => n === null ? '' : n === 0 ? '<small class="tenue">igual</small>' : `<small class="${(n >= 0) === (bueno === 'sube') ? 'verde' : 'rojo'}">${n >= 0 ? '▲' : '▼'} ${Math.abs(n)} %</small>`;
function pendientesHoy() {
  const m = hoyMes(), ant = moverMes(m, -1), lista = [];
  const pend = db.porRevisar().length; if (pend) lista.push({ grave: true, ir: '#/bandeja', texto: plural(pend, 'factura por revisar', 'facturas por revisar'), ayuda: 'Lo demás se registró solo.' });
  for (const f of faltanFijas()) lista.push({ grave: true, ir: '#/bandeja', texto: `No ha llegado la factura de ${f.proveedor}`, ayuda: `${dinero(f.monto)} · suele llegar cerca del ${f.dia}${f.banco ? ' · el pago ya salió en el banco' : ''}` });
  const sinCuadrar = db.mes(m).sinCuadrar + (db.mesCerrado(ant) ? 0 : db.mes(ant).sinCuadrar);
  if (sinCuadrar) lista.push({ grave: false, ir: '#/banco', texto: plural(sinCuadrar, 'movimiento del banco sin cuadrar', 'movimientos del banco sin cuadrar'), ayuda: 'Puede ser algo que falta registrar.' });
  const I7 = proximoItbms(hoy()), itbms = db.itbms430(I7.mes).aPagar;
  if (I7.dias <= 10) lista.push({ grave: I7.dias <= 5, ir: '#/cierre', mes: I7.mes, texto: `Declarar el ITBMS de ${mesSolo(I7.mes)}: ${dinero(itbms)}`, ayuda: `Vence el ${fechaCorta(I7.vence)} (${I7.dias === 0 ? 'hoy' : I7.dias === 1 ? 'mañana' : `en ${I7.dias} días`}). Formulario 430.` });
  const R = db.mes(ant);
  if (!db.mesCerrado(ant) && (R.ventas.length || R.gastos.length) && Number(hoy().slice(8, 10)) >= 5) lista.push({ grave: false, ir: '#/cierre', mes: ant, texto: `Cerrar ${mesSolo(ant)}`, ayuda: 'Revisa la lista con tu contador y ciérralo para que no cambie.' });
  const deuda = db.porPagar(), vencidas = deuda.filter(x => x.estado === 'vencida'), pronto = deuda.filter(x => x.estado === 'por_vencer');
  if (vencidas.length) lista.push({ grave: true, ir: '#/proveedores', texto: `${plural(vencidas.length, 'factura de proveedor vencida', 'facturas de proveedores vencidas')}: ${dinero(vencidas.reduce((x, y) => x + y.saldo, 0))}`, ayuda: vencidas.map(x => x.gasto.proveedor).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  if (pronto.length) lista.push({ grave: false, ir: '#/proveedores', texto: `${plural(pronto.length, 'factura vence', 'facturas vencen')} esta semana: ${dinero(pronto.reduce((x, y) => x + y.saldo, 0))}`, ayuda: pronto.map(x => `${x.gasto.proveedor} (${fechaCorta(x.vence)})`).join(', ') });
  const cobrar = db.porCobrar().filter(x => x.estado === 'vencida');
  if (cobrar.length) lista.push({ grave: true, ir: '#/clientes', texto: `${plural(cobrar.length, 'venta a crédito vencida', 'ventas a crédito vencidas')}: te deben ${dinero(cobrar.reduce((x, y) => x + y.saldo, 0))}`, ayuda: cobrar.map(x => x.venta.cliente).filter((v, k, a) => a.indexOf(v) === k).join(', ') });
  for (const x of db.proximos(7).filter(x => x.tipo === 'propio')) lista.push({ grave: x.dias <= 2, ir: '#/cierre', texto: x.titulo, ayuda: `${x.dias === 0 ? 'Hoy' : x.dias === 1 ? 'Mañana' : `En ${x.dias} días`} · ${fechaCorta(x.fecha)}${x.nota ? ` · ${x.nota}` : ''}` });
  const sinRuc = db.mes(m).gastos.filter(g => g.monto >= 50 && !g.proveedor_ruc).length;
  if (sinRuc) lista.push({ grave: false, ir: '#/gastos', texto: plural(sinRuc, 'factura grande sin RUC', 'facturas grandes sin RUC'), ayuda: 'Lo pide el informe de compras de la DGI.' });
  return lista;
}
function dineroHoy() {
  const m = hoyMes(), I7 = proximoItbms(hoy()), A = db.libro(), S = C.saldos(A, '', hoy());
  const itbms = [...new Set([I7.mes, m])].map(x => ({ concepto: x === I7.mes ? `ITBMS de ${mesSolo(x)} (vence el ${fechaCorta(I7.vence)})` : `ITBMS acumulado de ${mesSolo(x)}`, monto: db.itbms430(x).aPagar }));
  const fijas = [...faltanFijas().filter(f => f.mes !== m), ...db.fijos(m).filter(f => f.estado !== 'llego')].filter(f => !f.banco);
  const cxp = -(S.get('2101')?.saldo ?? 0);
  return dineroLibre(S, [...itbms, ...(fijas.length ? [{ concepto: `Facturas fijas por pagar (${fijas.map(f => f.proveedor).join(', ')})`, monto: fijas.reduce((x, f) => x + f.monto, 0) }] : []), { concepto: 'Facturas de proveedores por pagar', monto: cxp }]);
}
/** Ventas por día del mes: cada día hasta hoy (o hasta fin de mes), con líneas de referencia en dólares. */
function graficaDias(porDia, m, enCurso) {
  if (!porDia.length) return '';
  const [y, mm] = m.split('-').map(Number), ultimo = new Date(y, mm, 0).getDate();
  const hasta = enCurso ? Number(db.hoyPanama().slice(8, 10)) : ultimo;
  const monto = Object.fromEntries(porDia.map(x => [Number(x.fecha.slice(8, 10)), x.monto]));
  const dias = Array.from({ length: hasta }, (_, i) => ({ d: i + 1, monto: monto[i + 1] || 0 }));
  const total = dias.reduce((t, x) => t + x.monto, 0), conVentas = dias.filter(x => x.monto > 0);
  const mejor = conVentas.reduce((a, b) => (b.monto > a.monto ? b : a), conVentas[0]);
  // tope redondeado hacia arriba para que las líneas den números limpios
  const paso = (() => { const crudo = mejor.monto / 3, mag = Math.pow(10, Math.floor(Math.log10(crudo || 1))); return [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= crudo) || mag * 10; })();
  const tope = paso * 3;
  const corto = n => n >= 1000 ? `$${(n / 1000).toLocaleString('es-PA', { maximumFractionDigits: 1 })}k` : `$${Math.round(n)}`;
  const finDe = d => [0, 6].includes(new Date(y, mm - 1, d).getDay());
  const barras = dias.map(x => {
    const h = x.monto ? Math.max(2, x.monto / tope * 100) : 0, esHoy = enCurso && x.d === hasta, esMejor = x === mejor;
    const etiqueta = esMejor ? `<em class="cu-dia__valor">${corto(x.monto)}</em>` : '';
    return `<li class="${esHoy ? 'hoy ' : ''}${esMejor ? 'mejor ' : ''}${finDe(x.d) ? 'finde' : ''}" title="${esc(fechaCorta(`${m}-${String(x.d).padStart(2, '0')}`))}: ${x.monto ? dinero(x.monto) : 'sin ventas'}">
      <span class="cu-dia__col" style="--h:${h.toFixed(1)}%">${etiqueta}<i style="height:${h.toFixed(1)}%"></i></span><small>${x.d}</small></li>`;
  }).join('');
  const lineas = [3, 2, 1].map(k => `<span style="bottom:${(k / 3 * 100).toFixed(2)}%"><b>${corto(paso * k)}</b></span>`).join('');
  return `<div class="cu-dia-cab"><h3>Ventas por día</h3><p><span>Total <b>${dinero(total)}</b></span><span>Promedio <b>${dinero(total / (conVentas.length || 1))}</b> por día con ventas</span><span>Mejor día <b>${mejor.d}</b> (${dinero(mejor.monto)})</span></p></div>
    <div class="cu-dia-graf"><div class="cu-dia-lineas" aria-hidden="true">${lineas}</div><ol class="cu-dia-barras" style="--n:${dias.length}">${barras}</ol></div>`;
}
V.resumen = () => {
  const R = db.mes(mes), enCurso = mes === hoyMes();
  const vivo = db.integraciones().some(x => x.estado === 'conectada');
  const maxD = Math.max(1, ...R.porDia.map(x => x.monto)), maxS = Math.max(1, ...R.porSucursal.map(x => x.monto)), maxC = Math.max(1, ...R.porCategoria.map(x => x.monto));
  const dias = graficaDias(R.porDia, mes, enCurso);
  const barras = (lista, max) => lista.map(x => `<li><span>${esc(x.nombre)}</span><i><i style="width:${Math.round(x.monto / max * 100)}%"></i></i><b>${dinero(x.monto)}</b></li>`).join('');

  // 1. lo que tienes que hacer (solo en el mes en curso)
  const P = enCurso ? pendientesHoy() : [];
  const hacer = !enCurso ? '' : `<section class="caja cu-caja cu-hacer"><h3>Lo que tienes que hacer ${P.length ? `<span class="pill pill--aviso">${P.length}</span>` : ''}</h3>${P.length
    ? `<ul class="cu-tareas">${P.map(t => `<li><a href="${t.ir}" class="cu-tarea${t.grave ? ' cu-tarea--grave' : ''}"${t.mes ? ` data-ir-mes="${t.mes}"` : ''}><i>${t.grave ? I.alerta : I.info}</i><span><b>${esc(t.texto)}</b><small>${esc(t.ayuda)}</small></span>${I.flecha}</a></li>`).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>Todo al día.</b> No hay facturas por revisar, el banco cuadra y no falta ninguna factura fija.</span></p>`}</section>`;

  // 2. tu dinero (solo en el mes en curso)
  let plata = '';
  if (enCurso) {
    const Dn = dineroHoy();
    plata = `<section class="caja cu-caja cu-plata"><h3>Tu dinero hoy</h3>
      <div class="cu-plata__libre"><small>Te queda libre</small><b class="${Dn.libre < 0 ? 'rojo' : ''}">${dinero(Dn.libre)}</b><span>de ${dinero(Dn.disponible)} en caja y banco</span></div>
      <dl class="cu-dl"><div><dt>Caja (efectivo)</dt><dd>${dinero(Dn.caja)}</dd></div><div><dt>Banco</dt><dd>${dinero(Dn.bancos)}</dd></div>
        ${Dn.comprometido.map(x => `<div class="cu-dl__menos"><dt>${esc(x.concepto)}</dt><dd>−${dinero(x.monto)}</dd></div>`).join('')}
        <div class="cu-dl__total"><dt>Libre</dt><dd>${dinero(Dn.libre)}</dd></div></dl>
      ${(() => { const t = db.porCobrar().reduce((s, x) => s + x.saldo, 0); return t ? `<p class="cu-te-deben"><a href="#/clientes">Además, tus clientes te deben <b>${dinero(t)}</b></a> (no cuenta como libre hasta que te paguen).</p>` : ''; })()}
      <label class="cu-check"><input type="checkbox" id="cobra-itbms"${db.cobraItbms() ? ' checked' : ''}> Mis precios incluyen ITBMS (7 %)</label>
      <p class="nota">Según lo registrado en Enlaza Cuentas. El ITBMS es aproximado: confírmalo con tu contador antes de declarar.</p></section>`;
  }

  // 3. cómo va el mes contra el anterior (a la misma fecha)
  const Cv = comoVa(db.ventas(), db.gastos(), mes, hoy()), na = nombreMes(Cv.mesAnterior).split(' ')[0], nam = mesSolo(Cv.mesAnterior);
  const filaCv = (t, k, bueno) => `<tr><td>${t}</td><td class="num"><b>${dinero(Cv.actual[k])}</b></td><td class="num tenue">${dinero(Cv.anterior[k])}</td><td class="num">${pctTexto(Cv.cambio[k], bueno)}</td></tr>`;
  const va = `<section class="caja cu-caja cu-va"><h3>${enCurso ? 'Cómo va el mes' : `Cómo fue ${esc(mesSolo(mes))}`}</h3>
    <p class="tenue cu-va__nota">${Cv.enCurso ? `Del 1 al ${Cv.dia}, contra el 1 al ${Cv.dia} de ${nam}.` : `Mes completo, contra ${nam}.`} Sin ITBMS.</p>
    <table class="cu-estado"><thead><tr><th></th><th class="num">${esc(nombreMes(mes).split(' ')[0])}</th><th class="num tenue">${esc(na)}</th><th></th></tr></thead><tbody>
      ${filaCv('Ventas', 'ventas', 'sube')}${filaCv('Gastos', 'gastos', 'baja')}<tr class="cu-estado__final"><td>${Cv.actual.ganancia >= 0 ? 'Ganancia' : 'Pérdida'}</td><td class="num ${Cv.actual.ganancia < 0 ? 'rojo' : ''}">${dinero(Cv.actual.ganancia)}</td><td class="num tenue">${dinero(Cv.anterior.ganancia)}</td><td class="num">${pctTexto(Cv.cambio.ganancia)}</td></tr></tbody></table>
    ${Cv.subieron.length ? `<div class="cu-subieron"><b>Gastos que subieron</b><ul>${Cv.subieron.map(x => `<li><span>${esc(x.categoria)}</span><span class="num">${dinero(x.antes)} → <b>${dinero(x.monto)}</b> <small class="rojo">+${dinero(x.diferencia)}</small></span></li>`).join('')}</ul></div>` : ''}</section>`;

  const arriba = enCurso ? `${guia()}${hacer}<div class="cu-fila">${plata}${va}</div>` : `<div class="cu-fila">${va}<section class="caja cu-caja"><h3>Banco</h3><p class="tenue">${R.banco.length ? `${plural(R.banco.length, 'movimiento', 'movimientos')} · entró ${dinero(R.bancoEntro)} · salió ${dinero(R.bancoSalio)}` : 'No subiste el extracto de este mes.'}</p>${R.sinCuadrar ? `<a class="btn btn--tinta" href="#/banco">${plural(R.sinCuadrar, 'movimiento sin cuadrar', 'movimientos sin cuadrar')}</a>` : R.banco.length ? `<span class="pill pill--pagado">${I.check} Todo cuadra</span>` : ''}${db.mesCerrado(mes) ? ` <span class="pill pill--pagado">Mes cerrado</span>` : ''}</section></div>`;
  return cabecera('Resumen', enCurso ? 'Lo que tienes que hacer, cuánto dinero te queda libre y cómo va el mes.' : 'Cómo fue el mes, comparado con el anterior.',
      `${vivo && enCurso ? `<span class="cu-vivo"><i></i>En vivo · hoy ${dinero(R.hoy)}</span>` : ''}<button type="button" class="btn btn--suave" id="exportar" title="Ventas, gastos, banco y resumen del mes, para tu contador">${I.hoja} Excel del mes</button>`)
    + arriba + `
    <section class="caja cu-caja cu-dia-caja">${dias || '<h3>Ventas por día</h3><p class="tenue">Todavía no hay ventas este mes.</p>'}</section>
    <div class="cu-fila">
      <section class="caja cu-caja"><h3>Ventas por sucursal</h3>${R.porSucursal.length ? `<ul class="cu-barras">${barras(R.porSucursal, maxS)}</ul>` : '<p class="tenue">Sin ventas este mes.</p>'}</section>
      <section class="caja cu-caja"><h3>Gastos por categoría</h3>${R.porCategoria.length ? `<ul class="cu-barras cu-barras--gasto">${barras(R.porCategoria, maxC)}</ul>` : '<p class="tenue">Sin gastos este mes.</p>'}</section></div>`;
};
let ventasTab = 'ventas';
/** Cómo va una venta a crédito: por cobrar (con su vencimiento), vencida o cobrada. */
function estadoCobro(v, deuda = new Map(db.porCobrar().map(x => [x.venta.id, x]))) {
  const x = deuda.get(v.id);
  if (!x) return '<span class="pill pill--pagado">A crédito · cobrada</span>';
  return `<span class="pill ${x.estado === 'vencida' ? 'pill--vencido' : 'pill--aviso'}">${x.estado === 'vencida' ? `Vencida hace ${plural(-x.dias, 'día', 'días')}` : `Por cobrar · vence ${fechaCorta(x.vence)}`}</span>`;
}
/** Si con esta venta el cliente pasa su límite de crédito, avisarlo (no se bloquea). */
function avisoLimite(nombre) {
  const c = nombre && db.clientes().find(x => x.nombre === nombre || x.compras.some(v => v.cliente === nombre));
  if (c?.sobreLimite) setTimeout(() => aviso(`${c.nombre} pasó su límite de crédito: debe ${dinero(c.porCobrar)} de ${dinero(c.limite_credito)}.`, true), 600);
}
V.ventas = () => {
  if (db.rol() === 'registra') ventasTab = 'ventas';   // lo por cobrar depende de los cobros, que ve el dueño o el contador
  const tabs = db.rol() === 'registra' ? '' : `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['ventas', 'Ventas del mes'], ['clientes', `Clientes y por cobrar${db.porCobrar().length ? ` (${db.porCobrar().length})` : ''}`]].map(([id, t]) => `<button type="button" role="tab" data-ventas-tab="${id}" aria-selected="${ventasTab === id}">${t}</button>`).join('')}</div></div>`;
  if (ventasTab === 'clientes' && !db.permite('credito')) return `<div class="cab-vista"><div><h1>Ventas</h1><p>Tus ventas del mes y, con el plan Negocio, tus clientes a crédito.</p></div></div>${tabs}${bloqueado('credito')}`;
  if (ventasTab === 'clientes') return `<div class="cab-vista"><div><h1>Ventas</h1><p>Tus clientes, lo que te deben y cuándo vence. Se arma solo con tus ventas a crédito.</p></div><div class="cu-cab">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="venta-credito">${I.mas} Venta a crédito</button>`}</div></div>` + tabs + panelClientes();
  const R = db.mes(mes), deuda = new Map(db.porCobrar().map(x => [x.venta.id, x]));
  const origen = v => v.origen === 'manual' ? '<span class="pill pill--neutro">A mano</span>' : v.origen === 'canales' ? '<span class="pill pill--info">Enlaza canales</span>' : v.origen === 'archivo' ? '<span class="pill pill--neutro">De archivo</span>' : `<span class="pill pill--pagado">${esc(SISTEMA[v.origen] || v.origen)}</span>`;
  const filas = [...R.ventas].reverse().map(v => `<tr><td class="tenue">${fechaCorta(v.fecha)}</td><td><b>${esc(v.cliente || v.concepto || 'Venta')}</b>${v.cliente && v.concepto ? `<small>${esc(v.concepto)}</small>` : ''}${v.referencia ? `<small class="mono">${esc(v.referencia)}</small>` : ''}</td>
      <td>${esc(v.sucursal) || '<span class="tenue">—</span>'}</td><td>${origen(v)}</td><td class="tenue">${v.forma === 'credito' ? estadoCobro(v, deuda) : esc(FORMA[v.forma] || 'Otro')}</td><td class="num"><b>${dinero(v.monto)}</b>${notaTxt(v.id)}</td>
      <td class="acciones">${v.origen === 'manual' ? `<button type="button" class="icono-btn" data-editar-venta="${esc(v.id)}" aria-label="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-anular-venta="${esc(v.id)}" aria-label="Anular" title="Anular">${I.basura}</button>` : ''}${v.origen === 'canales' ? '' : `<button type="button" class="icono-btn" data-nota-venta="${esc(v.id)}" aria-label="Nota de crédito" title="Nota de crédito (devolución o descuento)">${I.deshacer}</button>`}${v.origen === 'canales' ? '' : (() => { const f = db.facturasDe(v.id).at(-1); return `<button type="button" class="icono-btn${f ? ' cu-fe-hecha' : ''}" data-factura-venta="${esc(v.id)}" aria-label="Factura electrónica" title="${f ? `Factura electrónica ${esc(f.punto)}-${String(f.numero).padStart(10, '0')}${f.estado === 'demo' ? ' (demostración)' : ''}` : 'Emitir factura electrónica (DGI)'}">${I.factura}</button>`; })()}</td></tr>`).join('');
  return cabecera('Ventas', 'Todo lo que entra: lo que registras aquí, lo que llega de tus sistemas conectados y los cobros de Enlaza canales.', db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--tinta" id="nueva-venta">${I.mas} Agregar venta</button>`) + tabs + cerrado() + (db.mesCerrado(mes) ? '' : zona('ventas')) + `
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>Venta</th><th>Sucursal</th><th>De dónde</th><th>Forma</th><th class="num">Total</th><th></th></tr></thead>
      <tbody>${filas || `<tr><td colspan="7" class="vacio">No hay ventas en ${esc(mesSolo(mes))}. ${irAlMesConDatos(db.ventas().filter(v => !v.anulado_el), 'venta', 'ventas') || 'Agrégalas a mano o conecta tu sistema de cobros en Conexiones.'}</td></tr>`}</tbody>
      ${R.ventas.length ? `<tfoot><tr><td colspan="5">Total del mes</td><td class="num"><b>${dinero(R.entro)}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
};
const zona = tipo => `<div class="subir4 subir4--grande${leyendo ? ' subir4--leyendo' : ''}" id="zona" data-tipo="${tipo}">
    <label class="subir4__zona" for="archivo">${I.subir}<span><b>${leyendo ? `Leyendo ${esc(leyendo)}…` : tipo === 'bandeja' ? 'O sube documentos aquí' : tipo === 'gastos' ? 'Sube tus facturas y recibos' : tipo === 'ventas' ? 'Importa ventas de otro sistema' : 'Sube el extracto del banco'}</b>
      <small>${leyendo ? 'Puede tardar unos segundos.' : tipo === 'bandeja' ? `PDF, fotos, Word o Excel, hasta ${MAX_ARCHIVOS} a la vez: facturas, extractos, comprobantes de pago, notas de crédito. La IA ve qué es cada uno y lo pone en su sección.` : tipo === 'ventas' ? 'Excel, CSV o JSON exportado de tu punto de venta o tienda. Antes de importar ves cómo quedará cada fila.' : tipo === 'gastos' ? `Fotos, PDF, Word, Excel o JSON; hasta ${MAX_ARCHIVOS} a la vez. La IA saca proveedor, fecha, total e ITBMS, y tú eliges qué guardar.` : 'Excel, CSV, JSON o PDF del estado de cuenta. Cada movimiento se cuadra con tus ventas y gastos.'}</small></span>
      ${leyendo ? '' : '<span class="btn btn--tinta btn--mini subir4__boton">Elegir archivos</span>'}</label>
    <input type="file" id="archivo" accept="${tipo === 'banco' ? '.xlsx,.xls,.csv,.json,.pdf,.txt' : tipo === 'ventas' ? '.xlsx,.xls,.csv,.json' : ACEPTA}" multiple hidden${leyendo ? ' disabled' : ''}></div>`;
/** Cómo va una compra a crédito: por pagar (con su vencimiento), vencida o pagada. */
function estadoCredito(g, deuda = new Map(db.porPagar().map(x => [x.gasto.id, x]))) {
  const x = deuda.get(g.id);
  if (!x) return '<span class="pill pill--pagado">A crédito · pagada</span>';
  return `<span class="pill ${x.estado === 'vencida' ? 'pill--vencido' : 'pill--aviso'}">${x.estado === 'vencida' ? `Vencida hace ${plural(-x.dias, 'día', 'días')}` : `Por pagar · vence ${fechaCorta(x.vence)}`}</span>`;
}
let gastosTab = 'gastos', conteoAbierto = null;
V.gastos = () => {
  const tabsG = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['gastos', 'Gastos del mes'], ['inventario', 'Inventario']].map(([id, t]) => `<button type="button" role="tab" data-gastos-tab="${id}" aria-selected="${gastosTab === id}">${t}</button>`).join('')}</div></div>`;
  if (gastosTab === 'inventario' && !db.permite('inventario')) return `<div class="cab-vista"><div><h1>Gastos</h1><p>Tus gastos del mes y, con el plan Negocio, el inventario.</p></div></div>${tabsG}${bloqueado('inventario')}`;
  if (gastosTab === 'inventario') return `<div class="cab-vista"><div><h1>Gastos</h1><p>El inventario se cuenta al cierre del mes: Enlaza Cuentas ajusta solo el costo de ventas (inventario inicial + compras − inventario final).</p></div></div>` + tabsG + panelInventario();
  const R = db.mes(mes), deuda = new Map(db.porPagar().map(x => [x.gasto.id, x]));
  const filas = [...R.gastos].reverse().map(g => `<tr><td class="tenue">${fechaCorta(g.fecha)}</td><td><b>${esc(g.proveedor || g.concepto)}</b>${g.proveedor && g.concepto ? `<small>${esc(g.concepto)}</small>` : ''}</td>
      <td>${esc(g.categoria)}</td><td class="tenue">${g.forma === 'credito' ? estadoCredito(g, deuda) : esc(FORMA[g.forma] || 'Otro')}</td><td class="num tenue">${g.itbms ? dinero(g.itbms) : '—'}</td><td class="num"><b>${dinero(g.monto)}</b>${notaTxt(g.id)}</td>
      <td class="acciones"><button type="button" class="icono-btn" data-editar-gasto="${esc(g.id)}" aria-label="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-anular-gasto="${esc(g.id)}" aria-label="Anular" title="Anular">${I.basura}</button><button type="button" class="icono-btn" data-nota-gasto="${esc(g.id)}" aria-label="Nota de crédito" title="Nota de crédito del proveedor (devolución o descuento)">${I.deshacer}</button></td></tr>`).join('');
  return cabecera('Gastos', 'Lo que sale: facturas y recibos con su ITBMS y su categoría.', db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--suave" id="nuevo-gasto">${I.mas} Agregar a mano</button>`) + tabsG + cerrado() + (db.mesCerrado(mes) ? '' : zona('gastos')) + `
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>Proveedor</th><th>Categoría</th><th>Forma</th><th class="num">ITBMS</th><th class="num">Total</th><th></th></tr></thead>
      <tbody>${filas || `<tr><td colspan="7" class="vacio">No hay gastos en ${esc(mesSolo(mes))}. ${irAlMesConDatos(db.gastos().filter(g => !g.anulado_el), 'gasto', 'gastos') || 'Sube tus facturas o agrega uno a mano.'}</td></tr>`}</tbody>
      ${R.gastos.length ? `<tfoot><tr><td colspan="4">Total del mes</td><td class="num">${dinero(R.itbmsPagado)}</td><td class="num"><b>${dinero(R.salio)}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
};
// ------------------------------------------------------------------ banco: movimientos, conciliación y reglas
let bancoTab = 'movimientos', cuentaSel = '1102', filtroBanco = 'todos', buscarBanco = '', reglaPropuesta = null, tipoBanco = '', ordenando = '', periodoBanco = 'mes', limiteBanco = 100;
const seleccion = new Set();
const cuentaActual = () => { const L = db.cuentasBancarias(); return L.find(c => c.cuenta_contable === cuentaSel) ?? L[0]; };
const nombreCuenta = (c, monto = null) => c === 'traspaso' ? 'Traspaso recibido (ya contado en la otra cuenta)'
  : (monto !== null && CLASES.find(k => k.contra === c && (k.sentido === 'ambos' || (k.sentido === 'sale') === (monto < 0)))?.nombre) || C.cuenta(c).nombre;
/** Opciones para clasificar un movimiento en una cuenta: las de siempre, traspasos y todo el catálogo. */
function opcionesClasificar(m, actual = '') {
  const sale = m.monto < 0, propia = cuentaActual().cuenta_contable;
  const rapidas = CLASES.filter(c => c.sentido === 'ambos' || (c.sentido === 'sale') === sale);
  const otrasCtas = db.cuentasBancarias().filter(c => c.cuenta_contable !== propia);
  const op = (v, t) => `<option value="cuenta:${v}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`;
  return `<optgroup label="Clasificar como">${rapidas.map(c => op(c.contra, c.nombre)).join('')}</optgroup>
    ${otrasCtas.length ? `<optgroup label="Entre tus cuentas">${sale ? otrasCtas.map(c => op(c.cuenta_contable, `Traspaso a ${c.nombre}`)).join('') : op('traspaso', 'Traspaso recibido de otra cuenta')}</optgroup>` : ''}
    <optgroup label="Otra cuenta del catálogo">${db.catalogo().filter(([c]) => c !== propia && !rapidas.some(r => r.contra === c)).map(([c, n]) => op(c, `${c} · ${n}`)).join('')}</optgroup>`;
}
/** Lo que se ofrece para un movimiento sin cuadrar y sin candidato, según su tipo: un aporte de socio, la planilla, la CSS o
    un impuesto no son una venta ni un gasto suelto, y los depósitos de tarjeta, Yappy o efectivo cuadran con ventas que ya existen. */
function accionRapida(m) {
  const t = db.tipoDe(m)?.categoria, sale = m.monto < 0, cta = db.TIPOS_BANCO[t]?.cuenta?.[sale ? 'sale' : 'entra'];
  if (t === 'salario') return `<button type="button" class="enlace-btn" data-ir-planilla="${esc(m.fecha.slice(0, 7))}" title="Los pagos de planilla se cuadran desde Planilla, no como gasto suelto">Es un pago de planilla</button>`;
  const TXT = { socio: sale ? 'Es un retiro de socio' : 'Es un aporte de socio', prestamo: sale ? 'Es el pago de un préstamo' : 'Es un préstamo recibido', impuesto: 'Es un pago de impuestos', css: 'Es el pago de la CSS' };
  if (cta && TXT[t]) return `<button type="button" class="enlace-btn" data-clasificar-mov="${esc(m.id)}" data-contra="${esc(cta)}" title="Se registra en ${esc(nombreCuenta(cta, m.monto))}, no como ${sale ? 'gasto' : 'venta'}">${TXT[t]}</button>`;
  if (['tarjeta', 'clave', 'enlinea', 'yappy', 'plataforma', 'vales', 'traspaso', 'devolucion'].includes(t)) return '';   // cuadran con ventas o con otra cuenta, no son ventas nuevas
  return `<button type="button" class="enlace-btn" data-${sale ? 'gasto' : 'venta'}-mov="${esc(m.id)}">Registrar como ${sale ? 'gasto' : 'venta'}</button>`;
}
function filaMovimiento(m, saldo) {
  const c = db.candidatos(m), actual = m.cuadra_tipo === 'otro' ? (m.contra_cuenta ? `cuenta:${m.contra_cuenta}` : 'otro') : m.cuadra_tipo === 'varios' ? 'varios' : m.cuadra_tipo ? `${m.cuadra_tipo}:${m.cuadra_id}` : '';
  const ya = m.cuadra_tipo && !['otro', 'varios'].includes(m.cuadra_tipo) && !c.some(x => `${x.tipo}:${x.id}` === actual) ? `<option value="${esc(actual)}" selected>${esc(db.textoCuadre(m))}</option>` : '';
  const opciones = `<option value="">Sin cuadrar</option>${ya}${m.cuadra_tipo === 'otro' && !m.contra_cuenta ? '<option value="otro" selected>Otro (sin cuenta: clasifícalo)</option>' : ''}${m.cuadra_tipo === 'varios' ? `<option value="varios" selected>Dividido en ${m.partes?.length ?? 0} partes</option>` : ''}
    ${c.length ? `<optgroup label="Cuadra con">${c.map(x => `<option value="${esc(`${x.tipo}:${x.id}`)}"${`${x.tipo}:${x.id}` === actual ? ' selected' : ''}>${esc(x.texto)}${x.dias ? ` (${Math.round(x.dias)} d)` : ''}</option>`).join('')}</optgroup>` : ''}
    ${opcionesClasificar(m, m.contra_cuenta || '')}<optgroup label="Más"><option value="dividir">Dividir en varias partes…</option></optgroup>`;
  const sinCuenta = m.cuadra_tipo === 'otro' && !m.contra_cuenta;
  return `<tr class="${!m.cuadra_tipo || sinCuenta ? 'cu-sin' : ''}"><td class="cu-chk"><input type="checkbox" data-sel="${esc(m.id)}"${seleccion.has(m.id) ? ' checked' : ''} aria-label="Elegir"></td><td class="tenue">${fechaCorta(m.fecha)}</td>
    <td><b>${esc(m.descripcion || 'Movimiento')}</b>${(() => { const t = db.tipoDe(m); return t ? `<small class="cu-tipo cu-tipo--${esc(t.categoria)}">${esc(t.nombre)}</small>` : ''; })()}${m.referencia ? `<small>Ref. ${esc(m.referencia)}</small>` : ''}${m.regla_id ? '<small class="cu-auto">Por una regla</small>' : ''}${m.nota ? `<small>${esc(m.nota)}</small>` : ''}</td>
    <td class="num cu-monto"><b class="${m.monto > 0 ? 'verde' : ''}">${m.monto > 0 ? '+' : ''}${dinero(m.monto)}</b></td>${saldo !== undefined ? `<td class="num tenue">${dinero(saldo)}</td>` : ''}
    <td><select class="cu-cuadra" data-cuadrar="${esc(m.id)}" aria-label="Con qué cuadra">${opciones}</select>
      ${(() => { const sg = !m.cuadra_tipo && db.sugerencia(m); return sg ? `<div class="cu-sug">${I.rayo}<span>${esc(sg.texto)}</span><span class="cu-ayuda" tabindex="0" role="note" aria-label="${esc(queHaraSug(sg))}" data-ayuda="${esc(queHaraSug(sg))}">?</span><button type="button" class="btn btn--mini btn--tinta" data-aplicar-sug="${esc(m.id)}">Aplicar</button></div>`
        : !m.cuadra_tipo && !c.length ? accionRapida(m) : ''; })()}</td>
    <td class="acciones"><button type="button" class="icono-btn" data-borrar-mov="${esc(m.id)}" aria-label="Quitar">${I.basura}</button></td></tr>`;
}
V.banco = () => {
  const L = db.cuentasBancarias(), cta = cuentaActual(); cuentaSel = cta.cuenta_contable;
  // el periodo: el mes que se mira, su año entero o todo lo que hay
  const anio = mes.slice(0, 4), enPeriodo = f => periodoBanco === 'mes' ? f.startsWith(mes) : periodoBanco === 'anio' ? f.startsWith(anio) : true;
  const todos = db.movimientosDe(cuentaSel).filter(m => enPeriodo(m.fecha));
  const mesesP = periodoBanco === 'mes' ? [mes] : [...new Set(todos.map(m => m.fecha.slice(0, 7)))].sort();
  const extP = periodoBanco === 'mes' ? db.extracto(cuentaSel, mes) : { saldo_inicial: mesesP.length ? db.extracto(cuentaSel, mesesP[0]).saldo_inicial ?? null : null, saldo_final: mesesP.length ? db.extracto(cuentaSel, mesesP.at(-1)).saldo_final ?? null : null };
  const S = saldosDelMes(todos, extP), corrido = saldoCorrido(todos, S.inicial);
  const nombreP = periodoBanco === 'mes' ? mesSolo(mes) : periodoBanco === 'anio' ? anio : 'todo';
  const periodoBar = `<div class="seg cu-periodo-banco" role="group" aria-label="Periodo">${[['mes', nombreMes(mes)], ['anio', `Año ${anio}`], ['todo', 'Todo']].map(([id, t]) => `<button type="button" data-periodo-banco="${id}" aria-pressed="${periodoBanco === id}">${esc(t)}</button>`).join('')}</div>`;
  // en año o todo: un renglón por mes, para ver dónde falta y entrar a ese mes
  const porMes = periodoBanco === 'mes' ? '' : (() => {
    const filas = mesesP.map(m => { const L = todos.filter(x => x.fecha.startsWith(m)), e = db.extracto(cuentaSel, m);
      const ent = L.filter(x => x.monto > 0).reduce((a, x) => a + x.monto, 0), sal = L.filter(x => x.monto < 0).reduce((a, x) => a - x.monto, 0);
      const sin = L.filter(x => !x.cuadra_tipo || (x.cuadra_tipo === 'otro' && !x.contra_cuenta)).length;
      return `<tr><td><button type="button" class="enlace-btn" data-ir-mes="${m}">${esc(nombreMes(m))}</button></td><td class="num">${L.length}</td><td class="num verde">+${dinero(ent)}</td><td class="num">−${dinero(sal)}</td>
        <td class="num">${e.saldo_final !== null && e.saldo_final !== undefined ? dinero(e.saldo_final) : '<span class="tenue">—</span>'}</td><td class="num">${sin ? `<span class="pill pill--aviso">${sin}</span>` : `<span class="pill pill--pagado">${I.check}</span>`}</td></tr>`; }).join('');
    return `<details class="caja cu-caja cu-por-mes" open><summary><b>Mes por mes</b> <span class="tenue">· toca un mes para verlo solo</span></summary>
      <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th><th class="num">Movimientos</th><th class="num">Entró</th><th class="num">Salió</th><th class="num">Saldo final</th><th class="num">Sin cuadrar</th></tr></thead><tbody>${filas}</tbody></table></div></details>`;
  })();
  const sinCuadrar = todos.filter(m => !m.cuadra_tipo || (m.cuadra_tipo === 'otro' && !m.contra_cuenta)).length;
  const cuentasBar = `<div class="cu-cuentas">${L.map(c => `<button type="button" class="cu-cta${c.cuenta_contable === cuentaSel ? ' activo' : ''}" data-cuenta-sel="${c.cuenta_contable}"><b>${esc(c.nombre)}</b><small>${esc([c.banco, c.ultimos4 && `··${c.ultimos4}`].filter(Boolean).join(' ')) || C.cuenta(c.cuenta_contable).codigo}</small></button>`).join('')}
    <button type="button" class="cu-cta cu-cta--mas cu-cta--editar" id="editar-cuenta" title="Cambiar el nombre, el banco o el tipo de ${esc(cta.nombre)}">${I.lapiz}<b>Editar cuenta</b></button>
    <button type="button" class="cu-cta cu-cta--mas" id="nueva-cuenta">${I.mas}<b>Agregar cuenta</b></button></div>`;
  const tabs = [['movimientos', 'Movimientos'], ['conciliacion', 'Conciliación bancaria'], ['reglas', `Reglas${db.reglas().length ? ` (${db.reglas().length})` : ''}`]].map(([id, t]) => `<button type="button" role="tab" data-banco-tab="${id}" aria-selected="${bancoTab === id}">${t}</button>`).join('');
  let cuerpo = '';
  if (bancoTab === 'movimientos') {
    const estado = S.diferencia === null ? `<button type="button" class="enlace-btn" data-saldos>Escribe los saldos del extracto</button> para revisar que no falte ningún movimiento.`
      : S.diferencia === 0 ? `<span class="pill pill--pagado">${I.check} El extracto está completo</span>` : `<span class="pill pill--vencido">Faltan movimientos por ${dinero(Math.abs(S.diferencia))}</span> El saldo final del extracto no coincide con la suma.`;
    const saldos = `<div class="cu-saldos"><div><small>Saldo inicial</small><b>${S.inicial === null ? '—' : dinero(S.inicial)}</b></div><div><small>Entró</small><b class="verde">+${dinero(S.entradas)}</b></div><div><small>Salió</small><b>−${dinero(S.salidas)}</b></div>
      <div><small>Saldo final${S.final === null ? ' (calculado)' : ' del extracto'}</small><b>${S.final !== null ? dinero(S.final) : S.calculado !== null ? dinero(S.calculado) : '—'}</b></div><div class="cu-saldos__estado">${estado} <button type="button" class="btn btn--mini btn--suave" data-saldos>${I.lapiz} Saldos</button></div></div>`;
    let lista = todos.filter(m => filtroBanco === 'sin' ? !m.cuadra_tipo || (m.cuadra_tipo === 'otro' && !m.contra_cuenta) : filtroBanco === 'entra' ? m.monto > 0 : filtroBanco === 'sale' ? m.monto < 0 : true);
    if (buscarBanco) { const q = buscarBanco.toLowerCase(); lista = lista.filter(m => `${m.descripcion} ${m.referencia} ${m.monto} ${db.tipoDe(m)?.nombre ?? ''}`.toLowerCase().includes(q)); }
    const T = db.tiposDe(todos);
    if (tipoBanco && tipoBanco !== '_sin' && !T.tipos.some(t => t.categoria === tipoBanco)) tipoBanco = '';
    if (tipoBanco) lista = lista.filter(m => tipoBanco === '_sin' ? !db.tipoDe(m) : db.tipoDe(m)?.categoria === tipoBanco);
    const sinOrdenar = db.enModoReal() ? db.patronesSinOrdenar().length : 0, reglasIA = db.reglasDeFiltros().length;
    const chip = (id, t, n) => `<button type="button" class="cu-filtro" data-tipo-banco="${id}" aria-pressed="${tipoBanco === id}">${esc(t)}${n !== undefined ? ` <b>${n}</b>` : ''}</button>`;
    const tiposBar = T.tipos.length || sinOrdenar ? `<div class="cu-tipos" role="group" aria-label="Filtrar por tipo de movimiento"><span class="tenue">Tipo:</span>${chip('', 'Todos')}${T.tipos.map(t => chip(t.categoria, t.nombre, t.n)).join('')}${T.sinTipo ? chip('_sin', 'Sin tipo', T.sinTipo) : ''}
      ${ordenando ? animacionOrdenando() : sinOrdenar ? `<button type="button" class="btn btn--mini btn--tinta" id="ordenar-ia" title="La IA básica lee los movimientos que no se reconocen solos y les pone tipo (proveedores, socios, impuestos…). Cuesta centavos.">${I.estrella} Ordenar con IA</button>` : ''}
      ${reglasIA && !ordenando ? `<button type="button" class="btn btn--mini btn--suave" id="reglas-ia" title="Reglas para clasificar solos los que se repiten (comisiones, impuestos, servicios…)">Crear ${plural(reglasIA, 'regla', 'reglas')}</button>` : ''}</div>` : '';
    for (const id of [...seleccion]) if (!todos.some(m => m.id === id)) seleccion.delete(id);
    const filtros = [['todos', 'Todos'], ['sin', `Sin cuadrar${sinCuadrar ? ` (${sinCuadrar})` : ''}`], ['entra', 'Entradas'], ['sale', 'Salidas']].map(([id, t]) => `<button type="button" data-filtro-banco="${id}" aria-pressed="${filtroBanco === id}">${t}</button>`).join('');
    const masiva = seleccion.size ? `<div class="cu-masiva"><b>${plural(seleccion.size, 'movimiento elegido', 'movimientos elegidos')}</b><select id="clasificar-varios" aria-label="Clasificar los elegidos"><option value="">Clasificar como…</option>${opcionesClasificar({ monto: todos.find(m => seleccion.has(m.id))?.monto ?? -1 })}</select><button type="button" class="btn btn--mini btn--suave" id="descuadrar-varios">Dejar sin cuadrar</button><button type="button" class="btn btn--mini btn--suave" id="soltar-seleccion">Cancelar</button></div>` : '';
    const propuesta = reglaPropuesta ? `<div class="cu-propuesta">${I.rayo}<span>¿Siempre que un movimiento diga <b>«${esc(reglaPropuesta.contiene)}»</b>, clasificarlo como <b>${esc(reglaPropuesta.nombre)}</b>?</span><button type="button" class="btn btn--mini btn--tinta" id="crear-regla-prop">Crear regla</button><button type="button" class="btn btn--mini btn--suave" id="no-regla">No</button></div>` : '';
    // en un mes se cuentan; en año o todo (miles de movimientos) se calculan al abrir la ventana
    const conSug = periodoBanco === 'mes' ? todos.filter(m => !m.cuadra_tipo && db.sugerencia(m)).length : todos.some(m => !m.cuadra_tipo) ? -1 : 0;
    cuerpo = saldos + porMes + (db.mesCerrado(mes) ? '' : zona('banco')) + `
      <div class="cu-acc cu-acc--banco"><button type="button" class="btn btn--suave" id="cuadrar-solos"${sinCuadrar ? '' : ' disabled'}>${I.check} Cuadrar solos</button>${db.hayPlataformas() ? `<button type="button" class="btn btn--suave" id="liquidaciones" title="Sube los estados de cuenta que te manda tu plataforma de delivery o de vales (el zip de su portal o los PDF): cada depósito se cuadra con sus ventas y la comisión exacta">${I.subir} Liquidaciones de plataformas</button>` : ''}${conSug ? `<button type="button" class="btn btn--tinta" id="aplicar-sugerencias" title="Abre una ventana para ver qué hará cada sugerencia antes de aplicarla">${I.rayo} Revisar ${conSug > 0 ? plural(conSug, 'sugerencia', 'sugerencias') : 'sugerencias'}</button>` : ''}<div class="seg cu-periodo" role="group" aria-label="Ver">${filtros}</div>
        <input type="search" id="buscar-banco" placeholder="Buscar en el extracto" value="${esc(buscarBanco)}" aria-label="Buscar movimiento"><span class="tenue">${sinCuadrar ? `${sinCuadrar} sin cuadrar de ${todos.length}${periodoBanco === 'mes' ? '' : ` en ${nombreP}`}` : todos.length ? 'Todo cuadra.' : ''}</span></div>
      ${tiposBar}${propuesta}${masiva}
      <div class="caja caja--tabla"><table class="tabla cu-tabla cu-banco"><thead><tr><th class="cu-chk"><input type="checkbox" id="sel-todos" aria-label="Elegir todos"${lista.length && lista.every(m => seleccion.has(m.id)) ? ' checked' : ''}></th><th>Fecha</th><th>Movimiento</th><th class="num">Monto</th>${corrido.size ? '<th class="num">Saldo</th>' : ''}<th>Cuadra con</th><th></th></tr></thead>
        <tbody>${[...lista].reverse().slice(0, limiteBanco).map(m => filaMovimiento(m, corrido.size ? corrido.get(m.id) : undefined)).join('') || `<tr><td colspan="7" class="vacio">${todos.length ? 'Nada con ese filtro.' : `No hay movimientos de ${esc(cta.nombre)} ${periodoBanco === 'mes' ? `en ${esc(mesSolo(mes))}` : 'en este periodo'}. ${(periodoBanco === 'mes' && irAlMesConDatos(db.movimientosDe(cuentaSel), 'movimiento', 'movimientos')) || 'Sube el extracto.'}`}</td></tr>`}</tbody></table></div>
      ${lista.length > limiteBanco ? `<div class="cu-mas-banco"><span class="tenue">Viendo ${limiteBanco} de ${lista.length}, los más recientes primero.</span><button type="button" class="btn btn--suave" id="mas-banco">Ver ${Math.min(100, lista.length - limiteBanco)} más</button>${lista.length - limiteBanco > 100 ? `<button type="button" class="btn btn--suave" id="todo-banco">Ver todos (${lista.length})</button>` : ''}</div>` : ''}`;
  } else if (bancoTab === 'conciliacion' && periodoBanco !== 'mes') {
    const filas = mesesP.map(m => { const K = db.conciliacionDe(cuentaSel, m);
      const estado = K.diferencia === null ? '<span class="tenue">Falta el saldo del extracto</span>' : K.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : `<span class="pill pill--vencido">Diferencia ${dinero(Math.abs(K.diferencia))}</span>`;
      const pend = K.entSin.length + K.salSin.length;
      return `<tr><td><button type="button" class="enlace-btn" data-ir-mes="${m}" data-ir-conc="1">${esc(nombreMes(m))}</button></td><td class="num">${K.saldoBanco === null ? '—' : dinero(K.saldoBanco)}</td><td class="num">${dinero(K.saldoLibros)}</td><td class="num">${pend ? `${pend} · ${dinero(K.entSin.concat(K.salSin).reduce((a, x) => a + x.monto, 0))}` : '—'}</td><td>${estado}</td></tr>`; }).join('');
    cuerpo = impreso(`Conciliación bancaria · ${cta.nombre} · ${nombreP}`) + `<section class="caja cu-caja"><h3>Conciliación mes por mes · ${esc(nombreP === 'todo' ? 'todo' : `año ${nombreP}`)}</h3>
      <p class="tenue">Cada mes, el saldo del banco contra el de tus libros. Toca un mes para ver su conciliación completa.</p>
      <div class="cu-tabla-scroll"><table class="cu-estado"><thead><tr><th>Mes</th><th class="num">Saldo del banco</th><th class="num">Saldo en libros</th><th class="num">Sin registrar</th><th>Estado</th></tr></thead><tbody>${filas || '<tr><td colspan="5" class="tenue">No hay movimientos en este periodo.</td></tr>'}</tbody></table></div></section>` + porFormaDePago(mesesP);
  } else if (bancoTab === 'conciliacion' && !db.movimientosDe(cuentaSel).some(m => m.fecha.startsWith(mes))) {
    // sin movimientos del mes no hay nada que conciliar: pedir el extracto en vez de mostrar números que confunden
    cuerpo = `<div class="caja cu-cerrado">${I.info}<span><b>Todavía no subiste los movimientos de ${esc(nombreMes(mes))}</b> de ${esc(cta.nombre)}. Sube el extracto del banco y la conciliación se arma sola. ${irAlMesConDatos(db.movimientosDe(cuentaSel), 'movimiento', 'movimientos')} <button type="button" class="btn btn--mini btn--tinta" data-banco-tab="movimientos">Subir el extracto</button></span></div>`;
  } else if (bancoTab === 'conciliacion') {
    const K = db.conciliacionDe(cuentaSel, mes), ini = `${mes}-01`;
    const sum = l => l.reduce((s, x) => s + x.monto, 0);
    // cada lista, agrupada (por tipo de movimiento del banco, o por sucursal en lo que está en tránsito) con su total;
    // cada grupo se abre para ver el detalle. Lo de meses anteriores va aparte, también agrupado.
    const porId = new Map(db.banco().map(m => [m.id, m]));
    const grupoDe = x => {
      const m = x.id && porId.get(x.id);
      if (m) { const t = db.tipoDe(m); if (t) return t.nombre; const d = String(m.descripcion).toUpperCase();
        return /TRANSFERENCIA A|BANCA EN L.NEA/.test(d) ? (m.monto < 0 ? 'Transferencias enviadas' : 'Transferencias recibidas') : /^DEPOSITO\b/.test(d) ? 'Depósitos' : m.monto < 0 ? 'Otras salidas' : 'Otras entradas'; }
      return String(x.texto).split(' (')[0];   // «Venta · Costa del Este»
    };
    const agrupar = l => { const g = new Map(); for (const x of l) { const k = grupoDe(x); (g.get(k) ?? g.set(k, []).get(k)).push(x); } return [...g].map(([nombre, xs]) => ({ nombre, xs, total: sum(xs) })).sort((a, b) => Math.abs(b.total) - Math.abs(a.total)); };
    const filasLista = l => l.map(x => `<li><span>${fechaCorta(x.fecha)} · ${esc(textoBanco(x.texto))}</span><b>${dinero(x.monto)}</b></li>`).join('');
    const grupos = (l, max = 40) => agrupar(l).map(g => `<details class="cu-conc__grupo"><summary><span>${esc(g.nombre)} <span class="tenue">· ${g.xs.length}</span></span><b>${dinero(g.total)}</b></summary><ul class="cu-conc__lista">${filasLista(g.xs.slice(0, max))}</ul>${g.xs.length > max ? `<p class="nota">Y ${g.xs.length - max} más: míralos en Movimientos.</p>` : ''}</details>`).join('');
    const lista = (l, vacio) => {
      const del = l.filter(x => x.fecha >= ini), antes = l.filter(x => x.fecha < ini);
      if (!l.length) return `<p class="tenue cu-conc__vacio">${vacio}</p>`;
      return (del.length ? grupos(del) : `<p class="tenue cu-conc__vacio">Ninguna de ${esc(mesSolo(mes))}.</p>`)
        + (antes.length ? `<details class="cu-conc__antes"><summary><span>De meses anteriores: ${plural(antes.length, 'partida', 'partidas')}</span><b>${dinero(sum(antes))}</b></summary>${grupos(antes, 30)}</details>` : '');
    };
    const cuantas = (l) => { const d = l.filter(x => x.fecha >= ini).length; return d === l.length ? plural(l.length, 'partida', 'partidas') : `${l.length} (${d} de ${mesSolo(mes)})`; };
    // ¿la diferencia es justo el saldo con que empezó la cuenta? Entonces faltan los saldos iniciales
    const primerMes = db.movimientosDe(cuentaSel).map(x => x.fecha.slice(0, 7)).sort()[0];
    const saldoInicio = primerMes ? db.extracto(cuentaSel, primerMes).saldo_inicial : null;
    const faltaApertura = !db.apertura() && saldoInicio && K.diferencia !== null && Math.abs(Math.abs(K.diferencia) - Math.abs(saldoInicio)) < 0.01;
    const filaExp = (txt, l, signo = 1) => l.length ? `<tr><td>${txt} <span class="tenue">· ${cuantas(l)}</span></td><td class="num">${dinero(signo * sum(l))}</td></tr>` : '';
    cuerpo = impreso(`Conciliación bancaria · ${cta.nombre} · ${nombreMes(mes)}`) + (K.saldoBanco === null ? `<div class="caja cu-cerrado">${I.info}<span>Para conciliar, escribe el saldo del extracto del banco. <button type="button" class="btn btn--mini btn--tinta" data-saldos>Escribir saldos</button></span></div>` : '')
      + (faltaApertura ? `<div class="caja cu-cerrado cu-conc-aviso">${I.info}<span><b>La diferencia es justo el saldo con que empezó la cuenta</b> (${dinero(saldoInicio)} al empezar ${esc(nombreMes(primerMes))}). Falta cargar los saldos iniciales: con eso la conciliación cuadra. <button type="button" class="btn btn--mini btn--tinta" data-apertura-banco="${esc(primerMes)}" data-apertura-monto="${saldoInicio}">Cargar saldo inicial</button></span></div>` : '') + `
      <section class="caja cu-caja cu-conc-resumen"><h3>Conciliación de ${esc(nombreMes(mes))}</h3>
        <div class="cu-conc-tres">
          <div><small>El banco dice</small><b>${K.saldoBanco === null ? '—' : dinero(K.saldoBanco)}</b><span>saldo del extracto al ${fechaCorta(K.fin)}</span></div>
          <div><small>Tus libros dicen</small><b>${dinero(K.saldoLibros)}</b><span>cuenta ${esc(cuentaSel)} al ${fechaCorta(K.fin)}</span></div>
          <div class="${K.diferencia === null ? '' : K.cuadra ? 'cu-conc-ok' : 'cu-conc-mal'}"><small>${K.cuadra ? 'Cuadra' : 'Queda sin explicar'}</small><b>${K.diferencia === null ? '—' : K.cuadra ? I.check : dinero(Math.abs(K.diferencia))}</b><span>${K.diferencia === null ? 'falta el saldo del extracto' : K.cuadra ? 'todo lo que falta está explicado abajo' : 'después de lo de abajo'}</span></div>
        </div>
        ${K.saldoBanco === null ? '' : `<p class="tenue cu-conc-por">Entre el banco y tus libros hay ${dinero(Math.abs(K.saldoBanco - K.saldoLibros))} de diferencia. De dónde sale:</p>
        <table class="cu-estado cu-conc-tabla"><tbody>
          ${filaExp('Ventas y cobros anotados que el banco todavía no muestra', K.depTransito, -1)}
          ${filaExp('Pagos anotados que el banco todavía no muestra', K.pagTransito, -1)}
          ${filaExp('Entradas del banco que falta registrar', K.entSin)}
          ${filaExp('Salidas del banco que falta registrar (comisiones, cargos…)', K.salSin)}
          <tr class="cu-dl__total"><td>${K.cuadra ? 'Con eso, banco y libros dan lo mismo' : 'Queda sin explicar'}</td><td class="num">${K.cuadra ? dinero(0) : dinero(K.diferencia)}</td></tr>
        </tbody></table>`}</section>
      <div class="cu-fila"><section class="caja cu-caja cu-conc"><h3>Anotado, pero el banco todavía no lo muestra</h3>
        <span class="cu-mini-t">Ventas y cobros (depósitos en tránsito)</span>${lista(K.depTransito, 'Ninguno.')}
        <span class="cu-mini-t">Pagos (cheques o transferencias en tránsito)</span>${lista(K.pagTransito, 'Ninguno.')}</section>
      <section class="caja cu-caja cu-conc"><h3>En el banco, pero falta registrarlo</h3>
        <span class="cu-mini-t">Entradas</span>${lista(K.entSin, 'Ninguna.')}
        <span class="cu-mini-t">Salidas (comisiones, cargos…)</span>${lista(K.salSin, 'Ninguna.')}</section></div>
      <section class="caja cu-caja cu-conc-final">${K.diferencia === null ? '<p class="tenue">Falta el saldo del extracto.</p>' : K.cuadra ? `<p class="cu-al-dia">${I.check}<span><b>La conciliación cuadra.</b>${K.entSin.length + K.salSin.length ? ` Registra ${K.entSin.length + K.salSin.length === 1 ? 'la partida' : `las ${K.entSin.length + K.salSin.length} partidas`} del banco que faltan para que los libros queden al día.` : ''}</span></p>`
        : `<p><span class="pill pill--vencido">Quedan ${dinero(Math.abs(K.diferencia))} sin explicar</span> ${faltaApertura ? 'Son los saldos iniciales (ver arriba).' : 'Revisa: un movimiento que falta en el extracto, un saldo mal escrito o algo registrado dos veces.'}</p>`}
        ${K.salSin.length + K.entSin.length ? `<button type="button" class="btn btn--suave" data-banco-tab="movimientos" data-filtro-ir="sin">Ver lo que falta registrar</button>` : ''} ${botonImprimir}</section>` + porFormaDePago([mes]);
  } else {
    const R = db.reglas();
    cuerpo = `<section class="caja cu-caja"><h3>Reglas del banco</h3><p class="tenue">Cuando un movimiento dice ciertas palabras, Enlaza Cuentas lo clasifica solo al importar el extracto (después de cuadrar lo que tiene factura).</p>
      ${R.length ? `<table class="cu-estado cu-reglas"><thead><tr><th>Si el movimiento dice</th><th>Cuando</th><th>Se clasifica como</th><th></th></tr></thead><tbody>${R.map(r => `<tr><td><b>«${esc(r.contiene)}»</b></td><td class="tenue">${r.sentido === 'entra' ? 'Entra dinero' : r.sentido === 'sale' ? 'Sale dinero' : 'Siempre'}</td><td>${esc(r.nombre || nombreCuenta(r.contra_cuenta))} <span class="mono tenue">${esc(r.contra_cuenta)}</span></td><td class="acciones"><button type="button" class="icono-btn" data-quitar-regla="${esc(r.id)}" aria-label="Quitar regla">${I.basura}</button></td></tr>`).join('')}</tbody></table>` : '<p class="tenue">Todavía no hay reglas.</p>'}
      <form id="form-regla" class="cu-form-regla">${campo('Si el movimiento dice', '<input name="contiene" required minlength="2" maxlength="80" placeholder="Ej.: CARGO POR MANEJO">')}
        ${campo('Cuando', '<select name="sentido"><option value="sale">Sale dinero</option><option value="entra">Entra dinero</option><option value="ambos">Siempre</option></select>')}
        ${campo('Clasificar como', `<select name="contra_cuenta">${CLASES.map(c => `<option value="${c.contra}">${esc(c.nombre)}</option>`).join('')}${db.catalogo().filter(([c]) => !CLASES.some(k => k.contra === c)).map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('')}</select>`)}
        <button class="btn btn--tinta">${I.mas} Agregar regla</button></form>
      ${R.length ? `<button type="button" class="btn btn--suave" id="aplicar-reglas">${I.rayo} Aplicar a lo que está sin cuadrar</button>` : ''}</section>
      <section class="caja cu-caja"><h3>Cómo deposita tu banco las tarjetas</h3>
        <p class="tenue">Banco General deposita la venta completa de cada lote (de una sucursal, a los 2 días hábiles; la Clave al día siguiente) y cobra la comisión aparte, en otro movimiento. Así Enlaza Cuentas cuadra al centavo y nunca pone una comisión que no existe; lo que no cuadra exacto queda sin cuadrar para que lo revise tu contador.</p>
        <label class="cu-check"><input type="checkbox" id="comision-en-deposito"${db.comisionEnDeposito() ? ' checked' : ''}> Mi banco deposita las tarjetas ya sin la comisión</label>
        ${db.comisionEnDeposito() ? `<form id="form-comision" class="cu-comision">${campo('Comisión máxima (%)', `<input name="comision" type="number" step="0.1" min="0" max="20" value="${db.comisionMaxima()}">`)}<button class="btn btn--suave">Guardar</button></form>` : ''}</section>`;
  }
  return cabecera('Banco', 'El extracto de cada cuenta, cuadrado con tus ventas, gastos y pagos. Lo que no cuadra es lo que falta registrar.', bancoTab === 'conciliacion' ? botonImprimir : '')
    + cerrado() + cuentasBar + `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div>${bancoTab !== 'reglas' ? periodoBar : ''}</div>` + cuerpo;
};
function dialogoSaldos() {
  const e = db.extracto(cuentaSel, mes);
  dialogo(`Saldos del extracto · ${nombreMes(mes)}`, `<p class="tenue">Cópialos del estado de cuenta de ${esc(cuentaActual().nombre)}. Con ellos, Enlaza Cuentas revisa que no falte ningún movimiento y hace la conciliación.</p>
    ${campo('Saldo inicial', `<input name="saldo_inicial" type="number" step="0.01" value="${e.saldo_inicial ?? ''}">`)}${campo('Saldo final', `<input name="saldo_final" type="number" step="0.01" value="${e.saldo_final ?? ''}">`)}`, d => { db.guardarExtracto(cuentaSel, mes, d); render(); aviso('Saldos guardados'); }, 'Guardar');
}
function dialogoCuenta(c = null) {
  dialogo(c ? `Editar ${c.nombre}` : 'Agregar cuenta bancaria', `${campo('Nombre', `<input name="nombre" required maxlength="80" value="${esc(c?.nombre ?? '')}" placeholder="Ej.: Ahorros BAC">`)}${campo('Banco', `<input name="banco" maxlength="80" value="${esc(c?.banco ?? '')}" placeholder="Ej.: Banco General">`)}
    <div class="cu-dos">${campo('Últimos 4 números', `<input name="ultimos4" inputmode="numeric" maxlength="4" value="${esc(c?.ultimos4 ?? '')}">`)}${campo('Tipo', `<select name="tipo">${[['corriente', 'Corriente'], ['ahorros', 'Ahorros'], ['yappy', 'Yappy'], ['otra', 'Otra']].map(([v, t]) => `<option value="${v}"${v === (c?.tipo ?? 'corriente') ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
    <p class="nota">Cada cuenta lleva su propia cuenta contable (${c ? esc(c.cuenta_contable) : 'la siguiente libre: 1102-02, 1102-03…'}). No pongas el número completo de la cuenta.</p>`, d => {
    const r = db.guardarCuenta(d, c?.id ?? null); if (r.error) return r.error; cuentaSel = r.cuenta.cuenta_contable; render(); aviso(c ? 'Cuenta guardada' : `Cuenta agregada: ${r.cuenta.nombre}`);
  }, c ? 'Guardar' : 'Agregar');
}
function dialogoDividir(mid) {
  const m = db.banco().find(x => x.id === mid); if (!m) return;
  const sale = m.monto < 0, total = Math.abs(m.monto);
  const usados = new Set(db.banco().filter(x => x.id !== mid).flatMap(x => [...(x.cuadra_id ? [x.cuadra_id] : []), ...(x.partes ?? []).map(p => p.id).filter(Boolean)]));
  const items = sale
    ? [...db.porPagar().map(x => [`pagar:${x.gasto.id}`, `Pagar a ${x.gasto.proveedor} · factura del ${fechaCorta(x.gasto.fecha)}`, x.saldo]),
       ...db.gastos().filter(g => g.forma !== 'credito' && g.forma !== 'efectivo' && !usados.has(g.id)).slice(-40).map(g => [`gasto:${g.id}`, `Gasto · ${g.proveedor || g.concepto} · ${fechaCorta(g.fecha)}`, g.monto])]
    : [...db.porCobrar().map(x => [`cobrar:${x.venta.id}`, `Cobro a ${x.venta.cliente} · venta del ${fechaCorta(x.venta.fecha)}`, x.saldo]),
       ...db.ventas().filter(v => v.forma !== 'efectivo' && v.forma !== 'credito' && !usados.has(v.id)).slice(-40).map(v => [`venta:${v.id}`, `Venta · ${v.sucursal || v.cliente || v.concepto} · ${fechaCorta(v.fecha)}`, v.monto])];
  const opciones = `<option value="">Qué es…</option>${items.length ? `<optgroup label="${sale ? 'Facturas y gastos' : 'Ventas'}">${items.map(([v, t, mto]) => `<option value="${esc(v)}" data-monto="${mto}">${esc(t)} · ${dinero(mto)}</option>`).join('')}</optgroup>` : ''}${opcionesClasificar(m)}`;
  const linea = () => `<div class="cu-linea cu-linea--div"><select name="que" aria-label="Qué es">${opciones}</select><input name="monto" type="number" step="0.01" min="0" placeholder="Monto" aria-label="Monto"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const d = dialogo('Dividir el movimiento', `<p class="tenue"><b>${esc(m.descripcion)}</b> · ${fechaCorta(m.fecha)} · ${dinero(total)}. Reparte el monto: cada parte es una factura, un pago o una cuenta.</p>
    <div class="cu-lineas-ed" id="partes">${linea()}${linea()}</div><button type="button" class="btn btn--mini btn--suave" id="mas-parte">${I.mas} Otra parte</button><p class="cu-sumas" id="suma-partes"></p>`, () => {
    const partes = $$('.cu-linea--div', d).map(f => { const [tipo, id] = String($('[name=que]', f).value).split(':'); return tipo === 'cuenta' ? { tipo, contra: id, monto: +$('[name=monto]', f).value } : { tipo, id, monto: +$('[name=monto]', f).value }; }).filter(p => p.tipo && p.monto > 0);
    const r = db.dividir(mid, partes); if (r.error) return r.error; render(); aviso('Movimiento dividido');
  }, 'Dividir');
  d.classList.add('dialogo--medio');
  const suma = () => { const t = $$('.cu-linea--div [name=monto]', d).reduce((s, i) => s + (+i.value || 0), 0); const falta = Math.round((total - t) * 100) / 100; $('#suma-partes', d).innerHTML = `Partes: <b>${dinero(t)}</b> de ${dinero(total)} ${falta === 0 ? '<span class="pill pill--pagado">Cuadra</span>' : `· ${falta > 0 ? 'faltan' : 'sobran'} <b>${dinero(Math.abs(falta))}</b>`}`; };
  d.addEventListener('input', suma); suma();
  d.addEventListener('change', e => { const sel = e.target.closest('[name=que]'); if (!sel) return; const mto = sel.selectedOptions[0]?.dataset.monto, inp = $('[name=monto]', sel.parentElement); if (mto && !inp.value) { inp.value = mto; suma(); } });
  $('#mas-parte', d).addEventListener('click', () => $('#partes', d).insertAdjacentHTML('beforeend', linea()));
  d.addEventListener('click', e => { const b = e.target.closest('[data-quitar-linea]'); if (b && $$('.cu-linea--div', d).length > 2) { b.closest('.cu-linea').remove(); suma(); } });
}
/** Clasificar un movimiento y, si no hay regla para él, proponer una. */
function clasificarMov(mid, contra) {
  const m = db.banco().find(x => x.id === mid); if (!m || !db.clasificar(mid, contra)) return aviso('No se pudo (¿el mes está cerrado?).', true);
  const palabras = palabrasClave(m.descripcion);
  reglaPropuesta = contra !== 'traspaso' && palabras && !db.reglas().some(r => m.descripcion.toUpperCase().includes(r.contiene.toUpperCase())) ? { contiene: palabras, contra_cuenta: contra, sentido: m.monto < 0 ? 'sale' : 'entra', nombre: nombreCuenta(contra, m.monto) } : null;
  render(); aviso(`Clasificado: ${nombreCuenta(contra, m.monto)}`);
}

// ------------------------------------------------------------------ proveedores y lo que se les debe
const venceTxt = x => x.estado === 'vencida' ? `<b class="rojo">Venció hace ${plural(-x.dias, 'día', 'días')}</b> (${fechaCorta(x.vence)})` : x.dias === 0 ? '<b class="ambar">Vence hoy</b>' : `Vence ${x.dias === 1 ? 'mañana' : `en ${x.dias} días`} (${fechaCorta(x.vence)})`;
const filaDeuda = (x, conNombre = true) => `<li class="cu-fijo cu-fijo--${x.estado === 'vencida' ? 'falta' : x.estado === 'por_vencer' ? 'por_llegar' : 'llego'}"><i class="cu-fijo__ico">${x.estado === 'vencida' ? I.alerta : I.reloj}</i>
    <span class="cu-fijo__txt">${conNombre ? `<b>${esc(x.gasto.proveedor)}</b> ` : ''}<em>${dinero(x.saldo)}</em><small>Factura del ${fechaCorta(x.gasto.fecha)}${x.gasto.concepto ? ` · ${esc(x.gasto.concepto)}` : ''} · ${venceTxt(x)}${x.pagado ? ` · ya abonaste ${dinero(x.pagado)} de ${dinero(x.gasto.monto)}` : ''}</small></span>
    <span class="cu-acc-min"><button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-pagar="${esc(x.gasto.id)}">${I.pago} Registrar pago</button></span></li>`;
V.proveedores = () => {
  const P = db.proveedores(), D = db.porPagar();
  const tot = D.reduce((s, x) => s + x.saldo, 0), venc = D.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0), pronto = D.filter(x => x.estado === 'por_vencer').reduce((s, x) => s + x.saldo, 0);
  const deber = `<section class="caja cu-caja"><h3>Por pagar ${D.length ? `<span class="pill ${venc ? 'pill--vencido' : 'pill--aviso'}">${dinero(tot)}</span>` : ''}</h3>${D.length ? `
      <div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Le debes a proveedores</small><b>${dinero(tot)}</b><span>${plural(D.length, 'factura', 'facturas')}</span></div>
        <div class="kpi"><small>Vencido</small><b class="${venc ? 'rojo' : ''}">${dinero(venc)}</b><span>${venc ? 'Págalo cuanto antes' : 'Nada vencido'}</span></div>
        <div class="kpi"><small>Vence en 7 días</small><b>${dinero(pronto)}</b><span>Para planificar la semana</span></div></div>
      <ul class="cu-fijos">${D.map(x => filaDeuda(x)).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>No le debes nada a ningún proveedor.</b> Las compras a crédito aparecen aquí hasta que se pagan.</span></p>`}
    <p class="nota">Cuando el pago sale del banco, se cuadra solo con el extracto. También puedes elegir «Pago a…» en Banco.</p></section>`;
  const anio = hoy().slice(0, 4);
  const filas = P.map(x => `<tr class="cu-fila-link" data-ver-proveedor="${esc(x.clave)}" tabindex="0" data-buscar="${esc(`${x.nombre} ${x.ruc} ${x.categoria}`.toLowerCase())}">
      <td><b>${esc(x.nombre)}</b><small>${x.ruc ? `RUC ${esc(x.ruc)}` : '<span class="ambar">Sin RUC</span>'}${x.credito ? ` · a crédito${x.dias_credito ? ` (${x.dias_credito} días)` : ''}` : ''}</small></td>
      <td class="tenue">${esc(x.categoria)}</td><td class="num">${x.delMes ? dinero(x.delMes) : '<span class="tenue">—</span>'}</td><td class="num"><b>${dinero(x.delAnio)}</b></td>
      <td class="tenue">${fechaCorta(x.ultima.fecha)} · ${dinero(x.ultima.monto)}</td><td class="num">${x.porPagar ? `<b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porPagar)}</b>` : '<span class="tenue">—</span>'}</td></tr>`).join('');
  return `<div class="cab-vista"><div><h1>Proveedores</h1><p>A quién le compras, cuánto y qué les debes. Se arma solo con tus facturas: no tienes que registrar a nadie aparte.</p></div>
      <div class="cu-cab">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="compra-credito">${I.mas} Compra a crédito</button>`}</div></div>
    ${deber}
    <section class="caja caja--tabla"><div class="cu-tabla-cab"><h3>Tus proveedores <span class="tenue">(${P.length})</span></h3><input type="search" id="buscar-prov" placeholder="Buscar por nombre o RUC" aria-label="Buscar proveedor"></div>
      <table class="tabla cu-tabla"><thead><tr><th>Proveedor</th><th>Categoría</th><th class="num">Este mes</th><th class="num">En ${anio}</th><th>Última compra</th><th class="num">Le debes</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="6" class="vacio">Todavía no hay proveedores. Aparecen solos cuando registras gastos o llegan facturas a la Bandeja.</td></tr>'}</tbody></table></section>`;
};
function verProveedor(clave) {
  const x = db.proveedores().find(p => p.clave === clave); if (!x) return;
  const max = Math.max(1, ...x.porMes.map(m => m.monto));
  const barras = `<ol class="cu-dias cu-dias--mini">${x.porMes.map(m => `<li title="${esc(nombreMes(m.mes))}: ${dinero(m.monto)}"><i style="height:${Math.max(3, Math.round(m.monto / max * 100))}%"></i><small>${esc(nombreMes(m.mes).slice(0, 3))}</small></li>`).join('')}</ol>`;
  const deuda = new Map(x.deuda.map(d => [d.gasto.id, d]));
  const compras = x.compras.slice(0, 12).map(g => `<tr><td class="tenue">${fechaCorta(g.fecha)}</td><td>${esc(g.concepto || g.categoria)}</td><td>${g.forma === 'credito' ? estadoCredito(g, deuda) : `<span class="tenue">${esc(FORMA[g.forma] || 'Otro')}</span>`}</td><td class="num"><b>${dinero(g.monto)}</b></td></tr>`).join('');
  const pagos = x.compras.flatMap(g => db.pagosDe(g.id).map(p => ({ ...p, factura: g.fecha }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10)
    .map(p => `<li><span><b>${dinero(p.monto)}</b> <small>el ${fechaCorta(p.fecha)} · ${esc(FORMA[p.forma] || p.forma)} · factura del ${fechaCorta(p.factura)}${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === p.id) ? ' · cuadrado con el banco' : ''}</small></span><button type="button" class="btn btn--mini btn--suave" data-anular-pago="${esc(p.id)}">Anular</button></li>`).join('');
  const d = dialogo(x.nombre, `<div class="cu-prov-num"><div><small>En ${hoy().slice(0, 4)}</small><b>${dinero(x.delAnio)}</b></div><div><small>Promedio por factura</small><b>${dinero(x.promedio)}</b></div><div><small>Facturas</small><b>${x.facturas}</b></div><div><small>Le debes</small><b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porPagar)}</b></div></div>
      <div class="cu-acc-min"><button type="button" class="btn btn--mini btn--suave" data-estado-proveedor="${esc(clave)}">${I.factura} Estado de cuenta</button></div>
      <div><span class="cu-mini-t">Compras de los últimos 6 meses</span>${barras}</div>
      ${x.deuda.length ? `<div><span class="cu-mini-t">Por pagar</span><ul class="cu-fijos">${x.deuda.map(dd => filaDeuda(dd, false)).join('')}</ul></div>` : ''}
      <details class="cu-prov-datos"${x.telefono || x.dias_credito ? '' : ' open'}><summary>Datos del proveedor</summary>
        <input type="hidden" name="nombre" value="${esc(x.nombre)}">
        ${campo('RUC (con DV)', `<input name="ruc" maxlength="40" value="${esc(x.ruc)}" placeholder="Ej.: 155612345-2-2016">`)}
        <div class="cu-dos">${campo('Teléfono', `<input name="telefono" maxlength="40" value="${esc(x.telefono)}">`)}${campo('Días de crédito', `<input name="dias_credito" type="number" min="0" max="365" value="${x.dias_credito || ''}" placeholder="0 = de contado">`)}</div>
        ${campo('Correo', `<input name="correo" type="email" maxlength="120" value="${esc(x.correo)}">`)}${campo('Nota', `<input name="nota" maxlength="500" value="${esc(x.nota)}" placeholder="Ej.: entregan martes y viernes">`)}</details>
      <div><span class="cu-mini-t">Últimas compras</span><table class="cu-lineas cu-prov-compras"><tbody>${compras}</tbody></table></div>
      ${pagos ? `<div><span class="cu-mini-t">Pagos</span><ul class="cu-solos">${pagos}</ul></div>` : ''}`, datos => {
    const r = db.guardarProveedor(clave, datos); if (r.error) return r.error; render(); aviso('Datos del proveedor guardados');
  }, 'Guardar datos');
  d.classList.add('dialogo--medio', 'cu-prov');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.pagar) { e.preventDefault(); d.close(); dialogoPago(b.dataset.pagar); }
    if (b.dataset.anularPago) { e.preventDefault(); d.close(); anularPagoDialogo(b.dataset.anularPago); }
    if (b.dataset.estadoProveedor) { e.preventDefault(); estadoDeCuenta(b.dataset.estadoProveedor, true); }
  });
}
function dialogoPago(gid) {
  const x = db.porPagar().find(y => y.gasto.id === gid); if (!x) return aviso('Esa factura ya está pagada.', true);
  dialogo(`Pago a ${x.gasto.proveedor}`, `<p class="tenue">Factura del ${fechaCorta(x.gasto.fecha)} por ${dinero(x.gasto.monto)}${x.pagado ? ` · ya abonaste ${dinero(x.pagado)}` : ''}. Falta <b>${dinero(x.saldo)}</b>.</p>
    ${campo('Fecha del pago', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Cuánto pagaste', `<input name="monto" type="number" step="0.01" min="0.01" max="${x.saldo}" required value="${x.saldo}">`)}
    <details class="cu-ret"><summary>¿Le retuviste ITBMS? (solo si eres agente de retención)</summary>${campo('ITBMS que retuviste', '<input name="itbms_retenido" type="number" step="0.01" min="0" value="0">')}<small class="tenue">Lo pagas tú a la DGI; el proveedor recibe lo demás.</small></details>
    ${campo('Cómo pagaste', `<select name="forma">${db.FORMAS.map(([f, t]) => `<option value="${f}"${f === 'transferencia' ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}${campo('Nota (opcional)', '<input name="nota" maxlength="300" placeholder="Ej.: ACH 00231">')}`, d => {
    const r = db.registrarPago({ ...d, gasto_id: gid }); if (r.error) return r.error;
    render(); aviso(r.saldo > 0 ? `Pago registrado. Falta ${dinero(r.saldo)}.` : `Factura de ${x.gasto.proveedor} pagada${db.banco().some(m => m.cuadra_tipo === 'pago' && m.cuadra_id === r.pago.id) ? ' y cuadrada con el banco' : ''}.`);
  }, 'Registrar pago');
}
function anularPagoDialogo(pid) {
  dialogo('Anular el pago', `<p class="tenue">No se borra: queda en el historial con tu motivo. La factura vuelve a quedar por pagar.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: Se registró dos veces">')}`, d => {
    const r = db.anularPago(pid, d.motivo); if (r.error) return r.error; render(); aviso('Pago anulado');
  }, 'Anular');
}
// ------------------------------------------------------------------ clientes y lo que te deben
const filaCobro = (x, conNombre = true) => `<li class="cu-fijo cu-fijo--${x.estado === 'vencida' ? 'falta' : x.estado === 'por_vencer' ? 'por_llegar' : 'llego'}"><i class="cu-fijo__ico">${x.estado === 'vencida' ? I.alerta : I.reloj}</i>
    <span class="cu-fijo__txt">${conNombre ? `<b>${esc(x.venta.cliente)}</b> ` : ''}<em>${dinero(x.saldo)}</em><small>Venta del ${fechaCorta(x.venta.fecha)}${x.venta.concepto ? ` · ${esc(x.venta.concepto)}` : ''} · ${venceTxt(x)}${x.cobrado ? ` · ya abonó ${dinero(x.cobrado)} de ${dinero(x.venta.monto)}` : ''}</small></span>
    <span class="cu-acc-min"><button type="button" class="btn btn--mini ${x.estado === 'vencida' ? 'btn--tinta' : 'btn--suave'}" data-cobrar="${esc(x.venta.id)}">${I.pago} Registrar cobro</button></span></li>`;
function panelClientes() {
  const L = db.clientes(), D = db.porCobrar(), A = antiguedad(D);
  const tot = D.reduce((s, x) => s + x.saldo, 0), venc = D.filter(x => x.estado === 'vencida').reduce((s, x) => s + x.saldo, 0), pronto = D.filter(x => x.estado === 'por_vencer').reduce((s, x) => s + x.saldo, 0);
  const maxA = Math.max(1, ...A.map(x => x.monto));
  const cobrar = `<section class="caja cu-caja"><h3>Por cobrar ${D.length ? `<span class="pill ${venc ? 'pill--vencido' : 'pill--aviso'}">${dinero(tot)}</span>` : ''}</h3>${D.length ? `
      <div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Te deben tus clientes</small><b>${dinero(tot)}</b><span>${plural(D.length, 'venta', 'ventas')}</span></div>
        <div class="kpi"><small>Vencido</small><b class="${venc ? 'rojo' : ''}">${dinero(venc)}</b><span>${venc ? 'Toca cobrarlo' : 'Nada vencido'}</span></div>
        <div class="kpi"><small>Vence en 7 días</small><b>${dinero(pronto)}</b><span>Lo que debería entrar esta semana</span></div></div>
      <div class="cu-antig"><span class="cu-mini-t">Antigüedad de saldos</span><ul>${A.map((x, k) => `<li class="cu-antig--${k}"><span>${x.nombre}</span><i><i style="width:${Math.round(x.monto / maxA * 100)}%"></i></i><b>${dinero(x.monto)}</b><small>${x.n ? plural(x.n, 'venta', 'ventas') : ''}</small></li>`).join('')}</ul></div>
      <ul class="cu-fijos">${D.map(x => filaCobro(x)).join('')}</ul>`
    : `<p class="cu-al-dia">${I.check}<span><b>Ningún cliente te debe.</b> Las ventas a crédito aparecen aquí hasta que te pagan.</span></p>`}
    <p class="nota">Cuando el cliente te paga por el banco, el cobro se cuadra solo con el extracto.</p></section>`;
  const anio = hoy().slice(0, 4);
  const filas = L.map(x => `<tr class="cu-fila-link" data-ver-cliente="${esc(x.clave)}" tabindex="0" data-buscar="${esc(`${x.nombre} ${x.ruc}`.toLowerCase())}">
      <td><b>${esc(x.nombre)}</b><small>${x.ruc ? `RUC ${esc(x.ruc)}` : 'Sin RUC'}${x.credito ? ` · a crédito${x.dias_credito ? ` (${x.dias_credito} días)` : ''}` : ''}</small></td>
      <td class="num">${x.delMes ? dinero(x.delMes) : '<span class="tenue">—</span>'}</td><td class="num"><b>${dinero(x.delAnio)}</b></td><td class="tenue">${fechaCorta(x.ultima.fecha)} · ${dinero(x.ultima.monto)}</td>
      <td class="num">${x.porCobrar ? `<b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porCobrar)}</b>${x.sobreLimite ? '<small class="rojo">Pasó su límite</small>' : x.diasMora ? `<small class="tenue">${x.diasMora} días de atraso</small>` : ''}` : '<span class="tenue">—</span>'}</td></tr>`).join('');
  return cobrar + `<section class="caja caja--tabla"><div class="cu-tabla-cab"><h3>Tus clientes <span class="tenue">(${L.length})</span></h3><input type="search" id="buscar-prov" placeholder="Buscar por nombre o RUC" aria-label="Buscar cliente"></div>
      <table class="tabla cu-tabla"><thead><tr><th>Cliente</th><th class="num">Este mes</th><th class="num">En ${anio}</th><th>Última venta</th><th class="num">Te debe</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="5" class="vacio">Los clientes aparecen solos cuando registras ventas con su nombre (las de mostrador no cuentan).</td></tr>'}</tbody></table></section>`;
}
function verCliente(clave) {
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const max = Math.max(1, ...x.porMes.map(m => m.monto));
  const barras = `<ol class="cu-dias cu-dias--mini">${x.porMes.map(m => `<li title="${esc(nombreMes(m.mes))}: ${dinero(m.monto)}"><i style="height:${Math.max(3, Math.round(m.monto / max * 100))}%"></i><small>${esc(nombreMes(m.mes).slice(0, 3))}</small></li>`).join('')}</ol>`;
  const deuda = new Map(x.deuda.map(d => [d.venta.id, d]));
  const compras = x.compras.slice(0, 12).map(v => `<tr><td class="tenue">${fechaCorta(v.fecha)}</td><td>${esc(v.concepto || 'Venta')}</td><td>${v.forma === 'credito' ? estadoCobro(v, deuda) : `<span class="tenue">${esc(FORMA[v.forma] || 'Otro')}</span>`}</td><td class="num"><b>${dinero(v.monto)}</b></td></tr>`).join('');
  const cobros = x.compras.flatMap(v => db.cobranzasDe(v.id).map(c => ({ ...c, venta: v.fecha }))).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 10)
    .map(c => `<li><span><b>${dinero(c.monto)}</b> <small>el ${fechaCorta(c.fecha)} · ${esc(FORMA[c.forma] || c.forma)} · venta del ${fechaCorta(c.venta)}${db.banco().some(m => m.cuadra_tipo === 'cobranza' && m.cuadra_id === c.id) ? ' · cuadrado con el banco' : ''}</small></span><button type="button" class="btn btn--mini btn--suave" data-anular-cobro="${esc(c.id)}">Anular</button></li>`).join('');
  const d = dialogo(x.nombre, `<div class="cu-prov-num"><div><small>En ${hoy().slice(0, 4)}</small><b>${dinero(x.delAnio)}</b></div><div><small>Ventas</small><b>${x.ventas}</b></div><div><small>Te debe</small><b class="${x.vencido ? 'rojo' : ''}">${dinero(x.porCobrar)}</b></div><div><small>Límite de crédito</small><b class="${x.sobreLimite ? 'rojo' : ''}">${x.limite_credito === null ? '—' : dinero(x.limite_credito)}</b></div></div>
      <div class="cu-acc-min">${x.deuda.length ? `<button type="button" class="btn btn--mini btn--tinta" data-recordar="${esc(clave)}">${I.chat} Recordarle el pago</button>` : ''}<button type="button" class="btn btn--mini btn--suave" data-estado-cuenta="${esc(clave)}">${I.factura} Estado de cuenta</button></div>
      <div><span class="cu-mini-t">Ventas de los últimos 6 meses</span>${barras}</div>
      ${x.deuda.length ? `<div><span class="cu-mini-t">Por cobrar</span><ul class="cu-fijos">${x.deuda.map(dd => filaCobro(dd, false)).join('')}</ul></div>` : ''}
      <details class="cu-prov-datos"${x.telefono || x.dias_credito ? '' : ' open'}><summary>Datos del cliente</summary>
        <input type="hidden" name="nombre" value="${esc(x.nombre)}">
        ${campo('RUC (con DV)', `<input name="ruc" maxlength="40" value="${esc(x.ruc)}">`)}
        <div class="cu-dos">${campo('Teléfono (WhatsApp)', `<input name="telefono" maxlength="40" value="${esc(x.telefono)}" placeholder="6000-0000">`)}${campo('Correo', `<input name="correo" type="email" maxlength="120" value="${esc(x.correo)}">`)}</div>
        <div class="cu-dos">${campo('Días de crédito', `<input name="dias_credito" type="number" min="0" max="365" value="${x.dias_credito || ''}" placeholder="0 = de contado">`)}${campo('Límite de crédito', `<input name="limite_credito" type="number" min="0" step="0.01" value="${x.limite_credito ?? ''}" placeholder="Sin límite">`)}</div>
        ${campo('Nota', `<input name="nota" maxlength="500" value="${esc(x.nota)}" placeholder="Ej.: pagan por ACH los días 8">`)}</details>
      <div><span class="cu-mini-t">Últimas ventas</span><table class="cu-lineas cu-prov-compras"><tbody>${compras}</tbody></table></div>
      ${cobros ? `<div><span class="cu-mini-t">Cobros</span><ul class="cu-solos">${cobros}</ul></div>` : ''}`, datos => {
    const r = db.guardarCliente(clave, datos); if (r.error) return r.error; render(); aviso('Datos del cliente guardados');
  }, 'Guardar datos');
  d.classList.add('dialogo--medio', 'cu-prov');
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cobrar) { e.preventDefault(); d.close(); dialogoCobro(b.dataset.cobrar); }
    if (b.dataset.anularCobro) { e.preventDefault(); d.close(); anularCobroDialogo(b.dataset.anularCobro); }
    if (b.dataset.recordar) { e.preventDefault(); d.close(); recordar(b.dataset.recordar); }
    if (b.dataset.estadoCuenta) { e.preventDefault(); estadoDeCuenta(b.dataset.estadoCuenta); }
  });
}
function dialogoCobro(vid) {
  const x = db.porCobrar().find(y => y.venta.id === vid); if (!x) return aviso('Esa venta ya está cobrada.', true);
  dialogo(`Cobro a ${x.venta.cliente}`, `<p class="tenue">Venta del ${fechaCorta(x.venta.fecha)} por ${dinero(x.venta.monto)}${x.cobrado ? ` · ya abonó ${dinero(x.cobrado)}` : ''}. Falta <b>${dinero(x.saldo)}</b>.</p>
    ${campo('Fecha del cobro', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Cuánto te pagó', `<input name="monto" type="number" step="0.01" min="0.01" max="${x.saldo}" required value="${x.saldo}">`)}
    <details class="cu-ret"><summary>¿Te retuvo ITBMS? (si el cliente es agente de retención)</summary>${campo('ITBMS que te retuvo', `<input name="itbms_retenido" type="number" step="0.01" min="0" max="${x.venta.itbms || 0}" value="0">`)}<small class="tenue">Pide el certificado de retención: cuenta como pago de tu ITBMS. El monto cobrado más lo retenido baja la deuda.</small></details>
    ${campo('Cómo te pagó', `<select name="forma">${db.FORMAS.map(([f, t]) => `<option value="${f}"${f === 'transferencia' ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}${campo('Nota (opcional)', '<input name="nota" maxlength="300" placeholder="Ej.: ACH 00231">')}`, d => {
    const r = db.registrarCobro({ ...d, venta_id: vid }); if (r.error) return r.error;
    render(); aviso(r.saldo > 0 ? `Cobro registrado. Falta ${dinero(r.saldo)}.` : `Venta a ${x.venta.cliente} cobrada${db.banco().some(m => m.cuadra_tipo === 'cobranza' && m.cuadra_id === r.cobranza.id) ? ' y cuadrada con el banco' : ''}.`);
  }, 'Registrar cobro');
}
function anularCobroDialogo(cid) {
  dialogo('Anular el cobro', `<p class="tenue">No se borra: queda en el historial con tu motivo. La venta vuelve a quedar por cobrar.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: El cheque rebotó">')}`, d => {
    const r = db.anularCobro(cid, d.motivo); if (r.error) return r.error; render(); aviso('Cobro anulado');
  }, 'Anular');
}
/** Estado de cuenta con un proveedor (compras a crédito, pagos y notas de crédito), para cotejar con el suyo. */
function estadoDeCuentaProveedor(clave) {
  const x = db.proveedores().find(p => p.clave === clave); if (!x) return;
  const filas = [];
  for (const g of x.compras.filter(g => g.forma === 'credito')) {
    filas.push({ fecha: g.fecha, texto: `Factura${g.numero_factura ? ` ${g.numero_factura}` : ''}${g.concepto ? ` · ${g.concepto}` : ''}${g.vence ? ` (vence ${g.vence})` : ''}`, cargo: g.monto, abono: 0 });
    for (const p of db.pagosDe(g.id)) filas.push({ fecha: p.fecha, texto: `Pago (${FORMA[p.forma] || p.forma})${p.itbms_retenido ? ` + ITBMS retenido ${dinero(p.itbms_retenido)}` : ''}`, cargo: 0, abono: p.monto + (p.itbms_retenido || 0) });
    for (const n of db.notasDe(g.id).filter(n => n.forma === 'credito')) filas.push({ fecha: n.fecha, texto: `Nota de crédito${n.numero ? ` ${n.numero}` : ''}${n.motivo ? ` · ${n.motivo}` : ''}`, cargo: 0, abono: n.monto });
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.cargo - a.cargo);
  let saldo = 0;
  const cuerpo = filas.map(f => { saldo = Math.round((saldo + f.cargo - f.abono) * 100) / 100; return `<tr><td>${esc(f.fecha)}</td><td>${esc(f.texto)}</td><td class="n">${f.cargo ? dinero(f.cargo) : ''}</td><td class="n">${f.abono ? dinero(f.abono) : ''}</td><td class="n">${dinero(saldo)}</td></tr>`; }).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver el estado de cuenta.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de cuenta · ${esc(x.nombre)}</title><style>
    body{font:14px/1.45 system-ui,sans-serif;color:#13221c;margin:32px}h1{font-size:20px;margin:0}h2{font-size:15px;margin:2px 0 18px;font-weight:600}small{color:#666}
    table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;border-top:2px solid #222}
    </style></head><body><h1>${esc(db.negocio().nombre)}</h1><h2>Estado de cuenta con ${esc(x.nombre)}${x.ruc ? ` · RUC ${esc(x.ruc)}` : ''}</h2><small>Al ${esc(fechaLarga(hoy()))} · Cifras en balboas (B/.) · Para cotejar con el estado de cuenta del proveedor</small>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="n">Factura</th><th class="n">Pago o nota</th><th class="n">Saldo</th></tr></thead><tbody>${cuerpo || '<tr><td colspan="5">Sin compras a crédito.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="4">Saldo por pagar</td><td class="n">${dinero(x.porPagar)}</td></tr></tfoot></table></body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
/** Lo que ya tiene en notas de crédito una venta o compra (debajo del total). */
const notaTxt = id => { const t = db.notasDe(id).reduce((s, n) => s + n.monto, 0); return t ? `<small class="cu-nc">Nota de crédito −${dinero(t)}</small>` : ''; };
/** Nota de crédito: devolución o descuento sobre una venta o una compra. */
function dialogoNota(tipo, id) {
  const f = (tipo === 'venta' ? db.ventas() : db.gastos()).find(x => x.id === id); if (!f) return;
  const ya = db.notasDe(id).reduce((s, n) => s + n.monto, 0), resto = Math.round((f.monto - ya) * 100) / 100, nombre = tipo === 'venta' ? f.cliente || 'el cliente' : f.proveedor || 'el proveedor';
  if (resto <= 0) return aviso('Esta factura ya tiene notas de crédito por todo su total.', true);
  const formas = [...(f.forma === 'credito' ? [['credito', tipo === 'venta' ? 'Rebaja lo que me debe' : 'Rebaja lo que le debo']] : []), ...db.FORMAS.map(([v, t]) => [v, `${tipo === 'venta' ? 'Le devolví' : 'Me devolvió'} en ${t.toLowerCase()}`])];
  dialogo(`Nota de crédito · ${nombre}`, `<p class="tenue">${tipo === 'venta' ? 'Devolución o descuento que le diste' : 'Devolución o descuento que te dio'} sobre la factura del ${fechaCorta(f.fecha)} por ${dinero(f.monto)}${ya ? ` (ya tiene ${dinero(ya)} en notas)` : ''}. Baja ${tipo === 'venta' ? 'tus ventas' : 'el gasto'} y el ITBMS.</p>
    <div class="cu-dos">${campo('Fecha', `<input name="fecha" type="date" required value="${hoy() < f.fecha ? f.fecha : hoy()}" min="${f.fecha}">`)}${campo('Número de la nota', '<input name="numero" maxlength="40" placeholder="Ej.: NC-0012">')}</div>
    <div class="cu-dos">${campo('Monto (con ITBMS)', `<input name="monto" type="number" step="0.01" min="0.01" max="${resto}" required value="${resto}">`)}${campo('ITBMS', `<input name="itbms" type="number" step="0.01" min="0" placeholder="Se calcula proporcional">`)}</div>
    ${campo('¿Qué pasó con el dinero?', `<select name="forma">${formas.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>`)}${campo('Motivo', '<input name="motivo" maxlength="300" placeholder="Ej.: devolvieron 2 cajas dañadas">')}`, d => {
    const r = db.registrarNota({ ...d, tipo, ref_id: id }); if (r.error) return r.error; render(); aviso('Nota de crédito registrada');
  }, 'Registrar nota');
}
/** El recordatorio de pago, listo para copiar o abrir en WhatsApp (lo manda la persona, no Enlaza Cuentas). */
function recordar(clave) {
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const texto = recordatorio(x, db.negocio().nombre);
  const tel = String(x.telefono || '').replace(/\D/g, ''), waDe = t => `https://wa.me/${tel.length === 8 ? '507' + tel : tel}?text=${encodeURIComponent(t)}`;
  const d = dialogo(`Recordarle a ${x.nombre}`, `<p class="tenue">Revísalo y cámbialo si quieres. Enlaza Cuentas no lo envía: lo copias o lo abres en tu WhatsApp.</p>${campo('Mensaje', `<textarea name="texto" rows="8">${esc(texto)}</textarea>`)}
    ${tel ? '' : '<p class="nota">Para abrirlo en WhatsApp, guarda el teléfono del cliente en sus datos.</p>'}`, f => { navigator.clipboard.writeText(f.texto).then(() => aviso('Mensaje copiado'), () => aviso('No se pudo copiar. Selecciónalo y cópialo.', true)); }, 'Copiar mensaje');
  if (tel) {
    $('footer', d).insertAdjacentHTML('afterbegin', `<a class="btn btn--suave" id="abrir-wa" href="${esc(waDe(texto))}" target="_blank" rel="noopener">${I.wa} Abrir en WhatsApp</a>`);
    $('#abrir-wa', d).addEventListener('click', e => { e.currentTarget.href = waDe($('[name=texto]', d).value); });
  }
}
/** Estado de cuenta del cliente, para imprimir o guardar en PDF. */
function estadoDeCuenta(clave, deProveedor = false) {
  if (deProveedor) return estadoDeCuentaProveedor(clave);
  const x = db.clientes().find(c => c.clave === clave); if (!x) return;
  const filas = [];
  for (const v of x.compras.filter(v => v.forma === 'credito')) {
    filas.push({ fecha: v.fecha, texto: `Venta${v.concepto ? ` · ${v.concepto}` : ''}${v.vence ? ` (vence ${v.vence})` : ''}`, cargo: v.monto, abono: 0 });
    for (const c of db.cobranzasDe(v.id)) filas.push({ fecha: c.fecha, texto: `Pago recibido (${FORMA[c.forma] || c.forma})${c.itbms_retenido ? ` + ITBMS retenido ${dinero(c.itbms_retenido)}` : ''}`, cargo: 0, abono: c.monto + (c.itbms_retenido || 0) });
    for (const n of db.notasDe(v.id).filter(n => n.forma === 'credito')) filas.push({ fecha: n.fecha, texto: `Nota de crédito${n.numero ? ` ${n.numero}` : ''}${n.motivo ? ` · ${n.motivo}` : ''}`, cargo: 0, abono: n.monto });
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha) || b.cargo - a.cargo);
  let saldo = 0;
  const cuerpo = filas.map(f => { saldo = Math.round((saldo + f.cargo - f.abono) * 100) / 100; return `<tr><td>${esc(f.fecha)}</td><td>${esc(f.texto)}</td><td class="n">${f.cargo ? dinero(f.cargo) : ''}</td><td class="n">${f.abono ? dinero(f.abono) : ''}</td><td class="n">${dinero(saldo)}</td></tr>`; }).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver el estado de cuenta.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de cuenta · ${esc(x.nombre)}</title><style>
    body{font:14px/1.45 system-ui,sans-serif;color:#13221c;margin:32px}h1{font-size:20px;margin:0}h2{font-size:15px;margin:2px 0 18px;font-weight:600}small{color:#666}
    table{width:100%;border-collapse:collapse;margin-top:12px}th,td{padding:6px 8px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right;font-variant-numeric:tabular-nums}tfoot td{font-weight:700;border-top:2px solid #222}
    </style></head><body><h1>${esc(db.negocio().nombre)}</h1><h2>Estado de cuenta · ${esc(x.nombre)}${x.ruc ? ` · RUC ${esc(x.ruc)}` : ''}</h2><small>Al ${esc(fechaLarga(hoy()))} · Cifras en balboas (B/.)</small>
    <table><thead><tr><th>Fecha</th><th>Detalle</th><th class="n">Cargo</th><th class="n">Abono</th><th class="n">Saldo</th></tr></thead><tbody>${cuerpo || '<tr><td colspan="5">Sin ventas a crédito.</td></tr>'}</tbody>
    <tfoot><tr><td colspan="4">Saldo pendiente</td><td class="n">${dinero(x.porCobrar)}</td></tr></tfoot></table></body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
// ------------------------------------------------------------------ planilla
let planillaTab = 'planillas', planillaAbierta = null;
const ETQ_TASAS = [['seguroEmpleado', 'Seguro social: empleado (%)'], ['seguroPatrono', 'Seguro social: patrono (%)'], ['educativoEmpleado', 'Seguro educativo: empleado (%)'], ['educativoPatrono', 'Seguro educativo: patrono (%)'],
  ['riesgos', 'Riesgos profesionales: patrono (%) · la de tu actividad (CSS)'], ['decimoSeguroEmpleado', 'Seguro social sobre el décimo: empleado (%)'], ['decimoSeguroPatrono', 'Seguro social sobre el décimo: patrono (%)'], ['vacaciones', 'Provisión de vacaciones (%)'], ['prima', 'Prima de antigüedad (%)']];
V.planilla = () => {
  const tabs = [['planillas', 'Planillas'], ['empleados', `Empleados (${db.empleados().filter(e => !e.salida).length})`], ['prestaciones', 'Prestaciones'], ['tasas', 'Tasas']].map(([id, t]) => `<button type="button" role="tab" data-planilla-tab="${id}" aria-selected="${planillaTab === id}">${t}</button>`).join('');
  let cuerpo = '';
  if (planillaTab === 'empleados') {
    const L = db.empleados();
    cuerpo = `<div class="cu-acc"><button type="button" class="btn btn--tinta" id="nuevo-empleado">${I.mas} Agregar empleado</button></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Empleado</th><th>Cargo</th><th>Pago</th><th class="num">Salario mensual</th><th>Ingreso</th><th></th></tr></thead><tbody>
      ${L.map(e => `<tr class="${e.salida ? 'cu-baja' : ''}"><td><b>${esc(e.nombre)}</b><small>${e.cedula ? `Cédula ${esc(e.cedula)}` : 'Sin cédula'}</small></td><td>${esc(e.cargo) || '<span class="tenue">—</span>'}</td><td class="tenue">${e.pago === 'quincenal' ? 'Por quincena' : 'Por mes'}</td><td class="num"><b>${dinero(e.salario)}</b></td><td class="tenue">${fechaCorta(e.ingreso)}${e.salida ? ` · salió el ${fechaCorta(e.salida)}` : ''}</td>
        <td class="acciones"><button type="button" class="icono-btn" data-editar-empleado="${esc(e.id)}" aria-label="Editar">${I.lapiz}</button>${e.salida ? '' : `<button type="button" class="btn btn--mini btn--suave" data-baja-empleado="${esc(e.id)}">Dar de baja</button>`}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Agrega a tus empleados para hacer la planilla.</td></tr>'}</tbody></table></div>`;
  } else if (planillaTab === 'prestaciones') {
    const P = db.prestacionesActuales().filter(x => x.total || !x.empleado.salida), tot = k => P.reduce((s, x) => s + x[k], 0);
    cuerpo = `<p class="tenue cu-ayuda-tabla">Lo que se le debe a cada empleado por décimo tercer mes (desde el último pago), vacaciones y prima de antigüedad. Sale de las planillas aprobadas; en libros está en la cuenta 2108.</p>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Empleado</th><th class="num">Décimo por pagar</th><th class="num">Vacaciones</th><th class="num">Prima de antigüedad</th><th class="num">Total</th></tr></thead><tbody>
      ${P.map(x => `<tr><td><b>${esc(x.empleado.nombre)}</b>${x.empleado.salida ? (() => { const liq = db.planillas().find(p => p.tipo === 'liquidacion' && p.lineas.some(l => l.empleado_id === x.empleado.id)); return liq ? `<small>De baja · <button type="button" class="enlace-btn" data-abrir-planilla="${esc(liq.id)}">${liq.estado === 'aprobada' ? 'liquidado' : 'liquidación en borrador'}</button></small>` : `<small>De baja desde ${fechaCorta(x.empleado.salida)} · <button type="button" class="enlace-btn" data-liquidar="${esc(x.empleado.id)}">Liquidar</button></small>`; })() : ''}</td><td class="num">${dinero(x.decimo)}</td><td class="num">${dinero(x.vacaciones)}</td><td class="num">${dinero(x.prima)}</td><td class="num"><b>${dinero(x.total)}</b></td></tr>`).join('') || '<tr><td colspan="5" class="vacio">Todavía no hay planillas aprobadas.</td></tr>'}</tbody>
      ${P.length ? `<tfoot><tr><td>Total</td><td class="num">${dinero(tot('decimo'))}</td><td class="num">${dinero(tot('vacaciones'))}</td><td class="num">${dinero(tot('prima'))}</td><td class="num"><b>${dinero(tot('total'))}</b></td></tr></tfoot>` : ''}</table></div>`;
  } else if (planillaTab === 'tasas') {
    const T = db.tasasPlanilla();
    cuerpo = `<section class="caja cu-caja"><h3>Tasas de la planilla</h3><p class="tenue">Con estas tasas se calculan las planillas nuevas (las aprobadas guardan las suyas). Vienen como en Panamá; <b>confirma las vigentes con tu contador</b>: la reforma de la CSS va cambiando las cuotas, y riesgos profesionales depende de la actividad. Para otro país, cámbialas aquí.</p>
      <form id="form-tasas" class="cu-tasas">${ETQ_TASAS.map(([k, t]) => k === 'seguroPatrono'
        ? campo('Seguro social: patrono (%) · vacío = según la ley', `<input name="${k}" type="number" step="0.01" min="0" max="50" value="${T[k] === 'ley' ? '' : T[k]}" placeholder="${db.cuotaPatronalHoy()} (ley)">`)
        : campo(t, `<input name="${k}" type="number" step="0.01" min="0" max="50" value="${T[k]}">`)).join('')}
        <p class="nota cu-tasas__nota">Seguro social del patrono según la reforma de la CSS (Ley 462 de 2025): 13,25 % desde abril de 2025, 14,25 % desde el 1 de marzo de 2027 y 15,25 % desde el 1 de marzo de 2029; cada planilla usa la que toca en su fecha. Riesgos profesionales: la tarifa que la CSS le asignó a tu actividad (va de 0,56 % a 5,67 %).</p>
        <label class="cu-check"><input type="checkbox" name="decimo"${T.decimo ? ' checked' : ''}> Hay décimo tercer mes (se provisiona 1/12 de lo ganado y se paga en 3 partidas)</label>
        <div class="cu-isr-tramos"><span class="cu-mini-t">Impuesto sobre la renta de salarios (tabla anual por tramos)</span>${T.isrTramos.map((t, k) => `<div class="cu-dos3"><input name="tramo-desde-${k}" type="number" value="${t.desde}" aria-label="Desde"><input name="tramo-hasta-${k}" type="number" value="${t.hasta ?? ''}" placeholder="En adelante" aria-label="Hasta"><input name="tramo-tasa-${k}" type="number" step="0.01" value="${t.tasa}" aria-label="Tasa %"></div>`).join('')}<small class="tenue">Desde · hasta · tasa %. Lo que está por debajo del primer tramo no paga.</small></div>
        <button class="btn btn--tinta">Guardar tasas</button></form></section>`;
  } else if (planillaAbierta) cuerpo = panelPlanillaAbierta(planillaAbierta);
  else {
    const L = [...db.planillas()].sort((a, b) => b.fecha.localeCompare(a.fecha));
    const avisoRiesgos = db.empleados().length && !db.riesgosPuestos() ? `<div class="caja cu-cerrado">${I.info}<span><b>Pon tu tarifa de riesgos profesionales.</b> Se está usando 0,98 % de ejemplo, pero la CSS la fija según tu actividad (de 0,56 % a 5,67 %). <button type="button" class="btn btn--mini btn--tinta" data-planilla-tab="tasas">Ir a Tasas</button></span></div>` : '';
    cuerpo = avisoRiesgos + `<div class="cu-acc"><button type="button" class="btn btn--tinta" id="nueva-planilla"${db.empleados().length ? '' : ' disabled title="Primero agrega a tus empleados"'}>${I.mas} Nueva planilla</button><span class="tenue">Se calcula sola con el salario y las tasas; agrega horas extra, vacaciones o descuentos y apruébala. Su asiento va solo a los libros.</span></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Planilla</th><th>Pago</th><th>Estado</th><th class="num">Empleados</th><th class="num">Bruto</th><th class="num">Neto a pagar</th><th class="num">Costo total</th></tr></thead><tbody>
      ${L.map(p => { const T = db.totalesDe(p); return `<tr class="cu-fila-link" data-abrir-planilla="${esc(p.id)}" tabindex="0"><td><b>${esc(db.nombrePlanilla(p))}</b></td><td class="tenue">${fechaCorta(p.fecha)}</td><td>${p.estado === 'aprobada' ? '<span class="pill pill--pagado">Aprobada</span>' : '<span class="pill pill--aviso">Borrador</span>'}</td><td class="num">${p.lineas.length}</td><td class="num">${dinero(T.bruto)}</td><td class="num"><b>${dinero(T.neto)}</b></td><td class="num tenue">${dinero(T.costo)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="vacio">Todavía no hay planillas.</td></tr>'}</tbody></table></div>`;
  }
  return `<div class="cab-vista"><div><h1>Planilla</h1><p>Empleados, quincenas, décimo tercer mes y prestaciones, con sus cuotas e impuesto. Todo va solo a los libros.</p></div></div><div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div></div>${cuerpo}`;
};
function panelPlanillaAbierta(pid) {
  const p = db.planillas().find(x => x.id === pid); if (!p) { planillaAbierta = null; return ''; }
  const T = db.totalesDe(p), borr = p.estado === 'borrador', regular = p.tipo === 'regular';
  const inp = (l, k) => borr && regular ? `<input class="cu-pl-in" type="number" step="0.01" min="0" value="${l.ajustes?.[k] || ''}" placeholder="0" data-pl-emp="${esc(l.empleado_id)}" data-pl-k="${k}" aria-label="${k}">` : (l[k] ? dinero(l[k]) : '<span class="tenue">—</span>');
  const filas = p.lineas.map(l => `<tr><td><b>${esc(l.nombre)}</b>${l.cedula ? `<small>${esc(l.cedula)}</small>` : ''}</td>${regular ? `<td class="num">${dinero(l.salario)}</td><td class="num">${inp(l, 'extras')}</td><td class="num">${inp(l, 'vacaciones')}</td><td class="num">${inp(l, 'ausencias')}</td>` : ''}
    <td class="num"><b>${dinero(l.bruto)}</b></td><td class="num">${dinero(l.seguroE + l.educativoE)}</td><td class="num">${dinero(l.isr)}</td>${regular ? `<td class="num">${inp(l, 'descuentos')}</td>` : ''}<td class="num"><b>${dinero(l.neto)}</b></td><td class="num tenue">${dinero(l.seguroP + l.educativoP + l.riesgos)}</td></tr>`).join('');
  return impreso(`Planilla ${db.nombrePlanilla(p)}`) + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="volver-planillas">← Planillas</button><b>${esc(db.nombrePlanilla(p))}</b><span class="tenue">pago el ${fechaCorta(p.fecha)}</span>${borr ? '<span class="pill pill--aviso">Borrador</span>' : '<span class="pill pill--pagado">Aprobada</span>'}
      <span class="cu-acc-min" style="margin-left:auto">${borr ? `<button type="button" class="btn btn--tinta" data-aprobar-planilla="${esc(p.id)}">${I.check} Aprobar</button><button type="button" class="btn btn--suave" data-borrar-borrador="${esc(p.id)}">Borrar borrador</button>` : `<button type="button" class="btn btn--suave" data-comprobantes="${esc(p.id)}">${I.factura} Comprobantes de pago</button>${botonImprimir}<button type="button" class="btn btn--suave" data-anular-planilla="${esc(p.id)}">Anular</button>`}</span></div>
    <div class="caja caja--tabla cu-comp"><table class="tabla cu-tabla cu-pl"><thead><tr><th>Empleado</th>${regular ? '<th class="num">Salario</th><th class="num">Extras y bonos</th><th class="num">Vacaciones</th><th class="num">Ausencias</th>' : ''}<th class="num">Bruto</th><th class="num">Seguro social y educativo</th><th class="num">ISR</th>${regular ? '<th class="num">Descuentos</th>' : ''}<th class="num">Neto</th><th class="num">Patrono</th></tr></thead>
      <tbody>${filas}</tbody><tfoot><tr><td>Total</td>${regular ? `<td class="num">${dinero(T.salario)}</td><td class="num">${dinero(T.extras)}</td><td class="num">${dinero(T.vacaciones)}</td><td class="num">${dinero(T.ausencias)}</td>` : ''}<td class="num"><b>${dinero(T.bruto)}</b></td><td class="num">${dinero(T.seguroE + T.educativoE)}</td><td class="num">${dinero(T.isr)}</td>${regular ? `<td class="num">${dinero(T.descuentos)}</td>` : ''}<td class="num"><b>${dinero(T.neto)}</b></td><td class="num">${dinero(T.patrono)}</td></tr></tfoot></table></div>
    ${p.tipo === 'liquidacion' ? `<p class="tenue cu-ayuda-tabla">Qué incluye: décimo ${dinero(p.lineas[0].decimoPagado)} · vacaciones ${dinero(p.lineas[0].vacaciones)} · prima de antigüedad ${dinero(p.lineas[0].primaPagada)} · indemnización ${dinero(p.lineas[0].indemnizacion)} · otros pagos ${dinero(p.lineas[0].extras)}. Salida el ${fechaCorta(p.fecha)}.</p>` : ''}
    <div class="cu-fila"><section class="caja cu-caja"><h3>Para pagar</h3><dl class="cu-dl"><div><dt>Salarios netos a los empleados</dt><dd>${dinero(T.neto)}</dd></div><div><dt>A la CSS (empleados y patrono${regular ? ', con riesgos' : ''})</dt><dd>${dinero(T.seguroSocial || T.seguroE + T.seguroP)}</dd></div><div><dt>ISR retenido (a la DGI)</dt><dd>${dinero(T.isr)}</dd></div></dl>
      <p class="nota">Cuando el pago salga del banco, Enlaza Cuentas lo sugiere: «Pago de salarios» o «Pago a la CSS».</p></section>
    ${regular ? `<section class="caja cu-caja"><h3>Costo para el negocio</h3><dl class="cu-dl"><div><dt>Salarios brutos</dt><dd>${dinero(T.bruto)}</dd></div><div><dt>Cuotas patronales</dt><dd>${dinero(T.patrono)}</dd></div><div><dt>Provisiones (décimo, vacaciones, prima)</dt><dd>${dinero(T.provisiones)}</dd></div><div class="cu-dl__total"><dt>Costo total</dt><dd>${dinero(T.costo)}</dd></div></dl></section>` : ''}</div>`;
}
/** La liquidación de un empleado que sale: lo acumulado (décimo, vacaciones, prima) más lo que se agregue; queda como planilla en borrador para revisar y aprobar. */
function dialogoLiquidar(id) {
  const e = db.empleados().find(x => x.id === id); if (!e) return;
  const a = db.prestacionesActuales().find(x => x.empleado.id === id) ?? { decimo: 0, vacaciones: 0, prima: 0 };
  dialogo(`Liquidar a ${e.nombre}`, `<p class="tenue">Según las planillas aprobadas se le debe: décimo ${dinero(a.decimo)}, vacaciones ${dinero(a.vacaciones)} y prima de antigüedad ${dinero(a.prima)}. Agrega lo que no esté en las planillas (lo que trabajó antes de Enlaza Cuentas, una indemnización, bonos pendientes). Vacaciones, décimo y otros pagos llevan seguro social; la prima y la indemnización no. El ISR de la liquidación lo revisa tu contador.</p>
    ${campo('Fecha de salida (y de pago)', `<input name="fecha" type="date" required value="${esc(e.salida ?? hoy())}">`)}
    <div class="cu-dos">${campo('Indemnización (si aplica)', '<input name="indemnizacion" type="number" step="0.01" min="0" placeholder="0.00">')}${campo('Otros pagos (bonos, salario pendiente)', '<input name="otros" type="number" step="0.01" min="0" placeholder="0.00">')}</div>
    ${campo('Descuentos (adelantos, préstamos)', '<input name="descuentos" type="number" step="0.01" min="0" placeholder="0.00">')}`, d => {
    const r = db.liquidarEmpleado(id, d); if (r.error) return r.error;
    planillaTab = 'planillas'; planillaAbierta = r.planilla.id; render(); aviso('Liquidación calculada: revísala y apruébala');
  }, 'Calcular');
}
function dialogoEmpleado(e = null) {
  dialogo(e ? `Editar: ${e.nombre}` : 'Agregar empleado', `${campo('Nombre completo', `<input name="nombre" required maxlength="100" value="${esc(e?.nombre ?? '')}">`)}
    <div class="cu-dos">${campo('Cédula', `<input name="cedula" maxlength="30" value="${esc(e?.cedula ?? '')}" placeholder="8-123-456">`)}${campo('Cargo', `<input name="cargo" maxlength="80" value="${esc(e?.cargo ?? '')}">`)}</div>
    <div class="cu-dos">${campo('Salario mensual', `<input name="salario" type="number" step="0.01" min="0.01" required value="${e?.salario ?? ''}">`)}${campo('Se le paga', `<select name="pago"><option value="quincenal"${e?.pago !== 'mensual' ? ' selected' : ''}>Por quincena</option><option value="mensual"${e?.pago === 'mensual' ? ' selected' : ''}>Por mes</option></select>`)}</div>
    ${campo('Fecha de ingreso', `<input name="ingreso" type="date" required value="${esc(e?.ingreso ?? hoy())}">`)}`, d => {
    const r = db.guardarEmpleado(d, e?.id ?? null); if (r.error) return r.error; render(); aviso(e ? 'Empleado guardado' : `Empleado agregado: ${r.empleado.nombre}`);
  }, e ? 'Guardar' : 'Agregar');
}
function dialogoNuevaPlanilla() {
  const m = hoyMes(), [a, mm] = m.split('-').map(Number), d = +hoy().slice(8, 10), fin = new Date(Date.UTC(a, mm, 0)).toISOString().slice(0, 10);
  const opciones = [[`${m}-${d <= 15 ? 1 : 2}`, `Quincena (${d <= 15 ? '1.ª' : '2.ª'} de ${mesSolo(m)} de ${a})`], [m, `Mes (${mesSolo(m)} de ${a})`], ...[1, 2, 3].map(n => [`decimo-${a}-${n}`, `Décimo tercer mes: ${['', '15 de abril', '15 de agosto', '15 de diciembre'][n]} ${a}`])];
  dialogo('Nueva planilla', `${campo('Qué planilla', `<select name="periodo">${opciones.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>`)}
    ${campo('Otro período (opcional)', '<input name="otro" placeholder="Ej.: 2026-11-2 (2.ª quincena de noviembre) o 2026-11 (mes)" pattern="\\d{4}-\\d{2}(-[12])?">')}
    ${campo('Fecha de pago', `<input name="fecha" type="date" required value="${d <= 15 ? `${m}-15` : fin}">`)}`, x => {
    const periodo = x.otro?.trim() || x.periodo;
    const r = db.nuevaPlanilla({ tipo: periodo.startsWith('decimo') ? 'decimo' : 'regular', periodo, fecha: x.fecha }); if (r.error) return r.error;
    planillaAbierta = r.planilla.id; render(); aviso('Planilla calculada: revísala y apruébala');
  }, 'Calcular');
}
function dialogoProducto(p = null) {
  dialogo(p ? `Editar: ${p.nombre}` : 'Agregar producto', `${campo('Nombre', `<input name="nombre" required maxlength="100" value="${esc(p?.nombre ?? '')}">`)}<div class="cu-dos">${campo('Unidad', `<input name="unidad" maxlength="30" value="${esc(p?.unidad ?? 'unidad')}">`)}${campo('Costo unitario', `<input name="costo" type="number" step="0.0001" min="0" value="${p?.costo ?? ''}">`)}</div>`, x => {
    const r = db.guardarProducto(x, p?.id ?? null); if (r.error) return r.error; render(); aviso(p ? 'Producto guardado' : 'Producto agregado');
  }, p ? 'Guardar' : 'Agregar');
}
/** Comprobantes de pago (talonarios) de cada empleado, para imprimir. */
function comprobantes(pid) {
  const p = db.planillas().find(x => x.id === pid); if (!p) return;
  const fila = (t, v) => v ? `<tr><td>${t}</td><td class="n">${dinero(v)}</td></tr>` : '';
  const html = p.lineas.map(l => `<section><h2>${esc(db.negocio().nombre)}</h2><p><b>${esc(l.nombre)}</b>${l.cedula ? ` · ${esc(l.cedula)}` : ''}<br>Planilla ${esc(db.nombrePlanilla(p))} · pago el ${esc(p.fecha)}</p>
    <table>${fila('Salario', l.salario)}${fila('Horas extra y bonos', l.extras)}${fila('Vacaciones', l.vacaciones)}${l.ausencias ? `<tr><td>Ausencias</td><td class="n">−${dinero(l.ausencias)}</td></tr>` : ''}<tr class="t"><td>Bruto</td><td class="n">${dinero(l.bruto)}</td></tr>
    ${l.seguroE ? `<tr><td>Seguro social</td><td class="n">−${dinero(l.seguroE)}</td></tr>` : ''}${l.educativoE ? `<tr><td>Seguro educativo</td><td class="n">−${dinero(l.educativoE)}</td></tr>` : ''}${l.isr ? `<tr><td>Impuesto sobre la renta</td><td class="n">−${dinero(l.isr)}</td></tr>` : ''}${l.descuentos ? `<tr><td>Descuentos</td><td class="n">−${dinero(l.descuentos)}</td></tr>` : ''}
    <tr class="t"><td>Neto a recibir</td><td class="n">${dinero(l.neto)}</td></tr></table><p class="f">Recibí conforme: ______________________</p></section>`).join('');
  const w = window.open('', '_blank'); if (!w) return aviso('Permite las ventanas emergentes para ver los comprobantes.', true);
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Comprobantes · ${esc(db.nombrePlanilla(p))}</title><style>body{font:13px/1.4 system-ui,sans-serif;color:#13221c;margin:24px}section{border:1px solid #ccc;border-radius:8px;padding:14px 18px;margin-bottom:16px;break-inside:avoid}h2{font-size:15px;margin:0 0 6px}table{width:100%;border-collapse:collapse}td{padding:3px 0;border-bottom:1px solid #eee}.n{text-align:right;font-variant-numeric:tabular-nums}.t td{font-weight:700}.f{margin-top:18px;color:#555}</style></head><body>${html}</body></html>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
}
// ------------------------------------------------------------------ inventario periódico
function panelInventario() {
  if (conteoAbierto) return panelConteo(conteoAbierto);
  const P = db.productos(), D = db.detalleInventario(), Cs = [...db.conteos()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultimo = D[D.length - 1], R = C.resultados(db.libro(), `${hoyMes()}-01`, finDeMes(hoyMes()));
  const det = new Map(D.map(x => [x.conteo.id, x]));
  return `<div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Inventario (último conteo)</small><b>${ultimo ? dinero(ultimo.final) : '—'}</b><span>${ultimo ? `al ${fechaCorta(ultimo.conteo.fecha)}` : 'Todavía no hay conteos'}</span></div>
      <div class="kpi"><small>Costo de ventas este mes</small><b>${dinero(R.costoVentas)}</b><span>${Cs.some(c => c.estado === 'aprobado' && c.fecha.startsWith(hoyMes())) ? 'Con el conteo del mes' : 'Sin conteo: igual a las compras'}</span></div>
      <div class="kpi"><small>Margen bruto este mes</small><b>${R.totalIngresos ? `${R.margenBruto} %` : '—'}</b><span>Ventas menos costo de ventas</span></div></div>
    <div class="cu-fila"><section class="caja cu-caja"><h3>Conteos</h3><div class="cu-acc"><button type="button" class="btn btn--tinta" id="nuevo-conteo"${P.length ? '' : ' disabled title="Primero agrega los productos"'}>${I.mas} Nuevo conteo</button></div>
      ${Cs.length ? `<table class="cu-estado"><tbody>${Cs.map(c => { const x = det.get(c.id); return `<tr class="cu-fila-link" data-abrir-conteo="${esc(c.id)}" tabindex="0"><td><b>${fechaLarga(c.fecha)}</b> ${c.estado === 'aprobado' ? '<span class="pill pill--pagado">Aprobado</span>' : '<span class="pill pill--aviso">Borrador</span>'}</td><td class="num">${dinero(db.valorDe(c))}</td><td class="num ${x?.ajuste < 0 ? 'rojo' : 'tenue'}">${x ? `${x.ajuste >= 0 ? '+' : ''}${dinero(x.ajuste)}` : ''}</td></tr>`; }).join('')}</tbody></table>` : '<p class="tenue">Cuenta al cierre de cada mes. La primera vez, el inventario inicial sale de los saldos iniciales (o es cero).</p>'}</section>
    <section class="caja cu-caja"><h3>Productos que cuentas <span class="tenue">(${P.length})</span></h3>
      ${P.length ? `<table class="cu-estado cu-prods"><tbody>${P.map(p => `<tr><td>${esc(p.nombre)} <small class="tenue">${esc(p.unidad)}</small></td><td class="num">${dinero(p.costo)}</td><td class="acciones"><button type="button" class="icono-btn" data-editar-producto="${esc(p.id)}" aria-label="Editar">${I.lapiz}</button><button type="button" class="icono-btn" data-quitar-producto="${esc(p.id)}" aria-label="Ya no se cuenta">${I.basura}</button></td></tr>`).join('')}</tbody></table>` : ''}
      <div class="cu-acc-min"><button type="button" class="btn btn--suave" id="nuevo-producto">${I.mas} Producto</button><button type="button" class="btn btn--suave" id="pegar-productos">${I.copiar} Pegar una lista</button></div></section></div>`;
}
function panelConteo(cid) {
  const c = db.conteos().find(x => x.id === cid); if (!c) { conteoAbierto = null; return panelInventario(); }
  const borr = c.estado === 'borrador', total = db.valorDe(c);
  const filas = c.lineas.map(l => `<tr><td>${esc(l.nombre)} <small class="tenue">${esc(l.unidad)}</small></td>
    <td class="num">${borr ? `<input class="cu-pl-in" type="number" step="0.01" min="0" value="${l.cantidad || ''}" placeholder="0" data-cnt="${esc(l.producto_id)}" data-k="cantidad" aria-label="Cantidad de ${esc(l.nombre)}">` : l.cantidad}</td>
    <td class="num">${borr ? `<input class="cu-pl-in" type="number" step="0.0001" min="0" value="${l.costo}" data-cnt="${esc(l.producto_id)}" data-k="costo" aria-label="Costo de ${esc(l.nombre)}">` : dinero(l.costo)}</td><td class="num"><b>${dinero((l.cantidad || 0) * (l.costo || 0))}</b></td></tr>`).join('');
  return impreso(`Conteo de inventario al ${fechaLarga(c.fecha)}`) + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="volver-conteos">← Inventario</button><b>Conteo al ${fechaLarga(c.fecha)}</b>${borr ? '<span class="pill pill--aviso">Borrador</span>' : '<span class="pill pill--pagado">Aprobado</span>'}
      <span class="cu-acc-min" style="margin-left:auto">${botonImprimir}${borr ? `<button type="button" class="btn btn--tinta" data-aprobar-conteo="${esc(c.id)}">${I.check} Aprobar</button><button type="button" class="btn btn--suave" data-borrar-conteo="${esc(c.id)}">Borrar borrador</button>` : `<button type="button" class="btn btn--suave" data-anular-conteo="${esc(c.id)}">Anular</button>`}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Producto</th><th class="num">Cantidad contada</th><th class="num">Costo unitario</th><th class="num">Valor</th></tr></thead><tbody>${filas}</tbody>
      <tfoot><tr><td colspan="3">Valor del inventario</td><td class="num"><b>${dinero(total)}</b></td></tr></tfoot></table></div>
    <p class="nota">Imprime la hoja para contar en la bodega${borr ? ' y después escribe las cantidades aquí' : ''}. Al aprobar, Enlaza Cuentas ajusta el inventario y el costo de ventas, y el costo de cada producto queda para el próximo conteo.</p>`;
}
V.conexiones = () => {
  const estado = { pedida: ['pill--aviso', 'Pedida: te escribimos pronto'], conectada: ['pill--pagado', 'Conectada'], pausada: ['pill--neutro', 'Pausada'] };
  const tarjetas = db.integraciones().map(x => { const [cl, t] = estado[x.estado] || estado.pedida; return `<article class="caja cu-con"><span class="cu-con__ico">${I.enchufe}</span><div><b>${esc(x.nombre || SISTEMA[x.sistema] || x.sistema)}</b><small>${esc(SISTEMA[x.sistema] || x.sistema)}${x.ultima_sincronizacion ? ` · ventas al día ${new Date(x.ultima_sincronizacion).toLocaleString('es-PA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : ''}</small></div><span class="pill ${cl}">${t}</span></article>`; }).join('');
  return `<div class="cab-vista"><div><h1>Conexiones</h1><p>Si cobras con otro sistema (el punto de venta de tus sucursales, tu tienda en línea), conectamos sus ventas aquí y las ves en vivo.</p></div><button type="button" class="btn btn--tinta" id="pedir-conexion">${I.mas} Conectar mi sistema</button></div>
    ${tarjetas ? `<div class="cu-cons">${tarjetas}</div>` : ''}
    <section class="caja cu-caja cu-como"><h3>Cómo funciona</h3><ol>
      <li><b>Nos dices qué sistema usas.</b> Invu, Loyverse, Square, Shopify u otro: si tu proveedor ofrece una API, lo podemos conectar.</li>
      <li><b>Pides el acceso a tu proveedor.</b> Te ayudamos a pedirlo; las credenciales se guardan solo en nuestro servidor y nadie las ve en pantalla.</li>
      <li><b>Las ventas llegan solas.</b> Cada venta de tus sucursales aparece en Ventas y en el Resumen, en vivo, lista para cuadrar con el banco.</li></ol>
      <p class="nota">Es un servicio a medida de Enlaza Studio: el costo depende del sistema. Te lo decimos antes de empezar.</p></section>
    ${seccionFacturaElectronica()}`;
};
/** Ajustes › Conexiones: los datos del negocio como emisor de la factura electrónica de la DGI. */
function seccionFacturaElectronica() {
  const e = db.emisorFE(), n = (db.facturasDe ? (db.ventas().flatMap(v => db.facturasDe(v.id))) : []).length;
  return `<section class="caja cu-caja" id="factura-electronica"><h3>${I.factura} Factura electrónica (DGI)</h3>
    <p class="tenue">Desde cada venta emites su factura electrónica: Enlaza Cuentas la arma con los datos de la DGI y un proveedor autorizado (PAC) la firma y la manda. <b>Por ahora está en modo demostración:</b> la factura se arma, se valida y se guarda, pero no se manda a la DGI hasta que Enlaza active el proveedor.${n ? ` Llevas ${plural(n, 'factura', 'facturas')} de prueba.` : ''}</p>
    <form id="form-fe" class="cu-tasas">
      ${campo('RUC del negocio', `<input name="ruc" required maxlength="30" value="${esc(e.ruc ?? '')}" placeholder="155704428-2-2021">`)}
      ${campo('DV', `<input name="dv" required maxlength="2" inputmode="numeric" value="${esc(e.dv ?? '')}" placeholder="22">`)}
      ${campo('Persona', `<select name="tipo_ruc"><option value="juridico"${e.tipo_ruc !== 'natural' ? ' selected' : ''}>Jurídica (sociedad)</option><option value="natural"${e.tipo_ruc === 'natural' ? ' selected' : ''}>Natural</option></select>`)}
      ${campo('Razón social', `<input name="nombre" required maxlength="100" value="${esc(e.nombre ?? '')}">`)}
      ${campo('Sucursal (código DGI)', `<input name="sucursal" maxlength="4" inputmode="numeric" value="${esc(e.sucursal ?? '0000')}">`)}
      ${campo('Punto de facturación', `<input name="punto" maxlength="3" inputmode="numeric" value="${esc(e.punto ?? '001')}">`)}
      ${campo('Dirección', `<input name="direccion" maxlength="100" value="${esc(e.direccion ?? '')}">`)}
      <button class="btn btn--tinta">Guardar datos del emisor</button></form></section>`;
}
/** La factura electrónica de una venta: la que ya tiene, o emitirla. */
function dialogoFactura(ventaId) {
  const v = db.ventas().find(x => x.id === ventaId); if (!v) return;
  const hechas = db.facturasDe(ventaId), e = db.emisorFE();
  if (hechas.length) {
    const f = hechas.at(-1);
    return dialogo(`Factura ${f.punto}-${String(f.numero).padStart(10, '0')}`, `<dl class="cu-dl"><div><dt>Estado</dt><dd>${f.estado === 'demo' ? '<span class="pill pill--aviso">Demostración: no se mandó a la DGI</span>' : f.estado === 'autorizada' ? '<span class="pill pill--pagado">Autorizada por la DGI</span>' : esc(f.estado)}</dd></div>
      <div><dt>CUFE</dt><dd class="mono" style="word-break:break-all">${esc(f.cufe || '—')}</dd></div><div><dt>Cliente</dt><dd>${esc(f.receptor?.nombre || 'Consumidor final')}${f.receptor?.ruc ? ` · RUC ${esc(f.receptor.ruc)}-${esc(f.receptor.dv ?? '')}` : ''}</dd></div>
      <div><dt>Total</dt><dd>${dinero(f.total)} <small class="tenue">(ITBMS ${dinero(f.itbms)})</small></dd></div></dl>${f.error ? `<p class="rojo">${esc(f.error)}</p>` : ''}`, () => {}, 'Listo');
  }
  if (!e.ruc) return dialogo('Primero, los datos de tu negocio', '<p>Para emitir facturas electrónicas pon el RUC, el DV y la razón social de tu negocio en <b>Ajustes › Conexiones › Factura electrónica</b>.</p>', () => { ajustesTab = 'conexiones'; location.hash = '#/ajustes'; }, 'Ir a Ajustes');
  dialogo('Emitir factura electrónica', `<p class="tenue">Venta del ${fechaCorta(v.fecha)} por <b>${dinero(v.monto)}</b>${v.itbms ? ` (ITBMS ${dinero(v.itbms)})` : ''}. <b>Modo demostración:</b> se arma y se guarda, pero todavía no se manda a la DGI.</p>
    ${campo('Cliente', '<select name="tipo"><option value="consumidor">Consumidor final</option><option value="contribuyente">Contribuyente (con RUC)</option><option value="extranjero">Extranjero</option></select>')}
    ${campo('Nombre o razón social', `<input name="nombre" maxlength="100" value="${esc(v.cliente || '')}">`)}
    <div class="cu-dos">${campo('RUC (si es contribuyente)', '<input name="ruc" maxlength="30" placeholder="8-123-456">')}${campo('DV', '<input name="dv" maxlength="2" inputmode="numeric">')}</div>
    ${campo('Dirección (opcional)', '<input name="direccion" maxlength="100">')}`, x => {
      db.emitirFactura(ventaId, { tipo: x.tipo, nombre: x.nombre, ruc: x.ruc, dv: x.dv, direccion: x.direccion }).then(r => { render(); aviso(r.error || (r.demo ? 'Factura de demostración guardada (no se mandó a la DGI)' : 'Factura electrónica emitida'), !!r.error); });
    }, 'Emitir factura');
}

// ------------------------------------------------------------------ bandeja automática de facturas
const haceCuanto = f => { const m = Math.round((Date.now() - new Date(f)) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : fechaCorta(f); };
const deDonde = b => b.origen === 'correo' ? `${I.correo} Por correo${b.remitente ? ` de ${esc(b.remitente)}` : ''}` : `${I.hoja} Subida${b.remitente ? ` por ${esc(b.remitente)}` : ''}`;
const AVISO_CLASE = { repetida: 'cu-av--rojo', mes_cerrado: 'cu-av--rojo', cambio: 'cu-av--ambar', nuevo: 'cu-av--azul', sin_fecha: 'cu-av--ambar', itbms: 'cu-av--ambar', sin_ia: 'cu-av--ambar', sin_ruc: 'cu-av--gris', banco: 'cu-av--verde' };
function tarjetaRevisar(b) {
  if (b.tipo && b.tipo !== 'factura_compra') return tarjetaDoc(b);
  const g = b.gasto, repetida = b.avisos.some(a => a.tipo === 'repetida');
  const avisos = b.avisos.map(a => `<li class="cu-av ${AVISO_CLASE[a.tipo] || 'cu-av--gris'}">${a.tipo === 'banco' ? I.check : a.grave ? I.alerta : I.info}<span>${esc(a.texto)}</span></li>`).join('');
  const datos = g ? `<div class="cu-doc__gasto"><div><b>${esc(g.proveedor || 'Sin proveedor')}</b><small>${esc(g.concepto || '')}${g.proveedor_ruc ? ` · RUC ${esc(g.proveedor_ruc)}` : ''}</small></div>
      <dl><div><dt>Fecha</dt><dd>${g.fecha ? fechaCorta(g.fecha) : '<span class="ambar">Sin fecha</span>'}</dd></div><div><dt>Categoría</dt><dd>${esc(g.categoria || 'Otros')}</dd></div><div><dt>ITBMS</dt><dd>${dinero(g.itbms || 0)}</dd></div><div><dt>Total</dt><dd class="cu-doc__total">${dinero(g.monto)}</dd></div></dl></div>`
    : `<p class="tenue">${esc(b.archivo || b.asunto || 'Documento')}: sin leer todavía.</p>`;
  const principal = repetida ? `<button type="button" class="btn btn--tinta" data-descartar="${b.id}">Descartar: es repetida</button><button type="button" class="btn btn--suave" data-aprobar="${b.id}">Registrar igual</button>`
    : g ? `<button type="button" class="btn btn--tinta" data-aprobar="${b.id}">${I.check} Registrar</button>` : '';
  return `<article class="caja cu-doc"><header><span class="cu-doc__de">${deDonde(b)} · ${haceCuanto(b.recibido)}</span>${b.ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-archivo="${b.id}">Ver factura</button>` : b.archivo ? `<span class="tenue cu-doc__archivo">${esc(b.archivo)}</span>` : ''}</header>
    ${datos}${avisos ? `<ul class="cu-avisos">${avisos}</ul>` : ''}
    <footer>${principal}<button type="button" class="btn btn--suave" data-corregir="${b.id}">${I.lapiz} ${g ? 'Corregir y registrar' : 'Registrar a mano'}</button>${repetida ? '' : `<button type="button" class="btn btn--suave" data-descartar="${b.id}">Descartar</button>`}</footer></article>`;
}
const TIPO_DOC = { extracto_banco: 'Extracto del banco', factura_venta: 'Factura de venta', pago_cliente: 'Pago de un cliente', nota_credito: 'Nota de crédito de un proveedor', planilla: 'Documento de planilla', otro: 'Documento' };
/** Un documento que no es factura de compra y necesita a la persona: qué es, dónde creo que va y qué falta decidir. */
function tarjetaDoc(b) {
  const d = b.datos ?? {}, avisos = (b.avisos ?? []).map(a => `<li class="cu-av ${a.grave ? 'cu-av--ambar' : 'cu-av--gris'}">${a.grave ? I.alerta : I.info}<span>${esc(a.texto)}</span></li>`).join('');
  const opt = (v, t, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  let cuerpo = '', boton = '';
  if (b.tipo === 'extracto_banco') {
    const C = db.cuentasBancarias();
    cuerpo = `<p><b>${plural((d.movimientos ?? []).length, 'movimiento nuevo', 'movimientos nuevos')}</b>${d.repetidos ? ` · ${d.repetidos} ya estaban` : ''}${d.banco ? ` · ${esc(d.banco)}` : ''}</p>
      ${C.length ? campo('Cuenta', `<select data-doc-k="cuenta_id">${C.map(c => opt(c.id, `${c.nombre}${c.ultimos4 ? ` …${c.ultimos4}` : ''}`, c.id === d.cuenta_id)).join('')}</select>`) : '<p class="ambar">Agrega primero tu cuenta en Banco.</p>'}`;
    boton = C.length && (d.movimientos ?? []).length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Cargar en Banco</button>` : '';
  } else if (b.tipo === 'factura_venta') {
    const v = d.venta ?? {};
    cuerpo = `<div class="cu-doc__gasto"><div><b>${esc(v.cliente || 'Sin cliente')}</b><small>${esc(v.concepto || '')}${v.numero_factura ? ` · Factura ${esc(v.numero_factura)}` : ''}</small></div><dl><div><dt>Fecha</dt><dd>${v.fecha ? fechaCorta(v.fecha) : '—'}</dd></div><div><dt>Forma</dt><dd>${esc(v.forma === 'credito' ? `Crédito${v.vence ? `, vence ${fechaCorta(v.vence)}` : ''}` : FORMA[v.forma] || 'Otro')}</dd></div><div><dt>Total</dt><dd><b>${dinero(v.monto)}</b></dd></div></dl></div>`;
    boton = `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Registrar en Ventas</button>`;
  } else if (b.tipo === 'pago_cliente') {
    const p = d.pago ?? {}, abiertas = db.porCobrar(), cand = (d.candidatas?.length ? abiertas.filter(x => d.candidatas.includes(x.venta.id)) : abiertas);
    cuerpo = `<p><b>${esc(p.cliente || 'Un cliente')}</b> pagó <b>${dinero(p.monto)}</b>${p.fecha ? ` el ${fechaCorta(p.fecha)}` : ''}${p.referencia ? ` · ref. ${esc(p.referencia)}` : ''}</p>
      ${cand.length ? campo('¿Qué factura paga?', `<select data-doc-k="venta_id">${cand.map(x => opt(x.venta.id, `${x.venta.cliente} · ${x.venta.numero_factura || fechaCorta(x.venta.fecha)} · debe ${dinero(x.saldo)}`, x.venta.id === d.venta_id)).join('')}</select>`) : '<p class="ambar">No hay ventas a crédito pendientes.</p>'}`;
    boton = cand.length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Cobrar</button>` : '';
  } else if (b.tipo === 'nota_credito') {
    const x = d.nota ?? {}, F = db.gastos().filter(g => d.candidatas?.length ? d.candidatas.includes(g.id) : true).slice(-40).reverse();
    cuerpo = `<p><b>${esc(x.proveedor || 'Un proveedor')}</b> · nota ${esc(x.numero || '')} por <b>${dinero(x.monto)}</b>${x.motivo ? ` · ${esc(x.motivo)}` : ''}</p>
      <div class="cu-dos">${campo('¿A qué factura?', `<select data-doc-k="ref_id">${F.map(g => opt(g.id, `${g.proveedor} · ${g.numero_factura || fechaCorta(g.fecha)} · ${dinero(g.monto)}`, g.id === d.ref_id)).join('')}</select>`)}
      ${campo('¿Cómo se aplica?', `<select data-doc-k="forma">${[['credito', 'Baja lo que le debo'], ['transferencia', 'Me devolvieron por transferencia'], ['efectivo', 'Me devolvieron en efectivo']].map(([v, t]) => opt(v, t, v === (d.forma || 'credito'))).join('')}</select>`)}</div>`;
    boton = F.length ? `<button type="button" class="btn btn--tinta" data-aprobar-doc="${b.id}">${I.check} Aplicar la nota</button>` : '';
  } else if (b.tipo === 'planilla') {
    boton = `<a class="btn btn--suave" href="#/planilla">Ver la planilla</a><button type="button" class="btn btn--tinta" data-guardar-doc="${b.id}">${I.check} Ya lo revisé</button>`;
  } else boton = `<button type="button" class="btn btn--suave" data-guardar-doc="${b.id}">Guardarlo</button>`;
  return `<article class="caja cu-doc"><header><span class="cu-doc__de"><span class="pill pill--info">${esc(TIPO_DOC[b.tipo] || 'Documento')}</span> ${deDonde(b)} · ${haceCuanto(b.recibido)}</span>${b.ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-archivo="${b.id}">Ver documento</button>` : b.archivo ? `<span class="tenue">${esc(b.archivo)}</span>` : ''}</header>
    ${b.resumen ? `<p class="cu-doc__resumen">${esc(b.resumen)}${b.destino && b.destino !== 'bandeja' ? ` · <span class="tenue">va en ${esc(NOMBRE_SECCION[b.destino])}</span>` : ''}</p>` : ''}${cuerpo}${avisos ? `<ul class="cu-avisos">${avisos}</ul>` : ''}
    <footer>${boton}<button type="button" class="btn btn--suave" data-descartar="${b.id}">Descartar</button></footer></article>`;
}
/** Las facturas fijas (alquiler, luz, internet…): cuáles llegaron, cuáles faltan y cuáles están por llegar. */
function faltanFijas() {
  const m = hoyMes(), ant = moverMes(m, -1);
  return [...(db.mesCerrado(ant) ? [] : db.fijos(ant).filter(f => f.estado === 'falta').map(f => ({ ...f, mes: ant }))), ...db.fijos(m).filter(f => f.estado === 'falta').map(f => ({ ...f, mes: m }))];
}
function seccionFijas() {
  const m = hoyMes(), lista = [...faltanFijas().filter(f => f.mes !== m), ...db.fijos(m).map(f => ({ ...f, mes: m }))], ocultos = db.fijosOcultos();
  if (!lista.length && !ocultos.length) return '';
  const fila = f => {
    const estado = f.estado === 'llego' ? `Llegó el ${fechaCorta(f.llego.fecha)}${f.llego.monto !== f.monto ? ` · ${dinero(f.llego.monto)}` : ''}`
      : f.estado === 'falta' ? `Falta${f.mes !== m ? ` la de ${mesSolo(f.mes)}` : ''}: suele llegar cerca del ${f.dia}` : `Suele llegar cerca del ${f.dia}`;
    const banco = f.banco ? `<span class="cu-fijo__banco">${I.check} En el banco ya salió ${dinero(-f.banco.monto)} el ${fechaCorta(f.banco.fecha)}: falta solo la factura.</span>` : '';
    const acciones = f.estado === 'llego' ? '' : `<span class="cu-acc-min"><button type="button" class="btn btn--mini ${f.estado === 'falta' ? 'btn--tinta' : 'btn--suave'}" data-registrar-fijo="${esc(f.clave)}" data-mes-fijo="${f.mes}">${I.lapiz} Registrar a mano</button><button type="button" class="btn btn--mini btn--suave" data-ocultar-fijo="${esc(f.clave)}" data-mes-fijo="${f.mes}">Ya no la pago</button></span>`;
    return `<li class="cu-fijo cu-fijo--${f.estado}"><i class="cu-fijo__ico">${f.estado === 'llego' ? I.check : f.estado === 'falta' ? I.alerta : I.reloj}</i><span class="cu-fijo__txt"><b>${esc(f.proveedor)}</b> <em>${dinero(f.monto)}</em><small>${esc(f.categoria || '')} · ${estado}</small>${banco}</span>${acciones}</li>`;
  };
  const faltan = lista.filter(f => f.estado === 'falta').length;
  const ocu = ocultos.length ? `<p class="tenue cu-fijos-ocultos">Ya no se esperan: ${ocultos.map(c => `${esc(db.nombreOculto(c))} <button type="button" class="enlace-btn" data-mostrar-fijo="${esc(c)}">volver a esperar</button>`).join(' · ')}</p>` : '';
  return `<section class="caja cu-caja"><h3>Facturas fijas de ${esc(mesSolo(m))} ${faltan ? `<span class="pill pill--aviso">${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`}</span>` : lista.length && lista.every(f => f.estado === 'llego') ? `<span class="pill pill--pagado">${I.check} Todas llegaron</span>` : ''}</h3>
    <p class="tenue">Enlaza Cuentas aprende qué facturas llegan cada mes (alquiler, luz, internet…) y te avisa si alguna no llegó.</p><ul class="cu-fijos">${lista.map(fila).join('')}</ul>${ocu}</section>`;
}
/** El código que mandó Gmail al agregar la dirección de Enlaza Cuentas como reenvío (llega solo, en vivo). */
function codigoGmail(forma = 'guia') {
  const c = db.confirmacionGmail();
  if (!c) return forma === 'guia' ? `<p class="cu-codigo cu-codigo--espera">${I.reloj}<span>${db.enModoReal() ? 'Esperando el código de Gmail… aparece aquí solo, en unos segundos.' : 'Con tu cuenta, el código de Gmail aparece aquí solo. En la demostración no llega.'}</span></p>` : '';
  return `<div class="cu-codigo"><span>${I.correo}<span>Gmail pide confirmar el reenvío${c.cuenta ? ` desde <b>${esc(c.cuenta)}</b>` : ''}. Escribe este código en Gmail:</span></span><code>${esc(c.codigo)}</code><button type="button" class="btn btn--mini btn--suave" data-copiar-codigo="${esc(c.codigo)}">${I.copiar} Copiar</button></div>`;
}
/** Guía para conectar el correo propio: una regla de reenvío que manda solo las facturas a la dirección de Enlaza Cuentas. */
function guiaCorreo(tab = 'gmail') {
  const dir = db.direccionFacturas(), d = document.createElement('dialog'); d.className = 'dialogo dialogo--medio cu-guia'; d.setAttribute('aria-labelledby', 'guia-t');
  const dirHtml = `<code class="cu-guia__dir">${esc(dir)}</code>`;
  const pasos = {
    gmail: `<ol class="cu-guia__pasos">
      <li><b>En la computadora, abre Gmail</b> y entra a ⚙ <b>Configuración</b> → <b>Ver toda la configuración</b> → pestaña <b>Reenvío y correo POP/IMAP</b>. (Desde la app del celular no se puede.)</li>
      <li><b>Agrega una dirección de reenvío</b> y pega tu correo de Enlaza Cuentas: ${dirHtml}</li>
      <li><b>Gmail manda un código a Enlaza Cuentas.</b> Aparece aquí abajo, solo:<div id="codigo-gmail">${codigoGmail()}</div>Escríbelo en Gmail y toca <b>Verificar</b>. Deja marcado <b>Inhabilitar reenvío</b>: así no se reenvía todo tu correo.</li>
      <li><b>Crea un filtro solo para facturas.</b> En la búsqueda de Gmail escribe <code>has:attachment (factura OR comprobante OR invoice)</code>, abre las opciones de búsqueda → <b>Crear filtro</b> → marca <b>Reenviarlo a</b> y elige tu correo de Enlaza Cuentas → <b>Crear filtro</b>.</li></ol>
      <p class="nota">Solo salen de tu Gmail los correos que cumplen el filtro. Puedes quitarlo cuando quieras desde la misma configuración.</p>`,
    outlook: `<ol class="cu-guia__pasos">
      <li><b>Abre Outlook en la web</b> (outlook.com o Microsoft 365) y entra a ⚙ <b>Configuración</b> → <b>Correo</b> → <b>Reglas</b> → <b>Agregar nueva regla</b>.</li>
      <li><b>Condición:</b> <b>Tiene datos adjuntos</b> y, si quieres, <b>El asunto incluye</b> «factura».</li>
      <li><b>Acción:</b> <b>Reenviar a</b> y pega tu correo de Enlaza Cuentas: ${dirHtml} Guarda la regla.</li></ol>
      <p class="nota">Si el correo es de tu empresa, el administrador de Microsoft 365 puede tener bloqueado el reenvío a direcciones de afuera: pídele que lo permita para esta dirección.</p>`,
    otro: `<ol class="cu-guia__pasos">
      <li>En la configuración de tu correo (Yahoo, Zoho, el correo de tu página web…) busca <b>Reglas</b> o <b>Filtros</b>.</li>
      <li>Crea una regla: si el correo <b>trae adjuntos</b> (o el asunto dice «factura»), <b>reenviar a</b> ${dirHtml}</li>
      <li>Si te pide confirmar la dirección con un código o un enlace, escríbenos y te ayudamos.</li></ol>`,
  };
  const tabs = [['gmail', 'Gmail'], ['outlook', 'Outlook'], ['otro', 'Otro correo']].map(([id, t]) => `<button type="button" role="tab" data-guia="${id}" aria-selected="${tab === id}">${t}</button>`).join('');
  d.innerHTML = `<header><h3 id="guia-t">Conectar mi correo</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos"><p class="tenue">Tu correo sigue igual. Solo agregas una regla que reenvía las facturas a tu dirección de Enlaza Cuentas, y entran solas a la Bandeja. No nos das tu contraseña.</p>
      <div class="seg cu-tabs" role="tablist">${tabs}</div><div id="guia-cuerpo">${pasos[tab]}</div></div>
    <footer><button type="button" class="btn btn--tinta" data-cerrar>Listo</button></footer>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => { d.remove(); render(); });
  d.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cerrar !== undefined) return d.close();
    if (b.dataset.guia) { $$('[data-guia]', d).forEach(x => x.setAttribute('aria-selected', String(x === b))); $('#guia-cuerpo', d).innerHTML = pasos[b.dataset.guia]; }
    if (b.dataset.copiarCodigo) navigator.clipboard.writeText(b.dataset.copiarCodigo).then(() => aviso('Código copiado'), () => {});
  });
}
/** Quiénes le mandan facturas al negocio: solo lo que viene de ellos (o del dueño y su contador) lo lee la IA. */
function seccionRemitentes() {
  const R = db.remitentes();
  return `<section class="caja cu-remitentes"><h3>Quién te manda facturas</h3>
    <p class="tenue">La IA lee sola lo que llega de estos correos (y de tu correo y el de tu contador). Lo que mande otro queda en «Para revisar» sin leerse, para que nadie gaste tu IA. Cuando apruebas una factura que llegó de un correo nuevo, se agrega solo.</p>
    <div class="cu-chips">${R.map(r => `<span class="cu-chip-r"><b>${esc(r.correo)}</b>${r.nombre ? `<small>${esc(r.nombre)}</small>` : ''}<button type="button" class="icono-btn" data-quitar-remitente="${esc(r.correo)}" aria-label="Quitar ${esc(r.correo)}">${I.cerrar}</button></span>`).join('') || '<span class="tenue">Todavía ninguno: agrega los correos de tus proveedores.</span>'}</div>
    <form id="form-remitente" class="cu-form-remitente">${campo('Correo', '<input name="correo" type="email" required maxlength="120" placeholder="facturas@proveedor.com">')}${campo('Quién es (opcional)', '<input name="nombre" maxlength="80" placeholder="Ej.: Distribuidora Digital">')}<button class="btn btn--suave">${I.mas} Agregar</button></form></section>`;
}
V.bandeja = () => {
  const B = db.bandeja(), pend = db.porRevisar(), dir = db.direccionFacturas();
  const solos = B.filter(b => ['registrado', 'archivado', 'descartado'].includes(b.estado) && (b.automatico || b.tipo && b.tipo !== 'factura_compra')).slice(0, 12);
  const fallos = B.filter(b => b.estado === 'error').slice(0, 6);
  const correo = dir ? `<section class="caja cu-buzon"><div><span class="cu-buzon__etq">Tu correo de facturas${db.enModoReal() ? '' : ' (ejemplo)'}</span><code id="dir-facturas">${esc(dir)}</code>
      <small>Conecta tu propio correo (Gmail, Outlook…) para que las facturas que te llegan entren solas, o pídele a tus proveedores que manden la factura electrónica aquí.</small></div>
      <span class="cu-acc-min"><button type="button" class="btn btn--tinta" id="conectar-correo">${I.enchufe} Conectar mi correo</button><button type="button" class="btn btn--suave" id="copiar-dir">${I.copiar} Copiar</button></span></section>${codigoGmail('banda')}` : '';
  const como = `<ol class="cu-pasos"><li><b>Llega</b><span>por correo o la subes aquí (PDF, foto, Word o Excel)</span></li><li><b>La IA ve qué es</b><span>factura de compra o de venta, extracto del banco, pago de un cliente, nota de crédito o planilla, y lo compara con lo que ya tienes</span></li><li><b>Lo pone en su sección</b><span>y te avisa en la campana; aquí queda solo lo que necesita tu ojo</span></li></ol>`;
  const lista = pend.length ? pend.map(tarjetaRevisar).join('')
    : `<div class="caja vacio cu-todo-bien">${I.check}<b>Nada por revisar.</b><span>Cuando llegue una factura dudosa (repetida, un servicio que subió, un proveedor nuevo), aparece aquí.</span></div>`;
  const filasSolos = solos.map(b => (b.tipo ?? 'factura_compra') === 'factura_compra'
    ? `<li><span><b>${esc(b.gasto?.proveedor || '')}</b> ${dinero(b.gasto?.monto)} <small>${esc(b.gasto?.categoria || '')} · ${haceCuanto(b.recibido)}${b.avisos.some(a => a.tipo === 'banco') ? ' · cuadró con el banco' : ''}</small></span><span class="cu-acc-min"><a class="btn btn--mini btn--suave" href="#/gastos" data-visto="${b.id}">Ver en Gastos</a><button type="button" class="btn btn--mini btn--suave" data-deshacer="${b.id}">${I.deshacer} Deshacer</button></span></li>`
    : `<li><span>${esc(db.avisoDe(b))} <small>${haceCuanto(b.recibido)}</small></span><a class="btn btn--mini btn--suave" href="${rutaDe(b)}" data-visto="${b.id}">Ver en ${esc(NOMBRE_SECCION[b.destino] || 'Enlaza Cuentas')}</a></li>`).join('');
  const filasFallos = fallos.map(b => `<li><span><b>${esc(b.archivo || b.asunto || 'Documento')}</b> <small>${esc(b.nota)} · ${haceCuanto(b.recibido)}</small></span><span class="cu-acc-min">${b.ruta ? `<button type="button" class="btn btn--mini btn--suave" data-ver-archivo="${b.id}">Ver</button>` : ''}<button type="button" class="btn btn--mini btn--suave" data-descartar="${b.id}">Quitar</button></span></li>`).join('');
  return cabecera('Bandeja', 'Lo que te llega por correo o subes aquí: Enlaza Cuentas ve qué es, lo pone en su sección y te avisa. Aquí queda lo que necesita tu ojo.') + correo + (dir && db.enModoReal() ? seccionRemitentes() : '') + como + zona('bandeja')
    + `<h2 class="cu-h2">Para revisar ${pend.length ? `<span class="pill pill--aviso">${pend.length}</span>` : ''}</h2>${lista}` + seccionFijas()
    + (filasSolos ? `<section class="caja cu-caja"><h3>Lo que llegó y dónde lo puse</h3><ul class="cu-solos">${filasSolos}</ul></section>` : '')
    + (filasFallos ? `<section class="caja cu-caja"><h3>No eran facturas o no se pudieron leer</h3><ul class="cu-solos">${filasFallos}</ul></section>` : '');
};
async function procesarBandeja(lista) {
  let archivos = [...lista]; const notas = []; let solos = 0, revisar = 0;
  if (archivos.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos.`); archivos = archivos.slice(0, MAX_ARCHIVOS); }
  try {
    for (const [k, archivo] of archivos.entries()) {
      leyendo = `«${archivo.name.slice(0, 34)}»${archivos.length > 1 ? ` (${k + 1} de ${archivos.length})` : ''}`; render();
      let leido; try { leido = await leerArchivoBot(archivo); } catch (e) { notas.push(e.message); continue; }
      const r = await db.leerConIA('auto', leido).catch(() => ({ error: 'no se pudo leer.' }));
      if (r.demo) { notas.push('En la demostración la IA no lee archivos: mira las facturas de ejemplo. Con tu cuenta, lee lo que subas o reenvíes.'); continue; }
      if (r.error) { notas.push(`«${leido.nombre}»: ${r.error}`); continue; }
      const x = r.documento ? await db.aLaBandejaDoc(leido.nombre, r.documento, archivo) : await db.aLaBandeja(leido.nombre, r.gastos ?? [], archivo);
      solos += x.solos; revisar += x.revisar; for (const f of x.filas ?? []) if (f.estado !== 'para_revisar') notas.push(db.avisoDe(f));
    }
  } finally { leyendo = ''; render(); }
  const partes = [solos && plural(solos, 'se registró solo', 'se registraron solos'), revisar && `${plural(revisar, 'queda', 'quedan')} para revisar`].filter(Boolean);
  if (partes.length) aviso(`${partes.join(' · ')}.${notas.length ? ' ' + notas.join(' ') : ''}`);
  else aviso(notas.join(' ') || 'No encontramos facturas.', true);
}
function corregirBandeja(b) {
  const g = b.gasto ?? {};
  dialogo(g.proveedor ? `Corregir: ${g.proveedor}` : 'Registrar factura', camposGasto({ ...g, fecha: g.fecha || hoy() }), d => {
    const e = validar(d); if (e) return e;
    const r = db.aprobar(b.id, { ...conItbms(d), monto: +d.monto, itbms: +conItbms(d).itbms || 0 }); if (r.error) return r.error;
    render(); aviso(`Registrado. La próxima factura de ${r.gasto.proveedor || 'este proveedor'} ya sale así.`);
  }, 'Registrar');
}

// ------------------------------------------------------------------ contabilidad (vista del contador)
// Como en los libros de papel: asientos numerados, saldo anterior en el mayor, saldos deudores y acreedores,
// periodos (mes, trimestre o acumulado del año), catálogo de cuentas, e imprimir o guardar en PDF con encabezado.
let libroTab = 'diario', cuentaMayor = '1102', periodoTipo = 'mes';
const finDeMes = m => { const f = new Date(m + '-01T00:00'); f.setMonth(f.getMonth() + 1); f.setDate(0); return `${m}-${String(f.getDate()).padStart(2, '0')}`; };
const ORIGEN_ASIENTO = { inventario: ['pill--neutro', 'Inventario'], planilla: ['pill--info', 'Planilla'], recurrente: ['pill--neutro', 'Se repite'], cierre: ['pill--info', 'Cierre del año'], nota: ['pill--aviso', 'Nota de crédito'], activo: ['pill--neutro', 'Activo fijo'], depreciacion: ['pill--neutro', 'Depreciación'], cobranza: ['pill--pagado', 'Cobro'], banco: ['pill--neutro', 'Banco'], pago: ['pill--info', 'Pago'], venta: ['pill--pagado', 'Venta'], cobro: ['pill--info', 'Cobro'], gasto: ['pill--aviso', 'Gasto'], manual: ['pill--neutro', 'Ajuste'] };
const montoCelda = n => n ? dinero(n) : '';
const fechaLarga = f => new Date(f + 'T00:00').toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric' });
const PERIODOS = [['mes', 'Mes'], ['trimestre', 'Trimestre'], ['anio', 'Acumulado del año']];
const elPeriodo = (m = mes, tipo = periodoTipo) => {
  const p = C.periodo(m, tipo);
  const texto = tipo === 'mes' ? nombreMes(m) : tipo === 'trimestre' ? `${Math.floor((+m.slice(5) - 1) / 3) + 1}.º trimestre de ${m.slice(0, 4)}` : `Del 1 de enero al ${fechaLarga(p.hasta)}`;
  return { ...p, texto, corto: tipo === 'mes' ? nombreMes(m).split(' ')[0] : tipo === 'trimestre' ? `T${Math.floor((+m.slice(5) - 1) / 3) + 1} ${m.slice(0, 4)}` : m.slice(0, 4) };
};
const anteriorPeriodo = () => elPeriodo(moverMes(mes, periodoTipo === 'mes' ? -1 : periodoTipo === 'trimestre' ? -3 : -12));
const selectorPeriodo = () => `<div class="seg cu-periodo" role="group" aria-label="Periodo">${PERIODOS.map(([id, t]) => `<button type="button" data-periodo="${id}" aria-pressed="${periodoTipo === id}">${t}</button>`).join('')}</div>`;
/** Encabezado que solo sale al imprimir: negocio, informe, periodo y fecha. */
const impreso = titulo => `<div class="cu-impreso"><b>${esc(db.negocio().nombre)}</b><span>${esc(titulo)}</span><small>${esc(elPeriodo().texto)} · Cifras en balboas (B/.) · Impreso el ${esc(fechaLarga(hoy()))}</small></div>`;
const botonImprimir = `<button type="button" class="btn btn--suave" data-imprimir>${I.factura} Imprimir o PDF</button>`;

V.libros = () => {
  const A = db.libro(), P = elPeriodo(), { desde, hasta } = P;
  const tabs = [['diario', 'Libro diario'], ['mayor', 'Mayor'], ['comprobacion', 'Balance de comprobación'], ['catalogo', 'Catálogo de cuentas'], ['activos', 'Activos fijos'], ['historial', 'Historial de cambios']].map(([id, t]) => `<button type="button" role="tab" data-libro="${id}" aria-selected="${libroTab === id}">${t}</button>`).join('');
  const titulo = { diario: 'Libro diario', mayor: 'Libro mayor', comprobacion: 'Balance de comprobación', catalogo: 'Catálogo de cuentas', activos: 'Activos fijos', historial: 'Historial de cambios' }[libroTab];
  let cuerpo = '';
  if (libroTab === 'historial') cuerpo = dentro(V.historial());
  else if (libroTab === 'activos') cuerpo = panelActivos(hasta);
  else if (libroTab === 'diario') {
    const del = A.filter(a => a.fecha >= desde && a.fecha <= hasta);
    const td = c2 => C.cuenta(c2).nombre;
    const filas = del.map(a => { const [cl, t] = ORIGEN_ASIENTO[a.origen];
      const borrar = a.origen === 'manual' && !db.mesCerrado(a.fecha) ? `<button type="button" class="icono-btn" data-anular-asiento="${esc(a.ref)}" aria-label="Anular el asiento ${a.numero}" title="Anular">${I.basura}</button>` : '';
      return `<tbody class="cu-diario__asiento"><tr class="cu-diario__cab"><td class="mono">${a.numero}</td><td class="tenue">${fechaCorta(a.fecha)}</td><td colspan="2"><b>${esc(a.descripcion)}</b> <span class="pill ${cl}">${t}</span></td><td></td><td class="acciones">${borrar}</td></tr>
        ${a.lineas.map(l => `<tr><td></td><td></td><td class="mono">${esc(l.cuenta)}</td><td class="${l.haber ? 'cu-haber' : ''}">${esc(td(l.cuenta))}</td><td class="num">${montoCelda(l.debe)}</td><td class="num">${montoCelda(l.haber)}</td></tr>`).join('')}</tbody>`; }).join('');
    const sd = del.reduce((x, a) => x + a.lineas.reduce((y, l) => y + l.debe, 0), 0), sh = del.reduce((x, a) => x + a.lineas.reduce((y, l) => y + l.haber, 0), 0);
    const RC = db.recurrentes(), activas = RC.filter(r => !r.hasta);
    cuerpo = `<div class="cu-acc">${db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--tinta" id="nuevo-asiento">${I.mas} Asiento de ajuste</button>`}<button type="button" class="btn btn--suave" id="ver-recurrentes">${I.reloj} Asientos que se repiten${activas.length ? ` (${activas.length})` : ''}</button>${db.apertura() || db.mesCerrado(mes) ? '' : `<button type="button" class="btn btn--suave" data-guia-accion="apertura">${I.calculadora || I.mas} Saldos iniciales</button>`}<span class="tenue">Los asientos de ventas, cobros y gastos se hacen solos. Los de ajuste (provisiones, préstamos, aportes) los escribe el contador.</span></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla cu-diario"><thead><tr><th>N.º</th><th>Fecha</th><th>Cuenta</th><th>Descripción</th><th class="num">Debe</th><th class="num">Haber</th></tr></thead>
      ${filas || '<tbody><tr><td colspan="6" class="vacio">No hay asientos en este periodo.</td></tr></tbody>'}
      ${del.length ? `<tfoot><tr><td colspan="4">Sumas iguales · ${plural(del.length, 'asiento', 'asientos')}</td><td class="num"><b>${dinero(sd)}</b></td><td class="num"><b>${dinero(sh)}</b></td></tr></tfoot>` : ''}</table></div>`;
  } else if (libroTab === 'mayor') {
    const M = C.mayor(A, cuentaMayor, desde, hasta);
    const usadas = [...new Set([...A.flatMap(a => a.lineas.map(l => l.cuenta)), cuentaMayor])].sort();
    cuerpo = `<div class="cu-acc"><label class="cu-cuenta">Cuenta <select id="cuenta-mayor">${usadas.map(c => `<option value="${c}"${c === cuentaMayor ? ' selected' : ''}>${c} · ${esc(C.cuenta(c).nombre)}</option>`).join('')}</select></label><span class="tenue">Naturaleza ${M.naturaleza}: el saldo ${M.naturaleza === 'deudora' ? 'sube con el debe' : 'sube con el haber'}.</span></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Fecha</th><th>N.º</th><th>Detalle</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo</th></tr></thead><tbody>
        <tr class="cu-saldo-ant"><td class="tenue">${fechaCorta(desde)}</td><td></td><td><b>Saldo anterior</b></td><td></td><td></td><td class="num"><b>${dinero(M.inicial)}</b></td></tr>
        ${M.filas.map(f => `<tr><td class="tenue">${fechaCorta(f.fecha)}</td><td class="mono">${f.numero ?? ''}</td><td>${esc(f.descripcion)}</td><td class="num">${montoCelda(f.debe)}</td><td class="num">${montoCelda(f.haber)}</td><td class="num">${dinero(f.saldo)}</td></tr>`).join('') || '<tr><td colspan="6" class="vacio">Sin movimientos en este periodo.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">Movimientos del periodo y saldo final</td><td class="num">${dinero(M.debe)}</td><td class="num">${dinero(M.haber)}</td><td class="num"><b>${dinero(M.saldo)}</b></td></tr></tfoot></table></div>`;
  } else if (libroTab === 'comprobacion') {
    const B = C.comprobacion(A, desde, hasta);
    cuerpo = `<p class="tenue cu-ayuda-tabla">Toca una cuenta para ver su mayor.</p><div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Cuenta</th><th>Nombre</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo deudor</th><th class="num">Saldo acreedor</th></tr></thead><tbody>${B.filas.map(f => `<tr class="cu-fila-link" data-ver-mayor="${f.codigo}" tabindex="0"><td class="mono">${f.codigo}</td><td>${esc(f.nombre)}</td><td class="num">${dinero(f.debe)}</td><td class="num">${dinero(f.haber)}</td><td class="num">${montoCelda(f.deudor)}</td><td class="num">${montoCelda(f.acreedor)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="2">Sumas iguales ${B.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : '<span class="pill pill--vencido">No cuadra</span>'}</td><td class="num"><b>${dinero(B.debe)}</b></td><td class="num"><b>${dinero(B.haber)}</b></td><td class="num"><b>${dinero(B.deudor)}</b></td><td class="num"><b>${dinero(B.acreedor)}</b></td></tr></tfoot></table></div>`;
  } else {
    const S = C.saldos(A, '', hasta), TIPO = { activo: 'Activo', pasivo: 'Pasivo', patrimonio: 'Patrimonio', ingreso: 'Ingreso', gasto: 'Gasto' };
    const CAT = db.catalogo(), base = new Set(C.CATALOGO_BASE.map(([c]) => c));
    const extra = [...S.keys()].filter(c => !CAT.some(([k]) => k === c));
    const filas = [...CAT.map(([c]) => c), ...extra].map(c => { const k = C.cuenta(c), s = S.get(c), deud = k.tipo === 'activo' || k.tipo === 'gasto';
      return `<tr class="cu-fila-link" data-ver-mayor="${c}" tabindex="0"><td class="mono">${c}</td><td>${esc(k.nombre)}${base.has(c) ? '' : ' <span class="pill pill--info">Propia</span>'}</td><td>${TIPO[k.tipo]}</td><td class="tenue">${deud ? 'Deudora' : 'Acreedora'}</td><td class="num">${s ? dinero(deud ? s.saldo : -s.saldo) : '<span class="tenue">—</span>'}</td></tr>`; }).join('');
    cuerpo = `<p class="tenue cu-ayuda-tabla">El catálogo de una PYME en Panamá, más las cuentas propias del negocio. Toca una para ver su mayor.</p>
      ${tablaCategorias()}
      <form id="form-cuenta" class="cu-form-regla cu-form-cuenta">${campo('Código', '<input name="codigo" required maxlength="7" placeholder="Ej.: 5111" pattern="[1-5][0-9]{3}(-[0-9]{2})?">')}${campo('Nombre', '<input name="nombre" required maxlength="80" placeholder="Ej.: Uniformes">')}
        ${campo('Tipo', '<select name="tipo"><option value="">Según el código</option><option value="activo">Activo</option><option value="pasivo">Pasivo</option><option value="patrimonio">Patrimonio</option><option value="ingreso">Ingreso</option><option value="gasto">Gasto</option></select>')}<button class="btn btn--tinta">${I.mas} Agregar cuenta</button></form><div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Código</th><th>Cuenta</th><th>Tipo</th><th>Naturaleza</th><th class="num">Saldo al ${fechaCorta(hasta)}</th></tr></thead><tbody>${filas}</tbody></table></div>`;
  }
  return cabecera('Libros', 'Partida doble: cada venta, cobro y gasto ya está asentado. Revisa, ajusta, imprime y exporta.', `${botonImprimir}<button type="button" class="btn btn--suave" id="exportar-libros">${I.hoja} Excel de los libros</button>`)
    + impreso(titulo) + `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs}</div>${['catalogo', 'historial', 'activos'].includes(libroTab) ? '' : selectorPeriodo()}</div>${cuerpo}`;
};
let estadosTab = 'resultados';
function panelComparativo(A) {
  const K = C.comparativo(A, +mes.slice(0, 4)), cab = K.meses.map(m => `<th class="num">${esc(nombreMes(m).slice(0, 3))}</th>`).join('');
  const fila = x => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td>${x.montos.map(v => `<td class="num">${v ? dinero(v) : '<span class="tenue">—</span>'}</td>`).join('')}<td class="num"><b>${dinero(x.total)}</b></td></tr>`;
  const tot = (t, l, cls = 'cu-estado__total') => `<tr class="${cls}"><td>${t}</td>${l.map(v => `<td class="num ${v < 0 ? 'rojo' : ''}">${dinero(v)}</td>`).join('')}<td class="num"><b>${dinero(l.reduce((s, v) => s + v, 0))}</b></td></tr>`;
  return `<div class="caja caja--tabla cu-comp"><table class="tabla cu-tabla"><thead><tr><th>Cuenta</th>${cab}<th class="num">Total</th></tr></thead><tbody>
    <tr class="cu-estado__grupo"><td colspan="14">Ingresos</td></tr>${K.ingresos.map(fila).join('')}${tot('Total ingresos', K.totalIngresos)}
    <tr class="cu-estado__grupo"><td colspan="14">Gastos</td></tr>${K.gastos.map(fila).join('')}${tot('Total gastos', K.totalGastos)}
    ${tot('Utilidad (pérdida)', K.utilidad, 'cu-estado__final')}</tbody></table></div>`;
}
function panelFlujo(A, P) {
  const F = C.flujoEfectivo(A, P.desde, P.hasta);
  const grupo = (t, l, tot) => `<tr class="cu-estado__grupo"><td>${t}</td><td></td></tr>${l.map(x => `<tr><td>${esc(x.nombre)}</td><td class="num ${x.monto < 0 ? 'rojo' : ''}">${dinero(x.monto)}</td></tr>`).join('') || '<tr><td class="tenue">Sin movimientos</td><td></td></tr>'}<tr class="cu-estado__total"><td>Total</td><td class="num">${dinero(tot)}</td></tr>`;
  return `<section class="caja cu-caja cu-flujo"><h3>Estado de flujo de efectivo · ${esc(P.texto)}</h3><table class="cu-estado"><tbody>
      ${grupo('Actividades de operación', F.operacion, F.totalOperacion)}${grupo('Actividades de inversión', F.inversion, F.totalInversion)}${grupo('Actividades de financiamiento', F.financiamiento, F.totalFinanciamiento)}
      <tr class="cu-estado__final"><td>Aumento (o disminución) del efectivo</td><td class="num ${F.neto < 0 ? 'rojo' : ''}">${dinero(F.neto)}</td></tr>
      <tr><td>Efectivo al inicio (caja y bancos)</td><td class="num">${dinero(F.inicial)}</td></tr><tr class="cu-estado__total"><td>Efectivo al final ${F.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : ''}</td><td class="num">${dinero(F.final)}</td></tr></tbody></table>
    <p class="nota">Método directo: lo que de verdad entró y salió de caja y bancos. La utilidad y el efectivo no son lo mismo: aquí ves por qué.</p></section>`;
}
V.estados = () => {
  const A = db.libro(), P = elPeriodo(), Pa = anteriorPeriodo();
  const tabsE = `<div class="seg cu-tabs" role="tablist">${[['resultados', 'Resultados y balance'], ['flujo', 'Flujo de efectivo'], ['comparativo', 'Por mes']].map(([id, t]) => `<button type="button" role="tab" data-estados-tab="${id}" aria-selected="${estadosTab === id}">${t}</button>`).join('')}</div>`;
  if (estadosTab === 'comparativo') return cabecera('Estados financieros', 'El estado de resultados de cada mes del año, lado a lado.', `${botonImprimir}<button type="button" class="btn btn--suave" id="excel-comparativo">${I.hoja} Excel</button>`) + impreso(`Estado de resultados por mes · ${mes.slice(0, 4)}`) + `<div class="cu-barra-libros">${tabsE}</div>` + panelComparativo(A);
  if (estadosTab === 'flujo') return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo.', botonImprimir) + impreso('Estado de flujo de efectivo') + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div>` + panelFlujo(A, P);
  const R = C.resultados(A, P.desde, P.hasta), Ra = C.resultados(A, Pa.desde, Pa.hasta), B = C.balance(A, P.hasta);
  const previo = (lista, codigo) => lista.find(x => x.codigo === codigo)?.monto ?? 0;
  const cambio = (a, b) => !b ? '' : `<small class="${a >= b ? 'verde' : 'rojo'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / Math.abs(b) * 100))} %</small>`;
  const pct = (x, t) => t ? `${Math.round(x / t * 100)} %` : '';
  const filaR = (x, lista, total) => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td><td class="num">${dinero(x.monto)}</td><td class="num tenue cu-pct">${pct(x.monto, total)}</td><td class="num tenue">${dinero(previo(lista, x.codigo))}</td></tr>`;
  const resultados = `<section class="caja cu-caja"><h3>Estado de resultados · ${esc(P.texto)}</h3><table class="cu-estado"><thead><tr><th></th><th class="num">${esc(P.corto)}</th><th class="num tenue cu-pct">% ventas</th><th class="num tenue">${esc(Pa.corto)}</th></tr></thead><tbody>
      <tr class="cu-estado__grupo"><td>Ingresos</td><td></td><td></td><td></td></tr>${R.ingresos.map(x => filaR(x, Ra.ingresos, R.totalIngresos)).join('')}<tr class="cu-estado__total"><td>Total ingresos ${cambio(R.totalIngresos, Ra.totalIngresos)}</td><td class="num">${dinero(R.totalIngresos)}</td><td class="num tenue cu-pct">${R.totalIngresos ? '100 %' : ''}</td><td class="num tenue">${dinero(Ra.totalIngresos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Gastos</td><td></td><td></td><td></td></tr>${R.gastos.map(x => filaR(x, Ra.gastos, R.totalIngresos)).join('')}<tr class="cu-estado__total"><td>Total gastos ${cambio(R.totalGastos, Ra.totalGastos)}</td><td class="num">${dinero(R.totalGastos)}</td><td class="num tenue cu-pct">${pct(R.totalGastos, R.totalIngresos)}</td><td class="num tenue">${dinero(Ra.totalGastos)}</td></tr>
      <tr class="cu-estado__final"><td>${R.utilidad >= 0 ? 'Utilidad' : 'Pérdida'} del periodo</td><td class="num ${R.utilidad < 0 ? 'rojo' : ''}">${dinero(R.utilidad)}</td><td class="num tenue cu-pct">${pct(R.utilidad, R.totalIngresos)}</td><td class="num tenue">${dinero(Ra.utilidad)}</td></tr></tbody></table></section>`;
  const filaB = x => `<tr><td><span class="mono tenue">${x.codigo}</span> ${esc(x.nombre)}</td><td class="num">${dinero(x.monto)}</td></tr>`;
  const balance = `<section class="caja cu-caja"><h3>Balance general al ${esc(fechaLarga(P.hasta))}</h3><table class="cu-estado"><tbody>
      <tr class="cu-estado__grupo"><td>Activos</td><td></td></tr>${B.activos.map(filaB).join('')}<tr class="cu-estado__total"><td>Total activos</td><td class="num">${dinero(B.totalActivos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Pasivos</td><td></td></tr>${B.pasivos.map(filaB).join('')}<tr class="cu-estado__total"><td>Total pasivos</td><td class="num">${dinero(B.totalPasivos)}</td></tr>
      <tr class="cu-estado__grupo"><td>Patrimonio</td><td></td></tr>${B.patrimonio.map(filaB).join('')}<tr><td>Resultado acumulado</td><td class="num">${dinero(B.resultado)}</td></tr><tr class="cu-estado__total"><td>Total patrimonio</td><td class="num">${dinero(B.totalPatrimonio)}</td></tr>
      <tr class="cu-estado__final"><td>Pasivos + patrimonio ${B.cuadra ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : '<span class="pill pill--vencido">No cuadra</span>'}</td><td class="num">${dinero(B.totalPasivos + B.totalPatrimonio)}</td></tr></tbody></table></section>`;
  return cabecera('Estados financieros', 'Salen solos de los asientos. Elige el periodo; se comparan con el periodo anterior.', botonImprimir) + impreso('Estados financieros')
    + `<div class="cu-barra-libros">${tabsE}${selectorPeriodo()}</div><div class="cu-fila">${resultados}${balance}</div>${R.costoVentas && R.totalIngresos ? `<p class="cu-margen">Costo de ventas ${dinero(R.costoVentas)} · utilidad bruta <b>${dinero(R.utilidadBruta)}</b> · margen bruto <b>${R.margenBruto} %</b></p>` : ''}<p class="nota">Las ventas y compras de contado se registran cuando entra o sale el dinero; las de crédito, al facturar (cuentas por cobrar y por pagar). Tu contador puede ajustar con asientos en Libros.</p>`;
};
V.cierre = () => {
  const L = db.listaDeCierre(mes), cerrado = db.mesCerrado(mes);
  const items = L.map(x => `<li class="${x.ok ? 'cu-ok' : 'cu-falta-item'}">${x.ok ? I.check : I.alerta}<span><b>${esc(x.texto)}</b>${x.ok ? '' : `<small>${esc(x.ayuda)}</small>`}</span></li>`).join('');
  const cerrados = db.cierres().slice().sort().reverse().map(m => `<li><b>${esc(nombreMes(m))}</b><button type="button" class="btn btn--mini btn--suave" data-reabrir="${esc(m)}">Reabrir</button></li>`).join('');
  const tabs = `<div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${[['cierre', 'Lista de cierre'], ['conciliaciones', 'Conciliaciones'], ['itbms', 'ITBMS (430)'], ['compras', 'Informe de compras (43)'], ['calendario', 'Calendario'], ['anio', 'Cierre del año']].map(([id, t]) => `<button type="button" role="tab" data-cierre-tab="${id}" aria-selected="${cierreTab === id}">${t}</button>`).join('')}</div></div>`;
  const cab = cabecera('Cierre del mes', 'Concilia, revisa los impuestos y cierra el mes: después ya no se puede cambiar (ni por error).') + tabs;
  if (cierreTab === 'itbms') return cab + panelItbms();
  if (cierreTab === 'compras') return cab + panelCompras();
  if (cierreTab === 'conciliaciones') return cab + panelConciliaciones();
  if (cierreTab === 'calendario') return cab + panelCalendario();
  if (cierreTab === 'anio') return cab + panelAnio();
  return cab + `
    <section class="caja cu-caja"><h3>${esc(nombreMes(mes))} ${cerrado ? '<span class="pill pill--pagado">Cerrado</span>' : ''}</h3><ul class="cu-lista">${items}</ul>
      ${cerrado ? `<button type="button" class="btn btn--suave" data-reabrir="${esc(mes)}">Reabrir ${esc(nombreMes(mes))}</button>` : `<button type="button" class="btn btn--tinta" id="cerrar-mes"${L.every(x => x.ok) ? '' : ' data-incompleto="1"'}>${I.check} Cerrar ${esc(nombreMes(mes))}</button>`}</section>
    ${cerrados ? `<section class="caja cu-caja"><h3>Meses cerrados</h3><ul class="cu-cerrados">${cerrados}</ul></section>` : ''}`;
};
// ------------------------------------------------------------------ saldos iniciales (apertura)
/** sugerido: { mes: 'AAAA-MM' del primer extracto, bancos: { cuenta: saldo } } (desde la conciliación). */
function dialogoApertura(sugerido = null) {
  if (db.apertura()) return aviso('Los saldos iniciales ya se cargaron. Para cambiarlos, anula el asiento «Saldos iniciales» en Libros.', true);
  const [a, m] = (sugerido?.mes ?? hoy().slice(0, 7)).split('-').map(Number), finAnt = new Date(Date.UTC(a, m - 1, 0)).toISOString().slice(0, 10);
  const bancos = db.cuentasBancarias().map(c => `<div class="cu-ap-fila"><span>${esc(c.nombre)}</span><input name="banco:${c.cuenta_contable}" type="number" step="0.01" placeholder="0.00" aria-label="Saldo de ${esc(c.nombre)}"${sugerido?.bancos?.[c.cuenta_contable] !== undefined ? ` value="${sugerido.bancos[c.cuenta_contable]}"` : ''}></div>`).join('');
  const filaDeuda = (tipo) => `<div class="cu-ap-deuda" data-fila="${tipo}"><input name="${tipo}-nombre" placeholder="${tipo === 'cli' ? 'Cliente' : 'Proveedor'}" aria-label="Nombre"><input name="${tipo}-monto" type="number" step="0.01" min="0" placeholder="Monto" aria-label="Monto"><input name="${tipo}-vence" type="date" aria-label="Vence"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const filaActivo = () => `<div class="cu-ap-activo" data-fila="act"><input name="act-nombre" placeholder="Activo (ej.: horno)" aria-label="Activo"><input name="act-fecha" type="date" aria-label="Fecha de compra"><input name="act-costo" type="number" step="0.01" min="0" placeholder="Costo" aria-label="Costo"><input name="act-vida" type="number" min="1" placeholder="Vida (meses)" aria-label="Vida útil en meses"><input name="act-dep" type="number" step="0.01" min="0" placeholder="Ya depreciado" aria-label="Depreciación acumulada"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar">${I.cerrar}</button></div>`;
  const d = dialogo('Saldos iniciales', `<p class="tenue">Lo que el negocio tenía el día antes de empezar con Enlaza Cuentas. Cópialo del último balance o pídeselo a tu contador. Lo que falte para cuadrar va a «Utilidades retenidas».</p>
    ${campo('Fecha de los saldos', `<input name="fecha" type="date" required value="${finAnt}">`)}
    <fieldset class="cu-ap"><legend>Dinero</legend>${bancos}<div class="cu-ap-fila"><span>Caja (efectivo)</span><input name="caja" type="number" step="0.01" min="0" placeholder="0.00"></div><div class="cu-ap-fila"><span>Inventario (mercancía e insumos, al costo)</span><input name="inventario" type="number" step="0.01" min="0" placeholder="0.00"></div>
      ${db.cuentasBancarias().some(c => c.id) ? '' : '<p class="nota">¿Tienes más de una cuenta? Agrégalas primero en Banco.</p>'}</fieldset>
    <fieldset class="cu-ap"><legend>Clientes que te deben</legend><div data-lista="cli">${filaDeuda('cli')}</div><button type="button" class="btn btn--mini btn--suave" data-mas="cli">${I.mas} Otro cliente</button></fieldset>
    <fieldset class="cu-ap"><legend>Facturas que debes a proveedores</legend><div data-lista="prv">${filaDeuda('prv')}</div><button type="button" class="btn btn--mini btn--suave" data-mas="prv">${I.mas} Otro proveedor</button></fieldset>
    <fieldset class="cu-ap"><legend>Activos fijos que ya tenías</legend><div data-lista="act">${filaActivo()}</div><button type="button" class="btn btn--mini btn--suave" data-mas="act">${I.mas} Otro activo</button></fieldset>
    <fieldset class="cu-ap"><legend>Otras cuentas</legend><div class="cu-ap-fila"><span>Préstamos por pagar</span><input name="prestamos" type="number" step="0.01" min="0" placeholder="0.00"></div>
      <div class="cu-ap-fila"><span>ITBMS por pagar (a favor: con signo −)</span><input name="itbms" type="number" step="0.01" placeholder="0.00"></div>
      <div class="cu-ap-fila"><span>Capital aportado</span><input name="capital" type="number" step="0.01" min="0" placeholder="0.00"></div></fieldset>
    <p class="cu-sumas" id="ap-total"></p>`, () => {
    const val = n => $(`[name="${n}"]`, d)?.value ?? '';
    const filas = t => $$(`[data-fila="${t}"]`, d);
    const datos = { fecha: val('fecha'), caja: val('caja'), inventario: val('inventario'), prestamos: val('prestamos'), itbms: val('itbms'), capital: val('capital'),
      bancos: Object.fromEntries(db.cuentasBancarias().map(c => [c.cuenta_contable, val(`banco:${c.cuenta_contable}`)]).filter(([, v]) => v !== '')),
      clientes: filas('cli').map(f => ({ cliente: $('[name=cli-nombre]', f).value, monto: $('[name=cli-monto]', f).value, vence: $('[name=cli-vence]', f).value })),
      proveedores: filas('prv').map(f => ({ proveedor: $('[name=prv-nombre]', f).value, monto: $('[name=prv-monto]', f).value, vence: $('[name=prv-vence]', f).value })),
      activos: filas('act').map(f => ({ nombre: $('[name=act-nombre]', f).value, fecha: $('[name=act-fecha]', f).value, costo: $('[name=act-costo]', f).value, vida_total: $('[name=act-vida]', f).value, depreciado: $('[name=act-dep]', f).value })) };
    const r = db.cargarApertura(datos); if (r.error) return r.error;
    render(); aviso(`Saldos iniciales cargados${r.clientes + r.proveedores ? ` · ${plural(r.clientes + r.proveedores, 'factura pendiente', 'facturas pendientes')}` : ''}${r.activos ? ` · ${plural(r.activos, 'activo', 'activos')}` : ''}`);
  }, 'Cargar saldos');
  d.classList.add('dialogo--ancho', 'cu-apertura');
  const total = () => {
    const v = n => +($(`[name="${n}"]`, d)?.value || 0), suma = (sel) => $$(sel, d).reduce((s, i) => s + (+i.value || 0), 0);
    const activos = db.cuentasBancarias().reduce((s, c) => s + v(`banco:${c.cuenta_contable}`), 0) + v('caja') + v('inventario') + suma('[name=cli-monto]') + suma('[name=act-costo]') - suma('[name=act-dep]') + Math.max(0, -v('itbms'));
    const pasivos = suma('[name=prv-monto]') + v('prestamos') + Math.max(0, v('itbms'));
    const util = Math.round((activos - pasivos - v('capital')) * 100) / 100;
    $('#ap-total', d).innerHTML = `Activos <b>${dinero(activos)}</b> · Pasivos <b>${dinero(pasivos)}</b> · Capital <b>${dinero(v('capital'))}</b> · Utilidades retenidas <b class="${util < 0 ? 'rojo' : ''}">${dinero(util)}</b>`;
  };
  d.addEventListener('input', total); total();
  d.addEventListener('click', e => {
    const mas = e.target.closest('[data-mas]'); if (mas) { const t = mas.dataset.mas; $(`[data-lista="${t}"]`, d).insertAdjacentHTML('beforeend', t === 'act' ? filaActivo() : filaDeuda(t)); }
    const q = e.target.closest('[data-quitar-linea]'); if (q) { q.parentElement.remove(); total(); }
  });
}

// ------------------------------------------------------------------ activos fijos (con depreciación automática)
const VIDAS = [['60', 'Equipo de cocina o maquinaria (5 años)'], ['120', 'Mobiliario (10 años)'], ['36', 'Computadoras (3 años)'], ['60', 'Vehículo (5 años)'], ['240', 'Mejoras al local (20 años)']];
function panelActivos(hasta) {
  const corte = hasta < hoy() ? hasta : hoy(), L = db.activos().map(a => ({ ...a, ...C.valorEnLibros(a, corte) }));
  const tot = k => L.reduce((s, a) => s + a[k], 0);
  const mensual = L.filter(a => !a.baja_el && a.meses < a.vida_meses).reduce((s, a) => s + Math.round((a.costo - a.valor_residual) / a.vida_meses * 100) / 100, 0);
  const filas = L.map(a => `<tr><td><b>${esc(a.nombre)}</b><small>${esc(C.cuenta(a.cuenta_activo).nombre)}${a.gasto_id ? ' · de un gasto registrado' : ''}${a.nota ? ` · ${esc(a.nota)}` : ''}</small></td><td class="tenue">${fechaCorta(a.fecha)}</td>
      <td class="num">${dinero(a.costo)}</td><td class="tenue">${a.vida_meses} meses</td><td class="num">${dinero(a.depreciado)}</td><td class="num"><b>${dinero(a.valor)}</b></td>
      <td>${a.baja_el ? `<span class="pill pill--neutro">De baja desde ${fechaCorta(a.baja_el)}</span>` : a.meses >= a.vida_meses ? '<span class="pill pill--pagado">Depreciado</span>' : `<span class="tenue">${a.meses} de ${a.vida_meses}</span>`}</td>
      <td class="acciones">${a.baja_el ? '' : `<button type="button" class="btn btn--mini btn--suave" data-baja-activo="${esc(a.id)}">Dar de baja</button>`}<button type="button" class="icono-btn" data-anular-activo="${esc(a.id)}" aria-label="Anular" title="Anular">${I.basura}</button></td></tr>`).join('');
  return `<div class="cu-acc">${db.mesCerrado(hoyMes()) ? '' : `<button type="button" class="btn btn--tinta" id="nuevo-activo">${I.mas} Agregar activo</button>`}<span class="tenue">La depreciación (línea recta) se asienta sola al cierre de cada mes, desde el mes siguiente a la compra.${mensual ? ` Este mes: <b>${dinero(mensual)}</b>${corte < hasta ? ` (se asienta el ${fechaCorta(hasta)})` : ''}.` : ''}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Activo</th><th>Compra</th><th class="num">Costo</th><th>Vida útil</th><th class="num">Depreciación acumulada</th><th class="num">Valor en libros</th><th>Meses</th><th></th></tr></thead>
      <tbody>${filas || '<tr><td colspan="8" class="vacio">No hay activos fijos. Agrega el equipo, mobiliario o vehículos del negocio.</td></tr>'}</tbody>
      ${L.length ? `<tfoot><tr><td colspan="2">Total</td><td class="num">${dinero(tot('costo'))}</td><td></td><td class="num">${dinero(tot('depreciado'))}</td><td class="num"><b>${dinero(tot('valor'))}</b></td><td colspan="2"></td></tr></tfoot>` : ''}</table></div>`;
}
function dialogoActivo() {
  const usados = new Set(db.activos().map(a => a.gasto_id).filter(Boolean));
  const gastos = db.gastos().filter(g => g.monto >= 100 && !usados.has(g.id)).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 40);
  const cuentasActivo = db.catalogo().filter(([c, , t]) => /^12/.test(c) && c !== '1202' && t === 'activo');
  const pagos = [...db.cuentasBancarias().map(c => [c.cuenta_contable, `Desde ${c.nombre}`]), ['1101', 'En efectivo (caja)'], ['2101', 'A crédito con el proveedor'], ['2104', 'Con un préstamo'], ['3101', 'Lo aportó el dueño']];
  const d = dialogo('Agregar activo fijo', `${campo('Qué es', '<input name="nombre" required maxlength="80" placeholder="Ej.: Horno de convección">')}
    ${campo('¿Ya lo registraste como gasto?', `<select name="gasto_id"><option value="">No: lo registro aquí</option>${gastos.map(g => `<option value="${esc(g.id)}" data-fecha="${g.fecha}" data-costo="${Math.round((g.monto - (g.itbms || 0)) * 100) / 100}" data-nombre="${esc(g.concepto || g.proveedor)}">${esc(g.proveedor || g.concepto)} · ${fechaCorta(g.fecha)} · ${dinero(g.monto)}</option>`).join('')}</select>`)}
    <div data-pago>${campo('¿Cómo se pagó?', `<select name="pagado_con">${pagos.map(([c, t]) => `<option value="${c}">${esc(t)}</option>`).join('')}</select>`)}</div>
    <div class="cu-dos">${campo('Fecha de compra', `<input name="fecha" type="date" required value="${hoy()}">`)}${campo('Costo (sin ITBMS)', '<input name="costo" type="number" step="0.01" min="0.01" required>')}</div>
    <div class="cu-dos">${campo('Vida útil (meses)', `<input name="vida_meses" type="number" min="1" max="600" required value="60" list="vidas">`)}${campo('Valor residual', '<input name="valor_residual" type="number" step="0.01" min="0" value="0">')}</div>
    <datalist id="vidas">${VIDAS.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</datalist>
    ${campo('Cuenta del activo', `<select name="cuenta_activo">${cuentasActivo.map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('')}</select>`)}
    <p class="nota">Si viene de un gasto, ese gasto pasa a la cuenta del activo (deja de ser gasto del mes) y su ITBMS sigue como crédito fiscal.</p>`, x => {
    const r = db.guardarActivo(x); if (r.error) return r.error; render(); aviso(`Activo agregado: ${r.activo.nombre}`);
  }, 'Agregar');
  d.classList.add('dialogo--medio');
  $('[name=gasto_id]', d).addEventListener('change', e => { const o = e.target.selectedOptions[0]; $('[data-pago]', d).hidden = !!e.target.value; if (o?.dataset.fecha) { $('[name=fecha]', d).value = o.dataset.fecha; $('[name=costo]', d).value = o.dataset.costo; if (!$('[name=nombre]', d).value) $('[name=nombre]', d).value = o.dataset.nombre; } });
}

// ------------------------------------------------------------------ cierre: impuestos (ITBMS 430, compras 43) y conciliaciones
let cierreTab = 'cierre';
function panelItbms() {
  const I = db.itbms430(mes), [a, mm] = mes.split('-').map(Number), vence = new Date(Date.UTC(a, mm, 15)).toISOString().slice(0, 10);
  const fila = (t, v, cls = '') => `<div class="${cls}"><dt>${t}</dt><dd>${v}</dd></div>`;
  return impreso('Declaración de ITBMS (base para el formulario 430)') + `<div class="cu-fila"><section class="caja cu-caja"><h3>Débito fiscal (lo que cobraste)</h3><dl class="cu-dl">
      ${I.porTasa.map(x => fila(`Ventas gravadas al ${x.tasa} % (base)`, `${dinero(x.base)} <small class="tenue">· ITBMS ${dinero(x.itbms)}</small>`)).join('') || fila('Ventas gravadas', dinero(0))}${fila('Ventas exentas o sin ITBMS', dinero(I.ventasExentas))}
      ${I.devolucionesVentas ? fila('− ITBMS de notas de crédito a clientes', dinero(I.devolucionesVentas)) : ''}${fila('ITBMS de tus ventas', `<b>${dinero(I.debito)}</b>`, 'cu-dl__total')}</dl></section>
    <section class="caja cu-caja"><h3>Crédito fiscal (lo que pagaste)</h3><dl class="cu-dl">
      ${fila('Compras gravadas con RUC (sin ITBMS)', dinero(I.comprasGravadas))}${I.devolucionesCompras ? fila('− ITBMS de notas de crédito de proveedores', dinero(I.devolucionesCompras)) : ''}${fila('ITBMS de tus compras', `<b>${dinero(I.credito)}</b>`, 'cu-dl__total')}</dl>
      ${I.facturasSinRuc.length ? `<p class="cu-aviso-mini">${I.alerta || ''}<span>${plural(I.facturasSinRuc.length, 'factura con ITBMS no tiene', 'facturas con ITBMS no tienen')} RUC del proveedor (${dinero(I.creditoSinRuc)} de ITBMS): no cuentan como crédito. <a href="#/gastos">Agrega el RUC</a>.</span></p><p class="nota">En tus libros, el crédito fiscal del mes (cuenta 1104) es ${dinero(I.credito + I.creditoSinRuc)} y en esta declaración ${dinero(I.credito)}: la diferencia, ${dinero(I.creditoSinRuc)}, es el ITBMS de esas facturas sin RUC, que los libros llevan a crédito fiscal hasta que agregues el RUC o tu contador lo pase a gasto.</p>` : ''}</section></div>
    <section class="caja cu-caja cu-itbms-final"><dl class="cu-dl">${fila('ITBMS de ventas', dinero(I.debito))}${fila('− ITBMS de compras', dinero(I.credito))}${fila('− Saldo a favor del mes anterior', dinero(I.saldoAnterior))}${I.retenciones ? fila('− ITBMS que te retuvieron tus clientes', dinero(I.retenciones)) : ''}
      ${I.aPagar ? fila(`Por pagar a la DGI (vence el ${fechaCorta(vence)})`, `<b>${dinero(I.aPagar)}</b>`, 'cu-dl__total') : fila('Saldo a favor para el mes siguiente', `<b class="verde">${dinero(I.saldoSiguiente)}</b>`, 'cu-dl__total')}</dl>
      <p class="nota">Base para el formulario 430 con lo registrado en Enlaza Cuentas. Tu contador lo revisa y lo presenta en la DGI (e-Tax).${(() => { const r = db.pagos().filter(p => p.fecha.startsWith(mes)).reduce((s, p) => s + (p.itbms_retenido || 0), 0); return r ? ` Además, retuviste ${dinero(r)} de ITBMS a proveedores: eso se declara y paga aparte.` : ''; })()}</p>${botonImprimir}</section>`;
}
function panelCompras() {
  const F = db.compras43(mes), faltan = F.filter(f => f.falta), tot = k => F.reduce((s, f) => s + f[k], 0);
  const filas = F.map(f => `<tr class="${f.falta ? 'cu-sin' : ''}"><td>${f.tipo || '—'}</td><td class="mono">${esc(f.ruc) || '<span class="ambar">—</span>'}</td><td class="mono">${esc(f.dv)}</td><td>${esc(f.nombre)}</td><td class="mono">${esc(f.factura) || '<span class="ambar">—</span>'}</td><td class="tenue">${fechaCorta(f.fecha)}</td><td>${f.clase}</td><td class="num">${dinero(f.monto)}</td><td class="num">${dinero(f.itbms)}</td></tr>`).join('');
  return impreso('Informe de compras (base para el formulario 43)') + `<div class="cu-acc"><button type="button" class="btn btn--suave" id="excel-compras">${I.hoja} Excel del informe</button>${botonImprimir}<span class="tenue">${faltan.length ? `<b class="ambar">${plural(faltan.length, 'compra sin RUC o sin número de factura', 'compras sin RUC o sin número de factura')}</b>: complétalas en Gastos.` : F.length ? 'Todas las compras tienen RUC y número de factura.' : ''}</span></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Tipo</th><th>RUC</th><th>DV</th><th>Proveedor</th><th>Factura</th><th>Fecha</th><th>Bien o servicio</th><th class="num">Monto</th><th class="num">ITBMS</th></tr></thead>
      <tbody>${filas || '<tr><td colspan="9" class="vacio">No hay compras este mes.</td></tr>'}</tbody>${F.length ? `<tfoot><tr><td colspan="7">Total · ${plural(F.length, 'compra', 'compras')}</td><td class="num"><b>${dinero(tot('monto'))}</b></td><td class="num"><b>${dinero(tot('itbms'))}</b></td></tr></tfoot>` : ''}</table></div>
    <p class="nota">Tipo: N = persona natural, J = jurídica. Planilla e impuestos no van en este informe.</p>`;
}
let ajustesIsr = { noDeducibles: '', exentos: '' };
function panelAnio() {
  const anio = +mes.slice(0, 4), cerrado = db.ejercicios().includes(anio), A = db.libro();
  const R = C.resultados(A, `${anio}-01-01`, `${anio}-12-31`), meses = Array.from({ length: 12 }, (_, k) => `${anio}-${String(k + 1).padStart(2, '0')}`);
  const conDatos = meses.filter(m => db.mes(m).ventas.length || db.mes(m).gastos.length), abiertos = conDatos.filter(m => !db.mesCerrado(m));
  const I = db.isrDelAnio(anio, ajustesIsr), tipo = db.tipoContribuyente();
  return impreso(`Cierre del año ${anio}`) + `<div class="cu-fila"><section class="caja cu-caja"><h3>Cierre del año ${anio} ${cerrado ? '<span class="pill pill--pagado">Cerrado</span>' : ''}</h3>
      <dl class="cu-dl"><div><dt>Ingresos del año</dt><dd>${dinero(R.totalIngresos)}</dd></div><div><dt>Gastos del año</dt><dd>${dinero(R.totalGastos)}</dd></div><div class="cu-dl__total"><dt>${R.utilidad >= 0 ? 'Utilidad' : 'Pérdida'} del año</dt><dd class="${R.utilidad < 0 ? 'rojo' : ''}">${dinero(R.utilidad)}</dd></div></dl>
      <p class="tenue">Al cerrar el año, los ingresos y gastos del año pasan a «Utilidades retenidas» con un asiento al 31 de diciembre, y el año siguiente empieza en cero. El estado de resultados del año se sigue viendo igual.</p>
      ${cerrado ? `<button type="button" class="btn btn--suave" data-reabrir-anio="${anio}">Reabrir ${anio}</button>`
        : `${abiertos.length ? `<p class="cu-aviso-mini">${I.alerta}<span>Faltan por cerrar: ${abiertos.map(m => esc(nombreMes(m).split(' ')[0])).join(', ')}.</span></p>` : ''}<button type="button" class="btn btn--tinta" data-cerrar-anio="${anio}"${db.mesCerrado(`${anio}-12-01`) ? '' : ' disabled title="Primero cierra diciembre"'}>${I.check} Cerrar ${anio}</button>${db.mesCerrado(`${anio}-12-01`) ? '' : ' <span class="tenue">Primero cierra diciembre.</span>'}`}</section>
    <section class="caja cu-caja"><h3>Impuesto sobre la renta (estimado)</h3>
      <form id="form-isr" class="cu-isr">${campo('Tipo de contribuyente', `<select name="tipo"><option value="juridica"${tipo === 'juridica' ? ' selected' : ''}>Persona jurídica (sociedad)</option><option value="natural"${tipo === 'natural' ? ' selected' : ''}>Persona natural</option></select>`)}
        <div class="cu-dos">${campo('Gastos no deducibles', `<input name="noDeducibles" type="number" step="0.01" min="0" value="${esc(ajustesIsr.noDeducibles)}" placeholder="0.00">`)}${campo('Ingresos exentos', `<input name="exentos" type="number" step="0.01" min="0" value="${esc(ajustesIsr.exentos)}" placeholder="0.00">`)}</div></form>
      <dl class="cu-dl"><div><dt>Utilidad contable</dt><dd>${dinero(I.utilidad)}</dd></div><div><dt>Renta gravable</dt><dd>${dinero(I.renta)}</dd></div><div class="cu-dl__total"><dt>ISR estimado (${I.tasaEfectiva} %)</dt><dd>${dinero(I.isr)}</dd></div></dl>
      <p class="nota">Base para conversar con tu contador: ${tipo === 'juridica' ? '25 % de la renta gravable (no incluye el cálculo alterno de grandes contribuyentes ni créditos).' : 'tabla anual de personas naturales (exento hasta B/.11,000; 15 % hasta 50,000; 25 % sobre lo demás).'}</p></section></div>${botonImprimir}`;
}
function panelCalendario() {
  const P = db.proximos(60), R = db.recordatorios();
  const SUGERENCIAS = [['Declaración jurada de renta', 'anual'], ['Pago de cuotas a la CSS', 'mensual'], ['Renovar el aviso de operación', 'anual'], ['Pago del préstamo', 'mensual']];
  return `<div class="cu-fila"><section class="caja cu-caja"><h3>Próximos 60 días</h3>${P.length ? `<ul class="cu-tareas">${P.map(x => `<li><div class="cu-tarea${x.dias <= 7 ? ' cu-tarea--grave' : ''}"><i>${x.tipo === 'itbms' ? I.factura : I.reloj}</i><span><b>${esc(x.titulo)}</b><small>${esc(fechaLarga(x.fecha))} · ${x.dias === 0 ? 'hoy' : x.dias === 1 ? 'mañana' : `en ${x.dias} días`}${x.nota ? ` · ${esc(x.nota)}` : ''}</small></span></div></li>`).join('')}</ul>` : '<p class="tenue">Nada en los próximos 60 días.</p>'}
      <p class="nota">El ITBMS se agrega solo (vence el 15 de cada mes). Agrega tus otras fechas; confírmalas con tu contador.</p></section>
    <section class="caja cu-caja"><h3>Tus recordatorios</h3>${R.length ? `<ul class="cu-solos">${R.map(r => `<li><span><b>${esc(r.titulo)}</b><small>${r.repetir === 'anual' ? `cada año, el ${r.dia} de ${esc(new Date(Date.UTC(2026, r.mes - 1, 1)).toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' }))}` : `cada mes, el día ${r.dia}`}${r.nota ? ` · ${esc(r.nota)}` : ''}</small></span><button type="button" class="btn btn--mini btn--suave" data-quitar-recordatorio="${esc(r.id)}">Quitar</button></li>`).join('')}</ul>` : ''}
      <form id="form-recordatorio" class="cu-recordatorio">${campo('Qué', '<input name="titulo" required maxlength="120" placeholder="Ej.: Declaración jurada de renta">')}
        <div class="cu-dos">${campo('Se repite', '<select name="repetir"><option value="mensual">Cada mes</option><option value="anual">Cada año</option></select>')}${campo('Día', '<input name="dia" type="number" min="1" max="31" required value="15">')}</div>
        <div data-mes hidden>${campo('Mes', `<select name="mes">${Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}">${new Date(Date.UTC(2026, k, 1)).toLocaleDateString('es-PA', { month: 'long', timeZone: 'UTC' })}</option>`).join('')}</select>`)}</div>
        ${campo('Nota (opcional)', '<input name="nota" maxlength="300">')}<button class="btn btn--tinta">${I.mas} Agregar</button></form>
      <p class="tenue cu-sugs">Ideas: ${SUGERENCIAS.map(([t, r]) => `<button type="button" class="enlace-btn" data-sugerir-recordatorio="${esc(t)}" data-repetir="${r}">${esc(t)}</button>`).join(' · ')}</p></section></div>`;
}
function panelConciliaciones() {
  const fin = finDeMes(mes), A = db.libro(), saldo = c => C.mayor(A, c, '', fin).saldo;
  const filas = [];
  for (const c of db.cuentasBancarias()) {
    const K = db.conciliacionDe(c.cuenta_contable, mes);
    filas.push({ nombre: `Banco · ${c.nombre}`, cuenta: c.cuenta_contable, libros: K.saldoLibros, detalle: K.saldoBanco, detalleTxt: 'Extracto del banco ajustado', dif: K.diferencia, ir: `data-ir-banco="${c.cuenta_contable}"`, nota: K.saldoBanco === null ? 'Falta el saldo del extracto' : K.cuadra ? '' : 'Revisa la conciliación del banco', aj: K.bancoAjustado, lib: K.librosAjustado });
  }
  const cxc = db.porCobrar().reduce((s, x) => s + x.saldo, 0), cxp = db.porPagar().reduce((s, x) => s + x.saldo, 0);
  // la depreciación del mes se asienta al cerrar el mes: se compara hasta hoy si el mes no ha terminado
  const corte = fin < hoy() ? fin : hoy(), act = db.activos().filter(a => a.fecha <= fin), costo = act.reduce((s, a) => s + a.costo, 0), dep = Math.round(act.reduce((s, a) => s + C.valorEnLibros(a, corte).depreciado, 0) * 100) / 100;
  filas.push({ nombre: 'Cuentas por cobrar', cuenta: '1103', libros: saldo('1103'), detalle: cxc, detalleTxt: 'Lo que te deben tus clientes', ir: 'data-ir="#/clientes"' });
  filas.push({ nombre: 'Cuentas por pagar', cuenta: '2101', libros: saldo('2101'), detalle: cxp, detalleTxt: 'Lo que les debes a proveedores', ir: 'data-ir="#/proveedores"' });
  if (db.conteos().length || db.inventarioInicial()) { const ult = db.detalleInventario().filter(x => x.conteo.fecha <= fin).pop(); filas.push({ nombre: 'Inventario', cuenta: '1107', libros: saldo('1107'), detalle: ult ? ult.final : db.inventarioInicial(), detalleTxt: ult ? `Último conteo (${fechaCorta(ult.conteo.fecha)})` : 'Saldos iniciales', ir: 'data-ir="#/gastos"' }); }
  if (db.planillas().length) filas.push({ nombre: 'Prestaciones laborales', cuenta: '2108', libros: saldo('2108'), detalle: Math.round(db.prestacionesActuales().reduce((s, x) => s + x.total, 0) * 100) / 100, detalleTxt: 'Lo que se debe a los empleados (décimo, vacaciones, prima)', ir: 'data-ir="#/planilla"' });
  filas.push({ nombre: 'Mobiliario y equipo', cuenta: '1201', libros: saldo('1201'), detalle: costo, detalleTxt: 'Costo de tus activos fijos', ir: 'data-ir-libro="activos"' });
  filas.push({ nombre: 'Depreciación acumulada', cuenta: '1202', libros: -saldo('1202'), detalle: dep, detalleTxt: 'Depreciación de tus activos fijos', ir: 'data-ir-libro="activos"' });
  for (const f of filas) if (f.dif === undefined) f.dif = Math.round((f.detalle - f.libros) * 100) / 100;
  const ok = filas.filter(f => f.dif === 0).length;
  return impreso(`Conciliaciones al ${fechaLarga(fin)}`) + `<section class="caja cu-caja"><h3>Todo tiene que cuadrar ${ok === filas.length ? `<span class="pill pill--pagado">${I.check} Todo cuadra</span>` : `<span class="pill pill--vencido">${filas.length - ok} por revisar</span>`}</h3>
    <p class="tenue">Cada cuenta de los libros contra su detalle, al ${esc(fechaLarga(fin))}. Si algo no cuadra, falta registrar algo o hay algo de más.</p>
    <table class="cu-estado cu-concs"><thead><tr><th>Cuenta</th><th class="num">En los libros</th><th class="num">Según el detalle</th><th class="num">Diferencia</th><th></th></tr></thead><tbody>
    ${filas.map(f => `<tr><td><b>${esc(f.nombre)}</b> <span class="mono tenue">${esc(f.cuenta)}</span><small>${esc(f.detalleTxt)}</small></td><td class="num">${dinero(f.lib ?? f.libros)}</td><td class="num">${f.detalle === null ? '—' : dinero(f.aj ?? f.detalle)}</td>
      <td class="num">${f.dif === null ? `<span class="ambar">${esc(f.nota)}</span>` : f.dif === 0 ? `<span class="pill pill--pagado">${I.check} Cuadra</span>` : `<b class="rojo">${dinero(f.dif)}</b>`}</td><td><button type="button" class="enlace-btn" ${f.ir}>Ver</button></td></tr>`).join('')}</tbody></table>
    <p class="nota">Los bancos se comparan ya ajustados (con lo que está en tránsito y lo que falta registrar), como en la conciliación bancaria.</p>${botonImprimir}</section>`;
}

/** Categorías de gasto y a qué cuenta va cada una (las de siempre se pueden mandar a otra cuenta; se agregan propias). */
function tablaCategorias() {
  const cuentas = db.catalogo().filter(([c, , t]) => t === 'gasto' || /^12/.test(c));
  const opciones = actual => cuentas.map(([c, n]) => `<option value="${c}"${c === actual ? ' selected' : ''}>${c} · ${esc(n)}</option>`).join('');
  return `<section class="caja cu-caja"><h3>Categorías de gasto</h3><p class="tenue">Cada gasto va a la cuenta de su categoría. Cambia la cuenta de una categoría o agrega las tuyas (por ejemplo, «Uniformes» → 5111).</p>
    <table class="cu-estado cu-cats"><tbody>${db.categorias().map(c => `<tr><td>${esc(c)}</td><td><select data-cat-cuenta="${esc(c)}" aria-label="Cuenta de ${esc(c)}">${opciones(db.cuentaDeCategoria(c))}</select></td></tr>`).join('')}</tbody></table>
    <form id="form-categoria" class="cu-form-regla cu-form-cat">${campo('Nueva categoría', '<input name="nombre" required maxlength="60" placeholder="Ej.: Uniformes">')}${campo('Va a la cuenta', `<select name="cuenta">${opciones('5199')}</select>`)}<button class="btn btn--tinta">${I.mas} Agregar</button></form></section>`;
}

/** Una vista dentro de otra: su título pasa a subtítulo. */
const dentro = html => html.replace('<div class="cab-vista">', '<div class="cab-vista cab-vista--sub">').replace(/<h1>([\s\S]*?)<\/h1>/, '<h2>$1</h2>');
/** Tus datos son tuyos: descárgalos completos cuando quieras. */
/** Claro, oscuro o como el sistema (se guarda en este navegador). */
function panelApariencia() {
  const actual = window.cuadreTema?.actual() ?? 'claro';
  const op = (id, titulo, texto) => `<button type="button" class="cu-tema${actual === id ? ' activo' : ''}" data-tema-opcion="${id}" aria-pressed="${actual === id}">
      <span class="cu-tema__muestra cu-tema__muestra--${id}" aria-hidden="true"><i></i><i></i><i></i></span><b>${titulo}</b><small>${texto}</small></button>`;
  return `<div class="cab-vista"><div><h1>Apariencia</h1><p>Cómo se ve Enlaza Cuentas en este navegador.</p></div></div>
    <section class="caja cu-caja"><h3>Tema</h3><div class="cu-temas" role="group" aria-label="Tema">${op('claro', 'Claro', 'Fondo blanco, como siempre')}${op('oscuro', 'Oscuro', 'Más descanso para la vista de noche')}${op('sistema', 'Como el sistema', 'Sigue a tu teléfono o computadora')}</div>
      <p class="nota">Lo que imprimes o guardas en PDF sale siempre en claro.</p></section>`;
}
const panelDatos = () => `<div class="cab-vista"><div><h1>Tus datos</h1><p>Todo lo que Enlaza Cuentas tiene de tu negocio, para guardarlo o llevarlo a otro sistema cuando quieras.</p></div></div>
  <section class="caja cu-caja"><h3>Descargar todo</h3><p class="tenue">Ventas, gastos, banco, pagos, cobros, clientes, proveedores, asientos, activos, reglas, cierres e historial de cambios.</p>
    <div class="cu-acc-min"><button type="button" class="btn btn--tinta" id="descargar-excel">${I.hoja} Excel (una hoja por tabla)</button><button type="button" class="btn btn--suave" id="descargar-json">${I.factura} Copia completa (JSON)</button></div>
    <p class="nota">El Excel sirve para revisar o llevarle a tu contador. La copia JSON tiene todo, tal cual, para restaurar o migrar.</p></section>
  ${db.rol() === 'dueno' ? `<section class="caja cu-caja"><h3>Resumen semanal por correo</h3><p class="tenue">Cada lunes te llega cómo te fue la semana: ventas, gastos, lo que vence y lo que falta revisar.</p>
    <label class="cu-check"><input type="checkbox" id="resumen-semanal"${db.resumenSemanal() ? ' checked' : ''}> Mandarme el resumen cada lunes</label></section>` : ''}
  <section class="caja cu-caja"><h3>Respaldo</h3><p class="tenue">Enlaza guarda cada noche una copia de toda tu información y conserva las de los últimos 30 días.</p></section>`;
function descargarJson() {
  const blob = new Blob([JSON.stringify(db.copiaCompleta(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `cuadre-${(db.negocio().nombre || 'negocio').replace(/[^\w-]+/g, '-')}-${hoy()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function descargarExcel() {
  const C2 = db.copiaCompleta(), libro = libroEnlaza({ negocio: db.negocio().nombre || '', periodo: 'Todo' });
  const plano = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v !== null && typeof v === 'object' ? JSON.stringify(v) : v]));
  const hojas = [['ventas', 'Ventas'], ['gastos', 'Gastos'], ['banco', 'Banco'], ['pagos', 'Pagos a proveedores'], ['cobranzas', 'Cobros a clientes'], ['asientos', 'Asientos de ajuste'], ['activos', 'Activos fijos'],
    ['cuentas', 'Cuentas bancarias'], ['reglas', 'Reglas del banco'], ['cuentasContables', 'Cuentas propias'], ['bandeja', 'Bandeja'], ['historial', 'Historial de cambios']];
  for (const [k, nombre] of hojas) if (Array.isArray(C2[k]) && C2[k].length) libro.hoja(nombre, C2[k].map(plano), { total: false });
  for (const [k, nombre] of [['proveedores', 'Proveedores'], ['clientes', 'Clientes']]) { const filas = Object.entries(C2[k] ?? {}).map(([clave, x]) => ({ clave, ...x })); if (filas.length) libro.hoja(nombre, filas.map(plano), { total: false }); }
  libro.descargar(`enlaza-cuentas-todo-${hoy()}.xlsx`); aviso('Excel listo');
}
V.ajustes = () => {
  const tabs = db.rol() === 'registra' || db.rol() === 'mira' ? [['seguridad', 'Seguridad'], ['apariencia', 'Apariencia'], ...(db.rol() === 'mira' ? [['datos', 'Descargar']] : [])]
    : [...(db.rol() === 'contador' ? [] : [['plan', 'Tu plan'], ['contador', 'Equipo y contador'], ['conexiones', 'Conexiones']]), ['seguridad', 'Seguridad'], ['apariencia', 'Apariencia'], ['datos', 'Tus datos']];
  if (!tabs.some(([id]) => id === ajustesTab)) ajustesTab = tabs[0][0];
  const panel = { plan: panelPlan, contador: db.permite('equipo') ? V.contador : () => bloqueado('equipo'), conexiones: V.conexiones, seguridad: V.seguridad, apariencia: panelApariencia, datos: panelDatos }[ajustesTab];
  return `<div class="cab-vista"><div><h1>Ajustes</h1><p>Tu contador, las conexiones con tus otros sistemas y la seguridad de tu cuenta.</p></div></div>
    <div class="cu-barra-libros"><div class="seg cu-tabs" role="tablist">${tabs.map(([id, t]) => `<button type="button" role="tab" data-ajustes="${id}" aria-selected="${ajustesTab === id}">${t}</button>`).join('')}</div></div>${dentro(panel())}`;
};
// ------------------------------------------------------------------ el panel del contador: todos sus clientes de un vistazo
let despachoLista = null, despachoCargado = false;
V.despacho = () => {
  const L = despachoLista, mesPasado = moverMes(hoyMes(), -1);
  const atraso = c => { if (!c.ultimo_cierre) return null; let k = 0, m = c.ultimo_cierre; while (m < mesPasado && k < 36) { m = moverMes(m, 1); k++; } return k; };
  const fila = c => { const a = atraso(c), pend = [a ? `${plural(a, 'mes sin cerrar', 'meses sin cerrar')}` : null, c.por_revisar ? `${c.por_revisar} por revisar` : null, c.sin_cuadrar ? `${c.sin_cuadrar} sin cuadrar en el banco` : null, c.por_pagar_vencido ? `${dinero(c.por_pagar_vencido)} vencido a proveedores` : null].filter(Boolean);
    return `<tr><td><b>${esc(c.nombre)}</b>${c.rol === 'dueno' ? ' <small class="tenue">(tuyo)</small>' : ''}</td><td>${c.ultimo_cierre ? esc(nombreMes(c.ultimo_cierre)) : '<span class="ambar">Nunca</span>'}</td>
      <td>${pend.length ? pend.map(p => `<span class="pill pill--aviso">${esc(p)}</span>`).join(' ') : '<span class="pill pill--pagado">Al día</span>'}</td><td class="num">${dinero(c.ventas_mes)}</td><td class="num">${dinero(c.gastos_mes)}</td>
      <td class="tenue">${c.ultimo_registro ? fechaCorta(c.ultimo_registro) : '—'}</td><td class="acciones"><button type="button" class="btn btn--mini btn--suave" data-abrir-negocio="${esc(c.id)}">Abrir</button></td></tr>`; };
  const orden = L ? [...L].sort((x, y) => (atraso(y) ?? 99) + y.por_revisar / 10 - ((atraso(x) ?? 99) + x.por_revisar / 10)) : [];
  return `<div class="cab-vista"><div><h1>Mis clientes</h1><p>Cómo va cada negocio que llevas, sin abrirlo: qué meses faltan por cerrar, qué hay por revisar y qué está sin cuadrar. Primero los que más necesitan tu atención.</p></div></div>
    ${L === null ? `<div class="caja vacio">${despachoCargado ? 'Cargando…' : ''}</div>` : !L.length ? '<div class="caja vacio">Todavía no llevas ningún negocio.</div>'
    : `<div class="kpis kpis--3 cu-kpis-mini"><div class="kpi"><small>Negocios</small><b>${L.length}</b></div><div class="kpi"><small>Con meses sin cerrar</small><b>${L.filter(c => atraso(c) !== 0).length}</b></div><div class="kpi"><small>Documentos por revisar</small><b>${L.reduce((s, c) => s + c.por_revisar, 0)}</b></div></div>
      <div class="caja caja--tabla"><table class="tabla cu-tabla"><thead><tr><th>Negocio</th><th>Último mes cerrado</th><th>Pendiente</th><th class="num">Ventas del mes</th><th class="num">Gastos del mes</th><th>Último registro</th><th></th></tr></thead><tbody>${orden.map(fila).join('')}</tbody></table></div>`}`;
};
V.contador = () => {
  const E = db.equipo(), nombreRol = r => (db.ROLES.find(x => x[0] === (r || 'contador')) ?? db.ROLES[0])[1];
  const inv = E.invitaciones.filter(i => !i.aceptada_el).map(i => `<li><span><b>${esc(i.correo)}</b><small>${esc(nombreRol(i.rol))} · invitado el ${fechaCorta(i.creado)} · todavía no entra</small></span><button type="button" class="btn btn--mini btn--suave" data-quitar-invitacion="${esc(i.id)}">Quitar</button></li>`).join('');
  const con = E.contadores.map(c => `<li><span><b>${esc(c.correo)}</b><small>Desde el ${fechaCorta(c.desde)}</small></span><span class="cu-acc-min"><select data-rol-de="${esc(c.user_id)}" aria-label="Rol de ${esc(c.correo)}">${db.ROLES.map(([r, t]) => `<option value="${r}"${(c.rol || 'contador') === r ? ' selected' : ''}>${t}</option>`).join('')}</select><button type="button" class="btn btn--mini btn--suave" data-quitar-contador="${esc(c.user_id)}">Quitar acceso</button></span></li>`).join('');
  return `<div class="cab-vista"><div><h1>Tu equipo de Enlaza Cuentas</h1><p>Invita a tu contador y a quien te ayuda. Cada uno entra con su correo y ve solo lo que le toca. Nadie de aquí ve tus chats ni tus clientes de Enlaza canales.</p></div></div>
    <section class="caja cu-caja"><h3>Invitar a alguien</h3><form id="form-contador" class="cu-invitar">${campo('Correo', '<input name="correo" type="email" required placeholder="contador@despacho.com">')}${campo('Qué puede hacer', `<select name="rol">${db.ROLES.map(([r, t]) => `<option value="${r}">${t}</option>`).join('')}</select>`)}<button class="btn btn--tinta">Invitar</button></form>
      <ul class="cu-roles">${db.ROLES.map(([, t, d]) => `<li><b>${t}:</b> ${d}</li>`).join('')}</ul>
      <p class="nota">Dile que entre a enlazastudio.com/cuentas con ese correo (con su contraseña o con Google). Un contador puede llevar varios negocios desde la misma cuenta.</p></section>
    ${con ? `<section class="caja cu-caja"><h3>Con acceso</h3><ul class="cu-personas">${con}</ul></section>` : ''}
    ${inv ? `<section class="caja cu-caja"><h3>Invitaciones pendientes</h3><ul class="cu-personas">${inv}</ul></section>` : ''}`;
};
// ------------------------------------------------------------------ anular, historial de cambios y seguridad
/** Anular (no se borra): pide el motivo; queda en el historial con quién y cuándo. */
function anular(tipo, id) {
  const T = { venta: ['la venta', db.anularVenta, 'Venta anulada'], gasto: ['el gasto', db.anularGasto, 'Gasto anulado'], asiento: ['el asiento', db.anularAsiento, 'Asiento anulado'] }[tipo];
  const d = dialogo(`Anular ${T[0]}`, `<p class="tenue">No se borra: queda en el historial, con tu motivo, quién lo anuló y cuándo. Deja de contar en los libros y en el resumen.${tipo !== 'asiento' ? ' Si cuadraba con el banco, ese movimiento queda sin cuadrar.' : ''}</p>
    ${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300" placeholder="Ej.: Factura repetida, se registró dos veces">')}`, x => {
    const r = T[1](id, x.motivo); if (r.error) return r.error; render(); aviso(T[2]);
  }, 'Anular');
  return d;
}
let filtroHist = '', estadoDosPasos = null;
const TABLA_TXT = { productos: 'Producto', conteos: 'Conteo de inventario', empleados: 'Empleado', planillas: 'Planilla', negocios: 'Negocio', ejercicios: 'Año', asientos_recurrentes: 'Asiento que se repite', recordatorios: 'Recordatorio', notas_credito: 'Nota de crédito', categorias_gasto: 'Categoría de gasto', activos_fijos: 'Activo fijo', cuentas_contables: 'Cuenta contable', cobranzas: 'Cobro', clientes: 'Cliente', cuentas_bancarias: 'Cuenta bancaria', reglas_banco: 'Regla del banco', extractos_banco: 'Saldos del extracto', pagos_proveedor: 'Pago', proveedores: 'Proveedor', ventas: 'Venta', gastos: 'Gasto', movimientos_banco: 'Banco', asientos: 'Asiento', cierres: 'Cierre', contadores: 'Contador', invitaciones_contador: 'Invitación', gastos_fijos_ocultos: 'Factura fija' };
const ACCION_TXT = { crear: 'Creó', cambiar: 'Cambió', anular: 'Anuló', borrar: 'Quitó', cerrar: 'Cerró', reabrir: 'Reabrió' };
const CAMPO_TXT = { monto: 'Total', itbms: 'ITBMS', fecha: 'Fecha', proveedor: 'Proveedor', proveedor_ruc: 'RUC', cliente: 'Cliente', cliente_ruc: 'RUC del cliente', concepto: 'Concepto', categoria: 'Categoría', forma: 'Forma de pago', sucursal: 'Sucursal', cuadra_tipo: 'Cuadra con', cuadra_id: 'Registro cuadrado', motivo_anulacion: 'Motivo', anulado_el: 'Anulado', descripcion: 'Descripción', lineas: 'Líneas' };
const OCULTOS = new Set(['id', 'negocio_id', 'creado', 'creado_por', 'anulado_por', 'cuadra_id', 'origen', 'referencia', 'descripcion']);
function valorTxt(k, v) {
  if (k === 'cuadra_tipo') return { venta: 'una venta', cobro: 'un cobro', gasto: 'un gasto', pago: 'un pago a proveedor', otro: 'otro' }[v] || 'sin cuadrar';
  if (v === null || v === undefined || v === '') return '—';
  if (k === 'monto' || k === 'itbms') return dinero(v);
  if (k === 'forma') return FORMA[v] || v;
  if (k === 'anulado_el') return 'sí';
  if (k === 'lineas') return `${v.length} líneas`;
  return String(v);
}
function textoCambio(h) {
  // al cambiar o anular solo vienen los campos que cambiaron: el nombre se toma del registro
  const actual = h.tabla === 'ventas' || h.tabla === 'gastos' || h.tabla === 'asientos' ? [...(h.tabla === 'ventas' ? db.ventas() : h.tabla === 'gastos' ? db.gastos() : db.asientosManuales()), ...db.anulados()].find(x => x.id === h.registro) : null;
  const r = { ...(actual ?? {}), ...(h.antes ?? {}), ...(h.despues ?? {}) };
  const de = h.tabla === 'ventas' ? (r.cliente || r.concepto || 'venta') : h.tabla === 'gastos' ? (r.proveedor || r.concepto || 'gasto') : h.tabla === 'movimientos_banco' ? (r.movimientos ? plural(r.movimientos, 'movimiento del extracto', 'movimientos del extracto') : r.descripcion || 'movimiento')
    : h.tabla === 'productos' ? (r.nombre || (r.productos ? plural(r.productos, 'producto', 'productos') : '')) : h.tabla === 'conteos' ? (r.fecha ? `al ${r.fecha}` : '')
    : h.tabla === 'empleados' ? (r.nombre || '') : h.tabla === 'planillas' ? (r.periodo ? db.nombrePlanilla(r) : '') : h.tabla === 'negocios' ? 'tasas de la planilla'
    : h.tabla === 'ejercicios' ? `${r.anio || h.registro}` : h.tabla === 'asientos_recurrentes' || h.tabla === 'recordatorios' ? (r.descripcion || r.titulo || '')
    : h.tabla === 'notas_credito' ? `${r.nombre || ''}${r.monto !== undefined ? ` · ${dinero(r.monto)}` : ''}${r.motivo ? ` · ${r.motivo}` : ''}` : h.tabla === 'categorias_gasto' ? `${r.nombre || h.registro} → ${r.cuenta || ''}`
    : h.tabla === 'activos_fijos' ? (r.nombre || '') : h.tabla === 'cuentas_contables' ? `${r.codigo || h.registro} ${r.nombre || ''}`
    : h.tabla === 'cobranzas' ? `de ${r.cliente || 'cliente'}${r.monto !== undefined ? ` · ${dinero(r.monto)}` : ''}` : h.tabla === 'clientes' ? (r.nombre || h.registro) : h.tabla === 'reglas_banco' ? `«${r.contiene || ''}»` : h.tabla === 'cuentas_bancarias' ? (r.nombre || '')
    : h.tabla === 'pagos_proveedor' ? `a ${r.proveedor || 'proveedor'}${r.monto !== undefined ? ` · ${dinero(r.monto)}` : ''}` : h.tabla === 'proveedores' ? (r.nombre || h.registro)
    : h.tabla === 'asientos' ? (r.descripcion || 'asiento de ajuste') : h.tabla === 'cierres' ? nombreMes(h.registro) : h.tabla === 'gastos_fijos_ocultos' ? `${r.proveedor || 'factura fija'} (ya no se espera)` : (r.correo || '');
  const monto = (h.tabla === 'ventas' || h.tabla === 'gastos') && r.monto !== undefined && h.accion !== 'cambiar' ? ` · ${dinero(r.monto)}` : '';
  return `${de}${monto}`;
}
function detalleCambio(h) {
  if (h.accion === 'cambiar' && h.antes && h.despues) return Object.keys(h.despues).filter(k => !OCULTOS.has(k) || k === 'descripcion' && h.tabla !== 'movimientos_banco').map(k => `<span><b>${esc(CAMPO_TXT[k] || k)}:</b> ${esc(valorTxt(k, h.antes[k]))} → ${esc(valorTxt(k, h.despues[k]))}</span>`).join('');
  if (h.accion === 'anular') return `<span><b>Motivo:</b> ${esc(h.despues?.motivo_anulacion || '')}</span>`;
  return '';
}
V.historial = () => {
  if (db.enModoReal() && !V.historial.cargando && !V.historial.listo) { V.historial.cargando = true; db.cargarHistorial().then(() => { V.historial.listo = true; V.historial.cargando = false; if (rutaActual() === 'libros' && libroTab === 'historial') render(); }); }
  const H = db.historial().filter(h => !filtroHist || h.tabla === filtroHist), A = db.anulados();
  const filtros = [['', 'Todo'], ['ventas', 'Ventas'], ['gastos', 'Gastos'], ['movimientos_banco', 'Banco'], ['pagos_proveedor', 'Pagos'], ['cobranzas', 'Cobros'], ['asientos', 'Asientos'], ['cierres', 'Cierres']].map(([id, t]) => `<button type="button" data-filtro-hist="${id}" aria-pressed="${filtroHist === id}">${t}</button>`).join('');
  const quien = h => h.correo ? esc(h.correo) : '<span class="cu-auto">Enlaza Cuentas (automático)</span>';
  const filas = H.map(h => `<tr><td class="tenue cu-h-cuando">${esc(new Date(h.cuando).toLocaleString('es-PA', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }))}</td><td>${quien(h)}</td>
      <td><span class="cu-h-acc cu-h-acc--${h.accion}">${ACCION_TXT[h.accion] || h.accion}</span> <span class="tenue">${esc(TABLA_TXT[h.tabla] || h.tabla)}</span> · ${esc(textoCambio(h))}${detalleCambio(h) ? `<div class="cu-h-det">${detalleCambio(h)}</div>` : ''}</td></tr>`).join('');
  const anul = A.map(x => `<li><span><b>${esc(x.tipo === 'venta' ? x.cliente || x.concepto || 'Venta' : x.tipo === 'gasto' ? x.proveedor || x.concepto || 'Gasto' : x.descripcion || 'Asiento')}</b>${x.monto !== undefined ? ` ${dinero(x.monto)}` : ''} <small>${esc(x.tipo)} del ${fechaCorta(x.fecha)} · anulado el ${fechaCorta(String(x.anulado_el).slice(0, 10))} · ${esc(x.motivo_anulacion || '')}</small></span></li>`).join('');
  return `<div class="cab-vista"><div><h1>Historial de cambios</h1><p>Todo lo que se crea, cambia o anula queda aquí: quién, cuándo y cómo estaba antes. Nadie lo puede borrar, ni el dueño ni el contador.</p></div></div>
    <div class="cu-barra-libros"><div class="seg cu-periodo" role="group" aria-label="Qué ver">${filtros}</div></div>
    <div class="caja caja--tabla"><table class="tabla cu-tabla cu-hist"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué</th></tr></thead><tbody>${filas || `<tr><td colspan="3" class="vacio">${V.historial.cargando ? 'Cargando…' : 'Todavía no hay cambios.'}</td></tr>`}</tbody></table></div>
    ${anul ? `<section class="caja cu-caja"><h3>Anulados</h3><ul class="cu-solos">${anul}</ul></section>` : ''}`;
};
V.seguridad = () => {
  if (db.enModoReal() && estadoDosPasos === null) { estadoDosPasos = 'cargando'; db.dosPasos().then(f => { estadoDosPasos = f; if (rutaActual() === 'ajustes') render(); }); }
  const F = Array.isArray(estadoDosPasos) ? estadoDosPasos : [];
  const dos = !db.enModoReal() ? `<p class="tenue">Con tu cuenta puedes activarla. En la demostración no.</p>`
    : estadoDosPasos === 'cargando' ? '<p class="tenue">Revisando…</p>'
    : F.length ? `<p class="cu-al-dia">${I.check}<span><b>Activada.</b> Al entrar, además de tu contraseña o Google, te pedimos el código de tu app.</span></p><ul class="cu-personas">${F.map(f => `<li><span><b>App de códigos</b><small>Activada el ${fechaCorta(String(f.created_at).slice(0, 10))}</small></span><button type="button" class="btn btn--mini btn--suave" data-quitar-dos-pasos="${esc(f.id)}">Quitar</button></li>`).join('')}</ul>`
    : `<p>Aunque alguien consiga tu contraseña, sin el código de tu celular no entra. Usa una app gratis como Google Authenticator o Microsoft Authenticator.</p><button type="button" class="btn btn--tinta" data-activar-dos-pasos>${I.escudo} Activar</button>`;
  return `<div class="cab-vista"><div><h1>Seguridad</h1><p>Aquí está el dinero de tu negocio. Así lo cuidamos.</p></div></div>
    <section class="caja cu-caja"><h3>Verificación en dos pasos ${F.length ? '<span class="pill pill--pagado">Activada</span>' : db.enModoReal() && estadoDosPasos !== 'cargando' ? '<span class="pill pill--aviso">Recomendada</span>' : ''}</h3>${dos}</section>
    <section class="caja cu-caja"><h3>Cómo se cuidan tus datos</h3><ul class="cu-lista">
      <li class="cu-ok">${I.check}<span><b>Cada negocio ve solo lo suyo.</b><small>Lo revisa la base de datos en cada consulta, no solo la pantalla.</small></span></li>
      <li class="cu-ok">${I.check}<span><b>Solo tú y tu contador.</b><small>Las personas de tu equipo en Enlaza canales (quienes atienden los chats) no ven tu contabilidad.</small></span></li>
      <li class="cu-ok">${I.check}<span><b>Nada se borra a escondidas.</b><small>Las ventas, gastos y asientos se anulan con un motivo, y todo queda en el historial de cambios, que nadie puede borrar.</small></span></li>
      <li class="cu-ok">${I.check}<span><b>Un mes cerrado no se cambia.</b><small>Ni por error: la base lo bloquea hasta que se reabra, y la reapertura queda anotada.</small></span></li>
      <li class="cu-ok">${I.check}<span><b>Tus facturas, en privado.</b><small>Los archivos se abren con enlaces que vencen a los 10 minutos y no se pueden borrar.</small></span></li>
      <li class="cu-ok">${I.check}<span><b>La sesión se cierra sola.</b><small>Después de 30 minutos sin usar Enlaza Cuentas, hay que volver a entrar.</small></span></li></ul></section>`;
};
async function activarDosPasos() {
  const r = await db.empezarDosPasos(); if (r.error) return aviso(r.error, true);
  const qr = String(r.qr).startsWith('data:') ? r.qr : `data:image/svg+xml;utf-8,${encodeURIComponent(r.qr)}`;
  const d = dialogo('Activar la verificación en dos pasos', `<ol class="cu-guia__pasos">
      <li>Abre tu app de códigos (Google Authenticator, Microsoft Authenticator…) y escanea este código:<div class="cu-qr"><img src="${esc(qr)}" alt="Código QR para la app" width="180" height="180"></div><small class="tenue">¿No puedes escanear? Escribe esta clave en la app: <code class="cu-guia__dir">${esc(r.secreto)}</code></small></li>
      <li>Escribe el código de 6 números que muestra la app:</li></ol>
    ${campo('Código de la app', '<input name="codigo" inputmode="numeric" autocomplete="one-time-code" required maxlength="7" pattern="[0-9 ]*">')}`, x => {
    db.confirmarDosPasos(r.id, x.codigo).then(e => { if (e) return aviso(e, true); estadoDosPasos = null; render(); aviso('Listo: tu cuenta tiene verificación en dos pasos'); });
  }, 'Activar');
  d.classList.add('dialogo--medio');
}

/** Las plantillas de asientos que se repiten cada mes: verlas, crear y detener. */
function dialogoRecurrentes() {
  const L = db.recurrentes();
  const filas = L.map(r => `<li><span><b>${esc(r.descripcion)}</b><small>${r.lineas.map(l => `${l.cuenta} ${l.debe ? `debe ${dinero(l.debe)}` : `haber ${dinero(l.haber)}`}`).join(' · ')} · el día ${r.dia} · desde ${esc(nombreMes(r.desde))}${r.hasta ? ` · detenida (último: ${esc(nombreMes(r.hasta))})` : ''}</small></span>${r.hasta ? '<span class="pill pill--neutro">Detenida</span>' : `<button type="button" class="btn btn--mini btn--suave" data-detener="${esc(r.id)}">Detener</button>`}</li>`).join('');
  const d = document.createElement('dialog'); d.className = 'dialogo dialogo--medio cu-guia';
  d.innerHTML = `<header><h3>Asientos que se repiten</h3><button type="button" class="icono-btn" data-cerrar aria-label="Cerrar">${I.cerrar}</button></header>
    <div class="dialogo__campos"><p class="tenue">Provisiones y amortizaciones que el contador asienta cada mes: se generan solas el día elegido y se ven en el libro diario.</p>${filas ? `<ul class="cu-solos">${filas}</ul>` : '<p class="tenue">Todavía no hay plantillas.</p>'}</div>
    <footer><button type="button" class="btn btn--tinta" data-nueva-plantilla>${I.mas} Nueva plantilla</button></footer>`;
  document.body.append(d); d.showModal();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cerrar !== undefined) d.close();
    if (b.dataset.nuevaPlantilla !== undefined) { d.close(); dialogoAsiento(true); }
    if (b.dataset.detener) { const r = db.detenerRecurrente(b.dataset.detener); d.close(); render(); aviso(r.error || 'Plantilla detenida', !!r.error); } });
}

/** Asiento de ajuste: líneas con cuenta, debe y haber; se puede guardar solo si cuadra. */
function dialogoAsiento(recurrente = false) {
  const primerAbierto = (() => { const c = db.cierres().slice().sort().pop(); if (!c) return hoyMes(); const [a, m] = c.split('-').map(Number); const x = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7); return x > hoyMes() ? x : hoyMes(); })();
  const opciones = db.catalogo().map(([c, n]) => `<option value="${c}">${c} · ${esc(n)}</option>`).join('');
  const linea = () => `<div class="cu-linea"><select name="cuenta" aria-label="Cuenta">${opciones}</select><input name="debe" type="number" step="0.01" min="0" placeholder="Debe" aria-label="Debe"><input name="haber" type="number" step="0.01" min="0" placeholder="Haber" aria-label="Haber"><button type="button" class="icono-btn" data-quitar-linea aria-label="Quitar línea">${I.cerrar}</button></div>`;
  const d = dialogo(recurrente ? 'Asiento que se repite cada mes' : 'Asiento de ajuste', `${recurrente ? `<div class="cu-dos">${campo('Desde el mes', `<input name="desde" type="month" required value="${primerAbierto}" min="${primerAbierto}">`)}${campo('Día del mes', '<input name="dia" type="number" min="1" max="28" value="28" required>')}</div><p class="nota">Se asienta solo cada mes en ese día, hasta que lo detengas. Ej.: provisión del décimo tercer mes, de vacaciones, amortización de un seguro pagado por adelantado.</p>` : campo('Fecha', `<input name="fecha" type="date" required value="${esc(mes === hoyMes() ? hoy() : finDeMes(mes))}">`)}${campo('Descripción', '<input name="descripcion" maxlength="200" required placeholder="Ej.: Depreciación de diciembre">')}
    <div class="cu-lineas-ed" id="lineas">${linea()}${linea()}</div><button type="button" class="btn btn--mini btn--suave" id="mas-linea">${I.mas} Otra línea</button><p class="cu-sumas" id="sumas"></p>`, () => {
    const lineas = $$('.cu-linea', d).map(f => ({ cuenta: $('[name=cuenta]', f).value, debe: +$('[name=debe]', f).value || 0, haber: +$('[name=haber]', f).value || 0 }));
    const v = C.asientoValido(lineas); if (!v.ok) return v.error;
    if (recurrente) { const r = db.guardarRecurrente({ descripcion: $('[name=descripcion]', d).value, lineas, dia: $('[name=dia]', d).value, desde: $('[name=desde]', d).value }); if (r.error) return r.error; render(); return aviso('Plantilla guardada: se asienta sola cada mes'); }
    const r = db.agregarAsiento({ fecha: $('[name=fecha]', d).value, descripcion: $('[name=descripcion]', d).value, lineas });
    if (r.error) return r.error;
    mes = r.asiento.fecha.slice(0, 7); render(); aviso('Asiento guardado');
  }, recurrente ? 'Guardar plantilla' : 'Guardar asiento');
  d.classList.add('dialogo--medio');
  const sumas = () => { const L = $$('.cu-linea', d).map(f => ({ debe: +$('[name=debe]', f).value || 0, haber: +$('[name=haber]', f).value || 0 })); const v = C.asientoValido(L.map(x => ({ ...x, cuenta: '0' }))); $('#sumas', d).innerHTML = `Debe <b>${dinero(v.debe)}</b> · Haber <b>${dinero(v.haber)}</b> ${v.ok ? '<span class="pill pill--pagado">Cuadra</span>' : ''}`; };
  d.addEventListener('input', sumas); sumas();
  $('#mas-linea', d).addEventListener('click', () => { $('#lineas', d).insertAdjacentHTML('beforeend', linea()); });
  d.addEventListener('click', e => { const b = e.target.closest('[data-quitar-linea]'); if (b && $$('.cu-linea', d).length > 2) { b.closest('.cu-linea').remove(); sumas(); } });
}
async function exportarCompras() {
  let XLSX; try { XLSX = await import(SHEETJS); } catch (_) { return aviso('No se pudo preparar el Excel.', true); }
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(db.compras43(mes).map(f => ({ 'Tipo de persona': f.tipo, RUC: f.ruc, DV: f.dv, 'Nombre o razón social': f.nombre, 'N.º de factura': f.factura, Fecha: f.fecha, Concepto: f.concepto, 'Bien o servicio': f.clase, Monto: f.monto, ITBMS: f.itbms, Total: f.total, Falta: f.falta }))), 'Compras');
  XLSX.writeFile(libro, `informe-compras-${mes}.xlsx`);
}
async function exportarLibros() {
  const A = db.libro(), { desde, hasta, texto } = elPeriodo(), libro = libroEnlaza({ negocio: db.negocio().nombre || '', periodo: texto });
  const hoja = (filas, nombre, op) => libro.hoja(nombre, filas, op);
  hoja(A.filter(a => a.fecha >= desde && a.fecha <= hasta).flatMap(a => a.lineas.map(l => ({ 'N.º': a.numero, Fecha: a.fecha, Asiento: a.descripcion, Origen: a.origen, Cuenta: l.cuenta, Nombre: C.cuenta(l.cuenta).nombre, Debe: l.debe, Haber: l.haber }))), 'Diario');
  hoja(C.comprobacion(A, desde, hasta).filas.map(f => ({ Cuenta: f.codigo, Nombre: f.nombre, Debe: f.debe, Haber: f.haber, 'Saldo deudor': f.deudor, 'Saldo acreedor': f.acreedor })), 'Comprobación');
  const R = C.resultados(A, desde, hasta);
  hoja([...R.ingresos.map(x => ({ Grupo: 'Ingresos', Cuenta: x.codigo, Nombre: x.nombre, Monto: x.monto })), ...R.gastos.map(x => ({ Grupo: 'Gastos', Cuenta: x.codigo, Nombre: x.nombre, Monto: x.monto })), { Grupo: 'Resultado', Nombre: R.utilidad >= 0 ? 'Utilidad' : 'Pérdida', Monto: R.utilidad }], 'Resultados', { total: false });
  hoja(db.gastos().filter(g => g.fecha >= desde && g.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha)).map(g => ({ Fecha: g.fecha, Proveedor: g.proveedor, RUC: g.proveedor_ruc || '', Concepto: g.concepto, ITBMS: g.itbms, Total: g.monto })), 'Compras (RUC)');
  libro.descargar(`enlaza-cuentas-libros-${periodoTipo === 'mes' ? mes : periodoTipo === 'trimestre' ? elPeriodo().corto.replace(' ', '-') : mes.slice(0, 4) + '-acumulado'}.xlsx`);
  aviso(`Excel listo: ${texto}`);
}

// ------------------------------------------------------------------ formularios
const hoy = () => db.hoyPanama();
const camposVenta = (v = {}) => campo('Fecha', `<input name="fecha" type="date" required value="${esc(v.fecha || hoy())}">`)
  + campo('Cliente (opcional)', `<input name="cliente" maxlength="80" value="${esc(v.cliente || '')}">`)
  + `<div class="cu-dos">${campo('RUC del cliente (opcional)', `<input name="cliente_ruc" maxlength="40" value="${esc(v.cliente_ruc || '')}" placeholder="Ej.: 8-123-4567">`)}${campo('N.º de factura (opcional)', `<input name="numero_factura" maxlength="40" value="${esc(v.numero_factura || '')}">`)}</div>`
  + campo('Qué se vendió', `<input name="concepto" maxlength="160" value="${esc(v.concepto || '')}" placeholder="Ej.: Venta del día">`)
  + campo('Sucursal (opcional)', `<input name="sucursal" maxlength="60" value="${esc(v.sucursal || '')}">`)
  + campo('Total cobrado (con ITBMS)', `<input name="monto" type="number" step="0.01" min="0.01" required value="${v.monto ?? ''}">`)
  + `<div class="cu-dos">${campo('Tasa de ITBMS', `<select name="tasa_itbms" aria-label="Tasa de ITBMS">${[[7, '7 %'], [10, '10 % (licores, hospedaje)'], [15, '15 % (tabaco)'], [0, 'Exento']].map(([t, n]) => `<option value="${t}"${t === (v.tasa_itbms ?? 7) ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${campo('ITBMS', `<input name="itbms" type="number" step="0.01" min="0" value="${v.itbms ?? ''}" placeholder="${db.cobraItbms() ? 'Se calcula solo si lo dejas vacío' : '0.00'}">`)}</div>`
  + campo('Cómo te pagaron', `<select name="forma">${db.FORMAS_VENTA.map(([f, t]) => `<option value="${f}"${f === (v.forma || 'efectivo') ? ' selected' : ''}>${t}</option>`).join('')}</select>`)
  + `<div data-vence${v.forma === 'credito' ? '' : ' hidden'}>${campo('Vence (fecha en que te paga)', `<input name="vence" type="date" value="${esc(v.vence || '')}">`)}<small class="tenue">Si lo dejas vacío, se usan los días de crédito del cliente (o 30).</small></div>`;
const camposGasto = (g = {}) => campo('Fecha', `<input name="fecha" type="date" required value="${esc(g.fecha || hoy())}">`)
  + campo('Proveedor', `<input name="proveedor" maxlength="80" value="${esc(g.proveedor || '')}" placeholder="Ej.: Super 99">`)
  + `<div class="cu-dos">${campo('RUC del proveedor (con DV)', `<input name="proveedor_ruc" maxlength="40" value="${esc(g.proveedor_ruc || '')}" placeholder="Ej.: 155612345-2-2016 DV 12">`)}${campo('N.º de factura', `<input name="numero_factura" maxlength="40" value="${esc(g.numero_factura || '')}" placeholder="Lo pide el informe de compras">`)}</div>`
  + campo('Qué se compró', `<input name="concepto" maxlength="160" value="${esc(g.concepto || '')}">`)
  + campo('Categoría', `<select name="categoria">${db.categorias().map(c => `<option${c === (g.categoria || 'Otros') ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>`)
  + campo('Total pagado (con ITBMS)', `<input name="monto" type="number" step="0.01" min="0.01" required value="${g.monto ?? ''}">`)
  + `<div class="cu-dos">${campo('Tasa de ITBMS', `<select name="tasa_itbms" aria-label="Tasa de ITBMS">${[[7, '7 %'], [10, '10 % (licores, hospedaje)'], [15, '15 % (tabaco)'], [0, 'Exento']].map(([t, n]) => `<option value="${t}"${t === (g.tasa_itbms ?? 7) ? ' selected' : ''}>${n}</option>`).join('')}</select>`)}${campo('ITBMS de la factura', `<input name="itbms" type="number" step="0.01" min="0" value="${g.itbms ?? ''}">`)}</div>`
  + campo('Cómo se pagó', `<select name="forma">${db.FORMAS_GASTO.map(([f, t]) => `<option value="${f}"${f === (g.forma || 'transferencia') ? ' selected' : ''}>${t}</option>`).join('')}</select>`)
  + `<div data-vence${g.forma === 'credito' ? '' : ' hidden'}>${campo('Vence (fecha para pagarla)', `<input name="vence" type="date" value="${esc(g.vence || '')}">`)}<small class="tenue">Si lo dejas vacío, se usan los días de crédito del proveedor (o 30).</small></div>`;
const validar = d => !(+d.monto > 0) ? 'Escribe el total.' : +d.itbms > +d.monto ? 'El ITBMS no puede ser mayor que el total.' : null;
const conItbms = d => { const t = d.tasa_itbms === undefined ? 7 : +d.tasa_itbms; return { ...d, itbms: d.itbms === '' && db.cobraItbms() ? +d.monto * t / (100 + t) : t === 0 ? 0 : d.itbms }; };

// ------------------------------------------------------------------ leer archivos
// Tablas (Excel, CSV, JSON): vista previa con columnas, como el asistente de Excel; nada entra sin verlo.
// Fotos, PDF y Word de gastos o del banco: los lee la IA y se muestran para marcar antes de agregar.
function guardarImportados(tipo, filas, notas = []) {
  const ultimo = filas.map(f => f.fecha).filter(Boolean).sort().pop(); if (ultimo) mes = ultimo.slice(0, 7);
  const cola = notas.length ? ' ' + notas.join(' ') : '';
  if (tipo === 'banco') {
    const { nuevos, repetidos } = db.agregarMovimientos(filas, cuentaActual().id ?? null), cuadrados = db.cuadrarSolos();
    render(); return aviso(`${plural(nuevos, 'movimiento agregado', 'movimientos agregados')}${repetidos ? ` (${repetidos} ya estaban)` : ''} · ${cuadrados} cuadraron solos.${cola}`);
  }
  if (tipo === 'ventas') {
    const ya = new Set(db.ventas().filter(v => v.origen === 'archivo' && v.referencia).map(v => v.referencia));
    const sin = filas.filter(v => !v.referencia || !ya.has(v.referencia)), repetidas = filas.length - sin.length;
    const nuevas = db.agregarVentas(sin, 'archivo'), cuadrados = db.cuadrarSolos();
    render(); return aviso(`${plural(nuevas.length, 'venta importada', 'ventas importadas')}${repetidas ? ` (${repetidas} ya estaban)` : ''}${cuadrados ? ` · ${cuadrados} cuadraron con el banco` : ''}.${cola}`);
  }
  const nuevos = db.agregarGastos(filas, { evitarRepetidos: true }), cuadrados = db.cuadrarSolos();
  render(); aviso(`${plural(nuevos.length, 'gasto agregado', 'gastos agregados')}${nuevos.repetidos ? ` (${nuevos.repetidos} ya ${nuevos.repetidos === 1 ? 'estaba' : 'estaban'})` : ''}${cuadrados ? ` · ${cuadrados} cuadraron con el banco` : ''}.${cola}`);
}
async function procesar(tipo, lista) {
  let archivos = [...lista]; const notas = [], filas = [], tablas = [];
  if (archivos.length > MAX_ARCHIVOS) { notas.push(`Se leyeron los primeros ${MAX_ARCHIVOS} archivos.`); archivos = archivos.slice(0, MAX_ARCHIVOS); }
  try {
    for (const [k, archivo] of archivos.entries()) {
      leyendo = `«${archivo.name.slice(0, 34)}»${archivos.length > 1 ? ` (${k + 1} de ${archivos.length})` : ''}`; render();
      let leido; try { leido = await leerArchivoBot(archivo); } catch (e) { notas.push(e.message); continue; }
      if (leido.tipo === 'tabla') { tablas.push(leido); continue; }
      if (tipo === 'ventas') { notas.push(`«${leido.nombre}»: para importar ventas sube un Excel, CSV o JSON.`); continue; }
      try {
        const r = await db.leerConIA(tipo, leido);
        if (r.demo) notas.push(`«${leido.nombre}»: en la demostración solo se leen tablas (Excel, CSV, JSON); con tu cuenta la IA lee fotos, PDF y Word.`);
        else if (r.error) notas.push(`«${leido.nombre}»: ${r.error}`);
        else filas.push(...(tipo === 'gastos' ? r.gastos : r.movimientos));
      } catch (e) { console.error('[cuadre]', e); notas.push(`«${leido.nombre}»: no se pudo leer.`); }
    }
  } finally { leyendo = ''; render(); }
  // cada tabla, con su vista previa; lo aceptado entra directo (ya se revisó fila por fila)
  const deTablas = [];
  for (const t of tablas) { const r = await abrirImportador(tipo, t, { esc, dinero, categorias: db.categorias() }); if (r?.length) deTablas.push(...r); }
  if (deTablas.length && !filas.length) return guardarImportados(tipo, deTablas, notas);
  if (deTablas.length) guardarImportados(tipo, deTablas);
  if (!filas.length) return tablas.length ? (notas.length && aviso(notas.join(' '), true)) : aviso(notas.join(' ') || 'No encontramos nada que agregar.', true);
  if (tipo === 'banco') return guardarImportados('banco', filas, notas);
  const items = filas.map((g, n) => `<label class="lectura4__item"><input type="checkbox" name="g${n}" value="1" checked><span><b>${esc(g.proveedor || g.concepto)}</b> <em>${dinero(g.monto)}</em><small>${g.fecha ? esc(g.fecha) : '<b class="ambar">Sin fecha: se pone hoy</b>'} · ${esc(g.categoria || 'Otros')}${g.itbms ? ` · ITBMS ${dinero(g.itbms)}` : ''}</small></span></label>`).join('');
  dialogo(`Encontramos ${plural(filas.length, 'gasto', 'gastos')}`, `${notas.length ? `<p class="nota">${esc(notas.join(' '))}</p>` : ''}<p class="tenue">Desmarca lo que no quieras. Después puedes editar cada uno.</p><div class="lectura4">${items}</div>`, datos => {
    const elegidos = filas.filter((_, n) => datos[`g${n}`]); if (!elegidos.length) return 'Marca al menos uno.';
    guardarImportados('gastos', elegidos);
  }, 'Agregar gastos');
}
async function exportar() {
  const R = db.mes(mes), libro = libroEnlaza({ negocio: db.negocio().nombre || '', periodo: nombreMes(mes) });
  const hoja = (filas, nombre, op) => libro.hoja(nombre, filas, op);
  hoja([['Entró', R.entro], ['Salió', R.salio], ['Queda', R.queda], ['ITBMS cobrado', R.itbmsCobrado], ['ITBMS pagado', R.itbmsPagado], ['ITBMS neto (aprox.)', R.itbmsNeto], ...R.porCategoria.map(x => [`Gastos · ${x.nombre}`, x.monto])].map(([Concepto, Monto]) => ({ Concepto, Monto })), 'Resumen', { total: false });
  hoja(R.ventas.map(v => ({ Fecha: v.fecha, Cliente: v.cliente, Concepto: v.concepto, Sucursal: v.sucursal, 'De dónde': v.origen, Referencia: v.referencia, 'Forma de pago': FORMA[v.forma] || 'Otro', ITBMS: v.itbms, Total: v.monto })), 'Ventas');
  hoja(R.gastos.map(g => ({ Fecha: g.fecha, Proveedor: g.proveedor, Concepto: g.concepto, Categoría: g.categoria, 'Forma de pago': FORMA[g.forma] || 'Otro', ITBMS: g.itbms, Total: g.monto })), 'Gastos');
  hoja(R.banco.map(m => ({ Fecha: m.fecha, Movimiento: m.descripcion, Referencia: m.referencia, Monto: m.monto, 'Cuadra con': db.textoCuadre(m) })), 'Banco');
  libro.descargar(`enlaza-cuentas-${mes}.xlsx`); aviso('Excel listo');
}

// ------------------------------------------------------------------ tu plan y cómo pagarlo (función cuadre-plan)
let planInfo = null, planCargando = false, planElegido = '', planMeses = 1, planAdmin = null, planEmbudo = null;
function cargarPlan() {
  if (planCargando) return; planCargando = true;
  db.cobro('estado').then(r => { planInfo = r; planCargando = false; if (r?.es_admin) { db.cobro('admin_lista').then(a => { planAdmin = a?.pagos ?? []; render(); }); db.cobro('admin_embudo').then(e => { planEmbudo = e?.ok ? e : null; render(); }); } render(); });
}
const fechaPlan = f => new Date(f).toLocaleDateString('es-PA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Panama' });
function tarjetasPlanes(info) {
  const P = info?.planes || { esencial: { nombre: 'Esencial', precio: 19, base: 19 }, negocio: { nombre: 'Negocio', precio: 39, base: 39 }, completo: { nombre: 'Completo', precio: 79, base: 79 } };
  const que = { esencial: 'Ventas, gastos, banco e ITBMS. Asistente con IA básica: 300 preguntas al mes.', negocio: 'Todo lo de Esencial, planilla, inventario, créditos y tu contador. IA intermedia: 150 preguntas al mes.', completo: 'Todo, con la IA más avanzada: 200 preguntas al mes.' };
  return `<div class="cu-planes">${Object.entries(P).map(([k, x]) => `<button type="button" class="cu-plan${planElegido === k ? ' elegido' : ''}${db.plan() === k && db.habilitado() ? ' actual' : ''}" data-elegir-plan="${k}">
    <b>${esc(x.nombre)}</b><span class="cu-plan__precio">$${Number.isInteger(x.precio) ? x.precio : x.precio.toFixed(2)}<small>/mes</small></span><span class="cu-plan__que">${que[k]}</span>${db.plan() === k && db.habilitado() ? '<em>Tu plan</em>' : ''}</button>`).join('')}</div>`;
}
function panelPlan() {
  if (!db.enModoReal()) return `<section class="caja cu-caja"><h3>Tu plan</h3><p class="tenue">En la demostración puedes ver la app como cada plan con el selector «Plan» de arriba. Con tu cuenta, aquí eliges tu plan y lo pagas con tarjeta o Yappy.</p>${tarjetasPlanes(null)}</section>`;
  if (!planInfo) { cargarPlan(); return '<section class="caja cu-caja"><p class="tenue">Cargando tu plan…</p></section>'; }
  if (planInfo.error) return `<section class="caja cu-caja"><p class="rojo">${esc(planInfo.error)}</p></section>`;
  const i = planInfo, P = i.planes;
  const estado = i.plan ? `<p>Tienes el plan <b>${esc(P[i.plan]?.nombre ?? i.plan)}</b>${i.pagado_hasta ? `, pagado hasta el <b>${fechaPlan(i.pagado_hasta)}</b>${i.habilitado ? '' : ' <span class="rojo">(venció)</span>'}` : ' (sin vencimiento)'}.</p>` : '<p>Todavía no tienes un plan de Enlaza Cuentas.</p>';
  const monto = planElegido ? (P[planElegido].precio * planMeses).toFixed(2) : '';
  const pagar = !i.es_dueno ? '<p class="tenue">El plan lo paga el dueño del negocio.</p>'
    : !i.venta_abierta ? `<p class="tenue">Enlaza Cuentas abre muy pronto para todos. <a href="https://wa.me/${WA_ENLAZA}" target="_blank" rel="noopener">Escríbenos</a> y te avisamos.</p>`
    : !planElegido ? '<p class="tenue">Toca un plan para pagarlo.</p>'
    : `<div class="cu-pagar"><label>Meses <select id="plan-meses">${[1, 3, 6, 12].map(m => `<option value="${m}"${planMeses === m ? ' selected' : ''}>${m}</option>`).join('')}</select></label>
       <span>Total <b>$${monto}</b></span>
       ${i.en_linea ? `<button type="button" class="btn btn--tinta" data-pagar="tarjeta">Pagar con tarjeta</button><button type="button" class="btn btn--suave" data-pagar="yappy">Pagar con Yappy</button>`
         : `<button type="button" class="btn btn--suave" disabled title="Muy pronto">Pagar con tarjeta · muy pronto</button>`}</div>
       ${i.en_linea ? '' : `<div class="cu-yappy"><p><b>Pagar con Yappy:</b> ${i.cobro?.yappy ? `envía $${monto} a <b>${esc(i.cobro.yappy)}</b>${i.cobro.nota ? ` (${esc(i.cobro.nota)})` : ''}` : `pídenos los datos por <a href="https://wa.me/${WA_ENLAZA}" target="_blank" rel="noopener">WhatsApp</a>`} y avísanos aquí:</p>
         <form id="ya-pague" class="cu-ya-pague"><input name="referencia" maxlength="120" placeholder="N.º de operación o a nombre de quién salió" required><button class="btn btn--tinta">Ya pagué</button></form></div>`}`;
  const pagos = (i.pagos || []).length ? `<h4>Tus pagos</h4><ul class="cu-pagos">${i.pagos.map(x => `<li><span>${fechaCorta(x.creado.slice(0, 10))} · ${esc(P[x.plan]?.nombre ?? x.plan)}${x.meses > 1 ? ` · ${x.meses} meses` : ''}</span><b>$${Number(x.monto).toFixed(2)}</b><em class="cu-pago cu-pago--${x.estado}">${{ por_confirmar: 'Por confirmar', confirmado: 'Confirmado', rechazado: 'Rechazado', fallido: 'No se completó' }[x.estado] ?? x.estado}</em>${x.nota_admin ? `<small class="tenue">${esc(x.nota_admin)}</small>` : ''}</li>`).join('')}</ul>` : '';
  const adm = i.es_admin && planAdmin ? `<section class="caja cu-caja"><h3>Pagos de Cuentas (administración)</h3>${planAdmin.length ? `<ul class="cu-pagos">${planAdmin.map(x => `<li><span><b>${esc(x.negocios?.nombre ?? '')}</b> · ${esc(x.plan)}${x.meses > 1 ? ` · ${x.meses} m` : ''} · ${esc(x.metodo)}${x.referencia ? ` · ${esc(x.referencia)}` : ''}</span><b>$${Number(x.monto).toFixed(2)}</b>${x.estado === 'por_confirmar' ? `<span><button type="button" class="btn btn--tinta btn--mini" data-admin-pago="confirmar" data-id="${esc(x.id)}">Confirmar</button> <button type="button" class="btn btn--suave btn--mini" data-admin-pago="rechazar" data-id="${esc(x.id)}">Rechazar</button></span>` : `<em class="cu-pago cu-pago--${x.estado}">${esc(x.estado)}</em>`}</li>`).join('')}</ul>` : '<p class="tenue">No hay pagos.</p>'}</section>` : '';
  const E = i.es_admin && planEmbudo ? planEmbudo : null;
  const emb = E ? `<section class="caja cu-caja"><h3>Quién está entrando (últimos 90 días)</h3>
    <div class="cu-embudo">${[['Llenaron la bienvenida', E.embudo.bienvenida], ['Registraron algo', E.embudo.registraron], ['Pagaron', E.embudo.pagaron]].map(([t, v], k) => `<div><b>${v}</b><span>${t}</span>${k && E.embudo.bienvenida ? `<small>${Math.round(v / E.embudo.bienvenida * 100)} %</small>` : ''}</div>`).join('')}</div>
    ${E.filas.length ? `<ul class="cu-pagos">${E.filas.map(f => `<li><span><b>${esc(f.negocio)}</b> · ${esc(f.nombre)} · ${esc(f.pais)}${f.tipo ? ` · ${esc(f.tipo)}` : ''}${f.como ? ` · nos conoció por ${esc(f.como)}` : ''}${f.telefono ? ` · ${esc(f.telefono)}` : ''}</span><small class="tenue">${fechaCorta(f.creado.slice(0, 10))}</small><em class="cu-pago cu-pago--${f.pago ? 'confirmado' : f.registros ? 'por_confirmar' : 'rechazado'}">${f.pago ? 'Pagó' : f.registros ? `${f.registros} registros` : 'Sin registrar nada'}</em></li>`).join('')}</ul>` : '<p class="tenue">Todavía nadie ha llenado la bienvenida.</p>'}</section>` : '';
  return `<section class="caja cu-caja"><h3>Tu plan</h3>${estado}${tarjetasPlanes(i)}${pagar}${pagos}</section>${adm}${emb}`;
}
/** Sin plan activo: en vez de la app, la pantalla para elegir y pagar el plan. */
function pantallaSinPlan() {
  return `<div class="cab-vista"><div><h1>Activa Enlaza Cuentas</h1><p>Elige tu plan para empezar. Todo lo que registres queda guardado aunque cambies de plan.</p></div></div>${panelPlan()}`;
}
async function volverDePago() {
  const orden = new URLSearchParams(location.search).get('pago');
  if (!orden || !db.enModoReal()) return;
  history.replaceState(null, '', location.pathname + '#/ajustes'); ajustesTab = 'plan';
  aviso('Revisando tu pago…');
  for (let k = 0; k < 6; k++) {
    const r = await db.cobro('verificar_en_linea', { orden });
    if (r?.estado === 'confirmado') { await db.recargarNegocio(); planInfo = null; aviso('¡Listo! Tu plan quedó activo.'); return render(); }
    if (r?.estado === 'fallido' || r?.error) { planInfo = null; aviso(r.error || 'El pago no se completó. Puedes intentarlo otra vez.', true); return render(); }
    await new Promise(res => setTimeout(res, 2500));
  }
  planInfo = null; aviso('Tu pago está en proceso. Te avisamos cuando se confirme.'); render();
}

// ------------------------------------------------------------------ recorrido guiado (la primera vez, o desde «Ver el recorrido»)
const RECORRIDO_VISTO = 'cuadre-recorrido-visto';
function pasosRecorrido() {
  const ver = db.permisos().ver;
  return [
    { titulo: 'Bienvenido a Enlaza Cuentas', texto: 'Te muestro dónde está cada cosa en menos de un minuto. Puedes salir cuando quieras con «✕» o la tecla Esc.' },
    { ruta: 'resumen', sel: '.lado__nav a[href="#/resumen"]', titulo: 'El Resumen', texto: 'Es tu inicio: lo que tienes que hacer, cuánto dinero te queda libre y cómo va el mes.' },
    { ruta: 'resumen', sel: '.cu-hacer', titulo: 'Lo que tienes que hacer', texto: 'Facturas por revisar, pagos que vencen, el banco por cuadrar… Toca cualquiera y te lleva directo al lugar.' },
    ver && { ruta: 'resumen', sel: '.cu-plata', titulo: 'Tu dinero hoy', texto: 'Lo que tienes en caja y banco, menos lo que debes y el ITBMS por pagar: lo que de verdad te queda libre.' },
    { sel: '.lado__nav a[href="#/bandeja"]', titulo: 'La Bandeja', texto: 'Sube o reenvía tus facturas, extractos y comprobantes. La IA los lee y los pone donde van; lo dudoso queda aquí para que lo mires.' },
    { sel: '.lado__nav a[href="#/ventas"]', titulo: 'Ventas y gastos', texto: 'Todo lo que entra y sale. Registras a mano, importas un Excel o dejas que la Bandeja lo haga por ti.' },
    ver && { sel: '.lado__nav a[href="#/banco"]', titulo: 'El banco', texto: 'Sube el extracto del mes y cada movimiento se cuadra solo con tus ventas, gastos y pagos.' },
    ver && { sel: '.lado__nav a[href="#/libros"]', titulo: 'Para tu contador', texto: 'Libros, estados financieros y el cierre del mes, listos para revisar con tu contador.' },
    { ruta: 'resumen', sel: '#exportar', titulo: 'Excel del mes', texto: 'Un toque y descargas ventas, gastos y banco del mes, con la plantilla de Enlaza, para llevárselo a tu contador.' },
    { sel: '.cu-asis-boton', titulo: 'Tu asistente con IA', texto: 'Pregúntale «¿cómo voy este mes?» o pídele que registre un gasto. Siempre te pregunta antes de guardar algo.' },
    { sel: '.cu-avisos-btn[data-campana]', titulo: 'Avisos', texto: 'Aquí te avisamos lo que llega y lo que necesita tu atención.' },
    { sel: '.lado__nav a[href="#/ajustes"]', titulo: 'Ajustes', texto: 'Tu plan, tu contador y tu equipo, el correo de facturas, la seguridad y el modo oscuro.' },
    { ruta: 'resumen', titulo: '¡Listo para empezar!', texto: 'Sigue los pasos de «Empieza aquí» en el Resumen. Si te pierdes, vuelve a ver este recorrido con «Ver el recorrido» en el menú.' },
  ].filter(Boolean);
}
function abrirRecorrido() {
  menuAbierto = false; campanaAbierta = false;
  iniciarRecorrido(pasosRecorrido(), {
    ir: r => { location.hash = '#/' + r; },
    alTerminar: () => { try { localStorage.setItem(RECORRIDO_VISTO, '1'); } catch (_) {} },
  });
}
/** La primera vez que entra (con la app lista y su plan activo), el recorrido arranca solo. */
function recorridoPrimeraVez() {
  let visto = true; try { visto = localStorage.getItem(RECORRIDO_VISTO) === '1'; } catch (_) {}
  if (visto || recorridoAbierto() || !db.listo() || !db.habilitado() || rutaActual() !== 'resumen') return;
  try { localStorage.setItem(RECORRIDO_VISTO, '1'); } catch (_) {}
  setTimeout(abrirRecorrido, 600);
}

// ------------------------------------------------------------------ lo que viene en otro plan
const PLAN_TXT = { esencial: 'Esencial', negocio: 'Negocio', completo: 'Completo' };
const WA_ENLAZA = '50765523134';
const MEJORA = {
  planilla: ['La planilla', 'Salarios, quincenas, Seguro Social, seguro educativo, décimo y vacaciones, con el asiento contable hecho solo y el pago cuadrado con el banco.'],
  proveedores: ['Proveedores y compras a crédito', 'Lo que le debes a cada proveedor, cuándo vence y sus pagos, cuadrados con el banco.'],
  credito: ['Clientes a crédito', 'Lo que te debe cada cliente, cuándo vence, sus cobros y el estado de cuenta para mandárselo.'],
  inventario: ['El inventario', 'Tus productos, el conteo al cierre del mes y el costo de ventas calculado solo.'],
  equipo: ['Tu contador y tu equipo', 'Invita a tu contador y a tu equipo con su rol: quien registra, quien solo mira y quien lleva la contabilidad.'],
};
function bloqueado(f) {
  const [nombre, que] = MEJORA[f], p = PLAN_TXT[db.FUNCION_PLAN[f]];
  const texto = `Hola, quiero pasar Enlaza Cuentas al plan ${p}${db.negocio().nombre ? ` (${db.negocio().nombre})` : ''}.`;
  return `<section class="caja cu-bloqueo"><span class="cu-bloqueo__ico">${I.escudo}</span><h2>${esc(nombre)} viene en el plan ${p}</h2><p>${esc(que)}</p>
    <p class="tenue">Tu plan ahora: <b>${PLAN_TXT[db.plan()]}</b>. Al cambiar, todo lo que ya registraste sigue igual.</p>
    <a class="btn btn--tinta" href="https://wa.me/${WA_ENLAZA}?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Quiero el plan ${p}</a></section>`;
}
for (const [r, titulo] of [['planilla', 'Planilla'], ['proveedores', 'Proveedores']]) {
  const vista = V[r];
  V[r] = () => db.permite(r) ? vista() : `<div class="cab-vista"><div><h1>${titulo}</h1><p>Viene en el plan ${PLAN_TXT[db.FUNCION_PLAN[r]]}.</p></div></div>${bloqueado(r)}`;
}

// ------------------------------------------------------------------ dibujar y eventos
const rutaActual = () => {
  let r = location.hash.split('/')[1] || 'resumen';
  if (ALIAS[r]) { const [a, poner] = ALIAS[r]; poner(); history.replaceState(null, '', `#/${a}`); r = a; }
  const ok = rutasPermitidas();
  return RUTAS.some(x => x[0] === r) && ok.includes(r) ? r : ok.includes('resumen') ? 'resumen' : ok[0];
};
function render() {
  const r = rutaActual();
  const y = window.scrollY;
  document.body.innerHTML = marco(r, db.listo() && !db.habilitado() && r !== 'ajustes' ? pantallaSinPlan() : V[r]());
  document.title = `${RUTAS.find(x => x[0] === r)[1]} · Enlaza Cuentas`;
  window.scrollTo(0, y);
  enlazar();
  enlazarAsistente();
  recorridoPrimeraVez();
  limitarPorRol();
}
// solo mira: se apagan los controles que cambian algo (la base igual no lo deja); registra: no anula, no edita, no cobra ni paga
const SIEMPRE = '[role=tab], [data-mes], [data-libro], [data-estados-tab], [data-cierre-tab], [data-planilla-tab], [data-gastos-tab], [data-ventas-tab], [data-banco-tab], [data-ajustes-tab], [data-cuenta-sel], [data-ver-archivo], [data-ver-mayor], [data-abrir-planilla], [data-abrir-conteo], [data-campana], #todo-visto, #salir, #cambiar-negocio, #cuenta-mayor, .cu-imprimir, #exportar, #exportar-libros, #descargar-json, #descargar-excel, #resumen-semanal, [data-tipo-banco], #comision-en-deposito, #recargar-datos, #volver-conteos, [data-periodo], [data-comprobantes], [data-ver-como], [data-abrir-negocio], [name=buscar], [type=search], select[id^=periodo], #ver-como';
const NO_REGISTRA = '[data-anular-venta], [data-anular-gasto], [data-anular-cobro], [data-anular-pago], [data-anular-conteo], [data-editar-venta], [data-editar-gasto], [data-cobrar], [data-pagar], [data-aprobar-conteo], [data-borrar-conteo], [data-quitar-producto], [data-editar-producto], [data-deshacer], #nuevo-producto, #pegar-productos';
function limitarPorRol() {
  const r = db.rol(), v = $('#vista'); if (!v || (r !== 'mira' && r !== 'registra')) return;
  if (r === 'registra') { $$(NO_REGISTRA, v).forEach(b => { b.disabled = true; b.title = 'Esto lo hace el dueño o el contador'; }); return; }
  $$('button, input, select, textarea', v).forEach(el => { if (!el.matches(SIEMPRE)) { el.disabled = true; if (el.tagName === 'BUTTON') el.title = 'Solo puedes mirar'; } });
  $$('.cu-zona, .zona', v).forEach(z => z.remove());
}
function enlazar() {
  $('#recargar-datos')?.addEventListener('click', async e => { e.currentTarget.disabled = true; const ok = await db.recargar(); render(); aviso(ok ? 'Datos recargados desde la base' : 'No se pudo recargar. Revisa tu conexión.', !ok); });
  $('#descargar-json')?.addEventListener('click', descargarJson);
  $('#resumen-semanal')?.addEventListener('change', e => { db.ponerResumenSemanal(e.target.checked); aviso(e.target.checked ? 'Te llegará el resumen cada lunes.' : 'Listo: ya no te mandaremos el resumen.'); });
  $('#descargar-excel')?.addEventListener('click', descargarExcel);
  $('#salir')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname); entrar(); });
  $('#demo-salir')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname); entrar(); });
  $('#demo-crear')?.addEventListener('click', async () => { await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname + '#registro'); registro(); });
  $('#cobra-itbms')?.addEventListener('change', e => { db.ponerCobraItbms(e.target.checked); render(); });
  $('#exportar')?.addEventListener('click', exportar);
  $('#exportar-libros')?.addEventListener('click', exportarLibros);
  $('#conectar-correo')?.addEventListener('click', () => guiaCorreo());
  $('#form-remitente')?.addEventListener('submit', e => { e.preventDefault(); const f = e.target, r = db.agregarRemitente(f.correo.value, f.nombre.value); if (r.error) return aviso(r.error, true); render(); aviso(r.ya ? 'Ese correo ya estaba en la lista.' : 'Listo: lo que mande ese correo se leerá solo.'); });
  $('#copiar-dir')?.addEventListener('click', () => navigator.clipboard.writeText(db.direccionFacturas()).then(() => aviso('Correo copiado'), () => aviso('No se pudo copiar. Selecciónalo y cópialo.', true)));
  $('#nuevo-asiento')?.addEventListener('click', dialogoAsiento);
  $('#cuenta-mayor')?.addEventListener('change', e => { cuentaMayor = e.target.value; render(); });
  $('#cambiar-negocio')?.addEventListener('change', async e => { if (await db.cambiarNegocio(e.target.value)) { render(); aviso(`Ahora ves ${db.negocio().nombre}`); } else aviso('No se pudo abrir ese negocio.', true); });
  $('#cerrar-mes')?.addEventListener('click', () => { const P = db.listaDeCierre(mes).filter(x => !x.ok); dialogo(`Cerrar ${nombreMes(mes)}`, `${P.length ? `<p class="dialogo__error">Pendiente en la lista de cierre:</p><ul class="cu-conc__lista">${P.map(x => `<li><span>${esc(x.texto)}</span></li>`).join('')}</ul><p class="tenue">Puedes cerrar igual si tu contador lo revisó.</p>` : ''}<p>Después de cerrar, nadie puede agregar ni cambiar ventas, gastos, banco o asientos de este mes, hasta que se reabra.</p>`, () => { const r = db.cerrarMes(mes); if (r?.error) return r.error; render(); aviso(`${nombreMes(mes)} cerrado`); }, 'Cerrar el mes'); });
  $('#form-contador')?.addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target), c = f.get('correo'); db.invitarContador(c, f.get('rol') || 'contador').then(r => { if (r.error) return aviso(r.error, true); render(); aviso('Invitación lista. Dile a tu contador que entre con ese correo.'); }); });
  if (rutaActual() === 'ajustes' && db.enModoReal() && !enlazar.cargoEquipo) { enlazar.cargoEquipo = true; db.cargarEquipo().then(() => { if (rutaActual() === 'ajustes') render(); }); }
  $('#liquidaciones')?.addEventListener('click', subirLiquidaciones);
  $('#cuadrar-solos')?.addEventListener('click', () => { const n = db.cuadrarSolos(); render(); aviso(n ? `${plural(n, 'movimiento cuadró', 'movimientos cuadraron')}` : 'No hay más cuadres seguros. Elige a mano los que quedan.', !n); });
  $('#nueva-venta')?.addEventListener('click', () => dialogo('Nueva venta', camposVenta(), d => { const e = validar(d); if (e) return e; const [v] = db.agregarVentas([conItbms(d)]); db.cuadrarSolos(); mes = v.fecha.slice(0, 7); render(); avisoLimite(v.cliente); aviso('Venta agregada'); }, 'Agregar'));
  $('#nuevo-gasto')?.addEventListener('click', () => dialogo('Nuevo gasto', camposGasto(), d => { const e = validar(d); if (e) return e; const [g] = db.agregarGastos([d]); db.cuadrarSolos(); mes = g.fecha.slice(0, 7); render(); aviso('Gasto agregado'); }, 'Agregar'));
  $('#pedir-conexion')?.addEventListener('click', () => dialogo('Conectar mi sistema de cobros', `<p class="tenue">Cuéntanos qué usas y te escribimos para conectarlo. No pongas aquí contraseñas ni claves.</p>
      ${campo('Sistema', `<select name="sistema">${db.SISTEMAS.map(([s, t]) => `<option value="${s}">${t}</option>`).join('')}</select>`)}${campo('Cómo lo llamas', '<input name="nombre" maxlength="80" placeholder="Ej.: POS de las sucursales">')}
      ${campo('Algo más que debamos saber', '<textarea name="nota" rows="3" maxlength="1000" placeholder="Cuántas sucursales, quién es tu proveedor, si ya pediste el acceso a la API…"></textarea>')}`, d => {
    db.pedirIntegracion(d).then(r => { if (r.error) return aviso(r.error, true); render(); aviso('Listo: te escribimos para conectarlo.'); });
  }, 'Enviar'));
  const v = $('#vista'); if (!v) return;
  v.addEventListener('click', e => { const a = e.target.closest('a[data-ir-mes]'); if (a) mes = a.dataset.irMes; }, true);
  $('#venta-credito')?.addEventListener('click', () => dialogo('Venta a crédito', camposVenta({ forma: 'credito' }), d => { const e = validar(d); if (e) return e; if (!String(d.cliente || '').trim()) return 'Escribe a quién le vendiste a crédito.'; const [v] = db.agregarVentas([conItbms(d)]); render(); aviso(`Venta registrada: vence el ${fechaCorta(v.vence)}`); avisoLimite(v.cliente); }, 'Registrar'));
  $('#compra-credito')?.addEventListener('click', () => dialogo('Compra a crédito', camposGasto({ forma: 'credito', categoria: 'Compras e insumos' }), d => { const e = validar(d); if (e) return e; const [g] = db.agregarGastos([d]); render(); aviso(`Compra registrada: vence el ${fechaCorta(g.vence)}`); }, 'Registrar'));
  $('#buscar-prov')?.addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('[data-buscar]').forEach(tr => { tr.hidden = q && !tr.dataset.buscar.includes(q); }); });
  $('#nueva-cuenta')?.addEventListener('click', () => dialogoCuenta());
  $('#editar-cuenta')?.addEventListener('click', () => { const c = cuentaActual(); dialogoCuenta(c?.id ? c : null); });
  $('#aplicar-sugerencias')?.addEventListener('click', revisarSugerencias);
  $('#ordenar-ia')?.addEventListener('click', ordenarBanco);
  $('#mas-banco')?.addEventListener('click', () => { limiteBanco += 100; render(); });
  $('#todo-banco')?.addEventListener('click', () => { limiteBanco = Infinity; render(); });
  $('#reglas-ia')?.addEventListener('click', crearReglasIA);
  $('#comision-en-deposito')?.addEventListener('change', e => { db.ponerComisionEnDeposito(e.target.checked); render(); aviso(e.target.checked ? 'Listo: las sugerencias separan la comisión del depósito' : 'Listo: cuadre al centavo, la comisión va aparte'); });
  $('#form-comision')?.addEventListener('submit', e => { e.preventDefault(); const v = db.ponerComisionMaxima(new FormData(e.target).get('comision')); render(); aviso(`Comisión máxima: ${v} %`); });
  $('#nuevo-activo')?.addEventListener('click', dialogoActivo);
  $('#nuevo-empleado')?.addEventListener('click', () => dialogoEmpleado());
  $$('[data-elegir-plan]').forEach(b => b.addEventListener('click', () => { planElegido = b.dataset.elegirPlan; render(); }));
  $('#plan-meses')?.addEventListener('change', e => { planMeses = Number(e.target.value) || 1; render(); });
  $$('[data-pagar]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true; const r = await db.cobro('pagar_en_linea', { plan: planElegido, meses: planMeses, metodo: b.dataset.pagar });
    if (r?.url) { location.href = r.url; return; }
    b.disabled = false; aviso(r?.error || 'No se pudo abrir la página de pago.', true);
  }));
  $('#ya-pague')?.addEventListener('submit', async e => {
    e.preventDefault(); const ref = new FormData(e.target).get('referencia');
    const r = await db.cobro('avisar', { plan: planElegido, meses: planMeses, referencia: ref });
    if (r?.ok) { planInfo = null; planElegido = ''; aviso('Gracias. Confirmamos tu pago y te avisamos por correo.'); render(); } else aviso(r?.error || 'No se pudo guardar el aviso.', true);
  });
  $$('[data-admin-pago]').forEach(b => b.addEventListener('click', async () => {
    const rechazar = b.dataset.adminPago === 'rechazar'; let nota = '';
    if (rechazar) { nota = prompt('¿Por qué se rechaza? (lo verá el negocio)') ?? ''; if (!nota) return; }
    const r = await db.cobro(rechazar ? 'admin_rechazar' : 'admin_confirmar', { pago_id: b.dataset.id, nota });
    if (r?.ok) { planInfo = null; planAdmin = null; aviso(rechazar ? 'Pago rechazado.' : 'Pago confirmado: el plan quedó activo.'); render(); } else aviso(r?.error || 'No se pudo.', true);
  }));
  $('#ver-recorrido')?.addEventListener('click', abrirRecorrido);
  $$('[data-ir-plan]').forEach(a => a.addEventListener('click', () => { ajustesTab = 'plan'; }));
  $('#ver-plan')?.addEventListener('change', e => { db.verPlanDemo(e.target.value); render(); aviso(`Ahora ves Enlaza Cuentas con el plan ${PLAN_TXT[e.target.value]}.`); });
  $('#ver-como')?.addEventListener('change', e => { const r = e.target.value; db.verComoDemo(r); render(); aviso(`Ahora ves Enlaza Cuentas como ${r === 'dueno' ? 'el dueño' : `«${(db.ROLES.find(x => x[0] === r) ?? [])[1]}»`}`); });
  $$('[data-rol-de]').forEach(sel => sel.addEventListener('change', () => db.cambiarRol(sel.dataset.rolDe, sel.value).then(ok => { render(); aviso(ok ? 'Rol cambiado' : 'No se pudo cambiar el rol.', !ok); })));
  if (rutaActual() !== 'despacho') despachoCargado = false;
  if (rutaActual() === 'despacho' && !despachoCargado) { despachoCargado = true; db.despacho().then(x => { despachoLista = x; render(); }); }
  $$('[data-campana]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); campanaAbierta = !campanaAbierta; menuAbierto = false; render(); if (campanaAbierta) $('#caja-avisos')?.focus(); }));
  $('#saltar')?.addEventListener('click', () => $('#vista')?.focus());   // un enlace #vista cambiaría la ruta
  $('#abrir-menu')?.addEventListener('click', () => { menuAbierto = !menuAbierto; render(); if (menuAbierto) $('#lado a.activo, #lado a')?.focus(); });
  $('#velo')?.addEventListener('click', () => { menuAbierto = false; render(); });
  $$('#lado nav a').forEach(a => a.addEventListener('click', () => { menuAbierto = false; }));
  $('#todo-visto')?.addEventListener('click', e => { e.stopPropagation(); db.marcarVisto(); render(); });
  $('#nuevo-producto')?.addEventListener('click', () => dialogoProducto());
  $('#pegar-productos')?.addEventListener('click', () => dialogo('Pegar una lista de productos', `<p class="tenue">Una línea por producto: nombre; unidad; costo. Puedes copiarla de Excel (columnas nombre, unidad y costo).</p>${campo('Lista', '<textarea name="lista" rows="8" placeholder="Harina de trigo; saco 50 lb; 28.50&#10;Azúcar; quintal; 31"></textarea>')}`, x => { const n = db.agregarProductos(leerLista(x.lista)); if (!n) return 'No encontré productos nuevos en la lista.'; render(); aviso(`${plural(n, 'producto agregado', 'productos agregados')}`); }, 'Agregar'));
  $('#nuevo-conteo')?.addEventListener('click', () => dialogo('Nuevo conteo', `${campo('Fecha del conteo', `<input name="fecha" type="date" required value="${finDeMes(hoyMes()) > hoy() ? hoy() : finDeMes(hoyMes())}">`)}<p class="nota">Normalmente el último día del mes. Se arma con todos tus productos y su costo actual.</p>`, x => { const r = db.nuevoConteo(x.fecha); if (r.error) return r.error; conteoAbierto = r.conteo.id; render(); aviso('Conteo listo: imprime la hoja o escribe las cantidades'); }, 'Crear'));
  $('#volver-conteos')?.addEventListener('click', () => { conteoAbierto = null; render(); });
  $$('[data-cnt]').forEach(i => i.addEventListener('change', () => { const r = db.contar(conteoAbierto, i.dataset.cnt, { [i.dataset.k]: i.value }); if (r.error) aviso(r.error, true); render(); }));
  $('#nueva-planilla')?.addEventListener('click', dialogoNuevaPlanilla);
  $('#volver-planillas')?.addEventListener('click', () => { planillaAbierta = null; render(); });
  $$('.cu-pl-in').forEach(i => i.addEventListener('change', () => { const emp = i.dataset.plEmp, a = Object.fromEntries($$(`.cu-pl-in[data-pl-emp="${emp}"]`).map(x => [x.dataset.plK, x.value])); const r = db.ajustarLinea(planillaAbierta, emp, a); if (r.error) aviso(r.error, true); render(); }));
  $('#form-fe')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarEmisorFE(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Datos del emisor guardados'); });
  $('#form-tasas')?.addEventListener('submit', e => { e.preventDefault(); const f = e.target, T = db.tasasPlanilla(), x = Object.fromEntries(ETQ_TASAS.map(([k]) => [k, k === 'seguroPatrono' && f[k].value === '' ? 'ley' : +f[k].value || 0]));
    x.decimo = f.decimo.checked; x.isrTramos = T.isrTramos.map((_, k) => ({ desde: +f[`tramo-desde-${k}`].value || 0, hasta: f[`tramo-hasta-${k}`].value === '' ? null : +f[`tramo-hasta-${k}`].value, tasa: +f[`tramo-tasa-${k}`].value || 0 }));
    db.guardarTasasPlanilla(x); render(); aviso('Tasas guardadas: se usan en las planillas nuevas'); });
  $('#ver-recurrentes')?.addEventListener('click', dialogoRecurrentes);
  $('#form-isr')?.addEventListener('change', e => { const f = e.currentTarget; if (e.target.name === 'tipo') db.ponerTipoContribuyente(e.target.value); ajustesIsr = { noDeducibles: f.noDeducibles.value, exentos: f.exentos.value }; render(); });
  $('#form-recordatorio')?.addEventListener('change', e => { if (e.target.name === 'repetir') $('[data-mes]', e.currentTarget).hidden = e.target.value !== 'anual'; });
  $('#form-recordatorio')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarRecordatorio(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Recordatorio agregado'); });
  $('#excel-comparativo')?.addEventListener('click', async () => {
    const K = C.comparativo(db.libro(), +mes.slice(0, 4)), filas = [...K.ingresos.map(x => ['Ingreso', x]), ...K.gastos.map(x => ['Gasto', x])].map(([g, x]) => ({ Grupo: g, Cuenta: x.codigo, Nombre: x.nombre, ...Object.fromEntries(K.meses.map((m, k) => [m, x.montos[k]])), Total: x.total }));
    filas.push({ Grupo: 'Resultado', Nombre: 'Utilidad (pérdida)', ...Object.fromEntries(K.meses.map((m, k) => [m, K.utilidad[k]])), Total: K.utilidad.reduce((s, v) => s + v, 0) });
    libroEnlaza({ negocio: db.negocio().nombre || '', periodo: mes.slice(0, 4) }).hoja('Resultados por mes', filas, { total: false }).descargar(`enlaza-cuentas-resultados-${mes.slice(0, 4)}.xlsx`); aviso('Excel listo'); });
  $('#ocultar-guia')?.addEventListener('click', () => { try { localStorage.setItem(claveGuia(), '1'); } catch (_) {} render(); });
  $('#form-categoria')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarCategoria(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Categoría agregada'); });
  $('#form-cuenta')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarCuentaContable(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso(`Cuenta agregada: ${r.cuenta.codigo} · ${r.cuenta.nombre}`); });
  $('#excel-compras')?.addEventListener('click', exportarCompras);
  $('#buscar-banco')?.addEventListener('input', e => { buscarBanco = e.target.value; clearTimeout(enlazar.tBuscar); enlazar.tBuscar = setTimeout(() => { render(); const i = $('#buscar-banco'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); });
  $('#descuadrar-varios')?.addEventListener('click', () => { for (const id of seleccion) db.cuadrar(id, null); seleccion.clear(); render(); });
  $('#soltar-seleccion')?.addEventListener('click', () => { seleccion.clear(); render(); });
  $('#crear-regla-prop')?.addEventListener('click', () => { const r = db.guardarRegla(reglaPropuesta); reglaPropuesta = null; const n = r.error ? 0 : db.aplicarReglas(); render(); aviso(r.error || `Regla creada${n ? ` · clasificó ${plural(n, 'movimiento más', 'movimientos más')}` : ''}`, !!r.error); });
  $('#no-regla')?.addEventListener('click', () => { reglaPropuesta = null; render(); });
  $('#form-regla')?.addEventListener('submit', e => { e.preventDefault(); const r = db.guardarRegla(Object.fromEntries(new FormData(e.target))); if (r.error) return aviso(r.error, true); render(); aviso('Regla agregada'); });
  $('#aplicar-reglas')?.addEventListener('click', () => { const n = db.aplicarReglas(); render(); aviso(n ? `${plural(n, 'movimiento clasificado', 'movimientos clasificados')} por las reglas` : 'Ninguna regla aplica a lo que está sin cuadrar.', !n); });
  const irMayor = e => {
    const ac = e.target.closest('[data-abrir-conteo]'); if (ac && !e.target.closest('button')) { conteoAbierto = ac.dataset.abrirConteo; render(); window.scrollTo(0, 0); return true; }
    const ap = e.target.closest('[data-abrir-planilla]'); if (ap && !e.target.closest('button')) { planillaAbierta = ap.dataset.abrirPlanilla; render(); window.scrollTo(0, 0); return true; }
    const pv = e.target.closest('[data-ver-proveedor]'); if (pv && !e.target.closest('button')) { verProveedor(pv.dataset.verProveedor); return true; }
    const cl = e.target.closest('[data-ver-cliente]'); if (cl && !e.target.closest('button')) { verCliente(cl.dataset.verCliente); return true; }
    const f = e.target.closest('[data-ver-mayor]'); if (!f || e.target.closest('button')) return false; cuentaMayor = f.dataset.verMayor; libroTab = 'mayor'; render(); window.scrollTo(0, 0); return true; };
  v.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-ver-mayor], [data-ver-proveedor], [data-ver-cliente], [data-abrir-planilla], [data-abrir-conteo]')) { e.preventDefault(); irMayor(e); } });
  v.addEventListener('click', e => {
    if (irMayor(e)) return;
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
    if (d.mes) { mes = moverMes(mes, +d.mes); return render(); }
    if (d.libro) { libroTab = d.libro; return render(); }
    if (d.temaOpcion) { window.cuadreTema?.poner(d.temaOpcion); render(); return aviso(d.temaOpcion === 'oscuro' ? 'Modo oscuro activado' : d.temaOpcion === 'claro' ? 'Modo claro activado' : 'Enlaza Cuentas seguirá el tema de tu sistema'); }
    if (d.abrirNegocio) { if (d.abrirNegocio.startsWith('demo-')) return aviso('En la demostración solo se abre Panadería Demo.'); return db.cambiarNegocio(d.abrirNegocio).then(ok => { if (!ok) return aviso('No se pudo abrir ese negocio.', true); location.hash = '#/resumen'; render(); aviso(`Ahora ves ${db.negocio().nombre}`); }); }
    if (d.aprobarDoc) { const t = e.target.closest('.cu-doc'), el = {}; $$('[data-doc-k]', t).forEach(s => el[s.dataset.docK] = s.value); const r = db.aprobarDoc(d.aprobarDoc, el); if (r.error) return aviso(r.error, true); render(); return aviso(db.avisoDe(db.bandeja().find(x => x.id === d.aprobarDoc)).replace(/^Te llegó /, 'Listo: ')); }
    if (d.guardarDoc) { db.aprobarDoc(d.guardarDoc, { guardar: true }); render(); return aviso('Guardado'); }
    if (d.gastosTab) { gastosTab = d.gastosTab; conteoAbierto = null; return render(); }
    if (d.editarProducto) { const p = db.productos().find(x => x.id === d.editarProducto); return p && dialogoProducto(p); }
    if (d.quitarProducto) { db.desactivarProducto(d.quitarProducto); render(); return aviso('Ya no se cuenta ese producto'); }
    if (d.aprobarConteo) { const previa = db.aprobarConteo(d.aprobarConteo, { confirmarVacios: false, soloRevisar: true }); return dialogo('Aprobar el conteo', `${previa?.sinContar?.length ? `<p class="dialogo__error">${esc(previa.error)} Si de verdad no queda nada de eso, aprueba; si faltó contarlo, cancela y escribe la cantidad.</p>` : ''}<p>Se ajusta el inventario y el costo de ventas con este valor. Después no se cambia (se puede anular con un motivo).</p>`, () => { const r = db.aprobarConteo(d.aprobarConteo, { confirmarVacios: true }); if (r.error) return r.error; render(); aviso('Conteo aprobado: costo de ventas ajustado'); }, 'Aprobar'); }
    if (d.borrarConteo) { const r = db.borrarConteo(d.borrarConteo); conteoAbierto = null; render(); return aviso(r.error || 'Borrador borrado', !!r.error); }
    if (d.anularConteo) return dialogo('Anular el conteo', `<p class="tenue">Se quita su ajuste de los libros y queda en el historial.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularConteo(d.anularConteo, x.motivo); if (r.error) return r.error; conteoAbierto = null; render(); aviso('Conteo anulado'); }, 'Anular');
    if (d.planillaTab) { planillaTab = d.planillaTab; planillaAbierta = null; return render(); }
    if (d.editarEmpleado) return dialogoEmpleado(db.empleados().find(x => x.id === d.editarEmpleado));
    if (d.liquidar) return dialogoLiquidar(d.liquidar);
    if (d.bajaEmpleado) { const e = db.empleados().find(x => x.id === d.bajaEmpleado); return e && dialogo(`Dar de baja: ${e.nombre}`, `<p class="tenue">Deja de entrar en las planillas nuevas. Sus prestaciones quedan para liquidar.</p>${campo('Fecha de salida', `<input name="fecha" type="date" required value="${hoy()}">`)}`, x => { const r = db.darDeBajaEmpleado(e.id, x.fecha); if (r.error) return r.error; render(); aviso('Empleado dado de baja'); }, 'Dar de baja'); }
    if (d.aprobarPlanilla) return dialogo('Aprobar la planilla', '<p>Su asiento va a los libros y ya no se puede cambiar (se puede anular con un motivo).</p>', () => { const r = db.aprobarPlanilla(d.aprobarPlanilla); if (r.error) return r.error; render(); aviso('Planilla aprobada'); }, 'Aprobar');
    if (d.borrarBorrador) { const r = db.borrarBorrador(d.borrarBorrador); planillaAbierta = null; render(); return aviso(r.error || 'Borrador borrado', !!r.error); }
    if (d.anularPlanilla) return dialogo('Anular la planilla', `<p class="tenue">Sale de los libros y queda en el historial con tu motivo.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularPlanilla(d.anularPlanilla, x.motivo); if (r.error) return r.error; planillaAbierta = null; render(); aviso('Planilla anulada'); }, 'Anular');
    if (d.comprobantes) return comprobantes(d.comprobantes);
    if (d.cerrarAnio) return dialogo(`Cerrar el año ${d.cerrarAnio}`, `<p>Los ingresos y gastos de ${d.cerrarAnio} pasan a «Utilidades retenidas» con un asiento al 31 de diciembre. Diciembre ya no se podrá reabrir hasta que reabras el año.</p>`, () => { const r = db.cerrarAnio(d.cerrarAnio); if (r.error) return r.error; render(); aviso(`Año ${d.cerrarAnio} cerrado`); }, 'Cerrar el año');
    if (d.reabrirAnio) return dialogo(`Reabrir ${d.reabrirAnio}`, '<p>Se quita el asiento de cierre del año. Avísale a tu contador.</p>', () => { db.reabrirAnio(d.reabrirAnio); render(); aviso('Año reabierto'); }, 'Reabrir');
    if (d.quitarRecordatorio) { db.quitarRecordatorio(d.quitarRecordatorio); render(); return aviso('Recordatorio quitado'); }
    if (d.sugerirRecordatorio) { const f = $('#form-recordatorio'); f.titulo.value = d.sugerirRecordatorio; f.repetir.value = d.repetir; $('[data-mes]', f).hidden = d.repetir !== 'anual'; f.dia.focus(); return; }
    if (d.aplicarSug) { const r = db.aplicarSugerencia(d.aplicarSug); render(); return aviso(r.error || HECHO_SUG[r.grupo] || 'Listo: cuadrado', !!r.error); }
    if (d.notaVenta) return dialogoNota('venta', d.notaVenta);
    if (d.facturaVenta) return dialogoFactura(d.facturaVenta);
    if (d.notaGasto) return dialogoNota('compra', d.notaGasto);
    if (d.guiaAccion === 'apertura') return dialogoApertura();
    if (d.aperturaBanco) return dialogoApertura({ mes: d.aperturaBanco, bancos: { [cuentaSel]: Number(d.aperturaMonto) } });
    if (d.cierreTab) { cierreTab = d.cierreTab; return render(); }
    if (d.estadosTab) { estadosTab = d.estadosTab; return render(); }
    if (d.irBanco) { cuentaSel = d.irBanco; bancoTab = 'conciliacion'; location.hash = '#/banco'; return; }
    if (d.irLibro) { libroTab = d.irLibro; location.hash = '#/libros'; return; }
    if (d.ir) { location.hash = d.ir; return; }
    if (d.bajaActivo) { const a = db.activos().find(x => x.id === d.bajaActivo); return a && dialogo(`Dar de baja: ${a.nombre}`, `<p class="tenue">Se vendió, se dañó o ya no se usa. Desde esa fecha deja de depreciarse.</p>${campo('Fecha de baja', `<input name="fecha" type="date" required value="${hoy()}">`)}`, x => { const r = db.darDeBaja(a.id, x.fecha); if (r.error) return r.error; render(); aviso('Activo dado de baja'); }, 'Dar de baja'); }
    if (d.anularActivo) return dialogo('Anular el activo', `<p class="tenue">Se quita de los libros (su compra y su depreciación). Queda en el historial con tu motivo.</p>${campo('Por qué se anula', '<input name="motivo" required minlength="3" maxlength="300">')}`, x => { const r = db.anularActivo(d.anularActivo, x.motivo); if (r.error) return r.error; render(); aviso('Activo anulado'); }, 'Anular');
    if (d.ventasTab) { ventasTab = d.ventasTab; return render(); }
    if (d.cobrar) return dialogoCobro(d.cobrar);
    if (d.bancoTab) { bancoTab = d.bancoTab; if (d.filtroIr) filtroBanco = d.filtroIr; return render(); }
    if (d.cuentaSel) { cuentaSel = d.cuentaSel; seleccion.clear(); return render(); }
    if (d.filtroBanco) { filtroBanco = d.filtroBanco; limiteBanco = 100; return render(); }
    if (d.tipoBanco !== undefined) { tipoBanco = d.tipoBanco; limiteBanco = 100; return render(); }
    if (d.periodoBanco) { periodoBanco = d.periodoBanco; limiteBanco = 100; seleccion.clear(); return render(); }
    if (d.irMes) { mes = d.irMes; periodoBanco = 'mes'; limiteBanco = 100; if (d.irConc) bancoTab = 'conciliacion'; render(); return window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (d.saldos !== undefined) return dialogoSaldos();
    if (d.quitarRegla) { db.quitarRegla(d.quitarRegla); render(); return aviso('Regla quitada'); }
    if (d.pagar) return dialogoPago(d.pagar);
    if (d.ajustes) { ajustesTab = d.ajustes; return render(); }
    if (d.filtroHist !== undefined) { filtroHist = d.filtroHist; return render(); }
    if (d.copiarCodigo) return navigator.clipboard.writeText(d.copiarCodigo).then(() => aviso('Código copiado'), () => aviso('No se pudo copiar.', true));
    if (d.periodo) { periodoTipo = d.periodo; return render(); }
    if (d.imprimir !== undefined) return window.print();
    if (d.registrarFijo) { const f = db.fijos(d.mesFijo).find(x => x.clave === d.registrarFijo); return f && dialogo(`Registrar: ${f.proveedor}`, camposGasto({ ...f, fecha: f.banco?.fecha || (f.espera <= hoy() ? f.espera : hoy()), itbms: '' }), x => { const er = validar(x); if (er) return er; const [g] = db.agregarGastos([x]); db.cuadrarSolos(); render(); aviso(`${g.proveedor} registrado${db.banco().some(m => m.cuadra_id === g.id) ? ' y cuadrado con el banco' : ''}.`); }, 'Registrar'); }
    if (d.ocultarFijo) { const f = db.fijos(d.mesFijo).find(x => x.clave === d.ocultarFijo); return f && dialogo(`¿Ya no pagas ${f.proveedor}?`, `<p>Enlaza Cuentas deja de esperar esta factura cada mes. Puedes volver a esperarla desde la Bandeja.</p>`, () => { db.ocultarFijo(f.clave, f.proveedor); render(); aviso(`Ya no se espera ${f.proveedor}.`); }, 'Ya no la pago'); }
    if (d.mostrarFijo) { db.mostrarFijo(d.mostrarFijo); render(); return aviso('Se vuelve a esperar cada mes.'); }
    if (d.aprobar) { const r = db.aprobar(d.aprobar); if (r.error) return aviso(r.error, true); render(); return aviso(`${r.gasto.proveedor || 'Gasto'} registrado${db.banco().some(m => m.cuadra_id === r.gasto.id) ? ' y cuadrado con el banco' : ''}.`); }
    if (d.corregir) { const b = db.bandeja().find(x => x.id === d.corregir); return b && corregirBandeja(b); }
    if (d.descartar) { db.descartar(d.descartar); render(); return aviso('Descartada'); }
    if (d.deshacer) { if (!db.deshacer(d.deshacer)) return aviso('No se pudo deshacer (¿el mes está cerrado?).', true); render(); return aviso('Deshecho: volvió a «Para revisar».'); }
    if (d.verArchivo) { return db.verArchivo(d.verArchivo).then(u => u ? window.open(u, '_blank', 'noopener') : aviso(db.enModoReal() ? 'No se encontró el archivo.' : 'En la demostración no hay archivos guardados.', true)); }
    if (d.anularAsiento) return anular('asiento', d.anularAsiento);
    if (d.reabrir) return dialogo(`Reabrir ${nombreMes(d.reabrir)}`, '<p>Se podrá volver a cambiar lo de ese mes. Avísale a tu contador.</p>', () => { const r = db.reabrirMes(d.reabrir); if (r?.error) return r.error; render(); aviso('Mes reabierto'); }, 'Reabrir');
    if (d.quitarInvitacion) return db.quitarInvitacion(d.quitarInvitacion).then(() => render());
    if (d.quitarContador) return dialogo('Quitar acceso', '<p>Tu contador ya no podrá ver la contabilidad de este negocio.</p>', () => { db.quitarContador(d.quitarContador).then(() => { render(); aviso('Acceso quitado'); }); }, 'Quitar');
    if (d.editarGasto) { const g = db.gastos().find(x => x.id === d.editarGasto); return g && dialogo('Editar gasto', camposGasto(g), x => { const er = validar(x); if (er) return er; const r = db.editarGasto(g.id, x); if (r?.error) return r.error; render(); }, 'Guardar'); }
    if (d.anularGasto) return anular('gasto', d.anularGasto);
    if (d.editarVenta) { const x = db.ventas().find(y => y.id === d.editarVenta); return x && dialogo('Editar venta', camposVenta(x), y => { const er = validar(y); if (er) return er; const r = db.editarVenta(x.id, conItbms(y)); if (r?.error) return r.error; render(); avisoLimite(r?.cliente); }, 'Guardar'); }
    if (d.anularVenta) return anular('venta', d.anularVenta);
    if (d.activarDosPasos !== undefined) return activarDosPasos();
    if (d.quitarDosPasos) return dialogo('Quitar la verificación en dos pasos', '<p>Tu cuenta quedará protegida solo con la contraseña. No te lo recomendamos.</p>', () => { db.quitarDosPasos(d.quitarDosPasos).then(e => { if (e) return aviso(e, true); estadoDosPasos = null; render(); aviso('Verificación en dos pasos quitada'); }); }, 'Quitar');
    if (d.borrarMov) return dialogo('Quitar el movimiento', '<p>Se quita del extracto cargado. No cambia nada en tu banco.</p>', () => { db.borrarMovimiento(d.borrarMov); render(); }, 'Quitar');
    if (d.gastoMov) { const g = db.gastoDesdeMovimiento(d.gastoMov); render(); return g && aviso(`Registrado como gasto (${g.categoria}). Puedes editarlo en Gastos.`); }
    if (d.ventaMov) { const x = db.ventaDesdeMovimiento(d.ventaMov); render(); return x && aviso('Registrado como venta. Puedes editarla en Ventas.'); }
    if (d.clasificarMov) { const ok = db.clasificar(d.clasificarMov, d.contra); render(); return aviso(ok ? `Listo: ${nombreCuenta(d.contra)}.` : 'No se pudo (¿el mes está cerrado?).', !ok); }
    if (d.irPlanilla) { mes = d.irPlanilla; location.hash = '#/planilla'; return; }
    if (d.quitarRemitente) { db.quitarRemitente(d.quitarRemitente); render(); return aviso('Quitado. Lo que mande ese correo quedará para revisar a mano.'); }
  });
  v.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'archivo' && t.files?.length) return $('#zona')?.dataset.tipo === 'bandeja' ? procesarBandeja(t.files) : procesar($('#zona')?.dataset.tipo || 'gastos', t.files);
    if (t.dataset.catCuenta) { const r = db.guardarCategoria({ nombre: t.dataset.catCuenta, cuenta: t.value }); render(); return aviso(r.error || `«${t.dataset.catCuenta}» va ahora a la cuenta ${t.value}`, !!r.error); }
    if (t.id === 'clasificar-varios' && t.value) { const [, contra] = t.value.split(':'); let n = 0; for (const id of seleccion) if (db.clasificar(id, contra)) n++; seleccion.clear(); render(); return aviso(`${plural(n, 'movimiento clasificado', 'movimientos clasificados')}: ${nombreCuenta(contra)}`); }
    if (t.dataset.sel) { if (t.checked) seleccion.add(t.dataset.sel); else seleccion.delete(t.dataset.sel); return render(); }
    if (t.id === 'sel-todos') { $$('[data-sel]').forEach(c => t.checked ? seleccion.add(c.dataset.sel) : seleccion.delete(c.dataset.sel)); return render(); }
    if (t.dataset.cuadrar !== undefined) {
      const mid = t.dataset.cuadrar, v = t.value;
      if (v === 'dividir') { render(); return dialogoDividir(mid); }
      if (v.startsWith('cuenta:')) return clasificarMov(mid, v.slice(7));
      if (v === 'varios' || v === 'otro') return;
      const [tipo, rid] = v ? v.split(':') : [null, null]; db.cuadrar(mid, tipo, rid); render(); }
  });
  v.addEventListener('dragover', e => { const z = e.target.closest?.('#zona'); if (z && !leyendo) { e.preventDefault(); z.classList.add('subir4--encima'); } });
  v.addEventListener('dragleave', e => e.target.closest?.('#zona')?.classList.remove('subir4--encima'));
  v.addEventListener('drop', e => { const z = e.target.closest?.('#zona'); if (!z) return; e.preventDefault(); if (e.dataTransfer?.files?.length && !leyendo) (z.dataset.tipo === 'bandeja' ? procesarBandeja(e.dataTransfer.files) : procesar(z.dataset.tipo, e.dataTransfer.files)); });
}
document.addEventListener('change', e => { if (e.target.matches?.('dialog select[name=forma]')) { const v = e.target.closest('dialog').querySelector('[data-vence]'); if (v) v.hidden = e.target.value !== 'credito'; } });
// la campana: «Ver» marca el aviso como visto; un clic fuera o Esc la cierra
document.addEventListener('click', e => {
  const a = e.target.closest('[data-visto]');
  if (a) { db.marcarVisto([a.dataset.visto]); campanaAbierta = false; if (location.hash === a.getAttribute('href')) render(); return; }
  if (campanaAbierta && !e.target.closest('.cu-campana, .cu-campana__caja')) { campanaAbierta = false; render(); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (campanaAbierta) { campanaAbierta = false; render(); $$('[data-campana]').find(b => b.offsetParent)?.focus(); }
  else if (menuAbierto) { menuAbierto = false; render(); $('#abrir-menu')?.focus(); }
});
db.cuandoCambie((tipo, nuevo) => {
  if (nuevo) aviso(db.avisoDe(nuevo));
  if (tipo === 'buzon') { const c = document.getElementById('codigo-gmail'); if (c) c.innerHTML = codigoGmail(); }
  if (document.querySelector('dialog[open]')) return; if (['resumen', 'ventas'].includes(rutaActual()) || tipo === 'bandeja' || tipo === 'gasto' || tipo === 'buzon') render(); });
// demostración: cada 20 s llega una venta del punto de venta conectado (si no hay un diálogo abierto)
setInterval(() => {
  if (db.enModoReal() || !document.querySelector('.portal') || document.querySelector('dialog[open]') || !['resumen', 'ventas'].includes(rutaActual()) || mes !== hoyMes()) return;
  const v = db.ventaDemo(); if (v) { render(); aviso(`Venta nueva en ${v.sucursal}: ${dinero(v.monto)}`); }
}, 20000);
window.addEventListener('hashchange', () => { V.historial.listo = false; if (document.querySelector('.portal')) render(); });

// ------------------------------------------------------------------ entrar con la cuenta de Enlaza
const pantalla = cuerpo => `<main class="entrar cu-entrar"><div class="entrar__caja"><a class="cu-logo" href="#" aria-label="Enlaza Cuentas">${LOGO_CUENTAS('cu-e')}<span class="cu-logo__txt"><small>Enlaza</small><b>Cuentas</b></span></a>${cuerpo}
    <p class="entrar__seguro">${I.escudo}<span>Usa tu cuenta de Enlaza Studio. Cada negocio ve solo lo suyo.</span></p></div>
    <div class="entrar__arte cu-arte" aria-hidden="true"><i class="cu-orbe cu-orbe--1"></i><i class="cu-orbe cu-orbe--2"></i><i class="cu-orbe cu-orbe--3"></i>
      <span class="cu-chip cu-chip--1"><i class="cu-chip__pt cu-chip__pt--v"></i>+$85.00 · Yappy</span>
      <span class="cu-chip cu-chip--2">${I.check} Planilla de diciembre lista</span>
      <span class="cu-chip cu-chip--3"><i class="cu-chip__pt cu-chip__pt--a"></i>ITBMS listo para la DGI</span>
      <span class="cu-chip cu-chip--4">${I.factura} Factura leída · PDF</span>
      <span class="cu-chip cu-chip--5"><i class="cu-chip__pt cu-chip__pt--v"></i>Venta en Obarrio +$12.50</span><div class="cu-arte__txt"><span class="cu-arte__logo">${LOGO_CUENTAS('cu-a')}</span><b>Tus cuentas, <em>cuadradas.</em></b><span>Ventas, gastos, banco e ITBMS en un solo lugar.</span>
      <ul><li>${I.check} Facturas leídas con IA</li><li>${I.check} El banco se cuadra solo</li><li>${I.check} Ventas de tus sucursales en vivo</li></ul></div>
      <div class="cu-fichas">
        <div class="cu-ficha cu-ficha--1"><span class="cu-ficha__ico">${I.factura}</span><span class="cu-ficha__txt"><small>Factura de ENSA · leída con IA</small><b>$193.70</b></span><em>${I.check} Registrada</em></div>
        <div class="cu-ficha cu-ficha--2"><small>Banco General · diciembre</small><b>42 de 43 movimientos cuadrados</b><i class="cu-ficha__barra"><i></i></i></div>
        <div class="cu-fichas__fila">
          <div class="cu-ficha cu-ficha--3"><small>Te queda libre</small><b class="cu-ficha__grande">$2,801.29</b><span class="cu-ficha__sube">▲ 12 % frente a noviembre</span></div>
          <div class="cu-ficha cu-ficha--4"><small>Ventas de la semana</small><span class="cu-ficha__barras"><i style="--h:42%"></i><i style="--h:58%"></i><i style="--h:50%"></i><i style="--h:76%"></i><i style="--h:64%"></i><i style="--h:92%"></i><i style="--h:70%"></i></span></div>
        </div>
        <div class="cu-ficha cu-ficha--5"><small><i class="cu-ficha__vivo"></i>En vivo · tus sucursales</small><span class="cu-ticker"><span>
          <b>Obarrio · tarjeta <em>+$24.75</em></b><b>Costa del Este · Yappy <em>+$18.00</em></b><b>Albrook · efectivo <em>+$9.50</em></b><b>Obarrio · tarjeta <em>+$24.75</em></b></span></span></div>
      </div></div></main>`;
async function enviarEntrada(boton, texto, errorEl, accion) {
  const antes = boton.textContent; boton.disabled = true; boton.textContent = texto; errorEl.textContent = '';
  let error; try { error = await accion(); } catch (e) { console.error(e); error = 'No se pudo conectar. Revisa tu conexión.'; }
  if (error && boton.isConnected) { errorEl.textContent = error; boton.disabled = false; boton.textContent = antes; }
}
const G_GOOGLE = '<svg class="btn-google__g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
function botonGoogle() {
  const caja = $('#caja-google'); if (!caja) return;
  db.googleDisponible().then(si => { if (si && caja.isConnected) caja.hidden = false; });
  $('#con-google').addEventListener('click', e => enviarEntrada(e.currentTarget, 'Abriendo Google…', $('#error-google'), () => db.entrarConGoogle()));
}
const zonaGoogle = `<div class="caja-google" id="caja-google" hidden><button type="button" class="btn-google" id="con-google">${G_GOOGLE}<span>Iniciar sesión con Google</span></button><p class="dialogo__error" role="alert" id="error-google"></p><div class="separador"><span>o con tu correo</span></div></div>`;
function entrar(motivo = '') {
  const real = db.hayConexion();
  document.body.innerHTML = pantalla(`<h1>Entra a Enlaza Cuentas</h1><p>Con tu cuenta de Enlaza Studio.</p>${real ? zonaGoogle : ''}
    ${real ? `<form id="form-entrar">${campo('Correo', '<input name="correo" type="email" required autocomplete="email" placeholder="tu@negocio.com">')}${campo('Contraseña', '<input name="clave" type="password" required autocomplete="current-password">')}
      <p class="dialogo__error" role="alert" id="error-entrar">${esc(motivo || db.errorDelEnlace)}</p><button class="btn btn--tinta btn--ancho" id="boton-entrar">Entrar</button>
      <button type="button" class="btn btn--suave btn--ancho" id="por-codigo">Mejor envíame un código al correo</button></form><div class="separador"><span>o</span></div>` : ''}
    <button class="btn btn--suave btn--ancho" id="demo">Ver la demostración</button>
    ${real ? `<p class="entrar__registro">¿Todavía no tienes cuenta de Enlaza? <a href="#" id="ir-registro">Crea tu cuenta ${I.flecha}</a></p>` : ''}`);
  document.title = 'Entrar · Enlaza Cuentas';
  botonGoogle();
  $('#demo').addEventListener('click', async () => { await db.entrarDemo(); location.hash = '#/resumen'; render(); });
  $('#ir-registro')?.addEventListener('click', e => { e.preventDefault(); registro(); });
  $('#por-codigo')?.addEventListener('click', () => { const c = String($('[name=correo]').value).trim(); if (!c) return $('#error-entrar').textContent = 'Escribe tu correo primero.';
    enviarEntrada($('#por-codigo'), 'Enviando…', $('#error-entrar'), async () => { const er = await db.enviarCodigo(c); if (er) return er; pedirCodigo(c, 'email'); }); });
  $('#form-entrar')?.addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    enviarEntrada($('#boton-entrar'), 'Entrando…', $('#error-entrar'), async () => { const r = await db.entrarConClave(String(d.correo).trim(), String(d.clave)); if (r.error) return r.error; seguir(r.estado); }); });
}
function registro() {
  document.body.innerHTML = pantalla(`<h1>Crea tu cuenta</h1><p>Una sola cuenta de Enlaza Studio para Enlaza Cuentas y para tus canales.</p>${zonaGoogle}
    <form id="form-registro">${campo('Nombre del negocio', '<input name="negocio" required maxlength="80" autocomplete="organization">')}${campo('Tu nombre', '<input name="dueno" maxlength="80" autocomplete="name">')}
      ${campo('Correo', '<input name="correo" type="email" required autocomplete="email">')}${campo('Contraseña', '<input name="clave" type="password" required minlength="8" autocomplete="new-password" placeholder="Al menos 8 caracteres">')}
      <p class="dialogo__error" role="alert" id="error-registro"></p><button class="btn btn--tinta btn--ancho">Crear cuenta</button></form>
    <p class="nota">¿Ya tienes cuenta? <a href="#" id="ir-entrar"><b>Entrar</b></a></p>`);
  botonGoogle();
  $('#ir-entrar').addEventListener('click', e => { e.preventDefault(); entrar(); });
  $('#form-registro').addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    enviarEntrada($('button', e.target), 'Creando…', $('#error-registro'), async () => { const r = await db.crearCuenta({ correo: String(d.correo).trim(), clave: String(d.clave), negocio: String(d.negocio).trim(), dueno: String(d.dueno).trim() });
      if (r.error) return r.error; if (r.confirmar) return pedirCodigo(String(d.correo).trim(), 'signup'); seguir(r.estado); }); });
}
function pedirCodigo(correo, tipo) {
  document.body.innerHTML = pantalla(`<h1>Revisa tu correo</h1><p>Te enviamos un código de ${db.LARGO_CODIGO} números a <b>${esc(correo)}</b>.</p>
    <form id="form-codigo">${campo('Código', `<input name="codigo" inputmode="numeric" autocomplete="one-time-code" required maxlength="${db.LARGO_CODIGO + 2}">`)}<p class="dialogo__error" role="alert" id="error-codigo"></p><button class="btn btn--tinta btn--ancho">Entrar</button></form>
    <button type="button" class="btn btn--suave btn--ancho" id="volver">Volver</button>`);
  $('#volver').addEventListener('click', () => entrar());
  $('#form-codigo').addEventListener('submit', e => { e.preventDefault(); const c = new FormData(e.target).get('codigo');
    enviarEntrada($('button', e.target), 'Revisando…', $('#error-codigo'), async () => { const r = await db.verificarCodigo(correo, c, tipo); if (r.error) return r.error; seguir(r.estado); }); });
}
const PAISES = [['Panamá', '+507'], ['Costa Rica', '+506'], ['Colombia', '+57'], ['México', '+52'], ['Guatemala', '+502'], ['Honduras', '+504'], ['El Salvador', '+503'],
  ['Nicaragua', '+505'], ['República Dominicana', '+1'], ['Venezuela', '+58'], ['Ecuador', '+593'], ['Perú', '+51'], ['Chile', '+56'], ['Argentina', '+54'], ['Estados Unidos', '+1'], ['España', '+34'], ['Otro', '+']];
const opciones = (lista, elegida = '') => ['<option value="">Elige…</option>', ...lista.map(x => `<option${x === elegida ? ' selected' : ''}>${esc(x)}</option>`)].join('');
/** Bienvenida: un formulario corto para conocer a la persona y su negocio. Sin negocio lo crea; al terminar empieza la prueba y entra a trabajar. */
function bienvenida() {
  const conNegocio = !!db.negocio()?.id && db.enModoReal() && db.negocios().length > 0;
  const nombreNeg = conNegocio ? db.negocio().nombre : '';
  document.body.innerHTML = pantalla(`<h1>Cuéntanos de tu negocio</h1><p>Un minuto y entras a trabajar${conNegocio ? '' : ''}. Con esto preparamos Enlaza Cuentas para ti.</p>
    <form id="form-bienvenida" class="cu-bien">
      ${campo('Tu nombre', '<input name="nombre" required maxlength="80" autocomplete="name">')}
      <div class="cu-bien__dos">${campo('País', `<select name="pais" required>${PAISES.map(([n, c]) => `<option value="${esc(n)}" data-codigo="${c}"${n === 'Panamá' ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`)}
        ${campo('Teléfono (WhatsApp)', '<input name="telefono" required inputmode="tel" autocomplete="tel" maxlength="20" value="+507 " pattern="\\+?[0-9 ()\\-]{7,20}">')}</div>
      ${conNegocio ? `<p class="cu-bien__neg">Negocio: <b>${esc(nombreNeg)}</b></p>` : campo('Nombre del negocio', '<input name="negocio" required maxlength="80" autocomplete="organization">')}
      <div class="cu-bien__dos">${campo('Tipo de negocio', `<select name="tipo_negocio" required>${opciones(['Restaurante o comida', 'Tienda o comercio', 'Servicios', 'Salud o clínica', 'Belleza', 'Construcción', 'Transporte', 'Profesional independiente', 'Despacho contable', 'Otro'])}</select>`)}
        ${campo('¿Cuántos trabajan?', `<select name="empleados" required>${opciones(['Solo yo', '2 a 5', '6 a 20', '21 a 50', 'Más de 50'])}</select>`)}</div>
      <div class="cu-bien__dos">${campo('¿Tienes contador?', `<select name="contador" required>${opciones(['Sí', 'No', 'Lo estoy buscando', 'Yo soy contador'])}</select>`)}
        ${campo('¿Cómo llevas tus cuentas hoy?', `<select name="como_lleva" required>${opciones(['En Excel', 'En un cuaderno', 'Otro sistema', 'Las lleva mi contador', 'No las llevo'])}</select>`)}</div>
      ${campo('¿Cómo nos conociste?', `<select name="como_nos_conocio">${opciones(['Facebook o Instagram', 'Google', 'Me lo recomendaron', 'WhatsApp', 'Uso Enlaza canales', 'Otro'])}</select>`)}
      <label class="cu-bien__si"><input type="checkbox" name="acepta_contacto" checked> Quiero que Enlaza me escriba por WhatsApp o correo para ayudarme a empezar.</label>
      <p class="dialogo__error" role="alert" id="error-bienvenida"></p>
      <button class="btn btn--tinta btn--ancho">Empezar mi prueba gratis</button>
      <p class="tenue cu-bien__nota">Sin tarjeta. Tus datos son tuyos: solo los usamos para tu cuenta.</p>
    </form>
    <button type="button" class="btn btn--suave btn--ancho" id="otro-correo">Usar otro correo</button>`);
  document.title = 'Bienvenido · Enlaza Cuentas';
  $('[name=nombre]').focus();
  const tel = $('[name=telefono]');
  $('[name=pais]').addEventListener('change', e => {
    const c = e.target.selectedOptions[0]?.dataset.codigo || '+';
    if (/^\+?[0-9]{0,4}\s?$/.test(tel.value.trim() + ' ')) tel.value = c + ' ';
  });
  $('#otro-correo').addEventListener('click', async () => { await db.salir(); entrar(); });
  $('#form-bienvenida').addEventListener('submit', e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target));
    const perfil = { nombre: d.nombre, pais: d.pais, telefono: String(d.telefono).trim(), tipo_negocio: d.tipo_negocio, empleados: d.empleados, contador: d.contador, como_lleva: d.como_lleva, como_nos_conocio: d.como_nos_conocio || '', acepta_contacto: !!d.acepta_contacto };
    if (String(perfil.telefono).replace(/\D/g, '').length < 7) { $('#error-bienvenida').textContent = 'Escribe tu teléfono completo.'; return; }
    enviarEntrada($('button.btn--tinta', e.target), 'Preparando tu cuenta…', $('#error-bienvenida'), async () => {
      if (!conNegocio) { const er = await db.crearNegocio(d.negocio, d.nombre); if (er) return er; }
      const er2 = await db.empezar(perfil); if (er2) return er2;
      location.hash = '#/resumen'; seguir('real');
    });
  });
}
function pedirSegundoPaso() {
  document.body.innerHTML = pantalla(`<h1>Verificación en dos pasos</h1><p>Escribe el código de 6 números de tu app de códigos.</p>
    <form id="form-dos">${campo('Código', '<input name="codigo" inputmode="numeric" autocomplete="one-time-code" required maxlength="7">')}<p class="dialogo__error" role="alert" id="error-dos"></p><button class="btn btn--tinta btn--ancho">Entrar</button></form>
    <button type="button" class="btn btn--suave btn--ancho" id="salir-dos">Usar otra cuenta</button>`);
  document.title = 'Código · Enlaza Cuentas';
  $('[name=codigo]').focus();
  $('#salir-dos').addEventListener('click', async () => { await db.salir(); entrar(); });
  $('#form-dos').addEventListener('submit', e => { e.preventDefault(); const c = new FormData(e.target).get('codigo');
    enviarEntrada($('button', e.target), 'Revisando…', $('#error-dos'), async () => { const r = await db.verificarSegundoPaso(c); if (r.error) return r.error; seguir(r.estado); }); });
}
function seguir(estado) {
  vigilarInactividad();
  if (estado === 'codigo') return pedirSegundoPaso();
  if (estado === 'sin-negocio') return bienvenida();
  if (db.faltaBienvenida()) return bienvenida();
  if (!location.hash.startsWith('#/')) location.hash = '#/resumen';
  render();
}

// ------------------------------------------------------------------ sesión: se cierra sola tras 30 minutos sin uso
const INACTIVO_MS = 30 * 60 * 1000;
let ultimoUso = Date.now();
function vigilarInactividad() {
  if (vigilarInactividad.listo) return; vigilarInactividad.listo = true;
  for (const ev of ['pointerdown', 'keydown', 'scroll', 'visibilitychange']) addEventListener(ev, () => { if (document.visibilityState !== 'hidden') ultimoUso = Date.now(); }, { passive: true });
  setInterval(async () => {
    if (!db.enModoReal() || Date.now() - ultimoUso < INACTIVO_MS) return;
    ultimoUso = Date.now(); await db.guardadoListo(); await db.salir(); history.replaceState(null, '', location.pathname);   // lo pendiente se guarda antes
    entrar('Por seguridad cerramos tu sesión después de 30 minutos sin uso. Vuelve a entrar.');
  }, 30000);
}

// al bajar por la página, el botón del asistente se achica a un círculo para no tapar nada
addEventListener('scroll', () => document.body.classList.toggle('asis-mini', scrollY > 160), { passive: true });

// ------------------------------------------------------------------ arranque
(async () => {
  // no se abre dentro de otra página (el sitio no puede mandar cabeceras que lo impidan): evita que la escondan para engañar con clics
  if (window.top !== window.self && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(location.href)) { document.body.innerHTML = pantalla('<h1>Abre Enlaza Cuentas en su propia pestaña</h1><p>Por seguridad, Enlaza Cuentas no se muestra dentro de otra página.</p><a class="btn btn--tinta btn--ancho" href="./" target="_top">Abrir Enlaza Cuentas</a>'); return; }
  let estado = 'fuera';
  try { estado = await db.iniciar(); } catch (e) { console.error('[cuadre]', e); }
  if (estado === 'sin-cdn' || estado === 'error') { document.body.innerHTML = pantalla('<h1>No se pudo cargar</h1><p>Revisa tu conexión e inténtalo otra vez.</p><button class="btn btn--tinta btn--ancho" id="reintentar">Reintentar</button>'); $('#reintentar').addEventListener('click', () => location.reload()); return; }
  if (estado === 'fuera') return location.hash === '#registro' ? registro() : entrar();
  vigilarInactividad();
  seguir(estado);
  volverDePago();
})();
