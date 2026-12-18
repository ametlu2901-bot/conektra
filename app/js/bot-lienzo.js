/* El lienzo del bot con flujo (el «bot programable»): bloques unidos por líneas, de arriba abajo, y un panel a la
   derecha para editar el bloque elegido (o el celular de prueba si no hay ninguno elegido).
     • Arriba, el disparador del flujo; debajo, los pasos. Un «+» entre bloques y al final de cada rama agrega un paso.
     • Sin lógica a la vista: una pregunta se abre en caminos con frases («Toca «Precios»», «Dice «precio»»,
       «Escribió otra cosa», «No responde en 1 hora») y «Revisar horario» en «Abierto» / «Cerrado». La condición con
       reglas (campo, operador, valor) queda para expertos en «Más opciones».
     • Varios flujos en pestañas; «Ir a otro flujo» los une.
   Lo que se edita es B.flujo del borrador de bot-flujo.js (el mismo borrador que se guarda solo y se publica).
   El formato y las reglas están en flujo-motor.js: el celular de prueba usa el mismo motor que el servidor. */
import {
  TIPOS, RESPUESTAS, DISPARADORES, CAMPOS, OPERADORES, SIN_VALOR, CANALES_FLUJO, DIAS, MAX_PASOS, MAX_FLUJOS, MAX_OPCIONES,
  MAX_RAMAS, MAX_REGLAS, MAX_BOTON, HUMANO, salidasDe, ponerDestino, idNuevo, idsDe, avanzar, revisarFlujo,
  ESPERAS_RESPUESTA, MAX_PALABRAS, DIAS_CORTOS, diasTexto, horaTexto,
} from './flujo-motor.js?v=3';

let A = null;                    // { C, bot(), foto(agrupar), cambio(estructura), dibujarPanel(), dibujarTodo(), aviso }
let fActual = '';                // el flujo que se ve
let pSel = null;                 // null | 'disparador' | id del paso elegido
let menuMas = null;              // el «+» abierto: 'pid|clave' ('' de pid = el inicio del flujo)
let masOpciones = false;         // en ese menú, «Más opciones» (la condición avanzada) desplegado
let zoom = typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches ? 0.8 : 1;   // en el celular se ve más
const scrolls = {};              // dónde quedó el lienzo de cada flujo
let centrar = true;              // al cambiar de flujo, el disparador va al centro
let prueba = null;               // el celular de prueba
let oscuro = (() => { try { return localStorage.getItem('enlaza-lienzo-oscuro') === '1'; } catch (_) { return false; } })();

export const configurar = api => { A = api; };
export const esOscuro = () => oscuro;
export function reiniciar() { pSel = null; menuMas = null; prueba = null; centrar = true; }

