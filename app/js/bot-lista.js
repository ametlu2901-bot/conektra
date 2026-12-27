// El menú como lista (la vista de entrada del modo «Con menú»): cada pantalla es un mensaje con sus opciones y se entra
// a cada una como en una carpeta. Edita el mismo B.flujo que el mapa (bot-lienzo.js); la lógica está en bot-menu.js.
import * as M from './bot-menu.js?v=1';
import { RESPUESTAS, HUMANO, MAX_OPCIONES, MAX_FLUJOS, MAX_BOTON, DIAS_CORTOS, idNuevo, idsDe, opcionesDe, salidasDe } from './flujo-motor.js?v=4';
import { listaPagos } from './pagos.js?v=1';

let A = null;                    // { C, bot(), foto, cambio, aviso, problemas, convertido, mostrar, pintarCelular, verMapa }
let fActual = '';                // el flujo que se ve
let ruta = [];                   // por dónde se entró, como carpetas
let llave = '';                  // para que el teléfono siga a la pantalla sin borrar lo que se está probando

export const configurar = api => { A = api; };
export function reiniciar() { fActual = ''; ruta = []; llave = ''; }

const doc = () => A.bot().flujo;
const principal = d => d.flujos.find(f => f.disparador.tipo === 'conversacion') ?? d.flujos[0] ?? null;
function flujo() {
  const d = doc(); if (!d) return null;
  let f = d.flujos.find(x => x.id === fActual);
  if (!f) { f = principal(d); fActual = f?.id ?? ''; ruta = []; }
  return f;
}
const limpio = v => String(v ?? '').trim();
const disparo = f => (f.disparador.tipo === 'palabra'
  ? (f.disparador.palabras.length ? `Si escribe «${f.disparador.palabras.join(', ')}»` : 'Si escribe una palabra…')
  : f.disparador.tipo === 'conversacion' ? 'Cuando te escriben' : 'Solo desde otro paso');
/** La salida que se está editando: la última carpeta, o el arranque en un flujo aparte. */
const lugarActual = f => ruta.at(-1) ?? (f === principal(doc()) ? null : M.INICIO);

// ------------------------------------------------------------------ el teléfono
function seguir(f, forzar = false) {
  const d = doc(), nueva = JSON.stringify([f.id, ruta, d]);
  if (!forzar && nueva === llave) return false;
  llave = nueva;
  const { db } = A.C;
  A.mostrar(M.vistaPrevia(d, f, ruta, { negocio: db.negocio().nombre, nombre: 'Ana Pérez', pagos: db.pagos() }));
  return true;
}

// ------------------------------------------------------------------ dibujar
// (vacío no se ve: `.ml__avisos:empty`; así se puede poner al día mientras se escribe)
const listaAvisos = (fid, pid) => {
  const P = A.problemas().filter(p => p.f === fid && p.p === pid);
  return P.length ? `<ul class="ed__avisos">${P.map(p => `<li class="${p.error ? 'error' : ''}">${A.C.esc(p.texto.replace(/^[^:]+: /, ''))}</li>`).join('')}</ul>` : '';
};
const avisos = (fid, pid) => `<div class="ml__avisos" data-ml-avisos="${pid}">${listaAvisos(fid, pid)}</div>`;
const hayFalta = (f, id) => { const bajo = id ? new Set(M.subarbol(f, id)) : null; return !!bajo && A.problemas().some(p => p.f === f.id && p.error && bajo.has(p.p)); };

