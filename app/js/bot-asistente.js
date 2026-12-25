// «Configurar con asistente»: la charla con el dueño para llenar lo que sabe su bot. No es el bot de WhatsApp (ese se
// prueba en la vista previa): aquí no se contesta a clientes y nada se guarda sin que el dueño diga que sí.
// Los datos son los mismos de «Datos del negocio»: cada pregunta sale de lo que todavía falta en el borrador.
import * as Imp from './bot-importar.js?v=2';
import * as Ch from './bot-charla.js?v=1';
import { ACEPTA, MAX_ARCHIVOS } from './archivo-bot.js?v=9';

const MAX_MENSAJES = 60;
const NUEVA = () => ({ vista: '', mensajes: [], omitidas: [], despues: [], hechas: [], propuesta: null, aclarando: '' });

// lo que presta bot-flujo.js: datos, guardado, lectura y navegación
let A = null;
let S = NUEVA();
let escrito = '', leyendo = '', fallo = null, verDatos = false, vistos = '';

const clave = () => `enlaza-bot-charla-${A.db.negocio().id || 'demo'}`;
function guardar() {
  S.mensajes = S.mensajes.slice(-MAX_MENSAJES);
  try { localStorage.setItem(clave(), JSON.stringify(S)); } catch (_) { /* sin almacenamiento: dura hasta recargar */ }
}
/** Al entrar al editor. Lo omitido «por ahora» se vuelve a preguntar; lo de «editar después», no. */
export function iniciar(api) {
  A = api;
  let antes = null;
  try { antes = JSON.parse(localStorage.getItem(clave()) || 'null'); } catch (_) { /* se empieza de nuevo */ }
  S = { ...NUEVA(), ...(antes ?? {}), omitidas: [] };
  escrito = ''; leyendo = ''; fallo = null; verDatos = false; vistos = '';
}
/** La primera vez: el asistente si falta algo necesario; si no, los datos. */
export function vista() {
  if (!S.vista) { const { hechos, total } = A.avance(); S.vista = hechos < total ? 'asistente' : 'datos'; }   // se decide al entrar: no salta a media charla
  return S.vista;
}
export function ponerVista(v) { S.vista = v; guardar(); }
/** Los datos propuestos que esperan respuesta (para las casillas y opciones de la revisión). */
export const items = () => S.propuesta?.items ?? null;

const actual = () => Ch.siguiente(A.K(), { pagos: A.db.pagos(), omitidas: S.omitidas, despues: S.despues, hechas: S.hechas });
const decir = (de, texto) => { if (texto) S.mensajes.push({ de, texto }); };

// ------------------------------------------------------------------ pantalla
const bot = (texto, extra = '') => `<div class="ch__bot"><i aria-hidden="true">${A.I.rayo}</i><div><p>${A.esc(texto)}</p>${extra}</div></div>`;
const unMensaje = m => (m.de === 'yo' ? `<p class="ch__yo">${A.esc(m.texto).replace(/\n/g, '<br>')}</p>`
  : m.de === 'hecho' ? `<p class="ch__hecho">${A.I.check}<span>${A.esc(m.texto)}</span></p>` : bot(m.texto));

