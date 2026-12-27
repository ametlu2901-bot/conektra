// El modo con IA como una línea de tiempo: cada sección del negocio es una tarjeta que se abre ahí mismo, con la
// pregunta que toca, un cuadro para contestar con sus palabras y, si prefiere, los campos. Lo que la IA entiende se
// muestra antes de guardar. No es el bot de WhatsApp (ese se prueba en la vista previa): aquí habla el dueño.
import * as Imp from './bot-importar.js?v=2';
import { norm } from './bot-importar.js?v=2';
import * as Ch from './bot-charla.js?v=2';
import * as P from './bot-pasos.js?v=5';
import * as Pr from './bot-productos.js?v=2';
import * as Tq from './bot-toques.js?v=1';
import { guiaTema, EJEMPLO_GIRO } from './bot-guia.js?v=6';
import { ACEPTA, ACEPTA_CATALOGO, MAX_ARCHIVOS } from './archivo-bot.js?v=10';

// lo que presta bot-flujo.js: datos, guardado, lectura, los campos de cada sección y la publicación
let A = null;
const TOQUES = () => ({ dias: '', desde: '09:00', hasta: '18:00', pagos: [], datos: {} });
const NUEVA = () => ({ abierta: null, omitidas: [], saltadas: [], hechas: [], propuesta: null, escrito: {}, aclarando: '', mas: false, toques: TOQUES() });
let S = NUEVA();
let modo = {};                  // por sección: 'contar' (una pregunta) o 'campos' (uno por uno)
let leyendo = '', fallo = null, aviso = '', importando = false;
let editando = null, buscado = '';  // productos: la fila abierta y lo que se busca en la lista
let pintada = '';               // la última sección que se dibujó abierta: solo una recién abierta entra con movimiento

const clave = () => `enlaza-bot-linea-${A.db.negocio().id || 'demo'}`;
function guardar() {
  try { localStorage.setItem(clave(), JSON.stringify(S)); } catch (_) { /* sin almacenamiento: dura hasta recargar */ }
}

/** Las secciones con su estado, según el borrador de ahora. */
export function lista() {
  return P.pasos(A.K(), A.temas(), { negocio: A.db.negocio().nombre, omitidas: S.omitidas, hechas: S.hechas, activo: A.db.bot().activo, cambios: A.hayCambios() });
}
/** Al entrar al editor: se vuelve donde se quedó, con lo omitido y lo que estaba por revisar. */
export function iniciar(api) {
  A = api;
  let antes = null;
  try { antes = JSON.parse(localStorage.getItem(clave()) || 'null'); } catch (_) { /* se empieza de nuevo */ }
  S = { ...NUEVA(), ...(antes ?? {}) };
  modo = {}; leyendo = ''; fallo = null; aviso = ''; importando = false; pintada = ''; editando = null; buscado = '';
  if (S.abierta === null) S.abierta = queSigue();                                              // la primera vez
}
/** La que toca: solo lo necesario. Lo opcional queda plegado en «Mejorar respuestas» y lo abre quien quiera. */
function queSigue(desde = '') {
  const id = P.siguienteSeccion(lista().filter(s => !s.opcional), desde, S.omitidas);
  return id === 'publicar' ? '' : id;
}
export const abierta = () => S.abierta || '';
/** Los datos propuestos que esperan respuesta (para las casillas y opciones de la revisión). */
export const items = () => S.propuesta?.items ?? null;
/** Lo marcado en la revisión cambió: que quede guardado aunque se cierre la pantalla. */
export const recordar = () => guardar();

const lleno = v => String(v ?? '').trim().length > 0;
const nombreDe = id => P.SECCIONES.find(s => s.id === id)?.nombre ?? 'Tu negocio';
const enAngosto = () => window.matchMedia('(max-width: 1000px)').matches;
const juntar = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '');
const pagos = () => A.db.pagos();
/** La pregunta que toca en la sección. Si está vacía y la habían omitido, al abrirla se le vuelve a mostrar. */
function pregunta(s) {
  const K = A.K();
  return Ch.preguntaDe(s.id, K, { pagos: pagos(), saltadas: S.saltadas })
    ?? (s.resumen ? null : Ch.preguntaDe(s.id, K, { pagos: pagos() }));
}
const GENERAL = {
  negocio: ['¿A qué se dedica tu negocio?', 'Ej.: Tengo una cafetería. Abrimos de lunes a viernes de 8 a 5 y el café cuesta $3.'],
  productos: ['¿Quieres agregar o cambiar algún producto?', 'Ej.: Ahora el café cuesta $3.25 y sumamos galletas a $2'],
  sucursales: ['¿Cambió tu horario o tu dirección?', 'Ej.: Ahora abrimos sábados de 9 a 1'],
  delivery: ['¿Cambió algo de tus entregas?', 'Ej.: Ahora el envío cuesta $4'],
  pagos: ['¿Quieres sumar otra forma de pago?', 'Ej.: También aceptamos tarjeta'],
  extras: ['¿Algo más que deba saber tu bot?', 'Ej.: Tenemos estacionamiento y damos factura fiscal'],
};