/** Una fila que abre una salida (un botón, «Si está cerrado», «Si escribe otra cosa»…). */
function fila(f, pid, clave, nombre, { num = '', resumen = null, menu = '' } = {}) {
  const { esc } = A.C;
  const id = M.destinoDe(f, { p: pid, clave });
  const r = resumen ?? M.resumen(doc(), f, id);
  return `<li class="ml__fila">
    <button type="button" class="ml__op" data-ml-entrar="${pid}|${esc(clave)}">
      ${num ? `<i class="ml__num">${num}</i>` : ''}<span class="ml__txt"><b>${esc(nombre)}</b><small class="ml__tag ml__tag--${r.clase}">${esc(r.texto)}</small></span>
      ${hayFalta(f, id) ? '<i class="falta-dot falta-dot--error" title="Falta algo adentro"></i>' : ''}<span class="ml__ir" aria-hidden="true">›</span>
    </button>${menu}
  </li>`;
}
const menuOpcion = (pid, k, n) => `<details class="ml__menu" name="ml-menu"><summary aria-label="Más acciones">⋯</summary><div>
    <button type="button" data-ml-op="${pid}|${k}|subir"${k ? '' : ' disabled'}>Subir</button>
    <button type="button" data-ml-op="${pid}|${k}|bajar"${k < n - 1 ? '' : ' disabled'}>Bajar</button>
    <button type="button" data-ml-op="${pid}|${k}|duplicar"${n < MAX_OPCIONES ? '' : ' disabled'}>Duplicar</button>
    <button type="button" class="ml__quitar" data-ml-op="${pid}|${k}|quitar">Quitar</button></div></details>`;

const area = (id, campo, valor, etq, ph, max, nombre = false) => `<label class="ed__campo"><span class="ed__etq">${etq}</span>
    <textarea class="ed__texto" id="ml-${id}-${campo}" data-ml-campo="${campo}" data-ml-paso="${id}" rows="2" maxlength="${max}" placeholder="${A.C.esc(ph)}">${A.C.esc(valor)}</textarea></label>
    ${nombre ? `<button type="button" class="enlace-btn ml__insertar" data-ml-insertar="ml-${id}-${campo}">+ Nombre del cliente</button>` : ''}`;

/** Lo que no son botones: otra cosa escrita, una palabra, o que no conteste. */
function otrasSalidas(f, id, p) {
  const extra = salidasDe(p).filter(s => s.clave === 'invalida' || s.clave.startsWith('pal:') || s.clave === 'sinrespuesta');
  const vistas = extra.filter(s => s.destino || s.clave !== 'invalida' || M.ramificado(p));
  if (!vistas.length) return '';
  return `<ul class="ml__lista ml__lista--extra">${vistas.map(s => fila(f, id, s.clave, M.nombreSalida(f, { p: id, clave: s.clave }),
    s.clave === 'invalida' && !s.destino ? { resumen: { clase: 'dato', texto: 'El bot repite la pregunta una vez' } } : {})).join('')}</ul>`;
}