function propuesta() {
  const { esc } = A, P = S.propuesta;
  const nombres = Object.fromEntries(A.temas().map(t => [t.id, t.nombre]));
  const filas = P.items.map(i => {
    // lo que no coincide se muestra con sus opciones; al corregir, todo se puede editar
    if (P.editar || i.campos.some(c => c.elegir)) return `<li class="ch__dato ch__dato--abierto">${A.itemRevision(i)}</li>`;
    const [rotulo, valor] = Ch.enUnaLinea(i);
    return `<li class="ch__dato"><small>${esc(nombres[i.seccion] ?? 'Tu negocio')}</small><b>${esc(rotulo)}</b><span>${esc(valor)}</span></li>`;
  }).join('');
  const pagos = P.items.some(i => i.tipo === 'pago');
  return `<div class="ch__bot"><i aria-hidden="true">${A.I.rayo}</i><div><p>Esto entendí${P.fuentes.length ? ` de ${P.fuentes.map(f => `«${esc(A.corto(f, 30))}»`).join(', ')}` : ''}. ¿Lo guardo?</p>
    <div class="ch__propuesta">
      <ul>${filas}</ul>
      ${pagos ? '<p class="gw__nota">Las formas de pago se guardan al momento: son las de tus cobros y no esperan a publicar.</p>' : ''}
      ${P.notas.map(n => `<p class="gw__nota">${esc(n)}</p>`).join('')}
      ${P.aclaraciones.map(n => `<p class="ch__duda">${esc(n)}</p>`).join('')}
      <div class="ch__acc"><button type="button" class="btn btn--mini btn--tinta" data-ch-guardar>Sí, guardar</button>
        <button type="button" class="btn btn--mini btn--suave" data-ch-corregir aria-pressed="${!!P.editar}">${P.editar ? 'Ver resumido' : 'Corregir'}</button>
        <button type="button" class="enlace-btn" data-ch-descartar>No guardar</button></div>
    </div></div></div>`;
}

function cierre() {
  const despues = S.despues.map(id => Ch.preguntaPorId(id)).filter(Boolean);
  const nombres = Object.fromEntries(A.temas().map(t => [t.id, t.nombre]));
  const unicos = [...new Set(despues.map(p => p.seccion).filter(s => nombres[s]))];
  const { hechos, total } = A.avance();
  return bot(hechos === total ? '¡Listo! Ya tengo lo necesario. Pruébalo como si fueras un cliente y, cuando te guste, publícalo.'
    : 'Por mi parte no tengo más preguntas. Puedes probarlo y completar lo que falta cuando quieras.', `
    <div class="ch__acc"><button type="button" class="btn btn--mini btn--tinta" data-probar>Probar bot</button>
      <button type="button" class="btn btn--mini btn--suave" data-ch-publicar>Revisar y publicar</button>
      ${S.omitidas.length || S.despues.length ? '<button type="button" class="enlace-btn" data-ch-retomar>Volver a lo que salté</button>' : ''}</div>
    ${unicos.length ? `<p class="gw__nota">Para después: ${unicos.map(s => `<button type="button" class="enlace-btn" data-gw-tema="${s}">${A.esc(nombres[s])}</button>`).join(' · ')}</p>` : ''}`);
}

function ahora(q) {
  if (leyendo) return `<div class="ch__bot" role="status"><i aria-hidden="true">${A.I.rayo}</i><div><p class="ch__pensando">${A.esc(leyendo)}<span></span><span></span><span></span></p></div></div>`;
  if (fallo) return bot(fallo.texto, '<div class="ch__acc"><button type="button" class="btn btn--mini btn--suave" data-ch-reintentar>Reintentar</button></div>');
  if (S.propuesta) return propuesta();
  if (!q) return cierre();
  const rapidas = [
    q.si ? [q.si, `data-ch-decir="si"`] : null,
    q.id === 'atencion' ? ['Así está bien', 'data-ch-decir="ok"'] : null,
    q.id === 'atencion' ? ['Quiero ajustarlo', 'data-ch-decir="ajustar"'] : null,
    q.no ? [q.no, 'data-ch-decir="noaplica"'] : null,
  ].filter(Boolean);
  return bot(S.aclarando || q.texto, `${rapidas.length ? `<div class="ch__rapidas">${rapidas.map(([t, d]) => `<button type="button" ${d}>${A.esc(t)}</button>`).join('')}</div>` : ''}
    <div class="ch__saltar"><button type="button" data-ch-decir="omitir">Omitir por ahora</button><button type="button" data-ch-decir="despues">Editar después</button></div>`);
}