// ------------------------------------------------------------------ pantalla
const CHEVRON = '<svg class="ln__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const hecho = s => s.estado === 'completado' || s.estado === 'noaplica';
// «falta» solo se marca cuando ya hay algo hecho: a un negocio nuevo no se le llena la pantalla de avisos
const falta = (s, L, aqui) => !aqui && !s.opcional && !hecho(s) && L.some(x => x.estado === 'completado');
const punto = (s, L, aqui) => (s.estado === 'completado' ? A.I.check : s.estado === 'noaplica' ? '–' : falta(s, L, aqui) ? '!' : '');
// lo que hace tocar la fila: con lo que ya está, un lápiz; con lo que falta, qué hacer
const accion = s => (hecho(s) ? A.I.lapiz : s.estado === 'revisar' ? 'Revisar' : s.opcional ? 'Configurar' : 'Agregar');
const estado = s => (hecho(s) ? '' : P.estadoCorto(s));
const titulo = (s, aqui) => (!aqui && hecho(s) ? s.corto : s.pregunta);
function insignia(s, aqui) {
  if (aqui && S.propuesta?.seccion === s.id) return ['revisar', 'Por revisar'];
  if (aqui) return ['curso', P.ESTADOS.curso];
  if (s.estado === 'pendiente' && s.opcional) return ['opcional', 'Opcional'];
  return [s.estado, P.ESTADOS[s.estado]];
}
// lo que ya está (o no aplica) se ve por su marca: la etiqueta solo estorba
const chapa = (s, aqui) => { const [c, t] = insignia(s, aqui); return `<em class="ln__chapa ln__chapa--${c}" data-ln-chapa${!aqui && hecho(s) ? ' hidden' : ''}>${t}</em>`; };

const clases = (s, L, aqui) => `ln__paso ln__paso--${s.estado}${aqui ? ' ln__paso--aqui' : ''}${falta(s, L, aqui) ? ' ln__paso--falta' : ''}`;
function fila(s, L) {
  const aqui = S.abierta === s.id;
  return `<li class="${clases(s, L, aqui)}" data-ln-paso="${s.id}">
    <i class="ln__punto" aria-hidden="true" data-ln-punto>${punto(s, L, aqui)}</i>
    <section class="ln__caja" aria-label="${s.pregunta}">
      <h3><button type="button" class="ln__fila" data-ln-abrir="${s.id}" aria-expanded="${aqui}">
        <span class="ln__txt"><span class="ln__nombre"><b data-ln-titulo>${titulo(s, aqui)}</b>${chapa(s, aqui)}</span><small><em data-ln-estado>${estado(s)}</em><span data-ln-resumen>${A.esc(s.resumen || s.desc)}</span></small></span>
        ${aqui ? CHEVRON : `<span class="ln__accion${hecho(s) ? ' ln__accion--lapiz' : ''}" data-ln-accion aria-hidden="true">${accion(s)}</span>`}</button></h3>
      ${aqui ? `<div class="ln__cuerpo${pintada === s.id ? '' : ' ln__cuerpo--entra'}">${cuerpo(s)}</div>` : ''}
    </section></li>`;
}

export function html() {
  const L = lista();
  const grupos = P.GRUPOS.map((g, i) => {
    const suyas = L.filter(s => g.ids.includes(s.id));
    // lo plegado se abre solo si se está en una de ellas o si algo ahí necesita una mirada
    const ver = !g.plegable || S.mas || g.ids.includes(S.abierta) || suyas.some(s => s.estado === 'revisar');
    const cab = g.plegable
      ? `<button type="button" class="ln__mas" id="ln-grupo-${i}" data-ln-mas aria-expanded="${ver}"><span><b>${g.titulo}</b><small>${g.nota}</small></span>${CHEVRON}</button>`
      : `<div class="ln__rotulo"><p id="ln-grupo-${i}">${g.titulo}</p></div>`;
    return `<div class="ln__grupo">${cab}${ver ? `<ol class="ln__lista" aria-labelledby="ln-grupo-${i}">${suyas.map(s => fila(s, L)).join('')}</ol>` : ''}</div>`;
  }).join('');
  const cab = cabecera(L);
  pintada = S.abierta || '';
  return `<div class="gw ia4 ln">
    <div class="gw__scroll" id="gw-scroll" data-paso="linea"><div class="ln__hoja">
      <header class="ln__cab">
        <h2 id="gw-titulo" tabindex="-1">${cab.completa ? 'Tu bot está preparado' : 'Prepara tu bot'}</h2>
        <div class="ln__avance${cab.completa ? '' : ' ln__avance--falta'}" data-ln-cab>${cab.html}</div>
      </header>
      ${A.importarHtml(importando)}
      ${aviso ? `<p class="ln__aviso" role="status">✨ ${A.esc(aviso)}</p>` : ''}
      ${grupos}
    </div></div>
    <button type="button" class="btn btn--tinta ln__flota" data-probar>${A.I.play} Probar mi bot</button>
  </div>`;
}

/** Cuánto sabe ya el bot y, si algo necesita una mirada, la tarjeta que lleva directo. */
function cabecera(L) {
  const problemas = A.problemas(), pend = P.pendientesDe(L, A.K(), problemas);
  const a = titular(L, pend.length, problemas.filter(p => p.error).length);
  const primero = pend.find(p => p.id !== S.abierta);
  return { completa: a.completa, html: `<p>${a.texto}</p>
    ${a.completa ? '' : `<span class="ln__barra" role="progressbar" aria-label="Datos básicos listos" aria-valuemin="0" aria-valuemax="${a.total}" aria-valuenow="${a.hechos}"><i style="width:${Math.round(a.hechos / a.total * 100)}%"></i></span>`}
    ${a.nota ? `<em class="ln__nota">${a.nota}</em>` : ''}
    ${primero ? `<div class="ln__urge"><span><b>${A.esc(primero.titulo)}</b><small>${A.esc(primero.texto)}</small></span>
      <button type="button" class="btn btn--mini btn--tinta" data-ln-revisar="${primero.id}">${primero.boton}</button></div>` : ''}` };
}