const ICO = { disparador: 'rayo', mensaje: 'enviar', pregunta: 'pregunta', horario: 'calendario', condicion: 'ramas', humano: 'soporte', pagos: 'pago', esperar: 'reloj', ir: 'flecha' };
const AYUDA = {
  mensaje: 'Le escribe un texto.', pregunta: 'Le das botones y cada uno lleva a su respuesta.', horario: 'Un camino si estás abierto y otro si no.',
  condicion: 'Reglas a tu medida, para casos especiales.', humano: 'Le pasa el chat a tu equipo.', pagos: 'Le manda tus cuentas.',
  esperar: 'Espera unos minutos u horas.', ir: 'Sigue con otro flujo.',
};
const ORDEN_TIPOS = ['mensaje', 'pregunta', 'horario', 'humano', 'pagos', 'esperar', 'ir'];
const AVANZADOS = ['condicion'];
/** Las horas para «Revisar horario», cada media hora. */
const HORAS = Array.from({ length: 48 }, (_, k) => `${String(Math.floor(k / 2)).padStart(2, '0')}:${k % 2 ? '30' : '00'}`);
const corto = (t, n) => { t = String(t || '').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ------------------------------------------------------------------ datos
const doc = () => A.bot().flujo;
function flujo() {
  const d = doc(); if (!d) return null;
  let f = d.flujos.find(x => x.id === fActual);
  if (!f) { f = d.flujos[0] ?? null; fActual = f?.id ?? ''; centrar = true; }
  return f;
}
const pasos = f => Object.keys(f?.pasos ?? {}).length;
const totalPasos = () => doc()?.flujos.reduce((n, f) => n + pasos(f), 0) ?? 0;
/** Quién lleva a este paso: { pid, clave } ({ pid: '' , clave: 'inicio' } si es el primero). */
function padreDe(f, id) {
  if (f.inicio === id) return { pid: '', clave: 'inicio' };
  for (const [pid, p] of Object.entries(f.pasos)) for (const s of salidasDe(p)) if (s.destino === id) return { pid, clave: s.clave };
  return null;
}
const destinoDe = (f, pid, clave) => pid ? salidasDe(f.pasos[pid]).find(s => s.clave === clave)?.destino ?? null : f.inicio;
function conectar(f, pid, clave, id) { if (!pid) f.inicio = id; else ponerDestino(f.pasos[pid], clave, id); }
/** Todos los pasos que cuelgan de uno (él incluido). */
function subarbol(f, id, L = []) { const p = f.pasos[id]; if (!p) return L; L.push(id); salidasDe(p).forEach(s => s.destino && subarbol(f, s.destino, L)); return L; }
/** Las preguntas de todos los flujos (las condiciones pueden mirar sus respuestas). */
function preguntas() {
  return (doc()?.flujos ?? []).flatMap(f => Object.entries(f.pasos).filter(([, p]) => p.tipo === 'pregunta').map(([id, p]) => ({ id, p, f })));
}
const nombrePregunta = (id, p) => `Respuesta a «${corto(p.nombre || p.texto || 'Pregunta', 34)}»`;
const nombreCampo = c => c?.startsWith('p:') ? (preguntas().find(q => q.id === c.slice(2)) ? nombrePregunta(c.slice(2), preguntas().find(q => q.id === c.slice(2)).p) : 'Una pregunta borrada') : (CAMPOS.find(([k]) => k === c)?.[1] ?? 'Elige qué revisar');

function pasoNuevo(tipo, f, padre) {
  if (tipo === 'mensaje') return { tipo, nombre: '', texto: '', sig: null };
  if (tipo === 'pregunta') return { tipo, nombre: '', texto: '', respuesta: 'opciones', ramificar: true, opciones: [{ titulo: '', sig: null }, { titulo: '', sig: null }], palabras: [], esperaMin: 0, sig: null, invalida: null, sinrespuesta: null };
  if (tipo === 'horario') return { tipo, nombre: '', dias: [1, 2, 3, 4, 5, 6], desde: '08:00', hasta: '18:00', sig: null, cerrado: null };
  if (tipo === 'humano') return { tipo, nombre: '', equipo: '', texto: '' };
  if (tipo === 'pagos') return { tipo, nombre: '', texto: '', sig: null };
  if (tipo === 'esperar') return { tipo, nombre: '', cantidad: 30, unidad: 'minutos', sig: null };
  if (tipo === 'ir') return { tipo, nombre: '', flujo: doc().flujos.find(x => x.id !== f.id)?.id ?? '' };
  // condición: justo después de una pregunta con botones, una rama por botón
  const q = padre?.pid && padre.clave === 'sig' && f.pasos[padre.pid]?.tipo === 'pregunta' ? f.pasos[padre.pid] : null;
  const ops = q?.respuesta === 'opciones' ? q.opciones.map(o => o.titulo.trim()).filter(Boolean).slice(0, MAX_RAMAS) : [];
  if (ops.length) return { tipo, nombre: '¿Qué eligió?', ramas: ops.map((o, k) => ({ id: 'r' + k, nombre: corto(o, 30), todas: true, reglas: [{ campo: 'p:' + padre.pid, op: 'igual', valor: o }], sig: null })), sino: null };
  return { tipo, nombre: '', ramas: [{ id: 'r0', nombre: 'Rama 1', todas: true, reglas: [{ campo: q ? 'p:' + padre.pid : 'mensaje', op: q ? 'igual' : 'contiene', valor: '' }], sig: null }], sino: null };
}

// ------------------------------------------------------------------ cambios
function insertar(clave, tipo) {
  const f = flujo(); if (!f) return;
  if (pasos(f) >= MAX_PASOS) return A.aviso(`Caben hasta ${MAX_PASOS} pasos por flujo`, true);
  const [pid, cl] = clave.split('|');
  const despues = destinoDe(f, pid, cl);
  if (despues && (tipo === 'humano' || tipo === 'ir')) return;
  A.foto();
  const id = idNuevo(idsDe(doc()));
  const p = pasoNuevo(tipo, f, { pid, clave: cl });
  if (despues) ponerDestino(p, salidasDe(p)[0].clave, despues);
  f.pasos[id] = p;
  conectar(f, pid, cl, id);
  pSel = id; menuMas = null; masOpciones = false;
  A.cambio(); abrirPanel();
  enfocar('[data-fl-campo="texto"], [data-fl-campo="equipo"], [data-fl-rc="nombre"]');
}
function borrar(id) {
  const f = flujo(), p = f?.pasos[id]; if (!p) return;
  const padre = padreDe(f, id);
  const llenas = salidasDe(p).filter(s => s.destino);
  const hacer = () => {
    A.foto();
    // un paso de una sola salida (o con una sola rama con algo) se quita y lo de abajo sube; si no, se va con sus ramas
    const queda = llenas.length === 1 ? llenas[0].destino : null;
    const fuera = new Set(subarbol(f, id)); if (queda) subarbol(f, queda).forEach(x => fuera.delete(x));
    fuera.forEach(x => delete f.pasos[x]);
    if (padre) conectar(f, padre.pid, padre.clave, queda);
    pSel = null; A.cambio(); A.aviso('Paso borrado. Puedes deshacerlo.');
  };
  if (llenas.length > 1) {
    const n = new Set(llenas.flatMap(s => subarbol(f, s.destino))).size;
    return A.C.dialogo(`Borrar «${corto(p.nombre || TIPOS[p.tipo], 30)}»`, `<p>Se borra con sus ramas: ${n} ${n === 1 ? 'paso' : 'pasos'} más.</p>`, () => { hacer(); }, 'Borrar');
  }
  hacer();
}
function copiar(id) {
  const f = flujo(), p = f?.pasos[id]; if (!p) return;
  const s = salidasDe(p); if (!s.length) return;
  if (pasos(f) >= MAX_PASOS) return A.aviso(`Caben hasta ${MAX_PASOS} pasos por flujo`, true);
  A.foto();
  const nuevo = JSON.parse(JSON.stringify(p));
  salidasDe(nuevo).forEach(x => ponerDestino(nuevo, x.clave, null));
  if (nuevo.nombre) nuevo.nombre = corto(`${nuevo.nombre} (copia)`, 60);
  delete nuevo.pos;
  const nid = idNuevo(idsDe(doc()));
  ponerDestino(nuevo, s[0].clave, s[0].destino);
  ponerDestino(p, s[0].clave, nid);
  f.pasos[nid] = nuevo; pSel = nid; A.cambio();
}
function nuevoFlujo() {
  const d = doc(); if (d.flujos.length >= MAX_FLUJOS) return A.aviso(`Caben hasta ${MAX_FLUJOS} flujos`, true);
  A.foto();
  const id = idNuevo(idsDe(d));
  const hayConv = d.flujos.some(f => f.disparador.tipo === 'conversacion');
  d.flujos.push({ id, nombre: `Flujo ${d.flujos.length + 1}`, disparador: hayConv ? { tipo: 'palabra', palabras: [], exacta: false } : { tipo: 'conversacion' }, inicio: null, pasos: {} });
  fActual = id; pSel = 'disparador'; centrar = true; A.cambio(); abrirPanel();
  enfocar('[data-fl-flujo-campo="nombre"]');
}
function borrarFlujo() {
  const d = doc(), f = flujo(); if (!f) return;
  A.C.dialogo(`Borrar el flujo «${corto(f.nombre, 30)}»`, `<p>Se borra con sus ${pasos(f)} pasos. Los «Ir a otro flujo» que llevaban aquí quedan sin destino.</p>`, () => {
    A.foto();
    d.flujos = d.flujos.filter(x => x.id !== f.id);
    d.flujos.forEach(g => Object.values(g.pasos).forEach(p => { if (p.tipo === 'ir' && p.flujo === f.id) p.flujo = ''; }));
    fActual = d.flujos[0]?.id ?? ''; pSel = null; centrar = true; A.cambio();
  }, 'Borrar');
}

/** Los caminos de los botones que se borrarían al juntar todos en uno (queda el primero que tenga algo). */
function caminosQueSeBorran(p) { return p.opciones.map(o => o.sig).filter(Boolean).slice(p.sig ? 0 : 1); }
/** Todos los botones siguen por el mismo camino: el primero con algo pasa a «Respondió»; los demás se borran. */
function juntarCaminos(f, p) {
  const llenos = p.opciones.map(o => o.sig).filter(Boolean);
  if (!p.sig) p.sig = llenos.shift() ?? null;
  llenos.forEach(id => subarbol(f, id).forEach(x => delete f.pasos[x]));
  p.opciones.forEach(o => { o.sig = null; });
}
/** Si hay pasos que se borrarían, pregunta antes; si no, lo hace de una. */
function confirmarBorrado(f, raices, hacer, alCancelar) {
  const n = new Set(raices.flatMap(id => subarbol(f, id))).size;
  if (!n) return hacer();
  let hecho = false;
  const ventana = A.C.dialogo('¿Borrar esos pasos?', `<p>Se ${n === 1 ? 'borra 1 paso que cuelga' : `borran ${n} pasos que cuelgan`} de ahí. Puedes deshacerlo.</p>`, () => { hecho = true; hacer(); }, 'Borrar');
  // si cierra la ventana sin borrar, se deja como estaba
  if (alCancelar) ventana?.addEventListener('close', () => { if (!hecho) alCancelar(); });
}
function enfocar(sel) { setTimeout(() => { const el = A.C.$(`#panel ${sel}`); if (el && !el.value) el.focus({ preventScroll: true }); }, 30); }
function abrirPanel() { if (matchMedia('(max-width: 1000px)').matches) document.body.classList.add('panel4-abierto'); }

// ------------------------------------------------------------------ lienzo
export function lienzo() {
  const { C } = A, { I, esc } = C;
  const d = doc(), f = flujo();
  const tabs = d.flujos.map(x => `<button type="button" role="tab" class="fl5__tab" data-fl-flujo="${x.id}" aria-selected="${x.id === f?.id}">
      ${I[x.disparador.tipo === 'conversacion' ? 'chat' : x.disparador.tipo === 'palabra' ? 'lupa' : 'flecha']}<span>${esc(x.nombre)}</span>${marcaFlujo(x.id)}</button>`).join('');
  const total = f ? pasos(f) : 0;
  return `<div class="fl5${oscuro ? ' fl5--oscuro' : ''}">
    <div class="fl5__cabeza">
      <div class="modo-bot modo-bot--mini" role="radiogroup" aria-label="Cómo contesta el bot">
        <button type="button" class="modo-bot__op" role="radio" aria-checked="true" data-modo="menu"><b>Con flujo</b></button>
        <button type="button" class="modo-bot__op" role="radio" aria-checked="false" data-modo="ia"${C.db.permiteIA() ? '' : ' disabled title="En los planes Negocio y Acompañado"'}><b>Con IA</b></button>
      </div>
      <div class="fl5__tabs" role="tablist" aria-label="Tus flujos">${tabs}<button type="button" class="fl5__tab fl5__tab--nuevo" data-fl-nuevo${d.flujos.length >= MAX_FLUJOS ? ' disabled' : ''}>${I.mas}<span>Flujo</span></button></div>
    </div>
    ${A.convertido() ? `<p class="fl5__aviso">${I.info}<span>Pasamos tu menú a un flujo: hace lo mismo y ahora puedes agregarle preguntas, ramas y esperas. Tus clientes siguen viendo el menú de antes hasta que publiques.</span></p>` : ''}
    <div class="fl5__lienzo" id="fl-lienzo" tabindex="-1">
      <div class="fl5__arbol" id="fl-arbol" style="zoom:${zoom}">${f ? arbol(f) : '<p class="tenue">Crea tu primer flujo.</p>'}</div>
    </div>
    <div class="fl5__mandos">
      <span class="fl5__zoom"><button type="button" class="icono-btn" data-fl-zoom="-" aria-label="Alejar">${I.menos}</button><b>${Math.round(zoom * 100)}%</b><button type="button" class="icono-btn" data-fl-zoom="+" aria-label="Acercar">${I.mas}</button><button type="button" class="icono-btn" data-fl-zoom="ajustar" title="Que se vea todo" aria-label="Que se vea todo">${I.ajustar}</button></span>
      <button type="button" class="btn btn--mini btn--suave" data-fl-ordenar title="Vuelve a acomodar los cuadros de este flujo">${I.ajustar} Ordenar</button>
      <span class="fl5__ayuda-mover">Arrastra los cuadros para acomodarlos</span>
      <button type="button" class="icono-btn" data-fl-oscuro title="${oscuro ? 'Lienzo claro' : 'Lienzo oscuro'}" aria-label="${oscuro ? 'Lienzo claro' : 'Lienzo oscuro'}">${oscuro ? I.sol : I.luna}</button>
      <span class="fl5__contador${total >= MAX_PASOS ? ' fl5__contador--tope' : ''}">Pasos: <b>${total}</b> / ${MAX_PASOS}</span>
    </div>
    <details class="reglas4 fl5__reglas"><summary>${I.info} ¿Cuándo contesta el bot?</summary><ul class="ed__reglas">
      <li>Solo contesta cuando un cliente te escribe. «Llega una conversación» empieza si el bot no le escribió en las últimas 12 horas.</li>
      <li>Si tú respondiste ese chat en las últimas 12 horas, no se mete. «Pasar a una persona» lo calla 12 horas en ese chat.</li>
      <li>Una pregunta espera la respuesta hasta 24 horas. Con 3 botones o menos salen como botones; con más, como lista.</li>
      <li>Si el cliente escribe «menú», vuelve a empezar la bienvenida. Una palabra de otro flujo empieza ese flujo.</li>
      <li>«Esperar» llega hasta 23 horas: después WhatsApp ya no deja escribirle hasta que vuelva a escribir.</li>
    </ul></details>
  </div>`;
}

function marcaFlujo(fid) {
  const P = A.problemas().filter(p => p.f === fid);
  return P.some(p => p.error) ? '<i class="falta-dot falta-dot--error" title="Falta algo"></i>' : P.length ? '<i class="falta-dot falta-dot--aviso" title="Revisar"></i>' : '';
}
function marcaPaso(fid, pid) {
  const P = A.problemas().filter(p => p.f === fid && p.p === pid);
  return P.some(p => p.error) ? '<i class="falta-dot falta-dot--error" title="Falta algo"></i>' : P.length ? '<i class="falta-dot falta-dot--aviso" title="Revisar"></i>' : '';
}

/* El árbol con lugares libres: cada cuadro se puede arrastrar a donde quieras (se guarda en el paso: pos { x, y }).
   Los que no moviste se acomodan solos debajo del que los lleva (si mueves ese, lo siguen). «Ordenar» vuelve a
   acomodar todo. Las líneas son curvas que unen la parte de abajo de un cuadro con la de arriba del siguiente; sobre
   cada línea van su etiqueta («Toca «Precios»», «Cerrado»…) y su «+». */
const SEP_Y = 64, SEP_RAMA_Y = 118, SEP_X = 36, ANCHO_VACIO = 200, MARGEN = 70;
function arbol(f) {
  const { I, esc } = A.C;
  const d = f.disparador;
  const que = d.tipo === 'conversacion' ? 'Llega una conversación' : d.tipo === 'palabra' ? (d.palabras.length ? `Escribe: ${d.palabras.map(w => `«${esc(w)}»`).join(', ')}` : '<span class="falta">Escribe las palabras</span>') : 'Solo desde otro flujo';
  const disp = `<div class="fl5__nodo fl5__nodo--disparador${pSel === 'disparador' ? ' fl5__nodo--sel' : ''}" data-fl-sel="disparador" data-fl-id="disparador" role="button" tabindex="0">
      <span class="fl5__nodo-cab">${I.rayo}<b>Disparador</b>${marcaFlujo(f.id) && A.problemas().some(p => p.f === f.id && !p.p) ? '<i class="falta-dot falta-dot--error"></i>' : ''}</span>
      <span class="fl5__nodo-cuerpo">${que}</span></div>`;
  const nodos = Object.entries(f.pasos).map(([pid, p]) => nodo(f, pid, p)).join('');
  // una caja por salida: su etiqueta (si tiene) y su «+»
  const cajas = salidasTodas(f).map(x => {
    const clase = !x.etiqueta ? '' : x.clave === 'sig' || x.clave.startsWith('op:') ? 'ok' : x.clave.startsWith('pal:') ? 'pal' : x.clave === 'invalida' ? 'mal'
      : x.clave === 'sino' || x.clave === 'sinrespuesta' || x.clave === 'cerrado' ? 'sino' : 'rama';
    return `<div class="fl5__salida${menuMas === x.k ? ' fl5__salida--abierta' : ''}" data-fl-salida="${esc(x.k)}">${x.etiqueta ? `<span class="fl5__etq fl5e--${clase}" title="${esc(x.etiqueta)}">${esc(corto(x.etiqueta, 30))}</span>` : ''}${mas(f, x.pid, x.clave)}</div>`;
  }).join('');
  const finales = Object.entries(f.pasos).filter(([, p]) => !salidasDe(p).length)
    .map(([pid, p]) => `<span class="fl5__final" data-fl-final="${pid}">${p.tipo === 'ir' ? 'Sigue en otro flujo' : 'Termina: responde tu equipo'}</span>`).join('');
  return `<svg class="fl5__lineas" id="fl-lineas" aria-hidden="true"></svg>${disp}${nodos}${cajas}${finales}`;
}
/** Todas las salidas del flujo (también la del disparador al primer paso): { k, pid, clave, etiqueta, destino, tipo }. */
function salidasTodas(f) {
  const L = [{ k: '|inicio', pid: '', clave: 'inicio', etiqueta: '', destino: f.inicio ?? null, tipo: 'disparador' }];
  for (const [pid, p] of Object.entries(f.pasos)) for (const x of salidasDe(p)) L.push({ k: `${pid}|${x.clave}`, pid, ...x, etiqueta: salidasDe(p).length > 1 ? x.etiqueta : '', tipo: p.tipo });
  return L;
}
function mas(f, pid, clave) {
  const { I } = A.C;
  const k = `${pid}|${clave}`, abierto = menuMas === k, despues = !!destinoDe(f, pid, clave);
  const op = t => {
    const no = despues && (t === 'humano' || t === 'ir') || (t === 'ir' && doc().flujos.length < 2);
    return `<button type="button" role="menuitem" class="fl5__menu-op fl5t--${t}" data-fl-agregar="${t}"${no ? ' disabled' : ''} title="${no ? (t === 'ir' && !despues ? 'Crea otro flujo primero' : 'Solo al final de un camino') : ''}">${I[ICO[t]]}<span><b>${TIPOS[t]}</b><small>${AYUDA[t]}</small></span></button>`;
  };
  const menu = abierto ? `<div class="fl5__menu" role="menu">${ORDEN_TIPOS.map(op).join('')}
      <button type="button" class="fl5__menu-mas" data-fl-mas-opciones aria-expanded="${masOpciones}">${masOpciones ? 'Menos opciones' : 'Más opciones'}</button>
      ${masOpciones ? AVANZADOS.map(op).join('') : ''}</div>` : '';
  return `<span class="fl5__masbox"><button type="button" class="fl5__mas${abierto ? ' fl5__mas--abierto' : ''}" data-fl-mas="${k}" aria-label="Agregar un paso aquí" aria-expanded="${abierto}">${I.mas}</button>${menu}</span>`;
}

/** Dónde va cada cosa, en coordenadas del flujo (sin el margen del lienzo). medidas: alto de cada cuadro y ancho. */
function disposicion(f, altos, W) {
  const auto = {}, autoSlot = {}, padre = {};
  const memo = {};
  const ancho = id => {
    if (memo[id] != null) return memo[id];
    const s = salidasDe(f.pasos[id]);
    let a = W;
    if (s.length === 1) a = Math.max(W, s[0].destino ? ancho(s[0].destino) : W);
    else if (s.length > 1) a = Math.max(W, s.reduce((t, x) => t + (x.destino ? ancho(x.destino) : ANCHO_VACIO), 0) + SEP_X * (s.length - 1));
    return (memo[id] = a);
  };
  const colocar = (id, cx, y, de) => {
    if (auto[id]) return;
    auto[id] = { x: cx - W / 2, y }; padre[id] = de;
    const s = salidasDe(f.pasos[id]), h = altos[id] ?? 120;
    if (s.length === 1) {
      if (s[0].destino) colocar(s[0].destino, cx, y + h + SEP_Y, id);
      else autoSlot[`${id}|${s[0].clave}`] = { x: cx, y: y + h + 22 };
      return;
    }
    let x = cx - (s.reduce((t, z) => t + (z.destino ? ancho(z.destino) : ANCHO_VACIO), 0) + SEP_X * (s.length - 1)) / 2;
    for (const z of s) {
      const w = z.destino ? ancho(z.destino) : ANCHO_VACIO, c = x + w / 2;
      if (z.destino) colocar(z.destino, c, y + h + SEP_RAMA_Y, id);
      else autoSlot[`${id}|${z.clave}`] = { x: c, y: y + h + 46 };
      x += w + SEP_X;
    }
  };
  auto.disparador = { x: -W / 2, y: 0 };
  const hD = altos.disparador ?? 90;
  if (f.inicio) colocar(f.inicio, 0, hD + SEP_Y, 'disparador'); else autoSlot['|inicio'] = { x: 0, y: hD + 22 };
  // lo que el dueño movió manda; lo demás sigue a quien lo lleva
  const real = {};
  const guardado = id => (id === 'disparador' ? f.pos : f.pasos[id]?.pos);
  const lugar = id => {
    if (real[id]) return real[id];
    const g = guardado(id);
    if (g) return (real[id] = { x: g.x, y: g.y });
    const pa = padre[id];
    if (!pa) return (real[id] = { ...auto[id] });
    const rp = lugar(pa);
    return (real[id] = { x: rp.x + auto[id].x - auto[pa].x, y: rp.y + auto[id].y - auto[pa].y });
  };
  Object.keys(auto).forEach(lugar);
  const slots = {};
  for (const [k, sl] of Object.entries(autoSlot)) {
    const dueno = k.split('|')[0] || 'disparador', rd = lugar(dueno);
    slots[k] = { x: rd.x + sl.x - (auto[dueno].x + W / 2) + W / 2, y: rd.y + sl.y - auto[dueno].y };
  }
  return { real, slots };
}

let geo = null;          // lo último que se dibujó: { f, W, altos, ox, oy } (para mover sin redibujar)
/** Pone cada cuadro, caja y línea en su lugar (sin volver a escribir el HTML). */
function colocarTodo(fijar = null) {
  const a = A.C.$('#fl-arbol'), f = flujo(); if (!a || !f) return;
  const nodos = [...a.querySelectorAll('.fl5__nodo[data-fl-id]')];
  if (!nodos.length) return;
  const W = nodos[0].offsetWidth || 250;
  const altos = Object.fromEntries(nodos.map(n => [n.dataset.flId, n.offsetHeight]));
  const { real, slots } = disposicion(f, altos, W);
  const cajas = salidasTodas(f);
  // dónde va cada caja (etiqueta + «+») y por dónde pasa su línea
  const centro = id => ({ x: real[id].x + W / 2, abajo: real[id].y + (altos[id] ?? 100), arriba: real[id].y });
  const lineas = [], puntos = [];
  for (const c of cajas) {
    if (!real[c.pid || 'disparador']) continue;   // un paso suelto (no debería pasar): no se dibuja su línea
    const de = centro(c.pid || 'disparador');
    let caja, fin;
    if (c.destino && real[c.destino]) {
      const a2 = centro(c.destino);
      fin = { x: a2.x, y: a2.arriba };
      caja = c.etiqueta ? { x: a2.x, y: a2.arriba - 70 } : { x: (de.x + a2.x) / 2, y: (de.abajo + a2.arriba) / 2 - 12 };
    } else {
      const sl = slots[c.k] ?? { x: de.x, y: de.abajo + 30 };
      caja = { x: sl.x, y: sl.y };
      fin = { x: sl.x, y: sl.y + (c.etiqueta ? 4 : 2) };
    }
    lineas.push({ c, de, fin, caja });
    puntos.push([caja.x - 120, caja.y], [caja.x + 120, caja.y + 60]);
  }
  for (const id of Object.keys(real)) puntos.push([real[id].x, real[id].y], [real[id].x + W, real[id].y + (altos[id] ?? 100) + (salidasDe(f.pasos[id]).length ? 0 : 40)]);
  const minX = Math.min(...puntos.map(p => p[0])), minY = Math.min(...puntos.map(p => p[1]));
  const maxX = Math.max(...puntos.map(p => p[0])), maxY = Math.max(...puntos.map(p => p[1]));
  // mientras se arrastra, el margen no se mueve (si no, todo saltaría); si hace falta más lugar, crece
  let ox = MARGEN - minX, oy = MARGEN - minY;
  if (fijar) { ox = Math.max(fijar.ox, ox); oy = Math.max(fijar.oy, oy); }
  geo = { f, W, altos, ox, oy };
  // el mismo margen a los cuatro lados (los menús del «+» que se salen igual se pueden ver: el lienzo se estira)
  a.style.width = `${maxX + ox + MARGEN}px`;
  a.style.height = `${maxY + oy + MARGEN + 120}px`;
  for (const n of nodos) { const r = real[n.dataset.flId]; if (r) { n.style.left = `${r.x + ox}px`; n.style.top = `${r.y + oy}px`; } }
  for (const fi of a.querySelectorAll('[data-fl-final]')) { const r = real[fi.dataset.flFinal]; if (r) { fi.style.left = `${r.x + ox + W / 2}px`; fi.style.top = `${r.y + oy + (altos[fi.dataset.flFinal] ?? 100) + 12}px`; } }
  const porK = Object.fromEntries([...a.querySelectorAll('[data-fl-salida]')].map(e => [e.dataset.flSalida, e]));
  const svg = A.C.$('#fl-lineas', a);
  svg.setAttribute('width', a.style.width); svg.setAttribute('height', a.style.height);
  svg.innerHTML = lineas.map(({ c, de, fin, caja }) => {
    const e = porK[c.k]; if (e) { e.style.left = `${caja.x + ox}px`; e.style.top = `${caja.y + oy}px`; }
    const x1 = de.x + ox, y1 = de.abajo + oy, x2 = fin.x + ox, y2 = fin.y + oy, m = Math.max(24, Math.abs(y2 - y1) / 2);
    return `<path class="fl5__linea fl5l--${c.tipo}${c.destino ? '' : ' fl5__linea--abierta'}" d="M${x1},${y1} C${x1},${y1 + m} ${x2},${y2 - m} ${x2},${y2}"/>`;
  }).join('');
  return geo;
}

function resumen(p) {
  const { esc, db } = A.C;
  const falta = t => `<span class="falta">${t}</span>`;
  if (p.tipo === 'mensaje') return p.texto.trim() ? `<i>${esc(corto(p.texto, 110))}</i>` : falta('Falta el mensaje');
  if (p.tipo === 'pregunta') {
    const t = p.texto.trim() ? `<i>${esc(corto(p.texto, 80))}</i>` : falta('Falta la pregunta');
    const ops = p.opciones.map(o => o.titulo.trim()).filter(Boolean);
    if (p.respuesta !== 'opciones') return `${t}<span class="fl5__espera">Espera ${RESPUESTAS.find(([r]) => r === p.respuesta)[1].toLowerCase()}</span>`;
    return `${t}<span class="fl5__chips">${ops.length ? ops.slice(0, 4).map(o => `<em>${esc(corto(o, 18))}</em>`).join('') + (ops.length > 4 ? `<em>+${ops.length - 4}</em>` : '') : falta('Sin opciones')}</span>`;
  }
  if (p.tipo === 'horario') return p.dias.length ? `${diasTexto(p.dias)} · ${horaTexto(p.desde)} a ${horaTexto(p.hasta)}` : falta('Elige los días');
  if (p.tipo === 'condicion') {
    const n = p.ramas.reduce((k, r) => k + r.reglas.length, 0);
    return `${p.ramas.length} ${p.ramas.length === 1 ? 'rama' : 'ramas'} · ${n} ${n === 1 ? 'condición' : 'condiciones'}`;
  }
  if (p.tipo === 'humano') return `Pasa el chat a <i>${esc(p.equipo || 'tu equipo')}</i>`;
  if (p.tipo === 'pagos') { const n = db.pagos().length; return n ? `Manda tus ${n} formas de pago` : falta('No tienes formas de pago'); }
  if (p.tipo === 'esperar') return `Espera ${p.cantidad} ${p.unidad === 'horas' ? (p.cantidad === 1 ? 'hora' : 'horas') : (p.cantidad === 1 ? 'minuto' : 'minutos')}`;
  if (p.tipo === 'ir') { const g = doc().flujos.find(x => x.id === p.flujo); return g ? `Sigue en «${esc(g.nombre)}»` : falta('Elige el flujo'); }
  return '';
}
function nodo(f, pid, p) {
  const { I, esc } = A.C;
  const visto = prueba && !pSel && prueba.recorrido.has(pid);
  const sel = pSel === pid;
  return `<div class="fl5__nodo fl5t--${p.tipo}${sel ? ' fl5__nodo--sel' : ''}${visto ? ' fl5__nodo--visto' : ''}" data-fl-sel="${pid}" data-fl-id="${pid}" role="button" tabindex="0" aria-label="${esc(TIPOS[p.tipo])}${p.nombre ? ': ' + esc(p.nombre) : ''}">
      ${sel ? `<span class="fl5__herr">${salidasDe(p).length ? `<button type="button" class="icono-btn" data-fl-copiar="${pid}" title="Duplicar" aria-label="Duplicar">${I.copiar}</button>` : ''}<button type="button" class="icono-btn" data-fl-borrar="${pid}" title="Borrar" aria-label="Borrar">${I.basura}</button></span>` : ''}
      <span class="fl5__nodo-cab">${I[ICO[p.tipo]]}<b>${esc(p.nombre || TIPOS[p.tipo])}</b>${marcaPaso(f.id, pid)}</span>
      <span class="fl5__nodo-cuerpo">${resumen(p)}</span></div>`;
}

/** Antes de redibujar el lienzo: guarda dónde estaba. */
export function antes() {
  const l = A.C.$('#fl-lienzo'); if (l && fActual) scrolls[fActual] = [l.scrollLeft, l.scrollTop];
}
let arrastrado = false;   // se acaba de mover un cuadro: ese clic no lo abre
/** Después de dibujar: cada cosa a su lugar, vuelve a donde estaba (o centra el disparador), deja arrastrar el lienzo
 *  (en un espacio vacío) y mover los cuadros (tomándolos). */
export function despues() {
  const l = A.C.$('#fl-lienzo'), a = A.C.$('#fl-arbol'); if (!l) return;
  colocarTodo();
  const s = scrolls[fActual];
  if (centrar || !s) {
    const d = A.C.$('[data-fl-id="disparador"]', a);
    l.scrollLeft = d ? Math.max(0, (d.offsetLeft + d.offsetWidth / 2) * zoom - l.clientWidth / 2) : 0; l.scrollTop = 0; centrar = false;
  } else [l.scrollLeft, l.scrollTop] = s;
  let arr = null, mov = null;
  l.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button, input, textarea, select, .fl5__menu')) return;
    const n = e.target.closest('.fl5__nodo[data-fl-id]');
    if (n) {   // tomar un cuadro
      const id = n.dataset.flId, f = flujo(), g = geo; if (!f || !g) return;
      mov = { id, n, x: e.clientX, y: e.clientY, x0: parseFloat(n.style.left) - g.ox, y0: parseFloat(n.style.top) - g.oy, fijo: { ox: g.ox, oy: g.oy }, movido: false };
      e.preventDefault();   // que no se seleccione texto mientras se arrastra
      n.setPointerCapture(e.pointerId); return;
    }
    arr = { x: e.clientX, y: e.clientY, l: l.scrollLeft, t: l.scrollTop }; l.classList.add('fl5__lienzo--arrastra'); l.setPointerCapture(e.pointerId);
  });
  l.addEventListener('pointermove', e => {
    if (mov) {
      const dx = (e.clientX - mov.x) / zoom, dy = (e.clientY - mov.y) / zoom;
      if (!mov.movido && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!mov.movido) { mov.movido = true; A.foto(); mov.n.classList.add('fl5__nodo--arrastra'); l.classList.add('fl5__lienzo--moviendo'); }
      const f = flujo(), pos = { x: Math.round(mov.x0 + dx), y: Math.round(mov.y0 + dy) };
      if (mov.id === 'disparador') f.pos = pos; else if (f.pasos[mov.id]) f.pasos[mov.id].pos = pos;
      const antesO = { ox: geo.ox, oy: geo.oy }, g = colocarTodo(mov.fijo);
      // si el lienzo creció hacia la izquierda o hacia arriba, se corre la vista para que nada salte
      if (g.ox !== antesO.ox) l.scrollLeft += (g.ox - antesO.ox) * zoom;
      if (g.oy !== antesO.oy) l.scrollTop += (g.oy - antesO.oy) * zoom;
      mov.fijo = { ox: g.ox, oy: g.oy };
      return;
    }
    if (!arr) return; l.scrollLeft = arr.l - (e.clientX - arr.x); l.scrollTop = arr.t - (e.clientY - arr.y);
  });
  const soltar = () => {
    if (mov?.movido) { arrastrado = true; setTimeout(() => { arrastrado = false; }, 0); mov.n.classList.remove('fl5__nodo--arrastra'); l.classList.remove('fl5__lienzo--moviendo'); A.cambio(false); }
    mov = null; arr = null; l.classList.remove('fl5__lienzo--arrastra');
  };
  l.addEventListener('pointerup', soltar); l.addEventListener('pointercancel', soltar);
  // el clic que termina un arrastre no abre el cuadro
  l.addEventListener('click', e => { if (arrastrado) { e.stopPropagation(); e.preventDefault(); arrastrado = false; } }, true);
  l.addEventListener('scroll', () => { scrolls[fActual] = [l.scrollLeft, l.scrollTop]; }, { passive: true });
  l.addEventListener('keydown', e => {
    const n = e.target.closest?.('.fl5__nodo'); if (!n) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); n.click(); return; }
    // con el teclado: Alt + flechas mueve el cuadro
    const paso = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (!paso || !e.altKey || !geo) return;
    e.preventDefault();
    const f = flujo(), id = n.dataset.flId, pos = { x: Math.round(parseFloat(n.style.left) - geo.ox + paso[0]), y: Math.round(parseFloat(n.style.top) - geo.oy + paso[1]) };
    A.foto(true);
    if (id === 'disparador') f.pos = pos; else if (f.pasos[id]) f.pasos[id].pos = pos;
    colocarTodo(geo); A.cambio(false);
  });
}
function ponerZoom(z) {
  zoom = Math.min(1.4, Math.max(0.3, Math.round(z * 100) / 100));
  const a = A.C.$('#fl-arbol'); if (a) a.style.zoom = zoom;
  const b = A.C.$('.fl5__zoom b'); if (b) b.textContent = `${Math.round(zoom * 100)}%`;
}