function datos() {
  const { esc } = A, { hechos, total } = A.avance();
  return `<aside class="ch__datos${verDatos ? ' ch__datos--abierto' : ''}" aria-label="Datos de tu negocio">
    <header><b>Tus datos</b><small>${hechos} de ${total} necesarias</small><button type="button" class="icono-btn ch__cerrar" data-ch-ver aria-label="Cerrar">${A.I.cerrar}</button></header>
    <div class="ch__barra" role="progressbar" aria-label="Secciones necesarias listas" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${hechos}"><i style="width:${Math.round(hechos / total * 100)}%"></i></div>
    <ul>${A.temas().map(t => `<li><button type="button" data-gw-tema="${t.id}" class="ch__tema ch__tema--${t.listo ? 'listo' : t.opcional ? 'opcional' : 'falta'}${t.estado === 'revisar' ? ' ch__tema--revisar' : ''}">
      <i aria-hidden="true">${t.listo ? A.I.check : ''}</i><span><b>${t.nombre}</b><small>${t.listo ? esc(t.resumen) : t.opcional ? 'Opcional' : 'Falta'}</small></span></button></li>`).join('')}</ul>
    ${S.mensajes.length ? '<button type="button" class="enlace-btn ch__borrar" data-ch-borrar>Borrar la conversación</button>' : ''}
  </aside>`;
}

export function html() {
  const q = S.propuesta || leyendo || fallo ? null : actual();
  const { hechos, total } = A.avance();
  const saludo = S.mensajes.length ? '' : bot(hechos ? '¡Hola! Ya tienes parte de tu bot. Te pregunto solo lo que falta.' : '¡Hola! Vamos a preparar tu bot. Contesta con tus palabras, pega un texto o súbeme un archivo.');
  return `<div class="ch">
    <section class="ch__panel" aria-labelledby="ch-titulo">
      <header class="ch__cab"><div><h2 id="ch-titulo" tabindex="-1">Asistente de configuración</h2><p>Aquí hablas tú. Tus clientes no ven esta conversación.</p></div>
        <button type="button" class="btn btn--mini btn--suave ch__ver" data-ch-ver aria-expanded="${verDatos}">Datos ${hechos}/${total}</button>
        <button type="button" class="btn btn--mini btn--suave ch__probar" data-probar>${A.I.play} Probar bot</button></header>
      <div class="ch__hilo" id="ch-hilo" role="log" aria-live="polite">${saludo}${S.mensajes.map(unMensaje).join('')}${ahora(q)}</div>
      <form class="ch__escribir" data-ch-form><div class="ch__caja">
        <textarea data-ch-texto rows="1" maxlength="20000" aria-label="Tu respuesta" placeholder="${A.esc(S.propuesta ? 'Escribe si quieres cambiar o agregar algo…' : q?.ejemplo || 'Cuéntame algo más de tu negocio…')}"${leyendo ? ' disabled' : ''}>${A.esc(escrito)}</textarea>
        <div class="ch__herr"><small>PDF, Word, Excel, fotos o texto</small>
          <label class="btn btn--mini btn--suave ch__importar${leyendo ? ' imp__subir--no' : ''}">${A.I.subir || A.I.mas} <span>Importar información<span class="ch__largo"> del negocio</span></span><input type="file" data-ch-archivo aria-label="Importar información del negocio" accept="${ACEPTA}" multiple${leyendo ? ' disabled' : ''}></label>
          <button type="submit" class="btn btn--mini btn--tinta"${leyendo ? ' disabled' : ''}>Enviar</button></div></div></form>
    </section>
    ${datos()}
  </div>`;
}