const titular = (L, revisar, faltan) => P.titularDe(L, revisar, faltan);

function cuerpo(s) {
  if (s.id === 'publicar') return A.publicarHtml();
  if (s.id === 'productos') return productos(s);
  if (s.id === 'personalidad' || s.id === 'atencion') {
    return `${A.ajustesHtml(s.id)}<div class="ln__acc ln__acc--fin"><button type="button" class="btn btn--tinta" data-ln-seguir="${s.id}">${s.estado === 'completado' ? 'Listo' : 'Así está bien, continuar'} →</button></div>`;
  }
  // se decide al abrirla (no cambia mientras escribe): con lo que falta, la pregunta; si ya está, sus campos
  modo[s.id] ??= !s.resumen || (s.id !== 'extras' && s.id !== 'negocio' && pregunta(s)) ? 'contar' : s.id === 'negocio' ? 'contar' : 'campos';
  if (modo[s.id] === 'campos' && !(S.propuesta?.seccion === s.id)) return campos(s);
  // el horario y las formas de pago se contestan con botones; escribirlo queda para quien lo prefiera
  const q = pregunta(s);
  if (modo[s.id] === 'contar' && !S.aclarando && !S.propuesta && leyendo !== s.id && (q?.id === 'horario' || q?.id === 'pagos')) return toques(q);
  return contar(s);
}

const chip = (attr, marcado, texto) => `<button type="button" ${attr} aria-pressed="${marcado}">${marcado ? A.I.check : ''}<span>${A.esc(texto)}</span></button>`;
/** Lo que va a quedar guardado, para que nadie tema equivocarse. */
function muestra(que) {
  const T = S.toques;
  const lineas = que === 'horario' ? [Tq.fraseHorario(T)].filter(Boolean) : Tq.pagosDe(T.pagos, T.datos).pagos.map(p => `${p.titulo}: ${p.detalle}`);
  return lineas.length ? `<small>Tu bot va a saber:</small>${lineas.map(l => `<span>${A.esc(l)}</span>`).join('')}` : '';
}
function toques(q) {
  const { esc } = A, T = S.toques, horario = q.id === 'horario', id = horario ? 'sucursales' : 'pagos';
  const cuerpoToques = horario
    ? `<div class="ln__preg"><b>${esc(q.texto)}</b></div>
      <div class="ln__toques" role="group" aria-label="Días">${Tq.DIAS.map(([v, n]) => chip(`data-ln-dias="${v}"`, T.dias === v, n)).join('')}</div>
      <div class="ln__horas"><label class="ed__campo"><span class="ed__etq">Abres</span><input class="ed__input" type="time" data-ln-hora="desde" value="${esc(T.desde)}"></label>
        <label class="ed__campo"><span class="ed__etq">Cierras</span><input class="ed__input" type="time" data-ln-hora="hasta" value="${esc(T.hasta)}"></label></div>`
    : `<div class="ln__preg"><p>Toca todas las que aceptes.</p></div>
      <div class="ln__toques" role="group" aria-label="Formas de pago">${Tq.PAGOS.map(p => chip(`data-ln-pago="${p.id}"`, T.pagos.includes(p.id), p.nombre)).join('')}</div>
      ${Tq.PAGOS.filter(p => p.pide && T.pagos.includes(p.id)).map(p => `<label class="ed__campo"><span class="ed__etq">${p.pide}</span><input class="ed__input" data-ln-dato="${p.id}" value="${esc(T.datos[p.id] ?? '')}" maxlength="200" placeholder="Ej.: ${esc(p.ejemplo)}" autocomplete="off"></label>`).join('')}`;
  return `${cuerpoToques}
    <p class="ln__muestra" data-ln-muestra aria-live="polite">${muestra(q.id)}</p>
    ${!horario && q.no ? `<div class="ln__rapidas"><button type="button" data-ln-decir="noaplica">${esc(q.no)}</button></div>` : ''}
    <div class="ln__acc">
      <button type="button" class="enlace-btn" data-ln-modo="escribir">Escribirlo con mis palabras</button>
      <span class="ln__sep"></span>
      <button type="button" class="enlace-btn ln__omitir" data-ln-omitir="${id}">Ahora no</button>
      <button type="button" class="btn btn--tinta" data-ln-toques="${q.id}">Guardar y seguir →</button>
    </div>`;
}
/** Lo que se escribe en esos campos: se recuerda y cambia la muestra, sin redibujar. */
export function toco(campo) {
  if (campo.dataset.lnHora) S.toques[campo.dataset.lnHora] = campo.value;
  else S.toques.datos[campo.dataset.lnDato] = campo.value;
  guardar();
  const m = A.$('[data-ln-muestra]'); if (m) m.innerHTML = muestra(campo.dataset.lnHora ? 'horario' : 'pagos');
}
function guardarToques(que) {
  const T = S.toques, K = A.K();
  if (que === 'horario') {
    const frase = Tq.fraseHorario(T);
    if (!frase) return A.aviso(T.dias ? 'Pon a qué hora abres y cierras.' : 'Elige qué días abres.', true);
    A.foto();
    const s = K.sucursales[0] ?? (K.sucursales[0] = { nombre: '', direccion: '', horario: '', mapa: '' });
    s.horario = frase;
  } else {
    const { pagos: nuevos, falta: sinDato } = Tq.pagosDe(T.pagos, T.datos);
    if (sinDato) return A.aviso(`Falta el dato de ${sinDato}.`, true);
    if (!nuevos.length) return A.aviso('Toca cómo te pagan o elige «No doy formas de pago».', true);
    for (const p of nuevos) A.db.agregarPago(p);
  }
  const id = que === 'horario' ? 'sucursales' : 'pagos';
  S.toques = TOQUES(); S.omitidas = S.omitidas.filter(x => x !== id); aviso = '';
  A.cambiaron();
  despuesDeGuardar(id);
}