// ------------------------------------------------------------------ panel
export function panel() {
  const f = flujo();
  if (pSel === 'disparador' && f) return panelDisparador(f);
  const p = f?.pasos[pSel];
  if (p) return panelPaso(f, pSel, p);
  pSel = null;
  return panelPrueba();
}
const campoTexto = (etq, campo, valor, ph, max, filas = 3, chips = true) => `<label class="ed__campo"><span class="ed__etq">${etq}</span>
    <textarea class="ed__texto" id="fl-${campo}" data-fl-campo="${campo}" rows="${filas}" maxlength="${max}" placeholder="${ph}">${A.C.esc(valor)}</textarea></label>
    <div class="ed__pie">${chips ? `<span class="fl5p__chips"><button type="button" class="enlace-btn" data-fl-insertar="{nombre}" data-en="fl-${campo}">+ Nombre del cliente</button><button type="button" class="enlace-btn" data-fl-insertar="{negocio}" data-en="fl-${campo}">+ Tu negocio</button><button type="button" class="enlace-btn" data-fl-insertar="{respuesta}" data-en="fl-${campo}" title="La última respuesta del cliente">+ Su respuesta</button></span>` : ''}<small class="ed__cuenta" data-cuenta-de="fl-${campo}">${valor.length} / ${max}</small></div>`;