/** Después de dibujar: al final de la conversación y el cuadro a su alto. */
export function despuesDeDibujar() {
  const h = A.$('#ch-hilo');
  if (h) {
    h.scrollTop = h.scrollHeight;
    // en el celular se mueve la página: que lo último quede a la vista, encima del cuadro de escribir
    const n = `${h.childElementCount}·${h.lastElementChild?.textContent}`;
    if (vistos && n !== vistos && window.matchMedia('(max-width: 1000px)').matches) h.lastElementChild?.scrollIntoView({ block: 'nearest' });
    vistos = n;
  }
  const t = A.$('[data-ch-texto]'); if (t && escrito) alto(t);
}
const alto = t => { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight + 2, 130)}px`; };
export function escribio(t) { escrito = t.value; alto(t); }

const pintar = (foco = false) => { A.pintar(); if (foco) A.$('[data-ch-texto]')?.focus({ preventScroll: true }); };

// ------------------------------------------------------------------ lo que hace el dueño
const RAPIDAS = { omitir: 'Omitir por ahora', despues: 'Editar después', ok: 'Así está bien', ajustar: 'Quiero ajustarlo' };
/** Una respuesta que no hace falta leer: saltar, no aplica, sí o no. */
function corta(q, que, dicho) {
  decir('bot', q.texto);
  decir('yo', dicho || (que === 'noaplica' ? q.no : que === 'si' ? q.si : RAPIDAS[que]));
  S.aclarando = '';
  if (que === 'omitir') S.omitidas.push(q.id);
  else if (que === 'despues') S.despues.push(q.id);
  else if (que === 'ok' || que === 'ajustar') S.hechas.push('atencion');
  else {
    A.foto();
    if (que === 'si') A.K().delivery.hay = true;
    else Ch.marcarNoAplica(q.id, A.K());
    decir('hecho', 'Anotado en tu borrador.');
    A.cambiaron();
  }
  guardar();
  if (que === 'ajustar') return A.irPaso(3);
  pintar(true);
}

export function enviar(texto) {
  texto = String(texto ?? '').trim();
  if (!texto || leyendo) return;
  const sobre = S.propuesta && Ch.sobrePropuesta(texto);
  if (sobre) { if (sobre === 'guardar' && Imp.sinElegir(S.propuesta.items)) return guardarPropuesta(); escrito = ''; decir('yo', texto); return sobre === 'guardar' ? guardarPropuesta() : descartarPropuesta(); }
  const q = S.propuesta ? null : actual();
  escrito = ''; fallo = null;
  const rapida = q && Ch.respuestaCorta(q.id, texto);
  if (rapida) return corta(q, rapida, texto);
  const pregunta = S.aclarando || q?.texto || '';
  if (!S.propuesta) decir('bot', pregunta);
  decir('yo', texto);
  const fuente = S.propuesta ? 'lo que dijiste después' : 'tu respuesta';
  return leer([{ tipo: 'texto', nombre: fuente, texto }], { pregunta, preguntaId: q?.id ?? S.propuesta?.pregunta ?? '' });
}

export function adjuntar(lista) {
  const archivos = [...lista];
  if (!archivos.length || leyendo) return;
  decir('yo', `📎 ${archivos.slice(0, MAX_ARCHIVOS).map(a => a.name).join(', ')}`);
  return leer(archivos, {});
}

/** Lee lo que llegó (texto o archivos), lo compara con lo guardado y deja una propuesta. Nada se guarda aquí. */
async function leer(materiales, { pregunta = '', preguntaId = '' }) {
  const antes = S.propuesta;
  leyendo = materiales.length === 1 && materiales[0].tipo === 'texto' ? 'Entendiendo lo que me contaste' : 'Leyendo tus archivos';
  fallo = null; guardar(); pintar();
  const de = A.db.negocio().id;
  let r;
  try { r = await A.leer(materiales, { pregunta, preguntaId }); } catch (e) { console.error('[bot] asistente', e); r = { lecturas: [], notas: [] }; }
  leyendo = '';
  if (A.db.negocio().id !== de) return;                        // cambió de negocio mientras se leía
  if (!r.lecturas.length) {
    fallo = { texto: r.notas.join(' ') || 'No pude leer eso: revisa tu conexión e inténtalo otra vez.', materiales, pregunta, preguntaId };
    return pintar(true);
  }
  const lecturas = [...(antes?.lecturas ?? []), ...r.lecturas];
  const R = Imp.revision(lecturas, A.K(), A.db.pagos());
  const aclaraciones = [...new Set(r.lecturas.flatMap(l => l.L.aclaraciones ?? []))].slice(0, 2);
  const notas = [...new Set(r.notas)];
  S.aclarando = '';
  if (!R.items.length) {
    S.propuesta = null;
    if (notas.length) decir('bot', notas.join(' '));
    if (aclaraciones.length) S.aclarando = aclaraciones.join(' ');
    else decir('bot', R.repetidos ? 'Eso ya lo tenía anotado.' : 'No encontré ahí un dato nuevo para tu bot. ¿Me lo dices de otra forma?');
  } else {
    const archivos = lecturas.map(l => l.fuente).filter(f => f !== 'tu respuesta' && f !== 'lo que dijiste después');
    S.propuesta = { items: R.items, lecturas, aclaraciones, notas, fuentes: archivos, pregunta: preguntaId, editar: false };
  }
  guardar();
  if (A.$('#ch-hilo')) pintar(true);
}

function guardarPropuesta() {
  const P = S.propuesta;
  const faltan = Imp.sinElegir(P.items);
  if (faltan) return A.aviso(`Falta elegir ${faltan === 1 ? '1 dato' : `${faltan} datos`}: márcalo o quita la casilla.`, true);
  if (!P.items.some(i => i.incluir)) return A.aviso('No hay nada marcado.', true);
  const r = A.aplicar(P.items);
  const nombres = Object.fromEntries(A.temas().map(t => [t.id, t.nombre]));
  const donde = [...new Set(r.secciones.map(s => nombres[s] ?? 'Tu negocio'))].join(', ');
  decir('hecho', r.guardados ? `Guardado en ${donde}.${r.sinLugar ? ` ${r.sinLugar} no cupieron (llegaste al máximo).` : ''}` : 'No se guardó nada.');
  S.aclarando = P.aclaraciones.join(' ');
  S.propuesta = null;
  guardar(); pintar(true);
}

function descartarPropuesta() { decir('hecho', 'No guardé nada de eso.'); S.propuesta = null; guardar(); pintar(true); }

/** Los botones de la charla. Devuelve true si el clic era de aquí. */
export function click(t) {
  const d = t.dataset;
  if (d.chDecir) { const q = actual(); if (q) corta(q, d.chDecir); return true; }
  if (t.hasAttribute('data-ch-guardar')) { guardarPropuesta(); return true; }
  if (t.hasAttribute('data-ch-corregir')) { S.propuesta.editar = !S.propuesta.editar; guardar(); pintar(); return true; }
  if (t.hasAttribute('data-ch-descartar')) { descartarPropuesta(); return true; }
  if (t.hasAttribute('data-ch-reintentar')) { const f = fallo; if (f) leer(f.materiales, f); return true; }
  if (t.hasAttribute('data-ch-ver')) { verDatos = !verDatos; pintar(); return true; }
  if (t.hasAttribute('data-ch-retomar')) { S.omitidas = []; S.despues = []; guardar(); pintar(true); return true; }
  if (t.hasAttribute('data-ch-publicar')) { A.irPaso(4); return true; }
  if (t.hasAttribute('data-ch-borrar')) {
    A.dialogo('Borrar la conversación', '<p>Se borra solo la charla con el asistente. Los datos de tu negocio quedan como están.</p>', () => { S = { ...NUEVA(), vista: 'asistente' }; guardar(); verDatos = false; pintar(); }, 'Borrar');
    return true;
  }
  return false;
}
/** Lo marcado en la revisión cambió: que quede guardado aunque se cierre la pantalla. */
export const recordar = () => guardar();