function campos(s) {
  const avisos = A.problemas().filter(p => !p.vacio && P.seccionDeTema(p.tema) === s.id).map(p => `<li class="${p.error ? 'error' : ''}">${A.esc(p.texto)}</li>`).join('');
  return `${avisos ? `<ul class="ed__avisos">${avisos}</ul>` : ''}
    ${A.campos(s.id)}
    <div class="ln__acc"><button type="button" class="enlace-btn" data-ln-modo="contar">✨ Contarlo con mis palabras</button>
      <button type="button" class="btn btn--tinta" data-ln-seguir="${s.id}">Listo, continuar →</button></div>`;
}

function contar(s) {
  const { esc, I } = A, q = pregunta(s), hay = S.propuesta?.seccion === s.id, leo = leyendo === s.id;
  const [general, ejemplo] = GENERAL[s.id];
  const vacia = !s.resumen;
  // a qué se dedica se pregunta con sus palabras; los demás, con la pregunta de lo que falte
  const titulo = S.aclarando && S.abierta === s.id ? S.aclarando : s.id === 'negocio' ? general : q?.texto ?? general;
  const ayuda = s.id === 'negocio' ? 'Elige el tipo o cuéntalo con tus palabras. Si mencionas precios u horarios, también los anoto.'
    : s.id === 'extras' ? 'Preguntas que siempre te hacen, garantías, promociones, estacionamiento, factura…'
      : vacia ? `Cuéntamelo con tus palabras. ${guiaTema(s.id, A.K().giro).ayuda}` : q ? 'Ya guardé lo anterior. Esto es lo que falta.' : 'Cuéntalo y te muestro el cambio antes de guardarlo.';
  const rapidas = hay || leo || !q ? [] : [
    q.si ? [q.si, 'si'] : null,
    q.id === 'envio' && !lleno(A.K().delivery.costo) ? ['Depende de la zona', 'zona'] : null,
    q.no && q.id !== 'envio' ? [q.no, 'noaplica'] : null,
  ].filter(Boolean);
  const archivo = s.id === 'negocio' || s.id === 'pagos' ? '' : `<label class="btn btn--mini btn--suave imp__subir${leyendo ? ' imp__subir--no' : ''}">${I.subir || I.mas} ${s.id === 'productos' ? 'Subir catálogo' : 'Subir archivo'}<input type="file" data-ln-archivo="${s.id}" accept="${s.id === 'productos' ? ACEPTA_CATALOGO + ',.jpg,.jpeg,.png,.webp,.txt' : ACEPTA}" multiple${leyendo ? ' disabled' : ''}></label>`;
  // si la pregunta ya es el título de la sección, no se repite
  return `<div class="ln__preg">${titulo === s.pregunta ? '' : `<b>${esc(titulo)}</b>`}<p>${ayuda}</p></div>
    ${s.id === 'negocio' ? A.chipsGiro() : ''}
    ${leo ? '<p class="ln__leyendo" role="status">Entendiendo lo que me diste<span></span><span></span><span></span></p>' : ''}
    ${fallo?.seccion === s.id && !leo ? `<p class="ln__fallo" role="alert">${esc(fallo.texto)}${fallo.materiales ? ' <button type="button" class="enlace-btn" data-ln-reintentar>Reintentar</button>' : ''}</p>` : ''}
    ${hay && !leo ? hallado() : ''}
    ${rapidas.length ? `<div class="ln__rapidas">${rapidas.map(([t, d]) => `<button type="button" data-ln-decir="${d}">${esc(t)}</button>`).join('')}</div>` : ''}
    <textarea class="ed__texto ln__texto" data-ln-texto="${s.id}" rows="2" maxlength="20000" aria-label="${esc(titulo)}" placeholder="${esc(hay ? 'Escribe si quieres cambiar o agregar algo…' : s.id === 'negocio' && EJEMPLO_GIRO[A.K().giro] ? EJEMPLO_GIRO[A.K().giro] : q && !vacia ? q.ejemplo : s.id === 'negocio' ? ejemplo : q?.ejemplo || ejemplo)}"${leo ? ' disabled' : ''}>${esc(S.escrito[s.id] ?? '')}</textarea>
    <div class="ln__acc">
      ${archivo}
      ${s.id !== 'negocio' && !hay ? '<button type="button" class="enlace-btn" data-ln-modo="campos">Llenar campo por campo</button>' : ''}
      <span class="ln__sep"></span>
      <button type="button" class="enlace-btn ln__omitir" data-ln-omitir="${s.id}">Omitir por ahora</button>
      <button type="button" class="btn ${hay ? 'btn--suave' : 'btn--tinta'}" data-ln-enviar="${s.id}"${leyendo ? ' disabled' : ''}>${hay ? 'Agregar' : 'Guardar y continuar →'}</button>
    </div>`;
}