function cabPanel(tipo, titulo, botones = '') {
  const { I, esc } = A.C;
  return `<header class="fl5p__cab fl5t--${tipo}"><span class="fl5p__ico">${I[ICO[tipo]]}</span><div><small>${esc(tipo === 'disparador' ? 'Disparador' : TIPOS[tipo])}</small><h3>${esc(titulo)}</h3></div>
    <span class="fl5p__acc">${botones}<button type="button" class="icono-btn" data-fl-cerrar title="Cerrar" aria-label="Cerrar">${I.cerrar}</button></span></header>`;
}
function avisosPaso(fid, pid) {
  const { esc } = A.C;
  const P = A.problemas().filter(p => p.f === fid && (pid ? p.p === pid : !p.p));
  return `<div id="fl-avisos">${P.length ? `<ul class="ed__avisos">${P.map(p => `<li class="${p.error ? 'error' : ''}">${esc(p.texto.replace(/^[^:]+: /, ''))}</li>`).join('')}</ul>` : ''}</div>`;
}

function panelDisparador(f) {
  const { esc, I } = A.C, d = f.disparador;
  return `<div class="fl5p">${cabPanel('disparador', f.nombre, `<button type="button" class="icono-btn" data-fl-borrar-flujo title="Borrar este flujo" aria-label="Borrar este flujo">${I.basura}</button>`)}
    <div class="fl5p__cuerpo">${avisosPaso(f.id, null)}
      <label class="ed__campo"><span class="ed__etq">Nombre del flujo</span><input class="ed__input" data-fl-flujo-campo="nombre" value="${esc(f.nombre)}" maxlength="40" placeholder="Ej.: Bienvenida"></label>
      <div class="ed__campo"><span class="ed__etq">¿Cuándo empieza?</span>
        <div class="fl5p__opciones" role="radiogroup">${DISPARADORES.map(([t, n]) => `<button type="button" role="radio" class="fl5p__opcion" data-fl-disp="${t}" aria-checked="${d.tipo === t}"><b>${n}</b><small>${t === 'conversacion' ? 'Cuando alguien te escribe y el bot no le escribió en 12 horas.' : t === 'palabra' ? 'Cuando el mensaje tiene una de tus palabras, aunque esté en otro flujo.' : 'Lo empieza un paso «Ir a otro flujo».'}</small></button>`).join('')}</div></div>
      ${d.tipo === 'palabra' ? `<label class="ed__campo"><span class="ed__etq">Palabras (separadas por comas)</span><input class="ed__input" data-fl-flujo-campo="palabras" value="${esc(d.palabras.join(', '))}" maxlength="400" placeholder="precio, cotizar, cuánto cuesta"></label>
        <label class="fl5p__check"><input type="checkbox" data-fl-flujo-campo="exacta"${d.exacta ? ' checked' : ''}><span>Solo si escribe exactamente esa palabra (si no, basta con que la tenga en su mensaje)</span></label>` : ''}
      <p class="nota">No importan las mayúsculas ni las tildes.</p>
    </div></div>`;
}