function cuerpo(f, id, saludo) {
  const { esc, I } = A.C, p = f.pasos[id];
  if (p.tipo === 'mensaje') return area(id, 'texto', p.texto, 'El bot le contesta', 'Ej.: Nuestros precios empiezan en $10.', 4000, true);
  if (p.tipo === 'pregunta' && M.ramificado(p)) {
    const n = p.opciones.length;
    return `${area(id, 'texto', p.texto, saludo ? 'Saludo · lo primero que recibe tu cliente' : 'El mensaje', saludo ? '¡Hola! Gracias por escribir a {negocio}. Elige una opción.' : 'Ej.: ¿Qué quieres ver?', 1000, true)}
      <p class="ml__rot">Opciones</p>
      ${n ? `<ul class="ml__lista">${p.opciones.map((o, k) => fila(f, id, 'op:' + k, limpio(o.titulo) || 'Sin nombre', { num: k + 1, menu: menuOpcion(id, k, n) })).join('')}</ul>`
        : '<p class="tenue">Agrega tu primera opción, por ejemplo: Precios.</p>'}
      <button type="button" class="ops4__agregar" data-ml-op-mas="${id}"${n >= MAX_OPCIONES ? ' disabled' : ''}>${I.mas} Agregar opción (${n} de ${MAX_OPCIONES})</button>
      <p class="ml__nota">${n <= 3 ? 'Tu cliente las ve como botones.' : 'Con 4 o más, tu cliente las ve en «Ver opciones».'}</p>
      ${otrasSalidas(f, id, p)}`;
  }
  if (p.tipo === 'pregunta') {
    const botones = p.respuesta === 'opciones';
    return `${area(id, 'texto', p.texto, 'La pregunta', 'Ej.: ¿Para qué fecha lo necesitas?', 1000, true)}
      ${botones ? `<div class="ed__campo"><span class="ed__etq">Botones (todos siguen igual)</span>${p.opciones.map((o, k) => `<input class="ed__input" data-ml-boton="${id}|${k}" value="${esc(o.titulo)}" maxlength="24" placeholder="Botón ${k + 1}" aria-label="Botón ${k + 1}">`).join('')}</div>`
        : `<label class="ed__campo"><span class="ed__etq">Qué te responde</span><select class="ed__input" data-ml-campo="respuesta" data-ml-paso="${id}">${RESPUESTAS.filter(([v]) => v !== 'opciones').map(([v, n]) => `<option value="${v}"${p.respuesta === v ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`}
      <p class="ml__nota">Cuando responde, el bot sigue con lo de abajo.</p>
      ${otrasSalidas(f, id, p)}`;
  }
  if (p.tipo === 'humano') return `${area(id, 'texto', p.texto, 'Le escribe antes de pasarte el chat (opcional)', HUMANO, 1000)}
      <label class="ed__campo"><span class="ed__etq">¿A quién? (opcional)</span><input class="ed__input" data-ml-campo="equipo" data-ml-paso="${id}" value="${esc(p.equipo)}" maxlength="60" placeholder="Ej.: Ventas"></label>
      <p class="ml__nota">Te avisa en Inicio y el bot se calla 12 horas en ese chat.</p>`;
  if (p.tipo === 'pagos') return `${area(id, 'texto', p.texto, 'Antes de tus cuentas (opcional)', 'Ej.: Puedes pagarnos así:', 1000)}${listaPagos(A.C)}`;
  if (p.tipo === 'horario') {
    const hora = (c, etq) => `<label class="ed__campo"><span class="ed__etq">${etq}</span><input class="ed__input" type="time" data-ml-campo="${c}" data-ml-paso="${id}" value="${esc(p[c])}"></label>`;
    return `<div class="ml__dias" role="group" aria-label="Días que atiendes">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-ml-dia="${id}|${d}" aria-pressed="${p.dias.includes(d)}">${DIAS_CORTOS[d]}</button>`).join('')}</div>
      <div class="ml__horas">${hora('desde', 'Desde')}${hora('hasta', 'Hasta')}</div>
      <ul class="ml__lista">${fila(f, id, 'sig', 'Si está abierto')}${fila(f, id, 'cerrado', 'Si está cerrado')}</ul>`;
  }
  if (p.tipo === 'esperar') return `<p class="ml__nota">El bot espera ${p.cantidad} ${p.unidad} y sigue. <button type="button" class="enlace-btn" data-ml-mapa="${id}">Cambiar en el mapa</button></p>`;
  if (p.tipo === 'ir') return `<label class="ed__campo"><span class="ed__etq">Sigue en</span><select class="ed__input" data-ml-campo="flujo" data-ml-paso="${id}"><option value="">Elige</option>${doc().flujos.filter(x => x.id !== f.id).map(x => `<option value="${x.id}"${p.flujo === x.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>`;
  return `<p class="ml__nota">Paso avanzado: revisa reglas antes de seguir. <button type="button" class="enlace-btn" data-ml-mapa="${id}">Editarlo en el mapa</button></p>
    <ul class="ml__lista">${salidasDe(p).map(s => fila(f, id, s.clave, s.etiqueta || 'Sigue')).join('')}</ul>`;
}

const TITULO = { mensaje: 'Responde', pregunta: 'Pregunta', humano: 'Pasa a una persona', pagos: 'Manda formas de pago', horario: 'Revisa tu horario', esperar: 'Espera', ir: 'Va a otra parte', condicion: 'Paso avanzado' };
function tarjeta(f, id, i, saludo) {
  const { I } = A.C, p = f.pasos[id];
  return `${i ? '<p class="ml__luego">Y después</p>' : ''}
    <section class="ml__card${saludo ? ' ml__card--saludo' : ''}">
      ${i ? `<header><b>${TITULO[p.tipo]}</b><button type="button" class="icono-btn" data-ml-quitar="${i}" aria-label="Quitar este paso" title="Quitar este paso">${I.basura}</button></header>`
        : p.tipo === 'horario' ? '<header><b>Primero revisa tu horario</b></header>' : ''}
      ${avisos(f.id, id)}${cuerpo(f, id, saludo)}
    </section>`;
}

const ACCIONES = [['mensaje', 'Responder', 'enviar'], ['menu', 'Más opciones', 'ramas'], ['humano', 'Una persona', 'soporte']];
const OTRAS = [['dato', 'Pedir un dato', 'pregunta'], ['pagos', 'Mandar formas de pago', 'pago'], ['horario', 'Revisar horario', 'calendario']];
/** «Cuando lo toca…»: el nombre del botón y qué pasa. */
function elegirAccion(f, lugar) {
  const { esc, I } = A.C, id = M.destinoDe(f, lugar), actual = M.accionDe(f.pasos[id]);
  const k = lugar.clave.startsWith('op:') ? Number(lugar.clave.slice(3)) : -1;
  const o = k >= 0 ? f.pasos[lugar.p]?.opciones[k] : null;
  const boton = ([v, n, ico]) => `<button type="button" data-ml-accion="${v}" aria-pressed="${actual === v}">${I[ico]}<span>${n}</span></button>`;
  return `<section class="ml__card">
    ${o ? `<label class="ed__campo"><span class="ed__etq">Nombre del botón <small data-ml-cuenta>${o.titulo.length}/${MAX_BOTON}</small></span><input class="ed__input" id="ml-titulo" data-ml-titulo="${lugar.p}|${k}" value="${esc(o.titulo)}" maxlength="24" placeholder="Ej.: Precios" autocomplete="off"></label>` : ''}
    <p class="ed__etq">${o ? 'Cuando lo toca…' : lugar.p ? 'Cuando pasa esto…' : 'Qué contesta'}</p>
    <div class="ml__acciones" role="group">${ACCIONES.map(boton).join('')}</div>
    <details class="ml__otras"${OTRAS.some(x => x[0] === actual) ? ' open' : ''}><summary>Otras acciones</summary><div class="ml__acciones" role="group">${OTRAS.map(boton).join('')}</div></details>
    ${actual && actual !== 'menu' ? `<button type="button" class="enlace-btn ml__borrar" data-ml-quitar="0">Quitar la respuesta</button>` : ''}
  </section>`;
}

const DESPUES = [['mensaje', 'Otro mensaje'], ['dato', 'Pedir un dato'], ['humano', 'Pasar a una persona'], ['pagos', 'Formas de pago'], ['menu', 'Mostrar opciones']];

export function lista() {
  const { esc, I } = A.C, d = doc(), f = flujo();
  if (!f) return '<div class="ml"><p class="tenue">Todavía no hay menú.</p></div>';
  ruta = M.limpiarRuta(f, ruta);
  seguir(f);
  const esPrincipal = f === principal(d), lugar = lugarActual(f);
  const migas = ruta.length
    ? `<nav class="ml__migas" aria-label="Dónde estás"><button type="button" data-ml-volver="0">‹ ${esPrincipal ? 'Menú' : esc(disparo(f))}</button>${ruta.map((h, i) => `<i>›</i>${i < ruta.length - 1
        ? `<button type="button" data-ml-volver="${i + 1}">${esc(M.nombreSalida(f, h))}</button>` : `<b data-ml-aqui>${esc(M.nombreSalida(f, h))}</b>`}`).join('')}</nav>`
    : esPrincipal ? '<header class="ml__cab"><h2>Tu menú</h2><p>Toca una opción para cambiar lo que contesta.</p></header>'
      : `<nav class="ml__migas"><button type="button" data-ml-flujo="${principal(d).id}">‹ Menú</button></nav>
        <section class="ml__card"><label class="ed__campo"><span class="ed__etq">Palabras que lo activan (separadas por comas)</span><input class="ed__input" id="ml-palabras" data-ml-palabras value="${esc((f.disparador.palabras ?? []).join(', '))}" maxlength="400" placeholder="precio, cuánto cuesta"></label>
          <button type="button" class="enlace-btn ml__borrar" data-ml-flujo-borrar>Borrar esta palabra y lo que contesta</button></section>`;

  const ids = M.cadena(f, lugar ?? M.INICIO), ultimo = f.pasos[ids.at(-1)];
  const pasos = ids.map((id, i) => tarjeta(f, id, i, !i && esPrincipal && !ruta.length)).join('');
  const vacio = !ids.length && !lugar ? `<section class="ml__card ml__vacio"><b>Tu menú está vacío</b><p>Empieza con un saludo y las opciones que más te piden.</p>
      <button type="button" class="btn btn--tinta" data-ml-accion="menu">${I.mas} Crear mi menú</button></section>` : '';
  const despues = ultimo && !M.ramificado(ultimo) && !M.termina(ultimo)
    ? `<details class="ml__despues"><summary>${I.mas} Y después…</summary><div>${DESPUES.map(([v, n]) => `<button type="button" data-ml-despues="${v}">${n}</button>`).join('')}</div></details>` : '';
  const otros = d.flujos.filter(x => x !== principal(d));
  const palabras = !ruta.length && esPrincipal ? `<p class="ml__rot">Otras formas de empezar</p>
      ${otros.length ? `<ul class="ml__lista">${otros.map(x => `<li class="ml__fila"><button type="button" class="ml__op" data-ml-flujo="${x.id}">
        <span class="ml__txt"><b>${esc(disparo(x))}</b><small class="ml__tag ml__tag--${M.resumen(d, x, x.inicio).clase}">${esc(M.resumen(d, x, x.inicio).texto)}</small></span><span class="ml__ir" aria-hidden="true">›</span></button></li>`).join('')}</ul>` : ''}
      <button type="button" class="ops4__agregar" data-ml-flujo-nuevo${d.flujos.length >= MAX_FLUJOS ? ' disabled' : ''}>${I.mas} Si escribe una palabra…</button>` : '';

  return `<div class="ml" id="ml">
    ${A.convertido() ? `<p class="fl5__aviso">${I.info}<span>Este es el menú que ya tienen tus clientes. Lo que cambies no les llega hasta que publiques.</span></p>` : ''}
    ${migas}
    ${lugar ? elegirAccion(f, lugar) : ''}
    ${lugar && !ids.length ? '<p class="ml__nota">Elige arriba qué pasa.</p>' : ''}
    ${pasos}${vacio}${despues}${palabras}
    ${!ruta.length && esPrincipal ? '<p class="ml__nota">Si tu cliente escribe «menú», vuelve al principio.</p>' : ''}
  </div>`;
}

// ------------------------------------------------------------------ eventos (los llama bot-flujo.js; true = ya se atendió)
const subir = () => setTimeout(() => { const el = A.C.$('#ml'); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' }); }, 0);
const enfocar = sel => setTimeout(() => { const el = A.C.$(sel); if (el && !el.value) el.focus(); }, 30);
const ir = () => { A.dibujar(); subir(); };
function cambiar(hacer) { A.foto(); const r = hacer(); A.cambio(); return r; }
/** Pregunta antes de botar pasos. */
function seguro(n, titulo, hacer) {
  if (!n) return hacer();
  A.C.dialogo(titulo, `<p>Se ${n === 1 ? 'borra 1 cosa que armaste' : `borran ${n} cosas que armaste`} ahí adentro. Puedes deshacerlo.</p>`, () => { hacer(); }, 'Continuar');
}

export function click(t) {
  const d = t.dataset, f = flujo(); if (!f) return false;
  // tocar un botón en el teléfono abre esa opción aquí
  if (d.flCelOp !== undefined) {
    const [, pid, k] = d.flCelOp.split(':');
    const g = doc().flujos.find(x => x.pasos[pid]), p = g?.pasos[pid];
    const o = p && M.ramificado(p) ? opcionesDe(pid, p)[Number(k)] : null;
    const base = o ? M.rutaA(g, pid) : null;
    if (!base) return false;
    fActual = g.id; ruta = [...base, { p: pid, clave: 'op:' + o.i }]; ir(); return true;
  }
  if (t.hasAttribute('data-fl-cel-reiniciar')) { seguir(f, true); A.pintarCelular(); return true; }
  if (d.mlEntrar) { const [p, clave] = d.mlEntrar.split('|'); ruta = [...ruta, { p, clave }]; ir(); return true; }
  if (d.mlVolver !== undefined) { ruta = ruta.slice(0, +d.mlVolver); ir(); return true; }
  if (d.mlAccion) {
    const lugar = lugarActual(f) ?? M.INICIO, accion = d.mlAccion;
    if (M.accionDe(f.pasos[M.destinoDe(f, lugar)]) === accion) return true;
    seguro(M.sePierde(f, lugar), '¿Cambiar lo que pasa?', () => {
      cambiar(() => M.cambiarAccion(doc(), f, lugar, accion));
      enfocar('#ml textarea');
    });
    return true;
  }
  if (d.mlDespues) {
    const ultimo = M.cadena(f, lugarActual(f) ?? M.INICIO).at(-1); if (!ultimo) return true;
    const id = cambiar(() => M.agregarPaso(doc(), f, { p: ultimo, clave: 'sig' }, d.mlDespues));
    if (id) enfocar(`#ml-${id}-texto`); else A.aviso('No caben más pasos aquí', true);
    return true;
  }
  if (d.mlQuitar !== undefined) {
    const lugar = lugarActual(f) ?? M.INICIO, i = +d.mlQuitar;
    const paso = i ? { p: M.cadena(f, lugar)[i - 1], clave: 'sig' } : lugar;
    const id = M.destinoDe(f, paso); if (!id) return true;
    seguro(M.ramificado(f.pasos[id]) ? M.sePierde(f, paso) : 0, '¿Quitar este paso?', () => { cambiar(() => M.quitarPaso(f, paso)); A.aviso('Quitado. Puedes deshacerlo.'); });
    return true;
  }
  if (d.mlOpMas) {
    const p = f.pasos[d.mlOpMas]; if (!p || p.opciones.length >= MAX_OPCIONES) return true;
    A.foto(); const k = M.agregarOpcion(p); ruta = [...ruta, { p: d.mlOpMas, clave: 'op:' + k }]; A.cambio(); subir(); enfocar('#ml-titulo');
    return true;
  }
  if (d.mlOp) {
    const [pid, ks, que] = d.mlOp.split('|'), k = Number(ks), o = f.pasos[pid]?.opciones[k]; if (!o) return true;
    if (que === 'subir' || que === 'bajar') cambiar(() => M.moverOpcion(f, pid, k, que === 'subir' ? -1 : 1));
    else if (que === 'duplicar') { if (!cambiar(() => M.duplicarOpcion(doc(), f, pid, k))) A.aviso('No caben más pasos', true); }
    else {
      const nombre = limpio(o.titulo) || `Opción ${k + 1}`;
      seguro(o.sig ? M.subarbol(f, o.sig).length : 0, `¿Quitar «${nombre}»?`, () => { cambiar(() => M.quitarOpcion(f, pid, k)); A.aviso(`Quitaste «${nombre}». Puedes deshacerlo.`); });
    }
    return true;
  }
  if (d.mlDia) {
    const [pid, n] = d.mlDia.split('|'), p = f.pasos[pid], dia = Number(n);
    cambiar(() => { p.dias = p.dias.includes(dia) ? p.dias.filter(x => x !== dia) : [...p.dias, dia].sort((a, b) => a - b); });
    return true;
  }
  if (d.mlFlujo) { fActual = d.mlFlujo; ruta = []; ir(); return true; }
  if (t.hasAttribute('data-ml-flujo-nuevo')) {
    const D = doc(); if (D.flujos.length >= MAX_FLUJOS) return true;
    A.foto();
    const id = idNuevo(idsDe(D));
    D.flujos.push({ id, nombre: `Palabra ${D.flujos.length}`, disparador: { tipo: 'palabra', palabras: [], exacta: false }, inicio: null, pasos: {} });
    fActual = id; ruta = []; A.cambio(); subir(); enfocar('#ml-palabras');
    return true;
  }
  if (t.hasAttribute('data-ml-flujo-borrar')) {
    A.C.dialogo('¿Borrar esta palabra?', '<p>Se borra con lo que contesta. Puedes deshacerlo.</p>', () => {
      cambiar(() => {
        const D = doc();
        D.flujos = D.flujos.filter(x => x.id !== f.id);
        D.flujos.forEach(g => Object.values(g.pasos).forEach(p => { if (p.tipo === 'ir' && p.flujo === f.id) p.flujo = ''; }));
        fActual = ''; ruta = [];
      });
    }, 'Borrar');
    return true;
  }
  if (d.mlInsertar) {
    const campo = A.C.$('#' + d.mlInsertar); if (!campo) return true;
    const a = campo.selectionStart ?? campo.value.length;
    campo.setRangeText('{nombre}', a, campo.selectionEnd ?? a, 'end'); campo.dispatchEvent(new Event('input', { bubbles: true })); campo.focus(); return true;
  }
  if (d.mlMapa) { A.verMapa(f.id, d.mlMapa); return true; }
  return false;
}

/** Escribir: cambia el borrador sin redibujar (no se pierde el foco) y el teléfono lo va mostrando. */
export function entrada(t) {
  const d = t.dataset, f = flujo(); if (!f) return false;
  const boton = d.mlTitulo ?? d.mlBoton;
  if (boton === undefined && d.mlCampo === undefined && d.mlPalabras === undefined) return false;
  A.foto(true);
  if (boton !== undefined) {
    const [pid, k] = boton.split('|'), o = f.pasos[pid]?.opciones[+k]; if (!o) return true;
    o.titulo = t.value;
    const cuenta = A.C.$('[data-ml-cuenta]'); if (cuenta && d.mlTitulo) cuenta.textContent = `${t.value.length}/${MAX_BOTON}`;
    const aqui = A.C.$('[data-ml-aqui]'); if (aqui && d.mlTitulo) aqui.textContent = t.value.trim() || `Opción ${+k + 1}`;
  } else if (d.mlPalabras !== undefined) f.disparador.palabras = t.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 20);
  else {
    const p = f.pasos[d.mlPaso]; if (!p) return true;
    p[d.mlCampo] = t.value;
    if (t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
  }
  A.cambio(false);
  document.querySelectorAll('[data-ml-avisos]').forEach(el => { el.innerHTML = listaAvisos(f.id, el.dataset.mlAvisos); });
  seguir(f); A.pintarCelular();
  return true;
}

/** Llevar al dueño a lo que falta: 'fl:<flujo>:<paso>'. */
export function elegir(sel) {
  const [, fid, pid] = sel.split(':');
  const g = doc().flujos.find(x => x.id === fid) ?? flujo(); if (!g) return;
  fActual = g.id; ruta = (pid && M.rutaA(g, pid)) || [];
  A.dibujar(); subir();
}