/** Productos y precios: una línea para agregar, la lista a la vista y el archivo, que se puede soltar en la tarjeta. */
function productos(s) {
  const { esc, I } = A, K = A.K(), hay = S.propuesta?.seccion === s.id, leo = leyendo === s.id;
  const lista = Pr.listaHtml(K.productos, { esc, I, editando, buscado });
  const { texto: pregunto, ejemplo } = Ch.preguntaDe('productos', { ...K, productos: [] });   // la de «todavía no hay»
  const titulo = S.aclarando && S.abierta === s.id ? S.aclarando : lista ? '' : pregunto;
  return `<div class="pr" data-ln-soltar="productos">
    ${titulo ? `<div class="ln__preg">${titulo === s.pregunta ? '' : `<b>${esc(titulo)}</b>`}<p>${lista ? 'Escríbelo abajo.' : esc(guiaTema(s.id, K.giro).ayuda)}</p></div>` : ''}
    ${leo ? '<p class="ln__leyendo" role="status">Entendiendo lo que me diste<span></span><span></span><span></span></p>' : ''}
    ${fallo?.seccion === s.id && !leo ? `<p class="ln__fallo" role="alert">${esc(fallo.texto)}${fallo.materiales ? ' <button type="button" class="enlace-btn" data-ln-reintentar>Reintentar</button>' : ''}</p>` : ''}
    ${hay && !leo ? hallado() : ''}
    <div class="pr__agregar">
      <textarea class="ed__texto ln__texto pr__texto" data-ln-texto="productos" rows="1" maxlength="20000" aria-label="Agregar productos" placeholder="${esc(lista ? 'Escribe o pega: Café americano $1.50' : ejemplo)}"${leo ? ' disabled' : ''}>${esc(S.escrito.productos ?? '')}</textarea>
      <button type="button" class="btn ${lista || hay ? 'btn--suave' : 'btn--tinta'}" data-ln-enviar="productos"${leyendo ? ' disabled' : ''}>Agregar</button>
    </div>
    <p class="pr__pista">Si pegas una lista entera, cada línea entra como un producto.</p>
    ${lista}
    <div class="pr__suelta"><span><span class="ln__arrastra">Arrastra aquí tu menú: </span>Foto, PDF, Word o Excel</span>
      <label class="btn btn--mini btn--suave imp__subir${leyendo ? ' imp__subir--no' : ''}">${I.subir || I.mas} Elegir archivo<input type="file" data-ln-archivo="productos" accept="${ACEPTA_CATALOGO},.jpg,.jpeg,.png,.webp,.txt" multiple${leyendo ? ' disabled' : ''}></label></div>
    ${hay ? '' : `<div class="ln__acc"><span class="ln__sep"></span>
      ${lista ? '<button type="button" class="btn btn--tinta" data-ln-seguir="productos">Listo, continuar →</button>' : '<button type="button" class="enlace-btn ln__omitir" data-ln-omitir="productos">Omitir por ahora</button>'}</div>`}
  </div>`;
}

/** Lo escrito es un producto o una lista: entra sin pasar por la IA. */
function agregarAqui(nuevos) {
  A.foto();
  const r = Pr.agregar(A.K().productos, nuevos, A.db.BOT_MAX_PRODUCTOS);
  delete S.escrito.productos; fallo = null; aviso = ''; S.aclarando = ''; editando = null; buscado = '';
  S.omitidas = S.omitidas.filter(x => x !== 'productos');
  guardar(); A.cambiaron(); A.pintar(); ver('productos');
  A.$('[data-ln-texto="productos"]')?.focus({ preventScroll: true });
  const dicho = [];
  if (r.agregados) dicho.push(r.agregados === 1 ? 'Producto agregado' : `${r.agregados} productos agregados`);
  if (r.completados) dicho.push(r.completados === 1 ? 'precio anotado' : `${r.completados} precios anotados`);
  if (r.repetidos) dicho.push(r.repetidos === 1 ? 'uno ya estaba' : `${r.repetidos} ya estaban`);
  if (r.sinLugar) dicho.push(`${r.sinLugar} no cupieron (llegaste al máximo)`);
  A.aviso(`${dicho.join(', ').replace(/^./, c => c.toUpperCase())}.`, !!r.sinLugar);
}

/** Buscar en la lista sin redibujar. */
export function buscar(campo) {
  buscado = campo.value;
  const q = norm(buscado);
  for (const li of campo.closest('.pr__lista').querySelectorAll('[data-pr]')) li.hidden = !!q && !li.dataset.pr.includes(q);
}
/** Enter en los campos de una fila: se cierra y se vuelve a ordenar. */
export function cerrarFila() {
  const n = editando; editando = null; A.pintar();
  if (n !== null) A.$(`[data-ln-editar="${n}"]`)?.focus({ preventScroll: true });
}