function panelPaso(f, pid, p) {
  const { esc, I, db } = A.C;
  const botones = `${salidasDe(p).length ? `<button type="button" class="icono-btn" data-fl-copiar="${pid}" title="Duplicar" aria-label="Duplicar">${I.copiar}</button>` : ''}<button type="button" class="icono-btn" data-fl-borrar="${pid}" title="Borrar" aria-label="Borrar">${I.basura}</button>`;
  let cuerpo = '';
  if (p.tipo === 'mensaje') cuerpo = campoTexto('El bot le escribe', 'texto', p.texto, 'Ej.: ¡Gracias! En un momento te respondemos.', 4000, 4);
  if (p.tipo === 'pregunta') {
    const ops = p.opciones;
    cuerpo = `${campoTexto('La pregunta', 'texto', p.texto, 'Ej.: ¿Con quién quieres hablar?', 1000, 3)}
      <div class="ed__campo"><span class="ed__etq">¿Cómo responde?</span><div class="fl5p__seg" role="radiogroup">${RESPUESTAS.map(([r, n]) => `<button type="button" role="radio" data-fl-resp="${r}" aria-checked="${p.respuesta === r}">${n}</button>`).join('')}</div></div>
      ${p.respuesta === 'opciones' ? `<div class="ed__campo"><span class="ed__etq">Botones (${ops.length} de ${MAX_OPCIONES})</span>
        <ol class="fl5p__ops">${ops.map((o, k) => `<li><span class="op4__num op4__num--sub">${k + 1}</span><input class="ed__input" data-fl-op="${k}" value="${esc(o.titulo)}" maxlength="24" placeholder="Botón ${k + 1}" aria-label="Botón ${k + 1}">
          <button type="button" class="icono-btn" data-fl-op-mover="${k}:-1"${k ? '' : ' disabled'} aria-label="Subir">${I.arriba}</button><button type="button" class="icono-btn" data-fl-op-quitar="${k}" aria-label="Quitar">${I.cerrar}</button></li>`).join('')}</ol>
        <button type="button" class="ops4__agregar ops4__agregar--sub" data-fl-op-mas${ops.length >= MAX_OPCIONES ? ' disabled' : ''}>${I.mas} Agregar un botón</button>
        <label class="fl5p__check"><input type="checkbox" data-fl-ramificar${p.ramificar ? ' checked' : ''}><span><b>Cada botón lleva a su propia respuesta.</b> Desmárcalo si todos siguen igual (por ejemplo, cuando solo guardas lo que eligió).</span></label>
        <small class="tenue">Con 3 o menos salen como botones (hasta ${MAX_BOTON} letras); con más, como una lista. También puede escribir el número o el nombre.</small></div>`
        : `<p class="ed__auto">${I.info}<span>${p.respuesta === 'texto' ? 'Cualquier texto sirve: sigue por «Respondió» y queda guardado como su respuesta.' : `Si no escribe ${p.respuesta === 'numero' ? 'un número' : p.respuesta === 'correo' ? 'un correo' : 'un teléfono'}, sigue por «Escribió otra cosa».`}</span></p>`}
      <div class="ed__campo"><span class="ed__etq">Si escribe una palabra</span>
        ${(p.palabras ?? []).map((w, k) => `<div class="fl5p__palabra"><span>Si dice</span><input class="ed__input" data-fl-pal="${k}" value="${esc(w.palabras.join(', '))}" maxlength="400" placeholder="precio, cuánto cuesta, costo" aria-label="Palabras">
          <button type="button" class="icono-btn" data-fl-pal-quitar="${k}" aria-label="Quitar">${I.cerrar}</button></div>`).join('')}
        <button type="button" class="ops4__agregar ops4__agregar--sub" data-fl-pal-mas${(p.palabras ?? []).length >= MAX_PALABRAS ? ' disabled' : ''}>${I.mas} Si escribe una palabra…</button>
        <small class="tenue">Cada grupo de palabras abre su propio camino en el lienzo. Basta con que su mensaje tenga una; no importan las mayúsculas ni las tildes.</small></div>
      <label class="ed__campo"><span class="ed__etq">Si no responde</span>
        <select class="ed__input" data-fl-campo="esperaMin"><option value="0"${p.esperaMin ? '' : ' selected'}>Espera su respuesta (hasta 24 horas)</option>${ESPERAS_RESPUESTA.map(([m, n]) => `<option value="${m}"${p.esperaMin === m ? ' selected' : ''}>Si no responde en ${n}, sigue por otro camino</option>`).join('')}</select></label>
      <p class="ed__auto">${I.ramas}<span><b>Escribió otra cosa</b>: si no tocó un botón ni dijo una de tus palabras. Si lo dejas vacío, el bot repite la pregunta una vez y después espera a tu equipo.</span></p>`;
  }
  if (p.tipo === 'horario') {
    const hora = (c, v) => `<select class="ed__input" data-fl-campo="${c}" aria-label="${c === 'desde' ? 'Desde' : 'Hasta'}">${HORAS.map(h => `<option value="${h}"${v === h ? ' selected' : ''}>${horaTexto(h)}</option>`).join('')}</select>`;
    const preset = (dias, n) => `<button type="button" class="fl5p__preset" data-fl-dias="${dias.join(',')}" aria-pressed="${dias.join() === p.dias.join()}">${n}</button>`;
    cuerpo = `<div class="ed__campo"><span class="ed__etq">¿Qué días atiendes?</span>
        <div class="fl5p__dias" role="group">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-fl-dia="${d}" aria-pressed="${p.dias.includes(d)}">${DIAS_CORTOS[d]}</button>`).join('')}</div>
        <div class="fl5p__presets">${preset([1, 2, 3, 4, 5], 'Lun a vie')}${preset([1, 2, 3, 4, 5, 6], 'Lun a sáb')}${preset([0, 1, 2, 3, 4, 5, 6], 'Todos los días')}</div></div>
      <div class="ed__campo"><span class="ed__etq">¿En qué horario?</span><div class="fl5p__horas"><span>De</span>${hora('desde', p.desde)}<span>a</span>${hora('hasta', p.hasta)}</div></div>
      <p class="ed__auto">${I.calendario}<span>Si te escriben en ese horario, sigue por <b>Abierto</b>; si no, por <b>Cerrado</b> (por ejemplo: «Ahora estamos cerrados, te respondemos mañana»). Es la hora de Panamá.</span></p>`;
  }
  if (p.tipo === 'condicion') cuerpo = `<p class="ed__auto">${I.info}<span>Para casos especiales. Lo de todos los días ya está más fácil: los botones de <b>Hacer una pregunta</b>, «Si escribe una palabra» y <b>Revisar horario</b>.</span></p>${cuerpoCondicion(f, pid, p)}`;
  if (p.tipo === 'humano') cuerpo = `<label class="ed__campo"><span class="ed__etq">¿A quién? (opcional)</span><input class="ed__input" data-fl-campo="equipo" value="${esc(p.equipo)}" maxlength="60" placeholder="Ej.: Ventas, Soporte, Luis"></label>
      ${campoTexto('Le escribe', 'texto', p.texto, HUMANO, 1000, 3, false)}
      <p class="ed__auto">${I.soporte}<span>Te avisa en Inicio${p.equipo ? ` («Un cliente pidió hablar con ${esc(p.equipo)}»)` : ''} y el bot se calla 12 horas en ese chat. Aquí termina el flujo.</span></p>`;
  if (p.tipo === 'pagos') cuerpo = `${campoTexto('Antes de las cuentas (opcional)', 'texto', p.texto, 'Ej.: Puedes pagarnos así:', 1000, 2)}
      <p class="ed__auto">${I.pago}<span>Le manda las formas de pago de <a href="#/ajustes">Ajustes</a>.${db.pagos().length ? ` Tienes ${db.pagos().length}.` : ' <b class="rojo">Todavía no agregaste ninguna.</b>'}</span></p>`;
  if (p.tipo === 'esperar') cuerpo = `<div class="ed__campo"><span class="ed__etq">Esperar</span><div class="fl5p__fila">
      <input class="ed__input" type="number" min="1" max="${p.unidad === 'horas' ? 23 : 1380}" data-fl-campo="cantidad" value="${p.cantidad}" aria-label="Cuánto">
      <select class="ed__input" data-fl-campo="unidad" aria-label="Unidad"><option value="minutos"${p.unidad === 'minutos' ? ' selected' : ''}>minutos</option><option value="horas"${p.unidad === 'horas' ? ' selected' : ''}>horas</option></select></div></div>
      <p class="ed__auto">${I.reloj}<span>Después sigue con el paso de abajo. Si para entonces pasaron más de 24 horas desde su último mensaje, o alguien de tu equipo ya le escribió, el flujo se detiene.</span></p>`;
  if (p.tipo === 'ir') {
    const otros = doc().flujos.filter(x => x.id !== f.id);
    cuerpo = `<label class="ed__campo"><span class="ed__etq">Sigue en el flujo</span><select class="ed__input" data-fl-campo="flujo"><option value="">Elige un flujo</option>${otros.map(x => `<option value="${x.id}"${p.flujo === x.id ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></label>
      <p class="ed__auto">${I.flecha}<span>Las respuestas que ya dio siguen sirviendo en el otro flujo.</span></p>`;
  }
  return `<div class="fl5p">${cabPanel(p.tipo, p.nombre || TIPOS[p.tipo], botones)}
    <div class="fl5p__cuerpo">${avisosPaso(f.id, pid)}
      <label class="ed__campo"><span class="ed__etq">Nombre del paso <small class="tenue">(solo lo ves tú)</small></span><input class="ed__input" data-fl-campo="nombre" value="${esc(p.nombre)}" maxlength="60" placeholder="${esc(TIPOS[p.tipo])}"></label>
      ${cuerpo}
      <div class="fl5p__pie"><button type="button" class="btn btn--mini btn--tinta" data-fl-cerrar>Listo</button></div>
    </div></div>`;
}