/** «Información detectada»: lo que entendió, por sección, antes de guardar. */
function hallado() {
  const { esc } = A, Pr = S.propuesta;
  const filas = Pr.items.map(i => {
    // lo que no coincide se muestra con sus opciones; al corregir, todo se puede editar
    if (Pr.editar || i.campos.some(c => c.elegir)) return `<li class="ln__dato ln__dato--abierto">${A.itemRevision(i)}</li>`;
    let [rotulo, valor] = Ch.enUnaLinea(i);
    if (i.tipo === 'delivery') {
      const v = k => i.campos.find(c => c.k === k)?.valor, K = A.K().delivery;
      if (v('hay') !== 'no' && !lleno(v('costo')) && !lleno(K.costo)) valor += ' · costo sin indicar';
    }
    return `<li class="ln__dato"><small>${esc(nombreDe(P.seccionDeTema(i.seccion === 'negocio' ? 'negocio' : i.seccion)))}</small><b>${esc(rotulo)}</b><span>${esc(valor)}</span></li>`;
  }).join('');
  return `<div class="ln__hallado">
    <p class="ln__hallado-t">✨ Información detectada${Pr.fuentes.length ? ` en ${Pr.fuentes.map(f => `«${esc(A.corto(f, 30))}»`).join(', ')}` : ''}</p>
    <ul>${filas}</ul>
    ${Pr.items.some(i => i.tipo === 'pago') ? '<p class="gw__nota">Las formas de pago se guardan al momento: son las de tus cobros y no esperan a publicar.</p>' : ''}
    ${[...Pr.notas, ...Pr.aclaraciones].map(n => `<p class="gw__nota">${esc(n)}</p>`).join('')}
    <div class="ln__acc"><button type="button" class="enlace-btn" data-ln-descartar>No guardar</button>
      <button type="button" class="btn btn--mini btn--suave" data-ln-corregir aria-pressed="${!!Pr.editar}">${Pr.editar ? 'Ver resumido' : 'Corregir'}</button>
      <span class="ln__sep"></span>
      <button type="button" class="btn btn--tinta" data-ln-guardar>Sí, guardar y continuar →</button></div>
  </div>`;
}

/** Mientras se escribe en los campos, sin redibujar: estados, resúmenes y avance. */
export function refrescar() {
  const L = lista();
  for (const s of L) {
    const li = A.$(`[data-ln-paso="${s.id}"]`); if (!li) continue;
    const aqui = S.abierta === s.id;
    li.className = clases(s, L, aqui);
    li.querySelector('[data-ln-punto]').innerHTML = punto(s, L, aqui);
    li.querySelector('[data-ln-titulo]').textContent = titulo(s, aqui);
    li.querySelector('[data-ln-chapa]').outerHTML = chapa(s, aqui);
    li.querySelector('[data-ln-estado]').textContent = estado(s);
    li.querySelector('[data-ln-resumen]').textContent = s.resumen || s.desc;
    const ac = li.querySelector('[data-ln-accion]'); if (ac) { ac.innerHTML = accion(s); ac.classList.toggle('ln__accion--lapiz', hecho(s)); }
  }
  const n = A.$('[data-pr-cuenta]'); if (n) n.textContent = Pr.cuenta(A.K().productos);
  const zona = A.$('[data-ln-cab]');
  if (zona) { const cab = cabecera(L); zona.innerHTML = cab.html; zona.classList.toggle('ln__avance--falta', !cab.completa); }
}

const alto = t => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 150)}px`; };
export function despuesDeDibujar() {
  const t = A.$('[data-ln-texto]'); if (t && t.value) alto(t);
  const b = A.$('[data-pr-buscar]'); if (b && b.value) buscar(b);
}
export function escribio(t) { S.escrito[t.dataset.lnTexto] = t.value; alto(t); guardar(); }

// ------------------------------------------------------------------ ir de una sección a otra
function ver(id, enfocar = false) {
  const li = A.$(`[data-ln-paso="${id}"]`); if (!li) return;
  const caja = A.$('#gw-scroll');
  if (enAngosto() || !caja) li.scrollIntoView({ block: 'start', behavior: 'smooth' });
  else {
    // que la tarjeta abierta se vea entera: si cabe, con la anterior a la vista; si no, desde arriba
    const r = li.getBoundingClientRect(), c = caja.getBoundingClientRect();
    if (r.top < c.top || r.bottom > c.bottom) caja.scrollTo({ top: caja.scrollTop + r.top - c.top - (r.height + 70 < c.height ? 62 : 8), behavior: 'smooth' });
  }
  if (enfocar) (li.querySelector('[data-ln-texto]') ?? li.querySelector('.ln__fila'))?.focus({ preventScroll: true });
}
/** Abrir una sección (o cerrarla si ya lo estaba, al tocar su cabecera). */
export function abrir(id, { alternar = false, enfocar = false } = {}) {
  S.abierta = alternar && S.abierta === id ? '' : id;
  delete modo[id]; fallo = null; S.aclarando = ''; editando = null; buscado = '';
  guardar(); A.abierta(S.abierta); A.pintar();
  if (S.abierta) ver(S.abierta, enfocar);
}
function avanzar(desde) {
  abrir(queSigue(desde), { enfocar: !enAngosto() });
}
function seguir(id) {
  if ((id === 'personalidad' || id === 'atencion') && !S.hechas.includes(id)) S.hechas.push(id);
  S.omitidas = S.omitidas.filter(x => x !== id);
  aviso = ''; avanzar(id);
}
/** «Omitir por ahora»: se recuerda (no se le vuelve a proponer) y se pasa a la siguiente. */
function omitir(id) {
  const s = lista().find(x => x.id === id), q = s && pregunta(s);
  if (q && !S.saltadas.includes(q.id)) S.saltadas.push(q.id);
  if (!S.omitidas.includes(id)) S.omitidas.push(id);
  if (S.propuesta?.seccion === id) S.propuesta = null;
  delete S.escrito[id]; aviso = ''; avanzar(id);
}
/** Después de guardar lo importado desde «Importar información del negocio». */
export function importado(texto, secciones) {
  aviso = texto; importando = false;
  S.omitidas = S.omitidas.filter(x => !secciones.map(P.seccionDeTema).includes(x));
  S.abierta = queSigue();
  modo = {}; guardar();
}

// ------------------------------------------------------------------ contestar
/** Respuestas que no hace falta leer con IA: no aplica, sí, depende de la zona. */
function corta(id, que) {
  const s = lista().find(x => x.id === id), q = s && pregunta(s);
  if (!q) return;
  delete S.escrito[id]; fallo = null; S.aclarando = '';
  if (que === 'omitir' || que === 'despues') return omitir(id);
  A.foto();
  const K = A.K();
  if (que === 'si') K.delivery.hay = true;
  else if (que === 'zona') K.delivery.costo = 'Depende de la zona';
  else Ch.marcarNoAplica(q.id, K);
  A.cambiaron();
  aviso = '';
  despuesDeGuardar(id);
}
/** Se queda si en esta sección todavía falta algo que no haya saltado; si no, pasa a la siguiente. */
function despuesDeGuardar(id) {
  delete modo[id];
  const falta = id !== 'extras' && id !== 'negocio' && Ch.preguntaDe(id, A.K(), { pagos: pagos(), saltadas: S.saltadas });
  if (!falta && !S.aclarando) return avanzar(id);
  modo[id] = 'contar'; guardar(); A.pintar(); ver(id, !enAngosto());
}

export function enviar(id) {
  if (leyendo) return;
  const texto = String(S.escrito[id] ?? '').trim();
  const propuesta = S.propuesta?.seccion === id ? S.propuesta : null;
  const s = lista().find(x => x.id === id), q = s && pregunta(s);
  if (!texto) {
    if (propuesta) return guardarPropuesta();
    if (id === 'productos') return A.$(`[data-ln-texto="${id}"]`)?.focus();
    // lo que ya está no hace falta escribirlo otra vez
    if (s?.resumen) return seguir(id);
    A.aviso('Escribe tu respuesta, sube un archivo o toca «Omitir por ahora».');
    return A.$(`[data-ln-texto="${id}"]`)?.focus();
  }
  const sobre = propuesta && Ch.sobrePropuesta(texto);
  if (sobre) { delete S.escrito[id]; return sobre === 'guardar' ? guardarPropuesta() : descartar(); }
  const rapida = !propuesta && q && Ch.respuestaCorta(q.id, texto);
  if (rapida && rapida !== 'ok' && rapida !== 'ajustar') return corta(id, rapida);
  // un «sí» o un «no» suelto no es un dato que guardar
  if (!propuesta && Ch.sobrePropuesta(texto)) {
    fallo = { seccion: id, texto: 'Escríbeme el dato con tus palabras, o toca «Omitir por ahora».' };
    delete S.escrito[id];
    return A.pintar();
  }
  const sueltos = id === 'productos' && !propuesta && Pr.separar(texto);
  if (sueltos) return agregarAqui(sueltos);
  return leer(id, [{ tipo: 'texto', nombre: propuesta ? 'lo que dijiste después' : 'tu respuesta', texto }],
    { pregunta: S.aclarando || q?.texto || GENERAL[id][0], preguntaId: q?.id ?? '' });
}
export function adjuntar(id, archivos) {
  const l = [...archivos].slice(0, MAX_ARCHIVOS + 1);
  if (l.length && !leyendo) leer(id, l, {});
}

/** Lee lo que llegó (texto o archivos), lo compara con lo guardado y deja una propuesta. Nada se guarda aquí. */
async function leer(id, materiales, o) {
  const antes = S.propuesta?.seccion === id ? S.propuesta : null;
  leyendo = id; fallo = null; aviso = ''; A.pintar();
  const de = A.db.negocio().id;
  let r;
  try { r = await A.leer(materiales, o); } catch (e) { console.error('[bot] línea', e); r = { lecturas: [], notas: [] }; }
  leyendo = '';
  if (A.db.negocio().id !== de) return;                        // cambió de negocio mientras se leía
  const listo = () => { guardar(); if (A.$('.ln')) { A.pintar(); ver(id); } };
  if (!r.lecturas.length) {
    fallo = { seccion: id, texto: r.notas.join(' ') || 'No pude leer eso: revisa tu conexión e inténtalo otra vez.', materiales, o };
    return listo();
  }
  const lecturas = [...(antes?.lecturas ?? []), ...r.lecturas];
  const R = Imp.revision(lecturas, A.K(), pagos());
  const aclaraciones = [...new Set(r.lecturas.flatMap(l => l.L.aclaraciones ?? []))].slice(0, 2);
  const notas = [...new Set(r.notas)];
  S.aclarando = '';
  if (!R.items.length) {
    S.propuesta = null;
    if (aclaraciones.length && !R.repetidos) { S.aclarando = aclaraciones.join(' '); delete S.escrito[id]; }
    else fallo = { seccion: id, texto: notas.join(' ') || (R.repetidos ? 'Eso ya lo tenía anotado.' : 'No encontré ahí un dato nuevo para tu bot. ¿Me lo dices de otra forma?') };
  } else {
    delete S.escrito[id];
    S.propuesta = { seccion: id, items: R.items, lecturas, aclaraciones, notas, fuentes: lecturas.map(l => l.fuente).filter(f => f !== 'tu respuesta' && f !== 'lo que dijiste después'), editar: false };
  }
  listo();
}

function guardarPropuesta() {
  const Pr = S.propuesta;
  const faltan = Imp.sinElegir(Pr.items);
  if (faltan) return A.aviso(`Falta elegir ${faltan === 1 ? '1 dato' : `${faltan} datos`}: márcalo o quita la casilla.`, true);
  if (!Pr.items.some(i => i.incluir)) return A.aviso('No hay nada marcado.', true);
  const id = Pr.seccion;
  S.propuesta = null; delete S.escrito[id];
  const r = A.aplicar(Pr.items);
  const donde = [...new Set(r.secciones.map(P.seccionDeTema))];
  S.omitidas = S.omitidas.filter(x => !donde.includes(x));
  aviso = !r.guardados ? 'No se guardó nada.'
    : `${donde.length > 1 ? `Encontramos información para ${donde.length} secciones. Quedó guardada en` : 'Guardado en'} ${juntar(donde.map(nombreDe))}.${r.sinLugar ? ` ${r.sinLugar} no cupieron (llegaste al máximo).` : ''}`;
  S.aclarando = Pr.aclaraciones.join(' ');
  despuesDeGuardar(id);
}
function descartar() { S.propuesta = null; aviso = ''; guardar(); A.pintar(); }

// ------------------------------------------------------------------ los botones. Devuelve true si el clic era de aquí.
export function click(t) {
  const d = t.dataset;
  if (d.lnAbrir) { aviso = ''; abrir(d.lnAbrir, { alternar: true }); A.$(`[data-ln-abrir="${d.lnAbrir}"]`)?.focus({ preventScroll: true }); return true; }
  if (d.lnModo) { modo[S.abierta] = d.lnModo; fallo = null; A.pintar(); ver(S.abierta, d.lnModo === 'contar'); return true; }
  if (d.lnSeguir) { seguir(d.lnSeguir); return true; }
  if (d.lnRevisar) { aviso = ''; abrir(d.lnRevisar, { enfocar: !enAngosto() }); return true; }
  if (d.lnOmitir) { omitir(d.lnOmitir); return true; }
  if (d.lnEnviar) { enviar(d.lnEnviar); return true; }
  if (d.lnDecir) { corta(S.abierta, d.lnDecir); return true; }
  if (t.hasAttribute('data-ln-mas')) {
    const abierto = t.getAttribute('aria-expanded') === 'true';
    S.mas = !abierto;
    if (abierto && P.GRUPOS.some(g => g.plegable && g.ids.includes(S.abierta))) S.abierta = '';
    guardar(); A.pintar(); A.$('[data-ln-mas]')?.focus({ preventScroll: true }); return true;
  }
  if (d.lnDias) { S.toques.dias = d.lnDias; guardar(); A.pintar(); A.$(`[data-ln-dias="${d.lnDias}"]`)?.focus({ preventScroll: true }); return true; }
  if (d.lnPago) {
    const m = S.toques.pagos;
    S.toques.pagos = m.includes(d.lnPago) ? m.filter(x => x !== d.lnPago) : [...m, d.lnPago];
    guardar(); A.pintar(); A.$(`[data-ln-pago="${d.lnPago}"]`)?.focus({ preventScroll: true }); return true;
  }
  if (d.lnToques) { guardarToques(d.lnToques); return true; }
  if (d.lnEditar !== undefined) { editando = +d.lnEditar; A.pintar(); A.$('.pr__edit input')?.focus({ preventScroll: true }); return true; }
  if (t.hasAttribute('data-ln-cerrar')) { cerrarFila(); return true; }
  if (d.lnBorrar !== undefined) { A.foto(); A.K().productos.splice(+d.lnBorrar, 1); editando = null; A.cambiaron(); A.pintar(); A.aviso('Producto quitado. Puedes deshacerlo.'); return true; }
  if (d.lnPrecio !== undefined) { A.foto(); Pr.elegir(A.K().productos, +d.lnPrecio); editando = null; A.cambiaron(); A.pintar(); return true; }
  if (t.hasAttribute('data-ln-guardar')) { guardarPropuesta(); return true; }
  if (t.hasAttribute('data-ln-corregir')) { S.propuesta.editar = !S.propuesta.editar; guardar(); A.pintar(); return true; }
  if (t.hasAttribute('data-ln-descartar')) { descartar(); return true; }
  if (t.hasAttribute('data-ln-reintentar')) { const f = fallo; if (f?.materiales) leer(f.seccion, f.materiales, f.o); return true; }
  if (t.hasAttribute('data-ln-importar')) { importando = !importando; A.pintar(); return true; }
  return false;
}