function cuerpoCondicion(f, pid, p) {
  const { esc, I } = A.C;
  const qs = preguntas();
  const opcionesCampo = c => `<option value="" disabled${c ? '' : ' selected'}>Elige qué revisar</option>
    ${qs.length ? `<optgroup label="Respuestas">${qs.map(q => `<option value="p:${q.id}"${c === 'p:' + q.id ? ' selected' : ''}>${esc(nombrePregunta(q.id, q.p))}${q.f.id !== f.id ? ` (${esc(q.f.nombre)})` : ''}</option>`).join('')}</optgroup>` : ''}
    <optgroup label="Del chat">${CAMPOS.map(([k, n]) => `<option value="${k}"${c === k ? ' selected' : ''}>${n}</option>`).join('')}</optgroup>
    ${c?.startsWith('p:') && !qs.some(q => 'p:' + q.id === c) ? `<option value="${esc(c)}" selected>Una pregunta borrada</option>` : ''}`;
  const valor = (g, k, j) => {
    const at = `data-fl-regla="${k}:${j}" data-fl-rf="valor"`;
    if (SIN_VALOR.includes(g.op)) return '';
    const q = g.campo.startsWith('p:') ? qs.find(x => x.id === g.campo.slice(2))?.p : null;
    const lista = q?.respuesta === 'opciones' && ['igual', 'distinto'].includes(g.op) ? q.opciones.map(o => o.titulo.trim()).filter(Boolean)
      : g.campo === 'canal' && ['igual', 'distinto'].includes(g.op) ? CANALES_FLUJO.map(([v]) => v)
      : g.campo === 'dia' && ['igual', 'distinto'].includes(g.op) ? DIAS : null;
    if (lista) {
      const nombre = v => g.campo === 'canal' ? CANALES_FLUJO.find(([x]) => x === v)?.[1] ?? v : v;
      return `<select class="ed__input" ${at} aria-label="Valor"><option value="" disabled${g.valor ? '' : ' selected'}>Elige</option>${lista.map(v => `<option value="${esc(v)}"${g.valor === v ? ' selected' : ''}>${esc(nombre(v))}</option>`).join('')}${g.valor && !lista.includes(g.valor) ? `<option selected>${esc(g.valor)}</option>` : ''}</select>`;
    }
    const ph = g.op === 'uno_de' ? (g.campo === 'dia' ? 'sábado, domingo' : 'separados por comas') : g.campo === 'hora' ? 'Ej.: 18' : 'Valor';
    return `<input class="ed__input" ${at} value="${esc(g.valor)}" maxlength="200" placeholder="${ph}" aria-label="Valor"${['mayor', 'menor'].includes(g.op) ? ' inputmode="decimal"' : ''}>`;
  };
  const ramas = p.ramas.map((r, k) => `<section class="fl5p__rama">
      <header><span class="fl5p__rama-ico">${I.ramas}</span><input class="ed__input fl5p__rama-nombre" data-fl-rama="${k}" data-fl-rc="nombre" value="${esc(r.nombre)}" maxlength="30" placeholder="Rama ${k + 1}" aria-label="Nombre de la rama">
        <button type="button" class="icono-btn" data-fl-rama-copiar="${k}"${p.ramas.length >= MAX_RAMAS ? ' disabled' : ''} title="Duplicar rama" aria-label="Duplicar rama">${I.copiar}</button><button type="button" class="icono-btn" data-fl-rama-quitar="${k}" title="Borrar rama" aria-label="Borrar rama">${I.basura}</button></header>
      ${r.reglas.map((g, j) => `${j ? `<button type="button" class="fl5p__yo" data-fl-todas="${k}" title="Cambiar">${r.todas ? 'y' : 'o'}</button>` : ''}<div class="fl5p__regla">
        <label><span>Revisa</span><select class="ed__input" data-fl-regla="${k}:${j}" data-fl-rf="campo">${opcionesCampo(g.campo)}</select></label>
        <label><span>Operador</span><select class="ed__input" data-fl-regla="${k}:${j}" data-fl-rf="op">${OPERADORES.map(([o, n]) => `<option value="${o}"${g.op === o ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
        ${SIN_VALOR.includes(g.op) ? '' : `<label class="fl5p__valor"><span>Valor</span>${valor(g, k, j)}</label>`}
        <button type="button" class="icono-btn fl5p__regla-x" data-fl-regla-quitar="${k}:${j}" aria-label="Quitar condición">${I.cerrar}</button></div>`).join('')}
      <div class="fl5p__rama-pie">${r.reglas.length > 1 ? `<span class="tenue">${r.todas ? 'Se cumplen todas' : 'Se cumple alguna'}</span>` : '<span></span>'}<button type="button" class="btn btn--mini btn--suave" data-fl-regla-mas="${k}"${r.reglas.length >= MAX_REGLAS ? ' disabled' : ''}>${I.mas} Agregar condición</button></div>
    </section>`).join('');
  const padre = padreDe(f, pid), q = padre?.pid && f.pasos[padre.pid]?.tipo === 'pregunta' && f.pasos[padre.pid].respuesta === 'opciones' ? padre.pid : null;
  return `<div class="fl5p__ramas-cab"><p class="tenue">Revisa las ramas en orden y sigue por la primera que se cumple. Si ninguna, por «Si no».</p>
      <button type="button" class="btn btn--mini btn--tinta" data-fl-rama-mas${p.ramas.length >= MAX_RAMAS ? ' disabled' : ''}>${I.mas} Agregar rama</button></div>
    ${q ? `<button type="button" class="enlace-btn fl5p__por-opcion" data-fl-ramas-opciones="${q}">Una rama por cada botón de la pregunta de arriba</button>` : ''}
    ${ramas}
    <p class="ed__auto">${I.reloj}<span>La hora y el día son los de Panamá. «Hora» va de 0 a 23: por ejemplo, «es mayor que 17» es desde las 6:00 p. m.</span></p>`;
}

// ------------------------------------------------------------------ celular de prueba (mismo motor que el servidor)
const NOTA_PAUSA = 'El bot ya no contesta: le pasó el chat a tu equipo y se calla 12 horas en este chat.';
function ctxPrueba(abrir) { const { db } = A.C; return { ahora: Date.now(), abrir, canal: 'whatsapp', nombre: 'Ana Pérez', negocio: db.negocio().nombre, pagos: db.pagos(), zona: 'America/Panama' }; }
export function probar() { pSel = null; prueba = null; menuMas = null; }
function empezarPrueba() {
  prueba = { est: null, hist: [], recorrido: new Set(), pausado: false, lista: null };
  enviarPrueba({ tipo: 'mensaje', texto: 'Hola, buenas' }, 'Hola, buenas', true);
}
function enviarPrueba(ev, dice, abrir = false) {
  if (!prueba) empezarPrueba();   // la prueba se pudo reiniciar (otro modo, un redibujo) con el celular aún en pantalla
  const P = prueba;
  P.lista = null;
  if (dice) P.hist.push({ lado: 'out', texto: dice });
  if (P.pausado) { P.hist.push({ nota: NOTA_PAUSA }); return; }
  const antes = P.est;
  const R = avanzar(doc(), P.est, ev, ctxPrueba(abrir));
  R.recorrido.forEach(x => P.recorrido.add(x));
  R.salidas.forEach(s => P.hist.push({ lado: 'in', texto: s.texto, opciones: s.opciones }));
  P.est = R.estado;
  if (R.humano) { P.pausado = true; P.hist.push({ nota: `Aquí le pasa el chat a ${R.humano.equipo || 'tu equipo'}: te avisa en Inicio y el bot se calla 12 horas.` }); }
  else if (R.estado?.espera === 'tiempo') {
    const min = Math.round((R.hasta - Date.now()) / 6e4);
    P.hist.push({ nota: `El bot espera ${min >= 60 ? `${Math.round(min / 60)} ${Math.round(min / 60) === 1 ? 'hora' : 'horas'}` : `${min} ${min === 1 ? 'minuto' : 'minutos'}`}.`, saltar: true });
  } else if (!R.salidas.length) {
    P.hist.push({ nota: antes?.espera === 'tiempo' ? 'El bot sigue esperando: no contesta mientras tanto.' : 'El bot no contesta esto: ya le escribió en las últimas 12 horas. Prueba «menú» o una palabra de un flujo.' });
  } else if (!R.estado) P.hist.push({ nota: 'Aquí termina el flujo.' });
}
function panelPrueba() {
  const { I } = A.C;
  return `<div class="panel4__vista panel4__vista--fijo">
      <header><b>Así lo verá tu cliente</b><span class="panel4__botones"><button type="button" class="btn btn--mini btn--suave" data-fl-cel-reiniciar>Reiniciar</button><button type="button" class="panel4__cerrar icono-btn" data-cerrar-panel aria-label="Cerrar">${I.cerrar}</button></span></header>
      <div class="cel" id="cel"></div>
      <p class="nota">Toca un botón o escribe como cliente. Los pasos por donde pasó quedan marcados en el lienzo.</p>
    </div>`;
}
export function pintarCelular() {
  const { C } = A, { db, I, esc, iniciales, $ } = C;
  const cel = $('#cel'); if (!cel || pSel) return;
  if (!prueba) empezarPrueba();
  const hora = new Date().toLocaleTimeString('es-PA', { hour: 'numeric', minute: '2-digit' });
  const txt = t => esc(t).replace(/\n/g, '<br>');
  const chat = prueba.hist.map((m, k) => m.nota ? `<p class="cel__nota">${esc(m.nota)}${m.saltar && k === prueba.hist.length - 1 ? ` <button type="button" class="enlace-btn" data-fl-cel-saltar>Saltar la espera</button>` : ''}</p>`
    : `<div class="msg msg--${m.lado}${m.opciones ? ' msg--menu' : ''}">${txt(m.texto)}<small>${hora}</small>${m.opciones
      ? (m.opciones.length <= 3 && m.opciones.every(o => o.titulo.length <= MAX_BOTON) ? m.opciones.map(o => `<button type="button" class="cel__ver" data-fl-cel-op="${esc(o.id)}">${esc(o.titulo)}</button>`).join('')
        : `<button type="button" class="cel__ver" data-fl-cel-lista="${k}">${I.hoja} Ver opciones</button>`) : ''}</div>`).join('');
  const lista = prueba.lista !== null ? prueba.hist[prueba.lista]?.opciones : null;
  cel.innerHTML = `<header class="cel__barra"><span class="mini-av">${iniciales(db.negocio().nombre)}</span><span><b>${esc(db.negocio().nombre)}</b><small>en línea</small></span></header>
    ${db.bot().activo ? (A.hayCambios() ? '<p class="cel__apagado">Vista del borrador: tus clientes todavía no ven estos cambios.</p>' : '') : '<p class="cel__apagado">Prueba: el bot está apagado y todavía no responde a tus clientes.</p>'}
    <div class="cel__chat">${chat}</div>
    <form class="cel__escribir" id="cel-form"><input id="cel-txt" placeholder="Escribe como cliente…" autocomplete="off" maxlength="300" aria-label="Mensaje del cliente"><button class="cel__enviar" aria-label="Enviar">➤</button></form>
    ${lista ? `<div class="cel__hoja"><header><button type="button" class="icono-btn" data-fl-cel-cerrar aria-label="Cerrar">${I.cerrar}</button><b>Opciones</b></header>
      <ul>${lista.map(o => `<li><button type="button" data-fl-cel-op="${esc(o.id)}">${esc(o.titulo)}<i></i></button></li>`).join('')}</ul></div>` : ''}`;
  $('#cel-form', cel).addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const t = $('#cel-txt', cel).value.trim(); if (!t) return;
    enviarPrueba({ tipo: 'mensaje', texto: t }, t); refrescarPrueba(); $('#cel-txt')?.focus();
  });
  const hilo = $('.cel__chat', cel); hilo.scrollTop = hilo.scrollHeight;
}
function refrescarPrueba() { pintarCelular(); A.dibujarLienzo(); }

// ------------------------------------------------------------------ eventos (los llama bot-flujo.js; true = ya se atendió)
export function click(t) {
  const d = t.dataset, f = flujo();
  if (d.flCelOp !== undefined) {
    const op = prueba?.hist.flatMap(m => m.opciones ?? []).find(o => o.id === d.flCelOp);
    enviarPrueba({ tipo: 'mensaje', texto: op?.titulo ?? '', boton: d.flCelOp }, op?.titulo ?? ''); refrescarPrueba(); return true;
  }
  if (d.flCelLista !== undefined) { prueba.lista = +d.flCelLista; pintarCelular(); return true; }
  if (t.hasAttribute('data-fl-cel-cerrar')) { prueba.lista = null; pintarCelular(); return true; }
  if (t.hasAttribute('data-fl-cel-saltar')) {
    if (prueba?.est?.espera === 'tiempo') { prueba.est = { ...prueba.est, hasta: Date.now() }; enviarPrueba({ tipo: 'reloj' }); }
    refrescarPrueba(); return true;
  }
  if (t.hasAttribute('data-fl-cel-reiniciar')) { prueba = null; pintarCelular(); A.dibujarLienzo(); return true; }
  if (d.flMas !== undefined) { menuMas = menuMas === d.flMas ? null : d.flMas; masOpciones = false; A.dibujarLienzo(); return true; }
  if (t.hasAttribute('data-fl-mas-opciones')) { masOpciones = !masOpciones; A.dibujarLienzo(); return true; }
  if (d.flAgregar) { if (menuMas) insertar(menuMas, d.flAgregar); return true; }
  if (d.flCopiar) { copiar(d.flCopiar); return true; }
  if (d.flBorrar) { borrar(d.flBorrar); return true; }
  if (d.flSel !== undefined) { pSel = d.flSel; menuMas = null; A.dibujarLienzo(); A.dibujarPanel(); abrirPanel(); return true; }
  if (d.flFlujo) { if (d.flFlujo !== fActual) { antes(); fActual = d.flFlujo; pSel = null; menuMas = null; centrar = !scrolls[fActual]; A.dibujarLienzo(); A.dibujarPanel(); } return true; }
  if (t.hasAttribute('data-fl-nuevo')) { nuevoFlujo(); return true; }
  if (t.hasAttribute('data-fl-borrar-flujo')) { borrarFlujo(); return true; }
  if (t.hasAttribute('data-fl-cerrar')) { pSel = null; document.body.classList.remove('panel4-abierto'); A.dibujarLienzo(); A.dibujarPanel(); return true; }
  if (d.flZoom) {
    if (d.flZoom === 'ajustar') {
      const l = A.C.$('#fl-lienzo'), a = A.C.$('#fl-arbol');
      if (l && a) { const ancho = parseFloat(a.style.width) || a.scrollWidth; ponerZoom(Math.min(1, (l.clientWidth - 24) / ancho)); l.scrollLeft = (l.scrollWidth - l.clientWidth) / 2; l.scrollTop = 0; }
    } else ponerZoom(zoom + (d.flZoom === '+' ? 0.1 : -0.1));
    return true;
  }
  if (t.hasAttribute('data-fl-ordenar')) {
    const f = flujo(); if (!f) return true;
    if (!f.pos && !Object.values(f.pasos).some(p => p.pos)) { A.aviso('Ya está ordenado'); return true; }
    A.foto(); delete f.pos; Object.values(f.pasos).forEach(p => { delete p.pos; }); centrar = true; A.cambio(); A.aviso('Listo: el flujo quedó ordenado. Puedes deshacerlo.'); return true;
  }
  if (t.hasAttribute('data-fl-oscuro')) { oscuro = !oscuro; try { localStorage.setItem('enlaza-lienzo-oscuro', oscuro ? '1' : '0'); } catch (_) { /* nada */ } A.dibujarTodo(); return true; }
  if (d.flInsertar) {
    const campo = A.C.$('#' + d.en); if (!campo) return true;
    const a = campo.selectionStart ?? campo.value.length;
    campo.setRangeText(d.flInsertar, a, campo.selectionEnd ?? a, 'end'); campo.dispatchEvent(new Event('input', { bubbles: true })); campo.focus(); return true;
  }
  // dentro del panel
  const p = f?.pasos[pSel];
  if (d.flDisp && f) { A.foto(); f.disparador = d.flDisp === 'palabra' ? { tipo: 'palabra', palabras: f.disparador.palabras ?? [], exacta: !!f.disparador.exacta } : { tipo: d.flDisp }; A.cambio(); return true; }
  if (!p) return false;
  if (d.flResp) {
    if (d.flResp === p.respuesta) return true;
    // sin botones ya no hay un camino por botón: el primero que tenga algo pasa a «Respondió» y el resto se borra
    const cambiar = () => {
      A.foto();
      if (p.respuesta === 'opciones' && p.ramificar) { juntarCaminos(f, p); }
      p.respuesta = d.flResp;
      if (d.flResp === 'opciones' && !p.opciones.length) p.opciones = [{ titulo: '', sig: null }, { titulo: '', sig: null }];
      if (d.flResp === 'opciones' && p.ramificar && p.sig) { p.opciones[0].sig = p.sig; p.sig = null; }
      A.cambio();
    };
    return confirmarBorrado(f, p.respuesta === 'opciones' && p.ramificar ? caminosQueSeBorran(p) : [], cambiar), true;
  }
  if (t.hasAttribute('data-fl-op-mas')) { if (p.opciones.length >= MAX_OPCIONES) return true; A.foto(); p.opciones.push({ titulo: '', sig: null }); A.cambio(); enfocar(`[data-fl-op="${p.opciones.length - 1}"]`); return true; }
  if (d.flOpQuitar !== undefined) {
    const o = p.opciones[+d.flOpQuitar];
    return confirmarBorrado(f, p.ramificar && o?.sig ? [o.sig] : [], () => { A.foto(); if (p.ramificar && o?.sig) subarbol(f, o.sig).forEach(x => delete f.pasos[x]); p.opciones.splice(+d.flOpQuitar, 1); A.cambio(); }), true;
  }
  if (t.hasAttribute('data-fl-pal-mas')) {
    if ((p.palabras ?? []).length >= MAX_PALABRAS) return true;
    A.foto(); p.palabras ??= []; p.palabras.push({ id: idNuevo(new Set(p.palabras.map(w => w.id)), 4), palabras: [], sig: null }); A.cambio();
    enfocar(`[data-fl-pal="${p.palabras.length - 1}"]`); return true;
  }
  if (d.flPalQuitar !== undefined) {
    const w = p.palabras[+d.flPalQuitar];
    return confirmarBorrado(f, w?.sig ? [w.sig] : [], () => { A.foto(); if (w?.sig) subarbol(f, w.sig).forEach(x => delete f.pasos[x]); p.palabras.splice(+d.flPalQuitar, 1); A.cambio(); }), true;
  }
  if (d.flDia !== undefined) { A.foto(); const n = +d.flDia; p.dias = p.dias.includes(n) ? p.dias.filter(x => x !== n) : [...p.dias, n].sort((a, b) => a - b); A.cambio(); return true; }
  if (d.flDias) { A.foto(); p.dias = d.flDias.split(',').map(Number); A.cambio(); return true; }
  if (d.flOpMover) { const [k, m] = d.flOpMover.split(':').map(Number), j = k + m; if (j < 0 || j >= p.opciones.length) return true; A.foto(); [p.opciones[k], p.opciones[j]] = [p.opciones[j], p.opciones[k]]; A.cambio(); return true; }
  if (t.hasAttribute('data-fl-rama-mas')) {
    if (p.ramas.length >= MAX_RAMAS) return true;
    A.foto(); const ids = new Set(p.ramas.map(r => r.id));
    p.ramas.push({ id: idNuevo(ids, 4), nombre: `Rama ${p.ramas.length + 1}`, todas: true, reglas: [{ campo: p.ramas.at(-1)?.reglas[0]?.campo || 'mensaje', op: 'igual', valor: '' }], sig: null });
    A.cambio(); return true;
  }
  if (d.flRamaQuitar !== undefined) {
    const k = +d.flRamaQuitar, r = p.ramas[k];
    const hacer = () => { A.foto(); if (r.sig) subarbol(f, r.sig).forEach(x => delete f.pasos[x]); p.ramas.splice(k, 1); A.cambio(); };
    if (r.sig) { const n = subarbol(f, r.sig).length; A.C.dialogo(`Borrar la rama «${corto(r.nombre || k + 1, 30)}»`, `<p>Se borra con ${n} ${n === 1 ? 'paso' : 'pasos'} que cuelgan de ella.</p>`, () => { hacer(); }, 'Borrar'); } else hacer();
    return true;
  }
  if (d.flRamaCopiar !== undefined) {
    if (p.ramas.length >= MAX_RAMAS) return true;
    A.foto(); const r = p.ramas[+d.flRamaCopiar], ids = new Set(p.ramas.map(x => x.id));
    p.ramas.splice(+d.flRamaCopiar + 1, 0, { ...JSON.parse(JSON.stringify(r)), id: idNuevo(ids, 4), nombre: corto(`${r.nombre} (copia)`, 30), sig: null });
    A.cambio(); return true;
  }
  if (d.flReglaMas !== undefined) { const r = p.ramas[+d.flReglaMas]; if (r.reglas.length >= MAX_REGLAS) return true; A.foto(); r.reglas.push({ campo: r.reglas.at(-1)?.campo || 'mensaje', op: 'igual', valor: '' }); A.cambio(); return true; }
  if (d.flReglaQuitar) { const [k, j] = d.flReglaQuitar.split(':').map(Number); A.foto(); p.ramas[k].reglas.splice(j, 1); A.cambio(); return true; }
  if (d.flTodas !== undefined) { A.foto(); const r = p.ramas[+d.flTodas]; r.todas = r.todas === false; A.cambio(); return true; }
  if (d.flRamasOpciones) {
    const q = f.pasos[d.flRamasOpciones]; if (!q) return true;
    const ops = q.opciones.map(o => o.titulo.trim()).filter(Boolean).slice(0, MAX_RAMAS);
    A.foto();
    const ids = new Set(p.ramas.map(r => r.id));
    for (const o of ops) {
      if (p.ramas.some(r => r.reglas.some(g => g.campo === 'p:' + d.flRamasOpciones && g.op === 'igual' && g.valor === o))) continue;
      if (p.ramas.length >= MAX_RAMAS) break;
      // una rama vacía (sin valor) se reusa
      const vacia = p.ramas.find(r => !r.sig && r.reglas.length === 1 && !r.reglas[0].valor);
      const regla = { campo: 'p:' + d.flRamasOpciones, op: 'igual', valor: o };
      if (vacia) { vacia.reglas = [regla]; vacia.nombre = corto(o, 30); continue; }
      const id = idNuevo(ids, 4); ids.add(id);
      p.ramas.push({ id, nombre: corto(o, 30), todas: true, reglas: [regla], sig: null });
    }
    A.cambio(); return true;
  }
  return false;
}

/** Escribir en el panel: cambia el borrador sin redibujar el panel (no se pierde el foco). */
export function entrada(t) {
  const hecho = entradaSola(t);
  // los avisos del paso (lo que falta) siguen lo que se escribe
  if (hecho) { const a = A.C.$('#fl-avisos'), f = flujo(); if (a && f) a.outerHTML = avisosPaso(f.id, pSel === 'disparador' ? null : pSel); }
  return hecho;
}
function entradaSola(t) {
  const f = flujo(); if (!f) return false;
  const d = t.dataset;
  if (d.flFlujoCampo) {
    A.foto(true);
    if (d.flFlujoCampo === 'nombre') f.nombre = t.value.slice(0, 40);
    else if (d.flFlujoCampo === 'palabras') f.disparador.palabras = t.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 20);
    else if (d.flFlujoCampo === 'exacta') f.disparador.exacta = t.checked;
    A.cambio(false); A.dibujarLienzo(); return true;
  }
  const p = f.pasos[pSel];
  if (!p) return false;
  if (d.flCampo) {
    A.foto(true);
    const c = d.flCampo;
    if (c === 'esperaMin') {
      const n = Number(t.value) || 0;
      // sin «Si no responde», lo que colgaba de ese camino se borra (avisando)
      if (!n && p.sinrespuesta) { confirmarBorrado(f, [p.sinrespuesta], () => { A.foto(); subarbol(f, p.sinrespuesta).forEach(x => delete f.pasos[x]); p.sinrespuesta = null; p.esperaMin = 0; A.cambio(); }, () => { t.value = String(p.esperaMin); }); return true; }
      p.esperaMin = n; A.cambio(); return true;
    }
    if (c === 'cantidad') p.cantidad = Math.max(1, Math.min(Number(t.value) || 1, p.unidad === 'horas' ? 23 : 1380));
    else p[c] = t.value;
    if (c === 'unidad') p.cantidad = Math.min(p.cantidad, p.unidad === 'horas' ? 23 : 1380);
    const cuenta = t.id && A.C.$(`[data-cuenta-de="${t.id}"]`); if (cuenta) cuenta.textContent = `${t.value.length} / ${t.maxLength}`;
    if (t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
    A.cambio(false); A.dibujarLienzo();
    if (c === 'nombre') { const h = A.C.$('.fl5p__cab h3'); if (h) h.textContent = t.value || TIPOS[p.tipo]; }
    if (t.tagName === 'SELECT') A.dibujarPanel();
    return true;
  }
  if (d.flOp !== undefined) { A.foto(true); p.opciones[+d.flOp].titulo = t.value; A.cambio(false); A.dibujarLienzo(); return true; }
  if (d.flPal !== undefined) { A.foto(true); p.palabras[+d.flPal].palabras = t.value.split(',').map(x => x.trim()).filter(Boolean).slice(0, 15); A.cambio(false); A.dibujarLienzo(); return true; }
  if (t.hasAttribute('data-fl-ramificar')) {
    const si = t.checked;
    if (si) { A.foto(); p.ramificar = true; if (p.sig && p.opciones[0]) { p.opciones[0].sig = p.sig; p.sig = null; } A.cambio(); return true; }
    // todos por el mismo camino: el primero que tenga algo queda como «Respondió»; los demás se borran (avisando)
    confirmarBorrado(f, caminosQueSeBorran(p), () => { A.foto(); juntarCaminos(f, p); p.ramificar = false; A.cambio(); }, () => { t.checked = true; });
    return true;
  }
  if (d.flRama !== undefined) { A.foto(true); p.ramas[+d.flRama][d.flRc] = t.value; A.cambio(false); A.dibujarLienzo(); return true; }
  if (d.flRegla) {
    const [k, j] = d.flRegla.split(':').map(Number), g = p.ramas[k]?.reglas[j]; if (!g) return true;
    A.foto(t.tagName !== 'SELECT');
    g[d.flRf] = t.value;
    // al cambiar qué se revisa, el valor de antes ya no sirve
    if (d.flRf === 'campo') { g.valor = ''; if (['hora'].includes(t.value) && ['igual', 'contiene'].includes(g.op)) g.op = 'mayor'; }
    A.cambio(false); A.dibujarLienzo();
    if (t.tagName === 'SELECT') A.dibujarPanel();
    return true;
  }
  return false;
}

/** Llevar al dueño a lo que falta: 'fl:<flujo>:<paso>' o 'fl:<flujo>:disparador'. */
export function elegir(sel) {
  const [, fid, pid] = sel.split(':');
  if (fid) { if (fid !== fActual) centrar = true; fActual = fid; }
  pSel = pid || null; menuMas = null;
  A.dibujarLienzo(); A.dibujarPanel(); abrirPanel();
  // el bloque al centro del lienzo (sin mover la página)
  setTimeout(() => {
    const l = A.C.$('#fl-lienzo'), n = A.C.$(`[data-fl-id="${pid}"]`); if (!l || !n) return;
    const a = l.getBoundingClientRect(), b = n.getBoundingClientRect();
    l.scrollTo({ left: l.scrollLeft + b.left - a.left - (a.width - b.width) / 2, top: l.scrollTop + b.top - a.top - (a.height - b.height) / 3, behavior: 'smooth' });
  }, 30);
}
/** Lo que falta, con dónde está (para la barra de arriba y «N cosas faltan»). */
export function problemasDe(flujoDoc, hayPagos) {
  return revisarFlujo(flujoDoc, { hayPagos }).map(p => ({ ...p, sel: p.p ? `fl:${p.f}:${p.p}` : `fl:${p.f ?? ''}:${p.f ? 'disparador' : ''}` }));
}
export const haySeleccion = () => !!pSel;
